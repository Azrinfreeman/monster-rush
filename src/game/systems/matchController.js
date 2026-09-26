/**
 * Two-player battle rules. Both RoundControllers are updated every tick, then the winner is
 * resolved exactly once: first to lose all hearts is defeated and the other wins.
 * If both run out in the same tick, hearts then score decide; equal means a draw.
 */
export class MatchController {
  constructor(players, onEnd = () => {}) {
    this.players = players;
    this.onEnd = onEnd;
    this.ended = false;
    this.winner = undefined; // 0 | 1 | null(draw) once ended
  }

  update(dt) {
    if (this.ended) return;
    for (const p of this.players) p.update(dt);
    const dead = this.players.map((p) => p.result === 'defeat');
    if (!dead[0] && !dead[1]) return;
    let winner;
    if (dead[0] && dead[1]) {
      const [a, b] = this.players;
      winner = a.score === b.score ? null : (a.score > b.score ? 0 : 1);
    } else {
      winner = dead[0] ? 1 : 0;
    }
    this.finish(winner);
  }

  finish(winner) {
    if (this.ended) return;
    this.ended = true;
    this.winner = winner;
    this.players.forEach((p, i) => p.forceResult(winner === null ? 'draw' : (i === winner ? 'victory' : 'defeat')));
    this.onEnd({ winner });
  }

  submit(playerIndex, value) {
    if (this.ended) return { status: 'ignored' };
    return this.players[playerIndex].submit(value);
  }
}
