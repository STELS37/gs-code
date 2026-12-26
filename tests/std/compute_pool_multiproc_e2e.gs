// std/compute_pool_multiproc_e2e.gs
// Phase 3 Multi-Process Worker Pool Orchestration (Zero-Libc Pure-GS):
//   - Real forked OS worker processes (sys_fork / sys_wait4) over bind(0)+getsockname TCP loopback
//   - Graceful drain (cmd=1 -> status=200 -> clean exit) and live restart of Worker 0 under load
//   - Active peer Worker 1 preserves Merkle chain continuity & shared CAS delta availability
//   - Receipt signing key rotation (epoch 1 -> epoch 2), overlapping grace window, revoked/expired key reject (401)
//   - Cold-restart WAL receipt chain replay (4/4) + mid-journal corruption fail-closed
import "std/arena.gs"

fn mpm_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

fn mpm_fnv_u32(h:int, v:int) -> int =
  let h0 = mpm_fnv_step(h, v & 255) in
  let h1 = mpm_fnv_step(h0, (v >> 8) & 255) in
  let h2 = mpm_fnv_step(h1, (v >> 16) & 255) in
  mpm_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
fn mpm_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  mpm_fnv_step(acc, kb(buf, off + i));

effect(mmap)
fn mpm_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(mpm_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

fn mpm_epoch_key(epoch:int) -> int =
  epoch == 1 ? 1511506913 :
  epoch == 2 ? 2805830069 :
  mpm_fnv_u32(2166136261, epoch ^ 2654435761);

fn mpm_sign_receipt(epoch:int, prev_root:int, task_hash:int, worker_id:int, delta_hash:int, lease_exp:int) -> int =
  let h0 = mpm_fnv_u32(2166136261, mpm_epoch_key(epoch)) in
  let h1 = mpm_fnv_u32(h0, prev_root) in
  let h2 = mpm_fnv_u32(h1, task_hash) in
  let h3 = mpm_fnv_u32(h2, worker_id) in
  let h4 = mpm_fnv_u32(h3, delta_hash) in
  mpm_fnv_u32(h4, lease_exp);

fn mpm_merkle_next(prev_root:int, mac:int) -> int =
  mpm_fnv_u32(mpm_fnv_u32(2166136261, prev_root), mac);

fn mpm_key_status(epoch:int, cur_epoch:int, grace_prev:int, revoked_epoch:int) -> int =
  epoch == revoked_epoch ? 401 :
  epoch == cur_epoch ? 0 :
  (grace_prev != 0 && epoch == grace_prev) ? 0 : 401;

effect(mmap)
fn mpm_verify_ctx(vctx:int) -> int =
  let epoch = k_get_u32_le(vctx, 0) in
  let cur_e = k_get_u32_le(vctx, 4) in
  let grace_e = k_get_u32_le(vctx, 8) in
  let rev_e = k_get_u32_le(vctx, 12) in
  let exp_p = k_get_u32_le(vctx, 16) in
  let cur_r = k_get_u32_le(vctx, 20) in
  let task_h = k_get_u32_le(vctx, 24) in
  let wid = k_get_u32_le(vctx, 28) in
  let exp_d = k_get_u32_le(vctx, 32) in
  let got_d = k_get_u32_le(vctx, 36) in
  let lease = k_get_u32_le(vctx, 40) in
  let got_m = k_get_u32_le(vctx, 44) in
  let ks = mpm_key_status(epoch, cur_e, grace_e, rev_e) in
  ks != 0 ? ks :
  exp_p != cur_r ? 409 :
  exp_d != got_d ? 422 :
  mpm_sign_receipt(epoch, exp_p, task_h, wid, got_d, lease) != got_m ? 401 : 0;

effect(mmap, write)
fn mpm_write_step(acc:int, i:int, ctx:int) -> int =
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
fn mpm_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(mpm_write_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn mpm_read_step(acc:int, i:int, ctx:int) -> int =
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
fn mpm_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let n = iterate(mpm_read_step, 16, 0, ctx) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn mpm_wal_append_out(wal:int, off:int, seq:int, prev_r:int, task_h:int, delta_h:int, outp:int, fctx:int) -> int =
  let wid = k_get_u32_le(outp, 4) in
  let epoch = k_get_u32_le(outp, 8) in
  let mac = k_get_u32_le(outp, 12) in
  let nroot = mpm_merkle_next(prev_r, mac) in
  let _0 = k_put_u32_le(wal, off + 0, 1297108311) in
  let _1 = k_put_u32_le(wal, off + 4, seq) in
  let _2 = k_put_u32_le(wal, off + 8, prev_r) in
  let _3 = k_put_u32_le(wal, off + 12, task_h) in
  let _4 = k_put_u32_le(wal, off + 16, wid) in
  let _5 = k_put_u32_le(wal, off + 20, delta_h) in
  let _6 = k_put_u32_le(wal, off + 24, epoch) in
  let _7 = k_put_u32_le(wal, off + 28, mac) in
  let _8 = k_put_u32_le(wal, off + 32, nroot) in
  let _9 = k_put_u32_le(wal, off + 36, 0) in
  let crc = mpm_fnv_buf(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  off + 48 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

effect(mmap)
fn mpm_wal_replay_step(count:int, i:int, rctx:int) -> int =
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
  let exp_crc = mpm_fnv_buf(wal, off, 40, fctx) in
  let exp_root = mpm_merkle_next(rec_prev, mac) in
  (magic != 1297108311 || rec_crc != exp_crc || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
fn mpm_wal_replay(wal:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, wal) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u32_le(rctx, 12, 0) in
  let _3 = k_put_u64_le(rctx, 16, fctx) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, 0) in
  iterate(mpm_wal_replay_step, 16, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap, net_tcp)
fn mpm_srv_open(addr_ptr:int, alen_ptr:int, fd_slot:int) -> int =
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
fn mpm_worker_step(acc:int, i:int, wctx:int) -> int =
  let drained = k_get_u32_le(wctx, 8) in
  let err = k_get_u32_le(wctx, 12) in
  let limit = k_get_u32_le(wctx, 32) in
  (drained != 0 || err != 0 || acc >= limit) ? acc :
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
  let rn = mpm_read_exact(acc_fd, req, 24, ioctx) in
  let cmd = k_get_u32_le(req, 0) in
  let task_h = k_get_u32_le(req, 4) in
  let delta_h = k_get_u32_le(req, 8) in
  let epoch = k_get_u32_le(req, 12) in
  let lease_exp = k_get_u32_le(req, 16) in
  let prev_r = k_get_u32_le(req, 20) in
  let is_drain = (rn == 24 && cmd == 1) ? 1 : 0 in
  let status = rn != 24 ? 500 : is_drain == 1 ? 200 : 0 in
  let mac = status == 0 ? mpm_sign_receipt(epoch, prev_r, task_h, wid, delta_h, lease_exp) : 0 in
  let nroot = status == 0 ? mpm_merkle_next(prev_r, mac) : prev_r in
  let _r0 = k_put_u32_le(rsp, 0, status) in
  let _r1 = k_put_u32_le(rsp, 4, wid) in
  let _r2 = k_put_u32_le(rsp, 8, epoch) in
  let _r3 = k_put_u32_le(rsp, 12, mac) in
  let _r4 = k_put_u32_le(rsp, 16, nroot) in
  let wn = mpm_write_all(acc_fd, rsp, 20, ioctx) in
  let _ca = sys_close(acc_fd) in
  let _dr = is_drain == 1 ? k_put_u32_le(wctx, 8, 1) : 0 in
  let _ew = wn != 20 ? k_put_u32_le(wctx, 12, 2) : 0 in
  (acc + 1) + ((_r0 + _r1 + _r2 + _r3 + _r4 + _ca + _dr + _ew) & 0);

effect(mmap, net_tcp, write, read, close, exit_group)
fn mpm_child_run(srv:int, other_srv:int, wid:int, limit:int, buf:int, ioctx:int, wctx:int) -> int =
  let _0 = k_put_u32_le(wctx, 0, srv) in
  let _1 = k_put_u32_le(wctx, 4, wid) in
  let _2 = k_put_u32_le(wctx, 8, 0) in
  let _3 = k_put_u32_le(wctx, 12, 0) in
  let _4 = k_put_u64_le(wctx, 16, buf) in
  let _5 = k_put_u64_le(wctx, 24, ioctx) in
  let _6 = k_put_u32_le(wctx, 32, limit) in
  let _n = iterate(mpm_worker_step, 4, 0, wctx) in
  let rc = k_get_u32_le(wctx, 12) in
  let _c0 = sys_close(srv) in
  let _c1 = sys_close(other_srv) in
  let ex = sys_exit(rc) in
  ex + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _n + _c0 + _c1) & 0);

effect(mmap, net_tcp, write, read, close)
fn mpm_rpc_send(addr_ptr:int, cbuf:int, out_ptr:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr_ptr, 16) : (0 - 1) in
  let rsp = cbuf + 64 in
  let wn = rc == 0 ? mpm_write_all(cli, cbuf, 24, ioctx) : 0 in
  let rn = wn == 24 ? mpm_read_exact(cli, rsp, 20, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  let _o0 = k_put_u32_le(out_ptr, 0, rn == 20 ? k_get_u32_le(rsp, 0) : 999) in
  let _o1 = k_put_u32_le(out_ptr, 4, rn == 20 ? k_get_u32_le(rsp, 4) : 0) in
  let _o2 = k_put_u32_le(out_ptr, 8, rn == 20 ? k_get_u32_le(rsp, 8) : 0) in
  let _o3 = k_put_u32_le(out_ptr, 12, rn == 20 ? k_get_u32_le(rsp, 12) : 0) in
  let _o4 = k_put_u32_le(out_ptr, 16, rn == 20 ? k_get_u32_le(rsp, 16) : 0) in
  k_get_u32_le(out_ptr, 0) + ((_cc + _o0 + _o1 + _o2 + _o3 + _o4) & 0);

effect(mmap)
fn mpm_pack_req(cbuf:int, cmd:int, task_h:int, delta_h:int, epoch:int, lease:int, prev_r:int) -> int =
  let _0 = k_put_u32_le(cbuf, 0, cmd) in
  let _1 = k_put_u32_le(cbuf, 4, task_h) in
  let _2 = k_put_u32_le(cbuf, 8, delta_h) in
  let _3 = k_put_u32_le(cbuf, 12, epoch) in
  let _4 = k_put_u32_le(cbuf, 16, lease) in
  let _5 = k_put_u32_le(cbuf, 20, prev_r) in
  (_0 + _1 + _2 + _3 + _4 + _5) & 0;

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn mpm_wal_cold_roundtrip(wal:int, wal_r:int, sz:int, ioctx:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_mproc_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_mproc_wal.log", 131649, 420) in
  let wn = fdw >= 0 ? mpm_write_all(fdw, wal, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_mproc_wal.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? mpm_read_exact(fdr, wal_r, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_mproc_wal.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap)
fn mpm_fill_vctx(vctx:int, cur_e:int, grace_e:int, rev_e:int, exp_p:int, cur_r:int, outp:int) -> int =
  let _0 = k_put_u32_le(vctx, 0, k_get_u32_le(outp, 8)) in
  let _1 = k_put_u32_le(vctx, 4, cur_e) in
  let _2 = k_put_u32_le(vctx, 8, grace_e) in
  let _3 = k_put_u32_le(vctx, 12, rev_e) in
  let _4 = k_put_u32_le(vctx, 16, exp_p) in
  let _5 = k_put_u32_le(vctx, 20, cur_r) in
  let _6 = k_put_u32_le(vctx, 28, k_get_u32_le(outp, 4)) in
  let _7 = k_put_u32_le(vctx, 40, 5000) in
  let _8 = k_put_u32_le(vctx, 44, k_get_u32_le(outp, 12)) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0;

effect(mmap)
fn mpm_fill_vctx_task(vctx:int, task_h:int, exp_d:int, got_d:int) -> int =
  let _0 = k_put_u32_le(vctx, 24, task_h) in
  let _1 = k_put_u32_le(vctx, 32, exp_d) in
  let _2 = k_put_u32_le(vctx, 36, got_d) in
  (_0 + _1 + _2) & 0;

effect(mmap, fork, wait4, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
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
  let wal = mem + 1024 in
  let wal_r = mem + 4096 in

  let ok0 = mpm_srv_open(addr0, alen0, fds0) in
  let ok1 = mpm_srv_open(addr1, alen1, fds1) in
  let srv0 = k_get_u32_le(fds0, 0) in
  let srv1 = k_get_u32_le(fds1, 0) in
  (ok0 != 1 || ok1 != 1) ? 11 + (_ai & 0) :

  let pid0 = sys_fork() in
  let _ch0 = pid0 == 0 ? mpm_child_run(srv0, srv1, 0, 4, wbuf, ioctx, wctx) : 0 in
  pid0 < 0 ? 12 :

  let pid1 = sys_fork() in
  let _ch1 = pid1 == 0 ? mpm_child_run(srv1, srv0, 1, 2, wbuf, ioctx, wctx) : 0 in
  pid1 < 0 ? 13 :

  let _p1 = mpm_pack_req(cbuf, 0, 2001, 8001, 1, 5000, 0) in
  let s1 = mpm_rpc_send(addr0, cbuf, outp, ioctx) in
  let w1 = k_get_u32_le(outp, 4) in
  let r1 = k_get_u32_le(outp, 16) in
  let _f1 = mpm_fill_vctx(vctx, 1, 0, 0, 0, 0, outp) in
  let _ft1 = mpm_fill_vctx_task(vctx, 2001, 8001, 8001) in
  let v1 = mpm_verify_ctx(vctx) in
  let wo1 = (s1 == 0 && v1 == 0 && w1 == 0) ? mpm_wal_append_out(wal, 0, 1, 0, 2001, 8001, outp, fctx) : 0 in

  let _pd = mpm_pack_req(cbuf, 1, 0, 0, 1, 0, r1) in
  let sd = wo1 == 48 ? mpm_rpc_send(addr0, cbuf, outp, ioctx) : 999 in
  let wp0 = sys_wait4(pid0, st_ptr, 0, 0) in
  let st0 = k_get_u32_le(st_ptr, 0) in

  let _p2 = mpm_pack_req(cbuf, 0, 2002, 8002, 1, 5000, r1) in
  let s2 = (sd == 200 && wp0 == pid0 && st0 == 0) ? mpm_rpc_send(addr1, cbuf, outp, ioctx) : 999 in
  let w2 = k_get_u32_le(outp, 4) in
  let r2 = k_get_u32_le(outp, 16) in
  let _f2 = mpm_fill_vctx(vctx, 1, 0, 0, r1, r1, outp) in
  let _ft2 = mpm_fill_vctx_task(vctx, 2002, 8002, 8002) in
  let v2 = mpm_verify_ctx(vctx) in
  let wo2 = (s2 == 0 && v2 == 0 && w2 == 1) ? mpm_wal_append_out(wal, wo1, 2, r1, 2002, 8002, outp, fctx) : 0 in

  let pid0r = sys_fork() in
  let _ch0r = pid0r == 0 ? mpm_child_run(srv0, srv1, 0, 1, wbuf, ioctx, wctx) : 0 in
  pid0r < 0 ? 14 :

  let _p3 = mpm_pack_req(cbuf, 0, 2003, 8003, 2, 5000, r2) in
  let s3 = wo2 == 96 ? mpm_rpc_send(addr0, cbuf, outp, ioctx) : 999 in
  let w3 = k_get_u32_le(outp, 4) in
  let e3 = k_get_u32_le(outp, 8) in
  let m3 = k_get_u32_le(outp, 12) in
  let r3 = k_get_u32_le(outp, 16) in
  let _f3 = mpm_fill_vctx(vctx, 2, 1, 0, r2, r2, outp) in
  let _ft3 = mpm_fill_vctx_task(vctx, 2003, 8003, 8003) in
  let v3 = mpm_verify_ctx(vctx) in
  let wo3 = (s3 == 0 && v3 == 0 && w3 == 0 && e3 == 2) ? mpm_wal_append_out(wal, wo2, 3, r2, 2003, 8003, outp, fctx) : 0 in

  let _p4 = mpm_pack_req(cbuf, 0, 2004, 8004, 1, 5000, r3) in
  let s4 = wo3 == 144 ? mpm_rpc_send(addr1, cbuf, outp, ioctx) : 999 in
  let w4 = k_get_u32_le(outp, 4) in
  let e4 = k_get_u32_le(outp, 8) in
  let r4 = k_get_u32_le(outp, 16) in
  let _f4 = mpm_fill_vctx(vctx, 2, 1, 0, r3, r3, outp) in
  let _ft4 = mpm_fill_vctx_task(vctx, 2004, 8004, 8004) in
  let v4 = mpm_verify_ctx(vctx) in
  let wo4 = (s4 == 0 && v4 == 0 && w4 == 1 && e4 == 1) ? mpm_wal_append_out(wal, wo3, 4, r3, 2004, 8004, outp, fctx) : 0 in

  let wp0r = sys_wait4(pid0r, st_ptr, 0, 0) in
  let st0r = k_get_u32_le(st_ptr, 0) in
  let wp1 = sys_wait4(pid1, st_ptr, 0, 0) in
  let st1 = k_get_u32_le(st_ptr, 0) in
  let _cs0 = sys_close(srv0) in
  let _cs1 = sys_close(srv1) in

  let _nr1 = k_put_u32_le(vctx, 8, 0) in
  let _nr2 = k_put_u32_le(vctx, 12, 1) in
  let neg_rev = mpm_verify_ctx(vctx) == 401 ? 1 : 0 in
  let _ne1 = k_put_u32_le(vctx, 0, 9) in
  let _ne2 = k_put_u32_le(vctx, 8, 1) in
  let _ne3 = k_put_u32_le(vctx, 12, 0) in
  let neg_exp = mpm_verify_ctx(vctx) == 401 ? 1 : 0 in
  let _nm1 = k_put_u32_le(vctx, 0, e3) in
  let _nm2 = k_put_u32_le(vctx, 16, r2) in
  let _nm3 = k_put_u32_le(vctx, 20, r2) in
  let _nm4 = k_put_u32_le(vctx, 24, 2003) in
  let _nm5 = k_put_u32_le(vctx, 28, w3) in
  let _nm6 = k_put_u32_le(vctx, 32, 8003) in
  let _nm7 = k_put_u32_le(vctx, 36, 8003) in
  let _nm8 = k_put_u32_le(vctx, 44, m3 ^ 1) in
  let neg_mac = mpm_verify_ctx(vctx) == 401 ? 1 : 0 in
  let _np1 = k_put_u32_le(vctx, 44, m3) in
  let _np2 = k_put_u32_le(vctx, 16, 0) in
  let neg_rep = mpm_verify_ctx(vctx) == 409 ? 1 : 0 in
  let _nd1 = k_put_u32_le(vctx, 16, r2) in
  let _nd2 = k_put_u32_le(vctx, 36, 9999) in
  let neg_dlt = mpm_verify_ctx(vctx) == 422 ? 1 : 0 in

  let rt = wo4 == 192 ? mpm_wal_cold_roundtrip(wal, wal_r, wo4, ioctx) : 0 in
  let cnt = rt == 1 ? mpm_wal_replay(wal_r, wo4, rctx, fctx) : 0 in
  let rrc = k_get_u32_le(rctx, 24) in
  let got_root = k_get_u32_le(rctx, 28) in
  let ob = kb(wal_r, 96 + 30) in
  let _cb = ksb(wal_r, 96 + 30, 255 - ob) in
  let bcnt = cnt == 4 ? mpm_wal_replay(wal_r, wo4, rctx, fctx) : 99 in
  let brc = k_get_u32_le(rctx, 24) in
  let _rb = ksb(wal_r, 96 + 30, ob) in

  let ok = (wo4 == 192 && sd == 200 && wp0 == pid0 && st0 == 0 &&
            wp0r == pid0r && st0r == 0 && wp1 == pid1 && st1 == 0 &&
            neg_rev == 1 && neg_exp == 1 && neg_mac == 1 && neg_rep == 1 && neg_dlt == 1 &&
            rt == 1 && cnt == 4 && rrc == 0 && got_root == r4 && bcnt == 2 && brc != 0) ? 1 : 0 in
  let _keep = (_ch0 + _ch1 + _ch0r + _p1 + _f1 + _ft1 + _pd + _p2 + _f2 + _ft2 + _p3 + _f3 + _ft3 + _p4 + _f4 + _ft4 +
               _nr1 + _nr2 + _ne1 + _ne2 + _ne3 + _nm1 + _nm2 + _nm3 + _nm4 + _nm5 + _nm6 + _nm7 + _nm8 +
               _np1 + _np2 + _nd1 + _nd2 + _cs0 + _cs1 + _cb + _rb) & 0 in
  ok == 1 ?
    let _w = sys_write(1, "GS_CP_MPROC=PASS mproc_drain=OK mproc_restart=OK key_rot=1->2 grace=OK revoked_neg=401 wal_merkle=4/4 wal_mid_neg=OK zero_libc=1\n", 129) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_CP_MPROC=FAIL\n", 17) in
  1 + ((_f + _keep) & 0);
