// Pure-GS zero-libc --cli port of native_app_host_suite_gate.c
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

effect(openat, fstat, close)
fn lstat_fmt(p:int, stbuf:int) -> int =
  let fd = fx_open_nf(p) in
  (fd == (0 - 40)) ? 40960 :
  (fd < 0) ? (0 - 1) :
  let fr = fx_fstat(fd, stbuf) in
  let cl = fx_close(fd + (fr & 0)) in
  (fr < 0) ? (0 - 1) : (rd32le(stbuf, 24) & 61440) + (cl & 0);

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn copy_step(cs:int, i:int) -> int =
  let x = wr_b(rd64le(cs, 0) + rd64le(cs, 16), i, ub(rd64le(cs, 8), i)) in
  (x >= 0) ? cs : cs;

fn join_path(out:int, cap:int, a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr) in
  (la + 1 + lb + 1 > cap) ? (0 - 1) :
  let _ca = iterate(copy_step, la, wr64le(wr64le(wr64le(scr + 64, 0, out), 8, a), 16, 0)) in
  let _sl = wr_b(out + (_ca & 0), la, 47) in
  let _cb = iterate(copy_step, lb, wr64le(wr64le(wr64le(scr + 64, 0, out + (_sl & 0)), 8, b), 16, la + 1)) in
  let _z = wr_b(out + (_cb & 0), la + 1 + lb, 0) in
  (_z >= 0) ? 0 : 0;

effect(write)
fn write_cstr(fd:int, s:int, scr:int) -> int =
  let n = cstr_len(s, scr) in
  (n <= 0) ? 0 : fx_write(fd, s, n);

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn s256_chunk_step(c:int, off:int, src:int, rem:int) -> int =
  let take = (rem > 32768) ? 32768 : rem in
  let u = s256_update(c, src + off, take) in
  c + (u & 0);

fn sha256_hex_buf(sctx:int, buf:int, n:int) -> int =
  let c0 = sctx + s256_init(sctx) in
  let c1 = (n > 0) ? s256_chunk_step(c0, 0, buf, n) : c0 in
  let c2 = (n > 32768) ? s256_chunk_step(c1, 32768, buf, n - 32768) : c1 in
  let c3 = (n > 65536) ? s256_chunk_step(c2, 65536, buf, n - 65536) : c2 in
  let c4 = (n > 98304) ? s256_chunk_step(c3, 98304, buf, n - 98304) : c3 in
  let c5 = (n > 131072) ? s256_chunk_step(c4, 131072, buf, n - 131072) : c4 in
  let c6 = (n > 163840) ? s256_chunk_step(c5, 163840, buf, n - 163840) : c5 in
  let c7 = (n > 196608) ? s256_chunk_step(c6, 196608, buf, n - 196608) : c6 in
  let c8 = (n > 229376) ? s256_chunk_step(c7, 229376, buf, n - 229376) : c7 in
  let f = s256_final_hex(c8) in
  (c8 + 240) + (f & 0);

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

effect(read)
fn read_all_loop(fd:int, buf:int, cap:int, st:int, iters:int) -> int =
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(st, 0, 0), 8, 0), 16, fd), 24, buf), 32, cap) in
  iterate(read_all_step, iters, st0);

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
  let has_dotslash = (n_len0 >= 2 && ub(mbuf, n_off0) == 46 && ub(mbuf, n_off0 + 1) == 47) ? 1 : 0 in
  let n_off = (has_dotslash != 0) ? (n_off0 + 2) : n_off0 in
  let n_len = (has_dotslash != 0) ? (n_len0 - 2) : n_len0 in
  let matched = (hok != 0 && n_len == blen && mem_eq(mbuf + n_off, base, blen, scr + 224) != 0) ? 1 : 0 in
  let _cp = (matched != 0) ? iterate(copy_step, 64, wr64le(wr64le(wr64le(scr + 64, 0, out_hex), 8, mbuf + pos), 16, 0)) : scr in
  wr64le(wr64le(ms + (_cp & 0), 32, nl + 1), 40, found + matched);

fn scan_manifest(mbuf:int, mlen:int, base:int, blen:int, out_hex:int, scr:int) -> int =
  let ms0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 480, 0, mbuf), 8, mlen), 16, base), 24, blen), 32, 0), 40, 0), 48, out_hex), 56, scr) in
  let msf = iterate(scan_manifest_step, 2048, ms0) in
  rd64le(msf, 40);

fn put_lbl_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 99), 1, 104), 2, 114), 3, 111), 4, 109), 5, 105), 6, 117), 7, 109), 8, 0);
fn put_bin_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 99), 35, 104), 36, 114), 37, 111), 38, 109), 39, 105), 40, 117), 41, 109), 42, 47), 43, 99), 44, 104), 45, 114), 46, 111), 47, 109), 48, 105), 49, 117), 50, 109), 51, 95), 52, 104), 53, 111), 54, 115), 55, 116), 56, 95), 57, 112), 58, 111), 59, 108), 60, 105), 61, 99), 62, 121), 63, 95), 64, 99), 65, 111), 66, 114), 67, 101), 68, 46), 69, 101), 70, 108), 71, 102), 72, 0);
fn put_lbl_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 100), 1, 101), 2, 115), 3, 107), 4, 116), 5, 111), 6, 112), 7, 0);
fn put_bin_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 100), 35, 101), 36, 115), 37, 107), 38, 116), 39, 111), 40, 112), 41, 47), 42, 100), 43, 101), 44, 115), 45, 107), 46, 116), 47, 111), 48, 112), 49, 95), 50, 104), 51, 111), 52, 115), 53, 116), 54, 95), 55, 112), 56, 111), 57, 108), 58, 105), 59, 99), 60, 121), 61, 95), 62, 99), 63, 111), 64, 114), 65, 101), 66, 46), 67, 101), 68, 108), 69, 102), 70, 0);
fn put_lbl_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 98), 1, 114), 2, 111), 3, 119), 4, 115), 5, 101), 6, 114), 7, 0);
fn put_bin_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 98), 35, 114), 36, 111), 37, 119), 38, 115), 39, 101), 40, 114), 41, 47), 42, 98), 43, 114), 44, 111), 45, 119), 46, 115), 47, 101), 48, 114), 49, 95), 50, 104), 51, 111), 52, 115), 53, 116), 54, 95), 55, 112), 56, 111), 57, 108), 58, 105), 59, 99), 60, 121), 61, 95), 62, 99), 63, 111), 64, 114), 65, 101), 66, 46), 67, 101), 68, 108), 69, 102), 70, 0);
fn put_selftest(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);
fn put_sums(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 83), 1, 72), 2, 65), 3, 50), 4, 53), 5, 54), 6, 83), 7, 85), 8, 77), 9, 83), 10, 0);

effect(openat, fstat, read, close)
fn manifest_verify(full_path:int, gbuf:int, total:int, mbuf:int, mcap:int, mpath:int, sctx:int, stbuf:int, scr:int) -> int =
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
  (fr < 0) ?
    let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)
  :
  let mode = rd32le(stbuf, 24) & 61440 in
  let sz = rd64le(stbuf, 48) in
  (mode != 32768) ?
    let _cl = fx_close(fd) in (0 - 21) + (_cl & 0)
  : (sz <= 0 || sz >= mcap) ?
    let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)
  :
  let rst = wr64le(wr64le(scr + 320, 0, 0), 8, 0) in
  let rf = read_all_loop(fd, mbuf, mcap, rst, 64) in
  let got = rd64le(rf, 0) in
  let _cl = fx_close(fd + (got & 0)) in
  (got != sz) ? (0 - 22) + (_cl & 0) :
  let _z = wr_b(mbuf, got, 0) in
  let exp_hex = scr + 384 in
  let found = scan_manifest(mbuf + (_z & 0), got, base, blen, exp_hex, scr) in
  (found != 1) ? (0 - 23) :
  let act_hex = sha256_hex_buf(sctx, gbuf, total) in
  (mem_eq(act_hex, exp_hex, 64, scr + 224) != 0) ? 0 : (0 - 20);

effect(openat, fstat, read, close, proc, write)
fn check_core(root:int, label:int, rel_bin:int, bin:int, mpath:int, gbuf:int, mbuf:int, sctx:int, stbuf:int, av:int, ep:int, wst:int, scr:int) -> int =
  (join_path(bin, 1024, root, rel_bin, scr) != 0) ?
    let _w = sys_write(2, "FAIL ERR_PATH_TOO_LONG: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 8 : 8
  :
  let fmt = lstat_fmt(bin, stbuf) in
  (fmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_CORE_MISSING: ", 23) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  : (fmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (fmt != 32768) ?
    let _w = sys_write(2, "FAIL ERR_CORE_NOT_REG: ", 23) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  :
  let fd = fx_open_nf(bin) in
  (fd < 0) ?
    let _w = sys_write(2, "FAIL ERR_OPEN_NOFOLLOW: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  :
  let rst = wr64le(wr64le(scr + 320, 0, 0), 8, 0) in
  let rf = read_all_loop(fd, gbuf, 262144, rst, 256) in
  let total = rd64le(rf, 0) in
  let _cl = fx_close(fd + (total & 0)) in
  (total == (0 - 2)) ?
    let _w = sys_write(2, "FAIL ERR_CORE_TOO_LARGE: ", 25) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  : (total < 0) ?
    let _w = sys_write(2, "FAIL ERR_READ: ", 15) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  :
  let mrc = manifest_verify(bin, gbuf, total, mbuf, 65536, mpath, sctx, stbuf, scr) in
  (mrc != 0) ?
    let _w = sys_write(2, "FAIL ERR_MANIFEST_VERIFY: ", 26) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  :
  let pid = fx_fork() + (_cl & 0) in
  (pid < 0) ?
    let _w = sys_write(2, "FAIL ERR_FORK: ", 15) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (pid == 0) ?
    let arg_s = scr + 512 in
    let _as = put_selftest(arg_s) in
    let _av = wr64le(wr64le(wr64le(av, 0, bin), 8, arg_s + (_as & 0)), 16, 0) in
    let _ep = wr64le(ep, 0, 0) in
    let _er = fx_execve(bin, _av, _ep) in
    (_er < 0) ? 127 : 127
  :
    let _z = wr32le(wst, 0, 0) in
    let w = fx_wait4(pid, wst + (_z & 0)) in
    (w < 0) ?
      let _w = sys_write(2, "FAIL ERR_WAIT4: ", 16) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
    :
      let status = rd32le(wst, 0) in
      let exited = ((status & 127) == 0) ? 1 : 0 in
      let code = (status >> 8) & 255 in
      (exited != 0 && code == 0) ? 0 :
        let _e = sys_write(2, "FAIL ERR_CORE_SELFTEST: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in
        (_e >= 0) ? 11 : 11;

effect(openat, fstat, read, close, proc, write, mmap)
fn run_all(mem:int) -> int =
  let gbuf = mem in
  let mbuf = mem + 262144 in
  let bin = mem + 327680 in
  let mpath = mem + 328704 in
  let sctx = mem + 329728 in
  let stbuf = mem + 330752 in
  let av = mem + 331008 in
  let ep = mem + 331072 in
  let wst = mem + 331104 in
  let lbl_b = mem + 331136 in
  let rbin_b = mem + 331392 in
  let scr = mem + 332800 in
  let argc = cli_argc() in
  (argc != 2) ?
    let _w = sys_write(2, "FAIL ERR_USAGE\n", 15) in (_w >= 0) ? 2 : 2
  :
  let root = cli_argv_ptr(1) in
  (root == 0 || ub(root, 0) == 0) ?
    let _w = sys_write(2, "FAIL ERR_USAGE\n", 15) in (_w >= 0) ? 2 : 2
  :
  let rfmt = lstat_fmt(root, stbuf) in
  (rfmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_MISSING: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (rfmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (rfmt != 16384) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_NOT_DIR: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  :
  let _s1 = put_bin_1(put_lbl_1(lbl_b) - lbl_b + rbin_b) in
  let r1 = check_core(root, lbl_b + (_s1 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r1 != 0) ? r1 :
  let _s2 = put_bin_2(put_lbl_2(lbl_b) - lbl_b + rbin_b) in
  let r2 = check_core(root, lbl_b + (_s2 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r2 != 0) ? r2 :
  let _s3 = put_bin_3(put_lbl_3(lbl_b) - lbl_b + rbin_b) in
  let r3 = check_core(root, lbl_b + (_s3 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r3 != 0) ? r3 :
  let w = sys_write(1, "NATIVE_APP_HOST_SUITE_GATE=PASS cores=3/3 sha256_ok=3/3 selftest=3/3 zero_libc=PASS\n", 84) in
  (w >= 0) ? 0 : 0;

effect(openat, fstat, read, close, proc, write, mmap, exit_group)
fn nah_main() -> int =
  let mem = fx_mmap(360448) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
