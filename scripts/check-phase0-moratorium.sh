#!/bin/sh
set -eu

# Phase 0 moratorium checker (pure POSIX sh).
# Rejects newly added paths matching:
#   - *-hdr-pure-gs (anywhere in path)
#   - gs_coreutils_elim_w*.gs (basename)
#   - cores-bundle-* (anywhere in path)
#   - SCORECARD_*.md (basename)
#   - *.elf (except bootstrap/gs-seed.x86_64.elf)
#
# Usage:
#   sh scripts/check-phase0-moratorium.sh --self-test
#   sh scripts/check-phase0-moratorium.sh --check-list < paths.txt
#   sh scripts/check-phase0-moratorium.sh [--base <git-ref>]

is_forbidden() {
  p="$1"
  base="$(basename "$p")"
  case "$p" in
    *-hdr-pure-gs|*-hdr-pure-gs/*|*/*-hdr-pure-gs/*) return 0 ;;
    *cores-bundle-*) return 0 ;;
  esac
  case "$base" in
    gs_coreutils_elim_w*.gs) return 0 ;;
    SCORECARD_*.md) return 0 ;;
    *.elf)
      if [ "$p" = "bootstrap/gs-seed.x86_64.elf" ]; then
        return 1
      fi
      return 0
      ;;
  esac
  return 1
}

check_stream() {
  bad=0
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    if is_forbidden "$path"; then
      printf 'MORATORIUM_BLOCK: %s\n' "$path" >&2
      bad=$((bad + 1))
    fi
  done
  if [ "$bad" -gt 0 ]; then
    printf 'PHASE0_MORATORIUM_FAIL count=%d\n' "$bad" >&2
    return 1
  fi
  printf 'PHASE0_MORATORIUM_OK\n'
  return 0
}

run_self_test() {
  pass=0
  fail=0
  expect_block() {
    if is_forbidden "$1"; then
      pass=$((pass + 1))
    else
      printf 'SELFTEST_FAIL expected block: %s\n' "$1" >&2
      fail=$((fail + 1))
    fi
  }
  expect_allow() {
    if is_forbidden "$1"; then
      printf 'SELFTEST_FAIL expected allow: %s\n' "$1" >&2
      fail=$((fail + 1))
    else
      pass=$((pass + 1))
    fi
  }
  expect_block "integration/foo-hdr-pure-gs/bar.gs"
  expect_block "selfhost-pure-gs/gs_coreutils_elim_w99.gs"
  expect_block "integration/cores-bundle-123/a.gs"
  expect_block "docs/SCORECARD_W999.md"
  expect_block "selfhost-pure-gs/bin/derived_tool.elf"
  expect_block "tools/gs-symbol-store/gs_symstore_dag.elf"
  expect_allow "bootstrap/gs-seed.x86_64.elf"
  expect_allow "bootstrap/gs-seed.x86_64.elf.sha256"
  expect_allow ".gitignore"
  expect_allow "scripts/check-phase0-moratorium.sh"
  expect_allow "std/io.gs"
  printf 'PHASE0_MORATORIUM_SELFTEST pass=%d fail=%d\n' "$pass" "$fail"
  [ "$fail" -eq 0 ]
}

case "${1:-}" in
  --self-test)
    run_self_test
    ;;
  --check-list)
    check_stream
    ;;
  --base)
    base_ref="${2:-HEAD}"
    git diff --name-only --diff-filter=A "$base_ref" HEAD | check_stream
    ;;
  "")
    git diff --cached --name-only --diff-filter=A | check_stream
    ;;
  *)
    printf 'Usage: %s [--self-test | --check-list | --base <ref>]\n' "$0" >&2
    exit 2
    ;;
esac
