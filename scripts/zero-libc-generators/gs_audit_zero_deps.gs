// Pure-GS ABI v2 zero-libc Zero-Dependency Auditor (replaces gs_audit_zero_deps.c).
// Buffer layout inside sys_mmap_rw(5242880):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8719 : counters & counts[5][3]
//   b +    8720 ..   9231 : cur_dir (512 B)
//   b +    9232 ..   9743 : child_path (512 B)
//   b +    9744 ..  10255 : root_path (512 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B; byte 511 = dir_idx)
//   b + 1048576 ..5242879 : file content buf (4 MiB)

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
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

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
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) >= 0 ? 0 : 1;

effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn gs_sha256_init(c:int) -> int =
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _lh = s256_set_u32(c, 192, 0) in let _ll = s256_set_u32(c, 196, 0) in
  let _bl = s256_set_u32(c, 200, 0) in
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7 + _lh + _ll + _bl + _k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let v = s256_get_u32(c, 128 + i * 4) in
  acc + s256_set_u32(c, 64 + (i % 16) * 4, v);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let wi = i < 16 ? s256_get_u32(c, 64 + i * 4) :
    (let w15 = s256_get_u32(c, 64 + ((i - 15) % 16) * 4) in
     let w2 = s256_get_u32(c, 64 + ((i - 2) % 16) * 4) in
     let w16 = s256_get_u32(c, 64 + (i % 16) * 4) in
     let w7 = s256_get_u32(c, 64 + ((i - 7) % 16) * 4) in
     let s0 = s256_m32(s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3)) in
     let s1 = s256_m32(s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10)) in
     let nw = s256_m32(w16 + s0 + w7 + s1) in
     let _sw = s256_set_u32(c, 64 + (i % 16) * 4, nw) in
     nw + (_sw & 0)) in
  let a = s256_get_u32(c, 32) in let b = s256_get_u32(c, 36) in
  let cv = s256_get_u32(c, 40) in let d = s256_get_u32(c, 44) in
  let e = s256_get_u32(c, 48) in let f = s256_get_u32(c, 52) in
  let g = s256_get_u32(c, 56) in let h = s256_get_u32(c, 60) in
  let S1 = s256_m32(s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25)) in
  let ch = s256_m32((e & f) ^ ((e ^ 4294967295) & g)) in
  let k = s256_get_u32(c, 320 + i * 4) in
  let t1 = s256_m32(h + S1 + ch + k + wi) in
  let S0 = s256_m32(s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22)) in
  let maj = s256_m32((a & b) ^ (a & cv) ^ (b & cv)) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 60, g) in let _1 = s256_set_u32(c, 56, f) in
  let _2 = s256_set_u32(c, 52, e) in let _3 = s256_set_u32(c, 48, d + t1) in
  let _4 = s256_set_u32(c, 44, cv) in let _5 = s256_set_u32(c, 40, b) in
  let _6 = s256_set_u32(c, 36, a) in let _7 = s256_set_u32(c, 32, t1 + t2) in
  acc + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _0 = s256_set_u32(c, 32, s256_get_u32(c, 0)) in
  let _1 = s256_set_u32(c, 36, s256_get_u32(c, 4)) in
  let _2 = s256_set_u32(c, 40, s256_get_u32(c, 8)) in
  let _3 = s256_set_u32(c, 44, s256_get_u32(c, 12)) in
  let _4 = s256_set_u32(c, 48, s256_get_u32(c, 16)) in
  let _5 = s256_set_u32(c, 52, s256_get_u32(c, 20)) in
  let _6 = s256_set_u32(c, 56, s256_get_u32(c, 24)) in
  let _7 = s256_set_u32(c, 60, s256_get_u32(c, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c + ((_l + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)) in
  let _u0 = s256_set_u32(c, 0, s256_get_u32(c, 0) + s256_get_u32(c, 32)) in
  let _u1 = s256_set_u32(c, 4, s256_get_u32(c, 4) + s256_get_u32(c, 36)) in
  let _u2 = s256_set_u32(c, 8, s256_get_u32(c, 8) + s256_get_u32(c, 40)) in
  let _u3 = s256_set_u32(c, 12, s256_get_u32(c, 12) + s256_get_u32(c, 44)) in
  let _u4 = s256_set_u32(c, 16, s256_get_u32(c, 16) + s256_get_u32(c, 48)) in
  let _u5 = s256_set_u32(c, 20, s256_get_u32(c, 20) + s256_get_u32(c, 52)) in
  let _u6 = s256_set_u32(c, 24, s256_get_u32(c, 24) + s256_get_u32(c, 56)) in
  let _u7 = s256_set_u32(c, 28, s256_get_u32(c, 28) + s256_get_u32(c, 60)) in
  (_r + _u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7) & 0;

effect(mmap)
fn s256_add_bits(c:int, nbytes:int) -> int =
  let lo = s256_get_u32(c, 196) in
  let hi = s256_get_u32(c, 192) in
  let nlo = lo + (nbytes << 3) in
  let carry = nlo >= 4294967296 ? 1 : 0 in
  let _0 = s256_set_u32(c, 196, nlo) in
  let _1 = s256_set_u32(c, 192, hi + (nbytes >> 29) + carry) in
  (_0 + _1) & 0;

effect(mmap)
fn s256_blk_step(acc:int, i:int, b:int) -> int =
  let off = acc & 4294967295 in
  let left = acc >> 32 in
  left < 64 ? acc :
  let _cp0 = buf_set_byte(b, 128 + i * 0, buf_byte(b, 32768 + off)) in
  let _k = iterate(s256_cp_dummy, 0, 0, 0) in
  acc;

effect(mmap)
fn s256_cp_dummy(acc:int, i:int, x:int) -> int = acc;

effect(mmap)
fn s256_copy_64_step(acc:int, i:int, b:int) -> int =
  let off = acc in
  let _w = buf_set_byte(b, 128 + i, buf_byte(b, 32768 + off + i)) in
  off + (_w & 0);

effect(mmap)
fn s256_feed_byte(c:int, v:int) -> int =
  let bl = s256_get_u32(c, 200) in
  let _sb = buf_set_byte(c, 128 + bl, v & 255) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_sb & 0)) in
     let _z = s256_set_u32(c, 200, 0) in
     (_cm + _z) & 0) :
    s256_set_u32(c, 200, nbl + (_sb & 0));

effect(mmap)
fn s256_feed_chunk_step(acc:int, i:int, b:int) -> int =
  let n = acc & 4294967295 in
  let pos = acc >> 32 in
  pos >= n ? acc :
  let _f = s256_feed_byte(b, buf_byte(b, 32768 + pos)) in
  n + ((pos + 1) << 32) + (_f & 0);

effect(mmap)
fn s256_feed_fast_step(acc:int, i:int, b:int) -> int =
  let n = acc & 4294967295 in
  let pos = acc >> 32 in
  (pos + 64) > n ? acc :
  let _cp = iterate(s256_copy_64_step, 64, pos, b) in
  let _cm = s256_compress(b + (_cp & 0)) in
  n + ((pos + 64) << 32) + (_cm & 0);

effect(mmap)
fn s256_update_chunk(b:int, n:int) -> int =
  let _ab = s256_add_bits(b, n) in
  let bl = s256_get_u32(b, 200) in
  let _st = bl == 0 ?
    (let r1 = iterate(s256_feed_fast_step, 1024, n + (0 << 32), b + (_ab & 0)) in
     let p1 = r1 >> 32 in
     let rem = n - p1 in
     iterate(s256_feed_chunk_step, rem, r1, b)) :
    iterate(s256_feed_chunk_step, n, n + (0 << 32), b + (_ab & 0)) in
  _st & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = acc in
  bl >= 56 ? bl :
  let _w = buf_set_byte(c, 128 + bl, 0) in
  bl + 1 + (_w & 0);

effect(mmap)
fn s256_zero_tail_step(acc:int, i:int, c:int) -> int =
  let bl = acc in
  bl >= 64 ? bl :
  let _w = buf_set_byte(c, 128 + bl, 0) in
  bl + 1 + (_w & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, 208 + i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + _0 + _1;

effect(mmap)
fn gs_sha256_final(c:int) -> int =
  let bl = s256_get_u32(c, 200) in
  let _p1 = buf_set_byte(c, 128 + bl, 128) in
  let nbl = bl + 1 in
  let nbl2 = nbl > 56 ?
    (let _zt = iterate(s256_zero_tail_step, 64, nbl, c + (_p1 & 0)) in
     let _cm = s256_compress(c + (_zt & 0)) in
     (_cm & 0)) : nbl + (_p1 & 0) in
  let _zp = iterate(s256_zero_pad_step, 56, nbl2, c) in
  let _l0 = s256_set_u32(c, 184, s256_get_u32(c, 192)) in
  let _l1 = s256_set_u32(c, 188, s256_get_u32(c, 196)) in
  let _cf = s256_compress(c + ((_zp + _l0 + _l1) & 0)) in
  let _d0 = s256_set_u32(c, 208, s256_get_u32(c, 0)) in
  let _d1 = s256_set_u32(c, 212, s256_get_u32(c, 4)) in
  let _d2 = s256_set_u32(c, 216, s256_get_u32(c, 8)) in
  let _d3 = s256_set_u32(c, 220, s256_get_u32(c, 12)) in
  let _d4 = s256_set_u32(c, 224, s256_get_u32(c, 16)) in
  let _d5 = s256_set_u32(c, 228, s256_get_u32(c, 20)) in
  let _d6 = s256_set_u32(c, 232, s256_get_u32(c, 24)) in
  let _d7 = s256_set_u32(c, 236, s256_get_u32(c, 28)) in
  let _hx = iterate(s256_hex_step, 32, 0, c + ((_cf + _d0 + _d1 + _d2 + _d3 + _d4 + _d5 + _d6 + _d7) & 0)) in
  _hx & 0;

effect(openat, read, close, mmap)
fn stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = rd_u64_le(b, 8528) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8520) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = s256_update_chunk(b, got) in
  let _r = wr_u64_le(b, 8528, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap)
fn hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  is_reg == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let _hi = gs_sha256_init(b) in
  let _wf = wr_u64_le(b, 8520, fd) in
  let _wr = wr_u64_le(b, 8528, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8528) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? (0 - 1) : gs_sha256_final(b);

effect(mmap)
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : acc);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 512, 0 - 1, p) in
  r < 0 ? 512 : r;

effect(mmap)
fn copy_bytes_step(acc:int, i:int, dst:int) -> int =
  let src = acc in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  src + (_w & 0);

effect(mmap)
fn copy_bytes(dst:int, src:int, n:int) -> int =
  let _r = iterate(copy_bytes_step, n, src, dst) in
  _r & 0;

effect(mmap)
fn join_into(dst:int, a:int, b:int) -> int =
  let la = cstr_len(a) in
  let lb = cstr_len(b) in
  (la + lb + 2 > 511) ? (0 - 1) :
  let _0 = copy_bytes(dst, a, la) in
  let _1 = buf_set_byte(dst, la, 47) in
  let _2 = copy_bytes(dst + la + 1, b, lb) in
  let _3 = buf_set_byte(dst + la + 1 + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + lb + 1) : (0 - 1);

effect(mmap)
fn push_stack(b:int, p:int, dir_idx:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let dst = b + 524288 + sp * 512 in
  let lp = cstr_len(p) in
  lp >= 510 ? (0 - 1) :
  let _c = copy_bytes(dst, p, lp) in
  let _z = buf_set_byte(dst, lp, 0) in
  let _d = buf_set_byte(dst, 511, dir_idx) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _d + _s) & 0;

effect(mmap)
fn is_skip_dir(name:int) -> int =
  let c0 = buf_byte(name, 0) in
  let c1 = buf_byte(name, 1) in
  let c2 = buf_byte(name, 2) in
  (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 105 && buf_byte(name, 3) == 116 && buf_byte(name, 4) == 0) ? 1 :
  (c0 == 110 && c1 == 111 && c2 == 100 && buf_byte(name, 3) == 101 && buf_byte(name, 4) == 95 &&
   buf_byte(name, 5) == 109 && buf_byte(name, 6) == 111 && buf_byte(name, 7) == 100 &&
   buf_byte(name, 8) == 117 && buf_byte(name, 9) == 108 && buf_byte(name, 10) == 101 &&
   buf_byte(name, 11) == 115 && buf_byte(name, 12) == 0) ? 1 : 0;

effect(mmap)
fn is_code_file(name:int) -> int =
  let n = cstr_len(name) in
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 109 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 99 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 116 && buf_byte(name, n - 1) == 115) ? 1 : 0;

effect(mmap)
fn match_import_kw_at(b:int, p:int, l:int) -> int =
  let c0 = buf_byte(b, p) in
  (c0 == 105 && p + 6 <= l && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116) ? 1 :
  (c0 == 102 && p + 4 <= l && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 111 &&
   buf_byte(b, p + 3) == 109) ? 1 :
  (c0 == 114 && p + 7 <= l && buf_byte(b, p + 1) == 101 &&
   ((buf_byte(b, p + 2) == 113 && buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 &&
     buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 101) ||
    (buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 108 &&
     buf_byte(b, p + 5) == 118 && buf_byte(b, p + 6) == 101))) ? 1 : 0;

effect(mmap)
fn match_pkg0_at(b:int, p:int, l:int) -> int =
  (p + 29 <= l && buf_byte(b, p + 1) == 64 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 111 &&
   buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 110 &&
   buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 120 &&
   buf_byte(b, p + 13) == 116 && buf_byte(b, p + 14) == 112 && buf_byte(b, p + 15) == 114 &&
   buf_byte(b, p + 16) == 111 && buf_byte(b, p + 17) == 116 && buf_byte(b, p + 18) == 111 &&
   buf_byte(b, p + 19) == 99 && buf_byte(b, p + 20) == 111 && buf_byte(b, p + 21) == 108 &&
   buf_byte(b, p + 22) == 47 && buf_byte(b, p + 23) == 115 && buf_byte(b, p + 24) == 101 &&
   buf_byte(b, p + 25) == 114 && buf_byte(b, p + 26) == 118 && buf_byte(b, p + 27) == 101 &&
   buf_byte(b, p + 28) == 114) ? 1 : 0;

effect(mmap)
fn match_pkg1_at(b:int, p:int, l:int) -> int =
  (p + 29 <= l && buf_byte(b, p + 1) == 64 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 111 &&
   buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 110 &&
   buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 120 &&
   buf_byte(b, p + 13) == 116 && buf_byte(b, p + 14) == 112 && buf_byte(b, p + 15) == 114 &&
   buf_byte(b, p + 16) == 111 && buf_byte(b, p + 17) == 116 && buf_byte(b, p + 18) == 111 &&
   buf_byte(b, p + 19) == 99 && buf_byte(b, p + 20) == 111 && buf_byte(b, p + 21) == 108 &&
   buf_byte(b, p + 22) == 47 && buf_byte(b, p + 23) == 99 && buf_byte(b, p + 24) == 108 &&
   buf_byte(b, p + 25) == 105 && buf_byte(b, p + 26) == 101 && buf_byte(b, p + 27) == 110 &&
   buf_byte(b, p + 28) == 116) ? 1 : 0;

effect(mmap)
fn match_pkg2_at(b:int, p:int, l:int) -> int =
  (p + 4 <= l && buf_byte(b, p + 1) == 122 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 100) ? 1 : 0;

effect(mmap)
fn match_pkg3_at(b:int, p:int, l:int) -> int =
  (p + 11 <= l && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 121 && buf_byte(b, p + 3) == 112 &&
   buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 99 &&
   buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 112 &&
   buf_byte(b, p + 10) == 116) ? 1 : 0;

effect(mmap)
fn match_pkg4_at(b:int, p:int, l:int) -> int =
  (p + 10 <= l && buf_byte(b, p + 1) == 122 && buf_byte(b, p + 2) == 51 && buf_byte(b, p + 3) == 45 &&
   buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 118 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 114) ? 1 : 0;

effect(mmap)
fn scan_line_step(acc:int, i:int, b:int) -> int =
  let ls = rd_u64_le(b, 8480) in
  let le = rd_u64_le(b, 8488) in
  let p = 1048576 + ls + i in
  let lim = 1048576 + le in
  let has_kw = (acc & 1) | match_import_kw_at(b, p, lim) in
  let ch = buf_byte(b, p) in
  let is_q = (ch == 34 || ch == 39) ? 1 : 0 in
  let m0 = (acc & 2) | (is_q == 1 && match_pkg0_at(b, p, lim) == 1 ? 2 : 0) in
  let m1 = (acc & 4) | (is_q == 1 && match_pkg1_at(b, p, lim) == 1 ? 4 : 0) in
  let m2 = (acc & 8) | (is_q == 1 && match_pkg2_at(b, p, lim) == 1 ? 8 : 0) in
  let m3 = (acc & 16) | (is_q == 1 && match_pkg3_at(b, p, lim) == 1 ? 16 : 0) in
  let m4 = (acc & 32) | (is_q == 1 && match_pkg4_at(b, p, lim) == 1 ? 32 : 0) in
  has_kw | m0 | m1 | m2 | m3 | m4;

effect(mmap)
fn inc_pkg_count(b:int, p:int, d:int) -> int =
  let off = 8600 + (p * 3 + d) * 8 in
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);

effect(mmap)
fn process_line(b:int, ls:int, le:int, dir_idx:int) -> int =
  let llen = le - ls in
  llen <= 0 ? 0 :
  let _w0 = wr_u64_le(b, 8480, ls) in
  let _w1 = wr_u64_le(b, 8488, le) in
  let mask = iterate(scan_line_step, llen, 0, b + ((_w0 + _w1) & 0)) in
  (mask & 1) == 0 ? 0 :
  let _c0 = (mask & 2) != 0 ? inc_pkg_count(b, 0, dir_idx) : 0 in
  let _c1 = (mask & 4) != 0 ? inc_pkg_count(b, 1, dir_idx) : 0 in
  let _c2 = (mask & 8) != 0 ? inc_pkg_count(b, 2, dir_idx) : 0 in
  let _c3 = (mask & 16) != 0 ? inc_pkg_count(b, 3, dir_idx) : 0 in
  let _c4 = (mask & 32) != 0 ? inc_pkg_count(b, 4, dir_idx) : 0 in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;

effect(mmap)
fn flush_line_mask(b:int, mask:int, dir_idx:int) -> int =
  (mask & 1) == 0 ? 0 :
  let _c0 = (mask & 2) != 0 ? inc_pkg_count(b, 0, dir_idx) : 0 in
  let _c1 = (mask & 4) != 0 ? inc_pkg_count(b, 1, dir_idx) : 0 in
  let _c2 = (mask & 8) != 0 ? inc_pkg_count(b, 2, dir_idx) : 0 in
  let _c3 = (mask & 16) != 0 ? inc_pkg_count(b, 3, dir_idx) : 0 in
  let _c4 = (mask & 32) != 0 ? inc_pkg_count(b, 4, dir_idx) : 0 in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;

effect(mmap)
fn scan_byte_step(acc:int, i:int, b:int) -> int =
  let mask = acc & 63 in
  let fl = (acc >> 8) & 16777215 in
  let base = (acc >> 32) & 16777215 in
  let pos = base + i in
  pos >= fl ? acc :
  let p = 1048576 + pos in
  let ch = buf_byte(b, p) in
  let nmask =
    ch == 10 ?
      (mask == 0 ? 0 : (let _fl = flush_line_mask(b, mask, rd_u64_le(b, 8464)) in _fl & 0)) :
    (ch == 105 || ch == 102 || ch == 114) ?
      ((mask & 1) | match_import_kw_at(b, p, 1048576 + fl) | (mask & 62)) :
    (ch == 34 || ch == 39) ?
      (let lim = 1048576 + fl in
       let m0 = match_pkg0_at(b, p, lim) == 1 ? 2 : 0 in
       let m1 = match_pkg1_at(b, p, lim) == 1 ? 4 : 0 in
       let m2 = match_pkg2_at(b, p, lim) == 1 ? 8 : 0 in
       let m3 = match_pkg3_at(b, p, lim) == 1 ? 16 : 0 in
       let m4 = match_pkg4_at(b, p, lim) == 1 ? 32 : 0 in
       mask | m0 | m1 | m2 | m3 | m4) :
    mask in
  nmask | (fl << 8) | (base << 32);

effect(mmap)
fn scan_buf_chunks_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8480) in
  let fl = rd_u64_le(b, 8472) in
  pos >= fl ? acc :
  let rem = fl - pos in
  let n = rem < 65536 ? rem : 65536 in
  let init_acc = (acc & 63) | (fl << 8) | (pos << 32) in
  let res = iterate(scan_byte_step, n, init_acc, b) in
  let _wp = wr_u64_le(b, 8480, pos + n) in
  (res & 63) + (_wp & 0);

effect(openat, read, close, mmap)
fn read_all_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8480) in
  let sz = rd_u64_le(b, 8472) in
  pos >= sz ? 1 :
  let fd = rd_u64_le(b, 8520) in
  let want = sz - pos in
  let got = sys_read(fd, b + 1048576 + pos, want) in
  got <= 0 ? (0 - 1) : wr_u64_le(b, 8480, pos + got);

effect(openat, read, close, mmap)
fn scan_file(b:int, path:int, dir_idx:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 4194304) ? 1 : 0 in
  ok == 0 ? (let _c = sys_close(fd) in _c & 0) :
  let _wf = wr_u64_le(b, 8520, fd) in
  let _ws = wr_u64_le(b, 8472, sz) in
  let _wp = wr_u64_le(b, 8480, 0) in
  let _wd = wr_u64_le(b, 8464, dir_idx) in
  let _rd = iterate(read_all_step, 1024, 0, b + ((_wf + _ws + _wp + _wd) & 0)) in
  let pos = rd_u64_le(b, 8480) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _nf = wr_u64_le(b, 8456, rd_u64_le(b, 8456) + 1) in
  let _wfl = wr_u64_le(b, 8472, pos) in
  let _wls = wr_u64_le(b, 8480, 0) in
  let nchunks = pos == 0 ? 0 : ((pos + 65535) / 65536) in
  let last_mask = iterate(scan_buf_chunks_step, nchunks, 0, b + ((_cl + _nf + _wfl + _wls) & 0)) in
  flush_line_mask(b, last_mask, dir_idx);

effect(openat, getdents64, read, close, mmap)
fn dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8496) in
  let off = rd_u64_le(b, 8504) in
  off >= nread ? 1 :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? 1 :
  let dtype = buf_byte(ent, 18) in
  let name = ent + 19 in
  let _no = wr_u64_le(b, 8504, off + reclen) in
  is_skip_dir(name) == 1 ? (_no & 0) :
  let dir_idx = rd_u64_le(b, 8464) in
  let _jn = join_into(b + 9232, b + 8720, name) in
  _jn < 0 ? ((_no + _jn) & 0) :
  dtype == 4 ? push_stack(b, b + 9232 + ((_no + _jn) & 0), dir_idx) :
  dtype == 8 ? (is_code_file(name) == 1 ? scan_file(b, b + 9232 + ((_no + _jn) & 0), dir_idx) : 0) :
  (_no & 0);

effect(openat, getdents64, read, close, mmap)
fn read_dir_loop_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8512) in
  let nread = sys_getdents64(fd, b + 16384, 16384) in
  nread <= 0 ? 1 :
  let _wn = wr_u64_le(b, 8496, nread) in
  let _wo = wr_u64_le(b, 8504, 0) in
  let _ds = iterate(dent_step, 1024, 0, b + ((_wn + _wo) & 0)) in
  _ds & 0;

effect(openat, getdents64, read, close, mmap)
fn dfs_step(acc:int, i:int, b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp == 0 ? 1 :
  let nsp = sp - 1 in
  let _ws = wr_u64_le(b, 8448, nsp) in
  let src = b + 524288 + nsp * 512 in
  let dir_idx = buf_byte(src, 511) in
  let lp = cstr_len(src) in
  let _cp = copy_bytes(b + 8720, src, lp) in
  let _z = buf_set_byte(b + 8720, lp, 0) in
  let _wd = wr_u64_le(b, 8464, dir_idx) in
  let fd = sys_openat(0 - 100, b + 8720 + ((_ws + _cp + _z + _wd) & 0), 720896, 0) in
  fd < 0 ? 0 :
  let _wf = wr_u64_le(b, 8512, fd) in
  let _lp = iterate(read_dir_loop_step, 256, 0, b + (_wf & 0)) in
  let _cl = sys_close(fd + (_lp & 0)) in
  _cl & 0;

effect(mmap)
fn ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? sys_exit(1) :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? sys_exit(1) :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? sys_exit(1) :
  let etype = rd_u16_le(b, 4352 + 16) in
  let emach = rd_u16_le(b, 4352 + 18) in
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (etype != 2 || emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? sys_exit(1) :
  let ph = iterate(ph_count_step, phnum, 0, b) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  (pl >= 1 && pi == 0 && pd == 0) ?
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=PASS bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=FAIL bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256(b:int, path:int) -> int =
  let rc = hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _0 = sys_write(1, b + 240, 64) in
  let _1 = sys_write(1, "  ", 2) in
  let _2 = sys_write(1, path, cstr_len(path)) in
  let _3 = sys_write(1, "\n", 1) in
  sys_exit((_0 + _1 + _2 + _3) >= 0 ? 0 : 1);

effect(write, mmap)
fn emit_pkg_counts(b:int, p:int) -> int =
  let c0 = rd_u64_le(b, 8600 + (p * 3 + 0) * 8) in
  let c1 = rd_u64_le(b, 8600 + (p * 3 + 1) * 8) in
  let c2 = rd_u64_le(b, 8600 + (p * 3 + 2) * 8) in
  let _0 = sys_write(1, "{\"src\":", 7) in
  let _1 = sys_write_i64(1, c0) in
  let _2 = sys_write(1, ",\"scripts\":", 11) in
  let _3 = sys_write_i64(1, c1) in
  let _4 = sys_write(1, ",\"test\":", 8) in
  let _5 = sys_write_i64(1, c2) in
  let _6 = sys_write(1, "}", 1) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6;

effect(write, mmap, exit_group)
fn emit_summary(b:int) -> int =
  let fs = rd_u64_le(b, 8456) in
  let s0 = rd_u64_le(b, 8600) + rd_u64_le(b, 8608) + rd_u64_le(b, 8616) in
  let s1 = rd_u64_le(b, 8624) + rd_u64_le(b, 8632) + rd_u64_le(b, 8640) in
  let s2 = rd_u64_le(b, 8648) + rd_u64_le(b, 8656) + rd_u64_le(b, 8664) in
  let s3 = rd_u64_le(b, 8672) + rd_u64_le(b, 8680) + rd_u64_le(b, 8688) in
  let s4 = rd_u64_le(b, 8696) + rd_u64_le(b, 8704) + rd_u64_le(b, 8712) in
  let hard = s0 + s1 + s2 in
  let opt = s3 + s4 in
  let _0 = sys_write(1, "{\"schema\":\"gs-code/zero-dep-audit-v1\",\"filesScanned\":", 53) in
  let _1 = sys_write_i64(1, fs) in
  let _2 = sys_write(1, ",\"hardZeroViolations\":", 22) in
  let _3 = sys_write_i64(1, hard) in
  let _4 = sys_write(1, ",\"optionalOnlyRefs\":", 20) in
  let _5 = sys_write_i64(1, opt) in
  let _6 = sys_write(1, ",\"byPackage\":{\"@modelcontextprotocol/server\":", 45) in
  let _p0 = emit_pkg_counts(b + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), 0) in
  let _7 = sys_write(1, ",\"@modelcontextprotocol/client\":", 32) in
  let _p1 = emit_pkg_counts(b + ((_p0 + _7) & 0), 1) in
  let _8 = sys_write(1, ",\"zod\":", 7) in
  let _p2 = emit_pkg_counts(b + ((_p1 + _8) & 0), 2) in
  let _9 = sys_write(1, ",\"typescript\":", 14) in
  let _p3 = emit_pkg_counts(b + ((_p2 + _9) & 0), 3) in
  let _a = sys_write(1, ",\"z3-solver\":", 13) in
  let _p4 = emit_pkg_counts(b + ((_p3 + _a) & 0), 4) in
  let _b = sys_write(1, "}}\n", 3) in
  let _all = _0 + _1 + _2 + _3 + _4 + _5 + _6 + _p0 + _7 + _p1 + _8 + _p2 + _9 + _p3 + _a + _p4 + _b in
  sys_exit((_all >= 0 && hard > 0) ? 1 : (_all >= 0 ? 0 : 1));

fn eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(mmap)
fn zero_counts_step(acc:int, i:int, b:int) -> int =
  acc + wr_u64_le(b, 8600 + i * 8, 0);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_root(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 9744, root, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _s0 = buf_set_byte(b + 9232, 0, 115) in let _s1 = buf_set_byte(b + 9232, 1, 114) in
  let _s2 = buf_set_byte(b + 9232, 2, 99) in let _s3 = buf_set_byte(b + 9232, 3, 0) in
  let _j0 = join_into(b + 8720, b + 9744 + ((_cp + _zr) & 0), b + 9232 + ((_s0 + _s1 + _s2 + _s3) & 0)) in
  let _p0 = _j0 >= 0 ? push_stack(b, b + 8720 + (_j0 & 0), 0) : 0 in
  let _c0 = buf_set_byte(b + 9232, 0, 115) in let _c1 = buf_set_byte(b + 9232, 1, 99) in
  let _c2 = buf_set_byte(b + 9232, 2, 114) in let _c3 = buf_set_byte(b + 9232, 3, 105) in
  let _c4 = buf_set_byte(b + 9232, 4, 112) in let _c5 = buf_set_byte(b + 9232, 5, 116) in
  let _c6 = buf_set_byte(b + 9232, 6, 115) in let _c7 = buf_set_byte(b + 9232, 7, 0) in
  let _j1 = join_into(b + 8720, b + 9744 + (_p0 & 0), b + 9232 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) & 0)) in
  let _p1 = _j1 >= 0 ? push_stack(b, b + 8720 + (_j1 & 0), 1) : 0 in
  let _t0 = buf_set_byte(b + 9232, 0, 116) in let _t1 = buf_set_byte(b + 9232, 1, 101) in
  let _t2 = buf_set_byte(b + 9232, 2, 115) in let _t3 = buf_set_byte(b + 9232, 3, 116) in
  let _t4 = buf_set_byte(b + 9232, 4, 0) in
  let _j2 = join_into(b + 8720, b + 9744 + (_p1 & 0), b + 9232 + ((_t0 + _t1 + _t2 + _t3 + _t4) & 0)) in
  let _p2 = _j2 >= 0 ? push_stack(b, b + 8720 + (_j2 & 0), 2) : 0 in
  let _d = iterate(dfs_step, 4096, 0, b + (_p2 & 0)) in
  emit_summary(b + (_d & 0));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(5242880) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _zc = iterate(zero_counts_step, 15, 0, b + ((_z0 + _z1) & 0)) in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     run_root(b + (_zc & 0), b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     eq_sha_flag(a1) == 1 ? do_sha256(b, a2) :
     eq_elf_flag(a1) == 1 ? do_check_elf(b, a2) :
     eq_root_flag(a1) == 1 ? run_root(b + (_zc & 0), a2) :
     sys_exit(2)) :
  sys_exit(2);
