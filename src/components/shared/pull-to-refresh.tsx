'use client';

import React, { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { requestDataRefresh } from './pull-to-refresh-events';

// Pages that fetch on the client subscribe with useRefreshListener(loadData).
export { useRefreshListener } from './pull-to-refresh-events';

interface PullToRefreshProps {
  children: React.ReactNode;
}

const THRESHOLD = 80;
const MAX_PULL = 120;

/** Nearest ancestor that actually scrolls (the dashboard scrolls an inner div, not the window). */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return null;
}

/**
 * Pull down at the top of the page to refresh: re-renders server components
 * and reloads every client page subscribed with `useRefreshListener`.
 *
 * The drag is applied straight to the DOM (no React state per touchmove), so
 * the page content does not re-render while the finger moves. The content has
 * no transform at rest, so `position: fixed` descendants are unaffected.
 */
export function PullToRefresh({ children }: PullToRefreshProps) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const pull = useRef(0);
  const [refreshing, setRefreshing] = useState(false);

  const paint = (y: number, animate: boolean) => {
    pull.current = y;
    const content = contentRef.current;
    const indicator = indicatorRef.current;
    const track = trackRef.current;
    if (!content || !indicator || !track) return;
    const transition = animate ? 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)' : 'none';
    content.style.transition = transition;
    content.style.transform = y > 0 ? `translateY(${y}px)` : '';
    // The spinner slides down with the content from just above the top edge.
    track.style.transition = transition;
    track.style.transform = `translateY(${y - MAX_PULL}px)`;
    indicator.style.opacity = y > 10 ? '1' : '0';
    indicator.style.transform = `rotate(${(y / THRESHOLD) * 180}deg)`;
  };

  const atTop = () => {
    const scroller = scrollParent(rootRef.current);
    return (scroller ? scroller.scrollTop : window.scrollY) <= 0;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    startY.current = !refreshing && atTop() ? e.touches[0].clientY : null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const diff = e.touches[0].clientY - startY.current;
    if (diff <= 0 || !atTop()) {
      if (pull.current) paint(0, false);
      return;
    }
    paint(Math.min(diff * 0.4, MAX_PULL), false);
  };

  const onTouchEnd = async () => {
    startY.current = null;
    if (pull.current < THRESHOLD) {
      paint(0, true);
      return;
    }
    paint(THRESHOLD, true);
    setRefreshing(true);
    try {
      router.refresh();
      // Wait for client pages to reload (at most 10s), and keep the spinner
      // up at least briefly so the refresh is perceptible.
      await Promise.all([
        Promise.race([requestDataRefresh(), new Promise((resolve) => setTimeout(resolve, 10_000))]),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    } finally {
      setRefreshing(false);
      paint(0, true);
    }
  };

  return (
    <div
      ref={rootRef}
      className="relative h-full w-full"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div
        ref={trackRef}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-end justify-center pb-4"
        style={{ height: MAX_PULL, transform: `translateY(-${MAX_PULL}px)` }}
      >
        <div
          ref={indicatorRef}
          className="rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg)] p-2 opacity-0 shadow-sm backdrop-blur-xl"
        >
          <RefreshCw
            className={`h-5 w-5 text-[var(--text-secondary)] ${refreshing ? 'animate-spin' : ''}`}
          />
        </div>
      </div>

      <div ref={contentRef}>{children}</div>
    </div>
  );
}
