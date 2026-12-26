// Pure-GS zero-libc policy core for scripts/gs-init.sh, scripts/zero-libc-benchmarks/build_and_test.sh, scripts/gs-selfhost-bootstrap.sh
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 73) + buf_set_byte(b, 4100, 78) + buf_set_byte(b, 4101, 73) + buf_set_byte(b, 4102, 84) + buf_set_byte(b, 4103, 95) + buf_set_byte(b, 4104, 66) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 78) + buf_set_byte(b, 4107, 67) + buf_set_byte(b, 4108, 72) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 80) + buf_set_byte(b, 4111, 79) + buf_set_byte(b, 4112, 76) + buf_set_byte(b, 4113, 73) + buf_set_byte(b, 4114, 67) + buf_set_byte(b, 4115, 89) + buf_set_byte(b, 4116, 95) + buf_set_byte(b, 4117, 83) + buf_set_byte(b, 4118, 69) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 70) + buf_set_byte(b, 4121, 84) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 61) + buf_set_byte(b, 4126, 80) + buf_set_byte(b, 4127, 65) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 32) + buf_set_byte(b, 4131, 112) + buf_set_byte(b, 4132, 97) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 115) + buf_set_byte(b, 4135, 61) + buf_set_byte(b, 4136, 49) + buf_set_byte(b, 4137, 52) + buf_set_byte(b, 4138, 32) + buf_set_byte(b, 4139, 102) + buf_set_byte(b, 4140, 97) + buf_set_byte(b, 4141, 105) + buf_set_byte(b, 4142, 108) + buf_set_byte(b, 4143, 61) + buf_set_byte(b, 4144, 48) + buf_set_byte(b, 4145, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 73) + buf_set_byte(b, 4164, 78) + buf_set_byte(b, 4165, 73) + buf_set_byte(b, 4166, 84) + buf_set_byte(b, 4167, 95) + buf_set_byte(b, 4168, 66) + buf_set_byte(b, 4169, 69) + buf_set_byte(b, 4170, 78) + buf_set_byte(b, 4171, 67) + buf_set_byte(b, 4172, 72) + buf_set_byte(b, 4173, 95) + buf_set_byte(b, 4174, 80) + buf_set_byte(b, 4175, 79) + buf_set_byte(b, 4176, 76) + buf_set_byte(b, 4177, 73) + buf_set_byte(b, 4178, 67) + buf_set_byte(b, 4179, 89) + buf_set_byte(b, 4180, 61) + buf_set_byte(b, 4181, 80) + buf_set_byte(b, 4182, 65) + buf_set_byte(b, 4183, 83) + buf_set_byte(b, 4184, 83) + buf_set_byte(b, 4185, 10) in
  let _s_smok = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 73) + buf_set_byte(b, 4196, 78) + buf_set_byte(b, 4197, 73) + buf_set_byte(b, 4198, 84) + buf_set_byte(b, 4199, 95) + buf_set_byte(b, 4200, 83) + buf_set_byte(b, 4201, 77) + buf_set_byte(b, 4202, 79) + buf_set_byte(b, 4203, 75) + buf_set_byte(b, 4204, 69) + buf_set_byte(b, 4205, 95) + buf_set_byte(b, 4206, 80) + buf_set_byte(b, 4207, 79) + buf_set_byte(b, 4208, 76) + buf_set_byte(b, 4209, 73) + buf_set_byte(b, 4210, 67) + buf_set_byte(b, 4211, 89) + buf_set_byte(b, 4212, 61) + buf_set_byte(b, 4213, 80) + buf_set_byte(b, 4214, 65) + buf_set_byte(b, 4215, 83) + buf_set_byte(b, 4216, 83) + buf_set_byte(b, 4217, 10) in
  let _s_smfail = buf_set_byte(b, 4224, 71) + buf_set_byte(b, 4225, 83) + buf_set_byte(b, 4226, 95) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 78) + buf_set_byte(b, 4229, 73) + buf_set_byte(b, 4230, 84) + buf_set_byte(b, 4231, 95) + buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 77) + buf_set_byte(b, 4234, 79) + buf_set_byte(b, 4235, 75) + buf_set_byte(b, 4236, 69) + buf_set_byte(b, 4237, 95) + buf_set_byte(b, 4238, 80) + buf_set_byte(b, 4239, 79) + buf_set_byte(b, 4240, 76) + buf_set_byte(b, 4241, 73) + buf_set_byte(b, 4242, 67) + buf_set_byte(b, 4243, 89) + buf_set_byte(b, 4244, 61) + buf_set_byte(b, 4245, 70) + buf_set_byte(b, 4246, 65) + buf_set_byte(b, 4247, 73) + buf_set_byte(b, 4248, 76) + buf_set_byte(b, 4249, 32) + buf_set_byte(b, 4250, 69) + buf_set_byte(b, 4251, 82) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 95) + buf_set_byte(b, 4254, 67) + buf_set_byte(b, 4255, 72) + buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 67) + buf_set_byte(b, 4258, 75) + buf_set_byte(b, 4259, 83) + buf_set_byte(b, 4260, 85) + buf_set_byte(b, 4261, 77) + buf_set_byte(b, 4262, 95) + buf_set_byte(b, 4263, 77) + buf_set_byte(b, 4264, 73) + buf_set_byte(b, 4265, 83) + buf_set_byte(b, 4266, 77) + buf_set_byte(b, 4267, 65) + buf_set_byte(b, 4268, 84) + buf_set_byte(b, 4269, 67) + buf_set_byte(b, 4270, 72) + buf_set_byte(b, 4271, 10) in
  let _s_e1 = buf_set_byte(b, 4280, 71) + buf_set_byte(b, 4281, 83) + buf_set_byte(b, 4282, 95) + buf_set_byte(b, 4283, 73) + buf_set_byte(b, 4284, 78) + buf_set_byte(b, 4285, 73) + buf_set_byte(b, 4286, 84) + buf_set_byte(b, 4287, 95) + buf_set_byte(b, 4288, 66) + buf_set_byte(b, 4289, 69) + buf_set_byte(b, 4290, 78) + buf_set_byte(b, 4291, 67) + buf_set_byte(b, 4292, 72) + buf_set_byte(b, 4293, 95) + buf_set_byte(b, 4294, 80) + buf_set_byte(b, 4295, 79) + buf_set_byte(b, 4296, 76) + buf_set_byte(b, 4297, 73) + buf_set_byte(b, 4298, 67) + buf_set_byte(b, 4299, 89) + buf_set_byte(b, 4300, 61) + buf_set_byte(b, 4301, 70) + buf_set_byte(b, 4302, 65) + buf_set_byte(b, 4303, 73) + buf_set_byte(b, 4304, 76) + buf_set_byte(b, 4305, 32) + buf_set_byte(b, 4306, 69) + buf_set_byte(b, 4307, 82) + buf_set_byte(b, 4308, 82) + buf_set_byte(b, 4309, 95) + buf_set_byte(b, 4310, 68) + buf_set_byte(b, 4311, 69) + buf_set_byte(b, 4312, 84) + buf_set_byte(b, 4313, 95) + buf_set_byte(b, 4314, 73) + buf_set_byte(b, 4315, 78) + buf_set_byte(b, 4316, 67) + buf_set_byte(b, 4317, 79) + buf_set_byte(b, 4318, 77) + buf_set_byte(b, 4319, 80) + buf_set_byte(b, 4320, 76) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 84) + buf_set_byte(b, 4323, 69) + buf_set_byte(b, 4324, 10) in
  let _s_e2 = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 73) + buf_set_byte(b, 4340, 78) + buf_set_byte(b, 4341, 73) + buf_set_byte(b, 4342, 84) + buf_set_byte(b, 4343, 95) + buf_set_byte(b, 4344, 66) + buf_set_byte(b, 4345, 69) + buf_set_byte(b, 4346, 78) + buf_set_byte(b, 4347, 67) + buf_set_byte(b, 4348, 72) + buf_set_byte(b, 4349, 95) + buf_set_byte(b, 4350, 80) + buf_set_byte(b, 4351, 79) + buf_set_byte(b, 4352, 76) + buf_set_byte(b, 4353, 73) + buf_set_byte(b, 4354, 67) + buf_set_byte(b, 4355, 89) + buf_set_byte(b, 4356, 61) + buf_set_byte(b, 4357, 70) + buf_set_byte(b, 4358, 65) + buf_set_byte(b, 4359, 73) + buf_set_byte(b, 4360, 76) + buf_set_byte(b, 4361, 32) + buf_set_byte(b, 4362, 69) + buf_set_byte(b, 4363, 82) + buf_set_byte(b, 4364, 82) + buf_set_byte(b, 4365, 95) + buf_set_byte(b, 4366, 78) + buf_set_byte(b, 4367, 79) + buf_set_byte(b, 4368, 78) + buf_set_byte(b, 4369, 90) + buf_set_byte(b, 4370, 69) + buf_set_byte(b, 4371, 82) + buf_set_byte(b, 4372, 79) + buf_set_byte(b, 4373, 95) + buf_set_byte(b, 4374, 76) + buf_set_byte(b, 4375, 73) + buf_set_byte(b, 4376, 66) + buf_set_byte(b, 4377, 67) + buf_set_byte(b, 4378, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 78) + buf_set_byte(b, 4389, 73) + buf_set_byte(b, 4390, 84) + buf_set_byte(b, 4391, 95) + buf_set_byte(b, 4392, 66) + buf_set_byte(b, 4393, 69) + buf_set_byte(b, 4394, 78) + buf_set_byte(b, 4395, 67) + buf_set_byte(b, 4396, 72) + buf_set_byte(b, 4397, 95) + buf_set_byte(b, 4398, 80) + buf_set_byte(b, 4399, 79) + buf_set_byte(b, 4400, 76) + buf_set_byte(b, 4401, 73) + buf_set_byte(b, 4402, 67) + buf_set_byte(b, 4403, 89) + buf_set_byte(b, 4404, 61) + buf_set_byte(b, 4405, 70) + buf_set_byte(b, 4406, 65) + buf_set_byte(b, 4407, 73) + buf_set_byte(b, 4408, 76) + buf_set_byte(b, 4409, 32) + buf_set_byte(b, 4410, 69) + buf_set_byte(b, 4411, 82) + buf_set_byte(b, 4412, 82) + buf_set_byte(b, 4413, 95) + buf_set_byte(b, 4414, 67) + buf_set_byte(b, 4415, 95) + buf_set_byte(b, 4416, 70) + buf_set_byte(b, 4417, 82) + buf_set_byte(b, 4418, 69) + buf_set_byte(b, 4419, 69) + buf_set_byte(b, 4420, 90) + buf_set_byte(b, 4421, 69) + buf_set_byte(b, 4422, 10) in
  let _s_e4 = buf_set_byte(b, 4432, 71) + buf_set_byte(b, 4433, 83) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 73) + buf_set_byte(b, 4436, 78) + buf_set_byte(b, 4437, 73) + buf_set_byte(b, 4438, 84) + buf_set_byte(b, 4439, 95) + buf_set_byte(b, 4440, 66) + buf_set_byte(b, 4441, 69) + buf_set_byte(b, 4442, 78) + buf_set_byte(b, 4443, 67) + buf_set_byte(b, 4444, 72) + buf_set_byte(b, 4445, 95) + buf_set_byte(b, 4446, 80) + buf_set_byte(b, 4447, 79) + buf_set_byte(b, 4448, 76) + buf_set_byte(b, 4449, 73) + buf_set_byte(b, 4450, 67) + buf_set_byte(b, 4451, 89) + buf_set_byte(b, 4452, 61) + buf_set_byte(b, 4453, 70) + buf_set_byte(b, 4454, 65) + buf_set_byte(b, 4455, 73) + buf_set_byte(b, 4456, 76) + buf_set_byte(b, 4457, 32) + buf_set_byte(b, 4458, 69) + buf_set_byte(b, 4459, 82) + buf_set_byte(b, 4460, 82) + buf_set_byte(b, 4461, 95) + buf_set_byte(b, 4462, 74) + buf_set_byte(b, 4463, 83) + buf_set_byte(b, 4464, 95) + buf_set_byte(b, 4465, 77) + buf_set_byte(b, 4466, 74) + buf_set_byte(b, 4467, 83) + buf_set_byte(b, 4468, 10) in
  let _s_e5 = buf_set_byte(b, 4480, 71) + buf_set_byte(b, 4481, 83) + buf_set_byte(b, 4482, 95) + buf_set_byte(b, 4483, 73) + buf_set_byte(b, 4484, 78) + buf_set_byte(b, 4485, 73) + buf_set_byte(b, 4486, 84) + buf_set_byte(b, 4487, 95) + buf_set_byte(b, 4488, 66) + buf_set_byte(b, 4489, 69) + buf_set_byte(b, 4490, 78) + buf_set_byte(b, 4491, 67) + buf_set_byte(b, 4492, 72) + buf_set_byte(b, 4493, 95) + buf_set_byte(b, 4494, 80) + buf_set_byte(b, 4495, 79) + buf_set_byte(b, 4496, 76) + buf_set_byte(b, 4497, 73) + buf_set_byte(b, 4498, 67) + buf_set_byte(b, 4499, 89) + buf_set_byte(b, 4500, 61) + buf_set_byte(b, 4501, 70) + buf_set_byte(b, 4502, 65) + buf_set_byte(b, 4503, 73) + buf_set_byte(b, 4504, 76) + buf_set_byte(b, 4505, 32) + buf_set_byte(b, 4506, 69) + buf_set_byte(b, 4507, 82) + buf_set_byte(b, 4508, 82) + buf_set_byte(b, 4509, 95) + buf_set_byte(b, 4510, 66) + buf_set_byte(b, 4511, 65) + buf_set_byte(b, 4512, 75) + buf_set_byte(b, 4513, 95) + buf_set_byte(b, 4514, 67) + buf_set_byte(b, 4515, 76) + buf_set_byte(b, 4516, 85) + buf_set_byte(b, 4517, 84) + buf_set_byte(b, 4518, 84) + buf_set_byte(b, 4519, 69) + buf_set_byte(b, 4520, 82) + buf_set_byte(b, 4521, 10) in
  let _s_arg = buf_set_byte(b, 4528, 69) + buf_set_byte(b, 4529, 82) + buf_set_byte(b, 4530, 82) + buf_set_byte(b, 4531, 95) + buf_set_byte(b, 4532, 73) + buf_set_byte(b, 4533, 78) + buf_set_byte(b, 4534, 86) + buf_set_byte(b, 4535, 65) + buf_set_byte(b, 4536, 76) + buf_set_byte(b, 4537, 73) + buf_set_byte(b, 4538, 68) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 65) + buf_set_byte(b, 4541, 82) + buf_set_byte(b, 4542, 71) + buf_set_byte(b, 4543, 10) in
  let _s_fst = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 101) + buf_set_byte(b, 4564, 108) + buf_set_byte(b, 4565, 102) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 101) + buf_set_byte(b, 4568, 115) + buf_set_byte(b, 4569, 116) + buf_set_byte(b, 4570, 0) in
  let _s_fsmoke = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 99) + buf_set_byte(b, 4579, 104) + buf_set_byte(b, 4580, 101) + buf_set_byte(b, 4581, 99) + buf_set_byte(b, 4582, 107) + buf_set_byte(b, 4583, 45) + buf_set_byte(b, 4584, 115) + buf_set_byte(b, 4585, 109) + buf_set_byte(b, 4586, 111) + buf_set_byte(b, 4587, 107) + buf_set_byte(b, 4588, 101) + buf_set_byte(b, 4589, 0) in
  let _s_fgate = buf_set_byte(b, 4592, 45) + buf_set_byte(b, 4593, 45) + buf_set_byte(b, 4594, 103) + buf_set_byte(b, 4595, 97) + buf_set_byte(b, 4596, 116) + buf_set_byte(b, 4597, 101) + buf_set_byte(b, 4598, 45) + buf_set_byte(b, 4599, 98) + buf_set_byte(b, 4600, 101) + buf_set_byte(b, 4601, 110) + buf_set_byte(b, 4602, 99) + buf_set_byte(b, 4603, 104) + buf_set_byte(b, 4604, 0) in
  (_s_st + _s_ok + _s_smok + _s_smfail + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fsmoke + _s_fgate) != 999999999 ? b : b;

fn checksum_pair(a:int, b:int) -> int =
  let h0 = 7 * 131 + a + 17 in
  h0 * 131 + b + 17;

fn bench_gate(det_ok:int, det_tot:int, interp:int, dyn:int, needed:int, c_cnt:int, js_cnt:int, bak_cnt:int) -> int =
  (det_tot <= 0 || det_ok != det_tot) ? 1 :
  ((interp != 0 || dyn != 0 || needed != 0) ? 2 :
  (c_cnt != 0 ? 3 :
  (js_cnt != 0 ? 4 :
  (bak_cnt != 0 ? 5 : 0))));

fn ib_selftest() -> int =
  (checksum_pair(42, 7) == 127880 ? 1 : 0) +
  (checksum_pair(0, 0) == 122371 ? 1 : 0) +
  (checksum_pair(1, 2) == 122504 ? 1 : 0) +
  (checksum_pair(42, 8) == 127881 ? 1 : 0) +
  (bench_gate(3, 3, 0, 0, 0, 0, 0, 0) == 0 ? 1 : 0) +
  (bench_gate(2, 3, 0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) +
  (bench_gate(0, 0, 0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) +
  (bench_gate(3, 3, 1, 0, 0, 0, 0, 0) == 2 ? 1 : 0) +
  (bench_gate(3, 3, 0, 1, 0, 0, 0, 0) == 2 ? 1 : 0) +
  (bench_gate(3, 3, 0, 0, 1, 0, 0, 0) == 2 ? 1 : 0) +
  (bench_gate(3, 3, 0, 0, 0, 1, 0, 0) == 3 ? 1 : 0) +
  (bench_gate(3, 3, 0, 0, 0, 0, 1, 0) == 4 ? 1 : 0) +
  (bench_gate(3, 3, 0, 0, 0, 0, 0, 1) == 5 ? 1 : 0) +
  (bench_gate(2, 3, 1, 1, 1, 1, 1, 1) == 1 ? 1 : 0);

effect(write)
fn emit_bench(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 26, 0) :
  (code == 1 ? emit_str(b, 4280, 45, 1) :
  (code == 2 ? emit_str(b, 4336, 43, 1) :
  (code == 3 ? emit_str(b, 4384, 39, 1) :
  (code == 4 ? emit_str(b, 4432, 37, 1) :
  emit_str(b, 4480, 42, 1)))));

effect(write)
fn run_smoke(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  (a2 < 0 || a3 < 0 || a4 < 0)
    ? emit_str(b, 4528, 16, 2)
    : (checksum_pair(a2, a3) == a4
      ? emit_str(b, 4192, 26, 0)
      : emit_str(b, 4224, 48, 1));

effect(write)
fn run_bench_gate(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  let a7 = parse_nn(b, 7) in
  let a8 = parse_nn(b, 8) in
  let a9 = parse_nn(b, 9) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0)
    ? emit_str(b, 4528, 16, 2)
    : emit_bench(b, bench_gate(a2, a3, a4, a5, a6, a7, a8, a9));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4528, 16, 2) : (
    eq_arg(b, 1, 4560) == 1
      ? (ib_selftest() == 14 ? emit_str(b, 4096, 50, 0) : 1)
      : (eq_arg(b, 1, 4576) == 1 && ac == 5
        ? run_smoke(b)
        : (eq_arg(b, 1, 4592) == 1 && ac == 10
          ? run_bench_gate(b)
          : emit_str(b, 4528, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
