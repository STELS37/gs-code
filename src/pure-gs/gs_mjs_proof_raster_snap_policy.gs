// Pure-GS zero-libc policy core for src/{native-proof,native-raster,native-record-buffer,snapshot}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mprsn_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



effect(mmap) fn mprsn_step_parse_nn(b:int, i:int) -> int =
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
fn mprsn_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(mprsn_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compares one byte of the staged CLI argument against literal soff.
fn mprsn_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Returns 1 if CLI argv[arg_idx] equals the string literal at soff.
fn mprsn_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(mprsn_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mprsn_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mprsn_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mprsn_init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 80) + buf_set_byte(b, 4101, 82) + buf_set_byte(b, 4102, 79) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 70) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 82) + buf_set_byte(b, 4107, 65) + buf_set_byte(b, 4108, 83) + buf_set_byte(b, 4109, 84) + buf_set_byte(b, 4110, 69) + buf_set_byte(b, 4111, 82) + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 83) + buf_set_byte(b, 4114, 78) + buf_set_byte(b, 4115, 65) + buf_set_byte(b, 4116, 80) + buf_set_byte(b, 4117, 95) + buf_set_byte(b, 4118, 80) + buf_set_byte(b, 4119, 79) + buf_set_byte(b, 4120, 76) + buf_set_byte(b, 4121, 73) + buf_set_byte(b, 4122, 67) + buf_set_byte(b, 4123, 89) + buf_set_byte(b, 4124, 95) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 69) + buf_set_byte(b, 4127, 76) + buf_set_byte(b, 4128, 70) + buf_set_byte(b, 4129, 84) + buf_set_byte(b, 4130, 69) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 84) + buf_set_byte(b, 4133, 61) + buf_set_byte(b, 4134, 80) + buf_set_byte(b, 4135, 65) + buf_set_byte(b, 4136, 83) + buf_set_byte(b, 4137, 83) + buf_set_byte(b, 4138, 32) + buf_set_byte(b, 4139, 112) + buf_set_byte(b, 4140, 97) + buf_set_byte(b, 4141, 115) + buf_set_byte(b, 4142, 115) + buf_set_byte(b, 4143, 61) + buf_set_byte(b, 4144, 49) + buf_set_byte(b, 4145, 52) + buf_set_byte(b, 4146, 32) + buf_set_byte(b, 4147, 102) + buf_set_byte(b, 4148, 97) + buf_set_byte(b, 4149, 105) + buf_set_byte(b, 4150, 108) + buf_set_byte(b, 4151, 61) + buf_set_byte(b, 4152, 48) + buf_set_byte(b, 4153, 10) in
  let _s_ok = buf_set_byte(b, 4168, 77) + buf_set_byte(b, 4169, 74) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 82) + buf_set_byte(b, 4174, 79) + buf_set_byte(b, 4175, 79) + buf_set_byte(b, 4176, 70) + buf_set_byte(b, 4177, 95) + buf_set_byte(b, 4178, 82) + buf_set_byte(b, 4179, 65) + buf_set_byte(b, 4180, 83) + buf_set_byte(b, 4181, 84) + buf_set_byte(b, 4182, 69) + buf_set_byte(b, 4183, 82) + buf_set_byte(b, 4184, 95) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 78) + buf_set_byte(b, 4187, 65) + buf_set_byte(b, 4188, 80) + buf_set_byte(b, 4189, 95) + buf_set_byte(b, 4190, 80) + buf_set_byte(b, 4191, 79) + buf_set_byte(b, 4192, 76) + buf_set_byte(b, 4193, 73) + buf_set_byte(b, 4194, 67) + buf_set_byte(b, 4195, 89) + buf_set_byte(b, 4196, 61) + buf_set_byte(b, 4197, 80) + buf_set_byte(b, 4198, 65) + buf_set_byte(b, 4199, 83) + buf_set_byte(b, 4200, 83) + buf_set_byte(b, 4201, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 80) + buf_set_byte(b, 4213, 82) + buf_set_byte(b, 4214, 79) + buf_set_byte(b, 4215, 79) + buf_set_byte(b, 4216, 70) + buf_set_byte(b, 4217, 95) + buf_set_byte(b, 4218, 82) + buf_set_byte(b, 4219, 65) + buf_set_byte(b, 4220, 83) + buf_set_byte(b, 4221, 84) + buf_set_byte(b, 4222, 69) + buf_set_byte(b, 4223, 82) + buf_set_byte(b, 4224, 95) + buf_set_byte(b, 4225, 83) + buf_set_byte(b, 4226, 78) + buf_set_byte(b, 4227, 65) + buf_set_byte(b, 4228, 80) + buf_set_byte(b, 4229, 95) + buf_set_byte(b, 4230, 80) + buf_set_byte(b, 4231, 79) + buf_set_byte(b, 4232, 76) + buf_set_byte(b, 4233, 73) + buf_set_byte(b, 4234, 67) + buf_set_byte(b, 4235, 89) + buf_set_byte(b, 4236, 61) + buf_set_byte(b, 4237, 70) + buf_set_byte(b, 4238, 65) + buf_set_byte(b, 4239, 73) + buf_set_byte(b, 4240, 76) + buf_set_byte(b, 4241, 10) in
  let _s_arg = buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 82) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 58) + buf_set_byte(b, 4254, 66) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 68) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 71) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_frast = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 114) + buf_set_byte(b, 4307, 97) + buf_set_byte(b, 4308, 115) + buf_set_byte(b, 4309, 116) + buf_set_byte(b, 4310, 101) + buf_set_byte(b, 4311, 114) + buf_set_byte(b, 4312, 45) + buf_set_byte(b, 4313, 113) + buf_set_byte(b, 4314, 117) + buf_set_byte(b, 4315, 97) + buf_set_byte(b, 4316, 110) + buf_set_byte(b, 4317, 116) + buf_set_byte(b, 4318, 0) in
  let _s_fsnap = buf_set_byte(b, 4336, 45) + buf_set_byte(b, 4337, 45) + buf_set_byte(b, 4338, 115) + buf_set_byte(b, 4339, 110) + buf_set_byte(b, 4340, 97) + buf_set_byte(b, 4341, 112) + buf_set_byte(b, 4342, 115) + buf_set_byte(b, 4343, 104) + buf_set_byte(b, 4344, 111) + buf_set_byte(b, 4345, 116) + buf_set_byte(b, 4346, 45) + buf_set_byte(b, 4347, 107) + buf_set_byte(b, 4348, 101) + buf_set_byte(b, 4349, 121) + buf_set_byte(b, 4350, 45) + buf_set_byte(b, 4351, 105) + buf_set_byte(b, 4352, 100) + buf_set_byte(b, 4353, 120) + buf_set_byte(b, 4354, 0) in
  let _s_frec = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 114) + buf_set_byte(b, 4371, 101) + buf_set_byte(b, 4372, 99) + buf_set_byte(b, 4373, 111) + buf_set_byte(b, 4374, 114) + buf_set_byte(b, 4375, 100) + buf_set_byte(b, 4376, 45) + buf_set_byte(b, 4377, 112) + buf_set_byte(b, 4378, 114) + buf_set_byte(b, 4379, 111) + buf_set_byte(b, 4380, 111) + buf_set_byte(b, 4381, 102) + buf_set_byte(b, 4382, 45) + buf_set_byte(b, 4383, 103) + buf_set_byte(b, 4384, 97) + buf_set_byte(b, 4385, 116) + buf_set_byte(b, 4386, 101) + buf_set_byte(b, 4387, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_frast + _s_fsnap + _s_frec) != 999999999 ? b : b;

/// Validates raster quantization value q against tile and half bounds.
fn raster_quant_ok(q:int, tile:int, half:int) -> int =
  (q == 256 && tile == 32 && half == 128) ? 1 : 0;

/// Checks that snapshot key index idx lies within the allowed limit.
fn snap_key_idx_ok(idx:int, limit:int) -> int =
  (idx >= 0 && idx < 4294967295 && limit > 0 && idx < limit) ? 1 : 0;

/// Validates field count, total_ok, and goals_ok flags for a record proof.
fn record_proof_ok(fields:int, total_ok:int, goals_ok:int) -> int =
  (fields >= 0 && total_ok == 1 && goals_ok == 1) ? 1 : 0;

/// Runs built-in proof/raster/snapshot policy assertions and returns pass count.
fn pr_selftest() -> int =
  (raster_quant_ok(256, 32, 128) == 1 ? 1 : 0) +
  (raster_quant_ok(128, 32, 128) == 0 ? 1 : 0) +
  (raster_quant_ok(256, 16, 128) == 0 ? 1 : 0) +
  (raster_quant_ok(256, 32, 64) == 0 ? 1 : 0) +
  (snap_key_idx_ok(0, 10) == 1 ? 1 : 0) +
  (snap_key_idx_ok(9, 10) == 1 ? 1 : 0) +
  (snap_key_idx_ok(10, 10) == 0 ? 1 : 0) +
  (snap_key_idx_ok(4294967295, 5000000000) == 0 ? 1 : 0) +
  (snap_key_idx_ok(0, 0) == 0 ? 1 : 0) +
  (record_proof_ok(0, 1, 1) == 1 ? 1 : 0) +
  (record_proof_ok(16, 1, 1) == 1 ? 1 : 0) +
  (record_proof_ok(16, 0, 1) == 0 ? 1 : 0) +
  (record_proof_ok(16, 1, 0) == 0 ? 1 : 0) +
  (record_proof_ok(16, 0, 0) == 0 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the raster quantization policy check.
fn run_rast(b:int) -> int =
  let q = mprsn_parse_nn(b, 2) in
  let t = mprsn_parse_nn(b, 3) in
  let h = mprsn_parse_nn(b, 4) in
  (q < 0 || t < 0 || h < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (raster_quant_ok(q, t, h) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the snapshot key index policy check.
fn run_snap(b:int) -> int =
  let i = mprsn_parse_nn(b, 2) in
  let l = mprsn_parse_nn(b, 3) in
  (i < 0 || l < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (snap_key_idx_ok(i, l) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the record proof policy check.
fn run_rec(b:int) -> int =
  let f = mprsn_parse_nn(b, 2) in
  let t = mprsn_parse_nn(b, 3) in
  let g = mprsn_parse_nn(b, 4) in
  (f < 0 || t < 0 || g < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (record_proof_ok(f, t, g) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Dispatches proof/raster/snapshot policy CLI subcommands from argv.
fn mprsn_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mprsn_emit_str(b, 4248, 15, 2) : (
    mprsn_eq_arg(b, 1, 4280) == 1
      ? (pr_selftest() == 14 ? mprsn_emit_str(b, 4096, 58, 0) : 1)
      : (mprsn_eq_arg(b, 1, 4304) == 1 && ac == 5
        ? run_rast(b)
        : (mprsn_eq_arg(b, 1, 4336) == 1 && ac == 4
          ? run_snap(b)
          : (mprsn_eq_arg(b, 1, 4368) == 1 && ac == 5
            ? run_rec(b)
            : mprsn_emit_str(b, 4248, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mprsn_init_strings(b) in
  bi != 999999999 ? mprsn_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
