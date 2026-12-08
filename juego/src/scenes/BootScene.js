import Phaser from 'phaser';
import { crearTexturas } from '../art/index.js';

// Carga/crea recursos y pasa al menú.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    crearTexturas(this);
    this.scene.start('Menu');
  }
}
