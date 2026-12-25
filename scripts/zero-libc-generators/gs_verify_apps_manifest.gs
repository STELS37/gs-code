// Pure-GS ABI v2 zero-libc Pure-GS Apps Manifest Validator (replaces gs_verify_apps_manifest.c).
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   4352 ..    8447 : ELF header buf (4096 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem, 8464=jsz, 8472=jpos,
//                           8480=s1s5, 8488=launcher, 8496=apps, 8504=main_ok,
//                           8512=forbidden, 8520=total_main_bytes, 8528=failed,
//                           8536=schema_len, 8544=app_name_len, 8552=entry_fn_len,
//                           8560=sha_len, 8568=scalars, 8576=src_bytes, 8584=key_len,
//                           8592=num_out, 8600=str_out_len, 8608=sp_top, 8616=err_flag,
//                           8624=dir_fd, 8632=dent_nread, 8640=dent_off, 8648=forb_cnt
//   b +   8720 ..    9231 : apps_dir (512 B)
//   b +   9232 ..    9743 : path_tmp (512 B)
//   b +   9744 ..   10255 : root_path (512 B)
//   b +  10256 ..   10767 : app_dir (512 B)
//   b +  10768 ..   11023 : schema_buf (256 B)
//   b +  11024 ..   11279 : app_name_buf (256 B)
//   b +  11280 ..   11535 : key_buf (256 B)
//   b +  11536 ..   11791 : str_buf (256 B)
//   b +  11792 ..   12047 : sha_buf (256 B)
//   b +  12048 ..   12303 : entry_fn_buf (256 B)
//   b +  12304 ..   12559 : json_stack (256 B, explicit stack for strict RFC 8259)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b + 262144 ..  524287 : manifest JSON buf (262144 B)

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
  let fl = acc | (pt == 1 ? 1 : 0) | (pt == 3 ? 2 : 0) | (pt == 2 ? 4 : 0) in
  fl;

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
     let fl = iterate(ph_check_step, phnum, 0, b) in
     (fl == 1) ? 1 : 0) in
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
fn file_size_reg(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let _cl = sys_close(fd) in
  (fst == 0 && _cl == 0 && (mode / 4096) % 16 == 8) ? sz : (0 - 1);

effect(openat, read, close, mmap)
fn read_json_file(b:int, path:int, dst_off:int, max_sz:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok_meta = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && sz < max_sz) ? 1 : 0 in
  ok_meta == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sys_read(fd, b + dst_off, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, dst_off + got, 0) in got + (_z & 0)) : (0 - 1);

effect(mmap)
fn ends_with_3(p:int, n:int, c0:int, c1:int, c2:int) -> int =
  (n >= 3 && buf_byte(p, n - 3) == c0 && buf_byte(p, n - 2) == c1 && buf_byte(p, n - 1) == c2) ? 1 : 0;

effect(mmap)
fn ends_with_4(p:int, n:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (n >= 4 && buf_byte(p, n - 4) == c0 && buf_byte(p, n - 3) == c1 &&
   buf_byte(p, n - 2) == c2 && buf_byte(p, n - 1) == c3) ? 1 : 0;

effect(mmap)
fn has_mcpbackup_step(acc:int, i:int, p:int) -> int =
  acc > 0 ? acc :
  (buf_byte(p, i) == 46 && buf_byte(p, i + 1) == 109 && buf_byte(p, i + 2) == 99 &&
   buf_byte(p, i + 3) == 112 && buf_byte(p, i + 4) == 98 && buf_byte(p, i + 5) == 97 &&
   buf_byte(p, i + 6) == 99 && buf_byte(p, i + 7) == 107 && buf_byte(p, i + 8) == 117 &&
   buf_byte(p, i + 9) == 112 && buf_byte(p, i + 10) == 46) ? 1 : 0;

effect(mmap)
fn is_forbidden_name(p:int) -> int =
  let n = cstr_len(p) in
  (ends_with_3(p, n, 46, 106, 115) == 1 ||
   ends_with_4(p, n, 46, 109, 106, 115) == 1 ||
   ends_with_4(p, n, 46, 99, 106, 115) == 1 ||
   ends_with_3(p, n, 46, 116, 115) == 1 ||
   ends_with_3(p, n, 46, 112, 121) == 1 ||
   ends_with_4(p, n, 46, 112, 121, 99) == 1 ||
   (n >= 11 && iterate(has_mcpbackup_step, n - 10, 0, p) > 0)) ? 1 : 0;

effect(mmap)
fn dent_walk_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8632) in
  let pos = rd_u64_le(b, 8640) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8640, nr) in acc + (_w & 0)) :
  let np = b + 16384 + pos + 19 in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  let f = is_dot == 1 ? 0 : is_forbidden_name(np) in
  let _wf = f > 0 ? wr_u64_le(b, 8648, rd_u64_le(b, 8648) + f) : 0 in
  let _wp = wr_u64_le(b, 8640, pos + reclen + (_wf & 0)) in
  acc + (_wp & 0);

effect(openat, getdents64, close, mmap)
fn scan_dir_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8624) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr < 0 ? (0 - 1) :
  nr == 0 ? 1 :
  let _w0 = wr_u64_le(b, 8632, nr) in
  let _w1 = wr_u64_le(b, 8640, 0) in
  let _wk = iterate(dent_walk_step, 1024, 0, b + ((_w0 + _w1) & 0)) in
  _wk & 0;

effect(openat, getdents64, close, mmap)
fn scan_forbidden_dir(b:int, dir:int) -> int =
  let fd = sys_openat(0 - 100, dir, 720896, 0) in
  fd < 0 ? (0 - 1) :
  let _wf = wr_u64_le(b, 8624, fd) in
  let _wc = wr_u64_le(b, 8648, 0) in
  let st = iterate(scan_dir_chunk_step, 64, 0, b + ((_wf + _wc) & 0)) in
  let _cl = sys_close(fd + (st & 0)) in
  (st < 0 || _cl != 0) ? (0 - 1) : rd_u64_le(b, 8648);

// ---- Explicit-stack strict RFC 8259 JSON helpers over b + 262144 ----
effect(mmap)
fn jp_ws_step(acc:int, i:int, b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  (pos >= len || is_ws(buf_byte(b, 262144 + pos)) == 0) ? 1 :
  wr_u64_le(b, 8472, pos + 1);

effect(mmap)
fn jp_ws(b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  let rem = len - pos in
  let _r = rem > 0 ? iterate(jp_ws_step, rem, 0, b) : 0 in
  _r & 0;

effect(mmap)
fn jp_str_step(acc:int, i:int, b:int) -> int =
  // acc: bits 0..23=dst_off (0 if discard), bits 24..31=out_len, bits 32..39=cap, bit 48=done, bit 49=err
  ((acc >> 48) & 3) != 0 ? acc :
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  pos >= len ? (acc | (1 << 49)) :
  let c = buf_byte(b, 262144 + pos) in
  let _p1 = wr_u64_le(b, 8472, pos + 1) in
  c == 34 ? (acc | (1 << 48) | (_p1 & 0)) :
  c < 32 ? (acc | (1 << 49) | (_p1 & 0)) :
  let dst = acc & 16777215 in
  let op = (acc >> 24) & 255 in
  let cap = (acc >> 32) & 255 in
  c == 92 ?
    (let p2 = pos + 1 in
     p2 >= len ? (acc | (1 << 49)) :
     let e = buf_byte(b, 262144 + p2) in
     let _p2 = wr_u64_le(b, 8472, p2 + 1) in
     (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
       (let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, e) : 0 in
        let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
        (dst | (nop << 24) | (cap << 32)) + ((_p2 + _sw) & 0)) :
     e == 117 ?
       ((p2 + 5 > len) ? (acc | (1 << 49)) :
        (is_hex(buf_byte(b, 262144 + p2 + 1)) == 1 && is_hex(buf_byte(b, 262144 + p2 + 2)) == 1 &&
         is_hex(buf_byte(b, 262144 + p2 + 3)) == 1 && is_hex(buf_byte(b, 262144 + p2 + 4)) == 1) ?
          (let _p3 = wr_u64_le(b, 8472, p2 + 5) in
           let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, 63) : 0 in
           let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
           (dst | (nop << 24) | (cap << 32)) + ((_p3 + _sw) & 0)) :
          (acc | (1 << 49))) :
     (acc | (1 << 49))) :
  (let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, c) : 0 in
   let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
   (dst | (nop << 24) | (cap << 32)) + ((_p1 + _sw) & 0));

effect(mmap)
fn jp_str(b:int, dst_off:int, cap:int) -> int =
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  (pos >= len || buf_byte(b, 262144 + pos) != 34) ? 0 :
  let _p1 = wr_u64_le(b, 8472, pos + 1) in
  let init = (dst_off & 16777215) | ((cap & 255) << 32) in
  let rem = len - pos in
  let r = iterate(jp_str_step, rem, init, b + ((_w + _p1) & 0)) in
  let done = (r >> 48) & 1 in
  let err = (r >> 49) & 1 in
  (done == 1 && err == 0) ?
    (let op = (r >> 24) & 255 in
     let _z = dst_off > 0 ? buf_set_byte(b, dst_off + op, 0) : 0 in
     let _wl = wr_u64_le(b, 8600, op + (_z & 0)) in
     1 + (_wl & 0)) : 0;

effect(mmap)
fn jp_digits_step(acc:int, i:int, b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  (pos >= len || is_digit(buf_byte(b, 262144 + pos)) == 0) ? acc :
  let d = buf_byte(b, 262144 + pos) - 48 in
  let _p = wr_u64_le(b, 8472, pos + 1) in
  acc * 10 + d + (_p & 0);

effect(mmap)
fn jp_int(b:int) -> int =
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos0 = rd_u64_le(b + (_w & 0), 8472) in
  pos0 >= len ? 0 :
  let neg = buf_byte(b, 262144 + pos0) == 45 ? 1 : 0 in
  let pos = pos0 + neg in
  (pos >= len || is_digit(buf_byte(b, 262144 + pos)) == 0) ? 0 :
  let c0 = buf_byte(b, 262144 + pos) in
  let val = c0 == 48 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in 0 + (_p & 0)) :
    (let _p = wr_u64_le(b, 8472, pos) in
     iterate(jp_digits_step, 19, 0, b + (_p & 0))) in
  let p1 = rd_u64_le(b, 8472) in
  (p1 < len && (buf_byte(b, 262144 + p1) == 46 || buf_byte(b, 262144 + p1) == 101 || buf_byte(b, 262144 + p1) == 69)) ? 0 :
  let _wv = wr_u64_le(b, 8592, neg == 1 ? (0 - val) : val) in
  1 + ((_w + _wv) & 0);

effect(mmap)
fn jp_num_skip(b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let p0 = rd_u64_le(b, 8472) in
  let p1 = (p0 < len && buf_byte(b, 262144 + p0) == 45) ? p0 + 1 : p0 in
  (p1 >= len || is_digit(buf_byte(b, 262144 + p1)) == 0) ? 0 :
  let _w1 = wr_u64_le(b, 8472, p1) in
  let _d1 = iterate(jp_digits_step, len - p1, 0, b + (_w1 & 0)) in
  let p2 = rd_u64_le(b, 8472) + (_d1 & 0) in
  let okf = (p2 < len && buf_byte(b, 262144 + p2) == 46) ?
    (let pf = p2 + 1 in
     (pf >= len || is_digit(buf_byte(b, 262144 + pf)) == 0) ? 0 :
     (let _wf = wr_u64_le(b, 8472, pf) in
      let _df = iterate(jp_digits_step, len - pf, 0, b + (_wf & 0)) in
      1 + (_df & 0))) : 1 in
  okf == 0 ? 0 :
  let p3 = rd_u64_le(b, 8472) in
  let oke = (p3 < len && (buf_byte(b, 262144 + p3) == 101 || buf_byte(b, 262144 + p3) == 69)) ?
    (let pe0 = p3 + 1 in
     let pe = (pe0 < len && (buf_byte(b, 262144 + pe0) == 43 || buf_byte(b, 262144 + pe0) == 45)) ? pe0 + 1 : pe0 in
     (pe >= len || is_digit(buf_byte(b, 262144 + pe)) == 0) ? 0 :
     (let _we = wr_u64_le(b, 8472, pe) in
      let _de = iterate(jp_digits_step, len - pe, 0, b + (_we & 0)) in
      1 + (_de & 0))) : 1 in
  oke;

effect(mmap)
fn jp_lit_eq(b:int, pos:int, c0:int, c1:int, c2:int, c3:int, n:int) -> int =
  let len = rd_u64_le(b, 8464) in
  (pos + n > len) ? 0 :
  (buf_byte(b, 262144 + pos) == c0 && buf_byte(b, 262144 + pos + 1) == c1 &&
   buf_byte(b, 262144 + pos + 2) == c2 && buf_byte(b, 262144 + pos + 3) == c3) ? 1 : 0;

// Explicit-stack JSON value skipper (states: 1=obj_after_val, 2=arr_after_val)
effect(mmap)
fn jp_val_after(b:int) -> int =
  let sp = rd_u64_le(b, 8608) in
  sp == 0 ? 1 :
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  pos >= len ? (wr_u64_le(b, 8616, 1) | 1) :
  let st = buf_byte(b, 12304 + sp - 1) in
  let c = buf_byte(b, 262144 + pos) in
  st == 1 ?
    (c == 44 ? (let _p = wr_u64_le(b, 8472, pos + 1) in
                let _sk = jp_str(b + (_p & 0), 0, 0) in
                _sk == 0 ? (wr_u64_le(b, 8616, 1) | 1) :
                (let _w2 = jp_ws(b + (_sk & 0)) in
                 let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
                 (p2 >= len || buf_byte(b, 262144 + p2) != 58) ? (wr_u64_le(b, 8616, 1) | 1) :
                 (wr_u64_le(b, 8472, p2 + 1) + ((_p + _w2) & 0)))) :
     c == 125 ? (let _p = wr_u64_le(b, 8472, pos + 1) in let _sp = wr_u64_le(b, 8608, sp - 1) in 2 + ((_p + _sp) & 0)) :
     (wr_u64_le(b, 8616, 1) | 1)) :
  (c == 44 ? (wr_u64_le(b, 8472, pos + 1) + (_w & 0)) :
   c == 93 ? (let _p = wr_u64_le(b, 8472, pos + 1) in let _sp = wr_u64_le(b, 8608, sp - 1) in 2 + ((_p + _sp) & 0)) :
   (wr_u64_le(b, 8616, 1) | 1));

effect(mmap)
fn jp_skip_step(acc:int, i:int, b:int) -> int =
  // acc: 0=expect_val, 2=popped_continue, 1=done_or_err
  acc == 1 ? 1 :
  rd_u64_le(b, 8616) != 0 ? 1 :
  acc == 2 ? jp_val_after(b) :
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  pos >= len ? (wr_u64_le(b, 8616, 1) | 1) :
  let c = buf_byte(b, 262144 + pos) in
  c == 34 ? (jp_str(b, 0, 0) == 0 ? (wr_u64_le(b, 8616, 1) | 1) : jp_val_after(b)) :
  c == 123 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in
     let _w2 = jp_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
     (p2 < len && buf_byte(b, 262144 + p2) == 125) ?
       (let _p3 = wr_u64_le(b, 8472, p2 + 1) in jp_val_after(b + _p3)) :
     let sp = rd_u64_le(b, 8608) in
     sp >= 32 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 1) in
     let _ws = wr_u64_le(b, 8608, sp + 1) in
     let _sk = jp_str(b + ((_st+_ws) & 0), 0, 0) in
     _sk == 0 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _w3 = jp_ws(b + (_sk & 0)) in
     let p3 = rd_u64_le(b, 8472) + (_w3 & 0) in
     (p3 >= len || buf_byte(b, 262144 + p3) != 58) ? (wr_u64_le(b, 8616, 1) | 1) :
     (wr_u64_le(b, 8472, p3 + 1) + ((_w+_w3) & 0))) :
  c == 91 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in
     let _w2 = jp_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
     (p2 < len && buf_byte(b, 262144 + p2) == 93) ?
       (let _p3 = wr_u64_le(b, 8472, p2 + 1) in jp_val_after(b + _p3)) :
     let sp = rd_u64_le(b, 8608) in
     sp >= 32 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 2) in
     let _ws = wr_u64_le(b, 8608, sp + 1) in
     0 + ((_st + _ws) & 0)) :
  (c == 45 || is_digit(c) == 1) ?
    (jp_num_skip(b) == 0 ? (wr_u64_le(b, 8616, 1) | 1) : jp_val_after(b)) :
  (c == 116 && jp_lit_eq(b, pos, 116, 114, 117, 101, 4) == 1) ?
    (let _p = wr_u64_le(b, 8472, pos + 4) in jp_val_after(b + (_p & 0))) :
  (c == 110 && jp_lit_eq(b, pos, 110, 117, 108, 108, 4) == 1) ?
    (let _p = wr_u64_le(b, 8472, pos + 4) in jp_val_after(b + (_p & 0))) :
  (c == 102 && pos + 5 <= len && jp_lit_eq(b, pos, 102, 97, 108, 115, 5) == 1 && buf_byte(b, 262144 + pos + 4) == 101) ?
    (let _p = wr_u64_le(b, 8472, pos + 5) in jp_val_after(b + (_p & 0))) :
  (wr_u64_le(b, 8616, 1) | 1);

effect(mmap)
fn jp_skip(b:int) -> int =
  let _z0 = wr_u64_le(b, 8608, 0) in
  let _z1 = wr_u64_le(b, 8616, 0) in
  let r = iterate(jp_skip_step, 65536, 0, b + ((_z0 + _z1) & 0)) in
  (r == 1 && rd_u64_le(b, 8616) == 0 && rd_u64_le(b, 8608) == 0) ? 1 : 0;

// ---- Key comparisons over key_buf (b + 11280) ----
effect(mmap)
fn key_is_4(b:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (rd_u64_le(b, 8584) == 4 && buf_byte(b, 11280) == c0 && buf_byte(b, 11281) == c1 &&
   buf_byte(b, 11282) == c2 && buf_byte(b, 11283) == c3) ? 1 : 0;

effect(mmap)
fn key_is_schemaVersion(b:int) -> int =
  (rd_u64_le(b, 8584) == 13 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 99 && buf_byte(b, 11282) == 104 &&
   buf_byte(b, 11283) == 101 && buf_byte(b, 11284) == 109 && buf_byte(b, 11285) == 97 &&
   buf_byte(b, 11286) == 86 && buf_byte(b, 11287) == 101 && buf_byte(b, 11288) == 114 &&
   buf_byte(b, 11289) == 115 && buf_byte(b, 11290) == 105 && buf_byte(b, 11291) == 111 &&
   buf_byte(b, 11292) == 110) ? 1 : 0;

effect(mmap)
fn key_is_s1_s5_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 11 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 49 && buf_byte(b, 11282) == 95 &&
   buf_byte(b, 11283) == 115 && buf_byte(b, 11284) == 53 && buf_byte(b, 11285) == 95 &&
   buf_byte(b, 11286) == 98 && buf_byte(b, 11287) == 121 && buf_byte(b, 11288) == 116 &&
   buf_byte(b, 11289) == 101 && buf_byte(b, 11290) == 115) ? 1 : 0;

effect(mmap)
fn key_is_launcher_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 14 &&
   buf_byte(b, 11280) == 108 && buf_byte(b, 11281) == 97 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 110 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 104 &&
   buf_byte(b, 11286) == 101 && buf_byte(b, 11287) == 114 && buf_byte(b, 11288) == 95 &&
   buf_byte(b, 11289) == 98 && buf_byte(b, 11290) == 121 && buf_byte(b, 11291) == 116 &&
   buf_byte(b, 11292) == 101 && buf_byte(b, 11293) == 115) ? 1 : 0;

effect(mmap)
fn key_is_entry_fn(b:int) -> int =
  (rd_u64_le(b, 8584) == 8 &&
   buf_byte(b, 11280) == 101 && buf_byte(b, 11281) == 110 && buf_byte(b, 11282) == 116 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 121 && buf_byte(b, 11285) == 95 &&
   buf_byte(b, 11286) == 102 && buf_byte(b, 11287) == 110) ? 1 : 0;

effect(mmap)
fn key_is_source_sha256(b:int) -> int =
  (rd_u64_le(b, 8584) == 13 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 111 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 101 &&
   buf_byte(b, 11286) == 95 && buf_byte(b, 11287) == 115 && buf_byte(b, 11288) == 104 &&
   buf_byte(b, 11289) == 97 && buf_byte(b, 11290) == 50 && buf_byte(b, 11291) == 53 &&
   buf_byte(b, 11292) == 54) ? 1 : 0;

effect(mmap)
fn key_is_scalars(b:int) -> int =
  (rd_u64_le(b, 8584) == 7 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 99 && buf_byte(b, 11282) == 97 &&
   buf_byte(b, 11283) == 108 && buf_byte(b, 11284) == 97 && buf_byte(b, 11285) == 114 &&
   buf_byte(b, 11286) == 115) ? 1 : 0;

effect(mmap)
fn key_is_source_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 12 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 111 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 101 &&
   buf_byte(b, 11286) == 95 && buf_byte(b, 11287) == 98 && buf_byte(b, 11288) == 121 &&
   buf_byte(b, 11289) == 116 && buf_byte(b, 11290) == 101 && buf_byte(b, 11291) == 115) ? 1 : 0;

effect(mmap)
fn is_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 : is_hex(buf_byte(b, 11792 + i));

effect(mmap)
fn bad_app_name_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 11024 + i) in
  (c == 47 || (c == 46 && buf_byte(b, 11024 + i + 1) == 46)) ? 1 : acc;

effect(mmap)
fn app_field_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let _ks = jp_str(b, 11280, 64) in
  _ks == 0 ? 2 :
  let _kl = wr_u64_le(b + (_ks & 0), 8584, rd_u64_le(b + (_ks & 0), 8600)) in
  let _w1 = jp_ws(b + (_kl & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w1 & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 58) ? 2 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let b1 = b + (_p1 & 0) in
  let okv =
    key_is_4(b1, 110, 97, 109, 101) == 1 ?
      (let _nv = jp_str(b1, 11024, 128) in _nv == 0 ? 0 : (let _wn = wr_u64_le(b1 + (_nv & 0), 8544, rd_u64_le(b1 + (_nv & 0), 8600)) in 1 + (_wn & 0))) :
    key_is_entry_fn(b1) == 1 ?
      (let _ev = jp_str(b1, 12048, 128) in _ev == 0 ? 0 : (let _we = wr_u64_le(b1 + (_ev & 0), 8552, rd_u64_le(b1 + (_ev & 0), 8600)) in 1 + (_we & 0))) :
    key_is_source_sha256(b1) == 1 ?
      (let _hv = jp_str(b1, 11792, 128) in _hv == 0 ? 0 : (let _wh = wr_u64_le(b1 + (_hv & 0), 8560, rd_u64_le(b1 + (_hv & 0), 8600)) in 1 + (_wh & 0))) :
    key_is_scalars(b1) == 1 ?
      (let _sv = jp_int(b1) in _sv == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_sv & 0), 8568, rd_u64_le(b1 + (_sv & 0), 8592)) in 1 + (_ws & 0))) :
    key_is_source_bytes(b1) == 1 ?
      (let _bv = jp_int(b1) in _bv == 0 ? 0 : (let _wb = wr_u64_le(b1 + (_bv & 0), 8576, rd_u64_le(b1 + (_bv & 0), 8592)) in 1 + (_wb & 0))) :
    jp_skip(b1) in
  okv == 0 ? 2 :
  let _w2 = jp_ws(b1 + (okv & 0)) in
  let p2 = rd_u64_le(b1 + (_w2 & 0), 8472) in
  p2 >= len ? 2 :
  let c2 = buf_byte(b1, 262144 + p2) in
  c2 == 44 ? (wr_u64_le(b1, 8472, p2 + 1) + ((_kl+_w1+_p1+_w2) & 0)) :
  c2 == 125 ? (let _p3 = wr_u64_le(b1, 8472, p2 + 1) in 1 + ((_kl+_w1+_p1+_w2+_p3) & 0)) :
  2;

effect(openat, getdents64, read, close, mmap)
fn validate_app_entry(b:int) -> int =
  let _z0 = wr_u64_le(b, 8544, 0) in let _z1 = wr_u64_le(b, 8552, 0) in
  let _z2 = wr_u64_le(b, 8560, 0) in let _z3 = wr_u64_le(b, 8568, 0) in
  let _z4 = wr_u64_le(b, 8576, 0) in
  let _w = jp_ws(b + ((_z0+_z1+_z2+_z3+_z4) & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 123) ? 0 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let _w2 = jp_ws(b) in
  let p2 = rd_u64_le(b + (_w2 & 0), 8472) in
  (p2 < len && buf_byte(b, 262144 + p2) == 125) ? 0 :
  let st = iterate(app_field_step, 128, 0, b + ((_w+_p1+_w2) & 0)) in
  st != 1 ? 0 :
  let nlen = rd_u64_le(b, 8544) in
  let elen = rd_u64_le(b, 8552) in
  let slen = rd_u64_le(b, 8560) in
  let sc = rd_u64_le(b, 8568) in
  let sb = rd_u64_le(b, 8576) in
  (nlen == 0 || elen == 0 || slen != 64 || sc <= 0 || sb <= 0) ? 0 :
  let badn = iterate(bad_app_name_step, nlen, 0, b) in
  let okh = iterate(is_hex64_step, 64, 1, b) in
  (badn != 0 || okh != 1) ? 0 :
  let _ja = join_into(b + 10256, b + 8720, b + 11024) in
  let _m0 = buf_set_byte(b + 11536, 0, 109) in let _m1 = buf_set_byte(b + 11536, 1, 97) in
  let _m2 = buf_set_byte(b + 11536, 2, 105) in let _m3 = buf_set_byte(b + 11536, 3, 110) in
  let _m4 = buf_set_byte(b + 11536, 4, 46) in let _m5 = buf_set_byte(b + 11536, 5, 103) in
  let _m6 = buf_set_byte(b + 11536, 6, 115) in let _m7 = buf_set_byte(b + 11536, 7, 0) in
  let _jm = (_ja >= 0) ? join_into(b + 9232, b + 10256, b + 11536 + ((_m0+_m1+_m2+_m3+_m4+_m5+_m6+_m7) & 0)) : (0 - 1) in
  _jm < 0 ? 0 :
  let msz = file_size_reg(b, b + 9232) in
  msz <= 0 ? 0 :
  let _mo = wr_u64_le(b, 8504, rd_u64_le(b, 8504) + 1) in
  let _tb = wr_u64_le(b, 8520, rd_u64_le(b, 8520) + msz) in
  let forb = scan_forbidden_dir(b + ((_mo + _tb) & 0), b + 10256) in
  forb < 0 ? 0 :
  let _tf = wr_u64_le(b, 8512, rd_u64_le(b, 8512) + forb) in
  forb == 0 ? (1 + (_tf & 0)) : (0 + (_tf & 0));

effect(openat, getdents64, read, close, mmap)
fn apps_arr_step(acc:int, i:int, b:int) -> int =
  // acc: 0=continue, 1=done_ok, 2=err
  acc != 0 ? acc :
  let _wa = wr_u64_le(b, 8496, rd_u64_le(b, 8496) + 1) in
  let ok = validate_app_entry(b + (_wa & 0)) in
  let _wf = ok == 0 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  let _w = jp_ws(b + (_wf & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w & 0), 8472) in
  p >= len ? 2 :
  let c = buf_byte(b, 262144 + p) in
  c == 44 ? (wr_u64_le(b, 8472, p + 1) + (_w & 0)) :
  c == 93 ? (let _p = wr_u64_le(b, 8472, p + 1) in 1 + ((_w + _p) & 0)) :
  2;

effect(openat, getdents64, read, close, mmap)
fn top_field_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let _ks = jp_str(b, 11280, 64) in
  _ks == 0 ? 2 :
  let _kl = wr_u64_le(b + (_ks & 0), 8584, rd_u64_le(b + (_ks & 0), 8600)) in
  let _w1 = jp_ws(b + (_kl & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w1 & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 58) ? 2 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let b1 = b + (_p1 & 0) in
  let okv =
    key_is_schemaVersion(b1) == 1 ?
      (let _sv = jp_str(b1, 10768, 128) in _sv == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_sv & 0), 8536, rd_u64_le(b1 + (_sv & 0), 8600)) in 1 + (_ws & 0))) :
    key_is_s1_s5_bytes(b1) == 1 ?
      (let _si = jp_int(b1) in _si == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_si & 0), 8480, rd_u64_le(b1 + (_si & 0), 8592)) in 1 + (_ws & 0))) :
    key_is_launcher_bytes(b1) == 1 ?
      (let _li = jp_int(b1) in _li == 0 ? 0 : (let _wl = wr_u64_le(b1 + (_li & 0), 8488, rd_u64_le(b1 + (_li & 0), 8592)) in 1 + (_wl & 0))) :
    key_is_4(b1, 97, 112, 112, 115) == 1 ?
      (let _wa = jp_ws(b1) in
       let pa = rd_u64_le(b1 + (_wa & 0), 8472) in
       (pa >= len || buf_byte(b1, 262144 + pa) != 91) ? 0 :
       let _pa1 = wr_u64_le(b1, 8472, pa + 1) in
       let _wa2 = jp_ws(b1 + (_pa1 & 0)) in
       let pa2 = rd_u64_le(b1 + (_wa2 & 0), 8472) in
       (pa2 < len && buf_byte(b1, 262144 + pa2) == 93) ? 0 :
       let ra = iterate(apps_arr_step, 256, 0, b1 + (_wa2 & 0)) in
       ra == 1 ? 1 : 0) :
    jp_skip(b1) in
  okv == 0 ? 2 :
  let _w2 = jp_ws(b1 + (okv & 0)) in
  let p2 = rd_u64_le(b1 + (_w2 & 0), 8472) in
  p2 >= len ? 2 :
  let c2 = buf_byte(b1, 262144 + p2) in
  c2 == 44 ? (wr_u64_le(b1, 8472, p2 + 1) + ((_kl+_w1+_p1+_w2) & 0)) :
  c2 == 125 ? (let _p3 = wr_u64_le(b1, 8472, p2 + 1) in 1 + ((_kl+_w1+_p1+_w2+_p3) & 0)) :
  2;

effect(write, exit_group, mmap)
fn emit_summary(b:int) -> int =
  let schema_len = rd_u64_le(b, 8536) in
  let s1s5 = rd_u64_le(b, 8480) in
  let launcher = rd_u64_le(b, 8488) in
  let apps = rd_u64_le(b, 8496) in
  let main_ok = rd_u64_le(b, 8504) in
  let forb = rd_u64_le(b, 8512) in
  let tmb = rd_u64_le(b, 8520) in
  let f0 = rd_u64_le(b, 8528) in
  let failed = f0 + ((schema_len == 0 || s1s5 <= 0 || launcher <= 0 || apps == 0) ? 1 : 0) in
  let ok = (failed == 0 && apps > 0 && main_ok == apps && forb == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"schema\":\"", 11) in
  let _3 = schema_len > 0 ? sys_write(1, b + 10768, schema_len) : 0 in
  let _4 = sys_write(1, "\",\"apps\":", 9) in
  let _5 = sys_write_i64(1, apps) in
  let _6 = sys_write(1, ",\"mainGsOk\":", 12) in
  let _7 = sys_write_i64(1, main_ok) in
  let _8 = sys_write(1, ",\"forbidden\":", 13) in
  let _9 = sys_write_i64(1, forb) in
  let _a = sys_write(1, ",\"totalMainBytes\":", 18) in
  let _b = sys_write_i64(1, tmb) in
  let _c = sys_write(1, ",\"failed\":", 10) in
  let _d = sys_write_i64(1, failed) in
  let _e = sys_write(1, "}\n", 2) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e in
  sys_exit((_all >= 0 && ok == 1) ? 0 : 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_root(b:int, root:int) -> int =
  let lr = cstr_len(root) in
  let _cp = copy_bytes(b + 9744, root, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  // Build "apps/pure-gs"
  let _a0 = buf_set_byte(b + 11536, 0, 97) in let _a1 = buf_set_byte(b + 11536, 1, 112) in
  let _a2 = buf_set_byte(b + 11536, 2, 112) in let _a3 = buf_set_byte(b + 11536, 3, 115) in
  let _a4 = buf_set_byte(b + 11536, 4, 47) in let _a5 = buf_set_byte(b + 11536, 5, 112) in
  let _a6 = buf_set_byte(b + 11536, 6, 117) in let _a7 = buf_set_byte(b + 11536, 7, 114) in
  let _a8 = buf_set_byte(b + 11536, 8, 101) in let _a9 = buf_set_byte(b + 11536, 9, 45) in
  let _aa = buf_set_byte(b + 11536, 10, 103) in let _ab = buf_set_byte(b + 11536, 11, 115) in
  let _ac = buf_set_byte(b + 11536, 12, 0) in
  let ja = join_into(b + 8720, b + 9744 + ((_cp+_zr) & 0), b + 11536 + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_aa+_ab+_ac) & 0)) in
  ja < 0 ? sys_exit(1) :
  // Build "manifest.json"
  let _m0 = buf_set_byte(b + 11536, 0, 109) in let _m1 = buf_set_byte(b + 11536, 1, 97) in
  let _m2 = buf_set_byte(b + 11536, 2, 110) in let _m3 = buf_set_byte(b + 11536, 3, 105) in
  let _m4 = buf_set_byte(b + 11536, 4, 102) in let _m5 = buf_set_byte(b + 11536, 5, 101) in
  let _m6 = buf_set_byte(b + 11536, 6, 115) in let _m7 = buf_set_byte(b + 11536, 7, 116) in
  let _m8 = buf_set_byte(b + 11536, 8, 46) in let _m9 = buf_set_byte(b + 11536, 9, 106) in
  let _ma = buf_set_byte(b + 11536, 10, 115) in let _mb = buf_set_byte(b + 11536, 11, 111) in
  let _mc = buf_set_byte(b + 11536, 12, 110) in let _md = buf_set_byte(b + 11536, 13, 0) in
  let jm = join_into(b + 9232, b + 8720, b + 11536 + ((_m0+_m1+_m2+_m3+_m4+_m5+_m6+_m7+_m8+_m9+_ma+_mb+_mc+_md) & 0)) in
  jm < 0 ? sys_exit(1) :
  let jsz = read_json_file(b, b + 9232, 262144, 262144) in
  jsz <= 0 ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"missing manifest.json\",\"failed\":1}\n", 56) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _wl = wr_u64_le(b, 8464, jsz) in
  let _wp = wr_u64_le(b, 8472, 0) in
  let ok_syn = jp_skip(b + ((_wl + _wp) & 0)) in
  ok_syn == 0 ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"invalid json\",\"failed\":1}\n", 47) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _wt = jp_ws(b) in
  rd_u64_le(b + (_wt & 0), 8472) != jsz ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"trailing json\",\"failed\":1}\n", 48) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _rp = wr_u64_le(b, 8472, 0 + (_wt & 0)) in
  let _wr = jp_ws(b + (_rp & 0)) in
  let p0 = rd_u64_le(b + ((_rp + _wr) & 0), 8472) in
  (p0 >= jsz || buf_byte(b, 262144 + p0) != 123) ?
    (let _w = wr_u64_le(b, 8528, 1) in emit_summary(b + (_w & 0))) :
  let _p1 = wr_u64_le(b, 8472, p0 + 1 + (_wr & 0)) in
  let _w2 = jp_ws(b + (_p1 & 0)) in
  let p2 = rd_u64_le(b + ((_p1 + _w2) & 0), 8472) in
  (p2 < jsz && buf_byte(b, 262144 + p2) == 125) ?
    (let _w = wr_u64_le(b, 8528, 1) in emit_summary(b + (_w & 0))) :
  let st = iterate(top_field_step, 128, 0, b + ((_p1 + _w2) & 0)) in
  let _wf = st != 1 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  emit_summary(b + (_wf & 0));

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
  let _z0 = wr_u64_le(b, 8480, 0) in let _z1 = wr_u64_le(b, 8488, 0) in
  let _z2 = wr_u64_le(b, 8496, 0) in let _z3 = wr_u64_le(b, 8504, 0) in
  let _z4 = wr_u64_le(b, 8512, 0) in let _z5 = wr_u64_le(b, 8520, 0) in
  let _z6 = wr_u64_le(b, 8528, 0) in let _z7 = wr_u64_le(b, 8536, 0) in
  let _zz = (_z0+_z1+_z2+_z3+_z4+_z5+_z6+_z7) & 0 in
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
