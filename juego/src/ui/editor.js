// Editor de escenario: pantalla HTML encima del juego para cambiar habitaciones, objetos, cartas y reglas,
// probar la dificultad con el bot, usar el escenario en el juego y exportarlo a Excel.
// Todos los textos se insertan con textContent / value: nada se interpreta como HTML.
import { ESQUEMA, EFECTOS, CLAVES_CONFIG, normalizar, validar, leerExcel, crearLibro, libroABytes } from '../data/escenario.js';
import { escenarioActual, usarEscenario } from '../data/almacen.js';
import { simular } from '../logic/bot.js';
import { claveIcono } from '../art/index.js';
import { mostrarPanel, elegirArchivo } from './panel.js';
import { sonar } from '../audio/sonidos.js';
import { MASCOTAS } from '../config.js';

const CLAVE_BORRADOR = 'mascotas_limpiadoras.borrador';

const AYUDA_CONFIG = {
  rondas: 'Rondas antes de que vuelvan los dueños.',
  turnos_por_ronda: 'Turnos en cada ronda. Si juegan menos mascotas que turnos, se alternan (con 1 mascota, juega todos).',
  recompensas_por_habitacion: 'Cartas que recibe la mascota que termina de limpiar una habitación.',
  movimiento_por_turno: 'Habitaciones que se puede mover cada mascota por turno.',
};

export const AYUDA_EFECTOS = {
  Consumibles: {
    evitar_x: 'Ignora una X recién sacada y vuelve a tirar.',
    relanzar: 'Vuelve a tirar los dados de este turno.',
    bonus: '+valor a la tirada de este turno.',
    turno_extra: 'Juegas otro turno al terminar este.',
    mover_extra: '+valor movimientos este turno.',
  },
  Limpieza: {
    bonus: '+valor a todas tus tiradas.',
    ignorar_fragil: 'Ignoras la penalización de los objetos delicados.',
    reducir_fragil: 'La penalización de los objetos delicados baja en valor.',
    dado_extra: 'Lanzas un dado extra de "valor" caras (usos: vacío = siempre).',
    movimiento_extra: '+valor movimientos cada turno.',
  },
};

/** Columnas visibles de cada tabla: [columna, título, ancho, ayuda]. */
const COLUMNAS = {
  Habitaciones: [
    ['id', 'id', '9em', 'Identificador sin espacios; lo usan "conecta" y los objetos.'],
    ['nombre', 'Nombre', '10em', 'Nombre que se ve en el plano.'],
    ['col', 'Col', '4em', 'Columna en el plano (0 = izquierda).'],
    ['fila', 'Fila', '4em', 'Fila en el plano (0 = arriba).'],
    ['conecta', 'Puertas a…', '', 'Habitaciones conectadas (se marca en las dos).'],
    ['inicio', 'Inicio', '4em', 'Donde empiezan las mascotas (debería estar vacía).'],
  ],
  Objetos: [
    ['habitacion_id', 'Habitación', '9em', 'Dónde está el objeto.'],
    ['nombre', 'Nombre', '11em', 'El ícono se elige por el nombre (sofá, mesa, silla…).'],
    ['fs', 'FS', '4em', 'Fichas de suciedad (1 o más).'],
    ['penalizacion', 'Delicado', '5em', 'Puntos que se pierden al limpiarlo (0 o vacío = no es delicado).'],
    ['cantidad', 'Cant.', '4em', 'Cuántas copias hay (vacío = 1). Se numeran: Silla 1, Silla 2…'],
  ],
  Consumibles: [
    ['nombre', 'Nombre', '10em', ''],
    ['efecto', 'Efecto', '9em', ''],
    ['valor', 'Valor', '4em', 'Número que usa el efecto.'],
    ['cantidad', 'Cant.', '4em', 'Copias en el mazo (0 = ninguna).'],
    ['descripcion', 'Descripción', '16em', 'Texto que ve el jugador.'],
  ],
  Limpieza: [
    ['nombre', 'Nombre', '10em', ''],
    ['efecto', 'Efecto', '9em', ''],
    ['valor', 'Valor', '4em', 'Número que usa el efecto.'],
    ['usos', 'Usos', '4em', 'Vacío = permanente; si no, se gasta.'],
    ['cantidad', 'Cant.', '4em', 'Copias en el mazo (0 = ninguna).'],
    ['descripcion', 'Descripción', '16em', 'Texto que ve el jugador.'],
  ],
};

const PESTANAS = [
  ['Config', 'Reglas'],
  ['Habitaciones', 'Habitaciones'],
  ['Objetos', 'Objetos'],
  ['Consumibles', 'Consumibles'],
  ['Limpieza', 'Limpieza'],
  ['Plano', 'Plano y dificultad'],
];

// ───────────── utilidades DOM ─────────────

function el(etiqueta, props = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'clase') e.className = v;
    else if (k === 'texto') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'estilo') Object.assign(e.style, v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat().filter((h) => h !== null && h !== undefined && h !== false));
  return e;
}

/** Reemplaza los hijos de un nodo ignorando los vacíos (null / false). */
const poner = (nodo, hijos) => nodo.replaceChildren(...hijos.flat().filter((h) => h !== null && h !== undefined && h !== false));

const boton = (texto, accion, clase = '', titulo) => el('button', {
  clase, title: titulo, texto, onclick: () => { sonar('click'); accion(); },
});

const copiar = (x) => JSON.parse(JSON.stringify(x));
const listaConecta = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const filaVacia = (hoja) => Object.fromEntries(Object.keys(ESQUEMA[hoja]).map((c) => [c, '']));
const valorConfig = (datos, clave) => datos.Config.find((c) => c.clave === clave)?.valor;

/** Copia "editable" de los datos: los números se guardan tal cual, los vacíos como ''. */
function aBorrador(datos) {
  const d = copiar(datos);
  for (const hoja of Object.keys(ESQUEMA)) d[hoja] = (d[hoja] ?? []).map((f) => ({ ...filaVacia(hoja), ...f }));
  return d;
}

function guardarBorrador(b) {
  try { localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(b)); } catch { /* sin almacenamiento */ }
}
function leerBorrador() {
  try { return JSON.parse(localStorage.getItem(CLAVE_BORRADOR)); } catch { return null; }
}
function borrarBorrador() {
  try { localStorage.removeItem(CLAVE_BORRADOR); } catch { /* nada */ }
}

// ───────────── editor ─────────────

/**
 * Abre el editor. `texturas`: el TextureManager de Phaser (para mostrar los íconos de los objetos).
 * `alCerrar()` se llama al cerrarlo (el menú actualiza el escenario mostrado).
 */
export function abrirEditor({ texturas, alCerrar } = {}) {
  const raiz = document.getElementById('editor');
  const activo = escenarioActual();
  const guardado = leerBorrador();
  const estado = {
    nombre: guardado?.nombre ?? (activo.propio ? activo.nombre : 'mi escenario'),
    datos: aBorrador(guardado?.datos ?? activo.datos),
    pestana: 'Habitaciones',
    recuperado: !!guardado,
    simulacion: null,
  };

  const cambiado = () => {
    guardarBorrador({ nombre: estado.nombre, datos: estado.datos });
    estado.simulacion = null;
    pintarEstado();
  };

  // Estructura fija: cabecera, pestañas, cuerpo (contenido + estado)
  const inputNombre = el('input', { value: estado.nombre, maxlength: 60, 'aria-label': 'Nombre del escenario' });
  inputNombre.addEventListener('input', () => { estado.nombre = inputNombre.value; cambiado(); });
  const nav = el('nav', { clase: 'pestanas' });
  const contenido = el('section', { clase: 'contenido' });
  const panelEstado = el('aside', { clase: 'estado' });

  raiz.replaceChildren(
    el('header', {},
      el('h2', { texto: 'EDITOR DE ESCENARIO' }),
      el('label', { clase: 'nombre' }, 'Nombre ', inputNombre),
      el('div', { clase: 'acciones' },
        boton('USAR EN EL JUEGO', usarEnJuego, 'principal', 'Valida el escenario y lo usa en las próximas partidas'),
        boton('EXPORTAR EXCEL', exportar, '', 'Descarga un .xlsx con el mismo formato que datos_escenario.xlsx'),
        boton('ABRIR EXCEL', abrirExcel, '', 'Carga un .xlsx en el editor (aunque tenga errores, para corregirlos aquí)'),
        boton('DESCARTAR', descartar, 'peligro', 'Olvida los cambios y vuelve al escenario que se está usando'),
        boton('CERRAR', cerrar, '', 'Cierra el editor; los cambios sin usar quedan como borrador'),
      ),
    ),
    nav,
    el('div', { clase: 'cuerpo' }, contenido, panelEstado),
  );
  raiz.hidden = false;
  raiz.scrollTop = 0;

  // ── pestañas
  function pintarPestanas() {
    nav.replaceChildren(...PESTANAS.map(([id, titulo]) => {
      const n = ESQUEMA[id] && id !== 'Config' ? ` (${estado.datos[id].length})` : '';
      return el('button', {
        clase: id === estado.pestana ? 'activa' : '',
        texto: titulo + n,
        onclick: () => { sonar('click'); estado.pestana = id; pintarTodo(); },
      });
    }));
  }

  function pintarContenido() {
    const p = estado.pestana;
    if (p === 'Config') poner(contenido, vistaConfig());
    else if (p === 'Plano') poner(contenido, vistaPlano());
    else poner(contenido, vistaTabla(p));
  }

  function pintarTodo() {
    pintarPestanas();
    pintarContenido();
    pintarEstado();
  }

  // ── reglas (hoja Config)
  function vistaConfig() {
    const filas = CLAVES_CONFIG.map((clave) => {
      let fila = estado.datos.Config.find((c) => c.clave === clave);
      const input = el('input', { type: 'number', min: 0, step: 1, value: fila?.valor ?? '' });
      input.addEventListener('input', () => {
        if (!fila) { fila = { clave, valor: '' }; estado.datos.Config.push(fila); }
        fila.valor = input.value;
        cambiado();
      });
      return el('label', { clase: 'regla' }, el('strong', { texto: clave }), input, el('span', { clase: 'nota', texto: AYUDA_CONFIG[clave] }));
    });
    const otras = estado.datos.Config.filter((c) => c.clave && !CLAVES_CONFIG.includes(c.clave));
    return [
      el('h3', { texto: 'Reglas generales' }),
      ...filas,
      otras.length ? el('p', { clase: 'nota', texto: `Otras claves del Excel (se conservan): ${otras.map((c) => c.clave).join(', ')}.` }) : null,
      el('p', { clase: 'nota', texto: 'Consejo: después de cambiar algo, mira "Plano y dificultad" → PROBAR DIFICULTAD.' }),
    ];
  }

  // ── tablas (Habitaciones, Objetos, Consumibles, Limpieza)
  function vistaTabla(hoja) {
    const filas = estado.datos[hoja];
    const cols = COLUMNAS[hoja];
    const ids = estado.datos.Habitaciones.map((h) => h.id).filter(Boolean);

    const cabecera = el('tr', {}, el('th', { texto: '#', title: 'Fila en el Excel (los errores la mencionan)' }),
      hoja === 'Objetos' ? el('th', { texto: '' }) : null,
      ...cols.map(([, titulo, ancho, ayuda]) => el('th', { texto: titulo, title: ayuda, estilo: { minWidth: ancho } })),
      el('th', { texto: '' }));

    const cuerpo = filas.map((f, i) => {
      const celdas = cols.map(([col]) => el('td', {}, celda(hoja, f, col, i, ids)));
      let icono = null;
      if (hoja === 'Objetos') icono = el('td', { clase: 'icono' }, dibujoIcono(f.nombre));
      const quitar = boton('✕', () => quitarFila(hoja, i), 'mini peligro', 'Quitar esta fila');
      const subir = boton('▲', () => moverFila(hoja, i, -1), 'mini', 'Subir');
      const bajar = boton('▼', () => moverFila(hoja, i, 1), 'mini', 'Bajar');
      if (i === 0) subir.disabled = true;
      if (i === filas.length - 1) bajar.disabled = true;
      return el('tr', {}, el('td', { clase: 'num', texto: String(i + 2) }), icono, ...celdas, el('td', { clase: 'filaAcciones' }, subir, bajar, quitar));
    });

    const titulos = { Habitaciones: 'Habitaciones', Objetos: 'Objetos que hay que limpiar', Consumibles: 'Consumibles (se usan una vez)', Limpieza: 'Objetos de limpieza (equipo)' };
    const total = hoja === 'Objetos' ? ` · ${filas.reduce((a, o) => a + (Number(o.fs) || 0) * (Number(o.cantidad) || 1), 0)} FS en total` : '';
    return [
      el('h3', { texto: titulos[hoja] + total }),
      el('div', { clase: 'tablaScroll' }, el('table', {}, el('thead', {}, cabecera), el('tbody', {}, cuerpo))),
      boton('+ AGREGAR FILA', () => agregarFila(hoja), 'agregar'),
      hoja === 'Habitaciones' ? el('p', { clase: 'nota', texto: 'Si cambias un id, los objetos y las puertas que lo usan se actualizan solos.' }) : null,
    ];
  }

  function celda(hoja, f, col, i, ids) {
    const tipo = ESQUEMA[hoja][col];
    // Habitación del objeto: lista de habitaciones
    if (hoja === 'Objetos' && col === 'habitacion_id') {
      const opciones = ids.includes(f.habitacion_id) || !f.habitacion_id ? ids : [f.habitacion_id, ...ids];
      const sel = el('select', {}, el('option', { value: '', texto: '—' }),
        ...opciones.map((id) => el('option', { value: id, texto: estado.datos.Habitaciones.find((h) => h.id === id)?.nombre || id })));
      sel.value = f.habitacion_id;
      sel.addEventListener('change', () => { f.habitacion_id = sel.value; cambiado(); });
      return sel;
    }
    // Efecto de una carta: lista de efectos con su explicación
    if (col === 'efecto') {
      const opciones = EFECTOS[hoja].includes(f.efecto) || !f.efecto ? EFECTOS[hoja] : [f.efecto, ...EFECTOS[hoja]];
      const sel = el('select', {}, el('option', { value: '', texto: '—' }), ...opciones.map((e) => el('option', { value: e, texto: e, title: AYUDA_EFECTOS[hoja][e] ?? 'No existe' })));
      sel.value = f.efecto;
      const ayuda = el('div', { clase: 'nota', texto: AYUDA_EFECTOS[hoja][f.efecto] ?? '' });
      sel.addEventListener('change', () => { f.efecto = sel.value; ayuda.textContent = AYUDA_EFECTOS[hoja][f.efecto] ?? ''; cambiado(); });
      return el('div', {}, sel, ayuda);
    }
    // Puertas: un botón por cada otra habitación
    if (hoja === 'Habitaciones' && col === 'conecta') {
      const propias = listaConecta(f.conecta);
      const chips = estado.datos.Habitaciones.filter((h) => h !== f && h.id).map((h) => {
        const unidas = propias.includes(h.id) || listaConecta(h.conecta).includes(f.id);
        return el('button', {
          clase: `chip${unidas ? ' on' : ''}`, texto: h.id, title: unidas ? `Quitar puerta con ${h.nombre || h.id}` : `Poner puerta con ${h.nombre || h.id}`,
          onclick: () => { sonar('click'); alternarPuerta(f, h, !unidas); },
        });
      });
      const raras = propias.filter((id) => !ids.includes(id)).map((id) => el('span', { clase: 'chip mal', texto: id, title: 'Esta habitación no existe' }));
      return el('div', { clase: 'chips' }, ...chips, ...raras);
    }
    if (hoja === 'Habitaciones' && col === 'inicio') {
      const radio = el('input', { type: 'radio', name: 'inicio', checked: f.inicio === 1 || f.inicio === '1' });
      radio.addEventListener('change', () => {
        for (const h of estado.datos.Habitaciones) h.inicio = h === f ? 1 : '';
        cambiado();
      });
      return radio;
    }
    // Textos y números
    const input = el('input', tipo === 'num' ? { type: 'number', step: 'any', value: f[col] } : { type: 'text', value: f[col] });
    if (col === 'descripcion') input.setAttribute('maxlength', 200);
    input.addEventListener('input', () => {
      f[col] = input.value;
      if (hoja === 'Objetos' && col === 'nombre') {
        const td = input.closest('tr')?.querySelector('td.icono');
        if (td) td.replaceChildren(dibujoIcono(f.nombre));
      }
      cambiado();
    });
    // Cambiar el id de una habitación actualiza sus referencias
    if (hoja === 'Habitaciones' && col === 'id') {
      let anterior = f.id;
      input.addEventListener('change', () => {
        const nuevo = input.value.trim();
        if (anterior && nuevo && anterior !== nuevo) renombrarHabitacion(anterior, nuevo);
        anterior = nuevo;
        pintarTodo();
      });
    }
    return input;
  }

  function dibujoIcono(nombre) {
    const lienzo = el('canvas', { width: 20, height: 20, title: claveIcono(nombre).replace('icono_', 'ícono: ') });
    try {
      const img = texturas?.get(claveIcono(nombre))?.getSourceImage();
      const ctx = lienzo.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      if (img) ctx.drawImage(img, 0, 0, 20, 20);
    } catch { /* sin ícono */ }
    return lienzo;
  }

  function alternarPuerta(a, b, unir) {
    const quitar = (lista, id) => lista.filter((x) => x !== id);
    let la = listaConecta(a.conecta);
    let lb = listaConecta(b.conecta);
    if (unir) {
      if (!la.includes(b.id)) la.push(b.id);
      if (!lb.includes(a.id)) lb.push(a.id);
    } else {
      la = quitar(la, b.id);
      lb = quitar(lb, a.id);
    }
    a.conecta = la.join(',');
    b.conecta = lb.join(',');
    cambiado();
    pintarContenido();
  }

  function renombrarHabitacion(viejo, nuevo) {
    for (const o of estado.datos.Objetos) if (o.habitacion_id === viejo) o.habitacion_id = nuevo;
    for (const h of estado.datos.Habitaciones) h.conecta = listaConecta(h.conecta).map((x) => (x === viejo ? nuevo : x)).join(',');
    cambiado();
  }

  function agregarFila(hoja) {
    const f = filaVacia(hoja);
    if (hoja === 'Objetos') { f.fs = 1; f.habitacion_id = estado.datos.Objetos.at(-1)?.habitacion_id ?? ''; }
    if (hoja === 'Consumibles' || hoja === 'Limpieza') f.cantidad = 1;
    if (hoja === 'Habitaciones') {
      // Primera posición libre del plano
      const ocupadas = new Set(estado.datos.Habitaciones.map((h) => `${h.col},${h.fila}`));
      let col = 0; let fila = 0;
      while (ocupadas.has(`${col},${fila}`)) { col++; if (col > 3) { col = 0; fila++; } }
      Object.assign(f, { id: `hab${estado.datos.Habitaciones.length + 1}`, nombre: 'Nueva', col, fila, orden: estado.datos.Habitaciones.length + 1 });
    }
    estado.datos[hoja].push(f);
    cambiado();
    pintarTodo();
    contenido.querySelector('tbody tr:last-child input, tbody tr:last-child select')?.focus();
  }

  function quitarFila(hoja, i) {
    const [quitada] = estado.datos[hoja].splice(i, 1);
    if (hoja === 'Habitaciones' && quitada.id) {
      for (const h of estado.datos.Habitaciones) h.conecta = listaConecta(h.conecta).filter((x) => x !== quitada.id).join(',');
    }
    cambiado();
    pintarTodo();
  }

  function moverFila(hoja, i, delta) {
    const filas = estado.datos[hoja];
    const j = i + delta;
    if (j < 0 || j >= filas.length) return;
    [filas[i], filas[j]] = [filas[j], filas[i]];
    if (hoja === 'Habitaciones') filas.forEach((h, k) => { h.orden = k + 1; });
    cambiado();
    pintarTodo();
  }

  // ── plano y dificultad
  function vistaPlano() {
    const datos = normalizar(estado.datos);
    const habs = datos.Habitaciones.filter((h) => Number.isInteger(h.col) && Number.isInteger(h.fila));
    const piezas = [el('h3', { texto: 'Plano' })];
    if (!habs.length) piezas.push(el('p', { clase: 'nota', texto: 'Agrega habitaciones con col y fila para ver el plano.' }));
    else piezas.push(dibujarPlano(datos, habs));

    piezas.push(el('h3', { texto: 'Dificultad' }),
      el('p', { clase: 'nota', texto: 'Un bot sencillo juega 200 partidas con 1, 2 y 3 mascotas. Un jugador real suele ganar algo más (usa cartas e intercambios). Con el escenario por defecto (12 rondas de 3 turnos) el bot gana ~72% con 3 mascotas.' }));
    const { errores } = validar(datos);
    const btn = boton('PROBAR DIFICULTAD', () => probarDificultad(btn), 'principal');
    if (errores.length) { btn.disabled = true; btn.title = 'Corrige los errores primero'; }
    piezas.push(btn);
    if (estado.simulacion) piezas.push(tablaSimulacion(estado.simulacion));
    return piezas;
  }

  function dibujarPlano(datos, habs) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = (tag, attrs = {}, texto) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (texto !== undefined) e.textContent = texto;
      return e;
    };
    const W = 130; const H = 78; const S = 22;
    const cols = Math.max(...habs.map((h) => h.col)) + 1;
    const filas = Math.max(...habs.map((h) => h.fila)) + 1;
    const lienzo = svg('svg', { viewBox: `0 0 ${cols * (W + S) - S + 8} ${filas * (H + S) - S + 8}`, class: 'plano' });
    const pos = (h) => ({ x: 4 + h.col * (W + S), y: 4 + h.fila * (H + S) });
    const porId = new Map(habs.map((h) => [h.id, h]));
    const vistas = new Set();
    for (const h of habs) {
      for (const otro of listaConecta(h.conecta)) {
        const b = porId.get(otro);
        const k = [h.id, otro].sort().join('|');
        if (!b || vistas.has(k)) continue;
        vistas.add(k);
        const a1 = pos(h); const b1 = pos(b);
        const vecinas = Math.abs(h.col - b.col) + Math.abs(h.fila - b.fila) === 1;
        lienzo.append(svg('line', { x1: a1.x + W / 2, y1: a1.y + H / 2, x2: b1.x + W / 2, y2: b1.y + H / 2, class: vecinas ? 'puerta' : 'puerta lejos' }));
      }
    }
    const inicio = habs.find((h) => h.inicio === 1) ?? habs[0];
    for (const h of habs) {
      const { x, y } = pos(h);
      const objs = datos.Objetos.filter((o) => o.habitacion_id === h.id);
      const fs = objs.reduce((a, o) => a + (Number(o.fs) || 0) * (Number(o.cantidad) || 1), 0);
      lienzo.append(
        svg('rect', { x, y, width: W, height: H, class: h === inicio ? 'hab inicio' : 'hab' }),
        svg('text', { x: x + 8, y: y + 18, class: 'nombre' }, h.nombre || h.id),
        svg('text', { x: x + 8, y: y + 36, class: 'dato' }, h === inicio ? 'INICIO' : `${objs.length} objetos`),
        svg('text', { x: x + 8, y: y + 52, class: 'dato' }, h === inicio && !fs ? '' : `${fs} FS`),
        svg('text', { x: x + W - 8, y: y + H - 8, class: 'pos', 'text-anchor': 'end' }, `${h.col},${h.fila}`),
      );
    }
    const nota = el('p', { clase: 'nota', texto: 'Las líneas son puertas. Una línea punteada une habitaciones que no están una al lado de la otra en el plano (funciona, pero en el juego se ve como pasillo largo).' });
    return el('div', {}, lienzo, nota);
  }

  function probarDificultad(btn) {
    btn.disabled = true;
    btn.textContent = 'SIMULANDO…';
    // Se deja pintar el botón antes de calcular
    setTimeout(() => {
      const datos = normalizar(estado.datos);
      const ids = Object.keys(MASCOTAS);
      estado.simulacion = [3, 2, 1].map((n) => ({ n, ...simular(datos, { partidas: 200, mascotas: ids.slice(0, n) }) }));
      sonar('recompensa');
      pintarContenido();
    }, 30);
  }

  function tablaSimulacion(res) {
    const nombres = Object.values(MASCOTAS).map((m) => m.nombre);
    const veredicto = (pct) => (pct >= 90 ? 'muy fácil' : pct >= 70 ? 'fácil' : pct >= 40 ? 'equilibrado' : pct >= 15 ? 'difícil' : 'muy difícil');
    return el('table', { clase: 'sim' },
      el('thead', {}, el('tr', {}, ...['Mascotas', 'Victorias del bot', 'Ronda media al ganar', '% limpio al perder', ''].map((t) => el('th', { texto: t })))),
      el('tbody', {}, res.map((r) => el('tr', {},
        el('td', { texto: nombres.slice(0, r.n).join(' + ') }),
        el('td', {}, el('span', { clase: 'barra', estilo: { width: `${r.porcentaje}%` } }), ` ${r.porcentaje}%`),
        el('td', { texto: r.rondaMedia ?? '—' }),
        el('td', { texto: r.limpioMedio !== null ? `${r.limpioMedio}%` : '—' }),
        el('td', { texto: veredicto(r.porcentaje) }),
      ))));
  }

  // ── estado: resumen, errores y avisos en vivo
  function pintarEstado() {
    const datos = normalizar(estado.datos);
    const { errores, avisos } = validar(datos);
    const fs = datos.Objetos.reduce((a, o) => a + (Number(o.fs) || 0) * (Number(o.cantidad) || 1), 0);
    const cartas = (hoja) => datos[hoja].reduce((a, c) => a + (c.cantidad === '' ? 1 : Number(c.cantidad) || 0), 0);
    const lista = (items, clase) => el('ul', { clase }, items.map((t) => el('li', { texto: t })));
    poner(panelEstado, [
      el('h3', { texto: 'Resumen' }),
      el('ul', { clase: 'resumen' },
        el('li', { texto: `${datos.Habitaciones.length} habitaciones · ${datos.Objetos.length} objetos · ${fs} FS` }),
        el('li', { texto: `${cartas('Consumibles')} consumibles y ${cartas('Limpieza')} objetos de limpieza en el mazo` }),
        el('li', { texto: `${valorConfig(datos, 'rondas') ?? '?'} rondas` }),
      ),
      estado.recuperado ? el('p', { clase: 'nota', texto: 'Se recuperó un borrador que no habías usado. DESCARTAR vuelve al escenario actual.' }) : null,
      errores.length
        ? el('div', {}, el('h3', { clase: 'mal', texto: `Errores (${errores.length})` }), el('p', { clase: 'nota', texto: 'Hay que corregirlos para poder usar el escenario.' }), lista(errores, 'errores'))
        : el('p', { clase: 'bien', texto: '✔ Sin errores: se puede usar en el juego.' }),
      avisos.length ? el('div', {}, el('h3', { texto: `Avisos (${avisos.length})` }), lista(avisos, 'avisos')) : null,
    ]);
  }

  // ── acciones de la cabecera
  function usarEnJuego() {
    const datos = normalizar(estado.datos);
    const { errores, avisos } = validar(datos);
    if (errores.length) {
      mostrarPanel({ titulo: 'Aún no se puede usar', texto: 'Corrige estos errores (también aparecen a la derecha):', errores });
      return;
    }
    const nombre = estado.nombre.trim() || 'mi escenario';
    usarEscenario(nombre, datos);
    borrarBorrador();
    estado.recuperado = false;
    sonar('habitacion');
    mostrarPanel({
      titulo: 'Escenario listo',
      texto: `“${nombre}” se usará en las próximas partidas (queda guardado en este navegador). Para compartirlo o usarlo como escenario por defecto, usa EXPORTAR EXCEL.`,
      avisos,
    });
    pintarEstado();
  }

  function exportar() {
    const datos = normalizar(estado.datos);
    const { errores } = validar(datos);
    const archivo = `${(estado.nombre.trim() || 'escenario').replace(/[\\/:*?"<>|]+/g, '_').replace(/\.xlsx$/i, '')}.xlsx`;
    const blob = new Blob([libroABytes(crearLibro(datos))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    el('a', { href: url, download: archivo }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    mostrarPanel({
      titulo: 'Excel exportado',
      texto: `Se descargó “${archivo}”. Para que sea el escenario que trae el juego, reemplaza datos_escenario.xlsx con él y ejecuta "npm run datos" en la carpeta juego.`
        + (errores.length ? ' Ojo: todavía tiene errores, el juego no lo aceptará hasta corregirlos.' : ''),
      errores,
    });
  }

  async function abrirExcel() {
    const archivo = await elegirArchivo('.xlsx,.xls');
    if (!archivo) return;
    const { datos, errores } = leerExcel(archivo.contenido);
    if (!datos) {
      mostrarPanel({ titulo: 'No se pudo abrir', errores });
      return;
    }
    estado.nombre = archivo.nombre.replace(/\.xlsx?$/i, '');
    inputNombre.value = estado.nombre;
    estado.datos = aBorrador(datos);
    estado.recuperado = false;
    cambiado();
    pintarTodo();
    if (errores.length) mostrarPanel({ titulo: 'Excel abierto con errores', texto: 'Puedes corregirlos aquí en el editor:', errores });
  }

  function descartar() {
    mostrarPanel({
      titulo: '¿Descartar los cambios?',
      texto: 'Se pierden los cambios que no usaste en el juego y el editor vuelve al escenario que se está usando.',
      botones: [
        { texto: 'Seguir editando', principal: true },
        {
          texto: 'Descartar',
          accion: () => {
            borrarBorrador();
            const actual = escenarioActual();
            estado.nombre = actual.propio ? actual.nombre : 'mi escenario';
            inputNombre.value = estado.nombre;
            estado.datos = aBorrador(actual.datos);
            estado.recuperado = false;
            estado.simulacion = null;
            pintarTodo();
          },
        },
      ],
    });
  }

  function cerrar() {
    raiz.hidden = true;
    raiz.replaceChildren();
    alCerrar?.();
  }

  pintarTodo();
}
