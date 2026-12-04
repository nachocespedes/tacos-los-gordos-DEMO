// Reemplaza a la página de Stripe en la demo. No pide ni guarda datos de tarjeta: solo simula el pago.
import { lang, money } from './i18n.js';
import { api } from './shared.js';

const T = {
  es: { tag: 'Pago simulado · demo', title: 'Aquí se paga', lead: 'En la página real, este paso lo hace Stripe: el cliente paga con tarjeta, Apple Pay o Google Pay en una página segura, y el dinero llega a la cuenta del negocio.',
    pay: 'Simular pago de {t}', cancel: 'Cancelar y volver', note: 'Demo: no se cobra nada y no se piden datos de tarjeta.', subtotal: 'Subtotal', tax: 'Impuesto', tip: 'Propina', total: 'Total' },
  en: { tag: 'Simulated payment · demo', title: 'Payment step', lead: 'On the real site, Stripe handles this step: the customer pays by card, Apple Pay or Google Pay on a secure page, and the money goes to the business’s account.',
    pay: 'Simulate paying {t}', cancel: 'Cancel and go back', note: 'Demo: nothing is charged and no card details are requested.', subtotal: 'Subtotal', tax: 'Tax', tip: 'Tip', total: 'Total' },
};
const t = T[lang] || T.es;
const id = new URLSearchParams(location.search).get('id');
const $ = (s) => document.querySelector(s);

document.documentElement.lang = lang;
$('#p-tag').textContent = t.tag;
$('#p-title').textContent = t.title;
$('#p-lead').textContent = t.lead;
$('#p-note').textContent = t.note;
$('#p-cancel').textContent = t.cancel;
$('#p-cancel').href = `pedido.html?id=${encodeURIComponent(id)}&cancelado=1`;

const order = await api(`/orders/${encodeURIComponent(id)}`);
const row = (k, v, cls = '') => { const dt = document.createElement('dt'); const dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dt.className = dd.className = cls; return [dt, dd]; };
$('#p-totals').append(
  ...order.items.flatMap((i) => row(`${i.quantity} × ${i.name}${i.options ? ` (${i.options})` : ''}`, money(i.lineTotalCents))),
  ...row(t.subtotal, money(order.subtotalCents)),
  ...(order.taxCents && !order.pricesIncludeTax ? row(t.tax, money(order.taxCents)) : []),
  ...(order.tipCents ? row(t.tip, money(order.tipCents)) : []),
  ...row(t.total, money(order.totalCents), 'grand'));
const pay = $('#p-pay');
pay.textContent = t.pay.replace('{t}', money(order.totalCents));
pay.disabled = false;
pay.addEventListener('click', async () => {
  pay.disabled = true;
  await api(`/demo/pay/${encodeURIComponent(id)}`, { method: 'POST' });
  location.replace(`pedido.html?id=${encodeURIComponent(id)}&pagado=1`);
});
