import * as icalModule from 'ical.js';

// ical.js's CommonJS build exports the library itself, while its types describe a
// default export; accept either, since this repo doesn't use esModuleInterop.
type IcalLibrary = typeof icalModule.default;
const ICAL: IcalLibrary = (icalModule as unknown as { default?: IcalLibrary }).default ?? (icalModule as unknown as IcalLibrary);

(global as any).window = { crypto: { randomUUID: () => '00000000-0000-0000-0000-000000000000' } };

jest.mock('obsidian', () => ({ moment: jest.requireActual('moment'), Plugin: class {} }));

const mockSettings = (() => {
  const { DEFAULT_SETTINGS } = jest.requireActual('../Model/Settings');
  return { ...DEFAULT_SETTINGS, ignoreCancelledTasks: false, isIncludeTimezone: false };
})();
jest.mock('../SettingsManager', () => ({ settings: mockSettings }));

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';

function calendarFor(...lines: string[]): string {
  const tasks = lines
    .map((line) => createTaskFromLine(line, 'obsidian://open?vault=v&file=f.md', null))
    .filter((task) => task !== null);
  return new IcalService().getCalendar(tasks);
}

// The trigger of each event's alarm, or null for an event without one, read with
// an independent parser so the output is also checked to be valid.
function triggers(ics: string): (string | null)[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  return calendar.getAllSubcomponents('vevent').map((event) => {
    const alarms = event.getAllSubcomponents('valarm');
    expect(alarms.length).toBeLessThanOrEqual(1);
    if (alarms.length === 0) {
      return null;
    }
    expect(alarms[0].getFirstPropertyValue('action')).toBe('DISPLAY');
    expect(alarms[0].getFirstPropertyValue('description')).toBeTruthy();
    return String(alarms[0].getFirstPropertyValue('trigger'));
  });
}

describe('reminders', () => {
  beforeEach(() => {
    mockSettings.isAlarmsEnabled = true;
    mockSettings.timedEventAlarmOffsetMinutes = 0;
    mockSettings.allDayAlarmOffsetHours = 9;
  });

  it('are off by default and add nothing', () => {
    mockSettings.isAlarmsEnabled = false;
    const ics = calendarFor('- [ ] 10:00 - 11:00 Meeting 📅 2026-12-15', '- [ ] Pay rent 📅 2026-12-15');
    expect(ics).not.toContain('VALARM');
  });

  it('fire the given minutes before a timed event', () => {
    mockSettings.timedEventAlarmOffsetMinutes = 15;
    expect(triggers(calendarFor('- [ ] 10:00 - 11:00 Meeting 📅 2026-12-15'))).toEqual(['-PT15M']);
  });

  it('fire after a timed event starts for a negative number of minutes', () => {
    mockSettings.timedEventAlarmOffsetMinutes = -10;
    expect(triggers(calendarFor('- [ ] 10:00 - 11:00 Meeting 📅 2026-12-15'))).toEqual(['PT10M']);
  });

  it('fire when a timed event starts for zero minutes', () => {
    expect(triggers(calendarFor('- [ ] 10:00 - 11:00 Meeting 📅 2026-12-15'))).toEqual(['PT0S']);
  });

  it('fire the given hours after midnight for a task without a time', () => {
    expect(triggers(calendarFor('- [ ] Pay rent 📅 2026-12-15'))).toEqual(['PT9H']);
  });

  it('fire the evening before for a negative number of hours', () => {
    mockSettings.allDayAlarmOffsetHours = -3;
    expect(triggers(calendarFor('- [ ] Pay rent 📅 2026-12-15'))).toEqual(['-PT3H']);
  });

  it('are left off done and cancelled tasks', () => {
    const ics = calendarFor('- [x] Done 📅 2026-12-15', '- [-] Cancelled 📅 2026-12-15', '- [ ] Open 📅 2026-12-15');
    expect(triggers(ics)).toEqual([null, null, 'PT9H']);
  });

  it('are escaped like the summary', () => {
    const ics = calendarFor('- [ ] Milk, eggs; bread 📅 2026-12-15');
    expect(ics).toContain('DESCRIPTION:🔲 Milk\\, eggs\\; bread\r\n');
  });
});
