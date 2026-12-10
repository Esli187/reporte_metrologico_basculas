// ===================== CONFIGURACIÓN =====================
// URL de la aplicación web de Apps Script de ESTE reporte (termina en /exec).
const URL_SCRIPT = 'https://script.google.com/macros/s/AKfycbx3HaFY9WsbhmZRVXP07FCCoznECFaiy867mFdco_bqFjIw2UxE3xfxMo6uFFLnnThN/exec';

// Logo para la imagen/PDF (ruta relativa a index.html). Si no existe, se genera sin logo.
const LOGO = './img/logo.png';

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
  { op: 'MICROS', nombre: 'BASCULA DE PESAJE' },
  { op: 'MICROS', nombre: 'BASCULA DE PISO' },
  { op: 'EMPACADORAS DE BANDA PESADORA', nombre: 'BANDA PESADORA PECUARIOS' },
  { op: 'EMPACADORAS DE BANDA PESADORA', nombre: 'BANDA PESADORA MASCOTAS' },
];
// Las OBSERVACIONES van justo antes de esta operación; lo que sigue queda después de ellas.
// (Si la quitas de la lista, las observaciones quedan al final.)
const OBS_ANTES_DE = 'EMPACADORAS DE BANDA PESADORA';
// =========================================================

const $ = (id) => document.getElementById(id);
const f = $('f');
const CLAVE = $('clave').value;
const BORRADOR = 'borrador_basculas_v3';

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
const hoy = () => iso(new Date());

// ----------------------------- Formulario -----------------------------
function recalcularV(card) {
  const r = card.querySelector('[data-k="r"]'), v = card.querySelector('[data-k="v"]');
  if (v.dataset.manual === '1') return;
  const real = numero(r.value), peso = numero(card.querySelector('.peso input').value);
  v.value = (r.value.trim() !== '' && !isNaN(real) && !isNaN(peso)) ? String(Math.round((real - peso) * 100) / 100).replace('.', ',') : '';
}

function tarjetaObs() {
  const ta = el('textarea', { id: 'observaciones', rows: 4, maxLength: 1000, placeholder: 'Novedades de la verificación (opcional)' });
  return el('div', { className: 'card grupo' }, el('div', { className: 'titulo', textContent: 'OBSERVACIONES' }), ta);
}

function construir() {
  const cont = $('equipos');
  let grupo = null, opActual = null, obsPuesta = false;
  EQUIPOS.forEach((e, i) => {
    if (e.op !== opActual) {                        // una operación nueva = un cajón nuevo
      opActual = e.op;
      if (e.op === OBS_ANTES_DE && !obsPuesta) { cont.append(tarjetaObs()); obsPuesta = true; }
      grupo = el('div', { className: 'card grupo' }, el('div', { className: 'titulo', textContent: e.op }));
      cont.append(grupo);
    }
    const card = el('div', { className: 'eq' });
    card.dataset.i = i;
    card.append(el('div', { className: 'nombre', textContent: e.nombre }));

    const peso = el('input', { type: 'number', inputMode: 'decimal', step: 'any', placeholder: 'Peso prog.' });
    peso.setAttribute('aria-label', 'Peso programado de ' + e.op + ' ' + e.nombre);
    peso.addEventListener('input', () => recalcularV(card));
    card.append(el('label', { className: 'peso' }, el('span', { textContent: 'Peso programado' }), peso));

    const r = el('input', { type: 'number', inputMode: 'decimal', step: 'any', placeholder: 'Peso real' });
    r.dataset.k = 'r'; r.setAttribute('aria-label', 'Peso real ' + e.nombre);
    const v = el('input', { type: 'text', inputMode: 'text', placeholder: 'Variación' });   // texto: permite el signo "-"
    v.dataset.k = 'v'; v.setAttribute('aria-label', 'Variación ' + e.nombre);
    r.addEventListener('input', () => recalcularV(card));
    v.addEventListener('input', () => { v.dataset.manual = v.value.trim() !== '' ? '1' : '0'; if (v.dataset.manual === '0') recalcularV(card); });
    card.append(el('div', { className: 'rv' },
      el('label', {}, el('span', { textContent: 'R:' }), r), el('label', {}, el('span', { textContent: 'V:' }), v)));
    grupo.append(card);
  });
  if (!obsPuesta) cont.append(tarjetaObs());
}

function leer() {
  const d = {
    fecha: $('fecha').value,
    responsable: $('responsable').value.trim(),
    observaciones: $('observaciones').value.trim(), equipos: [],
  };
  document.querySelectorAll('.eq').forEach((card, i) => {
    d.equipos.push({ op: EQUIPOS[i].op, equipo: EQUIPOS[i].nombre,
      peso: card.querySelector('.peso input').value.trim(),
      r: card.querySelector('[data-k="r"]').value.trim(),
      v: card.querySelector('[data-k="v"]').value.trim() });
  });
  return d;
}

function aplicar(d) {
  $('fecha').value = d.fecha || '';
  $('observaciones').value = d.observaciones || '';
  $('responsable').value = d.responsable || '';
  (d.equipos || []).forEach((e, i) => {
    const card = document.querySelectorAll('.eq')[i];
    if (!card) return;
    card.querySelector('.peso input').value = e.peso || '';
    const r = card.querySelector('[data-k="r"]'), v = card.querySelector('[data-k="v"]');
    r.value = e.r || ''; v.value = e.v || ''; v.dataset.manual = '0';
    if (v.value) {                                    // si no coincide con el cálculo, fue escrita a mano
      const esperado = v.value; v.value = ''; recalcularV(card);
      if (v.value !== esperado) { v.value = esperado; v.dataset.manual = '1'; }
    }
  });
}

function guardarBorrador() {
  try { localStorage.setItem(BORRADOR, JSON.stringify(leer())); } catch (e) { /* ignorar */ }
}
function cargarBorrador() {
  try { const t = localStorage.getItem(BORRADOR); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
f.addEventListener('input', guardarBorrador);

/** Deja listo el siguiente día: borra pesos reales, variaciones y observaciones; conserva pesos programados y responsable. */
function limpiarDia() {
  document.querySelectorAll('.eq').forEach((card) => {
    card.querySelector('[data-k="r"]').value = '';
    const v = card.querySelector('[data-k="v"]');
    v.value = ''; v.dataset.manual = '0';
  });
  $('observaciones').value = '';
  $('fecha').value = hoy();
}

function limpiarTodo() {
  f.reset();
  document.querySelectorAll('.eq [data-k="v"]').forEach((v) => { v.dataset.manual = '0'; });
  $('fecha').value = hoy();
  try { localStorage.removeItem(BORRADOR); } catch (e) { /* ignorar */ }
  $('compartir').hidden = true;
  mostrar('');
}
$('btn-nueva').addEventListener('click', () => {
  if (confirm('¿Limpiar todo el formulario, incluidos los pesos programados? Lo que ya se envió a la hoja no se borra.')) limpiarTodo();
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
  const hayDatos = datos.equipos.some((e) => e.r || e.v);
  if (!hayDatos) { mostrar('⚠️ Escribe el peso real de al menos una báscula.', true); return; }
  const boton = $('enviar');
  boton.disabled = true;
  $('compartir').hidden = true;
  mostrar('Enviando…');
  try {
    // Sin cabecera Content-Type personalizada: así el navegador no hace preflight CORS.
    const r = await fetch(URL_SCRIPT, { method: 'POST', body: JSON.stringify({ clave: CLAVE, ...datos }) });
    const j = await r.json();
    if (j.ok) {
      mostrar('✅ Verificación guardada. Si corriges algo, vuelve a enviar: el Historial conserva cada envío.');
      prepararCompartir(datos);
    } else {
      mostrar('⚠️ ' + (j.error || 'No se pudo guardar'), true);
    }
  } catch (err) {
    mostrar('⚠️ No se pudo confirmar el envío. Revisa la conexión y pulsa "Enviar" de nuevo (si ya se había guardado, el Historial tendrá un registro repetido).', true);
  } finally {
    boton.disabled = false;
  }
});

// ============ COMPARTIR: imagen y PDF (vertical) ============
const ANCHO = 900;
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

  // --- Encabezado con logo y título (se parte en líneas si es largo) ---
  const cw = 150, cx = M + 14;
  const xT = logoImg ? cx + cw + 24 : M + 28;
  fuente(32, 'bold');
  const lT = envolver(ctx, TITULO, M + U - 20 - xT);
  const altoEnc = Math.max(108, lT.length * 38 + (EMPRESA ? 36 : 0) + 34);
  rect(M, y, U, altoEnc + 5, 16, COLOR.verde);
  rect(M, y, U, altoEnc, 16, COLOR.azul);
  if (logoImg) {
    const ch = Math.min(altoEnc - 28, 90), cy = y + (altoEnc - ch) / 2;
    rect(cx, cy, cw, ch, 10, '#ffffff');
    if (dibujar) {
      const esc = Math.min((cw - 16) / logoImg.naturalWidth, (ch - 16) / logoImg.naturalHeight);
      const lw = logoImg.naturalWidth * esc, lh = logoImg.naturalHeight * esc;
      ctx.drawImage(logoImg, cx + (cw - lw) / 2, cy + (ch - lh) / 2, lw, lh);
    }
  }
  const bloqueAlto = lT.length * 38 + (EMPRESA ? 30 : 0);
  let yt = y + (altoEnc - bloqueAlto) / 2 + 19;
  fuente(32, 'bold');
  lT.forEach((l) => { texto(l, xT, yt, '#ffffff'); yt += 38; });
  if (EMPRESA) { fuente(20); texto(EMPRESA, xT, yt + 2, '#b8c4d4'); }
  y += altoEnc + 5 + 16;

  // --- Fecha y responsable ---
  const info = [['Fecha', ddmmaaaa(d.fecha)], ['Responsable de verificación', d.responsable]];
  const anchos = [250, U - 28 - 250];
  fuente(24, 'bold');
  const lins = info.map((c, i) => envolver(ctx, c[1], anchos[i] - 14));
  const altoInfo = 16 + 24 + Math.max(...lins.map((l) => l.length)) * 30 + 14;
  rect(M, y, U, altoInfo, 14, COLOR.tarjeta);
  let xi = M + 14;
  info.forEach((c, i) => {
    fuente(16); texto(c[0], xi, y + 27, COLOR.gris);
    fuente(24, 'bold');
    lins[i].forEach((l, k) => texto(l, xi, y + 16 + 24 + k * 30 + 15, COLOR.texto));
    xi += anchos[i];
  });
  y += altoInfo + 16;

  // --- Tablas: Operación | Equipo | Peso prog. | Real (R) | Variación (V) ---
  const wOp = 190, wEq = 230, wPeso = 130, wR = 145, wV = U - wOp - wEq - wPeso - wR;
  const xOp = M, xEq = xOp + wOp, xPeso = xEq + wEq, xR = xPeso + wPeso, xV = xR + wR;

  const tabla = (lista) => {
    const altoCab = 52;
    rect(M, y, U, altoCab, 12, COLOR.azul);
    fuente(17, 'bold');
    [['OPERACIÓN', xOp, wOp], ['EQUIPO', xEq, wEq], ['PESO PROG.', xPeso, wPeso], ['REAL (R)', xR, wR], ['VARIACIÓN (V)', xV, wV]]
      .forEach(([t, x, w]) => texto(t, x + w / 2, y + altoCab / 2, '#ffffff', 'center'));
    y += altoCab;

    fuente(17);
    const filas = lista.map((e) => Math.max(54, envolver(ctx, e.equipo, wEq - 16).length * 22 + 16));
    const altoTabla = filas.reduce((s, h) => s + h, 0);
    rect(M, y, U, altoTabla, 0, COLOR.tarjeta);

    let yy = y;
    lista.forEach((e, i) => {
      const h = filas[i];
      const ultimoGrupo = i === lista.length - 1 || lista[i + 1].op !== e.op;
      const primeroGrupo = i === 0 || lista[i - 1].op !== e.op;

      fuente(17, 'normal', 'italic');
      envolver(ctx, e.equipo, wEq - 16).forEach((l, k, arr) =>
        texto(l, xEq + wEq / 2, yy + h / 2 - ((arr.length - 1) * 22) / 2 + k * 22, COLOR.texto, 'center'));
      fuente(19);
      texto(ver(e.peso), xPeso + wPeso / 2, yy + h / 2, COLOR.texto, 'center');
      fuente(19, 'bold');
      texto(ver(e.r), xR + wR / 2, yy + h / 2, COLOR.texto, 'center');
      texto(ver(e.v), xV + wV / 2, yy + h / 2, COLOR.texto, 'center');

      if (primeroGrupo) {                               // operación: celda combinada por grupo
        let n = 1;
        while (i + n < lista.length && lista[i + n].op === e.op) n++;
        const hGrupo = filas.slice(i, i + n).reduce((s, x) => s + x, 0);
        fuente(18, 'bold', 'italic');
        envolver(ctx, e.op, wOp - 16).forEach((l, k, arr) =>
          texto(l, xOp + wOp / 2, yy + hGrupo / 2 - ((arr.length - 1) * 23) / 2 + k * 23, COLOR.texto, 'center'));
      }
      yy += h;
      linea(xEq, yy, M + U, yy);
      if (ultimoGrupo) linea(xOp, yy, xEq, yy);
    });
    [xOp, xEq, xPeso, xR, xV, M + U].forEach((x) => linea(x, y, x, y + altoTabla));
    y += altoTabla + 18;
  };

  // Primera tabla, luego las observaciones y, después de ellas, la tabla de la operación OBS_ANTES_DE (Bandas)
  const iObs = d.equipos.findIndex((e) => e.op === OBS_ANTES_DE);
  const antes = iObs < 0 ? d.equipos : d.equipos.slice(0, iObs);
  const despues = iObs < 0 ? [] : d.equipos.slice(iObs);
  if (antes.length) tabla(antes);

  rect(M, y, U, 46, 12, COLOR.verde);
  rect(M + 6, y, U - 6, 46, 12, COLOR.azul);
  fuente(20, 'bold'); texto('OBSERVACIONES', M + 24, y + 23, '#ffffff');
  y += 46 + 8;
  fuente(19);
  const lObs = d.observaciones ? envolver(ctx, d.observaciones, U - 36) : [];
  const altoObs = Math.max(56, lObs.length * 27 + 26);
  rect(M, y, U, altoObs, 12, COLOR.tarjeta);
  if (lObs.length) lObs.forEach((l, k) => texto(l, M + 18, y + 27 + k * 27, COLOR.texto));
  else texto('—', M + 18, y + 28, COLOR.gris);
  y += altoObs + 18;

  if (despues.length) tabla(despues);

  const n = new Date(), dos = (v) => String(v).padStart(2, '0');
  const ahora = dos(n.getDate()) + '/' + dos(n.getMonth() + 1) + '/' + n.getFullYear() + ' ' + dos(n.getHours()) + ':' + dos(n.getMinutes());
  fuente(14);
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

/** PDF de una página que contiene la imagen JPEG, sin librerías externas. */
function armarPdf(jpeg, ancho, alto) {
  const pt = 595, ptAlto = Math.round((595 * alto / ancho) * 100) / 100;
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
  const base = 'Verificacion_basculas_' + soloAscii(d.fecha || 'sin_fecha');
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
  const L = ['📋 ' + TITULO, '📅 ' + ddmmaaaa(d.fecha), '👤 ' + d.responsable, ''];
  d.equipos.forEach((e) => {
    if (e.r || e.v) L.push('• ' + e.op + ' – ' + e.equipo + (e.peso ? ' (prog. ' + ver(e.peso) + ')' : '') + ': R ' + (ver(e.r) || '-') + ' · V ' + (ver(e.v) || '-'));
  });
  if (d.observaciones) L.push('', '📝 ' + d.observaciones);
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
    $('compartir-estado').textContent = 'Toca una opción y elige WhatsApp en el menú del teléfono.';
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
if (borrador && borrador.fecha) {
  aplicar(borrador);
  if (borrador.fecha !== hoy()) limpiarDia();   // borrador de otro día: se conservan pesos programados y responsable
} else {
  $('fecha').value = hoy();
}
