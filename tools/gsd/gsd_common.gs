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

effect(mmap)
fn wr_c_pack8(out:int, pos:int, w:int, n:int) -> int =
  let p1 = wr_c(out, pos, w & 255) in
  let p2 = n > 1 ? wr_c(out, p1, (w >> 8) & 255) : p1 in
  let p3 = n > 2 ? wr_c(out, p2, (w >> 16) & 255) : p2 in
  let p4 = n > 3 ? wr_c(out, p3, (w >> 24) & 255) : p3 in
  let p5 = n > 4 ? wr_c(out, p4, (w >> 32) & 255) : p4 in
  let p6 = n > 5 ? wr_c(out, p5, (w >> 40) & 255) : p5 in
  let p7 = n > 6 ? wr_c(out, p6, (w >> 48) & 255) : p6 in
  n > 7 ? wr_c(out, p7, (w >> 56) & 255) : p7;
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

fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;
effect(mmap) fn fold_head_step(acc:int, sh:int, b:int) -> int =
  mix64(acc ^ rd_u64(b, 512 + sh * 8) ^ sh);
effect(mmap) fn count_sh_step(i:int, acc:int, b:int) -> int =
  acc + (buf_byte(b, 256 + i) != 0 ? 1 : 0);
effect(mmap) fn count_shards_step(acc:int, sh:int, b:int) -> int =
  acc + rd_u64(b, 1024 + sh * 8);
effect(mmap) fn lease_acquire(b:int, key:int, owner:int, now_s:int) -> int =
  iterate(lease_step, 16, 0 - 1, b, key, owner, now_s);
fn desc_ver() -> int = 1;
fn frame_ver() -> int = 2;

effect(mmap) fn shard_commit(b:int, sym_key:int, expected_ver:int, new_val:int) -> int =
  let sh = mix64(sym_key) & 63 in
  let voff = sh * 8 in
  let hoff = 512 + sh * 8 in
  let cur_ver = rd_u64(b, voff) in
  cur_ver != expected_ver ? 0 :
  let cur_h = rd_u64(b, hoff) in
  let nh = mix64(cur_h ^ sym_key ^ new_val ^ (cur_ver + 1)) in
  let b1 = wr_u64(b, voff, cur_ver + 1) in
  let b2 = wr_u64(b1, hoff, nh) in
  let b3 = wr_u64(b2, 1024 + sh * 8, 1) in
  b3 >= 0 ? 1 : 0;

effect(mmap) fn wl_push(b:int, lo:int, hi:int) -> int =
  let top = ctr_get(b, 0) in
  let b1 = wr_u64(b, 40960 + top * 16, lo) in
  let b2 = wr_u64(b1, 40960 + top * 16 + 8, hi) in
  ctr_set(b2, 0, top + 1);

effect(mmap) fn tx_get(b:int, i:int, f:int) -> int = rd_u64(b, 32768 + i * 64 + f);

effect(mmap) fn ctr_get(b:int, f:int) -> int = rd_u64(b, 45056 + f);

effect(mmap) fn ctr_inc(b:int, f:int, d:int) -> int = wr_u64(b, 45056 + f, rd_u64(b, 45056 + f) + d);
