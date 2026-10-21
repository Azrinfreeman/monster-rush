import { h } from './dom.js';
import { t } from './i18n.js';
import { speak } from './speech.js';
import { openConfirm, openGate } from './dialogs.js';
import { PRESETS, SCORE_TARGETS } from '../data/defaults.js';
import { DIFFICULTIES, GRADE_BANDS, OPS, TOPICS } from '../data/topics.js';
import { COUNT_MAX_OPTIONS } from '../data/counting.js';

const TOPIC_ICON = { addition: '+', subtraction: '−', multiplication: '×', division: '÷', mixed: '+ − × ÷', signed: '±' };
const DIFF_ICON = { easy: 'tilly-welcome', medium: 'pip-welcome', hard: 'momo-celebrate' };
const asset = (path) => `${import.meta.env.BASE_URL}assets/${path}`;
const portrait = (name, cls = '') => h('img', { class: cls, src: asset(`guides/${name}.svg`), alt: '', 'aria-hidden': 'true' });

function choice({ icon, label, hint, selected, onClick, id, cls = '' }) {
  return h('button', {
    type: 'button', class: `choice ${selected ? 'selected' : ''} ${cls}`, dataset: { choice: id ?? '' }, 'aria-pressed': selected ? 'true' : null,
    onclick: onClick,
  }, icon ? h('span', { class: 'choice-icon', 'aria-hidden': 'true' }, icon) : null,
  h('span', { class: 'choice-label' }, label), hint ? h('span', { class: 'choice-hint' }, hint) : null);
}

/** Wraps screen content in the standard card with a Back button and optional read-aloud. */
function frame(app, titleKey, content, { back = true, wide = false } = {}) {
  const title = t(titleKey);
  return h('main', { class: 'screen', dataset: { screen: titleKey } },
    h('div', { class: `card ${wide ? 'wide' : ''}` },
      h('header', { class: 'card-head' },
        back ? h('button', { type: 'button', class: 'btn small back', onclick: () => app.back() }, `← ${t('common.back')}`) : h('span'),
        h('h1', { tabindex: '-1', class: 'card-title' }, title),
        app.storage.settings.readAloud ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('common.readAloud'), onclick: () => speak(title) }, '🔊') : h('span')),
      content));
}

export const SCREENS = {
  title(app) {
    const btn = (id, label, cls, fn) => h('button', { type: 'button', class: `btn big ${cls}`, dataset: { action: id }, onclick: fn }, label);
    const weakCount = app.storage.progress.practiceQuestions.length;
    const mode = (id, title, hint, image, cls, fn) => h('button', {
      type: 'button', class: `btn mode-btn ${cls}`, dataset: { action: id }, onclick: fn,
    }, h('img', { src: asset(image), alt: '', 'aria-hidden': 'true' }),
      h('span', {}, h('strong', {}, t(title)), h('small', {}, t(hint))), h('span', { class: 'mode-arrow', 'aria-hidden': 'true' }, '→'));
    return h('main', { class: 'screen title', dataset: { screen: 'title' } },
      h('div', { class: 'title-card' },
        h('header', { class: 'welcome-top' },
          h('div', { class: 'brand-mark' }, h('img', { src: `${import.meta.env.BASE_URL}icon.svg`, alt: '' }), t('design.brand')),
          h('span', { class: 'welcome-note' }, t('design.welcomeNote'))),
        h('div', { class: 'welcome-main' },
          h('div', { class: 'welcome-copy' },
            h('p', { class: 'eyebrow' }, t('design.eyebrow')),
            h('h1', { class: 'logo', tabindex: '-1' }, h('span', {}, t('app.title')), h('small', {}, t('app.subtitle'))),
            h('p', { class: 'tagline' }, t('app.tagline')),
            h('div', { class: 'menu' },
              mode('count', 'menu.count', 'design.countHint', 'items/felt-star.svg', 'primary', () => { app.draft = { ...app.storage.setup, activity: 'count', players: 1, focusedPractice: false }; app.go('countSetup'); }),
              mode('play', 'menu.play', 'design.mathHint', 'items/floating-shape.svg', '', () => { app.draft = { ...app.storage.setup, mode: 'classic', focusedPractice: false }; app.go('players'); }))),
          h('div', { class: 'title-hero' },
            h('img', { class: 'hero-garden hero-zombie', src: asset('garden/panorama.svg'), alt: t('design.heroAlt') }),
            h('p', { class: 'hero-caption' }, t('design.meetGuides')))),
        h('footer', { class: 'welcome-footer' },
          h('nav', { class: 'welcome-links', 'aria-label': t('design.moreWays') },
            btn('practice', t('menu.practice'), '', () => { app.draft = { ...app.storage.setup, mode: 'practice', players: 1, focusedPractice: false }; app.go('difficulty'); }),
            weakCount ? btn('practice-weak', t('menu.practiceWeak', { n: weakCount }), 'weak', () => app.startFocusedPractice()) : null,
            btn('tutorial', t('menu.howTo'), '', () => app.go('tutorial')),
            btn('settings', t('menu.settings'), '', () => app.go('settings')),
            btn('teacher', t('menu.teacher'), '', () => openGate(() => app.go('teacher'))),
            btn('credits', t('menu.credits'), '', () => app.go('credits'))),
          h('p', { class: 'status' }, t('design.localOnly')))));
  },

  tutorial(app) {
    const step = (n, key) => h('li', {}, h('b', {}, String(n)), h('span', {}, t(key)));
    return frame(app, 'tutorial.title', h('div', { class: 'tutorial-card' }, portrait('pip-welcome', 'tutorial-guide'),
      h('p', { class: 'sub' }, t('tutorial.intro')),
      h('ol', { class: 'tutorial-steps' },
        step(1, 'tutorial.step1'), step(2, 'tutorial.step2'), step(3, 'tutorial.step3')),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn big primary', dataset: { action: 'count-tutorial' }, onclick: () => app.startCountTutorial() }, t('count.tutorial.start')),
        h('button', { type: 'button', class: 'btn big', dataset: { action: 'start-tutorial' }, onclick: () => app.startTutorial() }, t('tutorial.start')))));
  },

  players(app) {
    const d = app.draft;
    const pick = (n) => { d.players = n; app.go('difficulty'); };
    return frame(app, 'players.title', h('div', { class: 'choices three' },
      choice({ icon: portrait('bird-1'), label: t('players.one'), hint: t('players.oneHint'), selected: d.players === 1, id: 'players-1', onClick: () => pick(1) }),
      choice({ icon: portrait('bird-2'), label: t('players.two'), hint: t('players.twoHint'), selected: d.players === 2, id: 'players-2', onClick: () => pick(2) }),
      choice({ icon: portrait('bird-3'), label: t('players.four'), hint: t('players.fourHint'), selected: d.players === 4, id: 'players-4', onClick: () => pick(4) })));
  },

  /** Count & Bubble setup: pick the counting range, then Play or Practice starts the round. */
  countSetup(app) {
    const d = app.draft;
    const start = (mode) => { d.mode = mode; d.players = 1; d.activity = 'count'; app.startRound(d); };
    const ranges = h('div', { class: 'chips', role: 'group', 'aria-label': t('count.range') }, COUNT_MAX_OPTIONS.map((n) => h('button', {
      type: 'button', class: `chip ${d.countMax === n ? 'selected' : ''}`, 'aria-pressed': d.countMax === n ? 'true' : 'false', dataset: { countMax: n },
      onclick: (ev) => {
        d.countMax = n;
        ev.currentTarget.parentElement.querySelectorAll('.chip').forEach((c) => {
          const on = Number(c.dataset.countMax) === n; c.classList.toggle('selected', on); c.setAttribute('aria-pressed', String(on));
        });
      },
    }, t(`count.tier${n}`))));
    return frame(app, 'count.title', h('div', { class: 'stack' },
      h('div', { class: 'guide-strip' }, portrait('pip-welcome'), h('p', {}, t('design.countIntro'))),
      h('ol', { class: 'count-instructions' }, ['look', 'count', 'send'].map((key) => h('li', {}, t(`design.step.${key}`)))),
      h('p', { class: 'sub' }, t('count.range')), ranges,
      h('div', { class: 'choices two' },
        choice({ icon: portrait('pip-welcome'), label: t('count.play'), hint: t('count.playHint'), id: 'count-play', onClick: () => start('classic') }),
        choice({ icon: portrait('tilly-welcome'), label: t('count.practice'), hint: t('count.practiceHint'), id: 'count-practice', onClick: () => start('practice') })),
      h('button', { type: 'button', class: 'btn subtle', dataset: { action: 'count-tutorial' }, onclick: () => app.startCountTutorial() }, t('count.tutorial.start'))));
  },

  fourPlayerSize(app) {
    return frame(app, 'players.fourTooSmallTitle', h('div', { class: 'stack four-size-warning' },
      h('p', { class: 'prose' }, t('players.fourTooSmall')),
      h('button', {
        type: 'button', class: 'btn big primary',
        onclick: () => { app.draft.players = 2; app.go('difficulty'); },
      }, t('players.chooseTwo'))));
  },

  difficulty(app) {
    const d = app.draft;
    const next = () => (d.mode === 'practice' ? 'practiceCount' : (d.players === 1 ? 'target' : 'topic'));
    return frame(app, 'difficulty.title', h('div', { class: 'choices three' }, DIFFICULTIES.map((k) => choice({
      icon: portrait(DIFF_ICON[k]), label: t(`difficulty.${k}`), hint: t(`difficulty.${k}Hint`), selected: d.difficulty === k, id: `difficulty-${k}`,
      onClick: () => { d.difficulty = k; app.go(next()); },
    }))));
  },

  target(app) {
    const d = app.draft;
    const entries = [['100', SCORE_TARGETS.quick], ['250', SCORE_TARGETS.standard], ['500', SCORE_TARGETS.long]];
    return frame(app, 'target.title', h('div', { class: 'choices three' }, entries.map(([k, v]) => choice({
      icon: portrait('momo-celebrate'), label: t(`target.${k}`), hint: t('target.points', { n: v }), selected: d.target === v, id: `target-${v}`,
      onClick: () => { d.target = v; app.go('topic'); },
    }))));
  },

  practiceCount(app) {
    const d = app.draft;
    return frame(app, 'practiceCount.title', h('div', { class: 'choices two' }, [10, 20].map((n) => choice({
      icon: portrait('tilly-welcome'), label: t('practiceCount.n', { n }), selected: d.practiceCount === n, id: `count-${n}`,
      onClick: () => { d.practiceCount = n; app.go('topic'); },
    }))));
  },

  topic(app) {
    const d = app.draft;
    const bands = h('div', { class: 'chips', role: 'group', 'aria-label': t('topic.band') }, GRADE_BANDS.map((b) => h('button', {
      type: 'button', class: `chip ${d.band === b ? 'selected' : ''}`, 'aria-pressed': d.band === b ? 'true' : 'false', dataset: { band: b },
      onclick: (ev) => {
        d.band = b;
        ev.currentTarget.parentElement.querySelectorAll('.chip').forEach((c) => {
          const on = c.dataset.band === b; c.classList.toggle('selected', on); c.setAttribute('aria-pressed', String(on));
        });
      },
    }, t(`band.${b}`))));
    const adaptive = h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: d.adaptive ? true : null, onchange: (ev) => { d.adaptive = ev.target.checked; } }),
      h('span', {}, h('b', {}, t('topic.adaptive')), h('small', {}, ` ${t('topic.adaptiveHint')}`)));
    const list = h('div', { class: 'choices topics' }, TOPICS.map((k) => choice({
      icon: TOPIC_ICON[k], label: t(`topic.${k}`), selected: d.topic === k, id: `topic-${k}`,
      onClick: () => {
        d.topic = k;
        if (d.players === 4 && (innerWidth < 1280 || innerHeight < 720)) app.go('fourPlayerSize');
        else app.startRound(d);
      },
    })));
    return frame(app, 'topic.title', h('div', { class: 'stack' },
      h('p', { class: 'sub' }, t('topic.band')), bands, d.players === 1 ? adaptive : null, list), { wide: true });
  },

  credits(app) {
    return frame(app, 'credits.title', h('p', { class: 'prose' }, t('credits.body')));
  },

  settings(app) {
    const s = () => app.storage.settings;
    const set = (patch) => { app.storage.setSettings(patch); app.applySettings(); };
    const toggle = (key, labelKey) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: s()[key] ? true : null, dataset: { setting: key }, onchange: (ev) => set({ [key]: ev.target.checked }) }),
      h('span', {}, t(labelKey)));
    const slider = (key, labelKey) => h('label', { class: 'slider' },
      h('span', {}, t(labelKey)),
      h('input', {
        type: 'range', min: '0', max: '1', step: '0.05', value: String(s()[key]), dataset: { setting: key },
        oninput: (ev) => set({ [key]: Number(ev.target.value) }),
      }));
    const sizes = [[1, 'settings.textNormal'], [1.25, 'settings.textLarge'], [1.5, 'settings.textXL']];
    const sizeChips = h('div', { class: 'chips', role: 'group', 'aria-label': t('settings.textSize') }, sizes.map(([v, k]) => h('button', {
      type: 'button', class: `chip ${s().textScale === v ? 'selected' : ''}`, 'aria-pressed': s().textScale === v ? 'true' : 'false', dataset: { textScale: v },
      onclick: (ev) => {
        set({ textScale: v });
        ev.currentTarget.parentElement.querySelectorAll('.chip').forEach((c) => {
          const on = Number(c.dataset.textScale) === v; c.classList.toggle('selected', on); c.setAttribute('aria-pressed', String(on));
        });
      },
    }, t(k))));
    const status = h('p', { class: 'status', role: 'status' });
    return frame(app, 'settings.title', h('div', { class: 'settings-grid' },
      toggle('musicOn', 'settings.music'), slider('musicVolume', 'settings.musicVolume'),
      toggle('sfxOn', 'settings.sfx'), slider('sfxVolume', 'settings.sfxVolume'),
      toggle('shake', 'settings.shake'), toggle('particles', 'settings.particles'), toggle('haptics', 'settings.haptics'),
      toggle('highContrast', 'settings.highContrast'), toggle('reducedMotion', 'settings.reducedMotion'), toggle('readAloud', 'settings.readAloud'),
      h('div', { class: 'span-2' }, h('p', { class: 'sub' }, t('settings.textSize')), sizeChips),
      h('div', { class: 'span-2' },
        h('button', {
          type: 'button', class: 'btn danger', dataset: { action: 'reset' },
          onclick: () => openGate(() => openConfirm(t('confirm.reset'), () => {
            app.storage.resetAll(); app.applySettings(); status.textContent = t('settings.resetDone'); app.go('settings', { replace: true });
          })),
        }, t('settings.reset')), status)), { wide: true });
  },

  teacher(app) {
    const tc = () => app.storage.teacher;
    const save = (patch) => { app.storage.setTeacher(patch); };
    const custom = (patch) => save({ ...patch, preset: 'custom' });
    const select = (key, options, format = String, parse = Number) => h('select', {
      dataset: { field: key },
      onchange: (ev) => custom({ [key]: ev.target.value === 'auto' ? null : parse(ev.target.value) }),
    }, options.map((o) => h('option', { value: o === null ? 'auto' : String(o), selected: (tc()[key] ?? null) === o ? true : null }, o === null ? t('teacher.auto') : format(o))));
    const field = (labelKey, control) => h('label', { class: 'field' }, h('span', {}, t(labelKey)), control);
    const presets = h('div', { class: 'chips', role: 'group', 'aria-label': t('teacher.preset') }, ['calm', 'classroom', 'fast', 'custom'].map((p) => h('button', {
      type: 'button', class: `chip ${tc().preset === p ? 'selected' : ''}`, dataset: { preset: p }, 'aria-pressed': tc().preset === p ? 'true' : 'false',
      onclick: () => { save({ ...PRESETS[p], preset: p }); app.go('teacher', { replace: true }); },
    }, t(`teacher.${p}`))));
    const ops = h('div', { class: 'chips', role: 'group', 'aria-label': t('teacher.ops') }, OPS.map((o) => {
      const on = tc().enabledOps.includes(o);
      return h('label', { class: 'check inline' },
        h('input', {
          type: 'checkbox', checked: on ? true : null, dataset: { op: o },
          onchange: (ev) => {
            const cur = new Set(tc().enabledOps);
            if (ev.target.checked) cur.add(o); else cur.delete(o);
            if (cur.size === 0) { ev.target.checked = true; return; }
            custom({ enabledOps: OPS.filter((x) => cur.has(x)) });
          },
        }), h('span', {}, t(`op.${o}`)));
    }));
    const sessions = tc() && app.storage.sessions.length
      ? h('ul', { class: 'sessions' }, [...app.storage.sessions].reverse().map((s) => h('li', {}, t(s.kind === 'count' ? 'teacher.countSession' : 'teacher.session', {
        date: s.date, mode: s.mode, topic: s.topic, accuracy: s.accuracy, score: s.score, correct: s.correct, hints: s.hints ?? 0,
      }))))
      : h('p', {}, t('teacher.noSessions'));
    return frame(app, 'teacher.title', h('div', { class: 'stack' },
      h('p', { class: 'sub' }, t('teacher.preset')), presets,
      h('div', { class: 'settings-grid' },
        field('teacher.lives', select('lives', [1, 2, 3, 4, 5, 6, 8, 10])),
        field('teacher.spawn', select('spawnInterval', [null, 1.5, 2, 3, 4, 5, 6])),
        field('teacher.speed', select('fallSpeed', [null, 15, 20, 30, 40, 50, 60])),
        field('teacher.maxNumber', select('maxNumber', [null, 10, 20, 50, 100, 200])),
        field('teacher.target', select('roundTarget', [null, 50, 100, 250, 500, 1000])),
        field('teacher.practiceCount', select('practiceCount', [10, 20])),
        h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: tc().hints ? true : null, dataset: { field: 'hints' }, onchange: (ev) => save({ hints: ev.target.checked }) }),
          h('span', {}, t('teacher.hints')))),
      h('p', { class: 'sub' }, t('teacher.ops')), ops,
      h('p', { class: 'sub' }, t('teacher.sessions')), sessions,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', dataset: { action: 'clear-sessions' }, onclick: () => { app.storage.clearSessions(); app.go('teacher', { replace: true }); } }, t('teacher.clearSessions'))),
      h('p', { class: 'status' }, t('teacher.saved'))), { wide: true });
  },
};
