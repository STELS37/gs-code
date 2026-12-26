// std/compute_pool_cpk1_repl_e2e.gs
// Phase 3/4 Live Multi-Process CPK1 WAL Compaction Replication, Leader Failover & Key Rotation (Zero-Libc Pure-GS):
//   - Forked Leader (wid=0) and Follower (wid=1) over bind(0)+getsockname TCP loopback
//   - Leader compacts 4-record WAL (192 B) -> 40-byte CPK1 checkpoint + 2 tail records (96 B) = 136 B
//   - Live TCP replication of 136 B CPK1+tail payload Leader -> Follower; Follower verifies unified TREE_HEAD=r4
//   - Follower persists replicated state via cold write -> fsync -> close -> reopen
//   - Leader crash (SIGKILL, WTERMSIG==9) detected via sys_wait4
//   - Follower promotes to Leader (epoch 1 -> 2, min_gen=2), executes post-failover writes seq 5..6 -> TREE_HEAD=r6
//   - Fail-closed TCP rejects: revoked epoch 1 key (401), stale gen 1 (409), forged MAC (401), tampered CPK1 (422)
import "std/arena.gs"

fn cr_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

fn cr_fnv_u32(h:int, v:int) -> int =
  let h0 = cr_fnv_step(h, v & 255) in
  let h1 = cr_fnv_step(h0, (v >> 8) & 255) in
  let h2 = cr_fnv_step(h1, (v >> 16) & 255) in
  cr_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
fn cr_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  cr_fnv_step(acc, kb(buf, off + i));

effect(mmap)
fn cr_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(cr_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

fn cr_epoch_key(epoch:int, gen:int) -> int =
  cr_fnv_u32(cr_fnv_u32(2166136261, epoch ^ 1640531527), gen ^ 2654435761);

fn cr_sign(epoch:int, gen:int, prev_r:int, task_h:int, wid:int, lid:int) -> int =
  let h0 = cr_fnv_u32(2166136261, cr_epoch_key(epoch, gen)) in
  let h1 = cr_fnv_u32(h0, prev_r) in
  let h2 = cr_fnv_u32(h1, task_h) in
  let h3 = cr_fnv_u32(h2, wid) in
  cr_fnv_u32(h3, lid);

fn cr_merkle_next(prev_r:int, mac:int) -> int =
  cr_fnv_u32(cr_fnv_u32(2166136261, prev_r), mac);

effect(mmap, write)
fn cr_write_step(acc:int, i:int, ctx:int) -> int =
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
fn cr_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(cr_write_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn cr_read_step(acc:int, i:int, ctx:int) -> int =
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
fn cr_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(cr_read_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn cr_wal_append(wal:int, off:int, seq:int, prev_r:int, task_h:int, wid:int, epoch:int, gen:int, lid:int, fctx:int) -> int =
  let mac = cr_sign(epoch, gen, prev_r, task_h, wid, lid) in
  let nroot = cr_merkle_next(prev_r, mac) in
  let _0 = k_put_u32_le(wal, off + 0, 1129337431) in
  let _1 = k_put_u32_le(wal, off + 4, seq) in
  let _2 = k_put_u32_le(wal, off + 8, prev_r) in
  let _3 = k_put_u32_le(wal, off + 12, task_h) in
  let _4 = k_put_u32_le(wal, off + 16, wid) in
  let _5 = k_put_u32_le(wal, off + 20, epoch) in
  let _6 = k_put_u32_le(wal, off + 24, gen) in
  let _7 = k_put_u32_le(wal, off + 28, mac) in
  let _8 = k_put_u32_le(wal, off + 32, nroot) in
  let _9 = k_put_u32_le(wal, off + 36, lid) in
  let crc = cr_fnv_buf(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  nroot + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

effect(mmap)
fn cr_ckpt_write(buf:int, last_seq:int, root:int, cur_ep:int, min_gen:int, fctx:int) -> int =
  let _0 = k_put_u32_le(buf, 0, 1129335601) in
  let _1 = k_put_u32_le(buf, 4, last_seq) in
  let _2 = k_put_u32_le(buf, 8, root) in
  let _3 = k_put_u32_le(buf, 12, cur_ep) in
  let _4 = k_put_u32_le(buf, 16, 0) in
  let _5 = k_put_u32_le(buf, 20, min_gen) in
  let _6 = k_put_u32_le(buf, 24, 1) in
  let _7 = k_put_u32_le(buf, 28, 40) in
  let crc = cr_fnv_buf(buf, 0, 32, fctx) in
  let _8 = k_put_u32_le(buf, 32, crc) in
  let _9 = k_put_u32_le(buf, 36, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(mmap)
fn cr_copy_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 16) in
  i >= len ? acc :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let _w = ksb(dst, i, kb(src, i)) in
  (acc + 1) + (_w & 0);

effect(mmap)
fn cr_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, dst) in
  let _1 = k_put_u64_le(ctx, 8, src) in
  let _2 = k_put_u32_le(ctx, 16, len) in
  iterate(cr_copy_step, 160, 0, ctx) + ((_0 + _1 + _2) & 0);

effect(mmap)
fn cr_tail_step(count:int, i:int, rctx:int) -> int =
  let err = k_get_u32_le(rctx, 24) in
  let off = k_get_u32_le(rctx, 12) in
  let sz = k_get_u32_le(rctx, 8) in
  (err != 0 || off >= sz) ? count :
  (off + 48) > sz ?
    let _e = k_put_u32_le(rctx, 24, 3) in
    count + (_e & 0) :
  let buf = k_get_u64_le(rctx, 0) in
  let fctx = k_get_u64_le(rctx, 16) in
  let prev_root = k_get_u32_le(rctx, 28) in
  let magic = k_get_u32_le(buf, off + 0) in
  let rec_prev = k_get_u32_le(buf, off + 8) in
  let task_h = k_get_u32_le(buf, off + 12) in
  let wid = k_get_u32_le(buf, off + 16) in
  let ep = k_get_u32_le(buf, off + 20) in
  let gen = k_get_u32_le(buf, off + 24) in
  let mac = k_get_u32_le(buf, off + 28) in
  let rec_root = k_get_u32_le(buf, off + 32) in
  let lid = k_get_u32_le(buf, off + 36) in
  let rec_crc = k_get_u32_le(buf, off + 40) in
  let exp_crc = cr_fnv_buf(buf, off, 40, fctx) in
  let exp_mac = cr_sign(ep, gen, rec_prev, task_h, wid, lid) in
  let exp_root = cr_merkle_next(rec_prev, mac) in
  (magic != 1129337431 || rec_crc != exp_crc || mac != exp_mac || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
fn cr_verify_cpk1(buf:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, buf) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u64_le(rctx, 16, fctx) in
  sz < 40 ?
    let _e = k_put_u32_le(rctx, 24, 1) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let magic = k_get_u32_le(buf, 0) in
  let root = k_get_u32_le(buf, 8) in
  let rec_crc = k_get_u32_le(buf, 32) in
  let exp_crc = cr_fnv_buf(buf, 0, 32, fctx) in
  (magic != 1129335601 || rec_crc != exp_crc) ?
    let _e = k_put_u32_le(rctx, 24, 4) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let _3 = k_put_u32_le(rctx, 12, 40) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, root) in
  iterate(cr_tail_step, 8, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn cr_cold_rt(src:int, dst:int, sz:int, ioctx:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cpk1_repl_fol.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cpk1_repl_fol.log", 131649, 420) in
  let wn = fdw >= 0 ? cr_write_all(fdw, src, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cpk1_repl_fol.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? cr_read_exact(fdr, dst, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cpk1_repl_fol.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, net_tcp)
fn cr_srv_open(addr_ptr:int, alen_ptr:int, fd_slot:int) -> int =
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

effect(mmap, net_tcp, write, read, close, exit_group)
fn cr_leader_child(srv:int, other_srv:int, cpk:int, ioctx:int, buf:int) -> int =
  let a1 = sys_accept(srv, 0, 0) in
  let r1 = a1 >= 0 ? cr_read_exact(a1, buf, 4, ioctx) : 0 in
  let c1 = k_get_u32_le(buf, 0) in
  let w1 = (r1 == 4 && c1 == 1) ? cr_write_all(a1, cpk, 136, ioctx) : 0 in
  let _ca1 = a1 >= 0 ? sys_close(a1) : 0 in
  let a2 = w1 == 136 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let _hang = a2 >= 0 ? sys_accept(srv, 0, 0) : 0 in
  let _ca2 = a2 >= 0 ? sys_close(a2) : 0 in
  let _c0 = sys_close(srv) in
  let _c1 = sys_close(other_srv) in
  sys_exit(0) + ((_ca1 + _hang + _ca2 + _c0 + _c1) & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close)
fn cr_fol_step(acc:int, i:int, sctx:int) -> int =
  let srv = k_get_u32_le(sctx, 0) in
  let buf = k_get_u64_le(sctx, 8) in
  let ioctx = k_get_u64_le(sctx, 16) in
  let fctx = k_get_u64_le(sctx, 24) in
  let rctx = k_get_u64_le(sctx, 32) in
  let cpk_dst = k_get_u64_le(sctx, 40) in
  let cpk_r = k_get_u64_le(sctx, 48) in
  let afd = sys_accept(srv, 0, 0) in
  afd < 0 ? acc :
  let rn = cr_read_exact(afd, buf, 4, ioctx) in
  let cmd = k_get_u32_le(buf, 0) in
  cmd == 2 ?
    let pn = cr_read_exact(afd, cpk_dst, 136, ioctx) in
    let rt = pn == 136 ? cr_cold_rt(cpk_dst, cpk_r, 136, ioctx) : 0 in
    let vc = rt == 1 ? cr_verify_cpk1(cpk_r, 136, rctx, fctx) : 0 in
    let ve = k_get_u32_le(rctx, 24) in
    let vr = k_get_u32_le(rctx, 28) in
    let st = (rt == 1 && vc == 2 && ve == 0) ? 0 : 422 in
    let _ur = st == 0 ? k_put_u32_le(sctx, 56, vr) : 0 in
    let _o0 = k_put_u32_le(buf + 64, 0, st) in
    let _o1 = k_put_u32_le(buf + 64, 4, vr) in
    let _wn = cr_write_all(afd, buf + 64, 8, ioctx) in
    let _ca = sys_close(afd) in
    (acc + 1) + ((rn + _ur + _o0 + _o1 + _wn + _ca) & 0) :
  cmd == 3 ?
    let _ep = k_put_u32_le(sctx, 60, 2) in
    let _mg = k_put_u32_le(sctx, 64, 2) in
    let _o0 = k_put_u32_le(buf + 64, 0, 0) in
    let _o1 = k_put_u32_le(buf + 64, 4, k_get_u32_le(sctx, 56)) in
    let _wn = cr_write_all(afd, buf + 64, 8, ioctx) in
    let _ca = sys_close(afd) in
    (acc + 1) + ((_ep + _mg + _o0 + _o1 + _wn + _ca) & 0) :
  cmd == 4 ?
    let rn2 = cr_read_exact(afd, buf + 4, 24, ioctx) in
    let task_h = k_get_u32_le(buf, 4) in
    let wid = k_get_u32_le(buf, 8) in
    let ep = k_get_u32_le(buf, 12) in
    let gen = k_get_u32_le(buf, 16) in
    let lid = k_get_u32_le(buf, 20) in
    let mac = k_get_u32_le(buf, 24) in
    let cur_r = k_get_u32_le(sctx, 56) in
    let cur_ep = k_get_u32_le(sctx, 60) in
    let min_gen = k_get_u32_le(sctx, 64) in
    let exp_m = cr_sign(ep, gen, cur_r, task_h, wid, lid) in
    let st = rn2 != 24 ? 500 : gen < min_gen ? 409 : ep != cur_ep ? 401 : mac != exp_m ? 401 : 0 in
    let nr = st == 0 ? cr_merkle_next(cur_r, mac) : cur_r in
    let _ur = st == 0 ? k_put_u32_le(sctx, 56, nr) : 0 in
    let _o0 = k_put_u32_le(buf + 64, 0, st) in
    let _o1 = k_put_u32_le(buf + 64, 4, nr) in
    let _wn = cr_write_all(afd, buf + 64, 8, ioctx) in
    let _ca = sys_close(afd) in
    (acc + 1) + ((_ur + _o0 + _o1 + _wn + _ca) & 0) :
  let _ca = sys_close(afd) in
  (acc + 1) + (_ca & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, exit_group)
fn cr_follower_child(srv:int, other_srv:int, sctx:int, buf:int, ioctx:int, fctx:int, rctx:int, cpk_dst:int, cpk_r:int) -> int =
  let _0 = k_put_u32_le(sctx, 0, srv) in
  let _1 = k_put_u64_le(sctx, 8, buf) in
  let _2 = k_put_u64_le(sctx, 16, ioctx) in
  let _3 = k_put_u64_le(sctx, 24, fctx) in
  let _4 = k_put_u64_le(sctx, 32, rctx) in
  let _5 = k_put_u64_le(sctx, 40, cpk_dst) in
  let _6 = k_put_u64_le(sctx, 48, cpk_r) in
  let _7 = k_put_u32_le(sctx, 56, 0) in
  let _8 = k_put_u32_le(sctx, 60, 1) in
  let _9 = k_put_u32_le(sctx, 64, 1) in
  let _n = iterate(cr_fol_step, 8, 0, sctx) in
  let _c0 = sys_close(srv) in
  let _c1 = sys_close(other_srv) in
  sys_exit(0) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _n + _c0 + _c1) & 0);

effect(mmap, net_tcp, write, read, close)
fn cr_rpc_pull(addr:int, dst:int, buf:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr, 16) : (0 - 1) in
  let _c = k_put_u32_le(buf, 0, 1) in
  let wn = rc == 0 ? cr_write_all(cli, buf, 4, ioctx) : 0 in
  let rn = wn == 4 ? cr_read_exact(cli, dst, 136, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  rn + ((_c + _cc) & 0);

effect(mmap, net_tcp, write, read, close)
fn cr_rpc_hang(addr:int, buf:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr, 16) : (0 - 1) in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  (rc == 0 ? 1 : 0) + (_cc & 0);

effect(mmap, net_tcp, write, read, close)
fn cr_rpc_repl(addr:int, payload:int, out:int, buf:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr, 16) : (0 - 1) in
  let _c = k_put_u32_le(buf, 0, 2) in
  let w1 = rc == 0 ? cr_write_all(cli, buf, 4, ioctx) : 0 in
  let w2 = w1 == 4 ? cr_write_all(cli, payload, 136, ioctx) : 0 in
  let rn = w2 == 136 ? cr_read_exact(cli, out, 8, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  (rn == 8 ? k_get_u32_le(out, 0) : 999) + ((_c + _cc) & 0);

effect(mmap, net_tcp, write, read, close)
fn cr_rpc_promote(addr:int, out:int, buf:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr, 16) : (0 - 1) in
  let _c = k_put_u32_le(buf, 0, 3) in
  let w1 = rc == 0 ? cr_write_all(cli, buf, 4, ioctx) : 0 in
  let rn = w1 == 4 ? cr_read_exact(cli, out, 8, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  (rn == 8 ? k_get_u32_le(out, 0) : 999) + ((_c + _cc) & 0);

effect(mmap, net_tcp, write, read, close)
fn cr_rpc_write(addr:int, task_h:int, wid:int, ep:int, gen:int, lid:int, mac:int, out:int, buf:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr, 16) : (0 - 1) in
  let _0 = k_put_u32_le(buf, 0, 4) in
  let _1 = k_put_u32_le(buf, 4, task_h) in
  let _2 = k_put_u32_le(buf, 8, wid) in
  let _3 = k_put_u32_le(buf, 12, ep) in
  let _4 = k_put_u32_le(buf, 16, gen) in
  let _5 = k_put_u32_le(buf, 20, lid) in
  let _6 = k_put_u32_le(buf, 24, mac) in
  let w1 = rc == 0 ? cr_write_all(cli, buf, 28, ioctx) : 0 in
  let rn = w1 == 28 ? cr_read_exact(cli, out, 8, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  (rn == 8 ? k_get_u32_le(out, 0) : 999) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _cc) & 0);

effect(mmap, fork, wait4, kill, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let raw = mem + 512 in
  let cpk_src = mem + 1024 in
  let cpk_pulled = mem + 1536 in
  let cpk_dst = mem + 2048 in
  let cpk_r = mem + 2560 in
  let addr0 = mem + 8192 in
  let addr1 = mem + 8208 in
  let alen0 = mem + 8224 in
  let alen1 = mem + 8228 in
  let fds0 = mem + 8232 in
  let fds1 = mem + 8236 in
  let fctx = mem + 8256 in
  let rctx = mem + 8320 in
  let ioctx = mem + 8384 in
  let cctx = mem + 8448 in
  let sctx = mem + 8512 in
  let buf = mem + 8640 in
  let out = mem + 8768 in
  let st_ptr = mem + 8800 in

  let r1 = cr_wal_append(raw, 0,   1, 0,  6001, 0, 1, 1, 401, fctx) in
  let r2 = cr_wal_append(raw, 48,  2, r1, 6002, 0, 1, 1, 402, fctx) in
  let r3 = cr_wal_append(raw, 96,  3, r2, 6003, 0, 1, 1, 403, fctx) in
  let r4 = cr_wal_append(raw, 144, 4, r3, 6004, 0, 1, 1, 404, fctx) in
  let ck_sz = cr_ckpt_write(cpk_src, 2, r2, 1, 1, fctx) in
  let cp_n = cr_copy_bytes(cpk_src + 40, raw + 96, 96, cctx) in
  (ck_sz != 40 || cp_n != 96) ? 11 + (_ai & 0) :

  let ok0 = cr_srv_open(addr0, alen0, fds0) in
  let ok1 = cr_srv_open(addr1, alen1, fds1) in
  let srv0 = k_get_u32_le(fds0, 0) in
  let srv1 = k_get_u32_le(fds1, 0) in
  (ok0 != 1 || ok1 != 1) ? 12 :

  let pid0 = sys_fork() in
  let _ch0 = pid0 == 0 ? cr_leader_child(srv0, srv1, cpk_src, ioctx, buf) : 0 in
  pid0 < 0 ? 13 :

  let pid1 = sys_fork() in
  let _ch1 = pid1 == 0 ? cr_follower_child(srv1, srv0, sctx, buf, ioctx, fctx, rctx, cpk_dst, cpk_r) : 0 in
  pid1 < 0 ? 14 :

  let pulled = cr_rpc_pull(addr0, cpk_pulled, buf, ioctx) in
  let rep_st = pulled == 136 ? cr_rpc_repl(addr1, cpk_pulled, out, buf, ioctx) : 999 in
  let fol_r4 = k_get_u32_le(out, 4) in

  let tob = kb(cpk_pulled, 12) in
  let _t1 = ksb(cpk_pulled, 12, 255 - tob) in
  let neg_tamper = cr_rpc_repl(addr1, cpk_pulled, out, buf, ioctx) == 422 ? 1 : 0 in
  let _t2 = ksb(cpk_pulled, 12, tob) in

  let _hg = cr_rpc_hang(addr0, buf, ioctx) in
  let _kk = sys_kill(pid0, 9) in
  let wp0 = sys_wait4(pid0, st_ptr, 0, 0) in
  let sig0 = k_get_u32_le(st_ptr, 0) & 127 in

  let prm_st = (wp0 == pid0 && sig0 == 9) ? cr_rpc_promote(addr1, out, buf, ioctx) : 999 in

  let m5 = cr_sign(2, 2, fol_r4, 6005, 1, 405) in
  let w5_st = prm_st == 0 ? cr_rpc_write(addr1, 6005, 1, 2, 2, 405, m5, out, buf, ioctx) : 999 in
  let r5 = k_get_u32_le(out, 4) in
  let m6 = cr_sign(2, 2, r5, 6006, 1, 406) in
  let w6_st = w5_st == 0 ? cr_rpc_write(addr1, 6006, 1, 2, 2, 406, m6, out, buf, ioctx) : 999 in
  let r6 = k_get_u32_le(out, 4) in
  let exp_r6 = cr_merkle_next(cr_merkle_next(r4, m5), m6) in

  let m_rev = cr_sign(1, 2, r6, 6007, 1, 407) in
  let neg_rev = cr_rpc_write(addr1, 6007, 1, 1, 2, 407, m_rev, out, buf, ioctx) == 401 ? 1 : 0 in
  let neg_stale = cr_rpc_write(addr1, 6007, 1, 2, 1, 407, m_rev, out, buf, ioctx) == 409 ? 1 : 0 in
  let m_bad = cr_sign(2, 2, r6, 6007, 1, 407) ^ 1 in
  let neg_mac = cr_rpc_write(addr1, 6007, 1, 2, 2, 407, m_bad, out, buf, ioctx) == 401 ? 1 : 0 in

  let wp1 = sys_wait4(pid1, st_ptr, 0, 0) in
  let st1 = k_get_u32_le(st_ptr, 0) in
  let _cs0 = sys_close(srv0) in
  let _cs1 = sys_close(srv1) in

  let ok = (pulled == 136 && rep_st == 0 && fol_r4 == r4 && neg_tamper == 1 &&
            wp0 == pid0 && sig0 == 9 && prm_st == 0 &&
            w5_st == 0 && w6_st == 0 && r6 == exp_r6 &&
            neg_rev == 1 && neg_stale == 1 && neg_mac == 1 &&
            wp1 == pid1 && st1 == 0) ? 1 : 0 in
  let _keep = (_ch0 + _ch1 + _t1 + _t2 + _hg + _kk + _cs0 + _cs1) & 0 in
  ok == 1 ?
    let _w = sys_write(1, "GS_CPK1_REPL=PASS repl=136B failover=OK sigkill=9 key_rot=1->2 tree_head=OK rev_neg=401 stale_neg=409 mac_neg=401 tamper_neg=422 zero_libc=1\n", 141) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_CPK1_REPL=FAIL\n", 18) in
  1 + ((_f + _keep) & 0);
