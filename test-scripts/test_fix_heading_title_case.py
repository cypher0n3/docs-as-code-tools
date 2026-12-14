#!/usr/bin/env python3
"""
Functional test for heading-title-case fixInfo: generate a file with violations,
assert markdownlint reports errors, run --fix, then assert file content matches expected.
"""

from __future__ import annotations

import subprocess  # nosec B404
import tempfile
import unittest
from pathlib import Path

import verify_markdownlint_fixtures as v
from markdownlint_config_helper import run_markdownlint_with_config

_REPO_ROOT = Path(__file__).resolve().parents[1]
RULE = "heading-title-case"


def _run_markdownlint(path: Path, fix: bool = False) -> subprocess.CompletedProcess:
    cmd = v.find_markdownlint_cmd()
    if fix:
        cmd = [*cmd, "--fix", str(path)]
    else:
        cmd = [*cmd, str(path)]
    return subprocess.run(
        cmd,
        cwd=v.repo_root(),
        text=True,
        capture_output=True,
        check=False,
    )  # nosec B603


class TestFixHeadingTitleCase(unittest.TestCase):
    """Test that heading-title-case fixInfo is applied by markdownlint --fix."""

    def test_fix_applied_and_file_updated(self) -> None:
        content_before = """# Title

## getting started

Lowercase first word.

## The Cat And the Hat

Middle "And" should be lowercase.

## Using Tools in practice

Last word "practice" should be capitalized.
"""
        content_after = """# Title

## Getting Started

Lowercase first word.

## The Cat and the Hat

Middle "And" should be lowercase.

## Using Tools in Practice

Last word "practice" should be capitalized.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")

            # Must report errors before fix
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
            self.assertIn(RULE, combined, f"expected {RULE} in output")

            # Apply fix
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")

            # File content must match expected after fix
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(
                actual, content_after,
                "file content after --fix should match expected",
            )

    def test_fix_heading_with_backticks_and_parentheses(self) -> None:
        """Heading with inline code (backticks) and parens: fix must target correct words."""
        content_before = """# Linter suppressions

## Python: `# noqa: E402` (module level import not at top of file)

Text.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("`# noqa: E402`", actual, "inline code (backticks) must be preserved")
            self.assertIn("(Module ", actual, "(module -> (Module at correct position")
            self.assertIn(" of File)", actual, "file must be fixed to File (last word)")
            self.assertNotIn("(module ", actual, "(module should have been fixed")
            self.assertNotIn(" of file)", actual, "file should have been fixed to File")

    def test_scientific_notation_5e_and_hyphen_compound_unchanged(self) -> None:
        """5e and Follow-Up in headings pass lint and are unchanged by --fix."""
        content = """# Doc

## Using 5e in Experiments

Scientific notation 5e is not title-cased.

## How to Do a Follow-Up

Hyphenated compound: each segment capitalized.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertEqual(proc.returncode, 0, f"5e and Follow-Up should pass: {proc.stderr}")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("5e", actual, "5e must be preserved (scientific notation)")
            self.assertIn("Follow-Up", actual, "Follow-Up must stay capitalized (hyphen compound)")

    def test_alphanumeric_identifier_4a_unchanged_by_fix(self) -> None:
        """Alphanumeric identifiers (e.g. 4a) in headings pass lint and are unchanged by --fix."""
        content = """# Doc

## Section 4a and Results

Alphanumeric 4a is not title-cased.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertEqual(proc.returncode, 0, f"4a heading should pass: {proc.stderr}")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("4a", actual, "4a must be preserved (alphanumeric identifier)")

    def test_phase_a_label_unchanged_by_fix(self) -> None:
        """Single letter after 'Phase' is a label; --fix must not lowercase it."""
        content = """# Doc

## Section

Overview.

### Phase A: Fixable Rules and Scripts (One-Time)

Content.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertEqual(proc.returncode, 0, f"Phase A heading should pass lint: {proc.stderr}")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("Phase A:", actual, "Phase A must remain capitalized after --fix")

    def test_fix_identifier_with_underscore_gets_backticks(self) -> None:
        """Identifiers with underscores (e.g. sba_result, my_var) get backticks, not title case."""
        content_before = """# Doc

## sba_result

Identifier should be in backticks.

## Overview of my_var

Variable name in heading.
"""
        content_after = """# Doc

## `sba_result`

Identifier should be in backticks.

## Overview of `my_var`

Variable name in heading.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(
                actual, content_after,
                "identifiers with underscores get backticks",
            )

    def test_heading_with_link_passes_lint_and_fix_preserves_link(self) -> None:
        """Heading with [text](path) passes; link text/path ignored; --fix leaves link unchanged."""
        content = """# Doc

## See [Getting Started](docs/getting-started.md) for More

Link text and path are not title-cased.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertEqual(proc.returncode, 0, f"heading with link should pass: {proc.stderr}")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn(
                "[Getting Started](docs/getting-started.md)", actual, "link preserved"
            )
            self.assertIn("See ", actual)
            self.assertIn(" for More", actual)

    def test_heading_with_link_fix_corrects_only_words_outside_link(self) -> None:
        """--fix corrects only 'see' and 'here' outside link; link text/path unchanged."""
        content_before = """# Doc

## see [Ignore This Link](path/to/file.md) here

Link text and path ignored.
"""
        content_after = """# Doc

## See [Ignore This Link](path/to/file.md) Here

Link text and path ignored.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
            self.assertIn(RULE, combined)
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(
                actual, content_after,
                "only words outside link are fixed; link text and path unchanged",
            )
            self.assertIn(
                "[Ignore This Link](path/to/file.md)", actual, "link preserved exactly"
            )

    def test_fix_link_text_title_case(self) -> None:
        """Link text not in title case is fixed by --fix to AP title case."""
        content_before = """# Doc

## See [getting started](docs/foo.md) for More

Link text must be title case.
"""
        content_after = """# Doc

## See [Getting Started](docs/foo.md) for More

Link text must be title case.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors for link text")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(actual, content_after, "link text should be title-cased")
            self.assertIn("[Getting Started](docs/foo.md)", actual)

    def test_fix_filenames_in_parens_get_backticks_not_title_case(self) -> None:
        """Filenames like (utils.js, allow-custom-anchors.js) get backticks, not Title Case."""
        content_before = """# Suppressions

## ESLint

Rules and options.

### `security/detect-non-literal-regexp` (utils.js, allow-custom-anchors.js)

Text.
"""
        content_after = """# Suppressions

## ESLint

Rules and options.

### `security/detect-non-literal-regexp` (`utils.js`, `allow-custom-anchors.js`)

Text.
"""
        with tempfile.TemporaryDirectory(prefix="fix_heading_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(
                actual, content_after,
                "filenames in parens get backticks, not title case",
            )


class TestHeadingTitleCaseOptions(unittest.TestCase):
    """heading-title-case: config options (lowercaseWordsReplaceDefault, excludePathPatterns)."""

    def test_fix_with_lowercase_words_replace_default(self) -> None:
        content_before = """# T

- [T](#the-and-bar)

## The And Bar

Content.
"""
        with tempfile.TemporaryDirectory(prefix="fix_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = run_markdownlint_with_config(
                {
                    "heading-title-case": {
                        "lowercaseWords": ["and"],
                        "lowercaseWordsReplaceDefault": True,
                    },
                },
                path,
                fix=True,
            )
            self.assertEqual(proc.returncode, 0)
            actual = path.read_text(encoding="utf-8")
            self.assertIn("The and Bar", actual)

    def test_exclude_path_patterns_skips_rule(self) -> None:
        content = """# T

- [A](#all-lowercase-wrong)

## all lowercase wrong

Content.
"""
        tmp = _REPO_ROOT / "tmp"
        tmp.mkdir(exist_ok=True)
        path = tmp / "excluded_titlecase_fix.md"
        rel = "tmp/excluded_titlecase_fix.md"
        path.write_text(content, encoding="utf-8")
        try:
            proc = run_markdownlint_with_config(
                {
                    "default": False,
                    "heading-title-case": {
                        "excludePathPatterns": ["**", "**/excluded_titlecase_fix.md"],
                    },
                },
                rel,
            )
            self.assertEqual(proc.returncode, 0)
        finally:
            path.unlink(missing_ok=True)

    def test_fix_ignore_words_to_listed_spelling(self) -> None:
        """ignoreWords keeps an exact spelling and fixes any other case to that spelling."""
        content_before = (
            "# Using MacOS Daily\n\n"
            "## Using macOS Daily\n\n"
            "Already listed.\n\n"
            "## Pre-MacOS Setup\n\n"
            "Hyphenated segment.\n\n"
            "## See (Macos) Today\n\n"
            "Punctuation stays attached.\n\n"
            "## Using wi-fi Daily\n\n"
            "Hyphenated listed word.\n"
        )
        content_after = (
            "# Using macOS Daily\n\n"
            "## Using macOS Daily\n\n"
            "Already listed.\n\n"
            "## Pre-macOS Setup\n\n"
            "Hyphenated segment.\n\n"
            "## See (macOS) Today\n\n"
            "Punctuation stays attached.\n\n"
            "## Using Wi-Fi Daily\n\n"
            "Hyphenated listed word.\n"
        )
        overrides = {
            "default": False,
            "heading-title-case": {"ignoreWords": ["macOS", "Wi-Fi"]},
        }
        with tempfile.TemporaryDirectory(prefix="fix_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = run_markdownlint_with_config(overrides, path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = run_markdownlint_with_config(overrides, path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, proc_fix.stderr)
            actual = path.read_text(encoding="utf-8")
            self.assertEqual(actual, content_after)

    def test_fix_listed_spellings_with_punctuation(self) -> None:
        """A listed punctuated spelling is kept, and a case mismatch uses it."""
        content_before = (
            "# Using node.js Daily\n\n"
            "Case mismatch.\n\n"
            "## Using Node.js Daily\n\n"
            "Listed file name.\n\n"
            "## Using my_tool Daily\n\n"
            "Listed identifier.\n\n"
            "## Using .net Daily\n\n"
            "Listed punctuation.\n\n"
            "## Using g++ Daily\n\n"
            "Listed punctuation stays.\n"
        )
        content_after = (
            "# Using Node.js Daily\n\n"
            "Case mismatch.\n\n"
            "## Using Node.js Daily\n\n"
            "Listed file name.\n\n"
            "## Using my_tool Daily\n\n"
            "Listed identifier.\n\n"
            "## Using .NET Daily\n\n"
            "Listed punctuation.\n\n"
            "## Using g++ Daily\n\n"
            "Listed punctuation stays.\n"
        )
        overrides = {
            "default": False,
            "heading-title-case": {"ignoreWords": ["Node.js", "my_tool", ".NET", "g++"]},
        }
        with tempfile.TemporaryDirectory(prefix="fix_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc = run_markdownlint_with_config(overrides, path, fix=False)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = run_markdownlint_with_config(overrides, path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, proc_fix.stderr)
            self.assertEqual(path.read_text(encoding="utf-8"), content_after)

    def test_fix_listed_spelling_inside_compound(self) -> None:
        """A listed spelling in a compound or in punctuation is not wrapped."""
        content_before = (
            "# Doc\n\n"
            "## Pre-Node.js Setup\n\n"
            "Compound.\n\n"
            "## Using (.gitignore) Today\n\n"
            "Punctuation.\n\n"
            "## Pre-foo.js Setup\n\n"
            "Unlisted file name.\n"
        )
        content_after = (
            "# Doc\n\n"
            "## Pre-Node.js Setup\n\n"
            "Compound.\n\n"
            "## Using (.gitignore) Today\n\n"
            "Punctuation.\n\n"
            "## `Pre-foo.js` Setup\n\n"
            "Unlisted file name.\n"
        )
        overrides = {
            "default": False,
            "heading-title-case": {"ignoreWords": ["Node.js", ".gitignore"]},
        }
        with tempfile.TemporaryDirectory(prefix="fix_title_case_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc_fix = run_markdownlint_with_config(overrides, path, fix=True)
            self.assertEqual(proc_fix.returncode, 0, proc_fix.stderr)
            self.assertEqual(path.read_text(encoding="utf-8"), content_after)
