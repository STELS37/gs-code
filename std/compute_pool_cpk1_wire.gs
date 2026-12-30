// std/compute_pool_cpk1_wire.gs
// Cross-host zero-libc pure-GS CPK1 (checkpoint + WAL tail) wire replication:
//   - Reuses CPK1 (40 B) + GWLW (48 B) record format, FNV-1a CRC, Merkle chain, and epoch key rotation
//   - Mode 0 (empty stdin): full loopback self-test (Phase A -> cold WAL persist -> Phase B restart -> auto-catchup + negs)
//   - Mode 1 (Replica A): bind ip:port, serve CPK1+tail (136 B), reject trunc (60 B -> 422) & corrupt CRC (422), persist cold WAL
//   - Mode 2 (Replica B, cold restart): read cold WAL -> r4, serve promote (1->2), delta seq 5..6, reject rev (401)/stale (409)/mac (401)
//   - Mode 3 (Client A): connect to ip:port, send CPK1+tail + trunc/corrupt negs
//   - Mode 4 (Client B): connect to ip:port, send promote + delta seq 5..6 + rev/stale/mac negs
//   - 16-byte stdin config: [magic=0x43504B57:u32][mode:u32][ip0:u8,ip1:u8,ip2:u8,ip3:u8][port_be:u16][pad:u16]
import "std/arena.gs"
import "std/binary.gs"

/// [compute pool cpk1 wire] cw fnv step. Params: (h, b). Returns: int (negative/non-zero signals contract error).
fn cw_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

/// [compute pool cpk1 wire] cw fnv u32. Params: (h, v). Returns: int (negative/non-zero signals contract error).
fn cw_fnv_u32(h:int, v:int) -> int =
  let h0 = cw_fnv_step(h, v & 255) in
  let h1 = cw_fnv_step(h0, (v >> 8) & 255) in
  let h2 = cw_fnv_step(h1, (v >> 16) & 255) in
  cw_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
/// [compute pool cpk1 wire] cw fnv q step. Params: (h, i, ptr). Returns: int (8-byte unrolled exact FNV-1a 32-bit step).
fn cw_fnv_q_step(h:int, i:int, ptr:int) -> int =
  let w = buf_u64(ptr, i << 3) in
  let h0 = cw_fnv_u32(h, w) in
  cw_fnv_u32(h0, w >> 32);

effect(mmap)
/// [compute pool cpk1 wire] cw fnv b step. Params: (h, i, ptr). Returns: int (byte tail FNV-1a 32-bit step).
fn cw_fnv_b_step(h:int, i:int, ptr:int) -> int =
  cw_fnv_step(h, buf_byte(ptr, i) & 255);

effect(mmap)
/// [compute pool cpk1 wire] cw fnv buf. Params: (buf, off, len, ctx). Returns: int (exact 32-bit FNV-1a CRC, 8-byte unrolled).
fn cw_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  len <= 0 ? (2166136261 + (ctx & 0)) :
  let base = buf + off + (ctx & 0) in
  let nq = len >> 3 in
  let pos = nq << 3 in
  let rem = len - pos in
  let h1 = nq > 0 ? iterate(cw_fnv_q_step, nq, 2166136261, base) : 2166136261 in
  rem > 0 ? iterate(cw_fnv_b_step, rem, h1, base + pos) : h1;

/// [compute pool cpk1 wire] cw epoch key. Params: (epoch, gen). Returns: int (negative/non-zero signals contract error).
fn cw_epoch_key(epoch:int, gen:int) -> int =
  cw_fnv_u32(cw_fnv_u32(2166136261, epoch ^ 1640531527), gen ^ 2654435761);

/// [compute pool cpk1 wire] cw sign. Params: (epoch, gen, prev_r, task_h, wid, lid). Returns: int (negative/non-zero signals contract error).
fn cw_sign(epoch:int, gen:int, prev_r:int, task_h:int, wid:int, lid:int) -> int =
  let h0 = cw_fnv_u32(2166136261, cw_epoch_key(epoch, gen)) in
  let h1 = cw_fnv_u32(h0, prev_r) in
  let h2 = cw_fnv_u32(h1, task_h) in
  let h3 = cw_fnv_u32(h2, wid) in
  cw_fnv_u32(h3, lid);

/// [compute pool cpk1 wire] cw merkle next. Params: (prev_r, mac). Returns: int (negative/non-zero signals contract error).
fn cw_merkle_next(prev_r:int, mac:int) -> int =
  cw_fnv_u32(cw_fnv_u32(2166136261, prev_r), mac);

/// [compute pool cpk1 wire] cw wal append. Params: (wal, off_seq, pr_th, wid_ep, gen_lid, fctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn cw_wal_append(wal:int, off_seq:int, pr_th:int, wid_ep:int, gen_lid:int, fctx:int) -> int =
  let off = off_seq & 4294967295 in
  let seq = (off_seq >> 32) & 4294967295 in
  let prev_r = pr_th & 4294967295 in
  let task_h = (pr_th >> 32) & 4294967295 in
  let wid = wid_ep & 4294967295 in
  let epoch = (wid_ep >> 32) & 4294967295 in
  let gen = gen_lid & 4294967295 in
  let lid = (gen_lid >> 32) & 4294967295 in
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
/// [compute pool cpk1 wire] cw ckpt write. Params: (buf, last_seq, root, cur_ep, min_gen, fctx). Returns: int (negative/non-zero signals contract error).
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
/// [compute pool cpk1 wire] cw copy bytes. Params: (dst, src, len, ctx). Returns: int (copied byte count).
fn cw_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  len <= 0 ? 0 : (len + ((std_bin_copy_u64(dst, src, len) + (ctx & 0)) & 0));

effect(mmap)
/// [compute pool cpk1 wire] cw tail step. Params: (count, i, rctx). Returns: int (negative/non-zero signals contract error).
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
/// [compute pool cpk1 wire] cw verify cpk1. Params: (buf, sz, rctx, fctx). Returns: int (negative/non-zero signals contract error).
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

effect(mmap)
/// [compute pool cpk1 wire] cw init wal path. Params: (dst, tag). Returns: int (negative/non-zero signals contract error).
fn cw_init_wal_path(dst:int, tag:int) -> int =
  let _00 = ksb(dst, 0, 47) in
  let _01 = ksb(dst, 1, 116) in
  let _02 = ksb(dst, 2, 109) in
  let _03 = ksb(dst, 3, 112) in
  let _04 = ksb(dst, 4, 47) in
  let _05 = ksb(dst, 5, 103) in
  let _06 = ksb(dst, 6, 115) in
  let _07 = ksb(dst, 7, 95) in
  let _08 = ksb(dst, 8, 99) in
  let _09 = ksb(dst, 9, 112) in
  let _10 = ksb(dst, 10, 107) in
  let _11 = ksb(dst, 11, 49) in
  let _12 = ksb(dst, 12, 95) in
  tag == 0 ?
    let _13 = ksb(dst, 13, 119) in
    let _14 = ksb(dst, 14, 105) in
    let _15 = ksb(dst, 15, 114) in
    let _16 = ksb(dst, 16, 101) in
    let _17 = ksb(dst, 17, 46) in
    let _18 = ksb(dst, 18, 119) in
    let _19 = ksb(dst, 19, 97) in
    let _20 = ksb(dst, 20, 108) in
    let _21 = ksb(dst, 21, 0) in
    22 + ((_00+_01+_02+_03+_04+_05+_06+_07+_08+_09+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21) & 0) :
    let _13 = ksb(dst, 13, 113) in
    let _14 = ksb(dst, 14, 51) in
    let _15 = ksb(dst, 15, 95) in
    let _16 = ksb(dst, 16, 110) in
    let _17 = ksb(dst, 17, 48 + (tag & 15)) in
    let _18 = ksb(dst, 18, 46) in
    let _19 = ksb(dst, 19, 119) in
    let _20 = ksb(dst, 20, 97) in
    let _21 = ksb(dst, 21, 108) in
    let _22 = ksb(dst, 22, 0) in
    23 + ((_00+_01+_02+_03+_04+_05+_06+_07+_08+_09+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22) & 0);

effect(mmap, openat, write, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw save cold path. Params: (path, buf, sz, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_save_cold_path(path:int, buf:int, sz:int, ioctx:int) -> int =
  let _u = sys_unlinkat(0 - 100, path, 0) in
  let fd = sys_openat(0 - 100, path, 655937, 420) in
  let wn = fd >= 0 ? k_ctx_write_all(fd, buf, sz, ioctx) : 0 in
  let fs = fd >= 0 ? sys_fsync(fd) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  (fd >= 0 && wn == sz && fs == 0 && cl == 0) ? 1 + (_u & 0) : 0;

effect(mmap, openat, read, close)
/// [compute pool cpk1 wire] cw load cold path. Params: (path, buf, max_sz, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_load_cold_path(path:int, buf:int, max_sz:int, ioctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let rn = fd >= 0 ? k_ctx_read_exact(fd, buf, max_sz, ioctx) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  (fd >= 0 && cl == 0) ? rn : (0 - 1);

effect(mmap, openat, write, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw save cold. Params: (buf, sz, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_save_cold(buf:int, sz:int, ioctx:int) -> int =
  let path = ioctx + 512 in
  let _ip = cw_init_wal_path(path, 0) in
  cw_save_cold_path(path, buf, sz, ioctx) + (_ip & 0);

effect(mmap, openat, read, close)
/// [compute pool cpk1 wire] cw load cold. Params: (buf, max_sz, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_load_cold(buf:int, max_sz:int, ioctx:int) -> int =
  let path = ioctx + 512 in
  let _ip = cw_init_wal_path(path, 0) in
  cw_load_cold_path(path, buf, max_sz, ioctx) + (_ip & 0);

effect(mmap, write)
/// [compute pool cpk1 wire] cw put hex step. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
fn cw_put_hex_step(acc:int, i:int, ctx:int) -> int =
  let v = k_get_u32_le(ctx, 0) in
  let out = k_get_u64_le(ctx, 8) in
  let sh = (7 - i) * 4 in
  let d = (v >> sh) & 15 in
  let ch = d < 10 ? (48 + d) : (87 + d) in
  let _w = ksb(out, i, ch) in
  (acc + 1) + (_w & 0);

effect(mmap, write)
/// [compute pool cpk1 wire] cw print hex32. Params: (v, out, ctx). Returns: int (negative/non-zero signals contract error).
fn cw_print_hex32(v:int, out:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, v) in
  let _1 = k_put_u64_le(ctx, 8, out) in
  let _2 = iterate(cw_put_hex_step, 8, 0, ctx) in
  sys_write(1, out, 8) + ((_0 + _1 + _2) & 0);

effect(mmap, net_tcp)
/// [compute pool cpk1 wire] cw build addr. Params: (addr, ip0, ip1, ip2, ip3, port). Returns: int (negative/non-zero signals contract error).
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

/// [compute pool cpk1 wire] cw srv open. Params: (addr, alen, ip_packed, port). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, close)
fn cw_srv_open(addr:int, alen:int, ip_packed:int, port:int) -> int =
  let ip0 = ip_packed & 255 in
  let ip1 = (ip_packed >> 8) & 255 in
  let ip2 = (ip_packed >> 16) & 255 in
  let ip3 = (ip_packed >> 24) & 255 in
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
/// [compute pool cpk1 wire] cw cli rpc. Params: (addr, hdr, pay, pay_len, resp, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_cli_rpc(addr:int, hdr:int, pay:int, pay_len:int, resp:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? (0 - 1) :
  let rc = sys_connect(cli, addr, 16) in
  let wh = rc == 0 ? k_ctx_write_all(cli, hdr, 16, ioctx) : (0 - 1) in
  let wp = (wh == 16 && pay_len > 0) ? k_ctx_write_all(cli, pay, pay_len, ioctx) : (wh == 16 ? 0 : (0 - 1)) in
  let rr = wp == pay_len ? k_ctx_read_exact(cli, resp, 16, ioctx) : (0 - 1) in
  let _c = sys_close(cli) in
  rr == 16 ? k_get_u32_le(resp, 0) + (_c & 0) : (0 - 1) + (_c & 0);

effect(mmap)
/// [compute pool cpk1 wire] cw build cpk1 payload. Params: (pay, fctx). Returns: int (negative/non-zero signals contract error).
fn cw_build_cpk1_payload(pay:int, fctx:int) -> int =
  let r0 = 1001 in
  let r1 = cw_wal_append(pay, ((40 & 4294967295) | ((1 & 4294967295) << 32)), ((r0 & 4294967295) | ((101 & 4294967295) << 32)), ((0 & 4294967295) | ((1 & 4294967295) << 32)), ((1 & 4294967295) | ((11 & 4294967295) << 32)), fctx) in
  let r2 = cw_wal_append(pay, ((40 & 4294967295) | ((2 & 4294967295) << 32)), ((r1 & 4294967295) | ((102 & 4294967295) << 32)), ((1 & 4294967295) | ((1 & 4294967295) << 32)), ((1 & 4294967295) | ((12 & 4294967295) << 32)), fctx) in
  let _ck = cw_ckpt_write(pay, 2, r2, 1, 1, fctx) in
  let r3 = cw_wal_append(pay, ((40 & 4294967295) | ((3 & 4294967295) << 32)), ((r2 & 4294967295) | ((103 & 4294967295) << 32)), ((0 & 4294967295) | ((1 & 4294967295) << 32)), ((1 & 4294967295) | ((13 & 4294967295) << 32)), fctx) in
  let r4 = cw_wal_append(pay, ((88 & 4294967295) | ((4 & 4294967295) << 32)), ((r3 & 4294967295) | ((104 & 4294967295) << 32)), ((1 & 4294967295) | ((1 & 4294967295) << 32)), ((1 & 4294967295) | ((14 & 4294967295) << 32)), fctx) in
  r4 + (_ck & 0);

/// [compute pool cpk1 wire] cw handle repl a. Params: (srv, state, rctx, fctx, ioctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_handle_repl_a(srv:int, state:int, rctx:int, fctx:int, ioctx:int) -> int =
  let wal = k_get_u64_le(rctx, 64) in
  let hdr = k_get_u64_le(rctx, 72) in
  let pay = k_get_u64_le(rctx, 80) in
  let resp = k_get_u64_le(rctx, 88) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? 0 :
  let rh = k_ctx_read_exact(cfd, hdr, 16, ioctx) in
  let op = k_get_u32_le(hdr, 0) in
  let plen = k_get_u32_le(hdr, 4) in
  let rp = (rh == 16 && plen > 0 && plen <= 256) ? k_ctx_read_exact(cfd, pay, plen, ioctx) : 0 in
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
  let _wr = k_ctx_write_all(cfd, resp, 16, ioctx) in
  let _cl = sys_close(cfd) in
  1 + ((vcnt + _cp + _ss + _sl + _sv + _w0 + _w1 + _w2 + _w3 + _wr + _cl) & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw replica a srv. Params: (srv, mem, print_out). Returns: int (negative/non-zero signals contract error).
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
  let _rp0 = k_put_u64_le(rctx, 64, wal) in
  let _rp1 = k_put_u64_le(rctx, 72, hdr) in
  let _rp2 = k_put_u64_le(rctx, 80, pay) in
  let _rp3 = k_put_u64_le(rctx, 88, resp) in
  let _h0 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
  let _h1 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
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

/// [compute pool cpk1 wire] cw handle repl b. Params: (srv, state, rctx, fctx, ioctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
fn cw_handle_repl_b(srv:int, state:int, rctx:int, fctx:int, ioctx:int) -> int =
  let wal = k_get_u64_le(rctx, 64) in
  let hdr = k_get_u64_le(rctx, 72) in
  let pay = k_get_u64_le(rctx, 80) in
  let resp = k_get_u64_le(rctx, 88) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? 0 :
  let rh = k_ctx_read_exact(cfd, hdr, 16, ioctx) in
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
      let rp = k_ctx_read_exact(cfd, pay, 48, ioctx) in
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
  let _wr = k_ctx_write_all(cfd, resp, 16, ioctx) in
  let _cl = sys_close(cfd) in
  1 + ((_rj + _w0 + _w1 + _w2 + _w3 + _wr + _cl) & 0);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw replica b srv. Params: (srv, mem, print_out). Returns: int (negative/non-zero signals contract error).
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
  let _rp0 = k_put_u64_le(rctx, 64, wal) in
  let _rp1 = k_put_u64_le(rctx, 72, hdr) in
  let _rp2 = k_put_u64_le(rctx, 80, pay) in
  let _rp3 = k_put_u64_le(rctx, 88, resp) in
  let _h0 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h1 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h3 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h4 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h5 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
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
/// [compute pool cpk1 wire] cw client a addr. Params: (addr, mem, print_out). Returns: int (negative/non-zero signals contract error).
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
/// [compute pool cpk1 wire] cw client b addr. Params: (addr, mem, print_out). Returns: int (negative/non-zero signals contract error).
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
  let r5 = cw_wal_append(pay, ((0 & 4294967295) | ((5 & 4294967295) << 32)), ((r4 & 4294967295) | ((105 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((15 & 4294967295) << 32)), fctx) in
  let s_d5 = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let r6 = cw_wal_append(pay, ((0 & 4294967295) | ((6 & 4294967295) << 32)), ((r5 & 4294967295) | ((106 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((16 & 4294967295) << 32)), fctx) in
  let s_d6 = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let fol_r6 = k_get_u32_le(resp, 4) in
  let _rv = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((107 & 4294967295) << 32)), ((1 & 4294967295) | ((1 & 4294967295) << 32)), ((2 & 4294967295) | ((17 & 4294967295) << 32)), fctx) in
  let s_rev = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let _st = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((108 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((1 & 4294967295) | ((18 & 4294967295) << 32)), fctx) in
  let s_stale = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let _mc = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((109 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((19 & 4294967295) << 32)), fctx) in
  let _bm = k_put_u32_le(pay, 28, k_get_u32_le(pay, 28) ^ 255) in
  let _bc = k_put_u32_le(pay, 40, cw_fnv_buf(pay, 0, 40, fctx)) in
  let s_mac = cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) in
  let ok = (s_prom == 0 && s_d5 == 0 && s_d6 == 0 && fol_r6 == r6 && s_rev == 401 && s_stale == 409 && s_mac == 401) in
  let _p0 = print_out != 0 ? (ok ? sys_write(1, "GS_CPK1_WIRE_CLI_B=OK tree_head=", 32) : sys_write(1, "GS_CPK1_WIRE_CLI_B=FAIL tree_head=", 34)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(r6, hex, fctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " rev=401 stale=409 mac=401\n", 27) : 0 in
  ok ? 0 + ((_pr0 + _pr1 + _pr2 + _pr3 + _d0 + _d1 + _rv + _st + _mc + _bm + _bc + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw child a. Params: (srv, mem). Returns: int (negative/non-zero signals contract error).
fn cw_child_a(srv:int, mem:int) -> int =
  let r = cw_replica_a_srv(srv, mem, 0) in
  sys_exit(r);

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw child b. Params: (srv, mem). Returns: int (negative/non-zero signals contract error).
fn cw_child_b(srv:int, mem:int) -> int =
  let r = cw_replica_b_srv(srv, mem, 0) in
  sys_exit(r);

effect(mmap, fork, wait4, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw selftest. Params: (mem). Returns: int (negative/non-zero signals contract error).
fn cw_selftest(mem:int) -> int =
  let addr = mem + 0 in
  let alen = mem + 32 in
  let srv_a = cw_srv_open(addr, alen, ((127 & 255) | ((0 & 255) << 8) | ((0 & 255) << 16) | ((1 & 255) << 24)), 0) in
  srv_a < 0 ? 1 :
  let pid_a = sys_fork() in
  pid_a == 0 ? cw_child_a(srv_a, mem) :
  let _ca = sys_close(srv_a) in
  let rc_ca = cw_client_a_addr(addr, mem, 0) in
  let _wa = sys_wait4(pid_a, mem + 1856, 0, 0) in
  let srv_b = cw_srv_open(addr, alen, ((127 & 255) | ((0 & 255) << 8) | ((0 & 255) << 16) | ((1 & 255) << 24)), 0) in
  srv_b < 0 ? 1 :
  let pid_b = sys_fork() in
  pid_b == 0 ? cw_child_b(srv_b, mem) :
  let _cb = sys_close(srv_b) in
  let rc_cb = cw_client_b_addr(addr, mem, 0) in
  let _wb = sys_wait4(pid_b, mem + 1856, 0, 0) in
  let _ip0 = cw_init_wal_path(mem + 2048, 0) in
  let _ul = sys_unlinkat(0 - 100, mem + 2048, 0) + (_ip0 & 0) in
  let ok = (rc_ca == 0 && rc_cb == 0) in
  let _p = ok ? sys_write(1, "GS_CPK1_WIRE=PASS repl=136B restart_delta=96B trunc=422 crc=422 rev=401 stale=409 mac=401 zero_libc=1\n", 102) : sys_write(1, "GS_CPK1_WIRE=FAIL\n", 18) in
  ok ? 0 + ((_ca + _wa + _cb + _wb + _ul + _p) & 0) : 1;


effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw q3 f2 srv. Params: (srv, mem, print_out). Returns: int (negative/non-zero signals contract error).
fn cw_q3_f2_srv(srv:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let wal = mem + 640 in
  let state = mem + 1152 in
  let rctx = mem + 1280 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let path = mem + 2048 in
  let _ip = cw_init_wal_path(path, 2) in
  let _s0 = k_put_u32_le(state, 0, 0) in
  let _s1 = k_put_u32_le(state, 4, 1) in
  let _s2 = k_put_u32_le(state, 8, 1) in
  let _s3 = k_put_u32_le(state, 12, 0) in
  let _s4 = k_put_u32_le(state, 16, 0) in
  let _s5 = k_put_u32_le(state, 20, 0) in
  let _rp0 = k_put_u64_le(rctx, 64, wal) in
  let _rp1 = k_put_u64_le(rctx, 72, hdr) in
  let _rp2 = k_put_u64_le(rctx, 80, pay) in
  let _rp3 = k_put_u64_le(rctx, 88, resp) in
  // 1) CPK1 136B (r4)
  let _h0 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
  // 2) promote(2,2) + d5 + d6 (232B, r6)
  let _h1 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h3 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  // 3) After N1 SIGKILL: promote(3,3) + rev1(401) + rev2(401) + stale(409) + mac(401) + d7 + d8 (328B, r8)
  let _h4 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h5 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h6 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h7 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h8 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h9 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _ha = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _cs = sys_close(srv) in
  let wlen = k_get_u32_le(state, 12) in
  let ok_cnt = k_get_u32_le(state, 16) in
  let rej_cnt = k_get_u32_le(state, 20) in
  let root = k_get_u32_le(state, 0) in
  let saved = (ok_cnt == 5 && rej_cnt == 4 && wlen == 328) ? cw_save_cold_path(path, wal, wlen, ioctx) : 0 in
  let _p0 = print_out != 0 ? (saved == 1 ? sys_write(1, "GS_CPK1_Q3_F2=OK tree_head=", 27) : sys_write(1, "GS_CPK1_Q3_F2=FAIL tree_head=", 29)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(root, hex, rctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " wal=328B rej=4\n", 16) : 0 in
  saved == 1 ? 0 + ((_ip + _s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7 + _h8 + _h9 + _ha + _cs + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat)
/// [compute pool cpk1 wire] cw q3 f3 srv. Params: (srv, mem, print_out). Returns: int (negative/non-zero signals contract error).
fn cw_q3_f3_srv(srv:int, mem:int, print_out:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let wal = mem + 640 in
  let state = mem + 1152 in
  let rctx = mem + 1280 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let path = mem + 2048 in
  let _ip = cw_init_wal_path(path, 3) in
  let _s0 = k_put_u32_le(state, 0, 0) in
  let _s1 = k_put_u32_le(state, 4, 1) in
  let _s2 = k_put_u32_le(state, 8, 1) in
  let _s3 = k_put_u32_le(state, 12, 0) in
  let _s4 = k_put_u32_le(state, 16, 0) in
  let _s5 = k_put_u32_le(state, 20, 0) in
  let _rp0 = k_put_u64_le(rctx, 64, wal) in
  let _rp1 = k_put_u64_le(rctx, 72, hdr) in
  let _rp2 = k_put_u64_le(rctx, 80, pay) in
  let _rp3 = k_put_u64_le(rctx, 88, resp) in
  // 1) CPK1 136B (r4), persist cold snapshot
  let _h0 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
  let _sv0 = cw_save_cold_path(path, wal, 136, ioctx) in
  // 2) Auto-catchup delta: promote(2,2)+d5+d6, promote(3,3)+d7+d8 (total 328B, r8)
  let _h1 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h3 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h4 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h5 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h6 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _cs = sys_close(srv) in
  let wlen = k_get_u32_le(state, 12) in
  let ok_cnt = k_get_u32_le(state, 16) in
  let rej_cnt = k_get_u32_le(state, 20) in
  let root = k_get_u32_le(state, 0) in
  let saved = (_sv0 == 1 && ok_cnt == 5 && rej_cnt == 0 && wlen == 328) ? cw_save_cold_path(path, wal, wlen, ioctx) : 0 in
  let _p0 = print_out != 0 ? (saved == 1 ? sys_write(1, "GS_CPK1_Q3_F3=OK tree_head=", 27) : sys_write(1, "GS_CPK1_Q3_F3=FAIL tree_head=", 29)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(root, hex, rctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " wal=328B catchup=192B\n", 23) : 0 in
  saved == 1 ? 0 + ((_ip + _s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _h0 + _sv0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _cs + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw q3 leader n1. Params: (srv, mem). Returns: int (negative/non-zero signals contract error).
fn cw_q3_leader_n1(srv:int, mem:int) -> int =
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let wal = mem + 640 in
  let state = mem + 1152 in
  let rctx = mem + 1280 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let _s0 = k_put_u32_le(state, 0, 0) in
  let _s1 = k_put_u32_le(state, 4, 1) in
  let _s2 = k_put_u32_le(state, 8, 1) in
  let _s3 = k_put_u32_le(state, 12, 0) in
  let _s4 = k_put_u32_le(state, 16, 0) in
  let _s5 = k_put_u32_le(state, 20, 0) in
  let _rp0 = k_put_u64_le(rctx, 64, wal) in
  let _rp1 = k_put_u64_le(rctx, 72, hdr) in
  let _rp2 = k_put_u64_le(rctx, 80, pay) in
  let _rp3 = k_put_u64_le(rctx, 88, resp) in
  let _h0 = cw_handle_repl_a(srv, state, rctx, fctx, ioctx) in
  let _h1 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h2 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  let _h3 = cw_handle_repl_b(srv, state, rctx, fctx, ioctx) in
  // Block on accept until coordinator sends real SIGKILL (9)
  let _h_blk = sys_accept(srv, 0, 0) in
  sys_exit(0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _rp0 + _rp1 + _rp2 + _rp3 + _h0 + _h1 + _h2 + _h3 + _h_blk) & 0));

/// [compute pool cpk1 wire] cw rpc promote. Params: (addr, ep_gen, hdr, pay, resp, ioctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, write, read, close)
fn cw_rpc_promote(addr:int, ep_gen:int, hdr:int, pay:int, resp:int, ioctx:int) -> int =
  let ep = ep_gen & 4294967295 in
  let min_gen = (ep_gen >> 32) & 4294967295 in
  let _0 = k_put_u32_le(hdr, 0, 2) in
  let _1 = k_put_u32_le(hdr, 4, 0) in
  let _2 = k_put_u32_le(hdr, 8, ep) in
  let _3 = k_put_u32_le(hdr, 12, min_gen) in
  cw_cli_rpc(addr, hdr, pay, 0, resp, ioctx) + ((_0 + _1 + _2 + _3) & 0);

effect(mmap, net_tcp, write, read, close)
/// [compute pool cpk1 wire] cw rpc append. Params: (addr, hdr, pay, resp, ioctx). Returns: int (negative/non-zero signals contract error).
fn cw_rpc_append(addr:int, hdr:int, pay:int, resp:int, ioctx:int) -> int =
  let _0 = k_put_u32_le(hdr, 0, 3) in
  let _1 = k_put_u32_le(hdr, 4, 48) in
  cw_cli_rpc(addr, hdr, pay, 48, resp, ioctx) + ((_0 + _1) & 0);

effect(mmap, fork, wait4, kill, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw q3 coord. Params: (addr_f2, addr_f3, mem, print_out). Returns: int (negative/non-zero signals contract error).
fn cw_q3_coord(addr_f2:int, addr_f3:int, mem:int, print_out:int) -> int =
  let addr_n1 = mem + 2176 in
  let alen = mem + 32 in
  let hdr = mem + 64 in
  let pay = mem + 128 in
  let resp = mem + 512 in
  let fctx = mem + 1408 in
  let ioctx = mem + 1536 in
  let hex = mem + 1664 in
  let srv_n1 = cw_srv_open(addr_n1, alen, ((127 & 255) | ((0 & 255) << 8) | ((0 & 255) << 16) | ((1 & 255) << 24)), 0) in
  srv_n1 < 0 ? 1 :
  let pid_n1 = sys_fork() in
  pid_n1 == 0 ? cw_q3_leader_n1(srv_n1, mem) :
  let _cn1 = sys_close(srv_n1) in
  // 1) Epoch 1: CPK1 136B (r4) -> N1, F2, F3 (quorum 3/3)
  let r4 = cw_build_cpk1_payload(pay, fctx) in
  let _h0 = k_put_u32_le(hdr, 0, 1) in
  let _h1 = k_put_u32_le(hdr, 4, 136) in
  let _h2 = k_put_u32_le(hdr, 8, 0) in
  let _h3 = k_put_u32_le(hdr, 12, 0) in
  let s1_n1 = cw_cli_rpc(addr_n1, hdr, pay, 136, resp, ioctx) in
  let s1_f2 = cw_cli_rpc(addr_f2, hdr, pay, 136, resp, ioctx) in
  let r4_f2 = k_get_u32_le(resp, 4) in
  let s1_f3 = cw_cli_rpc(addr_f3, hdr, pay, 136, resp, ioctx) in
  let r4_f3 = k_get_u32_le(resp, 4) in
  // 2) Epoch 2 (min_gen=2): seq 5..6 -> N1 & F2 (quorum 2/3, F3 lags at 136B)
  let sp2_n1 = cw_rpc_promote(addr_n1, ((2 & 4294967295) | ((2 & 4294967295) << 32)), hdr, pay, resp, ioctx) in
  let sp2_f2 = cw_rpc_promote(addr_f2, ((2 & 4294967295) | ((2 & 4294967295) << 32)), hdr, pay, resp, ioctx) in
  let r5 = cw_wal_append(pay, ((0 & 4294967295) | ((5 & 4294967295) << 32)), ((r4 & 4294967295) | ((105 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((15 & 4294967295) << 32)), fctx) in
  let sd5_n1 = cw_rpc_append(addr_n1, hdr, pay, resp, ioctx) in
  let sd5_f2 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let r6 = cw_wal_append(pay, ((0 & 4294967295) | ((6 & 4294967295) << 32)), ((r5 & 4294967295) | ((106 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((16 & 4294967295) << 32)), fctx) in
  let sd6_n1 = cw_rpc_append(addr_n1, hdr, pay, resp, ioctx) in
  let sd6_f2 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let r6_f2 = k_get_u32_le(resp, 4) in
  // 3) Real SIGKILL of leader N1
  let krc = sys_kill(pid_n1, 9) in
  let wrc = sys_wait4(pid_n1, mem + 1856, 0, 0) in
  let wstat = k_get_u32_le(mem + 1856, 0) in
  let killed = (krc == 0 && wrc == pid_n1 && (wstat & 127) == 9) ? 1 : 0 in
  // 4) Promote F2 -> epoch 3, min_gen 3 + fail-closed rejects + seq 7..8
  let sp3_f2 = cw_rpc_promote(addr_f2, ((3 & 4294967295) | ((3 & 4294967295) << 32)), hdr, pay, resp, ioctx) in
  let _rv1 = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((107 & 4294967295) << 32)), ((1 & 4294967295) | ((1 & 4294967295) << 32)), ((3 & 4294967295) | ((17 & 4294967295) << 32)), fctx) in
  let s_rev1 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let _rv2 = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((108 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((3 & 4294967295) | ((18 & 4294967295) << 32)), fctx) in
  let s_rev2 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let _st = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((109 & 4294967295) << 32)), ((1 & 4294967295) | ((3 & 4294967295) << 32)), ((2 & 4294967295) | ((19 & 4294967295) << 32)), fctx) in
  let s_stale = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let _mc = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((110 & 4294967295) << 32)), ((1 & 4294967295) | ((3 & 4294967295) << 32)), ((3 & 4294967295) | ((20 & 4294967295) << 32)), fctx) in
  let _bm = k_put_u32_le(pay, 28, k_get_u32_le(pay, 28) ^ 255) in
  let _bc = k_put_u32_le(pay, 40, cw_fnv_buf(pay, 0, 40, fctx)) in
  let s_mac = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let r7 = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((111 & 4294967295) << 32)), ((2 & 4294967295) | ((3 & 4294967295) << 32)), ((3 & 4294967295) | ((21 & 4294967295) << 32)), fctx) in
  let sd7_f2 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let r8 = cw_wal_append(pay, ((0 & 4294967295) | ((8 & 4294967295) << 32)), ((r7 & 4294967295) | ((112 & 4294967295) << 32)), ((2 & 4294967295) | ((3 & 4294967295) << 32)), ((3 & 4294967295) | ((22 & 4294967295) << 32)), fctx) in
  let sd8_f2 = cw_rpc_append(addr_f2, hdr, pay, resp, ioctx) in
  let r8_f2 = k_get_u32_le(resp, 4) in
  // 5) Auto-catchup lagging F3: promote(2,2)+d5+d6, promote(3,3)+d7+d8
  let cp2_f3 = cw_rpc_promote(addr_f3, ((2 & 4294967295) | ((2 & 4294967295) << 32)), hdr, pay, resp, ioctx) in
  let _c5 = cw_wal_append(pay, ((0 & 4294967295) | ((5 & 4294967295) << 32)), ((r4 & 4294967295) | ((105 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((15 & 4294967295) << 32)), fctx) in
  let cd5_f3 = cw_rpc_append(addr_f3, hdr, pay, resp, ioctx) in
  let _c6 = cw_wal_append(pay, ((0 & 4294967295) | ((6 & 4294967295) << 32)), ((r5 & 4294967295) | ((106 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((2 & 4294967295) | ((16 & 4294967295) << 32)), fctx) in
  let cd6_f3 = cw_rpc_append(addr_f3, hdr, pay, resp, ioctx) in
  let cp3_f3 = cw_rpc_promote(addr_f3, ((3 & 4294967295) | ((3 & 4294967295) << 32)), hdr, pay, resp, ioctx) in
  let _c7 = cw_wal_append(pay, ((0 & 4294967295) | ((7 & 4294967295) << 32)), ((r6 & 4294967295) | ((111 & 4294967295) << 32)), ((2 & 4294967295) | ((3 & 4294967295) << 32)), ((3 & 4294967295) | ((21 & 4294967295) << 32)), fctx) in
  let cd7_f3 = cw_rpc_append(addr_f3, hdr, pay, resp, ioctx) in
  let _c8 = cw_wal_append(pay, ((0 & 4294967295) | ((8 & 4294967295) << 32)), ((r7 & 4294967295) | ((112 & 4294967295) << 32)), ((2 & 4294967295) | ((3 & 4294967295) << 32)), ((3 & 4294967295) | ((22 & 4294967295) << 32)), fctx) in
  let cd8_f3 = cw_rpc_append(addr_f3, hdr, pay, resp, ioctx) in
  let r8_f3 = k_get_u32_le(resp, 4) in
  let ok = (s1_n1 == 0 && s1_f2 == 0 && s1_f3 == 0 && r4_f2 == r4 && r4_f3 == r4 &&
            sp2_n1 == 0 && sp2_f2 == 0 && sd5_n1 == 0 && sd5_f2 == 0 && sd6_n1 == 0 && sd6_f2 == 0 && r6_f2 == r6 &&
            killed == 1 && sp3_f2 == 0 &&
            s_rev1 == 401 && s_rev2 == 401 && s_stale == 409 && s_mac == 401 &&
            sd7_f2 == 0 && sd8_f2 == 0 && r8_f2 == r8 &&
            cp2_f3 == 0 && cd5_f3 == 0 && cd6_f3 == 0 && cp3_f3 == 0 && cd7_f3 == 0 && cd8_f3 == 0 && r8_f3 == r8) in
  let _p0 = print_out != 0 ? (ok ? sys_write(1, "GS_CPK1_Q3_COORD=OK tree_head=", 30) : sys_write(1, "GS_CPK1_Q3_COORD=FAIL tree_head=", 32)) : 0 in
  let _p1 = print_out != 0 ? cw_print_hex32(r8, hex, fctx) : 0 in
  let _p2 = print_out != 0 ? sys_write(1, " q=3/3->2/3 killed=1 rot=1->2->3 rev1=401 rev2=401 stale=409 mac=401 catchup=192B\n", 82) : 0 in
  ok ? 0 + ((_cn1 + _h0 + _h1 + _h2 + _h3 + _rv1 + _rv2 + _st + _mc + _bm + _bc + _c5 + _c6 + _c7 + _c8 + _p0 + _p1 + _p2) & 0) : 1;

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw q3 child f2. Params: (srv, mem). Returns: int (negative/non-zero signals contract error).
fn cw_q3_child_f2(srv:int, mem:int) -> int =
  sys_exit(cw_q3_f2_srv(srv, mem, 0));

effect(mmap, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw q3 child f3. Params: (srv, mem). Returns: int (negative/non-zero signals contract error).
fn cw_q3_child_f3(srv:int, mem:int) -> int =
  sys_exit(cw_q3_f3_srv(srv, mem, 0));

effect(mmap, fork, wait4, kill, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] cw q3 selftest. Params: (mem). Returns: int (negative/non-zero signals contract error).
fn cw_q3_selftest(mem:int) -> int =
  let addr_f2 = mem + 2112 in
  let addr_f3 = mem + 2144 in
  let alen = mem + 32 in
  let srv_f2 = cw_srv_open(addr_f2, alen, ((127 & 255) | ((0 & 255) << 8) | ((0 & 255) << 16) | ((1 & 255) << 24)), 0) in
  srv_f2 < 0 ? 1 :
  let pid_f2 = sys_fork() in
  pid_f2 == 0 ? cw_q3_child_f2(srv_f2, mem) :
  let _cf2 = sys_close(srv_f2) in
  let srv_f3 = cw_srv_open(addr_f3, alen, ((127 & 255) | ((0 & 255) << 8) | ((0 & 255) << 16) | ((1 & 255) << 24)), 0) in
  srv_f3 < 0 ? 1 :
  let pid_f3 = sys_fork() in
  pid_f3 == 0 ? cw_q3_child_f3(srv_f3, mem) :
  let _cf3 = sys_close(srv_f3) in
  let rc_q = cw_q3_coord(addr_f2, addr_f3, mem, 0) in
  let _wf2 = sys_wait4(pid_f2, mem + 1856, 0, 0) in
  let _wf3 = sys_wait4(pid_f3, mem + 1856, 0, 0) in
  let _ip2 = cw_init_wal_path(mem + 2048, 2) in
  let _u2 = sys_unlinkat(0 - 100, mem + 2048, 0) in
  let _ip3 = cw_init_wal_path(mem + 2048, 3) in
  let _u3 = sys_unlinkat(0 - 100, mem + 2048, 0) in
  rc_q == 0 ? 0 + ((_cf2 + _cf3 + _wf2 + _wf3 + _ip2 + _u2 + _ip3 + _u3) & 0) : 1;

effect(mmap, fork, wait4, kill, net_tcp, openat, write, read, fsync, close, unlinkat, exit_group)
/// [compute pool cpk1 wire] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  let _ai = arena_init(mem, 16384) in
  let addr = mem + 0 in
  let addr2 = mem + 2144 in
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
  let port2 = ((kb(cfg, 14) & 255) << 8) | (kb(cfg, 15) & 255) in
  let rc =
    mode == 1 ?
      let srv = cw_srv_open(addr, alen, ((ip0 & 255) | ((ip1 & 255) << 8) | ((ip2 & 255) << 16) | ((ip3 & 255) << 24)), port) in
      srv < 0 ? 1 : cw_replica_a_srv(srv, mem, 1) :
    mode == 2 ?
      let srv = cw_srv_open(addr, alen, ((ip0 & 255) | ((ip1 & 255) << 8) | ((ip2 & 255) << 16) | ((ip3 & 255) << 24)), port) in
      srv < 0 ? 1 : cw_replica_b_srv(srv, mem, 1) :
    mode == 3 ?
      let _ba = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
      cw_client_a_addr(addr, mem, 1) + (_ba & 0) :
    mode == 4 ?
      let _ba = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
      cw_client_b_addr(addr, mem, 1) + (_ba & 0) :
    mode == 5 ?
      let srv = cw_srv_open(addr, alen, ((ip0 & 255) | ((ip1 & 255) << 8) | ((ip2 & 255) << 16) | ((ip3 & 255) << 24)), port) in
      srv < 0 ? 1 : cw_q3_f2_srv(srv, mem, 1) :
    mode == 6 ?
      let srv = cw_srv_open(addr, alen, ((ip0 & 255) | ((ip1 & 255) << 8) | ((ip2 & 255) << 16) | ((ip3 & 255) << 24)), port) in
      srv < 0 ? 1 : cw_q3_f3_srv(srv, mem, 1) :
    mode == 7 ?
      let _ba1 = cw_build_addr(addr, ip0, ip1, ip2, ip3, port) in
      let _ba2 = cw_build_addr(addr2, ip0, ip1, ip2, ip3, port2) in
      cw_q3_coord(addr, addr2, mem, 1) + ((_ba1 + _ba2) & 0) :
    let r0 = cw_selftest(mem) in
    let r1 = cw_q3_selftest(mem) in
    (r0 == 0 && r1 == 0) ? 0 : 1 in
  rc + ((_ai + argc_dummy) & 0);

/// FNV-1a 32-bit buffer step over `ctx` = {buf:u64@0, len:u32@8, off:u32@12}. Returns updated hash accumulator.
fn cw_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  cw_fnv_step(acc, kb(buf, off + i));

/// FNV-1a one-byte step over ctx={ptr:u64, off:u32} for iterate().
effect(mmap)
/// Loop step helper accumulating fnv ctx state.
fn cw_fnv_ctx_step(acc:int, i:int, ctx:int) -> int =
  let p = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 8) in
  ((acc ^ kb(p, off + i)) * 16777619) & 4294967295;

/// Computes 40-byte FNV-1a 32-bit hash over buf[off..off+len] using scratch context ctx.
fn cw_fnv_buf_40(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(cw_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

/// Populates WAL verification context vctx from expected state fields and decoded frame header outp.
fn cw_fill_vctx(vctx:int, mg_ep:int, cr_th:int, lid:int, outp:int) -> int =
  let min_gen = mg_ep & 4294967295 in
  let exp_p = (mg_ep >> 32) & 4294967295 in
  let cur_r = cr_th & 4294967295 in
  let task_h = (cr_th >> 32) & 4294967295 in
  let _0 = k_put_u32_le(vctx, 0, k_get_u32_le(outp, 8)) in
  let _1 = k_put_u32_le(vctx, 4, min_gen) in
  let _2 = k_put_u32_le(vctx, 8, exp_p) in
  let _3 = k_put_u32_le(vctx, 12, cur_r) in
  let _4 = k_put_u32_le(vctx, 16, task_h) in
  let _5 = k_put_u32_le(vctx, 20, k_get_u32_le(outp, 4)) in
  let _6 = k_put_u32_le(vctx, 32, lid) in
  let _7 = k_put_u32_le(vctx, 36, k_get_u32_le(outp, 12)) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// [cpk1 wire] Check whether a lease ID is already present in the idempotency table.
effect(mmap)
/// Loop step helper accumulating idem seen state.
fn cw_idem_seen_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let tbl = k_get_u64_le(ctx, 0) in
  let lid = k_get_u32_le(ctx, 8) in
  k_get_u32_le(tbl, i * 4) == lid ? 1 : 0;

/// [cpk1 wire] Record a lease ID in the idempotency table slot.
effect(mmap)
/// Compute idem mark from the given arguments.
fn cw_idem_mark(tbl:int, slot:int, lid:int) -> int =
  k_put_u32_le(tbl, slot * 4, lid);

/// [cpk1 wire] Append a 48-byte signed WAL frame with Merkle root and FNV-1a CRC.
effect(mmap)
/// Compute wal append out from the given arguments.
fn cw_wal_append_out(wal:int, off_seq:int, pr_th:int, dh_lid:int, outp:int, fctx:int) -> int =
  let off = off_seq & 4294967295 in
  let seq = (off_seq >> 32) & 4294967295 in
  let prev_r = pr_th & 4294967295 in
  let task_h = (pr_th >> 32) & 4294967295 in
  let delta_h = dh_lid & 4294967295 in
  let lid = (dh_lid >> 32) & 4294967295 in
  let wid = k_get_u32_le(outp, 4) in
  let gen = k_get_u32_le(outp, 8) in
  let mac = k_get_u32_le(outp, 12) in
  let nroot = cw_merkle_next(prev_r, mac) in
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
  let crc = cw_fnv_buf_40(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  off + 48 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

/// [cpk1 wire] Pack a 24-byte compute-pool RPC request header.
effect(mmap)
/// Compute pack req from the given arguments.
fn cw_pack_req(cbuf:int, cmd_th:int, dh_gen:int, lid_pr:int) -> int =
  let cmd = cmd_th & 4294967295 in
  let task_h = (cmd_th >> 32) & 4294967295 in
  let delta_h = dh_gen & 4294967295 in
  let gen = (dh_gen >> 32) & 4294967295 in
  let lid = lid_pr & 4294967295 in
  let prev_r = (lid_pr >> 32) & 4294967295 in
  let _0 = k_put_u32_le(cbuf, 0, cmd) in
  let _1 = k_put_u32_le(cbuf, 4, task_h) in
  let _2 = k_put_u32_le(cbuf, 8, delta_h) in
  let _3 = k_put_u32_le(cbuf, 12, gen) in
  let _4 = k_put_u32_le(cbuf, 16, lid) in
  let _5 = k_put_u32_le(cbuf, 20, prev_r) in
  (_0 + _1 + _2 + _3 + _4 + _5) & 0;

/// [compute pool cpk1 wire] Copy len bytes from src to dst via ctx (+0=dst, +8=src, +16=len).
effect(mmap)
/// Loop step helper accumulating copy state.
fn cw_copy_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 16) in
  i >= len ? acc :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let _w = ksb(dst, i, kb(src, i)) in
  (acc + 1) + (_w & 0);

/// [compute pool cpk1 wire] Compute FNV-1a u32 hash over [ptr+off, ptr+off+len) using ctx.
effect(mmap)
/// Compute digest state for fnv range.
fn cw_fnv_range(ptr:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, ptr) in
  let _1 = k_put_u32_le(ctx, 8, off) in
  let h = len > 0 ? iterate(cw_fnv_ctx_step, len, 2166136261, ctx) : 2166136261 in
  h + ((_0 + _1) & 0);

/// [compute pool cpk1 wire] Return non-zero if lid is present in 8-slot idempotency table.
effect(mmap)
/// Compute idem seen from the given arguments.
fn cw_idem_seen(tbl:int, lid:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, tbl) in
  let _1 = k_put_u32_le(ctx, 8, lid) in
  iterate(cw_idem_seen_step, 8, 0, ctx) + ((_0 + _1) & 0);

/// Append signed CPK1 WAL record with Merkle link and FNV-1a CRC at `wal + off`, returning new root.
fn cw_wal_append_cpk1(wal:int, off_seq:int, pr_th:int, wid_ep:int, gen_lid:int, fctx:int) -> int =
  let off = off_seq & 4294967295 in
  let seq = (off_seq >> 32) & 4294967295 in
  let prev_r = pr_th & 4294967295 in
  let task_h = (pr_th >> 32) & 4294967295 in
  let wid = wid_ep & 4294967295 in
  let epoch = (wid_ep >> 32) & 4294967295 in
  let gen = gen_lid & 4294967295 in
  let lid = (gen_lid >> 32) & 4294967295 in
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
  let crc = cw_fnv_buf_40(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  nroot + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);
