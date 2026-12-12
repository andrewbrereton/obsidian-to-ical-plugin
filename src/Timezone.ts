// The device's IANA timezone (e.g. "Australia/Melbourne"), or null if it
// can't be determined. Only well-formed names are returned, since the value
// is written verbatim into the calendar.
export function getDeviceTimezone(): string | null {
  let timeZone: string | undefined;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return null;
  }
  if (!timeZone || !/^[A-Za-z0-9_+\-/]+$/.test(timeZone)) {
    return null;
  }
  return timeZone;
}
