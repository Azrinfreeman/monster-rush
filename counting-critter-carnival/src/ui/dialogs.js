import { h } from './dom.js';
import { t } from './i18n.js';

let host = null;
export function setDialogHost(el) { host = el; }

/**
 * Accessible modal: focus moves in, Tab is trapped, Escape closes (when dismissible),
 * and focus returns to the previously focused element.
 */
export function openModal({ title, body, actions = [], dismissible = true, onClose, className = '' }) {
  const previous = document.activeElement;
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const buttons = actions.map((a) => h('button', {
    type: 'button', class: `btn ${a.primary ? 'primary' : ''}`, dataset: { action: a.id ?? '' },
    onclick: () => { if (a.onClick?.() !== false) close(); },
  }, a.label));
  const card = h('div', { class: `dialog ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    h('h2', { id: titleId }, title),
    body ? h('div', { class: 'dialog-body' }, body) : null,
    buttons.length ? h('div', { class: 'dialog-actions' }, buttons) : null);
  const backdrop = h('div', { class: 'backdrop' }, card);
  let closed = false;

  function close(silent = false) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    backdrop.remove();
    if (previous && previous.isConnected) previous.focus?.();
    if (!silent) onClose?.();
  }

  function onKey(ev) {
    if (ev.key === 'Escape' && dismissible) { ev.preventDefault(); ev.stopPropagation(); close(); return; }
    if (ev.key !== 'Tab') return;
    const f = card.querySelectorAll('button, input, select, [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    const first = f[0];
    const lastEl = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); lastEl.focus(); }
    else if (!ev.shiftKey && document.activeElement === lastEl) { ev.preventDefault(); first.focus(); }
  }

  document.addEventListener('keydown', onKey, true);
  host.append(backdrop);
  (card.querySelector('[data-action][class*="primary"]') ?? card.querySelector('button, input'))?.focus();
  return { close, el: card };
}

/** Arithmetic gate for adult-only areas. No password system. */
export function openGate(onPass) {
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 4 + Math.floor(Math.random() * 6);
  const input = h('input', {
    type: 'text', inputmode: 'numeric', pattern: '[0-9]*', class: 'gate-input', autocomplete: 'off', 'aria-label': t('gate.answer'),
  });
  const msg = h('p', { class: 'gate-msg', role: 'status' });
  const check = () => {
    if (Number(input.value.trim()) === a * b) { modal.close(true); onPass(); return false; }
    msg.textContent = t('gate.wrong');
    input.select();
    return false;
  };
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); check(); } });
  const modal = openModal({
    title: t('gate.title'),
    body: [h('p', {}, t('gate.question', { q: `${a} × ${b}` })), input, msg],
    actions: [{ id: 'gate-go', label: t('gate.go'), primary: true, onClick: check }, { id: 'gate-cancel', label: t('common.cancel') }],
  });
  input.focus();
  return modal;
}

export function openConfirm(message, onYes) {
  return openModal({
    title: t('gate.title'),
    body: h('p', {}, message),
    actions: [
      { id: 'confirm-yes', label: t('common.confirm'), primary: true, onClick: () => { onYes(); } },
      { id: 'confirm-no', label: t('common.cancel') },
    ],
  });
}
