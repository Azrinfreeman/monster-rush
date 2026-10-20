import { DEFENSE_Y, GAME_H, GAME_W } from '../../data/defaults.js';

const GROUND_TEXTURE = 'graveyard-ground-top-v1';
const AMBER = 0xffad45;
const CYAN = 0x65d7ef;

function ensureGroundTexture(scene, highContrast) {
  const key = `${GROUND_TEXTURE}-${highContrast ? 'hc' : 'normal'}`;
  if (scene.textures.exists(key)) return key;

  const texture = scene.textures.createCanvas(key, 320, GAME_H);
  const ctx = texture.getContext();
  if (highContrast) {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, 320, GAME_H);
  } else {
    const earth = ctx.createLinearGradient(0, 0, 0, GAME_H);
    earth.addColorStop(0, '#171728');
    earth.addColorStop(0.55, '#202238');
    earth.addColorStop(1, '#181827');
    ctx.fillStyle = earth;
    ctx.fillRect(0, 0, 320, GAME_H);

    // Stable, hand-painted ground variation without changing between frames.
    let seed = 4271;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 58; i++) {
      const x = random() * 320;
      const y = random() * DEFENSE_Y;
      const r = 10 + random() * 34;
      ctx.fillStyle = random() > 0.45 ? 'rgba(66, 73, 77, .12)' : 'rgba(51, 37, 61, .16)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.45, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 110; i++) {
      const x = random() * 320;
      const y = 60 + random() * (DEFENSE_Y - 75);
      ctx.strokeStyle = random() > 0.5 ? 'rgba(96, 116, 92, .22)' : 'rgba(110, 91, 115, .16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.lineTo(x - 2 + random() * 4, y - 3 - random() * 3);
      ctx.stroke();
    }
  }
  texture.refresh();
  return key;
}

export class GraveyardBackdrop {
  constructor(scene) {
    this.scene = scene;
    this.players = scene.players;
    this.highContrast = scene.highContrast;
    this.still = scene.session.settings.reducedMotion
      || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  draw() {
    this.drawGround();
    this.drawWalkingLanes();
    this.drawGraveyard();
    this.drawDefense();
    this.drawDividers();
  }

  image(key, x, y, width, height, depth, origin = [0.5, 0.5]) {
    return this.scene.add.image(x, y, key)
      .setDisplaySize(width, height)
      .setOrigin(origin[0], origin[1])
      .setDepth(depth);
  }

  accentFor(i) {
    if (this.highContrast) return 0xffffff;
    if (this.players === 4) return i < 2 ? AMBER : CYAN;
    if (this.players === 2) return i === 0 ? AMBER : CYAN;
    return AMBER;
  }

  drawGround() {
    const key = ensureGroundTexture(this.scene, this.highContrast);
    this.scene.add.image(GAME_W / 2, GAME_H / 2, key)
      .setDisplaySize(GAME_W, GAME_H)
      .setDepth(-30)
      .setName('graveyard-ground');

    const edge = this.scene.add.graphics().setDepth(-29).setName('map-edge');
    edge.fillStyle(this.highContrast ? 0x111111 : 0x0d0c18, 0.78);
    edge.fillRect(0, 0, GAME_W, 18);
    edge.fillRect(0, 0, 18, GAME_H);
    edge.fillRect(GAME_W - 18, 0, 18, GAME_H);
    edge.lineStyle(2, this.highContrast ? 0xffffff : 0x514867, this.highContrast ? 0.8 : 0.36);
    edge.strokeRect(18, 18, GAME_W - 36, DEFENSE_Y - 18);
  }

  drawWalkingLanes() {
    const paths = this.scene.add.graphics().setDepth(-22).setName('zombie-walking-paths');
    const startY = 18;
    const endY = DEFENSE_Y + 10;
    for (let player = 0; player < this.players; player++) {
      const v = this.scene.viewport(player);
      const edge = this.players === 1 ? 62 : (this.players === 2 ? 34 : 18);
      const left = v.x + edge;
      const width = v.w - edge * 2;
      paths.fillStyle(this.highContrast ? 0x202020 : 0x17131f, 0.88);
      paths.fillRoundedRect(left - 5, startY, width + 10, endY - startY, 15);
      paths.fillStyle(this.highContrast ? 0x353535 : 0x382f43, 0.72);
      paths.fillRoundedRect(left, startY, width, endY - startY, 12);
      paths.lineStyle(2, this.highContrast ? 0xffffff : 0x75637d, this.highContrast ? 0.48 : 0.22);
      paths.strokeRoundedRect(left, startY, width, endY - startY, 12);

      // Cross-tracks make the space read as one connected roaming field, not fixed lanes.
      for (let y = 142; y < DEFENSE_Y - 30; y += 118) {
        paths.lineStyle(10, this.highContrast ? 0x555555 : 0x57485d, this.highContrast ? 0.48 : 0.22);
        paths.lineBetween(left + 12, y, left + width - 12, y + ((y / 118) & 1 ? 9 : -9));
      }

      // Lanes remain only as subtle entry markers used to space new zombies.
      for (let lane = 0; lane < this.scene.lanes; lane++) {
        const x = this.scene.laneX(player, lane);
        paths.fillStyle(this.highContrast ? 0xbdbdbd : 0x8c7a94, this.highContrast ? 0.82 : 0.42);
        paths.fillCircle(x, 48, this.players === 4 ? 5 : 7);
        paths.lineStyle(2, this.highContrast ? 0xffffff : 0xa493ae, this.highContrast ? 0.7 : 0.3);
        paths.lineBetween(x, 58, x, 90);
      }
    }
  }

  drawGraveyard() {
    if (this.highContrast) return;
    for (let i = 0; i < this.players; i++) {
      const v = this.scene.viewport(i);
      this.drawGraves(i, v);
      this.drawCanopies(i, v);
      this.drawGroundFog(i, v);
    }
  }

  drawGraves(i, v) {
    let plots;
    if (this.players === 1) {
      plots = [[0.08, 245], [0.22, 392], [0.78, 290], [0.92, 420], [0.5, 92]];
    } else if (this.players === 2) {
      plots = [[0.08, 235], [0.32, 382], [0.68, 268], [0.92, 405]];
    } else {
      plots = [[0.16, 248], [0.84, 382]];
    }
    const size = this.players === 4 ? [42, 62] : (this.players === 2 ? [50, 74] : [58, 86]);
    plots.forEach(([f, y], k) => {
      this.image('grave-plot', v.x + v.w * f, y + ((i * 19 + k * 7) % 18), size[0], size[1], -19)
        .setRotation((((i + k) % 3) - 1) * 0.08)
        .setAlpha(0.84);
    });
  }

  drawCanopies(i, v) {
    const size = this.players === 4 ? 78 : (this.players === 2 ? 104 : 128);
    const positions = this.players === 1
      ? [[0.03, 112], [0.97, 188], [0.05, 456], [0.96, 458]]
      : (this.players === 2 ? [[0.03, 112], [0.97, 445]] : [[0.03, 118]]);
    positions.forEach(([f, y], k) => {
      const tree = this.image('tree-canopy', v.x + v.w * f, y, size, size, -17).setAlpha(0.9);
      tree.setRotation((i * 0.7 + k * 1.4) % Math.PI);
    });
  }

  drawGroundFog(i, v) {
    const fog = this.scene.add.ellipse(
      v.x + v.w * (i % 2 ? 0.35 : 0.65),
      345 + (i % 2) * 34,
      Math.min(260, v.w * 0.62),
      this.players === 4 ? 28 : 38,
      0xcbbce0,
      this.players === 4 ? 0.035 : 0.055,
    ).setDepth(-16).setRotation(-0.08);
    if (!this.still) {
      this.scene.tweens.add({
        targets: fog,
        x: fog.x + Math.min(28, v.w * 0.06) * (i % 2 ? -1 : 1),
        duration: 9000 + i * 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  drawDefense() {
    const wall = this.scene.add.graphics().setDepth(-10).setName('defense-wall');
    wall.fillStyle(this.highContrast ? 0x080808 : 0x100e1a, 1);
    wall.fillRect(0, DEFENSE_Y, GAME_W, GAME_H - DEFENSE_Y);

    for (let i = 0; i < this.players; i++) {
      const v = this.scene.viewport(i);
      this.drawWallSegment(i, v, wall);
      this.drawTurret(i);
      if (!this.highContrast) this.drawPumpkin(i, v);
    }
  }

  drawWallSegment(i, v, wall) {
    const accent = this.accentFor(i);
    wall.fillStyle(this.highContrast ? 0x333333 : 0x514862, 1);
    wall.fillRect(v.x, DEFENSE_Y - 7, v.w, 44);
    wall.fillStyle(this.highContrast ? 0x1c1c1c : 0x282236, 1);
    wall.fillRect(v.x, DEFENSE_Y + 19, v.w, 30);
    wall.lineStyle(3, this.highContrast ? 0xeeeeee : 0x756a86, 0.9);
    wall.lineBetween(v.x, DEFENSE_Y - 6, v.x + v.w, DEFENSE_Y - 6);
    wall.lineStyle(2, this.highContrast ? 0x111111 : 0x211c2c, 0.9);
    for (let bx = 0; bx < v.w; bx += 46) {
      wall.strokeRoundedRect(v.x + bx + 3, DEFENSE_Y - 1 + ((bx / 46) % 2) * 4, 40, 15, 3);
    }
    wall.lineStyle(9, accent, this.highContrast ? 0.34 : 0.13);
    wall.lineBetween(v.x + 3, DEFENSE_Y - 7, v.x + v.w - 3, DEFENSE_Y - 7);
    wall.lineStyle(this.highContrast ? 4 : 3, accent, this.highContrast ? 1 : 0.78);
    wall.lineBetween(v.x + 3, DEFENSE_Y - 7, v.x + v.w - 3, DEFENSE_Y - 7);
  }

  drawTurret(i) {
    const c = this.scene.cannonPos(i);
    const accent = this.accentFor(i);
    if (this.highContrast) {
      const turret = this.scene.add.graphics().setDepth(-6);
      turret.fillStyle(0xffffff, 1);
      turret.fillCircle(c.x, c.y, this.players === 4 ? 25 : 34);
      turret.fillRoundedRect(c.x - 9, c.y - 48, 18, 49, 6);
      turret.lineStyle(4, 0x000000, 1).strokeCircle(c.x, c.y, this.players === 4 ? 25 : 34);
      return;
    }
    const size = this.players === 4 ? 70 : 88;
    this.image('turret-top', c.x, c.y, size, size, -6).setName(`player-${i + 1}-turret`);
    this.scene.add.circle(c.x, c.y - 30, this.players === 4 ? 4 : 6, accent, 0.9).setDepth(-5);
  }

  drawPumpkin(i, v) {
    const size = this.players === 4 ? 26 : 34;
    const x = v.x + v.w * (i % 2 ? 0.86 : 0.14);
    const pumpkin = this.image('pumpkin', x, DEFENSE_Y + 24, size * 1.1, size, -5).setAlpha(0.82);
    if (!this.still) {
      this.scene.tweens.add({ targets: pumpkin, alpha: 0.62, duration: 900 + i * 80, yoyo: true, repeat: -1 });
    }
  }

  drawDividers() {
    if (this.players === 1) return;
    const dividers = this.scene.add.graphics().setDepth(-4).setName('arena-dividers');
    if (this.players === 2) {
      dividers.lineStyle(9, 0x080611, 0.52).lineBetween(GAME_W / 2, 0, GAME_W / 2, GAME_H);
      dividers.lineStyle(2, 0xc49a72, this.highContrast ? 1 : 0.46).lineBetween(GAME_W / 2, 0, GAME_W / 2, GAME_H);
      return;
    }
    for (const x of [GAME_W / 4, (GAME_W * 3) / 4]) {
      dividers.lineStyle(2, 0xd7c9e8, this.highContrast ? 0.9 : 0.2).lineBetween(x, 0, x, GAME_H);
    }
    dividers.lineStyle(10, 0x080611, 0.56).lineBetween(GAME_W / 2, 0, GAME_W / 2, GAME_H);
    dividers.lineStyle(2, AMBER, this.highContrast ? 1 : 0.64).lineBetween(GAME_W / 2 - 2, 0, GAME_W / 2 - 2, GAME_H);
    dividers.lineStyle(2, CYAN, this.highContrast ? 1 : 0.64).lineBetween(GAME_W / 2 + 2, 0, GAME_W / 2 + 2, GAME_H);
  }
}

export function drawGraveyardBackdrop(scene) {
  const backdrop = new GraveyardBackdrop(scene);
  backdrop.draw();
  return backdrop;
}
