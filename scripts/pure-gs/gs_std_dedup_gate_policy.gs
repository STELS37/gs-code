// Pure-GS zero-libc policy core for scripts/test-gs-std-dedup.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_std_dedup_gate_policy_9930bd_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Write message slice and return rc.
fn w22_gs_std_dedup_gate_policy_9930bd_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_gs_std_dedup_gate_policy_9930bd_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_0(b:int) -> int = buf_set_u64(b, 4096, 4926731646333309767) + buf_set_u64(b, 4104, 6071212247367369797);
/// Write literal "E_POLICY_SELFTES".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_1(b:int) -> int = buf_set_u64(b, 4112, 6432065284912209733) + buf_set_u64(b, 4120, 6000294739445109599);
/// Write literal "T=PASS pass=14 f".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_2(b:int) -> int = buf_set_u64(b, 4128, 8079549348545838420) + buf_set_u64(b, 4136, 7358939177212408673);
/// Write literal "ail=0".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_3(b:int) -> int = buf_set_byte(b, 4144, 97) + buf_set_byte(b, 4145, 105) + buf_set_byte(b, 4146, 108) + buf_set_byte(b, 4147, 61) + buf_set_byte(b, 4148, 48) + buf_set_byte(b, 4149, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_1_0(b:int) -> int = buf_set_u64(b, 4160, 4926731646333309767) + buf_set_u64(b, 4168, 6071212247367369797);
/// Write literal "E_POLICY=PASS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_1_1(b:int) -> int = buf_set_u64(b, 4176, 6432065284912209733) + buf_set_byte(b, 4184, 61) + buf_set_byte(b, 4185, 80) + buf_set_byte(b, 4186, 65) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_0(b:int) -> int = buf_set_u64(b, 4200, 4926731646333309767) + buf_set_u64(b, 4208, 6071212247367369797);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_1(b:int) -> int = buf_set_u64(b, 4216, 6432065284912209733) + buf_set_u64(b, 4224, 5928179996521743933);
/// Write literal "R_DUP_HINTS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_2(b:int) -> int = buf_set_u64(b, 4232, 5280575361724473170) + buf_set_byte(b, 4240, 78) + buf_set_byte(b, 4241, 84) + buf_set_byte(b, 4242, 83) + buf_set_byte(b, 4243, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_0(b:int) -> int = buf_set_u64(b, 4248, 4926731646333309767) + buf_set_u64(b, 4256, 6071212247367369797);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_1(b:int) -> int = buf_set_u64(b, 4264, 6432065284912209733) + buf_set_u64(b, 4272, 5928179996521743933);
/// Write literal "R_STRICT_BYPASS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_2(b:int) -> int = buf_set_u64(b, 4280, 6071777340576456530) + buf_set_u64(b, 4288, 744029903432270431);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_0(b:int) -> int = buf_set_u64(b, 4304, 4926731646333309767) + buf_set_u64(b, 4312, 6071212247367369797);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_1(b:int) -> int = buf_set_u64(b, 4320, 6432065284912209733) + buf_set_u64(b, 4328, 5928179996521743933);
/// Write literal "R_CLEAN_FALSE_PO".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_2(b:int) -> int = buf_set_u64(b, 4336, 6867498247674617682) + buf_set_u64(b, 4344, 5715172678488047942);
/// Write trailing error literal chunk.
fn is_4_3(b:int) -> int = buf_set_byte(b, 4352, 83) + buf_set_byte(b, 4353, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_0(b:int) -> int = buf_set_u64(b, 4360, 4926731646333309767) + buf_set_u64(b, 4368, 6071212247367369797);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_1(b:int) -> int = buf_set_u64(b, 4376, 6432065284912209733) + buf_set_u64(b, 4384, 5928179996521743933);
/// Write literal "R_AUTOFIX_STATE".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_2(b:int) -> int = buf_set_u64(b, 4392, 5279994836764680018) + buf_set_u64(b, 4400, 740090353336672088);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_0(b:int) -> int = buf_set_u64(b, 4416, 4926731646333309767) + buf_set_u64(b, 4424, 6071212247367369797);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_1(b:int) -> int = buf_set_u64(b, 4432, 6432065284912209733) + buf_set_u64(b, 4440, 5928179996521743933);
/// Write literal "R_STALE_INDEX".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_2(b:int) -> int = buf_set_u64(b, 4448, 6864977050467524434) + buf_set_byte(b, 4456, 73) + buf_set_byte(b, 4457, 78) + buf_set_byte(b, 4458, 68) + buf_set_byte(b, 4459, 69) + buf_set_byte(b, 4460, 88) + buf_set_byte(b, 4461, 10);
/// Init policy message literals.
fn w22_gs_std_dedup_gate_policy_9930bd_init_strings(b:int) -> int =
  let _s_st = w22_gs_std_dedup_gate_policy_9930bd_is_0_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_2(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_3(b) in
  let _s_ok = w22_gs_std_dedup_gate_policy_9930bd_is_1_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_1_1(b) in
  let _s_e1 = w22_gs_std_dedup_gate_policy_9930bd_is_2_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_2_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_2_2(b) in
  let _s_e2 = w22_gs_std_dedup_gate_policy_9930bd_is_3_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_3_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_3_2(b) in
  let _s_e3 = w22_gs_std_dedup_gate_policy_9930bd_is_4_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_4_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_4_2(b) + is_4_3(b) in
  let _s_e4 = w22_gs_std_dedup_gate_policy_9930bd_is_5_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_5_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_5_2(b) in
  let _s_e5 = w22_gs_std_dedup_gate_policy_9930bd_is_6_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_6_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_6_2(b) in
  let _s_arg = buf_set_u64(b, 4472, 4708036537501241925) + buf_set_u64(b, 4480, 740651104450398540) in
  let _s_fst = buf_set_u64(b, 4504, 7310580710873705773) + buf_set_byte(b, 4512, 115) + buf_set_byte(b, 4513, 116) + buf_set_byte(b, 4514, 0) in
  let _s_fgate = buf_set_byte(b, 4520, 45) + buf_set_byte(b, 4521, 45) + buf_set_byte(b, 4522, 103) + buf_set_byte(b, 4523, 97) + buf_set_byte(b, 4524, 116) + buf_set_byte(b, 4525, 101) + buf_set_byte(b, 4526, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Evaluate std dedup policy counters.
fn dedup_gate(d_chk:int, d_hints:int, strict_rej:int, c_chk:int, c_hints:int, af_dry:int, af_live:int, af_rem:int, idx_fresh:int) -> int =
  (d_chk != 4 || d_hints != 3) ? 1 :
  (strict_rej != 1 ? 2 :
  ((c_chk != 1 || c_hints != 0) ? 3 :
  ((af_dry != 1 || af_live != 1 || af_rem != 0) ? 4 :
  (idx_fresh != 1 ? 5 : 0))));

/// Run dedup policy self-tests.
fn dedup_selftest() -> int =
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 0, 1) == 0 ? 1 : 0) +
  (dedup_gate(3, 3, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 2, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 4, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 3, 0, 1, 0, 1, 1, 0, 1) == 2 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 0, 0, 1, 1, 0, 1) == 3 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 1, 1, 1, 0, 1) == 3 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 0, 1, 0, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 0, 0, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 1, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 0, 0) == 5 ? 1 : 0) +
  (dedup_gate(0, 0, 0, 0, 1, 0, 0, 1, 0) == 1 ? 1 : 0) +
  (dedup_gate(4, 3, 0, 0, 1, 0, 0, 1, 0) == 2 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 2, 0, 1, 1, 0, 1) == 3 ? 1 : 0);

effect(write)
/// Emit policy verdict line.
fn emit_dedup(b:int, code:int) -> int =
  code == 0 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4160, 30, 0) :
  (code == 1 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4200, 44, 1) :
  (code == 2 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4248, 48, 1) :
  (code == 3 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4304, 50, 1) :
  (code == 4 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4360, 48, 1) :
  w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4416, 46, 1)))));

effect(write, mmap)
/// Parse metrics and run dedup gate.
fn run_dedup_gate(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  let a5 = bslice_cli_parse_nn(b, 5) in
  let a6 = bslice_cli_parse_nn(b, 6) in
  let a7 = bslice_cli_parse_nn(b, 7) in
  let a8 = bslice_cli_parse_nn(b, 8) in
  let a9 = bslice_cli_parse_nn(b, 9) in
  let a10 = bslice_cli_parse_nn(b, 10) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0 || a10 < 0)
    ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2)
    : emit_dedup(b, dedup_gate(a2, a3, a4, a5, a6, a7, a8, a9, a10));

effect(write, mmap)
/// Dispatch selftest or gate mode.
fn w22_gs_std_dedup_gate_policy_9930bd_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4504) == 1
      ? (dedup_selftest() == 14 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4096, 54, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4520) == 1 && ac == 11
        ? run_dedup_gate(b)
        : w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2))
  );

effect(mmap, write)
/// Run std dedup gate policy CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_std_dedup_gate_policy_9930bd_init_strings(b) in
  bi != 999999999 ? w22_gs_std_dedup_gate_policy_9930bd_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
