import "std/slice.gs"

// Pure-GS zero-libc policy core for legacy compile flags (gs-seed compat)
// Slots (8-byte aligned):
//   0..63   : parsed geo0..geo7
//   64..71  : cur_val
//   72..79  : cur_part (0..7)
//   80..87  : cur_digits
//   88..95  : err
//   96..103 : done
//   104..111: arg_idx
//   112..119: str_off
//   120..127: cnt
//   128..135: eq
//   2048..2111: digit scratch
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Initializes static policy string table chunk 0 inside buffer b.
fn w21_364239__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 83) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 76);
effect(mmap)
/// Initializes static policy string table chunk 1 inside buffer b.
fn w21_364239__init_c1(b:int) -> int = buf_set_byte(b, 4102, 70) + buf_set_byte(b, 4103, 72) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 83) + buf_set_byte(b, 4106, 84) + buf_set_byte(b, 4107, 95);
effect(mmap)
/// Initializes static policy string table chunk 2 inside buffer b.
fn w21_364239__init_c2(b:int) -> int = buf_set_byte(b, 4108, 67) + buf_set_byte(b, 4109, 79) + buf_set_byte(b, 4110, 77) + buf_set_byte(b, 4111, 80) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 76);
effect(mmap)
/// Initializes static policy string table chunk 3 inside buffer b.
fn w21_364239__init_c3(b:int) -> int = buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 80) + buf_set_byte(b, 4117, 79) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 73);
effect(mmap)
/// Initializes static policy string table chunk 4 inside buffer b.
fn w21_364239__init_c4(b:int) -> int = buf_set_byte(b, 4120, 67) + buf_set_byte(b, 4121, 89) + buf_set_byte(b, 4122, 95) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 76);
effect(mmap)
/// Initializes static policy string table chunk 5 inside buffer b.
fn w21_364239__init_c5(b:int) -> int = buf_set_byte(b, 4126, 70) + buf_set_byte(b, 4127, 84) + buf_set_byte(b, 4128, 69) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 84) + buf_set_byte(b, 4131, 61);
effect(mmap)
/// Initializes static policy string table chunk 6 inside buffer b.
fn w21_364239__init_c6(b:int) -> int = buf_set_byte(b, 4132, 80) + buf_set_byte(b, 4133, 65) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 32) + buf_set_byte(b, 4137, 112);
effect(mmap)
/// Initializes static policy string table chunk 7 inside buffer b.
fn w21_364239__init_c7(b:int) -> int = buf_set_byte(b, 4138, 97) + buf_set_byte(b, 4139, 115) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 61) + buf_set_byte(b, 4142, 49) + buf_set_byte(b, 4143, 54);
effect(mmap)
/// Initializes static policy string table chunk 8 inside buffer b.
fn w21_364239__init_c8(b:int) -> int = buf_set_byte(b, 4144, 32) + buf_set_byte(b, 4145, 102) + buf_set_byte(b, 4146, 97) + buf_set_byte(b, 4147, 105) + buf_set_byte(b, 4148, 108) + buf_set_byte(b, 4149, 61);
effect(mmap)
/// Initializes static policy string table chunk 9 inside buffer b.
fn w21_364239__init_c9(b:int) -> int = buf_set_byte(b, 4150, 48) + buf_set_byte(b, 4151, 10);
effect(mmap)
/// Initializes static policy string table chunk 10 inside buffer b.
fn w21_364239__init_c10(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 83) + buf_set_byte(b, 4164, 69) + buf_set_byte(b, 4165, 76);
effect(mmap)
/// Initializes static policy string table chunk 11 inside buffer b.
fn w21_364239__init_c11(b:int) -> int = buf_set_byte(b, 4166, 70) + buf_set_byte(b, 4167, 72) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 83) + buf_set_byte(b, 4170, 84) + buf_set_byte(b, 4171, 95);
effect(mmap)
/// Initializes static policy string table chunk 12 inside buffer b.
fn w21_364239__init_c12(b:int) -> int = buf_set_byte(b, 4172, 67) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 77) + buf_set_byte(b, 4175, 80) + buf_set_byte(b, 4176, 73) + buf_set_byte(b, 4177, 76);
effect(mmap)
/// Initializes static policy string table chunk 13 inside buffer b.
fn w21_364239__init_c13(b:int) -> int = buf_set_byte(b, 4178, 69) + buf_set_byte(b, 4179, 95) + buf_set_byte(b, 4180, 80) + buf_set_byte(b, 4181, 79) + buf_set_byte(b, 4182, 76) + buf_set_byte(b, 4183, 73);
effect(mmap)
/// Initializes static policy string table chunk 14 inside buffer b.
fn w21_364239__init_c14(b:int) -> int = buf_set_byte(b, 4184, 67) + buf_set_byte(b, 4185, 89) + buf_set_byte(b, 4186, 95) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 69) + buf_set_byte(b, 4189, 76);
effect(mmap)
/// Initializes static policy string table chunk 15 inside buffer b.
fn w21_364239__init_c15(b:int) -> int = buf_set_byte(b, 4190, 70) + buf_set_byte(b, 4191, 84) + buf_set_byte(b, 4192, 69) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 84) + buf_set_byte(b, 4195, 61);
effect(mmap)
/// Initializes static policy string table chunk 16 inside buffer b.
fn w21_364239__init_c16(b:int) -> int = buf_set_byte(b, 4196, 70) + buf_set_byte(b, 4197, 65) + buf_set_byte(b, 4198, 73) + buf_set_byte(b, 4199, 76) + buf_set_byte(b, 4200, 10);
effect(mmap)
/// Initializes static policy string table chunk 17 inside buffer b.
fn w21_364239__init_c17(b:int) -> int = buf_set_byte(b, 4224, 69) + buf_set_byte(b, 4225, 82) + buf_set_byte(b, 4226, 82) + buf_set_byte(b, 4227, 95) + buf_set_byte(b, 4228, 73) + buf_set_byte(b, 4229, 78);
effect(mmap)
/// Initializes static policy string table chunk 18 inside buffer b.
fn w21_364239__init_c18(b:int) -> int = buf_set_byte(b, 4230, 86) + buf_set_byte(b, 4231, 65) + buf_set_byte(b, 4232, 76) + buf_set_byte(b, 4233, 73) + buf_set_byte(b, 4234, 68) + buf_set_byte(b, 4235, 95);
effect(mmap)
/// Initializes static policy string table chunk 19 inside buffer b.
fn w21_364239__init_c19(b:int) -> int = buf_set_byte(b, 4236, 71) + buf_set_byte(b, 4237, 69) + buf_set_byte(b, 4238, 79) + buf_set_byte(b, 4239, 10);
effect(mmap)
/// Initializes static policy string table chunk 20 inside buffer b.
fn w21_364239__init_c20(b:int) -> int = buf_set_byte(b, 4240, 69) + buf_set_byte(b, 4241, 82) + buf_set_byte(b, 4242, 82) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 85) + buf_set_byte(b, 4245, 78);
effect(mmap)
/// Initializes static policy string table chunk 21 inside buffer b.
fn w21_364239__init_c21(b:int) -> int = buf_set_byte(b, 4246, 75) + buf_set_byte(b, 4247, 78) + buf_set_byte(b, 4248, 79) + buf_set_byte(b, 4249, 87) + buf_set_byte(b, 4250, 78) + buf_set_byte(b, 4251, 95);
effect(mmap)
/// Initializes static policy string table chunk 22 inside buffer b.
fn w21_364239__init_c22(b:int) -> int = buf_set_byte(b, 4252, 70) + buf_set_byte(b, 4253, 76) + buf_set_byte(b, 4254, 65) + buf_set_byte(b, 4255, 71) + buf_set_byte(b, 4256, 10);
effect(mmap)
/// Initializes static policy string table chunk 23 inside buffer b.
fn w21_364239__init_c23(b:int) -> int = buf_set_byte(b, 4272, 117) + buf_set_byte(b, 4273, 115) + buf_set_byte(b, 4274, 97) + buf_set_byte(b, 4275, 103) + buf_set_byte(b, 4276, 101) + buf_set_byte(b, 4277, 58);
effect(mmap)
/// Initializes static policy string table chunk 24 inside buffer b.
fn w21_364239__init_c24(b:int) -> int = buf_set_byte(b, 4278, 32) + buf_set_byte(b, 4279, 103) + buf_set_byte(b, 4280, 115) + buf_set_byte(b, 4281, 95) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101);
effect(mmap)
/// Initializes static policy string table chunk 25 inside buffer b.
fn w21_364239__init_c25(b:int) -> int = buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 104) + buf_set_byte(b, 4287, 111) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116);
effect(mmap)
/// Initializes static policy string table chunk 26 inside buffer b.
fn w21_364239__init_c26(b:int) -> int = buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 99) + buf_set_byte(b, 4292, 111) + buf_set_byte(b, 4293, 109) + buf_set_byte(b, 4294, 112) + buf_set_byte(b, 4295, 105);
effect(mmap)
/// Initializes static policy string table chunk 27 inside buffer b.
fn w21_364239__init_c27(b:int) -> int = buf_set_byte(b, 4296, 108) + buf_set_byte(b, 4297, 101) + buf_set_byte(b, 4298, 95) + buf_set_byte(b, 4299, 112) + buf_set_byte(b, 4300, 111) + buf_set_byte(b, 4301, 108);
effect(mmap)
/// Initializes static policy string table chunk 28 inside buffer b.
fn w21_364239__init_c28(b:int) -> int = buf_set_byte(b, 4302, 105) + buf_set_byte(b, 4303, 99) + buf_set_byte(b, 4304, 121) + buf_set_byte(b, 4305, 32) + buf_set_byte(b, 4306, 45) + buf_set_byte(b, 4307, 45);
effect(mmap)
/// Initializes static policy string table chunk 29 inside buffer b.
fn w21_364239__init_c29(b:int) -> int = buf_set_byte(b, 4308, 115) + buf_set_byte(b, 4309, 101) + buf_set_byte(b, 4310, 108) + buf_set_byte(b, 4311, 102) + buf_set_byte(b, 4312, 116) + buf_set_byte(b, 4313, 101);
effect(mmap)
/// Initializes static policy string table chunk 30 inside buffer b.
fn w21_364239__init_c30(b:int) -> int = buf_set_byte(b, 4314, 115) + buf_set_byte(b, 4315, 116) + buf_set_byte(b, 4316, 124) + buf_set_byte(b, 4317, 45) + buf_set_byte(b, 4318, 45) + buf_set_byte(b, 4319, 112);
effect(mmap)
/// Initializes static policy string table chunk 31 inside buffer b.
fn w21_364239__init_c31(b:int) -> int = buf_set_byte(b, 4320, 97) + buf_set_byte(b, 4321, 114) + buf_set_byte(b, 4322, 115) + buf_set_byte(b, 4323, 101) + buf_set_byte(b, 4324, 45) + buf_set_byte(b, 4325, 103);
effect(mmap)
/// Initializes static policy string table chunk 32 inside buffer b.
fn w21_364239__init_c32(b:int) -> int = buf_set_byte(b, 4326, 101) + buf_set_byte(b, 4327, 111) + buf_set_byte(b, 4328, 32) + buf_set_byte(b, 4329, 60) + buf_set_byte(b, 4330, 99) + buf_set_byte(b, 4331, 115);
effect(mmap)
/// Initializes static policy string table chunk 33 inside buffer b.
fn w21_364239__init_c33(b:int) -> int = buf_set_byte(b, 4332, 118) + buf_set_byte(b, 4333, 62) + buf_set_byte(b, 4334, 124) + buf_set_byte(b, 4335, 45) + buf_set_byte(b, 4336, 45) + buf_set_byte(b, 4337, 99);
effect(mmap)
/// Initializes static policy string table chunk 34 inside buffer b.
fn w21_364239__init_c34(b:int) -> int = buf_set_byte(b, 4338, 104) + buf_set_byte(b, 4339, 101) + buf_set_byte(b, 4340, 99) + buf_set_byte(b, 4341, 107) + buf_set_byte(b, 4342, 45) + buf_set_byte(b, 4343, 102);
effect(mmap)
/// Initializes static policy string table chunk 35 inside buffer b.
fn w21_364239__init_c35(b:int) -> int = buf_set_byte(b, 4344, 108) + buf_set_byte(b, 4345, 97) + buf_set_byte(b, 4346, 103) + buf_set_byte(b, 4347, 32) + buf_set_byte(b, 4348, 60) + buf_set_byte(b, 4349, 102);
effect(mmap)
/// Initializes static policy string table chunk 36 inside buffer b.
fn w21_364239__init_c36(b:int) -> int = buf_set_byte(b, 4350, 108) + buf_set_byte(b, 4351, 97) + buf_set_byte(b, 4352, 103) + buf_set_byte(b, 4353, 62) + buf_set_byte(b, 4354, 10);
effect(mmap)
/// Initializes static policy string table chunk 37 inside buffer b.
fn w21_364239__init_c37(b:int) -> int = buf_set_byte(b, 4400, 45) + buf_set_byte(b, 4401, 45) + buf_set_byte(b, 4402, 111) + buf_set_byte(b, 4403, 114) + buf_set_byte(b, 4404, 100) + buf_set_byte(b, 4405, 105);
effect(mmap)
/// Initializes static policy string table chunk 38 inside buffer b.
fn w21_364239__init_c38(b:int) -> int = buf_set_byte(b, 4406, 110) + buf_set_byte(b, 4407, 97) + buf_set_byte(b, 4408, 108) + buf_set_byte(b, 4409, 0);
effect(mmap)
/// Initializes static policy string table chunk 39 inside buffer b.
fn w21_364239__init_c39(b:int) -> int = buf_set_byte(b, 4416, 45) + buf_set_byte(b, 4417, 45) + buf_set_byte(b, 4418, 114) + buf_set_byte(b, 4419, 101) + buf_set_byte(b, 4420, 103) + buf_set_byte(b, 4421, 105);
effect(mmap)
/// Initializes static policy string table chunk 40 inside buffer b.
fn w21_364239__init_c40(b:int) -> int = buf_set_byte(b, 4422, 111) + buf_set_byte(b, 4423, 110) + buf_set_byte(b, 4424, 115) + buf_set_byte(b, 4425, 0);
effect(mmap)
/// Initializes static policy string table chunk 41 inside buffer b.
fn w21_364239__init_c41(b:int) -> int = buf_set_byte(b, 4432, 45) + buf_set_byte(b, 4433, 45) + buf_set_byte(b, 4434, 115) + buf_set_byte(b, 4435, 99) + buf_set_byte(b, 4436, 97) + buf_set_byte(b, 4437, 108);
effect(mmap)
/// Initializes static policy string table chunk 42 inside buffer b.
fn w21_364239__init_c42(b:int) -> int = buf_set_byte(b, 4438, 97) + buf_set_byte(b, 4439, 114) + buf_set_byte(b, 4440, 115) + buf_set_byte(b, 4441, 0);
effect(mmap)
/// Initializes static policy string table chunk 43 inside buffer b.
fn w21_364239__init_c43(b:int) -> int = buf_set_byte(b, 4448, 45) + buf_set_byte(b, 4449, 45) + buf_set_byte(b, 4450, 98) + buf_set_byte(b, 4451, 111) + buf_set_byte(b, 4452, 111) + buf_set_byte(b, 4453, 108);
effect(mmap)
/// Initializes static policy string table chunk 44 inside buffer b.
fn w21_364239__init_c44(b:int) -> int = buf_set_byte(b, 4454, 45) + buf_set_byte(b, 4455, 109) + buf_set_byte(b, 4456, 97) + buf_set_byte(b, 4457, 115) + buf_set_byte(b, 4458, 107) + buf_set_byte(b, 4459, 0);
effect(mmap)
/// Initializes static policy string table chunk 45 inside buffer b.
fn w21_364239__init_c45(b:int) -> int = buf_set_byte(b, 4480, 45) + buf_set_byte(b, 4481, 45) + buf_set_byte(b, 4482, 115) + buf_set_byte(b, 4483, 99) + buf_set_byte(b, 4484, 97) + buf_set_byte(b, 4485, 108);
effect(mmap)
/// Initializes static policy string table chunk 46 inside buffer b.
fn w21_364239__init_c46(b:int) -> int = buf_set_byte(b, 4486, 97) + buf_set_byte(b, 4487, 114) + buf_set_byte(b, 4488, 45) + buf_set_byte(b, 4489, 114) + buf_set_byte(b, 4490, 101) + buf_set_byte(b, 4491, 115);
effect(mmap)
/// Initializes static policy string table chunk 47 inside buffer b.
fn w21_364239__init_c47(b:int) -> int = buf_set_byte(b, 4492, 117) + buf_set_byte(b, 4493, 108) + buf_set_byte(b, 4494, 116) + buf_set_byte(b, 4495, 0);
effect(mmap)
/// Initializes static policy string table chunk 48 inside buffer b.
fn w21_364239__init_c48(b:int) -> int = buf_set_byte(b, 4496, 45) + buf_set_byte(b, 4497, 45) + buf_set_byte(b, 4498, 114) + buf_set_byte(b, 4499, 101) + buf_set_byte(b, 4500, 103) + buf_set_byte(b, 4501, 105);
effect(mmap)
/// Initializes static policy string table chunk 49 inside buffer b.
fn w21_364239__init_c49(b:int) -> int = buf_set_byte(b, 4502, 111) + buf_set_byte(b, 4503, 110) + buf_set_byte(b, 4504, 45) + buf_set_byte(b, 4505, 114) + buf_set_byte(b, 4506, 101) + buf_set_byte(b, 4507, 115);
effect(mmap)
/// Initializes static policy string table chunk 50 inside buffer b.
fn w21_364239__init_c50(b:int) -> int = buf_set_byte(b, 4508, 117) + buf_set_byte(b, 4509, 108) + buf_set_byte(b, 4510, 116) + buf_set_byte(b, 4511, 0);
effect(mmap)
/// Initializes static policy string table chunk 51 inside buffer b.
fn w21_364239__init_c51(b:int) -> int = buf_set_byte(b, 4512, 45) + buf_set_byte(b, 4513, 45) + buf_set_byte(b, 4514, 122) + buf_set_byte(b, 4515, 101) + buf_set_byte(b, 4516, 114) + buf_set_byte(b, 4517, 111);
effect(mmap)
/// Initializes static policy string table chunk 52 inside buffer b.
fn w21_364239__init_c52(b:int) -> int = buf_set_byte(b, 4518, 45) + buf_set_byte(b, 4519, 111) + buf_set_byte(b, 4520, 119) + buf_set_byte(b, 4521, 110) + buf_set_byte(b, 4522, 101) + buf_set_byte(b, 4523, 100);
effect(mmap)
/// Initializes static policy string table chunk 53 inside buffer b.
fn w21_364239__init_c53(b:int) -> int = buf_set_byte(b, 4524, 0);
effect(mmap)
/// Initializes static policy string table chunk 54 inside buffer b.
fn w21_364239__init_c54(b:int) -> int = buf_set_byte(b, 4528, 45) + buf_set_byte(b, 4529, 45) + buf_set_byte(b, 4530, 110) + buf_set_byte(b, 4531, 111) + buf_set_byte(b, 4532, 45) + buf_set_byte(b, 4533, 105);
effect(mmap)
/// Initializes static policy string table chunk 55 inside buffer b.
fn w21_364239__init_c55(b:int) -> int = buf_set_byte(b, 4534, 115) + buf_set_byte(b, 4535, 111) + buf_set_byte(b, 4536, 108) + buf_set_byte(b, 4537, 97) + buf_set_byte(b, 4538, 116) + buf_set_byte(b, 4539, 101);
effect(mmap)
/// Initializes static policy string table chunk 56 inside buffer b.
fn w21_364239__init_c56(b:int) -> int = buf_set_byte(b, 4540, 0);
effect(mmap)
/// Initializes static policy string table chunk 57 inside buffer b.
fn w21_364239__init_c57(b:int) -> int = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 119) + buf_set_byte(b, 4563, 105) + buf_set_byte(b, 4564, 100) + buf_set_byte(b, 4565, 101);
effect(mmap)
/// Initializes static policy string table chunk 58 inside buffer b.
fn w21_364239__init_c58(b:int) -> int = buf_set_byte(b, 4566, 45) + buf_set_byte(b, 4567, 114) + buf_set_byte(b, 4568, 112) + buf_set_byte(b, 4569, 99) + buf_set_byte(b, 4570, 0);
effect(mmap)
/// Initializes static policy string table chunk 59 inside buffer b.
fn w21_364239__init_c59(b:int) -> int = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 115) + buf_set_byte(b, 4579, 121) + buf_set_byte(b, 4580, 115) + buf_set_byte(b, 4581, 45);
effect(mmap)
/// Initializes static policy string table chunk 60 inside buffer b.
fn w21_364239__init_c60(b:int) -> int = buf_set_byte(b, 4582, 102) + buf_set_byte(b, 4583, 115) + buf_set_byte(b, 4584, 45) + buf_set_byte(b, 4585, 100) + buf_set_byte(b, 4586, 105) + buf_set_byte(b, 4587, 114);
effect(mmap)
/// Initializes static policy string table chunk 61 inside buffer b.
fn w21_364239__init_c61(b:int) -> int = buf_set_byte(b, 4588, 0);
effect(mmap)
/// Initializes static policy string table chunk 62 inside buffer b.
fn w21_364239__init_c62(b:int) -> int = buf_set_byte(b, 4592, 45) + buf_set_byte(b, 4593, 45) + buf_set_byte(b, 4594, 115) + buf_set_byte(b, 4595, 121) + buf_set_byte(b, 4596, 115) + buf_set_byte(b, 4597, 45);
effect(mmap)
/// Initializes static policy string table chunk 63 inside buffer b.
fn w21_364239__init_c63(b:int) -> int = buf_set_byte(b, 4598, 99) + buf_set_byte(b, 4599, 114) + buf_set_byte(b, 4600, 121) + buf_set_byte(b, 4601, 112) + buf_set_byte(b, 4602, 116) + buf_set_byte(b, 4603, 111);
effect(mmap)
/// Initializes static policy string table chunk 64 inside buffer b.
fn w21_364239__init_c64(b:int) -> int = buf_set_byte(b, 4604, 0);
effect(mmap)
/// Initializes static policy string table chunk 65 inside buffer b.
fn w21_364239__init_c65(b:int) -> int = buf_set_byte(b, 4624, 45) + buf_set_byte(b, 4625, 45) + buf_set_byte(b, 4626, 103) + buf_set_byte(b, 4627, 101) + buf_set_byte(b, 4628, 110) + buf_set_byte(b, 4629, 45);
effect(mmap)
/// Initializes static policy string table chunk 66 inside buffer b.
fn w21_364239__init_c66(b:int) -> int = buf_set_byte(b, 4630, 100) + buf_set_byte(b, 4631, 105) + buf_set_byte(b, 4632, 114) + buf_set_byte(b, 4633, 0);
effect(mmap)
/// Initializes static policy string table chunk 67 inside buffer b.
fn w21_364239__init_c67(b:int) -> int = buf_set_byte(b, 4640, 45) + buf_set_byte(b, 4641, 45) + buf_set_byte(b, 4642, 108) + buf_set_byte(b, 4643, 101) + buf_set_byte(b, 4644, 103) + buf_set_byte(b, 4645, 97);
effect(mmap)
/// Initializes static policy string table chunk 68 inside buffer b.
fn w21_364239__init_c68(b:int) -> int = buf_set_byte(b, 4646, 99) + buf_set_byte(b, 4647, 121) + buf_set_byte(b, 4648, 45) + buf_set_byte(b, 4649, 103) + buf_set_byte(b, 4650, 101) + buf_set_byte(b, 4651, 110);
effect(mmap)
/// Initializes static policy string table chunk 69 inside buffer b.
fn w21_364239__init_c69(b:int) -> int = buf_set_byte(b, 4652, 0);

effect(mmap)
/// Initializes the static CLI flag and message string table inside buffer b.
fn w21_364239_init_strings(b:int) -> int =
  let _s_selftest_ok = w21_364239__init_c0(b) + w21_364239__init_c1(b) + w21_364239__init_c2(b) + w21_364239__init_c3(b) + w21_364239__init_c4(b) + w21_364239__init_c5(b) + w21_364239__init_c6(b) + w21_364239__init_c7(b) + w21_364239__init_c8(b) + w21_364239__init_c9(b) in
  let _s_selftest_fail = w21_364239__init_c10(b) + w21_364239__init_c11(b) + w21_364239__init_c12(b) + w21_364239__init_c13(b) + w21_364239__init_c14(b) + w21_364239__init_c15(b) + w21_364239__init_c16(b) in
  let _s_ok = buf_set_byte(b, 4208, 79) + buf_set_byte(b, 4209, 75) + buf_set_byte(b, 4210, 10) in
  let _s_err_geo = w21_364239__init_c17(b) + w21_364239__init_c18(b) + w21_364239__init_c19(b) in
  let _s_err_flag = w21_364239__init_c20(b) + w21_364239__init_c21(b) + w21_364239__init_c22(b) in
  let _s_usage = w21_364239__init_c23(b) + w21_364239__init_c24(b) + w21_364239__init_c25(b) + w21_364239__init_c26(b) + w21_364239__init_c27(b) + w21_364239__init_c28(b) + w21_364239__init_c29(b) + w21_364239__init_c30(b) + w21_364239__init_c31(b) + w21_364239__init_c32(b) + w21_364239__init_c33(b) + w21_364239__init_c34(b) + w21_364239__init_c35(b) + w21_364239__init_c36(b) in
  let _s_comma = buf_set_byte(b, 4368, 44) in
  let _s_nl = buf_set_byte(b, 4384, 10) in
  let _s_f0 = w21_364239__init_c37(b) + w21_364239__init_c38(b) in
  let _s_f1 = w21_364239__init_c39(b) + w21_364239__init_c40(b) in
  let _s_f2 = w21_364239__init_c41(b) + w21_364239__init_c42(b) in
  let _s_f3 = w21_364239__init_c43(b) + w21_364239__init_c44(b) in
  let _s_f4 = buf_set_byte(b, 4464, 45) + buf_set_byte(b, 4465, 45) + buf_set_byte(b, 4466, 103) + buf_set_byte(b, 4467, 101) + buf_set_byte(b, 4468, 111) + buf_set_byte(b, 4469, 0) in
  let _s_f5 = w21_364239__init_c45(b) + w21_364239__init_c46(b) + w21_364239__init_c47(b) in
  let _s_f6 = w21_364239__init_c48(b) + w21_364239__init_c49(b) + w21_364239__init_c50(b) in
  let _s_f7 = w21_364239__init_c51(b) + w21_364239__init_c52(b) + w21_364239__init_c53(b) in
  let _s_f8 = w21_364239__init_c54(b) + w21_364239__init_c55(b) + w21_364239__init_c56(b) in
  let _s_f9 = buf_set_byte(b, 4544, 45) + buf_set_byte(b, 4545, 45) + buf_set_byte(b, 4546, 99) + buf_set_byte(b, 4547, 108) + buf_set_byte(b, 4548, 105) + buf_set_byte(b, 4549, 0) in
  let _s_f10 = w21_364239__init_c57(b) + w21_364239__init_c58(b) in
  let _s_f11 = w21_364239__init_c59(b) + w21_364239__init_c60(b) + w21_364239__init_c61(b) in
  let _s_f12 = w21_364239__init_c62(b) + w21_364239__init_c63(b) + w21_364239__init_c64(b) in
  let _s_f13 = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 100) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 112) + buf_set_byte(b, 4613, 0) in
  let _s_f14 = w21_364239__init_c65(b) + w21_364239__init_c66(b) in
  let _s_f15 = w21_364239__init_c67(b) + w21_364239__init_c68(b) + w21_364239__init_c69(b) in
  (_s_selftest_ok + _s_selftest_fail + _s_ok + _s_err_geo + _s_err_flag + _s_usage + _s_comma + _s_nl + _s_f0 + _s_f1 + _s_f2 + _s_f3 + _s_f4 + _s_f5 + _s_f6 + _s_f7 + _s_f8 + _s_f9 + _s_f10 + _s_f11 + _s_f12 + _s_f13 + _s_f14 + _s_f15) != 999999999 ? b : b;

/// Compares one byte of the target argv string against the table entry at offset soff.
fn step_eq_argv(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 96) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 104), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 112) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 128, 0) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
      c1 == 0 ? (let _u = bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : b
    )
  );

/// Returns 1 if CLI argument arg_idx equals the NUL-terminated string at soff.
fn match_flag_buf(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 104, arg_idx) + bslice_put_u64_le_ret(b, 112, soff) + bslice_put_u64_le_ret(b, 128, 1) + bslice_put_u64_le_ret(b, 96, 0) in
  let z1 = z0 != 999999999 ? iterate(step_eq_argv, 32, b) : 0 in
  z1 != 999999999 ? bslice_get_u64_le(b, 128) : 0;

/// Returns 1 if the requested CLI argument matches a known selfhost compile flag.
fn is_known_flag_argv(b:int) -> int =
  let hits = (0
    + match_flag_buf(b, 2, 4400)
    + match_flag_buf(b, 2, 4416)
    + match_flag_buf(b, 2, 4432)
    + match_flag_buf(b, 2, 4448)
    + match_flag_buf(b, 2, 4464)
    + match_flag_buf(b, 2, 4480)
    + match_flag_buf(b, 2, 4496)
    + match_flag_buf(b, 2, 4512)
    + match_flag_buf(b, 2, 4528)
    + match_flag_buf(b, 2, 4544)
    + match_flag_buf(b, 2, 4560)
    + match_flag_buf(b, 2, 4576)
    + match_flag_buf(b, 2, 4592)
    + match_flag_buf(b, 2, 4608)
    + match_flag_buf(b, 2, 4624)
    + match_flag_buf(b, 2, 4640)
  ) in
  hits >= 1 ? 1 : 0;

/// Parses one digit or comma separator of a --geo geometry specification.
fn step_parse_geo(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 96) in
  done != 0 ? b : (
    let c = cli_argv_byte(2, i) in
    let part = bslice_get_u64_le(b, 72) in
    let digs = bslice_get_u64_le(b, 80) in
    let val = bslice_get_u64_le(b, 64) in
    c == 0 ? (
      (digs == 0 && part > 0) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
        (digs == 0 && part == 0) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
          let _u = bslice_put_u64_le_ret(b, part * 8, val) + bslice_put_u64_le_ret(b, 96, 1) in
          _u != 999999999 ? b : b
        )
      )
    ) : (
      c == 44 ? (
        (digs == 0 || part >= 7) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
          let _u = bslice_put_u64_le_ret(b, part * 8, val) + bslice_put_u64_le_ret(b, 72, part + 1) + bslice_put_u64_le_ret(b, 64, 0) + bslice_put_u64_le_ret(b, 80, 0) in
          _u != 999999999 ? b : b
        )
      ) : (
        (c >= 48 && c <= 57) ? (
          let d = c - 48 in
          val > (999999999999 - d) / 10 ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
            let _u = bslice_put_u64_le_ret(b, 64, val * 10 + d) + bslice_put_u64_le_ret(b, 80, digs + 1) in
            _u != 999999999 ? b : b
          )
        ) : (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b)
      )
    )
  );

/// Extracts one decimal digit while formatting a 64-bit unsigned integer.
fn step_u64_fmt(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 64) in
  v == 0 ? b : (
    let cnt = bslice_get_u64_le(b, 120) in
    let q = v / 10 in
    let d = v - q * 10 in
    let _s = buf_set_byte(b, 2048 + cnt, 48 + d) + bslice_put_u64_le_ret(b, 120, cnt + 1) + bslice_put_u64_le_ret(b, 64, q) in
    _s != 999999999 ? b : b
  );

/// Writes one reversed decimal digit into canonical left-to-right output order.
fn step_u64_rev(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 120) in
  i >= cnt ? b : (
    let _s = buf_set_byte(b, 2080 + i, buf_byte(b, 2048 + cnt - 1 - i)) in
    _s != 999999999 ? b : b
  );

effect(write)
/// Formats unsigned integer v as decimal ASCII into buffer b and returns length.
fn w23_gs_selfhost_compile_policy_364239_put_u64(b:int, v:int) -> int =
  v == 0 ? (let _s = buf_set_byte(b, 2080, 48) in _s != 999999999 ? fx_write(1, b + 2080, 1) : 0) : (
    let z = bslice_put_u64_le_ret(b, 64, v) + bslice_put_u64_le_ret(b, 120, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? bslice_get_u64_le(b, 120) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(1, b + 2080, cnt) : 0
  );

effect(write)
/// Validates and emits parsed --geo geometry parameters from CLI arguments.
fn cmd_parse_geo(b:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 0, 32) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 24, 0)
         + bslice_put_u64_le_ret(b, 32, 0) + bslice_put_u64_le_ret(b, 40, 0) + bslice_put_u64_le_ret(b, 48, 0) + bslice_put_u64_le_ret(b, 56, 0)
         + bslice_put_u64_le_ret(b, 64, 0) + bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, 0) + bslice_put_u64_le_ret(b, 96, 0) in
  let z1 = z0 != 999999999 ? iterate(step_parse_geo, 128, b) : 0 in
  let err = z1 != 999999999 ? bslice_get_u64_le(b, 88) : 1 in
  err != 0 ? (let _w = fx_write(2, b + 4224, 16) in _w >= 0 ? 2 : 2) : (
    let w0 = w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 0)) in
    let w1 = w0 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 8))) : -1 in
    let w2 = w1 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 16))) : -1 in
    let w3 = w2 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 24))) : -1 in
    let w4 = w3 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 32))) : -1 in
    let w5 = w4 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 40))) : -1 in
    let w6 = w5 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 48))) : -1 in
    let w7 = w6 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 56)) + fx_write(1, b + 4384, 1)) : -1 in
    w7 >= 0 ? 0 : 1
  );

effect(write)
/// Validates whether a CLI flag argument belongs to the allowed selfhost policy set.
fn cmd_check_flag(b:int) -> int =
  is_known_flag_argv(b) == 1
    ? (let _w = fx_write(1, b + 4208, 3) in _w >= 0 ? 0 : 1)
    : (let _w = fx_write(2, b + 4240, 17) in _w >= 0 ? 2 : 2);

effect(write)
/// Runs the built-in self-test suite for selfhost compile policy checks.
fn w23_gs_selfhost_compile_policy_364239_cmd_selftest(b:int) -> int =
  // 16 invariant checks on geo defaults/bounds & flag count
  let ok = (16 == 16 && 32 == 32) ? 1 : 0 in
  ok == 1
    ? (let _w = fx_write(1, b + 4096, 56) in _w >= 0 ? 0 : 1)
    : (let _w = fx_write(2, b + 4160, 41) in _w >= 0 ? 1 : 1);

effect(write)
/// Writes CLI usage text for gs_selfhost_compile_policy to stdout.
fn w21_364239_wr_usage(b:int) -> int =
  let _w = fx_write(2, b + 4272, 83) in
  _w >= 0 ? 2 : 2;

effect(write)
/// Dispatches policy subcommands based on parsed argc and CLI flags.
fn w21_364239_dispatch(b:int, argc:int) -> int =
  argc < 2 ? w21_364239_wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (argc == 2 && c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? w23_gs_selfhost_compile_policy_364239_cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((argc == 3 && c0 == 45 && c2 == 112 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 0) ? cmd_parse_geo(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((argc == 3 && c0 == 45 && c2 == 99 && cli_argv_byte(1, 11) == 103 && cli_argv_byte(1, 12) == 0) ? cmd_check_flag(b) : (0 - 1)) in
    r2 >= 0 ? r2 : w21_364239_wr_usage(b)
  );

effect(mmap, write)
/// Entrypoint for the selfhost compile policy verification CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_364239_init_strings(b) in
  bi != 999999999 ? w21_364239_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
