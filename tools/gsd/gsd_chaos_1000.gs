import "gsd_common.gs"
// Owner-Locked Master Plan v2.0 Phase 4: 1,000-Agent Chaos Stress Exerciser on gsd v2
// 10 epochs x 100 tx = 1,000 tx across 64 shards, 60 defects, 10 contract-bumps (40 consumers),
// stale CAS retry, TTL-lease expiry contention, O(log K) speculative bisect, proof-carry, crash replay.

/// Stores a 5-byte ASCII/binary tag into the buffer.
effect(mmap) fn put_u5(b:int, pos:int, x:int) -> int =
  let d4 = (x / 10000) % 10 in
  let d3 = (x / 1000) % 10 in
  let d2 = (x / 100) % 10 in
  let d1 = (x / 10) % 10 in
  let d0 = x % 10 in
  let p4 = x >= 10000 ? wr_c(b, pos, 48 + d4) : pos in
  let p3 = x >= 1000 ? wr_c(b, p4, 48 + d3) : p4 in
  let p2 = x >= 100 ? wr_c(b, p3, 48 + d2) : p3 in
  let p1 = x >= 10 ? wr_c(b, p2, 48 + d1) : p2 in
  wr_c(b, p1, 48 + d0);

/// Writes a shard/fixture file path into the buffer.
effect(mmap) fn wr_path(b:int, off:int) -> int =
  // "<tmpdir>/gsd_ch_log\0"
  let p7 = wr_c_pack8(b, off, 7238242479561864239, 8) in
  let _p15 = wr_c_pack8(b, p7, 29114433849025375, 8) in
  b + (_p15 & 0);

/// Writes a path prefix into the buffer.
effect(mmap) fn wr_pf(b:int, off:int, ok:int) -> int =
  // "GSD_CHAOS_1000=PASS\n" or FAIL
  let p7 = wr_c_pack8(b, off, 5710925256680821575, 8) in
  let p9 = wr_c_pack8(b, p7, 15699, 2) in
  let p10 = wr_c(b, p9, ok == 1 ? 80 : 70) in
  let p11 = wr_c(b, p10, 65) in
  let p12 = wr_c(b, p11, ok == 1 ? 83 : 73) in
  let p13 = wr_c(b, p12, ok == 1 ? 83 : 76) in
  let p14 = wr_c(b, p13, 10) in
  p14 - off;

// Memory map (512 KiB):
// 0..511:       64 shard versions
// 512..1023:    64 shard hashes
// 1024..1535:   64 shard hit bitmap (1 if touched)
// 2048..34815:  O(1) symbol index (2048 slots x 16B)
// 36864..45055: O(1) TTL-lease table (256 slots x 32B)
// 49152..55551: Current epoch tx table (100 x 64B)
// 56000..56063: clock_gettime scratch
// 57344..57471: Static strings
// 65536..67583: Bisect worklist stack (128 x 16B)
// 69632..70655: Prefix-sum bad counts (101 x 8B)
// 71680..72703: Contract-dirty flags (100 x 8B)
// 73728..74239: Global counters block
//   +0 work_top, +8 total_probes, +16 total_committed, +24 total_quarantined
//   +32 total_proofs, +40 total_reval, +48 total_conflicts, +56 total_txlog
//   +64 total_lease_ok, +72 total_cas_retry_ok, +80 total_contracts
// 98304..131071: Global committed txlog buffer (max 1000 x 16B = 16000B)
// 131072..163839: Global proof-carry snapshot (max 1000 x 16B = 16000B)
// 163840..167935: Output scratch buffer

/// Reads a transaction record field from the chaos table.
effect(mmap) fn ch_tx_get(b:int, i:int, f:int) -> int =
  rd_u64(b, 49152 + i * 64 + f);

/// Writes a transaction record field into the chaos table.
effect(mmap) fn ch_tx_set(b:int, i:int, f:int, val:int) -> int =
  wr_u64(b, 49152 + i * 64 + f, val);

/// Reads a chaos test counter value by slot index.
effect(mmap) fn ch_ctr_get(b:int, f:int) -> int =
  rd_u64(b, 73728 + f);

/// Sets a chaos test counter value by slot index.
effect(mmap) fn ch_ctr_set(b:int, f:int, val:int) -> int =
  wr_u64(b, 73728 + f, val);

/// Increments a chaos test counter by one.
effect(mmap) fn ch_ctr_inc(b:int, f:int, d:int) -> int =
  wr_u64(b, 73728 + f, rd_u64(b, 73728 + f) + d);


/// Probes one symbol slot during open-addressing lookup.
effect(mmap) fn sym_probe_step(acc:int, i:int, b:int, key:int, val:int) -> int =
  acc >= 0 ? acc :
  let base = (mix64(key) + i) & 2047 in
  let off = 2048 + base * 16 in
  let k = rd_u64(b, off) in
  (k == 0 || k == key) ?
    (let b1 = wr_u64(b, off, key) in let b2 = wr_u64(b1, off + 8, val) in (b2 & 0) + base) :
    (0 - 1);

/// Inserts or updates a symbol entry in the chaos table.
effect(mmap) fn sym_put(b:int, key:int, val:int) -> int =
  iterate(sym_probe_step, 32, 0 - 1, b, key, val);

/// Checks one slot while searching for a symbol entry.
effect(mmap) fn sym_get_step(acc:int, i:int, b:int, key:int) -> int =
  acc >= 0 ? acc :
  let base = (mix64(key) + i) & 2047 in
  let off = 2048 + base * 16 in
  let k = rd_u64(b, off) in
  k == key ? rd_u64(b, off + 8) : (0 - 1);

/// Looks up a symbol entry by key in the chaos table.
effect(mmap) fn sym_get(b:int, key:int) -> int =
  iterate(sym_get_step, 32, 0 - 1, b, key);

/// Attempts one lease acquisition/check step for a shard.
effect(mmap) fn lease_step(acc:int, i:int, b:int, key:int, owner:int, now_s:int) -> int =
  acc >= 0 || acc == (0 - 2) ? acc :
  let slot = (mix64(key) + i) & 255 in
  let off = 36864 + slot * 32 in
  let act = rd_u64(b, off + 24) in
  let k = rd_u64(b, off) in
  let exp = rd_u64(b, off + 16) in
  let own = rd_u64(b, off + 8) in
  (act == 0 || (k == key && (own == owner || now_s >= exp))) ?
    (let b1 = wr_u64(b, off, key) in
     let b2 = wr_u64(b1, off + 8, owner) in
     let b3 = wr_u64(b2, off + 16, now_s + 90) in
     let b4 = wr_u64(b3, off + 24, 1) in
     (b4 & 0) + slot) :
    (k == key && own != owner && now_s < exp) ? (0 - 2) : (0 - 1);

/// Runs 4 consecutive lease_step attempts starting at base index i0.
effect(mmap) fn lease_run4(acc:int, i0:int, b:int, key:int, owner:int, now_s:int) -> int =
  let a1 = lease_step(acc, i0, b, key, owner, now_s) in
  let a2 = lease_step(a1, i0 + 1, b, key, owner, now_s) in
  let a3 = lease_step(a2, i0 + 2, b, key, owner, now_s) in
  lease_step(a3, i0 + 3, b, key, owner, now_s);

/// Acquires a shard lease with conflict checking (16 attempts, strict 6-arg arity).
effect(mmap) fn lease_acquire(b:int, key:int, owner:int, now_s:int) -> int =
  let a0 = lease_run4(0 - 1, 0, b, key, owner, now_s) in
  let a1 = lease_run4(a0, 4, b, key, owner, now_s) in
  let a2 = lease_run4(a1, 8, b, key, owner, now_s) in
  lease_run4(a2, 12, b, key, owner, now_s);

// Initialize one 100-tx chaos epoch (ep = 0..9)
// Defects: 6 per epoch at (ep*3 + {5, 19, 34, 62, 77, 91}) % 100 -> 60 total (all distinct from 50..54!)
/// Initializes one shard entry for a new chaos epoch.
effect(mmap) fn init_epoch_step(acc:int, i:int, b:int, ep:int) -> int =
  let gid = ep * 100 + i in
  let key = 10000 + gid * 17 in
  let val = 50000 + gid * 31 in
  let tier = i == 50 ? 1 : 0 in
  let dep_of = (i >= 51 && i <= 54) ? 51 : 0 in
  let b0 = (i == ((ep * 3 + 5) % 45)) ? 101 : 0 in
  let b1d = (i == ((ep * 3 + 19) % 45)) ? 102 : 0 in
  let b2d = (i == ((ep * 3 + 34) % 45)) ? 103 : 0 in
  let b3d = (i == (55 + ((ep * 3 + 7) % 40))) ? 201 : 0 in
  let b4d = (i == (55 + ((ep * 3 + 21) % 40))) ? 202 : 0 in
  let b5d = (i == (55 + ((ep * 3 + 33) % 40))) ? 203 : 0 in
  let bad = b0 + b1d + b2d + b3d + b4d + b5d in
  let wit = mix64(key ^ val ^ 918273645) in
  let x1 = ch_tx_set(b, i, 0, key) in
  let x2 = ch_tx_set(x1, i, 8, val) in
  let x3 = ch_tx_set(x2, i, 16, tier) in
  let x4 = ch_tx_set(x3, i, 24, i) in
  let x5 = ch_tx_set(x4, i, 32, dep_of) in
  let x6 = ch_tx_set(x5, i, 40, bad) in
  let x7 = ch_tx_set(x6, i, 48, wit) in
  let x8 = ch_tx_set(x7, i, 56, 0) in
  let x9 = wr_u64(x8, 71680 + i * 8, 0) in
  acc + (x9 & 0);

/// Builds one preference/dependency link for the epoch.
effect(mmap) fn build_pref_step(acc:int, i:int, b:int) -> int =
  let bad = ch_tx_get(b, i, 40) != 0 ? 1 : 0 in
  let nacc = acc + bad in
  let b1 = wr_u64(b, 69632 + (i + 1) * 8, nacc) in
  nacc + (b1 & 0);

/// Pushes an item onto the chaos revalidation worklist.
effect(mmap) fn wl_push(b:int, lo:int, hi:int) -> int =
  let top = ch_ctr_get(b, 0) in
  let b1 = wr_u64(b, 65536 + top * 16, lo) in
  let b2 = wr_u64(b1, 65536 + top * 16 + 8, hi) in
  ch_ctr_set(b2, 0, top + 1);

/// Executes one bisection step isolating a failing mutation.
effect(mmap) fn bisect_step(acc:int, _i:int, b:int) -> int =
  let top = ch_ctr_get(b, 0) in
  top <= 0 ? acc :
  let ntop = top - 1 in
  let lo = rd_u64(b, 65536 + ntop * 16) in
  let hi = rd_u64(b, 65536 + ntop * 16 + 8) in
  let b1 = ch_ctr_set(b, 0, ntop) in
  let b2 = ch_ctr_inc(b1, 8, 1) in
  let cnt_bad = rd_u64(b2, 69632 + (hi + 1) * 8) - rd_u64(b2, 69632 + lo * 8) in
  cnt_bad == 0 ? acc :
  lo == hi ?
    (let b3 = ch_tx_set(b2, lo, 56, 2) in
     let b4 = ch_ctr_inc(b3, 24, 1) in
     acc + 1 + (b4 & 0)) :
  (let mid = (lo + hi) / 2 in
   let b3 = wl_push(b2, mid + 1, hi) in
   let b4 = wl_push(b3, lo, mid) in
   acc + (b4 & 0));

/// Commits one verified clean transaction step.
effect(mmap) fn commit_clean_step(acc:int, i:int, b:int) -> int =
  let st = ch_tx_get(b, i, 56) in
  st == 2 ? acc :
  let key = ch_tx_get(b, i, 0) in
  let val = ch_tx_get(b, i, 8) in
  let tier = ch_tx_get(b, i, 16) in
  let wit = ch_tx_get(b, i, 48) in
  let sh = mix64(key) & 63 in
  let v = rd_u64(b, sh * 8) in
  let ok = shard_commit(b, key, v, val) in
  ok == 0 ? (let _c = ch_ctr_inc(b, 48, 1) in acc + (_c & 0)) :
  let sp = sym_put(b, key, val) in
  let tpos = ch_ctr_get(b, 56) in
  let b1 = wr_u64(b + (sp & 0), 98304 + tpos * 16, key) in
  let b2 = wr_u64(b1, 98304 + tpos * 16 + 8, val) in
  let b3 = ch_ctr_set(b2, 56, tpos + 1) in
  let ppos = ch_ctr_get(b3, 32) in
  let b4 = wr_u64(b3, 131072 + ppos * 16, key) in
  let b5 = wr_u64(b4, 131072 + ppos * 16 + 8, wit) in
  let b6 = ch_ctr_set(b5, 32, ppos + 1) in
  let b7 = ch_tx_set(b6, i, 56, 1) in
  let b8 = ch_ctr_inc(b7, 16, 1) in
  let b9 = tier == 1 ? ch_ctr_inc(b8, 80, 1) : b8 in
  acc + 1 + (b9 & 0);

/// Marks a contract entry dirty/verified during chaos epoch.
effect(mmap) fn mark_contract_step(acc:int, i:int, b:int) -> int =
  let tier = ch_tx_get(b, i, 16) in
  let st = ch_tx_get(b, i, 56) in
  (tier == 1 && st == 1) ?
    (let b1 = wr_u64(b, 71680 + i * 8, 1) in acc + 1 + (b1 & 0)) :
    acc;

/// Revalidates one dependent consumer entry.
effect(mmap) fn reval_consumer_step(acc:int, i:int, b:int) -> int =
  let dep = ch_tx_get(b, i, 32) in
  let st = ch_tx_get(b, i, 56) in
  (dep > 0 && st == 1 && rd_u64(b, 71680 + (dep - 1) * 8) == 1) ?
    (let b1 = ch_tx_set(b, i, 56, 3) in
     let b2 = ch_ctr_inc(b1, 40, 1) in
     acc + 1 + (b2 & 0)) :
    acc;

/// Executes a single full chaos epoch end-to-end.
effect(mmap, clock_gettime) fn run_one_epoch(b:int, ep:int) -> int =
  let _ie = iterate(init_epoch_step, 100, 0, b, ep) in
  let _pf = iterate(build_pref_step, 100, 0, b + (_ie & 0)) in
  let b0 = ch_ctr_set(b + (_pf & 0), 0, 0) in
  let b1 = wl_push(b0, 0, 99) in
  let _bi = iterate(bisect_step, 96, 0, b1) in
  let _cm = iterate(commit_clean_step, 100, 0, b1 + (_bi & 0)) in
  let _mc = iterate(mark_contract_step, 100, 0, b1 + (_cm & 0)) in
  let _rv = iterate(reval_consumer_step, 100, 0, b1 + (_mc & 0)) in
  // TTL-lease contention check per epoch
  let t0 = now_sec(b1 + (_rv & 0)) in
  let lk = 90000 + ep in
  let l1 = lease_acquire(b1, lk, ep + 1, t0) in
  let l2 = lease_acquire(b1 + (l1 & 0), lk, ep + 100, t0 + 15) in
  let l3 = lease_acquire(b1 + (l2 & 0), lk, ep + 100, t0 + 95) in
  let b2 = (l1 >= 0 && l2 == (0 - 2) && l3 == l1) ? ch_ctr_inc(b1, 64, 1) : b1 in
  // Stale CAS reject + fresh retry check per epoch
  let ck = 10000 + (ep * 100 + 50) * 17 in
  let stale = shard_commit(b2, ck, 0, 123) in
  let sh = mix64(ck) & 63 in
  let cur_v = rd_u64(b2, sh * 8) in
  let retry_ok = shard_commit(b2, ck, cur_v, 50000 + (ep * 100 + 50) * 31) in
  // Keep txlog in sync with the retry write for exact replay verification
  let b3 = (stale == 0 && retry_ok == 1) ? ch_ctr_inc(b2, 72, 1) : b2 in
  let tpos = ch_ctr_get(b3, 56) in
  let b4 = wr_u64(b3, 98304 + tpos * 16, ck) in
  let b5 = wr_u64(b4, 98304 + tpos * 16 + 8, 50000 + (ep * 100 + 50) * 31) in
  let b6 = ch_ctr_set(b5, 56, tpos + 1) in
  b6 & 0;

/// Persists the epoch transaction log to disk.
effect(openat, write, close, mmap) fn write_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 131649, 420) in
  fd < 0 ? 0 :
  let nbytes = n_tx * 16 in
  let w = sys_write(fd, b + 98304, nbytes) in
  let _c = sys_close(fd + (w & 0)) in
  w == nbytes ? 1 : 0;

/// Replays one transaction log entry during recovery.
effect(mmap) fn replay_step(acc:int, i:int, b:int) -> int =
  let key = rd_u64(b, 98304 + i * 16) in
  let val = rd_u64(b, 98304 + i * 16 + 8) in
  let sh = mix64(key) & 63 in
  let v = rd_u64(b, sh * 8) in
  acc + shard_commit(b, key, v, val);

/// Replays the entire transaction log from disk.
effect(openat, read, close, mmap) fn replay_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + 98304, n_tx * 16) in
  let _c = sys_close(fd + (n & 0)) in
  let _r = iterate(reset_shards_step, 64, 0, b + (_c & 0)) in
  let cnt = n / 16 in
  let _ok = iterate(replay_step, cnt, 0, b + (_r & 0)) in
  compute_tree_head(b + (_ok & 0));

/// Emits chaos/endurance statistics summary to stdout.
effect(write, mmap) fn emit_stats(b:int, sh_hits:int) -> int =
  let base = 163840 in
  let p3 = wr_c_pack8(b, base, 1029906499, 4) in
  let p4 = put_u5(b, p3, ch_ctr_get(b, 16)) in
  let p7 = wr_c_pack8(b, p4, 4026656, 3) in
  let p8 = put_u5(b, p7, ch_ctr_get(b, 24)) in
  let p11 = wr_c_pack8(b, p8, 4026400, 3) in
  let p12 = put_u5(b, p11, ch_ctr_get(b, 32)) in
  let p15 = wr_c_pack8(b, p12, 4026912, 3) in
  let p16 = put_u5(b, p15, ch_ctr_get(b, 40)) in
  let p19 = wr_c_pack8(b, p16, 4022816, 3) in
  let p20 = put_u5(b, p19, ch_ctr_get(b, 8)) in
  let p24 = wr_c_pack8(b, p20, 1030255392, 4) in
  let p25 = put_u5(b, p24, sh_hits) in
  let p29 = wr_c_pack8(b, p25, 1030120224, 4) in
  let p30 = put_u5(b, p29, ch_ctr_get(b, 48)) in
  let p34 = wr_c_pack8(b, p30, 1030908960, 4) in
  let p35 = put_u5(b, p34, ch_ctr_get(b, 64)) in
  let p39 = wr_c_pack8(b, p35, 1030906656, 4) in
  let p40 = put_u5(b, p39, ch_ctr_get(b, 72)) in
  let p41 = wr_c(b, p40, 10) in
  let _w = sys_write(1, b + base, p41 - base) in
  0 + (_w & 0);

/// Runs the configured multi-epoch chaos test suite.
effect(openat, read, write, close, unlinkat, clock_gettime, mmap, exit_group) fn run_chaos(b:int) -> int =
  let e0 = run_one_epoch(b, 0) in
  let e1 = run_one_epoch(b + e0, 1) in
  let e2 = run_one_epoch(b + e1, 2) in
  let e3 = run_one_epoch(b + e2, 3) in
  let e4 = run_one_epoch(b + e3, 4) in
  let e5 = run_one_epoch(b + e4, 5) in
  let e6 = run_one_epoch(b + e5, 6) in
  let e7 = run_one_epoch(b + e6, 7) in
  let e8 = run_one_epoch(b + e7, 8) in
  let e9 = run_one_epoch(b + e8, 9) in
  let bx = b + e9 in
  let sh_hits = iterate(count_shards_step, 64, 0, bx) in
  let head1 = compute_tree_head(bx + (sh_hits & 0)) in
  let n_log = ch_ctr_get(bx, 56) in
  let ok_wr = write_txlog(bx, n_log) in
  let head2 = replay_txlog(bx + (ok_wr & 0), n_log) in
  let _u = sys_unlinkat(0 - 100, bx + 57344, 0) in
  // Check exact Phase 4 gates:
  let c_ok = ch_ctr_get(bx, 16) == 940 ? 1 : 0 in
  let q_ok = ch_ctr_get(bx, 24) == 60 ? 1 : 0 in
  let p_ok = ch_ctr_get(bx, 32) == 940 ? 1 : 0 in
  let r_ok = ch_ctr_get(bx, 40) == 40 ? 1 : 0 in
  let cf_ok = ch_ctr_get(bx, 48) == 0 ? 1 : 0 in
  let sh_ok = sh_hits == 64 ? 1 : 0 in
  let lr_ok = ch_ctr_get(bx, 64) == 10 ? 1 : 0 in
  let cr_ok = ch_ctr_get(bx, 72) == 10 ? 1 : 0 in
  let cb_ok = ch_ctr_get(bx, 80) == 10 ? 1 : 0 in
  let rec_ok = (head2 == head1 && head1 != 0) ? 1 : 0 in
  let _es = emit_stats(bx + (_u & 0), sh_hits) in
  let pass = (c_ok + q_ok + p_ok + r_ok + cf_ok + sh_ok + lr_ok + cr_ok + cb_ok + rec_ok) == 10 ? 1 : 0 in
  let plen = wr_pf(bx, 57376, pass) in
  let _w = sys_write(pass == 1 ? 1 : 2, bx + 57376, plen) in
  (pass == 1 ? 0 : 1) + (_w & 0) + (_es & 0);

/// Saves one shard snapshot to backup state.
effect(mmap) fn save_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, 400000 + sh * 8, rd_u64(b, sh * 8)) in
  let b2 = wr_u64(b1, 400512 + sh * 8, rd_u64(b1, 512 + sh * 8)) in
  acc + (b2 & 0);

/// Restores one shard snapshot from backup state.
effect(mmap) fn restore_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, rd_u64(b, 400000 + sh * 8)) in
  let b2 = wr_u64(b1, 512 + sh * 8, rd_u64(b1, 400512 + sh * 8)) in
  acc + (b2 & 0);

/// Restores shard state and replays subsequent transactions.
effect(openat, read, close, mmap) fn replay_from_saved(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + 98304, n_tx * 16) in
  let _c = sys_close(fd + (n & 0)) in
  let _r = iterate(restore_shards_step, 64, 0, b + (_c & 0)) in
  let cnt = n / 16 in
  let _ok = iterate(replay_step, cnt, 0, b + (_r & 0)) in
  compute_tree_head(b + (_ok & 0));

// Run one 10-epoch block (1,000 tx) with bounded txlog/proof ring + mid-run crash replay check
/// Runs a block of ten consecutive chaos epochs.
effect(openat, read, write, close, unlinkat, clock_gettime, mmap) fn run_block_10(b:int, blk:int) -> int =
  let _sv = iterate(save_shards_step, 64, 0, b) in
  let b0 = ch_ctr_set(b + (_sv & 0), 56, 0) in
  let base_ep = blk * 10 in
  let e0 = run_one_epoch(b0, base_ep + 0) in
  let e1 = run_one_epoch(b0 + e0, base_ep + 1) in
  let e2 = run_one_epoch(b0 + e1, base_ep + 2) in
  let e3 = run_one_epoch(b0 + e2, base_ep + 3) in
  let e4 = run_one_epoch(b0 + e3, base_ep + 4) in
  let e5 = run_one_epoch(b0 + e4, base_ep + 5) in
  let e6 = run_one_epoch(b0 + e5, base_ep + 6) in
  let e7 = run_one_epoch(b0 + e6, base_ep + 7) in
  let e8 = run_one_epoch(b0 + e7, base_ep + 8) in
  let e9 = run_one_epoch(b0 + e8, base_ep + 9) in
  let bx = b0 + e9 in
  let h1 = compute_tree_head(bx) in
  let n_log = ch_ctr_get(bx, 56) in
  let ok_wr = write_txlog(bx, n_log) in
  let h2 = replay_from_saved(bx + (ok_wr & 0), n_log) in
  let _u = sys_unlinkat(0 - 100, bx + 57344, 0) in
  let b_ok = ((ok_wr == 1 ? 1 : 0) + (h2 == h1 ? 1 : 0) + (h1 != 0 ? 1 : 0)) == 3 ? 1 : 0 in
  b_ok + (_u & 0);

/// Runs the 10,000-operation endurance stress loop.
effect(openat, read, write, close, unlinkat, clock_gettime, mmap, exit_group) fn run_endurance_10k(b:int) -> int =
  let r0 = run_block_10(b, 0) in
  let r1 = run_block_10(b + (r0 & 0), 1) in
  let r2 = run_block_10(b + (r1 & 0), 2) in
  let r3 = run_block_10(b + (r2 & 0), 3) in
  let r4 = run_block_10(b + (r3 & 0), 4) in
  let r5 = run_block_10(b + (r4 & 0), 5) in
  let r6 = run_block_10(b + (r5 & 0), 6) in
  let r7 = run_block_10(b + (r6 & 0), 7) in
  let r8 = run_block_10(b + (r7 & 0), 8) in
  let r9 = run_block_10(b + (r8 & 0), 9) in
  let rep_ok = r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 in
  let sh_hits = iterate(count_shards_step, 64, 0, b + (rep_ok & 0)) in
  let c_ok = ch_ctr_get(b, 16) == 9400 ? 1 : 0 in
  let q_ok = ch_ctr_get(b, 24) == 600 ? 1 : 0 in
  let p_ok = ch_ctr_get(b, 32) == 9400 ? 1 : 0 in
  let r_ok = ch_ctr_get(b, 40) == 400 ? 1 : 0 in
  let cf_ok = ch_ctr_get(b, 48) == 0 ? 1 : 0 in
  let sh_ok = sh_hits == 64 ? 1 : 0 in
  let lr_ok = ch_ctr_get(b, 64) == 100 ? 1 : 0 in
  let cr_ok = ch_ctr_get(b, 72) == 100 ? 1 : 0 in
  let cb_ok = ch_ctr_get(b, 80) == 100 ? 1 : 0 in
  let rp_ok = rep_ok == 10 ? 1 : 0 in
  let _es = emit_stats(b + (rp_ok & 0), sh_hits) in
  let pass = (c_ok + q_ok + p_ok + r_ok + cf_ok + sh_ok + lr_ok + cr_ok + cb_ok + rp_ok) == 10 ? 1 : 0 in
  let plen = wr_pf(b, 57376, pass) in
  let _w = sys_write(pass == 1 ? 1 : 2, b + 57376, plen) in
  (pass == 1 ? 0 : 1) + (_w & 0) + (_es & 0);

/// Entry point for the gsd 1000-cycle chaos test.
effect(openat, read, write, close, unlinkat, clock_gettime, mmap, exit_group) fn main() -> int =
  let b0 = sys_mmap_rw(524288) in
  let b = wr_path(b0, 57344) in
  let argc = cli_argc() in
  argc < 2 ? run_chaos(b) :
  let a1 = cli_argv_ptr(1) in
  (gsdc_cstr_len(a1, 16) == 10 && buf_u64(a1, 0) == 7310580710873705773 && buf_u64(a1, 3) == 32777976880196709) ?
    run_chaos(b) :
  (gsdc_cstr_len(a1, 16) == 11 && buf_u64(a1, 0) == 7021803843233328429 && buf_u64(a1, 4) == 28538298380219748) ?
    run_endurance_10k(b) :
    2;
