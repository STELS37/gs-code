// Pure-GS zero-libc policy core for scripts/pure-gs/gs_run_cli.gs
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_run_policy_bf7201_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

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
  let _s_selftest_ok = buf_set_u64(b, 4096, 5791433774182912839) + buf_set_u64(b, 4104, 4995441248669617231) + buf_set_u64(b, 4112, 5781870213235754572) + buf_set_u64(b, 4120, 8319100070890001217) + buf_set_u64(b, 4128, 7811882119905685821) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 48) + buf_set_byte(b, 4138, 10) in
  let _s_ok = buf_set_byte(b, 4144, 79) + buf_set_byte(b, 4145, 75) + buf_set_byte(b, 4146, 10) in
  let _s_err_flag = buf_set_u64(b, 4160, 5641689086790095429) + buf_set_u64(b, 4168, 5134468915309467471) + buf_set_byte(b, 4176, 10) in
  let _s_err_app = buf_set_u64(b, 4192, 5641689086790095429) + buf_set_u64(b, 4200, 743182180218197839) in
  let _s_err_range = buf_set_u64(b, 4224, 4849890000093991493) + buf_set_u64(b, 4232, 740076115201253192) in
  let _s_err_arg = buf_set_u64(b, 4256, 4708036537501241925) + buf_set_u64(b, 4264, 740651104450398540) in
  let _s_flag_st = buf_set_u64(b, 4288, 7310580710873705773) + buf_set_byte(b, 4296, 115) + buf_set_byte(b, 4297, 116) + buf_set_byte(b, 4298, 0) in
  let _s_flag_cf = buf_set_u64(b, 4304, 3272818841408974125) + buf_set_byte(b, 4312, 102) + buf_set_byte(b, 4313, 108) + buf_set_byte(b, 4314, 97) + buf_set_byte(b, 4315, 103) + buf_set_byte(b, 4316, 0) in
  let _s_flag_ca = buf_set_u64(b, 4320, 3272818841408974125) + buf_set_byte(b, 4328, 97) + buf_set_byte(b, 4329, 112) + buf_set_byte(b, 4330, 112) + buf_set_byte(b, 4331, 0) in
  let _s_flag_cb = buf_set_u64(b, 4336, 3272818841408974125) + buf_set_u64(b, 4344, 8388285707322287458) + buf_set_byte(b, 4352, 101) + buf_set_byte(b, 4353, 114) + buf_set_byte(b, 4354, 115) + buf_set_byte(b, 4355, 0) in
  let _s_m_list = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 108) + buf_set_byte(b, 4371, 105) + buf_set_byte(b, 4372, 115) + buf_set_byte(b, 4373, 116) + buf_set_byte(b, 4374, 0) in
  let _s_m_smoke = buf_set_u64(b, 4384, 28547098969582893) in
  let _s_m_bench = buf_set_u64(b, 4400, 29382723376393517) in
  let _s_a_gc = buf_set_u64(b, 4416, 7018969345055617639) + buf_set_byte(b, 4424, 116) + buf_set_byte(b, 4425, 0) in
  let _s_a_om = buf_set_u64(b, 4432, 7867055601730610799) + buf_set_u64(b, 4440, 3275087133880184417) + buf_set_byte(b, 4448, 111) + buf_set_byte(b, 4449, 115) + buf_set_byte(b, 4450, 0) in
  let _s_a_mv = buf_set_byte(b, 4464, 109) + buf_set_byte(b, 4465, 121) + buf_set_byte(b, 4466, 118) + buf_set_byte(b, 4467, 112) + buf_set_byte(b, 4468, 110) + buf_set_byte(b, 4469, 0) in
  let _s_a_sl = buf_set_u64(b, 4480, 7019819289019706483) + buf_set_byte(b, 4488, 0) in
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
  (bslice_cli_eq_arg(b, 2, 4368) == 1 ||
   bslice_cli_eq_arg(b, 2, 4384) == 1 ||
   bslice_cli_eq_arg(b, 2, 4400) == 1) ? 1 : 0;

/// Check allowed gs-run app name.
fn is_run_app(b:int) -> int =
  (bslice_cli_eq_arg(b, 2, 4416) == 1 ||
   bslice_cli_eq_arg(b, 2, 4432) == 1 ||
   bslice_cli_eq_arg(b, 2, 4464) == 1 ||
   bslice_cli_eq_arg(b, 2, 4480) == 1 ||
   bslice_cli_eq_arg(b, 2, 4496) == 1 ||
   bslice_cli_eq_arg(b, 2, 4512) == 1) ? 1 : 0;

effect(write, mmap)
/// Run benchmark policy check.
fn run_bench_chk(b:int) -> int =
  let n = bslice_cli_parse_nn(b, 2) in
  n < 0 ? w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2)
        : (bench_ok(n) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0)
                            : w22_gs_run_policy_bf7201_emit_str(b, 4224, 16, 1));

effect(write, mmap)
/// Dispatch selftest or policy mode.
fn w22_gs_run_policy_bf7201_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4288) == 1
      ? (w30_run_policy_5_run_selftest() == 14 ? w22_gs_run_policy_bf7201_emit_str(b, 4096, 43, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4304) == 1 && ac == 3
        ? (is_run_flag(b) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0) : w22_gs_run_policy_bf7201_emit_str(b, 4160, 17, 2))
        : (bslice_cli_eq_arg(b, 1, 4320) == 1 && ac == 3
          ? (is_run_app(b) == 1 ? w22_gs_run_policy_bf7201_emit_str(b, 4144, 3, 0) : w22_gs_run_policy_bf7201_emit_str(b, 4192, 16, 2))
          : (bslice_cli_eq_arg(b, 1, 4336) == 1 && ac == 3
            ? run_bench_chk(b)
            : w22_gs_run_policy_bf7201_emit_str(b, 4256, 16, 2))))
  );

effect(mmap, write)
/// Run gs-run policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_run_policy_bf7201_init_strings(b) in
  bi != 999999999 ? w22_gs_run_policy_bf7201_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
