// API de demostración: hace lo mismo que el servidor real, pero dentro del navegador.
// Los pedidos se guardan en este navegador (localStorage) y se avisan entre pestañas,
// así la "cocina" abierta en una pestaña recibe los pedidos hechos en otra.
// Nada sale del navegador: no hay pagos reales ni datos enviados a ningún lado.
import DATA from './demo-data.js';
import { ApiError } from './shared.js';

const KEY = 'tlg-demo-v1';
const TZ = DATA.settings.timezone;
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('tlg-demo') : null;
const listeners = new Set();
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- Estado ----------
function fresh() {
  return { items: clone(DATA.items), options: clone(DATA.options), settings: clone(DATA.settings), orders: [], nextId: 1 };
}
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); }
}
function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
export function demoReset() {
  localStorage.removeItem(KEY);
  localStorage.removeItem('tlg-cart');
  localStorage.removeItem('tlg-pending-order');
}

function emit(order) {
  listeners.forEach((fn) => fn(clone(order)));
  channel?.postMessage(order);
}
export function demoSubscribe(fn) {
  listeners.add(fn);
  channel?.addEventListener('message', (e) => fn(e.data));
}

// ---------- Utilidades ----------
const img = (url) => (url ? url.replace(/^\//, '') : null); // rutas relativas para hosting estático
function businessDate(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function isOpenAt(weekly, date = new Date()) {
  if (!weekly) return null;
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  const d = days.indexOf(p.weekday.toLowerCase().slice(0, 3));
  const now = Number(p.hour) * 60 + Number(p.minute);
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  for (const [o, c] of weekly[days[d]] || []) {
    let cc = toMin(c); if (cc <= toMin(o)) cc += 1440;
    if (now >= toMin(o) && now < cc) return true;
  }
  for (const [o, c] of weekly[days[(d + 6) % 7]] || []) if (toMin(c) <= toMin(o) && now < toMin(c)) return true;
  return false;
}
function orderingStatus(s) {
  const openNow = isOpenAt(s.weekly_hours);
  if (!s.accepting_orders) return { openNow, canOrderNow: false, reason: 'Pedidos en línea pausados por el momento.' };
  if (openNow === false) return { openNow, canOrderNow: false, reason: 'Estamos cerrados ahora.' };
  return { openNow, canOrderNow: true, reason: null };
}
function computeTax(subtotal, bps, included) {
  if (included) { const net = Math.round((subtotal * 10000) / (10000 + bps)); return { taxCents: subtotal - net, chargedTaxCents: 0 }; }
  const t = Math.round((subtotal * bps) / 10000);
  return { taxCents: t, chargedTaxCents: t };
}
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20);

const groupsOf = (itemId) => DATA.links.filter((l) => l.menu_item_id === itemId).map((l) => DATA.groups.find((g) => g.id === l.group_id));

function toPublicOrder(o) {
  return {
    publicId: o.public_id, orderNumber: o.order_number, status: o.status,
    customerFirstName: o.customer_name.split(' ')[0],
    items: o.items.map((i) => ({ name: i.item_name, options: i.options_label, quantity: i.quantity,
      unitPriceCents: i.unit_price_cents, lineTotalCents: i.line_total_cents, notes: i.notes })),
    subtotalCents: o.subtotal_cents, taxCents: o.tax_cents, pricesIncludeTax: !!o.prices_include_tax,
    tipCents: o.tip_cents, totalCents: o.total_cents, createdAt: o.created_at, paidAt: o.paid_at,
  };
}

// ---------- Pedidos ----------
function priceCart(state, cartItems, tipCents) {
  const lines = [];
  for (const ci of cartItems) {
    const item = state.items.find((i) => i.id === ci.menuItemId);
    if (!item || !item.is_available) throw new ApiError(422, 'Ese producto ya no está disponible.');
    if (item.price_cents == null) throw new ApiError(422, `${item.name_es} todavía no tiene precio.`);
    const chosen = (ci.optionIds || []).map((id) => state.options.find((o) => o.id === id));
    const labels = [];
    let extra = 0;
    for (const g of groupsOf(item.id)) {
      const picks = chosen.filter((o) => o && o.group_id === g.id);
      if (picks.length !== 1) throw new ApiError(422, `Elige una opción de "${g.name_es}" para ${item.name_es}.`);
      if (!picks[0].is_available) throw new ApiError(422, `Se acabó ${picks[0].name_es}.`);
      labels.push(picks[0].name_es);
      extra += picks[0].extra_cents;
    }
    const qty = Math.max(1, Math.min(50, ci.quantity | 0));
    const unit = item.price_cents + extra;
    lines.push({ item_name: item.name_es, options_label: labels.join(' · '), quantity: qty,
      unit_price_cents: unit, line_total_cents: unit * qty, notes: (ci.notes || '').slice(0, 140) });
  }
  if (!lines.length) throw new ApiError(400, 'La canasta está vacía.');
  const subtotal = lines.reduce((s, l) => s + l.line_total_cents, 0);
  const { taxCents, chargedTaxCents } = computeTax(subtotal, state.settings.tax_rate_bps, state.settings.prices_include_tax);
  const tip = Math.max(0, Math.min(10000, tipCents | 0));
  return { lines, subtotal, taxCents, tip, total: subtotal + chargedTaxCents + tip };
}

function createOrder(state, body) {
  const st = orderingStatus(state.settings);
  if (!st.canOrderNow) throw new ApiError(409, st.reason);
  const name = body.customer?.name?.trim();
  const phone = body.customer?.phone?.trim();
  if (!name || !phone) throw new ApiError(400, 'Faltan tu nombre y teléfono.');
  const p = priceCart(state, body.items || [], body.tipCents);
  const date = businessDate();
  const number = state.orders.filter((o) => o.business_date === date).reduce((m, o) => Math.max(m, o.order_number), 0) + 1;
  const now = new Date().toISOString();
  const order = {
    id: state.nextId++, public_id: randomId(), order_number: number, business_date: date,
    customer_name: name, customer_phone: phone, customer_email: body.customer?.email || null, notes: (body.notes || '').slice(0, 300),
    status: 'pending_payment', subtotal_cents: p.subtotal, tax_cents: p.taxCents, tip_cents: p.tip,
    prices_include_tax: state.settings.prices_include_tax ? 1 : 0, total_cents: p.total, refunded: 0,
    created_at: now, paid_at: null, updated_at: now, items: p.lines,
  };
  state.orders.push(order);
  return order;
}

const TRANSITIONS = { pending_payment: ['paid', 'cancelled'], paid: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['completed', 'cancelled'], completed: [], cancelled: [] };
function changeStatus(state, order, status) {
  if (!TRANSITIONS[order.status].includes(status)) throw new ApiError(409, `No se puede pasar de "${order.status}" a "${status}".`);
  if (status === 'cancelled' && ['paid', 'preparing', 'ready'].includes(order.status)) order.refunded = 1;
  order.status = status;
  if (status === 'paid') order.paid_at = new Date().toISOString();
  order.updated_at = new Date().toISOString();
  return order;
}

// Pedido de un "cliente" inventado, para mostrar cómo llegan a la cocina
const NAMES = ['María', 'José', 'Ashley', 'Luis', 'Carmen', 'Mike', 'Guadalupe', 'Jessica', 'Juan', 'Daniel', 'Rosa', 'Kevin'];
export function demoSimulateOrder() {
  const state = load();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const food = state.items.filter((i) => i.is_available && i.price_cents != null && i.category_id === DATA.categories[0].id);
  const n = 1 + Math.floor(Math.random() * 3);
  const items = [];
  for (let k = 0; k < n; k++) {
    const item = pick(food);
    const optionIds = groupsOf(item.id).map((g) => pick(state.options.filter((o) => o.group_id === g.id && o.is_available)).id);
    items.push({ menuItemId: item.id, optionIds, quantity: item.slug === 'taco' ? 2 + Math.floor(Math.random() * 4) : 1,
      notes: Math.random() < 0.25 ? pick(['sin cebolla', 'sin cilantro', 'salsa aparte', 'bien doradito']) : '' });
  }
  const wasPaused = !state.settings.accepting_orders;
  state.settings.accepting_orders = true; // la simulación funciona aunque estén pausados
  const order = createOrder(state, { customer: { name: pick(NAMES), phone: '8015550100' }, items, tipCents: Math.random() < 0.5 ? 200 : 0 });
  if (wasPaused) state.settings.accepting_orders = false;
  changeStatus(state, order, 'paid');
  save(state);
  emit(order);
  return order;
}

// ---------- Rutas (las mismas que el servidor real) ----------
export async function demoApi(path, { method = 'GET', body } = {}) {
  await new Promise((r) => setTimeout(r, 120)); // una pequeña espera, como en internet
  const state = load();
  const [route, query = ''] = path.split('?');
  const q = new URLSearchParams(query);
  const m = (re) => route.match(re);
  let match;

  if (method === 'GET' && route === '/health') return { ok: true };

  if (method === 'GET' && route === '/info') {
    const s = state.settings;
    return { ...s.business, timezone: s.timezone, weeklyHours: s.weekly_hours, prepMinutes: s.prep_minutes,
      taxRateBps: s.tax_rate_bps, pricesIncludeTax: s.prices_include_tax, ...orderingStatus(s) };
  }

  if (method === 'GET' && route === '/menu') {
    return {
      categories: DATA.categories.map((c) => ({
        id: c.id, slug: c.slug, name_es: c.name_es, name_en: c.name_en,
        items: state.items.filter((i) => i.category_id === c.id && i.is_available).map((i) => ({
          id: i.id, slug: i.slug, name_es: i.name_es, name_en: i.name_en, description_es: i.description_es,
          description_en: i.description_en, price_cents: i.price_cents, image_url: img(i.image_url),
          orderable: i.price_cents != null,
          optionGroups: groupsOf(i.id).map((g) => ({ id: g.id, slug: g.slug, name_es: g.name_es, name_en: g.name_en,
            options: state.options.filter((o) => o.group_id === g.id && o.is_available)
              .map((o) => ({ id: o.id, slug: o.slug, name_es: o.name_es, name_en: o.name_en, extra_cents: o.extra_cents })) })),
        })),
      })),
    };
  }

  if (method === 'POST' && route === '/orders') {
    const order = createOrder(state, body);
    save(state);
    emit(order);
    return { publicId: order.public_id, orderNumber: order.order_number, checkoutUrl: `pago-demo.html?id=${order.public_id}`,
      subtotalCents: order.subtotal_cents, taxCents: order.tax_cents, pricesIncludeTax: !!order.prices_include_tax,
      tipCents: order.tip_cents, totalCents: order.total_cents };
  }

  if ((match = m(/^\/orders\/([\w-]+)$/)) && method === 'GET') {
    const o = state.orders.find((x) => x.public_id === match[1]);
    if (!o) throw new ApiError(404, 'Pedido no encontrado.');
    return toPublicOrder(o);
  }

  // Solo demo: lo que hace Stripe cuando el cliente paga
  if ((match = m(/^\/demo\/pay\/([\w-]+)$/)) && method === 'POST') {
    const o = state.orders.find((x) => x.public_id === match[1]);
    if (!o) throw new ApiError(404, 'Pedido no encontrado.');
    if (o.status === 'pending_payment') { changeStatus(state, o, 'paid'); save(state); emit(o); }
    return toPublicOrder(o);
  }

  // ---------- Panel (en la demo no hace falta contraseña) ----------
  if (route === '/admin/me' || route === '/admin/login') return { email: 'demo' };
  if (route === '/admin/logout') return { ok: true };

  if (method === 'GET' && route === '/admin/orders') {
    const date = q.get('date') || businessDate();
    const status = q.get('status');
    return { date, orders: state.orders.filter((o) => o.business_date === date && (!status || o.status === status))
      .sort((a, b) => b.order_number - a.order_number) };
  }
  if ((match = m(/^\/admin\/orders\/(\d+)$/)) && method === 'PATCH') {
    const o = state.orders.find((x) => x.id === Number(match[1]));
    if (!o) throw new ApiError(404, 'Pedido no encontrado.');
    changeStatus(state, o, body.status);
    save(state);
    emit(o);
    return o;
  }

  if (route === '/admin/settings') {
    if (method === 'PATCH') { Object.assign(state.settings, body); save(state); }
    return state.settings;
  }

  if (method === 'GET' && route === '/admin/menu') {
    return {
      categories: DATA.categories,
      items: state.items.map((i) => ({ ...i, image_url: img(i.image_url),
        option_group_ids: DATA.links.filter((l) => l.menu_item_id === i.id).map((l) => l.group_id) })),
      optionGroups: DATA.groups.map((g) => ({ ...g, options: state.options.filter((o) => o.group_id === g.id) })),
    };
  }
  if ((match = m(/^\/admin\/menu-items\/(\d+)$/)) && method === 'PATCH') {
    const item = state.items.find((i) => i.id === Number(match[1]));
    if (!item) throw new ApiError(404, 'No encontrado.');
    const { option_group_ids, ...patch } = body;
    Object.assign(item, patch);
    save(state);
    return { ...item, option_group_ids: DATA.links.filter((l) => l.menu_item_id === item.id).map((l) => l.group_id) };
  }
  if ((match = m(/^\/admin\/options\/(\d+)$/)) && method === 'PATCH') {
    const o = state.options.find((x) => x.id === Number(match[1]));
    if (!o) throw new ApiError(404, 'No encontrado.');
    Object.assign(o, body);
    save(state);
    return o;
  }

  if (method === 'GET' && route === '/admin/reports/daily') {
    const date = q.get('date') || businessDate();
    const sold = state.orders.filter((o) => o.business_date === date && ['paid', 'preparing', 'ready', 'completed'].includes(o.status));
    const sum = (k) => sold.reduce((s, o) => s + o[k], 0);
    const top = new Map();
    for (const o of sold) for (const i of o.items) {
      const k = `${i.item_name}|${i.options_label}`;
      const t = top.get(k) || { item_name: i.item_name, options_label: i.options_label, quantity: 0, revenue_cents: 0 };
      t.quantity += i.quantity; t.revenue_cents += i.line_total_cents; top.set(k, t);
    }
    return { date, orders: sold.length, subtotal_cents: sum('subtotal_cents'), tax_cents: sum('tax_cents'), tip_cents: sum('tip_cents'),
      total_cents: sum('total_cents'), topItems: [...top.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10) };
  }

  throw new ApiError(404, 'No encontrado.');
}
