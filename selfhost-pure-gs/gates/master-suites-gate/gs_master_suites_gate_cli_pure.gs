// Pure-GS zero-libc --cli port of gs_master_suites_gate.c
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
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 0, 0);
effect(openat) fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);
effect(proc) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(proc) fn fx_chdir(p:int) -> int = sys_chdir(p);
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
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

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

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_i64_fd(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  (v < 0) ?
    (let _m = sys_write(fd, "-", 1) in
     let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, 0 - v), 8, 24), 16, out)) in
     let p = rd64le(sf, 8) in
     fx_write(fd, out + p, 24 - p) + (_m & 0)) :
    (let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
     let p = rd64le(sf, 8) in
     fx_write(fd, out + p, 24 - p));

effect(write)
fn write_cstr(fd:int, s:int, scr:int) -> int =
  let n = cstr_len(s, scr) in
  (n <= 0) ? 0 : fx_write(fd, s, n);

fn build_path(dst:int, root:int, rel:int, scr:int) -> int =
  let rl0 = cstr_len(root, scr) in
  let pl0 = cstr_len(rel, scr + 32) in
  let rl = (rl0 > 500) ? 500 : rl0 in
  let _cr = iterate(copy_step, rl, wr64le(wr64le(wr64le(scr + 64, 0, dst), 8, root), 16, 0)) in
  let ns = (rl > 0 && ub(dst + (_cr & 0), rl - 1) != 47) ? 1 : 0 in
  let _sl = (ns != 0) ? wr_b(dst, rl, 47) : dst in
  let p1 = rl + ns in
  let maxp = 510 - p1 in
  let pl = (pl0 > maxp) ? maxp : pl0 in
  let _cp = (pl > 0) ? iterate(copy_step, pl, wr64le(wr64le(wr64le(scr + 64, 0, dst + (_sl & 0)), 8, rel), 16, p1)) : dst in
  let _z = wr_b(dst + (_cp & 0), p1 + pl, 0) in
  (_z >= 0) ? 0 : 0;

fn put_sums(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 83), 1, 72), 2, 65), 3, 50), 4, 53), 5, 54), 6, 83), 7, 85), 8, 77), 9, 83), 10, 0);
fn put_devnull(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 47), 1, 100), 2, 101), 3, 118), 4, 47), 5, 110), 6, 117), 7, 108), 8, 108), 9, 0);
fn put_def_root(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 47), 1, 115), 2, 114), 3, 118), 4, 47), 5, 112), 6, 114), 7, 111), 8, 106), 9, 101), 10, 99), 11, 116), 12, 115), 13, 47), 14, 103), 15, 115), 16, 45), 17, 99), 18, 111), 19, 100), 20, 101), 21, 0);
fn put_neg_flag(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 115), 3, 101), 4, 108), 5, 102), 6, 45), 7, 116), 8, 101), 9, 115), 10, 116), 11, 45), 12, 110), 13, 101), 14, 103), 15, 97), 16, 116), 17, 105), 18, 118), 19, 101), 20, 0);
fn put_chk_flag(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 99), 3, 104), 4, 101), 5, 99), 6, 107), 7, 45), 8, 102), 9, 105), 10, 108), 11, 101), 12, 0);
fn put_json_flag(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 106), 3, 115), 4, 111), 5, 110), 6, 0);
fn put_root_flag(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 114), 3, 111), 4, 111), 5, 116), 6, 0);
fn put_missing_elf(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 47), 1, 110), 2, 111), 3, 110), 4, 101), 5, 120), 6, 105), 7, 115), 8, 116), 9, 101), 10, 110), 11, 116), 12, 47), 13, 109), 14, 97), 15, 115), 16, 116), 17, 101), 18, 114), 19, 95), 20, 103), 21, 97), 22, 116), 23, 101), 24, 95), 25, 109), 26, 105), 27, 115), 28, 115), 29, 105), 30, 110), 31, 103), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0);
fn put_sha_empty(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 101), 1, 51), 2, 98), 3, 48), 4, 99), 5, 52), 6, 52), 7, 50), 8, 57), 9, 56), 10, 102), 11, 99), 12, 49), 13, 99), 14, 49), 15, 52), 16, 57), 17, 97), 18, 102), 19, 98), 20, 102), 21, 52), 22, 99), 23, 56), 24, 57), 25, 57), 26, 54), 27, 102), 28, 98), 29, 57), 30, 50), 31, 52), 32, 50), 33, 55), 34, 97), 35, 101), 36, 52), 37, 49), 38, 101), 39, 52), 40, 54), 41, 52), 42, 57), 43, 98), 44, 57), 45, 51), 46, 52), 47, 99), 48, 97), 49, 52), 50, 57), 51, 53), 52, 57), 53, 57), 54, 49), 55, 98), 56, 55), 57, 56), 58, 53), 59, 50), 60, 98), 61, 56), 62, 53), 63, 53), 64, 0);
fn put_tok_verify(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 118), 3, 101), 4, 114), 5, 105), 6, 102), 7, 121), 8, 0);
fn put_tok_verify_all(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 118), 3, 101), 4, 114), 5, 105), 6, 102), 7, 121), 8, 45), 9, 97), 10, 108), 11, 108), 12, 0);
fn put_tok_root(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 114), 3, 111), 4, 111), 5, 116), 6, 0);
fn put_jp1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 123), 1, 34), 2, 103), 3, 97), 4, 116), 5, 101), 6, 34), 7, 58), 8, 34), 9, 103), 10, 115), 11, 95), 12, 109), 13, 97), 14, 115), 15, 116), 16, 101), 17, 114), 18, 95), 19, 115), 20, 117), 21, 105), 22, 116), 23, 101), 24, 115), 25, 95), 26, 103), 27, 97), 28, 116), 29, 101), 30, 34), 31, 44), 32, 34), 33, 115), 34, 116), 35, 97), 36, 116), 37, 117), 38, 115), 39, 34), 40, 58), 41, 34), 42, 0);
fn put_jp2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 34), 1, 44), 2, 34), 3, 103), 4, 97), 5, 116), 6, 101), 7, 115), 8, 95), 9, 112), 10, 97), 11, 115), 12, 115), 13, 101), 14, 100), 15, 34), 16, 58), 17, 0);
fn put_jp3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 44), 1, 34), 2, 103), 3, 97), 4, 116), 5, 101), 6, 115), 7, 95), 8, 116), 9, 111), 10, 116), 11, 97), 12, 108), 13, 34), 14, 58), 15, 49), 16, 51), 17, 44), 18, 34), 19, 103), 20, 117), 21, 97), 22, 114), 23, 100), 24, 115), 25, 95), 26, 112), 27, 97), 28, 115), 29, 115), 30, 101), 31, 100), 32, 34), 33, 58), 34, 0);
fn put_jp4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 44), 1, 34), 2, 103), 3, 117), 4, 97), 5, 114), 6, 100), 7, 115), 8, 95), 9, 116), 10, 111), 11, 116), 12, 97), 13, 108), 14, 34), 15, 58), 16, 56), 17, 44), 18, 34), 19, 102), 20, 97), 21, 105), 22, 108), 23, 101), 24, 100), 25, 34), 26, 58), 27, 0);
fn put_jp5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 44), 1, 34), 2, 102), 3, 105), 4, 114), 5, 115), 6, 116), 7, 95), 8, 101), 9, 114), 10, 114), 11, 34), 12, 58), 13, 0);
fn put_jp6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 44), 1, 34), 2, 102), 3, 105), 4, 114), 5, 115), 6, 116), 7, 95), 8, 102), 9, 97), 10, 105), 11, 108), 12, 34), 13, 58), 14, 34), 15, 0);
fn put_jp7(b:int) -> int = wr_b(wr_b(b, 0, 34), 1, 0);
fn put_gname_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 103), 1, 114), 2, 101), 3, 101), 4, 110), 5, 99), 6, 104), 7, 97), 8, 116), 9, 0);
fn put_grel_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 103), 13, 114), 14, 101), 15, 101), 16, 110), 17, 99), 18, 104), 19, 97), 20, 116), 21, 45), 22, 122), 23, 101), 24, 114), 25, 111), 26, 45), 27, 108), 28, 105), 29, 98), 30, 99), 31, 47), 32, 103), 33, 97), 34, 116), 35, 101), 36, 47), 37, 103), 38, 114), 39, 101), 40, 101), 41, 110), 42, 99), 43, 104), 44, 97), 45, 116), 46, 95), 47, 115), 48, 117), 49, 105), 50, 116), 51, 101), 52, 95), 53, 103), 54, 97), 55, 116), 56, 101), 57, 46), 58, 101), 59, 108), 60, 102), 61, 0);
fn put_garg_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 103), 13, 114), 14, 101), 15, 101), 16, 110), 17, 99), 18, 104), 19, 97), 20, 116), 21, 45), 22, 122), 23, 101), 24, 114), 25, 111), 26, 45), 27, 108), 28, 105), 29, 98), 30, 99), 31, 0);
fn put_gname_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 104), 1, 116), 2, 116), 3, 112), 4, 0);
fn put_grel_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 104), 13, 116), 14, 116), 15, 112), 16, 45), 17, 122), 18, 101), 19, 114), 20, 111), 21, 45), 22, 108), 23, 105), 24, 98), 25, 99), 26, 47), 27, 103), 28, 97), 29, 116), 30, 101), 31, 47), 32, 104), 33, 116), 34, 116), 35, 112), 36, 95), 37, 115), 38, 117), 39, 105), 40, 116), 41, 101), 42, 95), 43, 103), 44, 97), 45, 116), 46, 101), 47, 46), 48, 101), 49, 108), 50, 102), 51, 0);
fn put_gname_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 95), 7, 99), 8, 104), 9, 101), 10, 99), 11, 107), 12, 101), 13, 114), 14, 115), 15, 0);
fn put_grel_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 99), 20, 104), 21, 101), 22, 99), 23, 107), 24, 101), 25, 114), 26, 115), 27, 45), 28, 122), 29, 101), 30, 114), 31, 111), 32, 45), 33, 108), 34, 105), 35, 98), 36, 99), 37, 47), 38, 110), 39, 97), 40, 116), 41, 105), 42, 118), 43, 101), 44, 95), 45, 99), 46, 104), 47, 101), 48, 99), 49, 107), 50, 101), 51, 114), 52, 115), 53, 95), 54, 115), 55, 117), 56, 105), 57, 116), 58, 101), 59, 95), 60, 103), 61, 97), 62, 116), 63, 101), 64, 46), 65, 101), 66, 108), 67, 102), 68, 0);
fn put_gcwd_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 99), 20, 104), 21, 101), 22, 99), 23, 107), 24, 101), 25, 114), 26, 115), 27, 45), 28, 122), 29, 101), 30, 114), 31, 111), 32, 45), 33, 108), 34, 105), 35, 98), 36, 99), 37, 0);
fn put_gname_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 95), 7, 101), 8, 120), 9, 116), 10, 114), 11, 97), 12, 0);
fn put_grel_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 101), 20, 120), 21, 116), 22, 114), 23, 97), 24, 45), 25, 122), 26, 101), 27, 114), 28, 111), 29, 45), 30, 108), 31, 105), 32, 98), 33, 99), 34, 47), 35, 103), 36, 97), 37, 116), 38, 101), 39, 47), 40, 110), 41, 97), 42, 116), 43, 105), 44, 118), 45, 101), 46, 95), 47, 101), 48, 120), 49, 116), 50, 114), 51, 97), 52, 95), 53, 115), 54, 117), 55, 105), 56, 116), 57, 101), 58, 95), 59, 103), 60, 97), 61, 116), 62, 101), 63, 46), 64, 101), 65, 108), 66, 102), 67, 0);
fn put_garg_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 101), 20, 120), 21, 116), 22, 114), 23, 97), 24, 45), 25, 122), 26, 101), 27, 114), 28, 111), 29, 45), 30, 108), 31, 105), 32, 98), 33, 99), 34, 0);
fn put_gname_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 95), 7, 115), 8, 117), 9, 98), 10, 115), 11, 121), 12, 115), 13, 116), 14, 101), 15, 109), 16, 115), 17, 0);
fn put_grel_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 115), 20, 117), 21, 98), 22, 115), 23, 121), 24, 115), 25, 116), 26, 101), 27, 109), 28, 115), 29, 45), 30, 122), 31, 101), 32, 114), 33, 111), 34, 45), 35, 108), 36, 105), 37, 98), 38, 99), 39, 47), 40, 103), 41, 97), 42, 116), 43, 101), 44, 47), 45, 110), 46, 97), 47, 116), 48, 105), 49, 118), 50, 101), 51, 95), 52, 115), 53, 117), 54, 98), 55, 115), 56, 121), 57, 115), 58, 116), 59, 101), 60, 109), 61, 115), 62, 95), 63, 115), 64, 117), 65, 105), 66, 116), 67, 101), 68, 95), 69, 103), 70, 97), 71, 116), 72, 101), 73, 46), 74, 101), 75, 108), 76, 102), 77, 0);
fn put_garg_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 115), 20, 117), 21, 98), 22, 115), 23, 121), 24, 115), 25, 116), 26, 101), 27, 109), 28, 115), 29, 45), 30, 122), 31, 101), 32, 114), 33, 111), 34, 45), 35, 108), 36, 105), 37, 98), 38, 99), 39, 0);
fn put_gname_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 111), 1, 109), 2, 95), 3, 112), 4, 111), 5, 108), 6, 105), 7, 99), 8, 121), 9, 95), 10, 118), 11, 101), 12, 114), 13, 105), 14, 102), 15, 105), 16, 101), 17, 114), 18, 115), 19, 0);
fn put_grel_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 111), 13, 102), 14, 102), 15, 105), 16, 99), 17, 101), 18, 45), 19, 109), 20, 97), 21, 110), 22, 97), 23, 103), 24, 101), 25, 114), 26, 115), 27, 45), 28, 122), 29, 101), 30, 114), 31, 111), 32, 45), 33, 108), 34, 105), 35, 98), 36, 99), 37, 47), 38, 103), 39, 97), 40, 116), 41, 101), 42, 47), 43, 111), 44, 109), 45, 95), 46, 112), 47, 111), 48, 108), 49, 105), 50, 99), 51, 121), 52, 95), 53, 118), 54, 101), 55, 114), 56, 105), 57, 102), 58, 105), 59, 101), 60, 114), 61, 115), 62, 95), 63, 115), 64, 117), 65, 105), 66, 116), 67, 101), 68, 95), 69, 103), 70, 97), 71, 116), 72, 101), 73, 46), 74, 101), 75, 108), 76, 102), 77, 0);
fn put_gname_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 114), 2, 99), 3, 95), 4, 97), 5, 100), 6, 97), 7, 112), 8, 116), 9, 101), 10, 114), 11, 115), 12, 0);
fn put_grel_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 115), 13, 114), 14, 99), 15, 45), 16, 97), 17, 100), 18, 97), 19, 112), 20, 116), 21, 101), 22, 114), 23, 115), 24, 45), 25, 115), 26, 116), 27, 100), 28, 108), 29, 105), 30, 98), 31, 45), 32, 122), 33, 101), 34, 114), 35, 111), 36, 45), 37, 108), 38, 105), 39, 98), 40, 99), 41, 47), 42, 103), 43, 97), 44, 116), 45, 101), 46, 47), 47, 115), 48, 114), 49, 99), 50, 95), 51, 97), 52, 100), 53, 97), 54, 112), 55, 116), 56, 101), 57, 114), 58, 115), 59, 95), 60, 115), 61, 117), 62, 105), 63, 116), 64, 101), 65, 95), 66, 103), 67, 97), 68, 116), 69, 101), 70, 46), 71, 101), 72, 108), 73, 102), 74, 0);
fn put_garg_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 115), 13, 114), 14, 99), 15, 45), 16, 97), 17, 100), 18, 97), 19, 112), 20, 116), 21, 101), 22, 114), 23, 115), 24, 45), 25, 115), 26, 116), 27, 100), 28, 108), 29, 105), 30, 98), 31, 45), 32, 122), 33, 101), 34, 114), 35, 111), 36, 45), 37, 108), 38, 105), 39, 98), 40, 99), 41, 0);
fn put_gname_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 118), 1, 115), 2, 99), 3, 111), 4, 100), 5, 101), 6, 0);
fn put_grel_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 118), 13, 115), 14, 99), 15, 111), 16, 100), 17, 101), 18, 45), 19, 122), 20, 101), 21, 114), 22, 111), 23, 45), 24, 108), 25, 105), 26, 98), 27, 99), 28, 47), 29, 103), 30, 97), 31, 116), 32, 101), 33, 47), 34, 118), 35, 115), 36, 99), 37, 111), 38, 100), 39, 101), 40, 95), 41, 115), 42, 117), 43, 105), 44, 116), 45, 101), 46, 95), 47, 103), 48, 97), 49, 116), 50, 101), 51, 46), 52, 101), 53, 108), 54, 102), 55, 0);
fn put_garg_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 118), 13, 115), 14, 99), 15, 111), 16, 100), 17, 101), 18, 45), 19, 122), 20, 101), 21, 114), 22, 111), 23, 45), 24, 108), 25, 105), 26, 98), 27, 99), 28, 0);
fn put_gname_9(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 98), 1, 117), 2, 110), 3, 100), 4, 108), 5, 101), 6, 115), 7, 95), 8, 49), 9, 49), 10, 48), 11, 0);
fn put_grel_9(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 98), 24, 117), 25, 110), 26, 100), 27, 108), 28, 101), 29, 115), 30, 45), 31, 49), 32, 49), 33, 48), 34, 47), 35, 98), 36, 117), 37, 110), 38, 100), 39, 108), 40, 101), 41, 115), 42, 95), 43, 49), 44, 49), 45, 48), 46, 95), 47, 115), 48, 117), 49, 105), 50, 116), 51, 101), 52, 95), 53, 103), 54, 97), 55, 116), 56, 101), 57, 46), 58, 101), 59, 108), 60, 102), 61, 0);
fn put_garg_9(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 0);
fn put_gname_10(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 117), 2, 98), 3, 115), 4, 121), 5, 115), 6, 116), 7, 101), 8, 109), 9, 115), 10, 0);
fn put_grel_10(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 115), 24, 117), 25, 98), 26, 115), 27, 121), 28, 115), 29, 116), 30, 101), 31, 109), 32, 115), 33, 45), 34, 103), 35, 97), 36, 116), 37, 101), 38, 47), 39, 115), 40, 117), 41, 98), 42, 115), 43, 121), 44, 115), 45, 116), 46, 101), 47, 109), 48, 115), 49, 95), 50, 115), 51, 117), 52, 105), 53, 116), 54, 101), 55, 95), 56, 103), 57, 97), 58, 116), 59, 101), 60, 46), 61, 101), 62, 108), 63, 102), 64, 0);
fn put_gname_11(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 99), 1, 111), 2, 114), 3, 101), 4, 95), 5, 116), 6, 101), 7, 115), 8, 116), 9, 115), 10, 0);
fn put_grel_11(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 101), 2, 115), 3, 116), 4, 47), 5, 122), 6, 101), 7, 114), 8, 111), 9, 45), 10, 108), 11, 105), 12, 98), 13, 99), 14, 45), 15, 99), 16, 111), 17, 114), 18, 101), 19, 45), 20, 115), 21, 117), 22, 105), 23, 116), 24, 101), 25, 115), 26, 47), 27, 103), 28, 97), 29, 116), 30, 101), 31, 47), 32, 99), 33, 111), 34, 114), 35, 101), 36, 95), 37, 116), 38, 101), 39, 115), 40, 116), 41, 115), 42, 95), 43, 115), 44, 117), 45, 105), 46, 116), 47, 101), 48, 95), 49, 103), 50, 97), 51, 116), 52, 101), 53, 46), 54, 101), 55, 108), 56, 102), 57, 0);
fn put_garg_11(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 101), 2, 115), 3, 116), 4, 47), 5, 122), 6, 101), 7, 114), 8, 111), 9, 45), 10, 108), 11, 105), 12, 98), 13, 99), 14, 45), 15, 99), 16, 111), 17, 114), 18, 101), 19, 45), 20, 115), 21, 117), 22, 105), 23, 116), 24, 101), 25, 115), 26, 0);
fn put_gname_12(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 111), 1, 109), 2, 95), 3, 105), 4, 110), 5, 116), 6, 101), 7, 103), 8, 114), 9, 97), 10, 116), 11, 105), 12, 111), 13, 110), 14, 0);
fn put_grel_12(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 111), 13, 102), 14, 102), 15, 105), 16, 99), 17, 101), 18, 45), 19, 109), 20, 97), 21, 110), 22, 97), 23, 103), 24, 101), 25, 114), 26, 115), 27, 47), 28, 103), 29, 97), 30, 116), 31, 101), 32, 47), 33, 111), 34, 109), 35, 95), 36, 105), 37, 110), 38, 116), 39, 101), 40, 103), 41, 114), 42, 97), 43, 116), 44, 105), 45, 111), 46, 110), 47, 95), 48, 115), 49, 117), 50, 105), 51, 116), 52, 101), 53, 95), 54, 103), 55, 97), 56, 116), 57, 101), 58, 46), 59, 101), 60, 108), 61, 102), 62, 0);
fn put_garg_12(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 111), 13, 102), 14, 102), 15, 105), 16, 99), 17, 101), 18, 45), 19, 109), 20, 97), 21, 110), 22, 97), 23, 103), 24, 101), 25, 114), 26, 115), 27, 0);
fn put_gname_13(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 109), 1, 121), 2, 118), 3, 112), 4, 110), 5, 95), 6, 105), 7, 110), 8, 116), 9, 101), 10, 103), 11, 114), 12, 97), 13, 116), 14, 105), 15, 111), 16, 110), 17, 0);
fn put_grel_13(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 109), 13, 121), 14, 118), 15, 112), 16, 110), 17, 47), 18, 103), 19, 97), 20, 116), 21, 101), 22, 47), 23, 109), 24, 121), 25, 118), 26, 112), 27, 110), 28, 95), 29, 105), 30, 110), 31, 116), 32, 101), 33, 103), 34, 114), 35, 97), 36, 116), 37, 105), 38, 111), 39, 110), 40, 95), 41, 115), 42, 117), 43, 105), 44, 116), 45, 101), 46, 95), 47, 103), 48, 97), 49, 116), 50, 101), 51, 46), 52, 101), 53, 108), 54, 102), 55, 0);
fn put_garg_13(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 109), 13, 121), 14, 118), 15, 112), 16, 110), 17, 0);


fn ph_check_step(ps:int, i:int) -> int =
  (rd64le(ps, 24) != 0) ? ps :
  let p_type = rd32le(rd64le(ps, 0), rd64le(ps, 8) + i * rd64le(ps, 16)) & 4294967295 in
  (p_type == 3) ? wr64le(ps, 24, 0 - 15) :
  (p_type == 2) ? wr64le(ps, 24, 0 - 16) : ps;

fn sh_check_step(ss:int, i:int) -> int =
  (rd64le(ss, 24) != 0) ? ss :
  let sh_type = rd32le(rd64le(ss, 0), rd64le(ss, 8) + i * rd64le(ss, 16) + 4) & 4294967295 in
  (sh_type == 6) ? wr64le(ss, 24, 0 - 18) : ss;

fn check_elf64_zero_libc(buf:int, len:int, scr:int) -> int =
  (len < 64) ? (0 - 10) :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? (0 - 11) :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? (0 - 12) :
  (rd16le(buf, 18) != 62) ? (0 - 13) :
  let phoff = rd64le(buf, 32) in
  let shoff = rd64le(buf, 40) in
  let phent = rd16le(buf, 54) in
  let phnum = rd16le(buf, 56) in
  let shent = rd16le(buf, 58) in
  let shnum = rd16le(buf, 60) in
  (phent < 56 || phoff + phent * phnum > len) ? (0 - 14) :
  let prc = rd64le(iterate(ph_check_step, phnum, wr64le(wr64le(wr64le(wr64le(scr, 0, buf), 8, phoff), 16, phent), 24, 0)), 24) in
  (prc != 0) ? prc :
  (shoff == 0 || shnum == 0) ? 0 :
  (shent < 64 || shoff + shent * shnum > len) ? (0 - 17) :
  rd64le(iterate(sh_check_step, shnum, wr64le(wr64le(wr64le(wr64le(scr, 0, buf), 8, shoff), 16, shent), 24, 0)), 24);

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
  (tot >= cap) ? wr64le(st, 8, 1) :
  let r = fx_read(rd64le(st, 16), rd64le(st, 24) + tot, cap - tot) in
  (r <= 0) ? wr64le(st, 8, 1) :
  wr64le(st, 0, tot + r);

fn last_slash_step(ss:int, i:int) -> int =
  (ub(rd64le(ss, 0), i) == 47) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn hex64_ok_step(hs:int, i:int) -> int =
  (rd64le(hs, 8) == 0) ? hs :
  (is_hex(ub(rd64le(hs, 0), i)) != 0) ? hs : wr64le(hs, 8, 0);

fn find_nl_step(ns:int, i:int) -> int =
  (rd64le(ns, 16) != 0) ? ns :
  let pos = rd64le(ns, 8) + i in
  (pos >= rd64le(ns, 24)) ? wr64le(wr64le(ns, 8, rd64le(ns, 24)), 16, 1) :
  (ub(rd64le(ns, 0), pos) == 10) ? wr64le(wr64le(ns, 8, pos), 16, 1) : ns;

fn scan_manifest_step(ms:int, i:int) -> int =
  let pos = rd64le(ms, 32) in
  let mlen = rd64le(ms, 8) in
  (pos >= mlen) ? ms :
  let mbuf = rd64le(ms, 0) in
  let base = rd64le(ms, 16) in
  let blen = rd64le(ms, 24) in
  let found = rd64le(ms, 40) in
  let out_hex = rd64le(ms, 48) in
  let scr = rd64le(ms, 56) in
  let nsf = iterate(find_nl_step, 4096, wr64le(wr64le(wr64le(wr64le(scr + 128, 0, mbuf), 8, pos), 16, 0), 24, mlen)) in
  let nl = rd64le(nsf, 8) in
  let ll0 = nl - pos in
  let ll = (ll0 > 0 && ub(mbuf, pos + ll0 - 1) == 13) ? (ll0 - 1) : ll0 in
  let fmt_ok = (ll > 66 && ub(mbuf, pos + 64) == 32 && (ub(mbuf, pos + 65) == 32 || ub(mbuf, pos + 65) == 42)) ? 1 : 0 in
  let hok = (fmt_ok != 0) ? rd64le(iterate(hex64_ok_step, 64, wr64le(wr64le(scr + 192, 0, mbuf + pos), 8, 1)), 8) : 0 in
  let n_off0 = pos + 66 in
  let n_len0 = ll - 66 in
  let has_ds = (n_len0 >= 2 && ub(mbuf, n_off0) == 46 && ub(mbuf, n_off0 + 1) == 47) ? 1 : 0 in
  let n_off = (has_ds != 0) ? (n_off0 + 2) : n_off0 in
  let n_len = (has_ds != 0) ? (n_len0 - 2) : n_len0 in
  let matched = (hok != 0 && n_len == blen && mem_eq(mbuf + n_off, base, blen, scr + 224) != 0) ? 1 : 0 in
  let _cp = (matched != 0) ? iterate(copy_step, 64, wr64le(wr64le(wr64le(scr + 64, 0, out_hex), 8, mbuf + pos), 16, 0)) : scr in
  wr64le(wr64le(ms + (_cp & 0), 32, nl + 1), 40, found + matched);

effect(openat, fstat, read, close)
fn manifest_verify(full_path:int, fbuf:int, total:int, mbuf:int, mpath:int, sctx:int, stbuf:int, scr:int) -> int =
  let plen = cstr_len(full_path, scr) in
  (plen == 0 || plen >= 480) ? (0 - 24) :
  let sf = iterate(last_slash_step, plen, wr64le(wr64le(wr64le(scr + 256, 0, full_path), 8, 0), 16, 0)) in
  let has_slash = rd64le(sf, 16) in
  let slash = rd64le(sf, 8) in
  let base = (has_slash != 0) ? (full_path + slash + 1) : full_path in
  let blen = cstr_len(base, scr) in
  (blen == 0) ? (0 - 24) :
  let dir_len = (has_slash != 0) ? ((slash == 0) ? 1 : (slash + 1)) : 0 in
  let _cd = (dir_len > 0) ? iterate(copy_step, dir_len, wr64le(wr64le(wr64le(scr + 64, 0, mpath), 8, full_path), 16, 0)) : scr in
  let _cs = put_sums(mpath + dir_len + (_cd & 0)) in
  let fd = fx_open_nf(mpath + (_cs & 0)) in
  (fd < 0) ? (0 - 21) :
  let fr = fx_fstat(fd, stbuf) in
  (fr < 0) ? (let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)) :
  let mode = rd32le(stbuf, 24) & 61440 in
  let sz = rd64le(stbuf, 48) in
  (mode != 32768) ? (let _cl = fx_close(fd) in (0 - 21) + (_cl & 0)) :
  (sz <= 0 || sz >= 65536) ? (let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)) :
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr + 320, 0, 0), 8, 0), 16, fd), 24, mbuf), 32, sz) in
  let got = rd64le(iterate(read_all_step, 128, st0), 0) in
  let _cl = fx_close(fd + (got & 0)) in
  (got != sz) ? (0 - 22) + (_cl & 0) :
  let _z = wr_b(mbuf + (_cl & 0), got, 0) in
  let exp_hex = scr + 384 in
  let ms0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 480, 0, mbuf + (_z & 0)), 8, got), 16, base), 24, blen), 32, 0), 40, 0), 48, exp_hex), 56, scr) in
  let found = rd64le(iterate(scan_manifest_step, 2048, ms0), 40) in
  (found != 1) ? (0 - 23) :
  let act_hex = sha256_hex_buf(sctx, fbuf, total) in
  (mem_eq(act_hex, exp_hex, 64, scr + 224) != 0) ? 0 : (0 - 20);

effect(openat, close, proc)
fn run_child(path:int, cwd:int, amode:int, arg:int, mem:int) -> int =
  let av = mem + 136192 in
  let ep = mem + 136256 in
  let wst = mem + 136288 in
  let dn = mem + 136320 in
  let tok1 = mem + 136384 in
  let tok2 = mem + 136448 in
  let pid = fx_fork() in
  (pid < 0) ? (0 - 30) :
  (pid == 0) ?
    (let _ch = (cwd != 0) ? fx_chdir(cwd) : 0 in
     (cwd != 0 && _ch != 0) ? 126 :
     let _d = put_devnull(dn) in
     let _o0 = fx_open_ro(dn + (_d & 0)) in
     let _f0 = fx_dup2(_o0, 0) in
     let _c0 = (_o0 != 0) ? fx_close(_o0 + (_f0 & 0)) : _f0 in
     let _o1 = fx_open_wo(dn + (_c0 & 0)) in
     let _f1 = fx_dup2(_o1, 1) in
     let _c1 = (_o1 != 1) ? fx_close(_o1 + (_f1 & 0)) : _f1 in
     let _o2 = fx_open_wo(dn + (_c1 & 0)) in
     let _f2 = fx_dup2(_o2, 2) in
     let _c2 = (_o2 != 2) ? fx_close(_o2 + (_f2 & 0)) : _f2 in
     let _av0 = wr64le(av, 0, path + (_c2 & 0)) in
     let _av1 = (amode == 1) ?
       (let _t1 = put_tok_verify(tok1) in
        let _t2 = put_tok_root(tok2) in
        wr64le(wr64le(wr64le(wr64le(_av0, 8, tok1 + (_t1 & 0)), 16, tok2 + (_t2 & 0)), 24, arg), 32, 0)) :
       (amode == 2) ?
       (let _t1 = put_tok_verify_all(tok1) in
        wr64le(wr64le(wr64le(_av0, 8, tok1 + (_t1 & 0)), 16, arg), 24, 0)) :
       (amode == 3) ?
       (let _t1 = put_tok_verify(tok1) in
        wr64le(wr64le(wr64le(_av0, 8, tok1 + (_t1 & 0)), 16, arg), 24, 0)) :
       (amode == 4) ?
       (let _t1 = put_tok_root(tok1) in
        wr64le(wr64le(wr64le(_av0, 8, tok1 + (_t1 & 0)), 16, arg), 24, 0)) :
       wr64le(_av0, 8, 0) in
     let _ep = wr64le(ep, 0, 0) in
     let _er = fx_execve(path, _av1, _ep) in
     (_er < 0) ? 127 : 127) :
    (let _z = wr32le(wst, 0, 0) in
     let wr = fx_wait4(pid, wst + (_z & 0)) in
     (wr != pid) ? (0 - 31) :
     let status = rd32le(wst, 0) in
     ((status & 127) != 0) ? (0 - 32) :
     let code = (status >> 8) & 255 in
     (code == 0) ? 0 : (0 - 33));

effect(openat, fstat, read, close, proc)
fn verify_one(full_path:int, exp_size:int, exp_sha:int, use_manifest:int, cwd:int, amode:int, arg:int, exec_chk:int, mem:int) -> int =
  let fbuf = mem in
  let mbuf = mem + 65536 in
  let sctx = mem + 131072 in
  let stbuf = mem + 132096 in
  let mpath = mem + 132352 in
  let scr = mem + 133376 in
  let fd = fx_open_nf(full_path) in
  (fd < 0) ? (0 - 1) :
  let fr = fx_fstat(fd, stbuf) in
  (fr < 0) ? (let _cl = fx_close(fd) in (0 - 2) + (_cl & 0)) :
  let mode = rd32le(stbuf, 24) in
  let sz = rd64le(stbuf, 48) in
  ((mode & 61440) != 32768) ? (let _cl = fx_close(fd) in (0 - 3) + (_cl & 0)) :
  ((mode & 73) == 0) ? (let _cl = fx_close(fd) in (0 - 4) + (_cl & 0)) :
  (sz <= 0 || sz > 65536) ? (let _cl = fx_close(fd) in (0 - 5) + (_cl & 0)) :
  (exp_size != 0 && sz != exp_size) ? (let _cl = fx_close(fd) in (0 - 6) + (_cl & 0)) :
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr + 320, 0, 0), 8, 0), 16, fd), 24, fbuf), 32, sz) in
  let got = rd64le(iterate(read_all_step, 128, st0), 0) in
  let _cl = fx_close(fd + (got & 0)) in
  (got != sz) ? (0 - 7) + (_cl & 0) :
  let ec = check_elf64_zero_libc(fbuf + (_cl & 0), got, scr + 600) in
  (ec != 0) ? ec :
  let sr = (exp_sha != 0) ?
    (let act = sha256_hex_buf(sctx, fbuf, got) in
     (mem_eq(act, exp_sha, 64, scr + 224) != 0) ? 0 : (0 - 20)) :
    (use_manifest != 0) ?
    manifest_verify(full_path, fbuf, got, mbuf, mpath, sctx, stbuf, scr) : 0 in
  (sr != 0) ? sr :
  (exec_chk != 0) ? run_child(full_path, cwd, amode, arg, mem) : 0;

fn run_gate_idx(path:int, cwd:int, amode:int, arg:int, mem:int) -> int =
  verify_one(path, 0, 0, 1, cwd, amode, arg, 1, mem);

fn record_gate(res:int, rc:int, name:int, scr:int) -> int =
  (rc == 0) ? wr64le(res, 0, rd64le(res, 0) + 1) :
  let f = rd64le(res, 8) + 1 in
  let r1 = wr64le(res, 8, f) in
  (rd64le(r1, 16) != 0) ? r1 :
  let nlen = cstr_len(name, scr) in
  let _cn = iterate(copy_step, nlen, wr64le(wr64le(wr64le(scr + 64, 0, res + 32), 8, name), 16, 0)) in
  let _z = wr_b(res + 32 + (_cn & 0), nlen, 0) in
  wr64le(r1 + (_z & 0), 16, rc);

fn zero_buf_step(zb:int, i:int) -> int = wr_b(zb, i, 0);

effect(openat, fstat, read, close, proc)
fn run_neg_tests(mem:int) -> int =
  let sctx = mem + 131072 in
  let scr = mem + 133376 in
  let fake = mem + 136600 in
  let miss = mem + 136800 in
  let exp_h = mem + 137400 in
  let g0 = (check_elf64_zero_libc(fake, 0, scr) == (0 - 10)) ? 1 : 0 in
  let _z1 = iterate(zero_buf_step, 120, fake) in
  let g1 = (check_elf64_zero_libc(fake + (_z1 & 0), 64, scr) == (0 - 11)) ? 1 : 0 in
  let _f2 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(fake, 0, 127), 1, 69), 2, 76), 3, 70), 4, 1), 5, 1) in
  let g2 = (check_elf64_zero_libc(fake + (_f2 & 0), 64, scr) == (0 - 12)) ? 1 : 0 in
  let _f3 = wr_b(wr_b(wr_b(wr_b(fake, 4, 2), 18, 3), 19, 0), 54, 0) in
  let g3 = (check_elf64_zero_libc(fake + (_f3 & 0), 64, scr) == (0 - 13)) ? 1 : 0 in
  let _z2 = iterate(zero_buf_step, 120, fake) in
  let _f4 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(fake + (_z2 & 0), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 18, 62), 32, 64), 54, 56), 56, 1), 64, 3) in
  let g4 = (check_elf64_zero_libc(fake + (_f4 & 0), 120, scr) == (0 - 15)) ? 1 : 0 in
  let _f5 = wr_b(fake, 64, 2) in
  let g5 = (check_elf64_zero_libc(fake + (_f5 & 0), 120, scr) == (0 - 16)) ? 1 : 0 in
  let _mp = put_missing_elf(miss) in
  let g6 = (verify_one(miss + (_mp & 0), 0, 0, 0, 0, 0, 0, 0, mem) == (0 - 1)) ? 1 : 0 in
  let _eh = put_sha_empty(exp_h) in
  let h = sha256_hex_buf(sctx, fake, 0) in
  let g7 = (mem_eq(h, exp_h + (_eh & 0), 64, scr + 224) != 0) ? 1 : 0 in
  g0 + g1 + g2 + g3 + g4 + g5 + g6 + g7;

fn parse_args_step(as:int, i:int) -> int =
  (rd64le(as, 24) != 0) ? as :
  let idx = rd64le(as, 0) in
  let ac = rd64le(as, 8) in
  (idx >= ac) ? wr64le(as, 24, 1) :
  let a = cli_argv_ptr(idx) in
  let lit = rd64le(as, 32) in
  let scr = rd64le(as, 40) in
  let _j = put_json_flag(lit) in
  (cstr_eq(a, lit + (_j & 0), scr) != 0) ? wr64le(wr64le(as, 16, 1), 0, idx + 1) :
  let _r = put_root_flag(lit) in
  (cstr_eq(a, lit + (_r & 0), scr) != 0 && idx + 1 < ac) ? wr64le(wr64le(as, 48, cli_argv_ptr(idx + 1)), 0, idx + 2) :
  wr64le(as, 24, 2);

effect(openat, fstat, read, close, proc, write, mmap)
fn run_suite(root:int, json_mode:int, mem:int) -> int =
  let pathb = mem + 134400 in
  let cwdb = mem + 134912 in
  let argb = mem + 135424 in
  let gnm = mem + 135936 in
  let grel = mem + 135968 in
  let cwdr = mem + 136032 in
  let argr = mem + 136096 in
  let res = mem + 137500 in
  let numbuf = mem + 137650 in
  let scr = mem + 133376 in
  let _rz = wr64le(wr64le(wr64le(res, 0, 0), 8, 0), 16, 0) in
  let _gn1 = put_gname_1(gnm) in
  let _gr1 = put_grel_1(grel) in
  let _gp1 = build_path(pathb, root, grel + (_gr1 & 0), scr) in
  let _rc1 = run_gate_idx(pathb + ((_gn1 + _gp1) & 0), 0, 1, (let _a1 = put_garg_1(argr) in let _ap1 = build_path(argb, root, argr + (_a1 & 0), scr) in argb + (_ap1 & 0)), mem) in
  let _st1 = record_gate(res, _rc1, gnm, scr) in
  let res1 = res + (_st1 & 0) in
  let _gn2 = put_gname_2(gnm) in
  let _gr2 = put_grel_2(grel) in
  let _gp2 = build_path(pathb, root, grel + (_gr2 & 0), scr) in
  let _rc2 = run_gate_idx(pathb + ((_gn2 + _gp2) & 0), 0, 0, 0, mem) in
  let _st2 = record_gate(res1, _rc2, gnm, scr) in
  let res2 = res1 + (_st2 & 0) in
  let _gn3 = put_gname_3(gnm) in
  let _gr3 = put_grel_3(grel) in
  let _gp3 = build_path(pathb, root, grel + (_gr3 & 0), scr) in
  let _rc3 = run_gate_idx(pathb + ((_gn3 + _gp3) & 0), (let _c3 = put_gcwd_3(cwdr) in let _cp3 = build_path(cwdb, root, cwdr + (_c3 & 0), scr) in cwdb + (_cp3 & 0)), 0, 0, mem) in
  let _st3 = record_gate(res2, _rc3, gnm, scr) in
  let res3 = res2 + (_st3 & 0) in
  let _gn4 = put_gname_4(gnm) in
  let _gr4 = put_grel_4(grel) in
  let _gp4 = build_path(pathb, root, grel + (_gr4 & 0), scr) in
  let _rc4 = run_gate_idx(pathb + ((_gn4 + _gp4) & 0), 0, 2, (let _a4 = put_garg_4(argr) in let _ap4 = build_path(argb, root, argr + (_a4 & 0), scr) in argb + (_ap4 & 0)), mem) in
  let _st4 = record_gate(res3, _rc4, gnm, scr) in
  let res4 = res3 + (_st4 & 0) in
  let _gn5 = put_gname_5(gnm) in
  let _gr5 = put_grel_5(grel) in
  let _gp5 = build_path(pathb, root, grel + (_gr5 & 0), scr) in
  let _rc5 = run_gate_idx(pathb + ((_gn5 + _gp5) & 0), 0, 3, (let _a5 = put_garg_5(argr) in let _ap5 = build_path(argb, root, argr + (_a5 & 0), scr) in argb + (_ap5 & 0)), mem) in
  let _st5 = record_gate(res4, _rc5, gnm, scr) in
  let res5 = res4 + (_st5 & 0) in
  let _gn6 = put_gname_6(gnm) in
  let _gr6 = put_grel_6(grel) in
  let _gp6 = build_path(pathb, root, grel + (_gr6 & 0), scr) in
  let _rc6 = run_gate_idx(pathb + ((_gn6 + _gp6) & 0), 0, 0, 0, mem) in
  let _st6 = record_gate(res5, _rc6, gnm, scr) in
  let res6 = res5 + (_st6 & 0) in
  let _gn7 = put_gname_7(gnm) in
  let _gr7 = put_grel_7(grel) in
  let _gp7 = build_path(pathb, root, grel + (_gr7 & 0), scr) in
  let _rc7 = run_gate_idx(pathb + ((_gn7 + _gp7) & 0), 0, 2, (let _a7 = put_garg_7(argr) in let _ap7 = build_path(argb, root, argr + (_a7 & 0), scr) in argb + (_ap7 & 0)), mem) in
  let _st7 = record_gate(res6, _rc7, gnm, scr) in
  let res7 = res6 + (_st7 & 0) in
  let _gn8 = put_gname_8(gnm) in
  let _gr8 = put_grel_8(grel) in
  let _gp8 = build_path(pathb, root, grel + (_gr8 & 0), scr) in
  let _rc8 = run_gate_idx(pathb + ((_gn8 + _gp8) & 0), 0, 4, (let _a8 = put_garg_8(argr) in let _ap8 = build_path(argb, root, argr + (_a8 & 0), scr) in argb + (_ap8 & 0)), mem) in
  let _st8 = record_gate(res7, _rc8, gnm, scr) in
  let res8 = res7 + (_st8 & 0) in
  let _gn9 = put_gname_9(gnm) in
  let _gr9 = put_grel_9(grel) in
  let _gp9 = build_path(pathb, root, grel + (_gr9 & 0), scr) in
  let _rc9 = run_gate_idx(pathb + ((_gn9 + _gp9) & 0), 0, 3, (let _a9 = put_garg_9(argr) in let _ap9 = build_path(argb, root, argr + (_a9 & 0), scr) in argb + (_ap9 & 0)), mem) in
  let _st9 = record_gate(res8, _rc9, gnm, scr) in
  let res9 = res8 + (_st9 & 0) in
  let _gn10 = put_gname_10(gnm) in
  let _gr10 = put_grel_10(grel) in
  let _gp10 = build_path(pathb, root, grel + (_gr10 & 0), scr) in
  let _rc10 = run_gate_idx(pathb + ((_gn10 + _gp10) & 0), 0, 0, 0, mem) in
  let _st10 = record_gate(res9, _rc10, gnm, scr) in
  let res10 = res9 + (_st10 & 0) in
  let _gn11 = put_gname_11(gnm) in
  let _gr11 = put_grel_11(grel) in
  let _gp11 = build_path(pathb, root, grel + (_gr11 & 0), scr) in
  let _rc11 = run_gate_idx(pathb + ((_gn11 + _gp11) & 0), 0, 2, (let _a11 = put_garg_11(argr) in let _ap11 = build_path(argb, root, argr + (_a11 & 0), scr) in argb + (_ap11 & 0)), mem) in
  let _st11 = record_gate(res10, _rc11, gnm, scr) in
  let res11 = res10 + (_st11 & 0) in
  let _gn12 = put_gname_12(gnm) in
  let _gr12 = put_grel_12(grel) in
  let _gp12 = build_path(pathb, root, grel + (_gr12 & 0), scr) in
  let _rc12 = run_gate_idx(pathb + ((_gn12 + _gp12) & 0), 0, 4, (let _a12 = put_garg_12(argr) in let _ap12 = build_path(argb, root, argr + (_a12 & 0), scr) in argb + (_ap12 & 0)), mem) in
  let _st12 = record_gate(res11, _rc12, gnm, scr) in
  let res12 = res11 + (_st12 & 0) in
  let _gn13 = put_gname_13(gnm) in
  let _gr13 = put_grel_13(grel) in
  let _gp13 = build_path(pathb, root, grel + (_gr13 & 0), scr) in
  let _rc13 = run_gate_idx(pathb + ((_gn13 + _gp13) & 0), 0, 4, (let _a13 = put_garg_13(argr) in let _ap13 = build_path(argb, root, argr + (_a13 & 0), scr) in argb + (_ap13 & 0)), mem) in
  let _st13 = record_gate(res12, _rc13, gnm, scr) in
  let res13 = res12 + (_st13 & 0) in
  let passed = rd64le(res13, 0) in
  let failed = rd64le(res13, 8) in
  let first_err = rd64le(res13, 16) in
  let gp = run_neg_tests(mem + (_rz & 0)) in
  let gf = 8 - gp in
  let ok = (failed == 0 && gf == 0) ? 1 : 0 in
  (json_mode != 0) ?
    (let jb = mem + 138000 in
     let _p1 = put_jp1(jb) in
     let _w1 = fx_write(1, jb + (_p1 & 0), 42) in
     let _w2 = (ok != 0) ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4) in
     let _p2 = put_jp2(jb + (_w2 & 0)) in
     let _w3 = fx_write(1, jb + (_p2 & 0), 17) + emit_i64_fd(1, passed, numbuf, scr) in
     let _p3 = put_jp3(jb + (_w3 & 0)) in
     let _w4 = fx_write(1, jb + (_p3 & 0), 34) + emit_i64_fd(1, gp, numbuf, scr) in
     let _p4 = put_jp4(jb + (_w4 & 0)) in
     let _w5 = fx_write(1, jb + (_p4 & 0), 27) + emit_i64_fd(1, failed, numbuf, scr) in
     let _w6 = (ok == 0) ?
       (let _p5 = put_jp5(jb + (_w5 & 0)) in
        let _a = fx_write(1, jb + (_p5 & 0), 13) + emit_i64_fd(1, first_err, numbuf, scr) in
        let _p6 = put_jp6(jb + (_a & 0)) in
        let _b = fx_write(1, jb + (_p6 & 0), 15) + write_cstr(1, res + 32, scr) in
        let _p7 = put_jp7(jb + (_b & 0)) in
        fx_write(1, jb + (_p7 & 0), 1)) : 0 in
     let _w7 = sys_write(1, "}\n", 2) in
     (ok != 0) ? (((_w1+_w2+_w3+_w4+_w5+_w6+_w7) >= 0) ? 0 : 0) : (1 + ((_w1+_w2+_w3+_w4+_w5+_w6+_w7) & 0))) :
    (let _w1 = (ok != 0) ? sys_write(1, "GS_MASTER_SUITES_GATE PASS gates=", 33) : sys_write(1, "GS_MASTER_SUITES_GATE FAIL gates=", 33) in
     let _w2 = emit_i64_fd(1, passed, numbuf, scr) + sys_write(1, "/13 guards=", 11) + emit_i64_fd(1, gp, numbuf, scr) + sys_write(1, "/8 failed=", 10) + emit_i64_fd(1, failed, numbuf, scr) in
     let _w3 = (ok == 0) ? (sys_write(1, " first_err=", 11) + emit_i64_fd(1, first_err, numbuf, scr) + sys_write(1, " first_fail=", 12) + write_cstr(1, res + 32, scr)) : 0 in
     let _w4 = sys_write(1, "\n", 1) in
     (ok != 0) ? (((_w1+_w2+_w3+_w4) >= 0) ? 0 : 0) : (1 + ((_w1+_w2+_w3+_w4) & 0)));

effect(openat, fstat, read, close, proc, write, mmap)
fn run_all(mem:int) -> int =
  let ac = cli_argc() in
  let lit = mem + 137700 in
  let numbuf = mem + 137650 in
  let scr = mem + 133376 in
  let _nf = put_neg_flag(lit) in
  (ac == 2 && cstr_eq(cli_argv_ptr(1), lit + (_nf & 0), scr) != 0) ?
    (let gp = run_neg_tests(mem) in
     let ok = (gp == 8) ? 1 : 0 in
     let _w = ((ok != 0) ? sys_write(1, "NEG_SELF_TEST PASS ", 19) : sys_write(1, "NEG_SELF_TEST FAIL ", 19)) + emit_i64_fd(1, gp, numbuf, scr) + sys_write(1, "\n", 1) in
     (ok != 0) ? ((_w >= 0) ? 0 : 0) : 1) :
  let _cf = put_chk_flag(lit) in
  ((ac == 4 || ac == 5) && cstr_eq(cli_argv_ptr(1), lit + (_cf & 0), scr) != 0) ?
    (let esz = parse_u64(cli_argv_ptr(3), scr) in
     (esz < 0) ? 2 :
     let esha = (ac == 5) ? cli_argv_ptr(4) : 0 in
     let rc = verify_one(cli_argv_ptr(2), esz, esha, 0, 0, 0, 0, 0, mem) in
     let _w = sys_write(1, "CHECK_FILE_RC=", 14) + emit_i64_fd(1, rc, numbuf, scr) + sys_write(1, "\n", 1) in
     (rc == 0) ? ((_w >= 0) ? 0 : 0) : (1 + (_w & 0))) :
  let def_r = mem + 137800 in
  let _dr = put_def_root(def_r) in
  let as0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(mem + 137900, 0, 1), 8, ac), 16, 0), 24, 0), 32, lit), 40, scr), 48, def_r + (_dr & 0)) in
  let asf = iterate(parse_args_step, 32, as0) in
  (rd64le(asf, 24) == 2) ? (let _w = sys_write(2, "ERR_ARGS\n", 9) in (_w >= 0) ? 2 : 2) :
  run_suite(rd64le(asf, 48), rd64le(asf, 16), mem);

effect(openat, fstat, read, close, proc, write, mmap, exit_group)
fn msg_main() -> int =
  let mem = fx_mmap(143360) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
