import { matchNotAfter, replaceNotAfter } from '../RegExpNotAfter';

describe('matchNotAfter', () => {
  const time = /\b(\d{1,2}:\d{2})\b/;
  const afterDate = /\d{4}-\d{2}-$/;

  it('returns the first match when nothing excluded comes before it', () => {
    const match = matchNotAfter('Call at 10:30', time, afterDate);
    expect(match?.[1]).toBe('10:30');
    expect(match?.index).toBe(8);
  });

  it('skips a match that comes straight after excluded text and keeps looking', () => {
    const match = matchNotAfter('2026-04-20:15 then 9:45', /\b(\d{1,2}:\d{2})\b/, afterDate);
    expect(match?.[1]).toBe('9:45');
  });

  it('retries from the next character after a skipped match', () => {
    // "20:15" is skipped because it comes after "2026-04-", but "0:15" is not.
    const match = matchNotAfter('2026-04-20:15', /(\d{1,2}:\d{2})/, afterDate);
    expect(match?.[1]).toBe('0:15');
  });

  it('returns null when every match is excluded', () => {
    expect(matchNotAfter('2026-04-20:15', time, afterDate)).toBeNull();
  });

  it('checks the position after leading whitespace in the match', () => {
    const withSpace = /\s*\b(\d{1,2}:\d{2})\b/;
    expect(matchNotAfter('x 10:30', withSpace, /x $/)).toBeNull();
    expect(matchNotAfter('y 10:30', withSpace, /x $/)?.[1]).toBe('10:30');
  });

  it('keeps the pattern flags other than global', () => {
    expect(matchNotAfter('at 3PM', /\b(\d{1,2}\s*[ap]m)\b/i, afterDate)?.[1]).toBe('3PM');
  });
});

describe('replaceNotAfter', () => {
  const afterDate = /\d{4}-(?:\d{2}-)?$/;
  const time = /\s*\b\d{1,2}:\d{2}\b\s*/g;

  it('replaces every match not excluded and leaves excluded ones alone', () => {
    expect(replaceNotAfter('a 10:00 b 2026-04-20:15 c 11:30 d', time, afterDate, () => ' '))
      .toBe('a b 2026-04-20:15 c d');
  });

  it('passes each match to the replacer', () => {
    expect(replaceNotAfter('2026-04-20 10:00 and 2026-05-01 11:00', /(\d{4}-\d{2}-\d{2}) \d{1,2}:\d{2}/g, /✅ ?$/, (m) => m[1]))
      .toBe('2026-04-20 and 2026-05-01');
  });

  it('returns the text unchanged when nothing matches', () => {
    expect(replaceNotAfter('no times here', time, afterDate, () => '!')).toBe('no times here');
  });
});
