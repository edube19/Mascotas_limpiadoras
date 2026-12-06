// Diálogos HTML que necesitan formularios: intercambio de consumibles y detalle de una mascota.
import { mostrarPanel } from './panel.js';

const el = (tag, props = {}, ...hijos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...hijos);
  return e;
};

function opcionCarta(nombreGrupo, valor, texto, descripcion, marcada) {
  const input = el('input', { type: 'radio', name: nombreGrupo, value: String(valor), checked: marcada });
  const label = el('label', {}, input, ` ${texto}`);
  if (descripcion) label.append(el('span', { className: 'desc', textContent: ` — ${descripcion}` }));
  return label;
}

/**
 * Abre el diálogo de intercambio de la mascota activa.
 * @param {import('../logic/motor.js').Partida} p
 * @param {(idOtra: string, doy: number, recibo: number|null) => void} alConfirmar
 */
export function abrirIntercambio(p, alConfirmar) {
  const yo = p.mascotaActiva;
  const otras = p.mascotas.filter((m) => m !== yo);
  const nodo = el('div');

  const select = el('select');
  for (const m of otras) {
    const donde = m.ubicacion === yo.ubicacion ? 'misma habitación' : `en ${p.habitacion(m.ubicacion).nombre}`;
    select.append(el('option', { value: m.id, textContent: `${m.nombre} (${donde})` }));
  }
  const zonaDoy = el('fieldset');
  const zonaRecibo = el('fieldset');
  const nota = el('p', { className: 'nota' });

  const pintar = () => {
    const otra = p.mascota(select.value);
    const juntas = otra.ubicacion === yo.ubicacion;
    zonaDoy.replaceChildren(el('legend', { textContent: `${yo.nombre} da` }));
    yo.mochila.forEach((c, i) => zonaDoy.append(opcionCarta('doy', i, c.nombre, c.descripcion, i === 0)));

    zonaRecibo.replaceChildren(el('legend', { textContent: `${otra.nombre} da` }));
    if (juntas) zonaRecibo.append(opcionCarta('recibo', '', 'Nada (es un regalo)', '', true));
    otra.mochila.forEach((c, i) => zonaRecibo.append(opcionCarta('recibo', i, c.nombre, c.descripcion, !juntas && i === 0)));
    if (!otra.mochila.length) zonaRecibo.append(el('p', { className: 'nota', textContent: `${otra.nombre} no tiene consumibles.` }));

    nota.textContent = juntas
      ? 'Están en la misma habitación: puedes regalar o intercambiar.'
      : 'Están en habitaciones distintas: solo pueden intercambiar uno por uno.';
  };
  select.onchange = pintar;
  nodo.append(el('label', {}, 'Con: ', select), nota, zonaDoy, zonaRecibo);
  pintar();

  mostrarPanel({
    titulo: 'Intercambiar consumibles',
    texto: 'Una vez por turno. Solo consumibles (los objetos de limpieza no se pasan).',
    nodo,
    botones: [
      { texto: 'Cancelar' },
      {
        texto: 'Confirmar',
        principal: true,
        accion: () => {
          const doy = nodo.querySelector('input[name="doy"]:checked');
          const recibo = nodo.querySelector('input[name="recibo"]:checked');
          alConfirmar(select.value, doy ? Number(doy.value) : null, recibo && recibo.value !== '' ? Number(recibo.value) : null);
        },
      },
    ],
  });
}

/** Muestra la mochila y el equipo de una mascota con sus descripciones. */
export function mostrarDetalleMascota(p, m, habilidad) {
  const nodo = el('div');
  const seccion = (titulo, cartas, vacio) => {
    const f = el('fieldset', {}, el('legend', { textContent: titulo }));
    if (!cartas.length) f.append(el('p', { className: 'nota', textContent: vacio }));
    for (const c of cartas) {
      const usos = c.usos !== null && c.usos !== undefined && c.tipo === 'limpieza' ? ` (${c.usos} usos)` : '';
      f.append(el('div', {}, el('b', { textContent: c.nombre + usos }), el('span', { className: 'desc', textContent: ` — ${c.descripcion}` })));
    }
    return f;
  };
  nodo.append(seccion('Mochila (consumibles)', m.mochila, 'Vacía.'), seccion('Equipo (objetos de limpieza)', m.equipo, 'Sin equipo.'));
  mostrarPanel({ titulo: m.nombre, texto: `${habilidad}. Está en ${p.habitacion(m.ubicacion).nombre}.`, nodo });
}
