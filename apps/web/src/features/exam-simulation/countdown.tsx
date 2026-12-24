"use client";

import { cn } from "@medos/ui";
import { Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { clock } from "./engine";

/*
 * The exam clock. It keeps its own state, so the tick every second re-renders
 * only the clock and not the question. When it reaches zero it calls
 * `onExpire` once; spoken warnings come at five minutes and one minute.
 */

export function Countdown({
  deadline,
  onExpire,
  now = Date.now,
}: {
  /** Epoch milliseconds. */
  deadline: number;
  onExpire: () => void;
  now?: () => number;
}) {
  const [left, setLeft] = useState(() => Math.max(0, (deadline - now()) / 1000));
  const [announcement, setAnnouncement] = useState("");
  const expired = useRef(false);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, (deadline - now()) / 1000);
      setLeft(seconds);
      const rounded = Math.ceil(seconds);
      if (rounded === 300) setAnnouncement("Five minutes left.");
      if (rounded === 60) setAnnouncement("One minute left.");
      if (seconds <= 0 && !expired.current) {
        expired.current = true;
        setAnnouncement("Time is up. Your exam has been submitted.");
        expire.current();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, now]);

  const low = left <= 60;
  return (
    <>
      <span
        className={cn(
          "flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold tabular-nums",
          low ? "bg-danger-soft text-danger" : "bg-subtle text-fg",
        )}
      >
        <Timer aria-hidden="true" className="size-4" />
        <span className="sr-only">Time left: </span>
        <span data-testid="countdown">{clock(left)}</span>
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  );
}
