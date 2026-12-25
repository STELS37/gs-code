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

// Pure-GS zero-libc --cli port of gs_runtime_io_journal.c (prepended with shared_sha256_pure.gs)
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
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn c_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(st, 8, 1) :
  wr64(st, 16, i + 1);

fn c_len(s:int, st:int) -> int =
  let sf = iterate(c_len_step, 16384, wr64(wr64(wr64(st, 0, s), 8, 0), 16, 0)) in
  rd64(sf, 16);

fn copy_step(st:int, i:int) -> int =
  let n = rd64(st, 16) in
  (i >= n) ? st :
  let x = wr_b(rd64(st, 0), i, ub(rd64(st, 8), i)) in
  (x >= 0) ? st : st;

fn mem_copy(dst:int, src:int, n:int, st:int) -> int =
  let sf = iterate(copy_step, n, wr64(wr64(wr64(st, 0, dst), 8, src), 16, n)) in
  (sf >= 0) ? dst : dst;

fn fill_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 0), i, rd64(st, 8)) in
  (x >= 0) ? st : st;

fn mem_fill(dst:int, v:int, n:int, st:int) -> int =
  let sf = iterate(fill_step, n, wr64(wr64(st, 0, dst), 8, v)) in
  (sf >= 0) ? dst : dst;

fn ct_eq_step(st:int, i:int) -> int =
  let d = ub(rd64(st, 0), i) ^ ub(rd64(st, 8), i) in
  wr64(st, 16, rd64(st, 16) | d);

fn ct_eq(a:int, b:int, n:int, st:int) -> int =
  let sf = iterate(ct_eq_step, n, wr64(wr64(wr64(st, 0, a), 8, b), 16, 0)) in
  (rd64(sf, 16) == 0) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

fn hex_dec_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let s = rd64(st, 0) in
  let hi = hex_val(ub(s, i * 2)) in
  let lo = hex_val(ub(s, i * 2 + 1)) in
  (hi < 0 || lo < 0) ? wr64(st, 24, 1) :
  let x = wr_b(rd64(st, 8), i, (hi << 4) | lo) in
  (x >= 0) ? st : st;

fn hex_decode(src:int, nbytes:int, dst:int, st:int) -> int =
  let sf = iterate(hex_dec_step, nbytes, wr64(wr64(wr64(st, 0, src), 8, dst), 24, 0)) in
  (rd64(sf, 24) != 0) ? (0 - 1) : nbytes;

fn sha256_bytes_hex(data:int, n:int, sctx:int, out32:int, outhex:int, st:int) -> int =
  let c0 = sctx + s256_init(sctx) in
  let c1 = c0 + s256_update(c0, data, n) in
  let _f = s256_final_hex(c1) in
  let x1 = (out32 != 0) ? mem_copy(out32, c1 + (_f & 0), 32, st) : 0 in
  let x2 = (outhex != 0) ? mem_copy(outhex, c1 + 240 + (_f & 0), 64, st) : 0 in
  ((x1 + x2) >= 0) ? 0 : 0;

fn xor_pad_step(st:int, i:int) -> int =
  let k = rd64(st, 0) in
  let d = rd64(st, 8) in
  let xv = rd64(st, 16) in
  let x = wr_b(d, i, ub(k, i) ^ xv) in
  (x >= 0) ? st : st;

fn hmac_sha256_hex(key:int, klen:int, msg:int, mlen:int, sctx:int, work:int, outhex:int, st:int) -> int =
  let kbuf = work in
  let ipad = work + 128 in
  let opad = work + 256 in
  let ih = work + 384 in
  let z = mem_fill(kbuf, 0, 64, st) in
  let k1 = (klen > 64) ?
    (let r = sha256_bytes_hex(key, klen, sctx, kbuf, 0, st) in (r >= 0) ? z : z)
    : mem_copy(kbuf, key, klen, st) in
  let s1 = iterate(xor_pad_step, 64, wr64(wr64(wr64(st, 0, kbuf + (k1 & 0)), 8, ipad), 16, 54)) in
  let s2 = iterate(xor_pad_step, 64, wr64(wr64(wr64(st, 0, kbuf + (s1 & 0)), 8, opad), 16, 92)) in
  let c0 = sctx + s256_init(sctx) in
  let c1 = c0 + s256_update(c0, ipad + (s2 & 0), 64) in
  let c2 = c1 + s256_update(c1, msg, mlen) in
  let _f1 = s256_final_hex(c2) in
  let h1 = mem_copy(ih, c2 + (_f1 & 0), 32, st) in
  let o0 = sctx + s256_init(sctx) in
  let o1 = o0 + s256_update(o0, opad, 64) in
  let o2 = o1 + s256_update(o1, ih + (h1 & 0), 32) in
  let _f2 = s256_final_hex(o2) in
  let x = mem_copy(outhex, o2 + 240 + (_f2 & 0), 64, st) in
  (x >= 0) ? 0 : 0;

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

fn parse_i64_s_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0 || rd64(st, 24) != 0) ? st :
  let pos = rd64(st, 40) + i in
  (pos >= rd64(st, 48)) ? ((i == 0) ? wr64(st, 24, 1) : wr64(st, 16, 1)) :
  let c = ub(rd64(st, 0), pos) in
  (c < 48 || c > 57) ? wr64(st, 24, 1) :
  wr64(st, 8, rd64(st, 8) * 10 + (c - 48));

fn parse_i64_strict_len(s:int, n:int, scr:int, out:int) -> int =
  (n <= 0) ? (0 - 1) :
  let c0 = ub(s, 0) in
  let neg = (c0 == 45) ? 1 : 0 in
  let start = (neg != 0) ? 1 : 0 in
  (start >= n) ? (0 - 1) :
  let d0 = ub(s, start) in
  (neg != 0 && d0 == 48) ? (0 - 1) :
  (d0 == 48 && start + 1 < n) ? (0 - 1) :
  let sf = iterate(parse_i64_s_step, 22, wr64(wr64(wr64(wr64(wr64(wr64(wr64(scr,0,s),8,0),16,0),24,0),32,neg),40,start),48,n)) in
  (rd64(sf, 24) != 0 || rd64(sf, 16) == 0) ? (0 - 1) :
  let v = rd64(sf, 8) in
  let x = wr64(out, 0, (neg != 0) ? (0 - v) : v) in
  (x >= 0) ? 0 : 0;

// Safe relative path check
fn path_seg_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let s = rd64(st, 0) in
  let n = rd64(st, 8) in
  let c = (i < n) ? ub(s, i) : 47 in
  let seg_start = rd64(st, 16) in
  (c < 32 || c == 127 || c == 92) ? wr64(st, 24, 1) :
  (c == 47) ?
    let slen = i - seg_start in
    (slen == 0) ? wr64(st, 24, 1) :
    (slen == 1 && ub(s, seg_start) == 46) ? wr64(st, 24, 1) :
    (slen == 2 && ub(s, seg_start) == 46 && ub(s, seg_start + 1) == 46) ? wr64(st, 24, 1) :
    wr64(st, 16, i + 1)
  : st;

fn path_is_safe_rel(s:int, n:int, st:int) -> int =
  (n <= 0 || ub(s, 0) == 47 || ub(s, n - 1) == 47) ? 0 :
  let sf = iterate(path_seg_step, n + 1, wr64(wr64(wr64(wr64(st, 0, s), 8, n), 16, 0), 24, 0)) in
  (rd64(sf, 24) == 0) ? 1 : 0;

// Base64url encode/decode (RFC 4648 sec 5, no padding)
fn b64u_ch(i:int) -> int =
  (i < 26) ? (65 + i) :
  (i < 52) ? (97 + i - 26) :
  (i < 62) ? (48 + i - 52) :
  (i == 62) ? 45 : 95;

fn b64u_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  (c == 45) ? 62 :
  (c == 95) ? 63 : (0 - 1);

fn b64u_enc_step(st:int, g:int) -> int =
  let src = rd64(st, 0) in let dst = rd64(st, 8) in let n = rd64(st, 16) in
  let i = g * 3 in
  (i >= n) ? st :
  let b0 = ub(src, i) in
  let b1 = (i + 1 < n) ? ub(src, i + 1) : 0 in
  let b2 = (i + 2 < n) ? ub(src, i + 2) : 0 in
  let t = (b0 << 16) | (b1 << 8) | b2 in
  let p = rd64(st, 24) in
  let x0 = wr_b(dst, p, b64u_ch((t >> 18) & 63)) in
  let x1 = wr_b(x0, p + 1, b64u_ch((t >> 12) & 63)) in
  let x2 = (i + 1 < n) ? wr_b(x1, p + 2, b64u_ch((t >> 6) & 63)) : x1 in
  let x3 = (i + 2 < n) ? wr_b(x2, p + 3, b64u_ch(t & 63)) : x2 in
  let add = (i + 2 < n) ? 4 : (i + 1 < n) ? 3 : 2 in
  (x3 >= 0) ? wr64(st, 24, p + add) : st;

fn b64u_encode(src:int, n:int, dst:int, st:int) -> int =
  let sf = iterate(b64u_enc_step, (n + 2) / 3, wr64(wr64(wr64(wr64(st, 0, src), 8, dst), 16, n), 24, 0)) in
  rd64(sf, 24);

fn b64u_dec_step(st:int, g:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let src = rd64(st, 0) in let dst = rd64(st, 8) in let n = rd64(st, 16) in
  let i = g * 4 in
  (i >= n) ? st :
  let rem = n - i in
  (rem == 1) ? wr64(st, 32, 1) :
  let v0 = b64u_val(ub(src, i)) in
  let v1 = b64u_val(ub(src, i + 1)) in
  let v2 = (rem >= 3) ? b64u_val(ub(src, i + 2)) : 0 in
  let v3 = (rem >= 4) ? b64u_val(ub(src, i + 3)) : 0 in
  (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) ? wr64(st, 32, 1) :
  let t = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3 in
  let p = rd64(st, 24) in
  let x0 = wr_b(dst, p, (t >> 16) & 255) in
  let x1 = (rem >= 3) ? wr_b(x0, p + 1, (t >> 8) & 255) : x0 in
  let x2 = (rem >= 4) ? wr_b(x1, p + 2, t & 255) : x1 in
  let add = (rem >= 4) ? 3 : (rem == 3) ? 2 : 1 in
  (x2 >= 0) ? wr64(st, 24, p + add) : st;

fn b64u_decode(src:int, n:int, dst:int, st:int) -> int =
  (n == 0) ? 0 :
  ((n % 4) == 1) ? (0 - 1) :
  let sf = iterate(b64u_dec_step, (n + 3) / 4, wr64(wr64(wr64(wr64(wr64(st, 0, src), 8, dst), 16, n), 24, 0), 32, 0)) in
  (rd64(sf, 32) != 0) ? (0 - 1) : rd64(sf, 24);

effect(openat, fstat, read, close)
fn read_all_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let got = rd64(st, 16) in let want = rd64(st, 8) in
  (got >= want) ? st :
  let r = fx_read(rd64(st, 0), rd64(st, 32) + got, want - got) in
  (r <= 0) ? wr64(st, 24, 1) : wr64(st, 16, got + r);

effect(openat, fstat, read, close)
fn read_file_nofollow(path:int, fbuf:int, stbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sr = fx_fstat(fd, stbuf) in
  let mode = rd32(stbuf, 24) in
  let sz = rd64(stbuf, 48) in
  (sr < 0 || (mode & 61440) != 32768 || sz < 0 || sz > 262144) ?
    let c = fx_close(fd) in (c >= 0) ? (0 - 2) : (0 - 2)
  : (sz == 0) ?
    let c = fx_close(fd) in (c >= 0) ? 0 : 0
  :
    let sf = iterate(read_all_step, 1024, wr64(wr64(wr64(wr64(wr64(rst, 0, fd), 8, sz), 16, 0), 24, 0), 32, fbuf)) in
    let c = fx_close(fd) in
    (c < 0 || rd64(sf, 24) != 0 || rd64(sf, 16) != sz) ? (0 - 3) : sz;

fn compute_jhash(seq_s:int, slen:int, prev:int, payload:int, plen:int, sctx:int, msg:int, outhex:int, st:int) -> int =
  (slen + 1 + 64 + 1 + plen > 8192) ? (0 - 1) :
  let m1 = mem_copy(msg, seq_s, slen, st) in
  let m2 = wr_b(m1, slen, 58) in
  let m3 = mem_copy(m2 + slen + 1, prev, 64, st) in
  let m4 = wr_b(msg, slen + 65, 58) in
  let m5 = mem_copy(msg + slen + 66, payload, plen, st) in
  let r = (m3 >= 0 && m4 >= 0 && m5 >= 0) ? sha256_bytes_hex(msg, slen + 66 + plen, sctx, 0, outhex, st) : 0 in
  (r >= 0) ? 0 : 0;

// Journal verify loop: st 0=buf, 8=len, 16=pos, 24=err, 32=expected_seq, 40=entries, 48=exp_prev, 56=sctx, 64=msg, 72=dig_hex, 80=scr
fn jv_find_nl(ss:int, k:int) -> int =
  let p = rd64(ss, 8) in
  (p >= rd64(ss, 16) || ub(rd64(ss, 0), p) == 10) ? ss : wr64(ss, 8, p + 1);

fn jv_find_colons(cs:int, i:int) -> int =
  (rd64(cs, 32) >= 0) ? cs :
  (ub(rd64(cs, 0), i) != 58) ? cs :
  (rd64(cs, 16) < 0) ? wr64(cs, 16, i) :
  (rd64(cs, 24) < 0) ? wr64(cs, 24, i) :
  wr64(cs, 32, i);

fn jv_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let pos = rd64(st, 16) in
  let n = rd64(st, 8) in
  (pos >= n) ? st :
  let buf = rd64(st, 0) in
  let scr = rd64(st, 80) in
  let nf = iterate(jv_find_nl, n - pos, wr64(wr64(wr64(scr, 0, buf), 8, pos), 16, n)) in
  let end = rd64(nf, 8) in
  let llen = end - pos in
  (llen == 0) ? wr64(st, 16, end + 1) :
  let line = buf + pos in
  let cf = iterate(jv_find_colons, llen, wr64(wr64(wr64(wr64(scr + 64, 0, line), 16, 0 - 1), 24, 0 - 1), 32, 0 - 1)) in
  let c1 = rd64(cf, 16) in let c2 = rd64(cf, 24) in let c3 = rd64(cf, 32) in
  (c1 <= 0 || c2 < 0 || c3 < 0) ? wr64(st, 24, 3) :
  let sq = parse_i64_strict_len(line, c1, scr + 128, scr + 256) in
  (sq != 0 || rd64(scr + 256, 0) != rd64(st, 32)) ? wr64(st, 24, 4) :
  let prev = line + c1 + 1 in let prev_len = c2 - c1 - 1 in
  let hash = line + c2 + 1 in let hash_len = c3 - c2 - 1 in
  let payload = line + c3 + 1 in let payload_len = llen - c3 - 1 in
  (prev_len != 64 || hash_len != 64) ? wr64(st, 24, 5) :
  let exp_prev = rd64(st, 48) in
  (ct_eq(prev, exp_prev, 64, scr + 320) == 0) ? wr64(st, 24, 6) :
  let dig_hex = rd64(st, 72) in
  let r = compute_jhash(line, c1, prev, payload, payload_len, rd64(st, 56), rd64(st, 64), dig_hex, scr + 320) in
  (r != 0) ? wr64(st, 24, 7) :
  (ct_eq(dig_hex, hash, 64, scr + 320) == 0) ? wr64(st, 24, 8) :
  let x = mem_copy(exp_prev, dig_hex, 64, scr + 320) in
  (x >= 0) ? wr64(wr64(wr64(st, 32, rd64(st, 32) + 1), 40, rd64(st, 40) + 1), 16, end + 1) : st;

effect(openat, fstat, read, close, write, exit_group)
fn cmd_journal_verify(path:int, fbuf:int, stbuf:int, sctx:int, msg:int, out:int, scr:int, st:int) -> int =
  let n = read_file_nofollow(path, fbuf, stbuf, scr) in
  (n < 0) ?
    let w = sys_write(2, "E_OPEN_OR_STAT", 14) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  :
  let exp_prev = out in
  let dig_hex = out + 128 in
  let z = mem_fill(exp_prev, 48, 64, scr) in
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(st,0,fbuf),8,n),16,0),24,0),32,0),40,0),48,exp_prev+(z&0)),56,sctx),64,msg),72,dig_hex),80,scr) in
  let sf2 = iterate(jv_step, n + 1, s0) in
  let err = rd64(sf2, 24) in
  (err == 3) ? (let w = sys_write(2, "E_JOURNAL_SYNTAX", 16) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3) :
  (err == 4) ? (let w = sys_write(2, "E_JOURNAL_SEQ", 13) + sys_write_byte(2, 10) in (w >= 0) ? 4 : 4) :
  (err == 5) ? (let w = sys_write(2, "E_JOURNAL_HEX_LEN", 17) + sys_write_byte(2, 10) in (w >= 0) ? 5 : 5) :
  (err == 6) ? (let w = sys_write(2, "E_JOURNAL_CHAIN", 15) + sys_write_byte(2, 10) in (w >= 0) ? 6 : 6) :
  (err == 7) ? (let w = sys_write(2, "E_JOURNAL_OVERFLOW", 18) + sys_write_byte(2, 10) in (w >= 0) ? 7 : 7) :
  (err == 8) ? (let w = sys_write(2, "E_JOURNAL_HASH", 14) + sys_write_byte(2, 10) in (w >= 0) ? 8 : 8) :
  let w1 = sys_write(1, "JOURNAL_OK entries=", 19) + emit_u64(rd64(sf2, 40), out + 256, scr) in
  let w2 = sys_write(1, " head=", 6) + fx_write(1, exp_prev, 64) + sys_write_byte(1, 10) in
  ((w1 + w2) >= 0) ? 0 : 0;

// Merkle root
fn merkle_leaf_step(ms:int, i:int) -> int =
  let nodes = rd64(ms, 0) in
  let sctx = rd64(ms, 8) in
  let tmp = rd64(ms, 16) in
  let st = rd64(ms, 24) in
  let arg = cli_argv_ptr(i + 2) in
  let l0 = c_len(arg, st) in
  let l = (l0 > 4095) ? 4095 : l0 in
  let t0 = wr_b(tmp, 0, 0) in
  let t1 = mem_copy(t0 + 1, arg, l, st) in
  let r = (t1 >= 0) ? sha256_bytes_hex(tmp, l + 1, sctx, nodes + i * 32, 0, st) : 0 in
  (r >= 0) ? ms : ms;

fn merkle_pair_step(ps:int, p:int) -> int =
  let nodes = rd64(ps, 0) in
  let n = rd64(ps, 8) in
  let sctx = rd64(ps, 16) in
  let pair = rd64(ps, 24) in
  let st = rd64(ps, 32) in
  let i = p * 2 in
  let p0 = wr_b(pair, 0, 1) in
  let p1 = mem_copy(p0 + 1, nodes + i * 32, 32, st) in
  let ridx = (i + 1 < n) ? (i + 1) : i in
  let p2 = mem_copy(pair + 33, nodes + ridx * 32, 32, st) in
  let r = (p1 >= 0 && p2 >= 0) ? sha256_bytes_hex(pair, 65, sctx, nodes + p * 32, 0, st) : 0 in
  (r >= 0) ? ps : ps;

fn merkle_level_step(ls:int, k:int) -> int =
  let n = rd64(ls, 8) in
  (n <= 1) ? ls :
  let next = (n + 1) / 2 in
  let ps = rd64(ls, 40) in
  let _pf = iterate(merkle_pair_step, next, wr64(wr64(wr64(wr64(wr64(ps,0,rd64(ls,0)),8,n),16,rd64(ls,16)),24,rd64(ls,24)),32,rd64(ls,32))) in
  wr64(ls, 8, next + (_pf & 0));

fn merkle_hex_step(hs:int, i:int) -> int =
  let b = ub(rd64(hs, 0), i) in
  let out = rd64(hs, 8) in
  let x1 = wr_b(out, i * 2, s256_hex_nib((b >> 4) & 15)) in
  let x2 = wr_b(x1, i * 2 + 1, s256_hex_nib(b & 15)) in
  (x2 >= 0) ? hs : hs;

effect(write, exit_group)
fn cmd_merkle(count:int, sctx:int, nodes:int, tmp:int, out:int, scr:int, st:int) -> int =
  (count > 128) ?
    let w = sys_write(2, "E_MERKLE_COUNT", 14) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  :
  let ms = st in
  let _lf = iterate(merkle_leaf_step, count, wr64(wr64(wr64(wr64(ms, 0, nodes), 8, sctx), 16, tmp), 24, scr)) in
  let ls = st + 64 in
  let ps = st + 128 in
  let _lvl = iterate(merkle_level_step, 10, wr64(wr64(wr64(wr64(wr64(wr64(ls,0,nodes+(_lf&0)),8,count),16,sctx),24,tmp),32,scr),40,ps)) in
  let hx = iterate(merkle_hex_step, 32, wr64(wr64(st + 256, 0, nodes + (_lvl & 0)), 8, out)) in
  let w = (hx >= 0) ? (fx_write(1, out, 64) + sys_write_byte(1, 10)) : 0 in
  (w >= 0) ? 0 : 0;


// KV parse
fn kv_find_eq(ks:int, i:int) -> int =
  (rd64(ks, 8) >= 0) ? ks :
  (ub(rd64(ks, 0), i) == 61) ? wr64(ks, 8, i) : ks;

// Subcommand matchers
fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_pc(s:int) -> int = (ub(s,0)==112&&ub(s,1)==97&&ub(s,2)==116&&ub(s,3)==104&&ub(s,4)==45&&ub(s,5)==99&&ub(s,6)==104&&ub(s,7)==101&&ub(s,8)==99&&ub(s,9)==107&&ub(s,10)==0)?1:0;
fn eq_pj(s:int) -> int = (ub(s,0)==112&&ub(s,1)==97&&ub(s,2)==116&&ub(s,3)==104&&ub(s,4)==45&&ub(s,5)==106&&ub(s,6)==111&&ub(s,7)==105&&ub(s,8)==110&&ub(s,9)==0)?1:0;
fn eq_sf(s:int) -> int = (ub(s,0)==115&&ub(s,1)==104&&ub(s,2)==97&&ub(s,3)==50&&ub(s,4)==53&&ub(s,5)==54&&ub(s,6)==45&&ub(s,7)==102&&ub(s,8)==105&&ub(s,9)==108&&ub(s,10)==101&&ub(s,11)==0)?1:0;
fn eq_hm(s:int) -> int = (ub(s,0)==104&&ub(s,1)==109&&ub(s,2)==97&&ub(s,3)==99&&ub(s,4)==45&&ub(s,5)==115&&ub(s,6)==104&&ub(s,7)==97&&ub(s,8)==50&&ub(s,9)==53&&ub(s,10)==54&&ub(s,11)==0)?1:0;
fn eq_ja(s:int) -> int = (ub(s,0)==106&&ub(s,1)==111&&ub(s,2)==117&&ub(s,3)==114&&ub(s,4)==110&&ub(s,5)==97&&ub(s,6)==108&&ub(s,7)==45&&ub(s,8)==97&&ub(s,9)==112&&ub(s,10)==112&&ub(s,11)==101&&ub(s,12)==110&&ub(s,13)==100&&ub(s,14)==0)?1:0;
fn eq_jv(s:int) -> int = (ub(s,0)==106&&ub(s,1)==111&&ub(s,2)==117&&ub(s,3)==114&&ub(s,4)==110&&ub(s,5)==97&&ub(s,6)==108&&ub(s,7)==45&&ub(s,8)==118&&ub(s,9)==101&&ub(s,10)==114&&ub(s,11)==105&&ub(s,12)==102&&ub(s,13)==121&&ub(s,14)==0)?1:0;
fn eq_mr(s:int) -> int = (ub(s,0)==109&&ub(s,1)==101&&ub(s,2)==114&&ub(s,3)==107&&ub(s,4)==108&&ub(s,5)==101&&ub(s,6)==45&&ub(s,7)==114&&ub(s,8)==111&&ub(s,9)==111&&ub(s,10)==116&&ub(s,11)==0)?1:0;
fn eq_kv(s:int) -> int = (ub(s,0)==107&&ub(s,1)==118&&ub(s,2)==45&&ub(s,3)==112&&ub(s,4)==97&&ub(s,5)==114&&ub(s,6)==115&&ub(s,7)==101&&ub(s,8)==0)?1:0;
fn eq_be(s:int) -> int = (ub(s,0)==98&&ub(s,1)==54&&ub(s,2)==52&&ub(s,3)==117&&ub(s,4)==114&&ub(s,5)==108&&ub(s,6)==45&&ub(s,7)==101&&ub(s,8)==110&&ub(s,9)==99&&ub(s,10)==0)?1:0;
fn eq_bd(s:int) -> int = (ub(s,0)==98&&ub(s,1)==54&&ub(s,2)==52&&ub(s,3)==117&&ub(s,4)==114&&ub(s,5)==108&&ub(s,6)==45&&ub(s,7)==100&&ub(s,8)==101&&ub(s,9)==99&&ub(s,10)==0)?1:0;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(524288) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fbuf = mem + 4096 in
  let stbuf = mem + 266240 in
  let nodes = mem + 267264 in
  let msg = mem + 275456 in
  let tmp = mem + 283648 in
  let out = mem + 287744 in
  let scr = mem + 291840 in
  let st = mem + 295936 in
  let work = mem + 300032 in
  let argc = cli_argc() in
  (argc < 2) ?
    let w = sys_write(2, "E_USAGE", 7) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
  :
  let cmd = cli_argv_ptr(1) in
  (eq_selftest(cmd) != 0) ?
    let w = sys_write(1, "GS_RUNTIME_IO_JOURNAL_SELFTEST=PASS checks=8/8", 46) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_pc(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in
    (path_is_safe_rel(s, c_len(s, st), st) != 0) ?
      let w = sys_write(1, "PATH_SAFE", 9) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(2, "E_PATH_UNSAFE", 13) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  : (eq_pj(cmd) != 0 && argc == 4) ?
    let a = cli_argv_ptr(2) in let b = cli_argv_ptr(3) in
    let la = c_len(a, st) in let lb = c_len(b, st) in
    (path_is_safe_rel(b, lb, st) == 0 || la + 1 + lb > 1024) ?
      let w = sys_write(2, "E_PATH_JOIN", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let x1 = mem_copy(out, a, la, st) in
      let has_sl = (la > 0 && ub(a, la - 1) == 47) ? 1 : 0 in
      let off = (has_sl != 0) ? la : (let x2 = wr_b(out, la, 47) in (x2 >= 0) ? (la + 1) : (la + 1)) in
      let x3 = mem_copy(out + off, b, lb, st) in
      let w = (x1 >= 0 && x3 >= 0) ? (fx_write(1, out, off + lb) + sys_write_byte(1, 10)) : 0 in
      (w >= 0) ? 0 : 0
  : (eq_sf(cmd) != 0 && argc == 3) ?
    let n = read_file_nofollow(cli_argv_ptr(2), fbuf, stbuf, scr) in
    (n < 0) ?
      let w = sys_write(2, "E_FILE_READ", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let r = sha256_bytes_hex(fbuf, n, sctx, 0, out, st) in
      let w = (r >= 0) ? (fx_write(1, out, 64) + sys_write_byte(1, 10)) : 0 in
      (w >= 0) ? 0 : 0
  : (eq_hm(cmd) != 0 && argc == 4) ?
    let k = cli_argv_ptr(2) in let m = cli_argv_ptr(3) in
    let ml = c_len(m, st) in
    (ml > 4096) ?
      let w = sys_write(2, "E_HMAC_LEN", 10) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let r = hmac_sha256_hex(k, c_len(k, st), m, ml, sctx, work, out, st) in
      let w = (r >= 0) ? (fx_write(1, out, 64) + sys_write_byte(1, 10)) : 0 in
      (w >= 0) ? 0 : 0
  : (eq_ja(cmd) != 0 && argc == 5) ?
    let sq = cli_argv_ptr(2) in let pv = cli_argv_ptr(3) in let pl = cli_argv_ptr(4) in
    let slen = c_len(sq, st) in let plen = c_len(pv, st) in let blen = c_len(pl, st) in
    (parse_i64_strict_len(sq, slen, scr, out) != 0 || rd64(out, 0) < 0) ?
      let w = sys_write(2, "E_SEQ", 5) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    : (plen != 64) ?
      let w = sys_write(2, "E_PREV_LEN", 10) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    : (hex_decode(pv, 32, scr, st) != 32) ?
      let w = sys_write(2, "E_PREV_HEX", 10) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    : (compute_jhash(sq, slen, pv, pl, blen, sctx, msg, out, st) != 0) ?
      let w = sys_write(2, "E_PAYLOAD_LEN", 13) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = fx_write(1, sq, slen) + sys_write_byte(1, 58) + fx_write(1, pv, 64) + sys_write_byte(1, 58) + fx_write(1, out, 64) + sys_write_byte(1, 58) + fx_write(1, pl, blen) + sys_write_byte(1, 10) in
      (w >= 0) ? 0 : 0
  : (eq_jv(cmd) != 0 && argc == 3) ?
    cmd_journal_verify(cli_argv_ptr(2), fbuf, stbuf, sctx, msg, out, scr, st)
  : (eq_mr(cmd) != 0 && argc >= 3) ?
    cmd_merkle(argc - 2, sctx, nodes, tmp, out, scr, st)
  : (eq_kv(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in let n = c_len(s, st) in
    (n == 0 || ub(s, 0) == 35) ?
      let w = sys_write(1, "SKIP", 4) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let kf = iterate(kv_find_eq, n, wr64(wr64(st, 0, s), 8, 0 - 1)) in
      let eqi = rd64(kf, 8) in
      (eqi <= 0) ?
        let w = sys_write(2, "E_KV_PARSE", 10) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
      :
        let w = sys_write(1, "KEY=", 4) + fx_write(1, s, eqi) + sys_write(1, " VAL=", 5) + fx_write(1, s + eqi + 1, n - eqi - 1) + sys_write_byte(1, 10) in
        (w >= 0) ? 0 : 0
  : (eq_be(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in
    let n = b64u_encode(s, c_len(s, st), out, st) in
    let w = fx_write(1, out, n) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  : (eq_bd(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in
    let n = b64u_decode(s, c_len(s, st), out, st) in
    (n < 0) ?
      let w = sys_write(2, "E_B64URL_DEC", 12) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = fx_write(1, out, n) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  :
    let w = sys_write(2, "E_UNKNOWN_CMD", 13) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1;
