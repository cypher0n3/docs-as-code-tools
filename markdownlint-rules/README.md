# Custom Markdownlint Rules

- [Overview](#overview)
- [Reusing These Rules](#reusing-these-rules)
  - [Using in `VS Code` and its Forks](#using-in-vs-code-and-its-forks)
- [Rules](#rules)
  - [`allow-custom-anchors`](#allow-custom-anchors)
  - [`no-heading-like-lines`](#no-heading-like-lines)
  - [`no-tables`](#no-tables)
  - [`no-h1-content`](#no-h1-content)
  - [`no-empty-heading`](#no-empty-heading)
  - [`document-length`](#document-length)
  - [`ascii-only`](#ascii-only)
  - [`fenced-code-under-heading`](#fenced-code-under-heading)
  - [`heading-min-words`](#heading-min-words)
  - [`heading-title-case`](#heading-title-case)
  - [`no-duplicate-headings-normalized`](#no-duplicate-headings-normalized)
  - [`heading-numbering`](#heading-numbering)
  - [`one-sentence-per-line`](#one-sentence-per-line)
- [Shared Helper](#shared-helper)

## Overview

This directory contains custom rules for [markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2).
In this repo they are registered in [.markdownlint-cli2.jsonc](../.markdownlint-cli2.jsonc) and configured in [.markdownlint.yml](../.markdownlint.yml).
A reference config with all rules and options (commented) is [.markdownlint.clean.yml](.markdownlint.clean.yml).
You can reuse any of them in your own project; see [Reusing These Rules](#reusing-these-rules) below.
Some rules are **fixable** (heading-title-case, ascii-only, heading-numbering, no-heading-like-lines, no-tables with `convert-to: list`, one-sentence-per-line): they report `fixInfo` so `markdownlint-cli2 --fix` and the editor "Fix all" can apply corrections automatically.

- **Requirements:** `Node.js` and [markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2) (or the [markdownlint](https://github.com/DavidAnson/markdownlint) core with custom rule support).
  When reusing rules, copy any helper files they depend on; see [Shared Helper](#shared-helper) for which rules require `utils.js`.
- **Rule modules**: Each `*.js` file here (except `utils.js`) is a custom rule.
- **Config**: Rule-specific options are set under the rule name in a markdownlint config file.
  You can use `.markdownlint.yml` or `.markdownlint.json` (markdownlint accepts either).
  For a single file listing every rule and option in this package, see [.markdownlint.clean.yml](.markdownlint.clean.yml).
  Only rules that accept options are documented with a config section below.
  **Regex patterns in YAML:** use single quotes so backslashes are not interpreted by YAML (e.g. `'\s'` instead of `"\\s"`), avoiding unnecessary double escapes.
- **Suppressing a rule:** Every custom rule supports HTML comment overrides.
  - **One-off:** Put `<!-- rule-name allow -->` on its own line before the line to suppress (blank lines in between are OK), or at the end of the violating line.
  - **Block:** Put `<!-- rule-name disable -->` on its own line to turn the rule off; put `<!-- rule-name enable -->` on its own line to turn it back on.
    All lines between disable and enable (and after disable if there is no enable) are suppressed.
  Example: `<!-- no-empty-heading allow -->` on the previous line suppresses that heading's empty-section violation.
    Example block: `<!-- ................ ....... -->` then several empty headings, then `<!-- ................ ...... -->` so the next empty heading errors again.

## Reusing These Rules

To use one or more of these rules in another repo:

1. Create a `.markdownlint-rules` directory in that repo (if it does not exist).
2. Copy the rule file(s) you want (e.g. `ascii-only.js`, `no-heading-like-lines.js`) into `.markdownlint-rules`.
3. If a rule depends on helpers, copy those too.
   Most rules require `utils.js` (see [Shared Helper](#shared-helper) for the full list).
   Copy `utils.js` and `fence-lines.js` into `.markdownlint-rules` and do **not** list them in `customRules` (see below).
   **no-heading-like-lines** optionally uses `heading-title-case.js` and `heading-numbering.js` when `convertToHeading: true` (for AP title case and number prefixes); copy those into the same directory only if you want that behavior.
4. In the repo root, in `.markdownlint-cli2.jsonc` (or your config file), add the rule name(s) to the `customRules` array and set `customRulePaths` so it points at your `.markdownlint-rules` folder (see [markdownlint-cli2 custom rules](https://github.com/DavidAnson/markdownlint-cli2#custom-rules)).
5. For rules that accept options, add a section under the rule name in `.markdownlint.yml` (or `.markdownlint.json`) and set the options you need (see each rule's **Configuration** below).

Example `.markdownlint.yml` with custom rules that have options:

```yaml
default: true

# ascii-only — see Configuration (ascii-only) for (formerly "…") key names
ascii-only:
  unicodeAllowlistPathPatterns: # formerly "allowedPathPatternsEmoji"
    - "**/README.md"
  unicodeAllowlist: # formerly "allowedEmoji"
    - "✅"
    - "⚠️"

# heading-title-case: optional override of lowercase words and listed spellings
heading-title-case:
  lowercaseWords:
    - "a"
    - "an"
    - "the"
    - "vs"
    - "and"
    - "or"
  # ignoreWords:
  #   - "macOS"
```

The same structure works in `.markdownlint.json` (use JSON object keys and arrays instead of YAML).
To allow any Unicode on other paths, add `anyUnicodePathPatterns` (formerly `"allowedPathPatternsUnicode"`).

### Using in `VS Code` and its Forks

This repo includes [.vscode/settings.json](../.vscode/settings.json) so the [markdownlint extension](https://marketplace.visualstudio.com/items?itemName=DavidAnson.vscode-markdownlint) uses the same custom rules as the CLI when you open the repo in VS Code or a fork (e.g. Cursor).

- **In another repo:** If you copied these rules into that repo, add a `.vscode/settings.json` there with a `markdownlint.customRules` array listing the paths to each rule file (e.g. `"./.markdownlint-rules/ascii-only.js"`).
  Use paths relative to the workspace root.
    Rule options still come from that repo's `.markdownlint.yml` or `.markdownlint.json`; the extension reads both the custom rule paths and the config file.

Example for a repo that has copied rules into `.markdownlint-rules/`:

```json
{
  "markdownlint.customRules": [
    "./.markdownlint-rules/allow-custom-anchors.js",
    "./.markdownlint-rules/ascii-only.js",
    "./.markdownlint-rules/document-length.js",
    "./.markdownlint-rules/fenced-code-under-heading.js",
    "./.markdownlint-rules/heading-min-words.js",
    "./.markdownlint-rules/heading-numbering.js",
    "./.markdownlint-rules/heading-title-case.js",
    "./.markdownlint-rules/no-duplicate-headings-normalized.js",
    "./.markdownlint-rules/no-empty-heading.js",
    "./.markdownlint-rules/no-h1-content.js",
    "./.markdownlint-rules/no-heading-like-lines.js",
    "./.markdownlint-rules/one-sentence-per-line.js"
  ]
}
```

Do not list `utils.js` or `fence-lines.js` in `markdownlint.customRules`; they are helpers, not rules.

## Rules

Custom rule reference:

### `allow-custom-anchors`

**File:** `allow-custom-anchors.js`

**Description:** Allow only configured `<a id="..."></a>` anchor id patterns; optional configurable placement rules (heading match, line match, etc.).

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `allow-custom-anchors`:

```yaml
allow-custom-anchors:
  allowedIdPatterns:
    - pattern: "^my-anchor-[a-z0-9-]+$"
      placement:
        standaloneLine: true
        requireAfter:
          - blank
          - fencedBlock
    - "^simple-regex$" # no placement
  strictPlacement: true
```

- **`allowedIdPatterns`** (array of strings or pattern objects, required):
  Each entry is a regex string or `{ pattern: string, placement?: object }`.
  No built-in default.
  In YAML, use single quotes for regex values to avoid double-escaping backslashes.
- **`strictPlacement`** (boolean, default `true`): If `true`, enforce placement when the matching pattern has a `placement` object; if `false`, only id match and anchor at end of line.

**Per-pattern placement** (optional `placement` on an entry in `allowedIdPatterns`):

- **`headingMatch`** (string): Optional.
  Regex for the heading line.
  Anchor must be inside a section whose heading matches (sections tracked by heading level).
- **`lineMatch`** (string): Optional.
  Regex for the line content before the anchor.
  The line (before the anchor) must match.
- **`standaloneLine`** (boolean): Optional.
  If true, anchor must be the only content on its line.
- **`requireAfter`** (array): Optional.
  Sequence after anchor line: `["blank"]`, `["blank", "fencedBlock"]`, or `["blank", "list"]`.
- **`anchorImmediatelyAfterHeading`** (boolean): Optional.
  If true, anchor line must follow (with optional blank lines) a heading.
  When `headingMatch` is set, that heading must match it; otherwise the previous non-blank line may be any ATX heading (`#`-`######`).
  Works when the anchor shares a line with other content (e.g. end of a list item).
- **`maxPerSection`** (number): Optional.
  Max anchors of this pattern per `headingMatch` section (e.g. 1).

Order of entries matters: the first pattern that matches the anchor id is used.
Put more specific patterns (e.g. algo-step) before general ones (e.g. algo).
Entries may be a plain regex string (no placement) or `{ pattern: "regex", placement: { ... } }`.

#### Behavior (`allow-custom-anchors`)

- Only `<a id="..."></a>` is allowed (no other attributes, no inner content).
- Anchor `id` must match one of the configured patterns in `allowedIdPatterns`.
- Anchors must appear at the end of the line (or on a standalone line where required by that pattern's placement).
- When `strictPlacement` is true and the matching pattern has a `placement` object, the anchor is validated against that placement (heading match, line match, standalone, require-after, etc.).
- Error messages are prefixed with a sub-rule tag in brackets (e.g. `[lineMatch]`, `[headingMatch]`, `[requireAfter]`, `[allowedIdPatterns]`) so you can see which check failed.

### `no-heading-like-lines`

**File:** `no-heading-like-lines.js`

**Description:** Disallow heading-like lines that should be proper Markdown headings.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `no-heading-like-lines` (all optional):

```yaml
no-heading-like-lines:
  convertToHeading: true    # default; set false to strip emphasis to plain text instead of converting to ATX heading
  defaultHeadingLevel: 2    # level when there is no preceding heading (1-6)
  fixedHeadingLevel: 3     # if set, force this level and ignore context
  punctuationMarks: ".,;!?"   # for whole-line emphasis, skip when content ends with one of these (default omits : so colon lines are caught)
  excludePathPatterns:      # optional; skip this rule for matching paths
    - "**/README.md"
```

- **`convertToHeading`** (boolean, default `true`): When true, the fix converts the line to an ATX heading with context-aware level (one below the last preceding heading; no prior heading -> `defaultHeadingLevel`).
  When false, the fix strips emphasis to plain text (e.g. `**Summary:**` -> `Summary`).
- **`defaultHeadingLevel`** (number 1-6, default 2): Used when converting to a heading and there is no preceding heading in the document.
- **`fixedHeadingLevel`** (number 1-6, optional): When set, the suggested heading uses this level and ignores context.
- **`punctuationMarks`** (string, default `".,;!?"`): For whole-line emphasis (`**Text**` / `*Text*`), the rule does not report when the emphasized content ends with one of these (treats as sentences).
  Colon is omitted by default so lines ending in colons are always caught (rule is greedier than MD036).
- **`excludePathPatterns`** (list of strings, default none): Glob patterns for file paths where this rule is skipped.
  When the file path matches any pattern, the rule does not report for that file.

**Fixable:** Yes (config-controlled).
Default fix converts to an ATX heading.
When `convertToHeading` is false, the fix strips emphasis to plain text.
When `convertToHeading` is true, the fix converts to an ATX heading with context-aware level, adds a blank line after the heading when the next line is non-blank, and when the optional dependency files are present respects numbering (adds the correct number prefix when the section uses numbered headings) and applies AP title case to the heading text (same rules as heading-title-case).

**Behavior:** Reports lines that look like headings but are not: bold/italic with colon (e.g. `**Text:**`, `**Text**:`, `1. **Text**`, italic variants), whole-line emphasis, and short (up to 5 words) title-case lines ending in a colon when followed by longer prose (e.g. `View Activity History:` with a paragraph below).
Lines inside fenced code (backtick or tilde, including a longer fence around a shorter one) are not checked, and `--fix` leaves that text unchanged.
A later marker closes the fence only when it uses the same character, is at least as long as the opener, and has no info string, so a second marker that still carries an info string does not end the block.
A fence whose markers sit in a blockquote (`>` followed by the marker through the matching closer) is skipped the same way.
The closer has to sit in the same blockquote the fence opened in.
A fence inside a blockquote ends when that blockquote ends, including on a blank line.
A line that starts with `>` inside a top-level fence is fence text, so it does not close that fence.
A backtick fence does not open when a backtick appears later on that line, which leaves an inline span of three or more backticks inline.
A tilde fence may have a backtick in its info string.
Nested blockquote markers may have spaces between them, such as `>  >`.
A short title-case colon is not reported when the only following text is inside a fence.
A `#` line inside a fence is not a heading and does not count as prose after a colon line.
Whole-line emphasis ending with a `punctuationMarks` character is not reported; default omits colon so colon lines are always caught (greedier than MD036).
fixInfo replaces with stripped text or ATX heading.
Disable MD036 to avoid duplicates and use this rule's fixInfo for `--fix`.

#### Using Without Heading-Title-Case And/Or Heading-Numbering

You can use `no-heading-like-lines.js` with only `utils.js`; the other rule files are optional.
For the default fix (convert to ATX heading), no other files are needed; optional deps add title case and numbering.
For `convertToHeading: false` (strip emphasis), no other files are needed.
When `convertToHeading` is true:

- If `heading-title-case.js` is not in the same rules directory, suggested headings use the extracted title as-is (no AP title case).
- If `heading-numbering.js` is not in the same rules directory, no number prefix is added to suggested headings.
  When it is present, a number prefix is only added when the section already uses numbering (i.e. when the parent has numbering or at least one sibling heading at the same level has numbering; see `sectionUsesNumbering` in heading-numbering.js).

To get full convertToHeading behavior (AP title case and numbering), copy `heading-title-case.js` and `heading-numbering.js` into the same directory as `no-heading-like-lines.js`.
The rule degrades gracefully when those files are absent.

### `no-tables`

**Files:** `no-tables.js`, plus `one-sentence-per-line.js` and `one-sentence-per-line-sentence.js` for sentence-aware list conversion.

**Description:** Disallow GFM tables.
When `convert-to` is `"list"`, the rule suggests converting each table to a list (first column as **Header:**, remaining columns as indented `- header: cell`).
When `convert-to` is `"none"` (default), only a short message is reported and the suggestion is suppressed.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `no-tables`:

```yaml
no-tables:
  convert-to: none   # optional; "none" (default) or "list"
  one-sentence-per-line: false # optional; split sentences in generated lists
  # excludePathPatterns:
  #   - "**/README.md"
```

- **`convert-to`** (string, default `"none"`): `"none"` = report violation with short message only (no suggested list). `"list"` = include suggested list format in the error detail.
  Only `"list"` and `"none"` are valid; invalid values are treated as `"none"`.
- **`one-sentence-per-line`** (boolean, default `false`): When `true`, sentence-split the generated list text using the same boundary detection as the `one-sentence-per-line` rule.
  Continuation lines align with each list item's body: two spaces for top-level items and four spaces for the generated nested items.
  Enable this option when the `one-sentence-per-line` rule is enabled because markdownlint isolates each custom rule's configuration.
- **`excludePathPatterns`** (list of strings, default none): Glob patterns for file paths where this rule is skipped.

**Behavior:** Reports every GFM table (outside fenced code blocks).
When `convert-to` is `"none"`, one error per table at the table's first line.
When `convert-to` is `"list"`, one error per table line (so `--fix` can replace the first line with the list and delete the rest).
Suppress per table: put `<!-- no-tables allow -->` on the line before the table's first line, or at the end of that line.

**Fixable:** When `convert-to` is `"list"`, the rule reports `fixInfo` so `--fix` converts each table to the list format.
With `one-sentence-per-line: true`, the generated list is sentence-split during the same fix pass.

### `no-h1-content`

**File:** `no-h1-content.js`

**Description:** Under the first h1 heading, allow only table-of-contents content (blank lines, list-of-links, badges, HTML comments).
No prose or other content is permitted.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `no-h1-content`:

```yaml
no-h1-content:
  excludePathPatterns:
    - "md_test_files/**" # optional; skip rule for these paths
```

- **`excludePathPatterns`** (list of strings, default none): Glob patterns for file paths where this rule is skipped.

**Behavior:** The block of lines after the first `#` heading and before the next heading (any level) may only contain blank lines, list items that are anchor links (e.g. `- [Section](#section)` or `1. [Section](#section)`), badge lines (e.g. `[![alt](url)](url)`), and HTML comments.
Any other line (prose, code blocks, etc.) is reported.
Suppress the whole first H1 block by placing `<!-- no-h1-content allow -->` anywhere in that block.

### `no-empty-heading`

**File:** `no-empty-heading.js`

**Description:** Every H2+ heading must have a configurable minimum number of lines of content directly under it (before any subheading).
Content under subheadings does not count.
By default prose and lines inside fenced code blocks (``` or ~~~) count; blank lines, HTML-comment-only lines, and HTML-tag-only lines do not. You can optionally count any of those. Optionally exclude files by path (e.g. index-style pages) or allow a section via the exact suppress comment on its own line.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `no-empty-heading`:

```yaml
no-empty-heading:
  minimumContentLines: 1             # optional; default 1
  countBlankLinesAsContent: false   # optional; default false
  countHTMLCommentsAsContent: false # optional; default false
  countHtmlLinesAsContent: false    # optional; default false
  countCodeBlockLinesAsContent: true # optional; default true
  allowList:                        # optional; headings with these titles may be empty
    - "Overview"
    - "Summary"
  stripNumberingForAllowList: true  # optional; default true; strip numbering before allowList match
  excludePathPatterns:
    - "**/*_index.md"               # optional; skip rule for these paths
```

- **`minimumContentLines`** (number, default `1`): Minimum number of lines that must count as content directly under each H2+ heading.
  Must be >= 1; invalid values fall back to 1.
- **`countBlankLinesAsContent`** (boolean, default `false`): If `true`, blank lines count toward the minimum content lines.
- **`countHTMLCommentsAsContent`** (boolean, default `false`): If `true`, lines that are only an HTML comment (other than the suppress comment) count toward the minimum.
  The suppress comment `<!-- ................ ..... -->` never counts as content.
- **`countHtmlLinesAsContent`** (boolean, default `false`): If `true`, lines that are only an HTML tag (e.g. `<br>`, `<div>...</div>`) count toward the minimum.
- **`countCodeBlockLinesAsContent`** (boolean, default `true`): If `false`, lines inside fenced code blocks (` ``` `or `~~~`) do not count toward the minimum.
  When `true`, they do (default).
- **`allowList`** (array of strings, optional): Exact heading titles (after optional numbering strip) that are allowed to have no direct content.
  Match is case-insensitive and trimmed.
  Same idea as `heading-min-words` allowList.
- **`stripNumberingForAllowList`** (boolean, default `true`): When `true`, leading numbering (e.g. `1.2.3`) is stripped from the heading text before comparing to `allowList`.
- **`excludePathPatterns`** (list of strings, default none): Glob patterns for file paths where this rule is skipped.

#### Rule Behavior

- For each H2-H6 heading, only _direct_ content counts: lines that appear **before** the next heading (any level).
  Content under subheadings does **not** count for the parent heading.
  Which line types count is controlled by the options above (by default: prose and code block lines; blank, HTML-comment, and HTML-tag lines do not).
- **Allow by title:** If `allowList` is set, any H2+ heading whose title (after optional numbering strip) matches an entry (case-insensitive) is allowed to be empty.
- **Suppress per section:** A section is allowed without meeting the minimum if it contains a line that is solely the comment `<!-- no-empty-heading allow -->` (optional whitespace around or inside the comment).
  The comment must be on its own line.
    No other HTML comment format suppresses the rule.
- When the file path matches any of `excludePathPatterns`, the rule is skipped for the whole file.

### `document-length`

**File:** `document-length.js`

**Description:** Disallow documents longer than a configured number of lines.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `document-length`:

```yaml
document-length:
  maximum: 1500 # optional; default 1500
  # excludePathPatterns: ["**/long-docs/**"]  # optional; skip rule for matching paths
```

- **`maximum`** (number, default `1500`): Maximum allowed line count.
  Must be a positive integer.
- **`excludePathPatterns`** (list of strings, default none): Glob patterns for file paths where this rule is skipped.

**Behavior:** When the file has more than `maximum` lines, the rule reports a single error on line 1.
The message includes the actual line count and the maximum and suggests splitting into smaller files.

### `ascii-only`

**File:** `ascii-only.js`

**Description:** Disallow non-ASCII except in configured paths; optional replacement suggestions via `unicodeReplacements`.

**Fixable:** Yes, when a replacement is configured in `unicodeReplacements` (or the default map).
Auto-fix replaces the disallowed character with that replacement.
Not fixable when no replacement is available.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `ascii-only`:

#### Example: Minimal (Default Letters Plus Path / Unicode Allowlist)

```yaml
ascii-only:
  anyUnicodePathPatterns: # formerly "allowedPathPatternsUnicode"
    - "**/README.md" # any non-ASCII allowed in READMEs
  unicodeAllowlistPathPatterns: # formerly "allowedPathPatternsEmoji"
    - "docs/**" # only unicodeAllowlist in docs/
  unicodeAllowlist: # formerly "allowedEmoji"
    - "✅"
    - "⚠️"
```

#### Example: Extend Default Allowed Characters

Add characters to the built-in set (e.g. degree sign, or `ń` for Polish):

```yaml
ascii-only:
  allowedUnicode:
    - "°"
    - "ń" # merged with default (é, ï, ñ, ç, etc.)
  # allowedUnicodeReplaceDefault: false  # default; true = use only the list above
```

#### Example: Override Default (Strict Allowlist Only)

```yaml
ascii-only:
  allowedUnicode:
    - "°"
    - "→" # only these two allowed in prose
  allowedUnicodeReplaceDefault: true
```

#### Example: Check Unicode Inside Code Blocks

Only `text` and `bash` blocks are checked; other languages are skipped:

````yaml
ascii-only:
  allowUnicodeInCodeBlocks: false
  disallowUnicodeInCodeBlockTypes:
    - "text"
    - "bash" # ```text and ```bash checked; ```go skipped
````

#### Example: Custom Replacement Suggestions in Error Messages

```yaml
ascii-only:
  unicodeReplacements: # object form
    "→": "->"
    "←": "<-"
    "°": " deg"
  # or array form:
  # unicodeReplacements: [["→", "->"], ["←", "<-"]]
```

#### Example: Full Configuration Combining Options

```yaml
ascii-only:
  anyUnicodePathPatterns: # formerly "allowedPathPatternsUnicode"
    - "**/README.md"
    - "**/CHANGELOG*.md"
  unicodeAllowlistPathPatterns: # formerly "allowedPathPatternsEmoji"
    - "docs/**"
  unicodeAllowlist: # formerly "allowedEmoji"
    - "✅"
    - "❌"
    - "⚠️"
  allowedUnicode:
    - "°"
    - "ń"
  allowUnicodeInCodeBlocks: true # default; set false to check fenced blocks
  # disallowUnicodeInCodeBlockTypes: ["text", "bash"]  # when allowUnicodeInCodeBlocks false
  unicodeReplacements:
    "→": "->"
    "—": "-"
```

- **`anyUnicodePathPatterns`** (formerly `"allowedPathPatternsUnicode"`; list of strings, default none): Glob patterns for files where any non-ASCII is allowed.
- **`unicodeAllowlistPathPatterns`** (formerly `"allowedPathPatternsEmoji"`; list of strings, default none): Glob patterns for files where only `unicodeAllowlist` sequences are allowed.
- **`unicodeAllowlist`** (formerly `"allowedEmoji"`; list of strings, default none): Unicode sequences allowed on paths matching `unicodeAllowlistPathPatterns`; each entry may be a multi-codepoint sequence (e.g. a glyph followed by a variation selector); all code points from those entries are allowed.
  If both a canonical key and a former name are set, values are merged (unique strings, order preserved).
- **`allowedUnicode`** (list of single-character strings, optional): Characters allowed in all files (global allowlist).
  By default these **extend** the built-in set of common non-English letters (e.g. é, ï, è, ñ, ç).
  Set **`allowedUnicodeReplaceDefault: true`** to **override** and use only your list (no default set).
- **`allowedUnicodeReplaceDefault`** (boolean, default false): When true, only `allowedUnicode` is used (no built-in default set).
- **`allowUnicodeInCodeBlocks`** (boolean, default true): When true, lines inside fenced code blocks are not checked.
  When false, code blocks are checked (or only those in `disallowUnicodeInCodeBlockTypes` if that list is non-empty).
- **`disallowUnicodeInCodeBlockTypes`** (list of strings, default empty):
  When `allowUnicodeInCodeBlocks` is false, only fenced blocks whose info string (e.g. `text`, `bash`) is in this list are checked; block type is the first word after the opening fence.
  When empty, all code blocks are checked.
- **`unicodeReplacements`** (object or array of [char, replacement], default built-in):
  Map of single Unicode character to suggested ASCII replacement in error messages.
    When omitted, rule uses built-in defaults (arrows, quotes, em dash, <=, >=, \*).

Glob matching supports `**` (any path) and `*` (within a segment).
Paths are normalized (forward slashes, leading `./` removed).
Relative patterns (no leading `/` or `*`) match both path-prefix (e.g. `dev_docs/foo.md`) and mid-path (e.g. absolute paths containing `dev_docs/`).

#### Behavior (`ascii-only`)

- No built-in path defaults; configure `anyUnicodePathPatterns`, `unicodeAllowlistPathPatterns`, and `unicodeAllowlist` as needed (former key names are listed with each option above).
- If the file path matches `anyUnicodePathPatterns`, any non-ASCII is allowed in that file.
- If the file path matches `unicodeAllowlistPathPatterns`, only characters from `unicodeAllowlist` (and Unicode variation selectors U+FE00-U+FE0F) are allowed; other non-ASCII is reported per occurrence.
- Characters allowed in all files: the default set (e.g. é, ï, ñ, ç) plus `allowedUnicode` when **extend** (default), or only `allowedUnicode` when `allowedUnicodeReplaceDefault: true`.
- Non-ASCII is detected by code-point iteration (surrogate pairs treated as one character) and compared after NFC normalization.
- **One error per disallowed character:** each violation highlights only that character (range) on the line.
  The detail names the character, its code point (e.g. U+2192), and the suggested replacement when present in `unicodeReplacements`.
- Inline code (backticks) is stripped before scanning.
  Fenced code blocks are skipped by default; set `allowUnicodeInCodeBlocks: false` to check them, and optionally `disallowUnicodeInCodeBlockTypes` to restrict which block types (e.g. `text`, `bash`) are checked.
  That check uses the same fence parser as the other rules, so a later marker that still has an info string does not end the block.

### `fenced-code-under-heading`

**File:** `fenced-code-under-heading.js`

**Description:** For specified languages (e.g. `go`), every fenced code block must sit under an H2-H6 heading, and each heading may have at most a configured number of such blocks.
Use when docs must group code under clear section headings.

**Configuration:** In `.markdownlint.yml` under `fenced-code-under-heading`:

```yaml
fenced-code-under-heading:
  languages: ["go"]
  minHeadingLevel: 2
  maxHeadingLevel: 6
  maxBlocksPerHeading: 3
  requireHeading: true
  exclusive: false   # when true: at most one block (any language) per heading, and it must be one of languages
  # optional path filters:
  # excludePaths: ["**/README.md"]
  # includePaths: ["**/*.md"]
```

- **`languages`** (array of strings, required): Info strings (e.g. `go`, `bash`) to which the rule applies.
  Only blocks whose first word after the opening fence matches an entry are checked.
- **`minHeadingLevel`** / **`maxHeadingLevel`** (numbers, default 2 and 6): Heading levels that count (e.g. H2-H6).
  Blocks must fall under a heading in this range.
- **`maxBlocksPerHeading`** (number, optional): Maximum fenced blocks of the given languages per heading; excess blocks are reported.
  Only blocks matching `languages` count; other block types are allowed unless `exclusive` is true.
- **`requireHeading`** (boolean, default true): When true, every applicable block must be under a heading; blocks before any heading or after the last heading are reported.
- **`exclusive`** (boolean, default false): When true, at most one fenced code block (of any language) per heading, and that block must be one of the configured languages.
  Replaces the per-language limit with a single-block-per-heading rule.
- **`excludePaths`** / **`includePaths`** (arrays of globs, optional): Path filters; see [Shared Helper](#shared-helper).
  When `includePaths` is set, only those paths are checked; `excludePaths` always skips matching paths.

#### Behavior (`fenced-code-under-heading`)

The rule scans lines for ATX headings and fenced code blocks.
Block type is the first word of the info string (e.g. `go` for ` ```go `).

When **`exclusive`** is false: only blocks whose type is in `languages` are validated; each must have a preceding heading at a level between `minHeadingLevel` and `maxHeadingLevel`.
If `maxBlocksPerHeading` is set, each heading is allowed only that many blocks of the given languages (other languages do not count).

When **`exclusive`** is true: every fenced block is considered; each heading may have at most one block total, and that block must be one of the configured languages.
Multiple blocks of any type, or a single block not in `languages`, are reported.

### `heading-min-words`

**File:** `heading-min-words.js`

**Description:** Headings at or below a given level must have at least N words (after optional stripping of numbering).
Use when you want to avoid single-word or empty-looking headings (e.g. "Overview" alone).

**Configuration:** In `.markdownlint.yml` under `heading-min-words`:

```yaml
heading-min-words:
  minWords: 2
  applyToLevelsAtOrBelow: 4
  # optional:
  # minLevel: 1
  # maxLevel: 6
  # excludePaths: ["**/README.md"]
  # includePaths: ["**/*.md"]
  # allowList: ["Overview", "Summary"]
  # stripNumbering: true
```

- **`minWords`** (number, required): Minimum word count per heading (split on whitespace; empty segments ignored).
- **`applyToLevelsAtOrBelow`** (number, required): Apply to headings at this level or deeper (e.g. 4 = H1-H4).
- **`minLevel`** / **`maxLevel`** (numbers, optional): Only headings in this level range are checked (default 1-6).
- **`excludePaths`** / **`includePaths`** (arrays of globs, optional): Path filters; when `includePaths` is set, only those paths are checked.
- **`allowList`** (array of strings, optional): Exact heading titles (after stripping numbering if enabled) that are allowed even if below `minWords`.
- **`stripNumbering`** (boolean, default true): When true, leading numbering (e.g. `1.2.3`) is stripped before counting words and checking allowList.

#### Behavior (`heading-min-words`)

For each ATX heading in the level range, the title is normalized (optional numbering stripped, then split on whitespace).
If the resulting word count is less than `minWords` and the title is not in `allowList`, the rule reports an error.
Path filters apply before any check.

### `heading-title-case`

**File:** `heading-title-case.js`

**Description:** Enforce AP-style (Associated Press) headline capitalization for headings.
Words inside backticks are not checked.
Link text in `[text](path)` is checked as its own phrase (must be title case or a filename in backticks); the destination `(path)` is not checked.
A configurable set of minor words (e.g. "vs", "and", "the", "is") stay lowercase except when they are the first word, last word, or the first word after a colon or after `(` / `[`.
Words listed in `ignoreWords` are accepted with that exact spelling anywhere in the heading.

**Fixable:** Yes.
Auto-fix corrects each violating word to AP title case (lowercase or capitalize per AP rules), including words inside link text.
A different capitalization of an `ignoreWords` entry is fixed to the listed spelling.

**Configuration:** In `.markdownlint.yml` (or `.markdownlint.json`) under `heading-title-case`:

```yaml
heading-title-case:
  lowercaseWords: # optional; extends default list (add words)
    - "through"
  # lowercaseWordsReplaceDefault: true   # optional; true = use only lowercaseWords list, no default
  # ignoreWords: # optional; exact spellings kept as written (default empty)
  #   - "macOS"
```

- **`lowercaseWords`** (array of strings, optional): Words that must be lowercase in the middle of a heading.
  By default these **extend** the built-in list (articles, conjunctions, short prepositions, etc.).
  Set **`lowercaseWordsReplaceDefault: true`** to **override** and use only your list.
- **`lowercaseWordsReplaceDefault`** (boolean, default false): When true, only `lowercaseWords` is used (no built-in default list).
- **`ignoreWords`** (array of strings, default empty): Exact, case-sensitive spellings accepted as written anywhere in a heading, including the first and last word.
  Every other word is still checked.
  A word that matches a listed spelling apart from case is reported and fixed to that spelling.
  When two entries differ only by case, the first one is used.
  Leading and trailing punctuation stays attached.
  A listed spelling may be a whole hyphenated word, such as `Wi-Fi`, or one piece of a hyphenated compound, such as `macOS` in `pre-macOS`.
  A listed spelling that looks like a file name or an identifier is accepted as that spelling, including a case mismatch fixed to the listed form.
  A listed spelling may include punctuation, such as `g++` or `.NET`, and that punctuation is part of the match.
  A word that is not listed still ignores its own leading and trailing punctuation.

#### Built-In Default Lowercase Word List

Applies when `lowercaseWordsReplaceDefault` is not set (or is false):

```text
a, an, the,
and, but, for, nor, or, so, yet,
as, at, by, in, of, off, on, out, per, to, up, via,
is, its,
v, vs
```

**Behavior (AP headline rules):** For each ATX heading, the title part (after stripping any numeric prefix like `1.2.3`) is checked.
Content inside inline code (backticks) is ignored.
**Link text** inside `[text](path)` is checked as its own phrase: it must be either valid AP title case or a file name in backticks (e.g. `` [`getting-started.md`](path) ``).
The destination `(path)` is not checked.

- **File names and identifiers:** Words that look like file names (e.g. `README.md`, `Makefile`) or identifiers containing underscores (e.g. `sba_result`, `my_var`) are reported with a suggestion to enclose them in backticks instead of applying title case.
  A spelling listed in `ignoreWords` is kept as written, and a case mismatch is fixed to that spelling.
  That match also covers a listed spelling inside a hyphenated compound, such as `Pre-Node.js`, and inside surrounding punctuation, such as `(.gitignore)`.
- **First and last words** of the heading must be capitalized (including the first and last segment of hyphenated compounds).
- **First word after a colon** (e.g. `Summary: The Results`) and the **first word inside parentheses or brackets** (e.g. `(in Practice)`, `[optional]`) are treated as phrase starts and must be capitalized even if they are in the lowercase list.
- **Phase labels:** A single letter immediately after the word "Phase" (e.g. `Phase A:`, `Phase B`) is treated as a label and kept capitalized, so the article "a" in the default list does not force lowercase in that context.
- **Hyphenated compounds** (e.g. `One-Stop`, `Follow-Up`) are split on hyphens; each segment is checked as above (first/last of title or minor word in the middle).
- **Minor words** (in the default or configured list) must be lowercase when in the middle of the heading; all other words must be capitalized.
- **Listed spellings** in `ignoreWords` are kept exactly, including as the first or last word.
  Any other capitalization of a listed word is fixed to the listed spelling.
  The listed spelling may include punctuation, and that punctuation is part of the match.
- Leading and trailing punctuation is ignored when evaluating a word that is not listed (e.g. `(Word)` is evaluated as `Word`).

### `no-duplicate-headings-normalized`

**File:** `no-duplicate-headings-normalized.js`

**Description:** Disallow duplicate heading titles after stripping numbering and normalizing.

**Configuration:** None.

#### Behavior (`no-duplicate-headings-normalized`)

Extracts all headings, strips numeric prefixes (e.g. `1.2.3`), normalizes the title (case/whitespace), and reports any heading whose normalized title appears more than once in the document.
The first occurrence is the reference; duplicates are reported with the line number of the first.

### `heading-numbering`

**File:** `heading-numbering.js`

**Description:** Enforces structure and consistency of numbered headings: segment count by numbering root; numbering sequential within each section; period style consistent within section; optional max segment value and max heading level.

**Fixable:** Yes, for wrong sequence, missing number prefix, wrong segment count, and period style inconsistency.
Auto-fix replaces or inserts the correct number prefix (and period) to match sibling order and section style.
Not fixable: max segment value exceeded, max heading level (structural).

**Configuration:** In `.markdownlint.yml` under `heading-numbering` (all optional):

```yaml
heading-numbering:
  maxHeadingLevel: 4
  maxSegmentValue: 99
  maxSegmentValueMinLevel: 2
  maxSegmentValueMaxLevel: 4
```

- **`maxHeadingLevel`** (number, optional): Only headings at this level or lower are validated (e.g. 4 = H1-H4); deeper headings are ignored.
- **`maxSegmentValue`** (number, optional): When set, each segment in a numeric prefix must be <= this value (e.g. 99 disallows `100.0`).
- **`maxSegmentValueMinLevel`** / **`maxSegmentValueMaxLevel`** (numbers, optional): Level range to which `maxSegmentValue` applies (default all levels).

#### Behavior (`heading-numbering`)

1. **Segment count by numbering root:** For each heading with a numeric prefix (e.g. `### 1.2 Title`), the number of segments (split on `.`) must equal heading level minus the numbering root level.
   The numbering root is the nearest ancestor heading that has no numbering (or document root, level 1).
   Example: H2 under doc root -> 1 segment; H3 under unnumbered `## Section` -> 1 segment; H4 under `### 1. First` -> 1 segment.
   Headings without a numeric prefix are ignored.
   Bare four-or-more-digit headings without an explicit outline dot are treated as title text, not numbering, so timeline headings such as `### 2110 to 2180: The Pattern Break` do not start a numbered section.
   Use an explicit period (`### 2110. Title`) or dotted outline (`### 2110.1 Title`) to treat a large segment as numbering and subject it to the normal sequence and section-consistency checks.
2. **Section-scoped consistency:** For each section (siblings under the same parent), if any sibling has numbering then all siblings at that level must be numbered sequentially and use consistent period style (all `## 1. Title` or all `## 1 Title`).
   **Index base:** Default is 1-based (e.g. 1., 2., 3.).
    If the first numbered sibling in a section has last segment `0` (e.g. `0.`, `0.0.`, `1.0.`), that section is treated as 0-based (0., 1., 2. or 0.0., 0.1., etc.) and no sequence error is reported.
   Unnumbered siblings in a numbered section are reported.
3. **Max heading level:** If `maxHeadingLevel` is set, only headings at that level or lower are checked; deeper headings are skipped.
4. **Max segment value:** If `maxSegmentValue` is set, each numeric segment (in the level range when min/max level options are set) must be <= that value.

### `one-sentence-per-line`

**Files:** `one-sentence-per-line.js` (rule entry point), `one-sentence-per-line-sentence.js` (sentence-boundary helpers; copy both when reusing this rule).

**Description:** Enforce one sentence per line in prose and list content.
The rule runs two checks:

1. **Per-line** (always on): a single physical line must not contain multiple sentences (e.g. `"First. Second."` on one line).
2. **Cross-line** (opt-in via `checkCrossLine`): a single sentence must not be hard-wrapped across two or more non-blank lines inside the same prose block.

Lines with multiple sentences are reported; the rule skips fenced code, front matter, link-reference definitions, table rows, ATX headings, thematic breaks, and blank lines.
The fence skip is `iterateNonFencedLines`, so a fence in a blockquote is interior too, and `checkCrossLine` does not join that interior on `--fix`.
That parser keeps the blockquote depth of the opener, so a quoted marker inside a top-level fence stays inside it, and a blockquote fence ends when its blockquote ends.
Sentence boundaries are detected conservatively: periods/question marks/exclamation followed by space, while avoiding decimals (e.g. `3.14`), common abbreviations (e.g. `e.g.`, `i.e.`), and content inside inline code or link text.

**Fixable:** Yes.

- **Per-line:** One violation per line with multiple sentences; fix splits all sentences in one pass (newline + continuation indent per sentence).
  When the base line has no leading indent, continuation lines have no indent.
  List items use list-body indent for continuation.
  Indented paragraphs align continuation with the line's leading spaces by default; set `continuationIndent` only when you want a fixed width instead.
- **Cross-line:** Each wrap is reported with a `fixInfo` that joins the two lines with a single space (stripping any continuation indent on the next line).
  To keep fixes deterministic and safe, `--fix` collapses **one wrap per prose block per pass**; blocks with multiple chained wraps converge over repeated `--fix` invocations.
  Wraps that would collapse more than `maxBlockLinesForFix` physical lines (open line + continuation chain) are reported without `fixInfo` (so editor `Fix all` leaves them alone).
  Files longer than `maxFileLinesForCrossLine` skip the cross-line scan entirely (per-line still runs).

**Configuration:** In `.markdownlint.yml` under `one-sentence-per-line` (all optional):

```yaml
one-sentence-per-line:
  continuationIndent: 4
  # strictAbbreviations: ["e.g", "i.e", "etc"]
  # abbreviations: ["Wkly"]          # added to the defaults
  # checkCrossLine: false          # opt-in hard-wrap detection
  # maxBlockLinesForFix: 8         # fix-safety cap for cross-line join
  # maxFileLinesForCrossLine: 1500 # skip cross-line scan on very long files
  # excludePathPatterns: ["**/README.md"]
  # exceptionPatterns:             # user-defined non-prose patterns (cross-line only)
  #   - pathGlobs: ["requirements/*.md"]
  #     linePatterns:
  #       - "^\\s*\\[[A-Z][A-Z0-9.]*\\]\\([^)]+\\)\\s*$"
```

- **`continuationIndent`** (number, optional): When set, spaces used for continuation lines on indented paragraphs (overrides alignment with the paragraph's leading indent).
  When omitted, continuation matches the paragraph's leading indent; when the base line has no leading indent, continuation lines have no indent (0).
  List items always use list-body indent.
- **`strictAbbreviations`** (array of strings, optional): Abbreviations that do not end a sentence (no trailing period in value, e.g. `e.g`).
  When set, replaces the built-in set; when omitted, the rule uses a default set (e.g., i.e., etc., Dr., Mr., U.S., St., Jan., approx., Inc., Ltd., Corp., LLC, S.A., ...).
- **`abbreviations`** (array of strings, optional): Abbreviations added to the base set (the defaults, or `strictAbbreviations` when set).
  A trailing period in a value is ignored.
- **`checkCrossLine`** (boolean, default `false`): When `true`, also flag single sentences that are hard-wrapped across multiple non-blank lines inside the same prose block.
  A trailing colon (`:`) still closes a line; a trailing two-space or `<br>` does **not** opt out.
- **`maxBlockLinesForFix`** (number, default `8`): Maximum number of physical lines a single cross-line fix may collapse (open line + continuation chain).
  Wraps whose fix would join more than this many lines are still reported, but `fixInfo` is omitted so `--fix` leaves them alone.
  The guard is scoped per wrap, so dense bullet lists with many short 2-line wraps all remain fixable.
  Set higher at your own risk.
- **`maxFileLinesForCrossLine`** (number, default `1500`): Skip the cross-line check on files longer than this; the per-line check is unaffected.
  Set to `0` or negative to disable the guard.
- **`excludePathPatterns`** (array of globs, optional): Skip this rule for matching file paths.
- **`exceptionPatterns`** (array of entries, optional, **cross-line only**): User-defined line patterns that are treated as non-prose when `checkCrossLine` is true.
  Useful for project-specific markers such as spec IDs, trailing anchors, or boilerplate link clusters that should never be considered part of a wrapped sentence.
  Each entry is `{ pathGlobs?: string[], linePatterns: string[] }`:
  - `pathGlobs` (optional): glob patterns; the entry applies only when the file path matches.
    When omitted, the entry applies to all paths.
  - `linePatterns` (required): JavaScript regex sources; a line matching any pattern is treated as non-prose.
    A wrap is not reported into or out of such a line, and chain collection stops before it.
  - Invalid regexes and malformed entries are silently skipped (one bad pattern never disables the rest).

#### Behavior (`one-sentence-per-line`)

- **Prose lines:** The rule iterates only over "prose" lines: outside fenced code (including a fence written in a blockquote, closed only at that same depth), outside front matter (YAML between `---` at start of file), and skips link-reference definitions, table rows (two consecutive lines with `|`), ATX headings, thematic breaks, and blank lines.
- **List/paragraph context:** For each prose line, leading indent and list markers (numbered `1.`, bullet `-`/`*`/`+`) are detected; continuation lines use the same indent as the list body, or for indented paragraphs the line's leading indent unless `continuationIndent` is set.
- **Sentence detection:** Content is scanned after stripping inline code; bracket and parenthesis depth (e.g. links) are ignored for sentence-end detection.
  A period/question/exclamation is only a sentence end when followed by at least one space (or EOL); e.g. filenames like `file.name` or `config.json` do not trigger a split.
  After optional closing quotes and inline code spans, a period followed by space then a word is a candidate; it is skipped when the preceding token is a decimal digit or a known abbreviation (including "e.g." when the next token is "g" etc.).
  Business suffixes (Inc, Ltd, Co, Corp, LLC, L.L.C, Bros, Pty, PLC, S.A, N.V, B.V) can also end a sentence: after one, a capitalized next word starts a new sentence, while a lowercase word, digit, or closing punctuation continues it.
  A suffix at the end of a line counts as a sentence end for the cross-line check; other abbreviations (e.g. `Dr.`) leave the line open.
- **Cross-line scan (opt-in):** For each contiguous prose block, the rule classifies each line's end as `ended` (sentence-final punctuation, trailing `:` close, or only inline code/brackets with no prose) or `open` (mid-sentence).
  When an `open` line is followed by a non-list-item line, it is reported as a wrap and (for blocks within the fix cap) receives a join `fixInfo`.

#### Sub-Check Suppression

The whole rule can be suppressed with the usual `allow` / `disable` / `enable` comments.
The cross-line check alone can be suppressed with a `check_cross_line` sub-check action (the per-line check still runs), as shown below.

```markdown
<!-- one-sentence-per-line allow -->
<!-- one-sentence-per-line disable --> ... <!-- one-sentence-per-line enable -->

<!-- one-sentence-per-line check_cross_line disable -->
This sentence is
hard-wrapped on purpose.
<!-- one-sentence-per-line check_cross_line enable -->

<!-- one-sentence-per-line check_cross_line allow -->
This one-off wrap is tolerated.
```

## Shared Helper

`utils.js` is not a rule; it provides utilities used by all custom rules in this repo.
It loads the shared fence scan from `fence-lines.js`.
Do not list it in `customRules` in `.markdownlint-cli2.jsonc`.
When reusing any rule, copy `utils.js` into your `.markdownlint-rules` (see [Reusing These Rules](#reusing-these-rules)).

**All custom rules in this repo depend on `utils.js`** (for `pathMatchesAny` and/or other helpers): allow-custom-anchors, ascii-only, document-length, fenced-code-under-heading, heading-min-words, heading-numbering, heading-title-case, no-duplicate-headings-normalized, no-empty-heading, no-heading-like-lines, no-tables, no-h1-content, one-sentence-per-line.

**All custom rules accept `excludePathPatterns`** (optional list of glob patterns).
When the file path matches any pattern, the rule is skipped for that file.
This uses `pathMatchesAny` from `utils.js`.

- **HTML comment suppress:** `isRuleSuppressedByComment(lines, lineNumber, ruleName)` - returns true when (1) the line ends with `<!-- ruleName allow -->`, or the first non-blank line above (skipping blank lines only) is solely that comment, or (2) the line is inside a block between `<!-- ruleName disable -->` and `<!-- ruleName enable -->` (used by all rules for per-line and block override).
  Also accepts markdownlint's cleared form (comment body replaced with dots).

- **Heading and content:** `extractHeadings`, `iterateNonFencedLines`, `iterateProseLines`, `stripInlineCode`, `parseHeadingNumberPrefix`, `normalizeHeadingTitleForDup`, `normalizedTitleForDuplicate`, `RE_ATX_HEADING`, `RE_NUMBERING_PREFIX`.
  `iterateNonFencedLines` skips backtick and tilde fences, including a longer fence around a shorter one and a fence written in a blockquote.
  A closer must repeat the opener's character at the same or greater length, must not carry an info string, and must sit in the same blockquote as the opener.
  A backtick info string cannot contain a backtick.
  `iterateNonFencedLines` and `iterateLinesWithFenceInfo` share that one parser, which lives in `fence-lines.js` (copy it with `utils.js`).
- **Title-case words:** `stripWordPunctuation`, `replaceCore`, `getIgnoreWords`, `forEachWordSpan`, `appendIgnoreMismatch`.
- **Path/glob matching:** `globToRegExp`, `matchGlob`, `pathMatchesAny` - used for `excludePathPatterns` and other path options (e.g. ascii-only `anyUnicodePathPatterns` (formerly `"allowedPathPatternsUnicode"`) / `unicodeAllowlistPathPatterns` (formerly `"allowedPathPatternsEmoji"`)).
  Supports `**` and `*`; paths normalized to forward slashes; relative patterns match path prefix or mid-path.
- **Fence parsing:** `iterateNonFencedLines` and `iterateLinesWithFenceInfo` share one parser (blockquote depth, info strings, and closers).
  `parseFenceInfo` reads the info word.
  `iterateLinesWithFenceInfo` reports whether a content line is inside a fence and that fence's info word.
  ascii-only uses it when `allowUnicodeInCodeBlocks` is false.
  `fenced-code-under-heading` still scans fences itself and uses `parseFenceInfo` for the language.
