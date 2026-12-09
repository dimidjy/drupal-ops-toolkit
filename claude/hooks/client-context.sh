#!/bin/sh
profile="${CLAUDE_PROJECT_DIR:-.}/.claude/dops/project.md"
[ -f "$profile" ] || exit 0
dir=$(sed -n 's/^client_dir:[[:space:]]*//p' "$profile" | head -n 1)
[ -n "$dir" ] || exit 0
case "$dir" in
  "~"*) dir="$HOME${dir#\~}" ;;
esac
[ -d "$dir" ] || exit 0
printf 'dops: client workspace %s (conventions, people, glossary below; decisions.md and tasks/ on demand)\n' "$dir"
for name in conventions people glossary; do
  file="$dir/$name.md"
  [ -s "$file" ] || continue
  printf '\n<dops-client-file path="%s">\n' "$file"
  cat "$file"
  printf '\n</dops-client-file>\n'
done
exit 0
