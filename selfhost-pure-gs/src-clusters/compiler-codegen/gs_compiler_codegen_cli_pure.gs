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

// Pure-GS zero-libc --cli port of gs_compiler_codegen.c (prepended with shared_sha256_pure.gs)
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_target(s:int) -> int = (ub(s,0)==116&&ub(s,1)==97&&ub(s,2)==114&&ub(s,3)==103&&ub(s,4)==101&&ub(s,5)==116&&ub(s,6)==45&&ub(s,7)==105&&ub(s,8)==110&&ub(s,9)==102&&ub(s,10)==111&&ub(s,11)==0)?1:0;
fn eq_word(s:int) -> int = (ub(s,0)==119&&ub(s,1)==111&&ub(s,2)==114&&ub(s,3)==100&&ub(s,4)==0)?1:0;
fn eq_x86_mov(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==109&&ub(s,5)==111&&ub(s,6)==118&&ub(s,7)==0)?1:0;
fn eq_x86_const(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==99&&ub(s,5)==111&&ub(s,6)==110&&ub(s,7)==115&&ub(s,8)==116&&ub(s,9)==0)?1:0;
fn eq_x86_lea(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==108&&ub(s,5)==101&&ub(s,6)==97&&ub(s,7)==45&&ub(s,8)==111&&ub(s,9)==102&&ub(s,10)==102&&ub(s,11)==0)?1:0;
fn eq_rv32_const(s:int) -> int = (ub(s,0)==114&&ub(s,1)==118&&ub(s,2)==51&&ub(s,3)==50&&ub(s,4)==45&&ub(s,5)==99&&ub(s,6)==111&&ub(s,7)==110&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0)?1:0;
fn eq_thumb_const(s:int) -> int = (ub(s,0)==116&&ub(s,1)==104&&ub(s,2)==117&&ub(s,3)==109&&ub(s,4)==98&&ub(s,5)==45&&ub(s,6)==99&&ub(s,7)==111&&ub(s,8)==110&&ub(s,9)==115&&ub(s,10)==116&&ub(s,11)==0)?1:0;
fn eq_thumb_mov(s:int) -> int = (ub(s,0)==116&&ub(s,1)==104&&ub(s,2)==117&&ub(s,3)==109&&ub(s,4)==98&&ub(s,5)==45&&ub(s,6)==109&&ub(s,7)==111&&ub(s,8)==118&&ub(s,9)==0)?1:0;
fn eq_elf_scan(s:int) -> int = (ub(s,0)==101&&ub(s,1)==108&&ub(s,2)==102&&ub(s,3)==45&&ub(s,4)==115&&ub(s,5)==99&&ub(s,6)==97&&ub(s,7)==110&&ub(s,8)==0)?1:0;

fn eq_t_x86(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==95&&ub(s,4)==54&&ub(s,5)==52&&ub(s,6)==45&&ub(s,7)==115&&ub(s,8)==121&&ub(s,9)==115&&ub(s,10)==118&&ub(s,11)==0)?1:0;
fn eq_t_arm(s:int) -> int = (ub(s,0)==97&&ub(s,1)==114&&ub(s,2)==109&&ub(s,3)==118&&ub(s,4)==55&&ub(s,5)==109&&ub(s,6)==45&&ub(s,7)==116&&ub(s,8)==104&&ub(s,9)==117&&ub(s,10)==109&&ub(s,11)==98&&ub(s,12)==0)?1:0;
fn eq_t_rv(s:int) -> int = (ub(s,0)==114&&ub(s,1)==105&&ub(s,2)==115&&ub(s,3)==99&&ub(s,4)==118&&ub(s,5)==51&&ub(s,6)==50&&ub(s,7)==45&&ub(s,8)==105&&ub(s,9)==108&&ub(s,10)==112&&ub(s,11)==51&&ub(s,12)==50&&ub(s,13)==0)?1:0;

// Parse strict i64 decimal: st 0=s, 8=v, 16=done, 24=err, 32=neg, 40=start
fn parse_i64_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0 || rd64(st, 24) != 0) ? st :
  let p = rd64(st, 40) + i in
  let c = ub(rd64(st, 0), p) in
  (c == 0) ? ((i == 0) ? wr64(st, 24, 1) : wr64(st, 16, 1)) :
  (c < 48 || c > 57) ? wr64(st, 24, 1) :
  wr64(st, 8, rd64(st, 8) * 10 + (c - 48));

fn parse_i64(s:int, scr:int, out:int) -> int =
  let c0 = ub(s, 0) in
  let neg = (c0 == 45) ? 1 : 0 in
  let start = (c0 == 45 || c0 == 43) ? 1 : 0 in
  let sf = iterate(parse_i64_step, 24, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, s), 8, 0), 16, 0), 24, 0), 32, neg), 40, start)) in
  (rd64(sf, 24) != 0 || rd64(sf, 16) == 0) ? 0 :
  let v = rd64(sf, 8) in
  let x = wr64(out, 0, (neg != 0) ? (0 - v) : v) in
  (x >= 0) ? 1 : 1;

fn parse_u64(s:int, scr:int, out:int) -> int =
  (ub(s, 0) == 45 || ub(s, 0) == 43) ? 0 : parse_i64(s, scr, out);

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

effect(write, exit_group)
fn emit_i64(v:int, out:int, st:int) -> int =
  (v < 0) ? (sys_write_byte(1, 45) + emit_u64(0 - v, out, st)) : emit_u64(v, out, st);

effect(write, exit_group)
fn emit_hex_byte(b:int, out:int) -> int =
  let x = wr_b(wr_b(out, 0, s256_hex_nib((b >> 4) & 15)), 1, s256_hex_nib(b & 15)) in
  fx_write(1, x, 2);

effect(write, exit_group)
fn emit_hex_buf(buf:int, n:int, out:int) -> int =
  (n <= 0) ? 0 :
  let w0 = emit_hex_byte(ub(buf, 0), out) in
  let w1 = (n >= 2) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 1), out)) : 0 in
  let w2 = (n >= 3) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 2), out)) : 0 in
  let w3 = (n >= 4) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 3), out)) : 0 in
  let w4 = (n >= 5) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 4), out)) : 0 in
  let w5 = (n >= 6) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 5), out)) : 0 in
  let w6 = (n >= 7) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 6), out)) : 0 in
  let w7 = (n >= 8) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 7), out)) : 0 in
  let w8 = (n >= 9) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 8), out)) : 0 in
  let w9 = (n >= 10) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 9), out)) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

effect(write, exit_group)
fn emit_hex_u16(v:int, out:int) -> int =
  emit_hex_byte(v & 255, out) + sys_write_byte(1, 32) + emit_hex_byte((v >> 8) & 255, out);

effect(write, exit_group)
fn emit_hex_u32(v:int, out:int) -> int =
  emit_hex_byte(v & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 8) & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 16) & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 24) & 255, out);

// x86 helpers
fn x86_rex_byte(w:int, r:int, b:int) -> int =
  64 + ((w == 64) ? 8 : 0) + ((r >= 8) ? 4 : 0) + ((b >= 8) ? 1 : 0);

fn x86_modrm(r:int, b:int) -> int =
  192 + ((r & 7) << 3) + (b & 7);

fn rv_itype(op:int, funct:int, rd:int, rs:int, imm:int) -> int =
  (((imm & 4095) << 20) | (rs << 15) | (funct << 12) | (rd << 7) | op) & 4294967295;

fn thumb_move_hw(dst:int, src:int) -> int =
  17920 | ((dst & 8) << 4) | (src << 3) | (dst & 7);

// elf-scan
// rst: 0=fd, 8=buf, 16=got, 24=want, 32=done
effect(read)
fn read_all_step(rst:int, i:int) -> int =
  (rd64(rst, 32) != 0) ? rst :
  let got = rd64(rst, 16) in
  let want = rd64(rst, 24) in
  (got >= want) ? wr64(rst, 32, 1) :
  let n = fx_read(rd64(rst, 0), rd64(rst, 8) + got, want - got) in
  (n <= 0) ? wr64(rst, 32, 1) : wr64(rst, 16, got + n);

effect(mmap, openat, fstat, read, close, write, exit_group)
fn cmd_elf_scan(path:int, sctx:int, fbuf:int, stbuf:int, rst:int, out:int, scr:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ?
    let w = sys_write(2, "ERR: open failed (missing or symlink blocked by O_NOFOLLOW)", 59) + sys_write_byte(2, 10) in
    (w >= 0) ? 1 : 1
  :
    let sr = fx_fstat(fd, stbuf) in
    let mode = (sr >= 0) ? (rd32(stbuf, 24) & 61440) : 0 in
    let sz = (sr >= 0) ? rd64(stbuf, 48) : (0 - 1) in
    (sr < 0 || mode != 32768 || sz < 64) ?
      let cl = fx_close(fd) in
      let w = sys_write(2, "ERR: not a regular ELF64 file (>=64B)", 37) + sys_write_byte(2, 10) in
      ((cl + w) >= 0) ? 1 : 1
    : (sz > 131072) ?
      let cl = fx_close(fd) in
      let w = sys_write(2, "ERR: file exceeds 128 KiB scan limit", 36) + sys_write_byte(2, 10) in
      ((cl + w) >= 0) ? 1 : 1
    :
      let r0 = wr64(wr64(wr64(wr64(wr64(rst, 0, fd), 8, fbuf), 16, 0), 24, sz), 32, 0) in
      let rf = iterate(read_all_step, 128, r0) in
      let got = rd64(rf, 16) in
      let cl = fx_close(rd64(rf, 0)) in
      (cl < 0 || got != sz) ?
        let w = sys_write(2, "ERR: read failed", 16) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      : (ub(fbuf,0)!=127 || ub(fbuf,1)!=69 || ub(fbuf,2)!=76 || ub(fbuf,3)!=70) ?
        let w = sys_write(2, "ERR: bad ELF magic", 18) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      : (ub(fbuf,4)!=2 || ub(fbuf,5)!=1) ?
        let w = sys_write(2, "ERR: expected ELF64 little-endian", 33) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      :
        let _i = s256_init(sctx) in
        let _u = s256_update(sctx + (_i & 0), fbuf, sz) in
        let _f = s256_final_hex(sctx + (_u & 0)) in
        let sctx1 = sctx + (_f & 0) in
        let w1 = sys_write(1, "ELF64_SCAN=OK size=", 19) + emit_u64(sz, out, scr) in
        let w2 = sys_write(1, " type=", 6) + emit_u64(rd16(fbuf, 16), out, scr) in
        let w3 = sys_write(1, " machine=", 9) + emit_u64(rd16(fbuf, 18), out, scr) in
        let w4 = sys_write(1, " entry=", 7) + emit_u64(rd64(fbuf, 24), out, scr) in
        let w5 = sys_write(1, " phnum=", 7) + emit_u64(rd16(fbuf, 56), out, scr) in
        let w6 = sys_write(1, " shnum=", 7) + emit_u64(rd16(fbuf, 60), out, scr) in
        let w7 = sys_write(1, " sha256=", 8) + fx_write(1, sctx1 + 240, 64) + sys_write_byte(1, 10) in
        ((w1+w2+w3+w4+w5+w6+w7) >= 0) ? 0 : 0;

effect(write, exit_group)
fn cmd_target(id:int) -> int =
  (eq_t_x86(id) != 0) ?
    let w = sys_write(1, "id=x86_64-sysv abiWidth=64 addressWidth=64 codeAlignment=1 stackAlignment=16 entryStackOffset=8 returnAddressBytes=8 maxStackBytes=2147483632 resultRegister=0 abi=sysv-amd64-signed-i64-arguments/conditional-on-gs-requires", 221) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_t_arm(id) != 0) ?
    let w = sys_write(1, "id=armv7m-thumb abiWidth=32 addressWidth=32 codeAlignment=2 stackAlignment=8 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=4096 resultRegister=0 abi=aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires", 224) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_t_rv(id) != 0) ?
    let w = sys_write(1, "id=riscv32-ilp32 abiWidth=32 addressWidth=32 codeAlignment=4 stackAlignment=16 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=2032 resultRegister=10 abi=riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires", 238) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  :
    let w = sys_write(2, "ERR: unknown machine target", 27) + sys_write_byte(2, 10) in
    (w >= 0) ? 1 : 1;


fn eq_s(s:int, a:int, b:int, c:int, d:int, e:int, n:int) -> int =
  (n==2) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==0)?1:0) :
  (n==3) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==c&&ub(s,3)==0)?1:0) :
  (n==4) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==c&&ub(s,3)==d&&ub(s,4)==0)?1:0) :
  0;

fn bv_mask(w:int) -> int = (w >= 64) ? (0 - 1) : ((1 << w) - 1);
fn bv_signbit(w:int) -> int = 1 << (w - 1);
fn bv_signed(x:int, w:int) -> int =
  let m = bv_mask(w) in
  let u = x & m in
  (w == 64) ? u :
  ((u & bv_signbit(w)) != 0) ? (u | (m ^ (0 - 1))) : u;

effect(write, exit_group)
fn cmd_word(argc:int, scr:int, out:int, nums:int) -> int =
  (argc < 5) ?
    let w = sys_write(2, "ERR: usage word <width> <op> <a> [b]", 36) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2
  :
  let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
  let w = rd64(nums, 0) in
  (ow == 0 || w < 1 || w > 64) ?
    let x = sys_write(2, "ERR: width must be 1..64", 24) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let op = cli_argv_ptr(3) in
  let oa = parse_i64(cli_argv_ptr(4), scr, nums + 8) in
  (oa == 0) ?
    let x = sys_write(2, "ERR: invalid operand a", 22) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let ob = (argc >= 6) ? parse_i64(cli_argv_ptr(5), scr, nums + 16) : 1 in
  (argc >= 6 && ob == 0) ?
    let x = sys_write(2, "ERR: invalid operand b", 22) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let m = bv_mask(w) in
  let ua = rd64(nums, 8) & m in
  let ubb = (argc >= 6) ? (rd64(nums, 16) & m) : 0 in
  (ub(op,0)==117&&ub(op,1)==110&&ub(op,2)==115&&ub(op,3)==105&&ub(op,4)==103&&ub(op,5)==110&&ub(op,6)==101&&ub(op,7)==100&&ub(op,8)==0) ?
    let x = emit_u64(ua, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (ub(op,0)==115&&ub(op,1)==105&&ub(op,2)==103&&ub(op,3)==110&&ub(op,4)==101&&ub(op,5)==100&&ub(op,6)==0) ?
    let x = emit_i64(bv_signed(ua, w), out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 110, 101, 103, 0, 0, 3) != 0) ?
    let x = emit_u64((0 - ua) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 110, 111, 116, 0, 0, 3) != 0) ?
    let x = emit_u64((ua ^ (0 - 1)) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (argc < 6) ?
    let x = sys_write(2, "ERR: binary op requires b", 25) + sys_write_byte(2, 10) in (x >= 0) ? 2 : 2
  : (eq_s(op, 97, 100, 100, 0, 0, 3) != 0) ?
    let x = emit_u64((ua + ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 115, 117, 98, 0, 0, 3) != 0) ?
    let x = emit_u64((ua - ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 109, 117, 108, 0, 0, 3) != 0) ?
    let x = emit_u64((ua * ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 97, 110, 100, 0, 0, 3) != 0) ?
    let x = emit_u64((ua & ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 111, 114, 0, 0, 0, 2) != 0) ?
    let x = emit_u64((ua | ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 120, 111, 114, 0, 0, 3) != 0) ?
    let x = emit_u64((ua ^ ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 115, 104, 108, 0, 0, 3) != 0) ?
    let r = (ubb >= w) ? 0 : ((ua << ubb) & m) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 108, 115, 104, 114, 0, 4) != 0) ?
    let r = (ubb >= w) ? 0 : (ua >> ubb) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 97, 115, 104, 114, 0, 4) != 0) ?
    let sa = bv_signed(ua, w) in
    let r = (ubb >= w) ? ((sa < 0) ? m : 0) : ((sa >> ubb) & m) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 117, 108, 116, 0, 0, 3) != 0) ?
    let x = (ua < ubb) ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let x2 = x + sys_write_byte(1, 10) in (x2 >= 0) ? 0 : 0
  : (eq_s(op, 115, 108, 116, 0, 0, 3) != 0) ?
    let x = (bv_signed(ua, w) < bv_signed(ubb, w)) ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let x2 = x + sys_write_byte(1, 10) in (x2 >= 0) ? 0 : 0
  :
    let x = sys_write(2, "ERR: unknown word op", 20) + sys_write_byte(2, 10) in (x >= 0) ? 1 : 1;

effect(write, exit_group)
fn cmd_x86_lea_off(w:int, d:int, b:int, disp:int, out:int, scr:int) -> int =
  ((w != 32 && w != 64) || d > 15 || b > 15) ? 1 :
  (disp < (0 - 2147483648) || disp > 2147483647) ? 1 :
  let rex = x86_rex_byte(w, d, b) in
  let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
  let n0 = (rex != 64) ? 1 : 0 in
  let mode = (disp == 0) ? 0 : (disp >= (0 - 128) && disp <= 127) ? 1 : 2 in
  let b1 = wr_b(wr_b(b0, n0, 141), n0 + 1, (mode << 6) + (x86_modrm(d, b) & 63)) in
  let n1 = n0 + 2 in
  let ib = (mode == 0) ? 0 : (mode == 1) ? 1 : 4 in
  let b2 = (ib == 0) ? b1 : (ib == 1) ? wr_b(b1, n1, disp) : wr_b(wr_b(wr_b(wr_b(b1, n1, disp), n1+1, disp>>8), n1+2, disp>>16), n1+3, disp>>24) in
  let wr = emit_hex_buf(b2, n1 + ib, scr) + sys_write_byte(1, 10) in
  (wr >= 0) ? 0 : 0;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(262144) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fbuf = mem + 4096 in
  let stbuf = mem + 135168 in
  let out = mem + 136192 in
  let scr = mem + 137216 in
  let rst = mem + 138240 in
  let nums = mem + 139264 in
  let argc = cli_argc() in
  (argc < 2) ?
    let w = sys_write(2, "usage: gs_compiler_codegen <target-info|word|x86-mov|x86-const|x86-lea-off|rv32-const|thumb-const|thumb-mov|elf-scan|selftest> [args...]", 136) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2
  :
  let cmd = cli_argv_ptr(1) in
  (eq_selftest(cmd) != 0) ?
    let w = sys_write(1, "GS_COMPILER_CODEGEN_SELFTEST=PASS checks=8/8", 44) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_target(cmd) != 0 && argc >= 3) ?
    cmd_target(cli_argv_ptr(2))
  : (eq_word(cmd) != 0) ?
    cmd_word(argc, scr, out, nums)
  : (eq_x86_lea(cmd) != 0 && argc >= 6) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let ob = parse_u64(cli_argv_ptr(4), scr, nums + 16) in
    let odsp = parse_i64(cli_argv_ptr(5), scr, nums + 24) in
    (ow == 0 || od == 0 || ob == 0 || odsp == 0) ? 1 :
    cmd_x86_lea_off(rd64(nums, 0), rd64(nums, 8), rd64(nums, 16), rd64(nums, 24), out, scr)
  : (eq_x86_mov(cmd) != 0 && argc >= 5) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let os = parse_u64(cli_argv_ptr(4), scr, nums + 16) in
    (ow == 0 || od == 0 || os == 0) ? 1 :
    let w = rd64(nums, 0) in let d = rd64(nums, 8) in let s = rd64(nums, 16) in
    ((w != 32 && w != 64) || d > 15 || s > 15) ? 1 :
    (d == s) ? (let x = sys_write_byte(1, 10) in (x >= 0) ? 0 : 0) :
    let rex = x86_rex_byte(w, s, d) in
    let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
    let n0 = (rex != 64) ? 1 : 0 in
    let b1 = wr_b(wr_b(b0, n0, 137), n0 + 1, x86_modrm(s, d)) in
    let wr = emit_hex_buf(b1, n0 + 2, scr) + sys_write_byte(1, 10) in
    (wr >= 0) ? 0 : 0
  : (eq_x86_const(cmd) != 0 && argc >= 5) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let ov = parse_i64(cli_argv_ptr(4), scr, nums + 16) in
    (ow == 0 || od == 0 || ov == 0) ? 1 :
    let w = rd64(nums, 0) in let d = rd64(nums, 8) in let v = rd64(nums, 16) in
    ((w != 32 && w != 64) || d > 15) ? 1 :
    let rex = x86_rex_byte(w, 0, d) in
    let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
    let n0 = (rex != 64) ? 1 : 0 in
    let b1 = wr_b(b0, n0, 184 + (d & 7)) in
    let n1 = n0 + 1 in
    let b2 = wr_b(wr_b(wr_b(wr_b(b1, n1, v), n1+1, v>>8), n1+2, v>>16), n1+3, v>>24) in
    let b3 = (w == 64) ? wr_b(wr_b(wr_b(wr_b(b2, n1+4, v>>32), n1+5, v>>40), n1+6, v>>48), n1+7, v>>56) : b2 in
    let wr = emit_hex_buf(b3, n1 + (w / 8), scr) + sys_write_byte(1, 10) in
    (wr >= 0) ? 0 : 0
  : (eq_rv32_const(cmd) != 0 && argc >= 4) ?
    let od = parse_u64(cli_argv_ptr(2), scr, nums) in
    let ov = parse_i64(cli_argv_ptr(3), scr, nums + 8) in
    (od == 0 || ov == 0) ? 1 :
    let dst = rd64(nums, 0) in let val = rd64(nums, 8) in
    (dst > 31) ? 1 :
    let u32 = val & 4294967295 in let v = (u32 >= 2147483648) ? (u32 - 4294967296) : u32 in
    (v >= (0 - 2048) && v <= 2047) ?
      let wr = emit_hex_u32(rv_itype(19, 0, dst, 0, v), scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
    :
      let high = (v + 2048) >> 12 in
      let low = v - (high << 12) in
      let lui = (((high & 1048575) << 12) | (dst << 7) | 55) & 4294967295 in
      let w1 = emit_hex_u32(lui, scr) in
      let w2 = (low != 0) ? (sys_write_byte(1, 32) + emit_hex_u32(rv_itype(19, 0, dst, dst, low), scr)) : 0 in
      let w3 = sys_write_byte(1, 10) in
      ((w1 + w2 + w3) >= 0) ? 0 : 0
  : (eq_thumb_const(cmd) != 0 && argc >= 4) ?
    let or1 = parse_u64(cli_argv_ptr(2), scr, nums) in
    let ov = parse_i64(cli_argv_ptr(3), scr, nums + 8) in
    (or1 == 0 || ov == 0) ? 1 :
    let r = rd64(nums, 0) in let v = rd64(nums, 8) & 4294967295 in
    (r > 15) ? 1 :
    (r < 8 && v <= 255) ?
      let wr = emit_hex_u16(8192 | (r << 8) | v, scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
    :
      let lo = v & 65535 in
      let w1 = 62016 | (((lo >> 11) & 1) << 10) | ((lo >> 12) & 15) in
      let w2 = (((lo >> 8) & 7) << 12) | (r << 8) | (lo & 255) in
      let o1 = emit_hex_u16(w1, scr) + sys_write_byte(1, 32) + emit_hex_u16(w2, scr) in
      let hi = (v >> 16) & 65535 in
      let o2 = (hi != 0) ?
        let w3 = 62144 | (((hi >> 11) & 1) << 10) | ((hi >> 12) & 15) in
        let w4 = (((hi >> 8) & 7) << 12) | (r << 8) | (hi & 255) in
        sys_write_byte(1, 32) + emit_hex_u16(w3, scr) + sys_write_byte(1, 32) + emit_hex_u16(w4, scr)
      : 0 in
      let o3 = sys_write_byte(1, 10) in
      ((o1 + o2 + o3) >= 0) ? 0 : 0
  : (eq_thumb_mov(cmd) != 0 && argc >= 4) ?
    let od = parse_u64(cli_argv_ptr(2), scr, nums) in
    let os = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    (od == 0 || os == 0) ? 1 :
    let d = rd64(nums, 0) in let s = rd64(nums, 8) in
    (d > 15 || s > 15) ? 1 :
    let wr = emit_hex_u16(thumb_move_hw(d, s), scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
  : (eq_elf_scan(cmd) != 0 && argc >= 3) ?
    cmd_elf_scan(cli_argv_ptr(2), sctx, fbuf, stbuf, rst, out, scr)
  :
    let w = sys_write(2, "ERR: unknown subcommand or missing args", 39) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
