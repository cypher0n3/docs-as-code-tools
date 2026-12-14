# Markdown Test Fixtures

[![Python tests](https://github.com/cypher0n3/docs-as-code-tools/actions/workflows/python-tests.yml/badge.svg?branch=main)](https://github.com/cypher0n3/docs-as-code-tools/actions/workflows/python-tests.yml)

- [Fixtures Overview](#fixtures-overview)
- [Negative Fixtures (Custom Rules Only)](#negative-fixtures-custom-rules-only)
- [Expectations](#expectations)
- [Linting](#linting)

## Fixtures Overview

- `**positive_general.md**` - Examples that pass all markdown standards, including no-empty-heading:
  section with only `<!-- no-empty-heading allow -->` on its own line, and section with other HTML comments plus that comment on its own line.
  Also line-level HTML comment suppress: a line with non-ASCII (->) preceded by `<!-- ascii-only allow -->` on the previous line; lint reports 0 errors.
- `**positive_general_index.md**` - Index-style page (filename matches `**/*_index.md`); excluded from no-empty-heading so empty H2 sections are allowed; passes with 0 errors.
- `**positive_heading_numbering_timeline.md**` - Bare four-or-more-digit timeline headings are title text, not heading-numbering prefixes; passes with 0 errors.
- `**positive_heading_numbering_zero.md**` - 0-indexed H2 numbering (## 0., 1., 2. and subsections); passes with 0 errors.
- `**positive_heading_title_case.md**` - Valid AP title case; headings with identifiers/file names in backticks (e.g. `sba_result`, `README.md`) and links with valid title-case or backticked-filename link text; passes with 0 errors.
- `**positive_heading_like.md**` - Proper ATX headings and prose only; short title-case lines ending in colon with no prose after (or with a heading next) are not reported; heading-like lines inside backtick fences and longer fences are not reported; passes with 0 errors.
- `**positive_no_h1_content_suppress_immediate.md**` / `**positive_no_h1_content_suppress_blank_line.md**` / `**positive_no_h1_content_suppress_anywhere.md**` - no-h1-content suppressed via `<!-- no-h1-content allow -->`; the comment suppresses the whole first H1 block, including prose before or after the comment; all pass with 0 errors.
- `**negative_*.md**` - One file per failing scenario; lint each to verify the expected custom rule(s) fail.

## Negative Fixtures (Custom Rules Only)

Each item: **filename** - custom rule(s) that fail; sub-bullet - what the fixture exercises.

- **negative_anchor_algo_placement.md** - allow-custom-anchors
  - Anchor placement for algo/spec patterns (headingMatch, lineMatch, requireAfter, etc.).
- **negative_anchor_invalid_id.md** - allow-custom-anchors
  - Anchor id does not match any allowedIdPatterns.
- **negative_anchor_multiple.md** - allow-custom-anchors
  - Multiple anchors on the same line (one-per-line).
- **negative_anchor_ref_placement.md** - allow-custom-anchors
  - Ref-pattern placement (e.g. requireAfter blank/fencedBlock).
- **negative_anchor_spec_placement.md** - allow-custom-anchors
  - Spec-pattern placement (lineMatch, anchorImmediatelyAfterHeading).
- **negative_ascii_only.md** - ascii-only
  - Non-ASCII in prose (arrows, quotes, etc.) where not allowlisted.
- **negative_duplicate_headings_normalized.md** - no-duplicate-headings-normalized
  - Duplicate heading titles after normalizing (and heading-numbering sibling/sequence).
- **negative_fenced_code_under_heading.md** - fenced-code-under-heading
  - Fenced blocks (e.g. `go`) not under a heading; excess blocks per heading when maxBlocksPerHeading is set.
- **negative_heading_like.md** - no-heading-like-lines
  - Lines that look like headings (e.g. `**Text:**`, `1. **Text**`, whole-line emphasis `**Introduction**` / `*Note*`) but are not ATX headings.
- **negative_heading_min_words.md** - heading-min-words
  - Headings with fewer than the required word count (e.g. single-word H2/H4 when minWords is 2).
  - Wrong-rule comment (`<!-- ascii-only allow -->`) on line before single-word heading does not suppress; heading-min-words still reports.
- **negative_heading_numbering.md** - heading-numbering
  - Segment count, sequence, period style, unnumbered sibling or child (section uses numbering when parent or siblings have numbering), zero-indexed violations; optional maxSegmentValue/maxHeadingLevel.
- **negative_heading_title_case.md** - heading-title-case
  - AP-style capitalization (lowercase/middle words, hyphenated compounds, etc.).
  - Link text not in title case (e.g. `[getting started](path)`) reported; link text is checked as its own phrase.
  - Identifiers with underscores (e.g. sba_result, my_var) reported with suggestion to enclose in backticks.
- **negative_inline_html.md** - allow-custom-anchors
  - Inline HTML (MD033), anchor id/format, end-of-line content.
- **negative_no_empty_heading.md** - no-empty-heading
  - Headings with no direct content (content under subheadings does not count); empty H2/H3 or H2 at end; wrong HTML comment does not suppress; suppress comment on same line as another comment does not suppress; wrong-format comment (e.g. colon) does not suppress.
    By default blank/HTML-comment/HTML-tag lines do not count; code block lines do count (configurable).
- **negative_no_h1_content.md** - no-h1-content
  - Prose under the first h1 (only TOC-style content allowed there).
- **negative_no_tables.md** - no-tables
  - GFM table reported; list conversion includes sentence-per-line content for top-level and nested list indentation; suppress via `<!-- no-tables allow -->`.
- **negative_one_sentence_per_line.md** - one-sentence-per-line
  - Prose and list lines with multiple sentences (paragraph, bullet, numbered, nested); line with abbreviation (e.g.) not reported; ellipsis then new sentence (First... Then) reported.
  - **positive_general.md** has a line with ellipsis in the middle of one sentence (not reported).

Note: some negative fixtures intentionally trigger built-in markdownlint rules in addition to custom rules (e.g. MD031/MD032/MD033), so the test suite can assert multiple errors on specific lines.

## Expectations

Expected errors are defined in **expected_errors.yml** (one entry per fixture, keyed by filename).
Each entry has:

- **errors**: list of expected errors.
  Each error has:
  - **line** (required), **rule** (required)
  - **column** (optional) - for rules that report at character level (e.g. ascii-only, heading-title-case); also used for fixable rules (fixInfo)
  - **message_contains** (optional) - substring that must appear in the rule's message

Total expected count is the length of the errors list.
The `make test-markdownlint` target runs `test-scripts/verify_markdownlint_fixtures.py`, which lints each fixture and validates output against this file.

## Linting

- Lint one file:

  `npx markdownlint-cli2 md_test_files/<file>.md`

- Run the full fixture suite:

  `make test-markdownlint`

- Some rules (heading-title-case, ascii-only, heading-numbering, one-sentence-per-line) are fixable; use `markdownlint-cli2 --fix <file>.md` to apply fixes.
  Functional fix tests in [test-scripts/](../test-scripts/README.md) verify fix behavior.

See **expected_errors.yml** for the expected errors per fixture.
