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


// Pure-GS zero-libc capability runtime seccomp launcher (gs_cap_seccomp_launch_pure.gs).
// Direct port of selfhost-pure-gs/gates/capability-runtime/gs_cap_seccomp_launch.c.
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
//
// Arena layout at `m` (2,162,688 B = 2097152 + 65536):
//   m +       0 .. 2097151 : file buffer (2 MiB)
//   m + 2097152 .. 2098175 : SHA-256 context (1024 B, hex64 at +240)
//   m + 2098176 .. 2102271 : path buffer (4096 B)
//   m + 2102272 .. 2102783 : BPF sock_filter array (512 B)
//   m + 2102784 .. 2102799 : sock_fprog (16 B)
//   m + 2102800 .. 2102943 : struct stat (144 B, st_mode u32 at +24)
//   m + 2102944 .. 2102951 : wstatus (8 B)
//   m + 2102952 .. 2102959 : rnd (8 B)
//   m + 2102960 .. 2104959 : argv ptr array (up to 249 args + NULL)
//   m + 2104960 .. 2104967 : empty_env (NULL qword)
//   m + 2104968 .. 2109063 : message / compare scratch (4096 B)

fn c_ctx(m:int) -> int = m + 2097152;
fn c_path(m:int) -> int = m + 2098176;
fn c_bpf(m:int) -> int = m + 2102272;
fn c_prog(m:int) -> int = m + 2102784;
fn c_stat(m:int) -> int = m + 2102800;
fn c_wstat(m:int) -> int = m + 2102944;
fn c_rnd(m:int) -> int = m + 2102952;
fn c_argv(m:int) -> int = m + 2102960;
fn c_env(m:int) -> int = m + 2104960;
fn c_msg(m:int) -> int = m + 2104968;

effect(mmap)
fn wr_b(p:int, o:int, v:int) -> int =
  let r = buf_set_byte(p, o, v & 255) in r & 0;

effect(mmap)
fn wr16(p:int, o:int, v:int) -> int =
  let _0 = wr_b(p, o, v) in
  let _1 = wr_b(p, o + 1, v >> 8) in
  (_0 + _1) & 0;

effect(mmap)
fn wr32(p:int, o:int, v:int) -> int =
  let _0 = wr16(p, o, v) in
  let _1 = wr16(p, o + 2, v >> 16) in
  (_0 + _1) & 0;

effect(mmap)
fn wr64(p:int, o:int, v:int) -> int =
  let _0 = wr32(p, o, v) in
  let _1 = wr32(p, o + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn put_c(p:int, o:int, v:int) -> int =
  let _0 = wr_b(p, o, v) in o + 1 + (_0 & 0);

effect(mmap)
fn put_s_step(o:int, i:int, dst:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let _0 = wr_b(dst, o, c) in
  o + 1 + (_0 & 0);

effect(mmap)
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : -1);

effect(mmap)
fn cstr_len(p:int, maxn:int) -> int =
  let r = iterate(cstr_len_step, maxn, -1, p) in
  r >= 0 ? r : maxn;

effect(mmap)
fn argv_len_step(acc:int, i:int, idx:int) -> int =
  acc >= 0 ? acc : (cli_argv_byte(idx, i) == 0 ? i : -1);

effect(mmap)
fn argv_len(idx:int) -> int =
  let r = iterate(argv_len_step, 4096, -1, idx) in
  r >= 0 ? r : 4096;

effect(mmap)
fn argv_eq_step(ok:int, i:int, idx:int, lit:int) -> int =
  ok == 0 ? 0 : (cli_argv_byte(idx, i) == buf_byte(lit, i) ? 1 : 0);

effect(mmap)
fn argv_eq_buf(idx:int, lit:int, n:int) -> int =
  argv_len(idx) == n ? iterate(argv_eq_step, n, 1, idx, lit) : 0;

effect(mmap)
fn buf_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

effect(mmap)
fn buf_eq(a:int, b:int, n:int) -> int =
  iterate(buf_eq_step, n, 1, a, b);

effect(mmap, write)
fn fail_msg(m:int, code:int, msg:int, n:int) -> int =
  let p = c_msg(m) in
  let _0 = wr_b(p, 0, 70) in
  let _1 = wr_b(p, 1, 65) in
  let _2 = wr_b(p, 2, 73) in
  let _3 = wr_b(p, 3, 76) in
  let _4 = wr_b(p, 4, 32) in
  let _w1 = sys_write(2, p + ((_0+_1+_2+_3+_4) & 0), 5) in
  let _w2 = sys_write(2, msg + (_w1 & 0), n) in
  let _nl = wr_b(p, 0, 10) in
  let _w3 = sys_write(2, p + ((_w2+_nl) & 0), 1) in
  code + (_w3 & 0);

effect(mmap)
fn write_str_fail(p:int, s:int) -> int = 0;

// ---- Generated exact literal writers ----
effect(mmap)
fn lit_cmd_selftest(p:int) -> int =
  let s = wr_b(p, 0, 115) + wr_b(p, 1, 101) + wr_b(p, 2, 108) + wr_b(p, 3, 102) + wr_b(p, 4, 116) + wr_b(p, 5, 101) + wr_b(p, 6, 115) + wr_b(p, 7, 116) in
  8 + (s & 0);

effect(mmap)
fn lit_cmd_verify(p:int) -> int =
  let s = wr_b(p, 0, 118) + wr_b(p, 1, 101) + wr_b(p, 2, 114) + wr_b(p, 3, 105) + wr_b(p, 4, 102) + wr_b(p, 5, 121) in
  6 + (s & 0);

effect(mmap)
fn lit_cmd_exec_strict(p:int) -> int =
  let s = wr_b(p, 0, 101) + wr_b(p, 1, 120) + wr_b(p, 2, 101) + wr_b(p, 3, 99) + wr_b(p, 4, 45) + wr_b(p, 5, 115) + wr_b(p, 6, 116) + wr_b(p, 7, 114) + wr_b(p, 8, 105) + wr_b(p, 9, 99) + wr_b(p, 10, 116) in
  11 + (s & 0);

effect(mmap)
fn lit_name_effect_gate(p:int) -> int =
  let s0 = wr_b(p, 0, 103) + wr_b(p, 1, 115) + wr_b(p, 2, 95) + wr_b(p, 3, 99) + wr_b(p, 4, 97) + wr_b(p, 5, 112) + wr_b(p, 6, 95) + wr_b(p, 7, 101) + wr_b(p, 8, 102) + wr_b(p, 9, 102) + wr_b(p, 10, 101) + wr_b(p, 11, 99) + wr_b(p, 12, 116) + wr_b(p, 13, 95) + wr_b(p, 14, 103) + wr_b(p, 15, 97) in
  let s1 = wr_b(p, 16, 116) + wr_b(p, 17, 101) + wr_b(p, 18, 46) + wr_b(p, 19, 101) + wr_b(p, 20, 108) + wr_b(p, 21, 102) in
  22 + ((s0 + s1) & 0);

effect(mmap)
fn lit_name_seccomp_plan(p:int) -> int =
  let s0 = wr_b(p, 0, 103) + wr_b(p, 1, 115) + wr_b(p, 2, 95) + wr_b(p, 3, 99) + wr_b(p, 4, 97) + wr_b(p, 5, 112) + wr_b(p, 6, 95) + wr_b(p, 7, 115) + wr_b(p, 8, 101) + wr_b(p, 9, 99) + wr_b(p, 10, 99) + wr_b(p, 11, 111) + wr_b(p, 12, 109) + wr_b(p, 13, 112) + wr_b(p, 14, 95) + wr_b(p, 15, 112) in
  let s1 = wr_b(p, 16, 108) + wr_b(p, 17, 97) + wr_b(p, 18, 110) + wr_b(p, 19, 46) + wr_b(p, 20, 101) + wr_b(p, 21, 108) + wr_b(p, 22, 102) in
  23 + ((s0 + s1) & 0);

effect(mmap)
fn lit_pin_effect_gate(p:int) -> int =
  let s0 = wr_b(p, 0, 97) + wr_b(p, 1, 97) + wr_b(p, 2, 56) + wr_b(p, 3, 55) + wr_b(p, 4, 101) + wr_b(p, 5, 54) + wr_b(p, 6, 48) + wr_b(p, 7, 97) + wr_b(p, 8, 101) + wr_b(p, 9, 57) + wr_b(p, 10, 51) + wr_b(p, 11, 55) + wr_b(p, 12, 102) + wr_b(p, 13, 49) + wr_b(p, 14, 100) + wr_b(p, 15, 98) in
  let s1 = wr_b(p, 16, 53) + wr_b(p, 17, 57) + wr_b(p, 18, 53) + wr_b(p, 19, 53) + wr_b(p, 20, 100) + wr_b(p, 21, 51) + wr_b(p, 22, 57) + wr_b(p, 23, 97) + wr_b(p, 24, 57) + wr_b(p, 25, 98) + wr_b(p, 26, 97) + wr_b(p, 27, 50) + wr_b(p, 28, 54) + wr_b(p, 29, 100) + wr_b(p, 30, 56) + wr_b(p, 31, 52) in
  let s2 = wr_b(p, 32, 97) + wr_b(p, 33, 55) + wr_b(p, 34, 53) + wr_b(p, 35, 49) + wr_b(p, 36, 56) + wr_b(p, 37, 51) + wr_b(p, 38, 49) + wr_b(p, 39, 54) + wr_b(p, 40, 97) + wr_b(p, 41, 50) + wr_b(p, 42, 56) + wr_b(p, 43, 56) + wr_b(p, 44, 56) + wr_b(p, 45, 99) + wr_b(p, 46, 102) + wr_b(p, 47, 100) in
  let s3 = wr_b(p, 48, 52) + wr_b(p, 49, 100) + wr_b(p, 50, 55) + wr_b(p, 51, 51) + wr_b(p, 52, 101) + wr_b(p, 53, 57) + wr_b(p, 54, 102) + wr_b(p, 55, 48) + wr_b(p, 56, 99) + wr_b(p, 57, 99) + wr_b(p, 58, 101) + wr_b(p, 59, 50) + wr_b(p, 60, 55) + wr_b(p, 61, 51) + wr_b(p, 62, 53) + wr_b(p, 63, 52) in
  64 + ((s0 + s1 + s2 + s3) & 0);

effect(mmap)
fn lit_pin_seccomp_plan(p:int) -> int =
  let s0 = wr_b(p, 0, 53) + wr_b(p, 1, 54) + wr_b(p, 2, 51) + wr_b(p, 3, 102) + wr_b(p, 4, 97) + wr_b(p, 5, 101) + wr_b(p, 6, 52) + wr_b(p, 7, 51) + wr_b(p, 8, 50) + wr_b(p, 9, 52) + wr_b(p, 10, 55) + wr_b(p, 11, 98) + wr_b(p, 12, 52) + wr_b(p, 13, 50) + wr_b(p, 14, 50) + wr_b(p, 15, 48) in
  let s1 = wr_b(p, 16, 49) + wr_b(p, 17, 102) + wr_b(p, 18, 97) + wr_b(p, 19, 102) + wr_b(p, 20, 50) + wr_b(p, 21, 102) + wr_b(p, 22, 102) + wr_b(p, 23, 100) + wr_b(p, 24, 52) + wr_b(p, 25, 50) + wr_b(p, 26, 56) + wr_b(p, 27, 98) + wr_b(p, 28, 98) + wr_b(p, 29, 51) + wr_b(p, 30, 56) + wr_b(p, 31, 100) in
  let s2 = wr_b(p, 32, 54) + wr_b(p, 33, 101) + wr_b(p, 34, 99) + wr_b(p, 35, 48) + wr_b(p, 36, 102) + wr_b(p, 37, 49) + wr_b(p, 38, 100) + wr_b(p, 39, 50) + wr_b(p, 40, 99) + wr_b(p, 41, 102) + wr_b(p, 42, 99) + wr_b(p, 43, 51) + wr_b(p, 44, 48) + wr_b(p, 45, 55) + wr_b(p, 46, 99) + wr_b(p, 47, 101) in
  let s3 = wr_b(p, 48, 98) + wr_b(p, 49, 51) + wr_b(p, 50, 48) + wr_b(p, 51, 48) + wr_b(p, 52, 97) + wr_b(p, 53, 99) + wr_b(p, 54, 100) + wr_b(p, 55, 101) + wr_b(p, 56, 57) + wr_b(p, 57, 50) + wr_b(p, 58, 99) + wr_b(p, 59, 99) + wr_b(p, 60, 51) + wr_b(p, 61, 98) + wr_b(p, 62, 52) + wr_b(p, 63, 56) in
  64 + ((s0 + s1 + s2 + s3) & 0);

effect(mmap)
fn lit_err_file_missing(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 70) + wr_b(p, 5, 73) + wr_b(p, 6, 76) + wr_b(p, 7, 69) + wr_b(p, 8, 95) + wr_b(p, 9, 77) + wr_b(p, 10, 73) + wr_b(p, 11, 83) + wr_b(p, 12, 83) + wr_b(p, 13, 73) + wr_b(p, 14, 78) + wr_b(p, 15, 71) in
  16 + (s & 0);

effect(mmap)
fn lit_err_target_missing(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 84) + wr_b(p, 5, 65) + wr_b(p, 6, 82) + wr_b(p, 7, 71) + wr_b(p, 8, 69) + wr_b(p, 9, 84) + wr_b(p, 10, 95) + wr_b(p, 11, 77) + wr_b(p, 12, 73) + wr_b(p, 13, 83) + wr_b(p, 14, 83) + wr_b(p, 15, 73) in
  let s1 = wr_b(p, 16, 78) + wr_b(p, 17, 71) in
  18 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_symlink(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 83) + wr_b(p, 5, 89) + wr_b(p, 6, 77) + wr_b(p, 7, 76) + wr_b(p, 8, 73) + wr_b(p, 9, 78) + wr_b(p, 10, 75) in
  11 + (s & 0);

effect(mmap)
fn lit_err_not_reg(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 78) + wr_b(p, 5, 79) + wr_b(p, 6, 84) + wr_b(p, 7, 95) + wr_b(p, 8, 82) + wr_b(p, 9, 69) + wr_b(p, 10, 71) in
  11 + (s & 0);

effect(mmap)
fn lit_err_open_nofollow(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 79) + wr_b(p, 5, 80) + wr_b(p, 6, 69) + wr_b(p, 7, 78) + wr_b(p, 8, 95) + wr_b(p, 9, 78) + wr_b(p, 10, 79) + wr_b(p, 11, 70) + wr_b(p, 12, 79) + wr_b(p, 13, 76) + wr_b(p, 14, 76) + wr_b(p, 15, 79) in
  let s1 = wr_b(p, 16, 87) in
  17 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_read(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 82) + wr_b(p, 5, 69) + wr_b(p, 6, 65) + wr_b(p, 7, 68) in
  8 + (s & 0);

effect(mmap)
fn lit_err_path_too_long(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 80) + wr_b(p, 5, 65) + wr_b(p, 6, 84) + wr_b(p, 7, 72) + wr_b(p, 8, 95) + wr_b(p, 9, 84) + wr_b(p, 10, 79) + wr_b(p, 11, 79) + wr_b(p, 12, 95) + wr_b(p, 13, 76) + wr_b(p, 14, 79) + wr_b(p, 15, 78) in
  let s1 = wr_b(p, 16, 71) in
  17 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_pin_effect(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 80) + wr_b(p, 5, 73) + wr_b(p, 6, 78) + wr_b(p, 7, 95) + wr_b(p, 8, 69) + wr_b(p, 9, 70) + wr_b(p, 10, 70) + wr_b(p, 11, 69) + wr_b(p, 12, 67) + wr_b(p, 13, 84) + wr_b(p, 14, 95) + wr_b(p, 15, 71) in
  let s1 = wr_b(p, 16, 65) + wr_b(p, 17, 84) + wr_b(p, 18, 69) + wr_b(p, 19, 95) + wr_b(p, 20, 77) + wr_b(p, 21, 73) + wr_b(p, 22, 83) + wr_b(p, 23, 77) + wr_b(p, 24, 65) + wr_b(p, 25, 84) + wr_b(p, 26, 67) + wr_b(p, 27, 72) in
  28 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_pin_plan(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 80) + wr_b(p, 5, 73) + wr_b(p, 6, 78) + wr_b(p, 7, 95) + wr_b(p, 8, 83) + wr_b(p, 9, 69) + wr_b(p, 10, 67) + wr_b(p, 11, 67) + wr_b(p, 12, 79) + wr_b(p, 13, 77) + wr_b(p, 14, 80) + wr_b(p, 15, 95) in
  let s1 = wr_b(p, 16, 80) + wr_b(p, 17, 76) + wr_b(p, 18, 65) + wr_b(p, 19, 78) + wr_b(p, 20, 95) + wr_b(p, 21, 77) + wr_b(p, 22, 73) + wr_b(p, 23, 83) + wr_b(p, 24, 77) + wr_b(p, 25, 65) + wr_b(p, 26, 84) + wr_b(p, 27, 67) + wr_b(p, 28, 72) in
  29 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_fork(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 70) + wr_b(p, 5, 79) + wr_b(p, 6, 82) + wr_b(p, 7, 75) in
  8 + (s & 0);

effect(mmap)
fn lit_err_wait4(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 87) + wr_b(p, 5, 65) + wr_b(p, 6, 73) + wr_b(p, 7, 84) + wr_b(p, 8, 52) in
  9 + (s & 0);

effect(mmap)
fn lit_err_seccomp_fail(p:int) -> int =
  let s0 = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 75) + wr_b(p, 5, 69) + wr_b(p, 6, 82) + wr_b(p, 7, 78) + wr_b(p, 8, 69) + wr_b(p, 9, 76) + wr_b(p, 10, 95) + wr_b(p, 11, 83) + wr_b(p, 12, 69) + wr_b(p, 13, 67) + wr_b(p, 14, 67) + wr_b(p, 15, 79) in
  let s1 = wr_b(p, 16, 77) + wr_b(p, 17, 80) + wr_b(p, 18, 95) + wr_b(p, 19, 70) + wr_b(p, 20, 65) + wr_b(p, 21, 73) + wr_b(p, 22, 76) in
  23 + ((s0 + s1) & 0);

effect(mmap)
fn lit_err_prctl(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 80) + wr_b(p, 5, 82) + wr_b(p, 6, 67) + wr_b(p, 7, 84) + wr_b(p, 8, 76) in
  9 + (s & 0);

effect(mmap)
fn lit_err_seccomp(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 83) + wr_b(p, 5, 69) + wr_b(p, 6, 67) + wr_b(p, 7, 67) + wr_b(p, 8, 79) + wr_b(p, 9, 77) + wr_b(p, 10, 80) in
  11 + (s & 0);

effect(mmap)
fn lit_err_execve(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 69) + wr_b(p, 5, 88) + wr_b(p, 6, 69) + wr_b(p, 7, 67) + wr_b(p, 8, 86) + wr_b(p, 9, 69) in
  10 + (s & 0);

effect(mmap)
fn lit_err_usage(p:int) -> int =
  let s = wr_b(p, 0, 69) + wr_b(p, 1, 82) + wr_b(p, 2, 82) + wr_b(p, 3, 95) + wr_b(p, 4, 85) + wr_b(p, 5, 83) + wr_b(p, 6, 65) + wr_b(p, 7, 71) + wr_b(p, 8, 69) in
  9 + (s & 0);

effect(mmap)
fn lit_pass_selftest(p:int) -> int =
  let s0 = wr_b(p, 0, 67) + wr_b(p, 1, 65) + wr_b(p, 2, 80) + wr_b(p, 3, 95) + wr_b(p, 4, 83) + wr_b(p, 5, 69) + wr_b(p, 6, 67) + wr_b(p, 7, 67) + wr_b(p, 8, 79) + wr_b(p, 9, 77) + wr_b(p, 10, 80) + wr_b(p, 11, 95) + wr_b(p, 12, 76) + wr_b(p, 13, 65) + wr_b(p, 14, 85) + wr_b(p, 15, 78) in
  let s1 = wr_b(p, 16, 67) + wr_b(p, 17, 72) + wr_b(p, 18, 95) + wr_b(p, 19, 83) + wr_b(p, 20, 69) + wr_b(p, 21, 76) + wr_b(p, 22, 70) + wr_b(p, 23, 84) + wr_b(p, 24, 69) + wr_b(p, 25, 83) + wr_b(p, 26, 84) + wr_b(p, 27, 61) + wr_b(p, 28, 80) + wr_b(p, 29, 65) + wr_b(p, 30, 83) + wr_b(p, 31, 83) in
  let s2 = wr_b(p, 32, 32) + wr_b(p, 33, 107) + wr_b(p, 34, 101) + wr_b(p, 35, 114) + wr_b(p, 36, 110) + wr_b(p, 37, 101) + wr_b(p, 38, 108) + wr_b(p, 39, 95) + wr_b(p, 40, 98) + wr_b(p, 41, 112) + wr_b(p, 42, 102) + wr_b(p, 43, 61) + wr_b(p, 44, 69) + wr_b(p, 45, 78) + wr_b(p, 46, 70) + wr_b(p, 47, 79) in
  let s3 = wr_b(p, 48, 82) + wr_b(p, 49, 67) + wr_b(p, 50, 69) + wr_b(p, 51, 68) + wr_b(p, 52, 32) + wr_b(p, 53, 98) + wr_b(p, 54, 108) + wr_b(p, 55, 111) + wr_b(p, 56, 99) + wr_b(p, 57, 107) + wr_b(p, 58, 101) + wr_b(p, 59, 100) + wr_b(p, 60, 95) + wr_b(p, 61, 115) + wr_b(p, 62, 121) + wr_b(p, 63, 115) in
  let s4 = wr_b(p, 64, 99) + wr_b(p, 65, 97) + wr_b(p, 66, 108) + wr_b(p, 67, 108) + wr_b(p, 68, 61) + wr_b(p, 69, 103) + wr_b(p, 70, 101) + wr_b(p, 71, 116) + wr_b(p, 72, 114) + wr_b(p, 73, 97) + wr_b(p, 74, 110) + wr_b(p, 75, 100) + wr_b(p, 76, 111) + wr_b(p, 77, 109) + wr_b(p, 78, 32) + wr_b(p, 79, 101) in
  let s5 = wr_b(p, 80, 114) + wr_b(p, 81, 114) + wr_b(p, 82, 110) + wr_b(p, 83, 111) + wr_b(p, 84, 61) + wr_b(p, 85, 69) + wr_b(p, 86, 80) + wr_b(p, 87, 69) + wr_b(p, 88, 82) + wr_b(p, 89, 77) + wr_b(p, 90, 10) in
  91 + ((s0 + s1 + s2 + s3 + s4 + s5) & 0);

effect(mmap)
fn lit_pass_suite(p:int) -> int =
  let s0 = wr_b(p, 0, 67) + wr_b(p, 1, 65) + wr_b(p, 2, 80) + wr_b(p, 3, 95) + wr_b(p, 4, 83) + wr_b(p, 5, 85) + wr_b(p, 6, 73) + wr_b(p, 7, 84) + wr_b(p, 8, 69) + wr_b(p, 9, 95) + wr_b(p, 10, 71) + wr_b(p, 11, 65) + wr_b(p, 12, 84) + wr_b(p, 13, 69) + wr_b(p, 14, 61) + wr_b(p, 15, 80) in
  let s1 = wr_b(p, 16, 65) + wr_b(p, 17, 83) + wr_b(p, 18, 83) + wr_b(p, 19, 32) + wr_b(p, 20, 112) + wr_b(p, 21, 105) + wr_b(p, 22, 110) + wr_b(p, 23, 110) + wr_b(p, 24, 101) + wr_b(p, 25, 100) + wr_b(p, 26, 61) + wr_b(p, 27, 50) + wr_b(p, 28, 47) + wr_b(p, 29, 50) + wr_b(p, 30, 32) + wr_b(p, 31, 107) in
  let s2 = wr_b(p, 32, 101) + wr_b(p, 33, 114) + wr_b(p, 34, 110) + wr_b(p, 35, 101) + wr_b(p, 36, 108) + wr_b(p, 37, 95) + wr_b(p, 38, 98) + wr_b(p, 39, 112) + wr_b(p, 40, 102) + wr_b(p, 41, 61) + wr_b(p, 42, 69) + wr_b(p, 43, 78) + wr_b(p, 44, 70) + wr_b(p, 45, 79) + wr_b(p, 46, 82) + wr_b(p, 47, 67) in
  let s3 = wr_b(p, 48, 69) + wr_b(p, 49, 68) + wr_b(p, 50, 10) in
  51 + ((s0 + s1 + s2 + s3) & 0);

// ---- Path helpers ----
effect(mmap)
fn copy_argv_to(dst:int, off:int, idx:int, n:int) -> int =
  iterate(copy_argv_step, n, off, dst, idx);

effect(mmap)
fn copy_argv_step(o:int, i:int, dst:int, idx:int) -> int =
  let _0 = wr_b(dst, o, cli_argv_byte(idx, i)) in
  o + 1 + (_0 & 0);

effect(mmap)
fn copy_buf_step(o:int, i:int, dst:int, src:int) -> int =
  let _0 = wr_b(dst, o, buf_byte(src, i)) in
  o + 1 + (_0 & 0);

effect(mmap)
fn join_path(m:int, dir_idx:int, name_buf:int, name_len:int) -> int =
  let dl = argv_len(dir_idx) in
  dl + name_len + 2 >= 4096 ? -1 :
  let p = c_path(m) in
  let o1 = copy_argv_to(p, 0, dir_idx, dl) in
  let o2 = (dl > 0 && cli_argv_byte(dir_idx, dl - 1) != 47) ? put_c(p, o1, 47) : o1 in
  let o3 = iterate(copy_buf_step, name_len, o2, p, name_buf) in
  let _z = wr_b(p, o3, 0) in
  o3 + (_z & 0);

// ---- File loader (lstat + O_NOFOLLOW + read up to 2 MiB) ----
effect(mmap, openat, read, write, close)
fn read_loop_step(acc:int, i:int, fd:int, buf:int) -> int =
  acc < 0 ? acc :
  acc >= 2097152 ? (
    let pr = sys_read(fd, buf + 2097152 + 10000, 1) in
    pr > 0 ? -6 : (pr < 0 ? -6 : acc)
  ) :
  let r = sys_read(fd, buf + acc, 2097152 - acc) in
  r < 0 ? -6 : (r == 0 ? acc : acc + r);

// Wait: read_loop returns total bytes read, or negative error:
// -3 ERR_FILE_MISSING/NOT_REG, -4 ERR_SYMLINK/OPEN_NOFOLLOW, -6 ERR_FILE_TOO_LARGE/READ
effect(mmap, openat, read, write, close)
fn read_all(fd:int, m:int) -> int =
  let cap = 2097152 in
  iterate(read_chunk_step, 1024, 0, fd, m, cap);

effect(mmap, read)
fn read_chunk_step(acc:int, i:int, fd:int, m:int, cap:int) -> int =
  let done = acc & 4611686018427387904 in
  done != 0 ? acc :
  acc < 0 ? acc :
  let off = acc in
  off >= cap ? (
    let pr = sys_read(fd, c_msg(m), 1) in
    pr > 0 ? -6 : (pr < 0 ? -6 : (off | 4611686018427387904))
  ) :
  let r = sys_read(fd, m + off, cap - off) in
  r < 0 ? -6 : (r == 0 ? (off | 4611686018427387904) : off + r);

effect(mmap, openat, read, write, close)
fn load_file(m:int, path:int) -> int =
  let st = c_stat(m) in
  let lrc = sys_lstat(path, st) in
  lrc < 0 ? -31 :
  let mode = rd_u32_le(st, 24) & 61440 in
  mode == 40960 ? -41 :
  mode != 32768 ? -32 :
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? -42 :
  let r = read_all(fd, m) in
  let _cl = sys_close(fd + (r & 0)) in
  r < 0 ? -61 : (r & 4611686018427387903) + (_cl & 0);

// ---- BPF allowlist builder ----
effect(mmap)
fn bpf_insn(b:int, idx:int, code:int, jt:int, jf:int, k:int) -> int =
  let o = idx * 8 in
  let _0 = wr16(b, o, code) in
  let _1 = wr_b(b, o + 2, jt) in
  let _2 = wr_b(b, o + 3, jf) in
  let _3 = wr32(b, o + 4, k) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn bpf_allow(b:int, idx:int, nr:int) -> int =
  let _0 = bpf_insn(b, idx, 21, 0, 1, nr) in
  let _1 = bpf_insn(b, idx + 1, 6, 0, 0, 2147418112) in
  (_0 + _1) & 0;

effect(mmap)
fn build_bpf_6(m:int) -> int =
  let b = c_bpf(m) in
  let _0 = bpf_insn(b, 0, 32, 0, 0, 4) in
  let _1 = bpf_insn(b, 1, 21, 1, 0, 3221225534) in
  let _2 = bpf_insn(b, 2, 6, 0, 0, 2147483648) in
  let _3 = bpf_insn(b, 3, 32, 0, 0, 0) in
  let _4 = bpf_allow(b, 4, 60) in
  let _5 = bpf_allow(b, 6, 231) in
  let _6 = bpf_allow(b, 8, 12) in
  let _7 = bpf_allow(b, 10, 9) in
  let _8 = bpf_allow(b, 12, 11) in
  let _9 = bpf_allow(b, 14, 1) in
  let _10 = bpf_insn(b, 16, 6, 0, 0, 327681) in
  let p = c_prog(m) in
  let _p0 = wr16(p, 0, 17) in
  let _p1 = wr64(p, 8, b) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_p0+_p1) & 0;

effect(mmap)
fn build_bpf_7(m:int) -> int =
  let b = c_bpf(m) in
  let _0 = bpf_insn(b, 0, 32, 0, 0, 4) in
  let _1 = bpf_insn(b, 1, 21, 1, 0, 3221225534) in
  let _2 = bpf_insn(b, 2, 6, 0, 0, 2147483648) in
  let _3 = bpf_insn(b, 3, 32, 0, 0, 0) in
  let _4 = bpf_allow(b, 4, 60) in
  let _5 = bpf_allow(b, 6, 231) in
  let _6 = bpf_allow(b, 8, 12) in
  let _7 = bpf_allow(b, 10, 9) in
  let _8 = bpf_allow(b, 12, 11) in
  let _9 = bpf_allow(b, 14, 1) in
  let _10 = bpf_allow(b, 16, 59) in
  let _11 = bpf_insn(b, 18, 6, 0, 0, 327681) in
  let p = c_prog(m) in
  let _p0 = wr16(p, 0, 19) in
  let _p1 = wr64(p, 8, b) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_p0+_p1) & 0;

effect(mmap, openat, read, write, close, fork, wait4, exit_group)
fn run_kernel_selftest(m:int) -> int =
  let _b = build_bpf_6(m) in
  let pid = sys_fork() + (_b & 0) in
  pid < 0 ? -1 :
  pid == 0 ? (
    let r1 = sys_prctl(38, 1) in
    r1 < 0 ? sys_exit(91) :
    let r2 = sys_seccomp(1, 0, c_prog(m) + (r1 & 0)) in
    r2 < 0 ? sys_exit(92) :
    let r3 = sys_getrandom(c_rnd(m), 4, 0 + (r2 & 0)) in
    r3 == -1 ? sys_exit(0) : sys_exit(93)
  ) :
  let ws = c_wstat(m) in
  let _z = wr32(ws, 0, 0) in
  let wr = sys_wait4(pid, ws + (_z & 0), 0, 0) in
  wr < 0 ? -2 :
  let wv = rd_u32_le(ws, 0) in
  let sig = wv & 127 in
  let code = (wv >> 8) & 255 in
  (sig != 0 || code != 0) ? -3 : 1;

effect(mmap, openat, read, write, close, fork, wait4, exit_group)
fn report_load_err(m:int, rc:int) -> int =
  let p = c_msg(m) + 512 in
  rc == -31 ? fail_msg(m, 3, p, lit_err_file_missing(p)) :
  rc == -41 ? fail_msg(m, 4, p, lit_err_symlink(p)) :
  rc == -32 ? fail_msg(m, 3, p, lit_err_not_reg(p)) :
  rc == -42 ? fail_msg(m, 4, p, lit_err_open_nofollow(p)) :
  fail_msg(m, 6, p, lit_err_read(p));

effect(mmap, openat, read, write, close, fork, wait4, exit_group)
fn verify_one(m:int, dir_idx:int, name_len:int, pin_len:int) -> int =
  let np = c_msg(m) + 1024 in
  let pp = c_msg(m) + 1536 in
  let jp = join_path(m, dir_idx, np, name_len) in
  jp < 0 ? fail_msg(m, 2, c_msg(m) + 512, lit_err_path_too_long(c_msg(m) + 512)) :
  let n = load_file(m, c_path(m) + (jp & 0)) in
  n < 0 ? report_load_err(m, n) :
  let c = c_ctx(m) in
  let _i = s256_init(c) in
  let _u = s256_update(c + (_i & 0), m, n) in
  let _f = s256_final_hex(c + (_u & 0)) in
  buf_eq(c + 240 + (_f & 0), pp, pin_len) == 1 ? 0 : -9;

effect(mmap, openat, read, write, close, fork, wait4, exit_group)
fn do_verify(m:int) -> int =
  let np = c_msg(m) + 1024 in
  let pp = c_msg(m) + 1536 in
  let nl1 = lit_name_effect_gate(np) in
  let pl1 = lit_pin_effect_gate(pp) in
  let r1 = verify_one(m, 2, nl1, pl1) in
  r1 != 0 ? (r1 == -9 ? fail_msg(m, 9, c_msg(m) + 512, lit_err_pin_effect(c_msg(m) + 512)) : r1) :
  let nl2 = lit_name_seccomp_plan(np) in
  let pl2 = lit_pin_seccomp_plan(pp) in
  let r2 = verify_one(m, 2, nl2, pl2) in
  r2 != 0 ? (r2 == -9 ? fail_msg(m, 9, c_msg(m) + 512, lit_err_pin_plan(c_msg(m) + 512)) : r2) :
  let st = run_kernel_selftest(m) in
  st < 0 ? (st == -1 ? fail_msg(m, 11, c_msg(m) + 512, lit_err_fork(c_msg(m) + 512)) :
            st == -2 ? fail_msg(m, 11, c_msg(m) + 512, lit_err_wait4(c_msg(m) + 512)) :
            fail_msg(m, 11, c_msg(m) + 512, lit_err_seccomp_fail(c_msg(m) + 512))) :
  let _w = sys_write(1, c_msg(m) + 512, lit_pass_suite(c_msg(m) + 512)) in
  _w & 0;

effect(mmap)
fn fill_argv_step(acc:int, i:int, dst:int) -> int =
  let _0 = wr64(dst, i * 8, cli_argv_ptr(i + 2)) in
  acc + (_0 & 0);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn do_exec_strict(m:int, argc:int) -> int =
  let target = cli_argv_ptr(2) in
  let st = c_stat(m) in
  let lrc = sys_lstat(target, st) in
  lrc < 0 ? fail_msg(m, 3, c_msg(m) + 512, lit_err_target_missing(c_msg(m) + 512)) :
  let mode = rd_u32_le(st, 24) & 61440 in
  mode == 40960 ? fail_msg(m, 4, c_msg(m) + 512, lit_err_symlink(c_msg(m) + 512)) :
  mode != 32768 ? fail_msg(m, 3, c_msg(m) + 512, lit_err_not_reg(c_msg(m) + 512)) :
  let _b = build_bpf_7(m) in
  let cnt = argc - 2 in
  let av = c_argv(m) in
  let _fa = (cnt > 0 && cnt < 248) ? iterate(fill_argv_step, cnt, 0, av) : 0 in
  let _z0 = wr64(av, cnt * 8, 0) in
  let _e0 = wr64(c_env(m), 0, 0) in
  let dep = (_b + _fa + _z0 + _e0) & 0 in
  let r1 = sys_prctl(38, 1 + dep) in
  r1 < 0 ? fail_msg(m, 12, c_msg(m) + 512, lit_err_prctl(c_msg(m) + 512)) :
  let r2 = sys_seccomp(1, 0, c_prog(m) + (r1 & 0)) in
  r2 < 0 ? fail_msg(m, 12, c_msg(m) + 512, lit_err_seccomp(c_msg(m) + 512)) :
  let _ex = sys_execve(target, av + (r2 & 0), c_env(m)) in
  fail_msg(m, 12, c_msg(m) + 512, lit_err_execve(c_msg(m) + 512)) + (_ex & 0);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn do_selftest(m:int) -> int =
  let st = run_kernel_selftest(m) in
  st < 0 ? (st == -1 ? fail_msg(m, 11, c_msg(m) + 512, lit_err_fork(c_msg(m) + 512)) :
            st == -2 ? fail_msg(m, 11, c_msg(m) + 512, lit_err_wait4(c_msg(m) + 512)) :
            fail_msg(m, 11, c_msg(m) + 512, lit_err_seccomp_fail(c_msg(m) + 512))) :
  let _w = sys_write(1, c_msg(m) + 512, lit_pass_selftest(c_msg(m) + 512)) in
  _w & 0;

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  let m = sys_mmap_rw(2162688) in
  m <= 0 ? sys_exit(1) :
  let lp = c_msg(m) + 2048 in
  (argc == 2 && argv_eq_buf(1, lp, lit_cmd_selftest(lp)) == 1) ? sys_exit(do_selftest(m)) :
  (argc == 3 && argv_eq_buf(1, lp, lit_cmd_verify(lp)) == 1) ? sys_exit(do_verify(m)) :
  (argc >= 4 && argv_eq_buf(1, lp, lit_cmd_exec_strict(lp)) == 1) ? sys_exit(do_exec_strict(m, argc)) :
  sys_exit(fail_msg(m, 2, c_msg(m) + 512, lit_err_usage(c_msg(m) + 512)));
