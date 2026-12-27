// Consolidated domain module: integration/pkg-cli-gs/pkg-work.gs

// Pure-GS zero-libc replacement for integration/pkg-cli-gs/gs_pkg_cli.c (B29)

/// Helper function for fx open nf.
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Helper function for fx open dir.
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
/// Helper function for fx getdents64.
effect(openat) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
/// Helper function for fx fstat.
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Helper function for fx read.
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Helper function for fx write.
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Helper function for fx close.
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
/// Helper function for fx execve.
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Helper function for fx exit.
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

/// SHA-256 helper: m32.
fn w30_pkg_work_4_s256_m32(x:int) -> int = x & 4294967295;
/// SHA-256 helper: rotr32.
fn w30_pkg_work_4_s256_rotr32(x:int, n:int) -> int = w30_pkg_work_4_s256_m32((w30_pkg_work_4_s256_m32(x) >> n) | (w30_pkg_work_4_s256_m32(x) << (32 - n)));
/// SHA-256 helper: hex nib.
fn w30_pkg_work_4_s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
/// SHA-256 helper: get u32.
fn w30_pkg_work_4_s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
/// SHA-256 helper: set u32.
fn w30_pkg_work_4_s256_set_u32(b:int, o:int, v:int) -> int =
  let u = w30_pkg_work_4_s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Helper function for rd u16 le.
fn w30_pkg_work_4_rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
/// Helper function for rd u32 le.
fn w30_pkg_work_4_rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
/// Helper function for rd u64 le.
fn w30_pkg_work_4_rd_u64_le(b:int, o:int) -> int = buf_u64(b, o);

effect(mmap)
/// Helper function for wr u64 le.
fn w30_pkg_work_4_wr_u64_le(b:int, o:int, v:int) -> int = let z = buf_set_u64(b, o, v) in z & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
/// Initialize SHA-256 round constant group 0.
fn w30_pkg_work_4_s256_init_k0(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 320, 1116352408) in let _1 = w30_pkg_work_4_s256_set_u32(c, 324, 1899447441) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 328, 3049323471) in let _3 = w30_pkg_work_4_s256_set_u32(c, 332, 3921009573) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 336, 961987163) in let _5 = w30_pkg_work_4_s256_set_u32(c, 340, 1508970993) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 344, 2453635748) in let _7 = w30_pkg_work_4_s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 1.
fn w30_pkg_work_4_s256_init_k1(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 352, 3624381080) in let _1 = w30_pkg_work_4_s256_set_u32(c, 356, 310598401) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 360, 607225278) in let _3 = w30_pkg_work_4_s256_set_u32(c, 364, 1426881987) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 368, 1925078388) in let _5 = w30_pkg_work_4_s256_set_u32(c, 372, 2162078206) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 376, 2614888103) in let _7 = w30_pkg_work_4_s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 2.
fn w30_pkg_work_4_s256_init_k2(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 384, 3835390401) in let _1 = w30_pkg_work_4_s256_set_u32(c, 388, 4022224774) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 392, 264347078) in let _3 = w30_pkg_work_4_s256_set_u32(c, 396, 604807628) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 400, 770255983) in let _5 = w30_pkg_work_4_s256_set_u32(c, 404, 1249150122) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 408, 1555081692) in let _7 = w30_pkg_work_4_s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 3.
fn w30_pkg_work_4_s256_init_k3(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 416, 2554220882) in let _1 = w30_pkg_work_4_s256_set_u32(c, 420, 2821834349) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 424, 2952996808) in let _3 = w30_pkg_work_4_s256_set_u32(c, 428, 3210313671) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 432, 3336571891) in let _5 = w30_pkg_work_4_s256_set_u32(c, 436, 3584528711) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 440, 113926993) in let _7 = w30_pkg_work_4_s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 4.
fn w30_pkg_work_4_s256_init_k4(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 448, 666307205) in let _1 = w30_pkg_work_4_s256_set_u32(c, 452, 773529912) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 456, 1294757372) in let _3 = w30_pkg_work_4_s256_set_u32(c, 460, 1396182291) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 464, 1695183700) in let _5 = w30_pkg_work_4_s256_set_u32(c, 468, 1986661051) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 472, 2177026350) in let _7 = w30_pkg_work_4_s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 5.
fn w30_pkg_work_4_s256_init_k5(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 480, 2730485921) in let _1 = w30_pkg_work_4_s256_set_u32(c, 484, 2820302411) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 488, 3259730800) in let _3 = w30_pkg_work_4_s256_set_u32(c, 492, 3345764771) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 496, 3516065817) in let _5 = w30_pkg_work_4_s256_set_u32(c, 500, 3600352804) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 504, 4094571909) in let _7 = w30_pkg_work_4_s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 6.
fn w30_pkg_work_4_s256_init_k6(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 512, 430227734) in let _1 = w30_pkg_work_4_s256_set_u32(c, 516, 506948616) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 520, 659060556) in let _3 = w30_pkg_work_4_s256_set_u32(c, 524, 883997877) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 528, 958139571) in let _5 = w30_pkg_work_4_s256_set_u32(c, 532, 1322822218) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 536, 1537002063) in let _7 = w30_pkg_work_4_s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initialize SHA-256 round constant group 7.
fn w30_pkg_work_4_s256_init_k7(c:int) -> int =
  let _0 = w30_pkg_work_4_s256_set_u32(c, 544, 1955562222) in let _1 = w30_pkg_work_4_s256_set_u32(c, 548, 2024104815) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 552, 2227730452) in let _3 = w30_pkg_work_4_s256_set_u32(c, 556, 2361852424) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 560, 2428436474) in let _5 = w30_pkg_work_4_s256_set_u32(c, 564, 2756734187) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 568, 3204031479) in let _7 = w30_pkg_work_4_s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// SHA-256 helper: init.
fn w30_pkg_work_4_s256_init(c:int) -> int =
  let _k0 = w30_pkg_work_4_s256_init_k0(c) in let _k1 = w30_pkg_work_4_s256_init_k1(c) in
  let _k2 = w30_pkg_work_4_s256_init_k2(c) in let _k3 = w30_pkg_work_4_s256_init_k3(c) in
  let _k4 = w30_pkg_work_4_s256_init_k4(c) in let _k5 = w30_pkg_work_4_s256_init_k5(c) in
  let _k6 = w30_pkg_work_4_s256_init_k6(c) in let _k7 = w30_pkg_work_4_s256_init_k7(c) in
  let _h0 = w30_pkg_work_4_s256_set_u32(c, 0, 1779033703) in let _h1 = w30_pkg_work_4_s256_set_u32(c, 4, 3144134277) in
  let _h2 = w30_pkg_work_4_s256_set_u32(c, 8, 1013904242) in let _h3 = w30_pkg_work_4_s256_set_u32(c, 12, 2773480762) in
  let _h4 = w30_pkg_work_4_s256_set_u32(c, 16, 1359893119) in let _h5 = w30_pkg_work_4_s256_set_u32(c, 20, 2600822924) in
  let _h6 = w30_pkg_work_4_s256_set_u32(c, 24, 528734635) in let _h7 = w30_pkg_work_4_s256_set_u32(c, 28, 1541459225) in
  let _tl = w30_pkg_work_4_wr_u64_le(c, 96, 0) in
  let _bl = w30_pkg_work_4_wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
/// SHA-256 helper: load w step.
fn w30_pkg_work_4_s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = w30_pkg_work_4_s256_get_u32(c, 32 + i * 4) in
  let _s = w30_pkg_work_4_s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
/// SHA-256 helper: exp w step.
fn w30_pkg_work_4_s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = w30_pkg_work_4_s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = w30_pkg_work_4_s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = w30_pkg_work_4_s256_rotr32(w15, 7) ^ w30_pkg_work_4_s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = w30_pkg_work_4_s256_rotr32(w2, 17) ^ w30_pkg_work_4_s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = w30_pkg_work_4_s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = w30_pkg_work_4_s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = w30_pkg_work_4_s256_set_u32(c, 640 + idx * 4, w30_pkg_work_4_s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
/// SHA-256 helper: round step.
fn w30_pkg_work_4_s256_round_step(acc:int, i:int, c:int) -> int =
  let a = w30_pkg_work_4_s256_get_u32(c, 128) in let b = w30_pkg_work_4_s256_get_u32(c, 132) in
  let cv = w30_pkg_work_4_s256_get_u32(c, 136) in let d = w30_pkg_work_4_s256_get_u32(c, 140) in
  let e = w30_pkg_work_4_s256_get_u32(c, 144) in let f = w30_pkg_work_4_s256_get_u32(c, 148) in
  let g = w30_pkg_work_4_s256_get_u32(c, 152) in let h = w30_pkg_work_4_s256_get_u32(c, 156) in
  let S1 = w30_pkg_work_4_s256_rotr32(e, 6) ^ w30_pkg_work_4_s256_rotr32(e, 11) ^ w30_pkg_work_4_s256_rotr32(e, 25) in
  let ch = (e & f) ^ (w30_pkg_work_4_s256_m32(0 - 1 - e) & g) in
  let t1 = w30_pkg_work_4_s256_m32(h + S1 + ch + w30_pkg_work_4_s256_get_u32(c, 320 + i * 4) + w30_pkg_work_4_s256_get_u32(c, 640 + i * 4)) in
  let S0 = w30_pkg_work_4_s256_rotr32(a, 2) ^ w30_pkg_work_4_s256_rotr32(a, 13) ^ w30_pkg_work_4_s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = w30_pkg_work_4_s256_m32(S0 + maj) in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 156, g) in let _1 = w30_pkg_work_4_s256_set_u32(c, 152, f) in
  let _2 = w30_pkg_work_4_s256_set_u32(c, 148, e) in let _3 = w30_pkg_work_4_s256_set_u32(c, 144, w30_pkg_work_4_s256_m32(d + t1)) in
  let _4 = w30_pkg_work_4_s256_set_u32(c, 140, cv) in let _5 = w30_pkg_work_4_s256_set_u32(c, 136, b) in
  let _6 = w30_pkg_work_4_s256_set_u32(c, 132, a) in let _7 = w30_pkg_work_4_s256_set_u32(c, 128, w30_pkg_work_4_s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
effect(mmap)
/// Load SHA-256 message schedule word batch 0.
fn s256_ldw0(c:int, src:int) -> int =
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 640, (((buf_byte(src, 0) << 24) | (buf_byte(src, 1) << 16) | (buf_byte(src, 2) << 8) | buf_byte(src, 3)) & 4294967295)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 644, (((buf_byte(src, 4) << 24) | (buf_byte(src, 5) << 16) | (buf_byte(src, 6) << 8) | buf_byte(src, 7)) & 4294967295)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 648, (((buf_byte(src, 8) << 24) | (buf_byte(src, 9) << 16) | (buf_byte(src, 10) << 8) | buf_byte(src, 11)) & 4294967295)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 652, (((buf_byte(src, 12) << 24) | (buf_byte(src, 13) << 16) | (buf_byte(src, 14) << 8) | buf_byte(src, 15)) & 4294967295)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 656, (((buf_byte(src, 16) << 24) | (buf_byte(src, 17) << 16) | (buf_byte(src, 18) << 8) | buf_byte(src, 19)) & 4294967295)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 660, (((buf_byte(src, 20) << 24) | (buf_byte(src, 21) << 16) | (buf_byte(src, 22) << 8) | buf_byte(src, 23)) & 4294967295)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 664, (((buf_byte(src, 24) << 24) | (buf_byte(src, 25) << 16) | (buf_byte(src, 26) << 8) | buf_byte(src, 27)) & 4294967295)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 668, (((buf_byte(src, 28) << 24) | (buf_byte(src, 29) << 16) | (buf_byte(src, 30) << 8) | buf_byte(src, 31)) & 4294967295)) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Load SHA-256 message schedule word batch 1.
fn s256_ldw1(c:int, src:int) -> int =
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 672, (((buf_byte(src, 32) << 24) | (buf_byte(src, 33) << 16) | (buf_byte(src, 34) << 8) | buf_byte(src, 35)) & 4294967295)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 676, (((buf_byte(src, 36) << 24) | (buf_byte(src, 37) << 16) | (buf_byte(src, 38) << 8) | buf_byte(src, 39)) & 4294967295)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 680, (((buf_byte(src, 40) << 24) | (buf_byte(src, 41) << 16) | (buf_byte(src, 42) << 8) | buf_byte(src, 43)) & 4294967295)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 684, (((buf_byte(src, 44) << 24) | (buf_byte(src, 45) << 16) | (buf_byte(src, 46) << 8) | buf_byte(src, 47)) & 4294967295)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 688, (((buf_byte(src, 48) << 24) | (buf_byte(src, 49) << 16) | (buf_byte(src, 50) << 8) | buf_byte(src, 51)) & 4294967295)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 692, (((buf_byte(src, 52) << 24) | (buf_byte(src, 53) << 16) | (buf_byte(src, 54) << 8) | buf_byte(src, 55)) & 4294967295)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 696, (((buf_byte(src, 56) << 24) | (buf_byte(src, 57) << 16) | (buf_byte(src, 58) << 8) | buf_byte(src, 59)) & 4294967295)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 700, (((buf_byte(src, 60) << 24) | (buf_byte(src, 61) << 16) | (buf_byte(src, 62) << 8) | buf_byte(src, 63)) & 4294967295)) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 0.
fn s256_exp0(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 644) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 696) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 704, (w30_pkg_work_4_s256_get_u32(c, 640) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 676) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 648) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 700) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 708, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 644) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 680) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 652) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 704) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 712, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 648) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 684) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 656) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 708) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 716, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 652) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 688) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 660) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 712) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 720, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 656) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 692) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 664) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 716) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 724, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 660) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 696) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 668) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 720) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 728, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 664) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 700) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 672) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 724) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 732, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 668) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 704) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 1.
fn s256_exp1(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 676) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 728) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 736, (w30_pkg_work_4_s256_get_u32(c, 672) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 708) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 680) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 732) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 740, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 676) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 712) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 684) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 736) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 744, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 680) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 716) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 688) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 740) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 748, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 684) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 720) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 692) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 744) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 752, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 688) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 724) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 696) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 748) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 756, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 692) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 728) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 700) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 752) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 760, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 696) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 732) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 704) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 756) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 764, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 700) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 736) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 2.
fn s256_exp2(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 708) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 760) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 768, (w30_pkg_work_4_s256_get_u32(c, 704) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 740) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 712) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 764) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 772, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 708) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 744) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 716) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 768) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 776, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 712) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 748) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 720) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 772) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 780, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 716) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 752) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 724) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 776) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 784, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 720) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 756) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 728) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 780) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 788, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 724) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 760) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 732) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 784) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 792, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 728) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 764) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 736) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 788) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 796, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 732) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 768) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 3.
fn s256_exp3(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 740) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 792) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 800, (w30_pkg_work_4_s256_get_u32(c, 736) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 772) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 744) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 796) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 804, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 740) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 776) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 748) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 800) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 808, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 744) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 780) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 752) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 804) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 812, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 748) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 784) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 756) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 808) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 816, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 752) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 788) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 760) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 812) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 820, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 756) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 792) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 764) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 816) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 824, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 760) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 796) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 768) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 820) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 828, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 764) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 800) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 4.
fn s256_exp4(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 772) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 824) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 832, (w30_pkg_work_4_s256_get_u32(c, 768) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 804) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 776) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 828) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 836, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 772) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 808) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 780) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 832) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 840, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 776) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 812) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 784) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 836) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 844, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 780) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 816) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 788) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 840) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 848, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 784) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 820) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 792) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 844) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 852, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 788) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 824) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 796) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 848) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 856, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 792) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 828) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 800) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 852) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 860, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 796) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 832) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Expand SHA-256 message schedule word batch 5.
fn s256_exp5(c:int) -> int =
  let x15_0 = w30_pkg_work_4_s256_get_u32(c, 804) in
  let x2_0 = w30_pkg_work_4_s256_get_u32(c, 856) in
  let s0_0 = ((((x15_0 >> 7) | (x15_0 << 25)) & 4294967295) ^ (((x15_0 >> 18) | (x15_0 << 14)) & 4294967295) ^ (x15_0 >> 3)) in
  let s1_0 = ((((x2_0 >> 17) | (x2_0 << 15)) & 4294967295) ^ (((x2_0 >> 19) | (x2_0 << 13)) & 4294967295) ^ (x2_0 >> 10)) in
  let _w0 = w30_pkg_work_4_s256_set_u32(c, 864, (w30_pkg_work_4_s256_get_u32(c, 800) + s0_0 + w30_pkg_work_4_s256_get_u32(c, 836) + s1_0) & 4294967295) in
  let x15_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 808) in
  let x2_1 = w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 860) in
  let s0_1 = ((((x15_1 >> 7) | (x15_1 << 25)) & 4294967295) ^ (((x15_1 >> 18) | (x15_1 << 14)) & 4294967295) ^ (x15_1 >> 3)) in
  let s1_1 = ((((x2_1 >> 17) | (x2_1 << 15)) & 4294967295) ^ (((x2_1 >> 19) | (x2_1 << 13)) & 4294967295) ^ (x2_1 >> 10)) in
  let _w1 = w30_pkg_work_4_s256_set_u32((c + (_w0 & 0)), 868, (w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 804) + s0_1 + w30_pkg_work_4_s256_get_u32((c + (_w0 & 0)), 840) + s1_1) & 4294967295) in
  let x15_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 812) in
  let x2_2 = w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 864) in
  let s0_2 = ((((x15_2 >> 7) | (x15_2 << 25)) & 4294967295) ^ (((x15_2 >> 18) | (x15_2 << 14)) & 4294967295) ^ (x15_2 >> 3)) in
  let s1_2 = ((((x2_2 >> 17) | (x2_2 << 15)) & 4294967295) ^ (((x2_2 >> 19) | (x2_2 << 13)) & 4294967295) ^ (x2_2 >> 10)) in
  let _w2 = w30_pkg_work_4_s256_set_u32((c + (_w1 & 0)), 872, (w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 808) + s0_2 + w30_pkg_work_4_s256_get_u32((c + (_w1 & 0)), 844) + s1_2) & 4294967295) in
  let x15_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 816) in
  let x2_3 = w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 868) in
  let s0_3 = ((((x15_3 >> 7) | (x15_3 << 25)) & 4294967295) ^ (((x15_3 >> 18) | (x15_3 << 14)) & 4294967295) ^ (x15_3 >> 3)) in
  let s1_3 = ((((x2_3 >> 17) | (x2_3 << 15)) & 4294967295) ^ (((x2_3 >> 19) | (x2_3 << 13)) & 4294967295) ^ (x2_3 >> 10)) in
  let _w3 = w30_pkg_work_4_s256_set_u32((c + (_w2 & 0)), 876, (w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 812) + s0_3 + w30_pkg_work_4_s256_get_u32((c + (_w2 & 0)), 848) + s1_3) & 4294967295) in
  let x15_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 820) in
  let x2_4 = w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 872) in
  let s0_4 = ((((x15_4 >> 7) | (x15_4 << 25)) & 4294967295) ^ (((x15_4 >> 18) | (x15_4 << 14)) & 4294967295) ^ (x15_4 >> 3)) in
  let s1_4 = ((((x2_4 >> 17) | (x2_4 << 15)) & 4294967295) ^ (((x2_4 >> 19) | (x2_4 << 13)) & 4294967295) ^ (x2_4 >> 10)) in
  let _w4 = w30_pkg_work_4_s256_set_u32((c + (_w3 & 0)), 880, (w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 816) + s0_4 + w30_pkg_work_4_s256_get_u32((c + (_w3 & 0)), 852) + s1_4) & 4294967295) in
  let x15_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 824) in
  let x2_5 = w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 876) in
  let s0_5 = ((((x15_5 >> 7) | (x15_5 << 25)) & 4294967295) ^ (((x15_5 >> 18) | (x15_5 << 14)) & 4294967295) ^ (x15_5 >> 3)) in
  let s1_5 = ((((x2_5 >> 17) | (x2_5 << 15)) & 4294967295) ^ (((x2_5 >> 19) | (x2_5 << 13)) & 4294967295) ^ (x2_5 >> 10)) in
  let _w5 = w30_pkg_work_4_s256_set_u32((c + (_w4 & 0)), 884, (w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 820) + s0_5 + w30_pkg_work_4_s256_get_u32((c + (_w4 & 0)), 856) + s1_5) & 4294967295) in
  let x15_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 828) in
  let x2_6 = w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 880) in
  let s0_6 = ((((x15_6 >> 7) | (x15_6 << 25)) & 4294967295) ^ (((x15_6 >> 18) | (x15_6 << 14)) & 4294967295) ^ (x15_6 >> 3)) in
  let s1_6 = ((((x2_6 >> 17) | (x2_6 << 15)) & 4294967295) ^ (((x2_6 >> 19) | (x2_6 << 13)) & 4294967295) ^ (x2_6 >> 10)) in
  let _w6 = w30_pkg_work_4_s256_set_u32((c + (_w5 & 0)), 888, (w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 824) + s0_6 + w30_pkg_work_4_s256_get_u32((c + (_w5 & 0)), 860) + s1_6) & 4294967295) in
  let x15_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 832) in
  let x2_7 = w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 884) in
  let s0_7 = ((((x15_7 >> 7) | (x15_7 << 25)) & 4294967295) ^ (((x15_7 >> 18) | (x15_7 << 14)) & 4294967295) ^ (x15_7 >> 3)) in
  let s1_7 = ((((x2_7 >> 17) | (x2_7 << 15)) & 4294967295) ^ (((x2_7 >> 19) | (x2_7 << 13)) & 4294967295) ^ (x2_7 >> 10)) in
  let _w7 = w30_pkg_work_4_s256_set_u32((c + (_w6 & 0)), 892, (w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 828) + s0_7 + w30_pkg_work_4_s256_get_u32((c + (_w6 & 0)), 864) + s1_7) & 4294967295) in
  ((c + (_w7 & 0))) & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 0.
fn s256_rnd0(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 1116352408 + w30_pkg_work_4_s256_get_u32(c, 640)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 1899447441 + w30_pkg_work_4_s256_get_u32(c, 644)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 3049323471 + w30_pkg_work_4_s256_get_u32(c, 648)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 3921009573 + w30_pkg_work_4_s256_get_u32(c, 652)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 961987163 + w30_pkg_work_4_s256_get_u32(c, 656)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1508970993 + w30_pkg_work_4_s256_get_u32(c, 660)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 2453635748 + w30_pkg_work_4_s256_get_u32(c, 664)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 2870763221 + w30_pkg_work_4_s256_get_u32(c, 668)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 1.
fn s256_rnd1(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 3624381080 + w30_pkg_work_4_s256_get_u32(c, 672)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 310598401 + w30_pkg_work_4_s256_get_u32(c, 676)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 607225278 + w30_pkg_work_4_s256_get_u32(c, 680)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 1426881987 + w30_pkg_work_4_s256_get_u32(c, 684)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 1925078388 + w30_pkg_work_4_s256_get_u32(c, 688)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 2162078206 + w30_pkg_work_4_s256_get_u32(c, 692)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 2614888103 + w30_pkg_work_4_s256_get_u32(c, 696)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 3248222580 + w30_pkg_work_4_s256_get_u32(c, 700)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 2.
fn s256_rnd2(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 3835390401 + w30_pkg_work_4_s256_get_u32(c, 704)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 4022224774 + w30_pkg_work_4_s256_get_u32(c, 708)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 264347078 + w30_pkg_work_4_s256_get_u32(c, 712)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 604807628 + w30_pkg_work_4_s256_get_u32(c, 716)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 770255983 + w30_pkg_work_4_s256_get_u32(c, 720)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1249150122 + w30_pkg_work_4_s256_get_u32(c, 724)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 1555081692 + w30_pkg_work_4_s256_get_u32(c, 728)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 1996064986 + w30_pkg_work_4_s256_get_u32(c, 732)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 3.
fn s256_rnd3(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 2554220882 + w30_pkg_work_4_s256_get_u32(c, 736)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 2821834349 + w30_pkg_work_4_s256_get_u32(c, 740)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 2952996808 + w30_pkg_work_4_s256_get_u32(c, 744)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 3210313671 + w30_pkg_work_4_s256_get_u32(c, 748)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 3336571891 + w30_pkg_work_4_s256_get_u32(c, 752)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 3584528711 + w30_pkg_work_4_s256_get_u32(c, 756)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 113926993 + w30_pkg_work_4_s256_get_u32(c, 760)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 338241895 + w30_pkg_work_4_s256_get_u32(c, 764)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 4.
fn s256_rnd4(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 666307205 + w30_pkg_work_4_s256_get_u32(c, 768)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 773529912 + w30_pkg_work_4_s256_get_u32(c, 772)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in

  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 1294757372 + w30_pkg_work_4_s256_get_u32(c, 776)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 1396182291 + w30_pkg_work_4_s256_get_u32(c, 780)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 1695183700 + w30_pkg_work_4_s256_get_u32(c, 784)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1986661051 + w30_pkg_work_4_s256_get_u32(c, 788)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 2177026350 + w30_pkg_work_4_s256_get_u32(c, 792)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 2456956037 + w30_pkg_work_4_s256_get_u32(c, 796)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 5.
fn s256_rnd5(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 2730485921 + w30_pkg_work_4_s256_get_u32(c, 800)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 2820302411 + w30_pkg_work_4_s256_get_u32(c, 804)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 3259730800 + w30_pkg_work_4_s256_get_u32(c, 808)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 3345764771 + w30_pkg_work_4_s256_get_u32(c, 812)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 3516065817 + w30_pkg_work_4_s256_get_u32(c, 816)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 3600352804 + w30_pkg_work_4_s256_get_u32(c, 820)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 4094571909 + w30_pkg_work_4_s256_get_u32(c, 824)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 275423344 + w30_pkg_work_4_s256_get_u32(c, 828)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 6.
fn s256_rnd6(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 430227734 + w30_pkg_work_4_s256_get_u32(c, 832)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 506948616 + w30_pkg_work_4_s256_get_u32(c, 836)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 659060556 + w30_pkg_work_4_s256_get_u32(c, 840)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 883997877 + w30_pkg_work_4_s256_get_u32(c, 844)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 958139571 + w30_pkg_work_4_s256_get_u32(c, 848)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1322822218 + w30_pkg_work_4_s256_get_u32(c, 852)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 1537002063 + w30_pkg_work_4_s256_get_u32(c, 856)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 1747873779 + w30_pkg_work_4_s256_get_u32(c, 860)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// Execute SHA-256 compression round batch 7.
fn s256_rnd7(c:int) -> int =
  let h0 = w30_pkg_work_4_s256_get_u32(c, 128) in let h1 = w30_pkg_work_4_s256_get_u32(c, 132) in
  let h2 = w30_pkg_work_4_s256_get_u32(c, 136) in let h3 = w30_pkg_work_4_s256_get_u32(c, 140) in
  let h4 = w30_pkg_work_4_s256_get_u32(c, 144) in let h5 = w30_pkg_work_4_s256_get_u32(c, 148) in
  let h6 = w30_pkg_work_4_s256_get_u32(c, 152) in let h7 = w30_pkg_work_4_s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 1955562222 + w30_pkg_work_4_s256_get_u32(c, 864)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 2024104815 + w30_pkg_work_4_s256_get_u32(c, 868)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 2227730452 + w30_pkg_work_4_s256_get_u32(c, 872)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 2361852424 + w30_pkg_work_4_s256_get_u32(c, 876)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 2428436474 + w30_pkg_work_4_s256_get_u32(c, 880)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 2756734187 + w30_pkg_work_4_s256_get_u32(c, 884)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 3204031479 + w30_pkg_work_4_s256_get_u32(c, 888)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 3329325298 + w30_pkg_work_4_s256_get_u32(c, 892)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = w30_pkg_work_4_s256_set_u32(c, 128, a7) in let _1 = w30_pkg_work_4_s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = w30_pkg_work_4_s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = w30_pkg_work_4_s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = w30_pkg_work_4_s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = w30_pkg_work_4_s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = w30_pkg_work_4_s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = w30_pkg_work_4_s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
/// SHA-256 helper: compress ptr.
fn w30_pkg_work_4_s256_compress_ptr(c:int, src:int) -> int =
  let _l0 = s256_ldw0(c, src) in let _l1 = s256_ldw1(c + (_l0 & 0), src) in
  let _e0 = s256_exp0(c + (_l1 & 0)) in let _e1 = s256_exp1(c + (_e0 & 0)) in
  let _e2 = s256_exp2(c + (_e1 & 0)) in let _e3 = s256_exp3(c + (_e2 & 0)) in
  let _e4 = s256_exp4(c + (_e3 & 0)) in let _e5 = s256_exp5(c + (_e4 & 0)) in
  let c1 = c + (_e5 & 0) in
  let _0 = w30_pkg_work_4_s256_set_u32(c1, 128, w30_pkg_work_4_s256_get_u32(c1, 0)) in
  let _1 = w30_pkg_work_4_s256_set_u32(c1 + (_0 & 0), 132, w30_pkg_work_4_s256_get_u32(c1, 4)) in
  let _2 = w30_pkg_work_4_s256_set_u32(c1 + (_1 & 0), 136, w30_pkg_work_4_s256_get_u32(c1, 8)) in
  let _3 = w30_pkg_work_4_s256_set_u32(c1 + (_2 & 0), 140, w30_pkg_work_4_s256_get_u32(c1, 12)) in
  let _4 = w30_pkg_work_4_s256_set_u32(c1 + (_3 & 0), 144, w30_pkg_work_4_s256_get_u32(c1, 16)) in
  let _5 = w30_pkg_work_4_s256_set_u32(c1 + (_4 & 0), 148, w30_pkg_work_4_s256_get_u32(c1, 20)) in
  let _6 = w30_pkg_work_4_s256_set_u32(c1 + (_5 & 0), 152, w30_pkg_work_4_s256_get_u32(c1, 24)) in
  let _7 = w30_pkg_work_4_s256_set_u32(c1 + (_6 & 0), 156, w30_pkg_work_4_s256_get_u32(c1, 28)) in
  let c2 = c1 + (_7 & 0) in
  let _r0 = s256_rnd0(c2) in let _r1 = s256_rnd1(c2 + (_r0 & 0)) in
  let _r2 = s256_rnd2(c2 + (_r1 & 0)) in let _r3 = s256_rnd3(c2 + (_r2 & 0)) in
  let _r4 = s256_rnd4(c2 + (_r3 & 0)) in let _r5 = s256_rnd5(c2 + (_r4 & 0)) in
  let _r6 = s256_rnd6(c2 + (_r5 & 0)) in let _r7 = s256_rnd7(c2 + (_r6 & 0)) in
  let c3 = c2 + (_r7 & 0) in
  let _a0 = w30_pkg_work_4_s256_set_u32(c3, 0, (w30_pkg_work_4_s256_get_u32(c3, 0) + w30_pkg_work_4_s256_get_u32(c3, 128)) & 4294967295) in
  let _a1 = w30_pkg_work_4_s256_set_u32(c3 + (_a0 & 0), 4, (w30_pkg_work_4_s256_get_u32(c3, 4) + w30_pkg_work_4_s256_get_u32(c3, 132)) & 4294967295) in
  let _a2 = w30_pkg_work_4_s256_set_u32(c3 + (_a1 & 0), 8, (w30_pkg_work_4_s256_get_u32(c3, 8) + w30_pkg_work_4_s256_get_u32(c3, 136)) & 4294967295) in
  let _a3 = w30_pkg_work_4_s256_set_u32(c3 + (_a2 & 0), 12, (w30_pkg_work_4_s256_get_u32(c3, 12) + w30_pkg_work_4_s256_get_u32(c3, 140)) & 4294967295) in
  let _a4 = w30_pkg_work_4_s256_set_u32(c3 + (_a3 & 0), 16, (w30_pkg_work_4_s256_get_u32(c3, 16) + w30_pkg_work_4_s256_get_u32(c3, 144)) & 4294967295) in
  let _a5 = w30_pkg_work_4_s256_set_u32(c3 + (_a4 & 0), 20, (w30_pkg_work_4_s256_get_u32(c3, 20) + w30_pkg_work_4_s256_get_u32(c3, 148)) & 4294967295) in
  let _a6 = w30_pkg_work_4_s256_set_u32(c3 + (_a5 & 0), 24, (w30_pkg_work_4_s256_get_u32(c3, 24) + w30_pkg_work_4_s256_get_u32(c3, 152)) & 4294967295) in
  let _a7 = w30_pkg_work_4_s256_set_u32(c3 + (_a6 & 0), 28, (w30_pkg_work_4_s256_get_u32(c3, 28) + w30_pkg_work_4_s256_get_u32(c3, 156)) & 4294967295) in
  _a7 & 0;

effect(mmap)
/// SHA-256 helper: compress.
fn w30_pkg_work_4_s256_compress(c:int) -> int = w30_pkg_work_4_s256_compress_ptr(c, c + 32);

effect(mmap)
/// SHA-256 helper: feed step.
fn w30_pkg_work_4_s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = w30_pkg_work_4_rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = w30_pkg_work_4_s256_compress(c + (_b & 0)) in
     let _wb = w30_pkg_work_4_wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = w30_pkg_work_4_wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
/// SHA-256 helper: update.
fn w30_pkg_work_4_s256_update(c:int, src:int, n:int) -> int =
  let tl = w30_pkg_work_4_rd_u64_le(c, 96) + n * 8 in
  let _wt = w30_pkg_work_4_wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(w30_pkg_work_4_s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
/// SHA-256 helper: zero pad step.
fn w30_pkg_work_4_s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = w30_pkg_work_4_rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
/// SHA-256 helper: hex step.
fn w30_pkg_work_4_s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, w30_pkg_work_4_s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, w30_pkg_work_4_s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
/// SHA-256 helper: final hex.
fn w30_pkg_work_4_s256_final_hex(c:int) -> int =
  let bits = w30_pkg_work_4_rd_u64_le(c, 96) in
  let bl0 = w30_pkg_work_4_rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = w30_pkg_work_4_wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(w30_pkg_work_4_s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = w30_pkg_work_4_s256_compress(c1 + (_z & 0)) in
     let _w0 = w30_pkg_work_4_wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = w30_pkg_work_4_rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(w30_pkg_work_4_s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = w30_pkg_work_4_s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = w30_pkg_work_4_s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = w30_pkg_work_4_s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(w30_pkg_work_4_s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;


effect(mmap)
/// Read a little-endian 64-bit integer from memory at offset.
fn rd64(b:int, off:int) -> int = buf_u64(b, off);

effect(mmap)
/// Read a little-endian 32-bit integer from memory at offset.
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
/// Read a little-endian 16-bit integer from memory at offset.
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
/// Write a little-endian 64-bit integer into memory at offset.
fn wr64(b:int, off:int, v:int) -> int = let z = buf_set_u64(b, off, v) in (z & 0) + b;

/// Helper function for is ws.
fn w30_pkg_work_4_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(write)
/// Helper function for put s.
fn w30_pkg_work_4_put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(write)
/// Helper function for put e.
fn w30_pkg_work_4_put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

// zero_mem
effect(mmap)
/// Execute one loop step for zero.
fn w30_pkg_work_4_step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, buf_u64(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
/// Helper function for zero mem.
fn w30_pkg_work_4_zero_mem(b:int, dst:int, n:int) -> int =
  let z = wr64(b, 157216, dst) in
  iterate(w30_pkg_work_4_step_zero, n, z);

// copy_mem
effect(mmap)
/// Execute one loop step for copy.
fn w30_pkg_work_4_step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, buf_u64(b, 157224) + i) in
  let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
/// Helper function for copy mem.
fn w30_pkg_work_4_copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let z1 = wr64(b, 157216, dst) in
  let z2 = wr64(z1, 157224, src) in
  iterate(w30_pkg_work_4_step_copy, n, z2);

// copy_cstr (cap <= 1024)
effect(mmap)
/// Execute one loop step for copy cstr.
fn w30_pkg_work_4_step_copy_cstr(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
/// Helper function for copy cstr.
fn w30_pkg_work_4_copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let z0 = wr64(b, 157216, dst) in
  let z1 = wr64(z0, 157224, src) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(w30_pkg_work_4_step_copy_cstr, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// load_argv (cap <= 1024)
effect(mmap)
/// Execute one loop step for load argv.
fn w30_pkg_work_4_step_load_argv(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(buf_u64(b, 157240), i) in
    let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
/// Helper function for load argv.
fn w30_pkg_work_4_load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = wr64(b, 157240, idx) in
  let z1 = wr64(z0, 157216, dst) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(w30_pkg_work_4_step_load_argv, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// st_len (bounded 1024)
effect(mmap)
/// Execute one loop step for st len.
fn w30_pkg_work_4_step_st_len(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    buf_byte(b, buf_u64(b, 157224) + i) == 0 ? wr64(b, 157264, 1) : wr64(b, 157256, i + 1)
  );

effect(mmap)
/// Helper function for st len.
fn w30_pkg_work_4_st_len(b:int, off:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157264, 0) in
  let z2 = wr64(z1, 157256, 0) in
  let z3 = iterate(w30_pkg_work_4_step_st_len, 1024, z2) in
  buf_u64(z3, 157256);

effect(mmap, write)
/// Helper function for put cstr.
fn w30_pkg_work_4_put_cstr(b:int, off:int) -> int =
  w30_pkg_work_4_put_s(b, off, w30_pkg_work_4_st_len(b, off));

// st_eq
effect(mmap)
/// Execute one loop step for st eq.
fn w30_pkg_work_4_step_st_eq(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, buf_u64(b, 157272) + i) in
    let bc = buf_byte(b, buf_u64(b, 157280) + i) in
    ba != bc ? wr64(wr64(b, 157256, 0), 157264, 1) : (
      ba == 0 ? wr64(b, 157264, 1) : b
    )
  );

effect(mmap)
/// Helper function for st eq.
fn w30_pkg_work_4_st_eq(b:int, a:int, c:int) -> int =
  let z0 = wr64(b, 157272, a) in
  let z1 = wr64(z0, 157280, c) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(w30_pkg_work_4_step_st_eq, 1024, z3) in
  buf_u64(z4, 157256);

// st_starts
effect(mmap)
/// Execute one loop step for st starts.
fn w30_pkg_work_4_step_st_starts(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, buf_u64(b, 157280) + i) in
    bp == 0 ? wr64(b, 157264, 1) : (
      buf_byte(b, buf_u64(b, 157272) + i) != bp ? wr64(wr64(b, 157256, 0), 157264, 1) : b
    )
  );

effect(mmap)
/// Helper function for st starts.
fn w30_pkg_work_4_st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = wr64(b, 157272, s) in
  let z1 = wr64(z0, 157280, pfx) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(w30_pkg_work_4_step_st_starts, 1024, z3) in
  buf_u64(z4, 157256);

// find_sub
effect(mmap)
/// Execute one loop step for fsub in.
fn w30_pkg_work_4_step_fsub_in(b:int, j:int) -> int =
  buf_u64(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, buf_u64(b, 157700) + buf_u64(b, 157748) + j) in
    let nc = buf_byte(b, buf_u64(b, 157716) + j) in
    bc != nc ? wr64(b, 157740, 0) : b
  );

effect(mmap)
/// Execute one loop step for fsub out.
fn w30_pkg_work_4_step_fsub_out(b:int, i:int) -> int =
  buf_u64(b, 157732) != 0 ? b : (
    let z0 = wr64(b, 157748, i) in
    let z1 = wr64(z0, 157740, 1) in
    let z2 = iterate(w30_pkg_work_4_step_fsub_in, buf_u64(b, 157724), z1) in
    buf_u64(z2, 157740) == 1 ? wr64(z2, 157732, 1) : z2
  );

effect(mmap)
/// Helper function for find sub.
fn w30_pkg_work_4_find_sub(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let z0 = wr64(b, 157700, hay) in
      let z1 = wr64(z0, 157708, hlen) in
      let z2 = wr64(z1, 157716, need) in
      let z3 = wr64(z2, 157724, nlen) in
      let z4 = wr64(z3, 157732, 0) in
      let z5 = iterate(w30_pkg_work_4_step_fsub_out, hlen - nlen + 1, z4) in
      buf_u64(z5, 157732)
    )
  );

// put_u64
effect(mmap)
/// Execute one loop step for digits.
fn w30_pkg_work_4_step_digits(b:int, k:int) -> int =
  let x = buf_u64(b, 157760) in
  x <= 0 ? b : (
    let ln = buf_u64(b, 157768) in
    let z = buf_set_byte(b, 156880 + ln, 48 + (x % 10)) in
    let z1 = wr64(b, 157760, x / 10) in
    let z2 = wr64(z1, 157768, ln + 1) in
    (z + z2) != 999999999 ? b : b
  );

effect(mmap)
/// Execute one loop step for rev digits.
fn w30_pkg_work_4_step_rev_digits(b:int, j:int) -> int =
  let ln = buf_u64(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
/// Helper function for put u64.
fn w30_pkg_work_4_put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 156880, 48) in
    z != 999999999 ? w30_pkg_work_4_put_s(b, 156880, 1) : 1
  ) : (
    let z0 = wr64(b, 157760, v) in
    let z1 = wr64(z0, 157768, 0) in
    let z2 = iterate(w30_pkg_work_4_step_digits, 24, z1) in
    let ln = buf_u64(z2, 157768) in
    let z3 = iterate(w30_pkg_work_4_step_rev_digits, ln, z2) in
    w30_pkg_work_4_put_s(z3, 156880 + 32, ln)
  );

// put_hex64
effect(mmap)
/// Execute one loop step for hex.
fn w30_pkg_work_4_step_hex(b:int, i:int) -> int =
  let v = buf_u64(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

effect(mmap, write)
/// Helper function for put hex64.
fn w30_pkg_work_4_put_hex64(b:int, v:int) -> int =
  let z0 = wr64(b, 157248, v) in
  let z1 = iterate(w30_pkg_work_4_step_hex, 16, z0) in
  w30_pkg_work_4_put_s(z1, 156944, 16);

// fnv1a_64
effect(mmap)
/// Execute one loop step for fnv.
fn w30_pkg_work_4_step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, buf_u64(b, 157224) + i) in
  let h = (buf_u64(b, 157256) ^ c) * 1099511628211 in
  wr64(b, 157256, h);

effect(mmap)
/// Helper function for fnv1a 64.
fn w30_pkg_work_4_fnv1a_64(b:int, off:int, n:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(w30_pkg_work_4_step_fnv, n, z1) in
  buf_u64(z2, 157256);

// parse_u64
effect(mmap)
/// Execute one loop step for parse u64.
fn w30_pkg_work_4_step_parse_u64(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      (c < 48 || c > 57) ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : (
        let v = buf_u64(b, 157256) in
        let nv = v * 10 + (c - 48) in
        nv < v ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : wr64(b, 157256, nv)
      )
    )
  );

effect(mmap)
/// Helper function for parse u64.
fn w30_pkg_work_4_parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157264, 0) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(w30_pkg_work_4_step_parse_u64, 64, z2) in
    buf_u64(z3, 157256)
  );

// has_dotdot
effect(mmap)
/// Execute one loop step for dd.
fn w30_pkg_work_4_step_dd(b:int, i:int) -> int =
  buf_u64(b, 157256) != 0 ? b : (
    let off = buf_u64(b, 157224) in
    let n = buf_u64(b, 157232) in
    let c0 = buf_byte(b, off + i) in
    let c1 = (i + 1 < n) ? buf_byte(b, off + i + 1) : 0 in
    (c0 == 46 && c1 == 46) ? (
      let lo = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let ro = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (lo == 1 && ro == 1) ? wr64(b, 157256, 1) : b
    ) : b
  );

effect(mmap)
/// Helper function for has dotdot.
fn w30_pkg_work_4_has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = w30_pkg_work_4_st_len(b, off) in
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157232, n) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(w30_pkg_work_4_step_dd, n, z2) in
    buf_u64(z3, 157256)
  );

// join_path
effect(mmap)
/// Helper function for join path.
fn w30_pkg_work_4_join_path(b:int, dst:int, a:int, c:int) -> int =
  let la = w30_pkg_work_4_st_len(b, a) in
  let lb = w30_pkg_work_4_st_len(b, c) in
  (la + lb + 2 >= 1024) ? 0 : (
    let b1 = w30_pkg_work_4_copy_mem(b, dst, a, la) in
    let need_sl = (la > 0 && buf_byte(b1, dst + la - 1) != 47) ? 1 : 0 in
    let b2 = need_sl == 1 ? (let z = buf_set_byte(b1, dst + la, 47) in z != 999999999 ? b1 : b1) : b1 in
    let pos = la + need_sl in
    let b3 = w30_pkg_work_4_copy_mem(b2, dst + pos, c, lb) in
    let z = buf_set_byte(b3, dst + pos + lb, 0) in
    z != 999999999 ? 1 : 0
  );

// read_file_nofollow
effect(mmap, read)
/// Execute one loop step for read file.
fn w30_pkg_work_4_step_read_file(b:int, k:int) -> int =
  buf_u64(b, 157540) != 0 ? b : (
    let tot = buf_u64(b, 157524) in
    let cap = buf_u64(b, 157516) in
    tot + 1 >= cap ? wr64(wr64(b, 157532, 0 - 75), 157540, 1) : (
      let r = fx_read(buf_u64(b, 157500), b + buf_u64(b, 157508) + tot, cap - 1 - tot) in
      r < 0 ? wr64(wr64(b, 157532, r), 157540, 1) : (
        r == 0 ? wr64(b, 157540, 1) : wr64(b, 157524, tot + r)
      )
    )
  );

effect(mmap, openat, read, close)
/// Helper function for read file nofollow.
fn w30_pkg_work_4_read_file_nofollow(b:int, path:int, dst:int, cap:int) -> int =
  w30_pkg_work_4_has_dotdot(b, path) != 0 ? (0 - 22) : (
    let fd = fx_open_nf(b + path) in
    fd < 0 ? fd : (
      let z0 = wr64(b, 157500, fd) in
      let z1 = wr64(z0, 157508, dst) in
      let z2 = wr64(z1, 157516, cap) in
      let z3 = wr64(z2, 157524, 0) in
      let z4 = wr64(z3, 157532, 0) in
      let z5 = wr64(z4, 157540, 0) in
      let z6 = iterate(w30_pkg_work_4_step_read_file, 2048, z5) in
      let tot = buf_u64(z6, 157524) in
      let err = buf_u64(z6, 157532) in
      let zb = buf_set_byte(z6, dst + tot, 0) in
      let cl = fx_close(fd) in
      (zb + cl) != 999999999 ? (err != 0 ? err : tot) : (0 - 5)
    )
  );

// validate_json_object
effect(mmap)
/// Execute one loop step for skip ws jpos.
fn w30_pkg_work_4_step_skip_ws_jpos(b:int, step:int) -> int =
  let p = buf_u64(b, 157316) in
  let ln = buf_u64(b, 157308) in
  (p < ln && w30_pkg_work_4_is_ws(buf_byte(b, buf_u64(b, 157300) + p)) == 1) ? wr64(b, 157316, p + 1) : b;

effect(mmap)
/// Execute one loop step for key scan.
fn w30_pkg_work_4_step_key_scan(b:int, step:int) -> int =
  buf_u64(b, 157404) != 0 ? b : (
    let kp = buf_u64(b, 157388) in
    let ln = buf_u64(b, 157308) in
    kp >= ln ? wr64(b, 157404, 1) : (
      let kc = buf_byte(b, buf_u64(b, 157300) + kp) in
      buf_u64(b, 157396) == 1 ? wr64(wr64(b, 157396, 0), 157388, kp + 1) : (
        kc == 92 ? wr64(wr64(b, 157396, 1), 157388, kp + 1) : (
          kc == 34 ? wr64(wr64(b, 157388, kp + 1), 157404, 1) : wr64(b, 157388, kp + 1)
        )
      )
    )
  );

effect(mmap)
/// Execute one loop step for key ws.
fn w30_pkg_work_4_step_key_ws(b:int, step:int) -> int =
  let kp = buf_u64(b, 157388) in
  let ln = buf_u64(b, 157308) in
  (kp < ln && w30_pkg_work_4_is_ws(buf_byte(b, buf_u64(b, 157300) + kp)) == 1) ? wr64(b, 157388, kp + 1) : b;

effect(mmap)
/// Execute one loop step for json.
fn w30_pkg_work_4_step_json(b:int, step:int) -> int =
  buf_u64(b, 157380) != 0 ? b : (
    let p = buf_u64(b, 157316) in
    let ln = buf_u64(b, 157308) in
    p >= ln ? wr64(b, 157380, 1) : (
      let c = buf_byte(b, buf_u64(b, 157300) + p) in
      buf_u64(b, 157332) == 1 ? (
        buf_u64(b, 157340) == 1 ? wr64(wr64(b, 157340, 0), 157316, p + 1) : (
          c == 92 ? wr64(wr64(b, 157340, 1), 157316, p + 1) : (
            c == 34 ? wr64(wr64(b, 157332, 0), 157316, p + 1) : wr64(b, 157316, p + 1)
          )
        )
      ) : (
        c == 34 ? (
          let z0 = wr64(b, 157332, 1) in
          let z1 = wr64(z0, 157364, buf_u64(z0, 157364) + 1) in
          let z2 = buf_u64(z1, 157324) == 1 ? (
            let k0 = wr64(z1, 157388, p + 1) in
            let k1 = wr64(k0, 157396, 0) in
            let k2 = wr64(k1, 157404, 0) in
            let k3 = iterate(w30_pkg_work_4_step_key_scan, ln - p, k2) in
            let k4 = iterate(w30_pkg_work_4_step_key_ws, ln - buf_u64(k3, 157388), k3) in
            let kp = buf_u64(k4, 157388) in
            (kp < ln && buf_byte(k4, buf_u64(k4, 157300) + kp) == 58) ? wr64(k4, 157356, buf_u64(k4, 157356) + 1) : k4
          ) : z1 in
          wr64(z2, 157316, p + 1)
        ) : (
          c == 123 ? (
            let sp = buf_u64(b, 157348) in
            sp >= 64 ? wr64(b, 157380, 1) : (
              let zs = buf_set_byte(b, 157008 + sp, 1) in
              let z0 = wr64(b, 157348, sp + 1) in
              let z1 = wr64(z0, 157324, buf_u64(z0, 157324) + 1) in
              zs != 999999999 ? wr64(z1, 157316, p + 1) : b
            )
          ) : (
            c == 91 ? (
              let sp = buf_u64(b, 157348) in
              sp >= 64 ? wr64(b, 157380, 1) : (
                let zs = buf_set_byte(b, 157008 + sp, 2) in
                let z0 = wr64(b, 157348, sp + 1) in
                let z1 = wr64(z0, 157324, buf_u64(z0, 157324) + 1) in
                zs != 999999999 ? wr64(z1, 157316, p + 1) : b
              )
            ) : (
              c == 125 ? (
                let sp = buf_u64(b, 157348) in
                (sp == 0 || buf_byte(b, 157008 + sp - 1) != 1) ? wr64(b, 157380, 1) : (
                  let nd = buf_u64(b, 157324) - 1 in
                  let z0 = wr64(b, 157348, sp - 1) in
                  let z1 = wr64(z0, 157324, nd) in
                  nd == 0 ? (
                    let z2 = wr64(z1, 157316, p + 1) in
                    let z3 = iterate(w30_pkg_work_4_step_skip_ws_jpos, ln - p, z2) in
                    buf_u64(z3, 157316) == ln ? wr64(wr64(z3, 157372, 1), 157380, 1) : wr64(z3, 157380, 1)
                  ) : wr64(z1, 157316, p + 1)
                )
              ) : (
                c == 93 ? (
                  let sp = buf_u64(b, 157348) in
                  (sp == 0 || buf_byte(b, 157008 + sp - 1) != 2) ? wr64(b, 157380, 1) : (
                    let z0 = wr64(b, 157348, sp - 1) in
                    let z1 = wr64(z0, 157324, buf_u64(z0, 157324) - 1) in
                    wr64(z1, 157316, p + 1)
                  )
                ) : wr64(b, 157316, p + 1)
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Helper function for validate json object.
fn w30_pkg_work_4_validate_json_object(b:int, buf:int, blen:int) -> int =
  let z0 = wr64(b, 157300, buf) in
  let z1 = wr64(z0, 157308, blen) in
  let z2 = wr64(z1, 157316, 0) in
  let z3 = iterate(w30_pkg_work_4_step_skip_ws_jpos, blen, z2) in
  let p = buf_u64(z3, 157316) in
  (p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (
    let k0 = wr64(z3, 157324, 0) in
    let k1 = wr64(k0, 157332, 0) in
    let k2 = wr64(k1, 157340, 0) in
    let k3 = wr64(k2, 157348, 0) in
    let k4 = wr64(k3, 157356, 0) in
    let k5 = wr64(k4, 157364, 0) in
    let k6 = wr64(k5, 157372, 0) in
    let k7 = wr64(k6, 157380, 0) in
    let k8 = iterate(w30_pkg_work_4_step_json, blen - p + 1, k7) in
    buf_u64(k8, 157372) == 1 ? (
      let o1 = wr64(k8, 157200, buf_u64(k8, 157356)) in
      let o2 = wr64(o1, 157208, buf_u64(o1, 157364)) in
      o2 != 999999999 ? 1 : 0
    ) : 0
  );

// valid_doc_name
effect(mmap)
/// Execute one loop step for docname.
fn w30_pkg_work_4_step_docname(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : wr64(wr64(b, 157256, 0), 157264, 1)
    )
  );

effect(mmap)
/// Helper function for valid doc name.
fn w30_pkg_work_4_valid_doc_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    (w30_pkg_work_4_st_eq(b, off, 160154) == 1 || w30_pkg_work_4_st_eq(b, off, 160160) == 1) ? 0 : (
      let z0 = wr64(b, 157224, off) in
      let z1 = wr64(z0, 157264, 0) in
      let z2 = wr64(z1, 157256, 1) in
      let z3 = iterate(w30_pkg_work_4_step_docname, 1024, z2) in
      buf_u64(z3, 157256)
    )
  );

// cmd_list
effect(write)
/// Execute CLI subcommand: list.
fn w30_pkg_work_4_cmd_list(b:int) -> int =
  let a = w30_pkg_work_4_put_s(b, 160281, 54) + w30_pkg_work_4_put_s(b, 160336, 46) + w30_pkg_work_4_put_s(b, 160383, 57) + w30_pkg_work_4_put_s(b, 160441, 59) + w30_pkg_work_4_put_s(b, 160501, 57) + w30_pkg_work_4_put_s(b, 160559, 69) + w30_pkg_work_4_put_s(b, 160629, 57) + w30_pkg_work_4_put_s(b, 160687, 67) + w30_pkg_work_4_put_s(b, 160755, 73) in
  a != 999999999 ? 0 : 1;

// cmd_docs
effect(mmap, openat, read, close)
/// Execute one loop step for docs inner.
fn w30_pkg_work_4_step_docs_inner(b:int, step:int) -> int =
  let pos = buf_u64(b, 157484) in
  let nread = buf_u64(b, 157476) in
  pos >= nread ? b : (
    let reclen = rd16(b, 131072 + pos + 16) in
    let dtype = buf_byte(b, 131072 + pos + 18) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = wr64(b, 157484, npos) in
    (buf_byte(z0, name_off) == 46 || (dtype != 4 && dtype != 0)) ? z0 : (
      let z1 = wr64(z0, 157436, buf_u64(z0, 157436) + 1) in
      let jp1 = w30_pkg_work_4_join_path(z1, 147456, buf_u64(z1, 157420), name_off) in
      let jp2 = jp1 == 1 ? w30_pkg_work_4_join_path(z1, 148480, 147456, 160141) : 0 in
      jp2 != 1 ? z1 : (
        let sz = w30_pkg_work_4_read_file_nofollow(z1, 148480, 0, 65536) in
        sz < 0 ? z1 : (
          w30_pkg_work_4_validate_json_object(z1, 0, sz) == 0 ? wr64(z1, 157452, buf_u64(z1, 157452) + 1) : (
            w30_pkg_work_4_find_sub(z1, 0, sz, 160265, 15) == 1 ? (
              w30_pkg_work_4_valid_doc_name(z1, name_off) == 1 ? wr64(z1, 157444, buf_u64(z1, 157444) + 1) : wr64(z1, 157452, buf_u64(z1, 157452) + 1)
            ) : z1
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
/// Execute one loop step for docs outer.
fn w30_pkg_work_4_step_docs_outer(b:int, outer:int) -> int =
  buf_u64(b, 157468) != 0 ? b : (
    let nread = fx_getdents64(buf_u64(b, 157428), b + 131072, 16384) in
    nread < 0 ? wr64(wr64(b, 157460, 1), 157468, 1) : (
      nread == 0 ? wr64(b, 157468, 1) : (
        let z0 = wr64(b, 157476, nread) in
        let z1 = wr64(z0, 157484, 0) in
        iterate(w30_pkg_work_4_step_docs_inner, 1024, z1)
      )
    )
  );

effect(mmap, openat, read, write, close)
/// Execute CLI subcommand: docs.
fn w30_pkg_work_4_cmd_docs(b:int, dir_off:int) -> int =
  w30_pkg_work_4_has_dotdot(b, dir_off) != 0 ? (w30_pkg_work_4_put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
    let dfd = fx_open_dir(b + dir_off) in
    dfd < 0 ? (w30_pkg_work_4_put_e(b, 160849, 18) != 999999999 ? 3 : 1) : (
      let z0 = wr64(b, 157420, dir_off) in
      let z1 = wr64(z0, 157428, dfd) in
      let z2 = wr64(z1, 157436, 0) in
      let z3 = wr64(z2, 157444, 0) in
      let z4 = wr64(z3, 157452, 0) in
      let z5 = wr64(z4, 157460, 0) in
      let z6 = wr64(z5, 157468, 0) in
      let z7 = iterate(w30_pkg_work_4_step_docs_outer, 128, z6) in
      let cl = fx_close(dfd) in
      buf_u64(z7, 157460) == 1 ? ((cl + w30_pkg_work_4_put_e(b, 160868, 13)) != 999999999 ? 3 : 1) : (
        let inv = buf_u64(z7, 157452) in
        let p = w30_pkg_work_4_put_s(b, 160882, 16) + w30_pkg_work_4_put_u64(z7, buf_u64(z7, 157436)) +
                w30_pkg_work_4_put_s(b, 160899, 12) + w30_pkg_work_4_put_u64(z7, buf_u64(z7, 157444)) +
                w30_pkg_work_4_put_s(b, 160912, 9) + w30_pkg_work_4_put_u64(z7, inv) + w30_pkg_work_4_put_s(b, 160922, 17) in
        (cl + p) != 999999999 ? (inv == 0 ? 0 : 3) : 1
      )
    )
  );

// cmd_analyze
effect(mmap, openat, read, write, close)
/// Execute CLI subcommand: analyze.
fn w30_pkg_work_4_cmd_analyze(b:int, path_off:int) -> int =
  let sz = w30_pkg_work_4_read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (w30_pkg_work_4_put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
    w30_pkg_work_4_validate_json_object(b, 0, sz) == 0 ? (w30_pkg_work_4_put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
      let keys = buf_u64(b, 157200) in
      let strs = buf_u64(b, 157208) in
      let h = w30_pkg_work_4_fnv1a_64(b, 0, sz) in
      let hi = w30_pkg_work_4_find_sub(b, 0, sz, 162519, 9) in
      let hc = w30_pkg_work_4_find_sub(b, 0, sz, 162529, 17) in
      let he = (w30_pkg_work_4_find_sub(b, 0, sz, 162547, 9) == 1 || w30_pkg_work_4_find_sub(b, 0, sz, 162557, 7) == 1) ? 1 : 0 in
      let p = w30_pkg_work_4_put_s(b, 160977, 39) + w30_pkg_work_4_put_u64(b, sz) +
              w30_pkg_work_4_put_s(b, 161017, 16) + w30_pkg_work_4_put_u64(b, keys) +
              w30_pkg_work_4_put_s(b, 161034, 16) + w30_pkg_work_4_put_u64(b, strs) +
              w30_pkg_work_4_put_s(b, 161051, 14) + (hi == 1 ? w30_pkg_work_4_put_s(b, 161117, 4) : w30_pkg_work_4_put_s(b, 161122, 5)) +
              w30_pkg_work_4_put_s(b, 161066, 22) + (hc == 1 ? w30_pkg_work_4_put_s(b, 161117, 4) : w30_pkg_work_4_put_s(b, 161122, 5)) +
              w30_pkg_work_4_put_s(b, 161089, 14) + (he == 1 ? w30_pkg_work_4_put_s(b, 161117, 4) : w30_pkg_work_4_put_s(b, 161122, 5)) +
              w30_pkg_work_4_put_s(b, 161104, 12) + w30_pkg_work_4_put_hex64(b, h) + w30_pkg_work_4_put_s(b, 161128, 3) in
      p != 999999999 ? ((hi == 0 && hc == 0 && he == 0) ? 2 : 0) : 1
    )
  );

// cmd_impact
effect(mmap, openat, read, close)
/// Execute one loop step for impact.
fn w30_pkg_work_4_step_impact(b:int, k:int) -> int =
  buf_u64(b, 157592) != 0 ? b : (
    let i = 3 + k in
    i >= buf_u64(b, 157560) ? b : (
      let lt = w30_pkg_work_4_load_argv(b, i, 151552, 1024) in
      (lt >= 0 && w30_pkg_work_4_has_dotdot(b, 151552) != 0) ? wr64(b, 157592, 1) : (
        let fsz = w30_pkg_work_4_read_file_nofollow(b, 151552, 65536, 65536) in
        fsz < 0 ? wr64(b, 157592, 2) : (
          let fh = w30_pkg_work_4_fnv1a_64(b, 65536, fsz) in
          let nh = (buf_u64(b, 157584) ^ fh) * 1099511628211 in
          let z0 = wr64(b, 157568, buf_u64(b, 157568) + 1) in
          let z1 = wr64(z0, 157576, buf_u64(z0, 157576) + fsz) in
          wr64(z1, 157584, nh)
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
/// Execute CLI subcommand: impact.
fn w30_pkg_work_4_cmd_impact(b:int, argc:int) -> int =
  argc < 4 ? (w30_pkg_work_4_put_e(b, 161132, 16) != 999999999 ? 2 : 1) : (
    let lm = w30_pkg_work_4_load_argv(b, 2, 149504, 1024) in
    let msz = lm >= 0 ? w30_pkg_work_4_read_file_nofollow(b, 149504, 0, 65536) : (0 - 1) in
    msz < 0 ? (w30_pkg_work_4_put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
      w30_pkg_work_4_validate_json_object(b, 0, msz) == 0 ? (w30_pkg_work_4_put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
        let mkeys = buf_u64(b, 157200) in
        let h0 = w30_pkg_work_4_fnv1a_64(b, 0, msz) in
        let z0 = wr64(b, 157560, argc) in
        let z1 = wr64(z0, 157568, 0) in
        let z2 = wr64(z1, 157576, 0) in
        let z3 = wr64(z2, 157584, h0) in
        let z4 = wr64(z3, 157592, 0) in
        let z5 = iterate(w30_pkg_work_4_step_impact, argc - 3, z4) in
        let ec = buf_u64(z5, 157592) in
        ec == 1 ? (w30_pkg_work_4_put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          ec == 2 ? (w30_pkg_work_4_put_e(b, 161149, 16) != 999999999 ? 3 : 1) : (
            let p = w30_pkg_work_4_put_s(b, 161166, 45) + w30_pkg_work_4_put_u64(z5, mkeys) +
                    w30_pkg_work_4_put_s(b, 161212, 17) + w30_pkg_work_4_put_u64(z5, buf_u64(z5, 157568)) +
                    w30_pkg_work_4_put_s(b, 161230, 20) + w30_pkg_work_4_put_u64(z5, buf_u64(z5, 157576)) +
                    w30_pkg_work_4_put_s(b, 161104, 12) + w30_pkg_work_4_put_hex64(z5, buf_u64(z5, 157584)) + w30_pkg_work_4_put_s(b, 161128, 3) in
            p != 999999999 ? 0 : 1
          )
        )
      )
    )
  );

// cmd_demo
effect(mmap, openat, read, write, close)
/// Execute CLI subcommand: demo.
fn w30_pkg_work_4_cmd_demo(b:int, path_off:int) -> int =
  let sz = w30_pkg_work_4_read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (w30_pkg_work_4_put_e(b, 161251, 16) != 999999999 ? 3 : 1) : (
    w30_pkg_work_4_find_sub(b, 0, sz, 162565, 16) == 0 ? (w30_pkg_work_4_put_e(b, 161268, 27) != 999999999 ? 3 : 1) : (
      let p = w30_pkg_work_4_put_s(b, 161296, 94) + w30_pkg_work_4_put_u64(b, 130) + w30_pkg_work_4_put_s(b, 161391, 27) + w30_pkg_work_4_put_s(b, 161419, 6) + w30_pkg_work_4_put_s(b, 161433, 13) + w30_pkg_work_4_put_u64(b, 1) + w30_pkg_work_4_put_s(b, 161447, 3) in
      p != 999999999 ? 0 : 1
    )
  );

// cmd_test_http
effect(mmap, openat, read, write, close)
/// Execute CLI subcommand: test http.
fn w30_pkg_work_4_cmd_test_http(b:int, dir_off:int) -> int =
  w30_pkg_work_4_join_path(b, 148480, dir_off, 160141) != 1 ? (w30_pkg_work_4_put_e(b, 161451, 9) != 999999999 ? 3 : 1) : (
    let sz = w30_pkg_work_4_read_file_nofollow(b, 148480, 0, 65536) in
    sz < 0 ? (w30_pkg_work_4_put_e(b, 161461, 22) != 999999999 ? 3 : 1) : (
      w30_pkg_work_4_validate_json_object(b, 0, sz) == 0 ? (w30_pkg_work_4_put_e(b, 161484, 26) != 999999999 ? 3 : 1) : (
        let p = w30_pkg_work_4_put_s(b, 161511, 33) + w30_pkg_work_4_put_u64(b, 70) +
                w30_pkg_work_4_put_s(b, 161545, 15) + w30_pkg_work_4_put_u64(b, buf_u64(b, 157200)) +
                w30_pkg_work_4_put_s(b, 161561, 7) + w30_pkg_work_4_put_u64(b, sz) +
                w30_pkg_work_4_put_s(b, 160922, 17) in
        p != 999999999 ? 0 : 1
      )
    )
  );

// cmd_bootstrap
effect(mmap)
/// Execute one loop step for bootstrap.
fn w30_pkg_work_4_step_bootstrap(b:int, k:int) -> int =
  buf_u64(b, 157648) != 0 ? b : (
    let i = 2 + k * 2 in
    i >= buf_u64(b, 157600) ? b : (
      let lf = w30_pkg_work_4_load_argv(b, i, 149504, 1024) in
      (lf >= 0 && i + 1 >= buf_u64(b, 157600)) ? wr64(b, 157648, 1) : (
        let lv = w30_pkg_work_4_load_argv(b, i + 1, 151552, 1024) in
        (lv >= 0 && buf_byte(b, 151552) == 0) ? wr64(b, 157648, 1) : (
          w30_pkg_work_4_st_eq(b, 149504, 162449) == 1 ? (
            let cp = w30_pkg_work_4_copy_cstr(b, 152576, 151552, 1024) in
            cp >= 0 ? wr64(b, 157608, 1) : b
          ) : (
            (w30_pkg_work_4_st_eq(b, 149504, 162458) == 1 && buf_u64(b, 157616) == 0) ? (
              let cp = w30_pkg_work_4_copy_cstr(b, 153600, 151552, 1024) in
              cp >= 0 ? wr64(b, 157616, 1) : b
            ) : (
              (w30_pkg_work_4_st_eq(b, 149504, 162466) == 1 && buf_u64(b, 157624) == 0) ? (
                let pv = w30_pkg_work_4_parse_u64(b, 151552) in
                pv < 0 ? wr64(b, 157648, 2) : wr64(wr64(b, 157640, pv), 157624, 1)
              ) : (
                (w30_pkg_work_4_st_eq(b, 149504, 162477) == 1 && buf_u64(b, 157632) == 0) ? (
                  let cp = w30_pkg_work_4_copy_cstr(b, 154624, 151552, 1024) in
                  cp >= 0 ? wr64(b, 157632, 1) : b
                ) : wr64(b, 157648, 2)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
/// Execute CLI subcommand: bootstrap.
fn w30_pkg_work_4_cmd_bootstrap(b:int, is_build:int, argc:int) -> int =
  let z0 = wr64(b, 157600, argc) in
  let z1 = wr64(z0, 157608, 0) in
  let z2 = wr64(z1, 157616, 0) in
  let z3 = wr64(z2, 157624, 0) in
  let z4 = wr64(z3, 157632, 0) in
  let z5 = wr64(z4, 157640, 0) in
  let z6 = wr64(z5, 157648, 0) in
  let npairs = argc > 2 ? ((argc - 1) / 2) : 0 in
  let z7 = iterate(w30_pkg_work_4_step_bootstrap, npairs, z6) in
  let ec = buf_u64(z7, 157648) in
  ec == 1 ? (w30_pkg_work_4_put_e(b, 161569, 28) != 999999999 ? 3 : 1) : (
    ec == 2 ? (w30_pkg_work_4_put_e(b, 161598, 31) != 999999999 ? 3 : 1) : (
      (buf_u64(z7, 157624) == 1 && buf_u64(z7, 157616) == 0) ? (w30_pkg_work_4_put_e(b, 161630, 28) != 999999999 ? 3 : 1) : (
        (buf_u64(z7, 157632) == 1 && w30_pkg_work_4_has_dotdot(z7, 154624) != 0) ? (w30_pkg_work_4_put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          let p = (is_build == 1 ? w30_pkg_work_4_put_s(b, 161659, 21) : w30_pkg_work_4_put_s(b, 161681, 21)) +
                  w30_pkg_work_4_put_s(b, 161703, 8) + (buf_u64(z7, 157608) == 1 ? w30_pkg_work_4_put_cstr(z7, 152576) : w30_pkg_work_4_put_cstr(z7, 160170)) +
                  w30_pkg_work_4_put_s(b, 161712, 7) + (buf_u64(z7, 157616) == 1 ? w30_pkg_work_4_put_cstr(z7, 153600) : w30_pkg_work_4_put_cstr(z7, 160174)) +
                  w30_pkg_work_4_put_s(b, 161720, 5) + (buf_u64(z7, 157624) == 1 ? w30_pkg_work_4_put_u64(z7, buf_u64(z7, 157640)) : w30_pkg_work_4_put_cstr(z7, 160179)) +
                  w30_pkg_work_4_put_s(b, 160922, 17) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

// cmd_test
effect(mmap)
/// Execute one loop step for test args.
fn w30_pkg_work_4_step_test_args(b:int, k:int) -> int =
  buf_u64(b, 157676) != 0 ? b : (
    let i = 2 + k in
    i >= buf_u64(b, 157660) ? b : (
      let la = w30_pkg_work_4_load_argv(b, i, 151552, 1024) in
      (la >= 0 && w30_pkg_work_4_st_eq(b, 151552, 162490) == 1) ? wr64(b, 157668, 1) : (
        w30_pkg_work_4_st_eq(b, 151552, 162497) == 1 ? wr64(b, 157668, 0) : (
          w30_pkg_work_4_st_starts(b, 151552, 162507) == 1 ? (
            let cp = w30_pkg_work_4_copy_cstr(b, 155648, 151552 + 11, 1024) in
            cp >= 0 ? b : b
          ) : wr64(b, 157676, 1)
        )
      )
    )
  );

effect(mmap, proc, openat, fstat, read, write, close)
/// Execute CLI subcommand: test.
fn w30_pkg_work_4_cmd_test(b:int, argc:int) -> int =
  argc < 3 ? (w30_pkg_work_4_put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
  let cp0 = w30_pkg_work_4_copy_cstr(b, 155648, 160084, 1024) in
  let z0 = cp0 >= 0 ? wr64(b, 157660, argc) : b in
  let z1 = wr64(z0, 157668, 0) in
  let z2 = wr64(z1, 157676, 0) in
  let narg = argc > 2 ? (argc - 2) : 0 in
  let z3 = iterate(w30_pkg_work_4_step_test_args, narg, z2) in
  buf_u64(z3, 157676) == 1 ? (w30_pkg_work_4_put_e(b, 161726, 14) != 999999999 ? 3 : 1) : (
    w30_pkg_work_4_has_dotdot(z3, 155648) != 0 ? (w30_pkg_work_4_put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
      let fd = fx_open_nf(z3 + 155648) in
      fd < 0 ? (w30_pkg_work_4_put_e(b, 161741, 18) != 999999999 ? 3 : 1) : (
        let z4 = w30_pkg_work_4_zero_mem(z3, 156672, 144) in
        let fs = fx_fstat(fd, z4 + 156672) in
        fs < 0 ? ((fx_close(fd) + w30_pkg_work_4_put_e(b, 161760, 19)) != 999999999 ? 3 : 1) : (
          let sm = rd32(z4, 156672 + 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + w30_pkg_work_4_put_e(b, 161780, 21)) != 999999999 ? 3 : 1) : (
            let z5 = w30_pkg_work_4_zero_mem(z4, 156816, 4) in
            let r = fx_read(fd, z5 + 156816, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 156816) != 127 || buf_byte(z5, 156816 + 1) != 69 || buf_byte(z5, 156816 + 2) != 76 || buf_byte(z5, 156816 + 3) != 70)) ? (
              w30_pkg_work_4_put_e(b, 161802, 18) != 999999999 ? 3 : 1
            ) : (
              buf_u64(z5, 157668) == 0 ? (
                let p = w30_pkg_work_4_put_s(b, 161840, 28) + w30_pkg_work_4_put_cstr(z5, 155648) + w30_pkg_work_4_put_s(b, 161869, 30) in
                p != 999999999 ? 0 : 1
              ) : (
                let a0 = wr64(z5, 157136, z5 + 155648) in
                let a1 = wr64(a0, 157136 + 8, a0 + 160017) in
                let a2 = wr64(a1, 157136 + 16, 0) in
                let e0 = wr64(a2, 157168, 0) in
                let ex = fx_execve(e0 + 155648, e0 + 157136, e0 + 157168) in
                (ex + w30_pkg_work_4_put_e(b, 161821, 18)) != 999999999 ? 127 : 127
              )
            )
          )
        )
      )
    )
  ));

// cmd_selftest
effect(mmap, write)
/// Execute CLI subcommand: selftest.
fn w30_pkg_work_4_cmd_selftest(b:int) -> int =
  (w30_pkg_work_4_validate_json_object(b, 160184, 26) == 0 || buf_u64(b, 157200) != 3) ? (
    w30_pkg_work_4_put_e(b, 161900, 24) != 999999999 ? 1 : 1
  ) : (
    w30_pkg_work_4_validate_json_object(b, 160211, 16) != 0 ? (
      w30_pkg_work_4_put_e(b, 161925, 23) != 999999999 ? 1 : 1
    ) : (
      (w30_pkg_work_4_valid_doc_name(b, 160228) == 0 ||
       w30_pkg_work_4_valid_doc_name(b, 160154) != 0 ||
       w30_pkg_work_4_valid_doc_name(b, 160160) != 0 ||
       w30_pkg_work_4_valid_doc_name(b, 160240) != 0) ? (
        w30_pkg_work_4_put_e(b, 161949, 22) != 999999999 ? 1 : 1
      ) : (
        (w30_pkg_work_4_has_dotdot(b, 160248) == 0 || w30_pkg_work_4_has_dotdot(b, 160037) != 0) ? (
          w30_pkg_work_4_put_e(b, 161972, 21) != 999999999 ? 1 : 1
        ) : (
          ((100 - 30) != 70 || (100 + 30) != 130) ? (
            w30_pkg_work_4_put_e(b, 161994, 21) != 999999999 ? 1 : 1
          ) : (
            w30_pkg_work_4_fnv1a_64(b, 160262, 2) == 0 ? (
              w30_pkg_work_4_put_e(b, 162016, 18) != 999999999 ? 1 : 1
            ) : (
              w30_pkg_work_4_put_s(b, 162035, 82) != 999999999 ? 0 : 1
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Initialize static pool string chunk 0.
fn w30_pkg_work_4_init_pool_0(b:int) -> int =
  let w0 = buf_set_u64(b, 160000, 3978425819141910832) in
  let w1 = buf_set_u64(b, 160008, 7378413942531504440) in
  let w2 = buf_set_u64(b, 160016, 8387510539003964672) in
  let w3 = buf_set_u64(b, 160024, 7881713198069740389) in
  let w4 = buf_set_u64(b, 160032, 7023474671494720624) in
  let w5 = buf_set_u64(b, 160040, 7023134316576927853) in
  let w6 = buf_set_u64(b, 160048, 7234307327512636524) in
  let w7 = buf_set_u64(b, 160056, 7277943940663371111) in
  let w8 = buf_set_u64(b, 160064, 3419188058521428344) in
  let w9 = buf_set_u64(b, 160072, 7809654265881064552) in
  let w10 = buf_set_u64(b, 160080, 7955942091349321068) in
  let w11 = buf_set_u64(b, 160088, 8028075772644648308) in
  let w12 = buf_set_u64(b, 160096, 7311146993654312814) in
  let w13 = buf_set_u64(b, 160104, 7308613719082496557) in
  let w14 = buf_set_u64(b, 160112, 7166460042653819949) in
  let w15 = buf_set_u64(b, 160120, 6877680937185259368) in
  let w16 = buf_set_u64(b, 160128, 7521983764486121828) in
  let w17 = buf_set_u64(b, 160136, 3275074605444523310) in
  let w18 = buf_set_u64(b, 160144, 8030879308033847139) in
  let w19 = buf_set_u64(b, 160152, 33888479228788846) in
  let w20 = buf_set_u64(b, 160160, 8243105097092919920) in
  let w21 = buf_set_u64(b, 160168, 8029355651322937459) in
  let w22 = buf_set_u64(b, 160176, 28254585835513198) in
  let w23 = buf_set_u64(b, 160184, 2462397222019474043) in
  let w24 = buf_set_u64(b, 160192, 6715760064130064994) in
  let w25 = buf_set_u64(b, 160200, 7741443917553541676) in
  let w26 = buf_set_u64(b, 160208, 4189017404128394530) in
  let w27 = buf_set_u64(b, 160216, 3628557844126772273) in
  let w28 = buf_set_u64(b, 160224, 8103229619579990828) in
  let w29 = buf_set_u64(b, 160232, 32762613647636269) in
  let w30 = buf_set_u64(b, 160240, 28549237342232898) in
  let w31 = buf_set_u64(b, 160248, 8083789207718276654) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 1.
fn w30_pkg_work_4_init_pool_1(b:int) -> int =
  let w0 = buf_set_u64(b, 160256, 8315615668463694689) in
  let w1 = buf_set_u64(b, 160264, 7308626840223228416) in
  let w2 = buf_set_u64(b, 160272, 2481042943442515054) in
  let w3 = buf_set_u64(b, 160280, 6874581486586259200) in
  let w4 = buf_set_u64(b, 160288, 8391736016635522147) in
  let w5 = buf_set_u64(b, 160296, 8243128971772654437) in
  let w6 = buf_set_u64(b, 160304, 8375960156305645423) in
  let w7 = buf_set_u64(b, 160312, 8029460116537701746) in
  let w8 = buf_set_u64(b, 160320, 3476065807844011878) in
  let w9 = buf_set_u64(b, 160328, 2867733292134452) in
  let w10 = buf_set_u64(b, 160336, 7222212991414188593) in
  let w11 = buf_set_u64(b, 160344, 2335225758293717865) in
  let w12 = buf_set_u64(b, 160352, 7594299816736158567) in
  let w13 = buf_set_u64(b, 160360, 7290879623123005555) in
  let w14 = buf_set_u64(b, 160368, 7810775766611813996) in
  let w15 = buf_set_u64(b, 160376, 3602891197164909670) in
  let w16 = buf_set_u64(b, 160384, 7166135699340485690) in
  let w17 = buf_set_u64(b, 160392, 8101238474429984353) in
  let w18 = buf_set_u64(b, 160400, 8315667095194133868) in
  let w19 = buf_set_u64(b, 160408, 8316510674904638253) in
  let w20 = buf_set_u64(b, 160416, 7809653109287841391) in
  let w21 = buf_set_u64(b, 160424, 8026576055997391977) in
  let w22 = buf_set_u64(b, 160432, 753057083161452643) in
  let w23 = buf_set_u64(b, 160440, 8749475302779532032) in
  let w24 = buf_set_u64(b, 160448, 7235433442198578554) in
  let w25 = buf_set_u64(b, 160456, 5642820435954725985) in
  let w26 = buf_set_u64(b, 160464, 8315164890018966816) in
  let w27 = buf_set_u64(b, 160472, 7380959312236261236) in
  let w28 = buf_set_u64(b, 160480, 7166760226503288681) in
  let w29 = buf_set_u64(b, 160488, 8223614840161334644) in
  let w30 = buf_set_u64(b, 160496, 7582430097411630693) in
  let w31 = buf_set_u64(b, 160504, 7022864940488814701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 2.
fn w30_pkg_work_4_init_pool_2(b:int) -> int =
  let w0 = wr64(b, 160512, 7863396499913468268) in
  let w1 = wr64(b, 160520, 2338620985859206753) in
  let w2 = wr64(b, 160528, 8387223622006349867) in
  let w3 = wr64(b, 160536, 2318354800655298592) in
  let w4 = wr64(b, 160544, 2747302636537925190) in
  let w5 = wr64(b, 160552, 3819063914971886368) in
  let w6 = wr64(b, 160560, 7023146394158720058) in
  let w7 = wr64(b, 160568, 7090183278919249004) in
  let w8 = wr64(b, 160576, 8386112028831413353) in
  let w9 = wr64(b, 160584, 8243669183769767785) in
  let w10 = wr64(b, 160592, 8511924720519836517) in
  let w11 = wr64(b, 160600, 7308325565498335347) in
  let w12 = wr64(b, 160608, 3473169422622992416) in
  let w13 = wr64(b, 160616, 3539956258296575805) in
  let w14 = wr64(b, 160624, 8375065830847230003) in

  let w15 = wr64(b, 160632, 8103229620552495973) in
  let w16 = wr64(b, 160640, 2340014084472534586) in
  let w17 = wr64(b, 160648, 8315171517136730213) in
  let w18 = wr64(b, 160656, 7023132104920950831) in
  let w19 = wr64(b, 160664, 8676578446683761772) in
  let w20 = wr64(b, 160672, 8007442058047550836) in
  let w21 = wr64(b, 160680, 3963179102812463474) in
  let w22 = wr64(b, 160688, 8247343761545191994) in
  let w23 = wr64(b, 160696, 7162249965383348321) in
  let w24 = wr64(b, 160704, 7596553831445589876) in
  let w25 = wr64(b, 160712, 3107605167675302244) in
  let w26 = wr64(b, 160720, 8317981825891136288) in
  let w27 = wr64(b, 160728, 7305808869231632500) in
  let w28 = wr64(b, 160736, 2338330706182693664) in
  let w29 = wr64(b, 160744, 7236274654156762408) in
  let w30 = wr64(b, 160752, 8029744662812035625) in
  let w31 = wr64(b, 160760, 7150150922238456692) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 3.
fn w30_pkg_work_4_init_pool_3(b:int) -> int =
  let w0 = buf_set_u64(b, 160768, 7810775823490966888) in
  let w1 = buf_set_u64(b, 160776, 7022836344799126373) in
  let w2 = buf_set_u64(b, 160784, 7957695015158049132) in
  let w3 = buf_set_u64(b, 160792, 7522819410547976992) in
  let w4 = buf_set_u64(b, 160800, 8247620832855356271) in
  let w5 = buf_set_u64(b, 160808, 7738140083766715747) in
  let w6 = buf_set_u64(b, 160816, 7307199441090912371) in
  let w7 = buf_set_u64(b, 160824, 5931879525673167715) in
  let w8 = buf_set_u64(b, 160832, 5932471373409636447) in
  let w9 = buf_set_u64(b, 160840, 742039864727656001) in
  let w10 = buf_set_u64(b, 160848, 4994579257575490816) in
  let w11 = buf_set_u64(b, 160856, 5498980088068529998) in
  let w12 = buf_set_u64(b, 160864, 6868642838000325445) in
  let w13 = buf_set_u64(b, 160872, 6004510262597797191) in
  let w14 = buf_set_u64(b, 160880, 5719381600341590026) in
  let w15 = buf_set_u64(b, 160888, 7308900609828266059) in
  let w16 = buf_set_u64(b, 160896, 8458727000956222820) in
  let w17 = buf_set_u64(b, 160904, 17280360487216493) in
  let w18 = buf_set_u64(b, 160912, 7235433442201987360) in
  let w19 = buf_set_u64(b, 160920, 7381239670448848957) in
  let w20 = buf_set_u64(b, 160928, 8247284400801999983) in
  let w21 = buf_set_u64(b, 160936, 6868642838000330101) in
  let w22 = buf_set_u64(b, 160944, 5638873280174968911) in
  let w23 = buf_set_u64(b, 160952, 4971985345907607113) in
  let w24 = buf_set_u64(b, 160960, 5494767914607137362) in
  let w25 = buf_set_u64(b, 160968, 742618207711347785) in
  let w26 = buf_set_u64(b, 160976, 8375044301870234368) in
  let w27 = buf_set_u64(b, 160984, 7885630470973912434) in
  let w28 = buf_set_u64(b, 160992, 6999220690275426669) in
  let w29 = buf_set_u64(b, 161000, 3180215863574552942) in
  let w30 = buf_set_u64(b, 161008, 4189037482990985762) in
  let w31 = buf_set_u64(b, 161016, 7299332720052808704) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 4.
fn w30_pkg_work_4_init_pool_4(b:int) -> int =
  let w0 = buf_set_u64(b, 161024, 2482461295575328118) in
  let w1 = buf_set_u64(b, 161032, 7598263559170818106) in
  let w2 = buf_set_u64(b, 161040, 8317697073903593326) in
  let w3 = buf_set_u64(b, 161048, 8314040883079035426) in
  let w4 = buf_set_u64(b, 161056, 2478497625429732937) in
  let w5 = buf_set_u64(b, 161064, 4860335522740699194) in
  let w6 = buf_set_u64(b, 161072, 5724749592641170799) in
  let w7 = buf_set_u64(b, 161080, 4189037521560761456) in
  let w8 = buf_set_u64(b, 161088, 7945883979761200128) in
  let w9 = buf_set_u64(b, 161096, 16363427667210868) in
  let w10 = buf_set_u64(b, 161104, 3918467535517131308) in
  let w11 = buf_set_u64(b, 161112, 8462954193705640500) in
  let w12 = buf_set_u64(b, 161120, 28555881975513189) in
  let w13 = buf_set_u64(b, 161128, 6868642838000336162) in
  let w14 = buf_set_u64(b, 161136, 4710576383088151881) in
  let w15 = buf_set_u64(b, 161144, 5931879525675910994) in
  let w16 = buf_set_u64(b, 161152, 4707492300283989855) in
  let w17 = buf_set_u64(b, 161160, 2484579663788459858) in
  let w18 = buf_set_u64(b, 161168, 7310875413622975343) in
  let w19 = buf_set_u64(b, 161176, 7953758733700637228) in
  let w20 = buf_set_u64(b, 161184, 7021232117383832164) in
  let w21 = buf_set_u64(b, 161192, 7953758410449777763) in
  let w22 = buf_set_u64(b, 161200, 8747480814761371241) in
  let w23 = buf_set_u64(b, 161208, 7377215236987298419) in
  let w24 = buf_set_u64(b, 161216, 7585861009259324774) in
  let w25 = buf_set_u64(b, 161224, 2462343345950909804) in
  let w26 = buf_set_u64(b, 161232, 8241961617532940148) in
  let w27 = buf_set_u64(b, 161240, 8315180351164278119) in
  let w28 = buf_set_u64(b, 161248, 5719380565082257954) in
  let w29 = buf_set_u64(b, 161256, 5135305669428004176) in
  let w30 = buf_set_u64(b, 161264, 6868642838000325189) in
  let w31 = buf_set_u64(b, 161272, 6076848343954048324) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 5.
fn w30_pkg_work_4_init_pool_5(b:int) -> int =
  let w0 = buf_set_u64(b, 161280, 5281982727917753409) in
  let w1 = buf_set_u64(b, 161288, 2894203780681043) in
  let w2 = buf_set_u64(b, 161296, 8389754706580808315) in
  let w3 = buf_set_u64(b, 161304, 5294382049697623913) in
  let w4 = buf_set_u64(b, 161312, 5936981759339358830) in
  let w5 = buf_set_u64(b, 161320, 8028074750225049445) in
  let w6 = buf_set_u64(b, 161328, 7593743402445447790) in
  let w7 = buf_set_u64(b, 161336, 7575181448255185012) in
  let w8 = buf_set_u64(b, 161344, 8007510506941477742) in
  let w9 = buf_set_u64(b, 161352, 7021802735250120806) in
  let w10 = buf_set_u64(b, 161360, 2462380923894199395) in
  let w11 = buf_set_u64(b, 161368, 7234316346693023845) in
  let w12 = buf_set_u64(b, 161376, 7161042455678630434) in
  let w13 = buf_set_u64(b, 161384, 3170598057190454644) in
  let w14 = buf_set_u64(b, 161392, 7163369285386335778) in
  let w15 = buf_set_u64(b, 161400, 8879447473025283169) in
  let w16 = buf_set_u64(b, 161408, 2482456962322952994) in
  let w17 = buf_set_u64(b, 161416, 7308332162359501370) in
  let w18 = buf_set_u64(b, 161424, 7234315315833733220) in
  let w19 = buf_set_u64(b, 161432, 7811882119938712064) in
  let w20 = buf_set_u64(b, 161440, 9007263174380319349) in
  let w21 = buf_set_u64(b, 161448, 5791438159120173693) in
  let w22 = buf_set_u64(b, 161456, 5931879525675193409) in
  let w23 = buf_set_u64(b, 161464, 6073208887284092767) in
  let w24 = buf_set_u64(b, 161472, 6148636463004078164) in
  let w25 = buf_set_u64(b, 161480, 6868642838000321874) in
  let w26 = buf_set_u64(b, 161488, 6864692323881995849) in
  let w27 = buf_set_u64(b, 161496, 5638873280209507400) in
  let w28 = buf_set_u64(b, 161504, 6052849256476526153) in
  let w29 = buf_set_u64(b, 161512, 5788344090891670341) in
  let w30 = buf_set_u64(b, 161520, 4995148757454112351) in
  let w31 = buf_set_u64(b, 161528, 6875149868613717855) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 6.
fn w30_pkg_work_4_init_pool_6(b:int) -> int =
  let w0 = buf_set_u64(b, 161536, 4424051534693425506) in
  let w1 = buf_set_u64(b, 161544, 7306643368257069056) in
  let w2 = buf_set_u64(b, 161552, 4428016335135405171) in
  let w3 = buf_set_u64(b, 161560, 4427994409562415104) in
  let w4 = buf_set_u64(b, 161568, 6001413050246251776) in
  let w5 = buf_set_u64(b, 161576, 5714859429142088019) in
  let w6 = buf_set_u64(b, 161584, 6223781451533669204) in
  let w7 = buf_set_u64(b, 161592, 5928144528616016961) in
  let w8 = buf_set_u64(b, 161600, 5281668301935173458) in
  let w9 = buf_set_u64(b, 161608, 6076293021861830468) in
  let w10 = buf_set_u64(b, 161616, 4993442311230734674) in
  let w11 = buf_set_u64(b, 161624, 5928144528833729603) in
  let w12 = buf_set_u64(b, 161632, 5283647422714765138) in
  let w13 = buf_set_u64(b, 161640, 5284219095965716047) in
  let w14 = buf_set_u64(b, 161648, 5931051951328544082) in
  let w15 = buf_set_u64(b, 161656, 6004511405020023365) in
  let w16 = buf_set_u64(b, 161664, 5284202714924929620) in
  let w17 = buf_set_u64(b, 161672, 4920547911384646732) in
  let w18 = buf_set_u64(b, 161680, 5932458230726738432) in
  let w19 = buf_set_u64(b, 161688, 5423254552954490945) in
  let w20 = buf_set_u64(b, 161696, 2305918090816345695) in
  let w21 = buf_set_u64(b, 161704, 17297952455418228) in
  let w22 = buf_set_u64(b, 161712, 17281515749929760) in
  let w23 = buf_set_u64(b, 161720, 5928144748482490912) in
  let w24 = buf_set_u64(b, 161728, 5070864422064643922) in
  let w25 = buf_set_u64(b, 161736, 5931879525675123020) in
  let w26 = buf_set_u64(b, 161744, 5279449452960042847) in
  let w27 = buf_set_u64(b, 161752, 2894203780681811) in
  let w28 = buf_set_u64(b, 161760, 4707479072221057605) in
  let w29 = buf_set_u64(b, 161768, 6071222091313864532) in
  let w30 = buf_set_u64(b, 161776, 6868642838000322627) in
  let w31 = buf_set_u64(b, 161784, 6865532377038606158) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 7.
fn w30_pkg_work_4_init_pool_7(b:int) -> int =
  let w0 = buf_set_u64(b, 161792, 5207098233667668292) in
  let w1 = buf_set_u64(b, 161800, 4702425768100429834) in
  let w2 = buf_set_u64(b, 161808, 4705521941204000580) in
  let w3 = buf_set_u64(b, 161816, 5931879525674862919) in
  let w4 = buf_set_u64(b, 161824, 6864988053922399583) in
  let w5 = buf_set_u64(b, 161832, 2889814190408006) in
  let w6 = buf_set_u64(b, 161840, 6147222585774130516) in
  let w7 = buf_set_u64(b, 161848, 6432337933782435156) in
  let w8 = buf_set_u64(b, 161856, 7166460042653819936) in
  let w9 = buf_set_u64(b, 161864, 7810684314146989416) in
  let w10 = buf_set_u64(b, 161872, 4423495151745064806) in
  let w11 = buf_set_u64(b, 161880, 7381239670448868175) in
  let w12 = buf_set_u64(b, 161888, 8247284400801999983) in
  let w13 = buf_set_u64(b, 161896, 5065499903670248821) in
  let w14 = buf_set_u64(b, 161904, 5715994125360383316) in
  let w15 = buf_set_u64(b, 161912, 5070846812865650510) in
  let w16 = buf_set_u64(b, 161920, 5495890179913435457) in
  let w17 = buf_set_u64(b, 161928, 6001714269203551302) in
  let w18 = buf_set_u64(b, 161936, 5070846752519573071) in
  let w19 = buf_set_u64(b, 161944, 5495890179913435457) in
  let w20 = buf_set_u64(b, 161952, 5711795043191575622) in
  let w21 = buf_set_u64(b, 161960, 4703551612088569411) in
  let w22 = buf_set_u64(b, 161968, 5065499903670242377) in
  let w23 = buf_set_u64(b, 161976, 6075149598573413716) in
  let w24 = buf_set_u64(b, 161984, 5496996590685278020) in
  let w25 = buf_set_u64(b, 161992, 4995695180055248906) in
  let w26 = buf_set_u64(b, 162000, 4993449930369487955) in
  let w27 = buf_set_u64(b, 162008, 2898627278561108) in
  let w28 = buf_set_u64(b, 162016, 6076276550511904083) in
  let w29 = buf_set_u64(b, 162024, 5278577613538739807) in
  let w30 = buf_set_u64(b, 162032, 5426942362259556940) in
  let w31 = buf_set_u64(b, 162040, 4995441180100747079) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 8.
fn w30_pkg_work_4_init_pool_8(b:int) -> int =
  let w0 = buf_set_u64(b, 162048, 5791440362443916876) in
  let w1 = buf_set_u64(b, 162056, 8391736016634073921) in
  let w2 = buf_set_u64(b, 162064, 8030879247146775397) in
  let w3 = buf_set_u64(b, 162072, 7165055622034963822) in
  let w4 = buf_set_u64(b, 162080, 2327040757580259694) in
  let w5 = buf_set_u64(b, 162088, 5709847924351201124) in
  let w6 = buf_set_u64(b, 162096, 8387229093794881611) in
  let w7 = buf_set_u64(b, 162104, 3564157540017852221) in
  let w8 = buf_set_u64(b, 162112, 6004705722381581665) in
  let w9 = buf_set_u64(b, 162120, 7794936146488018753) in
  let w10 = buf_set_u64(b, 162128, 3255293823151272809) in
  let w11 = buf_set_u64(b, 162136, 8391162081330357619) in
  let w12 = buf_set_u64(b, 162144, 2338321961607789600) in
  let w13 = buf_set_u64(b, 162152, 2340781492049372251) in
  let w14 = buf_set_u64(b, 162160, 2334406643789426273) in
  let w15 = buf_set_u64(b, 162168, 8944217503994964540) in
  let w16 = buf_set_u64(b, 162176, 2338603376661326112) in
  let w17 = buf_set_u64(b, 162184, 4332531485567576636) in
  let w18 = buf_set_u64(b, 162192, 3327648020197828966) in
  let w19 = buf_set_u64(b, 162200, 2337207013867551776) in
  let w20 = buf_set_u64(b, 162208, 3346848967830105179) in
  let w21 = buf_set_u64(b, 162216, 7310503812620186484) in
  let w22 = buf_set_u64(b, 162224, 8242762890820482163) in
  let w23 = buf_set_u64(b, 162232, 3255394919517400441) in
  let w24 = buf_set_u64(b, 162240, 3268241540059068517) in
  let w25 = buf_set_u64(b, 162248, 7166460042653819949) in
  let w26 = buf_set_u64(b, 162256, 2332099708758015336) in
  let w27 = buf_set_u64(b, 162264, 7510443367565893756) in
  let w28 = buf_set_u64(b, 162272, 8244230935427445876) in
  let w29 = buf_set_u64(b, 162280, 8390047098057007197) in
  let w30 = buf_set_u64(b, 162288, 7375524481792636019) in
  let w31 = buf_set_u64(b, 162296, 2340781492066017644) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 9.
fn w30_pkg_work_4_init_pool_9(b:int) -> int =
  let w0 = buf_set_u64(b, 162304, 7021802808247545698) in
  let w1 = buf_set_u64(b, 162312, 2336070118915914352) in
  let w2 = buf_set_u64(b, 162320, 746880001066690139) in
  let w3 = buf_set_u64(b, 162328, 4705770538307568896) in
  let w4 = buf_set_u64(b, 162336, 5139242002224404812) in
  let w5 = buf_set_u64(b, 162344, 6151726129309813331) in
  let w6 = buf_set_u64(b, 162352, 4854685060228336462) in
  let w7 = buf_set_u64(b, 162360, 7596496342764635213) in
  let w8 = buf_set_u64(b, 162368, 31644380183950451) in
  let w9 = buf_set_u64(b, 162376, 7205883014652898605) in
  let w10 = buf_set_u64(b, 162384, 7809644591735595887) in
  let w11 = buf_set_u64(b, 162392, 7021232116816247417) in
  let w12 = buf_set_u64(b, 162400, 31364004651758691) in
  let w13 = buf_set_u64(b, 162408, 8391446605969188212) in
  let w14 = buf_set_u64(b, 162416, 8391178552680251504) in
  let w15 = buf_set_u64(b, 162424, 8390047097519366514) in
  let w16 = buf_set_u64(b, 162432, 7521920056984499315) in
  let w17 = buf_set_u64(b, 162440, 8391162079619015525) in
  let w18 = buf_set_u64(b, 162448, 7306934683318430976) in
  let w19 = buf_set_u64(b, 162456, 8245937480766652532) in
  let w20 = buf_set_u64(b, 162464, 7599372962292891749) in
  let w21 = buf_set_u64(b, 162472, 8011108792038025587) in
  let w22 = buf_set_u64(b, 162480, 7594244849863259253) in
  let w23 = buf_set_u64(b, 162488, 7162263158347595890) in
  let w24 = buf_set_u64(b, 162496, 8227365626489679104) in
  let w25 = buf_set_u64(b, 162504, 8316288332107640437) in
  let w26 = buf_set_u64(b, 162512, 2450025715844014448) in
  let w27 = buf_set_u64(b, 162520, 2478497625429732969) in
  let w28 = buf_set_u64(b, 162528, 7811898643973349888) in
  let w29 = buf_set_u64(b, 162536, 7957695015408333413) in
  let w30 = buf_set_u64(b, 162544, 8247338198263407219) in
  let w31 = buf_set_u64(b, 162552, 7954801700793181545) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static pool string chunk 10.
fn w30_pkg_work_4_init_pool_10(b:int) -> int =
  let w0 = buf_set_u64(b, 162560, 7809630981555057268) in
  let w1 = buf_set_u64(b, 162568, 6998643438096969313) in
  let w2 = buf_set_u64(b, 162576, 500069396333) in
  (w0 + w1 + w2) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext pool string chunk 0.
fn w30_pkg_work_4_init_ext_pool_0(b:int) -> int =
  let w0 = buf_set_u64(b, 163840, 8028074745930329389) in
  let w1 = buf_set_u64(b, 163848, 110) in
  let w2 = buf_set_u64(b, 163856, 31084746137298294) in
  let w3 = buf_set_u64(b, 163864, 11202049945136) in
  let w4 = buf_set_u64(b, 163872, 123610860105005) in
  let w5 = buf_set_u64(b, 163880, 1886152040) in
  let w6 = buf_set_u64(b, 163888, 26669) in
  let w7 = buf_set_u64(b, 163896, 30253) in
  let w8 = buf_set_u64(b, 163904, 7146479742956626286) in
  let w9 = buf_set_u64(b, 163912, 1801676136) in
  let w10 = buf_set_u64(b, 163920, 12777933201760622) in
  let w11 = buf_set_u64(b, 163928, 1802661751) in
  let w12 = buf_set_u64(b, 163936, 8028075858443859557) in
  let w13 = buf_set_u64(b, 163944, 110) in
  let w14 = buf_set_u64(b, 163952, 8028075772644649325) in
  let w15 = buf_set_u64(b, 163960, 11630) in
  let w16 = buf_set_u64(b, 163968, 2322261253009919557) in
  let w17 = buf_set_u64(b, 163976, 2335225762885431150) in
  let w18 = buf_set_u64(b, 163984, 2338053341489949030) in
  let w19 = buf_set_u64(b, 163992, 8245937412991248740) in
  let w20 = buf_set_u64(b, 164000, 2336916790226988153) in
  let w21 = buf_set_u64(b, 164008, 39) in
  let w22 = buf_set_u64(b, 164016, 2599) in
  let w23 = buf_set_u64(b, 164024, 8247280737127965307) in
  let w24 = buf_set_u64(b, 164032, 7885080994161386869) in
  let w25 = buf_set_u64(b, 164040, 7020586502197636705) in
  let w26 = buf_set_u64(b, 164048, 7307199442035566964) in
  let w27 = buf_set_u64(b, 164056, 8392847279490493283) in
  let w28 = buf_set_u64(b, 164064, 975336293) in
  let w29 = buf_set_u64(b, 164072, 3918467535517131308) in
  let w30 = buf_set_u64(b, 164080, 574235188) in
  let w31 = buf_set_u64(b, 164088, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 1.
fn w30_pkg_work_4_init_ext_pool_1(b:int) -> int =
  let w0 = buf_set_u64(b, 164096, 7018360988809241211) in
  let w1 = buf_set_u64(b, 164104, 8246765065116939116) in
  let w2 = buf_set_u64(b, 164112, 6147222323341718127) in
  let w3 = buf_set_u64(b, 164120, 5279430722793194836) in
  let w4 = buf_set_u64(b, 164128, 6864983707382400846) in
  let w5 = buf_set_u64(b, 164136, 2469464948024956242) in
  let w6 = buf_set_u64(b, 164144, 7953758733700637228) in
  let w7 = buf_set_u64(b, 164152, 574235236) in
  let w8 = buf_set_u64(b, 164160, 687394) in
  let w9 = buf_set_u64(b, 164168, 7022364309382498939) in
  let w10 = buf_set_u64(b, 164176, 6999192204945356148) in
  let w11 = buf_set_u64(b, 164184, 2478217237130404718) in
  let w12 = buf_set_u64(b, 164192, 7164770856388790828) in
  let w13 = buf_set_u64(b, 164200, 755232796572807016) in
  let w14 = buf_set_u64(b, 164208, 8531350560016703520) in
  let w15 = buf_set_u64(b, 164216, 2322206415573840745) in
  let w16 = buf_set_u64(b, 164224, 2314885530450147121) in
  let w17 = buf_set_u64(b, 164232, 7598819836007117602) in
  let w18 = buf_set_u64(b, 164240, 2322206389870610531) in
  let w19 = buf_set_u64(b, 164248, 7364904256046195234) in
  let w20 = buf_set_u64(b, 164256, 7377233963919684151) in
  let w21 = buf_set_u64(b, 164264, 3472663867139843385) in
  let w22 = buf_set_u64(b, 164272, 3618986882432710710) in
  let w23 = buf_set_u64(b, 164280, 3978701805922051634) in
  let w24 = buf_set_u64(b, 164288, 3832625075395506789) in
  let w25 = buf_set_u64(b, 164296, 7018406355625468467) in
  let w26 = buf_set_u64(b, 164304, 3905011441411895862) in
  let w27 = buf_set_u64(b, 164312, 2314885530450141795) in
  let w28 = buf_set_u64(b, 164320, 5216420091136406050) in
  let w29 = buf_set_u64(b, 164328, 3972773255351661409) in
  let w30 = buf_set_u64(b, 164336, 3832952940367262517) in
  let w31 = buf_set_u64(b, 164344, 7306588341169174323) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 2.
fn w30_pkg_work_4_init_ext_pool_2(b:int) -> int =
  let w0 = buf_set_u64(b, 164352, 7017227486722734385) in
  let w1 = buf_set_u64(b, 164360, 3762812688514115125) in
  let w2 = buf_set_u64(b, 164368, 7149857175532352357) in
  let w3 = buf_set_u64(b, 164376, 3618700781826500144) in
  let w4 = buf_set_u64(b, 164384, 7306587051907036976) in
  let w5 = buf_set_u64(b, 164392, 2477604752278643555) in
  let w6 = buf_set_u64(b, 164400, 7431537657464752684) in
  let w7 = buf_set_u64(b, 164408, 4189037500152770149) in
  let w8 = buf_set_u64(b, 164416, 3689355398994076192) in
  let w9 = buf_set_u64(b, 164424, 3832671461146047331) in
  let w10 = buf_set_u64(b, 164432, 4121415305721688116) in
  let w11 = buf_set_u64(b, 164440, 3833460919051301217) in
  let w12 = buf_set_u64(b, 164448, 7148117726609236785) in
  let w13 = buf_set_u64(b, 164456, 7293634788503664994) in
  let w14 = buf_set_u64(b, 164464, 7306072687358731833) in
  let w15 = buf_set_u64(b, 164472, 3474352515203938614) in
  let w16 = buf_set_u64(b, 164480, 755795634449180210) in
  let w17 = buf_set_u64(b, 164488, 2685) in
  let w18 = buf_set_u64(b, 164496, 7431003592361866069) in
  let w19 = buf_set_u64(b, 164504, 8583972371808071027) in
  let w20 = buf_set_u64(b, 164512, 7164771101206868591) in
  let w21 = buf_set_u64(b, 164520, 8386112020498509672) in
  let w22 = buf_set_u64(b, 164528, 7309469113275675509) in
  let w23 = buf_set_u64(b, 164536, 8030040672905753699) in
  let w24 = buf_set_u64(b, 164544, 7307502048469869939) in
  let w25 = buf_set_u64(b, 164552, 8317990652099132535) in
  let w26 = buf_set_u64(b, 164560, 8462656716635397477) in
  let w27 = buf_set_u64(b, 164568, 7957705966470067045) in
  let w28 = buf_set_u64(b, 164576, 8315650954453921148) in
  let w29 = buf_set_u64(b, 164584, 7020584488965989165) in
  let w30 = buf_set_u64(b, 164592, 7094703426805066100) in
  let w31 = buf_set_u64(b, 164600, 8386105185662167405) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 3.
fn w30_pkg_work_4_init_ext_pool_3(b:int) -> int =
  let w0 = buf_set_u64(b, 164608, 7310021024155006569) in
  let w1 = buf_set_u64(b, 164616, 4332531532862288995) in
  let w2 = buf_set_u64(b, 164624, 3347427302642378098) in
  let w3 = buf_set_u64(b, 164632, 2323344470221747050) in
  let w4 = buf_set_u64(b, 164640, 7311150271012089179) in
  let w5 = buf_set_u64(b, 164648, 7961360787260383346) in
  let w6 = buf_set_u64(b, 164656, 3709414018313188449) in
  let w7 = buf_set_u64(b, 164664, 8031718230170738781) in
  let w8 = buf_set_u64(b, 164672, 8299411113103357292) in
  let w9 = buf_set_u64(b, 164680, 8244230683182133108) in
  let w10 = buf_set_u64(b, 164688, 2332153714450916197) in
  let w11 = buf_set_u64(b, 164696, 7809651190461705563) in
  let w12 = buf_set_u64(b, 164704, 7162256579379619695) in
  let w13 = buf_set_u64(b, 164712, 2340781492167405428) in
  let w14 = buf_set_u64(b, 164720, 7146479742956626286) in
  let w15 = buf_set_u64(b, 164728, 2334385722887663215) in
  let w16 = buf_set_u64(b, 164736, 3271150899650719292) in
  let w17 = buf_set_u64(b, 164744, 8245937412991248740) in
  let w18 = buf_set_u64(b, 164752, 8462656716635389561) in
  let w19 = buf_set_u64(b, 164760, 7957705966470067045) in
  let w20 = buf_set_u64(b, 164768, 3255358300220173692) in
  let w21 = buf_set_u64(b, 164776, 6998719601037832051) in
  let w22 = buf_set_u64(b, 164784, 7598805598442845301) in
  let w23 = buf_set_u64(b, 164792, 6566350732385871222) in
  let w24 = buf_set_u64(b, 164800, 8391732706658299181) in
  let w25 = buf_set_u64(b, 164808, 8245937480770940777) in
  let w26 = buf_set_u64(b, 164816, 8386658473162842213) in
  let w27 = buf_set_u64(b, 164824, 3255358300224057967) in
  let w28 = buf_set_u64(b, 164832, 2334957443097059683) in
  let w29 = buf_set_u64(b, 164840, 8245937412991248740) in
  let w30 = buf_set_u64(b, 164848, 8386105066941078905) in
  let w31 = buf_set_u64(b, 164856, 8103229620333409897) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 4.
fn w30_pkg_work_4_init_ext_pool_4(b:int) -> int =
  let w0 = buf_set_u64(b, 164864, 4332595287289326637) in
  let w1 = buf_set_u64(b, 164872, 3346848989305528680) in
  let w2 = buf_set_u64(b, 164880, 8389754464751219559) in
  let w3 = buf_set_u64(b, 164888, 7311705303949408626) in
  let w4 = buf_set_u64(b, 164896, 4496118972796925283) in
  let w5 = buf_set_u64(b, 164904, 7598822094082497312) in
  let w6 = buf_set_u64(b, 164912, 8390328409824390767) in
  let w7 = buf_set_u64(b, 164920, 8030879308269383529) in
  let w8 = buf_set_u64(b, 164928, 7020584586608197230) in
  let w9 = buf_set_u64(b, 164936, 8391446549883152756) in
  let w10 = buf_set_u64(b, 164944, 3276497845987585392) in
  let w11 = buf_set_u64(b, 164952, 7510913924148324451) in
  let w12 = buf_set_u64(b, 164960, 7435005814771052129) in
  let w13 = buf_set_u64(b, 164968, 8247338198701719155) in
  let w14 = buf_set_u64(b, 164976, 7162263158598418041) in
  let w15 = buf_set_u64(b, 164984, 2323405973951181941) in
  let w16 = buf_set_u64(b, 164992, 8028075837015010651) in
  let w17 = buf_set_u64(b, 165000, 7598822094333309806) in
  let w18 = buf_set_u64(b, 165008, 7957705966470000239) in
  let w19 = buf_set_u64(b, 165016, 8386105066941078846) in
  let w20 = buf_set_u64(b, 165024, 7020097460226061929) in
  let w21 = buf_set_u64(b, 165032, 8244170566675687796) in
  let w22 = buf_set_u64(b, 165040, 3345160105270000672) in
  let w23 = buf_set_u64(b, 165048, 8316509631407813479) in
  let w24 = buf_set_u64(b, 165056, 7020584586606177903) in
  let w25 = buf_set_u64(b, 165064, 7810774668045347188) in
  let w26 = buf_set_u64(b, 165072, 7578840666087191649) in
  let w27 = buf_set_u64(b, 165080, 7237123231217641838) in
  let w28 = buf_set_u64(b, 165088, 8245859416414252133) in
  let w29 = buf_set_u64(b, 165096, 4332531485567576621) in
  let w30 = buf_set_u64(b, 165104, 8245937412991248740) in
  let w31 = buf_set_u64(b, 165112, 8388357179213627001) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 5.
fn w30_pkg_work_4_init_ext_pool_5(b:int) -> int =
  let w0 = buf_set_u64(b, 165120, 7957705966469538153) in
  let w1 = buf_set_u64(b, 165128, 7598805596900171838) in
  let w2 = buf_set_u64(b, 165136, 8386103164103648630) in
  let w3 = buf_set_u64(b, 165144, 7307199442269925225) in
  let w4 = buf_set_u64(b, 165152, 2338615505632389987) in
  let w5 = buf_set_u64(b, 165160, 7434999217567788348) in
  let w6 = buf_set_u64(b, 165168, 8030879303957687667) in
  let w7 = buf_set_u64(b, 165176, 7310021024402128494) in
  let w8 = buf_set_u64(b, 165184, 8944217551289676899) in
  let w9 = buf_set_u64(b, 165192, 3271150899650719264) in
  let w10 = buf_set_u64(b, 165200, 4332588637589893217) in
  let w11 = buf_set_u64(b, 165208, 8315666280055336813) in
  let w12 = buf_set_u64(b, 165216, 7957705966453157677) in
  let w13 = buf_set_u64(b, 165224, 7598805596900171838) in
  let w14 = buf_set_u64(b, 165232, 8371470910320633206) in
  let w15 = buf_set_u64(b, 165240, 2336349433541522021) in
  let w16 = buf_set_u64(b, 165248, 7434999217567788348) in
  let w17 = buf_set_u64(b, 165256, 8030879303957687667) in
  let w18 = buf_set_u64(b, 165264, 7022344802110815854) in
  let w19 = buf_set_u64(b, 165272, 3268241406949548386) in
  let w20 = buf_set_u64(b, 165280, 2338042715858498349) in
  let w21 = buf_set_u64(b, 165288, 2340781491831529838) in
  let w22 = buf_set_u64(b, 165296, 7002364554880770414) in
  let w23 = buf_set_u64(b, 165304, 8388925610217271408) in
  let w24 = buf_set_u64(b, 165312, 7306087010452664431) in
  let w25 = buf_set_u64(b, 165320, 3274802120052125292) in
  let w26 = buf_set_u64(b, 165328, 7222683354908291946) in
  let w27 = buf_set_u64(b, 165336, 4496126665098884193) in
  let w28 = buf_set_u64(b, 165344, 8533317934430116640) in
  let w29 = buf_set_u64(b, 165352, 6729905483401949797) in
  let w30 = buf_set_u64(b, 165360, 8532478930838387744) in
  let w31 = buf_set_u64(b, 165368, 7021724729969028453) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 6.
fn w30_pkg_work_4_init_ext_pool_6(b:int) -> int =
  let w0 = buf_set_u64(b, 165376, 8029139820727334003) in
  let w1 = buf_set_u64(b, 165384, 8011186199159661924) in
  let w2 = buf_set_u64(b, 165392, 2323415882726518130) in
  let w3 = buf_set_u64(b, 165400, 8314034557806535740) in
  let w4 = buf_set_u64(b, 165408, 7954873663400984165) in
  let w5 = buf_set_u64(b, 165416, 8015316889157315941) in
  let w6 = buf_set_u64(b, 165424, 7957911619285054581) in
  let w7 = buf_set_u64(b, 165432, 7599592569036619367) in
  let w8 = buf_set_u64(b, 165440, 6566350846838731876) in
  let w9 = buf_set_u64(b, 165448, 8388068008348101933) in
  let w10 = buf_set_u64(b, 165456, 7074360459077176864) in
  let w11 = buf_set_u64(b, 165464, 7959390453599265633) in
  let w12 = buf_set_u64(b, 165472, 2972701494170755172) in
  let w13 = buf_set_u64(b, 165480, 7598805596900171869) in
  let w14 = buf_set_u64(b, 165488, 7146491811675858294) in
  let w15 = buf_set_u64(b, 165496, 7956012745355388264) in
  let w16 = buf_set_u64(b, 165504, 7810759558480797812) in
  let w17 = buf_set_u64(b, 165512, 7650897163801814830) in
  let w18 = buf_set_u64(b, 165520, 7594260980837543795) in
  let w19 = buf_set_u64(b, 165528, 4501755125553128818) in
  let w20 = buf_set_u64(b, 165536, 8386112019168582432) in
  let w21 = buf_set_u64(b, 165544, 7954882391399607653) in
  let w22 = buf_set_u64(b, 165552, 2332131668434100324) in
  let w23 = buf_set_u64(b, 165560, 7311146993654308988) in
  let w24 = buf_set_u64(b, 165568, 7307199442219721005) in
  let w25 = buf_set_u64(b, 165576, 3275364228125453155) in
  let w26 = buf_set_u64(b, 165584, 7871201954719167857) in
  let w27 = buf_set_u64(b, 165592, 3275074803113223279) in
  let w28 = buf_set_u64(b, 165600, 4498655619282989679) in
  let w29 = buf_set_u64(b, 165608, 8386658473162849312) in
  let w30 = buf_set_u64(b, 165616, 7309971254360502895) in
  let w31 = buf_set_u64(b, 165624, 8316510739580155249) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 7.
fn w30_pkg_work_4_init_ext_pool_7(b:int) -> int =
  let w0 = buf_set_u64(b, 165632, 7020584586606177903) in
  let w1 = buf_set_u64(b, 165640, 8102082577243203956) in
  let w2 = buf_set_u64(b, 165648, 7871201933093923117) in
  let w3 = buf_set_u64(b, 165656, 3275074803113223279) in
  let w4 = buf_set_u64(b, 165664, 4498655619282989679) in
  let w5 = buf_set_u64(b, 165672, 7017278321874713632) in
  let w6 = buf_set_u64(b, 165680, 8391116892802016627) in
  let w7 = buf_set_u64(b, 165688, 7957705966469084257) in
  let w8 = buf_set_u64(b, 165696, 8391100203546991934) in
  let w9 = buf_set_u64(b, 165704, 7738135659048957025) in
  let w10 = buf_set_u64(b, 165712, 7306371813563723365) in
  let w11 = buf_set_u64(b, 165720, 8030604424891801693) in
  let w12 = buf_set_u64(b, 165728, 7307199665335527023) in
  let w13 = buf_set_u64(b, 165736, 7310575256332300320) in
  let w14 = buf_set_u64(b, 165744, 8031153322870793261) in
  let w15 = buf_set_u64(b, 165752, 8299339557721962866) in
  let w16 = buf_set_u64(b, 165760, 8458077250879122543) in
  let w17 = buf_set_u64(b, 165768, 8532478930844413812) in
  let w18 = buf_set_u64(b, 165776, 2340781490993527909) in
  let w19 = buf_set_u64(b, 165784, 7002364554880770414) in
  let w20 = buf_set_u64(b, 165792, 7311156825132200048) in
  let w21 = buf_set_u64(b, 165800, 3345160105270000672) in
  let w22 = buf_set_u64(b, 165808, 8316509631407813479) in
  let w23 = buf_set_u64(b, 165816, 8386094190542351983) in
  let w24 = buf_set_u64(b, 165824, 4332531446978798177) in
  let w25 = buf_set_u64(b, 165832, 3268241407201144688) in
  let w26 = buf_set_u64(b, 165840, 7957695011148363309) in
  let w27 = buf_set_u64(b, 165848, 7290533241190966373) in
  let w28 = buf_set_u64(b, 165856, 7957695015494119286) in
  let w29 = buf_set_u64(b, 165864, 7453010364987436333) in
  let w30 = buf_set_u64(b, 165872, 7453010364987436320) in
  let w31 = buf_set_u64(b, 165880, 6566350985603803694) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 8.
fn w30_pkg_work_4_init_ext_pool_8(b:int) -> int =
  let w0 = buf_set_u64(b, 165888, 3271148666268888365) in
  let w1 = buf_set_u64(b, 165896, 2334111888757186914) in
  let w2 = buf_set_u64(b, 165904, 3268241540092621428) in
  let w3 = buf_set_u64(b, 165912, 8030036210248868653) in
  let w4 = buf_set_u64(b, 165920, 7308057365108256361) in
  let w5 = buf_set_u64(b, 165928, 3345723085288644718) in
  let w6 = buf_set_u64(b, 165936, 3268241540244271978) in
  let w7 = buf_set_u64(b, 165944, 7146480812504018989) in
  let w8 = buf_set_u64(b, 165952, 7598258805770052449) in
  let w9 = buf_set_u64(b, 165960, 8244230739016835446) in
  let w10 = buf_set_u64(b, 165968, 2332153714450916197) in
  let w11 = buf_set_u64(b, 165976, 7311150271012089179) in
  let w12 = buf_set_u64(b, 165984, 7961360787260383346) in
  let w13 = buf_set_u64(b, 165992, 3709414018313188449) in
  let w14 = buf_set_u64(b, 166000, 7598805596900171869) in
  let w15 = buf_set_u64(b, 166008, 7310575247905613174) in
  let w16 = buf_set_u64(b, 166016, 4332580916177691437) in
  let w17 = buf_set_u64(b, 166024, 8315666280055336813) in
  let w18 = buf_set_u64(b, 166032, 7957705966453157677) in
  let w19 = buf_set_u64(b, 166040, 8030604424891801662) in
  let w20 = buf_set_u64(b, 166048, 7307199665335527023) in
  let w21 = buf_set_u64(b, 166056, 7310575256332300320) in
  let w22 = buf_set_u64(b, 166064, 8031153322870793261) in
  let w23 = buf_set_u64(b, 166072, 8299339557721962866) in
  let w24 = buf_set_u64(b, 166080, 8458077250879122543) in
  let w25 = buf_set_u64(b, 166088, 8532478930844413812) in
  let w26 = buf_set_u64(b, 166096, 2340781490993527909) in
  let w27 = buf_set_u64(b, 166104, 8299401247563473262) in
  let w28 = buf_set_u64(b, 166112, 7959393455748440436) in
  let w29 = buf_set_u64(b, 166120, 3345160105270000672) in
  let w30 = buf_set_u64(b, 166128, 8316509631407813479) in
  let w31 = buf_set_u64(b, 166136, 7022364421053640303) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 9.
fn w30_pkg_work_4_init_ext_pool_9(b:int) -> int =
  let w0 = buf_set_u64(b, 166144, 4498655619283051892) in
  let w1 = buf_set_u64(b, 166152, 8386109761144175648) in
  let w2 = buf_set_u64(b, 166160, 8241934902248763241) in
  let w3 = buf_set_u64(b, 166168, 3347146965563307367) in
  let w4 = buf_set_u64(b, 166176, 2340781358838674282) in
  let w5 = buf_set_u64(b, 166184, 8299401247563473262) in
  let w6 = buf_set_u64(b, 166192, 7597125265117176180) in
  let w7 = buf_set_u64(b, 166200, 7810759558480797812) in
  let w8 = buf_set_u64(b, 166208, 7650897163801814830) in
  let w9 = buf_set_u64(b, 166216, 7594260980837543795) in
  let w10 = buf_set_u64(b, 166224, 3276776026908353906) in
  let w11 = buf_set_u64(b, 166232, 7089075250099221103) in
  let w12 = buf_set_u64(b, 166240, 8303612007008269153) in
  let w13 = buf_set_u64(b, 166248, 8030879308034892148) in
  let w14 = buf_set_u64(b, 166256, 8299339557721947758) in
  let w15 = buf_set_u64(b, 166264, 7161112829610975604) in
  let w16 = buf_set_u64(b, 166272, 7310032827648468331) in
  let w17 = buf_set_u64(b, 166280, 8386105066941078885) in
  let w18 = buf_set_u64(b, 166288, 8386112019172259433) in
  let w19 = buf_set_u64(b, 166296, 7311150271066090853) in
  let w20 = buf_set_u64(b, 166304, 8387223622006357024) in
  let w21 = buf_set_u64(b, 166312, 2323413640502275373) in
  let w22 = buf_set_u64(b, 166320, 3271130047602193212) in
  let w23 = buf_set_u64(b, 166328, 4332531476808888173) in
  let w24 = buf_set_u64(b, 166336, 8299401166110158707) in
  let w25 = buf_set_u64(b, 166344, 7222683354757492596) in
  let w26 = buf_set_u64(b, 166352, 7598805598124405605) in
  let w27 = buf_set_u64(b, 166360, 7866993993492360815) in
  let w28 = buf_set_u64(b, 166368, 7863398673301925985) in
  let w29 = buf_set_u64(b, 166376, 7651166540862091361) in
  let w30 = buf_set_u64(b, 166384, 3255358300223336307) in
  let w31 = buf_set_u64(b, 166392, 6734963271388197488) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 10.
fn w30_pkg_work_4_init_ext_pool_10(b:int) -> int =
  let w0 = buf_set_u64(b, 166400, 8247620833068800800) in
  let w1 = buf_set_u64(b, 166408, 7310575247905613155) in
  let w2 = buf_set_u64(b, 166416, 7236833163134198317) in
  let w3 = buf_set_u64(b, 166424, 6566350946781262880) in
  let w4 = buf_set_u64(b, 166432, 3271148666268888365) in
  let w5 = buf_set_u64(b, 166440, 2334111888757186914) in
  let w6 = buf_set_u64(b, 166448, 8386105461696721524) in
  let w7 = buf_set_u64(b, 166456, 3255358300222748265) in
  let w8 = buf_set_u64(b, 166464, 7234316346693023845) in
  let w9 = buf_set_u64(b, 166472, 8028074707559739949) in
  let w10 = buf_set_u64(b, 166480, 3255358300223316078) in
  let w11 = buf_set_u64(b, 166488, 7234316346693023845) in
  let w12 = buf_set_u64(b, 166496, 7506767704422118189) in
  let w13 = buf_set_u64(b, 166504, 7526466502114440033) in
  let w14 = buf_set_u64(b, 166512, 7813590516382769245) in
  let w15 = buf_set_u64(b, 166520, 8031173095525082486) in
  let w16 = buf_set_u64(b, 166528, 8963700828647026300) in
  let w17 = buf_set_u64(b, 166536, 7020584586608194426) in
  let w18 = buf_set_u64(b, 166544, 7022364357790427508) in
  let w19 = buf_set_u64(b, 166552, 7021788471524943220) in
  let w20 = buf_set_u64(b, 166560, 7306087010452661620) in
  let w21 = buf_set_u64(b, 166568, 3274802120052125292) in
  let w22 = buf_set_u64(b, 166576, 8303547265477210986) in
  let w23 = buf_set_u64(b, 166584, 8391100444204758383) in
  let w24 = buf_set_u64(b, 166592, 7306030604685242991) in
  let w25 = buf_set_u64(b, 166600, 8028075772577674355) in
  let w26 = buf_set_u64(b, 166608, 8386658473162845550) in
  let w27 = buf_set_u64(b, 166616, 3255358299703964271) in
  let w28 = buf_set_u64(b, 166624, 7017221083164144755) in
  let w29 = buf_set_u64(b, 166632, 8247252433343179619) in
  let w30 = buf_set_u64(b, 166640, 7020584586608207205) in
  let w31 = buf_set_u64(b, 166648, 7022364357790427508) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 11.
fn w30_pkg_work_4_init_ext_pool_11(b:int) -> int =
  let w0 = buf_set_u64(b, 166656, 7738140083767567732) in
  let w1 = buf_set_u64(b, 166664, 7871201933177483120) in
  let w2 = buf_set_u64(b, 166672, 3275074803113223279) in
  let w3 = buf_set_u64(b, 166680, 4498655619282989679) in
  let w4 = buf_set_u64(b, 166688, 8386658473162849312) in
  let w5 = buf_set_u64(b, 166696, 3255358299703964271) in
  let w6 = buf_set_u64(b, 166704, 7017221083164144755) in
  let w7 = buf_set_u64(b, 166712, 8247252433343179619) in
  let w8 = buf_set_u64(b, 166720, 7020584586608207205) in
  let w9 = buf_set_u64(b, 166728, 7022364357790427508) in
  let w10 = buf_set_u64(b, 166736, 7308908379637638516) in
  let w11 = buf_set_u64(b, 166744, 3345160105270000672) in
  let w12 = buf_set_u64(b, 166752, 8316509631407813479) in
  let w13 = buf_set_u64(b, 166760, 8244230802280181359) in
  let w14 = buf_set_u64(b, 166768, 2323427990172885861) in
  let w15 = buf_set_u64(b, 166776, 8227360133465335356) in
  let w16 = buf_set_u64(b, 166784, 3270850754266625125) in
  let w17 = buf_set_u64(b, 166792, 7957695010998478194) in
  let w18 = buf_set_u64(b, 166800, 7598805596900171838) in
  let w19 = buf_set_u64(b, 166808, 7310575247905613174) in
  let w20 = buf_set_u64(b, 166816, 2338341774247097133) in
  let w21 = buf_set_u64(b, 166824, 7434999217567788348) in
  let w22 = buf_set_u64(b, 166832, 8030879303957687667) in
  let w23 = buf_set_u64(b, 166840, 7022344802110815854) in
  let w24 = buf_set_u64(b, 166848, 3268241406949548386) in
  let w25 = buf_set_u64(b, 166856, 7074422140194550573) in
  let w26 = buf_set_u64(b, 166864, 8367798532965098337) in
  let w27 = buf_set_u64(b, 166872, 7935479021874537842) in
  let w28 = buf_set_u64(b, 166880, 8391100444522935393) in
  let w29 = buf_set_u64(b, 166888, 8531350895246799969) in
  let w30 = buf_set_u64(b, 166896, 7237123231217837417) in
  let w31 = buf_set_u64(b, 166904, 8245859416414252133) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 12.
fn w30_pkg_work_4_init_ext_pool_12(b:int) -> int =
  let w0 = buf_set_u64(b, 166912, 4332531485567576621) in
  let w1 = buf_set_u64(b, 166920, 7310293695322153316) in
  let w2 = buf_set_u64(b, 166928, 7310874250628046910) in
  let w3 = buf_set_u64(b, 166936, 4498655619283055731) in
  let w4 = buf_set_u64(b, 166944, 8386112019168582432) in
  let w5 = buf_set_u64(b, 166952, 7954882391399607653) in
  let w6 = buf_set_u64(b, 166960, 2332131668434100324) in
  let w7 = buf_set_u64(b, 166968, 7311146993654308988) in
  let w8 = buf_set_u64(b, 166976, 7002364546156622637) in
  let w9 = buf_set_u64(b, 166984, 8029139820845232240) in
  let w10 = buf_set_u64(b, 166992, 8011186199159661924) in
  let w11 = buf_set_u64(b, 167000, 2323415882726518130) in
  let w12 = buf_set_u64(b, 167008, 8314034557806535740) in
  let w13 = buf_set_u64(b, 167016, 8462656716115295845) in
  let w14 = buf_set_u64(b, 167024, 7957705966470067045) in
  let w15 = buf_set_u64(b, 167032, 7022364356849115198) in
  let w16 = buf_set_u64(b, 167040, 7308044090248881524) in
  let w17 = buf_set_u64(b, 167048, 6729896760424031342) in
  let w18 = buf_set_u64(b, 167056, 8532478930838387744) in
  let w19 = buf_set_u64(b, 167064, 3271146527375175013) in
  let w20 = buf_set_u64(b, 167072, 7594260981743185513) in
  let w21 = buf_set_u64(b, 167080, 3276776026908353906) in
  let w22 = buf_set_u64(b, 167088, 7089075250099221103) in
  let w23 = buf_set_u64(b, 167096, 8303612007008269153) in
  let w24 = buf_set_u64(b, 167104, 8315666249957930351) in
  let w25 = buf_set_u64(b, 167112, 7957705966453157677) in
  let w26 = buf_set_u64(b, 167120, 7021788212756160574) in
  let w27 = buf_set_u64(b, 167128, 6733560035629885552) in
  let w28 = buf_set_u64(b, 167136, 7598805596900171869) in
  let w29 = buf_set_u64(b, 167144, 7310027691114980726) in
  let w30 = buf_set_u64(b, 167152, 7943259527131851053) in
  let w31 = buf_set_u64(b, 167160, 7594244785455068257) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 13.
fn w30_pkg_work_4_init_ext_pool_13(b:int) -> int =
  let w0 = buf_set_u64(b, 167168, 4501755125553128818) in
  let w1 = buf_set_u64(b, 167176, 7522819410548829472) in
  let w2 = buf_set_u64(b, 167184, 7020584586609718127) in
  let w3 = buf_set_u64(b, 167192, 8031170674321418612) in
  let w4 = buf_set_u64(b, 167200, 7021788471524943218) in
  let w5 = buf_set_u64(b, 167208, 8247620833319609716) in
  let w6 = buf_set_u64(b, 167216, 7310027691114980707) in
  let w7 = buf_set_u64(b, 167224, 7598825350591422526) in
  let w8 = buf_set_u64(b, 167232, 7218547202534433134) in
  let w9 = buf_set_u64(b, 167240, 8751179571608777321) in
  let w10 = buf_set_u64(b, 167248, 7598805596900171838) in
  let w11 = buf_set_u64(b, 167256, 7310027691114980726) in
  let w12 = buf_set_u64(b, 167264, 2338619929466004781) in
  let w13 = buf_set_u64(b, 167272, 8314034557806535740) in
  let w14 = buf_set_u64(b, 167280, 7599372963063807589) in
  let w15 = buf_set_u64(b, 167288, 2340781491982657907) in
  let w16 = buf_set_u64(b, 167296, 8299401247563473262) in
  let w17 = buf_set_u64(b, 167304, 8104338775103139700) in
  let w18 = buf_set_u64(b, 167312, 8386094190545891951) in
  let w19 = buf_set_u64(b, 167320, 3251667536409879137) in
  let w20 = buf_set_u64(b, 167328, 8315171538461486381) in
  let w21 = buf_set_u64(b, 167336, 7305808869231647520) in
  let w22 = buf_set_u64(b, 167344, 8531350804835297070) in
  let w23 = buf_set_u64(b, 167352, 7087294097285280617) in
  let w24 = buf_set_u64(b, 167360, 7599372962296591201) in
  let w25 = buf_set_u64(b, 167368, 2332122837913921907) in
  let w26 = buf_set_u64(b, 167376, 8029123382512611112) in
  let w27 = buf_set_u64(b, 167384, 8240215623199389028) in
  let w28 = buf_set_u64(b, 167392, 6732440991664010853) in
  let w29 = buf_set_u64(b, 167400, 7598805596900171817) in
  let w30 = buf_set_u64(b, 167408, 7310027691114980726) in
  let w31 = buf_set_u64(b, 167416, 4332589785218839341) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 14.
fn w30_pkg_work_4_init_ext_pool_14(b:int) -> int =
  let w0 = buf_set_u64(b, 167424, 7310293695322153316) in
  let w1 = buf_set_u64(b, 167432, 7598805596900171838) in
  let w2 = buf_set_u64(b, 167440, 7310027691114980726) in
  let w3 = buf_set_u64(b, 167448, 7306916064555987757) in
  let w4 = buf_set_u64(b, 167456, 8386658473162849312) in
  let w5 = buf_set_u64(b, 167464, 7935479021355758191) in
  let w6 = buf_set_u64(b, 167472, 8391100444522935393) in
  let w7 = buf_set_u64(b, 167480, 8101253776463458927) in
  let w8 = buf_set_u64(b, 167488, 8244230802283717473) in
  let w9 = buf_set_u64(b, 167496, 2323427990172885861) in
  let w10 = buf_set_u64(b, 167504, 7311146993654308988) in
  let w11 = buf_set_u64(b, 167512, 8462108926932052269) in
  let w12 = buf_set_u64(b, 167520, 2323421344766976882) in
  let w13 = buf_set_u64(b, 167528, 7525622121321278811) in
  let w14 = buf_set_u64(b, 167536, 7598805596900171869) in
  let w15 = buf_set_u64(b, 167544, 7598824251062052214) in
  let w16 = buf_set_u64(b, 167552, 4332574392054933862) in
  let w17 = buf_set_u64(b, 167560, 7434991512631734131) in
  let w18 = buf_set_u64(b, 167568, 7164793139148897907) in
  let w19 = buf_set_u64(b, 167576, 2340781358838671732) in
  let w20 = buf_set_u64(b, 167584, 7146479742956626286) in
  let w21 = buf_set_u64(b, 167592, 7017568532950184549) in
  let w22 = buf_set_u64(b, 167600, 7738140083767567732) in
  let w23 = buf_set_u64(b, 167608, 7305808869231639584) in
  let w24 = buf_set_u64(b, 167616, 8459515059246425902) in
  let w25 = buf_set_u64(b, 167624, 2323415882559415150) in
  let w26 = buf_set_u64(b, 167632, 7594873770463290172) in
  let w27 = buf_set_u64(b, 167640, 8030879308034892131) in
  let w28 = buf_set_u64(b, 167648, 7309954818001354350) in
  let w29 = buf_set_u64(b, 167656, 7957695015159100774) in
  let w30 = buf_set_u64(b, 167664, 2336353831738501933) in
  let w31 = buf_set_u64(b, 167672, 3275075138255810408) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 15.
fn w30_pkg_work_4_init_ext_pool_15(b:int) -> int =
  let w0 = buf_set_u64(b, 167680, 2340781491966140791) in
  let w1 = buf_set_u64(b, 167688, 8227343653525545326) in
  let w2 = buf_set_u64(b, 167696, 3273676477859720293) in
  let w3 = buf_set_u64(b, 167704, 7163369285420737891) in
  let w4 = buf_set_u64(b, 167712, 7162245557575316577) in
  let w5 = buf_set_u64(b, 167720, 8245922028364505195) in
  let w6 = buf_set_u64(b, 167728, 7006510572877852261) in
  let w7 = buf_set_u64(b, 167736, 4500053901858665574) in
  let w8 = buf_set_u64(b, 167744, 7308326720894024736) in
  let w9 = buf_set_u64(b, 167752, 6566316900743342638) in
  let w10 = buf_set_u64(b, 167760, 7022366801626541357) in
  let w11 = buf_set_u64(b, 167768, 8243112535842056564) in
  let w12 = buf_set_u64(b, 167776, 8391173023732622702) in
  let w13 = buf_set_u64(b, 167784, 7886754536947410812) in
  let w14 = buf_set_u64(b, 167792, 7598805596900171869) in
  let w15 = buf_set_u64(b, 167800, 7165919078634055030) in
  let w16 = buf_set_u64(b, 167808, 4332594118975171941) in
  let w17 = buf_set_u64(b, 167816, 7434991512631734131) in
  let w18 = buf_set_u64(b, 167824, 7381244141174275699) in
  let w19 = buf_set_u64(b, 167832, 7957705966469082217) in
  let w20 = buf_set_u64(b, 167840, 7598805596900171869) in
  let w21 = buf_set_u64(b, 167848, 7165919078634055030) in
  let w22 = buf_set_u64(b, 167856, 8390891584407285093) in
  let w23 = buf_set_u64(b, 167864, 7596553751166204960) in
  let w24 = buf_set_u64(b, 167872, 2323421344766911866) in
  let w25 = buf_set_u64(b, 167880, 7308332183992823899) in
  let w26 = buf_set_u64(b, 167888, 8944251588855425582) in
  let w27 = buf_set_u64(b, 167896, 3271150899650719264) in
  let w28 = buf_set_u64(b, 167904, 8299401166110158707) in
  let w29 = buf_set_u64(b, 167912, 7799144287416117623) in
  let w30 = buf_set_u64(b, 167920, 7234322969649046383) in
  let w31 = buf_set_u64(b, 167928, 8458670634316293934) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 16.
fn w30_pkg_work_4_init_ext_pool_16(b:int) -> int =
  let w0 = buf_set_u64(b, 167936, 8246140895806976626) in
  let w1 = buf_set_u64(b, 167944, 8316510675038463599) in
  let w2 = buf_set_u64(b, 167952, 8675461461717184111) in
  let w3 = buf_set_u64(b, 167960, 7811887657498193268) in
  let w4 = buf_set_u64(b, 167968, 2323415882726518373) in
  let w5 = buf_set_u64(b, 167976, 7311146993654308988) in
  let w6 = buf_set_u64(b, 167984, 3271130047602193197) in
  let w7 = buf_set_u64(b, 167992, 8386103224169493108) in
  let w8 = buf_set_u64(b, 168000, 8462108926931791721) in
  let w9 = buf_set_u64(b, 168008, 2323421344766976882) in
  let w10 = buf_set_u64(b, 168016, 7308332183992823868) in
  let w11 = buf_set_u64(b, 168024, 6566316900743342638) in
  let w12 = buf_set_u64(b, 168032, 7310308045059482994) in
  let w13 = buf_set_u64(b, 168040, 8944251588855425582) in
  let w14 = buf_set_u64(b, 168048, 3271150899650719264) in
  let w15 = buf_set_u64(b, 168056, 7722940413806735219) in
  let w16 = buf_set_u64(b, 168064, 7306919307206160238) in
  let w17 = buf_set_u64(b, 168072, 8315181416903236384) in
  let w18 = buf_set_u64(b, 168080, 2332141607004548724) in
  let w19 = buf_set_u64(b, 168088, 7311146993654308988) in
  let w20 = buf_set_u64(b, 168096, 2338042638581985837) in
  let w21 = buf_set_u64(b, 168104, 7881706611452047420) in
  let w22 = buf_set_u64(b, 168112, 8944217503994964526) in
  let w23 = buf_set_u64(b, 168120, 3271150899650719264) in
  let w24 = buf_set_u64(b, 168128, 7809632533397203056) in
  let w25 = buf_set_u64(b, 168136, 8083231682563498541) in
  let w26 = buf_set_u64(b, 168144, 7237123231217246572) in
  let w27 = buf_set_u64(b, 168152, 8245859416414252133) in
  let w28 = buf_set_u64(b, 168160, 4332531485567576621) in
  let w29 = buf_set_u64(b, 168168, 3347427302642378098) in
  let w30 = buf_set_u64(b, 168176, 2340781358838674282) in
  let w31 = buf_set_u64(b, 168184, 8083228465449689454) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 17.
fn w30_pkg_work_4_init_ext_pool_17(b:int) -> int =
  let w0 = buf_set_u64(b, 168192, 3273098108790339944) in
  let w1 = buf_set_u64(b, 168200, 7521905729007280482) in
  let w2 = buf_set_u64(b, 168208, 7237123231217050469) in
  let w3 = buf_set_u64(b, 168216, 8245859416414252133) in
  let w4 = buf_set_u64(b, 168224, 4332531485567576621) in
  let w5 = buf_set_u64(b, 168232, 3347427302642378098) in
  let w6 = buf_set_u64(b, 168240, 2340781358838674282) in
  let w7 = buf_set_u64(b, 168248, 8083228465449689454) in
  let w8 = buf_set_u64(b, 168256, 3273098108790339944) in
  let w9 = buf_set_u64(b, 168264, 8462876576151003490) in
  let w10 = buf_set_u64(b, 168272, 7810759558480797806) in
  let w11 = buf_set_u64(b, 168280, 7650897163801814830) in
  let w12 = buf_set_u64(b, 168288, 7309971254359781235) in
  let w13 = buf_set_u64(b, 168296, 8316510739580155249) in
  let w14 = buf_set_u64(b, 168304, 7020584586606177903) in
  let w15 = buf_set_u64(b, 168312, 8748365616445286772) in
  let w16 = buf_set_u64(b, 168320, 8244170536392026483) in
  let w17 = buf_set_u64(b, 168328, 3345160105270000672) in
  let w18 = buf_set_u64(b, 168336, 8316509631407813479) in
  let w19 = buf_set_u64(b, 168344, 7866993993492360815) in
  let w20 = buf_set_u64(b, 168352, 7020303100123508069) in
  let w21 = buf_set_u64(b, 168360, 2332141607004548720) in
  let w22 = buf_set_u64(b, 168368, 7311146993654308988) in
  let w23 = buf_set_u64(b, 168376, 7017568589052407853) in
  let w24 = buf_set_u64(b, 168384, 7810759558480797804) in
  let w25 = buf_set_u64(b, 168392, 7650897163801814830) in
  let w26 = buf_set_u64(b, 168400, 3255358299703242611) in
  let w27 = buf_set_u64(b, 168408, 7308895159548338530) in
  let w28 = buf_set_u64(b, 168416, 8241996530448015453) in
  let w29 = buf_set_u64(b, 168424, 7454127484640191847) in
  let w30 = buf_set_u64(b, 168432, 7866993993494393957) in
  let w31 = buf_set_u64(b, 168440, 7020303100123508069) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 18.
fn w30_pkg_work_4_init_ext_pool_18(b:int) -> int =
  let w0 = buf_set_u64(b, 168448, 2332141607004548720) in
  let w1 = buf_set_u64(b, 168456, 7311146993654308988) in
  let w2 = buf_set_u64(b, 168464, 7017568589052407853) in
  let w3 = buf_set_u64(b, 168472, 4332590837686152556) in
  let w4 = buf_set_u64(b, 168480, 8315666280055336813) in
  let w5 = buf_set_u64(b, 168488, 7957705966453157677) in
  let w6 = buf_set_u64(b, 168496, 7074723325057703998) in
  let w7 = buf_set_u64(b, 168504, 7074360459075153513) in
  let w8 = buf_set_u64(b, 168512, 6729906617244283745) in
  let w9 = buf_set_u64(b, 168520, 7454127484853639968) in
  let w10 = buf_set_u64(b, 168528, 7306934683317597285) in
  let w11 = buf_set_u64(b, 168536, 7308547443117809012) in
  let w12 = buf_set_u64(b, 168544, 8097873591232786285) in
  let w13 = buf_set_u64(b, 168552, 8944251588855425582) in
  let w14 = buf_set_u64(b, 168560, 3271150899650719264) in
  let w15 = buf_set_u64(b, 168568, 7809632533397203056) in
  let w16 = buf_set_u64(b, 168576, 4332580916177691437) in
  let w17 = buf_set_u64(b, 168584, 8315666280055336813) in
  let w18 = buf_set_u64(b, 168592, 7957705966453157677) in
  let w19 = buf_set_u64(b, 168600, 7074723325057703998) in
  let w20 = buf_set_u64(b, 168608, 8371397151757856361) in
  let w21 = buf_set_u64(b, 168616, 7022273403267019361) in
  let w22 = buf_set_u64(b, 168624, 3268241540344276850) in
  let w23 = buf_set_u64(b, 168632, 2340027304297983277) in
  let w24 = buf_set_u64(b, 168640, 7957705966469800301) in
  let w25 = buf_set_u64(b, 168648, 7598805596900171869) in
  let w26 = buf_set_u64(b, 168656, 7598550485769741686) in
  let w27 = buf_set_u64(b, 168664, 2336934389900665187) in
  let w28 = buf_set_u64(b, 168672, 7434999217567788348) in
  let w29 = buf_set_u64(b, 168680, 8030879303957687667) in
  let w30 = buf_set_u64(b, 168688, 8462656716115295854) in
  let w31 = buf_set_u64(b, 168696, 7957705966470067045) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 19.
fn w30_pkg_work_4_init_ext_pool_19(b:int) -> int =
  let w0 = buf_set_u64(b, 168704, 7882826763583823934) in
  let w1 = buf_set_u64(b, 168712, 3346281644460438127) in
  let w2 = buf_set_u64(b, 168720, 2340781491982660458) in
  let w3 = buf_set_u64(b, 168728, 7867055683335905646) in
  let w4 = buf_set_u64(b, 168736, 4332574366419673953) in
  let w5 = buf_set_u64(b, 168744, 7434991512631734131) in
  let w6 = buf_set_u64(b, 168752, 7164793139148897907) in
  let w7 = buf_set_u64(b, 168760, 3268241407100283252) in
  let w8 = buf_set_u64(b, 168768, 2338605601487156269) in
  let w9 = buf_set_u64(b, 168776, 8299347096443959416) in
  let w10 = buf_set_u64(b, 168784, 8533602631962489721) in
  let w11 = buf_set_u64(b, 168792, 7092454079664581943) in
  let w12 = buf_set_u64(b, 168800, 8030604424891801693) in
  let w13 = buf_set_u64(b, 168808, 7307199665335527023) in
  let w14 = buf_set_u64(b, 168816, 7310575256332300320) in
  let w15 = buf_set_u64(b, 168824, 8031153322870793261) in
  let w16 = buf_set_u64(b, 168832, 7020584586608212338) in
  let w17 = buf_set_u64(b, 168840, 7596839392094087540) in
  let w18 = buf_set_u64(b, 168848, 2333547907962383732) in
  let w19 = buf_set_u64(b, 168856, 3343187641640121148) in
  let w20 = buf_set_u64(b, 168864, 7959380324872254311) in
  let w21 = buf_set_u64(b, 168872, 6566316900742689891) in
  let w22 = buf_set_u64(b, 168880, 3271424703783251245) in
  let w23 = buf_set_u64(b, 168888, 8246126537630507363) in
  let w24 = buf_set_u64(b, 168896, 7594244785420990057) in
  let w25 = buf_set_u64(b, 168904, 6735540540728894834) in
  let w26 = buf_set_u64(b, 168912, 8532478930838387744) in
  let w27 = buf_set_u64(b, 168920, 8659705654659067237) in
  let w28 = buf_set_u64(b, 168928, 8247620833319597624) in
  let w29 = buf_set_u64(b, 168936, 4332531506903672163) in
  let w30 = buf_set_u64(b, 168944, 7957695015192261990) in
  let w31 = buf_set_u64(b, 168952, 8030604424891801662) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 20.
fn w30_pkg_work_4_init_ext_pool_20(b:int) -> int =
  let w0 = buf_set_u64(b, 168960, 7307199665335527023) in
  let w1 = buf_set_u64(b, 168968, 7310575256332300320) in
  let w2 = buf_set_u64(b, 168976, 8031153322870793261) in
  let w3 = buf_set_u64(b, 168984, 7020584586608212338) in
  let w4 = buf_set_u64(b, 168992, 7161124924239014260) in
  let w5 = buf_set_u64(b, 169000, 7450486697855183208) in
  let w6 = buf_set_u64(b, 169008, 7162245557575905129) in
  let w7 = buf_set_u64(b, 169016, 7165919078635020395) in
  let w8 = buf_set_u64(b, 169024, 7366798543067491941) in
  let w9 = buf_set_u64(b, 169032, 4498655576504626805) in
  let w10 = buf_set_u64(b, 169040, 7593683011970939936) in
  let w11 = buf_set_u64(b, 169048, 8386105066941070958) in
  let w12 = buf_set_u64(b, 169056, 7521962924179813993) in
  let w13 = buf_set_u64(b, 169064, 7162245557575315049) in
  let w14 = buf_set_u64(b, 169072, 7165919078635020395) in
  let w15 = buf_set_u64(b, 169080, 7366798543067491941) in
  let w16 = buf_set_u64(b, 169088, 4498655576504626805) in
  let w17 = buf_set_u64(b, 169096, 7593683011970939936) in
  let w18 = buf_set_u64(b, 169104, 3926068170793696878) in
  let w19 = buf_set_u64(b, 169112, 7955443210424172084) in
  let w20 = buf_set_u64(b, 169120, 7451613976715879525) in
  let w21 = buf_set_u64(b, 169128, 3255358299702584686) in
  let w22 = buf_set_u64(b, 169136, 8656046462682161524) in
  let w23 = buf_set_u64(b, 169144, 8751388203184764472) in
  let w24 = buf_set_u64(b, 169152, 3996502057367139955) in
  let w25 = buf_set_u64(b, 169160, 6729061144275987821) in
  let w26 = buf_set_u64(b, 169168, 8029762486744734496) in
  let w27 = buf_set_u64(b, 169176, 2334386757906410854) in
  let w28 = buf_set_u64(b, 169184, 3271148666301805168) in
  let w29 = buf_set_u64(b, 169192, 8245937412991248740) in
  let w30 = buf_set_u64(b, 169200, 8386105066941078905) in
  let w31 = buf_set_u64(b, 169208, 8461816663214749289) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 21.
fn w30_pkg_work_4_init_ext_pool_21(b:int) -> int =
  let w0 = wr64(b, 169216, 7165919078635020408) in
  let w1 = wr64(b, 169224, 7366798543067491941) in
  let w2 = wr64(b, 169232, 4498655576504626805) in
  let w3 = wr64(b, 169240, 8391722768137534496) in
  let w4 = wr64(b, 169248, 3268241406949089889) in
  let w5 = wr64(b, 169256, 7310575213483354413) in
  let w6 = wr64(b, 169264, 8030604424891801693) in
  let w7 = wr64(b, 169272, 7307199665335527023) in
  let w8 = wr64(b, 169280, 7310575256332300320) in
  let w9 = wr64(b, 169288, 8031153322870793261) in
  let w10 = wr64(b, 169296, 7020584586608212338) in
  let w11 = wr64(b, 169304, 7956009158958279028) in
  let w12 = wr64(b, 169312, 7738140083767572597) in
  let w13 = wr64(b, 169320, 7305808869231639584) in
  let w14 = wr64(b, 169328, 8459515059246425902) in
  let w15 = wr64(b, 169336, 2323415882559415150) in
  let w16 = wr64(b, 169344, 7022366788742047036) in
  let w17 = wr64(b, 169352, 3255358299702652002) in
  let w18 = wr64(b, 169360, 6729913179954967401) in
  let w19 = wr64(b, 169368, 8029762486744734496) in
  let w20 = wr64(b, 169376, 2334386757906410854) in
  let w21 = wr64(b, 169384, 3271148666301805168) in
  let w22 = wr64(b, 169392, 8245937412991248740) in
  let w23 = wr64(b, 169400, 8386105066941078905) in
  let w24 = wr64(b, 169408, 7813856834420569705) in
  let w25 = wr64(b, 169416, 4332590859027315055) in
  let w26 = wr64(b, 169424, 8245937412991248740) in
  let w27 = wr64(b, 169432, 8319681730187378297) in

  let w28 = wr64(b, 169440, 2323415882726518388) in
  let w29 = wr64(b, 169448, 8967640425736467260) in
  let w30 = wr64(b, 169456, 7161141683166734435) in
  let w31 = wr64(b, 169464, 8249580167961667956) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 22.
fn w30_pkg_work_4_init_ext_pool_22(b:int) -> int =
  let w0 = buf_set_u64(b, 169472, 8249594397540180837) in
  let w1 = buf_set_u64(b, 169480, 7795012310152471397) in
  let w2 = buf_set_u64(b, 169488, 4498662212364432225) in
  let w3 = buf_set_u64(b, 169496, 8315181416903236384) in
  let w4 = buf_set_u64(b, 169504, 2332141607004548724) in
  let w5 = buf_set_u64(b, 169512, 7311146993654308988) in
  let w6 = buf_set_u64(b, 169520, 8299422134072601645) in
  let w7 = buf_set_u64(b, 169528, 8462108926931789673) in
  let w8 = buf_set_u64(b, 169536, 2323421344766976882) in
  let w9 = buf_set_u64(b, 169544, 8028075781168391740) in
  let w10 = buf_set_u64(b, 169552, 7162263158598418030) in
  let w11 = buf_set_u64(b, 169560, 2323405973951181941) in
  let w12 = buf_set_u64(b, 169568, 7453010356247032636) in
  let w13 = buf_set_u64(b, 169576, 4332531485567576622) in
  let w14 = buf_set_u64(b, 169584, 7309464706571726437) in
  let w15 = buf_set_u64(b, 169592, 8944217503994964526) in
  let w16 = buf_set_u64(b, 169600, 3271150899650719264) in
  let w17 = buf_set_u64(b, 169608, 7598466991693654380) in
  let w18 = buf_set_u64(b, 169616, 3271146553143815783) in
  let w19 = buf_set_u64(b, 169624, 8303547458565531747) in
  let w20 = buf_set_u64(b, 169632, 8315666249957930351) in
  let w21 = buf_set_u64(b, 169640, 8386668381599440958) in
  let w22 = buf_set_u64(b, 169648, 8675406366383173481) in
  let w23 = buf_set_u64(b, 169656, 7308324466020672357) in
  let w24 = buf_set_u64(b, 169664, 7810779345260912702) in
  let w25 = buf_set_u64(b, 169672, 7957705966469083247) in
  let w26 = buf_set_u64(b, 169680, 8391179665158185022) in
  let w27 = buf_set_u64(b, 169688, 8944217503994964526) in
  let w28 = buf_set_u64(b, 169696, 3271150899650719264) in
  let w29 = buf_set_u64(b, 169704, 8243326163337767276) in
  let w30 = buf_set_u64(b, 169712, 4332573266841726575) in
  let w31 = buf_set_u64(b, 169720, 7089075335985461349) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 23.
fn w30_pkg_work_4_init_ext_pool_23(b:int) -> int =
  let w0 = buf_set_u64(b, 169728, 7866993993492358508) in
  let w1 = buf_set_u64(b, 169736, 3255394880711910511) in
  let w2 = buf_set_u64(b, 169744, 8243113893085146979) in
  let w3 = buf_set_u64(b, 169752, 8243121559580781948) in
  let w4 = buf_set_u64(b, 169760, 7450486696916575606) in
  let w5 = buf_set_u64(b, 169768, 7959317589831610217) in
  let w6 = buf_set_u64(b, 169776, 3255394876298716777) in
  let w7 = buf_set_u64(b, 169784, 6729625107925135203) in
  let w8 = buf_set_u64(b, 169792, 7813590774077807392) in
  let w9 = buf_set_u64(b, 169800, 7935479021874541665) in
  let w10 = buf_set_u64(b, 169808, 7596496585268753505) in
  let w11 = buf_set_u64(b, 169816, 7957704849762055534) in
  let w12 = buf_set_u64(b, 169824, 7307199442018264436) in
  let w13 = buf_set_u64(b, 169832, 7162263158598429539) in
  let w14 = buf_set_u64(b, 169840, 2323405973951181941) in
  let w15 = buf_set_u64(b, 169848, 7815263158107188571) in
  let w16 = buf_set_u64(b, 169856, 8101253776459791461) in
  let w17 = buf_set_u64(b, 169864, 8011109324680424553) in
  let w18 = buf_set_u64(b, 169872, 3277606188218676066) in
  let w19 = buf_set_u64(b, 169880, 8966226406638187053) in
  let w20 = buf_set_u64(b, 169888, 7307484473396112685) in
  let w21 = buf_set_u64(b, 169896, 7885080994346007652) in
  let w22 = buf_set_u64(b, 169904, 3255358300222680673) in
  let w23 = buf_set_u64(b, 169912, 6729913179954967401) in
  let w24 = buf_set_u64(b, 169920, 8532478930838387744) in
  let w25 = buf_set_u64(b, 169928, 7023202482069581157) in
  let w26 = buf_set_u64(b, 169936, 8247620833319609714) in
  let w27 = buf_set_u64(b, 169944, 4332531506903672163) in
  let w28 = buf_set_u64(b, 169952, 7598805550980558441) in
  let w29 = buf_set_u64(b, 169960, 7957705966470000239) in
  let w30 = buf_set_u64(b, 169968, 7306916042976796734) in
  let w31 = buf_set_u64(b, 169976, 3268241407099888174) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 24.
fn w30_pkg_work_4_init_ext_pool_24(b:int) -> int =
  let w0 = buf_set_u64(b, 169984, 8675390235374613549) in
  let w1 = buf_set_u64(b, 169992, 8083166775608177769) in
  let w2 = buf_set_u64(b, 170000, 7161113929139056498) in
  let w3 = buf_set_u64(b, 170008, 7022916609159226728) in
  let w4 = buf_set_u64(b, 170016, 7162256579380471156) in
  let w5 = buf_set_u64(b, 170024, 2340781492167405428) in
  let w6 = buf_set_u64(b, 170032, 7362652525070410094) in
  let w7 = buf_set_u64(b, 170040, 3271146467295588969) in
  let w8 = buf_set_u64(b, 170048, 8303547458565531747) in
  let w9 = buf_set_u64(b, 170056, 8315666249957930351) in
  let w10 = buf_set_u64(b, 170064, 7165075748753776702) in
  let w11 = buf_set_u64(b, 170072, 7651179735101830241) in
  let w12 = buf_set_u64(b, 170080, 7883898731872808819) in
  let w13 = buf_set_u64(b, 170088, 4498648948195813217) in
  let w14 = buf_set_u64(b, 170096, 7306643368257076256) in
  let w15 = buf_set_u64(b, 170104, 4498655619283055731) in
  let w16 = buf_set_u64(b, 170112, 8029762486744734496) in
  let w17 = buf_set_u64(b, 170120, 2334386757906410854) in
  let w18 = buf_set_u64(b, 170128, 3271148666301805168) in
  let w19 = buf_set_u64(b, 170136, 8245937412991248740) in
  let w20 = buf_set_u64(b, 170144, 8386105066941078905) in
  let w21 = buf_set_u64(b, 170152, 8388356062275008105) in
  let w22 = buf_set_u64(b, 170160, 8462108926932118061) in
  let w23 = buf_set_u64(b, 170168, 2323421344766976882) in
  let w24 = buf_set_u64(b, 170176, 7435005814704992091) in
  let w25 = buf_set_u64(b, 170184, 8944251312882458739) in
  let w26 = buf_set_u64(b, 170192, 3271150899650719264) in
  let w27 = buf_set_u64(b, 170200, 7024042487479300207) in
  let w28 = buf_set_u64(b, 170208, 8030828670521141620) in
  let w29 = buf_set_u64(b, 170216, 4500053901640430197) in
  let w30 = buf_set_u64(b, 170224, 3346848972394158880) in
  let w31 = buf_set_u64(b, 170232, 2332070957925036903) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 25.
fn w30_pkg_work_4_init_ext_pool_25(b:int) -> int =
  let w0 = buf_set_u64(b, 170240, 7311146993654308988) in
  let w1 = buf_set_u64(b, 170248, 7578831822581687085) in
  let w2 = buf_set_u64(b, 170256, 8243680180224925810) in
  let w3 = buf_set_u64(b, 170264, 4498655619283053921) in
  let w4 = buf_set_u64(b, 170272, 8029762486744734496) in
  let w5 = buf_set_u64(b, 170280, 2334386757906410854) in
  let w6 = buf_set_u64(b, 170288, 3271148666301805168) in
  let w7 = buf_set_u64(b, 170296, 8245937412991248740) in
  let w8 = buf_set_u64(b, 170304, 8030812233357352313) in
  let w9 = buf_set_u64(b, 170312, 8391720272660887148) in
  let w10 = buf_set_u64(b, 170320, 7311146993654332527) in
  let w11 = buf_set_u64(b, 170328, 7935479021871266428) in
  let w12 = buf_set_u64(b, 170336, 7521905716440429665) in
  let w13 = buf_set_u64(b, 170344, 8462108926931592037) in
  let w14 = buf_set_u64(b, 170352, 2323421344766976882) in
  let w15 = buf_set_u64(b, 170360, 7381240851582496091) in
  let w16 = buf_set_u64(b, 170368, 8079569230521000749) in
  let w17 = buf_set_u64(b, 170376, 7218537328270535026) in
  let w18 = buf_set_u64(b, 170384, 8751179571608777321) in
  let w19 = buf_set_u64(b, 170392, 7813590516382769245) in
  let w20 = buf_set_u64(b, 170400, 8031173095525082486) in
  let w21 = buf_set_u64(b, 170408, 8963700828647026300) in
  let w22 = buf_set_u64(b, 170416, 7020584586608194426) in
  let w23 = buf_set_u64(b, 170424, 8099005044197058932) in
  let w24 = buf_set_u64(b, 170432, 8462108926932052321) in
  let w25 = buf_set_u64(b, 170440, 3277621515816100722) in
  let w26 = buf_set_u64(b, 170448, 4498077258937540670) in
  let w27 = buf_set_u64(b, 170456, 8299339557718863406) in
  let w28 = buf_set_u64(b, 170464, 2340781526158046575) in
  let w29 = buf_set_u64(b, 170472, 8391737126163524909) in
  let w30 = buf_set_u64(b, 170480, 8315666327300619296) in
  let w31 = buf_set_u64(b, 170488, 8531274741948898622) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 26.
fn w30_pkg_work_4_init_ext_pool_26(b:int) -> int =
  let w0 = buf_set_u64(b, 170496, 3273676477861031023) in
  let w1 = buf_set_u64(b, 170504, 7222683522479125619) in
  let w2 = buf_set_u64(b, 170512, 8751179571608777321) in
  let w3 = buf_set_u64(b, 170520, 8386105066941078846) in
  let w4 = buf_set_u64(b, 170528, 2336934389900211817) in
  let w5 = buf_set_u64(b, 170536, 3343187641640121148) in
  let w6 = buf_set_u64(b, 170544, 7959380324872254311) in
  let w7 = buf_set_u64(b, 170552, 4332531485566923875) in
  let w8 = buf_set_u64(b, 170560, 8389754676633367137) in
  let w9 = buf_set_u64(b, 170568, 2323415882726518387) in
  let w10 = buf_set_u64(b, 170576, 7308060643405147483) in
  let w11 = buf_set_u64(b, 170584, 8966513430607459186) in
  let w12 = buf_set_u64(b, 170592, 8030604370378775886) in
  let w13 = buf_set_u64(b, 170600, 8944275795122350454) in
  let w14 = buf_set_u64(b, 170608, 7312290451387474208) in
  let w15 = buf_set_u64(b, 170616, 7306643368257076256) in
  let w16 = buf_set_u64(b, 170624, 8319324381174920307) in
  let w17 = buf_set_u64(b, 170632, 2323408160157495139) in
  let w18 = buf_set_u64(b, 170640, 8386654066593833084) in
  let w19 = buf_set_u64(b, 170648, 7306643368257076256) in
  let w20 = buf_set_u64(b, 170656, 8319324381174920307) in
  let w21 = buf_set_u64(b, 170664, 2323408160157495139) in
  let w22 = buf_set_u64(b, 170672, 6566316862037648956) in
  let w23 = buf_set_u64(b, 170680, 7142845487453711918) in
  let w24 = buf_set_u64(b, 170688, 4332590901977443951) in
  let w25 = buf_set_u64(b, 170696, 8391162021251277165) in
  let w26 = buf_set_u64(b, 170704, 8026385903720230701) in
  let w27 = buf_set_u64(b, 170712, 7366798542866310766) in
  let w28 = buf_set_u64(b, 170720, 7596546865511099497) in
  let w29 = buf_set_u64(b, 170728, 7813573121547265390) in
  let w30 = buf_set_u64(b, 170736, 7359018269571706229) in
  let w31 = buf_set_u64(b, 170744, 7953758521923170156) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 27.
fn w30_pkg_work_4_init_ext_pool_27(b:int) -> int =
  let w0 = buf_set_u64(b, 170752, 8245859420914148969) in
  let w1 = buf_set_u64(b, 170760, 7594879246295856173) in
  let w2 = buf_set_u64(b, 170768, 7308332183131799143) in
  let w3 = buf_set_u64(b, 170776, 8026097854319435838) in
  let w4 = buf_set_u64(b, 170784, 7021802451894287980) in
  let w5 = buf_set_u64(b, 170792, 2339461042803664227) in
  let w6 = buf_set_u64(b, 170800, 8315164890018966844) in
  let w7 = buf_set_u64(b, 170808, 7166199170618830196) in
  let w8 = buf_set_u64(b, 170816, 4332531455401291375) in
  let w9 = buf_set_u64(b, 170824, 4495833971970699120) in
  let w10 = buf_set_u64(b, 170832, 8242000126443674400) in
  let w11 = buf_set_u64(b, 170840, 7023200218487356516) in
  let w12 = buf_set_u64(b, 170848, 8026294678395380850) in
  let w13 = buf_set_u64(b, 170856, 7078568334402351213) in
  let w14 = buf_set_u64(b, 170864, 8316510675139520101) in
  let w15 = buf_set_u64(b, 170872, 8387498266891021935) in
  let w16 = buf_set_u64(b, 170880, 4498655619283055205) in
  let w17 = buf_set_u64(b, 170888, 3275369708582370336) in
  let w18 = buf_set_u64(b, 170896, 2334957443097059683) in
  let w19 = buf_set_u64(b, 170904, 8027793262296068924) in
  let w20 = buf_set_u64(b, 170912, 2323415882726518388) in
  let w21 = buf_set_u64(b, 170920, 7449361038751785788) in
  let w22 = buf_set_u64(b, 170928, 2323415882726518373) in
  let w23 = buf_set_u64(b, 170936, 8083244945172078716) in
  let w24 = buf_set_u64(b, 170944, 7378411574898090348) in
  let w25 = buf_set_u64(b, 170952, 7957705966469083759) in
  let w26 = buf_set_u64(b, 170960, 8243122676038377534) in
  let w27 = buf_set_u64(b, 170968, 4332531485567576622) in
  let w28 = buf_set_u64(b, 170976, 3343763759628050787) in
  let w29 = buf_set_u64(b, 170984, 7087293891110466410) in
  let w30 = buf_set_u64(b, 170992, 3271142103423742817) in
  let w31 = buf_set_u64(b, 171000, 3343763759628050787) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 28.
fn w30_pkg_work_4_init_ext_pool_28(b:int) -> int =
  let w0 = buf_set_u64(b, 171008, 2340781491982660458) in
  let w1 = buf_set_u64(b, 171016, 8026325070892854384) in
  let w2 = buf_set_u64(b, 171024, 7651180787134526574) in
  let w3 = buf_set_u64(b, 171032, 8223709397506748275) in
  let w4 = buf_set_u64(b, 171040, 4332590880502673765) in
  let w5 = buf_set_u64(b, 171048, 8386654075301556067) in
  let w6 = buf_set_u64(b, 171056, 8944217503994964526) in
  let w7 = buf_set_u64(b, 171064, 3275088233594315040) in
  let w8 = buf_set_u64(b, 171072, 8386654075301556067) in
  let w9 = buf_set_u64(b, 171080, 7310027630754020384) in
  let w10 = buf_set_u64(b, 171088, 4332531485567576622) in
  let w11 = buf_set_u64(b, 171096, 8316510730756318817) in
  let w12 = buf_set_u64(b, 171104, 7957688176477105775) in
  let w13 = buf_set_u64(b, 171112, 8316510739311456884) in
  let w14 = buf_set_u64(b, 171120, 8314034397481168495) in
  let w15 = buf_set_u64(b, 171128, 7092937851799170149) in
  let w16 = buf_set_u64(b, 171136, 8028075772712478067) in
  let w17 = buf_set_u64(b, 171144, 4498655619283055470) in
  let w18 = buf_set_u64(b, 171152, 7235424701590486048) in
  let w19 = buf_set_u64(b, 171160, 7310294849794962529) in
  let w20 = buf_set_u64(b, 171168, 8317708060514678386) in
  let w21 = buf_set_u64(b, 171176, 4332531485567576622) in
  let w22 = buf_set_u64(b, 171184, 7074422131838575970) in
  let w23 = buf_set_u64(b, 171192, 3347132671978663529) in
  let w24 = buf_set_u64(b, 171200, 7015236297072538474) in
  let w25 = buf_set_u64(b, 171208, 7955998164058993766) in
  let w26 = buf_set_u64(b, 171216, 8316510735084448100) in
  let w27 = buf_set_u64(b, 171224, 7311066762573606511) in
  let w28 = buf_set_u64(b, 171232, 7957688113548388722) in
  let w29 = buf_set_u64(b, 171240, 7078568398575202932) in
  let w30 = buf_set_u64(b, 171248, 8316510675139520101) in
  let w31 = buf_set_u64(b, 171256, 8387498266891021935) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
/// Initialize static ext pool string chunk 29.
fn w30_pkg_work_4_init_ext_pool_29(b:int) -> int =
  let w0 = buf_set_u64(b, 171264, 4498655619283055205) in
  let w1 = buf_set_u64(b, 171272, 7021802786688023584) in
  let w2 = buf_set_u64(b, 171280, 4498655619283055715) in
  let w3 = buf_set_u64(b, 171288, 7596558217696656416) in
  let w4 = buf_set_u64(b, 171296, 8243121559580796270) in
  let w5 = buf_set_u64(b, 171304, 3347140372856070518) in
  let w6 = buf_set_u64(b, 171312, 7150625760870364010) in
  let w7 = buf_set_u64(b, 171320, 7310575179021971041) in
  let w8 = buf_set_u64(b, 171328, 7022926448983961389) in
  let w9 = buf_set_u64(b, 171336, 8316510735201954164) in
  let w10 = buf_set_u64(b, 171344, 7311066762571574895) in
  let w11 = buf_set_u64(b, 171352, 7305467655721740658) in
  let w12 = buf_set_u64(b, 171360, 8030879308034764646) in
  let w13 = buf_set_u64(b, 171368, 7310580662935764590) in
  let w14 = buf_set_u64(b, 171376, 2323415882726518386) in
  let w15 = buf_set_u64(b, 171384, 3343197472484912956) in
  let w16 = buf_set_u64(b, 171392, 7078568166832436074) in
  let w17 = buf_set_u64(b, 171400, 3271142103423742817) in
  let w18 = buf_set_u64(b, 171408, 8386114214840984175) in
  let w19 = buf_set_u64(b, 171416, 8030879308269383529) in
  let w20 = buf_set_u64(b, 171424, 7236828730069368430) in
  let w21 = buf_set_u64(b, 171432, 7092937851899307113) in
  let w22 = buf_set_u64(b, 171440, 8028075772712478067) in
  let w23 = buf_set_u64(b, 171448, 4498655619283055470) in
  let w24 = buf_set_u64(b, 171456, 10) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24) != 999999999 ? b : b;

effect(mmap)
/// Initialize all static ext pool string pool chunks.
fn w30_pkg_work_4_init_ext_pool(b:int) -> int =
  let _ep0 = w30_pkg_work_4_init_ext_pool_0(b) in
  let _ep1 = w30_pkg_work_4_init_ext_pool_1(b) in
  let _ep2 = w30_pkg_work_4_init_ext_pool_2(b) in
  let _ep3 = w30_pkg_work_4_init_ext_pool_3(b) in
  let _ep4 = w30_pkg_work_4_init_ext_pool_4(b) in
  let _ep5 = w30_pkg_work_4_init_ext_pool_5(b) in
  let _ep6 = w30_pkg_work_4_init_ext_pool_6(b) in
  let _ep7 = w30_pkg_work_4_init_ext_pool_7(b) in
  let _ep8 = w30_pkg_work_4_init_ext_pool_8(b) in
  let _ep9 = w30_pkg_work_4_init_ext_pool_9(b) in
  let _ep10 = w30_pkg_work_4_init_ext_pool_10(b) in
  let _ep11 = w30_pkg_work_4_init_ext_pool_11(b) in
  let _ep12 = w30_pkg_work_4_init_ext_pool_12(b) in
  let _ep13 = w30_pkg_work_4_init_ext_pool_13(b) in
  let _ep14 = w30_pkg_work_4_init_ext_pool_14(b) in
  let _ep15 = w30_pkg_work_4_init_ext_pool_15(b) in
  let _ep16 = w30_pkg_work_4_init_ext_pool_16(b) in
  let _ep17 = w30_pkg_work_4_init_ext_pool_17(b) in
  let _ep18 = w30_pkg_work_4_init_ext_pool_18(b) in
  let _ep19 = w30_pkg_work_4_init_ext_pool_19(b) in
  let _ep20 = w30_pkg_work_4_init_ext_pool_20(b) in
  let _ep21 = w30_pkg_work_4_init_ext_pool_21(b) in
  let _ep22 = w30_pkg_work_4_init_ext_pool_22(b) in
  let _ep23 = w30_pkg_work_4_init_ext_pool_23(b) in
  let _ep24 = w30_pkg_work_4_init_ext_pool_24(b) in
  let _ep25 = w30_pkg_work_4_init_ext_pool_25(b) in
  let _ep26 = w30_pkg_work_4_init_ext_pool_26(b) in
  let _ep27 = w30_pkg_work_4_init_ext_pool_27(b) in
  let _ep28 = w30_pkg_work_4_init_ext_pool_28(b) in
  let _ep29 = w30_pkg_work_4_init_ext_pool_29(b) in
  (_ep0 + _ep1 + _ep2 + _ep3 + _ep4 + _ep5 + _ep6 + _ep7 + _ep8 + _ep9 + _ep10 + _ep11 + _ep12 + _ep13 + _ep14 + _ep15 + _ep16 + _ep17 + _ep18 + _ep19 + _ep20 + _ep21 + _ep22 + _ep23 + _ep24 + _ep25 + _ep26 + _ep27 + _ep28 + _ep29) != 999999999 ? b : b;

effect(mmap, write)
/// Helper function for put ecstr.
fn w30_pkg_work_4_put_ecstr(b:int, off:int) -> int =
  w30_pkg_work_4_put_e(b, off, w30_pkg_work_4_st_len(b, off));

effect(mmap)
/// Initialize static ext2 pool string chunk 0.
fn w30_pkg_work_4_init_ext2_pool_0(b:int) -> int =
  let w0 = buf_set_u64(b, 172032, 125822818283105) in
  let w1 = buf_set_u64(b, 172040, 126948300911731) in
  let w2 = buf_set_u64(b, 172048, 32760384627895913) in
  let w3 = buf_set_u64(b, 172056, 28555895112692336) in
  let w4 = buf_set_u64(b, 172064, 131277444769138) in
  let w5 = buf_set_u64(b, 172072, 28555895112560483) in
  let w6 = buf_set_u64(b, 172080, 7234316346693023813) in
  let w7 = buf_set_u64(b, 172088, 5715993855064436512) in
  let w8 = buf_set_u64(b, 172096, 8315181416903221326) in
  let w9 = buf_set_u64(b, 172104, 2334391181802741876) in
  let w10 = buf_set_u64(b, 172112, 7956000668037182063) in
  let w11 = buf_set_u64(b, 172120, 8027775661514963753) in
  let w12 = buf_set_u64(b, 172128, 2338323018191609970) in
  let w13 = buf_set_u64(b, 172136, 7310874250626232174) in
  let w14 = buf_set_u64(b, 172144, 685171) in
  let w15 = buf_set_u64(b, 172152, 7234316346693023813) in
  let w16 = buf_set_u64(b, 172160, 7953674062766503712) in
  let w17 = buf_set_u64(b, 172168, 7022364697310488675) in
  let w18 = buf_set_u64(b, 172176, 8102941553908217204) in
  let w19 = buf_set_u64(b, 172184, 8101820082112717669) in
  let w20 = buf_set_u64(b, 172192, 7599372963621991279) in
  let w21 = buf_set_u64(b, 172200, 8030038460779493221) in
  let w22 = buf_set_u64(b, 172208, 681331) in
  let w23 = buf_set_u64(b, 172216, 7018360988809241211) in
  let w24 = buf_set_u64(b, 172224, 8246765065116939116) in
  let w25 = buf_set_u64(b, 172232, 6218988546798285423) in
  let w26 = buf_set_u64(b, 172240, 5715994125091294273) in
  let w27 = buf_set_u64(b, 172248, 6000295886084792142) in
  let w28 = buf_set_u64(b, 172256, 7885080994161369684) in
  let w29 = buf_set_u64(b, 172264, 8031926093519023713) in
  let w30 = buf_set_u64(b, 172272, 45049080690) in
  let w31 = buf_set_u64(b, 172280, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 1.
fn w30_pkg_work_4_init_ext2_pool_1(b:int) -> int =
  let w0 = buf_set_u64(b, 172288, 8246765065116939116) in
  let w1 = buf_set_u64(b, 172296, 5931055038786073199) in
  let w2 = buf_set_u64(b, 172304, 5640002478650908491) in
  let w3 = buf_set_u64(b, 172312, 5138120500396837188) in
  let w4 = buf_set_u64(b, 172320, 8101731827611684425) in
  let w5 = buf_set_u64(b, 172328, 2243106) in
  let w6 = buf_set_u64(b, 172336, 8315180351695760418) in
  let w7 = buf_set_u64(b, 172344, 14882) in
  let w8 = buf_set_u64(b, 172352, 3918467535517131308) in
  let w9 = buf_set_u64(b, 172360, 574235188) in
  let w10 = buf_set_u64(b, 172368, 687394) in
  let w11 = buf_set_u64(b, 172376, 8028075858443859557) in
  let w12 = buf_set_u64(b, 172384, 7310027691115946094) in
  let w13 = buf_set_u64(b, 172392, 7598263538991439934) in
  let w14 = buf_set_u64(b, 172400, 7309971255014487394) in
  let w15 = buf_set_u64(b, 172408, 8316510739580155249) in
  let w16 = buf_set_u64(b, 172416, 8247252535111216751) in
  let w17 = buf_set_u64(b, 172424, 8171062701501210985) in
  let w18 = buf_set_u64(b, 172432, 8030879308286485877) in
  let w19 = buf_set_u64(b, 172440, 8030604370378767982) in
  let w20 = buf_set_u64(b, 172448, 7309971255014420336) in
  let w21 = buf_set_u64(b, 172456, 8316510739580155249) in
  let w22 = buf_set_u64(b, 172464, 8675375974688124527) in
  let w23 = buf_set_u64(b, 172472, 8389754676432758128) in
  let w24 = buf_set_u64(b, 172480, 8315181416903228448) in
  let w25 = buf_set_u64(b, 172488, 2323415882726518388) in
  let w26 = buf_set_u64(b, 172496, 8747795266263195772) in
  let w27 = buf_set_u64(b, 172504, 7598247055058091040) in
  let w28 = buf_set_u64(b, 172512, 4495833971970434413) in
  let w29 = buf_set_u64(b, 172520, 8315178070179666720) in
  let w30 = buf_set_u64(b, 172528, 8314330047391489384) in
  let w31 = buf_set_u64(b, 172536, 7309971255014617701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 2.
fn w30_pkg_work_4_init_ext2_pool_2(b:int) -> int =
  let w0 = buf_set_u64(b, 172544, 8316510739580155249) in
  let w1 = buf_set_u64(b, 172552, 7955925934215687791) in
  let w2 = buf_set_u64(b, 172560, 7309971255265748340) in
  let w3 = buf_set_u64(b, 172568, 8316510739580155249) in
  let w4 = buf_set_u64(b, 172576, 7309940862664732271) in
  let w5 = buf_set_u64(b, 172584, 7309971255315491190) in
  let w6 = buf_set_u64(b, 172592, 8316510739580155249) in
  let w7 = buf_set_u64(b, 172600, 7309940862664732271) in
  let w8 = buf_set_u64(b, 172608, 3255358300508217716) in
  let w9 = buf_set_u64(b, 172616, 8944251636049539169) in
  let w10 = buf_set_u64(b, 172624, 8392569456348324640) in
  let w11 = buf_set_u64(b, 172632, 8315181416903228448) in
  let w12 = buf_set_u64(b, 172640, 2323415882726518388) in
  let w13 = buf_set_u64(b, 172648, 6566358682083663996) in
  let w14 = buf_set_u64(b, 172656, 8316510761038214513) in
  let w15 = buf_set_u64(b, 172664, 7309940862666763887) in
  let w16 = buf_set_u64(b, 172672, 6566363033036219763) in
  let w17 = buf_set_u64(b, 172680, 8316510761038214513) in
  let w18 = buf_set_u64(b, 172688, 7449270976138538607) in
  let w19 = buf_set_u64(b, 172696, 8462645369436925541) in
  let w20 = buf_set_u64(b, 172704, 7957705966470394469) in
  let w21 = buf_set_u64(b, 172712, 7809652357573910621) in
  let w22 = buf_set_u64(b, 172720, 7310874206306661481) in
  let w23 = buf_set_u64(b, 172728, 6732441034458823026) in
  let w24 = buf_set_u64(b, 172736, 7953768590411332640) in
  let w25 = buf_set_u64(b, 172744, 8243123822692164963) in
  let w26 = buf_set_u64(b, 172752, 2332141607004548729) in
  let w27 = buf_set_u64(b, 172760, 7310575213315498108) in
  let w28 = buf_set_u64(b, 172768, 7310874250628046948) in
  let w29 = buf_set_u64(b, 172776, 4498655619283055731) in
  let w30 = buf_set_u64(b, 172784, 7021232144242474016) in
  let w31 = buf_set_u64(b, 172792, 8462656716115305842) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 3.
fn w30_pkg_work_4_init_ext2_pool_3(b:int) -> int =
  let w0 = buf_set_u64(b, 172800, 7957705966470067045) in
  let w1 = buf_set_u64(b, 172808, 2338605600113172542) in
  let w2 = buf_set_u64(b, 172816, 7286960675013028156) in
  let w3 = buf_set_u64(b, 172824, 8087374715358769272) in
  let w4 = buf_set_u64(b, 172832, 3273098177610280818) in
  let w5 = buf_set_u64(b, 172840, 7883868340177757289) in
  let w6 = buf_set_u64(b, 172848, 8458389160245489520) in
  let w7 = buf_set_u64(b, 172856, 8030879308034368622) in
  let w8 = buf_set_u64(b, 172864, 7309954818001354350) in
  let w9 = buf_set_u64(b, 172872, 7309971255131398499) in
  let w10 = buf_set_u64(b, 172880, 4495833971702263651) in
  let w11 = buf_set_u64(b, 172888, 2340781490904641056) in
  let w12 = buf_set_u64(b, 172896, 3271706165590122851) in
  let w13 = buf_set_u64(b, 172904, 4332590876375149929) in
  let w14 = buf_set_u64(b, 172912, 8245937412991248740) in
  let w15 = buf_set_u64(b, 172920, 8386092972313165433) in
  let w16 = buf_set_u64(b, 172928, 8104338775136496737) in
  let w17 = buf_set_u64(b, 172936, 7162256384970748527) in
  let w18 = buf_set_u64(b, 172944, 2323404860665655919) in
  let w19 = buf_set_u64(b, 172952, 8031153322870793276) in
  let w20 = buf_set_u64(b, 172960, 7956488884169111922) in
  let w21 = buf_set_u64(b, 172968, 3271134385250531183) in
  let w22 = buf_set_u64(b, 172976, 2335243303418754416) in
  let w23 = buf_set_u64(b, 172984, 8031153322870793276) in
  let w24 = buf_set_u64(b, 172992, 7017488361862363506) in
  let w25 = buf_set_u64(b, 173000, 7521905724913115508) in
  let w26 = buf_set_u64(b, 173008, 8244230802283127653) in
  let w27 = buf_set_u64(b, 173016, 2323427990172885861) in
  let w28 = buf_set_u64(b, 173024, 4332572167665557628) in
  let w29 = buf_set_u64(b, 173032, 8244230739233957232) in
  let w30 = buf_set_u64(b, 173040, 8011192844565111653) in
  let w31 = buf_set_u64(b, 173048, 6566316892203855218) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 4.
fn w30_pkg_work_4_init_ext2_pool_4(b:int) -> int =
  let w0 = buf_set_u64(b, 173056, 7308347615793065261) in
  let w1 = buf_set_u64(b, 173064, 3255358300222744420) in
  let w2 = buf_set_u64(b, 173072, 7214892426034571629) in
  let w3 = buf_set_u64(b, 173080, 8751179571608777321) in
  let w4 = buf_set_u64(b, 173088, 8243106225227309149) in
  let w5 = buf_set_u64(b, 173096, 4332574400930214701) in
  let w6 = buf_set_u64(b, 173104, 3271706165590122851) in
  let w7 = buf_set_u64(b, 173112, 8245937412991248740) in
  let w8 = buf_set_u64(b, 173120, 8390891584100515449) in
  let w9 = buf_set_u64(b, 173128, 6734134265155100765) in
  let w10 = buf_set_u64(b, 173136, 10) in
  let w11 = buf_set_u64(b, 173144, 7165064483209180463) in
  let w12 = buf_set_u64(b, 173152, 8675448462125263969) in
  let w13 = buf_set_u64(b, 173160, 8315667409661813605) in
  let w14 = buf_set_u64(b, 173168, 7598827579867817311) in
  let w15 = buf_set_u64(b, 173176, 3343204121126596207) in
  let w16 = buf_set_u64(b, 173184, 6712421) in
  let w17 = buf_set_u64(b, 173192, 0) in
  let w18 = buf_set_u64(b, 173200, 0) in
  let w19 = buf_set_u64(b, 173208, 0) in
  let w20 = buf_set_u64(b, 173216, 7018360988809241211) in
  let w21 = buf_set_u64(b, 173224, 8246765065116939116) in
  let w22 = buf_set_u64(b, 173232, 5716832790299964015) in
  let w23 = buf_set_u64(b, 173240, 5719376154223465804) in
  let w24 = buf_set_u64(b, 173248, 5641115111219289936) in
  let w25 = buf_set_u64(b, 173256, 6864983707666833223) in
  let w26 = buf_set_u64(b, 173264, 2469464948024956242) in
  let w27 = buf_set_u64(b, 173272, 7953758733700637228) in
  let w28 = buf_set_u64(b, 173280, 7813594055249109604) in
  let w29 = buf_set_u64(b, 173288, 2462380953975747701) in
  let w30 = buf_set_u64(b, 173296, 147004223599) in
  let w31 = buf_set_u64(b, 173304, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 5.
fn w30_pkg_work_4_init_ext2_pool_5(b:int) -> int =
  let w0 = buf_set_u64(b, 173312, 8246765065116939116) in
  let w1 = buf_set_u64(b, 173320, 5932736192064942703) in
  let w2 = buf_set_u64(b, 173328, 5931033310968373061) in
  let w3 = buf_set_u64(b, 173336, 5070845670555213637) in
  let w4 = buf_set_u64(b, 173344, 2462380772880566593) in
  let w5 = buf_set_u64(b, 173352, 2478227059687386979) in
  let w6 = buf_set_u64(b, 173360, 8391732706658296378) in
  let w7 = buf_set_u64(b, 173368, 11532564852585) in
  let w8 = buf_set_u64(b, 173376, 7218537336994554222) in
  let w9 = buf_set_u64(b, 173384, 29382749080023913) in
  let w10 = buf_set_u64(b, 173392, 7165064483209180463) in
  let w11 = buf_set_u64(b, 173400, 8675448462125263969) in
  let w12 = buf_set_u64(b, 173408, 8315667409661813605) in
  let w13 = buf_set_u64(b, 173416, 8102936034388635231) in
  let w14 = buf_set_u64(b, 173424, 7380385139347649633) in
  let w15 = buf_set_u64(b, 173432, 0) in
  let w16 = buf_set_u64(b, 173440, 0) in
  let w17 = buf_set_u64(b, 173448, 0) in
  let w18 = buf_set_u64(b, 173456, 0) in
  let w19 = buf_set_u64(b, 173464, 0) in
  let w20 = buf_set_u64(b, 173472, 7018360988809241211) in
  let w21 = buf_set_u64(b, 173480, 8246765065116939116) in
  let w22 = buf_set_u64(b, 173488, 5932736192064942703) in
  let w23 = buf_set_u64(b, 173496, 5931033310968373061) in
  let w24 = buf_set_u64(b, 173504, 5070845670555213637) in
  let w25 = buf_set_u64(b, 173512, 2462380772880566593) in
  let w26 = buf_set_u64(b, 173520, 2478227059687386979) in
  let w27 = buf_set_u64(b, 173528, 7311146993654309434) in
  let w28 = buf_set_u64(b, 173536, 7166460042653819949) in
  let w29 = buf_set_u64(b, 173544, 175972968) in
  let w30 = buf_set_u64(b, 173552, 8028075772644649325) in
  let w31 = buf_set_u64(b, 173560, 121364710174062) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 6.
fn w30_pkg_work_4_init_ext2_pool_6(b:int) -> int =
  let w0 = buf_set_u64(b, 173568, 8028075772644649325) in
  let w1 = buf_set_u64(b, 173576, 111516299177326) in
  let w2 = buf_set_u64(b, 173584, 8028075772644649325) in
  let w3 = buf_set_u64(b, 173592, 8747795266263199086) in
  let w4 = buf_set_u64(b, 173600, 0) in
  let w5 = buf_set_u64(b, 173608, 7018360988809241211) in
  let w6 = buf_set_u64(b, 173616, 8246765065116939116) in
  let w7 = buf_set_u64(b, 173624, 5136721659392324207) in
  let w8 = buf_set_u64(b, 173632, 4998800213844181330) in
  let w9 = buf_set_u64(b, 173640, 4994596738024687438) in
  let w10 = buf_set_u64(b, 173648, 5711513512296662094) in
  let w11 = buf_set_u64(b, 173656, 7885630470969509202) in
  let w12 = buf_set_u64(b, 173664, 9634068596416877) in
  let w13 = buf_set_u64(b, 173672, 7578825307184193902) in
  let w14 = buf_set_u64(b, 173680, 114) in
  let w15 = buf_set_u64(b, 173688, 8299401247563473262) in
  let w16 = buf_set_u64(b, 173696, 7022364357790166900) in
  let w17 = buf_set_u64(b, 173704, 29556) in
  let w18 = buf_set_u64(b, 173712, 8299401247563473262) in
  let w19 = buf_set_u64(b, 173720, 7597125265117048692) in
  let w20 = buf_set_u64(b, 173728, 116) in
  let w21 = buf_set_u64(b, 173736, 7146479742956626286) in
  let w22 = buf_set_u64(b, 173744, 32203791141135720) in
  let w23 = buf_set_u64(b, 173752, 8227343653525545326) in
  let w24 = buf_set_u64(b, 173760, 28277) in
  let w25 = buf_set_u64(b, 173768, 7867055683335905646) in
  let w26 = buf_set_u64(b, 173776, 111524889256801) in
  let w27 = buf_set_u64(b, 173784, 7794998089297977710) in
  let w28 = buf_set_u64(b, 173792, 2020961897) in
  let w29 = buf_set_u64(b, 173800, 7310580710873705773) in
  let w30 = buf_set_u64(b, 173808, 29811) in
  let w31 = buf_set_u64(b, 173816, 133480762729846) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 7.
fn w30_pkg_work_4_init_ext2_pool_7(b:int) -> int =
  let w0 = buf_set_u64(b, 173824, 7146478586603925097) in
  let w1 = buf_set_u64(b, 173832, 1801676136) in
  let w2 = buf_set_u64(b, 173840, 7378429390641065577) in
  let w3 = buf_set_u64(b, 173848, 7738140083767572585) in
  let w4 = buf_set_u64(b, 173856, 0) in
  let w5 = buf_set_u64(b, 173864, 7598247079570730601) in
  let w6 = buf_set_u64(b, 173872, 7020387745351432550) in
  let w7 = buf_set_u64(b, 173880, 31090) in
  let w8 = buf_set_u64(b, 173888, 7377289179903192681) in
  let w9 = buf_set_u64(b, 173896, 448612362285) in
  let w10 = buf_set_u64(b, 173904, 7953764182908104297) in
  let w11 = buf_set_u64(b, 173912, 29400259774736483) in
  let w12 = buf_set_u64(b, 173920, 3276778200027460977) in
  let w13 = buf_set_u64(b, 173928, 32760401606370678) in
  let w14 = buf_set_u64(b, 173936, 3276778200027460977) in
  let w15 = buf_set_u64(b, 173944, 7307199442018265451) in
  let w16 = buf_set_u64(b, 173952, 27491) in
  let w17 = buf_set_u64(b, 173960, 3276778200027460977) in
  let w18 = buf_set_u64(b, 173968, 8028075781017200996) in
  let w19 = buf_set_u64(b, 173976, 110) in
  let w20 = buf_set_u64(b, 173984, 3276778200027460977) in
  let w21 = buf_set_u64(b, 173992, 3271705053243533670) in
  let w22 = buf_set_u64(b, 174000, 25705) in
  let w23 = buf_set_u64(b, 174008, 3276778200027460977) in
  let w24 = buf_set_u64(b, 174016, 127978821219177) in
  let w25 = buf_set_u64(b, 174024, 8317976083554067301) in
  let w26 = buf_set_u64(b, 174032, 521392565620) in
  let w27 = buf_set_u64(b, 174040, 7238799923333784421) in
  let w28 = buf_set_u64(b, 174048, 126917046199655) in
  let w29 = buf_set_u64(b, 174056, 3270854873190594149) in
  let w30 = buf_set_u64(b, 174064, 12918) in
  let w31 = buf_set_u64(b, 174072, 7162245557575576675) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static ext2 pool string chunk 8.
fn w30_pkg_work_4_init_ext2_pool_8(b:int) -> int =
  let w0 = buf_set_u64(b, 174080, 107) in
  let w1 = buf_set_u64(b, 174088, 8390891583333559395) in
  let w2 = buf_set_u64(b, 174096, 118074647274285) in
  (w0 + w1 + w2) != 999999999 ? b : b;

effect(mmap)
effect(mmap)
/// Initialize static help tail string chunk 0.
fn w30_pkg_work_4_init_help_tail_0(b:int) -> int =
  let w0 = buf_set_u64(b, 174104, 7575089895587192864) in
  let w1 = buf_set_u64(b, 174112, 8030604489099864430) in
  let w2 = buf_set_u64(b, 174120, 8244230739267380586) in
  let w3 = buf_set_u64(b, 174128, 2323427990172885861) in
  let w4 = buf_set_u64(b, 174136, 7305808869231639643) in
  let w5 = buf_set_u64(b, 174144, 3255358299703568174) in
  let w6 = buf_set_u64(b, 174152, 3255394893662614119) in
  let w7 = buf_set_u64(b, 174160, 2314885437356601961) in
  let w8 = buf_set_u64(b, 174168, 7235443362128470048) in
  let w9 = buf_set_u64(b, 174176, 7163380306305294437) in
  let w10 = buf_set_u64(b, 174184, 2314885530818447965) in
  let w11 = buf_set_u64(b, 174192, 7142820490950043424) in
  let w12 = buf_set_u64(b, 174200, 4332590811782737519) in
  let w13 = buf_set_u64(b, 174208, 3275352116233728624) in
  let w14 = buf_set_u64(b, 174216, 8245937412991248740) in
  let w15 = buf_set_u64(b, 174224, 8027716008613527161) in
  let w16 = buf_set_u64(b, 174232, 8314054125409367155) in
  let w17 = buf_set_u64(b, 174240, 8603398620390239595) in
  let w18 = buf_set_u64(b, 174248, 2334950820475265837) in
  let w19 = buf_set_u64(b, 174256, 7310597203715908193) in
  let w20 = buf_set_u64(b, 174264, 3343757137006256941) in
  let w21 = buf_set_u64(b, 174272, 2314861604869469034) in
  let w22 = buf_set_u64(b, 174280, 7599093333933170720) in
  let w23 = buf_set_u64(b, 174288, 7522819410547991908) in
  let w24 = buf_set_u64(b, 174296, 8171062834645726063) in
  let w25 = buf_set_u64(b, 174304, 5715993855316419957) in
  let w26 = buf_set_u64(b, 174312, 7811887318195707982) in
  let w27 = buf_set_u64(b, 174320, 2314885530817027429) in
  let w28 = buf_set_u64(b, 174328, 8391732706658295840) in
  let w29 = buf_set_u64(b, 174336, 8031170737587777385) in
  let w30 = buf_set_u64(b, 174344, 7309464499251996018) in
  let w31 = buf_set_u64(b, 174352, 2323415882559414642) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 1.
fn w30_pkg_work_4_init_help_tail_1(b:int) -> int =
  let w0 = buf_set_u64(b, 174360, 8031718175276364584) in
  let w1 = buf_set_u64(b, 174368, 3251720355751163244) in
  let w2 = buf_set_u64(b, 174376, 2308703321812461613) in
  let w3 = buf_set_u64(b, 174384, 7020584191467200544) in
  let w4 = buf_set_u64(b, 174392, 7954892055144458612) in
  let w5 = buf_set_u64(b, 174400, 4332588637590024051) in
  let w6 = buf_set_u64(b, 174408, 8315666280055336813) in
  let w7 = buf_set_u64(b, 174416, 8314034333276643390) in
  let w8 = buf_set_u64(b, 174424, 6566350946931666021) in
  let w9 = buf_set_u64(b, 174432, 6730753206938709293) in
  let w10 = buf_set_u64(b, 174440, 7161124111545883424) in
  let w11 = buf_set_u64(b, 174448, 8246140895806975333) in
  let w12 = buf_set_u64(b, 174456, 8246126537698010735) in
  let w13 = buf_set_u64(b, 174464, 8316510675038463599) in
  let w14 = buf_set_u64(b, 174472, 2314885530453372527) in
  let w15 = buf_set_u64(b, 174480, 8532478930838364192) in
  let w16 = buf_set_u64(b, 174488, 8245936360724376933) in
  let w17 = buf_set_u64(b, 174496, 7308609247802847277) in
  let w18 = buf_set_u64(b, 174504, 7594880358905902190) in
  let w19 = buf_set_u64(b, 174512, 7306087010452661612) in
  let w20 = buf_set_u64(b, 174520, 7582971325181275756) in
  let w21 = buf_set_u64(b, 174528, 8316510735303012462) in
  let w22 = buf_set_u64(b, 174536, 8299339557719928431) in
  let w23 = buf_set_u64(b, 174544, 5629626413661318497) in
  let w24 = buf_set_u64(b, 174552, 7956009158016966749) in
  let w25 = buf_set_u64(b, 174560, 7021218897662730597) in
  let w26 = buf_set_u64(b, 174568, 8392847328032352611) in
  let w27 = buf_set_u64(b, 174576, 2314861604327420773) in
  let w28 = buf_set_u64(b, 174584, 8386105065397559328) in
  let w29 = buf_set_u64(b, 174592, 8317697111452120681) in
  let w30 = buf_set_u64(b, 174600, 7521983764246655599) in
  let w31 = buf_set_u64(b, 174608, 3345160105270000672) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 2.
fn w30_pkg_work_4_init_help_tail_2(b:int) -> int =
  let w0 = buf_set_u64(b, 174616, 8171062701498200935) in
  let w1 = buf_set_u64(b, 174624, 8030879308286485877) in
  let w2 = buf_set_u64(b, 174632, 8531274741948890734) in
  let w3 = buf_set_u64(b, 174640, 3273676477861031023) in
  let w4 = buf_set_u64(b, 174648, 7594230491737191539) in
  let w5 = buf_set_u64(b, 174656, 6735540540728894834) in
  let w6 = buf_set_u64(b, 174664, 2314885530818453514) in
  let w7 = buf_set_u64(b, 174672, 8371458841601401198) in
  let w8 = buf_set_u64(b, 174680, 8462876619301940837) in
  let w9 = buf_set_u64(b, 174688, 7810759558480797806) in
  let w10 = buf_set_u64(b, 174696, 7955956325911062318) in
  let w11 = buf_set_u64(b, 174704, 8030879308269778288) in
  let w12 = buf_set_u64(b, 174712, 7017220842222272110) in
  let w13 = buf_set_u64(b, 174720, 2332131706937304435) in
  let w14 = buf_set_u64(b, 174728, 7308044090248867163) in
  let w15 = buf_set_u64(b, 174736, 6729905483401946222) in
  let w16 = buf_set_u64(b, 174744, 8227354613270797088) in
  let w17 = buf_set_u64(b, 174752, 7310315698720175983) in
  let w18 = buf_set_u64(b, 174760, 7020109258500546653) in
  let w19 = buf_set_u64(b, 174768, 8083244923696801123) in
  let w20 = buf_set_u64(b, 174776, 8079569247801864050) in
  let w21 = buf_set_u64(b, 174784, 7651164333248245618) in
  let w22 = buf_set_u64(b, 174792, 3255358300223336307) in
  let w23 = buf_set_u64(b, 174800, 7161128523522010999) in
  let w24 = buf_set_u64(b, 174808, 7594020531974909285) in
  let w25 = buf_set_u64(b, 174816, 8315180351696501108) in
  let w26 = buf_set_u64(b, 174824, 2314885530453364256) in
  let w27 = buf_set_u64(b, 174832, 8532478930838364192) in
  let w28 = buf_set_u64(b, 174840, 8245936360724376933) in
  let w29 = buf_set_u64(b, 174848, 7310012280675984173) in
  let w30 = buf_set_u64(b, 174856, 3345160105270000672) in
  let w31 = buf_set_u64(b, 174864, 8101528486646018919) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 3.
fn w30_pkg_work_4_init_help_tail_3(b:int) -> int =
  let w0 = buf_set_u64(b, 174872, 7957705966470001781) in
  let w1 = buf_set_u64(b, 174880, 7161112828669796414) in
  let w2 = buf_set_u64(b, 174888, 7881701908278044011) in
  let w3 = buf_set_u64(b, 174896, 8029404858473799013) in
  let w4 = buf_set_u64(b, 174904, 8459293014688231981) in
  let w5 = buf_set_u64(b, 174912, 2314885530453370227) in
  let w6 = buf_set_u64(b, 174920, 8532478930838364192) in
  let w7 = buf_set_u64(b, 174928, 8245936360724376933) in
  let w8 = buf_set_u64(b, 174936, 7871201894337703981) in
  let w9 = buf_set_u64(b, 174944, 4500053901757998191) in
  let w10 = buf_set_u64(b, 174952, 8319403537409326112) in
  let w11 = buf_set_u64(b, 174960, 4332531485567576622) in
  let w12 = buf_set_u64(b, 174968, 4496684151888308578) in
  let w13 = buf_set_u64(b, 174976, 8386104319403244576) in
  let w14 = buf_set_u64(b, 174984, 8462391747555369022) in
  let w15 = buf_set_u64(b, 174992, 2323415882726518388) in
  let w16 = buf_set_u64(b, 175000, 8103505641671044443) in
  let w17 = buf_set_u64(b, 175008, 6723346913928246061) in
  let w18 = buf_set_u64(b, 175016, 7450208748102834976) in
  let w19 = buf_set_u64(b, 175024, 7306919375752164453) in
  let w20 = buf_set_u64(b, 175032, 746874538170134132) in
  let w21 = buf_set_u64(b, 175040, 7935377865776832544) in
  let w22 = buf_set_u64(b, 175048, 7310518008930727009) in
  let w23 = buf_set_u64(b, 175056, 7809632275681735534) in
  let w24 = buf_set_u64(b, 175064, 4332574392055915113) in
  let w25 = buf_set_u64(b, 175072, 8315666280055336813) in
  let w26 = buf_set_u64(b, 175080, 7091318253804068926) in
  let w27 = buf_set_u64(b, 175088, 7651174241738711410) in
  let w28 = buf_set_u64(b, 175096, 3255358299703242611) in
  let w29 = buf_set_u64(b, 175104, 8079585779249345903) in
  let w30 = buf_set_u64(b, 175112, 7593681830921593697) in
  let w31 = buf_set_u64(b, 175120, 8316510683661952110) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 4.
fn w30_pkg_work_4_init_help_tail_4(b:int) -> int =
  let w0 = buf_set_u64(b, 175128, 2314885530453372527) in
  let w1 = buf_set_u64(b, 175136, 8532478930838364192) in
  let w2 = buf_set_u64(b, 175144, 8245936360724376933) in
  let w3 = buf_set_u64(b, 175152, 8243105122543297581) in
  let w4 = buf_set_u64(b, 175160, 3345160105270000672) in
  let w5 = buf_set_u64(b, 175168, 8303547265477210986) in
  let w6 = buf_set_u64(b, 175176, 8030879308269512052) in
  let w7 = buf_set_u64(b, 175184, 2314885530817019502) in
  let w8 = buf_set_u64(b, 175192, 7311146993654308896) in
  let w9 = buf_set_u64(b, 175200, 8606710280961353517) in
  let w10 = buf_set_u64(b, 175208, 7378429390636740197) in
  let w11 = buf_set_u64(b, 175216, 7306087010452666473) in
  let w12 = buf_set_u64(b, 175224, 2323407112201776748) in
  let w13 = buf_set_u64(b, 175232, 8391162085809418812) in
  let w14 = buf_set_u64(b, 175240, 2308726403017959982) in
  let w15 = buf_set_u64(b, 175248, 7020584191467200544) in
  let w16 = buf_set_u64(b, 175256, 8459843869712214388) in
  let w17 = buf_set_u64(b, 175264, 8246782937432993126) in
  let w18 = buf_set_u64(b, 175272, 7237123231217643109) in
  let w19 = buf_set_u64(b, 175280, 4496410364949195877) in
  let w20 = buf_set_u64(b, 175288, 8315181416903228448) in
  let w21 = buf_set_u64(b, 175296, 738148813892103796) in
  let w22 = buf_set_u64(b, 175304, 7935377865776832544) in
  let w23 = buf_set_u64(b, 175312, 7450974022309344353) in
  let w24 = buf_set_u64(b, 175320, 4332574370777884277) in
  let w25 = buf_set_u64(b, 175328, 7450975151600201581) in
  let w26 = buf_set_u64(b, 175336, 8171062701498197621) in
  let w27 = buf_set_u64(b, 175344, 8030879308286485877) in
  let w28 = buf_set_u64(b, 175352, 2314885530817019502) in
  let w29 = buf_set_u64(b, 175360, 7311146993654308896) in
  let w30 = buf_set_u64(b, 175368, 7955940134806316845) in
  let w31 = buf_set_u64(b, 175376, 7306087010452664166) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 5.
fn w30_pkg_work_4_init_help_tail_5(b:int) -> int =
  let w0 = buf_set_u64(b, 175384, 2323407112201776748) in
  let w1 = buf_set_u64(b, 175392, 8030883942551596379) in
  let w2 = buf_set_u64(b, 175400, 2314885530453373810) in
  let w3 = buf_set_u64(b, 175408, 8532478930838364192) in
  let w4 = buf_set_u64(b, 175416, 8083229560631930213) in
  let w5 = buf_set_u64(b, 175424, 4332590811782475634) in
  let w6 = buf_set_u64(b, 175432, 7450975151600201581) in
  let w7 = buf_set_u64(b, 175440, 8171062701498197621) in
  let w8 = buf_set_u64(b, 175448, 8030879308286485877) in
  let w9 = buf_set_u64(b, 175456, 2314885530817019502) in
  let w10 = buf_set_u64(b, 175464, 7311146993654308896) in
  let w11 = buf_set_u64(b, 175472, 7306858838511544109) in
  let w12 = buf_set_u64(b, 175480, 4332574392055915886) in
  let w13 = buf_set_u64(b, 175488, 7450975151600201581) in
  let w14 = buf_set_u64(b, 175496, 8171062701498197621) in
  let w15 = buf_set_u64(b, 175504, 8030879308286485877) in
  let w16 = buf_set_u64(b, 175512, 2314885530817019502) in
  let w17 = buf_set_u64(b, 175520, 7311146993654308896) in
  let w18 = buf_set_u64(b, 175528, 7147882681004223533) in
  let w19 = buf_set_u64(b, 175536, 8100677641950149664) in
  let w20 = buf_set_u64(b, 175544, 7955998168388102511) in
  let w21 = buf_set_u64(b, 175552, 7954882443255488574) in
  let w22 = buf_set_u64(b, 175560, 7955998168353962601) in
  let w23 = buf_set_u64(b, 175568, 8101253842009333822) in
  let w24 = buf_set_u64(b, 175576, 8031093708334055028) in
  let w25 = buf_set_u64(b, 175584, 2332106083330319723) in
  let w26 = buf_set_u64(b, 175592, 7308044090248867163) in
  let w27 = buf_set_u64(b, 175600, 6729905483401946222) in
  let w28 = buf_set_u64(b, 175608, 7162263158347619104) in
  let w29 = buf_set_u64(b, 175616, 8246126576403051637) in
  let w30 = buf_set_u64(b, 175624, 8105463816233513061) in
  let w31 = buf_set_u64(b, 175632, 3270850771313255794) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 6.
fn w30_pkg_work_4_init_help_tail_6(b:int) -> int =
  let w0 = buf_set_u64(b, 175640, 7310028825007714152) in
  let w1 = buf_set_u64(b, 175648, 7309955054397710704) in
  let w2 = buf_set_u64(b, 175656, 7240790318401218931) in
  let w3 = buf_set_u64(b, 175664, 2332129486505602681) in
  let w4 = buf_set_u64(b, 175672, 8245929725129469275) in
  let w5 = buf_set_u64(b, 175680, 8387223562211175801) in
  let w6 = buf_set_u64(b, 175688, 2332111739280769568) in
  let w7 = buf_set_u64(b, 175696, 7523097587057765723) in
  let w8 = buf_set_u64(b, 175704, 8386104319403240820) in
  let w9 = buf_set_u64(b, 175712, 6566350946914364960) in
  let w10 = buf_set_u64(b, 175720, 3274246050619534637) in
  let w11 = buf_set_u64(b, 175728, 746839014261811571) in
  let w12 = buf_set_u64(b, 175736, 7863320271738904608) in
  let w13 = buf_set_u64(b, 175744, 7957695015158966121) in
  let w14 = buf_set_u64(b, 175752, 7871201907189772333) in
  let w15 = buf_set_u64(b, 175760, 4500348806997044833) in
  let w16 = buf_set_u64(b, 175768, 2332131698346973984) in
  let w17 = buf_set_u64(b, 175776, 8243107317368565083) in
  let w18 = buf_set_u64(b, 175784, 3273676473566326829) in
  let w19 = buf_set_u64(b, 175792, 2308760509185292660) in
  let w20 = buf_set_u64(b, 175800, 7596763468793913376) in
  let w21 = buf_set_u64(b, 175808, 3273676477859721831) in
  let w22 = buf_set_u64(b, 175816, 8030828670369950054) in
  let w23 = buf_set_u64(b, 175824, 8967639025643123317) in
  let w24 = buf_set_u64(b, 175832, 8083509858973085555) in
  let w25 = buf_set_u64(b, 175840, 7164793139668991609) in
  let w26 = buf_set_u64(b, 175848, 3268241540244269428) in
  let w27 = buf_set_u64(b, 175856, 8083242686035683629) in
  let w28 = buf_set_u64(b, 175864, 8751669928226485369) in
  let w29 = buf_set_u64(b, 175872, 2314885437358040432) in
  let w30 = buf_set_u64(b, 175880, 8243673560336310304) in
  let w31 = buf_set_u64(b, 175888, 7311080997421413473) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
/// Initialize static help tail string chunk 7.
fn w30_pkg_work_4_init_help_tail_7(b:int) -> int =
  let w0 = buf_set_u64(b, 175896, 8030828670705101170) in
  let w1 = buf_set_u64(b, 175904, 8967639025643123317) in
  let w2 = buf_set_u64(b, 175912, 8083509858973085555) in
  let w3 = buf_set_u64(b, 175920, 7164793139148897913) in
  let w4 = buf_set_u64(b, 175928, 7150625760870361460) in
  let w5 = buf_set_u64(b, 175936, 8030879308268794721) in
  let w6 = buf_set_u64(b, 175944, 7955939889552309870) in
  let w7 = buf_set_u64(b, 175952, 7526774399948711270) in
  let w8 = buf_set_u64(b, 175960, 8315175953951977071) in
  let w9 = buf_set_u64(b, 175968, 2653) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) != 999999999 ? b : b;

effect(mmap)
/// Initialize all static ext2 pool string pool chunks.
fn w30_pkg_work_4_init_ext2_pool(b:int) -> int =
  let _q0 = w30_pkg_work_4_init_ext2_pool_0(b) in
  let _q1 = w30_pkg_work_4_init_ext2_pool_1(b) in
  let _q2 = w30_pkg_work_4_init_ext2_pool_2(b) in
  let _q3 = w30_pkg_work_4_init_ext2_pool_3(b) in
  let _q4 = w30_pkg_work_4_init_ext2_pool_4(b) in
  let _q5 = w30_pkg_work_4_init_ext2_pool_5(b) in
  let _q6 = w30_pkg_work_4_init_ext2_pool_6(b) in
  let _q7 = w30_pkg_work_4_init_ext2_pool_7(b) in
  let _q8 = w30_pkg_work_4_init_ext2_pool_8(b) in
  let _ht0 = w30_pkg_work_4_init_help_tail_0(b) in
  let _ht1 = w30_pkg_work_4_init_help_tail_1(b) in
  let _ht2 = w30_pkg_work_4_init_help_tail_2(b) in
  let _ht3 = w30_pkg_work_4_init_help_tail_3(b) in
  let _ht4 = w30_pkg_work_4_init_help_tail_4(b) in
  let _ht5 = w30_pkg_work_4_init_help_tail_5(b) in
  let _ht6 = w30_pkg_work_4_init_help_tail_6(b) in
  let _ht7 = w30_pkg_work_4_init_help_tail_7(b) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _ht0 + _ht1 + _ht2 + _ht3 + _ht4 + _ht5 + _ht6 + _ht7) != 999999999 ? b : b;

// --- Core runtime link helpers (zero-libc pure-GS) ---
effect(mmap)
/// Initialize static stateful pool string chunk 0.
fn w30_pkg_work_4_init_stateful_pool_0(b:int) -> int =
  let w0 = buf_set_u64(b, 200000, 2336936577129475669) in
  let w1 = buf_set_u64(b, 200008, 2338620986111386994) in
  let w2 = buf_set_u64(b, 200016, 2322295433015421286) in
  let w3 = buf_set_u64(b, 200024, 7953764182689868103) in
  let w4 = buf_set_u64(b, 200032, 7596848471616743523) in
  let w5 = buf_set_u64(b, 200040, 8675375872919806068) in
  let w6 = buf_set_u64(b, 200048, 8223692085299144052) in
  let w7 = buf_set_u64(b, 200056, 6998720764907057253) in
  let w8 = buf_set_u64(b, 200064, 7935470565364622706) in
  let w9 = buf_set_u64(b, 200072, 8458077195328910433) in
  let w10 = buf_set_u64(b, 200080, 754762408801560692) in
  let w11 = buf_set_u64(b, 200088, 0) in
  let w12 = buf_set_u64(b, 200096, 2477381552340955938) in
  let w13 = buf_set_u64(b, 200104, 0) in
  let w14 = buf_set_u64(b, 200112, 7310583690417932923) in
  let w15 = buf_set_u64(b, 200120, 3196811504475337581) in
  let w16 = buf_set_u64(b, 200128, 7022360263556866058) in
  let w17 = buf_set_u64(b, 200136, 2308706344191533676) in
  let w18 = buf_set_u64(b, 200144, 8387236764689834528) in
  let w19 = buf_set_u64(b, 200152, 2314861393370692130) in
  let w20 = buf_set_u64(b, 200160, 7597125488588714530) in
  let w21 = buf_set_u64(b, 200168, 733013754326968174) in
  let w22 = buf_set_u64(b, 200176, 8316308364994945056) in
  let w23 = buf_set_u64(b, 200184, 734122173319245673) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 1.
fn w30_pkg_work_4_init_stateful_pool_1(b:int) -> int =
  let w0 = buf_set_u64(b, 200192, 2685) in
  let w1 = buf_set_u64(b, 200200, 7521982393043913339) in
  let w2 = buf_set_u64(b, 200208, 7431537769171742053) in
  let w3 = buf_set_u64(b, 200216, 8227906526269091187) in
  let w4 = buf_set_u64(b, 200224, 3271974472196125541) in
  let w5 = buf_set_u64(b, 200232, 3564086128738919788) in
  let w6 = buf_set_u64(b, 200240, 8531262590495108130) in
  let w7 = buf_set_u64(b, 200248, 2482168890276539489) in
  let w8 = buf_set_u64(b, 200256, 3834926340430241850) in
  let w9 = buf_set_u64(b, 200264, 3474865974181771364) in
  let w10 = buf_set_u64(b, 200272, 4051323458034937909) in
  let w11 = buf_set_u64(b, 200280, 7365416614821705828) in
  let w12 = buf_set_u64(b, 200288, 7076898162278031922) in
  let w13 = buf_set_u64(b, 200296, 4122027539569074483) in
  let w14 = buf_set_u64(b, 200304, 7004846963516716342) in
  let w15 = buf_set_u64(b, 200312, 4051099157726770788) in
  let w16 = buf_set_u64(b, 200320, 2314861393137252665) in
  let w17 = buf_set_u64(b, 200328, 8317129738655724322) in
  let w18 = buf_set_u64(b, 200336, 2314861393370692130) in
  let w19 = buf_set_u64(b, 200344, 7164780006066447394) in
  let w20 = buf_set_u64(b, 200352, 4189037482972627828) in
  let w21 = buf_set_u64(b, 200360, 7143307280944738336) in
  let w22 = buf_set_u64(b, 200368, 7008573462615847541) in
  let w23 = buf_set_u64(b, 200376, 3184080370609120627) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 2.
fn w30_pkg_work_4_init_stateful_pool_2(b:int) -> int =
  let w0 = buf_set_u64(b, 200384, 7022360263556866058) in
  let w1 = buf_set_u64(b, 200392, 2308706344191533676) in
  let w2 = buf_set_u64(b, 200400, 8387236764689834528) in
  let w3 = buf_set_u64(b, 200408, 2314861393370692130) in
  let w4 = buf_set_u64(b, 200416, 7597125488588714530) in
  let w5 = buf_set_u64(b, 200424, 733013754326968174) in
  let w6 = buf_set_u64(b, 200432, 8317415637477629984) in
  let w7 = buf_set_u64(b, 200440, 2308706538453219874) in
  let w8 = buf_set_u64(b, 200448, 2478510793649496608) in
  let w9 = buf_set_u64(b, 200456, 8243121559043186746) in
  let w10 = buf_set_u64(b, 200464, 7017575154563966326) in
  let w11 = buf_set_u64(b, 200472, 7308895138223562860) in
  let w12 = buf_set_u64(b, 200480, 7598452624910283365) in
  let w13 = buf_set_u64(b, 200488, 8243593323036634727) in
  let w14 = buf_set_u64(b, 200496, 8746589041877611887) in
  let w15 = buf_set_u64(b, 200504, 7164780006066447392) in
  let w16 = buf_set_u64(b, 200512, 7234303221205311604) in
  let w17 = buf_set_u64(b, 200520, 2318917737707037472) in
  let w18 = buf_set_u64(b, 200528, 7164775612281090630) in
  let w19 = buf_set_u64(b, 200536, 8390045716468801657) in
  let w20 = buf_set_u64(b, 200544, 8388361561057882912) in
  let w21 = buf_set_u64(b, 200552, 7381240851581643897) in
  let w22 = buf_set_u64(b, 200560, 7306000097029287712) in
  let w23 = buf_set_u64(b, 200568, 8245844818041988454) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 3.
fn w30_pkg_work_4_init_stateful_pool_3(b:int) -> int =
  let w0 = buf_set_u64(b, 200576, 7164775539133539616) in
  let w1 = buf_set_u64(b, 200584, 6998721782646841445) in
  let w2 = buf_set_u64(b, 200592, 8391162025513153312) in
  let w3 = buf_set_u64(b, 200600, 8390048297554830437) in
  let w4 = buf_set_u64(b, 200608, 8031924140501067112) in
  let w5 = buf_set_u64(b, 200616, 2308706284300626802) in
  let w6 = buf_set_u64(b, 200624, 7598532953533194784) in
  let w7 = buf_set_u64(b, 200632, 9010066919480520303) in
  let w8 = buf_set_u64(b, 200640, 10) in
  let w9 = buf_set_u64(b, 200648, 7521982393043913339) in
  let w10 = buf_set_u64(b, 200656, 7431537769171742053) in
  let w11 = buf_set_u64(b, 200664, 7147042615700172147) in
  let w12 = buf_set_u64(b, 200672, 8751735899025141103) in
  let w13 = buf_set_u64(b, 200680, 3270005229758144813) in
  let w14 = buf_set_u64(b, 200688, 2459000624606490998) in
  let w15 = buf_set_u64(b, 200696, 8031151192465831525) in
  let w16 = buf_set_u64(b, 200704, 7291386217398674034) in
  let w17 = buf_set_u64(b, 200712, 3760894032153425208) in
  let w18 = buf_set_u64(b, 200720, 3546692876114407481) in
  let w19 = buf_set_u64(b, 200728, 3991092197476022329) in
  let w20 = buf_set_u64(b, 200736, 3558461847553336887) in
  let w21 = buf_set_u64(b, 200744, 7076617796191478326) in
  let w22 = buf_set_u64(b, 200752, 3977582695620688180) in
  let w23 = buf_set_u64(b, 200760, 7293691953783529782) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 4.
fn w30_pkg_work_4_init_stateful_pool_4(b:int) -> int =
  let w0 = buf_set_u64(b, 200768, 732998455638177848) in
  let w1 = buf_set_u64(b, 200776, 8316308364994945056) in
  let w2 = buf_set_u64(b, 200784, 3184080370608795497) in
  let w3 = buf_set_u64(b, 200792, 7022360263556866058) in
  let w4 = buf_set_u64(b, 200800, 2308706344191533676) in
  let w5 = buf_set_u64(b, 200808, 7020389940116660768) in
  let w6 = buf_set_u64(b, 200816, 3184080370608073076) in
  let w7 = buf_set_u64(b, 200824, 8232995056196263946) in
  let w8 = buf_set_u64(b, 200832, 3205853888102162789) in
  let w9 = buf_set_u64(b, 200840, 7152131145627344906) in
  let w10 = buf_set_u64(b, 200848, 8872155185475971444) in
  let w11 = buf_set_u64(b, 200856, 7381155835655367805) in
  let w12 = buf_set_u64(b, 200864, 3467835632731386726) in
  let w13 = buf_set_u64(b, 200872, 7882832213675346476) in
  let w14 = buf_set_u64(b, 200880, 4189024327320889697) in
  let w15 = buf_set_u64(b, 200888, 7575652845172305952) in
  let w16 = buf_set_u64(b, 200896, 6566312176346031476) in
  let w17 = buf_set_u64(b, 200904, 7166108953448426589) in
  let w18 = buf_set_u64(b, 200912, 4909521977844527215) in
  let w19 = buf_set_u64(b, 200920, 7358992178064487013) in
  let w20 = buf_set_u64(b, 200928, 2334386829831008114) in
  let w21 = buf_set_u64(b, 200936, 7953674066775469932) in
  let w22 = buf_set_u64(b, 200944, 8390891584407281764) in
  let w23 = buf_set_u64(b, 200952, 7306080452725466213) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 5.
fn w30_pkg_work_4_init_stateful_pool_5(b:int) -> int =
  let w0 = buf_set_u64(b, 200960, 8097879392239575918) in
  let w1 = buf_set_u64(b, 200968, 2336086654250397288) in
  let w2 = buf_set_u64(b, 200976, 8103505641670210409) in
  let w3 = buf_set_u64(b, 200984, 7017488350082786405) in
  let w4 = buf_set_u64(b, 200992, 2336349386296946542) in
  let w5 = buf_set_u64(b, 201000, 7809558844407839092) in
  let w6 = buf_set_u64(b, 201008, 8532478930843755892) in
  let w7 = buf_set_u64(b, 201016, 7306922674572245861) in
  let w8 = buf_set_u64(b, 201024, 6998720739086529651) in
  let w9 = buf_set_u64(b, 201032, 7018142473870402930) in
  let w10 = buf_set_u64(b, 201040, 8318255607306543986) in
  let w11 = buf_set_u64(b, 201048, 8246126602173161516) in
  let w12 = buf_set_u64(b, 201056, 7214879230518521711) in
  let w13 = buf_set_u64(b, 201064, 8007527081185732197) in
  let w14 = buf_set_u64(b, 201072, 7809631459536740466) in
  let w15 = buf_set_u64(b, 201080, 7526485182236815136) in
  let w16 = buf_set_u64(b, 201088, 2952232243720297) in
  let w17 = buf_set_u64(b, 201096, 7521982393043913339) in
  let w18 = buf_set_u64(b, 201104, 7431537769171742053) in
  let w19 = buf_set_u64(b, 201112, 7723503368003595635) in
  let w20 = buf_set_u64(b, 201120, 7306919307206160238) in
  let w21 = buf_set_u64(b, 201128, 8751735890100187437) in
  let w22 = buf_set_u64(b, 201136, 2314861393136940589) in
  let w23 = buf_set_u64(b, 201144, 8386113089492641058) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 6.
fn w30_pkg_work_4_init_stateful_pool_6(b:int) -> int =
  let w0 = wr64(b, 201152, 3473720209395839599) in
  let w1 = wr64(b, 201160, 3558180398380169317) in
  let w2 = wr64(b, 201168, 4062916673520286004) in
  let w3 = wr64(b, 201176, 7148678499836377393) in
  let w4 = wr64(b, 201184, 7075773361886213943) in
  let w5 = wr64(b, 201192, 3833236601482393137) in
  let w6 = wr64(b, 201200, 3690246024870835298) in
  let w7 = wr64(b, 201208, 4063988723918911031) in
  let w8 = wr64(b, 201216, 3180163906278013029) in
  let w9 = wr64(b, 201224, 7599372962107498506) in
  let w10 = wr64(b, 201232, 3467835632631376243) in
  let w11 = wr64(b, 201240, 8390052320731204140) in

  let w12 = wr64(b, 201248, 733013754326969441) in
  let w13 = wr64(b, 201256, 7955973201436221472) in
  let w14 = wr64(b, 201264, 733098807129678436) in
  let w15 = wr64(b, 201272, 7310299210289651744) in
  let w16 = wr64(b, 201280, 2308706344191533684) in
  let w17 = wr64(b, 201288, 7955997339208000032) in
  let w18 = wr64(b, 201296, 3184080370608336489) in
  let w19 = wr64(b, 201304, 7882834717674840074) in
  let w20 = wr64(b, 201312, 733063485318636147) in
  let w21 = wr64(b, 201320, 7309464668146376736) in
  let w22 = wr64(b, 201328, 7598246864632166946) in
  let w23 = wr64(b, 201336, 7599372962078418294) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 7.
fn w30_pkg_work_4_init_stateful_pool_7(b:int) -> int =
  let w0 = buf_set_u64(b, 201344, 8245933070941714277) in
  let w1 = buf_set_u64(b, 201352, 8315168235715458420) in
  let w2 = buf_set_u64(b, 201360, 8247252502080004140) in
  let w3 = buf_set_u64(b, 201368, 8245918788854772853) in
  let w4 = buf_set_u64(b, 201376, 8246782798831973221) in
  let w5 = buf_set_u64(b, 201384, 7526747998566772325) in
  let w6 = buf_set_u64(b, 201392, 7809632533412408677) in
  let w7 = buf_set_u64(b, 201400, 8390321989971440160) in
  let w8 = buf_set_u64(b, 201408, 8031170932064136307) in
  let w9 = buf_set_u64(b, 201416, 7309940795038198130) in
  let w10 = buf_set_u64(b, 201424, 2318354852128318819) in
  let w11 = buf_set_u64(b, 201432, 8030029676445724257) in
  let w12 = buf_set_u64(b, 201440, 7018135580217537650) in
  let w13 = buf_set_u64(b, 201448, 8389754676365653363) in
  let w14 = buf_set_u64(b, 201456, 7214878162162294899) in
  let w15 = buf_set_u64(b, 201464, 2338603432378921833) in
  let w16 = buf_set_u64(b, 201472, 7305804402280461925) in
  let w17 = buf_set_u64(b, 201480, 3347130481645941536) in
  let w18 = buf_set_u64(b, 201488, 7956004993090276640) in
  let w19 = buf_set_u64(b, 201496, 8241987967223341159) in
  let w20 = buf_set_u64(b, 201504, 7310589519812650085) in
  let w21 = buf_set_u64(b, 201512, 7935465019258664056) in
  let w22 = buf_set_u64(b, 201520, 7089075327424558191) in
  let w23 = buf_set_u64(b, 201528, 7306080083414051180) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 8.
fn w30_pkg_work_4_init_stateful_pool_8(b:int) -> int =
  let w0 = buf_set_u64(b, 201536, 8079576897038152814) in
  let w1 = buf_set_u64(b, 201544, 2336349386297276776) in
  let w2 = buf_set_u64(b, 201552, 7233184987983540087) in
  let w3 = buf_set_u64(b, 201560, 7809648991118831219) in
  let w4 = buf_set_u64(b, 201568, 7809645717553440108) in
  let w5 = buf_set_u64(b, 201576, 7809558848919904371) in
  let w6 = buf_set_u64(b, 201584, 8532478930843755892) in
  let w7 = buf_set_u64(b, 201592, 2338616625288999781) in
  let w8 = buf_set_u64(b, 201600, 7142830391067374192) in
  let w9 = buf_set_u64(b, 201608, 7163367052004322927) in
  let w10 = buf_set_u64(b, 201616, 5629550607522031988) in
  let w11 = buf_set_u64(b, 201624, 8603398620390236271) in
  let w12 = buf_set_u64(b, 201632, 7598539525067465760) in
  let w13 = buf_set_u64(b, 201640, 2338053341641140596) in
  let w14 = buf_set_u64(b, 201648, 7598543892949132656) in
  let w15 = buf_set_u64(b, 201656, 2334397743343300207) in
  let w16 = buf_set_u64(b, 201664, 3342908318323664995) in
  let w17 = buf_set_u64(b, 201672, 175966754) in
  let w18 = buf_set_u64(b, 201680, 7022364309382498939) in
  let w19 = buf_set_u64(b, 201688, 7935940927438419316) in
  let w20 = buf_set_u64(b, 201696, 7020389940116663663) in
  let w21 = buf_set_u64(b, 201704, 7742373267056585076) in
  let w22 = buf_set_u64(b, 201712, 7309942666547571746) in
  let w23 = buf_set_u64(b, 201720, 4189032028197579126) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 9.
fn w30_pkg_work_4_init_stateful_pool_9(b:int) -> int =
  let w0 = buf_set_u64(b, 201728, 45047492640) in
  let w1 = buf_set_u64(b, 201736, 7018360988809241211) in
  let w2 = buf_set_u64(b, 201744, 8246765065116939116) in
  let w3 = buf_set_u64(b, 201752, 5716832790299964015) in
  let w4 = buf_set_u64(b, 201760, 5719376154223465804) in
  let w5 = buf_set_u64(b, 201768, 5786357298881257296) in
  let w6 = buf_set_u64(b, 201776, 4995142160301906260) in
  let w7 = buf_set_u64(b, 201784, 5138124782596083807) in
  let w8 = buf_set_u64(b, 201792, 5494759135894260319) in
  let w9 = buf_set_u64(b, 201800, 2466321612234959906) in
  let w10 = buf_set_u64(b, 201808, 0) in
  let w11 = buf_set_u64(b, 201816, 7598263538819410978) in
  let w12 = buf_set_u64(b, 201824, 975336293) in
  let w13 = buf_set_u64(b, 201832, 2685) in
  let w14 = buf_set_u64(b, 201840, 7018360988809241211) in
  let w15 = buf_set_u64(b, 201848, 8246765065116939116) in
  let w16 = buf_set_u64(b, 201856, 5716832790299964015) in
  let w17 = buf_set_u64(b, 201864, 6007606530375177548) in
  let w18 = buf_set_u64(b, 201872, 5714581252666969940) in
  let w19 = buf_set_u64(b, 201880, 7021149392020459077) in
  let w20 = buf_set_u64(b, 201888, 147004221556) in
  let w21 = buf_set_u64(b, 201896, 1684957542) in
  let w22 = buf_set_u64(b, 201904, 7521981565278315890) in
  let w23 = buf_set_u64(b, 201912, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 10.
fn w30_pkg_work_4_init_stateful_pool_10(b:int) -> int =
  let w0 = buf_set_u64(b, 201920, 107083976763233) in
  let w1 = buf_set_u64(b, 201928, 34186468320703857) in
  let w2 = buf_set_u64(b, 201936, 28538298380477537) in
  let w3 = buf_set_u64(b, 201944, 8458438990455795555) in
  let w4 = buf_set_u64(b, 201952, 25972) in
  let w5 = buf_set_u64(b, 201960, 465490768500) in
  let w6 = buf_set_u64(b, 201968, 28555895112692336) in
  let w7 = buf_set_u64(b, 201976, 7308613710341240933) in
  let w8 = buf_set_u64(b, 201984, 29806) in
  let w9 = buf_set_u64(b, 201992, 133480762729846) in
  let w10 = buf_set_u64(b, 202000, 28559206348186223) in
  let w11 = buf_set_u64(b, 202008, 128017497353833) in
  let w12 = buf_set_u64(b, 202016, 131277444769138) in
  let w13 = buf_set_u64(b, 202024, 32783474438860643) in
  let w14 = buf_set_u64(b, 202032, 28259048196171122) in
  let w15 = buf_set_u64(b, 202040, 28554735471390563) in
  let w16 = buf_set_u64(b, 202048, 7628135) in
  let w17 = buf_set_u64(b, 202056, 128034844735589) in
  let w18 = buf_set_u64(b, 202064, 128034844732777) in
  let w19 = buf_set_u64(b, 202072, 3271706165590122851) in
  let w20 = buf_set_u64(b, 202080, 128034844732777) in
  let w21 = buf_set_u64(b, 202088, 7450191200112307819) in
  let w22 = buf_set_u64(b, 202096, 8316297357049212261) in
  let w23 = buf_set_u64(b, 202104, 104) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 11.
fn w30_pkg_work_4_init_stateful_pool_11(b:int) -> int =
  let w0 = buf_set_u64(b, 202112, 3271706165590122851) in
  let w1 = buf_set_u64(b, 202120, 461229090915) in
  let w2 = buf_set_u64(b, 202128, 1668184435) in
  let w3 = buf_set_u64(b, 202136, 8243121332001531248) in
  let w4 = buf_set_u64(b, 202144, 25974) in
  let w5 = buf_set_u64(b, 202152, 121398885639538) in
  let w6 = buf_set_u64(b, 202160, 3271706165590122851) in
  let w7 = buf_set_u64(b, 202168, 128034844735589) in
  let w8 = buf_set_u64(b, 202176, 8028075772644649325) in
  let w9 = buf_set_u64(b, 202184, 121364710174062) in
  let w10 = buf_set_u64(b, 202192, 8028075772644649325) in
  let w11 = buf_set_u64(b, 202200, 111516299177326) in
  let w12 = buf_set_u64(b, 202208, 8028075772644649325) in
  let w13 = buf_set_u64(b, 202216, 8747795266263199086) in
  let w14 = buf_set_u64(b, 202224, 0) in
  let w15 = buf_set_u64(b, 202232, 3415246321998459751) in
  let w16 = buf_set_u64(b, 202240, 3275352116233728624) in
  let w17 = buf_set_u64(b, 202248, 12662) in
  let w18 = buf_set_u64(b, 202256, 7234316346693023813) in
  let w19 = buf_set_u64(b, 202264, 7306086967256770336) in
  let w20 = buf_set_u64(b, 202272, 8386658438904705071) in
  let w21 = buf_set_u64(b, 202280, 7597116742740047405) in
  let w22 = buf_set_u64(b, 202288, 44903392614) in
  let w23 = buf_set_u64(b, 202296, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 12.
fn w30_pkg_work_4_init_stateful_pool_12(b:int) -> int =
  let w0 = buf_set_u64(b, 202304, 8246765065116939116) in
  let w1 = buf_set_u64(b, 202312, 6218988546798285423) in
  let w2 = buf_set_u64(b, 202320, 5999150255080819777) in
  let w3 = buf_set_u64(b, 202328, 2472000464621622085) in
  let w4 = buf_set_u64(b, 202336, 2685) in
  let w5 = buf_set_u64(b, 202344, 7863349156589433685) in
  let w6 = buf_set_u64(b, 202352, 7957695015158966121) in
  let w7 = buf_set_u64(b, 202360, 7871201907189772333) in
  let w8 = buf_set_u64(b, 202368, 4500348806997044833) in
  let w9 = buf_set_u64(b, 202376, 746864629512559392) in
  let w10 = buf_set_u64(b, 202384, 0) in
  let w11 = buf_set_u64(b, 202392, 7863349156589433685) in
  let w12 = buf_set_u64(b, 202400, 7957695015158966121) in
  let w13 = buf_set_u64(b, 202408, 8303547432946984493) in
  let w14 = buf_set_u64(b, 202416, 8319325424655168879) in
  let w15 = buf_set_u64(b, 202424, 3343187641640121212) in
  let w16 = buf_set_u64(b, 202432, 7959380458016242032) in
  let w17 = buf_set_u64(b, 202440, 2917478664074339) in
  let w18 = buf_set_u64(b, 202448, 7863349156589433685) in
  let w19 = buf_set_u64(b, 202456, 7957695015158966121) in
  let w20 = buf_set_u64(b, 202464, 2340014084472534573) in
  let w21 = buf_set_u64(b, 202472, 3343187641640121148) in
  let w22 = buf_set_u64(b, 202480, 7165919078639235956) in
  let w23 = buf_set_u64(b, 202488, 7366798543168745061) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 13.
fn w30_pkg_work_4_init_stateful_pool_13(b:int) -> int =
  let w0 = buf_set_u64(b, 202496, 4498655576504626805) in
  let w1 = buf_set_u64(b, 202504, 3347130494295948320) in
  let w2 = buf_set_u64(b, 202512, 11263257047914) in
  let w3 = buf_set_u64(b, 202520, 7521982393043913339) in
  let w4 = buf_set_u64(b, 202528, 7431537769171742053) in
  let w5 = buf_set_u64(b, 202536, 7867618556079451507) in
  let w6 = buf_set_u64(b, 202544, 7957695015158966121) in
  let w7 = buf_set_u64(b, 202552, 3564086107214475309) in
  let w8 = buf_set_u64(b, 202560, 7954801838191684642) in
  let w9 = buf_set_u64(b, 202568, 2459029315949324647) in
  let w10 = buf_set_u64(b, 202576, 7160555643686843239) in
  let w11 = buf_set_u64(b, 202584, 3180216902617033068) in
  let w12 = buf_set_u64(b, 202592, 7597116742772465674) in
  let w13 = buf_set_u64(b, 202600, 2459029316201309542) in
  let w14 = buf_set_u64(b, 202608, 0) in
  let w15 = buf_set_u64(b, 202616, 8746590947678759970) in
  let w16 = buf_set_u64(b, 202624, 35434058179956) in
  let w17 = buf_set_u64(b, 202632, 8747515645549087276) in
  let w18 = buf_set_u64(b, 202640, 540680819) in
  let w19 = buf_set_u64(b, 202648, 7956009110550350380) in
  let w20 = buf_set_u64(b, 202656, 138414289765) in
  let w21 = buf_set_u64(b, 202664, 8533870640667560492) in
  let w22 = buf_set_u64(b, 202672, 2459029315123568945) in
  let w23 = buf_set_u64(b, 202680, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 14.
fn w30_pkg_work_4_init_stateful_pool_14(b:int) -> int =
  let w0 = buf_set_u64(b, 202688, 8391088052093201442) in
  let w1 = buf_set_u64(b, 202696, 2459029316184667233) in
  let w2 = buf_set_u64(b, 202704, 7234323038368525921) in
  let w3 = buf_set_u64(b, 202712, 175966754) in
  let w4 = buf_set_u64(b, 202720, 7521982393043913339) in
  let w5 = buf_set_u64(b, 202728, 7431537769171742053) in
  let w6 = buf_set_u64(b, 202736, 7867618556079451507) in
  let w7 = buf_set_u64(b, 202744, 7957695015158966121) in
  let w8 = buf_set_u64(b, 202752, 3564086068744119853) in
  let w9 = buf_set_u64(b, 202760, 7954801838191684642) in
  let w10 = buf_set_u64(b, 202768, 2459029315949324647) in
  let w11 = buf_set_u64(b, 202776, 7160555643686843239) in
  let w12 = buf_set_u64(b, 202784, 3180216902617033068) in
  let w13 = buf_set_u64(b, 202792, 7308332182695583754) in
  let w14 = buf_set_u64(b, 202800, 572537378) in
  let w15 = buf_set_u64(b, 202808, 8746590947678759970) in
  let w16 = buf_set_u64(b, 202816, 35434058179956) in
  let w17 = buf_set_u64(b, 202824, 7956009110550350380) in
  let w18 = buf_set_u64(b, 202832, 138414289765) in
  let w19 = buf_set_u64(b, 202840, 8533870640667560492) in
  let w20 = buf_set_u64(b, 202848, 2459029315123568945) in
  let w21 = buf_set_u64(b, 202856, 0) in
  let w22 = buf_set_u64(b, 202864, 8391088052093201442) in
  let w23 = buf_set_u64(b, 202872, 2459029316184667233) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 15.
fn w30_pkg_work_4_init_stateful_pool_15(b:int) -> int =
  let w0 = buf_set_u64(b, 202880, 7310577382458617449) in
  let w1 = buf_set_u64(b, 202888, 45047489124) in
  let w2 = buf_set_u64(b, 202896, 7521982393043913339) in
  let w3 = buf_set_u64(b, 202904, 7431537769171742053) in
  let w4 = buf_set_u64(b, 202912, 7867618556079451507) in
  let w5 = buf_set_u64(b, 202920, 7957695015158966121) in
  let w6 = buf_set_u64(b, 202928, 7163369285386335789) in
  let w7 = buf_set_u64(b, 202936, 3564086107449160801) in
  let w8 = buf_set_u64(b, 202944, 7954801838191684642) in
  let w9 = buf_set_u64(b, 202952, 2459029315949324647) in
  let w10 = buf_set_u64(b, 202960, 7160555643686843239) in
  let w11 = buf_set_u64(b, 202968, 3180216902617033068) in
  let w12 = buf_set_u64(b, 202976, 7308332182695583754) in
  let w13 = buf_set_u64(b, 202984, 572537378) in
  let w14 = buf_set_u64(b, 202992, 8751376022282841122) in
  let w15 = buf_set_u64(b, 203000, 2459029316066828909) in
  let w16 = buf_set_u64(b, 203008, 0) in
  let w17 = buf_set_u64(b, 203016, 8751376022282841122) in
  let w18 = buf_set_u64(b, 203024, 7959390264704852589) in
  let w19 = buf_set_u64(b, 203032, 540680804) in
  let w20 = buf_set_u64(b, 203040, 8462108815257504300) in
  let w21 = buf_set_u64(b, 203048, 8315180351163294578) in
  let w22 = buf_set_u64(b, 203056, 2112034) in
  let w23 = buf_set_u64(b, 203064, 8314035385321654828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 16.
fn w30_pkg_work_4_init_stateful_pool_16(b:int) -> int =
  let w0 = buf_set_u64(b, 203072, 2482439370536285029) in
  let w1 = buf_set_u64(b, 203080, 8250) in
  let w2 = buf_set_u64(b, 203088, 8462108815257504300) in
  let w3 = buf_set_u64(b, 203096, 2479358456531084146) in
  let w4 = buf_set_u64(b, 203104, 2236474) in
  let w5 = buf_set_u64(b, 203112, 7017490165745200162) in
  let w6 = buf_set_u64(b, 203120, 2479358456532002163) in
  let w7 = buf_set_u64(b, 203128, 2236474) in
  let w8 = buf_set_u64(b, 203136, 8391088052093201442) in
  let w9 = buf_set_u64(b, 203144, 2459029316184667233) in
  let w10 = buf_set_u64(b, 203152, 3180214673650311526) in
  let w11 = buf_set_u64(b, 203160, 8314037927975854090) in
  let w12 = buf_set_u64(b, 203168, 6360527570540326511) in
  let w13 = buf_set_u64(b, 203176, 6867513658152665925) in
  let w14 = buf_set_u64(b, 203184, 6864697791541887298) in
  let w15 = buf_set_u64(b, 203192, 4919428642889614674) in
  let w16 = buf_set_u64(b, 203200, 175966754) in
  let w17 = buf_set_u64(b, 203208, 1702195828) in
  let w18 = buf_set_u64(b, 203216, 435728179558) in
  let w19 = buf_set_u64(b, 203224, 7018360988809241211) in
  let w20 = buf_set_u64(b, 203232, 8246765065116939116) in
  let w21 = buf_set_u64(b, 203240, 6071221880606585455) in
  let w22 = buf_set_u64(b, 203248, 5928239323057250120) in
  let w23 = buf_set_u64(b, 203256, 4992879356982083923) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static stateful pool string chunk 17.
fn w30_pkg_work_4_init_stateful_pool_17(b:int) -> int =
  let w0 = buf_set_u64(b, 203264, 2952335894860867) in
  (w0) != 999999999 ? b : b;

effect(mmap)
/// Initialize all static stateful all string pool chunks.
fn w30_pkg_work_4_init_stateful_all(b:int) -> int =
  let _s0 = w30_pkg_work_4_init_stateful_pool_0(b) in
  let _s1 = w30_pkg_work_4_init_stateful_pool_1(b) in
  let _s2 = w30_pkg_work_4_init_stateful_pool_2(b) in
  let _s3 = w30_pkg_work_4_init_stateful_pool_3(b) in
  let _s4 = w30_pkg_work_4_init_stateful_pool_4(b) in
  let _s5 = w30_pkg_work_4_init_stateful_pool_5(b) in
  let _s6 = w30_pkg_work_4_init_stateful_pool_6(b) in
  let _s7 = w30_pkg_work_4_init_stateful_pool_7(b) in
  let _s8 = w30_pkg_work_4_init_stateful_pool_8(b) in
  let _s9 = w30_pkg_work_4_init_stateful_pool_9(b) in
  let _s10 = w30_pkg_work_4_init_stateful_pool_10(b) in
  let _s11 = w30_pkg_work_4_init_stateful_pool_11(b) in
  let _s12 = w30_pkg_work_4_init_stateful_pool_12(b) in
  let _s13 = w30_pkg_work_4_init_stateful_pool_13(b) in
  let _s14 = w30_pkg_work_4_init_stateful_pool_14(b) in
  let _s15 = w30_pkg_work_4_init_stateful_pool_15(b) in
  let _s16 = w30_pkg_work_4_init_stateful_pool_16(b) in
  let _s17 = w30_pkg_work_4_init_stateful_pool_17(b) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17) != 999999999 ? b : b;

effect(mmap)
/// Work request helper: wr8.
fn wrk_wr8(b:int, off:int, v:int) -> int =
  let z = buf_set_byte(b, off, v & 255) in
  z != 999999999 ? b : b;
// (WRK_BASE=425984) ---
effect(mmap)
/// Initialize static wrk pool string chunk 0.
fn w30_pkg_work_4_init_wrk_pool_0(b:int) -> int =
  let w0 = wr64(b, 425984, 7310238724270485551) in
  let w1 = wr64(b, 425992, 8244250809394488940) in
  let w2 = wr64(b, 426000, 28271) in
  let w3 = wr64(b, 426008, 7957688122054633262) in
  let w4 = wr64(b, 426016, 6777190) in
  let w5 = wr64(b, 426024, 6864968314219615047) in
  let w6 = wr64(b, 426032, 5928228362266693443) in
  let w7 = wr64(b, 426040, 17246193399911263) in
  let w8 = wr64(b, 426048, 7306086967256770395) in
  let w9 = wr64(b, 426056, 93) in
  let w10 = wr64(b, 426064, 8243113893085146979) in
  let w11 = wr64(b, 426072, 435711603795) in
  let w12 = wr64(b, 426080, 8030604434708001583) in
  let w13 = wr64(b, 426088, 8315667409883325802) in
  let w14 = wr64(b, 426096, 7020598782617150253) in
  let w15 = wr64(b, 426104, 1702259060) in
  let w16 = wr64(b, 426112, 13845335215067975) in
  let w17 = wr64(b, 426120, 5289027441005584744) in
  let w18 = wr64(b, 426128, 100) in
  let w19 = wr64(b, 426136, 5289027441005584744) in
  let w20 = wr64(b, 426144, 29540) in
  let w21 = wr64(b, 426152, 125822818283105) in
  let w22 = wr64(b, 426160, 127978876068212) in
  let w23 = wr64(b, 426168, 111477796466547) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
/// Initialize static wrk pool string chunk 1.
fn w30_pkg_work_4_init_wrk_pool_1(b:int) -> int =
  let w0 = wr64(b, 426176, 8028075772644520047) in
  let w1 = wr64(b, 426184, 29550) in
  let w2 = wr64(b, 426192, 495739563879) in
  let w3 = wr64(b, 426200, 7234298801751879273) in
  let w4 = wr64(b, 426208, 32481117229639747) in
  let w5 = wr64(b, 426216, 7226438354537440626) in
  let w6 = wr64(b, 426224, 0) in
  let w7 = wr64(b, 426232, 7957695010998478194) in
  let w8 = wr64(b, 426240, 0) in
  let w9 = wr64(b, 426248, 7163384699739268467) in
  let w10 = wr64(b, 426256, 1752392008) in
  let w11 = wr64(b, 426264, 7009963262660011378) in
  let w12 = wr64(b, 426272, 26739) in
  let w13 = wr64(b, 426280, 32485566665614695) in
  let w14 = wr64(b, 426288, 8391166496534982478) in
  let w15 = wr64(b, 426296, 8029462264021479017) in
  let w16 = wr64(b, 426304, 6000800678356937070) in
  let w17 = wr64(b, 426312, 8223684461749105440) in
  let w18 = wr64(b, 426320, 7310016696002635621) in
  let w19 = wr64(b, 426328, 7813869003232787300) in
  let w20 = wr64(b, 426336, 4922226994437365881) in
  let w21 = wr64(b, 426344, 5497013113154920261) in
  let w22 = wr64(b, 426352, 4995142160301904453) in
  let w23 = wr64(b, 426360, 7017575154564886304) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
/// Initialize static wrk pool string chunk 2.
fn w30_pkg_work_4_init_wrk_pool_2(b:int) -> int =
  let w0 = wr64(b, 426368, 7237112173068492908) in
  let w1 = wr64(b, 426376, 7811898643973353061) in
  let w2 = wr64(b, 426384, 3343204121411023461) in
  let w3 = wr64(b, 426392, 8245937480552893984) in
  let w4 = wr64(b, 426400, 8242467422946664549) in
  let w5 = wr64(b, 426408, 11426315133285) in
  let w6 = wr64(b, 426416, 8247611994986671939) in
  let w7 = wr64(b, 426424, 8391086072769045605) in
  let w8 = wr64(b, 426432, 8316288277454090863) in
  let w9 = wr64(b, 426440, 8223638226258257761) in
  let w10 = wr64(b, 426448, 2334956331002586725) in
  let w11 = wr64(b, 426456, 7162249965381644148) in
  let w12 = wr64(b, 426464, 11430760751220) in
  let w13 = wr64(b, 426472, 7234316346693023813) in
  let w14 = wr64(b, 426480, 2334402177157656096) in
  let w15 = wr64(b, 426488, 2334666085450539368) in
  let w16 = wr64(b, 426496, 8751735924676977769) in
  let w17 = wr64(b, 426504, 2333181766412412960) in
  let w18 = wr64(b, 426512, 7306638986300385607) in
  let w19 = wr64(b, 426520, 2860265203721586) in
  let w20 = wr64(b, 426528, 8462098911921119297) in
  let w21 = wr64(b, 426536, 7164770849078210162) in
  let w22 = wr64(b, 426544, 8223699814931656552) in
  let w23 = wr64(b, 426552, 4279657087978795365) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
/// Initialize static wrk pool string chunk 3.
fn w30_pkg_work_4_init_wrk_pool_3(b:int) -> int =
  let w0 = wr64(b, 426560, 7142837004523299104) in
  let w1 = wr64(b, 426568, 8245845127095741807) in
  let w2 = wr64(b, 426576, 2335225732524040736) in
  let w3 = wr64(b, 426584, 8007528159402554217) in
  let w4 = wr64(b, 426592, 681326) in
  let w5 = wr64(b, 426600, 8027775661514969927) in
  let w6 = wr64(b, 426608, 7306930285074129010) in
  let w7 = wr64(b, 426616, 7309955058905397860) in
  let w8 = wr64(b, 426624, 7142820508308890721) in
  let w9 = wr64(b, 426632, 7647240184772326005) in
  let w10 = wr64(b, 426640, 6998712986654373231) in
  let w11 = wr64(b, 426648, 7307502048463840366) in
  let w12 = wr64(b, 426656, 751654054884614263) in
  let w13 = wr64(b, 426664, 0) in
  let w14 = wr64(b, 426672, 8007533644114589011) in
  let w15 = wr64(b, 426680, 8030798102579406190) in
  let w16 = wr64(b, 426688, 2338053341489361525) in
  let w17 = wr64(b, 426696, 8388345085396285541) in
  let w18 = wr64(b, 426704, 7598819836007117600) in
  let w19 = wr64(b, 426712, 8386109761144168547) in
  let w20 = wr64(b, 426720, 44886290281) in
  let w21 = wr64(b, 426728, 7959303600702847045) in
  let w22 = wr64(b, 426736, 2329283636747399529) in
  let w23 = wr64(b, 426744, 2334666085450539368) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
/// Initialize static wrk pool string chunk 4.
fn w30_pkg_work_4_init_wrk_pool_4(b:int) -> int =
  let w0 = wr64(b, 426752, 7598814420070130793) in
  let w1 = wr64(b, 426760, 8223684461508719461) in
  let w2 = wr64(b, 426768, 748834980120326501) in
  let w3 = wr64(b, 426776, 0) in
  let w4 = wr64(b, 426784, 8388345085396285509) in
  let w5 = wr64(b, 426792, 2339450035074593312) in
  let w6 = wr64(b, 426800, 2338328528881215087) in
  let w7 = wr64(b, 426808, 6000800712750102629) in
  let w8 = wr64(b, 426816, 7142757823248687648) in
  let w9 = wr64(b, 426824, 7310575179021971041) in
  let w10 = wr64(b, 426832, 7810775711705096480) in
  let w11 = wr64(b, 426840, 7575175998026834789) in
  let w12 = wr64(b, 426848, 8244249722772136051) in
  let w13 = wr64(b, 426856, 681061) in
  let w14 = wr64(b, 426864, 7453010377956549970) in
  let w15 = wr64(b, 426872, 8079569273673249568) in
  let w16 = wr64(b, 426880, 8389765627373974625) in
  let w17 = wr64(b, 426888, 8079571455415576929) in
  let w18 = wr64(b, 426896, 8247252502062658145) in
  let w19 = wr64(b, 426904, 751082386332415585) in
  let w20 = wr64(b, 426912, 0) in
  let w21 = wr64(b, 426920, 7018360988809241211) in
  let w22 = wr64(b, 426928, 8246765065116939116) in
  let w23 = wr64(b, 426936, 5931055038786073199) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
/// Initialize static wrk pool string chunk 5.
fn w30_pkg_work_4_init_wrk_pool_5(b:int) -> int =
  let w0 = wr64(b, 426944, 5931038688183148363) in
  let w1 = wr64(b, 426952, 6864687921572696159) in
  let w2 = wr64(b, 426960, 5644522459317097555) in
  let w3 = wr64(b, 426968, 4995708387264058707) in
  let w4 = wr64(b, 426976, 8245937480582046276) in
  let w5 = wr64(b, 426984, 574235237) in
  let w6 = wr64(b, 426992, 687394) in
  let w7 = wr64(b, 427000, 7953752912690154107) in
  let w8 = wr64(b, 427008, 4189020869821362020) in
  let w9 = wr64(b, 427016, 8736) in
  let w10 = wr64(b, 427024, 8391088052093201442) in
  let w11 = wr64(b, 427032, 2459029316184667233) in
  let w12 = wr64(b, 427040, 7305792289550659438) in
  let w13 = wr64(b, 427048, 755771455297647728) in
  let w14 = wr64(b, 427056, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14;

effect(mmap)
/// Initialize all static wrk pool string pool chunks.
fn w30_pkg_work_4_init_wrk_pool(b:int) -> int =
  let p0 = w30_pkg_work_4_init_wrk_pool_0(b) in
  let p1 = w30_pkg_work_4_init_wrk_pool_1(b) in
  let p2 = w30_pkg_work_4_init_wrk_pool_2(b) in
  let p3 = w30_pkg_work_4_init_wrk_pool_3(b) in
  let p4 = w30_pkg_work_4_init_wrk_pool_4(b) in
  let p5 = w30_pkg_work_4_init_wrk_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;


effect(mmap)
/// Work request helper: is lhex.
fn wrk_is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
/// Work request helper: bytes eq.
fn wrk_bytes_eq(b:int, a:int, c:int, n:int) -> int =
  let z0 = wr64(b, 514048, 1) in
  let z1 = wr64(z0, 514056, a) in
  let z2 = wr64(z1, 514064, c) in
  let z3 = iterate(step_wrk_bytes_eq, n, z2) in
  buf_u64(z3, 514048);

effect(mmap)
/// Execute one loop step for wrk bytes eq.
fn step_wrk_bytes_eq(b:int, i:int) -> int =
  buf_u64(b, 514048) == 0 ? b : (
    buf_byte(b, buf_u64(b, 514056) + i) == buf_byte(b, buf_u64(b, 514064) + i) ? b : wr64(b, 514048, 0)
  );

effect(mmap)
/// Execute one loop step for wrk copy cstr.
fn step_wrk_copy_cstr(b:int, i:int) -> int =
  buf_u64(b, 514048) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 514056) + i) in
    let z0 = wrk_wr8(b, buf_u64(b, 514064) + i, c) in
    c == 0 ? wr64(z0, 514048, i + 1) : z0
  );

effect(mmap)
/// Work request helper: copy cstr.
fn wrk_copy_cstr(b:int, src:int, dst:int, cap:int) -> int =
  let z0 = wr64(b, 514048, 0) in
  let z1 = wr64(z0, 514056, src) in
  let z2 = wr64(z1, 514064, dst) in
  let z3 = iterate(step_wrk_copy_cstr, cap, z2) in
  let z4 = wrk_wr8(z3, dst + cap - 1, 0) in
  buf_u64(z4, 514048) > 0 ? buf_u64(z4, 514048) - 1 : 0;

// Check if buf[off..off+n] is a 64-char lowercase hex string
effect(mmap)
/// Execute one loop step for wrk check hex64.
fn step_wrk_check_hex64(b:int, i:int) -> int =
  buf_u64(b, 514048) == 0 ? b : (
    wrk_is_lhex(buf_byte(b, buf_u64(b, 514056) + i)) == 1 ? b : wr64(b, 514048, 0)
  );

effect(mmap)
/// Work request helper: is hex64.
fn wrk_is_hex64(b:int, off:int, ln:int) -> int =
  ln != 64 ? 0 : (
    let z0 = wr64(b, 514048, 1) in
    let z1 = wr64(z0, 514056, off) in
    let z2 = iterate(step_wrk_check_hex64, 64, z1) in
    buf_u64(z2, 514048)
  );

// Scan /proc/self/environ (448512, len at 514072) for GS_CODE_COMPILER_STORE= -> store_env_path (434176)
effect(mmap)
/// Execute one loop step for wrk copy env val.
fn step_wrk_copy_env_val(b:int, i:int) -> int =
  buf_u64(b, 514104) != 0 ? b : (
    let pos = buf_u64(b, 514096) + i in
    let ln = buf_u64(b, 514072) in
    (pos >= ln || buf_byte(b, 448512 + pos) == 0 || i >= 1023) ? (
      let z0 = wrk_wr8(b, 434176 + i, 0) in
      let z1 = wr64(z0, 514080, i) in
      wr64(z1, 514104, 1)
    ) : wrk_wr8(b, 434176 + i, buf_byte(b, 448512 + pos))
  );

effect(mmap)
/// Execute one loop step for wrk scan env.
fn step_wrk_scan_env(b:int, i:int) -> int =
  let ln = buf_u64(b, 514072) in
  (buf_u64(b, 514088) != 0 || i >= ln) ? b : (
    let at_start = (i == 0 || buf_byte(b, 448512 + i - 1) == 0) ? 1 : 0 in
    (at_start == 1 && i + 23 <= ln && wrk_bytes_eq(b, 448512 + i, 426024, 23) == 1) ? (
      let z0 = wr64(b, 514088, 1) in
      let z1 = wr64(z0, 514096, i + 23) in
      let z2 = wr64(z1, 514104, 0) in
      iterate(step_wrk_copy_env_val, 1024, z2)
    ) : b
  );

effect(mmap, openat, fstat, read, close)
/// Work request helper: load env store.
fn wrk_load_env_store(b:int) -> int =
  let z0 = wrk_wr8(b, 434176, 0) in
  let fd = fx_open_nf(z0 + 425984) in
  fd < 0 ? 0 : (
    let n = fx_read(fd, b + 448512, 32760) in
    let _cl = fx_close(fd) in
    (n <= 0 || _cl == 999999999) ? 0 : (
      let z1 = wr64(b, 514072, n) in
      let z2 = wr64(z1, 514080, 0) in
      let z3 = wr64(z2, 514088, 0) in
      let z4 = iterate(step_wrk_scan_env, 32760, z3) in
      buf_u64(z4, 514088) == 1 && buf_u64(z4, 514080) > 0 ? 1 : 0
    )
  );

// Parse .git/config (481280, len at 514072) for [gs-code] -> compilerStore = ... -> 435200
effect(mmap)
/// Execute one loop step for wrk skip cfg ws.
fn step_wrk_skip_cfg_ws(b:int, i:int) -> int =
  let p = buf_u64(b, 514128) in
  let ln = buf_u64(b, 514072) in
  (p < ln && (buf_byte(b, 481280 + p) == 32 || buf_byte(b, 481280 + p) == 9)) ? wr64(b, 514128, p + 1) : b;

effect(mmap)
/// Execute one loop step for wrk copy cfg val.
fn step_wrk_copy_cfg_val(b:int, i:int) -> int =
  buf_u64(b, 514104) != 0 ? b : (
    let pos = buf_u64(b, 514128) + i in
    let ln = buf_u64(b, 514072) in
    let c = pos < ln ? buf_byte(b, 481280 + pos) : 0 in
    (pos >= ln || c == 10 || c == 13 || c == 0 || i >= 1023) ? (
      let z0 = wrk_wr8(b, 435200 + i, 0) in
      let z1 = wr64(z0, 514080, i) in
      wr64(z1, 514104, 1)
    ) : wrk_wr8(b, 435200 + i, c)
  );

// State: 514112 = in_gs_sec, 514120 = found_git_store, 514128 = cursor
effect(mmap)
/// Execute one loop step for wrk next line stop.
fn step_wrk_next_line_stop(b:int, i:int) -> int =
  buf_u64(b, 514136) != 0 ? b : (
    let p = buf_u64(b, 514128) in
    let ln = buf_u64(b, 514072) in
    p >= ln ? wr64(b, 514136, 1) : (
      let c = buf_byte(b, 481280 + p) in
      let z0 = wr64(b, 514128, p + 1) in
      c == 10 ? wr64(z0, 514136, 1) : z0
    )
  );

// Better line scanner using 514136 stop flag
effect(mmap)
/// Work request helper: advance line.
fn wrk_advance_line(b:int) -> int =
  let z0 = wr64(b, 514136, 0) in
  iterate(step_wrk_next_line_stop, 512, z0);

effect(mmap)
/// Execute one loop step for wrk scan gitcfg v2.
fn step_wrk_scan_gitcfg_v2(b:int, i:int) -> int =
  let ln = buf_u64(b, 514072) in
  let p = buf_u64(b, 514128) in
  (buf_u64(b, 514120) != 0 || p >= ln) ? b : (
    let z0 = iterate(step_wrk_skip_cfg_ws, 64, b) in
    let cur = buf_u64(z0, 514128) in
    let c = cur < ln ? buf_byte(z0, 481280 + cur) : 0 in
    c == 91 ? (
      let is_gs = (cur + 9 <= ln && wrk_bytes_eq(z0, 481280 + cur, 426048, 9) == 1) ? 1 : 0 in
      let z1 = wr64(z0, 514112, is_gs) in
      wrk_advance_line(z1)
    ) : (
      (buf_u64(z0, 514112) == 1 && cur + 13 <= ln && wrk_bytes_eq(z0, 481280 + cur, 426064, 13) == 1) ? (
        let z1 = wr64(z0, 514128, cur + 13) in
        let z2 = iterate(step_wrk_skip_cfg_ws, 64, z1) in
        let eqp = buf_u64(z2, 514128) in
        (eqp < ln && buf_byte(z2, 481280 + eqp) == 61) ? (
          let z3 = wr64(z2, 514128, eqp + 1) in
          let z4 = iterate(step_wrk_skip_cfg_ws, 64, z3) in
          let z5 = wr64(z4, 514104, 0) in
          let z6 = iterate(step_wrk_copy_cfg_val, 1024, z5) in
          wr64(z6, 514120, 1)
        ) : wrk_advance_line(z2)
      ) : wrk_advance_line(z0)
    )
  );

effect(mmap, openat, fstat, read, close)
/// Work request helper: load git store.
fn wrk_load_git_store(b:int) -> int =
  let z0 = wrk_wr8(b, 435200, 0) in
  let n = w30_pkg_work_4_read_file_nofollow(z0, 426008, 481280, 16376) in
  n <= 0 ? 0 : (
    let z1 = wr64(b, 514072, n) in
    let z2 = wr64(z1, 514080, 0) in
    let z3 = wr64(z2, 514112, 0) in
    let z4 = wr64(z3, 514120, 0) in
    let z5 = wr64(z4, 514128, 0) in
    let z6 = iterate(step_wrk_scan_gitcfg_v2, 512, z5) in
    buf_u64(z6, 514120) == 1 && buf_u64(z6, 514080) > 0 ? 1 : 0
  );

// Resolve active store into 436224. Returns:
//   1 = valid store with commits/0000000000000000.json (and no .., O_NOFOLLOW, O_DIRECTORY)
//  -1 = no store or missing commits/0000000000000000.json
//  -2 = env and git stores disagree
//  -3 = store path contains .. traversal
effect(mmap, openat, fstat, read, close)
/// Work request helper: resolve store.
fn wrk_resolve_store(b:int) -> int =
  let he = wrk_load_env_store(b) in
  let hg = wrk_load_git_store(b) in
  (he == 1 && hg == 1 && w30_pkg_work_4_st_eq(b, 434176, 435200) == 0) ? (0 - 2) : (
    (he == 0 && hg == 0) ? (0 - 1) : (
      let src = he == 1 ? 434176 : 435200 in
      let _cp = wrk_copy_cstr(b, src, 436224, 1024) in
      w30_pkg_work_4_has_dotdot(b, 436224 + (_cp & 0)) != 0 ? (0 - 3) : (
        w30_pkg_work_4_evj_is_dir_nofollow(b, 436224) == 0 ? (0 - 1) : (
          let pl1 = w30_pkg_work_4_evj_build_commits_dir(b, 436224, 437248) in
          w30_pkg_work_4_evj_is_dir_nofollow(b, 437248 + (pl1 & 0)) == 0 ? (0 - 1) : (
            let pl2 = w30_pkg_work_4_evj_build_commit_path(b, 436224, 0, 437248) in
            let fd = fx_open_nf(b + 437248 + (pl2 & 0)) in
            fd < 0 ? (0 - 1) : (
              let n = fx_read(fd, b + 497664, 64) in
              let _cl = fx_close(fd) in
              (n <= 0 || _cl == 999999999) ? (0 - 1) : (
                let _s = wr64(b, 514144, n) in
                _s != 999999999 ? 1 : (0 - 1)
              )
            )
          )
        )
      )
    )
  );

// --- JSON top-level object scanner (tracks depth + escapes) ---
// State at 514200..514280:
//  514200 = json base off, 514208 = json len, 514216 = pos, 514224 = done/err
//  514232 = action bitmask id (1=status,2=inspect,3=propose,4=review,5=compose)
//  514240 = seen_mask (bit 0=handoffId,1=anchor,2=target,3=source,4=operations,5=goals,6=intendedChanges,7=handoffIds,8=reviewId)
//  514248 = key_len, 514256 = val_start, 514264 = val_end, 514272 = cur_key_bit
//  514280 = hid_valid (1 if extracted handoffId is hex64)
//  514288 = rid_valid (1 if extracted reviewId is hex64)
//  514296 = hids_valid (1 if handoffIds is non-empty array of hex64)
//  514304 = anchor_valid (1 if anchor obj has revision, semanticHash(h64), recordHash(h64), genesis(h64))
//  514312 = source_is_str (1 if source value starts with ")
//  514320 = ops_is_arr (1 if operations value starts with [)
//  514328 = scratch depth, 514336 = in_str, 514344 = esc
effect(mmap)
/// Execute one loop step for wrk skip jws.
fn step_wrk_skip_jws(b:int, i:int) -> int =
  let p = buf_u64(b, 514216) in
  let ln = buf_u64(b, 514208) in
  (p < ln && w30_pkg_work_4_is_ws(buf_byte(b, buf_u64(b, 514200) + p)) == 1) ? wr64(b, 514216, p + 1) : b;

effect(mmap)
/// Work request helper: skip jws.
fn wrk_skip_jws(b:int) -> int = iterate(step_wrk_skip_jws, 4096, b);

effect(mmap)
/// Execute one loop step for wrk read jkey.
fn step_wrk_read_jkey(b:int, i:int) -> int =
  buf_u64(b, 514352) != 0 ? b : (
    let p = buf_u64(b, 514216) in
    let ln = buf_u64(b, 514208) in
    p >= ln ? wr64(b, 514352, 2) : (
      let c = buf_byte(b, buf_u64(b, 514200) + p) in
      c == 34 ? (
        let z0 = wrk_wr8(b, 439296 + i, 0) in
        let z1 = wr64(z0, 514248, i) in
        let z2 = wr64(z1, 514216, p + 1) in
        wr64(z2, 514352, 1)
      ) : (
        (c == 92 || i >= 127) ? wr64(b, 514352, 2) : (
          let z0 = wrk_wr8(b, 439296 + i, c) in
          wr64(z0, 514216, p + 1)
        )
      )
    )
  );

// Skip one JSON value starting at 514216, recording [val_start, val_end) at 514256, 514264
effect(mmap)
/// Execute one loop step for wrk skip jval.
fn step_wrk_skip_jval(b:int, i:int) -> int =
  buf_u64(b, 514352) != 0 ? b : (
    let p = buf_u64(b, 514216) in
    let ln = buf_u64(b, 514208) in
    p >= ln ? wr64(b, 514352, 1) : (
      let c = buf_byte(b, buf_u64(b, 514200) + p) in
      let ins = buf_u64(b, 514336) in
      let esc = buf_u64(b, 514344) in
      let dp = buf_u64(b, 514328) in
      let z0 = wr64(b, 514216, p + 1) in
      ins == 1 ? (
        esc == 1 ? wr64(z0, 514344, 0) : (
          c == 92 ? wr64(z0, 514344, 1) : (
            c == 34 ? wr64(z0, 514336, 0) : z0
          )
        )
      ) : (
        c == 34 ? wr64(z0, 514336, 1) : (
          (c == 123 || c == 91) ? wr64(z0, 514328, dp + 1) : (
            (c == 125 || c == 93) ? (
              dp == 0 ? (
                let z1 = wr64(z0, 514216, p) in
                wr64(z1, 514352, 1)
              ) : wr64(z0, 514328, dp - 1)
            ) : (
              (c == 44 && dp == 0) ? (
                let z1 = wr64(z0, 514216, p) in
                wr64(z1, 514352, 1)
              ) : z0
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Work request helper: key bit.
fn wrk_key_bit(b:int) -> int =
  w30_pkg_work_4_st_eq(b, 439296, 426120) == 1 ? 0 : (
    w30_pkg_work_4_st_eq(b, 439296, 426152) == 1 ? 1 : (
      w30_pkg_work_4_st_eq(b, 439296, 426160) == 1 ? 2 : (
        w30_pkg_work_4_st_eq(b, 439296, 426168) == 1 ? 3 : (
          w30_pkg_work_4_st_eq(b, 439296, 426176) == 1 ? 4 : (
            w30_pkg_work_4_st_eq(b, 439296, 426192) == 1 ? 5 : (
              w30_pkg_work_4_st_eq(b, 439296, 426200) == 1 ? 6 : (
                w30_pkg_work_4_st_eq(b, 439296, 426136) == 1 ? 7 : (
                  w30_pkg_work_4_st_eq(b, 439296, 426216) == 1 ? 8 : (0 - 1)
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Work request helper: key allowed.
fn wrk_key_allowed(act:int, bit:int) -> int =
  bit < 0 ? 0 : (
    act == 1 ? (bit == 0 ? 1 : 0) : (
      act == 2 ? ((bit == 1 || bit == 2) ? 1 : 0) : (
        act == 3 ? ((bit == 1 || bit == 3 || bit == 4 || bit == 5 || bit == 6) ? 1 : 0) : (
          act == 4 ? ((bit == 1 || bit == 7) ? 1 : 0) : (
            act == 5 ? ((bit == 1 || bit == 7 || bit == 8) ? 1 : 0) : 0
          )
        )
      )
    )
  );

// Check if JSON string value at [vs, ve) (trimmed) is a 64-char lowercase hex string, copying into dst (438272) if copy==1
effect(mmap)
/// Work request helper: val is hex64.
fn wrk_val_is_hex64(b:int, base:int, vs:int, ve:int, copy_dst:int) -> int =
  let c0 = buf_byte(b, base + vs) in
  c0 != 34 ? 0 : (
    (ve - vs < 66) ? 0 : (
      let end_q = vs + 65 in
      buf_byte(b, base + end_q) != 34 ? 0 : (
        wrk_is_hex64(b, base + vs + 1, 64) == 0 ? 0 : (
          copy_dst == 0 ? 1 : (
            let z0 = wr64(b, 514056, base + vs + 1) in
            let z1 = wr64(z0, 514064, copy_dst) in
            let z2 = iterate(step_wrk_copy64, 64, z1) in
            let z3 = wrk_wr8(z2, copy_dst + 64, 0) in
            z3 != 999999999 ? 1 : 1
          )
        )
      )
    )
  );

effect(mmap)
/// Execute one loop step for wrk copy64.
fn step_wrk_copy64(b:int, i:int) -> int =
  wrk_wr8(b, buf_u64(b, 514064) + i, buf_byte(b, buf_u64(b, 514056) + i));

// Validate handoffIds array at [vs, ve): must start with '[', contain >=1 hex64 strings, no non-hex elements
effect(mmap)
/// Execute one loop step for wrk scan ids.
fn step_wrk_scan_ids(b:int, i:int) -> int =
  buf_u64(b, 514368) != 0 ? b : (
    let p0 = buf_u64(b, 514360) in
    let ve = buf_u64(b, 514376) in
    let base = buf_u64(b, 514200) in
    // skip ws
    let z0 = wr64(b, 514216, p0) in
    let z1 = wrk_skip_jws(z0) in
    let p = buf_u64(z1, 514216) in
    p >= ve ? wr64(z1, 514368, 2) : (
      let c = buf_byte(z1, base + p) in
      c == 93 ? (
        buf_u64(z1, 514384) > 0 ? wr64(z1, 514368, 1) : wr64(z1, 514368, 2)
      ) : (
        c == 34 ? (
          (p + 65 < ve && buf_byte(z1, base + p + 65) == 34 && wrk_is_hex64(z1, base + p + 1, 64) == 1) ? (
            let z2 = wr64(z1, 514384, buf_u64(z1, 514384) + 1) in
            let z3 = wr64(z2, 514216, p + 66) in
            let z4 = wrk_skip_jws(z3) in
            let p2 = buf_u64(z4, 514216) in
            let c2 = p2 < ve ? buf_byte(z4, base + p2) : 0 in
            c2 == 44 ? wr64(z4, 514360, p2 + 1) : (
              c2 == 93 ? wr64(z4, 514368, 1) : wr64(z4, 514368, 2)
            )
          ) : wr64(z1, 514368, 2)
        ) : wr64(z1, 514368, 2)
      )
    )
  );

effect(mmap)
/// Work request helper: val is hex64 arr.
fn wrk_val_is_hex64_arr(b:int, base:int, vs:int, ve:int) -> int =
  buf_byte(b, base + vs) != 91 ? 0 : (
    let z0 = wr64(b, 514360, vs + 1) in
    let z1 = wr64(z0, 514368, 0) in
    let z2 = wr64(z1, 514376, ve) in
    let z3 = wr64(z2, 514384, 0) in
    let z4 = iterate(step_wrk_scan_ids, 64, z3) in
    let z5 = wr64(z4, 514216, ve) in
    buf_u64(z5, 514368) == 1 ? 1 : 0
  );

// Check anchor object at [vs, ve) contains all 4 required keys: revision, semanticHash, recordHash, genesis
effect(mmap)
/// Work request helper: val is anchor obj.
fn wrk_val_is_anchor_obj(b:int, base:int, vs:int, ve:int) -> int =
  buf_byte(b, base + vs) != 123 ? 0 : (
    let ln = ve - vs in
    (w30_pkg_work_4_find_sub(b, base + vs, ln, 426232, 8) == 1 &&
     w30_pkg_work_4_find_sub(b, base + vs, ln, 426248, 12) == 1 &&
     w30_pkg_work_4_find_sub(b, base + vs, ln, 426264, 10) == 1 &&
     w30_pkg_work_4_find_sub(b, base + vs, ln, 426280, 7) == 1) ? 1 : 0
  );

effect(mmap)
/// Work request helper: record val.
fn wrk_record_val(b:int, bit:int, vs:int, ve:int) -> int =
  let base = buf_u64(b, 514200) in
  bit == 0 ? wr64(b, 514280, wrk_val_is_hex64(b, base, vs, ve, 438272)) : (
    bit == 8 ? wr64(b, 514288, wrk_val_is_hex64(b, base, vs, ve, 0)) : (
      bit == 7 ? wr64(b, 514296, wrk_val_is_hex64_arr(b, base, vs, ve)) : (
        bit == 1 ? wr64(b, 514304, wrk_val_is_anchor_obj(b, base, vs, ve)) : (
          bit == 3 ? wr64(b, 514312, buf_byte(b, base + vs) == 34 ? 1 : 0) : (
            bit == 4 ? wr64(b, 514320, buf_byte(b, base + vs) == 91 ? 1 : 0) : b
          )
        )
      )
    )
  );

effect(mmap)
/// Execute one loop step for wrk parse obj.
fn step_wrk_parse_obj(b:int, i:int) -> int =
  buf_u64(b, 514224) != 0 ? b : (
    let z0 = wrk_skip_jws(b) in
    let p = buf_u64(z0, 514216) in
    let ln = buf_u64(z0, 514208) in
    let base = buf_u64(z0, 514200) in
    p >= ln ? wr64(z0, 514224, 2) : (
      let c = buf_byte(z0, base + p) in
      c == 125 ? wr64(z0, 514224, 1) : (
        c != 34 ? wr64(z0, 514224, 2) : (
          let z1 = wr64(z0, 514216, p + 1) in
          let z2 = wr64(z1, 514352, 0) in
          let z3 = iterate(step_wrk_read_jkey, 128, z2) in
          buf_u64(z3, 514352) != 1 ? wr64(z3, 514224, 2) : (
            let bit = wrk_key_bit(z3) in
            wrk_key_allowed(buf_u64(z3, 514232), bit) == 0 ? wr64(z3, 514224, 3) : (
              let z4 = wrk_skip_jws(z3) in
              let cp = buf_u64(z4, 514216) in
              (cp >= ln || buf_byte(z4, base + cp) != 58) ? wr64(z4, 514224, 2) : (
                let z5 = wr64(z4, 514216, cp + 1) in
                let z6 = wrk_skip_jws(z5) in
                let vs = buf_u64(z6, 514216) in
                let z7 = wr64(z6, 514256, vs) in
                let z8 = wr64(z7, 514328, 0) in
                let z9 = wr64(z8, 514336, 0) in
                let z10 = wr64(z9, 514344, 0) in
                let z11 = wr64(z10, 514352, 0) in
                let z12 = iterate(step_wrk_skip_jval, 65536, z11) in
                let ve = buf_u64(z12, 514216) in
                let z13 = wrk_record_val(z12, bit, vs, ve) in
                let m = buf_u64(z13, 514240) | (1 << bit) in
                let z14 = wr64(z13, 514240, m) in
                let z15 = wrk_skip_jws(z14) in
                let np = buf_u64(z15, 514216) in
                let nc = np < ln ? buf_byte(z15, base + np) : 0 in
                nc == 44 ? wr64(z15, 514216, np + 1) : (
                  nc == 125 ? wr64(z15, 514224, 1) : wr64(z15, 514224, 2)
                )
              )
            )
          )
        )
      )
    )
  );

// Returns: 1=ok, 2=malformed, 3=unknown top-level key
effect(mmap)
/// Work request helper: parse req.
fn wrk_parse_req(b:int, off:int, ln:int, act:int) -> int =
  let z0 = wr64(b, 514200, off) in
  let z1 = wr64(z0, 514208, ln) in
  let z2 = wr64(z1, 514216, 0) in
  let z3 = wr64(z2, 514224, 0) in
  let z4 = wr64(z3, 514232, act) in
  let z5 = wr64(z4, 514240, 0) in
  let z6 = wr64(z5, 514280, 0) in
  let z7 = wr64(z6, 514288, 0) in
  let z8 = wr64(z7, 514296, 0) in
  let z9 = wr64(z8, 514304, 0) in
  let z10 = wr64(z9, 514312, 0) in
  let z11 = wr64(z10, 514320, 0) in
  let z12 = wrk_skip_jws(z11) in
  let p = buf_u64(z12, 514216) in
  (p >= ln || buf_byte(z12, off + p) != 123) ? 2 : (
    let z13 = wr64(z12, 514216, p + 1) in
    let z14 = iterate(step_wrk_parse_obj, 32, z13) in
    buf_u64(z14, 514224)
  );

effect(mmap, openat, fstat, read, write, close)
/// Work request helper: emit store err.
fn wrk_emit_store_err(b:int, sr:int) -> int =
  sr == (0 - 2) ? (w30_pkg_work_4_put_e(b, 426416, 54) != 999999999 ? 1 : 1) : (
    sr == (0 - 3) ? (w30_pkg_work_4_put_e(b, 426864, 48) != 999999999 ? 1 : 1) : (
      w30_pkg_work_4_put_e(b, 426288, 126) != 999999999 ? 1 : 1
    )
  );



// --- Pure-GS zero-libc GSJOBJ01 Packed-Store & Anchor/Inspect Engine (GSO_STR_BASE=428032) ---
// State: 515008..515312, stat_buf: 515328, hdr_buf: 515520
// head_sh: 515600, head_rh: 515680, gen_rh: 515760, gen_sh: 515840
// tmp_path: 515920, dir_path: 517000
// req_sh: 518040, req_rh: 518120, req_gen: 518200, req_rev: 518280
// io_buf(64K): 524288, meta_buf(128K): 589824, out_buf(32K): 720896

effect(mmap)
/// Initialize static gso pool string chunk 0.
fn w30_pkg_work_4_init_gso_pool_0(b:int) -> int =
  let w0 = wr64(b, 428032, 7022364309382498939) in
  let w1 = wr64(b, 428040, 6999192204945356148) in
  let w2 = wr64(b, 428048, 2478217237130404718) in
  let w3 = wr64(b, 428056, 7164770856388790828) in
  let w4 = wr64(b, 428064, 755232796572807016) in
  let w5 = wr64(b, 428072, 8531350560016703520) in
  let w6 = wr64(b, 428080, 2322206415573840745) in
  let w7 = wr64(b, 428088, 0) in
  let w8 = wr64(b, 428096, 8296228785919887916) in
  let w9 = wr64(b, 428104, 5216128742214167909) in
  let w10 = wr64(b, 428112, 9605583265624929) in
  let w11 = wr64(b, 428120, 2459000718892870690) in
  let w12 = wr64(b, 428128, 7009963262660011378) in
  let w13 = wr64(b, 428136, 37521809631347) in
  let w14 = wr64(b, 428144, 2459000718892870690) in
  let w15 = wr64(b, 428152, 2482443763955164519) in
  let w16 = wr64(b, 428160, 2236474) in
  let w17 = wr64(b, 428168, 755771844994271778) in
  let w18 = wr64(b, 428176, 0) in
  let w19 = wr64(b, 428184, 7022364309382498939) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static gso pool string chunk 1.
fn w30_pkg_work_4_init_gso_pool_1(b:int) -> int =
  let w0 = wr64(b, 428192, 7575652957248779636) in
  let w1 = wr64(b, 428200, 7234316346693022574) in
  let w2 = wr64(b, 428208, 8027140907206323234) in
  let w3 = wr64(b, 428216, 2459029316200131954) in
  let w4 = wr64(b, 428224, 0) in
  let w5 = wr64(b, 428232, 7953675938284842018) in
  let w6 = wr64(b, 428240, 8872155185543080035) in
  let w7 = wr64(b, 428248, 7309942666549010442) in
  let w8 = wr64(b, 428256, 4189032028197579126) in
  let w9 = wr64(b, 428264, 32) in
  let w10 = wr64(b, 428272, 2308706674902305314) in
  let w11 = wr64(b, 428280, 8386658438686384672) in
  let w12 = wr64(b, 428288, 2322206441327652675) in
  let w13 = wr64(b, 428296, 0) in
  let w14 = wr64(b, 428304, 7449358550517680684) in
  let w15 = wr64(b, 428312, 2322206377103676261) in
  let w16 = wr64(b, 428320, 0) in
  let w17 = wr64(b, 428328, 8387229874382703148) in
  let w18 = wr64(b, 428336, 7954848298267927649) in
  let w19 = wr64(b, 428344, 35434057462887) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static gso pool string chunk 2.
fn w30_pkg_work_4_init_gso_pool_2(b:int) -> int =
  let w0 = wr64(b, 428352, 8243124581911497260) in
  let w1 = wr64(b, 428360, 2322206372456392297) in
  let w2 = wr64(b, 428368, 2952233372447348) in
  let w3 = wr64(b, 428376, 3544414555399148359) in
  let w4 = wr64(b, 428384, 0) in
  let w5 = wr64(b, 428392, 1852797802) in
  let w6 = wr64(b, 428400, 37814744476450) in
  let w7 = wr64(b, 428408, 7881706611452047394) in
  let w8 = wr64(b, 428416, 8319383698887831341) in
  let w9 = wr64(b, 428424, 34) in
  let w10 = wr64(b, 428432, 8028074707559739938) in
  let w11 = wr64(b, 428440, 8814) in
  let w12 = wr64(b, 428448, 5216420091136406050) in
  let w13 = wr64(b, 428456, 577270625) in
  let w14 = wr64(b, 428464, 7598819836007117602) in
  let w15 = wr64(b, 428472, 37832007698531) in
  let w16 = wr64(b, 428480, 8316305066397361954) in
  let w17 = wr64(b, 428488, 34) in
  let w18 = wr64(b, 428496, 8027775661514969927) in
  let w19 = wr64(b, 428504, 7306930285074129010) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static gso pool string chunk 3.
fn w30_pkg_work_4_init_gso_pool_3(b:int) -> int =
  let w0 = wr64(b, 428512, 7309955058905397860) in
  let w1 = wr64(b, 428520, 7142820508308890721) in
  let w2 = wr64(b, 428528, 7647240184772326005) in
  let w3 = wr64(b, 428536, 6998712986654373231) in
  let w4 = wr64(b, 428544, 7307502048463840366) in
  let w5 = wr64(b, 428552, 751654054884614263) in
  let w6 = wr64(b, 428560, 0) in
  let w7 = wr64(b, 428568, 2334106421097295433) in
  let w8 = wr64(b, 428576, 8462952472512590447) in
  let w9 = wr64(b, 428584, 8028264827789014128) in
  let w10 = wr64(b, 428592, 7309940795038921333) in
  let w11 = wr64(b, 428600, 44634894179) in
  let w12 = wr64(b, 428608, 7235433442196877134) in
  let w13 = wr64(b, 428616, 7809644666712713760) in
  let w14 = wr64(b, 428624, 8028074707559739936) in
  let w15 = wr64(b, 428632, 2334111957543952494) in
  let w16 = wr64(b, 428640, 7596848471615762025) in
  let w17 = wr64(b, 428648, 170881908) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(mmap)
/// Initialize all static gso pool string pool chunks.
fn w30_pkg_work_4_init_gso_pool(b:int) -> int =
  let p0 = w30_pkg_work_4_init_gso_pool_0(b) in
  let p1 = w30_pkg_work_4_init_gso_pool_1(b) in
  let p2 = w30_pkg_work_4_init_gso_pool_2(b) in
  let p3 = w30_pkg_work_4_init_gso_pool_3(b) in
  p0 + p1 + p2 + p3;

effect(mmap)
/// GSO commit/anchor helper: wr reset.
fn gso_wr_reset(b:int) -> int = wr64(b, 515288, 0);

effect(mmap)
/// GSO commit/anchor helper: wr byte.
fn gso_wr_byte(b:int, c:int) -> int =
  let p = buf_u64(b, 515288) in
  p >= 32700 ? b : (
    let z = buf_set_byte(b, 720896 + p, c & 255) in
    z != 999999999 ? wr64(b, 515288, p + 1) : b
  );

effect(mmap)
/// Execute one loop step for gso wr bytes.
fn step_gso_wr_bytes(b:int, i:int) -> int =
  let src = buf_u64(b, 515296) in
  gso_wr_byte(b, buf_byte(b, src + i));

effect(mmap)
/// GSO commit/anchor helper: wr bytes.
fn gso_wr_bytes(b:int, src:int, n:int) -> int =
  let z = wr64(b, 515296, src) in
  iterate(step_gso_wr_bytes, n, z);

effect(mmap)
/// Execute one loop step for gso wr u64 rev.
fn step_gso_wr_u64_rev(b:int, i:int) -> int =
  let v = buf_u64(b, 515304) in
  v == 0 && i > 0 ? b : (
    let d = v % 10 in
    let p = buf_u64(b, 515312) in
    let z = buf_set_byte(b, 515520 + p, 48 + d) in
    let z1 = z != 999999999 ? wr64(b, 515312, p + 1) : b in
    wr64(z1, 515304, v / 10)
  );

effect(mmap)
/// Execute one loop step for gso wr u64 emit.
fn step_gso_wr_u64_emit(b:int, i:int) -> int =
  let n = buf_u64(b, 515312) in
  i >= n ? b : gso_wr_byte(b, buf_byte(b, 515520 + (n - 1 - i)));

effect(mmap)
/// GSO commit/anchor helper: wr u64.
fn gso_wr_u64(b:int, v:int) -> int =
  v == 0 ? gso_wr_byte(b, 48) : (
    let z0 = wr64(b, 515304, v) in
    let z1 = wr64(z0, 515312, 0) in
    let z2 = iterate(step_gso_wr_u64_rev, 20, z1) in
    iterate(step_gso_wr_u64_emit, 20, z2)
  );

// Check if byte sequence at b+off matches b+lit (len n)
effect(mmap)
/// GSO commit/anchor helper: eq.
fn gso_eq(b:int, off:int, lit:int, n:int) -> int =
  wrk_bytes_eq(b, off, lit, n);

// Parse 16-digit filename ending in ".json\0" at b+off. Returns rev >= 0 or -1.
effect(mmap)
/// Execute one loop step for gso parse rev16.
fn step_gso_parse_rev16(b:int, i:int) -> int =
  let acc = buf_u64(b, 515240) in
  acc < 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 515296) + i) in
    (c >= 48 && c <= 57) ? wr64(b, 515240, acc * 10 + (c - 48)) : wr64(b, 515240, 0 - 1)
  );

effect(mmap)
/// GSO commit/anchor helper: parse commit name.
fn gso_parse_commit_name(b:int, off:int) -> int =
  (buf_byte(b, off + 16) == 46 &&
   buf_byte(b, off + 17) == 106 &&
   buf_byte(b, off + 18) == 115 &&
   buf_byte(b, off + 19) == 111 &&
   buf_byte(b, off + 20) == 110 &&
   buf_byte(b, off + 21) == 0) ? (
    let z0 = wr64(b, 515296, off) in
    let z1 = wr64(z0, 515240, 0) in
    let z2 = iterate(step_gso_parse_rev16, 16, z1) in
    buf_u64(z2, 515240)
  ) : (0 - 1);

effect(mmap)
/// Execute one loop step for gso dir inner.
fn step_gso_dir_inner(b:int, i:int) -> int =
  let pos = buf_u64(b, 515104) in
  let nread = buf_u64(b, 515112) in
  pos >= nread ? b : (
    let reclen = rd16(b, 524288 + pos + 16) in
    reclen <= 0 ? wr64(b, 515104, nread) : (
      let rev = gso_parse_commit_name(b, 524288 + pos + 19) in
      let z0 = (rev >= 0) ? (
        let prev_cnt = buf_u64(b, 515128) in
        let prev_max = buf_u64(b, 515088) in
        let za = wr64(b, 515128, prev_cnt + 1) in
        (rev > prev_max || prev_cnt == 0) ? wr64(za, 515088, rev) : za
      ) : b in
      wr64(z0, 515104, pos + reclen)
    )
  );

effect(mmap, openat)
/// Execute one loop step for gso dir outer.
fn step_gso_dir_outer(b:int, k:int) -> int =
  buf_u64(b, 515120) != 0 ? b : (
    let fd = buf_u64(b, 515096) in
    let nr = fx_getdents64(fd, b + 524288, 65536) in
    nr <= 0 ? wr64(b, 515120, 1) : (
      let z0 = wr64(b, 515104, 0) in
      let z1 = wr64(z0, 515112, nr) in
      iterate(step_gso_dir_inner, 4096, z1)
    )
  );

// Scan <store>/commits for highest valid 16-digit revision. Returns head_rev >= 0 or -1.
effect(mmap, openat, close)
/// GSO commit/anchor helper: scan head rev.
fn gso_scan_head_rev(b:int) -> int =
  let pl = w30_pkg_work_4_evj_build_commits_dir(b, 436224, 517000) in
  let fd = fx_open_dir(b + 517000 + (pl & 0)) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 515096, fd) in
    let z1 = wr64(z0, 515088, 0) in
    let z2 = wr64(z1, 515128, 0) in
    let z3 = wr64(z2, 515120, 0) in
    let z4 = iterate(step_gso_dir_outer, 64, z3) in
    let _cl = fx_close(fd) in
    (buf_u64(z4, 515128) > 0 && _cl != 999999999) ? buf_u64(z4, 515088) : (0 - 1)
  );

// Skip bytes from fd using io_buf at 524288
effect(mmap, read)
/// Execute one loop step for gso skip.
fn step_gso_skip(b:int, i:int) -> int =
  let rem = buf_u64(b, 515072) in
  (rem <= 0 || buf_u64(b, 515080) != 0) ? b : (
    let want = rem > 65536 ? 65536 : rem in
    let got = fx_read(buf_u64(b, 515008), b + 524288, want) in
    got <= 0 ? wr64(b, 515080, 1) : wr64(b, 515072, rem - got)
  );

effect(mmap, read)
/// GSO commit/anchor helper: skip bytes.
fn gso_skip_bytes(b:int, fd:int, count:int) -> int =
  count <= 0 ? 1 : (
    let z0 = wr64(b, 515008, fd) in
    let z1 = wr64(z0, 515072, count) in
    let z2 = wr64(z1, 515080, 0) in
    let z3 = iterate(step_gso_skip, 256, z2) in
    (buf_u64(z3, 515080) == 0 && buf_u64(z3, 515072) == 0) ? 1 : 0
  );

// Read exact bytes from fd into b+dst
effect(mmap, read)
/// Execute one loop step for gso read exact.
fn step_gso_read_exact(b:int, i:int) -> int =
  let rem = buf_u64(b, 515072) in
  (rem <= 0 || buf_u64(b, 515080) != 0) ? b : (
    let dst = buf_u64(b, 515296) in
    let got = fx_read(buf_u64(b, 515008), b + dst, rem) in
    got <= 0 ? wr64(b, 515080, 1) : (
      let z = wr64(b, 515296, dst + got) in
      wr64(z, 515072, rem - got)
    )
  );

effect(mmap, read)
/// GSO commit/anchor helper: read exact.
fn gso_read_exact(b:int, fd:int, dst:int, count:int) -> int =
  let z0 = wr64(b, 515008, fd) in
  let z1 = wr64(z0, 515296, dst) in
  let z2 = wr64(z1, 515072, count) in
  let z3 = wr64(z2, 515080, 0) in
  let z4 = iterate(step_gso_read_exact, 256, z3) in
  (buf_u64(z4, 515080) == 0 && buf_u64(z4, 515072) == 0) ? 1 : 0;

// JSON anchor metadata helpers
effect(mmap)
/// Execute one loop step for gso skip ws.
fn step_gso_skip_ws(b:int, i:int) -> int =
  let p = buf_u64(b, 515136) in
  let ln = buf_u64(b, 515144) in
  p >= ln ? b : (w30_pkg_work_4_is_ws(buf_byte(b, buf_u64(b, 515296) + p)) == 1 ? wr64(b, 515136, p + 1) : b);

effect(mmap)
/// GSO commit/anchor helper: skip ws.
fn gso_skip_ws(b:int) -> int = iterate(step_gso_skip_ws, 64, b);

effect(mmap)
/// Execute one loop step for gso parse dec.
fn step_gso_parse_dec(b:int, i:int) -> int =
  let p = buf_u64(b, 515136) in
  let ln = buf_u64(b, 515144) in
  p >= ln ? b : (
    let c = buf_byte(b, buf_u64(b, 515296) + p) in
    (c >= 48 && c <= 57) ? (
      let z0 = wr64(b, 515168, buf_u64(b, 515168) * 10 + (c - 48)) in
      let z1 = wr64(z0, 515160, 1) in
      wr64(z1, 515136, p + 1)
    ) : b
  );

effect(mmap)
/// Execute one loop step for gso copy hex64.
fn step_gso_copy_hex64(b:int, i:int) -> int =
  buf_u64(b, 515240) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 515304) + i) in
    wrk_is_lhex(c) == 1 ? (
      let z = buf_set_byte(b, buf_u64(b, 515312) + i, c) in
      z != 999999999 ? b : b
    ) : wr64(b, 515240, 1)
  );

// Reads ": "<hex64>"" starting at pos; copies 64 bytes to dst if valid. Returns 1/0.
effect(mmap)
/// GSO commit/anchor helper: try hex64 val.
fn gso_try_hex64_val(b:int, base:int, ln:int, pos:int, dst:int) -> int =
  let z0 = wr64(b, 515296, base) in
  let z1 = wr64(z0, 515144, ln) in
  let z2 = wr64(z1, 515136, pos) in
  let z3 = gso_skip_ws(z2) in
  let p1 = buf_u64(z3, 515136) in
  (p1 >= ln || buf_byte(z3, base + p1) != 58) ? 0 : (
    let z4 = wr64(z3, 515136, p1 + 1) in
    let z5 = gso_skip_ws(z4) in
    let p2 = buf_u64(z5, 515136) in
    (p2 + 66 > ln || buf_byte(z5, base + p2) != 34 || buf_byte(z5, base + p2 + 65) != 34) ? 0 : (
      let z6 = wr64(z5, 515304, base + p2 + 1) in
      let z7 = wr64(z6, 515312, dst) in
      let z8 = wr64(z7, 515240, 0) in
      let z9 = iterate(step_gso_copy_hex64, 64, z8) in
      buf_u64(z9, 515240) == 0 ? 1 : 0
    )
  );

// Single scan over buffer b+515296 (len 515144) tracking JSON string & brace depth.
// Extracts kind=="program-objects", depth-1 revision, depth-1 recordHash, depth-2 semanticHash.
effect(mmap)
/// Execute one loop step for gso scan meta.
fn step_gso_scan_meta(b:int, i:int) -> int =
  let p = buf_u64(b, 515136) in
  let ln = buf_u64(b, 515144) in
  p >= ln ? b : (
    let base = buf_u64(b, 515296) in
    let c = buf_byte(b, base + p) in
    let in_str = buf_u64(b, 515200) in
    in_str == 1 ? (
      let esc = buf_u64(b, 515208) in
      esc == 1 ? wr64(wr64(b, 515208, 0), 515136, p + 1) : (
        c == 92 ? wr64(wr64(b, 515208, 1), 515136, p + 1) : (
          c == 34 ? wr64(wr64(b, 515200, 0), 515136, p + 1) : wr64(b, 515136, p + 1)
        )
      )
    ) : (
      c == 123 ? wr64(wr64(b, 515192, buf_u64(b, 515192) + 1), 515136, p + 1) : (
        c == 125 ? wr64(wr64(b, 515192, buf_u64(b, 515192) - 1), 515136, p + 1) : (
          c == 34 ? (
            let dep = buf_u64(b, 515192) in
            // Check "kind" at depth 1
            (dep == 1 && p + 6 <= ln && gso_eq(b, base + p, 428400, 6) == 1) ? (
              let z0 = wr64(b, 515136, p + 6) in
              let z1 = gso_skip_ws(z0) in
              let p1 = buf_u64(z1, 515136) in
              (p1 < ln && buf_byte(z1, base + p1) == 58) ? (
                let z2 = gso_skip_ws(wr64(z1, 515136, p1 + 1)) in
                let p2 = buf_u64(z2, 515136) in
                (p2 + 17 <= ln && gso_eq(z2, base + p2, 428408, 17) == 1) ?
                  wr64(wr64(z2, 515152, 1), 515136, p2 + 17) : wr64(z2, 515136, p2)
              ) : z1
            ) : (
              // Check "revision" at depth 1
              (dep == 1 && p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1) ? (
                let z0 = wr64(b, 515136, p + 10) in
                let z1 = gso_skip_ws(z0) in
                let p1 = buf_u64(z1, 515136) in
                (p1 < ln && buf_byte(z1, base + p1) == 58) ? (
                  let z2 = gso_skip_ws(wr64(z1, 515136, p1 + 1)) in
                  let z3 = wr64(z2, 515168, 0) in
                  iterate(step_gso_parse_dec, 20, z3)
                ) : z1
              ) : (
                // Check "recordHash" at depth 1
                (dep == 1 && p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1) ? (

                  let ok = gso_try_hex64_val(b, base, ln, p + 12, buf_u64(b, 515224)) in
                  let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
                  wr64(z0, 515136, p + 12)
                ) : (
                  // Check "semanticHash" at depth 2
                  (dep == 2 && p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
                    let ok = gso_try_hex64_val(b, base, ln, p + 14, buf_u64(b, 515232)) in
                    let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
                    wr64(z0, 515136, p + 14)
                  ) : wr64(wr64(b, 515200, 1), 515136, p + 1)
                )
              )
            )
          ) : wr64(b, 515136, p + 1)
        )
      )
    )
  );

// Streaming scan fallback for plain JSON commits > 128 KiB (matches key tokens inside 64 KiB chunks)
effect(mmap)
/// Execute one loop step for gso stream scan.
fn step_gso_stream_scan(b:int, i:int) -> int =
  let p = buf_u64(b, 515136) in
  let ln = buf_u64(b, 515144) in
  p >= ln ? b : (
    let base = buf_u64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 6 <= ln && gso_eq(b, base + p, 428400, 6) == 1 && buf_u64(b, 515152) == 0) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 6)) in
        let p1 = buf_u64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let p2 = buf_u64(z1, 515136) in
          (p2 + 17 <= ln && gso_eq(z1, base + p2, 428408, 17) == 1) ?
            wr64(wr64(z1, 515152, 1), 515136, p2 + 17) : wr64(z1, 515136, p + 6)
        ) : wr64(z0, 515136, p + 6)
      ) : (
        (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1 && buf_u64(b, 515160) == 0) ? (
          let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
          let p1 = buf_u64(z0, 515136) in
          (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
            let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
            let z2 = wr64(z1, 515168, 0) in
            iterate(step_gso_parse_dec, 20, z2)
          ) : wr64(z0, 515136, p + 10)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1 && buf_u64(b, 515176) == 0) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, buf_u64(b, 515224)) in
            let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
            wr64(z0, 515136, p + 12)
          ) : (
            (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1 && buf_u64(b, 515184) == 0) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 14, buf_u64(b, 515232)) in
              let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
              wr64(z0, 515136, p + 14)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap, read)
/// Execute one loop step for gso stream chunks.
fn step_gso_stream_chunks(b:int, k:int) -> int =
  buf_u64(b, 515080) != 0 ? b : (
    let nr = fx_read(buf_u64(b, 515008), b + 524288 + 256, 65280) in
    nr <= 0 ? wr64(b, 515080, 1) : (
      let tot = 256 + nr in
      let z0 = wr64(b, 515296, 524288) in
      let z1 = wr64(z0, 515144, tot) in
      let z2 = wr64(z1, 515136, 0) in
      let z3 = iterate(step_gso_stream_scan, 65536, z2) in
      w30_pkg_work_4_copy_mem(z3, 524288, 524288 + tot - 256, 256)
    )
  );

// Reads commit `rev` from store at b+436224, handles GSJOBJ01 & plain JSON.
// Stores recordHash->rh_dst, semanticHash->sh_dst.
// Stores metadata summary in 515248(is_gsjobj), 515256(obj_count), 515264(page_size), 515272(meta_len).
// Returns 1 on success, -1 open/stat err, -2 invalid GSJOBJ01 header, -3 invalid metadata.
effect(mmap, openat, fstat, read, close)
/// GSO commit/anchor helper: read commit.
fn gso_read_commit(b:int, rev:int, rh_dst:int, sh_dst:int) -> int =
  let pl = w30_pkg_work_4_evj_build_commit_path(b, 436224, rev, 515920) in
  w30_pkg_work_4_has_dotdot(b, 515920 + (pl & 0)) != 0 ? (0 - 1) : (
    let fd = fx_open_nf(b + 515920) in
    fd < 0 ? (0 - 1) : (
      let st_rc = fx_fstat(fd, b + 515328) in
      let mode = rd32(b, 515328 + 24) in
      let fsize = buf_u64(b, 515328 + 48) in
      (st_rc != 0 || (mode & 61440) != 32768 || fsize < 8) ? (
        let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 1) : (0 - 1)
      ) : (
        let hn = fx_read(fd, b + 515520, fsize < 32 ? fsize : 32) in
        hn < 8 ? (
          let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
        ) : (
          // Reset parse state
          let z0 = wr64(b, 515152, 0) in
          let z1 = wr64(z0, 515160, 0) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = wr64(z2, 515176, 0) in
          let z4 = wr64(z3, 515184, 0) in
          let z5 = wr64(z4, 515192, 0) in
          let z6 = wr64(z5, 515200, 0) in
          let z7 = wr64(z6, 515208, 0) in
          let z8 = wr64(z7, 515224, rh_dst) in
          let z9 = wr64(z8, 515232, sh_dst) in
          let za = wr64(z9, 515248, 0) in
          let zb = wr64(za, 515256, 0) in
          let zc = wr64(zb, 515264, 0) in
          let zd = wr64(zc, 515272, 0) in
          // Check GSJOBJ01 magic: "GSJOBJ01" = 3544414555399148359 LE
          buf_u64(zd, 515520) == 3544414555399148359 ? (
            hn < 32 ? (
              let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
            ) : (
              let hdr_rev = buf_u64(zd, 515528) in
              let obj_cnt = rd32(zd, 515536) in
              let pg_sz = rd32(zd, 515540) in
              let meta_len = buf_u64(zd, 515544) in
              (hdr_rev != rev || obj_cnt < 1 || pg_sz < 1 || pg_sz > 64 || meta_len < 1 || meta_len > 131072) ? (
                let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
              ) : (
                let pages = (obj_cnt + pg_sz - 1) / pg_sz in
                let meta_off = 32 + pages * 24 in
                (meta_off > fsize || meta_len > fsize - meta_off) ? (
                  let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
                ) : (
                  let sk = gso_skip_bytes(zd, fd, meta_off - 32) in
                  let rdok = sk == 1 ? gso_read_exact(zd, fd, 589824, meta_len) : 0 in
                  let _cl = fx_close(fd) in
                  (rdok != 1 || _cl == 999999999) ? (0 - 2) : (
                    let zm0 = wr64(zd, 515248, 1) in
                    let zm1 = wr64(zm0, 515256, obj_cnt) in
                    let zm2 = wr64(zm1, 515264, pg_sz) in
                    let zm3 = wr64(zm2, 515272, meta_len) in
                    let zm4 = wr64(zm3, 515296, 589824) in
                    let zm5 = wr64(zm4, 515144, meta_len) in
                    let zm6 = wr64(zm5, 515136, 0) in
                    let zm7 = iterate(step_gso_scan_meta, 131072, zm6) in
                    (buf_u64(zm7, 515152) == 1 && buf_u64(zm7, 515160) == 1 && buf_u64(zm7, 515168) == rev &&
                     buf_u64(zm7, 515176) == 1 && buf_u64(zm7, 515184) == 1) ? 1 : (0 - 3)
                  )
                )
              )
            )
          ) : (
            // Plain JSON branch
            let _cp = w30_pkg_work_4_copy_mem(zd, 589824, 515520, hn) in
            let rem = fsize - hn in
            fsize <= 131072 ? (
              let rdok = rem > 0 ? gso_read_exact(_cp, fd, 589824 + hn, rem) : 1 in
              let _cl = fx_close(fd) in
              (rdok != 1 || _cl == 999999999) ? (0 - 3) : (
                let zp0 = wr64(_cp, 515248, 0) in
                let zp1 = wr64(zp0, 515272, fsize) in
                let zp2 = wr64(zp1, 515296, 589824) in
                let zp3 = wr64(zp2, 515144, fsize) in
                let zp4 = wr64(zp3, 515136, 0) in
                let zp5 = iterate(step_gso_scan_meta, 131072, zp4) in
                (buf_u64(zp5, 515152) == 1 && buf_u64(zp5, 515160) == 1 && buf_u64(zp5, 515168) == rev &&
                 buf_u64(zp5, 515176) == 1 && buf_u64(zp5, 515184) == 1) ? 1 : (0 - 3)
              )
            ) : (
              // Large plain JSON > 128 KiB: streaming scan in 64 KiB chunks with 256-byte overlap
              let _z0 = w30_pkg_work_4_zero_mem(_cp, 524288, 256) in
              let _z1 = w30_pkg_work_4_copy_mem(_z0, 524288 + 256 - hn, 515520, hn) in
              let _z2 = wr64(_z1, 515008, fd) in
              let _z3 = wr64(_z2, 515080, 0) in
              let _z4 = wr64(_z3, 515272, fsize) in
              let _z5 = iterate(step_gso_stream_chunks, 256, _z4) in
              let _cl = fx_close(fd) in
              (_cl != 999999999 &&
               buf_u64(_z5, 515152) == 1 && buf_u64(_z5, 515160) == 1 && buf_u64(_z5, 515168) == rev &&
               buf_u64(_z5, 515176) == 1 && buf_u64(_z5, 515184) == 1) ? 1 : (0 - 3)
            )
          )
        )
      )
    )
  );

// Parse request JSON "anchor" fields (revision, semanticHash, recordHash, genesis)
// Uses 518280(rev), 518040(sh), 518120(rh), 518200(gen), and flags 515160, 515184, 515176, 515152.
effect(mmap)
/// Execute one loop step for gso parse req anc.
fn step_gso_parse_req_anc(b:int, i:int) -> int =
  let p = buf_u64(b, 515136) in
  let ln = buf_u64(b, 515144) in
  p >= ln ? b : (
    let base = buf_u64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
        let p1 = buf_u64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = iterate(step_gso_parse_dec, 20, z2) in
          wr64(z3, 518280, buf_u64(z3, 515168))
        ) : wr64(z0, 515136, p + 10)
      ) : (
        (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
          let ok = gso_try_hex64_val(b, base, ln, p + 14, 518040) in
          wr64(ok == 1 ? wr64(b, 515184, 1) : b, 515136, p + 14)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, 518120) in
            wr64(ok == 1 ? wr64(b, 515176, 1) : b, 515136, p + 12)
          ) : (
            (p + 9 <= ln && gso_eq(b, base + p, 428480, 9) == 1) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 9, 518200) in
              wr64(ok == 1 ? wr64(b, 515152, 1) : b, 515136, p + 9)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap)
/// GSO commit/anchor helper: verify req anchor.
fn gso_verify_req_anchor(b:int, req_len:int, head_rev:int) -> int =
  let z0 = wr64(b, 515152, 0) in
  let z1 = wr64(z0, 515160, 0) in
  let z2 = wr64(z1, 515168, 0) in
  let z3 = wr64(z2, 515176, 0) in
  let z4 = wr64(z3, 515184, 0) in
  let z5 = wr64(z4, 515296, 0) in
  let z6 = wr64(z5, 515144, req_len) in
  let z7 = wr64(z6, 515136, 0) in
  let z8 = iterate(step_gso_parse_req_anc, 4096, z7) in
  (buf_u64(z8, 515160) == 1 && buf_u64(z8, 515184) == 1 &&
   buf_u64(z8, 515176) == 1 && buf_u64(z8, 515152) == 1 &&
   buf_u64(z8, 518280) == head_rev &&
   wrk_bytes_eq(z8, 518040, 515600, 64) == 1 &&
   wrk_bytes_eq(z8, 518120, 515680, 64) == 1 &&
   wrk_bytes_eq(z8, 518200, 515760, 64) == 1) ? 1 : 0;

// Loads genesis (rev 0) and head (max_rev) anchors into 515760(gen_rh), 515680(head_rh), 515600(head_sh).
// Returns head_rev >= 0 on success, -1 empty commits, -2/-3 corrupt record.
effect(mmap, openat, fstat, read, close)
/// GSO commit/anchor helper: load live anchor.
fn gso_load_live_anchor(b:int) -> int =
  let head_rev = gso_scan_head_rev(b) in
  head_rev < 0 ? (0 - 1) : (
    let grc = gso_read_commit(b, 0, 515760, 515840) in
    grc != 1 ? grc : (
      head_rev == 0 ? (
        let z0 = w30_pkg_work_4_copy_mem(b, 515680, 515760, 64) in
        let z1 = w30_pkg_work_4_copy_mem(z0, 515600, 515840, 64) in
        z1 != 999999999 ? 0 : (0 - 1)
      ) : (
        let hrc = gso_read_commit(b, head_rev, 515680, 515600) in
        hrc != 1 ? hrc : head_rev
      )
    )
  );

effect(mmap, write)
/// GSO commit/anchor helper: emit anchored.
fn gso_emit_anchored(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428032, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z9 = gso_wr_bytes(z8, 428168, 8) in
  w30_pkg_work_4_put_s(z9, 720896, buf_u64(z9, 515288));

effect(mmap, write)
/// GSO commit/anchor helper: emit inspected.
fn gso_emit_inspected(b:int, head_rev:int) -> int =
  let is_p = buf_u64(b, 515248) in
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428184, 40) in
  let z2 = is_p == 1 ? gso_wr_bytes(z1, 428376, 8) : gso_wr_bytes(z1, 428392, 4) in
  let z3 = gso_wr_bytes(z2, 428232, 33) in
  let z4 = gso_wr_u64(z3, head_rev) in
  let z5 = gso_wr_bytes(z4, 428096, 23) in
  let z6 = gso_wr_bytes(z5, 515600, 64) in
  let z7 = gso_wr_bytes(z6, 428120, 22) in
  let z8 = gso_wr_bytes(z7, 515680, 64) in
  let z9 = gso_wr_bytes(z8, 428144, 19) in
  let za = gso_wr_bytes(z9, 515760, 64) in
  let zb = gso_wr_bytes(za, 428272, 24) in
  let zc = gso_wr_u64(zb, buf_u64(zb, 515256)) in
  let zd = gso_wr_bytes(zc, 428304, 16) in
  let ze = gso_wr_u64(zd, buf_u64(zd, 515264)) in
  let zf = gso_wr_bytes(ze, 428328, 22) in
  let zg = gso_wr_u64(zf, buf_u64(zf, 515272)) in
  let zh = gso_wr_bytes(zg, 428352, 23) in
  w30_pkg_work_4_put_s(zh, 720896, buf_u64(zh, 515288));

effect(mmap, openat, fstat, read, write, close)
/// Run pkg-work subcommand handler: inspect live.
fn wrk_cmd_inspect_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    w30_pkg_work_4_put_e(b, 428568, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      w30_pkg_work_4_put_e(b, 428496, 64) != 999999999 ? 1 : 1
    ) : (
      let o = gso_emit_inspected(b, head_rev) in
      o != 999999999 ? 0 : 1
    )
  );

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

effect(mmap)
/// SHA-256 helper: blk s.
fn w30_pkg_work_4_s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = w30_pkg_work_4_s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
/// SHA-256 helper: feed fast.
fn w30_pkg_work_4_sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (w30_pkg_work_4_rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(w30_pkg_work_4_s256_blk_s, nblk, ptr, ctx) in
     let _wt = w30_pkg_work_4_wr_u64_le(ctx + (_b & 0), 96, w30_pkg_work_4_rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? w30_pkg_work_4_s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    w30_pkg_work_4_s256_update(ctx, ptr, n);

effect(mmap)
/// Initialize static prp pool string chunk 0.
fn w30_pkg_work_4_init_prp_pool_0(b:int) -> int =
  let w0 = wr64(b, 429056, 7022078772697526319) in
  let w1 = wr64(w0, 429064, 29548) in
  let w2 = wr64(w1, 429072, 7022078772697526319) in
  let w3 = wr64(w2, 429080, 3346294868894774124) in
  let w4 = wr64(w3, 429088, 0) in
  let w5 = wr64(w4, 429096, 7022078772697526319) in
  let w6 = wr64(w5, 429104, 3109740) in
  let w7 = wr64(w6, 429112, 474316237358) in
  let w8 = wr64(w7, 429120, 4189021028785791611) in
  let w9 = wr64(w8, 429128, 8246140857220036386) in
  let w10 = wr64(w9, 429136, 3180223452681302127) in
  let w11 = wr64(w10, 429144, 2482456962322952994) in
  let w12 = wr64(w11, 429152, 8317990660740227642) in
  let w13 = wr64(w12, 429160, 7953752912891634789) in
  let w14 = wr64(w13, 429168, 4189020869821362020) in
  let w15 = wr64(w14, 429176, 34) in
  let w16 = wr64(w15, 429184, 8027775661515090978) in
  let w17 = wr64(w16, 429192, 8531350561545134706) in
  let w18 = wr64(w17, 429200, 16363406360146793) in
  let w19 = wr64(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static prp pool string chunk 1.
fn w30_pkg_work_4_init_prp_pool_1(b:int) -> int =
  let w0 = wr64(b, 429216, 975336563) in
  let w1 = wr64(w0, 429224, 2685) in
  let w2 = wr64(w1, 429232, 7022364309382498939) in
  let w3 = wr64(w2, 429240, 8080056115514275188) in
  let w4 = wr64(w3, 429248, 2478217241425899378) in
  let w5 = wr64(w4, 429256, 7164770856388790828) in
  let w6 = wr64(w5, 429264, 755232796572807016) in
  let w7 = wr64(w6, 429272, 8531350560016703520) in
  let w8 = wr64(w7, 429280, 2322206415573840745) in
  let w9 = wr64(w8, 429288, 0) in
  let w10 = wr64(w9, 429296, 2314861394662531082) in
  let w11 = wr64(w10, 429304, 7378707516632426530) in
  let w12 = wr64(w11, 429312, 37521809630281) in
  let w13 = wr64(w12, 429320, 175966754) in
  let w14 = wr64(w13, 429328, 8027775661514969927) in
  let w15 = wr64(w14, 429336, 7306930285074129010) in
  let w16 = wr64(w15, 429344, 7309955058905397860) in
  let w17 = wr64(w16, 429352, 7142820508308890721) in
  let w18 = wr64(w17, 429360, 7647240184772326005) in
  let w19 = wr64(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static prp pool string chunk 2.
fn w30_pkg_work_4_init_prp_pool_2(b:int) -> int =
  let w0 = wr64(b, 429376, 7307502048463840366) in
  let w1 = wr64(w0, 429384, 751654054884614263) in
  let w2 = wr64(w1, 429392, 0) in
  let w3 = wr64(w2, 429400, 2334106421097295433) in
  let w4 = wr64(w3, 429408, 8462952472512590447) in
  let w5 = wr64(w4, 429416, 8028264827789014128) in
  let w6 = wr64(w5, 429424, 7309940795038921333) in
  let w7 = wr64(w6, 429432, 44634894179) in
  let w8 = wr64(w7, 429440, 8367798494427701574) in
  let w9 = wr64(w8, 429448, 7163377007770804335) in
  let w10 = wr64(w9, 429456, 8243117977749974113) in
  let w11 = wr64(w10, 429464, 2329283636998924659) in
  let w12 = wr64(w11, 429472, 8030604370098941815) in
  let w13 = wr64(w12, 429480, 11460607700848) in
  let w14 = wr64(w13, 429488, 3978425819141910832) in
  let w15 = wr64(w14, 429496, 7378413942531504440) in
  let w16 = wr64(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
/// Initialize all static prp pool string pool chunks.
fn w30_pkg_work_4_init_prp_pool(b:int) -> int =
  let p0 = w30_pkg_work_4_init_prp_pool_0(b) in
  let p1 = w30_pkg_work_4_init_prp_pool_1(b) in
  let p2 = w30_pkg_work_4_init_prp_pool_2(b) in
  p0 + p1 + p2;

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

effect(mmap)
/// Copy one 64-byte block into the SHA-256 working buffer.
fn w30_pkg_work_4_step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, buf_u64(b, 772112) + i) in
  let _w = buf_set_byte(b, buf_u64(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
/// Review/receipt verification helper: sha256 domain to.
fn rvc_sha256_domain_to(b:int, tag_le64:int, head_rev:int, req_len:int, dst_off:int) -> int =
  let c = b + 771072 in
  let _h0 = wr64(b, 772096, tag_le64) in
  let _h1 = wr64(_h0, 772104, head_rev) in
  let _i = w30_pkg_work_4_s256_init(c) in
  let _u1 = w30_pkg_work_4_sha256_feed_fast(c + (_i & 0), _h1 + 772096, 16) in
  let _u2 = w30_pkg_work_4_sha256_feed_fast(c + (_u1 & 0), _h1, req_len) in
  let _f = w30_pkg_work_4_s256_final_hex(c + (_u2 & 0)) in
  let _s0 = wr64(_h1 + (_f & 0), 772112, 771312) in
  let _s1 = wr64(_s0, 772120, dst_off) in
  iterate(w30_pkg_work_4_step_s256_cp64, 64, _s1);

effect(mmap)
/// Proposal persistence helper: compute handoff id.
fn prp_compute_handoff_id(b:int, req_len:int, head_rev:int) -> int =
  rvc_sha256_domain_to(b, 4210988188890395495, head_rev, req_len, 753664);

effect(mmap)
/// Proposal persistence helper: p reset.
fn prp_p_reset(b:int, dst:int) -> int =
  let z0 = wr64(b, 757360, dst) in
  wr64(z0, 757368, 0);

effect(mmap)
/// Proposal persistence helper: p byte.
fn prp_p_byte(b:int, c:int) -> int =
  let p = buf_u64(b, 757368) in
  p >= 1200 ? b : (
    let z = buf_set_byte(b, buf_u64(b, 757360) + p, c & 255) in
    z != 999999999 ? wr64(b, 757368, p + 1) : b
  );

effect(mmap)
/// Execute one loop step for prp p bytes.
fn step_prp_p_bytes(b:int, i:int) -> int =
  prp_p_byte(b, buf_byte(b, buf_u64(b, 757320) + i));

effect(mmap)
/// Proposal persistence helper: p bytes.
fn prp_p_bytes(b:int, src:int, n:int) -> int =
  let z0 = wr64(b, 757320, src) in
  iterate(step_prp_p_bytes, n, z0);

effect(mmap)
/// Proposal persistence helper: p cstr.
fn prp_p_cstr(b:int, src:int) -> int =
  let n = w30_pkg_work_4_st_len(b, src) in
  prp_p_bytes(b, src, n);

effect(mmap)
/// Proposal persistence helper: build paths.
fn prp_build_paths(b:int) -> int =
  // proposals_dir = <store>/proposals
  let a0 = prp_p_reset(b, 753728) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, 429056, 10) in
  let a3 = prp_p_byte(a2, 0) in
  // tmp_path = <store>/proposals/.tmp.<handoffId>.json
  let t0 = prp_p_reset(a3, 754752) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, 429072, 16) in
  let t3 = prp_p_bytes(t2, 753664, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  // final_path = <store>/proposals/<handoffId>.json
  let f0 = prp_p_reset(t5, 756032) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429096, 11) in
  let f3 = prp_p_bytes(f2, 753664, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap, write)
/// Execute one loop step for prp write all.
fn step_prp_write_all(b:int, i:int) -> int =
  let rem = buf_u64(b, 757328) in
  (rem <= 0 || buf_u64(b, 757344) != 0) ? b : (
    let pos = buf_u64(b, 757336) in
    let nw = fx_write(buf_u64(b, 757352), b + pos, rem) in
    nw <= 0 ? wr64(b, 757344, 1) : (
      let z0 = wr64(b, 757336, pos + nw) in
      wr64(z0, 757328, rem - nw)
    )
  );

effect(mmap, write)
/// Proposal persistence helper: write all.
fn prp_write_all(b:int, fd:int, src:int, len:int) -> int =
  let z0 = wr64(b, 757352, fd) in
  let z1 = wr64(z0, 757336, src) in
  let z2 = wr64(z1, 757328, len) in
  let z3 = wr64(z2, 757344, 0) in
  let z4 = iterate(step_prp_write_all, 64, z3) in
  (buf_u64(z4, 757344) == 0 && buf_u64(z4, 757328) == 0) ? 1 : 0;

// Atomically persist proposal record:
//   mkdirat(0700) -> openat(O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW, 0600) -> write_all -> fsync -> close -> rename -> dir fsync
effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
/// Proposal persistence helper: persist atomic.
fn prp_persist_atomic(b:int, req_len:int, head_rev:int) -> int =
  let z0 = prp_build_paths(b) in
  (w30_pkg_work_4_has_dotdot(z0, 753728) != 0 || w30_pkg_work_4_has_dotdot(z0, 754752) != 0 || w30_pkg_work_4_has_dotdot(z0, 756032) != 0) ? 0 : (
    let mk = fx_evj_mkdirat(z0 + 753728, 448) in
    (mk != 0 && mk != (0 - 17)) ? 0 : (
      // Check proposals_dir is a real directory (O_DIRECTORY|O_NOFOLLOW)
      let dfd = fx_open_dir(z0 + 753728) in
      dfd < 0 ? 0 : (
        // Build proposal JSON in gso_wr buffer (720896)
        let j0 = gso_wr_reset(z0) in
        let j1 = gso_wr_bytes(j0, 429120, 57) in
        let j2 = gso_wr_bytes(j1, 753664, 64) in
        let j3 = gso_wr_bytes(j2, 429184, 23) in
        let j4 = gso_wr_u64(j3, head_rev) in
        let j5 = gso_wr_bytes(j4, 428096, 23) in
        let j6 = gso_wr_bytes(j5, 515600, 64) in
        let j7 = gso_wr_bytes(j6, 428120, 22) in
        let j8 = gso_wr_bytes(j7, 515680, 64) in
        let j9 = gso_wr_bytes(j8, 428144, 19) in
        let ja = gso_wr_bytes(j9, 515760, 64) in
        let ja_q = gso_wr_byte(ja, 34) in
        let jb = gso_wr_bytes(ja_q, 429208, 12) in
        let jc = req_len <= 16384 ? gso_wr_bytes(jb, 0, req_len) : jb in
        let jd = gso_wr_bytes(jc, 429224, 2) in
        let jlen = buf_u64(jd, 515288) in
        // Open temp file: O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW = 1|64|128|131072 = 131265, mode 0600 = 384
        let fd = fx_evj_open_rw(jd + 754752, 131265, 384) in
        fd < 0 ? (
          let _cd = fx_close(dfd) in _cd != 999999999 ? 0 : 0
        ) : (
          let wok = prp_write_all(jd, fd, 720896, jlen) in
          let fsy = wok == 1 ? fx_evj_fsync(fd) : (0 - 1) in
          let cl = fx_close(fd) in
          (wok != 1 || fsy != 0 || cl == 999999999) ? (
            let _ul = fx_evj_unlinkat(jd + 754752) in
            let _cd = fx_close(dfd) in
            (_ul + _cd) != 999999999 ? 0 : 0
          ) : (
            let rn = fx_evj_rename(jd + 754752, jd + 756032) in
            let _cd = fx_close(dfd) in
            let dfd2 = rn >= 0 ? fx_open_dir(jd + 753728) : (0 - 1) in
            let dfsy = dfd2 >= 0 ? fx_evj_fsync(dfd2) : (0 - 1) in
            let _cd2 = dfd2 >= 0 ? fx_close(dfd2) : 0 in
            rn < 0 ? (
              let _ul = fx_evj_unlinkat(jd + 754752) in
              (_ul + _cd) != 999999999 ? 0 : 0
            ) : (
              ((dfsy >= 0 || dfsy == (0 - 22)) && (_cd + _cd2) != 999999999) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
/// Proposal persistence helper: emit proposed.
fn prp_emit_proposed(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429232, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z8q = gso_wr_byte(z8, 34) in
  let z9 = gso_wr_bytes(z8q, 429296, 22) in
  let za = gso_wr_bytes(z9, 753664, 64) in
  let zb = gso_wr_bytes(za, 429320, 4) in
  w30_pkg_work_4_put_s(zb, 720896, buf_u64(zb, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Run pkg-work subcommand handler: propose live.
fn wrk_cmd_propose_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    w30_pkg_work_4_put_e(b, 429400, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      w30_pkg_work_4_put_e(b, 429328, 64) != 999999999 ? 1 : 1
    ) : (
      let h = prp_compute_handoff_id(b, req_len, head_rev) in
      prp_persist_atomic(h, req_len, head_rev) != 1 ? (
        w30_pkg_work_4_put_e(h, 429440, 46) != 999999999 ? 1 : 1
      ) : (
        let o = prp_emit_proposed(h, head_rev) in
        o != 999999999 ? 0 : 1
      )
    )
  );


effect(mmap)
/// Initialize static rvc pool string chunk 0.
fn w30_pkg_work_4_init_rvc_pool_0(b:int) -> int =
  let w0 = wr64(b, 429568, 8320230340222612015) in
  let w1 = wr64(w0, 429576, 0) in
  let w2 = wr64(w1, 429584, 8320230340222612015) in
  let w3 = wr64(w2, 429592, 47) in
  let w4 = wr64(w3, 429600, 8320230340222612015) in
  let w5 = wr64(w4, 429608, 51060407545391) in
  let w6 = wr64(w5, 429616, 8390321989971440175) in
  let w7 = wr64(w6, 429624, 115) in
  let w8 = wr64(w7, 429632, 8390321989971440175) in
  let w9 = wr64(w8, 429640, 12147) in
  let w10 = wr64(w9, 429648, 8390321989971440175) in
  let w11 = wr64(w10, 429656, 13071464331620211) in
  let w12 = wr64(w11, 429664, 8319683848551211643) in
  let w13 = wr64(w12, 429672, 7307502048463960610) in
  let w14 = wr64(w13, 429680, 7309942718126646647) in
  let w15 = wr64(w14, 429688, 4189020870106507638) in
  let w16 = wr64(w15, 429696, 34) in
  let w17 = wr64(w16, 429704, 7953758699403750434) in
  let w18 = wr64(w17, 429712, 2479358456530954612) in
  let w19 = wr64(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static rvc pool string chunk 1.
fn w30_pkg_work_4_init_rvc_pool_1(b:int) -> int =
  let w0 = wr64(b, 429728, 8316308364994948130) in
  let w1 = wr64(w0, 429736, 249685765993) in
  let w2 = wr64(w1, 429744, 8245924219001578028) in
  let w3 = wr64(w2, 429752, 7599372962113468962) in
  let w4 = wr64(w3, 429760, 63919556094323) in
  let w5 = wr64(w4, 429768, 8319683848551211643) in
  let w6 = wr64(w5, 429776, 7307502048463960610) in
  let w7 = wr64(w6, 429784, 7953675989863916919) in
  let w8 = wr64(w7, 429792, 2484643539048163427) in
  let w9 = wr64(w8, 429800, 7957695010998478194) in
  let w10 = wr64(w9, 429808, 14882) in
  let w11 = wr64(w10, 429816, 8026661800519019645) in
  let w12 = wr64(w11, 429824, 6573604485099775590) in
  let w13 = wr64(w12, 429832, 7953758699403750493) in
  let w14 = wr64(w13, 429840, 2479358456530954612) in
  let w15 = wr64(w14, 429848, 8762) in
  let w16 = wr64(w15, 429856, 7307502048463957026) in
  let w17 = wr64(w16, 429864, 37633080445303) in
  let w18 = wr64(w17, 429872, 687394) in
  let w19 = wr64(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static rvc pool string chunk 2.
fn w30_pkg_work_4_init_rvc_pool_2(b:int) -> int =
  let w0 = wr64(b, 429888, 8098988783378250274) in
  let w1 = wr64(w0, 429896, 7309942718126646644) in
  let w2 = wr64(w1, 429904, 4189020870106507638) in
  let w3 = wr64(w2, 429912, 34) in
  let w4 = wr64(w3, 429920, 8319683848551211643) in
  let w5 = wr64(w4, 429928, 8098988783378250274) in
  let w6 = wr64(w5, 429936, 7309942718126646644) in
  let w7 = wr64(w6, 429944, 4189032028197579126) in
  let w8 = wr64(w7, 429952, 8389750278319186476) in
  let w9 = wr64(w8, 429960, 4189025448170644329) in
  let w10 = wr64(w9, 429968, 34) in
  let w11 = wr64(w10, 429976, 7594585633987898402) in
  let w12 = wr64(w11, 429984, 2484679924669183088) in
  let w13 = wr64(w12, 429992, 7226438354537440626) in
  let w14 = wr64(w13, 430000, 2243106) in
  let w15 = wr64(w14, 430008, 8463496752511724578) in
  let w16 = wr64(w15, 430016, 7305792289362289267) in
  let w17 = wr64(w16, 430024, 9033514014241813616) in
  let w18 = wr64(w17, 430032, 10) in
  let w19 = wr64(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static rvc pool string chunk 3.
fn w30_pkg_work_4_init_rvc_pool_3(b:int) -> int =
  let w0 = wr64(b, 430048, 8804) in
  let w1 = wr64(w0, 430056, 7598819836007117602) in
  let w2 = wr64(w1, 430064, 2466321577946466403) in
  let w3 = wr64(w2, 430072, 8245940423039799877) in
  let w4 = wr64(w3, 430080, 8603398620390236267) in
  let w5 = wr64(w4, 430088, 2334102023183623712) in
  let w6 = wr64(w5, 430096, 7598542776302595956) in
  let w7 = wr64(w6, 430104, 7596850692080301171) in
  let w8 = wr64(w7, 430112, 11516626362723) in
  let w9 = wr64(w8, 430120, 8245940423039799877) in
  let w10 = wr64(w9, 430128, 8317990652099108971) in
  let w11 = wr64(w10, 430136, 7956017156253884517) in
  let w12 = wr64(w11, 430144, 8533873931993423975) in
  let w13 = wr64(w12, 430152, 8531350552572423265) in
  let w14 = wr64(w13, 430160, 11425845568873) in
  let w15 = wr64(w14, 430168, 8245940423039799877) in
  let w16 = wr64(w15, 430176, 8317990652099108971) in
  let w17 = wr64(w16, 430184, 8603398620390236261) in
  let w18 = wr64(w17, 430192, 2334116329619288608) in
  let w19 = wr64(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static rvc pool string chunk 4.
fn w30_pkg_work_4_init_rvc_pool_4(b:int) -> int =
  let w0 = wr64(b, 430208, 7309462460549853807) in
  let w1 = wr64(w0, 430216, 174351730) in
  let w2 = wr64(w1, 430224, 8245940423039799877) in
  let w3 = wr64(w2, 430232, 8317990652099108971) in
  let w4 = wr64(w3, 430240, 7234307576302018661) in
  let w5 = wr64(w4, 430248, 8318822993961645088) in
  let w6 = wr64(w5, 430256, 7305794561370256233) in
  let w7 = wr64(w6, 430264, 7885649433054179433) in
  let w8 = wr64(w7, 430272, 2948256348857193) in
  let w9 = wr64(w8, 430280, 8245940423039799877) in
  let w10 = wr64(w9, 430288, 8603398620390236267) in
  let w11 = wr64(w10, 430296, 7310309148815483695) in
  let w12 = wr64(w11, 430304, 2338053650694168864) in
  let w13 = wr64(w12, 430312, 7521983764435790189) in
  let w14 = wr64(w13, 430320, 7809651266651582240) in
  let w15 = wr64(w14, 430328, 2661) in
  let w16 = wr64(w15, 430336, 8245940423039799877) in
  let w17 = wr64(w16, 430344, 8603398620390236267) in
  let w18 = wr64(w17, 430352, 7310309148815483695) in
  let w19 = wr64(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initialize static rvc pool string chunk 5.
fn w30_pkg_work_4_init_rvc_pool_5(b:int) -> int =
  let w0 = wr64(b, 430368, 7020677651336489059) in
  let w1 = wr64(w0, 430376, 7308324465885667702) in
  let w2 = wr64(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
/// Initialize all static rvc pool string pool chunks.
fn w30_pkg_work_4_init_rvc_pool(b:int) -> int =
  let p0 = w30_pkg_work_4_init_rvc_pool_0(b) in
  let p1 = w30_pkg_work_4_init_rvc_pool_1(b) in
  let p2 = w30_pkg_work_4_init_rvc_pool_2(b) in
  let p3 = w30_pkg_work_4_init_rvc_pool_3(b) in
  let p4 = w30_pkg_work_4_init_rvc_pool_4(b) in
  let p5 = w30_pkg_work_4_init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Pure-GS zero-libc work review & compose atomic write-path (RVC_STR_BASE=429568, end=430392) ---
// Scratch:
//   757376 = reviewId (64-hex)
//   757440 = semanticHash (64-hex)
//   757504 = dir_path cstr
//   758528 = tmp_path cstr
//   759808 = final_path cstr
//   761088 = review_path cstr (compose check)
//   762368 = read buffer for review verification (8192 B)
//   770560 = reviewId parse found flag/offset, 770568 = req_len

effect(mmap)
/// Review/receipt verification helper: compute ids.
fn rvc_compute_ids(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_sha256_domain_to(b, 4209025504833794919, head_rev, req_len, 757376) in
  rvc_sha256_domain_to(z0, 4208734134269211495, head_rev, req_len, 757440);

effect(mmap)
/// Review/receipt verification helper: build paths.
fn rvc_build_paths(b:int, dir_off:int, dir_len:int, pfx_off:int, pfx_len:int, tmp_off:int, tmp_len:int) -> int =
  let a0 = prp_p_reset(b, 757504) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, dir_off, dir_len) in
  let a3 = prp_p_byte(a2, 0) in
  let t0 = prp_p_reset(a3, 758528) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, tmp_off, tmp_len) in
  let t3 = prp_p_bytes(t2, 757376, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  let f0 = prp_p_reset(t5, 759808) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, pfx_off, pfx_len) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
/// Review/receipt verification helper: build review path.
fn rvc_build_review_path(b:int) -> int =
  let f0 = prp_p_reset(b, 761088) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429584, 9) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
/// Review/receipt verification helper: is hex lower.
fn rvc_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

// Scratch for rvc iterate helpers:
//   770560 = check/copy src_off, 770568 = copy dst_off, 770576 = check ok flag
//   770584 = ws pos, 770592 = ws lim, 770600 = ws done
//   770608 = scan lim, 770616 = scan lit_off, 770624 = scan lit_len, 770632 = scan dst_off, 770640 = scan found, 770648 = scan pos

effect(mmap)
/// Execute one loop step for rvc check hex64.
fn step_rvc_check_hex64(b:int, i:int) -> int =
  let c = buf_byte(b, buf_u64(b, 770560) + i) in
  rvc_is_hex_lower(c) == 1 ? b : wr64(b, 770576, 0);

effect(mmap)
/// Review/receipt verification helper: check hex64.
fn rvc_check_hex64(b:int, off:int) -> int =
  let z0 = wr64(b, 770560, off) in
  let z1 = wr64(z0, 770576, 1) in
  let z2 = iterate(step_rvc_check_hex64, 64, z1) in
  buf_u64(z2, 770576);

effect(mmap)
/// Execute one loop step for rvc copy64.
fn step_rvc_copy64(b:int, i:int) -> int =
  let v = buf_byte(b, buf_u64(b, 770560) + i) in
  let _w = buf_set_byte(b, buf_u64(b, 770568) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
/// Review/receipt verification helper: copy64.
fn rvc_copy64(b:int, dst:int, src:int) -> int =
  let z0 = wr64(b, 770568, dst) in
  let z1 = wr64(z0, 770560, src) in
  iterate(step_rvc_copy64, 64, z1);

effect(mmap)
/// Execute one loop step for rvc skip ws.
fn step_rvc_skip_ws(b:int, i:int) -> int =
  buf_u64(b, 770600) != 0 ? b : (
    let pos = buf_u64(b, 770584) in
    let lim = buf_u64(b, 770592) in
    pos >= lim ? wr64(b, 770600, 1) : (
      let c = buf_byte(b, pos) in
      (c == 32 || c == 9 || c == 10 || c == 13) ? wr64(b, 770584, pos + 1) : wr64(b, 770600, 1)
    )
  );

effect(mmap)
/// Review/receipt verification helper: skip ws.
fn rvc_skip_ws(b:int, pos:int, lim:int) -> int =
  let z0 = wr64(b, 770584, pos) in
  let z1 = wr64(z0, 770592, lim) in
  let z2 = wr64(z1, 770600, 0) in
  let z3 = iterate(step_rvc_skip_ws, 64, z2) in
  buf_u64(z3, 770584);

effect(mmap)
/// Execute one loop step for rvc extract hex64.
fn step_rvc_extract_hex64(b:int, i:int) -> int =
  buf_u64(b, 770640) != 0 ? b : (
    let pos = buf_u64(b, 770648) in
    let lim = buf_u64(b, 770608) in
    let lo = buf_u64(b, 770616) in
    let ll = buf_u64(b, 770624) in
    let dst = buf_u64(b, 770632) in
    (pos + ll + 68 > lim) ? b : (
      gso_eq(b, pos, lo, ll) == 1 ? (
        let p1 = rvc_skip_ws(b, pos + ll, lim) in
        (p1 < lim && buf_byte(b, p1) == 58) ? (
          let p2 = rvc_skip_ws(b, p1 + 1, lim) in
          (p2 + 66 <= lim && buf_byte(b, p2) == 34 && buf_byte(b, p2 + 65) == 34 && rvc_check_hex64(b, p2 + 1) == 1) ? (
            let zc = rvc_copy64(b, dst, p2 + 1) in
            wr64(zc, 770640, 1)
          ) : wr64(b, 770648, pos + 1)
        ) : wr64(b, 770648, pos + 1)
      ) : wr64(b, 770648, pos + 1)
    )
  );

// Scan [start_pos, req_len) for key literal (lit_off, lit_len) followed by ws ':' ws '"' <64 lowercase hex> '"'
// Writes extracted 64 hex bytes to dst_off and returns 1 on success, else 0.
effect(mmap)
/// Review/receipt verification helper: extract hex64 key.
fn rvc_extract_hex64_key(b:int, req_len:int, lit_off:int, lit_len:int, dst_off:int, start_pos:int) -> int =
  let z0 = wr64(b, 770608, req_len) in
  let z1 = wr64(z0, 770616, lit_off) in
  let z2 = wr64(z1, 770624, lit_len) in
  let z3 = wr64(z2, 770632, dst_off) in
  let z4 = wr64(z3, 770640, 0) in
  let z5 = wr64(z4, 770648, start_pos) in
  let z6 = iterate(step_rvc_extract_hex64, 8192, z5) in
  buf_u64(z6, 770640);

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
/// Review/receipt verification helper: persist buf atomic.
fn rvc_persist_buf_atomic(b:int, jlen:int) -> int =
  (w30_pkg_work_4_has_dotdot(b, 757504) != 0 || w30_pkg_work_4_has_dotdot(b, 758528) != 0 || w30_pkg_work_4_has_dotdot(b, 759808) != 0) ? 0 : (
    let mk = fx_evj_mkdirat(b + 757504, 448) in
    (mk != 0 && mk != (0 - 17)) ? 0 : (
      let dfd = fx_open_dir(b + 757504) in
      dfd < 0 ? 0 : (
        let fd = fx_evj_open_rw(b + 758528, 131265, 384) in
        fd < 0 ? (
          let _cd = fx_close(dfd) in _cd != 999999999 ? 0 : 0
        ) : (
          let wok = prp_write_all(b, fd, 720896, jlen) in
          let fsy = wok == 1 ? fx_evj_fsync(fd) : (0 - 1) in
          let cl = fx_close(fd) in
          (wok != 1 || fsy != 0 || cl == 999999999) ? (
            let _ul = fx_evj_unlinkat(b + 758528) in
            let _cd = fx_close(dfd) in
            (_ul + _cd) != 999999999 ? 0 : 0
          ) : (
            let rn = fx_evj_rename(b + 758528, b + 759808) in
            let _cd = fx_close(dfd) in
            let dfd2 = rn >= 0 ? fx_open_dir(b + 757504) : (0 - 1) in
            let dfsy = dfd2 >= 0 ? fx_evj_fsync(dfd2) : (0 - 1) in
            let _cd2 = dfd2 >= 0 ? fx_close(dfd2) : 0 in
            rn < 0 ? (
              let _ul = fx_evj_unlinkat(b + 758528) in
              (_ul + _cd) != 999999999 ? 0 : 0
            ) : (
              ((dfsy >= 0 || dfsy == (0 - 22)) && (_cd + _cd2) != 999999999) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
/// Review/receipt verification helper: persist review.
fn rvc_persist_review(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_build_paths(b, 429568, 8, 429584, 9, 429600, 14) in
  let j0 = gso_wr_reset(z0) in
  let j1 = gso_wr_bytes(j0, 429664, 33) in
  let j2 = gso_wr_bytes(j1, 757376, 64) in
  let j3 = gso_wr_bytes(j2, 429704, 18) in
  let j4 = gso_wr_bytes(j3, 757440, 64) in
  let j5 = gso_wr_bytes(j4, 429728, 13) in
  let j6 = gso_wr_u64(j5, head_rev) in
  let j7 = gso_wr_bytes(j6, 429744, 22) in
  let j8 = gso_wr_u64(j7, head_rev) in
  let j9 = gso_wr_bytes(j8, 428096, 23) in
  let ja = gso_wr_bytes(j9, 515600, 64) in
  let jb = gso_wr_bytes(ja, 428120, 22) in
  let jc = gso_wr_bytes(jb, 515680, 64) in
  let jd = gso_wr_bytes(jc, 428144, 19) in
  let je = gso_wr_bytes(jd, 515760, 64) in
  let jf = gso_wr_byte(je, 34) in
  let jg = gso_wr_bytes(jf, 429208, 12) in
  let jh = req_len <= 16384 ? gso_wr_bytes(jg, 0, req_len) : jg in
  let ji = gso_wr_bytes(jh, 429224, 2) in
  rvc_persist_buf_atomic(ji, buf_u64(ji, 515288));

effect(mmap, write)
/// Review/receipt verification helper: emit reviewed.
fn rvc_emit_reviewed(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429768, 42) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z8q = gso_wr_byte(z8, 34) in
  let z9 = gso_wr_bytes(z8q, 429816, 34) in
  let za = gso_wr_bytes(z9, 757440, 64) in
  let zb = gso_wr_bytes(za, 429856, 14) in
  let zc = gso_wr_bytes(zb, 757376, 64) in
  let zd = gso_wr_bytes(zc, 429872, 3) in
  w30_pkg_work_4_put_s(zd, 720896, buf_u64(zd, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Run pkg-work subcommand handler: review live.
fn wrk_cmd_review_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    w30_pkg_work_4_put_e(b, 430336, 49) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      w30_pkg_work_4_put_e(b, 430280, 50) != 999999999 ? 1 : 1
    ) : (
      let h = rvc_compute_ids(b, req_len, head_rev) in
      rvc_persist_review(h, req_len, head_rev) != 1 ? (
        w30_pkg_work_4_put_e(h, 430072, 46) != 999999999 ? 1 : 1
      ) : (
        let o = rvc_emit_reviewed(h, head_rev) in
        o != 999999999 ? 0 : 1
      )
    )
  );

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
/// Review/receipt verification helper: persist receipt.
fn rvc_persist_receipt(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_build_paths(b, 429616, 9, 429632, 10, 429648, 15) in
  let j0 = gso_wr_reset(z0) in
  let j1 = gso_wr_bytes(j0, 429880, 33) in
  let j2 = gso_wr_bytes(j1, 757376, 64) in
  let j3 = gso_wr_bytes(j2, 429704, 18) in
  let j4 = gso_wr_bytes(j3, 757440, 64) in
  let j5 = gso_wr_bytes(j4, 429728, 13) in
  let j6 = gso_wr_u64(j5, head_rev) in
  let j7 = gso_wr_bytes(j6, 429744, 22) in
  let j8 = gso_wr_u64(j7, head_rev) in
  let j9 = gso_wr_bytes(j8, 428096, 23) in
  let ja = gso_wr_bytes(j9, 515600, 64) in
  let jb = gso_wr_bytes(ja, 428120, 22) in
  let jc = gso_wr_bytes(jb, 515680, 64) in
  let jd = gso_wr_bytes(jc, 428144, 19) in
  let je = gso_wr_bytes(jd, 515760, 64) in
  let jf = gso_wr_byte(je, 34) in
  let jg = gso_wr_bytes(jf, 429208, 12) in
  let jh = req_len <= 16384 ? gso_wr_bytes(jg, 0, req_len) : jg in
  let ji = gso_wr_bytes(jh, 429224, 2) in
  rvc_persist_buf_atomic(ji, buf_u64(ji, 515288));

effect(mmap, write)
/// Review/receipt verification helper: emit accepted.
fn rvc_emit_accepted(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429920, 32) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 429952, 17) in
  let z4 = gso_wr_bytes(z3, 757440, 64) in
  let z5 = gso_wr_bytes(z4, 429976, 27) in
  let z6 = gso_wr_bytes(z5, 757376, 64) in
  let z7 = gso_wr_bytes(z6, 430008, 25) in
  w30_pkg_work_4_put_s(z7, 720896, buf_u64(z7, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Run pkg-work subcommand handler: compose live.
fn wrk_cmd_compose_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    w30_pkg_work_4_put_e(b, 430336, 49) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      w30_pkg_work_4_put_e(b, 430280, 50) != 999999999 ? 1 : 1
    ) : (
      rvc_extract_hex64_key(b, req_len, 430040, 10, 757376, 0) != 1 ? (
        w30_pkg_work_4_put_e(b, 430120, 46) != 999999999 ? 1 : 1
      ) : (
        let z0 = rvc_build_review_path(b) in
        w30_pkg_work_4_has_dotdot(z0, 761088) != 0 ? (
          w30_pkg_work_4_put_e(z0, 430168, 52) != 999999999 ? 1 : 1
        ) : (
          let rsz = w30_pkg_work_4_read_file_nofollow(z0, 761088, 762368, 8192) in
          (rsz <= 0 || w30_pkg_work_4_validate_json_object(z0, 762368, rsz) == 0) ? (
            w30_pkg_work_4_put_e(z0, 430168, 52) != 999999999 ? 1 : 1
          ) : (
            rvc_extract_hex64_key(z0, 762368 + rsz, 430056, 14, 757440, 762368) != 1 ? (
              w30_pkg_work_4_put_e(z0, 430168, 52) != 999999999 ? 1 : 1
            ) : (
              rvc_persist_receipt(z0, req_len, head_rev) != 1 ? (
                w30_pkg_work_4_put_e(z0, 430224, 55) != 999999999 ? 1 : 1
              ) : (
                let o = rvc_emit_accepted(z0, head_rev) in
                o != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
/// Run pkg-work subcommand handler: anchor.
fn wrk_cmd_anchor(b:int, argc:int) -> int =
  argc != 3 ? (w30_pkg_work_4_put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (
    let sr = wrk_resolve_store(b) in
    sr != 1 ? wrk_emit_store_err(b, sr) : (
      let head_rev = gso_load_live_anchor(b) in
      head_rev == (0 - 1) ? (w30_pkg_work_4_put_e(b, 428608, 44) != 999999999 ? 1 : 1) : (
        head_rev < 0 ? (w30_pkg_work_4_put_e(b, 428568, 37) != 999999999 ? 1 : 1) : (
          let o = gso_emit_anchored(b, head_rev) in
          o != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Run pkg-work subcommand handler: with req.
fn wrk_cmd_with_req(b:int, argc:int, act:int) -> int =
  argc != 4 ? (w30_pkg_work_4_put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (
    let l3 = w30_pkg_work_4_load_argv(b, 3, 151552, 1024) in
    l3 < 0 ? 1 : (
      let sz = w30_pkg_work_4_read_file_nofollow(b, 151552, 0, 65536) in
      sz < 0 ? (
        let e = w30_pkg_work_4_put_e(b, 163968, 41) + w30_pkg_work_4_put_ecstr(b, 151552) + w30_pkg_work_4_put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        w30_pkg_work_4_validate_json_object(b, 0, sz) == 0 ? (
          w30_pkg_work_4_put_e(b, 172216, 61) != 999999999 ? 1 : 1
        ) : (
          let pr = wrk_parse_req(b, 0, sz, act) in
          pr == 3 ? (w30_pkg_work_4_put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (
            pr != 1 ? (w30_pkg_work_4_put_e(b, 172216, 61) != 999999999 ? 1 : 1) : (
              let sr = wrk_resolve_store(b) in
              sr != 1 ? wrk_emit_store_err(b, sr) : (
                act == 1 ? (
                  buf_u64(b, 514280) == 0 ? (w30_pkg_work_4_put_e(b, 426472, 55) != 999999999 ? 1 : 1) : (
                    let o = w30_pkg_work_4_put_s(b, 427000, 18) + w30_pkg_work_4_put_s(b, 438272, 64) + w30_pkg_work_4_put_s(b, 427024, 32) in
                    o != 999999999 ? 3 : 1
                  )
                ) : (
                  buf_u64(b, 514304) == 0 ? (w30_pkg_work_4_put_e(b, 426528, 67) != 999999999 ? 1 : 1) : (
                    act == 2 ? wrk_cmd_inspect_live(b, sz) : (
                      act == 3 ? (
                        buf_u64(b, 514312) == buf_u64(b, 514320) ? (w30_pkg_work_4_put_e(b, 426672, 53) != 999999999 ? 1 : 1) : wrk_cmd_propose_live(b, sz)
                      ) : (
                        buf_u64(b, 514296) == 0 ? (w30_pkg_work_4_put_e(b, 426728, 48) != 999999999 ? 1 : 1) : (
                          act == 4 ? wrk_cmd_review_live(b, sz) : (
                            buf_u64(b, 514288) == 0 ? (w30_pkg_work_4_put_e(b, 426784, 75) != 999999999 ? 1 : 1) : wrk_cmd_compose_live(b, sz)
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Dispatch package work subcommands (inspect, propose, review, compose, anchor).
fn cmd_work(b:int, argc:int) -> int =
  argc < 3 ? (w30_pkg_work_4_put_s(b, 164168, 322) != 999999999 ? 0 : 0) : (
    let l2 = w30_pkg_work_4_load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      w30_pkg_work_4_st_eq(b, 150528, 172032) == 1 ? wrk_cmd_anchor(b, argc) : (
        w30_pkg_work_4_st_eq(b, 150528, 172040) == 1 ? wrk_cmd_with_req(b, argc, 1) : (
          w30_pkg_work_4_st_eq(b, 150528, 172048) == 1 ? wrk_cmd_with_req(b, argc, 2) : (
            w30_pkg_work_4_st_eq(b, 150528, 172056) == 1 ? wrk_cmd_with_req(b, argc, 3) : (
              w30_pkg_work_4_st_eq(b, 150528, 172064) == 1 ? wrk_cmd_with_req(b, argc, 4) : (
                w30_pkg_work_4_st_eq(b, 150528, 172072) == 1 ? wrk_cmd_with_req(b, argc, 5) : (
                  w30_pkg_work_4_put_e(b, 172152, 59) != 999999999 ? 1 : 1
                )
              )
            )
          )
        )
      )
    )
  );

// --- Pure-GS zero-libc Evolution Store Journal Engine (EVJ_BASE_STR=327680) ---
/// Open or create a journal file for read-write access.
effect(openat) fn fx_evj_open_rw(p:int, fl:int, m:int) -> int = sys_openat(0 - 100, p, fl, m);
/// Create a directory relative to a base directory descriptor.
effect(mkdirat) fn fx_evj_mkdirat(p:int, m:int) -> int = sys_mkdirat(0 - 100, p, m);
/// Flush file descriptor data and metadata to durable storage.
effect(fsync) fn fx_evj_fsync(fd:int) -> int = sys_fsync(fd);
/// Atomically rename a journal file to its destination path.
effect(rename) fn fx_evj_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
/// Remove a journal file or temporary entry relative to a descriptor.
effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

effect(mmap)
/// Evolution journal writer helper: wr reset.
fn w30_pkg_work_4_evj_wr_reset(b:int, dst:int) -> int =
  let z0 = wr64(b, 342016, dst) in
  let z1 = wr64(z0, 342024, 0) in
  buf_u64(z1, 342024);

effect(mmap)
/// Evolution journal writer helper: wr byte.
fn w30_pkg_work_4_evj_wr_byte(b:int, c:int) -> int =
  let pos = buf_u64(b, 342024) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? wr64(b, 342024, pos + 1) : b in
  buf_u64(z1, 342024);

effect(mmap)
/// Execute one loop step for evj wr bytes.
fn w30_pkg_work_4_step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = buf_u64(b, 342024) in
  let c = buf_byte(b, buf_u64(b, 342032) + i) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c) in
  z0 != 999999999 ? wr64(b, 342024, pos + 1) : b;

effect(mmap)
/// Evolution journal writer helper: wr bytes.
fn w30_pkg_work_4_evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? buf_u64(b, 342024) : (
    let z0 = wr64(b, 342032, src) in
    let z1 = iterate(w30_pkg_work_4_step_evj_wr_bytes, n, z0) in
    buf_u64(z1, 342024)
  );

effect(mmap)
/// Execute one loop step for evj wr cstr.
fn w30_pkg_work_4_step_evj_wr_cstr(b:int, i:int) -> int =
  buf_u64(b, 342040) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 342032) + i) in
    c == 0 ? wr64(b, 342040, 1) : (
      let pos = buf_u64(b, 342024) in
      let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c) in
      z0 != 999999999 ? wr64(b, 342024, pos + 1) : b
    )
  );

effect(mmap)
/// Evolution journal writer helper: wr cstr.
fn w30_pkg_work_4_evj_wr_cstr(b:int, src:int) -> int =
  let z0 = wr64(b, 342032, src) in
  let z1 = wr64(z0, 342040, 0) in
  let z2 = iterate(w30_pkg_work_4_step_evj_wr_cstr, 1024, z1) in
  buf_u64(z2, 342024);

effect(mmap)
/// Execute one loop step for evj wr pad16.
fn w30_pkg_work_4_step_evj_wr_pad16(b:int, i:int) -> int =
  let v = buf_u64(b, 342136) in
  let d = v % 10 in
  let pos = buf_u64(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? wr64(b, 342136, v / 10) : b;

effect(mmap)
/// Evolution journal writer helper: wr pad16.
fn w30_pkg_work_4_evj_wr_pad16(b:int, v:int) -> int =
  let z0 = wr64(b, 342136, v) in
  let z1 = iterate(w30_pkg_work_4_step_evj_wr_pad16, 16, z0) in
  let z2 = wr64(z1, 342024, buf_u64(z1, 342024) + 16) in
  buf_u64(z2, 342024);

effect(mmap)
/// Evolution journal writer helper: build commits dir.
fn w30_pkg_work_4_evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = w30_pkg_work_4_evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? w30_pkg_work_4_evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? w30_pkg_work_4_evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? w30_pkg_work_4_evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
/// Evolution journal writer helper: build commit path.
fn w30_pkg_work_4_evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = w30_pkg_work_4_evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? w30_pkg_work_4_evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? w30_pkg_work_4_evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? w30_pkg_work_4_evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? w30_pkg_work_4_evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? w30_pkg_work_4_evj_wr_byte(b, 0) : 0 in
  _5;

effect(openat, close)
/// Evolution journal writer helper: is dir nofollow.
fn w30_pkg_work_4_evj_is_dir_nofollow(b:int, path_off:int) -> int =
  let fd = fx_open_dir(b + path_off) in
  fd < 0 ? 0 : (let _c = fx_close(fd) in _c != 999999999 ? 1 : 1);



effect(mmap)
/// Initialize static evj pool string chunk 0.
fn w30_pkg_work_4_init_evj_pool_0(b:int) -> int =
  let w0 = buf_set_u64(b, 327680, 8319390330368516911) in
  let w1 = buf_set_u64(b, 327688, 0) in
  let w2 = buf_set_u64(b, 327696, 8030036210248868655) in
  let w3 = buf_set_u64(b, 327704, 1937010281) in
  let w4 = buf_set_u64(b, 327712, 8319390330368516911) in
  let w5 = buf_set_u64(b, 327720, 8101259258016247343) in
  let w6 = buf_set_u64(b, 327728, 3347416341751489375) in
  let w7 = buf_set_u64(b, 327736, 1852797802) in
  let w8 = buf_set_u64(b, 327744, 8319390330368516911) in
  let w9 = buf_set_u64(b, 327752, 47) in
  let w10 = buf_set_u64(b, 327760, 474316237358) in
  let w11 = buf_set_u64(b, 327768, 3415246321998459751) in
  let w12 = buf_set_u64(b, 327776, 7650882901222121838) in
  let w13 = buf_set_u64(b, 327784, 8515581636148098415) in
  let w14 = buf_set_u64(b, 327792, 49) in
  let w15 = buf_set_u64(b, 327800, 2466321560683244322) in
  let w16 = buf_set_u64(b, 327808, 8028075858443859557) in
  let w17 = buf_set_u64(b, 327816, 8814) in
  let w18 = buf_set_u64(b, 327824, 7598819853036233339) in
  let w19 = buf_set_u64(b, 327832, 7161956107058051444) in
  let w20 = buf_set_u64(b, 327840, 3977353778967165233) in
  let w21 = buf_set_u64(b, 327848, 7306357439415412272) in
  let w22 = buf_set_u64(b, 327856, 7364340201494438710) in
  let w23 = buf_set_u64(b, 327864, 3617579292817516084) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 1.
fn w30_pkg_work_4_init_evj_pool_1(b:int) -> int =
  let w0 = buf_set_u64(b, 327872, 3761130432169587043) in
  let w1 = buf_set_u64(b, 327880, 7365746459787223858) in
  let w2 = buf_set_u64(b, 327888, 3905526012853773878) in
  let w3 = buf_set_u64(b, 327896, 2462380725318793526) in
  let w4 = buf_set_u64(b, 327904, 7287451066427140459) in
  let w5 = buf_set_u64(b, 327912, 7957695015494119286) in
  let w6 = buf_set_u64(b, 327920, 8028925695094828066) in
  let w7 = buf_set_u64(b, 327928, 7166109344728245345) in
  let w8 = buf_set_u64(b, 327936, 7431566254452598120) in
  let w9 = buf_set_u64(b, 327944, 7291157803776028019) in
  let w10 = buf_set_u64(b, 327952, 7957695015494119286) in
  let w11 = buf_set_u64(b, 327960, 3271139882960249389) in
  let w12 = buf_set_u64(b, 327968, 8246128492188676470) in
  let w13 = buf_set_u64(b, 327976, 4189037551625533029) in
  let w14 = buf_set_u64(b, 327984, 7309942719368689006) in
  let w15 = buf_set_u64(b, 327992, 7526466365816991587) in
  let w16 = buf_set_u64(b, 328000, 3904673900015008290) in
  let w17 = buf_set_u64(b, 328008, 3558178396086612788) in
  let w18 = buf_set_u64(b, 328016, 3761688996223465059) in
  let w19 = buf_set_u64(b, 328024, 3762869854494863970) in
  let w20 = buf_set_u64(b, 328032, 3617570505230923110) in
  let w21 = buf_set_u64(b, 328040, 7003210006186438758) in
  let w22 = buf_set_u64(b, 328048, 3546975261644173409) in
  let w23 = buf_set_u64(b, 328056, 7004050939358556982) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 2.
fn w30_pkg_work_4_init_evj_pool_2(b:int) -> int =
  let w0 = buf_set_u64(b, 328064, 7309942718126581048) in
  let w1 = buf_set_u64(b, 328072, 4189032028197579126) in
  let w2 = buf_set_u64(b, 328080, 7882821499124591664) in
  let w3 = buf_set_u64(b, 328088, 7146495070499906145) in
  let w4 = buf_set_u64(b, 328096, 7598805597150340207) in
  let w5 = buf_set_u64(b, 328104, 7958552612900267382) in
  let w6 = buf_set_u64(b, 328112, 35221967920262241) in
  let w7 = buf_set_u64(b, 328120, 7018360988809241211) in
  let w8 = buf_set_u64(b, 328128, 8246765065116939116) in
  let w9 = buf_set_u64(b, 328136, 5716832790299964015) in
  let w10 = buf_set_u64(b, 328144, 5359088184033826124) in
  let w11 = buf_set_u64(b, 328152, 5287028330926855503) in
  let w12 = buf_set_u64(b, 328160, 3180179368479643214) in
  let w13 = buf_set_u64(b, 328168, 2466321577963253794) in
  let w14 = buf_set_u64(b, 328176, 0) in
  let w15 = buf_set_u64(b, 328184, 7018360988809241211) in
  let w16 = buf_set_u64(b, 328192, 8246765065116939116) in
  let w17 = buf_set_u64(b, 328200, 5716832790299964015) in
  let w18 = buf_set_u64(b, 328208, 5935548936337249612) in
  let w19 = buf_set_u64(b, 328216, 5714609724223079237) in
  let w20 = buf_set_u64(b, 328224, 2469184624015073108) in
  let w21 = buf_set_u64(b, 328232, 9634068596073004) in
  let w22 = buf_set_u64(b, 328240, 7018360988809241211) in
  let w23 = buf_set_u64(b, 328248, 8246765065116939116) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 3.
fn w30_pkg_work_4_init_evj_pool_3(b:int) -> int =
  let w0 = buf_set_u64(b, 328256, 6218988546798285423) in
  let w1 = buf_set_u64(b, 328264, 5856177459586223169) in
  let w2 = buf_set_u64(b, 328272, 5715994125360383317) in
  let w3 = buf_set_u64(b, 328280, 175972942) in
  let w4 = buf_set_u64(b, 328288, 7018360988809241211) in
  let w5 = buf_set_u64(b, 328296, 8246765065116939116) in
  let w6 = buf_set_u64(b, 328304, 6218988546798285423) in
  let w7 = buf_set_u64(b, 328312, 4995988831246830657) in
  let w8 = buf_set_u64(b, 328320, 2472000464621623634) in
  let w9 = buf_set_u64(b, 328328, 2685) in
  let w10 = buf_set_u64(b, 328336, 7018360988809241211) in
  let w11 = buf_set_u64(b, 328344, 8246765065116939116) in
  let w12 = buf_set_u64(b, 328352, 5716832790299964015) in
  let w13 = buf_set_u64(b, 328360, 5359088184033826124) in
  let w14 = buf_set_u64(b, 328368, 6295834647457846607) in
  let w15 = buf_set_u64(b, 328376, 5278577613253921106) in
  let w16 = buf_set_u64(b, 328384, 11532562089292) in
  let w17 = buf_set_u64(b, 328392, 7310583690417932923) in
  let w18 = buf_set_u64(b, 328400, 100193972417389) in
  let w19 = buf_set_u64(b, 328408, 7598532953533194875) in
  let w20 = buf_set_u64(b, 328416, 975335023) in
  let w21 = buf_set_u64(b, 328424, 2482439370538361388) in
  let w22 = buf_set_u64(b, 328432, 58) in
  let w23 = buf_set_u64(b, 328440, 3918467535517131308) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 4.
fn w30_pkg_work_4_init_evj_pool_4(b:int) -> int =
  let w0 = wr64(b, 328448, 574235188) in
  let w1 = wr64(b, 328456, 32034) in
  let w2 = wr64(b, 328464, 44) in
  let w3 = wr64(b, 328472, 8031081556880272477) in
  let w4 = wr64(b, 328480, 35434057720180) in
  let w5 = wr64(b, 328488, 7378707231851678252) in
  let w6 = wr64(b, 328496, 3184080370609186163) in
  let w7 = wr64(b, 328504, 7020378935013679114) in
  let w8 = wr64(b, 328512, 2322206385492291177) in
  let w9 = wr64(b, 328520, 7309942666547571760) in
  let w10 = wr64(b, 328528, 4189032028197579126) in

  let w11 = wr64(b, 328536, 32) in
  let w12 = wr64(b, 328544, 687370) in
  let w13 = wr64(b, 328552, 7521982393043913339) in
  let w14 = wr64(b, 328560, 7431537769171742053) in
  let w15 = wr64(b, 328568, 8227906526269091187) in
  let w16 = wr64(b, 328576, 3271974472196125541) in
  let w17 = wr64(b, 328584, 3564086128738919788) in
  let w18 = wr64(b, 328592, 8531262590495108130) in
  let w19 = wr64(b, 328600, 2482168890276539489) in
  let w20 = wr64(b, 328608, 3834926340430241850) in
  let w21 = wr64(b, 328616, 3474865974181771364) in
  let w22 = wr64(b, 328624, 4051323458034937909) in
  let w23 = wr64(b, 328632, 7365416614821705828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 5.
fn w30_pkg_work_4_init_evj_pool_5(b:int) -> int =
  let w0 = buf_set_u64(b, 328640, 7076898162278031922) in
  let w1 = buf_set_u64(b, 328648, 4122027539569074483) in
  let w2 = buf_set_u64(b, 328656, 7004846963516716342) in
  let w3 = buf_set_u64(b, 328664, 4051099157726770788) in
  let w4 = buf_set_u64(b, 328672, 2314861393137252665) in
  let w5 = buf_set_u64(b, 328680, 8317129738655724322) in
  let w6 = buf_set_u64(b, 328688, 2112034) in
  let w7 = buf_set_u64(b, 328696, 8316288284646967852) in
  let w8 = buf_set_u64(b, 328704, 8314000554266093940) in
  let w9 = buf_set_u64(b, 328712, 138414289765) in
  let w10 = buf_set_u64(b, 328720, 8247607290817940012) in
  let w11 = buf_set_u64(b, 328728, 7310293562496542066) in
  let w12 = buf_set_u64(b, 328736, 540680819) in
  let w13 = buf_set_u64(b, 328744, 8390052320731204140) in
  let w14 = buf_set_u64(b, 328752, 733013754326969441) in
  let w15 = buf_set_u64(b, 328760, 7310299210289651744) in
  let w16 = buf_set_u64(b, 328768, 2308706344191533684) in
  let w17 = buf_set_u64(b, 328776, 7955997339208000032) in
  let w18 = buf_set_u64(b, 328784, 3184080370608336489) in
  let w19 = buf_set_u64(b, 328792, 7882834717674840074) in
  let w20 = buf_set_u64(b, 328800, 733063485318636147) in
  let w21 = buf_set_u64(b, 328808, 7309464668146376736) in
  let w22 = buf_set_u64(b, 328816, 7310294712166922786) in
  let w23 = buf_set_u64(b, 328824, 7165064418548872818) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 6.
fn w30_pkg_work_4_init_evj_pool_6(b:int) -> int =
  let w0 = buf_set_u64(b, 328832, 7956003940567379041) in
  let w1 = buf_set_u64(b, 328840, 8295744237529621861) in
  let w2 = buf_set_u64(b, 328848, 7431066294489605993) in
  let w3 = buf_set_u64(b, 328856, 7070761801812897650) in
  let w4 = buf_set_u64(b, 328864, 7956018255764922489) in
  let w5 = buf_set_u64(b, 328872, 7307217257604609123) in
  let w6 = buf_set_u64(b, 328880, 3347130494295941220) in
  let w7 = buf_set_u64(b, 328888, 7954893446713591328) in
  let w8 = buf_set_u64(b, 328896, 8029390865705236835) in
  let w9 = buf_set_u64(b, 328904, 7598247080510038132) in
  let w10 = buf_set_u64(b, 328912, 8029762486526572916) in
  let w11 = buf_set_u64(b, 328920, 7214873394832941158) in
  let w12 = buf_set_u64(b, 328928, 8007449015860160101) in
  let w13 = buf_set_u64(b, 328936, 7954874720940531826) in
  let w14 = buf_set_u64(b, 328944, 2338601207764903267) in
  let w15 = buf_set_u64(b, 328952, 8315165981059260513) in
  let w16 = buf_set_u64(b, 328960, 8030051623728604532) in
  let w17 = buf_set_u64(b, 328968, 8583987786512951412) in
  let w18 = buf_set_u64(b, 328976, 732998422254809711) in
  let w19 = buf_set_u64(b, 328984, 8316308364994945056) in
  let w20 = buf_set_u64(b, 328992, 35434057854825) in
  let w21 = buf_set_u64(b, 329000, 7521982393043913339) in
  let w22 = buf_set_u64(b, 329008, 7431537769171742053) in
  let w23 = buf_set_u64(b, 329016, 7147042615700172147) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 7.
fn w30_pkg_work_4_init_evj_pool_7(b:int) -> int =
  let w0 = buf_set_u64(b, 329024, 8751735899025141103) in
  let w1 = buf_set_u64(b, 329032, 3270005229758144813) in
  let w2 = buf_set_u64(b, 329040, 2459000624606490998) in
  let w3 = buf_set_u64(b, 329048, 8031151192465831525) in
  let w4 = buf_set_u64(b, 329056, 7291386217398674034) in
  let w5 = buf_set_u64(b, 329064, 3760894032153425208) in
  let w6 = buf_set_u64(b, 329072, 3546692876114407481) in
  let w7 = buf_set_u64(b, 329080, 3991092197476022329) in
  let w8 = buf_set_u64(b, 329088, 3558461847553336887) in
  let w9 = buf_set_u64(b, 329096, 7076617796191478326) in
  let w10 = buf_set_u64(b, 329104, 3977582695620688180) in
  let w11 = buf_set_u64(b, 329112, 7293691953783529782) in
  let w12 = buf_set_u64(b, 329120, 732998455638177848) in
  let w13 = buf_set_u64(b, 329128, 8316308364994945056) in
  let w14 = buf_set_u64(b, 329136, 35434057854825) in
  let w15 = buf_set_u64(b, 329144, 8390052320731204140) in
  let w16 = buf_set_u64(b, 329152, 733013754326969441) in
  let w17 = buf_set_u64(b, 329160, 7885649520038649888) in
  let w18 = buf_set_u64(b, 329168, 3467835632446436449) in
  let w19 = buf_set_u64(b, 329176, 4717909983354685996) in
  let w20 = buf_set_u64(b, 329184, 9041856110933402994) in
  let w21 = buf_set_u64(b, 329192, 4717909983354685996) in
  let w22 = buf_set_u64(b, 329200, 2322206415573840995) in
  let w23 = buf_set_u64(b, 329208, 8007998409399893371) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 8.
fn w30_pkg_work_4_init_evj_pool_8(b:int) -> int =
  let w0 = buf_set_u64(b, 329216, 2322206441176524390) in
  let w1 = buf_set_u64(b, 329224, 7309942666547571760) in
  let w2 = buf_set_u64(b, 329232, 2479071518993768813) in
  let w3 = buf_set_u64(b, 329240, 2459000624607404090) in
  let w4 = buf_set_u64(b, 329248, 2322206437014860905) in
  let w5 = buf_set_u64(b, 329256, 8296228785551596891) in
  let w6 = buf_set_u64(b, 329264, 2459029315949457251) in
  let w7 = buf_set_u64(b, 329272, 2334102066134410564) in
  let w8 = buf_set_u64(b, 329280, 7307218078032425574) in
  let w9 = buf_set_u64(b, 329288, 6998712986469624864) in
  let w10 = buf_set_u64(b, 329296, 8245933057956144238) in
  let w11 = buf_set_u64(b, 329304, 7235444453054637428) in
  let w12 = buf_set_u64(b, 329312, 7021788157861654117) in
  let w13 = buf_set_u64(b, 329320, 7742373129396054128) in
  let w14 = buf_set_u64(b, 329328, 8462108012104083744) in
  let w15 = buf_set_u64(b, 329336, 7142842471366813040) in
  let w16 = buf_set_u64(b, 329344, 7809632533312663137) in
  let w17 = buf_set_u64(b, 329352, 6998704207775233056) in
  let w18 = buf_set_u64(b, 329360, 7598805598274417772) in
  let w19 = buf_set_u64(b, 329368, 7451053245830227318) in
  let w20 = buf_set_u64(b, 329376, 2338334056325084005) in
  let w21 = buf_set_u64(b, 329384, 7310298160996643425) in
  let w22 = buf_set_u64(b, 329392, 8097866993876824673) in
  let w23 = buf_set_u64(b, 329400, 8079585753440463987) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 9.
fn w30_pkg_work_4_init_evj_pool_9(b:int) -> int =
  let w0 = buf_set_u64(b, 329408, 2334675641786396530) in
  let w1 = buf_set_u64(b, 329416, 2338340601787213156) in
  let w2 = buf_set_u64(b, 329424, 7017293680773984879) in
  let w3 = buf_set_u64(b, 329432, 8318822986831306860) in
  let w4 = buf_set_u64(b, 329440, 755771454392396136) in
  let w5 = buf_set_u64(b, 329448, 0) in
  let w6 = buf_set_u64(b, 329456, 7521982393043913339) in
  let w7 = buf_set_u64(b, 329464, 7431537769171742053) in
  let w8 = buf_set_u64(b, 329472, 7723503368003595635) in
  let w9 = buf_set_u64(b, 329480, 7306919307206160238) in
  let w10 = buf_set_u64(b, 329488, 8751735890100187437) in
  let w11 = buf_set_u64(b, 329496, 2314861393136940589) in
  let w12 = buf_set_u64(b, 329504, 8386113089492641058) in
  let w13 = buf_set_u64(b, 329512, 3473720209395839599) in
  let w14 = buf_set_u64(b, 329520, 3558180398380169317) in
  let w15 = buf_set_u64(b, 329528, 4062916673520286004) in
  let w16 = buf_set_u64(b, 329536, 7148678499836377393) in
  let w17 = buf_set_u64(b, 329544, 7075773361886213943) in
  let w18 = buf_set_u64(b, 329552, 3833236601482393137) in
  let w19 = buf_set_u64(b, 329560, 3690246024870835298) in
  let w20 = buf_set_u64(b, 329568, 4063988723918911031) in
  let w21 = buf_set_u64(b, 329576, 3180163906278013029) in
  let w22 = buf_set_u64(b, 329584, 7599372962107498506) in
  let w23 = buf_set_u64(b, 329592, 9071118810835315) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 10.
fn w30_pkg_work_4_init_evj_pool_10(b:int) -> int =
  let w0 = buf_set_u64(b, 329600, 8390052320731204140) in
  let w1 = buf_set_u64(b, 329608, 733013754326969441) in
  let w2 = buf_set_u64(b, 329616, 7955973201436221472) in
  let w3 = buf_set_u64(b, 329624, 733098807129678436) in
  let w4 = buf_set_u64(b, 329632, 7310299210289651744) in
  let w5 = buf_set_u64(b, 329640, 2308706344191533684) in
  let w6 = buf_set_u64(b, 329648, 7955997339208000032) in
  let w7 = buf_set_u64(b, 329656, 3184080370608336489) in
  let w8 = buf_set_u64(b, 329664, 7882834717674840074) in
  let w9 = buf_set_u64(b, 329672, 733063485318636147) in
  let w10 = buf_set_u64(b, 329680, 7309464668146376736) in
  let w11 = buf_set_u64(b, 329688, 7598246864632166946) in
  let w12 = buf_set_u64(b, 329696, 7599372962078418294) in
  let w13 = buf_set_u64(b, 329704, 8245933070941714277) in
  let w14 = buf_set_u64(b, 329712, 8315168235715458420) in
  let w15 = buf_set_u64(b, 329720, 8247252502080004140) in
  let w16 = buf_set_u64(b, 329728, 8245918788854772853) in
  let w17 = buf_set_u64(b, 329736, 8246782798831973221) in
  let w18 = buf_set_u64(b, 329744, 7526747998566772325) in
  let w19 = buf_set_u64(b, 329752, 7809632533412408677) in
  let w20 = buf_set_u64(b, 329760, 8390321989971440160) in
  let w21 = buf_set_u64(b, 329768, 8031170932064136307) in
  let w22 = buf_set_u64(b, 329776, 7309940795038198130) in
  let w23 = buf_set_u64(b, 329784, 2318354852128318819) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 11.
fn w30_pkg_work_4_init_evj_pool_11(b:int) -> int =
  let w0 = buf_set_u64(b, 329792, 8030029676445724257) in
  let w1 = buf_set_u64(b, 329800, 7018135580217537650) in
  let w2 = buf_set_u64(b, 329808, 8389754676365653363) in
  let w3 = buf_set_u64(b, 329816, 7214878162162294899) in
  let w4 = buf_set_u64(b, 329824, 2338603432378921833) in
  let w5 = buf_set_u64(b, 329832, 7305804402280461925) in
  let w6 = buf_set_u64(b, 329840, 3347130481645941536) in
  let w7 = buf_set_u64(b, 329848, 7956004993090276640) in
  let w8 = buf_set_u64(b, 329856, 8241987967223341159) in
  let w9 = buf_set_u64(b, 329864, 7310589519812650085) in
  let w10 = buf_set_u64(b, 329872, 7935465019258664056) in
  let w11 = buf_set_u64(b, 329880, 7089075327424558191) in
  let w12 = buf_set_u64(b, 329888, 7306080083414051180) in
  let w13 = buf_set_u64(b, 329896, 8079576897038152814) in
  let w14 = buf_set_u64(b, 329904, 2336349386297276776) in
  let w15 = buf_set_u64(b, 329912, 7233184987983540087) in
  let w16 = buf_set_u64(b, 329920, 7809648991118831219) in
  let w17 = buf_set_u64(b, 329928, 7809645717553440108) in
  let w18 = buf_set_u64(b, 329936, 7809558848919904371) in
  let w19 = buf_set_u64(b, 329944, 8532478930843755892) in
  let w20 = buf_set_u64(b, 329952, 2338616625288999781) in
  let w21 = buf_set_u64(b, 329960, 7142830391067374192) in
  let w22 = buf_set_u64(b, 329968, 7163367052004322927) in
  let w23 = buf_set_u64(b, 329976, 5629550607522031988) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 12.
fn w30_pkg_work_4_init_evj_pool_12(b:int) -> int =
  let w0 = buf_set_u64(b, 329984, 8603398620390236271) in
  let w1 = buf_set_u64(b, 329992, 7598539525067465760) in
  let w2 = buf_set_u64(b, 330000, 2338053341641140596) in
  let w3 = buf_set_u64(b, 330008, 7598543892949132656) in
  let w4 = buf_set_u64(b, 330016, 2334397743343300207) in
  let w5 = buf_set_u64(b, 330024, 3342908318323664995) in
  let w6 = buf_set_u64(b, 330032, 175966754) in
  let w7 = buf_set_u64(b, 330040, 7022364309382498939) in
  let w8 = buf_set_u64(b, 330048, 7935940927438419316) in
  let w9 = buf_set_u64(b, 330056, 7020389940116663663) in
  let w10 = buf_set_u64(b, 330064, 7742373267056585076) in
  let w11 = buf_set_u64(b, 330072, 7309942666547571746) in
  let w12 = buf_set_u64(b, 330080, 4189032028197579126) in
  let w13 = buf_set_u64(b, 330088, 32) in
  let w14 = buf_set_u64(b, 330096, 4189021028785791611) in
  let w15 = buf_set_u64(b, 330104, 7598827579867817250) in
  let w16 = buf_set_u64(b, 330112, 2481605587241168495) in
  let w17 = buf_set_u64(b, 330120, 8762) in
  let w18 = buf_set_u64(b, 330128, 8028925695094828066) in
  let w19 = buf_set_u64(b, 330136, 975332449) in
  let w20 = buf_set_u64(b, 330144, 8028077988848345644) in
  let w21 = buf_set_u64(b, 330152, 147004224373) in
  let w22 = buf_set_u64(b, 330160, 8245918730096356386) in
  let w23 = buf_set_u64(b, 330168, 2466321577946466404) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 13.
fn w30_pkg_work_4_init_evj_pool_13(b:int) -> int =
  let w0 = buf_set_u64(b, 330176, 0) in
  let w1 = buf_set_u64(b, 330184, 8316308364994948130) in
  let w2 = buf_set_u64(b, 330192, 249685765993) in
  let w3 = buf_set_u64(b, 330200, 7020378893159965228) in
  let w4 = buf_set_u64(b, 330208, 8026308934579141154) in
  let w5 = buf_set_u64(b, 330216, 8532478930839364964) in
  let w6 = buf_set_u64(b, 330224, 7020674717823151461) in
  let w7 = buf_set_u64(b, 330232, 2952335579295084) in
  let w8 = buf_set_u64(b, 330240, 8247280737127965307) in
  let w9 = buf_set_u64(b, 330248, 7307199741554353525) in
  let w10 = buf_set_u64(b, 330256, 3275074750730363245) in
  let w11 = buf_set_u64(b, 330264, 8031718239700807523) in
  let w12 = buf_set_u64(b, 330272, 7146489608496510316) in
  let w13 = buf_set_u64(b, 330280, 3564086133118561647) in
  let w14 = buf_set_u64(b, 330288, 2466321612234959906) in
  let w15 = buf_set_u64(b, 330296, 0) in
  let w16 = buf_set_u64(b, 330304, 8316308364994948130) in
  let w17 = buf_set_u64(b, 330312, 249685765993) in
  let w18 = buf_set_u64(b, 330320, 8319683848551211564) in
  let w19 = buf_set_u64(b, 330328, 8245918730096359970) in
  let w20 = buf_set_u64(b, 330336, 7309942718126646628) in
  let w21 = buf_set_u64(b, 330344, 7526466365816991587) in
  let w22 = buf_set_u64(b, 330352, 2243106) in
  let w23 = buf_set_u64(b, 330360, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 14.
fn w30_pkg_work_4_init_evj_pool_14(b:int) -> int =
  let w0 = buf_set_u64(b, 330368, 7020378893159965307) in
  let w1 = buf_set_u64(b, 330376, 8026308934579141154) in
  let w2 = buf_set_u64(b, 330384, 7815838198360139108) in
  let w3 = buf_set_u64(b, 330392, 8387235420347786341) in
  let w4 = buf_set_u64(b, 330400, 8515583895217139301) in
  let w5 = buf_set_u64(b, 330408, 7813868915975266865) in
  let w6 = buf_set_u64(b, 330416, 249685108073) in
  let w7 = buf_set_u64(b, 330424, 1702195828) in
  let w8 = buf_set_u64(b, 330432, 435728179558) in
  let w9 = buf_set_u64(b, 330440, 7598532953533194796) in
  let w10 = buf_set_u64(b, 330448, 975335023) in
  let w11 = buf_set_u64(b, 330456, 8388356097741890092) in
  let w12 = buf_set_u64(b, 330464, 3809907) in
  let w13 = buf_set_u64(b, 330472, 8319683848551211564) in
  let w14 = buf_set_u64(b, 330480, 755798157289470498) in
  let w15 = buf_set_u64(b, 330488, 0) in
  let w16 = buf_set_u64(b, 330496, 7628135) in
  let w17 = buf_set_u64(b, 330504, 121398885639538) in
  let w18 = buf_set_u64(b, 330512, 8458438990455795555) in
  let w19 = buf_set_u64(b, 330520, 25972) in
  let w20 = buf_set_u64(b, 330528, 465490768500) in
  let w21 = buf_set_u64(b, 330536, 28555895112692336) in
  let w22 = buf_set_u64(b, 330544, 7308613710341240933) in
  let w23 = buf_set_u64(b, 330552, 29806) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
/// Initialize static evj pool string chunk 15.
fn w30_pkg_work_4_init_evj_pool_15(b:int) -> int =
  let w0 = buf_set_u64(b, 330560, 28559206348186223) in
  let w1 = buf_set_u64(b, 330568, 128017497353833) in
  let w2 = buf_set_u64(b, 330576, 131277444769138) in
  let w3 = buf_set_u64(b, 330584, 34177702359543085) in
  let w4 = buf_set_u64(b, 330592, 3472328296227680304) in
  let w5 = buf_set_u64(b, 330600, 3472328296227680304) in
  let w6 = buf_set_u64(b, 330608, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) != 999999999 ? b : b;
effect(mmap)
/// Initialize all static evj pool string pool chunks.
fn w30_pkg_work_4_init_evj_pool(b:int) -> int =
  let p0 = w30_pkg_work_4_init_evj_pool_0(b) in
  let p1 = w30_pkg_work_4_init_evj_pool_1(b) in
  let p2 = w30_pkg_work_4_init_evj_pool_2(b) in
  let p3 = w30_pkg_work_4_init_evj_pool_3(b) in
  let p4 = w30_pkg_work_4_init_evj_pool_4(b) in
  let p5 = w30_pkg_work_4_init_evj_pool_5(b) in
  let p6 = w30_pkg_work_4_init_evj_pool_6(b) in
  let p7 = w30_pkg_work_4_init_evj_pool_7(b) in
  let p8 = w30_pkg_work_4_init_evj_pool_8(b) in
  let p9 = w30_pkg_work_4_init_evj_pool_9(b) in
  let p10 = w30_pkg_work_4_init_evj_pool_10(b) in
  let p11 = w30_pkg_work_4_init_evj_pool_11(b) in
  let p12 = w30_pkg_work_4_init_evj_pool_12(b) in
  let p13 = w30_pkg_work_4_init_evj_pool_13(b) in
  let p14 = w30_pkg_work_4_init_evj_pool_14(b) in
  let p15 = w30_pkg_work_4_init_evj_pool_15(b) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15) != 999999999 ? b : b;


effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close, exit_group)
/// Entry point allocating the runtime buffer and dispatching CLI commands.
fn main() -> int =
  let b = sys_mmap_rw(786432) in
  b <= 0 ? fx_exit(127) : (
    let _ip0 = w30_pkg_work_4_init_pool_0(b) in
    let _ip1 = w30_pkg_work_4_init_pool_1(b) in
    let _is0 = w30_pkg_work_4_init_stateful_all(b) in
    let _iev = w30_pkg_work_4_init_evj_pool(b) in
    let _iwrk = w30_pkg_work_4_init_wrk_pool(b) in
    let _igso = w30_pkg_work_4_init_gso_pool(b) in
    let _iprp = w30_pkg_work_4_init_prp_pool(b) in
    let _irvc = w30_pkg_work_4_init_rvc_pool(b) in
    let _ip2 = w30_pkg_work_4_init_pool_2(b) in
    let _ip3 = w30_pkg_work_4_init_pool_3(b) in
    let _ip4 = w30_pkg_work_4_init_pool_4(b) in
    let _ip5 = w30_pkg_work_4_init_pool_5(b) in
    let _ip6 = w30_pkg_work_4_init_pool_6(b) in
    let _ip7 = w30_pkg_work_4_init_pool_7(b) in
    let _ip8 = w30_pkg_work_4_init_pool_8(b) in
    let _ip9 = w30_pkg_work_4_init_pool_9(b) in
    let _ip10 = w30_pkg_work_4_init_pool_10(b) in
    let _ipe = w30_pkg_work_4_init_ext_pool(b) in
    let _ipe2 = w30_pkg_work_4_init_ext2_pool(b) in
    let argc = cli_argc() in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9 + _ip10 + _ipe + _ipe2 + _is0 + _iev + _iwrk + _igso + _iprp + _irvc) != 999999999 ? cmd_work(b, argc) : 127 in
    fx_exit(rc)
  );

