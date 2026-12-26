// Pure-GS zero-libc master gate aggregating all 4 examples/ & selfhost-pure-gs/ policy cores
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
  let _s_st = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 88) + buf_set_byte(b, 4098, 65) + buf_set_byte(b, 4099, 77) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 76) + buf_set_byte(b, 4102, 69) + buf_set_byte(b, 4103, 83) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 83) + buf_set_byte(b, 4106, 69) + buf_set_byte(b, 4107, 76) + buf_set_byte(b, 4108, 70) + buf_set_byte(b, 4109, 72) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 83) + buf_set_byte(b, 4112, 84) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 80) + buf_set_byte(b, 4115, 79) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 73) + buf_set_byte(b, 4118, 67) + buf_set_byte(b, 4119, 89) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 77) + buf_set_byte(b, 4122, 65) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 82) + buf_set_byte(b, 4127, 95) + buf_set_byte(b, 4128, 71) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 84) + buf_set_byte(b, 4131, 69) + buf_set_byte(b, 4132, 95) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 69) + buf_set_byte(b, 4135, 76) + buf_set_byte(b, 4136, 70) + buf_set_byte(b, 4137, 84) + buf_set_byte(b, 4138, 69) + buf_set_byte(b, 4139, 83) + buf_set_byte(b, 4140, 84) + buf_set_byte(b, 4141, 61) + buf_set_byte(b, 4142, 80) + buf_set_byte(b, 4143, 65) + buf_set_byte(b, 4144, 83) + buf_set_byte(b, 4145, 83) + buf_set_byte(b, 4146, 32) + buf_set_byte(b, 4147, 112) + buf_set_byte(b, 4148, 97) + buf_set_byte(b, 4149, 115) + buf_set_byte(b, 4150, 115) + buf_set_byte(b, 4151, 61) + buf_set_byte(b, 4152, 49) + buf_set_byte(b, 4153, 50) + buf_set_byte(b, 4154, 32) + buf_set_byte(b, 4155, 102) + buf_set_byte(b, 4156, 97) + buf_set_byte(b, 4157, 105) + buf_set_byte(b, 4158, 108) + buf_set_byte(b, 4159, 61) + buf_set_byte(b, 4160, 48) + buf_set_byte(b, 4161, 10) in
  let _s_ok = buf_set_byte(b, 4176, 69) + buf_set_byte(b, 4177, 88) + buf_set_byte(b, 4178, 65) + buf_set_byte(b, 4179, 77) + buf_set_byte(b, 4180, 80) + buf_set_byte(b, 4181, 76) + buf_set_byte(b, 4182, 69) + buf_set_byte(b, 4183, 83) + buf_set_byte(b, 4184, 95) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 69) + buf_set_byte(b, 4187, 76) + buf_set_byte(b, 4188, 70) + buf_set_byte(b, 4189, 72) + buf_set_byte(b, 4190, 79) + buf_set_byte(b, 4191, 83) + buf_set_byte(b, 4192, 84) + buf_set_byte(b, 4193, 95) + buf_set_byte(b, 4194, 80) + buf_set_byte(b, 4195, 79) + buf_set_byte(b, 4196, 76) + buf_set_byte(b, 4197, 73) + buf_set_byte(b, 4198, 67) + buf_set_byte(b, 4199, 89) + buf_set_byte(b, 4200, 95) + buf_set_byte(b, 4201, 77) + buf_set_byte(b, 4202, 65) + buf_set_byte(b, 4203, 83) + buf_set_byte(b, 4204, 84) + buf_set_byte(b, 4205, 69) + buf_set_byte(b, 4206, 82) + buf_set_byte(b, 4207, 95) + buf_set_byte(b, 4208, 71) + buf_set_byte(b, 4209, 65) + buf_set_byte(b, 4210, 84) + buf_set_byte(b, 4211, 69) + buf_set_byte(b, 4212, 61) + buf_set_byte(b, 4213, 80) + buf_set_byte(b, 4214, 65) + buf_set_byte(b, 4215, 83) + buf_set_byte(b, 4216, 83) + buf_set_byte(b, 4217, 32) + buf_set_byte(b, 4218, 99) + buf_set_byte(b, 4219, 111) + buf_set_byte(b, 4220, 114) + buf_set_byte(b, 4221, 101) + buf_set_byte(b, 4222, 115) + buf_set_byte(b, 4223, 61) + buf_set_byte(b, 4224, 52) + buf_set_byte(b, 4225, 47) + buf_set_byte(b, 4226, 52) + buf_set_byte(b, 4227, 32) + buf_set_byte(b, 4228, 109) + buf_set_byte(b, 4229, 97) + buf_set_byte(b, 4230, 115) + buf_set_byte(b, 4231, 107) + buf_set_byte(b, 4232, 61) + buf_set_byte(b, 4233, 49) + buf_set_byte(b, 4234, 53) + buf_set_byte(b, 4235, 32) + buf_set_byte(b, 4236, 117) + buf_set_byte(b, 4237, 110) + buf_set_byte(b, 4238, 105) + buf_set_byte(b, 4239, 113) + buf_set_byte(b, 4240, 61) + buf_set_byte(b, 4241, 52) + buf_set_byte(b, 4242, 10) in
  let _s_e1 = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 88) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 77) + buf_set_byte(b, 4260, 80) + buf_set_byte(b, 4261, 76) + buf_set_byte(b, 4262, 69) + buf_set_byte(b, 4263, 83) + buf_set_byte(b, 4264, 95) + buf_set_byte(b, 4265, 83) + buf_set_byte(b, 4266, 69) + buf_set_byte(b, 4267, 76) + buf_set_byte(b, 4268, 70) + buf_set_byte(b, 4269, 72) + buf_set_byte(b, 4270, 79) + buf_set_byte(b, 4271, 83) + buf_set_byte(b, 4272, 84) + buf_set_byte(b, 4273, 95) + buf_set_byte(b, 4274, 80) + buf_set_byte(b, 4275, 79) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 73) + buf_set_byte(b, 4278, 67) + buf_set_byte(b, 4279, 89) + buf_set_byte(b, 4280, 95) + buf_set_byte(b, 4281, 77) + buf_set_byte(b, 4282, 65) + buf_set_byte(b, 4283, 83) + buf_set_byte(b, 4284, 84) + buf_set_byte(b, 4285, 69) + buf_set_byte(b, 4286, 82) + buf_set_byte(b, 4287, 95) + buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 65) + buf_set_byte(b, 4290, 84) + buf_set_byte(b, 4291, 69) + buf_set_byte(b, 4292, 61) + buf_set_byte(b, 4293, 70) + buf_set_byte(b, 4294, 65) + buf_set_byte(b, 4295, 73) + buf_set_byte(b, 4296, 76) + buf_set_byte(b, 4297, 32) + buf_set_byte(b, 4298, 114) + buf_set_byte(b, 4299, 101) + buf_set_byte(b, 4300, 97) + buf_set_byte(b, 4301, 115) + buf_set_byte(b, 4302, 111) + buf_set_byte(b, 4303, 110) + buf_set_byte(b, 4304, 61) + buf_set_byte(b, 4305, 66) + buf_set_byte(b, 4306, 65) + buf_set_byte(b, 4307, 68) + buf_set_byte(b, 4308, 95) + buf_set_byte(b, 4309, 84) + buf_set_byte(b, 4310, 79) + buf_set_byte(b, 4311, 84) + buf_set_byte(b, 4312, 65) + buf_set_byte(b, 4313, 76) + buf_set_byte(b, 4314, 10) in
  let _s_e2 = buf_set_byte(b, 4320, 69) + buf_set_byte(b, 4321, 88) + buf_set_byte(b, 4322, 65) + buf_set_byte(b, 4323, 77) + buf_set_byte(b, 4324, 80) + buf_set_byte(b, 4325, 76) + buf_set_byte(b, 4326, 69) + buf_set_byte(b, 4327, 83) + buf_set_byte(b, 4328, 95) + buf_set_byte(b, 4329, 83) + buf_set_byte(b, 4330, 69) + buf_set_byte(b, 4331, 76) + buf_set_byte(b, 4332, 70) + buf_set_byte(b, 4333, 72) + buf_set_byte(b, 4334, 79) + buf_set_byte(b, 4335, 83) + buf_set_byte(b, 4336, 84) + buf_set_byte(b, 4337, 95) + buf_set_byte(b, 4338, 80) + buf_set_byte(b, 4339, 79) + buf_set_byte(b, 4340, 76) + buf_set_byte(b, 4341, 73) + buf_set_byte(b, 4342, 67) + buf_set_byte(b, 4343, 89) + buf_set_byte(b, 4344, 95) + buf_set_byte(b, 4345, 77) + buf_set_byte(b, 4346, 65) + buf_set_byte(b, 4347, 83) + buf_set_byte(b, 4348, 84) + buf_set_byte(b, 4349, 69) + buf_set_byte(b, 4350, 82) + buf_set_byte(b, 4351, 95) + buf_set_byte(b, 4352, 71) + buf_set_byte(b, 4353, 65) + buf_set_byte(b, 4354, 84) + buf_set_byte(b, 4355, 69) + buf_set_byte(b, 4356, 61) + buf_set_byte(b, 4357, 70) + buf_set_byte(b, 4358, 65) + buf_set_byte(b, 4359, 73) + buf_set_byte(b, 4360, 76) + buf_set_byte(b, 4361, 32) + buf_set_byte(b, 4362, 114) + buf_set_byte(b, 4363, 101) + buf_set_byte(b, 4364, 97) + buf_set_byte(b, 4365, 115) + buf_set_byte(b, 4366, 111) + buf_set_byte(b, 4367, 110) + buf_set_byte(b, 4368, 61) + buf_set_byte(b, 4369, 77) + buf_set_byte(b, 4370, 73) + buf_set_byte(b, 4371, 83) + buf_set_byte(b, 4372, 83) + buf_set_byte(b, 4373, 73) + buf_set_byte(b, 4374, 78) + buf_set_byte(b, 4375, 71) + buf_set_byte(b, 4376, 95) + buf_set_byte(b, 4377, 66) + buf_set_byte(b, 4378, 73) + buf_set_byte(b, 4379, 84) + buf_set_byte(b, 4380, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 69) + buf_set_byte(b, 4385, 88) + buf_set_byte(b, 4386, 65) + buf_set_byte(b, 4387, 77) + buf_set_byte(b, 4388, 80) + buf_set_byte(b, 4389, 76) + buf_set_byte(b, 4390, 69) + buf_set_byte(b, 4391, 83) + buf_set_byte(b, 4392, 95) + buf_set_byte(b, 4393, 83) + buf_set_byte(b, 4394, 69) + buf_set_byte(b, 4395, 76) + buf_set_byte(b, 4396, 70) + buf_set_byte(b, 4397, 72) + buf_set_byte(b, 4398, 79) + buf_set_byte(b, 4399, 83) + buf_set_byte(b, 4400, 84) + buf_set_byte(b, 4401, 95) + buf_set_byte(b, 4402, 80) + buf_set_byte(b, 4403, 79) + buf_set_byte(b, 4404, 76) + buf_set_byte(b, 4405, 73) + buf_set_byte(b, 4406, 67) + buf_set_byte(b, 4407, 89) + buf_set_byte(b, 4408, 95) + buf_set_byte(b, 4409, 77) + buf_set_byte(b, 4410, 65) + buf_set_byte(b, 4411, 83) + buf_set_byte(b, 4412, 84) + buf_set_byte(b, 4413, 69) + buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 95) + buf_set_byte(b, 4416, 71) + buf_set_byte(b, 4417, 65) + buf_set_byte(b, 4418, 84) + buf_set_byte(b, 4419, 69) + buf_set_byte(b, 4420, 61) + buf_set_byte(b, 4421, 70) + buf_set_byte(b, 4422, 65) + buf_set_byte(b, 4423, 73) + buf_set_byte(b, 4424, 76) + buf_set_byte(b, 4425, 32) + buf_set_byte(b, 4426, 114) + buf_set_byte(b, 4427, 101) + buf_set_byte(b, 4428, 97) + buf_set_byte(b, 4429, 115) + buf_set_byte(b, 4430, 111) + buf_set_byte(b, 4431, 110) + buf_set_byte(b, 4432, 61) + buf_set_byte(b, 4433, 78) + buf_set_byte(b, 4434, 79) + buf_set_byte(b, 4435, 84) + buf_set_byte(b, 4436, 95) + buf_set_byte(b, 4437, 80) + buf_set_byte(b, 4438, 65) + buf_set_byte(b, 4439, 83) + buf_set_byte(b, 4440, 83) + buf_set_byte(b, 4441, 69) + buf_set_byte(b, 4442, 68) + buf_set_byte(b, 4443, 10) in
  let _s_e4 = buf_set_byte(b, 4448, 69) + buf_set_byte(b, 4449, 88) + buf_set_byte(b, 4450, 65) + buf_set_byte(b, 4451, 77) + buf_set_byte(b, 4452, 80) + buf_set_byte(b, 4453, 76) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 83) + buf_set_byte(b, 4456, 95) + buf_set_byte(b, 4457, 83) + buf_set_byte(b, 4458, 69) + buf_set_byte(b, 4459, 76) + buf_set_byte(b, 4460, 70) + buf_set_byte(b, 4461, 72) + buf_set_byte(b, 4462, 79) + buf_set_byte(b, 4463, 83) + buf_set_byte(b, 4464, 84) + buf_set_byte(b, 4465, 95) + buf_set_byte(b, 4466, 80) + buf_set_byte(b, 4467, 79) + buf_set_byte(b, 4468, 76) + buf_set_byte(b, 4469, 73) + buf_set_byte(b, 4470, 67) + buf_set_byte(b, 4471, 89) + buf_set_byte(b, 4472, 95) + buf_set_byte(b, 4473, 77) + buf_set_byte(b, 4474, 65) + buf_set_byte(b, 4475, 83) + buf_set_byte(b, 4476, 84) + buf_set_byte(b, 4477, 69) + buf_set_byte(b, 4478, 82) + buf_set_byte(b, 4479, 95) + buf_set_byte(b, 4480, 71) + buf_set_byte(b, 4481, 65) + buf_set_byte(b, 4482, 84) + buf_set_byte(b, 4483, 69) + buf_set_byte(b, 4484, 61) + buf_set_byte(b, 4485, 70) + buf_set_byte(b, 4486, 65) + buf_set_byte(b, 4487, 73) + buf_set_byte(b, 4488, 76) + buf_set_byte(b, 4489, 32) + buf_set_byte(b, 4490, 114) + buf_set_byte(b, 4491, 101) + buf_set_byte(b, 4492, 97) + buf_set_byte(b, 4493, 115) + buf_set_byte(b, 4494, 111) + buf_set_byte(b, 4495, 110) + buf_set_byte(b, 4496, 61) + buf_set_byte(b, 4497, 78) + buf_set_byte(b, 4498, 79) + buf_set_byte(b, 4499, 78) + buf_set_byte(b, 4500, 95) + buf_set_byte(b, 4501, 85) + buf_set_byte(b, 4502, 78) + buf_set_byte(b, 4503, 73) + buf_set_byte(b, 4504, 81) + buf_set_byte(b, 4505, 85) + buf_set_byte(b, 4506, 69) + buf_set_byte(b, 4507, 10) in
  let _s_e5 = buf_set_byte(b, 4512, 69) + buf_set_byte(b, 4513, 88) + buf_set_byte(b, 4514, 65) + buf_set_byte(b, 4515, 77) + buf_set_byte(b, 4516, 80) + buf_set_byte(b, 4517, 76) + buf_set_byte(b, 4518, 69) + buf_set_byte(b, 4519, 83) + buf_set_byte(b, 4520, 95) + buf_set_byte(b, 4521, 83) + buf_set_byte(b, 4522, 69) + buf_set_byte(b, 4523, 76) + buf_set_byte(b, 4524, 70) + buf_set_byte(b, 4525, 72) + buf_set_byte(b, 4526, 79) + buf_set_byte(b, 4527, 83) + buf_set_byte(b, 4528, 84) + buf_set_byte(b, 4529, 95) + buf_set_byte(b, 4530, 80) + buf_set_byte(b, 4531, 79) + buf_set_byte(b, 4532, 76) + buf_set_byte(b, 4533, 73) + buf_set_byte(b, 4534, 67) + buf_set_byte(b, 4535, 89) + buf_set_byte(b, 4536, 95) + buf_set_byte(b, 4537, 77) + buf_set_byte(b, 4538, 65) + buf_set_byte(b, 4539, 83) + buf_set_byte(b, 4540, 84) + buf_set_byte(b, 4541, 69) + buf_set_byte(b, 4542, 82) + buf_set_byte(b, 4543, 95) + buf_set_byte(b, 4544, 71) + buf_set_byte(b, 4545, 65) + buf_set_byte(b, 4546, 84) + buf_set_byte(b, 4547, 69) + buf_set_byte(b, 4548, 61) + buf_set_byte(b, 4549, 70) + buf_set_byte(b, 4550, 65) + buf_set_byte(b, 4551, 73) + buf_set_byte(b, 4552, 76) + buf_set_byte(b, 4553, 32) + buf_set_byte(b, 4554, 114) + buf_set_byte(b, 4555, 101) + buf_set_byte(b, 4556, 97) + buf_set_byte(b, 4557, 115) + buf_set_byte(b, 4558, 111) + buf_set_byte(b, 4559, 110) + buf_set_byte(b, 4560, 61) + buf_set_byte(b, 4561, 66) + buf_set_byte(b, 4562, 65) + buf_set_byte(b, 4563, 68) + buf_set_byte(b, 4564, 95) + buf_set_byte(b, 4565, 83) + buf_set_byte(b, 4566, 85) + buf_set_byte(b, 4567, 77) + buf_set_byte(b, 4568, 83) + buf_set_byte(b, 4569, 10) in
  let _s_arg = buf_set_byte(b, 4576, 69) + buf_set_byte(b, 4577, 82) + buf_set_byte(b, 4578, 82) + buf_set_byte(b, 4579, 79) + buf_set_byte(b, 4580, 82) + buf_set_byte(b, 4581, 58) + buf_set_byte(b, 4582, 66) + buf_set_byte(b, 4583, 65) + buf_set_byte(b, 4584, 68) + buf_set_byte(b, 4585, 95) + buf_set_byte(b, 4586, 65) + buf_set_byte(b, 4587, 82) + buf_set_byte(b, 4588, 71) + buf_set_byte(b, 4589, 83) + buf_set_byte(b, 4590, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fgate = buf_set_byte(b, 4632, 45) + buf_set_byte(b, 4633, 45) + buf_set_byte(b, 4634, 103) + buf_set_byte(b, 4635, 97) + buf_set_byte(b, 4636, 116) + buf_set_byte(b, 4637, 101) + buf_set_byte(b, 4638, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn esp_gate(mask:int, passed:int, total:int, uniq:int, sums_ok:int) -> int =
  total != 4 ? 1 :
  (mask != 15 ? 2 :
  (passed != 4 ? 3 :
  (uniq != 4 ? 4 :
  (sums_ok != 1 ? 5 : 0))));

fn esp_selftest() -> int =
  (esp_gate(15, 4, 4, 4, 1) == 0 ? 1 : 0) +
  (esp_gate(15, 4, 3, 4, 1) == 1 ? 1 : 0) +
  (esp_gate(15, 4, 5, 4, 1) == 1 ? 1 : 0) +
  (esp_gate(14, 4, 4, 4, 1) == 2 ? 1 : 0) +
  (esp_gate(7, 3, 4, 4, 1) == 2 ? 1 : 0) +
  (esp_gate(16, 4, 4, 4, 1) == 2 ? 1 : 0) +
  (esp_gate(15, 3, 4, 4, 1) == 3 ? 1 : 0) +
  (esp_gate(15, 5, 4, 4, 1) == 3 ? 1 : 0) +
  (esp_gate(15, 4, 4, 3, 1) == 4 ? 1 : 0) +
  (esp_gate(15, 4, 4, 0, 1) == 4 ? 1 : 0) +
  (esp_gate(15, 4, 4, 4, 0) == 5 ? 1 : 0) +
  (esp_gate(0, 0, 3, 0, 0) == 1 ? 1 : 0);

effect(write)
fn run_esp(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4576, 15, 2)
    : (let rc = esp_gate(a2, a3, a4, a5, a6) in
      rc == 0 ? emit_str(b, 4176, 67, 0) :
      (rc == 1 ? emit_str(b, 4256, 59, 1) :
      (rc == 2 ? emit_str(b, 4320, 61, 1) :
      (rc == 3 ? emit_str(b, 4384, 60, 1) :
      (rc == 4 ? emit_str(b, 4448, 60, 1) :
      emit_str(b, 4512, 58, 1))))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4576, 15, 2) : (
    eq_arg(b, 1, 4608) == 1
      ? (esp_selftest() == 12 ? emit_str(b, 4096, 66, 0) : 1)
      : (eq_arg(b, 1, 4632) == 1 && ac == 7
        ? run_esp(b)
        : emit_str(b, 4576, 15, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
