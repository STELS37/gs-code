// Pure-GS zero-libc port of src/mcp-stdio.mjs createPhysicalEmitter Thumb-2 guards (W69).
// Mirrors lines 1642-1664.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: page_base_4k(addr) -> (addr / 4096) * 4096
//   mode=2: page_offset_4k(addr) -> addr - page_base_4k(addr)
//   mode=3: thumb_access_hw0(read_flag, ptr_reg) -> (read ? 0xf8d0 : 0xf8c0) | ptr_reg
//   mode=4: thumb_access_hw1(r, offset) -> (r << 12) | offset
//   mode=5: thumb_dst_choice(is_result, avail0, dies_a, has_b, dies_b) -> 0 r0, 1 ra, 2 rb, 3 acquire
//   mode=6: thumb_frame_cost(instructions, stack_reads, stack_writes) -> sum

fn page_base_4k(addr:int) -> int =
  (addr / 4096) * 4096;

fn page_offset_4k(addr:int) -> int =
  addr - page_base_4k(addr);

fn thumb_access_hw0(read_flag:int, ptr_reg:int) -> int =
  (read_flag != 0 ? 63696 : 63680) + (ptr_reg % 16);

fn thumb_access_hw1(r:int, offset:int) -> int =
  ((r % 16) * 4096) + (offset % 4096);

fn thumb_dst_choice(is_result:int, avail0:int, dies_a:int, has_b:int, dies_b:int) -> int =
  (is_result != 0 && avail0 != 0) ? 0 :
  (dies_a != 0 ? 1 :
  ((has_b != 0 && dies_b != 0) ? 2 : 3));

fn thumb_frame_cost(instructions:int, stack_reads:int, stack_writes:int) -> int =
  instructions + stack_reads + stack_writes;

fn selftest() -> int =
  page_base_4k(10000) != 8192 ? 1 :
  (page_offset_4k(10000) != 1808 ? 2 :
  (thumb_access_hw0(1, 3) != 63699 ? 3 :
  (thumb_access_hw0(0, 12) != 63692 ? 4 :
  (thumb_access_hw1(2, 16) != 8208 ? 5 :
  (thumb_dst_choice(1, 1, 1, 1, 1) != 0 ? 6 :
  (thumb_dst_choice(1, 0, 1, 1, 1) != 1 ? 7 :
  (thumb_dst_choice(0, 1, 0, 1, 1) != 2 ? 8 :
  (thumb_dst_choice(0, 1, 0, 0, 1) != 3 ? 9 :
  (thumb_dst_choice(0, 1, 0, 1, 0) != 3 ? 10 :
  (thumb_frame_cost(10, 2, 3) != 15 ? 11 :
  (page_offset_4k(4096) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? page_base_4k(a) :
  (mode == 2 ? page_offset_4k(a) :
  (mode == 3 ? thumb_access_hw0(a, b) :
  (mode == 4 ? thumb_access_hw1(a, b) :
  (mode == 5 ? thumb_dst_choice(a, b, c, d, e) :
  (mode == 6 ? thumb_frame_cost(a, b, c) : -99))))));
