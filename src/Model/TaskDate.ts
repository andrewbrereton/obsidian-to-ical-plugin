import { matchNotAfter, replaceNotAfter } from '../RegExpNotAfter';

export class TaskDate {
  date: Date;
  name: TaskDateName;

  constructor(date: Date, name: TaskDateName) {
    this.date = date;
    this.name = name;
  }
}

export enum TaskDateName {
  Created = 'Created',
  Scheduled = 'Scheduled',
  Start = 'Start',
  Due = 'Due',
  Done = 'Done',
  Unknown = 'Unknown',
  TimeStart = 'TimeStart',
  TimeEnd = 'TimeEnd',
}

const TaskDateEmojiMap: Record<TaskDateName, string> = {
  [TaskDateName.Created]: '➕',
  [TaskDateName.Scheduled]: '⏳',
  [TaskDateName.Start]: '🛫',
  [TaskDateName.Due]: '📅',
  [TaskDateName.Done]: '✅',
  [TaskDateName.Unknown]: '',
  [TaskDateName.TimeStart]: '',
  [TaskDateName.TimeEnd]: '',
};

// Multiple TaskDateNames map to '' (Unknown, TimeStart, TimeEnd); skip those so the
// reverse lookup of an absent emoji falls through to the `?? Unknown` default below.
const EmojiToTaskDateNameMap: Record<string, TaskDateName> = Object.entries(TaskDateEmojiMap).reduce<Record<string, TaskDateName>>(
  (acc, [key, emoji]) => {
    if (emoji !== '') {
      acc[emoji] = key as TaskDateName;
    }
    return acc;
  },
  {}
);

// Unused. Uncomment if needed in the future
// function getEmojiFromTaskName(taskDateName: TaskDateName): string {
//   return TaskDateEmojiMap[taskDateName] || '';
// }

function getTaskNameFromEmoji(emoji: string): TaskDateName {
  return EmojiToTaskDateNameMap[emoji] ?? TaskDateName.Unknown;
}

// Fixes #42
// If dates are stored in [Dataview Format](https://publish.obsidian.md/tasks/Reference/Task+Formats/Dataview+Format)
// then let's convert it to emoji format before continuing
function convertDataviewToEmoji(markdown: string): string {
  const dataviewFormatCreated = /\[created::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;
  const dataviewFormatScheduled = /\[scheduled::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;
  const dataviewFormatStart = /\[start::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;
  const dataviewFormatDue = /\[due::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;
  const dataviewFormatDone = /\[completion::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;
  const dataviewFormatCancelled = /\[cancelled::\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\s?\]/gi;

  markdown = markdown.replace(dataviewFormatCreated, (match, year, month, day) => {
    return `➕ ${year}-${month}-${day}`;
  });

  markdown = markdown.replace(dataviewFormatScheduled, (match, year, month, day) => {
    return `⏳ ${year}-${month}-${day}`;
  });

  markdown = markdown.replace(dataviewFormatStart, (match, year, month, day) => {
    return `🛫 ${year}-${month}-${day}`;
  });

  markdown = markdown.replace(dataviewFormatDue, (match, year, month, day) => {
    return `📅 ${year}-${month}-${day}`;
  });

  markdown = markdown.replace(dataviewFormatDone, (match, year, month, day) => {
    return `✅ ${year}-${month}-${day}`;
  });

  markdown = markdown.replace(dataviewFormatCancelled, (match, year, month, day) => {
    return `❌ ${year}-${month}-${day}`;
  });

  return markdown;
}

// Day Planner mode: the line sits under a date heading, so we accept loose formats
// including a bare hour ("3pm", "09") as the first numeric token.
const dayPlannerTimeRegExp = /\b(\d{1,2}(?::\d{2})?(?::\d{2})?\s*[ap]m|\d{1,2}(?::\d{2})?(?::\d{2})?)(?:\s*-\s*(\d{1,2}(?::\d{2})?(?::\d{2})?\s*[ap]m|\d{1,2}(?::\d{2})?(?::\d{2})?))?\b/i;

// Inline mode: require HH:MM or H[H][AM/PM] so plain numbers in descriptions don't
// match. inlineTimeNotAfter blocks digits inside dates like "2026-04-20".
const inlineTimeRegExp = /\b(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?|\d{1,2}\s*[ap]m)(?:\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?|\d{1,2}\s*[ap]m))?\b/i;
const inlineTimeNotAfter = /\d{4}-(?:\d{2}-)?$/;

// A time (or time range) written directly after a date, e.g. "📅 2026-12-16 10:00 - 11:00"
// or "[due:: 2026-12-16] 10:00". This is the task's own time, so it wins over any
// time mentioned elsewhere in the text, such as "Prep for the 2pm review" (#247).
// Dates that record when something happened to the task (created ➕, done ✅,
// cancelled ❌) don't count: a time after one of those isn't when the task is.
// Group 1 is the date (and closing bracket), group 2 the start, group 3 the end.
const timeAfterDateRegExp = /(\d{4}-\d{2}-\d{1,2}\]?)\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?|\d{1,2}\s*[ap]m)(?:\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?|\d{1,2}\s*[ap]m))?\b/i;

const timeAfterDateNotAfter = /(?:(?:➕|✅|❌)\s?|\[(?:created|completion|cancelled)::\s?)$/i;

export function hasTimeAfterDate(markdown: string): boolean {
  return matchNotAfter(markdown, timeAfterDateRegExp, timeAfterDateNotAfter) !== null;
}

// Removes every time written directly after a date, keeping the date itself.
export function removeTimesAfterDates(markdown: string): string {
  return replaceNotAfter(markdown, timeAfterDateRegExp, timeAfterDateNotAfter, (match) => match[1]);
}

export function getTaskDatesFromMarkdown(markdown: string, dateOverride: Date|null): TaskDate[] {
  // Convert Dataview Format to Emoji Format
  markdown = convertDataviewToEmoji(markdown);

  // If we have an override date, then just use that instead of trying to derive them
  if (dateOverride !== null) {
    return extractTimeRange(dateOverride, markdown.match(dayPlannerTimeRegExp));
  }

  const dateRegExp = /(?<emoji>➕|⏳|🛫|📅|✅)?\s?(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{1,2})\b/gi;
  const dateMatches = [...markdown.matchAll(dateRegExp)];

  const taskDates: TaskDate[] = dateMatches
    .filter((dateMatch) => {
      // Validate (emoji is optional)
      return  dateMatch?.groups?.day &&
        dateMatch?.groups?.month &&
        dateMatch?.groups?.year;
    })
    .map((dateMatch) => {
      // Create TaskDate
      const taskDateName = getTaskNameFromEmoji(dateMatch?.groups?.emoji ?? '');
      const year = parseInt(dateMatch?.groups?.year ?? '', 10);
      const monthIndex = parseInt(dateMatch?.groups?.month ?? '', 10) - 1;
      const day = parseInt(dateMatch?.groups?.day ?? '', 10);
      const date = new Date(year, monthIndex, day);

      return new TaskDate(date, taskDateName);
    });

  if (taskDates.length > 0) {
    const timeAfterDate = matchNotAfter(markdown, timeAfterDateRegExp, timeAfterDateNotAfter);
    taskDates.push(...(timeAfterDate
      ? createTimeRange(taskDates[0].date, timeAfterDate[2], timeAfterDate[3])
      : extractTimeRange(taskDates[0].date, matchNotAfter(markdown, inlineTimeRegExp, inlineTimeNotAfter))));
  }

  return taskDates;
}

function extractTimeRange(baseDate: Date, match: RegExpMatchArray | null): TaskDate[] {
  if (!match) {
    return [];
  }

  return createTimeRange(baseDate, match[1], match[2]);
}

function createTimeRange(baseDate: Date, start: string, end: string | undefined): TaskDate[] {
  const timeStart = createTimeDate(baseDate, start);
  const timeEnd = end !== undefined
    ? createTimeDate(baseDate, end)
    : addMinutes(timeStart, DEFAULT_EVENT_DURATION_MINUTES);

  return [
    new TaskDate(timeStart, TaskDateName.TimeStart),
    new TaskDate(timeEnd, TaskDateName.TimeEnd),
  ];
}

// A start time with no end time gets this duration. Done with Date arithmetic
// so an end past midnight rolls to the next day (#243).
const DEFAULT_EVENT_DURATION_MINUTES = 30;

function addMinutes(date: Date, minutes: number): Date {
  const result = new Date(date.getTime());
  result.setMinutes(result.getMinutes() + minutes);
  return result;
}

function createTimeDate(dateOverride: Date, timeString: string): Date {
  const year = dateOverride.getFullYear();
  const month = dateOverride.getMonth();
  const day = dateOverride.getDate();

  // This regex matches hours, optional minutes, optional seconds, and optional AM/PM with various spacings
  const timeRegex = /(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*([ap]m)?/i;
  const match = timeString.match(timeRegex);

  if (!match) throw new Error('Invalid time format');

  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const second = match[3] ? parseInt(match[3], 10) : 0;
  const amPmIndicator = match[4];

  // Adjust for AM/PM
  if (amPmIndicator) {
    if (amPmIndicator.toLowerCase() === 'pm' && hour < 12) hour += 12;
    if (amPmIndicator.toLowerCase() === 'am' && hour === 12) hour = 0;
  }

  return new Date(year, month, day, hour, minute, second);
}

export function hasTime(taskDate: TaskDate): boolean {
  // Create a new Date object representing the start of the day (midnight) of the input date
  const startOfDay = new Date(taskDate.date);
  startOfDay.setHours(0, 0, 0, 0);

  // Compare the original date to the start of the day
  // If they are not equal, time has been set
  return taskDate.date.getTime() !== startOfDay.getTime();
}
