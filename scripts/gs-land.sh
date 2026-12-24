#!/bin/sh
# Pure-GS Unified Direct-to-Main Atomic Land (zero timers, zero systemd, zero Python, zero Node)
# - Direct mode: verifies local edits (--app <name> for fast CAS) & lands straight to origin/main
# - Sync mode (--sync): auto-ingests newest verified stack*-rc (+ selfhost sources) & 6 apps into main.gs
# - Concurrency: repo-local flock + auto git pull --rebase --autostash before push
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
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
if ! flock -w 90 9; then
  echo "GS_LAND_LOCK_TIMEOUT=fail" >&2
  exit 1
fi

copy_if_changed() {
  src="$1"; dst="$2"; mode="$3"
  [ -f "$src" ] || return 0
  mkdir -p "$(dirname "$dst")"
  if [ -f "$dst" ]; then
    h1=$(sha256sum "$src" | awk '{print $1}')
    h2=$(sha256sum "$dst" | awk '{print $1}')
    [ "$h1" = "$h2" ] && return 0
  fi
  cp -f "$src" "$dst"
  chmod "$mode" "$dst"
}

STACK_TAG=""
if [ "$DO_SYNC" = "1" ]; then
  if [ "$PREV_S1_S5" = "0" ]; then
    PREV_S1_S5=$(stat -c%s \
      selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf \
      selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf \
      selfhost-pure-gs/gen/native-record-projector-linux.elf \
      selfhost-pure-gs/gen/native-record-emitter-linux.elf \
      selfhost-pure-gs/gen/native-record-elf-linker-linux.elf | awk '{s+=$1} END{print s}')
  fi
  # Discover newest verified, quiescent stack*-rc with full gen4 ELF set
  is_stack_ready() {
    d="$1"
    [ -f "$d/SHA256SUMS" ] || return 1
    [ -f "$d/bin/gs_launcher_p2.elf" ] || return 1
    grep -q "bin/gs_launcher_p2.elf" "$d/SHA256SUMS" || return 1
    (cd "$d" && sha256sum -c --quiet SHA256SUMS >/dev/null 2>&1) || return 1
    for pair in \
      "source-inventory-builder.gs:native-source-inventory-builder-linux.elf" \
      "source-inventory-resolver.gs:native-source-inventory-resolver-linux.elf" \
      "record-projector.gs:native-record-projector-linux.elf" \
      "record-emitter.gs:native-record-emitter-linux.elf" \
      "record-elf-linker.gs:native-record-elf-linker-linux.elf"; do
      src_name="${pair%%:*}"
      elf_name="${pair#*:}"
      elf_path="$d/gen4/$elf_name"
      [ -f "$elf_path" ] || return 1
      grep -q "gen4/$elf_name" "$d/SHA256SUMS" || return 1
      for sd in "$d/repo/src/selfhost" "$d/src"; do
        if [ -f "$sd/$src_name" ]; then
          if [ "$sd/$src_name" -nt "$elf_path" ] || [ "$sd/$src_name" -nt "$d/SHA256SUMS" ]; then
            echo "SKIP_STACK_INFLIGHT=$(basename "$d") reason=stale_elf:$src_name"
            return 1
          fi
          break
        fi
      done
    done
    return 0
  }
  STACK_DIR=""
  for d in $(ls -d "$REV_ROOT"/stack*-rc 2>/dev/null | sort -V -r | head -n 12); do
    if is_stack_ready "$d"; then
      STACK_DIR="$d"
      break
    fi
  done
  if [ -n "$STACK_DIR" ]; then
    STACK_TAG=$(basename "$STACK_DIR")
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
    for d in $(ls -d "$REV_ROOT"/$dpat 2>/dev/null | sort -V -r | head -n 12); do
      [ -f "$d/SHA256SUMS" ] || continue
      (cd "$d" && sha256sum -c --quiet SHA256SUMS >/dev/null 2>&1) || continue
      f=$(find "$d" -maxdepth 2 -type f -name "$fpat" 2>/dev/null | sort -V | tail -n 1 || true)
      [ -n "$f" ] || continue
      if [ "$f" -nt "$d/SHA256SUMS" ]; then
        echo "SKIP_APP_INFLIGHT=$name dir=$(basename "$d") reason=stale_sums"
        continue
      fi
      copy_if_changed "$f" "apps/pure-gs/$name/main.gs" 644
      echo "SYNC_APP $name <- $(basename "$d")/$(basename "$f")"
      return 0
    done
  }
  sync_app greenchat "gc-release-v*" "greenchat_unified_core_v*.gs"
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

t0=$(date +%s%3N)
# shellcheck disable=SC2086
sh "$ROOT/scripts/verify-pure-gs-revolution.sh" $VERIFY_ARGS
t1=$(date +%s%3N)
echo "VERIFY_WALL_MS=$((t1-t0))"

if [ "$DO_COMMIT" = "1" ]; then
  git add -A selfhost-pure-gs apps/pure-gs scripts/verify-pure-gs-revolution.sh scripts/gs-land.sh .githooks .github/workflows/pure-gs-revolution.yml
  git rm -q --ignore-unmatch scripts/promote-pure-gs-revolution.sh || true
  if git diff --cached --quiet; then
    echo "GS_LAND=NO_CHANGES"
    exit 0
  fi
  if [ -z "$MSG" ]; then
    S1_S5=$(stat -c%s selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf selfhost-pure-gs/gen/native-record-projector-linux.elf selfhost-pure-gs/gen/native-record-emitter-linux.elf selfhost-pure-gs/gen/native-record-elf-linker-linux.elf | awk '{s+=$1} END{print s}')
    MSG="feat(pure-gs): direct-to-main land ${STACK_TAG:-local} (S1-S5=${S1_S5}B, gate=PASS)"
  fi
  GS_LAND_ACTIVE=1 git commit -m "$MSG"
  COMMIT_SHA=$(git rev-parse --short HEAD)
  echo "GS_LAND_COMMIT=$COMMIT_SHA"
  if [ "$DO_PUSH" = "1" ]; then
    git pull --rebase --autostash origin main >/dev/null 2>&1 || true
    git push origin main
    echo "GS_LAND_PUSH=origin/main_OK"
  fi
fi
