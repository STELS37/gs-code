// Pure-GS zero-libc replacement for integration/gate/integration_master_gate.c
// Zero recursion: uses iterate(step, N, b) everywhere; replaces lstat with openat(O_NOFOLLOW)+fstat+DT_LNK.

effect(mmap)
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

effect(mmap)
fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  buf_set_byte(b, off + i, (v >> (i << 3)) & 255) + (acc & 0);

fn wr64(b:int, off:int, v:int) -> int =
  b + (iterate(wr64_step, 8, 0, b, off, v) & 0);

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) + (_0 & 0) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) + (_1 & 0) in
  let _3 = buf_set_byte(b, off + 3, (v >> 24) & 255) + (_2 & 0) in
  let _4 = buf_set_byte(b, off + 4, (v >> 32) & 255) + (_3 & 0) in
  let _5 = buf_set_byte(b, off + 5, (v >> 40) & 255) + (_4 & 0) in
  let _6 = buf_set_byte(b, off + 6, (v >> 48) & 255) + (_5 & 0) in
  b + (_6 & 0);

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  wr64(b, 512 + i * 8, w & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  wr64(b, 512 + i * 8, w) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 320) in let bb = rd64(b, 328) in let c = rd64(b, 336) in let d = rd64(b, 344) in
  let e = rd64(b, 352) in let f = rd64(b, 360) in let g = rd64(b, 368) in let h = rd64(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + rd64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr64(b, 376, g) + wr64(b, 368, f) + wr64(b, 360, e) + wr64(b, 352, (d + t1) & 4294967295) +
          wr64(b, 344, c) + wr64(b, 336, bb) + wr64(b, 328, a) + wr64(b, 320, (t1 + t2) & 4294967295) in
  b + (z & 0);

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = z0 != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let nblk = rd64(b, 184) / 64 in
  i < nblk ? sha_compress(b, src + i * 64) : b;

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let slen = rd64(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  b + (z & 0);

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  b + (z & 0);

effect(mmap)
fn sha256_buf_hex(b:int, src:int, slen:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = z0 != 999999999 ? iterate(sha_full_blk_step, nblk, b) : b in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + wr64(b2, 168, rem + 1) in
  let b3 = z1 != 999999999 ? iterate(sha_zero_tail, 64, b2) : b2 in
  let b4 = (rem + 1) > 56 ?
    (let bc = sha_compress(b3, 1024) in
     wr64(bc, 168, 0) != 999999999 ? iterate(sha_zero_tail, 64, bc) : bc) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  let b5 = z2 != 999999999 ? sha_compress(b4, 1024) : b4 in
  iterate(sha_emit_hex, 8, b5);


effect(mmap)
fn init_s_0(b:int) -> int =
  let _i0 = buf_set_byte(b, 4096, 70) in
  let _i1 = buf_set_byte(b, 4097, 65) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4098, 73) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4099, 76) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4100, 32) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4101, 0) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4102, 58) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4103, 32) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4104, 0) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4105, 10) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4106, 0) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4107, 69) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4108, 82) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4109, 82) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4110, 95) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4111, 65) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4112, 82) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4113, 71) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4114, 67) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4115, 0) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4116, 117) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4117, 115) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4118, 97) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4119, 103) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4120, 101) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4121, 58) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4122, 32) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4123, 105) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4124, 110) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4125, 116) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4126, 101) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4127, 103) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4128, 114) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4129, 97) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4130, 116) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4131, 105) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4132, 111) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4133, 110) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4134, 95) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4135, 109) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_1(b:int) -> int =
  let _i0 = buf_set_byte(b, 4136, 97) in
  let _i1 = buf_set_byte(b, 4137, 115) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4138, 116) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4139, 101) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4140, 114) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4141, 95) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4142, 103) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4143, 97) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4144, 116) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4145, 101) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4146, 46) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4147, 101) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4148, 108) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4149, 102) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4150, 32) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4151, 60) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4152, 105) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4153, 110) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4154, 116) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4155, 101) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4156, 103) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4157, 114) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4158, 97) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4159, 116) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4160, 105) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4161, 111) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4162, 110) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4163, 95) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4164, 100) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4165, 105) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4166, 114) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4167, 62) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4168, 0) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4169, 69) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4170, 82) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4171, 82) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4172, 95) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4173, 69) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4174, 77) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4175, 80) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_2(b:int) -> int =
  let _i0 = buf_set_byte(b, 4176, 84) in
  let _i1 = buf_set_byte(b, 4177, 89) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4178, 95) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4179, 65) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4180, 82) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4181, 71) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4182, 0) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4183, 101) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4184, 109) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4185, 112) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4186, 116) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4187, 121) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4188, 32) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4189, 112) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4190, 97) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4191, 116) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4192, 104) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4193, 0) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4194, 69) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4195, 82) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4196, 82) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4197, 95) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4198, 82) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4199, 79) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4200, 79) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4201, 84) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4202, 95) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4203, 77) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4204, 73) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4205, 83) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4206, 83) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4207, 73) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4208, 78) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4209, 71) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4210, 0) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4211, 69) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4212, 82) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4213, 82) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4214, 95) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4215, 82) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_3(b:int) -> int =
  let _i0 = buf_set_byte(b, 4216, 79) in
  let _i1 = buf_set_byte(b, 4217, 79) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4218, 84) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4219, 95) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4220, 78) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4221, 79) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4222, 84) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4223, 95) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4224, 68) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4225, 73) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4226, 82) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4227, 0) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4228, 69) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4229, 82) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4230, 82) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4231, 95) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4232, 83) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4233, 89) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4234, 77) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4235, 76) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4236, 73) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4237, 78) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4238, 75) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4239, 0) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4240, 69) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4241, 82) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4242, 82) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4243, 95) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4244, 77) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4245, 65) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4246, 88) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4247, 95) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4248, 68) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4249, 69) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4250, 80) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4251, 84) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4252, 72) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4253, 0) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4254, 69) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4255, 82) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_4(b:int) -> int =
  let _i0 = buf_set_byte(b, 4256, 82) in
  let _i1 = buf_set_byte(b, 4257, 95) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4258, 79) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4259, 80) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4260, 69) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4261, 78) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4262, 95) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4263, 68) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4264, 73) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4265, 82) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4266, 0) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4267, 69) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4268, 82) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4269, 82) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4270, 95) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4271, 71) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4272, 69) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4273, 84) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4274, 68) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4275, 69) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4276, 78) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4277, 84) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4278, 83) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4279, 0) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4280, 69) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4281, 82) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4282, 82) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4283, 95) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4284, 80) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4285, 65) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4286, 84) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4287, 72) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4288, 95) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4289, 84) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4290, 79) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4291, 79) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4292, 95) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4293, 76) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4294, 79) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4295, 78) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_5(b:int) -> int =
  let _i0 = buf_set_byte(b, 4296, 71) in
  let _i1 = buf_set_byte(b, 4297, 0) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4298, 69) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4299, 82) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4300, 82) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4301, 95) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4302, 76) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4303, 83) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4304, 84) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4305, 65) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4306, 84) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4307, 0) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4308, 69) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4309, 82) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4310, 82) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4311, 95) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4312, 70) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4313, 79) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4314, 82) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4315, 66) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4316, 73) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4317, 68) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4318, 68) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4319, 69) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4320, 78) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4321, 95) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4322, 70) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4323, 73) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4324, 76) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4325, 69) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4326, 0) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4327, 69) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4328, 82) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4329, 82) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4330, 95) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4331, 83) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4332, 72) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4333, 65) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4334, 50) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4335, 53) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_6(b:int) -> int =
  let _i0 = buf_set_byte(b, 4336, 54) in
  let _i1 = buf_set_byte(b, 4337, 83) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4338, 85) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4339, 77) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4340, 83) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4341, 0) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4342, 69) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4343, 82) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4344, 82) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4345, 95) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4346, 66) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4347, 65) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4348, 68) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4349, 95) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4350, 83) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4351, 85) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4352, 77) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4353, 95) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4354, 76) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4355, 73) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4356, 78) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4357, 69) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4358, 0) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4359, 69) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4360, 82) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4361, 82) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4362, 95) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4363, 66) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4364, 65) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4365, 68) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4366, 95) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4367, 72) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4368, 69) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4369, 88) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4370, 0) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4371, 69) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4372, 82) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4373, 82) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4374, 95) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4375, 66) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_7(b:int) -> int =
  let _i0 = buf_set_byte(b, 4376, 65) in
  let _i1 = buf_set_byte(b, 4377, 68) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4378, 95) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4379, 83) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4380, 85) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4381, 77) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4382, 95) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4383, 83) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4384, 69) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4385, 80) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4386, 0) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4387, 69) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4388, 82) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4389, 82) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4390, 95) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4391, 69) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4392, 77) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4393, 80) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4394, 84) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4395, 89) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4396, 95) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4397, 83) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4398, 85) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4399, 77) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4400, 95) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4401, 80) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4402, 65) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4403, 84) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4404, 72) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4405, 0) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4406, 69) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4407, 82) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4408, 82) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4409, 95) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4410, 85) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4411, 78) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4412, 83) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4413, 65) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4414, 70) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4415, 69) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_8(b:int) -> int =
  let _i0 = buf_set_byte(b, 4416, 95) in
  let _i1 = buf_set_byte(b, 4417, 82) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4418, 69) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4419, 76) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4420, 80) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4421, 65) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4422, 84) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4423, 72) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4424, 0) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4425, 69) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4426, 82) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4427, 82) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4428, 95) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4429, 84) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4430, 65) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4431, 82) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4432, 71) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4433, 69) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4434, 84) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4435, 95) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4436, 70) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4437, 73) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4438, 76) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4439, 69) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4440, 0) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4441, 69) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4442, 82) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4443, 82) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4444, 95) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4445, 83) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4446, 72) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4447, 65) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4448, 50) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4449, 53) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4450, 54) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4451, 95) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4452, 77) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4453, 73) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4454, 83) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4455, 77) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_9(b:int) -> int =
  let _i0 = buf_set_byte(b, 4456, 65) in
  let _i1 = buf_set_byte(b, 4457, 84) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4458, 67) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4459, 72) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4460, 0) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4461, 69) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4462, 82) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4463, 82) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4464, 95) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4465, 78) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4466, 79) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4467, 84) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4468, 95) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4469, 90) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4470, 69) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4471, 82) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4472, 79) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4473, 95) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4474, 76) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4475, 73) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4476, 66) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4477, 67) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4478, 0) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4479, 69) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4480, 82) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4481, 82) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4482, 95) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4483, 69) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4484, 77) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4485, 80) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4486, 84) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4487, 89) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4488, 95) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4489, 83) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4490, 72) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4491, 65) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4492, 50) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4493, 53) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4494, 54) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4495, 83) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
