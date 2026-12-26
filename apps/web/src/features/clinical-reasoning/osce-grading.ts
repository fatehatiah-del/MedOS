import { DOMAIN_ORDER, type OsceDomain, type OsceStation } from "./osce-stations";
import { OSCE_PHASES, type OscePhase } from "./osce-timer";

export interface PartScore<K extends string> {
  key: K;
  earned: number;
  possible: number;
  /** 0–100 with one decimal. */
  percent: number;
}

export interface StationScore {
  earned: number;
  possible: number;
  percent: number;
  byDomain: PartScore<OsceDomain>[];
  byPhase: PartScore<OscePhase>[];
}

export function roundPercent(earned: number, possible: number): number {
  if (possible === 0) return 0;
  return Math.round((earned / possible) * 1000) / 10;
}

/** Weighted score for the ticked items; ids that are not on the station are ignored. */
export function scoreStation(station: OsceStation, checkedIds: Iterable<string>): StationScore {
  const checked = new Set(checkedIds);
  const sum = (filter: (item: OsceStation["items"][number]) => boolean, onlyChecked: boolean) =>
    station.items
      .filter((item) => filter(item) && (!onlyChecked || checked.has(item.id)))
      .reduce((total, item) => total + item.weight, 0);

  const part = <K extends string>(
    key: K,
    filter: (item: OsceStation["items"][number]) => boolean,
  ) => {
    const earned = sum(filter, true);
    const possible = sum(filter, false);
    return { key, earned, possible, percent: roundPercent(earned, possible) };
  };

  const earned = sum(() => true, true);
  const possible = sum(() => true, false);
  return {
    earned,
    possible,
    percent: roundPercent(earned, possible),
    byDomain: DOMAIN_ORDER.map((domain) => part(domain, (item) => item.domain === domain)).filter(
      (score) => score.possible > 0,
    ),
    byPhase: OSCE_PHASES.map((phase) => part(phase.id, (item) => item.phase === phase.id)).filter(
      (score) => score.possible > 0,
    ),
  };
}
