import Phaser from 'phaser';
import { crearTexturasProvisionales } from '../art/pixelSprites.js';

// Carga/crea recursos y pasa al menú.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    crearTexturasProvisionales(this);
    this.scene.start('Menu');
  }
}
