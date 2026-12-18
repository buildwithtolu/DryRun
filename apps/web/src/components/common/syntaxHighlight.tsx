import type { ReactNode } from 'react';

const KEYWORDS = new Set([
  'function',
  'const',
  'let',
  'var',
  'if',
  'return',
  'for',
  'async',
  'await',
  'new',
  'true',
  'false',
]);

const TOKEN_RE =
  /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b\d+\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b)/g;

/** Tokenizes a single line of JS source for clean light-theme syntax highlighting. */
export function highlightLine(lineText: string): ReactNode[] {
  if (!lineText) return [' '];
  const parts: ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(lineText)) !== null) {
    if (match.index > lastIdx) {
      parts.push(lineText.slice(lastIdx, match.index));
    }
    const token = match[0];
    const nextChar = lineText[match.index + token.length];
    let cls = '';

    if (token.startsWith('"') || token.startsWith("'")) {
      cls = 'tok-str';
    } else if (/^\d+$/.test(token)) {
      cls = 'tok-num';
    } else if (KEYWORDS.has(token)) {
      cls = 'tok-kw';
    } else if (nextChar === '(') {
      cls = 'tok-fn';
    }

    if (cls) {
      parts.push(
        <span key={`${match.index}-${token}`} className={cls}>
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < lineText.length) {
    parts.push(lineText.slice(lastIdx));
  }
  return parts;
}
