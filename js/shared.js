// Piezas que usan todas las páginas: hablar con la API, horario y canasta guardada.
import { intlLocale } from './i18n.js';

// ---------- API ----------
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Modo demo: el sitio corre sin servidor (para mostrarlo con un simple enlace). Lo activa
// js/demo-flag.js, que solo existe en la versión demo (ver backend/scripts/build-demo.js).
export const DEMO = !!globalThis.TLG_DEMO;

// Rutas de las páginas. En el servidor real son "bonitas" (/cocina); en la demo son archivos (cocina.html).
const DEMO_PAGES = { '/': 'index.html', '/cocina': 'cocina.html', '/admin': 'admin.html', '/entrar': 'entrar.html' };
export function page(path) {
  if (!DEMO) return path;
  const [p, rest = ''] = path.split(/(?=[?#])/);
  if (p.startsWith('/pedido/')) return `pedido.html?id=${encodeURIComponent(p.slice(8))}${rest.replace('?', '&')}`;
  return (DEMO_PAGES[p] ?? p.replace(/^\//, '')) + rest;
}

export async function api(path, { method = 'GET', body } = {}) {
  if (DEMO) {
    const { demoApi } = await import('./demo-api.js');
    return demoApi(path, { method, body });
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || res.statusText);
  return data;
}

// ---------- Horario (hora de Utah) ----------
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function utahNow(timeZone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: DAYS.indexOf(p.weekday.toLowerCase().slice(0, 3)), minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(Date.UTC(2026, 0, 1, h % 24, m));
  return new Intl.DateTimeFormat(intlLocale(), { hour: 'numeric', minute: m ? '2-digit' : undefined, timeZone: 'UTC' }).format(d);
}

// Devuelve la hora de cierre del turno actual ("23:00"), o null si está cerrado / sin horario.
export function closingTime(weeklyHours, timeZone) {
  if (!weeklyHours) return null;
  const { day, minutes } = utahNow(timeZone);
  for (const [open, close] of weeklyHours[DAYS[day]] || []) {
    let c = toMin(close);
    if (c <= toMin(open)) c += 1440;
    if (minutes >= toMin(open) && minutes < c) return close;
  }
  for (const [open, close] of weeklyHours[DAYS[(day + 6) % 7]] || []) {
    if (toMin(close) <= toMin(open) && minutes < toMin(close)) return close;
  }
  return null;
}

export function weekRows(weeklyHours) {
  // Semana empezando el lunes, con el nombre del día en el idioma actual
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((i) => ({
    key: DAYS[i],
    name: new Intl.DateTimeFormat(intlLocale(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + i))),
    ranges: weeklyHours?.[DAYS[i]] || [],
  }));
}

// ---------- Canasta guardada en el navegador ----------
const CART_KEY = 'tlg-cart';
const PENDING_KEY = 'tlg-pending-order';

export const cartStore = {
  load() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
  },
  save(lines) { localStorage.setItem(CART_KEY, JSON.stringify(lines)); },
  clear() { localStorage.removeItem(CART_KEY); },
  setPending(publicId) { localStorage.setItem(PENDING_KEY, publicId); },
  pending() { return localStorage.getItem(PENDING_KEY); },
  clearPending() { localStorage.removeItem(PENDING_KEY); },
};
