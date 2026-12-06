// Arte PROVISIONAL en pixel art, dibujado con código (fase 0).
// Cada sprite es una lista de filas; cada carácter es un color de la paleta ('.' = transparente).
// En la fase 5 se reemplaza por imágenes PNG en public/assets/.

const PALETAS = {
  perro: { k: '#2b1d14', b: '#8a5a32', l: '#d9a066', w: '#ffffff', n: '#111111' },
  gato: { k: '#2b1d14', o: '#e08a3c', l: '#f6c88a', w: '#ffffff', g: '#3c8d3c', p: '#f08aa0' },
  conejo: { k: '#2b1d14', w: '#f2f2f2', s: '#c9c9d6', p: '#f4a0b5', e: '#222244' },
};

const SPRITES = {
  perro: [
    '................',
    '..kk........kk..',
    '.kbbk......kbbk.',
    '.kbbkkkkkkkkbbk.',
    '.kbbbllllllbbbk.',
    '..kbllllllllbk..',
    '..kllkwllkwllk..',
    '..kllllnnllllk..',
    '...kllllllllk...',
    '....kkkkkkkk....',
    '...kbbbbbbbbk...',
    '..kbbbllllbbbk..',
    '..kbbbllllbbbk..',
    '..kbbbbbbbbbbk..',
    '..kbk.kbbk.kbk..',
    '..kk...kk...kk..',
  ],
  gato: [
    '................',
    '..k..........k..',
    '.kok........kok.',
    '.kook......kook.',
    '.kookkkkkkkkook.',
    '.kooooooooooook.',
    '.koogkoooogkook.',
    '.kooooopoooooko.',
    '..kooollllooko..',
    '...kkkkkkkkkk...',
    '...koooooooook..',
    '..kooollllooook.',
    '..kooollllooook.',
    '..koooooooooookk',
    '..kok.kook.kok.k',
    '..kk...kk...kk..',
  ],
  conejo: [
    '...kk....kk.....',
    '..kwk...kwk.....',
    '..kpk...kpk.....',
    '..kpk...kpk.....',
    '..kwk...kwk.....',
    '..kwkkkkkwk.....',
    '.kwwwwwwwwwk....',
    '.kwekwwwekwk....',
    '.kwwwwppwwwk....',
    '..kwwwwwwwk.....',
    '...kkkkkkk......',
    '..kwwwwwwwwk....',
    '.kwwssssswwwkk..',
    '.kwwssssswwwwk..',
    '.kwwwwwwwwwwk...',
    '..kkk.kkk.kk....',
  ],
};

/** Dibuja una textura de pixel art a partir de filas de caracteres. */
export function crearTexturaPixel(scene, clave, filas, paleta) {
  const alto = filas.length;
  const ancho = Math.max(...filas.map((f) => f.length));
  const tex = scene.textures.createCanvas(clave, ancho, alto);
  const ctx = tex.getContext();
  filas.forEach((fila, y) => {
    [...fila].forEach((c, x) => {
      if (c === '.' || !paleta[c]) return;
      ctx.fillStyle = paleta[c];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  tex.refresh();
}

/** Crea texturas de mascotas, piso y fichas de suciedad. */
export function crearTexturasProvisionales(scene) {
  for (const [clave, filas] of Object.entries(SPRITES)) {
    crearTexturaPixel(scene, clave, filas, PALETAS[clave]);
  }
  // Ficha de suciedad (mancha 6x6)
  crearTexturaPixel(scene, 'mancha', [
    '.kkkk.',
    'kddddk',
    'kdlddk',
    'kddddk',
    'kdddk.',
    '.kkk..',
  ], { k: '#3a2414', d: '#7a4b28', l: '#a0683c' });

  // Partículas (blancas: se tiñen al usarlas)
  crearTexturaPixel(scene, 'chispa', ['..w..', '..w..', 'wwwww', '..w..', '..w..'], { w: '#ffffff' });
  crearTexturaPixel(scene, 'polvo', ['.ww.', 'wwww', 'wwww', '.ww.'], { w: '#ffffff' });
  crearTexturaPixel(scene, 'confeti', ['ww', 'ww', 'ww'], { w: '#ffffff' });
}
