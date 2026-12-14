#!/usr/bin/env python3
"""
Functional test for no-heading-like-lines fixInfo: generate a file with heading-like
lines (e.g. **Summary:**, 1. **Introduction**), assert markdownlint reports errors,
run --fix, then assert file content. Default fix converts to ATX heading; strip path
tested with convertToHeading: false.
"""

from __future__ import annotations

import subprocess  # nosec B404
import tempfile
import unittest
from pathlib import Path

import verify_markdownlint_fixtures as v
from markdownlint_config_helper import run_markdownlint_with_config

_REPO_ROOT = Path(__file__).resolve().parents[1]
RULE = "no-heading-like-lines"


def _run_markdownlint(
    path: Path,
    fix: bool = False,
    config_overrides: dict | None = None,
) -> subprocess.CompletedProcess:
    if config_overrides:
        return run_markdownlint_with_config(config_overrides, path, fix=fix)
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


class TestFixNoHeadingLikeLines(unittest.TestCase):
    """Test that no-heading-like-lines fixInfo is applied by markdownlint --fix."""

    def test_fix_strip_emphasis_and_file_updated(self) -> None:
        # With convertToHeading: false, fix strips emphasis and trailing colons.
        # Minimal TOC under first h1; content under ## so no-h1-content and no-empty-heading pass.
        content_before = """# Test

- [Section](#section)

## Section

**Summary:**
Content here.

1. **Introduction**
More content.
"""
        content_after = """# Test

- [Section](#section)

## Section

Summary
Content here.

Introduction
More content.
"""
        strip_config = {"default": False, "no-heading-like-lines": {"convertToHeading": False}}
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")

            proc = _run_markdownlint(path, fix=False, config_overrides=strip_config)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
            self.assertIn(RULE, combined, f"expected {RULE} in output")

            proc_fix = _run_markdownlint(path, fix=True, config_overrides=strip_config)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")

            actual = path.read_text(encoding="utf-8")
            self.assertEqual(
                actual, content_after,
                "file content after --fix (convertToHeading false) should match expected",
            )

    def test_fix_convert_to_heading_option(self) -> None:
        """With convertToHeading: true, fix runs and heading-like line is fixed."""
        content_before = """# Doc

## Section

**Summary:**
Content.
"""
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            overrides = {
                "default": False,
                "no-heading-like-lines": {
                    "convertToHeading": True,
                    "defaultHeadingLevel": 2,
                },
            }
            proc = _run_markdownlint(path, fix=False, config_overrides=overrides)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            # Fix either strips to "Summary:" or converts to "## Summary:"; both remove **
            self.assertIn("Summary", actual)
            self.assertNotIn("**Summary**", actual)

    def test_fix_strips_trailing_colon_from_line(self) -> None:
        """fixInfo strips trailing colons; fixed line does not end with colon (strip path)."""
        content_before = """# Doc

## Section

**Summary:**
Content.
"""
        strip_config = {"default": False, "no-heading-like-lines": {"convertToHeading": False}}
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=strip_config)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("Summary\n", actual, "fixed line is Summary with no trailing colon")
            self.assertNotRegex(
                actual, r"Summary:\s*\nContent",
                "fixed line must not end with colon",
            )

    def test_fixed_heading_level_option(self) -> None:
        """With fixedHeadingLevel: 3, suggested heading uses H3."""
        content_before = """# Doc

- [S](#section)

## Section

**Summary:**
Content.
"""
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            overrides = {
                "default": False,
                "no-heading-like-lines": {
                    "convertToHeading": True,
                    "fixedHeadingLevel": 3,
                },
            }
            proc = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc.returncode, 0, f"--fix should succeed: {proc.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("### Summary", actual)

    def test_fix_convert_to_heading_preserves_backticks(self) -> None:
        """With convertToHeading: true, text inside backticks in heading-like line is preserved."""
        content_before = """# Doc

## Section

**Use `# noqa: E402` here:**
Content.
"""
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            overrides = {
                "default": False,
                "no-heading-like-lines": {
                    "convertToHeading": True,
                    "defaultHeadingLevel": 2,
                },
            }
            proc = _run_markdownlint(path, fix=False, config_overrides=overrides)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn(
                "`# noqa: E402`", actual,
                "inline code in heading-like line preserved when converted to heading",
            )

    def test_fix_short_title_case_colon_converts_to_heading(self) -> None:
        """Short title-case line ending in colon with prose is fixed to ATX heading (default)."""
        content_before = """# Doc

## Section

View Activity History:
You can see past events in the dashboard.
"""
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            overrides = {
                "default": False,
                "no-heading-like-lines": {"convertToHeading": True},
            }
            proc = _run_markdownlint(path, fix=False, config_overrides=overrides)
            self.assertNotEqual(proc.returncode, 0, "expected lint errors before fix")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn("### View Activity History", actual)
            self.assertIn("You can see past events", actual)
            self.assertNotIn("View Activity History:\n", actual)

    def test_exclude_path_patterns_skips_rule(self) -> None:
        """With excludePathPatterns matching file, no error and fix not needed."""
        content = """# Doc

- [S](#section)

## Section

**Summary:**
Content.
"""
        tmp = _REPO_ROOT / "tmp"
        tmp.mkdir(exist_ok=True)
        path = tmp / "excluded_heading_like.md"
        rel = "tmp/excluded_heading_like.md"
        path.write_text(content, encoding="utf-8")
        try:
            overrides = {
                "default": False,
                "no-heading-like-lines": {
                    "excludePathPatterns": ["**", "**/excluded_heading_like.md"],
                },
            }
            proc = run_markdownlint_with_config(overrides, rel, fix=False)
            self.assertEqual(proc.returncode, 0)
        finally:
            path.unlink(missing_ok=True)

    def test_fix_leaves_fenced_text_byte_identical(self) -> None:
        """--fix rewrites a heading-like line outside a fence and leaves fence bytes unchanged."""
        backtick = (
            "```yaml\n"
            "agents:\n"
            "  Implementer:\n"
            "    purpose: x\n"
            "**Bold:**\n"
            "```\n"
        )
        tilde = (
            "~~~text\n"
            "**Summary:**\n"
            "View Activity History:\n"
            "~~~\n"
        )
        longer = (
            "````markdown\n"
            "```yaml\n"
            "**Nested:**\n"
            "  Implementer:\n"
            "```\n"
            "````\n"
        )
        content_before = (
            "# Doc\n\n"
            "## Section\n\n"
            "**Summary:**\n"
            "Content.\n\n"
            + backtick + "\n"
            + tilde + "\n"
            + longer
        )
        overrides = {
            "default": False,
            "no-heading-like-lines": {"convertToHeading": True},
        }
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content_before, encoding="utf-8")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            actual = path.read_text(encoding="utf-8")
            self.assertIn(backtick, actual)
            self.assertIn(tilde, actual)
            self.assertIn(longer, actual)
            self.assertIn("### Summary\n", actual)
            self.assertNotIn("**Summary:**\nContent.", actual)

    def test_fix_does_not_close_fence_on_info_string(self) -> None:
        """An info string does not close a fence, so --fix leaves the block unchanged."""
        content = (
            "# False Close Probe\n\n"
            "## Info String On Inner Marker\n\n"
            "```text\n"
            "**Bold line**\n"
            "```text\n"
            "Title Case Words:\n\n"
            "This sentence follows the colon.\n"
            "```\n"
        )
        overrides = {
            "default": False,
            "no-heading-like-lines": {"convertToHeading": True},
        }
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            self.assertEqual(path.read_text(encoding="utf-8"), content)

    def test_fix_does_not_rewrite_file_that_is_only_fenced_code(self) -> None:
        """A file whose only heading-like lines are inside fences is unchanged by --fix."""
        content = (
            "# Doc\n\n"
            "## Section\n\n"
            "```yaml\n"
            "agents:\n"
            "  Implementer:\n"
            "    purpose: x\n"
            "**Bold:**\n"
            "```\n"
        )
        overrides = {
            "default": False,
            "no-heading-like-lines": {"convertToHeading": True},
        }
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc = _run_markdownlint(path, fix=False, config_overrides=overrides)
            detail = f"fenced lines should not be reported: {proc.stdout}"
            self.assertEqual(proc.returncode, 0, detail)
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            self.assertEqual(path.read_text(encoding="utf-8"), content)

    def _fix_and_read(self, content: str) -> str:
        overrides = {
            "default": False,
            "no-heading-like-lines": {"convertToHeading": True},
        }
        with tempfile.TemporaryDirectory(prefix="fix_no_heading_like_") as tmp:
            path = Path(tmp) / "test.md"
            path.write_text(content, encoding="utf-8")
            proc_fix = _run_markdownlint(path, fix=True, config_overrides=overrides)
            self.assertEqual(proc_fix.returncode, 0, f"--fix should succeed: {proc_fix.stderr}")
            return path.read_text(encoding="utf-8")

    def test_fix_keeps_quoted_marker_inside_outer_fence(self) -> None:
        """A quoted fence marker inside a top-level fence is content, so --fix leaves that block."""
        fence = (
            "```markdown\n"
            "> ```text\n"
            "> **Bold line**\n"
            "> ```\n"
            "**Not A Heading:**\n"
            "Prose inside outer fence.\n"
            "```\n"
        )
        content = (
            "# Doc\n\n"
            "## Example\n\n"
            + fence
            + "\n**Real Heading:**\nOutside prose.\n"
        )
        actual = self._fix_and_read(content)
        self.assertIn(fence, actual)
        self.assertNotIn("**Real Heading:**", actual)

    def test_fix_ends_blockquote_fence_at_blank_line(self) -> None:
        """A blank line ends an unclosed blockquote fence."""
        fence = "> ```text\n> unclosed snippet\n"
        content = "# Doc\n\n" + fence + "\n## Next Section\n\n**Bold Heading:**\nOutside.\n"
        actual = self._fix_and_read(content)
        self.assertIn(fence, actual)
        self.assertIn("## Next Section\n", actual)
        self.assertNotIn("**Bold Heading:**", actual)

    def test_fix_does_not_close_depth_two_fence_on_shallower_marker(self) -> None:
        """A depth-1 or depth-0 marker does not expose the interior of a depth-2 fence to --fix."""
        depth_one = (
            "# Doc\n\n"
            "> > ```text\n"
            "> > **Bold:**\n"
            "> ```\n"
            "> > **Still Inside:**\n"
            "After.\n"
        )
        depth_zero = (
            "# Doc\n\n"
            "> > ```text\n"
            "> > **Bold:**\n"
            "```\n"
            "> > **Still Inside:**\n"
            "```\n"
            "**Outside:**\n"
            "Prose.\n"
        )
        spaced = (
            "# Doc\n\n"
            ">  > ```text\n"
            ">  > **Bold:**\n"
            ">  > ```\n"
            "**Outside:**\n"
            "Prose.\n"
        )
        self.assertEqual(self._fix_and_read(depth_one), depth_one)
        actual_zero = self._fix_and_read(depth_zero)
        self.assertIn("> > **Still Inside:**\n", actual_zero)
        self.assertNotIn("**Outside:**", actual_zero)
        actual_spaced = self._fix_and_read(spaced)
        self.assertIn(">  > **Bold:**\n", actual_spaced)
        self.assertNotIn("**Outside:**", actual_spaced)

    def test_fix_does_not_treat_inline_backtick_span_as_fence(self) -> None:
        """An opening run of backticks with a later backtick is inline code, not a fence."""
        inline = "```code``` is an inline code span.\n"
        content = "# Doc\n\n## Intro\n\n" + inline + "\n**Bold Heading:**\nProse.\n"
        actual = self._fix_and_read(content)
        self.assertIn(inline, actual)
        self.assertNotIn("**Bold Heading:**", actual)

    def test_fix_skips_tilde_fence_with_backtick_in_info(self) -> None:
        """A tilde fence may carry a backtick in its info string and still hides its interior."""
        fence = "~~~ `code`\n**Bold:**\n~~~\n"
        content = "# Doc\n\n" + fence + "\n**Outside:**\nProse.\n"
        actual = self._fix_and_read(content)
        self.assertIn(fence, actual)
        self.assertNotIn("**Outside:**", actual)
