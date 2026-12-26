// Pure-GS zero-libc policy core for scripts/zero-libc-generators/gs_zlg_build_and_test.gs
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

fn step_pref_str(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c2 = buf_byte(b, rd64(b, 40) + i) in
    c2 == 0 ? (let _d = wr64(b, 8, 1) in _d != 999999999 ? b : b) : (
      let c1 = cli_argv_byte(rd64(b, 32), i) in
      c1 != c2 ? (let _u = wr64(b, 16, 1) + wr64(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

fn pref_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = wr64(b, 8, 0) in
  let z1 = wr64(z0, 16, 0) in
  let z2 = wr64(z1, 32, arg_idx) in
  let z3 = wr64(z2, 40, soff) in
  let z4 = iterate(step_pref_str, 64, z3) in
  (z4 != 999999999 && rd64(b, 16) == 0 && rd64(b, 8) == 1) ? 1 : 0;

effect(write)
fn emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 90) + buf_set_byte(b, 4100, 76) + buf_set_byte(b, 4101, 71) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 66) + buf_set_byte(b, 4104, 85) + buf_set_byte(b, 4105, 73) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 68) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 76) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 67) + buf_set_byte(b, 4114, 89) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 69) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 70) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 61) + buf_set_byte(b, 4125, 80) + buf_set_byte(b, 4126, 65) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 112) + buf_set_byte(b, 4131, 97) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 61) + buf_set_byte(b, 4135, 49) + buf_set_byte(b, 4136, 52) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 102) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 105) + buf_set_byte(b, 4141, 108) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 48) + buf_set_byte(b, 4144, 10) in
  let _s_ok = buf_set_byte(b, 4160, 79) + buf_set_byte(b, 4161, 75) + buf_set_byte(b, 4162, 10) in
  let _s_pass = buf_set_byte(b, 4176, 71) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 95) + buf_set_byte(b, 4179, 90) + buf_set_byte(b, 4180, 76) + buf_set_byte(b, 4181, 71) + buf_set_byte(b, 4182, 95) + buf_set_byte(b, 4183, 66) + buf_set_byte(b, 4184, 85) + buf_set_byte(b, 4185, 73) + buf_set_byte(b, 4186, 76) + buf_set_byte(b, 4187, 68) + buf_set_byte(b, 4188, 95) + buf_set_byte(b, 4189, 80) + buf_set_byte(b, 4190, 79) + buf_set_byte(b, 4191, 76) + buf_set_byte(b, 4192, 73) + buf_set_byte(b, 4193, 67) + buf_set_byte(b, 4194, 89) + buf_set_byte(b, 4195, 61) + buf_set_byte(b, 4196, 80) + buf_set_byte(b, 4197, 65) + buf_set_byte(b, 4198, 83) + buf_set_byte(b, 4199, 83) + buf_set_byte(b, 4200, 10) in
  let _s_err_empty = buf_set_byte(b, 4208, 71) + buf_set_byte(b, 4209, 83) + buf_set_byte(b, 4210, 95) + buf_set_byte(b, 4211, 90) + buf_set_byte(b, 4212, 76) + buf_set_byte(b, 4213, 71) + buf_set_byte(b, 4214, 95) + buf_set_byte(b, 4215, 66) + buf_set_byte(b, 4216, 85) + buf_set_byte(b, 4217, 73) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 68) + buf_set_byte(b, 4220, 95) + buf_set_byte(b, 4221, 80) + buf_set_byte(b, 4222, 79) + buf_set_byte(b, 4223, 76) + buf_set_byte(b, 4224, 73) + buf_set_byte(b, 4225, 67) + buf_set_byte(b, 4226, 89) + buf_set_byte(b, 4227, 61) + buf_set_byte(b, 4228, 70) + buf_set_byte(b, 4229, 65) + buf_set_byte(b, 4230, 73) + buf_set_byte(b, 4231, 76) + buf_set_byte(b, 4232, 32) + buf_set_byte(b, 4233, 69) + buf_set_byte(b, 4234, 82) + buf_set_byte(b, 4235, 82) + buf_set_byte(b, 4236, 95) + buf_set_byte(b, 4237, 69) + buf_set_byte(b, 4238, 77) + buf_set_byte(b, 4239, 80) + buf_set_byte(b, 4240, 84) + buf_set_byte(b, 4241, 89) + buf_set_byte(b, 4242, 10) in
  let _s_err_bfail = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 90) + buf_set_byte(b, 4260, 76) + buf_set_byte(b, 4261, 71) + buf_set_byte(b, 4262, 95) + buf_set_byte(b, 4263, 66) + buf_set_byte(b, 4264, 85) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 68) + buf_set_byte(b, 4268, 95) + buf_set_byte(b, 4269, 80) + buf_set_byte(b, 4270, 79) + buf_set_byte(b, 4271, 76) + buf_set_byte(b, 4272, 73) + buf_set_byte(b, 4273, 67) + buf_set_byte(b, 4274, 89) + buf_set_byte(b, 4275, 61) + buf_set_byte(b, 4276, 70) + buf_set_byte(b, 4277, 65) + buf_set_byte(b, 4278, 73) + buf_set_byte(b, 4279, 76) + buf_set_byte(b, 4280, 32) + buf_set_byte(b, 4281, 69) + buf_set_byte(b, 4282, 82) + buf_set_byte(b, 4283, 82) + buf_set_byte(b, 4284, 95) + buf_set_byte(b, 4285, 66) + buf_set_byte(b, 4286, 85) + buf_set_byte(b, 4287, 73) + buf_set_byte(b, 4288, 76) + buf_set_byte(b, 4289, 68) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 70) + buf_set_byte(b, 4292, 65) + buf_set_byte(b, 4293, 73) + buf_set_byte(b, 4294, 76) + buf_set_byte(b, 4295, 10) in
  let _s_err_bmis = buf_set_byte(b, 4304, 71) + buf_set_byte(b, 4305, 83) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 90) + buf_set_byte(b, 4308, 76) + buf_set_byte(b, 4309, 71) + buf_set_byte(b, 4310, 95) + buf_set_byte(b, 4311, 66) + buf_set_byte(b, 4312, 85) + buf_set_byte(b, 4313, 73) + buf_set_byte(b, 4314, 76) + buf_set_byte(b, 4315, 68) + buf_set_byte(b, 4316, 95) + buf_set_byte(b, 4317, 80) + buf_set_byte(b, 4318, 79) + buf_set_byte(b, 4319, 76) + buf_set_byte(b, 4320, 73) + buf_set_byte(b, 4321, 67) + buf_set_byte(b, 4322, 89) + buf_set_byte(b, 4323, 61) + buf_set_byte(b, 4324, 70) + buf_set_byte(b, 4325, 65) + buf_set_byte(b, 4326, 73) + buf_set_byte(b, 4327, 76) + buf_set_byte(b, 4328, 32) + buf_set_byte(b, 4329, 69) + buf_set_byte(b, 4330, 82) + buf_set_byte(b, 4331, 82) + buf_set_byte(b, 4332, 95) + buf_set_byte(b, 4333, 66) + buf_set_byte(b, 4334, 85) + buf_set_byte(b, 4335, 73) + buf_set_byte(b, 4336, 76) + buf_set_byte(b, 4337, 84) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 77) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 83) + buf_set_byte(b, 4342, 77) + buf_set_byte(b, 4343, 65) + buf_set_byte(b, 4344, 84) + buf_set_byte(b, 4345, 67) + buf_set_byte(b, 4346, 72) + buf_set_byte(b, 4347, 10) in
  let _s_err_sfail = buf_set_byte(b, 4352, 71) + buf_set_byte(b, 4353, 83) + buf_set_byte(b, 4354, 95) + buf_set_byte(b, 4355, 90) + buf_set_byte(b, 4356, 76) + buf_set_byte(b, 4357, 71) + buf_set_byte(b, 4358, 95) + buf_set_byte(b, 4359, 66) + buf_set_byte(b, 4360, 85) + buf_set_byte(b, 4361, 73) + buf_set_byte(b, 4362, 76) + buf_set_byte(b, 4363, 68) + buf_set_byte(b, 4364, 95) + buf_set_byte(b, 4365, 80) + buf_set_byte(b, 4366, 79) + buf_set_byte(b, 4367, 76) + buf_set_byte(b, 4368, 73) + buf_set_byte(b, 4369, 67) + buf_set_byte(b, 4370, 89) + buf_set_byte(b, 4371, 61) + buf_set_byte(b, 4372, 70) + buf_set_byte(b, 4373, 65) + buf_set_byte(b, 4374, 73) + buf_set_byte(b, 4375, 76) + buf_set_byte(b, 4376, 32) + buf_set_byte(b, 4377, 69) + buf_set_byte(b, 4378, 82) + buf_set_byte(b, 4379, 82) + buf_set_byte(b, 4380, 95) + buf_set_byte(b, 4381, 83) + buf_set_byte(b, 4382, 72) + buf_set_byte(b, 4383, 65) + buf_set_byte(b, 4384, 95) + buf_set_byte(b, 4385, 70) + buf_set_byte(b, 4386, 65) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 76) + buf_set_byte(b, 4389, 10) in
  let _s_err_smis = buf_set_byte(b, 4400, 71) + buf_set_byte(b, 4401, 83) + buf_set_byte(b, 4402, 95) + buf_set_byte(b, 4403, 90) + buf_set_byte(b, 4404, 76) + buf_set_byte(b, 4405, 71) + buf_set_byte(b, 4406, 95) + buf_set_byte(b, 4407, 66) + buf_set_byte(b, 4408, 85) + buf_set_byte(b, 4409, 73) + buf_set_byte(b, 4410, 76) + buf_set_byte(b, 4411, 68) + buf_set_byte(b, 4412, 95) + buf_set_byte(b, 4413, 80) + buf_set_byte(b, 4414, 79) + buf_set_byte(b, 4415, 76) + buf_set_byte(b, 4416, 73) + buf_set_byte(b, 4417, 67) + buf_set_byte(b, 4418, 89) + buf_set_byte(b, 4419, 61) + buf_set_byte(b, 4420, 70) + buf_set_byte(b, 4421, 65) + buf_set_byte(b, 4422, 73) + buf_set_byte(b, 4423, 76) + buf_set_byte(b, 4424, 32) + buf_set_byte(b, 4425, 69) + buf_set_byte(b, 4426, 82) + buf_set_byte(b, 4427, 82) + buf_set_byte(b, 4428, 95) + buf_set_byte(b, 4429, 83) + buf_set_byte(b, 4430, 72) + buf_set_byte(b, 4431, 65) + buf_set_byte(b, 4432, 95) + buf_set_byte(b, 4433, 77) + buf_set_byte(b, 4434, 73) + buf_set_byte(b, 4435, 83) + buf_set_byte(b, 4436, 77) + buf_set_byte(b, 4437, 65) + buf_set_byte(b, 4438, 84) + buf_set_byte(b, 4439, 67) + buf_set_byte(b, 4440, 72) + buf_set_byte(b, 4441, 10) in
  let _s_err_nz = buf_set_byte(b, 4448, 71) + buf_set_byte(b, 4449, 83) + buf_set_byte(b, 4450, 95) + buf_set_byte(b, 4451, 90) + buf_set_byte(b, 4452, 76) + buf_set_byte(b, 4453, 71) + buf_set_byte(b, 4454, 95) + buf_set_byte(b, 4455, 66) + buf_set_byte(b, 4456, 85) + buf_set_byte(b, 4457, 73) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 68) + buf_set_byte(b, 4460, 95) + buf_set_byte(b, 4461, 80) + buf_set_byte(b, 4462, 79) + buf_set_byte(b, 4463, 76) + buf_set_byte(b, 4464, 73) + buf_set_byte(b, 4465, 67) + buf_set_byte(b, 4466, 89) + buf_set_byte(b, 4467, 61) + buf_set_byte(b, 4468, 70) + buf_set_byte(b, 4469, 65) + buf_set_byte(b, 4470, 73) + buf_set_byte(b, 4471, 76) + buf_set_byte(b, 4472, 32) + buf_set_byte(b, 4473, 69) + buf_set_byte(b, 4474, 82) + buf_set_byte(b, 4475, 82) + buf_set_byte(b, 4476, 95) + buf_set_byte(b, 4477, 78) + buf_set_byte(b, 4478, 79) + buf_set_byte(b, 4479, 78) + buf_set_byte(b, 4480, 90) + buf_set_byte(b, 4481, 69) + buf_set_byte(b, 4482, 82) + buf_set_byte(b, 4483, 79) + buf_set_byte(b, 4484, 95) + buf_set_byte(b, 4485, 76) + buf_set_byte(b, 4486, 73) + buf_set_byte(b, 4487, 66) + buf_set_byte(b, 4488, 67) + buf_set_byte(b, 4489, 10) in
  let _s_err_fam = buf_set_byte(b, 4496, 69) + buf_set_byte(b, 4497, 82) + buf_set_byte(b, 4498, 82) + buf_set_byte(b, 4499, 95) + buf_set_byte(b, 4500, 85) + buf_set_byte(b, 4501, 78) + buf_set_byte(b, 4502, 75) + buf_set_byte(b, 4503, 78) + buf_set_byte(b, 4504, 79) + buf_set_byte(b, 4505, 87) + buf_set_byte(b, 4506, 78) + buf_set_byte(b, 4507, 95) + buf_set_byte(b, 4508, 70) + buf_set_byte(b, 4509, 65) + buf_set_byte(b, 4510, 77) + buf_set_byte(b, 4511, 73) + buf_set_byte(b, 4512, 76) + buf_set_byte(b, 4513, 89) + buf_set_byte(b, 4514, 10) in
  let _s_err_arg = buf_set_byte(b, 4528, 69) + buf_set_byte(b, 4529, 82) + buf_set_byte(b, 4530, 82) + buf_set_byte(b, 4531, 95) + buf_set_byte(b, 4532, 73) + buf_set_byte(b, 4533, 78) + buf_set_byte(b, 4534, 86) + buf_set_byte(b, 4535, 65) + buf_set_byte(b, 4536, 76) + buf_set_byte(b, 4537, 73) + buf_set_byte(b, 4538, 68) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 65) + buf_set_byte(b, 4541, 82) + buf_set_byte(b, 4542, 71) + buf_set_byte(b, 4543, 10) in
  let _s_flag_st = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 101) + buf_set_byte(b, 4564, 108) + buf_set_byte(b, 4565, 102) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 101) + buf_set_byte(b, 4568, 115) + buf_set_byte(b, 4569, 116) + buf_set_byte(b, 4570, 0) in
  let _s_flag_gate = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 103) + buf_set_byte(b, 4579, 97) + buf_set_byte(b, 4580, 116) + buf_set_byte(b, 4581, 101) + buf_set_byte(b, 4582, 0) in
  let _s_flag_fam = buf_set_byte(b, 4592, 45) + buf_set_byte(b, 4593, 45) + buf_set_byte(b, 4594, 99) + buf_set_byte(b, 4595, 104) + buf_set_byte(b, 4596, 101) + buf_set_byte(b, 4597, 99) + buf_set_byte(b, 4598, 107) + buf_set_byte(b, 4599, 45) + buf_set_byte(b, 4600, 102) + buf_set_byte(b, 4601, 97) + buf_set_byte(b, 4602, 109) + buf_set_byte(b, 4603, 105) + buf_set_byte(b, 4604, 108) + buf_set_byte(b, 4605, 121) + buf_set_byte(b, 4606, 0) in
  let _s_f1 = buf_set_byte(b, 4608, 103) + buf_set_byte(b, 4609, 115) + buf_set_byte(b, 4610, 95) + buf_set_byte(b, 4611, 118) + buf_set_byte(b, 4612, 101) + buf_set_byte(b, 4613, 114) + buf_set_byte(b, 4614, 105) + buf_set_byte(b, 4615, 102) + buf_set_byte(b, 4616, 121) + buf_set_byte(b, 4617, 95) + buf_set_byte(b, 4618, 103) + buf_set_byte(b, 4619, 114) + buf_set_byte(b, 4620, 101) + buf_set_byte(b, 4621, 101) + buf_set_byte(b, 4622, 110) + buf_set_byte(b, 4623, 99) + buf_set_byte(b, 4624, 104) + buf_set_byte(b, 4625, 97) + buf_set_byte(b, 4626, 116) + buf_set_byte(b, 4627, 95) + buf_set_byte(b, 4628, 109) + buf_set_byte(b, 4629, 106) + buf_set_byte(b, 4630, 115) + buf_set_byte(b, 4631, 95) + buf_set_byte(b, 4632, 0) in
  let _s_f2 = buf_set_byte(b, 4640, 103) + buf_set_byte(b, 4641, 115) + buf_set_byte(b, 4642, 95) + buf_set_byte(b, 4643, 118) + buf_set_byte(b, 4644, 101) + buf_set_byte(b, 4645, 114) + buf_set_byte(b, 4646, 105) + buf_set_byte(b, 4647, 102) + buf_set_byte(b, 4648, 121) + buf_set_byte(b, 4649, 95) + buf_set_byte(b, 4650, 103) + buf_set_byte(b, 4651, 114) + buf_set_byte(b, 4652, 101) + buf_set_byte(b, 4653, 101) + buf_set_byte(b, 4654, 110) + buf_set_byte(b, 4655, 99) + buf_set_byte(b, 4656, 104) + buf_set_byte(b, 4657, 97) + buf_set_byte(b, 4658, 116) + buf_set_byte(b, 4659, 95) + buf_set_byte(b, 4660, 122) + buf_set_byte(b, 4661, 108) + buf_set_byte(b, 4662, 95) + buf_set_byte(b, 4663, 0) in
  let _s_f3 = buf_set_byte(b, 4672, 103) + buf_set_byte(b, 4673, 115) + buf_set_byte(b, 4674, 95) + buf_set_byte(b, 4675, 118) + buf_set_byte(b, 4676, 101) + buf_set_byte(b, 4677, 114) + buf_set_byte(b, 4678, 105) + buf_set_byte(b, 4679, 102) + buf_set_byte(b, 4680, 121) + buf_set_byte(b, 4681, 95) + buf_set_byte(b, 4682, 104) + buf_set_byte(b, 4683, 116) + buf_set_byte(b, 4684, 116) + buf_set_byte(b, 4685, 112) + buf_set_byte(b, 4686, 95) + buf_set_byte(b, 4687, 122) + buf_set_byte(b, 4688, 108) + buf_set_byte(b, 4689, 95) + buf_set_byte(b, 4690, 0) in
  let _s_f4 = buf_set_byte(b, 4704, 103) + buf_set_byte(b, 4705, 115) + buf_set_byte(b, 4706, 95) + buf_set_byte(b, 4707, 118) + buf_set_byte(b, 4708, 101) + buf_set_byte(b, 4709, 114) + buf_set_byte(b, 4710, 105) + buf_set_byte(b, 4711, 102) + buf_set_byte(b, 4712, 121) + buf_set_byte(b, 4713, 95) + buf_set_byte(b, 4714, 110) + buf_set_byte(b, 4715, 97) + buf_set_byte(b, 4716, 116) + buf_set_byte(b, 4717, 105) + buf_set_byte(b, 4718, 118) + buf_set_byte(b, 4719, 101) + buf_set_byte(b, 4720, 95) + buf_set_byte(b, 4721, 101) + buf_set_byte(b, 4722, 120) + buf_set_byte(b, 4723, 116) + buf_set_byte(b, 4724, 114) + buf_set_byte(b, 4725, 97) + buf_set_byte(b, 4726, 95) + buf_set_byte(b, 4727, 0) in
  let _s_f5 = buf_set_byte(b, 4736, 103) + buf_set_byte(b, 4737, 115) + buf_set_byte(b, 4738, 95) + buf_set_byte(b, 4739, 118) + buf_set_byte(b, 4740, 101) + buf_set_byte(b, 4741, 114) + buf_set_byte(b, 4742, 105) + buf_set_byte(b, 4743, 102) + buf_set_byte(b, 4744, 121) + buf_set_byte(b, 4745, 95) + buf_set_byte(b, 4746, 110) + buf_set_byte(b, 4747, 97) + buf_set_byte(b, 4748, 116) + buf_set_byte(b, 4749, 105) + buf_set_byte(b, 4750, 118) + buf_set_byte(b, 4751, 101) + buf_set_byte(b, 4752, 95) + buf_set_byte(b, 4753, 104) + buf_set_byte(b, 4754, 116) + buf_set_byte(b, 4755, 116) + buf_set_byte(b, 4756, 112) + buf_set_byte(b, 4757, 49) + buf_set_byte(b, 4758, 95) + buf_set_byte(b, 4759, 122) + buf_set_byte(b, 4760, 108) + buf_set_byte(b, 4761, 46) + buf_set_byte(b, 4762, 101) + buf_set_byte(b, 4763, 108) + buf_set_byte(b, 4764, 102) + buf_set_byte(b, 4765, 0) in
  let _s_f6 = buf_set_byte(b, 4768, 103) + buf_set_byte(b, 4769, 115) + buf_set_byte(b, 4770, 95) + buf_set_byte(b, 4771, 118) + buf_set_byte(b, 4772, 101) + buf_set_byte(b, 4773, 114) + buf_set_byte(b, 4774, 105) + buf_set_byte(b, 4775, 102) + buf_set_byte(b, 4776, 121) + buf_set_byte(b, 4777, 95) + buf_set_byte(b, 4778, 110) + buf_set_byte(b, 4779, 97) + buf_set_byte(b, 4780, 116) + buf_set_byte(b, 4781, 105) + buf_set_byte(b, 4782, 118) + buf_set_byte(b, 4783, 101) + buf_set_byte(b, 4784, 95) + buf_set_byte(b, 4785, 106) + buf_set_byte(b, 4786, 115) + buf_set_byte(b, 4787, 111) + buf_set_byte(b, 4788, 110) + buf_set_byte(b, 4789, 95) + buf_set_byte(b, 4790, 122) + buf_set_byte(b, 4791, 108) + buf_set_byte(b, 4792, 46) + buf_set_byte(b, 4793, 101) + buf_set_byte(b, 4794, 108) + buf_set_byte(b, 4795, 102) + buf_set_byte(b, 4796, 0) in
  let _s_f7 = buf_set_byte(b, 4800, 103) + buf_set_byte(b, 4801, 115) + buf_set_byte(b, 4802, 95) + buf_set_byte(b, 4803, 118) + buf_set_byte(b, 4804, 101) + buf_set_byte(b, 4805, 114) + buf_set_byte(b, 4806, 105) + buf_set_byte(b, 4807, 102) + buf_set_byte(b, 4808, 121) + buf_set_byte(b, 4809, 95) + buf_set_byte(b, 4810, 109) + buf_set_byte(b, 4811, 121) + buf_set_byte(b, 4812, 118) + buf_set_byte(b, 4813, 112) + buf_set_byte(b, 4814, 110) + buf_set_byte(b, 4815, 95) + buf_set_byte(b, 4816, 103) + buf_set_byte(b, 4817, 97) + buf_set_byte(b, 4818, 116) + buf_set_byte(b, 4819, 101) + buf_set_byte(b, 4820, 46) + buf_set_byte(b, 4821, 101) + buf_set_byte(b, 4822, 108) + buf_set_byte(b, 4823, 102) + buf_set_byte(b, 4824, 0) in
  let _s_f8 = buf_set_byte(b, 4832, 103) + buf_set_byte(b, 4833, 115) + buf_set_byte(b, 4834, 95) + buf_set_byte(b, 4835, 118) + buf_set_byte(b, 4836, 101) + buf_set_byte(b, 4837, 114) + buf_set_byte(b, 4838, 105) + buf_set_byte(b, 4839, 102) + buf_set_byte(b, 4840, 121) + buf_set_byte(b, 4841, 95) + buf_set_byte(b, 4842, 111) + buf_set_byte(b, 4843, 109) + buf_set_byte(b, 4844, 95) + buf_set_byte(b, 4845, 103) + buf_set_byte(b, 4846, 97) + buf_set_byte(b, 4847, 116) + buf_set_byte(b, 4848, 101) + buf_set_byte(b, 4849, 46) + buf_set_byte(b, 4850, 101) + buf_set_byte(b, 4851, 108) + buf_set_byte(b, 4852, 102) + buf_set_byte(b, 4853, 0) in
  let _s_f9 = buf_set_byte(b, 4864, 103) + buf_set_byte(b, 4865, 115) + buf_set_byte(b, 4866, 95) + buf_set_byte(b, 4867, 116) + buf_set_byte(b, 4868, 101) + buf_set_byte(b, 4869, 115) + buf_set_byte(b, 4870, 116) + buf_set_byte(b, 4871, 95) + buf_set_byte(b, 4872, 122) + buf_set_byte(b, 4873, 101) + buf_set_byte(b, 4874, 114) + buf_set_byte(b, 4875, 111) + buf_set_byte(b, 4876, 95) + buf_set_byte(b, 4877, 110) + buf_set_byte(b, 4878, 111) + buf_set_byte(b, 4879, 100) + buf_set_byte(b, 4880, 101) + buf_set_byte(b, 4881, 95) + buf_set_byte(b, 4882, 114) + buf_set_byte(b, 4883, 117) + buf_set_byte(b, 4884, 110) + buf_set_byte(b, 4885, 110) + buf_set_byte(b, 4886, 101) + buf_set_byte(b, 4887, 114) + buf_set_byte(b, 4888, 46) + buf_set_byte(b, 4889, 101) + buf_set_byte(b, 4890, 108) + buf_set_byte(b, 4891, 102) + buf_set_byte(b, 4892, 0) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_err_empty + _s_err_bfail + _s_err_bmis + _s_err_sfail + _s_err_smis + _s_err_nz + _s_err_fam + _s_err_arg + _s_flag_st + _s_flag_gate + _s_flag_fam + _s_f1 + _s_f2 + _s_f3 + _s_f4 + _s_f5 + _s_f6 + _s_f7 + _s_f8 + _s_f9) != 999999999 ? b : b;

fn zlg_gate(tot:int, bok:int, bfail:int, sok:int, sfail:int, nz:int) -> int =
  tot <= 0 ? 1 :
  (bfail != 0 ? 2 :
  (bok != tot ? 3 :
  (sfail != 0 ? 4 :
  (sok != tot ? 5 :
  (nz != 1 ? 6 : 0)))));

fn zlg_selftest() -> int =
  (zlg_gate(195, 195, 0, 195, 0, 1) == 0 ? 1 : 0) +
  (zlg_gate(1, 1, 0, 1, 0, 1) == 0 ? 1 : 0) +
  (zlg_gate(0, 0, 0, 0, 0, 1) == 1 ? 1 : 0) +
  (zlg_gate(195, 194, 1, 195, 0, 1) == 2 ? 1 : 0) +
  (zlg_gate(195, 194, 0, 195, 0, 1) == 3 ? 1 : 0) +
  (zlg_gate(195, 195, 0, 194, 1, 1) == 4 ? 1 : 0) +
  (zlg_gate(195, 195, 0, 194, 0, 1) == 5 ? 1 : 0) +
  (zlg_gate(195, 195, 0, 195, 0, 0) == 6 ? 1 : 0) +
  (zlg_gate(195, 195, 0, 195, 0, 2) == 6 ? 1 : 0) +
  (zlg_gate(50, 50, 0, 50, 0, 1) == 0 ? 1 : 0) +
  (zlg_gate(0, 0, 1, 0, 0, 1) == 1 ? 1 : 0) +
  (zlg_gate(10, 9, 2, 8, 1, 0) == 2 ? 1 : 0) +
  (zlg_gate(10, 10, 0, 9, 0, 0) == 5 ? 1 : 0) +
  (zlg_gate(200, 200, 0, 200, 0, 1) == 0 ? 1 : 0);

effect(write)
fn emit_zlg(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4176, 25, 0) :
  (code == 1 ? emit_str(b, 4208, 35, 1) :
  (code == 2 ? emit_str(b, 4256, 40, 1) :
  (code == 3 ? emit_str(b, 4304, 44, 1) :
  (code == 4 ? emit_str(b, 4352, 38, 1) :
  (code == 5 ? emit_str(b, 4400, 42, 1) :
  emit_str(b, 4448, 42, 1))))));

fn is_zlg_fam(b:int) -> int =
  (pref_arg(b, 2, 4608) == 1 ||
   pref_arg(b, 2, 4640) == 1 ||
   pref_arg(b, 2, 4672) == 1 ||
   pref_arg(b, 2, 4704) == 1 ||
   eq_arg(b, 2, 4736) == 1 ||
   eq_arg(b, 2, 4768) == 1 ||
   eq_arg(b, 2, 4800) == 1 ||
   eq_arg(b, 2, 4832) == 1 ||
   eq_arg(b, 2, 4864) == 1) ? 1 : 0;

effect(write)
fn run_zlg_gate(b:int) -> int =
  let tot = parse_nn(b, 2) in
  let bok = parse_nn(b, 3) in
  let bf = parse_nn(b, 4) in
  let sok = parse_nn(b, 5) in
  let sf = parse_nn(b, 6) in
  let nz = parse_nn(b, 7) in
  (tot < 0 || bok < 0 || bf < 0 || sok < 0 || sf < 0 || nz < 0)
    ? emit_str(b, 4528, 16, 2)
    : emit_zlg(b, zlg_gate(tot, bok, bf, sok, sf, nz));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4528, 16, 2) : (
    eq_arg(b, 1, 4560) == 1
      ? (zlg_selftest() == 14 ? emit_str(b, 4096, 49, 0) : 1)
      : (eq_arg(b, 1, 4576) == 1 && ac == 8
        ? run_zlg_gate(b)
        : (eq_arg(b, 1, 4592) == 1 && ac == 3
          ? (is_zlg_fam(b) == 1 ? emit_str(b, 4160, 3, 0) : emit_str(b, 4496, 19, 2))
          : emit_str(b, 4528, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
