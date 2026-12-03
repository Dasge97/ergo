// Acceso al organizador.
// - Persona: usuario y contraseña (scrypt) y cookie de sesión firmada, 90 días.
// - Dispositivos: dos tokens Bearer por PC. `directo` para las sesiones de Claude (guardan al momento)
//   y `propuesta` para el chat (lo que apunta queda pendiente de confirmar). En la base solo va su hash.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIAS = 90;
export const COOKIE = 'organizador_sesion';

const https = (req) => (String(req.headers['x-forwarded-proto'] ?? '').startsWith('https') ? ' Secure;' : '');
export const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
export const nuevoToken = () => crypto.randomBytes(32).toString('base64url');

function leerOCrear(ruta, generar) {
  if (!fs.existsSync(ruta)) fs.writeFileSync(ruta, generar(), { mode: 0o600 });
  return fs.readFileSync(ruta, 'utf8').trim();
}

export function guardarClave(dir, usuario, clave) {
  if (!usuario || !/^[\w.@-]{2,40}$/.test(usuario)) throw new Error('usuario no válido');
  if (!clave || clave.length < 10) throw new Error('la contraseña necesita al menos 10 caracteres');
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clave, sal, 64).toString('hex');
  fs.writeFileSync(path.join(dir, 'clave.json'), JSON.stringify({ usuario, sal, hash }), { mode: 0o600 });
}

const igual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export function crearAuth(dir, db) {
  const secreto = leerOCrear(path.join(dir, 'secreto'), () => crypto.randomBytes(32).toString('hex'));
  const claveRuta = path.join(dir, 'clave.json');
  const fallos = new Map(); // ip -> { n, desde }
  const firmar = (v) => crypto.createHmac('sha256', secreto).update(v).digest('base64url');

  const cookies = (req) =>
    Object.fromEntries(
      String(req.headers.cookie ?? '')
        .split(';')
        .map((c) => c.trim().split('='))
        .filter(([k]) => k)
        .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]),
    );

  const porDirecto = db.prepare('SELECT * FROM dispositivos WHERE token_hash = ? AND anulado IS NULL');
  const porPropuesta = db.prepare('SELECT * FROM dispositivos WHERE token_propuesta_hash = ? AND anulado IS NULL');
  const usado = db.prepare('UPDATE dispositivos SET ultimo_uso = ? WHERE id = ?');

  function sesionValida(req) {
    const v = cookies(req)[COOKIE];
    if (!v) return false;
    const [caduca, firma] = v.split('.');
    return igual(firma ?? '', firmar(caduca ?? '')) && Number(caduca) > Date.now();
  }

  return {
    hayClave: () => fs.existsSync(claveRuta),
    comprobar(usuario, clave) {
      if (!fs.existsSync(claveRuta)) return false;
      const d = JSON.parse(fs.readFileSync(claveRuta, 'utf8'));
      const h = crypto.scryptSync(String(clave ?? ''), d.sal, 64).toString('hex');
      // se compara todo siempre, para no dar pistas por el tiempo de respuesta
      const okUsuario = igual(String(usuario ?? '').toLowerCase(), d.usuario.toLowerCase());
      return igual(h, d.hash) && okUsuario;
    },
    // Máximo 8 intentos fallidos cada 10 minutos por IP
    bloqueado(ip) {
      const f = fallos.get(ip);
      if (!f) return false;
      if (Date.now() - f.desde > 10 * 60_000) {
        fallos.delete(ip);
        return false;
      }
      return f.n >= 8;
    },
    fallo(ip) {
      const f = fallos.get(ip) ?? { n: 0, desde: Date.now() };
      f.n++;
      fallos.set(ip, f);
    },
    acierto: (ip) => fallos.delete(ip),
    cookieSesion(req) {
      const caduca = Date.now() + DIAS * 86_400_000;
      const v = `${caduca}.${firmar(String(caduca))}`;
      return `${COOKIE}=${v}; Path=/; HttpOnly;${https(req)} SameSite=Lax; Max-Age=${DIAS * 86400}`;
    },
    cookieSalir: (req) => `${COOKIE}=; Path=/; HttpOnly;${https(req)} SameSite=Lax; Max-Age=0`,

    // Quién hace la petición: { tipo: 'persona' | 'directo' | 'propuesta', dispositivo? } o null
    quien(req) {
      const bearer = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '').trim();
      if (bearer) {
        const h = hashToken(bearer);
        let d = porDirecto.get(h);
        let tipo = 'directo';
        if (!d) {
          d = porPropuesta.get(h);
          tipo = 'propuesta';
        }
        if (!d) return null;
        usado.run(new Date().toISOString(), d.id);
        return { tipo, dispositivo: d };
      }
      if (sesionValida(req)) return { tipo: 'persona' };
      return null;
    },
  };
}
