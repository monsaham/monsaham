const { BANNED_PHRASES } = require('../config/constants');

const WORD_CHAR_PATTERN = /[\p{L}\p{N}]/u;

function isWordChar(character) {
  return WORD_CHAR_PATTERN.test(character);
}

function hasWholePhrase(text, phrase) {
  const haystack = text.toLowerCase();
  const needle = phrase.toLowerCase();
  let searchFrom = 0;

  while (searchFrom <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, searchFrom);
    if (index === -1) {
      return false;
    }

    const before = index === 0 ? '' : haystack[index - 1];
    const afterIndex = index + needle.length;
    const after = afterIndex >= haystack.length ? '' : haystack[afterIndex];
    const startsAtBoundary = before === '' || !isWordChar(before);
    const endsAtBoundary = after === '' || !isWordChar(after);

    if (startsAtBoundary && endsAtBoundary) {
      return true;
    }

    searchFrom = index + 1;
  }

  return false;
}

class ComplianceFilter {
  static isClean(text) {
    if (typeof text !== 'string') {
      return false;
    }

    return !BANNED_PHRASES.some((phrase) => hasWholePhrase(text, phrase));
  }
}

module.exports = ComplianceFilter;
