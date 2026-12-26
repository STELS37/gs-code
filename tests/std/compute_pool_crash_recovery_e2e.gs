// std/compute_pool_crash_recovery_e2e.gs
// Phase 3 Multi-Process Worker Pool Crash Recovery (Zero-Libc Pure-GS):
//   - Hard-kill active forked worker (abrupt mid-request close + sys_kill SIGKILL) holding an in-flight lease
//   - Coordinator detects abrupt EOF + WTERMSIG==9 via sys_wait4
//   - Fencing generation bump (gen 1 -> gen 2) + lease reassignment to surviving Worker 1
//   - Idempotency guard prevents duplicate WAL/Merkle commit on lease retry
//   - Fail-closed reject for stale/late dead-generation writes (409), forged MAC (401), CAS tamper (422)
//   - Cold-restart WAL receipt chain replay (3/3) + mid-journal corruption fail-closed
import "std/arena.gs"

fn cpr_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

fn cpr_fnv_u32(h:int, v:int) -> int =
  let h0 = cpr_fnv_step(h, v & 255) in
  let h1 = cpr_fnv_step(h0, (v >> 8) & 255) in
  let h2 = cpr_fnv_step(h1, (v >> 16) & 255) in
  cpr_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
fn cpr_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  cpr_fnv_step(acc, kb(buf, off + i));

effect(mmap)
fn cpr_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(cpr_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

fn cpr_gen_key(gen:int) -> int = cpr_fnv_u32(2166136261, gen ^ 2654435761);

fn cpr_sign_receipt(gen:int, prev_r:int, task_h:int, wid:int, delta_h:int, lease_id:int) -> int =
  let h0 = cpr_fnv_u32(2166136261, cpr_gen_key(gen)) in
  let h1 = cpr_fnv_u32(h0, prev_r) in
  let h2 = cpr_fnv_u32(h1, task_h) in
  let h3 = cpr_fnv_u32(h2, wid) in
  let h4 = cpr_fnv_u32(h3, delta_h) in
  cpr_fnv_u32(h4, lease_id);

fn cpr_merkle_next(prev_r:int, mac:int) -> int =
  cpr_fnv_u32(cpr_fnv_u32(2166136261, prev_r), mac);

effect(mmap)
fn cpr_idem_seen_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let tbl = k_get_u64_le(ctx, 0) in
  let lid = k_get_u32_le(ctx, 8) in
  k_get_u32_le(tbl, i * 4) == lid ? 1 : 0;

effect(mmap)
fn cpr_idem_seen(tbl:int, lid:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, tbl) in
  let _1 = k_put_u32_le(ctx, 8, lid) in
  iterate(cpr_idem_seen_step, 8, 0, ctx) + ((_0 + _1) & 0);

effect(mmap)
fn cpr_idem_mark(tbl:int, slot:int, lid:int) -> int =
  k_put_u32_le(tbl, slot * 4, lid);

effect(mmap)
fn cpr_verify_ctx(vctx:int, idem_tbl:int, ictx:int) -> int =
  let gen = k_get_u32_le(vctx, 0) in
  let min_gen = k_get_u32_le(vctx, 4) in
  let exp_p = k_get_u32_le(vctx, 8) in
  let cur_r = k_get_u32_le(vctx, 12) in
  let task_h = k_get_u32_le(vctx, 16) in
  let wid = k_get_u32_le(vctx, 20) in
  let exp_d = k_get_u32_le(vctx, 24) in
  let got_d = k_get_u32_le(vctx, 28) in
  let lid = k_get_u32_le(vctx, 32) in
  let got_m = k_get_u32_le(vctx, 36) in
  gen < min_gen ? 409 :
  cpr_idem_seen(idem_tbl, lid, ictx) != 0 ? 409 :
  exp_p != cur_r ? 409 :
  exp_d != got_d ? 422 :
  cpr_sign_receipt(gen, exp_p, task_h, wid, got_d, lid) != got_m ? 401 : 0;

effect(mmap, write)
fn cpr_write_step(acc:int, i:int, ctx:int) -> int =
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
fn cpr_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cpr_write_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn cpr_read_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  let eof = k_get_u32_le(ctx, 20) in
  (eof != 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_read(fd, buf + off, total - off) in
  n <= 0 ?
    let _ef = k_put_u32_le(ctx, 20, 1) in
    acc + (_ef & 0) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

effect(mmap, read)
fn cpr_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(cpr_read_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn cpr_wal_append_out(wal:int, off:int, seq:int, prev_r:int, task_h:int, delta_h:int, lid:int, outp:int, fctx:int) -> int =
  let wid = k_get_u32_le(outp, 4) in
  let gen = k_get_u32_le(outp, 8) in
  let mac = k_get_u32_le(outp, 12) in
  let nroot = cpr_merkle_next(prev_r, mac) in
  let _0 = k_put_u32_le(wal, off + 0, 1129337431) in
  let _1 = k_put_u32_le(wal, off + 4, seq) in
  let _2 = k_put_u32_le(wal, off + 8, prev_r) in
  let _3 = k_put_u32_le(wal, off + 12, task_h) in
  let _4 = k_put_u32_le(wal, off + 16, wid) in
  let _5 = k_put_u32_le(wal, off + 20, delta_h) in
  let _6 = k_put_u32_le(wal, off + 24, gen) in
  let _7 = k_put_u32_le(wal, off + 28, mac) in
  let _8 = k_put_u32_le(wal, off + 32, nroot) in
  let _9 = k_put_u32_le(wal, off + 36, lid) in
  let crc = cpr_fnv_buf(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  off + 48 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

effect(mmap)
fn cpr_wal_replay_step(count:int, i:int, rctx:int) -> int =
  let err = k_get_u32_le(rctx, 24) in
  let off = k_get_u32_le(rctx, 12) in
  let sz = k_get_u32_le(rctx, 8) in
  (err != 0 || off >= sz) ? count :
  (off + 48) > sz ?
    let _e = k_put_u32_le(rctx, 24, 1) in
    count + (_e & 0) :
  let wal = k_get_u64_le(rctx, 0) in
  let fctx = k_get_u64_le(rctx, 16) in
  let prev_root = k_get_u32_le(rctx, 28) in
  let magic = k_get_u32_le(wal, off + 0) in
  let rec_prev = k_get_u32_le(wal, off + 8) in
  let mac = k_get_u32_le(wal, off + 28) in
  let rec_root = k_get_u32_le(wal, off + 32) in
  let rec_crc = k_get_u32_le(wal, off + 40) in
  let exp_crc = cpr_fnv_buf(wal, off, 40, fctx) in
  let exp_root = cpr_merkle_next(rec_prev, mac) in
  (magic != 1129337431 || rec_crc != exp_crc || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
fn cpr_wal_replay(wal:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, wal) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u32_le(rctx, 12, 0) in
  let _3 = k_put_u64_le(rctx, 16, fctx) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, 0) in
  iterate(cpr_wal_replay_step, 16, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap, net_tcp)
fn cpr_srv_open(addr_ptr:int, alen_ptr:int, fd_slot:int) -> int =
  let _z0 = k_put_u64_le(addr_ptr, 0, 0) in
  let _z1 = k_put_u64_le(addr_ptr, 8, 0) in
  let _f0 = ksb(addr_ptr, 0, 2) in
  let _a0 = ksb(addr_ptr, 4, 127) in
  let _a3 = ksb(addr_ptr, 7, 1) in
  let _al = k_put_u32_le(alen_ptr, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, addr_ptr, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, addr_ptr, alen_ptr) : (0 - 1) in
  let _s0 = k_put_u32_le(fd_slot, 0, srv) in
  (rg == 0 ? 1 : 0) + ((_z0 + _z1 + _f0 + _a0 + _a3 + _al + _s0) & 0);

effect(mmap, net_tcp, write, read, close)
fn cpr_worker_step(acc:int, i:int, wctx:int) -> int =
  let stop = k_get_u32_le(wctx, 8) in
  let err = k_get_u32_le(wctx, 12) in
  let limit = k_get_u32_le(wctx, 32) in
  (stop != 0 || err != 0 || acc >= limit) ? acc :
  let srv = k_get_u32_le(wctx, 0) in
  let wid = k_get_u32_le(wctx, 4) in
  let buf = k_get_u64_le(wctx, 16) in
  let ioctx = k_get_u64_le(wctx, 24) in
  let acc_fd = sys_accept(srv, 0, 0) in
  acc_fd < 0 ?
    let _e = k_put_u32_le(wctx, 12, 1) in
    acc + (_e & 0) :
  let req = buf in
  let rsp = buf + 64 in
  let rn = cpr_read_exact(acc_fd, req, 24, ioctx) in
  let cmd = k_get_u32_le(req, 0) in
  (rn == 24 && cmd == 2) ?
    let _ca = sys_close(acc_fd) in
    let _st = k_put_u32_le(wctx, 8, 2) in
    let _hang = sys_accept(srv, 0, 0) in
    acc + ((_ca + _st + _hang) & 0) :
  let task_h = k_get_u32_le(req, 4) in
  let delta_h = k_get_u32_le(req, 8) in
  let gen = k_get_u32_le(req, 12) in
  let lid = k_get_u32_le(req, 16) in
  let prev_r = k_get_u32_le(req, 20) in
  let is_drain = (rn == 24 && cmd == 1) ? 1 : 0 in
  let status = rn != 24 ? 500 : is_drain == 1 ? 200 : 0 in
  let mac = status == 0 ? cpr_sign_receipt(gen, prev_r, task_h, wid, delta_h, lid) : 0 in
  let nroot = status == 0 ? cpr_merkle_next(prev_r, mac) : prev_r in
  let _r0 = k_put_u32_le(rsp, 0, status) in
  let _r1 = k_put_u32_le(rsp, 4, wid) in
  let _r2 = k_put_u32_le(rsp, 8, gen) in
  let _r3 = k_put_u32_le(rsp, 12, mac) in
  let _r4 = k_put_u32_le(rsp, 16, nroot) in
  let wn = cpr_write_all(acc_fd, rsp, 20, ioctx) in
  let _ca = sys_close(acc_fd) in
  let _dr = is_drain == 1 ? k_put_u32_le(wctx, 8, 1) : 0 in
  let _ew = wn != 20 ? k_put_u32_le(wctx, 12, 2) : 0 in
  (acc + 1) + ((_r0 + _r1 + _r2 + _r3 + _r4 + _ca + _dr + _ew) & 0);

effect(mmap, net_tcp, write, read, close, exit_group)
fn cpr_child_run(srv:int, other_srv:int, wid:int, limit:int, buf:int, ioctx:int, wctx:int) -> int =
  let _0 = k_put_u32_le(wctx, 0, srv) in
  let _1 = k_put_u32_le(wctx, 4, wid) in
  let _2 = k_put_u32_le(wctx, 8, 0) in
  let _3 = k_put_u32_le(wctx, 12, 0) in
  let _4 = k_put_u64_le(wctx, 16, buf) in
  let _5 = k_put_u64_le(wctx, 24, ioctx) in
  let _6 = k_put_u32_le(wctx, 32, limit) in
  let _n = iterate(cpr_worker_step, 4, 0, wctx) in
  let rc = k_get_u32_le(wctx, 12) in
  let _c0 = sys_close(srv) in
  let _c1 = sys_close(other_srv) in
  let ex = sys_exit(rc) in
  ex + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _n + _c0 + _c1) & 0);

effect(mmap, net_tcp, write, read, close)
fn cpr_rpc_send(addr_ptr:int, cbuf:int, out_ptr:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr_ptr, 16) : (0 - 1) in
  let rsp = cbuf + 64 in
  let wn = rc == 0 ? cpr_write_all(cli, cbuf, 24, ioctx) : 0 in
  let rn = wn == 24 ? cpr_read_exact(cli, rsp, 20, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  let _o0 = k_put_u32_le(out_ptr, 0, rn == 20 ? k_get_u32_le(rsp, 0) : 999) in
  let _o1 = k_put_u32_le(out_ptr, 4, rn == 20 ? k_get_u32_le(rsp, 4) : 0) in
  let _o2 = k_put_u32_le(out_ptr, 8, rn == 20 ? k_get_u32_le(rsp, 8) : 0) in
  let _o3 = k_put_u32_le(out_ptr, 12, rn == 20 ? k_get_u32_le(rsp, 12) : 0) in
  let _o4 = k_put_u32_le(out_ptr, 16, rn == 20 ? k_get_u32_le(rsp, 16) : 0) in
  k_get_u32_le(out_ptr, 0) + ((_cc + _o0 + _o1 + _o2 + _o3 + _o4) & 0);

effect(mmap)
fn cpr_pack_req(cbuf:int, cmd:int, task_h:int, delta_h:int, gen:int, lid:int, prev_r:int) -> int =
  let _0 = k_put_u32_le(cbuf, 0, cmd) in
  let _1 = k_put_u32_le(cbuf, 4, task_h) in
  let _2 = k_put_u32_le(cbuf, 8, delta_h) in
  let _3 = k_put_u32_le(cbuf, 12, gen) in
  let _4 = k_put_u32_le(cbuf, 16, lid) in
  let _5 = k_put_u32_le(cbuf, 20, prev_r) in
  (_0 + _1 + _2 + _3 + _4 + _5) & 0;

effect(mmap)
fn cpr_fill_vctx(vctx:int, min_gen:int, exp_p:int, cur_r:int, task_h:int, lid:int, outp:int) -> int =
  let _0 = k_put_u32_le(vctx, 0, k_get_u32_le(outp, 8)) in
  let _1 = k_put_u32_le(vctx, 4, min_gen) in
  let _2 = k_put_u32_le(vctx, 8, exp_p) in
  let _3 = k_put_u32_le(vctx, 12, cur_r) in
  let _4 = k_put_u32_le(vctx, 16, task_h) in
  let _5 = k_put_u32_le(vctx, 20, k_get_u32_le(outp, 4)) in
  let _6 = k_put_u32_le(vctx, 32, lid) in
  let _7 = k_put_u32_le(vctx, 36, k_get_u32_le(outp, 12)) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn cpr_wal_cold_roundtrip(wal:int, wal_r:int, sz:int, ioctx:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_crash_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_crash_wal.log", 131649, 420) in
  let wn = fdw >= 0 ? cpr_write_all(fdw, wal, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_crash_wal.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? cpr_read_exact(fdr, wal_r, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_crash_wal.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, fork, wait4, kill, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let addr0 = mem + 8192 in
  let addr1 = mem + 8208 in
  let alen0 = mem + 8224 in
  let alen1 = mem + 8228 in
  let fds0 = mem + 8232 in
  let fds1 = mem + 8236 in
  let wbuf = mem + 8400 in
  let cbuf = mem + 8600 in
  let outp = mem + 8800 in
  let ioctx = mem + 8900 in
  let st_ptr = mem + 8960 in
  let rctx = mem + 8992 in
  let fctx = mem + 9056 in
  let wctx = mem + 9120 in
  let vctx = mem + 9184 in
  let idem = mem + 9248 in
  let ictx = mem + 9312 in
  let _iz0 = k_put_u64_le(idem, 0, 0) in
  let _iz1 = k_put_u64_le(idem, 8, 0) in
  let _iz2 = k_put_u64_le(idem, 16, 0) in
  let _iz3 = k_put_u64_le(idem, 24, 0) in
  let wal = mem + 1024 in
  let wal_r = mem + 4096 in

  let ok0 = cpr_srv_open(addr0, alen0, fds0) in
  let ok1 = cpr_srv_open(addr1, alen1, fds1) in
  let srv0 = k_get_u32_le(fds0, 0) in
  let srv1 = k_get_u32_le(fds1, 0) in
  (ok0 != 1 || ok1 != 1) ? 11 + ((_ai + _iz0 + _iz1 + _iz2 + _iz3) & 0) :

  let pid0 = sys_fork() in
  let _ch0 = pid0 == 0 ? cpr_child_run(srv0, srv1, 0, 4, wbuf, ioctx, wctx) : 0 in
  pid0 < 0 ? 12 :

  let pid1 = sys_fork() in
  let _ch1 = pid1 == 0 ? cpr_child_run(srv1, srv0, 1, 2, wbuf, ioctx, wctx) : 0 in
  pid1 < 0 ? 13 :

  let _p1 = cpr_pack_req(cbuf, 0, 3001, 9001, 1, 101, 0) in
  let s1 = cpr_rpc_send(addr0, cbuf, outp, ioctx) in
  let w1 = k_get_u32_le(outp, 4) in
  let r1 = k_get_u32_le(outp, 16) in
  let _f1 = cpr_fill_vctx(vctx, 1, 0, 0, 3001, 101, outp) in
  let _d1a = k_put_u32_le(vctx, 24, 9001) in
  let _d1b = k_put_u32_le(vctx, 28, 9001) in
  let v1 = cpr_verify_ctx(vctx, idem, ictx) in
  let wo1 = (s1 == 0 && v1 == 0 && w1 == 0) ? cpr_wal_append_out(wal, 0, 1, 0, 3001, 9001, 101, outp, fctx) : 0 in
  let _im1 = wo1 == 48 ? cpr_idem_mark(idem, 0, 101) : 0 in

  let _p2c = cpr_pack_req(cbuf, 2, 3002, 9002, 1, 102, r1) in
  let s2c = wo1 == 48 ? cpr_rpc_send(addr0, cbuf, outp, ioctx) : 0 in
  let _kk = sys_kill(pid0, 9) in
  let wp0 = sys_wait4(pid0, st_ptr, 0, 0) in
  let sig0 = k_get_u32_le(st_ptr, 0) & 127 in

  let _p2r = cpr_pack_req(cbuf, 0, 3002, 9002, 2, 102, r1) in
  let s2r = (s2c == 999 && wp0 == pid0 && sig0 == 9) ? cpr_rpc_send(addr1, cbuf, outp, ioctx) : 999 in
  let w2 = k_get_u32_le(outp, 4) in
  let g2 = k_get_u32_le(outp, 8) in
  let m2 = k_get_u32_le(outp, 12) in
  let r2 = k_get_u32_le(outp, 16) in
  let _f2 = cpr_fill_vctx(vctx, 2, r1, r1, 3002, 102, outp) in
  let _d2a = k_put_u32_le(vctx, 24, 9002) in
  let _d2b = k_put_u32_le(vctx, 28, 9002) in
  let v2 = cpr_verify_ctx(vctx, idem, ictx) in
  let wo2 = (s2r == 0 && v2 == 0 && w2 == 1 && g2 == 2) ? cpr_wal_append_out(wal, wo1, 2, r1, 3002, 9002, 102, outp, fctx) : 0 in
  let _im2 = wo2 == 96 ? cpr_idem_mark(idem, 1, 102) : 0 in

  let neg_dup = cpr_verify_ctx(vctx, idem, ictx) == 409 ? 1 : 0 in

  let _p3 = cpr_pack_req(cbuf, 0, 3003, 9003, 2, 103, r2) in
  let s3 = wo2 == 96 ? cpr_rpc_send(addr1, cbuf, outp, ioctx) : 999 in
  let w3 = k_get_u32_le(outp, 4) in
  let g3 = k_get_u32_le(outp, 8) in
  let m3 = k_get_u32_le(outp, 12) in
  let r3 = k_get_u32_le(outp, 16) in
  let _f3 = cpr_fill_vctx(vctx, 2, r2, r2, 3003, 103, outp) in
  let _d3a = k_put_u32_le(vctx, 24, 9003) in
  let _d3b = k_put_u32_le(vctx, 28, 9003) in
  let v3 = cpr_verify_ctx(vctx, idem, ictx) in
  let wo3 = (s3 == 0 && v3 == 0 && w3 == 1 && g3 == 2) ? cpr_wal_append_out(wal, wo2, 3, r2, 3003, 9003, 103, outp, fctx) : 0 in
  let _im3 = wo3 == 144 ? cpr_idem_mark(idem, 2, 103) : 0 in

  let wp1 = sys_wait4(pid1, st_ptr, 0, 0) in
  let st1 = k_get_u32_le(st_ptr, 0) in
  let _cs0 = sys_close(srv0) in
  let _cs1 = sys_close(srv1) in

  let _ns1 = k_put_u32_le(vctx, 0, 1) in
  let _ns2 = k_put_u32_le(vctx, 32, 104) in
  let neg_stale = cpr_verify_ctx(vctx, idem, ictx) == 409 ? 1 : 0 in
  let _nm1 = k_put_u32_le(vctx, 0, g3) in
  let _nm2 = k_put_u32_le(vctx, 36, m3 ^ 1) in
  let neg_mac = cpr_verify_ctx(vctx, idem, ictx) == 401 ? 1 : 0 in
  let _nd1 = k_put_u32_le(vctx, 36, m3) in
  let _nd2 = k_put_u32_le(vctx, 28, 9999) in
  let neg_dlt = cpr_verify_ctx(vctx, idem, ictx) == 422 ? 1 : 0 in

  let rt = wo3 == 144 ? cpr_wal_cold_roundtrip(wal, wal_r, wo3, ioctx) : 0 in
  let cnt = rt == 1 ? cpr_wal_replay(wal_r, wo3, rctx, fctx) : 0 in
  let rrc = k_get_u32_le(rctx, 24) in
  let got_root = k_get_u32_le(rctx, 28) in
  let ob = kb(wal_r, 48 + 30) in
  let _cb = ksb(wal_r, 48 + 30, 255 - ob) in
  let bcnt = cnt == 3 ? cpr_wal_replay(wal_r, wo3, rctx, fctx) : 99 in
  let brc = k_get_u32_le(rctx, 24) in
  let _rb = ksb(wal_r, 48 + 30, ob) in

  let ok = (wo3 == 144 && s2c == 999 && wp0 == pid0 && sig0 == 9 &&
            wp1 == pid1 && st1 == 0 && neg_dup == 1 &&
            neg_stale == 1 && neg_mac == 1 && neg_dlt == 1 &&
            rt == 1 && cnt == 3 && rrc == 0 && got_root == r3 && bcnt == 1 && brc != 0) ? 1 : 0 in
  let _keep = (_ch0 + _ch1 + _p1 + _f1 + _d1a + _d1b + _im1 + _p2c + _kk +
               _p2r + _f2 + _d2a + _d2b + _im2 + _p3 + _f3 + _d3a + _d3b + _im3 +
               _ns1 + _ns2 + _nm1 + _nm2 + _nd1 + _nd2 + _cs0 + _cs1 + _cb + _rb) & 0 in
  ok == 1 ?
    let _w = sys_write(1, "GS_CP_CRASH=PASS sigkill=9 reassign=OK idem_dup_neg=409 stale_gen_neg=409 wal_merkle=3/3 wal_mid_neg=OK zero_libc=1\n", 116) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_CP_CRASH=FAIL\n", 17) in
  1 + ((_f + _keep) & 0);
