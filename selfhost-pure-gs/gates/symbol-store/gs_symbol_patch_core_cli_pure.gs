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

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

// gs_symbol_patch_core_cli_pure.gs - pure-GS zero-libc replacement for gs_symbol_patch_core.c

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);

fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);

fn wr16le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in wr_b(b1, off + 1, v >> 8);

fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in
  let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_tmp(p:int) -> int = sys_openat(0 - 100, p, 655553, 420);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(fsync) fn fx_fsync(fd:int) -> int = sys_fsync(fd);
effect(unlink) fn fx_unlink(p:int) -> int = sys_unlink(p);
effect(rename) fn fx_rename(o:int, n:int) -> int = sys_rename(o, n);

fn put_cmd(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 103) in
  let b2 = wr_b(b1, 1, 115) in
  let b3 = wr_b(b2, 2, 45) in
  let b4 = wr_b(b3, 3, 112) in
  let b5 = wr_b(b4, 4, 97) in
  let b6 = wr_b(b5, 5, 116) in
  let b7 = wr_b(b6, 6, 99) in
  let b8 = wr_b(b7, 7, 104) in
  let bz = wr_b(b8, 8, 0) in
  (bz >= 0) ? 0 : 0;

fn put_allow_flag(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 45) in
  let b2 = wr_b(b1, 1, 45) in
  let b3 = wr_b(b2, 2, 97) in
  let b4 = wr_b(b3, 3, 108) in
  let b5 = wr_b(b4, 4, 108) in
  let b6 = wr_b(b5, 5, 111) in
  let b7 = wr_b(b6, 6, 119) in
  let b8 = wr_b(b7, 7, 45) in
  let b9 = wr_b(b8, 8, 115) in
  let b10 = wr_b(b9, 9, 105) in
  let b11 = wr_b(b10, 10, 103) in
  let b12 = wr_b(b11, 11, 45) in
  let b13 = wr_b(b12, 12, 99) in
  let b14 = wr_b(b13, 13, 104) in
  let b15 = wr_b(b14, 14, 97) in
  let b16 = wr_b(b15, 15, 110) in
  let b17 = wr_b(b16, 16, 103) in
  let b18 = wr_b(b17, 17, 101) in
  let bz = wr_b(b18, 18, 0) in
  (bz >= 0) ? 0 : 0;

fn put_tmp_suf(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 46) in
  let b2 = wr_b(b1, 1, 116) in
  let b3 = wr_b(b2, 2, 109) in
  let b4 = wr_b(b3, 3, 112) in
  let b5 = wr_b(b4, 4, 46) in
  let b6 = wr_b(b5, 5, 103) in
  let b7 = wr_b(b6, 6, 115) in
  let bz = wr_b(b7, 7, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_head(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 123) in
  let b2 = wr_b(b1, 1, 34) in
  let b3 = wr_b(b2, 2, 115) in
  let b4 = wr_b(b3, 3, 116) in
  let b5 = wr_b(b4, 4, 97) in
  let b6 = wr_b(b5, 5, 116) in
  let b7 = wr_b(b6, 6, 117) in
  let b8 = wr_b(b7, 7, 115) in
  let b9 = wr_b(b8, 8, 34) in
  let b10 = wr_b(b9, 9, 58) in
  let b11 = wr_b(b10, 10, 34) in
  let b12 = wr_b(b11, 11, 111) in
  let b13 = wr_b(b12, 12, 107) in
  let b14 = wr_b(b13, 13, 34) in
  let b15 = wr_b(b14, 14, 44) in
  let b16 = wr_b(b15, 15, 34) in
  let b17 = wr_b(b16, 16, 102) in
  let b18 = wr_b(b17, 17, 105) in
  let b19 = wr_b(b18, 18, 108) in
  let b20 = wr_b(b19, 19, 101) in
  let b21 = wr_b(b20, 20, 34) in
  let b22 = wr_b(b21, 21, 58) in
  let bz = wr_b(b22, 22, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_sym(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 44) in
  let b2 = wr_b(b1, 1, 34) in
  let b3 = wr_b(b2, 2, 115) in
  let b4 = wr_b(b3, 3, 121) in
  let b5 = wr_b(b4, 4, 109) in
  let b6 = wr_b(b5, 5, 98) in
  let b7 = wr_b(b6, 6, 111) in
  let b8 = wr_b(b7, 7, 108) in
  let b9 = wr_b(b8, 8, 34) in
  let b10 = wr_b(b9, 9, 58) in
  let bz = wr_b(b10, 10, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_ofh(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 44) in
  let b2 = wr_b(b1, 1, 34) in
  let b3 = wr_b(b2, 2, 111) in
  let b4 = wr_b(b3, 3, 108) in
  let b5 = wr_b(b4, 4, 100) in
  let b6 = wr_b(b5, 5, 95) in
  let b7 = wr_b(b6, 6, 102) in
  let b8 = wr_b(b7, 7, 105) in
  let b9 = wr_b(b8, 8, 108) in
  let b10 = wr_b(b9, 9, 101) in
  let b11 = wr_b(b10, 10, 95) in
  let b12 = wr_b(b11, 11, 115) in
  let b13 = wr_b(b12, 12, 104) in
  let b14 = wr_b(b13, 13, 97) in
  let b15 = wr_b(b14, 14, 50) in
  let b16 = wr_b(b15, 15, 53) in
  let b17 = wr_b(b16, 16, 54) in
  let b18 = wr_b(b17, 17, 34) in
  let b19 = wr_b(b18, 18, 58) in
  let b20 = wr_b(b19, 19, 34) in
  let bz = wr_b(b20, 20, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_nfh(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 34) in
  let b2 = wr_b(b1, 1, 44) in
  let b3 = wr_b(b2, 2, 34) in
  let b4 = wr_b(b3, 3, 110) in
  let b5 = wr_b(b4, 4, 101) in
  let b6 = wr_b(b5, 5, 119) in
  let b7 = wr_b(b6, 6, 95) in
  let b8 = wr_b(b7, 7, 102) in
  let b9 = wr_b(b8, 8, 105) in
  let b10 = wr_b(b9, 9, 108) in
  let b11 = wr_b(b10, 10, 101) in
  let b12 = wr_b(b11, 11, 95) in
  let b13 = wr_b(b12, 12, 115) in
  let b14 = wr_b(b13, 13, 104) in
  let b15 = wr_b(b14, 14, 97) in
  let b16 = wr_b(b15, 15, 50) in
  let b17 = wr_b(b16, 16, 53) in
  let b18 = wr_b(b17, 17, 54) in
  let b19 = wr_b(b18, 18, 34) in
  let b20 = wr_b(b19, 19, 58) in
  let b21 = wr_b(b20, 20, 34) in
  let bz = wr_b(b21, 21, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_osh(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 34) in
  let b2 = wr_b(b1, 1, 44) in
  let b3 = wr_b(b2, 2, 34) in
  let b4 = wr_b(b3, 3, 111) in
  let b5 = wr_b(b4, 4, 108) in
  let b6 = wr_b(b5, 5, 100) in
  let b7 = wr_b(b6, 6, 95) in
  let b8 = wr_b(b7, 7, 115) in
  let b9 = wr_b(b8, 8, 121) in
  let b10 = wr_b(b9, 9, 109) in
  let b11 = wr_b(b10, 10, 98) in
  let b12 = wr_b(b11, 11, 111) in
  let b13 = wr_b(b12, 12, 108) in
  let b14 = wr_b(b13, 13, 95) in
  let b15 = wr_b(b14, 14, 115) in
  let b16 = wr_b(b15, 15, 104) in
  let b17 = wr_b(b16, 16, 97) in
  let b18 = wr_b(b17, 17, 50) in
  let b19 = wr_b(b18, 18, 53) in
  let b20 = wr_b(b19, 19, 54) in
  let b21 = wr_b(b20, 20, 34) in
  let b22 = wr_b(b21, 21, 58) in
  let b23 = wr_b(b22, 22, 34) in
  let bz = wr_b(b23, 23, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_nsh(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 34) in
  let b2 = wr_b(b1, 1, 44) in
  let b3 = wr_b(b2, 2, 34) in
  let b4 = wr_b(b3, 3, 110) in
  let b5 = wr_b(b4, 4, 101) in
  let b6 = wr_b(b5, 5, 119) in
  let b7 = wr_b(b6, 6, 95) in
  let b8 = wr_b(b7, 7, 115) in
  let b9 = wr_b(b8, 8, 121) in
  let b10 = wr_b(b9, 9, 109) in
  let b11 = wr_b(b10, 10, 98) in
  let b12 = wr_b(b11, 11, 111) in
  let b13 = wr_b(b12, 12, 108) in
  let b14 = wr_b(b13, 13, 95) in
  let b15 = wr_b(b14, 14, 115) in
  let b16 = wr_b(b15, 15, 104) in
  let b17 = wr_b(b16, 16, 97) in
  let b18 = wr_b(b17, 17, 50) in
  let b19 = wr_b(b18, 18, 53) in
  let b20 = wr_b(b19, 19, 54) in
  let b21 = wr_b(b20, 20, 34) in
  let b22 = wr_b(b21, 21, 58) in
  let b23 = wr_b(b22, 22, 34) in
  let bz = wr_b(b23, 23, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_sc(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 34) in
  let b2 = wr_b(b1, 1, 44) in
  let b3 = wr_b(b2, 2, 34) in
  let b4 = wr_b(b3, 3, 115) in
  let b5 = wr_b(b4, 4, 105) in
  let b6 = wr_b(b5, 5, 103) in
  let b7 = wr_b(b6, 6, 110) in
  let b8 = wr_b(b7, 7, 97) in
  let b9 = wr_b(b8, 8, 116) in
  let b10 = wr_b(b9, 9, 117) in
  let b11 = wr_b(b10, 10, 114) in
  let b12 = wr_b(b11, 11, 101) in
  let b13 = wr_b(b12, 12, 95) in
  let b14 = wr_b(b13, 13, 99) in
  let b15 = wr_b(b14, 14, 104) in
  let b16 = wr_b(b15, 15, 97) in
  let b17 = wr_b(b16, 16, 110) in
  let b18 = wr_b(b17, 17, 103) in
  let b19 = wr_b(b18, 18, 101) in
  let b20 = wr_b(b19, 19, 100) in
  let b21 = wr_b(b20, 20, 34) in
  let b22 = wr_b(b21, 21, 58) in
  let bz = wr_b(b22, 22, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_ac(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 44) in
  let b2 = wr_b(b1, 1, 34) in
  let b3 = wr_b(b2, 2, 97) in
  let b4 = wr_b(b3, 3, 102) in
  let b5 = wr_b(b4, 4, 102) in
  let b6 = wr_b(b5, 5, 101) in
  let b7 = wr_b(b6, 6, 99) in
  let b8 = wr_b(b7, 7, 116) in
  let b9 = wr_b(b8, 8, 101) in
  let b10 = wr_b(b9, 9, 100) in
  let b11 = wr_b(b10, 10, 95) in
  let b12 = wr_b(b11, 11, 99) in
  let b13 = wr_b(b12, 12, 97) in
  let b14 = wr_b(b13, 13, 108) in
  let b15 = wr_b(b14, 14, 108) in
  let b16 = wr_b(b15, 15, 101) in
  let b17 = wr_b(b16, 16, 114) in
  let b18 = wr_b(b17, 17, 115) in
  let b19 = wr_b(b18, 18, 34) in
  let b20 = wr_b(b19, 19, 58) in
  let b21 = wr_b(b20, 20, 91) in
  let bz = wr_b(b21, 21, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_ar(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 93) in
  let b2 = wr_b(b1, 1, 44) in
  let b3 = wr_b(b2, 2, 34) in
  let b4 = wr_b(b3, 3, 97) in
  let b5 = wr_b(b4, 4, 116) in
  let b6 = wr_b(b5, 5, 111) in
  let b7 = wr_b(b6, 6, 109) in
  let b8 = wr_b(b7, 7, 105) in
  let b9 = wr_b(b8, 8, 99) in
  let b10 = wr_b(b9, 9, 95) in
  let b11 = wr_b(b10, 10, 114) in
  let b12 = wr_b(b11, 11, 101) in
  let b13 = wr_b(b12, 12, 110) in
  let b14 = wr_b(b13, 13, 97) in
  let b15 = wr_b(b14, 14, 109) in
  let b16 = wr_b(b15, 15, 101) in
  let b17 = wr_b(b16, 16, 34) in
  let b18 = wr_b(b17, 17, 58) in
  let b19 = wr_b(b18, 18, 116) in
  let b20 = wr_b(b19, 19, 114) in
  let b21 = wr_b(b20, 20, 117) in
  let b22 = wr_b(b21, 21, 101) in
  let b23 = wr_b(b22, 22, 44) in
  let b24 = wr_b(b23, 23, 34) in
  let b25 = wr_b(b24, 24, 111) in
  let b26 = wr_b(b25, 25, 108) in
  let b27 = wr_b(b26, 26, 100) in
  let b28 = wr_b(b27, 27, 95) in
  let b29 = wr_b(b28, 28, 98) in
  let b30 = wr_b(b29, 29, 121) in
  let b31 = wr_b(b30, 30, 116) in
  let b32 = wr_b(b31, 31, 101) in
  let b33 = wr_b(b32, 32, 115) in
  let b34 = wr_b(b33, 33, 34) in
  let b35 = wr_b(b34, 34, 58) in
  let bz = wr_b(b35, 35, 0) in
  (bz >= 0) ? 0 : 0;

fn put_j_nb(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 44) in
  let b2 = wr_b(b1, 1, 34) in
  let b3 = wr_b(b2, 2, 110) in
  let b4 = wr_b(b3, 3, 101) in
  let b5 = wr_b(b4, 4, 119) in
  let b6 = wr_b(b5, 5, 95) in
  let b7 = wr_b(b6, 6, 98) in
  let b8 = wr_b(b7, 7, 121) in
  let b9 = wr_b(b8, 8, 116) in
  let b10 = wr_b(b9, 9, 101) in
  let b11 = wr_b(b10, 10, 115) in
  let b12 = wr_b(b11, 11, 34) in
  let b13 = wr_b(b12, 12, 58) in
  let bz = wr_b(b13, 13, 0) in
  (bz >= 0) ? 0 : 0;

fn put_bs_q(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 92) in
  let b2 = wr_b(b1, 1, 34) in
  let bz = wr_b(b2, 2, 0) in
  (bz >= 0) ? 0 : 0;

fn put_bs_bs(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 92) in
  let b2 = wr_b(b1, 1, 92) in
  let bz = wr_b(b2, 2, 0) in
  (bz >= 0) ? 0 : 0;

fn put_bs_n(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 92) in
  let b2 = wr_b(b1, 1, 110) in
  let bz = wr_b(b2, 2, 0) in
  (bz >= 0) ? 0 : 0;

fn put_bs_r(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 92) in
  let b2 = wr_b(b1, 1, 114) in
  let bz = wr_b(b2, 2, 0) in
  (bz >= 0) ? 0 : 0;

fn put_bs_t(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 92) in
  let b2 = wr_b(b1, 1, 116) in
  let bz = wr_b(b2, 2, 0) in
  (bz >= 0) ? 0 : 0;

fn put_q(buf:int) -> int =
  let b0 = buf in
  let b1 = wr_b(b0, 0, 34) in
  let bz = wr_b(b1, 1, 0) in
  (bz >= 0) ? 0 : 0;



fn is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  rd64le(iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)), 8);

fn copy_step(cs:int, i:int) -> int =
  let x = wr_b(rd64le(cs, 0) + rd64le(cs, 16), i, ub(rd64le(cs, 8), i)) in
  (x >= 0) ? cs : cs;

fn copy_chunk_step(cs:int, i:int) -> int =
  let rem = rd64le(cs, 24) in
  (rem <= 0) ? cs :
  let take = (rem > 4096) ? 4096 : rem in
  let dst = rd64le(cs, 0) in
  let src = rd64le(cs, 8) in
  let off = rd64le(cs, 16) in
  let scr = rd64le(cs, 32) in
  let _cp = iterate(copy_step, take, wr64le(wr64le(wr64le(scr, 0, dst), 8, src + off), 16, off)) in
  wr64le(wr64le(cs + (_cp & 0), 16, off + take), 24, rem - take);

fn copy_large(dst:int, src:int, n:int, scr:int) -> int =
  let cs = wr64le(wr64le(wr64le(wr64le(wr64le(scr + 32, 0, dst), 8, src), 16, 0), 24, n), 32, scr) in
  let cf = iterate(copy_chunk_step, 260, cs) in
  (rd64le(cf, 24) == 0) ? 0 : 0;

fn copy_off_chunk_step(cs:int, i:int) -> int =
  let rem = rd64le(cs, 32) in
  (rem <= 0) ? cs :
  let take = (rem > 4096) ? 4096 : rem in
  let dst = rd64le(cs, 0) in
  let doff = rd64le(cs, 8) in
  let src = rd64le(cs, 16) in
  let soff = rd64le(cs, 24) in
  let scr = rd64le(cs, 40) in
  let _cp = iterate(copy_step, take, wr64le(wr64le(wr64le(scr, 0, dst + doff), 8, src + soff), 16, 0)) in
  wr64le(wr64le(wr64le(cs + (_cp & 0), 8, doff + take), 24, soff + take), 32, rem - take);

fn copy_large_off(dst:int, doff:int, src:int, soff:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  let cs = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 32, 0, dst), 8, doff), 16, src), 24, soff), 32, n), 40, scr) in
  let cf = iterate(copy_off_chunk_step, 260, cs) in
  (rd64le(cf, 32) == 0) ? 0 : 0;

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  rd64le(iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)), 16);

fn cstr_eq(a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr + 32) in
  (la != lb) ? 0 : mem_eq(a, b, la, scr);

fn hex64_ct_step(hs:int, i:int) -> int =
  let d = rd64le(hs, 16) | (ub(rd64le(hs, 0), i) ^ ub(rd64le(hs, 8), i)) in
  wr64le(hs, 16, d);

fn hex64_eq_ct(a:int, b:int, scr:int) -> int =
  let hf = iterate(hex64_ct_step, 64, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 0)) in
  (rd64le(hf, 16) == 0) ? 1 : 0;

fn hex64_valid_step(hs:int, i:int) -> int =
  (rd64le(hs, 8) == 0) ? hs :
  (is_hex_lower(ub(rd64le(hs, 0), i)) != 0) ? hs : wr64le(hs, 8, 0);

fn hex64_valid(s:int, scr:int) -> int =
  (cstr_len(s, scr) != 64) ? 0 :
  rd64le(iterate(hex64_valid_step, 64, wr64le(wr64le(scr + 32, 0, s), 8, 1)), 8);

fn s256_chunk_iter(st:int, i:int) -> int =
  let rem = rd64le(st, 24) in
  (rem <= 0) ? st :
  let take = (rem > 32768) ? 32768 : rem in
  let c = rd64le(st, 0) in
  let src = rd64le(st, 8) in
  let off = rd64le(st, 16) in
  let u = s256_update(c, src + off, take) in
  wr64le(wr64le(wr64le(st, 0, c + (u & 0)), 16, off + take), 24, rem - take);

fn sha256_hex_to(sctx:int, buf:int, n:int, out:int, scr:int) -> int =
  let c0 = sctx + s256_init(sctx) in
  let st = wr64le(wr64le(wr64le(wr64le(scr, 0, c0), 8, buf), 16, 0), 24, n) in
  let sf = iterate(s256_chunk_iter, 33, st) in
  let c1 = rd64le(sf, 0) in
  let f = s256_final_hex(c1) in
  let _cp = iterate(copy_step, 64, wr64le(wr64le(wr64le(scr + 64, 0, out), 8, c1 + 240 + (f & 0)), 16, 0)) in
  let _z = wr_b(out + (_cp & 0), 64, 0) in
  (_z >= 0) ? 0 : 0;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_u64(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
  let p = rd64le(sf, 8) in
  fx_write(fd, out + p, 24 - p);

effect(write)
fn write_all_step(ws:int, i:int) -> int =
  (rd64le(ws, 24) != 0) ? ws :
  let off = rd64le(ws, 16) in
  let len = rd64le(ws, 8) in
  (off >= len) ? wr64le(ws, 24, 1) :
  let r = fx_write(rd64le(ws, 0), rd64le(ws, 40) + off, len - off) in
  (r <= 0) ? wr64le(ws, 24, 2) :
  wr64le(ws, 16, off + r);

effect(write)
fn write_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  let ws = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, fd), 8, n), 16, 0), 24, 0), 40, buf) in
  let wf = iterate(write_all_step, 512, ws) in
  (rd64le(wf, 24) == 1) ? 0 : (0 - 1);

effect(write)
fn write_json_char(fd:int, c:int, lit:int, scr:int) -> int =
  (c == 34) ? (let _p = put_bs_q(lit) in fx_write(fd, lit + (_p & 0), 2)) :
  (c == 92) ? (let _p = put_bs_bs(lit) in fx_write(fd, lit + (_p & 0), 2)) :
  (c == 10) ? (let _p = put_bs_n(lit) in fx_write(fd, lit + (_p & 0), 2)) :
  (c == 13) ? (let _p = put_bs_r(lit) in fx_write(fd, lit + (_p & 0), 2)) :
  (c == 9) ? (let _p = put_bs_t(lit) in fx_write(fd, lit + (_p & 0), 2)) :
  (c < 32) ? sys_write(fd, " ", 1) :
  let _b = wr_b(scr, 0, c) in fx_write(fd, scr + (_b & 0), 1);

effect(write)
fn write_json_step(js:int, i:int) -> int =
  let fd = rd64le(js, 0) in
  let s = rd64le(js, 8) in
  let n = rd64le(js, 16) in
  let lit = rd64le(js, 24) in
  let scr = rd64le(js, 32) in
  (i >= n) ? js :
  let w = write_json_char(fd, ub(s, i), lit, scr) in
  wr64le(js, 40, rd64le(js, 40) + (w & 0));

effect(write)
fn write_json_bytes(fd:int, s:int, n:int, lit:int, scr:int) -> int =
  let _q1 = put_q(lit) in
  let _w1 = fx_write(fd, lit + (_q1 & 0), 1) in
  let js = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 16, 0, fd), 8, s), 16, n), 24, lit), 32, scr), 40, _w1) in
  let jf = iterate(write_json_step, n, js) in
  let _q2 = put_q(lit + (rd64le(jf, 40) & 0)) in
  let _w2 = fx_write(fd, lit + (_q2 & 0), 1) in
  (_w2 >= 0) ? 0 : 0;

effect(write)
fn write_json_cstr(fd:int, s:int, lit:int, scr:int) -> int =
  let n = cstr_len(s, scr + 128) in
  write_json_bytes(fd, s, n, lit, scr);

effect(write)
fn fail_msg(code:int, msg:int, n:int) -> int =
  let _w1 = sys_write(2, "FAIL ", 5) in
  let _w2 = fx_write(2, msg + (_w1 & 0), n) in
  let _w3 = sys_write(2, "\n", 1 + (_w2 & 0)) in
  code + (_w3 & 0);

effect(read)
fn read_all_step(st:int, i:int) -> int =
  let done = rd64le(st, 8) in
  (done != 0) ? st :
  let tot = rd64le(st, 0) in
  let cap = rd64le(st, 32) in
  (tot >= cap) ? wr64le(st, 8, 1) :
  let r = fx_read(rd64le(st, 16), rd64le(st, 24) + tot, cap - tot) in
  (r < 0) ? wr64le(wr64le(st, 0, 0 - 1), 8, 2) :
  (r == 0) ? wr64le(st, 8, 1) :
  wr64le(st, 0, tot + r);

// returns len (>=0) on success, or negative error code:
// -301 missing, -401 symlink, -302 not reg, -402 open, -601 too large, -602 read
effect(openat, fstat, read, close)
fn load_file_buf(path:int, buf:int, cap:int, stbuf:int, scr:int) -> int =
  let fd = fx_open_nf(path) in
  (fd == 0 - 40) ? (0 - 401) :
  (fd < 0) ? (0 - 301) :
  let fr = fx_fstat(fd, stbuf) in
  (fr < 0) ? (let _cl = fx_close(fd) in (0 - 301) + (_cl & 0)) :
  let fmt = rd32le(stbuf, 24) & 61440 in
  (fmt == 40960) ? (let _cl = fx_close(fd) in (0 - 401) + (_cl & 0)) :
  (fmt != 32768) ? (let _cl = fx_close(fd) in (0 - 302) + (_cl & 0)) :
  let sz = rd64le(stbuf, 48) in
  (sz > cap) ? (let _cl = fx_close(fd) in (0 - 601) + (_cl & 0)) :
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, 0), 16, fd), 24, buf), 32, cap) in
  let rf = iterate(read_all_step, 512, st0) in
  let done = rd64le(rf, 8) in
  let len = rd64le(rf, 0) in
  let _cl = fx_close(fd + (done & 0)) in
  (done == 2 || len < 0) ? (0 - 602) + (_cl & 0) :
  (len >= cap && sz > cap) ? (0 - 601) + (_cl & 0) :
  len + (_cl & 0);

fn find_nl_step(ns:int, i:int) -> int =
  (rd64le(ns, 16) != 0) ? ns :
  let pos = rd64le(ns, 8) + i in
  (pos >= rd64le(ns, 24)) ? wr64le(wr64le(ns, 8, rd64le(ns, 24)), 16, 1) :
  (ub(rd64le(ns, 0), pos) == 10) ? wr64le(wr64le(ns, 8, pos), 16, 1) : ns;

fn scan_ident_step(is:int, i:int) -> int =
  (rd64le(is, 16) != 0) ? is :
  let pos = rd64le(is, 8) + i in
  (pos >= rd64le(is, 24)) ? wr64le(wr64le(is, 8, pos), 16, 1) :
  (is_ident(ub(rd64le(is, 0), pos)) != 0) ? is : wr64le(wr64le(is, 8, pos), 16, 1);

fn skip_ws_step(ws:int, i:int) -> int =
  (rd64le(ws, 16) != 0) ? ws :
  let pos = rd64le(ws, 8) + i in
  (pos >= rd64le(ws, 24)) ? wr64le(wr64le(ws, 8, pos), 16, 1) :
  let c = ub(rd64le(ws, 0), pos) in
  (c == 32 || c == 9) ? ws : wr64le(wr64le(ws, 8, pos), 16, 1);

// fn_entry layout (48 bytes): 0:start, 8:end, 16:sig_end, 24:line, 32:name_start, 40:name_len
fn parse_fns_step(ps:int, i:int) -> int =
  let pos = rd64le(ps, 16) in
  let flen = rd64le(ps, 8) in
  (pos >= flen) ? ps :
  let fbuf = rd64le(ps, 0) in
  let fns = rd64le(ps, 24) in
  let cnt = rd64le(ps, 32) in
  let line = rd64le(ps, 40) in
  let scr = rd64le(ps, 48) in
  let nsf = iterate(find_nl_step, 4096, wr64le(wr64le(wr64le(wr64le(scr, 0, fbuf), 8, pos), 16, 0), 24, flen)) in
  let le = rd64le(nsf, 8) in
  let is_fn_hdr = (le - pos >= 4 && ub(fbuf, pos) == 102 && ub(fbuf, pos + 1) == 110 && ub(fbuf, pos + 2) == 32 && is_ident_start(ub(fbuf, pos + 3)) != 0) ? 1 : 0 in
  let ns = pos + 3 in
  let ne = (is_fn_hdr != 0) ? rd64le(iterate(scan_ident_step, 128, wr64le(wr64le(wr64le(wr64le(scr + 32, 0, fbuf), 8, ns), 16, 0), 24, le)), 8) : ns in
  let p = (is_fn_hdr != 0) ? rd64le(iterate(skip_ws_step, 64, wr64le(wr64le(wr64le(wr64le(scr + 64, 0, fbuf), 8, ne), 16, 0), 24, le)), 8) : ne in
  let matched = (is_fn_hdr != 0 && p < le && ub(fbuf, p) == 40 && ne > ns && (ne - ns) < 96 && cnt < 1024) ? 1 : 0 in
  let _prev = (matched != 0 && cnt > 0) ? wr64le(fns + (cnt - 1) * 48, 8, pos) : 0 in
  let _cur = (matched != 0) ?
    (let e = fns + cnt * 48 in
     wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(e, 0, pos + (_prev & 0)), 8, flen), 16, le), 24, line), 32, ns), 40, ne - ns)) : 0 in
  let npos = (le < flen) ? (le + 1) : le in
  wr64le(wr64le(wr64le(ps + ((_prev + _cur) & 0), 16, npos), 32, cnt + matched), 40, line + 1);

fn parse_fns(fbuf:int, flen:int, fns:int, scr:int) -> int =
  let ps0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 128, 0, fbuf), 8, flen), 16, 0), 24, fns), 32, 0), 40, 1), 48, scr) in
  rd64le(iterate(parse_fns_step, 32768, ps0), 32);

fn find_fn_step(fs:int, i:int) -> int =
  (rd64le(fs, 32) >= 0) ? fs :
  let fns = rd64le(fs, 0) in
  let fbuf = rd64le(fs, 8) in
  let sym = rd64le(fs, 16) in
  let slen = rd64le(fs, 24) in
  let scr = rd64le(fs, 40) in
  let e = fns + i * 48 in
  let nl = rd64le(e, 40) in
  (nl != slen) ? fs :
  (mem_eq(fbuf + rd64le(e, 32), sym, slen, scr) != 0) ? wr64le(fs, 32, i) : fs;

fn find_fn(fns:int, cnt:int, fbuf:int, sym:int, slen:int, scr:int) -> int =
  let fs0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 64, 0, fns), 8, fbuf), 16, sym), 24, slen), 32, 0 - 1), 40, scr) in
  rd64le(iterate(find_fn_step, cnt, fs0), 32);

fn fn_calls_step(cs:int, i:int) -> int =
  (rd64le(cs, 40) != 0) ? cs :
  let p = rd64le(cs, 8) in
  let end = rd64le(cs, 16) in
  (p >= end) ? wr64le(cs, 40, 2) :
  let fbuf = rd64le(cs, 0) in
  let sym = rd64le(cs, 24) in
  let slen = rd64le(cs, 32) in
  let scr = rd64le(cs, 48) in
  let c = ub(fbuf, p) in
  (is_ident_start(c) == 0) ? wr64le(cs, 8, p + 1) :
  let pe = rd64le(iterate(scan_ident_step, 128, wr64le(wr64le(wr64le(wr64le(scr, 0, fbuf), 8, p), 16, 0), 24, end)), 8) in
  let nl = pe - p in
  let eq = (nl == slen && mem_eq(fbuf + p, sym, nl, scr + 32) != 0) ? 1 : 0 in
  let q = (eq != 0) ? rd64le(iterate(skip_ws_step, 64, wr64le(wr64le(wr64le(wr64le(scr + 64, 0, fbuf), 8, pe), 16, 0), 24, end)), 8) : pe in
  (eq != 0 && q < end && ub(fbuf, q) == 40) ? wr64le(cs, 40, 1) : wr64le(cs, 8, pe);

fn fn_calls_symbol(fbuf:int, start:int, end:int, sym:int, slen:int, scr:int) -> int =
  let cs0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 128, 0, fbuf), 8, start), 16, end), 24, sym), 32, slen), 40, 0), 48, scr) in
  (rd64le(iterate(fn_calls_step, 8192, cs0), 40) == 1) ? 1 : 0;

fn collect_callers_step(gs:int, i:int) -> int =
  let ui = rd64le(gs, 24) in
  (i == ui) ? gs :
  let fns = rd64le(gs, 0) in
  let e = fns + i * 48 in
  let hit = fn_calls_symbol(rd64le(gs, 8), rd64le(e, 0), rd64le(e, 8), rd64le(gs, 16), rd64le(gs, 32), rd64le(gs, 56)) in
  let cc = rd64le(gs, 48) in
  let _w = (hit != 0 && cc < 128) ? wr64le(rd64le(gs, 40), cc * 8, i) : 0 in
  wr64le(gs + (_w & 0), 48, (hit != 0 && cc < 128) ? (cc + 1) : cc);

fn collect_callers(fns:int, cnt:int, fbuf:int, sym:int, slen:int, ui:int, callers:int, scr:int) -> int =
  let gs0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 256, 0, fns), 8, fbuf), 16, sym), 24, ui), 32, slen), 40, callers), 48, 0), 56, scr) in
  rd64le(iterate(collect_callers_step, cnt, gs0), 48);

// returns sig_end (>=0) or negative err: -71 short, -72 not_fn, -73 sym_mismatch, -74 no_paren
fn validate_repl(rbuf:int, rlen:int, sym:int, slen:int, scr:int) -> int =
  (rlen < 5) ? (0 - 71) :
  (ub(rbuf, 0) != 102 || ub(rbuf, 1) != 110 || ub(rbuf, 2) != 32) ? (0 - 72) :
  let le = rd64le(iterate(find_nl_step, 4096, wr64le(wr64le(wr64le(wr64le(scr, 0, rbuf), 8, 0), 16, 0), 24, rlen)), 8) in
  let ne = rd64le(iterate(scan_ident_step, 128, wr64le(wr64le(wr64le(wr64le(scr + 32, 0, rbuf), 8, 3), 16, 0), 24, le)), 8) in
  (ne - 3 != slen) ? (0 - 73) :
  (mem_eq(rbuf + 3, sym, slen, scr + 64) == 0) ? (0 - 73) :
  let p = rd64le(iterate(skip_ws_step, 64, wr64le(wr64le(wr64le(wr64le(scr + 96, 0, rbuf), 8, ne), 16, 0), 24, le)), 8) in
  (p >= le || ub(rbuf, p) != 40) ? (0 - 74) : le;

effect(openat, write, close, fsync, unlink, rename)
fn atomic_write_file(target:int, g_out:int, out_len:int, tmp:int, scr:int) -> int =
  let tlen = cstr_len(target, scr) in
  (tlen + 8 >= 4096) ? (let _fw = sys_write(2, "FAIL ERR_PATH_TOO_LONG
", 23) in 2 + (_fw & 0)) :
  let _ct = iterate(copy_step, tlen, wr64le(wr64le(wr64le(scr + 64, 0, tmp), 8, target), 16, 0)) in
  let _cs = put_tmp_suf(tmp + tlen + (_ct & 0)) in
  let fd = fx_open_tmp(tmp + (_cs & 0)) in
  (fd < 0) ? (let _fw = sys_write(2, "FAIL ERR_TMP_CREATE
", 20) in 8 + (_fw & 0)) :
  let wr = write_all(fd, g_out, out_len, scr + 128) in
  (wr < 0) ? (let _cl = fx_close(fd) in let _ul = fx_unlink(tmp + (_cl & 0)) in (let _fw = sys_write(2, "FAIL ERR_TMP_WRITE
", 19) in 8 + (_fw & 0)) + (_ul & 0)) :
  let fs = fx_fsync(fd + (wr & 0)) in
  (fs < 0) ? (let _cl = fx_close(fd) in let _ul = fx_unlink(tmp + (_cl & 0)) in (let _fw = sys_write(2, "FAIL ERR_TMP_FSYNC
", 19) in 8 + (_fw & 0)) + (_ul & 0)) :
  let cl = fx_close(fd + (fs & 0)) in
  (cl < 0) ? (let _ul = fx_unlink(tmp + (cl & 0)) in (let _fw = sys_write(2, "FAIL ERR_TMP_CLOSE
", 19) in 8 + (_fw & 0)) + (_ul & 0)) :
  let rn = fx_rename(tmp + (cl & 0), target) in
  (rn < 0) ? (let _ul = fx_unlink(tmp + (rn & 0)) in (let _fw = sys_write(2, "FAIL ERR_ATOMIC_RENAME
", 23) in 8 + (_fw & 0)) + (_ul & 0)) :
  0;

effect(write)
fn emit_callers_step(es:int, i:int) -> int =
  let fd = rd64le(es, 0) in
  let callers = rd64le(es, 8) in
  let fns = rd64le(es, 16) in
  let fbuf = rd64le(es, 24) in
  let lit = rd64le(es, 32) in
  let scr = rd64le(es, 40) in
  let _c = (i > 0) ? sys_write(fd, ",", 1) : 0 in
  let idx = rd64le(callers, i * 8) in
  let e = fns + idx * 48 in
  let _w = write_json_bytes(fd, fbuf + rd64le(e, 32) + (_c & 0), rd64le(e, 40), lit, scr) in
  wr64le(es, 48, rd64le(es, 48) + (_w & 0));

effect(openat, fstat, read, close, write, fsync, unlink, rename)
fn run_patch(file_path:int, sym:int, expect_hex:int, repl_path:int, allow_sig:int, mem:int) -> int =
  let g_file = mem in
  let g_out = mem + 1048576 in
  let g_repl = mem + 2097152 in
  let g_fns = mem + 2359296 in
  let g_callers = mem + 2408448 in
  let g_tmp = mem + 2409472 in
  let sctx = mem + 2413568 in
  let old_fhex = mem + 2414592 in
  let old_shex = mem + 2414720 in
  let new_shex = mem + 2414848 in
  let new_fhex = mem + 2414976 in
  let stbuf = mem + 2415104 in
  let lit = mem + 2415360 in
  let jb = mem + 2415872 in
  let numbuf = mem + 2416384 in
  let scr = mem + 2416512 in
  let flen = load_file_buf(file_path, g_file, 1048576, stbuf, scr) in
  (flen == 0 - 401) ? (let _fw = sys_write(2, "FAIL ERR_SYMLINK
", 17) in 4 + (_fw & 0)) :
  (flen == 0 - 301) ? (let _fw = sys_write(2, "FAIL ERR_FILE_MISSING
", 22) in 3 + (_fw & 0)) :
  (flen == 0 - 302) ? (let _fw = sys_write(2, "FAIL ERR_NOT_REG
", 17) in 3 + (_fw & 0)) :
  (flen == 0 - 601) ? (let _fw = sys_write(2, "FAIL ERR_FILE_TOO_LARGE
", 24) in 6 + (_fw & 0)) :
  (flen < 0) ? (let _fw = sys_write(2, "FAIL ERR_READ
", 14) in 6 + (_fw & 0)) :
  let _h1 = sha256_hex_to(sctx, g_file, flen, old_fhex, scr) in
  (hex64_eq_ct(old_fhex + (_h1 & 0), expect_hex, scr) == 0) ? (let _fw = sys_write(2, "FAIL ERR_HASH_MISMATCH
", 23) in 9 + (_fw & 0)) :
  let fn_cnt = parse_fns(g_file, flen, g_fns, scr) in
  let slen = cstr_len(sym, scr) in
  let ui = find_fn(g_fns, fn_cnt, g_file, sym, slen, scr) in
  (ui < 0) ? (let _fw = sys_write(2, "FAIL ERR_SYMBOL_NOT_FOUND
", 26) in 5 + (_fw & 0)) :
  let rlen = load_file_buf(repl_path, g_repl, 262144, stbuf, scr) in
  (rlen == 0 - 401) ? (let _fw = sys_write(2, "FAIL ERR_SYMLINK
", 17) in 4 + (_fw & 0)) :
  (rlen == 0 - 301) ? (let _fw = sys_write(2, "FAIL ERR_FILE_MISSING
", 22) in 3 + (_fw & 0)) :
  (rlen == 0 - 302) ? (let _fw = sys_write(2, "FAIL ERR_NOT_REG
", 17) in 3 + (_fw & 0)) :
  (rlen == 0 - 601) ? (let _fw = sys_write(2, "FAIL ERR_FILE_TOO_LARGE
", 24) in 6 + (_fw & 0)) :
  (rlen < 0) ? (let _fw = sys_write(2, "FAIL ERR_READ
", 14) in 6 + (_fw & 0)) :
  let nse = validate_repl(g_repl, rlen, sym, slen, scr) in
  (nse == 0 - 71) ? (let _fw = sys_write(2, "FAIL ERR_EMPTY_OR_SHORT_REPL
", 29) in 7 + (_fw & 0)) :
  (nse == 0 - 72) ? (let _fw = sys_write(2, "FAIL ERR_REPL_NOT_FN
", 21) in 7 + (_fw & 0)) :
  (nse == 0 - 73) ? (let _fw = sys_write(2, "FAIL ERR_REPL_SYMBOL_MISMATCH
", 30) in 7 + (_fw & 0)) :
  (nse == 0 - 74) ? (let _fw = sys_write(2, "FAIL ERR_REPL_NO_OPEN_PAREN
", 28) in 7 + (_fw & 0)) :
  let e = g_fns + ui * 48 in
  let fstart = rd64le(e, 0) in
  let fend = rd64le(e, 8) in
  let fsig_end = rd64le(e, 16) in
  let old_sig_len = fsig_end - fstart in
  let sig_changed = (old_sig_len != nse || mem_eq(g_file + fstart, g_repl, old_sig_len, scr) == 0) ? 1 : 0 in
  let ccnt = collect_callers(g_fns, fn_cnt, g_file, sym, slen, ui, g_callers, scr) in
  (sig_changed != 0 && ccnt > 0 && allow_sig == 0) ? (let _fw = sys_write(2, "FAIL ERR_SIG_CHANGE_HAS_CALLERS
", 32) in 10 + (_fw & 0)) :
  let need_nl = (ub(g_repl, rlen - 1) != 10 && fend < flen) ? 1 : 0 in
  let prefix_len = fstart in
  let suffix_len = flen - fend in
  let out_len = prefix_len + rlen + need_nl + suffix_len in
  (out_len > 1048576) ? (let _fw = sys_write(2, "FAIL ERR_OUTPUT_TOO_LARGE
", 26) in 6 + (_fw & 0)) :
  let _cp1 = (prefix_len > 0) ? copy_large(g_out, g_file, prefix_len, scr) : 0 in
  let _cp2 = copy_large_off(g_out + (_cp1 & 0), prefix_len, g_repl, 0, rlen, scr) in
  let _nl = (need_nl != 0) ? wr_b(g_out + (_cp2 & 0), prefix_len + rlen, 10) : (_cp2 & 0) in
  let _cp3 = (suffix_len > 0) ? copy_large_off(g_out + (_nl & 0), prefix_len + rlen + need_nl, g_file, fend, suffix_len, scr) : 0 in
  let _h2 = sha256_hex_to(sctx, g_file + fstart, fend - fstart, old_shex, scr + (_cp3 & 0)) in
  let _h3 = sha256_hex_to(sctx, g_out + prefix_len, rlen + need_nl, new_shex, scr + (_h2 & 0)) in
  let _h4 = sha256_hex_to(sctx, g_out, out_len, new_fhex, scr + (_h3 & 0)) in
  let aw = atomic_write_file(file_path, g_out, out_len, g_tmp, scr + (_h4 & 0)) in
  (aw != 0) ? aw :
  let _p1 = put_j_head(jb) in
  let _w1 = fx_write(1, jb + (_p1 & 0), 22) in
  let _w2 = write_json_cstr(1, file_path + (_w1 & 0), lit, scr) in
  let _p2 = put_j_sym(jb + (_w2 & 0)) in
  let _w3 = fx_write(1, jb + (_p2 & 0), 10) in
  let _w4 = write_json_cstr(1, sym + (_w3 & 0), lit, scr) in
  let _p3 = put_j_ofh(jb + (_w4 & 0)) in
  let _w5 = fx_write(1, jb + (_p3 & 0), 20) + fx_write(1, old_fhex, 64) in
  let _p4 = put_j_nfh(jb + (_w5 & 0)) in
  let _w6 = fx_write(1, jb + (_p4 & 0), 21) + fx_write(1, new_fhex, 64) in
  let _p5 = put_j_osh(jb + (_w6 & 0)) in
  let _w7 = fx_write(1, jb + (_p5 & 0), 23) + fx_write(1, old_shex, 64) in
  let _p6 = put_j_nsh(jb + (_w7 & 0)) in
  let _w8 = fx_write(1, jb + (_p6 & 0), 23) + fx_write(1, new_shex, 64) in
  let _p7 = put_j_sc(jb + (_w8 & 0)) in
  let _w9 = fx_write(1, jb + (_p7 & 0), 22) + ((sig_changed != 0) ? sys_write(1, "true", 4) : sys_write(1, "false", 5)) in
  let _p8 = put_j_ac(jb + (_w9 & 0)) in
  let _w10 = fx_write(1, jb + (_p8 & 0), 21) in
  let es0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 256, 0, 1), 8, g_callers), 16, g_fns), 24, g_file), 32, lit), 40, scr), 48, _w10) in
  let _ec = (ccnt > 0) ? rd64le(iterate(emit_callers_step, ccnt, es0), 48) : 0 in
  let _p9 = put_j_ar(jb + (_ec & 0)) in
  let _w11 = fx_write(1, jb + (_p9 & 0), 35) + emit_u64(1, flen, numbuf, scr) in
  let _p10 = put_j_nb(jb + (_w11 & 0)) in
  let _w12 = fx_write(1, jb + (_p10 & 0), 13) + emit_u64(1, out_len, numbuf, scr) + sys_write(1, "}\n", 2) in
  (_w12 >= 0) ? 0 : 0;

effect(openat, fstat, read, close, write, fsync, unlink, rename, mmap)
fn run_all(mem:int) -> int =
  let ac = cli_argc() in
  let lit = mem + 2415360 in
  let scr = mem + 2416512 in
  let _af = put_allow_flag(lit) in
  let allow_sig = (ac == 7 && cstr_eq(cli_argv_ptr(6), lit + (_af & 0), scr) != 0) ? 1 : 0 in
  (ac != 6 && allow_sig == 0) ? (let _fw = sys_write(2, "FAIL ERR_USAGE
", 15) in 2 + (_fw & 0)) :
  let _cm = put_cmd(lit) in
  (cstr_eq(cli_argv_ptr(1), lit + (_cm & 0), scr) == 0) ? (let _fw = sys_write(2, "FAIL ERR_UNKNOWN_CMD
", 21) in 2 + (_fw & 0)) :
  let fp = cli_argv_ptr(2) in
  let sym = cli_argv_ptr(3) in
  let exp = cli_argv_ptr(4) in
  let rp = cli_argv_ptr(5) in
  (ub(fp, 0) == 0 || ub(sym, 0) == 0 || ub(rp, 0) == 0) ? (let _fw = sys_write(2, "FAIL ERR_USAGE
", 15) in 2 + (_fw & 0)) :
  (hex64_valid(exp, scr) == 0) ? (let _fw = sys_write(2, "FAIL ERR_BAD_SHA256
", 20) in 2 + (_fw & 0)) :
  run_patch(fp, sym, exp, rp, allow_sig, mem);

effect(openat, fstat, read, close, write, fsync, unlink, rename, mmap, exit_group)
fn spc_main() -> int =
  let mem = fx_mmap(2621440) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
