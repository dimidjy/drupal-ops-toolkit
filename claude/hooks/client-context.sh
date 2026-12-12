#!/bin/sh
# Claude Code keeps a SessionStart hook's output in the context only up to
# about 10 000 characters; more is cut to a 2 KB preview. The budget counts
# bytes, which leaves a margin for Cyrillic and other non-ASCII text. Files
# are added in priority order while they fit; the rest are named with their
# path so the session reads them when it needs them.
budget=${DOPS_CONTEXT_BUDGET:-9400}
reserve=400
profile="${CLAUDE_PROJECT_DIR:-.}/.claude/dops/project.md"
[ -f "$profile" ] || exit 0
dir=$(sed -n 's/^client_dir:[[:space:]]*//p' "$profile" | head -n 1)
[ -n "$dir" ] || exit 0
case "$dir" in
  "~"*) dir="$HOME${dir#\~}" ;;
esac
[ -d "$dir" ] || exit 0

printf 'dops: client workspace %s (conventions, people, glossary below; decisions.md and tasks/ on demand)\n' "$dir"
used=$((150 + ${#dir}))
skipped=""
for name in conventions people glossary; do
  file="$dir/$name.md"
  [ -s "$file" ] || continue
  size=$(wc -c <"$file")
  if [ $((used + size + ${#file} + 50)) -le $((budget - reserve)) ]; then
    printf '\n<dops-client-file path="%s">\n' "$file"
    cat "$file"
    printf '\n</dops-client-file>\n'
    used=$((used + size + ${#file} + 50))
  else
    skipped="$skipped $file ($((size / 1024 + 1)) KB),"
  fi
done
if [ -n "$skipped" ]; then
  printf '\ndops: not loaded at start-up, too big for the session-start limit:%s. Read the file before work it covers (conventions: code, commits, branches, deploy; people: names, roles, who to ask; glossary: client terms). Keep these files short.\n' "${skipped%,}"
fi
exit 0
