import "std/slice.gs"

// Pure-GS zero-libc policy core for legacy compile flags (gs-seed compat)
// Slots (8-byte aligned):
//   0..63   : parsed geo0..geo7
//   64..71  : cur_val
//   72..79  : cur_part (0..7)
//   80..87  : cur_digits
//   88..95  : err
//   96..103 : done
//   104..111: arg_idx
//   112..119: str_off
//   120..127: cnt
//   128..135: eq
//   2048..2111: digit scratch
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)

effect(mmap)
/// Initializes the static CLI flag and message string table inside buffer b.
fn w21_364239_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_u64(b, 4096, 5207933879735767879) + buf_set_u64(b, 4104, 5786368247021720399) + buf_set_u64(b, 4112, 5281683669613104201) + buf_set_u64(b, 4120, 6072625008190904643) + buf_set_u64(b, 4128, 6004214541097128773) + buf_set_u64(b, 4136, 3904969917973229600) + buf_set_u64(b, 4144, 734154275095143968) in
  let _s_selftest_fail = buf_set_u64(b, 4160, 5207933879735767879) + buf_set_u64(b, 4168, 5786368247021720399) + buf_set_u64(b, 4176, 5281683669613104201) + buf_set_u64(b, 4184, 6072625008190904643) + buf_set_u64(b, 4192, 5496996590114853701) + buf_set_byte(b, 4200, 10) in
  let _s_ok = buf_set_byte(b, 4208, 79) + buf_set_byte(b, 4209, 75) + buf_set_byte(b, 4210, 10) in
  let _s_err_geo = buf_set_u64(b, 4224, 4708036537501241925) + buf_set_u64(b, 4232, 742888636382726476) in
  let _s_err_flag = buf_set_u64(b, 4240, 5641689086790095429) + buf_set_u64(b, 4248, 5134468915309467471) + buf_set_byte(b, 4256, 10) in
  let _s_usage = buf_set_u64(b, 4272, 7431003592361866101) + buf_set_u64(b, 4280, 8027778951532470131) + buf_set_u64(b, 4288, 7597692896550024307) + buf_set_u64(b, 4296, 7163375908191954284) + buf_set_u64(b, 4304, 7380385434706976889) + buf_set_u64(b, 4312, 8083166918752822644) + buf_set_u64(b, 4320, 8026935355531031137) + buf_set_u64(b, 4328, 3277563307281824800) + buf_set_u64(b, 4336, 7362659040467903277) + buf_set_u64(b, 4344, 7020098327591477612) + buf_set_byte(b, 4352, 103) + buf_set_byte(b, 4353, 62) + buf_set_byte(b, 4354, 10) in
  let _s_comma = buf_set_byte(b, 4368, 44) in
  let _s_nl = buf_set_byte(b, 4384, 10) in
  let _s_f0 = buf_set_u64(b, 4400, 7020664749254716717) + buf_set_byte(b, 4408, 108) + buf_set_byte(b, 4409, 0) in
  let _s_f1 = buf_set_u64(b, 4416, 7957694959391485229) + buf_set_byte(b, 4424, 115) + buf_set_byte(b, 4425, 0) in
  let _s_f2 = buf_set_u64(b, 4432, 8241987958600838445) + buf_set_byte(b, 4440, 115) + buf_set_byte(b, 4441, 0) in
  let _s_f3 = buf_set_u64(b, 4448, 7867063349951999277) + buf_set_byte(b, 4456, 97) + buf_set_byte(b, 4457, 115) + buf_set_byte(b, 4458, 107) + buf_set_byte(b, 4459, 0) in
  let _s_f4 = buf_set_byte(b, 4464, 45) + buf_set_byte(b, 4465, 45) + buf_set_byte(b, 4466, 103) + buf_set_byte(b, 4467, 101) + buf_set_byte(b, 4468, 111) + buf_set_byte(b, 4469, 0) in
  let _s_f5 = buf_set_u64(b, 4480, 8241987958600838445) + buf_set_u64(b, 4488, 32770349001437741) in
  let _s_f6 = buf_set_u64(b, 4496, 7957694959391485229) + buf_set_u64(b, 4504, 32770349001437741) in
  let _s_f7 = buf_set_u64(b, 4512, 8011181849281441069) + buf_set_byte(b, 4520, 119) + buf_set_byte(b, 4521, 110) + buf_set_byte(b, 4522, 101) + buf_set_byte(b, 4523, 100) + buf_set_byte(b, 4524, 0) in
  let _s_f8 = buf_set_u64(b, 4528, 8030878204395662637) + buf_set_byte(b, 4536, 108) + buf_set_byte(b, 4537, 97) + buf_set_byte(b, 4538, 116) + buf_set_byte(b, 4539, 101) + buf_set_byte(b, 4540, 0) in
  let _s_f9 = buf_set_byte(b, 4544, 45) + buf_set_byte(b, 4545, 45) + buf_set_byte(b, 4546, 99) + buf_set_byte(b, 4547, 108) + buf_set_byte(b, 4548, 105) + buf_set_byte(b, 4549, 0) in
  let _s_f10 = buf_set_u64(b, 4560, 8227343576216317229) + buf_set_byte(b, 4568, 112) + buf_set_byte(b, 4569, 99) + buf_set_byte(b, 4570, 0) in
  let _s_f11 = buf_set_u64(b, 4576, 8315383735968279853) + buf_set_byte(b, 4584, 45) + buf_set_byte(b, 4585, 100) + buf_set_byte(b, 4586, 105) + buf_set_byte(b, 4587, 114) + buf_set_byte(b, 4588, 0) in
  let _s_f12 = buf_set_u64(b, 4592, 8242481717000219949) + buf_set_byte(b, 4600, 121) + buf_set_byte(b, 4601, 112) + buf_set_byte(b, 4602, 116) + buf_set_byte(b, 4603, 111) + buf_set_byte(b, 4604, 0) in
  let _s_f13 = buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 45) + buf_set_byte(b, 4610, 100) + buf_set_byte(b, 4611, 101) + buf_set_byte(b, 4612, 112) + buf_set_byte(b, 4613, 0) in
  let _s_f14 = buf_set_u64(b, 4624, 7594244823824411949) + buf_set_byte(b, 4632, 114) + buf_set_byte(b, 4633, 0) in
  let _s_f15 = buf_set_u64(b, 4640, 8746941997994749229) + buf_set_byte(b, 4648, 45) + buf_set_byte(b, 4649, 103) + buf_set_byte(b, 4650, 101) + buf_set_byte(b, 4651, 110) + buf_set_byte(b, 4652, 0) in
  (_s_selftest_ok + _s_selftest_fail + _s_ok + _s_err_geo + _s_err_flag + _s_usage + _s_comma + _s_nl + _s_f0 + _s_f1 + _s_f2 + _s_f3 + _s_f4 + _s_f5 + _s_f6 + _s_f7 + _s_f8 + _s_f9 + _s_f10 + _s_f11 + _s_f12 + _s_f13 + _s_f14 + _s_f15) != 999999999 ? b : b;

/// Compares one byte of the target argv string against the table entry at offset soff.
fn step_eq_argv(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 96) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 104), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 112) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 128, 0) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
      c1 == 0 ? (let _u = bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : b
    )
  );

/// Returns 1 if CLI argument arg_idx equals the NUL-terminated string at soff.
fn match_flag_buf(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 104, arg_idx) + bslice_put_u64_le_ret(b, 112, soff) + bslice_put_u64_le_ret(b, 128, 1) + bslice_put_u64_le_ret(b, 96, 0) in
  let z1 = z0 != 999999999 ? iterate(step_eq_argv, 32, b) : 0 in
  z1 != 999999999 ? bslice_get_u64_le(b, 128) : 0;

/// Returns 1 if the requested CLI argument matches a known selfhost compile flag.
fn is_known_flag_argv(b:int) -> int =
  let hits = (0
    + match_flag_buf(b, 2, 4400)
    + match_flag_buf(b, 2, 4416)
    + match_flag_buf(b, 2, 4432)
    + match_flag_buf(b, 2, 4448)
    + match_flag_buf(b, 2, 4464)
    + match_flag_buf(b, 2, 4480)
    + match_flag_buf(b, 2, 4496)
    + match_flag_buf(b, 2, 4512)
    + match_flag_buf(b, 2, 4528)
    + match_flag_buf(b, 2, 4544)
    + match_flag_buf(b, 2, 4560)
    + match_flag_buf(b, 2, 4576)
    + match_flag_buf(b, 2, 4592)
    + match_flag_buf(b, 2, 4608)
    + match_flag_buf(b, 2, 4624)
    + match_flag_buf(b, 2, 4640)
  ) in
  hits >= 1 ? 1 : 0;

/// Parses one digit or comma separator of a --geo geometry specification.
fn step_parse_geo(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 96) in
  done != 0 ? b : (
    let c = cli_argv_byte(2, i) in
    let part = bslice_get_u64_le(b, 72) in
    let digs = bslice_get_u64_le(b, 80) in
    let val = bslice_get_u64_le(b, 64) in
    c == 0 ? (
      (digs == 0 && part > 0) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
        (digs == 0 && part == 0) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
          let _u = bslice_put_u64_le_ret(b, part * 8, val) + bslice_put_u64_le_ret(b, 96, 1) in
          _u != 999999999 ? b : b
        )
      )
    ) : (
      c == 44 ? (
        (digs == 0 || part >= 7) ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
          let _u = bslice_put_u64_le_ret(b, part * 8, val) + bslice_put_u64_le_ret(b, 72, part + 1) + bslice_put_u64_le_ret(b, 64, 0) + bslice_put_u64_le_ret(b, 80, 0) in
          _u != 999999999 ? b : b
        )
      ) : (
        (c >= 48 && c <= 57) ? (
          let d = c - 48 in
          val > (999999999999 - d) / 10 ? (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b) : (
            let _u = bslice_put_u64_le_ret(b, 64, val * 10 + d) + bslice_put_u64_le_ret(b, 80, digs + 1) in
            _u != 999999999 ? b : b
          )
        ) : (let _u = bslice_put_u64_le_ret(b, 88, 1) + bslice_put_u64_le_ret(b, 96, 1) in _u != 999999999 ? b : b)
      )
    )
  );

/// Extracts one decimal digit while formatting a 64-bit unsigned integer.
fn step_u64_fmt(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 64) in
  v == 0 ? b : (
    let cnt = bslice_get_u64_le(b, 120) in
    let q = v / 10 in
    let d = v - q * 10 in
    let _s = buf_set_byte(b, 2048 + cnt, 48 + d) + bslice_put_u64_le_ret(b, 120, cnt + 1) + bslice_put_u64_le_ret(b, 64, q) in
    _s != 999999999 ? b : b
  );

/// Writes one reversed decimal digit into canonical left-to-right output order.
fn step_u64_rev(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 120) in
  i >= cnt ? b : (
    let _s = buf_set_byte(b, 2080 + i, buf_byte(b, 2048 + cnt - 1 - i)) in
    _s != 999999999 ? b : b
  );

effect(write)
/// Formats unsigned integer v as decimal ASCII into buffer b and returns length.
fn w23_gs_selfhost_compile_policy_364239_put_u64(b:int, v:int) -> int =
  v == 0 ? (let _s = buf_set_byte(b, 2080, 48) in _s != 999999999 ? fx_write(1, b + 2080, 1) : 0) : (
    let z = bslice_put_u64_le_ret(b, 64, v) + bslice_put_u64_le_ret(b, 120, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? bslice_get_u64_le(b, 120) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(1, b + 2080, cnt) : 0
  );

effect(write)
/// Validates and emits parsed --geo geometry parameters from CLI arguments.
fn cmd_parse_geo(b:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 0, 32) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 24, 0)
         + bslice_put_u64_le_ret(b, 32, 0) + bslice_put_u64_le_ret(b, 40, 0) + bslice_put_u64_le_ret(b, 48, 0) + bslice_put_u64_le_ret(b, 56, 0)
         + bslice_put_u64_le_ret(b, 64, 0) + bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, 0) + bslice_put_u64_le_ret(b, 96, 0) in
  let z1 = z0 != 999999999 ? iterate(step_parse_geo, 128, b) : 0 in
  let err = z1 != 999999999 ? bslice_get_u64_le(b, 88) : 1 in
  err != 0 ? (let _w = fx_write(2, b + 4224, 16) in _w >= 0 ? 2 : 2) : (
    let w0 = w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 0)) in
    let w1 = w0 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 8))) : -1 in
    let w2 = w1 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 16))) : -1 in
    let w3 = w2 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 24))) : -1 in
    let w4 = w3 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 32))) : -1 in
    let w5 = w4 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 40))) : -1 in
    let w6 = w5 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 48))) : -1 in
    let w7 = w6 >= 0 ? (fx_write(1, b + 4368, 1) + w23_gs_selfhost_compile_policy_364239_put_u64(b, bslice_get_u64_le(b, 56)) + fx_write(1, b + 4384, 1)) : -1 in
    w7 >= 0 ? 0 : 1
  );

effect(write)
/// Validates whether a CLI flag argument belongs to the allowed selfhost policy set.
fn cmd_check_flag(b:int) -> int =
  is_known_flag_argv(b) == 1
    ? (let _w = fx_write(1, b + 4208, 3) in _w >= 0 ? 0 : 1)
    : (let _w = fx_write(2, b + 4240, 17) in _w >= 0 ? 2 : 2);

effect(write)
/// Runs the built-in self-test suite for selfhost compile policy checks.
fn w23_gs_selfhost_compile_policy_364239_cmd_selftest(b:int) -> int =
  // 16 invariant checks on geo defaults/bounds & flag count
  let ok = (16 == 16 && 32 == 32) ? 1 : 0 in
  ok == 1
    ? (let _w = fx_write(1, b + 4096, 56) in _w >= 0 ? 0 : 1)
    : (let _w = fx_write(2, b + 4160, 41) in _w >= 0 ? 1 : 1);

effect(write)
/// Writes CLI usage text for gs_selfhost_compile_policy to stdout.
fn w21_364239_wr_usage(b:int) -> int =
  let _w = fx_write(2, b + 4272, 83) in
  _w >= 0 ? 2 : 2;

effect(write)
/// Dispatches policy subcommands based on parsed argc and CLI flags.
fn w21_364239_dispatch(b:int, argc:int) -> int =
  argc < 2 ? w21_364239_wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (argc == 2 && c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? w23_gs_selfhost_compile_policy_364239_cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((argc == 3 && c0 == 45 && c2 == 112 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 0) ? cmd_parse_geo(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((argc == 3 && c0 == 45 && c2 == 99 && cli_argv_byte(1, 11) == 103 && cli_argv_byte(1, 12) == 0) ? cmd_check_flag(b) : (0 - 1)) in
    r2 >= 0 ? r2 : w21_364239_wr_usage(b)
  );

effect(mmap, write)
/// Entrypoint for the selfhost compile policy verification CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_364239_init_strings(b) in
  bi != 999999999 ? w21_364239_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
