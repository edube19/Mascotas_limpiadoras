import Phaser from 'phaser';
import { ANCHO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { escenarioActual } from '../data/almacen.js';
import { Partida, ErrorJuego } from '../logic/motor.js';
import { listarConexiones } from '../logic/casa.js';
import { crearBoton, crearBotonSonido } from '../ui/boton.js';
import { sonar } from '../audio/sonidos.js';
import { chispas, textoFlotante, destello, cartaVoladora, PROF } from '../fx/efectos.js';
import { claveIcono, claveMancha, clavePiso, clavePared, marco } from '../art/index.js';
import { mostrarPanel } from '../ui/panel.js';
import { abrirIntercambio, mostrarDetalleMascota } from '../ui/intercambio.js';

// Pantalla de juego: plano de la casa, panel de turno y tarjetas de mascotas.
// Toda la lógica vive en Partida; esta escena solo dibuja el estado y traduce clics en acciones.

const MAPA = { x: 8, y: 30, ancho: 420, alto: 272, sep: 10 };
const PANEL = { x: 436, y: 30, ancho: 196 };
const ABAJO = { y: 308 };
const T = (tam, color = COLORES.texto, extra = {}) => ({ fontFamily: FUENTE, fontSize: `${tam}px`, color, ...extra });
const CARAS_D6 = [1, 2, 3, 4, 5, 'X'];
const COLORES_CONFETI = [0xffcc4d, 0x8fe39a, 0x7fc8f0, 0xf08aa0, 0xffffff];

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    const datos = escenarioActual().datos;
    this.p = new Partida(datos, { mascotas: this.registry.get('mascotas') ?? Object.keys(MASCOTAS) });
    this.registro = [];
    this.error = null;
    this.seleccion = null; // id de mascota que está usando su movimiento extra fuera de turno
    this.terminando = false;
    this.rodarDado = false; // la próxima vez que se dibuje el dado, se anima
    this.timerDado = null;
    this.posObjetos = {}; // uid → posición de su fila en el plano (para los efectos)
    this.limpioVisto = 0; // % que muestra la barra (se anima hacia el real)
    this.cameras.main.fadeIn(250, 29, 23, 36);

    this.calcularPlano();

    // Capas (el orden de creación define qué se dibuja encima)
    this.capaMapa = this.add.container(0, 0);
    this.sprites = {};
    for (const m of this.p.mascotas) {
      const pos = this.posicionMascota(m);
      this.sprites[m.id] = this.add.sprite(pos.x, pos.y, MASCOTAS[m.id].textura).setScale(2).play(`${m.id}_quieto`);
    }
    this.flecha = this.add.text(0, 0, '▼', T(8, COLORES.acento)).setOrigin(0.5, 1);
    this.capaPanel = this.add.container(0, 0);
    this.capaAbajo = this.add.container(0, 0);
    this.capaToasts = this.add.container(0, 0).setDepth(PROF.avisos);

    // Barra superior fija
    this.textoRonda = this.add.text(8, 6, '', T(10, COLORES.acento));
    this.textoTurno = this.add.text(8, 19, '', T(5, COLORES.textoSuave));
    this.barra = this.add.graphics();
    this.textoBarra = this.add.text(0, 10, '', T(6, COLORES.textoSuave));
    crearBoton(this, ANCHO - 8, 4, 'MENÚ', { tam: 6, origen: [1, 0], accion: () => this.salir() });
    crearBoton(this, ANCHO - 54, 4, 'HISTORIAL', { tam: 6, origen: [1, 0], accion: () => this.verHistorial() });
    crearBotonSonido(this, ANCHO - 128, 4, { origen: [1, 0] });

    this.refrescar();
  }

  update(time) {
    const objetivo = this.sprites[this.seleccion ?? this.p.mascotaActiva.id];
    this.flecha.setVisible(this.p.fase !== 'fin');
    this.flecha.setPosition(objetivo.x, objetivo.y - 18 + Math.sin(time / 150) * 2);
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
    return { x: Math.round(r.centerX + (i - (juntas.length - 1) / 2) * 32), y: r.bottom - 18 };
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
      this.efectoPorEvento(e);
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
    const urgente = p.maxRondas - p.ronda < 2 && p.fase !== 'fin';
    this.textoRonda.setText(`RONDA ${p.ronda}/${p.maxRondas}`).setColor(urgente ? '#ff9a8a' : COLORES.acento);
    // Con menos mascotas que turnos por ronda, se muestra en qué turno de la ronda van
    this.textoTurno.setText(p.mascotas.length !== p.turnosPorRonda && p.fase !== 'fin' ? `turno ${p.turnoEnRonda} de ${p.turnosPorRonda}` : '');
    const limpio = (p.suciedadInicial - p.suciedadTotal) / p.suciedadInicial;
    if (limpio === this.limpioVisto) return this.pintarBarra(limpio);
    // La barra crece poco a poco hasta el valor real
    this.tweenBarra?.stop();
    this.tweenBarra = this.tweens.addCounter({
      from: this.limpioVisto, to: limpio, duration: 500, ease: 'Quad.out',
      onUpdate: (tw) => this.pintarBarra(tw.getValue()),
    });
    this.limpioVisto = limpio;
  }

  pintarBarra(limpio) {
    const x = 150;
    const w = 180;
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

    // Puertas: umbral de madera entre habitaciones conectadas (debajo de los muros)
    for (const [a, b] of listarConexiones(p.grafo)) {
      const ra = this.rects[a];
      const rb = this.rects[b];
      if (ra.y === rb.y) {
        const [izq, der] = ra.x < rb.x ? [ra, rb] : [rb, ra];
        c.add(this.add.tileSprite(izq.right - 4, ra.centerY - 8, der.x - izq.right + 8, 24, 'umbral').setOrigin(0));
      } else {
        const [arr, abj] = ra.y < rb.y ? [ra, rb] : [rb, ra];
        c.add(this.add.tileSprite(ra.centerX - 12, arr.bottom - 4, 24, abj.y - arr.bottom + 8, 'umbral').setOrigin(0));
      }
    }

    const PARED = 16; // alto del papel tapiz arriba de cada habitación
    for (const hab of p.habitaciones) {
      const r = this.rects[hab.id];
      const limpia = hab.limpiada;
      c.add(this.add.tileSprite(r.x, r.y, r.width, r.height, clavePiso(hab, limpia)).setOrigin(0));
      c.add(this.add.tileSprite(r.x, r.y, r.width, PARED, clavePared(hab)).setOrigin(0));
      // Muro exterior; se deja el hueco de las puertas
      const g = this.add.graphics();
      c.add(g);
      const esActual = hab.id === activa.ubicacion;
      g.lineStyle(4, esActual ? 0xb89ae0 : 0x2b1d14).strokeRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2);
      g.fillStyle(0x8a5a32);
      for (const vecino of p.vecinos(hab.id)) {
        const rv = this.rects[vecino];
        if (rv.y === r.y) g.fillRect(rv.x > r.x ? r.right - 4 : r.x, r.centerY - 8, 4, 24);
        else g.fillRect(r.centerX - 12, rv.y > r.y ? r.bottom - 4 : r.y, 24, 4);
      }

      // Nombre + suciedad (sobre el papel tapiz)
      const suc = p.suciedadHabitacion(hab);
      const sombra = { stroke: '#1d1724', strokeThickness: 3 };
      c.add(this.add.text(r.x + 7, r.y + 5, hab.nombre.toUpperCase(), T(7, COLORES.texto, sombra)));
      if (hab.objetos.length) c.add(this.add.text(r.right - 7, r.y + 5, limpia ? '✓' : `${suc}`, T(7, limpia ? '#8fe39a' : COLORES.acento, sombra)).setOrigin(1, 0));

      // Objetos
      let y = r.y + 20;
      for (const o of hab.objetos) {
        this.posObjetos[o.uid] = { x: r.x + 6, derecha: r.right, y, hab: hab.id };
        const pen = p.penalizacionPara(activa, o);
        const clicable = p.fase === 'asignar' && !p.motivoNoAsignar(o.uid);
        if (clicable) {
          // Fila resaltada: banda oscura con borde amarillo que parpadea (se ve sobre cualquier piso)
          c.add(this.add.rectangle(r.x + 4, y - 2, r.width - 8, 12, 0x1d1724, 0.55).setOrigin(0));
          const fondo = this.add.rectangle(r.x + 4, y - 2, r.width - 8, 12, 0xffcc4d, 0.25).setOrigin(0).setStrokeStyle(1, 0xffcc4d);
          c.add(fondo);
          this.tweens.add({ targets: fondo, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
          const zona = this.add.zone(r.x + 3, y - 1, r.width - 6, 11).setOrigin(0).setInteractive({ useHandCursor: true });
          zona.on('pointerdown', () => this.clicObjeto(o));
          c.add(zona);
        }
        let etiqueta = o.nombre;
        if (o.penalizacion) etiqueta += pen === o.penalizacion ? ` -${pen}` : ` -${o.penalizacion}(${pen})`;
        const color = o.fs === 0 ? '#5a4a3a' : o.penalizacion ? '#ffb0a0' : COLORES.texto;
        c.add(this.add.image(r.x + 11, y + 3, claveIcono(o.nombre)).setAlpha(o.fs === 0 ? 0.5 : 1));
        c.add(this.add.text(r.x + 18, y, etiqueta, T(6, color, { stroke: '#1d1724', strokeThickness: o.fs === 0 ? 0 : 2 })));
        for (let i = 0; i < o.fs; i++) c.add(this.add.image(r.right - 9 - i * 7, y + 3, claveMancha(o.uid, i)));
        if (o.fs === 0) c.add(this.add.text(r.right - 6, y, '✓', T(6, '#2f7a3a')).setOrigin(1, 0));
        y += 12;
      }
      if (!hab.objetos.length) c.add(this.add.text(r.x + 7, r.y + 21, 'Sin objetos (inicio)', T(5, COLORES.texto, { stroke: '#1d1724', strokeThickness: 2 })));

      // Habitación a la que se puede ir
      if (destinos.includes(hab.id)) {
        const marco = this.add.rectangle(r.x, r.y, r.width, r.height).setOrigin(0).setStrokeStyle(3, 0xffcc4d);
        c.add(marco);
        this.tweens.add({ targets: marco, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
        const zona = this.add.zone(r.x, r.y, r.width, r.height).setOrigin(0).setInteractive({ useHandCursor: true });
        zona.on('pointerdown', () => this.clicHabitacion(hab.id));
        c.add(zona);
        c.add(this.add.text(r.centerX, r.bottom - 44, 'IR AQUÍ', T(6, '#1d1724', { backgroundColor: '#ffcc4d', padding: { x: 3, y: 2 } })).setOrigin(0.5));
      }
    }
  }

  dibujarPanel() {
    const p = this.p;
    const c = this.capaPanel;
    this.tweens.killTweensOf(c.list);
    c.removeAll(true);
    // Si el dado estaba rodando, su animación se cancela (los dados viejos ya no existen)
    if (this.timerDado) this.time.removeEvent(this.timerDado);
    this.timerDado = null;
    const m = p.mascotaActiva;
    const x = PANEL.x;
    const w = PANEL.ancho;
    const add = (o) => { c.add(o); return o; };

    add(marco(this.add.graphics(), x - 4, PANEL.y, w + 8, 272));
    let y = PANEL.y + 8;

    if (p.fase === 'fin') {
      add(this.add.text(x + w / 2, y + 40, p.resultado === 'victoria' ? '¡CASA LIMPIA!' : '¡LLEGARON\nLOS DUEÑOS!', T(10, COLORES.acento, { align: 'center' })).setOrigin(0.5, 0));
      return;
    }

    // Encabezado
    add(this.add.image(x + 10, y + 9, MASCOTAS[m.id].textura));
    add(this.add.text(x + 24, y, `TURNO: ${m.nombre.toUpperCase()}`, T(8, COLORES.acento)));
    add(this.add.text(x + 24, y + 12, `en ${p.habitacion(m.ubicacion).nombre}`, T(6, COLORES.textoSuave)));
    add(this.add.text(x + w, y, `MOV ${p.movimientosRestantes}`, T(7, p.movimientosRestantes ? '#8fe39a' : COLORES.textoSuave)).setOrigin(1, 0));
    y += 30;

    // Dado
    if (p.tirada && p.fase !== 'accion') {
      const dados = p.tirada.dados.map((d, i) => {
        const dx = x + i * 26 + 11;
        const caja = add(this.add.image(dx, y + 11, 'dado_otro'));
        const texto = add(this.add.text(dx, y + 11, '', T(10)).setOrigin(0.5));
        add(this.add.text(dx, y + 26, d.tipo, T(5, COLORES.textoSuave)).setOrigin(0.5, 0));
        return { d, caja, texto };
      });
      const puntos = [];
      if (p.fase === 'asignar') {
        puntos.push(add(this.add.text(x + w, y + 2, `${p.tirada.restantes}`, T(14, COLORES.acento)).setOrigin(1, 0)));
        puntos.push(add(this.add.text(x + w, y + 20, 'puntos', T(5, COLORES.textoSuave)).setOrigin(1, 0)));
      }
      if (this.rodarDado) this.animarDado(dados, puntos);
      else dados.forEach((c) => this.pintarCara(c, c.d.valor));
      this.rodarDado = false;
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
      add(marco(this.add.graphics(), x, ABAJO.y, ancho, 46, activa ? { relleno: 0x3d3150, borde: 0xffcc4d, luz: 0x5d4d73 } : {}));
      const fondo = add(this.add.zone(x, ABAJO.y, ancho, 46).setOrigin(0).setInteractive({ useHandCursor: true }));
      fondo.on('pointerdown', () => mostrarDetalleMascota(p, m, MASCOTAS[m.id].habilidad));
      add(this.add.image(x + 14, ABAJO.y + 15, MASCOTAS[m.id].textura));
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

  /** Pinta una cara del dado (número o X) con su color. */
  pintarCara({ d, caja, texto }, valor) {
    if (!caja.scene || !texto.scene) return;
    // El d6 tiene caras dibujadas (puntos o X); los demás dados muestran el número
    if (d.tipo === 'd6') {
      caja.setTexture(`d6_${valor}`);
      texto.setText('');
    } else {
      caja.setTexture('dado_otro');
      texto.setText(String(valor)).setColor('#1d1724');
    }
  }

  /** El dado gira y cambia de cara unas veces antes de mostrar el resultado. */
  animarDado(dados, puntos) {
    const vueltas = 9;
    puntos.forEach((t) => t.setAlpha(0));
    sonar('dado');
    const caraAlAzar = (d) => (d.tipo === 'd6' ? CARAS_D6[Math.floor(Math.random() * 6)] : 1 + Math.floor(Math.random() * Number(d.tipo.slice(1))));
    dados.forEach((c, i) => {
      this.pintarCara(c, caraAlAzar(c.d));
      this.tweens.add({ targets: [c.caja, c.texto], angle: 360, duration: vueltas * 55, ease: 'Cubic.out' });
      this.tweens.add({ targets: [c.caja, c.texto], y: '-=8', duration: 140, yoyo: true, repeat: 1, delay: i * 40, ease: 'Quad.out' });
    });
    let restantes = vueltas;
    const evento = this.time.addEvent({
      delay: 55, repeat: vueltas - 1,
      callback: () => {
        if (this.timerDado !== evento) return; // el panel se redibujó: estos dados ya no existen
        restantes--;
        if (restantes > 0) return dados.forEach((c) => this.pintarCara(c, caraAlAzar(c.d)));
        // Resultado final
        sonar('dado_fin');
        dados.forEach((c) => {
          this.pintarCara(c, c.d.valor);
          c.caja.setAngle(0);
          c.texto.setAngle(0);
          this.tweens.add({ targets: [c.caja, c.texto], scale: 1.3, duration: 90, yoyo: true });
        });
        puntos.forEach((t) => this.tweens.add({ targets: t, alpha: 1, duration: 200 }));
        this.timerDado = null;
      },
    });
    this.timerDado = evento;
  }

  /** Las mascotas caminan dando saltitos hasta su sitio y levantan polvo al llegar. */
  colocarMascotas() {
    for (const m of this.p.mascotas) {
      const spr = this.sprites[m.id];
      const pos = this.posicionMascota(m);
      if (spr.destino?.x === pos.x && spr.destino?.y === pos.y) continue;
      if (!spr.destino && spr.x === pos.x && spr.y === pos.y) continue;
      spr.destino = pos;
      spr.paseo?.stop();
      const desde = { x: spr.x, y: spr.y };
      const dist = Phaser.Math.Distance.Between(desde.x, desde.y, pos.x, pos.y);
      const saltos = Math.max(1, Math.round(dist / 32));
      const duracion = Phaser.Math.Clamp(dist * 3.2, 220, 750);
      if (dist > 40) sonar('pasos', saltos, duracion / 1000 / saltos);
      spr.setFlipX(pos.x < desde.x);
      spr.play(`${m.id}_caminar`);
      spr.paseo = this.tweens.addCounter({
        from: 0, to: 1, duration: duracion,
        onUpdate: (tw) => {
          const v = tw.getValue();
          spr.x = desde.x + (pos.x - desde.x) * v;
          spr.y = desde.y + (pos.y - desde.y) * v - Math.abs(Math.sin(v * Math.PI * saltos)) * 6;
          spr.angle = Math.sin(v * Math.PI * saltos * 2) * 6;
        },
        onComplete: () => {
          spr.setPosition(pos.x, pos.y).setAngle(0).play(`${m.id}_quieto`);
          if (dist > 40) chispas(this, pos.x, pos.y + 15, { textura: 'polvo', cantidad: 6, colores: [0xd8c8b0, 0xb8a890], velocidad: [15, 35], angulo: [180, 360], gravedad: 40, vida: 380, escala: [1, 0.3] });
        },
      });
    }
  }

  /** Saltito de una mascota (turno, movimiento extra…). */
  saltar(id, alto = 8, veces = 1) {
    const spr = this.sprites[id];
    if (!spr || spr.paseo?.isPlaying()) return;
    this.tweens.add({ targets: spr, scaleY: 1.2, scaleX: 1.3, duration: 70, yoyo: true });
    this.tweens.add({ targets: spr, y: spr.y - alto, duration: 140, yoyo: true, repeat: veces - 1, ease: 'Quad.out' });
  }

  // ───────────────────────── avisos grandes ─────────────────────────

  toastPorEvento(e) {
    const retraso = e.tipo === 'x' || e.tipo === 'relanzar_x' ? 520 : 0; // la X se anuncia cuando el dado termina de rodar
    const textos = {
      turno: [`TURNO: ${this.p.mascota(e.mascota)?.nombre.toUpperCase()}`, COLORES.texto],
      x: ['¡X! SE DISTRAJO', '#ff9a8a'],
      relanzar_x: ['¡X! PERO CAE DE PIE', COLORES.acento],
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
      targets: t, alpha: 1, y: t.y - 10, duration: 200, delay: retraso + enCola * 650,
      onComplete: () => this.tweens.add({ targets: t, alpha: 0, y: t.y - 16, delay: 650, duration: 250, onComplete: () => t.destroy() }),
    });
  }

  // ───────────────────────── efectos y sonidos ─────────────────────────

  efectoPorEvento(e) {
    const p = this.p;
    const spr = e.mascota ? this.sprites[e.mascota] : null;
    switch (e.tipo) {
      case 'turno':
        sonar('turno');
        this.time.delayedCall(120, () => this.saltar(e.mascota, 8, 2));
        break;
      case 'tirada':
      case 'x':
        this.rodarDado = true;
        if (e.tipo === 'x') {
          this.time.delayedCall(520, () => {
            sonar('x');
            this.cameras.main.shake(220, 0.008);
            if (spr) this.tweens.add({ targets: spr, angle: 360, duration: 500, ease: 'Cubic.out', onComplete: () => spr.setAngle(0) });
          });
        }
        break;
      case 'limpiar': {
        const pos = this.posObjetos[e.objeto];
        if (!pos) break;
        const obj = p.objeto(e.objeto);
        if (e.limpia > 0) {
          sonar('limpiar');
          // Las manchas limpiadas saltan y desaparecen entre chispas
          for (let k = 0; k < e.limpia; k++) {
            const i = obj.fs + k;
            const mx = pos.derecha - 9 - i * 7;
            const mancha = this.add.image(mx, pos.y + 3, claveMancha(e.objeto, i)).setDepth(PROF.particulas);
            this.tweens.add({ targets: mancha, y: mancha.y - 10, scale: 2, alpha: 0, angle: 90, duration: 380, delay: k * 70, ease: 'Quad.out', onComplete: () => mancha.destroy() });
            this.time.delayedCall(k * 70, () => chispas(this, mx, pos.y + 3, { cantidad: 6, velocidad: [25, 60], vida: 420 }));
          }
          textoFlotante(this, pos.derecha - 30, pos.y, `-${e.limpia} FS`, '#8fe39a');
        } else {
          sonar('delicado');
          textoFlotante(this, pos.derecha - 40, pos.y, '¡Delicado! 0 FS', '#ff9a8a');
        }
        if (spr) this.tweens.add({ targets: spr, angle: { from: -12, to: 12 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => spr.setAngle(0) });
        break;
      }
      case 'habitacion_limpia': {
        const r = this.rects[e.habitacion];
        sonar('habitacion');
        destello(this, r, 0xffffff, 0.85, 600);
        chispas(this, r.centerX, r.centerY, { textura: 'confeti', cantidad: 40, colores: COLORES_CONFETI, velocidad: [60, 160], gravedad: 220, vida: 1100, escala: [1.5, 1] });
        break;
      }
      case 'recompensa': {
        const m = p.mascota(e.mascota);
        const r = this.rects[m.ubicacion];
        const i = p.mascotas.indexOf(m);
        const ancho = Math.floor(MAPA.ancho / 3) - 4;
        const enCola = this.capaToasts.length;
        cartaVoladora(this, e.carta, r.centerX, r.centerY, MAPA.x + i * (ancho + 6) + 14, ABAJO.y + 16, {
          retraso: 300 + enCola * 250, alAparecer: () => sonar('recompensa'),
        });
        break;
      }
      case 'relanzar_x':
        this.time.delayedCall(520, () => {
          sonar('usar');
          if (!spr || spr.paseo?.isPlaying()) return;
          // Voltereta: gira en el aire y aterriza en su sitio
          this.tweens.add({ targets: spr, angle: 360, duration: 420, ease: 'Cubic.out', onComplete: () => spr.setAngle(0) });
          this.tweens.add({ targets: spr, y: spr.y - 12, duration: 210, yoyo: true, ease: 'Quad.out' });
        });
        break;
      case 'movimiento_extra':
        this.time.delayedCall(700, () => { sonar('mover_extra'); this.saltar(e.mascota, 10); });
        break;
      case 'usar':
        sonar('usar');
        if (spr) chispas(this, spr.x, spr.y, { cantidad: 14, colores: [0xffcc4d, 0xffffff], velocidad: [30, 80], gravedad: -60, vida: 600 });
        break;
      case 'intercambio':
        sonar('intercambio');
        for (const id of [e.de, e.a]) {
          const s = this.sprites[id];
          chispas(this, s.x, s.y, { cantidad: 10, colores: [0x7fc8f0, 0xffffff], velocidad: [20, 60], gravedad: -40, vida: 500 });
        }
        break;
      case 'ronda': {
        const urgente = p.maxRondas - p.ronda < 2;
        sonar('ronda', urgente);
        this.tweens.add({ targets: this.textoRonda, scale: 1.25, duration: 160, yoyo: true, repeat: urgente ? 2 : 0 });
        break;
      }
      case 'pierde_turno':
      case 'gastado':
        if (spr) this.tweens.add({ targets: spr, alpha: 0.4, duration: 150, yoyo: true, repeat: 1 });
        break;
      default:
        break;
    }
  }
}
