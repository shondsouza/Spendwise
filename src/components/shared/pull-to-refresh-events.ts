import { useEffect, useRef } from "react";

/**
 * Pull-to-refresh for client-rendered pages.
 *
 * `router.refresh()` only re-renders server components, so pages that load
 * their data in `useEffect` must reload it themselves. The pull dispatches
 * this window event; a page opts in with one line:
 *
 *   useRefreshListener(fetchExpenses);
 *
 * If the loader returns a promise, the spinner stays up until it settles.
 */
export const REFRESH_EVENT = "spendwise:refresh";

interface RefreshEventDetail {
  waitUntil: (work: Promise<unknown>) => void;
}

/** Ask every subscribed page to reload; resolves once all loaders have settled. */
export async function requestDataRefresh(target: EventTarget = window): Promise<void> {
  const pending: Promise<unknown>[] = [];
  target.dispatchEvent(
    new CustomEvent<RefreshEventDetail>(REFRESH_EVENT, {
      detail: { waitUntil: (work) => pending.push(work) },
    })
  );
  await Promise.allSettled(pending);
}

/** Run `callback` on every pull. Returns the unsubscribe function. */
export function subscribeToRefresh(
  callback: () => unknown,
  target: EventTarget = window
): () => void {
  const listener = (event: Event) => {
    let work: Promise<unknown>;
    try {
      work = Promise.resolve(callback());
    } catch (error) {
      work = Promise.reject(error);
    }
    // Loaders show their own errors; don't let one break the others.
    work.catch(() => undefined);
    (event as CustomEvent<RefreshEventDetail>).detail?.waitUntil(work);
  };
  target.addEventListener(REFRESH_EVENT, listener);
  return () => target.removeEventListener(REFRESH_EVENT, listener);
}

/** Reload this page's client-fetched data when the user pulls to refresh. */
export function useRefreshListener(callback: () => unknown) {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => subscribeToRefresh(() => latest.current()), []);
}
