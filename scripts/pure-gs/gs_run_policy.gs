// Pure-GS zero-libc policy core for scripts/pure-gs/gs_run_cli.gs
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_run_policy_bf7201_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Parse decimal digit step.
fn w22_gs_run_policy_bf7201_step_parse_nn(b:int, i:int) -> int =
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

/// Parse non-negative CLI int.
fn w22_gs_run_policy_bf7201_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w22_gs_run_policy_bf7201_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compare CLI arg byte step.
fn w22_gs_run_policy_bf7201_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Match CLI arg to string.
fn w22_gs_run_policy_bf7201_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w22_gs_run_policy_bf7201_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

/// Compare CLI arg prefix step.
fn step_pref_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c2 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : (
      let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
      c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

/// Match CLI arg prefix.
fn pref_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(step_pref_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Write message slice and return rc.
fn w22_gs_run_policy_bf7201_emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = w22_gs_run_policy_bf7201_fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

/// Init run policy literals.
fn w22_gs_run_policy_bf7201_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 82) + buf_set_byte(b, 4100, 85) + buf_set_byte(b, 4101, 78) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 80) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 76) + buf_set_byte(b, 4106, 73) + buf_set_byte(b, 4107, 67) + buf_set_byte(b, 4108, 89) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 69) + buf_set_byte(b, 4112, 76) + buf_set_byte(b, 4113, 70) + buf_set_byte(b, 4114, 84) + buf_set_byte(b, 4115, 69) + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 84) + buf_set_byte(b, 4118, 61) + buf_set_byte(b, 4119, 80) + buf_set_byte(b, 4120, 65) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 32) + buf_set_byte(b, 4124, 112) + buf_set_byte(b, 4125, 97) + buf_set_byte(b, 4126, 115) + buf_set_byte(b, 4127, 115) + buf_set_byte(b, 4128, 61) + buf_set_byte(b, 4129, 49) + buf_set_byte(b, 4130, 52) + buf_set_byte(b, 4131, 32) + buf_set_byte(b, 4132, 102) + buf_set_byte(b, 4133, 97) + buf_set_byte(b, 4134, 105) + buf_set_byte(b, 4135, 108) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 48) + buf_set_byte(b, 4138, 10) in
  let _s_ok = buf_set_byte(b, 4144, 79) + buf_set_byte(b, 4145, 75) + buf_set_byte(b, 4146, 10) in
  let _s_err_flag = buf_set_byte(b, 4160, 69) + buf_set_byte(b, 4161, 82) + buf_set_byte(b, 4162, 82) + buf_set_byte(b, 4163, 95) + buf_set_byte(b, 4164, 85) + buf_set_byte(b, 4165, 78) + buf_set_byte(b, 4166, 75) + buf_set_byte(b, 4167, 78) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 87) + buf_set_byte(b, 4170, 78) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 70) + buf_set_byte(b, 4173, 76) + buf_set_byte(b, 4174, 65) + buf_set_byte(b, 4175, 71) + buf_set_byte(b, 4176, 10) in
  let _s_err_app = buf_set_byte(b, 4192, 69) + buf_set_byte(b, 4193, 82) + buf_set_byte(b, 4194, 82) + buf_set_byte(b, 4195, 95) + buf_set_byte(b, 4196, 85) + buf_set_byte(b, 4197, 78) + buf_set_byte(b, 4198, 75) + buf_set_byte(b, 4199, 78) + buf_set_byte(b, 4200, 79) + buf_set_byte(b, 4201, 87) + buf_set_byte(b, 4202, 78) + buf_set_byte(b, 4203, 95) + buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 80) + buf_set_byte(b, 4206, 80) + buf_set_byte(b, 4207, 10) in
  let _s_err_range = buf_set_byte(b, 4224, 69) + buf_set_byte(b, 4225, 82) + buf_set_byte(b, 4226, 82) + buf_set_byte(b, 4227, 95) + buf_set_byte(b, 4228, 66) + buf_set_byte(b, 4229, 69) + buf_set_byte(b, 4230, 78) + buf_set_byte(b, 4231, 67) + buf_set_byte(b, 4232, 72) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 82) + buf_set_byte(b, 4235, 65) + buf_set_byte(b, 4236, 78) + buf_set_byte(b, 4237, 71) + buf_set_byte(b, 4238, 69) + buf_set_byte(b, 4239, 10) in
  let _s_err_arg = buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 82) + buf_set_byte(b, 4258, 82) + buf_set_byte(b, 4259, 95) + buf_set_byte(b, 4260, 73) + buf_set_byte(b, 4261, 78) + buf_set_byte(b, 4262, 86) + buf_set_byte(b, 4263, 65) + buf_set_byte(b, 4264, 76) + buf_set_byte(b, 4265, 73) + buf_set_byte(b, 4266, 68) + buf_set_byte(b, 4267, 95) + buf_set_byte(b, 4268, 65) + buf_set_byte(b, 4269, 82) + buf_set_byte(b, 4270, 71) + buf_set_byte(b, 4271, 10) in
  let _s_flag_st = buf_set_byte(b, 4288, 45) + buf_set_byte(b, 4289, 45) + buf_set_byte(b, 4290, 115) + buf_set_byte(b, 4291, 101) + buf_set_byte(b, 4292, 108) + buf_set_byte(b, 4293, 102) + buf_set_byte(b, 4294, 116) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_flag_cf = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 99) + buf_set_byte(b, 4307, 104) + buf_set_byte(b, 4308, 101) + buf_set_byte(b, 4309, 99) + buf_set_byte(b, 4310, 107) + buf_set_byte(b, 4311, 45) + buf_set_byte(b, 4312, 102) + buf_set_byte(b, 4313, 108) + buf_set_byte(b, 4314, 97) + buf_set_byte(b, 4315, 103) + buf_set_byte(b, 4316, 0) in
  let _s_flag_ca = buf_set_byte(b, 4320, 45) + buf_set_byte(b, 4321, 45) + buf_set_byte(b, 4322, 99) + buf_set_byte(b, 4323, 104) + buf_set_byte(b, 4324, 101) + buf_set_byte(b, 4325, 99) + buf_set_byte(b, 4326, 107) + buf_set_byte(b, 4327, 45) + buf_set_byte(b, 4328, 97) + buf_set_byte(b, 4329, 112) + buf_set_byte(b, 4330, 112) + buf_set_byte(b, 4331, 0) in
  let _s_flag_cb = buf_set_byte(b, 4336, 45) + buf_set_byte(b, 4337, 45) + buf_set_byte(b, 4338, 99) + buf_set_byte(b, 4339, 104) + buf_set_byte(b, 4340, 101) + buf_set_byte(b, 4341, 99) + buf_set_byte(b, 4342, 107) + buf_set_byte(b, 4343, 45) + buf_set_byte(b, 4344, 98) + buf_set_byte(b, 4345, 101) + buf_set_byte(b, 4346, 110) + buf_set_byte(b, 4347, 99) + buf_set_byte(b, 4348, 104) + buf_set_byte(b, 4349, 45) + buf_set_byte(b, 4350, 105) + buf_set_byte(b, 4351, 116) + buf_set_byte(b, 4352, 101) + buf_set_byte(b, 4353, 114) + buf_set_byte(b, 4354, 115) + buf_set_byte(b, 4355, 0) in
  let _s_m_list = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 108) + buf_set_byte(b, 4371, 105) + buf_set_byte(b, 4372, 115) + buf_set_byte(b, 4373, 116) + buf_set_byte(b, 4374, 0) in
  let _s_m_smoke = buf_set_byte(b, 4384, 45) + buf_set_byte(b, 4385, 45) + buf_set_byte(b, 4386, 115) + buf_set_byte(b, 4387, 109) + buf_set_byte(b, 4388, 111) + buf_set_byte(b, 4389, 107) + buf_set_byte(b, 4390, 101) + buf_set_byte(b, 4391, 0) in
  let _s_m_bench = buf_set_byte(b, 4400, 45) + buf_set_byte(b, 4401, 45) + buf_set_byte(b, 4402, 98) + buf_set_byte(b, 4403, 101) + buf_set_byte(b, 4404, 110) + buf_set_byte(b, 4405, 99) + buf_set_byte(b, 4406, 104) + buf_set_byte(b, 4407, 0) in
  let _s_a_gc = buf_set_byte(b, 4416, 103) + buf_set_byte(b, 4417, 114) + buf_set_byte(b, 4418, 101) + buf_set_byte(b, 4419, 101) + buf_set_byte(b, 4420, 110) + buf_set_byte(b, 4421, 99) + buf_set_byte(b, 4422, 104) + buf_set_byte(b, 4423, 97) + buf_set_byte(b, 4424, 116) + buf_set_byte(b, 4425, 0) in
  let _s_a_om = buf_set_byte(b, 4432, 111) + buf_set_byte(b, 4433, 102) + buf_set_byte(b, 4434, 102) + buf_set_byte(b, 4435, 105) + buf_set_byte(b, 4436, 99) + buf_set_byte(b, 4437, 101) + buf_set_byte(b, 4438, 45) + buf_set_byte(b, 4439, 109) + buf_set_byte(b, 4440, 97) + buf_set_byte(b, 4441, 110) + buf_set_byte(b, 4442, 97) + buf_set_byte(b, 4443, 103) + buf_set_byte(b, 4444, 101) + buf_set_byte(b, 4445, 114) + buf_set_byte(b, 4446, 115) + buf_set_byte(b, 4447, 45) + buf_set_byte(b, 4448, 111) + buf_set_byte(b, 4449, 115) + buf_set_byte(b, 4450, 0) in
  let _s_a_mv = buf_set_byte(b, 4464, 109) + buf_set_byte(b, 4465, 121) + buf_set_byte(b, 4466, 118) + buf_set_byte(b, 4467, 112) + buf_set_byte(b, 4468, 110) + buf_set_byte(b, 4469, 0) in
  let _s_a_sl = buf_set_byte(b, 4480, 115) + buf_set_byte(b, 4481, 108) + buf_set_byte(b, 4482, 116) + buf_set_byte(b, 4483, 101) + buf_set_byte(b, 4484, 115) + buf_set_byte(b, 4485, 104) + buf_set_byte(b, 4486, 107) + buf_set_byte(b, 4487, 97) + buf_set_byte(b, 4488, 0) in
  let _s_a_ld = buf_set_byte(b, 4496, 108) + buf_set_byte(b, 4497, 101) + buf_set_byte(b, 4498, 100) + buf_set_byte(b, 4499, 103) + buf_set_byte(b, 4500, 101) + buf_set_byte(b, 4501, 114) + buf_set_byte(b, 4502, 0) in
  let _s_a_td = buf_set_byte(b, 4512, 116) + buf_set_byte(b, 4513, 101) + buf_set_byte(b, 4514, 110) + buf_set_byte(b, 4515, 100) + buf_set_byte(b, 4516, 101) + buf_set_byte(b, 4517, 114) + buf_set_byte(b, 4518, 0) in
  (_s_selftest_ok + _s_ok + _s_err_flag + _s_err_app + _s_err_range + _s_err_arg + _s_flag_st + _s_flag_cf + _s_flag_ca + _s_flag_cb + _s_m_list + _s_m_smoke + _s_m_bench + _s_a_gc + _s_a_om + _s_a_mv + _s_a_sl + _s_a_ld + _s_a_td) != 999999999 ? b : b;

/// Check benchmark policy threshold.
fn bench_ok(n:int) -> int = (n >= 1 && n <= 1000000) ? 1 : 0;

/// Run gs-run policy self-tests.
fn w30_run_policy_5_run_selftest() -> int =
  (bench_ok(1) == 1 ? 1 : 0) +
  (bench_ok(10) == 1 ? 1 : 0) +
  (bench_ok(100) == 1 ? 1 : 0) +
  (bench_ok(1000) == 1 ? 1 : 0) +
  (bench_ok(1000000) == 1 ? 1 : 0) +
  (bench_ok(0) == 0 ? 1 : 0) +
  (bench_ok(0 - 1) == 0 ? 1 : 0) +
  (bench_ok(1000001) == 0 ? 1 : 0) +
  (bench_ok(9999999) == 0 ? 1 : 0) +
  (bench_ok(50) == 1 ? 1 : 0) +
  (bench_ok(500) == 1 ? 1 : 0) +
  (bench_ok(999999) == 1 ? 1 : 0) +
  (bench_ok(0 - 100) == 0 ? 1 : 0) +
  (bench_ok(42) == 1 ? 1 : 0);

effect(mmap)
/// Check allowed gs-run flag.
fn is_run_flag(b:int) -> int =
  (w22_gs_run_policy_bf7201_eq_arg(b, 2, 4368) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4384) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4400) == 1) ? 1 : 0;

/// Check allowed gs-run app name.
fn is_run_app(b:int) -> int =
  (w22_gs_run_policy_bf7201_eq_arg(b, 2, 4416) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4432) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4464) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4480) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4496) == 1 ||
   w22_gs_run_policy_bf7201_eq_arg(b, 2, 4512) == 1) ? 1 : 0;

effect(write, mmap)
/// Run benchmark policy check.
fn run_bench_chk(b:int) -> int =
  let n = w22_gs_run_policy_bf7201_parse_nn(b, 2) in
  n < 0 ? w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2)
        : (bench_ok(n) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0)
                            : w22_gs_run_policy_bf7201_emit_str(b, 4224, 16, 1));

effect(write, mmap)
/// Dispatch selftest or policy mode.
fn w22_gs_run_policy_bf7201_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2) : (
    w22_gs_run_policy_bf7201_eq_arg(b, 1, 4288) == 1
      ? (w30_run_policy_5_run_selftest() == 14 ? w22_gs_run_policy_bf7201_emit_str(b, 4096, 43, 0) : 1)
      : (w22_gs_run_policy_bf7201_eq_arg(b, 1, 4304) == 1 && ac == 3
        ? (is_run_flag(b) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0) : w22_gs_run_policy_bf7201_emit_str(b, 4160, 17, 2))
        : (w22_gs_run_policy_bf7201_eq_arg(b, 1, 4320) == 1 && ac == 3
          ? (is_run_app(b) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0) : w22_gs_run_policy_bf7201_emit_str(b, 4192, 16, 2))
          : (w22_gs_run_policy_bf7201_eq_arg(b, 1, 4336) == 1 && ac == 3
            ? run_bench_chk(b)
            : w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2))))
  );

effect(mmap, write)
/// Run gs-run policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_run_policy_bf7201_init_strings(b) in
  bi != 999999999 ? w22_gs_run_policy_bf7201_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
