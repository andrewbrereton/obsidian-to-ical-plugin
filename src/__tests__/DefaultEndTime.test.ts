(global as any).window = {
  crypto: {
    randomUUID: () => '00000000-0000-0000-0000-000000000000',
  },
};

jest.mock('obsidian', () => ({
  moment: jest.requireActual('moment'),
  Plugin: class {},
}));

jest.mock('../SettingsManager', () => {
  const { DEFAULT_SETTINGS } = jest.requireActual('../Model/Settings');
  return { settings: { ...DEFAULT_SETTINGS, ignoreOldTasks: false } };
});

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';

// A task with a start time and no end time is given a 30-minute duration (#243).

function eventTimes(line: string, dateOverride: Date | null = null): { start: string; end: string } {
  const task = createTaskFromLine(line, 'obsidian://open?vault=v&file=f', dateOverride);
  if (task === null) {
    throw new Error('Not a task: ' + line);
  }
  const ics = new IcalService().getCalendar([task]);
  const start = /DTSTART:(\S+)/.exec(ics)?.[1];
  const end = /DTEND:(\S+)/.exec(ics)?.[1];
  if (!start || !end) {
    throw new Error('No timed event for: ' + line + '\n' + ics);
  }
  return { start, end };
}

const pad = (n: number) => String(n).padStart(2, '0');

// Expected wall-clock values computed without Date, so the test does not
// share the implementation's arithmetic.
function expected(day: number, hour: number, minute: number): { start: string; end: string } {
  const endTotal = hour * 60 + minute + 30;
  const endDay = day + Math.floor(endTotal / 1440);
  const endHour = Math.floor((endTotal % 1440) / 60);
  return {
    start: `202612${pad(day)}T${pad(hour)}${pad(minute)}00`,
    end: `202612${pad(endDay)}T${pad(endHour)}${pad(endTotal % 60)}00`,
  };
}

// Every way of writing a start time that the parsers accept, for one minute of the day.
function spellings(hour: number, minute: number): string[] {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? 'am' : 'pm';
  const out = [
    `${pad(hour)}:${pad(minute)}`,
    `${hour}:${pad(minute)}`,
    `${pad(hour)}:${pad(minute)}:00`,
    `${h12}:${pad(minute)}${ampm}`,
    `${h12}:${pad(minute)} ${ampm.toUpperCase()}`,
  ];
  if (minute === 0) {
    out.push(`${h12}${ampm}`, `${h12} ${ampm}`);
  }
  return out;
}

describe('default end time', () => {
  it('fixes the examples from #243', () => {
    expect(eventTimes('- [ ] Lunch 📅 2026-12-20 12:00')).toEqual({
      start: '20261220T120000',
      end: '20261220T123000',
    });
    expect(eventTimes('- [ ] Late call 📅 2026-12-20 23:45')).toEqual({
      start: '20261220T234500',
      end: '20261221T001500',
    });
    expect(eventTimes('- [ ] 12:00 Lunch', new Date(2026, 11, 20))).toEqual({
      start: '20261220T120000',
      end: '20261220T123000',
    });
  });

  // Jest cannot change the timezone inside a test; bin/test-timezones.sh runs
  // this suite once per zone.
  describe('every start time', () => {
    it('ends 30 minutes after every start time of the day, in every format', () => {
      const failures: string[] = [];
      for (let hour = 0; hour < 24; hour++) {
        for (let minute = 0; minute < 60; minute++) {
          const want = expected(20, hour, minute);
          for (const time of spellings(hour, minute)) {
            const cases: [string, Date | null][] = [
              [`- [ ] Inline 📅 2026-12-20 ${time}`, null],
              [`- [ ] ${time} Day Planner`, new Date(2026, 11, 20)],
            ];
            for (const [line, override] of cases) {
              const got = eventTimes(line, override);
              if (got.start !== want.start || got.end !== want.end) {
                failures.push(`${line}: got ${got.start}-${got.end}, want ${want.start}-${want.end}`);
              }
            }
          }
        }
      }
      expect(failures).toEqual([]);
    });
  });

  // Only meaningful where 2026-03-08 is a DST change: runs in the
  // America/Los_Angeles pass of bin/test-timezones.sh.
  const inLosAngeles = Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/Los_Angeles';
  (inLosAngeles ? it : it.skip)('lasts 30 real minutes across a DST change', () => {
    // Clocks jump from 02:00 to 03:00 on 2026-03-08.
    expect(eventTimes('- [ ] Early 📅 2026-03-08 01:45')).toEqual({
      start: '20260308T014500',
      end: '20260308T031500',
    });
  });

  it('leaves explicit time ranges unchanged', () => {
    expect(eventTimes('- [ ] Meeting 📅 2026-12-20 12:00 - 13:15')).toEqual({
      start: '20261220T120000',
      end: '20261220T131500',
    });
    expect(eventTimes('- [ ] 9:00am - 5:30pm Workshop', new Date(2026, 11, 20))).toEqual({
      start: '20261220T090000',
      end: '20261220T173000',
    });
  });
});
