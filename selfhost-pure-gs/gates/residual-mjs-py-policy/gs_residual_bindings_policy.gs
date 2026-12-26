// Pure-GS zero-libc policy/parity core for bindings/gse4/*.mjs (2 live ABI client bindings)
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 82) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 83) + buf_set_byte(b, 4102, 73) + buf_set_byte(b, 4103, 68) + buf_set_byte(b, 4104, 85) + buf_set_byte(b, 4105, 65) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 66) + buf_set_byte(b, 4109, 73) + buf_set_byte(b, 4110, 78) + buf_set_byte(b, 4111, 68) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 78) + buf_set_byte(b, 4114, 71) + buf_set_byte(b, 4115, 83) + buf_set_byte(b, 4116, 95) + buf_set_byte(b, 4117, 80) + buf_set_byte(b, 4118, 79) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 73) + buf_set_byte(b, 4121, 67) + buf_set_byte(b, 4122, 89) + buf_set_byte(b, 4123, 95) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 76) + buf_set_byte(b, 4127, 70) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 84) + buf_set_byte(b, 4132, 61) + buf_set_byte(b, 4133, 80) + buf_set_byte(b, 4134, 65) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 83) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 112) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 115) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 49) + buf_set_byte(b, 4144, 50) + buf_set_byte(b, 4145, 32) + buf_set_byte(b, 4146, 102) + buf_set_byte(b, 4147, 97) + buf_set_byte(b, 4148, 105) + buf_set_byte(b, 4149, 108) + buf_set_byte(b, 4150, 61) + buf_set_byte(b, 4151, 48) + buf_set_byte(b, 4152, 10) in
  let _s_ok = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 82) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 83) + buf_set_byte(b, 4198, 73) + buf_set_byte(b, 4199, 68) + buf_set_byte(b, 4200, 85) + buf_set_byte(b, 4201, 65) + buf_set_byte(b, 4202, 76) + buf_set_byte(b, 4203, 95) + buf_set_byte(b, 4204, 66) + buf_set_byte(b, 4205, 73) + buf_set_byte(b, 4206, 78) + buf_set_byte(b, 4207, 68) + buf_set_byte(b, 4208, 73) + buf_set_byte(b, 4209, 78) + buf_set_byte(b, 4210, 71) + buf_set_byte(b, 4211, 83) + buf_set_byte(b, 4212, 95) + buf_set_byte(b, 4213, 80) + buf_set_byte(b, 4214, 79) + buf_set_byte(b, 4215, 76) + buf_set_byte(b, 4216, 73) + buf_set_byte(b, 4217, 67) + buf_set_byte(b, 4218, 89) + buf_set_byte(b, 4219, 61) + buf_set_byte(b, 4220, 80) + buf_set_byte(b, 4221, 65) + buf_set_byte(b, 4222, 83) + buf_set_byte(b, 4223, 83) + buf_set_byte(b, 4224, 10) in
  let _s_e1 = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 69) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 73) + buf_set_byte(b, 4263, 68) + buf_set_byte(b, 4264, 85) + buf_set_byte(b, 4265, 65) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 95) + buf_set_byte(b, 4268, 66) + buf_set_byte(b, 4269, 73) + buf_set_byte(b, 4270, 78) + buf_set_byte(b, 4271, 68) + buf_set_byte(b, 4272, 73) + buf_set_byte(b, 4273, 78) + buf_set_byte(b, 4274, 71) + buf_set_byte(b, 4275, 83) + buf_set_byte(b, 4276, 95) + buf_set_byte(b, 4277, 80) + buf_set_byte(b, 4278, 79) + buf_set_byte(b, 4279, 76) + buf_set_byte(b, 4280, 73) + buf_set_byte(b, 4281, 67) + buf_set_byte(b, 4282, 89) + buf_set_byte(b, 4283, 61) + buf_set_byte(b, 4284, 70) + buf_set_byte(b, 4285, 65) + buf_set_byte(b, 4286, 73) + buf_set_byte(b, 4287, 76) + buf_set_byte(b, 4288, 32) + buf_set_byte(b, 4289, 114) + buf_set_byte(b, 4290, 101) + buf_set_byte(b, 4291, 97) + buf_set_byte(b, 4292, 115) + buf_set_byte(b, 4293, 111) + buf_set_byte(b, 4294, 110) + buf_set_byte(b, 4295, 61) + buf_set_byte(b, 4296, 97) + buf_set_byte(b, 4297, 114) + buf_set_byte(b, 4298, 103) + buf_set_byte(b, 4299, 48) + buf_set_byte(b, 4300, 95) + buf_set_byte(b, 4301, 109) + buf_set_byte(b, 4302, 105) + buf_set_byte(b, 4303, 115) + buf_set_byte(b, 4304, 109) + buf_set_byte(b, 4305, 97) + buf_set_byte(b, 4306, 116) + buf_set_byte(b, 4307, 99) + buf_set_byte(b, 4308, 104) + buf_set_byte(b, 4309, 10) in
  let _s_e2 = buf_set_byte(b, 4320, 71) + buf_set_byte(b, 4321, 83) + buf_set_byte(b, 4322, 95) + buf_set_byte(b, 4323, 82) + buf_set_byte(b, 4324, 69) + buf_set_byte(b, 4325, 83) + buf_set_byte(b, 4326, 73) + buf_set_byte(b, 4327, 68) + buf_set_byte(b, 4328, 85) + buf_set_byte(b, 4329, 65) + buf_set_byte(b, 4330, 76) + buf_set_byte(b, 4331, 95) + buf_set_byte(b, 4332, 66) + buf_set_byte(b, 4333, 73) + buf_set_byte(b, 4334, 78) + buf_set_byte(b, 4335, 68) + buf_set_byte(b, 4336, 73) + buf_set_byte(b, 4337, 78) + buf_set_byte(b, 4338, 71) + buf_set_byte(b, 4339, 83) + buf_set_byte(b, 4340, 95) + buf_set_byte(b, 4341, 80) + buf_set_byte(b, 4342, 79) + buf_set_byte(b, 4343, 76) + buf_set_byte(b, 4344, 73) + buf_set_byte(b, 4345, 67) + buf_set_byte(b, 4346, 89) + buf_set_byte(b, 4347, 61) + buf_set_byte(b, 4348, 70) + buf_set_byte(b, 4349, 65) + buf_set_byte(b, 4350, 73) + buf_set_byte(b, 4351, 76) + buf_set_byte(b, 4352, 32) + buf_set_byte(b, 4353, 114) + buf_set_byte(b, 4354, 101) + buf_set_byte(b, 4355, 97) + buf_set_byte(b, 4356, 115) + buf_set_byte(b, 4357, 111) + buf_set_byte(b, 4358, 110) + buf_set_byte(b, 4359, 61) + buf_set_byte(b, 4360, 97) + buf_set_byte(b, 4361, 114) + buf_set_byte(b, 4362, 103) + buf_set_byte(b, 4363, 49) + buf_set_byte(b, 4364, 95) + buf_set_byte(b, 4365, 109) + buf_set_byte(b, 4366, 105) + buf_set_byte(b, 4367, 115) + buf_set_byte(b, 4368, 109) + buf_set_byte(b, 4369, 97) + buf_set_byte(b, 4370, 116) + buf_set_byte(b, 4371, 99) + buf_set_byte(b, 4372, 104) + buf_set_byte(b, 4373, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 82) + buf_set_byte(b, 4388, 69) + buf_set_byte(b, 4389, 83) + buf_set_byte(b, 4390, 73) + buf_set_byte(b, 4391, 68) + buf_set_byte(b, 4392, 85) + buf_set_byte(b, 4393, 65) + buf_set_byte(b, 4394, 76) + buf_set_byte(b, 4395, 95) + buf_set_byte(b, 4396, 66) + buf_set_byte(b, 4397, 73) + buf_set_byte(b, 4398, 78) + buf_set_byte(b, 4399, 68) + buf_set_byte(b, 4400, 73) + buf_set_byte(b, 4401, 78) + buf_set_byte(b, 4402, 71) + buf_set_byte(b, 4403, 83) + buf_set_byte(b, 4404, 95) + buf_set_byte(b, 4405, 80) + buf_set_byte(b, 4406, 79) + buf_set_byte(b, 4407, 76) + buf_set_byte(b, 4408, 73) + buf_set_byte(b, 4409, 67) + buf_set_byte(b, 4410, 89) + buf_set_byte(b, 4411, 61) + buf_set_byte(b, 4412, 70) + buf_set_byte(b, 4413, 65) + buf_set_byte(b, 4414, 73) + buf_set_byte(b, 4415, 76) + buf_set_byte(b, 4416, 32) + buf_set_byte(b, 4417, 114) + buf_set_byte(b, 4418, 101) + buf_set_byte(b, 4419, 97) + buf_set_byte(b, 4420, 115) + buf_set_byte(b, 4421, 111) + buf_set_byte(b, 4422, 110) + buf_set_byte(b, 4423, 61) + buf_set_byte(b, 4424, 97) + buf_set_byte(b, 4425, 114) + buf_set_byte(b, 4426, 103) + buf_set_byte(b, 4427, 50) + buf_set_byte(b, 4428, 95) + buf_set_byte(b, 4429, 109) + buf_set_byte(b, 4430, 105) + buf_set_byte(b, 4431, 115) + buf_set_byte(b, 4432, 109) + buf_set_byte(b, 4433, 97) + buf_set_byte(b, 4434, 116) + buf_set_byte(b, 4435, 99) + buf_set_byte(b, 4436, 104) + buf_set_byte(b, 4437, 10) in
  let _s_e4 = buf_set_byte(b, 4448, 71) + buf_set_byte(b, 4449, 83) + buf_set_byte(b, 4450, 95) + buf_set_byte(b, 4451, 82) + buf_set_byte(b, 4452, 69) + buf_set_byte(b, 4453, 83) + buf_set_byte(b, 4454, 73) + buf_set_byte(b, 4455, 68) + buf_set_byte(b, 4456, 85) + buf_set_byte(b, 4457, 65) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 66) + buf_set_byte(b, 4461, 73) + buf_set_byte(b, 4462, 78) + buf_set_byte(b, 4463, 68) + buf_set_byte(b, 4464, 73) + buf_set_byte(b, 4465, 78) + buf_set_byte(b, 4466, 71) + buf_set_byte(b, 4467, 83) + buf_set_byte(b, 4468, 95) + buf_set_byte(b, 4469, 80) + buf_set_byte(b, 4470, 79) + buf_set_byte(b, 4471, 76) + buf_set_byte(b, 4472, 73) + buf_set_byte(b, 4473, 67) + buf_set_byte(b, 4474, 89) + buf_set_byte(b, 4475, 61) + buf_set_byte(b, 4476, 70) + buf_set_byte(b, 4477, 65) + buf_set_byte(b, 4478, 73) + buf_set_byte(b, 4479, 76) + buf_set_byte(b, 4480, 32) + buf_set_byte(b, 4481, 114) + buf_set_byte(b, 4482, 101) + buf_set_byte(b, 4483, 97) + buf_set_byte(b, 4484, 115) + buf_set_byte(b, 4485, 111) + buf_set_byte(b, 4486, 110) + buf_set_byte(b, 4487, 61) + buf_set_byte(b, 4488, 97) + buf_set_byte(b, 4489, 114) + buf_set_byte(b, 4490, 103) + buf_set_byte(b, 4491, 51) + buf_set_byte(b, 4492, 95) + buf_set_byte(b, 4493, 109) + buf_set_byte(b, 4494, 105) + buf_set_byte(b, 4495, 115) + buf_set_byte(b, 4496, 109) + buf_set_byte(b, 4497, 97) + buf_set_byte(b, 4498, 116) + buf_set_byte(b, 4499, 99) + buf_set_byte(b, 4500, 104) + buf_set_byte(b, 4501, 10) in
  let _s_e5 = buf_set_byte(b, 4512, 71) + buf_set_byte(b, 4513, 83) + buf_set_byte(b, 4514, 95) + buf_set_byte(b, 4515, 82) + buf_set_byte(b, 4516, 69) + buf_set_byte(b, 4517, 83) + buf_set_byte(b, 4518, 73) + buf_set_byte(b, 4519, 68) + buf_set_byte(b, 4520, 85) + buf_set_byte(b, 4521, 65) + buf_set_byte(b, 4522, 76) + buf_set_byte(b, 4523, 95) + buf_set_byte(b, 4524, 66) + buf_set_byte(b, 4525, 73) + buf_set_byte(b, 4526, 78) + buf_set_byte(b, 4527, 68) + buf_set_byte(b, 4528, 73) + buf_set_byte(b, 4529, 78) + buf_set_byte(b, 4530, 71) + buf_set_byte(b, 4531, 83) + buf_set_byte(b, 4532, 95) + buf_set_byte(b, 4533, 80) + buf_set_byte(b, 4534, 79) + buf_set_byte(b, 4535, 76) + buf_set_byte(b, 4536, 73) + buf_set_byte(b, 4537, 67) + buf_set_byte(b, 4538, 89) + buf_set_byte(b, 4539, 61) + buf_set_byte(b, 4540, 70) + buf_set_byte(b, 4541, 65) + buf_set_byte(b, 4542, 73) + buf_set_byte(b, 4543, 76) + buf_set_byte(b, 4544, 32) + buf_set_byte(b, 4545, 114) + buf_set_byte(b, 4546, 101) + buf_set_byte(b, 4547, 97) + buf_set_byte(b, 4548, 115) + buf_set_byte(b, 4549, 111) + buf_set_byte(b, 4550, 110) + buf_set_byte(b, 4551, 61) + buf_set_byte(b, 4552, 97) + buf_set_byte(b, 4553, 114) + buf_set_byte(b, 4554, 103) + buf_set_byte(b, 4555, 52) + buf_set_byte(b, 4556, 95) + buf_set_byte(b, 4557, 109) + buf_set_byte(b, 4558, 105) + buf_set_byte(b, 4559, 115) + buf_set_byte(b, 4560, 109) + buf_set_byte(b, 4561, 97) + buf_set_byte(b, 4562, 116) + buf_set_byte(b, 4563, 99) + buf_set_byte(b, 4564, 104) + buf_set_byte(b, 4565, 10) in
  let _s_arg = buf_set_byte(b, 4576, 69) + buf_set_byte(b, 4577, 82) + buf_set_byte(b, 4578, 82) + buf_set_byte(b, 4579, 95) + buf_set_byte(b, 4580, 66) + buf_set_byte(b, 4581, 65) + buf_set_byte(b, 4582, 68) + buf_set_byte(b, 4583, 95) + buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 71) + buf_set_byte(b, 4587, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fgate = buf_set_byte(b, 4632, 45) + buf_set_byte(b, 4633, 45) + buf_set_byte(b, 4634, 103) + buf_set_byte(b, 4635, 97) + buf_set_byte(b, 4636, 116) + buf_set_byte(b, 4637, 101) + buf_set_byte(b, 4638, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn chk(a0:int, a1:int, a2:int, a3:int, a4:int) -> int =
  a0 != 2 ? 1 :
  (a1 != 100 ? 2 :
  (a2 != 107 ? 3 :
  (a3 != 1 ? 4 :
  (a4 != 1 ? 5 : 0))));

fn selftest() -> int =
  (chk(2, 100, 107, 1, 1) == 0 ? 1 : 0) +
  (chk(1, 100, 107, 1, 1) == 1 ? 1 : 0) +
  (chk(3, 100, 107, 1, 1) == 1 ? 1 : 0) +
  (chk(2, 99, 107, 1, 1) == 2 ? 1 : 0) +
  (chk(2, 101, 107, 1, 1) == 2 ? 1 : 0) +
  (chk(2, 100, 106, 1, 1) == 3 ? 1 : 0) +
  (chk(2, 100, 108, 1, 1) == 3 ? 1 : 0) +
  (chk(2, 100, 107, 0, 1) == 4 ? 1 : 0) +
  (chk(2, 100, 107, 2, 1) == 4 ? 1 : 0) +
  (chk(2, 100, 107, 1, 0) == 5 ? 1 : 0) +
  (chk(2, 100, 107, 1, 2) == 5 ? 1 : 0) +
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
