import { h } from './dom.js';

/** Development-only overlay (enabled with ?dev in `npm run dev`; never included in production). */
export function mountDevOverlay(app) {
  const box = h('div', { class: 'dev-overlay' });
  document.body.append(box);
  const num = (label, apply, init = '') => h('label', {}, label,
    h('input', { type: 'number', step: 'any', value: String(init), onchange: (e) => { const s = app.session; if (s) apply(s, Number(e.target.value)); } }));
  const render = () => {
    const s = app.session;
    const r = s?.rounds[0];
    box.replaceChildren(
      h('strong', {}, 'DEV'),
      h('div', {}, `seed ${s ? s.seed : '-'}  state ${s ? s.state.current : '-'}`),
      num('score', (ss, v) => { ss.rounds[0].score = v; }, r?.score ?? 0),
      num('hearts', (ss, v) => { ss.rounds[0].hearts = v; }, r?.hearts ?? 0),
      num('spawn s', (ss, v) => { ss.rounds.forEach((x) => { x.profile.initialSpawnInterval = v; x.profile.minimumSpawnInterval = Math.min(v, x.profile.minimumSpawnInterval); }); }),
      num('fall px/s', (ss, v) => { ss.rounds.forEach((x) => { x.profile.baseFallSpeed = v; }); }),
      num('force answer', (ss, v) => {
        const round = ss.rounds[0];
        const lane = round.pickLane(false);
        const e = round.spawnEnemy(lane < 0 ? 0 : lane);
        e.question = { ...e.question, displayText: `${v} + 0`, numericAnswer: v };
        e.questions[0] = e.question;
      }));
  };
  render();
  setInterval(render, 1500);
}
