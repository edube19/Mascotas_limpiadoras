import { describe, it, expect } from 'vitest';
import { Partida, ErrorJuego } from '../src/logic/motor.js';
import { jugarBot, simular } from '../src/logic/bot.js';
import escenario from '../src/data/escenario_default.json';

// ── Ayudas ──────────────────────────────────────────────
// Convierte caras de dado en valores de rng, para que las tiradas sean exactas.
const D6 = (cara) => ((cara === 'X' ? 6 : cara) - 0.5) / 6;
const D4 = (v) => (v - 0.5) / 4;
function dados(p, ...valores) {
  const cola = [...valores];
  p.rng = () => {
    if (!cola.length) throw new Error('El test se quedó sin tiradas preparadas');
    return cola.shift();
  };
}

// Casa mínima:  [inicio] — [a] — [b]
const MINI = {
  Config: [{ clave: 'rondas', valor: 3 }, { clave: 'recompensas_por_habitacion', valor: 1 }, { clave: 'movimiento_por_turno', valor: 1 }],
  Habitaciones: [
    { id: 'inicio', nombre: 'Inicio', orden: 0, col: 0, fila: 0, conecta: 'a', inicio: 1 },
    { id: 'a', nombre: 'A', orden: 1, col: 1, fila: 0, conecta: 'b', inicio: 0 },
    { id: 'b', nombre: 'B', orden: 2, col: 2, fila: 0, conecta: '', inicio: 0 },
  ],
  Objetos: [
    { habitacion_id: 'a', nombre: 'Mesa', fs: 3, penalizacion: 0, cantidad: 1 },
    { habitacion_id: 'a', nombre: 'Vaso', fs: 2, penalizacion: 2, cantidad: 1 },
    { habitacion_id: 'b', nombre: 'Cama', fs: 4, penalizacion: 0, cantidad: 1 },
  ],
  Consumibles: [{ nombre: 'Galleta', efecto: 'bonus', valor: 2, cantidad: 1, descripcion: '' }],
  Limpieza: [],
};
const CARTAS = {
  racion: { tipo: 'consumible', nombre: 'Ración de comida', efecto: 'evitar_x', valor: 0 },
  galleta: { tipo: 'consumible', nombre: 'Galleta', efecto: 'bonus', valor: 2 },
  hueso: { tipo: 'consumible', nombre: 'Hueso de goma', efecto: 'relanzar', valor: 0 },
  siesta: { tipo: 'consumible', nombre: 'Siesta corta', efecto: 'turno_extra', valor: 0 },
  premios: { tipo: 'consumible', nombre: 'Ración de premios', efecto: 'mover_extra', valor: 1 },
  patineta: { tipo: 'limpieza', nombre: 'Patineta', efecto: 'movimiento_extra', valor: 1, usos: null },
  trapito: { tipo: 'limpieza', nombre: 'Trapito', efecto: 'bonus', valor: 1, usos: null },
  guantes: { tipo: 'limpieza', nombre: 'Guantes', efecto: 'ignorar_fragil', valor: 0, usos: null },
  plumero: { tipo: 'limpieza', nombre: 'Plumero', efecto: 'reducir_fragil', valor: 1, usos: null },
  esponja: { tipo: 'limpieza', nombre: 'Esponja', efecto: 'dado_extra', valor: 4, usos: 2 },
};
const dar = (p, id, carta) => {
  const c = { ...CARTAS[carta] };
  (c.tipo === 'consumible' ? p.mascota(id).mochila : p.mascota(id).equipo).push(c);
};
const nueva = (mascotas = ['perro', 'gato', 'conejo'], datos = MINI) => new Partida(datos, { mascotas, rng: () => 0 });
const uid = (p, nombre) => p.habitaciones.flatMap((h) => h.objetos).find((o) => o.nombre === nombre).uid;
const fs = (p, nombre) => p.objeto(uid(p, nombre)).fs;
/** Pone a la mascota activa en una habitación (atajo para tests). */
const ubicar = (p, hab, id = p.mascotaActiva.id) => { p.mascota(id).ubicacion = hab; };

// ── Tests ───────────────────────────────────────────────
describe('inicio de partida', () => {
  it('todas las mascotas empiezan en la habitación inicial, ronda 1, 1 movimiento', () => {
    const p = nueva();
    expect(p.mascotas.map((m) => m.ubicacion)).toEqual(['inicio', 'inicio', 'inicio']);
    expect(p.ronda).toBe(1);
    expect(p.fase).toBe('accion');
    expect(p.movimientosRestantes).toBe(1);
    expect(p.mascotaActiva.id).toBe('perro');
  });

  it('crea copias con cantidad y lee la Config', () => {
    const p = nueva(['perro'], escenario);
    expect(p.maxRondas).toBe(12);
    expect(p.turnosPorRonda).toBe(3);
    expect(p.suciedadInicial).toBe(70);
    expect(p.habitaciones.flatMap((h) => h.objetos).filter((o) => o.nombre.startsWith('Silla'))).toHaveLength(4);
    expect(p.mazo).toHaveLength(17);
  });
});

describe('movimiento', () => {
  it('se mueve 1 casilla a una habitación conectada', () => {
    const p = nueva();
    p.mover('a');
    expect(p.mascotaActiva.ubicacion).toBe('a');
    expect(() => p.mover('b')).toThrow('No te quedan movimientos');
  });

  it('no puede saltar a una habitación no conectada', () => {
    const p = nueva();
    expect(() => p.mover('b')).toThrow(ErrorJuego);
  });

  it('las conexiones son de ida y vuelta', () => {
    const p = nueva();
    ubicar(p, 'b');
    p.mover('a'); // 'b' no lista a 'a', pero 'a' sí lista a 'b'
    expect(p.mascotaActiva.ubicacion).toBe('a');
  });

  it('la Patineta da 1 movimiento más cada turno', () => {
    const p = nueva(['perro']);
    dar(p, 'perro', 'patineta');
    p.terminarTurno(); // siguiente ronda, nuevo turno con patineta
    expect(p.movimientosRestantes).toBe(2);
    p.mover('a');
    p.mover('b');
    expect(p.mascotaActiva.ubicacion).toBe('b');
  });

  it('se puede mover antes o después de limpiar, pero no mientras asigna', () => {
    const p = nueva(['gato']);
    p.mover('a');
    dar(p, 'gato', 'premios');
    p.usarConsumible(0); // +1 movimiento
    dados(p, D6(1));
    p.tirar();
    expect(() => p.mover('b')).toThrow('Solo puedes moverte antes');
    p.asignar(uid(p, 'Mesa'));
    p.mover('b'); // después de limpiar
    expect(p.mascotaActiva.ubicacion).toBe('b');
  });

  it('varias mascotas pueden estar en la misma habitación', () => {
    const p = nueva();
    p.mover('a'); p.terminarTurno();
    p.mover('a'); p.terminarTurno();
    p.mover('a');
    expect(p.mascotas.every((m) => m.ubicacion === 'a')).toBe(true);
  });
});

describe('dado y la X', () => {
  it('no se puede tirar en una habitación sin suciedad', () => {
    const p = nueva();
    expect(() => p.tirar()).toThrow('No hay nada que limpiar');
  });

  it('con X pierde el turno (y los movimientos que le quedaban)', () => {
    const p = nueva();
    ubicar(p, 'a');
    dados(p, D6('X'));
    p.tirar();
    expect(p.fase).toBe('x');
    expect(() => p.terminarTurno()).toThrow('Salió X');
    expect(() => p.mover('b')).toThrow();
    p.aceptarX();
    expect(p.mascotaActiva.id).toBe('gato');
  });

  it('la Ración de comida evita la X y vuelve a tirar', () => {
    const p = nueva(['conejo']);
    ubicar(p, 'a');
    dar(p, 'conejo', 'racion');
    dados(p, D6('X'), D6(4));
    p.tirar();
    expect(() => p.usarConsumible(0)).not.toThrow();
    expect(p.fase).toBe('asignar');
    expect(p.tirada.total).toBe(5); // 4 + 1 del conejo
  });

  it('la Ración de comida no se puede usar sin X', () => {
    const p = nueva(['gato']);
    ubicar(p, 'a');
    dar(p, 'gato', 'racion');
    dados(p, D6(2));
    p.tirar();
    expect(() => p.usarConsumible(0)).toThrow('Solo sirve justo después de sacar X');
  });

  it('el Hueso de goma repite la tirada solo antes de asignar', () => {
    const p = nueva(['conejo']);
    ubicar(p, 'a');
    dar(p, 'conejo', 'hueso');
    dar(p, 'conejo', 'hueso');
    dados(p, D6(1), D6(5));
    p.tirar();
    p.usarConsumible(0);
    expect(p.tirada.total).toBe(6); // 5 + 1 del conejo
    p.asignar(uid(p, 'Mesa'), 2);
    expect(() => p.usarConsumible(0)).toThrow('antes de asignar');
  });
});

describe('habilidades', () => {
  it('el perro suma 1d4', () => {
    const p = nueva(['perro']);
    ubicar(p, 'b');
    dados(p, D6(3), D4(4));
    p.tirar();
    expect(p.tirada.total).toBe(7);
    p.asignar(uid(p, 'Cama'));
    expect(fs(p, 'Cama')).toBe(0); // 7 puntos, 4 FS: sobran y se pierden
  });

  it('el perro sufre la penalización; el gato la ignora', () => {
    const perro = nueva(['perro']);
    ubicar(perro, 'a');
    dados(perro, D6(2), D4(1));
    perro.tirar();
    perro.asignar(uid(perro, 'Vaso')); // 3 - 2 = 1
    expect(fs(perro, 'Vaso')).toBe(1);

    const gato = nueva(['gato']);
    ubicar(gato, 'a');
    dados(gato, D6(2));
    gato.tirar();
    gato.asignar(uid(gato, 'Vaso')); // 2 sin penalización
    expect(fs(gato, 'Vaso')).toBe(0);
  });

  it('el conejo reparte entre 2 objetos de su habitación', () => {
    const p = nueva(['conejo']);
    ubicar(p, 'a');
    dados(p, D6(4)); // 4 + 1 del conejo = 5
    p.tirar();
    expect(p.tirada.total).toBe(5);
    p.asignar(uid(p, 'Mesa'), 2);
    expect(p.fase).toBe('asignar');
    expect(() => p.asignar(uid(p, 'Vaso'), 1)).toThrow('todos los puntos que quedan');
    p.asignar(uid(p, 'Vaso')); // 3 - 2 de penalización = 1
    expect(fs(p, 'Mesa')).toBe(1);
    expect(fs(p, 'Vaso')).toBe(1);
    expect(p.fase).toBe('accion');
    expect(p.yaLimpio).toBe(true);
  });

  it('el gato cae de pie: si saca X vuelve a tirar, solo una vez por turno', () => {
    const p = nueva(['gato']);
    ubicar(p, 'a');
    dados(p, D6('X'), D6(3));
    p.tirar();
    expect(p.fase).toBe('asignar');
    expect(p.tirada.total).toBe(3);
    expect(p.sacarEventos().map((e) => e.tipo)).toContain('relanzar_x');
    // En el turno siguiente vuelve a tener su relanzamiento, pero una segunda X sí cuenta
    p.terminarTurno();
    dados(p, D6('X'), D6('X'));
    p.tirar();
    expect(p.fase).toBe('x');
  });

  it('el conejo suma +1 a su tirada', () => {
    const p = nueva(['conejo']);
    ubicar(p, 'a');
    dados(p, D6(2));
    p.tirar();
    expect(p.tirada.total).toBe(3);
    expect(p.sacarEventos().find((e) => e.tipo === 'tirada').texto).toMatch(/2 \+ 1 \(conejo\) = 3/);
  });

  it('el perro o el gato solo limpian 1 objeto por tirada', () => {
    const p = nueva(['gato']);
    ubicar(p, 'a');
    dados(p, D6(1));
    p.tirar();
    p.asignar(uid(p, 'Mesa'));
    expect(p.fase).toBe('accion');
    expect(() => p.tirar()).toThrow('Ya limpiaste');
  });

  it('solo se limpian objetos de la habitación donde está la mascota', () => {
    const p = nueva(['gato']);
    ubicar(p, 'a');
    dados(p, D6(3));
    p.tirar();
    expect(() => p.asignar(uid(p, 'Cama'))).toThrow('de tu habitación');
  });
});

describe('objetos de limpieza', () => {
  it('Trapito suma 1; Plumero reduce penalización; Guantes la ignoran', () => {
    const p = nueva(['perro']);
    ubicar(p, 'a');
    dar(p, 'perro', 'trapito');
    dar(p, 'perro', 'plumero');
    dados(p, D6(1), D4(1));
    p.tirar();
    expect(p.tirada.total).toBe(3);
    p.asignar(uid(p, 'Vaso')); // 3 - (2-1) = 2
    expect(fs(p, 'Vaso')).toBe(0);

    const q = nueva(['perro']);
    dar(q, 'perro', 'guantes');
    expect(q.penalizacionPara(q.mascota('perro'), q.objeto(uid(q, 'Vaso')))).toBe(0);
  });

  it('la Esponja lanza un d4 extra y se gasta tras sus usos', () => {
    const p = nueva(['gato']);
    ubicar(p, 'b');
    dar(p, 'gato', 'esponja');
    dados(p, D6(1), D4(2));
    p.tirar();
    expect(p.tirada.total).toBe(3);
    expect(p.mascota('gato').equipo[0].usos).toBe(1);
    p.asignar(uid(p, 'Cama'));
    p.terminarTurno();
    dados(p, D6(1), D4(1));
    p.tirar();
    expect(p.mascota('gato').equipo).toHaveLength(0);
  });
});

describe('consumibles', () => {
  it('Galleta suma 2 a la tirada actual', () => {
    const p = nueva(['gato']);
    ubicar(p, 'b');
    dar(p, 'gato', 'galleta');
    expect(() => p.usarConsumible(0)).toThrow('después de tirar');
    dados(p, D6(1));
    p.tirar();
    p.usarConsumible(0);
    p.asignar(uid(p, 'Cama'));
    expect(fs(p, 'Cama')).toBe(1);
  });

  it('Ración de premios: +1 movimiento antes o después de limpiar, no durante', () => {
    const p = nueva(['gato']);
    dar(p, 'gato', 'premios');
    dar(p, 'gato', 'premios');
    p.mover('a');
    p.usarConsumible(0); // antes de limpiar
    expect(p.movimientosRestantes).toBe(1);
    dados(p, D6(1));
    p.tirar();
    expect(() => p.usarConsumible(0)).toThrow('antes de tirar o después de limpiar');
    p.asignar(uid(p, 'Mesa'));
    p.usarConsumible(0); // después de limpiar
    expect(p.movimientosRestantes).toBe(2);
  });

  it('Siesta corta: la misma mascota juega otro turno', () => {
    const p = nueva(['perro', 'gato']);
    dar(p, 'perro', 'siesta');
    p.usarConsumible(0);
    p.terminarTurno();
    expect(p.mascotaActiva.id).toBe('perro');
    expect(p.movimientosRestantes).toBe(1);
    p.terminarTurno();
    expect(p.mascotaActiva.id).toBe('gato');
  });
});

describe('habitación limpia', () => {
  it('da recompensa a quien la termina y +1 movimiento a todas las mascotas ahí', () => {
    const p = nueva(['gato', 'perro', 'conejo']);
    ubicar(p, 'b', 'gato');
    ubicar(p, 'b', 'perro');
    ubicar(p, 'a', 'conejo');
    p.mover('a'); // gato b → a (gasta su movimiento)
    ubicar(p, 'b', 'gato'); // lo devolvemos a b para el test
    p.objeto(uid(p, 'Cama')).fs = 2;
    dados(p, D6(2));
    p.tirar();
    p.asignar(uid(p, 'Cama'));

    expect(p.habitacion('b').limpiada).toBe(true);
    expect(p.mascota('gato').mochila.map((c) => c.nombre)).toEqual(['Galleta']); // recompensa
    expect(p.movimientosRestantes).toBe(1); // movimiento extra de la activa
    expect(p.movimientosFueraDeTurno.get('perro')).toBe(1); // el perro también estaba ahí
    expect(p.movimientosFueraDeTurno.has('conejo')).toBe(false); // el conejo no

    p.moverFueraDeTurno('perro', 'a');
    expect(p.mascota('perro').ubicacion).toBe('a');
    expect(() => p.moverFueraDeTurno('perro', 'b')).toThrow('no tiene movimiento extra');
    p.mover('a');
    expect(p.mascota('gato').ubicacion).toBe('a');
  });

  it('el movimiento extra de las otras mascotas caduca al terminar el turno', () => {
    const p = nueva(['gato', 'perro']);
    ubicar(p, 'b', 'gato');
    ubicar(p, 'b', 'perro');
    p.objeto(uid(p, 'Cama')).fs = 1;
    dados(p, D6(1));
    p.tirar();
    p.asignar(uid(p, 'Cama'));
    p.terminarTurno();
    expect(() => p.moverFueraDeTurno('perro', 'a')).toThrow();
  });
});

describe('intercambio de consumibles', () => {
  it('en la misma habitación se puede regalar', () => {
    const p = nueva(['perro', 'gato']);
    dar(p, 'perro', 'galleta');
    p.intercambiar('gato', 0);
    expect(p.mascota('gato').mochila.map((c) => c.nombre)).toEqual(['Galleta']);
    expect(p.mascota('perro').mochila).toHaveLength(0);
  });

  it('solo una vez por turno', () => {
    const p = nueva(['perro', 'gato']);
    dar(p, 'perro', 'galleta');
    dar(p, 'perro', 'hueso');
    p.intercambiar('gato', 0);
    expect(() => p.intercambiar('gato', 0)).toThrow('Ya intercambiaste');
    p.terminarTurno(); // turno del gato: puede volver a intercambiar
    expect(() => p.intercambiar('perro', 0)).not.toThrow();
  });

  it('en habitaciones distintas solo se intercambia uno por uno', () => {
    const p = nueva(['perro', 'gato']);
    dar(p, 'perro', 'galleta');
    dar(p, 'gato', 'racion');
    p.mover('a');
    expect(() => p.intercambiar('gato', 0)).toThrow('solo pueden intercambiar');
    p.intercambiar('gato', 0, 0);
    expect(p.mascota('perro').mochila.map((c) => c.nombre)).toEqual(['Ración de comida']);
    expect(p.mascota('gato').mochila.map((c) => c.nombre)).toEqual(['Galleta']);
  });

  it('no se puede intercambiar mientras se asignan puntos', () => {
    const p = nueva(['perro', 'gato']);
    ubicar(p, 'b');
    dar(p, 'perro', 'galleta');
    dados(p, D6(1), D4(1));
    p.tirar();
    expect(() => p.intercambiar('gato', 0)).toThrow();
  });
});

describe('fin de partida', () => {
  it('pierden si llegan los dueños', () => {
    const p = nueva(['perro', 'gato']); // 3 rondas × 3 turnos
    for (let i = 0; i < 8; i++) p.terminarTurno();
    expect(p.fase).not.toBe('fin');
    p.terminarTurno();
    expect(p.fase).toBe('fin');
    expect(p.resultado).toBe('derrota');
    expect(() => p.mover('a')).toThrow('terminó');
  });

  it('cada ronda tiene 3 turnos: con 2 mascotas se alternan y con 1 juega las 3 veces', () => {
    const dos = nueva(['perro', 'gato']);
    const orden = [];
    for (let i = 0; i < 6; i++) { orden.push(`${dos.ronda}:${dos.mascotaActiva.id}`); dos.terminarTurno(); }
    expect(orden).toEqual(['1:perro', '1:gato', '1:perro', '2:gato', '2:perro', '2:gato']);
    const una = nueva(['conejo']);
    for (let i = 0; i < 3; i++) { expect(una.ronda).toBe(1); expect(una.turnoEnRonda).toBe(i + 1); una.terminarTurno(); }
    expect(una.ronda).toBe(2);
  });

  it('turnos_por_ronda se puede cambiar en Config', () => {
    const datos = { ...MINI, Config: [...MINI.Config.filter((c) => c.clave !== 'turnos_por_ronda'), { clave: 'turnos_por_ronda', valor: 2 }] };
    const p = nueva(['perro', 'gato', 'conejo'], datos);
    p.terminarTurno(); p.terminarTurno();
    expect(p.ronda).toBe(2);
    expect(p.mascotaActiva.id).toBe('conejo');
  });

  it('ganan al limpiar toda la casa', () => {
    const p = nueva(['gato']);
    ubicar(p, 'b');
    for (const o of p.habitaciones.flatMap((h) => h.objetos)) o.fs = 0;
    p.objeto(uid(p, 'Cama')).fs = 1;
    dados(p, D6(1));
    p.tirar();
    p.asignar(uid(p, 'Cama'));
    expect(p.resultado).toBe('victoria');
  });

  it('emite eventos para la interfaz', () => {
    const p = nueva(['gato']);
    p.mover('a');
    const tipos = p.sacarEventos().map((e) => e.tipo);
    expect(tipos).toEqual(['inicio', 'turno', 'mover']);
    expect(p.sacarEventos()).toEqual([]);
  });
});

describe('simulación con el escenario por defecto', () => {
  it('100 partidas aleatorias terminan sin errores y sin FS negativas', () => {
    const resultados = { victoria: 0, derrota: 0 };
    for (let i = 0; i < 100; i++) {
      const p = new Partida(escenario);
      jugarBot(p);
      expect(p.fase).toBe('fin');
      expect(p.habitaciones.flatMap((h) => h.objetos).every((o) => o.fs >= 0)).toBe(true);
      resultados[p.resultado]++;
    }
    expect(resultados.victoria + resultados.derrota).toBe(100);
    // Dato útil para balancear (se ve con `npm test -- --reporter=verbose`)
    console.log(`Bot simple, 3 mascotas, ${escenario.Config.find((c) => c.clave === 'rondas').valor} rondas → victorias: ${resultados.victoria}/100`);
  });
});

describe('bot de simulación (para el editor)', () => {
  it('simular devuelve porcentaje y promedios coherentes', () => {
    const r = simular(escenario, { partidas: 40 });
    expect(r.partidas).toBe(40);
    expect(r.porcentaje).toBeGreaterThanOrEqual(0);
    expect(r.porcentaje).toBeLessThanOrEqual(100);
    if (r.victorias) expect(r.rondaMedia).toBeLessThanOrEqual(13);
    if (r.victorias < 40) expect(r.limpioMedio).toBeLessThan(100);
  });

  it('con más rondas el bot gana más', () => {
    const conRondas = (n) => ({ ...escenario, Config: escenario.Config.map((c) => (c.clave === 'rondas' ? { ...c, valor: n } : c)) });
    expect(simular(conRondas(30), { partidas: 30 }).porcentaje).toBeGreaterThan(simular(conRondas(6), { partidas: 30 }).porcentaje);
  });
});
