import { beforeEach, describe, expect, it } from 'vitest';
import { useSettingsStore } from '../settings-store';
import { migrateSettings } from '../settings-migrations';

// The inbox is one plain list by default. "Unread first" stays available in
// Settings, and stays on for someone who chose it.

const migrate = (state: Record<string, unknown>, version: number) =>
  migrateSettings(state, version) as unknown as Record<string, unknown>;

describe('inbox type default', () => {
  beforeEach(() => {
    useSettingsStore.getState().resetToDefaults();
  });

  it('is a single list on a fresh install', () => {
    expect(useSettingsStore.getState().mvInboxType).toBe('default');
  });

  it('turns Unread first off for someone who never chose it', () => {
    expect(migrate({ mvInboxType: 'unread-first', explicitSettings: [] }, 17).mvInboxType).toBe('default');
    expect(migrate({ mvInboxType: 'unread-first' }, 7).mvInboxType).toBe('default');
  });

  it('keeps Unread first that the user chose', () => {
    const out = migrate({ mvInboxType: 'unread-first', explicitSettings: ['mvInboxType'] }, 17);
    expect(out.mvInboxType).toBe('unread-first');
  });

  it('turns Unread first off in a server copy or export from an older build', () => {
    const store = useSettingsStore.getState();
    expect(store.importSettings(JSON.stringify({ mvInboxType: 'unread-first', explicitSettings: [] }))).toBe(true);
    expect(useSettingsStore.getState().mvInboxType).toBe('default');

    expect(store.importSettings(JSON.stringify({ mvInboxType: 'unread-first', explicitSettings: ['mvInboxType'] }))).toBe(true);
    expect(useSettingsStore.getState().mvInboxType).toBe('unread-first');
  });
});
