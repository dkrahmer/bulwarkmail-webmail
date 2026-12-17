/**
 * "Always write messages in a new window" in the desktop app (Settings > Desktop app, or the
 * ComposeInNewWindow policy): a composer about to open in the main window, inline or as a
 * Pro tab, opens in a window of its own instead.
 */

import { composeInWindowNow } from '@/lib/desktop/preferences';
import { useAuthStore } from '@/stores/auth-store';
import type { ComposePopoutPayload } from './compose-payload';
import { openComposerWindow } from './open';
import { composerPopoutsAvailable, hasDesktopWindows, popoutsAvailable } from './support';
import { isPopoutWindow } from './window-role';

/** The setting is on, and this window can hand a composer to another. */
export function composeInWindowHere(): boolean {
  if (!hasDesktopWindows() || !popoutsAvailable() || isPopoutWindow()) return false;
  // The demo's client has no session a window could share.
  if (useAuthStore.getState().isDemoMode) return false;
  return composeInWindowNow();
}

/**
 * Whether Reply, Reply all and Forward open in a composer window here. The
 * desktop app's "Always write messages in a new window" setting still applies.
 * Elsewhere, the Reading setting "Double-click a message: Open in a new
 * window" puts replies and forwards in their own window too.
 */
export function replyComposerInWindowHere(opts: {
  windowMode: boolean;
  embedded: boolean;
  isMobile: boolean;
}): boolean {
  if (composeInWindowHere()) return true;
  if (!opts.windowMode || opts.embedded || opts.isMobile) return false;
  if (!composerPopoutsAvailable() || isPopoutWindow()) return false;
  if (useAuthStore.getState().isDemoMode) return false;
  return true;
}

/**
 * Whether a new message opens in a browser pop-up composer window: in a
 * normal desktop browser tab with the Reading setting "Double-click a
 * message: Open in a new window" on. The desktop app's own handling (its
 * setting and Pro tabs) keeps its existing path.
 */
export function newMessageComposerInWindowHere(opts: {
  windowMode: boolean;
  embedded: boolean;
  isMobile: boolean;
}): boolean {
  if (!opts.windowMode || opts.embedded || opts.isMobile) return false;
  if (hasDesktopWindows() || isPopoutWindow()) return false;
  if (!composerPopoutsAvailable()) return false;
  if (useAuthStore.getState().isDemoMode) return false;
  return true;
}

/**
 * Opens the composer in its own window. False when it should open here: the setting is
 * off, or no window opened. True means a window took it; should the window not show it
 * after all, `notShown` runs, and the caller opens it here then.
 */
export function openComposerInWindow(
  payload: ComposePopoutPayload,
  { localAccountId, notShown }: { localAccountId?: string | null; notShown: () => void },
): boolean {
  if (!composeInWindowHere()) return false;
  const target = openComposerWindow(localAccountId ?? useAuthStore.getState().activeAccountId);
  if (!target) return false;
  void target.handOver(payload).then((shown) => {
    if (shown) return;
    target.cancel();
    notShown();
  });
  return true;
}
