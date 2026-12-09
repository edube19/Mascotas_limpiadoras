// Resolución base del juego (pixel art). Phaser la escala para llenar la ventana.
export const ANCHO = 640;
export const ALTO = 360;

export const FUENTE = '"Press Start 2P", monospace';

// Paleta común para UI y arte provisional.
export const COLORES = {
  fondo: 0x1d1724,
  pared: 0x3b2f4a,
  paredBorde: 0x15101b,
  piso1: 0xc8a27a,
  piso2: 0xb88f68,
  pisoLimpio1: 0xbfe3c0,
  pisoLimpio2: 0xa8d4aa,
  puerta: 0x6b4a2f,
  texto: '#fff6e6',
  textoSuave: '#c9b8a6',
  acento: '#ffcc4d',
};

export const MASCOTAS = {
  // habilidadCorta: para el menú (2 líneas). habilidad: texto completo (ficha de la mascota).
  perro: { nombre: 'Perro', textura: 'perro', habilidadCorta: '+1d4 a cada tirada', habilidad: 'Suma 1d4 a cada tirada.' },
  gato: {
    nombre: 'Gato', textura: 'gato', habilidadCorta: 'Ignora delicados y relanza la X',
    habilidad: 'Ignora la penalización de los objetos delicados. Cae de pie: si saca X, vuelve a tirar (1 vez por turno).',
  },
  conejo: {
    nombre: 'Conejo', textura: 'conejo', habilidadCorta: '+1 al dado y reparte en 2',
    habilidad: 'Suma +1 a cada tirada y puede repartir los puntos entre 2 objetos de su habitación.',
  },
};
