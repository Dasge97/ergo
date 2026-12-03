// Pantalla de entrada: usuario y contraseña. La sesión dura 90 días.
import { el, marca, entrada, boton } from '../ui';
import { post, ErrorApi } from '../api';

export function pantallaEntrar(raiz: HTMLElement, alEntrar: () => void) {
  const usuario = entrada('', { id: 'c1', autocomplete: 'username', 'aria-label': 'Usuario' });
  const clave = entrada('', { id: 'c2', type: 'password', autocomplete: 'current-password', 'aria-label': 'Contraseña' });
  const error = el('p', { clase: 'error', role: 'alert' });
  const entrar = boton('Entrar', { tipo: 'principal', grande: true });
  entrar.type = 'submit';
  const form = el('form', { novalidate: true },
    el('h1', null, marca(28), 'Ergo'),
    el('p', { clase: 'sub' }, 'Entra para ver qué toca hoy en todos tus proyectos.'),
    el('label', { clase: 'etiqueta-campo', for: 'c1' }, 'Usuario'), usuario,
    el('label', { clase: 'etiqueta-campo', for: 'c2' }, 'Contraseña'), clave,
    error, entrar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!usuario.value.trim() || !clave.value) {
      error.textContent = 'Escribe el usuario y la contraseña.';
      return;
    }
    entrar.classList.add('cargando');
    entrar.disabled = true;
    try {
      await post('/api/entrar', { usuario: usuario.value.trim(), clave: clave.value });
      alEntrar();
    } catch (err) {
      error.textContent = err instanceof ErrorApi ? err.message : 'No se ha podido entrar. Vuelve a intentarlo.';
      clave.select();
    } finally {
      entrar.classList.remove('cargando');
      entrar.disabled = false;
    }
  });
  raiz.replaceChildren(el('div', { clase: 'entrar' },
    el('header', { clase: 'barra-titulo' }, marca(16), el('span', { clase: 'sec' }, 'Ergo'), el('div', { clase: 'hueco' })),
    el('main', { clase: 'centro-entrar' }, form)));
  requestAnimationFrame(() => usuario.focus());
}
