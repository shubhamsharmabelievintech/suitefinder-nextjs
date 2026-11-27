"use client";

import { useEffect, useRef } from "react";

export default function useClickOutside(onOutside) {
  const ref = useRef(null);
  useEffect(() => {
    const handle = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onOutside();
    };
    document.addEventListener("pointerdown", handle);
    return () => document.removeEventListener("pointerdown", handle);
  }, [onOutside]);
  return ref;
}
