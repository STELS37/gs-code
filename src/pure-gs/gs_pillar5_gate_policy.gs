// Pure-GS zero-libc policy core for pillar5/gate/run_p5_master_gate.sh and run_p5_deterministic_replay_gate.sh
effect(write)
fn w23_gs_pillar5_gate_policy_516d85_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
fn w21_516d85_step_parse_nn(b:int, i:int) -> int =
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

fn w21_516d85_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_516d85_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

fn w21_516d85_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

fn w21_516d85_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_516d85_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
fn w21_516d85_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w23_gs_pillar5_gate_policy_516d85_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
fn w21_516d85__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 80) + buf_set_byte(b, 4100, 73) + buf_set_byte(b, 4101, 76) + buf_set_byte(b, 4102, 76) + buf_set_byte(b, 4103, 65) + buf_set_byte(b, 4104, 82) + buf_set_byte(b, 4105, 53) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 71);
effect(mmap)
fn w21_516d85__init_c1(b:int) -> int = buf_set_byte(b, 4108, 65) + buf_set_byte(b, 4109, 84) + buf_set_byte(b, 4110, 69) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79) + buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83);
effect(mmap)
fn w21_516d85__init_c2(b:int) -> int = buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83);
effect(mmap)
fn w21_516d85__init_c3(b:int) -> int = buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61) + buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105);
effect(mmap)
fn w21_516d85__init_c4(b:int) -> int = buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10);
effect(mmap)
fn w21_516d85__init_c5(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 80) + buf_set_byte(b, 4164, 73) + buf_set_byte(b, 4165, 76) + buf_set_byte(b, 4166, 76) + buf_set_byte(b, 4167, 65) + buf_set_byte(b, 4168, 82) + buf_set_byte(b, 4169, 53) + buf_set_byte(b, 4170, 95) + buf_set_byte(b, 4171, 71);
effect(mmap)
fn w21_516d85__init_c6(b:int) -> int = buf_set_byte(b, 4172, 65) + buf_set_byte(b, 4173, 84) + buf_set_byte(b, 4174, 69) + buf_set_byte(b, 4175, 95) + buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 79) + buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 73) + buf_set_byte(b, 4180, 67) + buf_set_byte(b, 4181, 89) + buf_set_byte(b, 4182, 61) + buf_set_byte(b, 4183, 80);
effect(mmap)
fn w21_516d85__init_c7(b:int) -> int = buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10);
effect(mmap)
fn w21_516d85__init_c8(b:int) -> int = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 80) + buf_set_byte(b, 4196, 73) + buf_set_byte(b, 4197, 76) + buf_set_byte(b, 4198, 76) + buf_set_byte(b, 4199, 65) + buf_set_byte(b, 4200, 82) + buf_set_byte(b, 4201, 53) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 71);
effect(mmap)
fn w21_516d85__init_c9(b:int) -> int = buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 84) + buf_set_byte(b, 4206, 69) + buf_set_byte(b, 4207, 95) + buf_set_byte(b, 4208, 80) + buf_set_byte(b, 4209, 79) + buf_set_byte(b, 4210, 76) + buf_set_byte(b, 4211, 73) + buf_set_byte(b, 4212, 67) + buf_set_byte(b, 4213, 89) + buf_set_byte(b, 4214, 61) + buf_set_byte(b, 4215, 70);
effect(mmap)
fn w21_516d85__init_c10(b:int) -> int = buf_set_byte(b, 4216, 65) + buf_set_byte(b, 4217, 73) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 32) + buf_set_byte(b, 4220, 69) + buf_set_byte(b, 4221, 82) + buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 95) + buf_set_byte(b, 4224, 76) + buf_set_byte(b, 4225, 65) + buf_set_byte(b, 4226, 87) + buf_set_byte(b, 4227, 95);
effect(mmap)
fn w21_516d85__init_c11(b:int) -> int = buf_set_byte(b, 4228, 71) + buf_set_byte(b, 4229, 65) + buf_set_byte(b, 4230, 84) + buf_set_byte(b, 4231, 69) + buf_set_byte(b, 4232, 10);
effect(mmap)
fn w21_516d85__init_c12(b:int) -> int = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 80) + buf_set_byte(b, 4244, 73) + buf_set_byte(b, 4245, 76) + buf_set_byte(b, 4246, 76) + buf_set_byte(b, 4247, 65) + buf_set_byte(b, 4248, 82) + buf_set_byte(b, 4249, 53) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 71);
effect(mmap)
fn w21_516d85__init_c13(b:int) -> int = buf_set_byte(b, 4252, 65) + buf_set_byte(b, 4253, 84) + buf_set_byte(b, 4254, 69) + buf_set_byte(b, 4255, 95) + buf_set_byte(b, 4256, 80) + buf_set_byte(b, 4257, 79) + buf_set_byte(b, 4258, 76) + buf_set_byte(b, 4259, 73) + buf_set_byte(b, 4260, 67) + buf_set_byte(b, 4261, 89) + buf_set_byte(b, 4262, 61) + buf_set_byte(b, 4263, 70);
effect(mmap)
fn w21_516d85__init_c14(b:int) -> int = buf_set_byte(b, 4264, 65) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 32) + buf_set_byte(b, 4268, 69) + buf_set_byte(b, 4269, 82) + buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 95) + buf_set_byte(b, 4272, 70) + buf_set_byte(b, 4273, 83) + buf_set_byte(b, 4274, 77) + buf_set_byte(b, 4275, 95);
effect(mmap)
fn w21_516d85__init_c15(b:int) -> int = buf_set_byte(b, 4276, 71) + buf_set_byte(b, 4277, 65) + buf_set_byte(b, 4278, 84) + buf_set_byte(b, 4279, 69) + buf_set_byte(b, 4280, 10);
effect(mmap)
fn w21_516d85__init_c16(b:int) -> int = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 80) + buf_set_byte(b, 4292, 73) + buf_set_byte(b, 4293, 76) + buf_set_byte(b, 4294, 76) + buf_set_byte(b, 4295, 65) + buf_set_byte(b, 4296, 82) + buf_set_byte(b, 4297, 53) + buf_set_byte(b, 4298, 95) + buf_set_byte(b, 4299, 71);
effect(mmap)
fn w21_516d85__init_c17(b:int) -> int = buf_set_byte(b, 4300, 65) + buf_set_byte(b, 4301, 84) + buf_set_byte(b, 4302, 69) + buf_set_byte(b, 4303, 95) + buf_set_byte(b, 4304, 80) + buf_set_byte(b, 4305, 79) + buf_set_byte(b, 4306, 76) + buf_set_byte(b, 4307, 73) + buf_set_byte(b, 4308, 67) + buf_set_byte(b, 4309, 89) + buf_set_byte(b, 4310, 61) + buf_set_byte(b, 4311, 70);
effect(mmap)
fn w21_516d85__init_c18(b:int) -> int = buf_set_byte(b, 4312, 65) + buf_set_byte(b, 4313, 73) + buf_set_byte(b, 4314, 76) + buf_set_byte(b, 4315, 32) + buf_set_byte(b, 4316, 69) + buf_set_byte(b, 4317, 82) + buf_set_byte(b, 4318, 82) + buf_set_byte(b, 4319, 95) + buf_set_byte(b, 4320, 82) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 80) + buf_set_byte(b, 4323, 76);
effect(mmap)
fn w21_516d85__init_c19(b:int) -> int = buf_set_byte(b, 4324, 65) + buf_set_byte(b, 4325, 89) + buf_set_byte(b, 4326, 95) + buf_set_byte(b, 4327, 71) + buf_set_byte(b, 4328, 65) + buf_set_byte(b, 4329, 84) + buf_set_byte(b, 4330, 69) + buf_set_byte(b, 4331, 10);
effect(mmap)
fn w21_516d85__init_c20(b:int) -> int = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 80) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 76) + buf_set_byte(b, 4342, 76) + buf_set_byte(b, 4343, 65) + buf_set_byte(b, 4344, 82) + buf_set_byte(b, 4345, 53) + buf_set_byte(b, 4346, 95) + buf_set_byte(b, 4347, 71);
effect(mmap)
fn w21_516d85__init_c21(b:int) -> int = buf_set_byte(b, 4348, 65) + buf_set_byte(b, 4349, 84) + buf_set_byte(b, 4350, 69) + buf_set_byte(b, 4351, 95) + buf_set_byte(b, 4352, 80) + buf_set_byte(b, 4353, 79) + buf_set_byte(b, 4354, 76) + buf_set_byte(b, 4355, 73) + buf_set_byte(b, 4356, 67) + buf_set_byte(b, 4357, 89) + buf_set_byte(b, 4358, 61) + buf_set_byte(b, 4359, 70);
effect(mmap)
fn w21_516d85__init_c22(b:int) -> int = buf_set_byte(b, 4360, 65) + buf_set_byte(b, 4361, 73) + buf_set_byte(b, 4362, 76) + buf_set_byte(b, 4363, 32) + buf_set_byte(b, 4364, 69) + buf_set_byte(b, 4365, 82) + buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 95) + buf_set_byte(b, 4368, 69) + buf_set_byte(b, 4369, 78) + buf_set_byte(b, 4370, 85) + buf_set_byte(b, 4371, 77);
effect(mmap)
fn w21_516d85__init_c23(b:int) -> int = buf_set_byte(b, 4372, 95) + buf_set_byte(b, 4373, 71) + buf_set_byte(b, 4374, 65) + buf_set_byte(b, 4375, 84) + buf_set_byte(b, 4376, 69) + buf_set_byte(b, 4377, 10);
effect(mmap)
fn w21_516d85__init_c24(b:int) -> int = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 80) + buf_set_byte(b, 4388, 73) + buf_set_byte(b, 4389, 76) + buf_set_byte(b, 4390, 76) + buf_set_byte(b, 4391, 65) + buf_set_byte(b, 4392, 82) + buf_set_byte(b, 4393, 53) + buf_set_byte(b, 4394, 95) + buf_set_byte(b, 4395, 71);
effect(mmap)
fn w21_516d85__init_c25(b:int) -> int = buf_set_byte(b, 4396, 65) + buf_set_byte(b, 4397, 84) + buf_set_byte(b, 4398, 69) + buf_set_byte(b, 4399, 95) + buf_set_byte(b, 4400, 80) + buf_set_byte(b, 4401, 79) + buf_set_byte(b, 4402, 76) + buf_set_byte(b, 4403, 73) + buf_set_byte(b, 4404, 67) + buf_set_byte(b, 4405, 89) + buf_set_byte(b, 4406, 61) + buf_set_byte(b, 4407, 70);
effect(mmap)
fn w21_516d85__init_c26(b:int) -> int = buf_set_byte(b, 4408, 65) + buf_set_byte(b, 4409, 73) + buf_set_byte(b, 4410, 76) + buf_set_byte(b, 4411, 32) + buf_set_byte(b, 4412, 69) + buf_set_byte(b, 4413, 82) + buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 95) + buf_set_byte(b, 4416, 83) + buf_set_byte(b, 4417, 72) + buf_set_byte(b, 4418, 65) + buf_set_byte(b, 4419, 50);
effect(mmap)
fn w21_516d85__init_c27(b:int) -> int = buf_set_byte(b, 4420, 53) + buf_set_byte(b, 4421, 54) + buf_set_byte(b, 4422, 83) + buf_set_byte(b, 4423, 85) + buf_set_byte(b, 4424, 77) + buf_set_byte(b, 4425, 83) + buf_set_byte(b, 4426, 10);
effect(mmap)
fn w21_516d85__init_c28(b:int) -> int = buf_set_byte(b, 4432, 71) + buf_set_byte(b, 4433, 83) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 80) + buf_set_byte(b, 4436, 73) + buf_set_byte(b, 4437, 76) + buf_set_byte(b, 4438, 76) + buf_set_byte(b, 4439, 65) + buf_set_byte(b, 4440, 82) + buf_set_byte(b, 4441, 53) + buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 71);
effect(mmap)
fn w21_516d85__init_c29(b:int) -> int = buf_set_byte(b, 4444, 65) + buf_set_byte(b, 4445, 84) + buf_set_byte(b, 4446, 69) + buf_set_byte(b, 4447, 95) + buf_set_byte(b, 4448, 80) + buf_set_byte(b, 4449, 79) + buf_set_byte(b, 4450, 76) + buf_set_byte(b, 4451, 73) + buf_set_byte(b, 4452, 67) + buf_set_byte(b, 4453, 89) + buf_set_byte(b, 4454, 61) + buf_set_byte(b, 4455, 70);
effect(mmap)
fn w21_516d85__init_c30(b:int) -> int = buf_set_byte(b, 4456, 65) + buf_set_byte(b, 4457, 73) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 32) + buf_set_byte(b, 4460, 69) + buf_set_byte(b, 4461, 82) + buf_set_byte(b, 4462, 82) + buf_set_byte(b, 4463, 95) + buf_set_byte(b, 4464, 78) + buf_set_byte(b, 4465, 79) + buf_set_byte(b, 4466, 78) + buf_set_byte(b, 4467, 90);
effect(mmap)
fn w21_516d85__init_c31(b:int) -> int = buf_set_byte(b, 4468, 69) + buf_set_byte(b, 4469, 82) + buf_set_byte(b, 4470, 79) + buf_set_byte(b, 4471, 95) + buf_set_byte(b, 4472, 76) + buf_set_byte(b, 4473, 73) + buf_set_byte(b, 4474, 66) + buf_set_byte(b, 4475, 67) + buf_set_byte(b, 4476, 10);
effect(mmap)
fn w21_516d85__init_c32(b:int) -> int = buf_set_byte(b, 4480, 69) + buf_set_byte(b, 4481, 82) + buf_set_byte(b, 4482, 82) + buf_set_byte(b, 4483, 95) + buf_set_byte(b, 4484, 73) + buf_set_byte(b, 4485, 78) + buf_set_byte(b, 4486, 86) + buf_set_byte(b, 4487, 65) + buf_set_byte(b, 4488, 76) + buf_set_byte(b, 4489, 73) + buf_set_byte(b, 4490, 68) + buf_set_byte(b, 4491, 95);
effect(mmap)
fn w21_516d85__init_c33(b:int) -> int = buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 82) + buf_set_byte(b, 4494, 71) + buf_set_byte(b, 4495, 10);

effect(mmap)
fn w21_516d85_init_strings(b:int) -> int =
  let _s_st = w21_516d85__init_c0(b) + w21_516d85__init_c1(b) + w21_516d85__init_c2(b) + w21_516d85__init_c3(b) + w21_516d85__init_c4(b) in
  let _s_ok = w21_516d85__init_c5(b) + w21_516d85__init_c6(b) + w21_516d85__init_c7(b) in
  let _s_e1 = w21_516d85__init_c8(b) + w21_516d85__init_c9(b) + w21_516d85__init_c10(b) + w21_516d85__init_c11(b) in
  let _s_e2 = w21_516d85__init_c12(b) + w21_516d85__init_c13(b) + w21_516d85__init_c14(b) + w21_516d85__init_c15(b) in
  let _s_e3 = w21_516d85__init_c16(b) + w21_516d85__init_c17(b) + w21_516d85__init_c18(b) + w21_516d85__init_c19(b) in
  let _s_e4 = w21_516d85__init_c20(b) + w21_516d85__init_c21(b) + w21_516d85__init_c22(b) + w21_516d85__init_c23(b) in
  let _s_e5 = w21_516d85__init_c24(b) + w21_516d85__init_c25(b) + w21_516d85__init_c26(b) + w21_516d85__init_c27(b) in
  let _s_e6 = w21_516d85__init_c28(b) + w21_516d85__init_c29(b) + w21_516d85__init_c30(b) + w21_516d85__init_c31(b) in
  let _s_arg = w21_516d85__init_c32(b) + w21_516d85__init_c33(b) in
  let _s_fst = buf_set_byte(b, 4504, 45) + buf_set_byte(b, 4505, 45) + buf_set_byte(b, 4506, 115) + buf_set_byte(b, 4507, 101) + buf_set_byte(b, 4508, 108) + buf_set_byte(b, 4509, 102) + buf_set_byte(b, 4510, 116) + buf_set_byte(b, 4511, 101) + buf_set_byte(b, 4512, 115) + buf_set_byte(b, 4513, 116) + buf_set_byte(b, 4514, 0) in
  let _s_fgate = buf_set_byte(b, 4520, 45) + buf_set_byte(b, 4521, 45) + buf_set_byte(b, 4522, 103) + buf_set_byte(b, 4523, 97) + buf_set_byte(b, 4524, 116) + buf_set_byte(b, 4525, 101) + buf_set_byte(b, 4526, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_e6 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn p5_gate(x1:int, x2:int, x3:int, x4:int, x5:int, x6:int) -> int =
  x1 != 1 ? 1 :
  (x2 != 1 ? 2 :
  (x3 != 1 ? 3 :
  (x4 != 1 ? 4 :
  (x5 != 1 ? 5 :
  (x6 != 1 ? 6 : 0)))));

fn p5_selftest() -> int =
  (p5_gate(1, 1, 1, 1, 1, 1) == 0 ? 1 : 0) +
  (p5_gate(0, 1, 1, 1, 1, 1) == 1 ? 1 : 0) +
  (p5_gate(2, 1, 1, 1, 1, 1) == 1 ? 1 : 0) +
  (p5_gate(1, 0, 1, 1, 1, 1) == 2 ? 1 : 0) +
  (p5_gate(1, 1, 0, 1, 1, 1) == 3 ? 1 : 0) +
  (p5_gate(1, 1, 1, 0, 1, 1) == 4 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 0, 1) == 5 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 1, 0) == 6 ? 1 : 0) +
  (p5_gate(0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) +
  (p5_gate(1, 0, 0, 0, 0, 0) == 2 ? 1 : 0) +
  (p5_gate(1, 1, 0, 0, 0, 0) == 3 ? 1 : 0) +
  (p5_gate(1, 1, 1, 0, 0, 0) == 4 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 0, 0) == 5 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 1, 2) == 6 ? 1 : 0);

effect(write)
fn run_p5_gate(b:int) -> int =
  let a2 = w21_516d85_parse_nn(b, 2) in
  let a3 = w21_516d85_parse_nn(b, 3) in
  let a4 = w21_516d85_parse_nn(b, 4) in
  let a5 = w21_516d85_parse_nn(b, 5) in
  let a6 = w21_516d85_parse_nn(b, 6) in
  let a7 = w21_516d85_parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? w21_516d85_emit_str(b, 4480, 16, 2)
    : (let rc = p5_gate(a2, a3, a4, a5, a6, a7) in
      rc == 0 ? w21_516d85_emit_str(b, 4160, 28, 0) :
      (rc == 1 ? w21_516d85_emit_str(b, 4192, 41, 1) :
      (rc == 2 ? w21_516d85_emit_str(b, 4240, 41, 1) :
      (rc == 3 ? w21_516d85_emit_str(b, 4288, 44, 1) :
      (rc == 4 ? w21_516d85_emit_str(b, 4336, 42, 1) :
      (rc == 5 ? w21_516d85_emit_str(b, 4384, 43, 1) :
      w21_516d85_emit_str(b, 4432, 45, 1)))))));

effect(write)
fn w21_516d85_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_516d85_emit_str(b, 4480, 16, 2) : (
    w21_516d85_eq_arg(b, 1, 4504) == 1
      ? (p5_selftest() == 14 ? w21_516d85_emit_str(b, 4096, 52, 0) : 1)
      : (w21_516d85_eq_arg(b, 1, 4520) == 1 && ac == 8
        ? run_p5_gate(b)
        : w21_516d85_emit_str(b, 4480, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_516d85_init_strings(b) in
  bi != 999999999 ? w21_516d85_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
