import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email, Mailbox } from '@/lib/jmap/types';
import { useSettingsStore } from '@/stores/settings-store';
import { useEmailStore } from '@/stores/email-store';
import { useAuthStore } from '@/stores/auth-store';
import { MvListToolbar } from '../mv-list-toolbar';

const rights = {
  mayReadItems: true, mayAddItems: true, mayRemoveItems: true, maySetSeen: true,
  maySetKeywords: true, mayCreateChild: true, mayRename: true, mayDelete: true, maySubmit: true,
};

const mailbox = (id: string, name: string, role?: string): Mailbox =>
  ({ id, name, role, sortOrder: 0, totalEmails: 0, unreadEmails: 0, totalThreads: 0,
     unreadThreads: 0, isSubscribed: true, myRights: rights }) as Mailbox;

const message = (id: string, threadId: string, receivedAt: string, keywords: Record<string, boolean> = {}): Email =>
  ({ id, threadId, receivedAt, keywords, mailboxIds: { inbox: true } }) as unknown as Email;

const mailboxes = [mailbox('inbox', 'Inbox', 'inbox')];

beforeEach(() => {
  useAuthStore.setState({ client: {} as never } as never);
  useSettingsStore.setState({ disableThreading: false } as never);
  useEmailStore.setState({
    emails: [],
    mailboxes,
    selectedMailbox: 'inbox',
    selectedEmailKeys: new Set(),
    isUnifiedView: false,
    unifiedRole: null,
  } as never);
});

describe('Mountain View top toolbar reply actions', () => {
  it('shows Reply, Reply all and Forward for one selected conversation and targets its newest message', () => {
    const older = message('old', 't1', '2026-12-16T10:00:00Z');
    const newer = message('new', 't1', '2026-12-17T10:00:00Z');
    useEmailStore.setState({
      emails: [newer, older],
      selectedEmailKeys: new Set(['new', 'old']),
    } as never);
    const onReply = vi.fn();
    const onReplyAll = vi.fn();
    const onForward = vi.fn();
    render(
      <MvListToolbar
        loadedCount={2}
        onRefresh={() => {}}
        onReply={onReply}
        onReplyAll={onReplyAll}
        onForward={onForward}
      />,
    );

    expect(screen.getByLabelText('reply')).toBeInTheDocument();
    expect(screen.getByLabelText('reply_all')).toBeInTheDocument();
    expect(screen.getByLabelText('forward')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('reply'));
    fireEvent.click(screen.getByLabelText('reply_all'));
    fireEvent.click(screen.getByLabelText('forward'));
    expect(onReply.mock.calls[0][0].id).toBe('new');
    expect(onReplyAll.mock.calls[0][0].id).toBe('new');
    expect(onForward.mock.calls[0][0].id).toBe('new');
  });

  it('shows no reply buttons with no selection', () => {
    useEmailStore.setState({ emails: [message('a', 't1', '2026-12-17T10:00:00Z')] } as never);
    render(
      <MvListToolbar
        loadedCount={1}
        onRefresh={() => {}}
        onReply={vi.fn()}
        onReplyAll={vi.fn()}
        onForward={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText('reply')).toBeNull();
    expect(screen.queryByLabelText('reply_all')).toBeNull();
    expect(screen.queryByLabelText('forward')).toBeNull();
  });

  it('shows no reply buttons when several conversations are selected', () => {
    const a = message('a', 't1', '2026-12-17T10:00:00Z');
    const b = message('b', 't2', '2026-12-16T10:00:00Z');
    useEmailStore.setState({ emails: [a, b], selectedEmailKeys: new Set(['a', 'b']) } as never);
    render(
      <MvListToolbar
        loadedCount={2}
        onRefresh={() => {}}
        onReply={vi.fn()}
        onReplyAll={vi.fn()}
        onForward={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText('reply')).toBeNull();
    expect(screen.queryByLabelText('reply_all')).toBeNull();
    expect(screen.queryByLabelText('forward')).toBeNull();
  });

  it('shows no reply buttons for a selected draft or scheduled message', () => {
    const props = { loadedCount: 1, onRefresh: () => {}, onReply: vi.fn(), onReplyAll: vi.fn(), onForward: vi.fn() };
    const draft = message('d1', 'd1', '2026-12-17T10:00:00Z', { $draft: true });
    useEmailStore.setState({ emails: [draft], selectedEmailKeys: new Set(['d1']) } as never);
    const { rerender } = render(<MvListToolbar {...props} />);
    expect(screen.queryByLabelText('reply')).toBeNull();

    const scheduled = { ...message('s1', 's1', '2026-12-17T10:00:00Z'), isScheduled: true } as Email;
    act(() => { useEmailStore.setState({ emails: [scheduled], selectedEmailKeys: new Set(['s1']) } as never); });
    rerender(<MvListToolbar {...props} />);
    expect(screen.queryByLabelText('reply')).toBeNull();
  });
});
