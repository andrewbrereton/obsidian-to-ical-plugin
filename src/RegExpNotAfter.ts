// A negative lookbehind, (?<!...), can't be parsed on iOS before 16.4, and a
// regex that fails to parse stops the whole plugin from loading. These helpers
// do the same job without one: they skip any match of `pattern` that comes
// straight after text matched by `notAfter`, which must end with `$`.
//
// The check is made where the match's first non-whitespace character is, which
// is where a lookbehind written after a leading \s* would sit. After a skipped
// match the search goes on from the next character, as the regex engine does
// when a lookbehind fails.

function findNotAfter(text: string, pattern: RegExp, notAfter: RegExp, from: number): RegExpExecArray | null {
  const regExp = new RegExp(pattern.source, pattern.flags.replace('g', '') + 'g');
  regExp.lastIndex = from;

  let match: RegExpExecArray | null;
  while ((match = regExp.exec(text)) !== null) {
    const position = match.index + (/^\s*/.exec(match[0])?.[0].length ?? 0);
    if (!notAfter.test(text.slice(0, position))) {
      return match;
    }
    regExp.lastIndex = position + 1;
  }

  return null;
}

// The first match of `pattern` that doesn't come straight after `notAfter`.
export function matchNotAfter(text: string, pattern: RegExp, notAfter: RegExp): RegExpExecArray | null {
  return findNotAfter(text, pattern, notAfter, 0);
}

// Replaces every match of `pattern` that doesn't come straight after `notAfter`.
export function replaceNotAfter(
  text: string,
  pattern: RegExp,
  notAfter: RegExp,
  replacer: (match: RegExpExecArray) => string,
): string {
  let result = '';
  let copiedUpTo = 0;
  let searchFrom = 0;
  let match: RegExpExecArray | null;

  while ((match = findNotAfter(text, pattern, notAfter, searchFrom)) !== null) {
    result += text.slice(copiedUpTo, match.index) + replacer(match);
    copiedUpTo = match.index + match[0].length;
    searchFrom = match[0].length === 0 ? copiedUpTo + 1 : copiedUpTo;
  }

  return result + text.slice(copiedUpTo);
}
