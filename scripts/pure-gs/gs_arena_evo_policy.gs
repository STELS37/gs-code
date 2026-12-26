// Pure-GS zero-libc policy core for scripts/test-arena-evolution.sh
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
fn emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 65) + buf_set_byte(b, 4100, 82) + buf_set_byte(b, 4101, 69) + buf_set_byte(b, 4102, 78) + buf_set_byte(b, 4103, 65) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 86) + buf_set_byte(b, 4107, 79) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 76) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 67) + buf_set_byte(b, 4114, 89) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 69) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 70) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 61) + buf_set_byte(b, 4125, 80) + buf_set_byte(b, 4126, 65) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 112) + buf_set_byte(b, 4131, 97) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 61) + buf_set_byte(b, 4135, 49) + buf_set_byte(b, 4136, 52) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 102) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 105) + buf_set_byte(b, 4141, 108) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 48) + buf_set_byte(b, 4144, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 65) + buf_set_byte(b, 4164, 82) + buf_set_byte(b, 4165, 69) + buf_set_byte(b, 4166, 78) + buf_set_byte(b, 4167, 65) + buf_set_byte(b, 4168, 95) + buf_set_byte(b, 4169, 69) + buf_set_byte(b, 4170, 86) + buf_set_byte(b, 4171, 79) + buf_set_byte(b, 4172, 95) + buf_set_byte(b, 4173, 80) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 76) + buf_set_byte(b, 4176, 73) + buf_set_byte(b, 4177, 67) + buf_set_byte(b, 4178, 89) + buf_set_byte(b, 4179, 61) + buf_set_byte(b, 4180, 80) + buf_set_byte(b, 4181, 65) + buf_set_byte(b, 4182, 83) + buf_set_byte(b, 4183, 83) + buf_set_byte(b, 4184, 10) in
  let _s_e1 = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 65) + buf_set_byte(b, 4196, 82) + buf_set_byte(b, 4197, 69) + buf_set_byte(b, 4198, 78) + buf_set_byte(b, 4199, 65) + buf_set_byte(b, 4200, 95) + buf_set_byte(b, 4201, 69) + buf_set_byte(b, 4202, 86) + buf_set_byte(b, 4203, 79) + buf_set_byte(b, 4204, 95) + buf_set_byte(b, 4205, 80) + buf_set_byte(b, 4206, 79) + buf_set_byte(b, 4207, 76) + buf_set_byte(b, 4208, 73) + buf_set_byte(b, 4209, 67) + buf_set_byte(b, 4210, 89) + buf_set_byte(b, 4211, 61) + buf_set_byte(b, 4212, 70) + buf_set_byte(b, 4213, 65) + buf_set_byte(b, 4214, 73) + buf_set_byte(b, 4215, 76) + buf_set_byte(b, 4216, 32) + buf_set_byte(b, 4217, 69) + buf_set_byte(b, 4218, 82) + buf_set_byte(b, 4219, 82) + buf_set_byte(b, 4220, 95) + buf_set_byte(b, 4221, 66) + buf_set_byte(b, 4222, 65) + buf_set_byte(b, 4223, 83) + buf_set_byte(b, 4224, 69) + buf_set_byte(b, 4225, 76) + buf_set_byte(b, 4226, 73) + buf_set_byte(b, 4227, 78) + buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 95) + buf_set_byte(b, 4230, 83) + buf_set_byte(b, 4231, 72) + buf_set_byte(b, 4232, 65) + buf_set_byte(b, 4233, 50) + buf_set_byte(b, 4234, 53) + buf_set_byte(b, 4235, 54) + buf_set_byte(b, 4236, 10) in
  let _s_e2 = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 65) + buf_set_byte(b, 4244, 82) + buf_set_byte(b, 4245, 69) + buf_set_byte(b, 4246, 78) + buf_set_byte(b, 4247, 65) + buf_set_byte(b, 4248, 95) + buf_set_byte(b, 4249, 69) + buf_set_byte(b, 4250, 86) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 95) + buf_set_byte(b, 4253, 80) + buf_set_byte(b, 4254, 79) + buf_set_byte(b, 4255, 76) + buf_set_byte(b, 4256, 73) + buf_set_byte(b, 4257, 67) + buf_set_byte(b, 4258, 89) + buf_set_byte(b, 4259, 61) + buf_set_byte(b, 4260, 70) + buf_set_byte(b, 4261, 65) + buf_set_byte(b, 4262, 73) + buf_set_byte(b, 4263, 76) + buf_set_byte(b, 4264, 32) + buf_set_byte(b, 4265, 69) + buf_set_byte(b, 4266, 82) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 95) + buf_set_byte(b, 4269, 84) + buf_set_byte(b, 4270, 65) + buf_set_byte(b, 4271, 83) + buf_set_byte(b, 4272, 75) + buf_set_byte(b, 4273, 83) + buf_set_byte(b, 4274, 95) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 78) + buf_set_byte(b, 4277, 67) + buf_set_byte(b, 4278, 79) + buf_set_byte(b, 4279, 77) + buf_set_byte(b, 4280, 80) + buf_set_byte(b, 4281, 76) + buf_set_byte(b, 4282, 69) + buf_set_byte(b, 4283, 84) + buf_set_byte(b, 4284, 69) + buf_set_byte(b, 4285, 10) in
  let _s_e3 = buf_set_byte(b, 4296, 71) + buf_set_byte(b, 4297, 83) + buf_set_byte(b, 4298, 95) + buf_set_byte(b, 4299, 65) + buf_set_byte(b, 4300, 82) + buf_set_byte(b, 4301, 69) + buf_set_byte(b, 4302, 78) + buf_set_byte(b, 4303, 65) + buf_set_byte(b, 4304, 95) + buf_set_byte(b, 4305, 69) + buf_set_byte(b, 4306, 86) + buf_set_byte(b, 4307, 79) + buf_set_byte(b, 4308, 95) + buf_set_byte(b, 4309, 80) + buf_set_byte(b, 4310, 79) + buf_set_byte(b, 4311, 76) + buf_set_byte(b, 4312, 73) + buf_set_byte(b, 4313, 67) + buf_set_byte(b, 4314, 89) + buf_set_byte(b, 4315, 61) + buf_set_byte(b, 4316, 70) + buf_set_byte(b, 4317, 65) + buf_set_byte(b, 4318, 73) + buf_set_byte(b, 4319, 76) + buf_set_byte(b, 4320, 32) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 82) + buf_set_byte(b, 4323, 82) + buf_set_byte(b, 4324, 95) + buf_set_byte(b, 4325, 68) + buf_set_byte(b, 4326, 69) + buf_set_byte(b, 4327, 84) + buf_set_byte(b, 4328, 95) + buf_set_byte(b, 4329, 77) + buf_set_byte(b, 4330, 73) + buf_set_byte(b, 4331, 83) + buf_set_byte(b, 4332, 77) + buf_set_byte(b, 4333, 65) + buf_set_byte(b, 4334, 84) + buf_set_byte(b, 4335, 67) + buf_set_byte(b, 4336, 72) + buf_set_byte(b, 4337, 10) in
  let _s_e4 = buf_set_byte(b, 4344, 71) + buf_set_byte(b, 4345, 83) + buf_set_byte(b, 4346, 95) + buf_set_byte(b, 4347, 65) + buf_set_byte(b, 4348, 82) + buf_set_byte(b, 4349, 69) + buf_set_byte(b, 4350, 78) + buf_set_byte(b, 4351, 65) + buf_set_byte(b, 4352, 95) + buf_set_byte(b, 4353, 69) + buf_set_byte(b, 4354, 86) + buf_set_byte(b, 4355, 79) + buf_set_byte(b, 4356, 95) + buf_set_byte(b, 4357, 80) + buf_set_byte(b, 4358, 79) + buf_set_byte(b, 4359, 76) + buf_set_byte(b, 4360, 73) + buf_set_byte(b, 4361, 67) + buf_set_byte(b, 4362, 89) + buf_set_byte(b, 4363, 61) + buf_set_byte(b, 4364, 70) + buf_set_byte(b, 4365, 65) + buf_set_byte(b, 4366, 73) + buf_set_byte(b, 4367, 76) + buf_set_byte(b, 4368, 32) + buf_set_byte(b, 4369, 69) + buf_set_byte(b, 4370, 82) + buf_set_byte(b, 4371, 82) + buf_set_byte(b, 4372, 95) + buf_set_byte(b, 4373, 83) + buf_set_byte(b, 4374, 72) + buf_set_byte(b, 4375, 65) + buf_set_byte(b, 4376, 95) + buf_set_byte(b, 4377, 68) + buf_set_byte(b, 4378, 82) + buf_set_byte(b, 4379, 73) + buf_set_byte(b, 4380, 70) + buf_set_byte(b, 4381, 84) + buf_set_byte(b, 4382, 10) in
  let _s_e5 = buf_set_byte(b, 4392, 71) + buf_set_byte(b, 4393, 83) + buf_set_byte(b, 4394, 95) + buf_set_byte(b, 4395, 65) + buf_set_byte(b, 4396, 82) + buf_set_byte(b, 4397, 69) + buf_set_byte(b, 4398, 78) + buf_set_byte(b, 4399, 65) + buf_set_byte(b, 4400, 95) + buf_set_byte(b, 4401, 69) + buf_set_byte(b, 4402, 86) + buf_set_byte(b, 4403, 79) + buf_set_byte(b, 4404, 95) + buf_set_byte(b, 4405, 80) + buf_set_byte(b, 4406, 79) + buf_set_byte(b, 4407, 76) + buf_set_byte(b, 4408, 73) + buf_set_byte(b, 4409, 67) + buf_set_byte(b, 4410, 89) + buf_set_byte(b, 4411, 61) + buf_set_byte(b, 4412, 70) + buf_set_byte(b, 4413, 65) + buf_set_byte(b, 4414, 73) + buf_set_byte(b, 4415, 76) + buf_set_byte(b, 4416, 32) + buf_set_byte(b, 4417, 69) + buf_set_byte(b, 4418, 82) + buf_set_byte(b, 4419, 82) + buf_set_byte(b, 4420, 95) + buf_set_byte(b, 4421, 83) + buf_set_byte(b, 4422, 67) + buf_set_byte(b, 4423, 79) + buf_set_byte(b, 4424, 82) + buf_set_byte(b, 4425, 69) + buf_set_byte(b, 4426, 95) + buf_set_byte(b, 4427, 68) + buf_set_byte(b, 4428, 82) + buf_set_byte(b, 4429, 79) + buf_set_byte(b, 4430, 80) + buf_set_byte(b, 4431, 10) in
  let _s_e6 = buf_set_byte(b, 4440, 71) + buf_set_byte(b, 4441, 83) + buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 65) + buf_set_byte(b, 4444, 82) + buf_set_byte(b, 4445, 69) + buf_set_byte(b, 4446, 78) + buf_set_byte(b, 4447, 65) + buf_set_byte(b, 4448, 95) + buf_set_byte(b, 4449, 69) + buf_set_byte(b, 4450, 86) + buf_set_byte(b, 4451, 79) + buf_set_byte(b, 4452, 95) + buf_set_byte(b, 4453, 80) + buf_set_byte(b, 4454, 79) + buf_set_byte(b, 4455, 76) + buf_set_byte(b, 4456, 73) + buf_set_byte(b, 4457, 67) + buf_set_byte(b, 4458, 89) + buf_set_byte(b, 4459, 61) + buf_set_byte(b, 4460, 70) + buf_set_byte(b, 4461, 65) + buf_set_byte(b, 4462, 73) + buf_set_byte(b, 4463, 76) + buf_set_byte(b, 4464, 32) + buf_set_byte(b, 4465, 69) + buf_set_byte(b, 4466, 82) + buf_set_byte(b, 4467, 82) + buf_set_byte(b, 4468, 95) + buf_set_byte(b, 4469, 66) + buf_set_byte(b, 4470, 89) + buf_set_byte(b, 4471, 84) + buf_set_byte(b, 4472, 69) + buf_set_byte(b, 4473, 83) + buf_set_byte(b, 4474, 95) + buf_set_byte(b, 4475, 71) + buf_set_byte(b, 4476, 82) + buf_set_byte(b, 4477, 79) + buf_set_byte(b, 4478, 87) + buf_set_byte(b, 4479, 84) + buf_set_byte(b, 4480, 72) + buf_set_byte(b, 4481, 10) in
  let _s_e7 = buf_set_byte(b, 4488, 71) + buf_set_byte(b, 4489, 83) + buf_set_byte(b, 4490, 95) + buf_set_byte(b, 4491, 65) + buf_set_byte(b, 4492, 82) + buf_set_byte(b, 4493, 69) + buf_set_byte(b, 4494, 78) + buf_set_byte(b, 4495, 65) + buf_set_byte(b, 4496, 95) + buf_set_byte(b, 4497, 69) + buf_set_byte(b, 4498, 86) + buf_set_byte(b, 4499, 79) + buf_set_byte(b, 4500, 95) + buf_set_byte(b, 4501, 80) + buf_set_byte(b, 4502, 79) + buf_set_byte(b, 4503, 76) + buf_set_byte(b, 4504, 73) + buf_set_byte(b, 4505, 67) + buf_set_byte(b, 4506, 89) + buf_set_byte(b, 4507, 61) + buf_set_byte(b, 4508, 70) + buf_set_byte(b, 4509, 65) + buf_set_byte(b, 4510, 73) + buf_set_byte(b, 4511, 76) + buf_set_byte(b, 4512, 32) + buf_set_byte(b, 4513, 69) + buf_set_byte(b, 4514, 82) + buf_set_byte(b, 4515, 82) + buf_set_byte(b, 4516, 95) + buf_set_byte(b, 4517, 78) + buf_set_byte(b, 4518, 69) + buf_set_byte(b, 4519, 71) + buf_set_byte(b, 4520, 95) + buf_set_byte(b, 4521, 84) + buf_set_byte(b, 4522, 69) + buf_set_byte(b, 4523, 83) + buf_set_byte(b, 4524, 84) + buf_set_byte(b, 4525, 83) + buf_set_byte(b, 4526, 10) in
  let _s_arg = buf_set_byte(b, 4536, 69) + buf_set_byte(b, 4537, 82) + buf_set_byte(b, 4538, 82) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 73) + buf_set_byte(b, 4541, 78) + buf_set_byte(b, 4542, 86) + buf_set_byte(b, 4543, 65) + buf_set_byte(b, 4544, 76) + buf_set_byte(b, 4545, 73) + buf_set_byte(b, 4546, 68) + buf_set_byte(b, 4547, 95) + buf_set_byte(b, 4548, 65) + buf_set_byte(b, 4549, 82) + buf_set_byte(b, 4550, 71) + buf_set_byte(b, 4551, 10) in
  let _s_fst = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 101) + buf_set_byte(b, 4564, 108) + buf_set_byte(b, 4565, 102) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 101) + buf_set_byte(b, 4568, 115) + buf_set_byte(b, 4569, 116) + buf_set_byte(b, 4570, 0) in
  let _s_fgate = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 103) + buf_set_byte(b, 4579, 97) + buf_set_byte(b, 4580, 116) + buf_set_byte(b, 4581, 101) + buf_set_byte(b, 4582, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_e6 + _s_e7 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn arena_gate(sums_ok:int, t_ok:int, t_tot:int, det_ok:int, sha_m:int, c_score:int, b_score:int, max_drop:int, c_bytes:int, b_bytes:int, max_pct:int, n_ok:int, n_tot:int) -> int =
  sums_ok != 1 ? 1 :
  ((t_tot <= 0 || t_ok != t_tot) ? 2 :
  (det_ok != t_tot ? 3 :
  (sha_m != 1 ? 4 :
  (c_score + max_drop < b_score ? 5 :
  ((b_bytes <= 0 || c_bytes * 100 > b_bytes * (100 + max_pct)) ? 6 :
  ((n_tot <= 0 || n_ok != n_tot) ? 7 : 0))))));

fn arena_selftest() -> int =
  (arena_gate(1, 30, 30, 30, 1, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 0 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 31500, 33000, 1500, 2247, 2147, 5, 4, 4) == 0 ? 1 : 0) +
  (arena_gate(0, 30, 30, 30, 1, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 1 ? 1 : 0) +
  (arena_gate(1, 29, 30, 30, 1, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 2 ? 1 : 0) +
  (arena_gate(1, 0, 0, 0, 1, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 2 ? 1 : 0) +
  (arena_gate(1, 30, 30, 29, 1, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 3 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 0, 33000, 33000, 0, 2147, 2147, 0, 4, 4) == 4 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 31499, 33000, 1500, 2147, 2147, 0, 4, 4) == 5 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 950, 1100, 0, 2147, 2147, 0, 4, 4) == 5 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 33000, 33000, 0, 2247, 2147, 0, 4, 4) == 6 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 33000, 33000, 0, 2147, 0, 0, 4, 4) == 6 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 33000, 33000, 0, 2147, 2147, 0, 3, 4) == 7 ? 1 : 0) +
  (arena_gate(1, 30, 30, 30, 1, 33000, 33000, 0, 2147, 2147, 0, 0, 0) == 7 ? 1 : 0) +
  (arena_gate(0, 29, 30, 29, 0, 0, 1000, 0, 9999, 1, 0, 0, 4) == 1 ? 1 : 0);

effect(write)
fn emit_arena(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 25, 0) :
  (code == 1 ? emit_str(b, 4192, 45, 1) :
  (code == 2 ? emit_str(b, 4240, 46, 1) :
  (code == 3 ? emit_str(b, 4296, 42, 1) :
  (code == 4 ? emit_str(b, 4344, 39, 1) :
  (code == 5 ? emit_str(b, 4392, 40, 1) :
  (code == 6 ? emit_str(b, 4440, 42, 1) :
  emit_str(b, 4488, 39, 1)))))));

effect(write)
fn run_arena_gate(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  let a7 = parse_nn(b, 7) in
  let a8 = parse_nn(b, 8) in
  let a9 = parse_nn(b, 9) in
  let a10 = parse_nn(b, 10) in
  let a11 = parse_nn(b, 11) in
  let a12 = parse_nn(b, 12) in
  let a13 = parse_nn(b, 13) in
  let a14 = parse_nn(b, 14) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0 || a10 < 0 || a11 < 0 || a12 < 0 || a13 < 0 || a14 < 0)
    ? emit_str(b, 4536, 16, 2)
    : emit_arena(b, arena_gate(a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, a14));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4536, 16, 2) : (
    eq_arg(b, 1, 4560) == 1
      ? (arena_selftest() == 14 ? emit_str(b, 4096, 49, 0) : 1)
      : (eq_arg(b, 1, 4576) == 1 && ac == 15
        ? run_arena_gate(b)
        : emit_str(b, 4536, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
