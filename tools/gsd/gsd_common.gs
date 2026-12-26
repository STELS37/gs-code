// tools/gsd/gsd_common.gs — Canonical shared primitives across tools/gsd/.
// Native import, zero --dep, zero std/ edits.

fn class_bpf_len(cid:int) -> int =
  cid == 1 ? 18 :
  cid == 2 ? 24 :
  cid == 3 ? 28 :
  cid == 4 ? 26 :
  cid == 5 ? 22 :
  0;
fn class_min_mask(cid:int) -> int =
  cid == 1 ? 39 :
  cid == 2 ? 103 :
  cid == 3 ? 103 :
  cid == 4 ? 103 :
  cid == 5 ? 43 :
  0 - 1;
effect(mmap) fn compute_tree_head(b:int) -> int =
  iterate(fold_head_step, 64, 1469598103934665603, b);
effect(mmap, clock_gettime) fn now_sec(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 56000) in
  rd_u64(b + (_r & 0), 56000);
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;
effect(mmap) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);
effect(mmap) fn reset_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, 0) in
  let b2 = wr_u64(b1, 512 + sh * 8, 0) in
  acc + (b2 & 0);
effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);
effect(mmap) fn zero_sh_step(i:int, acc:int, b:int) -> int =
  let _w = buf_set_byte(b, 256 + i, 0) in
  acc + (_w & 0);
