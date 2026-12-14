"use strict";

/**
 * Fence scan shared by iterateNonFencedLines and iterateLinesWithFenceInfo.
 * A fence records the blockquote depth it opened in.
 * Only a line still in that blockquote can close it.
 * When the blockquote ends, the fence ends and that line is scanned again.
 */

/**
 * Info word of a fence line (first word after the marker, lowercased).
 * @param {string} line - Fence line, blockquote prefix already removed
 * @returns {string}
 */
function parseFenceInfo(line) {
  const trimmed = line.trim();
  const match = trimmed.match(/^(```+|~~~+)\s*(\S*)/);
  if (!match) return "";
  const rest = match[2].trim();
  const first = rest.split(/\s+/)[0] || "";
  return first.toLowerCase();
}

/**
 * Fence marker in text that already had its blockquote prefix removed.
 * A backtick fence is rejected when the info string contains a backtick.
 * @param {string} content
 * @returns {{ char: string, length: number, hasInfo: boolean }|null}
 */
function matchFenceMarker(content) {
  const match = content.trim().match(/^(```+|~~~+)(.*)$/);
  if (!match) return null;
  const token = match[1];
  const rest = match[2];
  if (token[0] === "`" && rest.includes("`")) return null;
  return { char: token[0], length: token.length, hasInfo: rest.trim() !== "" };
}

/**
 * Index just after one blockquote marker, or null.
 * A marker is 0-3 spaces, `>`, and one optional space.
 * @param {string} line
 * @param {number} index
 * @returns {number|null}
 */
function readBlockquoteMarker(line, index) {
  let cursor = index;
  let spaces = 0;
  while (spaces < 3 && cursor < line.length && line[cursor] === " ") {
    cursor += 1;
    spaces += 1;
  }
  if (cursor >= line.length || line[cursor] !== ">") return null;
  cursor += 1;
  if (cursor < line.length && line[cursor] === " ") cursor += 1;
  return cursor;
}

/**
 * Take up to maxDepth blockquote markers.
 * Depth 0 leaves the line unchanged, so a `>` inside a top-level fence stays content.
 * @param {string} line
 * @param {number} maxDepth
 * @returns {{ depth: number, content: string }}
 */
function takeBlockquotePrefix(line, maxDepth) {
  if (!(maxDepth > 0)) return { depth: 0, content: line };
  const body = line.trimStart();
  let index = 0;
  let depth = 0;
  while (depth < maxDepth) {
    const next = readBlockquoteMarker(body, index);
    if (next == null) break;
    index = next;
    depth += 1;
  }
  return { depth, content: body.slice(index) };
}

function isClosingFence(content, open) {
  const marker = matchFenceMarker(content);
  if (!marker || marker.hasInfo) return false;
  return marker.char === open.char && marker.length >= open.length;
}

function openFenceState(line) {
  const prefix = takeBlockquotePrefix(line, Number.POSITIVE_INFINITY);
  const marker = matchFenceMarker(prefix.content);
  if (!marker) return null;
  return {
    char: marker.char,
    length: marker.length,
    depth: prefix.depth,
    blockType: parseFenceInfo(prefix.content),
  };
}

function classifyOpenFenceLine(line, open) {
  const prefix = takeBlockquotePrefix(line, open.depth);
  if (prefix.depth < open.depth) return "ended";
  if (isClosingFence(prefix.content, open)) return "close";
  return "inside";
}

/**
 * @param {string[]} lines
 * @yields {{ lineNumber: number, line: string, inFencedBlock: boolean, blockType: string }}
 */
function* iterateFenceLines(lines) {
  let open = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (open) {
      const kind = classifyOpenFenceLine(line, open);
      if (kind === "inside") {
        yield { lineNumber, line, inFencedBlock: true, blockType: open.blockType };
        continue;
      }
      open = null;
      if (kind === "close") continue;
    }
    const opened = openFenceState(line);
    if (opened) {
      open = opened;
      continue;
    }
    yield { lineNumber, line, inFencedBlock: false, blockType: "" };
  }
}

module.exports = {
  iterateFenceLines,
  parseFenceInfo,
};
