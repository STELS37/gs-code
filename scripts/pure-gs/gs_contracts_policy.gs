import "std/slice.gs"

// Pure-GS zero-libc policy core for scripts/gs-contracts.sh
// Slots (8-byte aligned): 0=val, 8=done, 16=bad, 24=len, 32=arg_idx
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);



/// Init contract policy literals.
fn w22_gs_contracts_policy_f8ff03_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 67) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 78) + buf_set_byte(b, 4102, 84) + buf_set_byte(b, 4103, 82) + buf_set_byte(b, 4104, 65) + buf_set_byte(b, 4105, 67) + buf_set_byte(b, 4106, 84) + buf_set_byte(b, 4107, 83) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 76) + buf_set_byte(b, 4112, 73) + buf_set_byte(b, 4113, 67) + buf_set_byte(b, 4114, 89) + buf_set_byte(b, 4115, 95) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 69) + buf_set_byte(b, 4118, 76) + buf_set_byte(b, 4119, 70) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 69) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 61) + buf_set_byte(b, 4125, 80) + buf_set_byte(b, 4126, 65) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 112) + buf_set_byte(b, 4131, 97) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 61) + buf_set_byte(b, 4135, 49) + buf_set_byte(b, 4136, 50) + buf_set_byte(b, 4137, 32) + buf_set_byte(b, 4138, 102) + buf_set_byte(b, 4139, 97) + buf_set_byte(b, 4140, 105) + buf_set_byte(b, 4141, 108) + buf_set_byte(b, 4142, 61) + buf_set_byte(b, 4143, 48) + buf_set_byte(b, 4144, 10) in
  let _s_ok = buf_set_byte(b, 4160, 79) + buf_set_byte(b, 4161, 75) + buf_set_byte(b, 4162, 10) in
  let _s_pass = buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 65) + buf_set_byte(b, 4178, 83) + buf_set_byte(b, 4179, 83) + buf_set_byte(b, 4180, 10) in
  let _s_fail = buf_set_byte(b, 4192, 70) + buf_set_byte(b, 4193, 65) + buf_set_byte(b, 4194, 73) + buf_set_byte(b, 4195, 76) + buf_set_byte(b, 4196, 10) in
  let _s_err_hash = buf_set_byte(b, 4208, 69) + buf_set_byte(b, 4209, 82) + buf_set_byte(b, 4210, 82) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 73) + buf_set_byte(b, 4213, 78) + buf_set_byte(b, 4214, 86) + buf_set_byte(b, 4215, 65) + buf_set_byte(b, 4216, 76) + buf_set_byte(b, 4217, 73) + buf_set_byte(b, 4218, 68) + buf_set_byte(b, 4219, 95) + buf_set_byte(b, 4220, 83) + buf_set_byte(b, 4221, 72) + buf_set_byte(b, 4222, 65) + buf_set_byte(b, 4223, 50) + buf_set_byte(b, 4224, 53) + buf_set_byte(b, 4225, 54) + buf_set_byte(b, 4226, 10) in
  let _s_err_path = buf_set_byte(b, 4240, 69) + buf_set_byte(b, 4241, 82) + buf_set_byte(b, 4242, 82) + buf_set_byte(b, 4243, 95) + buf_set_byte(b, 4244, 85) + buf_set_byte(b, 4245, 78) + buf_set_byte(b, 4246, 83) + buf_set_byte(b, 4247, 65) + buf_set_byte(b, 4248, 70) + buf_set_byte(b, 4249, 69) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 80) + buf_set_byte(b, 4252, 65) + buf_set_byte(b, 4253, 84) + buf_set_byte(b, 4254, 72) + buf_set_byte(b, 4255, 10) in
  let _s_usage = buf_set_byte(b, 4256, 117) + buf_set_byte(b, 4257, 115) + buf_set_byte(b, 4258, 97) + buf_set_byte(b, 4259, 103) + buf_set_byte(b, 4260, 101) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 32) + buf_set_byte(b, 4263, 103) + buf_set_byte(b, 4264, 115) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 99) + buf_set_byte(b, 4267, 111) + buf_set_byte(b, 4268, 110) + buf_set_byte(b, 4269, 116) + buf_set_byte(b, 4270, 114) + buf_set_byte(b, 4271, 97) + buf_set_byte(b, 4272, 99) + buf_set_byte(b, 4273, 116) + buf_set_byte(b, 4274, 115) + buf_set_byte(b, 4275, 95) + buf_set_byte(b, 4276, 112) + buf_set_byte(b, 4277, 111) + buf_set_byte(b, 4278, 108) + buf_set_byte(b, 4279, 105) + buf_set_byte(b, 4280, 99) + buf_set_byte(b, 4281, 121) + buf_set_byte(b, 4282, 32) + buf_set_byte(b, 4283, 45) + buf_set_byte(b, 4284, 45) + buf_set_byte(b, 4285, 115) + buf_set_byte(b, 4286, 101) + buf_set_byte(b, 4287, 108) + buf_set_byte(b, 4288, 102) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 101) + buf_set_byte(b, 4291, 115) + buf_set_byte(b, 4292, 116) + buf_set_byte(b, 4293, 124) + buf_set_byte(b, 4294, 45) + buf_set_byte(b, 4295, 45) + buf_set_byte(b, 4296, 118) + buf_set_byte(b, 4297, 101) + buf_set_byte(b, 4298, 114) + buf_set_byte(b, 4299, 105) + buf_set_byte(b, 4300, 102) + buf_set_byte(b, 4301, 121) + buf_set_byte(b, 4302, 45) + buf_set_byte(b, 4303, 108) + buf_set_byte(b, 4304, 105) + buf_set_byte(b, 4305, 110) + buf_set_byte(b, 4306, 101) + buf_set_byte(b, 4307, 32) + buf_set_byte(b, 4308, 60) + buf_set_byte(b, 4309, 115) + buf_set_byte(b, 4310, 104) + buf_set_byte(b, 4311, 97) + buf_set_byte(b, 4312, 50) + buf_set_byte(b, 4313, 53) + buf_set_byte(b, 4314, 54) + buf_set_byte(b, 4315, 62) + buf_set_byte(b, 4316, 32) + buf_set_byte(b, 4317, 60) + buf_set_byte(b, 4318, 112) + buf_set_byte(b, 4319, 97) + buf_set_byte(b, 4320, 116) + buf_set_byte(b, 4321, 104) + buf_set_byte(b, 4322, 62) + buf_set_byte(b, 4323, 124) + buf_set_byte(b, 4324, 45) + buf_set_byte(b, 4325, 45) + buf_set_byte(b, 4326, 99) + buf_set_byte(b, 4327, 104) + buf_set_byte(b, 4328, 101) + buf_set_byte(b, 4329, 99) + buf_set_byte(b, 4330, 107) + buf_set_byte(b, 4331, 45) + buf_set_byte(b, 4332, 99) + buf_set_byte(b, 4333, 111) + buf_set_byte(b, 4334, 117) + buf_set_byte(b, 4335, 110) + buf_set_byte(b, 4336, 116) + buf_set_byte(b, 4337, 115) + buf_set_byte(b, 4338, 32) + buf_set_byte(b, 4339, 60) + buf_set_byte(b, 4340, 99) + buf_set_byte(b, 4341, 104) + buf_set_byte(b, 4342, 101) + buf_set_byte(b, 4343, 99) + buf_set_byte(b, 4344, 107) + buf_set_byte(b, 4345, 101) + buf_set_byte(b, 4346, 100) + buf_set_byte(b, 4347, 62) + buf_set_byte(b, 4348, 32) + buf_set_byte(b, 4349, 60) + buf_set_byte(b, 4350, 115) + buf_set_byte(b, 4351, 104) + buf_set_byte(b, 4352, 97) + buf_set_byte(b, 4353, 95) + buf_set_byte(b, 4354, 102) + buf_set_byte(b, 4355, 97) + buf_set_byte(b, 4356, 105) + buf_set_byte(b, 4357, 108) + buf_set_byte(b, 4358, 62) + buf_set_byte(b, 4359, 32) + buf_set_byte(b, 4360, 60) + buf_set_byte(b, 4361, 114) + buf_set_byte(b, 4362, 117) + buf_set_byte(b, 4363, 110) + buf_set_byte(b, 4364, 95) + buf_set_byte(b, 4365, 102) + buf_set_byte(b, 4366, 97) + buf_set_byte(b, 4367, 105) + buf_set_byte(b, 4368, 108) + buf_set_byte(b, 4369, 62) + buf_set_byte(b, 4370, 10) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_fail + _s_err_hash + _s_err_path + _s_usage) != 999999999 ? b : b;

/// Check lowercase hex byte.
fn w22_gs_contracts_policy_f8ff03_is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap, fs_rw) fn step_chk_sha(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  i < 64 ? (w22_gs_contracts_policy_f8ff03_is_lhex(c) == 1 ? b : (let _u = bslice_put_u64_le_ret(b, 16, 1) in _u != 999999999 ? b : b))
         : (c == 0 ? b : (let _u = bslice_put_u64_le_ret(b, 16, 1) in _u != 999999999 ? b : b));

/// Validate contract path step.
fn step_chk_path(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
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

/// Parse decimal digit step.
fn w22_gs_contracts_policy_f8ff03_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                   : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

/// Parse non-negative CLI int.
fn w22_gs_contracts_policy_f8ff03_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w22_gs_contracts_policy_f8ff03_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Verify contract count invariants.
fn counts_ok(checked:int, sha_fail:int, run_fail:int) -> int =
  (checked > 0 && sha_fail == 0 && run_fail == 0) ? 1 : 0;

effect(write, mmap)
/// Validate single contract line.
fn cmd_verify_line(b:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 16, 0) in
  let z1 = z0 != 999999999 ? iterate(step_chk_sha, 65, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 16) != 0) ? (
    let _w = fx_write(2, b + 4208, 19) in _w >= 0 ? 2 : 2
  ) : (
    let z2 = bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 8, 0) in
    let z3 = z2 != 999999999 ? iterate(step_chk_path, 256, b) : 0 in
    (z3 != 999999999 && bslice_get_u64_le(b, 16) != 0) ? (
      let _w = fx_write(2, b + 4240, 16) in _w >= 0 ? 2 : 2
    ) : (
      let _w = fx_write(1, b + 4160, 3) in _w >= 0 ? 0 : 1
    )
  );

effect(write, mmap)
/// Validate contract summary counts.
fn cmd_check_counts(b:int) -> int =
  let checked = w22_gs_contracts_policy_f8ff03_parse_nn(b, 2) in
  let sfail = w22_gs_contracts_policy_f8ff03_parse_nn(b, 3) in
  let rfail = w22_gs_contracts_policy_f8ff03_parse_nn(b, 4) in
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
