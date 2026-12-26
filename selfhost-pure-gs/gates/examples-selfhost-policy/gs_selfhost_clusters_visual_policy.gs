// Pure-GS zero-libc policy core for selfhost-pure-gs/{visual-semantics,src-clusters}/ non-bundle scripts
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
  let _s_st = buf_set_byte(b, 4096, 83) + buf_set_byte(b, 4097, 69) + buf_set_byte(b, 4098, 76) + buf_set_byte(b, 4099, 70) + buf_set_byte(b, 4100, 72) + buf_set_byte(b, 4101, 79) + buf_set_byte(b, 4102, 83) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 67) + buf_set_byte(b, 4106, 76) + buf_set_byte(b, 4107, 85) + buf_set_byte(b, 4108, 83) + buf_set_byte(b, 4109, 84) + buf_set_byte(b, 4110, 69) + buf_set_byte(b, 4111, 82) + buf_set_byte(b, 4112, 83) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 86) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 85) + buf_set_byte(b, 4118, 65) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 80) + buf_set_byte(b, 4122, 79) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 73) + buf_set_byte(b, 4125, 67) + buf_set_byte(b, 4126, 89) + buf_set_byte(b, 4127, 95) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 76) + buf_set_byte(b, 4131, 70) + buf_set_byte(b, 4132, 84) + buf_set_byte(b, 4133, 69) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 84) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 80) + buf_set_byte(b, 4138, 65) + buf_set_byte(b, 4139, 83) + buf_set_byte(b, 4140, 83) + buf_set_byte(b, 4141, 32) + buf_set_byte(b, 4142, 112) + buf_set_byte(b, 4143, 97) + buf_set_byte(b, 4144, 115) + buf_set_byte(b, 4145, 115) + buf_set_byte(b, 4146, 61) + buf_set_byte(b, 4147, 49) + buf_set_byte(b, 4148, 50) + buf_set_byte(b, 4149, 32) + buf_set_byte(b, 4150, 102) + buf_set_byte(b, 4151, 97) + buf_set_byte(b, 4152, 105) + buf_set_byte(b, 4153, 108) + buf_set_byte(b, 4154, 61) + buf_set_byte(b, 4155, 48) + buf_set_byte(b, 4156, 10) in
  let _s_ok = buf_set_byte(b, 4168, 83) + buf_set_byte(b, 4169, 69) + buf_set_byte(b, 4170, 76) + buf_set_byte(b, 4171, 70) + buf_set_byte(b, 4172, 72) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 83) + buf_set_byte(b, 4175, 84) + buf_set_byte(b, 4176, 95) + buf_set_byte(b, 4177, 67) + buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 85) + buf_set_byte(b, 4180, 83) + buf_set_byte(b, 4181, 84) + buf_set_byte(b, 4182, 69) + buf_set_byte(b, 4183, 82) + buf_set_byte(b, 4184, 83) + buf_set_byte(b, 4185, 95) + buf_set_byte(b, 4186, 86) + buf_set_byte(b, 4187, 73) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 85) + buf_set_byte(b, 4190, 65) + buf_set_byte(b, 4191, 76) + buf_set_byte(b, 4192, 95) + buf_set_byte(b, 4193, 80) + buf_set_byte(b, 4194, 79) + buf_set_byte(b, 4195, 76) + buf_set_byte(b, 4196, 73) + buf_set_byte(b, 4197, 67) + buf_set_byte(b, 4198, 89) + buf_set_byte(b, 4199, 61) + buf_set_byte(b, 4200, 80) + buf_set_byte(b, 4201, 65) + buf_set_byte(b, 4202, 83) + buf_set_byte(b, 4203, 83) + buf_set_byte(b, 4204, 10) in
  let _s_fail = buf_set_byte(b, 4216, 83) + buf_set_byte(b, 4217, 69) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 70) + buf_set_byte(b, 4220, 72) + buf_set_byte(b, 4221, 79) + buf_set_byte(b, 4222, 83) + buf_set_byte(b, 4223, 84) + buf_set_byte(b, 4224, 95) + buf_set_byte(b, 4225, 67) + buf_set_byte(b, 4226, 76) + buf_set_byte(b, 4227, 85) + buf_set_byte(b, 4228, 83) + buf_set_byte(b, 4229, 84) + buf_set_byte(b, 4230, 69) + buf_set_byte(b, 4231, 82) + buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 86) + buf_set_byte(b, 4235, 73) + buf_set_byte(b, 4236, 83) + buf_set_byte(b, 4237, 85) + buf_set_byte(b, 4238, 65) + buf_set_byte(b, 4239, 76) + buf_set_byte(b, 4240, 95) + buf_set_byte(b, 4241, 80) + buf_set_byte(b, 4242, 79) + buf_set_byte(b, 4243, 76) + buf_set_byte(b, 4244, 73) + buf_set_byte(b, 4245, 67) + buf_set_byte(b, 4246, 89) + buf_set_byte(b, 4247, 61) + buf_set_byte(b, 4248, 70) + buf_set_byte(b, 4249, 65) + buf_set_byte(b, 4250, 73) + buf_set_byte(b, 4251, 76) + buf_set_byte(b, 4252, 10) in
  let _s_arg = buf_set_byte(b, 4264, 69) + buf_set_byte(b, 4265, 82) + buf_set_byte(b, 4266, 82) + buf_set_byte(b, 4267, 79) + buf_set_byte(b, 4268, 82) + buf_set_byte(b, 4269, 58) + buf_set_byte(b, 4270, 66) + buf_set_byte(b, 4271, 65) + buf_set_byte(b, 4272, 68) + buf_set_byte(b, 4273, 95) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 82) + buf_set_byte(b, 4276, 71) + buf_set_byte(b, 4277, 83) + buf_set_byte(b, 4278, 10) in
  let _s_fst = buf_set_byte(b, 4296, 45) + buf_set_byte(b, 4297, 45) + buf_set_byte(b, 4298, 115) + buf_set_byte(b, 4299, 101) + buf_set_byte(b, 4300, 108) + buf_set_byte(b, 4301, 102) + buf_set_byte(b, 4302, 116) + buf_set_byte(b, 4303, 101) + buf_set_byte(b, 4304, 115) + buf_set_byte(b, 4305, 116) + buf_set_byte(b, 4306, 0) in
  let _s_fchk = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 99) + buf_set_byte(b, 4323, 104) + buf_set_byte(b, 4324, 101) + buf_set_byte(b, 4325, 99) + buf_set_byte(b, 4326, 107) + buf_set_byte(b, 4327, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

fn sh_cv_ok(vis_ok:int, cutover_ok:int, bundles_excluded:int, runners:int) -> int =
  (vis_ok == 1 && cutover_ok == 1 && bundles_excluded == 1 && runners >= 30) ? 1 : 0;

fn p4_selftest() -> int =
  (sh_cv_ok(1, 1, 1, 36) == 1 ? 1 : 0) +
  (sh_cv_ok(1, 1, 1, 30) == 1 ? 1 : 0) +
  (sh_cv_ok(1, 1, 1, 29) == 0 ? 1 : 0) +
  (sh_cv_ok(0, 1, 1, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 0, 1, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 1, 0, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(0, 0, 0, 0) == 0 ? 1 : 0) +
  (sh_cv_ok(2, 1, 1, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 2, 1, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 1, 2, 36) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 1, 1, 0) == 0 ? 1 : 0) +
  (sh_cv_ok(1, 1, 1, 100) == 1 ? 1 : 0);

effect(write)
fn run_chk(b:int) -> int =
  let v = parse_nn(b, 2) in
  let c = parse_nn(b, 3) in
  let e = parse_nn(b, 4) in
  let r = parse_nn(b, 5) in
  (v < 0 || c < 0 || e < 0 || r < 0)
    ? emit_str(b, 4264, 15, 2)
    : (sh_cv_ok(v, c, e, r) == 1
      ? emit_str(b, 4168, 37, 0)
      : emit_str(b, 4216, 37, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4264, 15, 2) : (
    eq_arg(b, 1, 4296) == 1
      ? (p4_selftest() == 12 ? emit_str(b, 4096, 61, 0) : 1)
      : (eq_arg(b, 1, 4320) == 1 && ac == 6
        ? run_chk(b)
        : emit_str(b, 4264, 15, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
