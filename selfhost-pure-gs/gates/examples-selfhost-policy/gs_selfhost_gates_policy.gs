// Pure-GS zero-libc policy core for selfhost-pure-gs/gates/* (5 gate scripts incl. parity-3775)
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
  let _s_st = buf_set_byte(b, 4096, 83) + buf_set_byte(b, 4097, 69) + buf_set_byte(b, 4098, 76) + buf_set_byte(b, 4099, 70) + buf_set_byte(b, 4100, 72) + buf_set_byte(b, 4101, 79) + buf_set_byte(b, 4102, 83) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 71) + buf_set_byte(b, 4106, 65) + buf_set_byte(b, 4107, 84) + buf_set_byte(b, 4108, 69) + buf_set_byte(b, 4109, 83) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 80) + buf_set_byte(b, 4112, 79) + buf_set_byte(b, 4113, 76) + buf_set_byte(b, 4114, 73) + buf_set_byte(b, 4115, 67) + buf_set_byte(b, 4116, 89) + buf_set_byte(b, 4117, 95) + buf_set_byte(b, 4118, 83) + buf_set_byte(b, 4119, 69) + buf_set_byte(b, 4120, 76) + buf_set_byte(b, 4121, 70) + buf_set_byte(b, 4122, 84) + buf_set_byte(b, 4123, 69) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 84) + buf_set_byte(b, 4126, 61) + buf_set_byte(b, 4127, 80) + buf_set_byte(b, 4128, 65) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 32) + buf_set_byte(b, 4132, 112) + buf_set_byte(b, 4133, 97) + buf_set_byte(b, 4134, 115) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 49) + buf_set_byte(b, 4138, 50) + buf_set_byte(b, 4139, 32) + buf_set_byte(b, 4140, 102) + buf_set_byte(b, 4141, 97) + buf_set_byte(b, 4142, 105) + buf_set_byte(b, 4143, 108) + buf_set_byte(b, 4144, 61) + buf_set_byte(b, 4145, 48) + buf_set_byte(b, 4146, 10) in
  let _s_ok = buf_set_byte(b, 4168, 83) + buf_set_byte(b, 4169, 69) + buf_set_byte(b, 4170, 76) + buf_set_byte(b, 4171, 70) + buf_set_byte(b, 4172, 72) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 83) + buf_set_byte(b, 4175, 84) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 71) + buf_set_byte(b, 4178, 65) + buf_set_byte(b, 4179, 84) + buf_set_byte(b, 4180, 69) + buf_set_byte(b, 4181, 83) + buf_set_byte(b, 4182, 95) + buf_set_byte(b, 4183, 80) + buf_set_byte(b, 4184, 79) + buf_set_byte(b, 4185, 76) + buf_set_byte(b, 4186, 73) + buf_set_byte(b, 4187, 67) + buf_set_byte(b, 4188, 89) + buf_set_byte(b, 4189, 61) + buf_set_byte(b, 4190, 80) + buf_set_byte(b, 4191, 65) + buf_set_byte(b, 4192, 83) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 10) in
  let _s_fail = buf_set_byte(b, 4208, 83) + buf_set_byte(b, 4209, 69) + buf_set_byte(b, 4210, 76) + buf_set_byte(b, 4211, 70) + buf_set_byte(b, 4212, 72) + buf_set_byte(b, 4213, 79) + buf_set_byte(b, 4214, 83) + buf_set_byte(b, 4215, 84) + buf_set_byte(b, 4216, 95) + buf_set_byte(b, 4217, 71) + buf_set_byte(b, 4218, 65) + buf_set_byte(b, 4219, 84) + buf_set_byte(b, 4220, 69) + buf_set_byte(b, 4221, 83) + buf_set_byte(b, 4222, 95) + buf_set_byte(b, 4223, 80) + buf_set_byte(b, 4224, 79) + buf_set_byte(b, 4225, 76) + buf_set_byte(b, 4226, 73) + buf_set_byte(b, 4227, 67) + buf_set_byte(b, 4228, 89) + buf_set_byte(b, 4229, 61) + buf_set_byte(b, 4230, 70) + buf_set_byte(b, 4231, 65) + buf_set_byte(b, 4232, 73) + buf_set_byte(b, 4233, 76) + buf_set_byte(b, 4234, 10) in
  let _s_arg = buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 82) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 58) + buf_set_byte(b, 4254, 66) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 68) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 71) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_fchk = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 99) + buf_set_byte(b, 4307, 104) + buf_set_byte(b, 4308, 101) + buf_set_byte(b, 4309, 99) + buf_set_byte(b, 4310, 107) + buf_set_byte(b, 4311, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

fn sh_gates_ok(passed:int, total:int, parity_n:int, seccomp_ok:int) -> int =
  (total == 5 && passed == 5 && parity_n == 3775 && seccomp_ok == 1) ? 1 : 0;

fn p3_selftest() -> int =
  (sh_gates_ok(5, 5, 3775, 1) == 1 ? 1 : 0) +
  (sh_gates_ok(4, 5, 3775, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 4, 3775, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 6, 3775, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 5, 3774, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 5, 3776, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 5, 3775, 0) == 0 ? 1 : 0) +
  (sh_gates_ok(0, 5, 0, 0) == 0 ? 1 : 0) +
  (sh_gates_ok(6, 5, 3775, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 5, 3775, 2) == 0 ? 1 : 0) +
  (sh_gates_ok(5, 5, 1000, 1) == 0 ? 1 : 0) +
  (sh_gates_ok(4, 4, 3775, 1) == 0 ? 1 : 0);

effect(write)
fn run_chk(b:int) -> int =
  let p = parse_nn(b, 2) in
  let t = parse_nn(b, 3) in
  let n = parse_nn(b, 4) in
  let s = parse_nn(b, 5) in
  (p < 0 || t < 0 || n < 0 || s < 0)
    ? emit_str(b, 4248, 15, 2)
    : (sh_gates_ok(p, t, n, s) == 1
      ? emit_str(b, 4168, 27, 0)
      : emit_str(b, 4208, 27, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4248, 15, 2) : (
    eq_arg(b, 1, 4280) == 1
      ? (p3_selftest() == 12 ? emit_str(b, 4096, 51, 0) : 1)
      : (eq_arg(b, 1, 4304) == 1 && ac == 6
        ? run_chk(b)
        : emit_str(b, 4248, 15, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
