import type { Email } from '@/lib/jmap/types';
import type { InterfaceLayout, MvInboxType } from '@/stores/settings-state';
import { threadKeyFor } from '@/lib/thread-utils';

/**
 * Mountain View's "Unread first" inbox, as Gmail has it: the newest unread
 * mail in a section of its own above "Everything else", which is the rest
 * of the inbox, read mail only.
 *
 * Both sections live in the one loaded list (`emails` in the email store),
 * since every action on a message looks it up there. The section's rows go
 * first and are named by `UnreadSection.ids`; they are not part of the
 * server order of the main query, so paging leaves them out of its offset.
 */

/** How many unread messages the section shows by default, as in Gmail. */
export const UNREAD_SECTION_SIZE = 25;

/** The sizes Settings offers for the section (#1705). */
export const UNREAD_SECTION_SIZES = [5, 10, 15, 20, 25, 50] as const;

export function isUnreadSectionSize(value: unknown): value is number {
  return (UNREAD_SECTION_SIZES as readonly unknown[]).includes(value);
}

/** The size the section loads: the setting, or the default for a value Settings doesn't offer. */
export function unreadSectionSize(value: unknown): number {
  return isUnreadSectionSize(value) ? value : UNREAD_SECTION_SIZE;
}

/** The main query of the view: what is not in the Unread section. */
export const READ_FILTER: Record<string, unknown> = { hasKeyword: '$seen' };
export const UNREAD_FILTER: Record<string, unknown> = { notKeyword: '$seen' };

export interface UnreadSection {
  /** The folder the section was loaded for. */
  mailboxId: string;
  /** The rows of `emails` that are the section's. */
  ids: Set<string>;
  /** How many unread messages the folder has in all. */
  total: number;
  /** Where in the folder's unread mail the section starts; 0 (or missing) is the newest (#1791). */
  position?: number;
}

/**
 * Where the section starts after a step to newer or older unread mail, or
 * null when there is nothing that way.
 */
export function unreadSectionStep(
  section: Pick<UnreadSection, 'position' | 'total'>,
  size: number,
  direction: 'newer' | 'older',
): number | null {
  const position = section.position ?? 0;
  if (direction === 'newer') return position > 0 ? Math.max(0, position - size) : null;
  return position + size < section.total ? position + size : null;
}

/** A start that still has unread mail after the folder's unread count fell: the last page, else 0. */
export function clampUnreadSectionPosition(position: number, total: number, size: number): number {
  if (position <= 0 || total <= 0) return 0;
  if (position < total) return position;
  return Math.floor((total - 1) / size) * size;
}

export interface UnreadFirstView {
  interfaceLayout: InterfaceLayout;
  mvInboxType: MvInboxType;
  mailboxRole?: string | null;
  /** A search, tag, unified or cross view shows something else than the folder. */
  otherView: boolean;
}

export function isUnreadFirstView(view: UnreadFirstView): boolean {
  return view.interfaceLayout === 'mountain-view'
    && view.mvInboxType === 'unread-first'
    && view.mailboxRole === 'inbox'
    && !view.otherView;
}

/** Two filter fragments ANDed; either may be missing. */
export function andFilters(
  a: Record<string, unknown> | null | undefined,
  b: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return { operator: 'AND', conditions: [a, b] };
}

/** How many rows of the list are the section's, which the main query's offset must not count. */
export function unreadSectionRowCount(emails: Email[], section: UnreadSection | null): number {
  if (!section || section.ids.size === 0) return 0;
  let count = 0;
  for (const email of emails) if (section.ids.has(email.id)) count++;
  return count;
}

/** The section without the rows a page of the main query has just reached, but for the `kept` ones. */
export function withoutReached(
  section: UnreadSection | null,
  reached: Iterable<string>,
  kept?: ReadonlySet<string>,
): UnreadSection | null {
  if (!section) return section;
  let ids: Set<string> | null = null;
  for (const id of reached) {
    if (!section.ids.has(id) || kept?.has(id)) continue;
    ids ??= new Set(section.ids);
    ids.delete(id);
  }
  return ids ? { ...section, ids } : section;
}

/**
 * The section after read state changed for messages in the open inbox list:
 * a message marked read leaves the Unread section at once, and one marked
 * unread joins it, so neither waits for the next refresh.
 */
export function sectionAfterReadChange(
  section: UnreadSection | null,
  ids: Iterable<string>,
  read: boolean,
): UnreadSection | null {
  if (!section) return section;
  let nextIds: Set<string> | null = null;
  let total = section.total;
  for (const id of ids) {
    const current = nextIds ?? section.ids;
    if (read) {
      if (!current.has(id)) continue;
      nextIds ??= new Set(section.ids);
      nextIds.delete(id);
      total = Math.max(0, total - 1);
    } else {
      if (current.has(id)) continue;
      nextIds ??= new Set(section.ids);
      nextIds.add(id);
      total += 1;
    }
  }
  return nextIds ? { ...section, ids: nextIds, total } : section;
}

/**
 * Put a freshly loaded section into the list. Rows of the old section that
 * are gone from it leave the section at once. The open conversation's stay
 * in the list, in Everything else, so every action still finds the mail
 * just read (for example "mark as unread").
 */
export function mergeUnreadSection(
  emails: Email[],
  previous: UnreadSection | null,
  fresh: Email[],
  openThreadKey: string | null,
): { emails: Email[]; ids: Set<string> } {
  const freshIds = new Set(fresh.map((e) => e.id));
  const ids = new Set(freshIds);
  const rest: Email[] = [];
  for (const email of emails) {
    if (freshIds.has(email.id)) continue;
    if (previous?.ids.has(email.id)) {
      if (openThreadKey && threadKeyFor(email) === openThreadKey) rest.push(email);
      continue;
    }
    rest.push(email);
  }
  return { emails: [...fresh, ...rest], ids };
}

/** A section put back together from a list remembered or restored without one: its unread rows. */
export function sectionFromUnreadRows(emails: Email[], mailboxId: string, total?: number): UnreadSection {
  const ids = new Set(emails.filter((e) => !e.keywords?.$seen).map((e) => e.id));
  return { mailboxId, ids, total: Math.max(total ?? 0, ids.size) };
}
