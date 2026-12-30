// Standalone deterministic gate for tools/gs-canon/gs_direct_typed_argv_core.gs (gdtac_*).
import "tools/gs-canon/gs_direct_typed_argv_core.gs"

/// Writes 4 ASCII bytes at buf[off..off+4).
effect(mmap) fn gdtacg_put4(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let _w0 = gdtac_wb(b, off + 0, c0) in
  let _w1 = gdtac_wb(b, off + 1, c1) in
  let _w2 = gdtac_wb(b, off + 2, c2) in
  let _w3 = gdtac_wb(b, off + 3, c3) in
  4;

/// Verifies known tool-head tokens and explicit unknown rejection.
effect(mmap) fn gdtacg_test_tools(b:int) -> int =
  gdtac_exec_permitted() != 0 ? 1 :
  gdtac_check_limit(10, 16) != 0 ? 2 :
  gdtac_check_limit(17, 16) != -1 ? 3 :
  let _s1 = gdtacg_put4(b, 0, 64, 71, 83, 95) in
  let _s2 = gdtacg_put4(b, 4, 83, 69, 69, 68) in
  let _s3 = gdtac_wb(b, 8, 64) in
  gdtac_classify_tok(b, 0, 9, 64) != 1 ? 4 :
  let _c = gdtacg_put4(b, 16, 64, 99, 97, 116) in
  gdtac_classify_tok(b, 16, 4, 64) != 2 ? 5 :
  let _p1 = gdtacg_put4(b, 24, 64, 99, 97, 112) in
  let _p2 = gdtacg_put4(b, 28, 116, 117, 114, 101) in
  gdtac_classify_tok(b, 24, 8, 64) != 4 ? 6 :
  let _u = gdtacg_put4(b, 40, 45, 45, 120, 121) in
  gdtac_classify_tok(b, 40, 4, 64) != 0 ? 7 : 0;

/// Verifies known compiler/bundle flags and stateful next-token role transitions.
effect(mmap) fn gdtacg_test_flags(b:int) -> int =
  let _d1 = gdtacg_put4(b, 0, 45, 45, 100, 101) in
  let _d2 = gdtacg_put4(b, 4, 116, 45, 99, 111) in
  let _d3 = gdtacg_put4(b, 8, 109, 112, 105, 108) in
  let _d4 = gdtac_wb(b, 12, 101) in
  let r0 = gdtac_step_role(b, 0, 13, 64, 0) in
  r0 != 10 ? 11 :
  let s1 = gdtac_next_state(0, r0) in
  s1 != 1 ? 12 :
  gdtac_step_role(b, 0, 3, 64, s1) != 40 ? 13 :
  let s2 = gdtac_next_state(s1, 40) in
  s2 != 2 ? 14 :
  gdtac_step_role(b, 0, 3, 64, s2) != 41 ? 15 :
  let _dp1 = gdtacg_put4(b, 16, 45, 45, 100, 101) in
  let _dp2 = gdtac_wb(b, 20, 112) in
  let rd = gdtac_step_role(b, 16, 5, 64, 0) in
  rd != 20 ? 16 :
  gdtac_next_state(0, rd) != 3 ? 17 :
  gdtac_step_role(b, 16, 5, 64, 3) != 42 ? 18 :
  let _cl1 = gdtacg_put4(b, 24, 45, 45, 99, 108) in
  let _cl2 = gdtac_wb(b, 28, 105) in
  gdtac_classify_tok(b, 24, 5, 64) != 21 ? 19 :
  let _bn1 = gdtacg_put4(b, 32, 45, 45, 98, 117) in
  let _bn2 = gdtacg_put4(b, 36, 110, 100, 108, 101) in
  gdtac_classify_tok(b, 32, 8, 64) != 11 ? 20 : 0;

/// Runs all GS-QA-DIRECT-TYPED-ARGV-SHARED-CORE gate checks.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(4096) in
  let r1 = gdtacg_test_tools(b) in
  r1 != 0 ? r1 : gdtacg_test_flags(b);
