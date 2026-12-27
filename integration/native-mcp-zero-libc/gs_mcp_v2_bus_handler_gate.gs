// integration/native-mcp-zero-libc/gs_mcp_v2_bus_handler_gate.gs
// Pure-GS zero-libc unified bus handler binding gs mcp v2 pipelining dispatcher &
// multi-method codec directly to a stateful resident command handler over a single
// persistent abstract-namespace AF_UNIX SOCK_DGRAM bus (zero intermediate adapters,
// zero dynamic allocations).
// Framing: GMP2 16-byte LE header [magic=0x32504D47, u16 op(1..5), u16 pay_len(0..256),
//          u32 corr_id, u16 flags, u16 window(1..16)].
// Request payload: 8B [arg_u64]. Response payload: 16B [result_u64, handler_seq_u64].
// Checks: 1,024 pipelined RPCs across 2 independent sessions (64x8 each, monotonic seq
//         1..1024, p50/p95/p99/max us <5ms), peer-kill reconnect preserving live handler
//         state (seq=1025 & exact FD reuse), 7 fail-closed negative tests, zero FD leaks.

/// Loads an unsigned byte from a buffer at the given offset.
fn bh_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
fn bh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a 16-bit integer in little-endian order.
fn bh_put16(b:int, o:int, v:int) -> int =
  let _0 = bh_sb(b, o, v) in
  let _1 = bh_sb(b, o + 1, v >> 8) in
  (_0 + _1) & 0;

/// Reads a 16-bit integer in little-endian order.
fn bh_get16(b:int, o:int) -> int =
  bh_gb(b, o) | (bh_gb(b, o + 1) << 8);

/// Writes a 32-bit integer in little-endian order.
fn bh_put32(b:int, o:int, v:int) -> int =
  let _0 = bh_put16(b, o, v) in
  let _1 = bh_put16(b, o + 2, v >> 16) in
  (_0 + _1) & 0;

/// Reads a 32-bit integer in little-endian order.
fn bh_get32(b:int, o:int) -> int =
  bh_get16(b, o) | (bh_get16(b, o + 2) << 16);

/// Writes a 64-bit integer in little-endian order.
fn bh_put64(b:int, o:int, v:int) -> int =
  let _0 = bh_put32(b, o, v) in
  let _1 = bh_put32(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

/// Reads a 64-bit integer in little-endian order.
fn bh_get64(b:int, o:int) -> int =
  bh_get32(b, o) | (bh_get32(b, o + 4) << 32);

// Abstract AF_UNIX sockaddr_un: "\0gs_mcp_v2_b<tag>" (len=13) -> addrlen=15
/// Populates a loopback sockaddr_in structure for the bus handler gate.
fn bh_build_sa(sa:int, tag:int) -> int =
  let _f = bh_put16(sa, 0, 1) in
  let _z = bh_sb(sa, 2, 0) in
  let _0 = bh_sb(sa, 3, 103) in let _1 = bh_sb(sa, 4, 115) in let _2 = bh_sb(sa, 5, 95) in
  let _3 = bh_sb(sa, 6, 109) in let _4 = bh_sb(sa, 7, 99) in let _5 = bh_sb(sa, 8, 112) in
  let _6 = bh_sb(sa, 9, 95) in let _7 = bh_sb(sa, 10, 118) in let _8 = bh_sb(sa, 11, 50) in
  let _9 = bh_sb(sa, 12, 95) in let _a = bh_sb(sa, 13, 98) in let _b = bh_sb(sa, 14, tag) in
  15 + ((_f + _z + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

// Validate 16-byte GMP2 header: magic=0x32504D47(844123463), op 1..5, plen<=max_pay, win 1..16
/// Validates the framing header of an incoming MCP v2 bus frame.
fn bh_validate_hdr(b:int, n:int, max_pay:int) -> int =
  n < 16 ? (0 - 1) :
  (let magic = bh_get32(b, 0) in
   let op = bh_get16(b, 4) in
   let plen = bh_get16(b, 6) in
   let win = bh_get16(b, 14) in
   (magic != 844123463) ? (0 - 1) :
   ((op < 1 || op > 5) ? (0 - 1) :
   ((plen > max_pay) ? (0 - 1) :
   ((win < 1 || win > 16) ? (0 - 1) : plen))));

/// Serializes an MCP v2 bus frame header and payload.
fn bh_encode_frame(b:int, op:int, plen:int, cid:int, flags:int, win:int) -> int =
  let _m = bh_put32(b, 0, 844123463) in
  let _o = bh_put16(b, 4, op) in
  let _l = bh_put16(b, 6, plen) in
  let _c = bh_put32(b, 8, cid) in
  let _f = bh_put16(b, 12, flags) in
  let _w = bh_put16(b, 14, win) in
  16 + plen + ((_m + _o + _l + _c + _f + _w) & 0);

// Resident command handler tool logic for all 5 gs mcp v2 operations
/// Maps an MCP v2 bus opcode to its handler response.
fn bh_dispatch_op(op:int, arg:int) -> int =
  op == 1 ? (arg + 17) :
  (op == 2 ? (arg * 5 + 7) :
  (op == 3 ? (arg * 3 + 1) :
  (op == 4 ? (arg + 1009) : (arg * 7 + 13))));

/// Writes a complete buffer to a socket descriptor.
effect(write) fn bh_write_all(fd:int, b:int, total:int) -> int =
  let w = sys_write(fd, b, total) in
  w == total ? total : (0 - 1);

/// Reads a framed MCP v2 bus message from a socket descriptor.
effect(read) fn bh_read_frame(fd:int, b:int, max_pay:int) -> int =
  let n = sys_read(fd, b, 16 + max_pay) in
  let plen = bh_validate_hdr(b, n, max_pay) in
  plen < 0 ? (0 - 1) :
  (n == (16 + plen) ? n : (0 - 1));

// Verify 32-byte response frame: plen==16, matching (op, corr_id), flags==1 (fail-closed)
/// Verifies the integrity and expected status of a bus response frame.
fn bh_check_resp(b:int, n:int, exp_op:int, exp_cid:int) -> int =
  n != 32 ? (0 - 1) :
  ((bh_get16(b, 4) == exp_op && bh_get16(b, 6) == 16 && bh_get32(b, 8) == exp_cid && bh_get16(b, 12) == 1) ? 1 : (0 - 1));

/// Returns the current monotonic timestamp in microseconds.
effect(time) fn bh_now_us(ts:int) -> int =
  let _r = sys_clock_gettime(1, ts) in
  let sec = bh_get64(ts, 0) in
  let nsec = bh_get64(ts, 8) in
  sec * 1000000 + (nsec / 1000) + (_r & 0);

// Bubble sort for 128 batch latencies (zero recursion, data-dependency threaded)
/// Executes one inner bubble-sort pass over latency samples.
fn bh_bub_inner(j:int, acc:int, arr:int) -> int =
  let a = bh_get64(arr, j * 8) in
  let b = bh_get64(arr, (j + 1) * 8) in
  a > b ?
    (let _s0 = bh_put64(arr, j * 8, b) in
     let _s1 = bh_put64(arr, (j + 1) * 8 + (_s0 & 0), a) in
     acc + 1 + (_s1 & 0)) : acc;

/// Advances the outer bubble-sort pass over latency samples.
fn bh_sort_step(i:int, acc:int, arr:int) -> int =
  let _r = iterate(bh_bub_inner, 127, 0, arr) in
  acc + (_r & 0);

/// Sorts collected request latency samples in ascending order.
fn bh_sort_lats(arr:int, n:int) -> int =
  let _r = iterate(bh_sort_step, n, 0, arr) in
  arr + (_r & 0);

// Client send one GMP2 request (24B = 16B hdr + 8B arg)
/// Sends one MCP v2 bus request frame over the loopback socket.
effect(write) fn bh_send_one(cfd:int, tx:int, cid:int) -> int =
  let op = (cid % 5) + 1 in
  let _p = bh_put64(tx, 16, cid + 500) in
  let flen = bh_encode_frame(tx + (_p & 0), op, 8, cid, 0, 8) in
  let w = bh_write_all(cfd, tx, flen) in
  w == flen ? 1 : 0;

// Stateful resident command handler step: updates monotonic seq, per-op counter, and
// rolling 64-bit state digest in hstate; responds with 32B [hdr | result | seq].
/// Accepts and serves one MCP v2 bus request frame.
effect(read, write) fn bh_srv_one(sfd:int, rx:int, hstate:int) -> int =
  let n = bh_read_frame(sfd, rx, 256) in
  n != 24 ? 0 :
  (let op = bh_get16(rx, 4) in
   let cid = bh_get32(rx, 8) in
   let arg = bh_get64(rx, 16) in
   let res = bh_dispatch_op(op, arg) in
   let seq = bh_get64(hstate, 0) + 1 in
   let _ss = bh_put64(hstate, 0, seq) in
   let prev_op = bh_get64(hstate, op * 8) in
   let _so = bh_put64(hstate, op * 8, prev_op + 1) in
   let prev_dig = bh_get64(hstate, 48) in
   let _sd = bh_put64(hstate, 48, prev_dig * 31 + res + seq) in
   let _p0 = bh_put64(rx + ((_ss + _so + _sd) & 0), 16, res) in
   let _p1 = bh_put64(rx + (_p0 & 0), 24, seq) in
   let flen = bh_encode_frame(rx + (_p1 & 0), op, 16, cid, 1, 8) in
   let w = bh_write_all(sfd, rx, flen) in
   w == flen ? 1 : 0);

// Client recv & verify 32B response: matching (op, corr_id), exact result, exact handler seq
/// Receives and validates one MCP v2 bus response frame.
effect(read) fn bh_recv_one(cfd:int, tx:int, cid:int, exp_seq:int) -> int =
  let op = (cid % 5) + 1 in
  let exp_res = bh_dispatch_op(op, cid + 500) in
  let n = bh_read_frame(cfd, tx, 256) in
  let chk = bh_check_resp(tx, n, op, cid) in
  (chk == 1 && bh_get64(tx, 16) == exp_res && bh_get64(tx, 24) == exp_seq) ? 1 : 0;

// One batch of 8 pipelined in-flight RPCs on the active session (64 batches/session x 2 = 1,024 RPCs)
/// Runs one batch iteration of bus handler gate measurements.
effect(read, write, time) fn bh_batch_step(bi_raw:int, acc:int, ctx:int) -> int =
  let cfd = bh_get64(ctx, 0) in
  let sfd = bh_get64(ctx, 8) in
  let tx = bh_get64(ctx, 16) in
  let rx = bh_get64(ctx, 24) in
  let ts = bh_get64(ctx, 32) in
  let lats = bh_get64(ctx, 40) in
  let bi = bh_get64(ctx, 48) in
  let prev_ok = bh_get64(ctx, 56) in
  let hstate = bh_get64(ctx, 64) in
  let lat_base = bh_get64(ctx, 72) in
  let _nb = bh_put64(ctx, 48, bi + 1) in
  let bc = bi * 8 + 1 + ((_nb + bi_raw + acc) & 0) in
  let sq = bi * 8 + 1 in
  let t0 = bh_now_us(ts) in
  let s0 = bh_send_one(cfd, tx, bc) in
  let s1 = bh_send_one(cfd, tx + (s0 & 0), bc + 1) in
  let s2 = bh_send_one(cfd, tx + (s1 & 0), bc + 2) in
  let s3 = bh_send_one(cfd, tx + (s2 & 0), bc + 3) in
  let s4 = bh_send_one(cfd, tx + (s3 & 0), bc + 4) in
  let s5 = bh_send_one(cfd, tx + (s4 & 0), bc + 5) in
  let s6 = bh_send_one(cfd, tx + (s5 & 0), bc + 6) in
  let s7 = bh_send_one(cfd, tx + (s6 & 0), bc + 7) in
  let d0 = bh_srv_one(sfd, rx + (s7 & 0), hstate) in
  let d1 = bh_srv_one(sfd, rx + (d0 & 0), hstate) in
  let d2 = bh_srv_one(sfd, rx + (d1 & 0), hstate) in
  let d3 = bh_srv_one(sfd, rx + (d2 & 0), hstate) in
  let d4 = bh_srv_one(sfd, rx + (d3 & 0), hstate) in
  let d5 = bh_srv_one(sfd, rx + (d4 & 0), hstate) in
  let d6 = bh_srv_one(sfd, rx + (d5 & 0), hstate) in
  let d7 = bh_srv_one(sfd, rx + (d6 & 0), hstate) in
  let r0 = bh_recv_one(cfd, tx + (d7 & 0), bc, sq) in
  let r1 = bh_recv_one(cfd, tx + (r0 & 0), bc + 1, sq + 1) in
  let r2 = bh_recv_one(cfd, tx + (r1 & 0), bc + 2, sq + 2) in
  let r3 = bh_recv_one(cfd, tx + (r2 & 0), bc + 3, sq + 3) in
  let r4 = bh_recv_one(cfd, tx + (r3 & 0), bc + 4, sq + 4) in
  let r5 = bh_recv_one(cfd, tx + (r4 & 0), bc + 5, sq + 5) in
  let r6 = bh_recv_one(cfd, tx + (r5 & 0), bc + 6, sq + 6) in
  let r7 = bh_recv_one(cfd, tx + (r6 & 0), bc + 7, sq + 7) in
  let ok8 = ((s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) == 8 && (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) == 8) ? (r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7) : 0 in
  let t1 = bh_now_us(ts + (ok8 & 0)) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _sl = bh_put64(lats, (lat_base + (bi % 64)) * 8, dt) in
  let _so = bh_put64(ctx, 56, prev_ok + ok8) in
  prev_ok + ok8 + ((_sl + _so) & 0);

/// Writes a single decimal digit character into the output buffer.
effect(pure) fn bh_d(v:int, div:int) -> int = 48 + ((v / div) % 10);

/// Formats an unsigned integer as decimal ASCII into the output buffer.
effect(pure) fn bh_put_dec(b:int, off:int, v:int) -> int =
  v < 10 ? (off + 1 + (bh_sb(b, off, bh_d(v, 1)) & 0)) :
  (v < 100 ? (off + 2 + ((bh_sb(b, off, bh_d(v, 10)) + bh_sb(b, off + 1, bh_d(v, 1))) & 0)) :
  (v < 1000 ? (off + 3 + ((bh_sb(b, off, bh_d(v, 100)) + bh_sb(b, off + 1, bh_d(v, 10)) + bh_sb(b, off + 2, bh_d(v, 1))) & 0)) :
  (v < 10000 ? (off + 4 + ((bh_sb(b, off, bh_d(v, 1000)) + bh_sb(b, off + 1, bh_d(v, 100)) + bh_sb(b, off + 2, bh_d(v, 10)) + bh_sb(b, off + 3, bh_d(v, 1))) & 0)) :
  (v < 100000 ? (off + 5 + ((bh_sb(b, off, bh_d(v, 10000)) + bh_sb(b, off + 1, bh_d(v, 1000)) + bh_sb(b, off + 2, bh_d(v, 100)) + bh_sb(b, off + 3, bh_d(v, 10)) + bh_sb(b, off + 4, bh_d(v, 1))) & 0)) :
  (off + 6 + ((bh_sb(b, off, bh_d(v, 100000)) + bh_sb(b, off + 1, bh_d(v, 10000)) + bh_sb(b, off + 2, bh_d(v, 1000)) + bh_sb(b, off + 3, bh_d(v, 100)) + bh_sb(b, off + 4, bh_d(v, 10)) + bh_sb(b, off + 5, bh_d(v, 1))) & 0))))));

/// Writes the final gate metrics summary line to stdout.
effect(write) fn bh_emit(out:int, okc:int, total:int, seq:int, p50:int, p95:int, p99:int, mx:int, rec:int, neg:int, fdl:int, pass:int) -> int =
  // "MCP_V2_BUS="
  let _0 = bh_sb(out, 0, 77) in let _1 = bh_sb(out, 1, 67) in let _2 = bh_sb(out, 2, 80) in
  let _3 = bh_sb(out, 3, 95) in let _4 = bh_sb(out, 4, 86) in let _5 = bh_sb(out, 5, 50) in
  let _6 = bh_sb(out, 6, 95) in let _7 = bh_sb(out, 7, 66) in let _8 = bh_sb(out, 8, 85) in
  let _9 = bh_sb(out, 9, 83) in let _a = bh_sb(out, 10, 61) in
  let _st = pass == 1 ?
    (bh_sb(out, 11, 80) + bh_sb(out, 12, 65) + bh_sb(out, 13, 83) + bh_sb(out, 14, 83)) :
    (bh_sb(out, 11, 70) + bh_sb(out, 12, 65) + bh_sb(out, 13, 73) + bh_sb(out, 14, 76)) in
  let d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _st) & 0 in
  let _k = bh_sb(out, 15 + d, 32) + bh_sb(out, 16, 111) + bh_sb(out, 17, 107) + bh_sb(out, 18, 61) in
  let o1 = bh_put_dec(out, 19 + (_k & 0), okc) in
  let _s = bh_sb(out, o1, 47) in
  let o2 = bh_put_dec(out, o1 + 1 + (_s & 0), total) in
  let _ss = bh_sb(out, o2, 32) + bh_sb(out, o2+1, 115) + bh_sb(out, o2+2, 101) + bh_sb(out, o2+3, 115) + bh_sb(out, o2+4, 115) + bh_sb(out, o2+5, 61) + bh_sb(out, o2+6, 50) in
  let _sq = bh_sb(out, o2+7 + (_ss & 0), 32) + bh_sb(out, o2+8, 115) + bh_sb(out, o2+9, 101) + bh_sb(out, o2+10, 113) + bh_sb(out, o2+11, 61) in
  let o3 = bh_put_dec(out, o2 + 12 + (_sq & 0), seq) in
  let _p = bh_sb(out, o3, 32) + bh_sb(out, o3+1, 112) + bh_sb(out, o3+2, 53) + bh_sb(out, o3+3, 48) + bh_sb(out, o3+4, 61) in
  let o4 = bh_put_dec(out, o3 + 5 + (_p & 0), p50) in
  let _q = bh_sb(out, o4, 32) + bh_sb(out, o4+1, 112) + bh_sb(out, o4+2, 57) + bh_sb(out, o4+3, 53) + bh_sb(out, o4+4, 61) in
  let o5 = bh_put_dec(out, o4 + 5 + (_q & 0), p95) in
  let _r = bh_sb(out, o5, 32) + bh_sb(out, o5+1, 112) + bh_sb(out, o5+2, 57) + bh_sb(out, o5+3, 57) + bh_sb(out, o5+4, 61) in
  let o6 = bh_put_dec(out, o5 + 5 + (_r & 0), p99) in
  let _m = bh_sb(out, o6, 32) + bh_sb(out, o6+1, 109) + bh_sb(out, o6+2, 97) + bh_sb(out, o6+3, 120) + bh_sb(out, o6+4, 61) in
  let o7 = bh_put_dec(out, o6 + 5 + (_m & 0), mx) in
  let _rc = bh_sb(out, o7, 32) + bh_sb(out, o7+1, 114) + bh_sb(out, o7+2, 101) + bh_sb(out, o7+3, 99) + bh_sb(out, o7+4, 61) in
  let o8 = bh_put_dec(out, o7 + 5 + (_rc & 0), rec) in
  let _ng = bh_sb(out, o8, 32) + bh_sb(out, o8+1, 110) + bh_sb(out, o8+2, 101) + bh_sb(out, o8+3, 103) + bh_sb(out, o8+4, 61) in
  let o9 = bh_put_dec(out, o8 + 5 + (_ng & 0), neg) in
  let _fl = bh_sb(out, o9, 32) + bh_sb(out, o9+1, 102) + bh_sb(out, o9+2, 100) + bh_sb(out, o9+3, 108) + bh_sb(out, o9+4, 61) in
  let o10 = bh_put_dec(out, o9 + 5 + (_fl & 0), fdl) in
  let _nl = bh_sb(out, o10, 10) in
  sys_write(1, out, o10 + 1 + (_nl & 0));

/// Entry point for the MCP v2 bus handler zero-libc gate.
effect(net_tcp, net_udp, read, write, close, time, mmap, exit_group) fn main(x:int) -> int =
  let mem = sys_mmap_rw(32768) in
  let sa_s = mem in
  let sa_a = mem + 128 in
  let sa_b = mem + 256 in
  let tx = mem + 384 in
  let rx = mem + 1152 in
  let negb = mem + 1920 in
  let ts = mem + 2688 in
  let ctx = mem + 2752 in
  let hstate = mem + 3072 in
  let out = mem + 3584 in
  let lats = mem + 4096 in
  let alen = bh_build_sa(sa_s, 115) in
  let _aa = bh_build_sa(sa_a, 97) in
  let _ab = bh_build_sa(sa_b, 98) in
  // Resident command handler bound to @gs_mcp_v2_bs + 2 independent client sessions
  let srv = sys_socket(1, 2, 0) in
  let bs = srv >= 0 ? sys_bind(srv, sa_s, alen) : (0 - 1) in
  let cliA = bs == 0 ? sys_socket(1, 2, 0) : (0 - 1) in
  let ba = cliA >= 0 ? sys_bind(cliA, sa_a, alen + (_aa & 0)) : (0 - 1) in
  let ca = ba == 0 ? sys_connect(cliA, sa_s, alen) : (0 - 1) in
  let cliB = ca == 0 ? sys_socket(1, 2, 0) : (0 - 1) in
  let bb = cliB >= 0 ? sys_bind(cliB, sa_b, alen + (_ab & 0)) : (0 - 1) in
  let cb = bb == 0 ? sys_connect(cliB, sa_s, alen) : (0 - 1) in
  // Session A: 64 batches x 8 in-flight = 512 pipelined RPCs (seq 1..512)
  let csa = cb == 0 ? sys_connect(srv, sa_a, alen) : (0 - 1) in
  let _h0 = bh_put64(hstate, 0, 0) in
  let _c0 = bh_put64(ctx, 0, cliA) in
  let _c1 = bh_put64(ctx, 8, srv) in
  let _c2 = bh_put64(ctx, 16, tx) in
  let _c3 = bh_put64(ctx, 24, rx) in
  let _c4 = bh_put64(ctx, 32, ts) in
  let _c5 = bh_put64(ctx, 40, lats) in
  let _c6 = bh_put64(ctx, 48, 0) in
  let _c7 = bh_put64(ctx, 56, 0) in
  let _c8 = bh_put64(ctx, 64, hstate) in
  let _c9 = bh_put64(ctx, 72, 0) in
  let _itA = csa == 0 ? iterate(bh_batch_step, 64, 0, ctx + ((_h0 + _c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9) & 0)) : 0 in
  // Session B on the SAME live resident handler (no restart, seq continues 513..1024)
  let csb = csa == 0 ? sys_connect(srv, sa_b, alen + (_itA & 0)) : (0 - 1) in
  let _b0 = bh_put64(ctx, 0, cliB) in
  let _b1 = bh_put64(ctx, 72, 64) in
  let _itB = csb == 0 ? iterate(bh_batch_step, 64, 0, ctx + ((_b0 + _b1) & 0)) : 0 in
  let okc = bh_get64(ctx + (_itB & 0), 56) in
  let _srt = okc > 0 ? bh_sort_lats(lats, 128) : lats in
  let p50 = okc > 0 ? bh_get64(_srt, 64 * 8) : 0 in
  let p95 = okc > 0 ? bh_get64(_srt, 121 * 8) : 0 in
  let p99 = okc > 0 ? bh_get64(_srt, 126 * 8) : 0 in
  let mx0 = okc > 0 ? bh_get64(_srt, 127 * 8) : 0 in
  let mx = mx0 >= p99 ? mx0 : p99 in
  // Peer kill & clean reconnect: kill cliA, verify resident handler stays alive & seq=1025
  let _ka = cliA >= 0 ? sys_close(cliA + (okc & 0)) : 0 in
  let dead_w = cliA >= 0 ? bh_write_all(cliA + (_ka & 0), tx, 24) : (0 - 1) in
  let cliA2 = cb == 0 ? sys_socket(1 + (dead_w & 0), 2, 0) : (0 - 1) in
  let ba2 = cliA2 >= 0 ? sys_bind(cliA2, sa_a, alen) : (0 - 1) in
  let csa2 = ba2 == 0 ? sys_connect(srv, sa_a, alen) : (0 - 1) in
  let ca2 = csa2 == 0 ? sys_connect(cliA2, sa_s, alen) : (0 - 1) in
  let _rp = bh_put64(tx, 16, 9501) in
  let flr = bh_encode_frame(tx + (_rp & 0), 5, 8, 9001, 0, 8) in
  let wr = ca2 == 0 ? bh_write_all(cliA2, tx, flr) : (0 - 1) in
  let dr = wr == flr ? bh_srv_one(srv, rx, hstate) : 0 in
  let rr = dr == 1 ? bh_read_frame(cliA2, tx, 256) : (0 - 1) in
  let seq_after = bh_get64(hstate + (dr & 0), 0) in
  let rec_ok = (dead_w < 0 && cliA2 == cliA && bh_check_resp(tx, rr, 5, 9001) == 1 && bh_get64(tx, 16) == bh_dispatch_op(5, 9501) && bh_get64(tx, 24) == 1025 && seq_after == 1025) ? 1 : 0 in
  // 7 fail-closed negative tests
  let n1 = bh_validate_hdr(negb, 12, 256) == (0 - 1) ? 1 : 0 in
  let _bm = bh_put32(negb, 0, 3735928559) in
  let _bo = bh_put16(negb, 4, 1) in
  let _bl = bh_put16(negb, 6, 8) in
  let _bw = bh_put16(negb, 14, 1) in
  let n2 = bh_validate_hdr(negb + ((_bm + _bo + _bl + _bw) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  let _im = bh_put32(negb, 0, 844123463) in
  let _io = bh_put16(negb, 4, 9) in
  let n3 = bh_validate_hdr(negb + ((_im + _io) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  let _oo = bh_put16(negb, 4, 2) in
  let _ol = bh_put16(negb, 6, 300) in
  let n4 = bh_validate_hdr(negb + ((_oo + _ol) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  let _wl = bh_put16(negb, 6, 8) in
  let _ww = bh_put16(negb, 14, 32) in
  let n5 = bh_validate_hdr(negb + ((_wl + _ww) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  let fl6 = bh_encode_frame(negb, 3, 8, 43, 1, 1) in
  let w6 = ca2 == 0 ? bh_write_all(cliA2, negb, fl6) : (0 - 1) in
  let r6 = w6 == fl6 ? bh_read_frame(srv, rx, 256) : (0 - 1) in
  let n6 = (r6 == fl6 && bh_check_resp(rx, r6, 3, 42) == (0 - 1)) ? 1 : 0 in
  let n7 = bh_check_resp(rx, 24, 3, 43) == (0 - 1) ? 1 : 0 in
  let neg_ok = n1 + n2 + n3 + n4 + n5 + n6 + n7 in
  // Zero FD leak check
  let _cb = cliB >= 0 ? sys_close(cliB + (neg_ok & 0)) : 0 in
  let _ca2 = cliA2 >= 0 ? sys_close(cliA2 + (_cb & 0)) : 0 in
  let _cs = srv >= 0 ? sys_close(srv + (_ca2 & 0)) : 0 in
  let probe = sys_socket(1 + (_cs & 0), 2, 0) in
  let fdl = probe == srv ? 0 : 1 in
  let _cp = probe >= 0 ? sys_close(probe) : 0 in
  let pass = (okc == 1024 && seq_after == 1025 && p99 < 5000 && rec_ok == 1 && neg_ok == 7 && fdl == 0) ? 1 : 0 in
  let _e = bh_emit(out, okc, 1024, seq_after, p50, p95, p99, mx, rec_ok, neg_ok, fdl, pass) in
  sys_exit((pass == 1 ? 0 : 1) + ((_e + _cp + x) & 0));
