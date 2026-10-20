import { h } from './dom.js';
import { t } from './i18n.js';

/**
 * Screen-reader description of the objects on the tray. It is a plain group of spans (not a list), so
 * assistive tech reads each object without announcing the total: the child still has to count.
 */
export function createCountingA11y() {
  const el = h('div', { class: 'sr-only', role: 'group', 'aria-label': t('count.a11yGroup'), dataset: { countObjects: '' } });
  let current = '';
  return {
    el,
    sync(round) {
      const group = round.group;
      const id = group?.id ?? '';
      if (id === current) return;
      current = id;
      el.replaceChildren(...(group ? group.items.map(() => h('span', {}, t(`count.object.${group.objectType}`))) : []));
    },
  };
}
