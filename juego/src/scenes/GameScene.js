import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual } from '../data/almacen.js';
import { construirGrafo, listarConexiones, habitacionInicial } from '../logic/casa.js';

let escenario;

// Fase 0: dibuja el plano de la casa desde los datos y coloca a las mascotas en el inicio.
// La lógica de turnos llega en la fase 1 y la interacción en la fase 3.

const MAPA = { x: 20, y: 34, ancho: 600, alto: 270, separacion: 14 };

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    escenario = escenarioActual().datos;
    const habitaciones = escenario.Habitaciones;
    const grafo = construirGrafo(habitaciones);
    const cols = Math.max(...habitaciones.map((h) => h.col)) + 1;
    const filas = Math.max(...habitaciones.map((h) => h.fila)) + 1;
    const anchoHab = (MAPA.ancho - MAPA.separacion * (cols - 1)) / cols;
    const altoHab = (MAPA.alto - MAPA.separacion * (filas - 1)) / filas;

    this.rects = {};
    for (const h of habitaciones) {
      const x = Math.round(MAPA.x + h.col * (anchoHab + MAPA.separacion));
      const y = Math.round(MAPA.y + h.fila * (altoHab + MAPA.separacion));
      this.rects[h.id] = new Phaser.Geom.Rectangle(x, y, Math.round(anchoHab), Math.round(altoHab));
    }

    // Puertas entre habitaciones conectadas
    for (const [a, b] of listarConexiones(grafo)) this.dibujarPuerta(this.rects[a], this.rects[b]);

    for (const h of habitaciones) this.dibujarHabitacion(h, this.rects[h.id]);

    // Mascotas en la habitación inicial
    const inicio = this.rects[habitacionInicial(habitaciones).id];
    Object.values(MASCOTAS).forEach((m, i) => {
      const spr = this.add.image(inicio.centerX + (i - 1) * 40, inicio.centerY + 20, m.textura).setScale(2);
      this.tweens.add({ targets: spr, y: spr.y - 3, duration: 300, yoyo: true, repeat: -1, delay: i * 120 });
    });

    // Barra superior
    this.add.text(20, 12, `RONDA 1/${this.config('rondas')}`, { fontFamily: FUENTE, fontSize: '10px', color: COLORES.acento });
    const total = escenario.Objetos.reduce((a, o) => a + o.fs * (o.cantidad || 1), 0);
    this.add.text(ANCHO - 20, 12, `SUCIEDAD ${total} FS`, { fontFamily: FUENTE, fontSize: '10px', color: COLORES.texto }).setOrigin(1, 0);

    this.add.text(ANCHO / 2, ALTO - 26, 'Fase 0: plano generado desde los datos. Turnos y movimiento en las fases 1 y 3.', {
      fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave,
    }).setOrigin(0.5);
    const volver = this.add.text(20, ALTO - 14, '← MENÚ', { fontFamily: FUENTE, fontSize: '8px', color: COLORES.texto })
      .setInteractive({ useHandCursor: true });
    volver.on('pointerdown', () => this.scene.start('Menu'));
  }

  config(clave) {
    return escenario.Config.find((c) => c.clave === clave)?.valor;
  }

  dibujarHabitacion(h, r) {
    const g = this.add.graphics();
    const objetos = escenario.Objetos.filter((o) => o.habitacion_id === h.id);
    // Piso a cuadros de 10px
    const t = 10;
    for (let y = r.y; y < r.bottom; y += t) {
      for (let x = r.x; x < r.right; x += t) {
        const par = ((x - r.x) / t + (y - r.y) / t) % 2 === 0;
        g.fillStyle(par ? COLORES.piso1 : COLORES.piso2);
        g.fillRect(x, y, Math.min(t, r.right - x), Math.min(t, r.bottom - y));
      }
    }
    // Paredes
    g.lineStyle(4, COLORES.pared).strokeRectShape(r);
    g.lineStyle(1, COLORES.paredBorde).strokeRect(r.x - 2, r.y - 2, r.width + 4, r.height + 4);

    this.add.text(r.x + 8, r.y + 8, h.nombre.toUpperCase(), { fontFamily: FUENTE, fontSize: '8px', color: '#2b1d14' });

    if (!objetos.length) {
      this.add.text(r.x + 8, r.y + 22, 'INICIO', { fontFamily: FUENTE, fontSize: '6px', color: '#5a4030' });
      return;
    }
    // Lista de objetos con sus manchas (provisional)
    let y = r.y + 24;
    for (const o of objetos) {
      for (let c = 0; c < (o.cantidad || 1); c++) {
        const nombre = (o.cantidad > 1 ? `${o.nombre} ${c + 1}` : o.nombre) + (o.penalizacion ? ` -${o.penalizacion}` : '');
        this.add.text(r.x + 8, y, nombre, { fontFamily: FUENTE, fontSize: '6px', color: o.penalizacion ? '#a02a2a' : '#3a2a1e' });
        for (let i = 0; i < o.fs; i++) this.add.image(r.right - 10 - i * 8, y + 3, 'mancha');
        y += 15;
      }
    }
  }

  dibujarPuerta(a, b) {
    const g = this.add.graphics().fillStyle(COLORES.puerta);
    if (a.y === b.y) { // misma fila → puerta horizontal
      const [izq, der] = a.x < b.x ? [a, b] : [b, a];
      g.fillRect(izq.right - 4, a.centerY - 12, der.x - izq.right + 8, 24);
    } else { // misma columna → puerta vertical
      const [arr, abj] = a.y < b.y ? [a, b] : [b, a];
      g.fillRect(a.centerX - 14, arr.bottom - 4, 28, abj.y - arr.bottom + 8);
    }
  }
}
