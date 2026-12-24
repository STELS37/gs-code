#!/bin/sh
# 100% Python-free, Node-free, Pure-GS + POSIX sh Autonomous Promoter
# Auto-discovers newest verified (SHA256SUMS OK) stack*-rc and all 6 pure-GS apps,
# syncs only changed files into selfhost-pure-gs/ and apps/pure-gs/, verifies via
# scripts/verify-pure-gs-revolution.sh (pure-GS gs_system_gate.elf + CAS + Auto-ABI),
# and commits + pushes straight to origin/main with flock serialization.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
REV_ROOT="/tmp/gs-revolution"
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
LOCK_FILE="/tmp/gs-revolution-autopromote.lock"

DO_COMMIT=0
DO_PUSH=0
for arg in "$@"; do
  case "$arg" in
    --commit) DO_COMMIT=1 ;;
    --push) DO_COMMIT=1; DO_PUSH=1 ;;
  esac
done

# Non-blocking flock serialization (zero race conditions under concurrent releases)
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "PROMOTE_LOCKED_BY_ACTIVE_RUN=skip"
  exit 0
fi

copy_if_changed() {
  src="$1"; dst="$2"; mode="$3"
  mkdir -p "$(dirname "$dst")"
  if [ -f "$dst" ]; then
    h1=$(sha256sum "$src" | awk '{print $1}')
    h2=$(sha256sum "$dst" | awk '{print $1}')
    [ "$h1" = "$h2" ] && return 0
  fi
  cp -f "$src" "$dst"
  chmod "$mode" "$dst"
}

# 1. Discover newest verified stack*-rc
STACK_DIR=""
for d in $(ls -d "$REV_ROOT"/stack*-rc 2>/dev/null | sort -V -r); do
  if [ -f "$d/SHA256SUMS" ] && [ -f "$d/bin/gs_launcher_p2.elf" ] && [ -d "$d/gen4" ] && [ -d "$d/repo/src/selfhost" ]; then
    if (cd "$d" && sha256sum -c SHA256SUMS >/dev/null 2>&1); then
      STACK_DIR="$d"
      break
    fi
  fi
done
[ -n "$STACK_DIR" ] || { echo "ERR: no verified stack*-rc found" >&2; exit 1; }
STACK_NAME=$(basename "$STACK_DIR" | sed 's/-rc$//')
echo "DISCOVERED_STACK=$STACK_NAME src=$STACK_DIR"

# Sync stack
copy_if_changed "$STACK_DIR/bin/gs_launcher_p2.elf" "$PURE_DIR/bin/gs_launcher_p2.elf" 755
for b in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  copy_if_changed "$STACK_DIR/gen4/$b" "$PURE_DIR/gen/$b" 755
done
copy_if_changed "$STACK_DIR/gen4/native-record-instruction-atlas.s32" "$PURE_DIR/gen/native-record-instruction-atlas.s32" 644
for s in \
  source-inventory-builder.gs \
  source-inventory-resolver.gs \
  record-projector.gs \
  record-emitter.gs \
  record-elf-linker.gs \
  unicode-nfc.gs; do
  copy_if_changed "$STACK_DIR/repo/src/selfhost/$s" "$PURE_DIR/src/$s" 644
done

# 2. Discover and sync newest verified release of all 6 apps
sync_app() {
  app_name="$1"; dir_glob="$2"; gs_glob="$3"
  found_gs=""
  for d in $(ls -d "$REV_ROOT"/$dir_glob 2>/dev/null | sort -V -r); do
    [ -f "$d/SHA256SUMS" ] || continue
    if (cd "$d" && sha256sum -c SHA256SUMS >/dev/null 2>&1); then
      gs=$(ls "$d"/$gs_glob 2>/dev/null | sort -V | tail -n 1 || true)
      if [ -n "$gs" ] && [ -f "$gs" ]; then
        found_gs="$gs"
        break
      fi
    fi
  done
  [ -n "$found_gs" ] || { echo "ERR: no verified release for $app_name" >&2; exit 1; }
  base=$(basename "$found_gs")
  dst_dir="$APPS_DIR/$app_name"
  mkdir -p "$dst_dir"
  for old in "$dst_dir"/*.gs; do
    [ -f "$old" ] || continue
    [ "$(basename "$old")" = "$base" ] || rm -f "$old"
  done
  copy_if_changed "$found_gs" "$dst_dir/$base" 644
  echo "DISCOVERED_APP=$app_name file=$base"
}

sync_app greenchat "gc-release-pack-v*" "greenchat_unified_core_v*.gs"
sync_app office-managers-os "om-gs-migration-v*" "om_gs_governance_v*.gs"
sync_app myvpn "myvpn-gs-migration-v*" "mvpn_unified_migration_v*.gs"
sync_app slteshka "slteshka-gs-migration-v*" "slteshka_security_engine_v*.gs"
sync_app ledger "ledger-v*" "ledger_gs_verifier_v*.gs"
sync_app tender "tender-gs-engine-v*" "tender_validation_engine_v*.gs"

# 3. Verify 100% Pure-GS (0 Python, 0 Node, 0 libc, 5/5 fixpoint, 6/6 apps, gs_system_gate.elf == 0)
sh "$ROOT/scripts/verify-pure-gs-revolution.sh"

# 4. Optional commit & push (strictly scoped to canonical pure-GS paths)
if [ "$DO_COMMIT" = "1" ]; then
  cd "$ROOT"
  git add -A \
    selfhost-pure-gs \
    apps/pure-gs \
    scripts/verify-pure-gs-revolution.sh \
    scripts/promote-pure-gs-revolution.sh \
    scripts/verify-pure-gs-revolution.py \
    scripts/promote-pure-gs-revolution.py \
    .github/workflows/pure-gs-revolution.yml 2>/dev/null || true
  if git diff --cached --quiet; then
    echo "NOOP_ALREADY_CURRENT=true"
    exit 0
  fi
  git commit -m "feat(pure-gs): zero-Python pure-GS gate (gs_system_gate.elf) + promote $STACK_NAME & 6 apps"
  HEAD_SHA=$(git rev-parse HEAD)
  echo "PROMOTED_COMMIT=$HEAD_SHA"
  if [ "$DO_PUSH" = "1" ]; then
    git push origin main
    echo "PROMOTED_PUSH=origin/main_OK"
  fi
fi
