/** Builds an end-of-round learning summary from a finished (or in-progress) RoundController. */
export function buildSummary(round) {
  const s = round.stats;
  const accuracy = s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0;
  const avgResponse = s.responseSamples > 0 ? s.totalResponseTime / s.responseSamples : 0;
  const weak = Object.values(s.weakFacts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const practiceAgain = weak
    .map((w) => w.label);
  const practiceQuestions = weak.map((w) => w.question).filter(Boolean);
  return {
    result: round.result,
    score: round.score,
    accuracy,
    correct: s.correct,
    attempts: s.attempts,
    missed: s.missedEnemies,
    bestStreak: s.bestStreak,
    hints: s.hintsUsed ?? 0,
    avgResponse: Math.round(avgResponse * 10) / 10,
    operations: Object.keys(s.topicBreakdown),
    practiceAgain,
    practiceQuestions,
    factResults: { ...s.factResults },
  };
}
