// Utilidades para dibujar pixel art con código.
// Un sprite es una lista de filas; cada carácter es un color de la paleta ('.' = transparente).

/** Crea una textura a partir de filas de caracteres. */
export function crearTexturaPixel(scene, clave, filas, paleta) {
  const alto = filas.length;
  const ancho = Math.max(...filas.map((f) => f.length));
  pintarTextura(scene, clave, ancho, alto, (px) => {
    filas.forEach((fila, y) => {
      [...fila].forEach((c, x) => {
        if (c !== '.' && paleta[c]) px(x, y, paleta[c]);
      });
    });
  });
}

/**
 * Crea una textura de `ancho`×`alto` y llama a `dibujar(px, rect)`:
 * px(x, y, color) pinta un pixel; rect(x, y, w, h, color) un rectángulo.
 */
export function pintarTextura(scene, clave, ancho, alto, dibujar) {
  if (scene.textures.exists(clave)) scene.textures.remove(clave);
  const tex = scene.textures.createCanvas(clave, ancho, alto);
  const ctx = tex.getContext();
  const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const px = (x, y, color) => rect(x, y, 1, 1, color);
  dibujar(px, rect);
  tex.refresh();
}

/** Mezcla un color '#rrggbb' con blanco (t > 0) o con negro (t < 0). */
export function aclarar(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t));
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/** Quita tildes y pasa a minúsculas (para reconocer nombres del Excel). */
export const normalizarNombre = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Devuelve una copia de `filas` cambiando algunas filas: { indice: 'nueva fila' }. */
export const conFilas = (filas, cambios) => filas.map((f, i) => cambios[i] ?? f);
