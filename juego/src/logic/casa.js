// Plano de la casa: habitaciones como casillas y sus conexiones.

/** Convierte "sala, comedor" → ['sala','comedor']. */
export function parsearConexiones(texto) {
  return String(texto ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Construye un mapa id → Set(vecinos). Las conexiones son de ida y vuelta:
 * basta con escribirlas en una de las dos habitaciones del Excel.
 */
export function construirGrafo(habitaciones) {
  const grafo = new Map(habitaciones.map((h) => [h.id, new Set()]));
  for (const h of habitaciones) {
    for (const otra of parsearConexiones(h.conecta)) {
      if (!grafo.has(otra)) continue; // id desconocido: se ignora (la validación lo avisará en la fase 2)
      grafo.get(h.id).add(otra);
      grafo.get(otra).add(h.id);
    }
  }
  return grafo;
}

/** Lista de pares [a, b] sin repetir, útil para dibujar puertas. */
export function listarConexiones(grafo) {
  const pares = [];
  for (const [a, vecinos] of grafo) {
    for (const b of vecinos) if (a < b) pares.push([a, b]);
  }
  return pares;
}

export function habitacionInicial(habitaciones) {
  return habitaciones.find((h) => Number(h.inicio) === 1) ?? habitaciones[0];
}
