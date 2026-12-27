import { describe, expect, it } from "vitest";

import { createSet } from "./model";
import {
  MAX_UPLOAD_BYTES,
  OCCLUSION_STORAGE_KEY,
  checkUpload,
  createOcclusionStore,
  formatBytes,
  parseSets,
  serializeSets,
} from "./storage";

const NOW = new Date("2026-12-01T09:00:00Z");
const masks = [{ id: "a", x: 0.1, y: 0.1, w: 0.2, h: 0.1, label: "Aorta" }];
const bundled = createSet(
  {
    title: "Heart",
    image: { kind: "bundled", diagramId: "heart-chambers-valves" },
    mode: "hide-all",
    masks,
  },
  NOW,
  "s1",
);
const upload = createSet(
  {
    title: "Mine",
    image: {
      kind: "upload",
      dataUrl: "data:image/png;base64,iVBORw0KGgo=",
      name: "x.png",
      width: 10,
      height: 5,
    },
    mode: "hide-one",
    masks,
  },
  NOW,
  "s2",
);

function memoryBackend(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("stored image occlusion sets", () => {
  it("round-trips sets", () => {
    expect(parseSets(serializeSets([bundled, upload]))).toEqual([bundled, upload]);
  });

  it("returns nothing for missing or broken data", () => {
    expect(parseSets(null)).toEqual([]);
    expect(parseSets("not json")).toEqual([]);
    expect(parseSets(JSON.stringify({ sets: "nope" }))).toEqual([]);
  });

  it("skips malformed sets but keeps the rest", () => {
    const broken = { ...bundled, id: "bad", masks: [{ ...masks[0], x: 4 }] };
    expect(parseSets(JSON.stringify({ sets: [broken, upload] }))).toEqual([upload]);
  });

  it("accepts only image data URLs for uploads", () => {
    for (const dataUrl of [
      "javascript:alert(1)",
      "data:text/html;base64,PHNjcmlwdD4=",
      "https://example.com/a.png",
    ]) {
      const set = { ...upload, image: { ...upload.image, dataUrl } };
      expect(parseSets(serializeSets([set])), dataUrl).toEqual([]);
    }
  });

  it("gives React a stable snapshot until the sets change", () => {
    const backend = memoryBackend();
    const store = createOcclusionStore(backend);
    const first = store.getSnapshot();
    expect(first).toEqual([]);
    expect(store.getSnapshot()).toBe(first);

    let notified = 0;
    const unsubscribe = store.subscribe(() => notified++);
    expect(store.save([bundled])).toBe(true);
    expect(notified).toBe(1);
    expect(store.getSnapshot()).toEqual([bundled]);
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    expect(backend.data.get(OCCLUSION_STORAGE_KEY)).toContain('"version":1');
    unsubscribe();
    expect(store.getServerSnapshot()).toEqual([]);
  });

  it("reports when the browser refuses to save", () => {
    const store = createOcclusionStore({
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    expect(store.save([bundled])).toBe(false);
    expect(store.getSnapshot()).toEqual([]);
    expect(createOcclusionStore(null).save([bundled])).toBe(false);
  });
});

describe("uploads", () => {
  it("accepts common image types within the size limit", () => {
    expect(checkUpload({ type: "image/png", size: 1000 })).toBeNull();
    expect(checkUpload({ type: "image/svg+xml", size: MAX_UPLOAD_BYTES })).toBeNull();
    expect(checkUpload({ type: "image/png", size: MAX_UPLOAD_BYTES + 1 })).toBe("size");
    expect(checkUpload({ type: "application/pdf", size: 10 })).toBe("type");
  });

  it("formats the limit for messages", () => {
    expect(formatBytes(MAX_UPLOAD_BYTES)).toBe("1.5 MB");
  });
});
