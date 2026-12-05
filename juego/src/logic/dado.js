// Dado de las mascotas: caras 1-5 y X (pierde el turno).
export const CARA_X = 'X';
export const CARAS_DADO_MASCOTA = [1, 2, 3, 4, 5, CARA_X];

/** Número entero entre 1 y `caras`. `rng` devuelve [0,1) — se inyecta para poder testear. */
export function tirarDado(caras, rng = Math.random) {
  return 1 + Math.floor(rng() * caras);
}

/** Tira el dado de mascota: devuelve 1..5 o 'X'. */
export function tirarDadoMascota(rng = Math.random) {
  return CARAS_DADO_MASCOTA[tirarDado(6, rng) - 1];
}
