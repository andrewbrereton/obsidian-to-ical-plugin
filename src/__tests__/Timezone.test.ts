(global as any).window = {
  crypto: {
    randomUUID: () => '00000000-0000-0000-0000-000000000000',
  },
};

jest.mock('obsidian', () => ({
  moment: jest.requireActual('moment'),
  Plugin: class {},
}));

const mockSettings = (() => {
  const { DEFAULT_SETTINGS } = jest.requireActual('../Model/Settings');
  return { ...DEFAULT_SETTINGS, ignoreOldTasks: false, includeEventsOrTodos: 'EventsAndTodos' };
})();

jest.mock('../SettingsManager', () => ({
  settings: mockSettings,
}));

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';
import { DEFAULT_SETTINGS } from '../Model/Settings';
import { getDeviceTimezone } from '../Timezone';

// #219: Google Calendar reads floating times as UTC unless the calendar says
// which timezone they are in.

function calendar(): string {
  const tasks = [
    '- [ ] Lunch 📅 2026-12-15 12:00 - 12:30',
    '- [ ] All-day task 📅 2026-12-14',
    '- [ ] No date task',
  ].map((line) => createTaskFromLine(line, 'obsidian://open?vault=v&file=f', null)!);
  return new IcalService().getCalendar(tasks);
}

// The zone the process is running in. bin/test-timezones.sh runs this suite
// once per zone, from UTC-11 to UTC+14.
const processZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

describe('X-WR-TIMEZONE', () => {
  afterEach(() => {
    mockSettings.isIncludeTimezone = true;
    jest.restoreAllMocks();
  });

  it('is on by default', () => {
    expect(DEFAULT_SETTINGS.isIncludeTimezone).toBe(true);
  });

  it('names the device timezone once, in the calendar header', () => {
    const lines = calendar().split('\r\n');
    const headers = lines.filter((l) => l.startsWith('X-WR-TIMEZONE'));
    expect(headers).toEqual(['X-WR-TIMEZONE:' + processZone]);

    const index = lines.indexOf(headers[0]);
    expect(index).toBeGreaterThan(lines.indexOf('BEGIN:VCALENDAR'));
    expect(index).toBeLessThan(lines.findIndex((l) => l.startsWith('BEGIN:V') && l !== 'BEGIN:VCALENDAR'));
  });

  const inLosAngeles = processZone === 'America/Los_Angeles';
  (inLosAngeles ? it : it.skip)('uses the IANA name of the zone', () => {
    expect(calendar()).toContain('\r\nX-WR-TIMEZONE:America/Los_Angeles\r\n');
  });

  it('leaves times floating, so clients that use local time are unaffected', () => {
    const ics = calendar();
    expect(ics).toContain('\r\nDTSTART:20261215T120000\r\n');
    expect(ics).toContain('\r\nDTSTART;VALUE=DATE:20261214\r\n');
    expect(ics).not.toMatch(/TZID|\d{8}T\d{6}Z/);
  });

  it('changes nothing else when turned off', () => {
    const on = calendar();
    mockSettings.isIncludeTimezone = false;
    const off = calendar();

    expect(off).not.toContain('X-WR-TIMEZONE');
    expect(on.replace(/X-WR-TIMEZONE:[^\r]*\r\n/, '')).toBe(off);
  });

  it('is left out when the device timezone is unknown or malformed', () => {
    for (const timeZone of [undefined, '', 'Bad\r\nINJECTED:1', 'has space']) {
      jest.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
        resolvedOptions: () => ({ timeZone }),
      } as unknown as Intl.DateTimeFormat);
      expect(getDeviceTimezone()).toBeNull();
      expect(calendar()).not.toContain('X-WR-TIMEZONE');
      jest.restoreAllMocks();
    }
  });

  it('is left out when the timezone cannot be read', () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl');
    });
    expect(getDeviceTimezone()).toBeNull();
  });
});
