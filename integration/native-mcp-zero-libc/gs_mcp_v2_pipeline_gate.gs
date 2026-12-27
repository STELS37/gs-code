// integration/native-mcp-zero-libc/gs_mcp_v2_pipeline_gate.gs
// Pure-GS zero-libc gs mcp v2 multi-method RPC codec & request-pipelining dispatcher.
// Layered over verified abstract-namespace AF_UNIX SOCK_DGRAM persistent adapter.
// Framing: 16-byte LE header [magic=0x32504D47("GMP2"), u16 op(1..5), u16 pay_len(0..256),
//          u32 corr_id, u16 flags, u16 window(<=16)] + payload. Zero dynamic allocations.
// Checks: 512 pipelined RPCs (64 batches x 8 in-flight, all 5 ops, p50/p95/p99/max us <5ms),
//         peer-drop reconnect recovery (FD reuse), 6 fail-closed negative tests (incl. window
//         backpressure & out-of-order corr_id over live socket), zero FD leaks.

/// Loads an unsigned byte from a buffer at the given offset.
fn pp_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
fn pp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a 16-bit integer in little-endian order.
fn pp_put16(b:int, o:int, v:int) -> int =
  let _0 = pp_sb(b, o, v) in
  let _1 = pp_sb(b, o + 1, v >> 8) in
  (_0 + _1) & 0;

/// Reads a 16-bit integer in little-endian order.
fn pp_get16(b:int, o:int) -> int =
  pp_gb(b, o) | (pp_gb(b, o + 1) << 8);

/// Writes a 32-bit integer in little-endian order.
fn pp_put32(b:int, o:int, v:int) -> int =
  let _0 = pp_put16(b, o, v) in
  let _1 = pp_put16(b, o + 2, v >> 16) in
  (_0 + _1) & 0;

/// Reads a 32-bit integer in little-endian order.
fn pp_get32(b:int, o:int) -> int =
  pp_get16(b, o) | (pp_get16(b, o + 2) << 16);

/// Writes a 64-bit integer in little-endian order.
fn pp_put64(b:int, o:int, v:int) -> int =
  let _0 = pp_put32(b, o, v) in
  let _1 = pp_put32(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

/// Reads a 64-bit integer in little-endian order.
fn pp_get64(b:int, o:int) -> int =
  pp_get32(b, o) | (pp_get32(b, o + 4) << 32);

// Build abstract AF_UNIX sockaddr_un: "\0gs_mcp_v2_p<tag>" (len=13) -> addrlen=15
/// Populates a loopback sockaddr_in structure for the pipeline gate.
fn pp_build_sa(sa:int, tag:int) -> int =
  let _f = pp_put16(sa, 0, 1) in
  let _z = pp_sb(sa, 2, 0) in
  let _0 = pp_sb(sa, 3, 103) in let _1 = pp_sb(sa, 4, 115) in let _2 = pp_sb(sa, 5, 95) in
  let _3 = pp_sb(sa, 6, 109) in let _4 = pp_sb(sa, 7, 99) in let _5 = pp_sb(sa, 8, 112) in
  let _6 = pp_sb(sa, 9, 95) in let _7 = pp_sb(sa, 10, 118) in let _8 = pp_sb(sa, 11, 50) in
  let _9 = pp_sb(sa, 12, 95) in let _a = pp_sb(sa, 13, 112) in let _b = pp_sb(sa, 14, tag) in
  15 + ((_f + _z + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

// Validate 16-byte GMP2 header: magic=0x32504D47(844123463), op 1..5, plen<=max_pay, win 1..16
/// Validates the framing header of an incoming MCP v2 pipeline frame.
fn pp_validate_hdr(b:int, n:int, max_pay:int) -> int =
  n < 16 ? (0 - 1) :
  (let magic = pp_get32(b, 0) in
   let op = pp_get16(b, 4) in
   let plen = pp_get16(b, 6) in
   let win = pp_get16(b, 14) in
   (magic != 844123463) ? (0 - 1) :
   ((op < 1 || op > 5) ? (0 - 1) :
   ((plen > max_pay) ? (0 - 1) :
   ((win < 1 || win > 16) ? (0 - 1) : plen))));

/// Serializes an MCP v2 pipeline frame header and payload.
fn pp_encode_frame(b:int, op:int, plen:int, cid:int, flags:int, win:int) -> int =
  let _m = pp_put32(b, 0, 844123463) in
  let _o = pp_put16(b, 4, op) in
  let _l = pp_put16(b, 6, plen) in
  let _c = pp_put32(b, 8, cid) in
  let _f = pp_put16(b, 12, flags) in
  let _w = pp_put16(b, 14, win) in
  16 + plen + ((_m + _o + _l + _c + _f + _w) & 0);

// Multi-method RPC dispatcher kernel: deterministic per-op transform over u64 payload
/// Maps an MCP v2 pipeline opcode to its handler response.
fn pp_dispatch_op(op:int, arg:int) -> int =
  op == 1 ? (arg + 17) :
  (op == 2 ? (arg * 5 + 7) :
  (op == 3 ? (arg * 3 + 1) :
  (op == 4 ? (arg + 1009) : (arg * 7 + 13))));

/// Writes a complete buffer to a socket descriptor.
effect(write) fn pp_write_all(fd:int, b:int, total:int) -> int =
  let w = sys_write(fd, b, total) in
  w == total ? total : (0 - 1);

/// Reads a framed MCP v2 pipeline message from a socket descriptor.
effect(read) fn pp_read_frame(fd:int, b:int, max_pay:int) -> int =
  let n = sys_read(fd, b, 16 + max_pay) in
  let plen = pp_validate_hdr(b, n, max_pay) in
  plen < 0 ? (0 - 1) :
  (n == (16 + plen) ? n : (0 - 1));

// Verify response frame matches expected (op, corr_id) and flags==1 (fail-closed)
/// Verifies the integrity and expected status of a pipeline response frame.
fn pp_check_resp(b:int, n:int, exp_op:int, exp_cid:int) -> int =
  n != 24 ? (0 - 1) :
  ((pp_get16(b, 4) == exp_op && pp_get32(b, 8) == exp_cid && pp_get16(b, 12) == 1) ? 1 : (0 - 1));

/// Returns the current monotonic timestamp in microseconds.
effect(time) fn pp_now_us(ts:int) -> int =
  let _r = sys_clock_gettime(1, ts) in
  let sec = pp_get64(ts, 0) in
  let nsec = pp_get64(ts, 8) in
  sec * 1000000 + (nsec / 1000) + (_r & 0);

// Bubble sort for 64 batch latencies (zero recursion, data-dependency threaded)
/// Executes one inner bubble-sort pass over latency samples.
fn pp_bub_inner(j:int, acc:int, arr:int) -> int =
  let a = pp_get64(arr, j * 8) in
  let b = pp_get64(arr, (j + 1) * 8) in
  a > b ?
    (let _s0 = pp_put64(arr, j * 8, b) in
     let _s1 = pp_put64(arr, (j + 1) * 8 + (_s0 & 0), a) in
     acc + 1 + (_s1 & 0)) : acc;

/// Advances the outer bubble-sort pass over latency samples.
fn pp_sort_step(i:int, acc:int, arr:int) -> int =
  let _r = iterate(pp_bub_inner, 63, 0, arr) in
  acc + (_r & 0);

/// Sorts collected pipeline latency samples in ascending order.
fn pp_sort_lats(arr:int, n:int) -> int =
  let _r = iterate(pp_sort_step, n, 0, arr) in
  arr + (_r & 0);

// Unrolled 8-deep pipeline helpers (zero nested iterate, zero register aliasing)
/// Sends one MCP v2 pipeline request frame over the loopback socket.
effect(write) fn pp_send_one(cfd:int, tx:int, cid:int, fl:int) -> int =
  let op = (cid % 5) + 1 in
  let _p = pp_put64(tx, 16, cid + 500) in
  let flen = pp_encode_frame(tx + (_p & 0), op, 8, cid, fl, 8) in
  let w = pp_write_all(cfd, tx, flen) in
  w == flen ? 1 : 0;

/// Accepts and serves one MCP v2 pipeline request frame.
effect(read, write) fn pp_srv_one(sfd:int, rx:int) -> int =
  let n = pp_read_frame(sfd, rx, 256) in
  n != 24 ? 0 :
  (let op = pp_get16(rx, 4) in
   let cid = pp_get32(rx, 8) in
   let arg = pp_get64(rx, 16) in
   let res = pp_dispatch_op(op, arg) in
   let _p = pp_put64(rx, 16, res) in
   let flen = pp_encode_frame(rx + (_p & 0), op, 8, cid, 1, 8) in
   let w = pp_write_all(sfd, rx, flen) in
   w == flen ? 1 : 0);

/// Receives and validates one MCP v2 pipeline response frame.
effect(read) fn pp_recv_one(cfd:int, tx:int, cid:int) -> int =
  let op = (cid % 5) + 1 in
  let exp_res = pp_dispatch_op(op, cid + 500) in
  let n = pp_read_frame(cfd, tx, 256) in
  let chk = pp_check_resp(tx, n, op, cid) in
  (chk == 1 && pp_get64(tx, 16) == exp_res) ? 1 : 0;

// One batch of 8 pipelined in-flight RPCs (64 batches x 8 = 512 RPCs)
/// Runs one batch iteration of pipeline gate measurements.
effect(read, write, time) fn pp_batch_step(bi_raw:int, acc:int, ctx:int) -> int =
  let cfd = pp_get64(ctx, 0) in
  let sfd = pp_get64(ctx, 8) in
  let tx = pp_get64(ctx, 16) in
  let rx = pp_get64(ctx, 24) in
  let ts = pp_get64(ctx, 32) in
  let lats = pp_get64(ctx, 40) in
  let bi = pp_get64(ctx, 48) in
  let prev_ok = pp_get64(ctx, 56) in
  let _nb = pp_put64(ctx, 48, bi + 1) in
  let bc = bi * 8 + 1 + ((_nb + bi_raw + acc) & 0) in
  let t0 = pp_now_us(ts) in
  let s0 = pp_send_one(cfd, tx, bc, 0) in
  let s1 = pp_send_one(cfd, tx + (s0 & 0), bc + 1, 0) in
  let s2 = pp_send_one(cfd, tx + (s1 & 0), bc + 2, 0) in
  let s3 = pp_send_one(cfd, tx + (s2 & 0), bc + 3, 0) in
  let s4 = pp_send_one(cfd, tx + (s3 & 0), bc + 4, 0) in
  let s5 = pp_send_one(cfd, tx + (s4 & 0), bc + 5, 0) in
  let s6 = pp_send_one(cfd, tx + (s5 & 0), bc + 6, 0) in
  let s7 = pp_send_one(cfd, tx + (s6 & 0), bc + 7, 4) in
  let d0 = pp_srv_one(sfd, rx + (s7 & 0)) in
  let d1 = pp_srv_one(sfd, rx + (d0 & 0)) in
  let d2 = pp_srv_one(sfd, rx + (d1 & 0)) in
  let d3 = pp_srv_one(sfd, rx + (d2 & 0)) in
  let d4 = pp_srv_one(sfd, rx + (d3 & 0)) in
  let d5 = pp_srv_one(sfd, rx + (d4 & 0)) in
  let d6 = pp_srv_one(sfd, rx + (d5 & 0)) in
  let d7 = pp_srv_one(sfd, rx + (d6 & 0)) in
  let r0 = pp_recv_one(cfd, tx + (d7 & 0), bc) in
  let r1 = pp_recv_one(cfd, tx + (r0 & 0), bc + 1) in
  let r2 = pp_recv_one(cfd, tx + (r1 & 0), bc + 2) in
  let r3 = pp_recv_one(cfd, tx + (r2 & 0), bc + 3) in
  let r4 = pp_recv_one(cfd, tx + (r3 & 0), bc + 4) in
  let r5 = pp_recv_one(cfd, tx + (r4 & 0), bc + 5) in
  let r6 = pp_recv_one(cfd, tx + (r5 & 0), bc + 6) in
  let r7 = pp_recv_one(cfd, tx + (r6 & 0), bc + 7) in
  let ok8 = ((s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) == 8 && (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) == 8) ? (r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7) : 0 in
  let t1 = pp_now_us(ts + (ok8 & 0)) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _sl = pp_put64(lats, bi * 8, dt) in
  let _so = pp_put64(ctx, 56, prev_ok + ok8) in
  prev_ok + ok8 + ((_sl + _so) & 0);

/// Writes a single decimal digit character into the output buffer.
fn pp_d(v:int, div:int) -> int = 48 + ((v / div) % 10);

/// Formats an unsigned integer as decimal ASCII into the output buffer.
fn pp_put_dec(b:int, off:int, v:int) -> int =
  v < 10 ? (off + 1 + (pp_sb(b, off, pp_d(v, 1)) & 0)) :
  (v < 100 ? (off + 2 + ((pp_sb(b, off, pp_d(v, 10)) + pp_sb(b, off + 1, pp_d(v, 1))) & 0)) :
  (v < 1000 ? (off + 3 + ((pp_sb(b, off, pp_d(v, 100)) + pp_sb(b, off + 1, pp_d(v, 10)) + pp_sb(b, off + 2, pp_d(v, 1))) & 0)) :
  (v < 10000 ? (off + 4 + ((pp_sb(b, off, pp_d(v, 1000)) + pp_sb(b, off + 1, pp_d(v, 100)) + pp_sb(b, off + 2, pp_d(v, 10)) + pp_sb(b, off + 3, pp_d(v, 1))) & 0)) :
  (v < 100000 ? (off + 5 + ((pp_sb(b, off, pp_d(v, 10000)) + pp_sb(b, off + 1, pp_d(v, 1000)) + pp_sb(b, off + 2, pp_d(v, 100)) + pp_sb(b, off + 3, pp_d(v, 10)) + pp_sb(b, off + 4, pp_d(v, 1))) & 0)) :
  (off + 6 + ((pp_sb(b, off, pp_d(v, 100000)) + pp_sb(b, off + 1, pp_d(v, 10000)) + pp_sb(b, off + 2, pp_d(v, 1000)) + pp_sb(b, off + 3, pp_d(v, 100)) + pp_sb(b, off + 4, pp_d(v, 10)) + pp_sb(b, off + 5, pp_d(v, 1))) & 0))))));

/// Writes the final pipeline gate metrics summary line to stdout.
effect(write, time, fs_ro) fn pp_emit(out:int, okc:int, total:int, p50:int, p95:int, p99:int, mx:int, rec:int, neg:int, fdl:int, pass:int) -> int =
  // "MCP_V2_PIPE="
  let _0 = pp_sb(out, 0, 77) in let _1 = pp_sb(out, 1, 67) in let _2 = pp_sb(out, 2, 80) in
  let _3 = pp_sb(out, 3, 95) in let _4 = pp_sb(out, 4, 86) in let _5 = pp_sb(out, 5, 50) in
  let _6 = pp_sb(out, 6, 95) in let _7 = pp_sb(out, 7, 80) in let _8 = pp_sb(out, 8, 73) in
  let _9 = pp_sb(out, 9, 80) in let _a = pp_sb(out, 10, 69) in let _b = pp_sb(out, 11, 61) in
  let _st = pass == 1 ?
    (pp_sb(out, 12, 80) + pp_sb(out, 13, 65) + pp_sb(out, 14, 83) + pp_sb(out, 15, 83)) :
    (pp_sb(out, 12, 70) + pp_sb(out, 13, 65) + pp_sb(out, 14, 73) + pp_sb(out, 15, 76)) in
  let d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _st) & 0 in
  let _k = pp_sb(out, 16 + d, 32) + pp_sb(out, 17, 111) + pp_sb(out, 18, 107) + pp_sb(out, 19, 61) in
  let o1 = pp_put_dec(out, 20 + (_k & 0), okc) in
  let _s = pp_sb(out, o1, 47) in
  let o2 = pp_put_dec(out, o1 + 1 + (_s & 0), total) in
  let _p = pp_sb(out, o2, 32) + pp_sb(out, o2+1, 112) + pp_sb(out, o2+2, 53) + pp_sb(out, o2+3, 48) + pp_sb(out, o2+4, 61) in
  let o3 = pp_put_dec(out, o2 + 5 + (_p & 0), p50) in
  let _q = pp_sb(out, o3, 32) + pp_sb(out, o3+1, 112) + pp_sb(out, o3+2, 57) + pp_sb(out, o3+3, 53) + pp_sb(out, o3+4, 61) in
  let o4 = pp_put_dec(out, o3 + 5 + (_q & 0), p95) in
  let _r = pp_sb(out, o4, 32) + pp_sb(out, o4+1, 112) + pp_sb(out, o4+2, 57) + pp_sb(out, o4+3, 57) + pp_sb(out, o4+4, 61) in
  let o5 = pp_put_dec(out, o4 + 5 + (_r & 0), p99) in
  let _m = pp_sb(out, o5, 32) + pp_sb(out, o5+1, 109) + pp_sb(out, o5+2, 97) + pp_sb(out, o5+3, 120) + pp_sb(out, o5+4, 61) in
  let o6 = pp_put_dec(out, o5 + 5 + (_m & 0), mx) in
  let _rc = pp_sb(out, o6, 32) + pp_sb(out, o6+1, 114) + pp_sb(out, o6+2, 101) + pp_sb(out, o6+3, 99) + pp_sb(out, o6+4, 61) in
  let o7 = pp_put_dec(out, o6 + 5 + (_rc & 0), rec) in
  let _ng = pp_sb(out, o7, 32) + pp_sb(out, o7+1, 110) + pp_sb(out, o7+2, 101) + pp_sb(out, o7+3, 103) + pp_sb(out, o7+4, 61) in
  let o8 = pp_put_dec(out, o7 + 5 + (_ng & 0), neg) in
  let _fl = pp_sb(out, o8, 32) + pp_sb(out, o8+1, 102) + pp_sb(out, o8+2, 100) + pp_sb(out, o8+3, 108) + pp_sb(out, o8+4, 61) in
  let o9 = pp_put_dec(out, o8 + 5 + (_fl & 0), fdl) in
  let _nl = pp_sb(out, o9, 10) in
  sys_write(1, out, o9 + 1 + (_nl & 0));

/// Entry point for the MCP v2 pipeline zero-libc gate.
effect(net_tcp, net_udp, read, write, close, time, mmap, exit_group) fn main(x:int) -> int =
  let mem = sys_mmap_rw(32768) in
  let sa_s = mem in
  let sa_c = mem + 128 in
  let tx = mem + 256 in
  let rx = mem + 1024 in
  let negb = mem + 1792 in
  let ts = mem + 2560 in
  let ctx = mem + 2624 in
  let out = mem + 3072 in
  let lats = mem + 4096 in
  let alen = pp_build_sa(sa_s, 115) in
  let _ac = pp_build_sa(sa_c, 99) in
  // Check 1: 64 batches x 8 pipelined in-flight RPCs = 512 RPCs across all 5 ops
  let srv = sys_socket(1, 2, 0) in
  let bs = srv >= 0 ? sys_bind(srv, sa_s, alen) : (0 - 1) in
  let cli = bs == 0 ? sys_socket(1, 2, 0) : (0 - 1) in
  let bc = cli >= 0 ? sys_bind(cli, sa_c, alen + (_ac & 0)) : (0 - 1) in
  let cc = bc == 0 ? sys_connect(cli, sa_s, alen) : (0 - 1) in
  let cs = cc == 0 ? sys_connect(srv, sa_c, alen) : (0 - 1) in
  let _c0 = pp_put64(ctx, 0, cli) in
  let _c1 = pp_put64(ctx, 8, srv) in
  let _c2 = pp_put64(ctx, 16, tx) in
  let _c3 = pp_put64(ctx, 24, rx) in
  let _c4 = pp_put64(ctx, 32, ts) in
  let _c5 = pp_put64(ctx, 40, lats) in
  let _c6 = pp_put64(ctx, 48, 0) in
  let _c7 = pp_put64(ctx, 56, 0) in
  let nb = 64 in
  let _it = cs == 0 ? iterate(pp_batch_step, nb, 0, ctx + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) & 0)) : 0 in
  let okc = pp_get64(ctx + (_it & 0), 56) in
  let _srt = okc > 0 ? pp_sort_lats(lats, nb) : lats in
  let p50 = okc > 0 ? pp_get64(_srt, 32 * 8) : 0 in
  let p95 = okc > 0 ? pp_get64(_srt, 60 * 8) : 0 in
  let p99 = okc > 0 ? pp_get64(_srt, 62 * 8) : 0 in
  let mx0 = okc > 0 ? pp_get64(_srt, 63 * 8) : 0 in
  let mx = mx0 >= p99 ? mx0 : p99 in
  // Check 2: Peer-drop reconnect recovery (close srv, write fails fail-closed, reopen & verify exact FD reuse)
  let _cs1 = srv >= 0 ? sys_close(srv + (okc & 0)) : 0 in
  let dead_w = cli >= 0 ? pp_write_all(cli + (_cs1 & 0), tx, 24) : (0 - 1) in
  let _cc1 = cli >= 0 ? sys_close(cli + (dead_w & 0)) : 0 in
  let srv2 = bs == 0 ? sys_socket(1 + (_cc1 & 0), 2, 0) : (0 - 1) in
  let bs2 = srv2 >= 0 ? sys_bind(srv2, sa_s, alen) : (0 - 1) in
  let cli2 = bs2 == 0 ? sys_socket(1, 2, 0) : (0 - 1) in
  let bc2 = cli2 >= 0 ? sys_bind(cli2, sa_c, alen) : (0 - 1) in
  let cc2 = bc2 == 0 ? sys_connect(cli2, sa_s, alen) : (0 - 1) in
  let fl2 = pp_encode_frame(tx, 5, 8, 9001, 0, 1) in
  let w2 = cc2 == 0 ? pp_write_all(cli2, tx, fl2) : (0 - 1) in
  let r2 = w2 == fl2 ? pp_read_frame(srv2, rx, 256) : (0 - 1) in
  let rec_ok = (dead_w < 0 && srv2 == srv && cli2 == cli && r2 == fl2 && pp_get32(rx, 8) == 9001) ? 1 : 0 in
  // Check 3: 6 fail-closed negative tests
  // n1: short header (12 < 16)
  let n1 = pp_validate_hdr(negb, 12, 256) == (0 - 1) ? 1 : 0 in
  // n2: bad magic
  let _bm = pp_put32(negb, 0, 3735928559) in
  let _bo = pp_put16(negb, 4, 1) in
  let _bl = pp_put16(negb, 6, 8) in
  let _bw = pp_put16(negb, 14, 1) in
  let n2 = pp_validate_hdr(negb + ((_bm + _bo + _bl + _bw) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  // n3: invalid opcode (9 > 5)
  let _im = pp_put32(negb, 0, 844123463) in
  let _io = pp_put16(negb, 4, 9) in
  let n3 = pp_validate_hdr(negb + ((_im + _io) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  // n4: oversized payload (300 > 256)
  let _oo = pp_put16(negb, 4, 2) in
  let _ol = pp_put16(negb, 6, 300) in
  let n4 = pp_validate_hdr(negb + ((_oo + _ol) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  // n5: backpressure window exceeded (32 > 16)
  let _wl = pp_put16(negb, 6, 8) in
  let _ww = pp_put16(negb, 14, 32) in
  let n5 = pp_validate_hdr(negb + ((_wl + _ww) & 0), 16, 256) == (0 - 1) ? 1 : 0 in
  // n6: mismatched/out-of-order corr_id over real socket (sent 43, expect 42)
  let fl6 = pp_encode_frame(negb, 3, 8, 43, 1, 1) in
  let w6 = cc2 == 0 ? pp_write_all(cli2, negb, fl6) : (0 - 1) in
  let r6 = w6 == fl6 ? pp_read_frame(srv2, rx, 256) : (0 - 1) in
  let n6 = (r6 == fl6 && pp_check_resp(rx, r6, 3, 42) == (0 - 1)) ? 1 : 0 in
  let neg_ok = n1 + n2 + n3 + n4 + n5 + n6 in
  // Check 4: Zero FD leak check
  let _c2s = srv2 >= 0 ? sys_close(srv2 + (neg_ok & 0)) : 0 in
  let _c2c = cli2 >= 0 ? sys_close(cli2 + (_c2s & 0)) : 0 in
  let probe = sys_socket(1 + (_c2c & 0), 2, 0) in
  let fdl = probe == srv ? 0 : 1 in
  let _cp = probe >= 0 ? sys_close(probe) : 0 in
  let pass = (okc == 512 && p99 < 5000 && rec_ok == 1 && neg_ok == 6 && fdl == 0) ? 1 : 0 in
  let _e = pp_emit(out, okc, 512, p50, p95, p99, mx, rec_ok, neg_ok, fdl, pass) in
  sys_exit((pass == 1 ? 0 : 1) + ((_e + _cp + x) & 0));
