#!/bin/sh
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
# Pure-POSIX dispatcher for zero-libc delta-sync replication of gs_symstore_cas stores
# across nodes (de2/de3/ru1/ru2) by SHA-256 without git branches or worktrees.
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
CAS_ELF="$TOOL_DIR/gs_symstore_cas.elf"

[ -x "$CAS_ELF" ] || { echo "GS_ERR|E_MISSING_ELF|$CAS_ELF|run_build_sh" >&2; exit 1; }

sub="${1:-help}"
if [ $# -gt 0 ]; then shift; fi

case "$sub" in
  objects|export|import|snapshot|gc|index)
    exec "$CAS_ELF" "$sub" "$@"
    ;;
  sync-local)
    [ $# -ge 2 ] || { echo "Usage: gs-symstore-repl.sh sync-local <src_store> <dst_store> [--json]" >&2; exit 2; }
    SRC="$1"; DST="$2"; shift 2
    JSON_FLAG=""
    for a in "$@"; do [ "$a" = "--json" ] && JSON_FLAG="--json"; done
    TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-symstore-sync.XXXXXX")"
    trap 'rm -rf "$TMPD"' EXIT HUP INT TERM
    env -i PATH="" "$CAS_ELF" objects "$DST" > "$TMPD/have.txt"
    EXP_OUT="$(env -i PATH="" "$CAS_ELF" export "$SRC" "$TMPD/delta.gssr" --have-file "$TMPD/have.txt" $JSON_FLAG)"
    IMP_OUT="$(env -i PATH="" "$CAS_ELF" import "$DST" "$TMPD/delta.gssr" $JSON_FLAG)"
    printf '%s\n%s\n' "$EXP_OUT" "$IMP_OUT"
    ;;
  sync-ssh)
    [ $# -ge 3 ] || { echo "Usage: gs-symstore-repl.sh sync-ssh <src_store> <remote_host> <remote_store> [remote_cas_elf]" >&2; exit 2; }
    SRC="$1"; RHOST="$2"; RSTORE="$3"
    RCAS="${4:-$_GS_REPO_ROOT/tools/gs-symbol-store/gs_symstore_cas.elf}"
    TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-symstore-ssh.XXXXXX")"
    trap 'rm -rf "$TMPD"' EXIT HUP INT TERM
    ssh -o BatchMode=yes "$RHOST" "env -i PATH='' '$RCAS' objects '$RSTORE'" > "$TMPD/have.txt"
    env -i PATH="" "$CAS_ELF" export "$SRC" "$TMPD/delta.gssr" --have-file "$TMPD/have.txt" --json
    RBUNDLE="/tmp/gs-symstore-in.$.gssr"
    scp -q "$TMPD/delta.gssr" "$RHOST:$RBUNDLE"
    ssh -o BatchMode=yes "$RHOST" "env -i PATH='' '$RCAS' import '$RSTORE' '$RBUNDLE' --json; rc=\$?; rm -f '$RBUNDLE'; exit \$rc"
    ;;
  help|--help|-h)
    cat << 'EOF'
Usage: gs-symstore-repl.sh <command> [args...]
  sync-local <src_store> <dst_store> [--json]
  sync-ssh   <src_store> <remote_host> <remote_store> [remote_cas_elf]
  objects|export|import|snapshot|gc|index ...
EOF
    ;;
  *)
    echo "GS_ERR|E_UNKNOWN_CMD|$sub|use_sync-local_sync-ssh_export_import" >&2
    exit 2
    ;;
esac
