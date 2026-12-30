// tools/gsd/gsd_common.gs — Canonical shared primitives across tools/gsd/.
// Native import, zero --dep, zero std/ edits.

/// Returns the seccomp-BPF filter instruction count for effect class cid.
fn class_bpf_len(cid:int) -> int =
  cid == 1 ? 18 :
  cid == 2 ? 24 :
  cid == 3 ? 28 :
  cid == 4 ? 26 :
  cid == 5 ? 22 :
  0;
/// Returns the minimum allowed effect bitmask for class cid.
fn class_min_mask(cid:int) -> int =
  cid == 1 ? 39 :
  cid == 2 ? 103 :
  cid == 3 ? 103 :
  cid == 4 ? 103 :
  cid == 5 ? 43 :
  0 - 1;
/// Computes the combined 64-shard Merkle tree head hash in buffer b.
effect(mmap) fn compute_tree_head(b:int) -> int = iterate(fold_head_step, 64, 1469598103934665603, b);
/// Returns the current CLOCK_REALTIME timestamp in seconds using scratch b.
effect(mmap, clock_gettime) fn now_sec(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 56000) in
  rd_u64(b + (_r & 0), 56000);
/// Reads a little-endian 32-bit unsigned integer from buffer b at off.
effect(mmap) fn rd_u32(b:int, off:int) -> int = buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;
/// Reads a little-endian 64-bit unsigned integer from buffer b at off.
effect(mmap) fn rd_u64(b:int, off:int) -> int = rd_u32(b, off) + (rd_u32(b, off + 4) << 32);
/// Resets one shard entry and its counter slot in buffer b.
effect(mmap) fn reset_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, 0) in
  let b2 = wr_u64(b1, 512 + sh * 8, 0) in
  acc + (b2 & 0);
/// Writes one byte c to buffer b at off if non-negative.
effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

/// Writes up to n bytes from packed 64-bit word w into out at pos.
effect(mmap) fn wr_c_pack8(out:int, pos:int, w:int, n:int) -> int =
  let p1 = wr_c(out, pos, w & 255) in
  let p2 = n > 1 ? wr_c(out, p1, (w >> 8) & 255) : p1 in
  let p3 = n > 2 ? wr_c(out, p2, (w >> 16) & 255) : p2 in
  let p4 = n > 3 ? wr_c(out, p3, (w >> 24) & 255) : p3 in
  let p5 = n > 4 ? wr_c(out, p4, (w >> 32) & 255) : p4 in
  let p6 = n > 5 ? wr_c(out, p5, (w >> 40) & 255) : p5 in
  let p7 = n > 6 ? wr_c(out, p6, (w >> 48) & 255) : p6 in
  n > 7 ? wr_c(out, p7, (w >> 56) & 255) : p7;
/// Writes a little-endian 32-bit unsigned integer v to buffer b at off.
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);
/// Writes a little-endian 64-bit unsigned integer v to buffer b at off.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w = buf_set_u64(b, off, v) in
  b + (w & 0);
/// Clears one shard occupancy byte in buffer b.
effect(mmap) fn zero_sh_step(i:int, acc:int, b:int) -> int =
  let _w = buf_set_byte(b, 256 + i, 0) in
  acc + (_w & 0);

/// Applies a 64-bit avalanche mixing function to x.
fn mix64(x:int) -> int =
  let h1 = (x ^ ((x >> 30) & 17179869183)) * 4658895280553007687 in
  let h2 = (h1 ^ ((h1 >> 27) & 137438953471)) * 1072578283113577629 in
  (h2 ^ ((h2 >> 31) & 8589934591)) & 9223372036854775807;
/// Folds shard sh hash into the running tree head accumulator.
effect(mmap) fn fold_head_step(acc:int, sh:int, b:int) -> int = mix64(acc ^ rd_u64(b, 512 + sh * 8) ^ sh);
/// Counts one occupied shard slot at index i.
effect(mmap) fn count_sh_step(i:int, acc:int, b:int) -> int = acc + (buf_byte(b, 256 + i) != 0 ? 1 : 0);
/// Accumulates the transaction count stored in shard sh.
effect(mmap) fn count_shards_step(acc:int, sh:int, b:int) -> int = acc + rd_u64(b, 1024 + sh * 8);
/// Returns the gsd descriptor format version (1).
fn desc_ver() -> int = 1;
/// Returns the gsd IPC frame format version (2).
fn frame_ver() -> int = 2;

/// Atomically commits new_val to sym_key shard if version matches expected_ver.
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


/// Reads 64-bit field f of transaction record i from buffer b.
effect(mmap) fn tx_get(b:int, i:int, f:int) -> int = rd_u64(b, 32768 + i * 64 + f);

/// Reads 64-bit counter field f from buffer b.
effect(mmap) fn ctr_get(b:int, f:int) -> int = rd_u64(b, 45056 + f);

/// Adds delta d to 64-bit counter field f in buffer b.
effect(mmap) fn ctr_inc(b:int, f:int, d:int) -> int = wr_u64(b, 45056 + f, rd_u64(b, 45056 + f) + d);

/// Returns first NUL byte offset in C string p, or keeps non-negative st.
effect(mmap) fn gsdc_cstr_step(st:int, i:int, p:int) -> int =
  st >= 0 ? st : buf_byte(p, i) == 0 ? i : st;

/// Returns length of NUL-terminated C string p up to lim bytes.
effect(mmap) fn gsdc_cstr_len(p:int, lim:int) -> int =
  iterate(gsdc_cstr_step, lim, 0 - 1, p);

/// Writes a 64-bit counter at slot offset f in the gsd arena.
effect(mmap) fn gsdc_ctr_set(b:int, f:int, val:int) -> int = wr_u64(b, 45056 + f, val);

/// Appends a (lo, hi) worklist entry to the gsd validation queue.
effect(mmap) fn gsdc_wl_push(b:int, lo:int, hi:int) -> int =
  let top = ctr_get(b, 0) in
  let b1 = wr_u64(b, 40960 + top * 16, lo) in
  let b2 = wr_u64(b1, 40960 + top * 16 + 8, hi) in
  gsdc_ctr_set(b2, 0, top + 1);
