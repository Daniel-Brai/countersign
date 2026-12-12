const MAX_KEYS = 5;

const isUpperOrDigit = (char: string): boolean => (char >= 'A' && char <= 'Z') || (char >= '0' && char <= '9');

const isDigit = (char: string): boolean => char >= '0' && char <= '9';

const every = (text: string, test: (char: string) => boolean): boolean => {
  for (const char of text) {
    if (!test(char)) {
      return false;
    }
  }

  return true;
};

const isKeyChar = (char: string): boolean => isUpperOrDigit(char) || char === '-';

export const isIssueKey = (token: string): boolean => {
  const dash = token.indexOf('-');

  if (dash < 2) {
    return false;
  }

  const project = token.slice(0, dash);
  const number = token.slice(dash + 1);
  const startsWithLetter = project[0] !== undefined && !isDigit(project[0]);

  return startsWithLetter && every(project, isUpperOrDigit) && number.length > 0 && every(number, isDigit);
};

const tokens = (text: string): ReadonlyArray<string> => {
  const found: Array<string> = [];
  let current = '';

  for (const char of text) {
    if (isKeyChar(char)) {
      current += char;
      continue;
    }

    found.push(current);
    current = '';
  }

  found.push(current);

  return found;
};

const keysInToken = (token: string): ReadonlyArray<string> => {
  const parts = token.split('-');

  return parts.slice(1).map((number, index) => `${parts[index] ?? ''}-${number}`).filter(isIssueKey);
};

export const issueKeysIn = (text: string): ReadonlyArray<string> => {
  const keys = tokens(text).flatMap(keysInToken);

  return [...new Set(keys)].slice(0, MAX_KEYS);
};
