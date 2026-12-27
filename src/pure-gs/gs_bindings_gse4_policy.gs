// Pure-GS zero-libc policy core for bindings/gse4/gse4_http_json_client.mjs and gse4_unix_sock_client.mjs
effect(write)
/// Writes/updates w22 gs bindings gse4 policy 496afb fx write (3 args) -> int.
fn w22_gs_bindings_gse4_policy_496afb_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Reads/parses w21 496afb step parse nn (2 args) -> int.
fn w21_496afb_step_parse_nn(b:int, i:int) -> int =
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

/// Reads/parses w21 496afb parse nn (2 args) -> int.
fn w21_496afb_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_496afb_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Executes w21 496afb step cmp str (2 args) -> int.
fn w21_496afb_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Implements w21 496afb eq arg (3 args) -> int.
fn w21_496afb_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_496afb_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes/updates w21 496afb emit str (4 args) -> int.
fn w21_496afb_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_gs_bindings_gse4_policy_496afb_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
/// Initializes w21 496afb init c0 (1 arg) -> int.
fn w21_496afb__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 66) + buf_set_byte(b, 4100, 73) + buf_set_byte(b, 4101, 78);
effect(mmap)
/// Initializes w21 496afb init c1 (1 arg) -> int.
fn w21_496afb__init_c1(b:int) -> int = buf_set_byte(b, 4102, 68) + buf_set_byte(b, 4103, 73) + buf_set_byte(b, 4104, 78) + buf_set_byte(b, 4105, 71) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95);
effect(mmap)
/// Initializes w21 496afb init c2 (1 arg) -> int.
fn w21_496afb__init_c2(b:int) -> int = buf_set_byte(b, 4108, 71) + buf_set_byte(b, 4109, 83) + buf_set_byte(b, 4110, 69) + buf_set_byte(b, 4111, 52) + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 80);
effect(mmap)
/// Initializes w21 496afb init c3 (1 arg) -> int.
fn w21_496afb__init_c3(b:int) -> int = buf_set_byte(b, 4114, 79) + buf_set_byte(b, 4115, 76) + buf_set_byte(b, 4116, 73) + buf_set_byte(b, 4117, 67) + buf_set_byte(b, 4118, 89) + buf_set_byte(b, 4119, 95);
effect(mmap)
/// Initializes w21 496afb init c4 (1 arg) -> int.
fn w21_496afb__init_c4(b:int) -> int = buf_set_byte(b, 4120, 83) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 76) + buf_set_byte(b, 4123, 70) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 69);
effect(mmap)
/// Initializes w21 496afb init c5 (1 arg) -> int.
fn w21_496afb__init_c5(b:int) -> int = buf_set_byte(b, 4126, 83) + buf_set_byte(b, 4127, 84) + buf_set_byte(b, 4128, 61) + buf_set_byte(b, 4129, 80) + buf_set_byte(b, 4130, 65) + buf_set_byte(b, 4131, 83);
effect(mmap)
/// Initializes w21 496afb init c6 (1 arg) -> int.
fn w21_496afb__init_c6(b:int) -> int = buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 32) + buf_set_byte(b, 4134, 112) + buf_set_byte(b, 4135, 97) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 115);
effect(mmap)
/// Initializes w21 496afb init c7 (1 arg) -> int.
fn w21_496afb__init_c7(b:int) -> int = buf_set_byte(b, 4138, 61) + buf_set_byte(b, 4139, 49) + buf_set_byte(b, 4140, 52) + buf_set_byte(b, 4141, 32) + buf_set_byte(b, 4142, 102) + buf_set_byte(b, 4143, 97);
effect(mmap)
/// Initializes w21 496afb init c8 (1 arg) -> int.
fn w21_496afb__init_c8(b:int) -> int = buf_set_byte(b, 4144, 105) + buf_set_byte(b, 4145, 108) + buf_set_byte(b, 4146, 61) + buf_set_byte(b, 4147, 48) + buf_set_byte(b, 4148, 10);
effect(mmap)
/// Initializes w21 496afb init c9 (1 arg) -> int.
fn w21_496afb__init_c9(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 66) + buf_set_byte(b, 4164, 73) + buf_set_byte(b, 4165, 78);
effect(mmap)
/// Initializes w21 496afb init c10 (1 arg) -> int.
fn w21_496afb__init_c10(b:int) -> int = buf_set_byte(b, 4166, 68) + buf_set_byte(b, 4167, 73) + buf_set_byte(b, 4168, 78) + buf_set_byte(b, 4169, 71) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95);
effect(mmap)
/// Initializes w21 496afb init c11 (1 arg) -> int.
fn w21_496afb__init_c11(b:int) -> int = buf_set_byte(b, 4172, 71) + buf_set_byte(b, 4173, 83) + buf_set_byte(b, 4174, 69) + buf_set_byte(b, 4175, 52) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 80);
effect(mmap)
/// Initializes w21 496afb init c12 (1 arg) -> int.
fn w21_496afb__init_c12(b:int) -> int = buf_set_byte(b, 4178, 79) + buf_set_byte(b, 4179, 76) + buf_set_byte(b, 4180, 73) + buf_set_byte(b, 4181, 67) + buf_set_byte(b, 4182, 89) + buf_set_byte(b, 4183, 61);
effect(mmap)
/// Initializes w21 496afb init c13 (1 arg) -> int.
fn w21_496afb__init_c13(b:int) -> int = buf_set_byte(b, 4184, 80) + buf_set_byte(b, 4185, 65) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 10);
effect(mmap)
/// Initializes w21 496afb init c14 (1 arg) -> int.
fn w21_496afb__init_c14(b:int) -> int = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 66) + buf_set_byte(b, 4196, 73) + buf_set_byte(b, 4197, 78);
effect(mmap)
/// Initializes w21 496afb init c15 (1 arg) -> int.
fn w21_496afb__init_c15(b:int) -> int = buf_set_byte(b, 4198, 68) + buf_set_byte(b, 4199, 73) + buf_set_byte(b, 4200, 78) + buf_set_byte(b, 4201, 71) + buf_set_byte(b, 4202, 83) + buf_set_byte(b, 4203, 95);
effect(mmap)
/// Initializes w21 496afb init c16 (1 arg) -> int.
fn w21_496afb__init_c16(b:int) -> int = buf_set_byte(b, 4204, 71) + buf_set_byte(b, 4205, 83) + buf_set_byte(b, 4206, 69) + buf_set_byte(b, 4207, 52) + buf_set_byte(b, 4208, 95) + buf_set_byte(b, 4209, 80);
effect(mmap)
/// Initializes w21 496afb init c17 (1 arg) -> int.
fn w21_496afb__init_c17(b:int) -> int = buf_set_byte(b, 4210, 79) + buf_set_byte(b, 4211, 76) + buf_set_byte(b, 4212, 73) + buf_set_byte(b, 4213, 67) + buf_set_byte(b, 4214, 89) + buf_set_byte(b, 4215, 61);
effect(mmap)
/// Initializes w21 496afb init c18 (1 arg) -> int.
fn w21_496afb__init_c18(b:int) -> int = buf_set_byte(b, 4216, 70) + buf_set_byte(b, 4217, 65) + buf_set_byte(b, 4218, 73) + buf_set_byte(b, 4219, 76) + buf_set_byte(b, 4220, 32) + buf_set_byte(b, 4221, 69);
effect(mmap)
/// Initializes w21 496afb init c19 (1 arg) -> int.
fn w21_496afb__init_c19(b:int) -> int = buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 82) + buf_set_byte(b, 4224, 95) + buf_set_byte(b, 4225, 66) + buf_set_byte(b, 4226, 65) + buf_set_byte(b, 4227, 68);
effect(mmap)
/// Initializes w21 496afb init c20 (1 arg) -> int.
fn w21_496afb__init_c20(b:int) -> int = buf_set_byte(b, 4228, 95) + buf_set_byte(b, 4229, 77) + buf_set_byte(b, 4230, 65) + buf_set_byte(b, 4231, 71) + buf_set_byte(b, 4232, 73) + buf_set_byte(b, 4233, 67);
effect(mmap)
/// Initializes w21 496afb init c21 (1 arg) -> int.
fn w21_496afb__init_c21(b:int) -> int = buf_set_byte(b, 4234, 10);
effect(mmap)
/// Initializes w21 496afb init c22 (1 arg) -> int.
fn w21_496afb__init_c22(b:int) -> int = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 66) + buf_set_byte(b, 4244, 73) + buf_set_byte(b, 4245, 78);
effect(mmap)
/// Initializes w21 496afb init c23 (1 arg) -> int.
fn w21_496afb__init_c23(b:int) -> int = buf_set_byte(b, 4246, 68) + buf_set_byte(b, 4247, 73) + buf_set_byte(b, 4248, 78) + buf_set_byte(b, 4249, 71) + buf_set_byte(b, 4250, 83) + buf_set_byte(b, 4251, 95);
effect(mmap)
/// Initializes w21 496afb init c24 (1 arg) -> int.
fn w21_496afb__init_c24(b:int) -> int = buf_set_byte(b, 4252, 71) + buf_set_byte(b, 4253, 83) + buf_set_byte(b, 4254, 69) + buf_set_byte(b, 4255, 52) + buf_set_byte(b, 4256, 95) + buf_set_byte(b, 4257, 80);
effect(mmap)
/// Initializes w21 496afb init c25 (1 arg) -> int.
fn w21_496afb__init_c25(b:int) -> int = buf_set_byte(b, 4258, 79) + buf_set_byte(b, 4259, 76) + buf_set_byte(b, 4260, 73) + buf_set_byte(b, 4261, 67) + buf_set_byte(b, 4262, 89) + buf_set_byte(b, 4263, 61);
effect(mmap)
/// Initializes w21 496afb init c26 (1 arg) -> int.
fn w21_496afb__init_c26(b:int) -> int = buf_set_byte(b, 4264, 70) + buf_set_byte(b, 4265, 65) + buf_set_byte(b, 4266, 73) + buf_set_byte(b, 4267, 76) + buf_set_byte(b, 4268, 32) + buf_set_byte(b, 4269, 69);
effect(mmap)
/// Initializes w21 496afb init c27 (1 arg) -> int.
fn w21_496afb__init_c27(b:int) -> int = buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 82) + buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 66) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 68);
effect(mmap)
/// Initializes w21 496afb init c28 (1 arg) -> int.
fn w21_496afb__init_c28(b:int) -> int = buf_set_byte(b, 4276, 95) + buf_set_byte(b, 4277, 86) + buf_set_byte(b, 4278, 69) + buf_set_byte(b, 4279, 82) + buf_set_byte(b, 4280, 83) + buf_set_byte(b, 4281, 73);
effect(mmap)
/// Initializes w21 496afb init c29 (1 arg) -> int.
fn w21_496afb__init_c29(b:int) -> int = buf_set_byte(b, 4282, 79) + buf_set_byte(b, 4283, 78) + buf_set_byte(b, 4284, 10);
effect(mmap)
/// Initializes w21 496afb init c30 (1 arg) -> int.
fn w21_496afb__init_c30(b:int) -> int = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 66) + buf_set_byte(b, 4292, 73) + buf_set_byte(b, 4293, 78);
effect(mmap)
/// Initializes w21 496afb init c31 (1 arg) -> int.
fn w21_496afb__init_c31(b:int) -> int = buf_set_byte(b, 4294, 68) + buf_set_byte(b, 4295, 73) + buf_set_byte(b, 4296, 78) + buf_set_byte(b, 4297, 71) + buf_set_byte(b, 4298, 83) + buf_set_byte(b, 4299, 95);
effect(mmap)
/// Initializes w21 496afb init c32 (1 arg) -> int.
fn w21_496afb__init_c32(b:int) -> int = buf_set_byte(b, 4300, 71) + buf_set_byte(b, 4301, 83) + buf_set_byte(b, 4302, 69) + buf_set_byte(b, 4303, 52) + buf_set_byte(b, 4304, 95) + buf_set_byte(b, 4305, 80);
effect(mmap)
/// Initializes w21 496afb init c33 (1 arg) -> int.
fn w21_496afb__init_c33(b:int) -> int = buf_set_byte(b, 4306, 79) + buf_set_byte(b, 4307, 76) + buf_set_byte(b, 4308, 73) + buf_set_byte(b, 4309, 67) + buf_set_byte(b, 4310, 89) + buf_set_byte(b, 4311, 61);
effect(mmap)
/// Initializes w21 496afb init c34 (1 arg) -> int.
fn w21_496afb__init_c34(b:int) -> int = buf_set_byte(b, 4312, 70) + buf_set_byte(b, 4313, 65) + buf_set_byte(b, 4314, 73) + buf_set_byte(b, 4315, 76) + buf_set_byte(b, 4316, 32) + buf_set_byte(b, 4317, 69);
effect(mmap)
/// Initializes w21 496afb init c35 (1 arg) -> int.
fn w21_496afb__init_c35(b:int) -> int = buf_set_byte(b, 4318, 82) + buf_set_byte(b, 4319, 82) + buf_set_byte(b, 4320, 95) + buf_set_byte(b, 4321, 82) + buf_set_byte(b, 4322, 69) + buf_set_byte(b, 4323, 81);
effect(mmap)
/// Initializes w21 496afb init c36 (1 arg) -> int.
fn w21_496afb__init_c36(b:int) -> int = buf_set_byte(b, 4324, 95) + buf_set_byte(b, 4325, 66) + buf_set_byte(b, 4326, 79) + buf_set_byte(b, 4327, 85) + buf_set_byte(b, 4328, 78) + buf_set_byte(b, 4329, 68);
effect(mmap)
/// Initializes w21 496afb init c37 (1 arg) -> int.
fn w21_496afb__init_c37(b:int) -> int = buf_set_byte(b, 4330, 83) + buf_set_byte(b, 4331, 10);
effect(mmap)
/// Initializes w21 496afb init c38 (1 arg) -> int.
fn w21_496afb__init_c38(b:int) -> int = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 66) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 78);
effect(mmap)
/// Initializes w21 496afb init c39 (1 arg) -> int.
fn w21_496afb__init_c39(b:int) -> int = buf_set_byte(b, 4342, 68) + buf_set_byte(b, 4343, 73) + buf_set_byte(b, 4344, 78) + buf_set_byte(b, 4345, 71) + buf_set_byte(b, 4346, 83) + buf_set_byte(b, 4347, 95);
effect(mmap)
/// Initializes w21 496afb init c40 (1 arg) -> int.
fn w21_496afb__init_c40(b:int) -> int = buf_set_byte(b, 4348, 71) + buf_set_byte(b, 4349, 83) + buf_set_byte(b, 4350, 69) + buf_set_byte(b, 4351, 52) + buf_set_byte(b, 4352, 95) + buf_set_byte(b, 4353, 80);
effect(mmap)
/// Initializes w21 496afb init c41 (1 arg) -> int.
fn w21_496afb__init_c41(b:int) -> int = buf_set_byte(b, 4354, 79) + buf_set_byte(b, 4355, 76) + buf_set_byte(b, 4356, 73) + buf_set_byte(b, 4357, 67) + buf_set_byte(b, 4358, 89) + buf_set_byte(b, 4359, 61);
effect(mmap)
/// Initializes w21 496afb init c42 (1 arg) -> int.
fn w21_496afb__init_c42(b:int) -> int = buf_set_byte(b, 4360, 70) + buf_set_byte(b, 4361, 65) + buf_set_byte(b, 4362, 73) + buf_set_byte(b, 4363, 76) + buf_set_byte(b, 4364, 32) + buf_set_byte(b, 4365, 69);
effect(mmap)
/// Initializes w21 496afb init c43 (1 arg) -> int.
fn w21_496afb__init_c43(b:int) -> int = buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 82) + buf_set_byte(b, 4368, 95) + buf_set_byte(b, 4369, 65) + buf_set_byte(b, 4370, 85) + buf_set_byte(b, 4371, 84);
effect(mmap)
/// Initializes w21 496afb init c44 (1 arg) -> int.
fn w21_496afb__init_c44(b:int) -> int = buf_set_byte(b, 4372, 72) + buf_set_byte(b, 4373, 95) + buf_set_byte(b, 4374, 66) + buf_set_byte(b, 4375, 79) + buf_set_byte(b, 4376, 85) + buf_set_byte(b, 4377, 78);
effect(mmap)
/// Initializes w21 496afb init c45 (1 arg) -> int.
fn w21_496afb__init_c45(b:int) -> int = buf_set_byte(b, 4378, 68) + buf_set_byte(b, 4379, 83) + buf_set_byte(b, 4380, 10);
effect(mmap)
/// Initializes w21 496afb init c46 (1 arg) -> int.
fn w21_496afb__init_c46(b:int) -> int = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 66) + buf_set_byte(b, 4388, 73) + buf_set_byte(b, 4389, 78);
effect(mmap)
/// Initializes w21 496afb init c47 (1 arg) -> int.
fn w21_496afb__init_c47(b:int) -> int = buf_set_byte(b, 4390, 68) + buf_set_byte(b, 4391, 73) + buf_set_byte(b, 4392, 78) + buf_set_byte(b, 4393, 71) + buf_set_byte(b, 4394, 83) + buf_set_byte(b, 4395, 95);
effect(mmap)
/// Initializes w21 496afb init c48 (1 arg) -> int.
fn w21_496afb__init_c48(b:int) -> int = buf_set_byte(b, 4396, 71) + buf_set_byte(b, 4397, 83) + buf_set_byte(b, 4398, 69) + buf_set_byte(b, 4399, 52) + buf_set_byte(b, 4400, 95) + buf_set_byte(b, 4401, 80);
effect(mmap)
/// Initializes w21 496afb init c49 (1 arg) -> int.
fn w21_496afb__init_c49(b:int) -> int = buf_set_byte(b, 4402, 79) + buf_set_byte(b, 4403, 76) + buf_set_byte(b, 4404, 73) + buf_set_byte(b, 4405, 67) + buf_set_byte(b, 4406, 89) + buf_set_byte(b, 4407, 61);
effect(mmap)
/// Initializes w21 496afb init c50 (1 arg) -> int.
fn w21_496afb__init_c50(b:int) -> int = buf_set_byte(b, 4408, 70) + buf_set_byte(b, 4409, 65) + buf_set_byte(b, 4410, 73) + buf_set_byte(b, 4411, 76) + buf_set_byte(b, 4412, 32) + buf_set_byte(b, 4413, 69);
effect(mmap)
/// Initializes w21 496afb init c51 (1 arg) -> int.
fn w21_496afb__init_c51(b:int) -> int = buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 82) + buf_set_byte(b, 4416, 95) + buf_set_byte(b, 4417, 66) + buf_set_byte(b, 4418, 79) + buf_set_byte(b, 4419, 68);
effect(mmap)
/// Initializes w21 496afb init c52 (1 arg) -> int.
fn w21_496afb__init_c52(b:int) -> int = buf_set_byte(b, 4420, 89) + buf_set_byte(b, 4421, 95) + buf_set_byte(b, 4422, 84) + buf_set_byte(b, 4423, 79) + buf_set_byte(b, 4424, 79) + buf_set_byte(b, 4425, 95);
effect(mmap)
/// Initializes w21 496afb init c53 (1 arg) -> int.
fn w21_496afb__init_c53(b:int) -> int = buf_set_byte(b, 4426, 76) + buf_set_byte(b, 4427, 65) + buf_set_byte(b, 4428, 82) + buf_set_byte(b, 4429, 71) + buf_set_byte(b, 4430, 69) + buf_set_byte(b, 4431, 10);
effect(mmap)
/// Initializes w21 496afb init c54 (1 arg) -> int.
fn w21_496afb__init_c54(b:int) -> int = buf_set_byte(b, 4440, 71) + buf_set_byte(b, 4441, 83) + buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 66) + buf_set_byte(b, 4444, 73) + buf_set_byte(b, 4445, 78);
effect(mmap)
/// Initializes w21 496afb init c55 (1 arg) -> int.
fn w21_496afb__init_c55(b:int) -> int = buf_set_byte(b, 4446, 68) + buf_set_byte(b, 4447, 73) + buf_set_byte(b, 4448, 78) + buf_set_byte(b, 4449, 71) + buf_set_byte(b, 4450, 83) + buf_set_byte(b, 4451, 95);
effect(mmap)
/// Initializes w21 496afb init c56 (1 arg) -> int.
fn w21_496afb__init_c56(b:int) -> int = buf_set_byte(b, 4452, 71) + buf_set_byte(b, 4453, 83) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 52) + buf_set_byte(b, 4456, 95) + buf_set_byte(b, 4457, 85);
effect(mmap)
/// Initializes w21 496afb init c57 (1 arg) -> int.
fn w21_496afb__init_c57(b:int) -> int = buf_set_byte(b, 4458, 78) + buf_set_byte(b, 4459, 73) + buf_set_byte(b, 4460, 88) + buf_set_byte(b, 4461, 61) + buf_set_byte(b, 4462, 70) + buf_set_byte(b, 4463, 65);
effect(mmap)
/// Initializes w21 496afb init c58 (1 arg) -> int.
fn w21_496afb__init_c58(b:int) -> int = buf_set_byte(b, 4464, 73) + buf_set_byte(b, 4465, 76) + buf_set_byte(b, 4466, 32) + buf_set_byte(b, 4467, 69) + buf_set_byte(b, 4468, 82) + buf_set_byte(b, 4469, 82);
effect(mmap)
/// Initializes w21 496afb init c59 (1 arg) -> int.
fn w21_496afb__init_c59(b:int) -> int = buf_set_byte(b, 4470, 95) + buf_set_byte(b, 4471, 80) + buf_set_byte(b, 4472, 65) + buf_set_byte(b, 4473, 84) + buf_set_byte(b, 4474, 72) + buf_set_byte(b, 4475, 95);
effect(mmap)
/// Initializes w21 496afb init c60 (1 arg) -> int.
fn w21_496afb__init_c60(b:int) -> int = buf_set_byte(b, 4476, 66) + buf_set_byte(b, 4477, 79) + buf_set_byte(b, 4478, 85) + buf_set_byte(b, 4479, 78) + buf_set_byte(b, 4480, 68) + buf_set_byte(b, 4481, 83);
effect(mmap)
/// Initializes w21 496afb init c61 (1 arg) -> int.
fn w21_496afb__init_c61(b:int) -> int = buf_set_byte(b, 4482, 10);
effect(mmap)
/// Initializes w21 496afb init c62 (1 arg) -> int.
fn w21_496afb__init_c62(b:int) -> int = buf_set_byte(b, 4488, 71) + buf_set_byte(b, 4489, 83) + buf_set_byte(b, 4490, 95) + buf_set_byte(b, 4491, 66) + buf_set_byte(b, 4492, 73) + buf_set_byte(b, 4493, 78);
effect(mmap)
/// Initializes w21 496afb init c63 (1 arg) -> int.
fn w21_496afb__init_c63(b:int) -> int = buf_set_byte(b, 4494, 68) + buf_set_byte(b, 4495, 73) + buf_set_byte(b, 4496, 78) + buf_set_byte(b, 4497, 71) + buf_set_byte(b, 4498, 83) + buf_set_byte(b, 4499, 95);
effect(mmap)
/// Initializes w21 496afb init c64 (1 arg) -> int.
fn w21_496afb__init_c64(b:int) -> int = buf_set_byte(b, 4500, 71) + buf_set_byte(b, 4501, 83) + buf_set_byte(b, 4502, 69) + buf_set_byte(b, 4503, 52) + buf_set_byte(b, 4504, 95) + buf_set_byte(b, 4505, 85);
effect(mmap)
/// Initializes w21 496afb init c65 (1 arg) -> int.
fn w21_496afb__init_c65(b:int) -> int = buf_set_byte(b, 4506, 78) + buf_set_byte(b, 4507, 73) + buf_set_byte(b, 4508, 88) + buf_set_byte(b, 4509, 61) + buf_set_byte(b, 4510, 70) + buf_set_byte(b, 4511, 65);
effect(mmap)
/// Initializes w21 496afb init c66 (1 arg) -> int.
fn w21_496afb__init_c66(b:int) -> int = buf_set_byte(b, 4512, 73) + buf_set_byte(b, 4513, 76) + buf_set_byte(b, 4514, 32) + buf_set_byte(b, 4515, 69) + buf_set_byte(b, 4516, 82) + buf_set_byte(b, 4517, 82);
effect(mmap)
/// Initializes w21 496afb init c67 (1 arg) -> int.
fn w21_496afb__init_c67(b:int) -> int = buf_set_byte(b, 4518, 95) + buf_set_byte(b, 4519, 70) + buf_set_byte(b, 4520, 82) + buf_set_byte(b, 4521, 65) + buf_set_byte(b, 4522, 77) + buf_set_byte(b, 4523, 69);
effect(mmap)
/// Initializes w21 496afb init c68 (1 arg) -> int.
fn w21_496afb__init_c68(b:int) -> int = buf_set_byte(b, 4524, 95) + buf_set_byte(b, 4525, 66) + buf_set_byte(b, 4526, 79) + buf_set_byte(b, 4527, 85) + buf_set_byte(b, 4528, 78) + buf_set_byte(b, 4529, 68);
effect(mmap)
/// Initializes w21 496afb init c69 (1 arg) -> int.
fn w21_496afb__init_c69(b:int) -> int = buf_set_byte(b, 4530, 83) + buf_set_byte(b, 4531, 10);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c70 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c70(b:int) -> int = buf_set_byte(b, 4536, 71) + buf_set_byte(b, 4537, 83) + buf_set_byte(b, 4538, 95) + buf_set_byte(b, 4539, 66) + buf_set_byte(b, 4540, 73) + buf_set_byte(b, 4541, 78);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c71 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c71(b:int) -> int = buf_set_byte(b, 4542, 68) + buf_set_byte(b, 4543, 73) + buf_set_byte(b, 4544, 78) + buf_set_byte(b, 4545, 71) + buf_set_byte(b, 4546, 83) + buf_set_byte(b, 4547, 95);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c72 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c72(b:int) -> int = buf_set_byte(b, 4548, 71) + buf_set_byte(b, 4549, 83) + buf_set_byte(b, 4550, 69) + buf_set_byte(b, 4551, 52) + buf_set_byte(b, 4552, 95) + buf_set_byte(b, 4553, 85);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c73 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c73(b:int) -> int = buf_set_byte(b, 4554, 78) + buf_set_byte(b, 4555, 73) + buf_set_byte(b, 4556, 88) + buf_set_byte(b, 4557, 61) + buf_set_byte(b, 4558, 70) + buf_set_byte(b, 4559, 65);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c74 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c74(b:int) -> int = buf_set_byte(b, 4560, 73) + buf_set_byte(b, 4561, 76) + buf_set_byte(b, 4562, 32) + buf_set_byte(b, 4563, 69) + buf_set_byte(b, 4564, 82) + buf_set_byte(b, 4565, 82);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c75 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c75(b:int) -> int = buf_set_byte(b, 4566, 95) + buf_set_byte(b, 4567, 70) + buf_set_byte(b, 4568, 82) + buf_set_byte(b, 4569, 65) + buf_set_byte(b, 4570, 77) + buf_set_byte(b, 4571, 69);
effect(mmap)
/// Initializes w22 gs bindings gse4 policy 496afb init c76 (1 arg) -> int.
fn w22_gs_bindings_gse4_policy_496afb__init_c76(b:int) -> int = buf_set_byte(b, 4572, 95) + buf_set_byte(b, 4573, 65) + buf_set_byte(b, 4574, 76) + buf_set_byte(b, 4575, 73) + buf_set_byte(b, 4576, 71) + buf_set_byte(b, 4577, 78);
effect(mmap)
/// Initializes init c77 (1 arg) -> int.
fn _init_c77(b:int) -> int = buf_set_byte(b, 4578, 10);
effect(mmap)
/// Initializes init c78 (1 arg) -> int.
fn _init_c78(b:int) -> int = buf_set_byte(b, 4584, 69) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 82) + buf_set_byte(b, 4587, 95) + buf_set_byte(b, 4588, 73) + buf_set_byte(b, 4589, 78);
effect(mmap)
/// Initializes init c79 (1 arg) -> int.
fn _init_c79(b:int) -> int = buf_set_byte(b, 4590, 86) + buf_set_byte(b, 4591, 65) + buf_set_byte(b, 4592, 76) + buf_set_byte(b, 4593, 73) + buf_set_byte(b, 4594, 68) + buf_set_byte(b, 4595, 95);
effect(mmap)
/// Initializes init c80 (1 arg) -> int.
fn _init_c80(b:int) -> int = buf_set_byte(b, 4596, 65) + buf_set_byte(b, 4597, 82) + buf_set_byte(b, 4598, 71) + buf_set_byte(b, 4599, 10);
effect(mmap)
/// Initializes init c81 (1 arg) -> int.
fn _init_c81(b:int) -> int = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102);
effect(mmap)
/// Initializes init c82 (1 arg) -> int.
fn _init_c82(b:int) -> int = buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0);
effect(mmap)
/// Initializes init c83 (1 arg) -> int.
fn _init_c83(b:int) -> int = buf_set_byte(b, 4624, 45) + buf_set_byte(b, 4625, 45) + buf_set_byte(b, 4626, 99) + buf_set_byte(b, 4627, 104) + buf_set_byte(b, 4628, 101) + buf_set_byte(b, 4629, 99);
effect(mmap)
/// Initializes init c84 (1 arg) -> int.
fn _init_c84(b:int) -> int = buf_set_byte(b, 4630, 107) + buf_set_byte(b, 4631, 45) + buf_set_byte(b, 4632, 104) + buf_set_byte(b, 4633, 116) + buf_set_byte(b, 4634, 116) + buf_set_byte(b, 4635, 112);
effect(mmap)
/// Initializes init c85 (1 arg) -> int.
fn _init_c85(b:int) -> int = buf_set_byte(b, 4636, 0);
effect(mmap)
/// Initializes init c86 (1 arg) -> int.
fn _init_c86(b:int) -> int = buf_set_byte(b, 4640, 45) + buf_set_byte(b, 4641, 45) + buf_set_byte(b, 4642, 99) + buf_set_byte(b, 4643, 104) + buf_set_byte(b, 4644, 101) + buf_set_byte(b, 4645, 99);
effect(mmap)
/// Initializes init c87 (1 arg) -> int.
fn _init_c87(b:int) -> int = buf_set_byte(b, 4646, 107) + buf_set_byte(b, 4647, 45) + buf_set_byte(b, 4648, 117) + buf_set_byte(b, 4649, 110) + buf_set_byte(b, 4650, 105) + buf_set_byte(b, 4651, 120);
effect(mmap)
/// Initializes init c88 (1 arg) -> int.
fn _init_c88(b:int) -> int = buf_set_byte(b, 4652, 0);

effect(mmap)
/// Initializes w21 496afb init strings (1 arg) -> int.
fn w21_496afb_init_strings(b:int) -> int =
  let _s_st = w21_496afb__init_c0(b) + w21_496afb__init_c1(b) + w21_496afb__init_c2(b) + w21_496afb__init_c3(b) + w21_496afb__init_c4(b) + w21_496afb__init_c5(b) + w21_496afb__init_c6(b) + w21_496afb__init_c7(b) + w21_496afb__init_c8(b) in
  let _s_ok = w21_496afb__init_c9(b) + w21_496afb__init_c10(b) + w21_496afb__init_c11(b) + w21_496afb__init_c12(b) + w21_496afb__init_c13(b) in
  let _s_e1 = w21_496afb__init_c14(b) + w21_496afb__init_c15(b) + w21_496afb__init_c16(b) + w21_496afb__init_c17(b) + w21_496afb__init_c18(b) + w21_496afb__init_c19(b) + w21_496afb__init_c20(b) + w21_496afb__init_c21(b) in
  let _s_e2 = w21_496afb__init_c22(b) + w21_496afb__init_c23(b) + w21_496afb__init_c24(b) + w21_496afb__init_c25(b) + w21_496afb__init_c26(b) + w21_496afb__init_c27(b) + w21_496afb__init_c28(b) + w21_496afb__init_c29(b) in
  let _s_e3 = w21_496afb__init_c30(b) + w21_496afb__init_c31(b) + w21_496afb__init_c32(b) + w21_496afb__init_c33(b) + w21_496afb__init_c34(b) + w21_496afb__init_c35(b) + w21_496afb__init_c36(b) + w21_496afb__init_c37(b) in
  let _s_e4 = w21_496afb__init_c38(b) + w21_496afb__init_c39(b) + w21_496afb__init_c40(b) + w21_496afb__init_c41(b) + w21_496afb__init_c42(b) + w21_496afb__init_c43(b) + w21_496afb__init_c44(b) + w21_496afb__init_c45(b) in
  let _s_e5 = w21_496afb__init_c46(b) + w21_496afb__init_c47(b) + w21_496afb__init_c48(b) + w21_496afb__init_c49(b) + w21_496afb__init_c50(b) + w21_496afb__init_c51(b) + w21_496afb__init_c52(b) + w21_496afb__init_c53(b) in
  let _s_u1 = w21_496afb__init_c54(b) + w21_496afb__init_c55(b) + w21_496afb__init_c56(b) + w21_496afb__init_c57(b) + w21_496afb__init_c58(b) + w21_496afb__init_c59(b) + w21_496afb__init_c60(b) + w21_496afb__init_c61(b) in
  let _s_u2 = w21_496afb__init_c62(b) + w21_496afb__init_c63(b) + w21_496afb__init_c64(b) + w21_496afb__init_c65(b) + w21_496afb__init_c66(b) + w21_496afb__init_c67(b) + w21_496afb__init_c68(b) + w21_496afb__init_c69(b) in
  let _s_u3 = w22_gs_bindings_gse4_policy_496afb__init_c70(b) + w22_gs_bindings_gse4_policy_496afb__init_c71(b) + w22_gs_bindings_gse4_policy_496afb__init_c72(b) + w22_gs_bindings_gse4_policy_496afb__init_c73(b) + w22_gs_bindings_gse4_policy_496afb__init_c74(b) + w22_gs_bindings_gse4_policy_496afb__init_c75(b) + w22_gs_bindings_gse4_policy_496afb__init_c76(b) + _init_c77(b) in
  let _s_arg = _init_c78(b) + _init_c79(b) + _init_c80(b) in
  let _s_fst = _init_c81(b) + _init_c82(b) in
  let _s_fhttp = _init_c83(b) + _init_c84(b) + _init_c85(b) in
  let _s_funix = _init_c86(b) + _init_c87(b) + _init_c88(b) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_u1 + _s_u2 + _s_u3 + _s_arg + _s_fst + _s_fhttp + _s_funix) != 999999999 ? b : b;

/// Verifies gse4 http check (5 args) -> int.
fn gse4_http_check(magic:int, ver:int, req_len:int, auth_len:int, body_bytes:int) -> int =
  magic != 1196639540 ? 1 :
  (ver != 1 ? 2 :
  ((req_len < 0 || req_len > 64) ? 3 :
  ((auth_len < 5 || auth_len > 16) ? 4 :
  ((body_bytes <= 0 || body_bytes > 65536) ? 5 : 0))));

/// Verifies gse4 unix check (3 args) -> int.
fn gse4_unix_check(path_len:int, plen:int, raw_len:int) -> int =
  (path_len < 1 || path_len > 107) ? 1 :
  ((plen < 16 || plen > 4096 || raw_len != plen + 4) ? 2 :
  ((plen & 3) != 0 ? 3 : 0));

/// Implements gse4 selftest (no args) -> int.
fn gse4_selftest() -> int =
  (gse4_http_check(1196639540, 1, 8, 5, 256) == 0 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 64, 16, 65536) == 0 ? 1 : 0) +
  (gse4_http_check(1, 1, 8, 5, 256) == 1 ? 1 : 0) +
  (gse4_http_check(1196639540, 2, 8, 5, 256) == 2 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 65, 5, 256) == 3 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 4, 256) == 4 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 17, 256) == 4 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 5, 65537) == 5 ? 1 : 0) +
  (gse4_unix_check(32, 64, 68) == 0 ? 1 : 0) +
  (gse4_unix_check(107, 4096, 4100) == 0 ? 1 : 0) +
  (gse4_unix_check(0, 64, 68) == 1 ? 1 : 0) +
  (gse4_unix_check(108, 64, 68) == 1 ? 1 : 0) +
  (gse4_unix_check(32, 12, 16) == 2 ? 1 : 0) +
  (gse4_unix_check(32, 65, 69) == 3 ? 1 : 0);

effect(write)
/// Executes run http (1 arg) -> int.
fn run_http(b:int) -> int =
  let a2 = w21_496afb_parse_nn(b, 2) in
  let a3 = w21_496afb_parse_nn(b, 3) in
  let a4 = w21_496afb_parse_nn(b, 4) in
  let a5 = w21_496afb_parse_nn(b, 5) in
  let a6 = w21_496afb_parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? w21_496afb_emit_str(b, 4584, 16, 2)
    : (let rc = gse4_http_check(a2, a3, a4, a5, a6) in
      rc == 0 ? w21_496afb_emit_str(b, 4160, 29, 0) :
      (rc == 1 ? w21_496afb_emit_str(b, 4192, 43, 1) :
      (rc == 2 ? w21_496afb_emit_str(b, 4240, 45, 1) :
      (rc == 3 ? w21_496afb_emit_str(b, 4288, 44, 1) :
      (rc == 4 ? w21_496afb_emit_str(b, 4336, 45, 1) :
      w21_496afb_emit_str(b, 4384, 48, 1))))));

effect(write)
/// Executes run unix (1 arg) -> int.
fn run_unix(b:int) -> int =
  let a2 = w21_496afb_parse_nn(b, 2) in
  let a3 = w21_496afb_parse_nn(b, 3) in
  let a4 = w21_496afb_parse_nn(b, 4) in
  (a2 < 0 || a3 < 0 || a4 < 0)
    ? w21_496afb_emit_str(b, 4584, 16, 2)
    : (let rc = gse4_unix_check(a2, a3, a4) in
      rc == 0 ? w21_496afb_emit_str(b, 4160, 29, 0) :
      (rc == 1 ? w21_496afb_emit_str(b, 4440, 43, 1) :
      (rc == 2 ? w21_496afb_emit_str(b, 4488, 44, 1) :
      w21_496afb_emit_str(b, 4536, 43, 1))));

effect(write)
/// Executes w21 496afb dispatch (2 args) -> int.
fn w21_496afb_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_496afb_emit_str(b, 4584, 16, 2) : (
    w21_496afb_eq_arg(b, 1, 4608) == 1
      ? (gse4_selftest() == 14 ? w21_496afb_emit_str(b, 4096, 53, 0) : 1)
      : (w21_496afb_eq_arg(b, 1, 4624) == 1 && ac == 7
        ? run_http(b)
        : (w21_496afb_eq_arg(b, 1, 4640) == 1 && ac == 5
          ? run_unix(b)
          : w21_496afb_emit_str(b, 4584, 16, 2)))
  );

effect(mmap, write)
/// Executes main (1 arg) -> int.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_496afb_init_strings(b) in
  bi != 999999999 ? w21_496afb_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
