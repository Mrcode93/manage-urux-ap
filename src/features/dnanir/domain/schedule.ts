/**
 * Quick send times for scheduled notifications, the same set as the web panel,
 * computed in the device's local time. Pure — tested under node:test.
 */
export type QuickTimeKey = 'inHour' | 'tonight' | 'tomorrow' | 'friday' | 'month';
export interface QuickTime {
  key: QuickTimeKey;
  at: Date;
}

function at(base: Date, hour: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hour, 0, 0, 0);
}

function nextWeekday(now: Date, weekday: number, hour: number): Date {
  const candidate = at(now, hour);
  candidate.setDate(candidate.getDate() + ((weekday - now.getDay() + 7) % 7));
  if (candidate <= now) candidate.setDate(candidate.getDate() + 7);
  return candidate;
}

export function quickTimes(now: Date): QuickTime[] {
  const inHour = new Date(now.getTime() + 60 * 60 * 1000);
  inHour.setSeconds(0, 0);
  const times: QuickTime[] = [
    { key: 'inHour', at: inHour },
    { key: 'tonight', at: at(now, 20) },
    { key: 'tomorrow', at: at(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), 9) },
    { key: 'friday', at: nextWeekday(now, 5, 10) },
    { key: 'month', at: at(new Date(now.getFullYear(), now.getMonth() + 1, 1), 9) },
  ];
  // "Tonight" is pointless once 8pm has passed.
  return times.filter((t) => t.at.getTime() > now.getTime() + 60_000);
}
