// Arte de la interfaz: caras del dado, íconos de cartas, partículas y marcos pixel.
import { crearTexturaPixel, pintarTextura } from './pixel.js';
import { PALETA_ICONOS } from './casa.js';

export { PALETA_ICONOS };

// ───────────── dados (20×20) ─────────────

const PUNTOS = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
};

function cuerpoDado(rect, fondo, sombra) {
  rect(1, 0, 18, 20, '#15101b');
  rect(0, 1, 20, 18, '#15101b');
  rect(1, 1, 18, 18, fondo);
  rect(1, 16, 18, 3, sombra);
  rect(2, 1, 16, 1, '#ffffff66');
}

function crearDados(scene) {
  for (const [cara, puntos] of Object.entries(PUNTOS)) {
    pintarTextura(scene, `d6_${cara}`, 20, 20, (px, rect) => {
      cuerpoDado(rect, '#fff6e6', '#d8c8b0');
      for (const [cx, cy] of puntos) rect(3 + cx * 5, 2 + cy * 5, 4, 4, '#2b1d14');
    });
  }
  // X: la mascota se distrae (huella roja)
  pintarTextura(scene, 'd6_X', 20, 20, (px, rect) => {
    cuerpoDado(rect, '#c2483d', '#9a3028');
    for (let i = 0; i < 11; i++) {
      rect(4 + i, 3 + i, 2, 2, '#fff6e6');
      rect(14 - i, 3 + i, 2, 2, '#fff6e6');
    }
  });
  // Dados de otros tipos (d4, d8…): se dibuja el número encima
  pintarTextura(scene, 'dado_otro', 20, 20, (px, rect) => cuerpoDado(rect, '#f0a050', '#c87c34'));
}

// ───────────── íconos de cartas (10×10) ─────────────

export const ICONOS_CARTAS = {
  comida: ['..........', '..........', '..........', '..BbBbBb..', '.bBbBbBbB.', 'kkkkkkkkkk', 'krrrrrrrrk', '.krrwwrrk.', '..kkkkkk..', '..........'],
  galleta: ['..........', '...kkkk...', '.kkllllkk.', '.klBllllk.', 'kllllBlllk', 'klBllllllk', '.kllllBlk.', '.kkllllkk.', '...kkkk...', '..........'],
  hueso: ['..........', '..........', '.kk....kk.', 'kwwkkkkwwk', '.kwwwwwwk.', 'kwwkkkkwwk', '.kk....kk.', '..........', '..........', '..........'],
  siesta: ['......kkk.', '.......k..', '......kkk.', '..........', '.kkkkkkkk.', 'kawwwwwwak', 'kwwwwwwwwk', 'kawwwwwwak', '.kkkkkkkk.', '..........'],
  premios: ['..........', '...k..k...', '...kkkk...', '..kllllk..', '.kllrrllk.', '.klrrrrlk.', '.kllrrllk.', '.kllllllk.', '..kkkkkk..', '..........'],
  trapito: ['..........', '..........', '.kkkkkkkk.', '.kaaaaaak.', '.kaAaaAak.', '.kaaaaaak.', '.kaAaaAak.', '.kaaaaakk.', '.kkkkkk...', '..........'],
  guantes: ['..........', '..k.k.k...', '.kpkpkpk..', '.kpkpkpkk.', '.kpppppkpk', '.kppppppk.', '.kppppppk.', '..kppppk..', '..kwwwwk..', '..kkkkkk..'],
  plumero: ['..kk.kk...', '.kpkkrrk..', 'kppkrrrk..', '.kpprrk...', '..kkbk....', '....kbk...', '.....kbk..', '......kbk.', '.......kbk', '........kk'],
  esponja: ['..w...w...', '.wcw......', '..w..w....', 'kkkkkkkkkk', 'kyyyyyyyyk', 'kyByyyyByk', 'kyyyByyyyk', 'kVVVVVVVVk', 'kkkkkkkkkk', '..........'],
  patineta: ['..........', '..........', '..........', '..........', '..........', '.kkkkkkkk.', 'krrrrrrrrk', '.kkkkkkkk.', '..kgk.kgk.', '...k...k..'],
  estrella: ['....kk....', '...kyyk...', 'kkkkyykkkk', 'kyyyyyyyyk', '.kyyyyyyk.', '..kyyyyk..', '.kyykkyyk.', 'kyyk..kyyk', 'kyk....kyk', 'kk......kk'],
};

/** Ícono de una carta según su efecto (así funciona con cartas nuevas del Excel). */
const ICONO_POR_EFECTO = {
  consumible: { evitar_x: 'comida', bonus: 'galleta', relanzar: 'hueso', turno_extra: 'siesta', mover_extra: 'premios' },
  limpieza: { bonus: 'trapito', ignorar_fragil: 'guantes', reducir_fragil: 'plumero', dado_extra: 'esponja', movimiento_extra: 'patineta' },
};

export const claveIconoCarta = (carta) => `carta_${ICONO_POR_EFECTO[carta.tipo]?.[carta.efecto] ?? 'estrella'}`;

// ───────────── partículas ─────────────

function crearParticulas(scene) {
  crearTexturaPixel(scene, 'chispa', ['..w..', '..w..', 'wwwww', '..w..', '..w..'], { w: '#ffffff' });
  crearTexturaPixel(scene, 'polvo', ['.ww.', 'wwww', 'wwww', '.ww.'], { w: '#ffffff' });
  crearTexturaPixel(scene, 'confeti', ['ww', 'ww', 'ww'], { w: '#ffffff' });
}

export function crearTexturasInterfaz(scene) {
  crearDados(scene);
  for (const [nombre, filas] of Object.entries(ICONOS_CARTAS)) crearTexturaPixel(scene, `carta_${nombre}`, filas, PALETA_ICONOS);
  crearParticulas(scene);
}

// ───────────── marcos ─────────────

/**
 * Dibuja un marco pixel con bisel (luz arriba-izquierda, sombra abajo-derecha) en un Graphics.
 * Devuelve el Graphics para encadenar.
 */
export function marco(g, x, y, w, h, { relleno = 0x2a2136, borde = 0x15101b, luz = 0x4a3d5c, sombra = 0x1f1828 } = {}) {
  g.fillStyle(borde).fillRect(x + 1, y, w - 2, h).fillRect(x, y + 1, w, h - 2);
  g.fillStyle(relleno).fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle(luz).fillRect(x + 2, y + 1, w - 4, 1).fillRect(x + 1, y + 2, 1, h - 4);
  g.fillStyle(sombra).fillRect(x + 2, y + h - 2, w - 4, 1).fillRect(x + w - 2, y + 2, 1, h - 4);
  return g;
}
