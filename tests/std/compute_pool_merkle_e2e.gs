// std/compute_pool_merkle_e2e.gs — Pure-GS Zero-Libc Phase 3 Control Plane <-> Compute Plane E2E
// Stateless 4-worker least-loaded pool + keyed chained Merkle receipts + shared CAS handoff
// + live TCP loopback + persistent WAL receipt chain recovery & fail-closed tamper rejects.
import "std/arena.gs"

// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// KV write-ahead log (WAL) core: kvc valid op. params: (op_type: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;
/// KV write-ahead log (WAL) core: kvc check crc and seq. params: (expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_kvc_check_crc_and_seq(expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int) -> int =
  ((expected_crc == 0) || (actual_crc == 0) || (expected_crc != actual_crc)) ? 505 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 508 : 0;
/// KV write-ahead log (WAL) core: kvc check frame bounds. params: (op_type: int, key_len: int, val_len: int, avail_bytes: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_kvc_check_frame_bounds(op_type: int, key_len: int, val_len: int, avail_bytes: int) -> int =
  (w30_compute_po_6_kvc_valid_op(op_type) == 0) ? 503 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;
/// KV write-ahead log (WAL) core: kvc check frame header. params: (magic: int, version: int, op_type: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_kvc_check_frame_header(magic: int, version: int, op_type: int, flags: int) -> int =
  (magic != w30_compute_po_6_kvc_magic()) ? 501 :
  (version != 1) ? 502 :
  (w30_compute_po_6_kvc_valid_op(op_type) == 0) ? 503 :
  (flags != 0) ? 503 : 0;
/// KV write-ahead log (WAL) core: std kv wal verify record. params: (magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = w30_compute_po_6_kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = w30_compute_po_6_kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  w30_compute_po_6_kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);
/// KV write-ahead log (WAL) core: kvc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_po_6_kvc_magic() -> int = 1196641110;
/// [bits] u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn w30_compute_po_6_u32(x:int) -> int = x & 4294967295;
// === End inlined leaf helpers ===


fn cpm_key() -> int = 2790339411; // Worker cluster HMAC-style keyed FNV seed

effect(mmap, write)
fn cpm_write_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  (acc < 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_write(fd, buf + off, total - off) in
  n <= 0 ? (0 - 1) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

effect(mmap, write)
fn cpm_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cpm_write_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn cpm_read_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  let eof = k_get_u32_le(ctx, 20) in
  (eof != 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_read(fd, buf + off, total - off) in
  n <= 0 ?
    let _e = k_put_u32_le(ctx, 20, 1) in
    acc + (_e & 0) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

effect(mmap, read)
fn cpm_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cpm_read_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn cpm_fnv_step(acc:int, i:int, ctx:int) -> int =
  let p = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 8) in
  ((acc ^ kb(p, off + i)) * 16777619) & 4294967295;

effect(mmap)
fn cpm_fnv_keyed(ptr:int, off:int, len:int, key:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, ptr) in
  let _1 = k_put_u32_le(ctx, 8, off) in
  let h = iterate(cpm_fnv_step, len, (2166136261 ^ key) & 4294967295, ctx) in
  h + ((_0 + _1) & 0);

// Least-loaded worker picker across 4 slots at loads_ptr (u32[4])
effect(mmap)
fn cpm_pick_worker_step(acc:int, i:int, loads_ptr:int) -> int =
  k_get_u32_le(loads_ptr, i * 4) < k_get_u32_le(loads_ptr, acc * 4) ? i : acc;

effect(mmap)
fn cpm_pick_worker(loads_ptr:int) -> int =
  iterate(cpm_pick_worker_step, 4, 0, loads_ptr);

// Mix receipt MAC over (prev_root, task_hash, worker_id, delta_hash, lease_exp) using cluster key
fn cpm_mix(h:int, v:int) -> int = ((h ^ (v & 4294967295)) * 16777619) & 4294967295;

fn cpm_sign_receipt(prev_root:int, task_hash:int, worker_id:int, delta_hash:int, lease_exp:int) -> int =
  let h0 = cpm_mix((2166136261 ^ cpm_key()) & 4294967295, prev_root) in
  let h1 = cpm_mix(h0, task_hash) in
  let h2 = cpm_mix(h1, worker_id) in
  let h3 = cpm_mix(h2, delta_hash) in
  cpm_mix(h3, lease_exp);

fn cpm_merkle_next(prev_root:int, mac:int) -> int =
  cpm_mix(cpm_mix(2166136261, prev_root), mac);

// Receipt WAL record (48 B): 28 B std/kv_wal hdr + 20 B payload [prev_root, task_hash, worker_id, delta_hash, mac]
effect(mmap)
fn cpm_wal_append(wal:int, off:int, seq:int, prev_root:int, task_hash:int, worker_id:int, delta_hash:int, mac:int, fctx:int) -> int =
  let r = wal + off in
  let _p0 = k_put_u32_le(r, 28, prev_root) in
  let _p1 = k_put_u32_le(r, 32, task_hash) in
  let _p2 = k_put_u32_le(r, 36, worker_id) in
  let _p3 = k_put_u32_le(r, 40, delta_hash) in
  let _p4 = k_put_u32_le(r, 44, mac) in
  let crc = cpm_fnv_keyed(r, 28, 20, 0, fctx) in
  let _h0 = k_put_u32_le(r, 0, w30_compute_po_6_kvc_magic()) in
  let _h1 = k_put_u32_le(r, 4, 1) in
  let _h2 = k_put_u32_le(r, 8, 2) in
  let _h3 = k_put_u32_le(r, 12, seq) in
  let _h4 = k_put_u32_le(r, 16, 12) in
  let _h5 = k_put_u32_le(r, 20, 8) in
  let _h6 = k_put_u32_le(r, 24, crc) in
  (off + 48) + ((_p0 + _p1 + _p2 + _p3 + _p4 + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6) & 0);

effect(mmap)
fn cpm_wal_verify_one(wal:int, off:int, file_sz:int, prev_seq:int, fctx:int) -> int =
  let avail = file_sz - off in
  avail < 48 ? 506 :
  let r = wal + off in
  let magic = k_get_u32_le(r, 0) in
  let ver = k_get_u32_le(r, 4) in
  let op = k_get_u32_le(r, 8) in
  let seq = k_get_u32_le(r, 12) in
  let klen = k_get_u32_le(r, 16) in
  let vlen = k_get_u32_le(r, 20) in
  let stored = k_get_u32_le(r, 24) in
  let actual = (klen == 12 && vlen == 8) ? cpm_fnv_keyed(r, 28, 20, 0, fctx) : 0 in
  w30_compute_po_6_std_kv_wal_verify_record(magic, ver, op, 0, klen, vlen, avail - 4, stored, actual, prev_seq, seq);

// Replay ctx: +0=wal(u64), +8=sz(u32), +12=off(u32), +16=prev_seq(u32), +20=halted(u32), +24=last_rc(u32), +28=root(u32), +32=fctx(u64)
effect(mmap)
fn cpm_wal_replay_step(acc:int, i:int, rctx:int) -> int =
  let halted = k_get_u32_le(rctx, 20) in
  let wal = k_get_u64_le(rctx, 0) in
  let sz = k_get_u32_le(rctx, 8) in
  let off = k_get_u32_le(rctx, 12) in
  let prev_seq = k_get_u32_le(rctx, 16) in
  let root = k_get_u32_le(rctx, 28) in
  let fctx = k_get_u64_le(rctx, 32) in
  let at_eof = off >= sz ? 1 : 0 in
  let v_rc = (halted == 0 && at_eof == 0) ? cpm_wal_verify_one(wal, off, sz, prev_seq, fctx) : 0 in
  let r = wal + off in
  let chain_ok = (halted == 0 && at_eof == 0 && v_rc == 0 && k_get_u32_le(r, 28) == root) ? 1 : 0 in
  let do_halt = (halted == 1 || at_eof == 1 || v_rc != 0 || chain_ok == 0) ? 1 : 0 in
  let nroot = do_halt == 0 ? cpm_merkle_next(root, k_get_u32_le(r, 44)) : root in
  let _no = do_halt == 0 ? k_put_u32_le(rctx, 12, off + 48) : 0 in
  let _ps = do_halt == 0 ? k_put_u32_le(rctx, 16, k_get_u32_le(r, 12)) : 0 in
  let _nr = do_halt == 0 ? k_put_u32_le(rctx, 28, nroot) : 0 in
  let _lh = (halted == 0 && (at_eof == 1 || v_rc != 0 || chain_ok == 0)) ? k_put_u32_le(rctx, 20, 1) : 0 in
  let _lr = (halted == 0 && at_eof == 0 && (v_rc != 0 || chain_ok == 0)) ? k_put_u32_le(rctx, 24, v_rc != 0 ? v_rc : 509) : 0 in
  (do_halt == 0 ? acc + 1 : acc) + ((_no + _ps + _nr + _lh + _lr) & 0);

effect(mmap)
fn cpm_wal_replay(wal:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, wal) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u32_le(rctx, 12, 0) in
  let _3 = k_put_u32_le(rctx, 16, 0) in
  let _4 = k_put_u32_le(rctx, 20, 0) in
  let _5 = k_put_u32_le(rctx, 24, 0) in
  let _6 = k_put_u32_le(rctx, 28, 0) in
  let _7 = k_put_u64_le(rctx, 32, fctx) in
  let cnt = iterate(cpm_wal_replay_step, 8, 0, rctx) in
  cnt + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap, net_tcp)
fn cpm_srv_open(mem:int) -> int =
  let _z0 = k_put_u64_le(mem + 8192, 0, 0) in
  let _z1 = k_put_u64_le(mem + 8192, 8, 0) in
  let _f0 = ksb(mem + 8192, 0, 2) in
  let _a0 = ksb(mem + 8192, 4, 127) in
  let _a3 = ksb(mem + 8192, 7, 1) in
  let _al = k_put_u32_le(mem + 8224, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, mem + 8192, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, mem + 8192, mem + 8224) : (0 - 1) in
  let _s0 = k_put_u32_le(mem + 8228, 0, srv) in
  (rg == 0 ? 1 : 0) + ((_z0 + _z1 + _f0 + _a0 + _a3 + _al + _s0) & 0);

// Submit task over live TCP loopback -> pick least-loaded worker -> validate lease -> sign receipt
// req (20 B): +0=task_hash, +4=delta_hash, +8=lease_exp, +12=now_ms, +16=prev_root
// rsp (16 B): +0=status(0/403), +4=worker_id, +8=mac, +12=new_root
effect(mmap, net_tcp, write, read, close)
fn cpm_tcp_submit(mem:int, loads:int, task_hash:int, delta_hash:int, lease_exp:int, now_ms:int, prev_root:int) -> int =
  let srv = k_get_u32_le(mem + 8228, 0) in
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, mem + 8192, 16) : (0 - 1) in
  let acc = rc == 0 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let ioctx = mem + 8400 in
  let req = mem + 8464 in
  let rcv = mem + 8512 in
  let rsp = mem + 8560 in
  let rsp_c = mem + 8608 in
  let _q0 = k_put_u32_le(req, 0, task_hash) in
  let _q1 = k_put_u32_le(req, 4, delta_hash) in
  let _q2 = k_put_u32_le(req, 8, lease_exp) in
  let _q3 = k_put_u32_le(req, 12, now_ms) in
  let _q4 = k_put_u32_le(req, 16, prev_root) in
  let wn = acc >= 0 ? cpm_write_all(cli, req, 20, ioctx) : 0 in
  let rn = wn == 20 ? cpm_read_exact(acc, rcv, 20, ioctx) : 0 in
  let wid = cpm_pick_worker(loads) in
  let expired = k_get_u32_le(rcv, 12) > k_get_u32_le(rcv, 8) ? 1 : 0 in
  let status = rn != 20 ? 500 : expired == 1 ? 403 : 0 in
  let mac = status == 0 ? cpm_sign_receipt(k_get_u32_le(rcv, 16), k_get_u32_le(rcv, 0), wid, k_get_u32_le(rcv, 4), k_get_u32_le(rcv, 8)) : 0 in
  let nroot = status == 0 ? cpm_merkle_next(k_get_u32_le(rcv, 16), mac) : prev_root in
  let _lw = status == 0 ? k_put_u32_le(loads, wid * 4, k_get_u32_le(loads, wid * 4) + 1) : 0 in
  let _r0 = k_put_u32_le(rsp, 0, status) in
  let _r1 = k_put_u32_le(rsp, 4, wid) in
  let _r2 = k_put_u32_le(rsp, 8, mac) in
  let _r3 = k_put_u32_le(rsp, 12, nroot) in
  let rw = acc >= 0 ? cpm_write_all(acc, rsp, 16, ioctx) : 0 in
  let rr = rw == 16 ? cpm_read_exact(cli, rsp_c, 16, ioctx) : 0 in
  let _c1 = acc >= 0 ? sys_close(acc) : 0 in
  let _c2 = cli >= 0 ? sys_close(cli) : 0 in
  let _o0 = k_put_u32_le(mem + 8800, 0, rr == 16 ? k_get_u32_le(rsp_c, 0) : 999) in
  let _o1 = k_put_u32_le(mem + 8800, 4, rr == 16 ? k_get_u32_le(rsp_c, 4) : 0) in
  let _o2 = k_put_u32_le(mem + 8800, 8, rr == 16 ? k_get_u32_le(rsp_c, 8) : 0) in
  let _o3 = k_put_u32_le(mem + 8800, 12, rr == 16 ? k_get_u32_le(rsp_c, 12) : 0) in
  k_get_u32_le(mem + 8800, 0) + ((_q0 + _q1 + _q2 + _q3 + _q4 + _lw + _r0 + _r1 + _r2 + _r3 + _c1 + _c2 + _o0 + _o1 + _o2 + _o3) & 0);

// Control plane verifies worker receipt & CAS delta hash
fn cpm_verify_receipt(expected_prev:int, cur_root:int, task_hash:int, worker_id:int,
                      expected_delta:int, got_delta:int, lease_exp:int, got_mac:int) -> int =
  expected_prev != cur_root ? 409 :
  expected_delta != got_delta ? 422 :
  cpm_sign_receipt(expected_prev, task_hash, worker_id, got_delta, lease_exp) != got_mac ? 401 : 0;

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn cpm_wal_cold_roundtrip(mem:int, wal:int, wal_r:int, sz:int) -> int =
  let ioctx = mem + 8400 in
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_pool_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_pool_wal.log", 131649, 420) in
  let wn = fdw >= 0 ? cpm_write_all(fdw, wal, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_pool_wal.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? cpm_read_exact(fdr, wal_r, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_pool_wal.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, openat, net_tcp, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let loads = mem + 256 in
  let _lz0 = k_put_u64_le(loads, 0, 0) in
  let _lz1 = k_put_u64_le(loads, 8, 0) in
  let wal = mem + 1024 in
  let wal_r = mem + 4096 in
  let fctx = mem + 8672 in
  let rctx = mem + 8864 in
  let srv_ok = cpm_srv_open(mem + ((_ai + _lz0 + _lz1) & 0)) in

  // Task 1 -> worker 0
  let s1 = srv_ok == 1 ? cpm_tcp_submit(mem, loads, 1001, 7001, 5000, 100, 0) : 999 in
  let w1 = k_get_u32_le(mem + 8800, 4) in
  let m1 = k_get_u32_le(mem + 8800, 8) in
  let r1 = k_get_u32_le(mem + 8800, 12) in
  let v1 = cpm_verify_receipt(0, 0, 1001, w1, 7001, 7001, 5000, m1) in
  let wo1 = (s1 == 0 && v1 == 0 && w1 == 0) ? cpm_wal_append(wal, 0, 1, 0, 1001, w1, 7001, m1, fctx) : 0 in

  // Task 2 -> worker 1 (least-loaded spread!)
  let s2 = wo1 == 48 ? cpm_tcp_submit(mem, loads, 1002, 7002, 5000, 120, r1) : 999 in
  let w2 = k_get_u32_le(mem + 8800, 4) in
  let m2 = k_get_u32_le(mem + 8800, 8) in
  let r2 = k_get_u32_le(mem + 8800, 12) in
  let v2 = cpm_verify_receipt(r1, r1, 1002, w2, 7002, 7002, 5000, m2) in
  let wo2 = (s2 == 0 && v2 == 0 && w2 == 1) ? cpm_wal_append(wal, wo1, 2, r1, 1002, w2, 7002, m2, fctx) : 0 in

  // Task 3 -> expired lease rejected (403)
  let s3 = wo2 == 96 ? cpm_tcp_submit(mem, loads, 1003, 7003, 50, 200, r2) : 999 in
  let srv = k_get_u32_le(mem + 8228, 0) in
  let _sc = srv >= 0 ? sys_close(srv) : 0 in

  // Negative Control Plane verifies: forged MAC (401), replay stale root (409), tampered CAS delta (422)
  let neg_mac = cpm_verify_receipt(r1, r1, 1002, w2, 7002, 7002, 5000, m2 ^ 1) == 401 ? 1 : 0 in
  let neg_rep = cpm_verify_receipt(0, r2, 1002, w2, 7002, 7002, 5000, m2) == 409 ? 1 : 0 in
  let neg_dlt = cpm_verify_receipt(r1, r1, 1002, w2, 7002, 9999, 5000, m2) == 422 ? 1 : 0 in

  // Cold restart WAL receipt chain replay (2/2) + exact Merkle root match + mid-journal corruption reject
  let rt = wo2 == 96 ? cpm_wal_cold_roundtrip(mem, wal, wal_r, wo2) : 0 in
  let cnt = rt == 1 ? cpm_wal_replay(wal_r, wo2, rctx, fctx) : 0 in
  let got_root = k_get_u32_le(rctx, 28) in
  let ob = kb(wal_r, 48 + 30) in
  let _cb = ksb(wal_r, 48 + 30, 255 - ob) in
  let bcnt = cnt == 2 ? cpm_wal_replay(wal_r, wo2, rctx, fctx) : 99 in
  let brc = k_get_u32_le(rctx, 24) in
  let _rb = ksb(wal_r, 48 + 30, ob) in

  let ok = (srv_ok == 1 && s1 == 0 && s2 == 0 && w1 == 0 && w2 == 1 && s3 == 403 &&
            neg_mac == 1 && neg_rep == 1 && neg_dlt == 1 &&
            rt == 1 && cnt == 2 && got_root == r2 && bcnt == 1 && brc != 0) ? 1 : 0 in
  ok == 1 ?
    let _w = sys_write(1, "GS_CP_POOL=PASS pool_spread=2/2 lease_neg=OK mac_neg=OK replay_neg=OK cas_neg=OK wal_merkle=2/2 wal_mid_neg=OK zero_libc=1\n", 125) in
    0 + ((_w + _sc + _cb + _rb) & 0) :
  let _f = sys_write(1, "GS_CP_POOL=FAIL\n", 16) in
  1 + ((_f + _sc + _cb + _rb) & 0);
