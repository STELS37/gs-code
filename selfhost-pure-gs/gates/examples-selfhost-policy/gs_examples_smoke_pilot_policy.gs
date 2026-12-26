// Pure-GS zero-libc policy core for examples/{smoke-std-examples,std-service-pilot/*,universal-std-hello/*}.sh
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
  let _s_st = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 88) + buf_set_byte(b, 4098, 65) + buf_set_byte(b, 4099, 77) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 76) + buf_set_byte(b, 4102, 69) + buf_set_byte(b, 4103, 83) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 83) + buf_set_byte(b, 4106, 77) + buf_set_byte(b, 4107, 79) + buf_set_byte(b, 4108, 75) + buf_set_byte(b, 4109, 69) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 80) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 76) + buf_set_byte(b, 4114, 79) + buf_set_byte(b, 4115, 84) + buf_set_byte(b, 4116, 95) + buf_set_byte(b, 4117, 80) + buf_set_byte(b, 4118, 79) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 73) + buf_set_byte(b, 4121, 67) + buf_set_byte(b, 4122, 89) + buf_set_byte(b, 4123, 95) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 76) + buf_set_byte(b, 4127, 70) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 84) + buf_set_byte(b, 4132, 61) + buf_set_byte(b, 4133, 80) + buf_set_byte(b, 4134, 65) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 83) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 112) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 115) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 49) + buf_set_byte(b, 4144, 50) + buf_set_byte(b, 4145, 32) + buf_set_byte(b, 4146, 102) + buf_set_byte(b, 4147, 97) + buf_set_byte(b, 4148, 105) + buf_set_byte(b, 4149, 108) + buf_set_byte(b, 4150, 61) + buf_set_byte(b, 4151, 48) + buf_set_byte(b, 4152, 10) in
  let _s_ok = buf_set_byte(b, 4168, 69) + buf_set_byte(b, 4169, 88) + buf_set_byte(b, 4170, 65) + buf_set_byte(b, 4171, 77) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 76) + buf_set_byte(b, 4174, 69) + buf_set_byte(b, 4175, 83) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 83) + buf_set_byte(b, 4178, 77) + buf_set_byte(b, 4179, 79) + buf_set_byte(b, 4180, 75) + buf_set_byte(b, 4181, 69) + buf_set_byte(b, 4182, 95) + buf_set_byte(b, 4183, 80) + buf_set_byte(b, 4184, 73) + buf_set_byte(b, 4185, 76) + buf_set_byte(b, 4186, 79) + buf_set_byte(b, 4187, 84) + buf_set_byte(b, 4188, 95) + buf_set_byte(b, 4189, 80) + buf_set_byte(b, 4190, 79) + buf_set_byte(b, 4191, 76) + buf_set_byte(b, 4192, 73) + buf_set_byte(b, 4193, 67) + buf_set_byte(b, 4194, 89) + buf_set_byte(b, 4195, 61) + buf_set_byte(b, 4196, 80) + buf_set_byte(b, 4197, 65) + buf_set_byte(b, 4198, 83) + buf_set_byte(b, 4199, 83) + buf_set_byte(b, 4200, 10) in
  let _s_fail = buf_set_byte(b, 4208, 69) + buf_set_byte(b, 4209, 88) + buf_set_byte(b, 4210, 65) + buf_set_byte(b, 4211, 77) + buf_set_byte(b, 4212, 80) + buf_set_byte(b, 4213, 76) + buf_set_byte(b, 4214, 69) + buf_set_byte(b, 4215, 83) + buf_set_byte(b, 4216, 95) + buf_set_byte(b, 4217, 83) + buf_set_byte(b, 4218, 77) + buf_set_byte(b, 4219, 79) + buf_set_byte(b, 4220, 75) + buf_set_byte(b, 4221, 69) + buf_set_byte(b, 4222, 95) + buf_set_byte(b, 4223, 80) + buf_set_byte(b, 4224, 73) + buf_set_byte(b, 4225, 76) + buf_set_byte(b, 4226, 79) + buf_set_byte(b, 4227, 84) + buf_set_byte(b, 4228, 95) + buf_set_byte(b, 4229, 80) + buf_set_byte(b, 4230, 79) + buf_set_byte(b, 4231, 76) + buf_set_byte(b, 4232, 73) + buf_set_byte(b, 4233, 67) + buf_set_byte(b, 4234, 89) + buf_set_byte(b, 4235, 61) + buf_set_byte(b, 4236, 70) + buf_set_byte(b, 4237, 65) + buf_set_byte(b, 4238, 73) + buf_set_byte(b, 4239, 76) + buf_set_byte(b, 4240, 10) in
  let _s_arg = buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 82) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 58) + buf_set_byte(b, 4254, 66) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 68) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 71) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_fchk = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 99) + buf_set_byte(b, 4307, 104) + buf_set_byte(b, 4308, 101) + buf_set_byte(b, 4309, 99) + buf_set_byte(b, 4310, 107) + buf_set_byte(b, 4311, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

fn smoke_pilot_ok(scripts:int, pilot_ok:int, hello_ok:int, zero_libc:int) -> int =
  (scripts == 5 && pilot_ok == 1 && hello_ok == 1 && zero_libc == 1) ? 1 : 0;

fn p1_selftest() -> int =
  (smoke_pilot_ok(5, 1, 1, 1) == 1 ? 1 : 0) +
  (smoke_pilot_ok(4, 1, 1, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(6, 1, 1, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 0, 1, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 1, 0, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 1, 1, 0) == 0 ? 1 : 0) +
  (smoke_pilot_ok(0, 0, 0, 0) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 2, 1, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 1, 2, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(5, 1, 1, 2) == 0 ? 1 : 0) +
  (smoke_pilot_ok(1, 1, 1, 1) == 0 ? 1 : 0) +
  (smoke_pilot_ok(13, 1, 1, 1) == 0 ? 1 : 0);

effect(write)
fn run_chk(b:int) -> int =
  let s = parse_nn(b, 2) in
  let p = parse_nn(b, 3) in
  let h = parse_nn(b, 4) in
  let z = parse_nn(b, 5) in
  (s < 0 || p < 0 || h < 0 || z < 0)
    ? emit_str(b, 4248, 15, 2)
    : (smoke_pilot_ok(s, p, h, z) == 1
      ? emit_str(b, 4168, 33, 0)
      : emit_str(b, 4208, 33, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4248, 15, 2) : (
    eq_arg(b, 1, 4280) == 1
      ? (p1_selftest() == 12 ? emit_str(b, 4096, 57, 0) : 1)
      : (eq_arg(b, 1, 4304) == 1 && ac == 6
        ? run_chk(b)
        : emit_str(b, 4248, 15, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
