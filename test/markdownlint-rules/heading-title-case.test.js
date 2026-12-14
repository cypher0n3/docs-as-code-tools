"use strict";

/**
 * Unit tests for heading-title-case: enforce AP-style headline capitalization
 * (first/last/subphrase-start capitalized; minor words lowercase in middle;
 * hyphenated segments and first word after colon checked). Words in backticks
 * are ignored; lowercase words are configurable.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert");
const rule = require("../../markdownlint-rules/heading-title-case.js");
const { runRule } = require("./run-rule.js");

describe("heading-title-case", () => {
  it("reports no errors for valid title case", () => {
    // AP style: "is" and "a" lowercase in middle; first/last capitalized
    const lines = ["# This is a Valid Title", "## Another Good Heading"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("skips when file path matches excludePathPatterns", () => {
    const lines = ["# all lowercase wrong"];
    const config = { excludePathPatterns: ["**/excluded.md"] };
    const errors = runRule(rule, lines, config, "path/excluded.md");
    assert.strictEqual(errors.length, 0);
  });

  it("skips when file path matches excludePathPatterns (rule-level config)", () => {
    const lines = ["# all wrong"];
    const config = { "heading-title-case": { excludePathPatterns: ["**"] } };
    const errors = runRule(rule, lines, config, "any.md");
    assert.strictEqual(errors.length, 0);
  });

  it("reports filename error and skips title-case error for same word (continue branch)", () => {
    const lines = ["# readme.md"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].detail.includes("backticks") || errors[0].detail.includes("File name"));
  });

  it("reports error when middle word should be lowercase", () => {
    // Default lowercase list includes "is" and "and"; "Is" and "And" in the middle are invalid.
    const lines = ["# This Is And Valid"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 2, "both 'Is' and 'And' should be reported");
    assert.strictEqual(errors[0].lineNumber, 1);
    assert.strictEqual(errors[1].lineNumber, 1);
    const details = errors.map((e) => e.detail);
    assert.ok(details.some((d) => d.includes("Is") && d.includes("lowercase")), "one error for 'Is'");
    assert.ok(details.some((d) => d.includes("And") && d.includes("lowercase")), "one error for 'And'");
    assert.ok(Array.isArray(errors[0].range) && errors[0].range.length === 2, "error should include range [column, length] for the violating word");
  });

  it("allows lowercase in the middle when lowercaseWords extends default", () => {
    // Config extends default: "through" added; "and" already in default. First/last ("Use", "Other") stay capped.
    const lines = ["# Use through and Other"];
    const errors = runRule(rule, lines, {
      "heading-title-case": { lowercaseWords: ["through"] },
    });
    assert.strictEqual(errors.length, 0);
  });

  it("lowercaseWordsReplaceDefault: true uses only config list", () => {
    const lines = ["# This And That"];
    const errors = runRule(rule, lines, {
      "heading-title-case": { lowercaseWords: ["and"], lowercaseWordsReplaceDefault: true },
    });
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].detail.includes("And") && errors[0].detail.includes("lowercase"));
  });

  it("lowercaseWordsReplaceDefault: false (default) merges config with default", () => {
    const lines = ["# Use through and Other"];
    const errors = runRule(rule, lines, {
      "heading-title-case": { lowercaseWords: ["through"], lowercaseWordsReplaceDefault: false },
    });
    assert.strictEqual(errors.length, 0);
  });

  it("reports error with range pointing to the violating word", () => {
    const lines = ["# The Cat And the Hat"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1, "only 'And' reported ('the' is already lowercase)");
    assert.strictEqual(errors[0].lineNumber, 1);
    assert.ok(Array.isArray(errors[0].range) && errors[0].range.length === 2);
    const [col, len] = errors[0].range;
    assert.strictEqual(len, 3, "range length should match word 'And'");
    const line = lines[0];
    const wordAtRange = line.slice(col - 1, col - 1 + len);
    assert.strictEqual(wordAtRange, "And", "range should highlight the violating word");
  });

  it("reports first-word violation with expected case in detail", () => {
    const lines = ["## getting started"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 2, "both 'getting' (first) and 'started' (last) should be capitalized");
    const details = errors.map((e) => e.detail);
    assert.ok(details.some((d) => d.includes("getting") && (d.includes("capitalized") || d.includes("first"))));
    assert.ok(details.some((d) => d.includes("started") && (d.includes("capitalized") || d.includes("last"))));
  });

  it("reports last-word violation with expected case in detail", () => {
    const lines = ["## Using Tools in practice"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1, "only 'practice' reported ('in' is already lowercase)");
    assert.ok(errors[0].detail.includes("practice"));
    assert.ok(errors[0].detail.includes("capitalized") || errors[0].detail.includes("last"));
  });

  it("accepts valid hyphenated compounds (AP: each segment capitalized)", () => {
    const lines = ["# One-Stop Shop", "## How to Do a Follow-Up"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("reports error for lowercase segment in hyphenated word", () => {
    const lines = ["# One-stop Shop"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].detail.includes("stop") && errors[0].detail.includes("capitalized"));
  });

  it("capitalizes first word after colon (AP subphrase start)", () => {
    const lines = ["## Summary: The Results"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("reports error when first word after colon is lowercase", () => {
    const lines = ["## Summary: the Results"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].detail.includes("the") && errors[0].detail.includes("capitalized"));
  });

  it("allows single letter after 'Phase' as phase label (e.g. Phase A, Phase B)", () => {
    const lines = ["### Phase A: Fixable Rules and Scripts (One-Time)"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "Phase A should not be flagged; single letter after 'Phase' is a label");
  });

  it("allows single letter after other label-parent words (Step B, Appendix A, Type A)", () => {
    const lines = ["## Step B: Do Something", "## Appendix A: References", "## Type A and Type B"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "single letter after Step/Appendix/Type is a label");
  });

  it("reports no errors for heading that is only inline code (words.length === 0)", () => {
    const lines = ["## `code only`"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("reports no errors for scientific notation in heading (e.g. 5e), e not flagged for capitalization", () => {
    const lines = ["## Using 5e in Experiments"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "5e should be treated as scientific notation, not title-cased");
  });

  it("reports no errors for alphanumeric identifier in heading (e.g. 4a), not flagged for capitalization", () => {
    const lines = ["## Section 4a and Results"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "4a should be treated as alphanumeric identifier, not title-cased");
  });

  it("reports no errors for other alphanumeric identifiers (e.g. v2, 2b) in heading", () => {
    const lines = ["## API v2 and Step 2b"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "v2 and 2b should be treated as alphanumeric identifiers, not title-cased");
  });

  it("reports no errors for heading containing HTML entity (e.g. &rArr;), not flagged as lowercase", () => {
    const lines = ["## Step A &rArr; Step B"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "&rArr; should be ignored for title-case (ASCII-safe special char)");
  });

  it("reports no errors for word with bracket prefix (firstAlphaIdx > 0)", () => {
    const lines = ["## (Optional) Section Title"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("no errors when link text is valid title case (checked as phrase)", () => {
    const lines = ["## See [Getting Started](docs/getting-started.md) for More"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "link text 'Getting Started' is valid title case");
  });

  it("reports errors for link text not in title case (checked as phrase)", () => {
    const lines = ["## See [getting started](path) for More"];
    const errors = runRule(rule, lines);
    const linkErrors = errors.filter((e) => e.detail && (e.detail.includes("getting") || e.detail.includes("started")));
    assert.strictEqual(linkErrors.length, 2, "link text 'getting started' should report first/last word capitalized");
  });

  it("skips link text that is filename in backticks", () => {
    const lines = ["## See [`getting-started.md`](path) for More"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0, "link text in backticks is not checked for title case");
  });

  it("reports errors only for words outside links", () => {
    const lines = ["## see [Ignore This Link](path) here"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 2, "'see' and 'here' should be capitalized (first/last)");
    const details = errors.map((e) => e.detail);
    assert.ok(details.some((d) => d.includes("see")), "first word 'see' flagged");
    assert.ok(details.some((d) => d.includes("here")), "last word 'here' flagged");
  });

  it("reports no errors for hyphenated word with punctuation-only segment (skip non-alpha segment)", () => {
    const lines = ["## Test---Here"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  it("reports error for hyphenated word with range on segment (segmentOffset/segmentLength)", () => {
    const lines = ["# One-stop Shop"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 1);
    assert.ok(Array.isArray(errors[0].range) && errors[0].range.length === 2);
    assert.strictEqual(errors[0].range[1], 4, "range length should be segment 'stop'");
  });

  it("allows capitalized first segment of hyphenated compound when that word is in lowercase list (e.g. Per-Section)", () => {
    const lines = ["## Heading With Per-Section in Name"];
    const errors = runRule(rule, lines);
    assert.strictEqual(errors.length, 0);
  });

  describe("fixInfo (auto-fix)", () => {
    it("reports fixInfo with editColumn, deleteCount, insertText for middle-word lowercase violation", () => {
      const lines = ["# The Cat And the Hat"];
      const errors = runRule(rule, lines);
      const andError = errors.find((e) => e.detail && e.detail.includes("And"));
      assert.ok(andError, "error for 'And' should be reported");
      assert.ok(andError.fixInfo, "fixable error should include fixInfo");
      assert.strictEqual(typeof andError.fixInfo.editColumn, "number");
      assert.strictEqual(typeof andError.fixInfo.deleteCount, "number");
      assert.strictEqual(typeof andError.fixInfo.insertText, "string");
      assert.strictEqual(andError.fixInfo.insertText, "and", "insertText should correct 'And' to lowercase 'and'");
    });

    it("reports fixInfo with insertText capitalizing last word", () => {
      const lines = ["## Using Tools in practice"];
      const errors = runRule(rule, lines);
      const practiceError = errors.find((e) => e.detail && e.detail.includes("practice"));
      assert.ok(practiceError, "error for 'practice' should be reported");
      assert.ok(practiceError.fixInfo);
      assert.strictEqual(practiceError.fixInfo.insertText, "Practice", "insertText should capitalize 'practice' to 'Practice'");
    });

    it("reports fixInfo with insertText capitalizing first word", () => {
      const lines = ["## getting started"];
      const errors = runRule(rule, lines);
      const gettingError = errors.find((e) => e.detail && e.detail.includes("getting"));
      assert.ok(gettingError, "error for 'getting' should be reported");
      assert.ok(gettingError.fixInfo);
      assert.strictEqual(gettingError.fixInfo.insertText, "Getting", "insertText should capitalize 'getting' to 'Getting'");
    });

    it("suggests backticks for identifier-like words (contain underscore, e.g. sba_result)", () => {
      const lines = ["## sba_result"];
      const errors = runRule(rule, lines);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].detail.includes("Identifier") && errors[0].detail.includes("backticks"));
      assert.strictEqual(errors[0].fixInfo.insertText, "`sba_result`", "identifier should be enclosed in backticks");
    });

    it("reports fixInfo for hyphenated segment (correct segment only)", () => {
      const lines = ["# One-stop Shop"];
      const errors = runRule(rule, lines);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].fixInfo);
      assert.strictEqual(errors[0].fixInfo.insertText, "Stop", "insertText should capitalize segment 'stop' to 'Stop'");
    });

    it("suggests backticks for file name instead of case change", () => {
      const lines = ["## See README.md for more"];
      const errors = runRule(rule, lines);
      const fileError = errors.find((e) => e.detail && e.detail.includes("backticks"));
      assert.ok(fileError, "should report file name should be in backticks");
      assert.ok(fileError.fixInfo);
      assert.strictEqual(fileError.fixInfo.insertText, "`README.md`");
      assert.ok(fileError.detail.includes("README.md"));
    });

    it("suggests backticks for Makefile (no extension)", () => {
      const lines = ["## Edit the Makefile"];
      const errors = runRule(rule, lines);
      const fileError = errors.find((e) => e.detail && e.detail.includes("backticks"));
      assert.ok(fileError);
      assert.strictEqual(fileError.fixInfo.insertText, "`Makefile`");
    });

    it("does not treat numbering like 1.2 or 0.1 as file name", () => {
      const lines = ["#### 1.3 Skip 1.2 (Expected 1.2)"];
      const errors = runRule(rule, lines);
      const backtickErrors = errors.filter((e) => e.detail && e.detail.includes("backticks"));
      assert.strictEqual(backtickErrors.length, 0, "numbering segments 1.2 etc. should not trigger file-name backticks");
    });

    it("skips punctuation-only token when checking for filename (core empty)", () => {
      const lines = ["## See README.md ... and more"];
      const errors = runRule(rule, lines);
      const backtickErrors = errors.filter((e) => e.detail && e.detail.includes("backticks"));
      assert.strictEqual(backtickErrors.length, 1, "only README.md gets backticks; ... is skipped");
      assert.strictEqual(backtickErrors[0].fixInfo.insertText, "`README.md`");
    });

    it("suggests backticks for filenames with leading/trailing punctuation (e.g. in parens)", () => {
      const line = "### `security/detect-non-literal-regexp` (utils.js, allow-custom-anchors.js)";
      const lines = [line];
      const errors = runRule(rule, lines);
      const backtickErrors = errors.filter((e) => e.detail && e.detail.includes("backticks"));
      assert.strictEqual(backtickErrors.length, 2, "utils.js and allow-custom-anchors.js should get backtick suggestion");
      const utilsFix = backtickErrors.find((e) => e.fixInfo.insertText.includes("utils.js"));
      const anchorsFix = backtickErrors.find((e) => e.fixInfo.insertText.includes("allow-custom-anchors.js"));
      assert.ok(utilsFix, "utils.js fix present");
      assert.strictEqual(utilsFix.fixInfo.insertText, "(`utils.js`,", "preserve leading ( and trailing ,");
      assert.ok(anchorsFix, "allow-custom-anchors.js fix present");
      assert.strictEqual(anchorsFix.fixInfo.insertText, "`allow-custom-anchors.js`)", "preserve trailing )");
    });

    it("fixInfo targets correct word when heading has backticks and parentheses (inline code)", () => {
      const line = "## Python: `# noqa: E402` (module level import not at top of file)";
      const lines = [line];
      const errors = runRule(rule, lines);
      assert.ok(errors.length >= 1, "should report at least one title-case error");
      const moduleError = errors.find((e) => e.fixInfo && e.fixInfo.insertText === "(Module");
      assert.ok(moduleError, "should report fix for '(module' -> '(Module' (subphrase start after paren)");
      assert.strictEqual(moduleError.fixInfo.editColumn, 27, "editColumn must point to '(' in '(module' (after ## Python: `# noqa: E402` )");
      assert.strictEqual(moduleError.fixInfo.deleteCount, 7);
      const wordInLine = line.slice(moduleError.fixInfo.editColumn - 1, moduleError.fixInfo.editColumn - 1 + moduleError.fixInfo.deleteCount);
      assert.strictEqual(wordInLine, "(module", "range must span the word (module");
    });
  });

  describe("applyTitleCase (export)", () => {
    it("handles hyphenated word with punctuation-only segment (coverage)", () => {
      assert.strictEqual(typeof rule.applyTitleCase, "function");
      const result = rule.applyTitleCase("Test---Here");
      assert.strictEqual(result, "Test---Here", "punctuation-only segments preserved");
    });

    it("accepts lowercaseWords as Set (coverage)", () => {
      const result = rule.applyTitleCase("use and through", {
        lowercaseWords: new Set(["and", "through"]),
      });
      assert.strictEqual(result, "Use and Through");
    });

    it("lowercaseWordsReplaceDefault: true uses only config list (coverage)", () => {
      const result = rule.applyTitleCase("a and the b", {
        lowercaseWords: ["and", "the"],
        lowercaseWordsReplaceDefault: true,
      });
      assert.strictEqual(result, "A and the B");
    });

    it("preserves single letter after 'Phase' as phase label", () => {
      const result = rule.applyTitleCase("Phase A: Fixable Rules and Scripts (One-Time)");
      assert.strictEqual(result, "Phase A: Fixable Rules and Scripts (One-Time)", "Phase A label stays capitalized");
    });

    it("preserves single letter after other label-parent words (Step A, Appendix A)", () => {
      assert.strictEqual(rule.applyTitleCase("Step A: Setup"), "Step A: Setup");
      assert.strictEqual(rule.applyTitleCase("Appendix A: Glossary"), "Appendix A: Glossary");
    });

    it("returns empty or whitespace as-is (words.length === 0 branch)", () => {
      assert.strictEqual(rule.applyTitleCase(""), "");
      assert.strictEqual(rule.applyTitleCase("   "), "   ");
      assert.strictEqual(
        rule.applyTitleCase("Use `# noqa: E402` here"),
        "Use `# noqa: E402` Here",
        "inline code (backticks) must be preserved; surrounding words get title case"
      );
    });

    it("applies title case to link text and to words outside link", () => {
      assert.strictEqual(
        rule.applyTitleCase("see [Getting Started](docs/getting-started.md) here"),
        "See [Getting Started](docs/getting-started.md) Here",
        "first/last outside link and link text (if already title case) preserved"
      );
    });

    it("fixes link text to title case when invalid", () => {
      assert.strictEqual(
        rule.applyTitleCase("See [getting started](path) Here"),
        "See [Getting Started](path) Here",
        "link text gets title-cased"
      );
    });
  });

  it("runs with config undefined (branch coverage)", () => {
    const lines = ["# Valid Title Here"];
    const errors = runRule(rule, lines, undefined);
    assert.strictEqual(errors.length, 0);
  });

  describe("edge cases (applyTitleCase export)", () => {
    it("applyTitleCase with empty string returns empty string", () => {
      assert.strictEqual(rule.applyTitleCase(""), "");
    });

    it("applyTitleCase with null or undefined (edge case: may throw or return)", () => {
      try {
        const rNull = rule.applyTitleCase(null);
        assert.ok(rNull === null || typeof rNull === "string", "null input: return null or string");
      } catch (err) {
        assert.ok(err instanceof Error, "null input may throw in current implementation");
      }
      try {
        const rUndef = rule.applyTitleCase(undefined);
        assert.ok(rUndef === undefined || typeof rUndef === "string", "undefined input: return undefined or string");
      } catch (err) {
        assert.ok(err instanceof Error, "undefined input may throw in current implementation");
      }
    });

    it("heading with only numbers and symbols has no title-case violation", () => {
      const lines = ["## 1.2.3"];
      const errors = runRule(rule, lines);
      assert.strictEqual(errors.length, 0);
    });
  });

  describe("ignoreWords", () => {
    const ignoreMac = { "heading-title-case": { ignoreWords: ["macOS"] } };

    it("still flags macOS when ignoreWords is omitted", () => {
      const errors = runRule(rule, ["# Using macOS Daily"]);
      assert.ok(errors.some((e) => e.detail.includes("macOS") && e.detail.includes("capitalized")));
    });

    it("accepts a listed spelling as the first, middle, or last word", () => {
      for (const line of ["# macOS Setup Guide", "# Daily macOS Notes", "# Setup for macOS"]) {
        const errors = runRule(rule, [line], ignoreMac);
        assert.strictEqual(errors.length, 0, line);
      }
    });

    it("reports a case-only mismatch and fixes it to the listed spelling", () => {
      for (const wrong of ["MacOS", "Macos"]) {
        const errors = runRule(rule, [`# Using ${wrong} Daily`], ignoreMac);
        assert.strictEqual(errors.length, 1, wrong);
        assert.ok(errors[0].detail.includes(wrong));
        assert.ok(errors[0].detail.includes("macOS"));
        assert.strictEqual(errors[0].fixInfo.insertText, "macOS");
      }
    });

    it("still checks every word that is not listed", () => {
      const errors = runRule(rule, ["# macos daily notes"], ignoreMac);
      const inserts = errors.map((e) => e.fixInfo && e.fixInfo.insertText);
      assert.deepStrictEqual(inserts, ["macOS", "Daily", "Notes"]);
    });

    it("accepts a listed spelling with attached punctuation", () => {
      const errors = runRule(rule, ["# See (macOS), Today"], ignoreMac);
      assert.strictEqual(errors.length, 0);
    });

    it("fixes a case mismatch and keeps attached punctuation", () => {
      const errors = runRule(rule, ["# See (MacOS), Today"], ignoreMac);
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "(macOS),");
    });

    it("accepts a listed spelling as a hyphenated segment", () => {
      for (const line of ["# Pre-macOS Setup", "# macOS-Only Setup"]) {
        const errors = runRule(rule, [line], ignoreMac);
        assert.strictEqual(errors.length, 0, line);
      }
    });

    it("fixes one hyphenated segment to the listed spelling", () => {
      const lines = ["# Pre-MacOS Setup"];
      const errors = runRule(rule, lines, ignoreMac);
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "macOS");
      const [col, len] = errors[0].range;
      assert.strictEqual(lines[0].slice(col - 1, col - 1 + len), "MacOS");
    });

    it("accepts a hyphenated listed spelling", () => {
      const errors = runRule(rule, ["# Using Wi-Fi Daily"], {
        "heading-title-case": { ignoreWords: ["Wi-Fi"] },
      });
      assert.strictEqual(errors.length, 0);
    });

    it("fixes a hyphenated listed word to the listed spelling", () => {
      const lines = ["# Using wi-fi Daily"];
      const errors = runRule(rule, lines, {
        "heading-title-case": { ignoreWords: ["Wi-Fi"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "Wi-Fi");
      const [col, len] = errors[0].range;
      assert.strictEqual(lines[0].slice(col - 1, col - 1 + len), "wi-fi");
    });

    it("fixes Wi-fi to the listed Wi-Fi spelling", () => {
      const errors = runRule(rule, ["# Using Wi-fi Daily"], {
        "heading-title-case": { ignoreWords: ["Wi-Fi"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "Wi-Fi");
    });

    it("fixes a hyphenated listed word inside a longer compound", () => {
      const lines = ["# Pre-wi-fi Setup"];
      const errors = runRule(rule, lines, {
        "heading-title-case": { ignoreWords: ["Wi-Fi"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "Wi-Fi");
      const [col, len] = errors[0].range;
      assert.strictEqual(lines[0].slice(col - 1, col - 1 + len), "wi-fi");
    });

    it("uses the first listed spelling when two entries differ only by case", () => {
      const errors = runRule(rule, ["# Using MACOS Daily"], {
        "heading-title-case": { ignoreWords: ["macOS", "MacOS"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "macOS");
    });

    it("skips blank ignoreWords entries", () => {
      const errors = runRule(rule, ["# Using macOS Daily"], {
        "heading-title-case": { ignoreWords: ["", "  ", "macOS"] },
      });
      assert.strictEqual(errors.length, 0);
    });

    it("ignores a non-array ignoreWords value", () => {
      const errors = runRule(rule, ["# Using macOS Daily"], {
        "heading-title-case": { ignoreWords: "macOS" },
      });
      assert.ok(errors.some((e) => e.detail.includes("macOS")));
    });

    it("applies ignoreWords inside link text", () => {
      const errors = runRule(rule, ["## See [macOS Guide](path) Today"], ignoreMac);
      assert.strictEqual(errors.length, 0);
    });

    it("applyTitleCase keeps listed spellings and fixes case mismatches", () => {
      const mac = { ignoreWords: ["macOS"] };
      assert.strictEqual(rule.applyTitleCase("using MacOS daily", mac), "Using macOS Daily");
      assert.strictEqual(rule.applyTitleCase("See (macOS), today", mac), "See (macOS), Today");
      assert.strictEqual(rule.applyTitleCase("pre-MacOS setup", mac), "Pre-macOS Setup");
      assert.strictEqual(rule.applyTitleCase("using wi-fi daily", { ignoreWords: ["Wi-Fi"] }), "Using Wi-Fi Daily");
      assert.strictEqual(rule.applyTitleCase("Pre-wi-fi Setup", { ignoreWords: ["Wi-Fi"] }), "Pre-Wi-Fi Setup");
      assert.strictEqual(
        rule.applyTitleCase("See [MacOS guide](path) today", mac),
        "See [macOS Guide](path) Today",
      );
    });

    it("accepts listed Node.js, ASP.NET, and my_tool without backticks", () => {
      const opts = {
        "heading-title-case": { ignoreWords: ["Node.js", "ASP.NET", "my_tool"] },
      };
      for (const line of ["# Using Node.js Daily", "# Using ASP.NET Daily", "# Using my_tool Daily"]) {
        const errors = runRule(rule, [line], opts);
        assert.strictEqual(errors.length, 0, line);
      }
    });

    it("fixes a case-only mismatch of a listed file-like word to that spelling", () => {
      const errors = runRule(rule, ["# Using node.js Daily"], {
        "heading-title-case": { ignoreWords: ["Node.js"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "Node.js");
      assert.ok(!errors[0].detail.toLowerCase().includes("backtick"));
    });

    it("fixes My_Tool to the listed my_tool spelling", () => {
      const errors = runRule(rule, ["# Using My_Tool Daily"], {
        "heading-title-case": { ignoreWords: ["my_tool"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.strictEqual(errors[0].fixInfo.insertText, "my_tool");
      assert.ok(!errors[0].detail.toLowerCase().includes("backtick"));
    });

    it("accepts a listed spelling that includes punctuation", () => {
      const opts = { "heading-title-case": { ignoreWords: ["g++", ".NET"] } };
      for (const line of ["# Using g++ Daily", "# Using .NET Daily", "# See (g++), Today"]) {
        const errors = runRule(rule, [line], opts);
        assert.strictEqual(errors.length, 0, line);
      }
    });

    it("fixes a punctuated listed spelling and keeps surrounding punctuation", () => {
      const gpp = runRule(rule, ["# Using G++ Daily"], {
        "heading-title-case": { ignoreWords: ["g++"] },
      });
      assert.strictEqual(gpp.length, 1);
      assert.strictEqual(gpp[0].fixInfo.insertText, "g++");
      const dotnet = runRule(rule, ["# Using .net Daily"], {
        "heading-title-case": { ignoreWords: [".NET"] },
      });
      assert.strictEqual(dotnet.length, 1);
      assert.strictEqual(dotnet[0].fixInfo.insertText, ".NET");
    });

    it("prefers the longer listed spelling when entries overlap", () => {
      const wifi = runRule(rule, ["# Using Wi-Fi Daily"], {
        "heading-title-case": { ignoreWords: ["Wi", "Wi-Fi"] },
      });
      assert.strictEqual(wifi.length, 0);
      const gpp = runRule(rule, ["# Using g++ Daily"], {
        "heading-title-case": { ignoreWords: ["g++", "g"] },
      });
      assert.strictEqual(gpp.length, 0);
    });

    it("does not wrap a hyphenated compound when the file-like segment is listed", () => {
      const errors = runRule(rule, ["## Pre-Node.js Setup"], {
        "heading-title-case": { ignoreWords: ["Node.js"] },
      });
      assert.strictEqual(errors.length, 0);
    });

    it("does not wrap a listed leading-dot name inside punctuation", () => {
      const errors = runRule(rule, ["## Using (.gitignore) Today"], {
        "heading-title-case": { ignoreWords: [".gitignore"] },
      });
      assert.strictEqual(errors.length, 0);
    });

    it("still suggests backticks when an unlisted file name sits beside a listed spelling", () => {
      const errors = runRule(rule, ["## README.md-Node.js Notes"], {
        "heading-title-case": { ignoreWords: ["Node.js"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].detail.toLowerCase().includes("backtick"));
      assert.strictEqual(errors[0].fixInfo.insertText, "`README.md-Node.js`");
    });

    it("still suggests backticks for an unlisted hyphenated file name", () => {
      const errors = runRule(rule, ["## Pre-foo.js Setup"], {
        "heading-title-case": { ignoreWords: ["Node.js"] },
      });
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].detail.toLowerCase().includes("backtick"));
      assert.strictEqual(errors[0].fixInfo.insertText, "`Pre-foo.js`");
    });

    it("still title-cases punctuation on words that are not listed", () => {
      const gpp = runRule(rule, ["# Using g++ Daily"]);
      assert.strictEqual(gpp.length, 1);
      assert.strictEqual(gpp[0].fixInfo.insertText, "G++");
      const dotnet = runRule(rule, ["# Using .net Daily"]);
      assert.strictEqual(dotnet.length, 1);
      assert.strictEqual(dotnet[0].fixInfo.insertText, ".Net");
    });

    it("applyTitleCase keeps punctuated and file-like listed spellings", () => {
      assert.strictEqual(
        rule.applyTitleCase("using node.js today", { ignoreWords: ["Node.js"] }),
        "Using Node.js Today",
      );
      assert.strictEqual(
        rule.applyTitleCase("using g++ today", { ignoreWords: ["g++"] }),
        "Using g++ Today",
      );
      assert.strictEqual(
        rule.applyTitleCase("using G++ today", { ignoreWords: ["g++"] }),
        "Using g++ Today",
      );
      assert.strictEqual(
        rule.applyTitleCase("using .net today", { ignoreWords: [".NET"] }),
        "Using .NET Today",
      );
    });
  });
});
