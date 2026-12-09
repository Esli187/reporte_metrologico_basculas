// ===================== CONFIGURACIÓN =====================
// URL de la aplicación web de Apps Script de ESTE reporte (termina en /exec).
const URL_SCRIPT = 'https://script.google.com/macros/s/AKfycbx3HaFY9WsbhmZRVXP07FCCoznECFaiy867mFdco_bqFjIw2UxE3xfxMo6uFFLnnThN/exec';

// Logo para la imagen/PDF (ruta relativa a index.html). Si no existe, se genera sin logo.
const LOGO = '../img/logo.png';

// Títulos de la imagen/PDF
const TITULO = 'CONTROL METROLOGICO DIARIO EN BASCULAS DE PLANTA';
const EMPRESA = 'PRODUCTOS ALIMENTICIOS EL GALPON';

// Número de WhatsApp de destino (opcional), con código de país y sin "+": '573001234567'.
const WHATSAPP_DESTINO = '';

// Equipos del formato, en el mismo orden de la hoja de papel.
const EQUIPOS = [
  { op: 'MEZCLA', nombre: 'TOLVA BASCULA 1' },
  { op: 'MEZCLA', nombre: 'TOLVA BASCULA 2' },
  { op: 'MEZCLA', nombre: 'BASCULA DE PISO 3' },
  { op: 'MEZCLA', nombre: 'BASCULA DE PISO 4' },
  { op: 'EMPAQUE PECUARIOS', nombre: 'BASCULA 1' },
  { op: 'ENMELAZADOS', nombre: 'BASCULA DE PISO' },
  { op: 'ENMELAZADOS', nombre: 'BASCULA PT' },
  { op: 'MASCOTA', nombre: 'BASCULA DE PISO' },
  { op: 'REEMPAQUE', nombre: 'BASCULA DE PISO' },
  { op: 'MICROSS', nombre: 'BASCULA DE PISO' },
];
const DIAS = [['lunes', 'Lunes', 'Lun'], ['martes', 'Martes', 'Mar'], ['miercoles', 'Miércoles', 'Mié'],
              ['jueves', 'Jueves', 'Jue'], ['viernes', 'Viernes', 'Vie'], ['sabado', 'Sábado', 'Sáb']];
// =========================================================

const $ = (id) => document.getElementById(id);
const f = $('f');
const CLAVE = $('clave').value;
const BORRADOR = 'borrador_basculas';

const el = (tag, props = {}, ...hijos) => {
  const n = document.createElement(tag);
  Object.assign(n, props);
  hijos.forEach((h) => n.append(h));
  return n;
};

// ----------------------------- Números y fechas -----------------------------
const numero = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; };
/** 1632.5 -> "1.632,5" (igual en todos los dispositivos) */
function fmt(n) {
  const p = String(Math.round(n * 100) / 100).split('.');
  return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
}
/** Muestra un valor escrito por la persona: si es número lo formatea, si no lo deja tal cual. */
function ver(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  const n = numero(s);
  return isNaN(n) ? s : fmt(n);
}
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const ddmmaaaa = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : String(s || ''));
const soloAscii = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_');
function semanaISO(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - n);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
function lunesDe(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function fijarSemana(lunes) {
  const sab = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 5);
  $('del').value = iso(lunes);
  $('al').value = iso(sab);
  $('semana').value = semanaISO(lunes);
}

// ----------------------------- Formulario -----------------------------
let diaActual = DIAS[0][0];

function recalcularV(card, dia) {
  const r = card.querySelector(`[data-d="${dia}"] [data-k="r"]`);
  const v = card.querySelector(`[data-d="${dia}"] [data-k="v"]`);
  if (v.dataset.manual === '1') return;
  const real = numero(r.value), peso = numero(card.querySelector('.peso input').value);
  v.value = (r.value.trim() !== '' && !isNaN(real) && !isNaN(peso)) ? String(Math.round((real - peso) * 100) / 100).replace('.', ',') : '';
}

function construir() {
  const barra = $('dias');
  DIAS.forEach(([k, largo, corto]) => {
    const b = el('button', { type: 'button', textContent: corto, title: largo });
    b.dataset.d = k;
    b.addEventListener('click', () => elegirDia(k));
    barra.append(b);
  });

  const cont = $('equipos');
  let grupo = null, opActual = null;
  EQUIPOS.forEach((e, i) => {
    if (e.op !== opActual) {                        // una operación nueva = un cajón nuevo
      opActual = e.op;
      grupo = el('div', { className: 'card grupo' }, el('div', { className: 'titulo', textContent: e.op }));
      cont.append(grupo);
    }
    const card = el('div', { className: 'eq' });
    card.dataset.i = i;
    card.append(el('div', { className: 'nombre', textContent: e.nombre }));

    const peso = el('input', { type: 'number', inputMode: 'decimal', step: 'any', placeholder: 'Peso prog.' });
    peso.setAttribute('aria-label', 'Peso programado de ' + e.op + ' ' + e.nombre);
    peso.addEventListener('input', () => DIAS.forEach(([k]) => recalcularV(card, k)));
    card.append(el('label', { className: 'peso' }, el('span', { textContent: 'Peso programado' }), peso));

    DIAS.forEach(([k, largo]) => {
      const bloque = el('div', { className: 'rv' });
      bloque.dataset.d = k;
      const r = el('input', { type: 'number', inputMode: 'decimal', step: 'any', placeholder: 'Real' });
      r.dataset.k = 'r'; r.setAttribute('aria-label', 'Real ' + largo + ' ' + e.nombre);
      const v = el('input', { type: 'text', inputMode: 'text', placeholder: 'Var.' });   // texto: permite el signo "-"
      v.dataset.k = 'v'; v.setAttribute('aria-label', 'Variación ' + largo + ' ' + e.nombre);
      r.addEventListener('input', () => recalcularV(card, k));
      v.addEventListener('input', () => { v.dataset.manual = v.value.trim() !== '' ? '1' : '0'; if (v.dataset.manual === '0') recalcularV(card, k); });
      bloque.append(el('label', {}, el('span', { textContent: 'R:' }), r), el('label', {}, el('span', { textContent: 'V:' }), v));
      card.append(bloque);
    });

    const obs = el('input', { className: 'obs', type: 'text', placeholder: 'Obs. / Firma', maxLength: 200 });
    obs.dataset.k = 'obs';
    card.append(obs);
    grupo.append(card);
  });
  elegirDia(DIAS[0][0]);
}

function elegirDia(k) {
  diaActual = k;
  document.querySelectorAll('#dias button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.d === k)));
  document.querySelectorAll('.eq .rv').forEach((b) => { b.hidden = b.dataset.d !== k; });
  marcarPuntos();
}

function marcarPuntos() {
  DIAS.forEach(([k]) => {
    const tiene = [...document.querySelectorAll(`.eq .rv[data-d="${k}"] input`)].some((i) => i.value.trim() !== '');
    const b = document.querySelector(`#dias button[data-d="${k}"]`);
    const p = b.querySelector('.punto');
    if (tiene && !p) b.append(el('span', { className: 'punto', textContent: '●' }));
    if (!tiene && p) p.remove();
  });
}

function leer() {
  const d = {
    semana: $('semana').value, del: $('del').value, al: $('al').value,
    responsable: $('responsable').value.trim(), equipos: [],
  };
  document.querySelectorAll('.eq').forEach((card, i) => {
    const e = { op: EQUIPOS[i].op, equipo: EQUIPOS[i].nombre, peso: card.querySelector('.peso input').value.trim(),
                obs: card.querySelector('[data-k="obs"]').value.trim(), dias: {} };
    DIAS.forEach(([k]) => {
      e.dias[k] = { r: card.querySelector(`[data-d="${k}"] [data-k="r"]`).value.trim(),
                    v: card.querySelector(`[data-d="${k}"] [data-k="v"]`).value.trim() };
    });
    d.equipos.push(e);
  });
  return d;
}

function aplicar(d) {
  $('semana').value = d.semana || ''; $('del').value = d.del || ''; $('al').value = d.al || '';
  $('responsable').value = d.responsable || '';
  (d.equipos || []).forEach((e, i) => {
    const card = document.querySelectorAll('.eq')[i];
    if (!card) return;
    card.querySelector('.peso input').value = e.peso || '';
    card.querySelector('[data-k="obs"]').value = e.obs || '';
    DIAS.forEach(([k]) => {
      const r = card.querySelector(`[data-d="${k}"] [data-k="r"]`), v = card.querySelector(`[data-d="${k}"] [data-k="v"]`);
      const x = (e.dias || {})[k] || {};
      r.value = x.r || ''; v.value = x.v || ''; v.dataset.manual = '0';
      if (v.value) {                                  // si no coincide con el cálculo, fue escrita a mano
        const esperado = v.value; v.value = ''; recalcularV(card, k);
        if (v.value !== esperado) { v.value = esperado; v.dataset.manual = '1'; }
      }
    });
  });
  marcarPuntos();
}

function guardarBorrador() {
  try { localStorage.setItem(BORRADOR, JSON.stringify(leer())); } catch (e) { /* ignorar */ }
}
function cargarBorrador() {
  try { const t = localStorage.getItem(BORRADOR); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
f.addEventListener('input', () => { marcarPuntos(); guardarBorrador(); });
$('del').addEventListener('change', () => {
  const v = $('del').value;
  if (!v) return;
  const [a, m, dd] = v.split('-').map(Number);
  fijarSemana(new Date(a, m - 1, dd));
  guardarBorrador();
});

function nuevaSemana() {
  f.reset();
  document.querySelectorAll('.eq .rv [data-k="v"]').forEach((v) => { v.dataset.manual = '0'; });
  fijarSemana(lunesDe(new Date()));
  marcarPuntos();
  try { localStorage.removeItem(BORRADOR); } catch (e) { /* ignorar */ }
  $('compartir').hidden = true;
  mostrar('');
}
$('btn-nueva').addEventListener('click', () => {
  if (confirm('¿Empezar una semana nueva? Se limpia el formulario de este celular; los datos ya enviados a la hoja no se borran.')) nuevaSemana();
});

function mostrar(texto, error) {
  const e = $('estado');
  e.textContent = texto;
  e.className = error ? 'error' : '';
}

f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (URL_SCRIPT.startsWith('PEGAR')) { mostrar('Falta configurar la URL del Web App en js/script.js', true); return; }
  const datos = leer();
  const hayDatos = datos.equipos.some((e) => e.peso || e.obs || Object.values(e.dias).some((x) => x.r || x.v));
  if (!hayDatos) { mostrar('⚠️ No hay valores escritos para enviar.', true); return; }
  const boton = $('enviar');
  boton.disabled = true;
  $('compartir').hidden = true;
  mostrar('Enviando…');
  try {
    // Sin cabecera Content-Type personalizada: así el navegador no hace preflight CORS.
    const r = await fetch(URL_SCRIPT, { method: 'POST', body: JSON.stringify({ clave: CLAVE, ...datos }) });
    const j = await r.json();
    if (j.ok) {
      mostrar('✅ Verificación guardada. Puedes seguir llenando otros días y volver a enviar: se actualiza la misma semana.');
      prepararCompartir(datos);
    } else {
      mostrar('⚠️ ' + (j.error || 'No se pudo guardar'), true);
    }
  } catch (err) {
    mostrar('⚠️ No se pudo confirmar el envío. Pulsa "Enviar" de nuevo: no se duplica, se actualiza.', true);
  } finally {
    boton.disabled = false;
  }
});

// ============ COMPARTIR: imagen y PDF (horizontal, como el formato en papel) ============
const ANCHO = 1400;
const COLOR = { azul: '#0f2035', verde: '#2ecc71', fondo: '#eef1f5', tarjeta: '#ffffff',
                texto: '#14212e', gris: '#6b7a90', linea: '#c9d1db' };
const FUENTE = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

let logoImg = null;
const logoListo = new Promise((resolver) => {
  if (!LOGO) return resolver();
  const img = new Image();
  img.onload = () => { logoImg = img; resolver(); };
  img.onerror = () => resolver();
  img.src = LOGO;
});

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function envolver(ctx, texto, ancho) {
  const salida = [];
  String(texto == null ? '' : texto).split('\n').forEach((parrafo) => {
    let actual = '';
    parrafo.split(/\s+/).filter(Boolean).forEach((palabra) => {
      while (ctx.measureText(palabra).width > ancho && palabra.length > 1) {
        let n = palabra.length - 1;
        while (n > 1 && ctx.measureText(palabra.slice(0, n)).width > ancho) n--;
        if (actual) { salida.push(actual); actual = ''; }
        salida.push(palabra.slice(0, n));
        palabra = palabra.slice(n);
      }
      const prueba = actual ? actual + ' ' + palabra : palabra;
      if (!actual || ctx.measureText(prueba).width <= ancho) actual = prueba;
      else { salida.push(actual); actual = palabra; }
    });
    salida.push(actual);
  });
  return salida.length ? salida : [''];
}

function pintar(ctx, d, dibujar) {
  const M = 30, U = ANCHO - 2 * M;
  const fuente = (px, peso, estilo) => { ctx.font = (estilo || '') + ' ' + (peso || 'normal') + ' ' + px + 'px ' + FUENTE; };
  const rect = (x, y, w, h, r, color) => { if (dibujar) { rr(ctx, x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); } };
  const texto = (t, x, y, color, alinear) => {
    if (!dibujar) return;
    ctx.fillStyle = color; ctx.textAlign = alinear || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(t, x, y);
  };
  const linea = (x1, y1, x2, y2, color) => {
    if (!dibujar) return;
    ctx.strokeStyle = color || COLOR.linea; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  let y = M;

  // --- Encabezado con logo ---
  const altoEnc = 108, cw = 150, cx = M + 14;
  rect(M, y, U, altoEnc + 5, 16, COLOR.verde);
  rect(M, y, U, altoEnc, 16, COLOR.azul);
  let xT = M + 28;
  if (logoImg) {
    const ch = 80, cy = y + (altoEnc - ch) / 2;
    rect(cx, cy, cw, ch, 10, '#ffffff');
    if (dibujar) {
      const esc = Math.min((cw - 16) / logoImg.naturalWidth, (ch - 16) / logoImg.naturalHeight);
      const lw = logoImg.naturalWidth * esc, lh = logoImg.naturalHeight * esc;
      ctx.drawImage(logoImg, cx + (cw - lw) / 2, cy + (ch - lh) / 2, lw, lh);
    }
    xT = cx + cw + 24;
  }
  fuente(40, 'bold'); texto(TITULO, xT, y + (EMPRESA ? 38 : altoEnc / 2), '#ffffff');
  if (EMPRESA) { fuente(22); texto(EMPRESA, xT, y + 78, '#b8c4d4'); }
  y += altoEnc + 5 + 16;

  // --- Semana, fechas, responsable ---
  const info = [['Semana N°', String(d.semana || '')], ['Del', ddmmaaaa(d.del)], ['Al', ddmmaaaa(d.al)], ['Responsable de verificación', d.responsable]];
  const anchos = [200, 230, 230, U - 24 - 200 - 230 - 230];
  fuente(26, 'bold');
  const lins = info.map((c, i) => envolver(ctx, c[1], anchos[i] - 16));
  const altoInfo = 16 + 24 + Math.max(...lins.map((l) => l.length)) * 32 + 14;
  rect(M, y, U, altoInfo, 14, COLOR.tarjeta);
  let xi = M + 14;
  info.forEach((c, i) => {
    fuente(17); texto(c[0], xi, y + 27, COLOR.gris);
    fuente(26, 'bold');
    lins[i].forEach((l, k) => texto(l, xi, y + 16 + 24 + k * 32 + 16, COLOR.texto));
    xi += anchos[i];
  });
  y += altoInfo + 16;

  // --- Tabla ---
  const wOp = 150, wEq = 170, wPeso = 90, wDia = 118, wObs = U - wOp - wEq - wPeso - 6 * wDia;
  const xOp = M, xEq = xOp + wOp, xPeso = xEq + wEq, xDia0 = xPeso + wPeso, xObs = xDia0 + 6 * wDia;
  const altoCab = 62;
  rect(M, y, U, altoCab, 12, COLOR.azul);
  fuente(18, 'bold');
  texto('OPERACIÓN', xOp + wOp / 2, y + altoCab / 2, '#ffffff', 'center');
  texto('EQUIPO', xEq + wEq / 2, y + altoCab / 2, '#ffffff', 'center');
  texto('PESO PROG.', xPeso + wPeso / 2, y + altoCab / 2, '#ffffff', 'center');
  DIAS.forEach(([, largo], i) => {
    fuente(18, 'bold'); texto(largo.toUpperCase(), xDia0 + i * wDia + wDia / 2, y + 22, '#ffffff', 'center');
    fuente(14); texto('(Real / Var.)', xDia0 + i * wDia + wDia / 2, y + 46, '#c9d3e0', 'center');
  });
  fuente(18, 'bold'); texto('OBS. / FIRMA', xObs + wObs / 2, y + altoCab / 2, '#ffffff', 'center');
  y += altoCab;

  // Altos de fila (según el texto que se parte en varias líneas)
  fuente(16);
  const filas = d.equipos.map((e) => {
    const lEq = envolver(ctx, e.equipo, wEq - 16).length;
    const lObs = envolver(ctx, e.obs, wObs - 16).length;
    return Math.max(68, lEq * 21 + 16, lObs * 21 + 16);
  });
  const altoTabla = filas.reduce((s, h) => s + h, 0);
  rect(M, y, U, altoTabla, 0, COLOR.tarjeta);

  let yy = y;
  d.equipos.forEach((e, i) => {
    const h = filas[i];
    const ultimoGrupo = i === d.equipos.length - 1 || d.equipos[i + 1].op !== e.op;
    const primeroGrupo = i === 0 || d.equipos[i - 1].op !== e.op;

    fuente(16, 'normal', 'italic');
    envolver(ctx, e.equipo, wEq - 16).forEach((l, k, arr) =>
      texto(l, xEq + wEq / 2, yy + h / 2 - ((arr.length - 1) * 21) / 2 + k * 21, COLOR.texto, 'center'));
    fuente(17); texto(ver(e.peso), xPeso + wPeso / 2, yy + h / 2, COLOR.texto, 'center');

    DIAS.forEach(([k], j) => {
      const x = xDia0 + j * wDia, v = e.dias[k] || {};
      const r = ver(v.r), vv = ver(v.v);
      fuente(17);
      texto('R: ' + r, x + 10, yy + h / 4, r ? COLOR.texto : COLOR.gris);
      texto('V: ' + vv, x + 10, yy + (3 * h) / 4, vv ? COLOR.texto : COLOR.gris);
      linea(x, yy + h / 2, x + wDia, yy + h / 2, '#e3e8ee');
    });

    fuente(16);
    envolver(ctx, e.obs, wObs - 16).forEach((l, k) => texto(l, xObs + 8, yy + 20 + k * 21, COLOR.texto));

    // Operación (celda combinada por grupo)
    if (primeroGrupo) {
      let n = 1;
      while (i + n < d.equipos.length && d.equipos[i + n].op === e.op) n++;
      const hGrupo = filas.slice(i, i + n).reduce((s, x) => s + x, 0);
      fuente(17, 'bold', 'italic');
      envolver(ctx, e.op, wOp - 16).forEach((l, k, arr) =>
        texto(l, xOp + wOp / 2, yy + hGrupo / 2 - ((arr.length - 1) * 22) / 2 + k * 22, COLOR.texto, 'center'));
    }
    yy += h;
    linea(xEq, yy, M + U, yy);
    if (ultimoGrupo) linea(xOp, yy, xEq, yy);
  });
  [xEq, xPeso, xDia0, ...DIAS.map((_, j) => xDia0 + (j + 1) * wDia), M + U].forEach((x) => linea(x, y, x, y + altoTabla));
  linea(xOp, y, xOp, y + altoTabla);
  y += altoTabla + 18;

  const n = new Date(), dos = (v) => String(v).padStart(2, '0');
  const ahora = dos(n.getDate()) + '/' + dos(n.getMonth() + 1) + '/' + n.getFullYear() + ' ' + dos(n.getHours()) + ':' + dos(n.getMinutes());
  fuente(15);
  texto((EMPRESA ? EMPRESA + ' · ' : '') + 'Generado el ' + ahora, ANCHO / 2, y + 8, COLOR.gris, 'center');
  return y + 30;
}

async function crearLienzo(d) {
  await logoListo;
  const alto = Math.ceil(pintar(document.createElement('canvas').getContext('2d'), d, false));
  const escala = Math.min(2, Math.sqrt(12000000 / (ANCHO * alto)));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(ANCHO * escala);
  lienzo.height = Math.round(alto * escala);
  const ctx = lienzo.getContext('2d');
  ctx.scale(lienzo.width / ANCHO, lienzo.height / alto);
  ctx.fillStyle = COLOR.fondo;
  ctx.fillRect(0, 0, ANCHO, alto);
  pintar(ctx, d, true);
  return lienzo;
}

const aBlob = (lienzo, tipo, calidad) => new Promise((ok, fallo) => {
  lienzo.toBlob((b) => (b ? ok(b) : fallo(new Error('No se pudo crear el archivo'))), tipo, calidad);
});

/** PDF de una página (horizontal) que contiene la imagen JPEG, sin librerías externas. */
function armarPdf(jpeg, ancho, alto) {
  const pt = 842, ptAlto = Math.round((842 * alto / ancho) * 100) / 100;
  const enc = new TextEncoder();
  const partes = [], offsets = [];
  let largo = 0;
  const poner = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); largo += b.length; };
  const objeto = (n, cuerpo) => { offsets[n] = largo; poner(n + ' 0 obj\n' + cuerpo + '\nendobj\n'); };

  poner('%PDF-1.4\n%âãÏÓ\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objeto(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pt + ' ' + ptAlto + '] ' +
            '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  offsets[4] = largo;
  poner('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + ancho + ' /Height ' + alto +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
  poner(jpeg);
  poner('\nendstream\nendobj\n');
  const dibujo = 'q ' + pt + ' 0 0 ' + ptAlto + ' 0 0 cm /Im0 Do Q';
  objeto(5, '<< /Length ' + dibujo.length + ' >>\nstream\n' + dibujo + '\nendstream');

  const inicioXref = largo;
  let tabla = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) tabla += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  poner(tabla + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + inicioXref + '\n%%EOF\n');

  const salida = new Uint8Array(largo);
  let pos = 0;
  partes.forEach((p) => { salida.set(p, pos); pos += p.length; });
  return new Blob([salida], { type: 'application/pdf' });
}

async function crearArchivos(d) {
  const base = 'Verificacion_basculas_semana_' + soloAscii(d.semana || 'X');
  const intento = async () => {
    const lienzo = await crearLienzo(d);
    const png = await aBlob(lienzo, 'image/png');
    const jpg = new Uint8Array(await (await aBlob(lienzo, 'image/jpeg', 0.92)).arrayBuffer());
    return {
      imagen: new File([png], base + '.png', { type: 'image/png' }),
      pdf: new File([armarPdf(jpg, lienzo.width, lienzo.height)], base + '.pdf', { type: 'application/pdf' }),
    };
  };
  try { return await intento(); }
  catch (e) { if (logoImg) { logoImg = null; return await intento(); } throw e; }
}

function textoResumen(d) {
  const L = ['📋 ' + TITULO, '📅 Semana ' + d.semana + ' · ' + ddmmaaaa(d.del) + ' al ' + ddmmaaaa(d.al), '👤 ' + d.responsable, ''];
  d.equipos.forEach((e) => {
    const partes = DIAS.map(([k, , corto]) => {
      const x = e.dias[k] || {};
      return (x.r || x.v) ? corto + ' R:' + (ver(x.r) || '-') + ' V:' + (ver(x.v) || '-') : '';
    }).filter(Boolean);
    if (partes.length) L.push('• ' + e.op + ' – ' + e.equipo + (e.peso ? ' (' + ver(e.peso) + ')' : '') + ': ' + partes.join(' · '));
  });
  return L.join('\n');
}

let archivos = null, resumenTexto = '';

async function prepararCompartir(d) {
  resumenTexto = textoResumen(d);
  archivos = null;
  $('compartir').hidden = false;
  $('btn-img').disabled = true;
  $('btn-pdf').disabled = true;
  $('btn-texto').hidden = !WHATSAPP_DESTINO;
  $('compartir-estado').textContent = 'Preparando imagen y PDF…';
  try { $('compartir').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { /* ignorar */ }
  try {
    archivos = await crearArchivos(d);
    $('btn-img').disabled = false;
    $('btn-pdf').disabled = false;
    $('compartir-estado').textContent = 'Toca una opción y elige WhatsApp en el menú del teléfono. En el PDF, gira el celular para verlo grande.';
  } catch (e) {
    $('compartir-estado').textContent = 'No se pudo preparar el archivo para compartir.';
  }
}

function descargar(archivo) {
  const url = URL.createObjectURL(archivo);
  const a = el('a', { href: url, download: archivo.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function abrirChat() {
  window.open('https://wa.me/' + WHATSAPP_DESTINO + '?text=' + encodeURIComponent(resumenTexto), '_blank');
}
async function compartirArchivo(archivo) {
  const estado = $('compartir-estado');
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: TITULO, text: resumenTexto });
      estado.textContent = '✅ Listo.';
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  descargar(archivo);
  estado.textContent = 'Se descargó ' + archivo.name + '. Adjúntalo en el chat de WhatsApp.';
  if (WHATSAPP_DESTINO) abrirChat();
}
$('btn-img').addEventListener('click', () => archivos && compartirArchivo(archivos.imagen));
$('btn-pdf').addEventListener('click', () => archivos && compartirArchivo(archivos.pdf));
$('btn-texto').addEventListener('click', abrirChat);
$('btn-cerrar').addEventListener('click', () => { $('compartir').hidden = true; });

// ----------------------------- Inicio -----------------------------
construir();
const borrador = cargarBorrador();
if (borrador && borrador.del) aplicar(borrador);
else fijarSemana(lunesDe(new Date()));
