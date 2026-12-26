// Pure-GS zero-libc Bump-Arena Runtime Prelude (Layer-1 compiler ergonomics).
// Eliminates manual mmap offset bookkeeping across CLI tools, servers, and gates.
// Header layout (first 64 bytes of mmap region):
//   off  0: cap (u64)         — total arena capacity in bytes
//   off  8: pos (u64)         — current bump cursor (starts at 64, 8-byte aligned)
//   off 16: alloc_count (u64) — number of successful allocations
//   off 24: hwm (u64)         — high-water mark (preserved across arena_reset)

fn ar_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn ar_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn ar_rd_u64(b:int, off:int) -> int =
  ar_rd_u32(b, off) + (ar_rd_u32(b, off + 4) << 32);

fn ar_wr_u64(b:int, off:int, v:int) -> int =
  ar_wr_u32(b, off, v & 4294967295) + ar_wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn ar_align8(n:int) -> int = (n + 7) & (0 - 8);

effect(mmap)
fn arena_init(cap:int) -> int =
  cap < 64 ? 0 :
  let a = sys_mmap_rw(cap) in
  a <= 0 ? 0 :
  let w0 = ar_wr_u64(a, 0, cap) in
  let w1 = ar_wr_u64(a, 8, 64) in
  let w2 = ar_wr_u64(a, 16, 0) in
  let w3 = ar_wr_u64(a, 24, 64) in
  a + (w0 + w1 + w2 + w3) * 0;

fn arena_cap(a:int) -> int = a <= 0 ? 0 : ar_rd_u64(a, 0);
fn arena_used(a:int) -> int = a <= 0 ? 0 : ar_rd_u64(a, 8);
fn arena_allocs(a:int) -> int = a <= 0 ? 0 : ar_rd_u64(a, 16);
fn arena_hwm(a:int) -> int = a <= 0 ? 0 : ar_rd_u64(a, 24);

fn arena_alloc(a:int, n:int) -> int =
  a <= 0 || n <= 0 ? 0 :
  let cap = ar_rd_u64(a, 0) in
  let pos = ar_rd_u64(a, 8) in
  let need = ar_align8(n) in
  let next = pos + need in
  next > cap || next < pos ? 0 :
  let w1 = ar_wr_u64(a, 8, next) in
  let cnt = ar_rd_u64(a, 16) in
  let w2 = ar_wr_u64(a, 16, cnt + 1) in
  let hwm = ar_rd_u64(a, 24) in
  let w3 = next > hwm ? ar_wr_u64(a, 24, next) : 0 in
  (a + pos) + (w1 + w2 + w3) * 0;

fn arena_reset(a:int) -> int =
  a <= 0 ? 0 :
  let w1 = ar_wr_u64(a, 8, 64) in
  64 + w1 * 0;

fn ar_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + buf_set_byte(dst, i, buf_byte(src, i));

fn arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(ar_copy_step, n, 0, dst, src);
