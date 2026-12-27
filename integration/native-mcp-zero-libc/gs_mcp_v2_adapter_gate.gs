// integration/native-mcp-zero-libc/gs_mcp_v2_adapter_gate.gs
// Pure-GS zero-libc gs mcp v2 persistent AF_UNIX socket client adapter & loopback gate.
// Single-process abstract-namespace AF_UNIX SOCK_DGRAM (zero disk files, zero forks, zero dynamic alloc).
// Framing: 8-byte LE header [magic=0x32564D47 ("GMV2"), u16 op(1..5), u16 pay_len(0..256)] + payload.
// Checks: 200 keep-alive RTTs (p50/p95/p99/max us, <5ms p99), disconnect/reconnect recovery,
//         4 fail-closed negative tests (short hdr, bad magic, oversized len, truncated pay), zero FD leaks.

/// Loads an unsigned byte from a buffer at the given offset.
fn ad_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
fn ad_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a 16-bit integer in little-endian order.
fn ad_put16(b:int, o:int, v:int) -> int =
  let _0 = ad_sb(b, o, v) in
  let _1 = ad_sb(b, o + 1, v >> 8) in
  (_0 + _1) & 0;

/// Reads a 16-bit integer in little-endian order.
fn ad_get16(b:int, o:int) -> int =
  ad_gb(b, o) | (ad_gb(b, o + 1) << 8);

/// Writes a 32-bit integer in little-endian order.
fn ad_put32(b:int, o:int, v:int) -> int =
  let _0 = ad_put16(b, o, v) in
  let _1 = ad_put16(b, o + 2, v >> 16) in
  (_0 + _1) & 0;

/// Reads a 32-bit integer in little-endian order.
fn ad_get32(b:int, o:int) -> int =
  ad_get16(b, o) | (ad_get16(b, o + 2) << 16);

/// Writes a 64-bit integer in little-endian order.
fn ad_put64(b:int, o:int, v:int) -> int =
  let _0 = ad_put32(b, o, v) in
  let _1 = ad_put32(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

/// Reads a 64-bit integer in little-endian order.
fn ad_get64(b:int, o:int) -> int =
  ad_get32(b, o) | (ad_get32(b, o + 4) << 32);

// Build abstract AF_UNIX sockaddr_un: family=1, sun_path="\0gs_mcp_v2_a<tag>" (len=14) -> addrlen=16
/// Populates a loopback sockaddr_in structure for the adapter gate.
fn ad_build_sa(sa:int, tag:int) -> int =
  let _f = ad_put16(sa, 0, 1) in
  let _z = ad_sb(sa, 2, 0) in
  let _0 = ad_sb(sa, 3, 103) in let _1 = ad_sb(sa, 4, 115) in let _2 = ad_sb(sa, 5, 95) in
  let _3 = ad_sb(sa, 6, 109) in let _4 = ad_sb(sa, 7, 99) in let _5 = ad_sb(sa, 8, 112) in
  let _6 = ad_sb(sa, 9, 95) in let _7 = ad_sb(sa, 10, 118) in let _8 = ad_sb(sa, 11, 50) in
  let _9 = ad_sb(sa, 12, 95) in let _a = ad_sb(sa, 13, 97) in let _b = ad_sb(sa, 14, tag) in
  15 + ((_f + _z + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

// Validate 8-byte GMV2 header: returns pay_len (0..256) on valid, -1 on corrupt/truncated
/// Validates the framing header of an incoming MCP v2 adapter frame.
fn ad_validate_hdr(b:int, n:int, max_pay:int) -> int =
  n < 8 ? (0 - 1) :
  (let magic = ad_get32(b, 0) in
   let op = ad_get16(b, 4) in
   let plen = ad_get16(b, 6) in
   (magic != 844516679) ? (0 - 1) :
   ((op < 1 || op > 5) ? (0 - 1) :
   ((plen > max_pay) ? (0 - 1) : plen)));

/// Serializes an MCP v2 adapter frame header and payload.
fn ad_encode_frame(b:int, op:int, plen:int) -> int =
  let _m = ad_put32(b, 0, 844516679) in
  let _o = ad_put16(b, 4, op) in
  let _l = ad_put16(b, 6, plen) in
  8 + plen + ((_m + _o + _l) & 0);

/// Writes a complete buffer to a socket descriptor.
effect(write) fn ad_write_all(fd:int, b:int, total:int) -> int =
  let w = sys_write(fd, b, total) in
  w == total ? total : (0 - 1);

// Read a single framed GMV2 packet; fail-closed on short header, bad magic, oversized or truncated payload
/// Reads a framed MCP v2 adapter message from a socket descriptor.
effect(read) fn ad_read_frame(fd:int, b:int, max_pay:int) -> int =
  let n = sys_read(fd, b, 8 + max_pay) in
  let plen = ad_validate_hdr(b, n, max_pay) in
  plen < 0 ? (0 - 1) :
  (n == (8 + plen) ? n : (0 - 1));

/// Returns the current monotonic timestamp in microseconds.
effect(time) fn ad_now_us(ts:int) -> int =
  let _r = sys_clock_gettime(1, ts) in
  let sec = ad_get64(ts, 0) in
  let nsec = ad_get64(ts, 8) in
  sec * 1000000 + (nsec / 1000) + (_r & 0);

// Bubble-sort pass: swap adjacent elements if out of order (zero recursion)
/// Executes one inner bubble-sort pass over latency samples.
fn ad_bub_inner(j:int, acc:int, arr:int) -> int =
  let a = ad_get64(arr, j * 8) in
  let b = ad_get64(arr, (j + 1) * 8) in
  a > b ?
    (let _s0 = ad_put64(arr, j * 8, b) in
     let _s1 = ad_put64(arr, (j + 1) * 8 + (_s0 & 0), a) in
     acc + 1 + (_s1 & 0)) : acc;

/// Advances the outer bubble-sort pass over latency samples.
fn ad_sort_step(i:int, acc:int, arr:int) -> int =
  let _r = iterate(ad_bub_inner, 199, 0, arr) in
  acc + (_r & 0);

/// Sorts collected adapter latency samples in ascending order.
fn ad_sort_lats(arr:int, n:int) -> int =
  let _r = iterate(ad_sort_step, n, 0, arr) in
  arr + (_r & 0);

// Single keep-alive round-trip step: ctx={0:cli_fd, 8:srv_fd, 16:tx, 24:rx, 32:ts, 40:lats}
/// Executes one RPC round-trip step against the loopback adapter.
effect(read, write, time) fn ad_rpc_step(i:int, acc:int, ctx:int) -> int =
  let cfd = ad_get64(ctx, 0) in
  let sfd = ad_get64(ctx, 8) in
  let tx = ad_get64(ctx, 16) in
  let rx = ad_get64(ctx, 24) in
  let ts = ad_get64(ctx, 32) in
  let lats = ad_get64(ctx, 40) in
  let op = (i % 5) + 1 in
  let _p = ad_put64(tx, 8, i + 1000) in
  let flen = ad_encode_frame(tx + (_p & 0), op, 8) in
  let t0 = ad_now_us(ts) in
  let w1 = ad_write_all(cfd, tx, flen) in
  let r1 = w1 == flen ? ad_read_frame(sfd, rx, 256) : (0 - 1) in
  let w2 = r1 == flen ? ad_write_all(sfd, rx, flen) : (0 - 1) in
  let r2 = w2 == flen ? ad_read_frame(cfd, tx, 256) : (0 - 1) in
  let t1 = ad_now_us(ts + (r2 & 0)) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _sl = ad_put64(lats, i * 8, dt) in
  let ok = (r2 == flen && ad_get16(tx, 4) == op && ad_get64(tx, 8) == i + 1000) ? 1 : 0 in
  acc + ok + (_sl & 0);

// Non-recursive u64 decimal formatter (up to 10 digits)
/// Computes the decimal ASCII digit length of an unsigned integer.
fn ad_dec_len(v:int) -> int =
  v < 10 ? 1 : (v < 100 ? 2 : (v < 1000 ? 3 : (v < 10000 ? 4 :
  (v < 100000 ? 5 : (v < 1000000 ? 6 : (v < 10000000 ? 7 :
  (v < 100000000 ? 8 : (v < 1000000000 ? 9 : 10))))))));

/// Writes a single decimal digit character into the output buffer.
effect(pure) fn ad_d(v:int, div:int) -> int = 48 + ((v / div) % 10);

/// Formats an unsigned integer as decimal ASCII into the output buffer.
effect(pure) fn ad_put_dec(b:int, off:int, v:int) -> int =
  v < 10 ? (off + 1 + (ad_sb(b, off, ad_d(v, 1)) & 0)) :
  (v < 100 ? (off + 2 + ((ad_sb(b, off, ad_d(v, 10)) + ad_sb(b, off + 1, ad_d(v, 1))) & 0)) :
  (v < 1000 ? (off + 3 + ((ad_sb(b, off, ad_d(v, 100)) + ad_sb(b, off + 1, ad_d(v, 10)) + ad_sb(b, off + 2, ad_d(v, 1))) & 0)) :
  (v < 10000 ? (off + 4 + ((ad_sb(b, off, ad_d(v, 1000)) + ad_sb(b, off + 1, ad_d(v, 100)) + ad_sb(b, off + 2, ad_d(v, 10)) + ad_sb(b, off + 3, ad_d(v, 1))) & 0)) :
  (v < 100000 ? (off + 5 + ((ad_sb(b, off, ad_d(v, 10000)) + ad_sb(b, off + 1, ad_d(v, 1000)) + ad_sb(b, off + 2, ad_d(v, 100)) + ad_sb(b, off + 3, ad_d(v, 10)) + ad_sb(b, off + 4, ad_d(v, 1))) & 0)) :
  (off + 6 + ((ad_sb(b, off, ad_d(v, 100000)) + ad_sb(b, off + 1, ad_d(v, 10000)) + ad_sb(b, off + 2, ad_d(v, 1000)) + ad_sb(b, off + 3, ad_d(v, 100)) + ad_sb(b, off + 4, ad_d(v, 10)) + ad_sb(b, off + 5, ad_d(v, 1))) & 0))))));

/// Writes the final adapter gate metrics summary line to stdout.
effect(write) fn ad_emit(out:int, okc:int, total:int, p50:int, p95:int, p99:int, mx:int, rec:int, neg:int, fdl:int, pass:int) -> int =
  let _0 = ad_sb(out, 0, 77) in let _1 = ad_sb(out, 1, 67) in let _2 = ad_sb(out, 2, 80) in
  let _3 = ad_sb(out, 3, 95) in let _4 = ad_sb(out, 4, 86) in let _5 = ad_sb(out, 5, 50) in
  let _6 = ad_sb(out, 6, 95) in let _7 = ad_sb(out, 7, 65) in let _8 = ad_sb(out, 8, 68) in
  let _9 = ad_sb(out, 9, 65) in let _a = ad_sb(out, 10, 80) in let _b = ad_sb(out, 11, 84) in
  let _c = ad_sb(out, 12, 69) in let _d = ad_sb(out, 13, 82) in let _e = ad_sb(out, 14, 61) in
  let _st = pass == 1 ?
    (ad_sb(out, 15, 80) + ad_sb(out, 16, 65) + ad_sb(out, 17, 83) + ad_sb(out, 18, 83)) :
    (ad_sb(out, 15, 70) + ad_sb(out, 16, 65) + ad_sb(out, 17, 73) + ad_sb(out, 18, 76)) in
  let d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _st) & 0 in
  let _k = ad_sb(out, 19 + d, 32) + ad_sb(out, 20, 111) + ad_sb(out, 21, 107) + ad_sb(out, 22, 61) in
  let o1 = ad_put_dec(out, 23 + (_k & 0), okc) in
  let _s = ad_sb(out, o1, 47) in
  let o2 = ad_put_dec(out, o1 + 1 + (_s & 0), total) in
  let _p = ad_sb(out, o2, 32) + ad_sb(out, o2+1, 112) + ad_sb(out, o2+2, 53) + ad_sb(out, o2+3, 48) + ad_sb(out, o2+4, 61) in
  let o3 = ad_put_dec(out, o2 + 5 + (_p & 0), p50) in
  let _q = ad_sb(out, o3, 32) + ad_sb(out, o3+1, 112) + ad_sb(out, o3+2, 57) + ad_sb(out, o3+3, 53) + ad_sb(out, o3+4, 61) in
  let o4 = ad_put_dec(out, o3 + 5 + (_q & 0), p95) in
  let _r = ad_sb(out, o4, 32) + ad_sb(out, o4+1, 112) + ad_sb(out, o4+2, 57) + ad_sb(out, o4+3, 57) + ad_sb(out, o4+4, 61) in
  let o5 = ad_put_dec(out, o4 + 5 + (_r & 0), p99) in
  let _m = ad_sb(out, o5, 32) + ad_sb(out, o5+1, 109) + ad_sb(out, o5+2, 97) + ad_sb(out, o5+3, 120) + ad_sb(out, o5+4, 61) in
  let o6 = ad_put_dec(out, o5 + 5 + (_m & 0), mx) in
  let _rc = ad_sb(out, o6, 32) + ad_sb(out, o6+1, 114) + ad_sb(out, o6+2, 101) + ad_sb(out, o6+3, 99) + ad_sb(out, o6+4, 61) in
  let o7 = ad_put_dec(out, o6 + 5 + (_rc & 0), rec) in
  let _ng = ad_sb(out, o7, 32) + ad_sb(out, o7+1, 110) + ad_sb(out, o7+2, 101) + ad_sb(out, o7+3, 103) + ad_sb(out, o7+4, 61) in
  let o8 = ad_put_dec(out, o7 + 5 + (_ng & 0), neg) in
  let _fl = ad_sb(out, o8, 32) + ad_sb(out, o8+1, 102) + ad_sb(out, o8+2, 100) + ad_sb(out, o8+3, 108) + ad_sb(out, o8+4, 61) in
  let o9 = ad_put_dec(out, o8 + 5 + (_fl & 0), fdl) in
  let _nl = ad_sb(out, o9, 10) in
  sys_write(1, out, o9 + 1 + (_nl & 0));

/// Entry point for the MCP v2 adapter zero-libc gate.
effect(net_tcp, net_udp, read, write, close, time, mmap, exit_group) fn main(x:int) -> int =
  let mem = sys_mmap_rw(16384) in
  let sa_s = mem in
  let sa_c = mem + 128 in
  let tx = mem + 256 in
  let rx = mem + 768 in
  let negb = mem + 1280 in
  let ts = mem + 1792 in
  let ctx = mem + 1856 in
  let out = mem + 2048 in
  let lats = mem + 4096 in
  let alen = ad_build_sa(sa_s, 115) in
  let _ac = ad_build_sa(sa_c, 99) in
  // Check 1: Connected abstract AF_UNIX SOCK_DGRAM keep-alive 200 RTTs
  let srv = sys_socket(1, 524290, 0) in
  let bs = srv >= 0 ? sys_bind(srv, sa_s, alen) : (0 - 1) in
  let cli = bs == 0 ? sys_socket(1, 524290, 0) : (0 - 1) in
  let bc = cli >= 0 ? sys_bind(cli, sa_c, alen + (_ac & 0)) : (0 - 1) in
  let cc = bc == 0 ? sys_connect(cli, sa_s, alen) : (0 - 1) in
  let cs = cc == 0 ? sys_connect(srv, sa_c, alen) : (0 - 1) in
  let _c0 = ad_put64(ctx, 0, cli) in
  let _c1 = ad_put64(ctx, 8, srv) in
  let _c2 = ad_put64(ctx, 16, tx) in
  let _c3 = ad_put64(ctx, 24, rx) in
  let _c4 = ad_put64(ctx, 32, ts) in
  let _c5 = ad_put64(ctx, 40, lats) in
  let nreq = 200 in
  let okc = cs == 0 ? iterate(ad_rpc_step, nreq, 0, ctx + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0)) : 0 in
  let _srt = okc > 1 ? ad_sort_lats(lats, nreq) : lats in
  let p50 = okc > 0 ? ad_get64(_srt, 100 * 8) : 0 in
  let p95 = okc > 0 ? ad_get64(_srt, 190 * 8) : 0 in
  let p99 = okc > 0 ? ad_get64(_srt, 198 * 8) : 0 in
  let mx0 = okc > 0 ? ad_get64(_srt, 199 * 8) : 0 in
  let mx = mx0 >= p99 ? mx0 : p99 in
  // Check 2: Disconnect / reconnect recovery (close srv, write fails fail-closed, close cli, reopen & verify same FD slot)
  let _cs1 = srv >= 0 ? sys_close(srv + (okc & 0)) : 0 in
  let dead_w = cli >= 0 ? ad_write_all(cli + (_cs1 & 0), tx, 16) : (0 - 1) in
  let _cc1 = cli >= 0 ? sys_close(cli + (dead_w & 0)) : 0 in
  let srv2 = bs == 0 ? sys_socket(1 + (_cc1 & 0), 2, 0) : (0 - 1) in
  let bs2 = srv2 >= 0 ? sys_bind(srv2, sa_s, alen) : (0 - 1) in
  let cli2 = bs2 == 0 ? sys_socket(1, 524290, 0) : (0 - 1) in
  let bc2 = cli2 >= 0 ? sys_bind(cli2, sa_c, alen) : (0 - 1) in
  let cc2 = bc2 == 0 ? sys_connect(cli2, sa_s, alen) : (0 - 1) in
  let fl2 = ad_encode_frame(tx, 5, 8) in
  let w2 = cc2 == 0 ? ad_write_all(cli2, tx, fl2) : (0 - 1) in
  let r2 = w2 == fl2 ? ad_read_frame(srv2, rx, 256) : (0 - 1) in
  let rec_ok = (dead_w < 0 && srv2 == srv && cli2 == cli && r2 == fl2 && ad_get16(rx, 4) == 5) ? 1 : 0 in
  // Check 3: 4 fail-closed negative tests
  let n1 = ad_validate_hdr(negb, 4, 256) == (0 - 1) ? 1 : 0 in
  let _bm = ad_put32(negb, 0, 3735928559) in
  let _bo = ad_put16(negb, 4, 1) in
  let _bl = ad_put16(negb, 6, 4) in
  let n2 = ad_validate_hdr(negb + ((_bm + _bo + _bl) & 0), 8, 256) == (0 - 1) ? 1 : 0 in
  let _om = ad_put32(negb, 0, 844516679) in
  let _oo = ad_put16(negb, 4, 1) in
  let _ol = ad_put16(negb, 6, 300) in
  let n3 = ad_validate_hdr(negb + ((_om + _oo + _ol) & 0), 8, 256) == (0 - 1) ? 1 : 0 in
  // Truncated payload over real socket: header claims 16 bytes, only 5 sent (13 total)
  let _tm = ad_put32(negb, 0, 844516679) in
  let _to = ad_put16(negb, 4, 2) in
  let _tl = ad_put16(negb, 6, 16) in
  let _wt = cc2 == 0 ? ad_write_all(cli2, negb + ((_tm + _to + _tl) & 0), 13) : (0 - 1) in
  let n4 = (cc2 == 0 && _wt == 13 && ad_read_frame(srv2, rx, 256) == (0 - 1)) ? 1 : 0 in
  let neg_ok = n1 + n2 + n3 + n4 in
  // Check 4: Zero FD leak check (close both fds, probe fd must equal starting srv fd)
  let _c2s = srv2 >= 0 ? sys_close(srv2 + (neg_ok & 0)) : 0 in
  let _c2c = cli2 >= 0 ? sys_close(cli2 + (_c2s & 0)) : 0 in
  let probe = sys_socket(1 + (_c2c & 0), 2, 0) in
  let fdl = probe == srv ? 0 : 1 in
  let _cp = probe >= 0 ? sys_close(probe) : 0 in
  let pass = (okc == nreq && p99 < 5000 && rec_ok == 1 && neg_ok == 4 && fdl == 0) ? 1 : 0 in
  let _e = ad_emit(out, okc, nreq, p50, p95, p99, mx, rec_ok, neg_ok, fdl, pass) in
  sys_exit((pass == 1 ? 0 : 1) + ((_e + _cp + x) & 0));
