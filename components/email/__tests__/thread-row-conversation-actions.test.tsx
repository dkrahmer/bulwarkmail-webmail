import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useEmailStore } from '@/stores/email-store';
import { useAuthStore } from '@/stores/auth-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useAccountStore } from '@/stores/account-store';
import { usePolicyStore } from '@/stores/policy-store';
import type { Email, Mailbox } from '@/lib/jmap/types';

// The rule (components/mail/use-email-actions.ts): an action on a
// conversation row acts on the messages the row holds. Every way into a
// conversation row of three messages (hover buttons, swipe, menu) hands
// the list's handler the newest message and all three. Archive and Spam
// handed over the newest alone; the page then acted on one message.

vi.mock('@/stores/toast-store', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/plugins/plugin-slot', () => ({ PluginSlot: () => null }));
vi.mock('@/hooks/use-email-drag', () => ({ useEmailDrag: () => ({ dragHandlers: {}, isDragging: false }) }));
vi.mock('@/components/ui/avatar', () => ({ Avatar: () => null }));
// The swipe's actions, as the conversation row hands them to the gesture.
const swipe = vi.hoisted(() => ({ run: {} as Record<string, (() => void) | undefined> }));
vi.mock('@/components/email/list-row-parts', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/components/email/list-row-parts')>();
  return {
    ...real,
    useRowSwipe: (options: Parameters<typeof real.useRowSwipe>[0]) => {
      swipe.run = options.run;
      return real.useRowSwipe(options);
    },
  };
});

const { EmailList } = await import('../email-list');

const initial = useEmailStore.getState();
const initialAccounts = useAccountStore.getState();
const folder = (id: string, role: string) => ({ id, name: id, role, accountId: 'c',
  totalEmails: 3, unreadEmails: 0, totalThreads: 1, unreadThreads: 0,
  myRights: { mayReadItems: true, mayAddItems: true, mayRemoveItems: true, maySetKeywords: true } } as Mailbox);
const folders = [folder('inbox', 'inbox'), folder('archive', 'archive'), folder('junk', 'junk')];

const mail = (id: string, hour: number, where = 'inbox'): Email => ({
  id, threadId: 't1', blobId: `b-${id}`, mailboxIds: { [where]: true }, keywords: { $seen: false, $flagged: true, $pinned: true },
  subject: 'Planning', receivedAt: `2026-10-01T0${hour}:00:00Z`, from: [{ email: 'someone@example.invalid' }], size: 1, hasAttachment: false,
} as Email);
const row = (where = 'inbox') => [mail('m3', 9, where), mail('m2', 8, where), mail('m1', 7, where)];

beforeEach(() => {
  useAuthStore.setState({ activeAccountId: 'test', client: { getAccountId: () => 'c', getSieveAccountId: () => null, getCapabilities: () => ({}) }, getClientForAccount: () => undefined } as never);
  usePolicyStore.setState({ demoFeatureOverrides: { archiveActionEnabled: true } } as never);
  useSettingsStore.setState({
    interfaceLayout: 'default', disableThreading: false, hoverActions: ['delete', 'star', 'markRead', 'archive', 'spam'],
    swipeRightAction: 'archive', swipeLeftAction: 'delete',
    emailKeywords: [{ id: 'work', label: 'Work', color: 'blue' }], nestedTags: false,
  } as never);
  useEmailStore.setState(initial, true);
  useAccountStore.setState(initialAccounts, true);
  swipe.run = {};
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(600);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const height = this.hasAttribute('data-index') ? 60 : 300;
    return { x: 0, y: 0, width: 600, height, top: 0, left: 0, right: 600, bottom: height, toJSON: () => ({}) } as DOMRect;
  });
});
afterEach(() => { vi.restoreAllMocks(); });

type Handlers = Record<string, ReturnType<typeof vi.fn>>;
function setup(where = 'inbox') {
  const emails = row(where);
  useEmailStore.setState({ emails, mailboxes: folders, selectedMailbox: where, totalEmails: 3 });
  const handlers: Handlers = {
    onDelete: vi.fn(), onArchive: vi.fn(), onMarkAsSpam: vi.fn(), onUndoSpam: vi.fn(), onMarkAsRead: vi.fn(),
    onToggleStar: vi.fn(), onTogglePinned: vi.fn(), onSetTag: vi.fn(), onMoveToMailbox: vi.fn(),
  };
  const { container } = render(<EmailList emails={emails} {...handlers} />);
  const conversation = container.querySelector('[data-thread-keys]') as HTMLElement;
  return { handlers, conversation };
}

/** The messages a handler was handed, whatever its argument order. */
function handedOver(handler: ReturnType<typeof vi.fn>): string[] {
  expect(handler).toHaveBeenCalledTimes(1);
  const list = handler.mock.calls[0].find((arg: unknown) => Array.isArray(arg)) as Email[] | undefined;
  return (list ?? []).map((e) => e.id).sort();
}
const ALL = ['m1', 'm2', 'm3'];

// Entry point, action, handler, what to do.
const TABLE: Array<[string, string, string, (ctx: { conversation: HTMLElement }) => void, string?]> = [
  ['hover', 'delete', 'onDelete', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-delete')); }],
  ['hover', 'archive', 'onArchive', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-archive')); }],
  ['hover', 'spam', 'onMarkAsSpam', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-spam')); }],
  ['hover', 'not spam', 'onUndoSpam', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-spam')); }, 'junk'],
  ['hover', 'mark read', 'onMarkAsRead', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-markRead')); }],
  ['hover', 'star', 'onToggleStar', ({ conversation }) => { fireEvent.pointerOver(conversation); fireEvent.click(screen.getByTestId('hover-action-star')); }],
  ['swipe', 'archive', 'onArchive', () => swipe.run.archive?.()],
  ['swipe', 'delete', 'onDelete', () => swipe.run.delete?.()],
  ['swipe', 'spam', 'onMarkAsSpam', () => swipe.run.spam?.()],
  ['swipe', 'mark read', 'onMarkAsRead', () => swipe.run.markRead?.()],
  ['swipe', 'star', 'onToggleStar', () => swipe.run.star?.()],
  ['menu', 'delete', 'onDelete', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-delete')); }],
  ['menu', 'archive', 'onArchive', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByRole('menuitem', { name: /^archive/ })); }],
  ['menu', 'spam', 'onMarkAsSpam', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-spam')); }],
  ['menu', 'not spam', 'onUndoSpam', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-not-spam')); }, 'junk'],
  ['menu', 'mark read', 'onMarkAsRead', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-mark-read')); }],
  ['menu', 'star', 'onToggleStar', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-unstar')); }],
  ['menu', 'pin', 'onTogglePinned', ({ conversation }) => { fireEvent.contextMenu(conversation); fireEvent.click(screen.getByTestId('ctx-more')); fireEvent.click(screen.getByRole('menuitem', { name: /^unpin/ })); }],
];

describe('a conversation row of three messages', () => {
  it.each(TABLE)('%s %s hands over the messages the row holds', (_entry, _action, handler, act, where) => {
    const { handlers, conversation } = setup(where);
    act({ conversation });
    expect(handedOver(handlers[handler])).toEqual(ALL);
  });
});

describe('Mountain View row reply buttons', () => {
  it.each([
    ['reply', 'onReply'],
    ['reply-all', 'onReplyAll'],
    ['forward', 'onForward'],
  ])('%s acts on the newest message and does not select the row', (button, handler) => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' } as never);
    const emails = row();
    useEmailStore.setState({ emails, mailboxes: folders, selectedMailbox: 'inbox', totalEmails: 3 });
    const onEmailSelect = vi.fn();
    const onTick = vi.fn();
    const onEmailDoubleClick = vi.fn();
    const handlers: Handlers = {
      onReply: vi.fn(), onReplyAll: vi.fn(), onForward: vi.fn(),
      onEmailSelect, onTick, onEmailDoubleClick,
    };
    const { container } = render(<EmailList emails={emails} {...handlers} />);
    const conversation = container.querySelector('[data-thread-keys]') as HTMLElement;
    fireEvent.pointerOver(conversation);
    fireEvent.click(screen.getByTestId(`hover-action-${button}`));
    expect(handlers[handler]).toHaveBeenCalledTimes(1);
    expect(handlers[handler].mock.calls[0][0].id).toBe('m3');
    expect(onEmailSelect).not.toHaveBeenCalled();
    expect(onTick).not.toHaveBeenCalled();
    expect(onEmailDoubleClick).not.toHaveBeenCalled();
  });

  it('single message row reply button calls its message handler and does not select the row', () => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' } as never);
    const solo = mail('solo', 9);
    useEmailStore.setState({ emails: [solo], mailboxes: folders, selectedMailbox: 'inbox', totalEmails: 1 });
    const onReply = vi.fn();
    const onEmailSelect = vi.fn();
    const onTick = vi.fn();
    const { container } = render(<EmailList emails={[solo]} onReply={onReply} onReplyAll={vi.fn()} onForward={vi.fn()} onEmailSelect={onEmailSelect} onTick={onTick} />);
    fireEvent.pointerOver(container.querySelector('[data-menu-row]') as HTMLElement);
    fireEvent.click(screen.getByTestId('hover-action-reply'));
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(onReply.mock.calls[0][0].id).toBe('solo');
    expect(onEmailSelect).not.toHaveBeenCalled();
    expect(onTick).not.toHaveBeenCalled();
  });

  it('shows no reply buttons on a draft row', () => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' } as never);
    const draft = { ...mail('d1', 9), keywords: { $draft: true } } as Email;
    useEmailStore.setState({ emails: [draft], mailboxes: folders, selectedMailbox: 'inbox', totalEmails: 1 });
    const { container } = render(<EmailList emails={[draft]} onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} />);
    const rowEl = container.querySelector('[data-menu-row]') as HTMLElement;
    fireEvent.pointerOver(rowEl);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
  });

  it('shows no reply buttons on a scheduled row', () => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' } as never);
    const scheduled = { ...mail('s1', 9), isScheduled: true, keywords: {} } as Email;
    useEmailStore.setState({ emails: [scheduled], mailboxes: folders, selectedMailbox: 'inbox', totalEmails: 1 });
    const { container } = render(<EmailList emails={[scheduled]} onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} />);
    const rowEl = container.querySelector('[data-menu-row]') as HTMLElement;
    fireEvent.pointerOver(rowEl);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
  });
});
