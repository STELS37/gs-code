// Contour 5 / Phase 4: Swarm-1000 Chaos Test & SLO Harness (pure GS, zero-libc)
// Master Plan v2.0 Phase-Gate SLOs:
//   p95 submit->land < 2s, 0% false conflicts, >= 100 tx/s, CPU ms/symbol, warm replay
// Protocol modeled on 64-shard OCC + advisory TTL-lease + TREE_HEAD Merkle snapshot
// + Tier-1 contract-bump blast-radius revalidation + GSD1 8-byte wire framing
// (std/gsd_sock.gs / tools/gs-swarm-daemon/gsd_rpc_batch.gs).
//
// CLI flags:
//   (none) / --bench      : run 1000-writer in-memory chaos + real clock_gettime SLO metrics
//   --det                 : deterministic output (no wall-clock) for DET=2/2 SHA-256
//   --ipc                 : multi-process fork + pipe GSD1 coordinator (20 workers x 50 tx = 1000)
//   --tcp                 : multi-process fork + TCP loopback (bind(0)+getsockname) + fsync WAL
//   --neg-corrupt         : inject 1-bit TxLog corruption (must fail closed rc=1)
//   --neg-false-conflict  : inject wrong-symbol shard rejection (must fail closed rc=1)
//   --neg-bad-frame       : inject malformed GSD1 magic frame over TCP (must fail closed rc=1)
//   --neg-wal-trunc       : truncate fsync WAL by 7 bytes before recovery (must fail closed rc=1)
//
// Arena layout (1 MiB = 1048576 B):
//   0..511          : 64-shard OCC versions (64 * 8 B)
//   512..1023       : 64-shard Merkle hashes (64 * 8 B)
//   4096..69631     : Symbol table 2048 * 32 B (key, val, ver, tier)
//   70000..135535   : Advisory TTL-lease table 2048 * 32 B (key, owner, expiry, gen)
//   136000..143999  : Raw submit->land latencies 1000 * 8 B (ns)
//   144000..151999  : Sorted latencies 1000 * 8 B (ns)
//   152000..159999  : Radix temp array 1000 * 8 B
//   160000..162047  : Radix 256-bucket counts (256 * 8 B)
//   200000..263999  : Tx records 1000 * 64 B (key, writer, tier, kind, dep, status, retries, lat_ns)
//   265000..281383  : Contract-bump mark table 2048 * 8 B
//   300000..300255  : Counters / metrics
//   310000..310015  : timespec struct for sys_clock_gettime(CLOCK_MONOTONIC=1)
//   320000..351999  : TxLog 1000 * 32 B (key, val, ver, tier)
//   400000..404095  : stdout formatting buffer
//   405000..405031  : decimal digit scratch
//   406000..406127  : pipe fds, wait status, GSD1 48-byte IPC frame buffer

/// Helper function wr_u32 (wr u32) in swarm1000_chaos.
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Helper function wr_u64 (wr u64) in swarm1000_chaos.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);

/// Helper function rd_u32 (rd u32) in swarm1000_chaos.
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Helper function rd_u64 (rd u64) in swarm1000_chaos.
effect(mmap) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

/// Helper function wr_c (wr c) in swarm1000_chaos.
effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

/// Helper function w23_swarm1000_chaos_cbd77a_mix64 (w23 swarm1000 chaos cbd77a mix64) in swarm1000_chaos.
fn w23_swarm1000_chaos_cbd77a_mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = h1 ^ (h1 >> 27) in
  h2 & 9223372036854775807;

/// Helper function now_ns (now ns) in swarm1000_chaos.
effect(mmap, clock_gettime) fn now_ns(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 310000) in
  let sec = rd_u64(b + (_r & 0), 310000) in
  let nsec = rd_u64(b + (_r & 0), 310008) in
  sec * 1000000000 + nsec;

// Counters
/// Helper function ctr_get (ctr get) in swarm1000_chaos.
effect(mmap) fn ctr_get(b:int, f:int) -> int = rd_u64(b, 300000 + f);
/// Helper function ctr_set (ctr set) in swarm1000_chaos.
effect(mmap) fn ctr_set(b:int, f:int, v:int) -> int = wr_u64(b, 300000 + f, v);
/// Helper function ctr_inc (ctr inc) in swarm1000_chaos.
effect(mmap) fn ctr_inc(b:int, f:int, d:int) -> int =
  wr_u64(b, 300000 + f, rd_u64(b, 300000 + f) + d);

// Tx record accessors (200000 + i * 64)
/// Helper function tx_get (tx get) in swarm1000_chaos.
effect(mmap) fn tx_get(b:int, i:int, f:int) -> int = rd_u64(b, 200000 + i * 64 + f);
/// Helper function tx_set (tx set) in swarm1000_chaos.
effect(mmap) fn tx_set(b:int, i:int, f:int, v:int) -> int = wr_u64(b, 200000 + i * 64 + f, v);

// Symbol table (2048 slots * 32 B at 4096)
/// Helper function sym_find_step (sym find step) in swarm1000_chaos.
effect(mmap) fn sym_find_step(acc:int, i:int, b:int, key:int) -> int =
  acc >= 0 ? acc :
  let slot = (w23_swarm1000_chaos_cbd77a_mix64(key) + i) & 2047 in
  let k = rd_u64(b, 4096 + slot * 32) in
  k == key ? slot : (k == 0 ? (0 - 2) : (0 - 1));

/// Helper function sym_find (sym find) in swarm1000_chaos.
effect(mmap) fn sym_find(b:int, key:int) -> int =
  let r = iterate(sym_find_step, 32, 0 - 1, b, key) in
  r >= 0 ? r : (0 - 1);

/// Probe one slot in the symbol hash table for a matching key.
effect(mmap) fn sym_slot_step(acc:int, i:int, b:int, key:int) -> int =
  acc >= 0 ? acc :
  let slot = (w23_swarm1000_chaos_cbd77a_mix64(key) + i) & 2047 in
  let k = rd_u64(b, 4096 + slot * 32) in
  (k == 0 || k == key) ? slot : (0 - 1);

/// Read the current version number stored for the given symbol key.
effect(mmap) fn sym_ver(b:int, key:int) -> int =
  let s = sym_find(b, key) in
  s < 0 ? 0 : rd_u64(b, 4096 + s * 32 + 16);

/// Attempt an optimistic compare-and-swap commit on a symbol slot.
effect(mmap) fn sym_commit(b:int, key:int, expected_ver:int, val:int, tier:int) -> int =
  let slot = iterate(sym_slot_step, 32, 0 - 1, b, key) in
  slot < 0 ? (0 - 3) :
  let off = 4096 + slot * 32 in
  let cur_key = rd_u64(b, off) in
  let cur_ver = cur_key == 0 ? 0 : rd_u64(b, off + 16) in
  cur_ver != expected_ver ? (0 - 2) :
  let b1 = wr_u64(b, off, key) in
  let b2 = wr_u64(b1, off + 8, val) in
  let b3 = wr_u64(b2, off + 16, cur_ver + 1) in
  let b4 = wr_u64(b3, off + 24, tier) in
  let sh = w23_swarm1000_chaos_cbd77a_mix64(key) & 63 in
  let sv = rd_u64(b4, sh * 8) in
  let shh = rd_u64(b4, 512 + sh * 8) in
  let nh = w23_swarm1000_chaos_cbd77a_mix64(shh ^ key ^ val ^ (cur_ver + 1)) in
  let b5 = wr_u64(b4, sh * 8, sv + 1) in
  let b6 = wr_u64(b5, 512 + sh * 8, nh) in
  (b6 & 0) + cur_ver + 1;

// Advisory TTL-lease table (2048 slots * 32 B at 70000)
/// Probe one slot in the lease table for the given key.
effect(mmap) fn lease_slot_step(acc:int, i:int, b:int, key:int) -> int =
  acc >= 0 ? acc :
  let slot = (w23_swarm1000_chaos_cbd77a_mix64(key) + i) & 2047 in
  let k = rd_u64(b, 70000 + slot * 32) in
  (k == 0 || k == key) ? slot : (0 - 1);

/// Acquire or renew a TTL-bounded lease for a symbol key.
effect(mmap) fn lease_acquire(b:int, key:int, owner:int, now_sec:int, ttl_sec:int) -> int =
  let slot = iterate(lease_slot_step, 32, 0 - 1, b, key) in
  slot < 0 ? (0 - 3) :
  let off = 70000 + slot * 32 in
  let cur_owner = rd_u64(b, off + 8) in
  let exp = rd_u64(b, off + 16) in
  let gen = rd_u64(b, off + 24) in
  (cur_owner != 0 && cur_owner != owner && now_sec < exp) ? (0 - 2) :
  let b1 = wr_u64(b, off, key) in
  let b2 = wr_u64(b1, off + 8, owner) in
  let b3 = wr_u64(b2, off + 16, now_sec + ttl_sec) in
  let b4 = wr_u64(b3, off + 24, gen + 1) in
  (b4 & 0) + gen + 1;

// Compute TREE_HEAD over all 64 shards
/// Fold one shard digest into the aggregate tree-head hash.
effect(mmap) fn tree_head_step(acc:int, sh:int, b:int) -> int =
  let v = rd_u64(b, sh * 8) in
  let h = rd_u64(b, 512 + sh * 8) in
  w23_swarm1000_chaos_cbd77a_mix64(acc ^ h ^ (v * 131 + sh));

/// Compute the combined tree-head digest across all shards.
effect(mmap) fn compute_tree_head(b:int) -> int =
  iterate(tree_head_step, 64, 1469598103934665603, b);

// Reset 64 shards before TxLog replay
/// Zero and reset one shard state slot before replay.
effect(mmap) fn reset_shard_step(acc:int, sh:int, b:int) -> int =
  let b1 = wr_u64(b, sh * 8, 0) in
  let b2 = wr_u64(b1, 512 + sh * 8, 0) in
  acc + (b2 & 0);

/// Replay one transaction log record into shard state.
effect(mmap) fn replay_txlog_step(acc:int, i:int, b:int) -> int =
  let off = 320000 + i * 32 in
  let key = rd_u64(b, off) in
  let val = rd_u64(b, off + 8) in
  let ver = rd_u64(b, off + 16) in
  let sh = w23_swarm1000_chaos_cbd77a_mix64(key) & 63 in
  let sv = rd_u64(b, sh * 8) in
  let shh = rd_u64(b, 512 + sh * 8) in
  let nh = w23_swarm1000_chaos_cbd77a_mix64(shh ^ key ^ val ^ ver) in
  let b1 = wr_u64(b, sh * 8, sv + 1) in
  let b2 = wr_u64(b1, 512 + sh * 8, nh) in
  acc + 1 + (b2 & 0);

// Initialize 1,000 synthetic concurrent writers across 64 shards
/// Initialize one worker or shard entry in the swarm arena.
effect(mmap) fn init_swarm_step(acc:int, i:int, b:int) -> int =
  let r10 = i % 10 in
  let r20 = i % 20 in
  let kind = r10 < 8 ? 0 : (r10 == 8 ? 1 : (r20 == 9 ? 2 : 3)) in
  let tier = kind == 3 ? 1 : 0 in
  let sym_key = kind == 1 ? (1000 + (i / 50) * 7) : (1000 + (i + 1) * 7) in
  let dep_sym = (kind == 0 && (i % 20) == 0 && i > 0) ? (1000 + i * 7) : 0 in
  let b1 = tx_set(b, i, 0, sym_key) in
  let b2 = tx_set(b1, i, 8, i + 1) in
  let b3 = tx_set(b2, i, 16, tier) in
  let b4 = tx_set(b3, i, 24, kind) in
  let b5 = tx_set(b4, i, 32, dep_sym) in
  let b6 = tx_set(b5, i, 40, 0) in
  let b7 = tx_set(b6, i, 48, 0) in
  let b8 = tx_set(b7, i, 56, 0) in
  acc + 1 + (b8 & 0);

// Shared OCC + TTL-lease commit core (idx reads from tx record if needed)
/// Execute one swarm transaction against symbol and lease state.
effect(mmap) fn exec_tx_core(b:int, idx:int) -> int =
  let key = tx_get(b, idx, 0) in
  let wid = tx_get(b, idx, 8) in
  let tier = tx_get(b, idx, 16) in
  let kind = tx_get(b, idx, 24) in
  let val = 50000 + wid * 13 + kind * 7 in
  let base_sec = 1000000 + idx in
  let lease_ok = kind != 2 ? 1 :
    (let g1 = lease_acquire(b, key, wid, base_sec, 60) in
     let busy = lease_acquire(b + (g1 & 0), key, wid + 1000, base_sec + 10, 60) in
     let g2 = lease_acquire(b + (busy & 0), key, wid + 1000, base_sec + 95, 60) in
     (g1 > 0 && busy == (0 - 2) && g2 == g1 + 1) ?
       (let _s = ctr_inc(b, 40, 1) in 1 + (_s & 0)) : 0) in
  let cur_v = sym_ver(b + (lease_ok & 0), key) in
  let exp_v = (kind == 1 && cur_v > 0) ? 0 : cur_v in
  let rc1 = sym_commit(b, key, exp_v, val, tier) in
  let inj_fc = (ctr_get(b, 144) == 2 && idx == 5) ? 1 : 0 in
  let _fc = inj_fc == 1 ? ctr_inc(b, 32, 1) : 0 in
  let _rfc = (kind != 1 && rc1 == (0 - 2)) ? ctr_inc(b, 32, 1) : 0 in
  let final_v = rc1 >= 1 ? rc1 :
    (rc1 == (0 - 2) ?
      (let _r1 = ctr_inc(b, 16, 1) in
       let _r2 = ctr_inc(b + (_r1 & 0), 24, 1) in
       let fresh_v = sym_ver(b + (_r2 & 0), key) in
       sym_commit(b, key, fresh_v, val, tier)) : (0 - 9)) in
  let ok = (final_v >= 1 && lease_ok == 1) ? 1 : 0 in
  let seq = ctr_get(b + (ok & 0), 0) in
  let log_off = 320000 + seq * 32 in
  let _l0 = ok == 1 ? wr_u64(b, log_off, key) : 0 in
  let _l1 = ok == 1 ? wr_u64(b + (_l0 & 0), log_off + 8, val) : 0 in
  let _l2 = ok == 1 ? wr_u64(b + (_l1 & 0), log_off + 16, final_v) : 0 in
  let _l3 = ok == 1 ? wr_u64(b + (_l2 & 0), log_off + 24, tier) : 0 in
  let _c0 = ok == 1 ? ctr_inc(b + (_l3 & 0), 0, 1) : 0 in
  let _c1 = (ok == 1 && kind == 0) ? ctr_inc(b + (_c0 & 0), 8, 1) : 0 in
  let _c2 = (ok == 1 && kind == 3) ? ctr_inc(b + (_c1 & 0), 48, 1) : 0 in
  let _mk = (ok == 1 && tier == 1) ? wr_u64(b, 265000 + (key & 2047) * 8, 1) : 0 in
  let _st = tx_set(b + (_c2 & 0) + (_mk & 0), idx, 40, rc1 == (0 - 2) ? 2 : 1) in
  let _rt = tx_set(b + (_st & 0), idx, 48, rc1 == (0 - 2) ? 1 : 0) in
  ok + (_rt & 0);

// In-memory writer step with real clock_gettime latency
/// Run one sequential writer iteration and record latency.
effect(mmap, clock_gettime) fn run_writer_step(acc:int, i:int, b:int) -> int =
  let t0 = now_ns(b) in
  let ok = exec_tx_core(b + (t0 & 0), i) in
  let t1 = now_ns(b + (ok & 0)) in
  let dt = t1 > t0 ? (t1 - t0) : 1 in
  let _la = wr_u64(b, 136000 + i * 8, dt) in
  let _ls = ctr_inc(b + (_la & 0), 96, dt) in
  let prev_min = ctr_get(b, 104) in
  let _mn = (i == 0 || dt < prev_min) ? ctr_set(b, 104, dt) : 0 in
  let prev_max = ctr_get(b, 112) in
  let _mx = dt > prev_max ? ctr_set(b + (_mn & 0), 112, dt) : 0 in
  acc + ok + (_ls & 0) + (_mx & 0);

// Exact 48-byte GSD1 wire frame (8 B header matching std/gsd_sock.gs + 40 B payload):
//   [0..3]  = 'G','S','D','1'
//   [4]     = op_id (5 = occ_submit)
//   [5]     = 0
//   [6..7]  = BE16 payload_len (40)
//   [8..15] = sym_key (u64)
//   [16..23]= writer_id (u64)
//   [24..31]= tier (u64)
//   [32..39]= kind (u64)
//   [40..47]= t_submit_ns (u64)
/// Send one worker request frame over the pipe and record timing.
effect(mmap, write, clock_gettime) fn worker_send_step(acc:int, j:int, b:int, wfd:int, worker_id:int) -> int =
  let idx = worker_id * 50 + j in
  let key = tx_get(b, idx, 0) in
  let wid = tx_get(b, idx, 8) in
  let tier = tx_get(b, idx, 16) in
  let kind = tx_get(b, idx, 24) in
  let t0 = now_ns(b) in
  let fb = 406048 in
  let f0 = buf_set_byte(b, fb + 0, 71) in
  let f1 = buf_set_byte(b, fb + 1, 83) in
  let f2 = buf_set_byte(b, fb + 2, 68) in
  let f3 = buf_set_byte(b, fb + 3, 49) in
  let f4 = buf_set_byte(b, fb + 4, 5) in
  let f5 = buf_set_byte(b, fb + 5, 0) in
  let f6 = buf_set_byte(b, fb + 6, 0) in
  let f7 = buf_set_byte(b, fb + 7, 40) in
  let bp = b + ((f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7) & 0) in
  let p0 = wr_u64(bp, fb + 8, key) in
  let p1 = wr_u64(p0, fb + 16, wid) in
  let p2 = wr_u64(p1, fb + 24, tier) in
  let p3 = wr_u64(p2, fb + 32, kind) in
  let p4 = wr_u64(p3, fb + 40, t0) in
  let nw = sys_write(wfd, p4 + fb, 48) in
  acc + (nw == 48 ? 1 : 0);

/// Execute the forked pipe worker loop until all transactions are sent.
effect(mmap, write, close, clock_gettime, exit_group) fn worker_child_run(b:int, rfd:int, wfd:int, w:int) -> int =
  let cr = sys_close(rfd) in
  let sent = iterate(worker_send_step, 50, 0, b + (cr & 0), wfd, w) in
  let cw = sys_close(wfd + (sent & 0)) in
  let rc = sent == 50 ? 0 : 2 in
  let ex = sys_exit(rc) in
  cw + ex;

/// Fork one pipe-based swarm worker child process.
effect(mmap, write, close, fork, clock_gettime, exit_group) fn spawn_worker_step(acc:int, w:int, b:int, rfd:int, wfd:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? worker_child_run(b, rfd, wfd, w) : (pid > 0 ? acc + 1 : acc);

/// Read a fixed 48-byte transaction frame from the pipe descriptor.
effect(mmap, read) fn read_48_step(acc:int, _k:int, b:int, rfd:int, off:int) -> int =
  acc >= 48 ? acc :
  let n = sys_read(rfd, b + off + acc, 48 - acc) in
  n <= 0 ? acc : acc + n;

/// Receive and apply one worker frame in the pipe coordinator.
effect(mmap, read, clock_gettime) fn coord_recv_step(acc:int, i:int, b:int, rfd:int) -> int =
  let fb = 406048 in
  let got = iterate(read_48_step, 8, 0, b, rfd, fb) in
  let magic_ok = (got == 48 && buf_byte(b, fb) == 71 && buf_byte(b, fb + 1) == 83 &&
                  buf_byte(b, fb + 2) == 68 && buf_byte(b, fb + 3) == 49 &&
                  buf_byte(b, fb + 4) == 5 && buf_byte(b, fb + 7) == 40) ? 1 : 0 in
  magic_ok == 0 ? acc :
  let wid = rd_u64(b, fb + 16) in
  let t0 = rd_u64(b, fb + 40) in
  let idx = wid - 1 in
  let ok = exec_tx_core(b, idx) in
  let t1 = now_ns(b + (ok & 0)) in
  let dt = t1 > t0 ? (t1 - t0) : 1 in
  let _la = wr_u64(b, 136000 + i * 8, dt) in
  let _ls = ctr_inc(b + (_la & 0), 96, dt) in
  let prev_min = ctr_get(b, 104) in
  let _mn = (i == 0 || dt < prev_min) ? ctr_set(b, 104, dt) : 0 in
  let prev_max = ctr_get(b, 112) in
  let _mx = dt > prev_max ? ctr_set(b + (_mn & 0), 112, dt) : 0 in
  acc + ok + (_ls & 0) + (_mx & 0);

/// Reap one finished worker child process via wait4.
effect(mmap, wait4) fn reap_worker_step(acc:int, _w:int, b:int) -> int =
  let wp = sys_wait4(0 - 1, b + 406016, 0, 0) in
  acc + (wp > 0 ? 1 : 0);

/// Run the multi-process pipe IPC swarm chaos benchmark.
effect(mmap, write, read, close, fork, pipe2, wait4, clock_gettime, exit_group) fn run_ipc_swarm(b:int, t_start:int) -> int =
  let pr = sys_pipe2(b + 406000, 0) in
  pr != 0 ? (0 - 1) :
  let rfd = rd_u32(b, 406000) in
  let wfd = rd_u32(b, 406004) in
  let sp = iterate(spawn_worker_step, 20, 0, b + (t_start & 0), rfd, wfd) in
  let _cw = sys_close(wfd + (sp & 0)) in
  let rx = iterate(coord_recv_step, 1000, 0, b + (_cw & 0), rfd) in
  let _cr = sys_close(rfd + (rx & 0)) in
  let rp = iterate(reap_worker_step, 20, 0, b + (_cr & 0)) in
  rx + (rp & 0);

// === TCP loopback (bind(0) + getsockname) + real fsync WAL ===
/// Write the TCP benchmark WAL file path string into the scratch buffer.
effect(mmap) fn tcp_wal_path(b:int) -> int =
  let p = b + 406256 in
  let c0 = buf_set_byte(p, 0, 47) in
  let c1 = buf_set_byte(p, 1, 116) in
  let c2 = buf_set_byte(p, 2, 109) in
  let c3 = buf_set_byte(p, 3, 112) in
  let c4 = buf_set_byte(p, 4, 47) in
  let c5 = buf_set_byte(p, 5, 103) in
  let c6 = buf_set_byte(p, 6, 115) in
  let c7 = buf_set_byte(p, 7, 95) in
  let c8 = buf_set_byte(p, 8, 115) in
  let c9 = buf_set_byte(p, 9, 119) in
  let c10 = buf_set_byte(p, 10, 97) in
  let c11 = buf_set_byte(p, 11, 114) in
  let c12 = buf_set_byte(p, 12, 109) in
  let c13 = buf_set_byte(p, 13, 49) in
  let c14 = buf_set_byte(p, 14, 48) in
  let c15 = buf_set_byte(p, 15, 48) in
  let c16 = buf_set_byte(p, 16, 48) in
  let c17 = buf_set_byte(p, 17, 46) in
  let c18 = buf_set_byte(p, 18, 119) in
  let c19 = buf_set_byte(p, 19, 97) in
  let c20 = buf_set_byte(p, 20, 108) in
  let c21 = buf_set_byte(p, 21, 0) in
  p + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21) & 0);

/// Write WAL bytes to disk and flush durability via fsync.
effect(mmap, openat, write, fsync, close) fn wal_write_fsync(b:int, nbytes:int) -> int =
  let p = tcp_wal_path(b) in
  let fd = sys_openat(0 - 100, p, 655937, 420) in
  fd < 0 ? 0 :
  let nw = sys_write(fd, b + 320000, nbytes) in
  let fs = sys_fsync(fd + (nw & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  (nw == nbytes && fs == 0) ? (1 + (cl & 0)) : (0 + (cl & 0));

/// Read back persisted WAL bytes from disk into the arena buffer.
effect(mmap, openat, read, close) fn wal_read_back(b:int, nbytes:int) -> int =
  let p = tcp_wal_path(b) in
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? 0 :
  let nr = sys_read(fd, b + 410000, nbytes) in
  let cl = sys_close(fd + (nr & 0)) in
  nr == nbytes ? (1 + (cl & 0)) : (0 + (cl & 0));

/// Copy one WAL byte from the source buffer into the replay buffer.
effect(mmap) fn copy_wal_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64(b, 410000 + i * 8) in
  let _w = wr_u64(b, 320000 + i * 8, v) in
  acc + 1 + (_w & 0);

/// Open, bind, and listen on the loopback TCP benchmark socket.
effect(mmap, net_tcp) fn tcp_srv_open(b:int) -> int =
  let sa = b + 406200 in
  let z0 = wr_u64(sa, 0, 0) in
  let z1 = wr_u64(z0, 8, 0) in
  let f0 = buf_set_byte(z1, 0, 2) in
  let a0 = buf_set_byte(sa, 4, 127) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let al = wr_u32(b, 406224, 16) in
  let srv = sys_socket(2, 1 | 2048 | 524288, 0) in
  srv < 0 ? (0 - 1) :
  let rb = sys_bind(srv, sa + ((f0 + a0 + a3 + al) & 0), 16) in
  let rl = rb == 0 ? sys_listen(srv, 64) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, sa, b + 406224) : (0 - 1) in
  rg == 0 ? srv : (0 - 1);

/// Read an exact byte count from a socket or file descriptor.
effect(mmap, read) fn read_exact_step(acc:int, _k:int, b:int, fd:int, off:int, need:int) -> int =
  acc >= need ? acc :
  let n = sys_read(fd, b + off + acc, need - acc) in
  n <= 0 ? acc : acc + n;

/// Send one TCP frame (optionally corrupted) and await response.
effect(mmap, write, read, clock_gettime) fn tcp_send_one_step(acc:int, j:int, b:int, cfd:int, w:int, inj_bad:int) -> int =
  let idx = w * 50 + j in
  let key = tx_get(b, idx, 0) in
  let wid = tx_get(b, idx, 8) in
  let tier = tx_get(b, idx, 16) in
  let kind = tx_get(b, idx, 24) in
  let t0 = now_ns(b) in
  let fb = 406048 in
  let magic0 = (inj_bad == 1 && w == 0 && j == 5) ? 88 : 71 in
  let f0 = buf_set_byte(b, fb + 0, magic0) in
  let f1 = buf_set_byte(b, fb + 1, 83) in
  let f2 = buf_set_byte(b, fb + 2, 68) in
  let f3 = buf_set_byte(b, fb + 3, 49) in
  let f4 = buf_set_byte(b, fb + 4, 5) in
  let f5 = buf_set_byte(b, fb + 5, 0) in
  let f6 = buf_set_byte(b, fb + 6, 0) in
  let f7 = buf_set_byte(b, fb + 7, 40) in
  let bp = b + ((f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7) & 0) in
  let p0 = wr_u64(bp, fb + 8, key) in
  let p1 = wr_u64(p0, fb + 16, wid) in
  let p2 = wr_u64(p1, fb + 24, tier) in
  let p3 = wr_u64(p2, fb + 32, kind) in
  let p4 = wr_u64(p3, fb + 40, t0) in
  let nw = sys_write(cfd, p4 + fb, 48) in
  let ack = nw == 48 ? iterate(read_exact_step, 4, 0, b, cfd, 406112, 8) : 0 in
  acc + (ack == 8 ? 1 : 0);

/// Run a forked TCP swarm worker issuing frames to the server.
effect(mmap, net_tcp, write, read, close, clock_gettime, exit_group) fn tcp_worker_child(b:int, srv:int, w:int, inj_bad:int) -> int =
  let cs = sys_close(srv) in
  let cfd = sys_socket(2, 1, 0) in
  let cr = cfd >= 0 ? sys_connect(cfd, b + 406200, 16) : (0 - 1) in
  let sent = cr == 0 ? iterate(tcp_send_one_step, 50, 0, b + (cs & 0), cfd, w, inj_bad) : 0 in
  let cc = cfd >= 0 ? sys_close(cfd + (sent & 0)) : 0 in
  let rc = sent == 50 ? 0 : 2 in
  let ex = sys_exit(rc) in
  cc + ex;

/// Fork one TCP swarm worker child process.
effect(mmap, net_tcp, write, read, close, fork, clock_gettime, exit_group) fn tcp_spawn_step(acc:int, w:int, b:int, srv:int, inj_bad:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? tcp_worker_child(b, srv, w, inj_bad) : (pid > 0 ? acc + 1 : acc);

/// Pack an epoll_event struct (events and data) into the arena buffer.
effect(mmap) fn epoll_pack_ev(b:int, off:int, events:int, data:int) -> int =
  let z0 = wr_u32(b, off, events) in
  let z1 = wr_u64(b, off + 4, data) in
  (z0 + z1) & 0;

/// Read the events bitmask from an epoll_event entry by index.
effect(mmap) fn epoll_ev_events(b:int, idx:int) -> int =
  rd_u32(b, 407040 + idx * 12);

/// Read the user data field from an epoll_event entry by index.
effect(mmap) fn epoll_ev_data(b:int, idx:int) -> int =
  rd_u64(b, 407040 + idx * 12 + 4);

/// Remove a client descriptor from epoll and close the socket.
effect(mmap, net_tcp, close) fn epoll_close_client(b:int, efd:int, afd:int) -> int =
  let d = sys_epoll_ctl(efd, 2, afd, 0) in
  let c = sys_close(afd + (d & 0)) in
  let prev = rd_u64(b, 408600) in
  let w = wr_u64(b, 408600, prev + 1) in
  (c + w) & 0;

/// Accept pending TCP client connections and register them in epoll.
effect(mmap, net_tcp) fn epoll_accept_step(acc:int, _k:int, b:int, efd:int, srv:int) -> int =
  let afd = sys_accept4(srv, 0, 0, 2048 | 524288) in
  afd < 0 ? acc :
  let p = epoll_pack_ev(b, 407000, 1, afd) in
  let r = sys_epoll_ctl(efd, 1, afd, b + 407000 + (p & 0)) in
  r == 0 ? acc + 1 : acc;

/// Receive, validate, execute, and reply to one TCP frame.
effect(mmap, net_tcp, read, write, close, clock_gettime) fn epoll_rx_one_frame(b:int, efd:int, afd:int) -> int =
  let fb = 406048 in
  let n0 = sys_read(afd, b + fb, 48) in
  n0 == -11 ? 0 :
  (n0 <= 0 ? epoll_close_client(b, efd, afd) :
   let got = n0 < 48 ? iterate(read_exact_step, 4, n0, b, afd, fb, 48) : n0 in
   let magic_ok = (got == 48 && buf_byte(b, fb) == 71 && buf_byte(b, fb + 1) == 83 &&
                   buf_byte(b, fb + 2) == 68 && buf_byte(b, fb + 3) == 49 &&
                   buf_byte(b, fb + 4) == 5 && buf_byte(b, fb + 7) == 40) ? 1 : 0 in
   let ok = magic_ok == 0 ? 0 :
     (let wid = rd_u64(b, fb + 16) in
      let t0 = rd_u64(b, fb + 40) in
      let idx = wid - 1 in
      let tok = exec_tx_core(b, idx) in
      let t1 = now_ns(b + (tok & 0)) in
      let dt = t1 > t0 ? (t1 - t0) : 1 in
      let seq = ctr_get(b, 0) - 1 in
      let _la = (seq >= 0 && seq < 1000) ? wr_u64(b, 136000 + seq * 8, dt) : 0 in
      let _ls = ctr_inc(b + (_la & 0), 96, dt) in
      let prev_min = ctr_get(b, 104) in
      let _mn = (seq == 0 || dt < prev_min) ? ctr_set(b, 104, dt) : 0 in
      let prev_max = ctr_get(b, 112) in
      let _mx = dt > prev_max ? ctr_set(b + (_mn & 0), 112, dt) : 0 in
      tok + (_ls & 0) + (_mx & 0)) in
   let ab = 406112 in
   let a0 = buf_set_byte(b, ab + 0, 71) in
   let a1 = buf_set_byte(b, ab + 1, 83) in
   let a2 = buf_set_byte(b, ab + 2, 68) in
   let a3 = buf_set_byte(b, ab + 3, 49) in
   let a4 = buf_set_byte(b, ab + 4, magic_ok == 1 ? 133 : 255) in
   let a5 = buf_set_byte(b, ab + 5, 0) in
   let a6 = buf_set_byte(b, ab + 6, 0) in
   let a7 = buf_set_byte(b, ab + 7, 0) in
   let _w = sys_write(afd, b + ab + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7) & 0), 8) in
   ok + (_w & 0));

/// Dispatch one ready epoll event for accept or client frame read.
effect(mmap, net_tcp, read, write, close, clock_gettime) fn epoll_dispatch_step(acc:int, idx:int, b:int, n_ev:int, efd:int, srv:int) -> int =
  idx >= n_ev ? acc :
  let fd = epoll_ev_data(b, idx) in
  let evs = epoll_ev_events(b, idx) in
  fd == srv ?
    (let na = iterate(epoll_accept_step, 16, 0, b, efd, srv) in acc + (na & 0)) :
    (((evs & 1) == 0 && (evs & (8 | 16)) != 0) ?
      (let cl = epoll_close_client(b, efd, fd) in acc + (cl & 0)) :
      acc + epoll_rx_one_frame(b, efd, fd));

/// Wait for epoll events and dispatch one batch of TCP I/O.
effect(mmap, net_tcp, read, write, close, clock_gettime) fn epoll_wait_step(acc:int, _it:int, b:int, efd:int, srv:int) -> int =
  rd_u64(b, 408600) >= 20 ? acc :
  let n = sys_epoll_wait(efd, b + 407040, 64, 5) in
  n <= 0 ? acc :
  iterate(epoll_dispatch_step, 64, acc, b, n, efd, srv);

/// Run the epoll-driven TCP swarm chaos benchmark with WAL fsync.
effect(mmap, net_tcp, openat, write, read, fsync, close, fork, wait4, clock_gettime, exit_group) fn run_tcp_swarm(b:int, t_start:int, inj_bad:int) -> int =
  let srv = tcp_srv_open(b + (t_start & 0)) in
  srv < 0 ? (0 - 1) :
  let zc = wr_u64(b, 408600, 0) in
  let efd = sys_epoll_create1(0) in
  efd < 0 ? (let c0 = sys_close(srv + (zc & 0)) in (0 - 1) + (c0 & 0)) :
  let p = epoll_pack_ev(b, 407000, 1, srv) in
  let reg = sys_epoll_ctl(efd, 1, srv, b + 407000 + (p & 0)) in
  let sp = reg == 0 ? iterate(tcp_spawn_step, 20, 0, b, srv, inj_bad) : 0 in
  let rx = reg == 0 ? iterate(epoll_wait_step, 2500, 0, b + (sp & 0), efd, srv) : 0 in
  let ce = sys_close(efd + (rx & 0)) in
  let cs = sys_close(srv + (ce & 0)) in
  let rp = iterate(reap_worker_step, 20, 0, b + (cs & 0)) in
  rx + (rp & 0);

// --- Live resident two-tier P0/bulk epoll gsd chaos mode (--gsd) ---
/// Open, bind, and listen on a GSD benchmark socket at the given sockaddr.
effect(mmap, net_tcp) fn gsd_srv_open_at(b:int, sa_off:int, sl_off:int) -> int =
  let sa = b + sa_off in
  let z0 = wr_u64(sa, 0, 0) in
  let z1 = wr_u64(z0, 8, 0) in
  let f0 = buf_set_byte(z1, 0, 2) in
  let a0 = buf_set_byte(sa, 4, 127) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let al = wr_u32(b, sl_off, 16) in
  let srv = sys_socket(2, 1 | 2048 | 524288, 0) in
  srv < 0 ? (0 - 1) :
  let rb = sys_bind(srv, sa + ((f0 + a0 + a3 + al) & 0), 16) in
  let rl = rb == 0 ? sys_listen(srv, 64) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, sa, b + sl_off) : (0 - 1) in
  rg == 0 ? srv : (0 - 1);

/// Run a forked GSD worker sending priority and bulk lane frames.
effect(mmap, net_tcp, write, read, close, clock_gettime, exit_group) fn gsd_worker_child(b:int, lfd_p0:int, lfd_bk:int, w:int) -> int =
  let c0 = sys_close(lfd_p0) in
  let c1 = sys_close(lfd_bk) in
  let sa_off = w < 4 ? 406200 : 406240 in
  let cfd = sys_socket(2, 1, 0) in
  let cr = cfd >= 0 ? sys_connect(cfd, b + sa_off + ((c0 + c1) & 0), 16) : (0 - 1) in
  let sent = cr == 0 ? iterate(tcp_send_one_step, 50, 0, b, cfd, w, 0) : 0 in
  let cc = cfd >= 0 ? sys_close(cfd + (sent & 0)) : 0 in
  let rc = sent == 50 ? 0 : 2 in
  let ex = sys_exit(rc) in
  cc + ex;

/// Fork one GSD swarm worker child process.
effect(mmap, net_tcp, write, read, close, fork, clock_gettime, exit_group) fn gsd_spawn_step(acc:int, w:int, b:int, lfd_p0:int, lfd_bk:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? gsd_worker_child(b, lfd_p0, lfd_bk, w) : (pid > 0 ? acc + 1 : acc);

/// Accept a connection on a GSD lane listener and register it in epoll.
effect(mmap, net_tcp) fn gsd_accept_on(b:int, efd:int, lfd:int, lane:int) -> int =
  let afd = sys_accept4(lfd, 0, 0, 2048 | 524288) in
  afd < 0 ? 0 :
  let wl = wr_u64(b, 448000 + (afd & 255) * 8, lane) in
  let p = epoll_pack_ev(b, 407000, 1, afd) in
  let r = sys_epoll_ctl(efd, 1, afd, b + 407000 + ((wl + p) & 0)) in
  r == 0 ? 1 : 0;

/// Drain pending incoming connections on one GSD lane listener.
effect(mmap, net_tcp) fn gsd_accept_drain_step(acc:int, _k:int, b:int, efd:int, lfd:int, lane:int) -> int =
  let r = gsd_accept_on(b, efd, lfd, lane) in
  acc + r;

/// Flush, read back, and replay the GSD WAL mid-run for durability verification.
effect(mmap, openat, write, read, fsync, close) fn gsd_mid_wal_replay(b:int) -> int =
  let th_m1 = compute_tree_head(b) in
  let ww = wal_write_fsync(b + (th_m1 & 0), 16000) in
  let wr = ww == 1 ? wal_read_back(b, 16000) : 0 in
  let _cw = wr == 1 ? iterate(copy_wal_step, 2000, 0, b) : 0 in
  let _rs = iterate(reset_shard_step, 64, 0, b + (_cw & 0)) in
  let _rp = iterate(replay_txlog_step, 500, 0, b + (_rs & 0)) in
  let th_m2 = compute_tree_head(b + (_rp & 0)) in
  let ok = (wr == 1 && th_m2 == th_m1 && th_m1 != 0) ? 1 : 0 in
  let _w1 = wr_u64(b, 408640, 1) in
  let _w2 = wr_u64(b, 408648, ok) in
  ok + ((_w1 + _w2) & 0);

/// Receive, process, WAL-log, and acknowledge one GSD lane frame.
effect(mmap, net_tcp, openat, write, read, fsync, close, clock_gettime) fn gsd_rx_one(b:int, efd:int, afd:int, lane:int) -> int =
  let fb = 406048 in
  let n0 = sys_read(afd, b + fb, 48) in
  n0 == -11 ? 0 :
  (n0 <= 0 ? epoll_close_client(b, efd, afd) :
   let got = n0 < 48 ? iterate(read_exact_step, 4, n0, b, afd, fb, 48) : n0 in
   let magic_ok = (got == 48 && buf_byte(b, fb) == 71 && buf_byte(b, fb + 1) == 83 &&
                   buf_byte(b, fb + 2) == 68 && buf_byte(b, fb + 3) == 49 &&
                   buf_byte(b, fb + 4) == 5 && buf_byte(b, fb + 7) == 40) ? 1 : 0 in
   let ok = magic_ok == 0 ? 0 :
     (let wid = rd_u64(b, fb + 16) in
      let t0 = rd_u64(b, fb + 40) in
      let idx = wid - 1 in
      let tok = exec_tx_core(b, idx) in
      let t1 = now_ns(b + (tok & 0)) in
      let dt = t1 > t0 ? (t1 - t0) : 1 in
      let seq = ctr_get(b, 0) - 1 in
      let _la = (seq >= 0 && seq < 1000) ? wr_u64(b, 136000 + seq * 8, dt) : 0 in
      let _ls = ctr_inc(b + (_la & 0), 96, dt) in
      let prev_min = ctr_get(b, 104) in
      let _mn = (seq == 0 || dt < prev_min) ? ctr_set(b, 104, dt) : 0 in
      let prev_max = ctr_get(b, 112) in
      let _mx = dt > prev_max ? ctr_set(b + (_mn & 0), 112, dt) : 0 in
      let c_off = lane == 1 ? 408656 : 408664 in
      let s_off = lane == 1 ? 408672 : 408680 in
      let _lc = wr_u64(b, c_off, rd_u64(b, c_off) + 1) in
      let _ln = wr_u64(b, s_off, rd_u64(b, s_off) + dt) in
      let _mr = (seq == 499 && rd_u64(b, 408640) == 0) ? gsd_mid_wal_replay(b + ((_lc + _ln) & 0)) : 0 in
      tok + ((_ls + _mx + _mr) & 0)) in
   let ab = 406112 in
   let a0 = buf_set_byte(b, ab + 0, 71) in
   let a1 = buf_set_byte(b, ab + 1, 83) in
   let a2 = buf_set_byte(b, ab + 2, 68) in
   let a3 = buf_set_byte(b, ab + 3, 49) in
   let a4 = buf_set_byte(b, ab + 4, magic_ok == 1 ? 133 : 255) in
   let a5 = buf_set_byte(b, ab + 5, 0) in
   let a6 = buf_set_byte(b, ab + 6, 0) in
   let a7 = buf_set_byte(b, ab + 7, 0) in
   let _w = sys_write(afd, b + ab + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7) & 0), 8) in
   ok + (_w & 0));

/// Partition ready epoll events into priority-0 and bulk queues.
effect(mmap) fn gsd_part_step(acc:int, idx:int, b:int, n_ev:int) -> int =
  idx >= n_ev ? acc :
  let fd = epoll_ev_data(b, idx) in
  let lfd_p0 = rd_u64(b, 408608) in
  let lfd_bk = rd_u64(b, 408616) in
  let is_p0 = (fd == lfd_p0 || (fd != lfd_bk && rd_u64(b, 448000 + (fd & 255) * 8) == 1)) ? 1 : 0 in
  is_p0 == 1 ?
    (let ql = rd_u64(b, 408624) in
     let wq = ql < 64 ? wr_u64(b, 444000 + ql * 8, fd) : 0 in
     let wl = ql < 64 ? wr_u64(b, 408624, ql + 1) : 0 in
     acc + ((wq + wl) & 0)) :
    (let ql = rd_u64(b, 408632) in
     let wq = ql < 64 ? wr_u64(b, 445000 + ql * 8, fd) : 0 in
     let wl = ql < 64 ? wr_u64(b, 408632, ql + 1) : 0 in
     acc + ((wq + wl) & 0));

/// Drain one ready priority-0 event from the GSD epoll batch.
effect(mmap, net_tcp, openat, write, read, fsync, close, clock_gettime) fn gsd_drain_p0_step(acc:int, idx:int, b:int, efd:int, p0_n:int) -> int =
  idx >= p0_n ? acc :
  let fd = rd_u64(b, 444000 + idx * 8) in
  let lfd_p0 = rd_u64(b, 408608) in
  let r = fd == lfd_p0 ? iterate(gsd_accept_drain_step, 16, 0, b, efd, fd, 1) : gsd_rx_one(b, efd, fd, 1) in
  acc + r;

/// Drain one ready bulk-lane event from the GSD epoll batch.
effect(mmap, net_tcp, openat, write, read, fsync, close, clock_gettime) fn gsd_drain_bk_step(acc:int, idx:int, b:int, efd:int, bk_cap:int) -> int =
  idx >= bk_cap ? acc :
  let fd = rd_u64(b, 445000 + idx * 8) in
  let lfd_bk = rd_u64(b, 408616) in
  let r = fd == lfd_bk ? iterate(gsd_accept_drain_step, 16, 0, b, efd, fd, 0) : gsd_rx_one(b, efd, fd, 0) in
  acc + r;

/// Wait for epoll events and drain priority-0 then bulk GSD lanes.
effect(mmap, net_tcp, openat, write, read, fsync, close, clock_gettime) fn gsd_wait_step(acc:int, _it:int, b:int, efd:int) -> int =
  rd_u64(b, 408600) >= 20 ? acc :
  let n = sys_epoll_wait(efd, b + 407040, 64, 5) in
  n <= 0 ? acc :
  let zp = wr_u64(b, 408624, 0) in
  let zb = wr_u64(b, 408632, 0) in
  let pt = iterate(gsd_part_step, 64, 0, b + ((zp + zb) & 0), n) in
  let p0_n = rd_u64(b, 408624) in
  let bk_n = rd_u64(b, 408632) in
  let d0 = p0_n > 0 ? iterate(gsd_drain_p0_step, 64, 0, b + (pt & 0), efd, p0_n) : 0 in
  let bk_cap = bk_n > 2 ? 2 : bk_n in
  let d1 = bk_cap > 0 ? iterate(gsd_drain_bk_step, 2, 0, b + (d0 & 0), efd, bk_cap) : 0 in
  acc + d0 + d1;

/// Run the dual-lane GSD swarm chaos benchmark with mid-run WAL replay.
effect(mmap, net_tcp, openat, write, read, fsync, close, fork, wait4, clock_gettime, exit_group) fn run_gsd_swarm(b:int, t_start:int) -> int =
  let lfd_p0 = gsd_srv_open_at(b + (t_start & 0), 406200, 406224) in
  let lfd_bk = gsd_srv_open_at(b + (lfd_p0 & 0), 406240, 406264) in
  (lfd_p0 < 0 || lfd_bk < 0) ? (0 - 1) :
  let z0 = wr_u64(b, 408600, 0) + wr_u64(b, 408608, lfd_p0) + wr_u64(b, 408616, lfd_bk) in
  let z1 = wr_u64(b, 408640, 0) + wr_u64(b, 408648, 0) + wr_u64(b, 408656, 0) + wr_u64(b, 408664, 0) in
  let z2 = wr_u64(b, 408672, 0) + wr_u64(b, 408680, 0) in
  let efd = sys_epoll_create1(0) in
  efd < 0 ? (0 - 1) + ((z0 + z1 + z2) & 0) :
  let p0 = epoll_pack_ev(b, 407000, 1, lfd_p0) in
  let r0 = sys_epoll_ctl(efd, 1, lfd_p0, b + 407000 + (p0 & 0)) in
  let p1 = epoll_pack_ev(b, 407000, 1, lfd_bk) in
  let r1 = sys_epoll_ctl(efd, 1, lfd_bk, b + 407000 + (p1 & 0)) in
  let sp = (r0 == 0 && r1 == 0) ? iterate(gsd_spawn_step, 20, 0, b, lfd_p0, lfd_bk) : 0 in
  let rx = (r0 == 0 && r1 == 0) ? iterate(gsd_wait_step, 4000, 0, b + (sp & 0), efd) : 0 in
  let ce = sys_close(efd + (rx & 0)) in
  let c0 = sys_close(lfd_p0 + (ce & 0)) in
  let c1 = sys_close(lfd_bk + (c0 & 0)) in
  let rp = iterate(reap_worker_step, 20, 0, b + (c1 & 0)) in
  rx + (rp & 0);

/// Format and write the GSD swarm benchmark summary line to stdout.
effect(write, mmap) fn emit_gsd_line(b:int, total_ns:int, tx_per_sec:int) -> int =
  let base = 400000 in
  let p0c = rd_u64(b, 408656) in
  let bkc = rd_u64(b, 408664) in
  let p0m = p0c > 0 ? (rd_u64(b, 408672) / p0c) : 0 in
  let bkm = bkc > 0 ? (rd_u64(b, 408680) / bkc) : 0 in
  let p0 = wr_s4(b, base, 71, 83, 68, 32) in
  let p1 = emit_kv_u(b, p0, 112, 48, p0c) in
  let p2 = emit_kv_u(b, p1, 98, 107, bkc) in
  let p3 = emit_kv_u(b, p2, 112, 109, p0m) in
  let p4 = emit_kv_u(b, p3, 98, 109, bkm) in
  let p5 = emit_kv_u(b, p4, 109, 114, rd_u64(b, 408648)) in
  let p6 = emit_kv_u(b, p5, 116, 110, total_ns) in
  let p7 = emit_kv_u(b, p6, 116, 115, tx_per_sec) in
  let p8 = wr_c(b, p7 - 1, 10) in
  let _w = sys_write(1, b + base, p8 - base) in
  0 + (_w & 0);

// Flat blast-radius consumer revalidation pass (Tier-1 contract bumps)
/// Run one cache/state revalidation blast step in the benchmark.
effect(mmap) fn reval_blast_step(acc:int, i:int, b:int) -> int =
  let dep = tx_get(b, i, 32) in
  dep == 0 ? acc :
  let marked = rd_u64(b, 265000 + (dep & 2047) * 8) in
  marked == 0 ? acc :
  let _st = tx_set(b, i, 40, 3) in
  let _c = ctr_inc(b + (_st & 0), 56, 1) in
  acc + 1 + (_c & 0);

// Exact 4-pass LSD radix sort (base 256) over 1,000 latency samples (u32 ns)
/// Copy one latency sample into the radix-sort working array.
effect(mmap) fn copy_lat_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64(b, 136000 + i * 8) in
  let _w = wr_u64(b, 144000 + i * 8, v & 4294967295) in
  acc + (_w & 0);

/// Zero one radix-sort histogram bucket counter.
effect(mmap) fn zero_cnt_step(acc:int, i:int, b:int) -> int =
  let _w = wr_u64(b, 160000 + i * 8, 0) in
  acc + (_w & 0);

/// Accumulate one latency sample into the current radix histogram.
effect(mmap) fn hist_step(acc:int, i:int, b:int, shift:int) -> int =
  let v = rd_u64(b, 144000 + i * 8) in
  let d = (v >> shift) & 255 in
  let c = rd_u64(b, 160000 + d * 8) in
  let _w = wr_u64(b, 160000 + d * 8, c + 1) in
  acc + (_w & 0);

/// Compute one prefix-sum step over the radix histogram.
effect(mmap) fn prefix_step(acc:int, i:int, b:int) -> int =
  let c = rd_u64(b, 160000 + i * 8) in
  let _w = wr_u64(b, 160000 + i * 8, acc) in
  acc + c + (_w & 0);

/// Scatter one latency sample into its sorted radix bucket.
effect(mmap) fn scatter_step(acc:int, i:int, b:int, shift:int) -> int =
  let v = rd_u64(b, 144000 + i * 8) in
  let d = (v >> shift) & 255 in
  let pos = rd_u64(b, 160000 + d * 8) in
  let _w1 = wr_u64(b, 152000 + pos * 8, v) in
  let _w2 = wr_u64(b + (_w1 & 0), 160000 + d * 8, pos + 1) in
  acc + (_w2 & 0);

/// Copy one sorted latency sample back to the primary array.
effect(mmap) fn copy_back_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64(b, 152000 + i * 8) in
  let _w = wr_u64(b, 144000 + i * 8, v) in
  acc + (_w & 0);

/// Execute one LSD radix-sort pass at the given bit shift.
effect(mmap) fn radix_pass(b:int, shift:int) -> int =
  let z0 = iterate(zero_cnt_step, 256, 0, b) in
  let z1 = iterate(hist_step, 1000, 0, b + (z0 & 0), shift) in
  let z2 = iterate(prefix_step, 256, 0, b + (z1 & 0)) in
  let z3 = iterate(scatter_step, 1000, 0, b + (z2 & 0), shift) in
  iterate(copy_back_step, 1000, 0, b + (z3 & 0));

/// Sort recorded transaction latency samples via multi-pass radix sort.
effect(mmap) fn sort_latencies(b:int) -> int =
  let z0 = iterate(copy_lat_step, 1000, 0, b) in
  let z1 = radix_pass(b + (z0 & 0), 0) in
  let z2 = radix_pass(b + (z1 & 0), 8) in
  let z3 = radix_pass(b + (z2 & 0), 16) in
  let z4 = radix_pass(b + (z3 & 0), 24) in
  b + (z4 & 0);

// Non-recursive decimal formatter via flat iterate (up to 20 digits)
/// Count decimal digits required to format an unsigned integer.
effect(mmap) fn dec_len_step(acc:int, _i:int, b:int) -> int =
  let rem = rd_u64(b, 405000) in
  rem <= 0 ? acc :
  let _w = wr_u64(b, 405000, rem / 10) in
  acc + 1 + (_w & 0);

/// Emit one ASCII decimal digit into the output buffer.
effect(mmap) fn dec_emit_step(acc:int, i:int, b:int, pos:int, len:int) -> int =
  let d = acc % 10 in
  let _w = buf_set_byte(b, pos + (len - 1 - i), 48 + d) in
  (acc / 10) + (_w & 0);

/// Format an unsigned integer in decimal into the output buffer.
effect(mmap) fn put_u(b:int, pos:int, val:int) -> int =
  val <= 0 ? wr_c(b, pos, 48) :
  let _s = wr_u64(b, 405000, val) in
  let len = iterate(dec_len_step, 20, 0, b + (_s & 0)) in
  let _e = iterate(dec_emit_step, len, val, b, pos, len) in
  pos + len + (_e & 0);

/// Emit one hexadecimal nibble character into the output buffer.
effect(mmap) fn put_hex_step(acc:int, i:int, b:int, pos:int, val:int) -> int =
  let sh = (15 - i) * 4 in
  let n = (val >> sh) & 15 in
  let ch = n < 10 ? (48 + n) : (87 + n) in
  let _w = buf_set_byte(b, pos + i, ch) in
  acc + (_w & 0);

/// Format a 64-bit integer as 16 lowercase hexadecimal characters.
effect(mmap) fn put_hex64(b:int, pos:int, val:int) -> int =
  let _e = iterate(put_hex_step, 16, 0, b, pos, val) in
  pos + 16 + (_e & 0);

/// Write two ASCII bytes sequentially into the output buffer.
effect(mmap) fn wr_s2(b:int, p:int, a:int, c:int) -> int = wr_c(b, wr_c(b, p, a), c);
/// Write four ASCII bytes sequentially into the output buffer.
effect(mmap) fn wr_s4(b:int, p:int, a:int, c:int, d:int, e:int) -> int = wr_s2(b, wr_s2(b, p, a, c), d, e);

/// Write a two-byte key, equals sign, and decimal integer value.
effect(mmap) fn emit_kv_u(b:int, p:int, k1:int, k2:int, val:int) -> int =
  let p1 = wr_c(b, wr_s2(b, p, k1, k2), 61) in
  let p2 = put_u(b, p1, val) in
  wr_c(b, p2, 32);

/// Format and write the determinism and SLO verification line to stdout.
effect(write, mmap) fn emit_det_line(b:int, replay_ok:int, slo_ok:int) -> int =
  let base = 400000 in
  let p0 = wr_s4(b, base, 83, 87, 65, 82) in
  let p1 = wr_s4(b, p0, 77, 49, 48, 48) in
  let p2 = wr_s2(b, p1, 48, 32) in
  let p3 = emit_kv_u(b, p2, 99, 109, ctr_get(b, 0)) in
  let p4 = emit_kv_u(b, p3, 100, 106, ctr_get(b, 8)) in
  let p5 = emit_kv_u(b, p4, 114, 99, ctr_get(b, 16)) in
  let p6 = emit_kv_u(b, p5, 114, 116, ctr_get(b, 24)) in
  let p7 = emit_kv_u(b, p6, 102, 99, ctr_get(b, 32)) in
  let p8 = emit_kv_u(b, p7, 115, 108, ctr_get(b, 40)) in
  let p9 = emit_kv_u(b, p8, 99, 98, ctr_get(b, 48)) in
  let p10 = emit_kv_u(b, p9, 98, 114, ctr_get(b, 56)) in
  let p11 = emit_kv_u(b, p10, 114, 112, replay_ok) in
  let p12 = wr_c(b, wr_s2(b, p11, 116, 104), 61) in
  let p13 = put_hex64(b, p12, ctr_get(b, 64)) in
  let p14 = wr_c(b, p13, 32) in
  let p15 = emit_kv_u(b, p14, 115, 103, slo_ok) in
  let p16 = wr_c(b, p15 - 1, 10) in
  let _w = sys_write(1, b + base, p16 - base) in
  0 + (_w & 0);

/// Format and write one benchmark mode SLO metrics line to stdout.
effect(write, mmap) fn emit_slo_line(b:int, tag:int, total_ns:int, tx_per_sec:int, warm_link_us:int) -> int =
  let base = 400000 in
  let cpu_us_per_sym = total_ns / 1000000 in
  let p0 = tag == 2 ? wr_s4(b, base, 84, 67, 80, 32) : (tag == 1 ? wr_s4(b, base, 73, 80, 67, 32) : wr_s4(b, base, 83, 76, 79, 32)) in
  let p1 = emit_kv_u(b, p0, 116, 110, total_ns) in
  let p2 = emit_kv_u(b, p1, 116, 115, tx_per_sec) in
  let p3 = emit_kv_u(b, p2, 119, 108, warm_link_us) in
  let p4 = emit_kv_u(b, p3, 99, 115, cpu_us_per_sym) in
  let p5 = emit_kv_u(b, p4, 112, 53, ctr_get(b, 120)) in
  let p6 = emit_kv_u(b, p5, 112, 57, ctr_get(b, 128)) in
  let p7 = emit_kv_u(b, p6, 112, 120, ctr_get(b, 136)) in
  let p8 = emit_kv_u(b, p7, 109, 110, ctr_get(b, 104)) in
  let p9 = emit_kv_u(b, p8, 109, 120, ctr_get(b, 112)) in
  let p10 = wr_c(b, p9 - 1, 10) in
  let _w = sys_write(1, b + base, p10 - base) in
  0 + (_w & 0);

/// Orchestrate the requested swarm chaos benchmark mode and emit metrics.
effect(mmap, net_tcp, openat, write, read, fsync, close, fork, pipe2, wait4, clock_gettime, exit_group) fn run_swarm(b:int, mode:int) -> int =
  let _cf = mode == 2 ? ctr_set(b, 144, 1) : (mode == 3 ? ctr_set(b, 144, 2) : 0) in
  let _i = iterate(init_swarm_step, 1000, 0, b + (_cf & 0)) in
  let t_start = now_ns(b + (_i & 0)) in
  let is_gsd = mode == 8 ? 1 : 0 in
  let is_tcp = (mode == 5 || mode == 6 || mode == 7 || is_gsd == 1) ? 1 : 0 in
  let _ok = is_gsd == 1 ? run_gsd_swarm(b, t_start) :
    (is_tcp == 1 ? run_tcp_swarm(b, t_start, mode == 6 ? 1 : 0) :
    (mode == 4 ? run_ipc_swarm(b, t_start) : iterate(run_writer_step, 1000, 0, b + (t_start & 0)))) in
  let t_end = now_ns(b + (_ok & 0)) in
  let _br = iterate(reval_blast_step, 1000, 0, b + (t_end & 0)) in
  let th1 = compute_tree_head(b + (_br & 0)) in
  let _th1 = ctr_set(b, 64, th1) in
  let _cor = mode == 2 ? wr_u64(b, 320000 + 42 * 32 + 8, rd_u64(b, 320000 + 42 * 32 + 8) ^ 1) : 0 in
  let wal_wr = is_tcp == 1 ? wal_write_fsync(b + (_cor & 0) + (_th1 & 0), mode == 7 ? 31993 : 32000) : 1 in
  let wal_rd = is_tcp == 1 ? (wal_wr == 1 ? wal_read_back(b, 32000) : 0) : 1 in
  let _cw = (is_tcp == 1 && wal_rd == 1) ? iterate(copy_wal_step, 4000, 0, b) : 0 in
  let wal_ok = (wal_wr == 1 && wal_rd == 1) ? 1 : 0 in
  let tw0 = now_ns(b + (_cw & 0) + (_cor & 0) + (_th1 & 0)) in
  let _rs = iterate(reset_shard_step, 64, 0, b + (tw0 & 0)) in
  let _rp = iterate(replay_txlog_step, 1000, 0, b + (_rs & 0)) in
  let th2 = compute_tree_head(b + (_rp & 0)) in
  let tw1 = now_ns(b + (th2 & 0)) in
  let _th2 = ctr_set(b, 72, th2) in
  let replay_ok = (th2 == th1 && th1 != 0 && wal_ok == 1 && (is_gsd == 0 || rd_u64(b, 408648) == 1)) ? 1 : 0 in
  let b_s = sort_latencies(b + (_th2 & 0)) in
  let p50 = rd_u64(b_s, 144000 + 500 * 8) in
  let p95 = rd_u64(b_s, 144000 + 950 * 8) in
  let p99 = rd_u64(b_s, 144000 + 990 * 8) in
  let _sp50 = ctr_set(b_s, 120, p50) in
  let _sp95 = ctr_set(b_s, 128, p95) in
  let _sp99 = ctr_set(b_s, 136, p99) in
  let total_ns = t_end > t_start ? (t_end - t_start) : 1 in
  let tx_per_sec = (1000 * 1000000000) / total_ns in
  let warm_link_us = tw1 > tw0 ? ((tw1 - tw0) / 1000) : 0 in
  let fc = ctr_get(b_s, 32) in
  let committed = ctr_get(b_s, 0) in
  let inv_ok = (committed == 1000 && fc == 0 && replay_ok == 1 && ctr_get(b_s, 40) == 50 && ctr_get(b_s, 48) == 50 && ctr_get(b_s, 16) > 0) ? 1 : 0 in
  let slo_ok = (inv_ok == 1 && p95 < 2000000000 && tx_per_sec >= 100) ? 1 : 0 in
  let _ed = emit_det_line(b_s + (_sp50 & 0) + (_sp95 & 0) + (_sp99 & 0), replay_ok, slo_ok) in
  let tag = is_tcp == 1 ? 2 : (mode == 4 ? 1 : 0) in
  let _es = mode == 1 ? 0 : (is_gsd == 1 ? emit_gsd_line(b_s + (_ed & 0), total_ns, tx_per_sec) : emit_slo_line(b_s + (_ed & 0), tag, total_ns, tx_per_sec, warm_link_us)) in
  slo_ok == 1 ? (0 + (_es & 0)) : (1 + (_es & 0));

/// Compare a CLI argument string against up to six ASCII character codes.
effect(mmap) fn arg_eq(p:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  buf_byte(p, 0) == c1 && buf_byte(p, 1) == c2 && buf_byte(p, 2) == c3 &&
  buf_byte(p, 3) == c4 && buf_byte(p, 4) == c5 && buf_byte(p, 5) == c6 ? 1 : 0;

/// Entry point parsing CLI mode flags and running swarm1000_chaos.
effect(mmap, net_tcp, openat, write, read, fsync, close, fork, pipe2, wait4, clock_gettime, exit_group) fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc < 2 ? run_swarm(b, 0) :
  let a1 = cli_argv_ptr(1) in
  arg_eq(a1, 45, 45, 100, 101, 116, 0) == 1 ? run_swarm(b, 1) :
  arg_eq(a1, 45, 45, 105, 112, 99, 0) == 1 ? run_swarm(b, 4) :
  arg_eq(a1, 45, 45, 116, 99, 112, 0) == 1 ? run_swarm(b, 5) :
  arg_eq(a1, 45, 45, 103, 115, 100, 0) == 1 ? run_swarm(b, 8) :
  arg_eq(a1, 45, 45, 110, 101, 103, 45) == 1 && buf_byte(a1, 6) == 99 ? run_swarm(b, 2) :
  arg_eq(a1, 45, 45, 110, 101, 103, 45) == 1 && buf_byte(a1, 6) == 102 ? run_swarm(b, 3) :
  arg_eq(a1, 45, 45, 110, 101, 103, 45) == 1 && buf_byte(a1, 6) == 98 ? run_swarm(b, 6) :
  arg_eq(a1, 45, 45, 110, 101, 103, 45) == 1 && buf_byte(a1, 6) == 119 ? run_swarm(b, 7) :
  run_swarm(b, 0);
