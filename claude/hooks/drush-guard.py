#!/usr/bin/env python3
"""PreToolUse guard for Bash: ask before drush and ddev commands that change the database or config.

Permission globs like Bash(*drush* si*) also matched read-only commands
(an SQL alias "si", a folder "deployment-tool/", updatedb:status). This hook
reads the actual subcommand of every drush call in the command line instead.
It only acts in projects with a dops profile (.claude/dops/project.md).
"""
import json
import os
import re
import shlex
import sys
from pathlib import Path

RISKY = {
    "cim", "config:import", "config-import", "cset", "config:set", "config-set",
    "cdel", "config:delete", "config-delete", "cedit", "config:edit", "config-edit",
    "updb", "updatedb", "deploy", "deploy:hook", "deploy:mark-complete",
    "sql:drop", "sql-drop", "sql:cli", "sql-cli", "sqlc", "sql:sync", "sql-sync",
    "si", "sin", "site:install", "site-install",
    "pmu", "pm:uninstall", "pm-uninstall", "en", "in", "pm:enable", "pm-enable", "pm:install",
    "entity:delete", "edel", "entity:save", "esav",
}
SQL_QUERY = {"sqlq", "sql:query", "sql-query"}
SQL_WRITE = re.compile(
    r"^\s*(update|delete|insert|replace|drop|truncate|alter|create|rename|grant|revoke)\b", re.I)
VALUE_OPTIONS = {"-l", "--uri", "-r", "--root", "--config", "--alias-path", "--include", "-D", "--define"}
WRAPPERS = {"sudo", "time", "command", "exec", "nice", "env"}
DDEV_RISKY = (("import-db",), ("delete",), ("snapshot", "restore"))
SEPARATORS = {";", "&&", "||", "|", "&", "(", ")", "|&", ";;"}


def segments(command):
    """Simple commands of a shell line, as token lists (operators split, quotes removed)."""
    for line in command.splitlines():
        try:
            lex = shlex.shlex(line, posix=True, punctuation_chars=True)
            lex.whitespace_split = True
            tokens = list(lex)
        except ValueError:
            tokens = line.split()
        current = []
        for tok in tokens:
            if tok in SEPARATORS:
                if current:
                    yield current
                current = []
            else:
                current.append(tok)
        if current:
            yield current


def is_drush(token):
    name = token.rsplit("/", 1)[-1]
    return name in ("drush", "drush.php")


def drush_args(tokens):
    """Arguments after drush in a simple command, or None when the command is not drush."""
    while tokens and (re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", tokens[0]) or tokens[0] in WRAPPERS):
        tokens = tokens[1:]
    if not tokens:
        return None
    if is_drush(tokens[0]):
        return tokens[1:]
    if tokens[0] == "php" and len(tokens) > 1 and is_drush(tokens[1]):
        return tokens[2:]
    if tokens[0] == "ddev" and len(tokens) > 1:
        if tokens[1] == "drush":
            return tokens[2:]
        if tokens[1] == "exec":
            rest = [t for t in tokens[2:] if not t.startswith("-")]
            for i, tok in enumerate(rest):
                if is_drush(tok):
                    return rest[i + 1:]
    return None


def subcommand(args):
    i = 0
    while i < len(args):
        tok = args[i]
        if tok.startswith("@"):
            i += 1
        elif tok.startswith("-"):
            i += 2 if tok in VALUE_OPTIONS else 1
        else:
            return tok, args[i + 1:]
    return None, []


def risk(command):
    """Why the command needs a confirmation, or None."""
    for tokens in segments(command):
        if tokens and tokens[0] == "ddev":
            for words in DDEV_RISKY:
                if tuple(tokens[1:1 + len(words)]) == words:
                    return f"ddev {' '.join(words)} changes the local database or project"
        args = drush_args(tokens)
        if args is None:
            continue
        name, rest = subcommand(args)
        if name in RISKY:
            return f"drush {name} changes the database, config or modules"
        if name in SQL_QUERY:
            if any(t.startswith("--file") for t in rest) or any(SQL_WRITE.match(t) for t in rest):
                return f"drush {name} with a writing SQL statement or a file"
    return None


def main():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return
    if data.get("tool_name") != "Bash":
        return
    project = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or "."
    if not Path(project, ".claude", "dops", "project.md").is_file():
        return
    reason = risk((data.get("tool_input") or {}).get("command") or "")
    if reason:
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "ask",
            "permissionDecisionReason": f"dops: {reason}",
        }}))


if __name__ == "__main__":
    main()
