// Pure-GS zero-libc master gate aggregating all 14 Batches 1-5 scripts/pure-gs/*_policy.elf cores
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
  let _s_st = buf_set_byte(b, 4096, 83) + buf_set_byte(b, 4097, 67) + buf_set_byte(b, 4098, 82) + buf_set_byte(b, 4099, 73) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 84) + buf_set_byte(b, 4102, 83) + buf_set_byte(b, 4103, 95) + buf_set_byte(b, 4104, 80) + buf_set_byte(b, 4105, 79) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 73) + buf_set_byte(b, 4108, 67) + buf_set_byte(b, 4109, 89) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 77) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 83) + buf_set_byte(b, 4114, 84) + buf_set_byte(b, 4115, 69) + buf_set_byte(b, 4116, 82) + buf_set_byte(b, 4117, 95) + buf_set_byte(b, 4118, 71) + buf_set_byte(b, 4119, 65) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 95) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 76) + buf_set_byte(b, 4126, 70) + buf_set_byte(b, 4127, 84) + buf_set_byte(b, 4128, 69) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 84) + buf_set_byte(b, 4131, 61) + buf_set_byte(b, 4132, 80) + buf_set_byte(b, 4133, 65) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 32) + buf_set_byte(b, 4137, 112) + buf_set_byte(b, 4138, 97) + buf_set_byte(b, 4139, 115) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 61) + buf_set_byte(b, 4142, 49) + buf_set_byte(b, 4143, 52) + buf_set_byte(b, 4144, 32) + buf_set_byte(b, 4145, 102) + buf_set_byte(b, 4146, 97) + buf_set_byte(b, 4147, 105) + buf_set_byte(b, 4148, 108) + buf_set_byte(b, 4149, 61) + buf_set_byte(b, 4150, 48) + buf_set_byte(b, 4151, 10) in
  let _s_ok = buf_set_byte(b, 4160, 83) + buf_set_byte(b, 4161, 67) + buf_set_byte(b, 4162, 82) + buf_set_byte(b, 4163, 73) + buf_set_byte(b, 4164, 80) + buf_set_byte(b, 4165, 84) + buf_set_byte(b, 4166, 83) + buf_set_byte(b, 4167, 95) + buf_set_byte(b, 4168, 80) + buf_set_byte(b, 4169, 79) + buf_set_byte(b, 4170, 76) + buf_set_byte(b, 4171, 73) + buf_set_byte(b, 4172, 67) + buf_set_byte(b, 4173, 89) + buf_set_byte(b, 4174, 95) + buf_set_byte(b, 4175, 77) + buf_set_byte(b, 4176, 65) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 84) + buf_set_byte(b, 4179, 69) + buf_set_byte(b, 4180, 82) + buf_set_byte(b, 4181, 95) + buf_set_byte(b, 4182, 71) + buf_set_byte(b, 4183, 65) + buf_set_byte(b, 4184, 84) + buf_set_byte(b, 4185, 69) + buf_set_byte(b, 4186, 61) + buf_set_byte(b, 4187, 80) + buf_set_byte(b, 4188, 65) + buf_set_byte(b, 4189, 83) + buf_set_byte(b, 4190, 83) + buf_set_byte(b, 4191, 32) + buf_set_byte(b, 4192, 99) + buf_set_byte(b, 4193, 111) + buf_set_byte(b, 4194, 114) + buf_set_byte(b, 4195, 101) + buf_set_byte(b, 4196, 115) + buf_set_byte(b, 4197, 61) + buf_set_byte(b, 4198, 49) + buf_set_byte(b, 4199, 52) + buf_set_byte(b, 4200, 47) + buf_set_byte(b, 4201, 49) + buf_set_byte(b, 4202, 52) + buf_set_byte(b, 4203, 32) + buf_set_byte(b, 4204, 109) + buf_set_byte(b, 4205, 97) + buf_set_byte(b, 4206, 115) + buf_set_byte(b, 4207, 107) + buf_set_byte(b, 4208, 61) + buf_set_byte(b, 4209, 49) + buf_set_byte(b, 4210, 54) + buf_set_byte(b, 4211, 51) + buf_set_byte(b, 4212, 56) + buf_set_byte(b, 4213, 51) + buf_set_byte(b, 4214, 32) + buf_set_byte(b, 4215, 117) + buf_set_byte(b, 4216, 110) + buf_set_byte(b, 4217, 105) + buf_set_byte(b, 4218, 113) + buf_set_byte(b, 4219, 61) + buf_set_byte(b, 4220, 49) + buf_set_byte(b, 4221, 52) + buf_set_byte(b, 4222, 10) in
  let _s_e1 = buf_set_byte(b, 4240, 83) + buf_set_byte(b, 4241, 67) + buf_set_byte(b, 4242, 82) + buf_set_byte(b, 4243, 73) + buf_set_byte(b, 4244, 80) + buf_set_byte(b, 4245, 84) + buf_set_byte(b, 4246, 83) + buf_set_byte(b, 4247, 95) + buf_set_byte(b, 4248, 80) + buf_set_byte(b, 4249, 79) + buf_set_byte(b, 4250, 76) + buf_set_byte(b, 4251, 73) + buf_set_byte(b, 4252, 67) + buf_set_byte(b, 4253, 89) + buf_set_byte(b, 4254, 95) + buf_set_byte(b, 4255, 77) + buf_set_byte(b, 4256, 65) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 84) + buf_set_byte(b, 4259, 69) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 95) + buf_set_byte(b, 4262, 71) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 84) + buf_set_byte(b, 4265, 69) + buf_set_byte(b, 4266, 61) + buf_set_byte(b, 4267, 70) + buf_set_byte(b, 4268, 65) + buf_set_byte(b, 4269, 73) + buf_set_byte(b, 4270, 76) + buf_set_byte(b, 4271, 32) + buf_set_byte(b, 4272, 69) + buf_set_byte(b, 4273, 82) + buf_set_byte(b, 4274, 82) + buf_set_byte(b, 4275, 95) + buf_set_byte(b, 4276, 66) + buf_set_byte(b, 4277, 65) + buf_set_byte(b, 4278, 68) + buf_set_byte(b, 4279, 95) + buf_set_byte(b, 4280, 84) + buf_set_byte(b, 4281, 79) + buf_set_byte(b, 4282, 84) + buf_set_byte(b, 4283, 65) + buf_set_byte(b, 4284, 76) + buf_set_byte(b, 4285, 10) in
  let _s_e2 = buf_set_byte(b, 4296, 83) + buf_set_byte(b, 4297, 67) + buf_set_byte(b, 4298, 82) + buf_set_byte(b, 4299, 73) + buf_set_byte(b, 4300, 80) + buf_set_byte(b, 4301, 84) + buf_set_byte(b, 4302, 83) + buf_set_byte(b, 4303, 95) + buf_set_byte(b, 4304, 80) + buf_set_byte(b, 4305, 79) + buf_set_byte(b, 4306, 76) + buf_set_byte(b, 4307, 73) + buf_set_byte(b, 4308, 67) + buf_set_byte(b, 4309, 89) + buf_set_byte(b, 4310, 95) + buf_set_byte(b, 4311, 77) + buf_set_byte(b, 4312, 65) + buf_set_byte(b, 4313, 83) + buf_set_byte(b, 4314, 84) + buf_set_byte(b, 4315, 69) + buf_set_byte(b, 4316, 82) + buf_set_byte(b, 4317, 95) + buf_set_byte(b, 4318, 71) + buf_set_byte(b, 4319, 65) + buf_set_byte(b, 4320, 84) + buf_set_byte(b, 4321, 69) + buf_set_byte(b, 4322, 61) + buf_set_byte(b, 4323, 70) + buf_set_byte(b, 4324, 65) + buf_set_byte(b, 4325, 73) + buf_set_byte(b, 4326, 76) + buf_set_byte(b, 4327, 32) + buf_set_byte(b, 4328, 69) + buf_set_byte(b, 4329, 82) + buf_set_byte(b, 4330, 82) + buf_set_byte(b, 4331, 95) + buf_set_byte(b, 4332, 77) + buf_set_byte(b, 4333, 65) + buf_set_byte(b, 4334, 83) + buf_set_byte(b, 4335, 75) + buf_set_byte(b, 4336, 95) + buf_set_byte(b, 4337, 73) + buf_set_byte(b, 4338, 78) + buf_set_byte(b, 4339, 67) + buf_set_byte(b, 4340, 79) + buf_set_byte(b, 4341, 77) + buf_set_byte(b, 4342, 80) + buf_set_byte(b, 4343, 76) + buf_set_byte(b, 4344, 69) + buf_set_byte(b, 4345, 84) + buf_set_byte(b, 4346, 69) + buf_set_byte(b, 4347, 10) in
  let _s_e3 = buf_set_byte(b, 4352, 83) + buf_set_byte(b, 4353, 67) + buf_set_byte(b, 4354, 82) + buf_set_byte(b, 4355, 73) + buf_set_byte(b, 4356, 80) + buf_set_byte(b, 4357, 84) + buf_set_byte(b, 4358, 83) + buf_set_byte(b, 4359, 95) + buf_set_byte(b, 4360, 80) + buf_set_byte(b, 4361, 79) + buf_set_byte(b, 4362, 76) + buf_set_byte(b, 4363, 73) + buf_set_byte(b, 4364, 67) + buf_set_byte(b, 4365, 89) + buf_set_byte(b, 4366, 95) + buf_set_byte(b, 4367, 77) + buf_set_byte(b, 4368, 65) + buf_set_byte(b, 4369, 83) + buf_set_byte(b, 4370, 84) + buf_set_byte(b, 4371, 69) + buf_set_byte(b, 4372, 82) + buf_set_byte(b, 4373, 95) + buf_set_byte(b, 4374, 71) + buf_set_byte(b, 4375, 65) + buf_set_byte(b, 4376, 84) + buf_set_byte(b, 4377, 69) + buf_set_byte(b, 4378, 61) + buf_set_byte(b, 4379, 70) + buf_set_byte(b, 4380, 65) + buf_set_byte(b, 4381, 73) + buf_set_byte(b, 4382, 76) + buf_set_byte(b, 4383, 32) + buf_set_byte(b, 4384, 69) + buf_set_byte(b, 4385, 82) + buf_set_byte(b, 4386, 82) + buf_set_byte(b, 4387, 95) + buf_set_byte(b, 4388, 67) + buf_set_byte(b, 4389, 79) + buf_set_byte(b, 4390, 85) + buf_set_byte(b, 4391, 78) + buf_set_byte(b, 4392, 84) + buf_set_byte(b, 4393, 95) + buf_set_byte(b, 4394, 77) + buf_set_byte(b, 4395, 73) + buf_set_byte(b, 4396, 83) + buf_set_byte(b, 4397, 77) + buf_set_byte(b, 4398, 65) + buf_set_byte(b, 4399, 84) + buf_set_byte(b, 4400, 67) + buf_set_byte(b, 4401, 72) + buf_set_byte(b, 4402, 10) in
  let _s_e4 = buf_set_byte(b, 4408, 83) + buf_set_byte(b, 4409, 67) + buf_set_byte(b, 4410, 82) + buf_set_byte(b, 4411, 73) + buf_set_byte(b, 4412, 80) + buf_set_byte(b, 4413, 84) + buf_set_byte(b, 4414, 83) + buf_set_byte(b, 4415, 95) + buf_set_byte(b, 4416, 80) + buf_set_byte(b, 4417, 79) + buf_set_byte(b, 4418, 76) + buf_set_byte(b, 4419, 73) + buf_set_byte(b, 4420, 67) + buf_set_byte(b, 4421, 89) + buf_set_byte(b, 4422, 95) + buf_set_byte(b, 4423, 77) + buf_set_byte(b, 4424, 65) + buf_set_byte(b, 4425, 83) + buf_set_byte(b, 4426, 84) + buf_set_byte(b, 4427, 69) + buf_set_byte(b, 4428, 82) + buf_set_byte(b, 4429, 95) + buf_set_byte(b, 4430, 71) + buf_set_byte(b, 4431, 65) + buf_set_byte(b, 4432, 84) + buf_set_byte(b, 4433, 69) + buf_set_byte(b, 4434, 61) + buf_set_byte(b, 4435, 70) + buf_set_byte(b, 4436, 65) + buf_set_byte(b, 4437, 73) + buf_set_byte(b, 4438, 76) + buf_set_byte(b, 4439, 32) + buf_set_byte(b, 4440, 69) + buf_set_byte(b, 4441, 82) + buf_set_byte(b, 4442, 82) + buf_set_byte(b, 4443, 95) + buf_set_byte(b, 4444, 68) + buf_set_byte(b, 4445, 85) + buf_set_byte(b, 4446, 80) + buf_set_byte(b, 4447, 95) + buf_set_byte(b, 4448, 69) + buf_set_byte(b, 4449, 76) + buf_set_byte(b, 4450, 70) + buf_set_byte(b, 4451, 95) + buf_set_byte(b, 4452, 83) + buf_set_byte(b, 4453, 72) + buf_set_byte(b, 4454, 65) + buf_set_byte(b, 4455, 10) in
  let _s_e5 = buf_set_byte(b, 4464, 83) + buf_set_byte(b, 4465, 67) + buf_set_byte(b, 4466, 82) + buf_set_byte(b, 4467, 73) + buf_set_byte(b, 4468, 80) + buf_set_byte(b, 4469, 84) + buf_set_byte(b, 4470, 83) + buf_set_byte(b, 4471, 95) + buf_set_byte(b, 4472, 80) + buf_set_byte(b, 4473, 79) + buf_set_byte(b, 4474, 76) + buf_set_byte(b, 4475, 73) + buf_set_byte(b, 4476, 67) + buf_set_byte(b, 4477, 89) + buf_set_byte(b, 4478, 95) + buf_set_byte(b, 4479, 77) + buf_set_byte(b, 4480, 65) + buf_set_byte(b, 4481, 83) + buf_set_byte(b, 4482, 84) + buf_set_byte(b, 4483, 69) + buf_set_byte(b, 4484, 82) + buf_set_byte(b, 4485, 95) + buf_set_byte(b, 4486, 71) + buf_set_byte(b, 4487, 65) + buf_set_byte(b, 4488, 84) + buf_set_byte(b, 4489, 69) + buf_set_byte(b, 4490, 61) + buf_set_byte(b, 4491, 70) + buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 73) + buf_set_byte(b, 4494, 76) + buf_set_byte(b, 4495, 32) + buf_set_byte(b, 4496, 69) + buf_set_byte(b, 4497, 82) + buf_set_byte(b, 4498, 82) + buf_set_byte(b, 4499, 95) + buf_set_byte(b, 4500, 83) + buf_set_byte(b, 4501, 72) + buf_set_byte(b, 4502, 65) + buf_set_byte(b, 4503, 50) + buf_set_byte(b, 4504, 53) + buf_set_byte(b, 4505, 54) + buf_set_byte(b, 4506, 83) + buf_set_byte(b, 4507, 85) + buf_set_byte(b, 4508, 77) + buf_set_byte(b, 4509, 83) + buf_set_byte(b, 4510, 10) in
  let _s_arg = buf_set_byte(b, 4520, 69) + buf_set_byte(b, 4521, 82) + buf_set_byte(b, 4522, 82) + buf_set_byte(b, 4523, 95) + buf_set_byte(b, 4524, 73) + buf_set_byte(b, 4525, 78) + buf_set_byte(b, 4526, 86) + buf_set_byte(b, 4527, 65) + buf_set_byte(b, 4528, 76) + buf_set_byte(b, 4529, 73) + buf_set_byte(b, 4530, 68) + buf_set_byte(b, 4531, 95) + buf_set_byte(b, 4532, 65) + buf_set_byte(b, 4533, 82) + buf_set_byte(b, 4534, 71) + buf_set_byte(b, 4535, 10) in
  let _s_fst = buf_set_byte(b, 4552, 45) + buf_set_byte(b, 4553, 45) + buf_set_byte(b, 4554, 115) + buf_set_byte(b, 4555, 101) + buf_set_byte(b, 4556, 108) + buf_set_byte(b, 4557, 102) + buf_set_byte(b, 4558, 116) + buf_set_byte(b, 4559, 101) + buf_set_byte(b, 4560, 115) + buf_set_byte(b, 4561, 116) + buf_set_byte(b, 4562, 0) in
  let _s_fgate = buf_set_byte(b, 4568, 45) + buf_set_byte(b, 4569, 45) + buf_set_byte(b, 4570, 103) + buf_set_byte(b, 4571, 97) + buf_set_byte(b, 4572, 116) + buf_set_byte(b, 4573, 101) + buf_set_byte(b, 4574, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn sp_gate(mask:int, passed:int, total:int, uniq:int, sums_ok:int) -> int =
  total != 14 ? 1 :
  (mask != 16383 ? 2 :
  (passed != 14 ? 3 :
  (uniq != 14 ? 4 :
  (sums_ok != 1 ? 5 : 0))));

fn sp_selftest() -> int =
  (sp_gate(16383, 14, 14, 14, 1) == 0 ? 1 : 0) +
  (sp_gate(16383, 14, 13, 14, 1) == 1 ? 1 : 0) +
  (sp_gate(16383, 14, 15, 14, 1) == 1 ? 1 : 0) +
  (sp_gate(16383, 14, 0, 14, 1) == 1 ? 1 : 0) +
  (sp_gate(16382, 14, 14, 14, 1) == 2 ? 1 : 0) +
  (sp_gate(8191, 13, 14, 14, 1) == 2 ? 1 : 0) +
  (sp_gate(0, 0, 14, 14, 1) == 2 ? 1 : 0) +
  (sp_gate(16384, 14, 14, 14, 1) == 2 ? 1 : 0) +
  (sp_gate(16383, 13, 14, 14, 1) == 3 ? 1 : 0) +
  (sp_gate(16383, 15, 14, 14, 1) == 3 ? 1 : 0) +
  (sp_gate(16383, 14, 14, 13, 1) == 4 ? 1 : 0) +
  (sp_gate(16383, 14, 14, 0, 1) == 4 ? 1 : 0) +
  (sp_gate(16383, 14, 14, 14, 0) == 5 ? 1 : 0) +
  (sp_gate(0, 0, 13, 0, 0) == 1 ? 1 : 0);

effect(write)
fn emit_sp(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 63, 0) :
  (code == 1 ? emit_str(b, 4240, 46, 1) :
  (code == 2 ? emit_str(b, 4296, 52, 1) :
  (code == 3 ? emit_str(b, 4352, 51, 1) :
  (code == 4 ? emit_str(b, 4408, 48, 1) :
  emit_str(b, 4464, 47, 1)))));

effect(write)
fn run_sp_gate(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4520, 16, 2)
    : emit_sp(b, sp_gate(a2, a3, a4, a5, a6));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4520, 16, 2) : (
    eq_arg(b, 1, 4552) == 1
      ? (sp_selftest() == 14 ? emit_str(b, 4096, 56, 0) : 1)
      : (eq_arg(b, 1, 4568) == 1 && ac == 7
        ? run_sp_gate(b)
        : emit_str(b, 4520, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
