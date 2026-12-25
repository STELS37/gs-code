#!/bin/sh
# Pure-GS Unified Direct-to-Main Atomic Land (0 timers, 0 systemd, 0 Python, 0 Node, 0 awk)
# - Direct mode: verifies local edits (--app <name> for fast CAS) & lands straight to origin/main
# - Sync mode (--sync): auto-ingests strictly newer verified stack*-rc & apps (never downgrades main.gs)
# - Concurrency: repo-local flock + 3x retry git pull --rebase --autostash + push
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
REV_ROOT="/tmp/gs-revolution"
LOCK_FILE="$ROOT/.git/gs-land.lock"

DO_SYNC=0
DO_COMMIT=1
DO_PUSH=1
FORCE_COLD_FP=0
TARGET_APP=""
PREV_S1_S5=0
MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sync) DO_SYNC=1; shift ;;
    --no-commit) DO_COMMIT=0; DO_PUSH=0; shift ;;
    --no-push) DO_PUSH=0; shift ;;
    --cold-fp) FORCE_COLD_FP=1; shift ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    -m|--message) MSG="$2"; shift 2 ;;
    *) shift ;;
  esac
done

exec 9>"$LOCK_FILE"
if ! "$ROOT/selfhost-pure-gs/bin/gs_core_util.elf" flock -w 90 9; then
  echo "GS_LAND_LOCK_TIMEOUT=fail" >&2
  exit 1
fi

sha256_file() {
  set -- $("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$1")
  printf '%s\n' "$1"
}

sum_sizes() {
  total=0
  for f in "$@"; do
    sz="$("$ROOT/selfhost-pure-gs/bin/gs_core_util.elf" size "$f")"
    total=$((total + sz))
  done
  printf '%s\n' "$total"
}

copy_if_changed() {
  src="$1"; dst="$2"; mode="$3"
  [ -f "$src" ] || return 0
  "$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf" mkdir -p "${dst%/*}"
  if [ -f "$dst" ]; then
    h1=$(sha256_file "$src")
    h2=$(sha256_file "$dst")
    [ "$h1" = "$h2" ] && return 0
  fi
  "$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf" cp -f "$src" "$dst"
  "$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf" chmod "$mode" "$dst"
}

STACK_TAG=""
if [ "$DO_SYNC" = "1" ]; then
  if [ "$PREV_S1_S5" = "0" ]; then
    PREV_S1_S5=$(sum_sizes \
      selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf \
      selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf \
      selfhost-pure-gs/gen/native-record-projector-linux.elf \
      selfhost-pure-gs/gen/native-record-emitter-linux.elf \
      selfhost-pure-gs/gen/native-record-elf-linker-linux.elf)
  fi
  list_dirs_vr() {
    _ld_max="$1"; shift
    _ld_seen=""
    _ld_n=0
    while [ "$_ld_n" -lt "$_ld_max" ]; do
      _ld_best=""; _ld_bv=-1
      for _ld_d in "$@"; do
        [ -d "$_ld_d" ] || continue
        case "
$_ld_seen
" in *"
$_ld_d
"*) continue ;; esac
        _ld_b="${_ld_d##*/}"; _ld_b="${_ld_b%-rc}"; _ld_b="${_ld_b##*[!0-9]}"
        case "$_ld_b" in ''|*[!0-9]*) _ld_v=0 ;; *) _ld_v=$((_ld_b)) ;; esac
        if [ -z "$_ld_best" ] || [ "$_ld_v" -gt "$_ld_bv" ] || { [ "$_ld_v" -eq "$_ld_bv" ] && [ "$_ld_d" \> "$_ld_best" ]; }; then
          _ld_best="$_ld_d"; _ld_bv="$_ld_v"
        fi
      done
      [ -n "$_ld_best" ] || break
      printf '%s\n' "$_ld_best"
      _ld_seen="$_ld_seen
$_ld_best"
      _ld_n=$((_ld_n + 1))
    done
  }
  STACK_DIR=""
  _li=0
  for d in $(list_dirs_vr 12 "$REV_ROOT"/stack*-rc); do
    _li=$((_li + 1)); [ "$_li" -gt 12 ] && break
    if [ -f "$d/SHA256SUMS" ] && (cd "$d" && "$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" -c --quiet SHA256SUMS >/dev/null 2>&1) && [ -f "$d/gen4/native-source-inventory-builder-linux.elf" ]; then
      cand_sz=$(sum_sizes \
        "$d"/gen4/native-source-inventory-builder-linux.elf \
        "$d"/gen4/native-source-inventory-resolver-linux.elf \
        "$d"/gen4/native-record-projector-linux.elf \
        "$d"/gen4/native-record-emitter-linux.elf \
        "$d"/gen4/native-record-elf-linker-linux.elf)
      if [ "$cand_sz" -le "$PREV_S1_S5" ]; then
        STACK_DIR="$d"
        break
      fi
    fi
  done
  if [ -n "$STACK_DIR" ]; then
    STACK_TAG="${STACK_DIR##*/}"
    [ -f "$STACK_DIR/bin/gs_launcher_p2.elf" ] && copy_if_changed "$STACK_DIR/bin/gs_launcher_p2.elf" selfhost-pure-gs/bin/gs_launcher_p2.elf 755
    for b in \
      native-source-inventory-builder-linux.elf \
      native-source-inventory-resolver-linux.elf \
      native-record-projector-linux.elf \
      native-record-emitter-linux.elf \
      native-record-elf-linker-linux.elf; do
      copy_if_changed "$STACK_DIR/gen4/$b" "selfhost-pure-gs/gen/$b" 755
    done
    [ -f "$STACK_DIR/gen4/native-record-instruction-atlas.s32" ] && copy_if_changed "$STACK_DIR/gen4/native-record-instruction-atlas.s32" selfhost-pure-gs/gen/native-record-instruction-atlas.s32 644
    for s in source-inventory-builder.gs source-inventory-resolver.gs record-projector.gs record-emitter.gs record-elf-linker.gs; do
      for sd in "$STACK_DIR/repo/src/selfhost" "$STACK_DIR/src"; do
        if [ -f "$sd/$s" ]; then
          copy_if_changed "$sd/$s" "selfhost-pure-gs/src/$s" 644
          break
        fi
      done
    done
    echo "SYNC_STACK=$STACK_TAG"
  fi

  sync_app() {
    name="$1"; dpat="$2"; fpat="$3"
    dst="apps/pure-gs/$name/main.gs"
    _li=0
    for d in $(list_dirs_vr 12 "$REV_ROOT"/$dpat); do
      _li=$((_li + 1)); [ "$_li" -gt 12 ] && break
      f=''; _fn=-1
      for _cf in "$d"/$fpat "$d"/*/$fpat; do
        [ -f "$_cf" ] || continue
        _cb="${_cf##*/}"; _cb="${_cb%.*}"; _cb="${_cb##*[!0-9]}"
        case "$_cb" in ''|*[!0-9]*) _cv=0 ;; *) _cv=$((_cb)) ;; esac
        if [ -z "$f" ] || [ "$_cv" -gt "$_fn" ] || { [ "$_cv" -eq "$_fn" ] && [ "$_cf" \> "$f" ]; }; then
          f="$_cf"; _fn="$_cv"
        fi
      done
      [ -n "$f" ] || continue
      if [ -f "$d/SHA256SUMS" ] && ! (cd "$d" && "$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" -c --quiet SHA256SUMS >/dev/null 2>&1); then
        continue
      fi
      # Never downgrade a newer Direct-to-Main apps/pure-gs/<app>/main.gs
      if [ -f "$dst" ] && [ ! "$f" -nt "$dst" ]; then
        echo "KEEP_NEWER_MAIN $name"
        return 0
      fi
      copy_if_changed "$f" "$dst" 644
      echo "SYNC_APP $name <- ${f##*/}"
      return 0
    done
  }
  sync_app greenchat "gc-release-pack-v*" "greenchat_unified_core_v*.gs"
  sync_app office-managers-os "om-gs-migration-v*" "om_gs_governance_v*.gs"
  sync_app myvpn "myvpn-gs-migration-v*" "mvpn_unified_migration_v*.gs"
  sync_app slteshka "slteshka-gs-migration-v*" "slteshka_security_engine_v*.gs"
  sync_app ledger "ledger-v*" "ledger_gs_verifier_v*.gs"
  sync_app tender "tender-gs-engine-v*" "tender_validation_engine_v*.gs"
fi

VERIFY_ARGS=""
[ -n "$TARGET_APP" ] && VERIFY_ARGS="$VERIFY_ARGS --app $TARGET_APP"
[ "$PREV_S1_S5" -gt 0 ] && VERIFY_ARGS="$VERIFY_ARGS --prev-s1-s5 $PREV_S1_S5"
[ "$FORCE_COLD_FP" = "1" ] && VERIFY_ARGS="$VERIFY_ARGS --cold-fp"

CLOCK_MS_ELF="$ROOT/selfhost-pure-gs/bin/gs_clock_ms.elf"
now_ms() {
  if [ -x "$CLOCK_MS_ELF" ]; then
    "$CLOCK_MS_ELF"
  else
    date +%s%3N
  fi
}

t0=$(now_ms)
# shellcheck disable=SC2086
sh "$ROOT/scripts/verify-pure-gs-revolution.sh" $VERIFY_ARGS
t1=$(now_ms)
echo "VERIFY_WALL_MS=$((t1-t0))"

if [ "$DO_COMMIT" = "1" ]; then
  git add -A AGENTS.md selfhost-pure-gs apps/pure-gs scripts/verify-pure-gs-revolution.sh scripts/gs-land.sh scripts/gs-run.sh scripts/gs-self-test.sh scripts/gs-doctor.sh .githooks .github/workflows/pure-gs-revolution.yml
  if git diff --cached --quiet; then
    echo "GS_LAND=NO_CHANGES"
    exit 0
  fi
  if [ -z "$MSG" ]; then
    S1_S5=$(sum_sizes \
      selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf \
      selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf \
      selfhost-pure-gs/gen/native-record-projector-linux.elf \
      selfhost-pure-gs/gen/native-record-emitter-linux.elf \
      selfhost-pure-gs/gen/native-record-elf-linker-linux.elf)
    MSG="feat(pure-gs): direct-to-main land ${STACK_TAG:-local} (S1-S5=${S1_S5}B, gate=PASS)"
  fi
  GS_LAND_ACTIVE=1 git commit -m "$MSG"
  COMMIT_SHA=$(git rev-parse --short HEAD)
  echo "GS_LAND_COMMIT=$COMMIT_SHA"
  if [ "$DO_PUSH" = "1" ]; then
    attempt=1
    while [ "$attempt" -le 3 ]; do
      git pull --rebase --autostash origin main >/dev/null 2>&1 || true
      if git push origin main; then
        echo "GS_LAND_PUSH=origin/main_OK"
        break
      fi
      attempt=$((attempt + 1))
      sleep 1
    done
    [ "$attempt" -le 3 ] || { echo "GS_LAND_PUSH=FAIL" >&2; exit 1; }
  fi
fi
