// Pure-GS zero-libc port of src/mcp-stdio.mjs checkNativePhysicalPlacement stack guards (W72).
// Mirrors lines 1765-1780.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: stack_top_ok(stack_top, max_addr, stack_align, entry_offset) -> 1 valid, 0 invalid
//   mode=2: stack_bottom(stack_top, stack_bytes) -> stack_top - stack_bytes or -1 if underflow
//   mode=3: ret_addr_is_ram(r_is_ram, w_is_ram) -> 1 if both nonzero, 0 else
//   mode=4: ret_addr_alias_free(cell_overlap, code_overlap) -> 1 if both zero, 0 else
//   mode=5: stack_alias_free(code_overlap, cell_overlap) -> 1 if both zero, 0 else
//   mode=6: needs_stack_read_check(stack_bytes, stack_reads) -> 1 if both nonzero, 0 else

fn stack_top_ok(stack_top:int, max_addr:int, stack_align:int, entry_offset:int) -> int =
  (stack_top >= 0 && stack_top <= max_addr && stack_align > 0 && (stack_top % stack_align) == entry_offset) ? 1 : 0;

fn stack_bottom(stack_top:int, stack_bytes:int) -> int =
  (stack_bytes >= 0 && stack_bytes <= stack_top) ? (stack_top - stack_bytes) : -1;

fn ret_addr_is_ram(r_is_ram:int, w_is_ram:int) -> int =
  (r_is_ram != 0 && w_is_ram != 0) ? 1 : 0;

fn ret_addr_alias_free(cell_overlap:int, code_overlap:int) -> int =
  (cell_overlap == 0 && code_overlap == 0) ? 1 : 0;

fn stack_alias_free(code_overlap:int, cell_overlap:int) -> int =
  (code_overlap == 0 && cell_overlap == 0) ? 1 : 0;

fn needs_stack_read_check(stack_bytes:int, stack_reads:int) -> int =
  (stack_bytes != 0 && stack_reads != 0) ? 1 : 0;

fn selftest() -> int =
  stack_top_ok(4096, 65536, 8, 0) != 1 ? 1 :
  (stack_top_ok(4092, 65536, 8, 4) != 1 ? 2 :
  (stack_top_ok(4093, 65536, 8, 0) != 0 ? 3 :
  (stack_top_ok(70000, 65536, 8, 0) != 0 ? 4 :
  (stack_bottom(4096, 64) != 4032 ? 5 :
  (stack_bottom(32, 64) != -1 ? 6 :
  (ret_addr_is_ram(1, 1) != 1 ? 7 :
  (ret_addr_is_ram(1, 0) != 0 ? 8 :
  (ret_addr_alias_free(0, 0) != 1 ? 9 :
  (ret_addr_alias_free(1, 0) != 0 ? 10 :
  (stack_alias_free(0, 1) != 0 ? 11 :
  (needs_stack_read_check(16, 2) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? stack_top_ok(a, b, c, d) :
  (mode == 2 ? stack_bottom(a, b) :
  (mode == 3 ? ret_addr_is_ram(a, b) :
  (mode == 4 ? ret_addr_alias_free(a, b) :
  (mode == 5 ? stack_alias_free(a, b) :
  (mode == 6 ? needs_stack_read_check(a, b) : -99))))));
