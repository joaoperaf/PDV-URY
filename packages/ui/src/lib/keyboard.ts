const EDITABLE_ROLES = new Set(['textbox', 'combobox', 'searchbox', 'spinbutton']);

function isElementEditable(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;

  const tagName = el.tagName.toLowerCase();
  if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
    return true;
  }

  if (el.isContentEditable) {
    return true;
  }

  if (
    el.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""]',
    )
  ) {
    return true;
  }

  const role = el.getAttribute('role') || el.closest('[role]')?.getAttribute('role');
  if (role && EDITABLE_ROLES.has(role)) {
    return true;
  }

  return false;
}

/**
 * Returns true when a keyboard event originated inside (or focus currently
 * rests on) a text/form input, select, contenteditable node, or ARIA input role.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (target instanceof Element && isElementEditable(target)) {
    return true;
  }
  if (typeof document !== 'undefined' && isElementEditable(document.activeElement)) {
    return true;
  }
  return false;
}

/**
 * Returns true when any modal dialog (`role="dialog"` + `aria-modal="true"`)
 * is actively mounted and visible in the document.
 */
export function hasOpenModalDialog(): boolean {
  if (typeof document === 'undefined') return false;
  const dialogs = document.querySelectorAll<HTMLElement>(
    '[role="dialog"][aria-modal="true"]',
  );
  for (const dialog of dialogs) {
    if (
      !dialog.hasAttribute('hidden') &&
      dialog.getAttribute('aria-hidden') !== 'true'
    ) {
      return true;
    }
  }
  return false;
}
