// Pure-GS ABI v2 zero-libc Examples Manifest Validator (replaces gs_verify_examples_manifests.c).
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   4352 ..    8447 : ELF header buf (4096 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem,
//                           8464=jbase, 8472=jlen, 8480=jpos,
//                           8488=manifests, 8496=documented, 8504=contracts,
//                           8512=components, 8520=failed,
//                           8528=sp_top, 8536=err_flag,
//                           8544=dir_fd, 8552=dent_nread, 8560=dent_off,
//                           8568=saved_dent_nread, 8576=saved_dent_off,
//                           8584=obj_end, 8592=val_start, 8600=val_end,
//                           8608=spec_vs, 8616=spec_ve,
//                           8624=comp_p, 8632=comp_end
//   b +   8720 ..    9231 : ex_root (512 B)
//   b +   9232 ..    9743 : edir (512 B)
//   b +   9744 ..   10255 : root_path (512 B)
//   b +  10256 ..   10767 : mpath (512 B)
//   b +  10768 ..   11279 : spath (512 B)
//   b +  11280 ..   11791 : sbuf (512 B)
//   b +  11792 ..   12047 : dir_name (256 B)
//   b +  12048 ..   12303 : key_buf (256 B)
//   b +  12304 ..   12559 : json_stack (256 B)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b + 262144 ..  524287 : main manifest JSON buf (262144 B)
//   b + 524288 ..  786431 : sub JSON buf (262144 B)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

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
  _h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_lh+_ll+_bl+_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7;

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
  let _r = iterate(s256_round_step, 64, 0, c + ((_l+_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let _u0 = s256_set_u32(c, 0, s256_get_u32(c, 0) + s256_get_u32(c, 32)) in
  let _u1 = s256_set_u32(c, 4, s256_get_u32(c, 4) + s256_get_u32(c, 36)) in
  let _u2 = s256_set_u32(c, 8, s256_get_u32(c, 8) + s256_get_u32(c, 40)) in
  let _u3 = s256_set_u32(c, 12, s256_get_u32(c, 12) + s256_get_u32(c, 44)) in
  let _u4 = s256_set_u32(c, 16, s256_get_u32(c, 16) + s256_get_u32(c, 48)) in
  let _u5 = s256_set_u32(c, 20, s256_get_u32(c, 20) + s256_get_u32(c, 52)) in
  let _u6 = s256_set_u32(c, 24, s256_get_u32(c, 24) + s256_get_u32(c, 56)) in
  let _u7 = s256_set_u32(c, 28, s256_get_u32(c, 28) + s256_get_u32(c, 60)) in
  (_r+_u0+_u1+_u2+_u3+_u4+_u5+_u6+_u7) & 0;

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
  let _hx = iterate(s256_hex_step, 32, 0, c + ((_cf+_d0+_d1+_d2+_d3+_d4+_d5+_d6+_d7) & 0)) in
  _hx & 0;

effect(openat, read, close, mmap)
fn stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = rd_u64_le(b, 8456) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8448) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = s256_update_chunk(b, got) in
  let _r = wr_u64_le(b, 8456, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap, write, exit_group)
fn do_sha256(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? sys_exit(1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  is_reg == 0 ? (let _c = sys_close(fd) in sys_exit(1 + (_c & 0))) :
  let _hi = gs_sha256_init(b) in
  let _wf = wr_u64_le(b, 8448, fd) in
  let _wr = wr_u64_le(b, 8456, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8456) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? sys_exit(1) :
  let _fn = gs_sha256_final(b) in
  let _nl = buf_set_byte(b, 304, 10) in
  let _w = sys_write(1, b + 240 + ((_fn + _nl) & 0), 65) in
  sys_exit(_w == 65 ? 0 : 1);

effect(mmap)
fn ph_check_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  acc | (pt == 1 ? 1 : 0) | (pt == 3 ? 2 : 0) | (pt == 2 ? 4 : 0);

effect(openat, read, close, mmap, write, exit_group)
fn do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let ok0 = fd < 0 ? 0 :
    (let fst = sys_fstat(fd, b + 4096) in
     let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
     let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
     let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
     let want = sz < 4096 ? sz : 4096 in
     let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
     let _cl = sys_close(fd + (got & 0)) in
     let h0 = (got >= 64 && _cl == 0 &&
               buf_byte(b, 4352) == 127 && buf_byte(b, 4353) == 69 &&
               buf_byte(b, 4354) == 76 && buf_byte(b, 4355) == 70 &&
               buf_byte(b, 4356) == 2 && buf_byte(b, 4357) == 1 &&
               rd_u16_le(b, 4352 + 18) == 62) ? 1 : 0 in
     h0 == 0 ? 0 :
     let phoff = rd_u64_le(b, 4352 + 32) in
     let phent = rd_u16_le(b, 4352 + 54) in
     let phnum = rd_u16_le(b, 4352 + 56) in
     (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
     (iterate(ph_check_step, phnum, 0, b) == 1 ? 1 : 0)) in
  let _w = ok0 == 1 ?
    sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27) :
    sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((_w > 0 && ok0 == 1) ? 0 : 1);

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
fn trim_slash_len(p:int, len:int) -> int =
  (len > 1 && buf_byte(p, len - 1) == 47) ? len - 1 : len;

effect(mmap)
fn join_into(dst:int, a:int, b:int) -> int =
  let la0 = cstr_len(a) in
  let la = trim_slash_len(a, la0) in
  let lb = cstr_len(b) in
  let need_sl = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + need_sl + lb + 1 > 511) ? (0 - 1) :
  let _0 = copy_bytes(dst, a, la) in
  let _1 = need_sl == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = copy_bytes(dst + la + need_sl, b, lb) in
  let _3 = buf_set_byte(dst + la + need_sl + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + need_sl + lb) : (0 - 1);

effect(openat, read, close, mmap)
fn path_exists(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let mt = (mode / 4096) % 16 in
  let _cl = sys_close(fd) in
  (fst == 0 && _cl == 0 && (mt == 8 || mt == 4)) ? 1 : 0;

effect(openat, read, close, mmap)
fn read_json_file(b:int, path:int, dst_off:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok_meta = (fst == 0 && (mode / 4096) % 16 == 8 && sz < 262144) ? 1 : 0 in
  ok_meta == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sz == 0 ? 0 : sys_read(fd, b + dst_off, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, dst_off + got, 0) in got + (_z & 0)) : (0 - 1);

// ---- Parameterized explicit-stack strict RFC 8259 JSON parser (uses jbase=8464, jlen=8472, jpos=8480) ----
effect(mmap)
fn j_ws_step(acc:int, i:int, b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || is_ws(buf_byte(b, jb + jp)) == 0) ? 1 :
  wr_u64_le(b, 8480, jp + 1);

effect(mmap)
fn j_ws(b:int) -> int =
  let rem = rd_u64_le(b, 8472) - rd_u64_le(b, 8480) in
  let _r = rem > 0 ? iterate(j_ws_step, rem, 0, b) : 0 in
  _r & 0;

effect(mmap)
fn j_str_step(acc:int, i:int, b:int) -> int =
  // acc: bit 0=done, bit 1=err
  acc != 0 ? acc :
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  jp >= jl ? 2 :
  let c = buf_byte(b, jb + jp) in
  let _p1 = wr_u64_le(b, 8480, jp + 1) in
  c == 34 ? (1 + (_p1 & 0)) :
  c < 32 ? (2 + (_p1 & 0)) :
  c == 92 ?
    (let p2 = jp + 1 in
     p2 >= jl ? 2 :
     let e = buf_byte(b, jb + p2) in
     (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
       (wr_u64_le(b, 8480, p2 + 1) & 0) :
     e == 117 ?
       ((p2 + 5 > jl) ? 2 :
        (is_hex(buf_byte(b, jb + p2 + 1)) == 1 && is_hex(buf_byte(b, jb + p2 + 2)) == 1 &&
         is_hex(buf_byte(b, jb + p2 + 3)) == 1 && is_hex(buf_byte(b, jb + p2 + 4)) == 1) ?
          (wr_u64_le(b, 8480, p2 + 5) & 0) : 2) :
     2) :
  (_p1 & 0);

effect(mmap)
fn j_str_skip(b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || buf_byte(b, jb + jp) != 34) ? 0 :
  let _p1 = wr_u64_le(b, 8480, jp + 1) in
  let r = iterate(j_str_step, jl - jp, 0, b + (_p1 & 0)) in
  r == 1 ? 1 : 0;

effect(mmap)
fn j_digits_step(acc:int, i:int, b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || is_digit(buf_byte(b, jb + jp)) == 0) ? 1 :
  wr_u64_le(b, 8480, jp + 1);

effect(mmap)
fn j_num_skip(b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let p0 = rd_u64_le(b, 8480) in
  let p1 = (p0 < jl && buf_byte(b, jb + p0) == 45) ? p0 + 1 : p0 in
  (p1 >= jl || is_digit(buf_byte(b, jb + p1)) == 0) ? 0 :
  let _w1 = wr_u64_le(b, 8480, p1) in
  let _d1 = iterate(j_digits_step, jl - p1, 0, b + (_w1 & 0)) in
  let p2 = rd_u64_le(b, 8480) + (_d1 & 0) in
  let okf = (p2 < jl && buf_byte(b, jb + p2) == 46) ?
    (let pf = p2 + 1 in
     (pf >= jl || is_digit(buf_byte(b, jb + pf)) == 0) ? 0 :
     (let _wf = wr_u64_le(b, 8480, pf) in
      let _df = iterate(j_digits_step, jl - pf, 0, b + (_wf & 0)) in 1 + (_df & 0))) : 1 in
  okf == 0 ? 0 :
  let p3 = rd_u64_le(b, 8480) in
  (p3 < jl && (buf_byte(b, jb + p3) == 101 || buf_byte(b, jb + p3) == 69)) ?
    (let pe0 = p3 + 1 in
     let pe = (pe0 < jl && (buf_byte(b, jb + pe0) == 43 || buf_byte(b, jb + pe0) == 45)) ? pe0 + 1 : pe0 in
     (pe >= jl || is_digit(buf_byte(b, jb + pe)) == 0) ? 0 :
     (let _we = wr_u64_le(b, 8480, pe) in
      let _de = iterate(j_digits_step, jl - pe, 0, b + (_we & 0)) in 1 + (_de & 0))) : 1;

effect(mmap)
fn j_lit_eq(b:int, pos:int, c0:int, c1:int, c2:int, c3:int, n:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  (pos + n > jl) ? 0 :
  (buf_byte(b, jb + pos) == c0 && buf_byte(b, jb + pos + 1) == c1 &&
   buf_byte(b, jb + pos + 2) == c2 && buf_byte(b, jb + pos + 3) == c3) ? 1 : 0;

effect(mmap)
fn j_val_after(b:int) -> int =
  let sp = rd_u64_le(b, 8528) in
  sp == 0 ? 1 :
  let _w = j_ws(b) in
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b + (_w & 0), 8480) in
  jp >= jl ? (wr_u64_le(b, 8536, 1) | 1) :
  let st = buf_byte(b, 12304 + sp - 1) in
  let c = buf_byte(b, jb + jp) in
  st == 1 ?
    (c == 44 ?
       (let _p = wr_u64_le(b, 8480, jp + 1) in
        let _w1 = j_ws(b + (_p & 0)) in
        let _sk = j_str_skip(b + (_w1 & 0)) in
        _sk == 0 ? (wr_u64_le(b, 8536, 1) | 1) :
        let _w2 = j_ws(b + (_sk & 0)) in
        let p2 = rd_u64_le(b + (_w2 & 0), 8480) in
        (p2 >= jl || buf_byte(b, jb + p2) != 58) ? (wr_u64_le(b, 8536, 1) | 1) :
        (wr_u64_le(b, 8480, p2 + 1) + ((_w + _w2) & 0))) :
     c == 125 ?
       (let _p = wr_u64_le(b, 8480, jp + 1) in let _sp = wr_u64_le(b, 8528, sp - 1) in 2 + ((_p + _sp) & 0)) :
     (wr_u64_le(b, 8536, 1) | 1)) :
  (c == 44 ? (wr_u64_le(b, 8480, jp + 1) + (_w & 0)) :
   c == 93 ? (let _p = wr_u64_le(b, 8480, jp + 1) in let _sp = wr_u64_le(b, 8528, sp - 1) in 2 + ((_p + _sp) & 0)) :
   (wr_u64_le(b, 8536, 1) | 1));

effect(mmap)
fn j_skip_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  rd_u64_le(b, 8536) != 0 ? 1 :
  acc == 2 ? j_val_after(b) :
  let _w = j_ws(b) in
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b + (_w & 0), 8480) in
  jp >= jl ? (wr_u64_le(b, 8536, 1) | 1) :
  let c = buf_byte(b, jb + jp) in
  c == 34 ? (j_str_skip(b) == 0 ? (wr_u64_le(b, 8536, 1) | 1) : j_val_after(b)) :
  c == 123 ?
    (let _p = wr_u64_le(b, 8480, jp + 1) in
     let _w2 = j_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b + ((_p + _w2) & 0), 8480) in
     (p2 < jl && buf_byte(b, jb + p2) == 125) ?
       (let _p3 = wr_u64_le(b, 8480, p2 + 1) in j_val_after(b + (_p3 & 0))) :
     let sp = rd_u64_le(b, 8528) in
     sp >= 64 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 1) in
     let _ws = wr_u64_le(b, 8528, sp + 1) in
     let _sk = j_str_skip(b + ((_st + _ws) & 0)) in
     _sk == 0 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _w3 = j_ws(b + (_sk & 0)) in
     let p3 = rd_u64_le(b + ((_sk + _w3) & 0), 8480) in
     (p3 >= jl || buf_byte(b, jb + p3) != 58) ? (wr_u64_le(b, 8536, 1) | 1) :
     (wr_u64_le(b, 8480, p3 + 1) + ((_w + _w3) & 0))) :
  c == 91 ?
    (let _p = wr_u64_le(b, 8480, jp + 1) in
     let _w2 = j_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b + ((_p + _w2) & 0), 8480) in
     (p2 < jl && buf_byte(b, jb + p2) == 93) ?
       (let _p3 = wr_u64_le(b, 8480, p2 + 1) in j_val_after(b + (_p3 & 0))) :
     let sp = rd_u64_le(b, 8528) in
     sp >= 64 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 2) in
     let _ws = wr_u64_le(b, 8528, sp + 1) in
     0 + ((_st + _ws) & 0)) :
  (c == 45 || is_digit(c) == 1) ?
    (j_num_skip(b) == 0 ? (wr_u64_le(b, 8536, 1) | 1) : j_val_after(b)) :
  (c == 116 && j_lit_eq(b, jp, 116, 114, 117, 101, 4) == 1) ?
    (let _p = wr_u64_le(b, 8480, jp + 4) in j_val_after(b + (_p & 0))) :
  (c == 110 && j_lit_eq(b, jp, 110, 117, 108, 108, 4) == 1) ?
    (let _p = wr_u64_le(b, 8480, jp + 4) in j_val_after(b + (_p & 0))) :
  (c == 102 && jp + 5 <= jl && j_lit_eq(b, jp, 102, 97, 108, 115, 5) == 1 && buf_byte(b, jb + jp + 4) == 101) ?
    (let _p = wr_u64_le(b, 8480, jp + 5) in j_val_after(b + (_p & 0))) :
  (wr_u64_le(b, 8536, 1) | 1);

effect(mmap)
fn j_skip_val(b:int) -> int =
  let _z0 = wr_u64_le(b, 8528, 0) in
  let _z1 = wr_u64_le(b, 8536, 0) in
  let r = iterate(j_skip_step, 65536, 0, b + ((_z0 + _z1) & 0)) in
  (r == 1 && rd_u64_le(b, 8536) == 0 && rd_u64_le(b, 8528) == 0) ? 1 : 0;

effect(mmap)
fn json_is_valid_object(b:int, buf_off:int, len:int) -> int =
  let _0 = wr_u64_le(b, 8464, buf_off) in
  let _1 = wr_u64_le(b, 8472, len) in
  let _2 = wr_u64_le(b, 8480, 0) in
  let b0 = b + ((_0+_1+_2) & 0) in
  let _w = j_ws(b0) in
  let b1 = b0 + (_w & 0) in
  let p = rd_u64_le(b1, 8480) in
  (p >= len || buf_byte(b1, buf_off + p) != 123) ? 0 :
  let _sv = j_skip_val(b1) in
  _sv == 0 ? 0 :
  let _w2 = j_ws(b1 + (_sv & 0)) in
  rd_u64_le(b1 + ((_sv + _w2) & 0), 8480) == (len + (_w2 & 0)) ? 1 : 0;

effect(mmap)
fn key_eq_cstr_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let ks = acc & 16777215 in
  let kp = (acc >> 24) & 16777215 in
  buf_byte(b, 262144 + ks + i) == buf_byte(b, 12048 + kp + i) ? acc : 0;

effect(mmap)
fn obj_find_step(acc:int, i:int, b:int) -> int =
  // acc: 0=continue, 1=found, 2=not_found
  acc != 0 ? acc :
  let _w = j_ws(b) in
  let oe = rd_u64_le(b, 8584) in
  let _jl = wr_u64_le(b, 8472, oe) in
  let ks0 = rd_u64_le(b + ((_w + _jl) & 0), 8480) in
  (ks0 >= oe || buf_byte(b, 262144 + ks0) != 34) ? 2 :
  let _ss = j_str_skip(b + ((_w + _jl) & 0)) in
  _ss == 0 ? 2 :
  let b1 = b + (_ss & 0) in
  let ke = rd_u64_le(b1, 8480) - 1 in
  let ks = ks0 + 1 in
  let b1k = b1 + ((ke + ks) & 0) in
  let _w1 = j_ws(b1k) in
  let pc = rd_u64_le(b1k + (_w1 & 0), 8480) in
  (pc >= oe || buf_byte(b1k, 262144 + pc) != 58) ? 2 :
  let _p1 = wr_u64_le(b1k, 8480, pc + 1) in
  let _w2 = j_ws(b1k + (_p1 & 0)) in
  let vs = rd_u64_le(b1k + ((_p1 + _w2) & 0), 8480) in
  let _sv = j_skip_val(b1k + ((_w1 + _w2 + vs) & 0)) in
  _sv == 0 ? 2 :
  let b2 = b1 + (_sv & 0) in
  let ve = rd_u64_le(b2, 8480) in
  let klen = cstr_len(b2 + 12048) in
  let matched = ((ke - ks) == klen && iterate(key_eq_cstr_step, klen, ks, b2) != 0) ? 1 : 0 in
  matched == 1 ?
    (let _ws = wr_u64_le(b2, 8592, vs) in let _we = wr_u64_le(b2, 8600, ve) in 1 + ((_ws + _we) & 0)) :
  let _w3 = j_ws(b2) in
  let pn = rd_u64_le(b2 + (_w3 & 0), 8480) in
  pn >= oe ? 2 :
  buf_byte(b2, 262144 + pn) == 44 ? (wr_u64_le(b2, 8480, pn + 1) + (_w3 & 0)) : 2;

effect(mmap)
fn obj_find_key_in_main(b:int, obj_s:int, obj_e:int) -> int =
  let _0 = wr_u64_le(b, 8464, 262144) in
  let _1 = wr_u64_le(b, 8472, obj_e) in
  let _2 = wr_u64_le(b, 8480, obj_s) in
  let _3 = wr_u64_le(b, 8584, obj_e) in
  let b0 = b + ((_0+_1+_2+_3) & 0) in
  let _w = j_ws(b0) in
  let b1 = b0 + (_w & 0) in
  let p = rd_u64_le(b1, 8480) in
  (p >= obj_e || buf_byte(b1, 262144 + p) != 123) ? 0 :
  let _p1 = wr_u64_le(b1, 8480, p + 1) in
  let _w2 = j_ws(b1 + (_p1 & 0)) in
  let b2 = b1 + ((_p1 + _w2) & 0) in
  let p2 = rd_u64_le(b2, 8480) in
  (p2 < obj_e && buf_byte(b2, 262144 + p2) == 125) ? 0 :
  (iterate(obj_find_step, 128, 0, b2) == 1 ? 1 : 0);

effect(mmap)
fn span_to_sbuf(b:int, vs:int, ve:int) -> int =
  (ve < vs + 2 || buf_byte(b, 262144 + vs) != 34 || buf_byte(b, 262144 + ve - 1) != 34) ? 0 :
  let slen = (ve - 1) - (vs + 1) in
  slen + 1 > 511 ? 0 :
  let _c = copy_bytes(b + 11280, b + 262144 + vs + 1, slen) in
  let _z = buf_set_byte(b + 11280, slen, 0) in
  1 + ((_c + _z) & 0);

effect(mmap)
fn set_key_schema(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 115) in let _1 = buf_set_byte(b, 12049, 99) in
  let _2 = buf_set_byte(b, 12050, 104) in let _3 = buf_set_byte(b, 12051, 101) in
  let _4 = buf_set_byte(b, 12052, 109) in let _5 = buf_set_byte(b, 12053, 97) in
  let _6 = buf_set_byte(b, 12054, 0) in (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(mmap)
fn set_key_documentation(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 100) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 99) in let _3 = buf_set_byte(b, 12051, 117) in
  let _4 = buf_set_byte(b, 12052, 109) in let _5 = buf_set_byte(b, 12053, 101) in
  let _6 = buf_set_byte(b, 12054, 110) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 97) in let _9 = buf_set_byte(b, 12057, 116) in
  let _a = buf_set_byte(b, 12058, 105) in let _b = buf_set_byte(b, 12059, 111) in
  let _c = buf_set_byte(b, 12060, 110) in let _d = buf_set_byte(b, 12061, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d) & 0;

effect(mmap)
fn set_key_target(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 116) in let _1 = buf_set_byte(b, 12049, 97) in
  let _2 = buf_set_byte(b, 12050, 114) in let _3 = buf_set_byte(b, 12051, 103) in
  let _4 = buf_set_byte(b, 12052, 101) in let _5 = buf_set_byte(b, 12053, 116) in
  let _6 = buf_set_byte(b, 12054, 0) in (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(mmap)
fn set_key_contracts(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 99) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 116) in
  let _4 = buf_set_byte(b, 12052, 114) in let _5 = buf_set_byte(b, 12053, 97) in
  let _6 = buf_set_byte(b, 12054, 99) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 115) in let _9 = buf_set_byte(b, 12057, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) & 0;

effect(mmap)
fn set_key_specification(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 115) in let _1 = buf_set_byte(b, 12049, 112) in
  let _2 = buf_set_byte(b, 12050, 101) in let _3 = buf_set_byte(b, 12051, 99) in
  let _4 = buf_set_byte(b, 12052, 105) in let _5 = buf_set_byte(b, 12053, 102) in
  let _6 = buf_set_byte(b, 12054, 105) in let _7 = buf_set_byte(b, 12055, 99) in
  let _8 = buf_set_byte(b, 12056, 97) in let _9 = buf_set_byte(b, 12057, 116) in
  let _a = buf_set_byte(b, 12058, 105) in let _b = buf_set_byte(b, 12059, 111) in
  let _c = buf_set_byte(b, 12060, 110) in let _d = buf_set_byte(b, 12061, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d) & 0;

effect(mmap)
fn set_key_bindings(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 98) in let _1 = buf_set_byte(b, 12049, 105) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 100) in
  let _4 = buf_set_byte(b, 12052, 105) in let _5 = buf_set_byte(b, 12053, 110) in
  let _6 = buf_set_byte(b, 12054, 103) in let _7 = buf_set_byte(b, 12055, 115) in
  let _8 = buf_set_byte(b, 12056, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0;

effect(mmap)
fn set_key_components(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 99) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 109) in let _3 = buf_set_byte(b, 12051, 112) in
  let _4 = buf_set_byte(b, 12052, 111) in let _5 = buf_set_byte(b, 12053, 110) in
  let _6 = buf_set_byte(b, 12054, 101) in let _7 = buf_set_byte(b, 12055, 110) in
  let _8 = buf_set_byte(b, 12056, 116) in let _9 = buf_set_byte(b, 12057, 115) in
  let _a = buf_set_byte(b, 12058, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a) & 0;

effect(mmap)
fn set_key_manifest(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 109) in let _1 = buf_set_byte(b, 12049, 97) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 105) in
  let _4 = buf_set_byte(b, 12052, 102) in let _5 = buf_set_byte(b, 12053, 101) in
  let _6 = buf_set_byte(b, 12054, 115) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0;

effect(mmap)
fn starts_gs_code_slash(b:int) -> int =
  (buf_byte(b, 11280) == 103 && buf_byte(b, 11281) == 115 && buf_byte(b, 11282) == 45 &&
   buf_byte(b, 11283) == 99 && buf_byte(b, 11284) == 111 && buf_byte(b, 11285) == 100 &&
   buf_byte(b, 11286) == 101 && buf_byte(b, 11287) == 47) ? 1 : 0;

effect(mmap)
fn doc_name_chars_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, 11792 + i) in
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? 1 : 0;

effect(mmap)
fn valid_doc_dir_name(b:int) -> int =
  let n = cstr_len(b + 11792) in
  n == 0 ? 0 :
  (n == 5 && buf_byte(b, 11792) == 105 && buf_byte(b, 11793) == 110 &&
   buf_byte(b, 11794) == 100 && buf_byte(b, 11795) == 101 && buf_byte(b, 11796) == 120) ? 0 :
  (n == 9 && buf_byte(b, 11792) == 112 && buf_byte(b, 11793) == 114 &&
   buf_byte(b, 11794) == 111 && buf_byte(b, 11795) == 118 && buf_byte(b, 11796) == 105 &&
   buf_byte(b, 11797) == 100 && buf_byte(b, 11798) == 101 && buf_byte(b, 11799) == 114 &&
   buf_byte(b, 11800) == 115) ? 0 :
  iterate(doc_name_chars_step, n, 1, b);

effect(write, mmap)
fn fail_pfx(b:int) -> int =
  let _f = wr_u64_le(b, 8520, rd_u64_le(b, 8520) + 1) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 11792, cstr_len(b + 11792)) in
  let _2 = sys_write(1, ": ", 2) in
  (_f+_0+_1+_2) & 0;

effect(openat, read, close, write, mmap)
fn check_sub_json_obj(b:int) -> int =
  join_into(b + 10768, b + 9232, b + 11280) < 0 ? 0 :
  let ssz = read_json_file(b, b + 10768, 524288) in
  (ssz < 0 || json_is_valid_object(b, 524288, ssz) == 0) ? 0 : 1;

effect(openat, read, close, write, mmap)
fn comp_item_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let ce = rd_u64_le(b, 8632) in
  let _b = wr_u64_le(b, 8464, 262144) in
  let _l = wr_u64_le(b, 8472, ce) in
  let _p = wr_u64_le(b, 8480, rd_u64_le(b, 8624)) in
  let b0 = b + ((_b+_l+_p) & 0) in
  let _w = j_ws(b0) in
  let b1 = b0 + (_w & 0) in
  let item_s = rd_u64_le(b1, 8480) in
  (item_s >= ce || buf_byte(b1, 262144 + item_s) == 93) ? 1 :
  let _sv = j_skip_val(b1 + (item_s & 0)) in
  _sv == 0 ? ((let _fp = fail_pfx(b1) in let _fm = sys_write(1, "invalid component entry", 23) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  let b2 = b1 + (_sv & 0) in
  let item_e = rd_u64_le(b2, 8480) in
  let _w1 = j_ws(b2 + (item_e & 0)) in
  let b3 = b2 + ((item_e + _w1) & 0) in
  let p_after = rd_u64_le(b3, 8480) in
  let b4 = b3 + (p_after & 0) in
  let _wc = wr_u64_le(b4, 8512, rd_u64_le(b4, 8512) + 1) in
  let _km = set_key_manifest(b4 + (_wc & 0)) in
  let b5 = b4 + ((_wc + _km) & 0) in
  let fm = obj_find_key_in_main(b5, item_s, item_e) in
  let b6 = b5 + (fm & 0) in
  (fm == 0 || span_to_sbuf(b6, rd_u64_le(b6, 8592), rd_u64_le(b6, 8600)) == 0) ?
    ((let _fp = fail_pfx(b6) in let _fm = sys_write(1, "component missing manifest", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  check_sub_json_obj(b6) == 0 ?
    ((let _fp = fail_pfx(b6) in let _fm = sys_write(1, "component manifest missing or invalid JSON", 42) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  (p_after < ce && buf_byte(b6, 262144 + p_after) == 44) ?
    wr_u64_le(b6, 8624, p_after + 1) : 1;

effect(openat, read, close, write, mmap)
fn validate_contracts(b:int, vs:int, ve:int) -> int =
  let _c = wr_u64_le(b, 8504, rd_u64_le(b, 8504) + 1) in
  let _ws = wr_u64_le(b, 8608, vs) in
  let _we = wr_u64_le(b, 8616, ve) in
  let _k1 = set_key_specification(b + ((_c+_ws+_we) & 0)) in
  (obj_find_key_in_main(b + (_k1 & 0), vs, ve) == 0 ||
   span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing contracts.specification", 31) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  check_sub_json_obj(b) == 0 ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "contracts.specification missing or invalid JSON", 47) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k2 = set_key_bindings(b) in
  (obj_find_key_in_main(b + (_k2 & 0), rd_u64_le(b, 8608), rd_u64_le(b, 8616)) == 0 ||
   span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing contracts.bindings", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  check_sub_json_obj(b) == 0 ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "contracts.bindings missing or invalid JSON", 42) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) : 0;

effect(openat, read, close, write, mmap)
fn validate_manifest(b:int) -> int =
  let _m = wr_u64_le(b, 8488, rd_u64_le(b, 8488) + 1) in
  let sz = read_json_file(b + (_m & 0), b + 10256, 262144) in
  sz < 0 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "unreadable manifest", 19) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  json_is_valid_object(b, 262144, sz) == 0 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid JSON object", 19) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k0 = set_key_schema(b) in
  let f0 = obj_find_key_in_main(b + (_k0 & 0), 0, sz) in
  let b_s = b + ((_k0 + f0) & 0) in
  (f0 == 0 ||
   span_to_sbuf(b_s, rd_u64_le(b_s, 8592), rd_u64_le(b_s, 8600)) == 0 ||
   starts_gs_code_slash(b_s) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing or invalid schema", 25) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k1 = set_key_documentation(b) in
  let bad_doc = obj_find_key_in_main(b + (_k1 & 0), 0, sz) == 1 ?
    (let _d = wr_u64_le(b, 8496, rd_u64_le(b, 8496) + 1) in
     valid_doc_dir_name(b + (_d & 0)) == 0 ? 1 : 0) : 0 in
  bad_doc == 1 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid documented example dir name", 35) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k2 = set_key_target(b) in
  let bad_tgt = obj_find_key_in_main(b + (_k2 & 0), 0, sz) == 1 ?
    (span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0 ? 1 :
     (join_into(b + 10768, b + 9232, b + 11280) < 0 || path_exists(b, b + 10768) == 0) ? 2 : 0) : 0 in
  bad_tgt == 1 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid target string", 21) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  bad_tgt == 2 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "target path does not exist", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k3 = set_key_contracts(b) in
  let _vc = obj_find_key_in_main(b + (_k3 & 0), 0, sz) == 1 ?
    validate_contracts(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) : 0 in
  let _k4 = set_key_components(b + (_vc & 0)) in
  obj_find_key_in_main(b + (_k4 & 0), 0, sz) == 0 ? 0 :
  let cvs = rd_u64_le(b, 8592) in
  let cve = rd_u64_le(b, 8600) in
  let _cb = wr_u64_le(b, 8464, 262144) in
  let _cl = wr_u64_le(b, 8472, cve) in
  let _cp = wr_u64_le(b, 8480, cvs) in
  let _cw = j_ws(b + ((_cb+_cl+_cp) & 0)) in
  let pa = rd_u64_le(b + ((_cb+_cl+_cp+_cw) & 0), 8480) in
  (pa >= cve || buf_byte(b, 262144 + pa) != 91) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "components is not an array", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _wp = wr_u64_le(b, 8624, pa + 1) in
  let _we = wr_u64_le(b, 8632, cve) in
  (iterate(comp_item_step, 128, 0, b + ((_wp + _we) & 0)) & 0);

effect(openat, read, close, write, mmap)
fn dent_walk_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8552) in
  let pos = rd_u64_le(b, 8560) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8560, nr) in acc + (_w & 0)) :
  let dtype = buf_byte(b, 16384 + pos + 18) in
  let np = b + 16384 + pos + 19 in
  let _wp = wr_u64_le(b, 8560, pos + reclen) in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  (is_dot == 1 || (dtype != 4 && dtype != 0)) ? (acc + (_wp & 0)) :
  let nlen = cstr_len(np) in
  let _cn = copy_bytes(b + 11792, np, nlen) in
  let _zn = buf_set_byte(b + 11792, nlen, 0) in
  let je = join_into(b + 9232, b + 8720, b + 11792 + ((_wp + _cn + _zn) & 0)) in
  je < 0 ? acc :
  let _g0 = buf_set_byte(b + 11280, 0, 103) in let _g1 = buf_set_byte(b + 11280, 1, 115) in
  let _g2 = buf_set_byte(b + 11280, 2, 45) in let _g3 = buf_set_byte(b + 11280, 3, 99) in
  let _g4 = buf_set_byte(b + 11280, 4, 111) in let _g5 = buf_set_byte(b + 11280, 5, 100) in
  let _g6 = buf_set_byte(b + 11280, 6, 101) in let _g7 = buf_set_byte(b + 11280, 7, 46) in
  let _g8 = buf_set_byte(b + 11280, 8, 106) in let _g9 = buf_set_byte(b + 11280, 9, 115) in
  let _ga = buf_set_byte(b + 11280, 10, 111) in let _gb = buf_set_byte(b + 11280, 11, 110) in
  let _gc = buf_set_byte(b + 11280, 12, 0) in
  let jm = join_into(b + 10256, b + 9232, b + 11280 + ((_g0+_g1+_g2+_g3+_g4+_g5+_g6+_g7+_g8+_g9+_ga+_gb+_gc) & 0)) in
  (jm < 0 || path_exists(b, b + 10256) == 0) ? acc :
  (validate_manifest(b) & 0) + acc;

effect(openat, getdents64, read, close, write, mmap)
fn scan_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8544) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr <= 0 ? 1 :
  let _w0 = wr_u64_le(b, 8552, nr) in
  let _w1 = wr_u64_le(b, 8560, 0) in
  let _wk = iterate(dent_walk_step, 1024, 0, b + ((_w0 + _w1) & 0)) in
  _wk & 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_root(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 9744, root, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _e0 = buf_set_byte(b + 11280, 0, 101) in let _e1 = buf_set_byte(b + 11280, 1, 120) in
  let _e2 = buf_set_byte(b + 11280, 2, 97) in let _e3 = buf_set_byte(b + 11280, 3, 109) in
  let _e4 = buf_set_byte(b + 11280, 4, 112) in let _e5 = buf_set_byte(b + 11280, 5, 108) in
  let _e6 = buf_set_byte(b + 11280, 6, 101) in let _e7 = buf_set_byte(b + 11280, 7, 115) in
  let _e8 = buf_set_byte(b + 11280, 8, 0) in
  let je = join_into(b + 8720, b + 9744 + ((_cp+_zr) & 0), b + 11280 + ((_e0+_e1+_e2+_e3+_e4+_e5+_e6+_e7+_e8) & 0)) in
  let _sc = je < 0 ? wr_u64_le(b, 8520, 1) :
    (let fd = sys_openat(0 - 100, b + 8720, 720896, 0) in
     fd < 0 ?
       (let _f = wr_u64_le(b, 8520, 1) in
        let _w = sys_write(1, "FAIL examples: missing directory\n", 33) in (_f + _w) & 0) :
     (let _wf = wr_u64_le(b, 8544, fd) in
      let _st = iterate(scan_chunk_step, 64, 0, b + (_wf & 0)) in
      let _cl = sys_close(fd + (_st & 0)) in (_cl & 0))) in
  let manifests = rd_u64_le(b, 8488) + (_sc & 0) in
  let documented = rd_u64_le(b, 8496) in
  let contracts = rd_u64_le(b, 8504) in
  let components = rd_u64_le(b, 8512) in
  let failed = rd_u64_le(b, 8520) in
  let ok = (manifests > 0 && failed == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"manifests\":", 13) in
  let _3 = sys_write_i64(1, manifests) in
  let _4 = sys_write(1, ",\"documented\":", 14) in
  let _5 = sys_write_i64(1, documented) in
  let _6 = sys_write(1, ",\"contracts\":", 13) in
  let _7 = sys_write_i64(1, contracts) in
  let _8 = sys_write(1, ",\"components\":", 14) in
  let _9 = sys_write_i64(1, components) in
  let _a = sys_write(1, ",\"failed\":", 10) in
  let _b = sys_write_i64(1, failed) in
  let _c = sys_write(1, "}\n", 2) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c in
  sys_exit((_all >= 0 && ok == 1) ? 0 : 1);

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
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8488, 0) in let _z1 = wr_u64_le(b, 8496, 0) in
  let _z2 = wr_u64_le(b, 8504, 0) in let _z3 = wr_u64_le(b, 8512, 0) in
  let _z4 = wr_u64_le(b, 8520, 0) in
  let _zz = (_z0+_z1+_z2+_z3+_z4) & 0 in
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
     (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2))) :
  (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2));
