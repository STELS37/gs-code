// Pure-GS zero-libc policy core for src/native-{vector,affine,layout,motion,curve,material}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mgeom_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



effect(mmap) fn mgeom_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

/// Parses CLI argv[arg_idx] as a non-negative decimal integer.
fn mgeom_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(mgeom_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compares one byte of the staged CLI argument against literal soff.
fn mgeom_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Returns 1 if CLI argv[arg_idx] equals the string literal at soff.
fn mgeom_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(mgeom_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mgeom_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mgeom_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mgeom_init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 71) + buf_set_byte(b, 4101, 69) + buf_set_byte(b, 4102, 79) + buf_set_byte(b, 4103, 77) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 77) + buf_set_byte(b, 4106, 65) + buf_set_byte(b, 4107, 84) + buf_set_byte(b, 4108, 72) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 80) + buf_set_byte(b, 4111, 79) + buf_set_byte(b, 4112, 76) + buf_set_byte(b, 4113, 73) + buf_set_byte(b, 4114, 67) + buf_set_byte(b, 4115, 89) + buf_set_byte(b, 4116, 95) + buf_set_byte(b, 4117, 83) + buf_set_byte(b, 4118, 69) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 70) + buf_set_byte(b, 4121, 84) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 83) + buf_set_byte(b, 4124, 84) + buf_set_byte(b, 4125, 61) + buf_set_byte(b, 4126, 80) + buf_set_byte(b, 4127, 65) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 32) + buf_set_byte(b, 4131, 112) + buf_set_byte(b, 4132, 97) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 115) + buf_set_byte(b, 4135, 61) + buf_set_byte(b, 4136, 49) + buf_set_byte(b, 4137, 52) + buf_set_byte(b, 4138, 32) + buf_set_byte(b, 4139, 102) + buf_set_byte(b, 4140, 97) + buf_set_byte(b, 4141, 105) + buf_set_byte(b, 4142, 108) + buf_set_byte(b, 4143, 61) + buf_set_byte(b, 4144, 48) + buf_set_byte(b, 4145, 10) in
  let _s_ok = buf_set_byte(b, 4160, 77) + buf_set_byte(b, 4161, 74) + buf_set_byte(b, 4162, 83) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 71) + buf_set_byte(b, 4165, 69) + buf_set_byte(b, 4166, 79) + buf_set_byte(b, 4167, 77) + buf_set_byte(b, 4168, 95) + buf_set_byte(b, 4169, 77) + buf_set_byte(b, 4170, 65) + buf_set_byte(b, 4171, 84) + buf_set_byte(b, 4172, 72) + buf_set_byte(b, 4173, 95) + buf_set_byte(b, 4174, 80) + buf_set_byte(b, 4175, 79) + buf_set_byte(b, 4176, 76) + buf_set_byte(b, 4177, 73) + buf_set_byte(b, 4178, 67) + buf_set_byte(b, 4179, 89) + buf_set_byte(b, 4180, 61) + buf_set_byte(b, 4181, 80) + buf_set_byte(b, 4182, 65) + buf_set_byte(b, 4183, 83) + buf_set_byte(b, 4184, 83) + buf_set_byte(b, 4185, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 71) + buf_set_byte(b, 4213, 69) + buf_set_byte(b, 4214, 79) + buf_set_byte(b, 4215, 77) + buf_set_byte(b, 4216, 95) + buf_set_byte(b, 4217, 77) + buf_set_byte(b, 4218, 65) + buf_set_byte(b, 4219, 84) + buf_set_byte(b, 4220, 72) + buf_set_byte(b, 4221, 95) + buf_set_byte(b, 4222, 80) + buf_set_byte(b, 4223, 79) + buf_set_byte(b, 4224, 76) + buf_set_byte(b, 4225, 73) + buf_set_byte(b, 4226, 67) + buf_set_byte(b, 4227, 89) + buf_set_byte(b, 4228, 61) + buf_set_byte(b, 4229, 70) + buf_set_byte(b, 4230, 65) + buf_set_byte(b, 4231, 73) + buf_set_byte(b, 4232, 76) + buf_set_byte(b, 4233, 10) in
  let _s_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 79) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 66) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 68) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 65) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 71) + buf_set_byte(b, 4269, 83) + buf_set_byte(b, 4270, 10) in
  let _s_fst = buf_set_byte(b, 4288, 45) + buf_set_byte(b, 4289, 45) + buf_set_byte(b, 4290, 115) + buf_set_byte(b, 4291, 101) + buf_set_byte(b, 4292, 108) + buf_set_byte(b, 4293, 102) + buf_set_byte(b, 4294, 116) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_fgrid = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 103) + buf_set_byte(b, 4323, 114) + buf_set_byte(b, 4324, 105) + buf_set_byte(b, 4325, 100) + buf_set_byte(b, 4326, 45) + buf_set_byte(b, 4327, 115) + buf_set_byte(b, 4328, 101) + buf_set_byte(b, 4329, 108) + buf_set_byte(b, 4330, 101) + buf_set_byte(b, 4331, 99) + buf_set_byte(b, 4332, 116) + buf_set_byte(b, 4333, 0) in
  let _s_fmat = buf_set_byte(b, 4352, 45) + buf_set_byte(b, 4353, 45) + buf_set_byte(b, 4354, 109) + buf_set_byte(b, 4355, 97) + buf_set_byte(b, 4356, 116) + buf_set_byte(b, 4357, 101) + buf_set_byte(b, 4358, 114) + buf_set_byte(b, 4359, 105) + buf_set_byte(b, 4360, 97) + buf_set_byte(b, 4361, 108) + buf_set_byte(b, 4362, 45) + buf_set_byte(b, 4363, 99) + buf_set_byte(b, 4364, 108) + buf_set_byte(b, 4365, 97) + buf_set_byte(b, 4366, 109) + buf_set_byte(b, 4367, 112) + buf_set_byte(b, 4368, 0) in
  let _s_fcur = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 99) + buf_set_byte(b, 4387, 117) + buf_set_byte(b, 4388, 114) + buf_set_byte(b, 4389, 118) + buf_set_byte(b, 4390, 101) + buf_set_byte(b, 4391, 45) + buf_set_byte(b, 4392, 101) + buf_set_byte(b, 4393, 112) + buf_set_byte(b, 4394, 115) + buf_set_byte(b, 4395, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgrid + _s_fmat + _s_fcur) != 999999999 ? b : b;

/// Checks whether k columns of width min_w with spacing gap fit in avail.
fn grid_fits(k:int, min_w:int, gap:int, avail:int) -> int =
  k * min_w + (k - 1) * gap <= avail ? 1 : 0;

/// Validates grid column, gap, weight, and available width constraints.
fn grid_check(cols:int, min_w:int, gap:int, weight:int, avail:int) -> int =
  (cols < 1 || min_w < 1 || gap < 0 || weight < 1 || avail < 0) ? 0 : (
    let hi = weight < cols ? weight : cols in
    grid_fits(hi, min_w, gap, avail) == 1 ? 1 : (grid_fits(1, min_w, gap, avail) == 1 ? 1 : 0)
  );

/// Validates material opacity and gradient bound clamping invariants.
fn mat_clamp_ok(opacity:int, gx:int, bound:int) -> int =
  (opacity >= 0 && opacity <= 255 && bound >= 0 && gx >= 0 && gx <= bound) ? 1 : 0;

/// Checks whether a curve flatness defect stays within denominator den.
fn curve_flat_ok(defect:int, den:int) -> int =
  (den >= 1 && defect >= 0 && defect <= 4 * 31 * den) ? 1 : 0;

/// Runs built-in geometry math policy assertions and returns pass count.
fn geom_selftest() -> int =
  (grid_check(4, 100, 10, 4, 430) == 1 ? 1 : 0) +
  (grid_check(4, 100, 10, 4, 99) == 0 ? 1 : 0) +
  (grid_check(0, 100, 10, 4, 500) == 0 ? 1 : 0) +
  (grid_check(4, 0, 10, 4, 500) == 0 ? 1 : 0) +
  (grid_check(4, 100, 10, 0, 500) == 0 ? 1 : 0) +
  (grid_fits(3, 100, 10, 320) == 1 ? 1 : 0) +
  (grid_fits(3, 100, 10, 319) == 0 ? 1 : 0) +
  (mat_clamp_ok(255, 100, 1280) == 1 ? 1 : 0) +
  (mat_clamp_ok(256, 100, 1280) == 0 ? 1 : 0) +
  (mat_clamp_ok(128, 1281, 1280) == 0 ? 1 : 0) +
  (curve_flat_ok(124, 1) == 1 ? 1 : 0) +
  (curve_flat_ok(125, 1) == 0 ? 1 : 0) +
  (curve_flat_ok(248, 2) == 1 ? 1 : 0) +
  (curve_flat_ok(10, 0) == 0 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the grid layout policy check.
fn mgeom_run_grid(b:int) -> int =
  let c = mgeom_parse_nn(b, 2) in
  let mw = mgeom_parse_nn(b, 3) in
  let g = mgeom_parse_nn(b, 4) in
  let w = mgeom_parse_nn(b, 5) in
  let a = mgeom_parse_nn(b, 6) in
  (c < 0 || mw < 0 || g < 0 || w < 0 || a < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (grid_check(c, mw, g, w, a) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the material clamp policy check.
fn run_mat(b:int) -> int =
  let op = mgeom_parse_nn(b, 2) in
  let gx = mgeom_parse_nn(b, 3) in
  let bd = mgeom_parse_nn(b, 4) in
  (op < 0 || gx < 0 || bd < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (mat_clamp_ok(op, gx, bd) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the curve flatness policy check.
fn run_cur(b:int) -> int =
  let df = mgeom_parse_nn(b, 2) in
  let dn = mgeom_parse_nn(b, 3) in
  (df < 0 || dn < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (curve_flat_ok(df, dn) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

effect(write, mmap)
/// Dispatches geometry math policy CLI subcommands from argv.
fn mgeom_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mgeom_emit_str(b, 4256, 15, 2) : (
    mgeom_eq_arg(b, 1, 4288) == 1
      ? (geom_selftest() == 14 ? mgeom_emit_str(b, 4096, 50, 0) : 1)
      : (mgeom_eq_arg(b, 1, 4320) == 1 && ac == 7
        ? mgeom_run_grid(b)
        : (mgeom_eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_mat(b)
          : (mgeom_eq_arg(b, 1, 4384) == 1 && ac == 4
            ? run_cur(b)
            : mgeom_emit_str(b, 4256, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mgeom_init_strings(b) in
  bi != 999999999 ? mgeom_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
