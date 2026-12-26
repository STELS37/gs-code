// Pure-GS zero-libc policy core for src/native-app-desktop.py (1016 L)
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 68) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 83) + buf_set_byte(b, 4102, 75) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 80) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 76) + buf_set_byte(b, 4108, 65) + buf_set_byte(b, 4109, 89) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 85) + buf_set_byte(b, 4112, 84) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 80) + buf_set_byte(b, 4115, 79) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 73) + buf_set_byte(b, 4118, 67) + buf_set_byte(b, 4119, 89) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 70) + buf_set_byte(b, 4125, 84) + buf_set_byte(b, 4126, 69) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 61) + buf_set_byte(b, 4130, 80) + buf_set_byte(b, 4131, 65) + buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 32) + buf_set_byte(b, 4135, 112) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 115) + buf_set_byte(b, 4138, 115) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 49) + buf_set_byte(b, 4141, 52) + buf_set_byte(b, 4142, 32) + buf_set_byte(b, 4143, 102) + buf_set_byte(b, 4144, 97) + buf_set_byte(b, 4145, 105) + buf_set_byte(b, 4146, 108) + buf_set_byte(b, 4147, 61) + buf_set_byte(b, 4148, 48) + buf_set_byte(b, 4149, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 68) + buf_set_byte(b, 4164, 69) + buf_set_byte(b, 4165, 83) + buf_set_byte(b, 4166, 75) + buf_set_byte(b, 4167, 84) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 80) + buf_set_byte(b, 4170, 95) + buf_set_byte(b, 4171, 76) + buf_set_byte(b, 4172, 65) + buf_set_byte(b, 4173, 89) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 85) + buf_set_byte(b, 4176, 84) + buf_set_byte(b, 4177, 95) + buf_set_byte(b, 4178, 80) + buf_set_byte(b, 4179, 79) + buf_set_byte(b, 4180, 76) + buf_set_byte(b, 4181, 73) + buf_set_byte(b, 4182, 67) + buf_set_byte(b, 4183, 89) + buf_set_byte(b, 4184, 61) + buf_set_byte(b, 4185, 80) + buf_set_byte(b, 4186, 65) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 10) in
  let _s_e1 = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 68) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 83) + buf_set_byte(b, 4198, 75) + buf_set_byte(b, 4199, 84) + buf_set_byte(b, 4200, 79) + buf_set_byte(b, 4201, 80) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 76) + buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 89) + buf_set_byte(b, 4206, 79) + buf_set_byte(b, 4207, 85) + buf_set_byte(b, 4208, 84) + buf_set_byte(b, 4209, 95) + buf_set_byte(b, 4210, 80) + buf_set_byte(b, 4211, 79) + buf_set_byte(b, 4212, 76) + buf_set_byte(b, 4213, 73) + buf_set_byte(b, 4214, 67) + buf_set_byte(b, 4215, 89) + buf_set_byte(b, 4216, 61) + buf_set_byte(b, 4217, 70) + buf_set_byte(b, 4218, 65) + buf_set_byte(b, 4219, 73) + buf_set_byte(b, 4220, 76) + buf_set_byte(b, 4221, 32) + buf_set_byte(b, 4222, 69) + buf_set_byte(b, 4223, 82) + buf_set_byte(b, 4224, 82) + buf_set_byte(b, 4225, 95) + buf_set_byte(b, 4226, 86) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 87) + buf_set_byte(b, 4230, 80) + buf_set_byte(b, 4231, 79) + buf_set_byte(b, 4232, 82) + buf_set_byte(b, 4233, 84) + buf_set_byte(b, 4234, 95) + buf_set_byte(b, 4235, 66) + buf_set_byte(b, 4236, 79) + buf_set_byte(b, 4237, 85) + buf_set_byte(b, 4238, 78) + buf_set_byte(b, 4239, 68) + buf_set_byte(b, 4240, 83) + buf_set_byte(b, 4241, 10) in
  let _s_e2 = buf_set_byte(b, 4248, 71) + buf_set_byte(b, 4249, 83) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 68) + buf_set_byte(b, 4252, 69) + buf_set_byte(b, 4253, 83) + buf_set_byte(b, 4254, 75) + buf_set_byte(b, 4255, 84) + buf_set_byte(b, 4256, 79) + buf_set_byte(b, 4257, 80) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 76) + buf_set_byte(b, 4260, 65) + buf_set_byte(b, 4261, 89) + buf_set_byte(b, 4262, 79) + buf_set_byte(b, 4263, 85) + buf_set_byte(b, 4264, 84) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 80) + buf_set_byte(b, 4267, 79) + buf_set_byte(b, 4268, 76) + buf_set_byte(b, 4269, 73) + buf_set_byte(b, 4270, 67) + buf_set_byte(b, 4271, 89) + buf_set_byte(b, 4272, 61) + buf_set_byte(b, 4273, 70) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 32) + buf_set_byte(b, 4278, 69) + buf_set_byte(b, 4279, 82) + buf_set_byte(b, 4280, 82) + buf_set_byte(b, 4281, 95) + buf_set_byte(b, 4282, 71) + buf_set_byte(b, 4283, 82) + buf_set_byte(b, 4284, 73) + buf_set_byte(b, 4285, 68) + buf_set_byte(b, 4286, 95) + buf_set_byte(b, 4287, 80) + buf_set_byte(b, 4288, 82) + buf_set_byte(b, 4289, 69) + buf_set_byte(b, 4290, 67) + buf_set_byte(b, 4291, 79) + buf_set_byte(b, 4292, 78) + buf_set_byte(b, 4293, 68) + buf_set_byte(b, 4294, 10) in
  let _s_e3 = buf_set_byte(b, 4304, 71) + buf_set_byte(b, 4305, 83) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 68) + buf_set_byte(b, 4308, 69) + buf_set_byte(b, 4309, 83) + buf_set_byte(b, 4310, 75) + buf_set_byte(b, 4311, 84) + buf_set_byte(b, 4312, 79) + buf_set_byte(b, 4313, 80) + buf_set_byte(b, 4314, 95) + buf_set_byte(b, 4315, 76) + buf_set_byte(b, 4316, 65) + buf_set_byte(b, 4317, 89) + buf_set_byte(b, 4318, 79) + buf_set_byte(b, 4319, 85) + buf_set_byte(b, 4320, 84) + buf_set_byte(b, 4321, 95) + buf_set_byte(b, 4322, 80) + buf_set_byte(b, 4323, 79) + buf_set_byte(b, 4324, 76) + buf_set_byte(b, 4325, 73) + buf_set_byte(b, 4326, 67) + buf_set_byte(b, 4327, 89) + buf_set_byte(b, 4328, 61) + buf_set_byte(b, 4329, 70) + buf_set_byte(b, 4330, 65) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 76) + buf_set_byte(b, 4333, 32) + buf_set_byte(b, 4334, 69) + buf_set_byte(b, 4335, 82) + buf_set_byte(b, 4336, 82) + buf_set_byte(b, 4337, 95) + buf_set_byte(b, 4338, 71) + buf_set_byte(b, 4339, 82) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 68) + buf_set_byte(b, 4342, 95) + buf_set_byte(b, 4343, 79) + buf_set_byte(b, 4344, 86) + buf_set_byte(b, 4345, 69) + buf_set_byte(b, 4346, 82) + buf_set_byte(b, 4347, 70) + buf_set_byte(b, 4348, 76) + buf_set_byte(b, 4349, 79) + buf_set_byte(b, 4350, 87) + buf_set_byte(b, 4351, 10) in
  let _s_e4 = buf_set_byte(b, 4360, 71) + buf_set_byte(b, 4361, 83) + buf_set_byte(b, 4362, 95) + buf_set_byte(b, 4363, 68) + buf_set_byte(b, 4364, 69) + buf_set_byte(b, 4365, 83) + buf_set_byte(b, 4366, 75) + buf_set_byte(b, 4367, 84) + buf_set_byte(b, 4368, 79) + buf_set_byte(b, 4369, 80) + buf_set_byte(b, 4370, 95) + buf_set_byte(b, 4371, 76) + buf_set_byte(b, 4372, 65) + buf_set_byte(b, 4373, 89) + buf_set_byte(b, 4374, 79) + buf_set_byte(b, 4375, 85) + buf_set_byte(b, 4376, 84) + buf_set_byte(b, 4377, 95) + buf_set_byte(b, 4378, 80) + buf_set_byte(b, 4379, 79) + buf_set_byte(b, 4380, 76) + buf_set_byte(b, 4381, 73) + buf_set_byte(b, 4382, 67) + buf_set_byte(b, 4383, 89) + buf_set_byte(b, 4384, 61) + buf_set_byte(b, 4385, 70) + buf_set_byte(b, 4386, 65) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 76) + buf_set_byte(b, 4389, 32) + buf_set_byte(b, 4390, 69) + buf_set_byte(b, 4391, 82) + buf_set_byte(b, 4392, 82) + buf_set_byte(b, 4393, 95) + buf_set_byte(b, 4394, 77) + buf_set_byte(b, 4395, 83) + buf_set_byte(b, 4396, 71) + buf_set_byte(b, 4397, 95) + buf_set_byte(b, 4398, 83) + buf_set_byte(b, 4399, 73) + buf_set_byte(b, 4400, 90) + buf_set_byte(b, 4401, 69) + buf_set_byte(b, 4402, 10) in
  let _s_arg = buf_set_byte(b, 4416, 69) + buf_set_byte(b, 4417, 82) + buf_set_byte(b, 4418, 82) + buf_set_byte(b, 4419, 95) + buf_set_byte(b, 4420, 73) + buf_set_byte(b, 4421, 78) + buf_set_byte(b, 4422, 86) + buf_set_byte(b, 4423, 65) + buf_set_byte(b, 4424, 76) + buf_set_byte(b, 4425, 73) + buf_set_byte(b, 4426, 68) + buf_set_byte(b, 4427, 95) + buf_set_byte(b, 4428, 65) + buf_set_byte(b, 4429, 82) + buf_set_byte(b, 4430, 71) + buf_set_byte(b, 4431, 10) in
  let _s_fst = buf_set_byte(b, 4440, 45) + buf_set_byte(b, 4441, 45) + buf_set_byte(b, 4442, 115) + buf_set_byte(b, 4443, 101) + buf_set_byte(b, 4444, 108) + buf_set_byte(b, 4445, 102) + buf_set_byte(b, 4446, 116) + buf_set_byte(b, 4447, 101) + buf_set_byte(b, 4448, 115) + buf_set_byte(b, 4449, 116) + buf_set_byte(b, 4450, 0) in
  let _s_fchk = buf_set_byte(b, 4456, 45) + buf_set_byte(b, 4457, 45) + buf_set_byte(b, 4458, 99) + buf_set_byte(b, 4459, 104) + buf_set_byte(b, 4460, 101) + buf_set_byte(b, 4461, 99) + buf_set_byte(b, 4462, 107) + buf_set_byte(b, 4463, 45) + buf_set_byte(b, 4464, 108) + buf_set_byte(b, 4465, 97) + buf_set_byte(b, 4466, 121) + buf_set_byte(b, 4467, 111) + buf_set_byte(b, 4468, 117) + buf_set_byte(b, 4469, 116) + buf_set_byte(b, 4470, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

fn dl_check(w:int, h:int, cols:int, min_c:int, gap:int, msg_b:int) -> int =
  (w <= 0 || h <= 0 || w > 16384 || h > 16384) ? 1 :
  ((cols < 1 || min_c < 1 || gap < 0) ? 2 :
  ((cols * (min_c + gap) - gap) > w ? 3 :
  ((msg_b <= 0 || msg_b > 1048576) ? 4 : 0)));

fn dl_selftest() -> int =
  (dl_check(1280, 720, 4, 220, 16, 4096) == 0 ? 1 : 0) +
  (dl_check(1920, 1080, 1, 220, 0, 1) == 0 ? 1 : 0) +
  (dl_check(16384, 16384, 8, 1000, 16, 1048576) == 0 ? 1 : 0) +
  (dl_check(0, 720, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 0, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(16385, 720, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 16385, 4, 220, 16, 4096) == 1 ? 1 : 0) +
  (dl_check(1280, 720, 0, 220, 16, 4096) == 2 ? 1 : 0) +
  (dl_check(1280, 720, 4, 0, 16, 4096) == 2 ? 1 : 0) +
  (dl_check(800, 600, 4, 220, 16, 4096) == 3 ? 1 : 0) +
  (dl_check(927, 600, 4, 220, 16, 4096) == 3 ? 1 : 0) +
  (dl_check(928, 600, 4, 220, 16, 4096) == 0 ? 1 : 0) +
  (dl_check(1280, 720, 4, 220, 16, 0) == 4 ? 1 : 0) +
  (dl_check(1280, 720, 4, 220, 16, 1048577) == 4 ? 1 : 0);

effect(write)
fn run_dl(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  let a7 = parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? emit_str(b, 4416, 16, 2)
    : (let rc = dl_check(a2, a3, a4, a5, a6, a7) in
      rc == 0 ? emit_str(b, 4160, 30, 0) :
      (rc == 1 ? emit_str(b, 4192, 50, 1) :
      (rc == 2 ? emit_str(b, 4248, 47, 1) :
      (rc == 3 ? emit_str(b, 4304, 48, 1) :
      emit_str(b, 4360, 43, 1)))));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4416, 16, 2) : (
    eq_arg(b, 1, 4440) == 1
      ? (dl_selftest() == 14 ? emit_str(b, 4096, 54, 0) : 1)
      : (eq_arg(b, 1, 4456) == 1 && ac == 8
        ? run_dl(b)
        : emit_str(b, 4416, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
