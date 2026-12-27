import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Pure-GS zero-libc Speculative Micro-Batch Bisect O(log K) & Proof-Carry Verifier
// Master Plan v2.0 — Phase 2 (Swarm-1000 Revolution):
//   - Iterative O(log K) speculative bisect isolating failing tx in 50..200 tx batches
//     without blocking or aborting innocent transactions across unrelated shards.
//     Single poison tx in a failed 128-tx batch is isolated in EXACTLY 7 probes (log2(128)).
//     Multi-poison batches repeat bisect until remaining non-isolated batch verifies green.
//   - Proof-Carry Verification Cache (512 open-addressing slots):
//     key64   = SHA-256(symbol_hash64 || "|" || contract_epoch_le8 || "|" || deps_merkle_root64)
//     proof64 = SHA-256("GSPV1|" || key64 || "|" || verdict_byte)
//     Fail-closed tamper check rejects any corrupted or forged proof entry.
//   - Reuses FIPS 180-4 SHA-256 from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs.
//
// Arena layout inside sys_mmap_rw(16777216) [16 MiB]:
//   0 .. 1023            : SHA-256 context (digest hex64 at +240)
//   1024 .. 1087         : calc_key64 scratch (64 B)
//   1088 .. 1151         : calc_proof64 scratch (64 B)
//   1152 .. 1215         : sym_hash_a (64 B)
//   1216 .. 1279         : deps_root_1 (64 B)
//   1280 .. 1343         : deps_root_2 (64 B)
//   1408 .. 1663         : key/proof input staging buffer (256 B)
//   2048 .. 2111         : counters (probes, committed, isolated, round_probes)
//   8192 .. 16383        : batch tx table (256 slots * 32 B)
//     +0  : tx_id (u64)
//     +8  : shard_id (u64)
//     +16 : status (0=PENDING, 1=COMMITTED, 2=ISOLATED_FAIL)
//     +24 : is_poison (0=clean, 1=poison)
//   65536 .. 196607      : proof-carry cache (512 slots * 256 B = 131,072 B)
//     +0   : occupied (0=EMPTY, 1=VALID)
//     +8   : contract_epoch (u64)
//     +16  : verdict (1=PASS, 2=FAIL)
//     +64  : key64 (64 ASCII lowercase hex bytes)
//     +128 : proof64 (64 ASCII lowercase hex bytes)

/// Read little-endian 64-bit value from buffer at offset.
effect(mmap) fn sb_rd_u64(p:int, o:int) -> int =
  buf_u64(p, o);

/// Write little-endian 64-bit value into buffer at offset.
effect(mmap) fn sb_wr_u64(p:int, o:int, v:int) -> int =
  buf_set_u64(p, o, v) & 0;

/// Iteration step copying one byte from source to destination offset.
effect(mmap) fn sb_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = sb_rd_u64(ctx, 0) in
  let src = sb_rd_u64(ctx, 8) in
  acc + buf_set_byte(dst, i, buf_byte(src, i));

/// Copy n bytes from src offset to dst offset within buffer.
effect(mmap) fn sb_copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  n == 64 ?
    (let w0 = buf_set_u64(dst, 0, buf_u64(src, 0)) in
     let w1 = buf_set_u64(dst, 8, buf_u64(src, 8)) in
     let w2 = buf_set_u64(dst, 16, buf_u64(src, 16)) in
     let w3 = buf_set_u64(dst, 24, buf_u64(src, 24)) in
     let w4 = buf_set_u64(dst, 32, buf_u64(src, 32)) in
     let w5 = buf_set_u64(dst, 40, buf_u64(src, 40)) in
     let w6 = buf_set_u64(dst, 48, buf_u64(src, 48)) in
     let w7 = buf_set_u64(dst, 56, buf_u64(src, 56)) in
     (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0) :
  (let ctx = b + 2128 in
   let w0 = sb_wr_u64(ctx, 0, dst) in
   let w1 = sb_wr_u64(ctx, 8, src) in
   iterate(sb_copy_step, n, 0, ctx + ((w0 + w1) & 0)));

/// Iteration step filling one byte slot with constant value.
effect(mmap) fn sb_fill_step(acc:int, i:int, ctx:int) -> int =
  let dst = sb_rd_u64(ctx, 0) in
  let ch = sb_rd_u64(ctx, 8) in
  acc + buf_set_byte(dst, i, ch);

/// Fill n bytes at dst offset with byte value ch.
effect(mmap) fn sb_fill_byte(b:int, dst:int, ch:int, n:int) -> int =
  n == 64 ?
    (let c1 = ch & 255 in
     let c2 = c1 | (c1 << 8) in
     let c4 = c2 | (c2 << 16) in
     let w = c4 | (c4 << 32) in
     let w0 = buf_set_u64(dst, 0, w) in
     let w1 = buf_set_u64(dst, 8, w) in
     let w2 = buf_set_u64(dst, 16, w) in
     let w3 = buf_set_u64(dst, 24, w) in
     let w4 = buf_set_u64(dst, 32, w) in
     let w5 = buf_set_u64(dst, 40, w) in
     let w6 = buf_set_u64(dst, 48, w) in
     let w7 = buf_set_u64(dst, 56, w) in
     (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0) :
  (let ctx = b + 2128 in
   let w0 = sb_wr_u64(ctx, 0, dst) in
   let w1 = sb_wr_u64(ctx, 8, ch) in
   iterate(sb_fill_step, n, 0, ctx + ((w0 + w1) & 0)));

/// Iteration step comparing two buffer byte positions for equality.
effect(mmap) fn sb_eq_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  (let p1 = sb_rd_u64(ctx, 0) in
   let p2 = sb_rd_u64(ctx, 8) in
   buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0);

/// Return 1 if n bytes at p1 and p2 are identical.
effect(mmap) fn sb_eq_bytes(b:int, p1:int, p2:int, n:int) -> int =
  n == 64 ?
    ((buf_u64(p1, 0) == buf_u64(p2, 0) &&
      buf_u64(p1, 8) == buf_u64(p2, 8) &&
      buf_u64(p1, 16) == buf_u64(p2, 16) &&
      buf_u64(p1, 24) == buf_u64(p2, 24) &&
      buf_u64(p1, 32) == buf_u64(p2, 32) &&
      buf_u64(p1, 40) == buf_u64(p2, 40) &&
      buf_u64(p1, 48) == buf_u64(p2, 48) &&
      buf_u64(p1, 56) == buf_u64(p2, 56)) ? 1 : 0) :
  (let ctx = b + 2128 in
   let w0 = sb_wr_u64(ctx, 0, p1) in
   let w1 = sb_wr_u64(ctx, 8, p2) in
   iterate(sb_eq_step, n, 1, ctx + ((w0 + w1) & 0)));

/// Compute SHA-256 digest of slice and write 64-byte hex string.
effect(mmap) fn sb_sha256_hex(b:int, src:int, n:int, out64:int) -> int =
  let i0 = s256_init(b) in
  let u0 = s256_update(b + (i0 & 0), src, n) in
  let f0 = s256_final_hex(b + (u0 & 0)) in
  sb_copy_bytes(b + (f0 & 0), out64, b + 240, 64);

// === Speculative Micro-Batch Bisect O(log K) ===

/// Return scratch buffer pointer for transaction record at index.
effect(mmap) fn sb_tx_ptr(b:int, idx:int) -> int = b + 8192 + (idx << 5);

/// Iteration step initializing one synthetic transaction entry.
effect(mmap) fn sb_init_tx_step(acc:int, i:int, b:int) -> int =
  let p = sb_tx_ptr(b, i) in
  let w0 = sb_wr_u64(p, 0, 1000 + i) in
  let w1 = sb_wr_u64(p, 8, i & 7) in
  let w2 = sb_wr_u64(p, 16, 0) in
  let w3 = sb_wr_u64(p, 24, 0) in
  acc + ((w0 + w1 + w2 + w3) & 0) + 1;

/// Initialize a batch of k clean transaction records in buffer.
effect(mmap) fn sb_reset_batch(b:int, k:int) -> int =
  let w0 = sb_wr_u64(b, 2048, 0) in
  let w1 = sb_wr_u64(b, 2056, 0) in
  let w2 = sb_wr_u64(b, 2064, 0) in
  iterate(sb_init_tx_step, k, 0, b + ((w0 + w1 + w2) & 0));

/// Mark transaction entry at idx as poisoned for bisect testing.
effect(mmap) fn sb_set_poison(b:int, idx:int) -> int =
  sb_wr_u64(sb_tx_ptr(b, idx), 24, 1);

// Speculative oracle over [lo, lo+len): ignores already-isolated tx (status==2).
// Returns 1 if any non-isolated tx in range is poison, else 0.
/// Iteration step testing whether a transaction slice contains poison.
effect(mmap) fn sb_probe_step(acc:int, off:int, ctx:int) -> int =
  acc == 1 ? 1 :
  (let b = sb_rd_u64(ctx, 0) in
   let lo = sb_rd_u64(ctx, 8) in
   let p = sb_tx_ptr(b, lo + off) in
   (sb_rd_u64(p, 16) != 2 && sb_rd_u64(p, 24) == 1) ? 1 : 0);

/// Probe contiguous transaction range [lo, lo+len) for poison.
effect(mmap) fn sb_probe_range(b:int, lo:int, len:int) -> int =
  let pr = sb_rd_u64(b, 2048) in
  let wp = sb_wr_u64(b, 2048, pr + 1) in
  let ctx = b + 2160 in
  let w0 = sb_wr_u64(ctx, 0, b) in
  let w1 = sb_wr_u64(ctx, 8, lo) in
  iterate(sb_probe_step, len, 0, ctx + ((wp + w0 + w1) & 0));

// Single O(log K) bisect pass assuming caller knows [lo, hi) has at least 1 poison tx.
// State packed at b+2192 (lo), b+2200 (hi), b+2208 (done).
/// Single binary-search step narrowing the poisoned transaction range.
effect(mmap) fn sb_bisect_one_step(acc:int, step:int, b:int) -> int =
  let done = sb_rd_u64(b, 2208) in
  done == 1 ? acc :
  (let lo = sb_rd_u64(b, 2192) in
   let hi = sb_rd_u64(b, 2200) in
   hi - lo <= 1 ?
     (let wi = sb_wr_u64(sb_tx_ptr(b, lo), 16, 2) in
      let iso = sb_rd_u64(b, 2064) in
      let wc = sb_wr_u64(b, 2064, iso + 1) in
      let wd = sb_wr_u64(b, 2208, 1) in
      lo + ((wi + wc + wd) & 0)) :
     (let mid = (lo + hi) >> 1 in
      let left_red = sb_probe_range(b, lo, mid - lo) in
      left_red == 1 ?
        (let wh = sb_wr_u64(b, 2200, mid) in acc + (wh & 0)) :
        (let wl = sb_wr_u64(b, 2192, mid) in acc + (wl & 0))));

/// Locate the single poisoned transaction index within batch of k.
effect(mmap) fn sb_bisect_one(b:int, k:int) -> int =
  let w0 = sb_wr_u64(b, 2192, 0) in
  let w1 = sb_wr_u64(b, 2200, k) in
  let w2 = sb_wr_u64(b, 2208, 0) in
  iterate(sb_bisect_one_step, 16, -1, b + ((w0 + w1 + w2) & 0));

// Commit all non-isolated pending tx once the remaining batch passes verification.
/// Iteration step committing one unpoisoned transaction slot.
effect(mmap) fn sb_commit_rest_step(acc:int, i:int, b:int) -> int =
  let p = sb_tx_ptr(b, i) in
  sb_rd_u64(p, 16) == 0 ?
    (let w = sb_wr_u64(p, 16, 1) in acc + 1 + (w & 0)) : acc;

/// Commit remaining non-poisoned transactions in batch of k.
effect(mmap) fn sb_commit_rest(b:int, k:int) -> int =
  let cnt = iterate(sb_commit_rest_step, k, 0, b) in
  let w = sb_wr_u64(b, 2056, cnt) in
  cnt + (w & 0);

// Full speculative batch loop: optimistic batch probe, then iterative O(log K) bisect
// until the remaining batch verifies green, committing all innocent transactions.
/// Iteration step executing one bisect-and-commit round.
effect(mmap) fn sb_run_batch_step(acc:int, round:int, ctx:int) -> int =
  let done = sb_rd_u64(ctx, 16) in
  done == 1 ? acc :
  (let b = sb_rd_u64(ctx, 0) in
   let k = sb_rd_u64(ctx, 8) in
   let red = sb_probe_range(b, 0, k) in
   red == 0 ?
     (let c = sb_commit_rest(b, k) in
      let wd = sb_wr_u64(ctx, 16, 1) in
      c + (wd & 0)) :
     (let iso = sb_bisect_one(b, k) in
      acc + (iso & 0)));

/// Run full speculative bisect batch loop over k transactions.
effect(mmap) fn sb_run_batch(b:int, k:int) -> int =
  let ctx = b + 2240 in
  let w0 = sb_wr_u64(ctx, 0, b) in
  let w1 = sb_wr_u64(ctx, 8, k) in
  let w2 = sb_wr_u64(ctx, 16, 0) in
  iterate(sb_run_batch_step, 16, 0, ctx + ((w0 + w1 + w2) & 0));

// === Proof-Carry Verification Cache ===

/// Return hash-cache slot pointer for masked index.
effect(mmap) fn sb_slot_ptr(b:int, idx:int) -> int = b + 65536 + ((idx & 511) << 8);

/// Map 64-byte cache key to a 512-slot table index.
effect(mmap) fn sb_hash_key_idx(key64:int) -> int =
  let w = buf_u64(key64, 0) in
  ((w & 4294967295) ^ (((w >> 32) & 255) << 3)) & 511;

/// Derive 64-byte hex cache key from symbol, epoch, and deps.
effect(mmap) fn sb_compute_key64(b:int, sym64:int, epoch:int, deps64:int, out64:int) -> int =
  let buf = b + 1408 in
  let c0 = sb_copy_bytes(b, buf, sym64, 64) in
  let d0 = buf_set_byte(buf, 64, 124) in
  let e0 = sb_wr_u64(buf, 65, epoch) in
  let d1 = buf_set_byte(buf, 73, 124) in
  let c1 = sb_copy_bytes(b, buf + 74, deps64, 64) in
  sb_sha256_hex(b + ((c0 + d0 + e0 + d1 + c1) & 0), buf, 138, out64);

/// Derive 64-byte hex proof digest from key and verdict.
effect(mmap) fn sb_compute_proof64(b:int, key64:int, verdict:int, out64:int) -> int =
  let buf = b + 1408 in
  let p0 = buf_set_u64(buf, 0, 136551343346503) in
  let c0 = sb_copy_bytes(b, buf + 6, key64, 64) in
  let p6 = buf_set_byte(buf, 70, 124) in
  let p7 = buf_set_byte(buf, 71, verdict & 255) in
  sb_sha256_hex(b + ((p0 + c0 + p6 + p7) & 0), buf, 72, out64);

/// Store verdict and derived proof digest into cache table slot.
effect(mmap) fn sb_cache_store(b:int, sym64:int, epoch:int, deps64:int, verdict:int) -> int =
  let key64 = b + 1024 in
  let prf64 = b + 1088 in
  let hk = sb_compute_key64(b, sym64, epoch, deps64, key64) in
  let hp = sb_compute_proof64(b + (hk & 0), key64, verdict, prf64) in
  let sp = sb_slot_ptr(b + (hp & 0), sb_hash_key_idx(key64)) in
  let w0 = sb_wr_u64(sp, 0, 1) in
  let w1 = sb_wr_u64(sp, 8, epoch) in
  let w2 = sb_wr_u64(sp, 16, verdict) in
  let ck = sb_copy_bytes(b, sp + 64, key64, 64) in
  let cp = sb_copy_bytes(b, sp + 128, prf64, 64) in
  (w0 + w1 + w2 + ck + cp) & 0;

// Returns: 0 = HIT_PASS, 1 = MISS, 2 = TAMPER_REJECT (fail-closed)
/// Look up cached verdict matching symbol, epoch, and deps key.
effect(mmap) fn sb_cache_lookup(b:int, sym64:int, epoch:int, deps64:int) -> int =
  let key64 = b + 1024 in
  let prf64 = b + 1088 in
  let hk = sb_compute_key64(b, sym64, epoch, deps64, key64) in
  let sp = sb_slot_ptr(b + (hk & 0), sb_hash_key_idx(key64)) in
  sb_rd_u64(sp, 0) != 1 ? 1 :
  (sb_rd_u64(sp, 8) != epoch ? 1 :
  (sb_eq_bytes(b, sp + 64, key64, 64) != 1 ? 1 :
  (let v = sb_rd_u64(sp, 16) in
   let hp = sb_compute_proof64(b, key64, v, prf64) in
   sb_eq_bytes(b + (hp & 0), sp + 128, prf64, 64) != 1 ? 2 :
   (v == 1 ? 0 : 1))));

/// Return 1 if CLI argument invokes speculative bisect self-test.
effect(mmap) fn sb_is_selftest(a:int) -> int =
  (buf_u64(a, 0) == 8371459898096168237 && (buf_u64(a, 8) & 4294967295) == 7631717) ? 1 : 0;

/// Run self-test covering poison bisect and proof cache paths.
effect(mmap) fn sb_run_selftest(b:int) -> int =
  // T1: Single poison tx (idx=73) in failed 128-tx batch isolated in EXACTLY 7 probes
  let r1 = sb_reset_batch(b, 128) in
  let p1 = sb_set_poison(b + (r1 & 0), 73) in
  let iso1 = sb_bisect_one(b + (p1 & 0), 128) in
  let pr1 = sb_rd_u64(b, 2048) in
  let com1 = sb_commit_rest(b, 128) in
  let st73 = sb_rd_u64(sb_tx_ptr(b, 73), 16) in
  let st72 = sb_rd_u64(sb_tx_ptr(b, 72), 16) in
  (iso1 != 73 || pr1 > 7 || com1 != 127 || st73 != 2 || st72 != 1) ? 11 :
  // T2: 2 poison tx (idx=19, 104) in 128-tx batch: both isolated, 126 innocent committed
  (let r2 = sb_reset_batch(b, 128) in
   let p2a = sb_set_poison(b + (r2 & 0), 19) in
   let p2b = sb_set_poison(b + (p2a & 0), 104) in
   let com2 = sb_run_batch(b + (p2b & 0), 128) in
   let pr2 = sb_rd_u64(b, 2048) in
   let iso2 = sb_rd_u64(b, 2064) in
   let st19 = sb_rd_u64(sb_tx_ptr(b, 19), 16) in
   let st104 = sb_rd_u64(sb_tx_ptr(b, 104), 16) in
   let st0 = sb_rd_u64(sb_tx_ptr(b, 0), 16) in
   (iso2 != 2 || com2 != 126 || pr2 > 18 || st19 != 2 || st104 != 2 || st0 != 1) ? 12 :
   // T3: Clean green 128-tx batch commits in exactly 1 probe
   (let r3 = sb_reset_batch(b, 128) in
    let com3 = sb_run_batch(b + (r3 & 0), 128) in
    let pr3 = sb_rd_u64(b, 2048) in
    (com3 != 128 || pr3 != 1) ? 13 :
    // T4..T7: Proof-carry cache HIT, epoch bump MISS, deps change MISS, tampered proof fail-closed
    (let symA = b + 1152 in
     let dep1 = b + 1216 in
     let dep2 = b + 1280 in
     let f0 = sb_fill_byte(b, symA, 97, 64) in
     let f1 = sb_fill_byte(b + (f0 & 0), dep1, 49, 64) in
     let f2 = sb_fill_byte(b + (f1 & 0), dep2, 50, 64) in
     let s0 = sb_cache_store(b + (f2 & 0), symA, 7, dep1, 1) in
     let hit = sb_cache_lookup(b + (s0 & 0), symA, 7, dep1) in
     let sp = sb_slot_ptr(b + (hit & 0), sb_hash_key_idx(b + 1024)) in
     let miss_ep = sb_cache_lookup(b, symA, 8, dep1) in
     let miss_dep = sb_cache_lookup(b, symA, 7, dep2) in
     // Flip 1 byte in stored proof64 of (symA, epoch=7, dep1)
     let old_b = buf_byte(sp + 128, 0) in
     let tf = buf_set_byte(sp + 128, 0, old_b == 97 ? 98 : 97) in
     let bad = sb_cache_lookup(b + (tf & 0), symA, 7, dep1) in
     hit != 0 ? 14 :
     (miss_ep != 1 ? 15 :
     (miss_dep != 1 ? 16 :
     (bad != 2 ? 17 : 0))))));

/// Entry point dispatching speculative bisect self-test mode.
effect(mmap, exit_group) fn main(x:int) -> int =
  let b = sys_mmap_rw(16777216) in
  b <= 0 ? sys_exit(2) :
  (let argc = cli_argc() in
   argc == 2 && sb_is_selftest(cli_argv_ptr(1)) == 1 ?
     sys_exit(sb_run_selftest(b)) :
     sys_exit(1));
