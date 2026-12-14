"use strict";

const {
  appendIgnoreMismatch,
  extractHeadings,
  forEachWordSpan,
  getIgnoreWords,
  wordCoveredByIgnoreWords,
  isRuleSuppressedByComment,
  parseHeadingNumberPrefix,
  pathMatchesAny,
  replaceCore,
  stripInlineCode,
  stripWordPunctuation,
} = require("./utils.js");

/** Token looks like a file name (e.g. README.md, package.json, Makefile); suggest backticks instead of case change. */
const RE_FILE_LIKE = /^[^\s`]*[A-Za-z][^\s`]*\.[A-Za-z0-9]+$/;

/** Match HTML/XML entity (e.g. &rArr; &#8230; &#x2192;) so we skip title-case checks (ASCII-safe special chars). */
const RE_HTML_ENTITY = /^[^A-Za-z0-9]*&(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);[^A-Za-z0-9]*$/;

/** Scientific notation (e.g. 5e, 1e6, 2.5e-10); skip so "e" is not flagged for capitalization. */
const RE_SCIENTIFIC = /^\d+(?:\.\d+)?[eE][+-]?\d*$/;

/** Markdown link [text](url); used to strip for main title-case check and to replace with placeholder in applyTitleCase. */
const RE_MARKDOWN_LINK = /\[[^\]]*\]\s*\([^)]*\)/g;

/** Capture link text and url for parsing; use exec in loop. */
const RE_MARKDOWN_LINK_CAPTURE = /\[([^\]]*)\]\s*\(([^)]*)\)/g;

/** Placeholder sentinels for inline code in applyTitleCase (private-use Unicode, not control chars). */
const PLACEHOLDER_START = "\uE000";
const PLACEHOLDER_END = "\uE001";

function isHtmlEntity(segment) {
  return typeof segment === "string" && RE_HTML_ENTITY.test(segment.trim());
}
const FILENAME_NO_EXT = new Set(["makefile", "dockerfile", "dockerignore", "gitignore", "gitattributes", "npmrc", "editorconfig"]);

function looksLikeFileName(token) {
  if (!token || typeof token !== "string") return false;
  const t = token.trim();
  if (RE_FILE_LIKE.test(t)) return true;
  const lower = t.toLowerCase();
  return FILENAME_NO_EXT.has(lower) || FILENAME_NO_EXT.has(lower.replace(/^\./, ""));
}

/** Word contains underscore and looks like an identifier (e.g. sba_result, my_var); suggest backticks. */
function looksLikeIdentifier(token) {
  if (!token || typeof token !== "string") return false;
  const core = stripWordPunctuation(token);
  return core.length > 0 && /_/.test(core) && /^[A-Za-z0-9_]+$/.test(core);
}

/** Default lowercase words for AP-style headings (unless first/last/subphrase-start). */
const DEFAULT_LOWERCASE_WORDS = new Set([
  // Articles
  "a", "an", "the",

  // Coordinating conjunctions
  "and", "but", "for", "nor", "or", "so", "yet",

  // Prepositions (3 letters or fewer) and infinitive "to"
  "as", "at", "by", "in", "of", "off", "on", "out", "per", "to", "up", "via",

  // Short verb/pronoun (AP: lowercase when not first/last)
  "is", "its",

  // Comparison/citations
  "v", "vs",
]);

/** Words that commonly precede a single-letter label (e.g. Phase A, Step B, Appendix A, Type A). */
const LABEL_PARENT_WORDS = new Set([
  "appendix", "category", "chapter", "class", "grade", "item", "letter", "level", "module",
  "option", "part", "phase", "section", "stage", "step", "tier", "type", "unit", "version",
]);

/**
 * Check if a word starts with an uppercase letter (A-Z).
 * @param {string} w
 * @returns {boolean}
 */
function startsWithUpper(w) {
  const core = stripWordPunctuation(w);
  const firstAlpha = core.match(/[A-Za-z]/)?.[0];
  return firstAlpha != null && /[A-Z]/.test(firstAlpha);
}

/**
 * Check if a word is all lowercase (ignoring leading/trailing punctuation).
 * @param {string} w
 * @returns {boolean}
 */
function isAllLower(w) {
  const core = stripWordPunctuation(w);
  return core === core.toLowerCase() && /[a-z]/.test(core);
}

/**
 * True if this position is exempt from lowercase (first/last/subphrase start/hyphen compound segment/single-letter label).
 * @param {{ isFirst: boolean, isLast: boolean, isSubphraseStart?: boolean, isHyphenCompoundStart?: boolean, isHyphenCompoundSegment?: boolean, isPhaseLabel?: boolean }} opts
 * @returns {boolean}
 */
function isExemptFromLowercase(opts) {
  const { isFirst, isLast, isSubphraseStart, isHyphenCompoundStart, isHyphenCompoundSegment, isPhaseLabel } = opts;
  return Boolean(isFirst || isLast || isSubphraseStart || isHyphenCompoundStart || isHyphenCompoundSegment || isPhaseLabel);
}

/**
 * Label for error message: "first", "last", or "major" word in title case.
 * @param {{ isFirst: boolean, isLast: boolean, isSubphraseStart?: boolean }} opts
 * @returns {"first"|"last"|"major"}
 */
function getCapitalizationKind(opts) {
  const { isFirst, isLast, isSubphraseStart } = opts;
  if (isFirst || isSubphraseStart) return "first";
  if (isLast) return "last";
  return "major";
}

/**
 * Validate one word for title case; returns error detail string or null if valid.
 * @param {{ raw: string, core: string, isFirst: boolean, isLast: boolean, lowercaseWords: Set<string>, isSubphraseStart?: boolean, isHyphenCompoundStart?: boolean, isHyphenCompoundSegment?: boolean, isPhaseLabel?: boolean }} opts
 * @returns {string|null}
 */
function checkWord(opts) {
  const { raw, core, lowercaseWords } = opts;
  const coreLower = core.toLowerCase();
  const shouldBeLower = !isExemptFromLowercase(opts) && lowercaseWords.has(coreLower);
  if (shouldBeLower) {
    return isAllLower(raw) ? null : `Word "${core}" should be lowercase (middle word in title case).`;
  }
  if (startsWithUpper(raw)) return null;
  return `Word "${core}" should be capitalized (${getCapitalizationKind(opts)} word in title case).`;
}

/**
 * Return the corrected segment text for fixInfo: lowercase or capitalize per AP rules, preserving punctuation.
 * @param {string} rawSeg - Segment as in source (e.g. "And", "(in", "practice)")
 * @param {string} core - stripWordPunctuation(rawSeg)
 * @param {{ isFirst: boolean, isLast: boolean, lowercaseWords: Set<string>, isSubphraseStart?: boolean, isHyphenCompoundStart?: boolean, isHyphenCompoundSegment?: boolean, isPhaseLabel?: boolean }} opts
 * @returns {string}
 */
function getCorrectedSegment(rawSeg, core, opts) {
  const coreLower = core.toLowerCase();
  const shouldBeLower = !isExemptFromLowercase(opts) && opts.lowercaseWords.has(coreLower);
  const correctedCore = shouldBeLower
    ? coreLower
    : core.charAt(0).toUpperCase() + core.slice(1).toLowerCase();
  return replaceCore(rawSeg, core, correctedCore);
}

/**
 * Compute 0-based offset and length of segment j within a hyphenated word.
 * @param {string[]} rawSegments - Parts of the word split on '-'
 * @param {number} j - Segment index
 * @returns {{ segmentOffset: number, segmentLength: number }|undefined}
 */
function getSegmentPosition(rawSegments, j) {
  if (rawSegments.length <= 1) return undefined;
  let segmentOffset = 0;
  for (let k = 0; k < j; k++) segmentOffset += rawSegments[k].length + 1;
  return { segmentOffset, segmentLength: rawSegments[j].length };
}

/**
 * True when the segment is a single letter immediately after a label-parent word (e.g. Phase A, Step B, Appendix A).
 * @param {number} j - Segment index (must be 0 for first segment of word)
 * @param {string} core - stripWordPunctuation(segment)
 * @param {string} previousWordCore - Previous word core, lowercased
 * @returns {boolean}
 */
function isPhaseLabelSegment(j, core, previousWordCore) {
  return j === 0 && core.length === 1 && /^[A-Za-z]$/.test(core) && LABEL_PARENT_WORDS.has(previousWordCore);
}

/** Alphanumeric identifier (e.g. 4a, v2, 2b); skip so "4a" is not flagged for capitalization. */
function isAlphanumericIdentifier(core) {
  return /[0-9]/.test(core) && /[a-zA-Z]/.test(core);
}

/**
 * Replace each full Markdown link [text](url) with same-length spaces so that
 * the main title-case check runs on non-link text only; link text is checked separately.
 * @param {string} line - Raw line
 * @returns {string} Line with links replaced by spaces (same length)
 */
function stripLinksReplaceWithSpaces(line) {
  return line.replace(RE_MARKDOWN_LINK, (match) => " ".repeat(match.length));
}

/** True if this segment should be skipped for title-case (entity, empty, non-alpha, scientific notation, or alphanumeric identifier). */
function shouldSkipSegmentForTitleCase(rawSeg, core) {
  return isHtmlEntity(rawSeg)
    || !core || !/[a-zA-Z]/.test(core)
    || RE_SCIENTIFIC.test(core)
    || isAlphanumericIdentifier(core);
}

/**
 * Check one segment of a word for title-case; returns error result or null.
 * @param {{ words: string[], rawSegments: string[], i: number, j: number, wordIsSubphraseStart: boolean, lowercaseWords: Set<string>, previousWordCore?: string }} opts
 * @returns {{ valid: false, detail: string, wordIndex: number, segmentOffset?: number, segmentLength?: number }|null}
 */
function checkOneSegment(opts) {
  const { words, rawSegments, i, j, wordIsSubphraseStart, lowercaseWords, previousWordCore } = opts;
  const rawSeg = rawSegments[j];
  const core = stripWordPunctuation(rawSeg);
  if (shouldSkipSegmentForTitleCase(rawSeg, core)) return null;

  const isFirst = i === 0 && j === 0;
  const isLast = i === words.length - 1 && j === rawSegments.length - 1;
  const isSubphraseStart = j === 0 && wordIsSubphraseStart;
  const isHyphenCompoundStart = rawSegments.length > 1 && j === 0;
  const isHyphenCompoundSegment = rawSegments.length > 1;
  const isPhaseLabel = isPhaseLabelSegment(j, core, previousWordCore);

  const detail = checkWord({
    raw: rawSeg,
    core,
    isFirst,
    isLast,
    lowercaseWords,
    isSubphraseStart,
    isHyphenCompoundStart,
    isHyphenCompoundSegment,
    isPhaseLabel,
  });
  if (!detail) return null;

  const insertText = getCorrectedSegment(rawSeg, core, {
    isFirst,
    isLast,
    lowercaseWords,
    isSubphraseStart,
    isHyphenCompoundStart,
    isHyphenCompoundSegment,
    isPhaseLabel,
  });
  const seg = getSegmentPosition(rawSegments, j);
  return {
    valid: false,
    detail,
    wordIndex: i,
    insertText,
    ...(seg && { segmentOffset: seg.segmentOffset, segmentLength: seg.segmentLength }),
  };
}

/**
 * Validate title case on a heading's title part (numbering stripped).
 * AP rules: first/last/subphrase-start capitalized; hyphenated segments checked separately;
 * first word after colon treated as subphrase start. Words in backticks are excluded.
 * ignoreWords spellings are accepted as written; any other case of a listed word is an error.
 * Returns all violations so each can be reported and highlighted separately.
 *
 * @param {string} titleText - Title after stripping numbering
 * @param {Set<string>} lowercaseWords - Words that must be lowercase in middle
 * @param {Map<string, string>} [ignoreWords] - Lowercase key to listed spelling
 * @returns {{ valid: boolean, errors: Array<{ detail: string, wordIndex: number, segmentOffset?: number, segmentLength?: number }> }}
 */
function checkTitleCase(titleText, lowercaseWords, ignoreWords) {
  const withLinksAndCodeStripped = stripLinksReplaceWithSpaces(stripInlineCode(titleText));
  const words = withLinksAndCodeStripped.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return { valid: true, errors: [] };

  const errors = [];
  for (let i = 0; i < words.length; i++) {
    const raw = words[i];
    const firstAlphaIdx = raw.search(/[A-Za-z0-9]/);
    const prefix = firstAlphaIdx > 0 ? raw.slice(0, firstAlphaIdx) : "";
    const afterColon = i > 0 && words[i - 1].replace(/\s+$/, "").endsWith(":");
    const wordIsSubphraseStart = prefix.includes("(") || prefix.includes("[") || afterColon;
    const previousWordCore = i > 0 ? stripWordPunctuation(words[i - 1]).toLowerCase() : "";

    forEachWordSpan(raw, ignoreWords, (span) => {
      if (span.kind === "ignore") {
        appendIgnoreMismatch(errors, i, span);
        return;
      }
      const result = checkOneSegment({
        words,
        rawSegments: span.rawSegments,
        i,
        j: span.j,
        wordIsSubphraseStart,
        lowercaseWords,
        previousWordCore,
      });
      if (result) {
        errors.push({
          detail: result.detail,
          wordIndex: result.wordIndex,
          insertText: result.insertText,
          segmentOffset: result.segmentOffset,
          segmentLength: result.segmentLength,
        });
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Correct one segment of a word for AP title case.
 * @param {string} rawSeg - Segment as in source
 * @param {string} core - stripWordPunctuation(rawSeg)
 * @param {{ i: number, j: number, words: string[], rawSegments: string[], wordIsSubphraseStart: boolean, lowercaseWords: Set<string>, previousWordCore?: string }} ctx
 * @returns {string}
 */
function correctSegmentForTitleCase(rawSeg, core, ctx) {
  const { i, j, words, rawSegments, wordIsSubphraseStart, lowercaseWords, previousWordCore } = ctx;
  const isFirst = i === 0 && j === 0;
  const isLast = i === words.length - 1 && j === rawSegments.length - 1;
  const isSubphraseStart = j === 0 && wordIsSubphraseStart;
  const isHyphenCompoundStart = rawSegments.length > 1 && j === 0;
  const isHyphenCompoundSegment = rawSegments.length > 1;
  const isPhaseLabel = isPhaseLabelSegment(j, core, previousWordCore);
  return getCorrectedSegment(rawSeg, core, {
    isFirst,
    isLast,
    lowercaseWords,
    isSubphraseStart,
    isHyphenCompoundStart,
    isHyphenCompoundSegment,
    isPhaseLabel,
  });
}

/**
 * Process one word (possibly hyphenated) for applyTitleCase.
 * @param {string} raw - Raw word
 * @param {number} i - Word index
 * @param {string[]} words - All words
 * @param {{ lowercaseWords: Set<string>, ignoreWords: Map<string, string> }} rules
 * @returns {string}
 */
function processWordForTitleCase(raw, i, words, rules) {
  const { lowercaseWords, ignoreWords } = rules;
  const firstAlphaIdx = raw.search(/[A-Za-z0-9]/);
  const prefix = firstAlphaIdx > 0 ? raw.slice(0, firstAlphaIdx) : "";
  const afterColon = i > 0 && words[i - 1].replace(/\s+$/, "").endsWith(":");
  const wordIsSubphraseStart = prefix.includes("(") || prefix.includes("[") || afterColon;
  const previousWordCore = i > 0 ? stripWordPunctuation(words[i - 1]).toLowerCase() : "";
  const segmentParts = [];
  forEachWordSpan(raw, ignoreWords, (span) => {
    if (span.kind === "ignore") {
      const coversAll = span.j === 0 && span.end === span.rawSegments.length - 1;
      const target = coversAll ? raw : span.rawSpan;
      const corrected = span.hit.before + span.hit.spelling + span.hit.after;
      segmentParts.push(span.hit.exact ? target : corrected);
      return;
    }
    const core = stripWordPunctuation(span.rawSeg);
    if (shouldSkipSegmentForTitleCase(span.rawSeg, core)) {
      segmentParts.push(span.rawSeg);
      return;
    }
    segmentParts.push(correctSegmentForTitleCase(span.rawSeg, core, {
      i,
      j: span.j,
      words,
      rawSegments: span.rawSegments,
      wordIsSubphraseStart,
      lowercaseWords,
      previousWordCore,
    }));
  });
  return segmentParts.join("-");
}

/**
 * Replace whole Markdown links with placeholders; restore with link text title-cased.
 * @param {string} line - Raw line
 * @returns {{ text: string, spans: string[] }}
 */
function replaceLinksWithPlaceholders(line) {
  const spans = [];
  const text = line.replace(RE_MARKDOWN_LINK, (match) => {
    spans.push(match);
    return PLACEHOLDER_START + (spans.length - 1) + PLACEHOLDER_END;
  });
  return { text, spans };
}

/**
 * Replace inline code spans with placeholders so applyTitleCase can preserve them.
 * @param {string} line - Raw line
 * @returns {{ text: string, spans: string[] }}
 */
function replaceInlineCodeWithPlaceholders(line) {
  const spans = [];
  let out = "";
  let inCode = false;
  let fence = "";
  let spanStart = -1;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch !== "`") {
      if (!inCode) out += ch;
      continue;
    }

    let j = i;
    while (j < line.length && line[j] === "`") {
      j++;
    }
    const run = line.slice(i, j);

    if (!inCode) {
      inCode = true;
      fence = run;
      spanStart = i;
      i = j - 1;
      continue;
    }
    if (run === fence) {
      const span = line.slice(spanStart, j);
      spans.push(span);
      out += PLACEHOLDER_START + (spans.length - 1) + PLACEHOLDER_END;
      inCode = false;
      fence = "";
      i = j - 1;
    }
  }

  return { text: out, spans };
}

/**
 * Restore inline code spans from placeholders in applyTitleCase output.
 * @param {string} text - Text with \u0000N\u0000 placeholders
 * @param {string[]} spans - Original inline code spans
 * @returns {string}
 */
function restoreInlineCodePlaceholders(text, spans) {
  if (spans.length === 0) return text;
  return text.replace(/\uE000(\d+)\uE001/g, (_, n) => spans[Number(n)] ?? "");
}

/**
 * Apply AP title case to a title string and return the full corrected title.
 * Preserves inline code (backtick spans) unchanged. Uses the same word/segment
 * logic and getCorrectedSegment as the rule.
 *
 * @param {string} titleText - Raw title (e.g. "the quick Brown" or "getting started")
 * @param {{ lowercaseWords?: string[]|Set<string>, lowercaseWordsReplaceDefault?: boolean, ignoreWords?: string[] }} [options] - Optional config; defaults to DEFAULT_LOWERCASE_WORDS when not provided. ignoreWords lists exact spellings kept as written.
 * @returns {string} Title with AP capitalization applied
 */
function applyTitleCase(titleText, options = {}) {
  const lowercaseWords = getLowercaseWords(options);
  const rules = { lowercaseWords, ignoreWords: getIgnoreWords(options) };
  const linkResult = replaceLinksWithPlaceholders(titleText);
  const codeResult = replaceInlineCodeWithPlaceholders(linkResult.text);
  const words = codeResult.text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return titleText;
  const resultParts = words.map((raw, i) =>
    processWordForTitleCase(raw, i, words, rules)
  );
  const joined = resultParts.join(" ");
  for (let i = 0; i < linkResult.spans.length; i++) {
    const link = linkResult.spans[i];
    const m = link.match(/\[([^\]]*)\]\s*\(([^)]*)\)/);
    if (m) {
      linkResult.spans[i] = "[" + applyTitleCase(m[1], options) + "](" + m[2] + ")";
    }
  }
  const allSpans = [...linkResult.spans, ...codeResult.spans];
  return restoreInlineCodePlaceholders(joined, allSpans);
}

/**
 * Get 1-based column and length of the i-th word (or segment within it) in the heading line.
 * Uses the same tokenization as checkTitleCase (stripInlineCode then \S+) so word indices
 * align when the heading contains inline code (backticks) or parentheses.
 *
 * @param {string} line - Full source line (e.g. "## 1.2 The quick Brown")
 * @param {string} rawText - Content after ATX prefix (e.g. "1.2 The quick Brown")
 * @param {string} titleText - Content after numbering (e.g. "The quick Brown")
 * @param {{ wordIndex: number, segmentOffset?: number, segmentLength?: number }} opts
 * @returns {{ column: number, length: number }|null}
 */
function getWordRangeInLine(line, rawText, titleText, opts) {
  const { wordIndex, segmentOffset, segmentLength } = opts;
  const withLinksAndCodeStripped = stripLinksReplaceWithSpaces(stripInlineCode(titleText));
  const wordMatches = [...withLinksAndCodeStripped.matchAll(/\S+/g)];
  if (wordIndex < 0 || wordIndex >= wordMatches.length) return null;
  const rawTextStart = line.indexOf(rawText);
  if (rawTextStart === -1) return null;
  const titleStartInRaw = rawText.indexOf(titleText);
  if (titleStartInRaw === -1) return null;
  const m = wordMatches[wordIndex];
  let column = rawTextStart + titleStartInRaw + m.index + 1;
  let length = m[0].length;
  if (segmentOffset !== undefined && segmentLength !== undefined) {
    column += segmentOffset;
    length = segmentLength;
  }
  return { column, length };
}

/**
 * Report a single heading-title-case error (with optional range and fixInfo).
 * @param {object} opts
 * @param {function(object): void} opts.onError
 * @param {number} opts.lineNumber
 * @param {string} opts.line
 * @param {string} opts.detail
 * @param {{ column: number, length: number }|null} opts.rangeInfo
 * @param {string|undefined} opts.insertText
 */
function reportTitleCaseError(opts) {
  const { onError, lineNumber, line, detail, rangeInfo, insertText, lines } = opts;
  if (lines && isRuleSuppressedByComment(lines, lineNumber, "heading-title-case")) return;
  onError({
    lineNumber,
    detail,
    context: line,
    ...(rangeInfo && { range: [rangeInfo.column, rangeInfo.length] }),
    ...(rangeInfo && insertText != null && {
      fixInfo: { editColumn: rangeInfo.column, deleteCount: rangeInfo.length, insertText },
    }),
  });
}

function shouldSkipByPath(filePath, options) {
  const excludePatterns = options.excludePathPatterns;
  return Array.isArray(excludePatterns) && excludePatterns.length > 0 && pathMatchesAny(filePath, excludePatterns);
}

function getLowercaseWords(options) {
  const customLower = options.lowercaseWords;
  const configSet = Array.isArray(customLower)
    ? new Set(customLower.map((w) => String(w).toLowerCase().trim()).filter(Boolean))
    : customLower instanceof Set
      ? customLower
      : new Set();
  const replaceDefault = options.lowercaseWordsReplaceDefault === true;
  return replaceDefault ? configSet : new Set([...DEFAULT_LOWERCASE_WORDS, ...configSet]);
}

/**
 * Return { core, prefix, suffix } so that raw === prefix + core + suffix and core has no leading/trailing punctuation.
 * @param {string} raw - Word token (e.g. "(utils.js," or "allow-custom-anchors.js)")
 * @returns {{ core: string, prefix: string, suffix: string }}
 */
function splitWordPunctuation(raw) {
  const core = stripWordPunctuation(raw);
  const leading = raw.match(/^[^A-Za-z0-9]*/)?.[0] ?? "";
  const trailing = raw.match(/[^A-Za-z0-9]*$/)?.[0] ?? "";
  return { core, prefix: leading, suffix: trailing };
}

/**
 * Get 1-based column and length for the i-th word (or segment) within link text in the heading line.
 * @param {{ line: string, rawText: string, titleText: string, linkTextStartInTitle: number, linkText: string }} ctx
 * @param {{ wordIndex: number, segmentOffset?: number, segmentLength?: number }} opts
 * @returns {{ column: number, length: number }|null}
 */
function getLinkTextWordRangeInLine(ctx, opts) {
  const { line, rawText, titleText, linkTextStartInTitle, linkText } = ctx;
  const { wordIndex, segmentOffset, segmentLength } = opts;
  const withCodeStripped = stripInlineCode(linkText);
  const wordMatches = [...withCodeStripped.matchAll(/\S+/g)];
  if (wordIndex < 0 || wordIndex >= wordMatches.length) return null;
  const rawTextStart = line.indexOf(rawText);
  if (rawTextStart === -1) return null;
  const titleStartInRaw = rawText.indexOf(titleText);
  if (titleStartInRaw === -1) return null;
  const m = wordMatches[wordIndex];
  let offsetInLinkText = m.index;
  let length = m[0].length;
  if (segmentOffset !== undefined && segmentLength !== undefined) {
    offsetInLinkText += segmentOffset;
    length = segmentLength;
  }
  const column = rawTextStart + titleStartInRaw + linkTextStartInTitle + offsetInLinkText + 1;
  return { column, length };
}

/**
 * Check link text as its own phrase (title case or filename in backticks); report errors with range in line.
 * @param {{ h: { lineNumber: number, rawText: string }, line: string, titleText: string, lowercaseWords: Set<string>, ignoreWords: Map<string, string>, onError: function, lines: string[] }} opts
 */
function reportLinkTextTitleCase(opts) {
  const { h, line, titleText, lowercaseWords, ignoreWords, onError, lines } = opts;
  if (lines && isRuleSuppressedByComment(lines, h.lineNumber, "heading-title-case")) return;
  RE_MARKDOWN_LINK_CAPTURE.lastIndex = 0;
  let match;
  while ((match = RE_MARKDOWN_LINK_CAPTURE.exec(titleText)) !== null) {
    const linkText = match[1];
    const linkTextTrim = linkText.trim();
    if (linkTextTrim.startsWith("`") && linkTextTrim.endsWith("`")) continue;
    const result = checkTitleCase(linkText, lowercaseWords, ignoreWords);
    if (result.valid) continue;
    const linkTextStartInTitle = match.index + 1;
    for (const err of result.errors) {
      const rangeInfo = getLinkTextWordRangeInLine(
        {
          line,
          rawText: h.rawText,
          titleText,
          linkTextStartInTitle,
          linkText,
        },
        {
          wordIndex: err.wordIndex,
          segmentOffset: err.segmentOffset,
          segmentLength: err.segmentLength,
        },
      );
      if (!rangeInfo) continue;
      reportTitleCaseError({
        onError,
        lineNumber: h.lineNumber,
        line,
        detail: err.detail,
        rangeInfo,
        insertText: err.insertText,
        lines,
      });
    }
  }
}

/**
 * A hyphen segment that is still a file name or identifier on its own.
 * @param {string} rawSeg
 * @returns {boolean}
 */
function segmentNeedsBackticks(rawSeg) {
  const segCore = stripWordPunctuation(rawSeg);
  return looksLikeFileName(segCore) || looksLikeIdentifier(rawSeg);
}

/**
 * Report words that should be in backticks (filenames, identifiers with underscores).
 * A spelling listed in ignoreWords is left for the title-case check instead.
 * Returns the set of word indices so title-case errors are skipped for those words.
 */
function reportBacktickWords(opts) {
  const { h, line, titleText, onError, lines, ignoreWords } = opts;
  const words = stripLinksReplaceWithSpaces(stripInlineCode(titleText)).split(/\s+/).filter((w) => w.length > 0);
  const backtickWordIndices = new Set();
  for (let wi = 0; wi < words.length; wi++) {
    const raw = words[wi];
    const { core, prefix, suffix } = splitWordPunctuation(raw);
    if (!core) continue;
    if (wordCoveredByIgnoreWords(raw, ignoreWords, segmentNeedsBackticks)) continue;
    const isFileName = looksLikeFileName(core);
    const isIdentifier = looksLikeIdentifier(raw);
    if (!isFileName && !isIdentifier) continue;
    const rangeInfo = getWordRangeInLine(line, h.rawText, titleText, { wordIndex: wi });
    /* c8 ignore next 1 -- defensive: titleText is always substring of rawText from parseHeadingNumberPrefix */
    if (!rangeInfo) continue;
    backtickWordIndices.add(wi);
    const insertText = prefix + "`" + core + "`" + suffix;
    const detail = isFileName
      ? `File name "${core}" should be enclosed in backticks.`
      : `Identifier "${core}" should be enclosed in backticks.`;
    reportTitleCaseError({
      onError,
      lineNumber: h.lineNumber,
      line,
      detail,
      rangeInfo,
      insertText,
      lines,
    });
  }
  return backtickWordIndices;
}

function reportTitleCaseErrors(opts) {
  const { h, line, titleText, result, backtickWordIndices, onError, lines } = opts;
  for (const err of result.errors) {
    if (backtickWordIndices.has(err.wordIndex)) continue;
    const rangeInfo = getWordRangeInLine(line, h.rawText, titleText, {
      wordIndex: err.wordIndex,
      segmentOffset: err.segmentOffset,
      segmentLength: err.segmentLength,
    });
    reportTitleCaseError({
      onError,
      lineNumber: h.lineNumber,
      line,
      detail: err.detail,
      rangeInfo,
      insertText: err.insertText,
      lines,
    });
  }
}

/**
 * markdownlint rule: enforce AP-style heading capitalization.
 * - First and last words must be capitalized.
 * - Lowercase only a small set of minor words (articles, coordinating conjunctions,
 *   and short prepositions) in the middle.
 * - Words in backticks are skipped.
 *
 * @param {object} params - markdownlint params (lines, config)
 * @param {function(object): void} onError - Callback to report an error
 */
function ruleFunction(params, onError) {
  const filePath = params.name || "";
  const options = params.config?.["heading-title-case"] ?? params.config ?? {};
  if (shouldSkipByPath(filePath, options)) return;

  const lowercaseWords = getLowercaseWords(options);
  const ignoreWords = getIgnoreWords(options);
  const headings = extractHeadings(params.lines);

  const lines = params.lines;
  for (const h of headings) {
    const { titleText } = parseHeadingNumberPrefix(h.rawText);
    const line = lines[h.lineNumber - 1];
    reportLinkTextTitleCase({ h, line, titleText, lowercaseWords, ignoreWords, onError, lines });
    const backtickWordIndices = reportBacktickWords({ h, line, titleText, onError, lines, ignoreWords });
    const result = checkTitleCase(titleText, lowercaseWords, ignoreWords);
    if (!result.valid) {
      reportTitleCaseErrors({ h, line, titleText, result, backtickWordIndices, onError, lines });
    }
  }
}

module.exports = {
  names: ["heading-title-case"],
  description: "Enforce AP-style capitalization for headings. Link text in [text](path) must be title case or a filename in backticks; the path is ignored. Words in backticks, identifiers and file names suggested for backticks, and configurable lowercase words.",
  tags: ["headings"],
  function: ruleFunction,
  applyTitleCase,
};
