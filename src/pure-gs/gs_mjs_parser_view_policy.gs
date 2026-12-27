// Pure-GS zero-libc policy core for src/native-{parser-graph,parser,source-view,primary-directory}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mpview_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



effect(mmap) fn mpview_step_parse_nn(b:int, i:int) -> int =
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
fn mpview_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(mpview_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compares one byte of the staged CLI argument against literal soff.
fn mpview_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Returns 1 if CLI argv[arg_idx] equals the string literal at soff.
fn mpview_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(mpview_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mpview_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mpview_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mpview_init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 65) + buf_set_byte(b, 4102, 82) + buf_set_byte(b, 4103, 83) + buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 82) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 86) + buf_set_byte(b, 4108, 73) + buf_set_byte(b, 4109, 69) + buf_set_byte(b, 4110, 87) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79) + buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61) + buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105) + buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10) in
  let _s_ok = buf_set_byte(b, 4168, 77) + buf_set_byte(b, 4169, 74) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 65) + buf_set_byte(b, 4174, 82) + buf_set_byte(b, 4175, 83) + buf_set_byte(b, 4176, 69) + buf_set_byte(b, 4177, 82) + buf_set_byte(b, 4178, 95) + buf_set_byte(b, 4179, 86) + buf_set_byte(b, 4180, 73) + buf_set_byte(b, 4181, 69) + buf_set_byte(b, 4182, 87) + buf_set_byte(b, 4183, 95) + buf_set_byte(b, 4184, 80) + buf_set_byte(b, 4185, 79) + buf_set_byte(b, 4186, 76) + buf_set_byte(b, 4187, 73) + buf_set_byte(b, 4188, 67) + buf_set_byte(b, 4189, 89) + buf_set_byte(b, 4190, 61) + buf_set_byte(b, 4191, 80) + buf_set_byte(b, 4192, 65) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 83) + buf_set_byte(b, 4195, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 80) + buf_set_byte(b, 4213, 65) + buf_set_byte(b, 4214, 82) + buf_set_byte(b, 4215, 83) + buf_set_byte(b, 4216, 69) + buf_set_byte(b, 4217, 82) + buf_set_byte(b, 4218, 95) + buf_set_byte(b, 4219, 86) + buf_set_byte(b, 4220, 73) + buf_set_byte(b, 4221, 69) + buf_set_byte(b, 4222, 87) + buf_set_byte(b, 4223, 95) + buf_set_byte(b, 4224, 80) + buf_set_byte(b, 4225, 79) + buf_set_byte(b, 4226, 76) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 67) + buf_set_byte(b, 4229, 89) + buf_set_byte(b, 4230, 61) + buf_set_byte(b, 4231, 70) + buf_set_byte(b, 4232, 65) + buf_set_byte(b, 4233, 73) + buf_set_byte(b, 4234, 76) + buf_set_byte(b, 4235, 10) in
  let _s_arg = buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 82) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 58) + buf_set_byte(b, 4254, 66) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 68) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 71) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_fgram = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 103) + buf_set_byte(b, 4307, 114) + buf_set_byte(b, 4308, 97) + buf_set_byte(b, 4309, 109) + buf_set_byte(b, 4310, 109) + buf_set_byte(b, 4311, 97) + buf_set_byte(b, 4312, 114) + buf_set_byte(b, 4313, 45) + buf_set_byte(b, 4314, 115) + buf_set_byte(b, 4315, 108) + buf_set_byte(b, 4316, 111) + buf_set_byte(b, 4317, 116) + buf_set_byte(b, 4318, 0) in
  let _s_fatom = buf_set_byte(b, 4336, 45) + buf_set_byte(b, 4337, 45) + buf_set_byte(b, 4338, 112) + buf_set_byte(b, 4339, 97) + buf_set_byte(b, 4340, 114) + buf_set_byte(b, 4341, 115) + buf_set_byte(b, 4342, 101) + buf_set_byte(b, 4343, 114) + buf_set_byte(b, 4344, 45) + buf_set_byte(b, 4345, 97) + buf_set_byte(b, 4346, 116) + buf_set_byte(b, 4347, 111) + buf_set_byte(b, 4348, 109) + buf_set_byte(b, 4349, 0) in
  let _s_fspan = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 115) + buf_set_byte(b, 4371, 111) + buf_set_byte(b, 4372, 117) + buf_set_byte(b, 4373, 114) + buf_set_byte(b, 4374, 99) + buf_set_byte(b, 4375, 101) + buf_set_byte(b, 4376, 45) + buf_set_byte(b, 4377, 115) + buf_set_byte(b, 4378, 112) + buf_set_byte(b, 4379, 97) + buf_set_byte(b, 4380, 110) + buf_set_byte(b, 4381, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgram + _s_fatom + _s_fspan) != 999999999 ? b : b;

/// Validates grammar row index and delimiter token slot invariants.
fn grammar_slot_ok(row:int, delim:int) -> int =
  (row >= 0 && row < 3200 && delim >= 2 && delim <= 8) ? 1 : 0;

/// Checks head, parenthesis, and callable flags for a parser atom.
fn parser_atom_ok(head:int, paren:int, callable:int) -> int =
  (head >= 0 && head < 8 && (paren == 0 || paren == 1) && callable >= 0 && callable < 4) ? 1 : 0;

/// Validates that source span [start, end_pos] fits within total length.
fn source_span_ok(start:int, end_pos:int, total:int) -> int =
  (start >= 0 && end_pos > start && end_pos <= total) ? 1 : 0;

/// Runs built-in parser view policy assertions and returns pass count.
fn pv_selftest() -> int =
  (grammar_slot_ok(0, 2) == 1 ? 1 : 0) +
  (grammar_slot_ok(3199, 8) == 1 ? 1 : 0) +
  (grammar_slot_ok(3200, 2) == 0 ? 1 : 0) +
  (grammar_slot_ok(0, 1) == 0 ? 1 : 0) +
  (grammar_slot_ok(0, 9) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 0, 0) == 1 ? 1 : 0) +
  (parser_atom_ok(7, 1, 3) == 1 ? 1 : 0) +
  (parser_atom_ok(8, 0, 0) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 2, 0) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 0, 4) == 0 ? 1 : 0) +
  (source_span_ok(0, 10, 100) == 1 ? 1 : 0) +
  (source_span_ok(10, 10, 100) == 0 ? 1 : 0) +
  (source_span_ok(10, 101, 100) == 0 ? 1 : 0) +
  (source_span_ok(5, 100, 100) == 1 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the grammar slot policy check.
fn run_gram(b:int) -> int =
  let r = mpview_parse_nn(b, 2) in
  let d = mpview_parse_nn(b, 3) in
  (r < 0 || d < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (grammar_slot_ok(r, d) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the parser atom policy check.
fn run_atom(b:int) -> int =
  let h = mpview_parse_nn(b, 2) in
  let p = mpview_parse_nn(b, 3) in
  let c = mpview_parse_nn(b, 4) in
  (h < 0 || p < 0 || c < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (parser_atom_ok(h, p, c) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the source span policy check.
fn run_span(b:int) -> int =
  let s = mpview_parse_nn(b, 2) in
  let e = mpview_parse_nn(b, 3) in
  let t = mpview_parse_nn(b, 4) in
  (s < 0 || e < 0 || t < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (source_span_ok(s, e, t) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Dispatches parser view policy CLI subcommands from argv.
fn mpview_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mpview_emit_str(b, 4248, 15, 2) : (
    mpview_eq_arg(b, 1, 4280) == 1
      ? (pv_selftest() == 14 ? mpview_emit_str(b, 4096, 52, 0) : 1)
      : (mpview_eq_arg(b, 1, 4304) == 1 && ac == 4
        ? run_gram(b)
        : (mpview_eq_arg(b, 1, 4336) == 1 && ac == 5
          ? run_atom(b)
          : (mpview_eq_arg(b, 1, 4368) == 1 && ac == 5
            ? run_span(b)
            : mpview_emit_str(b, 4248, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mpview_init_strings(b) in
  bi != 999999999 ? mpview_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
