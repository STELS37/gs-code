// gsd_e2e_pipeline.gs — Pure-GS zero-libc E2E Swarm Control-Plane -> Data-Plane -> Compute-Worker pipeline
// Master Plan v2.0 Contour 1 / Phase 3:
//   Layer 1: GCRA admission control (P0 contract-bump bypass vs bulk 429 + retry_after)
//   Layer 2: GSD1 RPC dispatch + Fibonacci 64-shard OCC + monotonic queue_seq + atomic micro-batch rollback + chained Merkle epoch
//   Layer 3: GSSR0001 stateless compute-worker request/response framing (FNV-1a-32 task_hash) & fail-closed tamper checks

effect(mmap)
fn ge_put_u32_le(base:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(base, off + 0, v & 255) in
  let b1 = buf_set_byte(base, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(base, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(base, off + 3, (v >> 24) & 255) in
  (b0 + b1 + b2 + b3) & 0;

effect(mmap)
fn ge_get_u32_le(base:int, off:int) -> int =
  let b0 = buf_byte(base, off + 0) in
  let b1 = buf_byte(base, off + 1) in
  let b2 = buf_byte(base, off + 2) in
  let b3 = buf_byte(base, off + 3) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

effect(mmap)
fn ge_put_u64_le(base:int, off:int, v:int) -> int =
  let l0 = ge_put_u32_le(base, off, v) in
  let l1 = ge_put_u32_le(base, off + 4, v >> 32) in
  (l0 + l1) & 0;

effect(mmap)
fn ge_get_u64_le(base:int, off:int) -> int =
  let lo = ge_get_u32_le(base, off) in
  let hi = ge_get_u32_le(base, off + 4) in
  lo | (hi << 32);

effect(mmap)
fn ge_copy_step(dst:int, i:int, src:int) -> int =
  let w = buf_set_byte(dst, i, buf_byte(src, i) & 255) in
  dst + (w & 0);

fn ge_mix64(a:int, b:int) -> int =
  let h0 = (a ^ b) * 1099511628211 in
  let h1 = h0 ^ (h0 >> 30) in
  h1 * 2685821657736338717;

fn ge_shard_id(key:int) -> int =
  ((key * 11400714819323198485) >> 56) & 63;

// --- Layer 1: GCRA admission (P0 priority lane=1 bypasses bulk throttle) ---
// state at mem + 49472: tat (u64)
// Returns 0 if admitted, 429 if throttled (writes retry_after to mem + 49480)
effect(mmap)
fn ge_gcra_admit(mem:int, lane:int, now_ms:int, emission_ms:int, burst_ms:int) -> int =
  lane == 1 ? (
    let wr = ge_put_u64_le(mem, 49480, 0) in
    0 + (wr & 0)
  ) :
  let tat = ge_get_u64_le(mem, 49472) in
  let base_tat = tat > now_ms ? tat : now_ms in
  let new_tat = base_tat + emission_ms in
  let allow_at = base_tat - burst_ms in
  now_ms < allow_at ? (
    let wr = ge_put_u64_le(mem, 49480, allow_at - now_ms) in
    429 + (wr & 0)
  ) : (
    let wt = ge_put_u64_le(mem, 49472, new_tat) in
    let wr = ge_put_u64_le(mem, 49480, 0) in
    0 + ((wt + wr) & 0)
  );

// --- Layer 2: GSD1 codec + 64-shard Fibonacci OCC + atomic micro-batch ---
effect(mmap)
fn ge_gsd1_encode(out:int, op_id:int, payload_ptr:int, payload_len:int) -> int =
  (op_id < 1 || op_id > 7 || payload_len < 0 || payload_len > 4088) ? (0 - 1) :
  let f0 = buf_set_byte(out, 0, 71) in
  let f1 = buf_set_byte(out, 1, 83) in
  let f2 = buf_set_byte(out, 2, 68) in
  let f3 = buf_set_byte(out, 3, 49) in
  let f4 = buf_set_byte(out, 4, op_id & 255) in
  let f5 = buf_set_byte(out, 5, 0) in
  let f6 = buf_set_byte(out, 6, (payload_len >> 8) & 255) in
  let f7 = buf_set_byte(out, 7, payload_len & 255) in
  let cp = payload_len == 0 ? 0 : (iterate(ge_copy_step, payload_len, out + 8, payload_ptr) & 0) in
  (8 + payload_len) + ((f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + cp) & 0);

effect(mmap)
fn ge_occ_find_step(st:int, idx:int, extra:int) -> int =
  let found = ge_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = ge_get_u64_le(st, 0) in
  let key = ge_get_u64_le(st, 8) in
  let probe = (ge_get_u64_le(st, 16) + idx) & 1023 in
  let slot_off = tbl + probe * 24 in
  let cur_k = ge_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? ge_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

effect(mmap)
fn ge_occ_find(mem:int, key:int) -> int =
  let st = mem + 49600 in
  let start = (key * 2654435761) & 1023 in
  let s0 = ge_put_u64_le(st, 0, mem + 512) in
  let s1 = ge_put_u64_le(st, 8, key) in
  let s2 = ge_put_u64_le(st, 16, start) in
  let s3 = ge_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(ge_occ_find_step, 1024, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  ge_get_u64_le(st, 24) + (run & 0);

effect(mmap)
fn ge_occ_commit(mem:int, key:int, expect_ver:int, lane:int, payload:int) -> int =
  let slot = ge_occ_find(mem, key) in
  slot < 0 ? 5 :
  let slot_off = mem + 512 + slot * 24 in
  let cur_k = ge_get_u64_le(slot_off, 0) in
  let cur_v = cur_k == 0 ? 0 : ge_get_u64_le(slot_off, 8) in
  cur_v != expect_ver ? 12 :
  let new_v = cur_v + 1 in
  let lv = (payload << 1) | (lane & 1) in
  let w0 = ge_put_u64_le(slot_off, 0, key) in
  let w1 = ge_put_u64_le(slot_off, 8, new_v) in
  let w2 = ge_put_u64_le(slot_off, 16, lv) in
  let sid = ge_shard_id(key) in
  let q_off = mem + 51200 + sid * 8 in
  let qseq = ge_get_u64_le(q_off, 0) + 1 in
  let wq = ge_put_u64_le(q_off, 0, qseq) in
  let h_off = mem + sid * 8 in
  let prev_h = ge_get_u64_le(h_off, 0) in
  let next_h = ge_mix64(prev_h, ge_mix64(key, ge_mix64(qseq, lv))) in
  let wh = ge_put_u64_le(h_off, 0, next_h) in
  let rc = ge_get_u64_le(mem, 49408) in
  let rwc = ge_put_u64_le(mem, 49408, rc + 1) in
  (w0 + w1 + w2 + wq + wh + rwc) & 0;

effect(mmap)
fn ge_tree_head_step(st:int, idx:int, extra:int) -> int =
  let heads = ge_get_u64_le(st, 0) in
  let acc = ge_get_u64_le(st, 8) in
  let h = ge_get_u64_le(heads + idx * 8, 0) in
  let nxt = ge_mix64(acc, h ^ (idx + 1)) in
  let w = ge_put_u64_le(st, 8, nxt) in
  st + ((w + extra) & 0);

effect(mmap)
fn ge_tree_head(mem:int) -> int =
  let st = mem + 49664 in
  let s0 = ge_put_u64_le(st, 0, mem) in
  let s1 = ge_put_u64_le(st, 8, 14695981039346656037) in
  let run = iterate(ge_tree_head_step, 64, st + ((s0 + s1) & 0), 0) in
  ge_get_u64_le(st, 8) + (run & 0);

effect(mmap)
fn ge_batch_begin(mem:int) -> int =
  let c0 = iterate(ge_copy_step, 512, mem + 53248, mem) in
  let c1 = iterate(ge_copy_step, 512, mem + 51712, mem + 51200) in
  let c2 = iterate(ge_copy_step, 24576, mem + 53760, mem + 512) in
  let s0 = ge_put_u64_le(mem, 49432, ge_get_u64_le(mem, 49408)) in
  (c0 + c1 + c2 + s0) & 0;

effect(mmap)
fn ge_batch_rollback(mem:int) -> int =
  let c0 = iterate(ge_copy_step, 512, mem, mem + 53248) in
  let c1 = iterate(ge_copy_step, 512, mem + 51200, mem + 51712) in
  let c2 = iterate(ge_copy_step, 24576, mem + 512, mem + 53760) in
  let s0 = ge_put_u64_le(mem, 49408, ge_get_u64_le(mem, 49432)) in
  (c0 + c1 + c2 + s0) & 0;

// --- Layer 3: GSSR0001 stateless compute-worker framing & dispatch ---
// Matches gssr_worker_dispatch.gs exactly (magic "GSSR0001", FNV-1a-32 task_hash)
fn ge_gssr_magic_lo() -> int = 1381192519;
fn ge_gssr_magic_hi() -> int = 825241648;

effect(mmap)
fn ge_gssr_hash_step(acc:int, i:int, ctx:int) -> int =
  let p = ge_get_u64_le(ctx, 0) in
  let off = ge_get_u32_le(ctx, 8) in
  let b = buf_byte(p, off + i) & 255 in
  ((acc ^ b) * 16777619) & 4294967295;

effect(mmap)
fn ge_gssr_task_hash(req_ptr:int, payload_len:int, ctx:int) -> int =
  let w0 = ge_put_u64_le(ctx, 0, req_ptr) in
  let w1 = ge_put_u32_le(ctx, 8, 8) in
  let h0 = iterate(ge_gssr_hash_step, 20, 2166136261, ctx + ((w0 + w1) & 0)) in
  let w2 = ge_put_u32_le(ctx, 8, 32) in
  let h1 = payload_len > 0 ? iterate(ge_gssr_hash_step, payload_len, h0, ctx + (w2 & 0)) : h0 in
  h1;

effect(mmap)
fn ge_gssr_encode(req_ptr:int, kind:int, timeout_ms:int, mem_kb:int, payload_ptr:int, payload_len:int, ctx:int) -> int =
  let w0 = ge_put_u32_le(req_ptr, 0, ge_gssr_magic_lo()) in
  let w1 = ge_put_u32_le(req_ptr, 4, ge_gssr_magic_hi()) in
  let w2 = ge_put_u32_le(req_ptr, 8, 1) in
  let w3 = ge_put_u32_le(req_ptr, 12, kind) in
  let w4 = ge_put_u32_le(req_ptr, 16, timeout_ms) in
  let w5 = ge_put_u32_le(req_ptr, 20, mem_kb) in
  let w6 = ge_put_u32_le(req_ptr, 24, payload_len) in
  let cp = payload_len > 0 ? (iterate(ge_copy_step, payload_len, req_ptr + 32, payload_ptr) & 0) : 0 in
  let h = ge_gssr_task_hash(req_ptr, payload_len, ctx) in
  let w7 = ge_put_u32_le(req_ptr, 28, h) in
  (32 + payload_len) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + cp + w7) & 0);

effect(mmap)
fn ge_gssr_write_resp(resp_ptr:int, status:int, task_hash:int) -> int =
  let w0 = ge_put_u32_le(resp_ptr, 0, ge_gssr_magic_lo()) in
  let w1 = ge_put_u32_le(resp_ptr, 4, ge_gssr_magic_hi()) in
  let w2 = ge_put_u32_le(resp_ptr, 8, status) in
  let w3 = ge_put_u32_le(resp_ptr, 12, status == 0 ? task_hash : 0) in
  status + ((w0 + w1 + w2 + w3) & 0);

effect(mmap)
fn ge_gssr_dispatch(req_ptr:int, req_len:int, resp_ptr:int, max_tmo:int, max_mem:int, ctx:int) -> int =
  req_len < 32 ? ge_gssr_write_resp(resp_ptr, 5, 0) :
  let mlo = ge_get_u32_le(req_ptr, 0) in
  let mhi = ge_get_u32_le(req_ptr, 4) in
  (mlo != ge_gssr_magic_lo() || mhi != ge_gssr_magic_hi()) ? ge_gssr_write_resp(resp_ptr, 1, 0) :
  let ver = ge_get_u32_le(req_ptr, 8) in
  ver != 1 ? ge_gssr_write_resp(resp_ptr, 2, 0) :
  let kind = ge_get_u32_le(req_ptr, 12) in
  (kind < 1 || kind > 3) ? ge_gssr_write_resp(resp_ptr, 3, 0) :
  let tmo = ge_get_u32_le(req_ptr, 16) in
  let mkb = ge_get_u32_le(req_ptr, 20) in
  let plen = ge_get_u32_le(req_ptr, 24) in
  (tmo < 1 || tmo > max_tmo || mkb < 64 || mkb > max_mem || plen < 0 || plen > 2048) ? ge_gssr_write_resp(resp_ptr, 4, 0) :
  req_len < 32 + plen ? ge_gssr_write_resp(resp_ptr, 5, 0) :
  let sh = ge_get_u32_le(req_ptr, 28) in
  let ah = ge_gssr_task_hash(req_ptr, plen, ctx) in
  sh != ah ? ge_gssr_write_resp(resp_ptr, 6, 0) :
  ge_gssr_write_resp(resp_ptr, 0, ah);

// Full live TCP loopback accept -> recv GSD1 -> dispatch -> send TREE_HEAD -> close (127.0.0.1:19475)
effect(mmap, net_tcp, write, read, close)
fn ge_tcp_rpc_e2e(mem:int, tree_head:int) -> int =
  let sa = mem + 49248 in
  let z0 = ge_put_u64_le(sa, 0, 0) in
  let z1 = ge_put_u64_le(sa, 8, 0) in
  let f0 = buf_set_byte(sa, 0, 2) in
  let p0 = buf_set_byte(sa, 2, 76) in
  let p1 = buf_set_byte(sa, 3, 19) in
  let a0 = buf_set_byte(sa, 4, 127) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, sa, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let cli = rl == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let rc = cli >= 0 ? sys_connect(cli, sa, 16) : (0 - 1) in
  let acc = rc == 0 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let cli_tx = mem + 102400 in
  let srv_rx = mem + 102464 in
  let srv_tx = mem + 102528 in
  let cli_rx = mem + 102592 in
  let pay = mem + 102656 in
  let f_len = ge_gsd1_encode(cli_tx, 7, pay, 0) in
  let nw = (acc >= 0 && f_len == 8) ? sys_write(cli, cli_tx, 8) : 0 in
  let nr = nw == 8 ? sys_read(acc, srv_rx, 8) : 0 in
  let m_ok = (nr == 8 && (buf_byte(srv_rx, 0) & 255) == 71 && (buf_byte(srv_rx, 1) & 255) == 83 && (buf_byte(srv_rx, 2) & 255) == 68 && (buf_byte(srv_rx, 3) & 255) == 49 && (buf_byte(srv_rx, 4) & 255) == 7 && (buf_byte(srv_rx, 7) & 255) == 0) ? 1 : 0 in
  let wp = ge_put_u64_le(pay, 0, tree_head) in
  let r_len = m_ok == 1 ? ge_gsd1_encode(srv_tx, 7, pay + (wp & 0), 8) : 0 in
  let sw = r_len == 16 ? sys_write(acc, srv_tx, 16) : 0 in
  let cr = sw == 16 ? sys_read(cli, cli_rx, 16) : 0 in
  let rx_ok = (cr == 16 && (buf_byte(cli_rx, 0) & 255) == 71 && (buf_byte(cli_rx, 3) & 255) == 49 && (buf_byte(cli_rx, 4) & 255) == 7 && (buf_byte(cli_rx, 7) & 255) == 8 && ge_get_u64_le(cli_rx, 8) == tree_head) ? 1 : 0 in
  let cl0 = acc >= 0 ? sys_close(acc) : 0 in
  let cl1 = cli >= 0 ? sys_close(cli) : 0 in
  let cl2 = sys_close(srv) in
  rx_ok + ((z0 + z1 + f0 + p0 + p1 + a0 + a3 + cl0 + cl1 + cl2) & 0);

effect(mmap, write)
fn ge_emit_ok(mem:int) -> int =
  let buf = mem + 50016 in
  let b0 = buf_set_byte(buf, 0, 69) in
  let b1 = buf_set_byte(buf, 1, 50) in
  let b2 = buf_set_byte(buf, 2, 69) in
  let b3 = buf_set_byte(buf, 3, 95) in
  let b4 = buf_set_byte(buf, 4, 79) in
  let b5 = buf_set_byte(buf, 5, 75) in
  let b6 = buf_set_byte(buf, 6, 10) in
  let w = sys_write(1, buf, 7) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w) & 0;

effect(mmap, write, read, net_tcp, close, exit_group)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(262144) in
  // 1. GCRA admission: burst=10ms, emission=10ms -> 2 bulk ok, 3rd throttled (429 + retry_after>0), P0 bypasses!
  let a1 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let a2 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let a3 = ge_gcra_admit(mem, 0, 1000, 10, 10) in
  let ra3 = ge_get_u64_le(mem, 49480) in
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
  let rbk_ok = (th2 == th1 && ge_get_u64_le(mem, 49408) == 2) ? 1 : 0 in
  // 4. GSSR0001 compute-worker: encode epoch TREE_HEAD payload, dispatch OK, then test tamper rejects
  let pay = mem + 50320 in
  let wp = ge_put_u64_le(pay, 0, th1) in
  let greq = mem + 94208 in
  let gresp = mem + 98304 in
  let gctx = mem + 49856 in
  let glen = ge_gssr_encode(greq, 1, 500, 4096, pay + (wp & 0), 8, gctx) in
  let gs_ok = ge_gssr_dispatch(greq, glen, gresp, 5000, 65536, gctx) in
  let gs_echo = ge_get_u32_le(gresp, 12) == ge_get_u32_le(greq, 28) ? 1 : 0 in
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
  let ob = ge_gssr_encode(greq, 1, 99999, 4096, pay, 8, gctx) in
  let gs_bg = ge_gssr_dispatch(greq, ob, gresp, 5000, 65536, gctx) in
  let gssr_ok = (gs_ok == 0 && gs_echo == 1 && gs_hm == 6 && gs_mg == 1 && gs_bg == 4) ? 1 : 0 in
  // 5. Real TCP loopback handshake (127.0.0.1:19475)
  let tcp = ge_tcp_rpc_e2e(mem, th1) in
  let all_ok = (gcra_ok == 1 && gsd_ok == 1 && rbk_ok == 1 && gssr_ok == 1 && tcp == 1) ? 1 : 0 in
  let eo = all_ok == 1 ? ge_emit_ok(mem) : 0 in
  sys_exit((all_ok == 1 ? 0 : 1) + ((bb1 + bb2 + rbk + tm + rs_b + bm + rs_m + eo) & 0));
