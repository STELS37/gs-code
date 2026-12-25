// Pure-GS zero-libc --cli port of bundles_110_suite_gate.c
// Reuses shared_sha256_pure.gs (FIPS 180-4 SHA-256).
// DET=true, zero libc, zero heap, O_RDONLY|O_NOFOLLOW=0x20000, env -i PATH=""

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

fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);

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
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(proc) fn fx_fork() -> int = sys_fork();
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc) fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn copy_step(cs:int, i:int) -> int =
  let x = wr_b(rd64le(cs, 0) + rd64le(cs, 16), i, ub(rd64le(cs, 8), i)) in
  (x >= 0) ? cs : cs;

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn cstr_eq(a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr + 32) in
  (la != lb) ? 0 : mem_eq(a, b, la, scr);

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

fn to_lower_hex(c:int) -> int =
  (c >= 65 && c <= 70) ? (c + 32) : c;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_u64_fd(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
  let p = rd64le(sf, 8) in
  fx_write(fd, out + p, 24 - p);

fn parse_u64_step(ps:int, i:int) -> int =
  (rd64le(ps, 16) != 0) ? ps :
  let c = ub(rd64le(ps, 0), i) in
  (c == 0) ? wr64le(ps, 16, (i > 0) ? 1 : 2) :
  (c < 48 || c > 57) ? wr64le(ps, 16, 2) :
  let v = rd64le(ps, 8) in
  wr64le(ps, 8, v * 10 + (c - 48));

fn parse_u64(s:int, scr:int) -> int =
  (s == 0 || ub(s, 0) == 0) ? (0 - 1) :
  let pf = iterate(parse_u64_step, 20, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  (rd64le(pf, 16) == 1) ? rd64le(pf, 8) : (0 - 1);

fn join_path(out:int, cap:int, a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr + 32) in
  let need_slash = (la > 0 && ub(a, la - 1) != 47) ? 1 : 0 in
  (la + need_slash + lb + 1 > cap) ? 0 :
  let _ca = iterate(copy_step, la, wr64le(wr64le(wr64le(scr + 64, 0, out), 8, a), 16, 0)) in
  let _sl = (need_slash != 0) ? wr_b(out + (_ca & 0), la, 47) : out in
  let _cb = iterate(copy_step, lb, wr64le(wr64le(wr64le(scr + 64, 0, out + (_sl & 0)), 8, b), 16, la + need_slash)) in
  let _z = wr_b(out + (_cb & 0), la + need_slash + lb, 0) in
  (_z >= 0) ? 1 : 1;

fn put_cb_prefix(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 99), 1, 111), 2, 114), 3, 101), 4, 115), 5, 45), 6, 98), 7, 117), 8, 110), 9, 100), 10, 108), 11, 101), 12, 45), 13, 0);
fn put_sums(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 83), 1, 72), 2, 65), 3, 50), 4, 53), 5, 54), 6, 83), 7, 85), 8, 77), 9, 83), 10, 0);
fn put_selftest(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 115), 3, 101), 4, 108), 5, 102), 6, 116), 7, 101), 8, 115), 9, 116), 10, 0);
fn put_verify_one(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 118), 3, 101), 4, 114), 5, 105), 6, 102), 7, 121), 8, 45), 9, 111), 10, 110), 11, 101), 12, 0);
fn put_verify(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 118), 3, 101), 4, 114), 5, 105), 6, 102), 7, 121), 8, 0);
fn put_dot_elf(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 46), 1, 101), 2, 108), 3, 102), 4, 0);
fn put_abc(b:int) -> int = wr_b(wr_b(wr_b(wr_b(b, 0, 97), 1, 98), 2, 99), 3, 0);
fn put_sha_empty(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 101), 1, 51), 2, 98), 3, 48), 4, 99), 5, 52), 6, 52), 7, 50), 8, 57), 9, 56), 10, 102), 11, 99), 12, 49), 13, 99), 14, 49), 15, 52), 16, 57), 17, 97), 18, 102), 19, 98), 20, 102), 21, 52), 22, 99), 23, 56), 24, 57), 25, 57), 26, 54), 27, 102), 28, 98), 29, 57), 30, 50), 31, 52), 32, 50), 33, 55), 34, 97), 35, 101), 36, 52), 37, 49), 38, 101), 39, 52), 40, 54), 41, 52), 42, 57), 43, 98), 44, 57), 45, 51), 46, 52), 47, 99), 48, 97), 49, 52), 50, 57), 51, 53), 52, 57), 53, 57), 54, 49), 55, 98), 56, 55), 57, 56), 58, 53), 59, 50), 60, 98), 61, 56), 62, 53), 63, 53), 64, 0);
fn put_sha_abc(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 98), 1, 97), 2, 55), 3, 56), 4, 49), 5, 54), 6, 98), 7, 102), 8, 56), 9, 102), 10, 48), 11, 49), 12, 99), 13, 102), 14, 101), 15, 97), 16, 52), 17, 49), 18, 52), 19, 49), 20, 52), 21, 48), 22, 100), 23, 101), 24, 53), 25, 100), 26, 97), 27, 101), 28, 50), 29, 50), 30, 50), 31, 51), 32, 98), 33, 48), 34, 48), 35, 51), 36, 54), 37, 49), 38, 97), 39, 51), 40, 57), 41, 54), 42, 49), 43, 55), 44, 55), 45, 97), 46, 57), 47, 99), 48, 98), 49, 52), 50, 49), 51, 48), 52, 102), 53, 102), 54, 54), 55, 49), 56, 102), 57, 50), 58, 48), 59, 48), 60, 49), 61, 53), 62, 97), 63, 100), 64, 0);

fn build_bundle_dir(root:int, idx:int, out:int, cap:int, mid:int, numbuf:int, scr:int) -> int =
  let lr = cstr_len(root, scr) in
  let _m = put_cb_prefix(mid) in
  let lm = 13 in
  let sf = (idx == 0) ? wr64le(wr64le(scr + 128, 8, 23), 0, wr_b(numbuf, 23, 48)) :
    iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr + 128, 0, idx), 8, 24), 16, numbuf)) in
  let np = rd64le(sf, 8) in
  let ln = 24 - np in
  let need_slash = (lr > 0 && ub(root, lr - 1) != 47) ? 1 : 0 in
  (lr + need_slash + lm + ln + 1 > cap) ? 0 :
  let _cr = iterate(copy_step, lr, wr64le(wr64le(wr64le(scr + 64, 0, out + (_m & 0)), 8, root), 16, 0)) in
  let _sl = (need_slash != 0) ? wr_b(out + (_cr & 0), lr, 47) : out in
  let p1 = lr + need_slash in
  let _cm = iterate(copy_step, lm, wr64le(wr64le(wr64le(scr + 64, 0, out + (_sl & 0)), 8, mid), 16, p1)) in
  let p2 = p1 + lm in
  let _cn = iterate(copy_step, ln, wr64le(wr64le(wr64le(scr + 64, 0, out + (_cm & 0)), 8, numbuf + np), 16, p2)) in
  let _z = wr_b(out + (_cn & 0), p2 + ln, 0) in
  (_z >= 0) ? 1 : 1;

fn ph_check_step(ps:int, i:int) -> int =
  (rd64le(ps, 24) == 0) ? ps :
  let p_type = rd32le(rd64le(ps, 0), rd64le(ps, 8) + i * rd64le(ps, 16)) & 4294967295 in
  (p_type == 2 || p_type == 3) ? wr64le(ps, 24, 0) : ps;

fn elf64_check_static(buf:int, sz:int, scr:int) -> int =
  (sz < 64) ? 0 :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? 0 :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? 0 :
  (rd16le(buf, 16) != 2 || rd16le(buf, 18) != 62) ? 0 :
  let phoff = rd64le(buf, 32) in
  let phentsize = rd16le(buf, 54) in
  let phnum = rd16le(buf, 56) in
  (phentsize < 56 || phnum == 0 || phoff > sz) ? 0 :
  (phnum * phentsize > sz - phoff) ? 0 :
  let pf = iterate(ph_check_step, phnum, wr64le(wr64le(wr64le(wr64le(scr, 0, buf), 8, phoff), 16, phentsize), 24, 1)) in
  rd64le(pf, 24);

fn s256_chunk_step(c:int, off:int, src:int, rem:int) -> int =
  let take = (rem > 32768) ? 32768 : rem in
  let u = s256_update(c, src + off, take) in
  c + (u & 0);

fn sha256_hex_buf(sctx:int, buf:int, n:int) -> int =
  let c0 = sctx + s256_init(sctx) in
  let c1 = (n > 0) ? s256_chunk_step(c0, 0, buf, n) : c0 in
  let c2 = (n > 32768) ? s256_chunk_step(c1, 32768, buf, n - 32768) : c1 in
  let f = s256_final_hex(c2) in
  (c2 + 240) + (f & 0);

effect(read)
fn read_all_step(st:int, i:int) -> int =
  let done = rd64le(st, 8) in
  (done != 0) ? st :
  let tot = rd64le(st, 0) in
  let cap = rd64le(st, 32) in
  (tot >= cap) ? wr64le(wr64le(st, 0, 0 - 2), 8, 1) :
  let r = fx_read(rd64le(st, 16), rd64le(st, 24) + tot, cap - tot) in
  (r < 0) ? wr64le(wr64le(st, 0, 0 - 1), 8, 1) :
  (r == 0) ? wr64le(st, 8, 1) :
  wr64le(st, 0, tot + r);

effect(openat, fstat, read, close)
fn read_file_nofollow(path:int, buf:int, cap:int, stbuf:int, scr:int) -> int =
  let fd = fx_open_nf(path) in
  (fd < 0) ? (0 - 1) :
  let fr = fx_fstat(fd, stbuf) in
  (fr < 0) ?
    let _cl = fx_close(fd) in (0 - 1) + (_cl & 0)
  :
  let mode = rd32le(stbuf, 24) & 61440 in
  let sz = rd64le(stbuf, 48) in
  (mode != 32768 || sz < 0 || sz > cap) ?
    let _cl = fx_close(fd) in (0 - 1) + (_cl & 0)
  :
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr + 160, 0, 0), 8, 0), 16, fd), 24, buf), 32, cap) in
  let rf = iterate(read_all_step, 128, st0) in
  let tot = rd64le(rf, 0) in
  let _cl = fx_close(fd + (tot & 0)) in
  (tot < 0 || tot != sz) ? (0 - 1) + (_cl & 0) : tot + (_cl & 0);

effect(proc)
fn exec_selftest_rc(path:int, av:int, ep:int, wst:int, scr:int) -> int =
  let pid = fx_fork() in
  (pid < 0) ? (0 - 1) :
  (pid == 0) ?
    let arg_s = scr + 512 in
    let _as = put_selftest(arg_s) in
    let _av = wr64le(wr64le(wr64le(av, 0, path), 8, arg_s + (_as & 0)), 16, 0) in
    let _ep = wr64le(ep, 0, 0) in
    let _er = fx_execve(path, _av, _ep) in
    (_er < 0) ? 127 : 127
  :
    let _z = wr32le(wst, 0, 0) in
    let w = fx_wait4(pid, wst + (_z & 0)) in
    (w != pid) ? (0 - 1) :
    let status = rd32le(wst, 0) in
    ((status & 127) != 0) ? (0 - 1) :
    let rc = (status >> 8) & 255 in
    (rc == 0 || rc == 2) ? 0 : (0 - 1);

fn ends_with_elf(s:int, n:int) -> int =
  (n < 4) ? 0 :
  (ub(s, n - 4) == 46 && ub(s, n - 3) == 101 && ub(s, n - 2) == 108 && ub(s, n - 1) == 102) ? 1 : 0;

fn skip_nl_step(ns:int, i:int) -> int =
  (rd64le(ns, 24) != 0) ? ns :
  let pos = rd64le(ns, 8) in
  let slen = rd64le(ns, 16) in
  (pos >= slen) ? wr64le(ns, 24, 1) :
  let c = ub(rd64le(ns, 0), pos) in
  (c == 10 || c == 13) ? wr64le(ns, 8, pos + 1) : wr64le(ns, 24, 1);

fn find_eol_step(ns:int, i:int) -> int =
  (rd64le(ns, 24) != 0) ? ns :
  let pos = rd64le(ns, 8) in
  let slen = rd64le(ns, 16) in
  (pos >= slen) ? wr64le(ns, 24, 1) :
  let c = ub(rd64le(ns, 0), pos) in
  (c == 10 || c == 13) ? wr64le(ns, 24, 1) : wr64le(ns, 8, pos + 1);

fn lower_hex64_step(hs:int, i:int) -> int =
  (rd64le(hs, 16) == 0) ? hs :
  let c = ub(rd64le(hs, 0), i) in
  (is_hex(c) == 0) ? wr64le(hs, 16, 0) :
  let _w = wr_b(rd64le(hs, 8), i, to_lower_hex(c)) in
  hs + (_w & 0);

effect(openat, fstat, read, close, proc)
fn verify_file_sha256(path:int, exp_hex:int, is_elf:int, fbuf:int, sctx:int, stbuf:int, av:int, ep:int, wst:int, scr:int) -> int =
  let total = read_file_nofollow(path, fbuf, 65535, stbuf, scr) in
  (total < 0) ? 191 :
  (is_elf != 0 && elf64_check_static(fbuf, total, scr + 256) == 0) ? 192 :
  let act_hex = sha256_hex_buf(sctx, fbuf, total) in
  (mem_eq(act_hex, exp_hex, 64, scr + 256) == 0) ? 193 :
  (is_elf != 0 && exec_selftest_rc(path, av, ep, wst, scr) != 0) ? 194 : 0;

effect(openat, fstat, read, close, proc)
fn vb_line_step(vs:int, i:int) -> int =
  (rd64le(vs, 16) != 0) ? vs :
  let sbuf = rd64le(vs, 0) in
  let slen = rd64le(vs, 8) in
  let pos0 = rd64le(vs, 24) in
  let scr = rd64le(vs, 48) in
  let p1 = rd64le(iterate(skip_nl_step, 64, wr64le(wr64le(wr64le(wr64le(scr + 320, 0, sbuf), 8, pos0), 16, slen), 24, 0)), 8) in
  (p1 >= slen) ? wr64le(vs, 16, 1) :
  let p2 = rd64le(iterate(find_eol_step, 1024, wr64le(wr64le(wr64le(wr64le(scr + 320, 0, sbuf), 8, p1), 16, slen), 24, 0)), 8) in
  let llen = p2 - p1 in
  (llen < 67) ? wr64le(wr64le(vs, 16, 2), 32, 191) :
  let exp_hex = scr + 640 in
  let hf = iterate(lower_hex64_step, 64, wr64le(wr64le(wr64le(scr + 384, 0, sbuf + p1), 8, exp_hex), 16, 1)) in
  (rd64le(hf, 16) == 0 || ub(sbuf, p1 + 64) != 32) ? wr64le(wr64le(vs, 16, 2), 32, 191) :
  let c65 = ub(sbuf, p1 + 65) in
  let foff = (c65 == 32 || c65 == 42) ? 66 : 65 in
  (foff >= llen) ? wr64le(wr64le(vs, 16, 2), 32, 191) :
  let rlen = llen - foff in
  (rlen == 0 || rlen >= 256) ? wr64le(wr64le(vs, 16, 2), 32, 191) :
  let rel = scr + 768 in
  let _cr = iterate(copy_step, rlen, wr64le(wr64le(wr64le(scr + 64, 0, rel), 8, sbuf + p1 + foff), 16, 0)) in
  let _zr = wr_b(rel + (_cr & 0), rlen, 0) in
  let bdir = rd64le(vs, 56) in
  let fpath = rd64le(vs, 64) in
  let _jp = join_path(fpath, 512, bdir, rel + (_zr & 0), scr) in
  (_jp == 0) ? wr64le(wr64le(vs, 16, 2), 32, 191) :
  let is_elf = ends_with_elf(rel, rlen) in
  let rc = verify_file_sha256(fpath, exp_hex, is_elf, rd64le(vs, 72), rd64le(vs, 80), rd64le(vs, 88), rd64le(vs, 96), rd64le(vs, 104), rd64le(vs, 112), scr) in
  (rc != 0) ? wr64le(wr64le(vs, 16, 2), 32, rc) :
  wr64le(wr64le(wr64le(vs, 24, p2), 40, rd64le(vs, 40) + 1), 120, rd64le(vs, 120) + is_elf);

effect(openat, fstat, read, close, proc)
fn verify_bundle(root:int, idx:int, mem:int) -> int =
  let sbuf = mem in
  let fbuf = mem + 32768 in
  let bdir = mem + 98304 in
  let spath = mem + 98816 in
  let fpath = mem + 99328 in
  let sctx = mem + 99840 in
  let stbuf = mem + 100864 in
  let av = mem + 101120 in
  let ep = mem + 101184 in
  let wst = mem + 101216 in
  let mid = mem + 101248 in
  let numbuf = mem + 101280 in
  let sums_lit = mem + 101344 in
  let vs = mem + 101376 in
  let scr = mem + 101632 in
  (build_bundle_dir(root, idx, bdir, 512, mid, numbuf, scr) == 0) ? 191 :
  let _sl = put_sums(sums_lit) in
  (join_path(spath, 512, bdir, sums_lit + (_sl & 0), scr) == 0) ? 191 :
  let slen = read_file_nofollow(spath, sbuf, 32767, stbuf, scr) in
  (slen <= 0) ? 191 :
  let _z = wr_b(sbuf, slen, 0) in
  let vs0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(vs, 0, sbuf + (_z & 0)), 8, slen), 16, 0), 24, 0), 32, 0), 40, 0), 48, scr), 56, bdir), 64, fpath), 72, fbuf), 80, sctx), 88, stbuf), 96, av), 104, ep) in
  let vs1 = wr64le(wr64le(vs0, 112, wst), 120, 0) in
  let vsf = iterate(vb_line_step, 512, vs1) in
  let st = rd64le(vsf, 16) in
  (st == 2) ? rd64le(vsf, 32) :
  let files = rd64le(vsf, 40) in
  let elfs = rd64le(vsf, 120) in
  (files == 0 || elfs == 0) ? 191 :
  let _af = wr64le(mem + 103000, 0, rd64le(mem + 103000, 0) + files) in
  let _ae = wr64le(mem + 103008, 0, rd64le(mem + 103008, 0) + elfs) in
  (_af + _ae) & 0;

effect(write)
fn run_selftest(mem:int) -> int =
  let sctx = mem + 99840 in
  let scr = mem + 101632 in
  let exp1 = scr + 1024 in
  let exp2 = scr + 1152 in
  let abc = scr + 1280 in
  let bad = scr + 1344 in
  let _e1 = put_sha_empty(exp1) in
  let h1 = sha256_hex_buf(sctx, abc, 0) in
  (mem_eq(h1, exp1 + (_e1 & 0), 64, scr) == 0) ? 30 :
  let _a = put_abc(abc) in
  let _e2 = put_sha_abc(exp2) in
  let h2 = sha256_hex_buf(sctx, abc + (_a & 0), 3) in
  (mem_eq(h2, exp2 + (_e2 & 0), 64, scr) == 0) ? 30 :
  (elf64_check_static(bad, 64, scr) != 0) ? 30 :
  let w = sys_write(1, "SELFTEST_OK sha256_vectors=2 elf_guard=1 bundles=110\n", 53) in
  (w >= 0) ? 0 : 0;

effect(openat, fstat, read, close, proc, write)
fn verify_all_step(as:int, i:int) -> int =
  let idx = i + 1 in
  let root = rd64le(as, 0) in
  let mem = rd64le(as, 8) in
  let rc = verify_bundle(root, idx, mem) in
  (rc == 0) ? wr64le(as, 16, rd64le(as, 16) + 1) :
  let numbuf = mem + 101280 in
  let scr = mem + 101632 in
  let _w = sys_write(2, "FAIL bundle=", 12) + emit_u64_fd(2, idx, numbuf, scr) + sys_write(2, " rc=", 4) + emit_u64_fd(2, rc, numbuf, scr) + sys_write(2, "\n", 1) in
  let frc = rd64le(as, 32) in
  wr64le(wr64le(as, 24, rd64le(as, 24) + 1), 32, (frc == 0) ? rc : frc) + (_w & 0);

effect(openat, fstat, read, close, proc, write, mmap)
fn run_all(mem:int) -> int =
  let ac = cli_argc() in
  let scr = mem + 101632 in
  let lit = mem + 103104 in
  let numbuf = mem + 101280 in
  (ac < 2) ? 2 :
  let cmd = cli_argv_ptr(1) in
  let _ls = put_selftest(lit) in
  (cstr_eq(cmd, lit + (_ls & 0), scr) != 0 && ac == 2) ? run_selftest(mem) :
  let _lv1 = put_verify_one(lit) in
  (cstr_eq(cmd, lit + (_lv1 & 0), scr) != 0 && ac == 4) ?
    (let bid = parse_u64(cli_argv_ptr(3), scr) in
     (bid < 1 || bid > 110) ? 2 :
     let _z1 = wr64le(mem + 103000, 0, 0) in
     let _z2 = wr64le(mem + 103008, 0, 0) in
     let rc = verify_bundle(cli_argv_ptr(2), bid, mem + ((_z1 + _z2) & 0)) in
     (rc != 0) ?
       let _w = sys_write(1, "FAIL bundle=", 12) + emit_u64_fd(1, bid, numbuf, scr) + sys_write(1, " rc=", 4) + emit_u64_fd(1, rc, numbuf, scr) + sys_write(1, "\n", 1) in
       rc + (_w & 0)
     :
       let _w = sys_write(1, "PASS bundle=", 12) + emit_u64_fd(1, bid, numbuf, scr) + sys_write(1, " files=", 7) + emit_u64_fd(1, rd64le(mem + 103000, 0), numbuf, scr) + sys_write(1, " elfs=", 6) + emit_u64_fd(1, rd64le(mem + 103008, 0), numbuf, scr) + sys_write(1, "\n", 1) in
       (_w >= 0) ? 0 : 0)
  :
  let _lva = put_verify(lit) in
  (cstr_eq(cmd, lit + (_lva & 0), scr) != 0 && ac == 3) ?
    (let _z1 = wr64le(mem + 103000, 0, 0) in
     let _z2 = wr64le(mem + 103008, 0, 0) in
     let as0 = wr64le(wr64le(wr64le(wr64le(wr64le(mem + 103200, 0, cli_argv_ptr(2)), 8, mem + ((_z1 + _z2) & 0)), 16, 0), 24, 0), 32, 0) in
     let asf = iterate(verify_all_step, 110, as0) in
     let pass = rd64le(asf, 16) in
     let fail = rd64le(asf, 24) in
     let frc = rd64le(asf, 32) in
     let _w = sys_write(1, "BUNDLES_110_SUITE_GATE=PASS:", 28) + emit_u64_fd(1, pass, numbuf, scr) + sys_write(1, "/110 FILES:", 11) + emit_u64_fd(1, rd64le(mem + 103000, 0), numbuf, scr) + sys_write(1, " ELFS:", 6) + emit_u64_fd(1, rd64le(mem + 103008, 0), numbuf, scr) + sys_write(1, " FAIL:", 6) + emit_u64_fd(1, fail, numbuf, scr) + sys_write(1, "\n", 1) in
     (fail == 0) ? ((_w >= 0) ? 0 : 0) : (frc + (_w & 0)))
  : 2;

effect(openat, fstat, read, close, proc, write, mmap, exit_group)
fn b110_main() -> int =
  let mem = fx_mmap(131072) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
