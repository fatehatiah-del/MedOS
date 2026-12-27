"use client";

import { useEffect } from "react";

/** Where the service worker is served from (public/sw.js), controlling the whole site. */
export const SERVICE_WORKER_URL = "/sw.js";

/**
 * Registers the service worker that keeps MedOS usable offline. Production
 * only: in development it would serve stale bundles over hot reloading.
 * Failing to register costs only offline use, so it is reported to the
 * console and the app carries on.
 */
export async function registerServiceWorker(
  container: ServiceWorkerContainer | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.serviceWorker,
  enabled: boolean = process.env.NODE_ENV === "production",
): Promise<ServiceWorkerRegistration | null> {
  if (!enabled || !container) return null;
  try {
    return await container.register(SERVICE_WORKER_URL, { scope: "/" });
  } catch (error) {
    console.warn("MedOS could not enable offline use.", error);
    return null;
  }
}

export function ServiceWorkerRegistration() {
  useEffect(() => {
    void registerServiceWorker();
  }, []);
  return null;
}
