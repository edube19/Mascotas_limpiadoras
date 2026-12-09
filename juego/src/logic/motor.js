// Motor de reglas de Mascotas Limpiadoras — JS puro, sin Phaser.
// Las escenas llaman a estos métodos y leen el estado; nunca cambian el estado por su cuenta.
//
// Fases del turno:
//   'accion'  → puede moverse, lanzar el dado (si no limpió aún), usar cartas, intercambiar o terminar turno.
//   'x'       → salió X: puede usar 'evitar_x' / 'relanzar' o aceptar la X (termina el turno).
//   'asignar' → tiene puntos para gastar en objetos de su habitación.
//   'fin'     → la partida terminó (estado.resultado = 'victoria' | 'derrota').

import { tirarDado, tirarDadoMascota, CARA_X } from './dado.js';
import { construirGrafo, habitacionInicial } from './casa.js';

/**
 * Habilidades de cada mascota (datos, para poder ajustarlas y simular):
 *   dadoExtra: caras de un dado extra en cada tirada · bonus: +N a cada tirada
 *   ignoraFragil: sin penalización en objetos delicados · objetivos: objetos entre los que reparte la tirada
 *   movimiento: movimientos extra por turno · relanzarX: si saca X, vuelve a tirar (una vez por turno)
 */
export const MASCOTAS_INFO = {
  perro: { nombre: 'Perro', dadoExtra: 4 },
  gato: { nombre: 'Gato', ignoraFragil: true, relanzarX: true },
  conejo: { nombre: 'Conejo', objetivos: 2, bonus: 1 },
};

export class ErrorJuego extends Error {}

const num = (v, defecto = 0) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? defecto : Number(v));

export class Partida {
  /**
   * @param {object} datos   escenario (mismas hojas que el Excel)
   * @param {object} opciones { mascotas: ['perro','gato','conejo'], rondas?: number, rng?: () => number }
   */
  constructor(datos, { mascotas = ['perro', 'gato', 'conejo'], rondas, rng = Math.random } = {}) {
    if (!mascotas.length) throw new ErrorJuego('Debe jugar al menos una mascota.');
    this.rng = rng;
    this.config = Object.fromEntries((datos.Config ?? []).map((c) => [c.clave, c.valor]));
    this.maxRondas = num(rondas ?? this.config.rondas, 10);
    this.recompensasPorHabitacion = num(this.config.recompensas_por_habitacion, 1);
    this.movimientoPorTurno = num(this.config.movimiento_por_turno, 1);
    // Cada ronda tiene siempre los mismos turnos: con menos mascotas, alguna juega más de una vez por ronda.
    this.turnosPorRonda = Math.max(1, num(this.config.turnos_por_ronda, 3));

    // Habitaciones y objetos
    const habs = [...datos.Habitaciones].sort((a, b) => num(a.orden) - num(b.orden));
    this.grafo = construirGrafo(habs);
    let uid = 0;
    this.habitaciones = habs.map((h) => {
      const objetos = [];
      for (const o of datos.Objetos.filter((x) => x.habitacion_id === h.id)) {
        const n = Math.max(1, num(o.cantidad, 1));
        for (let i = 1; i <= n; i++) {
          const fs = Math.max(1, num(o.fs, 1));
          objetos.push({ uid: uid++, nombre: n > 1 ? `${o.nombre} ${i}` : o.nombre, fsMax: fs, fs, penalizacion: num(o.penalizacion) });
        }
      }
      return { id: h.id, nombre: h.nombre, col: num(h.col), fila: num(h.fila), objetos, limpiada: false };
    });

    // Mazo de recompensas
    this.mazo = [];
    for (const c of datos.Consumibles ?? []) {
      for (let i = 0; i < num(c.cantidad, 1); i++) this.mazo.push({ tipo: 'consumible', nombre: c.nombre, efecto: c.efecto, valor: num(c.valor), descripcion: c.descripcion ?? '' });
    }
    for (const c of datos.Limpieza ?? []) {
      for (let i = 0; i < num(c.cantidad, 1); i++) {
        const usos = c.usos === '' || c.usos === null || c.usos === undefined ? null : num(c.usos);
        this.mazo.push({ tipo: 'limpieza', nombre: c.nombre, efecto: c.efecto, valor: num(c.valor), usos, descripcion: c.descripcion ?? '' });
      }
    }
    this.barajar(this.mazo);

    // Mascotas
    const inicio = habitacionInicial(habs).id;
    this.mascotas = mascotas.map((id) => {
      if (!MASCOTAS_INFO[id]) throw new ErrorJuego(`Mascota desconocida: ${id}`);
      return { id, nombre: MASCOTAS_INFO[id].nombre, ubicacion: inicio, mochila: [], equipo: [] };
    });

    this.ronda = 1;
    this.indiceTurno = 0;
    this.turnoEnRonda = 1;
    this.resultado = null;
    this.turnoExtra = false;
    this.eventos = [];
    this.emitir('inicio', `Los dueños llegan en ${this.maxRondas} rondas. ¡A limpiar!`);
    this.iniciarTurno();
  }

  // ───────────────────────── utilidades ─────────────────────────

  barajar(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  emitir(tipo, texto, extra = {}) {
    this.eventos.push({ tipo, texto, ronda: this.ronda, ...extra });
  }

  /** Devuelve y vacía los eventos pendientes (para animaciones / registro en la UI). */
  sacarEventos() {
    const e = this.eventos;
    this.eventos = [];
    return e;
  }

  get mascotaActiva() { return this.mascotas[this.indiceTurno]; }
  mascota(id) { return this.mascotas.find((m) => m.id === id); }
  habitacion(id) { return this.habitaciones.find((h) => h.id === id); }
  objeto(uid) { return this.habitaciones.flatMap((h) => h.objetos).find((o) => o.uid === uid); }
  habitacionDeObjeto(uid) { return this.habitaciones.find((h) => h.objetos.some((o) => o.uid === uid)); }
  suciedadHabitacion(h) { return h.objetos.reduce((a, o) => a + o.fs, 0); }
  get suciedadTotal() { return this.habitaciones.reduce((a, h) => a + this.suciedadHabitacion(h), 0); }
  get suciedadInicial() { return this.habitaciones.reduce((a, h) => a + h.objetos.reduce((b, o) => b + o.fsMax, 0), 0); }
  vecinos(idHab) { return [...(this.grafo.get(idHab) ?? [])]; }

  tieneEfectoEquipo(m, efecto) { return m.equipo.some((e) => e.efecto === efecto); }
  sumaEquipo(m, efecto) { return m.equipo.filter((e) => e.efecto === efecto).reduce((a, e) => a + e.valor, 0); }

  /** Penalización real que sufre la mascota en un objeto. */
  penalizacionPara(m, obj) {
    if (!obj.penalizacion) return 0;
    if (MASCOTAS_INFO[m.id].ignoraFragil || this.tieneEfectoEquipo(m, 'ignorar_fragil')) return 0;
    return Math.max(0, obj.penalizacion - this.sumaEquipo(m, 'reducir_fragil'));
  }

  maxObjetivos(m) { return MASCOTAS_INFO[m.id].objetivos ?? 1; }

  exigir(motivo) { if (motivo) throw new ErrorJuego(motivo); }
  exigirEnJuego() { this.exigir(this.fase === 'fin' ? 'La partida ya terminó.' : null); }

  // ───────────────────────── turno ─────────────────────────

  iniciarTurno() {
    const m = this.mascotaActiva;
    this.fase = 'accion';
    this.tirada = null;
    this.yaLimpio = false;
    this.intercambioUsado = false;
    this.movimientosRestantes = this.movimientoPorTurno + (MASCOTAS_INFO[m.id].movimiento ?? 0) + this.sumaEquipo(m, 'movimiento_extra');
    this.xRelanzada = false;
    this.movimientosFueraDeTurno = new Map(); // idMascota → movimientos extra pendientes (por habitación limpiada)
    this.emitir('turno', `Turno de ${m.nombre}.`, { mascota: m.id });
  }

  terminarTurno() {
    this.exigirEnJuego();
    this.exigir(this.fase === 'x' ? 'Salió X: usa una carta o acepta la X.' : null);
    const m = this.mascotaActiva;
    if (this.fase === 'asignar' && this.tirada.restantes > 0) this.emitir('puntos_perdidos', `${m.nombre} deja ${this.tirada.restantes} puntos sin usar.`);
    this.avanzarTurno();
  }

  avanzarTurno() {
    if (this.turnoExtra) {
      this.turnoExtra = false;
      this.emitir('turno_extra', `${this.mascotaActiva.nombre} juega su turno extra.`);
      this.iniciarTurno();
      return;
    }
    this.indiceTurno = (this.indiceTurno + 1) % this.mascotas.length;
    this.turnoEnRonda++;
    if (this.turnoEnRonda > this.turnosPorRonda) {
      this.turnoEnRonda = 1;
      this.ronda++;
      if (this.ronda > this.maxRondas) {
        this.ronda = this.maxRondas;
        this.terminar('derrota', `¡Llegaron los dueños! Quedaron ${this.suciedadTotal} FS sin limpiar.`);
        return;
      }
      this.emitir('ronda', `Ronda ${this.ronda} de ${this.maxRondas}.`);
    }
    this.iniciarTurno();
  }

  terminar(resultado, texto) {
    this.fase = 'fin';
    this.resultado = resultado;
    this.emitir('fin', texto, { resultado });
  }

  // ───────────────────────── movimiento ─────────────────────────

  motivoNoMover(destino) {
    if (this.fase === 'fin') return 'La partida ya terminó.';
    if (this.fase !== 'accion') return 'Solo puedes moverte antes de lanzar el dado o después de limpiar.';
    if (this.movimientosRestantes <= 0) return 'No te quedan movimientos este turno.';
    if (!this.grafo.get(this.mascotaActiva.ubicacion)?.has(destino)) return 'Esa habitación no está conectada con la tuya.';
    return null;
  }

  mover(destino) {
    this.exigir(this.motivoNoMover(destino));
    const m = this.mascotaActiva;
    const desde = m.ubicacion;
    m.ubicacion = destino;
    this.movimientosRestantes--;
    this.emitir('mover', `${m.nombre} va a ${this.habitacion(destino).nombre}.`, { mascota: m.id, desde, hacia: destino });
  }

  /** Movimiento extra de otra mascota cuando se limpió la habitación donde estaba. */
  motivoNoMoverFueraDeTurno(idMascota, destino) {
    if (this.fase === 'fin') return 'La partida ya terminó.';
    if (!(this.movimientosFueraDeTurno.get(idMascota) > 0)) return 'Esa mascota no tiene movimiento extra pendiente.';
    const m = this.mascota(idMascota);
    if (!this.grafo.get(m.ubicacion)?.has(destino)) return 'Esa habitación no está conectada.';
    return null;
  }

  moverFueraDeTurno(idMascota, destino) {
    this.exigir(this.motivoNoMoverFueraDeTurno(idMascota, destino));
    const m = this.mascota(idMascota);
    const desde = m.ubicacion;
    m.ubicacion = destino;
    this.movimientosFueraDeTurno.set(idMascota, this.movimientosFueraDeTurno.get(idMascota) - 1);
    this.emitir('mover', `${m.nombre} aprovecha y va a ${this.habitacion(destino).nombre}.`, { mascota: m.id, desde, hacia: destino, fueraDeTurno: true });
  }

  // ───────────────────────── dado ─────────────────────────

  motivoNoTirar() {
    if (this.fase === 'fin') return 'La partida ya terminó.';
    if (this.fase !== 'accion') return 'Ahora no puedes lanzar el dado.';
    if (this.yaLimpio) return 'Ya limpiaste este turno.';
    if (this.suciedadHabitacion(this.habitacion(this.mascotaActiva.ubicacion)) === 0) return 'No hay nada que limpiar en esta habitación.';
    return null;
  }

  tirar() {
    this.exigir(this.motivoNoTirar());
    this.lanzarDados();
  }

  lanzarDados() {
    const m = this.mascotaActiva;
    const info = MASCOTAS_INFO[m.id];
    let d6 = tirarDadoMascota(this.rng);
    if (d6 === CARA_X && info.relanzarX && !this.xRelanzada) {
      this.xRelanzada = true;
      this.emitir('relanzar_x', `${m.nombre} sacó X pero cae de pie: ¡vuelve a tirar!`, { mascota: m.id });
      d6 = tirarDadoMascota(this.rng);
    }
    if (d6 === CARA_X) {
      this.fase = 'x';
      this.tirada = { dados: [{ tipo: 'd6', valor: CARA_X }], bonus: 0, total: 0, restantes: 0, objetivos: [] };
      this.emitir('x', `${m.nombre} sacó X… ¡se distrajo!`, { mascota: m.id });
      return;
    }
    const dados = [{ tipo: 'd6', valor: d6 }];
    if (info.dadoExtra) dados.push({ tipo: `d${info.dadoExtra}`, valor: tirarDado(info.dadoExtra, this.rng) });
    for (const e of m.equipo.filter((x) => x.efecto === 'dado_extra')) {
      dados.push({ tipo: `d${e.valor || 4}`, valor: tirarDado(e.valor || 4, this.rng), de: e.nombre });
      if (e.usos !== null) {
        e.usos--;
        if (e.usos <= 0) this.emitir('gastado', `${e.nombre} de ${m.nombre} se gastó.`, { mascota: m.id });
      }
    }
    m.equipo = m.equipo.filter((e) => e.usos === null || e.usos > 0);
    const deHabilidad = info.bonus ?? 0;
    const deEquipo = this.sumaEquipo(m, 'bonus');
    const bonus = deHabilidad + deEquipo;
    const total = dados.reduce((a, d) => a + d.valor, 0) + bonus;
    this.tirada = { dados, bonus, total, restantes: total, objetivos: [] };
    this.fase = 'asignar';
    const extras = `${deHabilidad ? ` + ${deHabilidad} (${m.nombre.toLowerCase()})` : ''}${deEquipo ? ` + ${deEquipo} (equipo)` : ''}`;
    this.emitir('tirada', `${m.nombre} tiró ${dados.map((d) => d.valor).join(' + ')}${extras} = ${total} puntos.`, { mascota: m.id, tirada: this.tirada });
  }

  aceptarX() {
    this.exigir(this.fase !== 'x' ? 'No salió X.' : null);
    this.emitir('pierde_turno', `${this.mascotaActiva.nombre} pierde el turno.`, { mascota: this.mascotaActiva.id });
    this.avanzarTurno();
  }

  // ───────────────────────── limpiar ─────────────────────────

  motivoNoAsignar(uid, puntos) {
    if (this.fase !== 'asignar') return 'Primero lanza el dado.';
    const m = this.mascotaActiva;
    const obj = this.objeto(uid);
    if (!obj) return 'Ese objeto no existe.';
    if (this.habitacionDeObjeto(uid).id !== m.ubicacion) return 'Solo puedes limpiar objetos de tu habitación.';
    if (obj.fs <= 0) return 'Ese objeto ya está limpio.';
    if (this.tirada.objetivos.includes(uid)) return 'Ya limpiaste ese objeto en esta tirada.';
    const esUltimo = this.tirada.objetivos.length + 1 >= this.maxObjetivos(m);
    if (puntos !== undefined) {
      if (!Number.isInteger(puntos) || puntos < 1 || puntos > this.tirada.restantes) return 'Cantidad de puntos inválida.';
      if (esUltimo && puntos !== this.tirada.restantes) return 'En el último objeto se usan todos los puntos que quedan.';
    }
    return null;
  }

  /** Gasta puntos en un objeto. `puntos` solo hace falta cuando el conejo reparte (por defecto: todos). */
  asignar(uid, puntos) {
    this.exigir(this.motivoNoAsignar(uid, puntos));
    const m = this.mascotaActiva;
    const obj = this.objeto(uid);
    const pts = puntos ?? this.tirada.restantes;
    const pen = this.penalizacionPara(m, obj);
    const limpia = Math.min(obj.fs, Math.max(0, pts - pen));
    obj.fs -= limpia;
    this.tirada.restantes -= pts;
    this.tirada.objetivos.push(uid);
    this.emitir('limpiar', `${m.nombre} limpió ${limpia} FS de ${obj.nombre}${pen ? ` (penalización -${pen})` : ''}.`, { mascota: m.id, objeto: uid, limpia, penalizacion: pen });

    const hab = this.habitacionDeObjeto(uid);
    if (!hab.limpiada && this.suciedadHabitacion(hab) === 0) this.habitacionLimpiada(hab);
    if (this.suciedadTotal === 0) {
      this.terminar('victoria', '¡La casa está impecable! Los dueños vuelven felices.');
      return;
    }
    if (this.tirada.restantes <= 0 || this.tirada.objetivos.length >= this.maxObjetivos(m)) this.cerrarLimpieza();
  }

  /** Deja de asignar puntos (los que sobren se pierden) y vuelve a la fase de acción para moverse. */
  terminarLimpieza() {
    this.exigir(this.fase !== 'asignar' ? 'No estás limpiando.' : null);
    if (this.tirada.restantes > 0) this.emitir('puntos_perdidos', `${this.mascotaActiva.nombre} deja ${this.tirada.restantes} puntos sin usar.`);
    this.cerrarLimpieza();
  }

  cerrarLimpieza() {
    this.fase = 'accion';
    this.yaLimpio = true;
  }

  habitacionLimpiada(hab) {
    hab.limpiada = true;
    const m = this.mascotaActiva;
    this.emitir('habitacion_limpia', `¡${hab.nombre} quedó limpia!`, { habitacion: hab.id });
    // Recompensas para quien la terminó
    for (let i = 0; i < this.recompensasPorHabitacion; i++) {
      const carta = this.mazo.pop();
      if (!carta) { this.emitir('mazo_vacio', 'Ya no quedan recompensas.'); break; }
      (carta.tipo === 'consumible' ? m.mochila : m.equipo).push(carta);
      this.emitir('recompensa', `${m.nombre} encontró: ${carta.nombre}.`, { mascota: m.id, carta });
    }
    // Movimiento extra para todas las mascotas en la habitación
    for (const otra of this.mascotas.filter((x) => x.ubicacion === hab.id)) {
      if (otra === m) this.movimientosRestantes++;
      else this.movimientosFueraDeTurno.set(otra.id, (this.movimientosFueraDeTurno.get(otra.id) ?? 0) + 1);
      this.emitir('movimiento_extra', `${otra.nombre} gana 1 movimiento extra.`, { mascota: otra.id });
    }
  }

  // ───────────────────────── consumibles ─────────────────────────

  motivoNoUsar(indice) {
    if (this.fase === 'fin') return 'La partida ya terminó.';
    const carta = this.mascotaActiva.mochila[indice];
    if (!carta) return 'No tienes esa carta.';
    switch (carta.efecto) {
      case 'evitar_x': return this.fase === 'x' ? null : 'Solo sirve justo después de sacar X.';
      case 'relanzar': return this.fase === 'x' || (this.fase === 'asignar' && !this.tirada.objetivos.length) ? null : 'Solo sirve tras tirar y antes de asignar puntos.';
      case 'bonus': return this.fase === 'asignar' ? null : 'Úsala después de tirar el dado.';
      case 'turno_extra': return this.turnoExtra ? 'Ya tienes un turno extra.' : (this.fase === 'x' ? 'Con X pierdes el turno.' : null);
      case 'mover_extra': return this.fase === 'accion' ? null : 'Úsala antes de tirar o después de limpiar.';
      default: return `Efecto desconocido: ${carta.efecto}`;
    }
  }

  usarConsumible(indice) {
    this.exigir(this.motivoNoUsar(indice));
    const m = this.mascotaActiva;
    const [carta] = m.mochila.splice(indice, 1);
    this.emitir('usar', `${m.nombre} usó ${carta.nombre}.`, { mascota: m.id, carta });
    switch (carta.efecto) {
      case 'evitar_x':
      case 'relanzar':
        this.lanzarDados();
        break;
      case 'bonus':
        this.tirada.bonus += carta.valor;
        this.tirada.total += carta.valor;
        this.tirada.restantes += carta.valor;
        break;
      case 'turno_extra':
        this.turnoExtra = true;
        break;
      case 'mover_extra':
        this.movimientosRestantes += carta.valor || 1;
        break;
    }
  }

  // ───────────────────────── intercambio ─────────────────────────

  /**
   * Una vez por turno. `doy` / `recibo` son índices en la mochila (o null).
   * Misma habitación: se puede regalar (solo `doy`) o intercambiar (ambos).
   * Habitaciones distintas: solo intercambio (ambos).
   */
  motivoNoIntercambiar(idOtra, doy, recibo) {
    if (this.fase !== 'accion') return 'Solo puedes intercambiar antes de tirar o después de limpiar.';
    if (this.intercambioUsado) return 'Ya intercambiaste este turno.';
    const m = this.mascotaActiva;
    const otra = this.mascota(idOtra);
    if (!otra || otra === m) return 'Elige otra mascota.';
    const hayDoy = doy !== null && doy !== undefined;
    const hayRecibo = recibo !== null && recibo !== undefined;
    if (hayDoy && !m.mochila[doy]) return 'No tienes esa carta.';
    if (hayRecibo && !otra.mochila[recibo]) return `${otra.nombre} no tiene esa carta.`;
    if (!hayDoy) return 'Tienes que dar una carta.';
    const juntas = m.ubicacion === otra.ubicacion;
    if (!juntas && !hayRecibo) return 'Si no están en la misma habitación solo pueden intercambiar (uno por uno).';
    return null;
  }

  intercambiar(idOtra, doy, recibo = null) {
    this.exigir(this.motivoNoIntercambiar(idOtra, doy, recibo));
    const m = this.mascotaActiva;
    const otra = this.mascota(idOtra);
    const [cartaDoy] = m.mochila.splice(doy, 1);
    let cartaRecibo = null;
    if (recibo !== null && recibo !== undefined) [cartaRecibo] = otra.mochila.splice(recibo, 1);
    otra.mochila.push(cartaDoy);
    if (cartaRecibo) m.mochila.push(cartaRecibo);
    this.intercambioUsado = true;
    this.emitir('intercambio', cartaRecibo
      ? `${m.nombre} cambió ${cartaDoy.nombre} por ${cartaRecibo.nombre} con ${otra.nombre}.`
      : `${m.nombre} le regaló ${cartaDoy.nombre} a ${otra.nombre}.`, { de: m.id, a: otra.id });
  }
}
