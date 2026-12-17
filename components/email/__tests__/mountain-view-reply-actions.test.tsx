import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email } from '@/lib/jmap/types';
import { useSettingsStore } from '@/stores/settings-store';
import { EmailHoverActions } from '../email-hover-actions';

vi.mock('@/components/plugins/plugin-actions', () => ({
  PluginActions: () => null,
  usePluginActions: () => [],
  useMessageActionTarget: () => ({ accountKind: 'personal', keywords: [] }),
  useRowActionTarget: (target: unknown) => target,
}));
const media = vi.hoisted(() => ({ mobile: false }));
vi.mock('@/hooks/use-media-query', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/use-media-query')>();
  return { ...real, useIsMobile: () => media.mobile };
});

const email = { id: 'e1', keywords: { $seen: true }, mailboxIds: { inbox: true } } as unknown as Email;

beforeEach(() => {
  media.mobile = false;
  useSettingsStore.setState({
    hoverActions: ['delete', 'star', 'markRead', 'archive'],
    interfaceLayout: 'mountain-view',
    hoverActionsMode: 'inline',
  } as never);
});

describe('Mountain View row reply buttons', () => {
  it('puts Reply, Reply all and Forward first in the strip and calls their handlers', () => {
    const rowClick = vi.fn();
    const rowDoubleClick = vi.fn();
    const onReply = vi.fn();
    const onReplyAll = vi.fn();
    const onForward = vi.fn();
    render(
      <div onClick={rowClick} onDoubleClick={rowDoubleClick}>
        <EmailHoverActions
          email={email}
          onReply={onReply}
          onReplyAll={onReplyAll}
          onForward={onForward}
          onDelete={vi.fn()}
          onMarkAsRead={vi.fn()}
          onArchive={vi.fn()}
        />
      </div>,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons.slice(0, 3).map((button) => button.getAttribute('aria-label'))).toEqual(['reply', 'reply_all', 'forward']);
    expect(screen.getByTestId('hover-action-reply').getAttribute('title')).toBe('reply');
    expect(screen.getByTestId('hover-action-reply-all').getAttribute('title')).toBe('reply_all');
    expect(screen.getByTestId('hover-action-forward').getAttribute('title')).toBe('forward');

    fireEvent.click(screen.getByTestId('hover-action-reply'));
    fireEvent.click(screen.getByTestId('hover-action-reply-all'));
    fireEvent.click(screen.getByTestId('hover-action-forward'));
    fireEvent.doubleClick(screen.getByTestId('hover-action-reply'));
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(onReplyAll).toHaveBeenCalledTimes(1);
    expect(onForward).toHaveBeenCalledTimes(1);
    expect(rowClick).not.toHaveBeenCalled();
    expect(rowDoubleClick).not.toHaveBeenCalled();
  });

  it('shows them only in Mountain View', () => {
    useSettingsStore.setState({ interfaceLayout: 'default' } as never);
    render(<EmailHoverActions email={email} onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} />);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
    expect(screen.queryByTestId('hover-action-reply-all')).toBeNull();
    expect(screen.queryByTestId('hover-action-forward')).toBeNull();
  });

  it('hides them on drafts and scheduled messages', () => {
    const props = { onReply: vi.fn(), onReplyAll: vi.fn(), onForward: vi.fn() };
    const { rerender } = render(<EmailHoverActions email={{ ...email, keywords: { $draft: true } } as Email} {...props} />);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
    expect(screen.getByTestId('hover-action-delete')).toBeTruthy();
    rerender(<EmailHoverActions email={{ ...email, isScheduled: true } as Email} {...props} />);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
  });

  it('hides them on phones', () => {
    media.mobile = true;
    render(<EmailHoverActions email={email} onReply={vi.fn()} onReplyAll={vi.fn()} onForward={vi.fn()} />);
    expect(screen.queryByTestId('hover-action-reply')).toBeNull();
  });
});
