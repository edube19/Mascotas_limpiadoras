import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual, usarEscenario, restaurarPorDefecto } from '../data/almacen.js';
import { leerExcel } from '../data/escenario.js';
import { mostrarPanel, elegirArchivo } from '../ui/panel.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const cx = ANCHO / 2;
    this.add.text(cx, 48, 'MASCOTAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.acento }).setOrigin(0.5);
    this.add.text(cx, 84, 'LIMPIADORAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.texto }).setOrigin(0.5);
    this.add.text(cx, 116, '¡Limpien antes de que vuelvan los dueños!', {
      fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave,
    }).setOrigin(0.5);

    // Las tres mascotas saltando
    Object.values(MASCOTAS).forEach((m, i) => {
      const x = cx + (i - 1) * 110;
      const spr = this.add.image(x, 174, m.textura).setScale(4);
      this.tweens.add({ targets: spr, y: 166, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.inOut' });
      this.add.text(x, 214, m.nombre.toUpperCase(), { fontFamily: FUENTE, fontSize: '10px', color: COLORES.texto }).setOrigin(0.5);
      this.add.text(x, 228, m.habilidad, {
        fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave, align: 'center', wordWrap: { width: 90 }, lineSpacing: 3,
      }).setOrigin(0.5, 0);
    });

    this.boton(cx, 278, '▶ JUGAR', 14, () => this.scene.start('Game'), true);
    this.boton(cx - 80, 318, 'CARGAR EXCEL', 8, () => this.cargarExcel());
    this.botonRestaurar = this.boton(cx + 80, 318, 'USAR POR DEFECTO', 8, () => {
      restaurarPorDefecto();
      this.actualizarFuente();
    });

    this.textoFuente = this.add.text(6, ALTO - 6, '', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(0, 1);
    this.add.text(ANCHO - 6, ALTO - 6, 'fase 2', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(1);
    this.actualizarFuente();
  }

  boton(x, y, texto, tamano, accion, principal = false) {
    const [fondo, fondoHover, color] = principal ? ['#ffcc4d', '#ffe08a', '#1d1724'] : ['#4a3d5c', '#5d4d73', COLORES.texto];
    const b = this.add.text(x, y, texto, {
      fontFamily: FUENTE, fontSize: `${tamano}px`, color, backgroundColor: fondo, padding: { x: 10, y: 7 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    b.on('pointerover', () => b.setBackgroundColor(fondoHover));
    b.on('pointerout', () => b.setBackgroundColor(fondo));
    b.on('pointerdown', accion);
    return b;
  }

  actualizarFuente() {
    const { nombre, datos, propio } = escenarioActual();
    const fs = datos.Objetos.reduce((a, o) => a + o.fs * (o.cantidad || 1), 0);
    this.textoFuente.setText(`Escenario: ${nombre} · ${datos.Habitaciones.length} habitaciones · ${fs} FS`);
    this.botonRestaurar.setVisible(propio);
  }

  async cargarExcel() {
    const archivo = await elegirArchivo('.xlsx,.xls');
    if (!archivo) return;
    const { datos, errores, avisos } = leerExcel(archivo.contenido);
    if (errores.length) {
      mostrarPanel({
        titulo: 'No se pudo usar el Excel',
        texto: `“${archivo.nombre}” tiene problemas. Corrígelos y vuelve a cargarlo; mientras tanto se sigue usando el escenario actual.`,
        errores,
        avisos,
      });
      return;
    }
    usarEscenario(archivo.nombre, datos);
    this.actualizarFuente();
    mostrarPanel({
      titulo: 'Excel cargado',
      texto: `Se usará “${archivo.nombre}” en las próximas partidas (queda guardado en este navegador).`,
      avisos,
    });
  }
}
