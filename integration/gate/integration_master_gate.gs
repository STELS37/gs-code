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
fn init_s_10(b:int) -> int =
  let _i0 = buf_set_byte(b, 4496, 85) in
  let _i1 = buf_set_byte(b, 4497, 77) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4498, 83) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4499, 0) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4500, 69) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4501, 82) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4502, 82) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4503, 95) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4504, 78) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4505, 79) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4506, 95) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4507, 83) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4508, 85) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4509, 77) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4510, 83) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4511, 0) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4512, 73) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4513, 78) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4514, 84) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4515, 69) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4516, 71) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4517, 82) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4518, 65) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4519, 84) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4520, 73) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4521, 79) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4522, 78) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4523, 95) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4524, 77) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4525, 65) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4526, 83) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4527, 84) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4528, 69) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4529, 82) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4530, 95) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4531, 71) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4532, 65) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4533, 84) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4534, 69) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4535, 61) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_11(b:int) -> int =
  let _i0 = buf_set_byte(b, 4536, 80) in
  let _i1 = buf_set_byte(b, 4537, 65) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4538, 83) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4539, 83) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4540, 32) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4541, 115) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4542, 117) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4543, 109) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4544, 115) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4545, 95) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4546, 102) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4547, 105) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4548, 108) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4549, 101) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4550, 115) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4551, 61) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4552, 0) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4553, 32) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4554, 115) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4555, 117) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4556, 109) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4557, 115) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4558, 95) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4559, 111) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4560, 107) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4561, 61) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4562, 0) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4563, 32) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4564, 101) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4565, 108) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4566, 102) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4567, 115) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4568, 95) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4569, 111) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4570, 107) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4571, 61) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4572, 0) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4573, 32) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4574, 108) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4575, 101) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_12(b:int) -> int =
  let _i0 = buf_set_byte(b, 4576, 103) in
  let _i1 = buf_set_byte(b, 4577, 97) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4578, 99) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4579, 121) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4580, 95) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4581, 106) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4582, 115) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4583, 61) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4584, 0) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4585, 32) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4586, 98) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4587, 97) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4588, 107) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4589, 61) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4590, 48) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4591, 32) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4592, 122) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4593, 101) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4594, 114) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4595, 111) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4596, 95) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4597, 108) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4598, 105) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4599, 98) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4600, 99) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4601, 61) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4602, 80) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4603, 65) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4604, 83) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4605, 83) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4606, 10) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4607, 0) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4608, 46) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4609, 0) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4610, 46) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4611, 46) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4612, 0) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4613, 46) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4614, 109) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4615, 99) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_13(b:int) -> int =
  let _i0 = buf_set_byte(b, 4616, 112) in
  let _i1 = buf_set_byte(b, 4617, 98) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4618, 97) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4619, 99) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4620, 107) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4621, 117) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4622, 112) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4623, 46) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4624, 0) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4625, 46) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4626, 106) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4627, 115) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4628, 0) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4629, 46) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4630, 109) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4631, 106) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4632, 115) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4633, 0) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4634, 46) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4635, 101) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4636, 108) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4637, 102) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4638, 0) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4639, 103) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4640, 97) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4641, 116) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4642, 101) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4643, 0) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4644, 83) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4645, 72) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4646, 65) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4647, 50) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4648, 53) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4649, 54) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4650, 83) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4651, 85) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4652, 77) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4653, 83) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4654, 0) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4655, 110) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_s_14(b:int) -> int =
  let _i0 = buf_set_byte(b, 4656, 97) in
  let _i1 = buf_set_byte(b, 4657, 116) + (_i0 & 0) in
  let _i2 = buf_set_byte(b, 4658, 105) + (_i1 & 0) in
  let _i3 = buf_set_byte(b, 4659, 118) + (_i2 & 0) in
  let _i4 = buf_set_byte(b, 4660, 101) + (_i3 & 0) in
  let _i5 = buf_set_byte(b, 4661, 45) + (_i4 & 0) in
  let _i6 = buf_set_byte(b, 4662, 97) + (_i5 & 0) in
  let _i7 = buf_set_byte(b, 4663, 112) + (_i6 & 0) in
  let _i8 = buf_set_byte(b, 4664, 112) + (_i7 & 0) in
  let _i9 = buf_set_byte(b, 4665, 0) + (_i8 & 0) in
  let _i10 = buf_set_byte(b, 4666, 110) + (_i9 & 0) in
  let _i11 = buf_set_byte(b, 4667, 97) + (_i10 & 0) in
  let _i12 = buf_set_byte(b, 4668, 116) + (_i11 & 0) in
  let _i13 = buf_set_byte(b, 4669, 105) + (_i12 & 0) in
  let _i14 = buf_set_byte(b, 4670, 118) + (_i13 & 0) in
  let _i15 = buf_set_byte(b, 4671, 101) + (_i14 & 0) in
  let _i16 = buf_set_byte(b, 4672, 45) + (_i15 & 0) in
  let _i17 = buf_set_byte(b, 4673, 104) + (_i16 & 0) in
  let _i18 = buf_set_byte(b, 4674, 116) + (_i17 & 0) in
  let _i19 = buf_set_byte(b, 4675, 116) + (_i18 & 0) in
  let _i20 = buf_set_byte(b, 4676, 112) + (_i19 & 0) in
  let _i21 = buf_set_byte(b, 4677, 49) + (_i20 & 0) in
  let _i22 = buf_set_byte(b, 4678, 0) + (_i21 & 0) in
  let _i23 = buf_set_byte(b, 4679, 110) + (_i22 & 0) in
  let _i24 = buf_set_byte(b, 4680, 97) + (_i23 & 0) in
  let _i25 = buf_set_byte(b, 4681, 116) + (_i24 & 0) in
  let _i26 = buf_set_byte(b, 4682, 105) + (_i25 & 0) in
  let _i27 = buf_set_byte(b, 4683, 118) + (_i26 & 0) in
  let _i28 = buf_set_byte(b, 4684, 101) + (_i27 & 0) in
  let _i29 = buf_set_byte(b, 4685, 45) + (_i28 & 0) in
  let _i30 = buf_set_byte(b, 4686, 106) + (_i29 & 0) in
  let _i31 = buf_set_byte(b, 4687, 115) + (_i30 & 0) in
  let _i32 = buf_set_byte(b, 4688, 111) + (_i31 & 0) in
  let _i33 = buf_set_byte(b, 4689, 110) + (_i32 & 0) in
  let _i34 = buf_set_byte(b, 4690, 0) + (_i33 & 0) in
  let _i35 = buf_set_byte(b, 4691, 104) + (_i34 & 0) in
  let _i36 = buf_set_byte(b, 4692, 116) + (_i35 & 0) in
  let _i37 = buf_set_byte(b, 4693, 116) + (_i36 & 0) in
  let _i38 = buf_set_byte(b, 4694, 112) + (_i37 & 0) in
  let _i39 = buf_set_byte(b, 4695, 0) + (_i38 & 0) in
  b + (_i39 & 0);

effect(mmap)
fn init_all_strings(b:int) -> int =
  let b0 = init_s_0(b) in
  let b1 = init_s_1(b0) in
  let b2 = init_s_2(b1) in
  let b3 = init_s_3(b2) in
  let b4 = init_s_4(b3) in
  let b5 = init_s_5(b4) in
  let b6 = init_s_6(b5) in
  let b7 = init_s_7(b6) in
  let b8 = init_s_8(b7) in
  let b9 = init_s_9(b8) in
  let b10 = init_s_10(b9) in
  let b11 = init_s_11(b10) in
  let b12 = init_s_12(b11) in
  let b13 = init_s_13(b12) in
  let b14 = init_s_14(b13) in
  b14;


effect(mmap)
fn cstr_len_step(b:int, i:int) -> int =
  rd64(b, 1216) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1200) + i) in
    c == 0 ? (let _a = wr64(b, 1208, i) in ((let _d = wr64(b, 1216, 1) in _d) + (_a & 0))) : b
  );

effect(mmap)
fn cstr_len(b:int, off:int) -> int =
  let _0 = wr64(b, 1200, off) in
((  let _1 = wr64(b, 1208, 1024) in
((  let _2 = wr64(b, 1216, 0) in
((  let b1 = iterate(cstr_len_step, 1024, b) in
  rd64(b1, 1208)) + (_2 & 0))) + (_1 & 0))) + (_0 & 0));

effect(mmap)
fn cstr_eq_step(b:int, i:int) -> int =
  rd64(b, 1248) != 0 ? b : (
    let ba = buf_byte(b, rd64(b, 1224) + i) in
    let bc = buf_byte(b, rd64(b, 1232) + i) in
    ba != bc ? (let _r = wr64(b, 1240, 0) in ((wr64(b, 1248, 1)) + (_r & 0))) : (
      ba == 0 ? (let _r = wr64(b, 1240, 1) in ((wr64(b, 1248, 1)) + (_r & 0))) : b
    )
  );

effect(mmap)
fn cstr_eq(b:int, a:int, c:int) -> int =
  let _0 = wr64(b, 1224, a) in
((  let _1 = wr64(b, 1232, c) in
((  let _2 = wr64(b, 1240, 1) in
((  let _3 = wr64(b, 1248, 0) in
((  let b1 = iterate(cstr_eq_step, 1024, b) in
  rd64(b1, 1240)) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0));

effect(mmap)
fn ends_with(b:int, s:int, suf:int) -> int =
  let sl = cstr_len(b, s) in
  let fl = cstr_len(b, suf) in
  sl < fl ? 0 : cstr_eq(b, s + (sl - fl), suf);

effect(mmap)
fn match_at_step(b:int, j:int) -> int =
  rd64(b, 1296) != 0 ? b : (
    j >= rd64(b, 1280) ? wr64(b, 1296, 1) : (
      buf_byte(b, rd64(b, 1256) + rd64(b, 1512) + j) != buf_byte(b, rd64(b, 1264) + j) ?
        (let _r = wr64(b, 1288, 0) in ((wr64(b, 1296, 1)) + (_r & 0))) : b
    )
  );

effect(mmap)
fn contains_sub_step(b:int, i:int) -> int =
  let sl = rd64(b, 1272) in
  let fl = rd64(b, 1280) in
  i + fl > sl ? b : (
    let _0 = wr64(b, 1512, i) in
((    let _1 = wr64(b, 1288, 1) in
((    let _2 = wr64(b, 1296, 0) in
((    let b1 = iterate(match_at_step, 32, b) in
    rd64(b1, 1288) == 1 ? wr64(b1, 1240, 1) : b1
  ) + (_2 & 0))) + (_1 & 0))) + (_0 & 0)));

effect(mmap)
fn contains_sub(b:int, s:int, sub:int) -> int =
  let sl = cstr_len(b, s) in
  let fl = cstr_len(b, sub) in
  (fl == 0 || sl < fl) ? 0 : (
    let _0 = wr64(b, 1256, s) in
((    let _1 = wr64(b, 1264, sub) in
((    let _2 = wr64(b, 1272, sl) in
((    let _3 = wr64(b, 1280, fl) in
((    let _4 = wr64(b, 1240, 0) in
((    let b1 = iterate(contains_sub_step, 512, b) in
    rd64(b1, 1240)
  ) + (_4 & 0))) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0)));

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  i >= rd64(b, 1320) ? b : (
    let _z = buf_set_byte(b, rd64(b, 1304) + i, buf_byte(b, rd64(b, 1312) + i)) in
    b + (_z & 0)
  );

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let _0 = wr64(b, 1304, dst) in
((  let _1 = wr64(b, 1312, src) in
((  let _2 = wr64(b, 1320, n) in
((  iterate(copy_bytes_step, n, b)) + (_2 & 0))) + (_1 & 0))) + (_0 & 0));

effect(mmap)
fn join_path(b:int, out:int, a:int, c:int) -> int =
  let la = cstr_len(b, a) in
  let lc = cstr_len(b, c) in
  la + 1 + lc + 1 > 1024 ? (0 - 1) : (
    let b1 = copy_bytes(b, out, a, la) in
    let _s = buf_set_byte(b1, out + la, 47) in
    let b2 = _s != 999999999 ? copy_bytes(b1, out + la + 1, c, lc) : b1 in
    let _z = buf_set_byte(b2, out + la + 1 + lc, 0) in
    0 + (_z & 0)
  );

effect(mmap, fs_rw)
fn write_all_off(fd:int, b:int, off:int, len:int) -> int =
  let _w = sys_write(fd, b + off, len) in
  _w;

effect(mmap, fs_rw)
fn write_cstr(fd:int, b:int, off:int) -> int =
  let n = cstr_len(b, off) in
  n > 0 ? write_all_off(fd, b, off, n) : 0;

effect(mmap)
fn fmt_u64_step(b:int, i:int) -> int =
  let v = rd64(b, 1328) in
  v == 0 ? b : (
    let n = rd64(b, 1336) in
    let _z = buf_set_byte(b, 2048 + n, 48 + (v % 10)) in
    let _1 = _z != 999999999 ? wr64(b, 1328, v / 10) : b in
((    wr64(b, 1336, n + 1)
  ) + (_1 & 0)));

effect(mmap)
fn rev_u64_step(b:int, i:int) -> int =
  let n = rd64(b, 1336) in
  i >= n ? b : (
    let _z = buf_set_byte(b, 2080 + i, buf_byte(b, 2048 + (n - 1 - i))) in
    b + (_z & 0)
  );

effect(mmap, fs_rw)
fn write_u64(fd:int, b:int, v:int) -> int =
  let b1 = v == 0 ? (
    let _z = buf_set_byte(b, 2048, 48) in
    _z != 999999999 ? wr64(b, 1336, 1) : b
  ) : (
    let _0 = wr64(b, 1328, v) in
((    let _1 = wr64(b, 1336, 0) in
((    iterate(fmt_u64_step, 24, b)
  ) + (_1 & 0))) + (_0 & 0))) in
  let b2 = iterate(rev_u64_step, 24, b1) in
  let n = rd64(b2, 1336) in
  let _w = sys_write(fd, b2 + 2080, n) in
  _w;

effect(mmap, fs_rw)
fn fail_exit(b:int, code:int, msg_off:int, det_off:int) -> int =
  let _w1 = sys_write(2, b + 4096, 5) in
((  let _w2 = write_cstr(2, b, msg_off) in
((  let dlen = det_off > 0 ? cstr_len(b, det_off) : 0 in
  let _w3 = dlen > 0 ? sys_write(2, b + 4102, 2) : 0 in
((  let _w4 = dlen > 0 ? sys_write(2, b + det_off, dlen) : 0 in
((  let _w5 = sys_write(2, b + 4105, 1) in
((  sys_exit(code)) + (_w5 & 0))) + (_w4 & 0))) + (_w3 & 0))) + (_w2 & 0))) + (_w1 & 0));

fn is_hex_lower(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

effect(mmap, fs_ro)
fn read_step(b:int, i:int) -> int =
  let err = rd64(b, 1376) in
  let got = rd64(b, 1360) in
  let want = rd64(b, 1368) in
  (err != 0 || got >= want) ? b : (
    let rem = want - got in
    let chunk = rem > 65536 ? 65536 : rem in
    let r = sys_read(rd64(b, 1344), b + rd64(b, 1352) + got, chunk) in
    r <= 0 ? wr64(b, 1376, 1) : wr64(b, 1360, got + r)
  );

effect(mmap, fs_ro)
fn read_all_nofollow(b:int, path_off:int, dst_off:int, max_bytes:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd == (0 - 40) ? (0 - 4) : (
    fd < 0 ? (0 - 7) : (
      let fr = sys_fstat(fd, b + 1792) in
      fr < 0 ? (let _c = sys_close(fd) in (((0 - 7)) + (_c & 0))) : (
        let m = rd32le(b, 1792 + 24) & 61440 in
        let sz = rd64(b, 1792 + 48) in
        m != 32768 ? (let _c = sys_close(fd) in (((0 - 8)) + (_c & 0))) : (
          (sz < 0 || sz > max_bytes) ? (let _c = sys_close(fd) in (((0 - 8)) + (_c & 0))) : (
            let _0 = wr64(b, 1344, fd) in
((            let _1 = wr64(b, 1352, dst_off) in
((            let _2 = wr64(b, 1360, 0) in
((            let _3 = wr64(b, 1368, sz) in
((            let _4 = wr64(b, 1376, 0) in
((            let b1 = iterate(read_step, 128, b) in
            let _c = sys_close(rd64(b1, 1344)) in
((            rd64(b1, 1376) != 0 ? (0 - 7) : (
              let _s = wr64(b1, 448, rd64(b1, 1360)) in
              0 + (_s & 0)
            )
          ) + (_c & 0))) + (_4 & 0))) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0)))
        )
      )
    )
  );

effect(mmap)
fn check_phdr_step(b:int, i:int) -> int =
  let p_type = rd32le(b, rd64(b, 1384) + rd64(b, 1392) + i * rd64(b, 1400)) in
  (p_type == 3 || p_type == 2) ? wr64(b, 1408, 0) : b;

effect(mmap)
fn verify_zero_libc_elf64(b:int, buf_off:int, flen:int) -> int =
  flen < 64 ? 0 : (
    (buf_byte(b, buf_off) == 127 && buf_byte(b, buf_off + 1) == 69 &&
     buf_byte(b, buf_off + 2) == 76 && buf_byte(b, buf_off + 3) == 70 &&
     buf_byte(b, buf_off + 4) == 2 && buf_byte(b, buf_off + 5) == 1 &&
     rd16le(b, buf_off + 18) == 62) ? (
      let phoff = rd64(b, buf_off + 32) in
      let phentsize = rd16le(b, buf_off + 54) in
      let phnum = rd16le(b, buf_off + 56) in
      (phnum == 0 || phentsize < 56 || phoff + phnum * phentsize > flen) ? 0 : (
        let _0 = wr64(b, 1384, buf_off) in
((        let _1 = wr64(b, 1392, phoff) in
((        let _2 = wr64(b, 1400, phentsize) in
((        let _3 = wr64(b, 1408, 1) in
((        let b1 = iterate(check_phdr_step, phnum, b) in
        rd64(b1, 1408)
      ) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0)))
    ) : 0
  );

effect(mmap)
fn is_legacy_js_topdir(b:int, name_off:int) -> int =
  (cstr_eq(b, name_off, 4655) == 1 ||
   cstr_eq(b, name_off, 4666) == 1 ||
   cstr_eq(b, name_off, 4679) == 1 ||
   cstr_eq(b, name_off, 4691) == 1) ? 1 : 0;

effect(mmap)
fn skip_nl_step(b:int, i:int) -> int =
  rd64(b, 1520) != 0 ? b : (
    let off = rd64(b, 1456) in
    let slen = rd64(b, 1448) in
    off >= slen ? wr64(b, 1520, 1) : (
      let c = buf_byte(b, 327680 + off) in
      (c == 10 || c == 13) ? wr64(b, 1456, off + 1) : wr64(b, 1520, 1)
    )
  );

effect(mmap)
fn scan_eol_step(b:int, i:int) -> int =
  rd64(b, 1520) != 0 ? b : (
    let off = rd64(b, 1456) in
    let slen = rd64(b, 1448) in
    off >= slen ? wr64(b, 1520, 1) : (
      let c = buf_byte(b, 327680 + off) in
      (c == 10 || c == 13) ? wr64(b, 1520, 1) : wr64(b, 1456, off + 1)
    )
  );

effect(mmap)
fn check_hex64_step(b:int, k:int) -> int =
  is_hex_lower(buf_byte(b, 327680 + rd64(b, 1416) + k)) == 0 ? wr64(b, 1424, 0) : b;

effect(mmap)
fn cmp_hex64_step(b:int, k:int) -> int =
  buf_byte(b, 1664 + k) != buf_byte(b, 327680 + rd64(b, 1416) + k) ? wr64(b, 1424, 0) : b;

effect(mmap, fs_ro, fs_rw)
fn verify_sums_step(b:int, i:int) -> int =
  rd64(b, 1472) != 0 ? b : (
    let dir_off = rd64(b, 1432) in
    let sums_path_off = rd64(b, 1440) in
    let slen = rd64(b, 1448) in
    let _sn0 = wr64(b, 1520, 0) in
((    let b1 = iterate(skip_nl_step, 1024, b) in
    let lstart = rd64(b1, 1456) in
    lstart >= slen ? (
      rd64(b1, 1464) == 0 ? fail_exit(b1, 6, 4479, sums_path_off) : (
        let _sf = wr64(b1, 408, rd64(b1, 408) + 1) in
((        wr64(b1, 1472, 1)
      ) + (_sf & 0)))
    ) : (
      let _se0 = wr64(b1, 1520, 0) in
((      let b2 = iterate(scan_eol_step, 2048, b1) in
      let lend = rd64(b2, 1456) in
      (lend - lstart < 66) ? fail_exit(b2, 9, 4342, sums_path_off) : (
        let _hx0 = wr64(b2, 1416, lstart) in
((        let _hx1 = wr64(b2, 1424, 1) in
((        let b3 = iterate(check_hex64_step, 64, b2) in
        rd64(b3, 1424) == 0 ? fail_exit(b3, 9, 4359, sums_path_off) : (
          buf_byte(b3, 327680 + lstart + 64) != 32 ? fail_exit(b3, 9, 4371, sums_path_off) : (
            let p0 = lstart + 65 in
            let ch0 = p0 < lend ? buf_byte(b3, 327680 + p0) : 0 in
            let pstart = (p0 < lend && (ch0 == 32 || ch0 == 42)) ? (p0 + 1) : p0 in
            pstart >= lend ? fail_exit(b3, 9, 4387, sums_path_off) : (
              let _nul = buf_set_byte(b3, 327680 + lend, 0) in
((              let next_off = lend < slen ? (lend + 1) : lend in
              let _no = wr64(b3, 1456, next_off) in
((              let rel0 = 327680 + pstart in
              (buf_byte(b3, rel0) == 47 || contains_sub(b3, rel0, 4610) == 1) ?
                fail_exit(b3, 9, 4406, rel0) : (
                let rel = (buf_byte(b3, rel0) == 46 && buf_byte(b3, rel0 + 1) == 47) ? (rel0 + 2) : rel0 in
                join_path(b3, 9216, dir_off, rel) != 0 ?
                  fail_exit(b3, 8, 4280, rel) : (
                  let fret = read_all_nofollow(b3, 9216, 524288, 4194304) in
                  fret != 0 ? fail_exit(b3, 0 - fret, 4425, 9216) : (
                    let flen = rd64(b3, 448) in
                    let b4 = sha256_buf_hex(b3, 524288, flen) in
                    let _ch0 = wr64(b4, 1416, lstart) in
((                    let _ch1 = wr64(b4, 1424, 1) in
((                    let b5 = iterate(cmp_hex64_step, 64, b4) in
                    rd64(b5, 1424) == 0 ?
                      fail_exit(b5, 9, 4441, 9216) : (
                      let _s1 = wr64(b5, 416, rd64(b5, 416) + 1) in
((                      let _en = wr64(b5, 1464, rd64(b5, 1464) + 1) in
((                      let is_elf = ends_with(b5, rel, 4634) in
                      is_elf == 1 ? (
                        verify_zero_libc_elf64(b5, 524288, flen) == 0 ?
                          fail_exit(b5, 10, 4461, 9216) :
                          wr64(b5, 424, rd64(b5, 424) + 1)
                      ) : b5
                    ) + (_en & 0))) + (_s1 & 0)))
                  ) + (_ch1 & 0))) + (_ch0 & 0)))
                )
              )
            ) + (_no & 0))) + (_nul & 0)))
          )
        )
      ) + (_hx1 & 0))) + (_hx0 & 0)))
    ) + (_se0 & 0)))
  ) + (_sn0 & 0)));

effect(mmap, fs_ro, fs_rw)
fn verify_sha256sums_file(b:int, dir_off:int, sums_path_off:int) -> int =
  let sret = read_all_nofollow(b, sums_path_off, 327680, 131071) in
  sret != 0 ? fail_exit(b, sret == (0 - 4) ? 4 : 6, 4327, sums_path_off) : (
    let slen = rd64(b, 448) in
    let _nul = buf_set_byte(b, 327680 + slen, 0) in
((    let _0 = wr64(b, 1432, dir_off) in
((    let _1 = wr64(b, 1440, sums_path_off) in
((    let _2 = wr64(b, 1448, slen) in
((    let _3 = wr64(b, 1456, 0) in
((    let _4 = wr64(b, 1464, 0) in
((    let _5 = wr64(b, 1472, 0) in
((    iterate(verify_sums_step, 4096, b)
  ) + (_5 & 0))) + (_4 & 0))) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0))) + (_nul & 0)));

effect(mmap, fs_ro, fs_rw)
fn probe_dtype_nofollow(b:int, child_off:int, fd:int) -> int =
  let cfd = sys_openat(0 - 100, b + child_off, 131072, 0) in
  cfd == (0 - 40) ? (let _c = sys_close(fd) in ((fail_exit(b, 4, 4228, child_off)) + (_c & 0))) : (
    cfd < 0 ? (let _c = sys_close(fd) in ((fail_exit(b, 7, 4298, child_off)) + (_c & 0))) : (
      let fr = sys_fstat(cfd, b + 1792) in
      let _cc = sys_close(cfd) in
((      fr < 0 ? (let _c = sys_close(fd) in ((fail_exit(b, 7, 4298, child_off)) + (_c & 0))) : (
        let m = rd32le(b, 1792 + 24) & 61440 in
        m == 16384 ? 4 : (m == 32768 ? 8 : (m == 40960 ? 10 : 0))
      )
    ) + (_cc & 0)))
  );

effect(mmap, fs_ro, fs_rw)
fn walk_push(b:int, depth:int, allow_legacy:int) -> int =
  depth >= 8 ? fail_exit(b, 8, 4240, 16384 + depth * 1024) : (
    let dir_off = 16384 + depth * 1024 in
    let fd = sys_openat(0 - 100, b + dir_off, 196608, 0) in
    fd < 0 ? fail_exit(b, 3, 4254, dir_off) : (
      let _s0 = wr64(b, 32768 + depth * 32, fd) in
((      let _s1 = wr64(b, 32768 + depth * 32 + 8, allow_legacy) in
((      let _s2 = wr64(b, 32768 + depth * 32 + 16, 0) in
((      let _s3 = wr64(b, 32768 + depth * 32 + 24, 0) in
((      let _d = wr64(b, 472, depth) in
      b + (_d & 0)
    ) + (_s3 & 0))) + (_s2 & 0))) + (_s1 & 0))) + (_s0 & 0)))
  );

effect(mmap, fs_ro, fs_rw)
fn walk_step(b:int, i:int) -> int =
  let depth = rd64(b, 472) in
  depth < 0 ? b : (
    let slot = 32768 + depth * 32 in
    let fd = rd64(b, slot) in
    let allow_legacy = rd64(b, slot + 8) in
    let nread = rd64(b, slot + 16) in
    let pos = rd64(b, slot + 24) in
    let dbuf = 65536 + depth * 32768 in
    let dir_off = 16384 + depth * 1024 in
    pos >= nread ? (
      let nr = sys_getdents64(fd, b + dbuf, 32768) in
      nr < 0 ? (let _c = sys_close(fd) in ((fail_exit(b, 3, 4267, dir_off)) + (_c & 0))) : (
        nr == 0 ? (
          let _c = sys_close(fd) in
((          wr64(b, 472, depth - 1)
        ) + (_c & 0))) : (
          let _s1 = wr64(b, slot + 16, nr) in
((          wr64(b, slot + 24, 0)
        ) + (_s1 & 0)))
      )
    ) : (
      let reclen = rd16le(b, dbuf + pos + 16) in
      let dtype0 = buf_byte(b, dbuf + pos + 18) in
      let name_off = dbuf + pos + 19 in
      let _sp = wr64(b, slot + 24, pos + reclen) in
((      (cstr_eq(b, name_off, 4608) == 1 || cstr_eq(b, name_off, 4610) == 1) ? b : (
        dtype0 == 10 ? (let _c = sys_close(fd) in ((fail_exit(b, 4, 4228, name_off)) + (_c & 0))) : (
          let child_off = 24576 + depth * 1024 in
          join_path(b, child_off, dir_off, name_off) != 0 ?
            (let _c = sys_close(fd) in ((fail_exit(b, 8, 4280, name_off)) + (_c & 0))) : (
            let dtype = dtype0 == 0 ? probe_dtype_nofollow(b, child_off, fd) : dtype0 in
            dtype == 10 ? (let _c = sys_close(fd) in ((fail_exit(b, 4, 4228, child_off)) + (_c & 0))) : (
              contains_sub(b, name_off, 4613) == 1 ?
                (let _c = sys_close(fd) in ((fail_exit(b, 5, 4308, child_off)) + (_c & 0))) : (
                let is_js = (ends_with(b, name_off, 4625) == 1 || ends_with(b, name_off, 4629) == 1) ? 1 : 0 in
                let _js = is_js == 1 ? (
                  allow_legacy == 0 ? (let _c = sys_close(fd) in ((fail_exit(b, 5, 4308, child_off)) + (_c & 0))) :
                  wr64(b, 432, rd64(b, 432) + 1)
                ) : b in
((                dtype == 4 ? (
                  (depth == 0 && cstr_eq(b, name_off, 4639) == 1) ? b : (
                    let child_leg = depth == 0 ? is_legacy_js_topdir(b, name_off) : allow_legacy in
                    let _cp = copy_bytes(b, 16384 + (depth + 1) * 1024, child_off, cstr_len(b, child_off) + 1) in
((                    walk_push(b, depth + 1, child_leg)
                  ) + (_cp & 0)))
                ) : (
                  (dtype == 8 && cstr_eq(b, name_off, 4644) == 1) ?
                    verify_sha256sums_file(b, dir_off, child_off) : b
                )
              ) + (_js & 0)))
            )
          )
        )
      )
    ) + (_sp & 0)))
  );

effect(mmap, fs_ro, fs_rw)
fn walk_outer(b:int, i:int) -> int =
  rd64(b, 472) < 0 ? b : iterate(walk_step, 256, b);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1504) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1480), i) in
    let dst = rd64(b, 1488) in
    c == 0 ? (
      let _z = buf_set_byte(b, dst + i, 0) in
((      let _l = wr64(b, 1496, i) in
((      wr64(b, 1504, 1)
    ) + (_l & 0))) + (_z & 0))) : (
      let _z = buf_set_byte(b, dst + i, c) in
      b + (_z & 0)
    )
  );

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let _0 = wr64(b, 1480, idx) in
((  let _1 = wr64(b, 1488, dst) in
((  let _2 = wr64(b, 1496, 1023) in
((  let _3 = wr64(b, 1504, 0) in
((  let b1 = iterate(copy_argv_step, 1023, b) in
  let _z = buf_set_byte(b1, dst + 1023, 0) in
  _z != 999999999 ? rd64(b1, 1496) : rd64(b1, 1496)) + (_3 & 0))) + (_2 & 0))) + (_1 & 0))) + (_0 & 0));

effect(mmap, fs_ro, fs_rw)
fn gate_run(b:int, argc:int) -> int =
  argc != 2 ? fail_exit(b, 2, 4107, 4116) : (
    let rlen = copy_argv(b, 1, 8192) in
    rlen == 0 ? fail_exit(b, 2, 4169, 4183) : (
      let rfd = sys_openat(0 - 100, b + 8192, 196608, 0) in
      rfd == (0 - 40) ? fail_exit(b, 4, 4228, 8192) : (
        rfd == (0 - 20) ? (sys_openat(0 - 100, b + 8192, 131072, 0) == (0 - 40) ? fail_exit(b, 4, 4228, 8192) : fail_exit(b, 3, 4211, 8192)) : (
          rfd < 0 ? fail_exit(b, 3, 4194, 8192) : (
            let _cr = sys_close(rfd) in
((            let _cp = copy_bytes(b, 16384, 8192, rlen + 1) in
((            let b1 = walk_push(b, 0, 0) in
            let b2 = iterate(walk_outer, 64, b1) in
            let sf = rd64(b2, 408) in
            let eo = rd64(b2, 424) in
            (sf == 0 || eo == 0) ? fail_exit(b2, 6, 4500, 8192) : (
              let _p1 = sys_write(1, b2 + 4512, 40) in
((              let _p2 = write_u64(1, b2, sf) in
((              let _p3 = sys_write(1, b2 + 4553, 9) in
((              let _p4 = write_u64(1, b2, rd64(b2, 416)) in
((              let _p5 = sys_write(1, b2 + 4563, 9) in
((              let _p6 = write_u64(1, b2, eo) in
((              let _p7 = sys_write(1, b2 + 4573, 11) in
((              let _p8 = write_u64(1, b2, rd64(b2, 432)) in
((              let _p9 = sys_write(1, b2 + 4585, 22) in
((              0
            ) + (_p9 & 0))) + (_p8 & 0))) + (_p7 & 0))) + (_p6 & 0))) + (_p5 & 0))) + (_p4 & 0))) + (_p3 & 0))) + (_p2 & 0))) + (_p1 & 0)))
          ) + (_cp & 0))) + (_cr & 0)))
        )
      )
    )
  );

effect(mmap, fs_ro, fs_rw)
fn main() -> int =
  let b = sys_mmap_rw(6291456) in
  let b1 = init_all_strings(b) in
  let _g0 = wr64(b1, 408, 0) + wr64(b1, 416, 0) + wr64(b1, 424, 0) + wr64(b1, 432, 0) in
((  let argc = cli_argc() in
  let rc = gate_run(b1, argc) in
  sys_exit(rc)) + (_g0 & 0));
