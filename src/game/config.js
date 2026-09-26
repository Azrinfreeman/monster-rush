import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../data/defaults.js';
import { BootScene } from './scenes/BootScene.js';
import { GameplayScene } from './scenes/GameplayScene.js';

/**
 * Logical game size is GAME_W x GAME_H (see data/defaults.js). CSS sizes the #game container and
 * Scale.FIT letterboxes the canvas inside it, so game coordinates never distort.
 */
export function createPhaserGame(parent, session) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#141a3a',
    banner: false,
    audio: { noAudio: true }, // audio is routed through our own Web Audio engine
    disableContextMenu: true,
    fps: { target: 60 },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false },
    callbacks: { preBoot: (g) => g.registry.set('session', session) },
    scene: [BootScene, GameplayScene],
  });
  return game;
}
