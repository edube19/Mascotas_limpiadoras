// Sonidos chiptune sintetizados con Web Audio (no hay archivos de audio).
// En la fase 5 se pueden cambiar por archivos .ogg/.mp3 en public/assets/ si se quiere.

const CLAVE = 'mascotas_limpiadoras.sonido';
let ctx = null;
let salida = null;
let ruidoBuffer = null;

let activo = true;
try { activo = localStorage.getItem(CLAVE) !== 'no'; } catch { /* sin localStorage */ }

export const sonidoActivo = () => activo;

export function alternarSonido() {
  activo = !activo;
  try { localStorage.setItem(CLAVE, activo ? 'si' : 'no'); } catch { /* sin localStorage */ }
  if (activo) sonar('click');
  return activo;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    salida = ctx.createGain();
    salida.gain.value = 0.22;
    salida.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Una nota con envolvente corta. `hasta` desliza la frecuencia. */
function nota(t, freq, dur, { tipo = 'square', vol = 0.5, hasta } = {}) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(salida);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Ruido filtrado (dado, frotar, pasos). */
function ruido(t, dur, { vol = 0.4, freq = 1500, hasta, q = 1 } = {}) {
  if (!ruidoBuffer) {
    ruidoBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = ruidoBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = ruidoBuffer;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(freq, t);
  if (hasta) filtro.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filtro).connect(g).connect(salida);
  src.start(t);
  src.stop(t + dur + 0.02);
}

const melodia = (t, notas, dur, opciones) => notas.forEach((f, i) => f && nota(t + i * dur, f, dur * 0.9, opciones));

const SONIDOS = {
  click: (t) => nota(t, 740, 0.04, { vol: 0.25 }),
  nope: (t) => nota(t, 196, 0.12, { vol: 0.3, hasta: 140 }),
  pasos: (t, n = 3, cada = 0.12) => { for (let i = 0; i < n; i++) ruido(t + i * cada, 0.05, { vol: 0.35, freq: 400 + (i % 2) * 120, q: 3 }); },
  dado: (t) => {
    for (let i = 0; i < 9; i++) ruido(t + i * 0.055, 0.035, { vol: 0.5, freq: 1800 + Math.random() * 1500, q: 4 });
  },
  dado_fin: (t) => { ruido(t, 0.06, { vol: 0.6, freq: 900, q: 2 }); nota(t, 523, 0.08, { vol: 0.2 }); },
  x: (t) => { nota(t, 420, 0.45, { tipo: 'sawtooth', vol: 0.3, hasta: 70 }); nota(t + 0.05, 300, 0.4, { vol: 0.15, hasta: 60 }); },
  limpiar: (t) => {
    ruido(t, 0.2, { vol: 0.45, freq: 700, hasta: 4500, q: 2 });
    nota(t + 0.12, 1319, 0.08, { tipo: 'triangle', vol: 0.3 });
    nota(t + 0.19, 1760, 0.1, { tipo: 'triangle', vol: 0.3 });
  },
  delicado: (t) => { nota(t, 1568, 0.06, { tipo: 'triangle', vol: 0.3 }); ruido(t + 0.05, 0.25, { vol: 0.5, freq: 5000, q: 0.7 }); },
  habitacion: (t) => melodia(t, [523, 659, 784, 1047, 0, 1047], 0.08, { vol: 0.3 }),
  recompensa: (t) => { nota(t, 988, 0.1, { tipo: 'triangle', vol: 0.45 }); nota(t + 0.09, 1319, 0.25, { tipo: 'triangle', vol: 0.45 }); },
  turno: (t) => { nota(t, 523, 0.07, { vol: 0.2 }); nota(t + 0.08, 784, 0.1, { vol: 0.2 }); },
  usar: (t) => nota(t, 523, 0.22, { tipo: 'triangle', vol: 0.4, hasta: 1568 }),
  intercambio: (t) => melodia(t, [784, 587, 784], 0.07, { tipo: 'triangle', vol: 0.35 }),
  mover_extra: (t) => nota(t, 392, 0.15, { tipo: 'square', vol: 0.2, hasta: 784 }),
  ronda: (t, urgente = false) => {
    nota(t, 1200, 0.04, { tipo: 'sine', vol: 0.35 });
    nota(t + 0.15, 900, 0.04, { tipo: 'sine', vol: 0.35 });
    if (urgente) { nota(t + 0.3, 1200, 0.04, { tipo: 'sine', vol: 0.35 }); nota(t + 0.45, 900, 0.04, { tipo: 'sine', vol: 0.35 }); }
  },
  victoria: (t) => {
    melodia(t, [523, 523, 523, 659, 0, 587, 659, 784, 0, 1047], 0.11, { vol: 0.3 });
    melodia(t, [262, 0, 0, 330, 0, 294, 0, 392, 0, 523], 0.11, { tipo: 'triangle', vol: 0.4 });
  },
  derrota: (t) => {
    melodia(t, [392, 370, 349, 330], 0.25, { tipo: 'square', vol: 0.22 });
    nota(t + 1.0, 262, 0.6, { tipo: 'triangle', vol: 0.4, hasta: 196 });
  },
};

/** Reproduce un sonido por nombre. Nunca falla: si no hay audio, no suena. */
export function sonar(nombre, ...args) {
  if (!activo || !SONIDOS[nombre]) return;
  try {
    const c = audio();
    if (c) SONIDOS[nombre](c.currentTime + 0.01, ...args);
  } catch { /* el audio es opcional */ }
}
