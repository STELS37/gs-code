// Pure-GS zero-libc policy core for src/native-{raster-geometry,raster-pixels,linear}.mjs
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
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 82) + buf_set_byte(b, 4101, 65) + buf_set_byte(b, 4102, 83) + buf_set_byte(b, 4103, 84) + buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 82) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 80) + buf_set_byte(b, 4108, 79) + buf_set_byte(b, 4109, 76) + buf_set_byte(b, 4110, 73) + buf_set_byte(b, 4111, 67) + buf_set_byte(b, 4112, 89) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 83) + buf_set_byte(b, 4115, 69) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 70) + buf_set_byte(b, 4118, 84) + buf_set_byte(b, 4119, 69) + buf_set_byte(b, 4120, 83) + buf_set_byte(b, 4121, 84) + buf_set_byte(b, 4122, 61) + buf_set_byte(b, 4123, 80) + buf_set_byte(b, 4124, 65) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 83) + buf_set_byte(b, 4127, 32) + buf_set_byte(b, 4128, 112) + buf_set_byte(b, 4129, 97) + buf_set_byte(b, 4130, 115) + buf_set_byte(b, 4131, 115) + buf_set_byte(b, 4132, 61) + buf_set_byte(b, 4133, 49) + buf_set_byte(b, 4134, 52) + buf_set_byte(b, 4135, 32) + buf_set_byte(b, 4136, 102) + buf_set_byte(b, 4137, 97) + buf_set_byte(b, 4138, 105) + buf_set_byte(b, 4139, 108) + buf_set_byte(b, 4140, 61) + buf_set_byte(b, 4141, 48) + buf_set_byte(b, 4142, 10) in
  let _s_ok = buf_set_byte(b, 4160, 77) + buf_set_byte(b, 4161, 74) + buf_set_byte(b, 4162, 83) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 82) + buf_set_byte(b, 4165, 65) + buf_set_byte(b, 4166, 83) + buf_set_byte(b, 4167, 84) + buf_set_byte(b, 4168, 69) + buf_set_byte(b, 4169, 82) + buf_set_byte(b, 4170, 95) + buf_set_byte(b, 4171, 80) + buf_set_byte(b, 4172, 79) + buf_set_byte(b, 4173, 76) + buf_set_byte(b, 4174, 73) + buf_set_byte(b, 4175, 67) + buf_set_byte(b, 4176, 89) + buf_set_byte(b, 4177, 61) + buf_set_byte(b, 4178, 80) + buf_set_byte(b, 4179, 65) + buf_set_byte(b, 4180, 83) + buf_set_byte(b, 4181, 83) + buf_set_byte(b, 4182, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 82) + buf_set_byte(b, 4213, 65) + buf_set_byte(b, 4214, 83) + buf_set_byte(b, 4215, 84) + buf_set_byte(b, 4216, 69) + buf_set_byte(b, 4217, 82) + buf_set_byte(b, 4218, 95) + buf_set_byte(b, 4219, 80) + buf_set_byte(b, 4220, 79) + buf_set_byte(b, 4221, 76) + buf_set_byte(b, 4222, 73) + buf_set_byte(b, 4223, 67) + buf_set_byte(b, 4224, 89) + buf_set_byte(b, 4225, 61) + buf_set_byte(b, 4226, 70) + buf_set_byte(b, 4227, 65) + buf_set_byte(b, 4228, 73) + buf_set_byte(b, 4229, 76) + buf_set_byte(b, 4230, 10) in
  let _s_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 79) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 66) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 68) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 65) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 71) + buf_set_byte(b, 4269, 83) + buf_set_byte(b, 4270, 10) in
  let _s_fst = buf_set_byte(b, 4288, 45) + buf_set_byte(b, 4289, 45) + buf_set_byte(b, 4290, 115) + buf_set_byte(b, 4291, 101) + buf_set_byte(b, 4292, 108) + buf_set_byte(b, 4293, 102) + buf_set_byte(b, 4294, 116) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_fgeo = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 103) + buf_set_byte(b, 4323, 101) + buf_set_byte(b, 4324, 111) + buf_set_byte(b, 4325, 109) + buf_set_byte(b, 4326, 45) + buf_set_byte(b, 4327, 99) + buf_set_byte(b, 4328, 111) + buf_set_byte(b, 4329, 111) + buf_set_byte(b, 4330, 114) + buf_set_byte(b, 4331, 100) + buf_set_byte(b, 4332, 0) in
  let _s_fpix = buf_set_byte(b, 4352, 45) + buf_set_byte(b, 4353, 45) + buf_set_byte(b, 4354, 112) + buf_set_byte(b, 4355, 105) + buf_set_byte(b, 4356, 120) + buf_set_byte(b, 4357, 101) + buf_set_byte(b, 4358, 108) + buf_set_byte(b, 4359, 45) + buf_set_byte(b, 4360, 98) + buf_set_byte(b, 4361, 117) + buf_set_byte(b, 4362, 100) + buf_set_byte(b, 4363, 103) + buf_set_byte(b, 4364, 101) + buf_set_byte(b, 4365, 116) + buf_set_byte(b, 4366, 0) in
  let _s_flin = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 108) + buf_set_byte(b, 4387, 105) + buf_set_byte(b, 4388, 110) + buf_set_byte(b, 4389, 101) + buf_set_byte(b, 4390, 97) + buf_set_byte(b, 4391, 114) + buf_set_byte(b, 4392, 45) + buf_set_byte(b, 4393, 99) + buf_set_byte(b, 4394, 111) + buf_set_byte(b, 4395, 112) + buf_set_byte(b, 4396, 114) + buf_set_byte(b, 4397, 105) + buf_set_byte(b, 4398, 109) + buf_set_byte(b, 4399, 101) + buf_set_byte(b, 4400, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgeo + _s_fpix + _s_flin) != 999999999 ? b : b;

fn geom_coord_ok(enc:int) -> int =
  (enc >= 0 && enc <= 16777215) ? 1 : 0;

fn pixel_budget_ok(samples:int, cmds:int, phase_end:int) -> int =
  (samples >= 0 && samples <= 4096 && cmds >= 0 && cmds <= 256 && phase_end >= 6912 && phase_end <= 12224) ? 1 : 0;

fn gcd_step(b:int, i:int) -> int =
  let bv = rd64(b, 8) in
  bv == 0 ? b : (
    let av = rd64(b, 0) in
    let r = av % bv in
    let z = wr64(b, 0, bv) + wr64(b, 8, r) in
    z != 999999999 ? b : b
  );

fn gcd_val(b:int, a:int, c:int) -> int =
  let z = wr64(b, 0, a) + wr64(b, 8, c) in
  let z1 = z != 999999999 ? iterate(gcd_step, 64, b) : 0 in
  z1 != 999999999 ? rd64(b, 0) : 0;

fn rast_selftest(b:int) -> int =
  (geom_coord_ok(0) == 1 ? 1 : 0) +
  (geom_coord_ok(8388608) == 1 ? 1 : 0) +
  (geom_coord_ok(16777215) == 1 ? 1 : 0) +
  (geom_coord_ok(16777216) == 0 ? 1 : 0) +
  (pixel_budget_ok(4096, 256, 6912) == 1 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 12224) == 1 ? 1 : 0) +
  (pixel_budget_ok(4097, 16, 6912) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 257, 6912) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 6911) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 12225) == 0 ? 1 : 0) +
  (gcd_val(b, 12, 18) == 6 ? 1 : 0) +
  (gcd_val(b, 17, 13) == 1 ? 1 : 0) +
  (gcd_val(b, 0, 5) == 5 ? 1 : 0) +
  (gcd_val(b, 100, 25) == 25 ? 1 : 0);

effect(write)
fn run_geo(b:int) -> int =
  let v = parse_nn(b, 2) in
  v < 0 ? emit_str(b, 4256, 15, 2)
        : (geom_coord_ok(v) == 1
          ? emit_str(b, 4160, 23, 0)
          : emit_str(b, 4208, 23, 1));

effect(write)
fn run_pix(b:int) -> int =
  let s = parse_nn(b, 2) in
  let c = parse_nn(b, 3) in
  let p = parse_nn(b, 4) in
  (s < 0 || c < 0 || p < 0)
    ? emit_str(b, 4256, 15, 2)
    : (pixel_budget_ok(s, c, p) == 1
      ? emit_str(b, 4160, 23, 0)
      : emit_str(b, 4208, 23, 1));

effect(write)
fn run_lin(b:int) -> int =
  let a = parse_nn(b, 2) in
  let c = parse_nn(b, 3) in
  (a < 0 || c < 0)
    ? emit_str(b, 4256, 15, 2)
    : (gcd_val(b, a, c) == 1
      ? emit_str(b, 4160, 23, 0)
      : emit_str(b, 4208, 23, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4256, 15, 2) : (
    eq_arg(b, 1, 4288) == 1
      ? (rast_selftest(b) == 14 ? emit_str(b, 4096, 47, 0) : 1)
      : (eq_arg(b, 1, 4320) == 1 && ac == 3
        ? run_geo(b)
        : (eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_pix(b)
          : (eq_arg(b, 1, 4384) == 1 && ac == 4
            ? run_lin(b)
            : emit_str(b, 4256, 15, 2))))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
