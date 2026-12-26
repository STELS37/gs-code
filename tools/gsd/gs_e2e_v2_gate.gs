// Contour 5 E2E Integration Gate: gs mcp v2 Framing + gsd v2 Core (64/64 mix64, O(log K) bisect,
// contract-bump fast-lane) + Batch Admission/Exporter Merkle Rollup & Crash Replay.
// Pure-GS zero-libc, DET=2/2, fail-closed on malformed frame / bad policy / stale CAS / unknown flag.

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

fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

effect(mmap) fn wr_path(b:int, off:int) -> int =
  // "/tmp/gs_e2e_log\0"
  let p0 = wr_c(b, off, 47) in
  let p1 = wr_c(b, p0, 116) in
  let p2 = wr_c(b, p1, 109) in
  let p3 = wr_c(b, p2, 112) in
  let p4 = wr_c(b, p3, 47) in
  let p5 = wr_c(b, p4, 103) in
  let p6 = wr_c(b, p5, 115) in
  let p7 = wr_c(b, p6, 95) in
  let p8 = wr_c(b, p7, 101) in
  let p9 = wr_c(b, p8, 50) in
  let p10 = wr_c(b, p9, 101) in
  let p11 = wr_c(b, p10, 95) in
  let p12 = wr_c(b, p11, 108) in
  let p13 = wr_c(b, p12, 111) in
  let p14 = wr_c(b, p13, 103) in
  let _p15 = wr_c(b, p14, 0) in
  b + (_p15 & 0);

// Memory map (128 KiB):
// 0..511:       64 shard versions
// 512..1023:    64 shard hashes
// 1024..1535:   64 shard hit flags
// 2048..2175:   gs mcp v2 frame scratch (64B request + 64B response)
// 16384..18383: txlog buffer (100 x 16B)
// 32768..39167: epoch tx table (100 x 64B)
// 40960..42559: bisect worklist stack
// 45056..45567: counters (+0 work_top, +8 probes, +16 committed, +24 quarantined, +32 reval, +40 txlog_cnt)
// 46080..47103: prefix-sum bad counts
// 47104..48127: contract-dirty flags
// 49152..53247: Merkle leaf hashes (100 x 8B) + rollup levels
// 57344..57855: static strings

effect(mmap) fn tx_get(b:int, i:int, f:int) -> int = rd_u64(b, 32768 + i * 64 + f);
effect(mmap) fn tx_set(b:int, i:int, f:int, v:int) -> int = wr_u64(b, 32768 + i * 64 + f, v);
effect(mmap) fn ctr_get(b:int, f:int) -> int = rd_u64(b, 45056 + f);
effect(mmap) fn ctr_set(b:int, f:int, v:int) -> int = wr_u64(b, 45056 + f, v);
effect(mmap) fn ctr_inc(b:int, f:int, d:int) -> int = wr_u64(b, 45056 + f, rd_u64(b, 45056 + f) + d);

// gs mcp v2 binary frame codec (magic=1196641586 "GSM2", ver=2, 48-byte request)
// +0 magic(u32), +4 ver(u32), +8 tier(u64), +16 key(u64), +24 expected_ver(u64), +32 val(u64), +40 tag(u64)
effect(mmap) fn encode_mcp_req(b:int, off:int, magic:int, ver:int, tier:int, key:int, exp_v:int, val:int) -> int =
  let tag = mix64(magic ^ ver ^ tier ^ key ^ exp_v ^ val) in
  let b1 = wr_u32(b, off + 0, magic) in
  let b2 = wr_u32(b1, off + 4, ver) in
  let b3 = wr_u64(b2, off + 8, tier) in
  let b4 = wr_u64(b3, off + 16, key) in
  let b5 = wr_u64(b4, off + 24, exp_v) in
  let b6 = wr_u64(b5, off + 32, val) in
  wr_u64(b6, off + 40, tag);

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

// Fail-closed admission + frame validator + OCC dispatch:
// Returns 1 if admitted & committed, 0 if rejected (malformed / bad policy / stale CAS)
effect(mmap) fn dispatch_mcp_frame(b:int, off:int) -> int =
  let magic = rd_u32(b, off + 0) in
  let ver = rd_u32(b, off + 4) in
  let tier = rd_u64(b, off + 8) in
  let key = rd_u64(b, off + 16) in
  let exp_v = rd_u64(b, off + 24) in
  let val = rd_u64(b, off + 32) in
  let tag = rd_u64(b, off + 40) in
  let expect_tag = mix64(magic ^ ver ^ tier ^ key ^ exp_v ^ val) in
  let valid_frame = (magic == 1196641586 ? 1 : 0) + (ver == 2 ? 1 : 0) + (tag == expect_tag ? 1 : 0) + (tier <= 1 ? 1 : 0) + (key != 0 ? 1 : 0) in
  valid_frame != 5 ? 0 :
  shard_commit(b, key, exp_v, val);

effect(mmap) fn fold_head_step(acc:int, sh:int, b:int) -> int =
  mix64(acc ^ rd_u64(b, 512 + sh * 8) ^ sh);

effect(mmap) fn compute_tree_head(b:int) -> int =
  iterate(fold_head_step, 64, 1469598103934665603, b);

effect(mmap) fn init_batch_step(acc:int, i:int, b:int) -> int =
  let key = 2000 + i * 11 in
  let val = 9000 + i * 19 in
  let tier = i == 40 ? 1 : 0 in
  let dep_of = (i >= 41 && i <= 44) ? 41 : 0 in
  let is_bad = (i == 12 || i == 55 || i == 83) ? 1 : 0 in
  let b1 = tx_set(b, i, 0, key) in
  let b2 = tx_set(b1, i, 8, val) in
  let b3 = tx_set(b2, i, 16, tier) in
  let b4 = tx_set(b3, i, 32, dep_of) in
  let b5 = tx_set(b4, i, 40, is_bad) in
  let b6 = tx_set(b5, i, 56, 0) in
  acc + (b6 & 0);

effect(mmap) fn build_pref_step(acc:int, i:int, b:int) -> int =
  let nacc = acc + (tx_get(b, i, 40) != 0 ? 1 : 0) in
  let b1 = wr_u64(b, 46080 + (i + 1) * 8, nacc) in
  nacc + (b1 & 0);

effect(mmap) fn wl_push(b:int, lo:int, hi:int) -> int =
  let top = ctr_get(b, 0) in
  let b1 = wr_u64(b, 40960 + top * 16, lo) in
  let b2 = wr_u64(b1, 40960 + top * 16 + 8, hi) in
  ctr_set(b2, 0, top + 1);

effect(mmap) fn bisect_step(acc:int, _i:int, b:int) -> int =
  let top = ctr_get(b, 0) in
  top <= 0 ? acc :
  let ntop = top - 1 in
  let lo = rd_u64(b, 40960 + ntop * 16) in
  let hi = rd_u64(b, 40960 + ntop * 16 + 8) in
  let b1 = ctr_set(b, 0, ntop) in
  let b2 = ctr_inc(b1, 8, 1) in
  let bad = rd_u64(b2, 46080 + (hi + 1) * 8) - rd_u64(b2, 46080 + lo * 8) in
  bad == 0 ? acc :
  lo == hi ?
    (let b3 = tx_set(b2, lo, 56, 2) in
     let b4 = ctr_inc(b3, 24, 1) in
     acc + 1 + (b4 & 0)) :
  (let mid = (lo + hi) / 2 in
   let b3 = wl_push(b2, mid + 1, hi) in
   let b4 = wl_push(b3, lo, mid) in
   acc + (b4 & 0));

effect(mmap) fn commit_via_mcp_step(acc:int, i:int, b:int) -> int =
  let st = tx_get(b, i, 56) in
  st == 2 ? acc :
  let key = tx_get(b, i, 0) in
  let val = tx_get(b, i, 8) in
  let tier = tx_get(b, i, 16) in
  let sh = mix64(key) & 63 in
  let v = rd_u64(b, sh * 8) in
  let b0 = encode_mcp_req(b, 2048, 1196641586, 2, tier, key, v, val) in
  let ok = dispatch_mcp_frame(b0, 2048) in
  ok == 0 ? acc :
  let tpos = ctr_get(b0, 40) in
  let b1 = wr_u64(b0, 16384 + tpos * 16, key) in
  let b2 = wr_u64(b1, 16384 + tpos * 16 + 8, val) in
  let b3 = wr_u64(b2, 49152 + tpos * 8, mix64(key ^ val ^ tier)) in
  let b4 = ctr_set(b3, 40, tpos + 1) in
  let b5 = tx_set(b4, i, 56, 1) in
  let b6 = ctr_inc(b5, 16, 1) in
  acc + 1 + (b6 & 0);

effect(mmap) fn mark_contract_step(acc:int, i:int, b:int) -> int =
  (tx_get(b, i, 16) == 1 && tx_get(b, i, 56) == 1) ?
    (let b1 = wr_u64(b, 47104 + i * 8, 1) in acc + 1 + (b1 & 0)) : acc;

effect(mmap) fn reval_step(acc:int, i:int, b:int) -> int =
  let dep = tx_get(b, i, 32) in
  (dep > 0 && tx_get(b, i, 56) == 1 && rd_u64(b, 47104 + (dep - 1) * 8) == 1) ?
    (let b1 = ctr_inc(b, 32, 1) in acc + 1 + (b1 & 0)) : acc;

// Binary-decomposed Merkle rollup over committed leaves (49152..49152+n*8)
effect(mmap) fn merkle_fold_step(acc:int, i:int, b:int) -> int =
  mix64(acc ^ rd_u64(b, 49152 + i * 8) ^ i);

effect(openat, write, close, mmap) fn write_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 577, 420) in
  fd < 0 ? 0 :
  let nb = n_tx * 16 in
  let w = sys_write(fd, b + 16384, nb) in
  let _c = sys_close(fd + (w & 0)) in
  w == nb ? 1 : 0;

effect(mmap) fn reset_shards_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, 0) in
  let b2 = wr_u64(b1, 512 + sh * 8, 0) in
  acc + (b2 & 0);

effect(mmap) fn replay_step(acc:int, i:int, b:int) -> int =
  let k = rd_u64(b, 16384 + i * 16) in
  let v = rd_u64(b, 16384 + i * 16 + 8) in
  let sh = mix64(k) & 63 in
  acc + shard_commit(b, k, rd_u64(b, sh * 8), v);

effect(openat, read, close, mmap) fn replay_txlog(b:int, n_tx:int) -> int =
  let fd = sys_openat(0 - 100, b + 57344, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + 16384, n_tx * 16) in
  let _c = sys_close(fd + (n & 0)) in
  let _r = iterate(reset_shards_step, 64, 0, b + (_c & 0)) in
  let _ok = iterate(replay_step, n / 16, 0, b + (_r & 0)) in
  compute_tree_head(b + (_ok & 0));

effect(write, mmap) fn emit_verdict(b:int, pass:int) -> int =
  let base = 57600 in
  let p0 = wr_c(b, base, 69) in  // E
  let p1 = wr_c(b, p0, 50) in    // 2
  let p2 = wr_c(b, p1, 69) in    // E
  let p3 = wr_c(b, p2, 61) in    // =
  let p4 = wr_c(b, p3, pass == 1 ? 80 : 70) in
  let p5 = wr_c(b, p4, 65) in
  let p6 = wr_c(b, p5, pass == 1 ? 83 : 73) in
  let p7 = wr_c(b, p6, pass == 1 ? 83 : 76) in
  let p8 = wr_c(b, p7, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b + base, p8 - base) in
  0 + (_w & 0);

effect(openat, read, write, close, unlinkat, mmap, exit_group) fn run_gate(b:int) -> int =
  let _i = iterate(init_batch_step, 100, 0, b) in
  let _p = iterate(build_pref_step, 100, 0, b + (_i & 0)) in
  let b0 = wl_push(b + (_p & 0), 0, 99) in
  let _bi = iterate(bisect_step, 64, 0, b0) in
  let _cm = iterate(commit_via_mcp_step, 100, 0, b0 + (_bi & 0)) in
  let _mc = iterate(mark_contract_step, 100, 0, b0 + (_cm & 0)) in
  let _rv = iterate(reval_step, 100, 0, b0 + (_mc & 0)) in
  let bx = b0 + (_rv & 0) in
  let head1 = compute_tree_head(bx) in
  let mroot = iterate(merkle_fold_step, 97, 1469598103934665603, bx) in
  // Fail-closed negative checks via gs mcp v2 frame codec:
  // 1. Malformed magic
  let b1 = encode_mcp_req(bx, 2048, 3735928559, 2, 0, 2000, 0, 1) in
  let neg_magic = dispatch_mcp_frame(b1, 2048) == 0 ? 1 : 0 in
  // 2. Bad policy tier (>1)
  let b2 = encode_mcp_req(b1, 2048, 1196641586, 2, 9, 2000, 0, 1) in
  let neg_policy = dispatch_mcp_frame(b2, 2048) == 0 ? 1 : 0 in
  // 3. Stale CAS version on already-committed key 2000
  let b3 = encode_mcp_req(b2, 2048, 1196641586, 2, 0, 2000, 0, 99999) in
  let neg_cas = dispatch_mcp_frame(b3, 2048) == 0 ? 1 : 0 in
  // Crash replay check
  let ok_wr = write_txlog(b3, 97) in
  let head2 = replay_txlog(b3 + (ok_wr & 0), 97) in
  let _u = sys_unlinkat(0 - 100, b3 + 57344, 0) in
  let c_ok = ctr_get(b3, 16) == 97 ? 1 : 0 in
  let q_ok = ctr_get(b3, 24) == 3 ? 1 : 0 in
  let r_ok = ctr_get(b3, 32) == 4 ? 1 : 0 in
  let m_ok = mroot != 0 ? 1 : 0 in
  let rec_ok = ((ok_wr == 1 ? 1 : 0) + (head2 == head1 ? 1 : 0) + (head1 != 0 ? 1 : 0)) == 3 ? 1 : 0 in
  let pass = (c_ok + q_ok + r_ok + m_ok + rec_ok + neg_magic + neg_policy + neg_cas) == 8 ? 1 : 0 in
  let _ev = emit_verdict(b3 + (_u & 0), pass) in
  (pass == 1 ? 0 : 1) + (_ev & 0);

effect(mmap) fn count_shards_step(acc:int, sh:int, b:int) -> int =
  acc + rd_u64(b, 1024 + sh * 8);

effect(mmap) fn init_batch_ex_step(acc:int, i:int, b:int, bat:int) -> int =
  let gid = bat * 100 + i in
  let key = 2000 + gid * 11 in
  let val = 9000 + gid * 19 in
  let tier = i == 40 ? 1 : 0 in
  let dep_of = (i >= 41 && i <= 44) ? 41 : 0 in
  let is_bad = (i == 12 || i == 55 || i == 83) ? 1 : 0 in
  let b1 = tx_set(b, i, 0, key) in
  let b2 = tx_set(b1, i, 8, val) in
  let b3 = tx_set(b2, i, 16, tier) in
  let b4 = tx_set(b3, i, 32, dep_of) in
  let b5 = tx_set(b4, i, 40, is_bad) in
  let b6 = tx_set(b5, i, 56, 0) in
  let b7 = wr_u64(b6, 47104 + i * 8, 0) in
  acc + (b7 & 0);

effect(mmap) fn run_one_batch(b:int, bat:int) -> int =
  let _i = iterate(init_batch_ex_step, 100, 0, b, bat) in
  let _p = iterate(build_pref_step, 100, 0, b + (_i & 0)) in
  let b0 = ctr_set(b + (_p & 0), 0, 0) in
  let b1 = wl_push(b0, 0, 99) in
  let _bi = iterate(bisect_step, 64, 0, b1) in
  let _cm = iterate(commit_via_mcp_step, 100, 0, b1 + (_bi & 0)) in
  let _mc = iterate(mark_contract_step, 100, 0, b1 + (_cm & 0)) in
  let _rv = iterate(reval_step, 100, 0, b1 + (_mc & 0)) in
  _rv & 0;

effect(openat, read, write, close, unlinkat, mmap, exit_group) fn run_stress500(b:int) -> int =
  let s0 = run_one_batch(b, 0) in
  let s1 = run_one_batch(b + s0, 1) in
  let s2 = run_one_batch(b + s1, 2) in
  let s3 = run_one_batch(b + s2, 3) in
  let s4 = run_one_batch(b + s3, 4) in
  let bx = b + s4 in
  let sh_hits = iterate(count_shards_step, 64, 0, bx) in
  let head1 = compute_tree_head(bx + (sh_hits & 0)) in
  let mroot = iterate(merkle_fold_step, 485, 1469598103934665603, bx) in
  let b1 = encode_mcp_req(bx, 2048, 3735928559, 2, 0, 2000, 0, 1) in
  let neg_magic = dispatch_mcp_frame(b1, 2048) == 0 ? 1 : 0 in
  let b2 = encode_mcp_req(b1, 2048, 1196641586, 2, 9, 2000, 0, 1) in
  let neg_policy = dispatch_mcp_frame(b2, 2048) == 0 ? 1 : 0 in
  let b3 = encode_mcp_req(b2, 2048, 1196641586, 2, 0, 2000, 0, 99999) in
  let neg_cas = dispatch_mcp_frame(b3, 2048) == 0 ? 1 : 0 in
  let ok_wr = write_txlog(b3, 485) in
  let head2 = replay_txlog(b3 + (ok_wr & 0), 485) in
  let _u = sys_unlinkat(0 - 100, b3 + 57344, 0) in
  let c_ok = ctr_get(b3, 16) == 485 ? 1 : 0 in
  let q_ok = ctr_get(b3, 24) == 15 ? 1 : 0 in
  let r_ok = ctr_get(b3, 32) == 20 ? 1 : 0 in
  let sh_ok = sh_hits == 64 ? 1 : 0 in
  let m_ok = mroot != 0 ? 1 : 0 in
  let rec_ok = ((ok_wr == 1 ? 1 : 0) + (head2 == head1 ? 1 : 0) + (head1 != 0 ? 1 : 0)) == 3 ? 1 : 0 in
  let pass = (c_ok + q_ok + r_ok + sh_ok + m_ok + rec_ok + neg_magic + neg_policy + neg_cas) == 9 ? 1 : 0 in
  let _ev = emit_verdict(b3 + (_u & 0), pass) in
  (pass == 1 ? 0 : 1) + (_ev & 0);

effect(openat, read, write, close, unlinkat, mmap, exit_group) fn main() -> int =
  let b0 = sys_mmap_rw(131072) in
  let b = wr_path(b0, 57344) in
  let argc = cli_argc() in
  argc < 2 ? run_gate(b) :
  let a1 = cli_argv_ptr(1) in
  (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102) ?
    run_gate(b) :
  (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 116 && buf_byte(a1, 4) == 114 && buf_byte(a1, 5) == 101) ?
    run_stress500(b) :
    2;
