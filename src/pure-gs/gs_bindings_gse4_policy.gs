// Pure-GS zero-libc policy core for bindings/gse4/gse4_http_json_client.mjs and gse4_unix_sock_client.mjs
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 66) + buf_set_byte(b, 4100, 73) + buf_set_byte(b, 4101, 78) + buf_set_byte(b, 4102, 68) + buf_set_byte(b, 4103, 73) + buf_set_byte(b, 4104, 78) + buf_set_byte(b, 4105, 71) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 71) + buf_set_byte(b, 4109, 83) + buf_set_byte(b, 4110, 69) + buf_set_byte(b, 4111, 52) + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 80) + buf_set_byte(b, 4114, 79) + buf_set_byte(b, 4115, 76) + buf_set_byte(b, 4116, 73) + buf_set_byte(b, 4117, 67) + buf_set_byte(b, 4118, 89) + buf_set_byte(b, 4119, 95) + buf_set_byte(b, 4120, 83) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 76) + buf_set_byte(b, 4123, 70) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 83) + buf_set_byte(b, 4127, 84) + buf_set_byte(b, 4128, 61) + buf_set_byte(b, 4129, 80) + buf_set_byte(b, 4130, 65) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 32) + buf_set_byte(b, 4134, 112) + buf_set_byte(b, 4135, 97) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 115) + buf_set_byte(b, 4138, 61) + buf_set_byte(b, 4139, 49) + buf_set_byte(b, 4140, 52) + buf_set_byte(b, 4141, 32) + buf_set_byte(b, 4142, 102) + buf_set_byte(b, 4143, 97) + buf_set_byte(b, 4144, 105) + buf_set_byte(b, 4145, 108) + buf_set_byte(b, 4146, 61) + buf_set_byte(b, 4147, 48) + buf_set_byte(b, 4148, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 66) + buf_set_byte(b, 4164, 73) + buf_set_byte(b, 4165, 78) + buf_set_byte(b, 4166, 68) + buf_set_byte(b, 4167, 73) + buf_set_byte(b, 4168, 78) + buf_set_byte(b, 4169, 71) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 71) + buf_set_byte(b, 4173, 83) + buf_set_byte(b, 4174, 69) + buf_set_byte(b, 4175, 52) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 80) + buf_set_byte(b, 4178, 79) + buf_set_byte(b, 4179, 76) + buf_set_byte(b, 4180, 73) + buf_set_byte(b, 4181, 67) + buf_set_byte(b, 4182, 89) + buf_set_byte(b, 4183, 61) + buf_set_byte(b, 4184, 80) + buf_set_byte(b, 4185, 65) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 10) in
  let _s_e1 = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 66) + buf_set_byte(b, 4196, 73) + buf_set_byte(b, 4197, 78) + buf_set_byte(b, 4198, 68) + buf_set_byte(b, 4199, 73) + buf_set_byte(b, 4200, 78) + buf_set_byte(b, 4201, 71) + buf_set_byte(b, 4202, 83) + buf_set_byte(b, 4203, 95) + buf_set_byte(b, 4204, 71) + buf_set_byte(b, 4205, 83) + buf_set_byte(b, 4206, 69) + buf_set_byte(b, 4207, 52) + buf_set_byte(b, 4208, 95) + buf_set_byte(b, 4209, 80) + buf_set_byte(b, 4210, 79) + buf_set_byte(b, 4211, 76) + buf_set_byte(b, 4212, 73) + buf_set_byte(b, 4213, 67) + buf_set_byte(b, 4214, 89) + buf_set_byte(b, 4215, 61) + buf_set_byte(b, 4216, 70) + buf_set_byte(b, 4217, 65) + buf_set_byte(b, 4218, 73) + buf_set_byte(b, 4219, 76) + buf_set_byte(b, 4220, 32) + buf_set_byte(b, 4221, 69) + buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 82) + buf_set_byte(b, 4224, 95) + buf_set_byte(b, 4225, 66) + buf_set_byte(b, 4226, 65) + buf_set_byte(b, 4227, 68) + buf_set_byte(b, 4228, 95) + buf_set_byte(b, 4229, 77) + buf_set_byte(b, 4230, 65) + buf_set_byte(b, 4231, 71) + buf_set_byte(b, 4232, 73) + buf_set_byte(b, 4233, 67) + buf_set_byte(b, 4234, 10) in
  let _s_e2 = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 66) + buf_set_byte(b, 4244, 73) + buf_set_byte(b, 4245, 78) + buf_set_byte(b, 4246, 68) + buf_set_byte(b, 4247, 73) + buf_set_byte(b, 4248, 78) + buf_set_byte(b, 4249, 71) + buf_set_byte(b, 4250, 83) + buf_set_byte(b, 4251, 95) + buf_set_byte(b, 4252, 71) + buf_set_byte(b, 4253, 83) + buf_set_byte(b, 4254, 69) + buf_set_byte(b, 4255, 52) + buf_set_byte(b, 4256, 95) + buf_set_byte(b, 4257, 80) + buf_set_byte(b, 4258, 79) + buf_set_byte(b, 4259, 76) + buf_set_byte(b, 4260, 73) + buf_set_byte(b, 4261, 67) + buf_set_byte(b, 4262, 89) + buf_set_byte(b, 4263, 61) + buf_set_byte(b, 4264, 70) + buf_set_byte(b, 4265, 65) + buf_set_byte(b, 4266, 73) + buf_set_byte(b, 4267, 76) + buf_set_byte(b, 4268, 32) + buf_set_byte(b, 4269, 69) + buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 82) + buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 66) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 68) + buf_set_byte(b, 4276, 95) + buf_set_byte(b, 4277, 86) + buf_set_byte(b, 4278, 69) + buf_set_byte(b, 4279, 82) + buf_set_byte(b, 4280, 83) + buf_set_byte(b, 4281, 73) + buf_set_byte(b, 4282, 79) + buf_set_byte(b, 4283, 78) + buf_set_byte(b, 4284, 10) in
  let _s_e3 = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 66) + buf_set_byte(b, 4292, 73) + buf_set_byte(b, 4293, 78) + buf_set_byte(b, 4294, 68) + buf_set_byte(b, 4295, 73) + buf_set_byte(b, 4296, 78) + buf_set_byte(b, 4297, 71) + buf_set_byte(b, 4298, 83) + buf_set_byte(b, 4299, 95) + buf_set_byte(b, 4300, 71) + buf_set_byte(b, 4301, 83) + buf_set_byte(b, 4302, 69) + buf_set_byte(b, 4303, 52) + buf_set_byte(b, 4304, 95) + buf_set_byte(b, 4305, 80) + buf_set_byte(b, 4306, 79) + buf_set_byte(b, 4307, 76) + buf_set_byte(b, 4308, 73) + buf_set_byte(b, 4309, 67) + buf_set_byte(b, 4310, 89) + buf_set_byte(b, 4311, 61) + buf_set_byte(b, 4312, 70) + buf_set_byte(b, 4313, 65) + buf_set_byte(b, 4314, 73) + buf_set_byte(b, 4315, 76) + buf_set_byte(b, 4316, 32) + buf_set_byte(b, 4317, 69) + buf_set_byte(b, 4318, 82) + buf_set_byte(b, 4319, 82) + buf_set_byte(b, 4320, 95) + buf_set_byte(b, 4321, 82) + buf_set_byte(b, 4322, 69) + buf_set_byte(b, 4323, 81) + buf_set_byte(b, 4324, 95) + buf_set_byte(b, 4325, 66) + buf_set_byte(b, 4326, 79) + buf_set_byte(b, 4327, 85) + buf_set_byte(b, 4328, 78) + buf_set_byte(b, 4329, 68) + buf_set_byte(b, 4330, 83) + buf_set_byte(b, 4331, 10) in
  let _s_e4 = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 66) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 78) + buf_set_byte(b, 4342, 68) + buf_set_byte(b, 4343, 73) + buf_set_byte(b, 4344, 78) + buf_set_byte(b, 4345, 71) + buf_set_byte(b, 4346, 83) + buf_set_byte(b, 4347, 95) + buf_set_byte(b, 4348, 71) + buf_set_byte(b, 4349, 83) + buf_set_byte(b, 4350, 69) + buf_set_byte(b, 4351, 52) + buf_set_byte(b, 4352, 95) + buf_set_byte(b, 4353, 80) + buf_set_byte(b, 4354, 79) + buf_set_byte(b, 4355, 76) + buf_set_byte(b, 4356, 73) + buf_set_byte(b, 4357, 67) + buf_set_byte(b, 4358, 89) + buf_set_byte(b, 4359, 61) + buf_set_byte(b, 4360, 70) + buf_set_byte(b, 4361, 65) + buf_set_byte(b, 4362, 73) + buf_set_byte(b, 4363, 76) + buf_set_byte(b, 4364, 32) + buf_set_byte(b, 4365, 69) + buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 82) + buf_set_byte(b, 4368, 95) + buf_set_byte(b, 4369, 65) + buf_set_byte(b, 4370, 85) + buf_set_byte(b, 4371, 84) + buf_set_byte(b, 4372, 72) + buf_set_byte(b, 4373, 95) + buf_set_byte(b, 4374, 66) + buf_set_byte(b, 4375, 79) + buf_set_byte(b, 4376, 85) + buf_set_byte(b, 4377, 78) + buf_set_byte(b, 4378, 68) + buf_set_byte(b, 4379, 83) + buf_set_byte(b, 4380, 10) in
  let _s_e5 = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 66) + buf_set_byte(b, 4388, 73) + buf_set_byte(b, 4389, 78) + buf_set_byte(b, 4390, 68) + buf_set_byte(b, 4391, 73) + buf_set_byte(b, 4392, 78) + buf_set_byte(b, 4393, 71) + buf_set_byte(b, 4394, 83) + buf_set_byte(b, 4395, 95) + buf_set_byte(b, 4396, 71) + buf_set_byte(b, 4397, 83) + buf_set_byte(b, 4398, 69) + buf_set_byte(b, 4399, 52) + buf_set_byte(b, 4400, 95) + buf_set_byte(b, 4401, 80) + buf_set_byte(b, 4402, 79) + buf_set_byte(b, 4403, 76) + buf_set_byte(b, 4404, 73) + buf_set_byte(b, 4405, 67) + buf_set_byte(b, 4406, 89) + buf_set_byte(b, 4407, 61) + buf_set_byte(b, 4408, 70) + buf_set_byte(b, 4409, 65) + buf_set_byte(b, 4410, 73) + buf_set_byte(b, 4411, 76) + buf_set_byte(b, 4412, 32) + buf_set_byte(b, 4413, 69) + buf_set_byte(b, 4414, 82) + buf_set_byte(b, 4415, 82) + buf_set_byte(b, 4416, 95) + buf_set_byte(b, 4417, 66) + buf_set_byte(b, 4418, 79) + buf_set_byte(b, 4419, 68) + buf_set_byte(b, 4420, 89) + buf_set_byte(b, 4421, 95) + buf_set_byte(b, 4422, 84) + buf_set_byte(b, 4423, 79) + buf_set_byte(b, 4424, 79) + buf_set_byte(b, 4425, 95) + buf_set_byte(b, 4426, 76) + buf_set_byte(b, 4427, 65) + buf_set_byte(b, 4428, 82) + buf_set_byte(b, 4429, 71) + buf_set_byte(b, 4430, 69) + buf_set_byte(b, 4431, 10) in
  let _s_u1 = buf_set_byte(b, 4440, 71) + buf_set_byte(b, 4441, 83) + buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 66) + buf_set_byte(b, 4444, 73) + buf_set_byte(b, 4445, 78) + buf_set_byte(b, 4446, 68) + buf_set_byte(b, 4447, 73) + buf_set_byte(b, 4448, 78) + buf_set_byte(b, 4449, 71) + buf_set_byte(b, 4450, 83) + buf_set_byte(b, 4451, 95) + buf_set_byte(b, 4452, 71) + buf_set_byte(b, 4453, 83) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 52) + buf_set_byte(b, 4456, 95) + buf_set_byte(b, 4457, 85) + buf_set_byte(b, 4458, 78) + buf_set_byte(b, 4459, 73) + buf_set_byte(b, 4460, 88) + buf_set_byte(b, 4461, 61) + buf_set_byte(b, 4462, 70) + buf_set_byte(b, 4463, 65) + buf_set_byte(b, 4464, 73) + buf_set_byte(b, 4465, 76) + buf_set_byte(b, 4466, 32) + buf_set_byte(b, 4467, 69) + buf_set_byte(b, 4468, 82) + buf_set_byte(b, 4469, 82) + buf_set_byte(b, 4470, 95) + buf_set_byte(b, 4471, 80) + buf_set_byte(b, 4472, 65) + buf_set_byte(b, 4473, 84) + buf_set_byte(b, 4474, 72) + buf_set_byte(b, 4475, 95) + buf_set_byte(b, 4476, 66) + buf_set_byte(b, 4477, 79) + buf_set_byte(b, 4478, 85) + buf_set_byte(b, 4479, 78) + buf_set_byte(b, 4480, 68) + buf_set_byte(b, 4481, 83) + buf_set_byte(b, 4482, 10) in
  let _s_u2 = buf_set_byte(b, 4488, 71) + buf_set_byte(b, 4489, 83) + buf_set_byte(b, 4490, 95) + buf_set_byte(b, 4491, 66) + buf_set_byte(b, 4492, 73) + buf_set_byte(b, 4493, 78) + buf_set_byte(b, 4494, 68) + buf_set_byte(b, 4495, 73) + buf_set_byte(b, 4496, 78) + buf_set_byte(b, 4497, 71) + buf_set_byte(b, 4498, 83) + buf_set_byte(b, 4499, 95) + buf_set_byte(b, 4500, 71) + buf_set_byte(b, 4501, 83) + buf_set_byte(b, 4502, 69) + buf_set_byte(b, 4503, 52) + buf_set_byte(b, 4504, 95) + buf_set_byte(b, 4505, 85) + buf_set_byte(b, 4506, 78) + buf_set_byte(b, 4507, 73) + buf_set_byte(b, 4508, 88) + buf_set_byte(b, 4509, 61) + buf_set_byte(b, 4510, 70) + buf_set_byte(b, 4511, 65) + buf_set_byte(b, 4512, 73) + buf_set_byte(b, 4513, 76) + buf_set_byte(b, 4514, 32) + buf_set_byte(b, 4515, 69) + buf_set_byte(b, 4516, 82) + buf_set_byte(b, 4517, 82) + buf_set_byte(b, 4518, 95) + buf_set_byte(b, 4519, 70) + buf_set_byte(b, 4520, 82) + buf_set_byte(b, 4521, 65) + buf_set_byte(b, 4522, 77) + buf_set_byte(b, 4523, 69) + buf_set_byte(b, 4524, 95) + buf_set_byte(b, 4525, 66) + buf_set_byte(b, 4526, 79) + buf_set_byte(b, 4527, 85) + buf_set_byte(b, 4528, 78) + buf_set_byte(b, 4529, 68) + buf_set_byte(b, 4530, 83) + buf_set_byte(b, 4531, 10) in
  let _s_u3 = buf_set_byte(b, 4536, 71) + buf_set_byte(b, 4537, 83) + buf_set_byte(b, 4538, 95) + buf_set_byte(b, 4539, 66) + buf_set_byte(b, 4540, 73) + buf_set_byte(b, 4541, 78) + buf_set_byte(b, 4542, 68) + buf_set_byte(b, 4543, 73) + buf_set_byte(b, 4544, 78) + buf_set_byte(b, 4545, 71) + buf_set_byte(b, 4546, 83) + buf_set_byte(b, 4547, 95) + buf_set_byte(b, 4548, 71) + buf_set_byte(b, 4549, 83) + buf_set_byte(b, 4550, 69) + buf_set_byte(b, 4551, 52) + buf_set_byte(b, 4552, 95) + buf_set_byte(b, 4553, 85) + buf_set_byte(b, 4554, 78) + buf_set_byte(b, 4555, 73) + buf_set_byte(b, 4556, 88) + buf_set_byte(b, 4557, 61) + buf_set_byte(b, 4558, 70) + buf_set_byte(b, 4559, 65) + buf_set_byte(b, 4560, 73) + buf_set_byte(b, 4561, 76) + buf_set_byte(b, 4562, 32) + buf_set_byte(b, 4563, 69) + buf_set_byte(b, 4564, 82) + buf_set_byte(b, 4565, 82) + buf_set_byte(b, 4566, 95) + buf_set_byte(b, 4567, 70) + buf_set_byte(b, 4568, 82) + buf_set_byte(b, 4569, 65) + buf_set_byte(b, 4570, 77) + buf_set_byte(b, 4571, 69) + buf_set_byte(b, 4572, 95) + buf_set_byte(b, 4573, 65) + buf_set_byte(b, 4574, 76) + buf_set_byte(b, 4575, 73) + buf_set_byte(b, 4576, 71) + buf_set_byte(b, 4577, 78) + buf_set_byte(b, 4578, 10) in
  let _s_arg = buf_set_byte(b, 4584, 69) + buf_set_byte(b, 4585, 82) + buf_set_byte(b, 4586, 82) + buf_set_byte(b, 4587, 95) + buf_set_byte(b, 4588, 73) + buf_set_byte(b, 4589, 78) + buf_set_byte(b, 4590, 86) + buf_set_byte(b, 4591, 65) + buf_set_byte(b, 4592, 76) + buf_set_byte(b, 4593, 73) + buf_set_byte(b, 4594, 68) + buf_set_byte(b, 4595, 95) + buf_set_byte(b, 4596, 65) + buf_set_byte(b, 4597, 82) + buf_set_byte(b, 4598, 71) + buf_set_byte(b, 4599, 10) in
  let _s_fst = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 115) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 108) + buf_set_byte(b, 4613, 102) + buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 101) + buf_set_byte(b, 4616, 115) + buf_set_byte(b, 4617, 116) + buf_set_byte(b, 4618, 0) in
  let _s_fhttp = buf_set_byte(b, 4624, 45) + buf_set_byte(b, 4625, 45) + buf_set_byte(b, 4626, 99) + buf_set_byte(b, 4627, 104) + buf_set_byte(b, 4628, 101) + buf_set_byte(b, 4629, 99) + buf_set_byte(b, 4630, 107) + buf_set_byte(b, 4631, 45) + buf_set_byte(b, 4632, 104) + buf_set_byte(b, 4633, 116) + buf_set_byte(b, 4634, 116) + buf_set_byte(b, 4635, 112) + buf_set_byte(b, 4636, 0) in
  let _s_funix = buf_set_byte(b, 4640, 45) + buf_set_byte(b, 4641, 45) + buf_set_byte(b, 4642, 99) + buf_set_byte(b, 4643, 104) + buf_set_byte(b, 4644, 101) + buf_set_byte(b, 4645, 99) + buf_set_byte(b, 4646, 107) + buf_set_byte(b, 4647, 45) + buf_set_byte(b, 4648, 117) + buf_set_byte(b, 4649, 110) + buf_set_byte(b, 4650, 105) + buf_set_byte(b, 4651, 120) + buf_set_byte(b, 4652, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_u1 + _s_u2 + _s_u3 + _s_arg + _s_fst + _s_fhttp + _s_funix) != 999999999 ? b : b;

fn gse4_http_check(magic:int, ver:int, req_len:int, auth_len:int, body_bytes:int) -> int =
  magic != 1196639540 ? 1 :
  (ver != 1 ? 2 :
  ((req_len < 0 || req_len > 64) ? 3 :
  ((auth_len < 5 || auth_len > 16) ? 4 :
  ((body_bytes <= 0 || body_bytes > 65536) ? 5 : 0))));

fn gse4_unix_check(path_len:int, plen:int, raw_len:int) -> int =
  (path_len < 1 || path_len > 107) ? 1 :
  ((plen < 16 || plen > 4096 || raw_len != plen + 4) ? 2 :
  ((plen & 3) != 0 ? 3 : 0));

fn gse4_selftest() -> int =
  (gse4_http_check(1196639540, 1, 8, 5, 256) == 0 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 64, 16, 65536) == 0 ? 1 : 0) +
  (gse4_http_check(1, 1, 8, 5, 256) == 1 ? 1 : 0) +
  (gse4_http_check(1196639540, 2, 8, 5, 256) == 2 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 65, 5, 256) == 3 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 4, 256) == 4 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 17, 256) == 4 ? 1 : 0) +
  (gse4_http_check(1196639540, 1, 8, 5, 65537) == 5 ? 1 : 0) +
  (gse4_unix_check(32, 64, 68) == 0 ? 1 : 0) +
  (gse4_unix_check(107, 4096, 4100) == 0 ? 1 : 0) +
  (gse4_unix_check(0, 64, 68) == 1 ? 1 : 0) +
  (gse4_unix_check(108, 64, 68) == 1 ? 1 : 0) +
  (gse4_unix_check(32, 12, 16) == 2 ? 1 : 0) +
  (gse4_unix_check(32, 65, 69) == 3 ? 1 : 0);

effect(write)
fn run_http(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0)
    ? emit_str(b, 4584, 16, 2)
    : (let rc = gse4_http_check(a2, a3, a4, a5, a6) in
      rc == 0 ? emit_str(b, 4160, 29, 0) :
      (rc == 1 ? emit_str(b, 4192, 43, 1) :
      (rc == 2 ? emit_str(b, 4240, 45, 1) :
      (rc == 3 ? emit_str(b, 4288, 44, 1) :
      (rc == 4 ? emit_str(b, 4336, 45, 1) :
      emit_str(b, 4384, 48, 1))))));

effect(write)
fn run_unix(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  (a2 < 0 || a3 < 0 || a4 < 0)
    ? emit_str(b, 4584, 16, 2)
    : (let rc = gse4_unix_check(a2, a3, a4) in
      rc == 0 ? emit_str(b, 4160, 29, 0) :
      (rc == 1 ? emit_str(b, 4440, 43, 1) :
      (rc == 2 ? emit_str(b, 4488, 44, 1) :
      emit_str(b, 4536, 43, 1))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4584, 16, 2) : (
    eq_arg(b, 1, 4608) == 1
      ? (gse4_selftest() == 14 ? emit_str(b, 4096, 53, 0) : 1)
      : (eq_arg(b, 1, 4624) == 1 && ac == 7
        ? run_http(b)
        : (eq_arg(b, 1, 4640) == 1 && ac == 5
          ? run_unix(b)
          : emit_str(b, 4584, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
