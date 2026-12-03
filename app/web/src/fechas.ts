// Fechas locales como texto 'YYYY-MM-DD', sin zonas horarias de por medio.

const dos = (n: number) => String(n).padStart(2, '0');
export const aTexto = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoy = () => aTexto(new Date());
export const aFecha = (s: string) => {
  const [a, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
};
export function sumarDias(s: string, n: number) {
  const d = aFecha(s);
  d.setDate(d.getDate() + n);
  return aTexto(d);
}
export function sumarMeses(s: string, n: number) {
  const d = aFecha(s);
  return aTexto(new Date(d.getFullYear(), d.getMonth() + n, 1));
}
// Lunes de la semana de una fecha
export function lunes(s: string) {
  const d = aFecha(s);
  const dia = (d.getDay() + 6) % 7;
  return sumarDias(s, -dia);
}
export const nombreDia = (s: string, forma: 'long' | 'short' = 'long') => aFecha(s).toLocaleDateString('es-ES', { weekday: forma });
export const nombreMes = (s: string) => aFecha(s).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

// "hoy", "mañana", "ayer", "viernes 4", "4 dic" o "4 dic 2027"
export function fechaCorta(s: string) {
  const h = hoy();
  if (s === h) return 'hoy';
  if (s === sumarDias(h, 1)) return 'mañana';
  if (s === sumarDias(h, -1)) return 'ayer';
  const d = aFecha(s);
  const dias = (d.getTime() - aFecha(h).getTime()) / 86_400_000;
  if (dias > 0 && dias < 7) return `${nombreDia(s)} ${d.getDate()}`;
  const opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opciones.year = 'numeric';
  return d.toLocaleDateString('es-ES', opciones).replace('.', '');
}
export function fechaLarga(s: string) {
  return aFecha(s).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}
export const horaDe = (inicio: string) => (inicio.includes('T') ? inicio.slice(11, 16) : '');
export function haceTiempo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'ahora mismo';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return fechaCorta(aTexto(new Date(iso)));
}
