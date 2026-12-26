// Pure-GS zero-libc greenchat_io_runtime.gs (v2: per-command functions, zero recursion).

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
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32)
  | (buf_byte(b, off + 5) << 40)
  | (buf_byte(b, off + 6) << 48)
  | (buf_byte(b, off + 7) << 56);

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
  let _s17 = buf_set_byte(b, 4113, 105) in
  let _s18 = buf_set_byte(b, 4114, 111) in
  let _s19 = buf_set_byte(b, 4115, 95) in
  let _s20 = buf_set_byte(b, 4116, 114) in
  let _s21 = buf_set_byte(b, 4117, 117) in
  let _s22 = buf_set_byte(b, 4118, 110) in
  let _s23 = buf_set_byte(b, 4119, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let _s0 = buf_set_byte(b, 4120, 105) in
  let _s1 = buf_set_byte(b, 4121, 109) in
  let _s2 = buf_set_byte(b, 4122, 101) in
  let _s3 = buf_set_byte(b, 4123, 46) in
  let _s4 = buf_set_byte(b, 4124, 101) in
  let _s5 = buf_set_byte(b, 4125, 108) in
  let _s6 = buf_set_byte(b, 4126, 102) in
  let _s7 = buf_set_byte(b, 4127, 32) in
  let _s8 = buf_set_byte(b, 4128, 60) in
  let _s9 = buf_set_byte(b, 4129, 99) in
  let _s10 = buf_set_byte(b, 4130, 109) in
  let _s11 = buf_set_byte(b, 4131, 100) in
  let _s12 = buf_set_byte(b, 4132, 62) in
  let _s13 = buf_set_byte(b, 4133, 32) in
  let _s14 = buf_set_byte(b, 4134, 91) in
  let _s15 = buf_set_byte(b, 4135, 97) in
  let _s16 = buf_set_byte(b, 4136, 114) in
  let _s17 = buf_set_byte(b, 4137, 103) in
  let _s18 = buf_set_byte(b, 4138, 115) in
  let _s19 = buf_set_byte(b, 4139, 46) in
  let _s20 = buf_set_byte(b, 4140, 46) in
  let _s21 = buf_set_byte(b, 4141, 46) in
  let _s22 = buf_set_byte(b, 4142, 93) in
  let _s23 = buf_set_byte(b, 4143, 32) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let _s0 = buf_set_byte(b, 4144, 124) in
  let _s1 = buf_set_byte(b, 4145, 32) in
  let _s2 = buf_set_byte(b, 4146, 45) in
  let _s3 = buf_set_byte(b, 4147, 45) in
  let _s4 = buf_set_byte(b, 4148, 115) in
  let _s5 = buf_set_byte(b, 4149, 101) in
  let _s6 = buf_set_byte(b, 4150, 108) in
  let _s7 = buf_set_byte(b, 4151, 102) in
  let _s8 = buf_set_byte(b, 4152, 116) in
  let _s9 = buf_set_byte(b, 4153, 101) in
  let _s10 = buf_set_byte(b, 4154, 115) in
  let _s11 = buf_set_byte(b, 4155, 116) in
  let _s12 = buf_set_byte(b, 4156, 32) in
  let _s13 = buf_set_byte(b, 4157, 124) in
  let _s14 = buf_set_byte(b, 4158, 32) in
  let _s15 = buf_set_byte(b, 4159, 45) in
  let _s16 = buf_set_byte(b, 4160, 45) in
  let _s17 = buf_set_byte(b, 4161, 118) in
  let _s18 = buf_set_byte(b, 4162, 101) in
  let _s19 = buf_set_byte(b, 4163, 114) in
  let _s20 = buf_set_byte(b, 4164, 105) in
  let _s21 = buf_set_byte(b, 4165, 102) in
  let _s22 = buf_set_byte(b, 4166, 121) in
  let _s23 = buf_set_byte(b, 4167, 32) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let _s0 = buf_set_byte(b, 4168, 60) in
  let _s1 = buf_set_byte(b, 4169, 83) in
  let _s2 = buf_set_byte(b, 4170, 72) in
  let _s3 = buf_set_byte(b, 4171, 65) in
  let _s4 = buf_set_byte(b, 4172, 50) in
  let _s5 = buf_set_byte(b, 4173, 53) in
  let _s6 = buf_set_byte(b, 4174, 54) in
  let _s7 = buf_set_byte(b, 4175, 83) in
  let _s8 = buf_set_byte(b, 4176, 85) in
  let _s9 = buf_set_byte(b, 4177, 77) in
  let _s10 = buf_set_byte(b, 4178, 83) in
  let _s11 = buf_set_byte(b, 4179, 62) in
  let _s12 = buf_set_byte(b, 4180, 32) in
  let _s13 = buf_set_byte(b, 4181, 124) in
  let _s14 = buf_set_byte(b, 4182, 32) in
  let _s15 = buf_set_byte(b, 4183, 45) in
  let _s16 = buf_set_byte(b, 4184, 45) in
  let _s17 = buf_set_byte(b, 4185, 108) in
  let _s18 = buf_set_byte(b, 4186, 105) in
  let _s19 = buf_set_byte(b, 4187, 115) in
  let _s20 = buf_set_byte(b, 4188, 116) in
  let _s21 = buf_set_byte(b, 4189, 10) in
  let _s22 = buf_set_byte(b, 4192, 79) in
  let _s23 = buf_set_byte(b, 4193, 75) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let _s0 = buf_set_byte(b, 4194, 32) in
  let _s1 = buf_set_byte(b, 4195, 115) in
  let _s2 = buf_set_byte(b, 4196, 101) in
  let _s3 = buf_set_byte(b, 4197, 108) in
  let _s4 = buf_set_byte(b, 4198, 102) in
  let _s5 = buf_set_byte(b, 4199, 116) in
  let _s6 = buf_set_byte(b, 4200, 101) in
  let _s7 = buf_set_byte(b, 4201, 115) in
  let _s8 = buf_set_byte(b, 4202, 116) in
  let _s9 = buf_set_byte(b, 4203, 61) in
  let _s10 = buf_set_byte(b, 4204, 103) in
  let _s11 = buf_set_byte(b, 4205, 114) in
  let _s12 = buf_set_byte(b, 4206, 101) in
  let _s13 = buf_set_byte(b, 4207, 101) in
  let _s14 = buf_set_byte(b, 4208, 110) in
  let _s15 = buf_set_byte(b, 4209, 99) in
  let _s16 = buf_set_byte(b, 4210, 104) in
  let _s17 = buf_set_byte(b, 4211, 97) in
  let _s18 = buf_set_byte(b, 4212, 116) in
  let _s19 = buf_set_byte(b, 4213, 95) in
  let _s20 = buf_set_byte(b, 4214, 105) in
  let _s21 = buf_set_byte(b, 4215, 111) in
  let _s22 = buf_set_byte(b, 4216, 95) in
  let _s23 = buf_set_byte(b, 4217, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let _s0 = buf_set_byte(b, 4218, 117) in
  let _s1 = buf_set_byte(b, 4219, 110) in
  let _s2 = buf_set_byte(b, 4220, 116) in
  let _s3 = buf_set_byte(b, 4221, 105) in
  let _s4 = buf_set_byte(b, 4222, 109) in
  let _s5 = buf_set_byte(b, 4223, 101) in
  let _s6 = buf_set_byte(b, 4224, 32) in
  let _s7 = buf_set_byte(b, 4225, 99) in
  let _s8 = buf_set_byte(b, 4226, 109) in
  let _s9 = buf_set_byte(b, 4227, 100) in
  let _s10 = buf_set_byte(b, 4228, 115) in
  let _s11 = buf_set_byte(b, 4229, 61) in
  let _s12 = buf_set_byte(b, 4230, 51) in
  let _s13 = buf_set_byte(b, 4231, 50) in
  let _s14 = buf_set_byte(b, 4232, 10) in
  let _s15 = buf_set_byte(b, 4240, 101) in
  let _s16 = buf_set_byte(b, 4241, 51) in
  let _s17 = buf_set_byte(b, 4242, 98) in
  let _s18 = buf_set_byte(b, 4243, 48) in
  let _s19 = buf_set_byte(b, 4244, 99) in
  let _s20 = buf_set_byte(b, 4245, 52) in
  let _s21 = buf_set_byte(b, 4246, 52) in
  let _s22 = buf_set_byte(b, 4247, 50) in
  let _s23 = buf_set_byte(b, 4248, 57) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let _s0 = buf_set_byte(b, 4249, 56) in
  let _s1 = buf_set_byte(b, 4250, 102) in
  let _s2 = buf_set_byte(b, 4251, 99) in
  let _s3 = buf_set_byte(b, 4252, 49) in
  let _s4 = buf_set_byte(b, 4253, 99) in
  let _s5 = buf_set_byte(b, 4254, 49) in
  let _s6 = buf_set_byte(b, 4255, 52) in
  let _s7 = buf_set_byte(b, 4256, 57) in
  let _s8 = buf_set_byte(b, 4257, 97) in
  let _s9 = buf_set_byte(b, 4258, 102) in
  let _s10 = buf_set_byte(b, 4259, 98) in
  let _s11 = buf_set_byte(b, 4260, 102) in
  let _s12 = buf_set_byte(b, 4261, 52) in
  let _s13 = buf_set_byte(b, 4262, 99) in
  let _s14 = buf_set_byte(b, 4263, 56) in
  let _s15 = buf_set_byte(b, 4264, 57) in
  let _s16 = buf_set_byte(b, 4265, 57) in
  let _s17 = buf_set_byte(b, 4266, 54) in
  let _s18 = buf_set_byte(b, 4267, 102) in
  let _s19 = buf_set_byte(b, 4268, 98) in
  let _s20 = buf_set_byte(b, 4269, 57) in
  let _s21 = buf_set_byte(b, 4270, 50) in
  let _s22 = buf_set_byte(b, 4271, 52) in
  let _s23 = buf_set_byte(b, 4272, 50) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let _s0 = buf_set_byte(b, 4273, 55) in
  let _s1 = buf_set_byte(b, 4274, 97) in
  let _s2 = buf_set_byte(b, 4275, 101) in
  let _s3 = buf_set_byte(b, 4276, 52) in
  let _s4 = buf_set_byte(b, 4277, 49) in
  let _s5 = buf_set_byte(b, 4278, 101) in
  let _s6 = buf_set_byte(b, 4279, 52) in
  let _s7 = buf_set_byte(b, 4280, 54) in
  let _s8 = buf_set_byte(b, 4281, 52) in
  let _s9 = buf_set_byte(b, 4282, 57) in
  let _s10 = buf_set_byte(b, 4283, 98) in
  let _s11 = buf_set_byte(b, 4284, 57) in
  let _s12 = buf_set_byte(b, 4285, 51) in
  let _s13 = buf_set_byte(b, 4286, 52) in
  let _s14 = buf_set_byte(b, 4287, 99) in
  let _s15 = buf_set_byte(b, 4288, 97) in
  let _s16 = buf_set_byte(b, 4289, 52) in
  let _s17 = buf_set_byte(b, 4290, 57) in
  let _s18 = buf_set_byte(b, 4291, 53) in
  let _s19 = buf_set_byte(b, 4292, 57) in
  let _s20 = buf_set_byte(b, 4293, 57) in
  let _s21 = buf_set_byte(b, 4294, 49) in
  let _s22 = buf_set_byte(b, 4295, 98) in
  let _s23 = buf_set_byte(b, 4296, 55) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let _s0 = buf_set_byte(b, 4297, 56) in
  let _s1 = buf_set_byte(b, 4298, 53) in
  let _s2 = buf_set_byte(b, 4299, 50) in
  let _s3 = buf_set_byte(b, 4300, 98) in
  let _s4 = buf_set_byte(b, 4301, 56) in
  let _s5 = buf_set_byte(b, 4302, 53) in
  let _s6 = buf_set_byte(b, 4303, 53) in
  let _s7 = buf_set_byte(b, 4312, 97) in
  let _s8 = buf_set_byte(b, 4313, 47) in
  let _s9 = buf_set_byte(b, 4314, 98) in
  let _s10 = buf_set_byte(b, 4315, 47) in
  let _s11 = buf_set_byte(b, 4316, 99) in
  let _s12 = buf_set_byte(b, 4317, 46) in
  let _s13 = buf_set_byte(b, 4318, 98) in
  let _s14 = buf_set_byte(b, 4319, 105) in
  let _s15 = buf_set_byte(b, 4320, 110) in
  let _s16 = buf_set_byte(b, 4328, 46) in
  let _s17 = buf_set_byte(b, 4329, 46) in
  let _s18 = buf_set_byte(b, 4330, 47) in
  let _s19 = buf_set_byte(b, 4331, 101) in
  let _s20 = buf_set_byte(b, 4332, 116) in
  let _s21 = buf_set_byte(b, 4333, 99) in
  let _s22 = buf_set_byte(b, 4334, 47) in
  let _s23 = buf_set_byte(b, 4335, 112) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let _s0 = buf_set_byte(b, 4336, 97) in
  let _s1 = buf_set_byte(b, 4337, 115) in
  let _s2 = buf_set_byte(b, 4338, 115) in
  let _s3 = buf_set_byte(b, 4339, 119) in
  let _s4 = buf_set_byte(b, 4340, 100) in
  let _s5 = buf_set_byte(b, 4344, 47) in
  let _s6 = buf_set_byte(b, 4345, 97) in
  let _s7 = buf_set_byte(b, 4346, 98) in
  let _s8 = buf_set_byte(b, 4347, 115) in
  let _s9 = buf_set_byte(b, 4352, 113) in
  let _s10 = buf_set_byte(b, 4353, 117) in
  let _s11 = buf_set_byte(b, 4354, 111) in
  let _s12 = buf_set_byte(b, 4355, 116) in
  let _s13 = buf_set_byte(b, 4356, 97) in
  let _s14 = buf_set_byte(b, 4357, 32) in
  let _s15 = buf_set_byte(b, 4358, 100) in
  let _s16 = buf_set_byte(b, 4359, 105) in
  let _s17 = buf_set_byte(b, 4360, 115) in
  let _s18 = buf_set_byte(b, 4361, 107) in
  let _s19 = buf_set_byte(b, 4362, 32) in
  let _s20 = buf_set_byte(b, 4363, 102) in
  let _s21 = buf_set_byte(b, 4364, 114) in
  let _s22 = buf_set_byte(b, 4365, 101) in
  let _s23 = buf_set_byte(b, 4366, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let _s0 = buf_set_byte(b, 4367, 122) in
  let _s1 = buf_set_byte(b, 4368, 101) in
  let _s2 = buf_set_byte(b, 4369, 45) in
  let _s3 = buf_set_byte(b, 4370, 99) in
  let _s4 = buf_set_byte(b, 4371, 114) in
  let _s5 = buf_set_byte(b, 4372, 101) in
  let _s6 = buf_set_byte(b, 4373, 97) in
  let _s7 = buf_set_byte(b, 4374, 116) in
  let _s8 = buf_set_byte(b, 4375, 101) in
  let _s9 = buf_set_byte(b, 4376, 32) in
  let _s10 = buf_set_byte(b, 4377, 98) in
  let _s11 = buf_set_byte(b, 4378, 108) in
  let _s12 = buf_set_byte(b, 4379, 111) in
  let _s13 = buf_set_byte(b, 4380, 98) in
  let _s14 = buf_set_byte(b, 4381, 45) in
  let _s15 = buf_set_byte(b, 4382, 115) in
  let _s16 = buf_set_byte(b, 4383, 104) in
  let _s17 = buf_set_byte(b, 4384, 97) in
  let _s18 = buf_set_byte(b, 4385, 114) in
  let _s19 = buf_set_byte(b, 4386, 100) in
  let _s20 = buf_set_byte(b, 4387, 32) in
  let _s21 = buf_set_byte(b, 4388, 98) in
  let _s22 = buf_set_byte(b, 4389, 108) in
  let _s23 = buf_set_byte(b, 4390, 111) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let _s0 = buf_set_byte(b, 4391, 98) in
  let _s1 = buf_set_byte(b, 4392, 45) in
  let _s2 = buf_set_byte(b, 4393, 104) in
  let _s3 = buf_set_byte(b, 4394, 97) in
  let _s4 = buf_set_byte(b, 4395, 115) in
  let _s5 = buf_set_byte(b, 4396, 104) in
  let _s6 = buf_set_byte(b, 4397, 32) in
  let _s7 = buf_set_byte(b, 4398, 99) in
  let _s8 = buf_set_byte(b, 4399, 104) in
  let _s9 = buf_set_byte(b, 4400, 117) in
  let _s10 = buf_set_byte(b, 4401, 110) in
  let _s11 = buf_set_byte(b, 4402, 107) in
  let _s12 = buf_set_byte(b, 4403, 45) in
  let _s13 = buf_set_byte(b, 4404, 102) in
  let _s14 = buf_set_byte(b, 4405, 114) in
  let _s15 = buf_set_byte(b, 4406, 97) in
  let _s16 = buf_set_byte(b, 4407, 109) in
  let _s17 = buf_set_byte(b, 4408, 101) in
  let _s18 = buf_set_byte(b, 4409, 32) in
  let _s19 = buf_set_byte(b, 4410, 103) in
  let _s20 = buf_set_byte(b, 4411, 99) in
  let _s21 = buf_set_byte(b, 4412, 45) in
  let _s22 = buf_set_byte(b, 4413, 101) in
  let _s23 = buf_set_byte(b, 4414, 118) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let _s0 = buf_set_byte(b, 4415, 97) in
  let _s1 = buf_set_byte(b, 4416, 108) in
  let _s2 = buf_set_byte(b, 4417, 32) in
  let _s3 = buf_set_byte(b, 4418, 119) in
  let _s4 = buf_set_byte(b, 4419, 97) in
  let _s5 = buf_set_byte(b, 4420, 108) in
  let _s6 = buf_set_byte(b, 4421, 45) in
  let _s7 = buf_set_byte(b, 4422, 112) in
  let _s8 = buf_set_byte(b, 4423, 111) in
  let _s9 = buf_set_byte(b, 4424, 108) in
  let _s10 = buf_set_byte(b, 4425, 105) in
  let _s11 = buf_set_byte(b, 4426, 99) in
  let _s12 = buf_set_byte(b, 4427, 121) in
  let _s13 = buf_set_byte(b, 4428, 32) in
  let _s14 = buf_set_byte(b, 4429, 106) in
  let _s15 = buf_set_byte(b, 4430, 115) in
  let _s16 = buf_set_byte(b, 4431, 111) in
  let _s17 = buf_set_byte(b, 4432, 110) in
  let _s18 = buf_set_byte(b, 4433, 108) in
  let _s19 = buf_set_byte(b, 4434, 45) in
  let _s20 = buf_set_byte(b, 4435, 98) in
  let _s21 = buf_set_byte(b, 4436, 97) in
  let _s22 = buf_set_byte(b, 4437, 116) in
  let _s23 = buf_set_byte(b, 4438, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let _s0 = buf_set_byte(b, 4439, 104) in
  let _s1 = buf_set_byte(b, 4440, 32) in
  let _s2 = buf_set_byte(b, 4441, 102) in
  let _s3 = buf_set_byte(b, 4442, 114) in
  let _s4 = buf_set_byte(b, 4443, 101) in
  let _s5 = buf_set_byte(b, 4444, 101) in
  let _s6 = buf_set_byte(b, 4445, 122) in
  let _s7 = buf_set_byte(b, 4446, 101) in
  let _s8 = buf_set_byte(b, 4447, 45) in
  let _s9 = buf_set_byte(b, 4448, 115) in
  let _s10 = buf_set_byte(b, 4449, 116) in
  let _s11 = buf_set_byte(b, 4450, 97) in
  let _s12 = buf_set_byte(b, 4451, 116) in
  let _s13 = buf_set_byte(b, 4452, 120) in
  let _s14 = buf_set_byte(b, 4453, 45) in
  let _s15 = buf_set_byte(b, 4454, 99) in
  let _s16 = buf_set_byte(b, 4455, 97) in
  let _s17 = buf_set_byte(b, 4456, 99) in
  let _s18 = buf_set_byte(b, 4457, 104) in
  let _s19 = buf_set_byte(b, 4458, 101) in
  let _s20 = buf_set_byte(b, 4459, 32) in
  let _s21 = buf_set_byte(b, 4460, 119) in
  let _s22 = buf_set_byte(b, 4461, 97) in
  let _s23 = buf_set_byte(b, 4462, 108) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let _s0 = buf_set_byte(b, 4463, 45) in
  let _s1 = buf_set_byte(b, 4464, 112) in
  let _s2 = buf_set_byte(b, 4465, 114) in
  let _s3 = buf_set_byte(b, 4466, 97) in
  let _s4 = buf_set_byte(b, 4467, 103) in
  let _s5 = buf_set_byte(b, 4468, 109) in
  let _s6 = buf_set_byte(b, 4469, 97) in
  let _s7 = buf_set_byte(b, 4470, 32) in
  let _s8 = buf_set_byte(b, 4471, 115) in
  let _s9 = buf_set_byte(b, 4472, 101) in
  let _s10 = buf_set_byte(b, 4473, 115) in
  let _s11 = buf_set_byte(b, 4474, 115) in
  let _s12 = buf_set_byte(b, 4475, 105) in
  let _s13 = buf_set_byte(b, 4476, 111) in
  let _s14 = buf_set_byte(b, 4477, 110) in
  let _s15 = buf_set_byte(b, 4478, 45) in
  let _s16 = buf_set_byte(b, 4479, 104) in
  let _s17 = buf_set_byte(b, 4480, 97) in
  let _s18 = buf_set_byte(b, 4481, 115) in
  let _s19 = buf_set_byte(b, 4482, 104) in
  let _s20 = buf_set_byte(b, 4483, 32) in
  let _s21 = buf_set_byte(b, 4484, 97) in
  let _s22 = buf_set_byte(b, 4485, 116) in
  let _s23 = buf_set_byte(b, 4486, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let _s0 = buf_set_byte(b, 4487, 97) in
  let _s1 = buf_set_byte(b, 4488, 99) in
  let _s2 = buf_set_byte(b, 4489, 104) in
  let _s3 = buf_set_byte(b, 4490, 45) in
  let _s4 = buf_set_byte(b, 4491, 97) in
  let _s5 = buf_set_byte(b, 4492, 108) in
  let _s6 = buf_set_byte(b, 4493, 108) in
  let _s7 = buf_set_byte(b, 4494, 111) in
  let _s8 = buf_set_byte(b, 4495, 119) in
  let _s9 = buf_set_byte(b, 4496, 32) in
  let _s10 = buf_set_byte(b, 4497, 109) in
  let _s11 = buf_set_byte(b, 4498, 115) in
  let _s12 = buf_set_byte(b, 4499, 103) in
  let _s13 = buf_set_byte(b, 4500, 45) in
  let _s14 = buf_set_byte(b, 4501, 101) in
  let _s15 = buf_set_byte(b, 4502, 110) in
  let _s16 = buf_set_byte(b, 4503, 118) in
  let _s17 = buf_set_byte(b, 4504, 32) in
  let _s18 = buf_set_byte(b, 4505, 115) in
  let _s19 = buf_set_byte(b, 4506, 101) in
  let _s20 = buf_set_byte(b, 4507, 97) in
  let _s21 = buf_set_byte(b, 4508, 114) in
  let _s22 = buf_set_byte(b, 4509, 99) in
  let _s23 = buf_set_byte(b, 4510, 104) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let _s0 = buf_set_byte(b, 4511, 45) in
  let _s1 = buf_set_byte(b, 4512, 110) in
  let _s2 = buf_set_byte(b, 4513, 111) in
  let _s3 = buf_set_byte(b, 4514, 114) in
  let _s4 = buf_set_byte(b, 4515, 109) in
  let _s5 = buf_set_byte(b, 4516, 32) in
  let _s6 = buf_set_byte(b, 4517, 108) in
  let _s7 = buf_set_byte(b, 4518, 114) in
  let _s8 = buf_set_byte(b, 4519, 117) in
  let _s9 = buf_set_byte(b, 4520, 45) in
  let _s10 = buf_set_byte(b, 4521, 101) in
  let _s11 = buf_set_byte(b, 4522, 118) in
  let _s12 = buf_set_byte(b, 4523, 105) in
  let _s13 = buf_set_byte(b, 4524, 99) in
  let _s14 = buf_set_byte(b, 4525, 116) in
  let _s15 = buf_set_byte(b, 4526, 32) in
  let _s16 = buf_set_byte(b, 4527, 102) in
  let _s17 = buf_set_byte(b, 4528, 115) in
  let _s18 = buf_set_byte(b, 4529, 121) in
  let _s19 = buf_set_byte(b, 4530, 110) in
  let _s20 = buf_set_byte(b, 4531, 99) in
  let _s21 = buf_set_byte(b, 4532, 45) in
  let _s22 = buf_set_byte(b, 4533, 99) in
  let _s23 = buf_set_byte(b, 4534, 111) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let _s0 = buf_set_byte(b, 4535, 97) in
  let _s1 = buf_set_byte(b, 4536, 108) in
  let _s2 = buf_set_byte(b, 4537, 101) in
  let _s3 = buf_set_byte(b, 4538, 115) in
  let _s4 = buf_set_byte(b, 4539, 99) in
  let _s5 = buf_set_byte(b, 4540, 101) in
  let _s6 = buf_set_byte(b, 4541, 32) in
  let _s7 = buf_set_byte(b, 4542, 97) in
  let _s8 = buf_set_byte(b, 4543, 117) in
  let _s9 = buf_set_byte(b, 4544, 116) in
  let _s10 = buf_set_byte(b, 4545, 104) in
  let _s11 = buf_set_byte(b, 4546, 45) in
  let _s12 = buf_set_byte(b, 4547, 101) in
  let _s13 = buf_set_byte(b, 4548, 120) in
  let _s14 = buf_set_byte(b, 4549, 112) in
  let _s15 = buf_set_byte(b, 4550, 105) in
  let _s16 = buf_set_byte(b, 4551, 114) in
  let _s17 = buf_set_byte(b, 4552, 121) in
  let _s18 = buf_set_byte(b, 4553, 32) in
  let _s19 = buf_set_byte(b, 4554, 109) in
  let _s20 = buf_set_byte(b, 4555, 101) in
  let _s21 = buf_set_byte(b, 4556, 109) in
  let _s22 = buf_set_byte(b, 4557, 98) in
  let _s23 = buf_set_byte(b, 4558, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let _s0 = buf_set_byte(b, 4559, 114) in
  let _s1 = buf_set_byte(b, 4560, 45) in
  let _s2 = buf_set_byte(b, 4561, 112) in
  let _s3 = buf_set_byte(b, 4562, 101) in
  let _s4 = buf_set_byte(b, 4563, 114) in
  let _s5 = buf_set_byte(b, 4564, 109) in
  let _s6 = buf_set_byte(b, 4565, 32) in
  let _s7 = buf_set_byte(b, 4566, 117) in
  let _s8 = buf_set_byte(b, 4567, 110) in
  let _s9 = buf_set_byte(b, 4568, 114) in
  let _s10 = buf_set_byte(b, 4569, 101) in
  let _s11 = buf_set_byte(b, 4570, 97) in
  let _s12 = buf_set_byte(b, 4571, 100) in
  let _s13 = buf_set_byte(b, 4572, 45) in
  let _s14 = buf_set_byte(b, 4573, 100) in
  let _s15 = buf_set_byte(b, 4574, 101) in
  let _s16 = buf_set_byte(b, 4575, 108) in
  let _s17 = buf_set_byte(b, 4576, 116) in
  let _s18 = buf_set_byte(b, 4577, 97) in
  let _s19 = buf_set_byte(b, 4578, 32) in
  let _s20 = buf_set_byte(b, 4579, 109) in
  let _s21 = buf_set_byte(b, 4580, 101) in
  let _s22 = buf_set_byte(b, 4581, 100) in
  let _s23 = buf_set_byte(b, 4582, 105) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let _s0 = buf_set_byte(b, 4583, 97) in
  let _s1 = buf_set_byte(b, 4584, 45) in
  let _s2 = buf_set_byte(b, 4585, 109) in
  let _s3 = buf_set_byte(b, 4586, 97) in
  let _s4 = buf_set_byte(b, 4587, 103) in
  let _s5 = buf_set_byte(b, 4588, 105) in
  let _s6 = buf_set_byte(b, 4589, 99) in
  let _s7 = buf_set_byte(b, 4590, 32) in
  let _s8 = buf_set_byte(b, 4591, 117) in
  let _s9 = buf_set_byte(b, 4592, 112) in
  let _s10 = buf_set_byte(b, 4593, 108) in
  let _s11 = buf_set_byte(b, 4594, 111) in
  let _s12 = buf_set_byte(b, 4595, 97) in
  let _s13 = buf_set_byte(b, 4596, 100) in
  let _s14 = buf_set_byte(b, 4597, 45) in
  let _s15 = buf_set_byte(b, 4598, 110) in
  let _s16 = buf_set_byte(b, 4599, 101) in
  let _s17 = buf_set_byte(b, 4600, 120) in
  let _s18 = buf_set_byte(b, 4601, 116) in
  let _s19 = buf_set_byte(b, 4602, 32) in
  let _s20 = buf_set_byte(b, 4603, 114) in
  let _s21 = buf_set_byte(b, 4604, 97) in
  let _s22 = buf_set_byte(b, 4605, 116) in
  let _s23 = buf_set_byte(b, 4606, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let _s0 = buf_set_byte(b, 4607, 45) in
  let _s1 = buf_set_byte(b, 4608, 108) in
  let _s2 = buf_set_byte(b, 4609, 105) in
  let _s3 = buf_set_byte(b, 4610, 109) in
  let _s4 = buf_set_byte(b, 4611, 105) in
  let _s5 = buf_set_byte(b, 4612, 116) in
  let _s6 = buf_set_byte(b, 4613, 32) in
  let _s7 = buf_set_byte(b, 4614, 114) in
  let _s8 = buf_set_byte(b, 4615, 101) in
  let _s9 = buf_set_byte(b, 4616, 99) in
  let _s10 = buf_set_byte(b, 4617, 101) in
  let _s11 = buf_set_byte(b, 4618, 105) in
  let _s12 = buf_set_byte(b, 4619, 112) in
  let _s13 = buf_set_byte(b, 4620, 116) in
  let _s14 = buf_set_byte(b, 4621, 45) in
  let _s15 = buf_set_byte(b, 4622, 97) in
  let _s16 = buf_set_byte(b, 4623, 99) in
  let _s17 = buf_set_byte(b, 4624, 107) in
  let _s18 = buf_set_byte(b, 4625, 32) in
  let _s19 = buf_set_byte(b, 4626, 115) in
  let _s20 = buf_set_byte(b, 4627, 121) in
  let _s21 = buf_set_byte(b, 4628, 110) in
  let _s22 = buf_set_byte(b, 4629, 99) in
  let _s23 = buf_set_byte(b, 4630, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_21(b:int) -> int =
  let _s0 = buf_set_byte(b, 4631, 99) in
  let _s1 = buf_set_byte(b, 4632, 117) in
  let _s2 = buf_set_byte(b, 4633, 114) in
  let _s3 = buf_set_byte(b, 4634, 115) in
  let _s4 = buf_set_byte(b, 4635, 111) in
  let _s5 = buf_set_byte(b, 4636, 114) in
  let _s6 = buf_set_byte(b, 4637, 32) in
  let _s7 = buf_set_byte(b, 4638, 114) in
  let _s8 = buf_set_byte(b, 4639, 101) in
  let _s9 = buf_set_byte(b, 4640, 116) in
  let _s10 = buf_set_byte(b, 4641, 114) in
  let _s11 = buf_set_byte(b, 4642, 121) in
  let _s12 = buf_set_byte(b, 4643, 45) in
  let _s13 = buf_set_byte(b, 4644, 98) in
  let _s14 = buf_set_byte(b, 4645, 97) in
  let _s15 = buf_set_byte(b, 4646, 99) in
  let _s16 = buf_set_byte(b, 4647, 107) in
  let _s17 = buf_set_byte(b, 4648, 111) in
  let _s18 = buf_set_byte(b, 4649, 102) in
  let _s19 = buf_set_byte(b, 4650, 102) in
  let _s20 = buf_set_byte(b, 4651, 32) in
  let _s21 = buf_set_byte(b, 4652, 119) in
  let _s22 = buf_set_byte(b, 4653, 115) in
  let _s23 = buf_set_byte(b, 4654, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_22(b:int) -> int =
  let _s0 = buf_set_byte(b, 4655, 102) in
  let _s1 = buf_set_byte(b, 4656, 114) in
  let _s2 = buf_set_byte(b, 4657, 97) in
  let _s3 = buf_set_byte(b, 4658, 109) in
  let _s4 = buf_set_byte(b, 4659, 101) in
  let _s5 = buf_set_byte(b, 4660, 45) in
  let _s6 = buf_set_byte(b, 4661, 99) in
  let _s7 = buf_set_byte(b, 4662, 104) in
  let _s8 = buf_set_byte(b, 4663, 101) in
  let _s9 = buf_set_byte(b, 4664, 99) in
  let _s10 = buf_set_byte(b, 4665, 107) in
  let _s11 = buf_set_byte(b, 4666, 32) in
  let _s12 = buf_set_byte(b, 4667, 112) in
  let _s13 = buf_set_byte(b, 4668, 117) in
  let _s14 = buf_set_byte(b, 4669, 115) in
  let _s15 = buf_set_byte(b, 4670, 104) in
  let _s16 = buf_set_byte(b, 4671, 45) in
  let _s17 = buf_set_byte(b, 4672, 116) in
  let _s18 = buf_set_byte(b, 4673, 116) in
  let _s19 = buf_set_byte(b, 4674, 108) in
  let _s20 = buf_set_byte(b, 4675, 32) in
  let _s21 = buf_set_byte(b, 4676, 112) in
  let _s22 = buf_set_byte(b, 4677, 97) in
  let _s23 = buf_set_byte(b, 4678, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_23(b:int) -> int =
  let _s0 = buf_set_byte(b, 4679, 104) in
  let _s1 = buf_set_byte(b, 4680, 45) in
  let _s2 = buf_set_byte(b, 4681, 115) in
  let _s3 = buf_set_byte(b, 4682, 97) in
  let _s4 = buf_set_byte(b, 4683, 102) in
  let _s5 = buf_set_byte(b, 4684, 101) in
  let _s6 = buf_set_byte(b, 4685, 32) in
  let _s7 = buf_set_byte(b, 4686, 97) in
  let _s8 = buf_set_byte(b, 4687, 117) in
  let _s9 = buf_set_byte(b, 4688, 100) in
  let _s10 = buf_set_byte(b, 4689, 105) in
  let _s11 = buf_set_byte(b, 4690, 116) in
  let _s12 = buf_set_byte(b, 4691, 45) in
  let _s13 = buf_set_byte(b, 4692, 114) in
  let _s14 = buf_set_byte(b, 4693, 111) in
  let _s15 = buf_set_byte(b, 4694, 116) in
  let _s16 = buf_set_byte(b, 4695, 32) in
  let _s17 = buf_set_byte(b, 4696, 99) in
  let _s18 = buf_set_byte(b, 4697, 111) in
  let _s19 = buf_set_byte(b, 4698, 110) in
  let _s20 = buf_set_byte(b, 4699, 110) in
  let _s21 = buf_set_byte(b, 4700, 45) in
  let _s22 = buf_set_byte(b, 4701, 112) in
  let _s23 = buf_set_byte(b, 4702, 111) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_24(b:int) -> int =
  let _s0 = buf_set_byte(b, 4703, 111) in
  let _s1 = buf_set_byte(b, 4704, 108) in
  let _s2 = buf_set_byte(b, 4705, 32) in
  let _s3 = buf_set_byte(b, 4706, 98) in
  let _s4 = buf_set_byte(b, 4707, 97) in
  let _s5 = buf_set_byte(b, 4708, 99) in
  let _s6 = buf_set_byte(b, 4709, 107) in
  let _s7 = buf_set_byte(b, 4710, 117) in
  let _s8 = buf_set_byte(b, 4711, 112) in
  let _s9 = buf_set_byte(b, 4712, 45) in
  let _s10 = buf_set_byte(b, 4713, 115) in
  let _s11 = buf_set_byte(b, 4714, 108) in
  let _s12 = buf_set_byte(b, 4715, 111) in
  let _s13 = buf_set_byte(b, 4716, 116) in
  let _s14 = buf_set_byte(b, 4717, 10) in
  let _s15 = buf_set_byte(b, 4720, 10) in
  let _s16 = buf_set_byte(b, 4728, 32) in
  let _s17 = buf_set_byte(b, 4736, 44) in
  let _s18 = buf_set_byte(b, 4744, 47) in
  let _s19 = buf_set_byte(b, 4752, 48) in
  let _s20 = buf_set_byte(b, 4753, 49) in
  let _s21 = buf_set_byte(b, 4754, 50) in
  let _s22 = buf_set_byte(b, 4755, 51) in
  let _s23 = buf_set_byte(b, 4756, 52) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_25(b:int) -> int =
  let _s0 = buf_set_byte(b, 4757, 53) in
  let _s1 = buf_set_byte(b, 4758, 54) in
  let _s2 = buf_set_byte(b, 4759, 55) in
  let _s3 = buf_set_byte(b, 4760, 56) in
  let _s4 = buf_set_byte(b, 4761, 57) in
  let _s5 = buf_set_byte(b, 4762, 97) in
  let _s6 = buf_set_byte(b, 4763, 98) in
  let _s7 = buf_set_byte(b, 4764, 99) in
  let _s8 = buf_set_byte(b, 4765, 100) in
  let _s9 = buf_set_byte(b, 4766, 101) in
  let _s10 = buf_set_byte(b, 4767, 102) in
  let _s11 = buf_set_byte(b, 4776, 69) in
  let _s12 = buf_set_byte(b, 4777, 82) in
  let _s13 = buf_set_byte(b, 4778, 82) in
  let _s14 = buf_set_byte(b, 4779, 32) in
  let _s15 = buf_set_byte(b, 4780, 117) in
  let _s16 = buf_set_byte(b, 4781, 110) in
  let _s17 = buf_set_byte(b, 4782, 107) in
  let _s18 = buf_set_byte(b, 4783, 110) in
  let _s19 = buf_set_byte(b, 4784, 111) in
  let _s20 = buf_set_byte(b, 4785, 119) in
  let _s21 = buf_set_byte(b, 4786, 110) in
  let _s22 = buf_set_byte(b, 4787, 95) in
  let _s23 = buf_set_byte(b, 4788, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_26(b:int) -> int =
  let _s0 = buf_set_byte(b, 4789, 109) in
  let _s1 = buf_set_byte(b, 4790, 100) in
  let _s2 = buf_set_byte(b, 4791, 95) in
  let _s3 = buf_set_byte(b, 4792, 111) in
  let _s4 = buf_set_byte(b, 4793, 114) in
  let _s5 = buf_set_byte(b, 4794, 95) in
  let _s6 = buf_set_byte(b, 4795, 97) in
  let _s7 = buf_set_byte(b, 4796, 114) in
  let _s8 = buf_set_byte(b, 4797, 103) in
  let _s9 = buf_set_byte(b, 4798, 99) in
  let _s10 = buf_set_byte(b, 4799, 10) in
  let _s11 = buf_set_byte(b, 4808, 71) in
  let _s12 = buf_set_byte(b, 4809, 65) in
  let _s13 = buf_set_byte(b, 4810, 84) in
  let _s14 = buf_set_byte(b, 4811, 69) in
  let _s15 = buf_set_byte(b, 4812, 95) in
  let _s16 = buf_set_byte(b, 4813, 70) in
  let _s17 = buf_set_byte(b, 4814, 65) in
  let _s18 = buf_set_byte(b, 4815, 73) in
  let _s19 = buf_set_byte(b, 4816, 76) in
  let _s20 = buf_set_byte(b, 4817, 32) in
  let _s21 = buf_set_byte(b, 4818, 111) in
  let _s22 = buf_set_byte(b, 4819, 112) in
  let _s23 = buf_set_byte(b, 4820, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_27(b:int) -> int =
  let _s0 = buf_set_byte(b, 4821, 110) in
  let _s1 = buf_set_byte(b, 4822, 95) in
  let _s2 = buf_set_byte(b, 4823, 115) in
  let _s3 = buf_set_byte(b, 4824, 117) in
  let _s4 = buf_set_byte(b, 4825, 109) in
  let _s5 = buf_set_byte(b, 4826, 115) in
  let _s6 = buf_set_byte(b, 4827, 10) in
  let _s7 = buf_set_byte(b, 4832, 71) in
  let _s8 = buf_set_byte(b, 4833, 65) in
  let _s9 = buf_set_byte(b, 4834, 84) in
  let _s10 = buf_set_byte(b, 4835, 69) in
  let _s11 = buf_set_byte(b, 4836, 95) in
  let _s12 = buf_set_byte(b, 4837, 80) in
  let _s13 = buf_set_byte(b, 4838, 65) in
  let _s14 = buf_set_byte(b, 4839, 83) in
  let _s15 = buf_set_byte(b, 4840, 83) in
  let _s16 = buf_set_byte(b, 4841, 32) in
  let _s17 = buf_set_byte(b, 4848, 71) in
  let _s18 = buf_set_byte(b, 4849, 65) in
  let _s19 = buf_set_byte(b, 4850, 84) in
  let _s20 = buf_set_byte(b, 4851, 69) in
  let _s21 = buf_set_byte(b, 4852, 95) in
  let _s22 = buf_set_byte(b, 4853, 70) in
  let _s23 = buf_set_byte(b, 4854, 65) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_28(b:int) -> int =
  let _s0 = buf_set_byte(b, 4855, 73) in
  let _s1 = buf_set_byte(b, 4856, 76) in
  let _s2 = buf_set_byte(b, 4857, 32) in
  let _s3 = buf_set_byte(b, 4864, 70) in
  let _s4 = buf_set_byte(b, 4865, 65) in
  let _s5 = buf_set_byte(b, 4866, 73) in
  let _s6 = buf_set_byte(b, 4867, 76) in
  let _s7 = buf_set_byte(b, 4868, 32) in
  let _s8 = buf_set_byte(b, 4872, 45) in
  let _s9 = buf_set_byte(b, 4873, 45) in
  let _s10 = buf_set_byte(b, 4874, 115) in
  let _s11 = buf_set_byte(b, 4875, 101) in
  let _s12 = buf_set_byte(b, 4876, 108) in
  let _s13 = buf_set_byte(b, 4877, 102) in
  let _s14 = buf_set_byte(b, 4878, 116) in
  let _s15 = buf_set_byte(b, 4879, 101) in
  let _s16 = buf_set_byte(b, 4880, 115) in
  let _s17 = buf_set_byte(b, 4881, 116) in
  let _s18 = buf_set_byte(b, 4888, 45) in
  let _s19 = buf_set_byte(b, 4889, 45) in
  let _s20 = buf_set_byte(b, 4890, 108) in
  let _s21 = buf_set_byte(b, 4891, 105) in
  let _s22 = buf_set_byte(b, 4892, 115) in
  let _s23 = buf_set_byte(b, 4893, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_29(b:int) -> int =
  let _s0 = buf_set_byte(b, 4896, 45) in
  let _s1 = buf_set_byte(b, 4897, 45) in
  let _s2 = buf_set_byte(b, 4898, 118) in
  let _s3 = buf_set_byte(b, 4899, 101) in
  let _s4 = buf_set_byte(b, 4900, 114) in
  let _s5 = buf_set_byte(b, 4901, 105) in
  let _s6 = buf_set_byte(b, 4902, 102) in
  let _s7 = buf_set_byte(b, 4903, 121) in
  let _s8 = buf_set_byte(b, 4912, 113) in
  let _s9 = buf_set_byte(b, 4913, 117) in
  let _s10 = buf_set_byte(b, 4914, 111) in
  let _s11 = buf_set_byte(b, 4915, 116) in
  let _s12 = buf_set_byte(b, 4916, 97) in
  let _s13 = buf_set_byte(b, 4920, 100) in
  let _s14 = buf_set_byte(b, 4921, 105) in
  let _s15 = buf_set_byte(b, 4922, 115) in
  let _s16 = buf_set_byte(b, 4923, 107) in
  let _s17 = buf_set_byte(b, 4928, 102) in
  let _s18 = buf_set_byte(b, 4929, 114) in
  let _s19 = buf_set_byte(b, 4930, 101) in
  let _s20 = buf_set_byte(b, 4931, 101) in
  let _s21 = buf_set_byte(b, 4932, 122) in
  let _s22 = buf_set_byte(b, 4933, 101) in
  let _s23 = buf_set_byte(b, 4934, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_30(b:int) -> int =
  let _s0 = buf_set_byte(b, 4935, 99) in
  let _s1 = buf_set_byte(b, 4936, 114) in
  let _s2 = buf_set_byte(b, 4937, 101) in
  let _s3 = buf_set_byte(b, 4938, 97) in
  let _s4 = buf_set_byte(b, 4939, 116) in
  let _s5 = buf_set_byte(b, 4940, 101) in
  let _s6 = buf_set_byte(b, 4944, 98) in
  let _s7 = buf_set_byte(b, 4945, 108) in
  let _s8 = buf_set_byte(b, 4946, 111) in
  let _s9 = buf_set_byte(b, 4947, 98) in
  let _s10 = buf_set_byte(b, 4948, 45) in
  let _s11 = buf_set_byte(b, 4949, 115) in
  let _s12 = buf_set_byte(b, 4950, 104) in
  let _s13 = buf_set_byte(b, 4951, 97) in
  let _s14 = buf_set_byte(b, 4952, 114) in
  let _s15 = buf_set_byte(b, 4953, 100) in
  let _s16 = buf_set_byte(b, 4960, 98) in
  let _s17 = buf_set_byte(b, 4961, 108) in
  let _s18 = buf_set_byte(b, 4962, 111) in
  let _s19 = buf_set_byte(b, 4963, 98) in
  let _s20 = buf_set_byte(b, 4964, 45) in
  let _s21 = buf_set_byte(b, 4965, 104) in
  let _s22 = buf_set_byte(b, 4966, 97) in
  let _s23 = buf_set_byte(b, 4967, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_31(b:int) -> int =
  let _s0 = buf_set_byte(b, 4968, 104) in
  let _s1 = buf_set_byte(b, 4976, 99) in
  let _s2 = buf_set_byte(b, 4977, 104) in
  let _s3 = buf_set_byte(b, 4978, 117) in
  let _s4 = buf_set_byte(b, 4979, 110) in
  let _s5 = buf_set_byte(b, 4980, 107) in
  let _s6 = buf_set_byte(b, 4981, 45) in
  let _s7 = buf_set_byte(b, 4982, 102) in
  let _s8 = buf_set_byte(b, 4983, 114) in
  let _s9 = buf_set_byte(b, 4984, 97) in
  let _s10 = buf_set_byte(b, 4985, 109) in
  let _s11 = buf_set_byte(b, 4986, 101) in
  let _s12 = buf_set_byte(b, 4992, 103) in
  let _s13 = buf_set_byte(b, 4993, 99) in
  let _s14 = buf_set_byte(b, 4994, 45) in
  let _s15 = buf_set_byte(b, 4995, 101) in
  let _s16 = buf_set_byte(b, 4996, 118) in
  let _s17 = buf_set_byte(b, 4997, 97) in
  let _s18 = buf_set_byte(b, 4998, 108) in
  let _s19 = buf_set_byte(b, 5000, 119) in
  let _s20 = buf_set_byte(b, 5001, 97) in
  let _s21 = buf_set_byte(b, 5002, 108) in
  let _s22 = buf_set_byte(b, 5003, 45) in
  let _s23 = buf_set_byte(b, 5004, 112) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_32(b:int) -> int =
  let _s0 = buf_set_byte(b, 5005, 111) in
  let _s1 = buf_set_byte(b, 5006, 108) in
  let _s2 = buf_set_byte(b, 5007, 105) in
  let _s3 = buf_set_byte(b, 5008, 99) in
  let _s4 = buf_set_byte(b, 5009, 121) in
  let _s5 = buf_set_byte(b, 5016, 106) in
  let _s6 = buf_set_byte(b, 5017, 115) in
  let _s7 = buf_set_byte(b, 5018, 111) in
  let _s8 = buf_set_byte(b, 5019, 110) in
  let _s9 = buf_set_byte(b, 5020, 108) in
  let _s10 = buf_set_byte(b, 5021, 45) in
  let _s11 = buf_set_byte(b, 5022, 98) in
  let _s12 = buf_set_byte(b, 5023, 97) in
  let _s13 = buf_set_byte(b, 5024, 116) in
  let _s14 = buf_set_byte(b, 5025, 99) in
  let _s15 = buf_set_byte(b, 5026, 104) in
  let _s16 = buf_set_byte(b, 5032, 102) in
  let _s17 = buf_set_byte(b, 5033, 114) in
  let _s18 = buf_set_byte(b, 5034, 101) in
  let _s19 = buf_set_byte(b, 5035, 101) in
  let _s20 = buf_set_byte(b, 5036, 122) in
  let _s21 = buf_set_byte(b, 5037, 101) in
  let _s22 = buf_set_byte(b, 5038, 45) in
  let _s23 = buf_set_byte(b, 5039, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_33(b:int) -> int =
  let _s0 = buf_set_byte(b, 5040, 116) in
  let _s1 = buf_set_byte(b, 5041, 97) in
  let _s2 = buf_set_byte(b, 5042, 116) in
  let _s3 = buf_set_byte(b, 5043, 120) in
  let _s4 = buf_set_byte(b, 5044, 45) in
  let _s5 = buf_set_byte(b, 5045, 99) in
  let _s6 = buf_set_byte(b, 5046, 97) in
  let _s7 = buf_set_byte(b, 5047, 99) in
  let _s8 = buf_set_byte(b, 5048, 104) in
  let _s9 = buf_set_byte(b, 5049, 101) in
  let _s10 = buf_set_byte(b, 5056, 119) in
  let _s11 = buf_set_byte(b, 5057, 97) in
  let _s12 = buf_set_byte(b, 5058, 108) in
  let _s13 = buf_set_byte(b, 5059, 45) in
  let _s14 = buf_set_byte(b, 5060, 112) in
  let _s15 = buf_set_byte(b, 5061, 114) in
  let _s16 = buf_set_byte(b, 5062, 97) in
  let _s17 = buf_set_byte(b, 5063, 103) in
  let _s18 = buf_set_byte(b, 5064, 109) in
  let _s19 = buf_set_byte(b, 5065, 97) in
  let _s20 = buf_set_byte(b, 5072, 115) in
  let _s21 = buf_set_byte(b, 5073, 101) in
  let _s22 = buf_set_byte(b, 5074, 115) in
  let _s23 = buf_set_byte(b, 5075, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_34(b:int) -> int =
  let _s0 = buf_set_byte(b, 5076, 105) in
  let _s1 = buf_set_byte(b, 5077, 111) in
  let _s2 = buf_set_byte(b, 5078, 110) in
  let _s3 = buf_set_byte(b, 5079, 45) in
  let _s4 = buf_set_byte(b, 5080, 104) in
  let _s5 = buf_set_byte(b, 5081, 97) in
  let _s6 = buf_set_byte(b, 5082, 115) in
  let _s7 = buf_set_byte(b, 5083, 104) in
  let _s8 = buf_set_byte(b, 5088, 97) in
  let _s9 = buf_set_byte(b, 5089, 116) in
  let _s10 = buf_set_byte(b, 5090, 116) in
  let _s11 = buf_set_byte(b, 5091, 97) in
  let _s12 = buf_set_byte(b, 5092, 99) in
  let _s13 = buf_set_byte(b, 5093, 104) in
  let _s14 = buf_set_byte(b, 5094, 45) in
  let _s15 = buf_set_byte(b, 5095, 97) in
  let _s16 = buf_set_byte(b, 5096, 108) in
  let _s17 = buf_set_byte(b, 5097, 108) in
  let _s18 = buf_set_byte(b, 5098, 111) in
  let _s19 = buf_set_byte(b, 5099, 119) in
  let _s20 = buf_set_byte(b, 5104, 109) in
  let _s21 = buf_set_byte(b, 5105, 115) in
  let _s22 = buf_set_byte(b, 5106, 103) in
  let _s23 = buf_set_byte(b, 5107, 45) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_35(b:int) -> int =
  let _s0 = buf_set_byte(b, 5108, 101) in
  let _s1 = buf_set_byte(b, 5109, 110) in
  let _s2 = buf_set_byte(b, 5110, 118) in
  let _s3 = buf_set_byte(b, 5112, 115) in
  let _s4 = buf_set_byte(b, 5113, 101) in
  let _s5 = buf_set_byte(b, 5114, 97) in
  let _s6 = buf_set_byte(b, 5115, 114) in
  let _s7 = buf_set_byte(b, 5116, 99) in
  let _s8 = buf_set_byte(b, 5117, 104) in
  let _s9 = buf_set_byte(b, 5118, 45) in
  let _s10 = buf_set_byte(b, 5119, 110) in
  let _s11 = buf_set_byte(b, 5120, 111) in
  let _s12 = buf_set_byte(b, 5121, 114) in
  let _s13 = buf_set_byte(b, 5122, 109) in
  let _s14 = buf_set_byte(b, 5128, 108) in
  let _s15 = buf_set_byte(b, 5129, 114) in
  let _s16 = buf_set_byte(b, 5130, 117) in
  let _s17 = buf_set_byte(b, 5131, 45) in
  let _s18 = buf_set_byte(b, 5132, 101) in
  let _s19 = buf_set_byte(b, 5133, 118) in
  let _s20 = buf_set_byte(b, 5134, 105) in
  let _s21 = buf_set_byte(b, 5135, 99) in
  let _s22 = buf_set_byte(b, 5136, 116) in
  let _s23 = buf_set_byte(b, 5144, 102) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_36(b:int) -> int =
  let _s0 = buf_set_byte(b, 5145, 115) in
  let _s1 = buf_set_byte(b, 5146, 121) in
  let _s2 = buf_set_byte(b, 5147, 110) in
  let _s3 = buf_set_byte(b, 5148, 99) in
  let _s4 = buf_set_byte(b, 5149, 45) in
  let _s5 = buf_set_byte(b, 5150, 99) in
  let _s6 = buf_set_byte(b, 5151, 111) in
  let _s7 = buf_set_byte(b, 5152, 97) in
  let _s8 = buf_set_byte(b, 5153, 108) in
  let _s9 = buf_set_byte(b, 5154, 101) in
  let _s10 = buf_set_byte(b, 5155, 115) in
  let _s11 = buf_set_byte(b, 5156, 99) in
  let _s12 = buf_set_byte(b, 5157, 101) in
  let _s13 = buf_set_byte(b, 5160, 97) in
  let _s14 = buf_set_byte(b, 5161, 117) in
  let _s15 = buf_set_byte(b, 5162, 116) in
  let _s16 = buf_set_byte(b, 5163, 104) in
  let _s17 = buf_set_byte(b, 5164, 45) in
  let _s18 = buf_set_byte(b, 5165, 101) in
  let _s19 = buf_set_byte(b, 5166, 120) in
  let _s20 = buf_set_byte(b, 5167, 112) in
  let _s21 = buf_set_byte(b, 5168, 105) in
  let _s22 = buf_set_byte(b, 5169, 114) in
  let _s23 = buf_set_byte(b, 5170, 121) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_37(b:int) -> int =
  let _s0 = buf_set_byte(b, 5176, 109) in
  let _s1 = buf_set_byte(b, 5177, 101) in
  let _s2 = buf_set_byte(b, 5178, 109) in
  let _s3 = buf_set_byte(b, 5179, 98) in
  let _s4 = buf_set_byte(b, 5180, 101) in
  let _s5 = buf_set_byte(b, 5181, 114) in
  let _s6 = buf_set_byte(b, 5182, 45) in
  let _s7 = buf_set_byte(b, 5183, 112) in
  let _s8 = buf_set_byte(b, 5184, 101) in
  let _s9 = buf_set_byte(b, 5185, 114) in
  let _s10 = buf_set_byte(b, 5186, 109) in
  let _s11 = buf_set_byte(b, 5192, 117) in
  let _s12 = buf_set_byte(b, 5193, 110) in
  let _s13 = buf_set_byte(b, 5194, 114) in
  let _s14 = buf_set_byte(b, 5195, 101) in
  let _s15 = buf_set_byte(b, 5196, 97) in
  let _s16 = buf_set_byte(b, 5197, 100) in
  let _s17 = buf_set_byte(b, 5198, 45) in
  let _s18 = buf_set_byte(b, 5199, 100) in
  let _s19 = buf_set_byte(b, 5200, 101) in
  let _s20 = buf_set_byte(b, 5201, 108) in
  let _s21 = buf_set_byte(b, 5202, 116) in
  let _s22 = buf_set_byte(b, 5203, 97) in
  let _s23 = buf_set_byte(b, 5208, 109) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_38(b:int) -> int =
  let _s0 = buf_set_byte(b, 5209, 101) in
  let _s1 = buf_set_byte(b, 5210, 100) in
  let _s2 = buf_set_byte(b, 5211, 105) in
  let _s3 = buf_set_byte(b, 5212, 97) in
  let _s4 = buf_set_byte(b, 5213, 45) in
  let _s5 = buf_set_byte(b, 5214, 109) in
  let _s6 = buf_set_byte(b, 5215, 97) in
  let _s7 = buf_set_byte(b, 5216, 103) in
  let _s8 = buf_set_byte(b, 5217, 105) in
  let _s9 = buf_set_byte(b, 5218, 99) in
  let _s10 = buf_set_byte(b, 5224, 117) in
  let _s11 = buf_set_byte(b, 5225, 112) in
  let _s12 = buf_set_byte(b, 5226, 108) in
  let _s13 = buf_set_byte(b, 5227, 111) in
  let _s14 = buf_set_byte(b, 5228, 97) in
  let _s15 = buf_set_byte(b, 5229, 100) in
  let _s16 = buf_set_byte(b, 5230, 45) in
  let _s17 = buf_set_byte(b, 5231, 110) in
  let _s18 = buf_set_byte(b, 5232, 101) in
  let _s19 = buf_set_byte(b, 5233, 120) in
  let _s20 = buf_set_byte(b, 5234, 116) in
  let _s21 = buf_set_byte(b, 5240, 114) in
  let _s22 = buf_set_byte(b, 5241, 97) in
  let _s23 = buf_set_byte(b, 5242, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_39(b:int) -> int =
  let _s0 = buf_set_byte(b, 5243, 101) in
  let _s1 = buf_set_byte(b, 5244, 45) in
  let _s2 = buf_set_byte(b, 5245, 108) in
  let _s3 = buf_set_byte(b, 5246, 105) in
  let _s4 = buf_set_byte(b, 5247, 109) in
  let _s5 = buf_set_byte(b, 5248, 105) in
  let _s6 = buf_set_byte(b, 5249, 116) in
  let _s7 = buf_set_byte(b, 5256, 114) in
  let _s8 = buf_set_byte(b, 5257, 101) in
  let _s9 = buf_set_byte(b, 5258, 99) in
  let _s10 = buf_set_byte(b, 5259, 101) in
  let _s11 = buf_set_byte(b, 5260, 105) in
  let _s12 = buf_set_byte(b, 5261, 112) in
  let _s13 = buf_set_byte(b, 5262, 116) in
  let _s14 = buf_set_byte(b, 5263, 45) in
  let _s15 = buf_set_byte(b, 5264, 97) in
  let _s16 = buf_set_byte(b, 5265, 99) in
  let _s17 = buf_set_byte(b, 5266, 107) in
  let _s18 = buf_set_byte(b, 5272, 115) in
  let _s19 = buf_set_byte(b, 5273, 121) in
  let _s20 = buf_set_byte(b, 5274, 110) in
  let _s21 = buf_set_byte(b, 5275, 99) in
  let _s22 = buf_set_byte(b, 5276, 45) in
  let _s23 = buf_set_byte(b, 5277, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_40(b:int) -> int =
  let _s0 = buf_set_byte(b, 5278, 117) in
  let _s1 = buf_set_byte(b, 5279, 114) in
  let _s2 = buf_set_byte(b, 5280, 115) in
  let _s3 = buf_set_byte(b, 5281, 111) in
  let _s4 = buf_set_byte(b, 5282, 114) in
  let _s5 = buf_set_byte(b, 5288, 114) in
  let _s6 = buf_set_byte(b, 5289, 101) in
  let _s7 = buf_set_byte(b, 5290, 116) in
  let _s8 = buf_set_byte(b, 5291, 114) in
  let _s9 = buf_set_byte(b, 5292, 121) in
  let _s10 = buf_set_byte(b, 5293, 45) in
  let _s11 = buf_set_byte(b, 5294, 98) in
  let _s12 = buf_set_byte(b, 5295, 97) in
  let _s13 = buf_set_byte(b, 5296, 99) in
  let _s14 = buf_set_byte(b, 5297, 107) in
  let _s15 = buf_set_byte(b, 5298, 111) in
  let _s16 = buf_set_byte(b, 5299, 102) in
  let _s17 = buf_set_byte(b, 5300, 102) in
  let _s18 = buf_set_byte(b, 5304, 119) in
  let _s19 = buf_set_byte(b, 5305, 115) in
  let _s20 = buf_set_byte(b, 5306, 45) in
  let _s21 = buf_set_byte(b, 5307, 102) in
  let _s22 = buf_set_byte(b, 5308, 114) in
  let _s23 = buf_set_byte(b, 5309, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_41(b:int) -> int =
  let _s0 = buf_set_byte(b, 5310, 109) in
  let _s1 = buf_set_byte(b, 5311, 101) in
  let _s2 = buf_set_byte(b, 5312, 45) in
  let _s3 = buf_set_byte(b, 5313, 99) in
  let _s4 = buf_set_byte(b, 5314, 104) in
  let _s5 = buf_set_byte(b, 5315, 101) in
  let _s6 = buf_set_byte(b, 5316, 99) in
  let _s7 = buf_set_byte(b, 5317, 107) in
  let _s8 = buf_set_byte(b, 5320, 112) in
  let _s9 = buf_set_byte(b, 5321, 117) in
  let _s10 = buf_set_byte(b, 5322, 115) in
  let _s11 = buf_set_byte(b, 5323, 104) in
  let _s12 = buf_set_byte(b, 5324, 45) in
  let _s13 = buf_set_byte(b, 5325, 116) in
  let _s14 = buf_set_byte(b, 5326, 116) in
  let _s15 = buf_set_byte(b, 5327, 108) in
  let _s16 = buf_set_byte(b, 5336, 112) in
  let _s17 = buf_set_byte(b, 5337, 97) in
  let _s18 = buf_set_byte(b, 5338, 116) in
  let _s19 = buf_set_byte(b, 5339, 104) in
  let _s20 = buf_set_byte(b, 5340, 45) in
  let _s21 = buf_set_byte(b, 5341, 115) in
  let _s22 = buf_set_byte(b, 5342, 97) in
  let _s23 = buf_set_byte(b, 5343, 102) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_42(b:int) -> int =
  let _s0 = buf_set_byte(b, 5344, 101) in
  let _s1 = buf_set_byte(b, 5352, 97) in
  let _s2 = buf_set_byte(b, 5353, 117) in
  let _s3 = buf_set_byte(b, 5354, 100) in
  let _s4 = buf_set_byte(b, 5355, 105) in
  let _s5 = buf_set_byte(b, 5356, 116) in
  let _s6 = buf_set_byte(b, 5357, 45) in
  let _s7 = buf_set_byte(b, 5358, 114) in
  let _s8 = buf_set_byte(b, 5359, 111) in
  let _s9 = buf_set_byte(b, 5360, 116) in
  let _s10 = buf_set_byte(b, 5368, 99) in
  let _s11 = buf_set_byte(b, 5369, 111) in
  let _s12 = buf_set_byte(b, 5370, 110) in
  let _s13 = buf_set_byte(b, 5371, 110) in
  let _s14 = buf_set_byte(b, 5372, 45) in
  let _s15 = buf_set_byte(b, 5373, 112) in
  let _s16 = buf_set_byte(b, 5374, 111) in
  let _s17 = buf_set_byte(b, 5375, 111) in
  let _s18 = buf_set_byte(b, 5376, 108) in
  let _s19 = buf_set_byte(b, 5384, 98) in
  let _s20 = buf_set_byte(b, 5385, 97) in
  let _s21 = buf_set_byte(b, 5386, 99) in
  let _s22 = buf_set_byte(b, 5387, 107) in
  let _s23 = buf_set_byte(b, 5388, 117) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_43(b:int) -> int =
  let _s0 = buf_set_byte(b, 5389, 112) in
  let _s1 = buf_set_byte(b, 5390, 45) in
  let _s2 = buf_set_byte(b, 5391, 115) in
  let _s3 = buf_set_byte(b, 5392, 108) in
  let _s4 = buf_set_byte(b, 5393, 111) in
  let _s5 = buf_set_byte(b, 5394, 116) in
  let _s6 = buf_set_byte(b, 5400, 69) in
  let _s7 = buf_set_byte(b, 5401, 88) in
  let _s8 = buf_set_byte(b, 5402, 67) in
  let _s9 = buf_set_byte(b, 5403, 69) in
  let _s10 = buf_set_byte(b, 5404, 69) in
  let _s11 = buf_set_byte(b, 5405, 68) in
  let _s12 = buf_set_byte(b, 5406, 69) in
  let _s13 = buf_set_byte(b, 5407, 68) in
  let _s14 = buf_set_byte(b, 5408, 32) in
  let _s15 = buf_set_byte(b, 5416, 79) in
  let _s16 = buf_set_byte(b, 5417, 75) in
  let _s17 = buf_set_byte(b, 5418, 32) in
  let _s18 = buf_set_byte(b, 5424, 68) in
  let _s19 = buf_set_byte(b, 5425, 69) in
  let _s20 = buf_set_byte(b, 5426, 78) in
  let _s21 = buf_set_byte(b, 5427, 89) in
  let _s22 = buf_set_byte(b, 5428, 32) in
  let _s23 = buf_set_byte(b, 5429, 48) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_44(b:int) -> int =
  let _s0 = buf_set_byte(b, 5430, 10) in
  let _s1 = buf_set_byte(b, 5432, 65) in
  let _s2 = buf_set_byte(b, 5433, 68) in
  let _s3 = buf_set_byte(b, 5434, 77) in
  let _s4 = buf_set_byte(b, 5435, 73) in
  let _s5 = buf_set_byte(b, 5436, 84) in
  let _s6 = buf_set_byte(b, 5437, 32) in
  let _s7 = buf_set_byte(b, 5440, 68) in
  let _s8 = buf_set_byte(b, 5441, 69) in
  let _s9 = buf_set_byte(b, 5442, 78) in
  let _s10 = buf_set_byte(b, 5443, 89) in
  let _s11 = buf_set_byte(b, 5444, 32) in
  let _s12 = buf_set_byte(b, 5448, 119) in
  let _s13 = buf_set_byte(b, 5449, 114) in
  let _s14 = buf_set_byte(b, 5450, 105) in
  let _s15 = buf_set_byte(b, 5451, 116) in
  let _s16 = buf_set_byte(b, 5452, 101) in
  let _s17 = buf_set_byte(b, 5453, 45) in
  let _s18 = buf_set_byte(b, 5454, 102) in
  let _s19 = buf_set_byte(b, 5455, 97) in
  let _s20 = buf_set_byte(b, 5456, 105) in
  let _s21 = buf_set_byte(b, 5457, 108) in
  let _s22 = buf_set_byte(b, 5458, 101) in
  let _s23 = buf_set_byte(b, 5459, 100) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_45(b:int) -> int =
  let _s0 = buf_set_byte(b, 5460, 58) in
  let _s1 = buf_set_byte(b, 5461, 69) in
  let _s2 = buf_set_byte(b, 5462, 73) in
  let _s3 = buf_set_byte(b, 5463, 78) in
  let _s4 = buf_set_byte(b, 5464, 86) in
  let _s5 = buf_set_byte(b, 5465, 65) in
  let _s6 = buf_set_byte(b, 5466, 76) in
  let _s7 = buf_set_byte(b, 5467, 10) in
  let _s8 = buf_set_byte(b, 5472, 112) in
  let _s9 = buf_set_byte(b, 5473, 114) in
  let _s10 = buf_set_byte(b, 5474, 101) in
  let _s11 = buf_set_byte(b, 5475, 101) in
  let _s12 = buf_set_byte(b, 5476, 120) in
  let _s13 = buf_set_byte(b, 5477, 105) in
  let _s14 = buf_set_byte(b, 5478, 115) in
  let _s15 = buf_set_byte(b, 5479, 116) in
  let _s16 = buf_set_byte(b, 5480, 105) in
  let _s17 = buf_set_byte(b, 5481, 110) in
  let _s18 = buf_set_byte(b, 5482, 103) in
  let _s19 = buf_set_byte(b, 5483, 45) in
  let _s20 = buf_set_byte(b, 5484, 101) in
  let _s21 = buf_set_byte(b, 5485, 110) in
  let _s22 = buf_set_byte(b, 5486, 116) in
  let _s23 = buf_set_byte(b, 5487, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_46(b:int) -> int =
  let _s0 = buf_set_byte(b, 5488, 121) in
  let _s1 = buf_set_byte(b, 5489, 10) in
  let _s2 = buf_set_byte(b, 5496, 119) in
  let _s3 = buf_set_byte(b, 5497, 114) in
  let _s4 = buf_set_byte(b, 5498, 105) in
  let _s5 = buf_set_byte(b, 5499, 116) in
  let _s6 = buf_set_byte(b, 5500, 101) in
  let _s7 = buf_set_byte(b, 5501, 45) in
  let _s8 = buf_set_byte(b, 5502, 102) in
  let _s9 = buf_set_byte(b, 5503, 97) in
  let _s10 = buf_set_byte(b, 5504, 105) in
  let _s11 = buf_set_byte(b, 5505, 108) in
  let _s12 = buf_set_byte(b, 5506, 101) in
  let _s13 = buf_set_byte(b, 5507, 100) in
  let _s14 = buf_set_byte(b, 5508, 58) in
  let _s15 = buf_set_byte(b, 5512, 119) in
  let _s16 = buf_set_byte(b, 5513, 114) in
  let _s17 = buf_set_byte(b, 5514, 105) in
  let _s18 = buf_set_byte(b, 5515, 116) in
  let _s19 = buf_set_byte(b, 5516, 101) in
  let _s20 = buf_set_byte(b, 5517, 45) in
  let _s21 = buf_set_byte(b, 5518, 102) in
  let _s22 = buf_set_byte(b, 5519, 97) in
  let _s23 = buf_set_byte(b, 5520, 105) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_47(b:int) -> int =
  let _s0 = buf_set_byte(b, 5521, 108) in
  let _s1 = buf_set_byte(b, 5522, 101) in
  let _s2 = buf_set_byte(b, 5523, 100) in
  let _s3 = buf_set_byte(b, 5524, 58) in
  let _s4 = buf_set_byte(b, 5525, 87) in
  let _s5 = buf_set_byte(b, 5526, 82) in
  let _s6 = buf_set_byte(b, 5527, 73) in
  let _s7 = buf_set_byte(b, 5528, 84) in
  let _s8 = buf_set_byte(b, 5529, 69) in
  let _s9 = buf_set_byte(b, 5530, 10) in
  let _s10 = buf_set_byte(b, 5536, 119) in
  let _s11 = buf_set_byte(b, 5537, 114) in
  let _s12 = buf_set_byte(b, 5538, 105) in
  let _s13 = buf_set_byte(b, 5539, 116) in
  let _s14 = buf_set_byte(b, 5540, 101) in
  let _s15 = buf_set_byte(b, 5541, 45) in
  let _s16 = buf_set_byte(b, 5542, 102) in
  let _s17 = buf_set_byte(b, 5543, 97) in
  let _s18 = buf_set_byte(b, 5544, 105) in
  let _s19 = buf_set_byte(b, 5545, 108) in
  let _s20 = buf_set_byte(b, 5546, 101) in
  let _s21 = buf_set_byte(b, 5547, 100) in
  let _s22 = buf_set_byte(b, 5548, 58) in
  let _s23 = buf_set_byte(b, 5549, 70) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_48(b:int) -> int =
  let _s0 = buf_set_byte(b, 5550, 83) in
  let _s1 = buf_set_byte(b, 5551, 89) in
  let _s2 = buf_set_byte(b, 5552, 78) in
  let _s3 = buf_set_byte(b, 5553, 67) in
  let _s4 = buf_set_byte(b, 5554, 10) in
  let _s5 = buf_set_byte(b, 5560, 99) in
  let _s6 = buf_set_byte(b, 5561, 114) in
  let _s7 = buf_set_byte(b, 5562, 101) in
  let _s8 = buf_set_byte(b, 5563, 97) in
  let _s9 = buf_set_byte(b, 5564, 116) in
  let _s10 = buf_set_byte(b, 5565, 101) in
  let _s11 = buf_set_byte(b, 5566, 100) in
  let _s12 = buf_set_byte(b, 5567, 10) in
  let _s13 = buf_set_byte(b, 5576, 69) in
  let _s14 = buf_set_byte(b, 5577, 82) in
  let _s15 = buf_set_byte(b, 5578, 82) in
  let _s16 = buf_set_byte(b, 5579, 32) in
  let _s17 = buf_set_byte(b, 5580, 105) in
  let _s18 = buf_set_byte(b, 5581, 110) in
  let _s19 = buf_set_byte(b, 5582, 118) in
  let _s20 = buf_set_byte(b, 5583, 97) in
  let _s21 = buf_set_byte(b, 5584, 108) in
  let _s22 = buf_set_byte(b, 5585, 105) in
  let _s23 = buf_set_byte(b, 5586, 100) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_49(b:int) -> int =
  let _s0 = buf_set_byte(b, 5587, 95) in
  let _s1 = buf_set_byte(b, 5588, 115) in
  let _s2 = buf_set_byte(b, 5589, 104) in
  let _s3 = buf_set_byte(b, 5590, 97) in
  let _s4 = buf_set_byte(b, 5591, 50) in
  let _s5 = buf_set_byte(b, 5592, 53) in
  let _s6 = buf_set_byte(b, 5593, 54) in
  let _s7 = buf_set_byte(b, 5594, 95) in
  let _s8 = buf_set_byte(b, 5595, 104) in
  let _s9 = buf_set_byte(b, 5596, 101) in
  let _s10 = buf_set_byte(b, 5597, 120) in
  let _s11 = buf_set_byte(b, 5598, 10) in
  let _s12 = buf_set_byte(b, 5600, 44) in
  let _s13 = buf_set_byte(b, 5601, 49) in
  let _s14 = buf_set_byte(b, 5602, 10) in
  let _s15 = buf_set_byte(b, 5608, 44) in
  let _s16 = buf_set_byte(b, 5609, 48) in
  let _s17 = buf_set_byte(b, 5610, 10) in
  let _s18 = buf_set_byte(b, 5616, 75) in
  let _s19 = buf_set_byte(b, 5617, 69) in
  let _s20 = buf_set_byte(b, 5618, 69) in
  let _s21 = buf_set_byte(b, 5619, 80) in
  let _s22 = buf_set_byte(b, 5620, 95) in
  let _s23 = buf_set_byte(b, 5621, 80) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_50(b:int) -> int =
  let _s0 = buf_set_byte(b, 5622, 73) in
  let _s1 = buf_set_byte(b, 5623, 78) in
  let _s2 = buf_set_byte(b, 5624, 78) in
  let _s3 = buf_set_byte(b, 5625, 69) in
  let _s4 = buf_set_byte(b, 5626, 68) in
  let _s5 = buf_set_byte(b, 5632, 75) in
  let _s6 = buf_set_byte(b, 5633, 69) in
  let _s7 = buf_set_byte(b, 5634, 69) in
  let _s8 = buf_set_byte(b, 5635, 80) in
  let _s9 = buf_set_byte(b, 5636, 95) in
  let _s10 = buf_set_byte(b, 5637, 82) in
  let _s11 = buf_set_byte(b, 5638, 69) in
  let _s12 = buf_set_byte(b, 5639, 70) in
  let _s13 = buf_set_byte(b, 5640, 69) in
  let _s14 = buf_set_byte(b, 5641, 82) in
  let _s15 = buf_set_byte(b, 5642, 69) in
  let _s16 = buf_set_byte(b, 5643, 78) in
  let _s17 = buf_set_byte(b, 5644, 67) in
  let _s18 = buf_set_byte(b, 5645, 69) in
  let _s19 = buf_set_byte(b, 5646, 68) in
  let _s20 = buf_set_byte(b, 5648, 75) in
  let _s21 = buf_set_byte(b, 5649, 69) in
  let _s22 = buf_set_byte(b, 5650, 69) in
  let _s23 = buf_set_byte(b, 5651, 80) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_51(b:int) -> int =
  let _s0 = buf_set_byte(b, 5652, 95) in
  let _s1 = buf_set_byte(b, 5653, 71) in
  let _s2 = buf_set_byte(b, 5654, 82) in
  let _s3 = buf_set_byte(b, 5655, 65) in
  let _s4 = buf_set_byte(b, 5656, 67) in
  let _s5 = buf_set_byte(b, 5657, 69) in
  let _s6 = buf_set_byte(b, 5664, 68) in
  let _s7 = buf_set_byte(b, 5665, 69) in
  let _s8 = buf_set_byte(b, 5666, 76) in
  let _s9 = buf_set_byte(b, 5667, 69) in
  let _s10 = buf_set_byte(b, 5668, 84) in
  let _s11 = buf_set_byte(b, 5669, 69) in
  let _s12 = buf_set_byte(b, 5672, 84) in
  let _s13 = buf_set_byte(b, 5673, 82) in
  let _s14 = buf_set_byte(b, 5674, 85) in
  let _s15 = buf_set_byte(b, 5675, 78) in
  let _s16 = buf_set_byte(b, 5676, 67) in
  let _s17 = buf_set_byte(b, 5677, 65) in
  let _s18 = buf_set_byte(b, 5678, 84) in
  let _s19 = buf_set_byte(b, 5679, 69) in
  let _s20 = buf_set_byte(b, 5680, 10) in
  let _s21 = buf_set_byte(b, 5688, 82) in
  let _s22 = buf_set_byte(b, 5689, 69) in
  let _s23 = buf_set_byte(b, 5690, 83) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_52(b:int) -> int =
  let _s0 = buf_set_byte(b, 5691, 84) in
  let _s1 = buf_set_byte(b, 5692, 65) in
  let _s2 = buf_set_byte(b, 5693, 82) in
  let _s3 = buf_set_byte(b, 5694, 84) in
  let _s4 = buf_set_byte(b, 5695, 10) in
  let _s5 = buf_set_byte(b, 5704, 80) in
  let _s6 = buf_set_byte(b, 5705, 65) in
  let _s7 = buf_set_byte(b, 5706, 83) in
  let _s8 = buf_set_byte(b, 5707, 83) in
  let _s9 = buf_set_byte(b, 5708, 73) in
  let _s10 = buf_set_byte(b, 5709, 86) in
  let _s11 = buf_set_byte(b, 5710, 69) in
  let _s12 = buf_set_byte(b, 5711, 10) in
  let _s13 = buf_set_byte(b, 5720, 80) in
  let _s14 = buf_set_byte(b, 5721, 65) in
  let _s15 = buf_set_byte(b, 5722, 83) in
  let _s16 = buf_set_byte(b, 5723, 83) in
  let _s17 = buf_set_byte(b, 5724, 73) in
  let _s18 = buf_set_byte(b, 5725, 86) in
  let _s19 = buf_set_byte(b, 5726, 69) in
  let _s20 = buf_set_byte(b, 5727, 95) in
  let _s21 = buf_set_byte(b, 5728, 68) in
  let _s22 = buf_set_byte(b, 5729, 69) in
  let _s23 = buf_set_byte(b, 5730, 70) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_53(b:int) -> int =
  let _s0 = buf_set_byte(b, 5731, 69) in
  let _s1 = buf_set_byte(b, 5732, 82) in
  let _s2 = buf_set_byte(b, 5733, 82) in
  let _s3 = buf_set_byte(b, 5734, 69) in
  let _s4 = buf_set_byte(b, 5735, 68) in
  let _s5 = buf_set_byte(b, 5736, 10) in
  let _s6 = buf_set_byte(b, 5744, 78) in
  let _s7 = buf_set_byte(b, 5745, 79) in
  let _s8 = buf_set_byte(b, 5746, 78) in
  let _s9 = buf_set_byte(b, 5747, 69) in
  let _s10 = buf_set_byte(b, 5748, 10) in
  let _s11 = buf_set_byte(b, 5752, 70) in
  let _s12 = buf_set_byte(b, 5753, 82) in
  let _s13 = buf_set_byte(b, 5754, 79) in
  let _s14 = buf_set_byte(b, 5755, 90) in
  let _s15 = buf_set_byte(b, 5756, 69) in
  let _s16 = buf_set_byte(b, 5757, 78) in
  let _s17 = buf_set_byte(b, 5758, 95) in
  let _s18 = buf_set_byte(b, 5759, 66) in
  let _s19 = buf_set_byte(b, 5760, 89) in
  let _s20 = buf_set_byte(b, 5761, 80) in
  let _s21 = buf_set_byte(b, 5762, 65) in
  let _s22 = buf_set_byte(b, 5763, 83) in
  let _s23 = buf_set_byte(b, 5764, 83) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_54(b:int) -> int =
  let _s0 = buf_set_byte(b, 5765, 95) in
  let _s1 = buf_set_byte(b, 5766, 67) in
  let _s2 = buf_set_byte(b, 5767, 65) in
  let _s3 = buf_set_byte(b, 5768, 67) in
  let _s4 = buf_set_byte(b, 5769, 72) in
  let _s5 = buf_set_byte(b, 5770, 69) in
  let _s6 = buf_set_byte(b, 5771, 10) in
  let _s7 = buf_set_byte(b, 5776, 67) in
  let _s8 = buf_set_byte(b, 5777, 65) in
  let _s9 = buf_set_byte(b, 5778, 67) in
  let _s10 = buf_set_byte(b, 5779, 72) in
  let _s11 = buf_set_byte(b, 5780, 69) in
  let _s12 = buf_set_byte(b, 5781, 95) in
  let _s13 = buf_set_byte(b, 5782, 72) in
  let _s14 = buf_set_byte(b, 5783, 73) in
  let _s15 = buf_set_byte(b, 5784, 84) in
  let _s16 = buf_set_byte(b, 5785, 95) in
  let _s17 = buf_set_byte(b, 5786, 77) in
  let _s18 = buf_set_byte(b, 5787, 73) in
  let _s19 = buf_set_byte(b, 5788, 83) in
  let _s20 = buf_set_byte(b, 5789, 83) in
  let _s21 = buf_set_byte(b, 5790, 10) in
  let _s22 = buf_set_byte(b, 5792, 83) in
  let _s23 = buf_set_byte(b, 5793, 84) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_55(b:int) -> int =
  let _s0 = buf_set_byte(b, 5794, 65) in
  let _s1 = buf_set_byte(b, 5795, 84) in
  let _s2 = buf_set_byte(b, 5796, 88) in
  let _s3 = buf_set_byte(b, 5797, 95) in
  let _s4 = buf_set_byte(b, 5798, 78) in
  let _s5 = buf_set_byte(b, 5799, 69) in
  let _s6 = buf_set_byte(b, 5800, 69) in
  let _s7 = buf_set_byte(b, 5801, 68) in
  let _s8 = buf_set_byte(b, 5802, 69) in
  let _s9 = buf_set_byte(b, 5803, 68) in
  let _s10 = buf_set_byte(b, 5804, 10) in
  let _s11 = buf_set_byte(b, 5808, 70) in
  let _s12 = buf_set_byte(b, 5809, 85) in
  let _s13 = buf_set_byte(b, 5810, 76) in
  let _s14 = buf_set_byte(b, 5811, 76) in
  let _s15 = buf_set_byte(b, 5816, 78) in
  let _s16 = buf_set_byte(b, 5817, 79) in
  let _s17 = buf_set_byte(b, 5818, 82) in
  let _s18 = buf_set_byte(b, 5819, 77) in
  let _s19 = buf_set_byte(b, 5820, 65) in
  let _s20 = buf_set_byte(b, 5821, 76) in
  let _s21 = buf_set_byte(b, 5824, 44) in
  let _s22 = buf_set_byte(b, 5825, 50) in
  let _s23 = buf_set_byte(b, 5826, 48) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_56(b:int) -> int =
  let _s0 = buf_set_byte(b, 5827, 48) in
  let _s1 = buf_set_byte(b, 5828, 48) in
  let _s2 = buf_set_byte(b, 5829, 44) in
  let _s3 = buf_set_byte(b, 5830, 54) in
  let _s4 = buf_set_byte(b, 5831, 55) in
  let _s5 = buf_set_byte(b, 5832, 49) in
  let _s6 = buf_set_byte(b, 5833, 48) in
  let _s7 = buf_set_byte(b, 5834, 56) in
  let _s8 = buf_set_byte(b, 5835, 56) in
  let _s9 = buf_set_byte(b, 5836, 54) in
  let _s10 = buf_set_byte(b, 5837, 52) in
  let _s11 = buf_set_byte(b, 5838, 44) in
  let _s12 = buf_set_byte(b, 5839, 45) in
  let _s13 = buf_set_byte(b, 5848, 44) in
  let _s14 = buf_set_byte(b, 5849, 77) in
  let _s15 = buf_set_byte(b, 5850, 69) in
  let _s16 = buf_set_byte(b, 5851, 77) in
  let _s17 = buf_set_byte(b, 5852, 79) in
  let _s18 = buf_set_byte(b, 5853, 82) in
  let _s19 = buf_set_byte(b, 5854, 89) in
  let _s20 = buf_set_byte(b, 5855, 10) in
  let _s21 = buf_set_byte(b, 5864, 68) in
  let _s22 = buf_set_byte(b, 5865, 69) in
  let _s23 = buf_set_byte(b, 5866, 78) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_57(b:int) -> int =
  let _s0 = buf_set_byte(b, 5867, 89) in
  let _s1 = buf_set_byte(b, 5868, 95) in
  let _s2 = buf_set_byte(b, 5869, 69) in
  let _s3 = buf_set_byte(b, 5870, 88) in
  let _s4 = buf_set_byte(b, 5871, 84) in
  let _s5 = buf_set_byte(b, 5872, 10) in
  let _s6 = buf_set_byte(b, 5880, 68) in
  let _s7 = buf_set_byte(b, 5881, 69) in
  let _s8 = buf_set_byte(b, 5882, 78) in
  let _s9 = buf_set_byte(b, 5883, 89) in
  let _s10 = buf_set_byte(b, 5884, 95) in
  let _s11 = buf_set_byte(b, 5885, 69) in
  let _s12 = buf_set_byte(b, 5886, 77) in
  let _s13 = buf_set_byte(b, 5887, 80) in
  let _s14 = buf_set_byte(b, 5888, 84) in
  let _s15 = buf_set_byte(b, 5889, 89) in
  let _s16 = buf_set_byte(b, 5890, 10) in
  let _s17 = buf_set_byte(b, 5896, 68) in
  let _s18 = buf_set_byte(b, 5897, 69) in
  let _s19 = buf_set_byte(b, 5898, 78) in
  let _s20 = buf_set_byte(b, 5899, 89) in
  let _s21 = buf_set_byte(b, 5900, 95) in
  let _s22 = buf_set_byte(b, 5901, 83) in
  let _s23 = buf_set_byte(b, 5902, 73) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_58(b:int) -> int =
  let _s0 = buf_set_byte(b, 5903, 90) in
  let _s1 = buf_set_byte(b, 5904, 69) in
  let _s2 = buf_set_byte(b, 5905, 10) in
  let _s3 = buf_set_byte(b, 5912, 65) in
  let _s4 = buf_set_byte(b, 5913, 76) in
  let _s5 = buf_set_byte(b, 5914, 76) in
  let _s6 = buf_set_byte(b, 5915, 79) in
  let _s7 = buf_set_byte(b, 5916, 87) in
  let _s8 = buf_set_byte(b, 5917, 10) in
  let _s9 = buf_set_byte(b, 5920, 69) in
  let _s10 = buf_set_byte(b, 5921, 82) in
  let _s11 = buf_set_byte(b, 5922, 82) in
  let _s12 = buf_set_byte(b, 5923, 95) in
  let _s13 = buf_set_byte(b, 5924, 82) in
  let _s14 = buf_set_byte(b, 5925, 79) in
  let _s15 = buf_set_byte(b, 5926, 79) in
  let _s16 = buf_set_byte(b, 5927, 77) in
  let _s17 = buf_set_byte(b, 5928, 95) in
  let _s18 = buf_set_byte(b, 5929, 73) in
  let _s19 = buf_set_byte(b, 5930, 68) in
  let _s20 = buf_set_byte(b, 5931, 10) in
  let _s21 = buf_set_byte(b, 5936, 69) in
  let _s22 = buf_set_byte(b, 5937, 82) in
  let _s23 = buf_set_byte(b, 5938, 82) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_59(b:int) -> int =
  let _s0 = buf_set_byte(b, 5939, 95) in
  let _s1 = buf_set_byte(b, 5940, 69) in
  let _s2 = buf_set_byte(b, 5941, 77) in
  let _s3 = buf_set_byte(b, 5942, 80) in
  let _s4 = buf_set_byte(b, 5943, 84) in
  let _s5 = buf_set_byte(b, 5944, 89) in
  let _s6 = buf_set_byte(b, 5945, 10) in
  let _s7 = buf_set_byte(b, 5952, 69) in
  let _s8 = buf_set_byte(b, 5953, 82) in
  let _s9 = buf_set_byte(b, 5954, 82) in
  let _s10 = buf_set_byte(b, 5955, 95) in
  let _s11 = buf_set_byte(b, 5956, 66) in
  let _s12 = buf_set_byte(b, 5957, 79) in
  let _s13 = buf_set_byte(b, 5958, 68) in
  let _s14 = buf_set_byte(b, 5959, 89) in
  let _s15 = buf_set_byte(b, 5960, 95) in
  let _s16 = buf_set_byte(b, 5961, 83) in
  let _s17 = buf_set_byte(b, 5962, 73) in
  let _s18 = buf_set_byte(b, 5963, 90) in
  let _s19 = buf_set_byte(b, 5964, 69) in
  let _s20 = buf_set_byte(b, 5965, 10) in
  let _s21 = buf_set_byte(b, 5968, 69) in
  let _s22 = buf_set_byte(b, 5969, 82) in
  let _s23 = buf_set_byte(b, 5970, 82) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_60(b:int) -> int =
  let _s0 = buf_set_byte(b, 5971, 95) in
  let _s1 = buf_set_byte(b, 5972, 65) in
  let _s2 = buf_set_byte(b, 5973, 84) in
  let _s3 = buf_set_byte(b, 5974, 84) in
  let _s4 = buf_set_byte(b, 5975, 65) in
  let _s5 = buf_set_byte(b, 5976, 67) in
  let _s6 = buf_set_byte(b, 5977, 72) in
  let _s7 = buf_set_byte(b, 5978, 95) in
  let _s8 = buf_set_byte(b, 5979, 67) in
  let _s9 = buf_set_byte(b, 5980, 79) in
  let _s10 = buf_set_byte(b, 5981, 85) in
  let _s11 = buf_set_byte(b, 5982, 78) in
  let _s12 = buf_set_byte(b, 5983, 84) in
  let _s13 = buf_set_byte(b, 5984, 10) in
  let _s14 = buf_set_byte(b, 5992, 69) in
  let _s15 = buf_set_byte(b, 5993, 82) in
  let _s16 = buf_set_byte(b, 5994, 82) in
  let _s17 = buf_set_byte(b, 5995, 95) in
  let _s18 = buf_set_byte(b, 5996, 83) in
  let _s19 = buf_set_byte(b, 5997, 69) in
  let _s20 = buf_set_byte(b, 5998, 81) in
  let _s21 = buf_set_byte(b, 5999, 95) in
  let _s22 = buf_set_byte(b, 6000, 82) in
  let _s23 = buf_set_byte(b, 6001, 69) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_61(b:int) -> int =
  let _s0 = buf_set_byte(b, 6002, 80) in
  let _s1 = buf_set_byte(b, 6003, 76) in
  let _s2 = buf_set_byte(b, 6004, 65) in
  let _s3 = buf_set_byte(b, 6005, 89) in
  let _s4 = buf_set_byte(b, 6006, 10) in
  let _s5 = buf_set_byte(b, 6008, 79) in
  let _s6 = buf_set_byte(b, 6009, 75) in
  let _s7 = buf_set_byte(b, 6010, 10) in
  let _s8 = buf_set_byte(b, 6016, 83) in
  let _s9 = buf_set_byte(b, 6017, 75) in
  let _s10 = buf_set_byte(b, 6018, 73) in
  let _s11 = buf_set_byte(b, 6019, 80) in
  let _s12 = buf_set_byte(b, 6020, 95) in
  let _s13 = buf_set_byte(b, 6021, 84) in
  let _s14 = buf_set_byte(b, 6022, 79) in
  let _s15 = buf_set_byte(b, 6023, 79) in
  let _s16 = buf_set_byte(b, 6024, 95) in
  let _s17 = buf_set_byte(b, 6025, 76) in
  let _s18 = buf_set_byte(b, 6026, 65) in
  let _s19 = buf_set_byte(b, 6027, 82) in
  let _s20 = buf_set_byte(b, 6028, 71) in
  let _s21 = buf_set_byte(b, 6029, 69) in
  let _s22 = buf_set_byte(b, 6030, 32) in
  let _s23 = buf_set_byte(b, 6031, 48) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_62(b:int) -> int =
  let _s0 = buf_set_byte(b, 6032, 10) in
  let _s1 = buf_set_byte(b, 6040, 73) in
  let _s2 = buf_set_byte(b, 6041, 78) in
  let _s3 = buf_set_byte(b, 6042, 83) in
  let _s4 = buf_set_byte(b, 6043, 69) in
  let _s5 = buf_set_byte(b, 6044, 82) in
  let _s6 = buf_set_byte(b, 6045, 84) in
  let _s7 = buf_set_byte(b, 6046, 32) in
  let _s8 = buf_set_byte(b, 6047, 48) in
  let _s9 = buf_set_byte(b, 6048, 10) in
  let _s10 = buf_set_byte(b, 6056, 69) in
  let _s11 = buf_set_byte(b, 6057, 86) in
  let _s12 = buf_set_byte(b, 6058, 73) in
  let _s13 = buf_set_byte(b, 6059, 67) in
  let _s14 = buf_set_byte(b, 6060, 84) in
  let _s15 = buf_set_byte(b, 6061, 32) in
  let _s16 = buf_set_byte(b, 6064, 68) in
  let _s17 = buf_set_byte(b, 6065, 69) in
  let _s18 = buf_set_byte(b, 6066, 70) in
  let _s19 = buf_set_byte(b, 6067, 69) in
  let _s20 = buf_set_byte(b, 6068, 82) in
  let _s21 = buf_set_byte(b, 6069, 10) in
  let _s22 = buf_set_byte(b, 6072, 70) in
  let _s23 = buf_set_byte(b, 6073, 76) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_63(b:int) -> int =
  let _s0 = buf_set_byte(b, 6074, 85) in
  let _s1 = buf_set_byte(b, 6075, 83) in
  let _s2 = buf_set_byte(b, 6076, 72) in
  let _s3 = buf_set_byte(b, 6077, 95) in
  let _s4 = buf_set_byte(b, 6078, 66) in
  let _s5 = buf_set_byte(b, 6079, 89) in
  let _s6 = buf_set_byte(b, 6080, 84) in
  let _s7 = buf_set_byte(b, 6081, 69) in
  let _s8 = buf_set_byte(b, 6082, 83) in
  let _s9 = buf_set_byte(b, 6083, 10) in
  let _s10 = buf_set_byte(b, 6088, 70) in
  let _s11 = buf_set_byte(b, 6089, 76) in
  let _s12 = buf_set_byte(b, 6090, 85) in
  let _s13 = buf_set_byte(b, 6091, 83) in
  let _s14 = buf_set_byte(b, 6092, 72) in
  let _s15 = buf_set_byte(b, 6093, 95) in
  let _s16 = buf_set_byte(b, 6094, 79) in
  let _s17 = buf_set_byte(b, 6095, 80) in
  let _s18 = buf_set_byte(b, 6096, 83) in
  let _s19 = buf_set_byte(b, 6097, 10) in
  let _s20 = buf_set_byte(b, 6104, 70) in
  let _s21 = buf_set_byte(b, 6105, 76) in
  let _s22 = buf_set_byte(b, 6106, 85) in
  let _s23 = buf_set_byte(b, 6107, 83) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_64(b:int) -> int =
  let _s0 = buf_set_byte(b, 6108, 72) in
  let _s1 = buf_set_byte(b, 6109, 95) in
  let _s2 = buf_set_byte(b, 6110, 65) in
  let _s3 = buf_set_byte(b, 6111, 71) in
  let _s4 = buf_set_byte(b, 6112, 69) in
  let _s5 = buf_set_byte(b, 6113, 10) in
  let _s6 = buf_set_byte(b, 6120, 82) in
  let _s7 = buf_set_byte(b, 6121, 69) in
  let _s8 = buf_set_byte(b, 6122, 86) in
  let _s9 = buf_set_byte(b, 6123, 79) in
  let _s10 = buf_set_byte(b, 6124, 75) in
  let _s11 = buf_set_byte(b, 6125, 69) in
  let _s12 = buf_set_byte(b, 6126, 68) in
  let _s13 = buf_set_byte(b, 6127, 10) in
  let _s14 = buf_set_byte(b, 6136, 73) in
  let _s15 = buf_set_byte(b, 6137, 78) in
  let _s16 = buf_set_byte(b, 6138, 86) in
  let _s17 = buf_set_byte(b, 6139, 65) in
  let _s18 = buf_set_byte(b, 6140, 76) in
  let _s19 = buf_set_byte(b, 6141, 73) in
  let _s20 = buf_set_byte(b, 6142, 68) in
  let _s21 = buf_set_byte(b, 6143, 95) in
  let _s22 = buf_set_byte(b, 6144, 87) in
  let _s23 = buf_set_byte(b, 6145, 73) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_65(b:int) -> int =
  let _s0 = buf_set_byte(b, 6146, 78) in
  let _s1 = buf_set_byte(b, 6147, 68) in
  let _s2 = buf_set_byte(b, 6148, 79) in
  let _s3 = buf_set_byte(b, 6149, 87) in
  let _s4 = buf_set_byte(b, 6150, 10) in
  let _s5 = buf_set_byte(b, 6152, 78) in
  let _s6 = buf_set_byte(b, 6153, 79) in
  let _s7 = buf_set_byte(b, 6154, 84) in
  let _s8 = buf_set_byte(b, 6155, 95) in
  let _s9 = buf_set_byte(b, 6156, 89) in
  let _s10 = buf_set_byte(b, 6157, 69) in
  let _s11 = buf_set_byte(b, 6158, 84) in
  let _s12 = buf_set_byte(b, 6159, 95) in
  let _s13 = buf_set_byte(b, 6160, 86) in
  let _s14 = buf_set_byte(b, 6161, 65) in
  let _s15 = buf_set_byte(b, 6162, 76) in
  let _s16 = buf_set_byte(b, 6163, 73) in
  let _s17 = buf_set_byte(b, 6164, 68) in
  let _s18 = buf_set_byte(b, 6165, 10) in
  let _s19 = buf_set_byte(b, 6168, 69) in
  let _s20 = buf_set_byte(b, 6169, 88) in
  let _s21 = buf_set_byte(b, 6170, 80) in
  let _s22 = buf_set_byte(b, 6171, 73) in
  let _s23 = buf_set_byte(b, 6172, 82) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_66(b:int) -> int =
  let _s0 = buf_set_byte(b, 6173, 69) in
  let _s1 = buf_set_byte(b, 6174, 68) in
  let _s2 = buf_set_byte(b, 6175, 10) in
  let _s3 = buf_set_byte(b, 6184, 86) in
  let _s4 = buf_set_byte(b, 6185, 65) in
  let _s5 = buf_set_byte(b, 6186, 76) in
  let _s6 = buf_set_byte(b, 6187, 73) in
  let _s7 = buf_set_byte(b, 6188, 68) in
  let _s8 = buf_set_byte(b, 6189, 10) in
  let _s9 = buf_set_byte(b, 6192, 68) in
  let _s10 = buf_set_byte(b, 6193, 69) in
  let _s11 = buf_set_byte(b, 6194, 78) in
  let _s12 = buf_set_byte(b, 6195, 89) in
  let _s13 = buf_set_byte(b, 6196, 95) in
  let _s14 = buf_set_byte(b, 6197, 66) in
  let _s15 = buf_set_byte(b, 6198, 65) in
  let _s16 = buf_set_byte(b, 6199, 78) in
  let _s17 = buf_set_byte(b, 6200, 78) in
  let _s18 = buf_set_byte(b, 6201, 69) in
  let _s19 = buf_set_byte(b, 6202, 68) in
  let _s20 = buf_set_byte(b, 6203, 10) in
  let _s21 = buf_set_byte(b, 6208, 68) in
  let _s22 = buf_set_byte(b, 6209, 69) in
  let _s23 = buf_set_byte(b, 6210, 78) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_67(b:int) -> int =
  let _s0 = buf_set_byte(b, 6211, 89) in
  let _s1 = buf_set_byte(b, 6212, 95) in
  let _s2 = buf_set_byte(b, 6213, 77) in
  let _s3 = buf_set_byte(b, 6214, 85) in
  let _s4 = buf_set_byte(b, 6215, 84) in
  let _s5 = buf_set_byte(b, 6216, 69) in
  let _s6 = buf_set_byte(b, 6217, 68) in
  let _s7 = buf_set_byte(b, 6218, 10) in
  let _s8 = buf_set_byte(b, 6224, 68) in
  let _s9 = buf_set_byte(b, 6225, 69) in
  let _s10 = buf_set_byte(b, 6226, 78) in
  let _s11 = buf_set_byte(b, 6227, 89) in
  let _s12 = buf_set_byte(b, 6228, 95) in
  let _s13 = buf_set_byte(b, 6229, 82) in
  let _s14 = buf_set_byte(b, 6230, 79) in
  let _s15 = buf_set_byte(b, 6231, 76) in
  let _s16 = buf_set_byte(b, 6232, 69) in
  let _s17 = buf_set_byte(b, 6233, 10) in
  let _s18 = buf_set_byte(b, 6240, 32) in
  let _s19 = buf_set_byte(b, 6241, 49) in
  let _s20 = buf_set_byte(b, 6242, 10) in
  let _s21 = buf_set_byte(b, 6248, 32) in
  let _s22 = buf_set_byte(b, 6249, 48) in
  let _s23 = buf_set_byte(b, 6250, 10) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_68(b:int) -> int =
  let _s0 = buf_set_byte(b, 6256, 80) in
  let _s1 = buf_set_byte(b, 6257, 78) in
  let _s2 = buf_set_byte(b, 6258, 71) in
  let _s3 = buf_set_byte(b, 6259, 10) in
  let _s4 = buf_set_byte(b, 6264, 74) in
  let _s5 = buf_set_byte(b, 6265, 80) in
  let _s6 = buf_set_byte(b, 6266, 69) in
  let _s7 = buf_set_byte(b, 6267, 71) in
  let _s8 = buf_set_byte(b, 6268, 10) in
  let _s9 = buf_set_byte(b, 6272, 80) in
  let _s10 = buf_set_byte(b, 6273, 68) in
  let _s11 = buf_set_byte(b, 6274, 70) in
  let _s12 = buf_set_byte(b, 6275, 10) in
  let _s13 = buf_set_byte(b, 6280, 90) in
  let _s14 = buf_set_byte(b, 6281, 73) in
  let _s15 = buf_set_byte(b, 6282, 80) in
  let _s16 = buf_set_byte(b, 6283, 10) in
  let _s17 = buf_set_byte(b, 6288, 82) in
  let _s18 = buf_set_byte(b, 6289, 73) in
  let _s19 = buf_set_byte(b, 6290, 70) in
  let _s20 = buf_set_byte(b, 6291, 70) in
  let _s21 = buf_set_byte(b, 6292, 10) in
  let _s22 = buf_set_byte(b, 6296, 85) in
  let _s23 = buf_set_byte(b, 6297, 78) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_69(b:int) -> int =
  let _s0 = buf_set_byte(b, 6298, 75) in
  let _s1 = buf_set_byte(b, 6299, 78) in
  let _s2 = buf_set_byte(b, 6300, 79) in
  let _s3 = buf_set_byte(b, 6301, 87) in
  let _s4 = buf_set_byte(b, 6302, 78) in
  let _s5 = buf_set_byte(b, 6303, 10) in
  let _s6 = buf_set_byte(b, 6312, 67) in
  let _s7 = buf_set_byte(b, 6313, 79) in
  let _s8 = buf_set_byte(b, 6314, 77) in
  let _s9 = buf_set_byte(b, 6315, 80) in
  let _s10 = buf_set_byte(b, 6316, 76) in
  let _s11 = buf_set_byte(b, 6317, 69) in
  let _s12 = buf_set_byte(b, 6318, 84) in
  let _s13 = buf_set_byte(b, 6319, 69) in
  let _s14 = buf_set_byte(b, 6320, 32) in
  let _s15 = buf_set_byte(b, 6328, 78) in
  let _s16 = buf_set_byte(b, 6329, 69) in
  let _s17 = buf_set_byte(b, 6330, 88) in
  let _s18 = buf_set_byte(b, 6331, 84) in
  let _s19 = buf_set_byte(b, 6332, 32) in
  let _s20 = buf_set_byte(b, 6336, 65) in
  let _s21 = buf_set_byte(b, 6337, 76) in
  let _s22 = buf_set_byte(b, 6338, 76) in
  let _s23 = buf_set_byte(b, 6339, 79) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_70(b:int) -> int =
  let _s0 = buf_set_byte(b, 6340, 87) in
  let _s1 = buf_set_byte(b, 6341, 32) in
  let _s2 = buf_set_byte(b, 6344, 84) in
  let _s3 = buf_set_byte(b, 6345, 72) in
  let _s4 = buf_set_byte(b, 6346, 82) in
  let _s5 = buf_set_byte(b, 6347, 79) in
  let _s6 = buf_set_byte(b, 6348, 84) in
  let _s7 = buf_set_byte(b, 6349, 84) in
  let _s8 = buf_set_byte(b, 6350, 76) in
  let _s9 = buf_set_byte(b, 6351, 69) in
  let _s10 = buf_set_byte(b, 6352, 32) in
  let _s11 = buf_set_byte(b, 6360, 69) in
  let _s12 = buf_set_byte(b, 6361, 82) in
  let _s13 = buf_set_byte(b, 6362, 82) in
  let _s14 = buf_set_byte(b, 6363, 95) in
  let _s15 = buf_set_byte(b, 6364, 79) in
  let _s16 = buf_set_byte(b, 6365, 85) in
  let _s17 = buf_set_byte(b, 6366, 84) in
  let _s18 = buf_set_byte(b, 6367, 95) in
  let _s19 = buf_set_byte(b, 6368, 79) in
  let _s20 = buf_set_byte(b, 6369, 70) in
  let _s21 = buf_set_byte(b, 6370, 95) in
  let _s22 = buf_set_byte(b, 6371, 82) in
  let _s23 = buf_set_byte(b, 6372, 65) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_71(b:int) -> int =
  let _s0 = buf_set_byte(b, 6373, 78) in
  let _s1 = buf_set_byte(b, 6374, 71) in
  let _s2 = buf_set_byte(b, 6375, 69) in
  let _s3 = buf_set_byte(b, 6376, 10) in
  let _s4 = buf_set_byte(b, 6384, 78) in
  let _s5 = buf_set_byte(b, 6385, 79) in
  let _s6 = buf_set_byte(b, 6386, 79) in
  let _s7 = buf_set_byte(b, 6387, 80) in
  let _s8 = buf_set_byte(b, 6388, 32) in
  let _s9 = buf_set_byte(b, 6392, 65) in
  let _s10 = buf_set_byte(b, 6393, 68) in
  let _s11 = buf_set_byte(b, 6394, 86) in
  let _s12 = buf_set_byte(b, 6395, 65) in
  let _s13 = buf_set_byte(b, 6396, 78) in
  let _s14 = buf_set_byte(b, 6397, 67) in
  let _s15 = buf_set_byte(b, 6398, 69) in
  let _s16 = buf_set_byte(b, 6399, 68) in
  let _s17 = buf_set_byte(b, 6400, 32) in
  let _s18 = buf_set_byte(b, 6408, 82) in
  let _s19 = buf_set_byte(b, 6409, 69) in
  let _s20 = buf_set_byte(b, 6410, 83) in
  let _s21 = buf_set_byte(b, 6411, 89) in
  let _s22 = buf_set_byte(b, 6412, 78) in
  let _s23 = buf_set_byte(b, 6413, 67) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_72(b:int) -> int =
  let _s0 = buf_set_byte(b, 6414, 32) in
  let _s1 = buf_set_byte(b, 6416, 85) in
  let _s2 = buf_set_byte(b, 6417, 80) in
  let _s3 = buf_set_byte(b, 6418, 95) in
  let _s4 = buf_set_byte(b, 6419, 84) in
  let _s5 = buf_set_byte(b, 6420, 79) in
  let _s6 = buf_set_byte(b, 6421, 95) in
  let _s7 = buf_set_byte(b, 6422, 68) in
  let _s8 = buf_set_byte(b, 6423, 65) in
  let _s9 = buf_set_byte(b, 6424, 84) in
  let _s10 = buf_set_byte(b, 6425, 69) in
  let _s11 = buf_set_byte(b, 6426, 32) in
  let _s12 = buf_set_byte(b, 6432, 80) in
  let _s13 = buf_set_byte(b, 6433, 85) in
  let _s14 = buf_set_byte(b, 6434, 76) in
  let _s15 = buf_set_byte(b, 6435, 76) in
  let _s16 = buf_set_byte(b, 6436, 32) in
  let _s17 = buf_set_byte(b, 6440, 68) in
  let _s18 = buf_set_byte(b, 6441, 69) in
  let _s19 = buf_set_byte(b, 6442, 78) in
  let _s20 = buf_set_byte(b, 6443, 89) in
  let _s21 = buf_set_byte(b, 6444, 95) in
  let _s22 = buf_set_byte(b, 6445, 85) in
  let _s23 = buf_set_byte(b, 6446, 78) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_73(b:int) -> int =
  let _s0 = buf_set_byte(b, 6447, 77) in
  let _s1 = buf_set_byte(b, 6448, 65) in
  let _s2 = buf_set_byte(b, 6449, 83) in
  let _s3 = buf_set_byte(b, 6450, 75) in
  let _s4 = buf_set_byte(b, 6451, 69) in
  let _s5 = buf_set_byte(b, 6452, 68) in
  let _s6 = buf_set_byte(b, 6453, 10) in
  let _s7 = buf_set_byte(b, 6456, 68) in
  let _s8 = buf_set_byte(b, 6457, 69) in
  let _s9 = buf_set_byte(b, 6458, 78) in
  let _s10 = buf_set_byte(b, 6459, 89) in
  let _s11 = buf_set_byte(b, 6460, 95) in
  let _s12 = buf_set_byte(b, 6461, 79) in
  let _s13 = buf_set_byte(b, 6462, 80) in
  let _s14 = buf_set_byte(b, 6463, 67) in
  let _s15 = buf_set_byte(b, 6464, 79) in
  let _s16 = buf_set_byte(b, 6465, 68) in
  let _s17 = buf_set_byte(b, 6466, 69) in
  let _s18 = buf_set_byte(b, 6467, 10) in
  let _s19 = buf_set_byte(b, 6472, 68) in
  let _s20 = buf_set_byte(b, 6473, 69) in
  let _s21 = buf_set_byte(b, 6474, 78) in
  let _s22 = buf_set_byte(b, 6475, 89) in
  let _s23 = buf_set_byte(b, 6476, 95) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_74(b:int) -> int =
  let _s0 = buf_set_byte(b, 6477, 84) in
  let _s1 = buf_set_byte(b, 6478, 79) in
  let _s2 = buf_set_byte(b, 6479, 79) in
  let _s3 = buf_set_byte(b, 6480, 95) in
  let _s4 = buf_set_byte(b, 6481, 76) in
  let _s5 = buf_set_byte(b, 6482, 65) in
  let _s6 = buf_set_byte(b, 6483, 82) in
  let _s7 = buf_set_byte(b, 6484, 71) in
  let _s8 = buf_set_byte(b, 6485, 69) in
  let _s9 = buf_set_byte(b, 6486, 10) in
  let _s10 = buf_set_byte(b, 6488, 68) in
  let _s11 = buf_set_byte(b, 6489, 82) in
  let _s12 = buf_set_byte(b, 6490, 79) in
  let _s13 = buf_set_byte(b, 6491, 80) in
  let _s14 = buf_set_byte(b, 6492, 95) in
  let _s15 = buf_set_byte(b, 6493, 69) in
  let _s16 = buf_set_byte(b, 6494, 88) in
  let _s17 = buf_set_byte(b, 6495, 80) in
  let _s18 = buf_set_byte(b, 6496, 73) in
  let _s19 = buf_set_byte(b, 6497, 82) in
  let _s20 = buf_set_byte(b, 6498, 69) in
  let _s21 = buf_set_byte(b, 6499, 68) in
  let _s22 = buf_set_byte(b, 6500, 10) in
  let _s23 = buf_set_byte(b, 6504, 83) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_75(b:int) -> int =
  let _s0 = buf_set_byte(b, 6505, 69) in
  let _s1 = buf_set_byte(b, 6506, 78) in
  let _s2 = buf_set_byte(b, 6507, 68) in
  let _s3 = buf_set_byte(b, 6508, 95) in
  let _s4 = buf_set_byte(b, 6509, 73) in
  let _s5 = buf_set_byte(b, 6510, 77) in
  let _s6 = buf_set_byte(b, 6511, 77) in
  let _s7 = buf_set_byte(b, 6512, 69) in
  let _s8 = buf_set_byte(b, 6513, 68) in
  let _s9 = buf_set_byte(b, 6514, 73) in
  let _s10 = buf_set_byte(b, 6515, 65) in
  let _s11 = buf_set_byte(b, 6516, 84) in
  let _s12 = buf_set_byte(b, 6517, 69) in
  let _s13 = buf_set_byte(b, 6518, 10) in
  let _s14 = buf_set_byte(b, 6520, 66) in
  let _s15 = buf_set_byte(b, 6521, 65) in
  let _s16 = buf_set_byte(b, 6522, 84) in
  let _s17 = buf_set_byte(b, 6523, 67) in
  let _s18 = buf_set_byte(b, 6524, 72) in
  let _s19 = buf_set_byte(b, 6525, 10) in
  let _s20 = buf_set_byte(b, 6528, 68) in
  let _s21 = buf_set_byte(b, 6529, 69) in
  let _s22 = buf_set_byte(b, 6530, 78) in
  let _s23 = buf_set_byte(b, 6531, 89) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_76(b:int) -> int =
  let _s0 = buf_set_byte(b, 6532, 95) in
  let _s1 = buf_set_byte(b, 6533, 85) in
  let _s2 = buf_set_byte(b, 6534, 78) in
  let _s3 = buf_set_byte(b, 6535, 83) in
  let _s4 = buf_set_byte(b, 6536, 65) in
  let _s5 = buf_set_byte(b, 6537, 70) in
  let _s6 = buf_set_byte(b, 6538, 69) in
  let _s7 = buf_set_byte(b, 6539, 10) in
  let _s8 = buf_set_byte(b, 6544, 83) in
  let _s9 = buf_set_byte(b, 6545, 65) in
  let _s10 = buf_set_byte(b, 6546, 70) in
  let _s11 = buf_set_byte(b, 6547, 69) in
  let _s12 = buf_set_byte(b, 6548, 10) in
  let _s13 = buf_set_byte(b, 6552, 82) in
  let _s14 = buf_set_byte(b, 6553, 79) in
  let _s15 = buf_set_byte(b, 6554, 84) in
  let _s16 = buf_set_byte(b, 6555, 65) in
  let _s17 = buf_set_byte(b, 6556, 84) in
  let _s18 = buf_set_byte(b, 6557, 69) in
  let _s19 = buf_set_byte(b, 6558, 10) in
  let _s20 = buf_set_byte(b, 6560, 75) in
  let _s21 = buf_set_byte(b, 6561, 69) in
  let _s22 = buf_set_byte(b, 6562, 69) in
  let _s23 = buf_set_byte(b, 6563, 80) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_77(b:int) -> int =
  let _s0 = buf_set_byte(b, 6564, 10) in
  let _s1 = buf_set_byte(b, 6568, 65) in
  let _s2 = buf_set_byte(b, 6569, 67) in
  let _s3 = buf_set_byte(b, 6570, 81) in
  let _s4 = buf_set_byte(b, 6571, 85) in
  let _s5 = buf_set_byte(b, 6572, 73) in
  let _s6 = buf_set_byte(b, 6573, 82) in
  let _s7 = buf_set_byte(b, 6574, 69) in
  let _s8 = buf_set_byte(b, 6575, 10) in
  let _s9 = buf_set_byte(b, 6584, 81) in
  let _s10 = buf_set_byte(b, 6585, 85) in
  let _s11 = buf_set_byte(b, 6586, 69) in
  let _s12 = buf_set_byte(b, 6587, 85) in
  let _s13 = buf_set_byte(b, 6588, 69) in
  let _s14 = buf_set_byte(b, 6589, 10) in
  let _s15 = buf_set_byte(b, 6592, 82) in
  let _s16 = buf_set_byte(b, 6593, 69) in
  let _s17 = buf_set_byte(b, 6594, 74) in
  let _s18 = buf_set_byte(b, 6595, 69) in
  let _s19 = buf_set_byte(b, 6596, 67) in
  let _s20 = buf_set_byte(b, 6597, 84) in
  let _s21 = buf_set_byte(b, 6598, 95) in
  let _s22 = buf_set_byte(b, 6599, 66) in
  let _s23 = buf_set_byte(b, 6600, 85) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_78(b:int) -> int =
  let _s0 = buf_set_byte(b, 6601, 83) in
  let _s1 = buf_set_byte(b, 6602, 89) in
  let _s2 = buf_set_byte(b, 6603, 10) in
  let _s3 = buf_set_byte(b, 6608, 80) in
  let _s4 = buf_set_byte(b, 6609, 82) in
  let _s5 = buf_set_byte(b, 6610, 85) in
  let _s6 = buf_set_byte(b, 6611, 78) in
  let _s7 = buf_set_byte(b, 6612, 69) in
  let _s8 = buf_set_byte(b, 6613, 10) in
  let _s9 = buf_set_byte(b, 6616, 112) in
  let _s10 = buf_set_byte(b, 6617, 110) in
  let _s11 = buf_set_byte(b, 6618, 103) in
  let _s12 = buf_set_byte(b, 6624, 106) in
  let _s13 = buf_set_byte(b, 6625, 112) in
  let _s14 = buf_set_byte(b, 6626, 103) in
  let _s15 = buf_set_byte(b, 6632, 106) in
  let _s16 = buf_set_byte(b, 6633, 112) in
  let _s17 = buf_set_byte(b, 6634, 101) in
  let _s18 = buf_set_byte(b, 6635, 103) in
  let _s19 = buf_set_byte(b, 6640, 119) in
  let _s20 = buf_set_byte(b, 6641, 101) in
  let _s21 = buf_set_byte(b, 6642, 98) in
  let _s22 = buf_set_byte(b, 6643, 112) in
  let _s23 = buf_set_byte(b, 6648, 112) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_79(b:int) -> int =
  let _s0 = buf_set_byte(b, 6649, 100) in
  let _s1 = buf_set_byte(b, 6650, 102) in
  let _s2 = buf_set_byte(b, 6656, 109) in
  let _s3 = buf_set_byte(b, 6657, 112) in
  let _s4 = buf_set_byte(b, 6658, 52) in
  let _s5 = buf_set_byte(b, 6664, 111) in
  let _s6 = buf_set_byte(b, 6665, 103) in
  let _s7 = buf_set_byte(b, 6666, 103) in
  let _s8 = buf_set_byte(b, 6672, 116) in
  let _s9 = buf_set_byte(b, 6673, 120) in
  let _s10 = buf_set_byte(b, 6674, 116) in
  let _s11 = buf_set_byte(b, 6680, 122) in
  let _s12 = buf_set_byte(b, 6681, 105) in
  let _s13 = buf_set_byte(b, 6682, 112) in
  let _s14 = buf_set_byte(b, 6688, 56) in
  let _s15 = buf_set_byte(b, 6689, 57) in
  let _s16 = buf_set_byte(b, 6690, 53) in
  let _s17 = buf_set_byte(b, 6691, 48) in
  let _s18 = buf_set_byte(b, 6692, 52) in
  let _s19 = buf_set_byte(b, 6693, 101) in
  let _s20 = buf_set_byte(b, 6694, 52) in
  let _s21 = buf_set_byte(b, 6695, 55) in
  let _s22 = buf_set_byte(b, 6696, 48) in
  let _s23 = buf_set_byte(b, 6697, 100) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_80(b:int) -> int =
  let _s0 = buf_set_byte(b, 6698, 48) in
  let _s1 = buf_set_byte(b, 6699, 97) in
  let _s2 = buf_set_byte(b, 6700, 49) in
  let _s3 = buf_set_byte(b, 6701, 97) in
  let _s4 = buf_set_byte(b, 6702, 48) in
  let _s5 = buf_set_byte(b, 6703, 97) in
  let _s6 = buf_set_byte(b, 6712, 102) in
  let _s7 = buf_set_byte(b, 6713, 102) in
  let _s8 = buf_set_byte(b, 6714, 100) in
  let _s9 = buf_set_byte(b, 6715, 56) in
  let _s10 = buf_set_byte(b, 6716, 102) in
  let _s11 = buf_set_byte(b, 6717, 102) in
  let _s12 = buf_set_byte(b, 6720, 50) in
  let _s13 = buf_set_byte(b, 6721, 53) in
  let _s14 = buf_set_byte(b, 6722, 53) in
  let _s15 = buf_set_byte(b, 6723, 48) in
  let _s16 = buf_set_byte(b, 6724, 52) in
  let _s17 = buf_set_byte(b, 6725, 52) in
  let _s18 = buf_set_byte(b, 6726, 52) in
  let _s19 = buf_set_byte(b, 6727, 54) in
  let _s20 = buf_set_byte(b, 6728, 50) in
  let _s21 = buf_set_byte(b, 6729, 100) in
  let _s22 = buf_set_byte(b, 6736, 53) in
  let _s23 = buf_set_byte(b, 6737, 48) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_81(b:int) -> int =
  let _s0 = buf_set_byte(b, 6738, 52) in
  let _s1 = buf_set_byte(b, 6739, 98) in
  let _s2 = buf_set_byte(b, 6740, 48) in
  let _s3 = buf_set_byte(b, 6741, 51) in
  let _s4 = buf_set_byte(b, 6742, 48) in
  let _s5 = buf_set_byte(b, 6743, 52) in
  let _s6 = buf_set_byte(b, 6752, 53) in
  let _s7 = buf_set_byte(b, 6753, 50) in
  let _s8 = buf_set_byte(b, 6754, 52) in
  let _s9 = buf_set_byte(b, 6755, 57) in
  let _s10 = buf_set_byte(b, 6756, 52) in
  let _s11 = buf_set_byte(b, 6757, 54) in
  let _s12 = buf_set_byte(b, 6758, 52) in
  let _s13 = buf_set_byte(b, 6759, 54) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) != 999999999 ? b : b;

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
  let b31 = init_l_31(b30) in
  let b32 = init_l_32(b31) in
  let b33 = init_l_33(b32) in
  let b34 = init_l_34(b33) in
  let b35 = init_l_35(b34) in
  let b36 = init_l_36(b35) in
  let b37 = init_l_37(b36) in
  let b38 = init_l_38(b37) in
  let b39 = init_l_39(b38) in
  let b40 = init_l_40(b39) in
  let b41 = init_l_41(b40) in
  let b42 = init_l_42(b41) in
  let b43 = init_l_43(b42) in
  let b44 = init_l_44(b43) in
  let b45 = init_l_45(b44) in
  let b46 = init_l_46(b45) in
  let b47 = init_l_47(b46) in
  let b48 = init_l_48(b47) in
  let b49 = init_l_49(b48) in
  let b50 = init_l_50(b49) in
  let b51 = init_l_51(b50) in
  let b52 = init_l_52(b51) in
  let b53 = init_l_53(b52) in
  let b54 = init_l_54(b53) in
  let b55 = init_l_55(b54) in
  let b56 = init_l_56(b55) in
  let b57 = init_l_57(b56) in
  let b58 = init_l_58(b57) in
  let b59 = init_l_59(b58) in
  let b60 = init_l_60(b59) in
  let b61 = init_l_61(b60) in
  let b62 = init_l_62(b61) in
  let b63 = init_l_63(b62) in
  let b64 = init_l_64(b63) in
  let b65 = init_l_65(b64) in
  let b66 = init_l_66(b65) in
  let b67 = init_l_67(b66) in
  let b68 = init_l_68(b67) in
  let b69 = init_l_69(b68) in
  let b70 = init_l_70(b69) in
  let b71 = init_l_71(b70) in
  let b72 = init_l_72(b71) in
  let b73 = init_l_73(b72) in
  let b74 = init_l_74(b73) in
  let b75 = init_l_75(b74) in
  let b76 = init_l_76(b75) in
  let b77 = init_l_77(b76) in
  let b78 = init_l_78(b77) in
  let b79 = init_l_79(b78) in
  let b80 = init_l_80(b79) in
  let b81 = init_l_81(b80) in
  b81;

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

effect(mmap, write, exit)
fn exit_lit(b:int, fd:int, off:int, ln:int, rc:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  sys_exit(_w != 999999999 ? rc : rc);

// --- Write decimal u64 (unsigned-safe) ---
fn u64_lt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sb == 1 ? 1 : 0) : (a < b ? 1 : 0);

fn u64_div10(v:int) -> int =
  v >= 0 ? (v / 10) : (((v >> 1) & 9223372036854775807) / 5);

effect(mmap)
fn w_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 208) in
  v == 0 ? b : (
    let cnt = rd64(b, 216) in
    let q = u64_div10(v) in
    let d = v - q * 10 in
    let _s0 = buf_set_byte(b, 2048 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(b, 216, cnt + 1) : 0 in
    let _s2 = _s1 != 999999999 ? wr64(b, 208, q) : 0 in
    _s2 != 999999999 ? b : b
  );

effect(mmap, write)
fn w_u64_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 216) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let w = sys_write(rd64(b, 224), b + 2048 + idx, 1) in
    w != 999999999 ? (wr64(b, 216, idx) != 999999999 ? b : b) : b
  );

effect(mmap, write)
fn w_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 2048, 48) in
    let w = z != 999999999 ? sys_write(fd, b + 2048, 1) : 0 in
    w != 999999999 ? b : b
  ) : (
    let _z0 = wr64(b, 208, v) in
    let _z1 = _z0 != 999999999 ? wr64(b, 216, 0) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 224, fd) : 0 in
    let b1 = _z2 != 999999999 ? iterate(w_u64_rev, 24, b) : b in
    iterate(w_u64_emit, 24, b1)
  );

effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let w = sys_write(fd, b + off, ln) in
  w != 999999999 ? b : b;

// --- Copy argv into buffer (NUL-terminated), sets arg_len @ 144 ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 136) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 152), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 160) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 144, i) : 0 in
      let _s2 = _s1 != 999999999 ? wr64(b, 136, 1) : 0 in
      _s2 != 999999999 ? b : b
    ) : (
      buf_set_byte(b, rd64(b, 160) + i, c) != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _z0 = wr64(b, 136, 0) in
  let _z1 = _z0 != 999999999 ? wr64(b, 144, maxn) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 152, idx) : 0 in
  let _z3 = _z2 != 999999999 ? wr64(b, 160, dst) : 0 in
  let _z4 = _z3 != 999999999 ? buf_set_byte(b, dst + maxn, 0) : 0 in
  _z4 != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

// --- String compare ---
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

effect(mmap)
fn starts_with_lit(b:int, off:int, loff:int, llen:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, loff) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, llen, b) : b in
  rd64(b1, 72);

// --- Parse u64 from buf[3584..], sets pu_ok @ 176, pu_val @ 184 ---
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 200) != 0 ? b : (
    let c = buf_byte(b, 3584 + i) in
    c == 0 ? (
      let _o = i == 0 ? wr64(b, 176, 0) : 0 in
      let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (
      (c < 48 || c > 57) ? (
        let _o = wr64(b, 176, 0) in
        let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
        _d != 999999999 ? b : b
      ) : (
        let d = c - 48 in
        let v = rd64(b, 184) in
        (u64_lt(1844674407370955161, v) != 0 || (v == 1844674407370955161 && d > 5)) ? (
          let _o = wr64(b, 176, 0) in
          let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
          _d != 999999999 ? b : b
        ) : (
          let _nv = wr64(b, 184, v * 10 + d) in
          _nv != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn parse_u64_to(b:int, arg_idx:int, dst_slot:int) -> int =
  let b1 = copy_argv_z(b, arg_idx, 3584, 32) in
  let _a = wr64(b1, 176, 1) in
  let _c = _a != 999999999 ? wr64(b1, 184, 0) : 0 in
  let _d = _c != 999999999 ? wr64(b1, 200, 0) : 0 in
  let b2 = _d != 999999999 ? iterate(parse_u64_step, 32, b1) : b1 in
  rd64(b2, 176) == 0 ? 0 : (wr64(b2, dst_slot, rd64(b2, 184)) != 999999999 ? 1 : 1);

effect(mmap)
fn parse_args_n(b:int, cnt:int) -> int =
  parse_u64_to(b, 2, 400) == 0 ? 0 :
  cnt == 1 ? 1 :
  parse_u64_to(b, 3, 408) == 0 ? 0 :
  cnt == 2 ? 1 :
  parse_u64_to(b, 4, 416) == 0 ? 0 :
  cnt == 3 ? 1 :
  parse_u64_to(b, 5, 424) == 0 ? 0 :
  cnt == 4 ? 1 :
  parse_u64_to(b, 6, 432) == 0 ? 0 :
  cnt == 5 ? 1 :
  parse_u64_to(b, 7, 440) == 0 ? 0 :
  cnt == 6 ? 1 :
  parse_u64_to(b, 8, 448);

// --- hex64 / safe_rel_path ---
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
fn safe_path_step(b:int, i:int) -> int =
  (rd64(b, 264) == 0 || rd64(b, 280) != 0) ? b : (
    let off = rd64(b, 272) in
    let c = buf_byte(b, off + i) in
    c == 0 ? (wr64(b, 280, 1) != 999999999 ? b : b) : (
      (c < 32 || c == 127 || c == 92) ? (wr64(b, 264, 0) != 999999999 ? b : b) : (
        let c1 = buf_byte(b, off + i + 1) in
        let c2 = buf_byte(b, off + i + 2) in
        let prev = i == 0 ? 47 : buf_byte(b, off + i - 1) in
        (c == 46 && c1 == 46 && (c2 == 47 || c2 == 0) && prev == 47) ?
          (wr64(b, 264, 0) != 999999999 ? b : b) : b
      )
    )
  );

effect(mmap)
fn is_safe_rel_buf(b:int, off:int, ln:int) -> int =
  (ln == 0 || buf_byte(b, off) == 47) ? 0 : (
    let _z0 = wr64(b, 264, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 272, off) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 280, 0) : 0 in
    let _z3 = _z2 != 999999999 ? buf_set_byte(b, off + ln, 0) : 0 in
    let b1 = _z3 != 999999999 ? iterate(safe_path_step, ln + 1, b) : b in
    rd64(b1, 264)
  );

// --- SHA-256 (FIPS 180-4) ---
effect(mmap)
fn sha_w_load(b:int, i:int) -> int =
  let v = rd32be(b, rd64(b, 56) + i * 4) in
  wr32le(b, 8448 + i * 4, v) != 999999999 ? b : b;

effect(mmap)
fn sha_w_exp(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = rd32le(b, 8448 + (idx - 15) * 4) in
  let w2 = rd32le(b, 8448 + (idx - 2) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let wv = (rd32le(b, 8448 + (idx - 16) * 4) + s0 + rd32le(b, 8448 + (idx - 7) * 4) + s1) & 4294967295 in
  wr32le(b, 8448 + idx * 4, wv) != 999999999 ? b : b;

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
fn sha_copy_tail(b:int, i:int) -> int =
  buf_set_byte(b, 8704 + i, buf_byte(b, rd64(b, 40) + rd64(b, 64) * 64 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let hv = rd32le(b, 2272 + i * 4) in
  let h0 = 4752 in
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
  let tlen = rem < 56 ? 64 : 128 in
  let bits = ln * 8 in
  let zl = zp + wr32be(b3, 8704 + tlen - 8, (bits >> 32) & 4294967295)
              + wr32be(b3, 8704 + tlen - 4, bits & 4294967295) in
  let b4 = zl != 999999999 ? sha_compress(b3, 8704) : b3 in
  let b5 = tlen == 128 ? sha_compress(b4, 8768) : b4 in
  let b6 = iterate(sha_emit_hex_step, 8, b5) in
  buf_set_byte(b6, 2160, 0) != 999999999 ? b6 : b6;

// --- Verify SHA256SUMS ---
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 32) != 0) ? b : (
    let tot = rd64(b, 16) in
    let cap = rd64(b, 96) in
    tot >= cap ? (wr64(b, 32, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 8), b + rd64(b, 88) + tot, cap - tot) in
      r == -4 ? b :
      r < 0 ? (wr64(b, 32, 1) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b) :
      (wr64(b, 16, tot + r) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn eq64_bufs(b:int, a:int, c:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, a) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, c) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, 64, b) : b in
  rd64(b1, 72);

effect(mmap, openat, read, close)
fn verify_one(b:int, hex_off:int, path_off:int) -> int =
  is_hex64_buf(b, hex_off, 64) == 0 ? 0 : (
    let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
    fd < 0 ? 0 : (
      let z = wr64(b, 8, fd) + wr64(b, 16, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 88, 262144) + wr64(b, 96, 1048576) in
      let b1 = z != 999999999 ? iterate(read_all_step, 2048, b) : b in
      let _cl = sys_close(rd64(b1, 8)) in
      rd64(b1, 32) != 0 ? 0 : (
        let b2 = sha256_hex(b1, 262144, rd64(b1, 16)) in
        eq64_bufs(b2, 2096, hex_off)
      )
    )
  );

effect(mmap)
fn skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in
  p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in
    (c == 10 || c == 13) ? (wr64(b, 240, p + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in
  p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in
    (c == 10 || c == 13) ? b : (wr64(b, 240, p + 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  let b0 = iterate(skip_nl_step, 16, b) in
  let ls = rd64(b0, 240) in
  let slen = rd64(b0, 232) in
  ls >= slen ? b0 : (
    let b1 = iterate(find_nl_step, 1024, b0) in
    let le = rd64(b1, 240) in
    let z = buf_set_byte(b1, 16384 + le, 0) + wr64(b1, 240, le < slen ? le + 1 : le) in
    let b2 = z != 999999999 ? b1 : b1 in
    (le - ls < 67 || buf_byte(b2, 16384 + ls + 64) != 32 || buf_byte(b2, 16384 + ls + 65) != 32) ?
      (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : (
      verify_one(b2, 16384 + ls, 16384 + ls + 66) != 0 ?
        (wr64(b2, 248, rd64(b2, 248) + 1) != 999999999 ? b2 : b2) : (
        let _w0 = sys_write(2, b2 + 4864, 5) in
        let _w1 = _w0 != 999999999 ? sys_write(2, b2 + 16384 + ls + 66, le - ls - 66) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(2, b2 + 4720, 1) : 0 in
        _w2 != 999999999 ? (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : b2
      )
    )
  );

effect(mmap, openat, read, write, close, exit)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 1310720, 1023) in
  let fd = sys_openat(0 - 100, b1 + 1310720, 655360, 0) in
  fd < 0 ? exit_lit(b1, 2, 4808, 20, 2) : (
    let z = wr64(b1, 8, fd) + wr64(b1, 16, 0) + wr64(b1, 24, 0) + wr64(b1, 32, 0) + wr64(b1, 88, 16384) + wr64(b1, 96, 65535) in
    let b2 = z != 999999999 ? iterate(read_all_step, 1024, b1) : b1 in
    let _cl = sys_close(rd64(b2, 8)) in
    let slen = rd64(b2, 16) in
    let z2 = buf_set_byte(b2, 16384 + slen, 0) + wr64(b2, 232, slen) + wr64(b2, 240, 0) + wr64(b2, 248, 0) + wr64(b2, 256, 0) in
    let b3 = z2 != 999999999 ? iterate(verify_line_step, 2048, b2) : b2 in
    let ok = rd64(b3, 248) in
    let fail = rd64(b3, 256) in
    let pass = (fail == 0 && ok > 0) ? 1 : 0 in
    let b4 = pass != 0 ? w_lit(b3, 1, 4832, 10) : w_lit(b3, 1, 4848, 10) in
    let b5 = w_u64(b4, 1, ok) in
    let b6 = w_lit(b5, 1, 4744, 1) in
    let b7 = w_u64(b6, 1, ok + fail) in
    exit_lit(b7, 1, 4720, 1, pass != 0 ? 0 : 1)
  );

// --- Per-command functions ---
effect(mmap, write, exit)
fn cmd_selftest(b:int) -> int =
  let bs = sha256_hex(b, 2048, 0) in
  eq64_bufs(bs, 2096, 4240) == 0 ? sys_exit(10) :
  is_safe_rel_buf(bs, 4312, 9) == 0 ? sys_exit(11) :
  is_safe_rel_buf(bs, 4328, 13) != 0 ? sys_exit(11) :
  is_safe_rel_buf(bs, 4344, 4) != 0 ? sys_exit(11) :
  exit_lit(bs, 1, 4192, 41, 0);

effect(mmap, write, exit)
fn cmd_quota(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let u = rd64(b, 400) in let inc = rd64(b, 408) in let q = rd64(b, 416) in
    let qb = q * 1048576 in
    let tot = u + inc in
    let ex = (q > 0 && tot > qb) ? 1 : 0 in
    let b1 = ex != 0 ? w_lit(b, 1, 5400, 9) : w_lit(b, 1, 5416, 3) in
    let b2 = w_u64(b1, 1, tot) in
    let b3 = w_lit(b2, 1, 4728, 1) in
    let b4 = w_u64(b3, 1, qb) in
    exit_lit(b4, 1, 4720, 1, ex)
  );

effect(mmap, write, exit)
fn cmd_disk(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let f = rd64(b, 400) in let r = rd64(b, 408) in let inc = rd64(b, 416) in let m = rd64(b, 424) in
    let fl = m * 1048576 in
    f < r + inc ? exit_lit(b, 1, 5424, 7, 1) : (
      let rem = f - (r + inc) in
      let ad = rem >= fl ? 1 : 0 in
      let b1 = ad != 0 ? w_lit(b, 1, 5432, 6) : w_lit(b, 1, 5440, 5) in
      let b2 = w_u64(b1, 1, rem) in
      exit_lit(b2, 1, 4720, 1, ad != 0 ? 0 : 1)
    )
  );

effect(mmap)
fn find_slash_step(b:int, i:int) -> int =
  buf_byte(b, 2560 + i) == 47 ? (wr64(b, 368, i) != 999999999 ? b : b) : b;

effect(mmap)
fn copy_pd_step(b:int, i:int) -> int =
  buf_set_byte(b, 9216 + i, buf_byte(b, 2560 + i)) != 999999999 ? b : b;

effect(mmap, openat, write, close, fsync, exit)
fn fc_after_open(b:int, fd:int, plen:int, tlen:int) -> int =
  fd < 0 ? (
    let err = 0 - fd in
    (err == 17 || err == 40) ? exit_lit(b, 1, 5472, 18, 3) : (
      let b1 = w_lit(b, 2, 5496, 13) in
      let b2 = w_u64(b1, 2, err) in
      exit_lit(b2, 2, 4720, 1, 2)
    )
  ) : (
    let wr = tlen > 0 ? sys_write(fd, b + 1310720, tlen) : 0 in
    wr < 0 ? (let _c = sys_close(fd) in exit_lit(b, 2, 5512, 19, 2)) : (
      let fs = sys_fsync(fd) in
      let _c = sys_close(fd) in
      fs < 0 ? exit_lit(b, 2, 5536, 19, 2) : (
        let _zs = wr64(b, 368, -1) in
        let bsl = _zs != 999999999 ? iterate(find_slash_step, plen, b) : b in
        let sl = rd64(bsl, 368) in
        let bpd = sl < 0 ? (
          let _p0 = buf_set_byte(bsl, 9216, 46) in
          let _p1 = _p0 != 999999999 ? buf_set_byte(bsl, 9217, 0) : 0 in
          _p1 != 999999999 ? bsl : bsl
        ) : sl == 0 ? (
          let _p0 = buf_set_byte(bsl, 9216, 47) in
          let _p1 = _p0 != 999999999 ? buf_set_byte(bsl, 9217, 0) : 0 in
          _p1 != 999999999 ? bsl : bsl
        ) : (
          let bcp = iterate(copy_pd_step, sl, bsl) in
          buf_set_byte(bcp, 9216 + sl, 0) != 999999999 ? bcp : bcp
        ) in
        let dfd = sys_openat(0 - 100, bpd + 9216, 720896, 0) in
        let _dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
        _dfs != 999999999 ? exit_lit(bpd, 1, 5560, 8, 0) : sys_exit(0)
      )
    )
  );

effect(mmap, openat, write, close, fsync, exit)
fn cmd_freeze_create(b:int) -> int =
  let bp = copy_argv_z(b, 2, 2560, 1023) in
  let plen = rd64(bp, 144) in
  plen == 0 ? exit_lit(bp, 2, 5448, 20, 2) : (
    let bt = copy_argv_z(bp, 3, 1310720, 1023) in
    let tlen = rd64(bt, 144) in
    fc_after_open(bt, sys_openat(0 - 100, bt + 2560, 655553, 384), plen, tlen)
  );

effect(mmap, write, exit)
fn cmd_blob_shard(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  is_hex64_buf(b1, 3584, rd64(b1, 144)) == 0 ? exit_lit(b1, 2, 5576, 23, 2) : (
    let _z0 = buf_set_byte(b1, 9216, buf_byte(b1, 3584)) in
    let _z1 = _z0 != 999999999 ? buf_set_byte(b1, 9217, buf_byte(b1, 3585)) : 0 in
    let _z2 = _z1 != 999999999 ? buf_set_byte(b1, 9218, 47) : 0 in
    let _z3 = _z2 != 999999999 ? buf_set_byte(b1, 9219, buf_byte(b1, 3586)) : 0 in
    let _z4 = _z3 != 999999999 ? buf_set_byte(b1, 9220, buf_byte(b1, 3587)) : 0 in
    let _z5 = _z4 != 999999999 ? buf_set_byte(b1, 9221, 47) : 0 in
    let b2 = _z5 != 999999999 ? w_lit(b1, 1, 9216, 6) : b1 in
    let b3 = w_lit(b2, 1, 3584, 64) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_blob_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  let b2 = sha256_hex(b1, 3584, rd64(b1, 144)) in
  let b3 = w_lit(b2, 1, 2096, 64) in
  exit_lit(b3, 1, 4720, 1, 0);

effect(mmap, write, exit)
fn cmd_chunk_frame(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let idx = rd64(b, 400) in let cs = rd64(b, 408) in let ln = rd64(b, 416) in let tot = rd64(b, 424) in
    (cs == 0 || ln == 0 || tot == 0 || ln > cs) ? sys_exit(3) : (
      let off = idx * cs in
      (off >= tot || ln > tot - off) ? sys_exit(3) : (
        let b1 = w_u64(b, 1, idx) in
        let b2 = w_lit(b1, 1, 4736, 1) in
        let b3 = w_u64(b2, 1, off) in
        let b4 = w_lit(b3, 1, 4736, 1) in
        let b5 = w_u64(b4, 1, ln) in
        let b6 = w_lit(b5, 1, 4736, 1) in
        let b7 = w_u64(b6, 1, tot) in
        (off + ln == tot) ? exit_lit(b7, 1, 5600, 3, 0) : exit_lit(b7, 1, 5608, 3, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_gc_eval(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a = rd64(b, 400) in let g = rd64(b, 408) in let r = rd64(b, 416) in let p = rd64(b, 424) in let sz = rd64(b, 432) in
    let is_del = (p == 0 && r == 0 && a >= g) ? 1 : 0 in
    let b1 = p != 0 ? w_lit(b, 1, 5616, 11) :
             r != 0 ? w_lit(b, 1, 5632, 15) :
             a < g  ? w_lit(b, 1, 5648, 10) :
                      w_lit(b, 1, 5664, 6) in
    let b2 = w_lit(b1, 1, 4728, 1) in
    let b3 = w_u64(b2, 1, is_del != 0 ? sz : 0) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_wal_policy(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let w = rd64(b, 400) in let busy = rd64(b, 408) in let r = rd64(b, 416) in let s = rd64(b, 424) in let h = rd64(b, 432) in
    h < s ? sys_exit(3) : (
      let sb = s * 1048576 in let hb = h * 1048576 in
      w >= hb ? ((r == 0 && busy == 0) ? exit_lit(b, 1, 5672, 9, 0) : exit_lit(b, 1, 5688, 8, 0)) :
      w >= sb ? (r == 0 ? exit_lit(b, 1, 5704, 8, 0) : exit_lit(b, 1, 5720, 17, 0)) :
      exit_lit(b, 1, 5744, 5, 0)
    )
  );

effect(mmap)
fn strip_cr_step(b:int, i:int) -> int =
  let c = buf_byte(b, 81920 + i) in
  c == 13 ? b : (
    let op = rd64(b, 312) in
    let _s0 = buf_set_byte(b, 147456 + op, c) in
    let _s1 = _s0 != 999999999 ? wr64(b, 312, op + 1) : 0 in
    _s1 != 999999999 ? b : b
  );

effect(mmap, read, write)
fn jsonl_step(b:int, _i:int) -> int =
  (rd64(b, 320) != 0 || rd64(b, 328) != 0) ? b : (
    let n = sys_read(0, b + 81920, 65536) in
    n < 0 ? (wr64(b, 328, 1) != 999999999 ? b : b) :
    n == 0 ? (wr64(b, 320, 1) != 999999999 ? b : b) : (
      let b1 = wr64(b, 312, 0) != 999999999 ? iterate(strip_cr_step, n, b) : b in
      let op = rd64(b1, 312) in
      op == 0 ? b1 : (sys_write(1, b1 + 147456, op) < 0 ? (wr64(b1, 328, 1) != 999999999 ? b1 : b1) : b1)
    )
  );

effect(mmap, read, write, exit)
fn cmd_jsonl_batch(b:int) -> int =
  let _z0 = wr64(b, 320, 0) in
  let _z1 = _z0 != 999999999 ? wr64(b, 328, 0) : 0 in
  let b1 = _z1 != 999999999 ? iterate(jsonl_step, 1024, b) : b in
  sys_exit(rd64(b1, 328) != 0 ? 2 : 0);

effect(mmap, write, exit)
fn cmd_freeze_statx(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let n = rd64(b, 400) in let l = rd64(b, 408) in let t = rd64(b, 416) in let e = rd64(b, 424) in
    e != 0 ? exit_lit(b, 1, 5752, 20, 0) :
    (n >= l && n - l < t) ? exit_lit(b, 1, 5776, 15, 0) :
    exit_lit(b, 1, 5792, 13, 0)
  );

effect(mmap, write, exit)
fn cmd_wal_pragma(b:int) -> int =
  parse_args_n(b, 2) == 0 ? sys_exit(2) : (
    let ram = rd64(b, 400) in let st = rd64(b, 408) in
    ram == 0 ? sys_exit(2) : (
      let ck = ram < 1024 ? 16384 : (ram >= 8192 ? 131072 : 65536) in
      let b1 = st != 0 ? w_lit(b, 1, 5808, 4) : w_lit(b, 1, 5816, 6) in
      let b2 = w_lit(b1, 1, 5824, 16) in
      let b3 = w_u64(b2, 1, ck) in
      exit_lit(b3, 1, 5848, 8, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_session_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 300) in
  let ln = rd64(b1, 144) in
  (ln < 16 || ln > 256) ? sys_exit(2) : (
    let b2 = sha256_hex(b1, 3584, ln) in
    let b3 = w_lit(b2, 1, 2096, 64) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_attach_allow(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _el = wr64(b1, 456, rd64(b1, 144)) in
  _el == 999999999 ? sys_exit(2) :
  parse_u64_to(b1, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b1, 4, 408) == 0 ? sys_exit(2) : (
    let elen = rd64(b1, 456) in
    let sz = rd64(b1, 400) in let mx = rd64(b1, 408) in
    mx == 0 ? sys_exit(2) : (
      let ex_ok = (streq_buf_lit(b1, 9216, elen, 6616, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6624, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6632, 4) != 0
                || streq_buf_lit(b1, 9216, elen, 6640, 4) != 0
                || streq_buf_lit(b1, 9216, elen, 6648, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6656, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6664, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6672, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6680, 3) != 0) ? 1 : 0 in
      ex_ok == 0 ? exit_lit(b1, 1, 5864, 9, 1) :
      sz == 0 ? exit_lit(b1, 1, 5880, 11, 1) :
      sz > mx ? exit_lit(b1, 1, 5896, 10, 1) :
      exit_lit(b1, 1, 5912, 6, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_msg_env(b:int) -> int =
  parse_args_n(b, 7) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in let a5 = rd64(b, 440) in let a6 = rd64(b, 448) in
    (a0 == 0 || a0 > 128) ? exit_lit(b, 1, 5920, 12, 1) :
    (a1 == 0 && a3 == 0) ? exit_lit(b, 1, 5936, 10, 1) :
    a1 > a2 ? exit_lit(b, 1, 5952, 14, 1) :
    a3 > a4 ? exit_lit(b, 1, 5968, 17, 1) :
    a6 <= a5 ? exit_lit(b, 1, 5992, 15, 1) :
    exit_lit(b, 1, 6008, 3, 0)
  );

effect(mmap)
fn sn_step(b:int, i:int) -> int =
  rd64(b, 304) != 0 ? b : (
    let c = buf_byte(b, 2560 + i) in
    let n = rd64(b, 288) in
    (c == 0 || n >= 1022) ? (wr64(b, 304, 1) != 999999999 ? b : b) : (
      (c == 32 || c == 9 || c == 13 || c == 10) ? (
        rd64(b, 296) == 0 ? (
          let _s0 = buf_set_byte(b, 10240 + n, 32) in
          let _s1 = _s0 != 999999999 ? wr64(b, 288, n + 1) : 0 in
          let _s2 = _s1 != 999999999 ? wr64(b, 296, 1) : 0 in
          _s2 != 999999999 ? b : b
        ) : b
      ) : (
        let lo = (c >= 65 && c <= 90) ? (c + 32) : c in
        let _s0 = buf_set_byte(b, 10240 + n, lo) in
        let _s1 = _s0 != 999999999 ? wr64(b, 288, n + 1) : 0 in
        let _s2 = _s1 != 999999999 ? wr64(b, 296, 0) : 0 in
        _s2 != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn sn_trim_step(b:int, _i:int) -> int =
  let n = rd64(b, 288) in
  (n > 0 && buf_byte(b, 10240 + n - 1) == 32) ? (wr64(b, 288, n - 1) != 999999999 ? b : b) : b;

effect(mmap, write, exit)
fn cmd_search_norm(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 2560, 1022) in
  let _sn0 = wr64(b1, 288, 0) in
  let _sn1 = _sn0 != 999999999 ? wr64(b1, 296, 1) : 0 in
  let _sn2 = _sn1 != 999999999 ? wr64(b1, 304, 0) : 0 in
  let b2 = _sn2 != 999999999 ? iterate(sn_step, 1023, b1) : b1 in
  let b3 = iterate(sn_trim_step, 1024, b2) in
  let n = rd64(b3, 288) in
  let b4 = sha256_hex(b3, 10240, n) in
  let b5 = w_lit(b4, 1, 2096, 64) in
  let b6 = w_lit(b5, 1, 4728, 1) in
  let b7 = n > 0 ? w_lit(b6, 1, 10240, n) : b6 in
  exit_lit(b7, 1, 4720, 1, 0);

effect(mmap, write, exit)
fn cmd_lru_evict(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let u = rd64(b, 400) in let e = rd64(b, 408) in let m = rd64(b, 416) in
    m == 0 ? sys_exit(2) :
    e > m ? exit_lit(b, 1, 6016, 17, 0) :
    u <= m - e ? exit_lit(b, 1, 6040, 9, 0) : (
      let b1 = w_lit(b, 1, 6056, 6) in
      let b2 = w_u64(b1, 1, e - (m - u)) in
      exit_lit(b2, 1, 4720, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_fsync_coalesce(b:int) -> int =
  parse_args_n(b, 6) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in let a5 = rd64(b, 440) in
    (a0 == 0 && a1 == 0) ? exit_lit(b, 1, 6064, 6, 0) :
    a0 >= a3 ? exit_lit(b, 1, 6072, 12, 0) :
    a1 >= a4 ? exit_lit(b, 1, 6088, 10, 0) :
    a2 >= a5 ? exit_lit(b, 1, 6104, 10, 0) :
    exit_lit(b, 1, 6064, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_auth_expiry(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a4 != 0 ? exit_lit(b, 1, 6120, 8, 1) :
    a1 < a2 ? exit_lit(b, 1, 6136, 15, 1) :
    (a2 > a0 && a2 - a0 > a3) ? exit_lit(b, 1, 6152, 14, 1) :
    (a0 >= a1 && a0 - a1 >= a3) ? exit_lit(b, 1, 6168, 8, 1) :
    exit_lit(b, 1, 6184, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_member_perm(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a2 != 0 ? exit_lit(b, 1, 6192, 12, 1) :
    (a4 != 0 && a3 != 0) ? exit_lit(b, 1, 6208, 11, 1) :
    a0 < a1 ? exit_lit(b, 1, 6224, 10, 1) :
    exit_lit(b, 1, 5912, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_unread_delta(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    let bump = (a3 == 0 && a2 > a1) ? 1 : 0 in
    let nt = (bump != 0 && a4 == 0) ? 1 : 0 in
    let b1 = w_u64(b, 1, a0 + bump) in
    nt != 0 ? exit_lit(b1, 1, 6240, 3, 0) : exit_lit(b1, 1, 6248, 3, 0)
  );

effect(mmap, write, exit)
fn cmd_media_magic(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  starts_with_lit(b1, 3584, 6688, 16) != 0 ? exit_lit(b1, 1, 6256, 4, 0) :
  starts_with_lit(b1, 3584, 6712, 6) != 0 ? exit_lit(b1, 1, 6264, 5, 0) :
  starts_with_lit(b1, 3584, 6720, 10) != 0 ? exit_lit(b1, 1, 6272, 4, 0) :
  starts_with_lit(b1, 3584, 6736, 8) != 0 ? exit_lit(b1, 1, 6280, 4, 0) :
  starts_with_lit(b1, 3584, 6752, 8) != 0 ? exit_lit(b1, 1, 6288, 5, 0) :
  exit_lit(b1, 1, 6296, 8, 1);

effect(mmap, write, exit)
fn cmd_upload_next(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let t = rd64(b, 400) in let c = rd64(b, 408) in let g = rd64(b, 416) in
    c == 0 ? sys_exit(2) : (
      let off = g * c in
      off >= t ? (
        let b1 = w_lit(b, 1, 6312, 9) in
        let b2 = w_u64(b1, 1, t) in
        exit_lit(b2, 1, 4720, 1, 0)
      ) : (
        let b1 = w_lit(b, 1, 6328, 5) in
        let b2 = w_u64(b1, 1, off) in
        let b3 = w_lit(b2, 1, 4728, 1) in
        let b4 = w_u64(b3, 1, (t - off < c) ? (t - off) : c) in
        exit_lit(b4, 1, 4720, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_rate_limit(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a1 == 0 ? sys_exit(2) : (
      let add = a2 * a3 in
      let addc = add > a1 ? a1 : add in
      let av = (a0 > a1 - addc) ? a1 : (a0 + addc) in
      av >= a4 ? (
        let b1 = w_lit(b, 1, 6336, 6) in
        let b2 = w_u64(b1, 1, av - a4) in
        exit_lit(b2, 1, 4720, 1, 0)
      ) : (
        let ws = a2 != 0 ? ((a4 - av + a2 - 1) / a2) : 999999 in
        let b1 = w_lit(b, 1, 6344, 9) in
        let b2 = w_u64(b1, 1, ws) in
        exit_lit(b2, 1, 4720, 1, 1)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_receipt_ack(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let c = rd64(b, 400) in let inc = rd64(b, 408) in let m = rd64(b, 416) in
    inc > m ? exit_lit(b, 1, 6360, 17, 1) :
    inc <= c ? (
      let b1 = w_lit(b, 1, 6384, 5) in
      let b2 = w_u64(b1, 1, c) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) : (
      let b1 = w_lit(b, 1, 6392, 9) in
      let b2 = w_u64(b1, 1, inc) in
      exit_lit(b2, 1, 4720, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_sync_cursor(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let c = rd64(b, 400) in let h = rd64(b, 408) in let m = rd64(b, 416) in
    m == 0 ? sys_exit(2) :
    c > h ? (
      let b1 = w_lit(b, 1, 6408, 7) in
      let b2 = w_u64(b1, 1, h) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) :
    c == h ? (
      let b1 = w_lit(b, 1, 6416, 11) in
      let b2 = w_u64(b1, 1, h) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) : (
      let tk = (h - c > m) ? m : (h - c) in
      let b1 = w_lit(b, 1, 6432, 5) in
      let b2 = w_u64(b1, 1, tk) in
      let b3 = w_lit(b2, 1, 4728, 1) in
      let b4 = w_u64(b3, 1, c + tk) in
      exit_lit(b4, 1, 4720, 1, 0)
    )
  );

effect(mmap)
fn rb_step(b:int, i:int) -> int =
  let d = rd64(b, 344) in let mx = rd64(b, 352) in
  (i >= rd64(b, 360) || d >= mx) ? b : (
    wr64(b, 344, d > mx / 2 ? mx : d * 2) != 999999999 ? b : b
  );

effect(mmap, write, exit)
fn cmd_retry_backoff(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let base = rd64(b, 400) in let att = rd64(b, 408) in let mx = rd64(b, 416) in
    let _z0 = wr64(b, 344, base) in
    let _z1 = _z0 != 999999999 ? wr64(b, 352, mx) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 360, att) : 0 in
    let b1 = _z2 != 999999999 ? iterate(rb_step, att > 64 ? 64 : att, b) : b in
    let d0 = rd64(b1, 344) in
    let b2 = w_u64(b1, 1, d0 > mx ? mx : d0) in
    exit_lit(b2, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_ws_frame(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let op = rd64(b, 400) in let ln = rd64(b, 408) in let mx = rd64(b, 416) in let msk = rd64(b, 424) in
    msk == 0 ? exit_lit(b, 1, 6440, 14, 1) :
    (op != 1 && op != 2 && op != 8 && op != 9 && op != 10) ? exit_lit(b, 1, 6456, 12, 1) :
    ln > mx ? exit_lit(b, 1, 6472, 15, 1) :
    exit_lit(b, 1, 5912, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_push_ttl(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let now = rd64(b, 400) in let cr = rd64(b, 408) in let ttl = rd64(b, 416) in let pr = rd64(b, 424) in
    (now >= cr && now - cr >= ttl) ? exit_lit(b, 1, 6488, 13, 1) :
    pr >= 2 ? exit_lit(b, 1, 6504, 15, 0) :
    exit_lit(b, 1, 6520, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_path_safe(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  is_safe_rel_buf(b1, 3584, rd64(b1, 144)) == 0 ? exit_lit(b1, 1, 6528, 12, 1) : exit_lit(b1, 1, 6544, 5, 0);

effect(mmap, write, exit)
fn cmd_audit_rot(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let sz = rd64(b, 400) in let ms = rd64(b, 408) in let ag = rd64(b, 416) in let ma = rd64(b, 424) in
    (sz >= ms || ag >= ma) ? exit_lit(b, 1, 6552, 7, 0) : exit_lit(b, 1, 6560, 5, 0)
  );

effect(mmap, write, exit)
fn cmd_conn_pool(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let a = rd64(b, 400) in let m = rd64(b, 408) in let q = rd64(b, 416) in let mq = rd64(b, 424) in
    a < m ? exit_lit(b, 1, 6568, 8, 0) :
    q < mq ? exit_lit(b, 1, 6584, 6, 0) :
    exit_lit(b, 1, 6592, 12, 1)
  );

effect(mmap, write, exit)
fn cmd_backup_slot(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let idx = rd64(b, 400) in let kd = rd64(b, 408) in let kw = rd64(b, 416) in
    (idx < kd || (idx % 7 == 0 && idx / 7 < kw)) ? exit_lit(b, 1, 6560, 5, 0) : exit_lit(b, 1, 6608, 6, 0)
  );

effect(mmap, openat, read, write, close, fsync, exit)
fn dispatch_2(b:int, argc:int) -> int =
  (streq_buf_lit(b, 2560, rd64(b, 144), 5128, 9) != 0 && argc == 5) ? cmd_lru_evict(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5144, 14) != 0 && argc == 8) ? cmd_fsync_coalesce(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5160, 11) != 0 && argc == 7) ? cmd_auth_expiry(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5176, 11) != 0 && argc == 7) ? cmd_member_perm(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5192, 12) != 0 && argc == 7) ? cmd_unread_delta(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5208, 11) != 0 && argc == 3) ? cmd_media_magic(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5224, 11) != 0 && argc == 5) ? cmd_upload_next(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5240, 10) != 0 && argc == 7) ? cmd_rate_limit(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5256, 11) != 0 && argc == 5) ? cmd_receipt_ack(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5272, 11) != 0 && argc == 5) ? cmd_sync_cursor(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5288, 13) != 0 && argc == 5) ? cmd_retry_backoff(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5304, 14) != 0 && argc == 6) ? cmd_ws_frame(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5320, 8) != 0 && argc == 6) ? cmd_push_ttl(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5336, 9) != 0 && argc == 3) ? cmd_path_safe(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5352, 9) != 0 && argc == 6) ? cmd_audit_rot(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5368, 9) != 0 && argc == 6) ? cmd_conn_pool(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5384, 11) != 0 && argc == 5) ? cmd_backup_slot(b) :
  exit_lit(b, 2, 4776, 24, 2);

effect(mmap, openat, read, write, close, fsync, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let b1 = init_all_lits(b0) in
  let b2 = init_sha256_k(b1) in
  let argc = cli_argc() in
  argc < 2 ? exit_lit(b2, 2, 4096, 94, 2) : (
    let b = copy_argv_z(b2, 1, 2560, 1023) in
    streq_buf_lit(b, 2560, rd64(b, 144), 4872, 10) != 0 ? cmd_selftest(b) :
    streq_buf_lit(b, 2560, rd64(b, 144), 4888, 6) != 0 ? exit_lit(b, 1, 4352, 366, 0) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4896, 8) != 0 && argc == 3) ? cmd_verify(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4912, 5) != 0 && argc == 5) ? cmd_quota(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4920, 4) != 0 && argc == 6) ? cmd_disk(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4928, 13) != 0 && argc == 4) ? cmd_freeze_create(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4944, 10) != 0 && argc == 3) ? cmd_blob_shard(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4960, 9) != 0 && argc == 3) ? cmd_blob_hash(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4976, 11) != 0 && argc == 6) ? cmd_chunk_frame(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4992, 7) != 0 && argc == 7) ? cmd_gc_eval(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5000, 10) != 0 && argc == 7) ? cmd_wal_policy(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5016, 11) != 0 && argc == 2) ? cmd_jsonl_batch(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5032, 18) != 0 && argc == 6) ? cmd_freeze_statx(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5056, 10) != 0 && argc == 4) ? cmd_wal_pragma(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5072, 12) != 0 && argc == 3) ? cmd_session_hash(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5088, 12) != 0 && argc == 5) ? cmd_attach_allow(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5104, 7) != 0 && argc == 9) ? cmd_msg_env(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5112, 11) != 0 && argc == 3) ? cmd_search_norm(b) :
    dispatch_2(b, argc)
  );
