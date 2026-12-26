// Pure-GS zero-libc greenchat_finance_core.gs (exact 128-bit integer math).
// 19 financial commands + --selftest + --verify <SHA256SUMS>.
// Zero recursion, zero forward references, zero libc.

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
  buf_byte(b, off + 0) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32) | (buf_byte(b, off + 5) << 40) | (buf_byte(b, off + 6) << 48) | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  (buf_byte(b, off + 0) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24)) & 4294967295;

effect(mmap)
fn rd32be(b:int, off:int) -> int =
  ((buf_byte(b, off + 0) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3)) & 4294967295;

effect(mmap)
fn wr32be(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, (v >> 24) & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let _c3 = buf_set_byte(b, off + 3, v & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn init_l_0(b:int) -> int =
  let _s0 = buf_set_byte(b, 4096, 85) in
  let _s1 = buf_set_byte(b, 4097, 83) in
  let _s2 = buf_set_byte(b, 4098, 65) in
  let _s3 = buf_set_byte(b, 4099, 71) in
  let _s4 = buf_set_byte(b, 4100, 69) in
  let _s5 = buf_set_byte(b, 4101, 58) in
  let _s6 = buf_set_byte(b, 4102, 32) in
  let _s7 = buf_set_byte(b, 4103, 103) in
  let _s8 = buf_set_byte(b, 4104, 114) in
  let _s9 = buf_set_byte(b, 4105, 101) in
  let _s10 = buf_set_byte(b, 4106, 101) in
  let _s11 = buf_set_byte(b, 4107, 110) in
  let _s12 = buf_set_byte(b, 4108, 99) in
  let _s13 = buf_set_byte(b, 4109, 104) in
  let _s14 = buf_set_byte(b, 4110, 97) in
  let _s15 = buf_set_byte(b, 4111, 116) in
  let _s16 = buf_set_byte(b, 4112, 95) in
  let _s17 = buf_set_byte(b, 4113, 102) in
  let _s18 = buf_set_byte(b, 4114, 105) in
  let _s19 = buf_set_byte(b, 4115, 110) in
  let _s20 = buf_set_byte(b, 4116, 97) in
  let _s21 = buf_set_byte(b, 4117, 110) in
  let _s22 = buf_set_byte(b, 4118, 99) in
  let _s23 = buf_set_byte(b, 4119, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let _s0 = buf_set_byte(b, 4120, 95) in
  let _s1 = buf_set_byte(b, 4121, 99) in
  let _s2 = buf_set_byte(b, 4122, 111) in
  let _s3 = buf_set_byte(b, 4123, 114) in
  let _s4 = buf_set_byte(b, 4124, 101) in
  let _s5 = buf_set_byte(b, 4125, 46) in
  let _s6 = buf_set_byte(b, 4126, 101) in
  let _s7 = buf_set_byte(b, 4127, 108) in
  let _s8 = buf_set_byte(b, 4128, 102) in
  let _s9 = buf_set_byte(b, 4129, 32) in
  let _s10 = buf_set_byte(b, 4130, 60) in
  let _s11 = buf_set_byte(b, 4131, 99) in
  let _s12 = buf_set_byte(b, 4132, 109) in
  let _s13 = buf_set_byte(b, 4133, 100) in
  let _s14 = buf_set_byte(b, 4134, 62) in
  let _s15 = buf_set_byte(b, 4135, 32) in
  let _s16 = buf_set_byte(b, 4136, 91) in
  let _s17 = buf_set_byte(b, 4137, 97) in
  let _s18 = buf_set_byte(b, 4138, 114) in
  let _s19 = buf_set_byte(b, 4139, 103) in
  let _s20 = buf_set_byte(b, 4140, 115) in
  let _s21 = buf_set_byte(b, 4141, 46) in
  let _s22 = buf_set_byte(b, 4142, 46) in
  let _s23 = buf_set_byte(b, 4143, 46) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let _s0 = buf_set_byte(b, 4144, 93) in
  let _s1 = buf_set_byte(b, 4145, 32) in
  let _s2 = buf_set_byte(b, 4146, 124) in
  let _s3 = buf_set_byte(b, 4147, 32) in
  let _s4 = buf_set_byte(b, 4148, 45) in
  let _s5 = buf_set_byte(b, 4149, 45) in
  let _s6 = buf_set_byte(b, 4150, 115) in
  let _s7 = buf_set_byte(b, 4151, 101) in
  let _s8 = buf_set_byte(b, 4152, 108) in
  let _s9 = buf_set_byte(b, 4153, 102) in
  let _s10 = buf_set_byte(b, 4154, 116) in
  let _s11 = buf_set_byte(b, 4155, 101) in
  let _s12 = buf_set_byte(b, 4156, 115) in
  let _s13 = buf_set_byte(b, 4157, 116) in
  let _s14 = buf_set_byte(b, 4158, 32) in
  let _s15 = buf_set_byte(b, 4159, 124) in
  let _s16 = buf_set_byte(b, 4160, 32) in
  let _s17 = buf_set_byte(b, 4161, 45) in
  let _s18 = buf_set_byte(b, 4162, 45) in
  let _s19 = buf_set_byte(b, 4163, 118) in
  let _s20 = buf_set_byte(b, 4164, 101) in
  let _s21 = buf_set_byte(b, 4165, 114) in
  let _s22 = buf_set_byte(b, 4166, 105) in
  let _s23 = buf_set_byte(b, 4167, 102) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let _s0 = buf_set_byte(b, 4168, 121) in
  let _s1 = buf_set_byte(b, 4169, 32) in
  let _s2 = buf_set_byte(b, 4170, 60) in
  let _s3 = buf_set_byte(b, 4171, 83) in
  let _s4 = buf_set_byte(b, 4172, 72) in
  let _s5 = buf_set_byte(b, 4173, 65) in
  let _s6 = buf_set_byte(b, 4174, 50) in
  let _s7 = buf_set_byte(b, 4175, 53) in
  let _s8 = buf_set_byte(b, 4176, 54) in
  let _s9 = buf_set_byte(b, 4177, 83) in
  let _s10 = buf_set_byte(b, 4178, 85) in
  let _s11 = buf_set_byte(b, 4179, 77) in
  let _s12 = buf_set_byte(b, 4180, 83) in
  let _s13 = buf_set_byte(b, 4181, 62) in
  let _s14 = buf_set_byte(b, 4182, 10) in
  let _s15 = buf_set_byte(b, 4184, 79) in
  let _s16 = buf_set_byte(b, 4185, 75) in
  let _s17 = buf_set_byte(b, 4186, 32) in
  let _s18 = buf_set_byte(b, 4187, 115) in
  let _s19 = buf_set_byte(b, 4188, 101) in
  let _s20 = buf_set_byte(b, 4189, 108) in
  let _s21 = buf_set_byte(b, 4190, 102) in
  let _s22 = buf_set_byte(b, 4191, 116) in
  let _s23 = buf_set_byte(b, 4192, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let _s0 = buf_set_byte(b, 4193, 115) in
  let _s1 = buf_set_byte(b, 4194, 116) in
  let _s2 = buf_set_byte(b, 4195, 61) in
  let _s3 = buf_set_byte(b, 4196, 103) in
  let _s4 = buf_set_byte(b, 4197, 114) in
  let _s5 = buf_set_byte(b, 4198, 101) in
  let _s6 = buf_set_byte(b, 4199, 101) in
  let _s7 = buf_set_byte(b, 4200, 110) in
  let _s8 = buf_set_byte(b, 4201, 99) in
  let _s9 = buf_set_byte(b, 4202, 104) in
  let _s10 = buf_set_byte(b, 4203, 97) in
  let _s11 = buf_set_byte(b, 4204, 116) in
  let _s12 = buf_set_byte(b, 4205, 95) in
  let _s13 = buf_set_byte(b, 4206, 102) in
  let _s14 = buf_set_byte(b, 4207, 105) in
  let _s15 = buf_set_byte(b, 4208, 110) in
  let _s16 = buf_set_byte(b, 4209, 97) in
  let _s17 = buf_set_byte(b, 4210, 110) in
  let _s18 = buf_set_byte(b, 4211, 99) in
  let _s19 = buf_set_byte(b, 4212, 101) in
  let _s20 = buf_set_byte(b, 4213, 95) in
  let _s21 = buf_set_byte(b, 4214, 99) in
  let _s22 = buf_set_byte(b, 4215, 111) in
  let _s23 = buf_set_byte(b, 4216, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let _s0 = buf_set_byte(b, 4217, 101) in
  let _s1 = buf_set_byte(b, 4218, 32) in
  let _s2 = buf_set_byte(b, 4219, 99) in
  let _s3 = buf_set_byte(b, 4220, 109) in
  let _s4 = buf_set_byte(b, 4221, 100) in
  let _s5 = buf_set_byte(b, 4222, 115) in
  let _s6 = buf_set_byte(b, 4223, 61) in
  let _s7 = buf_set_byte(b, 4224, 49) in
  let _s8 = buf_set_byte(b, 4225, 57) in
  let _s9 = buf_set_byte(b, 4226, 10) in
  let _s10 = buf_set_byte(b, 4232, 10) in
  let _s11 = buf_set_byte(b, 4240, 32) in
  let _s12 = buf_set_byte(b, 4248, 47) in
  let _s13 = buf_set_byte(b, 4256, 45) in
  let _s14 = buf_set_byte(b, 4264, 48) in
  let _s15 = buf_set_byte(b, 4265, 49) in
  let _s16 = buf_set_byte(b, 4266, 50) in
  let _s17 = buf_set_byte(b, 4267, 51) in
  let _s18 = buf_set_byte(b, 4268, 52) in
  let _s19 = buf_set_byte(b, 4269, 53) in
  let _s20 = buf_set_byte(b, 4270, 54) in
  let _s21 = buf_set_byte(b, 4271, 55) in
  let _s22 = buf_set_byte(b, 4272, 56) in
  let _s23 = buf_set_byte(b, 4273, 57) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let _s0 = buf_set_byte(b, 4274, 97) in
  let _s1 = buf_set_byte(b, 4275, 98) in
  let _s2 = buf_set_byte(b, 4276, 99) in
  let _s3 = buf_set_byte(b, 4277, 100) in
  let _s4 = buf_set_byte(b, 4278, 101) in
  let _s5 = buf_set_byte(b, 4279, 102) in
  let _s6 = buf_set_byte(b, 4288, 69) in
  let _s7 = buf_set_byte(b, 4289, 82) in
  let _s8 = buf_set_byte(b, 4290, 82) in
  let _s9 = buf_set_byte(b, 4291, 32) in
  let _s10 = buf_set_byte(b, 4292, 117) in
  let _s11 = buf_set_byte(b, 4293, 110) in
  let _s12 = buf_set_byte(b, 4294, 107) in
  let _s13 = buf_set_byte(b, 4295, 110) in
  let _s14 = buf_set_byte(b, 4296, 111) in
  let _s15 = buf_set_byte(b, 4297, 119) in
  let _s16 = buf_set_byte(b, 4298, 110) in
  let _s17 = buf_set_byte(b, 4299, 95) in
  let _s18 = buf_set_byte(b, 4300, 99) in
  let _s19 = buf_set_byte(b, 4301, 109) in
  let _s20 = buf_set_byte(b, 4302, 100) in
  let _s21 = buf_set_byte(b, 4303, 95) in
  let _s22 = buf_set_byte(b, 4304, 111) in
  let _s23 = buf_set_byte(b, 4305, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let _s0 = buf_set_byte(b, 4306, 95) in
  let _s1 = buf_set_byte(b, 4307, 97) in
  let _s2 = buf_set_byte(b, 4308, 114) in
  let _s3 = buf_set_byte(b, 4309, 103) in
  let _s4 = buf_set_byte(b, 4310, 99) in
  let _s5 = buf_set_byte(b, 4311, 10) in
  let _s6 = buf_set_byte(b, 4320, 71) in
  let _s7 = buf_set_byte(b, 4321, 65) in
  let _s8 = buf_set_byte(b, 4322, 84) in
  let _s9 = buf_set_byte(b, 4323, 69) in
  let _s10 = buf_set_byte(b, 4324, 95) in
  let _s11 = buf_set_byte(b, 4325, 70) in
  let _s12 = buf_set_byte(b, 4326, 65) in
  let _s13 = buf_set_byte(b, 4327, 73) in
  let _s14 = buf_set_byte(b, 4328, 76) in
  let _s15 = buf_set_byte(b, 4329, 32) in
  let _s16 = buf_set_byte(b, 4330, 111) in
  let _s17 = buf_set_byte(b, 4331, 112) in
  let _s18 = buf_set_byte(b, 4332, 101) in
  let _s19 = buf_set_byte(b, 4333, 110) in
  let _s20 = buf_set_byte(b, 4334, 95) in
  let _s21 = buf_set_byte(b, 4335, 115) in
  let _s22 = buf_set_byte(b, 4336, 117) in
  let _s23 = buf_set_byte(b, 4337, 109) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let _s0 = buf_set_byte(b, 4338, 115) in
  let _s1 = buf_set_byte(b, 4339, 10) in
  let _s2 = buf_set_byte(b, 4344, 71) in
  let _s3 = buf_set_byte(b, 4345, 65) in
  let _s4 = buf_set_byte(b, 4346, 84) in
  let _s5 = buf_set_byte(b, 4347, 69) in
  let _s6 = buf_set_byte(b, 4348, 95) in
  let _s7 = buf_set_byte(b, 4349, 80) in
  let _s8 = buf_set_byte(b, 4350, 65) in
  let _s9 = buf_set_byte(b, 4351, 83) in
  let _s10 = buf_set_byte(b, 4352, 83) in
  let _s11 = buf_set_byte(b, 4353, 32) in
  let _s12 = buf_set_byte(b, 4360, 71) in
  let _s13 = buf_set_byte(b, 4361, 65) in
  let _s14 = buf_set_byte(b, 4362, 84) in
  let _s15 = buf_set_byte(b, 4363, 69) in
  let _s16 = buf_set_byte(b, 4364, 95) in
  let _s17 = buf_set_byte(b, 4365, 70) in
  let _s18 = buf_set_byte(b, 4366, 65) in
  let _s19 = buf_set_byte(b, 4367, 73) in
  let _s20 = buf_set_byte(b, 4368, 76) in
  let _s21 = buf_set_byte(b, 4369, 32) in
  let _s22 = buf_set_byte(b, 4376, 70) in
  let _s23 = buf_set_byte(b, 4377, 65) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let _s0 = buf_set_byte(b, 4378, 73) in
  let _s1 = buf_set_byte(b, 4379, 76) in
  let _s2 = buf_set_byte(b, 4380, 32) in
  let _s3 = buf_set_byte(b, 4384, 69) in
  let _s4 = buf_set_byte(b, 4385, 82) in
  let _s5 = buf_set_byte(b, 4386, 82) in
  let _s6 = buf_set_byte(b, 4387, 32) in
  let _s7 = buf_set_byte(b, 4388, 110) in
  let _s8 = buf_set_byte(b, 4389, 111) in
  let _s9 = buf_set_byte(b, 4390, 110) in
  let _s10 = buf_set_byte(b, 4391, 95) in
  let _s11 = buf_set_byte(b, 4392, 101) in
  let _s12 = buf_set_byte(b, 4393, 120) in
  let _s13 = buf_set_byte(b, 4394, 97) in
  let _s14 = buf_set_byte(b, 4395, 99) in
  let _s15 = buf_set_byte(b, 4396, 116) in
  let _s16 = buf_set_byte(b, 4397, 95) in
  let _s17 = buf_set_byte(b, 4398, 109) in
  let _s18 = buf_set_byte(b, 4399, 105) in
  let _s19 = buf_set_byte(b, 4400, 110) in
  let _s20 = buf_set_byte(b, 4401, 111) in
  let _s21 = buf_set_byte(b, 4402, 114) in
  let _s22 = buf_set_byte(b, 4403, 95) in
  let _s23 = buf_set_byte(b, 4404, 102) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let _s0 = buf_set_byte(b, 4405, 97) in
  let _s1 = buf_set_byte(b, 4406, 99) in
  let _s2 = buf_set_byte(b, 4407, 116) in
  let _s3 = buf_set_byte(b, 4408, 111) in
  let _s4 = buf_set_byte(b, 4409, 114) in
  let _s5 = buf_set_byte(b, 4410, 10) in
  let _s6 = buf_set_byte(b, 4416, 69) in
  let _s7 = buf_set_byte(b, 4417, 82) in
  let _s8 = buf_set_byte(b, 4418, 82) in
  let _s9 = buf_set_byte(b, 4419, 32) in
  let _s10 = buf_set_byte(b, 4420, 110) in
  let _s11 = buf_set_byte(b, 4421, 111) in
  let _s12 = buf_set_byte(b, 4422, 116) in
  let _s13 = buf_set_byte(b, 4423, 95) in
  let _s14 = buf_set_byte(b, 4424, 101) in
  let _s15 = buf_set_byte(b, 4425, 120) in
  let _s16 = buf_set_byte(b, 4426, 97) in
  let _s17 = buf_set_byte(b, 4427, 99) in
  let _s18 = buf_set_byte(b, 4428, 116) in
  let _s19 = buf_set_byte(b, 4429, 95) in
  let _s20 = buf_set_byte(b, 4430, 111) in
  let _s21 = buf_set_byte(b, 4431, 110) in
  let _s22 = buf_set_byte(b, 4432, 95) in
  let _s23 = buf_set_byte(b, 4433, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let _s0 = buf_set_byte(b, 4434, 104) in
  let _s1 = buf_set_byte(b, 4435, 97) in
  let _s2 = buf_set_byte(b, 4436, 105) in
  let _s3 = buf_set_byte(b, 4437, 110) in
  let _s4 = buf_set_byte(b, 4438, 10) in
  let _s5 = buf_set_byte(b, 4440, 69) in
  let _s6 = buf_set_byte(b, 4441, 82) in
  let _s7 = buf_set_byte(b, 4442, 82) in
  let _s8 = buf_set_byte(b, 4443, 32) in
  let _s9 = buf_set_byte(b, 4444, 114) in
  let _s10 = buf_set_byte(b, 4445, 101) in
  let _s11 = buf_set_byte(b, 4446, 115) in
  let _s12 = buf_set_byte(b, 4447, 99) in
  let _s13 = buf_set_byte(b, 4448, 97) in
  let _s14 = buf_set_byte(b, 4449, 108) in
  let _s15 = buf_set_byte(b, 4450, 101) in
  let _s16 = buf_set_byte(b, 4451, 95) in
  let _s17 = buf_set_byte(b, 4452, 100) in
  let _s18 = buf_set_byte(b, 4453, 105) in
  let _s19 = buf_set_byte(b, 4454, 115) in
  let _s20 = buf_set_byte(b, 4455, 99) in
  let _s21 = buf_set_byte(b, 4456, 97) in
  let _s22 = buf_set_byte(b, 4457, 114) in
  let _s23 = buf_set_byte(b, 4458, 100) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let _s0 = buf_set_byte(b, 4459, 115) in
  let _s1 = buf_set_byte(b, 4460, 95) in
  let _s2 = buf_set_byte(b, 4461, 118) in
  let _s3 = buf_set_byte(b, 4462, 97) in
  let _s4 = buf_set_byte(b, 4463, 108) in
  let _s5 = buf_set_byte(b, 4464, 117) in
  let _s6 = buf_set_byte(b, 4465, 101) in
  let _s7 = buf_set_byte(b, 4466, 10) in
  let _s8 = buf_set_byte(b, 4472, 49) in
  let _s9 = buf_set_byte(b, 4473, 48) in
  let _s10 = buf_set_byte(b, 4474, 48) in
  let _s11 = buf_set_byte(b, 4475, 48) in
  let _s12 = buf_set_byte(b, 4476, 48) in
  let _s13 = buf_set_byte(b, 4477, 32) in
  let _s14 = buf_set_byte(b, 4478, 48) in
  let _s15 = buf_set_byte(b, 4479, 32) in
  let _s16 = buf_set_byte(b, 4480, 66) in
  let _s17 = buf_set_byte(b, 4481, 65) in
  let _s18 = buf_set_byte(b, 4482, 76) in
  let _s19 = buf_set_byte(b, 4483, 65) in
  let _s20 = buf_set_byte(b, 4484, 78) in
  let _s21 = buf_set_byte(b, 4485, 67) in
  let _s22 = buf_set_byte(b, 4486, 69) in
  let _s23 = buf_set_byte(b, 4487, 68) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let _s0 = buf_set_byte(b, 4488, 10) in
  let _s1 = buf_set_byte(b, 4496, 83) in
  let _s2 = buf_set_byte(b, 4497, 85) in
  let _s3 = buf_set_byte(b, 4498, 82) in
  let _s4 = buf_set_byte(b, 4499, 80) in
  let _s5 = buf_set_byte(b, 4500, 76) in
  let _s6 = buf_set_byte(b, 4501, 85) in
  let _s7 = buf_set_byte(b, 4502, 83) in
  let _s8 = buf_set_byte(b, 4503, 10) in
  let _s9 = buf_set_byte(b, 4512, 66) in
  let _s10 = buf_set_byte(b, 4513, 65) in
  let _s11 = buf_set_byte(b, 4514, 76) in
  let _s12 = buf_set_byte(b, 4515, 65) in
  let _s13 = buf_set_byte(b, 4516, 78) in
  let _s14 = buf_set_byte(b, 4517, 67) in
  let _s15 = buf_set_byte(b, 4518, 69) in
  let _s16 = buf_set_byte(b, 4519, 68) in
  let _s17 = buf_set_byte(b, 4520, 10) in
  let _s18 = buf_set_byte(b, 4528, 68) in
  let _s19 = buf_set_byte(b, 4529, 69) in
  let _s20 = buf_set_byte(b, 4530, 70) in
  let _s21 = buf_set_byte(b, 4531, 73) in
  let _s22 = buf_set_byte(b, 4532, 67) in
  let _s23 = buf_set_byte(b, 4533, 73) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let _s0 = buf_set_byte(b, 4534, 84) in
  let _s1 = buf_set_byte(b, 4535, 10) in
  let _s2 = buf_set_byte(b, 4544, 48) in
  let _s3 = buf_set_byte(b, 4545, 32) in
  let _s4 = buf_set_byte(b, 4546, 48) in
  let _s5 = buf_set_byte(b, 4547, 32) in
  let _s6 = buf_set_byte(b, 4548, 48) in
  let _s7 = buf_set_byte(b, 4549, 32) in
  let _s8 = buf_set_byte(b, 4550, 83) in
  let _s9 = buf_set_byte(b, 4551, 75) in
  let _s10 = buf_set_byte(b, 4552, 73) in
  let _s11 = buf_set_byte(b, 4553, 80) in
  let _s12 = buf_set_byte(b, 4554, 95) in
  let _s13 = buf_set_byte(b, 4555, 90) in
  let _s14 = buf_set_byte(b, 4556, 69) in
  let _s15 = buf_set_byte(b, 4557, 82) in
  let _s16 = buf_set_byte(b, 4558, 79) in
  let _s17 = buf_set_byte(b, 4559, 10) in
  let _s18 = buf_set_byte(b, 4568, 32) in
  let _s19 = buf_set_byte(b, 4569, 83) in
  let _s20 = buf_set_byte(b, 4570, 75) in
  let _s21 = buf_set_byte(b, 4571, 73) in
  let _s22 = buf_set_byte(b, 4572, 80) in
  let _s23 = buf_set_byte(b, 4573, 95) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let _s0 = buf_set_byte(b, 4574, 66) in
  let _s1 = buf_set_byte(b, 4575, 69) in
  let _s2 = buf_set_byte(b, 4576, 76) in
  let _s3 = buf_set_byte(b, 4577, 79) in
  let _s4 = buf_set_byte(b, 4578, 87) in
  let _s5 = buf_set_byte(b, 4579, 95) in
  let _s6 = buf_set_byte(b, 4580, 77) in
  let _s7 = buf_set_byte(b, 4581, 73) in
  let _s8 = buf_set_byte(b, 4582, 78) in
  let _s9 = buf_set_byte(b, 4583, 10) in
  let _s10 = buf_set_byte(b, 4592, 48) in
  let _s11 = buf_set_byte(b, 4593, 32) in
  let _s12 = buf_set_byte(b, 4594, 48) in
  let _s13 = buf_set_byte(b, 4595, 32) in
  let _s14 = buf_set_byte(b, 4600, 32) in
  let _s15 = buf_set_byte(b, 4601, 83) in
  let _s16 = buf_set_byte(b, 4602, 75) in
  let _s17 = buf_set_byte(b, 4603, 73) in
  let _s18 = buf_set_byte(b, 4604, 80) in
  let _s19 = buf_set_byte(b, 4605, 95) in
  let _s20 = buf_set_byte(b, 4606, 90) in
  let _s21 = buf_set_byte(b, 4607, 69) in
  let _s22 = buf_set_byte(b, 4608, 82) in
  let _s23 = buf_set_byte(b, 4609, 79) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let _s0 = buf_set_byte(b, 4610, 10) in
  let _s1 = buf_set_byte(b, 4616, 32) in
  let _s2 = buf_set_byte(b, 4617, 66) in
  let _s3 = buf_set_byte(b, 4618, 85) in
  let _s4 = buf_set_byte(b, 4619, 89) in
  let _s5 = buf_set_byte(b, 4620, 10) in
  let _s6 = buf_set_byte(b, 4624, 48) in
  let _s7 = buf_set_byte(b, 4625, 32) in
  let _s8 = buf_set_byte(b, 4626, 48) in
  let _s9 = buf_set_byte(b, 4627, 10) in
  let _s10 = buf_set_byte(b, 4632, 32) in
  let _s11 = buf_set_byte(b, 4633, 48) in
  let _s12 = buf_set_byte(b, 4634, 10) in
  let _s13 = buf_set_byte(b, 4640, 48) in
  let _s14 = buf_set_byte(b, 4641, 32) in
  let _s15 = buf_set_byte(b, 4642, 48) in
  let _s16 = buf_set_byte(b, 4643, 32) in
  let _s17 = buf_set_byte(b, 4644, 48) in
  let _s18 = buf_set_byte(b, 4645, 32) in
  let _s19 = buf_set_byte(b, 4646, 48) in
  let _s20 = buf_set_byte(b, 4647, 10) in
  let _s21 = buf_set_byte(b, 4656, 48) in
  let _s22 = buf_set_byte(b, 4657, 32) in
  let _s23 = buf_set_byte(b, 4664, 100) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let _s0 = buf_set_byte(b, 4665, 101) in
  let _s1 = buf_set_byte(b, 4666, 109) in
  let _s2 = buf_set_byte(b, 4667, 111) in
  let _s3 = buf_set_byte(b, 4672, 103) in
  let _s4 = buf_set_byte(b, 4673, 99) in
  let _s5 = buf_set_byte(b, 4674, 111) in
  let _s6 = buf_set_byte(b, 4675, 105) in
  let _s7 = buf_set_byte(b, 4676, 110) in
  let _s8 = buf_set_byte(b, 4680, 32) in
  let _s9 = buf_set_byte(b, 4681, 48) in
  let _s10 = buf_set_byte(b, 4682, 32) in
  let _s11 = buf_set_byte(b, 4688, 45) in
  let _s12 = buf_set_byte(b, 4689, 45) in
  let _s13 = buf_set_byte(b, 4690, 115) in
  let _s14 = buf_set_byte(b, 4691, 101) in
  let _s15 = buf_set_byte(b, 4692, 108) in
  let _s16 = buf_set_byte(b, 4693, 102) in
  let _s17 = buf_set_byte(b, 4694, 116) in
  let _s18 = buf_set_byte(b, 4695, 101) in
  let _s19 = buf_set_byte(b, 4696, 115) in
  let _s20 = buf_set_byte(b, 4697, 116) in
  let _s21 = buf_set_byte(b, 4704, 45) in
  let _s22 = buf_set_byte(b, 4705, 45) in
  let _s23 = buf_set_byte(b, 4706, 118) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let _s0 = buf_set_byte(b, 4707, 101) in
  let _s1 = buf_set_byte(b, 4708, 114) in
  let _s2 = buf_set_byte(b, 4709, 105) in
  let _s3 = buf_set_byte(b, 4710, 102) in
  let _s4 = buf_set_byte(b, 4711, 121) in
  let _s5 = buf_set_byte(b, 4720, 110) in
  let _s6 = buf_set_byte(b, 4721, 111) in
  let _s7 = buf_set_byte(b, 4722, 116) in
  let _s8 = buf_set_byte(b, 4723, 105) in
  let _s9 = buf_set_byte(b, 4724, 111) in
  let _s10 = buf_set_byte(b, 4725, 110) in
  let _s11 = buf_set_byte(b, 4726, 97) in
  let _s12 = buf_set_byte(b, 4727, 108) in
  let _s13 = buf_set_byte(b, 4736, 102) in
  let _s14 = buf_set_byte(b, 4737, 101) in
  let _s15 = buf_set_byte(b, 4738, 101) in
  let _s16 = buf_set_byte(b, 4744, 102) in
  let _s17 = buf_set_byte(b, 4745, 105) in
  let _s18 = buf_set_byte(b, 4746, 97) in
  let _s19 = buf_set_byte(b, 4747, 116) in
  let _s20 = buf_set_byte(b, 4748, 45) in
  let _s21 = buf_set_byte(b, 4749, 109) in
  let _s22 = buf_set_byte(b, 4750, 105) in
  let _s23 = buf_set_byte(b, 4751, 110) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let _s0 = buf_set_byte(b, 4752, 111) in
  let _s1 = buf_set_byte(b, 4753, 114) in
  let _s2 = buf_set_byte(b, 4754, 45) in
  let _s3 = buf_set_byte(b, 4755, 116) in
  let _s4 = buf_set_byte(b, 4756, 111) in
  let _s5 = buf_set_byte(b, 4757, 45) in
  let _s6 = buf_set_byte(b, 4758, 110) in
  let _s7 = buf_set_byte(b, 4759, 97) in
  let _s8 = buf_set_byte(b, 4760, 110) in
  let _s9 = buf_set_byte(b, 4761, 111) in
  let _s10 = buf_set_byte(b, 4768, 102) in
  let _s11 = buf_set_byte(b, 4769, 105) in
  let _s12 = buf_set_byte(b, 4770, 97) in
  let _s13 = buf_set_byte(b, 4771, 116) in
  let _s14 = buf_set_byte(b, 4772, 45) in
  let _s15 = buf_set_byte(b, 4773, 110) in
  let _s16 = buf_set_byte(b, 4774, 97) in
  let _s17 = buf_set_byte(b, 4775, 110) in
  let _s18 = buf_set_byte(b, 4776, 111) in
  let _s19 = buf_set_byte(b, 4777, 45) in
  let _s20 = buf_set_byte(b, 4778, 116) in
  let _s21 = buf_set_byte(b, 4779, 111) in
  let _s22 = buf_set_byte(b, 4780, 45) in
  let _s23 = buf_set_byte(b, 4781, 117) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let _s0 = buf_set_byte(b, 4782, 115) in
  let _s1 = buf_set_byte(b, 4783, 100) in
  let _s2 = buf_set_byte(b, 4784, 45) in
  let _s3 = buf_set_byte(b, 4785, 110) in
  let _s4 = buf_set_byte(b, 4786, 97) in
  let _s5 = buf_set_byte(b, 4787, 110) in
  let _s6 = buf_set_byte(b, 4788, 111) in
  let _s7 = buf_set_byte(b, 4792, 97) in
  let _s8 = buf_set_byte(b, 4793, 112) in
  let _s9 = buf_set_byte(b, 4794, 112) in
  let _s10 = buf_set_byte(b, 4795, 108) in
  let _s11 = buf_set_byte(b, 4796, 121) in
  let _s12 = buf_set_byte(b, 4797, 45) in
  let _s13 = buf_set_byte(b, 4798, 102) in
  let _s14 = buf_set_byte(b, 4799, 120) in
  let _s15 = buf_set_byte(b, 4800, 45) in
  let _s16 = buf_set_byte(b, 4801, 109) in
  let _s17 = buf_set_byte(b, 4802, 97) in
  let _s18 = buf_set_byte(b, 4803, 114) in
  let _s19 = buf_set_byte(b, 4804, 107) in
  let _s20 = buf_set_byte(b, 4805, 117) in
  let _s21 = buf_set_byte(b, 4806, 112) in
  let _s22 = buf_set_byte(b, 4808, 99) in
  let _s23 = buf_set_byte(b, 4809, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_21(b:int) -> int =
  let _s0 = buf_set_byte(b, 4810, 114) in
  let _s1 = buf_set_byte(b, 4811, 100) in
  let _s2 = buf_set_byte(b, 4812, 45) in
  let _s3 = buf_set_byte(b, 4813, 102) in
  let _s4 = buf_set_byte(b, 4814, 120) in
  let _s5 = buf_set_byte(b, 4816, 115) in
  let _s6 = buf_set_byte(b, 4817, 112) in
  let _s7 = buf_set_byte(b, 4818, 108) in
  let _s8 = buf_set_byte(b, 4819, 105) in
  let _s9 = buf_set_byte(b, 4820, 116) in
  let _s10 = buf_set_byte(b, 4821, 45) in
  let _s11 = buf_set_byte(b, 4822, 112) in
  let _s12 = buf_set_byte(b, 4823, 114) in
  let _s13 = buf_set_byte(b, 4824, 111) in
  let _s14 = buf_set_byte(b, 4825, 45) in
  let _s15 = buf_set_byte(b, 4826, 114) in
  let _s16 = buf_set_byte(b, 4827, 97) in
  let _s17 = buf_set_byte(b, 4828, 116) in
  let _s18 = buf_set_byte(b, 4829, 97) in
  let _s19 = buf_set_byte(b, 4832, 101) in
  let _s20 = buf_set_byte(b, 4833, 110) in
  let _s21 = buf_set_byte(b, 4834, 118) in
  let _s22 = buf_set_byte(b, 4835, 101) in
  let _s23 = buf_set_byte(b, 4836, 108) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_22(b:int) -> int =
  let _s0 = buf_set_byte(b, 4837, 111) in
  let _s1 = buf_set_byte(b, 4838, 112) in
  let _s2 = buf_set_byte(b, 4839, 101) in
  let _s3 = buf_set_byte(b, 4840, 45) in
  let _s4 = buf_set_byte(b, 4841, 115) in
  let _s5 = buf_set_byte(b, 4842, 104) in
  let _s6 = buf_set_byte(b, 4843, 97) in
  let _s7 = buf_set_byte(b, 4844, 114) in
  let _s8 = buf_set_byte(b, 4845, 101) in
  let _s9 = buf_set_byte(b, 4846, 45) in
  let _s10 = buf_set_byte(b, 4847, 102) in
  let _s11 = buf_set_byte(b, 4848, 105) in
  let _s12 = buf_set_byte(b, 4849, 120) in
  let _s13 = buf_set_byte(b, 4850, 101) in
  let _s14 = buf_set_byte(b, 4851, 100) in
  let _s15 = buf_set_byte(b, 4856, 99) in
  let _s16 = buf_set_byte(b, 4857, 104) in
  let _s17 = buf_set_byte(b, 4858, 97) in
  let _s18 = buf_set_byte(b, 4859, 105) in
  let _s19 = buf_set_byte(b, 4860, 110) in
  let _s20 = buf_set_byte(b, 4861, 45) in
  let _s21 = buf_set_byte(b, 4862, 116) in
  let _s22 = buf_set_byte(b, 4863, 111) in
  let _s23 = buf_set_byte(b, 4864, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_23(b:int) -> int =
  let _s0 = buf_set_byte(b, 4865, 110) in
  let _s1 = buf_set_byte(b, 4866, 97) in
  let _s2 = buf_set_byte(b, 4867, 110) in
  let _s3 = buf_set_byte(b, 4868, 111) in
  let _s4 = buf_set_byte(b, 4869, 45) in
  let _s5 = buf_set_byte(b, 4870, 102) in
  let _s6 = buf_set_byte(b, 4871, 108) in
  let _s7 = buf_set_byte(b, 4872, 111) in
  let _s8 = buf_set_byte(b, 4873, 111) in
  let _s9 = buf_set_byte(b, 4874, 114) in
  let _s10 = buf_set_byte(b, 4880, 99) in
  let _s11 = buf_set_byte(b, 4881, 104) in
  let _s12 = buf_set_byte(b, 4882, 97) in
  let _s13 = buf_set_byte(b, 4883, 105) in
  let _s14 = buf_set_byte(b, 4884, 110) in
  let _s15 = buf_set_byte(b, 4885, 45) in
  let _s16 = buf_set_byte(b, 4886, 116) in
  let _s17 = buf_set_byte(b, 4887, 111) in
  let _s18 = buf_set_byte(b, 4888, 45) in
  let _s19 = buf_set_byte(b, 4889, 110) in
  let _s20 = buf_set_byte(b, 4890, 97) in
  let _s21 = buf_set_byte(b, 4891, 110) in
  let _s22 = buf_set_byte(b, 4892, 111) in
  let _s23 = buf_set_byte(b, 4893, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_24(b:int) -> int =
  let _s0 = buf_set_byte(b, 4894, 99) in
  let _s1 = buf_set_byte(b, 4895, 101) in
  let _s2 = buf_set_byte(b, 4896, 105) in
  let _s3 = buf_set_byte(b, 4897, 108) in
  let _s4 = buf_set_byte(b, 4904, 110) in
  let _s5 = buf_set_byte(b, 4905, 97) in
  let _s6 = buf_set_byte(b, 4906, 110) in
  let _s7 = buf_set_byte(b, 4907, 111) in
  let _s8 = buf_set_byte(b, 4908, 45) in
  let _s9 = buf_set_byte(b, 4909, 116) in
  let _s10 = buf_set_byte(b, 4910, 111) in
  let _s11 = buf_set_byte(b, 4911, 45) in
  let _s12 = buf_set_byte(b, 4912, 99) in
  let _s13 = buf_set_byte(b, 4913, 104) in
  let _s14 = buf_set_byte(b, 4914, 97) in
  let _s15 = buf_set_byte(b, 4915, 105) in
  let _s16 = buf_set_byte(b, 4916, 110) in
  let _s17 = buf_set_byte(b, 4917, 45) in
  let _s18 = buf_set_byte(b, 4918, 101) in
  let _s19 = buf_set_byte(b, 4919, 120) in
  let _s20 = buf_set_byte(b, 4920, 97) in
  let _s21 = buf_set_byte(b, 4921, 99) in
  let _s22 = buf_set_byte(b, 4922, 116) in
  let _s23 = buf_set_byte(b, 4928, 119) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_25(b:int) -> int =
  let _s0 = buf_set_byte(b, 4929, 105) in
  let _s1 = buf_set_byte(b, 4930, 116) in
  let _s2 = buf_set_byte(b, 4931, 104) in
  let _s3 = buf_set_byte(b, 4932, 100) in
  let _s4 = buf_set_byte(b, 4933, 114) in
  let _s5 = buf_set_byte(b, 4934, 97) in
  let _s6 = buf_set_byte(b, 4935, 119) in
  let _s7 = buf_set_byte(b, 4936, 97) in
  let _s8 = buf_set_byte(b, 4937, 108) in
  let _s9 = buf_set_byte(b, 4938, 45) in
  let _s10 = buf_set_byte(b, 4939, 102) in
  let _s11 = buf_set_byte(b, 4940, 101) in
  let _s12 = buf_set_byte(b, 4941, 101) in
  let _s13 = buf_set_byte(b, 4942, 45) in
  let _s14 = buf_set_byte(b, 4943, 116) in
  let _s15 = buf_set_byte(b, 4944, 111) in
  let _s16 = buf_set_byte(b, 4945, 116) in
  let _s17 = buf_set_byte(b, 4946, 97) in
  let _s18 = buf_set_byte(b, 4947, 108) in
  let _s19 = buf_set_byte(b, 4952, 115) in
  let _s20 = buf_set_byte(b, 4953, 112) in
  let _s21 = buf_set_byte(b, 4954, 108) in
  let _s22 = buf_set_byte(b, 4955, 105) in
  let _s23 = buf_set_byte(b, 4956, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_26(b:int) -> int =
  let _s0 = buf_set_byte(b, 4957, 45) in
  let _s1 = buf_set_byte(b, 4958, 102) in
  let _s2 = buf_set_byte(b, 4959, 101) in
  let _s3 = buf_set_byte(b, 4960, 101) in
  let _s4 = buf_set_byte(b, 4968, 115) in
  let _s5 = buf_set_byte(b, 4969, 112) in
  let _s6 = buf_set_byte(b, 4970, 108) in
  let _s7 = buf_set_byte(b, 4971, 105) in
  let _s8 = buf_set_byte(b, 4972, 116) in
  let _s9 = buf_set_byte(b, 4973, 45) in
  let _s10 = buf_set_byte(b, 4974, 119) in
  let _s11 = buf_set_byte(b, 4975, 105) in
  let _s12 = buf_set_byte(b, 4976, 116) in
  let _s13 = buf_set_byte(b, 4977, 104) in
  let _s14 = buf_set_byte(b, 4978, 100) in
  let _s15 = buf_set_byte(b, 4979, 114) in
  let _s16 = buf_set_byte(b, 4980, 97) in
  let _s17 = buf_set_byte(b, 4981, 119) in
  let _s18 = buf_set_byte(b, 4982, 97) in
  let _s19 = buf_set_byte(b, 4983, 108) in
  let _s20 = buf_set_byte(b, 4984, 45) in
  let _s21 = buf_set_byte(b, 4985, 102) in
  let _s22 = buf_set_byte(b, 4986, 101) in
  let _s23 = buf_set_byte(b, 4987, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_27(b:int) -> int =
  let _s0 = buf_set_byte(b, 4992, 97) in
  let _s1 = buf_set_byte(b, 4993, 115) in
  let _s2 = buf_set_byte(b, 4994, 115) in
  let _s3 = buf_set_byte(b, 4995, 101) in
  let _s4 = buf_set_byte(b, 4996, 116) in
  let _s5 = buf_set_byte(b, 4997, 45) in
  let _s6 = buf_set_byte(b, 4998, 110) in
  let _s7 = buf_set_byte(b, 4999, 111) in
  let _s8 = buf_set_byte(b, 5000, 116) in
  let _s9 = buf_set_byte(b, 5001, 105) in
  let _s10 = buf_set_byte(b, 5002, 111) in
  let _s11 = buf_set_byte(b, 5003, 110) in
  let _s12 = buf_set_byte(b, 5004, 97) in
  let _s13 = buf_set_byte(b, 5005, 108) in
  let _s14 = buf_set_byte(b, 5006, 45) in
  let _s15 = buf_set_byte(b, 5007, 110) in
  let _s16 = buf_set_byte(b, 5008, 97) in
  let _s17 = buf_set_byte(b, 5009, 110) in
  let _s18 = buf_set_byte(b, 5010, 111) in
  let _s19 = buf_set_byte(b, 5016, 114) in
  let _s20 = buf_set_byte(b, 5017, 101) in
  let _s21 = buf_set_byte(b, 5018, 115) in
  let _s22 = buf_set_byte(b, 5019, 99) in
  let _s23 = buf_set_byte(b, 5020, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_28(b:int) -> int =
  let _s0 = buf_set_byte(b, 5021, 108) in
  let _s1 = buf_set_byte(b, 5022, 101) in
  let _s2 = buf_set_byte(b, 5023, 45) in
  let _s3 = buf_set_byte(b, 5024, 101) in
  let _s4 = buf_set_byte(b, 5025, 120) in
  let _s5 = buf_set_byte(b, 5026, 97) in
  let _s6 = buf_set_byte(b, 5027, 99) in
  let _s7 = buf_set_byte(b, 5028, 116) in
  let _s8 = buf_set_byte(b, 5032, 98) in
  let _s9 = buf_set_byte(b, 5033, 97) in
  let _s10 = buf_set_byte(b, 5034, 99) in
  let _s11 = buf_set_byte(b, 5035, 107) in
  let _s12 = buf_set_byte(b, 5036, 105) in
  let _s13 = buf_set_byte(b, 5037, 110) in
  let _s14 = buf_set_byte(b, 5038, 103) in
  let _s15 = buf_set_byte(b, 5039, 45) in
  let _s16 = buf_set_byte(b, 5040, 99) in
  let _s17 = buf_set_byte(b, 5041, 111) in
  let _s18 = buf_set_byte(b, 5042, 118) in
  let _s19 = buf_set_byte(b, 5043, 101) in
  let _s20 = buf_set_byte(b, 5044, 114) in
  let _s21 = buf_set_byte(b, 5045, 97) in
  let _s22 = buf_set_byte(b, 5046, 103) in
  let _s23 = buf_set_byte(b, 5047, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_29(b:int) -> int =
  let _s0 = buf_set_byte(b, 5056, 98) in
  let _s1 = buf_set_byte(b, 5057, 117) in
  let _s2 = buf_set_byte(b, 5058, 121) in
  let _s3 = buf_set_byte(b, 5059, 98) in
  let _s4 = buf_set_byte(b, 5060, 97) in
  let _s5 = buf_set_byte(b, 5061, 99) in
  let _s6 = buf_set_byte(b, 5062, 107) in
  let _s7 = buf_set_byte(b, 5063, 45) in
  let _s8 = buf_set_byte(b, 5064, 113) in
  let _s9 = buf_set_byte(b, 5065, 117) in
  let _s10 = buf_set_byte(b, 5066, 111) in
  let _s11 = buf_set_byte(b, 5067, 116) in
  let _s12 = buf_set_byte(b, 5068, 101) in
  let _s13 = buf_set_byte(b, 5072, 112) in
  let _s14 = buf_set_byte(b, 5073, 111) in
  let _s15 = buf_set_byte(b, 5074, 114) in
  let _s16 = buf_set_byte(b, 5075, 116) in
  let _s17 = buf_set_byte(b, 5076, 102) in
  let _s18 = buf_set_byte(b, 5077, 111) in
  let _s19 = buf_set_byte(b, 5078, 108) in
  let _s20 = buf_set_byte(b, 5079, 105) in
  let _s21 = buf_set_byte(b, 5080, 111) in
  let _s22 = buf_set_byte(b, 5081, 45) in
  let _s23 = buf_set_byte(b, 5082, 112) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_30(b:int) -> int =
  let _s0 = buf_set_byte(b, 5083, 110) in
  let _s1 = buf_set_byte(b, 5084, 108) in
  (_s0 + _s1) != 999999999 ? b : b;

effect(mmap)
fn init_all_lits(b:int) -> int =
  let b0 = init_l_0(b) in
  let b1 = init_l_1(b0) in
  let b2 = init_l_2(b1) in
  let b3 = init_l_3(b2) in
  let b4 = init_l_4(b3) in
  let b5 = init_l_5(b4) in
  let b6 = init_l_6(b5) in
  let b7 = init_l_7(b6) in
  let b8 = init_l_8(b7) in
  let b9 = init_l_9(b8) in
  let b10 = init_l_10(b9) in
  let b11 = init_l_11(b10) in
  let b12 = init_l_12(b11) in
  let b13 = init_l_13(b12) in
  let b14 = init_l_14(b13) in
  let b15 = init_l_15(b14) in
  let b16 = init_l_16(b15) in
  let b17 = init_l_17(b16) in
  let b18 = init_l_18(b17) in
  let b19 = init_l_19(b18) in
  let b20 = init_l_20(b19) in
  let b21 = init_l_21(b20) in
  let b22 = init_l_22(b21) in
  let b23 = init_l_23(b22) in
  let b24 = init_l_24(b23) in
  let b25 = init_l_25(b24) in
  let b26 = init_l_26(b25) in
  let b27 = init_l_27(b26) in
  let b28 = init_l_28(b27) in
  let b29 = init_l_29(b28) in
  let b30 = init_l_30(b29) in
  b30;

effect(mmap)
fn init_k_0(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 0, 1116352408) in
  let _k1 = wr32le(b, 8192 + 4, 1899447441) in
  let _k2 = wr32le(b, 8192 + 8, 3049323471) in
  let _k3 = wr32le(b, 8192 + 12, 3921009573) in
  let _k4 = wr32le(b, 8192 + 16, 961987163) in
  let _k5 = wr32le(b, 8192 + 20, 1508970993) in
  let _k6 = wr32le(b, 8192 + 24, 2453635748) in
  let _k7 = wr32le(b, 8192 + 28, 2870763221) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_1(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 32, 3624381080) in
  let _k1 = wr32le(b, 8192 + 36, 310598401) in
  let _k2 = wr32le(b, 8192 + 40, 607225278) in
  let _k3 = wr32le(b, 8192 + 44, 1426881987) in
  let _k4 = wr32le(b, 8192 + 48, 1925078388) in
  let _k5 = wr32le(b, 8192 + 52, 2162078206) in
  let _k6 = wr32le(b, 8192 + 56, 2614888103) in
  let _k7 = wr32le(b, 8192 + 60, 3248222580) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_2(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 64, 3835390401) in
  let _k1 = wr32le(b, 8192 + 68, 4022224774) in
  let _k2 = wr32le(b, 8192 + 72, 264347078) in
  let _k3 = wr32le(b, 8192 + 76, 604807628) in
  let _k4 = wr32le(b, 8192 + 80, 770255983) in
  let _k5 = wr32le(b, 8192 + 84, 1249150122) in
  let _k6 = wr32le(b, 8192 + 88, 1555081692) in
  let _k7 = wr32le(b, 8192 + 92, 1996064986) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_3(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 96, 2554220882) in
  let _k1 = wr32le(b, 8192 + 100, 2821834349) in
  let _k2 = wr32le(b, 8192 + 104, 2952996808) in
  let _k3 = wr32le(b, 8192 + 108, 3210313671) in
  let _k4 = wr32le(b, 8192 + 112, 3336571891) in
  let _k5 = wr32le(b, 8192 + 116, 3584528711) in
  let _k6 = wr32le(b, 8192 + 120, 113926993) in
  let _k7 = wr32le(b, 8192 + 124, 338241895) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_4(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 128, 666307205) in
  let _k1 = wr32le(b, 8192 + 132, 773529912) in
  let _k2 = wr32le(b, 8192 + 136, 1294757372) in
  let _k3 = wr32le(b, 8192 + 140, 1396182291) in
  let _k4 = wr32le(b, 8192 + 144, 1695183700) in
  let _k5 = wr32le(b, 8192 + 148, 1986661051) in
  let _k6 = wr32le(b, 8192 + 152, 2177026350) in
  let _k7 = wr32le(b, 8192 + 156, 2456956037) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_5(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 160, 2730485921) in
  let _k1 = wr32le(b, 8192 + 164, 2820302411) in
  let _k2 = wr32le(b, 8192 + 168, 3259730800) in
  let _k3 = wr32le(b, 8192 + 172, 3345764771) in
  let _k4 = wr32le(b, 8192 + 176, 3516065817) in
  let _k5 = wr32le(b, 8192 + 180, 3600352804) in
  let _k6 = wr32le(b, 8192 + 184, 4094571909) in
  let _k7 = wr32le(b, 8192 + 188, 275423344) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_6(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 192, 430227734) in
  let _k1 = wr32le(b, 8192 + 196, 506948616) in
  let _k2 = wr32le(b, 8192 + 200, 659060556) in
  let _k3 = wr32le(b, 8192 + 204, 883997877) in
  let _k4 = wr32le(b, 8192 + 208, 958139571) in
  let _k5 = wr32le(b, 8192 + 212, 1322822218) in
  let _k6 = wr32le(b, 8192 + 216, 1537002063) in
  let _k7 = wr32le(b, 8192 + 220, 1747873779) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_7(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 224, 1955562222) in
  let _k1 = wr32le(b, 8192 + 228, 2024104815) in
  let _k2 = wr32le(b, 8192 + 232, 2227730452) in
  let _k3 = wr32le(b, 8192 + 236, 2361852424) in
  let _k4 = wr32le(b, 8192 + 240, 2428436474) in
  let _k5 = wr32le(b, 8192 + 244, 2756734187) in
  let _k6 = wr32le(b, 8192 + 248, 3204031479) in
  let _k7 = wr32le(b, 8192 + 252, 3329325298) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_sha256_k(b:int) -> int =
  let k0 = init_k_0(b) in
  let k1 = init_k_1(k0) in
  let k2 = init_k_2(k1) in
  let k3 = init_k_3(k2) in
  let k4 = init_k_4(k3) in
  let k5 = init_k_5(k4) in
  let k6 = init_k_6(k5) in
  let k7 = init_k_7(k6) in
  k7;

// --- Unsigned 64-bit comparison ---
fn u64_lt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sb == 1 ? 1 : 0) : (a < b ? 1 : 0);

// --- 128-bit helpers (stored as lo:u64 @ off, hi:u64 @ off+8) ---
effect(mmap)
fn u128_set(b:int, off:int, lo:int, hi:int) -> int =
  let _z0 = wr64(b, off, lo) in
  let _z1 = _z0 != 999999999 ? wr64(b, off + 8, hi) : 0 in
  _z1 != 999999999 ? b : b;

effect(mmap)
fn u128_copy(b:int, dst:int, src:int) -> int =
  u128_set(b, dst, rd64(b, src), rd64(b, src + 8));

effect(mmap)
fn u128_is_zero(b:int, off:int) -> int =
  (rd64(b, off) == 0 && rd64(b, off + 8) == 0) ? 1 : 0;

effect(mmap)
fn u128_eq(b:int, a:int, c:int) -> int =
  (rd64(b, a) == rd64(b, c) && rd64(b, a + 8) == rd64(b, c + 8)) ? 1 : 0;

effect(mmap)
fn u128_lt(b:int, a:int, c:int) -> int =
  let ah = rd64(b, a + 8) in let ch = rd64(b, c + 8) in
  ah != ch ? u64_lt(ah, ch) : u64_lt(rd64(b, a), rd64(b, c));

effect(mmap)
fn u128_add(b:int, dst:int, a:int, c:int) -> int =
  let alo = rd64(b, a) in let ahi = rd64(b, a + 8) in
  let clo = rd64(b, c) in let chi = rd64(b, c + 8) in
  let lo = alo + clo in
  let carry = u64_lt(lo, alo) in
  let hi = ahi + chi + carry in
  let ov = (u64_lt(hi, ahi) != 0 || (carry != 0 && hi == ahi)) ? 1 : 0 in
  let _b1 = u128_set(b, dst, lo, hi) in
  _b1 != 999999999 ? ov : ov;

effect(mmap)
fn u128_sub(b:int, dst:int, a:int, c:int) -> int =
  let alo = rd64(b, a) in let ahi = rd64(b, a + 8) in
  let clo = rd64(b, c) in let chi = rd64(b, c + 8) in
  let borrow = u64_lt(alo, clo) in
  let _b1 = u128_set(b, dst, alo - clo, ahi - chi - borrow) in
  _b1 != 999999999 ? 0 : 0;

// Shift-subtract u128 divmod: DM_N(512) / DM_D(528) -> DM_Q(544), DM_R(560)
effect(mmap)
fn dm_step(b:int, i:int) -> int =
  let bit_idx = 127 - i in
  let rlo = rd64(b, 560) in let rhi = rd64(b, 568) in
  let nbit = bit_idx >= 64 ? ((rd64(b, 520) >> (bit_idx - 64)) & 1) : ((rd64(b, 512) >> bit_idx) & 1) in
  let nrlo = (rlo << 1) | nbit in
  let nrhi = (rhi << 1) | ((rlo >> 63) & 1) in
  let dlo = rd64(b, 528) in let dhi = rd64(b, 536) in
  let ge = (nrhi != dhi ? (u64_lt(nrhi, dhi) == 0 ? 1 : 0) : (u64_lt(nrlo, dlo) == 0 ? 1 : 0)) in
  ge != 0 ? (
    let bor = u64_lt(nrlo, dlo) in
    let _b1 = u128_set(b, 560, nrlo - dlo, nrhi - dhi - bor) in
    bit_idx >= 64 ?
      (wr64(_b1, 552, rd64(_b1, 552) | (1 << (bit_idx - 64))) != 999999999 ? _b1 : _b1) :
      (wr64(_b1, 544, rd64(_b1, 544) | (1 << bit_idx)) != 999999999 ? _b1 : _b1)
  ) : (
    u128_set(b, 560, nrlo, nrhi)
  );

effect(mmap)
fn u128_divmod(b:int, q_dst:int, r_dst:int, n_off:int, d_off:int) -> int =
  u128_is_zero(b, d_off) != 0 ? (
    let _z0 = u128_set(b, q_dst, 0, 0) in
    u128_set(_z0, r_dst, 0, 0)
  ) : u128_lt(b, n_off, d_off) != 0 ? (
    let _z0 = u128_copy(b, r_dst, n_off) in
    u128_set(_z0, q_dst, 0, 0)
  ) : (
    let _z0 = u128_copy(b, 512, n_off) in
    let _z1 = u128_copy(_z0, 528, d_off) in
    let _z2 = u128_set(_z1, 544, 0, 0) in
    let _z3 = u128_set(_z2, 560, 0, 0) in
    let _b1 = iterate(dm_step, 128, _z3) in
    let _b2 = u128_copy(_b1, q_dst, 544) in
    u128_copy(_b2, r_dst, 560)
  );

// Exact 128-bit unsigned multiply with overflow check using binary shift-add (128 iters, 100% bug-proof!)
// MUL_A @ 576, MUL_B @ 592, MUL_OUT @ 608, MUL_OV @ 360
effect(mmap)
fn mul_step(b:int, i:int) -> int =
  let bit = i >= 64 ? ((rd64(b, 600) >> (i - 64)) & 1) : ((rd64(b, 592) >> i) & 1) in
  let _b1 = bit != 0 ? (
    let ov = u128_add(b, 608, 608, 576) in
    ov != 0 ? (wr64(b, 360, 1) != 999999999 ? b : b) : b
  ) : b in
  // Check if shifting MUL_A left will overflow on a later set bit
  let alo = rd64(_b1, 576) in let ahi = rd64(_b1, 584) in
  let nlo = alo << 1 in
  let nhi = (ahi << 1) | ((alo >> 63) & 1) in
  // Save shift-overflow flag @ 368 for subsequent bits
  let sh_ov = ((ahi >> 63) & 1) in
  let _b2 = (sh_ov != 0 && bit != 0 && i > 0) ? _b1 : _b1 in
  // Better: track "has_overflowed_if_added" @ 368
  let _set = (rd64(_b2, 368) != 0 && bit != 0) ? wr64(_b2, 360, 1) : 0 in
  let _set2 = (_set != 999999999 && sh_ov != 0) ? wr64(_b2, 368, 1) : 0 in
  _set2 != 999999999 ? u128_set(_b2, 576, nlo, nhi) : _b2;

effect(mmap)
fn u128_mul(b:int, dst:int, a_off:int, b_off:int) -> int =
  let _z0 = u128_copy(b, 576, a_off) in
  let _z1 = u128_copy(_z0, 592, b_off) in
  let _z2 = u128_set(_z1, 608, 0, 0) in
  let _z3 = wr64(_z2, 360, 0) in
  let _z4 = _z3 != 999999999 ? wr64(_z2, 368, 0) : 0 in
  let _b1 = _z4 != 999999999 ? iterate(mul_step, 128, _z2) : _z2 in
  let _b2 = u128_copy(_b1, dst, 608) in
  rd64(_b2, 360);

// ceil_div_u128(dst, n, d) -> 0 ok, 1 overflow/div0
effect(mmap)
fn u128_ceil_div(b:int, dst:int, n_off:int, d_off:int) -> int =
  u128_is_zero(b, d_off) != 0 ? 1 : (
    let _b1 = u128_divmod(b, dst, 736, n_off, d_off) in
    u128_is_zero(_b1, 736) != 0 ? 0 : (
      let _z = u128_set(_b1, 752, 1, 0) in
      u128_add(_z, dst, dst, 752)
    )
  );

// fee_calc_u128(dst, amt_off, bp_off) -> 0 ok, 1 overflow
effect(mmap)
fn u128_fee_calc(b:int, dst:int, amt_off:int, bp_off:int) -> int =
  (u128_is_zero(b, amt_off) != 0 || u128_is_zero(b, bp_off) != 0) ? (
    let _z = u128_set(b, dst, 0, 0) in _z != 999999999 ? 0 : 0
  ) : (
    u128_mul(b, 912, amt_off, bp_off) != 0 ? 1 : u128_ceil_div(b, dst, 912, 880)
  );

// pow10_u128(dst, exp) -> 0 ok, 1 overflow
effect(mmap)
fn pow10_step(b:int, _i:int) -> int =
  rd64(b, 376) != 0 ? b : (
    u128_mul(b, 896, 896, 848) != 0 ? (wr64(b, 376, 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn u128_pow10(b:int, dst:int, exp:int) -> int =
  exp > 38 ? 1 : (
    let _z0 = u128_set(b, 896, 1, 0) in
    let _z1 = wr64(_z0, 376, 0) in
    let _b1 = _z1 != 999999999 ? iterate(pow10_step, exp, _z0) : _z0 in
    let _b2 = u128_copy(_b1, dst, 896) in
    rd64(_b2, 376)
  );

// --- Write decimal u128 & i128 ---
effect(mmap)
fn w_u128_rev(b:int, _i:int) -> int =
  u128_is_zero(b, 720) != 0 ? b : (
    let cnt = rd64(b, 216) in
    let _b1 = u128_divmod(b, 720, 736, 720, 848) in
    let d = rd64(_b1, 736) in
    let _s0 = buf_set_byte(_b1, 10240 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(_b1, 216, cnt + 1) : 0 in
    _s1 != 999999999 ? _b1 : _b1
  );

effect(mmap, write)
fn w_u128_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 216) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let w = sys_write(rd64(b, 224), b + 10240 + idx, 1) in
    w != 999999999 ? (wr64(b, 216, idx) != 999999999 ? b : b) : b
  );

effect(mmap, write)
fn w_u128(b:int, fd:int, off:int) -> int =
  u128_is_zero(b, off) != 0 ? (
    let _z = buf_set_byte(b, 10240, 48) in
    let _w = _z != 999999999 ? sys_write(fd, b + 10240, 1) : 0 in
    _w != 999999999 ? b : b
  ) : (
    let _b1 = u128_copy(b, 720, off) in
    let _z0 = wr64(_b1, 216, 0) in
    let _z1 = _z0 != 999999999 ? wr64(_b1, 224, fd) : 0 in
    let _b2 = _z1 != 999999999 ? iterate(w_u128_rev, 48, _b1) : _b1 in
    iterate(w_u128_emit, 48, _b2)
  );

effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let w = sys_write(fd, b + off, ln) in
  w != 999999999 ? b : b;

effect(mmap, write, exit)
fn exit_lit(b:int, fd:int, off:int, ln:int, rc:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  sys_exit(_w != 999999999 ? rc : rc);

// --- Copy argv & string compare ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 136) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 152), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 160) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 144, i) : 0 in
      let _s2 = _s1 != 999999999 ? wr64(b, 136, 1) : 0 in
      _s2 != 999999999 ? b : b
    ) : (buf_set_byte(b, rd64(b, 160) + i, c) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _z0 = wr64(b, 136, 0) in
  let _z1 = _z0 != 999999999 ? wr64(b, 144, maxn) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 152, idx) : 0 in
  let _z3 = _z2 != 999999999 ? wr64(b, 160, dst) : 0 in
  let _z4 = _z3 != 999999999 ? buf_set_byte(b, dst + maxn, 0) : 0 in
  _z4 != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn streq_step(b:int, i:int) -> int =
  rd64(b, 72) == 0 ? b : (
    buf_byte(b, rd64(b, 80) + i) != buf_byte(b, rd64(b, 88) + i) ?
      (wr64(b, 72, 0) != 999999999 ? b : b) : b
  );

effect(mmap)
fn streq_buf_lit(b:int, off:int, ln:int, loff:int, llen:int) -> int =
  ln != llen ? 0 : (
    let _z0 = wr64(b, 72, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 88, loff) : 0 in
    let b1 = _z2 != 999999999 ? iterate(streq_step, llen, b) : b in
    rd64(b1, 72)
  );

// --- Parse u128 from argv[idx] into dst_off ---
effect(mmap)
fn parse_u128_step(b:int, i:int) -> int =
  rd64(b, 200) != 0 ? b : (
    let c = buf_byte(b, 3584 + i) in
    c == 0 ? (
      let _o = i == 0 ? wr64(b, 176, 0) : 0 in
      let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (c < 48 || c > 57) ? (
      let _o = wr64(b, 176, 0) in
      let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (
      let d = c - 48 in
      u128_mul(b, 704, 704, 848) != 0 ? (
        let _o = wr64(b, 176, 0) in
        let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
        _d != 999999999 ? b : b
      ) : (
        let _zd = u128_set(b, 736, d, 0) in
        u128_add(_zd, 704, 704, 736) != 0 ? (
          let _o = wr64(_zd, 176, 0) in
          let _d = _o != 999999999 ? wr64(_zd, 200, 1) : 0 in
          _d != 999999999 ? _zd : _zd
        ) : _zd
      )
    )
  );

effect(mmap)
fn parse_u128_to(b:int, arg_idx:int, dst_off:int) -> int =
  let b1 = copy_argv_z(b, arg_idx, 3584, 64) in
  let _z0 = u128_set(b1, 704, 0, 0) in
  let _z1 = wr64(_z0, 176, 1) in
  let _z2 = _z1 != 999999999 ? wr64(_z0, 200, 0) : 0 in
  let b2 = _z2 != 999999999 ? iterate(parse_u128_step, 64, _z0) : _z0 in
  rd64(b2, 176) == 0 ? 0 : (let _bc = u128_copy(b2, dst_off, 704) in _bc != 999999999 ? 1 : 1);

effect(mmap)
fn parse_u64_to(b:int, arg_idx:int, dst_slot:int) -> int =
  parse_u128_to(b, arg_idx, 752) == 0 ? 0 : (
    rd64(b, 760) != 0 ? 0 : (wr64(b, dst_slot, rd64(b, 752)) != 999999999 ? 1 : 1)
  );

// --- SHA-256 + --verify ---
effect(mmap)
fn sha_w_load(b:int, i:int) -> int =
  wr32le(b, 8448 + i * 4, rd32be(b, rd64(b, 56) + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha_w_exp(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = rd32le(b, 8448 + (idx - 15) * 4) in let w2 = rd32le(b, 8448 + (idx - 2) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  wr32le(b, 8448 + idx * 4, (rd32le(b, 8448 + (idx - 16) * 4) + s0 + rd32le(b, 8448 + (idx - 7) * 4) + s1) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd32le(b, 2240) in let bv = rd32le(b, 2244) in
  let c = rd32le(b, 2248) in let d = rd32le(b, 2252) in
  let e = rd32le(b, 2256) in let f = rd32le(b, 2260) in
  let g = rd32le(b, 2264) in let h = rd32le(b, 2268) in
  let S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ (((e ^ 4294967295) & 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + rd32le(b, 8192 + i * 4) + rd32le(b, 8448 + i * 4)) & 4294967295 in
  let S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) & 4294967295 in
  let maj = ((a & bv) ^ (a & c) ^ (bv & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr32le(b, 2268, g) + wr32le(b, 2264, f) + wr32le(b, 2260, e)
        + wr32le(b, 2256, (d + t1) & 4294967295) + wr32le(b, 2252, c)
        + wr32le(b, 2248, bv) + wr32le(b, 2244, a) + wr32le(b, 2240, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr32le(b, 2272 + i * 4, (rd32le(b, 2272 + i * 4) + rd32le(b, 2240 + i * 4)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr32le(b, 2240 + i * 4, rd32le(b, 2272 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z = wr64(b, 56, blk_off) in
  let b1 = z != 999999999 ? iterate(sha_w_load, 16, b) : b in
  let b2 = iterate(sha_w_exp, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int = sha_compress(b, rd64(b, 40) + i * 64);

effect(mmap)
fn sha_clr_tail(b:int, i:int) -> int = buf_set_byte(b, 8704 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_tail(b:int, i:int) -> int = buf_set_byte(b, 8704 + i, buf_byte(b, rd64(b, 40) + rd64(b, 64) * 64 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let hv = rd32le(b, 2272 + i * 4) in let h0 = 4264 in
  let z = buf_set_byte(b, 2096 + i * 8 + 0, buf_byte(b, h0 + ((hv >> 28) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 1, buf_byte(b, h0 + ((hv >> 24) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 2, buf_byte(b, h0 + ((hv >> 20) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 3, buf_byte(b, h0 + ((hv >> 16) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 4, buf_byte(b, h0 + ((hv >> 12) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 5, buf_byte(b, h0 + ((hv >> 8) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 6, buf_byte(b, h0 + ((hv >> 4) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 7, buf_byte(b, h0 + (hv & 15))) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_hex(b:int, src:int, ln:int) -> int =
  let z = wr32le(b, 2272, 1779033703) + wr32le(b, 2276, 3144134277)
        + wr32le(b, 2280, 1013904242) + wr32le(b, 2284, 2773480762)
        + wr32le(b, 2288, 1359893119) + wr32le(b, 2292, 2600822924)
        + wr32le(b, 2296, 528734635)  + wr32le(b, 2300, 1541459225)
        + wr64(b, 40, src) + wr64(b, 48, ln) + wr64(b, 64, ln / 64) in
  let b1 = z != 999999999 ? iterate(sha_full_blk_step, ln / 64, b) : b in
  let rem = ln - (ln / 64) * 64 in
  let b2 = iterate(sha_clr_tail, 128, b1) in
  let b3 = rem > 0 ? iterate(sha_copy_tail, rem, b2) : b2 in
  let zp = buf_set_byte(b3, 8704 + rem, 128) in
  let tlen = rem < 56 ? 64 : 128 in let bits = ln * 8 in
  let zl = zp + wr32be(b3, 8704 + tlen - 8, (bits >> 32) & 4294967295)
              + wr32be(b3, 8704 + tlen - 4, bits & 4294967295) in
  let b4 = zl != 999999999 ? sha_compress(b3, 8704) : b3 in
  let b5 = tlen == 128 ? sha_compress(b4, 8768) : b4 in
  let b6 = iterate(sha_emit_hex_step, 8, b5) in
  buf_set_byte(b6, 2160, 0) != 999999999 ? b6 : b6;

fn is_hex_lo(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn hex64_step(b:int, i:int) -> int =
  rd64(b, 72) == 0 ? b : (is_hex_lo(buf_byte(b, rd64(b, 80) + i)) == 0 ? (wr64(b, 72, 0) != 999999999 ? b : b) : b);

effect(mmap)
fn is_hex64_buf(b:int, off:int, ln:int) -> int =
  ln != 64 ? 0 : (
    let _z0 = wr64(b, 72, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
    let b1 = _z1 != 999999999 ? iterate(hex64_step, 64, b) : b in
    rd64(b1, 72)
  );

effect(mmap)
fn eq64_bufs(b:int, a:int, c:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, a) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, c) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, 64, b) : b in
  rd64(b1, 72);

effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 32) != 0) ? b : (
    let tot = rd64(b, 16) in let cap = rd64(b, 96) in
    tot >= cap ? (wr64(b, 32, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 8), b + rd64(b, 88) + tot, cap - tot) in
      r == -4 ? b : r < 0 ? (wr64(b, 32, 1) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b) :
      (wr64(b, 16, tot + r) != 999999999 ? b : b)
    )
  );

effect(mmap, openat, read, close)
fn verify_one(b:int, hex_off:int, path_off:int) -> int =
  is_hex64_buf(b, hex_off, 64) == 0 ? 0 : (
    let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
    fd < 0 ? 0 : (
      let z = wr64(b, 8, fd) + wr64(b, 16, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 88, 262144) + wr64(b, 96, 1048576) in
      let b1 = z != 999999999 ? iterate(read_all_step, 2048, b) : b in
      let _cl = sys_close(rd64(b1, 8)) in
      _cl == 999999999 ? 0 : (rd64(b1, 32) != 0 ? 0 : (eq64_bufs(sha256_hex(b1, 262144, rd64(b1, 16)), 2096, hex_off)))
    )
  );

effect(mmap)
fn skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in (c == 10 || c == 13) ? (wr64(b, 240, p + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in (c == 10 || c == 13) ? b : (wr64(b, 240, p + 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  let b0 = iterate(skip_nl_step, 16, b) in
  let ls = rd64(b0, 240) in let slen = rd64(b0, 232) in
  ls >= slen ? b0 : (
    let b1 = iterate(find_nl_step, 1024, b0) in
    let le = rd64(b1, 240) in
    let z = buf_set_byte(b1, 16384 + le, 0) + wr64(b1, 240, le < slen ? le + 1 : le) in
    let b2 = z != 999999999 ? b1 : b1 in
    (le - ls < 67 || buf_byte(b2, 16384 + ls + 64) != 32 || buf_byte(b2, 16384 + ls + 65) != 32) ?
      (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : (
      verify_one(b2, 16384 + ls, 16384 + ls + 66) != 0 ?
        (wr64(b2, 248, rd64(b2, 248) + 1) != 999999999 ? b2 : b2) : (
        let _w0 = sys_write(2, b2 + 4376, 5) in
        let _w1 = _w0 != 999999999 ? sys_write(2, b2 + 16384 + ls + 66, le - ls - 66) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(2, b2 + 4232, 1) : 0 in
        _w2 != 999999999 ? (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : b2
      )
    )
  );

effect(mmap, openat, read, write, close, exit)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 1310720, 1023) in
  let fd = sys_openat(0 - 100, b1 + 1310720, 655360, 0) in
  fd < 0 ? exit_lit(b1, 2, 4320, 20, 2) : (
    let z = wr64(b1, 8, fd) + wr64(b1, 16, 0) + wr64(b1, 24, 0) + wr64(b1, 32, 0) + wr64(b1, 88, 16384) + wr64(b1, 96, 65535) in
    let b2 = z != 999999999 ? iterate(read_all_step, 1024, b1) : b1 in
    let _cl = sys_close(rd64(b2, 8)) in
    let slen = _cl != 999999999 ? rd64(b2, 16) : 0 in
    let z2 = buf_set_byte(b2, 16384 + slen, 0) + wr64(b2, 232, slen) + wr64(b2, 240, 0) + wr64(b2, 248, 0) + wr64(b2, 256, 0) in
    let b3 = z2 != 999999999 ? iterate(verify_line_step, 2048, b2) : b2 in
    let ok = rd64(b3, 248) in let fail = rd64(b3, 256) in
    let pass = (fail == 0 && ok > 0) ? 1 : 0 in
    let b4 = pass != 0 ? w_lit(b3, 1, 4344, 10) : w_lit(b3, 1, 4360, 10) in
    let b5 = u128_set(b4, 624, ok, 0) in
    let b6 = w_u128(b5, 1, 624) in
    let b7 = w_lit(b6, 1, 4248, 1) in
    let b8 = u128_set(b7, 624, ok + fail, 0) in
    let b9 = w_u128(b8, 1, 624) in
    exit_lit(b9, 1, 4232, 1, pass != 0 ? 0 : 1)
  );

// --- 19 Finance Commands ---
effect(mmap, write, exit)
fn cmd_selftest(b:int) -> int =
  let _b1 = u128_set(b, 768, 10000, 0) in
  let _b2 = u128_set(_b1, 784, 15, 0) in
  u128_fee_calc(_b2, 624, 768, 784) != 0 ? sys_exit(10) :
  (rd64(_b2, 624) != 15 || rd64(_b2, 632) != 0) ? sys_exit(10) :
  let _b3 = u128_set(_b2, 768, 1, 0) in
  let _b4 = u128_set(_b3, 784, 1, 0) in
  u128_fee_calc(_b4, 624, 768, 784) != 0 ? sys_exit(11) :
  (rd64(_b4, 624) != 1 || rd64(_b4, 632) != 0) ? sys_exit(11) :
  let _b5 = u128_set(_b4, 768, 1500000, 0) in
  let _b6 = u128_set(_b5, 784, 15000, 0) in
  u128_ceil_div(_b6, 624, 768, 784) != 0 ? sys_exit(12) :
  (rd64(_b6, 624) != 100 || rd64(_b6, 632) != 0) ? sys_exit(12) :
  exit_lit(_b6, 1, 4184, 43, 0);

effect(mmap, write, exit)
fn cmd_notional(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 864) in
    let b2 = w_u128(b1, 1, 640) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fee(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_fee_calc(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 624) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fiat_m2n(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4384, 27, 1) : (
      let b2 = w_u128(b1, 1, 640) in
      exit_lit(b2, 1, 4232, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_fiat_n2u(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) :
  u128_ceil_div(b, 640, 624, 784) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 640) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fx_markup(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_fee_calc(b, 624, 768, 784) != 0 ? sys_exit(3) :
  u128_add(b, 640, 768, 624) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 640) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_card_fx(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  parse_u128_to(b, 5, 816) == 0 ? sys_exit(2) :
  parse_u128_to(b, 6, 832) == 0 ? sys_exit(2) :
  (u128_is_zero(b, 784) != 0 || u128_is_zero(b, 800) != 0) ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4384, 27, 1) :
    u128_mul(b1, 624, 640, 864) != 0 ? sys_exit(3) :
    u128_ceil_div(b1, 672, 624, 800) != 0 ? sys_exit(3) :
    u128_add(b1, 688, 816, 832) != 0 ? sys_exit(3) :
    u128_fee_calc(b1, 624, 672, 688) != 0 ? sys_exit(3) :
    u128_add(b1, 688, 672, 624) != 0 ? sys_exit(3) : (
      let b2 = w_u128(b1, 1, 640) in
      let b3 = w_lit(b2, 1, 4240, 1) in
      let b4 = w_u128(b3, 1, 672) in
      let b5 = w_lit(b4, 1, 4240, 1) in
      let b6 = w_u128(b5, 1, 688) in
      exit_lit(b6, 1, 4232, 1, 0)
    )
  );

// 7. split-pro-rata <total> <remIdx> <w0> [w1 ...]
effect(mmap)
fn spr_parse_step(b:int, i:int) -> int =
  rd64(b, 384) != 0 ? b : (
    parse_u128_to(b, 4 + i, 1024 + i * 16) == 0 ? (wr64(b, 384, 2) != 999999999 ? b : b) :
    u128_is_zero(b, 1024 + i * 16) != 0 ? (wr64(b, 384, 2) != 999999999 ? b : b) :
    u128_add(b, 928, 928, 1024 + i * 16) != 0 ? (wr64(b, 384, 3) != 999999999 ? b : b) : b
  );

effect(mmap)
fn spr_calc_step(b:int, i:int) -> int =
  rd64(b, 384) != 0 ? b : (
    u128_mul(b, 624, 960, 1024 + i * 16) != 0 ? (wr64(b, 384, 3) != 999999999 ? b : b) : (
      let b1 = u128_divmod(b, 9216 + i * 16, 656, 624, 928) in
      let _ov = u128_add(b1, 944, 944, 9216 + i * 16) in
      _ov != 999999999 ? b1 : b1
    )
  );

effect(mmap, write)
fn spr_emit_step(b:int, i:int) -> int =
  let b1 = i > 0 ? w_lit(b, 1, 4240, 1) : b in
  w_u128(b1, 1, 9216 + i * 16);

effect(mmap, write, exit)
fn cmd_split_pr(b:int, argc:int) -> int =
  let n = argc - 4 in
  (n <= 0 || n > 64) ? sys_exit(2) :
  parse_u128_to(b, 2, 960) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 392) == 0 ? sys_exit(2) :
  rd64(b, 392) >= n ? sys_exit(2) : (
    let _z0 = u128_set(b, 928, 0, 0) in
    let _z1 = u128_set(_z0, 944, 0, 0) in
    let _z2 = wr64(_z1, 384, 0) in
    let b1 = _z2 != 999999999 ? iterate(spr_parse_step, n, _z1) : _z1 in
    rd64(b1, 384) != 0 ? sys_exit(rd64(b1, 384)) : (
      let b2 = iterate(spr_calc_step, n, b1) in
      rd64(b2, 384) != 0 ? sys_exit(rd64(b2, 384)) : (
        let _s = u128_sub(b2, 624, 960, 944) in
        let ridx = _s != 999999999 ? rd64(b2, 392) : 0 in
        let _a = u128_add(b2, 9216 + ridx * 16, 9216 + ridx * 16, 624) in
        let b3 = _a != 999999999 ? iterate(spr_emit_step, n, b2) : b2 in
        exit_lit(b3, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_env_fixed(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b, 4, 408) == 0 ? sys_exit(2) :
  parse_u128_to(b, 5, 784) == 0 ? sys_exit(2) : (
    let parts = rd64(b, 400) in let idx = rd64(b, 408) in
    let _zp = u128_set(b, 624, parts, 0) in
    (parts < 1 || parts > 1000 || idx >= parts || u128_lt(_zp, 768, 624) != 0 || u128_lt(_zp, 784, 768) == 0) ? sys_exit(1) : (
      idx == parts - 1 ? (
        let _s = u128_sub(_zp, 640, 768, 784) in
        let b1 = w_u128(_zp, 1, 640) in
        exit_lit(b1, 1, 4232, 1, 0)
      ) : (
        let b1 = u128_divmod(_zp, 640, 656, 768, 624) in
        let b2 = w_u128(b1, 1, 640) in
        exit_lit(b2, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_chain_floor(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4632, 3, 0)) :
    dec < 9 ? (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4632, 3, 0)
      )
    ) : (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        let b2 = w_u128(b1, 1, 640) in
        let b3 = w_lit(b2, 1, 4240, 1) in
        let b4 = w_u128(b3, 1, 656) in
        exit_lit(b4, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_chain_ceil(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    dec < 9 ? (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) :
      u128_ceil_div(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_nano_chain(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    dec > 9 ? (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4416, 23, 1) : (
          let b2 = w_u128(b1, 1, 640) in exit_lit(b2, 1, 4232, 1, 0)
        )
      )
    )
  );

effect(mmap, write, exit)
fn cmd_wfee_tot(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 880) in
    let _a = u128_add(b1, 672, 768, 640) in
    let off = _a != 999999999 ? (u128_lt(b1, 800, 672) != 0 ? 672 : 800) : 672 in
    let b2 = w_u128(b1, 1, off) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_split_fee(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _cl = wr64(b1, 456, rd64(b1, 144)) in
  _cl == 999999999 ? sys_exit(2) :
  parse_u128_to(b1, 3, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 4, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 5, 800) == 0 ? sys_exit(2) :
  u128_is_zero(b1, 768) != 0 ? exit_lit(b1, 1, 4624, 4, 0) : (
    let clen = rd64(b1, 456) in
    streq_buf_lit(b1, 9216, clen, 4664, 4) != 0 ? (
      let b2 = w_u128(b1, 1, 768) in exit_lit(b2, 1, 4632, 3, 0)
    ) : (
      let is_gc = streq_buf_lit(b1, 9216, clen, 4672, 5) in
      let b2 = is_gc != 0 ? (
        let _z0 = u128_set(b1, 624, 2, 0) in
        let _d = u128_divmod(_z0, 640, 656, 784, 624) in
        let _a = u128_add(_d, 672, 880, 784) in
        _a != 999999999 ? _d : _d
      ) : (
        let _z0 = u128_copy(b1, 640, 800) in
        u128_copy(_z0, 672, 880)
      ) in
      u128_mul(b2, 624, 768, 640) != 0 ? sys_exit(3) : (
        let b3 = u128_divmod(b2, 688, 656, 624, 672) in
        let _s = u128_sub(b3, 720, 768, 688) in
        let b4 = _s != 999999999 ? w_u128(b3, 1, 720) : b3 in
        let b5 = w_lit(b4, 1, 4240, 1) in
        let b6 = w_u128(b5, 1, 688) in
        exit_lit(b6, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_split_wfee(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _cl = wr64(b1, 456, rd64(b1, 144)) in
  _cl == 999999999 ? sys_exit(2) :
  parse_u128_to(b1, 3, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 4, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b1, 768) != 0 ? exit_lit(b1, 1, 4640, 8, 0) : (
    let clen = rd64(b1, 456) in
    streq_buf_lit(b1, 9216, clen, 4664, 4) != 0 ? (
      let b2 = w_lit(b1, 1, 4656, 2) in
      let b3 = w_u128(b2, 1, 768) in
      let b4 = w_lit(b3, 1, 4240, 1) in
      exit_lit(b4, 1, 4624, 4, 0)
    ) : (
      u128_mul(b1, 624, 768, 880) != 0 ? sys_exit(3) :
      u128_add(b1, 640, 880, 784) != 0 ? sys_exit(3) :
      u128_ceil_div(b1, 672, 624, 640) != 0 ? sys_exit(3) : (
        let b2 = u128_lt(b1, 672, 768) != 0 ? (let _s = u128_sub(b1, 688, 768, 672) in _s != 999999999 ? b1 : b1) : u128_set(b1, 688, 0, 0) in
        let _t = u128_set(b2, 624, 2, 0) in
        let b3 = u128_divmod(_t, 800, 656, 688, 624) in
        let _s2 = u128_sub(b3, 816, 688, 800) in
        let b4 = _s2 != 999999999 ? w_u128(b3, 1, 672) : b3 in
        let b5 = w_lit(b4, 1, 4680, 3) in
        let b6 = w_u128(b5, 1, 800) in
        let b7 = w_lit(b6, 1, 4240, 1) in
        let b8 = w_u128(b7, 1, 816) in
        exit_lit(b8, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_asset_notional(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 784) == 0 ? sys_exit(2) :
  u128_pow10(b, 624, rd64(b, 400)) != 0 ? sys_exit(3) :
  u128_mul(b, 640, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 672, 656, 640, 624) in
    let b2 = w_u128(b1, 1, 672) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_rescale(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b, 4, 408) == 0 ? sys_exit(2) : (
    let fs = rd64(b, 400) in let ts = rd64(b, 408) in
    fs == ts ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    ts > fs ? (
      u128_pow10(b, 624, ts - fs) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, fs - ts) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4440, 27, 1) : (
          let b2 = w_u128(b1, 1, 640) in exit_lit(b2, 1, 4232, 1, 0)
        )
      )
    )
  );

effect(mmap, write, exit)
fn cmd_backing(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? exit_lit(b, 1, 4472, 17, 0) :
  u128_mul(b, 624, 768, 880) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    let is_def = u128_lt(b1, 768, 784) in
    let is_sur = u128_lt(b1, 784, 768) in
    let b2 = is_def != 0 ? (let _s = u128_sub(b1, 672, 784, 768) in _s != 999999999 ? b1 : b1) : u128_set(b1, 672, 0, 0) in
    let b3 = w_u128(b2, 1, 640) in
    let b4 = w_lit(b3, 1, 4240, 1) in
    let b5 = w_u128(b4, 1, 672) in
    let b6 = w_lit(b5, 1, 4240, 1) in
    is_sur != 0 ? exit_lit(b6, 1, 4496, 8, 0) :
    is_def != 0 ? exit_lit(b6, 1, 4528, 8, 1) :
    exit_lit(b6, 1, 4512, 9, 0)
  );

effect(mmap, write, exit)
fn cmd_buyback(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_is_zero(b, 768) != 0 ? exit_lit(b, 1, 4544, 16, 0) :
  u128_lt(b, 768, 800) != 0 ? (
    let b1 = w_lit(b, 1, 4592, 4) in
    let b2 = w_u128(b1, 1, 768) in
    exit_lit(b2, 1, 4568, 16, 0)
  ) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 640) != 0 ? (
      let b2 = w_lit(b1, 1, 4592, 4) in
      let b3 = w_u128(b2, 1, 768) in
      exit_lit(b3, 1, 4600, 11, 0)
    ) :
    u128_mul(b1, 624, 640, 784) != 0 ? sys_exit(3) :
    u128_ceil_div(b1, 672, 624, 864) != 0 ? sys_exit(3) : (
      let b2 = u128_lt(b1, 672, 768) != 0 ? (let _s = u128_sub(b1, 688, 768, 672) in _s != 999999999 ? b1 : b1) : u128_set(b1, 688, 0, 0) in
      let b3 = w_u128(b2, 1, 640) in
      let b4 = w_lit(b3, 1, 4240, 1) in
      let b5 = w_u128(b4, 1, 672) in
      let b6 = w_lit(b5, 1, 4240, 1) in
      let b7 = w_u128(b6, 1, 688) in
      exit_lit(b7, 1, 4616, 5, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_pnl(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 800) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 864) in
    let b2 = w_u128(b1, 1, 640) in
    let b3 = w_lit(b2, 1, 4240, 1) in
    u128_lt(b3, 640, 784) != 0 ? (
      let _s = u128_sub(b3, 672, 784, 640) in
      let b4 = _s != 999999999 ? w_lit(b3, 1, 4256, 1) : b3 in
      let b5 = w_u128(b4, 1, 672) in
      exit_lit(b5, 1, 4232, 1, 0)
    ) : (
      let _s = u128_sub(b3, 672, 640, 784) in
      let b4 = _s != 999999999 ? w_u128(b3, 1, 672) : b3 in
      exit_lit(b4, 1, 4232, 1, 0)
    )
  );

effect(mmap, openat, read, write, close, exit)
fn dispatch_2(b:int, argc:int) -> int =
  (streq_buf_lit(b, 2560, rd64(b, 144), 4880, 18) != 0 && argc == 4) ? cmd_chain_ceil(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4904, 19) != 0 && argc == 4) ? cmd_nano_chain(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4928, 20) != 0 && argc == 5) ? cmd_wfee_tot(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4952, 9) != 0 && argc == 6) ? cmd_split_fee(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4968, 20) != 0 && argc == 5) ? cmd_split_wfee(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4992, 19) != 0 && argc == 5) ? cmd_asset_notional(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5016, 13) != 0 && argc == 5) ? cmd_rescale(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5032, 16) != 0 && argc == 4) ? cmd_backing(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5056, 13) != 0 && argc == 5) ? cmd_buyback(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5072, 13) != 0 && argc == 5) ? cmd_pnl(b) :
  exit_lit(b, 2, 4288, 24, 2);

effect(mmap, openat, read, write, close, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let b1 = init_all_lits(b0) in
  let b2 = init_sha256_k(b1) in
  let b3 = u128_set(b2, 848, 10, 0) in
  let b4 = u128_set(b3, 864, 1000000000, 0) in
  let b5 = u128_set(b4, 880, 10000, 0) in
  let argc = cli_argc() in
  argc < 2 ? exit_lit(b5, 2, 4096, 87, 2) : (
    let b = copy_argv_z(b5, 1, 2560, 1023) in
    streq_buf_lit(b, 2560, rd64(b, 144), 4688, 10) != 0 ? cmd_selftest(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4704, 8) != 0 && argc == 3) ? cmd_verify(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4720, 8) != 0 && argc == 4) ? cmd_notional(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4736, 3) != 0 && argc == 4) ? cmd_fee(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4744, 18) != 0 && argc == 4) ? cmd_fiat_m2n(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4768, 21) != 0 && argc == 4) ? cmd_fiat_n2u(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4792, 15) != 0 && argc == 4) ? cmd_fx_markup(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4808, 7) != 0 && argc == 7) ? cmd_card_fx(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4816, 14) != 0 && argc >= 5) ? cmd_split_pr(b, argc) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4832, 20) != 0 && argc == 6) ? cmd_env_fixed(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4856, 19) != 0 && argc == 4) ? cmd_chain_floor(b) :
    dispatch_2(b, argc)
  );
