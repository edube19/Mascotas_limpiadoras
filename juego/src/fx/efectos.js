// Efectos visuales reutilizables ("juice"): partículas, textos flotantes, cartas que vuelan.
import { FUENTE } from '../config.js';
import { claveIconoCarta } from '../art/index.js';

export const PROF = { particulas: 90, cartas: 95, avisos: 100 };

/** Explosión de partículas en un punto. */
export function chispas(scene, x, y, {
  cantidad = 10, colores = [0xffffff, 0xffcc4d], velocidad = [30, 90], vida = 500,
  gravedad = 120, textura = 'chispa', escala = [1, 0], angulo = [0, 360],
} = {}) {
  const em = scene.add.particles(x, y, textura, {
    speed: { min: velocidad[0], max: velocidad[1] },
    angle: { min: angulo[0], max: angulo[1] },
    lifespan: vida,
    scale: { start: escala[0], end: escala[1] },
    alpha: { start: 1, end: 0 },
    gravityY: gravedad,
    tint: colores,
    rotate: { min: 0, max: 360 },
    emitting: false,
  }).setDepth(PROF.particulas);
  em.explode(cantidad);
  scene.time.delayedCall(vida + 200, () => em.destroy());
  return em;
}

/** Texto que sube y se desvanece (p. ej. "-3 FS"). */
export function textoFlotante(scene, x, y, texto, color = '#ffffff', { tam = 8, retraso = 0 } = {}) {
  const t = scene.add.text(x, y, texto, {
    fontFamily: FUENTE, fontSize: `${tam}px`, color, stroke: '#1d1724', strokeThickness: 3,
  }).setOrigin(0.5).setDepth(PROF.avisos).setAlpha(0);
  scene.tweens.add({
    targets: t, alpha: 1, y: y - 8, duration: 180, delay: retraso, ease: 'Back.out',
    onComplete: () => scene.tweens.add({ targets: t, alpha: 0, y: y - 22, duration: 600, delay: 450, onComplete: () => t.destroy() }),
  });
  return t;
}

/** Destello de un rectángulo (habitación limpia, X…). */
export function destello(scene, rect, color = 0xffffff, alfa = 0.8, duracion = 450) {
  const r = scene.add.rectangle(rect.x, rect.y, rect.width, rect.height, color, alfa).setOrigin(0).setDepth(PROF.particulas - 1);
  scene.tweens.add({ targets: r, alpha: 0, duration: duracion, ease: 'Quad.out', onComplete: () => r.destroy() });
  return r;
}

const COLOR_CARTA = { consumible: [0xffcc4d, '#1d1724'], limpieza: [0x7fc8f0, '#1d1724'] };

/**
 * Una carta aparece en (x, y), se muestra un momento y vuela a (destX, destY) encogiéndose.
 * `alAparecer` se llama cuando la carta se ve (para el sonido).
 */
export function cartaVoladora(scene, carta, x, y, destX, destY, { retraso = 0, alAparecer } = {}) {
  const [fondo, color] = COLOR_CARTA[carta.tipo] ?? COLOR_CARTA.consumible;
  const ancho = 74;
  const caja = scene.add.rectangle(0, 0, ancho, 58, fondo).setStrokeStyle(2, 0x15101b);
  const tipo = scene.add.text(0, -22, carta.tipo === 'limpieza' ? 'EQUIPO' : 'CONSUMIBLE', {
    fontFamily: FUENTE, fontSize: '4px', color,
  }).setOrigin(0.5);
  const icono = scene.add.image(0, -5, claveIconoCarta(carta)).setScale(2);
  const nombre = scene.add.text(0, 17, carta.nombre, {
    fontFamily: FUENTE, fontSize: '5px', color, align: 'center', wordWrap: { width: ancho - 8 }, lineSpacing: 2,
  }).setOrigin(0.5);
  const c = scene.add.container(x, y, [caja, tipo, icono, nombre]).setDepth(PROF.cartas).setScale(0, 1).setAlpha(0);

  scene.tweens.chain({
    targets: c,
    tweens: [
      { alpha: 1, scaleX: 1, scaleY: 1, y: y - 10, duration: 280, delay: retraso, ease: 'Back.out', onStart: () => alAparecer?.() },
      { angle: { from: -4, to: 4 }, duration: 120, yoyo: true, repeat: 2 },
      { x: destX, y: destY, scaleX: 0.15, scaleY: 0.15, angle: 0, alpha: 0.4, duration: 420, ease: 'Quad.in' },
    ],
    onComplete: () => {
      chispas(scene, destX, destY, { cantidad: 8, colores: [fondo, 0xffffff], velocidad: [20, 50], gravedad: 0, vida: 350 });
      c.destroy();
    },
  });
  return c;
}
