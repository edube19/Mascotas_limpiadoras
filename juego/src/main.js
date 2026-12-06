import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { ResultScene } from './scenes/ResultScene.js';
import { ANCHO, ALTO, FUENTE } from './config.js';

async function iniciar() {
  // Espera la fuente pixel; si no hay internet, sigue con monospace.
  try { await document.fonts.load(`8px ${FUENTE}`); } catch { /* sin fuente */ }

  const juego = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'juego',
    width: ANCHO,
    height: ALTO,
    backgroundColor: '#1d1724',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, MenuScene, GameScene, ResultScene],
  });
  // Acceso para depurar desde la consola del navegador.
  window.__juego = juego;
}

iniciar();
