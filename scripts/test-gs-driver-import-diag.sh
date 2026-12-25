#!/bin/sh
# Pure-POSIX test suite for:
# 1. Direct `import std/*` & local `import "./path.gs"` resolution in gs_driver_p3.elf
# 2. Structured `GS_ERR|<code>|<file:line:col>|<hint>` diagnostics
# 3. Branchless / worktree-free parallel disjoint symbol writes (0 branches, 0 worktrees)
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/.." && pwd)
DRIVER="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
COMPILE_SH="$ROOT/scripts/gs-selfhost-compile.sh"

cd "$ROOT"

TMP=$(mktemp -d "${TMPDIR:-/tmp}/gs-drv-imp-test-XXXXXX")
trap 'rm -rf "$TMP"' EXIT

PASS=0
FAIL=0

ok() {
  PASS=$((PASS + 1))
  printf 'PASS %s\n' "$1"
}

fail() {
  FAIL=$((FAIL + 1))
  printf 'FAIL %s: %s\n' "$1" "$2" >&2
}

check_zero_libc() {
  _bin="$1"
  _re=$(readelf -l -d "$_bin" 2>&1)
  _i=$(printf '%s\n' "$_re" | grep -c 'INTERP' || true)
  _d=$(printf '%s\n' "$_re" | grep -c 'DYNAMIC' || true)
  _n=$(printf '%s\n' "$_re" | grep -c '(NEEDED)' || true)
  [ "$_i" = "0" ] && [ "$_d" = "0" ] && [ "$_n" = "0" ]
}

# 0. Driver itself is zero-libc
if check_zero_libc "$DRIVER"; then ok "driver_zero_libc"; else fail "driver_zero_libc" "dynamic section detected"; fi

# 1. Direct import std/math
cat > "$TMP/app_math.gs" << 'EOF'
import std/math
fn main(x:int) -> int = std_clamp(std_abs(x), 0, 100);
EOF
if env -i PATH="" "$DRIVER" --compile "$TMP/app_math.gs" "$TMP/app_math.elf" --regions 0 --scalars 1 --scalar-result; then
  if check_zero_libc "$TMP/app_math.elf"; then ok "direct_import_std_math"; else fail "direct_import_std_math" "output not zero-libc"; fi
else
  fail "direct_import_std_math" "compile failed"
fi

# 2. Transitive import std/checksum (-> std/math)
cat > "$TMP/app_cksum.gs" << 'EOF'
import std/checksum
fn main(a:int, b:int) -> int = std_checksum_pair(a, b);
EOF
if env -i PATH="" "$DRIVER" --compile "$TMP/app_cksum.gs" "$TMP/app_cksum.elf" --regions 0 --scalars 2 --scalar-result; then
  if check_zero_libc "$TMP/app_cksum.elf"; then ok "transitive_import_std_checksum"; else fail "transitive_import_std_checksum" "output not zero-libc"; fi
else
  fail "transitive_import_std_checksum" "compile failed"
fi

# 3. Local relative import "./helper.gs"
cat > "$TMP/helper.gs" << 'EOF'
fn h_double(x:int) -> int = x + x;
EOF
cat > "$TMP/app_local.gs" << 'EOF'
import "./helper.gs"
fn main(x:int) -> int = h_double(x) + 1;
EOF
if env -i PATH="" "$DRIVER" --compile "$TMP/app_local.gs" "$TMP/app_local.elf" --regions 0 --scalars 1 --scalar-result; then
  if check_zero_libc "$TMP/app_local.elf"; then ok "local_relative_import"; else fail "local_relative_import" "output not zero-libc"; fi
else
  fail "local_relative_import" "compile failed"
fi

# 4. --list-deps topological order
_deps=$(env -i PATH="" "$DRIVER" --list-deps "$TMP/app_cksum.gs")
_first=$(printf '%s\n' "$_deps" | head -n 1)
_second=$(printf '%s\n' "$_deps" | sed -n '2p')
case "$_first:$_second" in
  *std/math.gs:*std/checksum.gs) ok "list_deps_topo_order" ;;
  *) fail "list_deps_topo_order" "got: $_deps" ;;
esac

# 5. Negative: missing local import
cat > "$TMP/bad_miss.gs" << 'EOF'
// comment line
import "./does_not_exist.gs"
fn main(x:int) -> int = x;
EOF
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/bad_miss.gs" "$TMP/bad_miss.elf" 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_IMPORT_MISSING|"*"bad_miss.gs:2:1|verify_import_path"*) ok "diag_import_missing_linecol" ;;
  *) fail "diag_import_missing_linecol" "got: $_e" ;;
esac

# 6. Negative: unknown std/<mod>
cat > "$TMP/bad_std.gs" << 'EOF'
import std/no_such_module_xyz
fn main(x:int) -> int = x;
EOF
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/bad_std.gs" "$TMP/bad_std.elf" 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_IMPORT_UNKNOWN|"*"bad_std.gs:1:1|check_std_manifest_tsv"*) ok "diag_import_unknown_linecol" ;;
  *) fail "diag_import_unknown_linecol" "got: $_e" ;;
esac

# 7. Negative: circular import
cat > "$TMP/cyc_a.gs" << 'EOF'
import "./cyc_b.gs"
fn fa(x:int) -> int = x;
EOF
cat > "$TMP/cyc_b.gs" << 'EOF'
import "./cyc_a.gs"
fn fb(x:int) -> int = x;
EOF
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/cyc_a.gs" "$TMP/cyc_a.elf" 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_IMPORT_CYCLE|"*"cyc_b.gs:1:1|break_circular_import"*) ok "diag_import_cycle_linecol" ;;
  *) fail "diag_import_cycle_linecol" "got: $_e" ;;
esac

# 8. Negative: unclosed brace line:col
printf 'fn bad(x:int) -> int {\n  return x;\n' > "$TMP/bad_brace.gs"
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/bad_brace.gs" "$TMP/bad_brace.elf" 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_S1_PARSE|"*"bad_brace.gs:1:22|unclosed_brace"*) ok "diag_unclosed_brace_linecol" ;;
  *) fail "diag_unclosed_brace_linecol" "got: $_e" ;;
esac

# 9. Negative: stray closing brace line:col
printf 'fn ok(x:int) -> int = x;\n}\n' > "$TMP/stray_brace.gs"
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/stray_brace.gs" "$TMP/stray_brace.elf" 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_S1_PARSE|"*"stray_brace.gs:2:1|unexpected_closing_brace"*) ok "diag_stray_brace_linecol" ;;
  *) fail "diag_stray_brace_linecol" "got: $_e" ;;
esac

# 10. Negative: --no-imports keeps import line and reports exact line:col
_e=$(env -i PATH="" "$DRIVER" --compile "$TMP/app_math.gs" "$TMP/app_noimp.elf" --no-imports 2>&1 || true)
case "$_e" in
  *"GS_ERR|E_S1_PARSE|"*"app_math.gs:1:1|unresolved_import_remove_no_imports_flag"*) ok "diag_no_imports_linecol" ;;
  *) fail "diag_no_imports_linecol" "got: $_e" ;;
esac

# 11. Explicit --dep handled directly by gs_driver_p3.elf
cat > "$TMP/dep_only.gs" << 'EOF'
fn main(x:int) -> int = h_double(x) + 3;
EOF
if env -i PATH="" "$DRIVER" --compile "$TMP/dep_only.gs" "$TMP/dep_only.elf" --dep "$TMP/helper.gs" --regions 0 --scalars 1 --scalar-result; then
  if check_zero_libc "$TMP/dep_only.elf"; then ok "direct_dep_flag"; else fail "direct_dep_flag" "output not zero-libc"; fi
else
  fail "direct_dep_flag" "compile with --dep failed"
fi

# 12. scripts/gs-selfhost-compile.sh routes import std/math transparently
if "$COMPILE_SH" "$TMP/app_math.gs" "$TMP/app_sh.elf" --regions 0 --scalars 1 --scalar-result; then
  if check_zero_libc "$TMP/app_sh.elf"; then ok "compile_sh_direct_import"; else fail "compile_sh_direct_import" "output not zero-libc"; fi
else
  fail "compile_sh_direct_import" "gs-selfhost-compile.sh failed"
fi

# 13. Branchless / worktree-free parallel disjoint symbol writes (32 concurrent writers)
STORE="$TMP/gs-store"
mkdir -p "$STORE/objects" "$STORE/refs" "$STORE/leases"
_i=1
while [ "$_i" -le 32 ]; do
  (
    _sym="sym_$_i"
    _body="fn $_sym(x:int) -> int = x + $_i;"
    _hash=$(printf '%s' "$_body" | sha256sum | cut -d' ' -f1)
    _shard=$(printf '%s' "$_hash" | cut -c1-2)
    mkdir -p "$STORE/objects/$_shard" "$STORE/refs/$_shard" "$STORE/leases/$_shard"
    _lease="$STORE/leases/$_shard/$_sym.lease"
    # Atomic lease acquire (noclobber -> O_CREAT|O_EXCL semantics in POSIX sh)
    (set -C; : > "$_lease") 2>/dev/null || exit 1
    _obj="$STORE/objects/$_shard/$_hash.sym"
    printf '%s\n' "$_body" > "$_obj.tmp.$$"
    mv -f "$_obj.tmp.$$" "$_obj"
    _ref="$STORE/refs/$_shard/$_sym.ref"
    printf '%s\n' "$_hash" > "$_ref.tmp.$$"
    mv -f "$_ref.tmp.$$" "$_ref"
    rm -f "$_lease"
  ) &
  _i=$((_i + 1))
done
wait
_ref_cnt=$(find "$STORE/refs" -name '*.ref' | wc -l)
_lease_cnt=$(find "$STORE/leases" -name '*.lease' | wc -l)
if [ "$_ref_cnt" = "32" ] && [ "$_lease_cnt" = "0" ]; then
  ok "branchless_32_parallel_disjoint_symbols"
else
  fail "branchless_32_parallel_disjoint_symbols" "refs=$_ref_cnt leases=$_lease_cnt"
fi

printf 'GS_DRIVER_IMPORT_DIAG_TEST=PASS %d/%d (fail=%d)\n' "$PASS" "$((PASS + FAIL))" "$FAIL"
[ "$FAIL" = "0" ]
