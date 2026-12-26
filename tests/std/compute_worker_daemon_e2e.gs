// std/compute_worker_daemon_e2e.gs — Pure-GS Zero-Libc Phase 3 Networked Compute-Worker Daemon E2E
import "std/arena.gs"

// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// KV write-ahead log (WAL) core: kvc valid op. params: (op_type: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;
/// KV write-ahead log (WAL) core: kvc check crc and seq. params: (expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_kvc_check_crc_and_seq(expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int) -> int =
  ((expected_crc == 0) || (actual_crc == 0) || (expected_crc != actual_crc)) ? 505 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 508 : 0;
/// KV write-ahead log (WAL) core: kvc check frame bounds. params: (op_type: int, key_len: int, val_len: int, avail_bytes: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_kvc_check_frame_bounds(op_type: int, key_len: int, val_len: int, avail_bytes: int) -> int =
  (w30_compute_wo_7_kvc_valid_op(op_type) == 0) ? 503 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;
/// KV write-ahead log (WAL) core: kvc check frame header. params: (magic: int, version: int, op_type: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_kvc_check_frame_header(magic: int, version: int, op_type: int, flags: int) -> int =
  (magic != w30_compute_wo_7_kvc_magic()) ? 501 :
  (version != 1) ? 502 :
  (w30_compute_wo_7_kvc_valid_op(op_type) == 0) ? 503 :
  (flags != 0) ? 503 : 0;
/// KV write-ahead log (WAL) core: std kv wal verify record. params: (magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = w30_compute_wo_7_kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = w30_compute_wo_7_kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  w30_compute_wo_7_kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);
/// KV write-ahead log (WAL) core: kvc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn w30_compute_wo_7_kvc_magic() -> int = 1196641110;
/// [bits] u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn w30_compute_wo_7_u32(x:int) -> int = x & 4294967295;
// === End inlined leaf helpers ===


fn cwd_magic_lo() -> int = 1381192519; // "GSSR" LE u32
fn cwd_magic_hi() -> int = 825241648;  // "0001" LE u32

effect(mmap, write)
fn cwd_write_step(acc:int, i:int, ctx:int) -> int =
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
fn cwd_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cwd_write_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn cwd_read_step(acc:int, i:int, ctx:int) -> int =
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
fn cwd_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cwd_read_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn cwd_fnv_step(acc:int, i:int, ctx:int) -> int =
  let p = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 8) in
  ((acc ^ kb(p, off + i)) * 16777619) & 4294967295;

effect(mmap)
fn cwd_fnv(ptr:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, ptr) in
  let _1 = k_put_u32_le(ctx, 8, off) in
  let h = len > 0 ? iterate(cwd_fnv_step, len, 2166136261, ctx) : 2166136261 in
  h + ((_0 + _1) & 0);

effect(mmap)
fn cwd_bytes_eq_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  let a = k_get_u64_le(ctx, 0) in
  let b = k_get_u64_le(ctx, 8) in
  kb(a, i) == kb(b, i) ? 1 : 0;

effect(mmap)
fn cwd_bytes_eq(a:int, b:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, a) in
  let _1 = k_put_u64_le(ctx, 8, b) in
  let ok = iterate(cwd_bytes_eq_step, len, 1, ctx) in
  ok + ((_0 + _1) & 0);

effect(mmap)
fn cwd_encode_req(buf:int, lane:int, kind:int, dl:int, now:int, tat:int, burst:int, ctx:int) -> int =
  let _0 = k_put_u32_le(buf, 0, cwd_magic_lo()) in
  let _1 = k_put_u32_le(buf, 4, cwd_magic_hi()) in
  let _2 = k_put_u32_le(buf, 8, lane) in
  let _3 = k_put_u32_le(buf, 12, kind) in
  let _4 = k_put_u32_le(buf, 16, dl) in
  let _5 = k_put_u32_le(buf, 20, now) in
  let _6 = k_put_u32_le(buf, 24, tat) in
  let _7 = k_put_u32_le(buf, 28, burst) in
  let h = cwd_fnv(buf, 8, 24, ctx) in
  let _8 = k_put_u32_le(buf, 32, h) in
  36 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

effect(mmap)
fn cwd_wal_append(wal_buf:int, wal_off:int, seq:int, task_hash:int, kind:int, ctx:int) -> int =
  let rec = wal_buf + wal_off in
  let _p0 = k_put_u32_le(rec, 28, task_hash) in
  let _p1 = k_put_u32_le(rec, 32, kind) in
  let crc = cwd_fnv(rec, 28, 8, ctx) in
  let _h0 = k_put_u32_le(rec, 0, w30_compute_wo_7_kvc_magic()) in
  let _h1 = k_put_u32_le(rec, 4, 1) in
  let _h2 = k_put_u32_le(rec, 8, 2) in
  let _h3 = k_put_u32_le(rec, 12, seq) in
  let _h4 = k_put_u32_le(rec, 16, 4) in
  let _h5 = k_put_u32_le(rec, 20, 4) in
  let _h6 = k_put_u32_le(rec, 24, crc) in
  (wal_off + 36) + ((_p0 + _p1 + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6) & 0);

effect(mmap)
fn cwd_wal_verify_one(wal_buf:int, off:int, file_sz:int, prev_seq:int, ctx:int) -> int =
  let avail = file_sz - off in
  avail < 36 ? 506 :
  let rec = wal_buf + off in
  let magic = k_get_u32_le(rec, 0) in
  let ver = k_get_u32_le(rec, 4) in
  let op = k_get_u32_le(rec, 8) in
  let seq = k_get_u32_le(rec, 12) in
  let klen = k_get_u32_le(rec, 16) in
  let vlen = k_get_u32_le(rec, 20) in
  let stored_crc = k_get_u32_le(rec, 24) in
  let actual_crc = (klen == 4 && vlen == 4) ? cwd_fnv(rec, 28, 8, ctx) : 0 in
  w30_compute_wo_7_std_kv_wal_verify_record(magic, ver, op, 0, klen, vlen, avail - 4, stored_crc, actual_crc, prev_seq, seq);

effect(mmap)
fn cwd_wal_replay_step(acc:int, i:int, rctx:int) -> int =
  let halted = k_get_u32_le(rctx, 20) in
  let wal_buf = k_get_u64_le(rctx, 0) in
  let file_sz = k_get_u32_le(rctx, 8) in
  let off = k_get_u32_le(rctx, 12) in
  let prev_seq = k_get_u32_le(rctx, 16) in
  let fctx = k_get_u64_le(rctx, 32) in
  let at_eof = off >= file_sz ? 1 : 0 in
  let v_rc = (halted == 0 && at_eof == 0) ? cwd_wal_verify_one(wal_buf, off, file_sz, prev_seq, fctx) : 0 in
  let do_halt = (halted == 1 || at_eof == 1 || v_rc != 0) ? 1 : 0 in
  let next_seq = do_halt == 0 ? k_get_u32_le(wal_buf + off, 12) : prev_seq in
  let _no = do_halt == 0 ? k_put_u32_le(rctx, 12, off + 36) : 0 in
  let _ps = do_halt == 0 ? k_put_u32_le(rctx, 16, next_seq) : 0 in
  let _lh = (halted == 0 && (at_eof == 1 || v_rc != 0)) ? k_put_u32_le(rctx, 20, 1) : 0 in
  let _lr = (halted == 0 && at_eof == 0 && v_rc != 0) ? k_put_u32_le(rctx, 24, v_rc) : 0 in
  (do_halt == 0 ? acc + 1 : acc) + ((_no + _ps + _lh + _lr) & 0);

effect(mmap)
fn cwd_wal_replay(wal_buf:int, file_sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, wal_buf) in
  let _1 = k_put_u32_le(rctx, 8, file_sz) in
  let _2 = k_put_u32_le(rctx, 12, 0) in
  let _3 = k_put_u32_le(rctx, 16, 0) in
  let _4 = k_put_u32_le(rctx, 20, 0) in
  let _5 = k_put_u32_le(rctx, 24, 0) in
  let _6 = k_put_u64_le(rctx, 32, fctx) in
  let cnt = iterate(cwd_wal_replay_step, 8, 0, rctx) in
  cnt + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

effect(mmap, net_tcp)
fn cwd_srv_open(mem:int) -> int =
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

effect(mmap, net_tcp, write, read, close)
fn cwd_tcp_roundtrip(mem:int, req_buf:int, wal_buf:int, wal_off:int, seq:int) -> int =
  let srv = k_get_u32_le(mem + 8228, 0) in
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, mem + 8192, 16) : (0 - 1) in
  let acc = rc == 0 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let ioctx = mem + 8400 in
  let fctx = mem + 8464 in
  let rcv = mem + 8528 in
  let rsp = mem + 8608 in
  let rsp_c = mem + 8672 in
  let wn = acc >= 0 ? cwd_write_all(cli, req_buf, 36, ioctx) : 0 in
  let rn = wn == 36 ? cwd_read_exact(acc, rcv, 36, ioctx) : 0 in
  let mlo = k_get_u32_le(rcv, 0) in
  let mhi = k_get_u32_le(rcv, 4) in
  let lane = k_get_u32_le(rcv, 8) in
  let kind = k_get_u32_le(rcv, 12) in
  let dl = k_get_u32_le(rcv, 16) in
  let now = k_get_u32_le(rcv, 20) in
  let tat = k_get_u32_le(rcv, 24) in
  let burst = k_get_u32_le(rcv, 28) in
  let sh = k_get_u32_le(rcv, 32) in
  let ah = cwd_fnv(rcv, 8, 24, fctx) in
  let allow_at = tat - burst in
  let retry = now < allow_at ? (allow_at - now) : 0 in
  let status = rn != 36 ? 1 :
    (mlo != cwd_magic_lo() || mhi != cwd_magic_hi()) ? 1 :
    (kind < 1 || kind > 3) ? 2 :
    sh != ah ? 3 :
    now >= dl ? 4 :
    (lane == 1 && now < allow_at) ? 429 : 0 in
  let val = status == 0 ? ah : (status == 429 ? retry : 0) in
  let new_wal = status == 0 ? cwd_wal_append(wal_buf, wal_off, seq, ah, kind, fctx) : wal_off in
  let _r0 = k_put_u32_le(rsp, 0, cwd_magic_lo()) in
  let _r1 = k_put_u32_le(rsp, 4, cwd_magic_hi()) in
  let _r2 = k_put_u32_le(rsp, 8, status) in
  let _r3 = k_put_u32_le(rsp, 12, val) in
  let rw = acc >= 0 ? cwd_write_all(acc, rsp, 16, ioctx) : 0 in
  let rr = rw == 16 ? cwd_read_exact(cli, rsp_c, 16, ioctx) : 0 in
  let _c1 = acc >= 0 ? sys_close(acc) : 0 in
  let _c2 = cli >= 0 ? sys_close(cli) : 0 in
  let _o0 = k_put_u32_le(mem + 8800, 0, rr == 16 ? k_get_u32_le(rsp_c, 8) : 999) in
  let _o1 = k_put_u32_le(mem + 8800, 4, rr == 16 ? k_get_u32_le(rsp_c, 12) : 0) in
  new_wal + ((_r0 + _r1 + _r2 + _r3 + _c1 + _c2 + _o0 + _o1) & 0);

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn cwd_wal_cold_restart(mem:int, wal_buf:int, wal_reopen:int, wal_sz:int) -> int =
  let ioctx = mem + 8400 in
  let fctx = mem + 8464 in
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_daemon_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_daemon_wal.log", 131649, 420) in
  let wn = fdw >= 0 ? cwd_write_all(fdw, wal_buf, wal_sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == wal_sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_daemon_wal.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? cwd_read_exact(fdr, wal_reopen, wal_sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_daemon_wal.log", 0) in
  let eq = rn == wal_sz ? cwd_bytes_eq(wal_buf, wal_reopen, wal_sz, fctx) : 0 in
  (fdw >= 0 && wn == wal_sz && fs == 0 && cw == 0 && fdr >= 0 && rn == wal_sz && cr == 0 && eq == 1) ?
    1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, openat, net_tcp, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let req = mem + 512 in
  let wal = mem + 1024 in
  let wal_r = mem + 4096 in
  let fctx = mem + 8464 in
  let rctx = mem + 8864 in
  let srv_ok = cwd_srv_open(mem + (_ai & 0)) in

  let _e1 = cwd_encode_req(req, 0, 1, 5000, 100, 9999, 20, fctx) in
  let w1 = srv_ok == 1 ? cwd_tcp_roundtrip(mem, req, wal, 0, 1) : 0 in
  let ok1 = (w1 == 36 && k_get_u32_le(mem + 8800, 0) == 0 && k_get_u32_le(mem + 8800, 4) != 0) ? 1 : 0 in

  let _e2 = cwd_encode_req(req, 1, 2, 5000, 100, 150, 20, fctx) in
  let w2 = cwd_tcp_roundtrip(mem, req, wal, w1, 2) in
  let ok2 = (w2 == w1 && k_get_u32_le(mem + 8800, 0) == 429 && k_get_u32_le(mem + 8800, 4) == 30) ? 1 : 0 in

  let _e3 = cwd_encode_req(req, 1, 3, 5000, 100, 120, 20, fctx) in
  let w3 = cwd_tcp_roundtrip(mem, req, wal, w2, 2) in
  let ok3 = (w3 == 72 && k_get_u32_le(mem + 8800, 0) == 0) ? 1 : 0 in

  let _e4 = cwd_encode_req(req, 0, 1, 500, 1000, 0, 20, fctx) in
  let w4 = cwd_tcp_roundtrip(mem, req, wal, w3, 3) in
  let ok4 = (w4 == w3 && k_get_u32_le(mem + 8800, 0) == 4) ? 1 : 0 in

  let _e5 = cwd_encode_req(req, 0, 1, 5000, 100, 0, 20, fctx) in
  let _tp = k_put_u32_le(req, 12, 2) in
  let w5 = cwd_tcp_roundtrip(mem, req, wal, w4, 3) in
  let ok5 = (w5 == w4 && k_get_u32_le(mem + 8800, 0) == 3) ? 1 : 0 in

  let srv = k_get_u32_le(mem + 8228, 0) in
  let _sc = srv >= 0 ? sys_close(srv) : 0 in

  let rt = w5 == 72 ? cwd_wal_cold_restart(mem, wal, wal_r, w5) : 0 in
  let rep_ok = rt == 1 ? cwd_wal_replay(wal_r, w5, rctx, fctx) : 0 in
  let rep_rc = k_get_u32_le(rctx, 24) in
  let ob = kb(wal_r, 36 + 30) in
  let _cb = ksb(wal_r, 36 + 30, 255 - ob) in
  let bad_cnt = rep_ok == 2 ? cwd_wal_replay(wal_r, w5, rctx, fctx) : 99 in
  let bad_rc = k_get_u32_le(rctx, 24) in
  let _rb = ksb(wal_r, 36 + 30, ob) in
  let wal_ok = (rt == 1 && rep_ok == 2 && rep_rc == 0 && bad_cnt == 1 && bad_rc != 0) ? 1 : 0 in

  let _keep = (_e1 + _e2 + _e3 + _e4 + _e5 + _tp + _sc + _cb + _rb) & 0 in
  (srv_ok == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1 && wal_ok == 1) ?
    let _w = sys_write(1, "GS_CP_DAEMON=PASS tcp_reqs=5/5 gcra_429=OK timeout_cancel=OK gssr_tamper_neg=OK wal_cold=2/2 wal_mid_neg=OK zero_libc=1\n", 120) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_CP_DAEMON=FAIL\n", 18) in
  1 + ((_f + _keep) & 0);
