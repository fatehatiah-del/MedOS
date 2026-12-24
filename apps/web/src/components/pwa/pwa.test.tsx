import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BACK_ONLINE_MS, OfflineIndicator } from "./offline-indicator";
import { SERVICE_WORKER_URL, registerServiceWorker } from "./service-worker";

/* The offline indicator and the service worker's registration. */

function setOnline(online: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the offline indicator", () => {
  it("shows nothing while online", () => {
    render(<OfflineIndicator />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("says what still works when the connection drops, and when it returns", () => {
    vi.useFakeTimers();
    render(<OfflineIndicator />);
    setOnline(false);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Offline. Saved pages and exam simulations still work; changes are saved once you reconnect.",
    );
    setOnline(true);
    expect(screen.getByRole("status")).toHaveTextContent("Back online.");
    act(() => {
      vi.advanceTimersByTime(BACK_ONLINE_MS);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("starts offline when the page loads without a connection", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<OfflineIndicator />);
    expect(screen.getByRole("status")).toHaveTextContent("Offline.");
  });
});

describe("registering the service worker", () => {
  const container = (register: ServiceWorkerContainer["register"]) =>
    ({ register }) as unknown as ServiceWorkerContainer;

  it("registers /sw.js for the whole site in production", async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn(async () => registration);
    expect(await registerServiceWorker(container(register), true)).toBe(registration);
    expect(register).toHaveBeenCalledWith(SERVICE_WORKER_URL, { scope: "/" });
  });

  it("does nothing in development or without support", async () => {
    const register = vi.fn();
    expect(await registerServiceWorker(container(register), false)).toBeNull();
    expect(await registerServiceWorker(undefined, true)).toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it("reports a failed registration and carries on", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const register = vi.fn(async () => {
      throw new Error("blocked");
    });
    expect(await registerServiceWorker(container(register), true)).toBeNull();
    expect(warn).toHaveBeenCalledWith("MedOS could not enable offline use.", expect.any(Error));
  });
});
