// tools/gs-swarm-daemon/gsd_cas_bridge.gs
// Phase 3 + Phase 7 Revolution Core:
//   (0-arg) Live AF_UNIX Authenticated GHB3 Bridge + CAS State Attestation & RTT Bench
//   --serve <port> <cas_dir> <key_file>  : PQC-Only SHAKE256 distributed CAS server (AF_INET TCP)
//   --fetch <ip> <port> <key_hex> <out_elf> <key_file> [tamper_mode]
//                                        : PQC-Only SHAKE256 fail-closed CAS fetch (bad-sig | bad-hash)
// Zero libc, zero /bin/sh, DET=2/2, strictly PQC-Only (FIPS 202 Keccak-f[1600] / SHAKE256).

import "std/slice.gs"

/// Reads an unsigned byte at offset o from arena buffer b.
effect(mmap) fn w28_casb_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes an unsigned byte v at offset o in arena buffer b.
effect(mmap) fn w28_casb_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Reads a 64-bit integer at offset o from arena buffer b.
effect(mmap) fn w28_casb_rd64(b:int, o:int) -> int =
  w28_casb_ub(b, o) | (w28_casb_ub(b, o + 1) << 8) | (w28_casb_ub(b, o + 2) << 16) | (w28_casb_ub(b, o + 3) << 24) |
  (w28_casb_ub(b, o + 4) << 32) | (w28_casb_ub(b, o + 5) << 40) | (w28_casb_ub(b, o + 6) << 48) | (w28_casb_ub(b, o + 7) << 56);

/// Writes a 64-bit integer v at offset o in arena buffer b.
effect(mmap) fn w28_casb_wr64(b:int, o:int, v:int) -> int =
  (w28_casb_sb(b, o, v & 255) + w28_casb_sb(b, o + 1, (v >> 8) & 255) +
   w28_casb_sb(b, o + 2, (v >> 16) & 255) + w28_casb_sb(b, o + 3, (v >> 24) & 255) +
   w28_casb_sb(b, o + 4, (v >> 32) & 255) + w28_casb_sb(b, o + 5, (v >> 40) & 255) +
   w28_casb_sb(b, o + 6, (v >> 48) & 255) + w28_casb_sb(b, o + 7, (v >> 56) & 255)) & 0;

/// Applies a 64-bit SplitMix-style mixing function to value x.
effect(mmap) fn w28_casb_mix64(x:int) -> int =
  let a = x ^ ((x >> 30) & 17179869183) in
  let b = a * 2654435761 in
  let c = b ^ ((b >> 27) & 137438953471) in
  let d = c * 2246822519 in
  d ^ ((d >> 31) & 8589934591);

/// Computes a keyed 64-bit authentication tag from key, challenge, and value.
effect(mmap) fn auth_tag(key:int, chal:int, val:int) -> int = w28_casb_mix64(w28_casb_mix64(key ^ chal) ^ (val + 9973));

/// Writes the default gsd-ipc Unix socket path literal into dst.
effect(mmap) fn write_sock_path(dst:int) -> int =
  let a = w28_casb_sb(dst, 0, 47) + w28_casb_sb(dst, 1, 114) + w28_casb_sb(dst, 2, 117) + w28_casb_sb(dst, 3, 110) in
  let b = w28_casb_sb(dst, 4, 47) + w28_casb_sb(dst, 5, 103) + w28_casb_sb(dst, 6, 115) + w28_casb_sb(dst, 7, 100) in
  let c = w28_casb_sb(dst, 8, 47) + w28_casb_sb(dst, 9, 103) + w28_casb_sb(dst, 10, 115) + w28_casb_sb(dst, 11, 100) in
  let d = w28_casb_sb(dst, 12, 46) + w28_casb_sb(dst, 13, 115) + w28_casb_sb(dst, 14, 111) + w28_casb_sb(dst, 15, 99) in
  let e = w28_casb_sb(dst, 16, 107) + w28_casb_sb(dst, 17, 0) in
  17 + ((a + b + c + d + e) & 0);

/// Writes the default cluster auth key path literal into dst.
effect(mmap) fn write_key_path(dst:int) -> int =
  let a = w28_casb_sb(dst, 0, 47) + w28_casb_sb(dst, 1, 118) + w28_casb_sb(dst, 2, 97) + w28_casb_sb(dst, 3, 114) in
  let b = w28_casb_sb(dst, 4, 47) + w28_casb_sb(dst, 5, 108) + w28_casb_sb(dst, 6, 105) + w28_casb_sb(dst, 7, 98) in
  let c = w28_casb_sb(dst, 8, 47) + w28_casb_sb(dst, 9, 103) + w28_casb_sb(dst, 10, 115) + w28_casb_sb(dst, 11, 100) in
  let d = w28_casb_sb(dst, 12, 47) + w28_casb_sb(dst, 13, 97) + w28_casb_sb(dst, 14, 117) + w28_casb_sb(dst, 15, 116) in
  let e = w28_casb_sb(dst, 16, 104) + w28_casb_sb(dst, 17, 46) + w28_casb_sb(dst, 18, 107) + w28_casb_sb(dst, 19, 101) in
  let f = w28_casb_sb(dst, 20, 121) + w28_casb_sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);

/// Reads monotonic clock time in microseconds using timespec buffer ts.
effect(mmap, time, clock_gettime) fn w28_casb_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  w28_casb_rd64(ts, 0) * 1000000 + (w28_casb_rd64(ts, 8) / 1000) + (r & 0);

/// Fold step that reads remaining exact bytes from a socket or file descriptor.
effect(mmap, read) fn w28_casb_read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = w28_casb_rd64(ctx, 0) in
  let buf = w28_casb_rd64(ctx, 8) in
  let want = w28_casb_rd64(ctx, 16) in
  let done = w28_casb_ub(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = w28_casb_sb(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

/// Fold step that writes remaining exact bytes to a socket or file descriptor.
effect(mmap, write) fn write_exact_step(sent:int, i:int, ctx:int) -> int =
  let fd = w28_casb_rd64(ctx, 0) in
  let buf = w28_casb_rd64(ctx, 8) in
  let want = w28_casb_rd64(ctx, 16) in
  let done = w28_casb_ub(ctx, 24) in
  (done == 1 || sent >= want) ? sent : (
    let n = sys_write(fd, buf + sent, want - sent) in
    n <= 0 ? (let u = w28_casb_sb(ctx, 24, 1) in sent + (u & 0)) : (sent + n)
  );

// ---- Native 64-bit FIPS 202 Keccak-f[1600] / SHAKE256 (rate = 136 B, suffix = 31) ----
// Arena at kb: 0..199 A[25], 240..439 B[25], 440..639 RC[24], 640..775 block[136]
/// Rotates a 64-bit lane x left by n bits.
fn w23_gsd_cas_bridge_21e0ea_pk64_rotl64(x:int, n:int) -> int = n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// Writes a 64-bit integer lane v at offset off in Keccak buffer b.
effect(mmap) fn pk64_put(b:int, off:int, v:int) -> int = buf_set_u64(b, off, v) & 0;

/// Initializes the 24 Keccak-f[1600] round constants in buffer kb.
effect(mmap) fn w28_casb_pk_init_rc(kb:int) -> int =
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

/// Fold step that zeroes one Keccak state lane in buffer kb.
effect(mmap) fn pk_zero_a(acc:int, i:int, kb:int) -> int = acc + pk64_put(kb, i * 8, 0);

/// Executes one Keccak-f[1600] round r on state buffer kb.
effect(mmap) fn w28_casb_pk_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ w23_gsd_cas_bridge_21e0ea_pk64_rotl64(c1, 1) in
  let d1 = c0 ^ w23_gsd_cas_bridge_21e0ea_pk64_rotl64(c2, 1) in
  let d2 = c1 ^ w23_gsd_cas_bridge_21e0ea_pk64_rotl64(c3, 1) in
  let d3 = c2 ^ w23_gsd_cas_bridge_21e0ea_pk64_rotl64(c4, 1) in
  let d4 = c3 ^ w23_gsd_cas_bridge_21e0ea_pk64_rotl64(c0, 1) in
  let z0 = pk64_put(kb, 240, buf_u64(kb, 0) ^ d0) +
           pk64_put(kb, 320, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 8) ^ d1, 1)) +
           pk64_put(kb, 400, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 16) ^ d2, 62)) +
           pk64_put(kb, 280, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 24) ^ d3, 28)) +
           pk64_put(kb, 360, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 32) ^ d4, 27)) +
           pk64_put(kb, 368, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 40) ^ d0, 36)) +
           pk64_put(kb, 248, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 48) ^ d1, 44)) +
           pk64_put(kb, 328, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 56) ^ d2, 6)) +
           pk64_put(kb, 408, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 64) ^ d3, 55)) +
           pk64_put(kb, 288, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 72) ^ d4, 20)) +
           pk64_put(kb, 296, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 80) ^ d0, 3)) +
           pk64_put(kb, 376, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 88) ^ d1, 10)) +
           pk64_put(kb, 256, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 96) ^ d2, 43)) +
           pk64_put(kb, 336, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 104) ^ d3, 25)) +
           pk64_put(kb, 416, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 112) ^ d4, 39)) +
           pk64_put(kb, 424, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 120) ^ d0, 41)) +
           pk64_put(kb, 304, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 128) ^ d1, 45)) +
           pk64_put(kb, 384, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 136) ^ d2, 15)) +
           pk64_put(kb, 264, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 144) ^ d3, 21)) +
           pk64_put(kb, 344, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 152) ^ d4, 8)) +
           pk64_put(kb, 352, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 160) ^ d0, 18)) +
           pk64_put(kb, 432, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 168) ^ d1, 2)) +
           pk64_put(kb, 312, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 176) ^ d2, 61)) +
           pk64_put(kb, 392, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 184) ^ d3, 56)) +
           pk64_put(kb, 272, w23_gsd_cas_bridge_21e0ea_pk64_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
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

/// Applies the full 24-round Keccak-f[1600] permutation to state buffer kb.
effect(mmap) fn pk_keccak_f(kb:int) -> int = iterate(w28_casb_pk_round_step, 24, 0, kb);

// XOR 136-byte full block at ptr into state A[0..16] and permute
/// Fold step that XOR-absorbs one byte of a 136-byte SHAKE256 rate block.
effect(mmap) fn pk_xor_136_step(acc:int, i:int, ctx:int) -> int =
  let kb = w28_casb_rd64(ctx, 0) in
  let src = w28_casb_rd64(ctx, 8) in
  acc + pk64_put(kb, i * 8, buf_u64(kb, i * 8) ^ buf_u64(src, i * 8));

/// Fold step that absorbs one full 136-byte input block into the sponge state.
effect(mmap) fn pk_abs_block_step(pos:int, i:int, ctx:int) -> int =
  let kb = w28_casb_rd64(ctx, 0) in
  let base = w28_casb_rd64(ctx, 8) in
  let len = w28_casb_rd64(ctx, 16) in
  (len - pos) < 136 ? pos : (
    let _u = w28_casb_wr64(ctx, 24, kb) + w28_casb_wr64(ctx, 32, base + pos) in
    let _x = iterate(pk_xor_136_step, 17, 0 + (_u & 0), ctx + 24) in
    let _f = pk_keccak_f(kb) in
    pos + 136 + ((_x + _f) & 0)
  );

/// Fold step that XOR-absorbs remaining tail bytes into the sponge state.
effect(mmap) fn pk_xor_tail_step(acc:int, i:int, ctx:int) -> int =
  let kb = w28_casb_rd64(ctx, 0) in
  let src = w28_casb_rd64(ctx, 8) in
  acc + w28_casb_sb(kb, i, w28_casb_ub(kb, i) ^ w28_casb_ub(src, i));

/// Fold step that extracts one byte of the 32-byte SHAKE256 digest.
effect(mmap) fn pk_out32_step(acc:int, i:int, ctx:int) -> int =
  let kb = w28_casb_rd64(ctx, 0) in
  let dst = w28_casb_rd64(ctx, 8) in
  acc + w28_casb_sb(dst, i, w28_casb_ub(kb, i));

// SHAKE256(src[0..len]) -> dst[0..31] (rate=136, domain=0x1f, supports up to ~1.1 MB)
/// Computes a 32-byte SHAKE256 digest of src[0..len] into dst.
effect(mmap) fn shake256_32(mem:int, src:int, len:int, dst:int) -> int =
  let kb = mem + 4096 in
  let ctx = mem + 5120 in
  let _z = iterate(pk_zero_a, 25, 0, kb) in
  let _c = w28_casb_wr64(ctx, 0, kb) + w28_casb_wr64(ctx, 8, src) + w28_casb_wr64(ctx, 16, len) in
  let nblk = len / 136 in
  let pos = nblk > 0 ? iterate(pk_abs_block_step, nblk, 0 + ((_z + _c) & 0), ctx) : ((_z + _c) & 0) in
  let rem = len - pos in
  let _t0 = w28_casb_wr64(ctx, 0, kb) + w28_casb_wr64(ctx, 8, src + pos) in
  let _t1 = rem > 0 ? iterate(pk_xor_tail_step, rem, 0 + (_t0 & 0), ctx) : (_t0 & 0) in
  let _p0 = w28_casb_sb(kb, rem, w28_casb_ub(kb, rem) ^ 31) in
  let _p1 = w28_casb_sb(kb, 135, w28_casb_ub(kb, 135) ^ 128) in
  let _f = pk_keccak_f(kb + ((_t1 + _p0 + _p1) & 0)) in
  let _o0 = w28_casb_wr64(ctx, 0, kb) + w28_casb_wr64(ctx, 8, dst) in
  iterate(pk_out32_step, 32, 0 + ((_f + _o0) & 0), ctx) & 0;

/// Fold step that copies one byte from source to destination buffer.
effect(mmap) fn copy_step(acc:int, i:int, ctx:int) -> int =
  let s = w28_casb_rd64(ctx, 0) in
  let d = w28_casb_rd64(ctx, 8) in
  acc + w28_casb_sb(d, i, w28_casb_ub(s, i));

/// Copies n bytes from src to dst using context ctx.
effect(mmap) fn w28_casb_copy_b(ctx:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let _u = w28_casb_wr64(ctx, 0, src) + w28_casb_wr64(ctx, 8, dst) in
    iterate(copy_step, n, 0 + (_u & 0), ctx) & 0
  );

// Compute keyed PQC-Only tag:
//   tag[32] = SHAKE256(k_eff[32] || "GSCASQ1\0" || size_le64[8] || key_hex[32] || elf_shake[32], 32)
/// Computes the keyed 32-byte PQC MAC tag over size, key_hex, and elf_shake.
effect(mmap) fn compute_pqc_tag(mem:int, k_eff:int, size:int, key_hex:int, elf_shake:int, dst:int) -> int =
  let mb = mem + 5376 in
  let cp = mem + 5568 in
  let _0 = w28_casb_copy_b(cp, mb, k_eff, 32) in
  let _1 = w28_casb_wr64(mb, 32, 1396787527) in // "GSCASQ1\0" (0x0031515341435347? Wait: use exact bytes)
  let _1b = w28_casb_wr64(mb, 32, 13881691877888839) in
  let _2 = w28_casb_wr64(mb, 40, size) in
  let _3 = w28_casb_copy_b(cp, mb + 48, key_hex, 32) in
  let _4 = w28_casb_copy_b(cp, mb + 80, elf_shake, 32) in
  shake256_32(mem, mb + ((_0 + _1 + _1b + _2 + _3 + _4) & 0), 112, dst);

/// Fold step that accumulates constant-time XOR differences across 32 bytes.
effect(mmap) fn w28_casb_eq32_step(acc:int, i:int, ctx:int) -> int = acc | (w28_casb_ub(w28_casb_rd64(ctx, 0), i) ^ w28_casb_ub(w28_casb_rd64(ctx, 8), i));

/// Returns nonzero when the two 32-byte buffers a and b match in constant time.
effect(mmap) fn ct_eq32(ctx:int, a:int, b:int) -> int =
  let _u = w28_casb_wr64(ctx, 0, a) + w28_casb_wr64(ctx, 8, b) in
  iterate(w28_casb_eq32_step, 32, 0 + (_u & 0), ctx) == 0 ? 1 : 0;

/// Fold step that validates one character of a 32-character lowercase hex key.
effect(mmap) fn w28_casb_is_hex32_step(acc:int, i:int, p:int) -> int =
  let c = w28_casb_ub(p, i) in
  let ok = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0 in
  (acc == 1 && ok == 1) ? 1 : 0;

/// Returns nonzero when p points to a valid 32-character hex digest key.
effect(mmap) fn w28_casb_is_hex32(p:int) -> int = iterate(w28_casb_is_hex32_step, 32, 1, p);

/// Returns nonzero when buf[0..sz] passes basic ELF64 header checks.
effect(mmap) fn is_valid_elf64(buf:int, sz:int) -> int =
  (sz >= 120 && sz <= 1048576 && w28_casb_ub(buf, 0) == 127 && w28_casb_ub(buf, 1) == 69 &&
   w28_casb_ub(buf, 2) == 76 && w28_casb_ub(buf, 3) == 70 && w28_casb_ub(buf, 4) == 2) ? 1 : 0;

/// Returns the byte length of the NUL-terminated string at p.
effect(mmap) fn w28_casb_cstr_len(p:int) -> int = bslice_cstr_len(p, 512);

/// Fold step that parses one ASCII decimal digit into an unsigned 64-bit value.
effect(mmap) fn w28_casb_parse_u64_step(acc:int, i:int, p:int) -> int =
  let c = w28_casb_ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

/// Parses an ASCII decimal string at p into an unsigned 64-bit integer.
effect(mmap) fn w28_casb_parse_u64(p:int) -> int =
  let n = w28_casb_cstr_len(p) in
  iterate(w28_casb_parse_u64_step, n > 16 ? 16 : n, 0, p);

// Parse IPv4 dotted quad at p into 4 bytes at dst
/// Fold step that parses dotted-quad IPv4 octets into network byte order.
effect(mmap) fn parse_ip_step(st:int, i:int, ctx:int) -> int =
  let p = w28_casb_rd64(ctx, 0) in
  let dst = w28_casb_rd64(ctx, 8) in
  let oct = st & 3 in
  let cur = st >> 8 in
  let c = w28_casb_ub(p, i) in
  c == 0 ? (let _s = w28_casb_sb(dst, oct, cur) in st + (_s & 0)) :
  c == 46 ? (let _s = w28_casb_sb(dst, oct, cur) in ((oct + 1) & 3) + (_s & 0)) :
  (c >= 48 && c <= 57) ? (((cur * 10 + (c - 48)) << 8) | oct) : st;

/// Populates an IPv4 sockaddr_in structure at sa for ip_ptr and port.
effect(mmap) fn make_sockaddr_in(mem:int, sa:int, ip_ptr:int, port:int) -> int =
  let _0 = w28_casb_sb(sa, 0, 2) + w28_casb_sb(sa, 1, 0) + w28_casb_sb(sa, 2, (port >> 8) & 255) + w28_casb_sb(sa, 3, port & 255) in
  let _z = w28_casb_wr64(sa, 8, 0) in
  ip_ptr == 0 ? ((_0 + _z + w28_casb_wr64(sa, 4, 0)) & 0) : (
    let ctx = mem + 5568 in
    let _c = w28_casb_wr64(ctx, 0, ip_ptr) + w28_casb_wr64(ctx, 8, sa + 4) in
    let _r = iterate(parse_ip_step, w28_casb_cstr_len(ip_ptr) + 1, 0 + (_c & 0), ctx) in
    (_0 + _z + _r) & 0
  );

/// Reads the effective cluster authentication key from key_path into k_eff.
effect(mmap, fs_ro, read) fn read_key_eff(mem:int, key_path:int, k_eff:int) -> int =
  let fd = sys_openat(0 - 100, key_path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let rb = mem + 5632 in
    let n = sys_read(fd, rb, 64) in
    let cl = sys_close(fd) in
    n <= 0 ? ((0 - 2) + (cl & 0)) : (shake256_32(mem, rb, n, k_eff) + (cl & 0))
  );

/// Fold step that reads one chunk from an open file descriptor into dst.
effect(mmap, fs_ro, read) fn read_file_step(acc:int, i:int, ctx:int) -> int =
  acc < 0 ? acc :
  w28_casb_ub(ctx, 24) != 0 ? acc :
  let fd = w28_casb_rd64(ctx, 0) in
  let dst = w28_casb_rd64(ctx, 8) in
  let cap = w28_casb_rd64(ctx, 16) in
  let rem = cap - acc in
  rem <= 0 ? (let _d = w28_casb_sb(ctx, 24, 1) in acc + (_d & 0)) :
  let ch = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, dst + acc, ch) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = w28_casb_sb(ctx, 24, 1) in acc + (_d & 0)) :
  acc + n;

/// Reads up to cap bytes from path into dst and returns the byte count.
effect(mmap, fs_ro, read) fn read_file_all(mem:int, path:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 5568 in
    let _u = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, dst) + w28_casb_wr64(ctx, 16, cap) + w28_casb_sb(ctx, 24, 0) in
    let n = iterate(read_file_step, 32, 0 + (_u & 0), ctx) in
    let cl = sys_close(fd) in
    n + (cl & 0)
  );

/// Creates path with mode and writes n bytes from buf.
effect(mmap, fs_rw, write) fn w28_casb_write_file_all(mem:int, path:int, buf:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, mode) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 5568 in
    let _u = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, buf) + w28_casb_wr64(ctx, 16, n) + w28_casb_sb(ctx, 24, 0) in
    let w = iterate(write_exact_step, 32, 0 + (_u & 0), ctx) in
    let cl = sys_close(fd) in
    (w == n ? 0 : (0 - 2)) + (cl & 0)
  );

// Magic constants: "GSCASQ1\0" and "GSCASR1\0"
/// Writes the 8-byte CAS fetch request magic header at p.
effect(mmap) fn write_q_magic(p:int) -> int = (w28_casb_wr64(p, 0, 13881691877888839)) & 0;

/// Writes the 8-byte CAS fetch response magic header at p.
effect(mmap) fn write_r_magic(p:int) -> int = (w28_casb_wr64(p, 0, 13882791389516615)) & 0;

/// Returns nonzero when p matches the CAS fetch request magic header.
effect(mmap) fn eq_q_magic(p:int) -> int =
  (w28_casb_ub(p, 0) == 71 && w28_casb_ub(p, 1) == 83 && w28_casb_ub(p, 2) == 67 && w28_casb_ub(p, 3) == 65 &&
   w28_casb_ub(p, 4) == 83 && w28_casb_ub(p, 5) == 81 && w28_casb_ub(p, 6) == 49 && w28_casb_ub(p, 7) == 0) ? 1 : 0;

/// Returns nonzero when p matches the CAS fetch response magic header.
effect(mmap) fn eq_r_magic(p:int) -> int =
  (w28_casb_ub(p, 0) == 71 && w28_casb_ub(p, 1) == 83 && w28_casb_ub(p, 2) == 67 && w28_casb_ub(p, 3) == 65 &&
   w28_casb_ub(p, 4) == 83 && w28_casb_ub(p, 5) == 82 && w28_casb_ub(p, 6) == 49 && w28_casb_ub(p, 7) == 0) ? 1 : 0;

// ---- Mode 1: PQC-Only SHAKE256 CAS Server (--serve <port> <cas_dir> <key_file>) ----
/// Handles a single incoming CAS TCP client request on socket cfd.
effect(mmap, fs_ro, read, write, close) fn serve_handle_client(mem:int, cfd:int) -> int =
  let req = mem + 5760 in
  let resp = mem + 5824 in
  let ctx = mem + 5568 in
  let _r0 = w28_casb_wr64(ctx, 0, cfd) + w28_casb_wr64(ctx, 8, req) + w28_casb_wr64(ctx, 16, 40) + w28_casb_sb(ctx, 24, 0) in
  let rn = iterate(w28_casb_read_exact_step, 8, 0 + (_r0 & 0), ctx) in
  (rn != 40 || eq_q_magic(req) != 1 || w28_casb_is_hex32(req + 8) != 1) ? 0 : (
    let cdir = w28_casb_rd64(mem, 6000) in
    let clen = w28_casb_cstr_len(cdir) in
    let path = mem + 6144 in
    let _p0 = w28_casb_copy_b(ctx, path, cdir, clen) in
    let _p1 = w28_casb_sb(path, clen, 47) in
    let _p2 = w28_casb_copy_b(ctx, path + clen + 1, req + 8, 32) in
    let _p3 = w28_casb_sb(path, clen + 33, 46) + w28_casb_sb(path, clen + 34, 101) +
              w28_casb_sb(path, clen + 35, 108) + w28_casb_sb(path, clen + 36, 102) + w28_casb_sb(path, clen + 37, 0) in
    let elf_buf = mem + 16384 in
    let sz = read_file_all(mem, path + ((_p0 + _p1 + _p2 + _p3) & 0), elf_buf, 1048576) in
    is_valid_elf64(elf_buf, sz) != 1 ? (
      let _h = write_r_magic(resp) + w28_casb_wr64(resp, 8, 404) + w28_casb_wr64(resp, 16, 0) in
      let _w = w28_casb_wr64(ctx, 0, cfd) + w28_casb_wr64(ctx, 8, resp) + w28_casb_wr64(ctx, 16, 104) + w28_casb_sb(ctx, 24, 0) in
      iterate(write_exact_step, 4, 0 + ((_h + _w) & 0), ctx) & 0
    ) : (
      let _sh = shake256_32(mem, elf_buf, sz, resp + 24) in
      let _tg = compute_pqc_tag(mem, mem + 6016, sz, req + 8, resp + 24, resp + 56) in
      let _h = write_r_magic(resp) + w28_casb_wr64(resp, 8, 200) + w28_casb_wr64(resp, 16, sz) +
               w28_casb_wr64(resp, 88, 0) + w28_casb_wr64(resp, 96, 0) in
      let _w1 = w28_casb_wr64(ctx, 0, cfd) + w28_casb_wr64(ctx, 8, resp) + w28_casb_wr64(ctx, 16, 104) + w28_casb_sb(ctx, 24, 0) in
      let _s1 = iterate(write_exact_step, 8, 0 + ((_sh + _tg + _h + _w1) & 0), ctx) in
      let _w2 = w28_casb_wr64(ctx, 0, cfd) + w28_casb_wr64(ctx, 8, elf_buf) + w28_casb_wr64(ctx, 16, sz) + w28_casb_sb(ctx, 24, 0) in
      iterate(write_exact_step, 64, 0 + ((_s1 + _w2) & 0), ctx) & 0
    )
  );

/// Fold step that accepts and serves one incoming CAS TCP connection.
effect(mmap, net_tcp, accept, fs_ro, read, write, close) fn w28_casb_serve_step(acc:int, i:int, mem:int) -> int =
  let srv = w28_casb_rd64(mem, 5992) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? acc : (
    let tv = mem + 5968 in
    let _tv0 = w28_casb_wr64(tv, 0, 5) in
    let _tv1 = w28_casb_wr64(tv, 8, 0) in
    let _so1 = sys_setsockopt(cfd, 1, 20, tv + ((_tv0 + _tv1) & 0), 16) in
    let _so2 = sys_setsockopt(cfd, 1, 21, tv + (_so1 & 0), 16) in
    let _h = serve_handle_client(mem + (_so2 & 0), cfd) in
    let _c = sys_close(cfd) in
    acc + 1 + ((_h + _c) & 0)
  );

/// Runs the CAS TCP server loop bound to port serving artifacts from cdir.
effect(mmap, net_tcp, socket, bind, listen, accept, fs_ro, read, write, close) fn run_serve(mem:int, port:int, cdir:int, key_path:int) -> int =
  let _rk = w28_casb_pk_init_rc(mem + 4096) in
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
          let _u = w28_casb_wr64(mem, 5992, srv) + w28_casb_wr64(mem, 6000, cdir) in
          let _w = sys_write(1, "GSD_CAS_SERVE=READY pqc=SHAKE256\n", 33) in
          let _lp = iterate(w28_casb_serve_step, 10000, 0 + ((_u + _w) & 0), mem) in
          let _c = sys_close(srv) in
          (_lp + _c) & 0
        )
      )
    )
  );

// ---- Mode 2: PQC-Only SHAKE256 CAS Fetch (--fetch <ip> <port> <key_hex> <out_elf> <key_file> [tamper]) ----
/// Converts a 4-bit nibble n to its lowercase hexadecimal ASCII byte.
effect(mmap) fn w28_casb_hex_ch(n:int) -> int =
  let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

/// Fold step that formats one nibble of a 64-bit value into hex.
effect(mmap) fn w28_casb_fmt_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = w28_casb_rd64(ctx, 0) in
  let v = w28_casb_rd64(ctx, 8) in
  let u = w28_casb_sb(dst, pos, w28_casb_hex_ch(v >> ((15 - i) * 4))) in
  pos + 1 + (u & 0);

/// Appends a 16-character lowercase hex representation of v to dst+pos.
effect(mmap) fn w28_casb_append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u = w28_casb_wr64(ctx, 0, dst) + w28_casb_wr64(ctx, 8, v) in
  iterate(w28_casb_fmt_hex16_step, 16, pos + (u & 0), ctx);

/// Fold step that extracts one decimal digit while formatting an integer.
effect(mmap) fn w28_casb_dec_step(st:int, i:int, mem:int) -> int =
  let v = st >> 8 in
  let c = st & 255 in
  (v == 0 && c > 0) ? st : (
    let d = v - (v / 10) * 10 in
    let u = w28_casb_sb(mem + 960, c, 48 + d) in
    ((v / 10) << 8) | (c + 1) + (u & 0)
  );

/// Fold step that writes extracted decimal digits in forward order.
effect(mmap) fn w28_casb_rev_step(acc:int, i:int, mem:int) -> int =
  let dst = w28_casb_rd64(mem, 928) in
  let cnt = w28_casb_rd64(mem, 936) in
  acc + w28_casb_sb(dst, i, w28_casb_ub(mem + 960, cnt - 1 - i));

/// Appends unsigned decimal integer val to dst+pos and returns the new position.
effect(mmap) fn w28_casb_append_dec(mem:int, dst:int, pos:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(w28_casb_dec_step, 18, v << 8, mem) in
  let cnt = st & 255 in
  let u = w28_casb_wr64(mem, 928, dst + pos) + w28_casb_wr64(mem, 936, cnt) in
  let r = iterate(w28_casb_rev_step, cnt, 0 + (u & 0), mem) in
  pos + cnt + (r & 0);

// Parse idx-th comma-separated peer from spec ("ip" or "ip:port") into out_ip (null-terminated).
// Returns effective port (>0), or 0 if idx is past end of list.
/// Fold step that advances past a comma delimiter in a peer list.
effect(mmap) fn skip_comma_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 15) & 1 in
  done == 1 ? st : (
    let spec = w28_casb_rd64(ctx, 0) in
    let want = w28_casb_rd64(ctx, 8) in
    let cur_idx = st >> 16 in
    let c = w28_casb_ub(spec, i) in
    c == 0 ? ((1 << 15) | (cur_idx << 16) | i) :
    cur_idx == want ? ((1 << 15) | (cur_idx << 16) | i) :
    c == 44 ? (((cur_idx + 1) << 16) | (i + 1)) :
    ((cur_idx << 16) | (i + 1))
  );

/// Fold step that copies the host/IP portion of a peer spec entry.
effect(mmap) fn copy_peer_ip_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 16) & 1 in
  done == 1 ? st : (
    let spec = w28_casb_rd64(ctx, 0) in
    let out_ip = w28_casb_rd64(ctx, 8) in
    let start = w28_casb_rd64(ctx, 16) in
    let pos = st & 65535 in
    let c = w28_casb_ub(spec, start + i) in
    (c == 0 || c == 44 || c == 58) ? (
      let _z = w28_casb_sb(out_ip, pos, 0) in
      (1 << 16) | pos | (_z & 0)
    ) : (
      let _s = w28_casb_sb(out_ip, pos, c) in
      ((pos + 1) & 65535) | (_s & 0)
    )
  );

/// Fold step that parses the optional port portion of a peer spec entry.
effect(mmap) fn parse_peer_port_step(st:int, i:int, ctx:int) -> int =
  let done = (st >> 32) & 1 in
  done == 1 ? st : (
    let spec = w28_casb_rd64(ctx, 0) in
    let start = w28_casb_rd64(ctx, 16) in
    let p = st & 4294967295 in
    let c = w28_casb_ub(spec, start + i) in
    (c == 0 || c == 44) ? ((1 << 32) | p) :
    (c >= 48 && c <= 57) ? ((p * 10 + (c - 48)) & 4294967295) :
    ((1 << 32) | p)
  );

/// Extracts the IP and port of peer idx from a comma-separated peer specification.
effect(mmap) fn split_peer_at(mem:int, spec:int, idx:int, out_ip:int, def_port:int) -> int =
  let ctx = mem + 5568 in
  let _u0 = w28_casb_wr64(ctx, 0, spec) + w28_casb_wr64(ctx, 8, idx) in
  let s0 = iterate(skip_comma_step, 512, 0 + (_u0 & 0), ctx) in
  let cur_idx = s0 >> 16 in
  let start = s0 & 32767 in
  (cur_idx != idx || w28_casb_ub(spec, start) == 0) ? 0 : (
    let _u1 = w28_casb_wr64(ctx, 0, spec) + w28_casb_wr64(ctx, 8, out_ip) + w28_casb_wr64(ctx, 16, start) in
    let s1 = iterate(copy_peer_ip_step, 64, 0 + (_u1 & 0), ctx) in
    let ip_len = s1 & 65535 in
    ip_len == 0 ? 0 : (
      w28_casb_ub(spec, start + ip_len) != 58 ? def_port : (
        let _u2 = w28_casb_wr64(ctx, 16, start + ip_len + 1) in
        let s2 = iterate(parse_peer_port_step, 8, 0 + (_u2 & 0), ctx) in
        let p = s2 & 4294967295 in
        p > 0 ? p : def_port
      )
    )
  );

/// Connects to one CAS peer, verifies the PQC MAC, and stores the fetched ELF.
effect(mmap, net_tcp, socket, connect, fs_rw, read, write, close) fn fetch_one_peer(mem:int, ip_ptr:int, port:int, key_hex:int, out_elf:int, peer_idx:int) -> int =
  let tamper = w28_casb_rd64(mem, 6056) in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 22 : (
    let sa = mem + 128 in
    let _sa = make_sockaddr_in(mem, sa, ip_ptr, port) in
    let cr = sys_connect(fd, sa + (_sa & 0), 16) in
    cr != 0 ? (let _c = sys_close(fd) in 22 + (_c & 0)) : (
      let req = mem + 5760 in
      let resp = mem + 5824 in
      let ctx = mem + 5568 in
      let _q = write_q_magic(req) + w28_casb_copy_b(ctx, req + 8, key_hex, 32) in
      let _wq = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, req) + w28_casb_wr64(ctx, 16, 40) + w28_casb_sb(ctx, 24, 0) in
      let _sq = iterate(write_exact_step, 8, 0 + ((_q + _wq) & 0), ctx) in
      let _rh = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, resp) + w28_casb_wr64(ctx, 16, 104) + w28_casb_sb(ctx, 24, 0) in
      let hn = iterate(w28_casb_read_exact_step, 16, 0 + ((_sq + _rh) & 0), ctx) in
      (hn != 104 || eq_r_magic(resp) != 1 || w28_casb_rd64(resp, 8) != 200) ? (let _c = sys_close(fd) in 23 + (_c & 0)) : (
        let sz = w28_casb_rd64(resp, 16) in
        (sz < 120 || sz > 1048576) ? (let _c = sys_close(fd) in 23 + (_c & 0)) : (
          let elf_buf = mem + 16384 in
          let _re = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, elf_buf) + w28_casb_wr64(ctx, 16, sz) + w28_casb_sb(ctx, 24, 0) in
          let en = iterate(w28_casb_read_exact_step, 128, 0 + (_re & 0), ctx) in
          let _cl = sys_close(fd) in
          en != sz ? (23 + (_cl & 0)) : (
            let _tb = tamper == 2 ? w28_casb_sb(elf_buf, 0, w28_casb_ub(elf_buf, 0) ^ 1) : 0 in
            let _ts = tamper == 1 ? w28_casb_sb(resp, 56, w28_casb_ub(resp, 56) ^ 1) : 0 in
            let exp_sh = mem + 6400 in
            let exp_tg = mem + 6464 in
            let _sh = shake256_32(mem, elf_buf + ((_tb + _ts) & 0), sz, exp_sh) in
            (ct_eq32(ctx, exp_sh, resp + 24) != 1 || is_valid_elf64(elf_buf, sz) != 1) ? (24 + ((_sh + _cl) & 0)) : (
              let _tg = compute_pqc_tag(mem, mem + 6016, sz, key_hex, exp_sh, exp_tg) in
              ct_eq32(ctx, exp_tg, resp + 56) != 1 ? (25 + (_tg & 0)) : (
                let wr = w28_casb_write_file_all(mem, out_elf, elf_buf, sz, 493) in
                wr != 0 ? 26 : (
                  let o = mem + 1024 in
                  let _w1 = sys_write(1, "GSD_CAS_FETCH=OK bytes=", 23) in
                  let p1 = w28_casb_append_dec(mem, o, 0, sz) in
                  let _w2 = sys_write(1, o, p1) in
                  let _w3 = sys_write(1, " pqc=SHAKE256 key=", 18) in
                  let _w4 = sys_write(1, key_hex, 32) in
                  let _w5 = sys_write(1, " peer=", 6) in
                  let p2 = w28_casb_append_dec(mem, o, 0, peer_idx) in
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

/// Fold step that attempts to fetch a CAS artifact from the indexed peer.
effect(mmap, net_tcp, socket, connect, fs_rw, read, write, close) fn fetch_peer_step(st:int, i:int, mem:int) -> int =
  (st == 0 || st == 24 || st == 25 || st == 26) ? st : (
    let spec = w28_casb_rd64(mem, 6064) in
    let def_port = w28_casb_rd64(mem, 6072) in
    let key_hex = w28_casb_rd64(mem, 6080) in
    let out_elf = w28_casb_rd64(mem, 6088) in
    let ip_buf = mem + 6144 in
    let p = split_peer_at(mem, spec, i, ip_buf, def_port) in
    p <= 0 ? st : fetch_one_peer(mem, ip_buf, p, key_hex, out_elf, i)
  );

/// Fetches a verified CAS ELF artifact by key_hex from one or more peers.
effect(mmap, net_tcp, socket, connect, fs_ro, fs_rw, read, write, close) fn run_fetch(mem:int, ip_ptr:int, port:int, key_hex:int, out_elf:int, key_path:int) -> int =
  w28_casb_is_hex32(key_hex) != 1 ? 20 :
  let _rk = w28_casb_pk_init_rc(mem + 4096) in
  let _kf = read_key_eff(mem, key_path, mem + 6016) in
  _kf != 0 ? (21 + (_rk & 0)) : (
    let _u = w28_casb_wr64(mem, 6064, ip_ptr) + w28_casb_wr64(mem, 6072, port) + w28_casb_wr64(mem, 6080, key_hex) + w28_casb_wr64(mem, 6088, out_elf) in
    iterate(fetch_peer_step, 8, 22 + (_u & 0), mem)
  );

// ---- Mode 0 (legacy compatible): AF_UNIX Authenticated GHB3 Probe ----
/// Sends one authenticated probe request over the gsd-ipc Unix socket.
effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime) fn probe_once(mem:int, key:int, slen:int, term:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let ctx = mem in
  let t0 = w28_casb_now_us(mem + 64) in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 - 3) : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in (0 - 3) + (cl & 0)) : (
      let kep = 1 in
      let meta = 1 | (kep << 16) in
      let tag = auth_tag(key, term ^ kep, meta) in
      let r0 = w28_casb_wr64(req, 0, 1212697417) + w28_casb_wr64(req, 8, meta) + w28_casb_wr64(req, 16, term) + w28_casb_wr64(req, 24, tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      wn != 32 ? (let cl = sys_close(fd) in (0 - 4) + (cl & 0)) : (
        let c0 = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, ack) + w28_casb_wr64(ctx, 16, 32) + w28_casb_sb(ctx, 24, 0) in
        let rn = iterate(w28_casb_read_exact_step, 32, 0 + (c0 & 0), ctx) in
        let cl = sys_close(fd) in
        rn != 32 ? ((0 - 4) + (cl & 0)) : (
          let am = w28_casb_rd64(ack, 0) in
          let aseq = w28_casb_rd64(ack, 8) in
          let ath = w28_casb_rd64(ack, 16) in
          let atag = w28_casb_rd64(ack, 24) in
          let exp = auth_tag(key, term ^ kep, aseq ^ ath) in
          (am != 1212697417 || atag != exp) ? ((0 - 5) + (cl & 0)) : (
            let t1 = w28_casb_now_us(mem + 80) in
            let dt = t1 - t0 in
            let d = dt < 0 ? 0 : dt in
            let u1 = w28_casb_wr64(mem, 800, aseq) + w28_casb_wr64(mem, 808, ath) in
            d + ((u1 + cl) & 0)
          )
        )
      )
    )
  );

/// Verifies that the gsd-ipc daemon rejects a probe with a tampered MAC.
effect(mmap, net_unix, socket, connect, read, write, close) fn probe_bad_mac(mem:int, key:int, slen:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? 0 : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let meta = 1 | (1 << 16) in
      let bad_tag = auth_tag(key, 0, meta) ^ 1 in
      let r0 = w28_casb_wr64(req, 0, 1212697417) + w28_casb_wr64(req, 8, meta) + w28_casb_wr64(req, 16, 1) + w28_casb_wr64(req, 24, bad_tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      let rn = sys_read(fd, ack, 32) in
      let cl = sys_close(fd) in
      let ok_rej = (rn != 32 || w28_casb_rd64(ack, 0) != 1212697417) ? 1 : 0 in
      ok_rej + ((wn + cl) & 0)
    )
  );

/// Fold step that runs one timed iteration of the Unix socket probe benchmark.
effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime) fn bench_step(acc:int, i:int, mem:int) -> int =
  acc < 0 ? acc : (
    let key = w28_casb_rd64(mem, 816) in
    let slen = w28_casb_rd64(mem, 824) in
    let dt = probe_once(mem, key, slen, 1 + i) in
    dt < 0 ? dt : (
      let mn = w28_casb_rd64(mem, 832) in
      let mx = w28_casb_rd64(mem, 840) in
      let u1 = dt < mn ? w28_casb_wr64(mem, 832, dt) : 0 in
      let u2 = dt > mx ? w28_casb_wr64(mem, 840, dt) : 0 in
      acc + dt + ((u1 + u2) & 0)
    )
  );

/// Writes the literal protocol header string into arena offset o.
effect(mmap) fn put_lit_hdr(o:int) -> int =
  let a = w28_casb_wr64(o, 0, 6868905614287065927) + w28_casb_wr64(o, 8, 5719366224174469698) + w28_casb_wr64(o, 16, 8315160517810331723) + w28_casb_wr64(o, 24, 8171063681018245437) + w28_casb_sb(o, 32, 61) in
  33 + (a & 0);

/// Executes the gsd-ipc Unix socket probe suite and negative MAC check.
effect(mmap, net_unix, socket, connect, fs_ro, read, write, close, time, clock_gettime) fn run_unix_probe(mem:int) -> int =
  let sa = mem + 128 in
  let u_fam = w28_casb_sb(sa, 0, 1) + w28_casb_sb(sa, 1, 0) in
  let slen = write_sock_path(sa + 2) in
  let kp = mem + 320 in
  let klen = write_key_path(kp) in
  let kfd = sys_openat(0 - 100, kp + ((u_fam + klen) & 0), 131072, 0) in
  kfd < 0 ? 2 : (
    let kn = sys_read(kfd, mem + 480, 8) in
    let kc = sys_close(kfd) in
    kn != 8 ? (2 + (kc & 0)) : (
      let key = w28_casb_rd64(mem + 480, 0) in
      let ui = w28_casb_wr64(mem, 816, key) + w28_casb_wr64(mem, 824, slen) + w28_casb_wr64(mem, 832, 999999999) + w28_casb_wr64(mem, 840, 0) in
      let total_us = iterate(bench_step, 100, 0 + (ui & 0), mem) in
      total_us < 0 ? 5 : (
        let bad_rej = probe_bad_mac(mem, key, slen) in
        bad_rej != 1 ? 6 : (
          let aseq = w28_casb_rd64(mem, 800) in
          let ath = w28_casb_rd64(mem, 808) in
          let mn = w28_casb_rd64(mem, 832) in
          let mx = w28_casb_rd64(mem, 840) in
          let avg = total_us / 100 in
          let stamp = auth_tag(key, aseq ^ ath, 1712194227) in
          let o = mem + 1024 in
          let p0 = put_lit_hdr(o) in
          let p1 = w28_casb_append_dec(mem, o, p0, aseq) in
          let u1 = w28_casb_sb(o, p1, 32) + w28_casb_sb(o, p1 + 1, 116) + w28_casb_sb(o, p1 + 2, 104) + w28_casb_sb(o, p1 + 3, 61) in
          let p2 = w28_casb_append_hex16(mem, o, p1 + 4 + (u1 & 0), ath) in
          let u2 = w28_casb_sb(o, p2, 32) + w28_casb_sb(o, p2 + 1, 97) + w28_casb_sb(o, p2 + 2, 118) + w28_casb_sb(o, p2 + 3, 103) +
                   w28_casb_sb(o, p2 + 4, 95) + w28_casb_sb(o, p2 + 5, 117) + w28_casb_sb(o, p2 + 6, 115) + w28_casb_sb(o, p2 + 7, 61) in
          let p3 = w28_casb_append_dec(mem, o, p2 + 8 + (u2 & 0), avg) in
          let u3 = w28_casb_sb(o, p3, 32) + w28_casb_sb(o, p3 + 1, 109) + w28_casb_sb(o, p3 + 2, 105) + w28_casb_sb(o, p3 + 3, 110) +
                   w28_casb_sb(o, p3 + 4, 95) + w28_casb_sb(o, p3 + 5, 117) + w28_casb_sb(o, p3 + 6, 115) + w28_casb_sb(o, p3 + 7, 61) in
          let p4 = w28_casb_append_dec(mem, o, p3 + 8 + (u3 & 0), mn) in
          let u4 = w28_casb_sb(o, p4, 32) + w28_casb_sb(o, p4 + 1, 109) + w28_casb_sb(o, p4 + 2, 97) + w28_casb_sb(o, p4 + 3, 120) +
                   w28_casb_sb(o, p4 + 4, 95) + w28_casb_sb(o, p4 + 5, 117) + w28_casb_sb(o, p4 + 6, 115) + w28_casb_sb(o, p4 + 7, 61) in
          let p5 = w28_casb_append_dec(mem, o, p4 + 8 + (u4 & 0), mx) in
          let u5 = w28_casb_sb(o, p5, 32) + w28_casb_sb(o, p5 + 1, 115) + w28_casb_sb(o, p5 + 2, 116) + w28_casb_sb(o, p5 + 3, 97) +
                   w28_casb_sb(o, p5 + 4, 109) + w28_casb_sb(o, p5 + 5, 112) + w28_casb_sb(o, p5 + 6, 61) in
          let p6 = w28_casb_append_hex16(mem, o, p5 + 7 + (u5 & 0), stamp) in
          let u6 = w28_casb_sb(o, p6, 32) + w28_casb_sb(o, p6 + 1, 98) + w28_casb_sb(o, p6 + 2, 97) + w28_casb_sb(o, p6 + 3, 100) +
                   w28_casb_sb(o, p6 + 4, 95) + w28_casb_sb(o, p6 + 5, 109) + w28_casb_sb(o, p6 + 6, 97) + w28_casb_sb(o, p6 + 7, 99) +
                   w28_casb_sb(o, p6 + 8, 95) + w28_casb_sb(o, p6 + 9, 114) + w28_casb_sb(o, p6 + 10, 101) + w28_casb_sb(o, p6 + 11, 106) +
                   w28_casb_sb(o, p6 + 12, 61) + w28_casb_sb(o, p6 + 13, 49) + w28_casb_sb(o, p6 + 14, 10) in
          let w = sys_write(1, o, p6 + 15 + (u6 & 0)) in
          w == p6 + 15 ? 0 : 7
        )
      )
    )
  );

/// Returns nonzero when CLI argument a equals 'serve'.
effect(mmap) fn is_serve_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 115 && w28_casb_ub(a, 3) == 101 &&
   w28_casb_ub(a, 4) == 114 && w28_casb_ub(a, 5) == 118 && w28_casb_ub(a, 6) == 101 && w28_casb_ub(a, 7) == 0) ? 1 : 0;

/// Returns nonzero when CLI argument a equals 'fetch'.
effect(mmap) fn is_fetch_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 102 && w28_casb_ub(a, 3) == 101 &&
   w28_casb_ub(a, 4) == 116 && w28_casb_ub(a, 5) == 99 && w28_casb_ub(a, 6) == 104 && w28_casb_ub(a, 7) == 0) ? 1 : 0;

// ---- Mode 3: Safe CAS GC (--gc <cas_dir> <manifest_jsonl> [--dry-run|--apply]) ----
/// Returns nonzero when CLI argument a equals 'gc'.
effect(mmap) fn is_gc_arg(a:int) -> int = (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 103 && w28_casb_ub(a, 3) == 99 && w28_casb_ub(a, 4) == 0) ? 1 : 0;

/// Returns nonzero when CLI argument a equals '--apply'.
effect(mmap) fn is_apply_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 97 && w28_casb_ub(a, 3) == 112 &&
   w28_casb_ub(a, 4) == 112 && w28_casb_ub(a, 5) == 108 && w28_casb_ub(a, 6) == 121 && w28_casb_ub(a, 7) == 0) ? 1 : 0;

/// Returns nonzero when directory entry name is a 32-hex CAS ELF filename.
effect(mmap) fn gc_is_cas_elf_name(name:int) -> int =
  (w28_casb_is_hex32(name) == 1 && w28_casb_ub(name, 32) == 46 && w28_casb_ub(name, 33) == 101 &&
   w28_casb_ub(name, 34) == 108 && w28_casb_ub(name, 35) == 102 && w28_casb_ub(name, 36) == 0) ? 1 : 0;

/// Returns nonzero when hay[off..off+32] equals the 32-byte needle.
effect(mmap) fn gc_eq32_at(hay:int, off:int, needle:int) -> int =
  let ctx_dummy = 0 in
  (w28_casb_ub(hay, off) == w28_casb_ub(needle, 0) && w28_casb_ub(hay, off + 1) == w28_casb_ub(needle, 1) &&
   w28_casb_ub(hay, off + 2) == w28_casb_ub(needle, 2) && w28_casb_ub(hay, off + 3) == w28_casb_ub(needle, 3) &&
   w28_casb_ub(hay, off + 4) == w28_casb_ub(needle, 4) && w28_casb_ub(hay, off + 5) == w28_casb_ub(needle, 5) &&
   w28_casb_ub(hay, off + 6) == w28_casb_ub(needle, 6) && w28_casb_ub(hay, off + 7) == w28_casb_ub(needle, 7) &&
   w28_casb_ub(hay, off + 8) == w28_casb_ub(needle, 8) && w28_casb_ub(hay, off + 9) == w28_casb_ub(needle, 9) &&
   w28_casb_ub(hay, off + 10) == w28_casb_ub(needle, 10) && w28_casb_ub(hay, off + 11) == w28_casb_ub(needle, 11) &&
   w28_casb_ub(hay, off + 12) == w28_casb_ub(needle, 12) && w28_casb_ub(hay, off + 13) == w28_casb_ub(needle, 13) &&
   w28_casb_ub(hay, off + 14) == w28_casb_ub(needle, 14) && w28_casb_ub(hay, off + 15) == w28_casb_ub(needle, 15) &&
   w28_casb_ub(hay, off + 16) == w28_casb_ub(needle, 16) && w28_casb_ub(hay, off + 17) == w28_casb_ub(needle, 17) &&
   w28_casb_ub(hay, off + 18) == w28_casb_ub(needle, 18) && w28_casb_ub(hay, off + 19) == w28_casb_ub(needle, 29 - 10) &&
   w28_casb_ub(hay, off + 20) == w28_casb_ub(needle, 20) && w28_casb_ub(hay, off + 21) == w28_casb_ub(needle, 21) &&
   w28_casb_ub(hay, off + 22) == w28_casb_ub(needle, 22) && w28_casb_ub(hay, off + 23) == w28_casb_ub(needle, 23) &&
   w28_casb_ub(hay, off + 24) == w28_casb_ub(needle, 24) && w28_casb_ub(hay, off + 25) == w28_casb_ub(needle, 25) &&
   w28_casb_ub(hay, off + 26) == w28_casb_ub(needle, 26) && w28_casb_ub(hay, off + 27) == w28_casb_ub(needle, 27) &&
   w28_casb_ub(hay, off + 28) == w28_casb_ub(needle, 28) && w28_casb_ub(hay, off + 29) == w28_casb_ub(needle, 29) &&
   w28_casb_ub(hay, off + 30) == w28_casb_ub(needle, 30) && w28_casb_ub(hay, off + 31) == w28_casb_ub(needle, 31)) ? (1 + (ctx_dummy & 0)) : 0;

/// Fold step that searches a manifest buffer for a 32-hex key match.
effect(mmap) fn gc_find32_step(found:int, i:int, ctx:int) -> int =
  found != 0 ? 1 : (
    let hay = w28_casb_rd64(ctx, 0) in
    let needle = w28_casb_rd64(ctx, 8) in
    gc_eq32_at(hay, i, needle)
  );

/// Returns nonzero when key32 appears in the loaded manifest buffer.
effect(mmap) fn gc_is_pinned(mem:int, man_buf:int, man_len:int, key32:int) -> int =
  man_len < 32 ? 0 : (
    let ctx = mem + 5568 in
    let lim = man_len - 31 in
    let _u = w28_casb_wr64(ctx, 0, man_buf) + w28_casb_wr64(ctx, 8, key32) in
    iterate(gc_find32_step, lim > 131072 ? 131072 : lim, 0 + (_u & 0), ctx)
  );

// cfg at mem + 6200: +0 dbuf, +8 nbytes, +16 mem, +24 man_buf, +32 man_len, +40 cdir, +48 apply, +56 total, +64 kept, +72 unpinned, +80 deleted
/// Fold step that inspects one getdents64 entry during CAS garbage collection.
effect(mmap, fs_rw, read, write, close) fn gc_scan_buf_step(off:int, i:int, cfg:int) -> int =
  let nbytes = w28_casb_rd64(cfg, 8) in
  off + 19 >= nbytes ? nbytes : (
    let dbuf = w28_casb_rd64(cfg, 0) in
    let reclen = w28_casb_ub(dbuf, off + 16) | (w28_casb_ub(dbuf, off + 17) << 8) in
    reclen < 20 || off + reclen > nbytes ? nbytes : (
      let dtype = w28_casb_ub(dbuf, off + 18) in
      let np = dbuf + off + 19 in
      let _u = (dtype != 8 || gc_is_cas_elf_name(np) != 1) ? 0 : (
        let mem = w28_casb_rd64(cfg, 16) in
        let man_buf = w28_casb_rd64(cfg, 24) in
        let man_len = w28_casb_rd64(cfg, 32) in
        let cdir = w28_casb_rd64(cfg, 40) in
        let do_apply = w28_casb_rd64(cfg, 48) in
        let _t = w28_casb_wr64(cfg, 56, w28_casb_rd64(cfg, 56) + 1) in
        let pinned = gc_is_pinned(mem, man_buf, man_len, np) in
        pinned == 1 ? (w28_casb_wr64(cfg, 64, w28_casb_rd64(cfg, 64) + 1) + (_t & 0)) : (
          let _up = w28_casb_wr64(cfg, 72, w28_casb_rd64(cfg, 72) + 1) in
          do_apply != 1 ? ((_t + _up) & 0) : (
            let fp = mem + 6400 in
            let clen = w28_casb_cstr_len(cdir) in
            let _0 = w28_casb_copy_b(mem + 5568, fp, cdir, clen) in
            let _1 = w28_casb_sb(fp, clen, 47) in
            let _2 = w28_casb_copy_b(mem + 5568, fp + clen + 1, np, 36) in
            let _3 = w28_casb_sb(fp, clen + 37, 0) in
            let ur = sys_unlinkat(0 - 100, fp + ((_0 + _1 + _2 + _3) & 0), 0) in
            let _dl = ur == 0 ? w28_casb_wr64(cfg, 80, w28_casb_rd64(cfg, 80) + 1) : 0 in
            (_t + _up + _dl) & 0
          )
        )
      ) in
      off + reclen + ((_u + i) & 0)
    )
  );

/// Fold step that reads directory entry batches from cdir during GC.
effect(mmap, openat, unlinkat, fs_ro, fs_rw, fs_dir, getdents64, read, write, close) fn gc_loop_step(done:int, i:int, cfg:int) -> int =
  done != 0 ? 1 : (
    let dfd = w28_casb_rd64(cfg, 88) in
    let dbuf = w28_casb_rd64(cfg, 0) in
    let n = sys_getdents64(dfd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let _u = w28_casb_wr64(cfg, 8, n) in
      let _s = iterate(gc_scan_buf_step, 4096, 0 + (_u & 0), cfg) in
      0 + ((_s + i) & 0)
    )
  );

/// Scans cdir and reports or deletes unpinned CAS ELF files when do_apply is set.
effect(mmap, openat, unlinkat, fs_ro, fs_rw, fs_dir, getdents64, read, write, close) fn run_gc(mem:int, cdir:int, man_path:int, do_apply:int) -> int =
  let man_buf = mem + 16384 in
  let man_len = read_file_all(mem, man_path, man_buf, 131072) in
  man_len < 0 ? 31 : (
    let dfd = sys_openat(0 - 100, cdir, 131072, 0) in
    dfd < 0 ? 32 : (
      let dbuf = mem + 163840 in
      let cfg = mem + 6200 in
      let _u = w28_casb_wr64(cfg, 0, dbuf) + w28_casb_wr64(cfg, 8, 0) + w28_casb_wr64(cfg, 16, mem) +
               w28_casb_wr64(cfg, 24, man_buf) + w28_casb_wr64(cfg, 32, man_len) + w28_casb_wr64(cfg, 40, cdir) +
               w28_casb_wr64(cfg, 48, do_apply) + w28_casb_wr64(cfg, 56, 0) + w28_casb_wr64(cfg, 64, 0) +
               w28_casb_wr64(cfg, 72, 0) + w28_casb_wr64(cfg, 80, 0) + w28_casb_wr64(cfg, 88, dfd) in
      let _lp = iterate(gc_loop_step, 64, 0 + (_u & 0), cfg) in
      let _cl = sys_close(dfd) in
      let o = mem + 1024 in
      let _w1 = sys_write(1, "GSD_CAS_GC=OK mode=", 19) in
      let _w2 = do_apply == 1 ? sys_write(1, "apply", 5) : sys_write(1, "dry_run", 7) in
      let _w3 = sys_write(1, " total=", 7) in
      let p1 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(cfg, 56)) in
      let _w4 = sys_write(1, o, p1) in
      let _w5 = sys_write(1, " kept=", 6) in
      let p2 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(cfg, 64)) in
      let _w6 = sys_write(1, o, p2) in
      let _w7 = sys_write(1, " unpinned=", 10) in
      let p3 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(cfg, 72)) in
      let _w8 = sys_write(1, o, p3) in
      let _w9 = sys_write(1, " deleted=", 9) in
      let p4 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(cfg, 80)) in
      let _w10 = sys_write(1, o, p4) in
      let _w11 = sys_write(1, "\n", 1) in
      (_lp + _cl + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0
    )
  );



// ---- Mode 4: PQC-Only SHAKE256 Multi-Peer Pull Sync ----
// --sync <peer_list> <port> <cas_dir> <key_path> <keys_file>
/// Returns nonzero when CLI argument a equals 'sync'.
effect(mmap) fn is_sync_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 115 &&
   w28_casb_ub(a, 3) == 121 && w28_casb_ub(a, 4) == 110 && w28_casb_ub(a, 5) == 99 && w28_casb_ub(a, 6) == 0) ? 1 : 0;

/// Fold step that copies one byte of a key or path during CAS sync.
effect(mmap) fn sync_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = w28_casb_rd64(ctx, 0) in
  let src = w28_casb_rd64(ctx, 8) in
  acc + w28_casb_sb(dst, i, w28_casb_ub(src, i));

/// Fold step that locates the next newline delimiter in a keys file buffer.
effect(mmap) fn sync_find_nl_step(pos:int, i:int, ctx:int) -> int =
  pos >= 0 ? pos : (
    let buf = w28_casb_rd64(ctx, 0) in
    let start = w28_casb_rd64(ctx, 8) in
    let len = w28_casb_rd64(ctx, 16) in
    let p = start + i in
    p >= len ? len : (w28_casb_ub(buf, p) == 10 ? p : pos)
  );

/// Builds the full destination path cdir/<key> in out_p.
effect(mmap) fn sync_build_path(mem:int, cdir:int, key_buf:int, out_p:int) -> int =
  let clen = bslice_cstr_len(cdir, 256) in
  let cctx = mem + 1101000 in
  let _u0 = w28_casb_wr64(cctx, 0, out_p) + w28_casb_wr64(cctx, 8, cdir) in
  let _c0 = iterate(sync_copy_step, clen, 0 + (_u0 & 0), cctx) in
  let _s = w28_casb_sb(out_p, clen, 47) in
  let _u1 = w28_casb_wr64(cctx, 0, out_p + clen + 1) + w28_casb_wr64(cctx, 8, key_buf) in
  let _c1 = iterate(sync_copy_step, 32, 0 + (_u1 & 0), cctx) in
  let _e = w28_casb_sb(out_p, clen + 33, 46) + w28_casb_sb(out_p, clen + 34, 101) +
           w28_casb_sb(out_p, clen + 35, 108) + w28_casb_sb(out_p, clen + 36, 102) + w28_casb_sb(out_p, clen + 37, 0) in
  (_c0 + _s + _c1 + _e) & 0;

/// Fold step that processes one key line and fetches missing artifacts from peers.
effect(mmap, net_tcp, socket, connect, openat, fs_ro, fs_rw, read, write, close) fn sync_line_step(st:int, i:int, scfg:int) -> int =
  st != 0 ? st : (
    let pos = w28_casb_rd64(scfg, 8) in
    let len = w28_casb_rd64(scfg, 16) in
    pos >= len ? 1 : (
      let mem = w28_casb_rd64(scfg, 0) in
      let buf = w28_casb_rd64(scfg, 24) in
      let fctx = mem + 1101056 in
      let _fu = w28_casb_wr64(fctx, 0, buf) + w28_casb_wr64(fctx, 8, pos) + w28_casb_wr64(fctx, 16, len) in
      let nl = iterate(sync_find_nl_step, 128, 0 - 1 + (_fu & 0), fctx) in
      let l_end = nl < 0 ? (pos + 128 < len ? pos + 128 : len) : nl in
      let l_len = l_end - pos in
      let _np = w28_casb_wr64(scfg, 8, l_end + 1) in
      l_len < 32 ? (0 + (_np & 0)) : (
        let kbuf = mem + 1100512 in
        let cctx = mem + 1101000 in
        let _ku = w28_casb_wr64(cctx, 0, kbuf) + w28_casb_wr64(cctx, 8, buf + pos) in
        let _kc = iterate(sync_copy_step, 32, 0 + (_ku & 0), cctx) + w28_casb_sb(kbuf, 32, 0) in
        w28_casb_is_hex32(kbuf + ((_kc + _np) & 0)) != 1 ? 0 : (
          let cdir = w28_casb_rd64(scfg, 40) in
          let out_p = mem + 1100000 in
          let _bp = sync_build_path(mem, cdir, kbuf, out_p) in
          let efd = sys_openat(0 - 100, out_p + (_bp & 0), 131072, 0) in
          efd >= 0 ? (
            let _cl = sys_close(efd) in
            let _ih = w28_casb_wr64(scfg, 56, w28_casb_rd64(scfg, 56) + 1) in
            0 + ((_cl + _ih) & 0)
          ) : (
            let _tm = w28_casb_wr64(mem, 6056, 0) in
            let rc = run_fetch(mem + (_tm & 0), w28_casb_rd64(scfg, 32), w28_casb_rd64(scfg, 80), kbuf, out_p, w28_casb_rd64(scfg, 48)) in
            (rc == 24 || rc == 25) ? rc : (
              rc == 0 ? (let _ip = w28_casb_wr64(scfg, 64, w28_casb_rd64(scfg, 64) + 1) in _ip & 0) :
                        (let _im = w28_casb_wr64(scfg, 72, w28_casb_rd64(scfg, 72) + 1) in _im & 0)
            )
          )
        )
      )
    )
  );

/// Synchronizes all keys listed in keys_file from peers into local CAS directory cdir.
effect(mmap, net_tcp, socket, connect, openat, fs_ro, fs_rw, read, write, close) fn run_sync(mem:int, peers:int, port:int, cdir:int, key_path:int, keys_file:int) -> int =
  let kbuf = mem + 1064960 in
  let klen = read_file_all(mem, keys_file, kbuf, 32768) in
  klen < 0 ? 41 : (
    let scfg = mem + 1101120 in
    let _u = w28_casb_wr64(scfg, 0, mem) + w28_casb_wr64(scfg, 8, 0) + w28_casb_wr64(scfg, 16, klen) +
             w28_casb_wr64(scfg, 24, kbuf) + w28_casb_wr64(scfg, 32, peers) + w28_casb_wr64(scfg, 40, cdir) +
             w28_casb_wr64(scfg, 48, key_path) + w28_casb_wr64(scfg, 56, 0) + w28_casb_wr64(scfg, 64, 0) +
             w28_casb_wr64(scfg, 72, 0) + w28_casb_wr64(scfg, 80, port) in
    let st = iterate(sync_line_step, 256, 0 + (_u & 0), scfg) in
    (st == 24 || st == 25) ? st : (
      let o = mem + 1024 in
      let _w1 = sys_write(1, "GSD_CAS_SYNC=OK have=", 21) in
      let p1 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(scfg, 56)) in
      let _w2 = sys_write(1, o, p1) in
      let _w3 = sys_write(1, " pulled=", 8) in
      let p2 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(scfg, 64)) in
      let _w4 = sys_write(1, o, p2) in
      let _w5 = sys_write(1, " miss=", 6) in
      let p3 = w28_casb_append_dec(mem, o, 0, w28_casb_rd64(scfg, 72)) in
      let _w6 = sys_write(1, o, p3) in
      let _w7 = sys_write(1, "\n", 1) in
      (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0
    )
  );

// ---- Mode 5: Safe 0600 keys refresh (--refresh-keys <cas_dir> <keys_file>) ----
/// Returns nonzero when CLI argument a equals 'refresh-keys'.
effect(mmap) fn is_rk_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 114 && w28_casb_ub(a, 3) == 101 &&
   w28_casb_ub(a, 4) == 102 && w28_casb_ub(a, 5) == 114 && w28_casb_ub(a, 6) == 101 && w28_casb_ub(a, 7) == 115 &&
   w28_casb_ub(a, 8) == 104 && w28_casb_ub(a, 9) == 45 && w28_casb_ub(a, 10) == 107 && w28_casb_ub(a, 11) == 101 &&
   w28_casb_ub(a, 12) == 121 && w28_casb_ub(a, 13) == 115 && w28_casb_ub(a, 14) == 0) ? 1 : 0;

/// Fold step that compares two 32-hex keys byte-by-byte.
effect(mmap) fn rk_eq32_step(acc:int, i:int, ctx:int) -> int = acc == 0 ? 0 : (w28_casb_ub(w28_casb_rd64(ctx, 0), i) == w28_casb_ub(w28_casb_rd64(ctx, 8), i) ? 1 : 0);

/// Fold step that checks whether a key is already present in the refresh buffer.
effect(mmap) fn rk_has_key_step(found:int, i:int, ctx:int) -> int =
  found != 0 ? 1 : (
    let cnt = w28_casb_rd64(ctx, 16) in
    i >= cnt ? 0 : (
      let outb = w28_casb_rd64(ctx, 0) in
      let kp = w28_casb_rd64(ctx, 8) in
      let ec = w28_casb_rd64(ctx, 24) in
      let _u = w28_casb_wr64(ec, 0, outb + (i * 33)) + w28_casb_wr64(ec, 8, kp) in
      iterate(rk_eq32_step, 32, 1 + (_u & 0), ec)
    )
  );

/// Appends a unique 32-hex key kp into the refresh-keys output buffer.
effect(mmap) fn rk_add_key(mem:int, rcfg:int, kp:int) -> int =
  let outb = w28_casb_rd64(rcfg, 24) in
  let cnt = w28_casb_rd64(rcfg, 32) in
  cnt >= 256 ? 0 : (
    let ec = mem + 1101248 in
    let hc = mem + 1101280 in
    let _u = w28_casb_wr64(hc, 0, outb) + w28_casb_wr64(hc, 8, kp) + w28_casb_wr64(hc, 16, cnt) + w28_casb_wr64(hc, 24, ec) in
    let dup = iterate(rk_has_key_step, 256, 0 + (_u & 0), hc) in
    dup != 0 ? 0 : (
      let cctx = mem + 1101000 in
      let dst = outb + (cnt * 33) in
      let _cu = w28_casb_wr64(cctx, 0, dst) + w28_casb_wr64(cctx, 8, kp) in
      let _cp = iterate(sync_copy_step, 32, 0 + (_cu & 0), cctx) in
      let _nl = w28_casb_sb(dst, 32, 10) in
      let _ic = w28_casb_wr64(rcfg, 32, cnt + 1) in
      (_cp + _nl + _ic) & 0
    )
  );

/// Fold step that parses one key line from text during refresh-keys.
effect(mmap) fn rk_line_step(st:int, i:int, rcfg:int) -> int =
  st != 0 ? st : (
    let pos = w28_casb_rd64(rcfg, 8) in
    let len = w28_casb_rd64(rcfg, 16) in
    pos >= len ? 1 : (
      let mem = w28_casb_rd64(rcfg, 0) in
      let buf = w28_casb_rd64(rcfg, 48) in
      let fctx = mem + 1101056 in
      let _fu = w28_casb_wr64(fctx, 0, buf) + w28_casb_wr64(fctx, 8, pos) + w28_casb_wr64(fctx, 16, len) in
      let nl = iterate(sync_find_nl_step, 128, 0 - 1 + (_fu & 0), fctx) in
      let l_end = nl < 0 ? (pos + 128 < len ? pos + 128 : len) : nl in
      let l_len = l_end - pos in
      let _np = w28_casb_wr64(rcfg, 8, l_end + 1) in
      l_len == 0 ? (0 + (_np & 0)) : (
        l_len != 32 ? (let _ir = w28_casb_wr64(rcfg, 40, w28_casb_rd64(rcfg, 40) + 1) in _ir & 0) : (
          let kbuf = mem + 1100512 in
          let cctx = mem + 1101000 in
          let _ku = w28_casb_wr64(cctx, 0, kbuf) + w28_casb_wr64(cctx, 8, buf + pos) in
          let _kc = iterate(sync_copy_step, 32, 0 + (_ku & 0), cctx) + w28_casb_sb(kbuf, 32, 0) in
          w28_casb_is_hex32(kbuf + ((_kc + _np) & 0)) != 1 ?
            (let _ir = w28_casb_wr64(rcfg, 40, w28_casb_rd64(rcfg, 40) + 1) in _ir & 0) :
            rk_add_key(mem, rcfg, kbuf)
        )
      )
    )
  );

/// Fold step that processes one getdents64 entry while scanning CAS keys.
effect(mmap) fn rk_scan_buf_step(off:int, i:int, rcfg:int) -> int =
  let dlen = w28_casb_rd64(rcfg, 64) in
  off >= dlen ? off : (
    let dbuf = w28_casb_rd64(rcfg, 56) in
    let reclen = w28_casb_ub(dbuf + off, 16) | (w28_casb_ub(dbuf + off, 17) << 8) in
    reclen <= 0 ? dlen : (
      let np = dbuf + off + 19 in
      let is_dot = (w28_casb_ub(np, 0) == 46 && (w28_casb_ub(np, 1) == 0 || (w28_casb_ub(np, 1) == 46 && w28_casb_ub(np, 2) == 0))) ? 1 : 0 in
      let _u = is_dot == 1 ? 0 : (
        gc_is_cas_elf_name(np) == 1 ?
          rk_add_key(w28_casb_rd64(rcfg, 0), rcfg, np) :
          (w28_casb_wr64(rcfg, 40, w28_casb_rd64(rcfg, 40) + 1) & 0)
      ) in
      off + reclen + ((_u + i) & 0)
    )
  );

/// Fold step that reads directory batches from cdir during refresh-keys.
effect(mmap, fs_dir, getdents64) fn rk_loop_step(done:int, i:int, rcfg:int) -> int =
  done != 0 ? 1 : (
    let dfd = w28_casb_rd64(rcfg, 72) in
    let dbuf = w28_casb_rd64(rcfg, 56) in
    let n = sys_getdents64(dfd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let _u = w28_casb_wr64(rcfg, 64, n) in
      let _s = iterate(rk_scan_buf_step, 4096, 0 + (_u & 0), rcfg) in
      0 + ((_s + i) & 0)
    )
  );

/// Builds a temporary sibling path for atomic keys_file replacement.
effect(mmap) fn rk_build_tmp_path(mem:int, dst:int, src:int) -> int =
  let slen = bslice_cstr_len(src, 256) in
  let cctx = mem + 1101000 in
  let _u = w28_casb_wr64(cctx, 0, dst) + w28_casb_wr64(cctx, 8, src) in
  let _c = iterate(sync_copy_step, slen, 0 + (_u & 0), cctx) in
  let _s = w28_casb_sb(dst, slen, 46) + w28_casb_sb(dst, slen + 1, 116) + w28_casb_sb(dst, slen + 2, 109) +
           w28_casb_sb(dst, slen + 3, 112) + w28_casb_sb(dst, slen + 4, 0) in
  (_c + _s) & 0;

/// Atomically writes cnt unique keys from outb to keys_file via temp file and rename.
effect(mmap, openat, unlinkat, rename, fs_ro, fs_rw, read, write, close) fn rk_write_atomic(mem:int, keys_file:int, outb:int, cnt:int) -> int =
  let tmp_p = mem + 1100000 in
  let _tp = rk_build_tmp_path(mem, tmp_p, keys_file) in
  let _ul = sys_unlinkat(0 - 100, tmp_p + (_tp & 0), 0) in
  let wfd = sys_openat(0 - 100, tmp_p + (_ul & 0), 131649, 384) in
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

/// Rebuilds keys_file from the union of local CAS files and existing entries.
effect(mmap, openat, unlinkat, rename, fs_ro, fs_rw, fs_dir, getdents64, read, write, close) fn run_refresh_keys(mem:int, cdir:int, keys_file:int) -> int =
  let inb = mem + 1064960 in
  let outb = mem + 1081344 in
  let rcfg = mem + 1101120 in
  let raw_len = read_file_all(mem, keys_file, inb, 16384) in
  let in_len = raw_len < 0 ? 0 : raw_len in
  let _u0 = w28_casb_wr64(rcfg, 0, mem) + w28_casb_wr64(rcfg, 8, 0) + w28_casb_wr64(rcfg, 16, in_len) +
            w28_casb_wr64(rcfg, 24, outb) + w28_casb_wr64(rcfg, 32, 0) + w28_casb_wr64(rcfg, 40, 0) +
            w28_casb_wr64(rcfg, 48, inb) + w28_casb_wr64(rcfg, 56, mem + 163840) +
            w28_casb_wr64(rcfg, 64, 0) + w28_casb_wr64(rcfg, 72, 0) in
  let _lp1 = in_len > 0 ? rk_scan_text(rcfg + (_u0 & 0), inb, in_len) : (_u0 & 0) in
  let dfd = sys_openat(0 - 100, cdir, 131072, 0) in
  let _lp2 = dfd < 0 ? 0 : (
    let _ud = w28_casb_wr64(rcfg, 72, dfd) in
    let _l = iterate(rk_loop_step, 64, 0 + ((_lp1 + _ud) & 0), rcfg) in
    let _cl = sys_close(dfd) in
    (_l + _cl) & 0
  ) in
  let cnt = w28_casb_rd64(rcfg, 32) in
  let rej = w28_casb_rd64(rcfg, 40) in
  let wrc = rk_write_atomic(mem, keys_file, outb, cnt + (_lp2 & 0)) in
  wrc != 0 ? wrc : (
    let o = mem + 1024 in
    let _w1 = sys_write(1, "GSD_CAS_KEYS=OK count=", 22) in
    let p1 = w28_casb_append_dec(mem, o, 0, cnt) in
    let _w2 = sys_write(1, o, p1) in
    let _w3 = sys_write(1, " rejected=", 10) in
    let p2 = w28_casb_append_dec(mem, o, 0, rej) in
    let _w4 = sys_write(1, o, p2) in
    let _w5 = sys_write(1, "\n", 1) in
    (_w1 + _w2 + _w3 + _w4 + _w5) & 0
  );

// ---- Mode 6: PQC-Only authenticated gossip key discovery (--discover-keys <peer_list> <port> <keys_file> [key_file] [bad-sig|bad-trunc]) ----
/// Returns nonzero when CLI argument a equals 'discover-keys'.
effect(mmap) fn is_dk_arg(a:int) -> int =
  (w28_casb_ub(a, 0) == 45 && w28_casb_ub(a, 1) == 45 && w28_casb_ub(a, 2) == 100 && w28_casb_ub(a, 3) == 105 &&
   w28_casb_ub(a, 4) == 115 && w28_casb_ub(a, 5) == 99 && w28_casb_ub(a, 6) == 111 && w28_casb_ub(a, 7) == 118 &&
   w28_casb_ub(a, 8) == 101 && w28_casb_ub(a, 9) == 114 && w28_casb_ub(a, 10) == 45 && w28_casb_ub(a, 11) == 107 &&
   w28_casb_ub(a, 12) == 101 && w28_casb_ub(a, 13) == 121 && w28_casb_ub(a, 14) == 115 && w28_casb_ub(a, 15) == 0) ? 1 : 0;

/// Returns nonzero when p matches the L2 key-discovery protocol magic.
effect(mmap) fn eq_l2_magic(p:int) -> int =
  (w28_casb_ub(p, 0) == 71 && w28_casb_ub(p, 1) == 83 && w28_casb_ub(p, 2) == 67 && w28_casb_ub(p, 3) == 65 &&
   w28_casb_ub(p, 4) == 83 && w28_casb_ub(p, 5) == 76 && w28_casb_ub(p, 6) == 50 && w28_casb_ub(p, 7) == 0) ? 1 : 0;

/// Writes the default peer key-list file path literal into dst.
effect(mmap) fn dk_put_def_key_path(dst:int) -> int =
  // "/var/lib/gsd/auth.key\0"
  (w28_casb_wr64(dst, 0, 7091318039309809199) + w28_casb_wr64(dst, 8, 8391720336851429167) + w28_casb_sb(dst, 16, 104) + w28_casb_sb(dst, 17, 46) + w28_casb_sb(dst, 18, 107) + w28_casb_sb(dst, 19, 101) + w28_casb_sb(dst, 20, 121) + w28_casb_sb(dst, 21, 0)) & 0;

/// Scans a loaded text buffer to merge existing 32-hex keys into rcfg.
effect(mmap) fn rk_scan_text(rcfg:int, buf:int, sz:int) -> int =
  let _u = w28_casb_wr64(rcfg, 8, 0) + w28_casb_wr64(rcfg, 16, sz) + w28_casb_wr64(rcfg, 48, buf) in
  iterate(rk_line_step, 256, 0 + (_u & 0), rcfg);

/// Verifies the PQC authentication tag on a peer key-discovery response.
effect(mmap) fn dk_verify_tag(mem:int, k_eff:int, pbuf:int, rsz:int, hdr:int, tamper:int) -> int =
  let mb = mem + 32768 in
  let cp = mem + 5568 in
  let _m0 = w28_casb_copy_b(cp, mb, k_eff, 32) in
  let _m1 = w28_casb_wr64(mb, 32, 14157669296460615) +
            w28_casb_wr64(mb, 40, rsz) in
  let _m2 = rsz > 0 ? w28_casb_copy_b(cp, mb + 48, pbuf, rsz) : 0 in
  let _tp = (tamper == 1 && rsz > 0) ? w28_casb_sb(mb, 48, w28_casb_ub(mb, 48) ^ 1) :
            (tamper == 1 ? w28_casb_sb(mb, 40, w28_casb_ub(mb, 40) ^ 1) : 0) in
  let exp_tag = mem + 6080 in
  let _sh = shake256_32(mem, mb + ((_m0 + _m1 + _m2 + _tp) & 0), 48 + rsz, exp_tag) in
  ct_eq32(cp, hdr + 16, exp_tag + (_sh & 0));

/// Performs the key-discovery request/response exchange over connected socket fd.
effect(mmap, read, write, close) fn dk_exchange(mem:int, fd:int, dcfg:int) -> int =
  let req = mem + 1101360 in
  let ctx = mem + 5568 in
  let _r0 = w28_casb_wr64(req, 0, 0) + w28_casb_wr64(req, 8, 0) + w28_casb_wr64(req, 16, 0) + w28_casb_wr64(req, 24, 0) in
  let _rm = w28_casb_wr64(req, 0, 14157669296460615) in
  let _wq = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, req) + w28_casb_wr64(ctx, 16, 32) + w28_casb_sb(ctx, 24, 0) in
  let w = iterate(write_exact_step, 8, 0 + ((_r0 + _rm + _wq) & 0), ctx) in
  let hdr = mem + 1101504 in
  let _rh = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, hdr) + w28_casb_wr64(ctx, 16, 48) + w28_casb_sb(ctx, 24, 0) in
  let rh = w == 32 ? iterate(w28_casb_read_exact_step, 8, 0 + (_rh & 0), ctx) : 0 in
  let ok_hdr = (rh == 48 && eq_l2_magic(hdr) == 1) ? 1 : 0 in
  let rsz = ok_hdr == 1 ? w28_casb_rd64(hdr, 8) : 0 in
  let off = w28_casb_rd64(dcfg, 32) in
  let tamper = w28_casb_rd64(dcfg, 40) in
  let ok_sz = (ok_hdr == 1 && rsz >= 0 && rsz <= 8448 && off + rsz <= 16384) ? 1 : 0 in
  let pbuf = mem + 16384 in
  let req_rd = (tamper == 2 && rsz > 0) ? (rsz - 1) : rsz in
  let _rp = w28_casb_wr64(ctx, 0, fd) + w28_casb_wr64(ctx, 8, pbuf) + w28_casb_wr64(ctx, 16, req_rd) + w28_casb_sb(ctx, 24, 0) in
  let rp = (ok_sz == 1 && req_rd > 0) ? iterate(w28_casb_read_exact_step, 32, 0 + (_rp & 0), ctx) : 0 in
  let _cl = sys_close(fd) in
  (ok_sz != 1 || rp != rsz) ? (
    let _ba = w28_casb_wr64(dcfg, 48, w28_casb_rd64(dcfg, 48) + 1) in
    0 + ((_cl + _ba) & 0)
  ) : (
    let tok = dk_verify_tag(mem, mem + 6016, pbuf, rsz, hdr, tamper) in
    tok != 1 ? (
      let _ba = w28_casb_wr64(dcfg, 48, w28_casb_rd64(dcfg, 48) + 1) in
      0 + ((_cl + _ba) & 0)
    ) : (
      let _cp = rsz > 0 ? w28_casb_copy_b(ctx, mem + 1064960 + off, pbuf, rsz) : 0 in
      let _no = w28_casb_wr64(dcfg, 32, off + rsz) in
      1 + ((_cl + _cp + _no) & 0)
    )
  );

/// Fold step that connects to one peer and merges discovered CAS keys.
effect(mmap, net_tcp, socket, connect, read, write, close) fn dk_peer_step(acc:int, i:int, dcfg:int) -> int =
  let mem = w28_casb_rd64(dcfg, 0) in
  let peers = w28_casb_rd64(dcfg, 8) in
  let port = w28_casb_rd64(dcfg, 16) in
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

/// Discovers and merges 32-hex CAS keys from peers into keys_file.
effect(mmap, net_tcp, socket, connect, openat, unlinkat, rename, fs_ro, fs_rw, read, write, close) fn run_discover_keys(mem:int, peers:int, port:int, keys_file:int, key_file:int, tamper:int) -> int =
  let _rk = w28_casb_pk_init_rc(mem + 4096) in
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
    let _u0 = w28_casb_wr64(rcfg, 0, mem) + w28_casb_wr64(rcfg, 8, 0) + w28_casb_wr64(rcfg, 16, in_len) +
              w28_casb_wr64(rcfg, 24, outb) + w28_casb_wr64(rcfg, 32, 0) + w28_casb_wr64(rcfg, 40, 0) +
              w28_casb_wr64(rcfg, 48, inb) + w28_casb_wr64(rcfg, 56, mem + 163840) +
              w28_casb_wr64(rcfg, 64, 0) + w28_casb_wr64(rcfg, 72, 0) in
    let _du = w28_casb_wr64(dcfg, 0, mem) + w28_casb_wr64(dcfg, 8, peers) + w28_casb_wr64(dcfg, 16, port) +
              w28_casb_wr64(dcfg, 24, rcfg) + w28_casb_wr64(dcfg, 32, in_len) +
              w28_casb_wr64(dcfg, 40, tamper) + w28_casb_wr64(dcfg, 48, 0) in
    let pok = iterate(dk_peer_step, 8, 0 + ((_u0 + _du) & 0), dcfg) in
    let bad_auth = w28_casb_rd64(dcfg, 48) in
    let tot_len = w28_casb_rd64(dcfg, 32) in
    let _lp1 = rk_scan_text(rcfg + (pok & 0), inb, tot_len) in
    let cnt = w28_casb_rd64(rcfg, 32) + (_lp1 & 0) in
    let rej = w28_casb_rd64(rcfg, 40) in
    bad_auth > 0 ? 25 : (
      let wrc = rk_write_atomic(mem, keys_file, outb, cnt) in
      wrc != 0 ? (wrc + 10) : (
        let o = mem + 1024 in
        let _w1 = sys_write(1, "GSD_CAS_DISCOVER=OK proto=GSCASL2 peers=", 40) in
        let p0 = w28_casb_append_dec(mem, o, 0, pok) in
        let _w2 = sys_write(1, o, p0) in
        let _w3 = sys_write(1, " count=", 7) in
        let p1 = w28_casb_append_dec(mem, o, 0, cnt) in
        let _w4 = sys_write(1, o, p1) in
        let _w5 = sys_write(1, " rejected=", 10) in
        let p2 = w28_casb_append_dec(mem, o, 0, rej) in
        let _w6 = sys_write(1, o, p2) in
        let _w7 = sys_write(1, "\n", 1) in
        (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0
      )
    )
  );

/// Parses the optional '--tamper' flag argument for negative discovery tests.
effect(mmap) fn parse_tamper(a:int) -> int =
  (w28_casb_ub(a, 0) == 98 && w28_casb_ub(a, 1) == 97 && w28_casb_ub(a, 2) == 100 && w28_casb_ub(a, 3) == 45 && w28_casb_ub(a, 4) == 115 && w28_casb_ub(a, 5) == 105 && w28_casb_ub(a, 6) == 103 && w28_casb_ub(a, 7) == 0) ? 1 :
  (w28_casb_ub(a, 0) == 98 && w28_casb_ub(a, 1) == 97 && w28_casb_ub(a, 2) == 100 && w28_casb_ub(a, 3) == 45 && w28_casb_ub(a, 4) == 104 && w28_casb_ub(a, 5) == 97 && w28_casb_ub(a, 6) == 115 && w28_casb_ub(a, 7) == 104 && w28_casb_ub(a, 8) == 0) ? 2 :
  (w28_casb_ub(a, 0) == 98 && w28_casb_ub(a, 1) == 97 && w28_casb_ub(a, 2) == 100 && w28_casb_ub(a, 3) == 45 && w28_casb_ub(a, 4) == 116 && w28_casb_ub(a, 5) == 114 && w28_casb_ub(a, 6) == 117 && w28_casb_ub(a, 7) == 110 && w28_casb_ub(a, 8) == 99 && w28_casb_ub(a, 9) == 0) ? 2 : 0;

/// Installs SIG_IGN for SIGPIPE via rt_sigaction using buffer act.
effect(mmap, proc) fn w28_casb_ignore_sigpipe(act:int) -> int =
  let z0 = w28_casb_wr64(act, 0, 1) in let z1 = w28_casb_wr64(act, 8, 0) in
  let z2 = w28_casb_wr64(act, 16, 0) in let z3 = w28_casb_wr64(act, 24, 0) in
  sys_rt_sigaction(13, act + ((z0 + z1 + z2 + z3) & 0), 0, 8) & 0;

/// Allocates arena memory, ignores SIGPIPE, and dispatches gsd_cas_bridge subcommands.
effect(proc, mmap, net_unix, net_tcp, socket, connect, bind, listen, accept, openat, unlinkat, rename, fs_ro, fs_rw, fs_dir, getdents64, read, write, close, time, clock_gettime, exit_group) fn main(unused:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(1114112) in
  mem <= 0 ? sys_exit(1) :
  let _sp = w28_casb_ignore_sigpipe(mem + 5920) in
  argc >= 5 && is_dk_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_discover_keys(mem, cli_argv_ptr(2), w28_casb_parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), argc >= 6 ? cli_argv_ptr(5) : 0, argc >= 7 ? parse_tamper(cli_argv_ptr(6)) : 0)) :
  argc >= 4 && is_rk_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_refresh_keys(mem, cli_argv_ptr(2), cli_argv_ptr(3))) :
  argc >= 7 && is_sync_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_sync(mem, cli_argv_ptr(2), w28_casb_parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), cli_argv_ptr(5), cli_argv_ptr(6))) :
  argc >= 4 && is_gc_arg(cli_argv_ptr(1)) == 1 ? (
    let do_apply = argc >= 5 && is_apply_arg(cli_argv_ptr(4)) == 1 ? 1 : 0 in
    sys_exit(run_gc(mem, cli_argv_ptr(2), cli_argv_ptr(3), do_apply))
  ) :
  argc >= 5 && is_serve_arg(cli_argv_ptr(1)) == 1 ? sys_exit(run_serve(mem, w28_casb_parse_u64(cli_argv_ptr(2)), cli_argv_ptr(3), cli_argv_ptr(4))) :
  argc >= 7 && is_fetch_arg(cli_argv_ptr(1)) == 1 ? (
    let _tm = w28_casb_wr64(mem, 6056, argc >= 8 ? parse_tamper(cli_argv_ptr(7)) : 0) in
    sys_exit(run_fetch(mem + (_tm & 0), cli_argv_ptr(2), w28_casb_parse_u64(cli_argv_ptr(3)), cli_argv_ptr(4), cli_argv_ptr(5), cli_argv_ptr(6)))
  ) : sys_exit(run_unix_probe(mem));
