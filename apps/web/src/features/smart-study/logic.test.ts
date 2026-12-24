// @vitest-environment node
import {
  type Database,
  type DatabaseConnection,
  type SmartQueueEntry,
  createUserScope,
  ensureWorkspace,
  users,
} from "@medos/database";
import { createTestDatabase } from "@medos/database/testing";
import { reviewForecast } from "@medos/fsrs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { MESSAGES, byCourse, forecastRows, percentLabel, queueLinks, setRetention } from "./logic";

/* Smart Study as the browser calls it: untrusted input and the user's own scope. */

let connection: DatabaseConnection;
let db: Database;
let sequence = 0;

async function createOwner() {
  sequence += 1;
  const [user] = await db
    .insert(users)
    .values({ email: `smart-${sequence}@example.test`, displayName: "Smart" })
    .returning();
  if (!user) throw new Error("no user");
  await ensureWorkspace(db, user.id);
  return createUserScope(db, user.id);
}

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

describe("setRetention", () => {
  it("saves a whole percent within range", async () => {
    const scope = await createOwner();
    expect(await setRetention(scope, { percent: 85 })).toEqual({ ok: true });
    expect(await scope.flashcardSettings.get()).toEqual({ desiredRetention: 0.85, custom: true });
  });

  it("refuses anything else without saving", async () => {
    const scope = await createOwner();
    for (const bad of [
      null,
      {},
      { percent: 69 },
      { percent: 98 },
      { percent: 85.5 },
      { percent: "90" },
    ]) {
      expect(await setRetention(scope, bad)).toEqual({ ok: false, error: MESSAGES.retention });
    }
    expect((await scope.flashcardSettings.get()).custom).toBe(false);
  });
});

describe("presentation", () => {
  it("labels percentages and missing values", () => {
    expect(percentLabel(0.876)).toBe("88%");
    expect(percentLabel(null)).toBe("–");
  });

  it("names forecast days in the semester's time zone", () => {
    const DAY = 86_400_000;
    const start = new Date("2026-12-23T23:00:00Z"); // Thursday 24 Dec in Berlin
    const forecast = reviewForecast([], {
      now: new Date("2026-12-24T10:00:00Z"),
      dayStarts: [0, 1, 2, 3].map((i) => new Date(start.getTime() + i * DAY)),
    });
    expect(forecastRows(forecast, "Europe/Berlin").map((row) => row.label)).toEqual([
      "Today",
      "Tomorrow",
      "Sat 26 Dec",
    ]);
  });

  const course = {
    id: "c1",
    slug: "pharmacology",
    name: "Pharmacology I",
    shortName: "Pharma",
    colorToken: null,
  };
  const entry = (overrides: Partial<SmartQueueEntry>): SmartQueueEntry => ({
    key: "lecture:l1",
    kind: "lecture",
    label: "Lecture 1: Receptors",
    courseId: "c1",
    lectureId: "l1",
    priority: 10,
    reasons: [{ signal: "overdue-cards", text: "2 flashcards overdue" }],
    action: "review-cards",
    course,
    lecture: { id: "l1", number: 1, title: "Receptors", weekNumber: 1 },
    ...overrides,
  });

  it("links card work to the course's review session and always to the source", () => {
    expect(queueLinks(entry({}))).toEqual([
      { href: "/flashcards/pharmacology/review", label: "Review Pharma cards" },
      { href: "/courses/pharmacology/lectures/l1", label: "Open lecture" },
    ]);
    expect(queueLinks(entry({ action: "practise-mcq", lecture: null, lectureId: null }))).toEqual([
      { href: "/courses/pharmacology", label: "Open Pharma" },
    ]);
  });

  it("groups the queue by course without reordering it", () => {
    const other = {
      ...course,
      id: "c2",
      slug: "pathology",
      shortName: "Patho",
      name: "Pathology I",
    };
    const groups = byCourse([
      entry({ key: "a" }),
      entry({ key: "b", courseId: "c2", course: other }),
      entry({ key: "c" }),
    ]);
    expect(groups.map((group) => [group.course.id, group.entries.map((e) => e.key)])).toEqual([
      ["c1", ["a", "c"]],
      ["c2", ["b"]],
    ]);
  });
});
