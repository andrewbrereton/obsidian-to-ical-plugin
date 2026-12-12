import { Plugin } from 'obsidian';
import { log } from './Logger';
import { DEFAULT_SETTINGS, Settings } from './Model/Settings';
import { migrateSecretsToStore, SecretStore } from './SecretStore';

// Settings class in instantiated using a singleton pattern
class SettingsManager {
  private static instance: SettingsManager;
  // Populated by loadSettings() which is awaited from createInstance() before
  // anyone can read settings — strict-mode definite-assignment is safe here.
  private settings!: Settings;
  private plugin: Plugin;
  private secretStore: SecretStore;

  private constructor(plugin: Plugin) {
    this.plugin = plugin;
    this.secretStore = new SecretStore();
  }

  public static async createInstance(plugin: Plugin): Promise<SettingsManager> {
    SettingsManager.instance = new SettingsManager(plugin);
    await this.instance.loadSettings();

    return SettingsManager.instance;
  }

  public static get settingsManager(): SettingsManager {
    return SettingsManager.instance;
  }

  public async loadSettings() {
    log('Load settings');
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.plugin.loadData());

    // One-shot migration: lift secret fields out of data.json into the
    // SecretStore so they live in per-device localStorage instead of the
    // synced/committable vault data file. Idempotent — if a secret already
    // exists in the store, the legacy value is dropped.
    if (migrateSecretsToStore(this.settings, this.secretStore)) {
      log('Secrets migrated from data.json to SecretStore');
    }

    // Because we may be applying new default settings to the settings that were loaded from the filesystem,
    // I think we should save these settings back to the filesystem.
    await this.plugin.saveData(this.settings);
  }

  public async saveSettings() {
    log('Save settings');
    await this.plugin.saveData(this.settings);
  }

  public settingsWithoutSecrets(): Settings {
    return Object.assign({}, this.settings, {
      githubPersonalAccessToken: '<redacted>',
      githubGistId: '<redacted>',
      githubUsername: '<redacted>',
      secretKey: '<redacted>',
    });
  }

  public get githubPersonalAccessToken(): string {
    return this.secretStore.get('githubPersonalAccessToken');
  }

  public set githubPersonalAccessToken(githubPersonalAccessToken: string) {
    this.secretStore.set('githubPersonalAccessToken', githubPersonalAccessToken);
  }

  public get githubGistId(): string {
    return this.settings.githubGistId;
  }

  public set githubGistId(githubGistId: string) {
    this.settings.githubGistId = githubGistId;
    void this.saveSettings();
  }

  public get githubUsername(): string {
    return this.settings.githubUsername;
  }

  public set githubUsername(githubUsername: string) {
    this.settings.githubUsername = githubUsername;
    void this.saveSettings();
  }

  public get filename(): string {
    return this.settings.filename;
  }

  public set filename(filename: string) {
    this.settings.filename = filename;
    void this.saveSettings();
  }

  public get isPeriodicSaveEnabled(): boolean {
    return this.settings.isPeriodicSaveEnabled;
  }

  public set isPeriodicSaveEnabled(isPeriodicSaveEnabled: boolean) {
    this.settings.isPeriodicSaveEnabled = isPeriodicSaveEnabled;
    void this.saveSettings();
  }

  public get periodicSaveInterval(): number {
    return this.settings.periodicSaveInterval;
  }

  public set periodicSaveInterval(periodicSaveInterval: number) {
    this.settings.periodicSaveInterval = periodicSaveInterval;
    void this.saveSettings();
  }

  public get isSaveToGistEnabled(): boolean {
    return this.settings.isSaveToGistEnabled;
  }

  public set isSaveToGistEnabled(isSaveToGistEnabled: boolean) {
    this.settings.isSaveToGistEnabled = isSaveToGistEnabled;
    void this.saveSettings();
  }

  public get isSaveToFileEnabled(): boolean {
    return this.settings.isSaveToFileEnabled;
  }

  public set isSaveToFileEnabled(isSaveToFileEnabled: boolean) {
    this.settings.isSaveToFileEnabled = isSaveToFileEnabled;
    void this.saveSettings();
  }

  public get savePath(): string {
    return this.settings.savePath;
  }

  public set savePath(savePath: string) {
    this.settings.savePath = savePath;
    void this.saveSettings();
  }

  public get saveFileName(): string {
    return this.settings.saveFileName;
  }

  public set saveFileName(saveFileName: string) {
    this.settings.saveFileName = saveFileName;
    void this.saveSettings();
  }

  public get saveFileExtension(): string {
    return this.settings.saveFileExtension;
  }

  public set saveFileExtension(saveFileExtension: string) {
    this.settings.saveFileExtension = saveFileExtension;
    void this.saveSettings();
  }

  public get howToParseInternalLinks(): string {
    return this.settings.howToParseInternalLinks;
  }

  public set howToParseInternalLinks(howToParseInternalLinks: string) {
    this.settings.howToParseInternalLinks = howToParseInternalLinks;
    void this.saveSettings();
  }

  public get ignoreCompletedTasks(): boolean {
    return this.settings.ignoreCompletedTasks;
  }

  public set ignoreCompletedTasks(ignoreCompletedTasks: boolean) {
    this.settings.ignoreCompletedTasks = ignoreCompletedTasks;
    void this.saveSettings();
  }

  public get ignoreCancelledTasks(): boolean {
    return this.settings.ignoreCancelledTasks;
  }

  public set ignoreCancelledTasks(ignoreCancelledTasks: boolean) {
    this.settings.ignoreCancelledTasks = ignoreCancelledTasks;
    void this.saveSettings();
  }

  public get hasSeenCancelledTasksNotice(): boolean {
    return this.settings.hasSeenCancelledTasksNotice;
  }

  public set hasSeenCancelledTasksNotice(hasSeenCancelledTasksNotice: boolean) {
    this.settings.hasSeenCancelledTasksNotice = hasSeenCancelledTasksNotice;
    void this.saveSettings();
  }

  public get isDebug(): boolean {
    return this.settings.isDebug;
  }

  public set isDebug(isDebug: boolean) {
    this.settings.isDebug = isDebug;
    void this.saveSettings();
  }

  public get ignoreOldTasks(): boolean {
    return this.settings.ignoreOldTasks;
  }

  public set ignoreOldTasks(ignoreOldTasks: boolean) {
    this.settings.ignoreOldTasks = ignoreOldTasks;
    void this.saveSettings();
  }

  public get oldTaskInDays(): number {
    return this.settings.oldTaskInDays;
  }

  public set oldTaskInDays(oldTaskInDays: number) {
    this.settings.oldTaskInDays = oldTaskInDays;
    void this.saveSettings();
  }

  public get howToProcessMultipleDates(): string {
    return this.settings.howToProcessMultipleDates;
  }

  public set howToProcessMultipleDates(howToProcessMultipleDates: string) {
    this.settings.howToProcessMultipleDates = howToProcessMultipleDates;
    void this.saveSettings();
  }

  public get includeEventsOrTodos(): string {
    return this.settings.includeEventsOrTodos;
  }

  public set includeEventsOrTodos(includeEventsOrTodos: string) {
    this.settings.includeEventsOrTodos = includeEventsOrTodos;
    void this.saveSettings();
  }

  public get isOnlyTasksWithoutDatesAreTodos(): boolean {
    return this.settings.isOnlyTasksWithoutDatesAreTodos;
  }

  public set isOnlyTasksWithoutDatesAreTodos(isOnlyTasksWithoutDatesAreTodos: boolean) {
    this.settings.isOnlyTasksWithoutDatesAreTodos = isOnlyTasksWithoutDatesAreTodos;
    void this.saveSettings();
  }

  public get isDayPlannerPluginFormatEnabled(): boolean {
    return this.settings.isDayPlannerPluginFormatEnabled;
  }

  public set isDayPlannerPluginFormatEnabled(isDayPlannerPluginFormatEnabled: boolean) {
    this.settings.isDayPlannerPluginFormatEnabled = isDayPlannerPluginFormatEnabled;
    void this.saveSettings();
  }

  public get isIncludeTasksWithTags(): boolean {
    return this.settings.isIncludeTasksWithTags;
  }

  public set isIncludeTasksWithTags(isIncludeTasksWithTags: boolean) {
    this.settings.isIncludeTasksWithTags = isIncludeTasksWithTags;
    void this.saveSettings();
  }

  public get includeTasksWithTags(): string {
    return this.settings.includeTasksWithTags;
  }

  public set includeTasksWithTags(includeTasksWithTags: string) {
    this.settings.includeTasksWithTags = includeTasksWithTags;
    void this.saveSettings();
  }

  public get isExcludeTasksWithTags(): boolean {
    return this.settings.isExcludeTasksWithTags;
  }

  public set isExcludeTasksWithTags(isExcludeTasksWithTags: boolean) {
    this.settings.isExcludeTasksWithTags = isExcludeTasksWithTags;
    void this.saveSettings();
  }

  public get excludeTasksWithTags(): string {
    return this.settings.excludeTasksWithTags;
  }

  public set excludeTasksWithTags(excludeTasksWithTags: string) {
    this.settings.excludeTasksWithTags = excludeTasksWithTags;
    void this.saveSettings();
  }

  public get rootPath(): string {
    return this.settings.rootPath;
  }

  public set rootPath(rootPath: string) {
    this.settings.rootPath = rootPath;
    void this.saveSettings();
  }

  public get isIncludeLinkInDescription(): boolean {
    return this.settings.isIncludeLinkInDescription;
  }

  public set isIncludeLinkInDescription(isIncludeLinkInDescription: boolean) {
    this.settings.isIncludeLinkInDescription = isIncludeLinkInDescription;
    void this.saveSettings();
  }

  public get isIncludeLocation(): boolean {
    return this.settings.isIncludeLocation;
  }

  public set isIncludeLocation(isIncludeLocation: boolean) {
    this.settings.isIncludeLocation = isIncludeLocation;
    void this.saveSettings();
  }

  public get secretKey(): string {
    return this.secretStore.get('secretKey');
  }

  public set secretKey(secretKey: string) {
    this.secretStore.set('secretKey', secretKey);
  }

  public get isSaveToWebEnabled(): boolean {
    return this.settings.isSaveToWebEnabled;
  }

  public set isSaveToWebEnabled(isSaveToWebEnabled: boolean) {
    this.settings.isSaveToWebEnabled = isSaveToWebEnabled;
    void this.saveSettings();
  }

  public get isAllDayFormattingEnabled(): boolean {
    return this.settings.isAllDayFormattingEnabled;
  }

  public set isAllDayFormattingEnabled(isAllDayFormattingEnabled: boolean) {
    this.settings.isAllDayFormattingEnabled = isAllDayFormattingEnabled;
    void this.saveSettings();
  }

  public get isIncludeTimezone(): boolean {
    return this.settings.isIncludeTimezone;
  }

  public set isIncludeTimezone(isIncludeTimezone: boolean) {
    this.settings.isIncludeTimezone = isIncludeTimezone;
    void this.saveSettings();
  }

  public get isAlarmsEnabled(): boolean {
    return this.settings.isAlarmsEnabled;
  }

  public set isAlarmsEnabled(isAlarmsEnabled: boolean) {
    this.settings.isAlarmsEnabled = isAlarmsEnabled;
    void this.saveSettings();
  }

  public get timedEventAlarmOffsetMinutes(): number {
    return this.settings.timedEventAlarmOffsetMinutes;
  }

  public set timedEventAlarmOffsetMinutes(timedEventAlarmOffsetMinutes: number) {
    this.settings.timedEventAlarmOffsetMinutes = timedEventAlarmOffsetMinutes;
    void this.saveSettings();
  }

  public get allDayAlarmOffsetHours(): number {
    return this.settings.allDayAlarmOffsetHours;
  }

  public set allDayAlarmOffsetHours(allDayAlarmOffsetHours: number) {
    this.settings.allDayAlarmOffsetHours = allDayAlarmOffsetHours;
    void this.saveSettings();
  }
}

export let settings: SettingsManager = SettingsManager.settingsManager;

export async function initSettingsManager(plugin: Plugin): Promise<SettingsManager> {
  settings = await SettingsManager.createInstance(plugin);

  return settings;
}
