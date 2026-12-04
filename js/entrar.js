// Inicio de sesión del equipo. Después de entrar vuelve a la página de donde venía (cocina o panel).
import { lang, setLang } from './i18n.js';
import { api, ApiError, page } from './shared.js';
import { pt, applyPanelStatic } from './panel-i18n.js';

const ALLOWED = ['/cocina', '/admin'];
const next = new URLSearchParams(location.search).get('next');
const target = ALLOWED.includes(next) ? next : '/admin'; // nunca redirigir a otro sitio

const form = document.getElementById('login');
const error = document.getElementById('login-error');

applyPanelStatic();
document.getElementById('lang-switch').addEventListener('click', () => {
  setLang(lang === 'es' ? 'en' : 'es');
  applyPanelStatic();
});

// Si ya hay sesión abierta, no hace falta volver a entrar.
api('/admin/me').then(() => location.replace(page(target))).catch(() => {});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  error.hidden = true;
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    await api('/admin/login', {
      method: 'POST',
      body: { email: form.email.value.trim(), password: form.password.value },
    });
    location.replace(page(target));
  } catch (err) {
    error.textContent = err instanceof ApiError && err.status === 429 ? pt('login.tooMany')
      : err instanceof ApiError && (err.status === 401 || err.status === 400) ? pt('login.wrong')
      : pt('panel.error');
    error.hidden = false;
    btn.disabled = false;
  }
});
