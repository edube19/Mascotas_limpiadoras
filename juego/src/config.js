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
  perro: { nombre: 'Perro', textura: 'perro', habilidad: '+1d4 a su tirada' },
  gato: { nombre: 'Gato', textura: 'gato', habilidad: 'Ignora penalidades' },
  conejo: { nombre: 'Conejo', textura: 'conejo', habilidad: 'Reparte en 2 objetos' },
};
