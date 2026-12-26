// Pure-GS zero-libc policy core for scripts/test-effect-seccomp-bpf.sh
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 69) + buf_set_byte(b, 4100, 70) + buf_set_byte(b, 4101, 70) + buf_set_byte(b, 4102, 69) + buf_set_byte(b, 4103, 67) + buf_set_byte(b, 4104, 84) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 69) + buf_set_byte(b, 4108, 67) + buf_set_byte(b, 4109, 67) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 77) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 80) + buf_set_byte(b, 4115, 79) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 73) + buf_set_byte(b, 4118, 67) + buf_set_byte(b, 4119, 89) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 70) + buf_set_byte(b, 4125, 84) + buf_set_byte(b, 4126, 69) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 61) + buf_set_byte(b, 4130, 80) + buf_set_byte(b, 4131, 65) + buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 32) + buf_set_byte(b, 4135, 112) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 115) + buf_set_byte(b, 4138, 115) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 49) + buf_set_byte(b, 4141, 52) + buf_set_byte(b, 4142, 32) + buf_set_byte(b, 4143, 102) + buf_set_byte(b, 4144, 97) + buf_set_byte(b, 4145, 105) + buf_set_byte(b, 4146, 108) + buf_set_byte(b, 4147, 61) + buf_set_byte(b, 4148, 48) + buf_set_byte(b, 4149, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 69) + buf_set_byte(b, 4164, 70) + buf_set_byte(b, 4165, 70) + buf_set_byte(b, 4166, 69) + buf_set_byte(b, 4167, 67) + buf_set_byte(b, 4168, 84) + buf_set_byte(b, 4169, 95) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 69) + buf_set_byte(b, 4172, 67) + buf_set_byte(b, 4173, 67) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 77) + buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 95) + buf_set_byte(b, 4178, 80) + buf_set_byte(b, 4179, 79) + buf_set_byte(b, 4180, 76) + buf_set_byte(b, 4181, 73) + buf_set_byte(b, 4182, 67) + buf_set_byte(b, 4183, 89) + buf_set_byte(b, 4184, 61) + buf_set_byte(b, 4185, 80) + buf_set_byte(b, 4186, 65) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 10) in
  let _s_e1 = buf_set_byte(b, 4200, 71) + buf_set_byte(b, 4201, 83) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 69) + buf_set_byte(b, 4204, 70) + buf_set_byte(b, 4205, 70) + buf_set_byte(b, 4206, 69) + buf_set_byte(b, 4207, 67) + buf_set_byte(b, 4208, 84) + buf_set_byte(b, 4209, 95) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 69) + buf_set_byte(b, 4212, 67) + buf_set_byte(b, 4213, 67) + buf_set_byte(b, 4214, 79) + buf_set_byte(b, 4215, 77) + buf_set_byte(b, 4216, 80) + buf_set_byte(b, 4217, 95) + buf_set_byte(b, 4218, 80) + buf_set_byte(b, 4219, 79) + buf_set_byte(b, 4220, 76) + buf_set_byte(b, 4221, 73) + buf_set_byte(b, 4222, 67) + buf_set_byte(b, 4223, 89) + buf_set_byte(b, 4224, 61) + buf_set_byte(b, 4225, 70) + buf_set_byte(b, 4226, 65) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 76) + buf_set_byte(b, 4229, 32) + buf_set_byte(b, 4230, 69) + buf_set_byte(b, 4231, 82) + buf_set_byte(b, 4232, 82) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 79) + buf_set_byte(b, 4235, 82) + buf_set_byte(b, 4236, 65) + buf_set_byte(b, 4237, 67) + buf_set_byte(b, 4238, 76) + buf_set_byte(b, 4239, 69) + buf_set_byte(b, 4240, 95) + buf_set_byte(b, 4241, 73) + buf_set_byte(b, 4242, 78) + buf_set_byte(b, 4243, 67) + buf_set_byte(b, 4244, 79) + buf_set_byte(b, 4245, 77) + buf_set_byte(b, 4246, 80) + buf_set_byte(b, 4247, 76) + buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 84) + buf_set_byte(b, 4250, 69) + buf_set_byte(b, 4251, 10) in
  let _s_e2 = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 69) + buf_set_byte(b, 4260, 70) + buf_set_byte(b, 4261, 70) + buf_set_byte(b, 4262, 69) + buf_set_byte(b, 4263, 67) + buf_set_byte(b, 4264, 84) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 83) + buf_set_byte(b, 4267, 69) + buf_set_byte(b, 4268, 67) + buf_set_byte(b, 4269, 67) + buf_set_byte(b, 4270, 79) + buf_set_byte(b, 4271, 77) + buf_set_byte(b, 4272, 80) + buf_set_byte(b, 4273, 95) + buf_set_byte(b, 4274, 80) + buf_set_byte(b, 4275, 79) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 73) + buf_set_byte(b, 4278, 67) + buf_set_byte(b, 4279, 89) + buf_set_byte(b, 4280, 61) + buf_set_byte(b, 4281, 70) + buf_set_byte(b, 4282, 65) + buf_set_byte(b, 4283, 73) + buf_set_byte(b, 4284, 76) + buf_set_byte(b, 4285, 32) + buf_set_byte(b, 4286, 69) + buf_set_byte(b, 4287, 82) + buf_set_byte(b, 4288, 82) + buf_set_byte(b, 4289, 95) + buf_set_byte(b, 4290, 80) + buf_set_byte(b, 4291, 79) + buf_set_byte(b, 4292, 83) + buf_set_byte(b, 4293, 95) + buf_set_byte(b, 4294, 84) + buf_set_byte(b, 4295, 69) + buf_set_byte(b, 4296, 83) + buf_set_byte(b, 4297, 84) + buf_set_byte(b, 4298, 83) + buf_set_byte(b, 4299, 10) in
  let _s_e3 = buf_set_byte(b, 4304, 71) + buf_set_byte(b, 4305, 83) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 69) + buf_set_byte(b, 4308, 70) + buf_set_byte(b, 4309, 70) + buf_set_byte(b, 4310, 69) + buf_set_byte(b, 4311, 67) + buf_set_byte(b, 4312, 84) + buf_set_byte(b, 4313, 95) + buf_set_byte(b, 4314, 83) + buf_set_byte(b, 4315, 69) + buf_set_byte(b, 4316, 67) + buf_set_byte(b, 4317, 67) + buf_set_byte(b, 4318, 79) + buf_set_byte(b, 4319, 77) + buf_set_byte(b, 4320, 80) + buf_set_byte(b, 4321, 95) + buf_set_byte(b, 4322, 80) + buf_set_byte(b, 4323, 79) + buf_set_byte(b, 4324, 76) + buf_set_byte(b, 4325, 73) + buf_set_byte(b, 4326, 67) + buf_set_byte(b, 4327, 89) + buf_set_byte(b, 4328, 61) + buf_set_byte(b, 4329, 70) + buf_set_byte(b, 4330, 65) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 76) + buf_set_byte(b, 4333, 32) + buf_set_byte(b, 4334, 69) + buf_set_byte(b, 4335, 82) + buf_set_byte(b, 4336, 82) + buf_set_byte(b, 4337, 95) + buf_set_byte(b, 4338, 78) + buf_set_byte(b, 4339, 69) + buf_set_byte(b, 4340, 71) + buf_set_byte(b, 4341, 95) + buf_set_byte(b, 4342, 84) + buf_set_byte(b, 4343, 69) + buf_set_byte(b, 4344, 83) + buf_set_byte(b, 4345, 84) + buf_set_byte(b, 4346, 83) + buf_set_byte(b, 4347, 10) in
  let _s_e4 = buf_set_byte(b, 4352, 71) + buf_set_byte(b, 4353, 83) + buf_set_byte(b, 4354, 95) + buf_set_byte(b, 4355, 69) + buf_set_byte(b, 4356, 70) + buf_set_byte(b, 4357, 70) + buf_set_byte(b, 4358, 69) + buf_set_byte(b, 4359, 67) + buf_set_byte(b, 4360, 84) + buf_set_byte(b, 4361, 95) + buf_set_byte(b, 4362, 83) + buf_set_byte(b, 4363, 69) + buf_set_byte(b, 4364, 67) + buf_set_byte(b, 4365, 67) + buf_set_byte(b, 4366, 79) + buf_set_byte(b, 4367, 77) + buf_set_byte(b, 4368, 80) + buf_set_byte(b, 4369, 95) + buf_set_byte(b, 4370, 80) + buf_set_byte(b, 4371, 79) + buf_set_byte(b, 4372, 76) + buf_set_byte(b, 4373, 73) + buf_set_byte(b, 4374, 67) + buf_set_byte(b, 4375, 89) + buf_set_byte(b, 4376, 61) + buf_set_byte(b, 4377, 70) + buf_set_byte(b, 4378, 65) + buf_set_byte(b, 4379, 73) + buf_set_byte(b, 4380, 76) + buf_set_byte(b, 4381, 32) + buf_set_byte(b, 4382, 69) + buf_set_byte(b, 4383, 82) + buf_set_byte(b, 4384, 82) + buf_set_byte(b, 4385, 95) + buf_set_byte(b, 4386, 66) + buf_set_byte(b, 4387, 80) + buf_set_byte(b, 4388, 70) + buf_set_byte(b, 4389, 95) + buf_set_byte(b, 4390, 83) + buf_set_byte(b, 4391, 85) + buf_set_byte(b, 4392, 66) + buf_set_byte(b, 4393, 83) + buf_set_byte(b, 4394, 85) + buf_set_byte(b, 4395, 73) + buf_set_byte(b, 4396, 84) + buf_set_byte(b, 4397, 69) + buf_set_byte(b, 4398, 10) in
  let _s_pok = buf_set_byte(b, 4408, 71) + buf_set_byte(b, 4409, 83) + buf_set_byte(b, 4410, 95) + buf_set_byte(b, 4411, 69) + buf_set_byte(b, 4412, 70) + buf_set_byte(b, 4413, 70) + buf_set_byte(b, 4414, 69) + buf_set_byte(b, 4415, 67) + buf_set_byte(b, 4416, 84) + buf_set_byte(b, 4417, 95) + buf_set_byte(b, 4418, 80) + buf_set_byte(b, 4419, 82) + buf_set_byte(b, 4420, 79) + buf_set_byte(b, 4421, 70) + buf_set_byte(b, 4422, 73) + buf_set_byte(b, 4423, 76) + buf_set_byte(b, 4424, 69) + buf_set_byte(b, 4425, 61) + buf_set_byte(b, 4426, 80) + buf_set_byte(b, 4427, 65) + buf_set_byte(b, 4428, 83) + buf_set_byte(b, 4429, 83) + buf_set_byte(b, 4430, 10) in
  let _s_pu = buf_set_byte(b, 4440, 71) + buf_set_byte(b, 4441, 83) + buf_set_byte(b, 4442, 95) + buf_set_byte(b, 4443, 69) + buf_set_byte(b, 4444, 70) + buf_set_byte(b, 4445, 70) + buf_set_byte(b, 4446, 69) + buf_set_byte(b, 4447, 67) + buf_set_byte(b, 4448, 84) + buf_set_byte(b, 4449, 95) + buf_set_byte(b, 4450, 80) + buf_set_byte(b, 4451, 82) + buf_set_byte(b, 4452, 79) + buf_set_byte(b, 4453, 70) + buf_set_byte(b, 4454, 73) + buf_set_byte(b, 4455, 76) + buf_set_byte(b, 4456, 69) + buf_set_byte(b, 4457, 61) + buf_set_byte(b, 4458, 70) + buf_set_byte(b, 4459, 65) + buf_set_byte(b, 4460, 73) + buf_set_byte(b, 4461, 76) + buf_set_byte(b, 4462, 32) + buf_set_byte(b, 4463, 69) + buf_set_byte(b, 4464, 82) + buf_set_byte(b, 4465, 82) + buf_set_byte(b, 4466, 95) + buf_set_byte(b, 4467, 85) + buf_set_byte(b, 4468, 78) + buf_set_byte(b, 4469, 75) + buf_set_byte(b, 4470, 78) + buf_set_byte(b, 4471, 79) + buf_set_byte(b, 4472, 87) + buf_set_byte(b, 4473, 78) + buf_set_byte(b, 4474, 95) + buf_set_byte(b, 4475, 80) + buf_set_byte(b, 4476, 82) + buf_set_byte(b, 4477, 79) + buf_set_byte(b, 4478, 70) + buf_set_byte(b, 4479, 73) + buf_set_byte(b, 4480, 76) + buf_set_byte(b, 4481, 69) + buf_set_byte(b, 4482, 10) in
  let _s_pm = buf_set_byte(b, 4488, 71) + buf_set_byte(b, 4489, 83) + buf_set_byte(b, 4490, 95) + buf_set_byte(b, 4491, 69) + buf_set_byte(b, 4492, 70) + buf_set_byte(b, 4493, 70) + buf_set_byte(b, 4494, 69) + buf_set_byte(b, 4495, 67) + buf_set_byte(b, 4496, 84) + buf_set_byte(b, 4497, 95) + buf_set_byte(b, 4498, 80) + buf_set_byte(b, 4499, 82) + buf_set_byte(b, 4500, 79) + buf_set_byte(b, 4501, 70) + buf_set_byte(b, 4502, 73) + buf_set_byte(b, 4503, 76) + buf_set_byte(b, 4504, 69) + buf_set_byte(b, 4505, 61) + buf_set_byte(b, 4506, 70) + buf_set_byte(b, 4507, 65) + buf_set_byte(b, 4508, 73) + buf_set_byte(b, 4509, 76) + buf_set_byte(b, 4510, 32) + buf_set_byte(b, 4511, 69) + buf_set_byte(b, 4512, 82) + buf_set_byte(b, 4513, 82) + buf_set_byte(b, 4514, 95) + buf_set_byte(b, 4515, 73) + buf_set_byte(b, 4516, 78) + buf_set_byte(b, 4517, 83) + buf_set_byte(b, 4518, 78) + buf_set_byte(b, 4519, 83) + buf_set_byte(b, 4520, 95) + buf_set_byte(b, 4521, 77) + buf_set_byte(b, 4522, 73) + buf_set_byte(b, 4523, 83) + buf_set_byte(b, 4524, 77) + buf_set_byte(b, 4525, 65) + buf_set_byte(b, 4526, 84) + buf_set_byte(b, 4527, 67) + buf_set_byte(b, 4528, 72) + buf_set_byte(b, 4529, 10) in
  let _s_arg = buf_set_byte(b, 4536, 69) + buf_set_byte(b, 4537, 82) + buf_set_byte(b, 4538, 82) + buf_set_byte(b, 4539, 95) + buf_set_byte(b, 4540, 73) + buf_set_byte(b, 4541, 78) + buf_set_byte(b, 4542, 86) + buf_set_byte(b, 4543, 65) + buf_set_byte(b, 4544, 76) + buf_set_byte(b, 4545, 73) + buf_set_byte(b, 4546, 68) + buf_set_byte(b, 4547, 95) + buf_set_byte(b, 4548, 65) + buf_set_byte(b, 4549, 82) + buf_set_byte(b, 4550, 71) + buf_set_byte(b, 4551, 10) in
  let _s_fst = buf_set_byte(b, 4560, 45) + buf_set_byte(b, 4561, 45) + buf_set_byte(b, 4562, 115) + buf_set_byte(b, 4563, 101) + buf_set_byte(b, 4564, 108) + buf_set_byte(b, 4565, 102) + buf_set_byte(b, 4566, 116) + buf_set_byte(b, 4567, 101) + buf_set_byte(b, 4568, 115) + buf_set_byte(b, 4569, 116) + buf_set_byte(b, 4570, 0) in
  let _s_fgate = buf_set_byte(b, 4576, 45) + buf_set_byte(b, 4577, 45) + buf_set_byte(b, 4578, 103) + buf_set_byte(b, 4579, 97) + buf_set_byte(b, 4580, 116) + buf_set_byte(b, 4581, 101) + buf_set_byte(b, 4582, 0) in
  let _s_fprof = buf_set_byte(b, 4592, 45) + buf_set_byte(b, 4593, 45) + buf_set_byte(b, 4594, 99) + buf_set_byte(b, 4595, 104) + buf_set_byte(b, 4596, 101) + buf_set_byte(b, 4597, 99) + buf_set_byte(b, 4598, 107) + buf_set_byte(b, 4599, 45) + buf_set_byte(b, 4600, 112) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 111) + buf_set_byte(b, 4603, 102) + buf_set_byte(b, 4604, 105) + buf_set_byte(b, 4605, 108) + buf_set_byte(b, 4606, 101) + buf_set_byte(b, 4607, 0) in
  let _p_base = buf_set_byte(b, 4624, 98) + buf_set_byte(b, 4625, 97) + buf_set_byte(b, 4626, 115) + buf_set_byte(b, 4627, 101) + buf_set_byte(b, 4628, 0) in
  let _p_time = buf_set_byte(b, 4632, 116) + buf_set_byte(b, 4633, 105) + buf_set_byte(b, 4634, 109) + buf_set_byte(b, 4635, 101) + buf_set_byte(b, 4636, 0) in
  let _p_fsro = buf_set_byte(b, 4640, 102) + buf_set_byte(b, 4641, 115) + buf_set_byte(b, 4642, 95) + buf_set_byte(b, 4643, 114) + buf_set_byte(b, 4644, 111) + buf_set_byte(b, 4645, 0) in
  let _p_fsrw = buf_set_byte(b, 4648, 102) + buf_set_byte(b, 4649, 115) + buf_set_byte(b, 4650, 95) + buf_set_byte(b, 4651, 114) + buf_set_byte(b, 4652, 119) + buf_set_byte(b, 4653, 0) in
  let _p_net = buf_set_byte(b, 4656, 110) + buf_set_byte(b, 4657, 101) + buf_set_byte(b, 4658, 116) + buf_set_byte(b, 4659, 95) + buf_set_byte(b, 4660, 116) + buf_set_byte(b, 4661, 99) + buf_set_byte(b, 4662, 112) + buf_set_byte(b, 4663, 0) in
  let _p_mem = buf_set_byte(b, 4664, 109) + buf_set_byte(b, 4665, 101) + buf_set_byte(b, 4666, 109) + buf_set_byte(b, 4667, 0) in
  let _p_all = buf_set_byte(b, 4672, 97) + buf_set_byte(b, 4673, 108) + buf_set_byte(b, 4674, 108) + buf_set_byte(b, 4675, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_pok + _s_pu + _s_pm + _s_arg + _s_fst + _s_fgate + _s_fprof + _p_base + _p_time + _p_fsro + _p_fsrw + _p_net + _p_mem + _p_all) != 999999999 ? b : b;

fn eff_expected_insns(b:int) -> int =
  eq_arg(b, 2, 4624) == 1 ? 57 :
  (eq_arg(b, 2, 4632) == 1 ? 72 :
  (eq_arg(b, 2, 4640) == 1 ? 91 :
  (eq_arg(b, 2, 4648) == 1 ? 124 :
  (eq_arg(b, 2, 4656) == 1 ? 82 :
  (eq_arg(b, 2, 4664) == 1 ? 61 :
  (eq_arg(b, 2, 4672) == 1 ? 169 : 0))))));

fn eff_gate(o_ok:int, o_tot:int, p_ok:int, p_tot:int, n_ok:int, n_tot:int, sub_ok:int) -> int =
  (o_tot <= 0 || o_ok != o_tot) ? 1 :
  ((p_tot <= 0 || p_ok != p_tot) ? 2 :
  ((n_tot <= 0 || n_ok != n_tot) ? 3 :
  (sub_ok != 1 ? 4 : 0)));

fn eff_check_val(want:int, got:int) -> int =
  want == 0 ? 1 : (got == want ? 0 : 2);

fn eff_selftest() -> int =
  (eff_gate(4, 4, 21, 21, 7, 7, 1) == 0 ? 1 : 0) +
  (eff_gate(3, 4, 21, 21, 7, 7, 1) == 1 ? 1 : 0) +
  (eff_gate(0, 0, 21, 21, 7, 7, 1) == 1 ? 1 : 0) +
  (eff_gate(4, 4, 20, 21, 7, 7, 1) == 2 ? 1 : 0) +
  (eff_gate(4, 4, 0, 0, 7, 7, 1) == 2 ? 1 : 0) +
  (eff_gate(4, 4, 21, 21, 6, 7, 1) == 3 ? 1 : 0) +
  (eff_gate(4, 4, 21, 21, 0, 0, 1) == 3 ? 1 : 0) +
  (eff_gate(4, 4, 21, 21, 7, 7, 0) == 4 ? 1 : 0) +
  (eff_check_val(57, 57) == 0 ? 1 : 0) +
  (eff_check_val(72, 72) == 0 ? 1 : 0) +
  (eff_check_val(91, 91) == 0 ? 1 : 0) +
  (eff_check_val(124, 125) == 2 ? 1 : 0) +
  (eff_check_val(169, 169) == 0 ? 1 : 0) +
  (eff_check_val(0, 57) == 1 ? 1 : 0);

effect(write)
fn emit_eff(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 30, 0) :
  (code == 1 ? emit_str(b, 4200, 52, 1) :
  (code == 2 ? emit_str(b, 4256, 44, 1) :
  (code == 3 ? emit_str(b, 4304, 44, 1) :
  emit_str(b, 4352, 47, 1))));

effect(write)
fn run_eff_gate(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  let a7 = parse_nn(b, 7) in
  let a8 = parse_nn(b, 8) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0)
    ? emit_str(b, 4536, 16, 2)
    : emit_eff(b, eff_gate(a2, a3, a4, a5, a6, a7, a8));

effect(write)
fn run_eff_prof(b:int) -> int =
  let got = parse_nn(b, 3) in
  got < 0 ? emit_str(b, 4536, 16, 2) : (
    let want = eff_expected_insns(b) in
    let rc = eff_check_val(want, got) in
    rc == 0 ? emit_str(b, 4408, 23, 0) :
    (rc == 1 ? emit_str(b, 4440, 43, 1) :
    emit_str(b, 4488, 42, 1))
  );

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4536, 16, 2) : (
    eq_arg(b, 1, 4560) == 1
      ? (eff_selftest() == 14 ? emit_str(b, 4096, 54, 0) : 1)
      : (eq_arg(b, 1, 4576) == 1 && ac == 9
        ? run_eff_gate(b)
        : (eq_arg(b, 1, 4592) == 1 && ac == 4
          ? run_eff_prof(b)
          : emit_str(b, 4536, 16, 2)))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
