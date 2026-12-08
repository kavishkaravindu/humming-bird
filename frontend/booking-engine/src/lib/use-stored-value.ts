'use client';

/**
 * Read a localStorage key from a component without a hydration mismatch and
 * without a setState inside an effect body.
 *
 * WHY THIS EXISTS
 *   The pattern it replaces was written a dozen times across the booking flow:
 *
 *     const [camp, setCamp] = useState('');
 *     useEffect(() => { setCamp(localStorage.getItem('selectedCamp') || ''); }, []);
 *
 *   That is correct — localStorage does not exist during SSR, so the value
 *   cannot be read in a useState initialiser without the server and the client
 *   rendering different HTML — but it costs a second render pass on every mount,
 *   and `react-hooks/set-state-in-effect` reports it, because the effect body
 *   assigns state synchronously.
 *
 *   useSyncExternalStore is React's own answer to exactly this. getServerSnapshot
 *   is used for SSR *and* for the hydration render, so the first paint matches
 *   the server byte for byte; React then reads getSnapshot and re-renders only if
 *   it differs. Same two-phase behaviour, no setState in an effect, one less
 *   piece of state to keep in sync.
 *
 * CROSS-TAB UPDATES
 *   Subscribing to `storage` means a second tab changing the booking also
 *   updates this one. The old effects read once on mount and never again. That
 *   is a deliberate improvement, not an accident: the funnel shares one
 *   localStorage across tabs, and SelectionClient already carries a comment
 *   about the damage a second tab in a different camp can do.
 *
 *   `storage` does NOT fire in the tab that performed the write, so a component
 *   that writes a key it also reads through this hook must call
 *   `writeStoredValue` rather than localStorage.setItem directly, or hold its
 *   own state for the local edit.
 */

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

/** Server and hydration render: nothing is known yet, same as the old initial state. */
function getServerSnapshot(): string | null {
  return null;
}

/**
 * Current raw string value of `key`, or null on the server, during hydration,
 * when the key is unset, or when storage is unavailable (Safari private mode
 * throws on access rather than returning null).
 */
export function useStoredValue(key: string): string | null {
  const getSnapshot = useCallback(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }, [key]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * false on the server and during the hydration render, true from the first
 * client render after that.
 *
 * For the case where "the key is absent" and "we have not read storage yet" have
 * to be told apart — a first-time visitor with no consent record looks identical
 * to a pre-hydration read, and one of those must show the cookie banner while
 * the other must not.
 */
export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * Write a key and notify every useStoredValue subscriber in THIS tab.
 * localStorage.setItem alone would not: `storage` only fires in other tabs.
 */
export function writeStoredValue(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}
