// Module: tools/gs-swarm-daemon/gsd_loop_server.gs
// Role: Two-tier priority readiness queue inside Linux epoll GSD1 dispatcher (P0 + bulk listeners).
// Returns: Exit code 0 on clean server/selftest completion; non-zero on socket/epoll/state error.
// Effects: Opens local TCP listeners, epoll FD, and CLOCK_MONOTONIC telemetry via raw Linux syscalls.
// Safety: Full P0 drain with BULK_TICK_CAP=2, GCRA 429 shedding, O(1) dirty-shard TREE_HEAD parity.
// Invariants: Zero libc, adaptive 429 bridge matching gs_swarm_occ_lease.gs, fn params <= 6, iterate() nargs <= 6.
import "gsd_cli_common.gs"
// Two-tier priority readiness queue inside Linux epoll GSD1 dispatcher (zero-libc pure-GS).
// Features:
//   - Dedicated P0 and bulk listeners (bind(0) + getsockname) in single epoll instance
//   - Persistent keep-alive TCP connections across 6 concurrent forked clients (4 bulk + 2 P0)
//   - Per-tick partition into p0_queue / bk_queue, full P0 drain, BULK_TICK_CAP=2
//   - Incremental O(1) dirty-shard TREE_HEAD update (verified bit-exact vs full 64-shard recompute)
//   - Split CLOCK_MONOTONIC latency telemetry: accepted commits (status=0) vs GCRA rejections (status=429)
//   - Adaptive 429 shedding bridge contract: matches gs_swarm_occ_lease.gs bp_ewma[64]/bp_shed_cnt[64] (0..1000, thresh=650)

/// Write a big-endian 16-bit unsigned integer into the buffer.
effect(mmap) fn ge_put_u16_be(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, (v >> 8) & 255) in let b1 = buf_set_byte(b, off + 1, v & 255) in
  (b0 + b1) & 0;


/// Read a big-endian 16-bit unsigned integer from the buffer.
effect(mmap) fn ge_get_u16_be(b:int, off:int) -> int = ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

/// Write a big-endian 32-bit unsigned integer into the buffer.
effect(mmap) fn ge_put_u32_be(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, (v >> 24) & 255) in let b1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in let b2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in let b3 = buf_set_byte(b, off + 3, v & 255) in
  (b0 + b1 + b2 + b3) & 0;


/// Write a little-endian 32-bit unsigned integer into the buffer.
effect(mmap) fn ge_put_u32_le(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, v & 255) in let b1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in let b2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in let b3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (b0 + b1 + b2 + b3) & 0;


/// Write a little-endian 64-bit unsigned integer into the buffer.
effect(mmap) fn ge_put_u64_le(b:int, off:int, v:int) -> int =
  let l0 = ge_put_u32_le(b, off, v) in let l1 = ge_put_u32_le(b, off + 4, v >> 32) in
  (l0 + l1) & 0;

/// Read a little-endian 64-bit unsigned integer from the buffer.
effect(mmap) fn ge_get_u64_le(b:int, off:int) -> int =
  let lo = gsd_c_get_u32_le(b, off) in let hi = gsd_c_get_u32_le(b, off + 4) in
  lo | (hi << 32);

/// Map a key hash to a shard index using Fibonacci hashing.
fn ge_fib_shard(sym:int) -> int = ((sym * 11400714819323198485) >> 56) & 63;

/// Execute one mixing step for the leaf/shard state hash.
fn ge_hash_step(h:int, x:int) -> int = ((h ^ x) * 1099511628211) & 9223372036854775807;

/// Compute the deterministic hash for a shard leaf entry.
fn ge_leaf_hash(sh:int, ver:int, seq:int, sym:int) -> int =
  let h0 = ge_hash_step(1469598103934665603, sh) in let h1 = ge_hash_step(h0, ver) in let h2 = ge_hash_step(h1, seq) in
  ge_hash_step(h2, sym);

/// Return the current monotonic timestamp in microseconds.
effect(mmap, time) fn ge_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in let sec = ge_get_u64_le(ts, 0) in let nsec = ge_get_u64_le(ts, 8) in
  (sec * 1000000) + (nsec / 1000) + (r & 0);

/// Increment a daemon loop status/telemetry counter slot.
effect(mmap) fn ge_st_inc(st:int, off:int) -> int =
  let v = ge_get_u64_le(st, off) + 1 in let w = ge_put_u64_le(st, off, v) in
  v + (w & 0);

/// Initialize one shard leaf hash slot during startup.
effect(mmap) fn ge_init_leaves_step(acc:int, sh:int, mem:int) -> int =
  let lf = ge_leaf_hash(sh, 0, 0, 0) in let wl = ge_put_u64_le(mem + 28672, sh * 8, lf) in
  (acc ^ lf) + (wl & 0);

/// Initialize all shard leaf hash entries in the loop server state.
effect(mmap) fn ge_init_leaves(mem:int) -> int =
  let th = iterate(ge_init_leaves_step, 64, 0, mem) in let wt = ge_put_u64_le(mem, 1536, th) in
  th + (wt & 0);

// Strictly O(1) incremental dirty-shard TREE_HEAD update.
/// Update the aggregate tree hash in O(1) after a shard leaf change.
effect(mmap) fn ge_update_shard_th_o1(mem:int, sh:int, new_ver:int, new_seq:int, sym:int) -> int =
  let old_lf = ge_get_u64_le(mem + 28672, sh * 8) in let new_lf = ge_leaf_hash(sh, new_ver, new_seq, sym) in let old_th = ge_get_u64_le(mem, 1536) in let new_th = old_th ^ old_lf ^ new_lf in
  let wl = ge_put_u64_le(mem + 28672, sh * 8, new_lf) in let wt = ge_put_u64_le(mem, 1536, new_th) in let dm = ge_get_u64_le(mem, 1680) | (1 << sh) in let wd = ge_put_u64_le(mem, 1680, dm) in
  new_th + ((wl + wt + wd) & 0);

// Full 64-shard recompute for bit-exact parity audit on snapshot/shutdown.
/// Accumulate one shard leaf hash during full tree-hash recomputation.
effect(mmap) fn ge_full_th_step(acc:int, sh:int, mem:int) -> int =
  let ver = ge_get_u64_le(mem, sh * 8) in let seq = ge_get_u64_le(mem, 512 + sh * 8) in let sym = ge_get_u64_le(mem, 1024 + sh * 8) in
  acc ^ ge_leaf_hash(sh, ver, seq, sym);

/// Recompute the full aggregate tree hash across all shards.
effect(mmap) fn ge_full_recompute_th(mem:int) -> int = iterate(ge_full_th_step, 64, 0, mem);

// Reusable lane router for gs mcp clients: P0 (contract-bump/urgent) -> dedicated P0 port, bulk -> bulk port.
/// Classify an incoming MCP request into its scheduling lane.
fn ge_mcp_route_lane(is_p0:int, port_p0:int, port_bk:int) -> int = is_p0 != 0 ? port_p0 : port_bk;

// 40B GWAL binary record layout:
//   0..3   magic 'GWAL' (71, 87, 65, 76)
//   4..7   u32_le shard (0..63)
//   8..15  u64_le new_ver
//   16..23 u64_le new_seq
//   24..31 u64_le sym
//   32..39 u64_le checksum
/// Compute the integrity checksum over a WAL record buffer.
fn ge_wal_checksum(sh:int, ver:int, seq:int, sym:int) -> int = ((sh * 1099511628211) ^ (ver * 1315423911) ^ (seq * 2654435761) ^ (sym * 40503) ^ 1469598103934665603) & 4294967295;

/// Convert a 4-bit nibble into a lowercase ASCII hex byte.
fn ge_hex_nib(n:int) -> int =
  let v = n & 15 in
  v < 10 ? (48 + v) : (87 + v);

/// Format the WAL record file path for a given sequence/slot.
effect(mmap, proc) fn ge_wal_write_path(buf:int) -> int =
  // "<tmpdir>/gsd_loop_wal_XXXXXXXX.bin\0" (31 bytes, PID-isolated for parallel instances)
  let pid = sys_getpid() & 4294967295 in let b17_u0 = gsd_c_pack8(buf, 0, 7238242479561864239, 8) in let b17_u1 = gsd_c_pack8(buf, 8, 7023187080418126943, 8) in let b17 = gsd_c_pack8(buf, 16, 24428, 2) in
  let h0 = buf_set_byte(buf, 18, ge_hex_nib(pid >> 28)) in let h1 = buf_set_byte(buf, 19, ge_hex_nib(pid >> 24)) in
  let h2 = buf_set_byte(buf, 20, ge_hex_nib(pid >> 20)) in let h3 = buf_set_byte(buf, 21, ge_hex_nib(pid >> 16)) in
  let h4 = buf_set_byte(buf, 22, ge_hex_nib(pid >> 12)) in let h5 = buf_set_byte(buf, 23, ge_hex_nib(pid >> 8)) in let h6 = buf_set_byte(buf, 24, ge_hex_nib(pid >> 4)) in let h7 = buf_set_byte(buf, 25, ge_hex_nib(pid)) in
  let e4 = gsd_c_pack8(buf, 26, 1852400174, 5) in
  (b17_u0 + b17_u1 + b17 + h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + e4) & 0;

/// Loop server engine helper: wal encode rec.
effect(mmap) fn ge_wal_encode_rec(buf:int, sh:int, ver:int, seq:int, sym:int) -> int =
  let b3 = gsd_c_pack8(buf, 0, 1279350599, 4) in let w0 = ge_put_u32_le(buf, 4, sh) in let w1 = ge_put_u64_le(buf, 8, ver) in let w2 = ge_put_u64_le(buf, 16, seq) in
  let w3 = ge_put_u64_le(buf, 24, sym) in let w4 = ge_put_u64_le(buf, 32, ge_wal_checksum(sh, ver, seq, sym)) in
  40 + ((b3 + w0 + w1 + w2 + w3 + w4) & 0);

/// Loop server engine helper: wal decode ok.
effect(mmap) fn ge_wal_decode_ok(buf:int, n:int) -> int =
  n != 40 ? 0 :
  ((buf_byte(buf, 0) & 255) != 71 ||
   (buf_byte(buf, 1) & 255) != 87 ||
   (buf_byte(buf, 2) & 255) != 65 ||
   (buf_byte(buf, 3) & 255) != 76) ? 0 :
  (
    let sh = gsd_c_get_u32_le(buf, 4) in let ver = ge_get_u64_le(buf, 8) in let seq = ge_get_u64_le(buf, 16) in let sym = ge_get_u64_le(buf, 24) in let chk = ge_get_u64_le(buf, 32) in
    (sh >= 0 && sh < 64 && chk == ge_wal_checksum(sh, ver, seq, sym)) ? 1 : 0
  );

/// Loop server engine helper: wal append if open.
effect(mmap, write, fs_rw) fn ge_wal_append_if_open(mem:int, sh:int, ver:int, seq:int, sym:int) -> int =
  let fd = ge_get_u64_le(mem, 1688) in
  fd <= 0 ? 0 : (
    let rec = mem + 56320 in let elen = ge_wal_encode_rec(rec, sh, ver, seq, sym) in let wr = sys_write(fd, rec, 40) in let fs = wr == 40 ? sys_fsync(fd) : (0 - 1) in
    ((wr == 40 && fs == 0) ? 1 : 0) + (elen & 0)
  );

/// Loop server engine helper: wal replay step.
effect(mmap, read) fn ge_wal_replay_step(acc:int, idx:int, ctx:int) -> int =
  let fd = ge_get_u64_le(ctx, 0) in let mem2 = ge_get_u64_le(ctx, 8) in let rec = ge_get_u64_le(ctx, 16) in let n = sys_read(fd, rec, 40) in
  n == 0 ? acc :
  ge_wal_decode_ok(rec, n) == 0 ? (0 - 1) : (
    acc < 0 ? acc : (
      let sh = gsd_c_get_u32_le(rec, 4) in let ver = ge_get_u64_le(rec, 8) in let seq = ge_get_u64_le(rec, 16) in let sym = ge_get_u64_le(rec, 24) in
      let wv = ge_put_u64_le(mem2, sh * 8, ver) in let ws = ge_put_u64_le(mem2, 512 + sh * 8, seq) in let wy = ge_put_u64_le(mem2, 1024 + sh * 8, sym) in let th = ge_update_shard_th_o1(mem2, sh, ver, seq, sym) in
      (acc + 1) + ((wv + ws + wy + th) & 0)
    )
  );

/// Loop server engine helper: verify wal recovery.
effect(mmap, proc, read, write, close, fs_rw) fn ge_verify_wal_recovery(mem:int, sa_p0:int, sa_bk:int) -> int =
  let pbuf = mem + 56384 in let wp = ge_wal_write_path(pbuf) in let rfd = sys_openat(0 - 100, pbuf, 655360, 0) in
  rfd < 0 ? 41 : (
    let mem2 = sys_mmap_rw(65536) in let il = ge_init_leaves(mem2) in let ctx = mem + 56448 in let w0 = ge_put_u64_le(ctx, 0, rfd) in let w1 = ge_put_u64_le(ctx, 8, mem2) in let w2 = ge_put_u64_le(ctx, 16, mem + 56320) in
    let cnt = iterate(ge_wal_replay_step, 512, 0, ctx + ((wp + il + w0 + w1 + w2) & 0)) in let cr = sys_close(rfd) in let th_orig = ge_get_u64_le(mem, 1536) in let dm_orig = ge_get_u64_le(mem, 1680) in
    let th_rec = ge_get_u64_le(mem2, 1536) in let dm_rec = ge_get_u64_le(mem2, 1680) in let tbuf = mem + 56512 in let te = ge_wal_encode_rec(tbuf, 3, 7, 9, 42) in
    let trunc_rej = ge_wal_decode_ok(tbuf, 39) == 0 ? 1 : 0 in let flip = buf_set_byte(tbuf, 32, (buf_byte(tbuf, 32) ^ 255) & 255) in
    let corrupt_rej = ge_wal_decode_ok(tbuf, 40) == 0 ? 1 : 0 in let port_p0 = ((buf_byte(sa_p0, 2) & 255) << 8) | (buf_byte(sa_p0, 3) & 255) in let port_bk = ((buf_byte(sa_bk, 2) & 255) << 8) | (buf_byte(sa_bk, 3) & 255) in
    let route_ok = (ge_mcp_route_lane(1, port_p0, port_bk) == port_p0 &&
                    ge_mcp_route_lane(0, port_p0, port_bk) == port_bk) ? 1 : 0 in
    let code = cnt <= 0 ? (cnt < 0 ? 42 : 43) :
               th_rec != th_orig ? 44 :
               dm_rec != dm_orig ? 45 :
               trunc_rej != 1 ? 46 :
               corrupt_rej != 1 ? 47 :
               route_ok != 1 ? 48 : 1 in
    code + ((cr + te + flip) & 0)
  );

/// Loop server engine helper: encode hdr.
effect(mmap) fn ge_encode_hdr(b:int, op:int, lane:int, plen:int) -> int =
  let b3 = gsd_c_pack8(b, 0, 826561351, 4) in let b4 = buf_set_byte(b, 4, op & 255) in let b5 = buf_set_byte(b, 5, lane & 255) in let b6 = ge_put_u16_be(b, 6, plen) in
  (8 + plen) + ((b3 + b4 + b5 + b6) & 0);

/// Loop server engine helper: magic ok.
effect(mmap) fn ge_magic_ok(b:int) -> int =
  ((buf_byte(b, 0) & 255) == 71 &&
   (buf_byte(b, 1) & 255) == 83 &&
   (buf_byte(b, 2) & 255) == 68 &&
   (buf_byte(b, 3) & 255) == 49) ? 1 : 0;

/// Loop server engine helper: make sockaddr.
effect(mmap) fn ge_make_sockaddr(sa:int, port:int) -> int =
  let b1 = gsd_c_pack8(sa, 0, 2, 2) in let b2 = buf_set_byte(sa, 2, (port >> 8) & 255) in let b3 = buf_set_byte(sa, 3, port & 255) in let b7 = gsd_c_pack8(sa, 4, 16777343, 4) in let b8 = ge_put_u64_le(sa, 8, 0) in
  (b1 + b2 + b3 + b7 + b8) & 0;

/// Loop server engine helper: put epoll ev.
effect(mmap) fn ge_put_epoll_ev(ev:int, events:int, fd:int) -> int =
  let w0 = ge_put_u32_le(ev, 0, events) in let w1 = ge_put_u64_le(ev, 4, fd) in
  (w0 + w1) & 0;

/// Loop server engine helper: set fd lane.
effect(mmap) fn ge_set_fd_lane(mem:int, fd:int, lane:int) -> int = (fd >= 0 && fd < 256) ? ge_put_u32_le(mem + 2048, fd * 4, lane) : 0;

/// Loop server engine helper: get fd lane.
effect(mmap) fn ge_get_fd_lane(mem:int, fd:int) -> int = (fd >= 0 && fd < 256) ? gsd_c_get_u32_le(mem + 2048, fd * 4) : 0;

// Live per-shard EWMA 429 shedding tracker (matches gs_swarm_occ_lease.gs 0013):
//   mem + 65536..66047 : bp_ewma[64] (u64 LE, fixed-point 0..1000)
//   mem + 66048..66559 : bp_shed_cnt[64] (u64 LE)
//   mem + 66560        : bp_total_shed (u64 LE)
//   mem + 66568        : bp_max_ewma (u64 LE)
/// Loop server engine helper: bp get ewma.
effect(mmap) fn ge_bp_get_ewma(mem:int, sh:int) -> int = ge_get_u64_le(mem + 65536, (sh & 63) * 8);

/// Loop server engine helper: bp update.
effect(mmap) fn ge_bp_update(mem:int, sh:int, contended:int) -> int =
  let o = (sh & 63) * 8 in let old = ge_get_u64_le(mem + 65536, o) in let sample = contended != 0 ? 1000 : 0 in let next = ((old * 3) + sample) / 4 in
  let w0 = ge_put_u64_le(mem + 65536, o, next) in let cur_max = ge_get_u64_le(mem, 66568) in let wm = next > cur_max ? ge_put_u64_le(mem, 66568, next) : 0 in
  next + ((w0 + wm) & 0);

/// Loop server engine helper: bp inc shed.
effect(mmap) fn ge_bp_inc_shed(mem:int, sh:int) -> int =
  let o = (sh & 63) * 8 in let sc = ge_get_u64_le(mem + 66048, o) in let w0 = ge_put_u64_le(mem + 66048, o, sc + 1) in let tot = ge_get_u64_le(mem, 66560) in let w1 = ge_put_u64_le(mem, 66560, tot + 1) in
  (w0 + w1) & 0;

/// Loop server engine helper: dispatch occ.
effect(mmap, fs_rw) fn ge_dispatch_occ(mem:int, req:int, resp:int, lane:int, plen:int) -> int =
  plen != 16 ? (
    let ib = ge_st_inc(mem, 1584) in let w0 = ge_put_u32_be(resp, 8, 22) in let w1 = ge_put_u32_be(resp, 12, 0) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
    ge_encode_hdr(resp, 5, lane, 16) + ((ib + w0 + w1 + w2) & 0)
  ) : (
    let sym = ge_get_u64_le(req, 8) in let exp_ver = ge_get_u64_le(req, 16) in let sh = ge_fib_shard(sym) in let ew_cur = ge_bp_get_ewma(mem, sh) in
    let throttled = (lane == 0 && ew_cur >= 650) ? 1 : 0 in let wt = lane == 0 ? ge_put_u64_le(mem, 1544, ge_get_u64_le(mem, 1544) + 1) : 0 in
    throttled == 1 ? (
      let ud = ge_bp_update(mem, sh, 0) in let is = ge_bp_inc_shed(mem, sh) in let i4 = ge_st_inc(mem, 1568) in let w0 = ge_put_u32_be(resp, 8, 429) in
      let w1 = ge_put_u32_be(resp, 12, 10) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
      ge_encode_hdr(resp, 5, lane, 16) + ((wt + ud + is + i4 + w0 + w1 + w2) & 0)
    ) : (
      let ub = lane == 0 ? ge_bp_update(mem, sh, 1) : 0 in let ip = lane == 1 ? ge_st_inc(mem, 1576) : 0 in let cur_ver = ge_get_u64_le(mem, sh * 8) in
      exp_ver != cur_ver ? (
        let ic = ge_st_inc(mem, 1560) in let w0 = ge_put_u32_be(resp, 8, 12) in let w1 = ge_put_u32_be(resp, 12, cur_ver) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
        ge_encode_hdr(resp, 5, lane, 16) + ((wt + ub + ip + ic + w0 + w1 + w2) & 0)
      ) : (
        let new_ver = cur_ver + 1 in let new_seq = ge_get_u64_le(mem, 512 + sh * 8) + 1 in let wv = ge_put_u64_le(mem, sh * 8, new_ver) in let ws = ge_put_u64_le(mem, 512 + sh * 8, new_seq) in
        let wy = ge_put_u64_le(mem, 1024 + sh * 8, sym) in let io = ge_st_inc(mem, 1552) in let th = ge_update_shard_th_o1(mem + ((wt + ub + ip + wv + ws + wy + io) & 0), sh, new_ver, new_seq, sym) in
        let wa = ge_wal_append_if_open(mem, sh, new_ver, new_seq, sym) in let w0 = ge_put_u32_be(resp, 8, 0) in let w1 = ge_put_u32_be(resp, 12, sh) in let w2 = ge_put_u64_le(resp, 16, th) in
        ge_encode_hdr(resp, 5, lane, 16) + ((wa + w0 + w1 + w2) & 0)
      )
    )
  );

/// Loop server engine helper: agg step.
effect(mmap) fn ge_agg_step(acc:int, i:int, req:int) -> int =
  let c = buf_byte(req, 8 + i) & 255 in let passed = (acc >> 16) & 65535 in let failed = (acc >> 32) & 65535 in let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

/// Loop server engine helper: dispatch batch impact.
effect(mmap) fn ge_dispatch_batch_impact(mem:int, req:int, resp:int, lane:int, plen:int) -> int =
  (plen < 0 || plen > 256) ? (
    let ib = ge_st_inc(mem, 1584) in let w0 = ge_put_u32_be(resp, 8, 94) in let w1 = ge_put_u32_be(resp, 12, plen) in let w2 = ge_put_u64_le(resp, 16, 0) in
    ge_encode_hdr(resp, 4, lane, 16) + ((ib + w0 + w1 + w2) & 0)
  ) : (
    let agg = iterate(ge_agg_step, plen, 0, req) in let w0 = ge_put_u32_be(resp, 8, 0) in let w1 = ge_put_u32_be(resp, 12, plen) in let w2 = ge_put_u64_le(resp, 16, agg) in
    ge_encode_hdr(resp, 4, lane, 16) + ((w0 + w1 + w2) & 0)
  );

/// Loop server engine helper: write all step.
effect(mmap, write) fn ge_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = ge_get_u64_le(wctx, 32) in
  let off = ge_get_u64_le(wctx, 24) in
  let total = ge_get_u64_le(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = ge_get_u64_le(wctx, 0) in
    let buf = ge_get_u64_le(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    (nw > 0 && nw <= total - off) ? (let u = ge_put_u64_le(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = ge_put_u64_le(wctx, 32, 1) in acc + (u & 0))
  );

/// Loop server engine helper: write all.
effect(mmap, write) fn ge_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = ge_put_u64_le(wctx, 0, fd) + ge_put_u64_le(wctx, 8, buf) + ge_put_u64_le(wctx, 16, total) + ge_put_u64_le(wctx, 24, 0) + ge_put_u64_le(wctx, 32, 0) in
    let _n = iterate(ge_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = ge_get_u64_le(wctx, 32) in
    let off = ge_get_u64_le(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Loop server engine helper: send ctrl batch.
effect(mmap, read, write) fn ge_send_ctrl_batch(mem:int, cfd:int) -> int =
  let req = mem + 28672 in let resp = mem + 28800 in let h0 = ge_encode_hdr(req, 4, 0, 3) in let c2 = gsd_c_pack8(req, 8, 256, 3) in
  let wr = ge_write_all(mem + 261000, cfd, req + ((h0 + c2) & 0), 11) in let rr = wr == 11 ? sys_read(cfd, resp, 24) : (0 - 1) in let exp_agg = (1 << 32) | (2 << 16) | 3 in
  (rr == 24 && ge_magic_ok(resp) == 1 && (buf_byte(resp, 4) & 255) == 4 &&
   gsd_c_get_u32_be(resp, 8) == 0 && gsd_c_get_u32_be(resp, 12) == 3 &&
   ge_get_u64_le(resp, 16) == exp_agg) ? 1 : 0;

/// Loop server engine helper: dispatch.
effect(mmap, fs_rw) fn ge_dispatch(mem:int, req:int, resp:int) -> int =
  let rs = ge_st_inc(mem, 1608) in
  ge_magic_ok(req) == 0 ? (
    let ib = ge_st_inc(mem, 1584) in let w0 = ge_put_u32_be(resp, 8, 99) in let w1 = ge_put_u32_be(resp, 12, 0) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
    ge_encode_hdr(resp, 0, 0, 16) + ((rs + ib + w0 + w1 + w2) & 0)
  ) : (
    let op = buf_byte(req, 4) & 255 in let lane = buf_byte(req, 5) & 255 in let plen = ge_get_u16_be(req, 6) in
    let fl_rc = (op == 4 || op == 5 || op == 8) ? gsd_c_fence_lease_ok(ge_get_u64_le(mem, 1744), ge_get_u64_le(mem, 1728), ge_get_u64_le(mem, 1752), ge_get_u64_le(mem, 1736)) : 0 in
    fl_rc != 0 ? (
      let ib = ge_st_inc(mem, 1584) in let w0 = ge_put_u32_be(resp, 8, fl_rc) in let w1 = ge_put_u32_be(resp, 12, op) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
      ge_encode_hdr(resp, op, lane, 16) + ((rs + ib + w0 + w1 + w2) & 0)
    ) :
    op == 4 ? (ge_dispatch_batch_impact(mem, req, resp, lane, plen) + (rs & 0)) :
    op == 5 ? (ge_dispatch_occ(mem, req, resp, lane, plen) + (rs & 0)) :
    op == 7 ? (
      let w0 = ge_put_u32_be(resp, 8, 0) in let w1 = ge_put_u32_be(resp, 12, ge_get_u64_le(mem, 1552)) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
      ge_encode_hdr(resp, 7, 0, 16) + ((rs + w0 + w1 + w2) & 0)
    ) :
    op == 8 ? (
      let sf = ge_put_u64_le(mem, 1616, 1) in let w0 = ge_put_u32_be(resp, 8, 0) in let w1 = ge_put_u32_be(resp, 12, rs) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
      ge_encode_hdr(resp, 8, 0, 16) + ((sf + w0 + w1 + w2) & 0)
    ) : (
      let ib = ge_st_inc(mem, 1584) in let w0 = ge_put_u32_be(resp, 8, 95) in let w1 = ge_put_u32_be(resp, 12, op) in let w2 = ge_put_u64_le(resp, 16, ge_get_u64_le(mem, 1536)) in
      ge_encode_hdr(resp, op, lane, 16) + ((rs + ib + w0 + w1 + w2) & 0)
    )
  );

/// Loop server engine helper: client ka step.
effect(mmap, net_tcp, read, write, close, time) fn ge_client_ka_step(errs:int, i:int, ctx:int) -> int =
  let mem = ge_get_u64_le(ctx, 0) in let lane = ge_get_u64_le(ctx, 8) in let cid = ge_get_u64_le(ctx, 16) in let pipe_w = ge_get_u64_le(ctx, 24) in let cfd = ge_get_u64_le(ctx, 32) in let ts = mem + 4160 in
  let creq = mem + 8192 in let cresp = mem + 12288 in let sym = ((cid * 100) + i + 1) in let ws = ge_put_u64_le(creq, 8, sym) in let wv = ge_put_u64_le(creq, 16, 0) in let rlen = ge_encode_hdr(creq, 5, lane, 16) in
  let t0 = ge_now_us(ts) in let wr = ge_write_all(mem + 261000, cfd, creq, rlen) in let rh = wr == rlen ? sys_read(cfd, cresp, 24) : (0 - 1) in let t1 = ge_now_us(ts) in
  let rtt = t1 >= t0 ? (t1 - t0) : 0 in let st_code = rh == 24 ? gsd_c_get_u32_be(cresp, 8) : 999 in let wp_buf = mem + 49152 in let w0 = ge_put_u64_le(wp_buf, 0, rtt) in
  let w1 = ge_put_u64_le(wp_buf, 8, st_code) in let pw = sys_write(pipe_w, wp_buf, 16) in let ok = (wr == rlen && rh == 24 && pw == 16 && (st_code == 0 || st_code == 12 || (lane == 0 && st_code == 429))) ? 1 : 0 in
  ok == 1 ? (errs + ((ws + wv + w0 + w1) & 0)) : (errs + 1);

/// Loop server engine helper: spawn ka client.
effect(mmap, net_tcp, proc, read, write, close, time, exit_group) fn ge_spawn_ka_client(mem:int, lane:int, cid:int, count:int, pipe_w:int, pipe_r_other:int) -> int =
  let lfd_p0 = ge_get_u64_le(mem, 124000) in let lfd_bk = ge_get_u64_le(mem, 124008) in let ep = ge_get_u64_le(mem, 124016) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid > 0 ? pid : (
    let c0 = sys_close(lfd_p0) in let c1 = sys_close(lfd_bk) in let c2 = sys_close(ep) in let c3 = sys_close(pipe_r_other) in let sa = lane == 1 ? (mem + 4096) : (mem + 4112) in let cfd = sys_socket(2, 1, 0) in
    let cr = cfd >= 0 ? sys_connect(cfd, sa, 16) : (0 - 1) in
    cr != 0 ? (
      let cw = sys_close(pipe_w) in
      sys_exit(2 + ((c0 + c1 + c2 + c3 + cw) & 0))
    ) : (
      let ctx = mem + 5120 in let w0 = ge_put_u64_le(ctx, 0, mem) in let w1 = ge_put_u64_le(ctx, 8, lane) in let w2 = ge_put_u64_le(ctx, 16, cid) in
      let w3 = ge_put_u64_le(ctx, 24, pipe_w) in let w4 = ge_put_u64_le(ctx, 32, cfd) in let errs = iterate(ge_client_ka_step, count, 0, ctx + ((c0 + c1 + c2 + c3 + w0 + w1 + w2 + w3 + w4) & 0)) in let cf = sys_close(cfd) in
      let cw = sys_close(pipe_w) in
      sys_exit((errs == 0 ? 0 : 1) + ((cf + cw) & 0))
    )
  );

/// Loop server engine helper: srv accept on.
effect(mmap, net_tcp, read, write, close) fn ge_srv_accept_on(mem:int, ep:int, lfd:int, lane:int) -> int =
  let afd = sys_accept(lfd, 0, 0) in
  afd < 0 ? 0 : (
    let tv = mem + 4224 in let tv0 = ge_put_u64_le(tv, 0, 5) in let tv1 = ge_put_u64_le(tv, 8, 0) in let so1 = sys_setsockopt(afd, 1, 20, tv + ((tv0 + tv1) & 0), 16) in let so2 = sys_setsockopt(afd, 1, 21, tv + (so1 & 0), 16) in let io = ge_st_inc(mem + (so2 & 0), 1592) in let sl = ge_set_fd_lane(mem, afd, lane) in let ev = mem + 4224 in let pe = ge_put_epoll_ev(ev, 1, afd) in let ea = sys_epoll_ctl(ep, 1, afd, ev) in
    (io + sl + pe + ea) & 0
  );

/// Exact-length write guard helper.
effect() fn ge_write_exact_ok(w:int, want:int) -> int = (want >= 0 && w == want) ? 1 : 0;

/// Loop server engine helper: srv handle fd.
effect(mmap, net_tcp, read, write, close) fn ge_srv_handle_fd(mem:int, ep:int, fd:int) -> int =
  let sreq = mem + 16384 in let sresp = mem + 20480 in let ev = mem + 4224 in let hn = sys_read(fd, sreq, 8) in
  hn <= 0 ? (
    let ed = sys_epoll_ctl(ep, 2, fd, ev) in let cl = sys_close(fd) in let ic = ge_st_inc(mem, 1600) in
    (ed + cl + ic) & 0
  ) : (
    let plen = (hn == 8 && ge_magic_ok(sreq) == 1) ? ge_get_u16_be(sreq, 6) : 0 in let pok = (hn == 8 && plen > 0 && plen <= 4088) ? sys_read(fd, sreq + 8, plen) : 0 in let rlen = ge_dispatch(mem, sreq, sresp) in
    let wn = sys_write(fd, sresp, rlen) in
    ge_write_exact_ok(wn, rlen) == 1 ? (pok & 0) : (
      let ed = sys_epoll_ctl(ep, 2, fd, ev) in let cl = sys_close(fd) in let ic = ge_st_inc(mem, 1600) in
      ((pok + ed + cl + ic) & 0)
    )
  );

/// Loop server engine helper: partition ev step.
effect(mmap) fn ge_partition_ev_step(acc:int, idx:int, mem:int) -> int =
  let evs = mem + 4352 in let fd = ge_get_u64_le(evs, (idx * 12) + 4) in let lfd_p0 = ge_get_u64_le(mem, 1640) in let lfd_bk = ge_get_u64_le(mem, 1648) in
  let is_p0 = (fd == lfd_p0 || (fd != lfd_bk && ge_get_fd_lane(mem, fd) == 1)) ? 1 : 0 in
  is_p0 == 1 ? (
    let ql = ge_get_u64_le(mem, 1624) in let wp = ql < 64 ? ge_put_u64_le(mem + 3072, ql * 8, fd) : 0 in let wl = ql < 64 ? ge_put_u64_le(mem, 1624, ql + 1) : 0 in
    acc + ((wp + wl) & 0)
  ) : (
    let ql = ge_get_u64_le(mem, 1632) in let wb = ql < 64 ? ge_put_u64_le(mem + 3584, ql * 8, fd) : 0 in let wl = ql < 64 ? ge_put_u64_le(mem, 1632, ql + 1) : 0 in
    acc + ((wb + wl) & 0)
  );

/// Loop server engine helper: drain p0 step.
effect(mmap, net_tcp, read, write, close) fn ge_drain_p0_step(acc:int, idx:int, ctx:int) -> int =
  let mem = ge_get_u64_le(ctx, 0) in let ep = ge_get_u64_le(ctx, 8) in let fd = ge_get_u64_le(mem + 3072, idx * 8) in let lfd_p0 = ge_get_u64_le(mem, 1640) in
  let r = fd == lfd_p0 ? ge_srv_accept_on(mem, ep, fd, 1) : ge_srv_handle_fd(mem, ep, fd) in
  acc + (r & 0);

/// Loop server engine helper: drain bk step.
effect(mmap, net_tcp, read, write, close) fn ge_drain_bk_step(acc:int, idx:int, ctx:int) -> int =
  let mem = ge_get_u64_le(ctx, 0) in let ep = ge_get_u64_le(ctx, 8) in let fd = ge_get_u64_le(mem + 3584, idx * 8) in let lfd_bk = ge_get_u64_le(mem, 1648) in
  let r = fd == lfd_bk ? ge_srv_accept_on(mem, ep, fd, 0) : ge_srv_handle_fd(mem, ep, fd) in
  acc + (r & 0);

/// Loop server engine helper: epoll tick step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_epoll_tick_step(done:int, iter:int, ctx:int) -> int =
  let mem = ge_get_u64_le(ctx, 0) in let ep = ge_get_u64_le(ctx, 8) in let target_reqs = ge_get_u64_le(ctx, 16) in let target_closed = ge_get_u64_le(ctx, 24) in
  (done == 1 || (ge_get_u64_le(mem, 1608) >= target_reqs && ge_get_u64_le(mem, 1600) >= target_closed)) ? 1 : (
    let evs = mem + 4352 in let n = sys_epoll_wait(ep, evs, 32, 2000) in
    n <= 0 ? 1 : (
      let zp = ge_put_u64_le(mem, 1624, 0) in let zb = ge_put_u64_le(mem, 1632, 0) in let pt = iterate(ge_partition_ev_step, n, 0, mem + ((zp + zb) & 0)) in let p0_n = ge_get_u64_le(mem, 1624) in
      let bk_n = ge_get_u64_le(mem, 1632) in let d0 = p0_n > 0 ? iterate(ge_drain_p0_step, p0_n, 0, ctx + (pt & 0)) : 0 in
      let bk_cap = bk_n > 2 ? 2 : bk_n in let d1 = bk_cap > 0 ? iterate(ge_drain_bk_step, bk_cap, 0, ctx + (d0 & 0)) : 0 in
      ((ge_get_u64_le(mem, 1608) >= target_reqs && ge_get_u64_le(mem, 1600) >= target_closed) ? 1 : 0) + (d1 & 0)
    )
  );

/// Loop server engine helper: split p0 step.
effect(mmap) fn ge_split_p0_step(cnt:int, i:int, mem:int) -> int =
  let rtt = ge_get_u64_le(mem + 32768, i * 16) in let st = ge_get_u64_le(mem + 32768, i * 16 + 8) in
  st == 0 ? (
    let w = ge_put_u64_le(mem + 40960, cnt * 8, rtt) in
    cnt + 1 + (w & 0)
  ) : cnt;

/// Loop server engine helper: split bk step.
effect(mmap) fn ge_split_bk_step(acc:int, i:int, mem:int) -> int =
  let rtt = ge_get_u64_le(mem + 34816, i * 16) in let st = ge_get_u64_le(mem + 34816, i * 16 + 8) in
  st == 0 ? (
    let c = ge_get_u64_le(mem, 1664) in let w = ge_put_u64_le(mem + 43008, c * 8, rtt) in let wi = ge_put_u64_le(mem, 1664, c + 1) in
    acc + ((w + wi) & 0)
  ) :
  st == 429 ? (
    let c = ge_get_u64_le(mem, 1672) in let w = ge_put_u64_le(mem + 45056, c * 8, rtt) in let wi = ge_put_u64_le(mem, 1672, c + 1) in
    acc + ((w + wi) & 0)
  ) : acc;

/// Loop server engine helper: sort inner step.
effect(mmap) fn ge_sort_inner_step(pos:int, k:int, ctx:int) -> int =
  let arr = ge_get_u64_le(ctx, 0) in let key = ge_get_u64_le(ctx, 8) in
  pos <= 0 ? 0 : (
    let prev = ge_get_u64_le(arr, (pos - 1) * 8) in
    prev <= key ? pos : (
      let mv = ge_put_u64_le(arr, pos * 8, prev) in
      (pos - 1) + (mv & 0)
    )
  );

/// Loop server engine helper: sort outer step.
effect(mmap) fn ge_sort_outer_step(acc:int, i:int, ctx:int) -> int =
  let arr = ge_get_u64_le(ctx, 0) in let idx = i + 1 in let key = ge_get_u64_le(arr, idx * 8) in let wk = ge_put_u64_le(ctx, 8, key) in
  let pos = iterate(ge_sort_inner_step, idx, idx, ctx + (wk & 0)) in let wp = ge_put_u64_le(arr, pos * 8, key) in
  acc + (wp & 0);

/// Loop server engine helper: sort u64.
effect(mmap) fn ge_sort_u64(arr:int, n:int, ctx:int) -> int =
  let w0 = ge_put_u64_le(ctx, 0, arr) in
  n <= 1 ? 0 : iterate(ge_sort_outer_step, n - 1, 0, ctx + (w0 & 0));

/// Loop server engine helper: read exact step.
effect(mmap, read) fn ge_read_exact_step(done:int, k:int, ctx:int) -> int =
  let fd = ge_get_u64_le(ctx, 0) in let dst = ge_get_u64_le(ctx, 8) in let need = ge_get_u64_le(ctx, 16) in
  done >= need ? done : (
    let got = sys_read(fd, dst + done, need - done) in
    got <= 0 ? done : (got > need - done ? done : (done + got))
  );

/// Loop server engine helper: read exact.
effect(mmap, read) fn ge_read_exact(fd:int, dst:int, need:int, ctx:int) -> int =
  let w0 = ge_put_u64_le(ctx, 0, fd) in let w1 = ge_put_u64_le(ctx, 8, dst) in let w2 = ge_put_u64_le(ctx, 16, need) in
  iterate(ge_read_exact_step, 128, 0, ctx + ((w0 + w1 + w2) & 0));

/// Loop server engine helper: fmt dec step.
effect(mmap) fn ge_fmt_dec_step(pos:int, k:int, ctx:int) -> int =
  let tmp = ge_get_u64_le(ctx, 0) in let v = ge_get_u64_le(ctx, 8) in
  v == 0 ? pos : (
    let q = v / 10 in let r = v - (q * 10) in let w = buf_set_byte(tmp, pos, 48 + r) in let wv = ge_put_u64_le(ctx, 8, q) in
    pos + 1 + ((w + wv) & 0)
  );

/// Loop server engine helper: copy rev step.
effect(mmap) fn ge_copy_rev_step(dst:int, i:int, ctx:int) -> int =
  let tmp = ge_get_u64_le(ctx, 0) in let len = ge_get_u64_le(ctx, 16) in let w = buf_set_byte(dst, i, buf_byte(tmp, (len - 1) - i) & 255) in
  dst + (w & 0);

/// Loop server engine helper: write u64 dec.
effect(mmap, write) fn ge_write_u64_dec(buf:int, v:int) -> int =
  v == 0 ? (
    let b0 = buf_set_byte(buf, 0, 48) in
    sys_write(1, buf, 1) + (b0 & 0)
  ) : (
    let tmp = buf + 64 in let ctx = buf + 128 in let w0 = ge_put_u64_le(ctx, 0, tmp) in let w1 = ge_put_u64_le(ctx, 8, v) in
    let len = iterate(ge_fmt_dec_step, 20, 0, ctx + ((w0 + w1) & 0)) in let wl = ge_put_u64_le(ctx, 16, len) in let cp = iterate(ge_copy_rev_step, len, buf, ctx + (wl & 0)) in
    sys_write(1, buf, len) + (cp & 0)
  );

/// Loop server engine helper: emit label.
effect(mmap, write) fn ge_emit_label(buf:int, lo:int, hi:int, n:int) -> int =
  let w0 = buf_set_byte(buf, 0, lo & 255) in let w1 = buf_set_byte(buf, 1, (lo >> 8) & 255) in let w2 = buf_set_byte(buf, 2, (lo >> 16) & 255) in let w3 = buf_set_byte(buf, 3, (lo >> 24) & 255) in
  let w4 = buf_set_byte(buf, 4, hi & 255) in let w5 = buf_set_byte(buf, 5, (hi >> 8) & 255) in let w6 = buf_set_byte(buf, 6, (hi >> 16) & 255) in let w7 = buf_set_byte(buf, 7, (hi >> 24) & 255) in
  sys_write(1, buf, n) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);

/// Loop server engine helper: emit quantiles.
effect(mmap, write) fn ge_emit_quantiles(msg:int, num:int, arr:int, n:int) -> int =
  let s0 = ge_emit_label(msg, 47, 0, 1) in let v0 = ge_write_u64_dec(num, n) in
  let s1 = ge_emit_label(msg, 47, 0, 1) in let v1 = ge_write_u64_dec(num, n > 0 ? ge_get_u64_le(arr, (n / 2) * 8) : 0) in
  let s2 = ge_emit_label(msg, 47, 0, 1) in let v2 = ge_write_u64_dec(num, n > 0 ? ge_get_u64_le(arr, ((n * 95) / 100) * 8) : 0) in
  let s3 = ge_emit_label(msg, 47, 0, 1) in let v3 = ge_write_u64_dec(num, n > 0 ? ge_get_u64_le(arr, ((n * 99) / 100) * 8) : 0) in
  let s4 = ge_emit_label(msg, 47, 0, 1) in let v4 = ge_write_u64_dec(num, n > 0 ? ge_get_u64_le(arr, (n - 1) * 8) : 0) in
  (s0 + v0 + s1 + v1 + s2 + v2 + s3 + v3 + s4 + v4) & 0;


// =========================================================================
// Hot single-shard EWMA burst proof (ew >= 650 -> real 429 shedding + recovery)
// Uses disjoint scratch arena mem + 67584..69631 (leaves live shard/WAL untouched)
// =========================================================================
/// Loop server engine helper: bpb ew get.
effect(mmap) fn ge_bpb_ew_get(mem:int, sh:int) -> int = ge_get_u64_le(mem + 67584, (sh & 63) * 8);

/// Loop server engine helper: bpb ew upd.
effect(mmap) fn ge_bpb_ew_upd(mem:int, sh:int, cont:int) -> int =
  let o = (sh & 63) * 8 in let old = ge_get_u64_le(mem + 67584, o) in let nxt = ((old * 3) + (cont != 0 ? 1000 : 0)) / 4 in let _w = ge_put_u64_le(mem + 67584, o, nxt) in
  nxt;

/// Loop server engine helper: bpb burst step.
effect(mmap) fn ge_bpb_burst_step(st:int, _i:int, mem:int) -> int =
  let peak = (st >> 16) & 65535 in let shed = st & 65535 in let cur = ge_bpb_ew_get(mem, 57) in
  cur >= 650 ?
    (let _d = ge_bpb_ew_upd(mem, 57, 0) in
     (peak << 16) | (shed + 1)) :
    (let nx = ge_bpb_ew_upd(mem, 57, 1) in
     let np = nx > peak ? nx : peak in
     (np << 16) | shed);

/// Loop server engine helper: bpb calm step.
effect(mmap) fn ge_bpb_calm_step(acc:int, _i:int, mem:int) -> int = ge_bpb_ew_upd(mem, 57, 0) + (acc & 0);

/// Loop server engine helper: bp burst selftest.
effect(mmap) fn ge_bp_burst_selftest(mem:int) -> int =
  let _z0 = ge_put_u64_le(mem + 67584, 57 * 8, 0) in let _z1 = ge_put_u64_le(mem + 67584, 12 * 8, 0) in let st = iterate(ge_bpb_burst_step, 12, 0, mem) in let peak = (st >> 16) & 65535 in
  let shed = st & 65535 in let cold_ew = ge_bpb_ew_get(mem, 12) in let after = iterate(ge_bpb_calm_step, 12, 0, mem) in
  (peak >= 650 && shed >= 2 && cold_ew == 0 && after < 650) ? 1 : 0;

// =========================================================================
// Streaming GSSNAP02 delta checkpoint over 40 B GWAL binary records
// Header (48 B):
//   0..7   : magic "GSSNAP02"
//   8..15  : base_seq (u64 LE)
//   16..23 : new_seq (u64 LE)
//   24..31 : rec_cnt (u64 LE)
//   32..39 : base_tree_head (u64 LE)
//   40..47 : payload_checksum (u64 LE)
//   48..   : rec_cnt * 40 B GWAL records
// Return codes: 0=OK, 6=BAD_MAGIC/TRUNC/SEQ_GAP, 7=BASE_TH_MISMATCH, 8=TAMPER
// =========================================================================
/// Loop server engine helper: s02 hash step.
effect(mmap) fn ge_s02_hash_step(h:int, i:int, ctx:int) -> int =
  let ptr = ge_get_u64_le(ctx, 0) in let b = buf_byte(ptr, i) & 255 in
  ((h ^ b) * 1099511628211) & 18446744073709551615;

/// Loop server engine helper: s02 hash.
effect(mmap) fn ge_s02_hash(mem:int, ptr:int, n:int) -> int =
  let ctx = mem + 69632 in let _w = ge_put_u64_le(ctx, 0, ptr) in
  iterate(ge_s02_hash_step, n, 14695981039346656037, ctx);

/// Loop server engine helper: s02 write magic.
effect(mmap) fn ge_s02_write_magic(b:int) -> int =
  let w7 = gsd_c_pack8(b, 0, 3616478742195688263, 8) in
  (w7) & 0;

/// Loop server engine helper: s02 magic ok.
effect(mmap) fn ge_s02_magic_ok(b:int) -> int =
  (buf_u64(b, 0) == 3616478742195688263) ? 1 : 0;

/// Loop server engine helper: s02 verify recs step.
effect(mmap) fn ge_s02_verify_recs_step(ok:int, i:int, buf:int) -> int = ok == 0 ? 0 : ge_wal_decode_ok(buf + (i * 40), 40);

/// Loop server engine helper: s02 validate.
effect(mmap) fn ge_s02_validate(mem:int, buf:int, len:int, exp_seq:int, exp_th:int) -> int =
  (len < 48 || ge_s02_magic_ok(buf) == 0) ? 6 :
  (let bseq = ge_get_u64_le(buf, 8) in
   let nseq = ge_get_u64_le(buf, 16) in let rcnt = ge_get_u64_le(buf, 24) in let bth = ge_get_u64_le(buf, 32) in let csum = ge_get_u64_le(buf, 40) in
   (rcnt == 0 || rcnt > 64 || len != 48 + (rcnt * 40) || bseq != exp_seq || nseq != (bseq + rcnt)) ? 6 :
   (bth != exp_th ? 7 :
    (ge_s02_hash(mem, buf + 48, rcnt * 40) != csum ? 8 :
     (iterate(ge_s02_verify_recs_step, rcnt, 1, buf + 48) == 1 ? 0 : 8))));

/// Loop server engine helper: snap02 gwal selftest.
effect(mmap) fn ge_snap02_gwal_selftest(mem:int) -> int =
  let db = mem + 70000 in let r0 = ge_wal_encode_rec(db + 48, 1, 1, 1, 1001) in let r1 = ge_wal_encode_rec(db + 88, 2, 1, 1, 1002) in let r2 = ge_wal_encode_rec(db + 128, 3, 2, 2, 1003) in
  let h = ge_s02_hash(mem, db + 48, 120) in let _m = ge_s02_write_magic(db) in let _b = ge_put_u64_le(db, 8, 10) in let _n = ge_put_u64_le(db, 16, 13) in
  let _c = ge_put_u64_le(db, 24, 3) in let _t = ge_put_u64_le(db, 32, 123456789) in let _s = ge_put_u64_le(db, 40, h) in
  // 1. Valid delta
  let ok_pos = ge_s02_validate(mem, db, 168, 10, 123456789) in
  // 2. Base TREE_HEAD mismatch -> 7
  let neg_th = ge_s02_validate(mem, db, 168, 10, 999999999) in
  // 3. Sequence gap -> 6
  let neg_gap = ge_s02_validate(mem, db, 168, 11, 123456789) in
  // 4. Truncation -> 6
  let neg_tr = ge_s02_validate(mem, db, 100, 10, 123456789) in
  // 5. Payload tamper -> 8
  let old_b = buf_byte(db, 60) in let _fl = buf_set_byte(db, 60, old_b ^ 1) in let neg_tam = ge_s02_validate(mem, db, 168, 10, 123456789) in let _rs = buf_set_byte(db, 60, old_b) in
  (r0 == 40 && r1 == 40 && r2 == 40 &&
   ok_pos == 0 && neg_th == 7 && neg_gap == 6 && neg_tr == 6 && neg_tam == 8) ? 1 : 0;


// =========================================================================
// Live two-process primary-to-replica GSSNAP02-over-GWAL replication (pipe2+fork)
// Uses disjoint arena mem + 74000..78095; verifies byte-exact TREE_HEAD convergence
// and fail-closed reject (7/6/6/8) leaving replica shard state untouched.
// =========================================================================
/// Loop server engine helper: s02 apply gwal step.
effect(mmap) fn ge_s02_apply_gwal_step(th:int, i:int, ctx:int) -> int =
  let mem = ge_get_u64_le(ctx, 0) in let rbuf = ge_get_u64_le(ctx, 8) in let base = rbuf + 48 + (i * 40) in let sh = ge_get_u64_le(base, 8) in let ver = ge_get_u64_le(base, 16) in let seq = ge_get_u64_le(base, 24) in
  let sym = ge_get_u64_le(base, 32) in let wv = ge_put_u64_le(mem + 74000, sh * 8, ver) in let ws = ge_put_u64_le(mem + 74512, sh * 8, seq) in let wy = ge_put_u64_le(mem + 75024, sh * 8, sym) in
  (((th ^ ((sh << 32) | ver) ^ ((seq << 16) ^ sym)) * 1099511628211) & 18446744073709551615) + ((wv + ws + wy) & 0);

/// Loop server engine helper: s02 apply and th.
effect(mmap) fn ge_s02_apply_and_th(mem:int, rbuf:int, rcnt:int, init_th:int) -> int =
  let ctx = mem + 75600 in let w0 = ge_put_u64_le(ctx, 0, mem) in let w1 = ge_put_u64_le(ctx, 8, rbuf) in
  iterate(ge_s02_apply_gwal_step, rcnt, init_th, ctx + ((w0 + w1) & 0));

/// Loop server engine helper: s02 replica child.
effect(mmap, proc, read, write, close, exit_group) fn ge_s02_replica_child(mem:int, rfd:int, wfd:int, exp_seq:int, exp_th:int, prim_th:int) -> int =
  let _cw = sys_close(wfd) in let rbuf = mem + 76000 in let nr = sys_read(rfd, rbuf, 4096) in let _cr = sys_close(rfd) in let rc = ge_s02_validate(mem, rbuf, nr, exp_seq, exp_th) in
  rc != 0 ? sys_exit(rc) :
  (let rcnt = ge_get_u64_le(rbuf, 24) in
   let r_th = ge_s02_apply_and_th(mem, rbuf, rcnt, exp_th) in
   sys_exit(r_th == prim_th ? 0 : 9));

/// Loop server engine helper: s02 repl one.
effect(mmap, proc, read, write, close, exit_group) fn ge_s02_repl_one(mem:int, txbuf:int, txlen:int, exp_seq:int, exp_th:int, prim_th:int) -> int =
  let pfds = mem + 75700 in let prc = sys_pipe2(pfds, 0) in
  prc < 0 ? 99 :
  (let rfd = gsd_c_get_u32_le(pfds, 0) in
   let wfd = gsd_c_get_u32_le(pfds, 4) in let pid = sys_fork() in
   pid < 0 ? (let _c0 = sys_close(rfd) in let _c1 = sys_close(wfd) in 98) :
   (pid == 0 ? ge_s02_replica_child(mem, rfd, wfd, exp_seq, exp_th, prim_th) :
    (let _cr = sys_close(rfd) in
     let wr = sys_write(wfd, txbuf, txlen) in let _cw = sys_close(wfd) in let ws = mem + 75716 in let _wp = sys_wait4(pid, ws, 0, 0) in let status = gsd_c_get_u32_le(ws, 0) in let ecode = (status >> 8) & 255 in
     (wr == txlen) ? ecode : 97)));

/// Loop server engine helper: s02 repl pipe selftest.
effect(mmap, proc, read, write, close, exit_group) fn ge_s02_repl_pipe_selftest(mem:int) -> int =
  let tx = mem + 77000 in let r0 = ge_wal_encode_rec(tx + 48, 1, 1, 1, 2001) in let r1 = ge_wal_encode_rec(tx + 88, 2, 1, 1, 2002) in let r2 = ge_wal_encode_rec(tx + 128, 3, 2, 2, 2003) in
  let h = ge_s02_hash(mem, tx + 48, 120) in let _m = ge_s02_write_magic(tx) in let _b = ge_put_u64_le(tx, 8, 20) in let _n = ge_put_u64_le(tx, 16, 23) in
  let _c = ge_put_u64_le(tx, 24, 3) in let _t = ge_put_u64_le(tx, 32, 987654321) in let _s = ge_put_u64_le(tx, 40, h) in let prim_th = ge_s02_apply_and_th(mem, tx, 3, 987654321) in
  // 1. Live two-process positive replication -> byte-identical TREE_HEAD (rc=0)
  let rc_ok = ge_s02_repl_one(mem, tx, 168, 20, 987654321, prim_th) in
  // 2. Fail-closed negative: base_tree_head mismatch -> rc=7
  let rc_th = ge_s02_repl_one(mem, tx, 168, 20, 111111111, prim_th) in
  // 3. Fail-closed negative: sequence gap -> rc=6
  let rc_gap = ge_s02_repl_one(mem, tx, 168, 21, 987654321, prim_th) in
  // 4. Fail-closed negative: truncated frame (100 B < 168 B) -> rc=6
  let rc_tr = ge_s02_repl_one(mem, tx, 100, 20, 987654321, prim_th) in
  // 5. Fail-closed negative: tampered payload byte -> rc=8
  let old_b = buf_byte(tx, 60) in let _fl = buf_set_byte(tx, 60, old_b ^ 1) in let rc_tam = ge_s02_repl_one(mem, tx, 168, 20, 987654321, prim_th) in let _rs = buf_set_byte(tx, 60, old_b) in
  (r0 == 40 && r1 == 40 && r2 == 40 &&
   rc_ok == 0 && rc_th == 7 && rc_gap == 6 && rc_tr == 6 && rc_tam == 8) ? 1 : 0;


// =========================================================================
// Live two-process TCP & cross-node WireGuard GSSNAP02-over-GWAL replication
// with partial-read/write loops, epoll_wait timeout, >MTU 1200 GWAL tail,
// auto catch-up, and optional <gsd_state_dir>/gsd.req standalone daemon mode.
// Uses disjoint arena mem + 78200..81919 and mem + 98304..131071.
// =========================================================================
/// Loop server engine helper: s02 tcp sa ip.
effect(mmap) fn ge_s02_tcp_sa_ip(sa:int, a:int, b:int, c:int, d:int, port:int) -> int =
  let w1 = gsd_c_pack8(sa, 0, 2, 2) in let w2 = ge_put_u16_be(sa, 2, port) in let w3 = buf_set_byte(sa, 4, a) in let w4 = buf_set_byte(sa, 5, b) in let w5 = buf_set_byte(sa, 6, c) in let w6 = buf_set_byte(sa, 7, d) in
  let w7 = ge_put_u64_le(sa, 8, 0) in
  (w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0;

/// Loop server engine helper: s02 tcp sa.
effect(mmap) fn ge_s02_tcp_sa(sa:int, port:int) -> int = ge_s02_tcp_sa_ip(sa, 127, 0, 0, 1, port);

/// Loop server engine helper: s02 write all step.
effect(mmap, write) fn ge_s02_write_all_step(done:int, i:int, ctx:int) -> int =
  done < 0 ? done :
  (let fd = ge_get_u64_le(ctx, 0) in
   let buf = ge_get_u64_le(ctx, 8) in let tot = ge_get_u64_le(ctx, 16) in
   done >= tot ? done :
   (let n = sys_write(fd, buf + done, tot - done) in
    n == (0 - 4) ? done : ((n <= 0 || n > tot - done) ? (0 - 1) : (done + n))));

/// Loop server engine helper: s02 write all.
effect(mmap, write) fn ge_s02_write_all(fd:int, buf:int, tot:int, ctx:int) -> int =
  let c0 = ge_put_u64_le(ctx, 0, fd) in let c1 = ge_put_u64_le(ctx, 8, buf) in let c2 = ge_put_u64_le(ctx, 16, tot) in
  iterate(ge_s02_write_all_step, 128, 0, ctx + ((c0 + c1 + c2) & 0));

/// Loop server engine helper: s02 read all step.
effect(mmap, net_tcp, read) fn ge_s02_read_all_step(got:int, i:int, ctx:int) -> int =
  let err = ge_get_u64_le(ctx, 40) in
  err != 0 ? got :
  (let maxl = ge_get_u64_le(ctx, 24) in
   got >= maxl ? got :
   (let ep = ge_get_u64_le(ctx, 0) in
    let ev = ge_get_u64_le(ctx, 8) in let fd = ge_get_u64_le(ctx, 16) in let buf = ge_get_u64_le(ctx, 32) in let tmo = ge_get_u64_le(ctx, 48) in let nr_ev = sys_epoll_wait(ep, ev, 1, tmo) in
    nr_ev == 0 ? (let _e = ge_put_u64_le(ctx, 40, 95) in got + (_e & 0)) :
    (nr_ev < 0 ? (let _e = ge_put_u64_le(ctx, 40, 94) in got + (_e & 0)) :
     (let n = sys_read(fd, buf + got, maxl - got) in
      n == 0 ? (let _e = ge_put_u64_le(ctx, 40, 1) in got + (_e & 0)) :
      (n < 0 ? (let _e = ge_put_u64_le(ctx, 40, 93) in got + (_e & 0)) : (n > maxl - got ? (let _e = ge_put_u64_le(ctx, 40, 93) in got + (_e & 0)) : (got + n)))))));

/// Loop server engine helper: s02 read all timed.
effect(mmap, net_tcp, read, close) fn ge_s02_read_all_timed(mem:int, fd:int, buf:int, maxl:int, tmo_ms:int, ctx:int) -> int =
  let ep = sys_epoll_create1(0) in
  ep < 0 ? (0 - 94) :
  (let ev = ctx + 64 in
   let _pe = ge_put_epoll_ev(ev, 1, fd) in let ec = sys_epoll_ctl(ep, 1, fd, ev) in
   ec != 0 ? (let _ce = sys_close(ep) in (0 - 94)) :
   (let c0 = ge_put_u64_le(ctx, 0, ep) in
    let c1 = ge_put_u64_le(ctx, 8, ev) in let c2 = ge_put_u64_le(ctx, 16, fd) in let c3 = ge_put_u64_le(ctx, 24, maxl) in let c4 = ge_put_u64_le(ctx, 32, buf) in
    let c5 = ge_put_u64_le(ctx, 40, 0) in let c6 = ge_put_u64_le(ctx, 48, tmo_ms) in
    let got = iterate(ge_s02_read_all_step, 256, 0, ctx + ((_pe + c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0)) in let err = ge_get_u64_le(ctx, 40) in let _ce = sys_close(ep) in
    err == 95 ? (0 - 95) : (err >= 93 ? (0 - err) : (got + (_ce & 0)))));

/// Loop server engine helper: s02 tcp replica child.
effect(mmap, net_tcp, proc, read, write, close, exit_group) fn ge_s02_tcp_replica_child(mem:int, port:int, exp_seq:int, exp_th:int, prim_th:int, tmo_ms:int) -> int =
  let cfd = sys_socket(2, 1, 0) in
  cfd < 0 ? sys_exit(91) :
  (let sa = mem + 78300 in
   let _sa = ge_s02_tcp_sa(sa, port) in let crc = sys_connect(cfd, sa, 16) in
   crc < 0 ? (let _c = sys_close(cfd) in sys_exit(92)) :
   (let rbuf = mem + 98304 in
    let nr = ge_s02_read_all_timed(mem, cfd, rbuf, 4096, tmo_ms, mem + 78600) in let _c = sys_close(cfd) in
    nr == (0 - 95) ? sys_exit(95) :
    (nr < 0 ? sys_exit(93) :
     (let rc = ge_s02_validate(mem, rbuf, nr, exp_seq, exp_th) in
      rc != 0 ? sys_exit(rc) :
      (let rcnt = ge_get_u64_le(rbuf, 24) in
       let r_th = ge_s02_apply_and_th(mem, rbuf, rcnt, exp_th) in
       sys_exit(r_th == prim_th ? 0 : 9))))));

/// Loop server engine helper: s02 repl tcp mode.
effect(mmap, net_tcp, proc, read, write, close, exit_group) fn ge_s02_repl_tcp_mode(mem:int, txbuf:int, txlen:int, exp_seq:int, exp_th:int, prim_th:int) -> int =
  let send_mode = ge_get_u64_le(mem, 124032) in let tmo_ms = ge_get_u64_le(mem, 124040) in
  let lfd = sys_socket(2, 1, 0) in
  lfd < 0 ? 99 :
  (let sa = mem + 78200 in
   let _sa = ge_s02_tcp_sa(sa, 0) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in let al = mem + 78240 in
   let _al = ge_put_u32_le(al, 0, 16) in let grc = lrc == 0 ? sys_getsockname(lfd, sa, al) : (0 - 1) in
   grc != 0 ? (let _c = sys_close(lfd) in 98) :
   (let port = ge_get_u16_be(sa, 2) in
    let pid = sys_fork() in
    pid < 0 ? (let _c = sys_close(lfd) in 97) :
    (pid == 0 ? (let _c = sys_close(lfd) in ge_s02_tcp_replica_child(mem, port, exp_seq, exp_th, prim_th, tmo_ms)) :
     (let afd = sys_accept(lfd, 0, 0) in
      let wctx = mem + 78500 in
      let wr = afd < 0 ? (0 - 1) :
        (send_mode == 2 ? (let ws = mem + 78260 in let _wp = sys_wait4(pid, ws, 0, 0) in 0) :
         (send_mode == 1 ?
          (let w0 = ge_s02_write_all(afd, txbuf, 37, wctx) in
           let w1 = w0 == 37 ? ge_s02_write_all(afd, txbuf + 37, 64, wctx) : (0 - 1) in let w2 = w1 == 64 ? ge_s02_write_all(afd, txbuf + 101, txlen - 101, wctx) : (0 - 1) in
           w2 >= 0 ? txlen : (0 - 1)) :
          ge_s02_write_all(afd, txbuf, txlen, wctx))) in
      let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in let ws = mem + 78260 in let _wp = send_mode == 2 ? 0 : sys_wait4(pid, ws, 0, 0) in let ecode = (gsd_c_get_u32_le(ws, 0) >> 8) & 255 in
      (send_mode == 2 || wr == txlen) ? ecode : 96))));

/// Loop server engine helper: s02 repl tcp one.
effect(mmap, net_tcp, proc, read, write, close, exit_group) fn ge_s02_repl_tcp_one(mem:int, txbuf:int, txlen:int, exp_seq:int, exp_th:int, prim_th:int) -> int =
  (let _s0 = ge_put_u64_le(mem, 124032, 0) + ge_put_u64_le(mem, 124040, 2000) in ge_s02_repl_tcp_mode(mem + (_s0 & 0), txbuf, txlen, exp_seq, exp_th, prim_th));

/// Loop server engine helper: s02 fill recs step.
effect(mmap) fn ge_s02_fill_recs_step(ok:int, i:int, ctx:int) -> int =
  let base = ge_get_u64_le(ctx, 0) in let salt = ge_get_u64_le(ctx, 8) in let rc = ge_wal_encode_rec(base + i * 40, (i * 7 + salt) & 63, i + 1, i + 1, salt * 100 + i + 1) in
  rc == 40 ? ok : 0;

/// Loop server engine helper: s02 build frame.
effect(mmap) fn ge_s02_build_frame(mem:int, tx:int, base_seq:int, rcnt:int, base_th:int, salt:int) -> int =
  let ctx = mem + 78900 in let c0 = ge_put_u64_le(ctx, 0, tx + 48) in let c1 = ge_put_u64_le(ctx, 8, salt) in let rok = iterate(ge_s02_fill_recs_step, rcnt, 1, ctx + ((c0 + c1) & 0)) in
  let plen = rcnt * 40 in let h = ge_s02_hash(mem, tx + 48, plen) in let _m = ge_s02_write_magic(tx) in let _b = ge_put_u64_le(tx, 8, base_seq) in
  let _n = ge_put_u64_le(tx, 16, base_seq + rcnt) in let _c = ge_put_u64_le(tx, 24, rcnt) in let _t = ge_put_u64_le(tx, 32, base_th) in let _s = ge_put_u64_le(tx, 40, h) in
  rok == 1 ? (48 + plen) : 0;

/// Loop server engine helper: s02 repl tcp selftest.
effect(mmap, net_tcp, proc, read, write, close, exit_group) fn ge_s02_repl_tcp_selftest(mem:int) -> int =
  let tx = mem + 79000 in let tlen = ge_s02_build_frame(mem, tx, 30, 3, 555666777, 30) in
  let prim_th = ge_s02_apply_and_th(mem, tx, 3, 555666777) in let rc_ok = ge_s02_repl_tcp_one(mem, tx, tlen, 30, 555666777, prim_th) in let rc_frag = (let _s0 = ge_put_u64_le(mem, 124032, 1) + ge_put_u64_le(mem, 124040, 2000) in ge_s02_repl_tcp_mode(mem + (_s0 & 0), tx, tlen, 30, 555666777, prim_th)) in
  let rc_tmo = (let _s0 = ge_put_u64_le(mem, 124032, 2) + ge_put_u64_le(mem, 124040, 120) in ge_s02_repl_tcp_mode(mem + (_s0 & 0), tx, tlen, 30, 555666777, prim_th)) in let rc_th = ge_s02_repl_tcp_one(mem, tx, tlen, 30, 123123123, prim_th) in
  let rc_gap = ge_s02_repl_tcp_one(mem, tx, tlen, 31, 555666777, prim_th) in let rc_tr = ge_s02_repl_tcp_one(mem, tx, 100, 30, 555666777, prim_th) in
  let old_b = buf_byte(tx, 60) in let _fl = buf_set_byte(tx, 60, old_b ^ 1) in let rc_tam = ge_s02_repl_tcp_one(mem, tx, tlen, 30, 555666777, prim_th) in let _rs = buf_set_byte(tx, 60, old_b) in
  let tx_big = mem + 106496 in let blen = ge_s02_build_frame(mem, tx_big, 33, 32, prim_th, 99) in
  let big_th = ge_s02_apply_and_th(mem, tx_big, 32, prim_th) in let rc_big = ge_s02_repl_tcp_one(mem, tx_big, blen, 33, prim_th, big_th) in
  (tlen == 168 && blen == 1328 &&
   rc_ok == 0 && rc_frag == 0 && rc_tmo == 95 && rc_big == 0 &&
   rc_th == 7 && rc_gap == 6 && rc_tr == 6 && rc_tam == 8) ? 1 : 0;

// =========================================================================
// Standalone cross-node WireGuard mode (reads canonical <gsd_state_dir>/gsd.req
// first, falling back to <tmpdir>/gs_s02_xnode.req for isolated CI tests; 48-byte binary config).
// Absent during CI gsd-loop-server-gate -> zero side effects.
// =========================================================================
/// Loop server engine helper: xnode write state req path.
effect(mmap) fn ge_xnode_write_state_req_path(buf:int) -> int =
  let b21_u0 = gsd_c_pack8(buf, 0, 7091318039309809199, 8) in let b21_u1 = gsd_c_pack8(buf, 8, 7238242479360927535, 8) in let b21 = gsd_c_pack8(buf, 16, 1902473774, 5) in
  (b21_u0 + b21_u1 + b21) & 0;

/// Loop server engine helper: xnode write req path.
effect(mmap) fn ge_xnode_write_req_path(buf:int) -> int =
  let b21_u0 = gsd_c_pack8(buf, 0, 6877954509372224559, 8) in let b21_u1 = gsd_c_pack8(buf, 8, 7237124589479932019, 8) in let b21 = gsd_c_pack8(buf, 16, 487033286245, 6) in
  (b21_u0 + b21_u1 + b21) & 0;

/// Loop server engine helper: xnode write wm path.
effect(mmap) fn ge_xnode_write_wm_path(buf:int) -> int =
  let b23_u0 = gsd_c_pack8(buf, 0, 6877954509372224559, 8) in let b23_u1 = gsd_c_pack8(buf, 8, 7813856895385612403, 8) in let b23 = gsd_c_pack8(buf, 16, 31078117844809567, 8) in
  (b23_u0 + b23_u1 + b23) & 0;

/// Loop server engine helper: hex nibble.
effect(mmap) fn ge_hex_nibble(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

/// Loop server engine helper: hex step.
effect(mmap) fn ge_hex_step(dummy:int, i:int, ctx:int) -> int =
  let buf = ge_get_u64_le(ctx, 0) in let val = ge_get_u64_le(ctx, 8) in let sh = (15 - i) * 4 in let _w = buf_set_byte(buf, i, ge_hex_nibble(val >> sh)) in
  dummy + (_w & 0);

/// Loop server engine helper: write u64 hex.
effect(mmap, write) fn ge_write_u64_hex(buf:int, val:int) -> int =
  let c0 = ge_put_u64_le(buf + 32, 0, buf) in let c1 = ge_put_u64_le(buf + 32, 8, val) in let _l = iterate(ge_hex_step, 16, 0, (buf + 32) + ((c0 + c1) & 0)) in let _w = sys_write(1, buf, 16) in
  (_l + _w) & 0;

/// Loop server engine helper: xnode emit ok.
effect(mmap, write) fn ge_xnode_emit_ok(mem:int, seq:int, th:int, nbytes:int) -> int =
  let msg = mem + 114688 in let num = mem + 114816 in let nl = buf_set_byte(msg + 64, 0, 10) in let _0 = ge_emit_label(msg, 1146048088, 1263492933, 8) in
  let _1 = ge_emit_label(msg, 1902474016, 61, 5) in let _2 = ge_write_u64_dec(num, seq) in let _3 = ge_emit_label(msg, 1030255648, 0, 4) in let _4 = ge_write_u64_hex(num, th) in
  let _5 = ge_emit_label(msg, 4022816, 0, 3) in let _6 = ge_write_u64_dec(num, nbytes) in let _e = sys_write(1, msg + 64, 1) in
  (nl + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _e) & 0;

// Persistent exact-length read with epoll_wait timeout (for framed stream)
/// Loop server engine helper: s02 read exact timed.
effect(mmap, net_tcp, read, close) fn ge_s02_read_exact_timed(fd:int, buf:int, want:int, tmo_ms:int, ctx:int) -> int =
  let ep = sys_epoll_create1(0) in
  ep < 0 ? (0 - 94) :
  (let ev = ctx + 64 in
   let _pe = ge_put_epoll_ev(ev, 1, fd) in let ec = sys_epoll_ctl(ep, 1, fd, ev) in
   ec != 0 ? (let _ce = sys_close(ep) in (0 - 94)) :
   (let c0 = ge_put_u64_le(ctx, 0, ep) in
    let c1 = ge_put_u64_le(ctx, 8, ev) in let c2 = ge_put_u64_le(ctx, 16, fd) in let c3 = ge_put_u64_le(ctx, 24, want) in let c4 = ge_put_u64_le(ctx, 32, buf) in
    let c5 = ge_put_u64_le(ctx, 40, 0) in let c6 = ge_put_u64_le(ctx, 48, tmo_ms) in
    let got = iterate(ge_s02_read_all_step, 256, 0, ctx + ((_pe + c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0)) in let err = ge_get_u64_le(ctx, 40) in let _ce = sys_close(ep) in
    err == 95 ? (0 - 95) : (got == want ? got : (0 - 6))));

// Disk watermark persistence (24 B: magic, seq, th)
/// Loop server engine helper: wm save.
effect(mmap, read, write, close, fs_rw) fn ge_wm_save(mem:int, seq:int, th:int) -> int =
  let p = mem + 115200 in let _p = ge_xnode_write_wm_path(p) in let fd = sys_openat(0 - 100, p, 655937, 420) in
  fd < 0 ? (0 - 1) :
  (let wb = mem + 115264 in
   let _0 = ge_put_u64_le(wb, 0, 5137024188) in let _1 = ge_put_u64_le(wb, 8, seq) in let _2 = ge_put_u64_le(wb, 16, th) in let wn = sys_write(fd, wb, 24) in let _fs = sys_fsync(fd) in let _cl = sys_close(fd) in
   wn == 24 ? (0 + ((_p + _0 + _1 + _2 + _fs + _cl) & 0)) : (0 - 1));

/// Loop server engine helper: wm load.
effect(mmap, read, close, fs_rw) fn ge_wm_load(mem:int, out:int) -> int =
  let p = mem + 115200 in let _p = ge_xnode_write_wm_path(p) in let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? (0 + (_p & 0)) :
  (let n = sys_read(fd, out, 24) in
   let _cl = sys_close(fd) in
   (n == 24 && ge_get_u64_le(out, 0) == 5137024188) ? (1 + (_cl & 0)) : 0);

// Long-lived multi-checkpoint streaming primary loop (4-byte len prefix + GSSNAP02 + 8B ACK)
// state ctx at mem + 115500: [0]=mem [8]=afd [16]=cur_seq [24]=cur_th [32]=target_seq [40]=rcnt [48]=tot_bytes [56]=err [64]=tmo_ms [72]=pause_after
/// Loop server engine helper: stream prim step.
effect(mmap, net_tcp, read, write, close) fn ge_stream_prim_step(done:int, i:int, sctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(sctx, 16) in
   let tgt_seq = ge_get_u64_le(sctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(sctx, 0) in
    let afd = ge_get_u64_le(sctx, 8) in let cur_th = ge_get_u64_le(sctx, 24) in let rcnt = ge_get_u64_le(sctx, 40) in let tot_b = ge_get_u64_le(sctx, 48) in let tmo_ms = ge_get_u64_le(sctx, 64) in let tx = mem + 106496 in
    let tlen = ge_s02_build_frame(mem, tx, cur_seq, rcnt, cur_th, cur_seq) in let next_th = ge_s02_apply_and_th(mem, tx, rcnt, cur_th) in let hdr = mem + 115600 in let _hl = ge_put_u32_le(hdr, 0, tlen) in
    let wctx = mem + 78500 in let wh = ge_s02_write_all(afd, hdr, 4, wctx) in let wb = wh == 4 ? ge_s02_write_all(afd, tx, tlen, wctx) : (0 - 1) in let ack = mem + 115616 in
    let ra = wb == tlen ? ge_s02_read_exact_timed(afd, ack, 8, tmo_ms, mem + 78600) : (0 - 1) in let ok_ack = (ra == 8 && gsd_c_get_u32_le(ack, 0) == 0 && gsd_c_get_u32_le(ack, 4) == (cur_seq + rcnt)) ? 1 : 0 in
    ok_ack == 0 ? (let _e = ge_put_u64_le(sctx, 56, 96) in 2 + (_e & 0)) :
    (let _s1 = ge_put_u64_le(sctx, 16, cur_seq + rcnt) in
     let _s2 = ge_put_u64_le(sctx, 24, next_th) in let _s3 = ge_put_u64_le(sctx, 48, tot_b + tlen) in
     0 + ((_hl + _s1 + _s2 + _s3) & 0))));

// Long-lived multi-checkpoint streaming replica loop
// sctx at mem + 115700: [0]=mem [8]=cfd [16]=cur_seq [24]=cur_th [32]=target_seq [40]=tot_bytes [48]=err [56]=tmo_ms [64]=persist_wm [72]=pause_ms
/// Loop server engine helper: stream rep step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_stream_rep_step(done:int, i:int, sctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(sctx, 16) in
   let tgt_seq = ge_get_u64_le(sctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(sctx, 0) in
    let cfd = ge_get_u64_le(sctx, 8) in let cur_th = ge_get_u64_le(sctx, 24) in let tot_b = ge_get_u64_le(sctx, 40) in let tmo_ms = ge_get_u64_le(sctx, 56) in
    let persist = ge_get_u64_le(sctx, 64) in let pause_ms = ge_get_u64_le(sctx, 72) in let hdr = mem + 115800 in let rh = ge_s02_read_exact_timed(cfd, hdr, 4, tmo_ms, mem + 78600) in
    rh != 4 ? (let _e = ge_put_u64_le(sctx, 48, rh == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
    (let flen = gsd_c_get_u32_le(hdr, 0) in
     (flen < 48 || flen > 4096) ? (let _e = ge_put_u64_le(sctx, 48, 6) in 2 + (_e & 0)) :
     (let rbuf = mem + 98304 in
      let rf = ge_s02_read_exact_timed(cfd, rbuf, flen, tmo_ms, mem + 78600) in
      rf != flen ? (let _e = ge_put_u64_le(sctx, 48, rf == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
      (let rc = ge_s02_validate(mem, rbuf, flen, cur_seq, cur_th) in
       rc != 0 ? (let _e = ge_put_u64_le(sctx, 48, rc) in 2 + (_e & 0)) :
       (let rcnt = ge_get_u64_le(rbuf, 24) in
        let next_seq = cur_seq + rcnt in let next_th = ge_s02_apply_and_th(mem, rbuf, rcnt, cur_th) in let _wm = persist == 1 ? ge_wm_save(mem, next_seq, next_th) : 0 in let ack = mem + 115816 in
        let _a0 = ge_put_u32_le(ack, 0, 0) in let _a1 = ge_put_u32_le(ack, 4, next_seq) in let wa = ge_s02_write_all(cfd, ack, 8, mem + 78500) in
        wa != 8 ? (let _e = ge_put_u64_le(sctx, 48, 96) in 2 + (_e & 0)) :
        (let _s1 = ge_put_u64_le(sctx, 16, next_seq) in
         let _s2 = ge_put_u64_le(sctx, 24, next_th) in let _s3 = ge_put_u64_le(sctx, 40, tot_b + flen) in
         let _sl = pause_ms > 0 ? (
           let epw = sys_epoll_create1(0) in let evw = mem + 115840 in let _tw = epw >= 0 ? sys_epoll_wait(epw, evw, 1, pause_ms) : 0 in let _cw = epw >= 0 ? sys_close(epw) : 0 in
           (_tw + _cw) & 0
         ) : 0 in
         0 + ((_wm + _a0 + _a1 + _s1 + _s2 + _s3 + _sl) & 0))))))));

/// Loop server engine helper: stream loopback selftest.
effect(mmap, net_tcp, proc, read, write, close, exit_group, fs_rw) fn ge_stream_loopback_selftest(mem:int) -> int =
  let lfd = sys_socket(2, 1, 0) in
  lfd < 0 ? 0 :
  (let sa = mem + 78200 in
   let _sa = ge_s02_tcp_sa(sa, 0) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in let al = mem + 78240 in
   let _al = ge_put_u32_le(al, 0, 16) in let grc = lrc == 0 ? sys_getsockname(lfd, sa, al) : (0 - 1) in
   grc != 0 ? (let _c = sys_close(lfd) in 0) :
   (let port = ge_get_u16_be(sa, 2) in
    let pid = sys_fork() in
    pid < 0 ? (let _c = sys_close(lfd) in 0) :
    (pid == 0 ?
     (let _cl = sys_close(lfd) in
      let cfd = sys_socket(2, 1, 0) in let csa = mem + 78300 in let _csa = ge_s02_tcp_sa(csa, port) in let crc = cfd >= 0 ? sys_connect(cfd, csa, 16) : (0 - 1) in
      crc != 0 ? sys_exit(92) :
      (let hbuf = mem + 115860 in
       let _h0 = ge_put_u64_le(hbuf, 0, 30) in let _h1 = ge_put_u64_le(hbuf, 8, 555666777) in let _wh = ge_s02_write_all(cfd, hbuf, 16, mem + 78500) in let rctx = mem + 115700 in
       let _r0 = ge_put_u64_le(rctx, 0, mem) in let _r1 = ge_put_u64_le(rctx, 8, cfd) in let _r2 = ge_put_u64_le(rctx, 16, 30) in let _r3 = ge_put_u64_le(rctx, 24, 555666777) in
       let _r4 = ge_put_u64_le(rctx, 32, 39) in let _r5 = ge_put_u64_le(rctx, 40, 0) in let _r6 = ge_put_u64_le(rctx, 48, 0) in let _r7 = ge_put_u64_le(rctx, 56, 2000) in
       let _r8 = ge_put_u64_le(rctx, 64, 0) in let _r9 = ge_put_u64_le(rctx, 72, 0) in let st = iterate(ge_stream_rep_step, 8, 0, rctx + ((_h0 + _h1 + _wh + _r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _r8 + _r9) & 0)) in
       let _cc = sys_close(cfd) in let rerr = ge_get_u64_le(rctx, 48) in let rseq = ge_get_u64_le(rctx, 16) in let rtot = ge_get_u64_le(rctx, 40) in
       sys_exit((st == 1 && rerr == 0 && rseq == 39 && rtot == 504) ? 0 : 9))) :
     (let afd = sys_accept(lfd, 0, 0) in
      let hbuf = mem + 115640 in let rh = afd >= 0 ? ge_s02_read_exact_timed(afd, hbuf, 16, 2000, mem + 78600) : (0 - 1) in let sseq = rh == 16 ? ge_get_u64_le(hbuf, 0) : 0 in let sth = rh == 16 ? ge_get_u64_le(hbuf, 8) : 0 in
      let pctx = mem + 115500 in let _p0 = ge_put_u64_le(pctx, 0, mem) in let _p1 = ge_put_u64_le(pctx, 8, afd) in let _p2 = ge_put_u64_le(pctx, 16, sseq) in
      let _p3 = ge_put_u64_le(pctx, 24, sth) in let _p4 = ge_put_u64_le(pctx, 32, 39) in let _p5 = ge_put_u64_le(pctx, 40, 3) in let _p6 = ge_put_u64_le(pctx, 48, 0) in
      let _p7 = ge_put_u64_le(pctx, 56, 0) in let _p8 = ge_put_u64_le(pctx, 64, 2000) in let st = rh == 16 ? iterate(ge_stream_prim_step, 8, 0, pctx + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8) & 0)) : 2 in
      let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in let ws = mem + 78260 in let _wp = sys_wait4(pid, ws, 0, 0) in let ecode = (gsd_c_get_u32_le(ws, 0) >> 8) & 255 in
      (st == 1 && ecode == 0 && ge_get_u64_le(pctx, 48) == 504) ? 1 : 0))));

/// Loop server engine helper: xnode primary.
effect(mmap, net_tcp, read, write, close, exit_group) fn ge_xnode_primary(mem:int, req:int) -> int =
  let fault = buf_byte(req, 1) in let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
  let base_seq = ge_get_u64_le(req, 8) in let rcnt = ge_get_u64_le(req, 16) in let base_th = ge_get_u64_le(req, 24) in let tmo_ms = ge_get_u64_le(req, 40) in
  let tx = mem + 106496 in let tlen = ge_s02_build_frame(mem, tx, base_seq, rcnt, base_th, base_seq) in
  let prim_th = ge_s02_apply_and_th(mem, tx, rcnt, base_th) in let _tam = fault == 1 ? buf_set_byte(tx, 60, buf_byte(tx, 60) ^ 1) : 0 in let send_len = fault == 2 ? 100 : tlen in let lfd = sys_socket(2, 1, 0) in
  lfd < 0 ? sys_exit(99) :
  (let sa = mem + 78200 in
   let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in
   lrc != 0 ? (let _cl = sys_close(lfd) in sys_exit(98)) :
   (let ep = sys_epoll_create1(0) in
    let ev = mem + 78664 in let _pe = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let nev = sys_epoll_wait(ep, ev, 1, tmo_ms) in let _ce = sys_close(ep) in
    nev <= 0 ? (let _cl = sys_close(lfd) in sys_exit(95)) :
    (let afd = sys_accept(lfd, 0, 0) in
     let wctx = mem + 78500 in
     let wr = afd < 0 ? (0 - 1) :
       (fault == 3 ?
        (let ep2 = sys_epoll_create1(0) in
         let ev2 = mem + 78680 in let _pe2 = ge_put_epoll_ev(ev2, 1, afd) in let _ec2 = sys_epoll_ctl(ep2, 1, afd, ev2) in let _w2 = sys_epoll_wait(ep2, ev2, 1, 1500) in let _ce2 = sys_close(ep2) in
         0 + ((_pe2 + _ec2 + _w2 + _ce2) & 0)) :
        (fault == 4 ?
         (let w0 = ge_s02_write_all(afd, tx, 37, wctx) in
          let w1 = w0 == 37 ? ge_s02_write_all(afd, tx + 37, 64, wctx) : (0 - 1) in let w2 = w1 == 64 ? ge_s02_write_all(afd, tx + 101, send_len - 101, wctx) : (0 - 1) in
          w2 >= 0 ? send_len : (0 - 1)) :
         ge_s02_write_all(afd, tx, send_len, wctx))) in
     let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, base_seq + rcnt, prim_th, send_len) in
     sys_exit((fault == 3 || wr == send_len) ? (0 + ((_tam + _em) & 0)) : 96))));

/// Loop server engine helper: xnode replica.
effect(mmap, net_tcp, read, write, close, exit_group) fn ge_xnode_replica(mem:int, req:int) -> int =
  let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in let exp_seq = ge_get_u64_le(req, 8) in
  let exp_th = ge_get_u64_le(req, 24) in let prim_th = ge_get_u64_le(req, 32) in let tmo_ms = ge_get_u64_le(req, 40) in let cfd = sys_socket(2, 1, 0) in
  cfd < 0 ? sys_exit(91) :
  (let sa = mem + 78300 in
   let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let crc = sys_connect(cfd, sa, 16) in
   crc < 0 ? (let _c = sys_close(cfd) in sys_exit(92)) :
   (let rbuf = mem + 98304 in
    let nr = ge_s02_read_all_timed(mem, cfd, rbuf, 4096, tmo_ms, mem + 78600) in let _c = sys_close(cfd) in
    nr == (0 - 95) ? sys_exit(95) :
    (nr < 0 ? sys_exit(93) :
     (let rc = ge_s02_validate(mem, rbuf, nr, exp_seq, exp_th) in
      rc != 0 ? sys_exit(rc) :
      (let rcnt = ge_get_u64_le(rbuf, 24) in
       let r_th = ge_s02_apply_and_th(mem, rbuf, rcnt, exp_th) in
       (prim_th != 0 && r_th != prim_th) ? sys_exit(9) :
       (let _em = ge_xnode_emit_ok(mem, exp_seq + rcnt, r_th, nr) in
        sys_exit(0 + (_em & 0))))))));

/// Loop server engine helper: xnode primary stream.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_primary_stream(mem:int, req:int) -> int =
  let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in let target_seq = ge_get_u64_le(req, 8) in
  let rcnt = ge_get_u64_le(req, 16) in let tmo_ms = ge_get_u64_le(req, 40) in let lfd = sys_socket(2, 1, 0) in
  lfd < 0 ? sys_exit(99) :
  (let sa = mem + 78200 in
   let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in
   lrc != 0 ? (let _cl = sys_close(lfd) in sys_exit(98)) :
   (let ep = sys_epoll_create1(0) in
    let ev = mem + 78664 in let _pe = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let nev = sys_epoll_wait(ep, ev, 1, tmo_ms) in let _ce = sys_close(ep) in
    nev <= 0 ? (let _cl = sys_close(lfd) in sys_exit(95)) :
    (let afd = sys_accept(lfd, 0, 0) in
     let hbuf = mem + 115640 in let rh = afd >= 0 ? ge_s02_read_exact_timed(afd, hbuf, 16, tmo_ms, mem + 78600) : (0 - 1) in
     let sseq = rh == 16 ? ge_get_u64_le(hbuf, 0) : 0 in let sth = rh == 16 ? ge_get_u64_le(hbuf, 8) : 0 in let pctx = mem + 115500 in let _p0 = ge_put_u64_le(pctx, 0, mem) in
     let _p1 = ge_put_u64_le(pctx, 8, afd) in let _p2 = ge_put_u64_le(pctx, 16, sseq) in let _p3 = ge_put_u64_le(pctx, 24, sth) in let _p4 = ge_put_u64_le(pctx, 32, target_seq) in
     let _p5 = ge_put_u64_le(pctx, 40, rcnt) in let _p6 = ge_put_u64_le(pctx, 48, 0) in let _p7 = ge_put_u64_le(pctx, 56, 0) in let _p8 = ge_put_u64_le(pctx, 64, tmo_ms) in
     let st = rh == 16 ? iterate(ge_stream_prim_step, 32, 0, pctx + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8) & 0)) : 2 in let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in
     let fseq = ge_get_u64_le(pctx, 16) in let fth = ge_get_u64_le(pctx, 24) in let fbytes = ge_get_u64_le(pctx, 48) in let _em = ge_xnode_emit_ok(mem, fseq, fth, fbytes) in
     sys_exit(st == 1 ? (0 + (_em & 0)) : 96))));

/// Loop server engine helper: connect retry step.
effect(mmap, net_tcp, read, write, close) fn ge_connect_retry_step(cfd:int, i:int, ctx:int) -> int =
  cfd >= 0 ? cfd :
  (let sa = ge_get_u64_le(ctx, 0) in
   let s = sys_socket(2, 1, 0) in
   s < 0 ? (0 - 1) :
   (let crc = sys_connect(s, sa, 16) in
    crc == 0 ? s :
    (let _cs = sys_close(s) in
     let ep = sys_epoll_create1(0) in let ev = ctx + 16 in let _tw = ep >= 0 ? sys_epoll_wait(ep, ev, 1, 100 + i * 50) : 0 in let _ce = ep >= 0 ? sys_close(ep) : 0 in
     (0 - 1) + ((_cs + _tw + _ce) & 0))));

/// Loop server engine helper: xnode replica stream.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_replica_stream(mem:int, req:int) -> int =
  let pause_ms = buf_byte(req, 1) * 50 in let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
  let req_seq = ge_get_u64_le(req, 8) in let target_seq = ge_get_u64_le(req, 16) in let req_th = ge_get_u64_le(req, 24) in let prim_th = ge_get_u64_le(req, 32) in
  let tmo_ms = ge_get_u64_le(req, 40) in let wmbuf = mem + 115900 in let has_wm = ge_wm_load(mem, wmbuf) in let sseq = has_wm == 1 ? ge_get_u64_le(wmbuf, 8) : req_seq in
  let sth = has_wm == 1 ? ge_get_u64_le(wmbuf, 16) : req_th in let sa = mem + 78300 in let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let cctx = mem + 115936 in
  let _c0 = ge_put_u64_le(cctx, 0, sa) in let cfd = iterate(ge_connect_retry_step, 8, (0 - 1), cctx + ((_sa + _c0) & 0)) in
  cfd < 0 ? sys_exit(92) :
  (let hbuf = mem + 115860 in
   let _h0 = ge_put_u64_le(hbuf, 0, sseq) in let _h1 = ge_put_u64_le(hbuf, 8, sth) in let _wh = ge_s02_write_all(cfd, hbuf, 16, mem + 78500) in let rctx = mem + 115700 in
   let _r0 = ge_put_u64_le(rctx, 0, mem) in let _r1 = ge_put_u64_le(rctx, 8, cfd) in let _r2 = ge_put_u64_le(rctx, 16, sseq) in let _r3 = ge_put_u64_le(rctx, 24, sth) in
   let _r4 = ge_put_u64_le(rctx, 32, target_seq) in let _r5 = ge_put_u64_le(rctx, 40, 0) in let _r6 = ge_put_u64_le(rctx, 48, 0) in let _r7 = ge_put_u64_le(rctx, 56, tmo_ms) in
   let _r8 = ge_put_u64_le(rctx, 64, 1) in let _r9 = ge_put_u64_le(rctx, 72, pause_ms) in
   let st = iterate(ge_stream_rep_step, 32, 0, rctx + ((_h0 + _h1 + _wh + _r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _r8 + _r9) & 0)) in let _cc = sys_close(cfd) in let rerr = ge_get_u64_le(rctx, 48) in
   let fseq = ge_get_u64_le(rctx, 16) in let fth = ge_get_u64_le(rctx, 24) in let ftot = ge_get_u64_le(rctx, 40) in
   (st != 1 || rerr != 0) ? sys_exit(rerr != 0 ? rerr : 9) :
   ((prim_th != 0 && fth != prim_th) ? sys_exit(9) :
    (let _em = ge_xnode_emit_ok(mem, fseq, fth, ftot) in
     sys_exit(0 + (_em & 0)))));


// ============================================================
// Standalone Auth WireGuard Streaming + Key File + Term Fencing (qwg=1)
// ============================================================

/// Loop server engine helper: xnode write key path.
fn ge_xnode_write_key_path(buf:int) -> int =
  // "<tmpdir>/gs_s02_auth.key\0" (21 bytes)
  let _0 = ge_put_u64_le(buf, 0, 6877954509372224559) in let _1 = ge_put_u64_le(buf, 8, 7526769938312343667) in let _6 = gsd_c_pack8(buf, 16, 2036689710, 5) in
  20 + ((_0 + _1 + _6) & 0);

// Load 8-byte secret key from <tmpdir>/gs_s02_auth.key into out_buf
// Returns 1 on success, 0 on missing/short file
/// Loop server engine helper: auth load key.
effect(mmap, net_tcp, fs_rw, read, close) fn ge_auth_load_key(mem:int, out_buf:int) -> int =
  let pbuf = mem + 117100 in let _p = ge_xnode_write_key_path(pbuf) in let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (0 + (_p & 0)) :
  (let n = sys_read(fd, out_buf, 8) in
   let _c = sys_close(fd) in
   n == 8 ? (1 + (_c & 0)) : 0);

// Parameterized key loader: uses req+48 if non-empty, else default <tmpdir>/gs_s02_auth.key
/// Loop server engine helper: auth load key req.
effect(mmap, net_tcp, fs_rw, read, close) fn ge_auth_load_key_req(mem:int, req:int, out_buf:int) -> int =
  buf_byte(req, 48) == 0 ? ge_auth_load_key(mem, out_buf) :
  (let fd = sys_openat(0 - 100, req + 48, 655360, 0) in
   fd < 0 ? 0 :
   (let n = sys_read(fd, out_buf, 8) in
    let _c = sys_close(fd) in
    n == 8 ? (1 + (_c & 0)) : 0));

// Standalone authenticated streaming replica step WITH disk fsync watermark + pause_ms
// rctx at mem + 117200: [0]=mem [8]=cfd [16]=cur_seq [24]=cur_th [32]=target_seq [40]=tot_b [48]=err [56]=tmo_ms [64]=key [72]=chal [80]=persist_wm [88]=pause_ms
/// Loop server engine helper: astream rep step wm.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_astream_rep_step_wm(done:int, i:int, rctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(rctx, 16) in
   let tgt_seq = ge_get_u64_le(rctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(rctx, 0) in
    let cfd = ge_get_u64_le(rctx, 8) in let cur_th = ge_get_u64_le(rctx, 24) in let tot_b = ge_get_u64_le(rctx, 40) in let tmo_ms = ge_get_u64_le(rctx, 56) in
    let key = ge_get_u64_le(rctx, 64) in let chal = ge_get_u64_le(rctx, 72) in let persist = ge_get_u64_le(rctx, 80) in let pause_ms = ge_get_u64_le(rctx, 88) in
    let hdr = mem + 117320 in let rh = ge_s02_read_exact_timed(cfd, hdr, 12, tmo_ms, mem + 78600) in
    rh != 12 ? (let _e = ge_put_u64_le(rctx, 48, rh == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
    (let flen = gsd_c_get_u32_le(hdr, 0) in
     let wire_mac = ge_get_u64_le(hdr, 4) in
     (flen < 48 || flen > 4096) ? (let _e = ge_put_u64_le(rctx, 48, 6) in 2 + (_e & 0)) :
     (let rbuf = mem + 98304 in
      let rf = ge_s02_read_exact_timed(cfd, rbuf, flen, tmo_ms, mem + 78600) in
      rf != flen ? (let _e = ge_put_u64_le(rctx, 48, rf == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
      (let exp_mac = ge_s02_frame_mac(mem + 117360, key, chal, cur_seq, rbuf, flen) in
       wire_mac != exp_mac ? (let _e = ge_put_u64_le(rctx, 48, 97) in 2 + (_e & 0)) :
       (let rc = ge_s02_validate(mem, rbuf, flen, cur_seq, cur_th) in
        rc != 0 ? (let _e = ge_put_u64_le(rctx, 48, rc) in 2 + (_e & 0)) :
        (let rcnt = ge_get_u64_le(rbuf, 24) in
         let next_seq = cur_seq + rcnt in let next_th = ge_s02_apply_and_th(mem, rbuf, rcnt, cur_th) in let _wm = persist == 1 ? ge_wm_save(mem, next_seq, next_th) : 0 in let ack = mem + 117340 in
         let _a0 = ge_put_u32_le(ack, 0, 0) in let _a1 = ge_put_u32_le(ack, 4, next_seq) in let wa = ge_s02_write_all(cfd, ack, 8, mem + 78500) in
         wa != 8 ? (let _e = ge_put_u64_le(rctx, 48, 96) in 2 + (_e & 0)) :
         (let _s1 = ge_put_u64_le(rctx, 16, next_seq) in
          let _s2 = ge_put_u64_le(rctx, 24, next_th) in let _s3 = ge_put_u64_le(rctx, 40, tot_b + flen) in
          let _pz = (pause_ms > 0 && next_seq < tgt_seq) ?
            (let ep = sys_epoll_create1(0) in
             let ev = mem + 78700 in let _w = ep >= 0 ? sys_epoll_wait(ep, ev, 1, pause_ms) : 0 in let _ce = ep >= 0 ? sys_close(ep) : 0 in
             (_w + _ce) & 0) : 0 in
          0 + ((_wm + _a0 + _a1 + _s1 + _s2 + _s3 + _pz) & 0)))))))));

// mode == 5: standalone AUTH-PRIMARY-STREAM with key file + term fencing
/// Loop server engine helper: xnode auth primary stream.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_auth_primary_stream(mem:int, req:int) -> int =
  let kbuf = mem + 117420 in let has_k = ge_auth_load_key(mem, kbuf) in
  has_k != 1 ? sys_exit(94) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let fault = buf_byte(req, 1) in let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let target_seq = ge_get_u64_le(req, 8) in let rcnt = ge_get_u64_le(req, 16) in let term = ge_get_u64_le(req, 24) in let chal_raw = ge_get_u64_le(req, 32) in
   let chal = chal_raw == 0 ? ge_s02_mix64(target_seq ^ (term * 31337) ^ 7771) : chal_raw in let tmo_ms = ge_get_u64_le(req, 40) in let lfd = sys_socket(2, 1, 0) in
   lfd < 0 ? sys_exit(99) :
   (let sa = mem + 78200 in
    let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in
    lrc != 0 ? (let _cl = sys_close(lfd) in sys_exit(98)) :
    (let ep = sys_epoll_create1(0) in
     let ev = mem + 78664 in let _pe = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let nev = sys_epoll_wait(ep, ev, 1, tmo_ms) in let _ce = sys_close(ep) in
     nev <= 0 ? (let _cl = sys_close(lfd) in sys_exit(95)) :
     (let afd = sys_accept(lfd, 0, 0) in
      let cbuf = mem + 117440 in let _c0 = ge_put_u64_le(cbuf, 0, chal) in let _c1 = ge_put_u64_le(cbuf, 8, term) in let wc = afd >= 0 ? ge_s02_write_all(afd, cbuf, 16, mem + 78500) : (0 - 1) in
      let hbuf = mem + 117472 in let rh = wc == 16 ? ge_s02_read_exact_timed(afd, hbuf, 32, tmo_ms, mem + 78600) : (0 - 1) in
      rh != 32 ? (let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(94 + ((_ca + _cl + _em) & 0))) :
      (let sseq = ge_get_u64_le(hbuf, 0) in
       let sth = ge_get_u64_le(hbuf, 8) in let rtag = ge_get_u64_le(hbuf, 16) in let rep_term = ge_get_u64_le(hbuf, 24) in
       rep_term > term ? (let _ca = sys_close(afd) in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(93 + ((_ca + _cl + _em) & 0))) :
       (let etag = ge_s02_auth_tag(key, chal, sseq ^ sth ^ rep_term) in
        rtag != etag ? (let _ca = sys_close(afd) in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(94 + ((_ca + _cl + _em) & 0))) :
        (let pctx = mem + 116100 in
         let _p0 = ge_put_u64_le(pctx, 0, mem) in let _p1 = ge_put_u64_le(pctx, 8, afd) in let _p2 = ge_put_u64_le(pctx, 16, sseq) in let _p3 = ge_put_u64_le(pctx, 24, sth) in
         let _p4 = ge_put_u64_le(pctx, 32, target_seq) in let _p5 = ge_put_u64_le(pctx, 40, rcnt) in let _p6 = ge_put_u64_le(pctx, 48, 0) in let _p7 = ge_put_u64_le(pctx, 56, 0) in
         let _p8 = ge_put_u64_le(pctx, 64, tmo_ms) in let _p9 = ge_put_u64_le(pctx, 72, key) in let _pa = ge_put_u64_le(pctx, 80, chal) in let _pb = ge_put_u64_le(pctx, 88, fault == 1 ? 1 : 0) in
         let st = iterate(ge_astream_prim_step, 32, 0, pctx + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _pa + _pb) & 0)) in let _ca = sys_close(afd) in let _cl = sys_close(lfd) in
         let fseq = ge_get_u64_le(pctx, 16) in let fth = ge_get_u64_le(pctx, 24) in let ftot = ge_get_u64_le(pctx, 48) in let perr = ge_get_u64_le(pctx, 56) in let _em = ge_xnode_emit_ok(mem, fseq, fth, ftot) in
         sys_exit((st == 1 && perr == 0) ? (0 + ((_ca + _cl + _em) & 0)) : (perr != 0 ? perr : 96)))))))));

// mode == 6: standalone AUTH-REPLICA-STREAM with key file, fsync watermark & term fencing
/// Loop server engine helper: xnode auth replica stream.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_auth_replica_stream(mem:int, req:int) -> int =
  let kbuf = mem + 117520 in let has_k = ge_auth_load_key(mem, kbuf) in
  has_k != 1 ? sys_exit(94) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let pause_ms = buf_byte(req, 1) * 50 in let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let req_seq = ge_get_u64_le(req, 8) in let target_seq = ge_get_u64_le(req, 16) in let req_th = ge_get_u64_le(req, 24) in let req_term = ge_get_u64_le(req, 32) in
   let tmo_ms = ge_get_u64_le(req, 40) in let wmbuf = mem + 117540 in let has_wm = ge_wm_load(mem, wmbuf) in let sseq = has_wm == 1 ? ge_get_u64_le(wmbuf, 8) : req_seq in
   let sth = has_wm == 1 ? ge_get_u64_le(wmbuf, 16) : req_th in let sa = mem + 78300 in let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let cctx = mem + 117580 in
   let _c0 = ge_put_u64_le(cctx, 0, sa) in let cfd = iterate(ge_connect_retry_step, 8, (0 - 1), cctx + ((_sa + _c0) & 0)) in
   cfd < 0 ? sys_exit(92) :
   (let cbuf = mem + 117600 in
    let rc = ge_s02_read_exact_timed(cfd, cbuf, 16, tmo_ms, mem + 78600) in
    rc != 16 ? (let _cc = sys_close(cfd) in sys_exit(94)) :
    (let chal = ge_get_u64_le(cbuf, 0) in
     let pterm = ge_get_u64_le(cbuf, 8) in
     pterm < req_term ? (let _cc = sys_close(cfd) in let _em = ge_xnode_emit_ok(mem, sseq, sth, 0) in sys_exit(93 + ((_cc + _em) & 0))) :
     (let tag = ge_s02_auth_tag(key, chal, sseq ^ sth ^ req_term) in
      let hbuf = mem + 117632 in let _h0 = ge_put_u64_le(hbuf, 0, sseq) in let _h1 = ge_put_u64_le(hbuf, 8, sth) in let _h2 = ge_put_u64_le(hbuf, 16, tag) in
      let _h3 = ge_put_u64_le(hbuf, 24, req_term) in let wh = ge_s02_write_all(cfd, hbuf, 32, mem + 78500) in let rctx = mem + 117200 in let _r0 = ge_put_u64_le(rctx, 0, mem) in
      let _r1 = ge_put_u64_le(rctx, 8, cfd) in let _r2 = ge_put_u64_le(rctx, 16, sseq) in let _r3 = ge_put_u64_le(rctx, 24, sth) in let _r4 = ge_put_u64_le(rctx, 32, target_seq) in
      let _r5 = ge_put_u64_le(rctx, 40, 0) in let _r6 = ge_put_u64_le(rctx, 48, 0) in let _r7 = ge_put_u64_le(rctx, 56, tmo_ms) in let _r8 = ge_put_u64_le(rctx, 64, key) in
      let _r9 = ge_put_u64_le(rctx, 72, chal) in let _ra = ge_put_u64_le(rctx, 80, 1) in let _rb = ge_put_u64_le(rctx, 88, pause_ms) in
      let st = wh == 32 ? iterate(ge_astream_rep_step_wm, 32, 0, rctx + ((_h0 + _h1 + _h2 + _h3 + _r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _r8 + _r9 + _ra + _rb) & 0)) : 2 in
      let _cc = sys_close(cfd) in let rerr = ge_get_u64_le(rctx, 48) in let fseq = ge_get_u64_le(rctx, 16) in let fth = ge_get_u64_le(rctx, 24) in
      let ftot = ge_get_u64_le(rctx, 40) in let _em = ge_xnode_emit_ok(mem, fseq, fth, ftot) in
      sys_exit((st == 1 && rerr == 0) ? (0 + ((_cc + _em) & 0)) : (rerr != 0 ? rerr : 94))))));

// Local selftest for term fencing helper invariants (emits qwg=1)
/// Loop server engine helper: term fence selftest.
fn ge_term_fence_selftest(mem:int) -> int =
  let k = 777123456789 in let c = 999111 in let t1 = ge_s02_auth_tag(k, c, 30 ^ 0 ^ 1) in let t2 = ge_s02_auth_tag(k, c, 30 ^ 0 ^ 2) in let _p = ge_xnode_write_key_path(mem + 117100) in
  (t1 != t2 && _p == 20) ? 1 : 0;

// Quorum health & epoch key-rotation invariant verifier (emits qkr=1)
/// Loop server engine helper: qkr accept.
fn ge_qkr_accept(cur_term:int, cur_kep:int, req_term:int, req_kep:int, grace:int, healthy:int) -> int =
  (healthy < 2) ? 92 :
  (req_term < cur_term) ? 94 :
  (req_kep < cur_kep && grace == 0) ? 93 :
  (req_kep < cur_kep - 1) ? 93 : 1;

/// Loop server engine helper: quorum kep health selftest.
fn ge_quorum_kep_health_selftest(mem:int) -> int =
  let k1 = ge_s02_mix64(110011) in let k2 = ge_s02_mix64(220022) in let k3 = ge_s02_mix64(330033) in let q3 = ge_qkr_accept(1, 1, 1, 1, 0, 3) in
  let q2 = ge_qkr_accept(1, 1, 1, 1, 0, 2) in let q1 = ge_qkr_accept(1, 1, 1, 1, 0, 1) in let g1 = ge_qkr_accept(2, 2, 2, 1, 1, 2) in let r1 = ge_qkr_accept(2, 2, 2, 1, 0, 2) in
  let r2 = ge_qkr_accept(3, 3, 3, 1, 1, 3) in let f1 = ge_qkr_accept(2, 2, 1, 2, 1, 3) in let e1 = ge_qkr_accept(2, 2, 3, 2, 0, 2) in let m1 = ge_s02_auth_tag(k1, 42, 1 ^ 100) in
  let m2 = ge_s02_auth_tag(k2, 42, 2 ^ 100) in let m3 = ge_s02_auth_tag(k3, 42, 3 ^ 100) in let _m = mem & 0 in
  (q3 == 1 && q2 == 1 && q1 == 92 && g1 == 1 && r1 == 93 && r2 == 93 && f1 == 94 && e1 == 1 && m1 != m2 && m2 != m3 && m1 != m3 && _m == 0) ? 1 : 0;

// Autonomous heartbeat quorum & deterministic leader re-election verifier (emits qhb=1)
/// Loop server engine helper: hb count.
fn ge_hb_count(mask:int) -> int = (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);

/// Loop server engine helper: hb elect.
fn ge_hb_elect(cur_leader:int, cur_term:int, alive_mask:int) -> int =
  let cnt = ge_hb_count(alive_mask) in
  cnt < 2 ? 0 :
  ((alive_mask & (1 << cur_leader)) != 0 ? ((cur_term << 4) | cur_leader) :
  (((alive_mask & 1) != 0 ? ((cur_term + 1) << 4) :
   ((alive_mask & 2) != 0 ? (((cur_term + 1) << 4) | 1) :
    (((cur_term + 1) << 4) | 2)))));

/// Loop server engine helper: quorum heartbeat elect selftest.
fn ge_quorum_heartbeat_elect_selftest(mem:int) -> int =
  // 3/3 alive keeps leader 0 at term 1
  let e0 = ge_hb_elect(0, 1, 7) in
  // node 2 drops (mask 3): leader 0 stays at term 1
  let e1 = ge_hb_elect(0, 1, 3) in
  // leader 0 drops (mask 6): re-elects node 1 at term 2
  let e2 = ge_hb_elect(0, 1, 6) in
  // leader 1 drops (mask 4): no quorum -> 0 (fail-closed)
  let e3 = ge_hb_elect(1, 2, 4) in
  // leader 1 drops, nodes 0 and 2 alive (mask 5): re-elects node 0 at term 3
  let e4 = ge_hb_elect(1, 2, 5) in
  // stale returning leader with term 1 fenced against term 3
  let f1 = ge_qkr_accept(e4 >> 4, 2, 1, 2, 0, ge_hb_count(7)) in let _m = mem & 0 in
  (e0 == 16 && e1 == 16 && e2 == 33 && e3 == 0 && e4 == 48 && f1 == 94 && _m == 0) ? 1 : 0;


// Autonomous mesh TCP heartbeat & deterministic leader re-election (mode 7=server, 8=client)
/// Loop server engine helper: mesh hb srv step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_hb_srv_step(done:int, i:int, hctx:int) -> int =
  done != 0 ? done :
  (let done_b = ge_get_u64_le(hctx, 72) in
   let max_b = ge_get_u64_le(hctx, 80) in
   done_b >= max_b ? 1 :
   (let mem = ge_get_u64_le(hctx, 0) in
    let lfd = ge_get_u64_le(hctx, 8) in let ep = ge_get_u64_le(hctx, 16) in let tmo_ms = ge_get_u64_le(hctx, 64) in let ev = mem + 118200 in let n = sys_epoll_wait(ep, ev, 1, tmo_ms) in
    n <= 0 ? (let _e = ge_put_u64_le(hctx, 96, 95) in 2 + (_e & 0)) :
    (let afd = sys_accept(lfd, 0, 0) in
     afd < 0 ? 0 :
     (let key = ge_get_u64_le(hctx, 24) in
      let node_id = ge_get_u64_le(hctx, 32) in let cur_term = ge_get_u64_le(hctx, 40) in let cur_kep = ge_get_u64_le(hctx, 48) in let alive_mask = ge_get_u64_le(hctx, 56) in
      let req_f = mem + 118300 in let ack_f = mem + 118340 in let rr = ge_s02_read_exact_timed(afd, req_f, 32, tmo_ms, mem + 78600) in
      rr != 32 ? (let _ca = sys_close(afd) in let _e = ge_put_u64_le(hctx, 96, 95) in 2 + ((_ca + _e) & 0)) :
      (let magic = ge_get_u64_le(req_f, 0) in
       let r_meta = ge_get_u64_le(req_f, 8) in let r_term = ge_get_u64_le(req_f, 16) in let r_tag = ge_get_u64_le(req_f, 24) in let r_kep = (r_meta >> 16) & 65535 in
       let r_alive = (r_meta >> 8) & 15 in let exp_tag = ge_s02_auth_tag(key, r_term ^ r_kep, r_meta) in
       (magic != 1212697415 || r_tag != exp_tag) ?
         (let _ca = sys_close(afd) in let _e = ge_put_u64_le(hctx, 96, 97) in 2 + ((_ca + _e) & 0)) :
       (let eff_alive = r_alive & alive_mask in
        let qok = ge_qkr_accept(cur_term, cur_kep, r_term, r_kep, 1, ge_hb_count(eff_alive)) in
        qok == 94 ? (let _ca = sys_close(afd) in let _e = ge_put_u64_le(hctx, 96, 94) in 2 + ((_ca + _e) & 0)) :
        (let base_t = r_term >= cur_term ? r_term : cur_term in
         let elect = ge_hb_elect(0, base_t, eff_alive) in let e_term = elect >> 4 in let e_ldr = elect & 15 in let a_meta = (node_id & 15) | ((e_ldr & 15) << 8) | ((r_kep & 65535) << 16) in
         let a_tag = ge_s02_auth_tag(key, e_term ^ r_kep, a_meta) in let _a0 = ge_put_u64_le(ack_f, 0, 1212697415) in let _a1 = ge_put_u64_le(ack_f, 8, a_meta) in let _a2 = ge_put_u64_le(ack_f, 16, e_term) in
         let _a3 = ge_put_u64_le(ack_f, 24, a_tag) in let wa = ge_s02_write_all(afd, ack_f, 32, mem + 78500) in let _ca = sys_close(afd) in
         wa != 32 ? (let _e = ge_put_u64_le(hctx, 96, 96) in 2 + ((_ca + _e) & 0)) :
         (let _s0 = ge_put_u64_le(hctx, 40, e_term >= cur_term ? e_term : cur_term) in
          let _s1 = ge_put_u64_le(hctx, 48, r_kep >= cur_kep ? r_kep : cur_kep) in let _s2 = ge_put_u64_le(hctx, 72, done_b + 1) in
          let _s3 = ge_put_u64_le(hctx, 88, elect) in let _s4 = ge_put_u64_le(hctx, 104, ge_get_u64_le(hctx, 104) + 64) in
          0 + ((_a0 + _a1 + _a2 + _a3 + _ca + _s0 + _s1 + _s2 + _s3 + _s4) & 0)))))))));

/// Loop server engine helper: xnode mesh hb server.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_mesh_hb_server(mem:int, req:int) -> int =
  let kbuf = mem + 115200 in let kok = ge_auth_load_key(mem, kbuf) in
  kok != 1 ? sys_exit(93) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let node_id = buf_byte(req, 1) & 15 in let port = buf_u64(req, 2) & 65535 in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let mb_raw = ge_get_u64_le(req, 8) in let max_b = mb_raw > 0 ? mb_raw : 1 in let cur_term = ge_get_u64_le(req, 16) in let cur_kep = ge_get_u64_le(req, 24) in
   let am_raw = ge_get_u64_le(req, 32) in let alive_mask = am_raw > 0 ? (am_raw & 15) : 7 in let tmo_raw = ge_get_u64_le(req, 40) in let tmo_ms = tmo_raw > 0 ? tmo_raw : 5000 in
   let sa = mem + 118100 in let _s = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let lfd = sys_socket(2, 1, 0) in
   lfd < 0 ? sys_exit(91) :
   (let one = mem + 118132 in
    let _o = ge_put_u32_le(one, 0, 1) in let _so = sys_setsockopt(lfd, 1, 2, one, 4) in let br = sys_bind(lfd, sa, 16) in let lr = br == 0 ? sys_listen(lfd, 8) : (0 - 1) in
    lr != 0 ? (let _cl = sys_close(lfd) in sys_exit(92 + ((_s + _o + _so + _cl) & 0))) :
    (let ep = sys_epoll_create1(0) in
     ep < 0 ? (let _cl = sys_close(lfd) in sys_exit(92)) :
     (let ev = mem + 118200 in
      let _ev = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let hctx = mem + 118000 in let _h0 = ge_put_u64_le(hctx, 0, mem) in
      let _h1 = ge_put_u64_le(hctx, 8, lfd) in let _h2 = ge_put_u64_le(hctx, 16, ep) in let _h3 = ge_put_u64_le(hctx, 24, key) in let _h4 = ge_put_u64_le(hctx, 32, node_id) in
      let _h5 = ge_put_u64_le(hctx, 40, cur_term) in let _h6 = ge_put_u64_le(hctx, 48, cur_kep) in let _h7 = ge_put_u64_le(hctx, 56, alive_mask) in let _h8 = ge_put_u64_le(hctx, 64, tmo_ms) in
      let _h9 = ge_put_u64_le(hctx, 72, 0) in let _ha = ge_put_u64_le(hctx, 80, max_b) in let _hb = ge_put_u64_le(hctx, 88, 0) in let _hc = ge_put_u64_le(hctx, 96, 0) in let _hd = ge_put_u64_le(hctx, 104, 0) in
      let st = iterate(ge_mesh_hb_srv_step, 16, 0, hctx + ((_ev + _ec + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7 + _h8 + _h9 + _ha + _hb + _hc + _hd) & 0)) in let _ce = sys_close(ep) in let _cl = sys_close(lfd) in
      let err = ge_get_u64_le(hctx, 96) in
      (st == 1 && err == 0) ?
        (let el = ge_get_u64_le(hctx, 88) in
         let em = ge_xnode_emit_ok(mem, el >> 4, el & 15, ge_get_u64_le(hctx, 104)) in
         sys_exit(0 + ((_ce + _cl + em) & 0))) :
        sys_exit(err != 0 ? err : 95)))));

/// Loop server engine helper: xnode mesh hb client.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_mesh_hb_client(mem:int, req:int) -> int =
  let kbuf = mem + 115200 in let kok = ge_auth_load_key(mem, kbuf) in
  kok != 1 ? sys_exit(93) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let node_id = buf_byte(req, 1) & 15 in let port = buf_u64(req, 2) & 65535 in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let cur_term = ge_get_u64_le(req, 16) in let cur_kep = ge_get_u64_le(req, 24) in let am_raw = ge_get_u64_le(req, 32) in let alive_mask = am_raw > 0 ? (am_raw & 15) : 7 in
   let tmo_raw = ge_get_u64_le(req, 40) in let tmo_ms = tmo_raw > 0 ? tmo_raw : 5000 in let sa = mem + 118100 in let _s = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let cfd = sys_socket(2, 1, 0) in
   cfd < 0 ? sys_exit(91) :
   (let cr = sys_connect(cfd, sa, 16) in
    cr != 0 ? (let _cc = sys_close(cfd) in sys_exit(92 + ((_s + _cc) & 0))) :
    (let req_f = mem + 118300 in
     let ack_f = mem + 118340 in let meta = (node_id & 15) | ((alive_mask & 15) << 8) | ((cur_kep & 65535) << 16) in let tag = ge_s02_auth_tag(key, cur_term ^ cur_kep, meta) in let _r0 = ge_put_u64_le(req_f, 0, 1212697415) in
     let _r1 = ge_put_u64_le(req_f, 8, meta) in let _r2 = ge_put_u64_le(req_f, 16, cur_term) in let _r3 = ge_put_u64_le(req_f, 24, tag) in let wr = ge_s02_write_all(cfd, req_f, 32, mem + 78500) in
     let ra = wr == 32 ? ge_s02_read_exact_timed(cfd, ack_f, 32, tmo_ms, mem + 78600) : (0 - 1) in let _cc = sys_close(cfd) in
     ra != 32 ? sys_exit(95 + ((_r0 + _r1 + _r2 + _r3 + _cc) & 0)) :
     (let a_magic = ge_get_u64_le(ack_f, 0) in
      let a_meta = ge_get_u64_le(ack_f, 8) in let a_term = ge_get_u64_le(ack_f, 16) in let a_tag = ge_get_u64_le(ack_f, 24) in let a_kep = (a_meta >> 16) & 65535 in let exp_tag = ge_s02_auth_tag(key, a_term ^ a_kep, a_meta) in
      (a_magic != 1212697415 || a_tag != exp_tag) ? sys_exit(97) :
      (a_term < cur_term ? sys_exit(94) :
       (let em = ge_xnode_emit_ok(mem, a_term, (a_meta >> 8) & 15, 64) in
        sys_exit(0 + (em & 0))))))));


// Unified long-lived autonomous mesh daemon (mode 9) + client (mode 10)

// Signed durable mesh checkpoint (CKP1, 56B) + peer list auto-poll (<tmpdir>/gs_mesh_peers.cfg)
/// Loop server engine helper: mesh ckp write path.
fn ge_mesh_ckp_write_path(buf:int) -> int =
  let p0 = ge_put_u64_le(buf, 0, 6877954509372224559) in let p1 = ge_put_u64_le(buf, 8, 8100677616181405037) in let p2 = ge_put_u32_le(buf, 16, 1852400174) in let p3 = buf_set_byte(buf, 20, 0) in
  0 + ((p0 + p1 + p2 + p3) & 0);

/// Loop server engine helper: mesh peers write path.
fn ge_mesh_peers_write_path(buf:int) -> int =
  let p0 = ge_put_u64_le(buf, 0, 6877954509372224559) in let p1 = ge_put_u64_le(buf, 8, 7306369525555094893) in let p2 = ge_put_u64_le(buf, 16, 113689448313714) in
  0 + ((p0 + p1 + p2) & 0);

/// Loop server engine helper: mesh ckp save.
effect(mmap, net_tcp, fs_rw, read, write, close) fn ge_mesh_ckp_save(mem:int, key:int, dctx:int) -> int =
  let req = mem + 120000 in let pbuf = buf_byte(req, 176) != 0 ? (req + 176) : (mem + 119000) in let fbuf = mem + 119040 in let _p = buf_byte(req, 176) != 0 ? 0 : ge_mesh_ckp_write_path(pbuf) in
  let term = ge_get_u64_le(dctx, 40) in let kep = ge_get_u64_le(dctx, 48) in let seq = ge_get_u64_le(dctx, 72) in let th = ge_get_u64_le(dctx, 80) in
  let nid = ge_get_u64_le(dctx, 32) in let mac = ge_s02_auth_tag(key, term ^ kep, (seq ^ th) + nid) in let _w0 = ge_put_u64_le(fbuf, 0, 827345731) in let _w1 = ge_put_u64_le(fbuf, 8, term) in
  let _w2 = ge_put_u64_le(fbuf, 16, kep) in let _w3 = ge_put_u64_le(fbuf, 24, seq) in let _w4 = ge_put_u64_le(fbuf, 32, th) in let _w5 = ge_put_u64_le(fbuf, 40, nid) in
  let _w6 = ge_put_u64_le(fbuf, 48, mac) in let fd = sys_openat(0 - 100, pbuf, 655937, 420) in
  fd < 0 ? (0 + ((_p + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0)) :
  (let nw = sys_write(fd, fbuf, 56) in
   let _fs = sys_fsync(fd) in let _cl = sys_close(fd) in
   nw == 56 ? (1 + ((_fs + _cl) & 0)) : 0);

/// Loop server engine helper: mesh ckp load.
effect(mmap, net_tcp, fs_rw, read, close) fn ge_mesh_ckp_load(mem:int, key:int, dctx:int) -> int =
  let req = mem + 120000 in let pbuf = buf_byte(req, 176) != 0 ? (req + 176) : (mem + 119000) in let fbuf = mem + 119040 in let _p = buf_byte(req, 176) != 0 ? 0 : ge_mesh_ckp_write_path(pbuf) in
  let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (0 + (_p & 0)) :
  (let nr = sys_read(fd, fbuf, 56) in
   let _cl = sys_close(fd) in
   nr != 56 ? (98 + (_cl & 0)) :
   (let magic = ge_get_u64_le(fbuf, 0) in
    magic != 827345731 ? 98 :
    (let term = ge_get_u64_le(fbuf, 8) in
     let kep = ge_get_u64_le(fbuf, 16) in let seq = ge_get_u64_le(fbuf, 24) in let th = ge_get_u64_le(fbuf, 32) in let nid = ge_get_u64_le(fbuf, 40) in
     let wmac = ge_get_u64_le(fbuf, 48) in let emac = ge_s02_auth_tag(key, term ^ kep, (seq ^ th) + nid) in
     wmac != emac ? 97 :
     (let ct = ge_get_u64_le(dctx, 40) in
      let ck = ge_get_u64_le(dctx, 48) in let _s0 = ge_put_u64_le(dctx, 40, term >= ct ? term : ct) in let _s1 = ge_put_u64_le(dctx, 48, kep >= ck ? kep : ck) in let _s2 = ge_put_u64_le(dctx, 72, seq) in
      let _s3 = ge_put_u64_le(dctx, 80, th) in
      1 + ((_s0 + _s1 + _s2 + _s3) & 0)))));

// Per-peer exponential backoff table at mem+120700 (16 x 16B: [0]=fail_count [8]=next_retry_tick)
// Probe epoll event at mem+120960, tick counter at mem+120980
/// Loop server engine helper: mesh backoff zero step.
fn ge_mesh_backoff_zero_step(acc:int, idx:int, base:int) -> int =
  let off = base + (idx * 16) in let _z0 = ge_put_u64_le(off, 0, 0) in let _z1 = ge_put_u64_le(off, 8, 0) in
  acc + ((_z0 + _z1) & 0);

/// Loop server engine helper: mesh backoff fail.
fn ge_mesh_backoff_fail(boff:int, fails:int, tick:int) -> int =
  let nf = fails + 1 in let sh = nf > 5 ? 5 : nf in let delay = 1 << sh in let cap = delay > 32 ? 32 : delay in let _b0 = ge_put_u64_le(boff, 0, nf) in let _b1 = ge_put_u64_le(boff, 8, tick + cap) in
  (_b0 + _b1) & 0;

/// Loop server engine helper: mesh th at step.
effect(mmap) fn ge_mesh_th_at_step(th:int, idx:int, ctx:int) -> int =
  let tgt = ge_get_u64_le(ctx, 8) in let bseq = idx * 3 in
  bseq >= tgt ? th :
  (let mem = ge_get_u64_le(ctx, 0) in
   let tx = mem + 106496 in let rem = tgt - bseq in let rcnt = rem >= 3 ? 3 : rem in let flen = ge_s02_build_frame(mem, tx, bseq, rcnt, th, bseq + 30) in
   flen > 0 ? ge_s02_apply_and_th(mem, tx, rcnt, th) : th);

/// Loop server engine helper: mesh th at.
effect(mmap) fn ge_mesh_th_at(mem:int, tgt:int) -> int =
  tgt <= 0 ? 0 :
  (let ctx = mem + 118900 in
   let _c0 = ge_put_u64_le(ctx, 0, mem) in let _c1 = ge_put_u64_le(ctx, 8, tgt) in let n = (tgt + 2) / 3 in
   iterate(ge_mesh_th_at_step, n, 0, ctx + ((_c0 + _c1) & 0)));

/// Loop server engine helper: mesh pull one.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_pull_one(mem:int, dctx:int, sa:int, key:int, nid:int, am:int) -> int =
  let nt = ge_get_u64_le(mem, 124048) in let nk = ge_get_u64_le(mem, 124056) in
  let l_seq = ge_get_u64_le(dctx, 72) in let l_th = ge_get_u64_le(dctx, 80) in let pfd = sys_socket(2, 2049, 0) in
  pfd < 0 ? 0 :
  (let cr = sys_connect(pfd, sa, 16) in
   let conn_ok = cr == 0 ? 1 :
     (cr == (0 - 115) ?
       (let pep = sys_epoll_create1(0) in
        pep < 0 ? 0 :
        (let pev = mem + 120960 in
         let _e0 = ge_put_epoll_ev(pev, 4, pfd) in let _ec = sys_epoll_ctl(pep, 1, pfd, pev) in let wn = sys_epoll_wait(pep, pev, 1, 350) in let _cp = sys_close(pep) in let em = wn > 0 ? gsd_c_get_u32_le(pev, 0) : 0 in
         ((em & 4) != 0 && (em & 24) == 0) ? (1 + ((_e0 + _ec + _cp) & 0)) : (0 + ((_e0 + _ec + _cp) & 0)))) : 0) in
   conn_ok == 0 ? (let _cc = sys_close(pfd) in 0 + (_cc & 0)) :
   (let req_f = mem + 119220 in
    let meta = (nid & 15) | ((am & 255) << 8) | ((nk & 65535) << 16) | ((l_seq & 65535) << 32) in let tag = ge_s02_auth_tag(key, nt ^ nk, meta) in
    let _r0 = ge_put_u64_le(req_f, 0, 1212697418) in let _r1 = ge_put_u64_le(req_f, 8, meta) in let _r2 = ge_put_u64_le(req_f, 16, nt) in let _r3 = ge_put_u64_le(req_f, 24, tag) in
    let wr = ge_s02_write_all(pfd, req_f, 32, mem + 78500) in let hdr = mem + 118860 in let rh = wr == 32 ? ge_s02_read_exact_timed(pfd, hdr, 28, 450, mem + 78600) : (0 - 1) in
    rh != 28 ? (let _cc = sys_close(pfd) in 0 + ((_r0 + _r1 + _r2 + _r3 + _cc) & 0)) :
    (let flen = gsd_c_get_u32_le(hdr, 0) in
     let emac = ge_get_u64_le(hdr, 4) in let bth = ge_get_u64_le(hdr, 12) in let bseq = ge_get_u64_le(hdr, 20) in
     (flen < 48 || flen > 2608 || bseq != l_seq || bth != l_th) ?
       (let _cc = sys_close(pfd) in 0 + (_cc & 0)) :
     (let rbuf = mem + 98304 in
      let rf = ge_s02_read_exact_timed(pfd, rbuf, flen, 450, mem + 78600) in let _cc = sys_close(pfd) in
      rf != flen ? (0 + (_cc & 0)) :
      (let wmac = ge_s02_frame_mac(mem + 118800, key, nt ^ nk, bseq, rbuf, flen) in
       let vc = ge_s02_validate(mem, rbuf, flen, bseq, bth) in
       (wmac != emac || vc != 0) ? (0 + (_cc & 0)) :
       (let rcnt = ge_get_u64_le(rbuf, 24) in
        let n_th = ge_s02_apply_and_th(mem, rbuf, rcnt, bth) in let _s0 = ge_put_u64_le(dctx, 40, nt) in let _s1 = ge_put_u64_le(dctx, 48, nk) in let _s2 = ge_put_u64_le(dctx, 72, bseq + rcnt) in
        let _s3 = ge_put_u64_le(dctx, 80, n_th) in let _s4 = ge_put_u64_le(dctx, 104, ge_get_u64_le(dctx, 104) + flen) in let _ck = ge_mesh_ckp_save(mem, key, dctx + ((_s0 + _s1 + _s2 + _s3 + _s4) & 0)) in
        1 + ((_cc + _ck) & 0)))))));

// Native AF_UNIX listener helpers (mem+121000=path[109B], mem+121160=ctx[24B], mem+121200=sockaddr_un[112B], mem+121320=statbuf[256B])
/// Loop server engine helper: unix path len step.
effect(mmap) fn ge_unix_path_len_step(acc:int, i:int, p:int) -> int = acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// Loop server engine helper: unix copy step.
effect(mmap) fn ge_unix_copy_step(acc:int, i:int, ctx:int) -> int =
  let plen = ge_get_u64_le(ctx, 16) in
  i >= plen ? acc :
  (let src = ge_get_u64_le(ctx, 0) in
   let dst = ge_get_u64_le(ctx, 8) in let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
   acc + 1 + (_w & 0));

/// Loop server engine helper: unix build sa.
effect(mmap) fn ge_unix_build_sa(sun:int, upath:int, plen:int, ctx:int) -> int =
  let _f1 = gsd_c_pack8(sun, 0, 1, 2) in let _c0 = ge_put_u64_le(ctx, 0, upath) in let _c1 = ge_put_u64_le(ctx, 8, sun + 2) in let _c2 = ge_put_u64_le(ctx, 16, plen) in
  let _cp = iterate(ge_unix_copy_step, 107, 0, ctx + ((_f1 + _c0 + _c1 + _c2) & 0)) in let _z = buf_set_byte(sun, 2 + plen, 0) in
  (2 + plen + 1) + ((_cp + _z) & 0);

// Returns >= 0 (listening fd), -1 (disabled), or negative exit code (-91/-92) on fail-closed error
/// Loop server engine helper: unix open listen.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_unix_open_listen(mem:int, upath:int, umode:int) -> int =
  buf_byte(upath, 0) == 0 ? (0 - 1) :
  (let plen = iterate(ge_unix_path_len_step, 108, 0 - 1, upath) in
   (plen <= 0 || plen > 107) ? (0 - 92) :
   (let sun = mem + 121200 in
    let alen = ge_unix_build_sa(sun, upath, plen, mem + 121160) in let stbuf = mem + 121320 in let ls = sys_lstat(upath, stbuf) in
    let pre_err = ls == 0 ?
      (let smode = gsd_c_get_u32_le(stbuf, 24) in
       (smode & 61440) != 49152 ? (0 - 92) :
       (let pfd = sys_socket(1, 1, 0) in
        pfd < 0 ? (0 - 92) :
        (let pc = sys_connect(pfd, sun, alen) in
         let _cp = sys_close(pfd) in
         pc == 0 ? ((0 - 92) + (_cp & 0)) :
         (let _ul = sys_unlinkat(0 - 100, upath, 0) in 0 + ((_cp + _ul) & 0))))) : 0 in
    pre_err != 0 ? pre_err :
    (let ufd = sys_socket(1, 1, 0) in
     ufd < 0 ? (0 - 91) :
     (let br = sys_bind(ufd, sun, alen) in
      br != 0 ? (let _cl = sys_close(ufd) in (0 - 92) + (_cl & 0)) :
      (let cm = sys_chmod(upath, umode) in
       cm != 0 ? (let _cl = sys_close(ufd) in let _ul = sys_unlinkat(0 - 100, upath, 0) in (0 - 92) + ((_cl + _ul) & 0)) :
       (let lr = sys_listen(ufd, 1024) in
        lr != 0 ? (let _cl = sys_close(ufd) in let _ul = sys_unlinkat(0 - 100, upath, 0) in (0 - 92) + ((_cl + _ul) & 0)) :
        ufd))))));

// Bounded burst pull context at mem+119000 (80B): [0]=mem [8]=dctx [16]=sa [24]=key [32]=nid [40]=am [48]=nt [56]=nk [64]=p_seq [72]=done
/// Loop server engine helper: mesh pull burst step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_pull_burst_step(acc:int, idx:int, bctx:int) -> int =
  ge_get_u64_le(bctx, 72) != 0 ? acc :
  (let dctx = ge_get_u64_le(bctx, 8) in
   let p_seq = ge_get_u64_le(bctx, 64) in let l_seq = ge_get_u64_le(dctx, 72) in
   l_seq >= p_seq ? (let _d = ge_put_u64_le(bctx, 72, 1) in acc + (_d & 0)) :
   (let mem = ge_get_u64_le(bctx, 0) in
    let sa = ge_get_u64_le(bctx, 16) in let key = ge_get_u64_le(bctx, 24) in let nid = ge_get_u64_le(bctx, 32) in let am = ge_get_u64_le(bctx, 40) in let nt = ge_get_u64_le(bctx, 48) in let nk = ge_get_u64_le(bctx, 56) in
    let pr = (let _p0 = ge_put_u64_le(mem, 124048, nt) + ge_put_u64_le(mem, 124056, nk) in ge_mesh_pull_one(mem + (_p0 & 0), dctx, sa, key, nid, am)) in
    pr == 1 ? (acc + 1) : (let _d = ge_put_u64_le(bctx, 72, 1) in acc + (_d & 0))));

/// Loop server engine helper: mesh pull burst.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_pull_burst(mem:int, dctx:int, sa:int, key:int, nid:int, am:int) -> int =
  let nt = ge_get_u64_le(mem, 124064) in let nk = ge_get_u64_le(mem, 124072) in let p_seq = ge_get_u64_le(mem, 124080) in
  let bctx = mem + 119000 in let _b0 = ge_put_u64_le(bctx, 0, mem) in let _b1 = ge_put_u64_le(bctx, 8, dctx) in let _b2 = ge_put_u64_le(bctx, 16, sa) in
  let _b3 = ge_put_u64_le(bctx, 24, key) in let _b4 = ge_put_u64_le(bctx, 32, nid) in let _b5 = ge_put_u64_le(bctx, 40, am) in let _b6 = ge_put_u64_le(bctx, 48, nt) in
  let _b7 = ge_put_u64_le(bctx, 56, nk) in let _b8 = ge_put_u64_le(bctx, 64, p_seq) in let _b9 = ge_put_u64_le(bctx, 72, 0) in let bcap = ge_get_u64_le(dctx, 120) in let eff_cap = (bcap >= 1 && bcap <= 128) ? bcap : 32 in
  iterate(ge_mesh_pull_burst_step, eff_cap, 0, bctx + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9) & 0));

/// Loop server engine helper: mesh peer probe step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_peer_probe_step(acc:int, idx:int, pctx:int) -> int =
  let cnt = ge_get_u64_le(pctx, 16) in
  idx >= cnt ? acc :
  (let mem = ge_get_u64_le(pctx, 0) in
   let dctx = ge_get_u64_le(pctx, 8) in let tick = ge_get_u64_le(pctx, 24) in let boff = mem + 120700 + (idx * 16) in let fails = ge_get_u64_le(boff, 0) in let next_t = ge_get_u64_le(boff, 8) in
   (fails > 0 && tick < next_t) ? acc :
   (let pbuf = mem + 120512 in
    let off = idx * 8 in let port = buf_u64(pbuf, off) & 65535 in
    port == 0 ? acc :
    (let a = buf_byte(pbuf, off + 4) in
     let b = buf_byte(pbuf, off + 5) in let c = buf_byte(pbuf, off + 6) in let d = buf_byte(pbuf, off + 7) in let sa = mem + 119180 in let _s = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let cfd = sys_socket(2, 2049, 0) in
     cfd < 0 ? (let _bf = ge_mesh_backoff_fail(boff, fails, tick) in acc + ((_s + _bf) & 0)) :
     (let cr = sys_connect(cfd, sa, 16) in
      let conn_ok = cr == 0 ? 1 :
        (cr == (0 - 115) ?
          (let pep = sys_epoll_create1(0) in
           pep < 0 ? 0 :
           (let pev = mem + 120960 in
            let _e0 = ge_put_epoll_ev(pev, 4, cfd) in let _ec = sys_epoll_ctl(pep, 1, cfd, pev) in let wn = sys_epoll_wait(pep, pev, 1, 350) in let _cp = sys_close(pep) in let em = wn > 0 ? gsd_c_get_u32_le(pev, 0) : 0 in
            ((em & 4) != 0 && (em & 24) == 0) ? (1 + ((_e0 + _ec + _cp) & 0)) : (0 + ((_e0 + _ec + _cp) & 0)))) : 0) in
      conn_ok == 0 ? (let _cc = sys_close(cfd) in let _bf = ge_mesh_backoff_fail(boff, fails, tick) in acc + ((_cc + _bf) & 0)) :
      (let key = ge_get_u64_le(dctx, 24) in
       let nid = ge_get_u64_le(dctx, 32) in let term = ge_get_u64_le(dctx, 40) in let kep = ge_get_u64_le(dctx, 48) in let am = ge_get_u64_le(dctx, 56) in let req_f = mem + 119220 in let ack_f = mem + 119260 in
       let lseq0 = ge_get_u64_le(dctx, 72) in let meta = (nid & 15) | ((am & 255) << 8) | ((kep & 65535) << 16) | ((lseq0 & 65535) << 32) in
       let tag = ge_s02_auth_tag(key, term ^ kep, meta) in let _r0 = ge_put_u64_le(req_f, 0, 1212697415) in let _r1 = ge_put_u64_le(req_f, 8, meta) in let _r2 = ge_put_u64_le(req_f, 16, term) in
       let _r3 = ge_put_u64_le(req_f, 24, tag) in let wr = ge_s02_write_all(cfd, req_f, 32, mem + 78500) in let ra = wr == 32 ? ge_s02_read_exact_timed(cfd, ack_f, 32, 450, mem + 78600) : (0 - 1) in let _cc = sys_close(cfd) in
       ra != 32 ? (let _bf = ge_mesh_backoff_fail(boff, fails, tick) in acc + ((_r0 + _r1 + _r2 + _r3 + _cc + _bf) & 0)) :
       (let a1 = ge_get_u64_le(ack_f, 8) in
        let a2 = ge_get_u64_le(ack_f, 16) in let a3 = ge_get_u64_le(ack_f, 24) in let akep = (a1 >> 16) & 65535 in
        (ge_get_u64_le(ack_f, 0) == 1212697415 && a3 == ge_s02_auth_tag(key, a2 ^ akep, a1)) ?
          (let _z0 = ge_put_u64_le(boff, 0, 0) in
           let _z1 = ge_put_u64_le(boff, 8, 0) in let adv = (a2 > term || akep > kep) ? 1 : 0 in let _u0 = ge_put_u64_le(dctx, 40, a2 >= term ? a2 : term) in let _u1 = ge_put_u64_le(dctx, 48, akep >= kep ? akep : kep) in
           let nt = a2 >= term ? a2 : term in let nk = akep >= kep ? akep : kep in let p_seq = (a1 >> 32) & 65535 in let l_seq = ge_get_u64_le(dctx, 72) in
           let _ck = adv != 0 ? ge_mesh_ckp_save(mem, key, dctx + ((_u0 + _u1) & 0)) : 0 in let _pl = p_seq > l_seq ? (let _b0 = ge_put_u64_le(mem, 124064, nt) + ge_put_u64_le(mem, 124072, nk) + ge_put_u64_le(mem, 124080, p_seq) in ge_mesh_pull_burst(mem + (_b0 & 0), dctx + ((_u0 + _u1 + _ck) & 0), sa, key, nid, am)) : 0 in
           acc + 1 + ((_z0 + _z1 + _u0 + _u1 + _ck + _pl) & 0)) :
          (let _bf = ge_mesh_backoff_fail(boff, fails, tick) in acc + (_bf & 0))))))));

/// Loop server engine helper: mesh peers autopoll.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_mesh_peers_autopoll(mem:int, dctx:int) -> int =
  let req = mem + 120000 in let path = buf_byte(req, 304) != 0 ? (req + 304) : (mem + 119100) in let pbuf = mem + 120512 in let _p = buf_byte(req, 304) != 0 ? 0 : ge_mesh_peers_write_path(path) in
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 + (_p & 0)) :
  (let nr = sys_read(fd, pbuf, 128) in
   let _cl = sys_close(fd) in let cnt = nr / 8 in
   cnt <= 0 ? (0 + (_cl & 0)) :
   (let tk = ge_get_u64_le(mem + 120980, 0) + 1 in
    let _tk = ge_put_u64_le(mem + 120980, 0, tk) in let pctx = mem + 119300 in let _c0 = ge_put_u64_le(pctx, 0, mem) in let _c1 = ge_put_u64_le(pctx, 8, dctx) in
    let _c2 = ge_put_u64_le(pctx, 16, cnt > 16 ? 16 : cnt) in let _c3 = ge_put_u64_le(pctx, 24, tk) in
    iterate(ge_mesh_peer_probe_step, 16, 0, pctx + ((_c0 + _c1 + _c2 + _c3 + _tk) & 0))));

// === Embedded Resident RAM Atlas Dispatcher ===
/// Swarm-loop IPC/auth helper: put u32.
effect(mmap) fn gsa_put_u32(b:int, off:int, v:int) -> int =
  let a = buf_set_byte(b, off, v & 255) in let c = buf_set_byte(b, off + 1, (v >> 8) & 255) in let d = buf_set_byte(b, off + 2, (v >> 16) & 255) in let e = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (a + c + d + e) & 0;

/// Swarm-loop IPC/auth helper: put u64.
effect(mmap) fn gsa_put_u64(b:int, off:int, v:int) -> int =
  let lo = gsa_put_u32(b, off, v & 4294967295) in let hi = gsa_put_u32(b, off + 4, (v >> 32) & 4294967295) in
  (lo + hi) & 0;

/// Swarm-loop IPC/auth helper: get u64.
effect(mmap) fn gsa_get_u64(b:int, off:int) -> int =
  (gsd_c_get_u32_le(b, off) & 4294967295) |
  ((gsd_c_get_u32_le(b, off + 4) & 4294967295) << 32);

/// Swarm-loop IPC/auth helper: mix62.
effect(mmap) fn gsa_mix62(h:int, v:int) -> int =
  let x = ((h ^ (v & 4611686018427387903)) * 1099511628211) & 4611686018427387903 in
  x == 0 ? 1 : x;


/// Swarm-loop IPC/auth helper: emit b.
effect(mmap) fn gsa_emit_b(out:int, pos:int, c:int) -> int =
  let u = buf_set_byte(out, pos, c & 255) in pos + 1 + (u & 0);

/// Swarm-loop IPC/auth helper: emit pack8.
effect(mmap) fn gsa_emit_pack8(out:int, pos:int, w:int, n:int) -> int =
  let p1 = gsa_emit_b(out, pos, w & 255) in let p2 = n > 1 ? gsa_emit_b(out, p1, (w >> 8) & 255) : p1 in
  let p3 = n > 2 ? gsa_emit_b(out, p2, (w >> 16) & 255) : p2 in let p4 = n > 3 ? gsa_emit_b(out, p3, (w >> 24) & 255) : p3 in
  let p5 = n > 4 ? gsa_emit_b(out, p4, (w >> 32) & 255) : p4 in let p6 = n > 5 ? gsa_emit_b(out, p5, (w >> 40) & 255) : p5 in let p7 = n > 6 ? gsa_emit_b(out, p6, (w >> 48) & 255) : p6 in
  n > 7 ? gsa_emit_b(out, p7, (w >> 56) & 255) : p7;


/// Swarm-loop IPC/auth helper: write atlas prefix.
effect(mmap) fn gsa_write_atlas_prefix(dst:int) -> int =
  // "/srv/projects/gs-code/evolution/atlas-" (38 bytes)
  let p = gsa_emit_pack8(dst, 0, 8030604434708001583, 8) in let p = gsa_emit_pack8(dst, p, 8315667409883325802, 8) in
  let p = gsa_emit_pack8(dst, p, 8531277181646496557, 8) in let p = gsa_emit_pack8(dst, p, 3417791665936886895, 8) in let p = gsa_emit_pack8(dst, p, 495555736673, 5) in
  gsa_emit_b(dst, p, 45);

/// Swarm-loop IPC/auth helper: write atlas prefix primary.
effect(mmap) fn gsa_write_atlas_prefix_primary(dst:int) -> int =
  // "<gsd_state_dir>/atlas-" (19 bytes, primary; falls back to legacy /srv/projects/gs-code/evolution/atlas-)
  let p = gsa_emit_pack8(dst, 0, 7091318039309809199, 8) in let p = gsa_emit_pack8(dst, p, 7814978109571295023, 8) in let p = gsa_emit_pack8(dst, p, 29537, 2) in
  gsa_emit_b(dst, p, 45);

/// Swarm-loop IPC/auth helper: write atlas suffix.
effect(mmap) fn gsa_write_atlas_suffix(dst:int, p:int, kind:int) -> int =
  kind == 0 ? (
    let p = gsa_emit_pack8(dst, p, 8392585648475696994, 8) in
    gsa_emit_b(dst, p, 0) & 0
  ) :
  kind == 1 ? (
    let p = gsa_emit_pack8(dst, p, 3346281645599715186, 8) in let p = gsa_emit_pack8(dst, p, 7762804, 3) in
    gsa_emit_b(dst, p, 0) & 0
  ) :
  kind == 2 ? (
    let p = gsa_emit_pack8(dst, p, 8535293461667145060, 8) in
    gsa_emit_b(dst, p, 0) & 0
  ) : kind == 4 ? (
    let p = gsa_emit_pack8(dst, p, 3347144728002716003, 8) in let p = gsa_emit_pack8(dst, p, 7762804, 3) in
    gsa_emit_b(dst, p, 0) & 0
  ) : (
    let p = gsa_emit_pack8(dst, p, 3347138173714921843, 8) in let p = gsa_emit_pack8(dst, p, 7762804, 3) in
    gsa_emit_b(dst, p, 0) & 0
  );

/// Swarm-loop IPC/auth helper: read loop step.
effect(mmap, read) fn gsa_read_loop_step(tot:int, i:int, mem:int) -> int =
  let fd = gsa_get_u64(mem, 704) in let dst = gsa_get_u64(mem, 712) in let maxl = gsa_get_u64(mem, 720) in let done = gsa_get_u64(mem, 728) in
  (done == 1 || tot >= maxl) ? tot : (
    let rem = maxl - tot in let n = sys_read(fd, dst + tot, rem) in
    n <= 0 ? (let u = gsa_put_u64(mem, 728, 1) in tot + ((u + i) & 0)) : (n > rem ? (let u = gsa_put_u64(mem, 728, 1) in tot + ((u + i) & 0)) : (tot + n + (i & 0)))
  );

/// Swarm-loop IPC/auth helper: write atlas path.
effect(mmap) fn gsa_write_atlas_path(dst:int, kind:int) -> int = gsa_write_atlas_suffix(dst, gsa_write_atlas_prefix(dst), kind);

/// Swarm-loop IPC/auth helper: open atlas file.
effect(mmap, fs_ro, read, close) fn gsa_open_atlas_file(pbuf:int, kind:int) -> int =
  let p0 = gsa_write_atlas_prefix_primary(pbuf) in let u0 = gsa_write_atlas_suffix(pbuf, p0, kind) in let fd0 = sys_openat(0 - 100, pbuf + (u0 & 0), 655360, 0) in
  fd0 >= 0 ? fd0 : (
    let u1 = gsa_write_atlas_path(pbuf, kind) in
    sys_openat(0 - 100, pbuf + (u1 & 0), 655360, 0)
  );

/// Swarm-loop IPC/auth helper: load atlas file.
effect(mmap, fs_ro, read, close) fn gsa_load_atlas_file(mem:int, kind:int, dst:int, maxl:int) -> int =
  let pbuf = mem + 1408 in let fd = gsa_open_atlas_file(pbuf, kind) in
  fd < 0 ? 0 : (
    let u1 = gsa_put_u64(mem, 704, fd) in let u2 = gsa_put_u64(mem, 712, dst) in let u3 = gsa_put_u64(mem, 720, maxl) in let u4 = gsa_put_u64(mem, 728, 0) in
    let tot = iterate(gsa_read_loop_step, 16, 0, mem + ((u1 + u2 + u3 + u4) & 0)) in let cl = sys_close(fd) in
    tot + (cl & 0)
  );

// --- O(1) 131,072-bucket FNV-1a Hash Index over column 2 (function name) ---
/// Swarm-loop IPC/auth helper: ht clear step.
effect(mmap) fn gsa_ht_clear_step(acc:int, i:int, ht:int) -> int =
  let u = gsa_put_u64(ht, i * 8, 0) in acc + (u & 0);


/// Swarm-loop IPC/auth helper: ht insert step.
effect(mmap) fn gsa_ht_insert_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = gsa_get_u64(mem, 776) in let packed = gsa_get_u64(mem, 784) in let slot = ((b0 + k) & 131071) * 8 in let cur = gsa_get_u64(ht, slot) in
    cur == 0 ? (
      let u0 = gsa_put_u64(ht, slot, packed) in let u1 = gsa_put_u64(mem, 552, gsa_get_u64(mem, 552) + 1) in
      1 + ((u0 + u1) & 0)
    ) : 0
  );

// --- 32 KiB (262,144-bit) Zero-False-Negative Trigram Bloom Filter at mem[16737280..16770047] ---
/// Swarm-loop IPC/auth helper: tri hash.
effect(mmap) fn gsa_tri_hash(b0:int, b1:int, b2:int) -> int = ((b0 * 40503) ^ (b1 * 2654435761) ^ (b2 * 1597334677)) & 262143;

/// Swarm-loop IPC/auth helper: tri set.
effect(mmap) fn gsa_tri_set(mem:int, b0:int, b1:int, b2:int) -> int =
  let h = gsa_tri_hash(b0, b1, b2) in let bm = mem + 16737280 in let off = h >> 3 in let mask = 1 << (h & 7) in
  buf_set_byte(bm, off, (buf_byte(bm, off) & 255) | mask);

/// Swarm-loop IPC/auth helper: tri has.
effect(mmap) fn gsa_tri_has(mem:int, b0:int, b1:int, b2:int) -> int =
  let h = gsa_tri_hash(b0, b1, b2) in let bm = mem + 16737280 in let off = h >> 3 in let mask = 1 << (h & 7) in
  ((buf_byte(bm, off) & 255) & mask) != 0 ? 1 : 0;

/// Swarm-loop IPC/auth helper: tri clear step.
effect(mmap) fn gsa_tri_clear_step(acc:int, i:int, bm:int) -> int = acc + (gsa_put_u64(bm, i << 3, 0) & 0);

/// Swarm-loop IPC/auth helper: tri patch step.
effect(mmap) fn gsa_tri_patch_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let u = gsa_tri_set(mem, buf_byte(rx, 12 + i) & 255, buf_byte(rx, 13 + i) & 255, buf_byte(rx, 14 + i) & 255) in
  acc + (u & 0);

/// Swarm-loop IPC/auth helper: tri check step.
effect(mmap) fn gsa_tri_check_step(ok:int, i:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rx = mem + 2048 in let qs = gsa_get_u64(mem, 704) + i in
    gsa_tri_has(mem, buf_byte(rx, qs) & 255, buf_byte(rx, qs + 1) & 255, buf_byte(rx, qs + 2) & 255)
  );

/// Swarm-loop IPC/auth helper: idx one.
effect(mmap) fn gsa_idx_one(st:int, i:int, b0:int, b1:int, c:int, mem:int) -> int =
  // Inlined trigram Bloom set + fast col-1 hash + line-end HT insert
  let htri = ((b0 * 40503) ^ (b1 * 2654435761) ^ (c * 1597334677)) & 262143 in let bm = mem + 16737280 in let toff = htri >> 3 in let tmask = 1 << (htri & 7) in
  let utri = buf_set_byte(bm, toff, (buf_byte(bm, toff) & 255) | tmask) in let ls = (st + (utri & 0)) & 16777215 in let col = (st >> 24) & 3 in
  c == 10 ? (
    let llen = (i - ls) + 1 in let h = buf_u64(mem, 792) in let syms = mem + 262144 in
    let ok = (col >= 1 && llen > 2 && llen < 1024 && (buf_byte(syms, ls) & 255) != 35) ? (
      let packed = (ls & 16777215) | ((llen & 1023) << 24) | ((h & 65535) << 34) in let u0 = gsa_put_u64(mem, 776, h & 131071) in let u1 = gsa_put_u64(mem, 784, packed) in
      iterate(gsa_ht_insert_step, 64, 0, mem + ((u0 + u1) & 0))
    ) : 0 in
    let u2 = gsa_put_u64(mem, 792, 1469598103934665603) in
    ((i + 1) & 16777215) | ((ok + u2) & 0)
  ) :
  c == 9 ? (
    let ncol = col < 2 ? (col + 1) : 2 in
    ls | (ncol << 24)
  ) :
  col == 1 ? (
    let h = buf_u64(mem, 792) in let nh = gsa_mix62(h, c) in let u = gsa_put_u64(mem, 792, nh) in
    st + (u & 0)
  ) : st;

/// Swarm-loop IPC/auth helper: index byte step.
effect(mmap) fn gsa_index_byte_step(st:int, i:int, mem:int) -> int =
  let syms = mem + 262144 in let c = buf_byte(syms, i) & 255 in
  i >= 2 ? gsa_idx_one(st, i, buf_byte(syms, i - 2) & 255, buf_byte(syms, i - 1) & 255, c, mem) : (
    let ls = st & 16777215 in let col = (st >> 24) & 3 in
    c == 10 ? (
      let u2 = gsa_put_u64(mem, 792, 1469598103934665603) in
      ((i + 1) & 16777215) | (u2 & 0)
    ) :
    c == 9 ? (ls | ((col < 2 ? (col + 1) : 2) << 24)) :
    col == 1 ? (
      let u = gsa_put_u64(mem, 792, gsa_mix62(buf_u64(mem, 792), c)) in
      st + (u & 0)
    ) : st
  );

/// 8x-unrolled SWAR index step: 1 buf_u64 load per 8 bytes, zero redundant trigram byte loads.
effect(mmap) fn gsa_index_chunk8_step(st:int, k:int, mem:int) -> int =
  let syms = mem + 262144 in let b = k << 3 in let w = buf_u64(syms, b) in let c0 = w & 255 in let c1 = (w >> 8) & 255 in let c2 = (w >> 16) & 255 in let c3 = (w >> 24) & 255 in let c4 = (w >> 32) & 255 in
  let c5 = (w >> 40) & 255 in let c6 = (w >> 48) & 255 in let c7 = (w >> 56) & 255 in let p2 = buf_byte(syms, b - 2) & 255 in let p1 = buf_byte(syms, b - 1) & 255 in let s0 = gsa_idx_one(st, b, p2, p1, c0, mem) in
  let s1 = gsa_idx_one(s0, b + 1, p1, c0, c1, mem) in let s2 = gsa_idx_one(s1, b + 2, c0, c1, c2, mem) in let s3 = gsa_idx_one(s2, b + 3, c1, c2, c3, mem) in let s4 = gsa_idx_one(s3, b + 4, c2, c3, c4, mem) in
  let s5 = gsa_idx_one(s4, b + 5, c3, c4, c5, mem) in let s6 = gsa_idx_one(s5, b + 6, c4, c5, c6, mem) in
  gsa_idx_one(s6, b + 7, c5, c6, c7, mem);

/// Swarm-loop IPC/auth helper: index tail step.
effect(mmap) fn gsa_index_tail_step(st:int, j:int, mem:int) -> int = gsa_index_byte_step(st, gsa_get_u64(mem, 720) + j, mem);

/// Swarm-loop IPC/auth helper: index chunk8 step off.
effect(mmap) fn gsa_index_chunk8_step_off(st:int, k:int, mem:int) -> int = gsa_index_chunk8_step(st, k + 1, mem);

/// Build 131,072-bucket FNV-1a RAM hash index across all indexed functions.
effect(mmap) fn gsa_build_ht(mem:int) -> int =
  let slen = gsa_get_u64(mem, 584) in let u0 = gsa_put_u64(mem, 552, 0) in let u0d = gsa_put_u64(mem, 592, 0) in let u1a = iterate(gsa_ht_clear_step, 131072, 0, mem + 8388608 + ((u0 + u0d) & 0)) in
  let u1 = iterate(gsa_tri_clear_step, 4096, 0, mem + 16737280 + (u1a & 0)) in let u2 = gsa_put_u64(mem, 792, 1469598103934665603) in
  slen <= 0 ? ((u1 + u2) & 0) : (
    let m0 = mem + ((u1 + u2) & 0) in let pre = slen < 8 ? slen : 8 in let s0 = iterate(gsa_index_byte_step, pre, 0, m0) in let rem_all = slen - pre in let chunks = rem_all >> 3 in let tail = rem_all & 7 in
    let s1 = chunks > 0 ? iterate(gsa_index_chunk8_step_off, chunks, s0, m0) : s0 in let ut = tail > 0 ? gsa_put_u64(m0, 720, pre + (chunks << 3)) : 0 in
    let s2 = tail > 0 ? iterate(gsa_index_tail_step, tail, s1, m0 + (ut & 0)) : s1 in
    s2 & 0
  );

// --- O(1) Incremental Single-Symbol Upsert (GS-V3-WAVE3-GSD-INOTIFY-ATLAS-SYMBOL-SYNC) ---

/// Swarm-loop IPC/auth helper: format atlas stats.
effect(mmap) fn gsa_format_atlas_stats(mem:int, out:int) -> int =
  // "OK syms=<S> dead=<D> ht=<H> cap=8126000\n"
  let p = gsa_emit_pack8(out, 0, 4428003227025296207, 8) in let p = gsa_emit_u64_dec(mem, out, p, gsa_get_u64(mem, 584)) in
  let p = gsa_emit_pack8(out, p, 67501340058656, 6) in let p = gsa_emit_u64_dec(mem, out, p, gsa_get_u64(mem, 592)) in
  let p = gsa_emit_pack8(out, p, 1031039008, 4) in let p = gsa_emit_u64_dec(mem, out, p, gsa_get_u64(mem, 552)) in let p = gsa_emit_pack8(out, p, 263878435616, 5) in let p = gsa_emit_u64_dec(mem, out, p, 8126000) in
  gsa_emit_b(out, p, 10);


/// Swarm-loop IPC/auth helper: O(1) separate-chaining CHT insert (fail-closed at 163840 edges).
effect(mmap) fn gsa_cht_insert(mem:int, b0:int, packed:int) -> int =
  let cnt = gsa_get_u64(mem, 608) in
  cnt >= 163840 ? 0 : (
    let cht = mem + 30408704 in let hoff = (b0 & 32767) * 4 in
    let prev = gsd_c_get_u32_le(cht, hoff) & 4294967295 in
    let idx = cnt + 1 in
    let u0 = gsa_put_u64(cht, 131072 + (cnt * 8), packed) in
    let u1 = gsd_c_put_u32_le(cht, 1441792 + (cnt * 4), prev) in
    let u2 = gsd_c_put_u32_le(cht, hoff, idx) in
    let u3 = gsa_put_u64(mem, 608, idx) in
    1 + ((u0 + u1 + u2 + u3) & 0)
  );

/// Swarm-loop IPC/auth helper: cindex byte step.
effect(mmap) fn gsa_cindex_byte_step(st:int, i:int, mem:int) -> int =
  // st packs: bits[0..23] = line_start, bits[24..25] = col (0=callee, 1+)
  let cb = mem + 33554432 in let c = buf_byte(cb, i) & 255 in let ls = st & 16777215 in let col = (st >> 24) & 3 in
  c == 10 ? (
    let llen = (i - ls) + 1 in let h = gsa_get_u64(mem, 792) in
    let ok = (col >= 1 && llen > 2 && llen < 1024 && (buf_byte(cb, ls) & 255) != 35) ? (
      let packed = (ls & 16777215) | ((llen & 1023) << 24) | ((h & 65535) << 34) in
      gsa_cht_insert(mem, h & 32767, packed)
    ) : 0 in
    let u2 = gsa_put_u64(mem, 792, 1469598103934665603) in
    ((i + 1) & 16777215) | ((ok + u2) & 0)
  ) :
  c == 9 ? (
    let ncol = col < 2 ? (col + 1) : 2 in
    ls | (ncol << 24)
  ) :
  col == 0 ? (
    let h = gsa_get_u64(mem, 792) in let nh = gsa_mix62(h, c) in let u = gsa_put_u64(mem, 792, nh) in
    st + (u & 0)
  ) : st;

/// Swarm-loop IPC/auth helper: build cht.
effect(mmap) fn gsa_build_cht(mem:int) -> int =
  let clen = gsa_get_u64(mem, 600) in let u0 = gsa_put_u64(mem, 608, 0) in let u1 = iterate(gsa_ht_clear_step, 16384, 0, mem + 30408704 + (u0 & 0)) in let u2 = gsa_put_u64(mem, 792, 1469598103934665603) in
  clen <= 0 ? ((u1 + u2) & 0) : (
    let r = iterate(gsa_cindex_byte_step, clen, 0, mem + ((u1 + u2) & 0)) in
    r & 0
  );

/// Atomic staging helpers for fail-closed ATLAS_RELOAD (mem+22020096 stg_syms, 2MiB cht @ 30408704, mem+50331648 stg_callers, 16MiB cb @ 33554432).
effect(mmap) fn gsa_copy_u64_step(acc:int, i:int, mem:int) -> int =
  let dst = gsa_get_u64(mem, 856) in let src = gsa_get_u64(mem, 864) in let off = i * 8 in let u = gsa_put_u64(dst, off, gsa_get_u64(src, off)) in
  acc + (u & 0);

/// Swarm-loop IPC/auth helper: copy b step.
effect(mmap) fn gsa_copy_b_step(acc:int, i:int, mem:int) -> int =
  let dst = gsa_get_u64(mem, 856) in let src = gsa_get_u64(mem, 864) in let off = gsa_get_u64(mem, 872) + i in let u = buf_set_byte(dst, off, buf_byte(src, off) & 255) in
  acc + (u & 0);

/// Swarm-loop IPC/auth helper: copy buf.
effect(mmap) fn gsa_copy_buf(mem:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 : (
    let u0 = gsa_put_u64(mem, 856, dst) in let u1 = gsa_put_u64(mem, 864, src) in let words = len >> 3 in let base = words * 8 in let tail = len - base in let u2 = gsa_put_u64(mem, 872, base) in
    let w = words > 0 ? iterate(gsa_copy_u64_step, words, 0, mem + ((u0 + u1 + u2) & 0)) : 0 in let t = tail > 0 ? iterate(gsa_copy_b_step, tail, 0, mem + (w & 0)) : 0 in
    t & 0
  );

/// Bitmask: bit0=tab(9), bit1=nl(10), bit2=NUL(0, fatal).
effect(mmap) fn gsa_val_tsv_step(acc:int, i:int, mem:int) -> int =
  let src = gsa_get_u64(mem, 864) in let b = buf_byte(src, i) & 255 in
  b == 0 ? (acc | 4) : (b == 9 ? (acc | 1) : (b == 10 ? (acc | 2) : acc));

/// Swarm-loop IPC/auth helper: validate tsv.
effect(mmap) fn gsa_validate_tsv(mem:int, buf:int, len:int) -> int =
  len <= 0 ? 0 : (
    (buf_byte(buf, 0) & 255) != 35 ? 0 : (
      let scan = len > 65536 ? 65536 : len in let u0 = gsa_put_u64(mem, 864, buf) in let mask = iterate(gsa_val_tsv_step, scan, 0, mem + (u0 & 0)) in
      mask == 3 ? 1 : 0
    )
  );

/// Swarm-loop IPC/auth helper: format reload err.
effect(mmap) fn gsa_format_reload_err(out:int) -> int =
  // "ERR reload_failed\n"
  let p = gsa_emit_pack8(out, 0, 8028903776537694789, 8) in let p = gsa_emit_pack8(out, p, 7308332162365744225, 8) in let p = gsa_emit_pack8(out, p, 100, 1) in
  gsa_emit_b(out, p, 10);

/// Stage & validate symbols + callers before touching live RAM buffers (returns 1 on commit, 0 on fail-closed reject).
effect(mmap, fs_ro, read, close) fn gsa_reload_atlas_atomic(mem:int) -> int =
  let b3 = gsa_load_atlas_file(mem, 3, mem + 22020096, 8126000) in let ok3 = gsa_validate_tsv(mem, mem + 22020096, b3) in
  ok3 == 0 ? 0 : (
    let b4 = gsa_load_atlas_file(mem, 4, mem + 50331648, 16777215) in let ok4 = b4 > 0 ? gsa_validate_tsv(mem, mem + 50331648, b4) : 1 in
    ok4 == 0 ? 0 : (
      let b0 = gsa_load_atlas_file(mem, 0, mem + 65536, 65535) in let u0 = gsa_put_u64(mem, 560, b0) in let b1 = gsa_load_atlas_file(mem, 1, mem + 131072, 65535) in let u1 = gsa_put_u64(mem, 568, b1) in
      let b2 = gsa_load_atlas_file(mem, 2, mem + 196608, 65535) in let u2 = gsa_put_u64(mem, 576, b2) in
      let c3 = gsa_copy_buf(mem + ((u0 + u1 + u2) & 0), mem + 262144, mem + 22020096, b3) in let u3 = gsa_put_u64(mem, 584, b3 + (c3 & 0)) in
      let c4 = b4 > 0 ? gsa_copy_buf(mem + (u3 & 0), mem + 33554432, mem + 50331648, b4) : 0 in let u4 = b4 > 0 ? gsa_put_u64(mem, 600, b4 + (c4 & 0)) : 0 in
      let bh = gsa_build_ht(mem + ((u3 + u4) & 0)) in let bc = gsa_build_cht(mem + (bh & 0)) in
      1 + (bc & 0)
    )
  );

/// Load all Living Atlas artifacts into resident RAM cache and rebuild O(1) hash index.

/// Swarm-loop IPC/auth helper: emit dec rev step.
effect(mmap) fn gsa_emit_dec_rev_step(st:int, i:int, mem:int) -> int =
  let n = gsa_get_u64(mem, 624) in let cnt = gsa_get_u64(mem, 632) in
  (n == 0 && cnt > 0) ? st : (
    let d = n - ((n / 10) * 10) in let u0 = buf_set_byte(mem + 640, cnt, 48 + d) in let u1 = gsa_put_u64(mem, 624, n / 10) in let u2 = gsa_put_u64(mem, 632, cnt + 1) in
    st + ((u0 + u1 + u2 + i) & 0)
  );

/// Swarm-loop IPC/auth helper: emit dec copy step.
effect(mmap) fn gsa_emit_dec_copy_step(pos:int, i:int, mem:int) -> int =
  let cnt = gsa_get_u64(mem, 632) in let out = gsa_get_u64(mem, 616) in
  gsa_emit_b(out, pos, buf_byte(mem + 640, (cnt - 1) - i));

/// Swarm-loop IPC/auth helper: emit u64 dec.
effect(mmap) fn gsa_emit_u64_dec(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = gsa_put_u64(mem, 616, out) in let u1 = gsa_put_u64(mem, 624, val < 0 ? 0 : val) in let u2 = gsa_put_u64(mem, 632, 0) in let r0 = iterate(gsa_emit_dec_rev_step, 20, 0, mem + ((u0 + u1 + u2) & 0)) in
  let cnt = gsa_get_u64(mem, 632) in
  iterate(gsa_emit_dec_copy_step, cnt, pos + (r0 & 0), mem);


/// Swarm-loop IPC/auth helper: format err.
effect(mmap) fn gsa_format_err(out:int) -> int =
  // "ERR bad_cmd\n"
  let p = gsa_emit_pack8(out, 0, 6873726005351174725, 8) in let p = gsa_emit_pack8(out, p, 6581603, 3) in
  gsa_emit_b(out, p, 10);


/// Swarm-loop IPC/auth helper: hash q step.
effect(mmap) fn gsa_hash_q_step(h:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let qs = gsa_get_u64(mem, 704) in
  gsa_mix62(h, buf_byte(rx, qs + i) & 255);

/// Swarm-loop IPC/auth helper: match at step.
effect(mmap) fn gsa_match_at_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let syms = mem + 262144 in let rx = mem + 2048 in let pos = gsa_get_u64(mem, 760) in let q_start = gsa_get_u64(mem, 704) in
    (buf_byte(syms, pos + j) & 255) == (buf_byte(rx, q_start + j) & 255) ? 1 : 0
  );

/// Swarm-loop IPC/auth helper: copy line step.
effect(mmap) fn gsa_copy_line_step(op:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let tx = mem + 4096 in let ls = gsa_get_u64(mem, 768) in
  op >= 60000 ? op : gsa_emit_b(tx, op, buf_byte(syms, ls + j) & 255);


/// Swarm-loop IPC/auth helper: find tab1 step.
effect(mmap) fn gsa_find_tab1_step(pos:int, i:int, mem:int) -> int =
  pos >= 0 ? pos : (
    let syms = mem + 262144 in let ls = gsa_get_u64(mem, 768) in
    (buf_byte(syms, ls + i) & 255) == 9 ? (ls + i + 1) : (0 - 1)
  );


/// Swarm-loop IPC/auth helper: q copy def step.
effect(mmap) fn gsa_q_copy_def_step(op:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let tx = mem + 4096 in let ls = gsa_get_u64(mem, 768) in
  op >= 900 ? op : gsa_emit_b(tx, op, buf_byte(syms, ls + j) & 255);

/// Swarm-loop IPC/auth helper: q ht probe step.
effect(mmap) fn gsa_q_ht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = gsa_get_u64(mem, 776) in let qtag = gsa_get_u64(mem, 784) in let slot = ((b0 + k) & 131071) * 8 in let v = gsa_get_u64(ht, slot) in
    v == 0 ? 1 : (
      let tag = (v >> 34) & 65535 in
      tag != qtag ? 0 : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = gsa_get_u64(mem, 712) in let u0 = gsa_put_u64(mem, 768, ls) in
        let fstart = iterate(gsa_find_tab1_step, llen < 192 ? llen : 192, (0 - 1) + (u0 & 0), mem) in
        fstart < 0 ? 0 : (
          let syms = mem + 262144 in let after = buf_byte(syms, fstart + qlen) & 255 in
          after != 9 ? 0 : (
            let u1 = gsa_put_u64(mem, 760, fstart) in let ok = iterate(gsa_match_at_step, qlen, 1 + (u1 & 0), mem) in
            ok == 0 ? 0 : (
              let op = gsa_get_u64(mem, 744) in
              (op + 4 + llen > 900) ? 1 : (
                let tx = mem + 4096 in let p3 = gsa_emit_pack8(tx, op, 541476164, 4) in let op2 = iterate(gsa_q_copy_def_step, llen, p3, mem) in let u2 = gsa_put_u64(mem, 744, op2) in
                let u3 = gsa_put_u64(mem, 752, gsa_get_u64(mem, 752) + 1) in
                (u2 + u3) & 0
              )
            )
          )
        )
      )
    )
  );

/// Swarm-loop IPC/auth helper: q match cb step.
effect(mmap) fn gsa_q_match_cb_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rx = mem + 2048 in let cb = mem + 33554432 in let qs = gsa_get_u64(mem, 704) in let ls = gsa_get_u64(mem, 768) in
    (buf_byte(rx, qs + j) & 255) == (buf_byte(cb, ls + j) & 255) ? 1 : 0
  );

/// Swarm-loop IPC/auth helper: q copy caller step.
effect(mmap) fn gsa_q_copy_caller_step(op:int, j:int, mem:int) -> int =
  let cb = mem + 33554432 in let tx = mem + 4096 in let start = gsa_get_u64(mem, 760) in
  op >= 1590 ? op : gsa_emit_b(tx, op, buf_byte(cb, start + j) & 255);

/// Swarm-loop IPC/auth helper: q cht probe step (separate-chaining walker).
effect(mmap) fn gsa_q_cht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let idx = gsa_get_u64(mem, 776) in
    (idx == 0 || idx > 163840) ? 1 : (
      let cht = mem + 30408704 in let ei = idx - 1 in
      let v = gsa_get_u64(cht, 131072 + (ei * 8)) in
      let nxt = gsd_c_get_u32_le(cht, 1441792 + (ei * 4)) & 4294967295 in
      let un = gsa_put_u64(mem, 776, nxt) in
      let qtag = gsa_get_u64(mem, 784) in
      let tag = (v >> 34) & 65535 in
      tag != qtag ? (un & 0) : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = gsa_get_u64(mem, 712) in let cb = mem + 33554432 in
        (llen <= qlen + 2 || (buf_byte(cb, ls + qlen) & 255) != 9) ? (un & 0) : (
          let u0 = gsa_put_u64(mem, 768, ls) in let ok = iterate(gsa_q_match_cb_step, qlen, 1 + (u0 & 0), mem) in
          ok == 0 ? (un & 0) : (
            let tot = gsa_get_u64(mem, 808) + 1 in let ut = gsa_put_u64(mem, 808, tot) in let op = gsa_get_u64(mem, 744) in let clen = llen - (qlen + 1) in
            (op + clen > 1590) ? ((un + ut) & 0) : (
              let us = gsa_put_u64(mem, 760, ls + qlen + 1) in let op2 = iterate(gsa_q_copy_caller_step, clen, op + (us & 0), mem) in let u2 = gsa_put_u64(mem, 744, op2) in let u3 = gsa_put_u64(mem, 816, gsa_get_u64(mem, 816) + 1) in
              (un + ut + u2 + u3) & 0
            )
          )
        )
      )
    )
  );

/// Swarm-loop IPC/auth helper: q cht chunk step (32*512=16384 max nodes per bucket).
effect(mmap) fn gsa_q_cht_chunk_step(done:int, c:int, mem:int) -> int =
  done == 1 ? 1 : (
    let idx = gsa_get_u64(mem, 776) in
    (idx == 0 || idx > 163840) ? 1 : (iterate(gsa_q_cht_probe_step, 512, 0, mem) & 0)
  );

/// Swarm-loop IPC/auth helper: format not found.
effect(mmap) fn gsa_format_not_found(out:int) -> int =
  // "ERR not_found\n" (14 bytes)
  let p = gsa_emit_pack8(out, 0, 6878245049680941637, 8) in let p = gsa_emit_pack8(out, p, 431349919590, 5) in
  gsa_emit_b(out, p, 10);

/// Swarm-loop IPC/auth helper: q shift step.
effect(mmap) fn gsa_q_shift_step(acc:int, i:int, mem:int) -> int =
  let tx = mem + 4096 in let dst = gsa_get_u64(mem, 824) in let src = gsa_get_u64(mem, 832) in let u = buf_set_byte(tx, dst + i, buf_byte(tx, src + i) & 255) in
  acc + (u & 0);

/// Swarm-loop IPC/auth helper: atlas query.
effect(mmap) fn gsa_atlas_query(mem:int, q_start:int, q_len:int) -> int =
  let tx = mem + 4096 in
  q_len <= 0 ? 0 : (
    let u0 = gsa_put_u64(mem, 704, q_start) in let u1 = gsa_put_u64(mem, 712, q_len) in let u2 = gsa_put_u64(mem, 744, 0) in let u3 = gsa_put_u64(mem, 752, 0) in
    let u4 = gsa_put_u64(mem, 808, 0) in let u5 = gsa_put_u64(mem, 816, 0) in
    let qh = iterate(gsa_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u3 + u4 + u5) & 0)) in let ub = gsa_put_u64(mem, 776, qh & 131071) in
    let ut = gsa_put_u64(mem, 784, qh & 65535) in let pd = iterate(gsa_q_ht_probe_step, 128, 0, mem + ((ub + ut) & 0)) in let op_def = gsa_get_u64(mem, 744) + (pd & 0) in let ndef = gsa_get_u64(mem, 752) in
    // Reserve header "CALLERS=X total=Y\n" after defs
    let ch_off = op_def in let p_hdr = gsa_emit_pack8(tx, ch_off, 4418966116966875459, 8) in
    // Fixed 32-byte header slot? Emit callers after scanning so counts are exact!
    let c_body_start = p_hdr + 28 in let uc = gsa_put_u64(mem, 744, c_body_start) in let ch_head = gsd_c_get_u32_le(mem + 30408704, (qh & 32767) * 4) & 4294967295 in let uc2 = gsa_put_u64(mem, 776, ch_head) in
    let pc = (gsa_get_u64(mem, 600) > 0 && ch_head != 0) ? iterate(gsa_q_cht_chunk_step, 32, 0, mem + ((uc + uc2) & 0)) : 0 in let op_end = gsa_get_u64(mem, 744) + (pc & 0) in
    let c_tot = gsa_get_u64(mem, 808) in let c_shown = gsa_get_u64(mem, 816) in
    (ndef == 0 && c_tot == 0) ? 0 : (
      let p1 = gsa_emit_u64_dec(mem, tx, p_hdr, c_shown) in let p1 = gsa_emit_pack8(tx, p1, 17289139400438816, 7) in let p1 = gsa_emit_u64_dec(mem, tx, p1, c_tot) in let p1 = gsa_emit_b(tx, p1, 10) in
      // Compact gap between p1 and c_body_start if any callers were emitted
      let clen = op_end - c_body_start in
      clen <= 0 ? p1 : (
        let u_dst = gsa_put_u64(mem, 824, p1) in let u_src = gsa_put_u64(mem, 832, c_body_start) in let mv = iterate(gsa_q_shift_step, clen, 0, mem + ((u_dst + u_src) & 0)) in
        p1 + clen + (mv & 0)
      )
    )
  );

/// Swarm-loop IPC/auth helper: trim qlen12 step.
effect(mmap) fn gsa_trim_qlen12_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let c = buf_byte(rx, 12 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;

/// Swarm-loop IPC/auth helper: trim qlen step.
effect(mmap) fn gsa_trim_qlen_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let c = buf_byte(rx, 11 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;


/// Swarm-loop IPC/auth helper: get amem.
effect(mmap, fs_ro, read, close) fn gsa_get_amem(mem:int) -> int =
  let cur = ge_get_u64_le(mem, 121600) in
  cur != 0 ? cur : (
    let am = sys_mmap_rw(67108864) in
    am <= 0 ? 0 : (
      let _s = ge_put_u64_le(mem, 121600, am) in let _r = gsa_reload_atlas_atomic(am + (_s & 0)) in
      am + (_r & 0)
    )
  );

/// Swarm-loop IPC/auth helper: copy req step.
effect(mmap) fn gsa_copy_req_step(acc:int, i:int, ctx:int) -> int =
  let dst = ge_get_u64_le(ctx, 0) in let src = ge_get_u64_le(ctx, 8) in
  acc + (buf_set_byte(dst, i, buf_byte(src, i) & 255) & 0);

/// Swarm-loop IPC/auth helper: handle unix.
effect(mmap, fs_ro, read, write, close) fn gsa_handle_unix(mem:int, afd:int, req:int, n:int) -> int =
  let am = gsa_get_amem(mem) in
  am == 0 ? (let _w = sys_write(afd, "ERR atlas_init\n", 15) in ge_write_exact_ok(_w, 15)) : (
    let rx = am + 2048 in let tx = am + 4096 in let _c0 = ge_put_u64_le(mem, 121608, rx) in let _c1 = ge_put_u64_le(mem, 121616, req) in
    let _cp = iterate(gsa_copy_req_step, n, 0, mem + 121608 + ((_c0 + _c1) & 0)) in let b6 = buf_byte(rx, 6) & 255 in let b7 = buf_byte(rx, 7) & 255 in
    (b6 == 82 && b7 == 69) ? (
      let ok = gsa_reload_atlas_atomic(am + (_cp & 0)) in let l = ok == 1 ? gsa_format_atlas_stats(am, tx) : gsa_format_reload_err(tx) in
      let w = sys_write(afd, tx, l) in ge_write_exact_ok(w, l)
    ) :
    (b6 == 83 && n >= 11) ? (
      let l = gsa_format_atlas_stats(am + (_cp & 0), tx) in
      let w = sys_write(afd, tx, l) in ge_write_exact_ok(w, l)
    ) :
    (b6 == 81 && b7 == 85 && n >= 13 && (buf_byte(rx, 11) & 255) == 32) ? (
      let _ready0 = (gsa_get_u64(am + (_cp & 0), 584) > 0 && gsa_get_u64(am + (_cp & 0), 600) > 0) ? 1 : gsa_reload_atlas_atomic(am + (_cp & 0)) in
      let _ready = (gsa_get_u64(am + (_ready0 & 0), 584) > 0 && gsa_get_u64(am, 600) > 0) ? 1 : 0 in
      _ready == 0 ? (let w = sys_write(afd, "ERR atlas_not_loaded\n", 21) in ge_write_exact_ok(w, 21)) : (
        let raw_ql = n - 12 in let maxq = raw_ql > 128 ? 128 : raw_ql in let qlen = iterate(gsa_trim_qlen12_step, maxq, 0, am + (_ready & 0)) in let l = qlen > 0 ? gsa_atlas_query(am, 12, qlen) : gsa_format_err(tx) in
        let wlen = l > 0 ? l : 14 in let w = l > 0 ? sys_write(afd, tx, l) : sys_write(afd, "ERR not_found\n", 14) in ge_write_exact_ok(w, wlen)
      )
    ) :
    (let l = gsa_format_err(tx + (_cp & 0)) in let w = sys_write(afd, tx, l) in ge_write_exact_ok(w, l))
  );

/// Loop server engine helper: validate partial unix header prefix (mesh GKHH..JKHH or CAS GSCASQ1/L1/L2).
effect(mmap) fn ge_mesh_d_hdr_prefix_ok(buf:int, n:int) -> int =
  n <= 0 ? 0 : (
    let b0 = buf_byte(buf, 0) & 255 in
    (b0 < 71 || b0 > 74) ? 0 : (
      n == 1 ? 1 : (
        let b1 = buf_byte(buf, 1) & 255 in
        b1 == 75 ? (
          (n >= 3 && (buf_byte(buf, 2) & 255) != 72) ? 0 :
          ((n >= 4 && (buf_byte(buf, 3) & 255) != 72) ? 0 :
          ((n >= 5 && (buf_byte(buf, 4) & 255) != 0) ? 0 :
          ((n >= 6 && (buf_byte(buf, 5) & 255) != 0) ? 0 :
          ((n >= 7 && (buf_byte(buf, 6) & 255) != 0) ? 0 :
          ((n >= 8 && (buf_byte(buf, 7) & 255) != 0) ? 0 : 1)))))
        ) : (
          (b0 == 71 && b1 == 83) ? (
            (n >= 3 && (buf_byte(buf, 2) & 255) != 67) ? 0 :
            ((n >= 4 && (buf_byte(buf, 3) & 255) != 65) ? 0 :
            ((n >= 5 && (buf_byte(buf, 4) & 255) != 83) ? 0 :
            ((n >= 6 && (buf_byte(buf, 5) & 255) != 81 && (buf_byte(buf, 5) & 255) != 76) ? 0 :
            ((n >= 7 && !(((buf_byte(buf, 5) & 255) == 81 && (buf_byte(buf, 6) & 255) == 49) || ((buf_byte(buf, 5) & 255) == 76 && ((buf_byte(buf, 6) & 255) == 49 || (buf_byte(buf, 6) & 255) == 50)))) ? 0 :
            ((n >= 8 && (buf_byte(buf, 7) & 255) != 0) ? 0 : 1)))))
          ) : 0
        )
      )
    )
  );

/// Loop server engine helper: mesh d read req (unix remainder timeout capped to min(tmo_ms, 500), fail closed on bad partial prefix).
effect(mmap, net_tcp, read) fn ge_mesh_d_read_req(mem:int, afd:int, is_unix:int, req_u:int, u_n:int, req_f:int) -> int =
  let tmo_ms = ge_get_u64_le(mem, 124088) in
  is_unix == 1 ? (
    u_n <= 0 ? 0 : (
      let cp_n = u_n > 32 ? 32 : u_n in let _c0 = ge_put_u64_le(mem, 121608, req_f) in let _c1 = ge_put_u64_le(mem, 121616, req_u) in let _cp = iterate(gsa_copy_req_step, cp_n, 0, mem + 121608 + ((_c0 + _c1) & 0)) in
      ge_mesh_d_hdr_prefix_ok(req_f + (_cp & 0), cp_n) == 0 ? 0 : (
        let rtmo = tmo_ms > 500 ? 500 : tmo_ms in
        cp_n < 32 ? (cp_n + ge_s02_read_exact_timed(afd, req_f + cp_n, 32 - cp_n, rtmo, mem + 78600)) : cp_n
      )
    )
  ) : ge_s02_read_exact_timed(afd, req_f, 32, tmo_ms, mem + 78600);

// === Embedded PQC-Only SHAKE256 CAS Fetch Handler (GSCASQ1/GSCASR1) ===
/// Swarm-loop codec/protocol helper: ub.
effect(mmap) fn gsc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Swarm-loop codec/protocol helper: sb.
effect(mmap) fn gsc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;
/// Swarm-loop codec/protocol helper: pk64 put.
effect(mmap) fn gsc_pk64_put(b:int, off:int, v:int) -> int = buf_set_u64(b, off, v) & 0;
/// Swarm-loop codec/protocol helper: rotl64.
effect(mmap) fn gsc_rotl64(x:int, n:int) -> int = n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// Swarm-loop codec/protocol helper: pk init rc.
effect(mmap) fn gsc_pk_init_rc(kb:int) -> int =
  let _0 = buf_set_u64(kb, 440, 1) + buf_set_u64(kb, 448, 32898) +
           buf_set_u64(kb, 456, -9223372036854742902) + buf_set_u64(kb, 464, -9223372034707259392) +
           buf_set_u64(kb, 472, 32907) + buf_set_u64(kb, 480, 2147483649) in
  let _1 = buf_set_u64(kb, 488, -9223372034707259263) + buf_set_u64(kb, 496, -9223372036854743031) +
           buf_set_u64(kb, 504, 138) + buf_set_u64(kb, 512, 136) +
           buf_set_u64(kb, 520, 2147516425) + buf_set_u64(kb, 528, 2147483658) in
  let _2 = buf_set_u64(kb, 536, 2147516555) + buf_set_u64(kb, 544, -9223372036854775669) +
           buf_set_u64(kb, 552, -9223372036854742903) + buf_set_u64(kb, 560, -9223372036854743037) +
           buf_set_u64(kb, 568, -9223372036854743038) + buf_set_u64(kb, 576, -9223372036854775680) in
  let _3 = buf_set_u64(kb, 584, 32778) + buf_set_u64(kb, 592, -9223372034707292150) +
           buf_set_u64(kb, 600, -9223372034707259263) + buf_set_u64(kb, 608, -9223372036854742912) +
           buf_set_u64(kb, 616, 2147483649) + buf_set_u64(kb, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3) & 0;

/// Swarm-loop codec/protocol helper: pk zero a.
effect(mmap) fn gsc_pk_zero_a(acc:int, i:int, kb:int) -> int = acc + buf_set_u64(kb, i * 8, 0);

/// Swarm-loop codec/protocol helper: pk round step.
effect(mmap) fn gsc_pk_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in let d0 = c4 ^ gsc_rotl64(c1, 1) in let d1 = c0 ^ gsc_rotl64(c2, 1) in let d2 = c1 ^ gsc_rotl64(c3, 1) in
  let d3 = c2 ^ gsc_rotl64(c4, 1) in let d4 = c3 ^ gsc_rotl64(c0, 1) in
  let z0 = buf_set_u64(kb, 240, buf_u64(kb, 0) ^ d0) +
           buf_set_u64(kb, 320, gsc_rotl64(buf_u64(kb, 8) ^ d1, 1)) +
           buf_set_u64(kb, 400, gsc_rotl64(buf_u64(kb, 16) ^ d2, 62)) +
           buf_set_u64(kb, 280, gsc_rotl64(buf_u64(kb, 24) ^ d3, 28)) +
           buf_set_u64(kb, 360, gsc_rotl64(buf_u64(kb, 32) ^ d4, 27)) +
           buf_set_u64(kb, 368, gsc_rotl64(buf_u64(kb, 40) ^ d0, 36)) +
           buf_set_u64(kb, 248, gsc_rotl64(buf_u64(kb, 48) ^ d1, 44)) +
           buf_set_u64(kb, 328, gsc_rotl64(buf_u64(kb, 56) ^ d2, 6)) +
           buf_set_u64(kb, 408, gsc_rotl64(buf_u64(kb, 64) ^ d3, 55)) +
           buf_set_u64(kb, 288, gsc_rotl64(buf_u64(kb, 72) ^ d4, 20)) +
           buf_set_u64(kb, 296, gsc_rotl64(buf_u64(kb, 80) ^ d0, 3)) +
           buf_set_u64(kb, 376, gsc_rotl64(buf_u64(kb, 88) ^ d1, 10)) +
           buf_set_u64(kb, 256, gsc_rotl64(buf_u64(kb, 96) ^ d2, 43)) +
           buf_set_u64(kb, 336, gsc_rotl64(buf_u64(kb, 104) ^ d3, 25)) +
           buf_set_u64(kb, 416, gsc_rotl64(buf_u64(kb, 112) ^ d4, 39)) +
           buf_set_u64(kb, 424, gsc_rotl64(buf_u64(kb, 120) ^ d0, 41)) +
           buf_set_u64(kb, 304, gsc_rotl64(buf_u64(kb, 128) ^ d1, 45)) +
           buf_set_u64(kb, 384, gsc_rotl64(buf_u64(kb, 136) ^ d2, 15)) +
           buf_set_u64(kb, 264, gsc_rotl64(buf_u64(kb, 144) ^ d3, 21)) +
           buf_set_u64(kb, 344, gsc_rotl64(buf_u64(kb, 152) ^ d4, 8)) +
           buf_set_u64(kb, 352, gsc_rotl64(buf_u64(kb, 160) ^ d0, 18)) +
           buf_set_u64(kb, 432, gsc_rotl64(buf_u64(kb, 168) ^ d1, 2)) +
           buf_set_u64(kb, 312, gsc_rotl64(buf_u64(kb, 176) ^ d2, 61)) +
           buf_set_u64(kb, 392, gsc_rotl64(buf_u64(kb, 184) ^ d3, 56)) +
           buf_set_u64(kb, 272, gsc_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let k2 = kb + (z0 & 0) in let t0 = buf_u64(k2, 240) in let t1 = buf_u64(k2, 248) in let t2 = buf_u64(k2, 256) in let t3 = buf_u64(k2, 264) in let t4 = buf_u64(k2, 272) in
  let z1 = buf_set_u64(k2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(k2, 440 + r * 8)) +
           buf_set_u64(k2, 8,  t1 ^ ((t2 ^ -1) & t3)) + buf_set_u64(k2, 16, t2 ^ ((t3 ^ -1) & t4)) +
           buf_set_u64(k2, 24, t3 ^ ((t4 ^ -1) & t0)) + buf_set_u64(k2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(k2, 280) in let u1 = buf_u64(k2, 288) in let u2 = buf_u64(k2, 296) in let u3 = buf_u64(k2, 304) in let u4 = buf_u64(k2, 312) in
  let z2 = buf_set_u64(k2, 40, u0 ^ ((u1 ^ -1) & u2)) + buf_set_u64(k2, 48, u1 ^ ((u2 ^ -1) & u3)) +
           buf_set_u64(k2, 56, u2 ^ ((u3 ^ -1) & u4)) + buf_set_u64(k2, 64, u3 ^ ((u4 ^ -1) & u0)) +
           buf_set_u64(k2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(k2, 320) in let v1 = buf_u64(k2, 328) in let v2 = buf_u64(k2, 336) in let v3 = buf_u64(k2, 344) in let v4 = buf_u64(k2, 352) in
  let z3 = buf_set_u64(k2, 80, v0 ^ ((v1 ^ -1) & v2)) + buf_set_u64(k2, 88, v1 ^ ((v2 ^ -1) & v3)) +
           buf_set_u64(k2, 96, v2 ^ ((v3 ^ -1) & v4)) + buf_set_u64(k2, 104, v3 ^ ((v4 ^ -1) & v0)) +
           buf_set_u64(k2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(k2, 360) in let w1 = buf_u64(k2, 368) in let w2 = buf_u64(k2, 376) in let w3 = buf_u64(k2, 384) in let w4 = buf_u64(k2, 392) in
  let z4 = buf_set_u64(k2, 120, w0 ^ ((w1 ^ -1) & w2)) + buf_set_u64(k2, 128, w1 ^ ((w2 ^ -1) & w3)) +
           buf_set_u64(k2, 136, w2 ^ ((w3 ^ -1) & w4)) + buf_set_u64(k2, 144, w3 ^ ((w4 ^ -1) & w0)) +
           buf_set_u64(k2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(k2, 400) in let y1 = buf_u64(k2, 408) in let y2 = buf_u64(k2, 416) in let y3 = buf_u64(k2, 424) in let y4 = buf_u64(k2, 432) in
  let z5 = buf_set_u64(k2, 160, y0 ^ ((y1 ^ -1) & y2)) + buf_set_u64(k2, 168, y1 ^ ((y2 ^ -1) & y3)) +
           buf_set_u64(k2, 176, y2 ^ ((y3 ^ -1) & y4)) + buf_set_u64(k2, 184, y3 ^ ((y4 ^ -1) & y0)) +
           buf_set_u64(k2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((z1 + z2 + z3 + z4 + z5) & 0);

/// Swarm-loop codec/protocol helper: pk keccak f.
effect(mmap) fn gsc_pk_keccak_f(kb:int) -> int = iterate(gsc_pk_round_step, 24, 0, kb);

/// Swarm-loop codec/protocol helper: pk xor 136 step.
effect(mmap) fn gsc_pk_xor_136_step(acc:int, i:int, ctx:int) -> int =
  let kb = ge_get_u64_le(ctx, 0) in let src = ge_get_u64_le(ctx, 8) in
  acc + buf_set_u64(kb, i * 8, buf_u64(kb, i * 8) ^ buf_u64(src, i * 8));

/// Swarm-loop codec/protocol helper: pk abs block step.
effect(mmap) fn gsc_pk_abs_block_step(pos:int, i:int, ctx:int) -> int =
  let kb = ge_get_u64_le(ctx, 0) in let base = ge_get_u64_le(ctx, 8) in let len = ge_get_u64_le(ctx, 16) in
  (len - pos) < 136 ? pos : (
    let _u = ge_put_u64_le(ctx, 24, kb) + ge_put_u64_le(ctx, 32, base + pos) in let _x = iterate(gsc_pk_xor_136_step, 17, 0 + (_u & 0), ctx + 24) in let _f = gsc_pk_keccak_f(kb) in
    pos + 136 + ((_x + _f) & 0)
  );

/// Swarm-loop codec/protocol helper: pk xor tail step.
effect(mmap) fn gsc_pk_xor_tail_step(acc:int, i:int, ctx:int) -> int =
  let kb = ge_get_u64_le(ctx, 0) in let src = ge_get_u64_le(ctx, 8) in
  acc + gsc_sb(kb, i, gsc_ub(kb, i) ^ gsc_ub(src, i));

/// Swarm-loop codec/protocol helper: pk out32 step.
effect(mmap) fn gsc_pk_out32_step(acc:int, i:int, ctx:int) -> int =
  let kb = ge_get_u64_le(ctx, 0) in let dst = ge_get_u64_le(ctx, 8) in
  acc + gsc_sb(dst, i, gsc_ub(kb, i));

/// Swarm-loop codec/protocol helper: shake256 32.
effect(mmap) fn gsc_shake256_32(cm:int, src:int, len:int, dst:int) -> int =
  let kb = cm + 4096 in let ctx = cm + 5120 in let _z = iterate(gsc_pk_zero_a, 25, 0, kb) in let _c = ge_put_u64_le(ctx, 0, kb) + ge_put_u64_le(ctx, 8, src) + ge_put_u64_le(ctx, 16, len) in
  let nblk = len / 136 in let pos = nblk > 0 ? iterate(gsc_pk_abs_block_step, nblk, 0 + ((_z + _c) & 0), ctx) : ((_z + _c) & 0) in
  let rem = len - pos in let _t0 = ge_put_u64_le(ctx, 0, kb) + ge_put_u64_le(ctx, 8, src + pos) in
  let _t1 = rem > 0 ? iterate(gsc_pk_xor_tail_step, rem, 0 + (_t0 & 0), ctx) : (_t0 & 0) in let _p0 = gsc_sb(kb, rem, gsc_ub(kb, rem) ^ 31) in
  let _p1 = gsc_sb(kb, 135, gsc_ub(kb, 135) ^ 128) in let _f = gsc_pk_keccak_f(kb + ((_t1 + _p0 + _p1) & 0)) in let _o0 = ge_put_u64_le(ctx, 0, kb) + ge_put_u64_le(ctx, 8, dst) in
  iterate(gsc_pk_out32_step, 32, 0 + ((_f + _o0) & 0), ctx) & 0;

/// Swarm-loop codec/protocol helper: copy step.
effect(mmap) fn gsc_copy_step(acc:int, i:int, ctx:int) -> int =
  let s = ge_get_u64_le(ctx, 0) in let d = ge_get_u64_le(ctx, 8) in
  acc + gsc_sb(d, i, gsc_ub(s, i));

/// Swarm-loop codec/protocol helper: copy b.
effect(mmap) fn gsc_copy_b(ctx:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let _u = ge_put_u64_le(ctx, 0, src) + ge_put_u64_le(ctx, 8, dst) in
    iterate(gsc_copy_step, n, 0 + (_u & 0), ctx) & 0
  );

/// Swarm-loop codec/protocol helper: compute pqc tag.
effect(mmap) fn gsc_compute_pqc_tag(cm:int, k_eff:int, size:int, key_hex:int, elf_shake:int, dst:int) -> int =
  let mb = cm + 5376 in let cp = cm + 5568 in let _0 = gsc_copy_b(cp, mb, k_eff, 32) in
  let _1 = buf_set_u64(mb, 32, 13881691877888839) & 0 in
  let _2 = ge_put_u64_le(mb, 40, size) in let _3 = gsc_copy_b(cp, mb + 48, key_hex, 32) in let _4 = gsc_copy_b(cp, mb + 80, elf_shake, 32) in
  gsc_shake256_32(cm, mb + ((_0 + _1 + _2 + _3 + _4) & 0), 112, dst);

/// Swarm-loop codec/protocol helper: is hex32 step.
effect(mmap) fn gsc_is_hex32_step(acc:int, i:int, p:int) -> int =
  let c = gsc_ub(p, i) in let ok = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0 in
  (acc == 1 && ok == 1) ? 1 : 0;

/// Swarm-loop codec/protocol helper: is hex32.
effect(mmap) fn gsc_is_hex32(p:int) -> int = iterate(gsc_is_hex32_step, 32, 1, p);

/// Swarm-loop codec/protocol helper: eq q magic.
effect(mmap) fn gsc_eq_q_magic(p:int) -> int =
  buf_u64(p, 0) == 13881691877888839 ? 1 : 0;

/// Swarm-loop codec/protocol helper: eq l magic.
effect(mmap) fn gsc_eq_l_magic(p:int) -> int =
  buf_u64(p, 0) == 13876194319749959 ? 1 : 0;

/// Swarm-loop codec/protocol helper: eq l2 magic.
effect(mmap) fn gsc_eq_l2_magic(p:int) -> int =
  buf_u64(p, 0) == 14157669296460615 ? 1 : 0;

/// Swarm-loop codec/protocol helper: put keys path.
effect(mmap) fn gsc_put_keys_path(dst:int) -> int =
  let p = gsa_emit_pack8(dst, 0, 7091318039309809199, 8) in let p = gsa_emit_pack8(dst, p, 8314035442302543663, 8) in let p = gsa_emit_pack8(dst, p, 7307985824928854829, 8) in let p = gsa_emit_pack8(dst, p, 29561, 2) in
  gsa_emit_b(dst, p, 0) & 0;

/// Swarm-loop codec/protocol helper: handle cas list.
effect(mmap, fs_ro, read, write, close) fn gsc_handle_cas_list(mem:int, afd:int) -> int =
  let cm = gsc_get_cmem(mem) in
  cm == 0 ? 0 : (
    let path = cm + 6144 in let _pp = gsc_put_keys_path(path) in let buf = cm + 16384 in let raw = gsc_read_file_all(cm, path + (_pp & 0), buf, 8448) in let sz = raw < 0 ? 0 : raw in let hdr = cm + 5824 in
    let _h = (buf_set_u64(hdr, 0, 13876194319749959) & 0) +
             ge_put_u64_le(hdr, 8, sz) in
    let w1 = ge_s02_write_all(afd, hdr, 16, mem + 78500) + (_h & 0) in let w2 = sz > 0 ? ge_s02_write_all(afd, buf, sz, mem + 78500) : 0 in
    (w1 + w2) & 0
  );

/// Swarm-loop codec/protocol helper: handle cas list auth.
effect(mmap, fs_ro, read, write, close) fn gsc_handle_cas_list_auth(mem:int, afd:int) -> int =
  let cm = gsc_get_cmem(mem) in
  cm == 0 ? 0 : (
    let kf = gsc_load_k_eff(cm) in
    kf != 0 ? 0 : (
      let path = cm + 6144 in let _pp = gsc_put_keys_path(path) in let buf = cm + 16384 in let raw = gsc_read_file_all(cm, path + (_pp & 0), buf, 8448) in let sz = raw < 0 ? 0 : raw in let mb = cm + 32768 in
      let cp = cm + 5568 in let _m0 = gsc_copy_b(cp, mb, cm + 6016, 32) in
      let _m1 = (buf_set_u64(mb, 32, 14157669296460615) & 0) +
                ge_put_u64_le(mb, 40, sz) in
      let _m2 = sz > 0 ? gsc_copy_b(cp, mb + 48, buf, sz) : 0 in let hdr = cm + 5824 in
      let _h0 = (buf_set_u64(hdr, 0, 14157669296460615) & 0) +
                ge_put_u64_le(hdr, 8, sz) in
      let _tg = gsc_shake256_32(cm, mb + ((_m0 + _m1 + _m2) & 0), 48 + sz, hdr + 16) in let w1 = ge_s02_write_all(afd, hdr, 48, mem + 78500) + ((_h0 + _tg) & 0) in
      let w2 = sz > 0 ? ge_s02_write_all(afd, buf, sz, mem + 78500) : 0 in
      (w1 + w2) & 0
    )
  );

/// Swarm-loop codec/protocol helper: write r magic.
effect(mmap) fn gsc_write_r_magic(p:int) -> int =
  buf_set_u64(p, 0, 13882791389516615) & 0;

/// Swarm-loop codec/protocol helper: is valid elf64.
effect(mmap) fn gsc_is_valid_elf64(buf:int, sz:int) -> int =
  (sz >= 120 && sz <= 1048576 && gsc_ub(buf, 0) == 127 && gsc_ub(buf, 1) == 69 &&
   gsc_ub(buf, 2) == 76 && gsc_ub(buf, 3) == 70 && gsc_ub(buf, 4) == 2) ? 1 : 0;

/// Swarm-loop codec/protocol helper: read file step.
effect(mmap, fs_ro, read) fn gsc_read_file_step(acc:int, i:int, ctx:int) -> int =
  acc < 0 ? acc :
  gsc_ub(ctx, 24) != 0 ? acc :
  let fd = ge_get_u64_le(ctx, 0) in let dst = ge_get_u64_le(ctx, 8) in let cap = ge_get_u64_le(ctx, 16) in let rem = cap - acc in
  rem <= 0 ? (let _d = gsc_sb(ctx, 24, 1) in acc + (_d & 0)) :
  let ch = rem > 65536 ? 65536 : rem in let n = sys_read(fd, dst + acc, ch) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = gsc_sb(ctx, 24, 1) in acc + (_d & 0)) :
  n > ch ? (let _d = gsc_sb(ctx, 24, 1) in acc + (_d & 0)) :
  acc + n;

/// Swarm-loop codec/protocol helper: read file all.
effect(mmap, fs_ro, read, close) fn gsc_read_file_all(cm:int, path:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = cm + 5568 in let _u = ge_put_u64_le(ctx, 0, fd) + ge_put_u64_le(ctx, 8, dst) + ge_put_u64_le(ctx, 16, cap) + gsc_sb(ctx, 24, 0) in
    let n = iterate(gsc_read_file_step, 32, 0 + (_u & 0), ctx) in let cl = sys_close(fd) in
    n + (cl & 0)
  );

/// Swarm-loop codec/protocol helper: put cas path.
effect(mmap) fn gsc_put_cas_path(dst:int, key_hex:int, cp:int) -> int =
  let p = gsa_emit_pack8(dst, 0, 7091318039309809199, 8) in let p = gsa_emit_pack8(dst, p, 8314035442302543663, 8) in let p = gsa_emit_pack8(dst, p, 47, 1) in let _k = gsc_copy_b(cp, dst + p, key_hex, 32) in
  let p2 = p + 32 in
  let _e = gsc_sb(dst, p2, 46) + gsc_sb(dst, p2 + 1, 101) +
           (buf_set_u64(dst, p2 + 2, 26220) & 0) in
  (_k + _e) & 0;

/// Swarm-loop codec/protocol helper: put key path.
effect(mmap) fn gsc_put_key_path(dst:int, use_auth:int) -> int =
  let p = gsa_emit_pack8(dst, 0, 7091318039309809199, 8) in let p = gsa_emit_pack8(dst, p, 203548747567, 5) in
  use_auth == 0 ? (
    let p = gsa_emit_pack8(dst, p, 34169983197208931, 7) in
    gsc_sb(dst, p, 0)
  ) : (
    let p = gsa_emit_pack8(dst, p, 8747515698302186849, 8) in
    gsc_sb(dst, p, 0)
  );

/// Swarm-loop codec/protocol helper: load k eff.
effect(mmap, fs_ro, read, close) fn gsc_load_k_eff(cm:int) -> int =
  let kp = cm + 6144 in let rb = cm + 5632 in let _p0 = gsc_put_key_path(kp, 0) in let fd0 = sys_openat(0 - 100, kp + (_p0 & 0), 655360, 0) in
  let fd = fd0 >= 0 ? fd0 : (
    let _p1 = gsc_put_key_path(kp, 1) in
    sys_openat(0 - 100, kp + (_p1 & 0), 655360, 0)
  ) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, rb, 64) in let cl = sys_close(fd) in
    n <= 0 ? ((0 - 2) + (cl & 0)) : (gsc_shake256_32(cm, rb, n, cm + 6016) + (cl & 0))
  );

/// Swarm-loop codec/protocol helper: get cmem.
effect(mmap) fn gsc_get_cmem(mem:int) -> int =
  let cur = ge_get_u64_le(mem, 121624) in
  cur != 0 ? cur : (
    let cm = sys_mmap_rw(1114112) in
    cm <= 0 ? 0 : (
      let _s = ge_put_u64_le(mem, 121624, cm) in let _rk = gsc_pk_init_rc(cm + 4096) in
      cm + ((_s + _rk) & 0)
    )
  );

/// Swarm-loop codec/protocol helper: handle cas.
effect(mmap, fs_ro, read, write, close) fn gsc_handle_cas(mem:int, afd:int, req40:int) -> int =
  gsc_is_hex32(req40 + 8) != 1 ? 0 : (
    let cm = gsc_get_cmem(mem) in
    cm == 0 ? 0 : (
      let resp = cm + 5824 in let _kf = gsc_load_k_eff(cm) in
      _kf != 0 ? (
        let _h = gsc_write_r_magic(resp) + ge_put_u64_le(resp, 8, 404) + ge_put_u64_le(resp, 16, 0) in
        ge_s02_write_all(afd, resp, 104, mem + 78500) + (_h & 0)
      ) : (
        let path = cm + 6144 in let _pp = gsc_put_cas_path(path, req40 + 8, cm + 5568) in let elf_buf = cm + 16384 in let sz = gsc_read_file_all(cm, path + (_pp & 0), elf_buf, 1048576) in
        gsc_is_valid_elf64(elf_buf, sz) != 1 ? (
          let _h = gsc_write_r_magic(resp) + ge_put_u64_le(resp, 8, 404) + ge_put_u64_le(resp, 16, 0) in
          ge_s02_write_all(afd, resp, 104, mem + 78500) + (_h & 0)
        ) : (
          let _sh = gsc_shake256_32(cm, elf_buf, sz, resp + 24) in let _tg = gsc_compute_pqc_tag(cm, cm + 6016, sz, req40 + 8, resp + 24, resp + 56) in
          let _h = gsc_write_r_magic(resp) + ge_put_u64_le(resp, 8, 200) + ge_put_u64_le(resp, 16, sz) +
                   ge_put_u64_le(resp, 88, 0) + ge_put_u64_le(resp, 96, 0) in
          let _w1 = ge_s02_write_all(afd, resp, 104, mem + 78500) + ((_sh + _tg + _h) & 0) in let _w2 = ge_s02_write_all(afd, elf_buf, sz, mem + 78500) in
          (_w1 + _w2) & 0
        )
      )
    )
  );

/// Loop server engine helper: mesh d dispatch unix.
effect(mmap, net_tcp, read, write, close, fs_rw, fs_ro) fn ge_mesh_d_dispatch_unix(mem:int, afd:int, req_u:int, u_n:int) -> int =
  let is_atlas = (u_n >= 11 &&
    (buf_byte(req_u, 0) & 255) == 65 && (buf_byte(req_u, 1) & 255) == 84 &&
    (buf_byte(req_u, 2) & 255) == 76 && (buf_byte(req_u, 3) & 255) == 65 &&
    (buf_byte(req_u, 4) & 255) == 83 && (buf_byte(req_u, 5) & 255) == 95) ? 1 : 0 in
  let u_fl_rc = gsd_c_fence_lease_ok(ge_get_u64_le(mem, 1744), ge_get_u64_le(mem, 1728), ge_get_u64_le(mem, 1752), ge_get_u64_le(mem, 1736)) in
  is_atlas == 1 ? (let _ah = gsa_handle_unix(mem, afd, req_u, u_n) in let _ca = sys_close(afd) in 1 + ((_ah + _ca) & 0)) :
  ((u_n >= 8 && gsc_eq_l2_magic(req_u) == 1) ? (let _lh = gsc_handle_cas_list_auth(mem, afd) in let _ca = sys_close(afd) in 1 + ((_lh + _ca) & 0)) :
   ((u_n >= 8 && gsc_eq_l_magic(req_u) == 1) ? (u_fl_rc != 0 ? (let _ew = sys_write(afd, "ERR fence_lease\n", 16) in let _ca = sys_close(afd) in 1 + ((_ew + _ca) & 0)) : (let _lh = gsc_handle_cas_list(mem, afd) in let _ca = sys_close(afd) in 1 + ((_lh + _ca) & 0))) :
   ((u_n >= 40 && gsc_eq_q_magic(req_u) == 1) ? (u_fl_rc != 0 ? (let _ew = sys_write(afd, "ERR fence_lease\n", 16) in let _ca = sys_close(afd) in 1 + ((_ew + _ca) & 0)) : (let _ch = gsc_handle_cas(mem, afd, req_u) in let _ca = sys_close(afd) in 1 + ((_ch + _ca) & 0))) :
   ((u_n >= 8 && u_n < 40 && gsc_eq_q_magic(req_u) == 1) ?
     (u_fl_rc != 0 ? (let _ew = sys_write(afd, "ERR fence_lease\n", 16) in let _ca = sys_close(afd) in 1 + ((_ew + _ca) & 0)) :
      let req_f = mem + 118700 in
      let _c0 = ge_put_u64_le(mem, 121608, req_f) in let _c1 = ge_put_u64_le(mem, 121616, req_u) in let _cp = iterate(gsa_copy_req_step, u_n, 0, mem + 121608 + ((_c0 + _c1) & 0)) in
      let r2 = ge_s02_read_exact_timed(afd, req_f + u_n, 40 - u_n, 500, mem + 78600 + (_cp & 0)) in let _ch = r2 == (40 - u_n) ? gsc_handle_cas(mem, afd, req_f) : 0 in
      let _ca = sys_close(afd) in 1 + ((_ch + _ca) & 0)) :
   ((u_n <= 0) ? (let _ca = sys_close(afd) in 1 + (_ca & 0)) :
    (let b0 = buf_byte(req_u, 0) & 255 in
     (b0 < 71 || b0 > 74) ?
       (let _ew = sys_write(afd, "ERR bad_cmd\n", 12) in let _ok = ge_write_exact_ok(_ew, 12) in let _ca = sys_close(afd) in _ok + (_ca & 0)) :
       0))))));

/// Synchronizes dynamic fence/lease guard slots (mem+1728..1752) monotonically from leader epoch/term state.
effect(mmap) fn ge_fence_lease_sync(mem:int, epoch:int, now_ms:int, ttl_ms:int) -> int =
  let cur_ep = ge_get_u64_le(mem, 1728) in
  let next_ep = epoch >= cur_ep ? epoch : cur_ep in
  let eff_now = now_ms >= 0 ? now_ms : ge_get_u64_le(mem, 1736) in
  let exp_ms = ttl_ms > 0 ? (eff_now + ttl_ms) : ge_get_u64_le(mem, 1752) in
  let w0 = ge_put_u64_le(mem, 1728, next_ep) in
  let w1 = ge_put_u64_le(mem, 1736, eff_now) in
  let w2 = ge_put_u64_le(mem, 1744, next_ep) in
  let w3 = ge_put_u64_le(mem, 1752, exp_ms) in
  (w0 + w1 + w2 + w3) & 0;

/// Loop server engine helper: mesh d step.
effect(mmap, net_tcp, read, write, close, fs_rw, fs_ro) fn ge_mesh_d_step(done:int, i:int, dctx:int) -> int =
  done != 0 ? done :
  (let mem = ge_get_u64_le(dctx, 0) in
   let lfd = ge_get_u64_le(dctx, 8) in let ep = ge_get_u64_le(dctx, 16) in let tmo_ms = ge_get_u64_le(dctx, 64) in let ev = mem + 118640 in
   let slice_ms = tmo_ms < 250 ? tmo_ms : 250 in let n = sys_epoll_wait(ep, ev, 1, slice_ms) in
   n < 0 ? (let _e = ge_put_u64_le(dctx, 96, 95) in 2 + (_e & 0)) :
   (n == 0 ?
     (let nidle = ge_get_u64_le(mem + 120988, 0) + slice_ms in
      let _im = ge_put_u64_le(mem + 120988, 0, nidle) in
      nidle >= tmo_ms ?
        (let _e = ge_put_u64_le(dctx, 96, 95) in 2 + ((_im + _e) & 0)) :
        ((nidle >= 2000 && (nidle % 2000) == 0) ?
          (let _pp = ge_mesh_peers_autopoll(mem, dctx + (_im & 0)) in 0 + (_pp & 0)) :
          (0 + (_im & 0)))) :
   (let _ri = ge_put_u64_le(mem + 120988, 0, 0) in
    let ufd = ge_get_u64_le(dctx, 112) in let rfd = ge_get_u64_le(ev, 4) in let is_unix = (ufd >= 0 && rfd == ufd) ? 1 : 0 in let acc_fd = is_unix == 1 ? ufd : lfd in let afd = sys_accept(acc_fd, 0, 0 + (_ri & 0)) in
    afd < 0 ? 0 :
    (let req_u = mem + 121700 in
     let u_n = is_unix == 1 ? sys_read(afd, req_u, 256) : 0 in let handled_u = is_unix == 1 ? ge_mesh_d_dispatch_unix(mem, afd, req_u, u_n) : 0 in
     handled_u != 0 ? 0 :
     (let key = ge_get_u64_le(dctx, 24) in
     let node_id = ge_get_u64_le(dctx, 32) in let cur_term = ge_get_u64_le(dctx, 40) in let cur_kep = ge_get_u64_le(dctx, 48) in let alive_mask = ge_get_u64_le(dctx, 56) in
     let cur_seq = ge_get_u64_le(dctx, 72) in let cur_th = ge_get_u64_le(dctx, 80) in let req_f = mem + 118700 in let ack_f = mem + 118740 in let rr = (let _r0 = ge_put_u64_le(mem, 124088, tmo_ms) in ge_mesh_d_read_req(mem + (_r0 & 0), afd, is_unix, req_u, u_n, req_f)) in
     rr != 32 ? (let _ca = sys_close(afd) in 0 + (_ca & 0)) :
     (gsc_eq_l2_magic(req_f) == 1 ?
      (let _lh = gsc_handle_cas_list_auth(mem, afd) in
       let _ca = sys_close(afd) in 0 + ((_lh + _ca) & 0)) :
     (gsc_eq_l_magic(req_f) == 1 ?
      (let _lh = gsc_handle_cas_list(mem, afd) in
       let _ca = sys_close(afd) in 0 + ((_lh + _ca) & 0)) :
    (gsc_eq_q_magic(req_f) == 1 ?
       (let r2 = ge_s02_read_exact_timed(afd, req_f + 32, 8, tmo_ms, mem + 78600) in
        let _ch = r2 == 8 ? gsc_handle_cas(mem, afd, req_f) : 0 in
        let _ca = sys_close(afd) in 0 + ((_ch + _ca) & 0)) :
     (let magic = ge_get_u64_le(req_f, 0) in
      let r_meta = ge_get_u64_le(req_f, 8) in let r_term = ge_get_u64_le(req_f, 16) in let r_tag = ge_get_u64_le(req_f, 24) in let r_kep = (r_meta >> 16) & 65535 in
      let r_val = (r_meta >> 8) & 255 in let exp_tag = ge_s02_auth_tag(key, r_term ^ r_kep, r_meta) in let valid_m = (magic == 1212697415 || magic == 1212697416 || magic == 1212697417 || magic == 1212697418) ? 1 : 0 in
      (valid_m == 0 || r_tag != exp_tag) ?
        (let _ca = sys_close(afd) in 0 + (_ca & 0)) :
      (let qok = ge_qkr_accept(cur_term, cur_kep, r_term, r_kep, 1, ge_hb_count(alive_mask)) in
       (qok == 94 && magic != 1212697415) ? (let _ca = sys_close(afd) in 0 + (_ca & 0)) :
       (let nt = r_term >= cur_term ? r_term : cur_term in
        let nk = r_kep >= cur_kep ? r_kep : cur_kep in
        magic == 1212697415 ?
          (let eff = (r_val & 15) & alive_mask in
           let elect = ge_hb_elect(0, nt, eff) in let e_term = elect >> 4 in let e_ldr = elect & 15 in let a_meta = (node_id & 15) | ((e_ldr & 15) << 8) | ((nk & 65535) << 16) | ((cur_seq & 65535) << 32) in
           let a_tag = ge_s02_auth_tag(key, e_term ^ nk, a_meta) in let _a0 = ge_put_u64_le(ack_f, 0, 1212697415) in let _a1 = ge_put_u64_le(ack_f, 8, a_meta) in let _a2 = ge_put_u64_le(ack_f, 16, e_term) in
           let _a3 = ge_put_u64_le(ack_f, 24, a_tag) in let wa = ge_s02_write_all(afd, ack_f, 32, mem + 78500) in let _ca = sys_close(afd) in let _s0 = ge_put_u64_le(dctx, 40, e_term >= cur_term ? e_term : cur_term) in
           let _fls = ge_fence_lease_sync(mem, e_term >= cur_term ? e_term : cur_term, ge_get_u64_le(mem, 1736), tmo_ms) in let _s1 = ge_put_u64_le(dctx, 48, nk) in let _s2 = ge_put_u64_le(dctx, 88, elect) in let _s3 = ge_put_u64_le(dctx, 104, ge_get_u64_le(dctx, 104) + 64) in let _ck = ge_mesh_ckp_save(mem, key, dctx + (_fls & 0)) in
           let r_seq = (r_meta >> 32) & 65535 in let _ap = (wa == 32 && r_seq > cur_seq) ? ge_mesh_peers_autopoll(mem, dctx + ((_ca + _ck) & 0)) : 0 in
           0 + ((wa + _a0 + _a1 + _a2 + _a3 + _ca + _s0 + _s1 + _s2 + _s3 + _ck + _ap) & 0)) :
        (magic == 1212697416 ?
          (let tx = mem + 106496 in
           let flen = ge_s02_build_frame(mem, tx, cur_seq, 3, cur_th, cur_seq + 30) in let mac = ge_s02_frame_mac(mem + 118800, key, nt ^ nk, cur_seq, tx, flen) in let hdr = mem + 118860 in let _h0 = ge_put_u32_le(hdr, 0, flen) in
           let _h1 = ge_put_u64_le(hdr, 4, mac) in let _h2 = ge_put_u64_le(hdr, 12, cur_th) in let _h3 = ge_put_u64_le(hdr, 20, cur_seq) in let wh = ge_s02_write_all(afd, hdr, 28, mem + 78500) in
           let wb = wh == 28 ? ge_s02_write_all(afd, tx, flen, mem + 78500) : (0 - 1) in let _ca = sys_close(afd) in let n_th = ge_s02_apply_and_th(mem, tx, 3, cur_th) in let _s0 = ge_put_u64_le(dctx, 40, nt) in
           let _fls = ge_fence_lease_sync(mem, nt, ge_get_u64_le(mem, 1736), tmo_ms) in let _s1 = ge_put_u64_le(dctx, 48, nk) in let _s2 = ge_put_u64_le(dctx, 72, cur_seq + 3) in let _s3 = ge_put_u64_le(dctx, 80, n_th) in let _s4 = ge_put_u64_le(dctx, 104, ge_get_u64_le(dctx, 104) + flen + (_fls & 0)) in
           let _ck = ge_mesh_ckp_save(mem, key, dctx) in
           0 + ((wb + _h0 + _h1 + _h2 + _h3 + _ca + _s0 + _s1 + _s2 + _s3 + _s4 + _ck) & 0)) :
        (magic == 1212697418 ?
          (let req_seq = (r_meta >> 32) & 65535 in
           req_seq >= cur_seq ?
             (let hdr = mem + 118860 in
              let _h0 = ge_put_u32_le(hdr, 0, 0) in let _h1 = ge_put_u64_le(hdr, 4, 0) in let _h2 = ge_put_u64_le(hdr, 12, cur_th) in let _h3 = ge_put_u64_le(hdr, 20, cur_seq) in
              let _wh = ge_s02_write_all(afd, hdr, 28, mem + 78500) in let _ca = sys_close(afd) in
              0 + ((_h0 + _h1 + _h2 + _h3 + _wh + _ca) & 0)) :
             (let tx = mem + 106496 in
              let rem = cur_seq - req_seq in let rcnt = rem >= 3 ? 3 : rem in let bth = ge_mesh_th_at(mem, req_seq) in let flen = ge_s02_build_frame(mem, tx, req_seq, rcnt, bth, req_seq + 30) in
              let mac = ge_s02_frame_mac(mem + 118800, key, nt ^ nk, req_seq, tx, flen) in let hdr = mem + 118860 in let _h0 = ge_put_u32_le(hdr, 0, flen) in let _h1 = ge_put_u64_le(hdr, 4, mac) in
              let _h2 = ge_put_u64_le(hdr, 12, bth) in let _h3 = ge_put_u64_le(hdr, 20, req_seq) in let wh = ge_s02_write_all(afd, hdr, 28, mem + 78500) in let wb = wh == 28 ? ge_s02_write_all(afd, tx, flen, mem + 78500) : (0 - 1) in
              let _ca = sys_close(afd) in
              0 + ((_h0 + _h1 + _h2 + _h3 + wh + wb + _ca) & 0))) :
        (let a_tag = ge_s02_auth_tag(key, nt ^ nk, cur_seq ^ cur_th) in
         let _a0 = ge_put_u64_le(ack_f, 0, 1212697417) in let _a1 = ge_put_u64_le(ack_f, 8, cur_seq) in let _a2 = ge_put_u64_le(ack_f, 16, cur_th) in let _a3 = ge_put_u64_le(ack_f, 24, a_tag) in
         let _wa = ge_s02_write_all(afd, ack_f, 32, mem + 78500) in let _ca = sys_close(afd) in let is_stop = (r_val & 128) != 0 ? 1 : 0 in
         is_stop + ((_a0 + _a1 + _a2 + _a3 + _wa + _ca) & 0)))))))))))))));

// Unbounded flat epoch loop for mode 9 (1e9 * 1024 iterate ticks; exits only on op=3 stop or idle tmo_ms/error)
/// Loop server engine helper: mesh d epoch step.
effect(mmap, net_tcp, read, write, close, fs_rw, fs_ro) fn ge_mesh_d_epoch_step(done:int, i:int, dctx:int) -> int = done != 0 ? done : iterate(ge_mesh_d_step, 1024, 0, dctx);

/// Loop server engine helper: xnode mesh daemon.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw, fs_ro) fn ge_xnode_mesh_daemon(mem:int, req:int) -> int =
  let kbuf = mem + 115200 in let kok = ge_auth_load_key_req(mem, req, kbuf) in
  kok != 1 ? sys_exit(93) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let node_id = buf_byte(req, 1) & 15 in let port = buf_u64(req, 2) & 65535 in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let cur_term = ge_get_u64_le(req, 16) in let cur_kep = ge_get_u64_le(req, 24) in let am_raw = ge_get_u64_le(req, 32) in let alive_mask = am_raw > 0 ? (am_raw & 15) : 7 in
   let tmo_raw = ge_get_u64_le(req, 40) in let tmo_ms = tmo_raw > 0 ? tmo_raw : 30000 in let sa = mem + 118100 in let _s = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let lfd = sys_socket(2, 1, 0) in
   lfd < 0 ? sys_exit(91) :
   (let one = mem + 118132 in
    let _o = ge_put_u32_le(one, 0, 1) in let _so = sys_setsockopt(lfd, 1, 2, one, 4) in let br = sys_bind(lfd, sa, 16) in let lr = br == 0 ? sys_listen(lfd, 8) : (0 - 1) in
    lr != 0 ? (let _cl = sys_close(lfd) in sys_exit(92 + ((_s + _o + _so + _cl) & 0))) :
    (let ep = sys_epoll_create1(0) in
     ep < 0 ? (let _cl = sys_close(lfd) in sys_exit(92)) :
     (let ev = mem + 118640 in
      let _ev = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let dctx = mem + 118500 in let _d0 = ge_put_u64_le(dctx, 0, mem) in
      let _d1 = ge_put_u64_le(dctx, 8, lfd) in let _d2 = ge_put_u64_le(dctx, 16, ep) in let _d3 = ge_put_u64_le(dctx, 24, key) in let _d4 = ge_put_u64_le(dctx, 32, node_id) in
      let _d5 = ge_put_u64_le(dctx, 40, cur_term) in let _d6 = ge_put_u64_le(dctx, 48, cur_kep) in let _d7 = ge_put_u64_le(dctx, 56, alive_mask) in let _d8 = ge_put_u64_le(dctx, 64, tmo_ms) in let _fl_i = ge_fence_lease_sync(mem, cur_term, 0, tmo_ms) in
      let _d9 = ge_put_u64_le(dctx, 72, 0) in let _da = ge_put_u64_le(dctx, 80, 0) in let _db = ge_put_u64_le(dctx, 88, 0) in let bcap_raw = buf_byte(req, 8) in
      let burst_cap = (bcap_raw >= 1 && bcap_raw <= 128) ? bcap_raw : 32 in let umode = buf_byte(req, 9) == 1 ? 384 : 432 in let _aw = gsa_get_amem(mem) in
     let ufd = ge_unix_open_listen(mem, mem + 121000 + (_aw & 0), umode) in
      ufd < (0 - 1) ? (let _ce0 = sys_close(ep) in let _cl0 = sys_close(lfd) in sys_exit((0 - ufd) + ((_ce0 + _cl0) & 0))) :
      (let _ue = ufd >= 0 ? (let _uev = ge_put_epoll_ev(ev, 1, ufd) in sys_epoll_ctl(ep, 1, ufd, ev) + (_uev & 0)) : 0 in
      let _dc = ge_put_u64_le(dctx, 96, 0) in let _dd = ge_put_u64_le(dctx, 104, 0) in let _de = ge_put_u64_le(dctx, 112, ufd) in let _df = ge_put_u64_le(dctx, 120, burst_cap) in
      let ckp_rc = ge_mesh_ckp_load(mem, key, dctx + ((_ev + _ec + _ue + _d0 + _d1 + _d2 + _d3 + _d4 + _d5 + _d6 + _d7 + _d8 + _d9 + _da + _db + _dc + _dd + _de + _df) & 0)) in
      (ckp_rc == 97 || ckp_rc == 98) ?
        (let _cu0 = ufd >= 0 ? (sys_close(ufd) + (sys_unlinkat(0 - 100, mem + 121000, 0) & 0)) : 0 in
         let _ce0 = sys_close(ep) in let _cl0 = sys_close(lfd) in sys_exit(ckp_rc + ((_cu0 + _ce0 + _cl0) & 0))) :
      (let _bz = iterate(ge_mesh_backoff_zero_step, 16, 0, mem + 120700) in
      let _tz = ge_put_u64_le(mem + 120980, 0, 0) in let _iz = ge_put_u64_le(mem + 120988, 0, 0) in let st = iterate(ge_mesh_d_epoch_step, 1000000000, 0, dctx + ((_bz + _tz + _iz) & 0)) in
      let _cu = ufd >= 0 ? (sys_close(ufd) + (sys_unlinkat(0 - 100, mem + 121000, 0) & 0)) : 0 in let _ce = sys_close(ep) in let _cl = sys_close(lfd) in let err = ge_get_u64_le(dctx, 96) in
      (st == 1 && err == 0) ?
        (let em = ge_xnode_emit_ok(mem, ge_get_u64_le(dctx, 72), ge_get_u64_le(dctx, 80), ge_get_u64_le(dctx, 104)) in
         sys_exit(0 + ((_cu + _ce + _cl + em) & 0))) :
        sys_exit(err != 0 ? err : 95)))))));

/// Loop server engine helper: xnode mesh client op.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw) fn ge_xnode_mesh_client_op(mem:int, req:int) -> int =
  let kbuf = mem + 115200 in let kok = ge_auth_load_key_req(mem, req, kbuf) in
  kok != 1 ? sys_exit(93) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let node_id = buf_byte(req, 1) & 15 in let port = buf_u64(req, 2) & 65535 in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in
   let op = buf_byte(req, 8) in let cur_term = ge_get_u64_le(req, 16) in let cur_kep = ge_get_u64_le(req, 24) in let am_val = ge_get_u64_le(req, 32) in
   let tmo_raw = ge_get_u64_le(req, 40) in let tmo_ms = tmo_raw > 0 ? tmo_raw : 10000 in let magic = op == 2 ? 1212697416 : (op == 3 ? 1212697417 : 1212697415) in let sa = mem + 118100 in
   let _s = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let cfd = sys_socket(2, 1, 0) in
   cfd < 0 ? sys_exit(91) :
   (let cr = sys_connect(cfd, sa, 16) in
    cr != 0 ? (let _cc = sys_close(cfd) in sys_exit(92 + ((_s + _cc) & 0))) :
    (let req_f = mem + 118700 in
     let ack_f = mem + 118740 in let meta = (node_id & 15) | ((am_val & 255) << 8) | ((cur_kep & 65535) << 16) in let tag = ge_s02_auth_tag(key, cur_term ^ cur_kep, meta) in let _r0 = ge_put_u64_le(req_f, 0, magic) in
     let _r1 = ge_put_u64_le(req_f, 8, meta) in let _r2 = ge_put_u64_le(req_f, 16, cur_term) in let _r3 = ge_put_u64_le(req_f, 24, tag) in let wr = ge_s02_write_all(cfd, req_f, 32, mem + 78500) in
     op == 2 ?
       (let hdr = mem + 118860 in
        let rh = wr == 32 ? ge_s02_read_exact_timed(cfd, hdr, 28, tmo_ms, mem + 78600) : (0 - 1) in
        rh != 28 ? (let _cc = sys_close(cfd) in sys_exit(95 + ((_r0 + _r1 + _r2 + _r3 + _cc) & 0))) :
        (let flen = gsd_c_get_u32_le(hdr, 0) in
         let wmac = ge_get_u64_le(hdr, 4) in let base_th = ge_get_u64_le(hdr, 12) in let base_seq = ge_get_u64_le(hdr, 20) in let rbuf = mem + 98304 in
         let rf = (flen >= 48 && flen <= 4096) ? ge_s02_read_exact_timed(cfd, rbuf, flen, tmo_ms, mem + 78600) : (0 - 1) in let _cc = sys_close(cfd) in
         rf != flen ? sys_exit(95) :
         (let emac = ge_s02_frame_mac(mem + 118800, key, cur_term ^ cur_kep, base_seq, rbuf, flen) in
          wmac != emac ? sys_exit(97) :
          (let vc = ge_s02_validate(mem, rbuf, flen, base_seq, base_th) in
           vc != 0 ? sys_exit(vc) :
           (let nth = ge_s02_apply_and_th(mem, rbuf, 3, base_th) in
            let em = ge_xnode_emit_ok(mem, base_seq + 3, nth, flen) in
            sys_exit(0 + (em & 0))))))) :
       (let ra = wr == 32 ? ge_s02_read_exact_timed(cfd, ack_f, 32, tmo_ms, mem + 78600) : (0 - 1) in
        let _cc = sys_close(cfd) in
        ra != 32 ? sys_exit(95 + ((_r0 + _r1 + _r2 + _r3 + _cc) & 0)) :
        (let am = ge_get_u64_le(ack_f, 0) in
         let a1 = ge_get_u64_le(ack_f, 8) in let a2 = ge_get_u64_le(ack_f, 16) in let a3 = ge_get_u64_le(ack_f, 24) in
         op == 3 ?
           (let em = ge_xnode_emit_ok(mem, a1, a2, 64) in
            (am == 1212697417 && a3 == ge_s02_auth_tag(key, cur_term ^ cur_kep, a1 ^ a2)) ? sys_exit(0 + (em & 0)) : sys_exit(97)) :
           (let akep = (a1 >> 16) & 65535 in
            (am == 1212697415 && a3 == ge_s02_auth_tag(key, a2 ^ akep, a1)) ?
              (let em = ge_xnode_emit_ok(mem, a2, (a1 >> 8) & 15, 64) in sys_exit(0 + (em & 0))) :
              sys_exit(97)))))));

/// Loop server engine helper: xnode flag step.
effect(mmap) fn ge_xnode_flag_step(acc:int, i:int, argc:int) -> int =
  acc != 0 ? 1 :
  (i + 1 >= argc ? 0 :
    (let p = cli_argv_ptr(i + 1) in
     (p != 0 && buf_u64(p, 0) == 28539402405293357) ? 1 : 0));

/// Loop server engine helper: xnode has flag.
effect(mmap) fn ge_xnode_has_flag() -> int =
  let argc = cli_argc() in
  argc <= 1 ? 0 : iterate(ge_xnode_flag_step, argc - 1, 0, argc);

/// Loop server engine helper: xnode maybe run.
effect(mmap, net_tcp, read, write, close, exit_group, fs_rw, proc, fs_ro) fn ge_xnode_maybe_run(mem:int) -> int =
  let pbuf = mem + 115000 in let _ps = ge_xnode_write_state_req_path(pbuf) in let fd_s = sys_openat(0 - 100, pbuf, 655360, 0) in let _pf = fd_s < 0 ? ge_xnode_write_req_path(pbuf) : 0 in
  let fd = fd_s >= 0 ? fd_s : sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (0 + ((_ps + _pf) & 0)) :
  (let req = mem + 120000 in
   let _z0 = buf_set_byte(req, 48, 0) in let _z1 = buf_set_byte(req, 176, 0) in let _z2 = buf_set_byte(req, 304, 0) in let upath = mem + 121000 in
   let _z3 = buf_set_byte(upath, 0, 0) in let _z4 = buf_set_byte(upath, 108, 0) in let n = sys_read(fd, req, 432) in let n_ext = n == 432 ? sys_read(fd, upath, 108) : 0 in
   let _zu = (n_ext > 0 && n_ext <= 108) ? buf_set_byte(upath, n_ext, 0) : buf_set_byte(upath, 0, 0) in let _c = sys_close(fd) in
   n < 48 ? sys_exit(90 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _zu) & 0)) :
   (let mode = buf_byte(req, 0) in
    mode == 1 ? ge_xnode_primary(mem, req) :
    (mode == 2 ? ge_xnode_replica(mem, req) :
     (mode == 3 ? ge_xnode_primary_stream(mem, req) :
      (mode == 4 ? ge_xnode_replica_stream(mem, req) :
       (mode == 5 ? ge_xnode_auth_primary_stream(mem, req) :
        (mode == 6 ? ge_xnode_auth_replica_stream(mem, req) :
         (mode == 7 ? ge_xnode_mesh_hb_server(mem, req) :
          (mode == 8 ? ge_xnode_mesh_hb_client(mem, req) :
           (mode == 9 ? ge_xnode_mesh_daemon(mem, req) :
            (mode == 10 ? ge_xnode_mesh_client_op(mem, req) : (mode == 11 ? ge_xnode_etm_primary_stream(mem, req) : (mode == 12 ? ge_xnode_etm_replica_stream(mem, req) : sys_exit(90))))))))))))));


// ============================================================
// Authenticated GSSNAP02 Streaming + 1->2 Quorum/Failover (qau=1)
// ============================================================

/// Loop server engine helper: s02 mix64.
effect(mmap) fn ge_s02_mix64(x:int) -> int =
  let z0 = (x ^ (x >> 30)) * 0 - 0 in let a = (x ^ ((x >> 30) & 17179869183)) in let b = a * 2654435761 in let c = (b ^ ((b >> 27) & 137438953471)) in let d = c * 2246822519 in
  (d ^ ((d >> 31) & 8589934591)) + (z0 & 0);

// mac ctx at mctx: [0]=buf [8]=len [16]=acc
/// Loop server engine helper: s02 mac byte step.
fn ge_s02_mac_byte_step(acc:int, i:int, mctx:int) -> int =
  let len = ge_get_u64_le(mctx, 8) in
  i >= len ? acc :
  (let b = buf_byte(ge_get_u64_le(mctx, 0), i) in
   ge_s02_mix64(acc ^ (b + (i * 131) + 17)));

/// Loop server engine helper: s02 auth tag.
fn ge_s02_auth_tag(key:int, challenge:int, state_val:int) -> int = ge_s02_mix64(ge_s02_mix64(key ^ challenge) ^ (state_val + 9973));

/// Compute the S02 authenticated stream frame MAC.
fn ge_s02_frame_mac(mctx:int, key:int, challenge:int, seq:int, buf:int, blen:int) -> int =
  let _m0 = ge_put_u64_le(mctx, 0, buf) in let _m1 = ge_put_u64_le(mctx, 8, blen) in let seed = ge_s02_mix64(key ^ challenge ^ (seq * 6364136223846793005)) in
  iterate(ge_s02_mac_byte_step, 4096, seed + ((_m0 + _m1) & 0), mctx);

// Authenticated streaming primary step
// sctx at mem + 116100: [0]=mem [8]=afd [16]=cur_seq [24]=cur_th [32]=target_seq [40]=rcnt [48]=tot_b [56]=err [64]=tmo_ms [72]=key [80]=chal [88]=tamper_mac
/// Execute one primary-node authenticated replication stream step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_astream_prim_step(done:int, i:int, sctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(sctx, 16) in
   let tgt_seq = ge_get_u64_le(sctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(sctx, 0) in
    let afd = ge_get_u64_le(sctx, 8) in let cur_th = ge_get_u64_le(sctx, 24) in let rcnt = ge_get_u64_le(sctx, 40) in let tot_b = ge_get_u64_le(sctx, 48) in
    let tmo_ms = ge_get_u64_le(sctx, 64) in let key = ge_get_u64_le(sctx, 72) in let chal = ge_get_u64_le(sctx, 80) in let tmac = ge_get_u64_le(sctx, 88) in
    let tx = mem + 106496 in let tlen = ge_s02_build_frame(mem, tx, cur_seq, rcnt, cur_th, cur_seq) in
    let next_th = ge_s02_apply_and_th(mem, tx, rcnt, cur_th) in let mac = ge_s02_frame_mac(mem + 116400, key, chal, cur_seq, tx, tlen) in let wire_mac = (tmac == 1 && i == 0) ? (mac ^ 1) : mac in let hdr = mem + 116220 in
    let _hl = ge_put_u32_le(hdr, 0, tlen) in let _hm = ge_put_u64_le(hdr, 4, wire_mac) in let wctx = mem + 78500 in let wh = ge_s02_write_all(afd, hdr, 12, wctx) in
    let wb = wh == 12 ? ge_s02_write_all(afd, tx, tlen, wctx) : (0 - 1) in let ack = mem + 116240 in let ra = wb == tlen ? ge_s02_read_exact_timed(afd, ack, 8, tmo_ms, mem + 78600) : (0 - 1) in
    let ok_ack = (ra == 8 && gsd_c_get_u32_le(ack, 0) == 0 && gsd_c_get_u32_le(ack, 4) == (cur_seq + rcnt)) ? 1 : 0 in
    ok_ack == 0 ? (let _e = ge_put_u64_le(sctx, 56, 96) in 2 + (_e & 0)) :
    (let _s1 = ge_put_u64_le(sctx, 16, cur_seq + rcnt) in
     let _s2 = ge_put_u64_le(sctx, 24, next_th) in let _s3 = ge_put_u64_le(sctx, 48, tot_b + tlen) in
     0 + ((_hl + _hm + _s1 + _s2 + _s3) & 0))));

// Authenticated streaming replica step
// rctx at mem + 116500: [0]=mem [8]=cfd [16]=cur_seq [24]=cur_th [32]=target_seq [40]=tot_b [48]=err [56]=tmo_ms [64]=key [72]=chal
/// Execute one replica-node authenticated replication stream step.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_astream_rep_step(done:int, i:int, rctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(rctx, 16) in
   let tgt_seq = ge_get_u64_le(rctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(rctx, 0) in
    let cfd = ge_get_u64_le(rctx, 8) in let cur_th = ge_get_u64_le(rctx, 24) in let tot_b = ge_get_u64_le(rctx, 40) in let tmo_ms = ge_get_u64_le(rctx, 56) in
    let key = ge_get_u64_le(rctx, 64) in let chal = ge_get_u64_le(rctx, 72) in let hdr = mem + 116620 in let rh = ge_s02_read_exact_timed(cfd, hdr, 12, tmo_ms, mem + 78600) in
    rh != 12 ? (let _e = ge_put_u64_le(rctx, 48, rh == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
    (let flen = gsd_c_get_u32_le(hdr, 0) in
     let wire_mac = ge_get_u64_le(hdr, 4) in
     (flen < 48 || flen > 4096) ? (let _e = ge_put_u64_le(rctx, 48, 6) in 2 + (_e & 0)) :
     (let rbuf = mem + 98304 in
      let rf = ge_s02_read_exact_timed(cfd, rbuf, flen, tmo_ms, mem + 78600) in
      rf != flen ? (let _e = ge_put_u64_le(rctx, 48, rf == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
      (let exp_mac = ge_s02_frame_mac(mem + 116700, key, chal, cur_seq, rbuf, flen) in
       wire_mac != exp_mac ? (let _e = ge_put_u64_le(rctx, 48, 97) in 2 + (_e & 0)) :
       (let rc = ge_s02_validate(mem, rbuf, flen, cur_seq, cur_th) in
        rc != 0 ? (let _e = ge_put_u64_le(rctx, 48, rc) in 2 + (_e & 0)) :
        (let rcnt = ge_get_u64_le(rbuf, 24) in
         let next_seq = cur_seq + rcnt in let next_th = ge_s02_apply_and_th(mem, rbuf, rcnt, cur_th) in let ack = mem + 116640 in let _a0 = ge_put_u32_le(ack, 0, 0) in
         let _a1 = ge_put_u32_le(ack, 4, next_seq) in let wa = ge_s02_write_all(cfd, ack, 8, mem + 78500) in
         wa != 8 ? (let _e = ge_put_u64_le(rctx, 48, 96) in 2 + (_e & 0)) :
         (let _s1 = ge_put_u64_le(rctx, 16, next_seq) in
          let _s2 = ge_put_u64_le(rctx, 24, next_th) in let _s3 = ge_put_u64_le(rctx, 40, tot_b + flen) in
          0 + ((_a0 + _a1 + _s1 + _s2 + _s3) & 0)))))))));

// One authenticated session on an accepted fd (server side)
/// Serve authenticated replication stream frames from the primary node.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_astream_prim_serve(mem:int, afd:int, key:int, chal:int, target_seq:int, out_bytes:int) -> int =
  let rcnt = ge_get_u64_le(mem, 124096) in let tmac = ge_get_u64_le(mem, 124104) in
  let cbuf = mem + 116300 in let _c0 = ge_put_u64_le(cbuf, 0, chal) in let wc = ge_s02_write_all(afd, cbuf, 8, mem + 78500) in let hbuf = mem + 116316 in
  let rh = wc == 8 ? ge_s02_read_exact_timed(afd, hbuf, 24, 2000, mem + 78600) : (0 - 1) in
  rh != 24 ? (let _e = ge_put_u64_le(out_bytes, 0, 0) in 94 + ((_c0 + _e) & 0)) :
  (let sseq = ge_get_u64_le(hbuf, 0) in
   let sth = ge_get_u64_le(hbuf, 8) in let rtag = ge_get_u64_le(hbuf, 16) in let etag = ge_s02_auth_tag(key, chal, sseq ^ sth) in
   rtag != etag ? (let _e = ge_put_u64_le(out_bytes, 0, 0) in 94 + (_e & 0)) :
   (let pctx = mem + 116100 in
    let _p0 = ge_put_u64_le(pctx, 0, mem) in let _p1 = ge_put_u64_le(pctx, 8, afd) in let _p2 = ge_put_u64_le(pctx, 16, sseq) in let _p3 = ge_put_u64_le(pctx, 24, sth) in
    let _p4 = ge_put_u64_le(pctx, 32, target_seq) in let _p5 = ge_put_u64_le(pctx, 40, rcnt) in let _p6 = ge_put_u64_le(pctx, 48, 0) in let _p7 = ge_put_u64_le(pctx, 56, 0) in
    let _p8 = ge_put_u64_le(pctx, 64, 2000) in let _p9 = ge_put_u64_le(pctx, 72, key) in let _pa = ge_put_u64_le(pctx, 80, chal) in let _pb = ge_put_u64_le(pctx, 88, tmac) in
    let st = iterate(ge_astream_prim_step, 16, 0, pctx + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _pa + _pb) & 0)) in let tot = ge_get_u64_le(pctx, 48) in let _ob = ge_put_u64_le(out_bytes, 0, tot) in
    let _oth = ge_put_u64_le(out_bytes, 8, ge_get_u64_le(pctx, 24)) in
    (st == 1 && ge_get_u64_le(pctx, 56) == 0) ? (0 + ((_ob + _oth) & 0)) : 96));

// One authenticated replica session over TCP loopback
/// Run the authenticated replication stream consumer on a replica node.
effect(mmap, net_tcp, read, write, close, fs_rw) fn ge_astream_rep_run(mem:int, sa:int, key:int, sseq:int, sth:int, out_res:int) -> int =
  let target_seq = ge_get_u64_le(mem, 124112) in
  let cfd = sys_socket(2, 1, 0) in
  cfd < 0 ? 91 :
  (let cr = sys_connect(cfd, sa, 16) in
   cr != 0 ? (let _cc = sys_close(cfd) in 92) :
   (let cbuf = mem + 116800 in
    let rc = ge_s02_read_exact_timed(cfd, cbuf, 8, 2000, mem + 78600) in
    rc != 8 ? (let _cc = sys_close(cfd) in 94) :
    (let chal = ge_get_u64_le(cbuf, 0) in
     let tag = ge_s02_auth_tag(key, chal, sseq ^ sth) in let hbuf = mem + 116816 in let _h0 = ge_put_u64_le(hbuf, 0, sseq) in let _h1 = ge_put_u64_le(hbuf, 8, sth) in
     let _h2 = ge_put_u64_le(hbuf, 16, tag) in let wh = ge_s02_write_all(cfd, hbuf, 24, mem + 78500) in let rctx = mem + 116500 in let _r0 = ge_put_u64_le(rctx, 0, mem) in
     let _r1 = ge_put_u64_le(rctx, 8, cfd) in let _r2 = ge_put_u64_le(rctx, 16, sseq) in let _r3 = ge_put_u64_le(rctx, 24, sth) in let _r4 = ge_put_u64_le(rctx, 32, target_seq) in
     let _r5 = ge_put_u64_le(rctx, 40, 0) in let _r6 = ge_put_u64_le(rctx, 48, 0) in let _r7 = ge_put_u64_le(rctx, 56, 2000) in let _r8 = ge_put_u64_le(rctx, 64, key) in let _r9 = ge_put_u64_le(rctx, 72, chal) in
     let st = wh == 24 ? iterate(ge_astream_rep_step, 16, 0, rctx + ((_h0 + _h1 + _h2 + _r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _r8 + _r9) & 0)) : 2 in let _cc = sys_close(cfd) in let rerr = ge_get_u64_le(rctx, 48) in
     let _o0 = ge_put_u64_le(out_res, 0, ge_get_u64_le(rctx, 16)) in let _o1 = ge_put_u64_le(out_res, 8, ge_get_u64_le(rctx, 24)) in let _o2 = ge_put_u64_le(out_res, 16, ge_get_u64_le(rctx, 40)) in
     (st == 1 && rerr == 0) ? (0 + ((_o0 + _o1 + _o2) & 0)) : (rerr != 0 ? rerr : 94))));

/// Run built-in authenticated quorum replication self-tests.
effect(mmap, net_tcp, proc, read, write, close, fs_rw, exit_group) fn ge_quorum_auth_selftest(mem:int) -> int =
  let key = 12345678901234567 in let bad_key = 98765432109876543 in let tx0 = mem + 106496 in let _b0 = ge_s02_build_frame(mem, tx0, 30, 3, 0, 30) in
  let th33 = ge_s02_apply_and_th(mem, tx0, 3, 0) in let sa = mem + 116900 in let sl = mem + 116916 in let _w = ge_put_u32_le(sl, 0, 16) in let _s = ge_make_sockaddr(sa, 0) in let lfd = sys_socket(2, 1, 0) in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16) : (0 - 1) in let lr = br == 0 ? sys_listen(lfd, 8) : (0 - 1) in let gr = lr == 0 ? sys_getsockname(lfd, sa, sl) : (0 - 1) in
  gr != 0 ? (let _cl = lfd >= 0 ? sys_close(lfd) : 0 in 0 + ((_b0 + _w + _s) & 0)) :
  (let ws = mem + 116940 in
   let ob = mem + 116960 in let ores = mem + 117000 in let p1 = sys_fork() in
   let r1 = p1 == 0 ? (
     let _cl = sys_close(lfd) in let rc = (let _ar0 = ge_put_u64_le(mem, 124112, 42) in ge_astream_rep_run(mem + (_ar0 & 0), sa, bad_key, 30, 0, ores)) in
     sys_exit(rc != 0 ? 0 : 1)
   ) : (
     let afd = sys_accept(lfd, 0, 0) in let prc = afd >= 0 ? (let _a0 = ge_put_u64_le(mem, 124096, 3) + ge_put_u64_le(mem, 124104, 0) in ge_astream_prim_serve(mem + (_a0 & 0), afd, key, 1001, 42, ob)) : 99 in let _ca = afd >= 0 ? sys_close(afd) : 0 in let _wp = sys_wait4(p1, ws, 0, 0) in
     (prc == 94 && ge_get_u64_le(ob, 0) == 0) ? 1 : 0
   ) in
   let p2 = sys_fork() in
   let r2 = p2 == 0 ? (
     let _cl = sys_close(lfd) in let rc = (let _ar0 = ge_put_u64_le(mem, 124112, 42) in ge_astream_rep_run(mem + (_ar0 & 0), sa, key, 30, 0, ores)) in
     sys_exit(rc == 97 ? 0 : 2)
   ) : (
     let afd = sys_accept(lfd, 0, 0) in let prc = afd >= 0 ? (let _a0 = ge_put_u64_le(mem, 124096, 3) + ge_put_u64_le(mem, 124104, 1) in ge_astream_prim_serve(mem + (_a0 & 0), afd, key, 1002, 42, ob)) : 99 in let _ca = afd >= 0 ? sys_close(afd) : 0 in let _wp = sys_wait4(p2, ws, 0, 0) in
     let ec = (gsd_c_get_u32_le(ws, 0) >> 8) & 255 in
     (ec == 0 && prc == 96) ? 1 : 0
   ) in
   let p3 = sys_fork() in
   let r3 = p3 == 0 ? (
     let _cl = sys_close(lfd) in let rc = (let _ar0 = ge_put_u64_le(mem, 124112, 42) in ge_astream_rep_run(mem + (_ar0 & 0), sa, key, 30, 0, ores)) in let ok = (rc == 0 && ge_get_u64_le(ores, 0) == 42 && ge_get_u64_le(ores, 16) == 672) ? 0 : 3 in
     sys_exit(ok)
   ) : (
     let afd = sys_accept(lfd, 0, 0) in let prc = afd >= 0 ? (let _a0 = ge_put_u64_le(mem, 124096, 3) + ge_put_u64_le(mem, 124104, 0) in ge_astream_prim_serve(mem + (_a0 & 0), afd, key, 1003, 42, ob)) : 99 in let _ca = afd >= 0 ? sys_close(afd) : 0 in let _wp = sys_wait4(p3, ws, 0, 0) in
     let ec = (gsd_c_get_u32_le(ws, 0) >> 8) & 255 in
     (ec == 0 && prc == 0 && ge_get_u64_le(ob, 0) == 672) ? 1 : 0
   ) in
   let th_a = ge_get_u64_le(ob, 8) in let p4 = sys_fork() in
   let r4 = p4 == 0 ? (
     let _cl = sys_close(lfd) in let rc = (let _ar0 = ge_put_u64_le(mem, 124112, 42) in ge_astream_rep_run(mem + (_ar0 & 0), sa, key, 33, th33, ores)) in
     let ok = (rc == 0 && ge_get_u64_le(ores, 0) == 42 && ge_get_u64_le(ores, 16) == 504 && ge_get_u64_le(ores, 8) == th_a) ? 0 : 4 in
     sys_exit(ok)
   ) : (
     let afd = sys_accept(lfd, 0, 0) in let prc = afd >= 0 ? (let _a0 = ge_put_u64_le(mem, 124096, 3) + ge_put_u64_le(mem, 124104, 0) in ge_astream_prim_serve(mem + (_a0 & 0), afd, key, 1004, 42, ob)) : 99 in let _ca = afd >= 0 ? sys_close(afd) : 0 in let _wp = sys_wait4(p4, ws, 0, 0) in
     let ec = (gsd_c_get_u32_le(ws, 0) >> 8) & 255 in
     (ec == 0 && prc == 0 && ge_get_u64_le(ob, 0) == 504 && ge_get_u64_le(ob, 8) == th_a) ? 1 : 0
   ) in
   let _cl = sys_close(lfd) in
   (r1 == 1 && r2 == 1 && r3 == 1 && r4 == 1) ? 1 : 0);


// ============================================================
// Encrypt-then-MAC + Epoch Key Rotation (mode 11/12, etm=1)
// ============================================================

/// Derive the S02 stream encryption subkey for an epoch.
effect(mmap) fn ge_s02_enc_subkey(key:int, epoch:int) -> int = ge_s02_mix64(key ^ (epoch * 2654435761) ^ 20817);

/// Derive the S02 stream MAC subkey for an epoch.
effect(mmap) fn ge_s02_mac_subkey(key:int, epoch:int) -> int = ge_s02_mix64(key ^ (epoch * 2246822519) ^ 29041);

/// Apply one byte/word XOR keystream step for S02 stream encryption.
effect(mmap) fn ge_s02_xor_step(st:int, i:int, xctx:int) -> int =
  let len = ge_get_u64_le(xctx, 8) in
  i >= len ? st :
  (let buf = ge_get_u64_le(xctx, 0) in
   let seed = ge_get_u64_le(xctx, 16) in let ks = ge_s02_mix64(seed ^ (i * 2654435761)) & 255 in let _w = buf_set_byte(buf, i, buf_byte(buf, i) ^ ks) in
   0 + ((st + _w) & 0));

/// Encrypt or decrypt an S02 frame payload using XOR keystream.
effect(mmap) fn ge_s02_xor_payload(xctx:int, enc_key:int, chal:int, seq:int, buf:int, blen:int) -> int =
  let _x0 = ge_put_u64_le(xctx, 0, buf) in let _x1 = ge_put_u64_le(xctx, 8, blen) in let _x2 = ge_put_u64_le(xctx, 16, ge_s02_mix64(enc_key ^ chal ^ (seq * 6364136223846793005))) in
  iterate(ge_s02_xor_step, 4096, 0 + ((_x0 + _x1 + _x2) & 0), xctx);

/// Load the active authentication key and epoch counter.
effect(mmap, net_tcp, proc, fs_ro, fs_rw, read, close) fn ge_auth_load_key_epoch(mem:int, out_buf:int) -> int =
  let pbuf = mem + 132000 in let _p = ge_xnode_write_key_path(pbuf) in let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (0 + (_p & 0)) :
  (let n = sys_read(fd, out_buf, 16) in
   let _c = sys_close(fd) in
   n == 16 ? (1 + (_c & 0)) :
   (n == 8 ? (let _e = ge_put_u64_le(out_buf, 8, 1) in 1 + ((_c + _e) & 0)) : 0));

/// Execute one Encrypt-then-MAC replication frame send step on primary.
effect(mmap, net_tcp, proc, read, write, close, exit_group, fs_ro, fs_rw) fn ge_etm_prim_step(done:int, i:int, sctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(sctx, 16) in
   let tgt_seq = ge_get_u64_le(sctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(sctx, 0) in
    let afd = ge_get_u64_le(sctx, 8) in let cur_th = ge_get_u64_le(sctx, 24) in let rcnt = ge_get_u64_le(sctx, 40) in let tot_b = ge_get_u64_le(sctx, 48) in
    let tmo_ms = ge_get_u64_le(sctx, 64) in let enc_key = ge_get_u64_le(sctx, 72) in let mac_key = ge_get_u64_le(sctx, 80) in let chal = ge_get_u64_le(sctx, 88) in
    let fault = ge_get_u64_le(sctx, 96) in let tx = mem + 106496 in let tlen = ge_s02_build_frame(mem, tx, cur_seq, rcnt, cur_th, cur_seq) in let next_th = ge_s02_apply_and_th(mem, tx, rcnt, cur_th) in
    let _en = ge_s02_xor_payload(mem + 132240, enc_key, chal, cur_seq, tx, tlen) in let mac = ge_s02_frame_mac(mem + 132280, mac_key, chal, cur_seq, tx, tlen) in
    let wire_mac = (fault == 1 && i == 0) ? (mac ^ 1) : mac in let _ct_tam = (fault == 2 && i == 0) ? buf_set_byte(tx, 10, buf_byte(tx, 10) ^ 1) : 0 in let hdr = mem + 132200 in let _hl = ge_put_u32_le(hdr, 0, tlen) in
    let _hm = ge_put_u64_le(hdr, 4, wire_mac) in let wctx = mem + 78500 in let wh = ge_s02_write_all(afd, hdr, 12, wctx) in let wb = wh == 12 ? ge_s02_write_all(afd, tx, tlen, wctx) : (0 - 1) in
    let ack = mem + 132220 in let ra = wb == tlen ? ge_s02_read_exact_timed(afd, ack, 8, tmo_ms, mem + 78600) : (0 - 1) in
    let ok_ack = (ra == 8 && gsd_c_get_u32_le(ack, 0) == 0 && gsd_c_get_u32_le(ack, 4) == (cur_seq + rcnt)) ? 1 : 0 in
    ok_ack == 0 ? (let _e = ge_put_u64_le(sctx, 56, 96) in 2 + (_e & 0)) :
    (let _s1 = ge_put_u64_le(sctx, 16, cur_seq + rcnt) in
     let _s2 = ge_put_u64_le(sctx, 24, next_th) in let _s3 = ge_put_u64_le(sctx, 48, tot_b + tlen) in
     0 + ((_en + _ct_tam + _hl + _hm + _s1 + _s2 + _s3) & 0))));

/// Execute one Encrypt-then-MAC replication frame verify step on replica.
effect(mmap, net_tcp, proc, read, write, close, exit_group, fs_ro, fs_rw) fn ge_etm_rep_step(done:int, i:int, rctx:int) -> int =
  done != 0 ? done :
  (let cur_seq = ge_get_u64_le(rctx, 16) in
   let tgt_seq = ge_get_u64_le(rctx, 32) in
   cur_seq >= tgt_seq ? 1 :
   (let mem = ge_get_u64_le(rctx, 0) in
    let cfd = ge_get_u64_le(rctx, 8) in let cur_th = ge_get_u64_le(rctx, 24) in let tot_b = ge_get_u64_le(rctx, 40) in let tmo_ms = ge_get_u64_le(rctx, 56) in
    let enc_key = ge_get_u64_le(rctx, 64) in let mac_key = ge_get_u64_le(rctx, 72) in let chal = ge_get_u64_le(rctx, 80) in let persist = ge_get_u64_le(rctx, 88) in
    let hdr = mem + 132520 in let rh = ge_s02_read_exact_timed(cfd, hdr, 12, tmo_ms, mem + 78600) in
    rh != 12 ? (let _e = ge_put_u64_le(rctx, 48, rh == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
    (let flen = gsd_c_get_u32_le(hdr, 0) in
     let wire_mac = ge_get_u64_le(hdr, 4) in
     (flen < 48 || flen > 4096) ? (let _e = ge_put_u64_le(rctx, 48, 6) in 2 + (_e & 0)) :
     (let rbuf = mem + 98304 in
      let rf = ge_s02_read_exact_timed(cfd, rbuf, flen, tmo_ms, mem + 78600) in
      rf != flen ? (let _e = ge_put_u64_le(rctx, 48, rf == (0 - 95) ? 95 : 6) in 2 + (_e & 0)) :
      (let exp_mac = ge_s02_frame_mac(mem + 132560, mac_key, chal, cur_seq, rbuf, flen) in
       wire_mac != exp_mac ? (let _e = ge_put_u64_le(rctx, 48, 97) in 2 + (_e & 0)) :
       (let _de = ge_s02_xor_payload(mem + 132600, enc_key, chal, cur_seq, rbuf, flen) in
        let rc = ge_s02_validate(mem, rbuf, flen, cur_seq, cur_th) in
        rc != 0 ? (let _e = ge_put_u64_le(rctx, 48, rc) in 2 + (_e & _de & 0)) :
        (let rcnt = ge_get_u64_le(rbuf, 24) in
         let next_seq = cur_seq + rcnt in let next_th = ge_s02_apply_and_th(mem, rbuf, rcnt, cur_th) in let _wm = persist == 1 ? ge_wm_save(mem, next_seq, next_th) : 0 in let ack = mem + 132540 in
         let _a0 = ge_put_u32_le(ack, 0, 0) in let _a1 = ge_put_u32_le(ack, 4, next_seq) in let wa = ge_s02_write_all(cfd, ack, 8, mem + 78500) in
         wa != 8 ? (let _e = ge_put_u64_le(rctx, 48, 96) in 2 + (_e & 0)) :
         (let _s1 = ge_put_u64_le(rctx, 16, next_seq) in
          let _s2 = ge_put_u64_le(rctx, 24, next_th) in let _s3 = ge_put_u64_le(rctx, 40, tot_b + flen) in
          0 + ((_de + _wm + _a0 + _a1 + _s1 + _s2 + _s3) & 0)))))))));

/// Run cross-node Encrypt-then-MAC replication stream as primary.
effect(mmap, net_tcp, proc, read, write, close, exit_group, fs_ro, fs_rw) fn ge_xnode_etm_primary_stream(mem:int, req:int) -> int =
  let kbuf = mem + 132700 in let has_k = ge_auth_load_key_epoch(mem, kbuf) in
  has_k != 1 ? sys_exit(94) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let epoch = ge_get_u64_le(kbuf, 8) in let enc_key = ge_s02_enc_subkey(key, epoch) in let mac_key = ge_s02_mac_subkey(key, epoch) in let fault = buf_byte(req, 1) in
   let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in let d = buf_byte(req, 7) in let target_seq = ge_get_u64_le(req, 8) in
   let rcnt = ge_get_u64_le(req, 16) in let term = ge_get_u64_le(req, 24) in let chal_raw = ge_get_u64_le(req, 32) in let chal = chal_raw == 0 ? ge_s02_mix64(target_seq ^ (term * 31337) ^ (epoch * 991)) : chal_raw in
   let tmo_ms = ge_get_u64_le(req, 40) in let lfd = sys_socket(2, 1, 0) in
   lfd < 0 ? sys_exit(99) :
   (let sa = mem + 78200 in
    let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in let brc = sys_bind(lfd, sa, 16) in let lrc = brc == 0 ? sys_listen(lfd, 4) : (0 - 1) in
    lrc != 0 ? (let _cl = sys_close(lfd) in sys_exit(98)) :
    (let ep = sys_epoll_create1(0) in
     let ev = mem + 78664 in let _pe = ge_put_epoll_ev(ev, 1, lfd) in let _ec = sys_epoll_ctl(ep, 1, lfd, ev) in let nev = sys_epoll_wait(ep, ev, 1, tmo_ms) in let _ce = sys_close(ep) in
     nev <= 0 ? (let _cl = sys_close(lfd) in sys_exit(95)) :
     (let afd = sys_accept(lfd, 0, 0) in
      let cbuf = mem + 132740 in let _c0 = ge_put_u64_le(cbuf, 0, chal) in let _c1 = ge_put_u64_le(cbuf, 8, term) in let _c2 = ge_put_u64_le(cbuf, 16, epoch) in
      let wc = afd >= 0 ? ge_s02_write_all(afd, cbuf, 24, mem + 78500) : (0 - 1) in let hbuf = mem + 132780 in let rh = wc == 24 ? ge_s02_read_exact_timed(afd, hbuf, 32, tmo_ms, mem + 78600) : (0 - 1) in
      rh != 32 ? (let _ca = afd >= 0 ? sys_close(afd) : 0 in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(94 + ((_ca + _cl + _em) & 0))) :
      (let sseq = ge_get_u64_le(hbuf, 0) in
       let sth = ge_get_u64_le(hbuf, 8) in let rtag = ge_get_u64_le(hbuf, 16) in let rep_term = ge_get_u64_le(hbuf, 24) in
       rep_term > term ? (let _ca = sys_close(afd) in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(93 + ((_ca + _cl + _em) & 0))) :
       (let etag = ge_s02_auth_tag(mac_key, chal, sseq ^ sth ^ rep_term ^ epoch) in
        rtag != etag ? (let _ca = sys_close(afd) in let _cl = sys_close(lfd) in let _em = ge_xnode_emit_ok(mem, 0, 0, 0) in sys_exit(94 + ((_ca + _cl + _em) & 0))) :
        (let pctx = mem + 132100 in
         let _p0 = ge_put_u64_le(pctx, 0, mem) in let _p1 = ge_put_u64_le(pctx, 8, afd) in let _p2 = ge_put_u64_le(pctx, 16, sseq) in let _p3 = ge_put_u64_le(pctx, 24, sth) in
         let _p4 = ge_put_u64_le(pctx, 32, target_seq) in let _p5 = ge_put_u64_le(pctx, 40, rcnt) in let _p6 = ge_put_u64_le(pctx, 48, 0) in let _p7 = ge_put_u64_le(pctx, 56, 0) in
         let _p8 = ge_put_u64_le(pctx, 64, tmo_ms) in let _p9 = ge_put_u64_le(pctx, 72, enc_key) in let _pa = ge_put_u64_le(pctx, 80, mac_key) in let _pb = ge_put_u64_le(pctx, 88, chal) in
         let _pc = ge_put_u64_le(pctx, 96, fault) in let st = iterate(ge_etm_prim_step, 32, 0, pctx + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _pa + _pb + _pc) & 0)) in
         let _ca = sys_close(afd) in let _cl = sys_close(lfd) in let fseq = ge_get_u64_le(pctx, 16) in let fth = ge_get_u64_le(pctx, 24) in let ftot = ge_get_u64_le(pctx, 48) in let perr = ge_get_u64_le(pctx, 56) in
         let _em = ge_xnode_emit_ok(mem, fseq, fth, ftot) in
         sys_exit((st == 1 && perr == 0) ? (0 + ((_ca + _cl + _em) & 0)) : (perr != 0 ? perr : 96)))))))));

/// Run cross-node Encrypt-then-MAC replication stream as replica.
effect(mmap, net_tcp, proc, read, write, close, exit_group, fs_ro, fs_rw) fn ge_xnode_etm_replica_stream(mem:int, req:int) -> int =
  let kbuf = mem + 132820 in let has_k = ge_auth_load_key_epoch(mem, kbuf) in
  has_k != 1 ? sys_exit(94) :
  (let key = ge_get_u64_le(kbuf, 0) in
   let key_epoch = ge_get_u64_le(kbuf, 8) in let min_epoch = buf_byte(req, 1) in let port = (buf_u64(req, 2) & 65535) in let a = buf_byte(req, 4) in let b = buf_byte(req, 5) in let c = buf_byte(req, 6) in
   let d = buf_byte(req, 7) in let req_seq = ge_get_u64_le(req, 8) in let target_seq = ge_get_u64_le(req, 16) in let req_th = ge_get_u64_le(req, 24) in
   let req_term = ge_get_u64_le(req, 32) in let tmo_ms = ge_get_u64_le(req, 40) in let wmbuf = mem + 132860 in let has_wm = ge_wm_load(mem, wmbuf) in
   let sseq = has_wm == 1 ? ge_get_u64_le(wmbuf, 8) : req_seq in let sth = has_wm == 1 ? ge_get_u64_le(wmbuf, 16) : req_th in let sa = mem + 78300 in let _sa = ge_s02_tcp_sa_ip(sa, a, b, c, d, port) in
   let cctx = mem + 132900 in let _c0 = ge_put_u64_le(cctx, 0, sa) in let cfd = iterate(ge_connect_retry_step, 8, (0 - 1), cctx + ((_sa + _c0) & 0)) in
   cfd < 0 ? sys_exit(92) :
   (let cbuf = mem + 132920 in
    let rc = ge_s02_read_exact_timed(cfd, cbuf, 24, tmo_ms, mem + 78600) in
    rc != 24 ? (let _cc = sys_close(cfd) in sys_exit(94)) :
    (let chal = ge_get_u64_le(cbuf, 0) in
     let pterm = ge_get_u64_le(cbuf, 8) in let pepoch = ge_get_u64_le(cbuf, 16) in
     pterm < req_term ? (let _cc = sys_close(cfd) in let _em = ge_xnode_emit_ok(mem, sseq, sth, 0) in sys_exit(93 + ((_cc + _em) & 0))) :
     (pepoch < min_epoch ? (let _cc = sys_close(cfd) in let _em = ge_xnode_emit_ok(mem, sseq, sth, 0) in sys_exit(91 + ((_cc + _em) & 0))) :
      (let enc_key = ge_s02_enc_subkey(key, key_epoch) in
       let mac_key = ge_s02_mac_subkey(key, key_epoch) in let tag = ge_s02_auth_tag(mac_key, chal, sseq ^ sth ^ req_term ^ key_epoch) in let hbuf = mem + 132960 in let _h0 = ge_put_u64_le(hbuf, 0, sseq) in
       let _h1 = ge_put_u64_le(hbuf, 8, sth) in let _h2 = ge_put_u64_le(hbuf, 16, tag) in let _h3 = ge_put_u64_le(hbuf, 24, req_term) in let wh = ge_s02_write_all(cfd, hbuf, 32, mem + 78500) in
       let rctx = mem + 132400 in let _r0 = ge_put_u64_le(rctx, 0, mem) in let _r1 = ge_put_u64_le(rctx, 8, cfd) in let _r2 = ge_put_u64_le(rctx, 16, sseq) in
       let _r3 = ge_put_u64_le(rctx, 24, sth) in let _r4 = ge_put_u64_le(rctx, 32, target_seq) in let _r5 = ge_put_u64_le(rctx, 40, 0) in let _r6 = ge_put_u64_le(rctx, 48, 0) in
       let _r7 = ge_put_u64_le(rctx, 56, tmo_ms) in let _r8 = ge_put_u64_le(rctx, 64, enc_key) in let _r9 = ge_put_u64_le(rctx, 72, mac_key) in let _ra = ge_put_u64_le(rctx, 80, chal) in let _rb = ge_put_u64_le(rctx, 88, 1) in
       let st = wh == 32 ? iterate(ge_etm_rep_step, 32, 0, rctx + ((_h0 + _h1 + _h2 + _h3 + _r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _r8 + _r9 + _ra + _rb) & 0)) : 2 in
       let _cc = sys_close(cfd) in let rerr = ge_get_u64_le(rctx, 48) in let fseq = ge_get_u64_le(rctx, 16) in let fth = ge_get_u64_le(rctx, 24) in
       let ftot = ge_get_u64_le(rctx, 40) in let _em = ge_xnode_emit_ok(mem, fseq, fth, ftot) in
       sys_exit((st == 1 && rerr == 0) ? (0 + ((_cc + _em) & 0)) : (rerr != 0 ? rerr : 94)))))));

/// Run built-in Encrypt-then-MAC key-epoch rollover self-test.
effect(mmap) fn ge_etm_epoch_selftest(mem:int) -> int =
  let k = 123456789987654321 in let ek1 = ge_s02_enc_subkey(k, 1) in let mk1 = ge_s02_mac_subkey(k, 1) in let ek2 = ge_s02_enc_subkey(k, 2) in let mk2 = ge_s02_mac_subkey(k, 2) in let b = mem + 133000 in
  let _w0 = ge_put_u64_le(b, 0, 513702418800112233) in let _w1 = ge_put_u64_le(b, 8, 998877665544332211) in let _e = ge_s02_xor_payload(mem + 133040, ek1, 4242, 30, b, 16) in let ct0 = ge_get_u64_le(b, 0) in
  let m0 = ge_s02_frame_mac(mem + 133080, mk1, 4242, 30, b, 16) in let _f = buf_set_byte(b, 0, buf_byte(b, 0) ^ 1) in
  let m1 = ge_s02_frame_mac(mem + 133080, mk1, 4242, 30, b, 16) in let _u = buf_set_byte(b, 0, buf_byte(b, 0) ^ 1) in let _d = ge_s02_xor_payload(mem + 133040, ek1, 4242, 30, b, 16) in let pt0 = ge_get_u64_le(b, 0) in
  let pt1 = ge_get_u64_le(b, 8) in
  (ek1 != mk1 && ek1 != ek2 && mk1 != mk2 &&
   ct0 != 513702418800112233 && m0 != m1 &&
   pt0 == 513702418800112233 && pt1 == 998877665544332211) ? (1 + ((_w0 + _w1 + _e + _f + _u + _d) & 0)) : 0;

/// Emit the loop server telemetry/status report.
effect(mmap, write) fn ge_emit_report(mem:int, p0_ok_n:int, bk_ok_n:int, bk_429_n:int) -> int =
  let msg = mem + 24576 in let num = mem + 24704 in let nl = buf_set_byte(msg + 33, 0, 10) in let h0 = ge_emit_label(msg, 1598313287, 1347374924, 8) in
  let h1 = ge_emit_label(msg, 541806431, 1700751476, 8) in let h2 = ge_emit_label(msg, 540097905, 1030513015, 8) in
  let h2b = ge_emit_label(msg, 812654641, 12383, 6) in let q0 = ge_emit_quantiles(msg, num, mem + 40960, p0_ok_n) in
  let h3 = ge_emit_label(msg, 1600872992, 48, 5) in let q1 = ge_emit_quantiles(msg, num, mem + 43008, bk_ok_n) in
  let h4 = ge_emit_label(msg, 1600872992, 3748404, 7) in let q2 = ge_emit_quantiles(msg, num, mem + 45056, bk_429_n) in
  let h5 = ge_emit_label(msg, 1601200672, 15731, 6) in let v5 = ge_write_u64_dec(num, ge_get_u64_le(mem, 66560)) in
  let h6 = ge_emit_label(msg, 1031234848, 0, 4) in let v6 = ge_write_u64_dec(num, ge_get_u64_le(mem, 66568)) in
  let h7 = ge_emit_label(msg, 1029857824, 846405681, 8) in let h8 = ge_emit_label(msg, 12605, 0, 2) in
  let h9 = ge_emit_label(msg, 1882354208, 12605, 6) in let h10 = ge_emit_label(msg, 1882354720, 12605, 6) in
  let h11 = ge_emit_label(msg, 1953331232, 12605, 6) in let h12 = ge_emit_label(msg, 1953724448, 12605, 6) in
  let h13 = ge_emit_label(msg, 1969320224, 12605, 6) in let h14 = ge_emit_label(msg, 1735880992, 12605, 6) in
  let h15 = ge_emit_label(msg, 1919643936, 12605, 6) in let h16 = ge_emit_label(msg, 1651011872, 12605, 6) in
  let h17 = ge_emit_label(msg, 1836344608, 12605, 6) in let en = sys_write(1, msg + 33, 1) in
  (nl + h0 + h1 + h2 + h2b + q0 + h3 + q1 + h4 + q2 + h5 + v5 + h6 + v6 + h7 + h8 + h9 + h10 + h11 + h12 + h13 + h14 + h15 + h16 + h17 + en) & 0;

/// Send a control message frame to the coordinator/worker socket.
effect(mmap, net_tcp, proc, read, write, close, time, exit_group) fn ge_send_ctrl(mem:int, cfd:int, op:int, bad_magic:int) -> int =
  let creq = mem + 8192 in let cresp = mem + 12288 in let rlen = ge_encode_hdr(creq, op, 1, 0) in let bm = bad_magic == 1 ? buf_set_byte(creq, 0, 88) : 0 in
  let wr = ge_write_all(mem + 261000, cfd, creq, rlen) in let rh = wr == rlen ? sys_read(cfd, cresp, 24) : (0 - 1) in
  rh == 24 ? (gsd_c_get_u32_be(cresp, 8) + (bm & 0)) : (0 - 2);

/// Reap one finished child/worker slot during the loop tick.
effect(mmap, proc) fn ge_reap_step(errs:int, i:int, mem:int) -> int =
  let pid = ge_get_u64_le(mem + 4928, i * 8) in let wstat = mem + 4896 in let wp = sys_wait4(pid, wstat, 0, 0) in let st = gsd_c_get_u32_le(wstat, 0) in
  (wp == pid && st == 0) ? errs : (errs + 1);

/// Swarm daemon loop server entrypoint initializing sharded state, listeners, and event loop.
/// Negative selftest for Wave 2 fence/lease guards on ge_dispatch (op 4/5/8) and ge_mesh_d_dispatch_unix.
effect(mmap, fs_rw, fs_ro, net_tcp, read, write, close) fn ge_fence_lease_selftest(mem:int) -> int =
  let sv_ib = ge_get_u64_le(mem, 1584) in let sv_rs = ge_get_u64_le(mem, 1608) in let sv_sf = ge_get_u64_le(mem, 1616) in
  let sv_ce = ge_get_u64_le(mem, 1728) in let sv_nm = ge_get_u64_le(mem, 1736) in let sv_re = ge_get_u64_le(mem, 1744) in let sv_le = ge_get_u64_le(mem, 1752) in
  let rq = mem + 260000 in let rp = mem + 260256 in let _zsf = ge_put_u64_le(mem, 1616, 0) in
  let _g0 = ge_put_u64_le(mem, 1728, 5) + ge_put_u64_le(mem, 1736, 1000) + ge_put_u64_le(mem, 1744, 4) + ge_put_u64_le(mem, 1752, 2000) in
  let _h4 = ge_encode_hdr(rq, 4, 0, 16) in let _r4 = ge_dispatch(mem + ((_g0 + _zsf + _h4) & 0), rq, rp) in let s4 = gsd_c_get_u32_be(rp, 8) in
  let _h8s = ge_encode_hdr(rq, 8, 0, 0) in let _r8s = ge_dispatch(mem + (_h8s & 0), rq, rp) in let s8s = gsd_c_get_u32_be(rp, 8) in let sf8s = ge_get_u64_le(mem, 1616) in
  let _g1 = ge_put_u64_le(mem, 1744, 5) + ge_put_u64_le(mem, 1752, 1000) in
  let _h5 = ge_encode_hdr(rq, 5, 0, 16) in let _r5 = ge_dispatch(mem + ((_g1 + _h5) & 0), rq, rp) in let s5 = gsd_c_get_u32_be(rp, 8) in
  let _h8e = ge_encode_hdr(rq, 8, 0, 0) in let _r8e = ge_dispatch(mem + (_h8e & 0), rq, rp) in let s8e = gsd_c_get_u32_be(rp, 8) in let sf8e = ge_get_u64_le(mem, 1616) in
  let _pr = sys_pipe2(mem + 260512, 0) in let p_r = gsd_c_get_u32_le(mem + 260512, 0) in let p_w = gsd_c_get_u32_le(mem + 260512, 4) in
  let _um = buf_set_u64(rq, 0, 13876194319749959) in
  let uh = (_pr == 0) ? ge_mesh_d_dispatch_unix(mem + (_um & 0), p_w, rq, 8) : 0 in
  let un = (_pr == 0) ? sys_read(p_r, rp, 32) : 0 in let _cr = (_pr == 0) ? sys_close(p_r) : 0 in
  let u_ok = (uh == 1 && un == 16 && (buf_byte(rp, 0) & 255) == 69 && (buf_byte(rp, 4) & 255) == 102) ? 1 : 0 in
  let _sy0 = ge_fence_lease_sync(mem, 9, 5000, 3000) in
  let dy_pos = (ge_get_u64_le(mem, 1728) == 9 && ge_get_u64_le(mem, 1736) == 5000 && ge_get_u64_le(mem, 1752) == 8000 && gsd_c_fence_lease_ok(9, 9, 8000, 5000) == 0) ? 1 : 0 in
  let _sy1 = ge_fence_lease_sync(mem, 4, 5100, 3000) in
  let dy_mono = (ge_get_u64_le(mem, 1728) == 9 && ge_get_u64_le(mem, 1744) == 9) ? 1 : 0 in
  let _dh = ge_encode_hdr(rq, 5, 0, 16) in
  let _ds0 = ge_put_u64_le(mem, 1744, 8) in let _rds = ge_dispatch(mem + ((_sy0 + _sy1 + _dh + _ds0) & 0), rq, rp) in let dy_stale = gsd_c_get_u32_be(rp, 8) in
  let _de0 = ge_put_u64_le(mem, 1744, 9) + ge_put_u64_le(mem, 1736, 8200) in let _rde = ge_dispatch(mem + (_de0 & 0), rq, rp) in let dy_exp = gsd_c_get_u32_be(rp, 8) in
  let _rst = ge_put_u64_le(mem, 1584, sv_ib) + ge_put_u64_le(mem, 1608, sv_rs) + ge_put_u64_le(mem, 1616, sv_sf) + ge_put_u64_le(mem, 1728, sv_ce) + ge_put_u64_le(mem, 1736, sv_nm) + ge_put_u64_le(mem, 1744, sv_re) + ge_put_u64_le(mem, 1752, sv_le) in
  (s4 == 7 && s8s == 7 && sf8s == 0 && s5 == 3 && s8e == 3 && sf8e == 0 && u_ok == 1 && dy_pos == 1 && dy_mono == 1 && dy_stale == 7 && dy_exp == 3 && ((_r4 + _r8s + _r5 + _r8e + _cr + _rds + _rde + _rst) & 0) == 0) ? 1 : 0;

/// Runs the gsd_loop_server standalone verification suite and epoll daemon.
effect(mmap, net_tcp, proc, read, write, close, time, exit_group, fs_rw) fn main() -> int =
  let mem = sys_mmap_rw(262144) in let _sp_a = ge_put_u64_le(mem + 4224, 0, 1) + ge_put_u64_le(mem + 4224, 8, 0) + ge_put_u64_le(mem + 4224, 16, 0) + ge_put_u64_le(mem + 4224, 24, 0) in let _sp = sys_rt_sigaction(13, mem + 4224 + (_sp_a & 0), 0, 8) in let _xn = ge_xnode_has_flag() != 0 ? ge_xnode_maybe_run(mem + (_sp & 0)) : 0 in let wp_init = ge_wal_write_path(mem + 56384) in let wal_fd = sys_openat(0 - 100, mem + 56384, 655938, 420) in
  let wfd_s = ge_put_u64_le(mem, 1688, wal_fd + (wp_init & 0)) in let wal_guard = wal_fd < 0 ? sys_exit(49) : (wfd_s & 0) in let wal_clr = wal_guard & 0 in
  mem <= 0 ? sys_exit(10) : (
    let _fl_init = ge_put_u64_le(mem, 1728, 5) + ge_put_u64_le(mem, 1736, 1000) + ge_put_u64_le(mem, 1744, 5) + ge_put_u64_le(mem, 1752, 2000) in
    let init_th = ge_init_leaves(mem + (_fl_init & 0)) in let sa_p0 = mem + 4096 in let sa_bk = mem + 4112 in let sa_len = mem + 4128 in let wlp = ge_put_u32_le(sa_len, 0, 16) in let sm0 = ge_make_sockaddr(sa_p0, 0) in
    let sm1 = ge_make_sockaddr(sa_bk, 0) in let lfd_p0 = sys_socket(2, 1, 0) in let lfd_bk = sys_socket(2, 1, 0) in
    (lfd_p0 < 0 || lfd_bk < 0) ? sys_exit(11 + (init_th & 0)) : (
      let io0 = ge_st_inc(mem, 1592) in let io1 = ge_st_inc(mem, 1592) in let wp0 = ge_put_u64_le(mem, 1640, lfd_p0) in let wbk = ge_put_u64_le(mem, 1648, lfd_bk) in
      let br0 = sys_bind(lfd_p0, sa_p0, 16) in let lr0 = br0 == 0 ? sys_listen(lfd_p0, 64) : (0 - 1) in let gr0 = lr0 == 0 ? sys_getsockname(lfd_p0, sa_p0, sa_len) : (0 - 1) in let wlb = ge_put_u32_le(sa_len, 0, 16) in
      let br1 = sys_bind(lfd_bk, sa_bk, 16) in let lr1 = br1 == 0 ? sys_listen(lfd_bk, 64) : (0 - 1) in let gr1 = lr1 == 0 ? sys_getsockname(lfd_bk, sa_bk, sa_len) : (0 - 1) in
      (gr0 != 0 || gr1 != 0) ? sys_exit(12 + ((wlp + sm0 + sm1 + io0 + io1 + wp0 + wbk + wlb) & 0)) : (
        let ep = sys_epoll_create1(0) in let ev = mem + 4224 in let pe0 = ep >= 0 ? ge_put_epoll_ev(ev, 1, lfd_p0) : (0 - 1) in let ec0 = ep >= 0 ? sys_epoll_ctl(ep, 1, lfd_p0, ev) : (0 - 1) in
        let pe1 = ep >= 0 ? ge_put_epoll_ev(ev, 1, lfd_bk) : (0 - 1) in let ec1 = ep >= 0 ? sys_epoll_ctl(ep, 1, lfd_bk, ev) : (0 - 1) in
        (ec0 != 0 || ec1 != 0) ? sys_exit(13 + ((pe0 + pe1) & 0)) : (
          let pb = sys_pipe2(mem + 4864, 0) in let pp = sys_pipe2(mem + 4880, 0) in let pb_r = gsd_c_get_u32_le(mem + 4864, 0) in let pb_w = gsd_c_get_u32_le(mem + 4864, 4) in
          let pp_r = gsd_c_get_u32_le(mem + 4880, 0) in let pp_w = gsd_c_get_u32_le(mem + 4880, 4) in
          (pb != 0 || pp != 0) ? sys_exit(14) : (
            let p0 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 0, 1, 24, pb_w, pp_r)) in let p1 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 0, 2, 24, pb_w, pp_r)) in
            let p2 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 0, 3, 24, pb_w, pp_r)) in let p3 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 0, 4, 24, pb_w, pp_r)) in
            let p4 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 1, 5, 16, pp_w, pb_r)) in let p5 = (let _k0 = ge_put_u64_le(mem, 124000, lfd_p0) + ge_put_u64_le(mem, 124008, lfd_bk) + ge_put_u64_le(mem, 124016, ep) in ge_spawn_ka_client(mem + (_k0 & 0), 1, 6, 16, pp_w, pb_r)) in
            let cp0 = ge_put_u64_le(mem + 4928, 0, p0) in let cp1 = ge_put_u64_le(mem + 4928, 8, p1) in let cp2 = ge_put_u64_le(mem + 4928, 16, p2) in let cp3 = ge_put_u64_le(mem + 4928, 24, p3) in
            let cp4 = ge_put_u64_le(mem + 4928, 32, p4) in let cp5 = ge_put_u64_le(mem + 4928, 40, p5) in let cbw = sys_close(pb_w) in let cpw = sys_close(pp_w) in let ctx = mem + 5120 in let cw0 = ge_put_u64_le(ctx, 0, mem) in
            let cw1 = ge_put_u64_le(ctx, 8, ep) in let cw2 = ge_put_u64_le(ctx, 16, 128) in let cw3 = ge_put_u64_le(ctx, 24, 6) in
            let lp = iterate(ge_epoll_tick_step, 2048, 0, ctx + ((cp0 + cp1 + cp2 + cp3 + cp4 + cp5 + cbw + cpw + cw0 + cw1 + cw2 + cw3) & 0)) in
            let reap_err = iterate(ge_reap_step, 6, 0, mem + (lp & 0)) in let rp0 = ge_read_exact(pp_r, mem + 32768, 32 * 16, mem + 5312) in
            let rbk = ge_read_exact(pb_r, mem + 34816, 96 * 16, mem + 5312) in let cpr = sys_close(pp_r) in let cbr = sys_close(pb_r) in let p0_ok_n = iterate(ge_split_p0_step, 32, 0, mem) in
            let sb_res = iterate(ge_split_bk_step, 96, 0, mem) in let bk_ok_n = ge_get_u64_le(mem, 1664) in let bk_429_n = ge_get_u64_le(mem, 1672) in let sp0 = ge_sort_u64(mem + 40960, p0_ok_n, mem + 5184) in
            let sbk0 = ge_sort_u64(mem + 43008, bk_ok_n, mem + 5248) in let sbk4 = ge_sort_u64(mem + 45056, bk_429_n, mem + 5376) in let th_inc = ge_get_u64_le(mem, 1536) in let th_full = ge_full_recompute_th(mem) in
            let wal_fd_c = ge_get_u64_le(mem, 1688) in let wfc = wal_fd_c > 0 ? sys_close(wal_fd_c) : 0 in
            let wfz = ge_put_u64_le(mem, 1688, 0) in let wal_ok = ge_verify_wal_recovery(mem + ((wfc + wfz + wal_clr) & 0), sa_p0, sa_bk) in let cw4 = ge_put_u64_le(ctx, 16, 132) in let cw5 = ge_put_u64_le(ctx, 24, 7) in
            let sbad_pid = sys_fork() in
            let sbad_res = sbad_pid == 0 ? (
              let c0 = sys_close(lfd_p0) in let c1 = sys_close(lfd_bk) in let c2 = sys_close(ep) in let cfd = sys_socket(2, 1, 0) in
              let cr = cfd >= 0 ? sys_connect(cfd, sa_p0, 16) : (0 - 1) in let b = cr == 0 ? ge_send_ctrl(mem, cfd, 7, 1) : (0 - 1) in
              let t = cr == 0 ? ge_send_ctrl(mem, cfd, 7, 0) : (0 - 1) in let b4 = cr == 0 ? ge_send_ctrl_batch(mem, cfd) : 0 in let s = cr == 0 ? ge_send_ctrl(mem, cfd, 8, 0) : (0 - 1) in let cf = cfd >= 0 ? sys_close(cfd) : 0 in
              sys_exit(((b == 99 && t == 0 && b4 == 1 && s == 0) ? 0 : 1) + ((c0 + c1 + c2 + cf) & 0))
            ) : (
              let lp2 = iterate(ge_epoll_tick_step, 128, 0, ctx + ((cw4 + cw5) & 0)) in let w_res = sys_wait4(sbad_pid, mem + 4896, 0, 0) in let w_st = gsd_c_get_u32_le(mem + 4896, 0) in
              (w_res == sbad_pid && w_st == 0) ? (1 + (lp2 & 0)) : 0
            ) in
            let cep = sys_close(ep) in let cl0 = sys_close(lfd_p0) in let cl1 = sys_close(lfd_bk) in let ic0 = ge_st_inc(mem, 1600) in let ic1 = ge_st_inc(mem, 1600) in let fdo = ge_get_u64_le(mem, 1592) in
            let fdc = ge_get_u64_le(mem, 1600) in let th_eq = (th_inc == th_full && ge_get_u64_le(mem, 1536) == th_full) ? 1 : 0 in
            let ok = (reap_err == 0 && rp0 == 512 && rbk == 1536 &&
                      sbad_res == 1 && fdo == fdc && th_eq == 1 && wal_ok == 1 &&
                      p0_ok_n > 0 && p0_ok_n <= 32 && bk_ok_n > 0 && ge_bp_burst_selftest(mem) == 1 && ge_snap02_gwal_selftest(mem) == 1 && ge_s02_repl_pipe_selftest(mem) == 1 && ge_s02_repl_tcp_selftest(mem) == 1 && ge_stream_loopback_selftest(mem) == 1 && ge_quorum_auth_selftest(mem) == 1 && ge_term_fence_selftest(mem) == 1 && ge_quorum_kep_health_selftest(mem) == 1 && ge_quorum_heartbeat_elect_selftest(mem) == 1 && ge_etm_epoch_selftest(mem) == 1 && ge_fence_lease_selftest(mem) == 1 &&
                      ge_get_u64_le(mem, 1616) == 1 &&
                      ge_get_u64_le(mem, 1584) == 1 &&
                      ge_get_u64_le(mem, 1576) == 32 &&
                      ge_get_u64_le(mem, 1608) == 132) ? 1 : 0 in
            ok == 1 ? (
              let em = ge_emit_report(mem, p0_ok_n, bk_ok_n, bk_429_n) in let wp_u = ge_wal_write_path(mem + 56384) in let ul_u = sys_unlinkat(0 - 100, mem + 56384, 0) in
              sys_exit(0 + ((cpr + cbr + sb_res + sp0 + sbk0 + sbk4 + cep + cl0 + cl1 + ic0 + ic1 + em + wp_u + ul_u) & 0))
            ) : (
              sys_exit(th_eq == 0 ? 21 : (wal_ok != 1 ? wal_ok : 20))
            )
          )
        )
      )
    )
  );
