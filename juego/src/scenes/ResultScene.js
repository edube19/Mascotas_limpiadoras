import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { crearBoton, crearBotonSonido } from '../ui/boton.js';
import { sonar } from '../audio/sonidos.js';

export class ResultScene extends Phaser.Scene {
  constructor() { super('Resultado'); }

  create({ resultado, ronda, maxRondas, inicial, restante, mascotas }) {
    const cx = ANCHO / 2;
    const gano = resultado === 'victoria';
    const porcentaje = Math.round((100 * (inicial - restante)) / inicial);
    this.cameras.main.fadeIn(300, 29, 23, 36);
    // Fondo: piso de la casa (brillante si ganaron, apagado si no)
    this.add.tileSprite(0, 0, ANCHO, ALTO, gano ? 'piso_madera_limpio' : 'piso_madera').setOrigin(0).setTint(gano ? 0x6a5a70 : 0x3a3040);
    this.add.tileSprite(0, 0, ANCHO, 18, 'pared_madera').setOrigin(0).setTint(0x8a8a9a);
    sonar(gano ? 'victoria' : 'derrota');

    if (gano) {
      // Lluvia de confeti
      this.add.particles(0, -6, 'confeti', {
        x: { min: 0, max: ANCHO }, speedY: { min: 40, max: 90 }, speedX: { min: -25, max: 25 },
        lifespan: 6000, frequency: 70, rotate: { min: 0, max: 360 }, scale: { min: 1, max: 2 },
        tint: [0xffcc4d, 0x8fe39a, 0x7fc8f0, 0xf08aa0, 0xffffff],
      });
    }

    this.add.text(cx, 60, gano ? '¡CASA IMPECABLE!' : '¡LLEGARON LOS DUEÑOS!', {
      fontFamily: FUENTE, fontSize: '18px', color: gano ? COLORES.acento : '#ff9a8a',
    }).setOrigin(0.5);
    this.add.text(cx, 92, gano
      ? `Terminaron en la ronda ${ronda} de ${maxRondas}. ¡Los dueños están felices!`
      : `Quedaron ${restante} fichas de suciedad. Limpiaron el ${porcentaje}% de la casa.`, {
      fontFamily: FUENTE, fontSize: '8px', color: COLORES.texto,
    }).setOrigin(0.5);

    // Mascotas: saltan si ganaron, se esconden si perdieron
    mascotas.forEach((id, i) => {
      const x = cx + (i - (mascotas.length - 1) / 2) * 90;
      const spr = this.add.sprite(x, 170, MASCOTAS[id].textura).setScale(4).play(gano ? `${id}_caminar` : `${id}_quieto`);
      if (gano) this.tweens.add({ targets: spr, y: 150, duration: 260, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.out' });
      else this.tweens.add({ targets: spr, angle: { from: -6, to: 6 }, duration: 140, yoyo: true, repeat: -1, delay: i * 60 });
    });

    // Barra de limpieza
    const w = 300;
    const g = this.add.graphics();
    g.fillStyle(0x3b2f4a).fillRect(cx - w / 2, 230, w, 12);
    const relleno = { v: 0 };
    this.tweens.add({
      targets: relleno, v: porcentaje, duration: 900, delay: 300, ease: 'Quad.out',
      onUpdate: () => g.fillStyle(0x6fcf7f).fillRect(cx - w / 2, 230, Math.round((w * relleno.v) / 100), 12),
    });
    this.add.text(cx, 250, `${porcentaje}% limpio`, { fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave }).setOrigin(0.5, 0);

    crearBoton(this, cx - 90, 300, 'JUGAR OTRA VEZ', { tam: 10, estilo: 'principal', accion: () => this.scene.start('Game') });
    crearBoton(this, cx + 90, 300, 'MENÚ', { tam: 10, accion: () => this.scene.start('Menu') });
    crearBotonSonido(this, ANCHO - 6, 6, { origen: [1, 0] });
  }
}
