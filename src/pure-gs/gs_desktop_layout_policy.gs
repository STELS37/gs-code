// Pure-GS zero-libc policy core for src/native-app-desktop.py (1016 L)
effect(write)
/// Implements w23 gs desktop layout policy b10970 fx write.
fn w23_gs_desktop_layout_policy_b10970_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Implements w21 b10970 step parse nn.
fn w21_b10970_step_parse_nn(b:int, i:int) -> int =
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

/// Implements w21 b10970 parse nn.
fn w21_b10970_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_b10970_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Implements w21 b10970 step cmp str.
fn w21_b10970_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Implements w21 b10970 eq arg.
fn w21_b10970_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_b10970_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Implements w21 b10970 emit str.
fn w21_b10970_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w23_gs_desktop_layout_policy_b10970_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
/// Implements w21 b10970 init c0.
fn w21_b10970__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 68) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 83);
effect(mmap)
/// Implements w21 b10970 init c1.
fn w21_b10970__init_c1(b:int) -> int = buf_set_byte(b, 4102, 75) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 80) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 76);
effect(mmap)
/// Implements w21 b10970 init c2.
fn w21_b10970__init_c2(b:int) -> int = buf_set_byte(b, 4108, 65) + buf_set_byte(b, 4109, 89) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 85) + buf_set_byte(b, 4112, 84) + buf_set_byte(b, 4113, 95);
effect(mmap)
/// Implements w21 b10970 init c3.
fn w21_b10970__init_c3(b:int) -> int = buf_set_byte(b, 4114, 80) + buf_set_byte(b, 4115, 79) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 73) + buf_set_byte(b, 4118, 67) + buf_set_byte(b, 4119, 89);
effect(mmap)
/// Implements w21 b10970 init c4.
fn w21_b10970__init_c4(b:int) -> int = buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 70) + buf_set_byte(b, 4125, 84);
effect(mmap)
/// Implements w21 b10970 init c5.
fn w21_b10970__init_c5(b:int) -> int = buf_set_byte(b, 4126, 69) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 61) + buf_set_byte(b, 4130, 80) + buf_set_byte(b, 4131, 65);
effect(mmap)
/// Implements w21 b10970 init c6.
fn w21_b10970__init_c6(b:int) -> int = buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 32) + buf_set_byte(b, 4135, 112) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 115);
effect(mmap)
/// Implements w21 b10970 init c7.
fn w21_b10970__init_c7(b:int) -> int = buf_set_byte(b, 4138, 115) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 49) + buf_set_byte(b, 4141, 52) + buf_set_byte(b, 4142, 32) + buf_set_byte(b, 4143, 102);
effect(mmap)
/// Implements w21 b10970 init c8.
fn w21_b10970__init_c8(b:int) -> int = buf_set_byte(b, 4144, 97) + buf_set_byte(b, 4145, 105) + buf_set_byte(b, 4146, 108) + buf_set_byte(b, 4147, 61) + buf_set_byte(b, 4148, 48) + buf_set_byte(b, 4149, 10);
effect(mmap)
/// Implements w21 b10970 init c9.
fn w21_b10970__init_c9(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 68) + buf_set_byte(b, 4164, 69) + buf_set_byte(b, 4165, 83);
effect(mmap)
/// Implements w21 b10970 init c10.
fn w21_b10970__init_c10(b:int) -> int = buf_set_byte(b, 4166, 75) + buf_set_byte(b, 4167, 84) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 80) + buf_set_byte(b, 4170, 95) + buf_set_byte(b, 4171, 76);
effect(mmap)
/// Implements w21 b10970 init c11.
fn w21_b10970__init_c11(b:int) -> int = buf_set_byte(b, 4172, 65) + buf_set_byte(b, 4173, 89) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 85) + buf_set_byte(b, 4176, 84) + buf_set_byte(b, 4177, 95);
effect(mmap)
/// Implements w21 b10970 init c12.
fn w21_b10970__init_c12(b:int) -> int = buf_set_byte(b, 4178, 80) + buf_set_byte(b, 4179, 79) + buf_set_byte(b, 4180, 76) + buf_set_byte(b, 4181, 73) + buf_set_byte(b, 4182, 67) + buf_set_byte(b, 4183, 89);
effect(mmap)
/// Implements w21 b10970 init c13.
fn w21_b10970__init_c13(b:int) -> int = buf_set_byte(b, 4184, 61) + buf_set_byte(b, 4185, 80) + buf_set_byte(b, 4186, 65) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 10);
effect(mmap)
/// Implements w21 b10970 init c14.
fn w21_b10970__init_c14(b:int) -> int = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 68) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 83);
effect(mmap)
/// Implements w21 b10970 init c15.
fn w21_b10970__init_c15(b:int) -> int = buf_set_byte(b, 4198, 75) + buf_set_byte(b, 4199, 84) + buf_set_byte(b, 4200, 79) + buf_set_byte(b, 4201, 80) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 76);
effect(mmap)
/// Implements w21 b10970 init c16.
fn w21_b10970__init_c16(b:int) -> int = buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 89) + buf_set_byte(b, 4206, 79) + buf_set_byte(b, 4207, 85) + buf_set_byte(b, 4208, 84) + buf_set_byte(b, 4209, 95);
effect(mmap)
/// Implements w21 b10970 init c17.
fn w21_b10970__init_c17(b:int) -> int = buf_set_byte(b, 4210, 80) + buf_set_byte(b, 4211, 79) + buf_set_byte(b, 4212, 76) + buf_set_byte(b, 4213, 73) + buf_set_byte(b, 4214, 67) + buf_set_byte(b, 4215, 89);
effect(mmap)
/// Implements w21 b10970 init c18.
fn w21_b10970__init_c18(b:int) -> int = buf_set_byte(b, 4216, 61) + buf_set_byte(b, 4217, 70) + buf_set_byte(b, 4218, 65) + buf_set_byte(b, 4219, 73) + buf_set_byte(b, 4220, 76) + buf_set_byte(b, 4221, 32);
effect(mmap)
/// Implements w21 b10970 init c19.
fn w21_b10970__init_c19(b:int) -> int = buf_set_byte(b, 4222, 69) + buf_set_byte(b, 4223, 82) + buf_set_byte(b, 4224, 82) + buf_set_byte(b, 4225, 95) + buf_set_byte(b, 4226, 86) + buf_set_byte(b, 4227, 73);
effect(mmap)
/// Implements w21 b10970 init c20.
fn w21_b10970__init_c20(b:int) -> int = buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 87) + buf_set_byte(b, 4230, 80) + buf_set_byte(b, 4231, 79) + buf_set_byte(b, 4232, 82) + buf_set_byte(b, 4233, 84);
effect(mmap)
/// Implements w21 b10970 init c21.
fn w21_b10970__init_c21(b:int) -> int = buf_set_byte(b, 4234, 95) + buf_set_byte(b, 4235, 66) + buf_set_byte(b, 4236, 79) + buf_set_byte(b, 4237, 85) + buf_set_byte(b, 4238, 78) + buf_set_byte(b, 4239, 68);
effect(mmap)
/// Implements w21 b10970 init c22.
fn w21_b10970__init_c22(b:int) -> int = buf_set_byte(b, 4240, 83) + buf_set_byte(b, 4241, 10);
effect(mmap)
/// Implements w21 b10970 init c23.
fn w21_b10970__init_c23(b:int) -> int = buf_set_byte(b, 4248, 71) + buf_set_byte(b, 4249, 83) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 68) + buf_set_byte(b, 4252, 69) + buf_set_byte(b, 4253, 83);
effect(mmap)
/// Implements w21 b10970 init c24.
fn w21_b10970__init_c24(b:int) -> int = buf_set_byte(b, 4254, 75) + buf_set_byte(b, 4255, 84) + buf_set_byte(b, 4256, 79) + buf_set_byte(b, 4257, 80) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 76);
effect(mmap)
/// Implements w21 b10970 init c25.
fn w21_b10970__init_c25(b:int) -> int = buf_set_byte(b, 4260, 65) + buf_set_byte(b, 4261, 89) + buf_set_byte(b, 4262, 79) + buf_set_byte(b, 4263, 85) + buf_set_byte(b, 4264, 84) + buf_set_byte(b, 4265, 95);
effect(mmap)
/// Implements w21 b10970 init c26.
fn w21_b10970__init_c26(b:int) -> int = buf_set_byte(b, 4266, 80) + buf_set_byte(b, 4267, 79) + buf_set_byte(b, 4268, 76) + buf_set_byte(b, 4269, 73) + buf_set_byte(b, 4270, 67) + buf_set_byte(b, 4271, 89);
effect(mmap)
/// Implements w21 b10970 init c27.
fn w21_b10970__init_c27(b:int) -> int = buf_set_byte(b, 4272, 61) + buf_set_byte(b, 4273, 70) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 32);
effect(mmap)
/// Implements w21 b10970 init c28.
fn w21_b10970__init_c28(b:int) -> int = buf_set_byte(b, 4278, 69) + buf_set_byte(b, 4279, 82) + buf_set_byte(b, 4280, 82) + buf_set_byte(b, 4281, 95) + buf_set_byte(b, 4282, 71) + buf_set_byte(b, 4283, 82);
effect(mmap)
/// Implements w21 b10970 init c29.
fn w21_b10970__init_c29(b:int) -> int = buf_set_byte(b, 4284, 73) + buf_set_byte(b, 4285, 68) + buf_set_byte(b, 4286, 95) + buf_set_byte(b, 4287, 80) + buf_set_byte(b, 4288, 82) + buf_set_byte(b, 4289, 69);
effect(mmap)
/// Implements w21 b10970 init c30.
fn w21_b10970__init_c30(b:int) -> int = buf_set_byte(b, 4290, 67) + buf_set_byte(b, 4291, 79) + buf_set_byte(b, 4292, 78) + buf_set_byte(b, 4293, 68) + buf_set_byte(b, 4294, 10);
effect(mmap)
/// Implements w21 b10970 init c31.
fn w21_b10970__init_c31(b:int) -> int = buf_set_byte(b, 4304, 71) + buf_set_byte(b, 4305, 83) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 68) + buf_set_byte(b, 4308, 69) + buf_set_byte(b, 4309, 83);
effect(mmap)
/// Implements w21 b10970 init c32.
fn w21_b10970__init_c32(b:int) -> int = buf_set_byte(b, 4310, 75) + buf_set_byte(b, 4311, 84) + buf_set_byte(b, 4312, 79) + buf_set_byte(b, 4313, 80) + buf_set_byte(b, 4314, 95) + buf_set_byte(b, 4315, 76);
effect(mmap)
/// Implements w21 b10970 init c33.
fn w21_b10970__init_c33(b:int) -> int = buf_set_byte(b, 4316, 65) + buf_set_byte(b, 4317, 89) + buf_set_byte(b, 4318, 79) + buf_set_byte(b, 4319, 85) + buf_set_byte(b, 4320, 84) + buf_set_byte(b, 4321, 95);
effect(mmap)
/// Implements w21 b10970 init c34.
fn w21_b10970__init_c34(b:int) -> int = buf_set_byte(b, 4322, 80) + buf_set_byte(b, 4323, 79) + buf_set_byte(b, 4324, 76) + buf_set_byte(b, 4325, 73) + buf_set_byte(b, 4326, 67) + buf_set_byte(b, 4327, 89);
effect(mmap)
/// Implements w21 b10970 init c35.
fn w21_b10970__init_c35(b:int) -> int = buf_set_byte(b, 4328, 61) + buf_set_byte(b, 4329, 70) + buf_set_byte(b, 4330, 65) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 76) + buf_set_byte(b, 4333, 32);
effect(mmap)
/// Implements w21 b10970 init c36.
fn w21_b10970__init_c36(b:int) -> int = buf_set_byte(b, 4334, 69) + buf_set_byte(b, 4335, 82) + buf_set_byte(b, 4336, 82) + buf_set_byte(b, 4337, 95) + buf_set_byte(b, 4338, 71) + buf_set_byte(b, 4339, 82);
effect(mmap)
/// Implements w21 b10970 init c37.
fn w21_b10970__init_c37(b:int) -> int = buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 68) + buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 79) + buf_set_byte(b, 4344, 86) + buf_set_byte(b, 4345, 69);
effect(mmap)
/// Implements w21 b10970 init c38.
fn w21_b10970__init_c38(b:int) -> int = buf_set_byte(b, 4346, 82) + buf_set_byte(b, 4347, 70) + buf_set_byte(b, 4348, 76) + buf_set_byte(b, 4349, 79) + buf_set_byte(b, 4350, 87) + buf_set_byte(b, 4351, 10);
effect(mmap)
/// Implements w21 b10970 init c39.
fn w21_b10970__init_c39(b:int) -> int = buf_set_byte(b, 4360, 71) + buf_set_byte(b, 4361, 83) + buf_set_byte(b, 4362, 95) + buf_set_byte(b, 4363, 68) + buf_set_byte(b, 4364, 69) + buf_set_byte(b, 4365, 83);
effect(mmap)
/// Implements w21 b10970 init c40.
fn w21_b10970__init_c40(b:int) -> int = buf_set_byte(b, 4366, 75) + buf_set_byte(b, 4367, 84) + buf_set_byte(b, 4368, 79) + buf_set_byte(b, 4369, 80) + buf_set_byte(b, 4370, 95) + buf_set_byte(b, 4371, 76);
effect(mmap)
/// Implements w21 b10970 init c41.
fn w21_b10970__init_c41(b:int) -> int = buf_set_byte(b, 4372, 65) + buf_set_byte(b, 4373, 89) + buf_set_byte(b, 4374, 79) + buf_set_byte(b, 4375, 85) + buf_set_byte(b, 4376, 84) + buf_set_byte(b, 4377, 95);
effect(mmap)
/// Implements w21 b10970 init c42.
fn w21_b10970__init_c42(b:int) -> int = buf_set_byte(b, 4378, 80) + buf_set_byte(b, 4379, 79) + buf_set_byte(b, 4380, 76) + buf_set_byte(b, 4381, 73) + buf_set_byte(b, 4382, 67) + buf_set_byte(b, 4383, 89);
effect(mmap)
/// Implements w21 b10970 init c43.
fn w21_b10970__init_c43(b:int) -> int = buf_set_byte(b, 4384, 61) + buf_set_byte(b, 4385, 70) + buf_set_byte(b, 4386, 65) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 76) + buf_set_byte(b, 4389, 32);
effect(mmap)
/// Implements w21 b10970 init c44.
fn w21_b10970__init_c44(b:int) -> int = buf_set_byte(b, 4390, 69) + buf_set_byte(b, 4391, 82) + buf_set_byte(b, 4392, 82) + buf_set_byte(b, 4393, 95) + buf_set_byte(b, 4394, 77) + buf_set_byte(b, 4395, 83);
effect(mmap)
/// Implements w21 b10970 init c45.
fn w21_b10970__init_c45(b:int) -> int = buf_set_byte(b, 4396, 71) + buf_set_byte(b, 4397, 95) + buf_set_byte(b, 4398, 83) + buf_set_byte(b, 4399, 73) + buf_set_byte(b, 4400, 90) + buf_set_byte(b, 4401, 69);
effect(mmap)
/// Implements w21 b10970 init c46.
fn w21_b10970__init_c46(b:int) -> int = buf_set_byte(b, 4402, 10);
effect(mmap)
/// Implements w21 b10970 init c47.
fn w21_b10970__init_c47(b:int) -> int = buf_set_byte(b, 4416, 69) + buf_set_byte(b, 4417, 82) + buf_set_byte(b, 4418, 82) + buf_set_byte(b, 4419, 95) + buf_set_byte(b, 4420, 73) + buf_set_byte(b, 4421, 78);
effect(mmap)
/// Implements w21 b10970 init c48.
fn w21_b10970__init_c48(b:int) -> int = buf_set_byte(b, 4422, 86) + buf_set_byte(b, 4423, 65) + buf_set_byte(b, 4424, 76) + buf_set_byte(b, 4425, 73) + buf_set_byte(b, 4426, 68) + buf_set_byte(b, 4427, 95);
effect(mmap)
/// Implements w21 b10970 init c49.
fn w21_b10970__init_c49(b:int) -> int = buf_set_byte(b, 4428, 65) + buf_set_byte(b, 4429, 82) + buf_set_byte(b, 4430, 71) + buf_set_byte(b, 4431, 10);
effect(mmap)
/// Implements w21 b10970 init c50.
fn w21_b10970__init_c50(b:int) -> int = buf_set_byte(b, 4440, 45) + buf_set_byte(b, 4441, 45) + buf_set_byte(b, 4442, 115) + buf_set_byte(b, 4443, 101) + buf_set_byte(b, 4444, 108) + buf_set_byte(b, 4445, 102);
effect(mmap)
/// Implements w21 b10970 init c51.
fn w21_b10970__init_c51(b:int) -> int = buf_set_byte(b, 4446, 116) + buf_set_byte(b, 4447, 101) + buf_set_byte(b, 4448, 115) + buf_set_byte(b, 4449, 116) + buf_set_byte(b, 4450, 0);
effect(mmap)
/// Implements w21 b10970 init c52.
fn w21_b10970__init_c52(b:int) -> int = buf_set_byte(b, 4456, 45) + buf_set_byte(b, 4457, 45) + buf_set_byte(b, 4458, 99) + buf_set_byte(b, 4459, 104) + buf_set_byte(b, 4460, 101) + buf_set_byte(b, 4461, 99);
effect(mmap)
/// Implements w21 b10970 init c53.
fn w21_b10970__init_c53(b:int) -> int = buf_set_byte(b, 4462, 107) + buf_set_byte(b, 4463, 45) + buf_set_byte(b, 4464, 108) + buf_set_byte(b, 4465, 97) + buf_set_byte(b, 4466, 121) + buf_set_byte(b, 4467, 111);
effect(mmap)
/// Implements w21 b10970 init c54.
fn w21_b10970__init_c54(b:int) -> int = buf_set_byte(b, 4468, 117) + buf_set_byte(b, 4469, 116) + buf_set_byte(b, 4470, 0);

effect(mmap)
/// Implements w21 b10970 init strings.
fn w21_b10970_init_strings(b:int) -> int =
  let _s_st = w21_b10970__init_c0(b) + w21_b10970__init_c1(b) + w21_b10970__init_c2(b) + w21_b10970__init_c3(b) + w21_b10970__init_c4(b) + w21_b10970__init_c5(b) + w21_b10970__init_c6(b) + w21_b10970__init_c7(b) + w21_b10970__init_c8(b) in
  let _s_ok = w21_b10970__init_c9(b) + w21_b10970__init_c10(b) + w21_b10970__init_c11(b) + w21_b10970__init_c12(b) + w21_b10970__init_c13(b) in
  let _s_e1 = w21_b10970__init_c14(b) + w21_b10970__init_c15(b) + w21_b10970__init_c16(b) + w21_b10970__init_c17(b) + w21_b10970__init_c18(b) + w21_b10970__init_c19(b) + w21_b10970__init_c20(b) + w21_b10970__init_c21(b) + w21_b10970__init_c22(b) in
  let _s_e2 = w21_b10970__init_c23(b) + w21_b10970__init_c24(b) + w21_b10970__init_c25(b) + w21_b10970__init_c26(b) + w21_b10970__init_c27(b) + w21_b10970__init_c28(b) + w21_b10970__init_c29(b) + w21_b10970__init_c30(b) in
  let _s_e3 = w21_b10970__init_c31(b) + w21_b10970__init_c32(b) + w21_b10970__init_c33(b) + w21_b10970__init_c34(b) + w21_b10970__init_c35(b) + w21_b10970__init_c36(b) + w21_b10970__init_c37(b) + w21_b10970__init_c38(b) in
  let _s_e4 = w21_b10970__init_c39(b) + w21_b10970__init_c40(b) + w21_b10970__init_c41(b) + w21_b10970__init_c42(b) + w21_b10970__init_c43(b) + w21_b10970__init_c44(b) + w21_b10970__init_c45(b) + w21_b10970__init_c46(b) in
  let _s_arg = w21_b10970__init_c47(b) + w21_b10970__init_c48(b) + w21_b10970__init_c49(b) in
  let _s_fst = w21_b10970__init_c50(b) + w21_b10970__init_c51(b) in
  let _s_fchk = w21_b10970__init_c52(b) + w21_b10970__init_c53(b) + w21_b10970__init_c54(b) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

/// Implements dl check.
fn dl_check(w:int, h:int, cols:int, min_c:int, gap:int, msg_b:int) -> int =
  (w <= 0 || h <= 0 || w > 16384 || h > 16384) ? 1 :
  ((cols < 1 || min_c < 1 || gap < 0) ? 2 :
  ((cols * (min_c + gap) - gap) > w ? 3 :
  ((msg_b <= 0 || msg_b > 1048576) ? 4 : 0)));

/// Implements dl selftest.
fn dl_selftest() -> int =
  (dl_check(1280, 720, 4, 220, 16, 4096) == 0 ? 1 : 0) +
  (dl_check(1920, 1080, 1, 220, 0, 1) == 0 ? 1 : 0) +
  (dl_check(16384, 16384, 8, 1000, 16, 1048576) == 0 ? 1 : 0) +
  (dl_check(0, 720, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 0, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(16385, 720, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 16385, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 720, 0, 220, 16, 4096) == 2 ? 1 : 0) +
  (dl_check(1280, 720, 4, 0, 16, 4096) == 2 ? 1 : 0) +
  (dl_check(800, 600, 4, 220, 16, 4096) == 3 ? 1 : 0) +
  (dl_check(927, 600, 4, 220, 16, 4096) == 3 ? 1 : 0) +
  (dl_check(928, 600, 4, 220, 16, 4096) == 0 ? 1 : 0) +
  (dl_check(1280, 720, 4, 220, 16, 0) == 4 ? 1 : 0) +
  (dl_check(1280, 720, 4, 220, 16, 1048577) == 4 ? 1 : 0);

effect(write)
/// Runs dl.
fn run_dl(b:int) -> int =
  let a2 = w21_b10970_parse_nn(b, 2) in
  let a3 = w21_b10970_parse_nn(b, 3) in
  let a4 = w21_b10970_parse_nn(b, 4) in
  let a5 = w21_b10970_parse_nn(b, 5) in
  let a6 = w21_b10970_parse_nn(b, 6) in
  let a7 = w21_b10970_parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? w21_b10970_emit_str(b, 4416, 16, 2)
    : (let rc = dl_check(a2, a3, a4, a5, a6, a7) in
      rc == 0 ? w21_b10970_emit_str(b, 4160, 30, 0) :
      (rc == 1 ? w21_b10970_emit_str(b, 4192, 50, 1) :
      (rc == 2 ? w21_b10970_emit_str(b, 4248, 47, 1) :
      (rc == 3 ? w21_b10970_emit_str(b, 4304, 48, 1) :
      w21_b10970_emit_str(b, 4360, 43, 1)))));

effect(write)
/// Implements w21 b10970 dispatch.
fn w21_b10970_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_b10970_emit_str(b, 4416, 16, 2) : (
    w21_b10970_eq_arg(b, 1, 4440) == 1
      ? (dl_selftest() == 14 ? w21_b10970_emit_str(b, 4096, 54, 0) : 1)
      : (w21_b10970_eq_arg(b, 1, 4456) == 1 && ac == 8
        ? run_dl(b)
        : w21_b10970_emit_str(b, 4416, 16, 2))
  );

effect(mmap, write)
/// CLI entry point.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_b10970_init_strings(b) in
  bi != 999999999 ? w21_b10970_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
