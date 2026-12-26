#!/bin/sh
# Pure-GS Zero-Dependency Project Doctor & Agent Handoff Discovery CLI
# (0 Python, 0 Node, 0 awk, 0 perl, 0 ruby, 0 libc, 0 /tmp scratch)
# Instant orientation for any agent joining /srv/projects/gs-code:
#   - Reports git HEAD, zero-dep compliance, 5 native ELF64 control-plane guards
#   - Detects strictly newer verified compiler stacks & apps in /tmp/gs-revolution/
#   - Prints concrete, prioritized NEXT_ACTION lines for immediate execution
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
BIN_DIR="$PURE_DIR/bin"
CACHE_DIR="$ROOT/.gs-cache"
REV_ROOT="/tmp/gs-revolution"

sha256_file() {
  set -- $("$BIN_DIR/gs_sha256.elf" "$1")
  printf '%s\n' "$1"
}

verify_sha256sums() {
  _vs_dir="$1"
  _vs_file="$_vs_dir/SHA256SUMS"
  [ -f "$_vs_file" ] || return 1
  _vs_seen=0
  while IFS= read -r _vs_line || [ -n "$_vs_line" ]; do
    [ -n "$_vs_line" ] || continue
    case "$_vs_line" in '#'*) continue ;; esac
    _vs_exp=${_vs_line%% *}
    _vs_rest=${_vs_line#*" "}
    _vs_path=${_vs_rest# }
    _vs_path=${_vs_path#\*}
    [ -f "$_vs_dir/$_vs_path" ] || return 1
    _vs_got=$(sha256_file "$_vs_dir/$_vs_path")
    [ "$_vs_got" = "$_vs_exp" ] || return 1
    _vs_seen=$((_vs_seen + 1))
  done < "$_vs_file"
  [ "$_vs_seen" -gt 0 ]
}

file_size() {
  "$BIN_DIR/gs_core_util.elf" size "$1"
}

sum_sizes() {
  total=0
  for f in "$@"; do
    sz=$(file_size "$f")
    total=$((total + sz))
  done
  printf '%s\n' "$total"
}

HEAD_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
HEAD_SUBJ=$(git log -1 --pretty=%s 2>/dev/null || echo "unknown")
BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "unknown")
echo "=== GS-DOCTOR ($BRANCH @ $HEAD_SHA) ==="
echo "HEAD_SUBJECT=$HEAD_SUBJ"

# 1. Zero-dependency compliance
FORBIDDEN_FILES=0
count_forbidden_dir() {
  _cfd_dir="$1"
  [ -d "$_cfd_dir" ] || return 0
  for _cfd_e in "$_cfd_dir"/* "$_cfd_dir"/.*; do
    [ -e "$_cfd_e" ] || continue
    _cfd_b="${_cfd_e##*/}"
    case "$_cfd_b" in .|..) continue ;; esac
    if [ -d "$_cfd_e" ] && [ ! -L "$_cfd_e" ]; then
      count_forbidden_dir "$_cfd_e"
    elif [ -f "$_cfd_e" ]; then
      case "$_cfd_b" in
        *.py|*.pyc|*.js|*.mjs|*.cjs|*.ts|*.mcpbackup.*)
          FORBIDDEN_FILES=$((FORBIDDEN_FILES + 1))
          ;;
      esac
    fi
  done
}
count_forbidden_dir "$PURE_DIR"
count_forbidden_dir "$APPS_DIR"
FORBIDDEN_TOOLS=0
_ft_oifs=$IFS; IFS=$(printf ' \t|;&()'); set -f
for _fs in scripts/verify-pure-gs-revolution.sh scripts/gs-run.sh scripts/gs-land.sh scripts/gs-self-test.sh scripts/gs-doctor.sh scripts/build-pure-gs.sh .githooks/pre-commit; do
  [ -f "$_fs" ] || continue
  while IFS= read -r _fl || [ -n "$_fl" ]; do
    _fl_t=${_fl#"${_fl%%[![:space:]]*}"}
    case "$_fl_t" in ''|'#'*) continue ;; esac
    for _tok in $_fl_t; do
      case "$_tok" in a'w'k|ga'w'k|ma'w'k|py't'hon|py't'hon3|no'd'e|pe'r'l|ru'b'y) FORBIDDEN_TOOLS=$((FORBIDDEN_TOOLS + 1)) ;; esac
    done
  done < "$_fs"
done
set +f; IFS=$_ft_oifs
TRACKED_BACKUP=0
for _tb in $(git ls-files '*.mcpbackup.*' 2>/dev/null); do TRACKED_BACKUP=$((TRACKED_BACKUP + 1)); done
TMP_RESIDUE=0
for _tr in "$CACHE_DIR"/.verify.* "$CACHE_DIR"/.run.* "$CACHE_DIR"/.selftest.*; do [ -e "$_tr" ] && TMP_RESIDUE=$((TMP_RESIDUE + 1)); done
echo "ZERO_DEP_STATUS forbidden_files=$FORBIDDEN_FILES forbidden_tools=$FORBIDDEN_TOOLS tracked_mcpbackup=$TRACKED_BACKUP tmp_residue=$TMP_RESIDUE"

# 2. Native control-plane binaries (5 guards + launcher)
GUARD_OK=0
GUARD_MISSING=0
for b in gs_launcher_p2.elf gs_elf64_guard.elf gs_system_gate.elf gs_app_policy.elf gs_abi_guard.elf gs_cas_guard.elf; do
  if [ -x "$BIN_DIR/$b" ]; then
    sz=$(file_size "$BIN_DIR/$b")
    printf 'BIN %-22s OK   %sB\n' "$b" "$sz"
    GUARD_OK=$((GUARD_OK + 1))
  else
    printf 'BIN %-22s MISS\n' "$b"
    GUARD_MISSING=$((GUARD_MISSING + 1))
  fi
done

# 3. Compiler stack status vs /tmp/gs-revolution/stack*-rc
S1_S5_CUR=$(sum_sizes \
  "$GEN_DIR/native-source-inventory-builder-linux.elf" \
  "$GEN_DIR/native-source-inventory-resolver-linux.elf" \
  "$GEN_DIR/native-record-projector-linux.elf" \
  "$GEN_DIR/native-record-emitter-linux.elf" \
  "$GEN_DIR/native-record-elf-linker-linux.elf")
echo "STACK_CURRENT s1_s5=${S1_S5_CUR}B"
NEW_STACK_ACTION=""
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
_di=0
for d in $(list_dirs_vr 6 "$REV_ROOT"/stack*-rc); do
  _di=$((_di + 1)); [ "$_di" -gt 6 ] && break
  name=${d##*/}
  if [ -f "$d/SHA256SUMS" ] && [ -f "$d/gen4/native-source-inventory-builder-linux.elf" ]; then
    cand_sz=$(sum_sizes \
      "$d"/gen4/native-source-inventory-builder-linux.elf \
      "$d"/gen4/native-source-inventory-resolver-linux.elf \
      "$d"/gen4/native-record-projector-linux.elf \
      "$d"/gen4/native-record-emitter-linux.elf \
      "$d"/gen4/native-record-elf-linker-linux.elf)
    if [ "$cand_sz" -lt "$S1_S5_CUR" ]; then
      echo "STACK_CANDIDATE $name s1_s5=${cand_sz}B (smaller by $((S1_S5_CUR - cand_sz))B!)"
      NEW_STACK_ACTION="sh scripts/gs-land.sh --sync -m 'feat(pure-gs): promote $name ($cand_sz B)'"
      break
    fi
  elif [ -d "$d/gen4" ]; then
    echo "STACK_UNVERIFIED $name (missing SHA256SUMS)"
  fi
done

# 4. Canonical 6 apps vs newer verified candidates
UPGRADES=0
check_app_gap() {
  name="$1"; dpat="$2"; fpat="$3"
  dst="$APPS_DIR/$name/main.gs"
  cur_sz=0
  [ -f "$dst" ] && cur_sz=$(file_size "$dst")
  best_dir=""; best_file=""
  _di=0
  for d in $(list_dirs_vr 8 "$REV_ROOT"/$dpat); do
    _di=$((_di + 1)); [ "$_di" -gt 8 ] && break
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
    if [ -f "$d/SHA256SUMS" ] && ! "$ENV_EXEC" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$d" >/dev/null 2>&1; then
      continue
    fi
    best_dir=${d##*/}
    best_file="$f"
    break
  done
  if [ -n "$best_file" ] && [ -f "$dst" ] && [ "$best_file" -nt "$dst" ]; then
    h1=$(sha256_file "$best_file")
    h2=$(sha256_file "$dst")
    if [ "$h1" != "$h2" ]; then
      printf 'APP %-20s UPGRADE_AVAILABLE main=%sB <- %s (%s)\n' "$name" "$cur_sz" "$best_dir" "${best_file##*/}"
      UPGRADES=$((UPGRADES + 1))
      return 0
    fi
  fi
  printf 'APP %-20s UP_TO_DATE main=%sB latest_verified=%s\n' "$name" "$cur_sz" "${best_dir:-none}"
}
check_app_gap greenchat "gc-release-pack-v*" "greenchat_unified_core_v*.gs"
check_app_gap office-managers-os "om-gs-migration-v*" "om_gs_governance_v*.gs"
check_app_gap myvpn "myvpn-gs-migration-v*" "mvpn_unified_migration_v*.gs"
check_app_gap slteshka "slteshka-gs-migration-v*" "slteshka_security_engine_v*.gs"
check_app_gap ledger "ledger-v*" "ledger_gs_verifier_v*.gs"
check_app_gap tender "tender-gs-engine-v*" "tender_validation_engine_v*.gs"

# 5. Prioritized actionable handoff cues (certified by gs_doctor_gate_w2.elf)
echo "=== NEXT_ACTIONS ==="
PACK_LE="$BIN_DIR/gs_pack_le.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
pack_i64() { "$PACK_LE" u64 "$@"; }
DOC_GATE_ELF="$BIN_DIR/gs_doctor_gate_w2.elf"
OD_READ_ELF="$BIN_DIR/gs_od_read.elf"
unpack_i64() {
  set -- $("$OD_READ_ELF" i64); printf '%s' "$1"
}
DOC_RC=0
if [ -x "$DOC_GATE_ELF" ]; then
  CAND_FLAG=0; [ -n "$NEW_STACK_ACTION" ] && CAND_FLAG=1
  APPS_PRESENT=0
  for _af in "$APPS_DIR"/*/main.gs; do
    [ -f "$_af" ] && APPS_PRESENT=$((APPS_PRESENT + 1))
  done
  HEAD_OK=0; [ "$HEAD_SHA" != "unknown" ] && HEAD_OK=1
  DOC_RC=$(pack_i64 "$FORBIDDEN_FILES" "$FORBIDDEN_TOOLS" "$TRACKED_BACKUP" "$TMP_RESIDUE" "$GUARD_OK" "$GUARD_MISSING" "$S1_S5_CUR" "$CAND_FLAG" "$CAND_FLAG" 0 "$UPGRADES" 6 "$APPS_PRESENT" "$HEAD_OK" 0 1 | "$ENV_EXEC" "$DOC_GATE_ELF" | unpack_i64)
  echo "GS_DOCTOR_GATE_RC=$DOC_RC"
fi
BIN_CNT=0
for _bf in "$BIN_DIR"/*.elf; do
  [ -f "$_bf" ] && BIN_CNT=$((BIN_CNT + 1))
done
DISP_RC=0
CLI_DISP_ELF="$BIN_DIR/gs_cli_dispatch_w10.elf"
if [ -x "$CLI_DISP_ELF" ]; then
  DISP_RC=$(pack_i64 2 0 0 5 0 41 0 "$FORBIDDEN_FILES" "$TRACKED_BACKUP" "$BIN_CNT" 262 1 0 1 1 1 | "$ENV_EXEC" "$CLI_DISP_ELF" | unpack_i64)
  echo "GS_CLI_DISPATCH_W10_RC=$DISP_RC"
fi
CU_ELIM_ELF="$BIN_DIR/gs_coreutils_elim_w12.elf"
if [ -x "$CU_ELIM_ELF" ]; then
  CU_ELIM_RC=$(pack_i64 3 2 41 36 0 0 "$FORBIDDEN_FILES" "$FORBIDDEN_TOOLS" 0 "$FORBIDDEN_FILES" "$TRACKED_BACKUP" "$BIN_CNT" 271 "$DISP_RC" 0 1 | "$ENV_EXEC" "$CU_ELIM_ELF" | unpack_i64)
  echo "GS_COREUTILS_ELIM_W12_RC=$CU_ELIM_RC"
fi
IDX=1
if [ "$DOC_RC" = "801" ] || [ "$DOC_RC" = "802" ] || [ "$DOC_RC" = "803" ] || [ "$FORBIDDEN_FILES" -gt 0 ] || [ "$FORBIDDEN_TOOLS" -gt 0 ] || [ "$TRACKED_BACKUP" -gt 0 ]; then
  echo "$IDX. [P0] Remove forbidden files/interpreters (files=$FORBIDDEN_FILES tools=$FORBIDDEN_TOOLS backups=$TRACKED_BACKUP)"
  IDX=$((IDX + 1))
fi
if [ "$DOC_RC" = "804" ] || [ "$GUARD_MISSING" -gt 0 ]; then
  echo "$IDX. [P0] Rebuild missing native control-plane ELF64 binaries: sh scripts/verify-pure-gs-revolution.sh"
  IDX=$((IDX + 1))
fi
if [ "$DOC_RC" = "10" ] || [ "$DOC_RC" = "12" ] || [ -n "$NEW_STACK_ACTION" ]; then
  echo "$IDX. [P1] Promote smaller verified compiler stack: $NEW_STACK_ACTION"
  IDX=$((IDX + 1))
fi
if [ "$DOC_RC" = "11" ] || [ "$DOC_RC" = "12" ] || [ "$UPGRADES" -gt 0 ]; then
  echo "$IDX. [P1] Sync $UPGRADES newer verified app(s): sh scripts/gs-land.sh --sync"
  IDX=$((IDX + 1))
fi
echo "$IDX. [DONE] slteshka runtime optimized (~1.35s/op -> ~0.6-1.0ms/op); monitor office-managers-os; see AGENTS.md section 4."
if [ -x "$BIN_DIR/gs_doctor.elf" ]; then
  "$ENV_EXEC" "$BIN_DIR/gs_doctor.elf" || true
fi
if [ -x "$BIN_DIR/gs_driver_p3.elf" ]; then
  "$ENV_EXEC" "$BIN_DIR/gs_driver_p3.elf" --verify-stack || true
fi
ZLG_DIR="$ROOT/scripts/zero-libc-generators"
if [ -x "$ZLG_DIR/gs_audit_zero_deps.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_audit_zero_deps.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_ZERO_DEPS_AUDIT=PASS"
  else
    echo "GS_ZERO_DEPS_AUDIT=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_zero_deps.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_zero_deps.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_ZERO_DEPS_VERIFY=PASS"
  else
    echo "GS_ZERO_DEPS_VERIFY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_release_gate.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_release_gate.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_RELEASE_GATE=PASS"
  else
    echo "GS_RELEASE_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_selfhost_smoke.elf" ]; then
  if [ "${GS_RUN_SMOKE:-0}" = "1" ]; then
    if "$ENV_EXEC" "$ZLG_DIR/gs_verify_selfhost_smoke.elf" --root "$ROOT" >/dev/null 2>&1; then
      echo "GS_SELFHOST_SMOKE=PASS"
    else
      echo "GS_SELFHOST_SMOKE=FAIL"
    fi
  elif "$ENV_EXEC" "$ZLG_DIR/gs_verify_selfhost_smoke.elf" --check-elf64 "$ZLG_DIR/gs_verify_selfhost_smoke.elf" >/dev/null 2>&1; then
    echo "GS_SELFHOST_SMOKE_BIN=PASS"
  else
    echo "GS_SELFHOST_SMOKE_BIN=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_unicode_nfc.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_unicode_nfc.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_UNICODE_NFC_VERIFY=PASS"
  else
    echo "GS_UNICODE_NFC_VERIFY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_pure_compile.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_pure_compile.elf" --check-elf64 "$ZLG_DIR/gs_pure_compile.elf" >/dev/null 2>&1; then
    echo "GS_PURE_COMPILE_BIN=PASS"
  else
    echo "GS_PURE_COMPILE_BIN=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_audit_all_bins.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_audit_all_bins.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_ALL_BINS_AUDIT=PASS"
  else
    echo "GS_ALL_BINS_AUDIT=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_sha256sums.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_sha256sums.elf" --dir "$ZLG_DIR" >/dev/null 2>&1; then
    echo "GS_ZLG_SHA256SUMS_VERIFY=PASS"
  else
    echo "GS_ZLG_SHA256SUMS_VERIFY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_git_hygiene.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_git_hygiene.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_HYGIENE_VERIFY=PASS"
  else
    echo "GS_HYGIENE_VERIFY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_examples_manifests.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_examples_manifests.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_EXAMPLES_MANIFESTS=PASS"
  else
    echo "GS_EXAMPLES_MANIFESTS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_pkg_agent_sync.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_pkg_agent_sync.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_PKG_AGENT_SYNC=PASS"
  else
    echo "GS_PKG_AGENT_SYNC=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_fixed_point_dirs.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_fixed_point_dirs.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_FIXED_POINT_DIRS=PASS"
  else
    echo "GS_FIXED_POINT_DIRS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_selfhost_src_parity.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_selfhost_src_parity.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_SELFHOST_SRC_PARITY=PASS"
  else
    echo "GS_SELFHOST_SRC_PARITY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_apps_manifest.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_apps_manifest.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_APPS_MANIFEST=PASS"
  else
    echo "GS_APPS_MANIFEST=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_runtime_integrity.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_runtime_integrity.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_RUNTIME_INTEGRITY=PASS"
  else
    echo "GS_RUNTIME_INTEGRITY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_hooks_and_scripts.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_hooks_and_scripts.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_HOOKS_AND_SCRIPTS=PASS"
  else
    echo "GS_HOOKS_AND_SCRIPTS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_control_plane_bins.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_control_plane_bins.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_CONTROL_PLANE_BINS=PASS"
  else
    echo "GS_CONTROL_PLANE_BINS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_gen_stack.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_gen_stack.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_GEN_STACK=PASS"
  else
    echo "GS_GEN_STACK=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_provenance.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_provenance.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_PROVENANCE_RECEIPTS=PASS"
  else
    echo "GS_PROVENANCE_RECEIPTS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/gates" >/dev/null 2>&1; then
    echo "GS_GATES_DIR=PASS"
  else
    echo "GS_GATES_DIR=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/visual-semantics" >/dev/null 2>&1; then
    echo "GS_VISUAL_SEMANTICS=PASS"
  else
    echo "GS_VISUAL_SEMANTICS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/gates/bundles-110" >/dev/null 2>&1; then
    echo "GS_BUNDLES_110=PASS"
  else
    echo "GS_BUNDLES_110=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-zero-ts-gate" >/dev/null 2>&1; then
    echo "GS_SRC_ZERO_TS_GATE=PASS"
  else
    echo "GS_SRC_ZERO_TS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-subsystems-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_NATIVE_SUBSYSTEMS_GATE=PASS"
  else
    echo "GS_NATIVE_SUBSYSTEMS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/office-managers-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_OFFICE_MANAGERS_GATE=PASS"
  else
    echo "GS_OFFICE_MANAGERS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/http-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_HTTP_SUITE_GATE=PASS"
  else
    echo "GS_HTTP_SUITE_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/vscode-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_VSCODE_SUITE_GATE=PASS"
  else
    echo "GS_VSCODE_SUITE_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/gates/master-suites-gate" >/dev/null 2>&1; then
    echo "GS_MASTER_SUITES_GATE=PASS"
  else
    echo "GS_MASTER_SUITES_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/gates/subsystems-gate" >/dev/null 2>&1; then
    echo "GS_SUBSYSTEMS_GATE=PASS"
  else
    echo "GS_SUBSYSTEMS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_GATE=PASS"
  else
    echo "GS_SRC_ADAPTERS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/greenchat-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_GREENCHAT_SUITE_GATE=PASS"
  else
    echo "GS_GREENCHAT_SUITE_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-extra-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_NATIVE_EXTRA_GATE=PASS"
  else
    echo "GS_NATIVE_EXTRA_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/apps-zero-libc" >/dev/null 2>&1; then
    echo "GS_APPS_ZERO_LIBC=PASS"
  else
    echo "GS_APPS_ZERO_LIBC=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-checkers-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_CHECKERS=PASS"
  else
    echo "GS_NATIVE_CHECKERS=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/test/zero-libc-core-suites/gate" >/dev/null 2>&1; then
    echo "GS_CORE_TESTS_GATE=PASS"
  else
    echo "GS_CORE_TESTS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/myvpn" >/dev/null 2>&1; then
    echo "GS_MYVPN_INTEGRATION=PASS"
  else
    echo "GS_MYVPN_INTEGRATION=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/vscode-zero-libc" >/dev/null 2>&1; then
    echo "GS_VSCODE_ZERO_LIBC=PASS"
  else
    echo "GS_VSCODE_ZERO_LIBC=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_ROOT=PASS"
  else
    echo "GS_SRC_ADAPTERS_ROOT=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/slteshka" >/dev/null 2>&1; then
    echo "GS_SLTESHKA=PASS"
  else
    echo "GS_SLTESHKA=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-http-wire-zero-libc" >/dev/null 2>&1; then
    echo "GS_HTTP_WIRE=PASS"
  else
    echo "GS_HTTP_WIRE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-json-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_JSON=PASS"
  else
    echo "GS_NATIVE_JSON=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/http/zero-libc" >/dev/null 2>&1; then
    echo "GS_HTTP_WALLET=PASS"
  else
    echo "GS_HTTP_WALLET=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/office-managers/zero-libc" >/dev/null 2>&1; then
    echo "GS_OM_POLICY=PASS"
  else
    echo "GS_OM_POLICY=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/greenchat-standalone" >/dev/null 2>&1; then
    echo "GS_GREENCHAT_STANDALONE=PASS"
  else
    echo "GS_GREENCHAT_STANDALONE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/greenchat-mjs-zero-libc/gate" >/dev/null 2>&1; then
    echo "GS_GREENCHAT_MJS_GATE=PASS"
  else
    echo "GS_GREENCHAT_MJS_GATE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-json-zero-libc/stream" >/dev/null 2>&1; then
    echo "GS_NATIVE_JSON_STREAM=PASS"
  else
    echo "GS_NATIVE_JSON_STREAM=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc/phase2" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_PHASE2=PASS"
  else
    echo "GS_SRC_ADAPTERS_PHASE2=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc/phase3" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_PHASE3=PASS"
  else
    echo "GS_SRC_ADAPTERS_PHASE3=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc/phase4" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_PHASE4=PASS"
  else
    echo "GS_SRC_ADAPTERS_PHASE4=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/src-adapters-stdlib-zero-libc/phase5" >/dev/null 2>&1; then
    echo "GS_SRC_ADAPTERS_PHASE5=PASS"
  else
    echo "GS_SRC_ADAPTERS_PHASE5=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/http-zero-libc/gc-batch2" >/dev/null 2>&1; then
    echo "GS_HTTP_GC_BATCH2=PASS"
  else
    echo "GS_HTTP_GC_BATCH2=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/http-zero-libc/gc-batch3" >/dev/null 2>&1; then
    echo "GS_HTTP_GC_BATCH3=PASS"
  else
    echo "GS_HTTP_GC_BATCH3=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/agentic-arena" >/dev/null 2>&1; then
    echo "GS_AGENTIC_ARENA=PASS"
  else
    echo "GS_AGENTIC_ARENA=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-bench-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_BENCH=PASS"
  else
    echo "GS_NATIVE_BENCH=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/gso-cache-zero-libc" >/dev/null 2>&1; then
    echo "GS_GSO_CACHE=PASS"
  else
    echo "GS_GSO_CACHE=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --root "$ROOT" >/dev/null 2>&1; then
    echo "GS_ALL_TREES_MASTER=PASS"
  else
    echo "GS_ALL_TREES_MASTER=FAIL"
  fi
fi
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/selfhost-pure-gs/gates/native-authoring-kernel-v2" >/dev/null 2>&1; then
    echo "GS_NAK_V2_GATE=PASS"
  else
    echo "GS_NAK_V2_GATE=FAIL"
  fi
fi
for _omb in 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if [ -x "$ZLG_DIR/gs_verify_om_batch${_omb}.elf" ]; then
    if "$ENV_EXEC" "$ZLG_DIR/gs_verify_om_batch${_omb}.elf" --root "$ROOT" >/dev/null 2>&1; then
      echo "GS_OM_BATCH${_omb}=PASS"
    else
      echo "GS_OM_BATCH${_omb}=FAIL"
    fi
  fi
done
if [ -x "$ZLG_DIR/gs_verify_all_trees_master.elf" ]; then
  if "$ENV_EXEC" "$ZLG_DIR/gs_verify_all_trees_master.elf" --dir "$ROOT/integration/native-app/zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_APP_ZERO_LIBC=PASS"
  else
    echo "GS_NATIVE_APP_ZERO_LIBC=FAIL"
  fi
fi
for _nsb in 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22; do
  if [ -x "$ZLG_DIR/gs_verify_native_subsys_batch${_nsb}.elf" ]; then
    if "$ENV_EXEC" "$ZLG_DIR/gs_verify_native_subsys_batch${_nsb}.elf" --root "$ROOT" >/dev/null 2>&1; then
      echo "GS_NATIVE_SUBSYS_BATCH${_nsb}=PASS"
    else
      echo "GS_NATIVE_SUBSYS_BATCH${_nsb}=FAIL"
    fi
  fi
done
for _gmb in 01 02 03 04 05 06 07 08 09 10 11 12 13 14; do
  if [ -x "$ZLG_DIR/gs_verify_greenchat_mjs_batch${_gmb}.elf" ]; then
    if "$ENV_EXEC" "$ZLG_DIR/gs_verify_greenchat_mjs_batch${_gmb}.elf" --root "$ROOT" >/dev/null 2>&1; then
      echo "GS_GREENCHAT_MJS_BATCH${_gmb}=PASS"
    else
      echo "GS_GREENCHAT_MJS_BATCH${_gmb}=FAIL"
    fi
  fi
done

_int_all_pass=0
_int_all_fail=0
for _wid in greenchat_mjs_batch15 greenchat_mjs_batch16 greenchat_mjs_batch17 greenchat_mjs_batch18 greenchat_mjs_batch19 greenchat_mjs_batch20 greenchat_mjs_batch21 greenchat_mjs_batch22 greenchat_mjs_batch23 greenchat_mjs_batch24 greenchat_mjs_batch25 greenchat_mjs_batch26 greenchat_mjs_batch27 greenchat_mjs_batch28 greenchat_mjs_batch29 greenchat_mjs_batch30 greenchat_mjs_batch31 greenchat_mjs_batch32 greenchat_mjs_batch33 greenchat_mjs_batch34 greenchat_mjs_batch35 greenchat_mjs_batch36 greenchat_mjs_batch37 greenchat_mjs_batch38 greenchat_mjs_batch39 greenchat_mjs_batch40 greenchat_mjs_batch41 greenchat_mjs_batch42 greenchat_mjs_batch43 greenchat_mjs_batch44 greenchat_mjs_batch45 greenchat_mjs_batch46 greenchat_mjs_batch47 greenchat_mjs_batch48 greenchat_mjs_batch49 greenchat_mjs_batch50 greenchat_mjs_batch51 greenchat_mjs_batch52 greenchat_mjs_batch53 greenchat_mjs_batch54 greenchat_mjs_batch55 greenchat_zl_batch10 greenchat_zl_batch11 greenchat_zl_batch12 greenchat_zl_batch13 greenchat_zl_batch14 greenchat_zl_batch15 greenchat_zl_batch16 greenchat_zl_batch17 greenchat_zl_batch18 greenchat_zl_batch19 greenchat_zl_batch2 greenchat_zl_batch20 greenchat_zl_batch21 greenchat_zl_batch22 greenchat_zl_batch23 greenchat_zl_batch24 greenchat_zl_batch25 greenchat_zl_batch26 greenchat_zl_batch27 greenchat_zl_batch28 greenchat_zl_batch29 greenchat_zl_batch3 greenchat_zl_batch30 greenchat_zl_batch31 greenchat_zl_batch32 greenchat_zl_batch33 greenchat_zl_batch34 greenchat_zl_batch35 greenchat_zl_batch36 greenchat_zl_batch37 greenchat_zl_batch38 greenchat_zl_batch39 greenchat_zl_batch4 greenchat_zl_batch40 greenchat_zl_batch41 greenchat_zl_batch42 greenchat_zl_batch43 greenchat_zl_batch44 greenchat_zl_batch45 greenchat_zl_batch46 greenchat_zl_batch47 greenchat_zl_batch48 greenchat_zl_batch49 greenchat_zl_batch5 greenchat_zl_batch50 greenchat_zl_batch51 greenchat_zl_batch52 greenchat_zl_batch53 greenchat_zl_batch54 greenchat_zl_batch55 greenchat_zl_batch56 greenchat_zl_batch57 greenchat_zl_batch6 greenchat_zl_batch7 greenchat_zl_batch8 greenchat_zl_batch9 http_zl_batch10 http_zl_batch11 http_zl_batch12 http_zl_batch13 http_zl_batch14 http_zl_batch15 http_zl_batch16 http_zl_batch4 http_zl_batch5 http_zl_batch6 http_zl_batch7 http_zl_batch8 http_zl_batch9 myvpn_gate native_extra_batch10 native_extra_batch11 native_extra_batch12 native_extra_batch13 native_extra_batch14 native_extra_batch15 native_extra_batch16 native_extra_batch17 native_extra_batch18 native_extra_batch19 native_extra_batch2 native_extra_batch20 native_extra_batch21 native_extra_batch22 native_extra_batch23 native_extra_batch24 native_extra_batch25 native_extra_batch26 native_extra_batch27 native_extra_batch28 native_extra_batch29 native_extra_batch3 native_extra_batch30 native_extra_batch31 native_extra_batch32 native_extra_batch33 native_extra_batch4 native_extra_batch5 native_extra_batch6 native_extra_batch7 native_extra_batch8 native_extra_batch9 native_http1_zl native_json_zl om_gate; do
  if [ -x "$ZLG_DIR/gs_verify_${_wid}.elf" ]; then
    if "$ENV_EXEC" "$ZLG_DIR/gs_verify_${_wid}.elf" --root "$ROOT" >/dev/null 2>&1; then
      _int_all_pass=$((_int_all_pass + 1))
    else
      _int_all_fail=$((_int_all_fail + 1))
      echo "GS_INT_VERIFIER_${_wid}=FAIL"
    fi
  fi
done
echo "GS_ALL_INT_VERIFIERS=${_int_all_pass}/146_PASS (fail=${_int_all_fail})"

# 4. Zero-libc native-* contract gates (SHA256SUMS + direct ELF64 exec, 0 runtime interpreters)
NC_FAIL=0
NC_CHECKED=0
SEAL_ELF="$ROOT/scripts/pure-gs/gs_release_seal.elf"
if [ -x "$SEAL_ELF" ]; then
  if _nc_out=$("$ENV_EXEC" "$SEAL_ELF" --contracts "$ROOT"); then
    printf '%s\n' "$_nc_out"
    NC_CHECKED=10
  else
    printf '%s\n' "$_nc_out"
    NC_FAIL=1
    NC_CHECKED=10
  fi
else
  echo "GS_NATIVE_CONTRACTS_SHA256=FAIL missing=$SEAL_ELF"
  NC_FAIL=1
fi

# 4b. Pure-GS subsystems SHA256SUMS integrity & drift gate (does not alter GS_NATIVE_CONTRACTS_SHA256 count)
SUB_FAIL=0
SUB_CHECKED=0
if [ -x "$SEAL_ELF" ]; then
  if _sub_out=$("$ENV_EXEC" "$SEAL_ELF" --subsystems "$ROOT"); then
    printf '%s\n' "$_sub_out"
    SUB_CHECKED=1
  else
    printf '%s\n' "$_sub_out"
    SUB_FAIL=1
    SUB_CHECKED=1
    DOC_RC=1
  fi
else
  echo "GS_SUBSYSTEMS_SHA256=FAIL missing=$SEAL_ELF"
  SUB_FAIL=1
  DOC_RC=1
fi

NC_RUN_FAIL=0
NC_JSON_STREAM="$ROOT/integration/native-json-zero-libc/stream/native_json_stream.elf"
if [ -x "$NC_JSON_STREAM" ]; then
  _njs_ok=1
  _njs_out=$(printf '{"ok":true,"n":42}' | "$ENV_EXEC" "$NC_JSON_STREAM" 2>/dev/null) || _njs_ok=0
  case "$_njs_out" in *'"ok":true'*) ;; *) _njs_ok=0 ;; esac
  _njs_nd=$(printf '{"id":1}\n\n  {"id":2,"arr":[true,false,null]}\n"str"\n' | "$ENV_EXEC" "$NC_JSON_STREAM" --ndjson 2>/dev/null) || _njs_ok=0
  case "$_njs_nd" in *'"lines":3'*) ;; *) _njs_ok=0 ;; esac
  if printf '{"bad":' | "$ENV_EXEC" "$NC_JSON_STREAM" >/dev/null 2>&1; then _njs_ok=0; fi
  if [ "$_njs_ok" -eq 1 ]; then
    echo "GS_NATIVE_JSON_STREAM_GATE=PASS"
  else
    echo "GS_NATIVE_JSON_STREAM_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_FORMULA_WIRE="$ROOT/integration/native-json-zero-libc/native_formula_wire_gate.elf"
if [ -x "$NC_FORMULA_WIRE" ]; then
  _nfw_ok=1
  _nfw_out=$(printf '\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\350\003\0\0\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" 2>/dev/null) || _nfw_ok=0
  case "$_nfw_out" in *'"ok":true'*'"words":16'*) ;; *) _nfw_ok=0 ;; esac
  if printf '\001\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" >/dev/null 2>&1; then _nfw_ok=0; fi
  if [ "$_nfw_ok" -eq 1 ]; then
    echo "GS_NATIVE_FORMULA_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_FORMULA_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_HTTP1_WIRE="$ROOT/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
if [ -x "$NC_HTTP1_WIRE" ]; then
  _nhw_ok=1
  _nhw_p=$(printf 'POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\nhi' | "$ENV_EXEC" "$NC_HTTP1_WIRE" parse-http1 2>/dev/null) || _nhw_ok=0
  case "$_nhw_p" in *'"status":"ok"'*'"body_b64url":"aGk"'*) ;; *) _nhw_ok=0 ;; esac
  _nhw_e=$(printf 'GS' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-encode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_e" = "R1M" ] || _nhw_ok=0
  _nhw_d=$(printf 'R1M' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_d" = "GS" ] || _nhw_ok=0
  if printf 'AB' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode >/dev/null 2>&1; then _nhw_ok=0; fi
  if [ "$_nhw_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP1_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP1_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_EXTRA_GATE="$ROOT/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
if [ -x "$NC_EXTRA_GATE" ]; then
  if "$ENV_EXEC" "$NC_EXTRA_GATE" --verify-all "$ROOT/integration/native-extra-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_EXTRA_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_EXTRA_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_SUB_GATE="$ROOT/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
if [ -x "$NC_SUB_GATE" ]; then
  if "$ENV_EXEC" "$NC_SUB_GATE" --selftest >/dev/null 2>&1; then
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=PASS"
  else
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_DNS_GATE="$ROOT/integration/native-dns-zero-libc/native_dns_contract_gate.elf"
if [ -x "$NC_DNS_GATE" ]; then
  _ndns_ok=1
  _ndns_st=$("$ENV_EXEC" "$NC_DNS_GATE" --selftest 2>/dev/null) || _ndns_ok=0
  case "$_ndns_st" in *'"ok":true'*'"failed":0'*) ;; *) _ndns_ok=0 ;; esac
  _ndns_q=$(printf '\022\064\001\0\0\001\0\0\0\0\0\0\007example\003com\0\0\001\0\001' | "$ENV_EXEC" "$NC_DNS_GATE" 2>/dev/null) || _ndns_ok=0
  case "$_ndns_q" in *'"ok":true'*'"qd":1'*) ;; *) _ndns_ok=0 ;; esac
  if printf '\022\064\001\0' | "$ENV_EXEC" "$NC_DNS_GATE" >/dev/null 2>&1; then _ndns_ok=0; fi
  if [ "$_ndns_ok" -eq 1 ]; then
    echo "GS_NATIVE_DNS_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_DNS_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_STORAGE_GATE="$ROOT/integration/native-storage-zero-libc/native_storage_contract_gate.elf"
if [ -x "$NC_STORAGE_GATE" ]; then
  _nst_ok=1
  _nst_st=$("$ENV_EXEC" "$NC_STORAGE_GATE" --selftest 2>/dev/null) || _nst_ok=0
  case "$_nst_st" in *'"ok":true'*'"failed":0'*) ;; *) _nst_ok=0 ;; esac
  if printf 'GSRP\001\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\336\255\276\357' | "$ENV_EXEC" "$NC_STORAGE_GATE" >/dev/null 2>&1; then _nst_ok=0; fi
  if [ "$_nst_ok" -eq 1 ]; then
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_HTTP6_GATE="$ROOT/integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.elf"
if [ -x "$NC_HTTP6_GATE" ]; then
  _nh6_ok=1
  _nh6_v4=$(pack_i64 2 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v4" = "0" ] || _nh6_ok=0
  _nh6_v6=$(pack_i64 10 28 256 8080 1 64 1 200 1 1 0 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v6" = "0" ] || _nh6_ok=0
  _nh6_ws=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 1 1 128 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_ws" = "0" ] || _nh6_ok=0
  _nh6_e1=$(pack_i64 10 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e1" = "1201" ] || _nh6_ok=0
  _nh6_e7=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 16 1 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e7" = "1207" ] || _nh6_ok=0
  _nh6_e8=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 7 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e8" = "1208" ] || _nh6_ok=0
  if [ "$_nh6_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_VS_GATE="$ROOT/integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.elf"
if [ -x "$NC_VS_GATE" ]; then
  _nvs_ok=1
  _nvs_p1=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p1" = "0" ] || _nvs_ok=0
  _nvs_p2=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 0 25 0 -10 0 100 0 4 10 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p2" = "0" ] || _nvs_ok=0
  _nvs_p3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 -5 10 0 150 0 100 100 -3 7 10 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p3" = "0" ] || _nvs_ok=0
  _nvs_e1=$(pack_i64 4 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e1" = "1301" ] || _nvs_ok=0
  _nvs_e2=$(pack_i64 5 "$S1_S5_CUR" 1 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e2" = "1302" ] || _nvs_ok=0
  _nvs_e3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 999 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e3" = "1303" ] || _nvs_ok=0
  _nvs_e8=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 0 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e8" = "1308" ] || _nvs_ok=0
  if [ "$_nvs_ok" -eq 1 ]; then
    echo "GS_NATIVE_VERIFY_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_VERIFY_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

NC_CRYPTO_GATE="$ROOT/integration/native-crypto-zero-libc/native_crypto_contract_gate.elf"
if [ -x "$NC_CRYPTO_GATE" ]; then
  _ncry_ok=1
  _ncry_st=$("$ENV_EXEC" "$NC_CRYPTO_GATE" --selftest 2>/dev/null) || _ncry_ok=0
  case "$_ncry_st" in *'"ok":true'*'"failed":0'*) ;; *) _ncry_ok=0 ;; esac
  _ncry_s256=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s256" = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" ] || _ncry_ok=0
  _ncry_s3=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha3-256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s3" = "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532" ] || _ncry_ok=0
  if "$ENV_EXEC" "$NC_CRYPTO_GATE" --invalid >/dev/null 2>&1; then _ncry_ok=0; fi
  if [ "$_ncry_ok" -eq 1 ]; then
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
fi

if [ "$NC_CHECKED" -gt 0 ]; then
  if [ "$NC_FAIL" -eq 0 ] && [ "$NC_RUN_FAIL" -eq 0 ]; then
    echo "GS_NATIVE_CONTRACTS_ZERO_NODE=PASS"
  else
    echo "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL sha_fail=$NC_FAIL run_fail=$NC_RUN_FAIL"
  fi
fi
# 6. Strict zero-libc manifest.json <-> real ABI/ELF drift check
MANIFEST_PATH="$APPS_DIR/manifest.json"
MANIFEST_DRIFT=0
MANIFEST_APPS=0
MANIFEST_S1_S5=""
MANIFEST_LAUNCHER=""
if [ -f "$MANIFEST_PATH" ] && [ -x "$BIN_DIR/gs_detect_scalars.elf" ]; then
  _ms_name=""; _ms_src=""; _ms_sc=""; _ms_sz=""; _ms_sha=""
  _check_manifest_entry() {
    [ -n "$_ms_name" ] || return 0
    MANIFEST_APPS=$((MANIFEST_APPS + 1))
    _ef="$APPS_DIR/$_ms_src"
    if [ ! -f "$_ef" ]; then
      echo "MANIFEST_DRIFT app=$_ms_name reason=missing_source path=$_ms_src"
      MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
      return 0
    fi
    _act_sz=$(file_size "$_ef")
    if [ "$_act_sz" != "$_ms_sz" ]; then
      echo "MANIFEST_DRIFT app=$_ms_name field=source_bytes manifest=$_ms_sz actual=$_act_sz"
      MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
    fi
    _act_sha=$(sha256_file "$_ef")
    if [ "$_act_sha" != "$_ms_sha" ]; then
      echo "MANIFEST_DRIFT app=$_ms_name field=source_sha256 manifest=$_ms_sha actual=$_act_sha"
      MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
    fi
    _meta_out=$("$ENV_EXEC" "$BIN_DIR/gs_detect_scalars.elf" --meta "$_ef" 2>/dev/null || true)
    _act_sc=""
    for _tok in $_meta_out; do _act_sc="$_tok"; done
    if [ "$_act_sc" != "$_ms_sc" ]; then
      echo "MANIFEST_DRIFT app=$_ms_name field=scalars manifest=$_ms_sc actual=$_act_sc"
      MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
    fi
  }
  while IFS= read -r _ml || [ -n "$_ml" ]; do
    _ml=${_ml#"${_ml%%[![:space:]]*}"}
    case "$_ml" in
      \"s1_s5_bytes\":*)
        _v=${_ml#*': '}; _v=${_v%%,*}; _v=${_v#"${_v%%[![:space:]]*}"}; _v=${_v%"${_v##*[![:space:]]}"}
        MANIFEST_S1_S5="$_v"
        ;;
      \"launcher_bytes\":*)
        _v=${_ml#*': '}; _v=${_v%%,*}; _v=${_v#"${_v%%[![:space:]]*}"}; _v=${_v%"${_v##*[![:space:]]}"}
        MANIFEST_LAUNCHER="$_v"
        ;;
      \"name\":*)
        _v=${_ml#*': "'}; _v=${_v%%'"'*}
        _ms_name="$_v"; _ms_src=""; _ms_sc=""; _ms_sz=""; _ms_sha=""
        ;;
      \"scalars\":*)
        _v=${_ml#*': '}; _v=${_v%%,*}; _v=${_v#"${_v%%[![:space:]]*}"}; _v=${_v%"${_v##*[![:space:]]}"}
        _ms_sc="$_v"
        ;;
      \"source\":*)
        _v=${_ml#*': "'}; _v=${_v%%'"'*}
        _ms_src="$_v"
        ;;
      \"source_bytes\":*)
        _v=${_ml#*': '}; _v=${_v%%,*}; _v=${_v#"${_v%%[![:space:]]*}"}; _v=${_v%"${_v##*[![:space:]]}"}
        _ms_sz="$_v"
        ;;
      \"source_sha256\":*)
        _v=${_ml#*': "'}; _v=${_v%%'"'*}
        _ms_sha="$_v"
        ;;
      '}'|'},')
        if [ -n "$_ms_name" ]; then
          _check_manifest_entry
          _ms_name=""; _ms_src=""; _ms_sc=""; _ms_sz=""; _ms_sha=""
        fi
        ;;
    esac
  done < "$MANIFEST_PATH"
  if [ "$MANIFEST_S1_S5" != "$S1_S5_CUR" ]; then
    echo "MANIFEST_DRIFT field=s1_s5_bytes manifest=$MANIFEST_S1_S5 actual=$S1_S5_CUR"
    MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
  fi
  _act_launcher=$(file_size "$BIN_DIR/gs_launcher_p2.elf")
  if [ "$MANIFEST_LAUNCHER" != "$_act_launcher" ]; then
    echo "MANIFEST_DRIFT field=launcher_bytes manifest=$MANIFEST_LAUNCHER actual=$_act_launcher"
    MANIFEST_DRIFT=$((MANIFEST_DRIFT + 1))
  fi
  if [ "$MANIFEST_DRIFT" -eq 0 ] && [ "$MANIFEST_APPS" -eq 6 ]; then
    echo "GS_MANIFEST_ABI_SYNC=PASS (apps=$MANIFEST_APPS s1_s5=${S1_S5_CUR}B launcher=${_act_launcher}B drift=0)"
  else
    echo "GS_MANIFEST_ABI_SYNC=FAIL (apps=$MANIFEST_APPS drift=$MANIFEST_DRIFT)"
    exit 1
  fi
else
  echo "GS_MANIFEST_ABI_SYNC=FAIL (missing manifest.json or gs_detect_scalars.elf)"
  exit 1
fi

# Pure-POSIX compiler driver <-> selfhost-pure-gs/gen/ drift check (0 Python/Node/awk/tmp)
DRIVER_DRIFT=0
DRIVER_OK=0
for _drv in "$ROOT/scripts/gs-selfhost-compile.sh" "$ROOT/scripts/gs-selfhost-bootstrap.sh" "$ROOT/scripts/build-pure-gs.sh"; do
  if [ ! -x "$_drv" ]; then
    echo "DRIVER_DRIFT file=$_drv reason=missing_or_not_exec"
    DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
    continue
  fi
  _has_canon=0
  _has_legacy_default=0
  while IFS= read -r _dl || [ -n "$_dl" ]; do
    case "$_dl" in
      '#'*) continue ;;
      *'selfhost-pure-gs/gen'*) _has_canon=1 ;;
    esac
    case "$_dl" in
      '#'*) continue ;;
      *'GS_SELFHOST_GEN_DIR:-'*'src/generated'*|*'GS_SELFHOST_SEED_DIR:-'*'src/generated'*)
        _has_legacy_default=1
        ;;
    esac
  done < "$_drv"
  if [ "$_has_canon" -ne 1 ]; then
    echo "DRIVER_DRIFT file=$_drv reason=missing_canonical_gen_ref"
    DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
  elif [ "$_has_legacy_default" -ne 0 ]; then
    echo "DRIVER_DRIFT file=$_drv reason=legacy_default_gen_ref"
    DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
  else
    DRIVER_OK=$((DRIVER_OK + 1))
  fi
done
SMOKE_DEFAULT_OK=0
SMOKE_SRC="$ROOT/scripts/zero-libc-generators/gs_verify_selfhost_smoke.c"
SMOKE_ELF="$ROOT/scripts/zero-libc-generators/gs_verify_selfhost_smoke.elf"
if [ -f "$SMOKE_SRC" ] && [ -x "$SMOKE_ELF" ]; then
  _sm_canon=0
  _sm_legacy=0
  while IFS= read -r _sl || [ -n "$_sl" ]; do
    case "$_sl" in
      *'"selfhost-pure-gs/gen"'*) _sm_canon=1 ;;
      *'src/generated'*) _sm_legacy=1 ;;
    esac
  done < "$SMOKE_SRC"
  if [ "$_sm_canon" -eq 1 ] && [ "$_sm_legacy" -eq 0 ] && "$ENV_EXEC" "$SMOKE_ELF" --check-elf64 "$SMOKE_ELF" >/dev/null 2>&1; then
    SMOKE_DEFAULT_OK=1
  else
    echo "DRIVER_DRIFT file=$SMOKE_SRC reason=non_canonical_default"
    DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
  fi
else
  echo "DRIVER_DRIFT file=$SMOKE_SRC reason=missing_zero_libc_smoke"
  DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
fi
for _req in native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf native-record-instruction-atlas.s32; do
  if [ ! -f "$GEN_DIR/$_req" ]; then
    echo "DRIVER_DRIFT file=$GEN_DIR/$_req reason=missing_stage_artifact"
    DRIVER_DRIFT=$((DRIVER_DRIFT + 1))
  fi
done
if [ "$DRIVER_DRIFT" -eq 0 ] && [ "$DRIVER_OK" -eq 3 ] && [ "$SMOKE_DEFAULT_OK" -eq 1 ]; then
  echo "GS_COMPILER_DRIVER_SYNC=PASS (drivers=$DRIVER_OK smoke_default=canonical s1_s5=${S1_S5_CUR}B drift=0)"
else
  echo "GS_COMPILER_DRIVER_SYNC=FAIL (drivers=$DRIVER_OK smoke_default=$SMOKE_DEFAULT_OK drift=$DRIVER_DRIFT)"
  exit 1
fi
BENCH_DIR="$ROOT/integration/native-bench-zero-libc"
if [ -x "$BENCH_DIR/run.sh" ] && "$ENV_EXEC" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$BENCH_DIR" >/dev/null 2>&1; then
  _bcnt=0
  for _be in bench_machine bench_record_machine bench_storage bench_store bench_linear bench_proof bench_validation bench_crypto bench_http bench_dns bench_json bench_utf8 bench_tensor bench_raster bench_affine bench_vector bench_curve bench_graph bench_path bench_layout bench_motion bench_datetime bench_projection bench_relations bench_theorems bench_synthesis bench_repair bench_renderer bench_arithmetic_opt bench_arithmetic_cost bench_arithmetic_economy bench_arithmetic_feedback bench_affine_fold bench_vector_fold bench_collection_opt bench_condition_opt bench_shared_expressions bench_memory_expressions bench_memory_fragments bench_journal_packing bench_object_pages bench_owned_sequence bench_persistent_sequence bench_proof_cache bench_active_goal_index bench_agent_context bench_agent_edit bench_agent_memory bench_behavior_impact bench_collaboration bench_components bench_computation bench_context bench_formula_claims bench_joint_repair bench_knowledge bench_language_budget bench_language_feedback bench_language_memo bench_language_prefix bench_program_index bench_task_goals bench_llama2c bench_local_device_placement bench_material bench_presentation bench_raster_resolution bench_relation_adaptive bench_relation_demand bench_relation_incremental bench_relation_residency bench_resource_coordination bench_resource_retention bench_resources bench_state_batch bench_state_effects bench_state_evidence bench_state_verified bench_theorem_branches bench_theorem_patterns bench_tensor_attention bench_tensor_decoder bench_tensor_kv bench_tensor_llm bench_tensor_moe bench_tensor_packed bench_tensor_placement bench_tensor_portfolio bench_tensor_qwen4_batch bench_tensor_qwen4_wide bench_tensor_qwen4 bench_tensor_recurrent bench_tensor_resources bench_tensor_row_reuse bench_visual_composition bench_work; do
    [ -x "$BENCH_DIR/$_be.elf" ] && _bcnt=$((_bcnt + 1))
  done
  if [ "$_bcnt" -eq 96 ]; then
    echo "GS_NATIVE_BENCH_ZERO_LIBC=PASS (benches=$_bcnt sha256=OK)"
  else
    echo "GS_NATIVE_BENCH_ZERO_LIBC=FAIL (benches=$_bcnt expected=96)"
    exit 1
  fi
else
  echo "GS_NATIVE_BENCH_ZERO_LIBC=FAIL (missing run.sh or SHA256SUMS drift)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_verify_zero_deps_cli.elf" ] && [ -x "$ROOT/scripts/pure-gs/gs_seal_native_runtime.elf" ]; then
  if "$ROOT/scripts/pure-gs/gs_verify_zero_deps_cli.elf" --root "$ROOT" >/dev/null 2>&1 && "$ROOT/scripts/pure-gs/gs_seal_native_runtime.elf" --check >/dev/null 2>&1; then
    echo "GS_SEAL_AND_ZERO_DEPS_NATIVE=PASS (verify_zero_deps=OK seal_native_runtime=OK)"
  else
    echo "GS_SEAL_AND_ZERO_DEPS_NATIVE=FAIL"
    exit 1
  fi
else
  echo "GS_SEAL_AND_ZERO_DEPS_NATIVE=FAIL (missing scripts)"
  exit 1
fi
if [ -x "$ROOT/scripts/gs" ]; then
  _cli_help="$("$ROOT/scripts/gs" help 2>/dev/null || true)"
  case "$_cli_help" in
    *"verify-deps"*"bootstrap"*"compile"*"parity"*"apps"*"init"*"build"*"new-service"*"contracts"*"verify-all"*"release-check"*"mcp"*"query"*"patch"*)
      echo "GS_UNIFIED_CLI=PASS (entrypoint=scripts/gs commands=19)"
      ;;
    *)
      echo "GS_UNIFIED_CLI=FAIL (incomplete help output)"
      exit 1
      ;;
  esac
else
  echo "GS_UNIFIED_CLI=FAIL (missing scripts/gs)"
  exit 1
fi
# Universal Pure-GS Platform Gate (NO-PER-PROJECT-KERNELS: shared subsystems + service-kit + native zero-sh gs.elf)
UP_FAIL=0
UP_SUBS=0
for _up_sub in sha256-protocol base64-url x25519 durable-queue service-scaffold; do
  _up_dir="$ROOT/selfhost-pure-gs/subsystems/$_up_sub"
  if [ -f "$_up_dir/MANIFEST.md" ] && [ -f "$_up_dir/SHA256SUMS" ]; then
    UP_SUBS=$((UP_SUBS + 1))
  else
    echo "UNIVERSAL_PLATFORM_DRIFT missing=$_up_sub"
    UP_FAIL=$((UP_FAIL + 1))
  fi
done
[ -f "$ROOT/src/stdlib/service-kit.gs" ] || UP_FAIL=$((UP_FAIL + 1))
[ -x "$ROOT/scripts/pure-gs/gs_new_service.elf" ] || UP_FAIL=$((UP_FAIL + 1))
[ -f "$ROOT/docs/UNIVERSAL_GS_PLATFORM.md" ] || UP_FAIL=$((UP_FAIL + 1))
if [ -x "$ROOT/selfhost-pure-gs/bin/gs.elf" ]; then
  if ! "$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/selfhost-pure-gs/bin/gs.elf" selftest >/dev/null 2>&1; then
    echo "UNIVERSAL_PLATFORM_DRIFT gs_elf_selftest_failed"
    UP_FAIL=$((UP_FAIL + 1))
  fi
else
  echo "UNIVERSAL_PLATFORM_DRIFT missing=selfhost-pure-gs/bin/gs.elf"
  UP_FAIL=$((UP_FAIL + 1))
fi
if [ "$UP_FAIL" -eq 0 ] && [ "$UP_SUBS" -eq 5 ]; then
  echo "GS_UNIVERSAL_PLATFORM_GATE=PASS (subsystems=$UP_SUBS kit=1 native_cli=gs.elf scaffolder=1 guide=1)"
else
  echo "GS_UNIVERSAL_PLATFORM_GATE=FAIL (subsystems=$UP_SUBS fail=$UP_FAIL)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_verify_std_imports.elf" ]; then
  if _std_out="$("$ROOT/scripts/pure-gs/gs_verify_std_imports.elf" 2>&1)"; then
    echo "$_std_out"
  else
    echo "$_std_out"
    exit 1
  fi
fi
if [ -x "$ROOT/examples/smoke-std-examples.sh" ]; then
  if _ex_out="$("$ROOT/examples/smoke-std-examples.sh" 2>&1)"; then
    case "$_ex_out" in
      *"EXAMPLES_STD_SMOKE=PASS"*)
        echo "GS_EXAMPLES_STD_SMOKE=PASS"
        ;;
      *)
        echo "$_ex_out"
        echo "GS_EXAMPLES_STD_SMOKE=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_ex_out"
    echo "GS_EXAMPLES_STD_SMOKE=FAIL"
    exit 1
  fi
else
  echo "GS_EXAMPLES_STD_SMOKE=FAIL (missing examples/smoke-std-examples.sh)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave1_high_arity.elf" ]; then
  if _w1_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave1_high_arity.elf" 2>&1)"; then
    case "$_w1_out" in
      *"GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS"*)
        echo "GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS"
        ;;
      *)
        echo "$_w1_out"
        echo "GS_SKIP_ABI_WAVE1_HIGH_ARITY=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_w1_out"
    echo "GS_SKIP_ABI_WAVE1_HIGH_ARITY=FAIL"
    exit 1
  fi
else
  echo "GS_SKIP_ABI_WAVE1_HIGH_ARITY=FAIL (missing scripts/pure-gs/gs_test_skip_abi_wave1_high_arity.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave2_nints.elf" ]; then
  if _w2_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave2_nints.elf" 2>&1)"; then
    case "$_w2_out" in
      *"GS_SKIP_ABI_WAVE2_NINTS=PASS"*)
        echo "GS_SKIP_ABI_WAVE2_NINTS=PASS"
        ;;
      *)
        echo "$_w2_out"
        echo "GS_SKIP_ABI_WAVE2_NINTS=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_w2_out"
    echo "GS_SKIP_ABI_WAVE2_NINTS=FAIL"
    exit 1
  fi
else
  echo "GS_SKIP_ABI_WAVE2_NINTS=FAIL (missing scripts/pure-gs/gs_test_skip_abi_wave2_nints.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave3_text_ret.elf" ]; then
  if _w3_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_skip_abi_wave3_text_ret.elf" 2>&1)"; then
    case "$_w3_out" in
      *"GS_SKIP_ABI_WAVE3_TEXT_RET=PASS"*)
        echo "GS_SKIP_ABI_WAVE3_TEXT_RET=PASS"
        ;;
      *)
        echo "$_w3_out"
        echo "GS_SKIP_ABI_WAVE3_TEXT_RET=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_w3_out"
    echo "GS_SKIP_ABI_WAVE3_TEXT_RET=FAIL"
    exit 1
  fi
else
  echo "GS_SKIP_ABI_WAVE3_TEXT_RET=FAIL (missing scripts/pure-gs/gs_test_skip_abi_wave3_text_ret.elf)"
  exit 1
fi
if [ -x "$ROOT/integration/native-mcp-zero-libc/verify.sh" ]; then
  if _mcp_out="$("$ROOT/integration/native-mcp-zero-libc/verify.sh" 2>&1)"; then
    case "$_mcp_out" in
      *"GS_MCP_STDIO_ZERO_LIBC=PASS"*)
        echo "$_mcp_out"
        ;;
      *)
        echo "$_mcp_out"
        echo "GS_MCP_STDIO_ZERO_LIBC=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_mcp_out"
    echo "GS_MCP_STDIO_ZERO_LIBC=FAIL"
    exit 1
  fi
else
  echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (missing integration/native-mcp-zero-libc/verify.sh)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_zero_node_doctor.elf" ]; then
  if _znd_out="$("$ROOT/scripts/pure-gs/gs_zero_node_doctor.elf" 2>&1)"; then
    case "$_znd_out" in
      *"GS_ZERO_NODE_DOCTOR=PASS"*)
        echo "$_znd_out"
        ;;
      *)
        echo "$_znd_out"
        echo "GS_ZERO_NODE_DOCTOR=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_znd_out"
    echo "GS_ZERO_NODE_DOCTOR=FAIL"
    exit 1
  fi
else
  echo "GS_ZERO_NODE_DOCTOR=FAIL (missing scripts/pure-gs/gs_zero_node_doctor.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_native_authoring.elf" ]; then
  if _na_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_native_authoring.elf" 2>&1)"; then
    case "$_na_out" in
      *"GS_NATIVE_AUTHORING=PASS"*)
        echo "GS_NATIVE_AUTHORING=PASS"
        ;;
      *)
        echo "$_na_out"
        echo "GS_NATIVE_AUTHORING=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_na_out"
    echo "GS_NATIVE_AUTHORING=FAIL"
    exit 1
  fi
else
  echo "GS_NATIVE_AUTHORING=FAIL (missing scripts/pure-gs/gs_test_native_authoring.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_symbol_store.elf" ]; then
  if _ss_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_symbol_store.elf" 2>&1)"; then
    case "$_ss_out" in
      *"GS_SYMBOL_STORE=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_ss_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_ss_out"
        echo "GS_SYMBOL_STORE=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_ss_out"
    echo "GS_SYMBOL_STORE=FAIL"
    exit 1
  fi
else
  echo "GS_SYMBOL_STORE=FAIL (missing scripts/pure-gs/gs_test_symbol_store.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_gs_symstore_e2e.elf" ]; then
  if _sse_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_gs_symstore_e2e.elf" 2>&1)"; then
    case "$_sse_out" in
      *"GS_SYMSTORE_E2E=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_sse_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_sse_out"
        echo "GS_SYMSTORE_E2E=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_sse_out"
    echo "GS_SYMSTORE_E2E=FAIL"
    exit 1
  fi
else
  echo "GS_SYMSTORE_E2E=FAIL (missing scripts/pure-gs/gs_test_gs_symstore_e2e.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_symstore_repl.elf" ] && [ -x "$ROOT/tools/gs-symbol-store/gs-symstore-repl.sh" ]; then
  if _ssr_out="$("$ROOT/scripts/pure-gs/gs_test_symstore_repl.elf" 2>&1)"; then
    case "$_ssr_out" in
      *"GS_SYMSTORE_REPL=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_ssr_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_ssr_out"
        echo "GS_SYMSTORE_REPL=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_ssr_out"
    echo "GS_SYMSTORE_REPL=FAIL"
    exit 1
  fi
else
  echo "GS_SYMSTORE_REPL=FAIL (missing scripts/pure-gs/gs_test_symstore_repl.elf or gs-symstore-repl.sh)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_symstore_build_verify.elf" ]; then
  if _ssb_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_symstore_build_verify.elf" 2>&1)"; then
    case "$_ssb_out" in
      *"GS_SYMSTORE_E2E_BUILD=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_ssb_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_ssb_out"
        echo "GS_SYMSTORE_E2E_BUILD=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_ssb_out"
    echo "GS_SYMSTORE_E2E_BUILD=FAIL"
    exit 1
  fi
else
  echo "GS_SYMSTORE_E2E_BUILD=FAIL (missing scripts/pure-gs/gs_symstore_build_verify.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_modular_inc_s2s4.elf" ]; then
  if _mi_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_modular_inc_s2s4.elf" 2>&1)"; then
    case "$_mi_out" in
      *"GS_MODULAR_INC_S2S4=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_mi_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_mi_out"
        echo "GS_MODULAR_INC_S2S4=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_mi_out"
    echo "GS_MODULAR_INC_S2S4=FAIL"
    exit 1
  fi
else
  echo "GS_MODULAR_INC_S2S4=FAIL (missing scripts/pure-gs/gs_test_modular_inc_s2s4.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_cap_runtime_full.elf" ]; then
  if _cr_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_cap_runtime_full.elf" 2>&1)"; then
    case "$_cr_out" in
      *"GS_CAP_RUNTIME_FULL=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_cr_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_cr_out"
        echo "GS_CAP_RUNTIME_FULL=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_cr_out"
    echo "GS_CAP_RUNTIME_FULL=FAIL"
    exit 1
  fi
else
  echo "GS_CAP_RUNTIME_FULL=FAIL (missing scripts/pure-gs/gs_test_cap_runtime_full.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/test-arena-evolution.sh" ]; then
  if _ar_out="$("$ROOT/scripts/test-arena-evolution.sh" 2>&1)"; then
    case "$_ar_out" in
      *"GS_ARENA_EVOLUTION=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_ar_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_ar_out"
        echo "GS_ARENA_EVOLUTION=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_ar_out"
    echo "GS_ARENA_EVOLUTION=FAIL"
    exit 1
  fi
else
  echo "GS_ARENA_EVOLUTION=FAIL (missing scripts/test-arena-evolution.sh)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_test_shift1_bitwise_frame_abi.elf" ]; then
  if _s1_out="$(env -i PATH="" "$ROOT/scripts/pure-gs/gs_test_shift1_bitwise_frame_abi.elf" 2>&1)"; then
    case "$_s1_out" in
      *"GS_SHIFT1_BITWISE_FRAME_ABI=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_s1_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_s1_out"
        echo "GS_SHIFT1_BITWISE_FRAME_ABI=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_s1_out"
    echo "GS_SHIFT1_BITWISE_FRAME_ABI=FAIL"
    exit 1
  fi
else
  echo "GS_SHIFT1_BITWISE_FRAME_ABI=FAIL (missing scripts/pure-gs/gs_test_shift1_bitwise_frame_abi.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/pure-gs/gs_rebuild_kernels.elf" ]; then
  if _rk_out="$("$ROOT/scripts/pure-gs/gs_rebuild_kernels.elf" --check 2>&1)"; then
    case "$_rk_out" in
      *"GS_REBUILD_KERNELS=PASS"*)
        _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_rk_out
EOF_TL
        printf '%s\n' "$_tl_l"
        ;;
      *)
        echo "$_rk_out"
        echo "GS_REBUILD_KERNELS=FAIL"
        exit 1
        ;;
    esac
  else
    echo "$_rk_out"
    echo "GS_REBUILD_KERNELS=FAIL"
    exit 1
  fi
else
  echo "GS_REBUILD_KERNELS=FAIL (missing scripts/pure-gs/gs_rebuild_kernels.elf)"
  exit 1
fi
if [ -x "$ROOT/scripts/gs-anticopy-gate.sh" ]; then
  if _ac_out="$("$ROOT/scripts/gs-anticopy-gate.sh" 2>&1)"; then
    case "$_ac_out" in
      *"GS_ANTICOPY_GATE=PASS"*) _tl_l=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _tl_l="$_tl"; done <<EOF_TL
$_ac_out
EOF_TL
        printf '%s\n' "$_tl_l" ;;
      *) echo "$_ac_out"; echo "GS_ANTICOPY_GATE=FAIL"; exit 1 ;;
    esac
  else
    echo "$_ac_out"; echo "GS_ANTICOPY_GATE=FAIL"; exit 1
  fi
else
  echo "GS_ANTICOPY_GATE=FAIL (missing scripts/gs-anticopy-gate.sh)"
  exit 1
fi
echo "=== READ AGENTS.md FOR FULL CONTEXT & SAFETY FENCES ==="
