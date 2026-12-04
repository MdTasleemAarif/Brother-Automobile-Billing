"use client";

import { useEffect, useState } from "react";

export function useDelayedPending(pending: boolean, delay = 300) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [pending, delay]);

  return pending && visible;
}
