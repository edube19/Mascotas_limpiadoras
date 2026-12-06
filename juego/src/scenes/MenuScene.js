import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual, usarEscenario, restaurarPorDefecto } from '../data/almacen.js';
import { leerExcel } from '../data/escenario.js';
import { mostrarPanel, elegirArchivo } from '../ui/panel.js';
import { crearBoton, crearBotonSonido } from '../ui/boton.js';
import { sonar } from '../audio/sonidos.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const cx = ANCHO / 2;
    this.cameras.main.fadeIn(250, 29, 23, 36);
    if (!this.registry.has('mascotas')) this.registry.set('mascotas', Object.keys(MASCOTAS));

    this.add.text(cx, 44, 'MASCOTAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.acento }).setOrigin(0.5);
    this.add.text(cx, 80, 'LIMPIADORAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.texto }).setOrigin(0.5);
    this.add.text(cx, 110, '¡Limpien antes de que vuelvan los dueños!', {
      fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave,
    }).setOrigin(0.5);
    this.add.text(cx, 130, 'Toca una mascota para que juegue o no', {
      fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave,
    }).setOrigin(0.5);

    // Mascotas: se pueden activar / desactivar
    this.tarjetas = Object.entries(MASCOTAS).map(([id, m], i) => {
      const x = cx + (i - 1) * 110;
      const spr = this.add.image(x, 172, m.textura).setScale(4).setInteractive({ useHandCursor: true });
      const tween = this.tweens.add({ targets: spr, y: 164, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.inOut' });
      const nombre = this.add.text(x, 210, m.nombre.toUpperCase(), { fontFamily: FUENTE, fontSize: '10px', color: COLORES.texto }).setOrigin(0.5);
      const hab = this.add.text(x, 224, m.habilidad, {
        fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave, align: 'center', wordWrap: { width: 90 }, lineSpacing: 3,
      }).setOrigin(0.5, 0);
      spr.on('pointerdown', () => this.alternar(id));
      nombre.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.alternar(id));
      return { id, spr, tween, partes: [spr, nombre, hab] };
    });

    this.btnJugar = crearBoton(this, cx, 276, '▶ JUGAR', {
      tam: 14, estilo: 'principal', accion: () => this.scene.start('Game'),
    });
    this.botonCargar = crearBoton(this, cx - 80, 316, 'CARGAR EXCEL', { accion: () => this.cargarExcel() });
    this.botonRestaurar = crearBoton(this, cx + 80, 316, 'USAR POR DEFECTO', {
      accion: () => { restaurarPorDefecto(); this.actualizarFuente(); },
    });

    this.textoFuente = this.add.text(6, ALTO - 6, '', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(0, 1);
    crearBotonSonido(this, ANCHO - 6, 6, { origen: [1, 0] });
    this.add.text(ANCHO - 6, ALTO - 6, 'fase 4', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(1);
    this.actualizarFuente();
    this.pintarMascotas();
  }

  alternar(id) {
    const elegidas = new Set(this.registry.get('mascotas'));
    if (elegidas.has(id)) elegidas.delete(id); else elegidas.add(id);
    sonar(elegidas.has(id) ? 'turno' : 'nope');
    // Se conserva el orden perro → gato → conejo
    this.registry.set('mascotas', Object.keys(MASCOTAS).filter((k) => elegidas.has(k)));
    this.pintarMascotas();
  }

  pintarMascotas() {
    const elegidas = this.registry.get('mascotas');
    for (const t of this.tarjetas) {
      const juega = elegidas.includes(t.id);
      t.partes.forEach((p) => p.setAlpha(juega ? 1 : 0.3));
      t.tween.paused = !juega;
    }
    this.btnJugar.setActivo(elegidas.length > 0);
  }

  actualizarFuente() {
    const { nombre, datos, propio } = escenarioActual();
    const fs = datos.Objetos.reduce((a, o) => a + o.fs * (o.cantidad || 1), 0);
    const rondas = datos.Config.find((c) => c.clave === 'rondas')?.valor;
    this.textoFuente.setText(`Escenario: ${nombre} · ${datos.Habitaciones.length} habitaciones · ${fs} FS · ${rondas} rondas`);
    this.botonRestaurar.setVisible(propio);
    this.botonCargar.setX(propio ? ANCHO / 2 - 80 : ANCHO / 2);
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
