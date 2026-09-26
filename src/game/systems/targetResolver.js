/** Among enemies whose current answer matches, pick the most dangerous (greatest y = closest to the line). */
export function resolveTarget(enemies, answer) {
  let best = null;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.question.numericAnswer === answer && (best === null || e.y > best.y)) best = e;
  }
  return best;
}

/** The enemy closest to the defense line, or null. */
export function mostDangerous(enemies) {
  let best = null;
  for (let i = 0; i < enemies.length; i++) if (best === null || enemies[i].y > best.y) best = enemies[i];
  return best;
}
