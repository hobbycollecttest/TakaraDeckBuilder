#!/usr/bin/env bash
# Vercel runs this before each build. Exit 0 skips the build, exit 1 builds.
#
# Claude's own test branches (claude/...) are not built, because each preview build
# costs build minutes and Jeff never opens most of them. A Claude branch is still
# built when Jeff needs to check it:
#   - the branch name starts with claude/preview-, or
#   - the commit message contains [preview]
# Every other branch, including main, builds as before.
branch="${VERCEL_GIT_COMMIT_REF:-}"
message="${VERCEL_GIT_COMMIT_MESSAGE:-}"

case "$branch" in
  claude/preview-*) echo "Building: preview branch"; exit 1 ;;
  claude/*)
    case "$message" in
      *"[preview]"*) echo "Building: commit asks for a preview"; exit 1 ;;
      *) echo "Skipping: Claude test branch without [preview]"; exit 0 ;;
    esac ;;
  *) echo "Building"; exit 1 ;;
esac
