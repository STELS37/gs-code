// std/gsd_sock_loopback.gs — Full bidirectional live zero-libc TCP loopback GSD1 roundtrip
// (accept -> read -> dispatch/ack -> write -> client verify -> close) with microsecond RTT
// measurement (<5ms budget) & fail-closed frame/disconnect negative checks (DET=2/2, zero_libc=1).

effect(mmap) fn gl_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn gl_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

effect(mmap) fn gl_rd32_le(p:int, off:int) -> int =
  gl_ub(p, off) | (gl_ub(p, off + 1) << 8) | (gl_ub(p, off + 2) << 16) | (gl_ub(p, off + 3) << 24);

effect(mmap) fn gl_rd64_le(p:int, off:int) -> int =
  (gl_rd32_le(p, off) & 4294967295) | ((gl_rd32_le(p, off + 4) & 4294967295) << 32);

effect(mmap) fn gl_put_u64_le(buf:int, off:int, v:int) -> int =
  let a0 = gl_wb(buf, off, v & 255) in
  let a1 = gl_wb(a0, off + 1, (v >> 8) & 255) in
  let a2 = gl_wb(a1, off + 2, (v >> 16) & 255) in
  let a3 = gl_wb(a2, off + 3, (v >> 24) & 255) in
  let a4 = gl_wb(a3, off + 4, (v >> 32) & 255) in
  let a5 = gl_wb(a4, off + 5, (v >> 40) & 255) in
  let a6 = gl_wb(a5, off + 6, (v >> 48) & 255) in
  gl_wb(a6, off + 7, (v >> 56) & 255);

effect(mmap) fn gl_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : gl_wb(p, i, 0);

// 127.0.0.1:0 (ephemeral port via getsockname)
effect(mmap) fn gl_init_sa(sa:int) -> int =
  let z0 = iterate(gl_zero_step, 16, sa, 16) in
  let f0 = gl_wb(z0, 0, 2) in
  let a0 = gl_wb(f0, 4, 127) in
  gl_wb(a0, 7, 1);

// Encode 8-byte GSD1 frame + 13-byte "/tmp/gsd.sock" payload (21 bytes total)
effect(mmap) fn gl_build_req(buf:int) -> int =
  let b0 = gl_wb(buf, 0, 71) in
  let b1 = gl_wb(b0, 1, 83) in
  let b2 = gl_wb(b1, 2, 68) in
  let b3 = gl_wb(b2, 3, 49) in
  let b4 = gl_wb(b3, 4, 1) in
  let b5 = gl_wb(b4, 5, 0) in
  let b6 = gl_wb(b5, 6, 0) in
  let b7 = gl_wb(b6, 7, 13) in
  let b8 = gl_wb(b7, 8, 47) in
  let b9 = gl_wb(b8, 9, 116) in
  let b10 = gl_wb(b9, 10, 109) in
  let b11 = gl_wb(b10, 11, 112) in
  let b12 = gl_wb(b11, 12, 47) in
  let b13 = gl_wb(b12, 13, 103) in
  let b14 = gl_wb(b13, 14, 115) in
  let b15 = gl_wb(b14, 15, 100) in
  let b16 = gl_wb(b15, 16, 46) in
  let b17 = gl_wb(b16, 17, 115) in
  let b18 = gl_wb(b17, 18, 111) in
  let b19 = gl_wb(b18, 19, 99) in
  let b20 = gl_wb(b19, 20, 107) in
  (b20 >= 0) ? 21 : 21;

effect(mmap) fn gl_validate_frame(buf:int, n:int) -> int =
  n < 8 ? (0 - 1) :
  (gl_ub(buf, 0) != 71 || gl_ub(buf, 1) != 83 || gl_ub(buf, 2) != 68 || gl_ub(buf, 3) != 49) ? (0 - 1) :
  let plen = (gl_ub(buf, 6) << 8) | gl_ub(buf, 7) in
  (8 + plen > n) ? (0 - 1) : plen;

effect(mmap) fn gl_emit_digits_step(st:int, i:int, buf:int) -> int =
  let v = gl_rd64_le(st, 0) in
  let pos = gl_rd64_le(st, 8) in
  (v == 0 && i > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = gl_wb(buf, 19 - pos, 48 + d) in
  let q = gl_put_u64_le(st, 0, v / 10) in
  let p0 = gl_put_u64_le(q, 8, pos + 1) in
  (wb + p0) >= 0 ? st : st;

effect(mmap, write) fn gl_emit_rtt_line(mem:int, rtt_us:int) -> int =
  let pfx = mem + 3072 in
  let dbuf = mem + 3200 in
  let st = mem + 3328 in
  let a = gl_wb(pfx, 0, 71) in
  let b = gl_wb(a, 1, 83) in
  let c = gl_wb(b, 2, 68) in
  let d = gl_wb(c, 3, 49) in
  let e = gl_wb(d, 4, 95) in
  let f = gl_wb(e, 5, 82) in
  let g = gl_wb(f, 6, 84) in
  let h = gl_wb(g, 7, 84) in
  let i = gl_wb(h, 8, 95) in
  let j = gl_wb(i, 9, 85) in
  let k = gl_wb(j, 10, 83) in
  let l = gl_wb(k, 11, 61) in
  let w1 = sys_write(1, l, 12) in
  let s0 = gl_put_u64_le(st, 0, rtt_us) in
  let s1 = gl_put_u64_le(s0, 8, 0) in
  let run = iterate(gl_emit_digits_step, 20, s1, dbuf) in
  let dlen = gl_rd64_le(run, 8) in
  let nl = gl_wb(dbuf, 20, 10) in
  let w2 = sys_write(1, nl + (20 - dlen), dlen) in
  let w3 = sys_write(1, dbuf + 20, 1) in
  (w1 + w2 + w3) & 0;

effect(mmap, net_tcp, read, write, close, clock_gettime)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sa = gl_init_sa(mem + (argc_dummy & 0)) in
  let req = mem + 256 in
  let rx_srv = mem + 512 in
  let rx_cli = mem + 768 in
  let ts0 = mem + 1024 in
  let ts1 = mem + 1088 in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 1 :
  let rb = sys_bind(srv, sa, 16) in
  rb != 0 ? 2 :
  let len_p = mem + 3584 in
  let l0 = gl_wb(len_p, 0, 16) in
  let rgs = sys_getsockname(srv, sa, l0) in
  rgs != 0 ? 3 :
  let rl = sys_listen(srv, 4) in
  rl != 0 ? 4 :
  let t0r = sys_clock_gettime(1, ts0) in
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? 5 :
  let rc = sys_connect(cli, sa, 16) in
  rc != 0 ? 6 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 7 :
  let req_len = gl_build_req(req) in
  let wn_cli = sys_write(cli, req, req_len) in
  wn_cli != req_len ? 13 :
  let rn_srv = sys_read(acc, rx_srv, 64) in
  let vlen = gl_validate_frame(rx_srv, rn_srv) in
  vlen != 13 ? 8 :
  let ack = gl_wb(rx_srv, 4, gl_ub(rx_srv, 4) | 128) in
  let wn_srv = sys_write(acc, ack, req_len) in
  wn_srv != req_len ? 14 :
  let rn_cli = sys_read(cli, rx_cli, 64) in
  let t1r = sys_clock_gettime(1, ts1) in
  let avlen = gl_validate_frame(rx_cli, rn_cli) in
  (avlen != 13 || gl_ub(rx_cli, 4) != 129 || gl_ub(rx_cli, 8) != 47 || gl_ub(rx_cli, 20) != 107) ? 9 :
  let s0 = gl_rd64_le(ts0, 0) in
  let ns0 = gl_rd64_le(ts0, 8) in
  let s1 = gl_rd64_le(ts1, 0) in
  let ns1 = gl_rd64_le(ts1, 8) in
  let rtt_us = (s1 - s0) * 1000000 + (ns1 - ns0) / 1000 + ((t0r + t1r) & 0) in
  let emit = gl_emit_rtt_line(mem, rtt_us) in
  // NEG 1: corrupted frame magic MUST be rejected
  let bad = gl_wb(rx_cli, 0, 88) in
  gl_validate_frame(bad, req_len) >= 0 ? 10 :
  let cl_a = sys_close(acc) in
  let cl_c = sys_close(cli) in
  let cl_s = sys_close(srv) in
  // NEG 2: dial closed listener port MUST fail closed
  let cli2 = sys_socket(2, 1, 0) in
  let dead = cli2 >= 0 ? sys_connect(cli2, sa, 16) : (0 - 111) in
  let cl_2 = cli2 >= 0 ? sys_close(cli2) : 0 in
  dead >= 0 ? 11 :
  rtt_us >= 5000 ? 12 : (0 + ((emit + cl_a + cl_c + cl_s + cl_2) & 0));
