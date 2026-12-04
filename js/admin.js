// Panel del dueño: carta (precios, agotados, textos), ajustes (pedidos, horario, impuesto) y ventas.
import { $, el, panelApi, toast, wireTopbar, pt } from './panel-common.js';
import { field, money, intlLocale } from './i18n.js';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']; // la semana empieza el lunes
const TABS = { menu: 'carta', settings: 'ajustes', sales: 'ventas' };

const state = { menu: null, settings: null, reportDate: null, tab: 'menu' };

// ---------- Utilidades ----------
const centsToInput = (c) => (c == null ? '' : (c / 100).toFixed(2));
function inputToCents(value) {
  const v = value.trim().replace(',', '.').replace(/^\$/, '');
  if (v === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(v)) return undefined; // undefined = no válido
  return Math.round(Number(v) * 100);
}

async function save(path, body) {
  try {
    const out = await panelApi(path, { method: 'PATCH', body });
    toast(pt('panel.saved'), 'ok');
    return out;
  } catch (e) {
    toast(e.message || pt('panel.error'), 'error');
    return null;
  }
}

function availabilitySwitch(checked, onChange) {
  const label = el('span', { text: pt(checked ? 'a.available' : 'a.soldOut') });
  const input = el('input', { type: 'checkbox', class: 'switch', checked });
  input.addEventListener('change', async () => {
    input.disabled = true;
    const ok = await onChange(input.checked);
    if (!ok) input.checked = !input.checked; // no se guardó: lo dejamos como estaba
    label.textContent = pt(input.checked ? 'a.available' : 'a.soldOut');
    input.closest('.m-row')?.classList.toggle('off', !input.checked);
    input.disabled = false;
  });
  return el('label', { class: 'switch-row compact' }, input, label);
}

function priceInput(cents, onSave, { allowEmpty = true, label }) {
  const input = el('input', { type: 'text', inputmode: 'decimal', value: centsToInput(cents), 'aria-label': label, autocomplete: 'off' });
  let current = cents;
  input.addEventListener('change', async () => {
    const next = inputToCents(input.value);
    if (next === undefined || (next === null && !allowEmpty)) {
      toast(pt('a.badPrice'), 'error');
      input.value = centsToInput(current);
      return;
    }
    if (next === current) return;
    if (await onSave(next)) current = next;
    input.value = centsToInput(current);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  return el('span', { class: 'money-input' }, el('span', { 'aria-hidden': 'true', text: '$' }), input);
}

// ---------- Carta ----------
function itemRow(item) {
  const name = el('span', { class: 'm-name', text: field(item, 'name') });
  const noPrice = el('small', { class: 'm-warn', text: pt('a.noPrice'), hidden: item.price_cents != null });

  const price = priceInput(item.price_cents, async (cents) => {
    const out = await save(`/admin/menu-items/${item.id}`, { price_cents: cents });
    if (out) { Object.assign(item, out); noPrice.hidden = out.price_cents != null; }
    return !!out;
  }, { label: `${pt('a.price')}: ${field(item, 'name')}` });

  const avail = availabilitySwitch(!!item.is_available, async (on) => {
    const out = await save(`/admin/menu-items/${item.id}`, { is_available: on });
    if (out) Object.assign(item, out);
    return !!out;
  });

  // Textos: nombre y descripción en los dos idiomas
  const f = (key, labelKey, multiline) => {
    const id = `i${item.id}-${key}`;
    const input = multiline
      ? el('textarea', { id, rows: 2, maxlength: 300 })
      : el('input', { id, maxlength: 80, required: true });
    input.value = item[key] ?? '';
    return el('div', { class: 'field' }, el('label', { for: id, text: pt(labelKey) }), input);
  };
  const form = el('form', { class: 'm-edit', novalidate: true },
    el('div', { class: 'two' }, f('name_es', 'a.nameEs'), f('name_en', 'a.nameEn')),
    el('div', { class: 'two' }, f('description_es', 'a.descEs', true), f('description_en', 'a.descEn', true)),
    el('button', { type: 'submit', class: 'btn btn-small', text: pt('a.save') }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(['name_es', 'name_en', 'description_es', 'description_en']
      .map((k) => [k, form.querySelector(`#i${item.id}-${k}`).value.trim()]));
    const out = await save(`/admin/menu-items/${item.id}`, body);
    if (out) { Object.assign(item, out); name.textContent = field(item, 'name'); }
  });

  return el('div', { class: `m-row${item.is_available ? '' : ' off'}` },
    el('div', { class: 'm-main' },
      el('div', { class: 'm-title' }, name, noPrice),
      price,
      avail),
    el('details', { class: 'm-details' }, el('summary', { text: pt('a.edit') }), form));
}

function optionRow(option) {
  const extra = priceInput(option.extra_cents, async (cents) => {
    const out = await save(`/admin/options/${option.id}`, { extra_cents: cents });
    if (out) Object.assign(option, out);
    return !!out;
  }, { allowEmpty: false, label: `${pt('a.extra')}: ${field(option, 'name')}` });

  return el('div', { class: `m-row slim${option.is_available ? '' : ' off'}` },
    el('div', { class: 'm-main' },
      el('span', { class: 'm-name small', text: field(option, 'name') }),
      el('span', { class: 'extra' }, el('small', { class: 'muted', text: `${pt('a.extra')} ` }), extra),
      availabilitySwitch(!!option.is_available, async (on) => {
        const out = await save(`/admin/options/${option.id}`, { is_available: on });
        if (out) Object.assign(option, out);
        return !!out;
      })));
}

function renderMenu() {
  const { categories, items, optionGroups } = state.menu;
  $('#menu-items').replaceChildren(...categories.map((cat) => {
    const list = items.filter((i) => i.category_id === cat.id);
    if (!list.length) return null;
    return el('section', { class: 'box' }, el('h2', { class: 'box-title', text: field(cat, 'name') }), ...list.map(itemRow));
  }).filter(Boolean));

  $('#menu-options').replaceChildren(...optionGroups.filter((g) => g.options.length).map((g) =>
    el('section', { class: 'box' }, el('h3', { class: 'box-title', text: field(g, 'name') }), ...g.options.map(optionRow))));
}

async function loadMenu() {
  state.menu = await panelApi('/admin/menu');
  renderMenu();
}

// ---------- Ajustes ----------
function dayName(i) {
  // 1 de enero de 2024 fue lunes
  return new Intl.DateTimeFormat(intlLocale(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i)));
}

function renderHours() {
  const wh = state.settings.weekly_hours;
  const box = $('#s-hours');
  box.replaceChildren(...DAYS.map((d, i) => {
    // Este panel maneja un turno por día. (El servidor acepta hasta 4; si algún día se necesitan
    // turnos partidos, se agrega aquí.)
    const range = wh?.[d]?.[0];
    const closed = !!wh && !range;
    const open = el('input', { type: 'time', id: `h-${d}-open`, value: range?.[0] ?? '', 'aria-label': `${dayName(i)} · ${pt('s.open')}` });
    const close = el('input', { type: 'time', id: `h-${d}-close`, value: range ? (range[1] === '24:00' ? '00:00' : range[1]) : '', 'aria-label': `${dayName(i)} · ${pt('s.close')}` });
    const isClosed = el('input', { type: 'checkbox', id: `h-${d}-closed`, checked: closed });
    isClosed.addEventListener('change', syncHours);
    return el('div', { class: 'hours-row' },
      el('span', { class: 'day', text: dayName(i) }),
      el('label', { class: 'closed' }, isClosed, el('span', { text: pt('s.closed') })),
      el('label', {}, el('small', { text: pt('s.open') }), open),
      el('label', {}, el('small', { text: pt('s.close') }), close));
  }));
}

// Bloquea las horas de los días cerrados (o todas, si no se usa horario)
function syncHours() {
  const use = $('#s-use-hours').checked;
  for (const d of DAYS) {
    const closed = $(`#h-${d}-closed`);
    if (!closed) continue;
    closed.disabled = !use;
    $(`#h-${d}-open`).disabled = $(`#h-${d}-close`).disabled = !use || closed.checked;
  }
}

function renderSettings() {
  const s = state.settings;
  $('#s-accepting').checked = s.accepting_orders;
  $('#s-prep').value = s.prep_minutes;
  $('#s-use-hours').checked = !!s.weekly_hours;
  $('#s-rate').value = (s.tax_rate_bps / 100).toString();
  $('#s-included').checked = s.prices_include_tax;
  $('#s-confirmed').checked = s.tax_rate_confirmed;
  renderHours();
  syncHours();
}

function readHours() {
  if (!$('#s-use-hours').checked) return null;
  const out = {};
  for (const d of DAYS) {
    if ($(`#h-${d}-closed`).checked) { out[d] = []; continue; }
    const open = $(`#h-${d}-open`).value;
    let close = $(`#h-${d}-close`).value;
    if (!open || !close) throw new Error(pt('s.badHours'));
    if (close === '00:00') close = '24:00'; // "cierra a medianoche"
    out[d] = [[open, close]];
  }
  return out;
}

async function saveSettings(e) {
  e.preventDefault();
  const error = $('#settings-error');
  error.hidden = true;
  let body;
  try {
    body = {
      accepting_orders: $('#s-accepting').checked,
      prep_minutes: Number($('#s-prep').value),
      weekly_hours: readHours(),
      tax_rate_bps: Math.round(Number($('#s-rate').value) * 100),
      prices_include_tax: $('#s-included').checked,
      tax_rate_confirmed: $('#s-confirmed').checked,
    };
  } catch (err) {
    error.textContent = err.message;
    error.hidden = false;
    return;
  }
  try {
    state.settings = await panelApi('/admin/settings', { method: 'PATCH', body });
    renderSettings();
    toast(pt('panel.saved'), 'ok');
  } catch (err) {
    error.textContent = err.message || pt('panel.error');
    error.hidden = false;
  }
}

async function loadSettings() {
  state.settings = await panelApi('/admin/settings');
  renderSettings();
}

// ---------- Ventas ----------
function stat(labelKey, value) {
  return el('div', { class: 'stat' }, el('span', { class: 'stat-label', text: pt(labelKey) }), el('span', { class: 'stat-value', text: value }));
}

async function loadReport(date) {
  const q = date ? `?date=${date}` : '';
  const [report, { orders }] = await Promise.all([panelApi(`/admin/reports/daily${q}`), panelApi(`/admin/orders${q}`)]);
  state.reportDate = report.date;
  $('#r-date').value = report.date;

  const tz = state.settings?.timezone || 'America/Denver';
  const clock = (iso) => new Intl.DateTimeFormat(intlLocale(), { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(iso));

  const box = $('#report');
  if (!report.orders && !orders.length) {
    box.replaceChildren(el('p', { class: 'muted empty', text: pt('r.none') }));
    return;
  }
  box.replaceChildren(
    el('div', { class: 'stats' },
      stat('r.orders', String(report.orders)),
      stat('r.subtotal', money(report.subtotal_cents)),
      stat('r.tax', money(report.tax_cents)),
      stat('r.tip', money(report.tip_cents)),
      stat('r.total', money(report.total_cents))),
    report.topItems.length ? el('section', { class: 'box' },
      el('h2', { class: 'box-title', text: pt('r.top') }),
      el('table', { class: 'table' }, el('tbody', {}, ...report.topItems.map((i) => el('tr', {},
        el('td', {}, i.item_name, i.options_label ? el('small', { class: 'muted', text: ` · ${i.options_label}` }) : null),
        el('td', { class: 'num', text: `${i.quantity}×` }),
        el('td', { class: 'num', text: money(i.revenue_cents) })))))) : null,
    el('section', { class: 'box' },
      el('h2', { class: 'box-title', text: pt('r.list') }),
      el('table', { class: 'table' }, el('tbody', {}, ...orders.map((o) => el('tr', {},
        el('td', { class: 'num' }, el('b', { text: `#${o.order_number}` })),
        el('td', { text: clock(o.paid_at || o.created_at) }),
        el('td', {}, o.customer_name, el('small', { class: 'muted', text: ` · ${o.items.map((i) => `${i.quantity}× ${i.item_name}`).join(', ')}` })),
        el('td', {}, el('span', { class: `badge ${o.status}`, text: pt(`status.${o.status}`) }), o.refunded ? el('small', { class: 'muted', text: ` (${pt('r.refunded')})` }) : null),
        el('td', { class: 'num', text: money(o.total_cents) })))))));
}

// ---------- Pestañas ----------
const loaded = {};
async function showTab(tab) {
  state.tab = tab;
  for (const t of Object.keys(TABS)) {
    $(`#tab-${t}`).setAttribute('aria-selected', String(t === tab));
    $(`#view-${t}`).hidden = t !== tab;
  }
  history.replaceState(null, '', `#${TABS[tab]}`);
  if (loaded[tab]) return;
  loaded[tab] = true;
  try {
    if (tab === 'menu') await loadMenu();
    if (tab === 'settings') await loadSettings();
    if (tab === 'sales') { if (!state.settings) await loadSettings(); await loadReport(); }
  } catch {
    loaded[tab] = false;
    toast(pt('panel.error'), 'error');
  }
}

function rerender() {
  if (state.menu) renderMenu();
  if (state.settings) renderSettings();
  if (state.reportDate) loadReport(state.reportDate).catch(() => {});
}

wireTopbar(rerender);
for (const t of Object.keys(TABS)) $(`#tab-${t}`).addEventListener('click', () => showTab(t));
$('#settings').addEventListener('submit', saveSettings);
$('#s-use-hours').addEventListener('change', syncHours);
$('#r-date').addEventListener('change', (e) => { if (e.target.value) loadReport(e.target.value).catch(() => toast(pt('panel.error'), 'error')); });

// La pestaña sale de la dirección (/admin#ajustes), así un enlace o "atrás" abre la correcta
const tabFromHash = () => Object.entries(TABS).find(([, h]) => `#${h}` === location.hash)?.[0] || 'menu';
window.addEventListener('hashchange', () => showTab(tabFromHash()));
showTab(tabFromHash());
