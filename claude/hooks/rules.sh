#!/bin/sh
# The plugin's working rules for every session of a project with a dops
# profile. A hook instead of an @import in CLAUDE.local.md: the toolkit lives
# outside the project, and Claude Code asks before importing files from there.
# Claude Code keeps up to about 10 000 characters of hook output in context;
# test/plugin checks that rules.md stays well below that.
[ -f "${CLAUDE_PROJECT_DIR:-.}/.claude/dops/project.md" ] || exit 0
rules="$(dirname "$0")/../rules.md"
[ -f "$rules" ] || exit 0
cat "$rules"
exit 0
