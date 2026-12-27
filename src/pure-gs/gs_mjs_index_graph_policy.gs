// Pure-GS zero-libc policy core for src/{graph,native-path,native-ordered-page,native-index-search,native-module-index}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn midx_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



effect(mmap) fn midx_step_parse_nn(b:int, i:int) -> int =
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
fn midx_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(midx_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compares one byte of the staged CLI argument against literal soff.
fn midx_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Returns 1 if CLI argv[arg_idx] equals the string literal at soff.
fn midx_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(midx_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn midx_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = midx_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn midx_init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 73) + buf_set_byte(b, 4101, 78) + buf_set_byte(b, 4102, 68) + buf_set_byte(b, 4103, 69) + buf_set_byte(b, 4104, 88) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 71) + buf_set_byte(b, 4107, 82) + buf_set_byte(b, 4108, 65) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 72) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79) + buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61) + buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105) + buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10) in
  let _s_ok = buf_set_byte(b, 4160, 77) + buf_set_byte(b, 4161, 74) + buf_set_byte(b, 4162, 83) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 73) + buf_set_byte(b, 4165, 78) + buf_set_byte(b, 4166, 68) + buf_set_byte(b, 4167, 69) + buf_set_byte(b, 4168, 88) + buf_set_byte(b, 4169, 95) + buf_set_byte(b, 4170, 71) + buf_set_byte(b, 4171, 82) + buf_set_byte(b, 4172, 65) + buf_set_byte(b, 4173, 80) + buf_set_byte(b, 4174, 72) + buf_set_byte(b, 4175, 95) + buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 79) + buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 73) + buf_set_byte(b, 4180, 67) + buf_set_byte(b, 4181, 89) + buf_set_byte(b, 4182, 61) + buf_set_byte(b, 4183, 80) + buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 73) + buf_set_byte(b, 4213, 78) + buf_set_byte(b, 4214, 68) + buf_set_byte(b, 4215, 69) + buf_set_byte(b, 4216, 88) + buf_set_byte(b, 4217, 95) + buf_set_byte(b, 4218, 71) + buf_set_byte(b, 4219, 82) + buf_set_byte(b, 4220, 65) + buf_set_byte(b, 4221, 80) + buf_set_byte(b, 4222, 72) + buf_set_byte(b, 4223, 95) + buf_set_byte(b, 4224, 80) + buf_set_byte(b, 4225, 79) + buf_set_byte(b, 4226, 76) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 67) + buf_set_byte(b, 4229, 89) + buf_set_byte(b, 4230, 61) + buf_set_byte(b, 4231, 70) + buf_set_byte(b, 4232, 65) + buf_set_byte(b, 4233, 73) + buf_set_byte(b, 4234, 76) + buf_set_byte(b, 4235, 10) in
  let _s_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 79) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 66) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 68) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 65) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 71) + buf_set_byte(b, 4269, 83) + buf_set_byte(b, 4270, 10) in
  let _s_fst = buf_set_byte(b, 4288, 45) + buf_set_byte(b, 4289, 45) + buf_set_byte(b, 4290, 115) + buf_set_byte(b, 4291, 101) + buf_set_byte(b, 4292, 108) + buf_set_byte(b, 4293, 102) + buf_set_byte(b, 4294, 116) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_fpath = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 112) + buf_set_byte(b, 4323, 97) + buf_set_byte(b, 4324, 116) + buf_set_byte(b, 4325, 104) + buf_set_byte(b, 4326, 45) + buf_set_byte(b, 4327, 97) + buf_set_byte(b, 4328, 114) + buf_set_byte(b, 4329, 105) + buf_set_byte(b, 4330, 116) + buf_set_byte(b, 4331, 121) + buf_set_byte(b, 4332, 0) in
  let _s_fpage = buf_set_byte(b, 4352, 45) + buf_set_byte(b, 4353, 45) + buf_set_byte(b, 4354, 111) + buf_set_byte(b, 4355, 114) + buf_set_byte(b, 4356, 100) + buf_set_byte(b, 4357, 101) + buf_set_byte(b, 4358, 114) + buf_set_byte(b, 4359, 101) + buf_set_byte(b, 4360, 100) + buf_set_byte(b, 4361, 45) + buf_set_byte(b, 4362, 112) + buf_set_byte(b, 4363, 97) + buf_set_byte(b, 4364, 103) + buf_set_byte(b, 4365, 101) + buf_set_byte(b, 4366, 0) in
  let _s_fwin = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 105) + buf_set_byte(b, 4387, 110) + buf_set_byte(b, 4388, 100) + buf_set_byte(b, 4389, 101) + buf_set_byte(b, 4390, 120) + buf_set_byte(b, 4391, 45) + buf_set_byte(b, 4392, 119) + buf_set_byte(b, 4393, 105) + buf_set_byte(b, 4394, 110) + buf_set_byte(b, 4395, 100) + buf_set_byte(b, 4396, 111) + buf_set_byte(b, 4397, 119) + buf_set_byte(b, 4398, 0) in
  let _s_fmod = buf_set_byte(b, 4416, 45) + buf_set_byte(b, 4417, 45) + buf_set_byte(b, 4418, 109) + buf_set_byte(b, 4419, 111) + buf_set_byte(b, 4420, 100) + buf_set_byte(b, 4421, 45) + buf_set_byte(b, 4422, 105) + buf_set_byte(b, 4423, 110) + buf_set_byte(b, 4424, 100) + buf_set_byte(b, 4425, 101) + buf_set_byte(b, 4426, 120) + buf_set_byte(b, 4427, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fpath + _s_fpage + _s_fwin + _s_fmod) != 999999999 ? b : b;

/// Returns expected coordinate arity for path command kind 0..3.
fn path_arity(kind:int) -> int =
  kind == 0 ? 2 : (kind == 1 ? 2 : (kind == 2 ? 6 : (kind == 3 ? 0 : (0 - 1))));

/// Validates start, stride, count, and length bounds for an ordered index page.
fn ordered_page_ok(start:int, stride:int, n:int, len:int) -> int =
  (start >= 0 && start <= 1 && (stride == 1 || stride == 2) && n >= 0 && n <= 128 && len >= 0 && len <= 128 &&
    (n == 0 || start + stride * (n - 1) < len)) ? 1 : 0;

/// Validates count, entry byte size, and row bounds for an index window.
fn index_window_ok(count:int, entry_bytes:int, rows:int) -> int =
  (count >= 0 && count <= 256 && entry_bytes >= 36 && entry_bytes <= 164 &&
    (entry_bytes % 4) == 0 && rows >= 0 && rows <= 2048 && rows * entry_bytes <= 65536) ? 1 : 0;

/// Validates modular index bounds (n, count, total).
fn mod_index_ok(n:int, count:int, total:int) -> int =
  (n >= 0 && count >= 0 && count <= 2 * n && total >= 0 && total <= count) ? 1 : 0;

/// Runs built-in index graph policy assertions and returns pass count.
fn idx_selftest() -> int =
  (path_arity(0) == 2 ? 1 : 0) +
  (path_arity(2) == 6 ? 1 : 0) +
  (path_arity(3) == 0 ? 1 : 0) +
  (path_arity(4) == (0 - 1) ? 1 : 0) +
  (ordered_page_ok(0, 1, 128, 128) == 1 ? 1 : 0) +
  (ordered_page_ok(1, 2, 64, 128) == 1 ? 1 : 0) +
  (ordered_page_ok(1, 2, 65, 128) == 0 ? 1 : 0) +
  (ordered_page_ok(0, 3, 1, 128) == 0 ? 1 : 0) +
  (index_window_ok(256, 36, 1820) == 1 ? 1 : 0) +
  (index_window_ok(256, 38, 100) == 0 ? 1 : 0) +
  (index_window_ok(257, 36, 100) == 0 ? 1 : 0) +
  (index_window_ok(10, 64, 1025) == 0 ? 1 : 0) +
  (mod_index_ok(10, 20, 5) == 1 ? 1 : 0) +
  (mod_index_ok(10, 21, 5) == 0 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the path arity policy check.
fn run_path(b:int) -> int =
  let k = midx_parse_nn(b, 2) in
  let e = midx_parse_nn(b, 3) in
  (k < 0 || e < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (path_arity(k) == e
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the ordered page policy check.
fn run_page(b:int) -> int =
  let s = midx_parse_nn(b, 2) in
  let st = midx_parse_nn(b, 3) in
  let n = midx_parse_nn(b, 4) in
  let l = midx_parse_nn(b, 5) in
  (s < 0 || st < 0 || n < 0 || l < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (ordered_page_ok(s, st, n, l) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the index window policy check.
fn run_win(b:int) -> int =
  let c = midx_parse_nn(b, 2) in
  let eb = midx_parse_nn(b, 3) in
  let r = midx_parse_nn(b, 4) in
  (c < 0 || eb < 0 || r < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (index_window_ok(c, eb, r) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the modular index policy check.
fn run_mod(b:int) -> int =
  let n = midx_parse_nn(b, 2) in
  let c = midx_parse_nn(b, 3) in
  let t = midx_parse_nn(b, 4) in
  (n < 0 || c < 0 || t < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (mod_index_ok(n, c, t) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Dispatches index graph policy CLI subcommands from argv.
fn midx_dispatch(b:int, ac:int) -> int =
  ac < 2 ? midx_emit_str(b, 4256, 15, 2) : (
    midx_eq_arg(b, 1, 4288) == 1
      ? (idx_selftest() == 14 ? midx_emit_str(b, 4096, 52, 0) : 1)
      : (midx_eq_arg(b, 1, 4320) == 1 && ac == 4
        ? run_path(b)
        : (midx_eq_arg(b, 1, 4352) == 1 && ac == 6
          ? run_page(b)
          : (midx_eq_arg(b, 1, 4384) == 1 && ac == 5
            ? run_win(b)
            : (midx_eq_arg(b, 1, 4416) == 1 && ac == 5
              ? run_mod(b)
              : midx_emit_str(b, 4256, 15, 2)))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = midx_init_strings(b) in
  bi != 999999999 ? midx_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
