// Barra de la demo: deja claro que es una propuesta, y da atajos para recorrerla.
import { demoReset, demoSimulateOrder } from './demo-api.js';
import { lang } from './i18n.js';

const T = {
  es: { label: 'DEMO · Propuesta para Tacos Los Gordos — pedidos y pagos simulados', proposal: 'Ver la propuesta', site: 'Página', kitchen: 'Cocina', admin: 'Panel', reset: 'Reiniciar demo', simulate: '+ Simular pedido de un cliente', confirm: '¿Borrar los pedidos y cambios de esta demo?' },
  en: { label: 'DEMO · Proposal for Tacos Los Gordos — simulated orders and payments', proposal: 'See the proposal', site: 'Website', kitchen: 'Kitchen', admin: 'Dashboard', reset: 'Reset demo', simulate: '+ Simulate a customer order', confirm: 'Clear this demo’s orders and changes?' },
};
const t = T[lang] || T.es;
const here = location.pathname.split('/').pop() || 'index.html';

const bar = document.createElement('div');
bar.className = 'demo-bar';
bar.setAttribute('role', 'note');
const link = (href, text) => {
  const a = document.createElement('a');
  a.href = href; a.textContent = text;
  if (here === href) a.setAttribute('aria-current', 'page');
  return a;
};
const label = document.createElement('span');
label.className = 'demo-label';
label.textContent = t.label;
const nav = document.createElement('nav');
nav.append(link('propuesta.html', t.proposal), link('index.html', t.site), link('cocina.html', t.kitchen), link('admin.html', t.admin));
const reset = document.createElement('button');
reset.type = 'button';
reset.textContent = t.reset;
reset.addEventListener('click', () => { if (confirm(t.confirm)) { demoReset(); location.reload(); } });
nav.append(reset);
bar.append(label, nav);

if (here === 'cocina.html') {
  const sim = document.createElement('button');
  sim.type = 'button';
  sim.className = 'demo-simulate';
  sim.textContent = t.simulate;
  sim.addEventListener('click', () => demoSimulateOrder());
  bar.append(sim);
}
document.body.prepend(bar);
