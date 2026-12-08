// Mascotas en pixel art 16×16 con animaciones: quieta (parpadea) y caminando.
import { crearTexturaPixel, conFilas } from './pixel.js';

export const PALETAS_MASCOTAS = {
  perro: { k: '#2b1d14', b: '#9a6234', d: '#6e4222', l: '#e0aa6c', c: '#f6dcae', w: '#ffffff', n: '#1a1210', t: '#e8697a' },
  gato: { k: '#2b1d14', o: '#ec9446', d: '#b8602a', l: '#fbd9a8', g: '#6fd06f', p: '#f08aa0', w: '#ffffff' },
  conejo: { k: '#2b1d14', w: '#f6f4f0', s: '#cfcbd8', p: '#f4a0b5', e: '#2a2440', c: '#ffc4d2' },
};

const PERRO = [
  '................',
  '...kkkkkkkkkk...',
  '..kbllllllllbk..',
  '.kbbllllllllbbk.',
  '.kbblkwllkwlbbk.',
  '.kbdlkkllkklbdk.',
  '.kbdllllllllbdk.',
  '..kdlllnnllldk..',
  '...kllcttcllk...',
  '....kkkkkkkk....',
  '...kbbbccbbbk...',
  '..kbbbccccbbbk..',
  '..kbbbccccbbbkk.',
  '..kbbbbbbbbbbkbk',
  '..kbbk.kk.kbbkk.',
  '..kkk......kkk..',
];

const GATO = [
  '.kk.........kk..',
  '.kok.......kok..',
  '.kopkkkkkkkpok..',
  '.koodooooodook..',
  '.kogkoooookgok..',
  '.kooooopoooook..',
  '..koolllllook...',
  '...kkkkkkkkk....',
  '...koooooook.k..',
  '..koodooodookok.',
  '..kolllllllokok.',
  '..kolllllllokk..',
  '..koodooodook...',
  '..kooooooooook..',
  '..kok.kok.kok...',
  '..kk..kk...kk...',
];

const CONEJO = [
  '....kkk..kkk....',
  '....kpk..kpk....',
  '....kpk..kpk....',
  '....kpk..kpk....',
  '....kwk..kwk....',
  '...kkwkkkkwkk...',
  '...kwwwwwwwwk...',
  '...kwekwwkewk...',
  '...kwkkwwkkwk...',
  '...kcwwppwwck...',
  '....kwwwwwwk....',
  '...kkkkkkkkkk...',
  '..kwwsswwsswwkk.',
  '..kwwwwwwwwwkwwk',
  '..kwwwwwwwwwwkk.',
  '...kkk.kk.kkk...',
];

/** Cada mascota: cuadro base y cambios de filas para parpadear y caminar. */
export const SPRITES_MASCOTAS = {
  perro: {
    base: PERRO,
    parpadeo: { 4: '.kbbllllllllbbk.' },
    paso1: { 14: '..kbbk.kk.kbbkk.', 15: '.kkk........kkk.' },
    paso2: { 14: '...kbk.kk.kbk.k.', 15: '...kk......kk...' },
  },
  gato: {
    base: GATO,
    parpadeo: { 4: '.kokkoooookkok..' },
    paso1: { 14: '.kok..kok..kok..', 15: '.kk...kk....kk..' },
    paso2: { 14: '...kok.kok.kok..', 15: '...kk..kk...kk..' },
  },
  conejo: {
    base: CONEJO,
    parpadeo: { 7: '...kwwwwwwwwk...' },
    paso1: { 15: '..kkk...kk..kkk.' },
    paso2: { 15: '....kk.kk.kk....' },
  },
};

/** Cuadros de cada mascota: base, parpadeo, paso1, paso2. */
export function cuadrosMascota(id) {
  const s = SPRITES_MASCOTAS[id];
  return {
    base: s.base,
    parpadeo: conFilas(s.base, s.parpadeo),
    paso1: conFilas(s.base, s.paso1),
    paso2: conFilas(s.base, s.paso2),
  };
}

/**
 * Crea las texturas (clave 'perro', 'perro_parpadeo', 'perro_paso1', 'perro_paso2')
 * y las animaciones 'perro_quieto' y 'perro_caminar' de cada mascota.
 */
export function crearMascotas(scene) {
  for (const id of Object.keys(SPRITES_MASCOTAS)) {
    const cuadros = cuadrosMascota(id);
    for (const [nombre, filas] of Object.entries(cuadros)) {
      crearTexturaPixel(scene, nombre === 'base' ? id : `${id}_${nombre}`, filas, PALETAS_MASCOTAS[id]);
    }
    if (!scene.anims.exists(`${id}_quieto`)) {
      scene.anims.create({
        key: `${id}_quieto`,
        frames: [{ key: id, duration: 2200 + Math.floor(Math.random() * 800) }, { key: `${id}_parpadeo`, duration: 140 }],
        repeat: -1,
      });
    }
    if (!scene.anims.exists(`${id}_caminar`)) {
      scene.anims.create({
        key: `${id}_caminar`,
        frames: [{ key: `${id}_paso1` }, { key: id }, { key: `${id}_paso2` }, { key: id }],
        frameRate: 10,
        repeat: -1,
      });
    }
  }
}
