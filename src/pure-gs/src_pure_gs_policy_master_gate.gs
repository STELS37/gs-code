// Pure-GS zero-libc master gate aggregating all 13 src/pure-gs/ policy cores (28/28 non-monolith src/*.mjs)
effect(write)
/// Implements w22 src pure gs policy master gate 26a29f fx write.
fn w22_src_pure_gs_policy_master_gate_26a29f_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Implements w21 26a29f step parse nn.
fn w21_26a29f_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

/// Implements w21 26a29f parse nn.
fn w21_26a29f_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_26a29f_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Implements w21 26a29f step cmp str.
fn w21_26a29f_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Implements w21 26a29f eq arg.
fn w21_26a29f_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_26a29f_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Implements w21 26a29f emit str.
fn w21_26a29f_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_src_pure_gs_policy_master_gate_26a29f_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
/// Implements w21 26a29f init c0.
fn w21_26a29f__init_c0(b:int) -> int = buf_set_byte(b, 4096, 83) + buf_set_byte(b, 4097, 82) + buf_set_byte(b, 4098, 67) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 85);
effect(mmap)
/// Implements w21 26a29f init c1.
fn w21_26a29f__init_c1(b:int) -> int = buf_set_byte(b, 4102, 82) + buf_set_byte(b, 4103, 69) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 71) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95);
effect(mmap)
/// Implements w21 26a29f init c2.
fn w21_26a29f__init_c2(b:int) -> int = buf_set_byte(b, 4108, 80) + buf_set_byte(b, 4109, 79) + buf_set_byte(b, 4110, 76) + buf_set_byte(b, 4111, 73) + buf_set_byte(b, 4112, 67) + buf_set_byte(b, 4113, 89);
effect(mmap)
/// Implements w21 26a29f init c3.
fn w21_26a29f__init_c3(b:int) -> int = buf_set_byte(b, 4114, 95) + buf_set_byte(b, 4115, 77) + buf_set_byte(b, 4116, 65) + buf_set_byte(b, 4117, 83) + buf_set_byte(b, 4118, 84) + buf_set_byte(b, 4119, 69);
effect(mmap)
/// Implements w21 26a29f init c4.
fn w21_26a29f__init_c4(b:int) -> int = buf_set_byte(b, 4120, 82) + buf_set_byte(b, 4121, 95) + buf_set_byte(b, 4122, 71) + buf_set_byte(b, 4123, 65) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 69);
effect(mmap)
/// Implements w21 26a29f init c5.
fn w21_26a29f__init_c5(b:int) -> int = buf_set_byte(b, 4126, 95) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 69) + buf_set_byte(b, 4129, 76) + buf_set_byte(b, 4130, 70) + buf_set_byte(b, 4131, 84);
effect(mmap)
/// Implements w21 26a29f init c6.
fn w21_26a29f__init_c6(b:int) -> int = buf_set_byte(b, 4132, 69) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 84) + buf_set_byte(b, 4135, 61) + buf_set_byte(b, 4136, 80) + buf_set_byte(b, 4137, 65);
effect(mmap)
/// Implements w21 26a29f init c7.
fn w21_26a29f__init_c7(b:int) -> int = buf_set_byte(b, 4138, 83) + buf_set_byte(b, 4139, 83) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 112) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 115);
effect(mmap)
/// Implements w21 26a29f init c8.
fn w21_26a29f__init_c8(b:int) -> int = buf_set_byte(b, 4144, 115) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 49) + buf_set_byte(b, 4147, 52) + buf_set_byte(b, 4148, 32) + buf_set_byte(b, 4149, 102);
effect(mmap)
/// Implements w21 26a29f init c9.
fn w21_26a29f__init_c9(b:int) -> int = buf_set_byte(b, 4150, 97) + buf_set_byte(b, 4151, 105) + buf_set_byte(b, 4152, 108) + buf_set_byte(b, 4153, 61) + buf_set_byte(b, 4154, 48) + buf_set_byte(b, 4155, 10);
effect(mmap)
/// Implements w21 26a29f init c10.
fn w21_26a29f__init_c10(b:int) -> int = buf_set_byte(b, 4168, 83) + buf_set_byte(b, 4169, 82) + buf_set_byte(b, 4170, 67) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 85);
effect(mmap)
/// Implements w21 26a29f init c11.
fn w21_26a29f__init_c11(b:int) -> int = buf_set_byte(b, 4174, 82) + buf_set_byte(b, 4175, 69) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 71) + buf_set_byte(b, 4178, 83) + buf_set_byte(b, 4179, 95);
effect(mmap)
/// Implements w21 26a29f init c12.
fn w21_26a29f__init_c12(b:int) -> int = buf_set_byte(b, 4180, 80) + buf_set_byte(b, 4181, 79) + buf_set_byte(b, 4182, 76) + buf_set_byte(b, 4183, 73) + buf_set_byte(b, 4184, 67) + buf_set_byte(b, 4185, 89);
effect(mmap)
/// Implements w21 26a29f init c13.
fn w21_26a29f__init_c13(b:int) -> int = buf_set_byte(b, 4186, 95) + buf_set_byte(b, 4187, 77) + buf_set_byte(b, 4188, 65) + buf_set_byte(b, 4189, 83) + buf_set_byte(b, 4190, 84) + buf_set_byte(b, 4191, 69);
effect(mmap)
/// Implements w21 26a29f init c14.
fn w21_26a29f__init_c14(b:int) -> int = buf_set_byte(b, 4192, 82) + buf_set_byte(b, 4193, 95) + buf_set_byte(b, 4194, 71) + buf_set_byte(b, 4195, 65) + buf_set_byte(b, 4196, 84) + buf_set_byte(b, 4197, 69);
effect(mmap)
/// Implements w21 26a29f init c15.
fn w21_26a29f__init_c15(b:int) -> int = buf_set_byte(b, 4198, 61) + buf_set_byte(b, 4199, 80) + buf_set_byte(b, 4200, 65) + buf_set_byte(b, 4201, 83) + buf_set_byte(b, 4202, 83) + buf_set_byte(b, 4203, 32);
effect(mmap)
/// Implements w21 26a29f init c16.
fn w21_26a29f__init_c16(b:int) -> int = buf_set_byte(b, 4204, 99) + buf_set_byte(b, 4205, 111) + buf_set_byte(b, 4206, 114) + buf_set_byte(b, 4207, 101) + buf_set_byte(b, 4208, 115) + buf_set_byte(b, 4209, 61);
effect(mmap)
/// Implements w21 26a29f init c17.
fn w21_26a29f__init_c17(b:int) -> int = buf_set_byte(b, 4210, 49) + buf_set_byte(b, 4211, 51) + buf_set_byte(b, 4212, 47) + buf_set_byte(b, 4213, 49) + buf_set_byte(b, 4214, 51) + buf_set_byte(b, 4215, 32);
effect(mmap)
/// Implements w21 26a29f init c18.
fn w21_26a29f__init_c18(b:int) -> int = buf_set_byte(b, 4216, 109) + buf_set_byte(b, 4217, 97) + buf_set_byte(b, 4218, 115) + buf_set_byte(b, 4219, 107) + buf_set_byte(b, 4220, 61) + buf_set_byte(b, 4221, 56);
effect(mmap)
/// Implements w21 26a29f init c19.
fn w21_26a29f__init_c19(b:int) -> int = buf_set_byte(b, 4222, 49) + buf_set_byte(b, 4223, 57) + buf_set_byte(b, 4224, 49) + buf_set_byte(b, 4225, 32) + buf_set_byte(b, 4226, 117) + buf_set_byte(b, 4227, 110);
effect(mmap)
/// Implements w21 26a29f init c20.
fn w21_26a29f__init_c20(b:int) -> int = buf_set_byte(b, 4228, 105) + buf_set_byte(b, 4229, 113) + buf_set_byte(b, 4230, 61) + buf_set_byte(b, 4231, 49) + buf_set_byte(b, 4232, 51) + buf_set_byte(b, 4233, 10);
effect(mmap)
/// Implements w21 26a29f init c21.
fn w21_26a29f__init_c21(b:int) -> int = buf_set_byte(b, 4240, 83) + buf_set_byte(b, 4241, 82) + buf_set_byte(b, 4242, 67) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 80) + buf_set_byte(b, 4245, 85);
effect(mmap)
/// Implements w21 26a29f init c22.
fn w21_26a29f__init_c22(b:int) -> int = buf_set_byte(b, 4246, 82) + buf_set_byte(b, 4247, 69) + buf_set_byte(b, 4248, 95) + buf_set_byte(b, 4249, 71) + buf_set_byte(b, 4250, 83) + buf_set_byte(b, 4251, 95);
effect(mmap)
/// Implements w21 26a29f init c23.
fn w21_26a29f__init_c23(b:int) -> int = buf_set_byte(b, 4252, 80) + buf_set_byte(b, 4253, 79) + buf_set_byte(b, 4254, 76) + buf_set_byte(b, 4255, 73) + buf_set_byte(b, 4256, 67) + buf_set_byte(b, 4257, 89);
effect(mmap)
/// Implements w21 26a29f init c24.
fn w21_26a29f__init_c24(b:int) -> int = buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 77) + buf_set_byte(b, 4260, 65) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 84) + buf_set_byte(b, 4263, 69);
effect(mmap)
/// Implements w21 26a29f init c25.
fn w21_26a29f__init_c25(b:int) -> int = buf_set_byte(b, 4264, 82) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 71) + buf_set_byte(b, 4267, 65) + buf_set_byte(b, 4268, 84) + buf_set_byte(b, 4269, 69);
effect(mmap)
/// Implements w21 26a29f init c26.
fn w21_26a29f__init_c26(b:int) -> int = buf_set_byte(b, 4270, 61) + buf_set_byte(b, 4271, 70) + buf_set_byte(b, 4272, 65) + buf_set_byte(b, 4273, 73) + buf_set_byte(b, 4274, 76) + buf_set_byte(b, 4275, 32);
effect(mmap)
/// Implements w21 26a29f init c27.
fn w21_26a29f__init_c27(b:int) -> int = buf_set_byte(b, 4276, 114) + buf_set_byte(b, 4277, 101) + buf_set_byte(b, 4278, 97) + buf_set_byte(b, 4279, 115) + buf_set_byte(b, 4280, 111) + buf_set_byte(b, 4281, 110);
effect(mmap)
/// Implements w21 26a29f init c28.
fn w21_26a29f__init_c28(b:int) -> int = buf_set_byte(b, 4282, 61) + buf_set_byte(b, 4283, 66) + buf_set_byte(b, 4284, 65) + buf_set_byte(b, 4285, 68) + buf_set_byte(b, 4286, 95) + buf_set_byte(b, 4287, 84);
effect(mmap)
/// Implements w21 26a29f init c29.
fn w21_26a29f__init_c29(b:int) -> int = buf_set_byte(b, 4288, 79) + buf_set_byte(b, 4289, 84) + buf_set_byte(b, 4290, 65) + buf_set_byte(b, 4291, 76) + buf_set_byte(b, 4292, 10);
effect(mmap)
/// Implements w21 26a29f init c30.
fn w21_26a29f__init_c30(b:int) -> int = buf_set_byte(b, 4296, 83) + buf_set_byte(b, 4297, 82) + buf_set_byte(b, 4298, 67) + buf_set_byte(b, 4299, 95) + buf_set_byte(b, 4300, 80) + buf_set_byte(b, 4301, 85);
effect(mmap)
/// Implements w21 26a29f init c31.
fn w21_26a29f__init_c31(b:int) -> int = buf_set_byte(b, 4302, 82) + buf_set_byte(b, 4303, 69) + buf_set_byte(b, 4304, 95) + buf_set_byte(b, 4305, 71) + buf_set_byte(b, 4306, 83) + buf_set_byte(b, 4307, 95);
effect(mmap)
/// Implements w21 26a29f init c32.
fn w21_26a29f__init_c32(b:int) -> int = buf_set_byte(b, 4308, 80) + buf_set_byte(b, 4309, 79) + buf_set_byte(b, 4310, 76) + buf_set_byte(b, 4311, 73) + buf_set_byte(b, 4312, 67) + buf_set_byte(b, 4313, 89);
effect(mmap)
/// Implements w21 26a29f init c33.
fn w21_26a29f__init_c33(b:int) -> int = buf_set_byte(b, 4314, 95) + buf_set_byte(b, 4315, 77) + buf_set_byte(b, 4316, 65) + buf_set_byte(b, 4317, 83) + buf_set_byte(b, 4318, 84) + buf_set_byte(b, 4319, 69);
effect(mmap)
/// Implements w21 26a29f init c34.
fn w21_26a29f__init_c34(b:int) -> int = buf_set_byte(b, 4320, 82) + buf_set_byte(b, 4321, 95) + buf_set_byte(b, 4322, 71) + buf_set_byte(b, 4323, 65) + buf_set_byte(b, 4324, 84) + buf_set_byte(b, 4325, 69);
effect(mmap)
/// Implements w21 26a29f init c35.
fn w21_26a29f__init_c35(b:int) -> int = buf_set_byte(b, 4326, 61) + buf_set_byte(b, 4327, 70) + buf_set_byte(b, 4328, 65) + buf_set_byte(b, 4329, 73) + buf_set_byte(b, 4330, 76) + buf_set_byte(b, 4331, 32);
effect(mmap)
/// Implements w21 26a29f init c36.
fn w21_26a29f__init_c36(b:int) -> int = buf_set_byte(b, 4332, 114) + buf_set_byte(b, 4333, 101) + buf_set_byte(b, 4334, 97) + buf_set_byte(b, 4335, 115) + buf_set_byte(b, 4336, 111) + buf_set_byte(b, 4337, 110);
effect(mmap)
/// Implements w21 26a29f init c37.
fn w21_26a29f__init_c37(b:int) -> int = buf_set_byte(b, 4338, 61) + buf_set_byte(b, 4339, 77) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 83) + buf_set_byte(b, 4342, 83) + buf_set_byte(b, 4343, 73);
effect(mmap)
/// Implements w21 26a29f init c38.
fn w21_26a29f__init_c38(b:int) -> int = buf_set_byte(b, 4344, 78) + buf_set_byte(b, 4345, 71) + buf_set_byte(b, 4346, 95) + buf_set_byte(b, 4347, 67) + buf_set_byte(b, 4348, 79) + buf_set_byte(b, 4349, 82);
effect(mmap)
/// Implements w21 26a29f init c39.
fn w21_26a29f__init_c39(b:int) -> int = buf_set_byte(b, 4350, 69) + buf_set_byte(b, 4351, 95) + buf_set_byte(b, 4352, 66) + buf_set_byte(b, 4353, 73) + buf_set_byte(b, 4354, 84) + buf_set_byte(b, 4355, 10);
effect(mmap)
/// Implements w21 26a29f init c40.
fn w21_26a29f__init_c40(b:int) -> int = buf_set_byte(b, 4360, 83) + buf_set_byte(b, 4361, 82) + buf_set_byte(b, 4362, 67) + buf_set_byte(b, 4363, 95) + buf_set_byte(b, 4364, 80) + buf_set_byte(b, 4365, 85);
effect(mmap)
/// Implements w21 26a29f init c41.
fn w21_26a29f__init_c41(b:int) -> int = buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 69) + buf_set_byte(b, 4368, 95) + buf_set_byte(b, 4369, 71) + buf_set_byte(b, 4370, 83) + buf_set_byte(b, 4371, 95);
effect(mmap)
/// Implements w21 26a29f init c42.
fn w21_26a29f__init_c42(b:int) -> int = buf_set_byte(b, 4372, 80) + buf_set_byte(b, 4373, 79) + buf_set_byte(b, 4374, 76) + buf_set_byte(b, 4375, 73) + buf_set_byte(b, 4376, 67) + buf_set_byte(b, 4377, 89);
effect(mmap)
/// Implements w21 26a29f init c43.
fn w21_26a29f__init_c43(b:int) -> int = buf_set_byte(b, 4378, 95) + buf_set_byte(b, 4379, 77) + buf_set_byte(b, 4380, 65) + buf_set_byte(b, 4381, 83) + buf_set_byte(b, 4382, 84) + buf_set_byte(b, 4383, 69);
effect(mmap)
/// Implements w21 26a29f init c44.
fn w21_26a29f__init_c44(b:int) -> int = buf_set_byte(b, 4384, 82) + buf_set_byte(b, 4385, 95) + buf_set_byte(b, 4386, 71) + buf_set_byte(b, 4387, 65) + buf_set_byte(b, 4388, 84) + buf_set_byte(b, 4389, 69);
effect(mmap)
/// Implements w21 26a29f init c45.
fn w21_26a29f__init_c45(b:int) -> int = buf_set_byte(b, 4390, 61) + buf_set_byte(b, 4391, 70) + buf_set_byte(b, 4392, 65) + buf_set_byte(b, 4393, 73) + buf_set_byte(b, 4394, 76) + buf_set_byte(b, 4395, 32);
effect(mmap)
/// Implements w21 26a29f init c46.
fn w21_26a29f__init_c46(b:int) -> int = buf_set_byte(b, 4396, 114) + buf_set_byte(b, 4397, 101) + buf_set_byte(b, 4398, 97) + buf_set_byte(b, 4399, 115) + buf_set_byte(b, 4400, 111) + buf_set_byte(b, 4401, 110);
effect(mmap)
/// Implements w21 26a29f init c47.
fn w21_26a29f__init_c47(b:int) -> int = buf_set_byte(b, 4402, 61) + buf_set_byte(b, 4403, 67) + buf_set_byte(b, 4404, 79) + buf_set_byte(b, 4405, 82) + buf_set_byte(b, 4406, 69) + buf_set_byte(b, 4407, 83);
effect(mmap)
/// Implements w21 26a29f init c48.
fn w21_26a29f__init_c48(b:int) -> int = buf_set_byte(b, 4408, 95) + buf_set_byte(b, 4409, 78) + buf_set_byte(b, 4410, 79) + buf_set_byte(b, 4411, 84) + buf_set_byte(b, 4412, 95) + buf_set_byte(b, 4413, 80);
effect(mmap)
/// Implements w21 26a29f init c49.
fn w21_26a29f__init_c49(b:int) -> int = buf_set_byte(b, 4414, 65) + buf_set_byte(b, 4415, 83) + buf_set_byte(b, 4416, 83) + buf_set_byte(b, 4417, 69) + buf_set_byte(b, 4418, 68) + buf_set_byte(b, 4419, 10);
effect(mmap)
/// Implements w21 26a29f init c50.
fn w21_26a29f__init_c50(b:int) -> int = buf_set_byte(b, 4424, 83) + buf_set_byte(b, 4425, 82) + buf_set_byte(b, 4426, 67) + buf_set_byte(b, 4427, 95) + buf_set_byte(b, 4428, 80) + buf_set_byte(b, 4429, 85);
effect(mmap)
/// Implements w21 26a29f init c51.
fn w21_26a29f__init_c51(b:int) -> int = buf_set_byte(b, 4430, 82) + buf_set_byte(b, 4431, 69) + buf_set_byte(b, 4432, 95) + buf_set_byte(b, 4433, 71) + buf_set_byte(b, 4434, 83) + buf_set_byte(b, 4435, 95);
effect(mmap)
/// Implements w21 26a29f init c52.
fn w21_26a29f__init_c52(b:int) -> int = buf_set_byte(b, 4436, 80) + buf_set_byte(b, 4437, 79) + buf_set_byte(b, 4438, 76) + buf_set_byte(b, 4439, 73) + buf_set_byte(b, 4440, 67) + buf_set_byte(b, 4441, 89);
effect(mmap)
/// Implements w21 26a29f init c53.
fn w21_26a29f__init_c53(b:int) -> int = buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 77) + buf_set_byte(b, 4444, 65) + buf_set_byte(b, 4445, 83) + buf_set_byte(b, 4446, 84) + buf_set_byte(b, 4447, 69);
effect(mmap)
/// Implements w21 26a29f init c54.
fn w21_26a29f__init_c54(b:int) -> int = buf_set_byte(b, 4448, 82) + buf_set_byte(b, 4449, 95) + buf_set_byte(b, 4450, 71) + buf_set_byte(b, 4451, 65) + buf_set_byte(b, 4452, 84) + buf_set_byte(b, 4453, 69);
effect(mmap)
/// Implements w21 26a29f init c55.
fn w21_26a29f__init_c55(b:int) -> int = buf_set_byte(b, 4454, 61) + buf_set_byte(b, 4455, 70) + buf_set_byte(b, 4456, 65) + buf_set_byte(b, 4457, 73) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 32);
effect(mmap)
/// Implements w21 26a29f init c56.
fn w21_26a29f__init_c56(b:int) -> int = buf_set_byte(b, 4460, 114) + buf_set_byte(b, 4461, 101) + buf_set_byte(b, 4462, 97) + buf_set_byte(b, 4463, 115) + buf_set_byte(b, 4464, 111) + buf_set_byte(b, 4465, 110);
effect(mmap)
/// Implements w21 26a29f init c57.
fn w21_26a29f__init_c57(b:int) -> int = buf_set_byte(b, 4466, 61) + buf_set_byte(b, 4467, 78) + buf_set_byte(b, 4468, 79) + buf_set_byte(b, 4469, 78) + buf_set_byte(b, 4470, 95) + buf_set_byte(b, 4471, 85);
effect(mmap)
/// Implements w21 26a29f init c58.
fn w21_26a29f__init_c58(b:int) -> int = buf_set_byte(b, 4472, 78) + buf_set_byte(b, 4473, 73) + buf_set_byte(b, 4474, 81) + buf_set_byte(b, 4475, 85) + buf_set_byte(b, 4476, 69) + buf_set_byte(b, 4477, 95);
effect(mmap)
/// Implements w21 26a29f init c59.
fn w21_26a29f__init_c59(b:int) -> int = buf_set_byte(b, 4478, 69) + buf_set_byte(b, 4479, 76) + buf_set_byte(b, 4480, 70) + buf_set_byte(b, 4481, 10);
effect(mmap)
/// Implements w21 26a29f init c60.
fn w21_26a29f__init_c60(b:int) -> int = buf_set_byte(b, 4488, 83) + buf_set_byte(b, 4489, 82) + buf_set_byte(b, 4490, 67) + buf_set_byte(b, 4491, 95) + buf_set_byte(b, 4492, 80) + buf_set_byte(b, 4493, 85);
effect(mmap)
/// Implements w21 26a29f init c61.
fn w21_26a29f__init_c61(b:int) -> int = buf_set_byte(b, 4494, 82) + buf_set_byte(b, 4495, 69) + buf_set_byte(b, 4496, 95) + buf_set_byte(b, 4497, 71) + buf_set_byte(b, 4498, 83) + buf_set_byte(b, 4499, 95);
effect(mmap)
/// Implements w21 26a29f init c62.
fn w21_26a29f__init_c62(b:int) -> int = buf_set_byte(b, 4500, 80) + buf_set_byte(b, 4501, 79) + buf_set_byte(b, 4502, 76) + buf_set_byte(b, 4503, 73) + buf_set_byte(b, 4504, 67) + buf_set_byte(b, 4505, 89);
effect(mmap)
/// Implements w21 26a29f init c63.
fn w21_26a29f__init_c63(b:int) -> int = buf_set_byte(b, 4506, 95) + buf_set_byte(b, 4507, 77) + buf_set_byte(b, 4508, 65) + buf_set_byte(b, 4509, 83) + buf_set_byte(b, 4510, 84) + buf_set_byte(b, 4511, 69);
effect(mmap)
/// Implements w21 26a29f init c64.
fn w21_26a29f__init_c64(b:int) -> int = buf_set_byte(b, 4512, 82) + buf_set_byte(b, 4513, 95) + buf_set_byte(b, 4514, 71) + buf_set_byte(b, 4515, 65) + buf_set_byte(b, 4516, 84) + buf_set_byte(b, 4517, 69);
effect(mmap)
/// Implements w21 26a29f init c65.
fn w21_26a29f__init_c65(b:int) -> int = buf_set_byte(b, 4518, 61) + buf_set_byte(b, 4519, 70) + buf_set_byte(b, 4520, 65) + buf_set_byte(b, 4521, 73) + buf_set_byte(b, 4522, 76) + buf_set_byte(b, 4523, 32);
effect(mmap)
/// Implements w21 26a29f init c66.
fn w21_26a29f__init_c66(b:int) -> int = buf_set_byte(b, 4524, 114) + buf_set_byte(b, 4525, 101) + buf_set_byte(b, 4526, 97) + buf_set_byte(b, 4527, 115) + buf_set_byte(b, 4528, 111) + buf_set_byte(b, 4529, 110);
effect(mmap)
/// Implements w21 26a29f init c67.
fn w21_26a29f__init_c67(b:int) -> int = buf_set_byte(b, 4530, 61) + buf_set_byte(b, 4531, 83) + buf_set_byte(b, 4532, 72) + buf_set_byte(b, 4533, 65) + buf_set_byte(b, 4534, 50) + buf_set_byte(b, 4535, 53);
effect(mmap)
/// Implements w21 26a29f init c68.
fn w21_26a29f__init_c68(b:int) -> int = buf_set_byte(b, 4536, 54) + buf_set_byte(b, 4537, 83) + buf_set_byte(b, 4538, 85) + buf_set_byte(b, 4539, 77) + buf_set_byte(b, 4540, 83) + buf_set_byte(b, 4541, 95);
effect(mmap)
/// Implements w21 26a29f init c69.
fn w21_26a29f__init_c69(b:int) -> int = buf_set_byte(b, 4542, 66) + buf_set_byte(b, 4543, 65) + buf_set_byte(b, 4544, 68) + buf_set_byte(b, 4545, 10);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c70.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c70(b:int) -> int = buf_set_byte(b, 4552, 69) + buf_set_byte(b, 4553, 82) + buf_set_byte(b, 4554, 82) + buf_set_byte(b, 4555, 79) + buf_set_byte(b, 4556, 82) + buf_set_byte(b, 4557, 58);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c71.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c71(b:int) -> int = buf_set_byte(b, 4558, 66) + buf_set_byte(b, 4559, 65) + buf_set_byte(b, 4560, 68) + buf_set_byte(b, 4561, 95) + buf_set_byte(b, 4562, 65) + buf_set_byte(b, 4563, 82);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c72.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c72(b:int) -> int = buf_set_byte(b, 4564, 71) + buf_set_byte(b, 4565, 83) + buf_set_byte(b, 4566, 10);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c73.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c73(b:int) -> int = buf_set_byte(b, 4584, 45) + buf_set_byte(b, 4585, 45) + buf_set_byte(b, 4586, 115) + buf_set_byte(b, 4587, 101) + buf_set_byte(b, 4588, 108) + buf_set_byte(b, 4589, 102);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c74.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c74(b:int) -> int = buf_set_byte(b, 4590, 116) + buf_set_byte(b, 4591, 101) + buf_set_byte(b, 4592, 115) + buf_set_byte(b, 4593, 116) + buf_set_byte(b, 4594, 0);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c75.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c75(b:int) -> int = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 103) + buf_set_byte(b, 4611, 97) + buf_set_byte(b, 4612, 116) + buf_set_byte(b, 4613, 101);
effect(mmap)
/// Implements w22 src pure gs policy master gate 26a29f init c76.
fn w22_src_pure_gs_policy_master_gate_26a29f__init_c76(b:int) -> int = buf_set_byte(b, 4614, 0);

effect(mmap)
/// Implements w21 26a29f init strings.
fn w21_26a29f_init_strings(b:int) -> int =
  let _s_st = w21_26a29f__init_c0(b) + w21_26a29f__init_c1(b) + w21_26a29f__init_c2(b) + w21_26a29f__init_c3(b) + w21_26a29f__init_c4(b) + w21_26a29f__init_c5(b) + w21_26a29f__init_c6(b) + w21_26a29f__init_c7(b) + w21_26a29f__init_c8(b) + w21_26a29f__init_c9(b) in
  let _s_ok = w21_26a29f__init_c10(b) + w21_26a29f__init_c11(b) + w21_26a29f__init_c12(b) + w21_26a29f__init_c13(b) + w21_26a29f__init_c14(b) + w21_26a29f__init_c15(b) + w21_26a29f__init_c16(b) + w21_26a29f__init_c17(b) + w21_26a29f__init_c18(b) + w21_26a29f__init_c19(b) + w21_26a29f__init_c20(b) in
  let _s_e1 = w21_26a29f__init_c21(b) + w21_26a29f__init_c22(b) + w21_26a29f__init_c23(b) + w21_26a29f__init_c24(b) + w21_26a29f__init_c25(b) + w21_26a29f__init_c26(b) + w21_26a29f__init_c27(b) + w21_26a29f__init_c28(b) + w21_26a29f__init_c29(b) in
  let _s_e2 = w21_26a29f__init_c30(b) + w21_26a29f__init_c31(b) + w21_26a29f__init_c32(b) + w21_26a29f__init_c33(b) + w21_26a29f__init_c34(b) + w21_26a29f__init_c35(b) + w21_26a29f__init_c36(b) + w21_26a29f__init_c37(b) + w21_26a29f__init_c38(b) + w21_26a29f__init_c39(b) in
  let _s_e3 = w21_26a29f__init_c40(b) + w21_26a29f__init_c41(b) + w21_26a29f__init_c42(b) + w21_26a29f__init_c43(b) + w21_26a29f__init_c44(b) + w21_26a29f__init_c45(b) + w21_26a29f__init_c46(b) + w21_26a29f__init_c47(b) + w21_26a29f__init_c48(b) + w21_26a29f__init_c49(b) in
  let _s_e4 = w21_26a29f__init_c50(b) + w21_26a29f__init_c51(b) + w21_26a29f__init_c52(b) + w21_26a29f__init_c53(b) + w21_26a29f__init_c54(b) + w21_26a29f__init_c55(b) + w21_26a29f__init_c56(b) + w21_26a29f__init_c57(b) + w21_26a29f__init_c58(b) + w21_26a29f__init_c59(b) in
  let _s_e5 = w21_26a29f__init_c60(b) + w21_26a29f__init_c61(b) + w21_26a29f__init_c62(b) + w21_26a29f__init_c63(b) + w21_26a29f__init_c64(b) + w21_26a29f__init_c65(b) + w21_26a29f__init_c66(b) + w21_26a29f__init_c67(b) + w21_26a29f__init_c68(b) + w21_26a29f__init_c69(b) in
  let _s_arg = w22_src_pure_gs_policy_master_gate_26a29f__init_c70(b) + w22_src_pure_gs_policy_master_gate_26a29f__init_c71(b) + w22_src_pure_gs_policy_master_gate_26a29f__init_c72(b) in
  let _s_fst = w22_src_pure_gs_policy_master_gate_26a29f__init_c73(b) + w22_src_pure_gs_policy_master_gate_26a29f__init_c74(b) in
  let _s_fgate = w22_src_pure_gs_policy_master_gate_26a29f__init_c75(b) + w22_src_pure_gs_policy_master_gate_26a29f__init_c76(b) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Implements spm gate.
fn spm_gate(mask:int, passed:int, total:int, uniq:int, sums_ok:int) -> int =
  total != 13 ? 1 :
  (mask != 8191 ? 2 :
  (passed != 13 ? 3 :
  (uniq != 13 ? 4 :
  (sums_ok != 1 ? 5 : 0))));

/// Implements spm selftest.
fn spm_selftest() -> int =
  (spm_gate(8191, 13, 13, 13, 1) == 0 ? 1 : 0) +
  (spm_gate(8191, 13, 12, 13, 1) == 1 ? 1 : 0) +
  (spm_gate(8191, 13, 14, 13, 1) == 1 ? 1 : 0) +
  (spm_gate(8191, 13, 0, 13, 1) == 1 ? 1 : 0) +
  (spm_gate(8190, 13, 13, 13, 1) == 2 ? 1 : 0) +
  (spm_gate(4095, 12, 13, 13, 1) == 2 ? 1 : 0) +
  (spm_gate(0, 0, 13, 13, 1) == 2 ? 1 : 0) +
  (spm_gate(8192, 13, 13, 13, 1) == 2 ? 1 : 0) +
  (spm_gate(8191, 12, 13, 13, 1) == 3 ? 1 : 0) +
  (spm_gate(8191, 14, 13, 13, 1) == 3 ? 1 : 0) +
  (spm_gate(8191, 13, 13, 12, 1) == 4 ? 1 : 0) +
  (spm_gate(8191, 13, 13, 0, 1) == 4 ? 1 : 0) +
  (spm_gate(8191, 13, 13, 13, 0) == 5 ? 1 : 0) +
  (spm_gate(0, 0, 12, 0, 0) == 1 ? 1 : 0);

effect(write)
/// Runs spm.
fn run_spm(b:int) -> int =
  let a2 = w21_26a29f_parse_nn(b, 2) in
  let a3 = w21_26a29f_parse_nn(b, 3) in
  let a4 = w21_26a29f_parse_nn(b, 4) in
  let a5 = w21_26a29f_parse_nn(b, 5) in
  let a6 = w21_26a29f_parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? w21_26a29f_emit_str(b, 4552, 15, 2)
    : (let rc = spm_gate(a2, a3, a4, a5, a6) in
      rc == 0 ? w21_26a29f_emit_str(b, 4168, 66, 0) :
      (rc == 1 ? w21_26a29f_emit_str(b, 4240, 53, 1) :
      (rc == 2 ? w21_26a29f_emit_str(b, 4296, 60, 1) :
      (rc == 3 ? w21_26a29f_emit_str(b, 4360, 60, 1) :
      (rc == 4 ? w21_26a29f_emit_str(b, 4424, 58, 1) :
      w21_26a29f_emit_str(b, 4488, 58, 1))))));

effect(write)
/// Implements w21 26a29f dispatch.
fn w21_26a29f_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_26a29f_emit_str(b, 4552, 15, 2) : (
    w21_26a29f_eq_arg(b, 1, 4584) == 1
      ? (spm_selftest() == 14 ? w21_26a29f_emit_str(b, 4096, 60, 0) : 1)
      : (w21_26a29f_eq_arg(b, 1, 4608) == 1 && ac == 7
        ? run_spm(b)
        : w21_26a29f_emit_str(b, 4552, 15, 2))
  );

effect(mmap, write)
/// CLI entry point.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_26a29f_init_strings(b) in
  bi != 999999999 ? w21_26a29f_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
