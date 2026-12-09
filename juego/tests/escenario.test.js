import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizar, validar, leerExcel, crearLibro, libroABytes } from '../src/data/escenario.js';
import escenarioDefault from '../src/data/escenario_default.json';

const copia = () => normalizar(structuredClone(escenarioDefault));
const errores = (datos) => validar(datos).errores;
const avisos = (datos) => validar(datos).avisos;

describe('escenario por defecto', () => {
  it('es válido y no tiene avisos', () => {
    expect(validar(copia())).toEqual({ errores: [], avisos: [] });
  });

  it('el JSON del juego coincide con datos_escenario.xlsx', () => {
    const { datos, errores: e } = leerExcel(readFileSync(new URL('../../datos_escenario.xlsx', import.meta.url)));
    expect(e).toEqual([]);
    expect(datos).toEqual(copia()); // si falla: ejecuta `npm run datos`
  });
});

describe('normalizar', () => {
  it('recorta textos, convierte números (también con coma) y quita filas vacías', () => {
    const d = normalizar({
      Config: [{ clave: ' rondas ', valor: '12' }, { clave: '', valor: '' }],
      Objetos: [{ habitacion_id: 'sala ', nombre: 'Sofá', fs: '4', penalizacion: '', cantidad: '1,0' }],
    });
    expect(d.Config).toEqual([{ clave: 'rondas', valor: 12 }]);
    expect(d.Objetos[0]).toEqual({ habitacion_id: 'sala', nombre: 'Sofá', fs: 4, penalizacion: '', cantidad: 1 });
    expect(d.Habitaciones).toEqual([]);
  });

  it('inicio acepta 1, "sí" o "x"', () => {
    const d = normalizar({ Habitaciones: [{ id: 'a', inicio: 'Sí' }, { id: 'b', inicio: 'x' }, { id: 'c', inicio: 0 }] });
    expect(d.Habitaciones.map((h) => h.inicio)).toEqual([1, 1, 0]);
  });
});

describe('validar: detecta errores', () => {
  it('conexión a una habitación que no existe', () => {
    const d = copia();
    d.Habitaciones[1].conecta = 'recibidor,cocinaa';
    expect(errores(d)).toContain('Habitaciones, fila 3: "sala" conecta con "cocinaa", que no existe.');
  });

  it('habitación inalcanzable desde el inicio', () => {
    const d = copia();
    for (const h of d.Habitaciones) h.conecta = h.conecta.split(',').filter((x) => x !== 'comedor').join(',');
    d.Habitaciones.find((h) => h.id === 'comedor').conecta = '';
    expect(errores(d).join(' ')).toMatch(/no se puede llegar desde "recibidor" a: comedor/);
  });

  it('ids repetidos, con espacios y dos habitaciones en la misma posición', () => {
    const d = copia();
    d.Habitaciones[2].id = 'sala';
    d.Habitaciones[3].id = 'mi baño';
    d.Habitaciones[4].col = 0; d.Habitaciones[4].fila = 1; // misma posición que la Sala
    const e = errores(d).join('\n');
    expect(e).toMatch(/"sala" está repetido/);
    expect(e).toMatch(/"mi baño" no puede tener espacios/);
    expect(e).toMatch(/misma posición del plano/);
  });

  it('más de una habitación de inicio', () => {
    const d = copia();
    d.Habitaciones[1].inicio = 1;
    expect(errores(d).join(' ')).toMatch(/solo una puede tener inicio = 1/);
  });

  it('objetos con habitación inexistente o FS inválidas', () => {
    const d = copia();
    d.Objetos[0].habitacion_id = 'garaje';
    d.Objetos[1].fs = 0;
    d.Objetos[2].fs = 2.5;
    d.Objetos[3].cantidad = 0;
    const e = errores(d).join('\n');
    expect(e).toMatch(/Objetos, fila 2 \(Sofá\): la habitación "garaje" no existe/);
    expect(e).toMatch(/Objetos, fila 3 \(Alfombra\): "fs" debe ser/);
    expect(e).toMatch(/Objetos, fila 4 \(Mesa de centro\): "fs" debe ser/);
    expect(e).toMatch(/Objetos, fila 5 \(Florero\): "cantidad" debe ser/);
  });

  it('efectos desconocidos o en la hoja equivocada', () => {
    const d = copia();
    d.Consumibles[0].efecto = 'volar';
    d.Limpieza[0].efecto = 'turno_extra'; // es de Consumibles
    const e = errores(d).join('\n');
    expect(e).toMatch(/Consumibles, fila 2 \(Ración de comida\): el efecto "volar" no existe/);
    expect(e).toMatch(/Limpieza, fila 2 \(Trapito\): el efecto "turno_extra" no existe/);
  });

  it('dado_extra necesita caras y usos válidos', () => {
    const d = copia();
    const esponja = d.Limpieza.find((c) => c.efecto === 'dado_extra');
    esponja.valor = 1;
    esponja.usos = 0;
    const e = errores(d).join('\n');
    expect(e).toMatch(/con dado_extra, "valor" son las caras/);
    expect(e).toMatch(/"usos" debe ser vacío/);
  });

  it('Config: rondas obligatoria y numérica', () => {
    const d = copia();
    d.Config = d.Config.filter((c) => c.clave !== 'rondas');
    expect(errores(d)).toContain('Config: falta la clave "rondas".');
    d.Config.push({ clave: 'rondas', valor: 'muchas' });
    expect(errores(normalizar(d)).join(' ')).toMatch(/"rondas" debe ser un número/);
  });
});

describe('validar: avisos (no bloquean)', () => {
  it('habitación sin objetos, inicio con objetos y cartas con cantidad 0', () => {
    const d = copia();
    d.Objetos = d.Objetos.filter((o) => o.habitacion_id !== 'bano');
    d.Objetos.push({ habitacion_id: 'recibidor', nombre: 'Felpudo', fs: 1, penalizacion: 0, cantidad: 1 });
    d.Consumibles[0].cantidad = 0;
    expect(errores(d)).toEqual([]);
    const a = avisos(d).join('\n');
    expect(a).toMatch(/"bano" no tiene objetos/);
    expect(a).toMatch(/"recibidor" tiene objetos/);
    expect(a).toMatch(/cantidad 0/);
  });
});

describe('leerExcel', () => {
  it('lee un Excel generado desde los datos (ida y vuelta)', () => {
    const bytes = libroABytes(crearLibro(copia()));
    const r = leerExcel(bytes);
    expect(r.errores).toEqual([]);
    expect(r.datos).toEqual(copia());
  });

  it('al exportar, las celdas vacías quedan sin valor y las columnas tienen ancho', () => {
    const libro = crearLibro(copia());
    const ws = libro.Sheets.Limpieza;
    const celdas = Object.keys(ws).filter((k) => !k.startsWith('!')).map((k) => ws[k]);
    expect(celdas.some((c) => c.v === '')).toBe(false);
    expect(ws['!cols']).toHaveLength(6);
    expect(Object.keys(libro.Sheets)).toEqual(['Config', 'Habitaciones', 'Objetos', 'Consumibles', 'Limpieza']);
  });

  it('avisa si falta una hoja', () => {
    const libro = crearLibro(copia());
    libro.SheetNames = libro.SheetNames.filter((n) => n !== 'Limpieza');
    delete libro.Sheets.Limpieza;
    expect(leerExcel(libroABytes(libro)).errores).toContain('Falta la hoja "Limpieza".');
  });

  it('rechaza archivos que no son Excel', () => {
    expect(leerExcel(new TextEncoder().encode('hola')).errores.length).toBeGreaterThan(0);
  });
});
