// Arranque: tema, sesión y marco de la ventana.
import './estilos.css';
import { el, boton } from './ui';
import { get, cuandoCaduque } from './api';
import { cargarComunes } from './estado';
import { escritorio } from './escritorio';
import { montarMarco, ponerTema, tema } from './marco';
import { pantallaEntrar } from './pantallas/entrar';

ponerTema(tema());
if (escritorio()) document.documentElement.setAttribute('data-escritorio', '');
const raiz = document.getElementById('app')!;

async function iniciar() {
  cuandoCaduque(() => pantallaEntrar(raiz, iniciar));
  try {
    await get('/api/sesion');
  } catch {
    return; // la pantalla de entrar ya está a la vista
  }
  try {
    await cargarComunes();
  } catch (e: any) {
    raiz.replaceChildren(el('div', { clase: 'entrar' }, el('div', { clase: 'barra-titulo' }),
      el('div', { clase: 'centro-entrar' }, el('div', { style: 'display:flex;flex-direction:column;gap:12px;align-items:flex-start' },
        el('h1', null, 'No se ha podido cargar'), el('p', { clase: 'sec' }, e.message),
        boton('Volver a intentarlo', { tipo: 'principal', grande: true, alPulsar: () => location.reload() })))));
    return;
  }
  montarMarco(raiz);
}
iniciar();
