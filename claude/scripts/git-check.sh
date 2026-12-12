#!/bin/sh
# Read-only git checks that hold when releases are squashed or cherry-picked
# (other hashes than on the dev branch) and work on git older than 2.38.
#   git-check.sh in-prod <prod_ref> <commit>...  is each commit's change already in prod?
#   git-check.sh merges <prod_ref> <branch>...   would each branch merge into prod cleanly?
usage() {
  echo 'usage: git-check.sh in-prod|merges <prod_ref> <commit|branch>...' >&2
  exit 2
}
[ $# -ge 3 ] || usage
cmd=$1
prod=$2
shift 2
git rev-parse -q --verify "$prod^{commit}" >/dev/null || {
  echo "unknown ref: $prod" >&2
  exit 2
}

case $cmd in
  in-prod)
    tmp=$(mktemp)
    trap 'rm -f "$tmp"' EXIT
    GIT_INDEX_FILE=$tmp git read-tree "$prod"
    for c in "$@"; do
      if ! git rev-parse -q --verify "$c^{commit}" >/dev/null; then
        echo "$c unknown"
      elif git diff --quiet "$c^" "$c" 2>/dev/null; then
        echo "$c empty"
      elif git diff --binary "$c^" "$c" | GIT_INDEX_FILE=$tmp git apply --cached --check -R 2>/dev/null; then
        echo "$c in-prod"
      elif git diff --binary "$c^" "$c" | GIT_INDEX_FILE=$tmp git apply --cached --check 2>/dev/null; then
        echo "$c not-in-prod"
      else
        echo "$c changed-since (neither applied nor absent: compare with git show $prod:<path>)"
      fi
    done
    ;;
  merges)
    for b in "$@"; do
      if ! base=$(git merge-base "$prod" "$b" 2>/dev/null); then
        echo "$b unknown or unrelated"
        continue
      fi
      files=$(git merge-tree "$base" "$prod" "$b" | awk '
        /^[a-z]/ { path = "" }
        /^  (base|our|their) / { p = $0; sub(/^  [a-z]+ +[0-7]+ [0-9a-f]+ /, "", p); path = p }
        /^\+<<<<<<< / { if (path != "" && !(path in seen)) { seen[path] = 1; printf "%s%s", sep, path; sep = ", " } }
      ')
      if [ -z "$files" ]; then
        echo "$b clean"
      else
        echo "$b conflicts: $files"
      fi
    done
    ;;
  *) usage ;;
esac
