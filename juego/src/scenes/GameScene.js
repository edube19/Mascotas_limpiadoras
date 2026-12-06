import Phaser from 'phaser';
import { ANCHO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual } from '../data/almacen.js';
import { Partida, ErrorJuego } from '../logic/motor.js';
import { listarConexiones } from '../logic/casa.js';
import { crearBoton } from '../ui/boton.js';
import { mostrarPanel } from '../ui/panel.js';
import { abrirIntercambio, mostrarDetalleMascota } from '../ui/intercambio.js';

// Pantalla de juego (fase 3: arte provisional).
// Toda la lógica vive en Partida; esta escena solo dibuja el estado y traduce clics en acciones.

const MAPA = { x: 8, y: 30, ancho: 420, alto: 272, sep: 10 };
const PANEL = { x: 436, y: 30, ancho: 196 };
const ABAJO = { y: 308 };
const T = (tam, color = COLORES.texto, extra = {}) => ({ fontFamily: FUENTE, fontSize: `${tam}px`, color, ...extra });
const COLOR_DADO = { d6: [0xfff6e6, '#1d1724'], d4: [0xf0a050, '#1d1724'], X: [0xc2483d, '#fff6e6'] };

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    const datos = escenarioActual().datos;
    this.p = new Partida(datos, { mascotas: this.registry.get('mascotas') ?? Object.keys(MASCOTAS) });
    this.registro = [];
    this.error = null;
    this.seleccion = null; // id de mascota que está usando su movimiento extra fuera de turno
    this.terminando = false;

    this.calcularPlano();

    // Capas (el orden de creación define qué se dibuja encima)
    this.capaMapa = this.add.container(0, 0);
    this.sprites = {};
    for (const m of this.p.mascotas) {
      const pos = this.posicionMascota(m);
      this.sprites[m.id] = this.add.image(pos.x, pos.y, MASCOTAS[m.id].textura).setScale(1.5);
    }
    this.flecha = this.add.text(0, 0, '▼', T(8, COLORES.acento)).setOrigin(0.5, 1);
    this.capaPanel = this.add.container(0, 0);
    this.capaAbajo = this.add.container(0, 0);
    this.capaToasts = this.add.container(0, 0);

    // Barra superior fija
    this.textoRonda = this.add.text(8, 10, '', T(10, COLORES.acento));
    this.barra = this.add.graphics();
    this.textoBarra = this.add.text(0, 10, '', T(6, COLORES.textoSuave));
    crearBoton(this, ANCHO - 8, 4, 'MENÚ', { tam: 6, origen: [1, 0], accion: () => this.salir() });
    crearBoton(this, ANCHO - 54, 4, 'HISTORIAL', { tam: 6, origen: [1, 0], accion: () => this.verHistorial() });

    this.refrescar();
  }

  update(time) {
    const objetivo = this.sprites[this.seleccion ?? this.p.mascotaActiva.id];
    this.flecha.setVisible(this.p.fase !== 'fin');
    this.flecha.setPosition(objetivo.x, objetivo.y - 13 + Math.sin(time / 150) * 2);
  }

  // ───────────────────────── plano ─────────────────────────

  calcularPlano() {
    const habs = this.p.habitaciones;
    const cols = Math.max(...habs.map((h) => h.col)) + 1;
    const filas = Math.max(...habs.map((h) => h.fila)) + 1;
    const w = Math.floor((MAPA.ancho - MAPA.sep * (cols - 1)) / cols);
    const h = Math.floor((MAPA.alto - MAPA.sep * (filas - 1)) / filas);
    this.rects = {};
    for (const hab of habs) {
      this.rects[hab.id] = new Phaser.Geom.Rectangle(MAPA.x + hab.col * (w + MAPA.sep), MAPA.y + hab.fila * (h + MAPA.sep), w, h);
    }
  }

  posicionMascota(m) {
    const juntas = this.p.mascotas.filter((x) => x.ubicacion === m.ubicacion);
    const i = juntas.indexOf(m);
    const r = this.rects[m.ubicacion];
    return { x: Math.round(r.centerX + (i - (juntas.length - 1) / 2) * 28), y: r.bottom - 16 };
  }

  // ───────────────────────── acciones ─────────────────────────

  /** Ejecuta una acción del motor; si no está permitida muestra el motivo. */
  ejecutar(accion) {
    this.error = null;
    try {
      accion();
    } catch (e) {
      if (!(e instanceof ErrorJuego)) throw e;
      this.error = e.message;
    }
    this.refrescar();
  }

  avisar(motivo) {
    this.error = motivo;
    this.refrescar();
  }

  clicHabitacion(id) {
    if (this.seleccion) {
      const quien = this.seleccion;
      this.seleccion = null;
      this.ejecutar(() => this.p.moverFueraDeTurno(quien, id));
    } else {
      this.ejecutar(() => this.p.mover(id));
    }
  }

  clicObjeto(obj) {
    const p = this.p;
    const m = p.mascotaActiva;
    // El conejo elige cuántos puntos usar en el primer objeto
    if (m.id === 'conejo' && p.tirada.objetivos.length === 0 && p.tirada.restantes > 1) {
      const pen = p.penalizacionPara(m, obj);
      const botones = [];
      for (let n = 1; n <= p.tirada.restantes; n++) {
        const limpia = Math.min(obj.fs, Math.max(0, n - pen));
        botones.push({ texto: `${n} pts → ${limpia} FS`, principal: n === Math.min(p.tirada.restantes, obj.fs + pen), accion: () => this.ejecutar(() => p.asignar(obj.uid, n)) });
      }
      botones.push({ texto: 'Cancelar' });
      mostrarPanel({
        titulo: `¿Cuántos puntos a ${obj.nombre}?`,
        texto: `Tienes ${p.tirada.restantes} puntos. Lo que sobre lo puedes usar en otro objeto de esta habitación.${pen ? ` Este objeto es delicado: -${pen}.` : ''}`,
        botones,
      });
      return;
    }
    this.ejecutar(() => p.asignar(obj.uid));
  }

  intercambiar() {
    const p = this.p;
    if (p.mascotas.length < 2) return this.avisar('Juegas solo: no hay con quién intercambiar.');
    if (p.fase !== 'accion') return this.avisar('Solo puedes intercambiar antes de tirar o después de limpiar.');
    if (p.intercambioUsado) return this.avisar('Ya intercambiaste este turno.');
    if (!p.mascotaActiva.mochila.length) return this.avisar('No tienes consumibles para dar.');
    abrirIntercambio(this.p, (otra, doy, recibo) => this.ejecutar(() => this.p.intercambiar(otra, doy, recibo)));
  }

  salir() {
    mostrarPanel({
      titulo: '¿Salir de la partida?',
      texto: 'Se perderá el progreso de esta partida.',
      botones: [{ texto: 'Seguir jugando', principal: true }, { texto: 'Salir al menú', accion: () => this.scene.start('Menu') }],
    });
  }

  verHistorial() {
    mostrarPanel({ titulo: 'Historial', items: [...this.registro].reverse() });
  }

  // ───────────────────────── dibujo ─────────────────────────

  refrescar() {
    for (const e of this.p.sacarEventos()) {
      this.registro.push(e.texto);
      this.toastPorEvento(e);
    }
    // El movimiento extra de otra mascota caduca al cambiar de turno
    if (this.seleccion && !(this.p.movimientosFueraDeTurno.get(this.seleccion) > 0)) this.seleccion = null;
    this.dibujarBarra();
    this.dibujarMapa();
    this.dibujarPanel();
    this.dibujarAbajo();
    this.colocarMascotas();

    if (this.p.fase === 'fin' && !this.terminando) {
      this.terminando = true;
      this.time.delayedCall(1800, () => this.scene.start('Resultado', {
        resultado: this.p.resultado,
        ronda: this.p.ronda,
        maxRondas: this.p.maxRondas,
        inicial: this.p.suciedadInicial,
        restante: this.p.suciedadTotal,
        mascotas: this.p.mascotas.map((m) => m.id),
      }));
    }
  }

  dibujarBarra() {
    const p = this.p;
    this.textoRonda.setText(`RONDA ${p.ronda}/${p.maxRondas}`);
    const x = 150;
    const w = 180;
    const limpio = (p.suciedadInicial - p.suciedadTotal) / p.suciedadInicial;
    this.barra.clear().fillStyle(0x3b2f4a).fillRect(x, 11, w, 8).fillStyle(0x6fcf7f).fillRect(x, 11, Math.round(w * limpio), 8);
    this.textoBarra.setPosition(x + w + 8, 12).setText(`${Math.round(limpio * 100)}% limpio`);
  }

  destinosResaltados() {
    const p = this.p;
    if (p.fase === 'fin') return [];
    if (this.seleccion) {
      const m = p.mascota(this.seleccion);
      return p.vecinos(m.ubicacion).filter((id) => !p.motivoNoMoverFueraDeTurno(this.seleccion, id));
    }
    return p.vecinos(p.mascotaActiva.ubicacion).filter((id) => !p.motivoNoMover(id));
  }

  dibujarMapa() {
    const p = this.p;
    const c = this.capaMapa;
    this.tweens.killTweensOf(c.list);
    c.removeAll(true);
    const destinos = this.destinosResaltados();
    const activa = p.mascotaActiva;

    // Puertas
    const g = this.add.graphics();
    c.add(g);
    for (const [a, b] of listarConexiones(p.grafo)) {
      const ra = this.rects[a];
      const rb = this.rects[b];
      g.fillStyle(COLORES.puerta);
      if (ra.y === rb.y) {
        const [izq, der] = ra.x < rb.x ? [ra, rb] : [rb, ra];
        g.fillRect(izq.right - 3, ra.centerY - 10, der.x - izq.right + 6, 20);
      } else {
        const [arr, abj] = ra.y < rb.y ? [ra, rb] : [rb, ra];
        g.fillRect(ra.centerX - 12, arr.bottom - 3, 24, abj.y - arr.bottom + 6);
      }
    }

    for (const hab of p.habitaciones) {
      const r = this.rects[hab.id];
      const limpia = hab.limpiada;
      // Piso a cuadros
      const t = 10;
      for (let y = r.y; y < r.bottom; y += t) {
        for (let x = r.x; x < r.right; x += t) {
          const par = ((x - r.x) / t + (y - r.y) / t) % 2 === 0;
          g.fillStyle(limpia ? (par ? COLORES.pisoLimpio1 : COLORES.pisoLimpio2) : (par ? COLORES.piso1 : COLORES.piso2));
          g.fillRect(x, y, Math.min(t, r.right - x), Math.min(t, r.bottom - y));
        }
      }
      const esActual = hab.id === activa.ubicacion;
      g.lineStyle(4, esActual ? 0x8a6fb0 : COLORES.pared).strokeRectShape(r);

      // Nombre + suciedad
      const suc = p.suciedadHabitacion(hab);
      c.add(this.add.text(r.x + 6, r.y + 6, hab.nombre.toUpperCase(), T(7, '#2b1d14')));
      if (hab.objetos.length) c.add(this.add.text(r.right - 6, r.y + 6, limpia ? '✓' : `${suc}`, T(7, limpia ? '#2f7a3a' : '#7a4b28')).setOrigin(1, 0));

      // Objetos
      let y = r.y + 20;
      for (const o of hab.objetos) {
        const pen = p.penalizacionPara(activa, o);
        const clicable = p.fase === 'asignar' && !p.motivoNoAsignar(o.uid);
        if (clicable) {
          const fondo = this.add.rectangle(r.x + 3, y - 1, r.width - 6, 11, 0xffcc4d, 0.55).setOrigin(0);
          c.add(fondo);
          this.tweens.add({ targets: fondo, alpha: 0.25, duration: 500, yoyo: true, repeat: -1 });
          const zona = this.add.zone(r.x + 3, y - 1, r.width - 6, 11).setOrigin(0).setInteractive({ useHandCursor: true });
          zona.on('pointerdown', () => this.clicObjeto(o));
          c.add(zona);
        }
        let etiqueta = o.nombre;
        if (o.penalizacion) etiqueta += pen === o.penalizacion ? ` -${pen}` : ` -${o.penalizacion}(${pen})`;
        const color = o.fs === 0 ? '#8a7a6a' : o.penalizacion ? '#a02a2a' : '#3a2a1e';
        c.add(this.add.text(r.x + 6, y, etiqueta, T(6, color)));
        for (let i = 0; i < o.fs; i++) c.add(this.add.image(r.right - 9 - i * 7, y + 3, 'mancha'));
        if (o.fs === 0) c.add(this.add.text(r.right - 6, y, '✓', T(6, '#2f7a3a')).setOrigin(1, 0));
        y += 12;
      }
      if (!hab.objetos.length) c.add(this.add.text(r.x + 6, r.y + 20, 'Sin objetos (inicio)', T(5, '#5a4030')));

      // Habitación a la que se puede ir
      if (destinos.includes(hab.id)) {
        const marco = this.add.rectangle(r.x, r.y, r.width, r.height).setOrigin(0).setStrokeStyle(3, 0xffcc4d);
        c.add(marco);
        this.tweens.add({ targets: marco, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
        const zona = this.add.zone(r.x, r.y, r.width, r.height).setOrigin(0).setInteractive({ useHandCursor: true });
        zona.on('pointerdown', () => this.clicHabitacion(hab.id));
        c.add(zona);
        c.add(this.add.text(r.centerX, r.bottom - 36, 'IR AQUÍ', T(6, '#1d1724', { backgroundColor: '#ffcc4d', padding: { x: 3, y: 2 } })).setOrigin(0.5));
      }
    }
  }

  dibujarPanel() {
    const p = this.p;
    const c = this.capaPanel;
    this.tweens.killTweensOf(c.list);
    c.removeAll(true);
    const m = p.mascotaActiva;
    const x = PANEL.x;
    const w = PANEL.ancho;
    const add = (o) => { c.add(o); return o; };

    add(this.add.rectangle(x - 4, PANEL.y, w + 8, 272, 0x2a2136).setOrigin(0).setStrokeStyle(2, 0x4a3d5c));
    let y = PANEL.y + 8;

    if (p.fase === 'fin') {
      add(this.add.text(x + w / 2, y + 40, p.resultado === 'victoria' ? '¡CASA LIMPIA!' : '¡LLEGARON\nLOS DUEÑOS!', T(10, COLORES.acento, { align: 'center' })).setOrigin(0.5, 0));
      return;
    }

    // Encabezado
    add(this.add.image(x + 12, y + 10, MASCOTAS[m.id].textura).setScale(1.5));
    add(this.add.text(x + 28, y, `TURNO: ${m.nombre.toUpperCase()}`, T(8, COLORES.acento)));
    add(this.add.text(x + 28, y + 12, `en ${p.habitacion(m.ubicacion).nombre}`, T(6, COLORES.textoSuave)));
    add(this.add.text(x + w, y, `MOV ${p.movimientosRestantes}`, T(7, p.movimientosRestantes ? '#8fe39a' : COLORES.textoSuave)).setOrigin(1, 0));
    y += 30;

    // Dado
    if (p.tirada && p.fase !== 'accion') {
      p.tirada.dados.forEach((d, i) => {
        const [fondo, color] = d.valor === 'X' ? COLOR_DADO.X : COLOR_DADO[d.tipo] ?? [0x8fe39a, '#1d1724'];
        const dx = x + i * 26;
        add(this.add.rectangle(dx, y, 22, 22, fondo).setOrigin(0).setStrokeStyle(2, 0x15101b));
        add(this.add.text(dx + 11, y + 11, String(d.valor), T(10, color)).setOrigin(0.5));
        add(this.add.text(dx + 11, y + 26, d.tipo, T(5, COLORES.textoSuave)).setOrigin(0.5, 0));
      });
      if (p.fase === 'asignar') {
        add(this.add.text(x + w, y + 2, `${p.tirada.restantes}`, T(14, COLORES.acento)).setOrigin(1, 0));
        add(this.add.text(x + w, y + 20, 'puntos', T(5, COLORES.textoSuave)).setOrigin(1, 0));
      }
      y += 38;
    }

    const boton = (texto, opciones) => { const b = add(crearBoton(this, x, y, texto, { tam: 7, ancho: w, origen: [0, 0], ...opciones })); y += 24; return b; };

    if (p.fase === 'accion') {
      if (!p.yaLimpio) {
        const motivo = p.motivoNoTirar();
        boton('🎲 LANZAR DADO', { estilo: 'principal', accion: () => this.ejecutar(() => p.tirar()), alPulsarInactivo: () => this.avisar(motivo) }).setActivo(!motivo);
      } else {
        add(this.add.text(x, y, 'Ya limpiaste este turno.', T(6, COLORES.textoSuave)));
        y += 14;
      }
      boton('INTERCAMBIAR', { accion: () => this.intercambiar(), alPulsarInactivo: () => this.intercambiar() })
        .setActivo(p.mascotas.length > 1 && !p.intercambioUsado && m.mochila.length > 0);
      boton('TERMINAR TURNO', { accion: () => { this.seleccion = null; this.ejecutar(() => p.terminarTurno()); } });
    } else if (p.fase === 'x') {
      add(this.add.text(x, y, '¡Se distrajo! Pierde el turno\nsalvo que use una carta.', T(6, '#ff9a8a', { lineSpacing: 4 })));
      y += 24;
      boton('ACEPTAR LA X', { estilo: 'peligro', accion: () => this.ejecutar(() => p.aceptarX()) });
    } else if (p.fase === 'asignar') {
      const quedan = m.id === 'conejo' ? ` (hasta ${p.maxObjetivos(m) - p.tirada.objetivos.length} objeto/s)` : '';
      const t = add(this.add.text(x, y, `Elige un objeto resaltado${quedan}.`, T(6, COLORES.texto, { wordWrap: { width: w }, lineSpacing: 3 })));
      y += t.height + 6;
      boton('DEJAR DE LIMPIAR', { accion: () => this.ejecutar(() => p.terminarLimpieza()) });
    }

    // Mochila
    y += 4;
    add(this.add.text(x, y, 'MOCHILA', T(6, COLORES.textoSuave)));
    y += 11;
    if (!m.mochila.length) {
      add(this.add.text(x, y, '—', T(6, COLORES.textoSuave)));
      y += 12;
    }
    let cx = x;
    m.mochila.forEach((carta, i) => {
      const motivo = p.motivoNoUsar(i);
      const b = crearBoton(this, cx, y, carta.nombre, {
        tam: 5, origen: [0, 0], estilo: 'principal',
        accion: () => this.ejecutar(() => p.usarConsumible(i)),
        alPulsarInactivo: () => this.avisar(`${carta.nombre}: ${motivo}`),
      }).setActivo(!motivo);
      if (cx + b.width > x + w && cx > x) { cx = x; y += 18; b.setPosition(cx, y); }
      add(b);
      cx += b.width + 4;
    });
    if (m.mochila.length) y += 20;

    // Equipo
    add(this.add.text(x, y, 'EQUIPO', T(6, COLORES.textoSuave)));
    y += 11;
    const equipo = m.equipo.map((e) => (e.usos !== null ? `${e.nombre} (${e.usos})` : e.nombre)).join(', ') || '—';
    add(this.add.text(x, y, equipo, T(5, COLORES.texto, { wordWrap: { width: w }, lineSpacing: 3 })));
    y += 16;

    // Movimientos extra de otras mascotas (habitación limpiada)
    for (const [id, n] of p.movimientosFueraDeTurno) {
      if (n <= 0) continue;
      const otra = p.mascota(id);
      if (this.seleccion === id) {
        add(this.add.text(x, y, `¿Adónde va ${otra.nombre}?`, T(6, COLORES.acento)));
        add(crearBoton(this, x + w, y - 3, 'CANCELAR', { tam: 5, origen: [1, 0], accion: () => { this.seleccion = null; this.refrescar(); } }));
      } else {
        add(this.add.text(x, y, `${otra.nombre}: +1 movimiento`, T(6, '#8fe39a')));
        add(crearBoton(this, x + w, y - 3, 'MOVER', { tam: 5, origen: [1, 0], estilo: 'principal', accion: () => { this.seleccion = id; this.refrescar(); } }));
      }
      y += 16;
    }
  }

  dibujarAbajo() {
    const p = this.p;
    const c = this.capaAbajo;
    this.tweens.killTweensOf(c.list);
    c.removeAll(true);
    const add = (o) => { c.add(o); return o; };

    // Tarjetas de mascotas (clic = ver detalle)
    const ancho = Math.floor(MAPA.ancho / 3) - 4;
    p.mascotas.forEach((m, i) => {
      const x = MAPA.x + i * (ancho + 6);
      const activa = m === p.mascotaActiva;
      const fondo = add(this.add.rectangle(x, ABAJO.y, ancho, 46, activa ? 0x3d3150 : 0x2a2136).setOrigin(0)
        .setStrokeStyle(2, activa ? 0xffcc4d : 0x4a3d5c).setInteractive({ useHandCursor: true }));
      fondo.on('pointerdown', () => mostrarDetalleMascota(p, m, MASCOTAS[m.id].habilidad));
      add(this.add.image(x + 14, ABAJO.y + 16, MASCOTAS[m.id].textura).setScale(1.25));
      add(this.add.text(x + 28, ABAJO.y + 5, m.nombre.toUpperCase(), T(6, activa ? COLORES.acento : COLORES.texto)));
      add(this.add.text(x + 28, ABAJO.y + 15, p.habitacion(m.ubicacion).nombre, T(5, COLORES.textoSuave)));
      add(this.add.text(x + 6, ABAJO.y + 32, `Mochila ${m.mochila.length} · Equipo ${m.equipo.length}`, T(5, COLORES.textoSuave)));
    });

    // Mensajes
    const lineas = this.registro.slice(-3);
    let y = ABAJO.y;
    if (this.error) {
      const t = add(this.add.text(PANEL.x, y, `✖ ${this.error}`, T(5, '#ff9a8a', { wordWrap: { width: PANEL.ancho }, lineSpacing: 3 })));
      y += t.height + 4;
    }
    for (const l of lineas.slice(this.error ? -2 : -3)) {
      const t = add(this.add.text(PANEL.x, y, l, T(5, COLORES.textoSuave, { wordWrap: { width: PANEL.ancho }, lineSpacing: 2 })));
      y += t.height + 3;
    }
  }

  colocarMascotas() {
    for (const m of this.p.mascotas) {
      const spr = this.sprites[m.id];
      const pos = this.posicionMascota(m);
      if (spr.x === pos.x && spr.y === pos.y) continue;
      this.tweens.killTweensOf(spr);
      this.tweens.add({ targets: spr, x: pos.x, y: pos.y, duration: 350, ease: 'Sine.inOut' });
    }
  }

  // ───────────────────────── avisos grandes ─────────────────────────

  toastPorEvento(e) {
    const textos = {
      turno: [`TURNO: ${this.p.mascota(e.mascota)?.nombre.toUpperCase()}`, COLORES.texto],
      x: ['¡X! SE DISTRAJO', '#ff9a8a'],
      habitacion_limpia: [e.texto.toUpperCase(), '#8fe39a'],
      recompensa: [`+ ${e.carta?.nombre}`, COLORES.acento],
      fin: [e.resultado === 'victoria' ? '¡CASA LIMPIA!' : '¡LLEGARON LOS DUEÑOS!', COLORES.acento],
    };
    if (!textos[e.tipo]) return;
    const [texto, color] = textos[e.tipo];
    const enCola = this.capaToasts.length;
    const t = this.add.text(MAPA.x + MAPA.ancho / 2, MAPA.y + MAPA.alto / 2, texto, T(12, color, {
      backgroundColor: '#1d1724cc', padding: { x: 10, y: 8 }, align: 'center',
    })).setOrigin(0.5).setAlpha(0);
    this.capaToasts.add(t);
    this.tweens.add({
      targets: t, alpha: 1, y: t.y - 10, duration: 200, delay: enCola * 650,
      onComplete: () => this.tweens.add({ targets: t, alpha: 0, y: t.y - 16, delay: 650, duration: 250, onComplete: () => t.destroy() }),
    });
  }
}
