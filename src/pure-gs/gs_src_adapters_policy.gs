// Pure-GS zero-libc policy core for src/adapters/python_{flow,ast,http}.py
effect(write)
/// Implements w23 gs src adapters policy fa2a9e fx write.
fn w23_gs_src_adapters_policy_fa2a9e_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Implements w21 fa2a9e step parse nn.
fn w21_fa2a9e_step_parse_nn(b:int, i:int) -> int =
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

/// Implements w21 fa2a9e parse nn.
fn w21_fa2a9e_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_fa2a9e_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Implements w21 fa2a9e step cmp str.
fn w21_fa2a9e_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Implements w21 fa2a9e eq arg.
fn w21_fa2a9e_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_fa2a9e_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Implements w21 fa2a9e emit str.
fn w21_fa2a9e_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w23_gs_src_adapters_policy_fa2a9e_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
/// Implements w21 fa2a9e init c0.
fn w21_fa2a9e__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 83) + buf_set_byte(b, 4100, 82) + buf_set_byte(b, 4101, 67);
effect(mmap)
/// Implements w21 fa2a9e init c1.
fn w21_fa2a9e__init_c1(b:int) -> int = buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 65) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 65) + buf_set_byte(b, 4106, 80) + buf_set_byte(b, 4107, 84);
effect(mmap)
/// Implements w21 fa2a9e init c2.
fn w21_fa2a9e__init_c2(b:int) -> int = buf_set_byte(b, 4108, 69) + buf_set_byte(b, 4109, 82) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79);
effect(mmap)
/// Implements w21 fa2a9e init c3.
fn w21_fa2a9e__init_c3(b:int) -> int = buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83);
effect(mmap)
/// Implements w21 fa2a9e init c4.
fn w21_fa2a9e__init_c4(b:int) -> int = buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83);
effect(mmap)
/// Implements w21 fa2a9e init c5.
fn w21_fa2a9e__init_c5(b:int) -> int = buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83);
effect(mmap)
/// Implements w21 fa2a9e init c6.
fn w21_fa2a9e__init_c6(b:int) -> int = buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61);
effect(mmap)
/// Implements w21 fa2a9e init c7.
fn w21_fa2a9e__init_c7(b:int) -> int = buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105);
effect(mmap)
/// Implements w21 fa2a9e init c8.
fn w21_fa2a9e__init_c8(b:int) -> int = buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10);
effect(mmap)
/// Implements w21 fa2a9e init c9.
fn w21_fa2a9e__init_c9(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 83) + buf_set_byte(b, 4164, 82) + buf_set_byte(b, 4165, 67);
effect(mmap)
/// Implements w21 fa2a9e init c10.
fn w21_fa2a9e__init_c10(b:int) -> int = buf_set_byte(b, 4166, 95) + buf_set_byte(b, 4167, 65) + buf_set_byte(b, 4168, 68) + buf_set_byte(b, 4169, 65) + buf_set_byte(b, 4170, 80) + buf_set_byte(b, 4171, 84);
effect(mmap)
/// Implements w21 fa2a9e init c11.
fn w21_fa2a9e__init_c11(b:int) -> int = buf_set_byte(b, 4172, 69) + buf_set_byte(b, 4173, 82) + buf_set_byte(b, 4174, 83) + buf_set_byte(b, 4175, 95) + buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 79);
effect(mmap)
/// Implements w21 fa2a9e init c12.
fn w21_fa2a9e__init_c12(b:int) -> int = buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 73) + buf_set_byte(b, 4180, 67) + buf_set_byte(b, 4181, 89) + buf_set_byte(b, 4182, 61) + buf_set_byte(b, 4183, 80);
effect(mmap)
/// Implements w21 fa2a9e init c13.
fn w21_fa2a9e__init_c13(b:int) -> int = buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10);
effect(mmap)
/// Implements w21 fa2a9e init c14.
fn w21_fa2a9e__init_c14(b:int) -> int = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 83) + buf_set_byte(b, 4196, 82) + buf_set_byte(b, 4197, 67);
effect(mmap)
/// Implements w21 fa2a9e init c15.
fn w21_fa2a9e__init_c15(b:int) -> int = buf_set_byte(b, 4198, 95) + buf_set_byte(b, 4199, 65) + buf_set_byte(b, 4200, 68) + buf_set_byte(b, 4201, 65) + buf_set_byte(b, 4202, 80) + buf_set_byte(b, 4203, 84);
effect(mmap)
/// Implements w21 fa2a9e init c16.
fn w21_fa2a9e__init_c16(b:int) -> int = buf_set_byte(b, 4204, 69) + buf_set_byte(b, 4205, 82) + buf_set_byte(b, 4206, 83) + buf_set_byte(b, 4207, 95) + buf_set_byte(b, 4208, 80) + buf_set_byte(b, 4209, 79);
effect(mmap)
/// Implements w21 fa2a9e init c17.
fn w21_fa2a9e__init_c17(b:int) -> int = buf_set_byte(b, 4210, 76) + buf_set_byte(b, 4211, 73) + buf_set_byte(b, 4212, 67) + buf_set_byte(b, 4213, 89) + buf_set_byte(b, 4214, 61) + buf_set_byte(b, 4215, 70);
effect(mmap)
/// Implements w21 fa2a9e init c18.
fn w21_fa2a9e__init_c18(b:int) -> int = buf_set_byte(b, 4216, 65) + buf_set_byte(b, 4217, 73) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 32) + buf_set_byte(b, 4220, 69) + buf_set_byte(b, 4221, 82);
effect(mmap)
/// Implements w21 fa2a9e init c19.
fn w21_fa2a9e__init_c19(b:int) -> int = buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 95) + buf_set_byte(b, 4224, 65) + buf_set_byte(b, 4225, 83) + buf_set_byte(b, 4226, 84) + buf_set_byte(b, 4227, 95);
effect(mmap)
/// Implements w21 fa2a9e init c20.
fn w21_fa2a9e__init_c20(b:int) -> int = buf_set_byte(b, 4228, 78) + buf_set_byte(b, 4229, 79) + buf_set_byte(b, 4230, 68) + buf_set_byte(b, 4231, 69) + buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 10);
effect(mmap)
/// Implements w21 fa2a9e init c21.
fn w21_fa2a9e__init_c21(b:int) -> int = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 83) + buf_set_byte(b, 4244, 82) + buf_set_byte(b, 4245, 67);
effect(mmap)
/// Implements w21 fa2a9e init c22.
fn w21_fa2a9e__init_c22(b:int) -> int = buf_set_byte(b, 4246, 95) + buf_set_byte(b, 4247, 65) + buf_set_byte(b, 4248, 68) + buf_set_byte(b, 4249, 65) + buf_set_byte(b, 4250, 80) + buf_set_byte(b, 4251, 84);
effect(mmap)
/// Implements w21 fa2a9e init c23.
fn w21_fa2a9e__init_c23(b:int) -> int = buf_set_byte(b, 4252, 69) + buf_set_byte(b, 4253, 82) + buf_set_byte(b, 4254, 83) + buf_set_byte(b, 4255, 95) + buf_set_byte(b, 4256, 80) + buf_set_byte(b, 4257, 79);
effect(mmap)
/// Implements w21 fa2a9e init c24.
fn w21_fa2a9e__init_c24(b:int) -> int = buf_set_byte(b, 4258, 76) + buf_set_byte(b, 4259, 73) + buf_set_byte(b, 4260, 67) + buf_set_byte(b, 4261, 89) + buf_set_byte(b, 4262, 61) + buf_set_byte(b, 4263, 70);
effect(mmap)
/// Implements w21 fa2a9e init c25.
fn w21_fa2a9e__init_c25(b:int) -> int = buf_set_byte(b, 4264, 65) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 32) + buf_set_byte(b, 4268, 69) + buf_set_byte(b, 4269, 82);
effect(mmap)
/// Implements w21 fa2a9e init c26.
fn w21_fa2a9e__init_c26(b:int) -> int = buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 95) + buf_set_byte(b, 4272, 65) + buf_set_byte(b, 4273, 83) + buf_set_byte(b, 4274, 84) + buf_set_byte(b, 4275, 95);
effect(mmap)
/// Implements w21 fa2a9e init c27.
fn w21_fa2a9e__init_c27(b:int) -> int = buf_set_byte(b, 4276, 68) + buf_set_byte(b, 4277, 69) + buf_set_byte(b, 4278, 80) + buf_set_byte(b, 4279, 84) + buf_set_byte(b, 4280, 72) + buf_set_byte(b, 4281, 10);
effect(mmap)
/// Implements w21 fa2a9e init c28.
fn w21_fa2a9e__init_c28(b:int) -> int = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 83) + buf_set_byte(b, 4292, 82) + buf_set_byte(b, 4293, 67);
effect(mmap)
/// Implements w21 fa2a9e init c29.
fn w21_fa2a9e__init_c29(b:int) -> int = buf_set_byte(b, 4294, 95) + buf_set_byte(b, 4295, 65) + buf_set_byte(b, 4296, 68) + buf_set_byte(b, 4297, 65) + buf_set_byte(b, 4298, 80) + buf_set_byte(b, 4299, 84);
effect(mmap)
/// Implements w21 fa2a9e init c30.
fn w21_fa2a9e__init_c30(b:int) -> int = buf_set_byte(b, 4300, 69) + buf_set_byte(b, 4301, 82) + buf_set_byte(b, 4302, 83) + buf_set_byte(b, 4303, 95) + buf_set_byte(b, 4304, 80) + buf_set_byte(b, 4305, 79);
effect(mmap)
/// Implements w21 fa2a9e init c31.
fn w21_fa2a9e__init_c31(b:int) -> int = buf_set_byte(b, 4306, 76) + buf_set_byte(b, 4307, 73) + buf_set_byte(b, 4308, 67) + buf_set_byte(b, 4309, 89) + buf_set_byte(b, 4310, 61) + buf_set_byte(b, 4311, 70);
effect(mmap)
/// Implements w21 fa2a9e init c32.
fn w21_fa2a9e__init_c32(b:int) -> int = buf_set_byte(b, 4312, 65) + buf_set_byte(b, 4313, 73) + buf_set_byte(b, 4314, 76) + buf_set_byte(b, 4315, 32) + buf_set_byte(b, 4316, 69) + buf_set_byte(b, 4317, 82);
effect(mmap)
/// Implements w21 fa2a9e init c33.
fn w21_fa2a9e__init_c33(b:int) -> int = buf_set_byte(b, 4318, 82) + buf_set_byte(b, 4319, 95) + buf_set_byte(b, 4320, 72) + buf_set_byte(b, 4321, 84) + buf_set_byte(b, 4322, 84) + buf_set_byte(b, 4323, 80);
effect(mmap)
/// Implements w21 fa2a9e init c34.
fn w21_fa2a9e__init_c34(b:int) -> int = buf_set_byte(b, 4324, 95) + buf_set_byte(b, 4325, 82) + buf_set_byte(b, 4326, 79) + buf_set_byte(b, 4327, 85) + buf_set_byte(b, 4328, 84) + buf_set_byte(b, 4329, 69);
effect(mmap)
/// Implements w21 fa2a9e init c35.
fn w21_fa2a9e__init_c35(b:int) -> int = buf_set_byte(b, 4330, 83) + buf_set_byte(b, 4331, 10);
effect(mmap)
/// Implements w21 fa2a9e init c36.
fn w21_fa2a9e__init_c36(b:int) -> int = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 83) + buf_set_byte(b, 4340, 82) + buf_set_byte(b, 4341, 67);
effect(mmap)
/// Implements w21 fa2a9e init c37.
fn w21_fa2a9e__init_c37(b:int) -> int = buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 65) + buf_set_byte(b, 4344, 68) + buf_set_byte(b, 4345, 65) + buf_set_byte(b, 4346, 80) + buf_set_byte(b, 4347, 84);
effect(mmap)
/// Implements w21 fa2a9e init c38.
fn w21_fa2a9e__init_c38(b:int) -> int = buf_set_byte(b, 4348, 69) + buf_set_byte(b, 4349, 82) + buf_set_byte(b, 4350, 83) + buf_set_byte(b, 4351, 95) + buf_set_byte(b, 4352, 80) + buf_set_byte(b, 4353, 79);
effect(mmap)
/// Implements w21 fa2a9e init c39.
fn w21_fa2a9e__init_c39(b:int) -> int = buf_set_byte(b, 4354, 76) + buf_set_byte(b, 4355, 73) + buf_set_byte(b, 4356, 67) + buf_set_byte(b, 4357, 89) + buf_set_byte(b, 4358, 61) + buf_set_byte(b, 4359, 70);
effect(mmap)
/// Implements w21 fa2a9e init c40.
fn w21_fa2a9e__init_c40(b:int) -> int = buf_set_byte(b, 4360, 65) + buf_set_byte(b, 4361, 73) + buf_set_byte(b, 4362, 76) + buf_set_byte(b, 4363, 32) + buf_set_byte(b, 4364, 69) + buf_set_byte(b, 4365, 82);
effect(mmap)
/// Implements w21 fa2a9e init c41.
fn w21_fa2a9e__init_c41(b:int) -> int = buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 95) + buf_set_byte(b, 4368, 85) + buf_set_byte(b, 4369, 78) + buf_set_byte(b, 4370, 83) + buf_set_byte(b, 4371, 65);
effect(mmap)
/// Implements w21 fa2a9e init c42.
fn w21_fa2a9e__init_c42(b:int) -> int = buf_set_byte(b, 4372, 70) + buf_set_byte(b, 4373, 69) + buf_set_byte(b, 4374, 95) + buf_set_byte(b, 4375, 69) + buf_set_byte(b, 4376, 88) + buf_set_byte(b, 4377, 69);
effect(mmap)
/// Implements w21 fa2a9e init c43.
fn w21_fa2a9e__init_c43(b:int) -> int = buf_set_byte(b, 4378, 67) + buf_set_byte(b, 4379, 10);
effect(mmap)
/// Implements w21 fa2a9e init c44.
fn w21_fa2a9e__init_c44(b:int) -> int = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 83) + buf_set_byte(b, 4388, 82) + buf_set_byte(b, 4389, 67);
effect(mmap)
/// Implements w21 fa2a9e init c45.
fn w21_fa2a9e__init_c45(b:int) -> int = buf_set_byte(b, 4390, 95) + buf_set_byte(b, 4391, 65) + buf_set_byte(b, 4392, 68) + buf_set_byte(b, 4393, 65) + buf_set_byte(b, 4394, 80) + buf_set_byte(b, 4395, 84);
effect(mmap)
/// Implements w21 fa2a9e init c46.
fn w21_fa2a9e__init_c46(b:int) -> int = buf_set_byte(b, 4396, 69) + buf_set_byte(b, 4397, 82) + buf_set_byte(b, 4398, 83) + buf_set_byte(b, 4399, 95) + buf_set_byte(b, 4400, 80) + buf_set_byte(b, 4401, 79);
effect(mmap)
/// Implements w21 fa2a9e init c47.
fn w21_fa2a9e__init_c47(b:int) -> int = buf_set_byte(b, 4402, 76) + buf_set_byte(b, 4403, 73) + buf_set_byte(b, 4404, 67) + buf_set_byte(b, 4405, 89) + buf_set_byte(b, 4406, 61) + buf_set_byte(b, 4407, 70);
effect(mmap)
/// Implements w21 fa2a9e init c48.
fn w21_fa2a9e__init_c48(b:int) -> int = buf_set_byte(b, 4408, 65) + buf_set_byte(b, 4409, 73) + buf_set_byte(b, 4410, 76) + buf_set_byte(b, 4411, 32) + buf_set_byte(b, 4412, 69) + buf_set_byte(b, 4413, 82);
effect(mmap)
/// Implements w21 fa2a9e init c49.
fn w21_fa2a9e__init_c49(b:int) -> int = buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 95) + buf_set_byte(b, 4416, 85) + buf_set_byte(b, 4417, 78) + buf_set_byte(b, 4418, 83) + buf_set_byte(b, 4419, 65);
effect(mmap)
/// Implements w21 fa2a9e init c50.
fn w21_fa2a9e__init_c50(b:int) -> int = buf_set_byte(b, 4420, 70) + buf_set_byte(b, 4421, 69) + buf_set_byte(b, 4422, 95) + buf_set_byte(b, 4423, 69) + buf_set_byte(b, 4424, 86) + buf_set_byte(b, 4425, 65);
effect(mmap)
/// Implements w21 fa2a9e init c51.
fn w21_fa2a9e__init_c51(b:int) -> int = buf_set_byte(b, 4426, 76) + buf_set_byte(b, 4427, 10);
effect(mmap)
/// Implements w21 fa2a9e init c52.
fn w21_fa2a9e__init_c52(b:int) -> int = buf_set_byte(b, 4432, 69) + buf_set_byte(b, 4433, 82) + buf_set_byte(b, 4434, 82) + buf_set_byte(b, 4435, 95) + buf_set_byte(b, 4436, 73) + buf_set_byte(b, 4437, 78);
effect(mmap)
/// Implements w21 fa2a9e init c53.
fn w21_fa2a9e__init_c53(b:int) -> int = buf_set_byte(b, 4438, 86) + buf_set_byte(b, 4439, 65) + buf_set_byte(b, 4440, 76) + buf_set_byte(b, 4441, 73) + buf_set_byte(b, 4442, 68) + buf_set_byte(b, 4443, 95);
effect(mmap)
/// Implements w21 fa2a9e init c54.
fn w21_fa2a9e__init_c54(b:int) -> int = buf_set_byte(b, 4444, 65) + buf_set_byte(b, 4445, 82) + buf_set_byte(b, 4446, 71) + buf_set_byte(b, 4447, 10);
effect(mmap)
/// Implements w21 fa2a9e init c55.
fn w21_fa2a9e__init_c55(b:int) -> int = buf_set_byte(b, 4456, 45) + buf_set_byte(b, 4457, 45) + buf_set_byte(b, 4458, 115) + buf_set_byte(b, 4459, 101) + buf_set_byte(b, 4460, 108) + buf_set_byte(b, 4461, 102);
effect(mmap)
/// Implements w21 fa2a9e init c56.
fn w21_fa2a9e__init_c56(b:int) -> int = buf_set_byte(b, 4462, 116) + buf_set_byte(b, 4463, 101) + buf_set_byte(b, 4464, 115) + buf_set_byte(b, 4465, 116) + buf_set_byte(b, 4466, 0);
effect(mmap)
/// Implements w21 fa2a9e init c57.
fn w21_fa2a9e__init_c57(b:int) -> int = buf_set_byte(b, 4472, 45) + buf_set_byte(b, 4473, 45) + buf_set_byte(b, 4474, 103) + buf_set_byte(b, 4475, 97) + buf_set_byte(b, 4476, 116) + buf_set_byte(b, 4477, 101);
effect(mmap)
/// Implements w21 fa2a9e init c58.
fn w21_fa2a9e__init_c58(b:int) -> int = buf_set_byte(b, 4478, 0);

effect(mmap)
/// Implements w21 fa2a9e init strings.
fn w21_fa2a9e_init_strings(b:int) -> int =
  let _s_st = w21_fa2a9e__init_c0(b) + w21_fa2a9e__init_c1(b) + w21_fa2a9e__init_c2(b) + w21_fa2a9e__init_c3(b) + w21_fa2a9e__init_c4(b) + w21_fa2a9e__init_c5(b) + w21_fa2a9e__init_c6(b) + w21_fa2a9e__init_c7(b) + w21_fa2a9e__init_c8(b) in
  let _s_ok = w21_fa2a9e__init_c9(b) + w21_fa2a9e__init_c10(b) + w21_fa2a9e__init_c11(b) + w21_fa2a9e__init_c12(b) + w21_fa2a9e__init_c13(b) in
  let _s_e1 = w21_fa2a9e__init_c14(b) + w21_fa2a9e__init_c15(b) + w21_fa2a9e__init_c16(b) + w21_fa2a9e__init_c17(b) + w21_fa2a9e__init_c18(b) + w21_fa2a9e__init_c19(b) + w21_fa2a9e__init_c20(b) in
  let _s_e2 = w21_fa2a9e__init_c21(b) + w21_fa2a9e__init_c22(b) + w21_fa2a9e__init_c23(b) + w21_fa2a9e__init_c24(b) + w21_fa2a9e__init_c25(b) + w21_fa2a9e__init_c26(b) + w21_fa2a9e__init_c27(b) in
  let _s_e3 = w21_fa2a9e__init_c28(b) + w21_fa2a9e__init_c29(b) + w21_fa2a9e__init_c30(b) + w21_fa2a9e__init_c31(b) + w21_fa2a9e__init_c32(b) + w21_fa2a9e__init_c33(b) + w21_fa2a9e__init_c34(b) + w21_fa2a9e__init_c35(b) in
  let _s_e4 = w21_fa2a9e__init_c36(b) + w21_fa2a9e__init_c37(b) + w21_fa2a9e__init_c38(b) + w21_fa2a9e__init_c39(b) + w21_fa2a9e__init_c40(b) + w21_fa2a9e__init_c41(b) + w21_fa2a9e__init_c42(b) + w21_fa2a9e__init_c43(b) in
  let _s_e5 = w21_fa2a9e__init_c44(b) + w21_fa2a9e__init_c45(b) + w21_fa2a9e__init_c46(b) + w21_fa2a9e__init_c47(b) + w21_fa2a9e__init_c48(b) + w21_fa2a9e__init_c49(b) + w21_fa2a9e__init_c50(b) + w21_fa2a9e__init_c51(b) in
  let _s_arg = w21_fa2a9e__init_c52(b) + w21_fa2a9e__init_c53(b) + w21_fa2a9e__init_c54(b) in
  let _s_fst = w21_fa2a9e__init_c55(b) + w21_fa2a9e__init_c56(b) in
  let _s_fgate = w21_fa2a9e__init_c57(b) + w21_fa2a9e__init_c58(b) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Implements adp gate.
fn adp_gate(nodes:int, max_n:int, depth:int, max_d:int, routes:int, max_r:int, has_exec:int, has_eval:int) -> int =
  (max_n <= 0 || nodes > max_n) ? 1 :
  ((max_d <= 0 || depth > max_d) ? 2 :
  ((max_r < 0 || routes > max_r) ? 3 :
  (has_exec != 0 ? 4 :
  (has_eval != 0 ? 5 : 0))));

/// Implements adp selftest.
fn adp_selftest() -> int =
  (adp_gate(120, 5000, 8, 64, 12, 256, 0, 0) == 0 ? 1 : 0) +
  (adp_gate(5000, 5000, 64, 64, 0, 0, 0, 0) == 0 ? 1 : 0) +
  (adp_gate(5001, 5000, 8, 64, 12, 256, 0, 0) == 1 ? 1 : 0) +
  (adp_gate(120, 0, 8, 64, 12, 256, 0, 0) == 1 ? 1 : 0) +
  (adp_gate(120, 5000, 65, 64, 12, 256, 0, 0) == 2 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 0, 12, 256, 0, 0) == 2 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 257, 256, 0, 0) == 3 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 12, 256, 1, 0) == 4 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 12, 256, 0, 1) == 5 ? 1 : 0) +
  (adp_gate(9000, 5000, 99, 64, 999, 256, 1, 1) == 1 ? 1 : 0) +
  (adp_gate(120, 5000, 99, 64, 999, 256, 1, 1) == 2 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 999, 256, 1, 1) == 3 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 12, 256, 2, 1) == 4 ? 1 : 0) +
  (adp_gate(120, 5000, 8, 64, 12, 256, 0, 3) == 5 ? 1 : 0);

effect(write)
/// Runs adp gate.
fn run_adp_gate(b:int) -> int =
  let a2 = w21_fa2a9e_parse_nn(b, 2) in
  let a3 = w21_fa2a9e_parse_nn(b, 3) in
  let a4 = w21_fa2a9e_parse_nn(b, 4) in
  let a5 = w21_fa2a9e_parse_nn(b, 5) in
  let a6 = w21_fa2a9e_parse_nn(b, 6) in
  let a7 = w21_fa2a9e_parse_nn(b, 7) in
  let a8 = w21_fa2a9e_parse_nn(b, 8) in
  let a9 = w21_fa2a9e_parse_nn(b, 9) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0)
    ? w21_fa2a9e_emit_str(b, 4432, 16, 2)
    : (let rc = adp_gate(a2, a3, a4, a5, a6, a7, a8, a9) in
      rc == 0 ? w21_fa2a9e_emit_str(b, 4160, 28, 0) :
      (rc == 1 ? w21_fa2a9e_emit_str(b, 4192, 42, 1) :
      (rc == 2 ? w21_fa2a9e_emit_str(b, 4240, 42, 1) :
      (rc == 3 ? w21_fa2a9e_emit_str(b, 4288, 44, 1) :
      (rc == 4 ? w21_fa2a9e_emit_str(b, 4336, 44, 1) :
      w21_fa2a9e_emit_str(b, 4384, 44, 1))))));

effect(write)
/// Implements w21 fa2a9e dispatch.
fn w21_fa2a9e_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_fa2a9e_emit_str(b, 4432, 16, 2) : (
    w21_fa2a9e_eq_arg(b, 1, 4456) == 1
      ? (adp_selftest() == 14 ? w21_fa2a9e_emit_str(b, 4096, 52, 0) : 1)
      : (w21_fa2a9e_eq_arg(b, 1, 4472) == 1 && ac == 10
        ? run_adp_gate(b)
        : w21_fa2a9e_emit_str(b, 4432, 16, 2))
  );

effect(mmap, write)
/// CLI entry point.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_fa2a9e_init_strings(b) in
  bi != 999999999 ? w21_fa2a9e_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
