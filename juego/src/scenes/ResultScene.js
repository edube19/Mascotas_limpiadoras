import Phaser from 'phaser';
import { ANCHO, FUENTE, COLORES, MASCOTAS } from '../config.js';
import { crearBoton } from '../ui/boton.js';

export class ResultScene extends Phaser.Scene {
  constructor() { super('Resultado'); }

  create({ resultado, ronda, maxRondas, inicial, restante, mascotas }) {
    const cx = ANCHO / 2;
    const gano = resultado === 'victoria';
    const porcentaje = Math.round((100 * (inicial - restante)) / inicial);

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
      const spr = this.add.image(x, 170, MASCOTAS[id].textura).setScale(4);
      if (gano) this.tweens.add({ targets: spr, y: 150, duration: 260, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.out' });
      else this.tweens.add({ targets: spr, angle: { from: -6, to: 6 }, duration: 140, yoyo: true, repeat: -1, delay: i * 60 });
    });

    // Barra de limpieza
    const w = 300;
    const g = this.add.graphics();
    g.fillStyle(0x3b2f4a).fillRect(cx - w / 2, 230, w, 12);
    g.fillStyle(0x6fcf7f).fillRect(cx - w / 2, 230, Math.round((w * porcentaje) / 100), 12);
    this.add.text(cx, 250, `${porcentaje}% limpio`, { fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave }).setOrigin(0.5, 0);

    crearBoton(this, cx - 90, 300, 'JUGAR OTRA VEZ', { tam: 10, estilo: 'principal', accion: () => this.scene.start('Game') });
    crearBoton(this, cx + 90, 300, 'MENÚ', { tam: 10, accion: () => this.scene.start('Menu') });
  }
}
