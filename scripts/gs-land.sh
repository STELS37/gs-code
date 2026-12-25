#!/bin/sh
# Pure-GS Unified Direct-to-Main Atomic Land (0 timers, 0 systemd, 0 Python, 0 Node, 0 awk)
# - Direct mode: diff-scoped fast-path via gs_verify_all_3.elf (mode=4) + pure-GS bundle gate
#   (gs_bundle_gate.elf, gs_verify_all_3.elf, gs_selftest_runner.elf under env -i PATH="")
# - Sync mode (--sync): auto-ingests strictly newer verified stack*-rc & apps (never downgrades main.gs)
# - Concurrency: repo-local flock + 3x retry git pull --rebase --autostash + push
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
REV_ROOT="/tmp/gs-revolution"
LOCK_FILE="$ROOT/.git/gs-land.lock"

BUNDLE_GATE_ELF="$ROOT/selfhost-pure-gs/bin/gs_bundle_gate.elf"
VERIFY_ALL_3_ELF="$ROOT/selfhost-pure-gs/bin/gs_verify_all_3.elf"
SELFTEST_RUNNER_ELF="$ROOT/selfhost-pure-gs/bin/gs_selftest_runner.elf"
LAND_GATE_ELF="$ROOT/selfhost-pure-gs/bin/gs_land_gate.elf"
GUARD_ELF="$ROOT/selfhost-pure-gs/bin/gs_elf64_guard.elf"
DRIVER_ELF="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
OD_READ_ELF="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
CORE_UTIL="$ROOT/selfhost-pure-gs/bin/gs_core_util.elf"
FS_OPS="$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf"
SHA256_ELF="$ROOT/selfhost-pure-gs/bin/gs_sha256.elf"

DO_SYNC=0
DO_COMMIT=1
DO_PUSH=1
FORCE_COLD_FP=0
BUNDLE_GATE_ONLY=0
HEAD_ONLY=0
SELFTEST=0
LOCK_TIMEOUT=90
TARGET_APP=""
TARGET_BUNDLES=""
PREV_S1_S5=0
MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sync) DO_SYNC=1; shift ;;
    --no-commit) DO_COMMIT=0; DO_PUSH=0; shift ;;
    --no-push) DO_PUSH=0; shift ;;
    --cold-fp) FORCE_COLD_FP=1; shift ;;
    --bundle-gate) BUNDLE_GATE_ONLY=1; shift ;;
    --head-only) HEAD_ONLY=1; shift ;;
    --selftest) SELFTEST=1; DO_COMMIT=0; DO_PUSH=0; shift ;;
    --lock-timeout) LOCK_TIMEOUT="$2"; shift 2 ;;
    --bundles) TARGET_BUNDLES="$2"; shift 2 ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    -m|--message) MSG="$2"; shift 2 ;;
    *) shift ;;
  esac
done

exec 9>"$LOCK_FILE"
if [ -x "$CORE_UTIL" ]; then
  if ! "$CORE_UTIL" flock -w "$LOCK_TIMEOUT" 9; then
    echo "GS_LAND_LOCK_TIMEOUT=fail" >&2
    exit 1
  fi
elif ! flock -x -w "$LOCK_TIMEOUT" 9; then
  echo "GS_LAND_LOCK_TIMEOUT=fail" >&2
  exit 1
fi

GS_TMP_INDEX=""
GS_HEAD_DIR=""
gs_land_cleanup() {
  if [ -n "$GS_TMP_INDEX" ]; then rm -f "$GS_TMP_INDEX" "${GS_TMP_INDEX}.lock"; fi
  if [ -n "$GS_HEAD_DIR" ]; then rm -rf "$GS_HEAD_DIR"; fi
  return 0
}
trap gs_land_cleanup EXIT INT TERM

gs_export_head_snapshot() {
  GS_HEAD_DIR=$(mktemp -d "${TMPDIR:-/tmp}/gs-land-head.XXXXXX")
  git archive --format=tar HEAD | tar -x -C "$GS_HEAD_DIR"
}

if [ "$SELFTEST" = "1" ]; then
  _st_head=$(git rev-parse --short HEAD)
  GS_TMP_INDEX="$ROOT/.git/gs-land.index.$$"
  GIT_INDEX_FILE="$GS_TMP_INDEX" git read-tree HEAD
  _st_tracked=$(GIT_INDEX_FILE="$GS_TMP_INDEX" git ls-files | wc -l | tr -d ' ')
  [ "$_st_tracked" -gt 0 ] || { echo "GS_LAND_SELFTEST=FAIL reason=empty_index" >&2; exit 1; }
  rm -f "$GS_TMP_INDEX" "${GS_TMP_INDEX}.lock"
  GS_TMP_INDEX=""
  gs_export_head_snapshot
  [ -f "$GS_HEAD_DIR/scripts/gs-land.sh" ] || { echo "GS_LAND_SELFTEST=FAIL reason=missing_script_in_head" >&2; exit 1; }
  _st_sh_ok=0
  sh -n "$GS_HEAD_DIR/scripts/gs-land.sh" && _st_sh_ok=1
  [ "$_st_sh_ok" = "1" ] || { echo "GS_LAND_SELFTEST=FAIL reason=syntax" >&2; exit 1; }
  rm -rf "$GS_HEAD_DIR"
  GS_HEAD_DIR=""
  echo "GS_LAND_SELFTEST=PASS head=$_st_head lock=flock_x isolated_index_tracked=$_st_tracked head_snapshot=ok"
  exit 0
fi

if [ "$HEAD_ONLY" = "1" ]; then
  _ho_head=$(git rev-parse --short HEAD)
  gs_export_head_snapshot
  echo "GS_LAND_HEAD_ONLY=START head=$_ho_head dir=$GS_HEAD_DIR"
  if [ -x "$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" ] && [ -f "$GS_HEAD_DIR/selfhost-pure-gs/SHA256SUMS" ]; then
    (cd "$GS_HEAD_DIR/selfhost-pure-gs" && "$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" -c --quiet SHA256SUMS)
    echo "GS_LAND_HEAD_ONLY_SHA256=OK"
  fi
  sh -n "$GS_HEAD_DIR/scripts/gs-land.sh"
  echo "GS_LAND_HEAD_ONLY=PASS head=$_ho_head"
  if [ "$DO_COMMIT" = "0" ]; then
    exit 0
  fi
  cd "$ROOT"
fi

sha256_file() {
  set -- $("$SHA256_ELF" "$1")
  printf '%s\n' "$1"
}

sum_sizes() {
  total=0
  for f in "$@"; do
    sz="$("$CORE_UTIL" size "$f")"
    total=$((total + sz))
  done
  printf '%s\n' "$total"
}

PACK_LE="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
pack_i64() { "$PACK_LE" u64 "$@"; }

unpack_i64() {
  set -- $("$OD_READ_ELF" i64)
  printf '%s' "$1"
}

run_gs_8q() {
  _elf="$1"; shift
  pack_i64 "$1" "$2" "$3" "$4" "$5" "$6" "$7" "$8" | "$ENV_EXEC" "$_elf" | unpack_i64
}

check_zero_libc_elf64() {
  _f="$1"
  [ -f "$_f" ] || return 1
  if [ -x "$DRIVER_ELF" ]; then
    "$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$_f" >/dev/null 2>&1 && return 0 || return 1
  fi
  [ -x "$GUARD_ELF" ] || return 1
  set -- $("$OD_READ_ELF" u2 "$_f" 236 2>/dev/null)
  [ $# -ge 118 ] || return 1
  _g_rc=$(pack_i64 \
    "$(( $1 + ($2 << 16) ))" \
    "$(( $3 + (($4 & 255) << 16) ))" \
    "$(( ${9} + (${10} << 16) ))" \
    "$(( ${11} + (${12} << 16) ))" \
    "$(( ${13} + (${14} << 16) ))" \
    "$(( ${17} + (${18} << 16) ))" \
    "$(( ${27} + (${28} << 16) ))" \
    "${29}" \
    "$(( ${33} + (${34} << 16) ))" \
    "$(( ${61} + (${62} << 16) ))" \
    "$(( ${89} + (${90} << 16) ))" \
    "$(( ${117} + (${118} << 16) ))" | "$ENV_EXEC" "$GUARD_ELF" | unpack_i64)
  [ "$_g_rc" = "0" ] && return 0 || return 1
}

run_bundle_gate() {
  _bundles="$1"
  _diff_bundle_only="${2:-1}"
  [ -x "$BUNDLE_GATE_ELF" ] || { echo "ERR: missing $BUNDLE_GATE_ELF" >&2; return 1; }
  [ -x "$VERIFY_ALL_3_ELF" ] || { echo "ERR: missing $VERIFY_ALL_3_ELF" >&2; return 1; }
  [ -x "$SELFTEST_RUNNER_ELF" ] || { echo "ERR: missing $SELFTEST_RUNNER_ELF" >&2; return 1; }

  _b_total=0
  _b_pass=0
  _b_fail=0
  for _bd in $_bundles; do
    case "$_bd" in
      /*) _bdir="$_bd" ;;
      *) _bdir="$ROOT/$_bd" ;;
    esac
    [ -d "$_bdir" ] || { echo "ERR: bundle dir missing: $_bdir" >&2; return 1; }
    _b_total=$((_b_total + 1))

    _elf_cnt=0
    _ok_cnt=0
    _hard_ok=1
    _out_ok=1
    _v1=0; _v2=0; _v3=0
    _s1=0; _s2=0; _s3=0

    for _elf in "$_bdir"/bin/*.elf; do
      [ -f "$_elf" ] || continue
      _elf_cnt=$((_elf_cnt + 1))
      _sz=$("$CORE_UTIL" size "$_elf")
      _exec_flag=0; [ -x "$_elf" ] && _exec_flag=1
      _zl=0; _e_type=0; _pt_interp=1; _pt_dyn=1; _dt_need=1; _ph_ok=0
      if check_zero_libc_elf64 "$_elf"; then
        _zl=1; _e_type=2; _pt_interp=0; _pt_dyn=0; _dt_need=0; _ph_ok=1
      fi
      _h_rc=$(run_gs_8q "$BUNDLE_GATE_ELF" 0 "$_e_type" "$_pt_interp" "$_pt_dyn" "$_dt_need" "$_sz" "$_ph_ok" "$_exec_flag")
      if [ "$_h_rc" != "1" ]; then
        _hard_ok=0
      fi
      _smoke_rc=0
      _smoke_bytes=$("$CORE_UTIL" dd if=/dev/zero bs=8 count=16 2>/dev/null | "$ENV_EXEC" "$_elf" | wc -c | tr -d ' ') || _smoke_rc=$?
      if [ "$_smoke_rc" = "0" ] && [ "$_smoke_bytes" = "8" ]; then
        _ok_cnt=$((_ok_cnt + 1))
      else
        _out_ok=0
      fi
      _slot_rc=$(run_gs_8q "$VERIFY_ALL_3_ELF" 0 "$_zl" "$_zl" "$_pt_dyn" "$_pt_interp" "$_smoke_rc" "$_sz" 16777216)
      case "$_elf_cnt" in
        1) _v1="$_slot_rc"; _s1="$_sz" ;;
        2) _v2="$_slot_rc"; _s2="$_sz" ;;
        3) _v3="$_slot_rc"; _s3="$_sz" ;;
      esac
    done

    _sha_total=0
    _sha_ok=0
    if [ -f "$_bdir/SHA256SUMS" ]; then
      while IFS= read -r _sl || [ -n "$_sl" ]; do
        [ -n "$_sl" ] && _sha_total=$((_sha_total + 1))
      done < "$_bdir/SHA256SUMS"
      if (cd "$_bdir" && "$SHA256_ELF" -c --quiet SHA256SUMS >/dev/null 2>&1); then
        _sha_ok="$_sha_total"
      fi
    fi
    _sha_gate=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 5 "$_sha_ok" "$_sha_total" 1 0 0 0 0)

    _js_cnt=0
    _bak_cnt=0
    for _hf in "$_bdir"/* "$_bdir"/*/*; do
      [ -e "$_hf" ] || continue
      case "$_hf" in
        *.js|*.mjs) _js_cnt=$((_js_cnt + 1)) ;;
        *.mcpbackup*) _bak_cnt=$((_bak_cnt + 1)) ;;
      esac
    done

    _smoke_agg=$(run_gs_8q "$BUNDLE_GATE_ELF" 1 "$_elf_cnt" 3 "$_ok_cnt" 0 0 0 "$_out_ok")
    _slots_rc=$(run_gs_8q "$VERIFY_ALL_3_ELF" 1 "$_v1" "$_v2" "$_v3" "$_sha_ok" "$_sha_total" 0 0)
    _hyg_rc=$(run_gs_8q "$VERIFY_ALL_3_ELF" 2 "$_js_cnt" "$_bak_cnt" 0 0 0 0 0)
    _sum_rc=$(run_gs_8q "$VERIFY_ALL_3_ELF" 3 "$_s1" "$_s2" "$_s3" 50331648 0 0 0)
    _verdict=$(run_gs_8q "$BUNDLE_GATE_ELF" 2 "$_hard_ok" "$_smoke_agg" "$_sha_gate" "$_js_cnt" "$_bak_cnt" "$_diff_bundle_only" 1)

    _eq_slots=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 0 "$_slots_rc" 1 0 0 0 0 0)
    _eq_hyg=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 0 "$_hyg_rc" 1 0 0 0 0 0)
    _eq_sum=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 0 "$_sum_rc" 1 0 0 0 0 0)
    _eq_verd=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 0 "$_verdict" 1 0 0 0 0 0)

    if [ "$_eq_slots" = "1" ] && [ "$_eq_hyg" = "1" ] && [ "$_eq_sum" = "1" ] && [ "$_eq_verd" = "1" ]; then
      _b_pass=$((_b_pass + 1))
      echo "BUNDLE_GATE_${_bdir##*/}=PASS elfs=$_elf_cnt sha=$_sha_ok/$_sha_total bytes=$((_s1 + _s2 + _s3))B verdict=$_verdict"
    else
      _b_fail=$((_b_fail + 1))
      echo "BUNDLE_GATE_${_bdir##*/}=FAIL hard=$_hard_ok smoke=$_smoke_agg slots=$_slots_rc hyg=$_hyg_rc sum=$_sum_rc sha=$_sha_gate verdict=$_verdict" >&2
    fi
  done

  _batch_rc=$(run_gs_8q "$SELFTEST_RUNNER_ELF" 3 "$_b_total" "$_b_pass" "$_b_fail" 0 1 0 0)
  echo "BUNDLE_GATE_SUMMARY=pass=$_b_pass/$_b_total fail=$_b_fail batch_rc=$_batch_rc"
  [ "$_batch_rc" = "1" ]
}

copy_if_changed() {
  src="$1"; dst="$2"; mode="$3"
  [ -f "$src" ] || return 0
  "$FS_OPS" mkdir -p "${dst%/*}"
  if [ -f "$dst" ]; then
    h1=$(sha256_file "$src")
    h2=$(sha256_file "$dst")
    [ "$h1" = "$h2" ] && return 0
  fi
  "$FS_OPS" cp -f "$src" "$dst"
  "$FS_OPS" chmod "$mode" "$dst"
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
    if [ -f "$d/SHA256SUMS" ] && (cd "$d" && "$SHA256_ELF" -c --quiet SHA256SUMS >/dev/null 2>&1) && [ -f "$d/gen4/native-source-inventory-builder-linux.elf" ]; then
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
          if [ -L "selfhost-pure-gs/src/$s" ]; then
            copy_if_changed "$sd/$s" "src/selfhost/$s" 644
          else
            copy_if_changed "$sd/$s" "selfhost-pure-gs/src/$s" 644
          fi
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
      if [ -f "$d/SHA256SUMS" ] && ! (cd "$d" && "$SHA256_ELF" -c --quiet SHA256SUMS >/dev/null 2>&1); then
        continue
      fi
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
if [ "$BUNDLE_GATE_ONLY" = "1" ] && [ -n "$TARGET_BUNDLES" ]; then
  _fp_rc=$(run_gs_8q "$VERIFY_ALL_3_ELF" 4 1 0 0 0 0 0 0)
  echo "DIFF_SCOPE_FASTPATH=$_fp_rc"
  run_bundle_gate "$TARGET_BUNDLES" 1
else
  # Diff-scoped fast-path decision via gs_verify_all_3.elf (mode=4)
  CHANGED_TOTAL=0
  OUTSIDE_BUNDLES_CNT=0
  COMPILER_CHANGED=0
  GUARDS_CHANGED=0
  CHANGED_BUNDLES=""
  if [ -n "$TARGET_BUNDLES" ]; then
    for _tb in $TARGET_BUNDLES; do
      CHANGED_TOTAL=$((CHANGED_TOTAL + 1))
      CHANGED_BUNDLES="$CHANGED_BUNDLES $_tb"
    done
  else
    for _cf in $(git status --porcelain -- selfhost-pure-gs apps/pure-gs scripts/verify-pure-gs-revolution.sh scripts/gs-land.sh scripts/gs-run.sh scripts/gs-self-test.sh scripts/gs-doctor.sh .githooks 2>/dev/null | cut -c4-); do
      [ -n "$_cf" ] || continue
      CHANGED_TOTAL=$((CHANGED_TOTAL + 1))
      case "$_cf" in
        selfhost-pure-gs/cores-bundle-*/*|selfhost-pure-gs/cores-bundle-*)
          _bname="selfhost-pure-gs/$(printf '%s' "$_cf" | cut -d/ -f2)"
          case " $CHANGED_BUNDLES " in
            *" $_bname "*) ;;
            *) CHANGED_BUNDLES="$CHANGED_BUNDLES $_bname" ;;
          esac
          ;;
        selfhost-pure-gs/gen/*|selfhost-pure-gs/src/source-inventory-*|selfhost-pure-gs/src/record-*)
          OUTSIDE_BUNDLES_CNT=$((OUTSIDE_BUNDLES_CNT + 1))
          COMPILER_CHANGED=1
          ;;
        selfhost-pure-gs/src/gs-*|scripts/*|.githooks/*)
          OUTSIDE_BUNDLES_CNT=$((OUTSIDE_BUNDLES_CNT + 1))
          GUARDS_CHANGED=1
          ;;
        *)
          OUTSIDE_BUNDLES_CNT=$((OUTSIDE_BUNDLES_CNT + 1))
          ;;
      esac
    done
  fi

  FASTPATH_RC=2
  if [ -x "$VERIFY_ALL_3_ELF" ] && [ "$DO_SYNC" = "0" ] && [ "$FORCE_COLD_FP" = "0" ] && [ -z "$TARGET_APP" ]; then
    FASTPATH_RC=$(run_gs_8q "$VERIFY_ALL_3_ELF" 4 "$CHANGED_TOTAL" "$OUTSIDE_BUNDLES_CNT" "$COMPILER_CHANGED" "$GUARDS_CHANGED" 0 0 0)
  fi
  echo "DIFF_SCOPE_FASTPATH=$FASTPATH_RC changed=$CHANGED_TOTAL outside=$OUTSIDE_BUNDLES_CNT compiler=$COMPILER_CHANGED guards=$GUARDS_CHANGED"

  if [ "$FASTPATH_RC" = "1" ] && [ -n "$CHANGED_BUNDLES" ]; then
    run_bundle_gate "$CHANGED_BUNDLES" 1
  else
    # shellcheck disable=SC2086
    sh "$ROOT/scripts/verify-pure-gs-revolution.sh" $VERIFY_ARGS
    if [ "$FASTPATH_RC" = "2" ]; then
      sh "$ROOT/scripts/gs-self-test.sh"
    fi
    if [ -n "$CHANGED_BUNDLES" ]; then
      run_bundle_gate "$CHANGED_BUNDLES" 0
    fi
  fi
fi
t1=$(now_ms)
echo "VERIFY_WALL_MS=$((t1-t0))"

if [ "$DO_COMMIT" = "1" ]; then
  GS_TMP_INDEX="$ROOT/.git/gs-land.index.$$"
  GIT_INDEX_FILE="$GS_TMP_INDEX" git read-tree HEAD
  GIT_INDEX_FILE="$GS_TMP_INDEX" git add -A AGENTS.md selfhost-pure-gs apps/pure-gs scripts/verify-pure-gs-revolution.sh scripts/gs-land.sh scripts/gs-run.sh scripts/gs-self-test.sh scripts/gs-doctor.sh .githooks .github/workflows/pure-gs-revolution.yml
  if GIT_INDEX_FILE="$GS_TMP_INDEX" git diff --cached --quiet; then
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
  GS_LAND_ACTIVE=1 GIT_INDEX_FILE="$GS_TMP_INDEX" git commit -m "$MSG"
  rm -f "$GS_TMP_INDEX" "${GS_TMP_INDEX}.lock"
  GS_TMP_INDEX=""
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
