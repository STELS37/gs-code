import "gsd_cli_common.gs"
// gsd_e2e_pipeline.gs — Pure-GS zero-libc E2E Swarm Control-Plane -> Data-Plane -> Compute-Worker pipeline
// Master Plan v2.0 Contour 1 / Phase 3:
//   Layer 1: GCRA admission control (P0 contract-bump bypass vs bulk 429 + retry_after)
//   Layer 2: GSD1 RPC dispatch + Fibonacci 64-shard OCC + monotonic queue_seq + atomic micro-batch rollback + chained Merkle epoch
//   Layer 3: GSSR0001 stateless compute-worker request/response framing (FNV-1a-32 task_hash) & fail-closed tamper checks


/// Reads a 32-bit unsigned integer in little-endian order.
effect(mmap) fn gepw16_ge_get_u32_le(base:int, off:int) -> int = buf_u64(base, off) & 4294967295;

/// Stores a 64-bit unsigned integer in little-endian order.
effect(mmap) fn gepw16_ge_put_u64_le(base:int, off:int, v:int) -> int = buf_set_u64(base, off, v) & 0;


/// Copies one byte between source and destination buffers.
effect(mmap) fn ge_copy_step(dst:int, i:int, src:int) -> int =
  let w = buf_set_byte(dst, i, buf_byte(src, i) & 255) in
  dst + (w & 0);

/// gsd_e2e_pipeline: ge copy u64 step [effect(mmap)] (dst, i, src) -> int.
effect(mmap) fn ge_copy_u64_step(dst:int, i:int, src:int) -> int =
  let o = i * 8 in
  let w = buf_set_u64(dst, o, buf_u64(src, o)) in
  dst + (w & 0);


/// Computes the shard index for a given key.
fn ge_shard_id(key:int) -> int = ((key * 11400714819323198485) >> 56) & 63;

// --- Layer 1: GCRA admission (P0 priority lane=1 bypasses bulk throttle) ---
// state at mem + 49472: tat (u64)
// Returns 0 if admitted, 429 if throttled (writes retry_after to mem + 49480)
/// Evaluates GCRA rate-limiter admission for a request timestamp.
effect(mmap) fn ge_gcra_admit(mem:int, lane:int, now_ms:int, emission_ms:int, burst_ms:int) -> int =
  lane == 1 ? (
    let wr = buf_set_u64(mem, 49480, 0) in
    0 + (wr & 0)
  ) :
  let tat = buf_u64(mem, 49472) in
  let base_tat = tat > now_ms ? tat : now_ms in
  let new_tat = base_tat + emission_ms in
  let allow_at = base_tat - burst_ms in
  now_ms < allow_at ? (
    let wr = buf_set_u64(mem, 49480, allow_at - now_ms) in
    429 + (wr & 0)
  ) : (
    let wt = buf_set_u64(mem, 49472, new_tat) in
    let wr = buf_set_u64(mem, 49480, 0) in
    0 + ((wt + wr) & 0)
  );

// --- Layer 2: GSD1 codec + 64-shard Fibonacci OCC + atomic micro-batch ---
/// Encodes a GSD1 protocol frame into the output buffer.
effect(mmap) fn ge_gsd1_encode(out:int, op_id:int, payload_ptr:int, payload_len:int) -> int =
  (op_id < 1 || op_id > 7 || payload_len < 0 || payload_len > 4088) ? (0 - 1) :
  let f0 = (buf_set_u64(out, 0, 826561351) & 0) in
  let f1 = 0 in let f2 = 0 in let f3 = 0 in
  let f4 = buf_set_byte(out, 4, op_id & 255) in
  let f5 = buf_set_byte(out, 5, 0) in
  let f6 = buf_set_byte(out, 6, (payload_len >> 8) & 255) in
  let f7 = buf_set_byte(out, 7, payload_len & 255) in
  let cp = payload_len == 0 ? 0 : (iterate(ge_copy_step, payload_len, out + 8, payload_ptr) & 0) in
  (8 + payload_len) + ((f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + cp) & 0);

/// Checks one OCC table slot during key lookup.
effect(mmap) fn ge_occ_find_step(st:int, idx:int, extra:int) -> int =
  let found = buf_u64(st, 24) in
  found >= 0 ? st :
  let tbl = buf_u64(st, 0) in
  let key = buf_u64(st, 8) in
  let probe = (buf_u64(st, 16) + idx) & 1023 in
  let slot_off = tbl + probe * 24 in
  let cur_k = buf_u64(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? buf_set_u64(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

/// Searches the OCC table for an existing entry by key.
effect(mmap) fn ge_occ_find(mem:int, key:int) -> int =
  let st = mem + 49600 in
  let start = (key * 2654435761) & 1023 in
  let s0 = buf_set_u64(st, 0, mem + 512) in
  let s1 = buf_set_u64(st, 8, key) in
  let s2 = buf_set_u64(st, 16, start) in
  let s3 = buf_set_u64(st, 24, 0 - 1) in
  let run = iterate(ge_occ_find_step, 1024, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  buf_u64(st, 24) + (run & 0);

/// Applies an optimistic concurrency control commit if version and fence/lease match.
effect(mmap) fn ge_occ_commit(mem:int, key:int, expect_ver:int, lane:int, payload:int) -> int =
  let fl = gsd_c_fence_lease_ok(buf_u64(mem, 49888), buf_u64(mem, 49872), buf_u64(mem, 49896), buf_u64(mem, 49880)) in
  fl != 0 ? fl :
  let slot = ge_occ_find(mem, key) in
  slot < 0 ? 5 :
  let slot_off = mem + 512 + slot * 24 in
  let cur_k = buf_u64(slot_off, 0) in
  let cur_v = cur_k == 0 ? 0 : buf_u64(slot_off, 8) in
  cur_v != expect_ver ? 12 :
  let new_v = cur_v + 1 in
  let lv = (payload << 1) | (lane & 1) in
  let w0 = buf_set_u64(slot_off, 0, key) in
  let w1 = buf_set_u64(slot_off, 8, new_v) in
  let w2 = buf_set_u64(slot_off, 16, lv) in
  let sid = ge_shard_id(key) in
  let q_off = mem + 51200 + sid * 8 in
  let qseq = buf_u64(q_off, 0) + 1 in
  let wq = buf_set_u64(q_off, 0, qseq) in
  let h_off = mem + sid * 8 in
  let prev_h = buf_u64(h_off, 0) in
  let next_h = gsd_c_mix64(prev_h, gsd_c_mix64(key, gsd_c_mix64(qseq, lv))) in
  let wh = buf_set_u64(h_off, 0, next_h) in
  let rc = buf_u64(mem, 49408) in
  let rwc = buf_set_u64(mem, 49408, rc + 1) in
  (w0 + w1 + w2 + wq + wh + rwc) & 0;

/// Inspects one tree entry while locating the current head.
effect(mmap) fn ge_tree_head_step(st:int, idx:int, extra:int) -> int =
  let heads = buf_u64(st, 0) in
  let acc = buf_u64(st, 8) in
  let h = buf_u64(heads + idx * 8, 0) in
  let nxt = gsd_c_mix64(acc, h ^ (idx + 1)) in
  let w = buf_set_u64(st, 8, nxt) in
  st + ((w + extra) & 0);

/// Returns the current head version/digest for a shard tree.
effect(mmap) fn ge_tree_head(mem:int) -> int =
  let st = mem + 49664 in
  let s0 = buf_set_u64(st, 0, mem) in
  let s1 = buf_set_u64(st, 8, 14695981039346656037) in
  let run = iterate(ge_tree_head_step, 64, st + ((s0 + s1) & 0), 0) in
  buf_u64(st, 8) + (run & 0);

/// Initializes a new transactional E2E batch state.
effect(mmap) fn ge_batch_begin(mem:int) -> int =
  let c0 = iterate(ge_copy_u64_step, 64, mem + 53248, mem) in
  let c1 = iterate(ge_copy_u64_step, 64, mem + 51712, mem + 51200) in
  let c2 = iterate(ge_copy_u64_step, 3072, mem + 53760, mem + 512) in
  let s0 = buf_set_u64(mem, 49432, buf_u64(mem, 49408)) in
  (c0 + c1 + c2 + s0) & 0;

/// Reverts staged mutations from an aborted E2E batch.
effect(mmap) fn ge_batch_rollback(mem:int) -> int =
  let c0 = iterate(ge_copy_u64_step, 64, mem, mem + 53248) in
  let c1 = iterate(ge_copy_u64_step, 64, mem + 51200, mem + 51712) in
  let c2 = iterate(ge_copy_u64_step, 3072, mem + 512, mem + 53760) in
  let s0 = buf_set_u64(mem, 49408, buf_u64(mem, 49432)) in
  (c0 + c1 + c2 + s0) & 0;

// --- Layer 3: GSSR0001 stateless compute-worker framing & dispatch ---
// Matches gssr_worker_dispatch.gs exactly (magic "GSSR0001", FNV-1a-32 task_hash)
/// Returns the low 64-bit word of the GSSR protocol magic.
fn ge_gssr_magic_lo() -> int = 1381192519;
/// Returns the high 64-bit word of the GSSR protocol magic.
fn ge_gssr_magic_hi() -> int = 825241648;

/// Mixes one byte into the GSSR task hash accumulator.
effect(mmap) fn ge_gssr_hash_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let off = gepw16_ge_get_u32_le(ctx, 8) in
  let b = buf_byte(p, off + i) & 255 in
  ((acc ^ b) * 16777619) & 4294967295;

/// Computes the hash digest for a GSSR task payload.
effect(mmap) fn ge_gssr_task_hash(req_ptr:int, payload_len:int, ctx:int) -> int =
  let w0 = buf_set_u64(ctx, 0, req_ptr) in
  let w1 = gsd_c_put_u32_le(ctx, 8, 8) in
  let h0 = iterate(ge_gssr_hash_step, 20, 2166136261, ctx + ((w0 + w1) & 0)) in
  let w2 = gsd_c_put_u32_le(ctx, 8, 32) in
  let h1 = payload_len > 0 ? iterate(ge_gssr_hash_step, payload_len, h0, ctx + (w2 & 0)) : h0 in
  h1;

/// Encodes a GSSR task request into wire format (kp packs kind|(payload_len<<32)).
effect(mmap) fn ge_gssr_encode(req_ptr:int, kp:int, timeout_ms:int, mem_kb:int, payload_ptr:int, ctx:int) -> int =
  let kind = kp & 4294967295 in
  let payload_len = (kp >> 32) & 4294967295 in
  let w0 = gsd_c_put_u32_le(req_ptr, 0, ge_gssr_magic_lo()) in
  let w1 = gsd_c_put_u32_le(req_ptr, 4, ge_gssr_magic_hi()) in
  let w2 = gsd_c_put_u32_le(req_ptr, 8, 1) in
  let w3 = gsd_c_put_u32_le(req_ptr, 12, kind) in
  let w4 = gsd_c_put_u32_le(req_ptr, 16, timeout_ms) in
  let w5 = gsd_c_put_u32_le(req_ptr, 20, mem_kb) in
  let w6 = gsd_c_put_u32_le(req_ptr, 24, payload_len) in
  let cp = payload_len > 0 ? (iterate(ge_copy_step, payload_len, req_ptr + 32, payload_ptr) & 0) : 0 in
  let h = ge_gssr_task_hash(req_ptr, payload_len, ctx) in
  let w7 = gsd_c_put_u32_le(req_ptr, 28, h) in
  (32 + payload_len) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + cp + w7) & 0);

/// Serializes a GSSR response frame into the output buffer.
effect(mmap) fn ge_gssr_write_resp(resp_ptr:int, status:int, task_hash:int) -> int =
  let w0 = gsd_c_put_u32_le(resp_ptr, 0, ge_gssr_magic_lo()) in
  let w1 = gsd_c_put_u32_le(resp_ptr, 4, ge_gssr_magic_hi()) in
  let w2 = gsd_c_put_u32_le(resp_ptr, 8, status) in
  let w3 = gsd_c_put_u32_le(resp_ptr, 12, status == 0 ? task_hash : 0) in
  status + ((w0 + w1 + w2 + w3) & 0);

/// Dispatches an encoded GSSR task request in-process after fence/lease check.
effect(mmap) fn ge_gssr_dispatch(req_ptr:int, req_len:int, resp_ptr:int, max_tmo:int, max_mem:int, ctx:int) -> int =
  let fl = gsd_c_fence_lease_ok(buf_u64(ctx, 32), buf_u64(ctx, 16), buf_u64(ctx, 40), buf_u64(ctx, 24)) in
  fl != 0 ? ge_gssr_write_resp(resp_ptr, fl, 0) :
  req_len < 32 ? ge_gssr_write_resp(resp_ptr, 5, 0) :
  let mlo = gepw16_ge_get_u32_le(req_ptr, 0) in
  let mhi = gepw16_ge_get_u32_le(req_ptr, 4) in
  (mlo != ge_gssr_magic_lo() || mhi != ge_gssr_magic_hi()) ? ge_gssr_write_resp(resp_ptr, 1, 0) :
  let ver = gepw16_ge_get_u32_le(req_ptr, 8) in
  ver != 1 ? ge_gssr_write_resp(resp_ptr, 2, 0) :
  let kind = gepw16_ge_get_u32_le(req_ptr, 12) in
  (kind < 1 || kind > 3) ? ge_gssr_write_resp(resp_ptr, 3, 0) :
  let tmo = gepw16_ge_get_u32_le(req_ptr, 16) in
  let mkb = gepw16_ge_get_u32_le(req_ptr, 20) in
  let plen = gepw16_ge_get_u32_le(req_ptr, 24) in
  (tmo < 1 || tmo > max_tmo || mkb < 64 || mkb > max_mem || plen < 0 || plen > 2048) ? ge_gssr_write_resp(resp_ptr, 4, 0) :
  req_len < 32 + plen ? ge_gssr_write_resp(resp_ptr, 5, 0) :
  let sh = gepw16_ge_get_u32_le(req_ptr, 28) in
  let ah = ge_gssr_task_hash(req_ptr, plen, ctx) in
  sh != ah ? ge_gssr_write_resp(resp_ptr, 6, 0) :
  ge_gssr_write_resp(resp_ptr, 0, ah);

/// Attempts one bind/port retry for the loopback E2E listener.
effect(mmap, net_tcp) fn ge_bind_retry_step(acc:int, i:int, mem:int) -> int =
  acc >= 0 ? acc :
  let srv = buf_u64(mem, 49264) in
  let sa = mem + 49248 in
  let port = 19475 + i in
  let p0 = buf_set_byte(sa, 2, (port >> 8) & 255) in
  let p1 = buf_set_byte(sa, 3, port & 255) in
  let b = sys_bind(srv, sa + ((p0 + p1) & 0), 16) in
  b == 0 ? port : (0 - 1);

// Full live TCP loopback accept -> recv GSD1 -> dispatch -> send TREE_HEAD -> close (127.0.0.1:ephemeral 19475..19538)
/// Runs the end-to-end TCP RPC pipeline verification.
effect(mmap, net_tcp, write, read, close) fn ge_tcp_rpc_e2e(mem:int, tree_head:int) -> int =
  let sa = mem + 49248 in
  let z0 = buf_set_u64(sa, 0, 0) in
  let z1 = buf_set_u64(sa, 8, 0) in
  let f0 = buf_set_byte(sa, 0, 2) in
  let a0 = buf_set_byte(sa, 4, 127) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let sv = buf_set_u64(mem, 49264, srv) in
  let r_port = iterate(ge_bind_retry_step, 64, 0 - 1, mem + (sv & 0)) in
  let rb = r_port >= 0 ? 0 : (0 - 1) in
  let p0 = r_port >= 0 ? buf_set_byte(sa, 2, (r_port >> 8) & 255) : 0 in
  let p1 = r_port >= 0 ? buf_set_byte(sa, 3, r_port & 255) : 0 in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let cli = rl == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let rc = cli >= 0 ? sys_connect(cli, sa, 16) : (0 - 1) in
  let acc = rc == 0 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let cli_tx = mem + 102400 in
  let srv_rx = mem + 102464 in
  let srv_tx = mem + 102528 in
  let cli_rx = mem + 102592 in
  let pay = mem + 102656 in
  let _tv0 = buf_set_u64(cli_tx, 0, 5) in
  let _tv1 = buf_set_u64(cli_tx, 8, 0) in
  let _so1 = acc >= 0 ? sys_setsockopt(acc, 1, 20, cli_tx + ((_tv0 + _tv1) & 0), 16) : 0 in
  let _so2 = acc >= 0 ? sys_setsockopt(acc, 1, 21, cli_tx + (_so1 & 0), 16) : 0 in
  let f_len = ge_gsd1_encode(cli_tx + (_so2 & 0), 7, pay, 0) in
  let nw = (acc >= 0 && f_len == 8) ? sys_write(cli, cli_tx, 8) : 0 in
  let nr = nw == 8 ? sys_read(acc, srv_rx, 8) : 0 in
  let m_ok = (nr == 8 && (buf_byte(srv_rx, 0) & 255) == 71 && (buf_byte(srv_rx, 1) & 255) == 83 && (buf_byte(srv_rx, 2) & 255) == 68 && (buf_byte(srv_rx, 3) & 255) == 49 && (buf_byte(srv_rx, 4) & 255) == 7 && (buf_byte(srv_rx, 7) & 255) == 0) ? 1 : 0 in
  let wp = buf_set_u64(pay, 0, tree_head) in
  let r_len = m_ok == 1 ? ge_gsd1_encode(srv_tx, 7, pay + (wp & 0), 8) : 0 in
  let sw = r_len == 16 ? sys_write(acc, srv_tx, 16) : 0 in
  let cr = sw == 16 ? sys_read(cli, cli_rx, 16) : 0 in
  let rx_ok = (cr == 16 && (buf_byte(cli_rx, 0) & 255) == 71 && (buf_byte(cli_rx, 3) & 255) == 49 && (buf_byte(cli_rx, 4) & 255) == 7 && (buf_byte(cli_rx, 7) & 255) == 8 && buf_u64(cli_rx, 8) == tree_head) ? 1 : 0 in
  let cl0 = acc >= 0 ? sys_close(acc) : 0 in
  let cl1 = cli >= 0 ? sys_close(cli) : 0 in
  let cl2 = sys_close(srv) in
  rx_ok + ((z0 + z1 + f0 + p0 + p1 + a0 + a3 + cl0 + cl1 + cl2) & 0);

/// Emits the E2E pipeline OK summary line to stdout.
effect(mmap, write) fn ge_emit_ok(mem:int) -> int =
  let buf = mem + 50016 in
  let b0 = (buf_set_u64(buf, 0, 2897554039976517) & 0) in
  let b1 = 0 in let b2 = 0 in let b3 = 0 in let b4 = 0 in let b5 = 0 in let b6 = 0 in
  let w = sys_write(1, buf, 7) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w) & 0;


// === Phase 2-3: Speculative Micro-Batch Bisect O(log K) & Proof-Carry Cache ===
// Free arena slice inside sys_mmap_rw(262144):
//   131072 .. 133119 : mixed P0/bulk 64-tx micro-batch table (64 * 32 B)
//   133120 .. 133247 : bisect state/counters (probes, lo, hi, done)
//   139264 .. 143359 : 64-slot proof-carry cache (64 * 64 B)

/// Computes the synthetic transaction value for sandbox self-test.
effect(mmap) fn ge_sb_tx(mem:int, idx:int) -> int = mem + 131072 + (idx << 5);

/// Initializes one slot in the sandbox bisection table.
effect(mmap) fn ge_sb_init_step(acc:int, i:int, mem:int) -> int =
  let tp = ge_sb_tx(mem, i) in
  let w0 = buf_set_u64(tp, 0, 200 + i) in
  let w1 = buf_set_u64(tp, 8, (i & 7) | ((i & 3) == 0 ? 16 : 0)) in
  let w2 = buf_set_u64(tp, 16, 0) in
  let w3 = buf_set_u64(tp, 24, 0) in
  acc + ((w0 + w1 + w2 + w3) & 0) + 1;

/// Probes one transaction step during sandbox verification.
effect(mmap) fn ge_sb_probe_step(acc:int, off:int, ctx:int) -> int =
  acc == 1 ? 1 :
  (let mem = buf_u64(ctx, 0) in
   let lo = buf_u64(ctx, 8) in
   let tp = ge_sb_tx(mem, lo + off) in
   (buf_u64(tp, 16) != 2 && buf_u64(tp, 24) == 1) ? 1 : 0);

/// Runs the sandbox probe across a transaction range.
effect(mmap) fn ge_sb_probe(mem:int, lo:int, len:int) -> int =
  let pr = buf_u64(mem, 133120) in
  let wp = buf_set_u64(mem, 133120, pr + 1) in
  let ctx = mem + 133168 in
  let w0 = buf_set_u64(ctx, 0, mem) in
  let w1 = buf_set_u64(ctx, 8, lo) in
  iterate(ge_sb_probe_step, len, 0, ctx + ((wp + w0 + w1) & 0));

/// Executes one bisection step isolating a failing transaction.
effect(mmap) fn ge_sb_bisect_step(acc:int, step:int, mem:int) -> int =
  buf_u64(mem, 133152) == 1 ? acc :
  (let lo = buf_u64(mem, 133136) in
   let hi = buf_u64(mem, 133144) in
   hi - lo <= 1 ?
     (let wi = buf_set_u64(ge_sb_tx(mem, lo), 16, 2) in
      let wd = buf_set_u64(mem, 133152, 1) in
      lo + ((wi + wd) & 0)) :
     (let mid = (lo + hi) >> 1 in
      ge_sb_probe(mem, lo, mid - lo) == 1 ?
        (let wh = buf_set_u64(mem, 133144, mid) in acc + (wh & 0)) :
        (let wl = buf_set_u64(mem, 133136, mid) in acc + (wl & 0))));

/// Applies one commit step during sandbox self-test.
effect(mmap) fn ge_sb_commit_step(acc:int, i:int, mem:int) -> int =
  let tp = ge_sb_tx(mem, i) in
  buf_u64(tp, 16) == 0 ?
    (let w = buf_set_u64(tp, 16, 1) in acc + 1 + (w & 0)) : acc;

/// Runs the built-in sandbox bisection self-tests.
effect(mmap) fn ge_sb_selftest(mem:int) -> int =
  let wp = buf_set_u64(mem, 133120, 0) in
  let wl = buf_set_u64(mem, 133136, 0) in
  let wh = buf_set_u64(mem, 133144, 64) in
  let wd = buf_set_u64(mem, 133152, 0) in
  let ini = iterate(ge_sb_init_step, 64, 0, mem + ((wp + wl + wh + wd) & 0)) in
  let pz = buf_set_u64(ge_sb_tx(mem + (ini & 0), 37), 24, 1) in
  let iso = iterate(ge_sb_bisect_step, 12, -1, mem + (pz & 0)) in
  let probes = buf_u64(mem, 133120) in
  let com = iterate(ge_sb_commit_step, 64, 0, mem) in
  (iso == 37 && probes <= 6 && com == 63 && buf_u64(ge_sb_tx(mem, 37), 16) == 2 && buf_u64(ge_sb_tx(mem, 0), 16) == 1) ? 1 : 0;

/// Mixes key bits for proof-cache slot hashing.
effect(mmap) fn ge_pc_mix(a:int, b:int) -> int = ((a ^ b) * 1099511628211) + 1469598103934665603;

/// Derives the proof-cache lookup key for a transaction.
effect(mmap) fn ge_pc_key(sym:int, ep:int, deps:int) -> int = ge_pc_mix(ge_pc_mix(sym, ep), deps);

/// Computes the proof digest stored in the proof cache.
effect(mmap) fn ge_pc_proof(key:int, verdict:int) -> int = ge_pc_mix(key ^ 306340664881, verdict);

/// Maps a proof-cache key to its slot index.
effect(mmap) fn ge_pc_slot(mem:int, key:int) -> int = mem + 139264 + ((key & 63) << 6);

/// Stores a key/proof entry into the proof cache.
effect(mmap) fn ge_pc_store(mem:int, sym:int, ep:int, deps:int, verdict:int) -> int =
  let k = ge_pc_key(sym, ep, deps) in
  let sp = ge_pc_slot(mem, k) in
  let w0 = buf_set_u64(sp, 0, 1) in
  let w1 = buf_set_u64(sp, 8, k) in
  let w2 = buf_set_u64(sp, 16, ep) in
  let w3 = buf_set_u64(sp, 24, verdict) in
  let w4 = buf_set_u64(sp, 32, ge_pc_proof(k, verdict)) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Looks up a cached proof entry by key.
effect(mmap) fn ge_pc_lookup(mem:int, sym:int, ep:int, deps:int) -> int =
  let k = ge_pc_key(sym, ep, deps) in
  let sp = ge_pc_slot(mem, k) in
  buf_u64(sp, 0) != 1 ? 1 :
  (buf_u64(sp, 8) != k || buf_u64(sp, 16) != ep ? 1 :
  (let v = buf_u64(sp, 24) in
   buf_u64(sp, 32) != ge_pc_proof(k, v) ? 2 :
   (v == 1 ? 0 : 1)));

/// Runs the built-in proof-cache self-tests.
effect(mmap) fn ge_pc_selftest(mem:int, deps:int) -> int =
  let s0 = ge_pc_store(mem, 42, 5, deps, 1) in
  let hit = ge_pc_lookup(mem + (s0 & 0), 42, 5, deps) in
  let miss_ep = ge_pc_lookup(mem, 42, 6, deps) in
  let sp = ge_pc_slot(mem, ge_pc_key(42, 5, deps)) in
  let tf = buf_set_u64(sp, 32, 1 ^ buf_u64(sp, 32)) in
  let bad = ge_pc_lookup(mem + (tf & 0), 42, 5, deps) in
  (hit == 0 && miss_ep == 1 && bad == 2) ? 1 : 0;

/// Installs SIG_IGN for SIGPIPE to prevent abrupt exits.
effect(mmap, proc) fn gepw16_ignore_sigpipe(act:int) -> int =
  let z0 = buf_set_u64(act, 0, 1) in let z1 = buf_set_u64(act, 8, 0) in
  let z2 = buf_set_u64(act, 16, 0) in let z3 = buf_set_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + ((z0 + z1 + z2 + z3) & 0), 0, 8) & 0;

/// Tests positive, stale-epoch (7), and expired-lease (3) fence/lease guards.
effect(mmap) fn ge_fence_lease_selftest(mem:int, greq:int, glen:int, gresp:int, gctx:int) -> int =
  let cnt0 = buf_u64(mem, 49408) in
  let _s0 = buf_set_u64(mem, 49872, 1) + buf_set_u64(mem, 49880, 1000) + buf_set_u64(mem, 49888, 0) + buf_set_u64(mem, 49896, 2000) in
  let o_se = ge_occ_commit(mem, 40, 0, 0, 444) in
  let g_se = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let _s1 = buf_set_u64(mem, 49888, 1) + buf_set_u64(mem, 49880, 2000) in
  let o_ex = ge_occ_commit(mem, 40, 0, 0, 444) in
  let g_ex = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let cnt1 = buf_u64(mem, 49408) in
  let _s2 = buf_set_u64(mem, 49872, 1) + buf_set_u64(mem, 49880, 1000) + buf_set_u64(mem, 49888, 1) + buf_set_u64(mem, 49896, 2000) in
  let g_ok = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  (o_se == 7 && g_se == 7 && o_ex == 3 && g_ex == 3 && cnt1 == cnt0 && g_ok == 0) ? 1 : 0;

/// Entry point for gsd_e2e_pipeline CLI.
effect(mmap, proc, write, read, net_tcp, close, exit_group) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(262144) in let _sp = gepw16_ignore_sigpipe(mem + 102400) in
  let _fl0 = buf_set_u64(mem, 49872, 1) + buf_set_u64(mem, 49880, 1000) + buf_set_u64(mem, 49888, 1) + buf_set_u64(mem, 49896, 2000) in
  // 1. GCRA admission: burst=10ms, emission=10ms -> 2 bulk ok, 3rd throttled (429 + retry_after>0), P0 bypasses!
  let a1 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let a2 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let a3 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let ra3 = buf_u64(mem, 49480) in
  let p0 = ge_gcra_admit(mem, 1, 1000, 10, 10) in
  let gcra_ok = (a1 == 0 && a2 == 0 && a3 == 429 && ra3 > 0 && p0 == 0) ? 1 : 0 in
  // 2. GSD1 micro-batch #1: commit admitted bulk (key 10, lane 0) + P0 contract-bump (key 20, lane 1)
  let bb1 = ge_batch_begin(mem) in
  let c1 = ge_occ_commit(mem, 10, 0, 0, 111) in
  let c2 = ge_occ_commit(mem, 20, 0, 1, 222) in
  let f1 = ge_gsd1_encode(mem + 81920, 7, mem + 50320, 0) in
  let th1 = ge_tree_head(mem) in
  let gsd_ok = (c1 == 0 && c2 == 0 && f1 == 8 && th1 != 0) ? 1 : 0 in
  // 3. Micro-batch #2: stage valid tx (key 30), hit OCC conflict on key 10 -> atomic rollback!
  let bb2 = ge_batch_begin(mem) in
  let c3 = ge_occ_commit(mem, 30, 0, 0, 333) in
  let con = ge_occ_commit(mem, 10, 0, 0, 999) in
  let rbk = (c3 == 0 && con == 12) ? ge_batch_rollback(mem) : 0 in
  let th2 = ge_tree_head(mem) in
  let rbk_ok = (th2 == th1 && buf_u64(mem, 49408) == 2) ? 1 : 0 in
  // 4. GSSR0001 compute-worker: encode epoch TREE_HEAD payload, dispatch OK, then test tamper rejects
  let pay = mem + 50320 in
  let wp = buf_set_u64(pay, 0, th1) in
  let greq = mem + 94208 in
  let gresp = mem + 98304 in
  let gctx = mem + 49856 in
  let glen = ge_gssr_encode(greq, 1 | (8 << 32), 500, 4096, pay + (wp & 0), gctx) in
  let gs_ok = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let gs_echo = gepw16_ge_get_u32_le(gresp, 12) == gepw16_ge_get_u32_le(greq, 28) ? 1 : 0 in
  // 4a. Tampered payload -> HASH_MISMATCH (6)
  let orig_b = buf_byte(greq, 32) in
  let tm = buf_set_byte(greq, 32, orig_b ^ 1) in
  let gs_hm = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let rs_b = buf_set_byte(greq, 32, orig_b) in
  // 4b. Bad magic -> BAD_MAGIC (1)
  let bm = buf_set_byte(greq, 0, 88) in
  let gs_mg = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let rs_m = buf_set_byte(greq, 0, 71) in
  // 4c. Over-budget timeout -> BUDGET_EXCEEDED (4)
  let ob = ge_gssr_encode(greq, 1 | (8 << 32), 99999, 4096, pay, gctx) in
  let gs_bg = ge_gssr_dispatch(greq, ob, gresp, 5000, 65536, gctx) in
  let gssr_ok = (gs_ok == 0 && gs_echo == 1 && gs_hm == 6 && gs_mg == 1 && gs_bg == 4) ? 1 : 0 in
  // 5. Real TCP loopback handshake (127.0.0.1:19475)
  let tcp = ge_tcp_rpc_e2e(mem, th1) in
  // 6. Speculative O(log K) bisect on mixed P0/bulk 64-tx batch + proof-carry cache
  let bsp = ge_sb_selftest(mem) in
  let pcv = ge_pc_selftest(mem, th1) in
  let _gr = ge_gssr_encode(greq, 1 | (8 << 32), 500, 4096, pay, gctx) in
  let flv = ge_fence_lease_selftest(mem, greq, _gr, gresp, gctx) in
  let all_ok = (gcra_ok == 1 && gsd_ok == 1 && rbk_ok == 1 && gssr_ok == 1 && tcp == 1 && bsp == 1 && pcv == 1 && flv == 1) ? 1 : 0 in
  let eo = all_ok == 1 ? ge_emit_ok(mem) : 0 in
  sys_exit((all_ok == 1 ? 0 : 1) + ((bb1 + bb2 + rbk + tm + rs_b + bm + rs_m + eo) & 0));
