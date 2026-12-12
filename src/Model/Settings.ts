export const HOW_TO_PARSE_INTERNAL_LINKS = {
  DoNotModifyThem: 'Do not modify them (default)',
  KeepTitle: 'Keep the title',
  PreferTitle: 'Prefer the title',
  RemoveThem: 'Remove them',
};

export const INCLUDE_EVENTS_OR_TODOS = {
  EventsOnly: 'Events only',
  EventsAndTodos: 'Events and TODO items',
  TodosOnly: 'TODO items only',
};

export const HOW_TO_PROCESS_MULTIPLE_DATES = {
  PreferDueDate: 'Prefer due date (default)',
  PreferStartDate: 'Prefer start date',
  CreateMultipleEvents: 'Create an event per start/scheduled/due date',
};

export interface Settings {
  githubPersonalAccessToken: string;
  githubGistId: string;
  githubUsername: string;
  filename: string;
  isPeriodicSaveEnabled: boolean;
  periodicSaveInterval: number;
  isSaveToGistEnabled: boolean;
  isSaveToFileEnabled: boolean;
  isSaveToWebEnabled: boolean;
  savePath: string;
  saveFileName: string;
  saveFileExtension: string;
  howToParseInternalLinks: string;
  ignoreCompletedTasks: boolean;
  ignoreCancelledTasks: boolean;
  hasSeenCancelledTasksNotice: boolean;
  isDebug: boolean;
  includeEventsOrTodos: string;
  isOnlyTasksWithoutDatesAreTodos: boolean;
  ignoreOldTasks: boolean;
  oldTaskInDays: number;
  howToProcessMultipleDates: string;
  isDayPlannerPluginFormatEnabled: boolean;
  isIncludeTasksWithTags: boolean;
  includeTasksWithTags: string;
  isExcludeTasksWithTags: boolean;
  excludeTasksWithTags: string;
  rootPath: string;
  isIncludeLinkInDescription: boolean;
  isIncludeLocation: boolean;
  secretKey: string;
  isAllDayFormattingEnabled: boolean;
  isIncludeTimezone: boolean;
  isAlarmsEnabled: boolean;
  timedEventAlarmOffsetMinutes: number;
  allDayAlarmOffsetHours: number;
}

export const DEFAULT_SETTINGS: Settings = {
  githubPersonalAccessToken: '',
  githubGistId: '',
  githubUsername: '',
  filename: 'obsidian.ics',
  isPeriodicSaveEnabled: true,
  periodicSaveInterval: 5,
  isSaveToGistEnabled: false,
  isSaveToFileEnabled: false,
  isSaveToWebEnabled: false,
  savePath: '',
  saveFileName: '',
  saveFileExtension: '.ical',
  howToParseInternalLinks: 'DoNotModifyThem', // HOW_TO_PARSE_INTERNAL_LINKS.DoNotModifyThem,
  ignoreCompletedTasks: false,
  ignoreCancelledTasks: true,
  hasSeenCancelledTasksNotice: false,
  isDebug: false,
  includeEventsOrTodos: 'EventsOnly', // INCLUDE_EVENTS_OR_TODOS.EventsOnly
  isOnlyTasksWithoutDatesAreTodos: true,
  ignoreOldTasks: false,
  oldTaskInDays: 365,
  howToProcessMultipleDates: 'PreferDueDate', // HOW_TO_PROCESS_MULTIPLE_DATES.PreferDueDate,
  isDayPlannerPluginFormatEnabled: false,
  isIncludeTasksWithTags: false,
  includeTasksWithTags: '#calendar',
  isExcludeTasksWithTags: false,
  excludeTasksWithTags: '#ignore',
  rootPath: '/',
  isIncludeLinkInDescription: false,
  isIncludeLocation: true,
  secretKey: '',
  isAllDayFormattingEnabled: true,
  isIncludeTimezone: true,
  isAlarmsEnabled: false,
  timedEventAlarmOffsetMinutes: 0,
  allDayAlarmOffsetHours: 9,
};
