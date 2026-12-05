import Phaser from 'phaser';
import { ANCHO, ALTO, FUENTE, COLORES, MASCOTAS } from '../config.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const cx = ANCHO / 2;
    this.add.text(cx, 56, 'MASCOTAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.acento }).setOrigin(0.5);
    this.add.text(cx, 92, 'LIMPIADORAS', { fontFamily: FUENTE, fontSize: '28px', color: COLORES.texto }).setOrigin(0.5);
    this.add.text(cx, 124, '¡Limpien antes de que vuelvan los dueños!', {
      fontFamily: FUENTE, fontSize: '8px', color: COLORES.textoSuave,
    }).setOrigin(0.5);

    // Las tres mascotas saltando
    Object.values(MASCOTAS).forEach((m, i) => {
      const x = cx + (i - 1) * 110;
      const spr = this.add.image(x, 190, m.textura).setScale(4);
      this.tweens.add({ targets: spr, y: 182, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.inOut' });
      this.add.text(x, 232, m.nombre.toUpperCase(), { fontFamily: FUENTE, fontSize: '10px', color: COLORES.texto }).setOrigin(0.5);
      this.add.text(x, 246, m.habilidad, {
        fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave, align: 'center', wordWrap: { width: 90 }, lineSpacing: 3,
      }).setOrigin(0.5, 0);
    });

    const jugar = this.add.text(cx, 300, '▶ JUGAR', {
      fontFamily: FUENTE, fontSize: '14px', color: '#1d1724', backgroundColor: '#ffcc4d', padding: { x: 12, y: 8 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    jugar.on('pointerover', () => jugar.setBackgroundColor('#ffe08a'));
    jugar.on('pointerout', () => jugar.setBackgroundColor('#ffcc4d'));
    jugar.on('pointerdown', () => this.scene.start('Game'));

    this.add.text(ANCHO - 6, ALTO - 6, 'fase 0', { fontFamily: FUENTE, fontSize: '6px', color: COLORES.textoSuave }).setOrigin(1);
  }
}
