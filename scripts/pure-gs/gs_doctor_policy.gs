// Pure-GS zero-libc policy core for scripts/gs-doctor.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_doctor_policy_d519a0_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Write message slice and return rc.
fn w22_gs_doctor_policy_d519a0_emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = w22_gs_doctor_policy_d519a0_fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

/// Init doctor policy literals.
fn w22_gs_doctor_policy_d519a0_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_u64(b, 4096, 5716267834768577351) + buf_set_u64(b, 4104, 6432065284912209746) + buf_set_u64(b, 4112, 6000294739445109599) + buf_set_u64(b, 4120, 8079549348545838420) + buf_set_u64(b, 4128, 7358939177212408673) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 105) + buf_set_byte(b, 4138, 108) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 48) + buf_set_byte(b, 4141, 10) in
  let _s_ok = buf_set_byte(b, 4144, 79) + buf_set_byte(b, 4145, 75) + buf_set_byte(b, 4146, 10) in
  let _s_pass = buf_set_u64(b, 4160, 5716267834768577351) + buf_set_u64(b, 4168, 6432065284912209746) + buf_set_byte(b, 4176, 61) + buf_set_byte(b, 4177, 80) + buf_set_byte(b, 4178, 65) + buf_set_byte(b, 4179, 83) + buf_set_byte(b, 4180, 83) + buf_set_byte(b, 4181, 10) in
  let _s_err_forb_files = buf_set_u64(b, 4192, 5716267834768577351) + buf_set_u64(b, 4200, 6432065284912209746) + buf_set_u64(b, 4208, 5928179996521743933) + buf_set_u64(b, 4216, 4920536989163741010) + buf_set_u64(b, 4224, 4993446653442540868) + buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 10) in
  let _s_err_forb_tools = buf_set_u64(b, 4240, 5716267834768577351) + buf_set_u64(b, 4248, 6432065284912209746) + buf_set_u64(b, 4256, 5928179996521743933) + buf_set_u64(b, 4264, 4920536989163741010) + buf_set_u64(b, 4272, 5498700893837477188) + buf_set_byte(b, 4280, 83) + buf_set_byte(b, 4281, 10) in
  let _s_err_native = buf_set_u64(b, 4288, 5716267834768577351) + buf_set_u64(b, 4296, 6432065284912209746) + buf_set_u64(b, 4304, 5928179996521743933) + buf_set_u64(b, 4312, 4996261462835879762) + buf_set_byte(b, 4320, 95) + buf_set_byte(b, 4321, 66) + buf_set_byte(b, 4322, 73) + buf_set_byte(b, 4323, 78) + buf_set_byte(b, 4324, 83) + buf_set_byte(b, 4325, 10) in
  let _s_err_apps = buf_set_u64(b, 4336, 5716267834768577351) + buf_set_u64(b, 4344, 6432065284912209746) + buf_set_u64(b, 4352, 5928179996521743933) + buf_set_u64(b, 4360, 5575266468116914002) + buf_set_byte(b, 4368, 73) + buf_set_byte(b, 4369, 83) + buf_set_byte(b, 4370, 83) + buf_set_byte(b, 4371, 73) + buf_set_byte(b, 4372, 78) + buf_set_byte(b, 4373, 71) + buf_set_byte(b, 4374, 10) in
  let _s_err_nc_none = buf_set_u64(b, 4384, 5716267834768577351) + buf_set_u64(b, 4392, 6432065284912209746) + buf_set_u64(b, 4400, 5928179996521743933) + buf_set_u64(b, 4408, 5642815029176590162) + buf_set_byte(b, 4416, 69) + buf_set_byte(b, 4417, 10) in
  let _s_err_nc_sha = buf_set_u64(b, 4432, 5716267834768577351) + buf_set_u64(b, 4440, 6432065284912209746) + buf_set_u64(b, 4448, 5928179996521743933) + buf_set_u64(b, 4456, 4704101479404691282) + buf_set_byte(b, 4464, 10) in
  let _s_err_nc_run = buf_set_u64(b, 4480, 5716267834768577351) + buf_set_u64(b, 4488, 6432065284912209746) + buf_set_u64(b, 4496, 5928179996521743933) + buf_set_u64(b, 4504, 5644508277083365202) + buf_set_byte(b, 4512, 10) in
  let _s_err_subsys = buf_set_u64(b, 4528, 5716267834768577351) + buf_set_u64(b, 4536, 6432065284912209746) + buf_set_u64(b, 4544, 5928179996521743933) + buf_set_u64(b, 4552, 6005923122439741266) + buf_set_byte(b, 4560, 95) + buf_set_byte(b, 4561, 68) + buf_set_byte(b, 4562, 82) + buf_set_byte(b, 4563, 73) + buf_set_byte(b, 4564, 70) + buf_set_byte(b, 4565, 84) + buf_set_byte(b, 4566, 10) in
  let _s_err_manifest = buf_set_u64(b, 4576, 5716267834768577351) + buf_set_u64(b, 4584, 6432065284912209746) + buf_set_u64(b, 4592, 5928179996521743933) + buf_set_u64(b, 4600, 4991757837438639954) + buf_set_u64(b, 4608, 6072621765238936659) + buf_set_byte(b, 4616, 10) in
  let _s_err_app = buf_set_u64(b, 4624, 5641689086790095429) + buf_set_u64(b, 4632, 743182180218197839) in
  let _s_err_arg = buf_set_u64(b, 4656, 4708036537501241925) + buf_set_u64(b, 4664, 740651104450398540) in
  let _s_flag_selftest = buf_set_u64(b, 4688, 7310580710873705773) + buf_set_byte(b, 4696, 115) + buf_set_byte(b, 4697, 116) + buf_set_byte(b, 4698, 0) in
  let _s_flag_score = buf_set_u64(b, 4704, 28554795383205165) in
  let _s_flag_check_app = buf_set_u64(b, 4720, 3272818841408974125) + buf_set_byte(b, 4728, 97) + buf_set_byte(b, 4729, 112) + buf_set_byte(b, 4730, 112) + buf_set_byte(b, 4731, 0) in
  let _s_app_gc = buf_set_u64(b, 4736, 7018969345055617639) + buf_set_byte(b, 4744, 116) + buf_set_byte(b, 4745, 0) in
  let _s_app_om = buf_set_u64(b, 4752, 7867055601730610799) + buf_set_u64(b, 4760, 3275087133880184417) + buf_set_byte(b, 4768, 111) + buf_set_byte(b, 4769, 115) + buf_set_byte(b, 4770, 0) in
  let _s_app_mvpn = buf_set_byte(b, 4784, 109) + buf_set_byte(b, 4785, 121) + buf_set_byte(b, 4786, 118) + buf_set_byte(b, 4787, 112) + buf_set_byte(b, 4788, 110) + buf_set_byte(b, 4789, 0) in
  let _s_app_sl = buf_set_u64(b, 4800, 7019819289019706483) + buf_set_byte(b, 4808, 0) in
  let _s_app_ld = buf_set_byte(b, 4816, 108) + buf_set_byte(b, 4817, 101) + buf_set_byte(b, 4818, 100) + buf_set_byte(b, 4819, 103) + buf_set_byte(b, 4820, 101) + buf_set_byte(b, 4821, 114) + buf_set_byte(b, 4822, 0) in
  let _s_app_td = buf_set_byte(b, 4832, 116) + buf_set_byte(b, 4833, 101) + buf_set_byte(b, 4834, 110) + buf_set_byte(b, 4835, 100) + buf_set_byte(b, 4836, 101) + buf_set_byte(b, 4837, 114) + buf_set_byte(b, 4838, 0) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_err_forb_files + _s_err_forb_tools + _s_err_native + _s_err_apps + _s_err_nc_none + _s_err_nc_sha + _s_err_nc_run + _s_err_subsys + _s_err_manifest + _s_err_app + _s_err_arg + _s_flag_selftest + _s_flag_score + _s_flag_check_app + _s_app_gc + _s_app_om + _s_app_mvpn + _s_app_sl + _s_app_ld + _s_app_td) != 999999999 ? b : b;

/// Compute doctor policy score code.
fn doctor_score(ff:int, ft:int, nb:int, at:int, au:int, nc:int, ns:int, nr:int, sf:int, mf:int) -> int =
  au < 0 ? 9 :
  (ff != 0 ? 1 :
  (ft != 0 ? 2 :
  (nb < 6 ? 3 :
  (at < 6 ? 4 :
  (nc <= 0 ? 5 :
  (ns != 0 ? 6 :
  (nr != 0 ? 7 :
  (sf != 0 ? 8 :
  (mf != 0 ? 9 : 0)))))))));

/// Run doctor policy self-tests.
fn doctor_selftest() -> int =
  (doctor_score(0,0,6,6,0,19,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(0,0,7,6,3,19,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(1,0,6,6,0,19,0,0,0,0) == 1 ? 1 : 0) +
  (doctor_score(0,1,6,6,0,19,0,0,0,0) == 2 ? 1 : 0) +
  (doctor_score(0,0,5,6,0,19,0,0,0,0) == 3 ? 1 : 0) +
  (doctor_score(0,0,6,5,0,19,0,0,0,0) == 4 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,0,0,0,0,0) == 5 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,1,0,0,0) == 6 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,1,0,0) == 7 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,1,0) == 8 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,0,1) == 9 ? 1 : 0) +
  (doctor_score(0,0,6,6,2,1,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(2,1,6,6,0,19,0,0,0,0) == 1 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,0,0) == 0 ? 1 : 0);

effect(write)
/// Emit doctor verdict line.
fn emit_doc_code(b:int, code:int) -> int =
  code == 0 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4160, 22, 0) :
  (code == 1 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4192, 42, 1) :
  (code == 2 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4240, 42, 1) :
  (code == 3 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4288, 38, 1) :
  (code == 4 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4336, 39, 1) :
  (code == 5 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4384, 34, 1) :
  (code == 6 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4432, 33, 1) :
  (code == 7 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4480, 33, 1) :
  (code == 8 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4528, 39, 1) :
  w22_gs_doctor_policy_d519a0_emit_str(b, 4576, 41, 1)))))))));

effect(mmap)
/// Check canonical app identifier.
fn is_canon_app(b:int) -> int =
  (bslice_cli_eq_arg(b, 2, 4736) == 1 ||
   bslice_cli_eq_arg(b, 2, 4752) == 1 ||
   bslice_cli_eq_arg(b, 2, 4784) == 1 ||
   bslice_cli_eq_arg(b, 2, 4800) == 1 ||
   bslice_cli_eq_arg(b, 2, 4816) == 1 ||
   bslice_cli_eq_arg(b, 2, 4832) == 1) ? 1 : 0;

effect(write, mmap)
/// Parse metrics and score doctor.
fn run_score(b:int) -> int =
  let ff = bslice_cli_parse_nn(b, 2) in
  let ft = bslice_cli_parse_nn(b, 3) in
  let nb = bslice_cli_parse_nn(b, 4) in
  let at = bslice_cli_parse_nn(b, 5) in
  let au = bslice_cli_parse_nn(b, 6) in
  let nc = bslice_cli_parse_nn(b, 7) in
  let ns = bslice_cli_parse_nn(b, 8) in
  let nr = bslice_cli_parse_nn(b, 9) in
  let sf = bslice_cli_parse_nn(b, 10) in
  let mf = bslice_cli_parse_nn(b, 11) in
  (ff < 0 || ft < 0 || nb < 0 || at < 0 || au < 0 || nc < 0 || ns < 0 || nr < 0 || sf < 0 || mf < 0)
    ? w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2)
    : emit_doc_code(b, doctor_score(ff, ft, nb, at, au, nc, ns, nr, sf, mf));

effect(write, mmap)
/// Dispatch selftest or score mode.
fn w22_gs_doctor_policy_d519a0_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4688) == 1
      ? (doctor_selftest() == 14 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4096, 46, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4704) == 1 && ac == 12
        ? run_score(b)
        : (bslice_cli_eq_arg(b, 1, 4720) == 1 && ac == 3
          ? (is_canon_app(b) == 1 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4144, 3, 0) : w22_gs_doctor_policy_d519a0_emit_str(b, 4624, 16, 2))
          : w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2)))
  );

effect(mmap, write)
/// Run doctor policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_doctor_policy_d519a0_init_strings(b) in
  bi != 999999999 ? w22_gs_doctor_policy_d519a0_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
