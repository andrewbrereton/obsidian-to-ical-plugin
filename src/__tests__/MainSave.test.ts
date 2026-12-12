jest.mock('obsidian', () => ({
  moment: jest.fn(),
  Plugin: class {},
  TFile: class {},
}));

// @octokit/rest is ESM and Jest's CJS pipeline can't parse it.
jest.mock('@octokit/rest', () => ({ Octokit: class {} }));

const mockSettings = {
  secretKey: '',
  rootPath: '/',
  includeEventsOrTodos: 'EventsOnly',
  howToProcessMultipleDates: 'PreferDueDate',
  isIncludeLinkInDescription: false,
  isIncludeLocation: true,
  isOnlyTasksWithoutDatesAreTodos: true,
  isDayPlannerPluginFormatEnabled: false,
  isSaveToGistEnabled: true,
  isSaveToFileEnabled: true,
  isSaveToWebEnabled: false,
  settingsWithoutSecrets: () => ({}),
};

jest.mock('../SettingsManager', () => ({
  settings: mockSettings,
}));

import { Main } from '../Main';

function makeMain(getMarkdownFiles: () => unknown[] = () => []) {
  const statusBar = {
    scanning: jest.fn(),
    building: jest.fn(),
    saving: jest.fn(),
    synced: jest.fn(),
    scanError: jest.fn(),
    saveError: jest.fn(),
  };
  const app = {
    vault: { getName: () => 'test-vault', getMarkdownFiles, cachedRead: jest.fn() },
    metadataCache: { getFileCache: jest.fn() },
  };
  const main = new Main(app as never, statusBar as never);
  const saveToGist = jest.spyOn(main, 'saveToGist').mockResolvedValue(undefined);
  const saveToFile = jest.spyOn(main, 'saveToFile').mockResolvedValue(undefined);
  return { main, statusBar, saveToGist, saveToFile };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => { resolve = r; });
  return { promise, resolve };
}

describe('Main.start result', () => {
  it('resolves with no failures when every destination saves', async () => {
    const { main, saveToGist, saveToFile } = makeMain();

    await expect(main.start()).resolves.toEqual([]);
    expect(saveToGist).toHaveBeenCalledTimes(1);
    expect(saveToFile).toHaveBeenCalledTimes(1);
  });

  it('names the destination that failed and still saves the others', async () => {
    const { main, statusBar, saveToGist, saveToFile } = makeMain();
    saveToGist.mockRejectedValue(new Error('401 Bad credentials'));

    await expect(main.start()).resolves.toEqual(['Gist']);
    expect(saveToFile).toHaveBeenCalledTimes(1);
    expect(statusBar.saveError).toHaveBeenCalledWith('Gist', expect.any(Error));
  });

  it('reports a scan failure instead of throwing', async () => {
    const { main, statusBar } = makeMain(() => {
      throw new Error('vault unavailable');
    });

    await expect(main.start()).resolves.toEqual(['Scan']);
    expect(statusBar.scanError).toHaveBeenCalled();
  });
});

describe('Main.start overlapping calls', () => {
  it('queues one more run after the current one instead of running in parallel', async () => {
    const { main, saveToFile } = makeMain();
    const firstSave = deferred();
    saveToFile.mockImplementationOnce(() => firstSave.promise);

    const first = main.start();
    await Promise.resolve();
    const second = main.start();
    const third = main.start();

    // Callers that arrive during a run share the single queued run.
    expect(third).toBe(second);
    // The queued run has not started: only the first run is saving.
    await Promise.resolve();
    expect(saveToFile).toHaveBeenCalledTimes(1);

    firstSave.resolve();
    await expect(first).resolves.toEqual([]);
    await expect(second).resolves.toEqual([]);
    expect(saveToFile).toHaveBeenCalledTimes(2);

    // Once idle, a new call starts a fresh run.
    await main.start();
    expect(saveToFile).toHaveBeenCalledTimes(3);
  });
});
