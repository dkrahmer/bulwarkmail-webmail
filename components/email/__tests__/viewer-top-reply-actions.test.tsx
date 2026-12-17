import { render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Email, Mailbox } from '@/lib/jmap/types';
import { useSettingsStore } from '@/stores/settings-store';

// In a message window Reply / Reply all / Forward sit on the top toolbar, also
// in Mountain View, and the row under the message is not shown.

vi.mock('@/hooks/use-media-query', () => ({
  useDeviceDetection: () => ({ isMobile: false, isTablet: false, isDesktop: true }),
  useMediaQuery: () => false,
}));
vi.mock('@/components/tour/tour-provider', () => ({
  useTour: () => ({ activeTour: null, startTour: vi.fn(), endTour: vi.fn(), registerStep: vi.fn() }),
}));
vi.mock('@/components/plugins/plugin-slot', () => ({ PluginSlot: () => null }));
vi.mock('@/hooks/use-plugin-slot-offers', () => ({ usePluginSlotOffers: () => [] }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const { EmailViewer } = await import('../email-viewer');

const mailboxes = [{ id: 'inbox', name: 'Inbox', role: 'inbox', parentId: null, myRights: { mayAddItems: true } }] as unknown as Mailbox[];
const email = {
  id: 'e1', blobId: 'b1', threadId: 't1', mailboxIds: { inbox: true }, keywords: { $seen: true },
  from: [{ name: 'Alice', email: 'alice@example.com' }], to: [{ email: 'bob@example.com' }],
  subject: 'Hello', receivedAt: '2026-01-01T00:00:00Z', preview: 'Hello', hasAttachment: false,
  size: 100, textBody: [{ partId: '1', type: 'text/plain' }], htmlBody: [], attachments: [],
  bodyValues: { '1': { value: 'Hello Bob', isTruncated: false } },
} as unknown as Email;

const original = { interfaceLayout: useSettingsStore.getState().interfaceLayout };

afterEach(() => {
  useSettingsStore.setState({ interfaceLayout: original.interfaceLayout });
});

describe('reply actions in a message window', () => {
  it('puts Reply / Reply all / Forward on top in Mountain View and hides the bottom row', () => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' });
    const { container } = render(
      <EmailViewer email={email} mailboxes={mailboxes} selectedMailbox="inbox" currentMailboxRole="inbox"
        onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} topReplyActions />,
    );

    const toolbar = container.querySelector<HTMLElement>('[data-viewer-top-toolbar]')!;
    expect(within(toolbar).getAllByRole('button', { name: /^reply\b/ }).length).toBeGreaterThan(0);
    expect(within(toolbar).getAllByRole('button', { name: /^reply_all\b/ }).length).toBeGreaterThan(0);
    expect(within(toolbar).getAllByRole('button', { name: /^forward\b/ }).length).toBeGreaterThan(0);
    expect(container.querySelector('[data-mv-reply-row]')).toBeNull();
  });

  it('keeps the bottom row in Mountain View without top reply actions', () => {
    useSettingsStore.setState({ interfaceLayout: 'mountain-view' });
    const { container } = render(
      <EmailViewer email={email} mailboxes={mailboxes} selectedMailbox="inbox" currentMailboxRole="inbox"
        onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} />,
    );

    const toolbar = container.querySelector<HTMLElement>('[data-viewer-top-toolbar]')!;
    expect(container.querySelector('[data-mv-reply-row]')).not.toBeNull();
    expect(within(toolbar).queryAllByRole('button', { name: /^reply\b/ })).toHaveLength(0);
  });
});
