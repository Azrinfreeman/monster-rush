/** Pure local-multiplayer rules for two or four RoundControllers. */
export class MatchController {
  constructor(players, onEnd = () => {}, { teams = null } = {}) {
    this.players = players;
    this.onEnd = onEnd;
    this.ended = false;
    this.winner = undefined; // player index | null(draw) once ended
    this.winners = [];
    this.standings = [];
    this.eliminated = new Set();
    this.eliminationWave = new Map();
    this.wave = 0;
    this.teams = teams;
    this.winningTeam = undefined;
    this.isDraw = false;
  }

  update(dt) {
    if (this.ended) return;
    for (const p of this.players) p.update(dt);

    const newlyDefeated = this.players
      .map((p, i) => (p.result === 'defeat' && !this.eliminated.has(i) ? i : -1))
      .filter((i) => i >= 0);
    if (!newlyDefeated.length) return;

    this.wave += 1;
    newlyDefeated.forEach((i) => {
      this.eliminated.add(i);
      this.eliminationWave.set(i, this.wave);
    });

    // Preserve the existing duel: the first defeat ends both sides immediately.
    if (this.players.length === 2) {
      this.resolveDuel();
      return;
    }

    if (this.teams) {
      this.resolveTeamMatch();
      return;
    }

    const active = this.players.map((_, i) => i).filter((i) => !this.eliminated.has(i));
    if (active.length > 1) return;
    if (active.length === 1) {
      this.finish(active[0], [active[0]]);
      return;
    }

    // Everyone fell on the same update. Score, then correct answers, resolve the top place.
    const ranked = [...this.players.keys()].sort((a, b) => this.comparePlayers(a, b));
    const top = ranked[0];
    const winners = ranked.filter((i) => this.sameRank(i, top));
    this.finish(winners.length === 1 ? winners[0] : null, winners);
  }

  resolveDuel() {
    const dead = this.players.map((p) => p.result === 'defeat');
    let winner;
    if (dead[0] && dead[1]) {
      const [a, b] = this.players;
      winner = a.score === b.score ? null : (a.score > b.score ? 0 : 1);
    } else {
      winner = dead[0] ? 1 : 0;
    }
    this.finish(winner, winner === null ? [0, 1] : [winner]);
  }

  teamTotals(teamIndex) {
    return this.teams[teamIndex].reduce((total, playerIndex) => ({
      score: total.score + this.players[playerIndex].score,
      correct: total.correct + (this.players[playerIndex].stats?.correct ?? 0),
    }), { score: 0, correct: 0 });
  }

  resolveTeamMatch() {
    const activeTeams = this.teams
      .map((members, teamIndex) => (members.some((i) => !this.eliminated.has(i)) ? teamIndex : -1))
      .filter((i) => i >= 0);
    if (activeTeams.length > 1) return;
    if (activeTeams.length === 1) {
      this.finishTeam(activeTeams[0]);
      return;
    }

    const totals = this.teams.map((_, i) => this.teamTotals(i));
    if (totals[0].score === totals[1].score && totals[0].correct === totals[1].correct) {
      this.finishTeam(null);
      return;
    }
    const winner = totals[0].score !== totals[1].score
      ? (totals[0].score > totals[1].score ? 0 : 1)
      : (totals[0].correct > totals[1].correct ? 0 : 1);
    this.finishTeam(winner);
  }

  finishTeam(winningTeam) {
    const isDraw = winningTeam === null;
    const winners = isDraw ? this.players.map((_, i) => i) : [...this.teams[winningTeam]];
    const standings = this.players.map((_, playerIndex) => {
      const teamIndex = this.teams.findIndex((members) => members.includes(playerIndex));
      return {
        playerIndex, teamIndex, position: isDraw || teamIndex === winningTeam ? 1 : 2,
        result: isDraw ? 'draw' : (teamIndex === winningTeam ? 'victory' : 'defeat'),
      };
    });
    this.finish(null, winners, { isDraw, winningTeam, standings });
  }

  comparePlayers(a, b) {
    const waveA = this.eliminationWave.get(a) ?? Number.POSITIVE_INFINITY;
    const waveB = this.eliminationWave.get(b) ?? Number.POSITIVE_INFINITY;
    if (waveA !== waveB) return waveB - waveA;
    if (this.players[a].score !== this.players[b].score) return this.players[b].score - this.players[a].score;
    return (this.players[b].stats?.correct ?? 0) - (this.players[a].stats?.correct ?? 0);
  }

  sameRank(a, b) {
    return (this.eliminationWave.get(a) ?? Number.POSITIVE_INFINITY) === (this.eliminationWave.get(b) ?? Number.POSITIVE_INFINITY)
      && this.players[a].score === this.players[b].score
      && (this.players[a].stats?.correct ?? 0) === (this.players[b].stats?.correct ?? 0);
  }

  buildStandings(winners) {
    const ranked = [...this.players.keys()].sort((a, b) => this.comparePlayers(a, b));
    let position = 0;
    return ranked.map((playerIndex, index) => {
      if (index === 0 || !this.sameRank(playerIndex, ranked[index - 1])) position = index + 1;
      return {
        playerIndex,
        position,
        result: winners.includes(playerIndex) ? (winners.length > 1 ? 'draw' : 'victory') : 'defeat',
      };
    });
  }

  finish(winner, winners = winner === null ? this.players.map((_, i) => i) : [winner], options = {}) {
    if (this.ended) return;
    const isDraw = options.isDraw ?? winner === null;
    this.ended = true;
    this.winner = winner;
    this.winners = winners;
    this.winningTeam = options.winningTeam ?? null;
    this.isDraw = isDraw;
    this.standings = options.standings ?? this.buildStandings(winners);
    this.players.forEach((p, i) => p.forceResult(
      winners.includes(i) ? (isDraw ? 'draw' : 'victory') : 'defeat',
    ));
    this.onEnd({ winner, winners: [...winners], standings: this.standings, winningTeam: this.winningTeam, isDraw });
  }

  submit(playerIndex, value) {
    if (this.ended || this.eliminated.has(playerIndex)) return { status: 'ignored' };
    return this.players[playerIndex].submit(value);
  }
}
