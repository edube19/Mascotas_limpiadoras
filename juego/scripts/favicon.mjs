// Genera public/favicon.svg a partir del sprite del perro (pixel art de src/art/mascotas.js).
// Uso: node scripts/favicon.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cuadrosMascota, PALETAS_MASCOTAS } from '../src/art/mascotas.js';

const filas = cuadrosMascota('perro').base;
const paleta = PALETAS_MASCOTAS.perro;
const rects = [];
filas.forEach((fila, y) => [...fila].forEach((c, x) => {
  if (c !== '.' && paleta[c]) rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${paleta[c]}"/>`);
}));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects.join('')}</svg>\n`;
const destino = fileURLToPath(new URL('../public/favicon.svg', import.meta.url));
writeFileSync(destino, svg);
console.log(`Favicon generado: ${destino} (${rects.length} pixeles)`);
