// Página principal: cartel, carta, canasta y pago.
import { t, field, money, percent, applyStatic, setLang, lang } from './i18n.js';
import { api, ApiError, closingTime, formatTime, weekRows, cartStore } from './shared.js';

const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.filter(Boolean));
  return node;
};

const state = {
  info: null,
  menu: null,
  items: new Map(),     // id → producto (con sus grupos de opciones)
  options: new Map(),   // id → opción
  cart: cartStore.load(),
  tipPct: 0,
  sheet: { item: null, qty: 1 },
};

// ---------- Focos del cartel ----------
function buildBulbs() {
  document.querySelectorAll('.bulbs').forEach((row, r) => {
    for (let i = 0; i < 12; i++) {
      const b = el('i');
      // la fila de abajo se prende en sentido contrario: da la vuelta como un marco de focos
      b.style.setProperty('--i', r === 0 ? i : 23 - i);
      row.append(b);
    }
    requestAnimationFrame(() => row.classList.add('lit'));
  });
}

// ---------- Estado (abierto / cerrado) ----------
function renderStatus() {
  const { info } = state;
  const status = $('#status');
  if (!info) return;
  status.hidden = false;
  status.classList.remove('is-open', 'is-closed');
  if (info.openNow === false) {
    status.textContent = t('status.closed');
    status.classList.add('is-closed');
  } else if (!info.canOrderNow) {
    // Abierto (o sin horario) pero el dueño pausó los pedidos en línea
    status.textContent = t('status.paused');
    status.classList.add('is-closed');
  } else if (info.openNow === true) {
    const close = closingTime(info.weeklyHours, info.timezone);
    status.textContent = close ? t('status.openUntil', { time: formatTime(close) }) : t('status.open');
    status.classList.add('is-open');
  } else {
    status.hidden = true; // horario sin configurar: no inventamos nada
  }
}

function renderHours() {
  const box = $('#hours');
  box.replaceChildren();
  const wh = state.info?.weeklyHours;
  if (!wh) { box.append(el('p', { text: t('visit.hoursTbd') })); return; }
  const today = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: state.info.timezone }).format(new Date()).toLowerCase().slice(0, 3);
  const dl = el('dl', { class: 'hours' });
  for (const row of weekRows(wh)) {
    const cls = row.key === today ? 'today' : null;
    const value = row.ranges.length
      ? row.ranges.map(([a, b]) => `${formatTime(a)} – ${formatTime(b)}`).join(', ')
      : t('visit.closedDay');
    dl.append(el('dt', { class: cls, text: row.name }), el('dd', { class: cls, text: value }));
  }
  box.append(dl);
}

// ---------- La carta ----------
function renderMenu() {
  const menuBox = $('#menu');
  const tabs = $('#carta-tabs');
  menuBox.replaceChildren();
  tabs.replaceChildren();
  $('#carta-tax').textContent = state.info?.pricesIncludeTax ? t('menu.taxIncluded') : t('menu.plusTax');

  for (const cat of state.menu.categories) {
    if (!cat.items.length) continue;
    const id = `cat-${cat.slug}`;
    tabs.append(el('a', { href: `#${id}`, text: field(cat, 'name') }));

    const list = el('ul', { class: 'cat-items' });
    for (const item of cat.items) {
      const photo = item.image_url
        ? el('img', { class: 'item-photo', src: item.image_url, alt: '', loading: 'lazy', decoding: 'async', width: 240, height: 240 })
        : null;
      const btn = el('button', { type: 'button', class: photo ? 'item has-photo' : 'item', disabled: !item.orderable, 'data-id': item.id },
        photo,
        el('span', { class: 'item-name', text: field(item, 'name') }),
        el('span', { class: 'item-price', text: item.orderable ? money(item.price_cents) : '' }),
        field(item, 'description') ? el('span', { class: 'item-desc', text: field(item, 'description') }) : el('span'),
        el('span', { class: 'item-add', 'aria-hidden': 'true', text: item.orderable ? `+ ${t('menu.add')}` : t('menu.notAvailable') }));
      btn.setAttribute('aria-label', `${t('menu.add')}: ${field(item, 'name')}${item.orderable ? `, ${money(item.price_cents)}` : ''}`);
      list.append(el('li', {}, btn));
    }

    const section = el('section', { class: 'cat', id, 'aria-labelledby': `${id}-t` },
      el('h3', { class: 'cat-title', id: `${id}-t`, text: field(cat, 'name') }), list);

    // Como en la carta impresa: la lista de carnes va después del menú principal
    const meatGroup = cat.items.flatMap((i) => i.optionGroups).find((g) => g.slug === 'carne');
    if (meatGroup) {
      section.append(el('div', { class: 'meats' },
        el('h4', { text: t('menu.meats') }),
        el('p', { text: meatGroup.options.map((o) => field(o, 'name')).join(', ') })));
    }
    menuBox.append(section);
  }
}

// ---------- Elegir opciones (ventana del platillo) ----------
function openSheet(item) {
  state.sheet = { item, qty: 1 };
  $('#sheet-title').textContent = field(item, 'name');
  $('#sheet-desc').textContent = field(item, 'description') || '';
  $('#sheet-desc').hidden = !field(item, 'description');
  const photo = $('#sheet-photo');
  photo.hidden = !item.image_url;
  if (item.image_url) photo.src = item.image_url; else photo.removeAttribute('src');
  $('#sheet-notes').value = '';
  $('#sheet-error').hidden = true;

  const groups = $('#sheet-groups');
  groups.replaceChildren();
  for (const g of item.optionGroups) {
    const chips = el('div', { class: 'chips' });
    for (const o of g.options) {
      const extra = o.extra_cents ? el('small', { text: ` +${money(o.extra_cents)}` }) : null;
      chips.append(el('label', { class: 'chip' },
        el('input', { type: 'radio', name: `g${g.id}`, value: o.id, required: true }),
        el('span', {}, field(o, 'name'), extra)));
    }
    groups.append(el('fieldset', { class: 'group' }, el('legend', { text: field(g, 'name') }), chips));
  }
  updateSheetTotal();
  $('#item-sheet').showModal();
}

function sheetSelection() {
  return state.sheet.item.optionGroups.map((g) => {
    const checked = document.querySelector(`#sheet-groups input[name="g${g.id}"]:checked`);
    return { group: g, optionId: checked ? Number(checked.value) : null };
  });
}

function updateSheetTotal() {
  const { item, qty } = state.sheet;
  const extras = sheetSelection().reduce((s, { optionId }) => s + (optionId ? state.options.get(optionId).extra_cents : 0), 0);
  $('#qty').textContent = qty;
  $('#qty-less').disabled = qty <= 1;
  $('#sheet-add').textContent = t('sheet.add', { price: money((item.price_cents + extras) * qty) });
}

function addFromSheet(event) {
  event.preventDefault();
  const sel = sheetSelection();
  const missing = sel.find((s) => !s.optionId);
  if (missing) {
    const err = $('#sheet-error');
    err.textContent = t('sheet.pick', { group: field(missing.group, 'name').toLowerCase() });
    err.hidden = false;
    document.querySelector(`#sheet-groups input[name="g${missing.group.id}"]`).focus();
    return;
  }
  const optionIds = sel.map((s) => s.optionId);
  const notes = $('#sheet-notes').value.trim();
  addToCart({ menuItemId: state.sheet.item.id, optionIds, quantity: state.sheet.qty, notes });
  $('#item-sheet').close();
  const label = [field(state.sheet.item, 'name'), ...optionIds.map((id) => field(state.options.get(id), 'name'))].join(' · ');
  toast(t('toast.added', { item: `${state.sheet.qty} × ${label}` }));
}

// ---------- Canasta ----------
const lineKey = (l) => `${l.menuItemId}|${[...l.optionIds].sort((a, b) => a - b).join(',')}|${l.notes || ''}`;

function addToCart(line) {
  const existing = state.cart.find((l) => lineKey(l) === lineKey(line));
  if (existing) existing.quantity = Math.min(50, existing.quantity + line.quantity);
  else state.cart.push(line);
  saveCart(true);
}

function saveCart(bump = false) {
  // Quitamos líneas de productos u opciones que ya no existen o se agotaron
  state.cart = state.cart.filter((l) => state.items.get(l.menuItemId)?.orderable && l.optionIds.every((id) => state.options.has(id)));
  cartStore.save(state.cart);
  renderCart();
  if (bump) {
    const c = $('#cart-count');
    c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  }
}

function lineUnit(l) {
  const item = state.items.get(l.menuItemId);
  return item.price_cents + l.optionIds.reduce((s, id) => s + state.options.get(id).extra_cents, 0);
}

function totals() {
  const subtotal = state.cart.reduce((s, l) => s + lineUnit(l) * l.quantity, 0);
  const bps = state.info?.taxRateBps || 0;
  const included = Boolean(state.info?.pricesIncludeTax);
  const tax = included ? subtotal - Math.round((subtotal * 10000) / (10000 + bps)) : Math.round((subtotal * bps) / 10000);
  const tip = Math.round((subtotal * state.tipPct) / 100);
  return { subtotal, tax, tip, total: subtotal + (included ? 0 : tax) + tip, bps, included };
}

function renderCart() {
  const count = state.cart.reduce((s, l) => s + l.quantity, 0);
  const tt = totals();
  $('#cart-count').textContent = count;
  $('#cart-bar').hidden = count === 0;
  $('#cart-bar-summary').textContent = `${count} · ${money(tt.total)}`;
  $('#cart-empty').hidden = count > 0;
  $('#checkout').hidden = count === 0;

  const ul = $('#cart-lines');
  ul.replaceChildren();
  state.cart.forEach((l, idx) => {
    const item = state.items.get(l.menuItemId);
    const opts = l.optionIds.map((id) => field(state.options.get(id), 'name'));
    if (l.notes) opts.push(`“${l.notes}”`);
    const name = field(item, 'name');
    const less = el('button', { type: 'button', 'aria-label': t('sheet.less'), text: '−' });
    const more = el('button', { type: 'button', 'aria-label': t('sheet.more'), text: '+' });
    const remove = el('button', { type: 'button', class: 'link-btn', text: t('cart.remove', { item: '' }).trim() });
    remove.setAttribute('aria-label', t('cart.remove', { item: name }));
    less.disabled = l.quantity <= 1;
    less.addEventListener('click', () => { l.quantity -= 1; saveCart(); });
    more.addEventListener('click', () => { l.quantity = Math.min(50, l.quantity + 1); saveCart(); });
    remove.addEventListener('click', () => { state.cart.splice(idx, 1); saveCart(); });
    ul.append(el('li', { class: 'cart-line' },
      el('span', { class: 'cart-line-name', text: name }),
      el('span', { class: 'cart-line-price', text: money(lineUnit(l) * l.quantity) }),
      opts.length ? el('span', { class: 'cart-line-opts', text: opts.join(' · ') }) : null,
      el('div', { class: 'cart-line-actions' },
        el('div', { class: 'stepper', role: 'group', 'aria-label': t('sheet.quantity') }, less, el('output', { text: String(l.quantity) }), more),
        remove)));
  });

  // Propina
  const tips = $('#tips');
  tips.replaceChildren();
  for (const pct of [0, 10, 15, 20]) {
    const input = el('input', { type: 'radio', name: 'tip', value: pct, checked: state.tipPct === pct });
    input.addEventListener('change', () => { state.tipPct = pct; renderCart(); });
    tips.append(el('label', { class: 'chip' }, input, el('span', { text: pct ? `${pct}%` : t('cart.noTip') })));
  }

  const dl = $('#totals');
  dl.replaceChildren(
    el('dt', { text: t('cart.subtotal') }), el('dd', { text: money(tt.subtotal) }),
    el('dt', { text: t(tt.included ? 'cart.taxIncluded' : 'cart.tax', { rate: percent(tt.bps) }) }), el('dd', { text: money(tt.tax) }),
    el('dt', { text: t('cart.tip') }), el('dd', { text: money(tt.tip) }),
    el('dt', { class: 'grand', text: t('cart.total') }), el('dd', { class: 'grand', text: money(tt.total) }));

  const pay = $('#pay');
  pay.textContent = t('cart.pay', { total: money(tt.total) });
  pay.disabled = !state.info?.canOrderNow;
  const err = $('#checkout-error');
  if (state.info && !state.info.canOrderNow) { err.textContent = t('error.closed'); err.hidden = false; }
}

async function checkout(event) {
  event.preventDefault();
  const err = $('#checkout-error');
  err.hidden = true;
  const name = $('#c-name');
  const phone = $('#c-phone');
  const phoneOk = /^[0-9+()\-.\s]{7,20}$/.test(phone.value.trim());
  name.setAttribute('aria-invalid', String(!name.value.trim()));
  phone.setAttribute('aria-invalid', String(!phoneOk));
  if (!name.value.trim() || !phoneOk) {
    err.textContent = t('error.form');
    err.hidden = false;
    (!name.value.trim() ? name : phone).focus();
    return;
  }

  const pay = $('#pay');
  pay.disabled = true;
  pay.textContent = t('cart.paying');
  try {
    const order = await api('/orders', {
      method: 'POST',
      body: {
        customer: { name: name.value.trim(), phone: phone.value.trim(), email: $('#c-email').value.trim() },
        items: state.cart.map(({ menuItemId, optionIds, quantity, notes }) => ({ menuItemId, optionIds, quantity, notes: notes || undefined })),
        tipCents: totals().tip,
        notes: $('#c-notes').value.trim() || undefined,
      },
    });
    cartStore.setPending(order.publicId);
    window.location.assign(order.checkoutUrl); // página de pago de Stripe
  } catch (e) {
    const key = e instanceof ApiError
      ? ({ 409: 'error.closed', 422: 'error.item', 400: 'error.form', 502: 'error.payment', 429: 'error.generic' }[e.status] || 'error.generic')
      : 'error.generic';
    // En español mostramos el detalle exacto del servidor (sus mensajes están en español)
    err.textContent = lang === 'es' && e instanceof ApiError && e.status < 500 ? e.message : t(key);
    err.hidden = false;
    renderCart();
    if (e.status === 422) refresh();
  }
}

// ---------- Avisos ----------
let toastTimer;
function toast(msg) {
  const box = $('#toast');
  box.textContent = msg;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
}

// ---------- Arranque ----------
function indexMenu() {
  state.items.clear();
  state.options.clear();
  for (const cat of state.menu.categories) {
    for (const item of cat.items) {
      state.items.set(item.id, item);
      for (const g of item.optionGroups) for (const o of g.options) state.options.set(o.id, o);
    }
  }
}

function renderAll() {
  applyStatic();
  document.title = t('meta.title');
  renderStatus();
  renderHours();
  if (state.menu) { renderMenu(); renderCart(); }
}

async function refresh() {
  try {
    const [info, menu] = await Promise.all([api('/info'), api('/menu')]);
    state.info = info;
    state.menu = menu;
    indexMenu();
    renderAll();
    saveCart();
  } catch {
    $('#menu').replaceChildren(el('p', { class: 'carta-msg', text: t('menu.error') }));
  }
}

function wire() {
  $('#lang-switch').addEventListener('click', () => { setLang(lang === 'es' ? 'en' : 'es'); renderAll(); });
  $('#menu').addEventListener('click', (e) => {
    const btn = e.target.closest('.item');
    if (btn && !btn.disabled) openSheet(state.items.get(Number(btn.dataset.id)));
  });
  $('#sheet-groups').addEventListener('change', () => { $('#sheet-error').hidden = true; updateSheetTotal(); });
  $('#qty-less').addEventListener('click', () => { state.sheet.qty = Math.max(1, state.sheet.qty - 1); updateSheetTotal(); });
  $('#qty-more').addEventListener('click', () => { state.sheet.qty = Math.min(50, state.sheet.qty + 1); updateSheetTotal(); });
  $('#sheet-form').addEventListener('submit', addFromSheet);
  $('#sheet-close').addEventListener('click', () => $('#item-sheet').close());

  const cart = $('#cart');
  const openCart = () => { renderCart(); cart.showModal(); };
  $('#cart-open').addEventListener('click', openCart);
  $('#cart-bar').addEventListener('click', openCart);
  $('#cart-close').addEventListener('click', () => cart.close());
  $('#checkout').addEventListener('submit', checkout);

  // Tocar fuera de la ventana la cierra
  for (const d of [$('#item-sheet'), cart]) {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }
  // Al volver del pago con "atrás", recargamos la disponibilidad
  window.addEventListener('pageshow', (e) => { if (e.persisted) refresh(); });
}

buildBulbs();
applyStatic();
wire();
refresh();
