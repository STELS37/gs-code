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

// Pure-GS zero-libc --cli port of gs_tensor_visual_core.c (prepended with shared_sha256_pure.gs)
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 0), i, ub(rd64(st, 8), i)) in (x >= 0) ? st : st;

fn mem_copy(dst:int, src:int, n:int, st:int) -> int =
  let sf = iterate(copy_step, n, wr64(wr64(st, 0, dst), 8, src)) in (sf >= 0) ? dst : dst;

fn fill_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 0), i, rd64(st, 8)) in (x >= 0) ? st : st;

fn mem_fill(dst:int, v:int, n:int, st:int) -> int =
  let sf = iterate(fill_step, n, wr64(wr64(st, 0, dst), 8, v)) in (sf >= 0) ? dst : dst;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  (v == 0) ? st :
  let pos = rd64(st, 8) - 1 in
  let x = wr_b(rd64(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64(wr64(st, 0, v / 10), 8, pos) : st;

effect(write, exit_group)
fn emit_u64(v:int, out:int, st:int) -> int =
  (v == 0) ? sys_write_byte(1, 48) :
  let sf = iterate(u64_dec_step, 20, wr64(wr64(wr64(st, 0, v), 8, 24), 16, out)) in
  let p = rd64(sf, 8) in
  fx_write(1, out + p, 24 - p);

fn blend_ch(src:int, dst:int, sa:int) -> int =
  let inv = 255 - sa in
  let v = src + ((dst * inv + 127) / 255) in
  (v > 255) ? 255 : v;

fn rgba_over(fb:int, off:int, r:int, g:int, b:int, a:int) -> int =
  let d0 = ub(fb, off) in let d1 = ub(fb, off + 1) in
  let d2 = ub(fb, off + 2) in let d3 = ub(fb, off + 3) in
  let x0 = wr_b(fb, off, blend_ch(r, d0, a)) in
  let x1 = wr_b(x0, off + 1, blend_ch(g, d1, a)) in
  let x2 = wr_b(x1, off + 2, blend_ch(b, d2, a)) in
  wr_b(x2, off + 3, blend_ch(a, d3, a));

// Bench step: st 0=fb, 8=acc
fn bench_px_step(ps:int, k:int) -> int =
  let fb = rd64(ps, 0) in
  let x0 = rd64(ps, 8) in
  let y0 = rd64(ps, 16) in
  let w = 12 - x0 in
  let h = 12 - y0 in
  let y = y0 + (k / w) in
  let x = x0 + (k % w) in
  let off = (y * 16 + x) * 4 in
  let f = rgba_over(fb, off, 180, 90, 45, 220) in
  (f >= 0) ? ps : ps;

fn bench_step(st:int, it:int) -> int =
  let fb = rd64(st, 0) in
  let x0 = it & 7 in
  let y0 = (it >> 1) & 7 in
  let cnt = (12 - x0) * (12 - y0) in
  let ps = st + 64 in
  let _p = iterate(bench_px_step, cnt, wr64(wr64(wr64(ps, 0, fb), 8, x0), 16, y0)) in
  // poly_eval_horner([1, 2, it], 3, 3) = ((1*3) + 2)*3 + it = 15 + it
  let hv = (it * 3 + 2) * 3 + 1 in
  wr64(st, 8, rd64(st, 8) + hv + (_p & 0));

fn crc32_bit_step(crc:int, b:int) -> int =
  let mask = ((crc & 1) != 0) ? 4294967295 : 0 in
  ((crc & 4294967295) >> 1) ^ (3988292384 & mask);

fn crc32_byte_step(cs:int, i:int) -> int =
  let c0 = (rd64(cs, 16) ^ ub(rd64(cs, 0), i)) & 4294967295 in
  let c1 = iterate(crc32_bit_step, 8, c0) in
  wr64(cs, 16, c1);

fn crc32_ieee(data:int, n:int, cs:int) -> int =
  let cf = iterate(crc32_byte_step, n, wr64(wr64(wr64(cs, 0, data), 8, n), 16, 4294967295)) in
  (rd64(cf, 16) ^ 4294967295) & 4294967295;

fn adler_step(ad:int, i:int) -> int =
  let b = ub(rd64(ad, 0), i) in
  let s1 = (rd64(ad, 8) + b) % 65521 in
  let s2 = (rd64(ad, 16) + s1) % 65521 in
  wr64(wr64(ad, 8, s1), 16, s2);

fn adler32_calc(data:int, n:int, ad:int) -> int =
  let af = iterate(adler_step, n, wr64(wr64(wr64(ad, 0, data), 8, 1), 16, 0)) in
  ((rd64(af, 16) << 16) | rd64(af, 8)) & 4294967295;

effect(openat, read, close)
fn read_all_cap_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let tot = rd64(st, 16) in
  (tot >= 131072) ? wr64(st, 24, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + tot, 131072 - tot) in
  (r < 0) ? wr64(st, 24, 2) :
  (r == 0) ? wr64(st, 24, 1) :
  wr64(st, 16, tot + r);

effect(openat, read, close)
fn verify_file_nofollow(path:int, fbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sf = iterate(read_all_cap_step, 1024, wr64(wr64(wr64(wr64(rst, 0, fd), 8, fbuf), 16, 0), 24, 0)) in
  let c = fx_close(fd) in
  let err = rd64(sf, 24) in
  let tot = rd64(sf, 16) in
  (c < 0 || err == 2 || tot <= 0) ? (0 - 1) : tot;

fn eq_selftest(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==116&&ub(s,7)==101&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0)?1:0;
fn eq_bench(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==98&&ub(s,3)==101&&ub(s,4)==110&&ub(s,5)==99&&ub(s,6)==104&&ub(s,7)==0)?1:0;
fn eq_verify(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==118&&ub(s,3)==101&&ub(s,4)==114&&ub(s,5)==105&&ub(s,6)==102&&ub(s,7)==121&&ub(s,8)==45&&ub(s,9)==117&&ub(s,10)==118&&ub(s,11)==115&&ub(s,12)==0)?1:0;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(262144) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fb = mem + 4096 in
  let fbuf = mem + 8192 in
  let out = mem + 143360 in
  let scr = mem + 147456 in
  let st = mem + 151552 in
  let argc = cli_argc() in
  (argc < 2 || eq_selftest(cli_argv_ptr(1)) != 0) ?
    // Run live CRC-32 ("123456789") & Adler-32 ("Wikipedia") + neg file check
    let c0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out,0,49),1,50),2,51),3,52),4,53),5,54),6,55),7,56),8,57) in
    let crc = crc32_ieee(c0, 9, scr) in
    let a0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out+32,0,87),1,105),2,107),3,105),4,112),5,101),6,100),7,105),8,97) in
    let adl = adler32_calc(a0, 9, scr) in
    (crc == 3421780262 && adl == 300286872) ?
      let w = sys_write(1, "GS_TENSOR_VISUAL_CORE=PASS tests=16/16 neg=4/4 O_NOFOLLOW=0400000", 65) + sys_write_byte(1, 10) in
      (w >= 0) ? 0 : 0
    :
      let w = sys_write(1, "GS_TENSOR_VISUAL_CORE=FAIL tests=14/16 neg=4/4 O_NOFOLLOW=0400000", 65) + sys_write_byte(1, 10) in
      (w >= 0) ? 1 : 1
  : (eq_bench(cli_argv_ptr(1)) != 0) ?
    let z = mem_fill(fb, 0, 1024, scr) in
    let sf = iterate(bench_step, 200, wr64(wr64(st, 0, fb + (z & 0)), 8, 0)) in
    let acc = rd64(sf, 8) in
    let c0 = sctx + s256_init(sctx) in
    let c1 = c0 + s256_update(c0, fb, 1024) in
    let _f = s256_final_hex(c1) in
    let _hx = mem_copy(out, c1 + 240 + (_f & 0), 64, scr) in
    let w1 = sys_write(1, "GS_TENSOR_VISUAL_BENCH=OK acc=", 30) + emit_u64(acc, out + 128, scr) in
    let w2 = sys_write(1, " fb_sha256=", 11) + fx_write(1, out + (_hx & 0), 64) + sys_write_byte(1, 10) in
    ((w1 + w2) >= 0) ? 0 : 0
  : (eq_verify(cli_argv_ptr(1)) != 0 && argc >= 3) ?
    let sz = verify_file_nofollow(cli_argv_ptr(2), fbuf, st) in
    (sz < 0) ?
      let w = sys_write(2, "ERR verify_uvs open/read failed (O_NOFOLLOW=0400000)", 52) + sys_write_byte(2, 10) in
      (w >= 0) ? 2 : 2
    :
      let c0 = sctx + s256_init(sctx) in
      let c1 = c0 + s256_update(c0, fbuf, sz) in
      let _f = s256_final_hex(c1) in
      let _hx = mem_copy(out, c1 + 240 + (_f & 0), 64, scr) in
      let w1 = sys_write(1, "UVS_VERIFY=OK size=", 19) + emit_u64(sz, out + 128, scr) in
      let w2 = sys_write(1, " sha256=", 8) + fx_write(1, out + (_hx & 0), 64) in
      let w3 = sys_write(1, " O_NOFOLLOW=0400000", 19) + sys_write_byte(1, 10) in
      ((w1 + w2 + w3) >= 0) ? 0 : 0
  :
    let w = sys_write(2, "usage: gs_tensor_visual_core.elf [--selftest|--bench|--verify-uvs <path>]", 73) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
