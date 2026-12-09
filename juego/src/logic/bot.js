// Bot sencillo para simular partidas y estimar la dificultad de un escenario.
// Va hacia la habitación sucia más cercana, limpia el objeto con más FS y usa la Ración de comida contra la X.
// No usa intercambios ni la mayoría de cartas: un jugador real suele ganar algo más que el bot.
import { Partida } from './motor.js';

/** Primer paso del camino más corto hasta una habitación con suciedad (o null). */
export function siguientePaso(p, desde) {
  const previo = new Map([[desde, null]]);
  const cola = [desde];
  while (cola.length) {
    const h = cola.shift();
    if (h !== desde && p.suciedadHabitacion(p.habitacion(h)) > 0) {
      let paso = h;
      while (previo.get(paso) !== desde) paso = previo.get(paso);
      return paso;
    }
    for (const v of p.vecinos(h)) if (!previo.has(v)) { previo.set(v, h); cola.push(v); }
  }
  return null;
}

/** Juega una partida completa con el bot. Devuelve los pasos usados. */
export function jugarBot(p) {
  let pasos = 0;
  while (p.fase !== 'fin' && pasos++ < 5000) {
    const m = p.mascotaActiva;
    if (p.fase === 'x') {
      const i = m.mochila.findIndex((c) => c.efecto === 'evitar_x');
      if (i >= 0) p.usarConsumible(i); else p.aceptarX();
      continue;
    }
    if (p.fase === 'asignar') {
      const objs = p.habitacion(m.ubicacion).objetos.filter((o) => o.fs > 0 && !p.tirada.objetivos.includes(o.uid));
      objs.sort((a, b) => b.fs - a.fs);
      if (!objs.length) { p.terminarLimpieza(); continue; }
      p.asignar(objs[0].uid);
      continue;
    }
    if (!p.motivoNoTirar()) { p.tirar(); continue; }
    const destino = siguientePaso(p, m.ubicacion);
    if (destino && !p.motivoNoMover(destino)) { p.mover(destino); continue; }
    p.terminarTurno();
  }
  return pasos;
}

/**
 * Simula `partidas` partidas y devuelve { partidas, victorias, porcentaje, rondaMedia, limpioMedio }.
 * rondaMedia: ronda en que se gana (promedio de las victorias). limpioMedio: % limpiado en las derrotas.
 */
export function simular(datos, { partidas = 200, mascotas, rng } = {}) {
  let victorias = 0;
  let sumaRonda = 0;
  let sumaLimpio = 0;
  for (let i = 0; i < partidas; i++) {
    const p = new Partida(datos, { mascotas, rng });
    jugarBot(p);
    if (p.resultado === 'victoria') {
      victorias++;
      sumaRonda += p.ronda;
    } else {
      sumaLimpio += (p.suciedadInicial - p.suciedadTotal) / p.suciedadInicial;
    }
  }
  const derrotas = partidas - victorias;
  return {
    partidas,
    victorias,
    porcentaje: Math.round((100 * victorias) / partidas),
    rondaMedia: victorias ? Math.round((10 * sumaRonda) / victorias) / 10 : null,
    limpioMedio: derrotas ? Math.round((100 * sumaLimpio) / derrotas) : null,
  };
}
