"use client";

import { cn } from "@medos/ui";
import { CloudOff, Wifi } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

/*
 * Tells the user when the browser has no connection: saved pages and exam
 * simulations keep working, but changes cannot reach the server. When the
 * connection returns it says so briefly, then disappears.
 */

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const getOnline = () => navigator.onLine;
// The server renders as online, so nothing shows before hydration.
const getServerOnline = () => true;

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getOnline, getServerOnline);
}

/** How long "Back online" stays up, in milliseconds. */
export const BACK_ONLINE_MS = 4000;

export function OfflineIndicator() {
  const online = useOnline();
  const [backOnline, setBackOnline] = useState(false);

  // "Back online" follows an actual return of the connection, never the first load.
  useEffect(() => {
    let timer: number | undefined;
    const onOnline = () => {
      setBackOnline(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    };
    const onOffline = () => {
      window.clearTimeout(timer);
      setBackOnline(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const visible = !online || backOnline;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4"
    >
      {visible ? (
        <p
          className={cn(
            "pointer-events-auto flex max-w-md items-center gap-2 rounded-full border px-4 py-2 text-[13px] shadow-lg",
            online
              ? "border-success/30 bg-success-soft text-success"
              : "border-warning/30 bg-warning-soft text-fg",
          )}
        >
          {online ? (
            <>
              <Wifi aria-hidden="true" className="size-4 shrink-0" />
              Back online.
            </>
          ) : (
            <>
              <CloudOff aria-hidden="true" className="size-4 shrink-0 text-warning" />
              <span>
                <strong className="font-semibold">Offline.</strong> Saved pages and exam simulations
                still work; changes are saved once you reconnect.
              </span>
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}
