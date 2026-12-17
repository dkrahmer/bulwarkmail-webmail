import type { MessageDoubleClick } from '@/stores/settings-state';

/**
 * Whether a double-click on a message in the list opens it in a window of
 * its own (#1814): only where that is on offer and not on a phone. The
 * desktop app follows its own switch (Settings > desktop windows),
 * everywhere else the Reading setting "Double-click a message".
 */
export function doubleClickOpensWindow(opts: {
  canOpenWindow: boolean;
  isMobile: boolean;
  desktopApp: boolean;
  desktopOpenOnDoubleClick: boolean;
  messageDoubleClick: MessageDoubleClick;
}): boolean {
  if (!opts.canOpenWindow || opts.isMobile) return false;
  return opts.desktopApp ? opts.desktopOpenOnDoubleClick : opts.messageDoubleClick === 'new-window';
}

/**
 * Whether a click on a message row selects it like a desktop app: only when
 * double-click opens a new window and the list is not an embedded Pro tab.
 */
export function rowsSelectOnClick(opts: {
  windowDoubleClick: boolean;
  embedded: boolean;
}): boolean {
  return opts.windowDoubleClick && !opts.embedded;
}

/**
 * Whether a single click on a message row opens it in the reading pane.
 * When double-click is set to open a new window (and the row is not in an
 * embedded Pro tab), single-click opening is off: only double-click acts.
 */
export function singleClickOpensMessage(opts: {
  windowDoubleClick: boolean;
  embedded: boolean;
}): boolean {
  return !rowsSelectOnClick(opts);
}
