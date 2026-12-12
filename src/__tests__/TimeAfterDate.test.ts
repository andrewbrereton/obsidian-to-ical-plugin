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
  return { settings: { ...DEFAULT_SETTINGS, ignoreOldTasks: false, ignoreCompletedTasks: false, ignoreCancelledTasks: false } };
});

import { IcalService } from '../IcalService';
import { createTaskFromLine } from '../Model/Task';

// #247: a time written directly after the task's date is the task's time, even
// when the text mentions another time first, and only that time leaves the title.

function event(line: string, dateOverride: Date | null = null): { start?: string; end?: string; summary?: string } {
  const task = createTaskFromLine(line, 'obsidian://open?vault=v&file=f', dateOverride);
  if (task === null) {
    throw new Error('Not a task: ' + line);
  }
  const ics = new IcalService().getCalendar([task]);
  const vevent = ics.slice(ics.indexOf('BEGIN:VEVENT'), ics.indexOf('END:VEVENT'));
  return {
    start: /DTSTART[^:]*:(\S+)/.exec(vevent)?.[1],
    end: /DTEND[^:]*:(\S+)/.exec(vevent)?.[1],
    summary: /SUMMARY:([^\r]*)/.exec(vevent)?.[1].replace(/^\S+ /, ''),
  };
}

describe('a time after the date wins over a time in the text', () => {
  it.each([
    // The two examples from #247
    ['- [ ] Prep for the 2pm review 📅 2026-12-16 10:00 - 11:00', '20261216T100000', '20261216T110000', 'Prep for the 2pm review'],
    ['- [ ] Meeting 10-11:30 📅 2026-12-16 10:00 - 11:30', '20261216T100000', '20261216T113000', 'Meeting 10-11:30'],
    // Single time after the date gets the default 30 minutes
    ['- [ ] Call about the 9:15 train 📅 2026-12-16 18:00', '20261216T180000', '20261216T183000', 'Call about the 9:15 train'],
    // am/pm after the date
    ['- [ ] Lunch not the 8am one 📅 2026-12-16 1pm - 2pm', '20261216T130000', '20261216T140000', 'Lunch not the 8am one'],
    // Other date emoji
    ['- [ ] Review 3pm notes ⏳ 2026-12-16 09:00', '20261216T090000', '20261216T093000', 'Review 3pm notes'],
    ['- [ ] Review 3pm notes 🛫 2026-12-16 09:00', '20261216T090000', '20261216T093000', 'Review 3pm notes'],
    // Dataview format
    ['- [ ] Prep for the 2pm review [due:: 2026-12-16] 10:00 - 11:00', '20261216T100000', '20261216T110000', 'Prep for the 2pm review'],
    // A bare date (no emoji)
    ['- [ ] Prep for the 2pm review 2026-12-16 10:00', '20261216T100000', '20261216T103000', 'Prep for the 2pm review'],
    // Text after the time is kept
    ['- [ ] Standup 📅 2026-12-16 09:00 - 09:15 room 4', '20261216T090000', '20261216T091500', 'Standup room 4'],
  ])('%s', (line, start, end, summary) => {
    expect(event(line)).toEqual({ start, end, summary });
  });
});

describe('unchanged when no time follows the date', () => {
  it.each([
    // A time anywhere else is still used, and removed from the title, as before
    ['- [ ] 14:00 - 15:00 Meeting 📅 2026-12-16', '20261216T140000', '20261216T150000', 'Meeting'],
    ['- [ ] Meeting at 2pm 📅 2026-12-16', '20261216T140000', '20261216T143000', 'Meeting at'],
    ['- [ ] Meeting 📅 2026-12-16', '20261216', '20261217', 'Meeting'],
    // A time followed by the date is not "after" it
    ['- [ ] Meeting 10:00 📅 2026-12-16', '20261216T100000', '20261216T103000', 'Meeting'],
  ])('%s', (line, start, end, summary) => {
    expect(event(line)).toEqual({ start, end, summary });
  });

  it.each([
    // A time after the created, done or cancelled date isn't the task's time
    ['- [x] Done at 3pm 📅 2026-12-16 ✅ 2026-12-16 18:00', '20261216T150000', 'Done at'],
    ['- [ ] Call at 3pm ➕ 2026-12-01 10:00 📅 2026-12-16', '20261201T150000', 'Call at'],
    ['- [-] Call at 3pm 📅 2026-12-16 ❌ 2026-12-15 10:00', '20261216T150000', undefined],
    ['- [x] Done at 3pm [due:: 2026-12-16] [completion:: 2026-12-16] 18:00', '20261216T150000', undefined],
  ])('%s', (line, start, summary) => {
    // (Summaries of the last two have unrelated, existing quirks, so only the time is checked.)
    expect(event(line)).toMatchObject(summary === undefined ? { start } : { start, summary });
  });

  it('time directly after a date that has another time first: first time after a date wins', () => {
    expect(event('- [ ] Trip 🛫 2026-12-15 09:00 📅 2026-12-16 17:00')).toMatchObject({ start: '20261215T090000', summary: 'Trip' });
  });

  it('Day Planner tasks still take the time at the start of the line', () => {
    const heading = new Date(2026, 11, 17);
    expect(event('- [ ] 09:00 - 09:30 Standup', heading)).toEqual({
      start: '20261217T090000', end: '20261217T093000', summary: '09:00 - 09:30 Standup',
    });
  });
});
