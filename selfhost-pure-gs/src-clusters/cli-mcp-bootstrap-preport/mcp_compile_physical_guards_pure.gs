// Pure-GS zero-libc port of src/mcp-stdio.mjs compileNativePhysicalCode & placement guards (W71).
// Mirrors lines 1724-1765.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: variant_count(optimize) -> 8 if optimize != 0, 2 else
//   mode=2: candidate_sort_cmp(a_cost, b_cost, a_len, b_len, a_stack, b_stack) -> -1, 0, 1
//   mode=3: ranges_overlap(a, n, b, m) -> 1 if a < b+m && b < a+n, 0 else
//   mode=4: hash_matches(expected_eq) -> 1 if nonzero, 0 else
//   mode=5: cost_model_code(target_code) -> 1 thumb(0), 2 riscv(1), 3 x86(else)
//   mode=6: entry_access_align(ret_addr_bytes, stack_align) -> ret_addr_bytes or stack_align

fn variant_count(optimize:int) -> int =
  optimize != 0 ? 8 : 2;

fn candidate_sort_cmp(a_cost:int, b_cost:int, a_len:int, b_len:int, a_stack:int, b_stack:int) -> int =
  a_cost != b_cost ? (a_cost < b_cost ? -1 : 1) :
  (a_len != b_len ? (a_len < b_len ? -1 : 1) :
  (a_stack != b_stack ? (a_stack < b_stack ? -1 : 1) : 0));

fn ranges_overlap(a:int, n:int, b:int, m:int) -> int =
  (a < (b + m) && b < (a + n)) ? 1 : 0;

fn hash_matches(expected_eq:int) -> int =
  expected_eq != 0 ? 1 : 0;

fn cost_model_code(target_code:int) -> int =
  target_code == 0 ? 1 : (target_code == 1 ? 2 : 3);

fn entry_access_align(ret_addr_bytes:int, stack_align:int) -> int =
  ret_addr_bytes > 0 ? ret_addr_bytes : stack_align;

fn selftest() -> int =
  variant_count(1) != 8 ? 1 :
  (variant_count(0) != 2 ? 2 :
  (candidate_sort_cmp(5, 8, 99, 1, 99, 1) != -1 ? 3 :
  (candidate_sort_cmp(5, 5, 10, 12, 9, 1) != -1 ? 4 :
  (candidate_sort_cmp(5, 5, 10, 10, 8, 4) != 1 ? 5 :
  (candidate_sort_cmp(5, 5, 10, 10, 4, 4) != 0 ? 6 :
  (ranges_overlap(100, 16, 115, 8) != 1 ? 7 :
  (ranges_overlap(100, 16, 116, 8) != 0 ? 8 :
  (hash_matches(1) != 1 ? 9 :
  (cost_model_code(0) != 1 ? 10 :
  (cost_model_code(1) != 2 ? 11 :
  (entry_access_align(0, 8) != 8 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? variant_count(a) :
  (mode == 2 ? candidate_sort_cmp(a, b, c, d, e, f) :
  (mode == 3 ? ranges_overlap(a, b, c, d) :
  (mode == 4 ? hash_matches(a) :
  (mode == 5 ? cost_model_code(a) :
  (mode == 6 ? entry_access_align(a, b) : -99))))));
