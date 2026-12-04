// Textos en español e inglés. El sitio elige el idioma del teléfono del cliente
// (si no es español ni inglés, usa inglés) y recuerda si el cliente lo cambia a mano.

const STRINGS = {
  es: {
    'meta.title': 'Tacos Los Gordos | Tacos callejeros en Ogden, UT',
    'nav.menu': 'La carta',
    'nav.visit': 'Cómo llegar',
    'nav.cart': 'Canasta',
    'nav.switch': 'English',
    'nav.switchLabel': 'View the site in English',
    'hero.title': 'Tacos callejeros en Washington Blvd',
    'hero.lead': 'Pide en línea, paga con tarjeta y sigue tu pedido hasta que esté listo para recoger.',
    'hero.cta': 'Pedir para recoger',
    'hero.menu': 'Ver la carta',
    'status.openUntil': 'Abierto · cierra a las {time}',
    'status.open': 'Abierto ahora',
    'status.closed': 'Cerrado ahora',
    'status.paused': 'Pedidos en línea en pausa por ahora',
    'menu.title': 'La carta',
    'menu.plusTax': 'Todos los precios son más impuesto.',
    'menu.taxIncluded': 'Impuesto incluido en los precios.',
    'menu.meats': 'Carnes',
    'menu.add': 'Agregar',
    'menu.notAvailable': 'Precio por confirmar',
    'menu.loading': 'Cargando la carta…',
    'menu.error': 'No pudimos cargar la carta. Recarga la página o llámanos al (385) 492-4955.',
    'sheet.quantity': 'Cantidad',
    'sheet.less': 'Uno menos',
    'sheet.more': 'Uno más',
    'sheet.notes': 'Indicaciones (opcional)',
    'sheet.notesPh': 'Ej.: sin cebolla',
    'sheet.add': 'Agregar a la canasta · {price}',
    'sheet.close': 'Cerrar',
    'sheet.pick': 'Elige {group}',
    'toast.added': 'Agregado a tu canasta: {item}',
    'cart.title': 'Tu canasta',
    'cart.view': 'Ver canasta',
    'cart.empty': 'Tu canasta está vacía. Agrega unos tacos de la carta.',
    'cart.remove': 'Quitar {item}',
    'cart.subtotal': 'Subtotal',
    'cart.tax': 'Impuesto ({rate}%)',
    'cart.taxIncluded': 'Impuesto incluido ({rate}%)',
    'order.tax': 'Impuesto',
    'order.taxIncluded': 'Impuesto incluido',
    'cart.tip': 'Propina',
    'cart.noTip': 'Sin propina',
    'cart.total': 'Total',
    'cart.yourInfo': 'Tus datos para recoger',
    'cart.name': 'Nombre',
    'cart.phone': 'Teléfono',
    'cart.email': 'Correo (opcional, para el recibo)',
    'cart.notes': 'Notas para la cocina (opcional)',
    'cart.pay': 'Pagar {total}',
    'cart.paying': 'Abriendo el pago…',
    'cart.payNote': 'Pagas con tarjeta en la página segura de Stripe. Recoges en 3233 Washington Blvd.',
    'cart.estimate': 'El total final se confirma en la página de pago.',
    'error.generic': 'No pudimos enviar tu pedido. Revisa tu conexión e inténtalo de nuevo.',
    'error.closed': 'Ahora no estamos recibiendo pedidos en línea.',
    'error.item': 'Algo de tu canasta ya no está disponible. Revisa la carta y vuelve a intentarlo.',
    'error.form': 'Revisa tu nombre y tu teléfono.',
    'error.payment': 'No pudimos abrir el pago. Inténtalo de nuevo en un momento.',
    'visit.title': 'Cómo llegar',
    'visit.pickup': 'Los pedidos en línea son para recoger en el local.',
    'visit.hours': 'Horario',
    'visit.hoursTbd': 'Llámanos para confirmar el horario de hoy.',
    'visit.closedDay': 'Cerrado',
    'visit.maps': 'Abrir en Google Maps',
    'visit.call': 'Llamar al (385) 492-4955',
    'footer.rights': 'Tacos Los Gordos · Ogden, Utah',
    'order.title': 'Orden #{n}',
    'order.thanks': '¡Gracias, {name}!',
    'order.pending': 'Estamos confirmando tu pago…',
    'order.paymentCancelled': 'No se completó el pago. Puedes volver a intentarlo desde tu canasta.',
    'order.cancelled': 'Este pedido fue cancelado. Si se cobró, el reembolso a tu tarjeta es automático.',
    'order.ready': '¡Tu pedido está listo! Pasa a recogerlo a 3233 Washington Blvd.',
    'order.auto': 'Esta página se actualiza sola. Guarda el enlace para volver a verla.',
    'order.notFound': 'No encontramos este pedido. Revisa el enlace.',
    'order.back': 'Volver a la carta',
    'order.items': 'Tu pedido',
    'order.step.paid': 'Recibido',
    'order.step.preparing': 'En el comal',
    'order.step.ready': 'Listo para recoger',
    'order.step.completed': 'Entregado',
  },
  en: {
    'meta.title': 'Tacos Los Gordos | Street tacos in Ogden, UT',
    'nav.menu': 'Menu',
    'nav.visit': 'Find us',
    'nav.cart': 'Basket',
    'nav.switch': 'Español',
    'nav.switchLabel': 'Ver el sitio en español',
    'hero.title': 'Street tacos on Washington Blvd',
    'hero.lead': 'Order online, pay by card and follow your order until it’s ready for pickup.',
    'hero.cta': 'Order for pickup',
    'hero.menu': 'See the menu',
    'status.openUntil': 'Open · closes at {time}',
    'status.open': 'Open now',
    'status.closed': 'Closed now',
    'status.paused': 'Online ordering is paused for now',
    'menu.title': 'Our menu',
    'menu.plusTax': 'All prices are plus tax.',
    'menu.taxIncluded': 'Tax included in prices.',
    'menu.meats': 'Meats',
    'menu.add': 'Add',
    'menu.notAvailable': 'Price coming soon',
    'menu.loading': 'Loading the menu…',
    'menu.error': 'We couldn’t load the menu. Reload the page or call us at (385) 492-4955.',
    'sheet.quantity': 'Quantity',
    'sheet.less': 'One less',
    'sheet.more': 'One more',
    'sheet.notes': 'Special requests (optional)',
    'sheet.notesPh': 'E.g. no onion',
    'sheet.add': 'Add to basket · {price}',
    'sheet.close': 'Close',
    'sheet.pick': 'Choose {group}',
    'toast.added': 'Added to your basket: {item}',
    'cart.title': 'Your basket',
    'cart.view': 'View basket',
    'cart.empty': 'Your basket is empty. Add some tacos from the menu.',
    'cart.remove': 'Remove {item}',
    'cart.subtotal': 'Subtotal',
    'cart.tax': 'Tax ({rate}%)',
    'cart.taxIncluded': 'Tax included ({rate}%)',
    'order.tax': 'Sales tax',
    'order.taxIncluded': 'Tax included',
    'cart.tip': 'Tip',
    'cart.noTip': 'No tip',
    'cart.total': 'Total',
    'cart.yourInfo': 'Pickup details',
    'cart.name': 'Name',
    'cart.phone': 'Phone',
    'cart.email': 'Email (optional, for your receipt)',
    'cart.notes': 'Notes for the kitchen (optional)',
    'cart.pay': 'Pay {total}',
    'cart.paying': 'Opening checkout…',
    'cart.payNote': 'You’ll pay by card on Stripe’s secure page. Pick up at 3233 Washington Blvd.',
    'cart.estimate': 'Your final total is confirmed on the payment page.',
    'error.generic': 'We couldn’t send your order. Check your connection and try again.',
    'error.closed': 'We’re not taking online orders right now.',
    'error.item': 'Something in your basket is no longer available. Check the menu and try again.',
    'error.form': 'Check your name and phone number.',
    'error.payment': 'We couldn’t open checkout. Try again in a moment.',
    'visit.title': 'Find us',
    'visit.pickup': 'Online orders are for pickup at the restaurant.',
    'visit.hours': 'Hours',
    'visit.hoursTbd': 'Call us to confirm today’s hours.',
    'visit.closedDay': 'Closed',
    'visit.maps': 'Open in Google Maps',
    'visit.call': 'Call (385) 492-4955',
    'footer.rights': 'Tacos Los Gordos · Ogden, Utah',
    'order.title': 'Order #{n}',
    'order.thanks': 'Thanks, {name}!',
    'order.pending': 'Confirming your payment…',
    'order.paymentCancelled': 'Your payment wasn’t completed. You can try again from your basket.',
    'order.cancelled': 'This order was cancelled. If you were charged, the refund to your card is automatic.',
    'order.ready': 'Your order is ready! Pick it up at 3233 Washington Blvd.',
    'order.auto': 'This page updates on its own. Save the link to come back to it.',
    'order.notFound': 'We couldn’t find this order. Check the link.',
    'order.back': 'Back to the menu',
    'order.items': 'Your order',
    'order.step.paid': 'Received',
    'order.step.preparing': 'On the grill',
    'order.step.ready': 'Ready for pickup',
    'order.step.completed': 'Picked up',
  },
};

const STORAGE_KEY = 'tlg-lang';

function detect() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'es' || saved === 'en') return saved;
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const code = l.toLowerCase().slice(0, 2);
    if (code === 'es' || code === 'en') return code;
  }
  return 'en';
}

export let lang = detect();

export function t(key, vars = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// Campo bilingüe de la API: field(item, 'name') → item.name_es o item.name_en
export const field = (obj, name) => obj[`${name}_${lang}`] || obj[`${name}_es`];

const locale = () => (lang === 'es' ? 'es-US' : 'en-US');
export const money = (cents) =>
  new Intl.NumberFormat(locale(), { style: 'currency', currency: 'USD' }).format(cents / 100);
export const percent = (bps) =>
  new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(bps / 100);
export const intlLocale = locale;

// Rellena los textos fijos del HTML: data-i18n="clave" y data-i18n-attr="aria-label:clave"
export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr.trim(), t(key.trim()));
    });
  });
}

export function setLang(next) {
  lang = next;
  localStorage.setItem(STORAGE_KEY, next);
}
