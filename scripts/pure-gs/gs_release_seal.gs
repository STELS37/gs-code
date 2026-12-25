// Pure-GS ABI v2 zero-libc Release Checksum Seal (replaces scripts/gs-release-check.sh subprocess loop).
// Modes:
//   gs_release_seal.elf [--root <repo>]
//   gs_release_seal.elf --sums <dir>
//   gs_release_seal.elf --sha256 <file>
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (0..31=h0..h7, 32..63=len/blk? No: 0..31=H[0..7], 32..95=block[64],
//                           96..103=total_bits, 104..111=blen, 240..303=hex64, 320..575=K[0..63], 640..895=W[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem,
//                           8464=total_files, 8472=fail_cnt,
//                           8480=seal_len, 8488=dir_count, 8496=dir_elfs,
//                           8504=s1s5_ok, 8512=bench_elfs, 8520=bench_files,
//                           8528=contracts_ok, 8536=contracts_total,
//                           8544=sub_ok, 8552=sub_total,
//                           8560=sums_len, 8568=sums_pos,
//                           8576=dents_n, 8584=dents_pos,
//                           8592=sub_cnt, 8600=sort_i
//   b +   8720 ..    9231 : root_path (512 B)
//   b +   9232 ..    9743 : cur_dir (512 B, relative to root)
//   b +   9744 ..   10255 : full_dir (512 B)
//   b +  10256 ..   10767 : full_path (512 B)
//   b +  10768 ..   11279 : entry_rel (512 B)
//   b +  11280 ..   11535 : exp_hex (256 B)
//   b +  11536 ..   11791 : tmp_name (256 B)
//   b +  11792 ..   12047 : label_buf (256 B)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b +  98304 ..  229375 : SHA256SUMS file buf (131072 B)
//   b + 262144 ..  524287 : seal lines buf (262144 B)
//   b + 524288 ..  540671 : sorted subsystem names (256 * 64 = 16384 B)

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

// ---- String / Path helpers ----
effect(mmap)
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : acc);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 512, 0 - 1, p) in
  r < 0 ? 512 : r;

effect(mmap)
fn copy_bytes_step(acc:int, i:int, dst:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(acc, i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_bytes(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(copy_bytes_step, n, src, dst) & 0);

effect(mmap)
fn trim_slash(p:int, len:int) -> int =
  (len > 1 && buf_byte(p, len - 1) == 47) ? len - 1 : len;

effect(mmap)
fn join_into(dst:int, a:int, b:int) -> int =
  let la = trim_slash(a, cstr_len(a)) in
  let lb = cstr_len(b) in
  let ns = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + ns + lb + 1 > 511) ? (0 - 1) :
  let _0 = copy_bytes(dst, a, la) in
  let _1 = ns == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = copy_bytes(dst + la + ns, b, lb) in
  let _3 = buf_set_byte(dst + la + ns + lb, 0, 0) in
  (_0+_1+_2+_3) >= 0 ? (la + ns + lb) : (0 - 1);

effect(mmap)
fn eq_bytes_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(b, i) == buf_byte(b + 240, i) ? 1 : 0);

effect(mmap)
fn ends_with_elf(p:int, n:int) -> int =
  (n >= 4 && buf_byte(p, n - 4) == 46 && buf_byte(p, n - 3) == 101 &&
   buf_byte(p, n - 2) == 108 && buf_byte(p, n - 1) == 102) ? 1 : 0;

// ---- Streaming file SHA-256 -> hex64 at b+240 ----
effect(openat, read, close, mmap)
fn hash_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let rem = rd_u64_le(b, 8456) in
  rem == 0 ? 1 :
  let want = rem < 65536 ? rem : 65536 in
  let fd = rd_u64_le(b, 8448) in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? 2 :
  let _u = s256_update(b, b + 32768, got) in
  let _r = wr_u64_le(b + (_u & 0), 8456, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap)
fn sha256_file_hex(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let okm = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  okm == 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) :
  let _si = s256_init(b) in
  let _wf = wr_u64_le(b + (_si & 0), 8448, fd) in
  let _wr = wr_u64_le(b + (_wf & 0), 8456, sz) in
  let b1 = b + ((_si + _wf + _wr) & 0) in
  let st = sz == 0 ? 1 : iterate(hash_chunk_step, 16384, 0, b1) in
  let _cl = sys_close(fd + (st & 0)) in
  (st == 1 && _cl == 0) ? (let _fx = s256_final_hex(b1 + (_cl & 0)) in 1 + (_fx & 0)) : 0;

// ---- Append canonical line "<hex64>  <full_path>\n" to seal buf (b + 262144) ----
effect(mmap)
fn append_seal_line(b:int, path:int) -> int =
  let plen = cstr_len(path) in
  let slen = rd_u64_le(b, 8480) in
  (slen + 64 + 2 + plen + 1 > 262140) ? (0 - 1) :
  let _0 = copy_bytes(b + 262144 + slen, b + 240, 64) in
  let _1 = buf_set_byte(b + 262144 + slen, 64, 32) in
  let _2 = buf_set_byte(b + 262144 + slen, 65, 32) in
  let _3 = copy_bytes(b + 262144 + slen + 66, path, plen) in
  let _4 = buf_set_byte(b + 262144 + slen + 66 + plen, 0, 10) in
  wr_u64_le(b + ((_0+_1+_2+_3+_4) & 0), 8480, slen + 67 + plen);

effect(openat, read, close, write, mmap)
fn check_s1s5_one(b:int, name_off:int) -> int =
  let _jd = join_into(b + 10256, b + 8720, name_off) in
  _jd < 0 ? wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) :
  sha256_file_hex(b, b + 10256) == 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_S1_S5=MISSING path=", 35) in
     let _w1 = sys_write(1, b + 10256, cstr_len(b + 10256)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  let _as = append_seal_line(b, name_off) in
  let _ok = wr_u64_le(b + (_as & 0), 8504, rd_u64_le(b + (_as & 0), 8504) + 1) in
  let _tf = wr_u64_le(b + (_ok & 0), 8464, rd_u64_le(b + (_ok & 0), 8464) + 1) in
  _tf & 0;

// ---- Read SHA256SUMS file into b+98304 (max 131071 B) ----
effect(openat, read, close, mmap)
fn read_sums_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let okm = (fst == 0 && (mode / 4096) % 16 == 8 && sz < 131072) ? 1 : 0 in
  okm == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sz == 0 ? 0 : sys_read(fd, b + 98304, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, 98304 + got, 0) in got + (_z & 0)) : (0 - 1);

effect(mmap)
fn find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : acc);

effect(mmap)
fn is_hex64_at_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(p, i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(mmap)
fn cmp_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let e0 = buf_byte(b, 11280 + i) in
  let e = (e0 >= 65 && e0 <= 70) ? e0 + 32 : e0 in
  e == buf_byte(b, 240 + i) ? 1 : 0;

// ---- Verify one SHA256SUMS line ----
effect(openat, read, close, write, mmap)
fn sums_line_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let len = rd_u64_le(b, 8560) in
  let pos = rd_u64_le(b, 8568) in
  pos >= len ? 1 :
  let rem = len - pos in
  let nl_off = iterate(find_nl_step, rem, 0 - 1, b + 98304 + pos) in
  let llen = nl_off < 0 ? rem : nl_off in
  let next_p = nl_off < 0 ? len : (pos + nl_off + 1) in
  let _wp = wr_u64_le(b, 8568, next_p) in
  let b0 = b + (_wp & 0) in
  let l0 = (llen > 0 && buf_byte(b0, 98304 + pos + llen - 1) == 13) ? llen - 1 : llen in
  (l0 == 0 || buf_byte(b0, 98304 + pos) == 35) ? 0 :
  (l0 < 67 || iterate(is_hex64_at_step, 64, 1, b0 + 98304 + pos) == 0 ||
   buf_byte(b0, 98304 + pos + 64) != 32) ?
    (let _wf = wr_u64_le(b0, 8472, rd_u64_le(b0, 8472) + 1) in _wf & 0) :
  let _ce = copy_bytes(b0 + 11280, b0 + 98304 + pos, 64) in
  let _ze = buf_set_byte(b0 + 11280, 64, 0) in
  let pskip = (buf_byte(b0, 98304 + pos + 65) == 32 || buf_byte(b0, 98304 + pos + 65) == 42) ? 66 : 65 in
  let plen = l0 - pskip in
  (plen <= 0 || plen >= 510) ?
    (let _wf = wr_u64_le(b0, 8472, rd_u64_le(b0, 8472) + 1) in _wf & 0) :
  let _cp = copy_bytes(b0 + 10768, b0 + 98304 + pos + pskip, plen) in
  let _zp = buf_set_byte(b0 + 10768, plen, 0) in
  let b1 = b0 + ((_ce + _ze + _cp + _zp) & 0) in
  let _jp = join_into(b1 + 10256, b1 + 9744, b1 + 10768) in
  _jp < 0 ? (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in _wf & 0) :
  sha256_file_hex(b1, b1 + 10256) == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_FILE=MISSING path=", 34) in
     let _w1 = sys_write(1, b1 + 10256, cstr_len(b1 + 10256)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  iterate(cmp_hex64_step, 64, 1, b1) == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_FILE=MISMATCH path=", 35) in
     let _w1 = sys_write(1, b1 + 10256, cstr_len(b1 + 10256)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  let _jr = join_into(b1 + 10256, b1 + 9232, b1 + 10768) in
  let _as = append_seal_line(b1 + (_jr & 0), b1 + 10256) in
  let _dc = wr_u64_le(b1 + (_as & 0), 8488, rd_u64_le(b1 + (_as & 0), 8488) + 1) in
  let _de = ends_with_elf(b1 + 10768, plen) == 1 ?
    wr_u64_le(b1 + (_dc & 0), 8496, rd_u64_le(b1 + (_dc & 0), 8496) + 1) : 0 in
  (_as + _dc + _de) & 0;

// ---- Verify <full_dir>/<sums_name> ----
effect(openat, read, close, write, mmap)
fn verify_dir_sums_named(b:int, sname:int) -> int =
  let _js = join_into(b + 10256, b + 9744, sname) in
  let sz = _js >= 0 ? read_sums_file(b, b + 10256) : (0 - 1) in
  sz < 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_DIR=MISSING dir=", 32) in
     let _w1 = sys_write(1, b + 9744, cstr_len(b + 9744)) in
     let _w2 = sys_write(1, "\n", 1) in 0 + ((_wf+_w0+_w1+_w2) & 0)) :
  let _dc = wr_u64_le(b, 8488, 0) in
  let _de = wr_u64_le(b, 8496, 0) in
  let _sl = wr_u64_le(b, 8560, sz) in
  let _sp = wr_u64_le(b, 8568, 0) in
  let _it = iterate(sums_line_step, 4096, 0, b + ((_dc+_de+_sl+_sp) & 0)) in
  let b1 = b + (_it & 0) in
  let cnt = rd_u64_le(b1, 8488) in
  cnt == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in 0 + (_wf & 0)) :
  let _tf = wr_u64_le(b1, 8464, rd_u64_le(b1, 8464) + cnt) in
  1 + (_tf & 0);

// ---- Verify <root>/<cur_dir>/SHA256SUMS (or absolute <full_dir>/SHA256SUMS) ----
effect(openat, read, close, write, mmap)
fn verify_dir_sums_abs(b:int) -> int =
  let _s0 = buf_set_byte(b + 11536, 0, 83) in let _s1 = buf_set_byte(b + 11536, 1, 72) in
  let _s2 = buf_set_byte(b + 11536, 2, 65) in let _s3 = buf_set_byte(b + 11536, 3, 50) in
  let _s4 = buf_set_byte(b + 11536, 4, 53) in let _s5 = buf_set_byte(b + 11536, 5, 54) in
  let _s6 = buf_set_byte(b + 11536, 6, 83) in let _s7 = buf_set_byte(b + 11536, 7, 85) in
  let _s8 = buf_set_byte(b + 11536, 8, 77) in let _s9 = buf_set_byte(b + 11536, 9, 83) in
  let _sa = buf_set_byte(b + 11536, 10, 0) in
  verify_dir_sums_named(b + ((_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_s8+_s9+_sa) & 0), b + 11536);

effect(openat, read, close, write, mmap)
fn verify_rel_dir(b:int, rel:int) -> int =
  let rl = cstr_len(rel) in
  let _cr = copy_bytes(b + 9232, rel, rl) in
  let _zr = buf_set_byte(b + 9232, rl, 0) in
  let _j = join_into(b + 9744, b + 8720, rel) in
  _j < 0 ? 0 : verify_dir_sums_abs(b + ((_cr + _zr + _j) & 0));

// ---- Write string helpers for fixed paths ----
effect(mmap)
fn set_str_at(dst:int, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  let _0 = buf_set_byte(dst, off, c0) in let _1 = buf_set_byte(dst, off + 1, c1) in
  let _2 = buf_set_byte(dst, off + 2, c2) in let _3 = buf_set_byte(dst, off + 3, c3) in
  let _4 = buf_set_byte(dst, off + 4, c4) in let _5 = buf_set_byte(dst, off + 5, c5) in
  let _6 = buf_set_byte(dst, off + 6, c6) in let _7 = buf_set_byte(dst, off + 7, c7) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

// ---- Discover & lexicographically sort selfhost-pure-gs/subsystems/*/SHA256SUMS ----
effect(mmap)
fn cmp_sub_names_step(acc:int, i:int, b:int) -> int =
  // acc: bits 0..15=a_idx, bits 16..31=b_idx, bits 32..33=res(0=eq,1=lt,2=gt)
  ((acc >> 32) & 3) != 0 ? acc :
  let ai = acc & 65535 in
  let bi = (acc >> 16) & 65535 in
  let ca0 = buf_byte(b, 524288 + ai * 64 + i) in
  let cb0 = buf_byte(b, 524288 + bi * 64 + i) in
  let ca = ca0 == 0 ? 47 : ca0 in
  let cb = cb0 == 0 ? 47 : cb0 in
  ca == cb ? acc :
  ca < cb ? (acc | (1 << 32)) : (acc | (2 << 32));

effect(mmap)
fn swap_sub_step(acc:int, i:int, b:int) -> int =
  let ai = acc & 65535 in
  let bi = (acc >> 16) & 65535 in
  let oa = 524288 + ai * 64 + i in
  let ob = 524288 + bi * 64 + i in
  let va = buf_byte(b, oa) in
  let vb = buf_byte(b, ob) in
  let _0 = buf_set_byte(b, oa, vb) in
  let _1 = buf_set_byte(b, ob, va) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sort_inner_step(acc:int, j:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  let si = rd_u64_le(b, 8600) in
  let jj = si + 1 + j in
  jj >= n ? acc :
  let cmp = iterate(cmp_sub_names_step, 64, si | (jj << 16), b) in
  ((cmp >> 32) & 3) == 2 ?
    (let _sw = iterate(swap_sub_step, 64, si | (jj << 16), b) in acc + (_sw & 0)) :
    acc;

effect(mmap)
fn sort_outer_step(acc:int, i:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  i >= n ? acc :
  let _wi = wr_u64_le(b, 8600, i) in
  let _in = iterate(sort_inner_step, n - i, 0, b + (_wi & 0)) in
  acc + ((_wi + _in) & 0);

effect(openat, read, close, mmap)
fn file_exists(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(openat, read, close, mmap)
fn sub_dent_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8576) in
  let pos = rd_u64_le(b, 8584) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8584, nr) in acc + (_w & 0)) :
  let dtype = buf_byte(b, 16384 + pos + 18) in
  let np = b + 16384 + pos + 19 in
  let _wp = wr_u64_le(b, 8584, pos + reclen) in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  (is_dot == 1 || (dtype != 4 && dtype != 0)) ? (acc + (_wp & 0)) :
  let nlen = cstr_len(np) in
  let cnt = rd_u64_le(b + (_wp & 0), 8592) in
  (nlen == 0 || nlen >= 63 || cnt >= 256) ? (acc + (_wp & 0)) :
  // Check <root>/selfhost-pure-gs/subsystems/<name>/SHA256SUMS exists
  let _cn = copy_bytes(b + 11536, np, nlen) in
  let _zn = buf_set_byte(b + 11536, nlen, 0) in
  let _j1 = join_into(b + 9744, b + 9232, b + 11536 + ((_cn + _zn) & 0)) in
  let _s0 = set_str_at(b + 10768, 0, 83, 72, 65, 50, 53, 54, 83, 85) in
  let _s1 = buf_set_byte(b + 10768, 8, 77) in
  let _s2 = buf_set_byte(b + 10768, 9, 83) in
  let _s3 = buf_set_byte(b + 10768, 10, 0) in
  let _j2 = join_into(b + 10256, b + 9744 + (_j1 & 0), b + 10768 + ((_s0+_s1+_s2+_s3) & 0)) in
  (_j2 < 0 || file_exists(b, b + 10256) == 0) ? (acc + (_wp & 0)) :
  let dst = b + 524288 + cnt * 64 in
  let _cp = copy_bytes(dst, b + 11536, nlen) in
  let _zz = buf_set_byte(dst, nlen, 0) in
  let _wc = wr_u64_le(b + ((_cp + _zz) & 0), 8592, cnt + 1) in
  acc + (_wc & 0);

effect(openat, read, close, write, mmap)
fn verify_sub_one_step(acc:int, i:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  i >= n ? acc :
  let _wt = wr_u64_le(b, 8552, rd_u64_le(b, 8552) + 1) in
  let _sb0 = set_str_at(b + 11792, 0, 115, 101, 108, 102, 104, 111, 115, 116) in
  let _sb1 = set_str_at(b + 11792, 8, 45, 112, 117, 114, 101, 45, 103, 115) in
  let _sb2 = set_str_at(b + 11792, 16, 47, 115, 117, 98, 115, 121, 115, 116) in
  let _sb3 = set_str_at(b + 11792, 24, 101, 109, 115, 0, 0, 0, 0, 0) in
  let _j = join_into(b + 11536, b + 11792 + ((_wt+_sb0+_sb1+_sb2+_sb3) & 0), b + 524288 + i * 64) in
  let ok = _j >= 0 ? verify_rel_dir(b + (_j & 0), b + 11536) : 0 in
  let _wo = ok == 1 ? wr_u64_le(b, 8544, rd_u64_le(b, 8544) + 1) : 0 in
  acc + ((_wt + _wo) & 0);

effect(openat, getdents64, read, close, write, mmap)
fn scan_sub_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8448) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr <= 0 ? 1 :
  let _0 = wr_u64_le(b, 8576, nr) in
  let _1 = wr_u64_le(b, 8584, 0) in
  let _it = iterate(sub_dent_step, 1024, 0, b + ((_0 + _1) & 0)) in
  _it & 0;

// ---- Main Release Check ----
effect(mmap)
fn put_gen_pfx(p:int) -> int =
  let _0 = set_str_at(p, 0, 115, 101, 108, 102, 104, 111, 115, 116) in   // selfhost
  let _1 = set_str_at(p, 8, 45, 112, 117, 114, 101, 45, 103, 115) in     // -pure-gs
  let _2 = set_str_at(p, 16, 47, 103, 101, 110, 47, 110, 97, 116) in     // /gen/nat
  let _3 = set_str_at(p, 24, 105, 118, 101, 45, 0, 0, 0, 0) in           // ive-
  (_0+_1+_2+_3) & 0;

effect(mmap)
fn put_int_pfx(p:int) -> int =
  let _0 = set_str_at(p, 0, 105, 110, 116, 101, 103, 114, 97, 116) in    // integrat
  let _1 = set_str_at(p, 8, 105, 111, 110, 47, 110, 97, 116, 105) in     // ion/nati
  let _2 = set_str_at(p, 16, 118, 101, 45, 0, 0, 0, 0, 0) in             // ve-
  (_0+_1+_2) & 0;

effect(openat, read, close, write, mmap)
fn check_contract(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  let _wt = wr_u64_le(b, 8536, rd_u64_le(b, 8536) + 1) in
  let ok = verify_rel_dir(b + (_wt & 0), b + 11792) in
  let _wo = ok == 1 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  (_wt + _wo) & 0;

effect(openat, read, write, close, mmap)
fn run_s1s5_and_bench(b0:int, p:int) -> int =
  let _gp = put_gen_pfx(p) in
  let _s1a = set_str_at(p, 28, 115, 111, 117, 114, 99, 101, 45, 105) in
  let _s1b = set_str_at(p, 36, 110, 118, 101, 110, 116, 111, 114, 121) in
  let _s1c = set_str_at(p, 44, 45, 98, 117, 105, 108, 100, 101, 114) in
  let _s1d = set_str_at(p, 52, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s1e = set_str_at(p, 60, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c1 = check_s1s5_one(b0 + ((_gp+_s1a+_s1b+_s1c+_s1d+_s1e) & 0), p) in
  let _s2a = set_str_at(p, 44, 45, 114, 101, 115, 111, 108, 118, 101) in
  let _s2b = set_str_at(p, 52, 114, 45, 108, 105, 110, 117, 120, 46) in
  let _s2c = set_str_at(p, 60, 101, 108, 102, 0, 0, 0, 0, 0) in
  let _c2 = check_s1s5_one(b0 + ((_c1+_s2a+_s2b+_s2c) & 0), p) in
  let _s3a = set_str_at(p, 28, 114, 101, 99, 111, 114, 100, 45, 112) in
  let _s3b = set_str_at(p, 36, 114, 111, 106, 101, 99, 116, 111, 114) in
  let _s3c = set_str_at(p, 44, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s3d = set_str_at(p, 52, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c3 = check_s1s5_one(b0 + ((_c2+_s3a+_s3b+_s3c+_s3d) & 0), p) in
  let _s4a = set_str_at(p, 35, 101, 109, 105, 116, 116, 101, 114, 45) in
  let _s4b = set_str_at(p, 43, 108, 105, 110, 117, 120, 46, 101, 108) in
  let _s4c = set_str_at(p, 51, 102, 0, 0, 0, 0, 0, 0, 0) in
  let _c4 = check_s1s5_one(b0 + ((_c3+_s4a+_s4b+_s4c) & 0), p) in
  let _s5a = set_str_at(p, 35, 101, 108, 102, 45, 108, 105, 110, 107) in
  let _s5b = set_str_at(p, 43, 101, 114, 45, 108, 105, 110, 117, 120) in
  let _s5c = set_str_at(p, 51, 46, 101, 108, 102, 0, 0, 0, 0) in
  let _c5 = check_s1s5_one(b0 + ((_c4+_s5a+_s5b+_s5c) & 0), p) in
  let b1 = b0 + (_c5 & 0) in
  let _ws1 = sys_write(1, "GS_RELEASE_SEAL_S1_S5=checked:", 30) in
  let _ws2 = sys_write_i64(1, rd_u64_le(b1, 8504)) in
  let _ws3 = sys_write(1, "/5\n", 3) in
  let _ip = put_int_pfx(p + ((_ws1+_ws2+_ws3) & 0)) in
  let _bn0 = set_str_at(p, 19, 98, 101, 110, 99, 104, 45, 122, 101) in
  let _bn1 = set_str_at(p, 27, 114, 111, 45, 108, 105, 98, 99, 0) in
  let _bk = verify_rel_dir(b1 + ((_ip+_bn0+_bn1) & 0), p) in
  let _wb1 = _bk == 1 ? wr_u64_le(b1, 8520, rd_u64_le(b1, 8488)) : 0 in
  let _wb2 = _bk == 1 ? wr_u64_le(b1 + (_wb1 & 0), 8512, rd_u64_le(b1 + (_wb1 & 0), 8496)) : 0 in
  let b2 = b1 + ((_wb1 + _wb2) & 0) in
  let _wb3 = sys_write(1, "GS_RELEASE_SEAL_BENCH=benches:", 30) in
  let _wb4 = sys_write_i64(1, rd_u64_le(b2, 8512)) in
  let _wb5 = sys_write(1, " files:", 7) in
  let _wb6 = sys_write_i64(1, rd_u64_le(b2, 8520)) in
  let _wb7 = sys_write(1, "\n", 1) in
  (_wb3+_wb4+_wb5+_wb6+_wb7) & 0;

effect(openat, read, write, close, mmap)
fn run_contracts(b2:int, p:int) -> int =
  let _k0a = set_str_at(p, 19, 106, 115, 111, 110, 45, 122, 101, 114) in
  let _k0b = set_str_at(p, 27, 111, 45, 108, 105, 98, 99, 0, 0) in
  let _r0 = check_contract(b2 + ((_k0a+_k0b) & 0), 0,0,0,0,0,0,0,0) in
  let _k1a = set_str_at(p, 33, 47, 115, 116, 114, 101, 97, 109, 0) in
  let _r1 = check_contract(b2 + ((_r0+_k1a) & 0), 0,0,0,0,0,0,0,0) in
  let _k2a = set_str_at(p, 19, 104, 116, 116, 112, 45, 119, 105, 114) in
  let _k2b = set_str_at(p, 27, 101, 45, 122, 101, 114, 111, 45, 108) in
  let _k2c = set_str_at(p, 35, 105, 98, 99, 0, 0, 0, 0, 0) in
  let _r2 = check_contract(b2 + ((_r1+_k2a+_k2b+_k2c) & 0), 0,0,0,0,0,0,0,0) in
  let _k3a = set_str_at(p, 19, 101, 120, 116, 114, 97, 45, 122, 101) in
  let _k3b = set_str_at(p, 27, 114, 111, 45, 108, 105, 98, 99, 47) in
  let _k3c = set_str_at(p, 35, 103, 97, 116, 101, 0, 0, 0, 0) in
  let _r3 = check_contract(b2 + ((_r2+_k3a+_k3b+_k3c) & 0), 0,0,0,0,0,0,0,0) in
  let _k4a = set_str_at(p, 19, 115, 117, 98, 115, 121, 115, 116, 101) in
  let _k4b = set_str_at(p, 27, 109, 115, 45, 122, 101, 114, 111, 45) in
  let _k4c = set_str_at(p, 35, 108, 105, 98, 99, 47, 103, 97, 116) in
  let _k4d = set_str_at(p, 43, 101, 0, 0, 0, 0, 0, 0, 0) in
  let _r4 = check_contract(b2 + ((_r3+_k4a+_k4b+_k4c+_k4d) & 0), 0,0,0,0,0,0,0,0) in
  let _k5a = set_str_at(p, 19, 100, 110, 115, 45, 122, 101, 114, 111) in
  let _k5b = set_str_at(p, 27, 45, 108, 105, 98, 99, 0, 0, 0) in
  let _r5 = check_contract(b2 + ((_r4+_k5a+_k5b) & 0), 0,0,0,0,0,0,0,0) in
  let _k6a = set_str_at(p, 19, 115, 116, 111, 114, 97, 103, 101, 45) in
  let _k6b = set_str_at(p, 27, 122, 101, 114, 111, 45, 108, 105, 98) in
  let _k6c = set_str_at(p, 35, 99, 0, 0, 0, 0, 0, 0, 0) in
  let _r6 = check_contract(b2 + ((_r5+_k6a+_k6b+_k6c) & 0), 0,0,0,0,0,0,0,0) in
  let _k7a = set_str_at(p, 19, 104, 116, 116, 112, 45, 105, 112, 118) in
  let _k7b = set_str_at(p, 27, 54, 45, 122, 101, 114, 111, 45, 108) in
  let _k7c = set_str_at(p, 35, 105, 98, 99, 0, 0, 0, 0, 0) in
  let _r7 = check_contract(b2 + ((_r6+_k7a+_k7b+_k7c) & 0), 0,0,0,0,0,0,0,0) in
  let _k8a = set_str_at(p, 19, 118, 101, 114, 105, 102, 121, 45, 115) in
  let _k8b = set_str_at(p, 27, 117, 105, 116, 101, 45, 122, 101, 114) in
  let _k8c = set_str_at(p, 35, 111, 45, 108, 105, 98, 99, 0, 0) in
  let _r8 = check_contract(b2 + ((_r7+_k8a+_k8b+_k8c) & 0), 0,0,0,0,0,0,0,0) in
  let _k9a = set_str_at(p, 19, 99, 114, 121, 112, 116, 111, 45, 122) in
  let _k9b = set_str_at(p, 27, 101, 114, 111, 45, 108, 105, 98, 99) in
  let _k9c = set_str_at(p, 35, 0, 0, 0, 0, 0, 0, 0, 0) in
  let _r9 = check_contract(b2 + ((_r8+_k9a+_k9b+_k9c) & 0), 0,0,0,0,0,0,0,0) in
  let b3 = b2 + (_r9 & 0) in
  rd_u64_le(b3, 8608) == 1 ? 0 :
    (let _wc1 = sys_write(1, "GS_RELEASE_SEAL_CONTRACTS=checked:", 34) in
     let _wc2 = sys_write_i64(1, rd_u64_le(b3, 8528)) in
     let _wc3 = sys_write(1, "/", 1) in
     let _wc4 = sys_write_i64(1, rd_u64_le(b3, 8536)) in
     let _wc5 = sys_write(1, "\n", 1) in
     (_wc1+_wc2+_wc3+_wc4+_wc5) & 0);

effect(openat, getdents64, read, write, close, mmap)
fn run_subsystems(b3:int, p:int) -> int =
  let _sb0 = set_str_at(p, 0, 115, 101, 108, 102, 104, 111, 115, 116) in
  let _sb1 = set_str_at(p, 8, 45, 112, 117, 114, 101, 45, 103, 115) in
  let _sb2 = set_str_at(p, 16, 47, 115, 117, 98, 115, 121, 115, 116) in
  let _sb3 = set_str_at(p, 24, 101, 109, 115, 0, 0, 0, 0, 0) in
  let _jsb = join_into(b3 + 9232, b3 + 8720, p + ((_sb0+_sb1+_sb2+_sb3) & 0)) in
  let dfd = _jsb >= 0 ? sys_openat(0 - 100, b3 + 9232, 720896, 0) : (0 - 1) in
  let _sc = dfd < 0 ? wr_u64_le(b3, 8472, rd_u64_le(b3, 8472) + 1) :
    (let _wf = wr_u64_le(b3, 8448, dfd) in
     let _wn = wr_u64_le(b3, 8592, 0) in
     let _it = iterate(scan_sub_chunk_step, 32, 0, b3 + ((_wf + _wn) & 0)) in
     let _cl = sys_close(dfd + (_it & 0)) in
     let nsub = rd_u64_le(b3 + (_cl & 0), 8592) in
     let _sr = nsub > 1 ? iterate(sort_outer_step, nsub, 0, b3 + (_cl & 0)) : 0 in
     let _vs = nsub > 0 ? iterate(verify_sub_one_step, nsub, 0, b3 + (_sr & 0)) : 0 in
     (_cl + _sr + _vs) & 0) in
  let b4 = b3 + (_sc & 0) in
  rd_u64_le(b4, 8608) == 1 ? 0 :
    (let _wu1 = sys_write(1, "GS_RELEASE_SEAL_SUBSYSTEMS=checked:", 35) in
     let _wu2 = sys_write_i64(1, rd_u64_le(b4, 8544)) in
     let _wu3 = sys_write(1, "/", 1) in
     let _wu4 = sys_write_i64(1, rd_u64_le(b4, 8552)) in
     let _wu5 = sys_write(1, "\n", 1) in
     (_wu1+_wu2+_wu3+_wu4+_wu5) & 0);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_release_seal(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 8720, root, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let b0 = b + ((_cp + _zr) & 0) in
  let p = b0 + 11792 in
  let _r1 = run_s1s5_and_bench(b0, p) in
  let _r2 = run_contracts(b0 + (_r1 & 0), p) in
  let _r3 = run_subsystems(b0 + (_r2 & 0), p) in
  let b4 = b0 + (_r3 & 0) in
  let fail = rd_u64_le(b4, 8472) in
  let s1s5 = rd_u64_le(b4, 8504) in
  let belfs = rd_u64_le(b4, 8512) in
  let cok = rd_u64_le(b4, 8528) in
  let ctot = rd_u64_le(b4, 8536) in
  let sok = rd_u64_le(b4, 8544) in
  let stot = rd_u64_le(b4, 8552) in
  let tfiles = rd_u64_le(b4, 8464) in
  let ok = (fail == 0 && s1s5 == 5 && cok == ctot && stot > 0 && sok == stot) ? 1 : 0 in
  ok == 0 ?
    (let _e0 = sys_write(1, "GS_RELEASE_SEAL=FAIL fail=", 26) in
     let _e1 = sys_write_i64(1, fail) in
     let _e2 = sys_write(1, " files=", 7) in
     let _e3 = sys_write_i64(1, tfiles) in
     let _e4 = sys_write(1, "\n", 1) in
     sys_exit(((_e0+_e1+_e2+_e3+_e4) & 0) + 1)) :
    (let slen = rd_u64_le(b4, 8480) in
     let _si = s256_init(b4) in
     let _su = s256_update(b4 + (_si & 0), b4 + 262144, slen) in
     let _sx = s256_final_hex(b4 + ((_si + _su) & 0)) in
     let b5 = b4 + ((_si + _su + _sx) & 0) in
     let _p0 = sys_write(1, "GS_RELEASE_SEAL=PASS s1_s5=", 27) in
     let _p1 = sys_write_i64(1, s1s5) in
     let _p2 = sys_write(1, " benches=", 9) in
     let _p3 = sys_write_i64(1, belfs) in
     let _p4 = sys_write(1, " contracts=", 11) in
     let _p5 = sys_write_i64(1, cok) in
     let _p6 = sys_write(1, " subsystems=", 12) in
     let _p7 = sys_write_i64(1, sok) in
     let _p8 = sys_write(1, " files=", 7) in
     let _p9 = sys_write_i64(1, tfiles) in
     let _pa = sys_write(1, " digest=", 8) in
     let _pb = sys_write(1, b5 + 240, 64) in
     let _pc = sys_write(1, "\n", 1) in
     sys_exit((_p0+_p1+_p2+_p3+_p4+_p5+_p6+_p7+_p8+_p9+_pa+_pb+_pc) >= 0 ? 0 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_sums_dir(b:int, dir:int) -> int =
  let ld = cstr_len(dir) in
  let _cp = copy_bytes(b + 9744, dir, ld) in
  let _zr = buf_set_byte(b + 9744, ld, 0) in
  let ok = verify_dir_sums_abs(b + ((_cp + _zr) & 0)) in
  let fail = rd_u64_le(b, 8472) in
  let cnt = rd_u64_le(b, 8488) in
  (ok == 1 && fail == 0) ?
    (let _0 = sys_write(1, "GS_SUMS_CHECK=PASS files=", 25) in
     let _1 = sys_write_i64(1, cnt) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUMS_CHECK=FAIL fail=", 24) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2) & 0) + 1));

fn eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_sums_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 109 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

effect(openat, read, close, write, mmap)
fn check_gen_one(b:int, name_off:int) -> int =
  let _jd = join_into(b + 10256, b + 8720, name_off) in
  _jd < 0 ? wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) :
  sha256_file_hex(b, b + 10256) == 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(2, "GS_SEAL_NATIVE_RUNTIME=FAIL (missing ", 37) in
     let _w1 = sys_write(2, b + 10256, cstr_len(b + 10256)) in
     let _w2 = sys_write(2, ")\n", 2) in (_wf+_w0+_w1+_w2) & 0) :
  let sz = rd_u64_le(b, 4096 + 48) in
  let _as = append_seal_line(b, name_off) in
  let _tb = wr_u64_le(b + (_as & 0), 8600, rd_u64_le(b + (_as & 0), 8600) + sz) in
  let _ok = wr_u64_le(b + (_tb & 0), 8504, rd_u64_le(b + (_tb & 0), 8504) + 1) in
  _ok & 0;

effect(openat, read, write, close, mmap, exit_group)
fn run_gen_seal(b:int, root:int, out_path:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 8720, root, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _w0 = wr_u64_le(b + ((_cp + _zr) & 0), 8600, 0) in
  let b0 = b + ((_cp + _zr + _w0) & 0) in
  let p = b0 + 11792 in
  let _gp = put_gen_pfx(p) in
  let _s1a = set_str_at(p, 28, 115, 111, 117, 114, 99, 101, 45, 105) in
  let _s1b = set_str_at(p, 36, 110, 118, 101, 110, 116, 111, 114, 121) in
  let _s1c = set_str_at(p, 44, 45, 98, 117, 105, 108, 100, 101, 114) in
  let _s1d = set_str_at(p, 52, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s1e = set_str_at(p, 60, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c1 = check_gen_one(b0 + ((_gp+_s1a+_s1b+_s1c+_s1d+_s1e) & 0), p) in
  let _s2a = set_str_at(p, 44, 45, 114, 101, 115, 111, 108, 118, 101) in
  let _s2b = set_str_at(p, 52, 114, 45, 108, 105, 110, 117, 120, 46) in
  let _s2c = set_str_at(p, 60, 101, 108, 102, 0, 0, 0, 0, 0) in
  let _c2 = check_gen_one(b0 + ((_c1+_s2a+_s2b+_s2c) & 0), p) in
  let _s3a = set_str_at(p, 28, 114, 101, 99, 111, 114, 100, 45, 112) in
  let _s3b = set_str_at(p, 36, 114, 111, 106, 101, 99, 116, 111, 114) in
  let _s3c = set_str_at(p, 44, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s3d = set_str_at(p, 52, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c3 = check_gen_one(b0 + ((_c2+_s3a+_s3b+_s3c+_s3d) & 0), p) in
  let _s4a = set_str_at(p, 35, 101, 109, 105, 116, 116, 101, 114, 45) in
  let _s4b = set_str_at(p, 43, 108, 105, 110, 117, 120, 46, 101, 108) in
  let _s4c = set_str_at(p, 51, 102, 0, 0, 0, 0, 0, 0, 0) in
  let _c4 = check_gen_one(b0 + ((_c3+_s4a+_s4b+_s4c) & 0), p) in
  let _s5a = set_str_at(p, 35, 101, 108, 102, 45, 108, 105, 110, 107) in
  let _s5b = set_str_at(p, 43, 101, 114, 45, 108, 105, 110, 117, 120) in
  let _s5c = set_str_at(p, 51, 46, 101, 108, 102, 0, 0, 0, 0) in
  let _c5 = check_gen_one(b0 + ((_c4+_s5a+_s5b+_s5c) & 0), p) in
  let _s6a = set_str_at(p, 35, 105, 110, 115, 116, 114, 117, 99, 116) in
  let _s6b = set_str_at(p, 43, 105, 111, 110, 45, 97, 116, 108, 97) in
  let _s6c = set_str_at(p, 51, 115, 46, 115, 51, 50, 0, 0, 0) in
  let _c6 = check_gen_one(b0 + ((_c5+_s6a+_s6b+_s6c) & 0), p) in
  let b1 = b0 + (_c6 & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let cnt = rd_u64_le(b1, 8504) in
  let tbytes = rd_u64_le(b1, 8600) in
  let slen = rd_u64_le(b1, 8480) in
  (fail != 0 || cnt != 6) ? sys_exit(1) :
  let _wo = out_path == 0 ? 0 :
    (let ofd = sys_openat(0 - 100, out_path, 577, 420) in
     ofd < 0 ? sys_exit(1) :
     let _wr = sys_write(ofd, b1 + 262144, slen) in
     let _cl = sys_close(ofd + (_wr & 0)) in
     (_wr == slen && _cl == 0) ? 0 : sys_exit(1)) in
  let _si = s256_init(b1 + (_wo & 0)) in
  let _su = s256_update(b1 + (_si & 0), b1 + 262144, slen) in
  let _sx = s256_final_hex(b1 + ((_si + _su) & 0)) in
  let b2 = b1 + ((_si + _su + _sx) & 0) in
  let _p0 = sys_write(1, "GS_SEAL_NATIVE_RUNTIME=PASS (artifacts=", 39) in
  let _p1 = sys_write_i64(1, cnt) in
  let _p2 = sys_write(1, " total_bytes=", 13) in
  let _p3 = sys_write_i64(1, tbytes) in
  let _p4 = sys_write(1, " zero_deps=1 release_ok=1 seal_sha256=", 38) in
  let _p5 = sys_write(1, b2 + 240, 64) in
  let _p6 = sys_write(1, ")\n", 2) in
  sys_exit((_p0+_p1+_p2+_p3+_p4+_p5+_p6) >= 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_contracts_only(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 8720, root, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _wq = wr_u64_le(b + ((_cp + _zr) & 0), 8608, 1) in
  let b0 = b + ((_cp + _zr + _wq) & 0) in
  let _ip = put_int_pfx(b0 + 11792) in
  let _rc = run_contracts(b0 + (_ip & 0), b0 + 11792) in
  let b1 = b0 + (_rc & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let cok = rd_u64_le(b1, 8528) in
  let ctot = rd_u64_le(b1, 8536) in
  (ctot > 0 && fail == 0 && cok == ctot) ?
    (let _0 = sys_write(1, "GS_NATIVE_CONTRACTS_SHA256=PASS count=", 38) in
     let _1 = sys_write_i64(1, cok) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_NATIVE_CONTRACTS_SHA256=FAIL fail=", 37) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, " count=", 7) in
     let _3 = sys_write_i64(1, cok) in
     let _4 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2+_3+_4) & 0) + 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_subsystems_only(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 8720, root, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _wq = wr_u64_le(b + ((_cp + _zr) & 0), 8608, 1) in
  let b0 = b + ((_cp + _zr + _wq) & 0) in
  let _rs = run_subsystems(b0, b0 + 11792) in
  let b1 = b0 + (_rs & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let sok = rd_u64_le(b1, 8544) in
  let stot = rd_u64_le(b1, 8552) in
  (stot > 0 && fail == 0 && sok == stot) ?
    (let _0 = sys_write(1, "GS_SUBSYSTEMS_SHA256=PASS count=", 32) in
     let _1 = sys_write_i64(1, sok) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUBSYSTEMS_SHA256=FAIL fail=", 31) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, " count=", 7) in
     let _3 = sys_write_i64(1, stot) in
     let _4 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2+_3+_4) & 0) + 1));

fn eq_subsystems_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 98 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 121 && buf_byte(a, 7) == 115 && buf_byte(a, 8) == 116 &&
   buf_byte(a, 9) == 101 && buf_byte(a, 10) == 109 && buf_byte(a, 11) == 115 &&
   buf_byte(a, 12) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn run_sums_file(b:int, dir:int, sname:int) -> int =
  let ld = cstr_len(dir) in
  let _cp = copy_bytes(b + 9744, dir, ld) in
  let _zr = buf_set_byte(b + 9744, ld, 0) in
  let ok = verify_dir_sums_named(b + ((_cp + _zr) & 0), sname) in
  let fail = rd_u64_le(b, 8472) in
  let cnt = rd_u64_le(b, 8488) in
  (ok == 1 && fail == 0) ?
    (let _0 = sys_write(1, "GS_SUMS_CHECK=PASS files=", 25) in
     let _1 = sys_write_i64(1, cnt) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUMS_CHECK=FAIL fail=", 24) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2) & 0) + 1));

fn eq_contracts_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 110 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 114 && buf_byte(a, 7) == 97 && buf_byte(a, 8) == 99 &&
   buf_byte(a, 9) == 116 && buf_byte(a, 10) == 115 && buf_byte(a, 11) == 0) ? 1 : 0;

fn eq_gen_seal_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 103 &&
   buf_byte(a, 3) == 101 && buf_byte(a, 4) == 110 && buf_byte(a, 5) == 45 &&
   buf_byte(a, 6) == 115 && buf_byte(a, 7) == 101 && buf_byte(a, 8) == 97 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 0) ? 1 : 0;

fn eq_sums_file_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 109 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 45 && buf_byte(a, 7) == 102 && buf_byte(a, 8) == 105 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 101 && buf_byte(a, 11) == 0) ? 1 : 0;

fn eq_out_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 111 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 116 && buf_byte(a, 5) == 0) ? 1 : 0;

fn eq_stat_sig_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 116 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 45 && buf_byte(a, 7) == 115 && buf_byte(a, 8) == 105 &&
   buf_byte(a, 9) == 103 && buf_byte(a, 10) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap)
fn stat_sig_step(acc:int, i:int, b:int) -> int =
  let idx = i + 2 in
  idx >= cli_argc() ? acc :
  let p = cli_argv_ptr(idx) in
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? acc :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let mt = fst == 0 ? rd_u64_le(b, 4096 + 88) : 0 in
  let _cl = sys_close(fd) in
  fst != 0 ? (acc + (_cl & 0)) :
  (let _w0 = sys_write(1, p, cstr_len(p)) in
   let _w1 = sys_write(1, ":", 1) in
   let _w2 = sys_write_i64(1, sz) in
   let _w3 = sys_write(1, ":", 1) in
   let _w4 = sys_write_i64(1, mt) in
   let _w5 = sys_write(1, ";", 1) in
   acc + 1 + ((_cl + _w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0));

effect(openat, read, write, close, mmap, exit_group)
fn run_stat_sig(b:int) -> int =
  let n = cli_argc() - 2 in
  let ok = n > 0 ? iterate(stat_sig_step, n, 0, b) : 0 in
  sys_exit(ok > 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_sha_file(b:int, path:int) -> int =
  sha256_file_hex(b, path) == 0 ? sys_exit(1) :
  (let _0 = sys_write(1, b + 240, 64) in
   let _1 = sys_write(1, "\n", 1) in
   sys_exit((_0 + _1) >= 0 ? 0 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  let ac = cli_argc() in
  ac == 1 ?
    (let _0 = buf_set_byte(b + 11536, 0, 46) in let _1 = buf_set_byte(b + 11536, 1, 0) in
     run_release_seal(b + ((_0 + _1 + (x & 0)) & 0), b + 11536)) :
  (ac == 3 && eq_root_flag(cli_argv_ptr(1)) == 1) ?
    run_release_seal(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_contracts_flag(cli_argv_ptr(1)) == 1) ?
    run_contracts_only(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_subsystems_flag(cli_argv_ptr(1)) == 1) ?
    run_subsystems_only(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_gen_seal_flag(cli_argv_ptr(1)) == 1) ?
    run_gen_seal(b, cli_argv_ptr(2), 0) :
  (ac == 5 && eq_gen_seal_flag(cli_argv_ptr(1)) == 1 && eq_out_flag(cli_argv_ptr(3)) == 1) ?
    run_gen_seal(b, cli_argv_ptr(2), cli_argv_ptr(4)) :
  (ac == 3 && eq_sums_flag(cli_argv_ptr(1)) == 1) ?
    run_sums_dir(b, cli_argv_ptr(2)) :
  (ac == 4 && eq_sums_file_flag(cli_argv_ptr(1)) == 1) ?
    run_sums_file(b, cli_argv_ptr(2), cli_argv_ptr(3)) :
  (ac == 3 && eq_sha_flag(cli_argv_ptr(1)) == 1) ?
    run_sha_file(b, cli_argv_ptr(2)) :
  (ac >= 3 && eq_stat_sig_flag(cli_argv_ptr(1)) == 1) ?
    run_stat_sig(b) :
  (let _w = sys_write(2, "GS_RELEASE_SEAL=FAIL bad_args\n", 30) in
   sys_exit((_w & 0) + 2));
