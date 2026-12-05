import { describe, it, expect } from 'vitest';
import { tirarDadoMascota, tirarDado, CARA_X } from '../src/logic/dado.js';
import { construirGrafo, listarConexiones, habitacionInicial, parsearConexiones } from '../src/logic/casa.js';
import escenario from '../src/data/escenario_default.json';

describe('dado de mascota', () => {
  it('las 6 caras salen como 1..5 y X', () => {
    const caras = [0, 1, 2, 3, 4, 5].map((i) => tirarDadoMascota(() => i / 6));
    expect(caras).toEqual([1, 2, 3, 4, 5, CARA_X]);
  });
  it('d4 va de 1 a 4', () => {
    expect(tirarDado(4, () => 0)).toBe(1);
    expect(tirarDado(4, () => 0.999)).toBe(4);
  });
});

describe('plano de la casa (escenario por defecto)', () => {
  const grafo = construirGrafo(escenario.Habitaciones);

  it('empieza en el Recibidor, que no tiene objetos', () => {
    const inicio = habitacionInicial(escenario.Habitaciones);
    expect(inicio.id).toBe('recibidor');
    expect(escenario.Objetos.some((o) => o.habitacion_id === 'recibidor')).toBe(false);
  });

  it('las conexiones son de ida y vuelta', () => {
    for (const [a, vecinos] of grafo) for (const b of vecinos) expect(grafo.get(b).has(a)).toBe(true);
  });

  it('tiene las 7 puertas del plano', () => {
    expect(listarConexiones(grafo)).toHaveLength(7);
    expect([...grafo.get('recibidor')].sort()).toEqual(['bano', 'comedor', 'sala']);
  });

  it('parsea conexiones con espacios y vacíos', () => {
    expect(parsearConexiones(' sala , comedor,,')).toEqual(['sala', 'comedor']);
    expect(parsearConexiones(undefined)).toEqual([]);
  });
});
