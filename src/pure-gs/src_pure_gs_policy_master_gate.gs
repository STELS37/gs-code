// Pure-GS zero-libc master gate aggregating all 6 src/pure-gs/ policy cores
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
  let _s_st = buf_set_byte(b, 4096, 83) + buf_set_byte(b, 4097, 82) + buf_set_byte(b, 4098, 67) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 85) + buf_set_byte(b, 4102, 82) + buf_set_byte(b, 4103, 69) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 71) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 80) + buf_set_byte(b, 4109, 79) + buf_set_byte(b, 4110, 76) + buf_set_byte(b, 4111, 73) + buf_set_byte(b, 4112, 67) + buf_set_byte(b, 4113, 89) + buf_set_byte(b, 4114, 95) + buf_set_byte(b, 4115, 77) + buf_set_byte(b, 4116, 65) + buf_set_byte(b, 4117, 83) + buf_set_byte(b, 4118, 84) + buf_set_byte(b, 4119, 69) + buf_set_byte(b, 4120, 82) + buf_set_byte(b, 4121, 95) + buf_set_byte(b, 4122, 71) + buf_set_byte(b, 4123, 65) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 95) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 69) + buf_set_byte(b, 4129, 76) + buf_set_byte(b, 4130, 70) + buf_set_byte(b, 4131, 84) + buf_set_byte(b, 4132, 69) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 84) + buf_set_byte(b, 4135, 61) + buf_set_byte(b, 4136, 80) + buf_set_byte(b, 4137, 65) + buf_set_byte(b, 4138, 83) + buf_set_byte(b, 4139, 83) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 112) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 115) + buf_set_byte(b, 4144, 115) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 49) + buf_set_byte(b, 4147, 52) + buf_set_byte(b, 4148, 32) + buf_set_byte(b, 4149, 102) + buf_set_byte(b, 4150, 97) + buf_set_byte(b, 4151, 105) + buf_set_byte(b, 4152, 108) + buf_set_byte(b, 4153, 61) + buf_set_byte(b, 4154, 48) + buf_set_byte(b, 4155, 10) in
  let _s_ok = buf_set_byte(b, 4160, 83) + buf_set_byte(b, 4161, 82) + buf_set_byte(b, 4162, 67) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 80) + buf_set_byte(b, 4165, 85) + buf_set_byte(b, 4166, 82) + buf_set_byte(b, 4167, 69) + buf_set_byte(b, 4168, 95) + buf_set_byte(b, 4169, 71) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 76) + buf_set_byte(b, 4175, 73) + buf_set_byte(b, 4176, 67) + buf_set_byte(b, 4177, 89) + buf_set_byte(b, 4178, 95) + buf_set_byte(b, 4179, 77) + buf_set_byte(b, 4180, 65) + buf_set_byte(b, 4181, 83) + buf_set_byte(b, 4182, 84) + buf_set_byte(b, 4183, 69) + buf_set_byte(b, 4184, 82) + buf_set_byte(b, 4185, 95) + buf_set_byte(b, 4186, 71) + buf_set_byte(b, 4187, 65) + buf_set_byte(b, 4188, 84) + buf_set_byte(b, 4189, 69) + buf_set_byte(b, 4190, 61) + buf_set_byte(b, 4191, 80) + buf_set_byte(b, 4192, 65) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 83) + buf_set_byte(b, 4195, 32) + buf_set_byte(b, 4196, 99) + buf_set_byte(b, 4197, 111) + buf_set_byte(b, 4198, 114) + buf_set_byte(b, 4199, 101) + buf_set_byte(b, 4200, 115) + buf_set_byte(b, 4201, 61) + buf_set_byte(b, 4202, 54) + buf_set_byte(b, 4203, 47) + buf_set_byte(b, 4204, 54) + buf_set_byte(b, 4205, 32) + buf_set_byte(b, 4206, 109) + buf_set_byte(b, 4207, 97) + buf_set_byte(b, 4208, 115) + buf_set_byte(b, 4209, 107) + buf_set_byte(b, 4210, 61) + buf_set_byte(b, 4211, 54) + buf_set_byte(b, 4212, 51) + buf_set_byte(b, 4213, 32) + buf_set_byte(b, 4214, 117) + buf_set_byte(b, 4215, 110) + buf_set_byte(b, 4216, 105) + buf_set_byte(b, 4217, 113) + buf_set_byte(b, 4218, 61) + buf_set_byte(b, 4219, 54) + buf_set_byte(b, 4220, 10) in
  let _s_e1 = buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 82) + buf_set_byte(b, 4234, 67) + buf_set_byte(b, 4235, 95) + buf_set_byte(b, 4236, 80) + buf_set_byte(b, 4237, 85) + buf_set_byte(b, 4238, 82) + buf_set_byte(b, 4239, 69) + buf_set_byte(b, 4240, 95) + buf_set_byte(b, 4241, 71) + buf_set_byte(b, 4242, 83) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 80) + buf_set_byte(b, 4245, 79) + buf_set_byte(b, 4246, 76) + buf_set_byte(b, 4247, 73) + buf_set_byte(b, 4248, 67) + buf_set_byte(b, 4249, 89) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 77) + buf_set_byte(b, 4252, 65) + buf_set_byte(b, 4253, 83) + buf_set_byte(b, 4254, 84) + buf_set_byte(b, 4255, 69) + buf_set_byte(b, 4256, 82) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 71) + buf_set_byte(b, 4259, 65) + buf_set_byte(b, 4260, 84) + buf_set_byte(b, 4261, 69) + buf_set_byte(b, 4262, 61) + buf_set_byte(b, 4263, 70) + buf_set_byte(b, 4264, 65) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 32) + buf_set_byte(b, 4268, 69) + buf_set_byte(b, 4269, 82) + buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 95) + buf_set_byte(b, 4272, 66) + buf_set_byte(b, 4273, 65) + buf_set_byte(b, 4274, 68) + buf_set_byte(b, 4275, 95) + buf_set_byte(b, 4276, 84) + buf_set_byte(b, 4277, 79) + buf_set_byte(b, 4278, 84) + buf_set_byte(b, 4279, 65) + buf_set_byte(b, 4280, 76) + buf_set_byte(b, 4281, 10) in
  let _s_e2 = buf_set_byte(b, 4288, 83) + buf_set_byte(b, 4289, 82) + buf_set_byte(b, 4290, 67) + buf_set_byte(b, 4291, 95) + buf_set_byte(b, 4292, 80) + buf_set_byte(b, 4293, 85) + buf_set_byte(b, 4294, 82) + buf_set_byte(b, 4295, 69) + buf_set_byte(b, 4296, 95) + buf_set_byte(b, 4297, 71) + buf_set_byte(b, 4298, 83) + buf_set_byte(b, 4299, 95) + buf_set_byte(b, 4300, 80) + buf_set_byte(b, 4301, 79) + buf_set_byte(b, 4302, 76) + buf_set_byte(b, 4303, 73) + buf_set_byte(b, 4304, 67) + buf_set_byte(b, 4305, 89) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 77) + buf_set_byte(b, 4308, 65) + buf_set_byte(b, 4309, 83) + buf_set_byte(b, 4310, 84) + buf_set_byte(b, 4311, 69) + buf_set_byte(b, 4312, 82) + buf_set_byte(b, 4313, 95) + buf_set_byte(b, 4314, 71) + buf_set_byte(b, 4315, 65) + buf_set_byte(b, 4316, 84) + buf_set_byte(b, 4317, 69) + buf_set_byte(b, 4318, 61) + buf_set_byte(b, 4319, 70) + buf_set_byte(b, 4320, 65) + buf_set_byte(b, 4321, 73) + buf_set_byte(b, 4322, 76) + buf_set_byte(b, 4323, 32) + buf_set_byte(b, 4324, 69) + buf_set_byte(b, 4325, 82) + buf_set_byte(b, 4326, 82) + buf_set_byte(b, 4327, 95) + buf_set_byte(b, 4328, 77) + buf_set_byte(b, 4329, 65) + buf_set_byte(b, 4330, 83) + buf_set_byte(b, 4331, 75) + buf_set_byte(b, 4332, 95) + buf_set_byte(b, 4333, 73) + buf_set_byte(b, 4334, 78) + buf_set_byte(b, 4335, 67) + buf_set_byte(b, 4336, 79) + buf_set_byte(b, 4337, 77) + buf_set_byte(b, 4338, 80) + buf_set_byte(b, 4339, 76) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 84) + buf_set_byte(b, 4342, 69) + buf_set_byte(b, 4343, 10) in
  let _s_e3 = buf_set_byte(b, 4352, 83) + buf_set_byte(b, 4353, 82) + buf_set_byte(b, 4354, 67) + buf_set_byte(b, 4355, 95) + buf_set_byte(b, 4356, 80) + buf_set_byte(b, 4357, 85) + buf_set_byte(b, 4358, 82) + buf_set_byte(b, 4359, 69) + buf_set_byte(b, 4360, 95) + buf_set_byte(b, 4361, 71) + buf_set_byte(b, 4362, 83) + buf_set_byte(b, 4363, 95) + buf_set_byte(b, 4364, 80) + buf_set_byte(b, 4365, 79) + buf_set_byte(b, 4366, 76) + buf_set_byte(b, 4367, 73) + buf_set_byte(b, 4368, 67) + buf_set_byte(b, 4369, 89) + buf_set_byte(b, 4370, 95) + buf_set_byte(b, 4371, 77) + buf_set_byte(b, 4372, 65) + buf_set_byte(b, 4373, 83) + buf_set_byte(b, 4374, 84) + buf_set_byte(b, 4375, 69) + buf_set_byte(b, 4376, 82) + buf_set_byte(b, 4377, 95) + buf_set_byte(b, 4378, 71) + buf_set_byte(b, 4379, 65) + buf_set_byte(b, 4380, 84) + buf_set_byte(b, 4381, 69) + buf_set_byte(b, 4382, 61) + buf_set_byte(b, 4383, 70) + buf_set_byte(b, 4384, 65) + buf_set_byte(b, 4385, 73) + buf_set_byte(b, 4386, 76) + buf_set_byte(b, 4387, 32) + buf_set_byte(b, 4388, 69) + buf_set_byte(b, 4389, 82) + buf_set_byte(b, 4390, 82) + buf_set_byte(b, 4391, 95) + buf_set_byte(b, 4392, 67) + buf_set_byte(b, 4393, 79) + buf_set_byte(b, 4394, 85) + buf_set_byte(b, 4395, 78) + buf_set_byte(b, 4396, 84) + buf_set_byte(b, 4397, 95) + buf_set_byte(b, 4398, 77) + buf_set_byte(b, 4399, 73) + buf_set_byte(b, 4400, 83) + buf_set_byte(b, 4401, 77) + buf_set_byte(b, 4402, 65) + buf_set_byte(b, 4403, 84) + buf_set_byte(b, 4404, 67) + buf_set_byte(b, 4405, 72) + buf_set_byte(b, 4406, 10) in
  let _s_e4 = buf_set_byte(b, 4416, 83) + buf_set_byte(b, 4417, 82) + buf_set_byte(b, 4418, 67) + buf_set_byte(b, 4419, 95) + buf_set_byte(b, 4420, 80) + buf_set_byte(b, 4421, 85) + buf_set_byte(b, 4422, 82) + buf_set_byte(b, 4423, 69) + buf_set_byte(b, 4424, 95) + buf_set_byte(b, 4425, 71) + buf_set_byte(b, 4426, 83) + buf_set_byte(b, 4427, 95) + buf_set_byte(b, 4428, 80) + buf_set_byte(b, 4429, 79) + buf_set_byte(b, 4430, 76) + buf_set_byte(b, 4431, 73) + buf_set_byte(b, 4432, 67) + buf_set_byte(b, 4433, 89) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 77) + buf_set_byte(b, 4436, 65) + buf_set_byte(b, 4437, 83) + buf_set_byte(b, 4438, 84) + buf_set_byte(b, 4439, 69) + buf_set_byte(b, 4440, 82) + buf_set_byte(b, 4441, 95) + buf_set_byte(b, 4442, 71) + buf_set_byte(b, 4443, 65) + buf_set_byte(b, 4444, 84) + buf_set_byte(b, 4445, 69) + buf_set_byte(b, 4446, 61) + buf_set_byte(b, 4447, 70) + buf_set_byte(b, 4448, 65) + buf_set_byte(b, 4449, 73) + buf_set_byte(b, 4450, 76) + buf_set_byte(b, 4451, 32) + buf_set_byte(b, 4452, 69) + buf_set_byte(b, 4453, 82) + buf_set_byte(b, 4454, 82) + buf_set_byte(b, 4455, 95) + buf_set_byte(b, 4456, 68) + buf_set_byte(b, 4457, 85) + buf_set_byte(b, 4458, 80) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 69) + buf_set_byte(b, 4461, 76) + buf_set_byte(b, 4462, 70) + buf_set_byte(b, 4463, 95) + buf_set_byte(b, 4464, 83) + buf_set_byte(b, 4465, 72) + buf_set_byte(b, 4466, 65) + buf_set_byte(b, 4467, 10) in
  let _s_e5 = buf_set_byte(b, 4472, 83) + buf_set_byte(b, 4473, 82) + buf_set_byte(b, 4474, 67) + buf_set_byte(b, 4475, 95) + buf_set_byte(b, 4476, 80) + buf_set_byte(b, 4477, 85) + buf_set_byte(b, 4478, 82) + buf_set_byte(b, 4479, 69) + buf_set_byte(b, 4480, 95) + buf_set_byte(b, 4481, 71) + buf_set_byte(b, 4482, 83) + buf_set_byte(b, 4483, 95) + buf_set_byte(b, 4484, 80) + buf_set_byte(b, 4485, 79) + buf_set_byte(b, 4486, 76) + buf_set_byte(b, 4487, 73) + buf_set_byte(b, 4488, 67) + buf_set_byte(b, 4489, 89) + buf_set_byte(b, 4490, 95) + buf_set_byte(b, 4491, 77) + buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 83) + buf_set_byte(b, 4494, 84) + buf_set_byte(b, 4495, 69) + buf_set_byte(b, 4496, 82) + buf_set_byte(b, 4497, 95) + buf_set_byte(b, 4498, 71) + buf_set_byte(b, 4499, 65) + buf_set_byte(b, 4500, 84) + buf_set_byte(b, 4501, 69) + buf_set_byte(b, 4502, 61) + buf_set_byte(b, 4503, 70) + buf_set_byte(b, 4504, 65) + buf_set_byte(b, 4505, 73) + buf_set_byte(b, 4506, 76) + buf_set_byte(b, 4507, 32) + buf_set_byte(b, 4508, 69) + buf_set_byte(b, 4509, 82) + buf_set_byte(b, 4510, 82) + buf_set_byte(b, 4511, 95) + buf_set_byte(b, 4512, 83) + buf_set_byte(b, 4513, 72) + buf_set_byte(b, 4514, 65) + buf_set_byte(b, 4515, 50) + buf_set_byte(b, 4516, 53) + buf_set_byte(b, 4517, 54) + buf_set_byte(b, 4518, 83) + buf_set_byte(b, 4519, 85) + buf_set_byte(b, 4520, 77) + buf_set_byte(b, 4521, 83) + buf_set_byte(b, 4522, 10) in
  let _s_arg = buf_set_byte(b, 4528, 69) + buf_set_byte(b, 4529, 82) + buf_set_byte(b, 4530, 82) + buf_set_byte(b, 4531, 95) + buf_set_byte(b, 4532, 73) + buf_set_byte(b, 4533, 78) + buf_set_byte(b, 4534, 86) + buf_set_byte(b, 4535, 65) + buf_set_byte(b, 4536, 76) + buf_set_byte(b, 4537, 73) + buf_set_byte(b, 4538, 68) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 65) + buf_set_byte(b, 4541, 82) + buf_set_byte(b, 4542, 71) + buf_set_byte(b, 4543, 10) in
  let _s_fst = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 101) + buf_set_byte(b, 4564, 108) + buf_set_byte(b, 4565, 102) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 101) + buf_set_byte(b, 4568, 115) + buf_set_byte(b, 4569, 116) + buf_set_byte(b, 4570, 0) in
  let _s_fgate = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 103) + buf_set_byte(b, 4579, 97) + buf_set_byte(b, 4580, 116) + buf_set_byte(b, 4581, 101) + buf_set_byte(b, 4582, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn spm_gate(mask:int, passed:int, total:int, uniq:int, sums_ok:int) -> int =
  total != 6 ? 1 :
  (mask != 63 ? 2 :
  (passed != 6 ? 3 :
  (uniq != 6 ? 4 :
  (sums_ok != 1 ? 5 : 0))));

fn spm_selftest() -> int =
  (spm_gate(63, 6, 6, 6, 1) == 0 ? 1 : 0) +
  (spm_gate(63, 6, 5, 6, 1) == 1 ? 1 : 0) +
  (spm_gate(63, 6, 7, 6, 1) == 1 ? 1 : 0) +
  (spm_gate(63, 6, 0, 6, 1) == 1 ? 1 : 0) +
  (spm_gate(62, 6, 6, 6, 1) == 2 ? 1 : 0) +
  (spm_gate(31, 5, 6, 6, 1) == 2 ? 1 : 0) +
  (spm_gate(0, 0, 6, 6, 1) == 2 ? 1 : 0) +
  (spm_gate(64, 6, 6, 6, 1) == 2 ? 1 : 0) +
  (spm_gate(63, 5, 6, 6, 1) == 3 ? 1 : 0) +
  (spm_gate(63, 7, 6, 6, 1) == 3 ? 1 : 0) +
  (spm_gate(63, 6, 6, 5, 1) == 4 ? 1 : 0) +
  (spm_gate(63, 6, 6, 0, 1) == 4 ? 1 : 0) +
  (spm_gate(63, 6, 6, 6, 0) == 5 ? 1 : 0) +
  (spm_gate(0, 0, 5, 0, 0) == 1 ? 1 : 0);

effect(write)
fn run_spm(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4528, 16, 2)
    : (let rc = spm_gate(a2, a3, a4, a5, a6) in
      rc == 0 ? emit_str(b, 4160, 61, 0) :
      (rc == 1 ? emit_str(b, 4232, 50, 1) :
      (rc == 2 ? emit_str(b, 4288, 56, 1) :
      (rc == 3 ? emit_str(b, 4352, 55, 1) :
      (rc == 4 ? emit_str(b, 4416, 52, 1) :
      emit_str(b, 4472, 51, 1))))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4528, 16, 2) : (
    eq_arg(b, 1, 4560) == 1
      ? (spm_selftest() == 14 ? emit_str(b, 4096, 60, 0) : 1)
      : (eq_arg(b, 1, 4576) == 1 && ac == 7
        ? run_spm(b)
        : emit_str(b, 4528, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
