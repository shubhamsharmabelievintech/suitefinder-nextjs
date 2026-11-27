"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** false on the server and while hydrating, true afterwards. */
export default function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
