// Pure-GS zero-libc policy/parity core for test/{fixtures,helpers}/*.mjs (3 test helpers)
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 82) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 83) + buf_set_byte(b, 4102, 73) + buf_set_byte(b, 4103, 68) + buf_set_byte(b, 4104, 85) + buf_set_byte(b, 4105, 65) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 84) + buf_set_byte(b, 4109, 69) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 84) + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 72) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 76) + buf_set_byte(b, 4116, 80) + buf_set_byte(b, 4117, 69) + buf_set_byte(b, 4118, 82) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 80) + buf_set_byte(b, 4122, 79) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 73) + buf_set_byte(b, 4125, 67) + buf_set_byte(b, 4126, 89) + buf_set_byte(b, 4127, 95) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 76) + buf_set_byte(b, 4131, 70) + buf_set_byte(b, 4132, 84) + buf_set_byte(b, 4133, 69) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 84) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 80) + buf_set_byte(b, 4138, 65) + buf_set_byte(b, 4139, 83) + buf_set_byte(b, 4140, 83) + buf_set_byte(b, 4141, 32) + buf_set_byte(b, 4142, 112) + buf_set_byte(b, 4143, 97) + buf_set_byte(b, 4144, 115) + buf_set_byte(b, 4145, 115) + buf_set_byte(b, 4146, 61) + buf_set_byte(b, 4147, 49) + buf_set_byte(b, 4148, 50) + buf_set_byte(b, 4149, 32) + buf_set_byte(b, 4150, 102) + buf_set_byte(b, 4151, 97) + buf_set_byte(b, 4152, 105) + buf_set_byte(b, 4153, 108) + buf_set_byte(b, 4154, 61) + buf_set_byte(b, 4155, 48) + buf_set_byte(b, 4156, 10) in
  let _s_ok = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 82) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 83) + buf_set_byte(b, 4198, 73) + buf_set_byte(b, 4199, 68) + buf_set_byte(b, 4200, 85) + buf_set_byte(b, 4201, 65) + buf_set_byte(b, 4202, 76) + buf_set_byte(b, 4203, 95) + buf_set_byte(b, 4204, 84) + buf_set_byte(b, 4205, 69) + buf_set_byte(b, 4206, 83) + buf_set_byte(b, 4207, 84) + buf_set_byte(b, 4208, 95) + buf_set_byte(b, 4209, 72) + buf_set_byte(b, 4210, 69) + buf_set_byte(b, 4211, 76) + buf_set_byte(b, 4212, 80) + buf_set_byte(b, 4213, 69) + buf_set_byte(b, 4214, 82) + buf_set_byte(b, 4215, 83) + buf_set_byte(b, 4216, 95) + buf_set_byte(b, 4217, 80) + buf_set_byte(b, 4218, 79) + buf_set_byte(b, 4219, 76) + buf_set_byte(b, 4220, 73) + buf_set_byte(b, 4221, 67) + buf_set_byte(b, 4222, 89) + buf_set_byte(b, 4223, 61) + buf_set_byte(b, 4224, 80) + buf_set_byte(b, 4225, 65) + buf_set_byte(b, 4226, 83) + buf_set_byte(b, 4227, 83) + buf_set_byte(b, 4228, 10) in
  let _s_e1 = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 69) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 73) + buf_set_byte(b, 4263, 68) + buf_set_byte(b, 4264, 85) + buf_set_byte(b, 4265, 65) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 95) + buf_set_byte(b, 4268, 84) + buf_set_byte(b, 4269, 69) + buf_set_byte(b, 4270, 83) + buf_set_byte(b, 4271, 84) + buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 72) + buf_set_byte(b, 4274, 69) + buf_set_byte(b, 4275, 76) + buf_set_byte(b, 4276, 80) + buf_set_byte(b, 4277, 69) + buf_set_byte(b, 4278, 82) + buf_set_byte(b, 4279, 83) + buf_set_byte(b, 4280, 95) + buf_set_byte(b, 4281, 80) + buf_set_byte(b, 4282, 79) + buf_set_byte(b, 4283, 76) + buf_set_byte(b, 4284, 73) + buf_set_byte(b, 4285, 67) + buf_set_byte(b, 4286, 89) + buf_set_byte(b, 4287, 61) + buf_set_byte(b, 4288, 70) + buf_set_byte(b, 4289, 65) + buf_set_byte(b, 4290, 73) + buf_set_byte(b, 4291, 76) + buf_set_byte(b, 4292, 32) + buf_set_byte(b, 4293, 114) + buf_set_byte(b, 4294, 101) + buf_set_byte(b, 4295, 97) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 111) + buf_set_byte(b, 4298, 110) + buf_set_byte(b, 4299, 61) + buf_set_byte(b, 4300, 97) + buf_set_byte(b, 4301, 114) + buf_set_byte(b, 4302, 103) + buf_set_byte(b, 4303, 48) + buf_set_byte(b, 4304, 95) + buf_set_byte(b, 4305, 109) + buf_set_byte(b, 4306, 105) + buf_set_byte(b, 4307, 115) + buf_set_byte(b, 4308, 109) + buf_set_byte(b, 4309, 97) + buf_set_byte(b, 4310, 116) + buf_set_byte(b, 4311, 99) + buf_set_byte(b, 4312, 104) + buf_set_byte(b, 4313, 10) in
  let _s_e2 = buf_set_byte(b, 4320, 71) + buf_set_byte(b, 4321, 83) + buf_set_byte(b, 4322, 95) + buf_set_byte(b, 4323, 82) + buf_set_byte(b, 4324, 69) + buf_set_byte(b, 4325, 83) + buf_set_byte(b, 4326, 73) + buf_set_byte(b, 4327, 68) + buf_set_byte(b, 4328, 85) + buf_set_byte(b, 4329, 65) + buf_set_byte(b, 4330, 76) + buf_set_byte(b, 4331, 95) + buf_set_byte(b, 4332, 84) + buf_set_byte(b, 4333, 69) + buf_set_byte(b, 4334, 83) + buf_set_byte(b, 4335, 84) + buf_set_byte(b, 4336, 95) + buf_set_byte(b, 4337, 72) + buf_set_byte(b, 4338, 69) + buf_set_byte(b, 4339, 76) + buf_set_byte(b, 4340, 80) + buf_set_byte(b, 4341, 69) + buf_set_byte(b, 4342, 82) + buf_set_byte(b, 4343, 83) + buf_set_byte(b, 4344, 95) + buf_set_byte(b, 4345, 80) + buf_set_byte(b, 4346, 79) + buf_set_byte(b, 4347, 76) + buf_set_byte(b, 4348, 73) + buf_set_byte(b, 4349, 67) + buf_set_byte(b, 4350, 89) + buf_set_byte(b, 4351, 61) + buf_set_byte(b, 4352, 70) + buf_set_byte(b, 4353, 65) + buf_set_byte(b, 4354, 73) + buf_set_byte(b, 4355, 76) + buf_set_byte(b, 4356, 32) + buf_set_byte(b, 4357, 114) + buf_set_byte(b, 4358, 101) + buf_set_byte(b, 4359, 97) + buf_set_byte(b, 4360, 115) + buf_set_byte(b, 4361, 111) + buf_set_byte(b, 4362, 110) + buf_set_byte(b, 4363, 61) + buf_set_byte(b, 4364, 97) + buf_set_byte(b, 4365, 114) + buf_set_byte(b, 4366, 103) + buf_set_byte(b, 4367, 49) + buf_set_byte(b, 4368, 95) + buf_set_byte(b, 4369, 109) + buf_set_byte(b, 4370, 105) + buf_set_byte(b, 4371, 115) + buf_set_byte(b, 4372, 109) + buf_set_byte(b, 4373, 97) + buf_set_byte(b, 4374, 116) + buf_set_byte(b, 4375, 99) + buf_set_byte(b, 4376, 104) + buf_set_byte(b, 4377, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 82) + buf_set_byte(b, 4388, 69) + buf_set_byte(b, 4389, 83) + buf_set_byte(b, 4390, 73) + buf_set_byte(b, 4391, 68) + buf_set_byte(b, 4392, 85) + buf_set_byte(b, 4393, 65) + buf_set_byte(b, 4394, 76) + buf_set_byte(b, 4395, 95) + buf_set_byte(b, 4396, 84) + buf_set_byte(b, 4397, 69) + buf_set_byte(b, 4398, 83) + buf_set_byte(b, 4399, 84) + buf_set_byte(b, 4400, 95) + buf_set_byte(b, 4401, 72) + buf_set_byte(b, 4402, 69) + buf_set_byte(b, 4403, 76) + buf_set_byte(b, 4404, 80) + buf_set_byte(b, 4405, 69) + buf_set_byte(b, 4406, 82) + buf_set_byte(b, 4407, 83) + buf_set_byte(b, 4408, 95) + buf_set_byte(b, 4409, 80) + buf_set_byte(b, 4410, 79) + buf_set_byte(b, 4411, 76) + buf_set_byte(b, 4412, 73) + buf_set_byte(b, 4413, 67) + buf_set_byte(b, 4414, 89) + buf_set_byte(b, 4415, 61) + buf_set_byte(b, 4416, 70) + buf_set_byte(b, 4417, 65) + buf_set_byte(b, 4418, 73) + buf_set_byte(b, 4419, 76) + buf_set_byte(b, 4420, 32) + buf_set_byte(b, 4421, 114) + buf_set_byte(b, 4422, 101) + buf_set_byte(b, 4423, 97) + buf_set_byte(b, 4424, 115) + buf_set_byte(b, 4425, 111) + buf_set_byte(b, 4426, 110) + buf_set_byte(b, 4427, 61) + buf_set_byte(b, 4428, 97) + buf_set_byte(b, 4429, 114) + buf_set_byte(b, 4430, 103) + buf_set_byte(b, 4431, 50) + buf_set_byte(b, 4432, 95) + buf_set_byte(b, 4433, 109) + buf_set_byte(b, 4434, 105) + buf_set_byte(b, 4435, 115) + buf_set_byte(b, 4436, 109) + buf_set_byte(b, 4437, 97) + buf_set_byte(b, 4438, 116) + buf_set_byte(b, 4439, 99) + buf_set_byte(b, 4440, 104) + buf_set_byte(b, 4441, 10) in
  let _s_e4 = buf_set_byte(b, 4448, 71) + buf_set_byte(b, 4449, 83) + buf_set_byte(b, 4450, 95) + buf_set_byte(b, 4451, 82) + buf_set_byte(b, 4452, 69) + buf_set_byte(b, 4453, 83) + buf_set_byte(b, 4454, 73) + buf_set_byte(b, 4455, 68) + buf_set_byte(b, 4456, 85) + buf_set_byte(b, 4457, 65) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 84) + buf_set_byte(b, 4461, 69) + buf_set_byte(b, 4462, 83) + buf_set_byte(b, 4463, 84) + buf_set_byte(b, 4464, 95) + buf_set_byte(b, 4465, 72) + buf_set_byte(b, 4466, 69) + buf_set_byte(b, 4467, 76) + buf_set_byte(b, 4468, 80) + buf_set_byte(b, 4469, 69) + buf_set_byte(b, 4470, 82) + buf_set_byte(b, 4471, 83) + buf_set_byte(b, 4472, 95) + buf_set_byte(b, 4473, 80) + buf_set_byte(b, 4474, 79) + buf_set_byte(b, 4475, 76) + buf_set_byte(b, 4476, 73) + buf_set_byte(b, 4477, 67) + buf_set_byte(b, 4478, 89) + buf_set_byte(b, 4479, 61) + buf_set_byte(b, 4480, 70) + buf_set_byte(b, 4481, 65) + buf_set_byte(b, 4482, 73) + buf_set_byte(b, 4483, 76) + buf_set_byte(b, 4484, 32) + buf_set_byte(b, 4485, 114) + buf_set_byte(b, 4486, 101) + buf_set_byte(b, 4487, 97) + buf_set_byte(b, 4488, 115) + buf_set_byte(b, 4489, 111) + buf_set_byte(b, 4490, 110) + buf_set_byte(b, 4491, 61) + buf_set_byte(b, 4492, 97) + buf_set_byte(b, 4493, 114) + buf_set_byte(b, 4494, 103) + buf_set_byte(b, 4495, 51) + buf_set_byte(b, 4496, 95) + buf_set_byte(b, 4497, 109) + buf_set_byte(b, 4498, 105) + buf_set_byte(b, 4499, 115) + buf_set_byte(b, 4500, 109) + buf_set_byte(b, 4501, 97) + buf_set_byte(b, 4502, 116) + buf_set_byte(b, 4503, 99) + buf_set_byte(b, 4504, 104) + buf_set_byte(b, 4505, 10) in
  let _s_e5 = buf_set_byte(b, 4512, 71) + buf_set_byte(b, 4513, 83) + buf_set_byte(b, 4514, 95) + buf_set_byte(b, 4515, 82) + buf_set_byte(b, 4516, 69) + buf_set_byte(b, 4517, 83) + buf_set_byte(b, 4518, 73) + buf_set_byte(b, 4519, 68) + buf_set_byte(b, 4520, 85) + buf_set_byte(b, 4521, 65) + buf_set_byte(b, 4522, 76) + buf_set_byte(b, 4523, 95) + buf_set_byte(b, 4524, 84) + buf_set_byte(b, 4525, 69) + buf_set_byte(b, 4526, 83) + buf_set_byte(b, 4527, 84) + buf_set_byte(b, 4528, 95) + buf_set_byte(b, 4529, 72) + buf_set_byte(b, 4530, 69) + buf_set_byte(b, 4531, 76) + buf_set_byte(b, 4532, 80) + buf_set_byte(b, 4533, 69) + buf_set_byte(b, 4534, 82) + buf_set_byte(b, 4535, 83) + buf_set_byte(b, 4536, 95) + buf_set_byte(b, 4537, 80) + buf_set_byte(b, 4538, 79) + buf_set_byte(b, 4539, 76) + buf_set_byte(b, 4540, 73) + buf_set_byte(b, 4541, 67) + buf_set_byte(b, 4542, 89) + buf_set_byte(b, 4543, 61) + buf_set_byte(b, 4544, 70) + buf_set_byte(b, 4545, 65) + buf_set_byte(b, 4546, 73) + buf_set_byte(b, 4547, 76) + buf_set_byte(b, 4548, 32) + buf_set_byte(b, 4549, 114) + buf_set_byte(b, 4550, 101) + buf_set_byte(b, 4551, 97) + buf_set_byte(b, 4552, 115) + buf_set_byte(b, 4553, 111) + buf_set_byte(b, 4554, 110) + buf_set_byte(b, 4555, 61) + buf_set_byte(b, 4556, 97) + buf_set_byte(b, 4557, 114) + buf_set_byte(b, 4558, 103) + buf_set_byte(b, 4559, 52) + buf_set_byte(b, 4560, 95) + buf_set_byte(b, 4561, 109) + buf_set_byte(b, 4562, 105) + buf_set_byte(b, 4563, 115) + buf_set_byte(b, 4564, 109) + buf_set_byte(b, 4565, 97) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 99) + buf_set_byte(b, 4568, 104) + buf_set_byte(b, 4569, 10) in
  let _s_arg = buf_set_byte(b, 4576, 69) + buf_set_byte(b, 4577, 82) + buf_set_byte(b, 4578, 82) + buf_set_byte(b, 4579, 95) + buf_set_byte(b, 4580, 66) + buf_set_byte(b, 4581, 65) + buf_set_byte(b, 4582, 68) + buf_set_byte(b, 4583, 95) + buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 71) + buf_set_byte(b, 4587, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fgate = buf_set_byte(b, 4632, 45) + buf_set_byte(b, 4633, 45) + buf_set_byte(b, 4634, 103) + buf_set_byte(b, 4635, 97) + buf_set_byte(b, 4636, 116) + buf_set_byte(b, 4637, 101) + buf_set_byte(b, 4638, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn chk(a0:int, a1:int, a2:int, a3:int, a4:int) -> int =
  a0 != 3 ? 1 :
  (a1 != 397 ? 2 :
  (a2 != 1 ? 3 :
  (a3 != 2 ? 4 :
  (a4 != 1 ? 5 : 0))));

fn selftest() -> int =
  (chk(3, 397, 1, 2, 1) == 0 ? 1 : 0) +
  (chk(2, 397, 1, 2, 1) == 1 ? 1 : 0) +
  (chk(4, 397, 1, 2, 1) == 1 ? 1 : 0) +
  (chk(3, 396, 1, 2, 1) == 2 ? 1 : 0) +
  (chk(3, 398, 1, 2, 1) == 2 ? 1 : 0) +
  (chk(3, 397, 0, 2, 1) == 3 ? 1 : 0) +
  (chk(3, 397, 2, 2, 1) == 3 ? 1 : 0) +
  (chk(3, 397, 1, 1, 1) == 4 ? 1 : 0) +
  (chk(3, 397, 1, 3, 1) == 4 ? 1 : 0) +
  (chk(3, 397, 1, 2, 0) == 5 ? 1 : 0) +
  (chk(3, 397, 1, 2, 2) == 5 ? 1 : 0) +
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
      rc == 0 ? emit_str(b, 4192, 37, 0) :
      (rc == 1 ? emit_str(b, 4256, 58, 1) :
      (rc == 2 ? emit_str(b, 4320, 58, 1) :
      (rc == 3 ? emit_str(b, 4384, 58, 1) :
      (rc == 4 ? emit_str(b, 4448, 58, 1) :
      emit_str(b, 4512, 58, 1))))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4576, 12, 2) : (
    eq_arg(b, 1, 4608) == 1
      ? (selftest() == 12 ? emit_str(b, 4096, 61, 0) : 1)
      : (eq_arg(b, 1, 4632) == 1 && ac == 7
        ? run_gate(b)
        : emit_str(b, 4576, 12, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
