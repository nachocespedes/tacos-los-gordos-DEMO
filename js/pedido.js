// "Sigue tu pedido": muestra el número de orden y en qué paso va. Se actualiza sola.
import { t, money, applyStatic, setLang, lang } from './i18n.js';
import { api, ApiError, cartStore, page } from './shared.js';

const params = new URLSearchParams(location.search);
// Servidor real: /pedido/<código>. Demo: pedido.html?id=<código>
const publicId = params.get('id') || decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
const STEPS = ['paid', 'preparing', 'ready', 'completed'];
let order = null;
let timer;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function render() {
  applyStatic();
  const ticket = document.getElementById('ticket');
  ticket.replaceChildren();
  if (!order) return;
  document.title = `${t('order.title', { n: order.orderNumber })} · Tacos Los Gordos`;

  ticket.append(el('h1', 'ticket-number', t('order.title', { n: order.orderNumber })));
  ticket.append(el('p', 'ticket-thanks', t('order.thanks', { name: order.customerFirstName })));

  if (order.status === 'pending_payment') {
    ticket.append(el('p', 'ticket-msg', t(params.has('cancelado') ? 'order.paymentCancelled' : 'order.pending')));
  } else if (order.status === 'cancelled') {
    ticket.append(el('p', 'ticket-msg', t('order.cancelled')));
  } else {
    if (order.status === 'ready') ticket.append(el('p', 'ticket-msg ready', t('order.ready')));
    // Los pasos SÍ son una secuencia, por eso van numerados
    const ol = el('ol', 'steps');
    const current = STEPS.indexOf(order.status);
    STEPS.forEach((s, i) => {
      const li = el('li', i <= current ? 'done' : '', t(`order.step.${s}`));
      if (i === current) { li.classList.add('current'); li.setAttribute('aria-current', 'step'); }
      ol.append(li);
    });
    ticket.append(ol);
  }

  ticket.append(el('h2', null, t('order.items')));
  const dl = el('dl', 'totals');
  for (const i of order.items) {
    dl.append(el('dt', null, `${i.quantity} × ${i.name}${i.options ? ` (${i.options})` : ''}`), el('dd', null, money(i.lineTotalCents)));
  }
  dl.append(el('dt', null, t('cart.subtotal')), el('dd', null, money(order.subtotalCents)));
  if (order.taxCents) dl.append(el('dt', null, t(order.pricesIncludeTax ? 'order.taxIncluded' : 'order.tax')), el('dd', null, money(order.taxCents)));
  if (order.tipCents) dl.append(el('dt', null, t('cart.tip')), el('dd', null, money(order.tipCents)));
  dl.append(el('dt', 'grand', t('cart.total')), el('dd', 'grand', money(order.totalCents)));
  ticket.append(dl);

  if (!['completed', 'cancelled'].includes(order.status)) ticket.append(el('p', 'hint', t('order.auto')));
  const back = el('a', 'btn btn-ghost', t('order.back'));
  back.href = page('/#carta');
  ticket.append(back);
}

async function load() {
  try {
    order = await api(`/orders/${encodeURIComponent(publicId)}`);
    // El pago se confirmó: ya podemos vaciar la canasta de este navegador
    if (order.status !== 'pending_payment' && order.status !== 'cancelled' && cartStore.pending() === publicId) {
      cartStore.clear();
      cartStore.clearPending();
    }
    render();
    if (['completed', 'cancelled'].includes(order.status)) clearInterval(timer);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      clearInterval(timer);
      const ticket = document.getElementById('ticket');
      ticket.replaceChildren(el('p', 'ticket-msg', t('order.notFound')));
    }
  }
}

document.getElementById('lang-switch').addEventListener('click', () => { setLang(lang === 'es' ? 'en' : 'es'); render(); });
applyStatic();
load();
timer = setInterval(load, 8000);
