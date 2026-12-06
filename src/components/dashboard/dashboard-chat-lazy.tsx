"use client";

import dynamic from "next/dynamic";

/**
 * The chat (and framer-motion, ~120 KB) is downloaded only when this renders,
 * i.e. only for users allowed to chat. `next/dynamic` must be called from a
 * client module for the split to happen; from a server page it is bundled eagerly.
 */
export const DashboardChatLazy = dynamic(
  () => import("@/components/dashboard/dashboard-chat").then((m) => m.DashboardChat),
  { ssr: false }
);
