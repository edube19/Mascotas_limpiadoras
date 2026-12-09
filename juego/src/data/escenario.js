// Datos del escenario: lectura del Excel, normalización y validación.
// Funciona igual en el navegador (botón "Cargar Excel") y en Node (script `npm run datos`).

import * as XLSX from 'xlsx';
import { construirGrafo, habitacionInicial } from '../logic/casa.js';

/** Columnas de cada hoja. `num` = numérica. */
export const ESQUEMA = {
  Config: { clave: 'texto', valor: 'num' },
  Habitaciones: { id: 'texto', nombre: 'texto', orden: 'num', col: 'num', fila: 'num', conecta: 'texto', inicio: 'num' },
  Objetos: { habitacion_id: 'texto', nombre: 'texto', fs: 'num', penalizacion: 'num', cantidad: 'num' },
  Consumibles: { nombre: 'texto', efecto: 'texto', valor: 'num', cantidad: 'num', descripcion: 'texto' },
  Limpieza: { nombre: 'texto', efecto: 'texto', valor: 'num', usos: 'num', cantidad: 'num', descripcion: 'texto' },
};
export const HOJAS = Object.keys(ESQUEMA);

export const EFECTOS = {
  Consumibles: ['evitar_x', 'relanzar', 'bonus', 'turno_extra', 'mover_extra'],
  Limpieza: ['bonus', 'ignorar_fragil', 'reducir_fragil', 'dado_extra', 'movimiento_extra'],
};
export const CLAVES_CONFIG = ['rondas', 'turnos_por_ronda', 'recompensas_por_habitacion', 'movimiento_por_turno'];

const SI = new Set(['1', 'si', 'sí', 'x', 'true', 'verdadero']);

/** Limpia los datos crudos: recorta textos, convierte números y quita filas vacías. Los vacíos quedan como ''. */
export function normalizar(crudo) {
  const datos = {};
  for (const [hoja, columnas] of Object.entries(ESQUEMA)) {
    const filas = Array.isArray(crudo?.[hoja]) ? crudo[hoja] : [];
    datos[hoja] = filas.map((fila) => {
      const limpia = {};
      for (const [col, tipo] of Object.entries(columnas)) {
        let v = fila?.[col];
        if (v === null || v === undefined) v = '';
        if (typeof v === 'string') v = v.trim();
        if (hoja === 'Habitaciones' && col === 'inicio' && v !== '') v = SI.has(String(v).toLowerCase()) ? 1 : 0;
        else if (tipo === 'num' && v !== '') v = Number(String(v).replace(',', '.'));
        else if (tipo === 'texto') v = String(v);
        limpia[col] = v;
      }
      return limpia;
    }).filter((fila) => Object.values(fila).some((v) => v !== ''));
  }
  return datos;
}

/**
 * Revisa el escenario y devuelve { errores, avisos } (listas de textos en español).
 * Con errores el juego no puede usarlo; los avisos solo informan.
 * Los números de fila coinciden con los del Excel (la fila 1 son los encabezados).
 */
export function validar(datos, hojasPresentes = HOJAS) {
  const errores = [];
  const avisos = [];
  const fila = (i) => i + 2;
  const esEntero = (v) => typeof v === 'number' && Number.isInteger(v);
  const esNumero = (v) => typeof v === 'number' && Number.isFinite(v);

  for (const h of HOJAS) if (!hojasPresentes.includes(h)) errores.push(`Falta la hoja "${h}".`);

  // Config
  const config = {};
  datos.Config.forEach((c, i) => {
    if (!c.clave) return;
    if (!CLAVES_CONFIG.includes(c.clave)) avisos.push(`Config, fila ${fila(i)}: la clave "${c.clave}" no se usa en el juego.`);
    if (!esNumero(c.valor)) errores.push(`Config, fila ${fila(i)}: "${c.clave}" debe ser un número.`);
    config[c.clave] = c.valor;
  });
  if (config.rondas === undefined) errores.push('Config: falta la clave "rondas".');
  else if (esNumero(config.rondas) && (!esEntero(config.rondas) || config.rondas < 1)) errores.push('Config: "rondas" debe ser un número entero mayor que 0.');
  const t = config.turnos_por_ronda;
  if (t === undefined) avisos.push('Config: falta "turnos_por_ronda" (se usará 3).');
  else if (esNumero(t) && (!esEntero(t) || t < 1)) errores.push('Config: "turnos_por_ronda" debe ser un número entero mayor que 0.');
  for (const clave of ['recompensas_por_habitacion', 'movimiento_por_turno']) {
    const v = config[clave];
    if (v === undefined) avisos.push(`Config: falta "${clave}" (se usará 1).`);
    else if (esNumero(v) && (!esEntero(v) || v < 0)) errores.push(`Config: "${clave}" debe ser un número entero 0 o mayor.`);
  }

  // Habitaciones
  const habs = datos.Habitaciones;
  const ids = new Set();
  if (!habs.length) errores.push('Habitaciones: no hay ninguna habitación.');
  habs.forEach((h, i) => {
    const donde = `Habitaciones, fila ${fila(i)}`;
    if (!h.id) errores.push(`${donde}: falta el "id".`);
    else if (/\s/.test(h.id)) errores.push(`${donde}: el id "${h.id}" no puede tener espacios.`);
    else if (ids.has(h.id)) errores.push(`${donde}: el id "${h.id}" está repetido.`);
    ids.add(h.id);
    if (!h.nombre) errores.push(`${donde}: falta el "nombre".`);
    for (const c of ['col', 'fila']) {
      if (!esEntero(h[c]) || h[c] < 0) errores.push(`${donde}: "${c}" debe ser un número entero 0 o mayor (posición en el plano).`);
    }
  });
  const posiciones = new Map();
  habs.forEach((h) => {
    if (!esEntero(h.col) || !esEntero(h.fila)) return;
    const k = `${h.col},${h.fila}`;
    if (posiciones.has(k)) errores.push(`Habitaciones: "${posiciones.get(k)}" y "${h.id}" están en la misma posición del plano (col ${h.col}, fila ${h.fila}).`);
    else posiciones.set(k, h.id);
  });
  habs.forEach((h, i) => {
    for (const otra of String(h.conecta).split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!ids.has(otra)) errores.push(`Habitaciones, fila ${fila(i)}: "${h.id}" conecta con "${otra}", que no existe.`);
      else if (otra === h.id) avisos.push(`Habitaciones, fila ${fila(i)}: "${h.id}" está conectada consigo misma.`);
    }
  });
  const inicios = habs.filter((h) => h.inicio === 1);
  if (habs.length && inicios.length === 0) avisos.push(`Habitaciones: ninguna tiene inicio = 1; las mascotas empezarán en "${habs[0].id}".`);
  if (inicios.length > 1) errores.push(`Habitaciones: solo una puede tener inicio = 1 (hay ${inicios.length}: ${inicios.map((h) => h.id).join(', ')}).`);

  // Todas las habitaciones deben poder alcanzarse desde el inicio
  if (habs.length && !errores.some((e) => e.startsWith('Habitaciones'))) {
    const grafo = construirGrafo(habs);
    const inicio = habitacionInicial(habs).id;
    const vistas = new Set([inicio]);
    const cola = [inicio];
    while (cola.length) for (const v of grafo.get(cola.shift())) if (!vistas.has(v)) { vistas.add(v); cola.push(v); }
    const aisladas = habs.filter((h) => !vistas.has(h.id)).map((h) => h.id);
    if (aisladas.length) errores.push(`Habitaciones: no se puede llegar desde "${inicio}" a: ${aisladas.join(', ')}. Revisa la columna "conecta".`);
    if (datos.Objetos.some((o) => o.habitacion_id === inicio)) avisos.push(`La habitación inicial "${inicio}" tiene objetos (las reglas dicen que empieza vacía).`);
  }

  // Objetos
  if (!datos.Objetos.length) errores.push('Objetos: no hay ningún objeto que limpiar.');
  datos.Objetos.forEach((o, i) => {
    const donde = `Objetos, fila ${fila(i)}${o.nombre ? ` (${o.nombre})` : ''}`;
    if (!o.nombre) errores.push(`${donde}: falta el "nombre".`);
    if (!ids.has(o.habitacion_id)) errores.push(`${donde}: la habitación "${o.habitacion_id}" no existe.`);
    if (!esEntero(o.fs) || o.fs < 1) errores.push(`${donde}: "fs" debe ser un número entero 1 o mayor.`);
    if (o.penalizacion !== '' && (!esEntero(o.penalizacion) || o.penalizacion < 0)) errores.push(`${donde}: "penalizacion" debe ser un número entero 0 o mayor.`);
    if (o.cantidad !== '' && (!esEntero(o.cantidad) || o.cantidad < 1)) errores.push(`${donde}: "cantidad" debe ser un número entero 1 o mayor.`);
  });
  for (const h of habs) {
    if (h.inicio !== 1 && h.id && !datos.Objetos.some((o) => o.habitacion_id === h.id)) avisos.push(`La habitación "${h.id}" no tiene objetos.`);
  }

  // Cartas
  for (const hoja of ['Consumibles', 'Limpieza']) {
    datos[hoja].forEach((c, i) => {
      const donde = `${hoja}, fila ${fila(i)}${c.nombre ? ` (${c.nombre})` : ''}`;
      if (!c.nombre) errores.push(`${donde}: falta el "nombre".`);
      if (!EFECTOS[hoja].includes(c.efecto)) errores.push(`${donde}: el efecto "${c.efecto}" no existe. Opciones: ${EFECTOS[hoja].join(', ')}.`);
      if (c.valor !== '' && !esNumero(c.valor)) errores.push(`${donde}: "valor" debe ser un número.`);
      if (c.efecto === 'dado_extra' && !(esEntero(c.valor) && c.valor >= 2)) errores.push(`${donde}: con dado_extra, "valor" son las caras del dado (2 o más).`);
      if (['bonus', 'mover_extra', 'movimiento_extra', 'reducir_fragil'].includes(c.efecto) && !(esNumero(c.valor) && c.valor > 0)) avisos.push(`${donde}: "valor" es 0 o vacío, la carta no hará nada.`);
      if (c.cantidad !== '' && (!esEntero(c.cantidad) || c.cantidad < 0)) errores.push(`${donde}: "cantidad" debe ser un número entero 0 o mayor.`);
      if (c.cantidad === 0) avisos.push(`${donde}: cantidad 0, no entrará en el mazo.`);
      if (hoja === 'Limpieza' && c.usos !== '' && (!esEntero(c.usos) || c.usos < 1)) errores.push(`${donde}: "usos" debe ser vacío (permanente) o un entero 1 o mayor.`);
    });
  }

  return { errores, avisos };
}

/** Lee un Excel (ArrayBuffer / Uint8Array) y devuelve { datos, errores, avisos }. */
export function leerExcel(contenido) {
  let libro;
  try {
    libro = XLSX.read(contenido, { type: 'array' });
  } catch {
    return { datos: null, errores: ['El archivo no parece un Excel válido (.xlsx).'], avisos: [] };
  }
  const crudo = {};
  const presentes = [];
  for (const hoja of HOJAS) {
    const ws = libro.Sheets[hoja];
    if (!ws) continue;
    presentes.push(hoja);
    crudo[hoja] = XLSX.utils.sheet_to_json(ws, { defval: '' });
  }
  const datos = normalizar(crudo);
  const { errores, avisos } = validar(datos, presentes);
  const extra = libro.SheetNames.filter((n) => !HOJAS.includes(n));
  if (extra.length) avisos.push(`Hojas ignoradas: ${extra.join(', ')}.`);
  return { datos, errores, avisos };
}

/** Convierte el escenario en un libro de Excel (para descargarlo o para tests). */
export function crearLibro(datos) {
  const libro = XLSX.utils.book_new();
  for (const [hoja, columnas] of Object.entries(ESQUEMA)) {
    const cabecera = Object.keys(columnas);
    // Las celdas vacías se dejan sin valor (no como texto vacío)
    const filas = (datos[hoja] ?? []).map((f) => Object.fromEntries(cabecera.filter((c) => f[c] !== '' && f[c] !== undefined).map((c) => [c, f[c]])));
    const ws = XLSX.utils.json_to_sheet(filas, { header: cabecera });
    // Ancho de columna según el texto más largo (para que se lea al abrirlo)
    ws['!cols'] = cabecera.map((c) => ({ wch: Math.min(60, Math.max(c.length, ...filas.map((f) => String(f[c] ?? '').length)) + 2) }));
    XLSX.utils.book_append_sheet(libro, ws, hoja);
  }
  return libro;
}

export function libroABytes(libro) {
  return XLSX.write(libro, { type: 'array', bookType: 'xlsx' });
}
