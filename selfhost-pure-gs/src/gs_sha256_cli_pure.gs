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

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn is_dash(s:int) -> int =
  (ub(s, 0) == 45 && ub(s, 1) == 0) ? 1 : 0;

fn is_c_flag(s:int, scr:int) -> int =
  let l = cstr_len(s, scr) in
  (l == 2 && ub(s, 0) == 45 && ub(s, 1) == 99) ? 1 :
  (l == 7 && ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 99 &&
   ub(s, 3) == 104 && ub(s, 4) == 101 && ub(s, 5) == 99 && ub(s, 6) == 107) ? 1 : 0;

fn is_q_flag(s:int, scr:int) -> int =
  let l = cstr_len(s, scr) in
  (l == 2 && ub(s, 0) == 45 && ub(s, 1) == 113) ? 1 :
  (l == 7 && ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 113 &&
   ub(s, 3) == 117 && ub(s, 4) == 105 && ub(s, 5) == 101 && ub(s, 6) == 116) ? 1 : 0;

fn is_dd(s:int) -> int =
  (ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 0) ? 1 : 0;

// hash_fd state at hs: 0=fd, 8=ctx, 16=io_buf, 24=done, 32=err
effect(mmap, read)
fn hash_read_step(hs:int, i:int) -> int =
  (rd64le(hs, 24) != 0) ? hs :
  let fd = rd64le(hs, 0) in
  let ctx = rd64le(hs, 8) in
  let iob = rd64le(hs, 16) in
  let n = fx_read(fd, iob, 32768) in
  (n < 0) ? wr64le(wr64le(hs, 32, 1), 24, 1) :
  (n == 0) ? wr64le(hs, 24, 1) :
  let _u = s256_update(ctx, iob, n) in
  hs + (_u & 0);

effect(mmap, read)
fn hash_fd(fd:int, ctx:int, iob:int, hs:int) -> int =
  let _in = s256_init(ctx) in
  let h0 = wr64le(wr64le(wr64le(wr64le(wr64le(hs + (_in & 0), 0, fd), 8, ctx), 16, iob), 24, 0), 32, 0) in
  let hf = iterate(hash_read_step, 65536, h0) in
  (rd64le(hf, 32) != 0) ? (0 - 1) :
  let _fn = s256_final_hex(ctx + (_in & 0)) in
  (_fn & 0);

effect(mmap, openat, read, close)
fn hash_path(path:int, ctx:int, iob:int, hs:int) -> int =
  (is_dash(path) != 0) ? hash_fd(0, ctx, iob, hs) :
  let fd = fx_open_nf(path) in
  (fd < 0) ? (0 - 1) :
  let rc = hash_fd(fd, ctx, iob, hs) in
  let _c = fx_close(fd) in
  rc + (_c & 0);

effect(mmap, openat, read, write, close)
fn print_hash(path:int, ctx:int, iob:int, hs:int, scr:int) -> int =
  let rc = hash_path(path, ctx, iob, hs) in
  (rc != 0) ? 1 :
  let pl = cstr_len(path, scr) in
  let _w1 = fx_write(1, ctx + 240, 64) in
  let _w2 = sys_write(1, "  ", 2) in
  let _w3 = fx_write(1, path, pl) in
  let _w4 = sys_write(1, "\n", 1) in
  (_w1 + _w2 + _w3 + _w4) & 0;

// check_file state at cs:
//   0=fd, 8=used, 16=rc, 24=lines, 32=quiet, 40=line_buf, 48=ctx, 56=iob, 64=hs, 72=scr, 80=done, 88=start, 96=n
fn copy_shift_step(cs:int, i:int) -> int =
  let lb = rd64le(cs, 40) in
  let st = rd64le(cs, 88) in
  let x = wr_b(lb, i, ub(lb, st + i)) in
  (x >= 0) ? cs : cs;

effect(mmap, openat, read, write, close)
fn check_one_line(cs:int, start:int, end:int) -> int =
  let lb = rd64le(cs, 40) in
  let ln = end - start in
  (ln < 66) ? cs :
  (ub(lb, start + 64) != 32) ? cs :
  let sp = ub(lb, start + 65) in
  (sp != 32 && sp != 42) ? cs :
  let _n1 = wr_b(lb, end, 0) in
  let _n2 = wr_b(lb + (_n1 & 0), start + 64, 0) in
  let target = lb + start + 66 + (_n2 & 0) in
  let ctx = rd64le(cs, 48) in
  let iob = rd64le(cs, 56) in
  let hs = rd64le(cs, 64) in
  let scr = rd64le(cs, 72) in
  let quiet = rd64le(cs, 32) in
  let cs1 = wr64le(cs, 24, rd64le(cs, 24) + 1) in
  let hrc = hash_path(target, ctx, iob, hs) in
  let eq = (hrc == 0) ? mem_eq(ctx + 240, lb + start, 64, scr) : 0 in
  let tl = cstr_len(target, scr) in
  (eq == 0) ?
    (let cs2 = wr64le(cs1, 16, 1) in
     let _w = (quiet == 0) ?
       (let _a = fx_write(1, target, tl) in
        let _b = sys_write(1, ": FAILED\n", 9) in
        (_a + _b) & 0) : 0 in
     cs2 + (_w & 0)) :
    (let _w = (quiet == 0) ?
       (let _a = fx_write(1, target, tl) in
        let _b = sys_write(1, ": OK\n", 5) in
        (_a + _b) & 0) : 0 in
     cs1 + (_w & 0));

effect(mmap, openat, read, write, close)
fn scan_lines_step(cs:int, i:int) -> int =
  let lb = rd64le(cs, 40) in
  let used = rd64le(cs, 8) in
  let n = rd64le(cs, 96) in
  (i >= used) ? cs :
  let c = ub(lb, i) in
  (c == 10 || (n == 0 && i == used - 1)) ?
    (let end = (c == 10) ? i : (i + 1) in
     let start = rd64le(cs, 88) in
     let cs1 = (end > start) ? check_one_line(cs, start, end) : cs in
     wr64le(cs1, 88, i + 1)) :
    cs;

effect(mmap, openat, read, write, close)
fn check_loop_step(cs:int, iter:int) -> int =
  (rd64le(cs, 80) != 0) ? cs :
  let fd = rd64le(cs, 0) in
  let lb = rd64le(cs, 40) in
  let used0 = rd64le(cs, 8) in
  let n = fx_read(fd, lb + used0, 65535 - used0) in
  (n < 0) ? wr64le(wr64le(cs, 16, 1), 80, 1) :
  let used = used0 + n in
  let cs1 = wr64le(wr64le(wr64le(cs, 8, used), 96, n), 88, 0) in
  let cs2 = (used > 0) ? iterate(scan_lines_step, used, cs1) : cs1 in
  let start = rd64le(cs2, 88) in
  let cs3 = (start > 0 && start < used) ?
    (let _sh = iterate(copy_shift_step, used - start, cs2) in
     wr64le(cs2 + (_sh & 0), 8, used - start)) :
    ((start == used) ? wr64le(cs2, 8, 0) : cs2) in
  (n == 0) ? wr64le(cs3, 80, 1) : cs3;

effect(mmap, openat, read, write, close)
fn check_file(sumfile:int, quiet:int, lb:int, ctx:int, iob:int, hs:int, scr:int, cs:int) -> int =
  let isd = is_dash(sumfile) in
  let fd = (isd != 0) ? 0 : fx_open_nf(sumfile) in
  (fd < 0) ? 1 :
  let c0 = wr64le(wr64le(wr64le(wr64le(cs, 0, fd), 8, 0), 16, 0), 24, 0) in
  let c1 = wr64le(wr64le(wr64le(wr64le(c0, 32, quiet), 40, lb), 48, ctx), 56, iob) in
  let c2 = wr64le(wr64le(wr64le(c1, 64, hs), 72, scr), 80, 0) in
  let cf = iterate(check_loop_step, 65536, c2) in
  let _cl = (isd == 0) ? fx_close(fd) : 0 in
  let rc = rd64le(cf, 16) in
  let lines = rd64le(cf, 24) in
  ((rc != 0 || lines == 0) ? 1 : 0) + (_cl & 0);

// Flag parse state at fs: 0=first, 8=check, 16=quiet, 24=done, 32=ac, 40=scr
fn flag_step(fs:int, i:int) -> int =
  (rd64le(fs, 24) != 0) ? fs :
  let first = rd64le(fs, 0) in
  let ac = rd64le(fs, 32) in
  (first >= ac) ? wr64le(fs, 24, 1) :
  let a = cli_argv_ptr(first) in
  (ub(a, 0) != 45 || ub(a, 1) == 0) ? wr64le(fs, 24, 1) :
  let scr = rd64le(fs, 40) in
  (is_c_flag(a, scr) != 0) ? wr64le(wr64le(fs, 8, 1), 0, first + 1) :
  (is_q_flag(a, scr) != 0) ? wr64le(wr64le(fs, 16, 1), 0, first + 1) :
  (is_dd(a) != 0) ? wr64le(wr64le(fs, 0, first + 1), 24, 1) :
  wr64le(fs, 24, 1);

// Arg loop state at as: 0=idx, 8=ac, 16=rc, 24=check, 32=quiet, 40=lb, 48=ctx, 56=iob, 64=hs, 72=scr, 80=cs
effect(mmap, openat, read, write, close)
fn arg_step(as:int, i:int) -> int =
  let idx = rd64le(as, 0) in
  let ac = rd64le(as, 8) in
  (idx >= ac) ? as :
  let p = cli_argv_ptr(idx) in
  let r = (rd64le(as, 24) != 0) ?
    check_file(p, rd64le(as, 32), rd64le(as, 40), rd64le(as, 48), rd64le(as, 56), rd64le(as, 64), rd64le(as, 72), rd64le(as, 80)) :
    print_hash(p, rd64le(as, 48), rd64le(as, 56), rd64le(as, 64), rd64le(as, 72)) in
  let as1 = (r != 0) ? wr64le(as, 16, 1) : as in
  wr64le(as1, 0, idx + 1);

effect(mmap, openat, read, write, close)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(114688) in
  (mem < 0) ? 1 :
  let iob = mem in
  let lb = mem + 32768 in
  let ctx = mem + 98304 in
  let hs = mem + 100352 in
  let cs = mem + 100608 in
  let fs = mem + 100864 in
  let as = mem + 101120 in
  let scr = mem + 101376 in
  let dash = mem + 102400 in
  let _d1 = wr_b(dash, 0, 45) in
  let _d2 = wr_b(dash + (_d1 & 0), 1, 0) in
  let dashp = dash + (_d2 & 0) in
  let f0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(fs, 0, 1), 8, 0), 16, 0), 24, 0), 32, ac), 40, scr) in
  let ff = iterate(flag_step, ac, f0) in
  let first = rd64le(ff, 0) in
  let check = rd64le(ff, 8) in
  let quiet = rd64le(ff, 16) in
  (first >= ac) ?
    ((check != 0) ?
      check_file(dashp, quiet, lb, ctx, iob, hs, scr, cs) :
      print_hash(dashp, ctx, iob, hs, scr)) :
    (let a0 = wr64le(wr64le(wr64le(wr64le(wr64le(as, 0, first), 8, ac), 16, 0), 24, check), 32, quiet) in
     let a1 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(a0, 40, lb), 48, ctx), 56, iob), 64, hs), 72, scr), 80, cs) in
     let af = iterate(arg_step, ac - first, a1) in
     rd64le(af, 16));
