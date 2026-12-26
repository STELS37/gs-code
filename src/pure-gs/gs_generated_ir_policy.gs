// Pure-GS zero-libc exact scalar IR parity core for src/generated/native_{affine,layout,motion,vector}.py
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
  let _s_st = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 71) + buf_set_byte(b, 4100, 69) + buf_set_byte(b, 4101, 78) + buf_set_byte(b, 4102, 69) + buf_set_byte(b, 4103, 82) + buf_set_byte(b, 4104, 65) + buf_set_byte(b, 4105, 84) + buf_set_byte(b, 4106, 69) + buf_set_byte(b, 4107, 68) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 73) + buf_set_byte(b, 4110, 82) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79) + buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61) + buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105) + buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10) in
  let _s_ok = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 71) + buf_set_byte(b, 4164, 69) + buf_set_byte(b, 4165, 78) + buf_set_byte(b, 4166, 69) + buf_set_byte(b, 4167, 82) + buf_set_byte(b, 4168, 65) + buf_set_byte(b, 4169, 84) + buf_set_byte(b, 4170, 69) + buf_set_byte(b, 4171, 68) + buf_set_byte(b, 4172, 95) + buf_set_byte(b, 4173, 73) + buf_set_byte(b, 4174, 82) + buf_set_byte(b, 4175, 95) + buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 79) + buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 73) + buf_set_byte(b, 4180, 67) + buf_set_byte(b, 4181, 89) + buf_set_byte(b, 4182, 61) + buf_set_byte(b, 4183, 80) + buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10) in
  let _s_fail = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 71) + buf_set_byte(b, 4196, 69) + buf_set_byte(b, 4197, 78) + buf_set_byte(b, 4198, 69) + buf_set_byte(b, 4199, 82) + buf_set_byte(b, 4200, 65) + buf_set_byte(b, 4201, 84) + buf_set_byte(b, 4202, 69) + buf_set_byte(b, 4203, 68) + buf_set_byte(b, 4204, 95) + buf_set_byte(b, 4205, 73) + buf_set_byte(b, 4206, 82) + buf_set_byte(b, 4207, 95) + buf_set_byte(b, 4208, 80) + buf_set_byte(b, 4209, 79) + buf_set_byte(b, 4210, 76) + buf_set_byte(b, 4211, 73) + buf_set_byte(b, 4212, 67) + buf_set_byte(b, 4213, 89) + buf_set_byte(b, 4214, 61) + buf_set_byte(b, 4215, 70) + buf_set_byte(b, 4216, 65) + buf_set_byte(b, 4217, 73) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 32) + buf_set_byte(b, 4220, 69) + buf_set_byte(b, 4221, 82) + buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 95) + buf_set_byte(b, 4224, 80) + buf_set_byte(b, 4225, 65) + buf_set_byte(b, 4226, 82) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 84) + buf_set_byte(b, 4229, 89) + buf_set_byte(b, 4230, 95) + buf_set_byte(b, 4231, 79) + buf_set_byte(b, 4232, 82) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 80) + buf_set_byte(b, 4235, 82) + buf_set_byte(b, 4236, 69) + buf_set_byte(b, 4237, 67) + buf_set_byte(b, 4238, 79) + buf_set_byte(b, 4239, 78) + buf_set_byte(b, 4240, 68) + buf_set_byte(b, 4241, 10) in
  let _s_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 95) + buf_set_byte(b, 4260, 73) + buf_set_byte(b, 4261, 78) + buf_set_byte(b, 4262, 86) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 76) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 68) + buf_set_byte(b, 4267, 95) + buf_set_byte(b, 4268, 65) + buf_set_byte(b, 4269, 82) + buf_set_byte(b, 4270, 71) + buf_set_byte(b, 4271, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_faff = buf_set_byte(b, 4296, 45) + buf_set_byte(b, 4297, 45) + buf_set_byte(b, 4298, 97) + buf_set_byte(b, 4299, 102) + buf_set_byte(b, 4300, 102) + buf_set_byte(b, 4301, 105) + buf_set_byte(b, 4302, 110) + buf_set_byte(b, 4303, 101) + buf_set_byte(b, 4304, 0) in
  let _s_fgrid = buf_set_byte(b, 4312, 45) + buf_set_byte(b, 4313, 45) + buf_set_byte(b, 4314, 103) + buf_set_byte(b, 4315, 114) + buf_set_byte(b, 4316, 105) + buf_set_byte(b, 4317, 100) + buf_set_byte(b, 4318, 0) in
  let _s_fsm = buf_set_byte(b, 4328, 45) + buf_set_byte(b, 4329, 45) + buf_set_byte(b, 4330, 115) + buf_set_byte(b, 4331, 109) + buf_set_byte(b, 4332, 111) + buf_set_byte(b, 4333, 111) + buf_set_byte(b, 4334, 116) + buf_set_byte(b, 4335, 104) + buf_set_byte(b, 4336, 0) in
  let _s_fcl = buf_set_byte(b, 4344, 45) + buf_set_byte(b, 4345, 45) + buf_set_byte(b, 4346, 99) + buf_set_byte(b, 4347, 108) + buf_set_byte(b, 4348, 97) + buf_set_byte(b, 4349, 109) + buf_set_byte(b, 4350, 112) + buf_set_byte(b, 4351, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_faff + _s_fgrid + _s_fsm + _s_fcl) != 999999999 ? b : b;

fn ir_affine(a:int, b:int, x:int, y:int, t:int) -> int =
  (a * x + b * y) + (1048576 * t);

fn ir_grid(cols:int, min_w:int, gap:int) -> int =
  (cols >= 1 && min_w >= 1 && gap >= 0) ? (cols * (min_w + gap) - gap) : (0 - 1);

fn ir_smooth(t:int) -> int =
  (t >= 0 && t <= 1024) ? (t * t * (3072 - 2 * t)) : (0 - 1);

fn ir_clamp(v:int, lim:int) -> int =
  lim < 0 ? (0 - 1) : (v < 0 ? 0 : (v > lim ? lim : v));

fn ir_selftest() -> int =
  (ir_affine(2, 3, 5, 7, 1) == 1048607 ? 1 : 0) +
  (ir_affine(1, 0, 10, 20, 0) == 10 ? 1 : 0) +
  (ir_affine(0, 1, 10, 20, 2) == 2097172 ? 1 : 0) +
  (ir_grid(4, 220, 16) == 928 ? 1 : 0) +
  (ir_grid(1, 220, 0) == 220 ? 1 : 0) +
  (ir_grid(0, 220, 16) == (0 - 1) ? 1 : 0) +
  (ir_grid(4, 0, 16) == (0 - 1) ? 1 : 0) +
  (ir_smooth(0) == 0 ? 1 : 0) +
  (ir_smooth(512) == 536870912 ? 1 : 0) +
  (ir_smooth(1024) == 1073741824 ? 1 : 0) +
  (ir_smooth(1025) == (0 - 1) ? 1 : 0) +
  (ir_clamp(50, 100) == 50 ? 1 : 0) +
  (ir_clamp(150, 100) == 100 ? 1 : 0) +
  (ir_clamp(0, 100) == 0 ? 1 : 0);

effect(write)
fn run_affine(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  let a6 = parse_nn(b, 6) in
  let a7 = parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? emit_str(b, 4256, 16, 2)
    : (ir_affine(a2, a3, a4, a5, a6) == a7 ? emit_str(b, 4160, 28, 0) : emit_str(b, 4192, 50, 1));

effect(write)
fn run_grid(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  let a5 = parse_nn(b, 5) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0)
    ? emit_str(b, 4256, 16, 2)
    : (ir_grid(a2, a3, a4) == a5 ? emit_str(b, 4160, 28, 0) : emit_str(b, 4192, 50, 1));

effect(write)
fn run_smooth(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  (a2 < 0 || a3 < 0)
    ? emit_str(b, 4256, 16, 2)
    : (ir_smooth(a2) == a3 ? emit_str(b, 4160, 28, 0) : emit_str(b, 4192, 50, 1));

effect(write)
fn run_clamp(b:int) -> int =
  let a2 = parse_nn(b, 2) in
  let a3 = parse_nn(b, 3) in
  let a4 = parse_nn(b, 4) in
  (a2 < 0 || a3 < 0 || a4 < 0)
    ? emit_str(b, 4256, 16, 2)
    : (ir_clamp(a2, a3) == a4 ? emit_str(b, 4160, 28, 0) : emit_str(b, 4192, 50, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4256, 16, 2) : (
    eq_arg(b, 1, 4280) == 1
      ? (ir_selftest() == 14 ? emit_str(b, 4096, 52, 0) : 1)
      : (eq_arg(b, 1, 4296) == 1 && ac == 8 ? run_affine(b) :
        (eq_arg(b, 1, 4312) == 1 && ac == 6 ? run_grid(b) :
        (eq_arg(b, 1, 4328) == 1 && ac == 4 ? run_smooth(b) :
        (eq_arg(b, 1, 4344) == 1 && ac == 5 ? run_clamp(b) :
        emit_str(b, 4256, 16, 2)))))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
