// Pure-GS Zero-Libc Unified Runtime for adapters-ts-unified cluster
// Mirrors all 5 domains + 28/28 selftest checks of gs_adapters_ts_unified.c:
//   op 0: uniq_table_8 (8 distinct canonical TS adapter path IDs)
//   op 1: check_fragment_invariants (producer_id, has_flow, identity, unique_sources, all_local_evidence, has_file_node)
//   op 2: diag_reuse_decision (complete, eligible, dirty_all_empty) -> decision*1000000 + reused*100 + fallback*10 + keep_zero_set
//   op 3: is_canonical_py_path_flags (starts_slash, ends_py, len_ge4, has_backslash, has_empty_seg, has_dot_seg, has_dotdot_seg)
//   op 4: is_http_method_allowed (method_code 1..7: GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS)
//   op 5: fnv1a_step (h, byte_val) -> deterministic FNV-1a mix with 1099511628211
//   op 99: selftest() -> returns 28 iff all 28/28 parity checks pass
// Compiler: gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.

fn atu_b(v:int) -> int = (v != 0) ? 1 : 0;

// --- Domain 1: self-hash table uniqueness (8 distinct IDs) ---
fn atu_neq7(x:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  (x == a1) ? 0 : (x == a2) ? 0 : (x == a3) ? 0 : (x == a4) ? 0 :
  (x == a5) ? 0 : (x == a6) ? 0 : (x == a7) ? 0 : 1;

fn atu_uniq8(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  (atu_neq7(a0, a1, a2, a3, a4, a5, a6, a7) == 0) ? 0 :
  (atu_neq7(a1, a2, a3, a4, a5, a6, a7, a0) == 0) ? 0 :
  (atu_neq7(a2, a3, a4, a5, a6, a7, a0, a1) == 0) ? 0 :
  (atu_neq7(a3, a4, a5, a6, a7, a0, a1, a2) == 0) ? 0 :
  (atu_neq7(a4, a5, a6, a7, a0, a1, a2, a3) == 0) ? 0 :
  (atu_neq7(a5, a6, a7, a0, a1, a2, a3, a4) == 0) ? 0 :
  (a6 == a7) ? 0 : 1;

// --- Domain 2: fragment projection invariants ---
// producer_id: 1 = "typescript"; identity: 1 = "merkle"
fn atu_frag_ok(producer_id:int, has_flow:int, identity:int, unique_sources:int, all_local_evidence:int, has_file_node:int) -> int =
  (producer_id != 1) ? 0 :
  (has_flow == 0) ? 0 :
  (identity != 1) ? 0 :
  (unique_sources == 0) ? 0 :
  (all_local_evidence == 0) ? 0 :
  (has_file_node == 0) ? 0 : 1;

// --- Domain 3: diagnostic empty-result reuse state machine ---
// Packs decision*1000000 + reused*100 + fallback*10 + keep_zero_set
// decision: 1 = dependency-empty-reuse, 2 = full (fallback), 3 = full (no eligible/incomplete)
fn atu_diag_reuse(complete:int, eligible:int, dirty_all_empty:int) -> int =
  (complete == 0) ? 3000000 :
  (eligible == 0) ? 3000001 :
  (dirty_all_empty != 0) ? (1000001 + (eligible * 100)) : 2000011;

// --- Domain 4: canonical relative .py path flags ---
fn atu_py_path_ok(starts_slash:int, ends_py:int, len_ge4:int, has_backslash:int, has_empty_seg:int, has_dot_seg:int, has_dotdot_seg:int) -> int =
  (starts_slash != 0) ? 0 :
  (ends_py == 0) ? 0 :
  (len_ge4 == 0) ? 0 :
  (has_backslash != 0) ? 0 :
  (has_empty_seg != 0) ? 0 :
  (has_dot_seg != 0) ? 0 :
  (has_dotdot_seg != 0) ? 0 : 1;

// --- Domain 5: canonical HTTP method allowlist (1..7) ---
fn atu_http_ok(code:int) -> int =
  (code < 1) ? 0 : (code > 7) ? 0 : 1;

// --- Domain 6: FNV-1a 64-bit step (bit-exact XOR via ^) ---
fn atu_fnv1a_step(h:int, byte_val:int) -> int =
  (h ^ byte_val) * ((1099511 * 1000000) + 628211);

// --- Selftest: 28/28 checks matching gs_adapters_ts_unified.c ---
fn atu_selftest_a() -> int =
  ((((atu_uniq8(1, 2, 3, 4, 5, 6, 7, 8) == 1) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 1, 1, 1) == 1) ? 1 : 0)) +
   (((atu_frag_ok(2, 1, 1, 1, 1, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 0, 1, 1, 1, 1) == 0) ? 1 : 0))) +
  ((((atu_frag_ok(1, 1, 2, 1, 1, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 0, 1, 1) == 0) ? 1 : 0)) +
   (((atu_frag_ok(1, 1, 1, 1, 0, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 1, 1, 0) == 0) ? 1 : 0)));

fn atu_selftest_b1() -> int =
  (((atu_diag_reuse(1, 5, 1) == 1000501) ? 1 : 0) + ((atu_diag_reuse(1, 5, 0) == 2000011) ? 1 : 0)) +
  (((atu_diag_reuse(0, 5, 1) == 3000000) ? 1 : 0) + ((atu_diag_reuse(1, 0, 1) == 3000001) ? 1 : 0));

fn atu_selftest_b2() -> int =
  ((((atu_py_path_ok(0, 1, 1, 0, 0, 0, 0) == 1) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 0, 0) == 1) ? 1 : 0)) +
   (((atu_py_path_ok(1, 1, 1, 0, 0, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 0, 1) == 0) ? 1 : 0))) +
  ((((atu_py_path_ok(0, 1, 1, 0, 0, 0, 1) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 1, 0) == 0) ? 1 : 0)) +
   (((atu_py_path_ok(0, 1, 1, 0, 1, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 1, 0, 0, 0) == 0) ? 1 : 0))) +
  (((atu_py_path_ok(0, 0, 1, 0, 0, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0));

fn atu_selftest_c() -> int =
  (((atu_http_ok(1) == 1) ? 1 : 0) + ((atu_http_ok(2) == 1) ? 1 : 0) + ((atu_http_ok(5) == 1) ? 1 : 0)) +
  (((atu_http_ok(0) == 0) ? 1 : 0) + ((atu_http_ok(8) == 0) ? 1 : 0) + ((atu_http_ok(99) == 0) ? 1 : 0));

fn atu_selftest() -> int =
  (atu_selftest_a() + atu_selftest_b1()) + (atu_selftest_b2() + atu_selftest_c());

fn atu_dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int) -> int =
  (s0 == 1) ? atu_frag_ok(s1, s2, s3, s4, s5, s6) :
  (s0 == 2) ? atu_diag_reuse(s1, s2, s3) :
  (s0 == 3) ? atu_py_path_ok(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 4) ? atu_http_ok(s1) :
  (s0 == 5) ? atu_fnv1a_step(s1, s2) :
  (s0 == 99) ? atu_selftest() : (0 - 1);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? atu_uniq8(s1, s2, s3, s4, s5, s6, s7, s8) :
  atu_dispatch(s0, s1, s2, s3, s4, s5, s6, s7);
