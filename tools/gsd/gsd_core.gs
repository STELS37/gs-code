// Owner-Locked Master Plan v2.0 Phase 2: gsd Resident Zero-Libc Daemon Core v2
// Phase 1: 64-shard OCC + O(1) Symbol Index + O(1) Advisory TTL-Lease Table + TxLog + SIGKILL Replay
// Phase 2: Connected-Component Partitioning (gs_sym_impact) + O(log K) Speculative Epoch Bisect
//          + Proof-Carry Preservation + Two-Tier Ownership (Tier-0 OCC vs Tier-1 Contract-Bump Fast-Lane)

effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

effect(mmap) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

effect(mmap) fn wr_pass_fail(b:int, off:int, ok:int) -> int =
  let p0 = wr_c(b, off, 71) in
  let p1 = wr_c(b, p0, 83) in
  let p2 = wr_c(b, p1, 68) in
  let p3 = wr_c(b, p2, 95) in
  let p4 = wr_c(b, p3, 86) in
  let p5 = wr_c(b, p4, 50) in
  let p6 = wr_c(b, p5, 95) in
  let p7 = wr_c(b, p6, 80) in
  let p8 = wr_c(b, p7, 50) in
  let p9 = wr_c(b, p8, 61) in
  let p10 = wr_c(b, p9, ok == 1 ? 80 : 70) in
  let p11 = wr_c(b, p10, 65) in
  let p12 = wr_c(b, p11, ok == 1 ? 83 : 73) in
  let p13 = wr_c(b, p12, ok == 1 ? 83 : 76) in
  wr_c(b, p13, 10);

effect(mmap) fn init_strs(b:int) -> int =
  let _s0 = wr_u64(b, 57344, 7238242479561864239) in
  let _s1 = wr_u64(_s0, 57352, 7795300446233523807) in
  let _s2 = wr_u64(_s1, 57360, 26479) in
  let _s3 = wr_pass_fail(_s2, 57376, 1) in
  let _s4 = wr_pass_fail(_s2 + (_s3 & 0), 57408, 0) in
  _s2 + (_s4 & 0);

effect(mmap, clock_gettime) fn now_sec(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 56000) in
  rd_u64(b + (_r & 0), 56000);

effect() fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

effect(mmap) fn tx_get(b:int, i:int, f:int) -> int =
  rd_u64(b, 32768 + i * 64 + f);

effect(mmap) fn tx_set(b:int, i:int, f:int, val:int) -> int =
  wr_u64(b, 32768 + i * 64 + f, val);

effect(mmap) fn ctr_get(b:int, f:int) -> int =
  rd_u64(b, 45056 + f);

effect(mmap) fn ctr_set(b:int, f:int, val:int) -> int =
  wr_u64(b, 45056 + f, val);

effect(mmap) fn ctr_inc(b:int, f:int, d:int) -> int =
  wr_u64(b, 45056 + f, rd_u64(b, 45056 + f) + d);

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
  b2 >= 0 ? 1 : 0;

effect(mmap) fn sym_probe_step(acc:int, i:int, b:int, key:int, val:int) -> int =
  acc >= 0 ? acc :
  let base = (mix64(key) + i) & 255 in
  let off = 1024 + base * 16 in
  let k = rd_u64(b, off) in
  (k == 0 || k == key) ?
    (let b1 = wr_u64(b, off, key) in let b2 = wr_u64(b1, off + 8, val) in (b2 & 0) + base) :
    (0 - 1);

effect(mmap) fn sym_put(b:int, key:int, val:int) -> int =
  iterate(sym_probe_step, 16, 0 - 1, b, key, val);

effect(mmap) fn sym_get_step(acc:int, i:int, b:int, key:int) -> int =
  acc >= 0 ? acc :
  let base = (mix64(key) + i) & 255 in
  let off = 1024 + base * 16 in
  let k = rd_u64(b, off) in
  k == key ? rd_u64(b, off + 8) : (0 - 1);

effect(mmap) fn sym_get(b:int, key:int) -> int =
  iterate(sym_get_step, 16, 0 - 1, b, key);

effect(mmap) fn lease_step(acc:int, i:int, b:int, key:int, owner:int, now_s:int) -> int =
  acc >= 0 || acc == (0 - 2) ? acc :
  let slot = (mix64(key) + i) & 127 in
  let off = 5120 + slot * 32 in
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

effect(mmap) fn lease_acquire(b:int, key:int, owner:int, now_s:int) -> int =
  iterate(lease_step, 16, 0 - 1, b, key, owner, now_s);

effect(mmap) fn fold_head_step(acc:int, sh:int, b:int) -> int =
  let h = rd_u64(b, 512 + sh * 8) in
  mix64(acc ^ h ^ sh);

effect(mmap) fn compute_tree_head(b:int) -> int =
  iterate(fold_head_step, 64, 1469598103934665603, b);

effect(mmap) fn init_mixed_step(acc:int, i:int, b:int) -> int =
  let key = 1000 + i * 7 in
  let val = 5000 + i * 13 in
  let tier = i == 60 ? 1 : 0 in
  let dep_of = (i >= 61 && i <= 64) ? 61 : 0 in
  let is_bad = i == 17 ? 101 : (i == 43 ? 202 : (i == 88 ? 303 : 0)) in
  let wit = mix64(key ^ val ^ 918273645) in
  let b1 = tx_set(b, i, 0, key) in
  let b2 = tx_set(b1, i, 8, val) in
  let b3 = tx_set(b2, i, 16, tier) in
  let b4 = tx_set(b3, i, 24, i) in
  let b5 = tx_set(b4, i, 32, dep_of) in
  let b6 = tx_set(b5, i, 40, is_bad) in
  let b7 = tx_set(b6, i, 48, wit) in
  let b8 = tx_set(b7, i, 56, 0) in
  acc + (b8 & 0);

effect(mmap) fn part_comp_step(acc:int, i:int, b:int) -> int =
  let dep = tx_get(b, i, 32) in
  dep == 0 ? acc + 1 :
  let p_comp = tx_get(b, dep - 1, 24) in
  let b1 = tx_set(b, i, 24, p_comp) in
  acc + (b1 & 0);

effect(mmap) fn build_pref_step(acc:int, i:int, b:int) -> int =
  let bad = tx_get(b, i, 40) != 0 ? 1 : 0 in
  let nacc = acc + bad in
  let b1 = wr_u64(b, 46080 + (i + 1) * 8, nacc) in
  nacc + (b1 & 0);

effect(mmap) fn put_u4(b:int, pos:int, x:int) -> int =
  let d3 = (x / 1000) % 10 in
  let d2 = (x / 100) % 10 in
  let d1 = (x / 10) % 10 in
  let d0 = x % 10 in
  let p3 = x >= 1000 ? wr_c(b, pos, 48 + d3) : pos in
  let p2 = x >= 100 ? wr_c(b, p3, 48 + d2) : p3 in
  let p1 = x >= 10 ? wr_c(b, p2, 48 + d1) : p2 in
  wr_c(b, p1, 48 + d0);

effect(write, mmap) fn emit_ce_json(b:int, idx:int) -> int =
  let key = tx_get(b, idx, 0) in
  let comp = tx_get(b, idx, 24) in
  let err = tx_get(b, idx, 40) in
  let base = 65536 in
  let p0 = wr_c(b, base, 123) in
  let p1 = wr_c(b, p0, 34) in
  let p2 = wr_c(b, p1, 116) in
  let p3 = wr_c(b, p2, 120) in
  let p4 = wr_c(b, p3, 34) in
  let p5 = wr_c(b, p4, 58) in
  let p6 = put_u4(b, p5, idx) in
  let p7 = wr_c(b, p6, 44) in
  let p8 = wr_c(b, p7, 34) in
  let p9 = wr_c(b, p8, 107) in
  let p10 = wr_c(b, p9, 34) in
  let p11 = wr_c(b, p10, 58) in
  let p12 = put_u4(b, p11, key) in
  let p13 = wr_c(b, p12, 44) in
  let p14 = wr_c(b, p13, 34) in
  let p15 = wr_c(b, p14, 99) in
  let p16 = wr_c(b, p15, 34) in
  let p17 = wr_c(b, p16, 58) in
  let p18 = put_u4(b, p17, comp) in
  let p19 = wr_c(b, p18, 44) in
  let p20 = wr_c(b, p19, 34) in
  let p21 = wr_c(b, p20, 101) in
  let p22 = wr_c(b, p21, 34) in
  let p23 = wr_c(b, p22, 58) in
  let p24 = put_u4(b, p23, err) in
  let p25 = wr_c(b, p24, 125) in
  let p26 = wr_c(b, p25, 10) in
  let _w = sys_write(1, b + base, p26 - base) in
  0 + (_w & 0);

effect(mmap) fn wl_push(b:int, lo:int, hi:int) -> int =
  let top = ctr_get(b, 0) in
  let b1 = wr_u64(b, 40960 + top * 16, lo) in
  let b2 = wr_u64(b1, 40960 + top * 16 + 8, hi) in
  ctr_set(b2, 0, top + 1);

// Flat O(log K) speculative bisect step using O(1) prefix-sum oracle
effect(write, mmap) fn bisect_step(acc:int, _i:int, b:int) -> int =
  let top = ctr_get(b, 0) in
  top <= 0 ? acc :
  let ntop = top - 1 in
  let lo = rd_u64(b, 40960 + ntop * 16) in
  let hi = rd_u64(b, 40960 + ntop * 16 + 8) in
  let b1 = ctr_set(b, 0, ntop) in
  let b2 = ctr_inc(b1, 8, 1) in
  let cnt_bad = rd_u64(b2, 46080 + (hi + 1) * 8) - rd_u64(b2, 46080 + lo * 8) in
  cnt_bad == 0 ? acc :
  lo == hi ?
    (let b3 = tx_set(b2, lo, 56, 2) in
     let b4 = ctr_inc(b3, 24, 1) in
     let _e = emit_ce_json(b4, lo) in
     acc + 1 + (_e & 0)) :
  (let mid = (lo + hi) / 2 in
   let b3 = wl_push(b2, mid + 1, hi) in
   let b4 = wl_push(b3, lo, mid) in
   acc + (b4 & 0));

// Flat commit pass: commits all non-quarantined tx + preserves proof-carry witnesses
effect(mmap) fn commit_clean_step(acc:int, i:int, b:int) -> int =
  let st = tx_get(b, i, 56) in
  st == 2 ? acc :
  let key = tx_get(b, i, 0) in
  let val = tx_get(b, i, 8) in
  let tier = tx_get(b, i, 16) in
  let wit = tx_get(b, i, 48) in
  let sh = mix64(key) & 63 in
  let v = rd_u64(b, sh * 8) in
  let ok = shard_commit(b, key, v, val) in
  ok == 0 ? (let _c = ctr_inc(b, 64, 1) in acc + (_c & 0)) :
  let sp = sym_put(b, key, val) in
  let tpos = ctr_get(b, 80) in
  let b1 = wr_u64(b + (sp & 0), 16384 + tpos * 16, key) in
  let b2 = wr_u64(b1, 16384 + tpos * 16 + 8, val) in
  let b3 = ctr_set(b2, 80, tpos + 1) in
  let ppos = ctr_get(b3, 32) in
  let b4 = wr_u64(b3, 49152 + ppos * 16, key) in
  let b5 = wr_u64(b4, 49152 + ppos * 16 + 8, wit) in
  let b6 = ctr_set(b5, 32, ppos + 1) in
  let b7 = tx_set(b6, i, 56, 1) in
  let b8 = ctr_inc(b7, 16, 1) in
  let b9 = tier == 1 ? ctr_inc(b8, 56, 1) : ctr_inc(b8, 48, 1) in
  acc + 1 + (b9 & 0);

// Two-pass flat contract-bump fast-lane (zero nested iterate)
effect(mmap) fn mark_contract_step(acc:int, i:int, b:int) -> int =
  let tier = tx_get(b, i, 16) in
  let st = tx_get(b, i, 56) in
  (tier == 1 && st == 1) ?
    (let b1 = wr_u64(b, 47104 + i * 8, 1) in acc + 1 + (b1 & 0)) :
    acc;

effect(mmap) fn reval_consumer_step(acc:int, i:int, b:int) -> int =
  let dep = tx_get(b, i, 32) in
  let st = tx_get(b, i, 56) in
  (dep > 0 && st == 1 && rd_u64(b, 47104 + (dep - 1) * 8) == 1) ?
    (let b1 = tx_set(b, i, 56, 3) in
     let b2 = ctr_inc(b1, 40, 1) in
     acc + 1 + (b2 & 0)) :
    acc;

effect(openat, write, close, mmap) fn write_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 577, 420) in
  fd < 0 ? 0 :
  let nbytes = n_tx * 16 in
  let w = sys_write(fd, b + 16384, nbytes) in
  let _c = sys_close(fd + (w & 0)) in
  w == nbytes ? 1 : 0;

effect(mmap) fn reset_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, 0) in
  let b2 = wr_u64(b1, 512 + sh * 8, 0) in
  acc + (b2 & 0);

effect(mmap) fn replay_step(acc:int, i:int, b:int) -> int =
  let key = rd_u64(b, 16384 + i * 16) in
  let val = rd_u64(b, 16384 + i * 16 + 8) in
  let sh = mix64(key) & 63 in
  let v = rd_u64(b, sh * 8) in
  acc + shard_commit(b, key, v, val);

effect(openat, read, close, mmap) fn replay_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + 16384, n_tx * 16) in
  let _c = sys_close(fd + (n & 0)) in
  let _r = iterate(reset_shards_step, 64, 0, b + (_c & 0)) in
  let cnt = n / 16 in
  let _ok = iterate(replay_step, cnt, 0, b + (_r & 0)) in
  compute_tree_head(b + (_ok & 0));

effect(write, mmap) fn emit_stats(b:int) -> int =
  let base = 65536 in
  let p0 = wr_c(b, base, 83) in
  let p1 = wr_c(b, p0, 32) in
  let p2 = wr_c(b, p1, 99) in
  let p3 = wr_c(b, p2, 61) in
  let p4 = put_u4(b, p3, ctr_get(b, 16)) in
  let p5 = wr_c(b, p4, 32) in
  let p6 = wr_c(b, p5, 113) in
  let p7 = wr_c(b, p6, 61) in
  let p8 = put_u4(b, p7, ctr_get(b, 24)) in
  let p9 = wr_c(b, p8, 32) in
  let p10 = wr_c(b, p9, 112) in
  let p11 = wr_c(b, p10, 61) in
  let p12 = put_u4(b, p11, ctr_get(b, 32)) in
  let p13 = wr_c(b, p12, 32) in
  let p14 = wr_c(b, p13, 114) in
  let p15 = wr_c(b, p14, 61) in
  let p16 = put_u4(b, p15, ctr_get(b, 40)) in
  let p17 = wr_c(b, p16, 32) in
  let p18 = wr_c(b, p17, 98) in
  let p19 = wr_c(b, p18, 61) in
  let p20 = put_u4(b, p19, ctr_get(b, 8)) in
  let p21 = wr_c(b, p20, 32) in
  let p22 = wr_c(b, p21, 99) in
  let p23 = wr_c(b, p22, 111) in
  let p24 = wr_c(b, p23, 61) in
  let p25 = put_u4(b, p24, ctr_get(b, 72)) in
  let p26 = wr_c(b, p25, 10) in
  let _w = sys_write(1, b + base, p26 - base) in
  0 + (_w & 0);

effect(openat, read, write, close, unlinkat, clock_gettime, mmap, exit_group) fn run_selftest(b:int) -> int =
  let _i = iterate(init_mixed_step, 100, 0, b) in
  let n_comp = iterate(part_comp_step, 100, 0, b + (_i & 0)) in
  let b1 = ctr_set(b, 72, n_comp) in
  let _pf = iterate(build_pref_step, 100, 0, b1) in
  let b2 = wl_push(b1 + (_pf & 0), 0, 99) in
  let _bi = iterate(bisect_step, 64, 0, b2) in
  let _cm = iterate(commit_clean_step, 100, 0, b2 + (_bi & 0)) in
  let _mc = iterate(mark_contract_step, 100, 0, b2 + (_cm & 0)) in
  let _rv = iterate(reval_consumer_step, 100, 0, b2 + (_mc & 0)) in
  let head1 = compute_tree_head(b2 + (_rv & 0)) in
  let c_ok = ctr_get(b2, 16) == 97 ? 1 : 0 in
  let q_ok = ctr_get(b2, 24) == 3 ? 1 : 0 in
  let p_ok = ctr_get(b2, 32) == 97 ? 1 : 0 in
  let r_ok = ctr_get(b2, 40) == 4 ? 1 : 0 in
  let t0_ok = ctr_get(b2, 48) == 96 ? 1 : 0 in
  let t1_ok = ctr_get(b2, 56) == 1 ? 1 : 0 in
  let cf_ok = ctr_get(b2, 64) == 0 ? 1 : 0 in
  let co_ok = ctr_get(b2, 72) == 96 ? 1 : 0 in
  let q_abs = (sym_get(b2, 1000 + 17 * 7) < 0 && sym_get(b2, 1000 + 43 * 7) < 0 && sym_get(b2, 1000 + 88 * 7) < 0) ? 1 : 0 in
  let sv = sym_get(b2, 1000 + 42 * 7) in
  let ok_idx = sv == (5000 + 42 * 13) ? 1 : 0 in
  let t0 = now_sec(b2) in
  let l1 = lease_acquire(b2, 7777, 1, t0) in
  let l2 = lease_acquire(b2 + (l1 & 0), 7777, 2, t0 + 10) in
  let l3 = lease_acquire(b2 + (l2 & 0), 7777, 2, t0 + 95) in
  let ok_lease = (l1 >= 0 && l2 == (0 - 2) && l3 == l1) ? 1 : 0 in
  let ok_wr = write_txlog(b2, 97) in
  let head2 = replay_txlog(b2 + (ok_wr & 0), 97) in
  let ok_rec = (head2 == head1 && head1 != 0) ? 1 : 0 in
  let _u = sys_unlinkat(0 - 100, b2 + 57344, 0) in
  let stale = shard_commit(b2, 1000, 0, 9999) in
  let ok_occ = stale == 0 ? 1 : 0 in
  let _es = emit_stats(b2 + (ok_occ & 0)) in
  let pass = (c_ok + q_ok + p_ok + r_ok + t0_ok + t1_ok + cf_ok + co_ok + q_abs + ok_idx + ok_lease + ok_wr + ok_rec + ok_occ) == 14 ? 1 : 0 in
  let _chk = (_u & 0) + (_es & 0) in
  pass == 1 ? (let _w = sys_write(1, b2 + 57376, 15) in 0 + (_w & 0) + _chk) :
              (let _w = sys_write(2, b2 + 57408, 15) in 1 + (_w & 0) + _chk);

effect(openat, read, write, close, unlinkat, clock_gettime, mmap, exit_group) fn main() -> int =
  let b0 = sys_mmap_rw(262144) in
  let b = init_strs(b0) in
  let argc = cli_argc() in
  argc < 2 ? run_selftest(b) :
  let a1 = cli_argv_ptr(1) in
  buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 ?
    run_selftest(b) :
    2;
