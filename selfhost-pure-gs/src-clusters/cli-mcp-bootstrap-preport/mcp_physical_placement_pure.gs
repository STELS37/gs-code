// Pure-GS zero-libc port of src/mcp-stdio.mjs physical placement & aliasing verifier (W52).
// Mirrors checkNativePhysicalPlacement (lines 1758-1781).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: ranges_overlap(a, n, b, m) -> 1 overlap, 0 disjoint
//   mode=2: stack_align_ok(stack_top, align, entry_offset, addr_bits) -> 1 ok, 0 reject
//   mode=3: ret_addr_ok(stack_top, ret_bytes, code_base, code_len, cell_addr, cell_len) -> 1 ok, 0 alias/invalid
//   mode=4: stack_region_ok(stack_top, stack_bytes, code_base, code_len, cell_addr, cell_len) -> 1 ok, 0 alias/invalid
//   mode=5: code_cell_disjoint(code_base, code_len, cell_addr, cell_len) -> 1 disjoint, 0 alias/invalid

fn ranges_overlap(a:int, n:int, b:int, m:int) -> int =
  (n <= 0 || m <= 0) ? 0 : ((a < b + m && b < a + n) ? 1 : 0);

fn stack_align_ok(stack_top:int, align:int, entry_offset:int, addr_bits:int) -> int =
  (stack_top < 0 || align < 1 || entry_offset < 0 || entry_offset >= align || addr_bits < 1 || addr_bits > 62) ? 0 :
  ((stack_top % align == entry_offset) ? 1 : 0);

fn ret_addr_ok(stack_top:int, ret_bytes:int, code_base:int, code_len:int, cell_addr:int, cell_len:int) -> int =
  (stack_top < 0 || ret_bytes < 0 || code_len < 0 || cell_len < 0) ? 0 :
  (ret_bytes == 0 ? 1 :
    ((ranges_overlap(stack_top, ret_bytes, code_base, code_len) == 0 &&
      ranges_overlap(stack_top, ret_bytes, cell_addr, cell_len) == 0) ? 1 : 0));

fn stack_region_ok(stack_top:int, stack_bytes:int, code_base:int, code_len:int, cell_addr:int, cell_len:int) -> int =
  (stack_top < 0 || stack_bytes < 0 || code_len < 0 || cell_len < 0 || stack_top < stack_bytes) ? 0 :
  (stack_bytes == 0 ? 1 :
    let bottom = stack_top - stack_bytes in
    ((ranges_overlap(bottom, stack_bytes, code_base, code_len) == 0 &&
      ranges_overlap(bottom, stack_bytes, cell_addr, cell_len) == 0) ? 1 : 0));

fn code_cell_disjoint(code_base:int, code_len:int, cell_addr:int, cell_len:int) -> int =
  (code_len < 0 || cell_len < 0) ? 0 :
  (ranges_overlap(code_base, code_len, cell_addr, cell_len) == 0 ? 1 : 0);

fn selftest() -> int =
  ranges_overlap(100, 10, 109, 5) != 1 ? 1 :
  (ranges_overlap(100, 10, 110, 5) != 0 ? 2 :
  (ranges_overlap(100, 0, 100, 10) != 0 ? 3 :
  (stack_align_ok(4096, 8, 0, 32) != 1 ? 4 :
  (stack_align_ok(4092, 8, 0, 32) != 0 ? 5 :
  (stack_align_ok(4092, 8, 4, 32) != 1 ? 6 :
  (ret_addr_ok(4096, 4, 0, 100, 200, 4) != 1 ? 7 :
  (ret_addr_ok(98, 4, 0, 100, 200, 4) != 0 ? 8 :
  (stack_region_ok(4096, 64, 0, 100, 200, 4) != 1 ? 9 :
  (stack_region_ok(64, 128, 0, 100, 200, 4) != 0 ? 10 :
  (stack_region_ok(120, 64, 0, 100, 200, 4) != 0 ? 11 :
  (code_cell_disjoint(0, 100, 100, 4) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? ranges_overlap(a, b, c, d) :
  (mode == 2 ? stack_align_ok(a, b, c, d) :
  (mode == 3 ? ret_addr_ok(a, b, c, d, e, f) :
  (mode == 4 ? stack_region_ok(a, b, c, d, e, f) :
  (mode == 5 ? code_cell_disjoint(a, b, c, d) : -99)))));
