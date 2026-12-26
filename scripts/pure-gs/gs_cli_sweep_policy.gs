// Pure-GS zero-libc policy core for scripts/gs-cli-sweep-check.sh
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

fn step_pref_str(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c2 = buf_byte(b, rd64(b, 40) + i) in
    c2 == 0 ? (let _d = wr64(b, 8, 1) in _d != 999999999 ? b : b) : (
      let c1 = cli_argv_byte(rd64(b, 32), i) in
      c1 != c2 ? (let _u = wr64(b, 16, 1) + wr64(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

fn pref_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = wr64(b, 8, 0) in
  let z1 = wr64(z0, 16, 0) in
  let z2 = wr64(z1, 32, arg_idx) in
  let z3 = wr64(z2, 40, soff) in
  let z4 = iterate(step_pref_str, 64, z3) in
  (z4 != 999999999 && rd64(b, 16) == 0 && rd64(b, 8) == 1) ? 1 : 0;

effect(write)
fn emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 67) + buf_set_byte(b, 4100, 76) + buf_set_byte(b, 4101, 73) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 83) + buf_set_byte(b, 4104, 87) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 69) + buf_set_byte(b, 4107, 80) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 76) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 67) + buf_set_byte(b, 4114, 89) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 69) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 70) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 61) + buf_set_byte(b, 4125, 80) + buf_set_byte(b, 4126, 65) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 112) + buf_set_byte(b, 4131, 97) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 61) + buf_set_byte(b, 4135, 49) + buf_set_byte(b, 4136, 52) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 102) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 105) + buf_set_byte(b, 4141, 108) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 48) + buf_set_byte(b, 4144, 10) in
  let _s_pass = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 67) + buf_set_byte(b, 4164, 76) + buf_set_byte(b, 4165, 73) + buf_set_byte(b, 4166, 95) + buf_set_byte(b, 4167, 83) + buf_set_byte(b, 4168, 87) + buf_set_byte(b, 4169, 69) + buf_set_byte(b, 4170, 69) + buf_set_byte(b, 4171, 80) + buf_set_byte(b, 4172, 95) + buf_set_byte(b, 4173, 80) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 76) + buf_set_byte(b, 4176, 73) + buf_set_byte(b, 4177, 67) + buf_set_byte(b, 4178, 89) + buf_set_byte(b, 4179, 61) + buf_set_byte(b, 4180, 80) + buf_set_byte(b, 4181, 65) + buf_set_byte(b, 4182, 83) + buf_set_byte(b, 4183, 83) + buf_set_byte(b, 4184, 10) in
  let _s_err_empty = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 67) + buf_set_byte(b, 4196, 76) + buf_set_byte(b, 4197, 73) + buf_set_byte(b, 4198, 95) + buf_set_byte(b, 4199, 83) + buf_set_byte(b, 4200, 87) + buf_set_byte(b, 4201, 69) + buf_set_byte(b, 4202, 69) + buf_set_byte(b, 4203, 80) + buf_set_byte(b, 4204, 95) + buf_set_byte(b, 4205, 80) + buf_set_byte(b, 4206, 79) + buf_set_byte(b, 4207, 76) + buf_set_byte(b, 4208, 73) + buf_set_byte(b, 4209, 67) + buf_set_byte(b, 4210, 89) + buf_set_byte(b, 4211, 61) + buf_set_byte(b, 4212, 70) + buf_set_byte(b, 4213, 65) + buf_set_byte(b, 4214, 73) + buf_set_byte(b, 4215, 76) + buf_set_byte(b, 4216, 32) + buf_set_byte(b, 4217, 69) + buf_set_byte(b, 4218, 82) + buf_set_byte(b, 4219, 82) + buf_set_byte(b, 4220, 95) + buf_set_byte(b, 4221, 69) + buf_set_byte(b, 4222, 77) + buf_set_byte(b, 4223, 80) + buf_set_byte(b, 4224, 84) + buf_set_byte(b, 4225, 89) + buf_set_byte(b, 4226, 10) in
  let _s_err_fail = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 67) + buf_set_byte(b, 4244, 76) + buf_set_byte(b, 4245, 73) + buf_set_byte(b, 4246, 95) + buf_set_byte(b, 4247, 83) + buf_set_byte(b, 4248, 87) + buf_set_byte(b, 4249, 69) + buf_set_byte(b, 4250, 69) + buf_set_byte(b, 4251, 80) + buf_set_byte(b, 4252, 95) + buf_set_byte(b, 4253, 80) + buf_set_byte(b, 4254, 79) + buf_set_byte(b, 4255, 76) + buf_set_byte(b, 4256, 73) + buf_set_byte(b, 4257, 67) + buf_set_byte(b, 4258, 89) + buf_set_byte(b, 4259, 61) + buf_set_byte(b, 4260, 70) + buf_set_byte(b, 4261, 65) + buf_set_byte(b, 4262, 73) + buf_set_byte(b, 4263, 76) + buf_set_byte(b, 4264, 32) + buf_set_byte(b, 4265, 69) + buf_set_byte(b, 4266, 82) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 95) + buf_set_byte(b, 4269, 70) + buf_set_byte(b, 4270, 65) + buf_set_byte(b, 4271, 73) + buf_set_byte(b, 4272, 76) + buf_set_byte(b, 4273, 10) in
  let _s_err_blk = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 67) + buf_set_byte(b, 4292, 76) + buf_set_byte(b, 4293, 73) + buf_set_byte(b, 4294, 95) + buf_set_byte(b, 4295, 83) + buf_set_byte(b, 4296, 87) + buf_set_byte(b, 4297, 69) + buf_set_byte(b, 4298, 69) + buf_set_byte(b, 4299, 80) + buf_set_byte(b, 4300, 95) + buf_set_byte(b, 4301, 80) + buf_set_byte(b, 4302, 79) + buf_set_byte(b, 4303, 76) + buf_set_byte(b, 4304, 73) + buf_set_byte(b, 4305, 67) + buf_set_byte(b, 4306, 89) + buf_set_byte(b, 4307, 61) + buf_set_byte(b, 4308, 66) + buf_set_byte(b, 4309, 76) + buf_set_byte(b, 4310, 79) + buf_set_byte(b, 4311, 67) + buf_set_byte(b, 4312, 75) + buf_set_byte(b, 4313, 69) + buf_set_byte(b, 4314, 68) + buf_set_byte(b, 4315, 32) + buf_set_byte(b, 4316, 69) + buf_set_byte(b, 4317, 82) + buf_set_byte(b, 4318, 82) + buf_set_byte(b, 4319, 95) + buf_set_byte(b, 4320, 66) + buf_set_byte(b, 4321, 76) + buf_set_byte(b, 4322, 79) + buf_set_byte(b, 4323, 67) + buf_set_byte(b, 4324, 75) + buf_set_byte(b, 4325, 69) + buf_set_byte(b, 4326, 68) + buf_set_byte(b, 4327, 95) + buf_set_byte(b, 4328, 83) + buf_set_byte(b, 4329, 53) + buf_set_byte(b, 4330, 10) in
  let _s_err_arg = buf_set_byte(b, 4336, 69) + buf_set_byte(b, 4337, 82) + buf_set_byte(b, 4338, 82) + buf_set_byte(b, 4339, 95) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 78) + buf_set_byte(b, 4342, 86) + buf_set_byte(b, 4343, 65) + buf_set_byte(b, 4344, 76) + buf_set_byte(b, 4345, 73) + buf_set_byte(b, 4346, 68) + buf_set_byte(b, 4347, 95) + buf_set_byte(b, 4348, 65) + buf_set_byte(b, 4349, 82) + buf_set_byte(b, 4350, 71) + buf_set_byte(b, 4351, 10) in
  let _s_flag_st = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 115) + buf_set_byte(b, 4371, 101) + buf_set_byte(b, 4372, 108) + buf_set_byte(b, 4373, 102) + buf_set_byte(b, 4374, 116) + buf_set_byte(b, 4375, 101) + buf_set_byte(b, 4376, 115) + buf_set_byte(b, 4377, 116) + buf_set_byte(b, 4378, 0) in
  let _s_flag_gate = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 103) + buf_set_byte(b, 4387, 97) + buf_set_byte(b, 4388, 116) + buf_set_byte(b, 4389, 101) + buf_set_byte(b, 4390, 0) in
  (_s_selftest_ok + _s_pass + _s_err_empty + _s_err_fail + _s_err_blk + _s_err_arg + _s_flag_st + _s_flag_gate) != 999999999 ? b : b;

fn sweep_gate(tot:int, pass:int, fail:int, blk:int, skip:int) -> int =
  skip < 0 ? 1 :
  (tot <= 0 ? 1 :
  (fail > 0 ? 2 :
  ((pass + blk + skip) != tot ? 2 :
  (blk > 0 ? 3 : 0))));

fn sw_selftest() -> int =
  (sweep_gate(10, 10, 0, 0, 0) == 0 ? 1 : 0) +
  (sweep_gate(10, 8, 0, 0, 2) == 0 ? 1 : 0) +
  (sweep_gate(0, 0, 0, 0, 0) == 1 ? 1 : 0) +
  (sweep_gate(10, 9, 1, 0, 0) == 2 ? 1 : 0) +
  (sweep_gate(10, 7, 1, 2, 0) == 2 ? 1 : 0) +
  (sweep_gate(10, 8, 0, 2, 0) == 3 ? 1 : 0) +
  (sweep_gate(10, 7, 0, 2, 1) == 3 ? 1 : 0) +
  (sweep_gate(10, 5, 0, 0, 0) == 2 ? 1 : 0) +
  (sweep_gate(1, 1, 0, 0, 0) == 0 ? 1 : 0) +
  (sweep_gate(1, 0, 0, 1, 0) == 3 ? 1 : 0) +
  (sweep_gate(1, 0, 1, 0, 0) == 2 ? 1 : 0) +
  (sweep_gate(1, 0, 0, 0, 1) == 0 ? 1 : 0) +
  (sweep_gate(50, 48, 0, 0, 2) == 0 ? 1 : 0) +
  (sweep_gate(50, 45, 2, 3, 0) == 2 ? 1 : 0);

effect(write)
fn emit_sw(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 25, 0) :
  (code == 1 ? emit_str(b, 4192, 35, 1) :
  (code == 2 ? emit_str(b, 4240, 34, 1) :
  emit_str(b, 4288, 43, 3)));

effect(write)
fn run_sw_gate(b:int) -> int =
  let tot = parse_nn(b, 2) in
  let pass = parse_nn(b, 3) in
  let fail = parse_nn(b, 4) in
  let blk = parse_nn(b, 5) in
  let skip = parse_nn(b, 6) in
  (tot < 0 || pass < 0 || fail < 0 || blk < 0 || skip < 0)
    ? emit_str(b, 4336, 16, 2)
    : emit_sw(b, sweep_gate(tot, pass, fail, blk, skip));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4336, 16, 2) : (
    eq_arg(b, 1, 4368) == 1
      ? (sw_selftest() == 14 ? emit_str(b, 4096, 49, 0) : 1)
      : (eq_arg(b, 1, 4384) == 1 && ac == 7
        ? run_sw_gate(b)
        : emit_str(b, 4336, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
