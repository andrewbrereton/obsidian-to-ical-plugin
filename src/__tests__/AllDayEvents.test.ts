(global as any).window = {
  crypto: {
    randomUUID: () => '00000000-0000-0000-0000-000000000000',
  },
};

// Real moment: the all-day DTEND relies on parsing and date arithmetic.
jest.mock('obsidian', () => ({
  moment: jest.requireActual('moment'),
  Plugin: class {},
}));

const mockSettings = {
  includeEventsOrTodos: 'EventsOnly',
  howToProcessMultipleDates: 'PreferDueDate',
  isIncludeLinkInDescription: false,
  isIncludeLocation: false,
  isOnlyTasksWithoutDatesAreTodos: true,
  isAllDayFormattingEnabled: true,
};

jest.mock('../SettingsManager', () => ({
  settings: mockSettings,
}));

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';
import { DEFAULT_SETTINGS } from '../Model/Settings';

// Only the date lines of every VEVENT, in order.
function dateLines(line: string): string[] {
  const task = createTaskFromLine(line, 'obsidian://open?vault=v&file=f', null);
  if (task === null) {
    throw new Error('Not a task: ' + line);
  }
  return new IcalService()
    .getCalendar([task])
    .split('\r\n')
    .filter((l) => l.startsWith('DTSTART') || l.startsWith('DTEND'));
}

describe('all-day events', () => {
  afterEach(() => {
    mockSettings.howToProcessMultipleDates = 'PreferDueDate';
    mockSettings.isAllDayFormattingEnabled = true;
  });

  it('is on by default', () => {
    expect(DEFAULT_SETTINGS.isAllDayFormattingEnabled).toBe(true);
  });

  // UTC-11 to UTC+14, plus zones with DST on either side of the equator and a
  // half-hour DST shift. All-day output must not depend on the local zone.
  describe.each([
    'UTC',
    'Pacific/Pago_Pago',
    'America/Los_Angeles',
    'Australia/Lord_Howe',
    'Pacific/Kiritimati',
  ])('in %s', (tz) => {
    const originalTz = process.env.TZ;
    beforeAll(() => { process.env.TZ = tz; });
    afterAll(() => { process.env.TZ = originalTz; });

    it('emits a one-day event with an exclusive DTEND for a due date', () => {
      expect(dateLines('- [ ] Watch lecture 📅 2026-10-30')).toEqual([
        'DTSTART;VALUE=DATE:20261030',
        'DTEND;VALUE=DATE:20261031',
      ]);
    });

    it('includes the due date in a start-to-due range across a year end', () => {
      expect(dateLines('- [ ] Trip 🛫 2026-12-30 📅 2027-01-02')).toEqual([
        'DTSTART;VALUE=DATE:20261230',
        'DTEND;VALUE=DATE:20270103',
      ]);
    });

    it('handles a range that starts and ends on the same day', () => {
      expect(dateLines('- [ ] Same day 🛫 2026-11-01 📅 2026-11-01')).toEqual([
        'DTSTART;VALUE=DATE:20261101',
        'DTEND;VALUE=DATE:20261102',
      ]);
    });

    it('handles a leap day', () => {
      expect(dateLines('- [ ] Leap 🛫 2028-02-28 📅 2028-02-29')).toEqual([
        'DTSTART;VALUE=DATE:20280228',
        'DTEND;VALUE=DATE:20280301',
      ]);
    });

    it('handles ranges over DST changes', () => {
      // US DST ends 2026-11-01; Australian DST starts 2026-10-04.
      expect(dateLines('- [ ] US 🛫 2026-10-31 📅 2026-11-01')[1]).toBe('DTEND;VALUE=DATE:20261102');
      expect(dateLines('- [ ] AU 🛫 2026-10-03 📅 2026-10-04')[1]).toBe('DTEND;VALUE=DATE:20261005');
    });
  });

  it('never emits a range that ends before it starts', () => {
    expect(dateLines('- [ ] Backwards 🛫 2026-12-10 📅 2026-12-05')).toEqual([
      'DTSTART;VALUE=DATE:20261205',
      'DTEND;VALUE=DATE:20261206',
    ]);

    mockSettings.isAllDayFormattingEnabled = false;
    expect(dateLines('- [ ] Backwards 🛫 2026-12-10 📅 2026-12-05')).toEqual([
      'DTSTART:20261205',
    ]);
  });

  it('uses the start date in PreferStartDate', () => {
    mockSettings.howToProcessMultipleDates = 'PreferStartDate';
    expect(dateLines('- [ ] Trip 🛫 2026-12-30 📅 2027-01-02')).toEqual([
      'DTSTART;VALUE=DATE:20261230',
      'DTEND;VALUE=DATE:20261231',
    ]);
  });

  it('makes each CreateMultipleEvents event a one-day all-day event', () => {
    mockSettings.howToProcessMultipleDates = 'CreateMultipleEvents';
    expect(dateLines('- [x] Done 🛫 2026-12-30 📅 2027-01-02 ✅ 2027-01-03')).toEqual([
      'DTSTART;VALUE=DATE:20261230',
      'DTEND;VALUE=DATE:20261231',
      'DTSTART;VALUE=DATE:20270102',
      'DTEND;VALUE=DATE:20270103',
      'DTSTART;VALUE=DATE:20270103',
      'DTEND;VALUE=DATE:20270104',
    ]);
  });

  it('leaves timed tasks as timed events', () => {
    expect(dateLines('- [ ] Meeting 📅 2026-12-20 10:00 - 11:00')).toEqual([
      'DTSTART:20261220T100000',
      'DTEND:20261220T110000',
    ]);
  });

  it('keeps the legacy output when turned off', () => {
    mockSettings.isAllDayFormattingEnabled = false;
    expect(dateLines('- [ ] Watch lecture 📅 2026-10-30')).toEqual([
      'DTSTART:20261030',
    ]);
    expect(dateLines('- [ ] Trip 🛫 2026-12-30 📅 2027-01-02')).toEqual([
      'DTSTART:20261230T000000',
      'DTEND:20270102T000000',
    ]);
  });
});
