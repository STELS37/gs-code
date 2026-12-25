// Pure-GS ABI v2 zero-libc Strict Zero-Dependency Gate (replaces gs_verify_zero_deps.c).
// Buffer layout inside sys_mmap_rw(5242880):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8719 : counters:
//                           8448=stack_sp, 8456=files_scanned, 8464=pkg_deps,
//                           8472=static_ext, 8480=dyn_opt, 8488=dyn_unexp,
//                           8496=file_len, 8504=pos, 8512=dent_nread, 8520=dent_off,
//                           8528=dir_fd, 8536=hash_fd, 8544=hash_rem,
//                           8552=line_start
//   b +    8720 ..   9231 : cur_dir (512 B)
//   b +    9232 ..   9743 : child_path (512 B)
//   b +    9744 ..  10255 : root_path (512 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B)
//   b + 1048576 ..5242879 : file content buf (4 MiB)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn is_sp(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;
fn is_spnl(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_ident_start(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 64 || c == 95) ? 1 : 0;
fn is_spec_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) ||
   c == 64 || c == 95 || c == 46 || c == 47 || c == 45) ? 1 : 0;
fn is_wb(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) ||
   c == 95 || c == 36) ? 0 : 1;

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
  acc + s256_set_u32(c, 64 + (i % 16) * 4, s256_get_u32(c, 128 + i * 4));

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
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + wi) in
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
fn s256_copy_64_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 128 + i, buf_byte(b, 32768 + acc + i)) in
  acc + (_w & 0);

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
     iterate(s256_feed_chunk_step, n - p1, r1, b)) :
    iterate(s256_feed_chunk_step, n, n + (0 << 32), b + (_ab & 0)) in
  _st & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  acc >= 56 ? acc : (let _w = buf_set_byte(c, 128 + acc, 0) in acc + 1 + (_w & 0));

effect(mmap)
fn s256_zero_tail_step(acc:int, i:int, c:int) -> int =
  acc >= 64 ? acc : (let _w = buf_set_byte(c, 128 + acc, 0) in acc + 1 + (_w & 0));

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
  let rem = rd_u64_le(b, 8544) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8536) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = s256_update_chunk(b, got) in
  let _r = wr_u64_le(b, 8544, rem - got) in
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
  let _wf = wr_u64_le(b, 8536, fd) in
  let _wr = wr_u64_le(b, 8544, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8544) in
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
  let _w = buf_set_byte(dst, i, buf_byte(acc, i)) in
  acc + (_w & 0);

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
fn push_stack(b:int, p:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let dst = b + 524288 + sp * 512 in
  let lp = cstr_len(p) in
  lp >= 510 ? (0 - 1) :
  let _c = copy_bytes(dst, p, lp) in
  let _z = buf_set_byte(dst, lp, 0) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _s) & 0;

effect(mmap)
fn is_skip_entry(name:int) -> int =
  let c0 = buf_byte(name, 0) in
  c0 == 46 ? 1 :
  (c0 == 110 && buf_byte(name, 1) == 111 && buf_byte(name, 2) == 100 && buf_byte(name, 3) == 101 &&
   buf_byte(name, 4) == 95 && buf_byte(name, 5) == 109 && buf_byte(name, 6) == 111 &&
   buf_byte(name, 7) == 100 && buf_byte(name, 8) == 117 && buf_byte(name, 9) == 108 &&
   buf_byte(name, 10) == 101 && buf_byte(name, 11) == 115 && buf_byte(name, 12) == 0) ? 1 : 0;

effect(mmap)
fn is_js_file(name:int) -> int =
  let n = cstr_len(name) in
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 109 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 99 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 : 0;

effect(mmap)
fn is_ext_spec_step(acc:int, i:int, b:int) -> int =
  let s0 = acc & 16777215 in
  let ok = (acc >> 32) & 1 in
  ok == 0 ? acc :
  (is_spec_char(buf_byte(b, 1048576 + s0 + i)) == 1 ? acc : s0);

effect(mmap)
fn is_external_spec(b:int, s0:int, slen:int) -> int =
  slen <= 0 ? 0 :
  let c0 = buf_byte(b, 1048576 + s0) in
  (c0 == 46 || c0 == 47 || is_ident_start(c0) == 0) ? 0 :
  (slen >= 5 && c0 == 110 && buf_byte(b, 1048576 + s0 + 1) == 111 && buf_byte(b, 1048576 + s0 + 2) == 100 &&
   buf_byte(b, 1048576 + s0 + 3) == 101 && buf_byte(b, 1048576 + s0 + 4) == 58) ? 0 :
  (slen >= 5 && c0 == 102 && buf_byte(b, 1048576 + s0 + 1) == 105 && buf_byte(b, 1048576 + s0 + 2) == 108 &&
   buf_byte(b, 1048576 + s0 + 3) == 101 && buf_byte(b, 1048576 + s0 + 4) == 58) ? 0 :
  let r = iterate(is_ext_spec_step, slen, s0 | (1 << 32), b) in
  (r >> 32) & 1;

effect(mmap)
fn is_allowed_opt_dyn(b:int, s0:int, slen:int) -> int =
  let p = 1048576 + s0 in
  (slen == 9 && buf_byte(b, p) == 122 && buf_byte(b, p + 1) == 51 && buf_byte(b, p + 2) == 45 &&
   buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 108 &&
   buf_byte(b, p + 6) == 118 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 114) ? 1 :
  (slen == 10 && buf_byte(b, p) == 116 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 99 &&
   buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 112 &&
   buf_byte(b, p + 9) == 116) ? 1 :
  (slen == 6 && buf_byte(b, p) == 118 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 99 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101) ? 1 : 0;

effect(mmap)
fn is_ignored_dyn(b:int, s0:int, slen:int) -> int =
  let p = 1048576 + s0 in
  (slen == 4 && buf_byte(b, p) == 115 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 99) ? 1 :
  (slen == 3 && buf_byte(b, p) == 109 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 100) ? 1 :
  (slen == 7 && buf_byte(b, p) == 102 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 120 &&
   buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101) ? 1 : 0;

effect(mmap)
fn match_dyn_pfx_len(b:int, p:int, lim:int) -> int =
  let c0 = buf_byte(b, p) in
  (c0 == 105 && p + 7 <= lim && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
   buf_byte(b, p + 6) == 40) ? 7 :
  (c0 == 114 && p + 16 <= lim && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 113 &&
   buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 46 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 115 && buf_byte(b, p + 11) == 111 &&
   buf_byte(b, p + 12) == 108 && buf_byte(b, p + 13) == 118 && buf_byte(b, p + 14) == 101 &&
   buf_byte(b, p + 15) == 40) ? 16 :
  (c0 == 114 && p + 8 <= lim && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 113 &&
   buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 40) ? 8 :
  (c0 == 95 && p + 19 <= lim && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 115 &&
   buf_byte(b, p + 3) == 82 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 113 &&
   buf_byte(b, p + 6) == 117 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 46 && buf_byte(b, p + 11) == 114 &&
   buf_byte(b, p + 12) == 101 && buf_byte(b, p + 13) == 115 && buf_byte(b, p + 14) == 111 &&
   buf_byte(b, p + 15) == 108 && buf_byte(b, p + 16) == 118 && buf_byte(b, p + 17) == 101 &&
   buf_byte(b, p + 18) == 40) ? 19 :
  (c0 == 95 && p + 11 <= lim && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 115 &&
   buf_byte(b, p + 3) == 82 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 113 &&
   buf_byte(b, p + 6) == 117 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 40) ? 11 : 0;

effect(mmap)
fn skip_sp_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 32) & 16777215 in
  p >= lim ? acc :
  (is_sp(buf_byte(b, 1048576 + p)) == 1 ? ((p + 1) | (lim << 32)) : acc);

effect(mmap)
fn find_q_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 24) & 16777215 in
  let q = (acc >> 48) & 255 in
  p >= lim ? acc :
  (buf_byte(b, 1048576 + p) == q ? acc : ((p + 1) | (lim << 24) | (q << 48)));

effect(mmap)
fn check_dyn_at(b:int, pos:int, fl:int, pl:int) -> int =
  let p0 = pos + pl in
  let r0 = iterate(skip_sp_step, 16, p0 | (fl << 32), b) in
  let pq = r0 & 16777215 in
  pq >= fl ? 0 :
  let q = buf_byte(b, 1048576 + pq) in
  (q != 34 && q != 39) ? 0 :
  let s0 = pq + 1 in
  let r1 = iterate(find_q_step, 128, s0 | (fl << 24) | (q << 48), b) in
  let qe = r1 & 16777215 in
  (qe >= fl || buf_byte(b, 1048576 + qe) != q) ? 0 :
  let slen = qe - s0 in
  let r2 = iterate(skip_sp_step, 16, (qe + 1) | (fl << 32), b) in
  let pc = r2 & 16777215 in
  (pc >= fl || buf_byte(b, 1048576 + pc) != 41) ? 0 :
  (is_external_spec(b, s0, slen) == 1 && is_ignored_dyn(b, s0, slen) == 0) ?
    (let _w0 = wr_u64_le(b, 8480, rd_u64_le(b, 8480) + 1) in
     let _w1 = is_allowed_opt_dyn(b, s0, slen) == 0 ? wr_u64_le(b, 8488, rd_u64_le(b, 8488) + 1) : 0 in
     (_w0 + _w1) & 0) : 0;

effect(mmap)
fn check_static_at(b:int, ls:int, fl:int) -> int =
  let r0 = iterate(skip_sp_step, 64, ls | (fl << 32), b) in
  let i = r0 & 16777215 in
  let p = 1048576 + i in
  let lim = 1048576 + fl in
  let is_imp = (i + 6 <= fl && buf_byte(b, p) == 105 && buf_byte(b, p + 1) == 109 &&
                buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 111 &&
                buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
                (i + 6 == fl || is_wb(buf_byte(b, p + 6)) == 1)) ? 1 : 0 in
  let is_exp = (i + 6 <= fl && buf_byte(b, p) == 101 && buf_byte(b, p + 1) == 120 &&
                buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 111 &&
                buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
                (i + 6 == fl || is_wb(buf_byte(b, p + 6)) == 1)) ? 1 : 0 in
  (is_imp == 0 && is_exp == 0) ? 0 :
  let r1 = iterate(skip_sp_step, 32, (i + 6) | (fl << 32), b) in
  let j = r1 & 16777215 in
  j >= fl ? 0 :
  let cj = buf_byte(b, 1048576 + j) in
  (is_imp == 1 && (cj == 34 || cj == 39)) ?
    (let s0 = j + 1 in
     let r2 = iterate(find_q_step, 128, s0 | (fl << 24) | (cj << 48), b) in
     let qe = r2 & 16777215 in
     (qe < fl && buf_byte(b, 1048576 + qe) == cj && is_external_spec(b, s0, qe - s0) == 1) ?
       wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) : 0) :
  (let r3 = iterate(static_from_step, 256, j | (fl << 24), b) in
   let k = r3 & 16777215 in
   let found = (r3 >> 48) & 1 in
   found == 0 ? 0 :
   let rp = iterate(skip_sp_step, 32, (k + 4) | (fl << 32), b) in
   let pq = rp & 16777215 in
   pq >= fl ? 0 :
   let q = buf_byte(b, 1048576 + pq) in
   (q != 34 && q != 39) ? 0 :
   let s0 = pq + 1 in
   let r4 = iterate(find_q_step, 128, s0 | (fl << 24) | (q << 48), b) in
   let qe = r4 & 16777215 in
   (qe < fl && buf_byte(b, 1048576 + qe) == q && is_external_spec(b, s0, qe - s0) == 1) ?
     wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) : 0);

effect(mmap)
fn static_from_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 24) & 16777215 in
  let done = (acc >> 49) & 1 in
  (done == 1 || p + 4 >= lim) ? acc :
  let ch = buf_byte(b, 1048576 + p) in
  (ch == 10 || ch == 34 || ch == 39) ? (p | (lim << 24) | (1 << 49)) :
  (ch == 102 && buf_byte(b, 1048576 + p + 1) == 114 && buf_byte(b, 1048576 + p + 2) == 111 &&
   buf_byte(b, 1048576 + p + 3) == 109 && is_wb(buf_byte(b, 1048576 + p - 1)) == 1 &&
   is_wb(buf_byte(b, 1048576 + p + 4)) == 1) ?
    (p | (lim << 24) | (1 << 48) | (1 << 49)) :
    ((p + 1) | (lim << 24));

effect(mmap)
fn scan_byte_step(acc:int, i:int, b:int) -> int =
  let fl = (acc >> 8) & 16777215 in
  let base = (acc >> 32) & 16777215 in
  let at_bol = acc & 1 in
  let pos = base + i in
  pos >= fl ? acc :
  let p = 1048576 + pos in
  let ch = buf_byte(b, p) in
  let _st = (at_bol == 1 && (ch == 105 || ch == 101 || is_sp(ch) == 1)) ?
    check_static_at(b, pos, fl) : 0 in
  let _dy = (ch == 105 || ch == 114 || ch == 95) ?
    (let pl = match_dyn_pfx_len(b, p, 1048576 + fl) in
     pl > 0 ? check_dyn_at(b, pos, fl, pl) : 0) : 0 in
  let nbol = ch == 10 ? 1 : 0 in
  (nbol + ((_st + _dy) & 0)) | (fl << 8) | (base << 32);

effect(mmap)
fn scan_buf_chunks_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8504) in
  let fl = rd_u64_le(b, 8496) in
  pos >= fl ? acc :
  let rem = fl - pos in
  let n = rem < 65536 ? rem : 65536 in
  let init_acc = (acc & 1) | (fl << 8) | (pos << 32) in
  let res = iterate(scan_byte_step, n, init_acc, b) in
  let _wp = wr_u64_le(b, 8504, pos + n) in
  (res & 1) + (_wp & 0);

effect(openat, read, close, mmap)
fn read_all_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8504) in
  let sz = rd_u64_le(b, 8496) in
  pos >= sz ? 1 :
  let fd = rd_u64_le(b, 8536) in
  let got = sys_read(fd, b + 1048576 + pos, sz - pos) in
  got <= 0 ? (0 - 1) : wr_u64_le(b, 8504, pos + got);

effect(openat, read, close, mmap)
fn scan_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 4194304) ? 1 : 0 in
  ok == 0 ? (let _c = sys_close(fd) in _c & 0) :
  let _wf = wr_u64_le(b, 8536, fd) in
  let _ws = wr_u64_le(b, 8496, sz) in
  let _wp = wr_u64_le(b, 8504, 0) in
  let _rd = iterate(read_all_step, 1024, 0, b + ((_wf + _ws + _wp) & 0)) in
  let pos = rd_u64_le(b, 8504) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _nf = wr_u64_le(b, 8456, rd_u64_le(b, 8456) + 1) in
  let _wfl = wr_u64_le(b, 8496, pos) in
  let _wls = wr_u64_le(b, 8504, 0) in
  let nchunks = pos == 0 ? 0 : ((pos + 65535) / 65536) in
  let _sc = iterate(scan_buf_chunks_step, nchunks, 1, b + ((_cl + _nf + _wfl + _wls) & 0)) in
  _sc & 0;

effect(mmap)
fn skip_spnl_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 32) & 16777215 in
  p >= lim ? acc :
  (is_spnl(buf_byte(b, 1048576 + p)) == 1 ? ((p + 1) | (lim << 32)) : acc);

effect(mmap)
fn check_pkg_obj_nonempty(b:int, j:int, fl:int) -> int =
  let r0 = iterate(skip_spnl_step, 64, j | (fl << 32), b) in
  let p0 = r0 & 16777215 in
  (p0 >= fl || buf_byte(b, 1048576 + p0) != 58) ? 0 :
  let r1 = iterate(skip_spnl_step, 64, (p0 + 1) | (fl << 32), b) in
  let p1 = r1 & 16777215 in
  (p1 >= fl || buf_byte(b, 1048576 + p1) != 123) ? 0 :
  let r2 = iterate(skip_spnl_step, 64, (p1 + 1) | (fl << 32), b) in
  let p2 = r2 & 16777215 in
  (p2 < fl && buf_byte(b, 1048576 + p2) != 125) ? 1 : 0;

effect(mmap)
fn match_pkg_key(b:int, p:int, fl:int) -> int =
  buf_byte(b, 1048576 + p) != 34 ? 0 :
  let b0 = 1048576 + p in
  (p + 14 < fl && buf_byte(b, b0 + 1) == 100 && buf_byte(b, b0 + 2) == 101 && buf_byte(b, b0 + 3) == 112 &&
   buf_byte(b, b0 + 4) == 101 && buf_byte(b, b0 + 5) == 110 && buf_byte(b, b0 + 6) == 100 &&
   buf_byte(b, b0 + 7) == 101 && buf_byte(b, b0 + 8) == 110 && buf_byte(b, b0 + 9) == 99 &&
   buf_byte(b, b0 + 10) == 105 && buf_byte(b, b0 + 11) == 101 && buf_byte(b, b0 + 12) == 115 &&
   buf_byte(b, b0 + 13) == 34) ? 14 :
  (p + 17 < fl && buf_byte(b, b0 + 1) == 100 && buf_byte(b, b0 + 2) == 101 && buf_byte(b, b0 + 3) == 118 &&
   buf_byte(b, b0 + 4) == 68 && buf_byte(b, b0 + 5) == 101 && buf_byte(b, b0 + 6) == 112 &&
   buf_byte(b, b0 + 7) == 101 && buf_byte(b, b0 + 8) == 110 && buf_byte(b, b0 + 9) == 100 &&
   buf_byte(b, b0 + 10) == 101 && buf_byte(b, b0 + 11) == 110 && buf_byte(b, b0 + 12) == 99 &&
   buf_byte(b, b0 + 13) == 105 && buf_byte(b, b0 + 14) == 101 && buf_byte(b, b0 + 15) == 115 &&
   buf_byte(b, b0 + 16) == 34) ? 17 :
  (p + 22 < fl && buf_byte(b, b0 + 1) == 111 && buf_byte(b, b0 + 2) == 112 && buf_byte(b, b0 + 3) == 116 &&
   buf_byte(b, b0 + 4) == 105 && buf_byte(b, b0 + 5) == 111 && buf_byte(b, b0 + 6) == 110 &&
   buf_byte(b, b0 + 7) == 97 && buf_byte(b, b0 + 8) == 108 && buf_byte(b, b0 + 9) == 68 &&
   buf_byte(b, b0 + 10) == 101 && buf_byte(b, b0 + 11) == 112 && buf_byte(b, b0 + 12) == 101 &&
   buf_byte(b, b0 + 13) == 110 && buf_byte(b, b0 + 14) == 100 && buf_byte(b, b0 + 15) == 101 &&
   buf_byte(b, b0 + 16) == 110 && buf_byte(b, b0 + 17) == 99 && buf_byte(b, b0 + 18) == 105 &&
   buf_byte(b, b0 + 19) == 101 && buf_byte(b, b0 + 20) == 115 && buf_byte(b, b0 + 21) == 34) ? 22 : 0;

effect(mmap)
fn pkg_scan_step(acc:int, i:int, b:int) -> int =
  let fl = acc & 16777215 in
  let kl = match_pkg_key(b, i, fl) in
  kl == 0 ? acc :
  let ne = check_pkg_obj_nonempty(b, i + kl, fl) in
  ne == 0 ? acc :
  let _w = wr_u64_le(b, 8464, rd_u64_le(b, 8464) + 1) in
  acc + (_w & 0);

effect(openat, read, close, mmap)
fn audit_package_json(b:int, root:int) -> int =
  let _0 = buf_set_byte(b + 9232, 0, 112) in let _1 = buf_set_byte(b + 9232, 1, 97) in
  let _2 = buf_set_byte(b + 9232, 2, 99) in let _3 = buf_set_byte(b + 9232, 3, 107) in
  let _4 = buf_set_byte(b + 9232, 4, 97) in let _5 = buf_set_byte(b + 9232, 5, 103) in
  let _6 = buf_set_byte(b + 9232, 6, 101) in let _7 = buf_set_byte(b + 9232, 7, 46) in
  let _8 = buf_set_byte(b + 9232, 8, 106) in let _9 = buf_set_byte(b + 9232, 9, 115) in
  let _a = buf_set_byte(b + 9232, 10, 111) in let _b = buf_set_byte(b + 9232, 11, 110) in
  let _c = buf_set_byte(b + 9232, 12, 0) in
  let _jn = join_into(b + 8720, root, b + 9232 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c) & 0)) in
  _jn < 0 ? 0 :
  let fd = sys_openat(0 - 100, b + 8720 + (_jn & 0), 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 65536) ? 1 : 0 in
  ok == 0 ? (let _cl = sys_close(fd) in _cl & 0) :
  let _wf = wr_u64_le(b, 8536, fd) in
  let _ws = wr_u64_le(b, 8496, sz) in
  let _wp = wr_u64_le(b, 8504, 0) in
  let _rd = iterate(read_all_step, 16, 0, b + ((_wf + _ws + _wp) & 0)) in
  let pos = rd_u64_le(b, 8504) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _ps = iterate(pkg_scan_step, pos, pos, b + (_cl & 0)) in
  _ps & 0;

effect(openat, getdents64, read, close, mmap)
fn dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8512) in
  let off = rd_u64_le(b, 8520) in
  off >= nread ? 1 :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? 1 :
  let dtype = buf_byte(ent, 18) in
  let name = ent + 19 in
  let _no = wr_u64_le(b, 8520, off + reclen) in
  is_skip_entry(name) == 1 ? (_no & 0) :
  let _jn = join_into(b + 9232, b + 8720, name) in
  _jn < 0 ? ((_no + _jn) & 0) :
  dtype == 4 ? push_stack(b, b + 9232 + ((_no + _jn) & 0)) :
  dtype == 8 ? (is_js_file(name) == 1 ? scan_file(b, b + 9232 + ((_no + _jn) & 0)) : 0) :
  (_no & 0);

effect(openat, getdents64, read, close, mmap)
fn read_dir_loop_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let nread = sys_getdents64(fd, b + 16384, 16384) in
  nread <= 0 ? 1 :
  let _wn = wr_u64_le(b, 8512, nread) in
  let _wo = wr_u64_le(b, 8520, 0) in
  let _ds = iterate(dent_step, 1024, 0, b + ((_wn + _wo) & 0)) in
  _ds & 0;

effect(openat, getdents64, read, close, mmap)
fn dfs_step(acc:int, i:int, b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp == 0 ? 1 :
  let nsp = sp - 1 in
  let _ws = wr_u64_le(b, 8448, nsp) in
  let src = b + 524288 + nsp * 512 in
  let lp = cstr_len(src) in
  let _cp = copy_bytes(b + 8720, src, lp) in
  let _z = buf_set_byte(b + 8720, lp, 0) in
  let fd = sys_openat(0 - 100, b + 8720 + ((_ws + _cp + _z) & 0), 720896, 0) in
  fd < 0 ? 0 :
  let _wf = wr_u64_le(b, 8528, fd) in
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

effect(write, mmap, exit_group)
fn emit_summary(b:int) -> int =
  let fs = rd_u64_le(b, 8456) in
  let pd = rd_u64_le(b, 8464) in
  let se = rd_u64_le(b, 8472) in
  let do_ = rd_u64_le(b, 8480) in
  let du = rd_u64_le(b, 8488) in
  let ok = (pd == 0 && se == 0 && du == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"schema\":\"gs-code/zero-dependency-audit-v1\",\"filesScanned\":", 60) in
  let _1 = sys_write_i64(1, fs) in
  let _2 = sys_write(1, ",\"packageJsonNonEmptyDepSections\":", 34) in
  let _3 = sys_write_i64(1, pd) in
  let _4 = sys_write(1, ",\"staticExternalImports\":", 25) in
  let _5 = sys_write_i64(1, se) in
  let _6 = sys_write(1, ",\"optionalDynamicReferences\":", 29) in
  let _7 = sys_write_i64(1, do_) in
  let _8 = sys_write(1, ",\"unexpectedDynamicReferences\":", 31) in
  let _9 = sys_write_i64(1, du) in
  let _a = sys_write(1, ",\"ok\":\"", 7) in
  let _b = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _c = sys_write(1, "\"}\n", 3) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c in
  sys_exit((_all >= 0 && ok == 1) ? 0 : (_all >= 0 ? 1 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn push_5_dirs(b:int) -> int =
  let _s0 = buf_set_byte(b + 9232, 0, 115) in let _s1 = buf_set_byte(b + 9232, 1, 114) in
  let _s2 = buf_set_byte(b + 9232, 2, 99) in let _s3 = buf_set_byte(b + 9232, 3, 0) in
  let _j0 = join_into(b + 8720, b + 9744, b + 9232 + ((_s0+_s1+_s2+_s3) & 0)) in
  let _p0 = _j0 >= 0 ? push_stack(b, b + 8720 + (_j0 & 0)) : 0 in
  let _c0 = buf_set_byte(b + 9232, 0, 115) in let _c1 = buf_set_byte(b + 9232, 1, 99) in
  let _c2 = buf_set_byte(b + 9232, 2, 114) in let _c3 = buf_set_byte(b + 9232, 3, 105) in
  let _c4 = buf_set_byte(b + 9232, 4, 112) in let _c5 = buf_set_byte(b + 9232, 5, 116) in
  let _c6 = buf_set_byte(b + 9232, 6, 115) in let _c7 = buf_set_byte(b + 9232, 7, 0) in
  let _j1 = join_into(b + 8720, b + 9744 + (_p0 & 0), b + 9232 + ((_c0+_c1+_c2+_c3+_c4+_c5+_c6+_c7) & 0)) in
  let _p1 = _j1 >= 0 ? push_stack(b, b + 8720 + (_j1 & 0)) : 0 in
  let _t0 = buf_set_byte(b + 9232, 0, 116) in let _t1 = buf_set_byte(b + 9232, 1, 101) in
  let _t2 = buf_set_byte(b + 9232, 2, 115) in let _t3 = buf_set_byte(b + 9232, 3, 116) in
  let _t4 = buf_set_byte(b + 9232, 4, 0) in
  let _j2 = join_into(b + 8720, b + 9744 + (_p1 & 0), b + 9232 + ((_t0+_t1+_t2+_t3+_t4) & 0)) in
  let _p2 = _j2 >= 0 ? push_stack(b, b + 8720 + (_j2 & 0)) : 0 in
  let _e0 = buf_set_byte(b + 9232, 0, 101) in let _e1 = buf_set_byte(b + 9232, 1, 120) in
  let _e2 = buf_set_byte(b + 9232, 2, 97) in let _e3 = buf_set_byte(b + 9232, 3, 109) in
  let _e4 = buf_set_byte(b + 9232, 4, 112) in let _e5 = buf_set_byte(b + 9232, 5, 108) in
  let _e6 = buf_set_byte(b + 9232, 6, 101) in let _e7 = buf_set_byte(b + 9232, 7, 115) in
  let _e8 = buf_set_byte(b + 9232, 8, 0) in
  let _j3 = join_into(b + 8720, b + 9744 + (_p2 & 0), b + 9232 + ((_e0+_e1+_e2+_e3+_e4+_e5+_e6+_e7+_e8) & 0)) in
  let _p3 = _j3 >= 0 ? push_stack(b, b + 8720 + (_j3 & 0)) : 0 in
  let _i0 = buf_set_byte(b + 9232, 0, 105) in let _i1 = buf_set_byte(b + 9232, 1, 110) in
  let _i2 = buf_set_byte(b + 9232, 2, 116) in let _i3 = buf_set_byte(b + 9232, 3, 101) in
  let _i4 = buf_set_byte(b + 9232, 4, 103) in let _i5 = buf_set_byte(b + 9232, 5, 114) in
  let _i6 = buf_set_byte(b + 9232, 6, 97) in let _i7 = buf_set_byte(b + 9232, 7, 116) in
  let _i8 = buf_set_byte(b + 9232, 8, 105) in let _i9 = buf_set_byte(b + 9232, 9, 111) in
  let _ia = buf_set_byte(b + 9232, 10, 110) in let _ib = buf_set_byte(b + 9232, 11, 0) in
  let _j4 = join_into(b + 8720, b + 9744 + (_p3 & 0), b + 9232 + ((_i0+_i1+_i2+_i3+_i4+_i5+_i6+_i7+_i8+_i9+_ia+_ib) & 0)) in
  let _p4 = _j4 >= 0 ? push_stack(b, b + 8720 + (_j4 & 0)) : 0 in
  _p4 & 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_root(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 9744, root, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _pk = audit_package_json(b, b + 9744 + ((_cp + _zr) & 0)) in
  let _p5 = push_5_dirs(b + (_pk & 0)) in
  let _d = iterate(dfs_step, 4096, 0, b + (_p5 & 0)) in
  emit_summary(b + (_d & 0));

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

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(5242880) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _z4 = wr_u64_le(b, 8480, 0) in
  let _z5 = wr_u64_le(b, 8488, 0) in
  let _zz = (_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     run_root(b + _zz, b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     eq_sha_flag(a1) == 1 ? do_sha256(b, a2) :
     eq_elf_flag(a1) == 1 ? do_check_elf(b, a2) :
     eq_root_flag(a1) == 1 ? run_root(b + _zz, a2) :
     sys_exit(2)) :
  sys_exit(2);
