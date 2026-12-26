// Pure-GS zero-libc master gate aggregating all 4 residual .mjs/.py policy cores (24 files)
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
  let _s_st = buf_set_byte(b, 4096, 82) + buf_set_byte(b, 4097, 69) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 73) + buf_set_byte(b, 4100, 68) + buf_set_byte(b, 4101, 85) + buf_set_byte(b, 4102, 65) + buf_set_byte(b, 4103, 76) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 77) + buf_set_byte(b, 4106, 74) + buf_set_byte(b, 4107, 83) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 89) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 77) + buf_set_byte(b, 4113, 65) + buf_set_byte(b, 4114, 83) + buf_set_byte(b, 4115, 84) + buf_set_byte(b, 4116, 69) + buf_set_byte(b, 4117, 82) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 71) + buf_set_byte(b, 4120, 65) + buf_set_byte(b, 4121, 84) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 95) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 76) + buf_set_byte(b, 4127, 70) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 84) + buf_set_byte(b, 4132, 61) + buf_set_byte(b, 4133, 80) + buf_set_byte(b, 4134, 65) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 83) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 112) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 115) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 49) + buf_set_byte(b, 4144, 50) + buf_set_byte(b, 4145, 32) + buf_set_byte(b, 4146, 102) + buf_set_byte(b, 4147, 97) + buf_set_byte(b, 4148, 105) + buf_set_byte(b, 4149, 108) + buf_set_byte(b, 4150, 61) + buf_set_byte(b, 4151, 48) + buf_set_byte(b, 4152, 10) in
  let _s_ok = buf_set_byte(b, 4192, 82) + buf_set_byte(b, 4193, 69) + buf_set_byte(b, 4194, 83) + buf_set_byte(b, 4195, 73) + buf_set_byte(b, 4196, 68) + buf_set_byte(b, 4197, 85) + buf_set_byte(b, 4198, 65) + buf_set_byte(b, 4199, 76) + buf_set_byte(b, 4200, 95) + buf_set_byte(b, 4201, 77) + buf_set_byte(b, 4202, 74) + buf_set_byte(b, 4203, 83) + buf_set_byte(b, 4204, 95) + buf_set_byte(b, 4205, 80) + buf_set_byte(b, 4206, 89) + buf_set_byte(b, 4207, 95) + buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 65) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 84) + buf_set_byte(b, 4212, 69) + buf_set_byte(b, 4213, 82) + buf_set_byte(b, 4214, 95) + buf_set_byte(b, 4215, 71) + buf_set_byte(b, 4216, 65) + buf_set_byte(b, 4217, 84) + buf_set_byte(b, 4218, 69) + buf_set_byte(b, 4219, 61) + buf_set_byte(b, 4220, 80) + buf_set_byte(b, 4221, 65) + buf_set_byte(b, 4222, 83) + buf_set_byte(b, 4223, 83) + buf_set_byte(b, 4224, 10) in
  let _s_e1 = buf_set_byte(b, 4256, 82) + buf_set_byte(b, 4257, 69) + buf_set_byte(b, 4258, 83) + buf_set_byte(b, 4259, 73) + buf_set_byte(b, 4260, 68) + buf_set_byte(b, 4261, 85) + buf_set_byte(b, 4262, 65) + buf_set_byte(b, 4263, 76) + buf_set_byte(b, 4264, 95) + buf_set_byte(b, 4265, 77) + buf_set_byte(b, 4266, 74) + buf_set_byte(b, 4267, 83) + buf_set_byte(b, 4268, 95) + buf_set_byte(b, 4269, 80) + buf_set_byte(b, 4270, 89) + buf_set_byte(b, 4271, 95) + buf_set_byte(b, 4272, 77) + buf_set_byte(b, 4273, 65) + buf_set_byte(b, 4274, 83) + buf_set_byte(b, 4275, 84) + buf_set_byte(b, 4276, 69) + buf_set_byte(b, 4277, 82) + buf_set_byte(b, 4278, 95) + buf_set_byte(b, 4279, 71) + buf_set_byte(b, 4280, 65) + buf_set_byte(b, 4281, 84) + buf_set_byte(b, 4282, 69) + buf_set_byte(b, 4283, 61) + buf_set_byte(b, 4284, 70) + buf_set_byte(b, 4285, 65) + buf_set_byte(b, 4286, 73) + buf_set_byte(b, 4287, 76) + buf_set_byte(b, 4288, 32) + buf_set_byte(b, 4289, 114) + buf_set_byte(b, 4290, 101) + buf_set_byte(b, 4291, 97) + buf_set_byte(b, 4292, 115) + buf_set_byte(b, 4293, 111) + buf_set_byte(b, 4294, 110) + buf_set_byte(b, 4295, 61) + buf_set_byte(b, 4296, 97) + buf_set_byte(b, 4297, 114) + buf_set_byte(b, 4298, 103) + buf_set_byte(b, 4299, 48) + buf_set_byte(b, 4300, 95) + buf_set_byte(b, 4301, 109) + buf_set_byte(b, 4302, 105) + buf_set_byte(b, 4303, 115) + buf_set_byte(b, 4304, 109) + buf_set_byte(b, 4305, 97) + buf_set_byte(b, 4306, 116) + buf_set_byte(b, 4307, 99) + buf_set_byte(b, 4308, 104) + buf_set_byte(b, 4309, 10) in
  let _s_e2 = buf_set_byte(b, 4320, 82) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 83) + buf_set_byte(b, 4323, 73) + buf_set_byte(b, 4324, 68) + buf_set_byte(b, 4325, 85) + buf_set_byte(b, 4326, 65) + buf_set_byte(b, 4327, 76) + buf_set_byte(b, 4328, 95) + buf_set_byte(b, 4329, 77) + buf_set_byte(b, 4330, 74) + buf_set_byte(b, 4331, 83) + buf_set_byte(b, 4332, 95) + buf_set_byte(b, 4333, 80) + buf_set_byte(b, 4334, 89) + buf_set_byte(b, 4335, 95) + buf_set_byte(b, 4336, 77) + buf_set_byte(b, 4337, 65) + buf_set_byte(b, 4338, 83) + buf_set_byte(b, 4339, 84) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 82) + buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 71) + buf_set_byte(b, 4344, 65) + buf_set_byte(b, 4345, 84) + buf_set_byte(b, 4346, 69) + buf_set_byte(b, 4347, 61) + buf_set_byte(b, 4348, 70) + buf_set_byte(b, 4349, 65) + buf_set_byte(b, 4350, 73) + buf_set_byte(b, 4351, 76) + buf_set_byte(b, 4352, 32) + buf_set_byte(b, 4353, 114) + buf_set_byte(b, 4354, 101) + buf_set_byte(b, 4355, 97) + buf_set_byte(b, 4356, 115) + buf_set_byte(b, 4357, 111) + buf_set_byte(b, 4358, 110) + buf_set_byte(b, 4359, 61) + buf_set_byte(b, 4360, 97) + buf_set_byte(b, 4361, 114) + buf_set_byte(b, 4362, 103) + buf_set_byte(b, 4363, 49) + buf_set_byte(b, 4364, 95) + buf_set_byte(b, 4365, 109) + buf_set_byte(b, 4366, 105) + buf_set_byte(b, 4367, 115) + buf_set_byte(b, 4368, 109) + buf_set_byte(b, 4369, 97) + buf_set_byte(b, 4370, 116) + buf_set_byte(b, 4371, 99) + buf_set_byte(b, 4372, 104) + buf_set_byte(b, 4373, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 82) + buf_set_byte(b, 4385, 69) + buf_set_byte(b, 4386, 83) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 68) + buf_set_byte(b, 4389, 85) + buf_set_byte(b, 4390, 65) + buf_set_byte(b, 4391, 76) + buf_set_byte(b, 4392, 95) + buf_set_byte(b, 4393, 77) + buf_set_byte(b, 4394, 74) + buf_set_byte(b, 4395, 83) + buf_set_byte(b, 4396, 95) + buf_set_byte(b, 4397, 80) + buf_set_byte(b, 4398, 89) + buf_set_byte(b, 4399, 95) + buf_set_byte(b, 4400, 77) + buf_set_byte(b, 4401, 65) + buf_set_byte(b, 4402, 83) + buf_set_byte(b, 4403, 84) + buf_set_byte(b, 4404, 69) + buf_set_byte(b, 4405, 82) + buf_set_byte(b, 4406, 95) + buf_set_byte(b, 4407, 71) + buf_set_byte(b, 4408, 65) + buf_set_byte(b, 4409, 84) + buf_set_byte(b, 4410, 69) + buf_set_byte(b, 4411, 61) + buf_set_byte(b, 4412, 70) + buf_set_byte(b, 4413, 65) + buf_set_byte(b, 4414, 73) + buf_set_byte(b, 4415, 76) + buf_set_byte(b, 4416, 32) + buf_set_byte(b, 4417, 114) + buf_set_byte(b, 4418, 101) + buf_set_byte(b, 4419, 97) + buf_set_byte(b, 4420, 115) + buf_set_byte(b, 4421, 111) + buf_set_byte(b, 4422, 110) + buf_set_byte(b, 4423, 61) + buf_set_byte(b, 4424, 97) + buf_set_byte(b, 4425, 114) + buf_set_byte(b, 4426, 103) + buf_set_byte(b, 4427, 50) + buf_set_byte(b, 4428, 95) + buf_set_byte(b, 4429, 109) + buf_set_byte(b, 4430, 105) + buf_set_byte(b, 4431, 115) + buf_set_byte(b, 4432, 109) + buf_set_byte(b, 4433, 97) + buf_set_byte(b, 4434, 116) + buf_set_byte(b, 4435, 99) + buf_set_byte(b, 4436, 104) + buf_set_byte(b, 4437, 10) in
  let _s_e4 = buf_set_byte(b, 4448, 82) + buf_set_byte(b, 4449, 69) + buf_set_byte(b, 4450, 83) + buf_set_byte(b, 4451, 73) + buf_set_byte(b, 4452, 68) + buf_set_byte(b, 4453, 85) + buf_set_byte(b, 4454, 65) + buf_set_byte(b, 4455, 76) + buf_set_byte(b, 4456, 95) + buf_set_byte(b, 4457, 77) + buf_set_byte(b, 4458, 74) + buf_set_byte(b, 4459, 83) + buf_set_byte(b, 4460, 95) + buf_set_byte(b, 4461, 80) + buf_set_byte(b, 4462, 89) + buf_set_byte(b, 4463, 95) + buf_set_byte(b, 4464, 77) + buf_set_byte(b, 4465, 65) + buf_set_byte(b, 4466, 83) + buf_set_byte(b, 4467, 84) + buf_set_byte(b, 4468, 69) + buf_set_byte(b, 4469, 82) + buf_set_byte(b, 4470, 95) + buf_set_byte(b, 4471, 71) + buf_set_byte(b, 4472, 65) + buf_set_byte(b, 4473, 84) + buf_set_byte(b, 4474, 69) + buf_set_byte(b, 4475, 61) + buf_set_byte(b, 4476, 70) + buf_set_byte(b, 4477, 65) + buf_set_byte(b, 4478, 73) + buf_set_byte(b, 4479, 76) + buf_set_byte(b, 4480, 32) + buf_set_byte(b, 4481, 114) + buf_set_byte(b, 4482, 101) + buf_set_byte(b, 4483, 97) + buf_set_byte(b, 4484, 115) + buf_set_byte(b, 4485, 111) + buf_set_byte(b, 4486, 110) + buf_set_byte(b, 4487, 61) + buf_set_byte(b, 4488, 97) + buf_set_byte(b, 4489, 114) + buf_set_byte(b, 4490, 103) + buf_set_byte(b, 4491, 51) + buf_set_byte(b, 4492, 95) + buf_set_byte(b, 4493, 109) + buf_set_byte(b, 4494, 105) + buf_set_byte(b, 4495, 115) + buf_set_byte(b, 4496, 109) + buf_set_byte(b, 4497, 97) + buf_set_byte(b, 4498, 116) + buf_set_byte(b, 4499, 99) + buf_set_byte(b, 4500, 104) + buf_set_byte(b, 4501, 10) in
  let _s_e5 = buf_set_byte(b, 4512, 82) + buf_set_byte(b, 4513, 69) + buf_set_byte(b, 4514, 83) + buf_set_byte(b, 4515, 73) + buf_set_byte(b, 4516, 68) + buf_set_byte(b, 4517, 85) + buf_set_byte(b, 4518, 65) + buf_set_byte(b, 4519, 76) + buf_set_byte(b, 4520, 95) + buf_set_byte(b, 4521, 77) + buf_set_byte(b, 4522, 74) + buf_set_byte(b, 4523, 83) + buf_set_byte(b, 4524, 95) + buf_set_byte(b, 4525, 80) + buf_set_byte(b, 4526, 89) + buf_set_byte(b, 4527, 95) + buf_set_byte(b, 4528, 77) + buf_set_byte(b, 4529, 65) + buf_set_byte(b, 4530, 83) + buf_set_byte(b, 4531, 84) + buf_set_byte(b, 4532, 69) + buf_set_byte(b, 4533, 82) + buf_set_byte(b, 4534, 95) + buf_set_byte(b, 4535, 71) + buf_set_byte(b, 4536, 65) + buf_set_byte(b, 4537, 84) + buf_set_byte(b, 4538, 69) + buf_set_byte(b, 4539, 61) + buf_set_byte(b, 4540, 70) + buf_set_byte(b, 4541, 65) + buf_set_byte(b, 4542, 73) + buf_set_byte(b, 4543, 76) + buf_set_byte(b, 4544, 32) + buf_set_byte(b, 4545, 114) + buf_set_byte(b, 4546, 101) + buf_set_byte(b, 4547, 97) + buf_set_byte(b, 4548, 115) + buf_set_byte(b, 4549, 111) + buf_set_byte(b, 4550, 110) + buf_set_byte(b, 4551, 61) + buf_set_byte(b, 4552, 97) + buf_set_byte(b, 4553, 114) + buf_set_byte(b, 4554, 103) + buf_set_byte(b, 4555, 52) + buf_set_byte(b, 4556, 95) + buf_set_byte(b, 4557, 109) + buf_set_byte(b, 4558, 105) + buf_set_byte(b, 4559, 115) + buf_set_byte(b, 4560, 109) + buf_set_byte(b, 4561, 97) + buf_set_byte(b, 4562, 116) + buf_set_byte(b, 4563, 99) + buf_set_byte(b, 4564, 104) + buf_set_byte(b, 4565, 10) in
  let _s_arg = buf_set_byte(b, 4576, 69) + buf_set_byte(b, 4577, 82) + buf_set_byte(b, 4578, 82) + buf_set_byte(b, 4579, 95) + buf_set_byte(b, 4580, 66) + buf_set_byte(b, 4581, 65) + buf_set_byte(b, 4582, 68) + buf_set_byte(b, 4583, 95) + buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 71) + buf_set_byte(b, 4587, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fgate = buf_set_byte(b, 4632, 45) + buf_set_byte(b, 4633, 45) + buf_set_byte(b, 4634, 103) + buf_set_byte(b, 4635, 97) + buf_set_byte(b, 4636, 116) + buf_set_byte(b, 4637, 101) + buf_set_byte(b, 4638, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn chk(a0:int, a1:int, a2:int, a3:int, a4:int) -> int =
  a0 != 15 ? 1 :
  (a1 != 4 ? 2 :
  (a2 != 24 ? 3 :
  (a3 != 4 ? 4 :
  (a4 != 1 ? 5 : 0))));

fn selftest() -> int =
  (chk(15, 4, 24, 4, 1) == 0 ? 1 : 0) +
  (chk(14, 4, 24, 4, 1) == 1 ? 1 : 0) +
  (chk(16, 4, 24, 4, 1) == 1 ? 1 : 0) +
  (chk(15, 3, 24, 4, 1) == 2 ? 1 : 0) +
  (chk(15, 5, 24, 4, 1) == 2 ? 1 : 0) +
  (chk(15, 4, 23, 4, 1) == 3 ? 1 : 0) +
  (chk(15, 4, 25, 4, 1) == 3 ? 1 : 0) +
  (chk(15, 4, 24, 3, 1) == 4 ? 1 : 0) +
  (chk(15, 4, 24, 5, 1) == 4 ? 1 : 0) +
  (chk(15, 4, 24, 4, 0) == 5 ? 1 : 0) +
  (chk(15, 4, 24, 4, 2) == 5 ? 1 : 0) +
  (chk(0, 0, 0, 0, 0) == 1 ? 1 : 0);

effect(write)
fn run_gate(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4576, 12, 2)
    : (let rc = chk(a2, a3, a4, a5, a6) in
      rc == 0 ? emit_str(b, 4192, 33, 0) :
      (rc == 1 ? emit_str(b, 4256, 54, 1) :
      (rc == 2 ? emit_str(b, 4320, 54, 1) :
      (rc == 3 ? emit_str(b, 4384, 54, 1) :
      (rc == 4 ? emit_str(b, 4448, 54, 1) :
      emit_str(b, 4512, 54, 1))))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4576, 12, 2) : (
    eq_arg(b, 1, 4608) == 1
      ? (selftest() == 12 ? emit_str(b, 4096, 57, 0) : 1)
      : (eq_arg(b, 1, 4632) == 1 && ac == 7
        ? run_gate(b)
        : emit_str(b, 4576, 12, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
