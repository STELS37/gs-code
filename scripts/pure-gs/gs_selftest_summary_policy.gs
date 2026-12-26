// Pure-GS zero-libc policy core for scripts/gs-self-test.sh
effect(write)
fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn rd64(b:int, off:int) -> int =
  let b0 = buf_byte(b, off) in
  let b1 = buf_byte(b, off + 1) in
  let b2 = buf_byte(b, off + 2) in
  let b3 = buf_byte(b, off + 3) in
  let b4 = buf_byte(b, off + 4) in
  let b5 = buf_byte(b, off + 5) in
  let b6 = buf_byte(b, off + 6) in
  let b7 = buf_byte(b, off + 7) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) | (b4 << 32) | (b5 << 40) | (b6 << 48) | (b7 << 56);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) != 999999999 ? b : b;

fn step_parse_nn(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 32), i) in
    c == 0 ? (let _d = wr64(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = rd64(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = wr64(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = wr64(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = wr64(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

fn parse_nn(b:int, arg_idx:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && rd64(b, 8) == 1) ? rd64(b, 0) : (0 - 1);

fn step_cmp_str(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(rd64(b, 32), i) in
    let c2 = buf_byte(b, rd64(b, 40) + i) in
    c1 != c2 ? (let _u = wr64(b, 16, 1) + wr64(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = wr64(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

fn eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = wr64(b, 8, 0) in
  let z1 = wr64(z0, 16, 0) in
  let z2 = wr64(z1, 32, arg_idx) in
  let z3 = wr64(z2, 40, soff) in
  let z4 = iterate(step_cmp_str, 64, z3) in
  (z4 != 999999999 && rd64(b, 16) == 0 && rd64(b, 8) == 1) ? 1 : 0;

effect(write)
fn emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 83) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 76) + buf_set_byte(b, 4102, 70) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 83) + buf_set_byte(b, 4106, 84) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 83) + buf_set_byte(b, 4109, 85) + buf_set_byte(b, 4110, 77) + buf_set_byte(b, 4111, 77) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 82) + buf_set_byte(b, 4114, 89) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 80) + buf_set_byte(b, 4117, 79) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 73) + buf_set_byte(b, 4120, 67) + buf_set_byte(b, 4121, 89) + buf_set_byte(b, 4122, 95) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 76) + buf_set_byte(b, 4126, 70) + buf_set_byte(b, 4127, 84) + buf_set_byte(b, 4128, 69) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 84) + buf_set_byte(b, 4131, 61) + buf_set_byte(b, 4132, 80) + buf_set_byte(b, 4133, 65) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 32) + buf_set_byte(b, 4137, 112) + buf_set_byte(b, 4138, 97) + buf_set_byte(b, 4139, 115) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 61) + buf_set_byte(b, 4142, 49) + buf_set_byte(b, 4143, 52) + buf_set_byte(b, 4144, 32) + buf_set_byte(b, 4145, 102) + buf_set_byte(b, 4146, 97) + buf_set_byte(b, 4147, 105) + buf_set_byte(b, 4148, 108) + buf_set_byte(b, 4149, 61) + buf_set_byte(b, 4150, 48) + buf_set_byte(b, 4151, 10) in
  let _s_ok = buf_set_byte(b, 4160, 79) + buf_set_byte(b, 4161, 75) + buf_set_byte(b, 4162, 10) in
  let _s_pass = buf_set_byte(b, 4176, 71) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 95) + buf_set_byte(b, 4179, 83) + buf_set_byte(b, 4180, 69) + buf_set_byte(b, 4181, 76) + buf_set_byte(b, 4182, 70) + buf_set_byte(b, 4183, 84) + buf_set_byte(b, 4184, 69) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 84) + buf_set_byte(b, 4187, 95) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 85) + buf_set_byte(b, 4190, 77) + buf_set_byte(b, 4191, 77) + buf_set_byte(b, 4192, 65) + buf_set_byte(b, 4193, 82) + buf_set_byte(b, 4194, 89) + buf_set_byte(b, 4195, 95) + buf_set_byte(b, 4196, 80) + buf_set_byte(b, 4197, 79) + buf_set_byte(b, 4198, 76) + buf_set_byte(b, 4199, 73) + buf_set_byte(b, 4200, 67) + buf_set_byte(b, 4201, 89) + buf_set_byte(b, 4202, 61) + buf_set_byte(b, 4203, 80) + buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 83) + buf_set_byte(b, 4206, 83) + buf_set_byte(b, 4207, 10) in
  let _s_err_fail = buf_set_byte(b, 4224, 71) + buf_set_byte(b, 4225, 83) + buf_set_byte(b, 4226, 95) + buf_set_byte(b, 4227, 83) + buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 76) + buf_set_byte(b, 4230, 70) + buf_set_byte(b, 4231, 84) + buf_set_byte(b, 4232, 69) + buf_set_byte(b, 4233, 83) + buf_set_byte(b, 4234, 84) + buf_set_byte(b, 4235, 95) + buf_set_byte(b, 4236, 83) + buf_set_byte(b, 4237, 85) + buf_set_byte(b, 4238, 77) + buf_set_byte(b, 4239, 77) + buf_set_byte(b, 4240, 65) + buf_set_byte(b, 4241, 82) + buf_set_byte(b, 4242, 89) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 80) + buf_set_byte(b, 4245, 79) + buf_set_byte(b, 4246, 76) + buf_set_byte(b, 4247, 73) + buf_set_byte(b, 4248, 67) + buf_set_byte(b, 4249, 89) + buf_set_byte(b, 4250, 61) + buf_set_byte(b, 4251, 70) + buf_set_byte(b, 4252, 65) + buf_set_byte(b, 4253, 73) + buf_set_byte(b, 4254, 76) + buf_set_byte(b, 4255, 32) + buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 95) + buf_set_byte(b, 4260, 70) + buf_set_byte(b, 4261, 65) + buf_set_byte(b, 4262, 73) + buf_set_byte(b, 4263, 76) + buf_set_byte(b, 4264, 95) + buf_set_byte(b, 4265, 78) + buf_set_byte(b, 4266, 79) + buf_set_byte(b, 4267, 78) + buf_set_byte(b, 4268, 90) + buf_set_byte(b, 4269, 69) + buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 79) + buf_set_byte(b, 4272, 10) in
  let _s_err_min = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 83) + buf_set_byte(b, 4292, 69) + buf_set_byte(b, 4293, 76) + buf_set_byte(b, 4294, 70) + buf_set_byte(b, 4295, 84) + buf_set_byte(b, 4296, 69) + buf_set_byte(b, 4297, 83) + buf_set_byte(b, 4298, 84) + buf_set_byte(b, 4299, 95) + buf_set_byte(b, 4300, 83) + buf_set_byte(b, 4301, 85) + buf_set_byte(b, 4302, 77) + buf_set_byte(b, 4303, 77) + buf_set_byte(b, 4304, 65) + buf_set_byte(b, 4305, 82) + buf_set_byte(b, 4306, 89) + buf_set_byte(b, 4307, 95) + buf_set_byte(b, 4308, 80) + buf_set_byte(b, 4309, 79) + buf_set_byte(b, 4310, 76) + buf_set_byte(b, 4311, 73) + buf_set_byte(b, 4312, 67) + buf_set_byte(b, 4313, 89) + buf_set_byte(b, 4314, 61) + buf_set_byte(b, 4315, 70) + buf_set_byte(b, 4316, 65) + buf_set_byte(b, 4317, 73) + buf_set_byte(b, 4318, 76) + buf_set_byte(b, 4319, 32) + buf_set_byte(b, 4320, 69) + buf_set_byte(b, 4321, 82) + buf_set_byte(b, 4322, 82) + buf_set_byte(b, 4323, 95) + buf_set_byte(b, 4324, 66) + buf_set_byte(b, 4325, 69) + buf_set_byte(b, 4326, 76) + buf_set_byte(b, 4327, 79) + buf_set_byte(b, 4328, 87) + buf_set_byte(b, 4329, 95) + buf_set_byte(b, 4330, 77) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 78) + buf_set_byte(b, 4333, 95) + buf_set_byte(b, 4334, 84) + buf_set_byte(b, 4335, 69) + buf_set_byte(b, 4336, 83) + buf_set_byte(b, 4337, 84) + buf_set_byte(b, 4338, 83) + buf_set_byte(b, 4339, 10) in
  let _s_err_zpass = buf_set_byte(b, 4352, 71) + buf_set_byte(b, 4353, 83) + buf_set_byte(b, 4354, 95) + buf_set_byte(b, 4355, 83) + buf_set_byte(b, 4356, 69) + buf_set_byte(b, 4357, 76) + buf_set_byte(b, 4358, 70) + buf_set_byte(b, 4359, 84) + buf_set_byte(b, 4360, 69) + buf_set_byte(b, 4361, 83) + buf_set_byte(b, 4362, 84) + buf_set_byte(b, 4363, 95) + buf_set_byte(b, 4364, 83) + buf_set_byte(b, 4365, 85) + buf_set_byte(b, 4366, 77) + buf_set_byte(b, 4367, 77) + buf_set_byte(b, 4368, 65) + buf_set_byte(b, 4369, 82) + buf_set_byte(b, 4370, 89) + buf_set_byte(b, 4371, 95) + buf_set_byte(b, 4372, 80) + buf_set_byte(b, 4373, 79) + buf_set_byte(b, 4374, 76) + buf_set_byte(b, 4375, 73) + buf_set_byte(b, 4376, 67) + buf_set_byte(b, 4377, 89) + buf_set_byte(b, 4378, 61) + buf_set_byte(b, 4379, 70) + buf_set_byte(b, 4380, 65) + buf_set_byte(b, 4381, 73) + buf_set_byte(b, 4382, 76) + buf_set_byte(b, 4383, 32) + buf_set_byte(b, 4384, 69) + buf_set_byte(b, 4385, 82) + buf_set_byte(b, 4386, 82) + buf_set_byte(b, 4387, 95) + buf_set_byte(b, 4388, 90) + buf_set_byte(b, 4389, 69) + buf_set_byte(b, 4390, 82) + buf_set_byte(b, 4391, 79) + buf_set_byte(b, 4392, 95) + buf_set_byte(b, 4393, 80) + buf_set_byte(b, 4394, 65) + buf_set_byte(b, 4395, 83) + buf_set_byte(b, 4396, 83) + buf_set_byte(b, 4397, 10) in
  let _s_err_zsec = buf_set_byte(b, 4400, 71) + buf_set_byte(b, 4401, 83) + buf_set_byte(b, 4402, 95) + buf_set_byte(b, 4403, 83) + buf_set_byte(b, 4404, 69) + buf_set_byte(b, 4405, 76) + buf_set_byte(b, 4406, 70) + buf_set_byte(b, 4407, 84) + buf_set_byte(b, 4408, 69) + buf_set_byte(b, 4409, 83) + buf_set_byte(b, 4410, 84) + buf_set_byte(b, 4411, 95) + buf_set_byte(b, 4412, 83) + buf_set_byte(b, 4413, 85) + buf_set_byte(b, 4414, 77) + buf_set_byte(b, 4415, 77) + buf_set_byte(b, 4416, 65) + buf_set_byte(b, 4417, 82) + buf_set_byte(b, 4418, 89) + buf_set_byte(b, 4419, 95) + buf_set_byte(b, 4420, 80) + buf_set_byte(b, 4421, 79) + buf_set_byte(b, 4422, 76) + buf_set_byte(b, 4423, 73) + buf_set_byte(b, 4424, 67) + buf_set_byte(b, 4425, 89) + buf_set_byte(b, 4426, 61) + buf_set_byte(b, 4427, 70) + buf_set_byte(b, 4428, 65) + buf_set_byte(b, 4429, 73) + buf_set_byte(b, 4430, 76) + buf_set_byte(b, 4431, 32) + buf_set_byte(b, 4432, 69) + buf_set_byte(b, 4433, 82) + buf_set_byte(b, 4434, 82) + buf_set_byte(b, 4435, 95) + buf_set_byte(b, 4436, 90) + buf_set_byte(b, 4437, 69) + buf_set_byte(b, 4438, 82) + buf_set_byte(b, 4439, 79) + buf_set_byte(b, 4440, 95) + buf_set_byte(b, 4441, 83) + buf_set_byte(b, 4442, 69) + buf_set_byte(b, 4443, 67) + buf_set_byte(b, 4444, 84) + buf_set_byte(b, 4445, 73) + buf_set_byte(b, 4446, 79) + buf_set_byte(b, 4447, 78) + buf_set_byte(b, 4448, 83) + buf_set_byte(b, 4449, 10) in
  let _s_err_code = buf_set_byte(b, 4464, 69) + buf_set_byte(b, 4465, 82) + buf_set_byte(b, 4466, 82) + buf_set_byte(b, 4467, 95) + buf_set_byte(b, 4468, 85) + buf_set_byte(b, 4469, 78) + buf_set_byte(b, 4470, 75) + buf_set_byte(b, 4471, 78) + buf_set_byte(b, 4472, 79) + buf_set_byte(b, 4473, 87) + buf_set_byte(b, 4474, 78) + buf_set_byte(b, 4475, 95) + buf_set_byte(b, 4476, 67) + buf_set_byte(b, 4477, 79) + buf_set_byte(b, 4478, 68) + buf_set_byte(b, 4479, 69) + buf_set_byte(b, 4480, 10) in
  let _s_err_arg = buf_set_byte(b, 4496, 69) + buf_set_byte(b, 4497, 82) + buf_set_byte(b, 4498, 82) + buf_set_byte(b, 4499, 95) + buf_set_byte(b, 4500, 73) + buf_set_byte(b, 4501, 78) + buf_set_byte(b, 4502, 86) + buf_set_byte(b, 4503, 65) + buf_set_byte(b, 4504, 76) + buf_set_byte(b, 4505, 73) + buf_set_byte(b, 4506, 68) + buf_set_byte(b, 4507, 95) + buf_set_byte(b, 4508, 65) + buf_set_byte(b, 4509, 82) + buf_set_byte(b, 4510, 71) + buf_set_byte(b, 4511, 10) in
  let _s_flag_selftest = buf_set_byte(b, 4528, 45) + buf_set_byte(b, 4529, 45) + buf_set_byte(b, 4530, 115) + buf_set_byte(b, 4531, 101) + buf_set_byte(b, 4532, 108) + buf_set_byte(b, 4533, 102) + buf_set_byte(b, 4534, 116) + buf_set_byte(b, 4535, 101) + buf_set_byte(b, 4536, 115) + buf_set_byte(b, 4537, 116) + buf_set_byte(b, 4538, 0) in
  let _s_flag_gate = buf_set_byte(b, 4544, 45) + buf_set_byte(b, 4545, 45) + buf_set_byte(b, 4546, 103) + buf_set_byte(b, 4547, 97) + buf_set_byte(b, 4548, 116) + buf_set_byte(b, 4549, 101) + buf_set_byte(b, 4550, 0) in
  let _s_flag_check_code = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 99) + buf_set_byte(b, 4563, 104) + buf_set_byte(b, 4564, 101) + buf_set_byte(b, 4565, 99) + buf_set_byte(b, 4566, 107) + buf_set_byte(b, 4567, 45) + buf_set_byte(b, 4568, 99) + buf_set_byte(b, 4569, 111) + buf_set_byte(b, 4570, 100) + buf_set_byte(b, 4571, 101) + buf_set_byte(b, 4572, 0) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_err_fail + _s_err_min + _s_err_zpass + _s_err_zsec + _s_err_code + _s_err_arg + _s_flag_selftest + _s_flag_gate + _s_flag_check_code) != 999999999 ? b : b;

fn gate_code(pass:int, fail:int, sections:int, min_tests:int) -> int =
  fail != 0 ? 1 :
  (pass <= 0 ? 2 :
  (sections <= 0 ? 3 :
  ((pass + fail) < min_tests ? 4 : 0)));

fn valid_code(c:int) -> int =
  (c == 0 ||
   (c >= 601 && c <= 614) ||
   (c >= 701 && c <= 709) ||
   (c >= 801 && c <= 807) ||
   (c >= 901 && c <= 908) ||
   (c >= 921 && c <= 928) ||
   (c >= 941 && c <= 948) ||
   (c >= 1001 && c <= 2744)) ? 1 : 0;

fn st_selftest() -> int =
  (gate_code(1270, 0, 139, 1270) == 0 ? 1 : 0) +
  (gate_code(1300, 0, 140, 1270) == 0 ? 1 : 0) +
  (gate_code(1269, 1, 139, 1270) == 1 ? 1 : 0) +
  (gate_code(0, 0, 139, 10) == 2 ? 1 : 0) +
  (gate_code(100, 0, 0, 10) == 3 ? 1 : 0) +
  (gate_code(1269, 0, 139, 1270) == 4 ? 1 : 0) +
  (valid_code(0) == 1 ? 1 : 0) +
  (valid_code(601) == 1 ? 1 : 0) +
  (valid_code(614) == 1 ? 1 : 0) +
  (valid_code(705) == 1 ? 1 : 0) +
  (valid_code(807) == 1 ? 1 : 0) +
  (valid_code(2744) == 1 ? 1 : 0) +
  (valid_code(500) == 0 ? 1 : 0) +
  (valid_code(9999) == 0 ? 1 : 0);

effect(write)
fn emit_gate(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4176, 32, 0) :
  (code == 1 ? emit_str(b, 4224, 49, 1) :
  (code == 2 ? emit_str(b, 4352, 46, 1) :
  (code == 3 ? emit_str(b, 4400, 50, 1) :
  emit_str(b, 4288, 52, 1))));

effect(write)
fn run_gate(b:int) -> int =
  let pass = parse_nn(b, 2) in
  let fail = parse_nn(b, 3) in
  let sec = parse_nn(b, 4) in
  let mt = parse_nn(b, 5) in
  (pass < 0 || fail < 0 || sec < 0 || mt < 0)
    ? emit_str(b, 4496, 16, 2)
    : emit_gate(b, gate_code(pass, fail, sec, mt));

effect(write)
fn run_code(b:int) -> int =
  let c = parse_nn(b, 2) in
  c < 0 ? emit_str(b, 4496, 16, 2)
        : (valid_code(c) == 1 ? emit_str(b, 4160, 3, 0)
                              : emit_str(b, 4464, 17, 2));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4496, 16, 2) : (
    eq_arg(b, 1, 4528) == 1
      ? (st_selftest() == 14 ? emit_str(b, 4096, 56, 0) : 1)
      : (eq_arg(b, 1, 4544) == 1 && ac == 6
        ? run_gate(b)
        : (eq_arg(b, 1, 4560) == 1 && ac == 3
          ? run_code(b)
          : emit_str(b, 4496, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
