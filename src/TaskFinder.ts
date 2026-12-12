import { ListItemCache, TFile, Vault } from 'obsidian';
import { Task, createTaskFromLine } from './Model/Task';
import { settings } from './SettingsManager';
import { Headings } from './Model/Headings';
import { matchNotAfter } from './RegExpNotAfter';

export class TaskFinder {
  private vault: Vault;

  constructor(vault: Vault) {
    this.vault = vault;
  }

  async findTasks(file: TFile, listItemsCache: ListItemCache[], headings: Headings|undefined): Promise<Task[]> {
    const fileCachedContent: string = await this.vault.cachedRead(file);
    const lines: string[] = fileCachedContent.split('\n');
    // Use encodeURIComponent for the variable parts so reserved URL chars in
    // the vault name or file path (&, ?, #, +, =, space) get percent-encoded.
    // Plain concatenation would produce malformed URLs that calendar apps
    // can't open.
    const fileUri: string =
      'obsidian://open?vault=' + encodeURIComponent(file.vault.getName()) +
      '&file=' + encodeURIComponent(file.path);

    const tasks: Task[] = listItemsCache
      // Get the position of each list item
      .map((markdownListItem: ListItemCache) => {
        return markdownListItem.position.start.line;
      })
      // Get the line and the heading from the line number
      .map((markdownLineNumber: number) => {
        return {
          'markdownLineNumber': markdownLineNumber,
          'markdownLine': lines[markdownLineNumber],
        };
      })
      // Obsidian's metadata cache can lag behind cachedRead, so listItemsCache may reference
      // line indices that no longer exist in the file. Drop those before they hit createTaskFromLine.
      .filter((lineAndHeading) => {
        return typeof lineAndHeading.markdownLine === 'string' && lineAndHeading.markdownLine.length > 0;
      })
      // Create a Task from the line
      .map((lineAndHeading) => {
        // Per-iteration: an untimed task that follows a Day Planner task must
        // NOT inherit the previous task's heading-derived date. Declare the
        // override inside the callback so each task starts with a clean slate.
        let dateOverride: Date|null = null;

        // If the Day Planner plugin format is enabled and the line contains at least one time,
        // then we need to go back up the lines to find the heading which has the date.
        if (settings.isDayPlannerPluginFormatEnabled && headings?.hasHeadings()) {
          if (this.hasTimes(lineAndHeading.markdownLine)) {
            const heading = headings.getHeadingForMarkdownLineNumber(lineAndHeading.markdownLineNumber);
            dateOverride = heading?.getDate ?? null;
          }
        }

        // If the user wants to only include tasks with certain tags, filter them here
        if (settings.isIncludeTasksWithTags) {
          if (!this.hasTag(lineAndHeading.markdownLine, settings.includeTasksWithTags)) {
            return null;
          }
        }

        // If the user wants to exclude tasks with certain tags, filter them here
        if (settings.isExcludeTasksWithTags) {
          if (this.hasTag(lineAndHeading.markdownLine, settings.excludeTasksWithTags)) {
            return null;
          }
        }

        return createTaskFromLine(lineAndHeading.markdownLine, fileUri, dateOverride);
      })
      // Filter out the nulls
      .filter((task: Task | null) => task !== null)
      ;

    return tasks;
  }

  hasTimes(line: string): boolean {
    // Time detection RegExp is related to Daily Planner plugin:
    // https://github.com/ivan-lednev/obsidian-day-planner/blob/HEAD/src/regexp.ts

    // This regular expression is insane
    // It matches on various time formats (HH:MM, HH:MM:SS, HHam/pm, etc)
    // It also does not match the day portion of dates in the yyyy-mm-dd format
    const timeRegExp = /\b(\d{1,2}:(\d{2})(?::\d{2})?\s*(?:[ap][m])?|\d{1,2}\s*[ap][m])\b/i;

    return matchNotAfter(line, timeRegExp, /\d{4}-\d{2}-$/) !== null;
  }

  // Does this line contain any of the tags provided?
  hasTag(line: string, tags: string): boolean {
    if (!tags.includes(' ')) {
      // If tag inclusion/exclusion is enabled then this function will be called for every task that is discovered.
      // This is a small optimisation so that if there is only one tag, then skip the split() and some() loop calls.
      return line.includes(tags);
    }

    return tags.split(' ').some(tag => line.includes(tag));
  }
}
