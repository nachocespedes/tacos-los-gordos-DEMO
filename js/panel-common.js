// Piezas comunes de la cocina y el panel: barra superior, sesión, avisos.
import { lang, setLang } from './i18n.js';
import { api, ApiError, page, DEMO } from './shared.js';
import { pt, applyPanelStatic } from './panel-i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);

export const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v === 'boolean') node[k] = v;
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
};

// Si la sesión venció (401), mandamos a la página de entrada y volvemos aquí después.
export function goToLogin() {
  location.href = page(`/entrar?next=${encodeURIComponent(location.pathname)}`);
}

export async function panelApi(path, opts) {
  try {
    return await api(path, opts);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) goToLogin();
    throw e;
  }
}

let toastTimer;
export function toast(msg, kind = '') {
  const box = $('#toast');
  box.textContent = msg;
  box.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.className = 'toast'; }, 3500);
}

// Barra superior: idioma y salir. onLang vuelve a dibujar la página con el idioma nuevo.
export function wireTopbar(onLang) {
  applyPanelStatic();
  $('#lang-switch').addEventListener('click', () => {
    setLang(lang === 'es' ? 'en' : 'es');
    applyPanelStatic();
    onLang?.();
  });
  $('#logout').addEventListener('click', async () => {
    await api('/admin/logout', { method: 'POST' }).catch(() => {});
    location.href = page(DEMO ? '/' : '/entrar');
  });
}

// Pedidos en vivo. En el servidor real: Server-Sent Events. En la demo: aviso entre pestañas.
export async function openOrderStream({ onOrder, onOpen, onError }) {
  if (DEMO) {
    const { demoSubscribe } = await import('./demo-api.js');
    demoSubscribe(onOrder);
    onOpen?.();
    return;
  }
  const stream = new EventSource('/api/admin/orders/stream');
  stream.addEventListener('order', (e) => onOrder(JSON.parse(e.data)));
  stream.addEventListener('open', () => onOpen?.());
  stream.addEventListener('error', () => onError?.());
}

export { pt };
