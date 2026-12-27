import "std/slice.gs"

// Pure-GS zero-libc policy core for scripts/gs-contracts.sh
// Slots (8-byte aligned): 0=val, 8=done, 16=bad, 24=len, 32=arg_idx
/// Thin write syscall wrapper for fx write (fd, buf, n).
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



/// Init contract policy literals.
fn w22_gs_contracts_policy_f8ff03_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_u64(b, 4096, 5932452711493489479) + buf_set_u64(b, 4104, 5498702040392811329) + buf_set_u64(b, 4112, 5065499905269252937) + buf_set_u64(b, 4120, 5999164402972181844) + buf_set_u64(b, 4128, 3548119020830990419) + buf_set_u64(b, 4136, 3476053687261339698) + buf_set_byte(b, 4144, 10) in
  let _s_ok = buf_set_byte(b, 4160, 79) + buf_set_byte(b, 4161, 75) + buf_set_byte(b, 4162, 10) in
  let _s_pass = buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 65) + buf_set_byte(b, 4178, 83) + buf_set_byte(b, 4179, 83) + buf_set_byte(b, 4180, 10) in
  let _s_fail = buf_set_byte(b, 4192, 70) + buf_set_byte(b, 4193, 65) + buf_set_byte(b, 4194, 73) + buf_set_byte(b, 4195, 76) + buf_set_byte(b, 4196, 10) in
  let _s_err_hash = buf_set_u64(b, 4208, 4708036537501241925) + buf_set_u64(b, 4216, 3621255098300385612) + buf_set_byte(b, 4224, 53) + buf_set_byte(b, 4225, 54) + buf_set_byte(b, 4226, 10) in
  let _s_err_path = buf_set_u64(b, 4240, 4707192164110717509) + buf_set_u64(b, 4248, 740934778200474950) in
  let _s_usage = buf_set_u64(b, 4256, 7431003592361866101) + buf_set_u64(b, 4264, 7021802786688032627) + buf_set_u64(b, 4272, 7596569199895606371) + buf_set_u64(b, 4280, 7810775766611818851) + buf_set_u64(b, 4288, 3255394945252815974) + buf_set_u64(b, 4296, 7795020010810926454) + buf_set_u64(b, 4304, 7018986721335668329) + buf_set_u64(b, 4312, 7021177928250963250) + buf_set_u64(b, 4320, 7521905476020103284) + buf_set_u64(b, 4328, 7959390388201677669) + buf_set_u64(b, 4336, 7162245557822452596) + buf_set_u64(b, 4344, 7526425511449617771) + buf_set_u64(b, 4352, 2323413657631219553) + buf_set_u64(b, 4360, 7593463006784483900) + buf_set_byte(b, 4368, 108) + buf_set_byte(b, 4369, 62) + buf_set_byte(b, 4370, 10) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_fail + _s_err_hash + _s_err_path + _s_usage) != 999999999 ? b : b;

/// Check lowercase hex byte.
fn w22_gs_contracts_policy_f8ff03_is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Perform step chk sha (effect: mmap, fs_rw).
effect(mmap, fs_rw) fn step_chk_sha(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  i < 64 ? (w22_gs_contracts_policy_f8ff03_is_lhex(c) == 1 ? b : (let _u = bslice_put_u64_le_ret(b, 16, 1) in _u != 999999999 ? b : b))
         : (c == 0 ? b : (let _u = bslice_put_u64_le_ret(b, 16, 1) in _u != 999999999 ? b : b));

/// Validate contract path step.
fn step_chk_path(b:int, i:int) -> int =
  let done = buf_u64(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(3, i) in
    c == 0 ? (
      let _u = (i == 0 ? bslice_put_u64_le_ret(b, 16, 1) : b) in
      let _d = _u != 999999999 ? bslice_put_u64_le_ret(b, 8, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (
      let prev = i == 0 ? 47 : cli_argv_byte(3, i - 1) in
      let next = cli_argv_byte(3, i + 1) in
      let next2 = cli_argv_byte(3, i + 2) in
      let lead_slash = (i == 0 && c == 47) ? 1 : 0 in
      let dotdot = (c == 46 && next == 46 && prev == 47 && (next2 == 0 || next2 == 47)) ? 1 : 0 in
      (lead_slash == 1 || dotdot == 1) ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

/// Verify contract count invariants.
fn counts_ok(checked:int, sha_fail:int, run_fail:int) -> int =
  (checked > 0 && sha_fail == 0 && run_fail == 0) ? 1 : 0;

effect(write, mmap)
/// Validate single contract line.
fn cmd_verify_line(b:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 16, 0) in
  let z1 = z0 != 999999999 ? iterate(step_chk_sha, 65, b) : 0 in
  (z1 != 999999999 && buf_u64(b, 16) != 0) ? (
    let _w = fx_write(2, b + 4208, 19) in _w >= 0 ? 2 : 2
  ) : (
    let z2 = bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 8, 0) in
    let z3 = z2 != 999999999 ? iterate(step_chk_path, 256, b) : 0 in
    (z3 != 999999999 && buf_u64(b, 16) != 0) ? (
      let _w = fx_write(2, b + 4240, 16) in _w >= 0 ? 2 : 2
    ) : (
      let _w = fx_write(1, b + 4160, 3) in _w >= 0 ? 0 : 1
    )
  );

effect(write, mmap)
/// Validate contract summary counts.
fn cmd_check_counts(b:int) -> int =
  let checked = bslice_cli_parse_nn(b, 2) in
  let sfail = bslice_cli_parse_nn(b, 3) in
  let rfail = bslice_cli_parse_nn(b, 4) in
  (checked < 0 || sfail < 0 || rfail < 0) ? 2 : (
    counts_ok(checked, sfail, rfail) == 1
      ? (let _w = fx_write(1, b + 4176, 5) in _w >= 0 ? 0 : 1)
      : (let _w = fx_write(1, b + 4192, 5) in _w >= 0 ? 1 : 1)
  );

effect(write, mmap)
/// Run contract policy self-tests.
fn w22_gs_contracts_policy_f8ff03_cmd_selftest(b:int) -> int =
  let t = (w22_gs_contracts_policy_f8ff03_is_lhex(48) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(57) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(97) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(102) == 1
        && w22_gs_contracts_policy_f8ff03_is_lhex(65) == 0 && w22_gs_contracts_policy_f8ff03_is_lhex(103) == 0 && w22_gs_contracts_policy_f8ff03_is_lhex(47) == 0
        && counts_ok(10, 0, 0) == 1 && counts_ok(0, 0, 0) == 0
        && counts_ok(10, 1, 0) == 0 && counts_ok(10, 0, 1) == 0
        && counts_ok(1, 0, 0) == 1) ? 1 : 0 in
  t == 1 ? (let _w = fx_write(1, b + 4096, 49) in _w >= 0 ? 0 : 1) : 1;

effect(write)
/// Write CLI usage message.
fn w22_gs_contracts_policy_f8ff03_wr_usage(b:int) -> int =
  let _w = fx_write(2, b + 4256, 115) in
  _w >= 0 ? 2 : 2;

effect(write, mmap)
/// Dispatch contract policy command.
fn w22_gs_contracts_policy_f8ff03_dispatch(b:int, argc:int) -> int =
  argc < 2 ? w22_gs_contracts_policy_f8ff03_wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (argc == 2 && c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? w22_gs_contracts_policy_f8ff03_cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((argc == 4 && c0 == 45 && c2 == 118 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 0) ? cmd_verify_line(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((argc == 5 && c0 == 45 && c2 == 99 && cli_argv_byte(1, 13) == 115 && cli_argv_byte(1, 14) == 0) ? cmd_check_counts(b) : (0 - 1)) in
    r2 >= 0 ? r2 : w22_gs_contracts_policy_f8ff03_wr_usage(b)
  );

effect(mmap, write)
/// Run contracts policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_contracts_policy_f8ff03_init_strings(b) in
  bi != 999999999 ? w22_gs_contracts_policy_f8ff03_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
