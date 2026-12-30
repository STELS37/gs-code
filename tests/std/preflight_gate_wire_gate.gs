// tests/std/preflight_gate_wire_gate.gs — Self-test gate for std/preflight_gate_wire.gs
import "std/preflight_gate_wire.gs"

/// Write four bytes into anonymous test page at offset.
effect(mmap)
fn pfg1g_w4(p: int, off: int, a: int, b: int, c: int, d: int) -> int =
  let _0 = buf_set_byte(p, off, a) in
  let _1 = buf_set_byte(p, off + 1, b) in
  let _2 = buf_set_byte(p, off + 2, c) in
  buf_set_byte(p, off + 3, d);

/// Write clean GS sample into page and return length.
effect(mmap)
fn pfg1g_load_gs_clean(p: int) -> int =
  let s0 = pfg1g_w4(p, 0, 47, 47, 47, 32) in
  let s1 = pfg1g_w4(p, 4, 100, 49, 10, 102) in
  let s2 = pfg1g_w4(p, 8, 110, 32, 97, 40) in
  let s3 = pfg1g_w4(p, 12, 120, 44, 121, 41) in
  let s4 = pfg1g_w4(p, 16, 61, 120, 59, 10) in
  let s5 = pfg1g_w4(p, 20, 47, 47, 47, 32) in
  let s6 = pfg1g_w4(p, 24, 100, 50, 10, 112) in
  let s7 = pfg1g_w4(p, 28, 117, 98, 32, 102) in
  let s8 = pfg1g_w4(p, 32, 110, 32, 98, 40) in
  let s9 = pfg1g_w4(p, 36, 97, 44, 98, 44) in
  let s10 = pfg1g_w4(p, 40, 99, 44, 100, 44) in
  let s11 = pfg1g_w4(p, 44, 101, 44, 102, 41) in
  let s12 = pfg1g_w4(p, 48, 61, 105, 116, 101) in
  let s13 = pfg1g_w4(p, 52, 114, 97, 116, 101) in
  let s14 = pfg1g_w4(p, 56, 40, 103, 44, 49) in
  let s15 = pfg1g_w4(p, 60, 44, 50, 44, 51) in
  let s16 = pfg1g_w4(p, 64, 44, 52, 44, 53) in
  let s17 = pfg1g_w4(p, 68, 41, 59, 10, 0) in
  71;

/// Write regressing GS sample into page and return length.
effect(mmap)
fn pfg1g_load_gs_bad(p: int) -> int =
  let s0 = pfg1g_w4(p, 0, 112, 117, 98, 32) in
  let s1 = pfg1g_w4(p, 4, 102, 110, 32, 98) in
  let s2 = pfg1g_w4(p, 8, 97, 100, 40, 97) in
  let s3 = pfg1g_w4(p, 12, 44, 98, 44, 99) in
  let s4 = pfg1g_w4(p, 16, 44, 100, 44, 101) in
  let s5 = pfg1g_w4(p, 20, 44, 102, 44, 103) in
  let s6 = pfg1g_w4(p, 24, 41, 61, 105, 116) in
  let s7 = pfg1g_w4(p, 28, 101, 114, 97, 116) in
  let s8 = pfg1g_w4(p, 32, 101, 40, 104, 44) in
  let s9 = pfg1g_w4(p, 36, 49, 44, 50, 44) in
  let s10 = pfg1g_w4(p, 40, 51, 44, 52, 44) in
  let s11 = pfg1g_w4(p, 44, 53, 44, 54, 41) in
  let s12 = pfg1g_w4(p, 48, 59, 10, 0, 0) in
  50;

/// Write clean 3-column TSV sample into page and return length.
effect(mmap)
fn pfg1g_load_tsv_clean(p: int) -> int =
  let s0 = pfg1g_w4(p, 0, 35, 32, 104, 10) in
  let s1 = pfg1g_w4(p, 4, 97, 9, 98, 9) in
  let s2 = pfg1g_w4(p, 8, 99, 10, 100, 9) in
  let s3 = pfg1g_w4(p, 12, 101, 9, 102, 10) in
  16;

/// Write bad 3-column TSV sample into page and return length.
effect(mmap)
fn pfg1g_load_tsv_bad(p: int) -> int =
  let s0 = pfg1g_w4(p, 0, 35, 32, 104, 10) in
  let s1 = pfg1g_w4(p, 4, 97, 9, 98, 9) in
  let s2 = pfg1g_w4(p, 8, 99, 10, 97, 9) in
  let s3 = pfg1g_w4(p, 12, 120, 9, 121, 10) in
  let s4 = pfg1g_w4(p, 16, 122, 9, 119, 10) in
  20;

/// Verify clean GS sample passes arity and doc checks.
effect(mmap)
fn pfg1g_t1(p: int) -> int =
  let n = pfg1g_load_gs_clean(p) in
  let r = pfg1_scan_gs_buf(p, n) in
  (pfg1_res_fn_gt6(r) == 0 && pfg1_res_iter_gt6(r) == 0 && pfg1_res_undoc(r) == 0 && pfg1_res_fn_total(r) == 2 && pfg1_res_ok(r) == 1) ? 1 : 0;

/// Verify bad GS sample catches fn_gt6, iter_gt6, and undoc.
effect(mmap)
fn pfg1g_t2(p: int) -> int =
  let n = pfg1g_load_gs_bad(p) in
  let r = pfg1_scan_gs_buf(p, n) in
  (pfg1_res_fn_gt6(r) == 1 && pfg1_res_iter_gt6(r) == 1 && pfg1_res_undoc(r) == 1 && pfg1_res_fn_total(r) == 1 && pfg1_res_ok(r) == 0) ? 1 : 0;

/// Verify clean 3-column TSV sample passes column and dup checks.
effect(mmap)
fn pfg1g_t3(p: int) -> int =
  let n = pfg1g_load_tsv_clean(p) in
  let r = pfg1_tsv_check_buf(p, n, 3) in
  (pfg1_tsv_bad_cols(r) == 0 && pfg1_tsv_dup_keys(r) == 0 && pfg1_tsv_rows(r) == 2 && pfg1_tsv_ok(r) == 1) ? 1 : 0;

/// Verify bad 3-column TSV sample catches bad_cols and dup_keys.
effect(mmap)
fn pfg1g_t4(p: int) -> int =
  let n = pfg1g_load_tsv_bad(p) in
  let r = pfg1_tsv_check_buf(p, n, 3) in
  (pfg1_tsv_bad_cols(r) == 1 && pfg1_tsv_dup_keys(r) == 1 && pfg1_tsv_rows(r) == 3 && pfg1_tsv_ok(r) == 0) ? 1 : 0;

/// Run all preflight gate self-tests and return 0 on full pass.
effect(mmap)
fn main() -> int =
  let p = sys_mmap_rw(4096) in
  let t1 = pfg1g_t1(p) in
  let t2 = pfg1g_t2(p) in
  let t3 = pfg1g_t3(p) in
  let t4 = pfg1g_t4(p) in
  let t5 = (pfg1_preflight_ok(0, 0) == 1 && pfg1_preflight_ok(1, 0) == 0 && pfg1_preflight_ok(0, 1) == 0) ? 1 : 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1 && t5 == 1) ? 0 : 1;
