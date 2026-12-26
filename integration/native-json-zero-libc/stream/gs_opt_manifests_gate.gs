// Pure-GS zero-libc gs_opt_manifests_gate.gs
// Strict RFC 8259 JSON validator with duplicate-key check (-2) + read-only /opt scanner.
// Zero recursion, zero forward references, zero libc.

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = _c0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let _c2 = _c1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let _c3 = _c2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let _c4 = _c3 != 999999999 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let _c5 = _c4 != 999999999 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let _c6 = _c5 != 999999999 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let _c7 = _c6 != 999999999 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  _c7 != 999999999 ? b : b;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32) | (buf_byte(b, off + 5) << 40) | (buf_byte(b, off + 6) << 48) | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  (buf_byte(b, off) | (buf_byte(b, off + 1) << 8)) & 65535;

effect(mmap)
fn init_l_0(b:int) -> int =
  let _s0 = buf_set_byte(b, 4096, 45) in
  let _s1 = buf_set_byte(b, 4097, 45) in
  let _s2 = buf_set_byte(b, 4098, 115) in
  let _s3 = buf_set_byte(b, 4099, 101) in
  let _s4 = buf_set_byte(b, 4100, 108) in
  let _s5 = buf_set_byte(b, 4101, 102) in
  let _s6 = buf_set_byte(b, 4102, 116) in
  let _s7 = buf_set_byte(b, 4103, 101) in
  let _s8 = buf_set_byte(b, 4104, 115) in
  let _s9 = buf_set_byte(b, 4105, 116) in
  let _s10 = buf_set_byte(b, 4112, 79) in
  let _s11 = buf_set_byte(b, 4113, 80) in
  let _s12 = buf_set_byte(b, 4114, 84) in
  let _s13 = buf_set_byte(b, 4115, 95) in
  let _s14 = buf_set_byte(b, 4116, 77) in
  let _s15 = buf_set_byte(b, 4117, 65) in
  let _s16 = buf_set_byte(b, 4118, 78) in
  let _s17 = buf_set_byte(b, 4119, 73) in
  let _s18 = buf_set_byte(b, 4120, 70) in
  let _s19 = buf_set_byte(b, 4121, 69) in
  let _s20 = buf_set_byte(b, 4122, 83) in
  let _s21 = buf_set_byte(b, 4123, 84) in
  let _s22 = buf_set_byte(b, 4124, 83) in
  let _s23 = buf_set_byte(b, 4125, 95) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let _s0 = buf_set_byte(b, 4126, 71) in
  let _s1 = buf_set_byte(b, 4127, 65) in
  let _s2 = buf_set_byte(b, 4128, 84) in
  let _s3 = buf_set_byte(b, 4129, 69) in
  let _s4 = buf_set_byte(b, 4130, 95) in
  let _s5 = buf_set_byte(b, 4131, 83) in
  let _s6 = buf_set_byte(b, 4132, 69) in
  let _s7 = buf_set_byte(b, 4133, 76) in
  let _s8 = buf_set_byte(b, 4134, 70) in
  let _s9 = buf_set_byte(b, 4135, 84) in
  let _s10 = buf_set_byte(b, 4136, 69) in
  let _s11 = buf_set_byte(b, 4137, 83) in
  let _s12 = buf_set_byte(b, 4138, 84) in
  let _s13 = buf_set_byte(b, 4139, 61) in
  let _s14 = buf_set_byte(b, 4140, 79) in
  let _s15 = buf_set_byte(b, 4141, 75) in
  let _s16 = buf_set_byte(b, 4142, 32) in
  let _s17 = buf_set_byte(b, 4143, 99) in
  let _s18 = buf_set_byte(b, 4144, 104) in
  let _s19 = buf_set_byte(b, 4145, 101) in
  let _s20 = buf_set_byte(b, 4146, 99) in
  let _s21 = buf_set_byte(b, 4147, 107) in
  let _s22 = buf_set_byte(b, 4148, 115) in
  let _s23 = buf_set_byte(b, 4149, 61) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let _s0 = buf_set_byte(b, 4150, 52) in
  let _s1 = buf_set_byte(b, 4151, 47) in
  let _s2 = buf_set_byte(b, 4152, 52) in
  let _s3 = buf_set_byte(b, 4153, 10) in
  let _s4 = buf_set_byte(b, 4160, 79) in
  let _s5 = buf_set_byte(b, 4161, 80) in
  let _s6 = buf_set_byte(b, 4162, 84) in
  let _s7 = buf_set_byte(b, 4163, 95) in
  let _s8 = buf_set_byte(b, 4164, 77) in
  let _s9 = buf_set_byte(b, 4165, 65) in
  let _s10 = buf_set_byte(b, 4166, 78) in
  let _s11 = buf_set_byte(b, 4167, 73) in
  let _s12 = buf_set_byte(b, 4168, 70) in
  let _s13 = buf_set_byte(b, 4169, 69) in
  let _s14 = buf_set_byte(b, 4170, 83) in
  let _s15 = buf_set_byte(b, 4171, 84) in
  let _s16 = buf_set_byte(b, 4172, 83) in
  let _s17 = buf_set_byte(b, 4173, 95) in
  let _s18 = buf_set_byte(b, 4174, 71) in
  let _s19 = buf_set_byte(b, 4175, 65) in
  let _s20 = buf_set_byte(b, 4176, 84) in
  let _s21 = buf_set_byte(b, 4177, 69) in
  let _s22 = buf_set_byte(b, 4178, 61) in
  let _s23 = buf_set_byte(b, 4179, 70) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let _s0 = buf_set_byte(b, 4180, 65) in
  let _s1 = buf_set_byte(b, 4181, 73) in
  let _s2 = buf_set_byte(b, 4182, 76) in
  let _s3 = buf_set_byte(b, 4183, 32) in
  let _s4 = buf_set_byte(b, 4184, 114) in
  let _s5 = buf_set_byte(b, 4185, 101) in
  let _s6 = buf_set_byte(b, 4186, 97) in
  let _s7 = buf_set_byte(b, 4187, 115) in
  let _s8 = buf_set_byte(b, 4188, 111) in
  let _s9 = buf_set_byte(b, 4189, 110) in
  let _s10 = buf_set_byte(b, 4190, 61) in
  let _s11 = buf_set_byte(b, 4191, 117) in
  let _s12 = buf_set_byte(b, 4192, 115) in
  let _s13 = buf_set_byte(b, 4193, 97) in
  let _s14 = buf_set_byte(b, 4194, 103) in
  let _s15 = buf_set_byte(b, 4195, 101) in
  let _s16 = buf_set_byte(b, 4196, 10) in
  let _s17 = buf_set_byte(b, 4200, 79) in
  let _s18 = buf_set_byte(b, 4201, 80) in
  let _s19 = buf_set_byte(b, 4202, 84) in
  let _s20 = buf_set_byte(b, 4203, 95) in
  let _s21 = buf_set_byte(b, 4204, 77) in
  let _s22 = buf_set_byte(b, 4205, 65) in
  let _s23 = buf_set_byte(b, 4206, 78) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let _s0 = buf_set_byte(b, 4207, 73) in
  let _s1 = buf_set_byte(b, 4208, 70) in
  let _s2 = buf_set_byte(b, 4209, 69) in
  let _s3 = buf_set_byte(b, 4210, 83) in
  let _s4 = buf_set_byte(b, 4211, 84) in
  let _s5 = buf_set_byte(b, 4212, 83) in
  let _s6 = buf_set_byte(b, 4213, 95) in
  let _s7 = buf_set_byte(b, 4214, 71) in
  let _s8 = buf_set_byte(b, 4215, 65) in
  let _s9 = buf_set_byte(b, 4216, 84) in
  let _s10 = buf_set_byte(b, 4217, 69) in
  let _s11 = buf_set_byte(b, 4218, 61) in
  let _s12 = buf_set_byte(b, 4219, 70) in
  let _s13 = buf_set_byte(b, 4220, 65) in
  let _s14 = buf_set_byte(b, 4221, 73) in
  let _s15 = buf_set_byte(b, 4222, 76) in
  let _s16 = buf_set_byte(b, 4223, 32) in
  let _s17 = buf_set_byte(b, 4224, 114) in
  let _s18 = buf_set_byte(b, 4225, 101) in
  let _s19 = buf_set_byte(b, 4226, 97) in
  let _s20 = buf_set_byte(b, 4227, 115) in
  let _s21 = buf_set_byte(b, 4228, 111) in
  let _s22 = buf_set_byte(b, 4229, 110) in
  let _s23 = buf_set_byte(b, 4230, 61) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let _s0 = buf_set_byte(b, 4231, 111) in
  let _s1 = buf_set_byte(b, 4232, 112) in
  let _s2 = buf_set_byte(b, 4233, 101) in
  let _s3 = buf_set_byte(b, 4234, 110) in
  let _s4 = buf_set_byte(b, 4235, 95) in
  let _s5 = buf_set_byte(b, 4236, 111) in
  let _s6 = buf_set_byte(b, 4237, 112) in
  let _s7 = buf_set_byte(b, 4238, 116) in
  let _s8 = buf_set_byte(b, 4239, 10) in
  let _s9 = buf_set_byte(b, 4248, 79) in
  let _s10 = buf_set_byte(b, 4249, 80) in
  let _s11 = buf_set_byte(b, 4250, 84) in
  let _s12 = buf_set_byte(b, 4251, 95) in
  let _s13 = buf_set_byte(b, 4252, 77) in
  let _s14 = buf_set_byte(b, 4253, 65) in
  let _s15 = buf_set_byte(b, 4254, 78) in
  let _s16 = buf_set_byte(b, 4255, 73) in
  let _s17 = buf_set_byte(b, 4256, 70) in
  let _s18 = buf_set_byte(b, 4257, 69) in
  let _s19 = buf_set_byte(b, 4258, 83) in
  let _s20 = buf_set_byte(b, 4259, 84) in
  let _s21 = buf_set_byte(b, 4260, 83) in
  let _s22 = buf_set_byte(b, 4261, 95) in
  let _s23 = buf_set_byte(b, 4262, 71) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let _s0 = buf_set_byte(b, 4263, 65) in
  let _s1 = buf_set_byte(b, 4264, 84) in
  let _s2 = buf_set_byte(b, 4265, 69) in
  let _s3 = buf_set_byte(b, 4266, 61) in
  let _s4 = buf_set_byte(b, 4267, 70) in
  let _s5 = buf_set_byte(b, 4268, 65) in
  let _s6 = buf_set_byte(b, 4269, 73) in
  let _s7 = buf_set_byte(b, 4270, 76) in
  let _s8 = buf_set_byte(b, 4271, 32) in
  let _s9 = buf_set_byte(b, 4272, 114) in
  let _s10 = buf_set_byte(b, 4273, 101) in
  let _s11 = buf_set_byte(b, 4274, 97) in
  let _s12 = buf_set_byte(b, 4275, 115) in
  let _s13 = buf_set_byte(b, 4276, 111) in
  let _s14 = buf_set_byte(b, 4277, 110) in
  let _s15 = buf_set_byte(b, 4278, 61) in
  let _s16 = buf_set_byte(b, 4279, 103) in
  let _s17 = buf_set_byte(b, 4280, 101) in
  let _s18 = buf_set_byte(b, 4281, 116) in
  let _s19 = buf_set_byte(b, 4282, 100) in
  let _s20 = buf_set_byte(b, 4283, 101) in
  let _s21 = buf_set_byte(b, 4284, 110) in
  let _s22 = buf_set_byte(b, 4285, 116) in
  let _s23 = buf_set_byte(b, 4286, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let _s0 = buf_set_byte(b, 4287, 54) in
  let _s1 = buf_set_byte(b, 4288, 52) in
  let _s2 = buf_set_byte(b, 4289, 10) in
  let _s3 = buf_set_byte(b, 4296, 79) in
  let _s4 = buf_set_byte(b, 4297, 80) in
  let _s5 = buf_set_byte(b, 4298, 84) in
  let _s6 = buf_set_byte(b, 4299, 95) in
  let _s7 = buf_set_byte(b, 4300, 77) in
  let _s8 = buf_set_byte(b, 4301, 65) in
  let _s9 = buf_set_byte(b, 4302, 78) in
  let _s10 = buf_set_byte(b, 4303, 73) in
  let _s11 = buf_set_byte(b, 4304, 70) in
  let _s12 = buf_set_byte(b, 4305, 69) in
  let _s13 = buf_set_byte(b, 4306, 83) in
  let _s14 = buf_set_byte(b, 4307, 84) in
  let _s15 = buf_set_byte(b, 4308, 83) in
  let _s16 = buf_set_byte(b, 4309, 95) in
  let _s17 = buf_set_byte(b, 4310, 71) in
  let _s18 = buf_set_byte(b, 4311, 65) in
  let _s19 = buf_set_byte(b, 4312, 84) in
  let _s20 = buf_set_byte(b, 4313, 69) in
  let _s21 = buf_set_byte(b, 4314, 61) in
  let _s22 = buf_set_byte(b, 4315, 70) in
  let _s23 = buf_set_byte(b, 4316, 65) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let _s0 = buf_set_byte(b, 4317, 73) in
  let _s1 = buf_set_byte(b, 4318, 76) in
  let _s2 = buf_set_byte(b, 4319, 32) in
  let _s3 = buf_set_byte(b, 4320, 114) in
  let _s4 = buf_set_byte(b, 4321, 101) in
  let _s5 = buf_set_byte(b, 4322, 97) in
  let _s6 = buf_set_byte(b, 4323, 115) in
  let _s7 = buf_set_byte(b, 4324, 111) in
  let _s8 = buf_set_byte(b, 4325, 110) in
  let _s9 = buf_set_byte(b, 4326, 61) in
  let _s10 = buf_set_byte(b, 4327, 100) in
  let _s11 = buf_set_byte(b, 4328, 105) in
  let _s12 = buf_set_byte(b, 4329, 114) in
  let _s13 = buf_set_byte(b, 4330, 95) in
  let _s14 = buf_set_byte(b, 4331, 116) in
  let _s15 = buf_set_byte(b, 4332, 97) in
  let _s16 = buf_set_byte(b, 4333, 98) in
  let _s17 = buf_set_byte(b, 4334, 108) in
  let _s18 = buf_set_byte(b, 4335, 101) in
  let _s19 = buf_set_byte(b, 4336, 95) in
  let _s20 = buf_set_byte(b, 4337, 111) in
  let _s21 = buf_set_byte(b, 4338, 118) in
  let _s22 = buf_set_byte(b, 4339, 101) in
  let _s23 = buf_set_byte(b, 4340, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let _s0 = buf_set_byte(b, 4341, 102) in
  let _s1 = buf_set_byte(b, 4342, 108) in
  let _s2 = buf_set_byte(b, 4343, 111) in
  let _s3 = buf_set_byte(b, 4344, 119) in
  let _s4 = buf_set_byte(b, 4345, 10) in
  let _s5 = buf_set_byte(b, 4352, 79) in
  let _s6 = buf_set_byte(b, 4353, 80) in
  let _s7 = buf_set_byte(b, 4354, 84) in
  let _s8 = buf_set_byte(b, 4355, 95) in
  let _s9 = buf_set_byte(b, 4356, 77) in
  let _s10 = buf_set_byte(b, 4357, 65) in
  let _s11 = buf_set_byte(b, 4358, 78) in
  let _s12 = buf_set_byte(b, 4359, 73) in
  let _s13 = buf_set_byte(b, 4360, 70) in
  let _s14 = buf_set_byte(b, 4361, 69) in
  let _s15 = buf_set_byte(b, 4362, 83) in
  let _s16 = buf_set_byte(b, 4363, 84) in
  let _s17 = buf_set_byte(b, 4364, 83) in
  let _s18 = buf_set_byte(b, 4365, 95) in
  let _s19 = buf_set_byte(b, 4366, 71) in
  let _s20 = buf_set_byte(b, 4367, 65) in
  let _s21 = buf_set_byte(b, 4368, 84) in
  let _s22 = buf_set_byte(b, 4369, 69) in
  let _s23 = buf_set_byte(b, 4370, 61) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let _s0 = buf_set_byte(b, 4371, 70) in
  let _s1 = buf_set_byte(b, 4372, 65) in
  let _s2 = buf_set_byte(b, 4373, 73) in
  let _s3 = buf_set_byte(b, 4374, 76) in
  let _s4 = buf_set_byte(b, 4375, 32) in
  let _s5 = buf_set_byte(b, 4376, 114) in
  let _s6 = buf_set_byte(b, 4377, 101) in
  let _s7 = buf_set_byte(b, 4378, 97) in
  let _s8 = buf_set_byte(b, 4379, 115) in
  let _s9 = buf_set_byte(b, 4380, 111) in
  let _s10 = buf_set_byte(b, 4381, 110) in
  let _s11 = buf_set_byte(b, 4382, 61) in
  let _s12 = buf_set_byte(b, 4383, 122) in
  let _s13 = buf_set_byte(b, 4384, 101) in
  let _s14 = buf_set_byte(b, 4385, 114) in
  let _s15 = buf_set_byte(b, 4386, 111) in
  let _s16 = buf_set_byte(b, 4387, 95) in
  let _s17 = buf_set_byte(b, 4388, 109) in
  let _s18 = buf_set_byte(b, 4389, 97) in
  let _s19 = buf_set_byte(b, 4390, 110) in
  let _s20 = buf_set_byte(b, 4391, 105) in
  let _s21 = buf_set_byte(b, 4392, 102) in
  let _s22 = buf_set_byte(b, 4393, 101) in
  let _s23 = buf_set_byte(b, 4394, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let _s0 = buf_set_byte(b, 4395, 116) in
  let _s1 = buf_set_byte(b, 4396, 115) in
  let _s2 = buf_set_byte(b, 4397, 95) in
  let _s3 = buf_set_byte(b, 4398, 102) in
  let _s4 = buf_set_byte(b, 4399, 111) in
  let _s5 = buf_set_byte(b, 4400, 117) in
  let _s6 = buf_set_byte(b, 4401, 110) in
  let _s7 = buf_set_byte(b, 4402, 100) in
  let _s8 = buf_set_byte(b, 4403, 10) in
  let _s9 = buf_set_byte(b, 4408, 47) in
  let _s10 = buf_set_byte(b, 4409, 111) in
  let _s11 = buf_set_byte(b, 4410, 112) in
  let _s12 = buf_set_byte(b, 4411, 116) in
  let _s13 = buf_set_byte(b, 4416, 47) in
  let _s14 = buf_set_byte(b, 4417, 111) in
  let _s15 = buf_set_byte(b, 4418, 112) in
  let _s16 = buf_set_byte(b, 4419, 116) in
  let _s17 = buf_set_byte(b, 4420, 47) in
  let _s18 = buf_set_byte(b, 4424, 47) in
  let _s19 = buf_set_byte(b, 4425, 99) in
  let _s20 = buf_set_byte(b, 4426, 117) in
  let _s21 = buf_set_byte(b, 4427, 114) in
  let _s22 = buf_set_byte(b, 4428, 114) in
  let _s23 = buf_set_byte(b, 4429, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let _s0 = buf_set_byte(b, 4430, 110) in
  let _s1 = buf_set_byte(b, 4431, 116) in
  let _s2 = buf_set_byte(b, 4432, 47) in
  let _s3 = buf_set_byte(b, 4433, 82) in
  let _s4 = buf_set_byte(b, 4434, 69) in
  let _s5 = buf_set_byte(b, 4435, 76) in
  let _s6 = buf_set_byte(b, 4436, 69) in
  let _s7 = buf_set_byte(b, 4437, 65) in
  let _s8 = buf_set_byte(b, 4438, 83) in
  let _s9 = buf_set_byte(b, 4439, 69) in
  let _s10 = buf_set_byte(b, 4440, 95) in
  let _s11 = buf_set_byte(b, 4441, 77) in
  let _s12 = buf_set_byte(b, 4442, 65) in
  let _s13 = buf_set_byte(b, 4443, 78) in
  let _s14 = buf_set_byte(b, 4444, 73) in
  let _s15 = buf_set_byte(b, 4445, 70) in
  let _s16 = buf_set_byte(b, 4446, 69) in
  let _s17 = buf_set_byte(b, 4447, 83) in
  let _s18 = buf_set_byte(b, 4448, 84) in
  let _s19 = buf_set_byte(b, 4449, 46) in
  let _s20 = buf_set_byte(b, 4450, 106) in
  let _s21 = buf_set_byte(b, 4451, 115) in
  let _s22 = buf_set_byte(b, 4452, 111) in
  let _s23 = buf_set_byte(b, 4453, 110) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let _s0 = buf_set_byte(b, 4456, 111) in
  let _s1 = buf_set_byte(b, 4457, 102) in
  let _s2 = buf_set_byte(b, 4458, 102) in
  let _s3 = buf_set_byte(b, 4459, 105) in
  let _s4 = buf_set_byte(b, 4460, 99) in
  let _s5 = buf_set_byte(b, 4461, 101) in
  let _s6 = buf_set_byte(b, 4462, 45) in
  let _s7 = buf_set_byte(b, 4464, 98) in
  let _s8 = buf_set_byte(b, 4465, 97) in
  let _s9 = buf_set_byte(b, 4466, 110) in
  let _s10 = buf_set_byte(b, 4467, 107) in
  let _s11 = buf_set_byte(b, 4468, 105) in
  let _s12 = buf_set_byte(b, 4469, 110) in
  let _s13 = buf_set_byte(b, 4470, 103) in
  let _s14 = buf_set_byte(b, 4471, 45) in
  let _s15 = buf_set_byte(b, 4480, 115) in
  let _s16 = buf_set_byte(b, 4481, 97) in
  let _s17 = buf_set_byte(b, 4482, 108) in
  let _s18 = buf_set_byte(b, 4483, 101) in
  let _s19 = buf_set_byte(b, 4484, 115) in
  let _s20 = buf_set_byte(b, 4485, 45) in
  let _s21 = buf_set_byte(b, 4488, 79) in
  let _s22 = buf_set_byte(b, 4489, 75) in
  let _s23 = buf_set_byte(b, 4490, 32) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let _s0 = buf_set_byte(b, 4496, 70) in
  let _s1 = buf_set_byte(b, 4497, 65) in
  let _s2 = buf_set_byte(b, 4498, 73) in
  let _s3 = buf_set_byte(b, 4499, 76) in
  let _s4 = buf_set_byte(b, 4500, 32) in
  let _s5 = buf_set_byte(b, 4501, 114) in
  let _s6 = buf_set_byte(b, 4502, 99) in
  let _s7 = buf_set_byte(b, 4503, 61) in
  let _s8 = buf_set_byte(b, 4512, 32) in
  let _s9 = buf_set_byte(b, 4520, 10) in
  let _s10 = buf_set_byte(b, 4528, 45) in
  let _s11 = buf_set_byte(b, 4536, 79) in
  let _s12 = buf_set_byte(b, 4537, 80) in
  let _s13 = buf_set_byte(b, 4538, 84) in
  let _s14 = buf_set_byte(b, 4539, 95) in
  let _s15 = buf_set_byte(b, 4540, 77) in
  let _s16 = buf_set_byte(b, 4541, 65) in
  let _s17 = buf_set_byte(b, 4542, 78) in
  let _s18 = buf_set_byte(b, 4543, 73) in
  let _s19 = buf_set_byte(b, 4544, 70) in
  let _s20 = buf_set_byte(b, 4545, 69) in
  let _s21 = buf_set_byte(b, 4546, 83) in
  let _s22 = buf_set_byte(b, 4547, 84) in
  let _s23 = buf_set_byte(b, 4548, 83) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let _s0 = buf_set_byte(b, 4549, 95) in
  let _s1 = buf_set_byte(b, 4550, 71) in
  let _s2 = buf_set_byte(b, 4551, 65) in
  let _s3 = buf_set_byte(b, 4552, 84) in
  let _s4 = buf_set_byte(b, 4553, 69) in
  let _s5 = buf_set_byte(b, 4554, 61) in
  let _s6 = buf_set_byte(b, 4555, 79) in
  let _s7 = buf_set_byte(b, 4556, 75) in
  let _s8 = buf_set_byte(b, 4557, 32) in
  let _s9 = buf_set_byte(b, 4558, 112) in
  let _s10 = buf_set_byte(b, 4559, 97) in
  let _s11 = buf_set_byte(b, 4560, 115) in
  let _s12 = buf_set_byte(b, 4561, 115) in
  let _s13 = buf_set_byte(b, 4562, 61) in
  let _s14 = buf_set_byte(b, 4568, 79) in
  let _s15 = buf_set_byte(b, 4569, 80) in
  let _s16 = buf_set_byte(b, 4570, 84) in
  let _s17 = buf_set_byte(b, 4571, 95) in
  let _s18 = buf_set_byte(b, 4572, 77) in
  let _s19 = buf_set_byte(b, 4573, 65) in
  let _s20 = buf_set_byte(b, 4574, 78) in
  let _s21 = buf_set_byte(b, 4575, 73) in
  let _s22 = buf_set_byte(b, 4576, 70) in
  let _s23 = buf_set_byte(b, 4577, 69) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let _s0 = buf_set_byte(b, 4578, 83) in
  let _s1 = buf_set_byte(b, 4579, 84) in
  let _s2 = buf_set_byte(b, 4580, 83) in
  let _s3 = buf_set_byte(b, 4581, 95) in
  let _s4 = buf_set_byte(b, 4582, 71) in
  let _s5 = buf_set_byte(b, 4583, 65) in
  let _s6 = buf_set_byte(b, 4584, 84) in
  let _s7 = buf_set_byte(b, 4585, 69) in
  let _s8 = buf_set_byte(b, 4586, 61) in
  let _s9 = buf_set_byte(b, 4587, 70) in
  let _s10 = buf_set_byte(b, 4588, 65) in
  let _s11 = buf_set_byte(b, 4589, 73) in
  let _s12 = buf_set_byte(b, 4590, 76) in
  let _s13 = buf_set_byte(b, 4591, 32) in
  let _s14 = buf_set_byte(b, 4592, 112) in
  let _s15 = buf_set_byte(b, 4593, 97) in
  let _s16 = buf_set_byte(b, 4594, 115) in
  let _s17 = buf_set_byte(b, 4595, 115) in
  let _s18 = buf_set_byte(b, 4596, 61) in
  let _s19 = buf_set_byte(b, 4600, 32) in
  let _s20 = buf_set_byte(b, 4601, 102) in
  let _s21 = buf_set_byte(b, 4602, 97) in
  let _s22 = buf_set_byte(b, 4603, 105) in
  let _s23 = buf_set_byte(b, 4604, 108) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let _s0 = buf_set_byte(b, 4605, 61) in
  let _s1 = buf_set_byte(b, 4608, 32) in
  let _s2 = buf_set_byte(b, 4609, 116) in
  let _s3 = buf_set_byte(b, 4610, 111) in
  let _s4 = buf_set_byte(b, 4611, 116) in
  let _s5 = buf_set_byte(b, 4612, 97) in
  let _s6 = buf_set_byte(b, 4613, 108) in
  let _s7 = buf_set_byte(b, 4614, 61) in
  let _s8 = buf_set_byte(b, 4616, 32) in
  let _s9 = buf_set_byte(b, 4617, 98) in
  let _s10 = buf_set_byte(b, 4618, 121) in
  let _s11 = buf_set_byte(b, 4619, 116) in
  let _s12 = buf_set_byte(b, 4620, 101) in
  let _s13 = buf_set_byte(b, 4621, 115) in
  let _s14 = buf_set_byte(b, 4622, 61) in
  let _s15 = buf_set_byte(b, 4624, 123) in
  let _s16 = buf_set_byte(b, 4625, 34) in
  let _s17 = buf_set_byte(b, 4626, 115) in
  let _s18 = buf_set_byte(b, 4627, 99) in
  let _s19 = buf_set_byte(b, 4628, 104) in
  let _s20 = buf_set_byte(b, 4629, 101) in
  let _s21 = buf_set_byte(b, 4630, 109) in
  let _s22 = buf_set_byte(b, 4631, 97) in
  let _s23 = buf_set_byte(b, 4632, 34) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let _s0 = buf_set_byte(b, 4633, 58) in
  let _s1 = buf_set_byte(b, 4634, 34) in
  let _s2 = buf_set_byte(b, 4635, 118) in
  let _s3 = buf_set_byte(b, 4636, 49) in
  let _s4 = buf_set_byte(b, 4637, 34) in
  let _s5 = buf_set_byte(b, 4638, 44) in
  let _s6 = buf_set_byte(b, 4639, 34) in
  let _s7 = buf_set_byte(b, 4640, 97) in
  let _s8 = buf_set_byte(b, 4641, 34) in
  let _s9 = buf_set_byte(b, 4642, 58) in
  let _s10 = buf_set_byte(b, 4643, 123) in
  let _s11 = buf_set_byte(b, 4644, 34) in
  let _s12 = buf_set_byte(b, 4645, 97) in
  let _s13 = buf_set_byte(b, 4646, 34) in
  let _s14 = buf_set_byte(b, 4647, 58) in
  let _s15 = buf_set_byte(b, 4648, 49) in
  let _s16 = buf_set_byte(b, 4649, 125) in
  let _s17 = buf_set_byte(b, 4650, 125) in
  let _s18 = buf_set_byte(b, 4656, 123) in
  let _s19 = buf_set_byte(b, 4657, 34) in
  let _s20 = buf_set_byte(b, 4658, 97) in
  let _s21 = buf_set_byte(b, 4659, 34) in
  let _s22 = buf_set_byte(b, 4660, 58) in
  let _s23 = buf_set_byte(b, 4661, 49) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let _s0 = buf_set_byte(b, 4662, 44) in
  let _s1 = buf_set_byte(b, 4663, 34) in
  let _s2 = buf_set_byte(b, 4664, 97) in
  let _s3 = buf_set_byte(b, 4665, 34) in
  let _s4 = buf_set_byte(b, 4666, 58) in
  let _s5 = buf_set_byte(b, 4667, 50) in
  let _s6 = buf_set_byte(b, 4668, 125) in
  let _s7 = buf_set_byte(b, 4672, 91) in
  let _s8 = buf_set_byte(b, 4673, 49) in
  let _s9 = buf_set_byte(b, 4674, 44) in
  let _s10 = buf_set_byte(b, 4675, 50) in
  let _s11 = buf_set_byte(b, 4676, 44) in
  let _s12 = buf_set_byte(b, 4677, 51) in
  let _s13 = buf_set_byte(b, 4678, 93) in
  let _s14 = buf_set_byte(b, 4680, 116) in
  let _s15 = buf_set_byte(b, 4681, 114) in
  let _s16 = buf_set_byte(b, 4682, 117) in
  let _s17 = buf_set_byte(b, 4683, 101) in
  let _s18 = buf_set_byte(b, 4688, 102) in
  let _s19 = buf_set_byte(b, 4689, 97) in
  let _s20 = buf_set_byte(b, 4690, 108) in
  let _s21 = buf_set_byte(b, 4691, 115) in
  let _s22 = buf_set_byte(b, 4692, 101) in
  let _s23 = buf_set_byte(b, 4696, 110) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let _s0 = buf_set_byte(b, 4697, 117) in
  let _s1 = buf_set_byte(b, 4698, 108) in
  let _s2 = buf_set_byte(b, 4699, 108) in
  (_s0 + _s1 + _s2) != 999999999 ? b : b;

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
  b20;

effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let w = sys_write(fd, b + off, ln) in
  w != 999999999 ? b : b;

effect(mmap, write, exit)
fn exit_lit(b:int, fd:int, off:int, ln:int, rc:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  sys_exit(_w != 999999999 ? rc : rc);

effect(mmap)
fn w_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 304) in
  v == 0 ? b : (
    let cnt = rd64(b, 256) in
    let d = v - (v / 10) * 10 in
    let _s0 = buf_set_byte(b, 4718592 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(b, 256, cnt + 1) : b in
    wr64(_s1, 304, v / 10)
  );

effect(mmap, write)
fn w_u64_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 256) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let _w = sys_write(rd64(b, 264), b + 4718592 + idx, 1) in
    _w != 999999999 ? wr64(b, 256, idx) : b
  );

effect(mmap, write)
fn w_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let _z = buf_set_byte(b, 4718592, 48) in
    let _w = _z != 999999999 ? sys_write(fd, b + 4718592, 1) : 0 in
    _w != 999999999 ? b : b
  ) : (
    let b1 = wr64(b, 304, v) in
    let b2 = wr64(b1, 256, 0) in
    let b3 = wr64(b2, 264, fd) in
    let b4 = iterate(w_u64_rev, 24, b3) in
    iterate(w_u64_emit, 24, b4)
  );

effect(mmap, write)
fn w_i64(b:int, fd:int, v:int) -> int =
  v < 0 ? (
    let b1 = w_lit(b, fd, 4528, 1) in
    w_u64(b1, fd, 0 - v)
  ) : w_u64(b, fd, v);

// --- Copy argv & string ops ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 208) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 216), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 224) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 200, i) : b in
      wr64(_s1, 208, 1)
    ) : (buf_set_byte(b, rd64(b, 224) + i, c) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let b1 = wr64(b, 208, 0) in
  let b2 = wr64(b1, 200, maxn) in
  let b3 = wr64(b2, 216, idx) in
  let b4 = wr64(b3, 224, dst) in
  let _z = buf_set_byte(b4, dst + maxn, 0) in
  _z != 999999999 ? iterate(copy_argv_step, maxn, b4) : b4;

effect(mmap)
fn streq_step(b:int, i:int) -> int =
  rd64(b, 192) == 0 ? b : (
    buf_byte(b, rd64(b, 168) + i) != buf_byte(b, rd64(b, 176) + i) ? wr64(b, 192, 0) : b
  );

effect(mmap)
fn streq_buf(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 : (
    let b1 = wr64(b, 192, 1) in
    let b2 = wr64(b1, 168, a) in
    let b3 = wr64(b2, 176, c) in
    let b4 = iterate(streq_step, alen, b3) in
    rd64(b4, 192)
  );

effect(mmap)
fn starts_with_lit(b:int, off:int, loff:int, llen:int) -> int =
  let b1 = wr64(b, 192, 1) in
  let b2 = wr64(b1, 168, off) in
  let b3 = wr64(b2, 176, loff) in
  let b4 = iterate(streq_step, llen, b3) in
  rd64(b4, 192);

effect(mmap)
fn is_target_prefix(b:int, off:int) -> int =
  (starts_with_lit(b, off, 4456, 7) != 0 ||
   starts_with_lit(b, off, 4464, 8) != 0 ||
   starts_with_lit(b, off, 4480, 6) != 0) ? 1 : 0;

effect(mmap)
fn cstr_len_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    buf_byte(b, rd64(b, 288) + i) == 0 ? (
      let b1 = wr64(b, 272, i) in wr64(b1, 280, 1)
    ) : b
  );

effect(mmap)
fn cstr_len(b:int, off:int, maxn:int) -> int =
  let b1 = wr64(b, 288, off) in
  let b2 = wr64(b1, 272, maxn) in
  let b3 = wr64(b2, 280, 0) in
  let b4 = iterate(cstr_len_step, maxn, b3) in
  rd64(b4, 272);

effect(mmap)
fn cstr_copy_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 296) + i) in
    let _s = buf_set_byte(b, rd64(b, 288) + i, c) in
    let b1 = _s != 999999999 ? b : b in
    c == 0 ? wr64(b1, 280, 1) : b1
  );

effect(mmap)
fn cstr_copy(b:int, dst:int, src:int, cap:int) -> int =
  let b1 = wr64(b, 288, dst) in
  let b2 = wr64(b1, 296, src) in
  let b3 = wr64(b2, 280, 0) in
  let b4 = iterate(cstr_copy_step, cap - 1, b3) in
  let _z = buf_set_byte(b4, dst + cap - 1, 0) in
  _z != 999999999 ? b4 : b4;

effect(mmap)
fn cstr_cmp_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let ca = buf_byte(b, rd64(b, 288) + i) in
    let cb = buf_byte(b, rd64(b, 296) + i) in
    ca != cb ? (
      let b1 = wr64(b, 272, ca < cb ? (0 - 1) : 1) in
      wr64(b1, 280, 1)
    ) : ca == 0 ? (
      let b1 = wr64(b, 272, 0) in
      wr64(b1, 280, 1)
    ) : b
  );

effect(mmap)
fn cstr_cmp(b:int, a:int, c:int) -> int =
  let b1 = wr64(b, 288, a) in
  let b2 = wr64(b1, 296, c) in
  let b3 = wr64(b2, 272, 0) in
  let b4 = wr64(b3, 280, 0) in
  let b5 = iterate(cstr_cmp_step, 128, b4) in
  rd64(b5, 272);

// --- Strict RFC 8259 JSON validator with duplicate-key check (returns 0 ok, -2 dup, -12 empty, -13 non-obj, -1 syntax) ---
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn j_skip_ws(b:int) -> int =
  let p = rd64(b, 112) in let ln = rd64(b, 104) in
  p >= ln ? b : (
    is_ws(buf_byte(b, rd64(b, 96) + p)) != 0 ? wr64(b, 112, p + 1) : b
  );

effect(mmap)
fn j_ws_loop(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  p >= rd64(b, 104) ? b : (is_ws(buf_byte(b, rd64(b, 96) + p)) != 0 ? wr64(b, 112, p + 1) : b);

effect(mmap)
fn j_ws_chunk(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  (p < rd64(b, 104) && is_ws(buf_byte(b, rd64(b, 96) + p)) != 0) ? iterate(j_ws_loop, 16, b) : b;

effect(mmap)
fn j_skip_all_ws(b:int) -> int =
  let base = rd64(b, 96) in let ln = rd64(b, 104) in
  let p = rd64(b, 112) in
  (p < ln && is_ws(buf_byte(b, base + p)) != 0) ? iterate(j_ws_chunk, 256, b) : b;

effect(mmap)
fn j_str_step(b:int, _i:int) -> int =
  rd64(b, 144) != 0 ? b : (
    let p = rd64(b, 112) in let ln = rd64(b, 104) in let base = rd64(b, 96) in
    p >= ln ? (let b1 = wr64(b, 120, 0 - 1) in wr64(b1, 144, 1)) : (
      let c = buf_byte(b, base + p) in
      c == 34 ? (let b1 = wr64(b, 112, p + 1) in wr64(b1, 144, 1)) :
      c < 32 ? (let b1 = wr64(b, 120, 0 - 1) in wr64(b1, 144, 1)) :
      c == 92 ? (
        p + 1 >= ln ? (let b1 = wr64(b, 120, 0 - 1) in wr64(b1, 144, 1)) : (
          let e = buf_byte(b, base + p + 1) in
          e == 117 ? (
            (p + 5 < ln && is_hex(buf_byte(b, base + p + 2)) != 0 && is_hex(buf_byte(b, base + p + 3)) != 0 &&
             is_hex(buf_byte(b, base + p + 4)) != 0 && is_hex(buf_byte(b, base + p + 5)) != 0) ?
              wr64(b, 112, p + 6) : (let b1 = wr64(b, 120, 0 - 1) in wr64(b1, 144, 1))
          ) : (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
            wr64(b, 112, p + 2) : (let b1 = wr64(b, 120, 0 - 1) in wr64(b1, 144, 1))
        )
      ) : wr64(b, 112, p + 1)
    )
  );

effect(mmap)
fn j_str_chunk(b:int, _i:int) -> int =
  rd64(b, 144) != 0 ? b : iterate(j_str_step, 64, b);

// Parse string starting at j_pos (expects '"'). Saves content start in 336, len in 344.
effect(mmap)
fn j_parse_str(b:int) -> int =
  let p = rd64(b, 112) in let ln = rd64(b, 104) in let base = rd64(b, 96) in
  (p >= ln || buf_byte(b, base + p) != 34) ? wr64(b, 120, 0 - 1) : (
    let b1 = wr64(b, 336, base + p + 1) in
    let b2 = wr64(b1, 112, p + 1) in
    let b3 = wr64(b2, 144, 0) in
    let b4 = iterate(j_str_chunk, 256, b3) in
    rd64(b4, 120) != 0 ? b4 : (
      rd64(b4, 144) == 0 ? wr64(b4, 120, 0 - 1) :
      wr64(b4, 344, (base + rd64(b4, 112) - 1) - rd64(b4, 336))
    )
  );

effect(mmap)
fn j_dig_loop(b:int, _i:int) -> int =
  let p = rd64(b, 112) in let ln = rd64(b, 104) in
  (p < ln && is_dig(buf_byte(b, rd64(b, 96) + p)) != 0) ? wr64(b, 112, p + 1) : b;

effect(mmap)
fn j_parse_num(b:int) -> int =
  let base = rd64(b, 96) in let ln = rd64(b, 104) in
  let p0 = rd64(b, 112) in
  let p1 = (p0 < ln && buf_byte(b, base + p0) == 45) ? p0 + 1 : p0 in
  p1 >= ln ? wr64(b, 120, 0 - 1) : (
    let c = buf_byte(b, base + p1) in
    is_dig(c) == 0 ? wr64(b, 120, 0 - 1) : (
      let b1 = wr64(b, 112, p1 + 1) in
      let b2 = c == 48 ? b1 : iterate(j_dig_loop, 64, b1) in
      let p2 = rd64(b2, 112) in
      let b3 = (p2 < ln && buf_byte(b2, base + p2) == 46) ? (
        let b2a = wr64(b2, 112, p2 + 1) in
        (p2 + 1 >= ln || is_dig(buf_byte(b2a, base + p2 + 1)) == 0) ? wr64(b2a, 120, 0 - 1) :
        iterate(j_dig_loop, 64, b2a)
      ) : b2 in
      rd64(b3, 120) != 0 ? b3 : (
        let p3 = rd64(b3, 112) in
        (p3 < ln && (buf_byte(b3, base + p3) == 101 || buf_byte(b3, base + p3) == 69)) ? (
          let p4 = p3 + 1 in
          let p5 = (p4 < ln && (buf_byte(b3, base + p4) == 43 || buf_byte(b3, base + p4) == 45)) ? p4 + 1 : p4 in
          (p5 >= ln || is_dig(buf_byte(b3, base + p5)) == 0) ? wr64(b3, 120, 0 - 1) : (
            let b4 = wr64(b3, 112, p5 + 1) in iterate(j_dig_loop, 64, b4)
          )
        ) : b3
      )
    )
  );

effect(mmap)
fn j_match_lit(b:int, loff:int, llen:int) -> int =
  let p = rd64(b, 112) in let ln = rd64(b, 104) in let base = rd64(b, 96) in
  p + llen > ln ? wr64(b, 120, 0 - 1) : (
    streq_buf(b, base + p, llen, loff, llen) == 0 ? wr64(b, 120, 0 - 1) : wr64(b, 112, p + llen)
  );

// Check duplicate key in current object frame (keys live in 131072.. with stride 24)
effect(mmap)
fn j_dup_scan_step(b:int, i:int) -> int =
  rd64(b, 424) != 0 ? b : (
    let idx = rd64(b, 400) + i in
    let ent = 131072 + idx * 24 in
    let klen = rd64(b, 344) in
    rd64(b, ent + 8) != klen ? b : (
      streq_buf(b, rd64(b, ent), klen, rd64(b, 336), klen) != 0 ? wr64(b, 424, 1) : b
    )
  );

effect(mmap)
fn j_record_key(b:int) -> int =
  let kbase = rd64(b, 400) in
  let kcnt = rd64(b, 408) in
  let b1 = wr64(b, 424, 0) in
  let b2 = kcnt > 0 ? iterate(j_dup_scan_step, kcnt, b1) : b1 in
  rd64(b2, 424) != 0 ? wr64(b2, 120, 0 - 2) : (
    let idx = rd64(b2, 136) in
    idx >= 16384 ? wr64(b2, 120, 0 - 3) : (
      let ent = 131072 + idx * 24 in
      let b3 = wr64(b2, ent, rd64(b2, 336)) in
      let b4 = wr64(b3, ent + 8, rd64(b3, 344)) in
      let b5 = wr64(b4, ent + 16, rd64(b4, 128)) in
      let b6 = wr64(b5, 136, idx + 1) in
      wr64(b6, 408, kcnt + 1)
    )
  );

effect(mmap)
fn j_push_frame(b:int, ftype:int, expect:int) -> int =
  let d = rd64(b, 128) in
  d >= 128 ? wr64(b, 120, 0 - 4) : (
    let f = 65536 + d * 32 in
    let b1 = wr64(b, f, ftype) in
    let b2 = wr64(b1, f + 8, expect) in
    let b3 = wr64(b2, f + 16, rd64(b2, 136)) in
    let b4 = wr64(b3, f + 24, 0) in
    let b5 = wr64(b4, 128, d + 1) in
    let b6 = wr64(b5, 376, ftype) in
    let b7 = wr64(b6, 384, expect) in
    let b8 = wr64(b7, 400, rd64(b7, 136)) in
    wr64(b8, 408, 0)
  );

effect(mmap)
fn j_pop_frame(b:int) -> int =
  let d = rd64(b, 128) - 1 in
  let b1 = wr64(b, 128, d) in
  d <= 0 ? wr64(b1, 384, 5) : (
    let cur = 65536 + d * 32 in
    let b2 = wr64(b1, 136, rd64(b1, cur + 16)) in
    let pf = 65536 + (d - 1) * 32 in
    let b3 = wr64(b2, 376, rd64(b2, pf)) in
    let b4 = wr64(b3, 384, 3) in
    let b5 = wr64(b4, 400, rd64(b4, pf + 16)) in
    wr64(b5, 408, rd64(b5, pf + 24))
  );

effect(mmap)
fn j_save_top_kcnt(b:int) -> int =
  let d = rd64(b, 128) in
  d <= 0 ? b : wr64(b, 65536 + (d - 1) * 32 + 24, rd64(b, 408));

effect(mmap)
fn j_step_value(b:int) -> int =
  let p = rd64(b, 112) in let ln = rd64(b, 104) in let base = rd64(b, 96) in
  p >= ln ? wr64(b, 120, 0 - 1) : (
    let c = buf_byte(b, base + p) in
    c == 123 ? (let b1 = wr64(b, 112, p + 1) in j_push_frame(b1, 1, 1)) :
    c == 91 ? (let b1 = wr64(b, 112, p + 1) in j_push_frame(b1, 2, 4)) :
    c == 34 ? (let b1 = j_parse_str(b) in rd64(b1, 120) != 0 ? b1 : wr64(b1, 384, 3)) :
    c == 116 ? (let b1 = j_match_lit(b, 4680, 4) in rd64(b1, 120) != 0 ? b1 : wr64(b1, 384, 3)) :
    c == 102 ? (let b1 = j_match_lit(b, 4688, 5) in rd64(b1, 120) != 0 ? b1 : wr64(b1, 384, 3)) :
    c == 110 ? (let b1 = j_match_lit(b, 4696, 4) in rd64(b1, 120) != 0 ? b1 : wr64(b1, 384, 3)) :
    (c == 45 || is_dig(c) != 0) ? (let b1 = j_parse_num(b) in rd64(b1, 120) != 0 ? b1 : wr64(b1, 384, 3)) :
    wr64(b, 120, 0 - 1)
  );

effect(mmap)
fn j_step(b:int, _i:int) -> int =
  (rd64(b, 120) != 0 || rd64(b, 384) == 5) ? b : (
    let b0 = j_skip_all_ws(b) in
    let p = rd64(b0, 112) in let ln = rd64(b0, 104) in let base = rd64(b0, 96) in
    let exp = rd64(b0, 384) in
    exp == 0 ? j_step_value(b0) :
    exp == 1 ? (
      p >= ln ? wr64(b0, 120, 0 - 1) : (
        let c = buf_byte(b0, base + p) in
        c == 125 ? (
          rd64(b0, 408) != 0 ? wr64(b0, 120, 0 - 1) : (let b1 = wr64(b0, 112, p + 1) in j_pop_frame(b1))
        ) : c == 34 ? (
          let b1 = j_parse_str(b0) in
          rd64(b1, 120) != 0 ? b1 : (
            let b2 = j_record_key(b1) in
            rd64(b2, 120) != 0 ? b2 : (
              let b3 = j_save_top_kcnt(b2) in wr64(b3, 384, 2)
            )
          )
        ) : wr64(b0, 120, 0 - 1)
      )
    ) :
    exp == 2 ? (
      (p >= ln || buf_byte(b0, base + p) != 58) ? wr64(b0, 120, 0 - 1) : (
        let b1 = wr64(b0, 112, p + 1) in wr64(b1, 384, 0)
      )
    ) :
    exp == 4 ? (
      p >= ln ? wr64(b0, 120, 0 - 1) : (
        buf_byte(b0, base + p) == 93 ? (let b1 = wr64(b0, 112, p + 1) in j_pop_frame(b1)) :
        j_step_value(b0)
      )
    ) : (
      // exp == 3: comma or closing brace/bracket
      p >= ln ? wr64(b0, 120, 0 - 1) : (
        let c = buf_byte(b0, base + p) in
        let ft = rd64(b0, 376) in
        (ft == 1 && c == 125) ? (let b1 = wr64(b0, 112, p + 1) in j_pop_frame(b1)) :
        (ft == 2 && c == 93) ? (let b1 = wr64(b0, 112, p + 1) in j_pop_frame(b1)) :
        c == 44 ? (
          let b1 = wr64(b0, 112, p + 1) in
          let b2 = j_skip_all_ws(b1) in
          let p2 = rd64(b2, 112) in
          p2 >= ln ? wr64(b2, 120, 0 - 1) : (
            ft == 1 ? (
              buf_byte(b2, base + p2) == 34 ? (
                let b3 = j_parse_str(b2) in
                rd64(b3, 120) != 0 ? b3 : (
                  let b4 = j_record_key(b3) in
                  rd64(b4, 120) != 0 ? b4 : (
                    let b5 = j_save_top_kcnt(b4) in wr64(b5, 384, 2)
                  )
                )
              ) : wr64(b2, 120, 0 - 1)
            ) : j_step_value(b2)
          )
        ) : wr64(b0, 120, 0 - 1)
      )
    )
  );

effect(mmap)
fn j_chunk(b:int, _i:int) -> int =
  (rd64(b, 120) != 0 || rd64(b, 384) == 5) ? b : iterate(j_step, 256, b);

effect(mmap)
fn validate_manifest_buf(b:int, off:int, ln:int) -> int =
  ln == 0 ? (0 - 12) : (
    let b1 = wr64(b, 96, off) in
    let b2 = wr64(b1, 104, ln) in
    let b3 = wr64(b2, 112, 0) in
    let b4 = j_skip_all_ws(b3) in
    let p0 = rd64(b4, 112) in
    (p0 >= ln || buf_byte(b4, off + p0) != 123) ? (0 - 13) : (
      let b5 = wr64(b4, 120, 0) in
      let b6 = wr64(b5, 128, 0) in
      let b7 = wr64(b6, 136, 0) in
      let b8 = wr64(b7, 384, 0) in
      let b9 = iterate(j_chunk, 512, b8) in
      rd64(b9, 120) != 0 ? rd64(b9, 120) : (
        rd64(b9, 384) != 5 ? (0 - 1) : (
          let b10 = j_skip_all_ws(b9) in
          rd64(b10, 112) != ln ? (0 - 1) : 0
        )
      )
    )
  );

// --- File reading ---
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 32) != 0) ? b : (
    let tot = rd64(b, 16) in
    tot >= 4194304 ? (
      let r = sys_read(rd64(b, 8), b + 524288 + 4194304, 1) in
      r == -4 ? b : r > 0 ? wr64(b, 32, 0 - 10) : wr64(b, 24, 1)
    ) : (
      let r = sys_read(rd64(b, 8), b + 524288 + tot, 4194304 - tot) in
      r == -4 ? b : r < 0 ? wr64(b, 32, 0 - 11) :
      r == 0 ? wr64(b, 24, 1) : wr64(b, 16, tot + r)
    )
  );

// --- Directory scan of /opt ---
effect(mmap)
fn dent_step(b:int, _i:int) -> int =
  (rd64(b, 48) != 0 || rd64(b, 80) >= rd64(b, 88)) ? b : (
    let off = rd64(b, 80) in
    let nread = rd64(b, 88) in
    let reclen = rd16le(b, 32768 + off + 16) in
    (reclen < 20 || off + reclen > nread) ? wr64(b, 48, 2) : (
      let noff = 32768 + off + 19 in
      let b1 = is_target_prefix(b, noff) != 0 ? (
        let nd = rd64(b, 40) in
        let nlen = cstr_len(b, noff, 128) in
        (nd >= 128 || nlen >= 128) ? wr64(b, 48, 1) : (
          let b0 = cstr_copy(b, 16384 + nd * 128, noff, 128) in
          wr64(b0, 40, nd + 1)
        )
      ) : b in
      wr64(b1, 80, off + reclen)
    )
  );

effect(mmap, getdents64)
fn getdents_loop(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 48) != 0) ? b : (
    let nr = sys_getdents64(rd64(b, 8), b + 32768, 32768) in
    nr == -4 ? b : nr < 0 ? wr64(b, 48, 3) :
    nr == 0 ? wr64(b, 24, 1) : (
      let b1 = wr64(b, 80, 0) in
      let b2 = wr64(b1, 88, nr) in
      iterate(dent_step, 1024, b2)
    )
  );

// --- Insertion sort g_names[0..n_dirs-1] ---
effect(mmap)
fn sort_inner_step(b:int, _i:int) -> int =
  rd64(b, 240) != 0 ? b : (
    let j = rd64(b, 232) in
    j < 0 ? wr64(b, 240, 1) : (
      cstr_cmp(b, 16384 + j * 128, 9216) <= 0 ? wr64(b, 240, 1) : (
        let b1 = cstr_copy(b, 16384 + (j + 1) * 128, 16384 + j * 128, 128) in
        wr64(b1, 232, j - 1)
      )
    )
  );

effect(mmap)
fn sort_outer_step(b:int, i:int) -> int =
  let idx = i + 1 in
  let b1 = cstr_copy(b, 9216, 16384 + idx * 128, 128) in
  let b2 = wr64(b1, 232, idx - 1) in
  let b3 = wr64(b2, 240, 0) in
  let b4 = iterate(sort_inner_step, 128, b3) in
  let j = rd64(b4, 232) in
  cstr_copy(b4, 16384 + (j + 1) * 128, 9216, 128);

// --- Build path "/opt/<name>/current/RELEASE_MANIFEST.json" into 8448 ---
effect(mmap)
fn append_lit_step(b:int, i:int) -> int =
  let p = rd64(b, 248) in
  let _s = buf_set_byte(b, 8448 + p, buf_byte(b, rd64(b, 168) + i)) in
  _s != 999999999 ? wr64(b, 248, p + 1) : b;

effect(mmap)
fn append_lit(b:int, loff:int, llen:int) -> int =
  let b1 = wr64(b, 168, loff) in
  iterate(append_lit_step, llen, b1);

effect(mmap)
fn build_manifest_path(b:int, name_off:int) -> int =
  let b1 = wr64(b, 248, 0) in
  let b2 = append_lit(b1, 4416, 5) in
  let nlen = cstr_len(b2, name_off, 128) in
  let b3 = append_lit(b2, name_off, nlen) in
  let b4 = append_lit(b3, 4424, 30) in
  let _z = buf_set_byte(b4, 8448 + rd64(b4, 248), 0) in
  _z != 999999999 ? b4 : b4;

effect(mmap, write)
fn emit_fail_line(b:int, rc:int, plen:int) -> int =
  let b1 = w_lit(b, 2, 4496, 8) in
  let b2 = w_i64(b1, 2, rc) in
  let b3 = w_lit(b2, 2, 4512, 1) in
  let b4 = w_lit(b3, 2, 8448, plen) in
  w_lit(b4, 2, 4520, 1);

effect(mmap, openat, read, write, close)
fn check_one_dir(b:int, i:int) -> int =
  let b1 = build_manifest_path(b, 16384 + i * 128) in
  let plen = rd64(b1, 248) in
  let fd = sys_openat(0 - 100, b1 + 8448, 655360, 0) in
  (fd == -2 || fd == -20) ? b1 :
  fd < 0 ? (
    let b2 = emit_fail_line(b1, fd, plen) in
    wr64(b2, 64, rd64(b2, 64) + 1)
  ) : (
    let b2 = wr64(b1, 8, fd) in
    let b3 = wr64(b2, 16, 0) in
    let b4 = wr64(b3, 24, 0) in
    let b5 = wr64(b4, 32, 0) in
    let b6 = iterate(read_all_step, 4096, b5) in
    let _cl = sys_close(rd64(b6, 8)) in
    let b7 = _cl != 999999999 ? b6 : b6 in
    let rerr = rd64(b7, 32) in
    rerr != 0 ? (
      let b8 = emit_fail_line(b7, rerr, plen) in
      wr64(b8, 64, rd64(b8, 64) + 1)
    ) : (
      let fsz = rd64(b7, 16) in
      let vrc = validate_manifest_buf(b7, 524288, fsz) in
      vrc != 0 ? (
        let b8 = emit_fail_line(b7, vrc, plen) in
        wr64(b8, 64, rd64(b8, 64) + 1)
      ) : (
        let b8 = wr64(b7, 72, rd64(b7, 72) + fsz) in
        let b9 = wr64(b8, 56, rd64(b8, 56) + 1) in
        let b10 = w_lit(b9, 1, 4488, 3) in
        let b11 = w_u64(b10, 1, fsz) in
        let b12 = w_lit(b11, 1, 4512, 1) in
        let b13 = w_lit(b12, 1, 8448, plen) in
        w_lit(b13, 1, 4520, 1)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_selftest(b:int) -> int =
  validate_manifest_buf(b, 4624, 27) != 0 ? sys_exit(1) :
  validate_manifest_buf(b, 4656, 13) != (0 - 2) ? sys_exit(2) :
  validate_manifest_buf(b, 4672, 7) != (0 - 13) ? sys_exit(3) :
  validate_manifest_buf(b, 4624, 0) != (0 - 12) ? sys_exit(4) :
  exit_lit(b, 1, 4112, 42, 0);

effect(mmap, openat, getdents64, read, write, close, exit)
fn cmd_scan(b:int) -> int =
  let dfd = sys_openat(0 - 100, b + 4408, 720896, 0) in
  dfd < 0 ? exit_lit(b, 2, 4200, 40, 2) : (
    let b1 = wr64(b, 8, dfd) in
    let b2 = wr64(b1, 24, 0) in
    let b3 = wr64(b2, 40, 0) in
    let b4 = wr64(b3, 48, 0) in
    let b5 = iterate(getdents_loop, 256, b4) in
    let _cl = sys_close(rd64(b5, 8)) in
    let b6 = _cl != 999999999 ? b5 : b5 in
    let tr = rd64(b6, 48) in
    tr == 3 ? exit_lit(b6, 2, 4248, 42, 2) :
    tr == 2 ? sys_exit(2) :
    tr == 1 ? exit_lit(b6, 2, 4296, 50, 2) : (
      let nd = rd64(b6, 40) in
      let b7 = nd > 1 ? iterate(sort_outer_step, nd - 1, b6) : b6 in
      let b8 = wr64(b7, 56, 0) in
      let b9 = wr64(b8, 64, 0) in
      let b10 = wr64(b9, 72, 0) in
      let b11 = nd > 0 ? iterate(check_one_dir, nd, b10) : b10 in
      let ok = rd64(b11, 56) in let fl = rd64(b11, 64) in let tb = rd64(b11, 72) in
      (ok == 0 && fl == 0) ? exit_lit(b11, 2, 4352, 52, 2) : (
        let sfd = fl == 0 ? 1 : 2 in
        let b12 = fl == 0 ? w_lit(b11, sfd, 4536, 27) : w_lit(b11, sfd, 4568, 29) in
        let b13 = w_u64(b12, sfd, ok) in
        let b14 = w_lit(b13, sfd, 4600, 6) in
        let b15 = w_u64(b14, sfd, fl) in
        let b16 = w_lit(b15, sfd, 4608, 7) in
        let b17 = w_u64(b16, sfd, ok + fl) in
        let b18 = w_lit(b17, sfd, 4616, 7) in
        let b19 = w_u64(b18, sfd, tb) in
        exit_lit(b19, sfd, 4520, 1, fl == 0 ? 0 : 1)
      )
    )
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(8388608) in
  let b1 = init_all_lits(b0) in
  let argc = cli_argc() in
  argc == 2 ? (
    let b2 = copy_argv_z(b1, 1, 8192, 64) in
    streq_buf(b2, 8192, rd64(b2, 200), 4096, 10) != 0 ? cmd_selftest(b2) :
    exit_lit(b2, 2, 4160, 37, 8)
  ) : argc != 1 ? exit_lit(b1, 2, 4160, 37, 8) : cmd_scan(b1);
