// Arranque: tema, sesión y marco de la ventana.
import './estilos.css';
import { el, boton, marca } from './ui';
import { get, cuandoCaduque } from './api';
import { cargarComunes } from './estado';
import { escritorio } from './escritorio';
import { montarMarco, ponerTema, tema } from './marco';
import { pantallaEntrar } from './pantallas/entrar';

ponerTema(tema());
if (escritorio()) document.documentElement.setAttribute('data-escritorio', '');
const raiz = document.getElementById('app')!;

// Ergo se usa desde la aplicación de escritorio: en un navegador normal no hay agente ni Mayús + F2.
// Las pruebas y las capturas lo permiten con localStorage['permitir-navegador'] = '1'.
function soloEscritorio() {
  document.title = 'Ergo';
  raiz.replaceChildren(el('div', { clase: 'entrar' }, el('div', { clase: 'barra-titulo' }),
    el('div', { clase: 'centro-entrar' }, el('div', { style: 'display:flex;flex-direction:column;gap:12px;align-items:flex-start;max-width:420px' },
      el('h1', null, marca(28), 'Ergo se usa desde la aplicación'),
      el('p', { clase: 'sec' }, 'El agente, Mayús + F2 y los avisos funcionan en la aplicación de escritorio para Windows. Descárgala e inicia sesión allí.'),
      el('a', { clase: 'btn principal grande', href: '/descargas/ultima' }, 'Descargar para Windows'),
      el('a', { href: '/', clase: 'sec' }, 'Qué es Ergo')))));
}

async function iniciar() {
  if (!escritorio() && localStorage.getItem('permitir-navegador') !== '1') return soloEscritorio();
  cuandoCaduque(() => pantallaEntrar(raiz, iniciar));
  try {
    await get('/api/sesion');
  } catch {
    escritorio()?.lista?.().catch(() => {});
    return; // la pantalla de entrar ya está a la vista
  }
  try {
    await cargarComunes();
  } catch (e: any) {
    raiz.replaceChildren(el('div', { clase: 'entrar' }, el('div', { clase: 'barra-titulo' }),
      el('div', { clase: 'centro-entrar' }, el('div', { style: 'display:flex;flex-direction:column;gap:12px;align-items:flex-start' },
        el('h1', null, 'No se ha podido cargar'), el('p', { clase: 'sec' }, e.message),
        boton('Volver a intentarlo', { tipo: 'principal', grande: true, alPulsar: () => location.reload() })))));
    escritorio()?.lista?.().catch(() => {});
    return;
  }
  montarMarco(raiz);
  // ya hay algo que enseñar: la aplicación cierra su pantalla de carga
  requestAnimationFrame(() => escritorio()?.lista?.().catch(() => {}));
}
iniciar();
