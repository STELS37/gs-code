// Pure-GS zero-libc policy core for scripts/verify-pure-gs-revolution.sh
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
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 82) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 86) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 80) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 76) + buf_set_byte(b, 4106, 73) + buf_set_byte(b, 4107, 67) + buf_set_byte(b, 4108, 89) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 69) + buf_set_byte(b, 4112, 76) + buf_set_byte(b, 4113, 70) + buf_set_byte(b, 4114, 84) + buf_set_byte(b, 4115, 69) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 84) + buf_set_byte(b, 4118, 61) + buf_set_byte(b, 4119, 80) + buf_set_byte(b, 4120, 65) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 32) + buf_set_byte(b, 4124, 112) + buf_set_byte(b, 4125, 97) + buf_set_byte(b, 4126, 115) + buf_set_byte(b, 4127, 115) + buf_set_byte(b, 4128, 61) + buf_set_byte(b, 4129, 49) + buf_set_byte(b, 4130, 52) + buf_set_byte(b, 4131, 32) + buf_set_byte(b, 4132, 102) + buf_set_byte(b, 4133, 97) + buf_set_byte(b, 4134, 105) + buf_set_byte(b, 4135, 108) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 48) + buf_set_byte(b, 4138, 10) in
  let _s_ok = buf_set_byte(b, 4144, 79) + buf_set_byte(b, 4145, 75) + buf_set_byte(b, 4146, 10) in
  let _s_pass = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 82) + buf_set_byte(b, 4164, 69) + buf_set_byte(b, 4165, 86) + buf_set_byte(b, 4166, 95) + buf_set_byte(b, 4167, 80) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 76) + buf_set_byte(b, 4170, 73) + buf_set_byte(b, 4171, 67) + buf_set_byte(b, 4172, 89) + buf_set_byte(b, 4173, 61) + buf_set_byte(b, 4174, 80) + buf_set_byte(b, 4175, 65) + buf_set_byte(b, 4176, 83) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 10) in
  let _s_err_forb = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 82) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 86) + buf_set_byte(b, 4198, 95) + buf_set_byte(b, 4199, 80) + buf_set_byte(b, 4200, 79) + buf_set_byte(b, 4201, 76) + buf_set_byte(b, 4202, 73) + buf_set_byte(b, 4203, 67) + buf_set_byte(b, 4204, 89) + buf_set_byte(b, 4205, 61) + buf_set_byte(b, 4206, 70) + buf_set_byte(b, 4207, 65) + buf_set_byte(b, 4208, 73) + buf_set_byte(b, 4209, 76) + buf_set_byte(b, 4210, 32) + buf_set_byte(b, 4211, 69) + buf_set_byte(b, 4212, 82) + buf_set_byte(b, 4213, 82) + buf_set_byte(b, 4214, 95) + buf_set_byte(b, 4215, 70) + buf_set_byte(b, 4216, 79) + buf_set_byte(b, 4217, 82) + buf_set_byte(b, 4218, 66) + buf_set_byte(b, 4219, 73) + buf_set_byte(b, 4220, 68) + buf_set_byte(b, 4221, 68) + buf_set_byte(b, 4222, 69) + buf_set_byte(b, 4223, 78) + buf_set_byte(b, 4224, 10) in
  let _s_err_empty = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 82) + buf_set_byte(b, 4244, 69) + buf_set_byte(b, 4245, 86) + buf_set_byte(b, 4246, 95) + buf_set_byte(b, 4247, 80) + buf_set_byte(b, 4248, 79) + buf_set_byte(b, 4249, 76) + buf_set_byte(b, 4250, 73) + buf_set_byte(b, 4251, 67) + buf_set_byte(b, 4252, 89) + buf_set_byte(b, 4253, 61) + buf_set_byte(b, 4254, 70) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 73) + buf_set_byte(b, 4257, 76) + buf_set_byte(b, 4258, 32) + buf_set_byte(b, 4259, 69) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 82) + buf_set_byte(b, 4262, 95) + buf_set_byte(b, 4263, 69) + buf_set_byte(b, 4264, 77) + buf_set_byte(b, 4265, 80) + buf_set_byte(b, 4266, 84) + buf_set_byte(b, 4267, 89) + buf_set_byte(b, 4268, 95) + buf_set_byte(b, 4269, 83) + buf_set_byte(b, 4270, 84) + buf_set_byte(b, 4271, 65) + buf_set_byte(b, 4272, 67) + buf_set_byte(b, 4273, 75) + buf_set_byte(b, 4274, 10) in
  let _s_err_reg = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 82) + buf_set_byte(b, 4292, 69) + buf_set_byte(b, 4293, 86) + buf_set_byte(b, 4294, 95) + buf_set_byte(b, 4295, 80) + buf_set_byte(b, 4296, 79) + buf_set_byte(b, 4297, 76) + buf_set_byte(b, 4298, 73) + buf_set_byte(b, 4299, 67) + buf_set_byte(b, 4300, 89) + buf_set_byte(b, 4301, 61) + buf_set_byte(b, 4302, 70) + buf_set_byte(b, 4303, 65) + buf_set_byte(b, 4304, 73) + buf_set_byte(b, 4305, 76) + buf_set_byte(b, 4306, 32) + buf_set_byte(b, 4307, 69) + buf_set_byte(b, 4308, 82) + buf_set_byte(b, 4309, 82) + buf_set_byte(b, 4310, 95) + buf_set_byte(b, 4311, 83) + buf_set_byte(b, 4312, 84) + buf_set_byte(b, 4313, 65) + buf_set_byte(b, 4314, 67) + buf_set_byte(b, 4315, 75) + buf_set_byte(b, 4316, 95) + buf_set_byte(b, 4317, 82) + buf_set_byte(b, 4318, 69) + buf_set_byte(b, 4319, 71) + buf_set_byte(b, 4320, 82) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 83) + buf_set_byte(b, 4323, 83) + buf_set_byte(b, 4324, 73) + buf_set_byte(b, 4325, 79) + buf_set_byte(b, 4326, 78) + buf_set_byte(b, 4327, 10) in
  let _s_err_fp = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 82) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 86) + buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 80) + buf_set_byte(b, 4344, 79) + buf_set_byte(b, 4345, 76) + buf_set_byte(b, 4346, 73) + buf_set_byte(b, 4347, 67) + buf_set_byte(b, 4348, 89) + buf_set_byte(b, 4349, 61) + buf_set_byte(b, 4350, 70) + buf_set_byte(b, 4351, 65) + buf_set_byte(b, 4352, 73) + buf_set_byte(b, 4353, 76) + buf_set_byte(b, 4354, 32) + buf_set_byte(b, 4355, 69) + buf_set_byte(b, 4356, 82) + buf_set_byte(b, 4357, 82) + buf_set_byte(b, 4358, 95) + buf_set_byte(b, 4359, 70) + buf_set_byte(b, 4360, 80) + buf_set_byte(b, 4361, 95) + buf_set_byte(b, 4362, 77) + buf_set_byte(b, 4363, 73) + buf_set_byte(b, 4364, 83) + buf_set_byte(b, 4365, 77) + buf_set_byte(b, 4366, 65) + buf_set_byte(b, 4367, 84) + buf_set_byte(b, 4368, 67) + buf_set_byte(b, 4369, 72) + buf_set_byte(b, 4370, 10) in
  let _s_err_av = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 82) + buf_set_byte(b, 4388, 69) + buf_set_byte(b, 4389, 86) + buf_set_byte(b, 4390, 95) + buf_set_byte(b, 4391, 80) + buf_set_byte(b, 4392, 79) + buf_set_byte(b, 4393, 76) + buf_set_byte(b, 4394, 73) + buf_set_byte(b, 4395, 67) + buf_set_byte(b, 4396, 89) + buf_set_byte(b, 4397, 61) + buf_set_byte(b, 4398, 70) + buf_set_byte(b, 4399, 65) + buf_set_byte(b, 4400, 73) + buf_set_byte(b, 4401, 76) + buf_set_byte(b, 4402, 32) + buf_set_byte(b, 4403, 69) + buf_set_byte(b, 4404, 82) + buf_set_byte(b, 4405, 82) + buf_set_byte(b, 4406, 95) + buf_set_byte(b, 4407, 65) + buf_set_byte(b, 4408, 80) + buf_set_byte(b, 4409, 80) + buf_set_byte(b, 4410, 83) + buf_set_byte(b, 4411, 95) + buf_set_byte(b, 4412, 86) + buf_set_byte(b, 4413, 69) + buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 73) + buf_set_byte(b, 4416, 70) + buf_set_byte(b, 4417, 73) + buf_set_byte(b, 4418, 69) + buf_set_byte(b, 4419, 68) + buf_set_byte(b, 4420, 10) in
  let _s_err_af = buf_set_byte(b, 4432, 71) + buf_set_byte(b, 4433, 83) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 82) + buf_set_byte(b, 4436, 69) + buf_set_byte(b, 4437, 86) + buf_set_byte(b, 4438, 95) + buf_set_byte(b, 4439, 80) + buf_set_byte(b, 4440, 79) + buf_set_byte(b, 4441, 76) + buf_set_byte(b, 4442, 73) + buf_set_byte(b, 4443, 67) + buf_set_byte(b, 4444, 89) + buf_set_byte(b, 4445, 61) + buf_set_byte(b, 4446, 70) + buf_set_byte(b, 4447, 65) + buf_set_byte(b, 4448, 73) + buf_set_byte(b, 4449, 76) + buf_set_byte(b, 4450, 32) + buf_set_byte(b, 4451, 69) + buf_set_byte(b, 4452, 82) + buf_set_byte(b, 4453, 82) + buf_set_byte(b, 4454, 95) + buf_set_byte(b, 4455, 65) + buf_set_byte(b, 4456, 80) + buf_set_byte(b, 4457, 80) + buf_set_byte(b, 4458, 83) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 70) + buf_set_byte(b, 4461, 65) + buf_set_byte(b, 4462, 73) + buf_set_byte(b, 4463, 76) + buf_set_byte(b, 4464, 69) + buf_set_byte(b, 4465, 68) + buf_set_byte(b, 4466, 10) in
  let _s_err_det = buf_set_byte(b, 4480, 71) + buf_set_byte(b, 4481, 83) + buf_set_byte(b, 4482, 95) + buf_set_byte(b, 4483, 82) + buf_set_byte(b, 4484, 69) + buf_set_byte(b, 4485, 86) + buf_set_byte(b, 4486, 95) + buf_set_byte(b, 4487, 80) + buf_set_byte(b, 4488, 79) + buf_set_byte(b, 4489, 76) + buf_set_byte(b, 4490, 73) + buf_set_byte(b, 4491, 67) + buf_set_byte(b, 4492, 89) + buf_set_byte(b, 4493, 61) + buf_set_byte(b, 4494, 70) + buf_set_byte(b, 4495, 65) + buf_set_byte(b, 4496, 73) + buf_set_byte(b, 4497, 76) + buf_set_byte(b, 4498, 32) + buf_set_byte(b, 4499, 69) + buf_set_byte(b, 4500, 82) + buf_set_byte(b, 4501, 82) + buf_set_byte(b, 4502, 95) + buf_set_byte(b, 4503, 78) + buf_set_byte(b, 4504, 79) + buf_set_byte(b, 4505, 84) + buf_set_byte(b, 4506, 95) + buf_set_byte(b, 4507, 68) + buf_set_byte(b, 4508, 69) + buf_set_byte(b, 4509, 84) + buf_set_byte(b, 4510, 10) in
  let _s_err_nz = buf_set_byte(b, 4512, 71) + buf_set_byte(b, 4513, 83) + buf_set_byte(b, 4514, 95) + buf_set_byte(b, 4515, 82) + buf_set_byte(b, 4516, 69) + buf_set_byte(b, 4517, 86) + buf_set_byte(b, 4518, 95) + buf_set_byte(b, 4519, 80) + buf_set_byte(b, 4520, 79) + buf_set_byte(b, 4521, 76) + buf_set_byte(b, 4522, 73) + buf_set_byte(b, 4523, 67) + buf_set_byte(b, 4524, 89) + buf_set_byte(b, 4525, 61) + buf_set_byte(b, 4526, 70) + buf_set_byte(b, 4527, 65) + buf_set_byte(b, 4528, 73) + buf_set_byte(b, 4529, 76) + buf_set_byte(b, 4530, 32) + buf_set_byte(b, 4531, 69) + buf_set_byte(b, 4532, 82) + buf_set_byte(b, 4533, 82) + buf_set_byte(b, 4534, 95) + buf_set_byte(b, 4535, 78) + buf_set_byte(b, 4536, 79) + buf_set_byte(b, 4537, 78) + buf_set_byte(b, 4538, 90) + buf_set_byte(b, 4539, 69) + buf_set_byte(b, 4540, 82) + buf_set_byte(b, 4541, 79) + buf_set_byte(b, 4542, 95) + buf_set_byte(b, 4543, 76) + buf_set_byte(b, 4544, 73) + buf_set_byte(b, 4545, 66) + buf_set_byte(b, 4546, 67) + buf_set_byte(b, 4547, 10) in
  let _s_err_max = buf_set_byte(b, 4560, 71) + buf_set_byte(b, 4561, 83) + buf_set_byte(b, 4562, 95) + buf_set_byte(b, 4563, 82) + buf_set_byte(b, 4564, 69) + buf_set_byte(b, 4565, 86) + buf_set_byte(b, 4566, 95) + buf_set_byte(b, 4567, 80) + buf_set_byte(b, 4568, 79) + buf_set_byte(b, 4569, 76) + buf_set_byte(b, 4570, 73) + buf_set_byte(b, 4571, 67) + buf_set_byte(b, 4572, 89) + buf_set_byte(b, 4573, 61) + buf_set_byte(b, 4574, 70) + buf_set_byte(b, 4575, 65) + buf_set_byte(b, 4576, 73) + buf_set_byte(b, 4577, 76) + buf_set_byte(b, 4578, 32) + buf_set_byte(b, 4579, 69) + buf_set_byte(b, 4580, 82) + buf_set_byte(b, 4581, 82) + buf_set_byte(b, 4582, 95) + buf_set_byte(b, 4583, 77) + buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 88) + buf_set_byte(b, 4586, 95) + buf_set_byte(b, 4587, 65) + buf_set_byte(b, 4588, 80) + buf_set_byte(b, 4589, 80) + buf_set_byte(b, 4590, 95) + buf_set_byte(b, 4591, 90) + buf_set_byte(b, 4592, 69) + buf_set_byte(b, 4593, 82) + buf_set_byte(b, 4594, 79) + buf_set_byte(b, 4595, 10) in
  let _s_err_bin = buf_set_byte(b, 4608, 69) + buf_set_byte(b, 4609, 82) + buf_set_byte(b, 4610, 82) + buf_set_byte(b, 4611, 95) + buf_set_byte(b, 4612, 85) + buf_set_byte(b, 4613, 78) + buf_set_byte(b, 4614, 75) + buf_set_byte(b, 4615, 78) + buf_set_byte(b, 4616, 79) + buf_set_byte(b, 4617, 87) + buf_set_byte(b, 4618, 78) + buf_set_byte(b, 4619, 95) + buf_set_byte(b, 4620, 83) + buf_set_byte(b, 4621, 84) + buf_set_byte(b, 4622, 65) + buf_set_byte(b, 4623, 67) + buf_set_byte(b, 4624, 75) + buf_set_byte(b, 4625, 95) + buf_set_byte(b, 4626, 66) + buf_set_byte(b, 4627, 73) + buf_set_byte(b, 4628, 78) + buf_set_byte(b, 4629, 10) in
  let _s_err_arg = buf_set_byte(b, 4640, 69) + buf_set_byte(b, 4641, 82) + buf_set_byte(b, 4642, 82) + buf_set_byte(b, 4643, 95) + buf_set_byte(b, 4644, 73) + buf_set_byte(b, 4645, 78) + buf_set_byte(b, 4646, 86) + buf_set_byte(b, 4647, 65) + buf_set_byte(b, 4648, 76) + buf_set_byte(b, 4649, 73) + buf_set_byte(b, 4650, 68) + buf_set_byte(b, 4651, 95) + buf_set_byte(b, 4652, 65) + buf_set_byte(b, 4653, 82) + buf_set_byte(b, 4654, 71) + buf_set_byte(b, 4655, 10) in
  let _s_flag_selftest = buf_set_byte(b, 4672, 45) + buf_set_byte(b, 4673, 45) + buf_set_byte(b, 4674, 115) + buf_set_byte(b, 4675, 101) + buf_set_byte(b, 4676, 108) + buf_set_byte(b, 4677, 102) + buf_set_byte(b, 4678, 116) + buf_set_byte(b, 4679, 101) + buf_set_byte(b, 4680, 115) + buf_set_byte(b, 4681, 116) + buf_set_byte(b, 4682, 0) in
  let _s_flag_gate = buf_set_byte(b, 4688, 45) + buf_set_byte(b, 4689, 45) + buf_set_byte(b, 4690, 103) + buf_set_byte(b, 4691, 97) + buf_set_byte(b, 4692, 116) + buf_set_byte(b, 4693, 101) + buf_set_byte(b, 4694, 0) in
  let _s_flag_check_bin = buf_set_byte(b, 4704, 45) + buf_set_byte(b, 4705, 45) + buf_set_byte(b, 4706, 99) + buf_set_byte(b, 4707, 104) + buf_set_byte(b, 4708, 101) + buf_set_byte(b, 4709, 99) + buf_set_byte(b, 4710, 107) + buf_set_byte(b, 4711, 45) + buf_set_byte(b, 4712, 115) + buf_set_byte(b, 4713, 116) + buf_set_byte(b, 4714, 97) + buf_set_byte(b, 4715, 99) + buf_set_byte(b, 4716, 107) + buf_set_byte(b, 4717, 45) + buf_set_byte(b, 4718, 98) + buf_set_byte(b, 4719, 105) + buf_set_byte(b, 4720, 110) + buf_set_byte(b, 4721, 0) in
  let _s_b1 = buf_set_byte(b, 4736, 110) + buf_set_byte(b, 4737, 97) + buf_set_byte(b, 4738, 116) + buf_set_byte(b, 4739, 105) + buf_set_byte(b, 4740, 118) + buf_set_byte(b, 4741, 101) + buf_set_byte(b, 4742, 45) + buf_set_byte(b, 4743, 115) + buf_set_byte(b, 4744, 111) + buf_set_byte(b, 4745, 117) + buf_set_byte(b, 4746, 114) + buf_set_byte(b, 4747, 99) + buf_set_byte(b, 4748, 101) + buf_set_byte(b, 4749, 45) + buf_set_byte(b, 4750, 105) + buf_set_byte(b, 4751, 110) + buf_set_byte(b, 4752, 118) + buf_set_byte(b, 4753, 101) + buf_set_byte(b, 4754, 110) + buf_set_byte(b, 4755, 116) + buf_set_byte(b, 4756, 111) + buf_set_byte(b, 4757, 114) + buf_set_byte(b, 4758, 121) + buf_set_byte(b, 4759, 45) + buf_set_byte(b, 4760, 98) + buf_set_byte(b, 4761, 117) + buf_set_byte(b, 4762, 105) + buf_set_byte(b, 4763, 108) + buf_set_byte(b, 4764, 100) + buf_set_byte(b, 4765, 101) + buf_set_byte(b, 4766, 114) + buf_set_byte(b, 4767, 45) + buf_set_byte(b, 4768, 108) + buf_set_byte(b, 4769, 105) + buf_set_byte(b, 4770, 110) + buf_set_byte(b, 4771, 117) + buf_set_byte(b, 4772, 120) + buf_set_byte(b, 4773, 46) + buf_set_byte(b, 4774, 101) + buf_set_byte(b, 4775, 108) + buf_set_byte(b, 4776, 102) + buf_set_byte(b, 4777, 0) in
  let _s_b2 = buf_set_byte(b, 4784, 110) + buf_set_byte(b, 4785, 97) + buf_set_byte(b, 4786, 116) + buf_set_byte(b, 4787, 105) + buf_set_byte(b, 4788, 118) + buf_set_byte(b, 4789, 101) + buf_set_byte(b, 4790, 45) + buf_set_byte(b, 4791, 115) + buf_set_byte(b, 4792, 111) + buf_set_byte(b, 4793, 117) + buf_set_byte(b, 4794, 114) + buf_set_byte(b, 4795, 99) + buf_set_byte(b, 4796, 101) + buf_set_byte(b, 4797, 45) + buf_set_byte(b, 4798, 105) + buf_set_byte(b, 4799, 110) + buf_set_byte(b, 4800, 118) + buf_set_byte(b, 4801, 101) + buf_set_byte(b, 4802, 110) + buf_set_byte(b, 4803, 116) + buf_set_byte(b, 4804, 111) + buf_set_byte(b, 4805, 114) + buf_set_byte(b, 4806, 121) + buf_set_byte(b, 4807, 45) + buf_set_byte(b, 4808, 114) + buf_set_byte(b, 4809, 101) + buf_set_byte(b, 4810, 115) + buf_set_byte(b, 4811, 111) + buf_set_byte(b, 4812, 108) + buf_set_byte(b, 4813, 118) + buf_set_byte(b, 4814, 101) + buf_set_byte(b, 4815, 114) + buf_set_byte(b, 4816, 45) + buf_set_byte(b, 4817, 108) + buf_set_byte(b, 4818, 105) + buf_set_byte(b, 4819, 110) + buf_set_byte(b, 4820, 117) + buf_set_byte(b, 4821, 120) + buf_set_byte(b, 4822, 46) + buf_set_byte(b, 4823, 101) + buf_set_byte(b, 4824, 108) + buf_set_byte(b, 4825, 102) + buf_set_byte(b, 4826, 0) in
  let _s_b3 = buf_set_byte(b, 4832, 110) + buf_set_byte(b, 4833, 97) + buf_set_byte(b, 4834, 116) + buf_set_byte(b, 4835, 105) + buf_set_byte(b, 4836, 118) + buf_set_byte(b, 4837, 101) + buf_set_byte(b, 4838, 45) + buf_set_byte(b, 4839, 114) + buf_set_byte(b, 4840, 101) + buf_set_byte(b, 4841, 99) + buf_set_byte(b, 4842, 111) + buf_set_byte(b, 4843, 114) + buf_set_byte(b, 4844, 100) + buf_set_byte(b, 4845, 45) + buf_set_byte(b, 4846, 112) + buf_set_byte(b, 4847, 114) + buf_set_byte(b, 4848, 111) + buf_set_byte(b, 4849, 106) + buf_set_byte(b, 4850, 101) + buf_set_byte(b, 4851, 99) + buf_set_byte(b, 4852, 116) + buf_set_byte(b, 4853, 111) + buf_set_byte(b, 4854, 114) + buf_set_byte(b, 4855, 45) + buf_set_byte(b, 4856, 108) + buf_set_byte(b, 4857, 105) + buf_set_byte(b, 4858, 110) + buf_set_byte(b, 4859, 117) + buf_set_byte(b, 4860, 120) + buf_set_byte(b, 4861, 46) + buf_set_byte(b, 4862, 101) + buf_set_byte(b, 4863, 108) + buf_set_byte(b, 4864, 102) + buf_set_byte(b, 4865, 0) in
  let _s_b4 = buf_set_byte(b, 4880, 110) + buf_set_byte(b, 4881, 97) + buf_set_byte(b, 4882, 116) + buf_set_byte(b, 4883, 105) + buf_set_byte(b, 4884, 118) + buf_set_byte(b, 4885, 101) + buf_set_byte(b, 4886, 45) + buf_set_byte(b, 4887, 114) + buf_set_byte(b, 4888, 101) + buf_set_byte(b, 4889, 99) + buf_set_byte(b, 4890, 111) + buf_set_byte(b, 4891, 114) + buf_set_byte(b, 4892, 100) + buf_set_byte(b, 4893, 45) + buf_set_byte(b, 4894, 101) + buf_set_byte(b, 4895, 109) + buf_set_byte(b, 4896, 105) + buf_set_byte(b, 4897, 116) + buf_set_byte(b, 4898, 116) + buf_set_byte(b, 4899, 101) + buf_set_byte(b, 4900, 114) + buf_set_byte(b, 4901, 45) + buf_set_byte(b, 4902, 108) + buf_set_byte(b, 4903, 105) + buf_set_byte(b, 4904, 110) + buf_set_byte(b, 4905, 117) + buf_set_byte(b, 4906, 120) + buf_set_byte(b, 4907, 46) + buf_set_byte(b, 4908, 101) + buf_set_byte(b, 4909, 108) + buf_set_byte(b, 4910, 102) + buf_set_byte(b, 4911, 0) in
  let _s_b5 = buf_set_byte(b, 4928, 110) + buf_set_byte(b, 4929, 97) + buf_set_byte(b, 4930, 116) + buf_set_byte(b, 4931, 105) + buf_set_byte(b, 4932, 118) + buf_set_byte(b, 4933, 101) + buf_set_byte(b, 4934, 45) + buf_set_byte(b, 4935, 114) + buf_set_byte(b, 4936, 101) + buf_set_byte(b, 4937, 99) + buf_set_byte(b, 4938, 111) + buf_set_byte(b, 4939, 114) + buf_set_byte(b, 4940, 100) + buf_set_byte(b, 4941, 45) + buf_set_byte(b, 4942, 101) + buf_set_byte(b, 4943, 108) + buf_set_byte(b, 4944, 102) + buf_set_byte(b, 4945, 45) + buf_set_byte(b, 4946, 108) + buf_set_byte(b, 4947, 105) + buf_set_byte(b, 4948, 110) + buf_set_byte(b, 4949, 107) + buf_set_byte(b, 4950, 101) + buf_set_byte(b, 4951, 114) + buf_set_byte(b, 4952, 45) + buf_set_byte(b, 4953, 108) + buf_set_byte(b, 4954, 105) + buf_set_byte(b, 4955, 110) + buf_set_byte(b, 4956, 117) + buf_set_byte(b, 4957, 120) + buf_set_byte(b, 4958, 46) + buf_set_byte(b, 4959, 101) + buf_set_byte(b, 4960, 108) + buf_set_byte(b, 4961, 102) + buf_set_byte(b, 4962, 0) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_err_forb + _s_err_empty + _s_err_reg + _s_err_fp + _s_err_av + _s_err_af + _s_err_det + _s_err_nz + _s_err_max + _s_err_bin + _s_err_arg + _s_flag_selftest + _s_flag_gate + _s_flag_check_bin + _s_b1 + _s_b2 + _s_b3 + _s_b4 + _s_b5) != 999999999 ? b : b;

fn rev_gate(forb:int, s1:int, prev:int, fp:int, av:int, af:int, det:int, nz:int, mx:int) -> int =
  forb != 0 ? 1 :
  (s1 <= 0 ? 2 :
  ((prev > 0 && s1 > prev) ? 3 :
  (fp != 5 ? 4 :
  (av < 6 ? 5 :
  (af != 0 ? 6 :
  (det != 1 ? 7 :
  (nz != 1 ? 8 :
  (mx <= 0 ? 9 : 0))))))));

fn rev_selftest() -> int =
  (rev_gate(0, 225590, 226006, 5, 6, 0, 1, 1, 661552) == 0 ? 1 : 0) +
  (rev_gate(0, 225590, 225590, 5, 6, 0, 1, 1, 661552) == 0 ? 1 : 0) +
  (rev_gate(0, 225590, 0, 5, 6, 0, 1, 1, 1000) == 0 ? 1 : 0) +
  (rev_gate(1, 225590, 226006, 5, 6, 0, 1, 1, 661552) == 1 ? 1 : 0) +
  (rev_gate(0, 0, 226006, 5, 6, 0, 1, 1, 661552) == 2 ? 1 : 0) +
  (rev_gate(0, 226007, 226006, 5, 6, 0, 1, 1, 661552) == 3 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 4, 6, 0, 1, 1, 661552) == 4 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 5, 0, 1, 1, 661552) == 5 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 6, 1, 1, 1, 661552) == 6 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 6, 0, 0, 1, 661552) == 7 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 6, 0, 1, 0, 661552) == 8 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 6, 0, 1, 1, 0) == 9 ? 1 : 0) +
  (rev_gate(0, 225590, 226006, 5, 7, 0, 1, 1, 500000) == 0 ? 1 : 0) +
  (rev_gate(2, 0, 1, 0, 0, 1, 0, 0, 0) == 1 ? 1 : 0);

effect(write)
fn emit_rev(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 19, 0) :
  (code == 1 ? emit_str(b, 4192, 33, 1) :
  (code == 2 ? emit_str(b, 4240, 35, 1) :
  (code == 3 ? emit_str(b, 4288, 40, 1) :
  (code == 4 ? emit_str(b, 4336, 35, 1) :
  (code == 5 ? emit_str(b, 4384, 37, 1) :
  (code == 6 ? emit_str(b, 4432, 35, 1) :
  (code == 7 ? emit_str(b, 4480, 31, 1) :
  (code == 8 ? emit_str(b, 4512, 36, 1) :
  emit_str(b, 4560, 36, 1)))))))));

fn is_stack_bin(b:int) -> int =
  (eq_arg(b, 2, 4736) == 1 ||
   eq_arg(b, 2, 4784) == 1 ||
   eq_arg(b, 2, 4832) == 1 ||
   eq_arg(b, 2, 4880) == 1 ||
   eq_arg(b, 2, 4928) == 1) ? 1 : 0;

effect(write)
fn run_rev_gate(b:int) -> int =
  let forb = parse_nn(b, 2) in
  let s1 = parse_nn(b, 3) in
  let prev = parse_nn(b, 4) in
  let fp = parse_nn(b, 5) in
  let av = parse_nn(b, 6) in
  let af = parse_nn(b, 7) in
  let det = parse_nn(b, 8) in
  let nz = parse_nn(b, 9) in
  let mx = parse_nn(b, 10) in
  (forb < 0 || s1 < 0 || prev < 0 || fp < 0 || av < 0 || af < 0 || det < 0 || nz < 0 || mx < 0)
    ? emit_str(b, 4640, 16, 2)
    : emit_rev(b, rev_gate(forb, s1, prev, fp, av, af, det, nz, mx));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4640, 16, 2) : (
    eq_arg(b, 1, 4672) == 1
      ? (rev_selftest() == 14 ? emit_str(b, 4096, 43, 0) : 1)
      : (eq_arg(b, 1, 4688) == 1 && ac == 11
        ? run_rev_gate(b)
        : (eq_arg(b, 1, 4704) == 1 && ac == 3
          ? (is_stack_bin(b) == 1 ? emit_str(b, 4144, 3, 0) : emit_str(b, 4608, 22, 2))
          : emit_str(b, 4640, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
