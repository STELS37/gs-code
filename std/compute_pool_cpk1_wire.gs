// std/compute_pool_cpk1_wire.gs
// Cross-host zero-libc pure-GS CPK1 (checkpoint + WAL tail) wire replication:
//   - Reuses CPK1 (40 B) + GWLW (48 B) record format, FNV-1a CRC, Merkle chain, and epoch key rotation
//   - Mode 0 (empty stdin): full loopback self-test (Phase A -> cold WAL persist -> Phase B restart -> auto-catchup + negs)
//   - Mode 1 (Replica A): bind ip:port, serve CPK1+tail (136 B), reject trunc (60 B -> 422) & corrupt CRC (422), persist cold WAL
//   - Mode 2 (Replica B, cold restart): read cold WAL -> r4, serve promote (1->2), delta seq 5..6, reject rev (401)/stale (409)/mac (401)
//   - Mode 3 (Client A): connect to ip:port, send CPK1+tail + trunc/corrupt negs
//   - Mode 4 (Client B): connect to ip:port, send promote + delta seq 5..6 + rev/stale/mac negs
//   - 16-byte stdin config: [magic=0x43504B57:u32][mode:u32][ip0:u8,ip1:u8,ip2:u8,ip3:u8][port_be:u16][pad:u16]
import std/arena

fn cw_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

fn cw_fnv_u32(h:int, v:int) -> int =
  let h0 = cw_fnv_step(h, v & 255) in
  let h1 = cw_fnv_step(h0, (v >> 8) & 255) in
  let h2 = cw_fnv_step(h1, (v >> 16) & 255) in
  cw_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
fn cw_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  cw_fnv_step(acc, kb(buf, off + i));

effect(mmap)
fn cw_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(cw_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

fn cw_epoch_key(epoch:int, gen:int) -> int =
  cw_fnv_u32(cw_fnv_u32(2166136261, epoch ^ 1640531527), gen ^ 2654435761);

fn cw_sign(epoch:int, gen:int, prev_r:int, task_h:int, wid:int, lid:int) -> int =
  let h0 = cw_fnv_u32(2166136261, cw_epoch_key(epoch, gen)) in
  let h1 = cw_fnv_u32(h0, prev_r) in
  let h2 = cw_fnv_u32(h1, task_h) in
  let h3 = cw_fnv_u32(h2, wid) in
  cw_fnv_u32(h3, lid);

fn cw_merkle_next(prev_r:int, mac:int) -> int =
  cw_fnv_u32(cw_fnv_u32(2166136261, prev_r), mac);

effect(mmap, write)
fn cw_write_step(acc:int, i:int, ctx:int) -> int =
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
fn cw_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(cw_write_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn cw_read_step(acc:int, i:int, ctx:int) -> int =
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
fn cw_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(cw_read_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn cw_wal_append(wal:int, off:int, seq:int, prev_r:int, task_h:int, wid:int, epoch:int, gen:int, lid:int, fctx:int) -> int =
  let mac = cw_sign(epoch, gen, prev_r, task_h, wid, lid) in
  let nroot = cw_merkle_next(prev_r, mac) in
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
  let crc = cw_fnv_buf(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  nroot + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

effect(mmap)
fn cw_ckpt_write(buf:int, last_seq:int, root:int, cur_ep:int, min_gen:int, fctx:int) -> int =
  let _0 = k_put_u32_le(buf, 0, 1129335601) in
  let _1 = k_put_u32_le(buf, 4, last_seq) in
  let _2 = k_put_u32_le(buf, 8, root) in
  let _3 = k_put_u32_le(buf, 12, cur_ep) in
  let _4 = k_put_u32_le(buf, 16, 0) in
  let _5 = k_put_u32_le(buf, 20, min_gen) in
  let _6 = k_put_u32_le(buf, 24, 1) in
  let _7 = k_put_u32_le(buf, 28, 40) in
  let crc = cw_fnv_buf(buf, 0, 32, fctx) in
  let _8 = k_put_u32_le(buf, 32, crc) in
  let _9 = k_put_u32_le(buf, 36, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(mmap)
fn cw_copy_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 16) in
  i >= len ? acc :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let _w = ksb(dst, i, kb(src, i)) in
  (acc + 1) + (_w & 0);

effect(mmap)
fn cw_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, dst) in
  let _1 = k_put_u64_le(ctx, 8, src) in
  let _2 = k_put_u32_le(ctx, 16, len) in
  iterate(cw_copy_step, 256, 0, ctx) + ((_0 + _1 + _2) & 0);

effect(mmap)
fn cw_tail_step(count:int, i:int, rctx:int) -> int =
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
  let exp_crc = cw_fnv_buf(buf, off, 40, fctx) in
  let exp_mac = cw_sign(ep, gen, rec_prev, task_h, wid, lid) in
  let exp_root = cw_merkle_next(rec_prev, mac) in
  (magic != 1129337431 || rec_crc != exp_crc || mac != exp_mac || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
fn cw_verify_cpk1(buf:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, buf) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u64_le(rctx, 16, fctx) in
  sz < 40 ?
    let _e = k_put_u32_le(rctx, 24, 1) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let magic = k_get_u32_le(buf, 0) in
  let root = k_get_u32_le(buf, 8) in
  let rec_crc = k_get_u32_le(buf, 32) in
  let exp_crc = cw_fnv_buf(buf, 0, 32, fctx) in
  (magic != 1129335601 || rec_crc != exp_crc) ?
    let _e = k_put_u32_le(rctx, 24, 4) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let _3 = k_put_u32_le(rctx, 12, 40) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, root) in
  iterate(cw_tail_step, 8, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap, openat, write, fsync, close, unlinkat)
fn cw_save_cold(buf:int, sz:int, ioctx:int) -> int =
  let _u = sys_unlinkat(0 - 100, "/tmp/gs_cpk1_wire.wal", 0) in
  let fd = sys_openat(0 - 100, "/tmp/gs_cpk1_wire.wal", 577, 420) in
  let wn = fd >= 0 ? cw_write_all(fd, buf, sz, ioctx) : 0 in
  let fs = fd >= 0 ? sys_fsync(fd) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  (fd >= 0 && wn == sz && fs == 0 && cl == 0) ? 1 + (_u & 0) : 0;

effect(mmap, openat, read, close)
fn cw_load_cold(buf:int, max_sz:int, ioctx:int) -> int =
  let fd = sys_openat(0 - 100, "/tmp/gs_cpk1_wire.wal", 0, 0) in
  let rn = fd >= 0 ? cw_read_exact(fd, buf, max_sz, ioctx) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  (fd >= 0 && cl == 0) ? rn : (0 - 1);

effect(mmap, write)
fn cw_put_hex_step(acc:int, i:int, ctx:int) -> int =
  let v = k_get_u32_le(ctx, 0) in
  let out = k_get_u64_le(ctx, 8) in
  let sh = (7 - i) * 4 in
  let d = (v >> sh) & 15 in
  let ch = d < 10 ? (48 + d) : (87 + d) in
  let _w = ksb(out, i, ch) in
  (acc + 1) + (_w & 0);

effect(mmap, write)
fn cw_print_hex32(v:int, out:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, v) in
  let _1 = k_put_u64_le(ctx, 8, out) in
  let _2 = iterate(cw_put_hex_step, 8, 0, ctx) in
  sys_write(1, out, 8) + ((_0 + _1 + _2) & 0);

effect(mmap, net_tcp)
fn cw_build_addr(addr:int, ip0:int, ip1:int, ip2:int, ip3:int, port:int) -> int =
  let _z0 = k_put_u64_le(addr, 0, 0) in
  let _z1 = k_put_u64_le(addr, 8, 0) in
  let _f = ksb(addr, 0, 2) in
  let _p0 = ksb(addr, 2, (port >> 8) & 255) in
  let _p1 = ksb(addr, 3, port & 255) in
  let _a0 = ksb(addr, 4, ip0 & 255) in
  let _a1 = ksb(addr, 5, ip1 & 255) in
  let _a2 = ksb(addr, 6, ip2 & 255) in
  let _a3 = ksb(addr, 7, ip3 & 255) in
  16 + ((_z0 + _z1 + _f + _p0 + _p1 + _a0 + _a1 + _a2 + _a3) & 0);

effect(mmap, net_tcp, close)
fn cw_srv_open(addr:int, alen:int, ip0:int, ip1:int, ip2:int, ip3:int, port:int) -> int =
  let _ba = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
  let _al = k_put_u32_le(alen, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? (0 - 1) :
  let rb = sys_bind(srv, addr, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, addr, alen) : (0 - 1) in
  rg == 0 ? srv + ((_ba + _al) & 0) :
    let _c = sys_close(srv) in
    (0 - 1) + (_c & 0);

effect(mmap, net_tcp, write, read, close)
fn cw_cli_rpc(addr:int, hdr:int, pay:int, pay_len:int, resp:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? (0 - 1) :
  let rc = sys_connect(cli, addr, 16) in
  let wh = rc == 0 ? cw_write_all(cli, hdr, 16, ioctx) : (0 - 1) in
  let wp = (wh == 16 && pay_len > 0) ? cw_write_all(cli, pay, pay_len, ioctx) : (wh == 16 ? 0 : (0 - 1)) in
  let rr = wp == pay_len ? cw_read_exact(cli, resp, 16, ioctx) : (0 - 1) in
  let _c = sys_close(cli) in
  rr == 16 ? k_get_u32_le(resp, 0) + (_c & 0) : (0 - 1) + (_c & 0);

effect(mmap)
fn cw_build_cpk1_payload(pay:int, fctx:int) -> int =
  let r0 = 1001 in
  let r1 = cw_wal_append(pay, 40, 1, r0, 101, 0, 1, 1, 11, fctx) in
  let r2 = cw_wal_append(pay, 40, 2, r1, 102, 1, 1, 1, 12, fctx) in
  let _ck = cw_ckpt_write(pay, 2, r2, 1, 1, fctx) in
  let r3 = cw_wal_append(pay, 40, 3, r2, 103, 0, 1, 1, 13, fctx) in
  let r4 = cw_wal_append(pay, 88, 4, r3, 104, 1, 1, 1, 14, fctx) in
  r4 + (_ck & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_handle_repl_a(srv:int, state:int, wal:int, hdr:int, pay:int, resp:int, rctx:int, fctx:int, ioctx:int) -> int =
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? 0 :
  let rh = cw_read_exact(cfd, hdr, 16, ioctx) in
  let op = k_get_u32_le(hdr, 0) in
  let plen = k_get_u32_le(hdr, 4) in
  let rp = (rh == 16 && plen > 0 && plen <= 256) ? cw_read_exact(cfd, pay, plen, ioctx) : 0 in
  let vcnt = (rh == 16 && op == 1 && plen == rp) ? cw_verify_cpk1(pay, rp, rctx, fctx) : 0 in
  let verr = k_get_u32_le(rctx, 24) in
  let ok = (rh == 16 && op == 1 && plen == rp && plen >= 40 && verr == 0 && vcnt == 2) in
  let status = ok ? 0 : 422 in
  let nroot = ok ? k_get_u32_le(rctx, 28) : k_get_u32_le(state, 0) in
  let _cp = ok ? cw_copy_bytes(wal, pay, rp, rctx) : 0 in
  let _ss = ok ? k_put_u32_le(state, 0, nroot) : 0 in
  let _sl = ok ? k_put_u32_le(state, 12, rp) : 0 in
  let _sv = ok ? k_put_u32_le(state, 16, k_get_u32_le(state, 16) + 1) : k_put_u32_le(state, 20, k_get_u32_le(state, 20) + 1) in
  let _w0 = k_put_u32_le(resp, 0, status) in
  let _w1 = k_put_u32_le(resp, 4, nroot) in
  let _w2 = k_put_u32_le(resp, 8, k_get_u32_le(state, 4)) in
  let _w3 = k_put_u32_le(resp, 12, k_get_u32_le(state, 8)) in
  let _wr = cw_write_all(cfd, resp, 16, ioctx) in
  let _cl = sys_close(cfd) in
  1 + ((vcnt + _cp + _ss + _sl + _sv + _w0 + _w1 + _w2 + _w3 + _wr + _cl) & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_replica_a_srv(srv:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let wal = mem + 640 in
  let state = mem + 1152 in
  let rctx = mem + 1280 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let _s0 = k_put_u32_le(state, 0, 0) in
  let _s1 = k_put_u32_le(state, 4, 1) in
  let _s2 = k_put_u32_le(state, 8, 1) in
  let _s3 = k_put_u32_le(state, 12, 0) in
  let _s4 = k_put_u32_le(state, 16, 0) in
  let _s5 = k_put_u32_le(state, 20, 0) in
  let _h0 = cw_handle_repl_a(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h1 = cw_handle_repl_a(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_a(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _cs = sys_close(srv) in
  let wlen = k_get_u32_le(state, 12) in
  let ok_cnt = k_get_u32_le(state, 16) in
  let rej_cnt = k_get_u32_le(state, 20) in
  let root = k_get_u32_le(state, 0) in
  let saved = (ok_cnt == 1 && rej_cnt == 2 && wlen == 136) ? cw_save_cold(wal, wlen, ioctx) : 0 in
  let _p0 = print_out != 0 ? (saved == 1 ? sys_write(1, "GS_CPK1_WIRE_REPL_A=OK tree_head=", 33) : sys_write(1, "GS_CPK1_WIRE_REPL_A=FAIL tree_head=", 35)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(root, hex, rctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " rej=2\n", 7) : 0 in
  saved == 1 ? 0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _h0 + _h1 + _h2 + _cs + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_handle_repl_b(srv:int, state:int, wal:int, hdr:int, pay:int, resp:int, rctx:int, fctx:int, ioctx:int) -> int =
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? 0 :
  let rh = cw_read_exact(cfd, hdr, 16, ioctx) in
  let op = k_get_u32_le(hdr, 0) in
  let plen = k_get_u32_le(hdr, 4) in
  let p0 = k_get_u32_le(hdr, 8) in
  let p1 = k_get_u32_le(hdr, 12) in
  let cur_root = k_get_u32_le(state, 0) in
  let cur_ep = k_get_u32_le(state, 4) in
  let min_gen = k_get_u32_le(state, 8) in
  let wlen = k_get_u32_le(state, 12) in
  let status =
    (rh != 16) ? 422 :
    (op == 2) ?
      let _ne = k_put_u32_le(state, 4, p0) in
      let _ng = k_put_u32_le(state, 8, p1) in
      0 + ((_ne + _ng) & 0) :
    (op == 3 && plen == 48) ?
      let rp = cw_read_exact(cfd, pay, 48, ioctx) in
      let magic = k_get_u32_le(pay, 0) in
      let rec_prev = k_get_u32_le(pay, 8) in
      let task_h = k_get_u32_le(pay, 12) in
      let wid = k_get_u32_le(pay, 16) in
      let ep = k_get_u32_le(pay, 20) in
      let gen = k_get_u32_le(pay, 24) in
      let mac = k_get_u32_le(pay, 28) in
      let rec_root = k_get_u32_le(pay, 32) in
      let lid = k_get_u32_le(pay, 36) in
      let rec_crc = k_get_u32_le(pay, 40) in
      let exp_crc = cw_fnv_buf(pay, 0, 40, fctx) in
      let exp_mac = cw_sign(ep, gen, rec_prev, task_h, wid, lid) in
      let exp_root = cw_merkle_next(rec_prev, mac) in
      (rp != 48 || magic != 1129337431 || rec_crc != exp_crc) ? 422 :
      (ep < cur_ep) ? 401 :
      (gen < min_gen) ? 409 :
      (mac != exp_mac) ? 401 :
      (rec_prev != cur_root || rec_root != exp_root) ? 409 :
        let _cp = cw_copy_bytes(wal + wlen, pay, 48, rctx) in
        let _nr = k_put_u32_le(state, 0, rec_root) in
        let _nl = k_put_u32_le(state, 12, wlen + 48) in
        let _no = k_put_u32_le(state, 16, k_get_u32_le(state, 16) + 1) in
        0 + ((_cp + _nr + _nl + _no) & 0) :
    422 in
  let _rj = (status != 0) ? k_put_u32_le(state, 20, k_get_u32_le(state, 20) + 1) : 0 in
  let _w0 = k_put_u32_le(resp, 0, status) in
  let _w1 = k_put_u32_le(resp, 4, k_get_u32_le(state, 0)) in
  let _w2 = k_put_u32_le(resp, 8, k_get_u32_le(state, 4)) in
  let _w3 = k_put_u32_le(resp, 12, k_get_u32_le(state, 8)) in
  let _wr = cw_write_all(cfd, resp, 16, ioctx) in
  let _cl = sys_close(cfd) in
  1 + ((_rj + _w0 + _w1 + _w2 + _w3 + _wr + _cl) & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_replica_b_srv(srv:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let wal = mem + 640 in
  let state = mem + 1152 in
  let rctx = mem + 1280 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let rn = cw_load_cold(wal, 136, ioctx) in
  let vcnt = rn == 136 ? cw_verify_cpk1(wal, 136, rctx, fctx) : 0 in
  let verr = k_get_u32_le(rctx, 24) in
  let init_root = k_get_u32_le(rctx, 28) in
  (rn != 136 || vcnt != 2 || verr != 0) ? 1 :
  let _s0 = k_put_u32_le(state, 0, init_root) in
  let _s1 = k_put_u32_le(state, 4, 1) in
  let _s2 = k_put_u32_le(state, 8, 1) in
  let _s3 = k_put_u32_le(state, 12, 136) in
  let _s4 = k_put_u32_le(state, 16, 0) in
  let _s5 = k_put_u32_le(state, 20, 0) in
  let _h0 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h1 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h3 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h4 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _h5 = cw_handle_repl_b(srv, state, wal, hdr, pay, resp, rctx, fctx, ioctx) in
  let _cs = sys_close(srv) in
  let wlen = k_get_u32_le(state, 12) in
  let ok_d = k_get_u32_le(state, 16) in
  let rej_d = k_get_u32_le(state, 20) in
  let root = k_get_u32_le(state, 0) in
  let saved = (ok_d == 2 && rej_d == 3 && wlen == 232) ? cw_save_cold(wal, wlen, ioctx) : 0 in
  let _p0 = print_out != 0 ? (saved == 1 ? sys_write(1, "GS_CPK1_WIRE_REPL_B=OK tree_head=", 33) : sys_write(1, "GS_CPK1_WIRE_REPL_B=FAIL tree_head=", 35)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(root, hex, rctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " rej=3\n", 7) : 0 in
  saved == 1 ? 0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _cs + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, write, read, close)
fn cw_client_a_addr(addr:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let r4 = cw_build_cpk1_payload(pay, fctx) in
  let _h0 = k_put_u32_le(hdr, 0, 1) in
  let _h1 = k_put_u32_le(hdr, 4, 136) in
  let _h2 = k_put_u32_le(hdr, 8, 0) in
  let _h3 = k_put_u32_le(hdr, 12, 0) in
  let s_ok = cw_cli_rpc(addr, hdr, pay, 136, resp, ioctx) in
  let fol_r4 = k_get_u32_le(resp, 4) in
  let _t1 = k_put_u32_le(hdr, 4, 60) in
  let s_trunc = cw_cli_rpc(addr, hdr, pay, 60, resp, ioctx) in
  let orig_b = kb(pay, 10) in
  let _fb = ksb(pay, 10, orig_b ^ 1) in
  let _c1 = k_put_u32_le(hdr, 4, 136) in
  let s_crc = cw_cli_rpc(addr, hdr, pay, 136, resp, ioctx) in
  let _rb = ksb(pay, 10, orig_b) in
  let ok = (s_ok == 0 && fol_r4 == r4 && s_trunc == 422 && s_crc == 422) in
  let _p0 = print_out != 0 ? (ok ? sys_write(1, "GS_CPK1_WIRE_CLI_A=OK tree_head=", 32) : sys_write(1, "GS_CPK1_WIRE_CLI_A=FAIL tree_head=", 34)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(r4, hex, fctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " trunc=422 crc=422\n", 19) : 0 in
  ok ? 0 + ((_h0 + _h1 + _h2 + _h3 + _t1 + _fb + _c1 + _rb + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, write, read, close)
fn cw_client_b_addr(addr:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let r4 = cw_build_cpk1_payload(pay, fctx) in
  let _pr0 = k_put_u32_le(hdr, 0, 2) in
  let _pr1 = k_put_u32_le(hdr, 4, 0) in
  let _pr2 = k_put_u32_le(hdr, 8, 2) in
  let _pr3 = k_put_u32_le(hdr, 12, 2) in
  let s_prom = cw_cli_rpc(addr, hdr, pay, 0, resp, ioctx) in
  let _d0 = k_put_u32_le(hdr, 0, 3) in
  let _d1 = k_put_u32_le(hdr, 4, 48) in
  let r5 = cw_wal_append(pay, 0, 5, r4, 105, 1, 2, 2, 15, fctx) in
  let s_d5 = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let r6 = cw_wal_append(pay, 0, 6, r5, 106, 1, 2, 2, 16, fctx) in
  let s_d6 = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let fol_r6 = k_get_u32_le(resp, 4) in
  let _rv = cw_wal_append(pay, 0, 7, r6, 107, 1, 1, 2, 17, fctx) in
  let s_rev = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let _st = cw_wal_append(pay, 0, 7, r6, 108, 1, 2, 1, 18, fctx) in
  let s_stale = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let _mc = cw_wal_append(pay, 0, 7, r6, 109, 1, 2, 2, 19, fctx) in
  let _bm = k_put_u32_le(pay, 28, k_get_u32_le(pay, 28) ^ 255) in
  let _bc = k_put_u32_le(pay, 40, cw_fnv_buf(pay, 0, 40, fctx)) in
  let s_mac = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let ok = (s_prom == 0 && s_d5 == 0 && s_d6 == 0 && fol_r6 == r6 && s_rev == 401 && s_stale == 409 && s_mac == 401) in
  let _p0 = print_out != 0 ? (ok ? sys_write(1, "GS_CPK1_WIRE_CLI_B=OK tree_head=", 32) : sys_write(1, "GS_CPK1_WIRE_CLI_B=FAIL tree_head=", 34)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(r6, hex, fctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " rev=401 stale=409 mac=401\n", 27) : 0 in
  ok ? 0 + ((_pr0 + _pr1 + _pr2 + _pr3 + _d0 + _d1 + _rv + _st + _mc + _bm + _bc + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn cw_child_a(srv:int, mem:int) -> int =
  let r = cw_replica_a_srv(srv, mem, 0) in
  sys_exit(r);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn cw_child_b(srv:int, mem:int) -> int =
  let r = cw_replica_b_srv(srv, mem, 0) in
  sys_exit(r);

effect(mmap, fork, wait4, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn cw_selftest(mem:int) -> int =
  let addr = mem + 0 in
  let alen = mem + 32 in
  let srv_a = cw_srv_open(addr, alen, 127, 0, 0, 1, 0) in
  srv_a < 0 ? 1 :
  let pid_a = sys_fork() in
  pid_a == 0 ? cw_child_a(srv_a, mem) :
  let _ca = sys_close(srv_a) in
  let rc_ca = cw_client_a_addr(addr, mem, 0) in
  let _wa = sys_wait4(pid_a, mem + 1856, 0, 0) in
  let srv_b = cw_srv_open(addr, alen, 127, 0, 0, 1, 0) in
  srv_b < 0 ? 1 :
  let pid_b = sys_fork() in
  pid_b == 0 ? cw_child_b(srv_b, mem) :
  let _cb = sys_close(srv_b) in
  let rc_cb = cw_client_b_addr(addr, mem, 0) in
  let _wb = sys_wait4(pid_b, mem + 1856, 0, 0) in
  let _ul = sys_unlinkat(0 - 100, "/tmp/gs_cpk1_wire.wal", 0) in
  let ok = (rc_ca == 0 && rc_cb == 0) in
  let _p = ok ? sys_write(1, "GS_CPK1_WIRE=PASS repl=136B restart_delta=96B trunc=422 crc=422 rev=401 stale=409 mac=401 zero_libc=1\n", 102) : sys_write(1, "GS_CPK1_WIRE=FAIL\n", 18) in
  ok ? 0 + ((_ca + _wa + _cb + _wb + _ul + _p) & 0) : 1;

effect(mmap, fork, wait4, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  let _ai = arena_init(mem, 16384) in
  let addr = mem + 0 in
  let alen = mem + 32 in
  let cfg = mem + 1920 in
  let n = sys_read(0, cfg, 16) in
  let magic = n == 16 ? k_get_u32_le(cfg, 0) : 0 in
  let mode = magic == 1129335639 ? k_get_u32_le(cfg, 4) : 0 in
  let ip0 = kb(cfg, 8) in
  let ip1 = kb(cfg, 9) in
  let ip2 = kb(cfg, 10) in
  let ip3 = kb(cfg, 11) in
  let port = ((kb(cfg, 12) & 255) << 8) | (kb(cfg, 13) & 255) in
  let rc =
    mode == 1 ?
      let srv = cw_srv_open(addr, alen, ip0, ip1, ip2, ip3, port) in
      srv < 0 ? 1 : cw_replica_a_srv(srv, mem, 1) :
    mode == 2 ?
      let srv = cw_srv_open(addr, alen, ip0, ip1, ip2, ip3, port) in
      srv < 0 ? 1 : cw_replica_b_srv(srv, mem, 1) :
    mode == 3 ?
      let _ba = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
      cw_client_a_addr(addr, mem, 1) + (_ba & 0) :
    mode == 4 ?
      let _ba = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
      cw_client_b_addr(addr, mem, 1) + (_ba & 0) :
    cw_selftest(mem) in
  rc + ((_ai + argc_dummy) & 0);
