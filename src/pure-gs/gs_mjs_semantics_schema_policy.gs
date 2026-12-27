// Pure-GS zero-libc policy core for src/{native-semantics,zero-dep-schema}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn msem_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



effect(mmap) fn msem_step_parse_nn(b:int, i:int) -> int =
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
fn msem_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(msem_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compares one byte of the staged CLI argument against literal soff.
fn msem_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Returns 1 if CLI argv[arg_idx] equals the string literal at soff.
fn msem_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(msem_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn msem_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = msem_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn msem_init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 83) + buf_set_byte(b, 4101, 69) + buf_set_byte(b, 4102, 77) + buf_set_byte(b, 4103, 65) + buf_set_byte(b, 4104, 78) + buf_set_byte(b, 4105, 84) + buf_set_byte(b, 4106, 73) + buf_set_byte(b, 4107, 67) + buf_set_byte(b, 4108, 83) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 67) + buf_set_byte(b, 4112, 72) + buf_set_byte(b, 4113, 69) + buf_set_byte(b, 4114, 77) + buf_set_byte(b, 4115, 65) + buf_set_byte(b, 4116, 95) + buf_set_byte(b, 4117, 80) + buf_set_byte(b, 4118, 79) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 73) + buf_set_byte(b, 4121, 67) + buf_set_byte(b, 4122, 89) + buf_set_byte(b, 4123, 95) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 69) + buf_set_byte(b, 4126, 76) + buf_set_byte(b, 4127, 70) + buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 69) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 84) + buf_set_byte(b, 4132, 61) + buf_set_byte(b, 4133, 80) + buf_set_byte(b, 4134, 65) + buf_set_byte(b, 4135, 83) + buf_set_byte(b, 4136, 83) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 112) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 115) + buf_set_byte(b, 4141, 115) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 49) + buf_set_byte(b, 4144, 52) + buf_set_byte(b, 4145, 32) + buf_set_byte(b, 4146, 102) + buf_set_byte(b, 4147, 97) + buf_set_byte(b, 4148, 105) + buf_set_byte(b, 4149, 108) + buf_set_byte(b, 4150, 61) + buf_set_byte(b, 4151, 48) + buf_set_byte(b, 4152, 10) in
  let _s_ok = buf_set_byte(b, 4160, 77) + buf_set_byte(b, 4161, 74) + buf_set_byte(b, 4162, 83) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 83) + buf_set_byte(b, 4165, 69) + buf_set_byte(b, 4166, 77) + buf_set_byte(b, 4167, 65) + buf_set_byte(b, 4168, 78) + buf_set_byte(b, 4169, 84) + buf_set_byte(b, 4170, 73) + buf_set_byte(b, 4171, 67) + buf_set_byte(b, 4172, 83) + buf_set_byte(b, 4173, 95) + buf_set_byte(b, 4174, 83) + buf_set_byte(b, 4175, 67) + buf_set_byte(b, 4176, 72) + buf_set_byte(b, 4177, 69) + buf_set_byte(b, 4178, 77) + buf_set_byte(b, 4179, 65) + buf_set_byte(b, 4180, 95) + buf_set_byte(b, 4181, 80) + buf_set_byte(b, 4182, 79) + buf_set_byte(b, 4183, 76) + buf_set_byte(b, 4184, 73) + buf_set_byte(b, 4185, 67) + buf_set_byte(b, 4186, 89) + buf_set_byte(b, 4187, 61) + buf_set_byte(b, 4188, 80) + buf_set_byte(b, 4189, 65) + buf_set_byte(b, 4190, 83) + buf_set_byte(b, 4191, 83) + buf_set_byte(b, 4192, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 83) + buf_set_byte(b, 4213, 69) + buf_set_byte(b, 4214, 77) + buf_set_byte(b, 4215, 65) + buf_set_byte(b, 4216, 78) + buf_set_byte(b, 4217, 84) + buf_set_byte(b, 4218, 73) + buf_set_byte(b, 4219, 67) + buf_set_byte(b, 4220, 83) + buf_set_byte(b, 4221, 95) + buf_set_byte(b, 4222, 83) + buf_set_byte(b, 4223, 67) + buf_set_byte(b, 4224, 72) + buf_set_byte(b, 4225, 69) + buf_set_byte(b, 4226, 77) + buf_set_byte(b, 4227, 65) + buf_set_byte(b, 4228, 95) + buf_set_byte(b, 4229, 80) + buf_set_byte(b, 4230, 79) + buf_set_byte(b, 4231, 76) + buf_set_byte(b, 4232, 73) + buf_set_byte(b, 4233, 67) + buf_set_byte(b, 4234, 89) + buf_set_byte(b, 4235, 61) + buf_set_byte(b, 4236, 70) + buf_set_byte(b, 4237, 65) + buf_set_byte(b, 4238, 73) + buf_set_byte(b, 4239, 76) + buf_set_byte(b, 4240, 10) in
  let _s_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 79) + buf_set_byte(b, 4260, 82) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 66) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 68) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 65) + buf_set_byte(b, 4267, 82) + buf_set_byte(b, 4268, 71) + buf_set_byte(b, 4269, 83) + buf_set_byte(b, 4270, 10) in
  let _s_fst = buf_set_byte(b, 4288, 45) + buf_set_byte(b, 4289, 45) + buf_set_byte(b, 4290, 115) + buf_set_byte(b, 4291, 101) + buf_set_byte(b, 4292, 108) + buf_set_byte(b, 4293, 102) + buf_set_byte(b, 4294, 116) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_fcl = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 99) + buf_set_byte(b, 4323, 108) + buf_set_byte(b, 4324, 97) + buf_set_byte(b, 4325, 117) + buf_set_byte(b, 4326, 115) + buf_set_byte(b, 4327, 101) + buf_set_byte(b, 4328, 45) + buf_set_byte(b, 4329, 107) + buf_set_byte(b, 4330, 105) + buf_set_byte(b, 4331, 110) + buf_set_byte(b, 4332, 100) + buf_set_byte(b, 4333, 0) in
  let _s_fsch = buf_set_byte(b, 4352, 45) + buf_set_byte(b, 4353, 45) + buf_set_byte(b, 4354, 115) + buf_set_byte(b, 4355, 99) + buf_set_byte(b, 4356, 104) + buf_set_byte(b, 4357, 101) + buf_set_byte(b, 4358, 109) + buf_set_byte(b, 4359, 97) + buf_set_byte(b, 4360, 45) + buf_set_byte(b, 4361, 98) + buf_set_byte(b, 4362, 111) + buf_set_byte(b, 4363, 117) + buf_set_byte(b, 4364, 110) + buf_set_byte(b, 4365, 100) + buf_set_byte(b, 4366, 115) + buf_set_byte(b, 4367, 0) in
  let _s_flazy = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 108) + buf_set_byte(b, 4387, 97) + buf_set_byte(b, 4388, 122) + buf_set_byte(b, 4389, 121) + buf_set_byte(b, 4390, 45) + buf_set_byte(b, 4391, 115) + buf_set_byte(b, 4392, 101) + buf_set_byte(b, 4393, 108) + buf_set_byte(b, 4394, 101) + buf_set_byte(b, 4395, 99) + buf_set_byte(b, 4396, 116) + buf_set_byte(b, 4397, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fcl + _s_fsch + _s_flazy) != 999999999 ? b : b;

/// Returns 1 if the semantic clause tag is recognized.
fn clause_valid(tag:int) -> int =
  (tag == 13 || tag == 14 || tag == 15) ? 1 : 0;

/// Checks that schema value val falls within inclusive bounds [lo, hi].
fn schema_bounds_ok(val:int, lo:int, hi:int) -> int =
  (lo <= hi && val >= lo && val <= hi) ? 1 : 0;

/// Evaluates lazy branch selection policy for operator op and condition cond.
fn lazy_select(op:int, cond:int) -> int =
  op == 0 ? (cond != 0 ? 1 : 0) : (op == 1 ? 1 : (0 - 1));

/// Runs built-in semantics/schema policy assertions and returns pass count.
fn sem_selftest() -> int =
  (clause_valid(13) == 1 ? 1 : 0) +
  (clause_valid(14) == 1 ? 1 : 0) +
  (clause_valid(15) == 1 ? 1 : 0) +
  (clause_valid(12) == 0 ? 1 : 0) +
  (clause_valid(16) == 0 ? 1 : 0) +
  (schema_bounds_ok(5, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(0, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(10, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(11, 0, 10) == 0 ? 1 : 0) +
  (schema_bounds_ok(5, 10, 0) == 0 ? 1 : 0) +
  (lazy_select(0, 0) == 0 ? 1 : 0) +
  (lazy_select(0, 1) == 1 ? 1 : 0) +
  (lazy_select(1, 0) == 1 ? 1 : 0) +
  (lazy_select(2, 0) == (0 - 1) ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the clause validity policy check.
fn run_cl(b:int) -> int =
  let t = msem_parse_nn(b, 2) in
  t < 0 ? msem_emit_str(b, 4256, 15, 2)
        : (clause_valid(t) == 1
          ? msem_emit_str(b, 4160, 33, 0)
          : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the schema bounds policy check.
fn run_sch(b:int) -> int =
  let v = msem_parse_nn(b, 2) in
  let lo = msem_parse_nn(b, 3) in
  let hi = msem_parse_nn(b, 4) in
  (v < 0 || lo < 0 || hi < 0)
    ? msem_emit_str(b, 4256, 15, 2)
    : (schema_bounds_ok(v, lo, hi) == 1
      ? msem_emit_str(b, 4160, 33, 0)
      : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the lazy select policy check.
fn run_lazy(b:int) -> int =
  let op = msem_parse_nn(b, 2) in
  let cond = msem_parse_nn(b, 3) in
  let exp = msem_parse_nn(b, 4) in
  (op < 0 || cond < 0 || exp < 0)
    ? msem_emit_str(b, 4256, 15, 2)
    : (lazy_select(op, cond) == exp
      ? msem_emit_str(b, 4160, 33, 0)
      : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Dispatches semantics/schema policy CLI subcommands from argv.
fn msem_dispatch(b:int, ac:int) -> int =
  ac < 2 ? msem_emit_str(b, 4256, 15, 2) : (
    msem_eq_arg(b, 1, 4288) == 1
      ? (sem_selftest() == 14 ? msem_emit_str(b, 4096, 57, 0) : 1)
      : (msem_eq_arg(b, 1, 4320) == 1 && ac == 3
        ? run_cl(b)
        : (msem_eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_sch(b)
          : (msem_eq_arg(b, 1, 4384) == 1 && ac == 5
            ? run_lazy(b)
            : msem_emit_str(b, 4256, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = msem_init_strings(b) in
  bi != 999999999 ? msem_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
