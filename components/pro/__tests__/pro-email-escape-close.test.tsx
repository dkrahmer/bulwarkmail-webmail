import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import type { Email } from '@/lib/jmap/types';
import { useAuthStore } from '@/stores/auth-store';
import { useEmailStore } from '@/stores/email-store';
import { ProTabFocusContext } from '@/hooks/use-pane-context';

// Escape closes a full-screen message view (a Pro email tab), unless a
// dialog, menu or text field has the key.

const viewerProps = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));
vi.mock('@/components/email/email-viewer', () => ({
  EmailViewer: (props: Record<string, unknown>) => {
    viewerProps.current = props;
    return null;
  },
}));
vi.mock('@/components/error', () => ({
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
  EmailViewerErrorFallback: () => null,
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'en' }));
vi.mock('@/hooks/use-confirm-dialog', () => ({ useConfirmDialog: () => ({ dialogProps: { isOpen: false }, confirm: async () => true }) }));
vi.mock('@/components/ui/confirm-dialog', () => ({ ConfirmDialog: () => null }));

import { ProEmailView } from '../pro-email-tab-body';

const message = (id: string) => ({
  id, threadId: `t-${id}`, mailboxIds: { inbox: true }, keywords: { $seen: true },
  from: [{ email: 'sam@example.org' }], to: [{ email: 'me@example.org' }], subject: 'In the tab',
  receivedAt: '2026-12-01T10:00:00Z', bodyValues: { '1': { value: 'Hi' } },
  textBody: [{ partId: '1', type: 'text/plain' }], htmlBody: [], attachments: [],
}) as unknown as Email;

afterEach(() => {
  document.querySelectorAll('[role="menu"]').forEach((el) => el.remove());
  useEmailStore.setState({ selectedEmail: null, emails: [] } as never);
  useAuthStore.setState({ client: null } as never);
});

function renderSubject(onClose = vi.fn(), focused = true) {
  const client = {
    getEmail: vi.fn(async (id: string) => message(id)),
    getUsername: () => 'me@example.org',
    getAccountId: () => 'a',
  };
  useAuthStore.setState({ client: client as never, activeAccountId: 'login-a' } as never);
  const view = render(
    <ProTabFocusContext.Provider value={focused}>
      <ProEmailView emailId="tab-msg" onClose={onClose} closeOnEscape />
    </ProTabFocusContext.Provider>,
  );
  return { onClose, client, unmount: view.unmount };
}

describe('Escape in a full-screen Pro email tab', () => {
  it('closes the tab when its content is in front', async () => {
    const { onClose, client } = renderSubject();
    await waitFor(() => expect(client.getEmail).toHaveBeenCalled());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does nothing while a menu has the key', async () => {
    const { onClose, client } = renderSubject();
    await waitFor(() => expect(client.getEmail).toHaveBeenCalled());
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    menu.remove();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does nothing when the tab is behind another', async () => {
    const { onClose, client } = renderSubject(vi.fn(), false);
    await waitFor(() => expect(client.getEmail).toHaveBeenCalled());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
