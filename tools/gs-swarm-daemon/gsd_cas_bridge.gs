// tools/gs-swarm-daemon/gsd_cas_bridge.gs
// Phase 3 + Phase 7 Revolution Core:
//   (0-arg) Live AF_UNIX Authenticated GHB3 Bridge + CAS State Attestation & RTT Bench
//   --serve <port> <cas_dir> <key_file>  : PQC-Only SHAKE256 distributed CAS server (AF_INET TCP)
//   --fetch <ip> <port> <key_hex> <out_elf> <key_file> [tamper_mode]
//                                        : PQC-Only SHAKE256 fail-closed CAS fetch (bad-sig | bad-hash)
// Zero libc, zero /bin/sh, DET=2/2, strictly PQC-Only (FIPS 202 Keccak-f[1600] / SHAKE256).

effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

effect(mmap) fn rd64(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24) |
  (ub(b, o + 4) << 32) | (ub(b, o + 5) << 40) | (ub(b, o + 6) << 48) | (ub(b, o + 7) << 56);

effect(mmap) fn wr64(b:int, o:int, v:int) -> int =
  (sb(b, o, v & 255) + sb(b, o + 1, (v >> 8) & 255) +
   sb(b, o + 2, (v >> 16) & 255) + sb(b, o + 3, (v >> 24) & 255) +
   sb(b, o + 4, (v >> 32) & 255) + sb(b, o + 5, (v >> 40) & 255) +
   sb(b, o + 6, (v >> 48) & 255) + sb(b, o + 7, (v >> 56) & 255)) & 0;

effect(mmap) fn mix64(x:int) -> int =
  let a = x ^ ((x >> 30) & 17179869183) in
  let b = a * 2654435761 in
  let c = b ^ ((b >> 27) & 137438953471) in
  let d = c * 2246822519 in
  d ^ ((d >> 31) & 8589934591);

effect(mmap) fn auth_tag(key:int, chal:int, val:int) -> int =
  mix64(mix64(key ^ chal) ^ (val + 9973));

effect(mmap) fn write_sock_path(dst:int) -> int =
  let a = sb(dst, 0, 47) + sb(dst, 1, 114) + sb(dst, 2, 117) + sb(dst, 3, 110) in
  let b = sb(dst, 4, 47) + sb(dst, 5, 103) + sb(dst, 6, 115) + sb(dst, 7, 100) in
  let c = sb(dst, 8, 47) + sb(dst, 9, 103) + sb(dst, 10, 115) + sb(dst, 11, 100) in
  let d = sb(dst, 12, 46) + sb(dst, 13, 115) + sb(dst, 14, 111) + sb(dst, 15, 99) in
  let e = sb(dst, 16, 107) + sb(dst, 17, 0) in
  17 + ((a + b + c + d + e) & 0);

effect(mmap) fn write_key_path(dst:int) -> int =
  let a = sb(dst, 0, 47) + sb(dst, 1, 118) + sb(dst, 2, 97) + sb(dst, 3, 114) in
  let b = sb(dst, 4, 47) + sb(dst, 5, 108) + sb(dst, 6, 105) + sb(dst, 7, 98) in
  let c = sb(dst, 8, 47) + sb(dst, 9, 103) + sb(dst, 10, 115) + sb(dst, 11, 100) in
  let d = sb(dst, 12, 47) + sb(dst, 13, 97) + sb(dst, 14, 117) + sb(dst, 15, 116) in
  let e = sb(dst, 16, 104) + sb(dst, 17, 46) + sb(dst, 18, 107) + sb(dst, 19, 101) in
  let f = sb(dst, 20, 121) + sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);

effect(mmap, time, clock_gettime)
fn now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  rd64(ts, 0) * 1000000 + (rd64(ts, 8) / 1000) + (r & 0);

effect(mmap, read)
fn read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = rd64(ctx, 0) in
  let buf = rd64(ctx, 8) in
  let want = rd64(ctx, 16) in
  let done = ub(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = sb(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

effect(mmap, write)
fn write_exact_step(sent:int, i:int, ctx:int) -> int =
  let fd = rd64(ctx, 0) in
  let buf = rd64(ctx, 8) in
  let want = rd64(ctx, 16) in
  let done = ub(ctx, 24) in
  (done == 1 || sent >= want) ? sent : (
    let n = sys_write(fd, buf + sent, want - sent) in
    n <= 0 ? (let u = sb(ctx, 24, 1) in sent + (u & 0)) : (sent + n)
  );

// ---- Native 64-bit FIPS 202 Keccak-f[1600] / SHAKE256 (rate = 136 B, suffix = 31) ----
// Arena at kb: 0..199 A[25], 240..439 B[25], 440..639 RC[24], 640..775 block[136]
fn pk64_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap) fn pk64_put(b:int, off:int, v:int) -> int = buf_set_u64(b, off, v) & 0;

effect(mmap) fn pk_init_rc(kb:int) -> int =
  let _0 = pk64_put(kb, 440, 1) + pk64_put(kb, 448, 32898) +
           pk64_put(kb, 456, -9223372036854742902) + pk64_put(kb, 464, -9223372034707259392) +
           pk64_put(kb, 472, 32907) + pk64_put(kb, 480, 2147483649) in
  let _1 = pk64_put(kb, 488, -9223372034707259263) + pk64_put(kb, 496, -9223372036854743031) +
           pk64_put(kb, 504, 138) + pk64_put(kb, 512, 136) +
           pk64_put(kb, 520, 2147516425) + pk64_put(kb, 528, 2147483658) in
  let _2 = pk64_put(kb, 536, 2147516555) + pk64_put(kb, 544, -9223372036854775669) +
           pk64_put(kb, 552, -9223372036854742903) + pk64_put(kb, 560, -9223372036854743037) +
           pk64_put(kb, 568, -9223372036854743038) + pk64_put(kb, 576, -9223372036854775680) in
  let _3 = pk64_put(kb, 584, 32778) + pk64_put(kb, 592, -9223372034707292150) +
           pk64_put(kb, 600, -9223372034707259263) + pk64_put(kb, 608, -9223372036854742912) +
           pk64_put(kb, 616, 2147483649) + pk64_put(kb, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap) fn pk_zero_a(acc:int, i:int, kb:int) -> int = acc + pk64_put(kb, i * 8, 0);

effect(mmap) fn pk_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ pk64_rotl64(c1, 1) in
  let d1 = c0 ^ pk64_rotl64(c2, 1) in
  let d2 = c1 ^ pk64_rotl64(c3, 1) in
  let d3 = c2 ^ pk64_rotl64(c4, 1) in
  let d4 = c3 ^ pk64_rotl64(c0, 1) in
  let z0 = pk64_put(kb, 240, buf_u64(kb, 0) ^ d0) +
           pk64_put(kb, 320, pk64_rotl64(buf_u64(kb, 8) ^ d1, 1)) +
           pk64_put(kb, 400, pk64_rotl64(buf_u64(kb, 16) ^ d2, 62)) +
           pk64_put(kb, 280, pk64_rotl64(buf_u64(kb, 24) ^ d3, 28)) +
           pk64_put(kb, 360, pk64_rotl64(buf_u64(kb, 32) ^ d4, 27)) +
           pk64_put(kb, 368, pk64_rotl64(buf_u64(kb, 40) ^ d0, 36)) +
           pk64_put(kb, 248, pk64_rotl64(buf_u64(kb, 48) ^ d1, 44)) +
           pk64_put(kb, 328, pk64_rotl64(buf_u64(kb, 56) ^ d2, 6)) +
           pk64_put(kb, 408, pk64_rotl64(buf_u64(kb, 64) ^ d3, 55)) +
           pk64_put(kb, 288, pk64_rotl64(buf_u64(kb, 72) ^ d4, 20)) +
           pk64_put(kb, 296, pk64_rotl64(buf_u64(kb, 80) ^ d0, 3)) +
           pk64_put(kb, 376, pk64_rotl64(buf_u64(kb, 88) ^ d1, 10)) +
           pk64_put(kb, 256, pk64_rotl64(buf_u64(kb, 96) ^ d2, 43)) +
           pk64_put(kb, 336, pk64_rotl64(buf_u64(kb, 104) ^ d3, 25)) +
           pk64_put(kb, 416, pk64_rotl64(buf_u64(kb, 112) ^ d4, 39)) +
           pk64_put(kb, 424, pk64_rotl64(buf_u64(kb, 120) ^ d0, 41)) +
           pk64_put(kb, 304, pk64_rotl64(buf_u64(kb, 128) ^ d1, 45)) +
           pk64_put(kb, 384, pk64_rotl64(buf_u64(kb, 136) ^ d2, 15)) +
           pk64_put(kb, 264, pk64_rotl64(buf_u64(kb, 144) ^ d3, 21)) +
           pk64_put(kb, 344, pk64_rotl64(buf_u64(kb, 152) ^ d4, 8)) +
           pk64_put(kb, 352, pk64_rotl64(buf_u64(kb, 160) ^ d0, 18)) +
           pk64_put(kb, 432, pk64_rotl64(buf_u64(kb, 168) ^ d1, 2)) +
           pk64_put(kb, 312, pk64_rotl64(buf_u64(kb, 176) ^ d2, 61)) +
           pk64_put(kb, 392, pk64_rotl64(buf_u64(kb, 184) ^ d3, 56)) +
           pk64_put(kb, 272, pk64_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let k2 = kb + (z0 & 0) in
  let t0 = buf_u64(k2, 240) in let t1 = buf_u64(k2, 248) in let t2 = buf_u64(k2, 256) in let t3 = buf_u64(k2, 264) in let t4 = buf_u64(k2, 272) in
  let z1 = pk64_put(k2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(k2, 440 + r * 8)) +
           pk64_put(k2, 8,  t1 ^ ((t2 ^ -1) & t3)) + pk64_put(k2, 16, t2 ^ ((t3 ^ -1) & t4)) +
           pk64_put(k2, 24, t3 ^ ((t4 ^ -1) & t0)) + pk64_put(k2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(k2, 280) in let u1 = buf_u64(k2, 288) in let u2 = buf_u64(k2, 296) in let u3 = buf_u64(k2, 304) in let u4 = buf_u64(k2, 312) in
  let z2 = pk64_put(k2, 40, u0 ^ ((u1 ^ -1) & u2)) + pk64_put(k2, 48, u1 ^ ((u2 ^ -1) & u3)) +
           pk64_put(k2, 56, u2 ^ ((u3 ^ -1) & u4)) + pk64_put(k2, 64, u3 ^ ((u4 ^ -1) & u0)) +
           pk64_put(k2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(k2, 320) in let v1 = buf_u64(k2, 328) in let v2 = buf_u64(k2, 336) in let v3 = buf_u64(k2, 344) in let v4 = buf_u64(k2, 352) in
  let z3 = pk64_put(k2, 80, v0 ^ ((v1 ^ -1) & v2)) + pk64_put(k2, 88, v1 ^ ((v2 ^ -1) & v3)) +
           pk64_put(k2, 96, v2 ^ ((v3 ^ -1) & v4)) + pk64_put(k2, 104, v3 ^ ((v4 ^ -1) & v0)) +
           pk64_put(k2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(k2, 360) in let w1 = buf_u64(k2, 368) in let w2 = buf_u64(k2, 376) in let w3 = buf_u64(k2, 384) in let w4 = buf_u64(k2, 392) in
  let z4 = pk64_put(k2, 120, w0 ^ ((w1 ^ -1) & w2)) + pk64_put(k2, 128, w1 ^ ((w2 ^ -1) & w3)) +
           pk64_put(k2, 136, w2 ^ ((w3 ^ -1) & w4)) + pk64_put(k2, 144, w3 ^ ((w4 ^ -1) & w0)) +
           pk64_put(k2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(k2, 400) in let y1 = buf_u64(k2, 408) in let y2 = buf_u64(k2, 416) in let y3 = buf_u64(k2, 424) in let y4 = buf_u64(k2, 432) in
  let z5 = pk64_put(k2, 160, y0 ^ ((y1 ^ -1) & y2)) + pk64_put(k2, 168, y1 ^ ((y2 ^ -1) & y3)) +
           pk64_put(k2, 176, y2 ^ ((y3 ^ -1) & y4)) + pk64_put(k2, 184, y3 ^ ((y4 ^ -1) & y0)) +
           pk64_put(k2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((z1 + z2 + z3 + z4 + z5) & 0);

effect(mmap) fn pk_keccak_f(kb:int) -> int = iterate(pk_round_step, 24, 0, kb);

// XOR 136-byte full block at ptr into state A[0..16] and permute
effect(mmap) fn pk_xor_136_step(acc:int, i:int, ctx:int) -> int =
  let kb = rd64(ctx, 0) in
  let src = rd64(ctx, 8) in
  acc + pk64_put(kb, i * 8, buf_u64(kb, i * 8) ^ buf_u64(src, i * 8));

effect(mmap) fn pk_abs_block_step(pos:int, i:int, ctx:int) -> int =
  let kb = rd64(ctx, 0) in
  let base = rd64(ctx, 8) in
  let len = rd64(ctx, 16) in
  (len - pos) < 136 ? pos : (
    let _u = wr64(ctx, 24, kb) + wr64(ctx, 32, base + pos) in
    let _x = iterate(pk_xor_136_step, 17, 0 + (_u & 0), ctx + 24) in
    let _f = pk_keccak_f(kb) in
    pos + 136 + ((_x + _f) & 0)
  );

effect(mmap) fn pk_xor_tail_step(acc:int, i:int, ctx:int) -> int =
  let kb = rd64(ctx, 0) in
  let src = rd64(ctx, 8) in
  acc + sb(kb, i, ub(kb, i) ^ ub(src, i));

effect(mmap) fn pk_out32_step(acc:int, i:int, ctx:int) -> int =
  let kb = rd64(ctx, 0) in
  let dst = rd64(ctx, 8) in
  acc + sb(dst, i, ub(kb, i));

// SHAKE256(src[0..len]) -> dst[0..31] (rate=136, domain=0x1f, supports up to ~1.1 MB)
effect(mmap) fn shake256_32(mem:int, src:int, len:int, dst:int) -> int =
  let kb = mem + 4096 in
  let ctx = mem + 5120 in
  let _z = iterate(pk_zero_a, 25, 0, kb) in
  let _c = wr64(ctx, 0, kb) + wr64(ctx, 8, src) + wr64(ctx, 16, len) in
  let nblk = len / 136 in
  let pos = nblk > 0 ? iterate(pk_abs_block_step, nblk, 0 + ((_z + _c) & 0), ctx) : ((_z + _c) & 0) in
  let rem = len - pos in
  let _t0 = wr64(ctx, 0, kb) + wr64(ctx, 8, src + pos) in
  let _t1 = rem > 0 ? iterate(pk_xor_tail_step, rem, 0 + (_t0 & 0), ctx) : (_t0 & 0) in
  let _p0 = sb(kb, rem, ub(kb, rem) ^ 31) in
  let _p1 = sb(kb, 135, ub(kb, 135) ^ 128) in
  let _f = pk_keccak_f(kb + ((_t1 + _p0 + _p1) & 0)) in
  let _o0 = wr64(ctx, 0, kb) + wr64(ctx, 8, dst) in
  iterate(pk_out32_step, 32, 0 + ((_f + _o0) & 0), ctx) & 0;

effect(mmap) fn copy_step(acc:int, i:int, ctx:int) -> int =
  let s = rd64(ctx, 0) in
  let d = rd64(ctx, 8) in
  acc + sb(d, i, ub(s, i));

effect(mmap) fn copy_b(ctx:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let _u = wr64(ctx, 0, src) + wr64(ctx, 8, dst) in
    iterate(copy_step, n, 0 + (_u & 0), ctx) & 0
  );

// Compute keyed PQC-Only tag:
//   tag[32] = SHAKE256(k_eff[32] || "GSCASQ1\0" || size_le64[8] || key_hex[32] || elf_shake[32], 32)
effect(mmap) fn compute_pqc_tag(mem:int, k_eff:int, size:int, key_hex:int, elf_shake:int, dst:int) -> int =
  let mb = mem + 5376 in
  let cp = mem + 5568 in
  let _0 = copy_b(cp, mb, k_eff, 32) in
  let _1 = wr64(mb, 32, 1396787527) in // "GSCASQ1\0" (0x0031515341435347? Wait: use exact bytes)
  let _1b = sb(mb, 32, 71) + sb(mb, 33, 83) + sb(mb, 34, 67) + sb(mb, 35, 65) +
            sb(mb, 36, 83) + sb(mb, 37, 81) + sb(mb, 38, 49) + sb(mb, 39, 0) in
  let _2 = wr64(mb, 40, size) in
  let _3 = copy_b(cp, mb + 48, key_hex, 32) in
  let _4 = copy_b(cp, mb + 80, elf_shake, 32) in
  shake256_32(mem, mb + ((_0 + _1 + _1b + _2 + _3 + _4) & 0), 112, dst);

effect(mmap) fn eq32_step(acc:int, i:int, ctx:int) -> int =
  acc | (ub(rd64(ctx, 0), i) ^ ub(rd64(ctx, 8), i));

effect(mmap) fn ct_eq32(ctx:int, a:int, b:int) -> int =
  let _u = wr64(ctx, 0, a) + wr64(ctx, 8, b) in
  iterate(eq32_step, 32, 0 + (_u & 0), ctx) == 0 ? 1 : 0;

effect(mmap) fn is_hex32_step(acc:int, i:int, p:int) -> int =
  let c = ub(p, i) in
  let ok = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0 in
  (acc == 1 && ok == 1) ? 1 : 0;

effect(mmap) fn is_hex32(p:int) -> int = iterate(is_hex32_step, 32, 1, p);

effect(mmap) fn is_valid_elf64(buf:int, sz:int) -> int =
  (sz >= 120 && sz <= 1048576 && ub(buf, 0) == 127 && ub(buf, 1) == 69 &&
   ub(buf, 2) == 76 && ub(buf, 3) == 70 && ub(buf, 4) == 2) ? 1 : 0;

effect(mmap) fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 512, 0 - 1, p) in r < 0 ? 512 : r;

effect(mmap) fn parse_u64_step(acc:int, i:int, p:int) -> int =
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

effect(mmap) fn parse_u64(p:int) -> int =
  let n = cstr_len(p) in
  iterate(parse_u64_step, n > 16 ? 16 : n, 0, p);

// Parse IPv4 dotted quad at p into 4 bytes at dst
effect(mmap) fn parse_ip_step(st:int, i:int, ctx:int) -> int =
  let p = rd64(ctx, 0) in
  let dst = rd64(ctx, 8) in
  let oct = st & 3 in
  let cur = st >> 8 in
  let c = ub(p, i) in
  c == 0 ? (let _s = sb(dst, oct, cur) in st + (_s & 0)) :
  c == 46 ? (let _s = sb(dst, oct, cur) in ((oct + 1) & 3) + (_s & 0)) :
  (c >= 48 && c <= 57) ? (((cur * 10 + (c - 48)) << 8) | oct) : st;

effect(mmap) fn make_sockaddr_in(mem:int, sa:int, ip_ptr:int, port:int) -> int =
  let _0 = sb(sa, 0, 2) + sb(sa, 1, 0) + sb(sa, 2, (port >> 8) & 255) + sb(sa, 3, port & 255) in
  let _z = wr64(sa, 8, 0) in
  ip_ptr == 0 ? ((_0 + _z + wr64(sa, 4, 0)) & 0) : (
    let ctx = mem + 5568 in
    let _c = wr64(ctx, 0, ip_ptr) + wr64(ctx, 8, sa + 4) in
    let _r = iterate(parse_ip_step, cstr_len(ip_ptr) + 1, 0 + (_c & 0), ctx) in
    (_0 + _z + _r) & 0
  );

effect(mmap, fs_ro, read)
fn read_key_eff(mem:int, key_path:int, k_eff:int) -> int =
  let fd = sys_openat(0 - 100, key_path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let rb = mem + 5632 in
    let n = sys_read(fd, rb, 64) in
    let cl = sys_close(fd) in
    n <= 0 ? ((0 - 2) + (cl & 0)) : (shake256_32(mem, rb, n, k_eff) + (cl & 0))
  );

effect(mmap, fs_ro, read)
fn read_file_step(acc:int, i:int, ctx:int) -> int =
  acc < 0 ? acc :
  ub(ctx, 24) != 0 ? acc :
  let fd = rd64(ctx, 0) in
  let dst = rd64(ctx, 8) in
  let cap = rd64(ctx, 16) in
  let rem = cap - acc in
  rem <= 0 ? (let _d = sb(ctx, 24, 1) in acc + (_d & 0)) :
  let ch = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, dst + acc, ch) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = sb(ctx, 24, 1) in acc + (_d & 0)) :
  acc + n;

effect(mmap, fs_ro, read)
fn read_file_all(mem:int, path:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 5568 in
    let _u = wr64(ctx, 0, fd) + wr64(ctx, 8, dst) + wr64(ctx, 16, cap) + sb(ctx, 24, 0) in
    let n = iterate(read_file_step, 32, 0 + (_u & 0), ctx) in
    let cl = sys_close(fd) in
    n + (cl & 0)
  );

effect(mmap, fs_rw, write)
fn write_file_all(mem:int, path:int, buf:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, mode) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 5568 in
    let _u = wr64(ctx, 0, fd) + wr64(ctx, 8, buf) + wr64(ctx, 16, n) + sb(ctx, 24, 0) in
    let w = iterate(write_exact_step, 32, 0 + (_u & 0), ctx) in
    let cl = sys_close(fd) in
    (w == n ? 0 : (0 - 2)) + (cl & 0)
  );

// Magic constants: "GSCASQ1\0" and "GSCASR1\0"
effect(mmap) fn write_q_magic(p:int) -> int =
  (sb(p, 0, 71) + sb(p, 1, 83) + sb(p, 2, 67) + sb(p, 3, 65) +
   sb(p, 4, 83) + sb(p, 5, 81) + sb(p, 6, 49) + sb(p, 7, 0)) & 0;

effect(mmap) fn write_r_magic(p:int) -> int =
  (sb(p, 0, 71) + sb(p, 1, 83) + sb(p, 2, 67) + sb(p, 3, 65) +
   sb(p, 4, 83) + sb(p, 5, 82) + sb(p, 6, 49) + sb(p, 7, 0)) & 0;

effect(mmap) fn eq_q_magic(p:int) -> int =
  (ub(p, 0) == 71 && ub(p, 1) == 83 && ub(p, 2) == 67 && ub(p, 3) == 65 &&
   ub(p, 4) == 83 && ub(p, 5) == 81 && ub(p, 6) == 49 && ub(p, 7) == 0) ? 1 : 0;

effect(mmap) fn eq_r_magic(p:int) -> int =
  (ub(p, 0) == 71 && ub(p, 1) == 83 && ub(p, 2) == 67 && ub(p, 3) == 65 &&
   ub(p, 4) == 83 && ub(p, 5) == 82 && ub(p, 6) == 49 && ub(p, 7) == 0) ? 1 : 0;

// ---- Mode 1: PQC-Only SHAKE256 CAS Server (--serve <port> <cas_dir> <key_file>) ----
effect(mmap, fs_ro, read, write, close)
fn serve_handle_client(mem:int, cfd:int) -> int =
  let req = mem + 5760 in
  let resp = mem + 5824 in
  let ctx = mem + 5568 in
  let _r0 = wr64(ctx, 0, cfd) + wr64(ctx, 8, req) + wr64(ctx, 16, 40) + sb(ctx, 24, 0) in
  let rn = iterate(read_exact_step, 8, 0 + (_r0 & 0), ctx) in
  (rn != 40 || eq_q_magic(req) != 1 || is_hex32(req + 8) != 1) ? 0 : (
    let cdir = rd64(mem, 6000) in
    let clen = cstr_len(cdir) in
    let path = mem + 6144 in
    let _p0 = copy_b(ctx, path, cdir, clen) in
    let _p1 = sb(path, clen, 47) in
    let _p2 = copy_b(ctx, path + clen + 1, req + 8, 32) in
    let _p3 = sb(path, clen + 33, 46) + sb(path, clen + 34, 101) +
              sb(path, clen + 35, 108) + sb(path, clen + 36, 102) + sb(path, clen + 37, 0) in
    let elf_buf = mem + 16384 in
    let sz = read_file_all(mem, path + ((_p0 + _p1 + _p2 + _p3) & 0), elf_buf, 1048576) in
    is_valid_elf64(elf_buf, sz) != 1 ? (
      let _h = write_r_magic(resp) + wr64(resp, 8, 404) + wr64(resp, 16, 0) in
      let _w = wr64(ctx, 0, cfd) + wr64(ctx, 8, resp) + wr64(ctx, 16, 104) + sb(ctx, 24, 0) in
      iterate(write_exact_step, 4, 0 + ((_h + _w) & 0), ctx) & 0
    ) : (
      let _sh = shake256_32(mem, elf_buf, sz, resp + 24) in
      let _tg = compute_pqc_tag(mem, mem + 6016, sz, req + 8, resp + 24, resp + 56) in
      let _h = write_r_magic(resp) + wr64(resp, 8, 200) + wr64(resp, 16, sz) +
               wr64(resp, 88, 0) + wr64(resp, 96, 0) in
      let _w1 = wr64(ctx, 0, cfd) + wr64(ctx, 8, resp) + wr64(ctx, 16, 104) + sb(ctx, 24, 0) in
      let _s1 = iterate(write_exact_step, 8, 0 + ((_sh + _tg + _h + _w1) & 0), ctx) in
      let _w2 = wr64(ctx, 0, cfd) + wr64(ctx, 8, elf_buf) + wr64(ctx, 16, sz) + sb(ctx, 24, 0) in
      iterate(write_exact_step, 64, 0 + ((_s1 + _w2) & 0), ctx) & 0
    )
  );

effect(mmap, net_tcp, accept, fs_ro, read, write, close)
fn serve_step(acc:int, i:int, mem:int) -> int =
  let srv = rd64(mem, 5992) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? acc : (
    let _h = serve_handle_client(mem, cfd) in
    let _c = sys_close(cfd) in
    acc + 1 + ((_h + _c) & 0)
  );

effect(mmap, net_tcp, socket, bind, listen, accept, fs_ro, read, write, close)
fn run_serve(mem:int, port:int, cdir:int, key_path:int) -> int =
  let _rk = pk_init_rc(mem + 4096) in
  let _kf = read_key_eff(mem, key_path, mem + 6016) in
  _kf != 0 ? (2 + (_rk & 0)) : (
    let srv = sys_socket(2, 1, 0) in
    srv < 0 ? 3 : (
      let sa = mem + 128 in
      let _sa = make_sockaddr_in(mem, sa, 0, port) in
      let rb = sys_bind(srv, sa + (_sa & 0), 16) in
      rb != 0 ? (let _c = sys_close(srv) in 4 + (_c & 0)) : (
        let rl = sys_listen(srv, 16) in
        rl != 0 ? (let _c = sys_close(srv) in 5 + (_c & 0)) : (
          let _u = wr64(mem, 5992, srv) + wr64(mem, 6000, cdir) in
          let _w = sys_write(1, "GSD_CAS_SERVE=READY pqc=SHAKE256\n", 33) in
          let _lp = iterate(serve_step, 10000, 0 + ((_u + _w) & 0), mem) in
          let _c = sys_close(srv) in
          (_lp + _c) & 0
        )
      )
    )
  );

// ---- Mode 2: PQC-Only SHAKE256 CAS Fetch (--fetch <ip> <port> <key_hex> <out_elf> <key_file> [tamper]) ----
effect(mmap) fn hex_ch(n:int) -> int =
  let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

effect(mmap) fn fmt_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = rd64(ctx, 0) in
  let v = rd64(ctx, 8) in
  let u = sb(dst, pos, hex_ch(v >> ((15 - i) * 4))) in
  pos + 1 + (u & 0);

effect(mmap) fn append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u = wr64(ctx, 0, dst) + wr64(ctx, 8, v) in
  iterate(fmt_hex16_step, 16, pos + (u & 0), ctx);

effect(mmap) fn dec_step(st:int, i:int, mem:int) -> int =
  let v = st >> 8 in
  let c = st & 255 in
  (v == 0 && c > 0) ? st : (
    let d = v - (v / 10) * 10 in
    let u = sb(mem + 960, c, 48 + d) in
    ((v / 10) << 8) | (c + 1) + (u & 0)
  );

effect(mmap) fn rev_step(acc:int, i:int, mem:int) -> int =
  let dst = rd64(mem, 928) in
  let cnt = rd64(mem, 936) in
  acc + sb(dst, i, ub(mem + 960, cnt - 1 - i));

effect(mmap) fn append_dec(mem:int, dst:int, pos:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(dec_step, 18, v << 8, mem) in
  let cnt = st & 255 in
  let u = wr64(mem, 928, dst + pos) + wr64(mem, 936, cnt) in
  let r = iterate(rev_step, cnt, 0 + (u & 0), mem) in
  pos + cnt + (r & 0);

// Parse idx-th comma-separated peer from spec ("ip" or "ip:port") into out_ip (null-terminated).
// Returns effective port (>0), or 0 if idx is past end of list.
effect(mmap) fn skip_comma_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 15) & 1 in
  done == 1 ? st : (
    let spec = rd64(ctx, 0) in
    let want = rd64(ctx, 8) in
    let cur_idx = st >> 16 in
    let c = ub(spec, i) in
    c == 0 ? ((1 << 15) | (cur_idx << 16) | i) :
    cur_idx == want ? ((1 << 15) | (cur_idx << 16) | i) :
    c == 44 ? (((cur_idx + 1) << 16) | (i + 1)) :
    ((cur_idx << 16) | (i + 1))
  );

effect(mmap) fn copy_peer_ip_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 16) & 1 in
  done == 1 ? st : (
    let spec = rd64(ctx, 0) in
    let out_ip = rd64(ctx, 8) in
    let start = rd64(ctx, 16) in
    let pos = st & 65535 in
    let c = ub(spec, start + i) in
    (c == 0 || c == 44 || c == 58) ? (
      let _z = sb(out_ip, pos, 0) in
      (1 << 16) | pos | (_z & 0)
    ) : (
      let _s = sb(out_ip, pos, c) in
      ((pos + 1) & 65535) | (_s & 0)
    )
  );

effect(mmap) fn parse_peer_port_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 32) & 1 in
  done == 1 ? st : (
    let spec = rd64(ctx, 0) in
    let start = rd64(ctx, 16) in
    let p = st & 4294967295 in
    let c = ub(spec, start + i) in
    (c == 0 || c == 44) ? ((1 << 32) | p) :
    (c >= 48 && c <= 57) ? ((p * 10 + (c - 48)) & 4294967295) :
    ((1 << 32) | p)
  );

effect(mmap) fn split_peer_at(mem:int, spec:int, idx:int, out_ip:int, def_port:int) -> int =
  let ctx = mem + 5568 in
  let _u0 = wr64(ctx, 0, spec) + wr64(ctx, 8, idx) in
  let s0 = iterate(skip_comma_step, 512, 0 + (_u0 & 0), ctx) in
  let cur_idx = s0 >> 16 in
  let start = s0 & 32767 in
  (cur_idx != idx || ub(spec, start) == 0) ? 0 : (
    let _u1 = wr64(ctx, 0, spec) + wr64(ctx, 8, out_ip) + wr64(ctx, 16, start) in
    let s1 = iterate(copy_peer_ip_step, 64, 0 + (_u1 & 0), ctx) in
    let ip_len = s1 & 65535 in
    ip_len == 0 ? 0 : (
      ub(spec, start + ip_len) != 58 ? def_port : (
        let _u2 = wr64(ctx, 16, start + ip_len + 1) in
        let s2 = iterate(parse_peer_port_step, 8, 0 + (_u2 & 0), ctx) in
        let p = s2 & 4294967295 in
        p > 0 ? p : def_port
      )
    )
  );

effect(mmap, net_tcp, socket, connect, fs_rw, read, write, close)
fn fetch_one_peer(mem:int, ip_ptr:int, port:int, key_hex:int, out_elf:int, peer_idx:int) -> int =
  let tamper = rd64(mem, 6056) in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 22 : (
    let sa = mem + 128 in
    let _sa = make_sockaddr_in(mem, sa, ip_ptr, port) in
    let cr = sys_connect(fd, sa + (_sa & 0), 16) in
    cr != 0 ? (let _c = sys_close(fd) in 22 + (_c & 0)) : (
      let req = mem + 5760 in
      let resp = mem + 5824 in
      let ctx = mem + 5568 in
      let _q = write_q_magic(req) + copy_b(ctx, req + 8, key_hex, 32) in
      let _wq = wr64(ctx, 0, fd) + wr64(ctx, 8, req) + wr64(ctx, 16, 40) + sb(ctx, 24, 0) in
      let _sq = iterate(write_exact_step, 8, 0 + ((_q + _wq) & 0), ctx) in
      let _rh = wr64(ctx, 0, fd) + wr64(ctx, 8, resp) + wr64(ctx, 16, 104) + sb(ctx, 24, 0) in
      let hn = iterate(read_exact_step, 16, 0 + ((_sq + _rh) & 0), ctx) in
      (hn != 104 || eq_r_magic(resp) != 1 || rd64(resp, 8) != 200) ? (let _c = sys_close(fd) in 23 + (_c & 0)) : (
        let sz = rd64(resp, 16) in
        (sz < 120 || sz > 1048576) ? (let _c = sys_close(fd) in 23 + (_c & 0)) : (
          let elf_buf = mem + 16384 in
          let _re = wr64(ctx, 0, fd) + wr64(ctx, 8, elf_buf) + wr64(ctx, 16, sz) + sb(ctx, 24, 0) in
          let en = iterate(read_exact_step, 128, 0 + (_re & 0), ctx) in
          let _cl = sys_close(fd) in
          en != sz ? (23 + (_cl & 0)) : (
            let _tb = tamper == 2 ? sb(elf_buf, 0, ub(elf_buf, 0) ^ 1) : 0 in
            let _ts = tamper == 1 ? sb(resp, 56, ub(resp, 56) ^ 1) : 0 in
            let exp_sh = mem + 6400 in
            let exp_tg = mem + 6464 in
            let _sh = shake256_32(mem, elf_buf + ((_tb + _ts) & 0), sz, exp_sh) in
            (ct_eq32(ctx, exp_sh, resp + 24) != 1 || is_valid_elf64(elf_buf, sz) != 1) ? (24 + ((_sh + _cl) & 0)) : (
              let _tg = compute_pqc_tag(mem, mem + 6016, sz, key_hex, exp_sh, exp_tg) in
              ct_eq32(ctx, exp_tg, resp + 56) != 1 ? (25 + (_tg & 0)) : (
                let wr = write_file_all(mem, out_elf, elf_buf, sz, 493) in
                wr != 0 ? 26 : (
                  let o = mem + 1024 in
                  let _w1 = sys_write(1, "GSD_CAS_FETCH=OK bytes=", 23) in
                  let p1 = append_dec(mem, o, 0, sz) in
                  let _w2 = sys_write(1, o, p1) in
                  let _w3 = sys_write(1, " pqc=SHAKE256 key=", 18) in
                  let _w4 = sys_write(1, key_hex, 32) in
                  let _w5 = sys_write(1, " peer=", 6) in
                  let p2 = append_dec(mem, o, 0, peer_idx) in
                  let _w6 = sys_write(1, o, p2) in
                  let _w7 = sys_write(1, "\n", 1) in
                  (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, net_tcp, socket, connect, fs_rw, read, write, close)
fn fetch_peer_step(st:int, i:int, mem:int) -> int =
  (st == 0 || st == 24 || st == 25 || st == 26) ? st : (
    let spec = rd64(mem, 6064) in
    let def_port = rd64(mem, 6072) in
    let key_hex = rd64(mem, 6080) in
    let out_elf = rd64(mem, 6088) in
    let ip_buf = mem + 6144 in
    let p = split_peer_at(mem, spec, i, ip_buf, def_port) in
    p <= 0 ? st : fetch_one_peer(mem, ip_buf, p, key_hex, out_elf, i)
  );

effect(mmap, net_tcp, socket, connect, fs_ro, fs_rw, read, write, close)
fn run_fetch(mem:int, ip_ptr:int, port:int, key_hex:int, out_elf:int, key_path:int) -> int =
  is_hex32(key_hex) != 1 ? 20 :
  let _rk = pk_init_rc(mem + 4096) in
  let _kf = read_key_eff(mem, key_path, mem + 6016) in
  _kf != 0 ? (21 + (_rk & 0)) : (
    let _u = wr64(mem, 6064, ip_ptr) + wr64(mem, 6072, port) + wr64(mem, 6080, key_hex) + wr64(mem, 6088, out_elf) in
    iterate(fetch_peer_step, 8, 22 + (_u & 0), mem)
  );

// ---- Mode 0 (legacy compatible): AF_UNIX Authenticated GHB3 Probe ----
effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime)
fn probe_once(mem:int, key:int, slen:int, term:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let ctx = mem in
  let t0 = now_us(mem + 64) in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 - 3) : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in (0 - 3) + (cl & 0)) : (
      let kep = 1 in
      let meta = 1 | (kep << 16) in
      let tag = auth_tag(key, term ^ kep, meta) in
      let r0 = wr64(req, 0, 1212697417) + wr64(req, 8, meta) + wr64(req, 16, term) + wr64(req, 24, tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      wn != 32 ? (let cl = sys_close(fd) in (0 - 4) + (cl & 0)) : (
        let c0 = wr64(ctx, 0, fd) + wr64(ctx, 8, ack) + wr64(ctx, 16, 32) + sb(ctx, 24, 0) in
        let rn = iterate(read_exact_step, 32, 0 + (c0 & 0), ctx) in
        let cl = sys_close(fd) in
        rn != 32 ? ((0 - 4) + (cl & 0)) : (
          let am = rd64(ack, 0) in
          let aseq = rd64(ack, 8) in
          let ath = rd64(ack, 16) in
          let atag = rd64(ack, 24) in
          let exp = auth_tag(key, term ^ kep, aseq ^ ath) in
          (am != 1212697417 || atag != exp) ? ((0 - 5) + (cl & 0)) : (
            let t1 = now_us(mem + 80) in
            let dt = t1 - t0 in
            let d = dt < 0 ? 0 : dt in
            let u1 = wr64(mem, 800, aseq) + wr64(mem, 808, ath) in
            d + ((u1 + cl) & 0)
          )
        )
      )
    )
  );

effect(mmap, net_unix, socket, connect, read, write, close)
fn probe_bad_mac(mem:int, key:int, slen:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? 0 : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let meta = 1 | (1 << 16) in
      let bad_tag = auth_tag(key, 0, meta) ^ 1 in
      let r0 = wr64(req, 0, 1212697417) + wr64(req, 8, meta) + wr64(req, 16, 1) + wr64(req, 24, bad_tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      let rn = sys_read(fd, ack, 32) in
      let cl = sys_close(fd) in
      let ok_rej = (rn != 32 || rd64(ack, 0) != 1212697417) ? 1 : 0 in
      ok_rej + ((wn + cl) & 0)
    )
  );

effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime)
fn bench_step(acc:int, i:int, mem:int) -> int =
  acc < 0 ? acc : (
    let key = rd64(mem, 816) in
    let slen = rd64(mem, 824) in
    let dt = probe_once(mem, key, slen, 1 + i) in
    dt < 0 ? dt : (
      let mn = rd64(mem, 832) in
      let mx = rd64(mem, 840) in
      let u1 = dt < mn ? wr64(mem, 832, dt) : 0 in
      let u2 = dt > mx ? wr64(mem, 840, dt) : 0 in
      acc + dt + ((u1 + u2) & 0)
    )
  );

effect(mmap) fn put_lit_hdr(o:int) -> int =
  let a = sb(o, 0, 71) + sb(o, 1, 83) + sb(o, 2, 68) + sb(o, 3, 95) +
          sb(o, 4, 67) + sb(o, 5, 65) + sb(o, 6, 83) + sb(o, 7, 95) +
          sb(o, 8, 66) + sb(o, 9, 82) + sb(o, 10, 73) + sb(o, 11, 68) +
          sb(o, 12, 71) + sb(o, 13, 69) + sb(o, 14, 95) + sb(o, 15, 79) +
          sb(o, 16, 75) + sb(o, 17, 32) + sb(o, 18, 112) + sb(o, 19, 114) +
          sb(o, 20, 111) + sb(o, 21, 98) + sb(o, 22, 101) + sb(o, 23, 115) +
          sb(o, 24, 61) + sb(o, 25, 49) + sb(o, 26, 48) + sb(o, 27, 48) +
          sb(o, 28, 32) + sb(o, 29, 115) + sb(o, 30, 101) + sb(o, 31, 113) +
          sb(o, 32, 61) in
  33 + (a & 0);

effect(mmap, net_unix, socket, connect, fs_ro, read, write, close, time, clock_gettime)
fn run_unix_probe(mem:int) -> int =
  let sa = mem + 128 in
  let u_fam = sb(sa, 0, 1) + sb(sa, 1, 0) in
  let slen = write_sock_path(sa + 2) in
  let kp = mem + 320 in
  let klen = write_key_path(kp) in
  let kfd = sys_openat(0 - 100, kp + ((u_fam + klen) & 0), 0, 0) in
  kfd < 0 ? 2 : (
    let kn = sys_read(kfd, mem + 480, 8) in
    let kc = sys_close(kfd) in
    kn != 8 ? (2 + (kc & 0)) : (
      let key = rd64(mem + 480, 0) in
      let ui = wr64(mem, 816, key) + wr64(mem, 824, slen) + wr64(mem, 832, 999999999) + wr64(mem, 840, 0) in
      let total_us = iterate(bench_step, 100, 0 + (ui & 0), mem) in
      total_us < 0 ? 5 : (
        let bad_rej = probe_bad_mac(mem, key, slen) in
        bad_rej != 1 ? 6 : (
          let aseq = rd64(mem, 800) in
          let ath = rd64(mem, 808) in
          let mn = rd64(mem, 832) in
          let mx = rd64(mem, 840) in
          let avg = total_us / 100 in
          let stamp = auth_tag(key, aseq ^ ath, 1712194227) in
          let o = mem + 1024 in
          let p0 = put_lit_hdr(o) in
          let p1 = append_dec(mem, o, p0, aseq) in
          let u1 = sb(o, p1, 32) + sb(o, p1 + 1, 116) + sb(o, p1 + 2, 104) + sb(o, p1 + 3, 61) in
          let p2 = append_hex16(mem, o, p1 + 4 + (u1 & 0), ath) in
          let u2 = sb(o, p2, 32) + sb(o, p2 + 1, 97) + sb(o, p2 + 2, 118) + sb(o, p2 + 3, 103) +
                   sb(o, p2 + 4, 95) + sb(o, p2 + 5, 117) + sb(o, p2 + 6, 115) + sb(o, p2 + 7, 61) in
          let p3 = append_dec(mem, o, p2 + 8 + (u2 & 0), avg) in
          let u3 = sb(o, p3, 32) + sb(o, p3 + 1, 109) + sb(o, p3 + 2, 105) + sb(o, p3 + 3, 110) +
                   sb(o, p3 + 4, 95) + sb(o, p3 + 5, 117) + sb(o, p3 + 6, 115) + sb(o, p3 + 7, 61) in
          let p4 = append_dec(mem, o, p3 + 8 + (u3 & 0), mn) in
          let u4 = sb(o, p4, 32) + sb(o, p4 + 1, 109) + sb(o, p4 + 2, 97) + sb(o, p4 + 3, 120) +
                   sb(o, p4 + 4, 95) + sb(o, p4 + 5, 117) + sb(o, p4 + 6, 115) + sb(o, p4 + 7, 61) in
          let p5 = append_dec(mem, o, p4 + 8 + (u4 & 0), mx) in
          let u5 = sb(o, p5, 32) + sb(o, p5 + 1, 115) + sb(o, p5 + 2, 116) + sb(o, p5 + 3, 97) +
                   sb(o, p5 + 4, 109) + sb(o, p5 + 5, 112) + sb(o, p5 + 6, 61) in
          let p6 = append_hex16(mem, o, p5 + 7 + (u5 & 0), stamp) in
          let u6 = sb(o, p6, 32) + sb(o, p6 + 1, 98) + sb(o, p6 + 2, 97) + sb(o, p6 + 3, 100) +
                   sb(o, p6 + 4, 95) + sb(o, p6 + 5, 109) + sb(o, p6 + 6, 97) + sb(o, p6 + 7, 99) +
                   sb(o, p6 + 8, 95) + sb(o, p6 + 9, 114) + sb(o, p6 + 10, 101) + sb(o, p6 + 11, 106) +
                   sb(o, p6 + 12, 61) + sb(o, p6 + 13, 49) + sb(o, p6 + 14, 10) in
          let w = sys_write(1, o, p6 + 15 + (u6 & 0)) in
          w == p6 + 15 ? 0 : 7
        )
      )
    )
  );

effect(mmap) fn is_serve_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 115 && ub(a, 3) == 101 &&
   ub(a, 4) == 114 && ub(a, 5) == 118 && ub(a, 6) == 101 && ub(a, 7) == 0) ? 1 : 0;

effect(mmap) fn is_fetch_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 102 && ub(a, 3) == 101 &&
   ub(a, 4) == 116 && ub(a, 5) == 99 && ub(a, 6) == 104 && ub(a, 7) == 0) ? 1 : 0;

// ---- Mode 3: Safe CAS GC (--gc <cas_dir> <manifest_jsonl> [--dry-run|--apply]) ----
effect(mmap) fn is_gc_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 103 && ub(a, 3) == 99 && ub(a, 4) == 0) ? 1 : 0;

effect(mmap) fn is_apply_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 97 && ub(a, 3) == 112 &&
   ub(a, 4) == 112 && ub(a, 5) == 108 && ub(a, 6) == 121 && ub(a, 7) == 0) ? 1 : 0;

effect(mmap) fn gc_is_cas_elf_name(name:int) -> int =
  (is_hex32(name) == 1 && ub(name, 32) == 46 && ub(name, 33) == 101 &&
   ub(name, 34) == 108 && ub(name, 35) == 102 && ub(name, 36) == 0) ? 1 : 0;

effect(mmap) fn gc_eq32_at(hay:int, off:int, needle:int) -> int =
  let ctx_dummy = 0 in
  (ub(hay, off) == ub(needle, 0) && ub(hay, off + 1) == ub(needle, 1) &&
   ub(hay, off + 2) == ub(needle, 2) && ub(hay, off + 3) == ub(needle, 3) &&
   ub(hay, off + 4) == ub(needle, 4) && ub(hay, off + 5) == ub(needle, 5) &&
   ub(hay, off + 6) == ub(needle, 6) && ub(hay, off + 7) == ub(needle, 7) &&
   ub(hay, off + 8) == ub(needle, 8) && ub(hay, off + 9) == ub(needle, 9) &&
   ub(hay, off + 10) == ub(needle, 10) && ub(hay, off + 11) == ub(needle, 11) &&
   ub(hay, off + 12) == ub(needle, 12) && ub(hay, off + 13) == ub(needle, 13) &&
   ub(hay, off + 14) == ub(needle, 14) && ub(hay, off + 15) == ub(needle, 15) &&
   ub(hay, off + 16) == ub(needle, 16) && ub(hay, off + 17) == ub(needle, 17) &&
   ub(hay, off + 18) == ub(needle, 18) && ub(hay, off + 19) == ub(needle, 29 - 10) &&
   ub(hay, off + 20) == ub(needle, 20) && ub(hay, off + 21) == ub(needle, 21) &&
   ub(hay, off + 22) == ub(needle, 22) && ub(hay, off + 23) == ub(needle, 23) &&
   ub(hay, off + 24) == ub(needle, 24) && ub(hay, off + 25) == ub(needle, 25) &&
   ub(hay, off + 26) == ub(needle, 26) && ub(hay, off + 27) == ub(needle, 27) &&
   ub(hay, off + 28) == ub(needle, 28) && ub(hay, off + 29) == ub(needle, 29) &&
   ub(hay, off + 30) == ub(needle, 30) && ub(hay, off + 31) == ub(needle, 31)) ? (1 + (ctx_dummy & 0)) : 0;

effect(mmap) fn gc_find32_step(found:int, i:int, ctx:int) -> int =
  found != 0 ? 1 : (
    let hay = rd64(ctx, 0) in
    let needle = rd64(ctx, 8) in
    gc_eq32_at(hay, i, needle)
  );

effect(mmap) fn gc_is_pinned(mem:int, man_buf:int, man_len:int, key32:int) -> int =
  man_len < 32 ? 0 : (
    let ctx = mem + 5568 in
    let lim = man_len - 31 in
    let _u = wr64(ctx, 0, man_buf) + wr64(ctx, 8, key32) in
    iterate(gc_find32_step, lim > 131072 ? 131072 : lim, 0 + (_u & 0), ctx)
  );

// cfg at mem + 6200: +0 dbuf, +8 nbytes, +16 mem, +24 man_buf, +32 man_len, +40 cdir, +48 apply, +56 total, +64 kept, +72 unpinned, +80 deleted
effect(mmap, fs_rw, read, write, close)
fn gc_scan_buf_step(off:int, i:int, cfg:int) -> int =
  let nbytes = rd64(cfg, 8) in
  off + 19 >= nbytes ? nbytes : (
    let dbuf = rd64(cfg, 0) in
    let reclen = ub(dbuf, off + 16) | (ub(dbuf, off + 17) << 8) in
    reclen < 20 || off + reclen > nbytes ? nbytes : (
      let dtype = ub(dbuf, off + 18) in
      let np = dbuf + off + 19 in
      let _u = (dtype != 8 || gc_is_cas_elf_name(np) != 1) ? 0 : (
        let mem = rd64(cfg, 16) in
        let man_buf = rd64(cfg, 24) in
        let man_len = rd64(cfg, 32) in
        let cdir = rd64(cfg, 40) in
        let do_apply = rd64(cfg, 48) in
        let _t = wr64(cfg, 56, rd64(cfg, 56) + 1) in
        let pinned = gc_is_pinned(mem, man_buf, man_len, np) in
        pinned == 1 ? (wr64(cfg, 64, rd64(cfg, 64) + 1) + (_t & 0)) : (
          let _up = wr64(cfg, 72, rd64(cfg, 72) + 1) in
          do_apply != 1 ? ((_t + _up) & 0) : (
            let fp = mem + 6400 in
            let clen = cstr_len(cdir) in
            let _0 = copy_b(mem + 5568, fp, cdir, clen) in
            let _1 = sb(fp, clen, 47) in
            let _2 = copy_b(mem + 5568, fp + clen + 1, np, 36) in
            let _3 = sb(fp, clen + 37, 0) in
            let ur = sys_unlinkat(0 - 100, fp + ((_0 + _1 + _2 + _3) & 0), 0) in
            let _dl = ur == 0 ? wr64(cfg, 80, rd64(cfg, 80) + 1) : 0 in
            (_t + _up + _dl) & 0
          )
        )
      ) in
      off + reclen + ((_u + i) & 0)
    )
  );

effect(mmap, openat, unlinkat, fs_ro, fs_rw, fs_dir, getdents64, read, write, close)
fn gc_loop_step(done:int, i:int, cfg:int) -> int =
  done != 0 ? 1 : (
    let dfd = rd64(cfg, 88) in
    let dbuf = rd64(cfg, 0) in
    let n = sys_getdents64(dfd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let _u = wr64(cfg, 8, n) in
      let _s = iterate(gc_scan_buf_step, 4096, 0 + (_u & 0), cfg) in
      0 + ((_s + i) & 0)
    )
  );

effect(mmap, openat, unlinkat, fs_ro, fs_rw, fs_dir, getdents64, read, write, close)
fn run_gc(mem:int, cdir:int, man_path:int, do_apply:int) -> int =
  let man_buf = mem + 16384 in
  let man_len = read_file_all(mem, man_path, man_buf, 131072) in
  man_len < 0 ? 31 : (
    let dfd = sys_openat(0 - 100, cdir, 0, 0) in
    dfd < 0 ? 32 : (
      let dbuf = mem + 163840 in
      let cfg = mem + 6200 in
      let _u = wr64(cfg, 0, dbuf) + wr64(cfg, 8, 0) + wr64(cfg, 16, mem) +
               wr64(cfg, 24, man_buf) + wr64(cfg, 32, man_len) + wr64(cfg, 40, cdir) +
               wr64(cfg, 48, do_apply) + wr64(cfg, 56, 0) + wr64(cfg, 64, 0) +
               wr64(cfg, 72, 0) + wr64(cfg, 80, 0) + wr64(cfg, 88, dfd) in
      let _lp = iterate(gc_loop_step, 64, 0 + (_u & 0), cfg) in
      let _cl = sys_close(dfd) in
      let o = mem + 1024 in
      let _w1 = sys_write(1, "GSD_CAS_GC=OK mode=", 19) in
      let _w2 = do_apply == 1 ? sys_write(1, "apply", 5) : sys_write(1, "dry_run", 7) in
      let _w3 = sys_write(1, " total=", 7) in
      let p1 = append_dec(mem, o, 0, rd64(cfg, 56)) in
      let _w4 = sys_write(1, o, p1) in
      let _w5 = sys_write(1, " kept=", 6) in
      let p2 = append_dec(mem, o, 0, rd64(cfg, 64)) in
      let _w6 = sys_write(1, o, p2) in
      let _w7 = sys_write(1, " unpinned=", 10) in
      let p3 = append_dec(mem, o, 0, rd64(cfg, 72)) in
      let _w8 = sys_write(1, o, p3) in
      let _w9 = sys_write(1, " deleted=", 9) in
      let p4 = append_dec(mem, o, 0, rd64(cfg, 80)) in
      let _w10 = sys_write(1, o, p4) in
      let _w11 = sys_write(1, "\n", 1) in
      (_lp + _cl + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0
    )
  );



// ---- Mode 4: PQC-Only SHAKE256 Multi-Peer Pull Sync ----
// --sync <peer_list> <port> <cas_dir> <key_path> <keys_file>
effect(mmap) fn is_sync_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 115 &&
   ub(a, 3) == 121 && ub(a, 4) == 110 && ub(a, 5) == 99 && ub(a, 6) == 0) ? 1 : 0;

effect(mmap) fn sync_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = rd64(ctx, 0) in
  let src = rd64(ctx, 8) in
  acc + sb(dst, i, ub(src, i));

effect(mmap) fn sync_cstr_len_step(acc:int, i:int, p:int) -> int =
  ub(p + i, 0) == 0 ? acc : (acc == i ? acc + 1 : acc);

effect(mmap) fn sync_find_nl_step(pos:int, i:int, ctx:int) -> int =
  pos >= 0 ? pos : (
    let buf = rd64(ctx, 0) in
    let start = rd64(ctx, 8) in
    let len = rd64(ctx, 16) in
    let p = start + i in
    p >= len ? len : (ub(buf, p) == 10 ? p : pos)
  );

effect(mmap) fn sync_build_path(mem:int, cdir:int, key_buf:int, out_p:int) -> int =
  let clen = iterate(sync_cstr_len_step, 256, 0, cdir) in
  let cctx = mem + 1101000 in
  let _u0 = wr64(cctx, 0, out_p) + wr64(cctx, 8, cdir) in
  let _c0 = iterate(sync_copy_step, clen, 0 + (_u0 & 0), cctx) in
  let _s = sb(out_p, clen, 47) in
  let _u1 = wr64(cctx, 0, out_p + clen + 1) + wr64(cctx, 8, key_buf) in
  let _c1 = iterate(sync_copy_step, 32, 0 + (_u1 & 0), cctx) in
  let _e = sb(out_p, clen + 33, 46) + sb(out_p, clen + 34, 101) +
           sb(out_p, clen + 35, 108) + sb(out_p, clen + 36, 102) + sb(out_p, clen + 37, 0) in
  (_c0 + _s + _c1 + _e) & 0;

effect(mmap, net_tcp, socket, connect, openat, fs_ro, fs_rw, read, write, close)
fn sync_line_step(st:int, i:int, scfg:int) -> int =
  st != 0 ? st : (
    let pos = rd64(scfg, 8) in
    let len = rd64(scfg, 16) in
    pos >= len ? 1 : (
      let mem = rd64(scfg, 0) in
      let buf = rd64(scfg, 24) in
      let fctx = mem + 1101056 in
      let _fu = wr64(fctx, 0, buf) + wr64(fctx, 8, pos) + wr64(fctx, 16, len) in
      let nl = iterate(sync_find_nl_step, 128, 0 - 1 + (_fu & 0), fctx) in
      let l_end = nl < 0 ? (pos + 128 < len ? pos + 128 : len) : nl in
      let l_len = l_end - pos in
      let _np = wr64(scfg, 8, l_end + 1) in
      l_len < 32 ? (0 + (_np & 0)) : (
        let kbuf = mem + 1100512 in
        let cctx = mem + 1101000 in
        let _ku = wr64(cctx, 0, kbuf) + wr64(cctx, 8, buf + pos) in
        let _kc = iterate(sync_copy_step, 32, 0 + (_ku & 0), cctx) + sb(kbuf, 32, 0) in
        is_hex32(kbuf + ((_kc + _np) & 0)) != 1 ? 0 : (
          let cdir = rd64(scfg, 40) in
          let out_p = mem + 1100000 in
          let _bp = sync_build_path(mem, cdir, kbuf, out_p) in
          let efd = sys_openat(0 - 100, out_p + (_bp & 0), 0, 0) in
          efd >= 0 ? (
            let _cl = sys_close(efd) in
            let _ih = wr64(scfg, 56, rd64(scfg, 56) + 1) in
            0 + ((_cl + _ih) & 0)
          ) : (
            let _tm = wr64(mem, 6056, 0) in
            let rc = run_fetch(mem + (_tm & 0), rd64(scfg, 32), rd64(scfg, 80), kbuf, out_p, rd64(scfg, 48)) in
            (rc == 24 || rc == 25) ? rc : (
              rc == 0 ? (let _ip = wr64(scfg, 64, rd64(scfg, 64) + 1) in _ip & 0) :
                        (let _im = wr64(scfg, 72, rd64(scfg, 72) + 1) in _im & 0)
            )
          )
        )
      )
    )
  );

effect(mmap, net_tcp, socket, connect, openat, fs_ro, fs_rw, read, write, close)
fn run_sync(mem:int, peers:int, port:int, cdir:int, key_path:int, keys_file:int) -> int =
  let kbuf = mem + 1064960 in
  let klen = read_file_all(mem, keys_file, kbuf, 32768) in
  klen < 0 ? 41 : (
    let scfg = mem + 1101120 in
    let _u = wr64(scfg, 0, mem) + wr64(scfg, 8, 0) + wr64(scfg, 16, klen) +
             wr64(scfg, 24, kbuf) + wr64(scfg, 32, peers) + wr64(scfg, 40, cdir) +
             wr64(scfg, 48, key_path) + wr64(scfg, 56, 0) + wr64(scfg, 64, 0) +
             wr64(scfg, 72, 0) + wr64(scfg, 80, port) in
    let st = iterate(sync_line_step, 256, 0 + (_u & 0), scfg) in
    (st == 24 || st == 25) ? st : (
      let o = mem + 1024 in
      let _w1 = sys_write(1, "GSD_CAS_SYNC=OK have=", 21) in
      let p1 = append_dec(mem, o, 0, rd64(scfg, 56)) in
      let _w2 = sys_write(1, o, p1) in
      let _w3 = sys_write(1, " pulled=", 8) in
      let p2 = append_dec(mem, o, 0, rd64(scfg, 64)) in
      let _w4 = sys_write(1, o, p2) in
      let _w5 = sys_write(1, " miss=", 6) in
      let p3 = append_dec(mem, o, 0, rd64(scfg, 72)) in
      let _w6 = sys_write(1, o, p3) in
      let _w7 = sys_write(1, "\n", 1) in
      (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0
    )
  );

// ---- Mode 5: Safe 0600 keys refresh (--refresh-keys <cas_dir> <keys_file>) ----
effect(mmap) fn is_rk_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 114 && ub(a, 3) == 101 &&
   ub(a, 4) == 102 && ub(a, 5) == 114 && ub(a, 6) == 101 && ub(a, 7) == 115 &&
   ub(a, 8) == 104 && ub(a, 9) == 45 && ub(a, 10) == 107 && ub(a, 11) == 101 &&
   ub(a, 12) == 121 && ub(a, 13) == 115 && ub(a, 14) == 0) ? 1 : 0;

effect(mmap) fn rk_eq32_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 : (ub(rd64(ctx, 0), i) == ub(rd64(ctx, 8), i) ? 1 : 0);

effect(mmap) fn rk_has_key_step(found:int, i:int, ctx:int) -> int =
  found != 0 ? 1 : (
    let cnt = rd64(ctx, 16) in
    i >= cnt ? 0 : (
      let outb = rd64(ctx, 0) in
      let kp = rd64(ctx, 8) in
      let ec = rd64(ctx, 24) in
      let _u = wr64(ec, 0, outb + (i * 33)) + wr64(ec, 8, kp) in
      iterate(rk_eq32_step, 32, 1 + (_u & 0), ec)
    )
  );

effect(mmap) fn rk_add_key(mem:int, rcfg:int, kp:int) -> int =
  let outb = rd64(rcfg, 24) in
  let cnt = rd64(rcfg, 32) in
  cnt >= 256 ? 0 : (
    let ec = mem + 1101248 in
    let hc = mem + 1101280 in
    let _u = wr64(hc, 0, outb) + wr64(hc, 8, kp) + wr64(hc, 16, cnt) + wr64(hc, 24, ec) in
    let dup = iterate(rk_has_key_step, 256, 0 + (_u & 0), hc) in
    dup != 0 ? 0 : (
      let cctx = mem + 1101000 in
      let dst = outb + (cnt * 33) in
      let _cu = wr64(cctx, 0, dst) + wr64(cctx, 8, kp) in
      let _cp = iterate(sync_copy_step, 32, 0 + (_cu & 0), cctx) in
      let _nl = sb(dst, 32, 10) in
      let _ic = wr64(rcfg, 32, cnt + 1) in
      (_cp + _nl + _ic) & 0
    )
  );

effect(mmap) fn rk_line_step(st:int, i:int, rcfg:int) -> int =
  st != 0 ? st : (
    let pos = rd64(rcfg, 8) in
    let len = rd64(rcfg, 16) in
    pos >= len ? 1 : (
      let mem = rd64(rcfg, 0) in
      let buf = rd64(rcfg, 48) in
      let fctx = mem + 1101056 in
      let _fu = wr64(fctx, 0, buf) + wr64(fctx, 8, pos) + wr64(fctx, 16, len) in
      let nl = iterate(sync_find_nl_step, 128, 0 - 1 + (_fu & 0), fctx) in
      let l_end = nl < 0 ? (pos + 128 < len ? pos + 128 : len) : nl in
      let l_len = l_end - pos in
      let _np = wr64(rcfg, 8, l_end + 1) in
      l_len == 0 ? (0 + (_np & 0)) : (
        l_len != 32 ? (let _ir = wr64(rcfg, 40, rd64(rcfg, 40) + 1) in _ir & 0) : (
          let kbuf = mem + 1100512 in
          let cctx = mem + 1101000 in
          let _ku = wr64(cctx, 0, kbuf) + wr64(cctx, 8, buf + pos) in
          let _kc = iterate(sync_copy_step, 32, 0 + (_ku & 0), cctx) + sb(kbuf, 32, 0) in
          is_hex32(kbuf + ((_kc + _np) & 0)) != 1 ?
            (let _ir = wr64(rcfg, 40, rd64(rcfg, 40) + 1) in _ir & 0) :
            rk_add_key(mem, rcfg, kbuf)
        )
      )
    )
  );

effect(mmap) fn rk_scan_buf_step(off:int, i:int, rcfg:int) -> int =
  let dlen = rd64(rcfg, 64) in
  off >= dlen ? off : (
    let dbuf = rd64(rcfg, 56) in
    let reclen = ub(dbuf + off, 16) | (ub(dbuf + off, 17) << 8) in
    reclen <= 0 ? dlen : (
      let np = dbuf + off + 19 in
      let is_dot = (ub(np, 0) == 46 && (ub(np, 1) == 0 || (ub(np, 1) == 46 && ub(np, 2) == 0))) ? 1 : 0 in
      let _u = is_dot == 1 ? 0 : (
        gc_is_cas_elf_name(np) == 1 ?
          rk_add_key(rd64(rcfg, 0), rcfg, np) :
          (wr64(rcfg, 40, rd64(rcfg, 40) + 1) & 0)
      ) in
      off + reclen + ((_u + i) & 0)
    )
  );

effect(mmap, fs_dir, getdents64)
fn rk_loop_step(done:int, i:int, rcfg:int) -> int =
  done != 0 ? 1 : (
    let dfd = rd64(rcfg, 72) in
    let dbuf = rd64(rcfg, 56) in
    let n = sys_getdents64(dfd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let _u = wr64(rcfg, 64, n) in
      let _s = iterate(rk_scan_buf_step, 4096, 0 + (_u & 0), rcfg) in
      0 + ((_s + i) & 0)
    )
  );

effect(mmap) fn rk_build_tmp_path(mem:int, dst:int, src:int) -> int =
  let slen = iterate(sync_cstr_len_step, 256, 0, src) in
  let cctx = mem + 1101000 in
  let _u = wr64(cctx, 0, dst) + wr64(cctx, 8, src) in
  let _c = iterate(sync_copy_step, slen, 0 + (_u & 0), cctx) in
  let _s = sb(dst, slen, 46) + sb(dst, slen + 1, 116) + sb(dst, slen + 2, 109) +
           sb(dst, slen + 3, 112) + sb(dst, slen + 4, 0) in
  (_c + _s) & 0;

effect(mmap, openat, unlinkat, rename, fs_ro, fs_rw, read, write, close)
fn rk_write_atomic(mem:int, keys_file:int, outb:int, cnt:int) -> int =
  let tmp_p = mem + 1100000 in
  let _tp = rk_build_tmp_path(mem, tmp_p, keys_file) in
  let _ul = sys_unlinkat(0 - 100, tmp_p + (_tp & 0), 0) in
  let wfd = sys_openat(0 - 100, tmp_p + (_ul & 0), 577, 384) in
  wfd < 0 ? 51 : (
    let bytes = cnt * 33 in
    let w = bytes > 0 ? sys_write(wfd, outb, bytes) : 0 in
    let fs = w == bytes ? sys_fsync(wfd) : (0 - 1) in
    let cl = sys_close(wfd) in
    (w != bytes || fs != 0) ? (
      let _uc = sys_unlinkat(0 - 100, tmp_p, 0) in
      52 + ((cl + _uc) & 0)
    ) : (
      let rn = sys_rename(tmp_p, keys_file + (cl & 0)) in
      rn != 0 ? (
        let _uc = sys_unlinkat(0 - 100, tmp_p, 0) in
        53 + (_uc & 0)
      ) : 0
    )
  );

effect(mmap, openat, unlinkat, rename, fs_ro, fs_rw, fs_dir, getdents64, read, write, close)
fn run_refresh_keys(mem:int, cdir:int, keys_file:int) -> int =
  let inb = mem + 1064960 in
  let outb = mem + 1081344 in
  let rcfg = mem + 1101120 in
  let raw_len = read_file_all(mem, keys_file, inb, 16384) in
  let in_len = raw_len < 0 ? 0 : raw_len in
  let _u0 = wr64(rcfg, 0, mem) + wr64(rcfg, 8, 0) + wr64(rcfg, 16, in_len) +
            wr64(rcfg, 24, outb) + wr64(rcfg, 32, 0) + wr64(rcfg, 40, 0) +
            wr64(rcfg, 48, inb) + wr64(rcfg, 56, mem + 163840) +
            wr64(rcfg, 64, 0) + wr64(rcfg, 72, 0) in
  let _lp1 = in_len > 0 ? rk_scan_text(rcfg + (_u0 & 0), inb, in_len) : (_u0 & 0) in
  let dfd = sys_openat(0 - 100, cdir, 0, 0) in
  let _lp2 = dfd < 0 ? 0 : (
    let _ud = wr64(rcfg, 72, dfd) in
    let _l = iterate(rk_loop_step, 64, 0 + ((_lp1 + _ud) & 0), rcfg) in
    let _cl = sys_close(dfd) in
    (_l + _cl) & 0
  ) in
  let cnt = rd64(rcfg, 32) in
  let rej = rd64(rcfg, 40) in
  let wrc = rk_write_atomic(mem, keys_file, outb, cnt + (_lp2 & 0)) in
  wrc != 0 ? wrc : (
    let o = mem + 1024 in
    let _w1 = sys_write(1, "GSD_CAS_KEYS=OK count=", 22) in
    let p1 = append_dec(mem, o, 0, cnt) in
    let _w2 = sys_write(1, o, p1) in
    let _w3 = sys_write(1, " rejected=", 10) in
    let p2 = append_dec(mem, o, 0, rej) in
    let _w4 = sys_write(1, o, p2) in
    let _w5 = sys_write(1, "\n", 1) in
    (_w1 + _w2 + _w3 + _w4 + _w5) & 0
  );

// ---- Mode 6: PQC-Only authenticated gossip key discovery (--discover-keys <peer_list> <port> <keys_file> [key_file] [bad-sig|bad-trunc]) ----
effect(mmap) fn is_dk_arg(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 100 && ub(a, 3) == 105 &&
   ub(a, 4) == 115 && ub(a, 5) == 99 && ub(a, 6) == 111 && ub(a, 7) == 118 &&
   ub(a, 8) == 101 && ub(a, 9) == 114 && ub(a, 10) == 45 && ub(a, 11) == 107 &&
   ub(a, 12) == 101 && ub(a, 13) == 121 && ub(a, 14) == 115 && ub(a, 15) == 0) ? 1 : 0;

effect(mmap) fn eq_l2_magic(p:int) -> int =
  (ub(p, 0) == 71 && ub(p, 1) == 83 && ub(p, 2) == 67 && ub(p, 3) == 65 &&
   ub(p, 4) == 83 && ub(p, 5) == 76 && ub(p, 6) == 50 && ub(p, 7) == 0) ? 1 : 0;

effect(mmap) fn dk_put_def_key_path(dst:int) -> int =
  // "/var/lib/gsd/auth.key\0"
  (sb(dst, 0, 47) + sb(dst, 1, 118) + sb(dst, 2, 97) + sb(dst, 3, 114) +
   sb(dst, 4, 47) + sb(dst, 5, 108) + sb(dst, 6, 105) + sb(dst, 7, 98) +
   sb(dst, 8, 47) + sb(dst, 9, 103) + sb(dst, 10, 115) + sb(dst, 11, 100) +
   sb(dst, 12, 47) + sb(dst, 13, 97) + sb(dst, 14, 117) + sb(dst, 15, 116) +
   sb(dst, 16, 104) + sb(dst, 17, 46) + sb(dst, 18, 107) + sb(dst, 19, 101) +
   sb(dst, 20, 121) + sb(dst, 21, 0)) & 0;

effect(mmap) fn rk_scan_text(rcfg:int, buf:int, sz:int) -> int =
  let _u = wr64(rcfg, 8, 0) + wr64(rcfg, 16, sz) + wr64(rcfg, 48, buf) in
  iterate(rk_line_step, 256, 0 + (_u & 0), rcfg);

effect(mmap) fn dk_verify_tag(mem:int, k_eff:int, pbuf:int, rsz:int, hdr:int, tamper:int) -> int =
  let mb = mem + 32768 in
  let cp = mem + 5568 in
  let _m0 = copy_b(cp, mb, k_eff, 32) in
  let _m1 = sb(mb, 32, 71) + sb(mb, 33, 83) + sb(mb, 34, 67) + sb(mb, 35, 65) +
            sb(mb, 36, 83) + sb(mb, 37, 76) + sb(mb, 38, 50) + sb(mb, 39, 0) +
            wr64(mb, 40, rsz) in
  let _m2 = rsz > 0 ? copy_b(cp, mb + 48, pbuf, rsz) : 0 in
  let _tp = (tamper == 1 && rsz > 0) ? sb(mb, 48, ub(mb, 48) ^ 1) :
            (tamper == 1 ? sb(mb, 40, ub(mb, 40) ^ 1) : 0) in
  let exp_tag = mem + 6080 in
  let _sh = shake256_32(mem, mb + ((_m0 + _m1 + _m2 + _tp) & 0), 48 + rsz, exp_tag) in
  ct_eq32(cp, hdr + 16, exp_tag + (_sh & 0));

effect(mmap, read, write, close)
fn dk_exchange(mem:int, fd:int, dcfg:int) -> int =
  let req = mem + 1101360 in
  let ctx = mem + 5568 in
  let _r0 = wr64(req, 0, 0) + wr64(req, 8, 0) + wr64(req, 16, 0) + wr64(req, 24, 0) in
  let _rm = sb(req, 0, 71) + sb(req, 1, 83) + sb(req, 2, 67) + sb(req, 3, 65) +
            sb(req, 4, 83) + sb(req, 5, 76) + sb(req, 6, 50) + sb(req, 7, 0) in
  let _wq = wr64(ctx, 0, fd) + wr64(ctx, 8, req) + wr64(ctx, 16, 32) + sb(ctx, 24, 0) in
  let w = iterate(write_exact_step, 8, 0 + ((_r0 + _rm + _wq) & 0), ctx) in
  let hdr = mem + 1101504 in
  let _rh = wr64(ctx, 0, fd) + wr64(ctx, 8, hdr) + wr64(ctx, 16, 48) + sb(ctx, 24, 0) in
  let rh = w == 32 ? iterate(read_exact_step, 8, 0 + (_rh & 0), ctx) : 0 in
  let ok_hdr = (rh == 48 && eq_l2_magic(hdr) == 1) ? 1 : 0 in
  let rsz = ok_hdr == 1 ? rd64(hdr, 8) : 0 in
  let off = rd64(dcfg, 32) in
  let tamper = rd64(dcfg, 40) in
  let ok_sz = (ok_hdr == 1 && rsz >= 0 && rsz <= 8448 && off + rsz <= 16384) ? 1 : 0 in
  let pbuf = mem + 16384 in
  let req_rd = (tamper == 2 && rsz > 0) ? (rsz - 1) : rsz in
  let _rp = wr64(ctx, 0, fd) + wr64(ctx, 8, pbuf) + wr64(ctx, 16, req_rd) + sb(ctx, 24, 0) in
  let rp = (ok_sz == 1 && req_rd > 0) ? iterate(read_exact_step, 32, 0 + (_rp & 0), ctx) : 0 in
  let _cl = sys_close(fd) in
  (ok_sz != 1 || rp != rsz) ? (
    let _ba = wr64(dcfg, 48, rd64(dcfg, 48) + 1) in
    0 + ((_cl + _ba) & 0)
  ) : (
    let tok = dk_verify_tag(mem, mem + 6016, pbuf, rsz, hdr, tamper) in
    tok != 1 ? (
      let _ba = wr64(dcfg, 48, rd64(dcfg, 48) + 1) in
      0 + ((_cl + _ba) & 0)
    ) : (
      let _cp = rsz > 0 ? copy_b(ctx, mem + 1064960 + off, pbuf, rsz) : 0 in
      let _no = wr64(dcfg, 32, off + rsz) in
      1 + ((_cl + _cp + _no) & 0)
    )
  );

effect(mmap, net_tcp, socket, connect, read, write, close)
fn dk_peer_step(acc:int, i:int, dcfg:int) -> int =
  let mem = rd64(dcfg, 0) in
  let peers = rd64(dcfg, 8) in
  let port = rd64(dcfg, 16) in
  let ip_b = mem + 1101312 in
  let pport = split_peer_at(mem, peers, i, ip_b, port) in
  pport <= 0 ? acc : (
    let fd = sys_socket(2, 1, 0) in
    fd < 0 ? acc : (
      let sa = mem + 1101328 in
      let _sa = make_sockaddr_in(mem, sa, ip_b, pport) in
      let cr = sys_connect(fd, sa + (_sa & 0), 16) in
      cr != 0 ? (let _cl = sys_close(fd) in acc + (_cl & 0)) :
      acc + dk_exchange(mem, fd, dcfg)
    )
  );

effect(mmap, net_tcp, socket, connect, openat, unlinkat, rename, fs_ro, fs_rw, read, write, close)
fn run_discover_keys(mem:int, peers:int, port:int, keys_file:int, key_file:int, tamper:int) -> int =
  let _rk = pk_init_rc(mem + 4096) in
  let kp_buf = mem + 6144 in
  let _dp = key_file == 0 ? dk_put_def_key_path(kp_buf) : 0 in
  let kpath = key_file == 0 ? kp_buf : key_file in
  let kf = read_key_eff(mem, kpath + ((_dp + _rk) & 0), mem + 6016) in
  kf != 0 ? 22 : (
    let inb = mem + 1064960 in
    let outb = mem + 1081344 in
    let rcfg = mem + 1101120 in
    let dcfg = mem + 1101440 in
    let raw_len = read_file_all(mem, keys_file, inb, 16384) in
    let in_len = raw_len < 0 ? 0 : raw_len in
    let _u0 = wr64(rcfg, 0, mem) + wr64(rcfg, 8, 0) + wr64(rcfg, 16, in_len) +
              wr64(rcfg, 24, outb) + wr64(rcfg, 32, 0) + wr64(rcfg, 40, 0) +
              wr64(rcfg, 48, inb) + wr64(rcfg, 56, mem + 163840) +
              wr64(rcfg, 64, 0) + wr64(rcfg, 72, 0) in
    let _du = wr64(dcfg, 0, mem) + wr64(dcfg, 8, peers) + wr64(dcfg, 16, port) +
              wr64(dcfg, 24, rcfg) + wr64(dcfg, 32, in_len) +
              wr64(dcfg, 40, tamper) + wr64(dcfg, 48, 0) in
    let pok = iterate(dk_peer_step, 8, 0 + ((_u0 + _du) & 0), dcfg) in
    let bad_auth = rd64(dcfg, 48) in
    let tot_len = rd64(dcfg, 32) in
    let _lp1 = rk_scan_text(rcfg + (pok & 0), inb, tot_len) in
    let cnt = rd64(rcfg, 32) + (_lp1 & 0) in
    let rej = rd64(rcfg, 40) in
    bad_auth > 0 ? 25 : (
      let wrc = rk_write_atomic(mem, keys_file, outb, cnt) in
      wrc != 0 ? (wrc + 10) : (
        let o = mem + 1024 in
        let _w1 = sys_write(1, "GSD_CAS_DISCOVER=OK proto=GSCASL2 peers=", 40) in
        let p0 = append_dec(mem, o, 0, pok) in
        let _w2 = sys_write(1, o, p0) in
        let _w3 = sys_write(1, " count=", 7) in
        let p1 = append_dec(mem, o, 0, cnt) in
        let _w4 = sys_write(1, o, p1) in
        let _w5 = sys_write(1, " rejected=", 10) in
        let p2 = append_dec(mem, o, 0, rej) in
        let _w6 = sys_write(1, o, p2) in
        let _w7 = sys_write(1, "\n", 1) in
        (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0
      )
    )
  );

effect(mmap) fn parse_tamper(a:int) -> int =
  (ub(a, 0) == 98 && ub(a, 1) == 97 && ub(a, 2) == 100 && ub(a, 3) == 45 && ub(a, 4) == 115) ? 1 :
  (ub(a, 0) == 98 && ub(a, 1) == 97 && ub(a, 2) == 100 && ub(a, 3) == 45 && ub(a, 4) == 104) ? 2 :
  (ub(a, 0) == 98 && ub(a, 1) == 97 && ub(a, 2) == 100 && ub(a, 3) == 45 && ub(a, 4) == 116) ? 2 : 0;

effect(mmap, net_unix, net_tcp, socket, connect, bind, listen, accept, openat, unlinkat, rename, fs_ro, fs_rw, fs_dir, getdents64, read, write, close, time, clock_gettime, exit_group)
fn main(unused:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(1114112) in
  mem <= 0 ? sys_exit(1) :
  argc >= 5 && is_dk_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_discover_keys(mem, cli_argv_ptr(2), parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), argc >= 6 ? cli_argv_ptr(5) : 0, argc >= 7 ? parse_tamper(cli_argv_ptr(6)) : 0)) :
  argc >= 4 && is_rk_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_refresh_keys(mem, cli_argv_ptr(2), cli_argv_ptr(3))) :
  argc >= 7 && is_sync_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_sync(mem, cli_argv_ptr(2), parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), cli_argv_ptr(5), cli_argv_ptr(6))) :
  argc >= 4 && is_gc_arg(cli_argv_ptr(1)) == 1 ? (
    let do_apply = argc >= 5 && is_apply_arg(cli_argv_ptr(4)) == 1 ? 1 : 0 in
    sys_exit(run_gc(mem, cli_argv_ptr(2), cli_argv_ptr(3), do_apply))
  ) :
  argc >= 5 && is_serve_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_serve(mem, parse_u64(cli_argv_ptr(2)), cli_argv_ptr(3), cli_argv_ptr(4))) :
  argc >= 7 && is_fetch_arg(cli_argv_ptr(1)) == 1 ? (
    let _tm = wr64(mem, 6056, argc >= 8 ? parse_tamper(cli_argv_ptr(7)) : 0) in
    sys_exit(run_fetch(mem + (_tm & 0), cli_argv_ptr(2), parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), cli_argv_ptr(5), cli_argv_ptr(6)))
  ) : sys_exit(run_unix_probe(mem));
