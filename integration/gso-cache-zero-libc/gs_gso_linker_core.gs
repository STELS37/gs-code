// Pure-GS zero-libc replacement for integration/gso-cache-zero-libc/gs_gso_linker_core.c
// Zero direct recursion (iterate-only).

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24)
  + (buf_byte(b, off + 4) << 32)
  + (buf_byte(b, off + 5) << 40)
  + (buf_byte(b, off + 6) << 48)
  + (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rdi32(b:int, off:int) -> int =
  let u = rd32(b, off) in
  (u & 2147483648) != 0 ? (u - 4294967296) : u;

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

// SHA-256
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
  z != 999999999 ? b : b;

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
  z != 999999999 ? b : b;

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
  z != 999999999 ? b : b;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_raw_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let r = 1600 + i * 4 in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, r, (w >> 24) & 255) + buf_set_byte(b, r + 1, (w >> 16) & 255) +
    buf_set_byte(b, r + 2, (w >> 8) & 255) + buf_set_byte(b, r + 3, w & 255) +
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  z != 999999999 ? b : b;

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
  iterate(sha_emit_raw_hex, 8, b5);

effect(mmap)
fn init_l_0(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 108) + buf_set_byte(b, 4097, 105) + buf_set_byte(b, 4098, 110) + buf_set_byte(b, 4099, 107) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let z0 = buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 82) + buf_set_byte(b, 4106, 82) + buf_set_byte(b, 4107, 32) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let z0 = buf_set_byte(b, 4112, 10) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let z0 = buf_set_byte(b, 4120, 79) + buf_set_byte(b, 4121, 75) + buf_set_byte(b, 4122, 32) + buf_set_byte(b, 4123, 99) + buf_set_byte(b, 4124, 104) + buf_set_byte(b, 4125, 117) + buf_set_byte(b, 4126, 110) + buf_set_byte(b, 4127, 107) + buf_set_byte(b, 4128, 115) + buf_set_byte(b, 4129, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let z0 = buf_set_byte(b, 4136, 32) + buf_set_byte(b, 4137, 99) + buf_set_byte(b, 4138, 111) + buf_set_byte(b, 4139, 100) + buf_set_byte(b, 4140, 101) + buf_set_byte(b, 4141, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let z0 = buf_set_byte(b, 4144, 32) + buf_set_byte(b, 4145, 99) + buf_set_byte(b, 4146, 111) + buf_set_byte(b, 4147, 110) + buf_set_byte(b, 4148, 115) + buf_set_byte(b, 4149, 116) + buf_set_byte(b, 4150, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let z0 = buf_set_byte(b, 4152, 32) + buf_set_byte(b, 4153, 114) + buf_set_byte(b, 4154, 101) + buf_set_byte(b, 4155, 108) + buf_set_byte(b, 4156, 111) + buf_set_byte(b, 4157, 99) + buf_set_byte(b, 4158, 115) + buf_set_byte(b, 4159, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let z0 = buf_set_byte(b, 4168, 32) + buf_set_byte(b, 4169, 115) + buf_set_byte(b, 4170, 104) + buf_set_byte(b, 4171, 97) + buf_set_byte(b, 4172, 50) + buf_set_byte(b, 4173, 53) + buf_set_byte(b, 4174, 54) + buf_set_byte(b, 4175, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let z0 = buf_set_byte(b, 4184, 32) + buf_set_byte(b, 4185, 98) + buf_set_byte(b, 4186, 121) + buf_set_byte(b, 4187, 116) + buf_set_byte(b, 4188, 101) + buf_set_byte(b, 4189, 115) + buf_set_byte(b, 4190, 61) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let z0 = buf_set_byte(b, 4192, 85) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 65) + buf_set_byte(b, 4195, 71) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 95) + buf_set_byte(b, 4198, 65) + buf_set_byte(b, 4199, 82) + buf_set_byte(b, 4200, 71) + buf_set_byte(b, 4201, 67) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let z0 = buf_set_byte(b, 4208, 85) + buf_set_byte(b, 4209, 78) + buf_set_byte(b, 4210, 75) + buf_set_byte(b, 4211, 78) + buf_set_byte(b, 4212, 79) + buf_set_byte(b, 4213, 87) + buf_set_byte(b, 4214, 78) + buf_set_byte(b, 4215, 95) + buf_set_byte(b, 4216, 77) + buf_set_byte(b, 4217, 79) + buf_set_byte(b, 4218, 68) + buf_set_byte(b, 4219, 69) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let z0 = buf_set_byte(b, 4224, 66) + buf_set_byte(b, 4225, 65) + buf_set_byte(b, 4226, 68) + buf_set_byte(b, 4227, 95) + buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 80) + buf_set_byte(b, 4230, 79) + buf_set_byte(b, 4231, 67) + buf_set_byte(b, 4232, 72) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 65) + buf_set_byte(b, 4235, 82) + buf_set_byte(b, 4236, 71) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let z0 = buf_set_byte(b, 4240, 66) + buf_set_byte(b, 4241, 65) + buf_set_byte(b, 4242, 68) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 66) + buf_set_byte(b, 4245, 65) + buf_set_byte(b, 4246, 83) + buf_set_byte(b, 4247, 69) + buf_set_byte(b, 4248, 95) + buf_set_byte(b, 4249, 65) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 71) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let z0 = buf_set_byte(b, 4256, 77) + buf_set_byte(b, 4257, 65) + buf_set_byte(b, 4258, 78) + buf_set_byte(b, 4259, 73) + buf_set_byte(b, 4260, 70) + buf_set_byte(b, 4261, 69) + buf_set_byte(b, 4262, 83) + buf_set_byte(b, 4263, 84) + buf_set_byte(b, 4264, 95) + buf_set_byte(b, 4265, 79) + buf_set_byte(b, 4266, 80) + buf_set_byte(b, 4267, 69) + buf_set_byte(b, 4268, 78) + buf_set_byte(b, 4269, 95) + buf_set_byte(b, 4270, 79) + buf_set_byte(b, 4271, 82) in
  let z16 = buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 83) + buf_set_byte(b, 4274, 89) + buf_set_byte(b, 4275, 77) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 73) + buf_set_byte(b, 4278, 78) + buf_set_byte(b, 4279, 75) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let z0 = buf_set_byte(b, 4288, 77) + buf_set_byte(b, 4289, 65) + buf_set_byte(b, 4290, 78) + buf_set_byte(b, 4291, 73) + buf_set_byte(b, 4292, 70) + buf_set_byte(b, 4293, 69) + buf_set_byte(b, 4294, 83) + buf_set_byte(b, 4295, 84) + buf_set_byte(b, 4296, 95) + buf_set_byte(b, 4297, 78) + buf_set_byte(b, 4298, 79) + buf_set_byte(b, 4299, 84) + buf_set_byte(b, 4300, 95) + buf_set_byte(b, 4301, 82) + buf_set_byte(b, 4302, 69) + buf_set_byte(b, 4303, 71) in
  let z16 = buf_set_byte(b, 4304, 85) + buf_set_byte(b, 4305, 76) + buf_set_byte(b, 4306, 65) + buf_set_byte(b, 4307, 82) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let z0 = buf_set_byte(b, 4312, 77) + buf_set_byte(b, 4313, 65) + buf_set_byte(b, 4314, 78) + buf_set_byte(b, 4315, 73) + buf_set_byte(b, 4316, 70) + buf_set_byte(b, 4317, 69) + buf_set_byte(b, 4318, 83) + buf_set_byte(b, 4319, 84) + buf_set_byte(b, 4320, 95) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 77) + buf_set_byte(b, 4323, 80) + buf_set_byte(b, 4324, 84) + buf_set_byte(b, 4325, 89) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let z0 = buf_set_byte(b, 4328, 77) + buf_set_byte(b, 4329, 65) + buf_set_byte(b, 4330, 78) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 70) + buf_set_byte(b, 4333, 69) + buf_set_byte(b, 4334, 83) + buf_set_byte(b, 4335, 84) + buf_set_byte(b, 4336, 95) + buf_set_byte(b, 4337, 84) + buf_set_byte(b, 4338, 79) + buf_set_byte(b, 4339, 79) + buf_set_byte(b, 4340, 95) + buf_set_byte(b, 4341, 76) + buf_set_byte(b, 4342, 65) + buf_set_byte(b, 4343, 82) in
  let z16 = buf_set_byte(b, 4344, 71) + buf_set_byte(b, 4345, 69) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let z0 = buf_set_byte(b, 4352, 77) + buf_set_byte(b, 4353, 65) + buf_set_byte(b, 4354, 78) + buf_set_byte(b, 4355, 73) + buf_set_byte(b, 4356, 70) + buf_set_byte(b, 4357, 69) + buf_set_byte(b, 4358, 83) + buf_set_byte(b, 4359, 84) + buf_set_byte(b, 4360, 95) + buf_set_byte(b, 4361, 82) + buf_set_byte(b, 4362, 69) + buf_set_byte(b, 4363, 65) + buf_set_byte(b, 4364, 68) + buf_set_byte(b, 4365, 95) + buf_set_byte(b, 4366, 70) + buf_set_byte(b, 4367, 65) in
  let z16 = buf_set_byte(b, 4368, 73) + buf_set_byte(b, 4369, 76) + buf_set_byte(b, 4370, 69) + buf_set_byte(b, 4371, 68) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let z0 = buf_set_byte(b, 4376, 77) + buf_set_byte(b, 4377, 65) + buf_set_byte(b, 4378, 78) + buf_set_byte(b, 4379, 73) + buf_set_byte(b, 4380, 70) + buf_set_byte(b, 4381, 69) + buf_set_byte(b, 4382, 83) + buf_set_byte(b, 4383, 84) + buf_set_byte(b, 4384, 95) + buf_set_byte(b, 4385, 78) + buf_set_byte(b, 4386, 79) + buf_set_byte(b, 4387, 95) + buf_set_byte(b, 4388, 67) + buf_set_byte(b, 4389, 72) + buf_set_byte(b, 4390, 85) + buf_set_byte(b, 4391, 78) in
  let z16 = buf_set_byte(b, 4392, 75) + buf_set_byte(b, 4393, 83) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let z0 = buf_set_byte(b, 4400, 84) + buf_set_byte(b, 4401, 79) + buf_set_byte(b, 4402, 79) + buf_set_byte(b, 4403, 95) + buf_set_byte(b, 4404, 77) + buf_set_byte(b, 4405, 65) + buf_set_byte(b, 4406, 78) + buf_set_byte(b, 4407, 89) + buf_set_byte(b, 4408, 95) + buf_set_byte(b, 4409, 67) + buf_set_byte(b, 4410, 72) + buf_set_byte(b, 4411, 85) + buf_set_byte(b, 4412, 78) + buf_set_byte(b, 4413, 75) + buf_set_byte(b, 4414, 83) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let z0 = buf_set_byte(b, 4416, 67) + buf_set_byte(b, 4417, 72) + buf_set_byte(b, 4418, 85) + buf_set_byte(b, 4419, 78) + buf_set_byte(b, 4420, 75) + buf_set_byte(b, 4421, 95) + buf_set_byte(b, 4422, 79) + buf_set_byte(b, 4423, 80) + buf_set_byte(b, 4424, 69) + buf_set_byte(b, 4425, 78) + buf_set_byte(b, 4426, 95) + buf_set_byte(b, 4427, 79) + buf_set_byte(b, 4428, 82) + buf_set_byte(b, 4429, 95) + buf_set_byte(b, 4430, 83) + buf_set_byte(b, 4431, 89) in
  let z16 = buf_set_byte(b, 4432, 77) + buf_set_byte(b, 4433, 76) + buf_set_byte(b, 4434, 73) + buf_set_byte(b, 4435, 78) + buf_set_byte(b, 4436, 75) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_21(b:int) -> int =
  let z0 = buf_set_byte(b, 4440, 67) + buf_set_byte(b, 4441, 72) + buf_set_byte(b, 4442, 85) + buf_set_byte(b, 4443, 78) + buf_set_byte(b, 4444, 75) + buf_set_byte(b, 4445, 95) + buf_set_byte(b, 4446, 78) + buf_set_byte(b, 4447, 79) + buf_set_byte(b, 4448, 84) + buf_set_byte(b, 4449, 95) + buf_set_byte(b, 4450, 82) + buf_set_byte(b, 4451, 69) + buf_set_byte(b, 4452, 71) + buf_set_byte(b, 4453, 85) + buf_set_byte(b, 4454, 76) + buf_set_byte(b, 4455, 65) in
  let z16 = buf_set_byte(b, 4456, 82) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_22(b:int) -> int =
  let z0 = buf_set_byte(b, 4464, 67) + buf_set_byte(b, 4465, 72) + buf_set_byte(b, 4466, 85) + buf_set_byte(b, 4467, 78) + buf_set_byte(b, 4468, 75) + buf_set_byte(b, 4469, 95) + buf_set_byte(b, 4470, 84) + buf_set_byte(b, 4471, 82) + buf_set_byte(b, 4472, 85) + buf_set_byte(b, 4473, 78) + buf_set_byte(b, 4474, 67) + buf_set_byte(b, 4475, 65) + buf_set_byte(b, 4476, 84) + buf_set_byte(b, 4477, 69) + buf_set_byte(b, 4478, 68) + buf_set_byte(b, 4479, 95) in
  let z16 = buf_set_byte(b, 4480, 72) + buf_set_byte(b, 4481, 69) + buf_set_byte(b, 4482, 65) + buf_set_byte(b, 4483, 68) + buf_set_byte(b, 4484, 69) + buf_set_byte(b, 4485, 82) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_23(b:int) -> int =
  let z0 = buf_set_byte(b, 4488, 67) + buf_set_byte(b, 4489, 72) + buf_set_byte(b, 4490, 85) + buf_set_byte(b, 4491, 78) + buf_set_byte(b, 4492, 75) + buf_set_byte(b, 4493, 95) + buf_set_byte(b, 4494, 67) + buf_set_byte(b, 4495, 65) + buf_set_byte(b, 4496, 83) + buf_set_byte(b, 4497, 95) + buf_set_byte(b, 4498, 79) + buf_set_byte(b, 4499, 86) + buf_set_byte(b, 4500, 69) + buf_set_byte(b, 4501, 82) + buf_set_byte(b, 4502, 83) + buf_set_byte(b, 4503, 73) in
  let z16 = buf_set_byte(b, 4504, 90) + buf_set_byte(b, 4505, 69) + buf_set_byte(b, 4506, 95) + buf_set_byte(b, 4507, 52) + buf_set_byte(b, 4508, 77) + buf_set_byte(b, 4509, 73) + buf_set_byte(b, 4510, 66) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_24(b:int) -> int =
  let z0 = buf_set_byte(b, 4512, 67) + buf_set_byte(b, 4513, 72) + buf_set_byte(b, 4514, 85) + buf_set_byte(b, 4515, 78) + buf_set_byte(b, 4516, 75) + buf_set_byte(b, 4517, 95) + buf_set_byte(b, 4518, 82) + buf_set_byte(b, 4519, 69) + buf_set_byte(b, 4520, 65) + buf_set_byte(b, 4521, 68) + buf_set_byte(b, 4522, 95) + buf_set_byte(b, 4523, 70) + buf_set_byte(b, 4524, 65) + buf_set_byte(b, 4525, 73) + buf_set_byte(b, 4526, 76) + buf_set_byte(b, 4527, 69) in
  let z16 = buf_set_byte(b, 4528, 68) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_25(b:int) -> int =
  let z0 = buf_set_byte(b, 4536, 66) + buf_set_byte(b, 4537, 65) + buf_set_byte(b, 4538, 68) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 77) + buf_set_byte(b, 4541, 65) + buf_set_byte(b, 4542, 71) + buf_set_byte(b, 4543, 73) + buf_set_byte(b, 4544, 67) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_26(b:int) -> int =
  let z0 = buf_set_byte(b, 4552, 66) + buf_set_byte(b, 4553, 65) + buf_set_byte(b, 4554, 68) + buf_set_byte(b, 4555, 95) + buf_set_byte(b, 4556, 86) + buf_set_byte(b, 4557, 69) + buf_set_byte(b, 4558, 82) + buf_set_byte(b, 4559, 83) + buf_set_byte(b, 4560, 73) + buf_set_byte(b, 4561, 79) + buf_set_byte(b, 4562, 78) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_27(b:int) -> int =
  let z0 = buf_set_byte(b, 4568, 66) + buf_set_byte(b, 4569, 65) + buf_set_byte(b, 4570, 68) + buf_set_byte(b, 4571, 95) + buf_set_byte(b, 4572, 70) + buf_set_byte(b, 4573, 76) + buf_set_byte(b, 4574, 65) + buf_set_byte(b, 4575, 71) + buf_set_byte(b, 4576, 83) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_28(b:int) -> int =
  let z0 = buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 66) + buf_set_byte(b, 4586, 73) + buf_set_byte(b, 4587, 95) + buf_set_byte(b, 4588, 69) + buf_set_byte(b, 4589, 80) + buf_set_byte(b, 4590, 79) + buf_set_byte(b, 4591, 67) + buf_set_byte(b, 4592, 72) + buf_set_byte(b, 4593, 95) + buf_set_byte(b, 4594, 77) + buf_set_byte(b, 4595, 73) + buf_set_byte(b, 4596, 83) + buf_set_byte(b, 4597, 77) + buf_set_byte(b, 4598, 65) + buf_set_byte(b, 4599, 84) in
  let z16 = buf_set_byte(b, 4600, 67) + buf_set_byte(b, 4601, 72) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_29(b:int) -> int =
  let z0 = buf_set_byte(b, 4608, 80) + buf_set_byte(b, 4609, 65) + buf_set_byte(b, 4610, 89) + buf_set_byte(b, 4611, 76) + buf_set_byte(b, 4612, 79) + buf_set_byte(b, 4613, 65) + buf_set_byte(b, 4614, 68) + buf_set_byte(b, 4615, 95) + buf_set_byte(b, 4616, 79) + buf_set_byte(b, 4617, 86) + buf_set_byte(b, 4618, 69) + buf_set_byte(b, 4619, 82) + buf_set_byte(b, 4620, 70) + buf_set_byte(b, 4621, 76) + buf_set_byte(b, 4622, 79) + buf_set_byte(b, 4623, 87) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_30(b:int) -> int =
  let z0 = buf_set_byte(b, 4632, 83) + buf_set_byte(b, 4633, 73) + buf_set_byte(b, 4634, 90) + buf_set_byte(b, 4635, 69) + buf_set_byte(b, 4636, 95) + buf_set_byte(b, 4637, 77) + buf_set_byte(b, 4638, 73) + buf_set_byte(b, 4639, 83) + buf_set_byte(b, 4640, 77) + buf_set_byte(b, 4641, 65) + buf_set_byte(b, 4642, 84) + buf_set_byte(b, 4643, 67) + buf_set_byte(b, 4644, 72) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_31(b:int) -> int =
  let z0 = buf_set_byte(b, 4648, 82) + buf_set_byte(b, 4649, 69) + buf_set_byte(b, 4650, 76) + buf_set_byte(b, 4651, 79) + buf_set_byte(b, 4652, 67) + buf_set_byte(b, 4653, 95) + buf_set_byte(b, 4654, 77) + buf_set_byte(b, 4655, 73) + buf_set_byte(b, 4656, 83) + buf_set_byte(b, 4657, 65) + buf_set_byte(b, 4658, 76) + buf_set_byte(b, 4659, 73) + buf_set_byte(b, 4660, 71) + buf_set_byte(b, 4661, 78) + buf_set_byte(b, 4662, 69) + buf_set_byte(b, 4663, 68) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_32(b:int) -> int =
  let z0 = buf_set_byte(b, 4672, 82) + buf_set_byte(b, 4673, 69) + buf_set_byte(b, 4674, 76) + buf_set_byte(b, 4675, 79) + buf_set_byte(b, 4676, 67) + buf_set_byte(b, 4677, 95) + buf_set_byte(b, 4678, 70) + buf_set_byte(b, 4679, 76) + buf_set_byte(b, 4680, 65) + buf_set_byte(b, 4681, 71) + buf_set_byte(b, 4682, 95) + buf_set_byte(b, 4683, 77) + buf_set_byte(b, 4684, 73) + buf_set_byte(b, 4685, 83) + buf_set_byte(b, 4686, 83) + buf_set_byte(b, 4687, 73) in
  let z16 = buf_set_byte(b, 4688, 78) + buf_set_byte(b, 4689, 71) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_33(b:int) -> int =
  let z0 = buf_set_byte(b, 4696, 82) + buf_set_byte(b, 4697, 69) + buf_set_byte(b, 4698, 76) + buf_set_byte(b, 4699, 79) + buf_set_byte(b, 4700, 67) + buf_set_byte(b, 4701, 95) + buf_set_byte(b, 4702, 70) + buf_set_byte(b, 4703, 76) + buf_set_byte(b, 4704, 65) + buf_set_byte(b, 4705, 71) + buf_set_byte(b, 4706, 95) + buf_set_byte(b, 4707, 83) + buf_set_byte(b, 4708, 80) + buf_set_byte(b, 4709, 85) + buf_set_byte(b, 4710, 82) + buf_set_byte(b, 4711, 73) in
  let z16 = buf_set_byte(b, 4712, 79) + buf_set_byte(b, 4713, 85) + buf_set_byte(b, 4714, 83) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_34(b:int) -> int =
  let z0 = buf_set_byte(b, 4720, 80) + buf_set_byte(b, 4721, 65) + buf_set_byte(b, 4722, 89) + buf_set_byte(b, 4723, 76) + buf_set_byte(b, 4724, 79) + buf_set_byte(b, 4725, 65) + buf_set_byte(b, 4726, 68) + buf_set_byte(b, 4727, 95) + buf_set_byte(b, 4728, 83) + buf_set_byte(b, 4729, 72) + buf_set_byte(b, 4730, 65) + buf_set_byte(b, 4731, 50) + buf_set_byte(b, 4732, 53) + buf_set_byte(b, 4733, 54) + buf_set_byte(b, 4734, 95) + buf_set_byte(b, 4735, 77) in
  let z16 = buf_set_byte(b, 4736, 73) + buf_set_byte(b, 4737, 83) + buf_set_byte(b, 4738, 77) + buf_set_byte(b, 4739, 65) + buf_set_byte(b, 4740, 84) + buf_set_byte(b, 4741, 67) + buf_set_byte(b, 4742, 72) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_35(b:int) -> int =
  let z0 = buf_set_byte(b, 4744, 68) + buf_set_byte(b, 4745, 85) + buf_set_byte(b, 4746, 80) + buf_set_byte(b, 4747, 76) + buf_set_byte(b, 4748, 73) + buf_set_byte(b, 4749, 67) + buf_set_byte(b, 4750, 65) + buf_set_byte(b, 4751, 84) + buf_set_byte(b, 4752, 69) + buf_set_byte(b, 4753, 95) + buf_set_byte(b, 4754, 70) + buf_set_byte(b, 4755, 78) + buf_set_byte(b, 4756, 95) + buf_set_byte(b, 4757, 73) + buf_set_byte(b, 4758, 68) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_36(b:int) -> int =
  let z0 = buf_set_byte(b, 4760, 79) + buf_set_byte(b, 4761, 85) + buf_set_byte(b, 4762, 84) + buf_set_byte(b, 4763, 95) + buf_set_byte(b, 4764, 67) + buf_set_byte(b, 4765, 79) + buf_set_byte(b, 4766, 68) + buf_set_byte(b, 4767, 69) + buf_set_byte(b, 4768, 95) + buf_set_byte(b, 4769, 79) + buf_set_byte(b, 4770, 86) + buf_set_byte(b, 4771, 69) + buf_set_byte(b, 4772, 82) + buf_set_byte(b, 4773, 70) + buf_set_byte(b, 4774, 76) + buf_set_byte(b, 4775, 79) in
  let z16 = buf_set_byte(b, 4776, 87) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_37(b:int) -> int =
  let z0 = buf_set_byte(b, 4784, 79) + buf_set_byte(b, 4785, 85) + buf_set_byte(b, 4786, 84) + buf_set_byte(b, 4787, 95) + buf_set_byte(b, 4788, 67) + buf_set_byte(b, 4789, 79) + buf_set_byte(b, 4790, 78) + buf_set_byte(b, 4791, 83) + buf_set_byte(b, 4792, 84) + buf_set_byte(b, 4793, 95) + buf_set_byte(b, 4794, 79) + buf_set_byte(b, 4795, 86) + buf_set_byte(b, 4796, 69) + buf_set_byte(b, 4797, 82) + buf_set_byte(b, 4798, 70) + buf_set_byte(b, 4799, 76) in
  let z16 = buf_set_byte(b, 4800, 79) + buf_set_byte(b, 4801, 87) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_38(b:int) -> int =
  let z0 = buf_set_byte(b, 4808, 84) + buf_set_byte(b, 4809, 79) + buf_set_byte(b, 4810, 79) + buf_set_byte(b, 4811, 95) + buf_set_byte(b, 4812, 77) + buf_set_byte(b, 4813, 65) + buf_set_byte(b, 4814, 78) + buf_set_byte(b, 4815, 89) + buf_set_byte(b, 4816, 95) + buf_set_byte(b, 4817, 82) + buf_set_byte(b, 4818, 69) + buf_set_byte(b, 4819, 76) + buf_set_byte(b, 4820, 79) + buf_set_byte(b, 4821, 67) + buf_set_byte(b, 4822, 83) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_39(b:int) -> int =
  let z0 = buf_set_byte(b, 4824, 82) + buf_set_byte(b, 4825, 69) + buf_set_byte(b, 4826, 76) + buf_set_byte(b, 4827, 79) + buf_set_byte(b, 4828, 67) + buf_set_byte(b, 4829, 95) + buf_set_byte(b, 4830, 82) + buf_set_byte(b, 4831, 69) + buf_set_byte(b, 4832, 83) + buf_set_byte(b, 4833, 69) + buf_set_byte(b, 4834, 82) + buf_set_byte(b, 4835, 86) + buf_set_byte(b, 4836, 69) + buf_set_byte(b, 4837, 68) + buf_set_byte(b, 4838, 95) + buf_set_byte(b, 4839, 78) in
  let z16 = buf_set_byte(b, 4840, 79) + buf_set_byte(b, 4841, 78) + buf_set_byte(b, 4842, 90) + buf_set_byte(b, 4843, 69) + buf_set_byte(b, 4844, 82) + buf_set_byte(b, 4845, 79) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_40(b:int) -> int =
  let z0 = buf_set_byte(b, 4848, 85) + buf_set_byte(b, 4849, 78) + buf_set_byte(b, 4850, 82) + buf_set_byte(b, 4851, 69) + buf_set_byte(b, 4852, 83) + buf_set_byte(b, 4853, 79) + buf_set_byte(b, 4854, 76) + buf_set_byte(b, 4855, 86) + buf_set_byte(b, 4856, 69) + buf_set_byte(b, 4857, 68) + buf_set_byte(b, 4858, 95) + buf_set_byte(b, 4859, 83) + buf_set_byte(b, 4860, 89) + buf_set_byte(b, 4861, 77) + buf_set_byte(b, 4862, 66) + buf_set_byte(b, 4863, 79) in
  let z16 = buf_set_byte(b, 4864, 76) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_41(b:int) -> int =
  let z0 = buf_set_byte(b, 4872, 82) + buf_set_byte(b, 4873, 69) + buf_set_byte(b, 4874, 76) + buf_set_byte(b, 4875, 79) + buf_set_byte(b, 4876, 67) + buf_set_byte(b, 4877, 95) + buf_set_byte(b, 4878, 79) + buf_set_byte(b, 4879, 79) + buf_set_byte(b, 4880, 66) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_42(b:int) -> int =
  let z0 = buf_set_byte(b, 4888, 82) + buf_set_byte(b, 4889, 69) + buf_set_byte(b, 4890, 76) + buf_set_byte(b, 4891, 79) + buf_set_byte(b, 4892, 67) + buf_set_byte(b, 4893, 95) + buf_set_byte(b, 4894, 68) + buf_set_byte(b, 4895, 73) + buf_set_byte(b, 4896, 83) + buf_set_byte(b, 4897, 80) + buf_set_byte(b, 4898, 95) + buf_set_byte(b, 4899, 79) + buf_set_byte(b, 4900, 86) + buf_set_byte(b, 4901, 69) + buf_set_byte(b, 4902, 82) + buf_set_byte(b, 4903, 70) in
  let z16 = buf_set_byte(b, 4904, 76) + buf_set_byte(b, 4905, 79) + buf_set_byte(b, 4906, 87) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_43(b:int) -> int =
  let z0 = buf_set_byte(b, 4912, 82) + buf_set_byte(b, 4913, 69) + buf_set_byte(b, 4914, 76) + buf_set_byte(b, 4915, 79) + buf_set_byte(b, 4916, 67) + buf_set_byte(b, 4917, 95) + buf_set_byte(b, 4918, 66) + buf_set_byte(b, 4919, 65) + buf_set_byte(b, 4920, 68) + buf_set_byte(b, 4921, 95) + buf_set_byte(b, 4922, 75) + buf_set_byte(b, 4923, 73) + buf_set_byte(b, 4924, 78) + buf_set_byte(b, 4925, 68) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_44(b:int) -> int =
  let z0 = buf_set_byte(b, 4928, 79) + buf_set_byte(b, 4929, 85) + buf_set_byte(b, 4930, 84) + buf_set_byte(b, 4931, 95) + buf_set_byte(b, 4932, 79) + buf_set_byte(b, 4933, 80) + buf_set_byte(b, 4934, 69) + buf_set_byte(b, 4935, 78) + buf_set_byte(b, 4936, 95) + buf_set_byte(b, 4937, 79) + buf_set_byte(b, 4938, 82) + buf_set_byte(b, 4939, 95) + buf_set_byte(b, 4940, 83) + buf_set_byte(b, 4941, 89) + buf_set_byte(b, 4942, 77) + buf_set_byte(b, 4943, 76) in
  let z16 = buf_set_byte(b, 4944, 73) + buf_set_byte(b, 4945, 78) + buf_set_byte(b, 4946, 75) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_45(b:int) -> int =
  let z0 = buf_set_byte(b, 4952, 79) + buf_set_byte(b, 4953, 85) + buf_set_byte(b, 4954, 84) + buf_set_byte(b, 4955, 95) + buf_set_byte(b, 4956, 87) + buf_set_byte(b, 4957, 82) + buf_set_byte(b, 4958, 73) + buf_set_byte(b, 4959, 84) + buf_set_byte(b, 4960, 69) + buf_set_byte(b, 4961, 95) + buf_set_byte(b, 4962, 70) + buf_set_byte(b, 4963, 65) + buf_set_byte(b, 4964, 73) + buf_set_byte(b, 4965, 76) + buf_set_byte(b, 4966, 69) + buf_set_byte(b, 4967, 68) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_all_lits(b0:int) -> int =
  init_l_45(init_l_44(init_l_43(init_l_42(init_l_41(init_l_40(init_l_39(init_l_38(init_l_37(init_l_36(init_l_35(init_l_34(init_l_33(init_l_32(init_l_31(init_l_30(init_l_29(init_l_28(init_l_27(init_l_26(init_l_25(init_l_24(init_l_23(init_l_22(init_l_21(init_l_20(init_l_19(init_l_18(init_l_17(init_l_16(init_l_15(init_l_14(init_l_13(init_l_12(init_l_11(init_l_10(init_l_9(init_l_8(init_l_7(init_l_6(init_l_5(init_l_4(init_l_3(init_l_2(init_l_1(init_l_0(b0))))))))))))))))))))))))))))))))))))))))))))));


effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 1800) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1856) + i) != buf_byte(b, rd64(b, 1864) + i) ? wr64(b, 1848, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn buf_eq(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1848, 1) + wr64(b, 1856, a_off) + wr64(b, 1864, b_off) in
  let b1 = z != 999999999 ? iterate(eq_step, n, b) : b in
  rd64(b1, 1848);

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1896) + i, buf_byte(b, rd64(b, 1888) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst_off:int, src_off:int, n:int) -> int =
  n == 0 ? b : (
    let z = wr64(b, 1888, src_off) + wr64(b, 1896, dst_off) in
    z != 999999999 ? iterate(memcpy_step, n, b) : b
  );

effect(mmap)
fn dec_digit_step(b:int, _i:int) -> int =
  rd64(b, 2008) != 0 ? b : (
    let v = rd64(b, 2000) in
    let n = rd64(b, 2016) in
    let z = buf_set_byte(b, 2200 + n, 48 + (v % 10)) + wr64(b, 2016, n + 1) + wr64(b, 2000, v / 10) +
            (v / 10 == 0 ? wr64(b, 2008, 1) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap, write)
fn dec_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 2016) in
  let w = sys_write(1, b + 2200 + (n - 1 - i), 1) in
  w != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_dec(b:int, v:int) -> int =
  let z = wr64(b, 2000, v) + wr64(b, 2008, 0) + wr64(b, 2016, 0) in
  let b1 = z != 999999999 ? iterate(dec_digit_step, 20, b) : b in
  iterate(dec_emit_step, rd64(b1, 2016), b1);

effect(mmap, write)
fn fail_msg(b:int, roff:int, rlen:int, exit_code:int) -> int =
  let w0 = sys_write(2, b + 4104, 4) in
  let w1 = w0 != 999999999 ? sys_write(2, b + roff, rlen) : 0 in
  let w2 = w1 != 999999999 ? sys_write(2, b + 4112, 1) : 0 in
  w2 != 999999999 ? exit_code : exit_code;

// parse_u64_strict(b, off) -> 1832 (val), 1840 (ok)
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 2240) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 2248) + i) in
    c == 0 ? (wr64(b, 2240, 1) != 999999999 ? b : b) :
    (c < 48 || c > 57) ? (let z = wr64(b, 1840, 0) + wr64(b, 2240, 1) in z != 999999999 ? b : b) : (
      let v = rd64(b, 1832) in
      let d = c - 48 in
      (v > 922337203685477580 || (v == 922337203685477580 && d > 7)) ?
        (let z = wr64(b, 1840, 0) + wr64(b, 2240, 1) in z != 999999999 ? b : b) :
        (wr64(b, 1832, v * 10 + d) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn parse_u64_strict(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (wr64(b, 1840, 0) != 999999999 ? b : b) : (
    let z = wr64(b, 1832, 0) + wr64(b, 1840, 1) + wr64(b, 2240, 0) + wr64(b, 2248, off) in
    z != 999999999 ? iterate(parse_u64_step, 64, b) : b
  );

// read_regular_nofollow: 2256 fd, 2264 dst, 2272 size, 2280 total, 2288 done
effect(mmap, read)
fn read_fd_step(b:int, _i:int) -> int =
  rd64(b, 2288) != 0 ? b : (
    let tot = rd64(b, 2280) in
    let sz = rd64(b, 2272) in
    tot >= sz ? (let z = wr64(b, 1872, tot) + wr64(b, 1880, 0) + wr64(b, 2288, 1) in z != 999999999 ? b : b) : (
      let n = sys_read(rd64(b, 2256), b + rd64(b, 2264) + tot, sz - tot) in
      n <= 0 ? (let z = wr64(b, 1880, -15) + wr64(b, 2288, 1) in z != 999999999 ? b : b) :
      (wr64(b, 2280, tot + n) != 999999999 ? b : b)
    )
  );

effect(mmap, openat, fstat, read, close)
fn read_regular_nofollow(b:int, path_off:int, dst_off:int, min_b:int, max_b:int) -> int =
  let fd = sys_openat(-100, b + path_off, 655360, 0) in
  fd < 0 ? (wr64(b, 1880, -10) != 999999999 ? b : b) : (
    let sr = sys_fstat(fd, b + 2048) in
    sr < 0 ? (
      let c = sys_close(fd) in
      let z = c != 999999999 ? wr64(b, 1880, -11) : 0 in
      z != 999999999 ? b : b
    ) : (
      let mode = rd32(b, 2048 + 24) in
      (mode & 61440) != 32768 ? (
        let c = sys_close(fd) in
        let z = c != 999999999 ? wr64(b, 1880, -12) : 0 in
        z != 999999999 ? b : b
      ) : (
        let sz = rd64(b, 2048 + 48) in
        sz < min_b ? (
          let c = sys_close(fd) in
          let z = c != 999999999 ? wr64(b, 1880, -13) : 0 in
          z != 999999999 ? b : b
        ) :
        sz > max_b ? (
          let c = sys_close(fd) in
          let z = c != 999999999 ? wr64(b, 1880, -14) : 0 in
          z != 999999999 ? b : b
        ) : (
          let z = wr64(b, 2256, fd) + wr64(b, 2264, dst_off) + wr64(b, 2272, sz) + wr64(b, 2280, 0) + wr64(b, 2288, 0) in
          let b1 = z != 999999999 ? iterate(read_fd_step, 1024, b) : b in
          let c = sys_close(fd) in
          c != 999999999 ? b1 : b1
        )
      )
    )
  );

// find_chunk: 2296 target_fn_id, 2304 found_idx
effect(mmap)
fn find_chunk_step(b:int, i:int) -> int =
  rd64(b, 2304) >= 0 ? b : (
    rd64(b, 131072 + i * 64) == rd64(b, 2296) ? (wr64(b, 2304, i) != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_chunk_by_id(b:int, count:int, fn_id:int) -> int =
  let z = wr64(b, 2296, fn_id) + wr64(b, 2304, -1) in
  let b1 = z != 999999999 ? iterate(find_chunk_step, count, b) : b in
  rd64(b1, 2304);

effect(mmap)
fn set_p1_err(b:int, code:int, roff:int, rlen:int) -> int =
  let z = wr64(b, 1976, code) + wr64(b, 1984, roff) + wr64(b, 1992, rlen) in
  z != 999999999 ? b : b;

effect(mmap)
fn set_p2_err(b:int, code:int, roff:int, rlen:int) -> int =
  let z = wr64(b, 2312, code) + wr64(b, 2320, roff) + wr64(b, 2328, rlen) in
  z != 999999999 ? b : b;

// load_relocs: 2336 rbase, 2344 cidx
effect(mmap)
fn load_reloc_step(b:int, r:int) -> int =
  rd64(b, 1976) != 0 ? b : (
    let rc = rd64(b, 1928) in
    rc >= 4096 ? set_p1_err(b, 43, 4808, 15) : (
      let rp = rd64(b, 2336) + r * 16 in
      let dst = 147456 + rc * 48 in
      let z =
        wr64(b, dst + 0, rd64(b, 2344)) +
        wr64(b, dst + 8, rd32(b, rp + 0)) +
        wr64(b, dst + 16, rd16(b, rp + 4)) +
        wr64(b, dst + 24, rd16(b, rp + 6)) +
        wr64(b, dst + 32, rd32(b, rp + 8)) +
        wr64(b, dst + 40, rdi32(b, rp + 12)) +
        wr64(b, 1928, rc + 1) in
      z != 999999999 ? b : b
    )
  );

// manifest scanners: 2352 p, 2360 done
effect(mmap)
fn skip_ws_step(b:int, _i:int) -> int =
  rd64(b, 2360) != 0 ? b : (
    let p = rd64(b, 2352) in
    let msz = rd64(b, 1960) in
    p >= msz ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (
      let c = buf_byte(b, 16384 + p) in
      (c == 32 || c == 9 || c == 13 || c == 10) ? (wr64(b, 2352, p + 1) != 999999999 ? b : b) : (wr64(b, 2360, 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn skip_line_step(b:int, _i:int) -> int =
  rd64(b, 2360) != 0 ? b : (
    let p = rd64(b, 2352) in
    let msz = rd64(b, 1960) in
    p >= msz ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (
      buf_byte(b, 16384 + p) == 10 ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (wr64(b, 2352, p + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn find_eol_step(b:int, _i:int) -> int =
  rd64(b, 2360) != 0 ? b : (
    let p = rd64(b, 2352) in
    let msz = rd64(b, 1960) in
    p >= msz ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (
      let c = buf_byte(b, 16384 + p) in
      (c == 10 || c == 13) ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (wr64(b, 2352, p + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn trim_eol_step(b:int, _i:int) -> int =
  rd64(b, 2360) != 0 ? b : (
    let le = rd64(b, 2352) in
    let ls = rd64(b, 2368) in
    le <= ls ? (wr64(b, 2360, 1) != 999999999 ? b : b) : (
      let c = buf_byte(b, 16384 + le - 1) in
      (c == 32 || c == 9) ? (wr64(b, 2352, le - 1) != 999999999 ? b : b) : (wr64(b, 2360, 1) != 999999999 ? b : b)
    )
  );

effect(mmap, openat, fstat, read, close)
fn pass1_step(b:int, _i:int) -> int =
  (rd64(b, 1976) != 0 || rd64(b, 1968) >= rd64(b, 1960)) ? b : (
    let msz = rd64(b, 1960) in
    let zw = wr64(b, 2352, rd64(b, 1968)) + wr64(b, 2360, 0) in
    let bw = zw != 999999999 ? iterate(skip_ws_step, msz - rd64(b, 1968), b) : b in
    let p0 = rd64(bw, 2352) in
    p0 >= msz ? (wr64(bw, 1968, p0) != 999999999 ? bw : bw) : (
      buf_byte(bw, 16384 + p0) == 35 ? (
        let zc = wr64(bw, 2352, p0) + wr64(bw, 2360, 0) in
        let bc = zc != 999999999 ? iterate(skip_line_step, msz - p0, bw) : bw in
        wr64(bc, 1968, rd64(bc, 2352)) != 999999999 ? bc : bc
      ) : (
        let ze = wr64(bw, 2352, p0) + wr64(bw, 2360, 0) in
        let be = ze != 999999999 ? iterate(find_eol_step, msz - p0, bw) : bw in
        let p1 = rd64(be, 2352) in
        let zt = wr64(be, 2352, p1) + wr64(be, 2368, p0) + wr64(be, 2360, 0) in
        let bt = zt != 999999999 ? iterate(trim_eol_step, p1 - p0, be) : be in
        let le = rd64(bt, 2352) in
        let z0 = buf_set_byte(bt, 16384 + le, 0) + wr64(bt, 1968, p1 < msz ? (p1 + 1) : p1) in
        let b0 = z0 != 999999999 ? bt : bt in
        let cc = rd64(b0, 1920) in
        cc >= 256 ? set_p1_err(b0, 16, 4400, 15) : (
          let b1 = read_regular_nofollow(b0, 16384 + p0, 393216, 160, 4194304) in
          let crc = rd64(b1, 1880) in
          crc == -10 ? set_p1_err(b1, 10, 4416, 21) :
          crc == -12 ? set_p1_err(b1, 12, 4440, 17) :
          crc == -13 ? set_p1_err(b1, 13, 4464, 22) :
          crc == -14 ? set_p1_err(b1, 14, 4488, 23) :
          crc != 0 ? set_p1_err(b1, 15, 4512, 17) : (
            let csize = rd64(b1, 1872) in
            let h = 393216 in
            (buf_byte(b1, h) != 71 || buf_byte(b1, h + 1) != 83 || buf_byte(b1, h + 2) != 79 || buf_byte(b1, h + 3) != 49) ?
              set_p1_err(b1, 20, 4536, 9) :
            rd16(b1, h + 4) != 1 ? set_p1_err(b1, 21, 4552, 11) : (
              let flags = rd16(b1, h + 6) in
              (flags & (65535 ^ 7)) != 0 ? set_p1_err(b1, 22, 4568, 9) :
              rd32(b1, h + 8) != rd64(b1, 1904) ? set_p1_err(b1, 23, 4584, 18) : (
                let fn_id = rd32(b1, h + 12) in
                let code_len = rd32(b1, h + 144) in
                let reloc_len = rd32(b1, h + 148) in
                let const_len = rd32(b1, h + 152) in
                let payload_len = code_len + reloc_len + const_len in
                payload_len > (4194304 - 160) ? set_p1_err(b1, 24, 4608, 16) :
                (160 + payload_len) != csize ? set_p1_err(b1, 25, 4632, 13) :
                (reloc_len % 16) != 0 ? set_p1_err(b1, 26, 4648, 16) :
                (reloc_len > 0 && (flags & 1) == 0) ? set_p1_err(b1, 27, 4672, 18) :
                (reloc_len == 0 && (flags & 1) != 0) ? set_p1_err(b1, 28, 4696, 19) : (
                  let b2 = sha256_buf_hex(b1, h + 160, payload_len) in
                  buf_eq(b2, 1600, h + 112, 32) == 0 ? set_p1_err(b2, 40, 4720, 23) :
                  find_chunk_by_id(b2, cc, fn_id) >= 0 ? set_p1_err(b2, 33, 4744, 15) : (
                    let tc = rd64(b2, 1936) in
                    let tcon = rd64(b2, 1944) in
                    tc + code_len > 2097152 ? set_p1_err(b2, 41, 4760, 17) :
                    tcon + const_len > 2097152 ? set_p1_err(b2, 42, 4784, 18) : (
                      let cdst = 131072 + cc * 64 in
                      let z1 =
                        wr64(b2, cdst + 0, fn_id) +
                        wr64(b2, cdst + 8, tc) +
                        wr64(b2, cdst + 16, code_len) +
                        wr64(b2, cdst + 24, tcon) +
                        wr64(b2, cdst + 32, const_len) +
                        wr64(b2, cdst + 40, flags) +
                        (((flags & 2) != 0 && rd64(b2, 1952) == 0) ? wr64(b2, 1952, fn_id) : 0) in
                      let b3 = z1 != 999999999 ? memcpy_buf(b2, 4587552 + tc, h + 160, code_len) : b2 in
                      let rbase = h + 160 + code_len in
                      let nrel = reloc_len / 16 in
                      let zr = wr64(b3, 2336, rbase) + wr64(b3, 2344, cc) in
                      let b4 = (zr != 999999999 && nrel > 0) ? iterate(load_reloc_step, nrel, b3) : b3 in
                      rd64(b4, 1976) != 0 ? b4 : (
                        let b5 = memcpy_buf(b4, 6684704 + tcon, rbase + reloc_len, const_len) in
                        let z2 = wr64(b5, 1936, tc + code_len) + wr64(b5, 1944, tcon + const_len) + wr64(b5, 1920, cc + 1) in
                        z2 != 999999999 ? b5 : b5
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn pass2_step(b:int, i:int) -> int =
  rd64(b, 2312) != 0 ? b : (
    let cc = rd64(b, 1920) in
    let total_code = rd64(b, 1936) in
    let base_vaddr = rd64(b, 1912) in
    let ri = 147456 + i * 48 in
    let cidx = rd64(b, ri + 0) in
    let patch_off = rd64(b, ri + 8) in
    let kind = rd64(b, ri + 16) in
    let reserved = rd64(b, ri + 24) in
    let target_id = rd64(b, ri + 32) in
    let addend = rd64(b, ri + 40) in
    reserved != 0 ? set_p2_err(b, 30, 4824, 22) : (
      let tidx = find_chunk_by_id(b, cc, target_id) in
      tidx < 0 ? set_p2_err(b, 34, 4848, 17) : (
        let src = 131072 + cidx * 64 in
        let tgt = 131072 + tidx * 64 in
        let src_code_off = rd64(b, src + 8) in
        let src_code_len = rd64(b, src + 16) in
        let tgt_code_off = rd64(b, tgt + 8) in
        let tgt_const_off = rd64(b, tgt + 24) in
        let site_off = src_code_off + patch_off in
        kind == 1 ? (
          patch_off + 4 > src_code_len ? set_p2_err(b, 31, 4872, 9) : (
            let disp = tgt_code_off + addend - (site_off + 4) in
            (disp < -2147483648 || disp > 2147483647) ? set_p2_err(b, 35, 4888, 19) :
            (wr32(b, 4587552 + site_off, disp & 4294967295) != 999999999 ? b : b)
          )
        ) :
        kind == 2 ? (
          patch_off + 4 > src_code_len ? set_p2_err(b, 31, 4872, 9) : (
            let disp = (total_code + tgt_const_off) + addend - (site_off + 4) in
            (disp < -2147483648 || disp > 2147483647) ? set_p2_err(b, 35, 4888, 19) :
            (wr32(b, 4587552 + site_off, disp & 4294967295) != 999999999 ? b : b)
          )
        ) :
        kind == 3 ? (
          patch_off + 8 > src_code_len ? set_p2_err(b, 31, 4872, 9) : (
            let addr = base_vaddr + tgt_code_off + addend in
            wr64(b, 4587552 + site_off, addr) != 999999999 ? b : b
          )
        ) :
        set_p2_err(b, 32, 4912, 14)
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn cmd_link(b:int, has_base:int) -> int =
  let b1 = parse_u64_strict(b, 11264) in
  (rd64(b1, 1840) == 0 || rd64(b1, 1832) > 4294967295) ? fail_msg(b1, 4224, 13, 2) : (
    let epoch = rd64(b1, 1832) in
    let b2 = has_base == 1 ? parse_u64_strict(b1, 12288) : (wr64(b1, 1840, 1) != 999999999 ? b1 : b1) in
    (has_base == 1 && rd64(b2, 1840) == 0) ? fail_msg(b2, 4240, 12, 2) : (
      let base_vaddr = has_base == 1 ? rd64(b2, 1832) : 4194304 in
      let b3 = read_regular_nofollow(b2, 9216, 16384, 1, 65536) in
      let mrc = rd64(b3, 1880) in
      mrc == -10 ? fail_msg(b3, 4256, 24, 10) :
      mrc == -12 ? fail_msg(b3, 4288, 20, 12) :
      mrc == -13 ? fail_msg(b3, 4312, 14, 13) :
      mrc == -14 ? fail_msg(b3, 4328, 18, 14) :
      mrc != 0 ? fail_msg(b3, 4352, 20, 15) : (
        let msz = rd64(b3, 1872) in
        let z0 = buf_set_byte(b3, 16384 + msz, 0) + wr64(b3, 1904, epoch) + wr64(b3, 1912, base_vaddr) +
                 wr64(b3, 1920, 0) + wr64(b3, 1928, 0) + wr64(b3, 1936, 0) + wr64(b3, 1944, 0) +
                 wr64(b3, 1952, 0) + wr64(b3, 1960, msz) + wr64(b3, 1968, 0) +
                 wr64(b3, 1976, 0) + wr64(b3, 2312, 0) in
        let b4 = z0 != 999999999 ? iterate(pass1_step, msz, b3) : b3 in
        let p1e = rd64(b4, 1976) in
        p1e != 0 ? fail_msg(b4, rd64(b4, 1984), rd64(b4, 1992), p1e) : (
          let cc = rd64(b4, 1920) in
          cc == 0 ? fail_msg(b4, 4376, 18, 13) : (
            let nrel = rd64(b4, 1928) in
            let tc = rd64(b4, 1936) in
            let tcon = rd64(b4, 1944) in
            let entry = rd64(b4, 1952) in
            let b5 = nrel > 0 ? iterate(pass2_step, nrel, b4) : b4 in
            let p2e = rd64(b5, 2312) in
            p2e != 0 ? fail_msg(b5, rd64(b5, 2320), rd64(b5, 2328), p2e) : (
              let zh =
                buf_set_byte(b5, 4587520, 71) + buf_set_byte(b5, 4587521, 83) +
                buf_set_byte(b5, 4587522, 76) + buf_set_byte(b5, 4587523, 49) +
                wr32(b5, 4587520 + 4, 1) +
                wr32(b5, 4587520 + 8, epoch) +
                wr32(b5, 4587520 + 12, cc) +
                wr32(b5, 4587520 + 16, tc) +
                wr32(b5, 4587520 + 20, tcon) +
                wr32(b5, 4587520 + 24, nrel) +
                wr32(b5, 4587520 + 28, entry) in
              let total_out = 32 + tc + tcon in
              let b6 = zh != 999999999 ? memcpy_buf(b5, 8781856, 4587520, 32) : b5 in
              let b7 = memcpy_buf(b6, 8781856 + 32, 4587552, tc) in
              let b8 = memcpy_buf(b7, 8781856 + 32 + tc, 6684704, tcon) in
              let b9 = sha256_buf_hex(b8, 8781856, total_out) in
              let ofd = sys_openat(-100, b9 + 10240, 655937, 420) in
              ofd < 0 ? fail_msg(b9, 4928, 19, 50) : (
                let wr = sys_write(ofd, b9 + 8781856, total_out) in
                let cl = wr != 999999999 ? sys_close(ofd) : 0 in
                (cl != 999999999 && wr < 0) ? fail_msg(b9, 4952, 16, 51) : (
                  let w0 = cl != 999999999 ? sys_write(1, b9 + 4120, 10) : 0 in
                  let bc = w0 != 999999999 ? write_u64_dec(b9, cc) : b9 in
                  let w2 = sys_write(1, bc + 4136, 6) in
                  let btc = w2 != 999999999 ? write_u64_dec(bc, tc) : bc in
                  let w4 = sys_write(1, btc + 4144, 7) in
                  let btcon = w4 != 999999999 ? write_u64_dec(btc, tcon) : btc in
                  let w6 = sys_write(1, btcon + 4152, 8) in
                  let bnr = w6 != 999999999 ? write_u64_dec(btcon, nrel) : btcon in
                  let w8 = sys_write(1, bnr + 4168, 8) in
                  let w9 = w8 != 999999999 ? sys_write(1, bnr + 1664, 64) : 0 in
                  let w10 = w9 != 999999999 ? sys_write(1, bnr + 4184, 7) : 0 in
                  let btot = w10 != 999999999 ? write_u64_dec(bnr, total_out) : bnr in
                  let w12 = sys_write(1, btot + 4112, 1) in
                  w12 != 999999999 ? 0 : 0
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(16777216) in
  let b = init_all_lits(b0) in
  let argc = cli_argc() in
  (argc != 5 && argc != 6) ? sys_exit(fail_msg(b, 4192, 10, 2)) : (
    let b1 = copy_argv_z(b, 1, 8192, 64) in
    let ml = rd64(b1, 1808) in
    (ml == 4 && buf_eq(b1, 8192, 4096, 4) == 1) ? (
      let b2 = copy_argv_z(b1, 2, 9216, 1023) in
      let b3 = copy_argv_z(b2, 3, 10240, 1023) in
      let b4 = copy_argv_z(b3, 4, 11264, 64) in
      let b5 = argc == 6 ? copy_argv_z(b4, 5, 12288, 64) : b4 in
      sys_exit(cmd_link(b5, argc == 6 ? 1 : 0))
    ) :
    sys_exit(fail_msg(b1, 4208, 12, 2))
  );
