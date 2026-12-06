import { FUENTE, COLORES } from '../config.js';
import { sonar, sonidoActivo, alternarSonido } from '../audio/sonidos.js';

const ESTILOS = {
  principal: ['#ffcc4d', '#ffe08a', '#1d1724'],
  normal: ['#4a3d5c', '#5d4d73', COLORES.texto],
  inactivo: ['#2f2738', '#2f2738', '#6f6280'],
  peligro: ['#c2483d', '#d8625a', '#fff6e6'],
};

/**
 * Botón pixel. Aunque esté inactivo se puede pulsar: en ese caso llama a `alPulsarInactivo`
 * (útil para explicar por qué no se puede hacer algo).
 */
export function crearBoton(scene, x, y, texto, { tam = 8, ancho, estilo = 'normal', accion, alPulsarInactivo, origen = [0.5, 0.5] } = {}) {
  const b = scene.add.text(x, y, texto, {
    fontFamily: FUENTE, fontSize: `${tam}px`, padding: { x: 8, y: 6 }, align: 'center',
  }).setOrigin(...origen).setInteractive({ useHandCursor: true });
  if (ancho) b.setFixedSize(ancho, 0);
  let activo = true;
  const pintar = (hover = false) => {
    const [fondo, fondoHover, color] = ESTILOS[activo ? estilo : 'inactivo'];
    b.setBackgroundColor(hover ? fondoHover : fondo).setColor(color);
  };
  b.on('pointerover', () => pintar(true));
  b.on('pointerout', () => pintar(false));
  b.on('pointerdown', () => {
    sonar(activo ? 'click' : 'nope');
    if (activo) accion?.(); else alPulsarInactivo?.();
  });
  b.setActivo = (v) => { activo = v; pintar(); return b; };
  pintar();
  return b;
}

/** Botón para activar o silenciar el sonido (se recuerda en el navegador). */
export function crearBotonSonido(scene, x, y, opciones = {}) {
  const texto = () => (sonidoActivo() ? 'SON: SÍ' : 'SON: NO');
  const b = crearBoton(scene, x, y, texto(), { tam: 6, ...opciones, accion: () => { alternarSonido(); b.setText(texto()); } });
  return b;
}
