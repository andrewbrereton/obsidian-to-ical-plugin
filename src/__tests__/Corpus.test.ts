// Runs every line of test/fixtures/task-corpus.ts through the real parser and
// iCal generator in every date mode, with and without a Day Planner heading and
// with all-day events on and off, then:
//
// 1. Snapshots the output. Any change to what the plugin writes fails this test
//    until the snapshot is updated (`npx jest -u`), so every output change is
//    visible as a snapshot diff in review.
// 2. Parses each calendar with ical.js, an independent parser, and checks the
//    events are valid. Known bugs are listed below; a new invalid event fails,
//    and so does a listed bug that has been fixed, so the list stays accurate.
//
// bin/test-timezones.sh runs this in six timezones; the snapshot must match in all.
// UIDs currently depend on the device's timezone, so the main snapshot replaces
// them with labels (#1, #2, ...) that still show which components share a UID,
// and a separate snapshot of the real UIDs runs in UTC only.

import * as icalModule from 'ical.js';

// ical.js's CommonJS build exports the library itself, while its types describe a
// default export; accept either, since this repo doesn't use esModuleInterop.
type IcalLibrary = typeof icalModule.default;
const ICAL: IcalLibrary = (icalModule as unknown as { default?: IcalLibrary }).default ?? (icalModule as unknown as IcalLibrary);
type IcalComponent = InstanceType<typeof ICAL.Component>;
type IcalTime = InstanceType<typeof ICAL.Time>;

(global as any).window = { crypto: { randomUUID: () => '00000000-0000-0000-0000-000000000000' } };

jest.mock('obsidian', () => ({ moment: jest.requireActual('moment'), Plugin: class {} }));

const mockSettings = (() => {
  const { DEFAULT_SETTINGS } = jest.requireActual('../Model/Settings');
  return {
    ...DEFAULT_SETTINGS,
    includeEventsOrTodos: 'EventsAndTodos',
    isOnlyTasksWithoutDatesAreTodos: false,
    isIncludeLinkInDescription: true,
    isIncludeLocation: true,
    ignoreCompletedTasks: false,
    ignoreCancelledTasks: false,
    ignoreOldTasks: false,
    // The timezone header depends on the machine; Timezone.test.ts covers it.
    isIncludeTimezone: false,
  };
})();
jest.mock('../SettingsManager', () => ({ settings: mockSettings }));

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';
import { TASK_CORPUS } from '../../test/fixtures/task-corpus';

const corpus = TASK_CORPUS;

const MODES = ['PreferDueDate', 'PreferStartDate', 'CreateMultipleEvents'];
const DAY_PLANNER_HEADING = new Date(2026, 6, 11);

type Variant = { mode: string; dayPlanner: boolean; allDay: boolean; name: string };
// All-day formatting doesn't apply under a Day Planner heading (those tasks always
// get a time), so that combination isn't repeated with it off.
const variants: Variant[] = MODES.flatMap((mode) => [
  { mode, dayPlanner: false, allDay: true },
  { mode, dayPlanner: false, allDay: false },
  { mode, dayPlanner: true, allDay: true },
].map((v) => ({ ...v, name: `${mode}${v.dayPlanner ? ', Day Planner heading' : ''}${v.allDay ? '' : ', all-day off'}` })));

function generate(variant: Variant, lines: string[]): string {
  mockSettings.howToProcessMultipleDates = variant.mode;
  mockSettings.isAllDayFormattingEnabled = variant.allDay;
  const tasks = lines
    .map((line) => createTaskFromLine(line, 'obsidian://open?vault=v&file=f.md', variant.dayPlanner ? DAY_PLANNER_HEADING : null))
    .filter((task) => task !== null);
  return new IcalService().getCalendar(tasks);
}

// One line per component, e.g. "VEVENT | UID:… | DTSTART:… | …", without the
// calendar header. The task link is the same for every line, so DESCRIPTION,
// LOCATION and URL are left out; IcalService.test.ts covers them.
function components(ics: string): string {
  const lines = ics.split('\r\n');
  const result: string[] = [];
  let current: string[] | null = null;
  for (const line of lines) {
    if (/^BEGIN:V(?!CALENDAR)/.test(line)) {
      current = [line.slice('BEGIN:'.length)];
    } else if (current !== null && /^END:V/.test(line)) {
      result.push(current.join(' | '));
      current = null;
    } else if (current !== null && !/^(DESCRIPTION|LOCATION|URL)[;:]/.test(line)) {
      current.push(line);
    }
  }
  return result.join('\n');
}

function snapshotText(variant: Variant): string {
  return corpus.map((line) => `### ${line}\n${components(generate(variant, [line]))}`).join('\n');
}

// Replaces each distinct UID with #1, #2, ... in order of first appearance.
function labelUids(text: string): string {
  const labels = new Map<string, string>();
  return text.replace(/UID:([^ |\n]+)/g, (_match, uid: string) => {
    if (!labels.has(uid)) {
      labels.set(uid, `#${labels.size + 1}`);
    }
    return `UID:${labels.get(uid)}`;
  });
}

describe('output snapshot', () => {
  it.each(variants)('$name', (variant) => {
    expect(labelUids(snapshotText(variant))).toMatchSnapshot();
  });
});

// A changed UID makes calendar apps replace the event, so UIDs must only change
// on purpose. They depend on the timezone (a date-only task's UID hashes local
// midnight), so their values are checked in UTC, which CI uses.
const inUtc = Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC';
describe('UID snapshot (UTC only)', () => {
  (inUtc ? it : it.skip)('PreferDueDate', () => {
    const uids = corpus.map((line) => `${line} => ${(components(generate(variants[0], [line])).match(/UID:[^ |\n]+/g) ?? []).join(' ')}`);
    expect(uids.join('\n')).toMatchSnapshot();
  });
});

// Events whose end is not after their start. Calendar apps show these wrongly or
// drop them (Apple Calendar drops them silently). Each entry is a known bug.
const KNOWN_END_NOT_AFTER_START: { reason: string; dayPlanner: boolean; match: RegExp }[] = [
  // An explicit range that crosses midnight is placed on one day (see #243).
  { reason: 'range crosses midnight', dayPlanner: false, match: /23:30 - 00:30/ },
  // Under a Day Planner heading the loose time pattern reads parts of a date,
  // such as "05-01" in "2024-05-01", as a time range.
  { reason: 'Day Planner reads a date as a time', dayPlanner: true, match: /\d{4}-\d{2}-\d{1,2}/ },
];

describe('ical.js validity (all-day on, the default)', () => {
  it.each(variants.filter((v) => v.allDay))('$name', (variant) => {
    const problems: string[] = [];
    const knownSeen = new Set<string>();

    for (const line of corpus) {
      const ics = generate(variant, [line]);
      if (/[^\r]\n/.test(ics)) problems.push(`bare LF: ${line}`);

      let calendar: IcalComponent;
      try {
        calendar = new ICAL.Component(ICAL.parse(ics));
      } catch (error) {
        problems.push(`does not parse (${String(error)}): ${line}`);
        continue;
      }

      for (const event of calendar.getAllSubcomponents('vevent')) {
        const start = event.getFirstPropertyValue('dtstart') as IcalTime | null;
        const end = event.getFirstPropertyValue('dtend') as IcalTime | null;
        if (!start || !end) {
          problems.push(`missing DTSTART or DTEND: ${line}`);
          continue;
        }
        if (start.isDate !== end.isDate) {
          problems.push(`DTSTART and DTEND are different types: ${line}`);
        }
        if (end.compare(start) <= 0) {
          const known = KNOWN_END_NOT_AFTER_START.find((k) => k.dayPlanner === variant.dayPlanner && k.match.test(line));
          if (known) {
            knownSeen.add(known.reason);
          } else {
            problems.push(`DTEND ${end.toString()} is not after DTSTART ${start.toString()}: ${line}`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
    // If a known bug no longer happens, remove it from the list above.
    const expectedKnown = KNOWN_END_NOT_AFTER_START.filter((k) => k.dayPlanner === variant.dayPlanner).map((k) => k.reason);
    expect([...knownSeen].sort()).toEqual(expectedKnown.sort());
  });

  it('the whole corpus parses as one calendar in every mode', () => {
    for (const variant of variants.filter((v) => v.allDay)) {
      const calendar = new ICAL.Component(ICAL.parse(generate(variant, corpus)));
      expect(calendar.getAllSubcomponents().length).toBeGreaterThan(corpus.length);
    }
  });
});
