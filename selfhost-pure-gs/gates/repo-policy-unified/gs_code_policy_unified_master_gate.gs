// Pure-GS zero-libc unified policy master gate aggregating all 5 gs-code policy/gate suites (16 ELFs)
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 67) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 68) + buf_set_byte(b, 4102, 69) + buf_set_byte(b, 4103, 95) + buf_set_byte(b, 4104, 80) + buf_set_byte(b, 4105, 79) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 73) + buf_set_byte(b, 4108, 67) + buf_set_byte(b, 4109, 89) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 85) + buf_set_byte(b, 4112, 78) + buf_set_byte(b, 4113, 73) + buf_set_byte(b, 4114, 70) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 69) + buf_set_byte(b, 4117, 68) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 77) + buf_set_byte(b, 4120, 65) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 84) + buf_set_byte(b, 4123, 69) + buf_set_byte(b, 4124, 82) + buf_set_byte(b, 4125, 95) + buf_set_byte(b, 4126, 71) + buf_set_byte(b, 4127, 65) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 95) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 69) + buf_set_byte(b, 4133, 76) + buf_set_byte(b, 4134, 70) + buf_set_byte(b, 4135, 84) + buf_set_byte(b, 4136, 69) + buf_set_byte(b, 4137, 83) + buf_set_byte(b, 4138, 84) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 80) + buf_set_byte(b, 4141, 65) + buf_set_byte(b, 4142, 83) + buf_set_byte(b, 4143, 83) + buf_set_byte(b, 4144, 32) + buf_set_byte(b, 4145, 112) + buf_set_byte(b, 4146, 97) + buf_set_byte(b, 4147, 115) + buf_set_byte(b, 4148, 115) + buf_set_byte(b, 4149, 61) + buf_set_byte(b, 4150, 49) + buf_set_byte(b, 4151, 50) + buf_set_byte(b, 4152, 32) + buf_set_byte(b, 4153, 102) + buf_set_byte(b, 4154, 97) + buf_set_byte(b, 4155, 105) + buf_set_byte(b, 4156, 108) + buf_set_byte(b, 4157, 61) + buf_set_byte(b, 4158, 48) + buf_set_byte(b, 4159, 10) in
  let _s_ok = buf_set_byte(b, 4176, 71) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 95) + buf_set_byte(b, 4179, 67) + buf_set_byte(b, 4180, 79) + buf_set_byte(b, 4181, 68) + buf_set_byte(b, 4182, 69) + buf_set_byte(b, 4183, 95) + buf_set_byte(b, 4184, 80) + buf_set_byte(b, 4185, 79) + buf_set_byte(b, 4186, 76) + buf_set_byte(b, 4187, 73) + buf_set_byte(b, 4188, 67) + buf_set_byte(b, 4189, 89) + buf_set_byte(b, 4190, 95) + buf_set_byte(b, 4191, 85) + buf_set_byte(b, 4192, 78) + buf_set_byte(b, 4193, 73) + buf_set_byte(b, 4194, 70) + buf_set_byte(b, 4195, 73) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 68) + buf_set_byte(b, 4198, 95) + buf_set_byte(b, 4199, 77) + buf_set_byte(b, 4200, 65) + buf_set_byte(b, 4201, 83) + buf_set_byte(b, 4202, 84) + buf_set_byte(b, 4203, 69) + buf_set_byte(b, 4204, 82) + buf_set_byte(b, 4205, 95) + buf_set_byte(b, 4206, 71) + buf_set_byte(b, 4207, 65) + buf_set_byte(b, 4208, 84) + buf_set_byte(b, 4209, 69) + buf_set_byte(b, 4210, 61) + buf_set_byte(b, 4211, 80) + buf_set_byte(b, 4212, 65) + buf_set_byte(b, 4213, 83) + buf_set_byte(b, 4214, 83) + buf_set_byte(b, 4215, 32) + buf_set_byte(b, 4216, 115) + buf_set_byte(b, 4217, 117) + buf_set_byte(b, 4218, 105) + buf_set_byte(b, 4219, 116) + buf_set_byte(b, 4220, 101) + buf_set_byte(b, 4221, 115) + buf_set_byte(b, 4222, 61) + buf_set_byte(b, 4223, 53) + buf_set_byte(b, 4224, 32) + buf_set_byte(b, 4225, 109) + buf_set_byte(b, 4226, 97) + buf_set_byte(b, 4227, 115) + buf_set_byte(b, 4228, 107) + buf_set_byte(b, 4229, 61) + buf_set_byte(b, 4230, 51) + buf_set_byte(b, 4231, 49) + buf_set_byte(b, 4232, 32) + buf_set_byte(b, 4233, 117) + buf_set_byte(b, 4234, 110) + buf_set_byte(b, 4235, 105) + buf_set_byte(b, 4236, 113) + buf_set_byte(b, 4237, 61) + buf_set_byte(b, 4238, 49) + buf_set_byte(b, 4239, 54) + buf_set_byte(b, 4240, 10) in
  let _s_e1 = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 67) + buf_set_byte(b, 4260, 79) + buf_set_byte(b, 4261, 68) + buf_set_byte(b, 4262, 69) + buf_set_byte(b, 4263, 95) + buf_set_byte(b, 4264, 80) + buf_set_byte(b, 4265, 79) + buf_set_byte(b, 4266, 76) + buf_set_byte(b, 4267, 73) + buf_set_byte(b, 4268, 67) + buf_set_byte(b, 4269, 89) + buf_set_byte(b, 4270, 95) + buf_set_byte(b, 4271, 85) + buf_set_byte(b, 4272, 78) + buf_set_byte(b, 4273, 73) + buf_set_byte(b, 4274, 70) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 69) + buf_set_byte(b, 4277, 68) + buf_set_byte(b, 4278, 95) + buf_set_byte(b, 4279, 77) + buf_set_byte(b, 4280, 65) + buf_set_byte(b, 4281, 83) + buf_set_byte(b, 4282, 84) + buf_set_byte(b, 4283, 69) + buf_set_byte(b, 4284, 82) + buf_set_byte(b, 4285, 95) + buf_set_byte(b, 4286, 71) + buf_set_byte(b, 4287, 65) + buf_set_byte(b, 4288, 84) + buf_set_byte(b, 4289, 69) + buf_set_byte(b, 4290, 61) + buf_set_byte(b, 4291, 70) + buf_set_byte(b, 4292, 65) + buf_set_byte(b, 4293, 73) + buf_set_byte(b, 4294, 76) + buf_set_byte(b, 4295, 32) + buf_set_byte(b, 4296, 114) + buf_set_byte(b, 4297, 101) + buf_set_byte(b, 4298, 97) + buf_set_byte(b, 4299, 115) + buf_set_byte(b, 4300, 111) + buf_set_byte(b, 4301, 110) + buf_set_byte(b, 4302, 61) + buf_set_byte(b, 4303, 116) + buf_set_byte(b, 4304, 111) + buf_set_byte(b, 4305, 116) + buf_set_byte(b, 4306, 97) + buf_set_byte(b, 4307, 108) + buf_set_byte(b, 4308, 95) + buf_set_byte(b, 4309, 109) + buf_set_byte(b, 4310, 105) + buf_set_byte(b, 4311, 115) + buf_set_byte(b, 4312, 109) + buf_set_byte(b, 4313, 97) + buf_set_byte(b, 4314, 116) + buf_set_byte(b, 4315, 99) + buf_set_byte(b, 4316, 104) + buf_set_byte(b, 4317, 10) in
  let _s_e2 = buf_set_byte(b, 4320, 71) + buf_set_byte(b, 4321, 83) + buf_set_byte(b, 4322, 95) + buf_set_byte(b, 4323, 67) + buf_set_byte(b, 4324, 79) + buf_set_byte(b, 4325, 68) + buf_set_byte(b, 4326, 69) + buf_set_byte(b, 4327, 95) + buf_set_byte(b, 4328, 80) + buf_set_byte(b, 4329, 79) + buf_set_byte(b, 4330, 76) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 67) + buf_set_byte(b, 4333, 89) + buf_set_byte(b, 4334, 95) + buf_set_byte(b, 4335, 85) + buf_set_byte(b, 4336, 78) + buf_set_byte(b, 4337, 73) + buf_set_byte(b, 4338, 70) + buf_set_byte(b, 4339, 73) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 68) + buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 77) + buf_set_byte(b, 4344, 65) + buf_set_byte(b, 4345, 83) + buf_set_byte(b, 4346, 84) + buf_set_byte(b, 4347, 69) + buf_set_byte(b, 4348, 82) + buf_set_byte(b, 4349, 95) + buf_set_byte(b, 4350, 71) + buf_set_byte(b, 4351, 65) + buf_set_byte(b, 4352, 84) + buf_set_byte(b, 4353, 69) + buf_set_byte(b, 4354, 61) + buf_set_byte(b, 4355, 70) + buf_set_byte(b, 4356, 65) + buf_set_byte(b, 4357, 73) + buf_set_byte(b, 4358, 76) + buf_set_byte(b, 4359, 32) + buf_set_byte(b, 4360, 114) + buf_set_byte(b, 4361, 101) + buf_set_byte(b, 4362, 97) + buf_set_byte(b, 4363, 115) + buf_set_byte(b, 4364, 111) + buf_set_byte(b, 4365, 110) + buf_set_byte(b, 4366, 61) + buf_set_byte(b, 4367, 109) + buf_set_byte(b, 4368, 97) + buf_set_byte(b, 4369, 115) + buf_set_byte(b, 4370, 107) + buf_set_byte(b, 4371, 95) + buf_set_byte(b, 4372, 109) + buf_set_byte(b, 4373, 105) + buf_set_byte(b, 4374, 115) + buf_set_byte(b, 4375, 109) + buf_set_byte(b, 4376, 97) + buf_set_byte(b, 4377, 116) + buf_set_byte(b, 4378, 99) + buf_set_byte(b, 4379, 104) + buf_set_byte(b, 4380, 10) in
  let _s_e3 = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 67) + buf_set_byte(b, 4388, 79) + buf_set_byte(b, 4389, 68) + buf_set_byte(b, 4390, 69) + buf_set_byte(b, 4391, 95) + buf_set_byte(b, 4392, 80) + buf_set_byte(b, 4393, 79) + buf_set_byte(b, 4394, 76) + buf_set_byte(b, 4395, 73) + buf_set_byte(b, 4396, 67) + buf_set_byte(b, 4397, 89) + buf_set_byte(b, 4398, 95) + buf_set_byte(b, 4399, 85) + buf_set_byte(b, 4400, 78) + buf_set_byte(b, 4401, 73) + buf_set_byte(b, 4402, 70) + buf_set_byte(b, 4403, 73) + buf_set_byte(b, 4404, 69) + buf_set_byte(b, 4405, 68) + buf_set_byte(b, 4406, 95) + buf_set_byte(b, 4407, 77) + buf_set_byte(b, 4408, 65) + buf_set_byte(b, 4409, 83) + buf_set_byte(b, 4410, 84) + buf_set_byte(b, 4411, 69) + buf_set_byte(b, 4412, 82) + buf_set_byte(b, 4413, 95) + buf_set_byte(b, 4414, 71) + buf_set_byte(b, 4415, 65) + buf_set_byte(b, 4416, 84) + buf_set_byte(b, 4417, 69) + buf_set_byte(b, 4418, 61) + buf_set_byte(b, 4419, 70) + buf_set_byte(b, 4420, 65) + buf_set_byte(b, 4421, 73) + buf_set_byte(b, 4422, 76) + buf_set_byte(b, 4423, 32) + buf_set_byte(b, 4424, 114) + buf_set_byte(b, 4425, 101) + buf_set_byte(b, 4426, 97) + buf_set_byte(b, 4427, 115) + buf_set_byte(b, 4428, 111) + buf_set_byte(b, 4429, 110) + buf_set_byte(b, 4430, 61) + buf_set_byte(b, 4431, 112) + buf_set_byte(b, 4432, 97) + buf_set_byte(b, 4433, 115) + buf_set_byte(b, 4434, 115) + buf_set_byte(b, 4435, 101) + buf_set_byte(b, 4436, 100) + buf_set_byte(b, 4437, 95) + buf_set_byte(b, 4438, 109) + buf_set_byte(b, 4439, 105) + buf_set_byte(b, 4440, 115) + buf_set_byte(b, 4441, 109) + buf_set_byte(b, 4442, 97) + buf_set_byte(b, 4443, 116) + buf_set_byte(b, 4444, 99) + buf_set_byte(b, 4445, 104) + buf_set_byte(b, 4446, 10) in
  let _s_e4 = buf_set_byte(b, 4448, 71) + buf_set_byte(b, 4449, 83) + buf_set_byte(b, 4450, 95) + buf_set_byte(b, 4451, 67) + buf_set_byte(b, 4452, 79) + buf_set_byte(b, 4453, 68) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 95) + buf_set_byte(b, 4456, 80) + buf_set_byte(b, 4457, 79) + buf_set_byte(b, 4458, 76) + buf_set_byte(b, 4459, 73) + buf_set_byte(b, 4460, 67) + buf_set_byte(b, 4461, 89) + buf_set_byte(b, 4462, 95) + buf_set_byte(b, 4463, 85) + buf_set_byte(b, 4464, 78) + buf_set_byte(b, 4465, 73) + buf_set_byte(b, 4466, 70) + buf_set_byte(b, 4467, 73) + buf_set_byte(b, 4468, 69) + buf_set_byte(b, 4469, 68) + buf_set_byte(b, 4470, 95) + buf_set_byte(b, 4471, 77) + buf_set_byte(b, 4472, 65) + buf_set_byte(b, 4473, 83) + buf_set_byte(b, 4474, 84) + buf_set_byte(b, 4475, 69) + buf_set_byte(b, 4476, 82) + buf_set_byte(b, 4477, 95) + buf_set_byte(b, 4478, 71) + buf_set_byte(b, 4479, 65) + buf_set_byte(b, 4480, 84) + buf_set_byte(b, 4481, 69) + buf_set_byte(b, 4482, 61) + buf_set_byte(b, 4483, 70) + buf_set_byte(b, 4484, 65) + buf_set_byte(b, 4485, 73) + buf_set_byte(b, 4486, 76) + buf_set_byte(b, 4487, 32) + buf_set_byte(b, 4488, 114) + buf_set_byte(b, 4489, 101) + buf_set_byte(b, 4490, 97) + buf_set_byte(b, 4491, 115) + buf_set_byte(b, 4492, 111) + buf_set_byte(b, 4493, 110) + buf_set_byte(b, 4494, 61) + buf_set_byte(b, 4495, 117) + buf_set_byte(b, 4496, 110) + buf_set_byte(b, 4497, 105) + buf_set_byte(b, 4498, 113) + buf_set_byte(b, 4499, 95) + buf_set_byte(b, 4500, 109) + buf_set_byte(b, 4501, 105) + buf_set_byte(b, 4502, 115) + buf_set_byte(b, 4503, 109) + buf_set_byte(b, 4504, 97) + buf_set_byte(b, 4505, 116) + buf_set_byte(b, 4506, 99) + buf_set_byte(b, 4507, 104) + buf_set_byte(b, 4508, 10) in
  let _s_e5 = buf_set_byte(b, 4512, 71) + buf_set_byte(b, 4513, 83) + buf_set_byte(b, 4514, 95) + buf_set_byte(b, 4515, 67) + buf_set_byte(b, 4516, 79) + buf_set_byte(b, 4517, 68) + buf_set_byte(b, 4518, 69) + buf_set_byte(b, 4519, 95) + buf_set_byte(b, 4520, 80) + buf_set_byte(b, 4521, 79) + buf_set_byte(b, 4522, 76) + buf_set_byte(b, 4523, 73) + buf_set_byte(b, 4524, 67) + buf_set_byte(b, 4525, 89) + buf_set_byte(b, 4526, 95) + buf_set_byte(b, 4527, 85) + buf_set_byte(b, 4528, 78) + buf_set_byte(b, 4529, 73) + buf_set_byte(b, 4530, 70) + buf_set_byte(b, 4531, 73) + buf_set_byte(b, 4532, 69) + buf_set_byte(b, 4533, 68) + buf_set_byte(b, 4534, 95) + buf_set_byte(b, 4535, 77) + buf_set_byte(b, 4536, 65) + buf_set_byte(b, 4537, 83) + buf_set_byte(b, 4538, 84) + buf_set_byte(b, 4539, 69) + buf_set_byte(b, 4540, 82) + buf_set_byte(b, 4541, 95) + buf_set_byte(b, 4542, 71) + buf_set_byte(b, 4543, 65) + buf_set_byte(b, 4544, 84) + buf_set_byte(b, 4545, 69) + buf_set_byte(b, 4546, 61) + buf_set_byte(b, 4547, 70) + buf_set_byte(b, 4548, 65) + buf_set_byte(b, 4549, 73) + buf_set_byte(b, 4550, 76) + buf_set_byte(b, 4551, 32) + buf_set_byte(b, 4552, 114) + buf_set_byte(b, 4553, 101) + buf_set_byte(b, 4554, 97) + buf_set_byte(b, 4555, 115) + buf_set_byte(b, 4556, 111) + buf_set_byte(b, 4557, 110) + buf_set_byte(b, 4558, 61) + buf_set_byte(b, 4559, 115) + buf_set_byte(b, 4560, 117) + buf_set_byte(b, 4561, 109) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 95) + buf_set_byte(b, 4564, 102) + buf_set_byte(b, 4565, 97) + buf_set_byte(b, 4566, 105) + buf_set_byte(b, 4567, 108) + buf_set_byte(b, 4568, 101) + buf_set_byte(b, 4569, 100) + buf_set_byte(b, 4570, 10) in
  let _s_arg = buf_set_byte(b, 4576, 69) + buf_set_byte(b, 4577, 82) + buf_set_byte(b, 4578, 82) + buf_set_byte(b, 4579, 95) + buf_set_byte(b, 4580, 66) + buf_set_byte(b, 4581, 65) + buf_set_byte(b, 4582, 68) + buf_set_byte(b, 4583, 95) + buf_set_byte(b, 4584, 65) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 71) + buf_set_byte(b, 4587, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fgate = buf_set_byte(b, 4632, 45) + buf_set_byte(b, 4633, 45) + buf_set_byte(b, 4634, 103) + buf_set_byte(b, 4635, 97) + buf_set_byte(b, 4636, 116) + buf_set_byte(b, 4637, 101) + buf_set_byte(b, 4638, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

fn rpu_gate(mask:int, passed:int, total:int, uniq:int, sums_ok:int) -> int =
  total != 5 ? 1 :
  (mask != 31 ? 2 :
  (passed != 5 ? 3 :
  (uniq != 16 ? 4 :
  (sums_ok != 1 ? 5 : 0))));

fn rpu_selftest() -> int =
  (rpu_gate(31, 5, 5, 16, 1) == 0 ? 1 : 0) +
  (rpu_gate(31, 5, 4, 16, 1) == 1 ? 1 : 0) +
  (rpu_gate(31, 5, 6, 16, 1) == 1 ? 1 : 0) +
  (rpu_gate(30, 5, 5, 16, 1) == 2 ? 1 : 0) +
  (rpu_gate(15, 4, 5, 16, 1) == 2 ? 1 : 0) +
  (rpu_gate(32, 5, 5, 16, 1) == 2 ? 1 : 0) +
  (rpu_gate(31, 4, 5, 16, 1) == 3 ? 1 : 0) +
  (rpu_gate(31, 6, 5, 16, 1) == 3 ? 1 : 0) +
  (rpu_gate(31, 5, 5, 15, 1) == 4 ? 1 : 0) +
  (rpu_gate(31, 5, 5, 0, 1) == 4 ? 1 : 0) +
  (rpu_gate(31, 5, 5, 16, 0) == 5 ? 1 : 0) +
  (rpu_gate(0, 0, 4, 0, 0) == 1 ? 1 : 0);

effect(write)
fn run_rpu(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4576, 12, 2)
    : (let rc = rpu_gate(a2, a3, a4, a5, a6) in
      rc == 0 ? emit_str(b, 4176, 65, 0) :
      (rc == 1 ? emit_str(b, 4256, 62, 1) :
      (rc == 2 ? emit_str(b, 4320, 61, 1) :
      (rc == 3 ? emit_str(b, 4384, 63, 1) :
      (rc == 4 ? emit_str(b, 4448, 61, 1) :
      emit_str(b, 4512, 59, 1))))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4576, 12, 2) : (
    eq_arg(b, 1, 4608) == 1
      ? (rpu_selftest() == 12 ? emit_str(b, 4096, 64, 0) : 1)
      : (eq_arg(b, 1, 4632) == 1 && ac == 7
        ? run_rpu(b)
        : emit_str(b, 4576, 12, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
