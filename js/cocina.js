// Pantalla de cocina: los pedidos pagados de hoy en tres columnas (Nuevos → En el comal → Listos).
// Llegan solos, sin recargar: el servidor los "empuja" por una conexión abierta (Server-Sent Events).
import { $, el, panelApi, toast, wireTopbar, pt, openOrderStream } from './panel-common.js';
import { intlLocale } from './i18n.js';

const COLUMNS = ['paid', 'preparing', 'ready'];
const NEXT = { paid: 'preparing', preparing: 'ready', ready: 'completed' };
const NEXT_LABEL = { paid: 'k.start', preparing: 'k.ready', ready: 'k.done' };

const state = {
  date: null,                 // día de trabajo (hora de Utah), lo dice el servidor
  orders: new Map(),          // id → pedido
  settings: null,
  soundOn: false,
  audio: null,
  busy: new Set(),            // pedidos con un botón en proceso (evita doble toque)
};

// ---------- Sonido de "orden nueva" ----------
// Los navegadores no dejan sonar nada hasta que alguien toca la pantalla, por eso hay un botón.
function enableSound() {
  state.audio ??= new AudioContext();
  state.audio.resume();
  state.soundOn = true;
  renderSoundButton();
  chime();
}

function chime() {
  if (!state.soundOn || !state.audio) return;
  const ctx = state.audio;
  [0, 0.18, 0.36].forEach((delay, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = [880, 1175, 1568][i];
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.4);
  });
}

function renderSoundButton() {
  const b = $('#sound');
  b.textContent = pt(state.soundOn ? 'k.soundOn' : 'k.sound');
  b.classList.toggle('on', state.soundOn);
}

// ---------- Dibujar ----------
function minutesSince(iso) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

function timeLabel(order) {
  const since = order.paid_at || order.created_at;
  const m = minutesSince(since);
  const clock = new Intl.DateTimeFormat(intlLocale(), { hour: 'numeric', minute: '2-digit', timeZone: state.settings?.timezone || 'America/Denver' })
    .format(new Date(since));
  return `${clock} · ${m < 1 ? pt('k.now') : pt('k.ago', { m })}`;
}

function card(order) {
  const late = state.settings && order.status !== 'ready' && minutesSince(order.paid_at || order.created_at) >= state.settings.prep_minutes;
  const items = el('ul', { class: 'k-items' }, ...order.items.map((i) => el('li', {},
    el('b', { class: 'k-qty', text: `${i.quantity}×` }),
    el('span', {},
      el('span', { class: 'k-item', text: i.item_name }),
      i.options_label ? el('span', { class: 'k-opts', text: i.options_label }) : null,
      i.notes ? el('span', { class: 'k-note', text: `“${i.notes}”` }) : null))));

  const busy = state.busy.has(order.id);
  return el('article', { class: `k-card${late ? ' late' : ''}${order.fresh ? ' fresh' : ''}`, 'data-id': order.id },
    el('header', { class: 'k-head' },
      el('span', { class: 'k-num', text: `#${order.order_number}` }),
      el('span', { class: 'k-name', text: order.customer_name }),
      el('span', { class: 'k-time', text: timeLabel(order) })),
    items,
    order.notes ? el('p', { class: 'k-order-note' }, el('b', { text: `${pt('k.note')}: ` }), order.notes) : null,
    el('footer', { class: 'k-foot' },
      el('button', { type: 'button', class: 'btn btn-primary btn-grow', disabled: busy, onclick: () => advance(order), text: pt(NEXT_LABEL[order.status]) }),
      el('a', { class: 'btn btn-ghost', href: `tel:${order.customer_phone}`, text: pt('k.call') }),
      el('button', { type: 'button', class: 'btn btn-quiet', disabled: busy, onclick: () => cancel(order), text: pt('k.cancel') })));
}

function render() {
  const all = [...state.orders.values()];
  for (const status of COLUMNS) {
    const col = $(`.col[data-status="${status}"]`);
    // Lo más antiguo primero: así se cocina en orden de llegada
    const list = all.filter((o) => o.status === status).sort((a, b) => a.order_number - b.order_number);
    $('.count', col).textContent = list.length ? `(${list.length})` : '';
    $('.col-list', col).replaceChildren(...(list.length ? list.map(card) : [el('p', { class: 'col-empty', text: pt('k.empty') })]));
  }
  const done = all.filter((o) => o.status === 'completed').length;
  $('#completed').textContent = done ? pt('k.completedToday', { n: done }) : '';
  renderAccepting();
  renderSoundButton();
}

function renderAccepting() {
  const b = $('#accepting');
  if (!state.settings) return;
  const on = state.settings.accepting_orders;
  b.hidden = false;
  b.replaceChildren(el('span', { text: pt(on ? 'k.accepting' : 'k.paused') }), el('b', { text: ` · ${pt(on ? 'k.pause' : 'k.resume')}` }));
  b.classList.toggle('paused', !on);
}

// ---------- Datos ----------
function upsert(order, { fromStream = false } = {}) {
  if (state.date && order.business_date !== state.date) return;
  const prev = state.orders.get(order.id);
  // Pedido que acaba de pagarse: suena y se resalta unos segundos
  if (fromStream && order.status === 'paid' && prev?.status !== 'paid') {
    order.fresh = true;
    chime();
    toast(pt('k.newOrder', { n: order.order_number }), 'big');
    setTimeout(() => { const o = state.orders.get(order.id); if (o) { o.fresh = false; render(); } }, 8000);
  }
  if (order.status === 'pending_payment') return; // todavía no paga: no es para la cocina
  state.orders.set(order.id, order);
}

async function loadAll() {
  const [{ date, orders }, settings] = await Promise.all([panelApi('/admin/orders'), panelApi('/admin/settings')]);
  state.date = date;
  state.settings = settings;
  state.orders.clear();
  for (const o of orders) upsert(o);
  render();
}

async function advance(order) {
  await changeStatus(order, NEXT[order.status]);
}

async function cancel(order) {
  if (!confirm(pt('k.cancelConfirm', { n: order.order_number, name: order.customer_name }))) return;
  if (await changeStatus(order, 'cancelled')) toast(pt('k.cancelled', { n: order.order_number }));
}

async function changeStatus(order, status) {
  state.busy.add(order.id);
  render();
  try {
    upsert(await panelApi(`/admin/orders/${order.id}`, { method: 'PATCH', body: { status } }));
    return true;
  } catch (e) {
    toast(e.message || pt('panel.error'), 'error');
    await loadAll().catch(() => {}); // por si otro dispositivo ya lo había cambiado
    return false;
  } finally {
    state.busy.delete(order.id);
    render();
  }
}

async function toggleAccepting() {
  try {
    state.settings = await panelApi('/admin/settings', { method: 'PATCH', body: { accepting_orders: !state.settings.accepting_orders } });
    renderAccepting();
  } catch {
    toast(pt('panel.error'), 'error');
  }
}

// ---------- En vivo ----------
function connect() {
  openOrderStream({
    onOrder: (order) => {
      upsert(order, { fromStream: true });
      render();
    },
    onOpen: () => {
      $('#offline').hidden = true;
      loadAll().catch(() => {}); // al reconectar, recargamos por si se perdió algo
    },
    onError: async () => {
      $('#offline').hidden = false;
      // Se reintenta solo; pero si la sesión venció, hay que volver a entrar
      try { await panelApi('/admin/me'); } catch { /* panelApi ya redirige si es 401 */ }
    },
  });
}

// Que la tablet no se apague mientras la pantalla de cocina está abierta (si el navegador lo permite)
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* no es grave */ }
}

// ---------- Arranque ----------
wireTopbar(render);
$('#sound').addEventListener('click', () => (state.soundOn ? (state.soundOn = false, renderSoundButton()) : enableSound()));
$('#accepting').addEventListener('click', toggleAccepting);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

async function main() {
  try {
    await loadAll();
  } catch {
    // Si fue 401, panelApi ya mandó a la página de entrada. Si fue la red, reintentamos.
    $('#offline').hidden = false;
    setTimeout(main, 5000);
    return;
  }
  $('#offline').hidden = true;
  connect();
  keepAwake();
  setInterval(render, 30_000);                              // actualiza "hace X min"
  setInterval(() => loadAll().catch(() => {}), 5 * 60_000); // red de seguridad
}
main();
