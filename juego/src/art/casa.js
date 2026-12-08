// Arte de la casa: pisos y papel tapiz por tipo de habitación, íconos de muebles y manchas.
// Como el escenario se edita en el Excel, el tipo se reconoce por palabras del id o el nombre;
// si no se reconoce se usa un piso de madera y un ícono genérico (caja).
import { crearTexturaPixel, pintarTextura, aclarar, normalizarNombre } from './pixel.js';

// ───────────── pisos y paredes ─────────────

/** Estilo de cada tipo de habitación: colores del piso y del papel tapiz. */
const ESTILOS = {
  madera: { piso: ['#c8935a', '#b07a45', '#8a5a32'], pared: ['#4f8a7a', '#3f7266', '#e8d8b0'] }, // sala
  azulejo: { piso: ['#e6eef2', '#c4d6e0', '#8aa4b4'], pared: ['#6aa8c8', '#5590b0', '#ffffff'] }, // baño
  cocina: { piso: ['#f0e0c0', '#d8a890', '#a07a62'], pared: ['#e8c860', '#d0b048', '#ffffff'] },
  alfombrado: { piso: ['#a890c8', '#9480b4', '#6f5a94'], pared: ['#d88aa8', '#c07090', '#fff0f4'] }, // dormitorio
  parquet: { piso: ['#b8804a', '#9a6838', '#6e4a28'], pared: ['#a04a4a', '#883a3a', '#f0d8b0'] }, // comedor
  piedra: { piso: ['#c8beb0', '#b0a696', '#857c70'], pared: ['#b89a70', '#a0845c', '#f0e4cc'] }, // recibidor
};

const PALABRAS_PISO = [
  ['bano', 'azulejo'], ['bao', 'azulejo'], ['aseo', 'azulejo'],
  ['cocina', 'cocina'], ['lavander', 'cocina'],
  ['dormitorio', 'alfombrado'], ['cuarto', 'alfombrado'], ['habitacion', 'alfombrado'], ['recamara', 'alfombrado'],
  ['comedor', 'parquet'], ['estudio', 'parquet'],
  ['recibidor', 'piedra'], ['entrada', 'piedra'], ['hall', 'piedra'], ['pasillo', 'piedra'], ['garaje', 'piedra'],
];

/** Tipo de piso de una habitación según su id o nombre. */
export function tipoHabitacion(hab) {
  const texto = normalizarNombre(`${hab.id} ${hab.nombre}`);
  return PALABRAS_PISO.find(([p]) => texto.includes(p))?.[1] ?? 'madera';
}

// Manchitas de suciedad del piso (posiciones fijas dentro del tile de 16×16)
const MOTAS = [[3, 2], [11, 5], [6, 11], [13, 13], [1, 8]];
const BRILLOS = [[4, 3], [12, 10]];

function dibujarPiso(tipo, [a, b, linea], px, rect) {
  switch (tipo) {
    case 'azulejo':
    case 'cocina':
      // Baldosas de 8×8 (ajedrez en la cocina)
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          rect(tx * 8, ty * 8, 8, 8, tipo === 'cocina' && (tx + ty) % 2 ? b : a);
          rect(tx * 8, ty * 8, 8, 1, linea);
          rect(tx * 8, ty * 8, 1, 8, linea);
          if (tipo === 'azulejo') px(tx * 8 + 2, ty * 8 + 2, b);
        }
      }
      break;
    case 'alfombrado':
      rect(0, 0, 16, 16, a);
      for (let y = 0; y < 16; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 16; x += 4) px(x, y, b);
      px(7, 9, linea); px(15, 3, linea);
      break;
    case 'parquet':
      // Bloques de 8×8 con vetas alternadas
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          const horizontal = (tx + ty) % 2 === 0;
          rect(tx * 8, ty * 8, 8, 8, horizontal ? a : b);
          for (let i = 0; i < 8; i += 3) {
            if (horizontal) rect(tx * 8, ty * 8 + i, 8, 1, linea);
            else rect(tx * 8 + i, ty * 8, 1, 8, linea);
          }
        }
      }
      break;
    case 'piedra':
      rect(0, 0, 16, 16, a);
      rect(0, 0, 16, 1, linea); rect(0, 8, 16, 1, linea);
      rect(0, 0, 1, 8, linea); rect(8, 8, 1, 8, linea);
      px(4, 4, b); px(12, 3, b); px(3, 12, b); px(13, 13, b);
      break;
    default: // madera: tablas de 4 px con uniones alternadas
      for (let i = 0; i < 4; i++) {
        rect(0, i * 4, 16, 4, i % 2 ? b : a);
        rect(0, i * 4 + 3, 16, 1, linea);
        rect(i % 2 ? 4 : 11, i * 4, 1, 3, linea);
        px(i % 2 ? 9 : 2, i * 4 + 1, aclarar(a, 0.15));
      }
  }
}

function dibujarPared(tipo, [a, b, detalle], px, rect) {
  // 8×16: papel tapiz (12 px) + moldura (2 px) + zócalo (2 px)
  rect(0, 0, 8, 12, a);
  switch (tipo) {
    case 'azulejo':
    case 'cocina':
      rect(0, 5, 8, 1, b); rect(0, 11, 8, 1, b); rect(3, 0, 1, 5, b); rect(7, 6, 1, 5, b);
      px(1, 2, detalle);
      break;
    case 'alfombrado':
      px(1, 2, detalle); px(5, 6, detalle); px(1, 10, detalle);
      break;
    case 'piedra':
      rect(0, 4, 8, 1, b); rect(0, 9, 8, 1, b);
      break;
    default: // rayas verticales
      rect(0, 0, 2, 12, b);
      px(5, 3, detalle); px(5, 8, detalle);
  }
  rect(0, 12, 8, 2, '#6e4a2c');
  rect(0, 12, 8, 1, '#8a6038');
  rect(0, 14, 8, 2, '#2b1d14');
}

/** Clave de textura del piso de una habitación ('piso_madera' o 'piso_madera_limpio'). */
export const clavePiso = (hab, limpia) => `piso_${tipoHabitacion(hab)}${limpia ? '_limpio' : ''}`;
export const clavePared = (hab) => `pared_${tipoHabitacion(hab)}`;

function crearPisos(scene) {
  for (const [tipo, { piso, pared }] of Object.entries(ESTILOS)) {
    // Sucio: colores apagados y motas de polvo
    const sucio = piso.map((c) => aclarar(c, -0.12));
    pintarTextura(scene, `piso_${tipo}`, 16, 16, (px, rect) => {
      dibujarPiso(tipo, sucio, px, rect);
      for (const [x, y] of MOTAS) px(x, y, aclarar(sucio[2], -0.3));
    });
    // Limpio: colores brillantes y destellos
    const limpio = piso.map((c) => aclarar(c, 0.18));
    pintarTextura(scene, `piso_${tipo}_limpio`, 16, 16, (px, rect) => {
      dibujarPiso(tipo, limpio, px, rect);
      for (const [x, y] of BRILLOS) { px(x, y, '#ffffff'); px(x - 1, y, '#ffffffaa'); px(x + 1, y, '#ffffffaa'); px(x, y - 1, '#ffffffaa'); px(x, y + 1, '#ffffffaa'); }
    });
    pintarTextura(scene, `pared_${tipo}`, 8, 16, (px, rect) => dibujarPared(tipo, pared, px, rect));
  }
  // Umbral de las puertas (tablas de madera)
  pintarTextura(scene, 'umbral', 8, 8, (px, rect) => {
    rect(0, 0, 8, 8, '#8a5a32');
    rect(0, 3, 8, 1, '#5a3a1e'); rect(0, 7, 8, 1, '#5a3a1e');
    px(2, 1, '#a87444'); px(6, 5, '#a87444');
  });
}

// ───────────── íconos de muebles (10×10) ─────────────

export const PALETA_ICONOS = {
  k: '#2b1d14', w: '#fff6e6', g: '#a8a8b8', G: '#5d5d6b', b: '#9a6234', B: '#5a3a1e', l: '#e0aa6c',
  r: '#d0524a', p: '#f08aa0', a: '#7fc8f0', A: '#3c6e9e', y: '#ffcc4d', v: '#6fbf6f', V: '#3c8d3c',
  m: '#9a7cc4', c: '#c8eef6',
};

export const ICONOS_OBJETOS = {
  sofa: ['..........', '..........', '.kkkkkkkk.', '.kmmmmmmk.', 'kkmmmmmmkk', 'kmkkkkkkmk', 'kmmmmmmmmk', 'kkkkkkkkkk', '.kB....Bk.', '..........'],
  alfombra: ['..........', '..........', 'kkkkkkkkkk', 'krrrrrrrrk', 'kryyrryyrk', 'krrryyrrrk', 'kryyrryyrk', 'krrrrrrrrk', 'kkkkkkkkkk', '..........'],
  mesa: ['..........', '..........', '..........', 'kkkkkkkkkk', 'kllllllllk', 'kkkkkkkkkk', '.kbk..kbk.', '.kbk..kbk.', '.kbk..kbk.', '.kkk..kkk.'],
  mesita: ['..........', '..........', '..........', '..........', '..........', 'kkkkkkkkkk', 'kllllllllk', 'kkkkkkkkkk', '.kb....bk.', '.kk....kk.'],
  florero: ['.r..y..p..', 'rrr.y.ppp.', '.r.vyv.p..', '..v.v.v...', '...vvv....', '..kkkkk...', '.kaaaaak..', '.kaAaaak..', '.kaaaaak..', '..kkkkk...'],
  silla: ['..kk......', '..kbk.....', '..kbk.....', '..kbk.....', '..kbk.....', '..kbkkkkk.', '..klllllk.', '..kkkkkkk.', '..kb...bk.', '..kk...kk.'],
  vasos: ['..........', 'kkkk..kkkk', 'kwck..kwck', 'kcck..kcck', 'kaak..kaak', 'kaak..kaak', '.kk....kk.', '.kk....kk.', 'kkkk..kkkk', '..........'],
  piso: ['.......kk.', '......kbk.', '.....kbk..', '....kbk...', '...kbk....', '.kkkkk....', 'kgggggk...', 'kgkgkgk...', '..........', '..........'],
  lavamanos: ['...kkk....', '...kgkkk..', '...kgggk..', 'kkkkkkkkkk', 'kwwwwwwwwk', 'kwaaaaaawk', '.kwwwwwwk.', '..kkkkkk..', '...kwwk...', '...kkkk...'],
  espejo: ['..kkkkkk..', '.kyyyyyyk.', '.kycccwyk.', '.kyccwcyk.', '.kycwccyk.', '.kywcccyk.', '.kyccccyk.', '.kyyyyyyk.', '..kkkkkk..', '..........'],
  tina: ['kk........', 'kgk.......', 'kgk.......', 'kkkkkkkkkk', 'kwaaaaaawk', 'kwwwwwwwwk', 'kwwwwwwwwk', '.kwwwwwwk.', '..kkkkkk..', '..kg..gk..'],
  toalla: ['kkkkkkkkkk', '..kppppk..', '..kppppk..', '..kwwwwk..', '..kppppk..', '..kppppk..', '..kwwwwk..', '..kppppk..', '..kkkkkk..', '..........'],
  cama: ['..........', 'kk........', 'kbk.......', 'kbkkkkkkkk', 'kbwwkaaaak', 'kbkkaaaaak', 'kbbbbbbbbk', 'kkkkkkkkkk', 'kk......kk', '..........'],
  lampara: ['...kkkk...', '..kyyyyk..', '.kyyyyyyk.', 'kyyyyyyyyk', 'kkkkkkkkkk', '....kk....', '....kk....', '....kk....', '...kkkk...', '..kkkkkk..'],
  ropero: ['kkkkkkkkkk', 'kbbbkkbbbk', 'kbbbkkbbbk', 'kbbykkybbk', 'kbbbkkbbbk', 'kbbbkkbbbk', 'kbbbkkbbbk', 'kbbbkkbbbk', 'kkkkkkkkkk', '.k......k.'],
  vajilla: ['..........', '..........', '.kkkkkkkk.', 'kwwwaawwwk', '.kkkkkkkk.', 'kwwwaawwwk', '.kkkkkkkk.', 'kwwwaawwwk', '.kkkkkkkk.', '..........'],
  ventanal: ['kkkkkkkkkk', 'kwcckkwcck', 'kcwckkcwck', 'kccwkkccwk', 'kkkkkkkkkk', 'kccckkccck', 'kcwckkcwck', 'kccckkccck', 'kkkkkkkkkk', 'bbbbbbbbbb'],
  caja: ['..........', '..........', 'kkkkkkkkkk', 'kllllblllk', 'kkkkkbkkkk', 'kllllblllk', 'kllllblllk', 'kllllblllk', 'kkkkkkkkkk', '..........'],
};

// Palabras para reconocer el mueble por su nombre (la primera que coincide gana)
const PALABRAS_OBJETO = [
  ['mesa de centro', 'mesita'], ['mesita', 'mesita'], ['velador', 'mesita'], ['mesa', 'mesa'], ['escritorio', 'mesa'],
  ['sofa', 'sofa'], ['sillon', 'sofa'], ['alfombra', 'alfombra'], ['tapete', 'alfombra'],
  ['florero', 'florero'], ['planta', 'florero'], ['maceta', 'florero'], ['silla', 'silla'], ['banco', 'silla'],
  ['vaso', 'vasos'], ['copa', 'vasos'], ['taza', 'vasos'], ['piso', 'piso'], ['suelo', 'piso'],
  ['lavamanos', 'lavamanos'], ['lavabo', 'lavamanos'], ['lavaplatos', 'lavamanos'], ['fregadero', 'lavamanos'],
  ['espejo', 'espejo'], ['cuadro', 'espejo'], ['tina', 'tina'], ['banera', 'tina'], ['ducha', 'tina'],
  ['toalla', 'toalla'], ['cortina', 'toalla'], ['cama', 'cama'], ['lampara', 'lampara'], ['luz', 'lampara'],
  ['ropero', 'ropero'], ['armario', 'ropero'], ['closet', 'ropero'], ['refri', 'ropero'], ['estante', 'ropero'],
  ['vajilla', 'vajilla'], ['plato', 'vajilla'], ['ventana', 'ventanal'],
];

/** Clave del ícono de un objeto según su nombre ('icono_sofa', … o 'icono_caja'). */
export function claveIcono(nombre) {
  const n = normalizarNombre(nombre);
  return `icono_${PALABRAS_OBJETO.find(([p]) => n.includes(p))?.[1] ?? 'caja'}`;
}

// ───────────── manchas (fichas de suciedad, 6×6) ─────────────

export const MANCHAS = {
  mancha: { filas: ['.kkkk.', 'kddddk', 'kdlddk', 'kddddk', 'kdddk.', '.kkk..'], paleta: { k: '#3a2414', d: '#7a4b28', l: '#a0683c' } },
  mancha_polvo: { filas: ['..gg..', '.gwgg.', 'gggggg', 'ggGggg', '.gggG.', '..gg..'], paleta: { g: '#9a96a4', w: '#d8d4e0', G: '#6a6676' } },
  mancha_charco: { filas: ['..kk..', '.kcck.', 'kccLck', 'kcccck', '.kcck.', '..kk..'], paleta: { k: '#5a3a1e', c: '#b07a3a', L: '#e0b070' } },
};
const VARIANTES_MANCHA = Object.keys(MANCHAS);

/** Variante de mancha para la ficha `i` de un objeto (siempre la misma para ese objeto). */
export function claveMancha(uid, i) {
  let h = 0;
  for (const c of String(uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return VARIANTES_MANCHA[(h + i) % VARIANTES_MANCHA.length];
}

export function crearTexturasCasa(scene) {
  crearPisos(scene);
  for (const [nombre, filas] of Object.entries(ICONOS_OBJETOS)) crearTexturaPixel(scene, `icono_${nombre}`, filas, PALETA_ICONOS);
  for (const [clave, { filas, paleta }] of Object.entries(MANCHAS)) crearTexturaPixel(scene, clave, filas, paleta);
}
