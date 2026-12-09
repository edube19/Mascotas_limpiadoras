import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual, usarEscenario, restaurarPorDefecto } from '../data/almacen.js';
import { leerExcel } from '../data/escenario.js';
import { mostrarPanel, elegirArchivo } from '../ui/panel.js';
import { abrirEditor } from '../ui/editor.js';
import { crearBoton, crearBotonSonido } from '../ui/boton.js';
import { sonar } from '../audio/sonidos.js';
import { marco } from '../art/index.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const cx = ANCHO / 2;
    this.cameras.main.fadeIn(250, 29, 23, 36);

    // Fondo: piso de madera oscurecido y una alfombra bajo las mascotas
    this.add.tileSprite(0, 0, ANCHO, ALTO, 'piso_madera_limpio').setOrigin(0).setTint(0x4a3a50);
    this.add.tileSprite(0, 0, ANCHO, 18, 'pared_madera').setOrigin(0).setTint(0x8a8a9a);
    marco(this.add.graphics(), cx - 170, 140, 340, 118, { relleno: 0x3d2a3a, borde: 0x15101b, luz: 0x5d3d55, sombra: 0x2a1c28 });
    const g = this.add.graphics();
    g.lineStyle(1, 0xc8a050, 0.6).strokeRect(cx - 164, 146, 328, 106);
    if (!this.registry.has('mascotas')) this.registry.set('mascotas', Object.keys(MASCOTAS));

    const titulo = (y, texto, color) => {
      this.add.text(cx + 3, y + 3, texto, { fontFamily: FUENTE, fontSize: '28px', color: '#15101b' }).setOrigin(0.5);
      return this.add.text(cx, y, texto, { fontFamily: FUENTE, fontSize: '28px', color, stroke: '#2b1d14', strokeThickness: 4 }).setOrigin(0.5);
    };
    titulo(44, 'MASCOTAS', COLORES.acento);
    titulo(80, 'LIMPIADORAS', COLORES.texto);
    this.add.text(cx, 110, '¡Limpien antes de que vuelvan los dueños!', {
      fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave,
    }).setOrigin(0.5);
    this.add.text(cx, 130, 'Toca una mascota para que juegue o no', {
      fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave,
    }).setOrigin(0.5);

    // Mascotas: se pueden activar / desactivar
    this.tarjetas = Object.entries(MASCOTAS).map(([id, m], i) => {
      const x = cx + (i - 1) * 110;
      const spr = this.add.sprite(x, 186, m.textura).setScale(4).play(`${id}_quieto`).setInteractive({ useHandCursor: true });
      const tween = this.tweens.add({ targets: spr, y: 180, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.inOut' });
      const nombre = this.add.text(x, 226, m.nombre.toUpperCase(), { fontFamily: FUENTE, fontSize: '10px', color: COLORES.texto }).setOrigin(0.5);
      const hab = this.add.text(x, 238, m.habilidadCorta, {
        fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave, align: 'center', wordWrap: { width: 104 }, lineSpacing: 3,
      }).setOrigin(0.5, 0);
      spr.on('pointerdown', () => this.alternar(id));
      nombre.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.alternar(id));
      return { id, spr, tween, partes: [spr, nombre, hab] };
    });

    this.btnJugar = crearBoton(this, cx, 276, '▶ JUGAR', {
      tam: 14, estilo: 'principal', accion: () => this.scene.start('Game'),
    });
    this.botonEditar = crearBoton(this, cx, 316, 'EDITAR ESCENARIO', {
      accion: () => abrirEditor({ texturas: this.textures, alCerrar: () => this.actualizarFuente() }),
    });
    this.botonCargar = crearBoton(this, cx, 316, 'CARGAR EXCEL', { accion: () => this.cargarExcel() });
    this.botonRestaurar = crearBoton(this, cx + 80, 316, 'USAR POR DEFECTO', {
      accion: () => { restaurarPorDefecto(); this.actualizarFuente(); },
    });

    this.textoFuente = this.add.text(6, ALTO - 6, '', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(0, 1);
    crearBotonSonido(this, ANCHO - 6, 6, { origen: [1, 0] });
    this.add.text(ANCHO - 6, ALTO - 6, 'fase 6', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(1);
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
      if (juega) t.spr.play(`${t.id}_quieto`, true); else t.spr.stop();
    }
    this.btnJugar.setActivo(elegidas.length > 0);
  }

  actualizarFuente() {
    const { nombre, datos, propio } = escenarioActual();
    const fs = datos.Objetos.reduce((a, o) => a + o.fs * (o.cantidad || 1), 0);
    const rondas = datos.Config.find((c) => c.clave === 'rondas')?.valor;
    this.textoFuente.setText(`Escenario: ${nombre} · ${datos.Habitaciones.length} habitaciones · ${fs} FS · ${rondas} rondas`);
    this.botonRestaurar.setVisible(propio);
    // Botones de escenario centrados en una fila: EDITAR · CARGAR · (POR DEFECTO)
    const botones = [this.botonEditar, this.botonCargar, ...(propio ? [this.botonRestaurar] : [])];
    const sep = 10;
    const total = botones.reduce((a, b) => a + b.width, 0) + sep * (botones.length - 1);
    let x = ANCHO / 2 - total / 2;
    for (const b of botones) { b.setX(x + b.width / 2); x += b.width + sep; }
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
