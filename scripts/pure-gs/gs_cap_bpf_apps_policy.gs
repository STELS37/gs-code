// Pure-GS zero-libc policy core for scripts/test-cap-bpf-apps.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_cap_bpf_apps_policy_370239_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Write message slice and return rc.
fn w22_gs_cap_bpf_apps_policy_370239_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_gs_cap_bpf_apps_policy_370239_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_0(b:int) -> int = buf_set_u64(b, 4096, 4782629570524173127) + buf_set_u64(b, 4104, 6868922162294507088);
/// Write literal "POLICY_SELFTEST=".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_1(b:int) -> int = buf_set_u64(b, 4112, 6007618573462949712) + buf_set_u64(b, 4120, 4419248691589041221);
/// Write literal "PASS pass=14 fai".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_2(b:int) -> int = buf_set_u64(b, 4128, 8314049671241875792) + buf_set_u64(b, 4136, 7593462735223995763);
/// Write literal "l=0".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_3(b:int) -> int = buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_1_0(b:int) -> int = buf_set_u64(b, 4160, 4782629570524173127) + buf_set_u64(b, 4168, 6868922162294507088);
/// Write literal "POLICY=PASS".
fn w22_gs_cap_bpf_apps_policy_370239_is_1_1(b:int) -> int = buf_set_u64(b, 4176, 5781875642141003600) + buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_0(b:int) -> int = buf_set_u64(b, 4200, 4782629570524173127) + buf_set_u64(b, 4208, 6868922162294507088);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_1(b:int) -> int = buf_set_u64(b, 4216, 5061299701761724240) + buf_set_u64(b, 4224, 6868642838541519169);
/// Write literal "EMPTY_APPS".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_2(b:int) -> int = buf_set_u64(b, 4232, 5783008233791704389) + buf_set_byte(b, 4240, 80) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_0(b:int) -> int = buf_set_u64(b, 4256, 4782629570524173127) + buf_set_u64(b, 4264, 6868922162294507088);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_1(b:int) -> int = buf_set_u64(b, 4272, 5061299701761724240) + buf_set_u64(b, 4280, 6868642838541519169);
/// Write literal "ZERO_PARITY".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_2(b:int) -> int = buf_set_u64(b, 4288, 5927106954879190362) + buf_set_byte(b, 4296, 73) + buf_set_byte(b, 4297, 84) + buf_set_byte(b, 4298, 89) + buf_set_byte(b, 4299, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_0(b:int) -> int = buf_set_u64(b, 4312, 4782629570524173127) + buf_set_u64(b, 4320, 6868922162294507088);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_1(b:int) -> int = buf_set_u64(b, 4328, 5061299701761724240) + buf_set_u64(b, 4336, 6868642838541519169);
/// Write literal "NZ_PARITY".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_2(b:int) -> int = buf_set_u64(b, 4344, 6073476012960602702) + buf_set_byte(b, 4352, 89) + buf_set_byte(b, 4353, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_0(b:int) -> int = buf_set_u64(b, 4368, 4782629570524173127) + buf_set_u64(b, 4376, 6868922162294507088);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_1(b:int) -> int = buf_set_u64(b, 4384, 5061299701761724240) + buf_set_u64(b, 4392, 6868642838541519169);
/// Write literal "RUNNER_SIZE".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_2(b:int) -> int = buf_set_u64(b, 4400, 6007610885555508562) + buf_set_byte(b, 4408, 73) + buf_set_byte(b, 4409, 90) + buf_set_byte(b, 4410, 69) + buf_set_byte(b, 4411, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_0(b:int) -> int = buf_set_u64(b, 4424, 4782629570524173127) + buf_set_u64(b, 4432, 6868922162294507088);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_1(b:int) -> int = buf_set_u64(b, 4440, 5061299701761724240) + buf_set_u64(b, 4448, 6868642838541519169);
/// Write literal "BPF_BOUNDS".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_2(b:int) -> int = buf_set_u64(b, 4456, 5644504854463664194) + buf_set_byte(b, 4464, 68) + buf_set_byte(b, 4465, 83) + buf_set_byte(b, 4466, 10);
/// Init policy message literals.
fn w22_gs_cap_bpf_apps_policy_370239_init_strings(b:int) -> int =
  let _s_st = w22_gs_cap_bpf_apps_policy_370239_is_0_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_2(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_3(b) in
  let _s_ok = w22_gs_cap_bpf_apps_policy_370239_is_1_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_1_1(b) in
  let _s_e1 = w22_gs_cap_bpf_apps_policy_370239_is_2_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_2_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_2_2(b) in
  let _s_e2 = w22_gs_cap_bpf_apps_policy_370239_is_3_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_3_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_3_2(b) in
  let _s_e3 = w22_gs_cap_bpf_apps_policy_370239_is_4_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_4_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_4_2(b) in
  let _s_e4 = w22_gs_cap_bpf_apps_policy_370239_is_5_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_5_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_5_2(b) in
  let _s_e5 = w22_gs_cap_bpf_apps_policy_370239_is_6_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_6_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_6_2(b) in
  let _s_arg = buf_set_u64(b, 4480, 4708036537501241925) + buf_set_u64(b, 4488, 740651104450398540) in
  let _s_fst = buf_set_u64(b, 4512, 7310580710873705773) + buf_set_byte(b, 4520, 115) + buf_set_byte(b, 4521, 116) + buf_set_byte(b, 4522, 0) in
  let _s_fgate = buf_set_byte(b, 4528, 45) + buf_set_byte(b, 4529, 45) + buf_set_byte(b, 4530, 103) + buf_set_byte(b, 4531, 97) + buf_set_byte(b, 4532, 116) + buf_set_byte(b, 4533, 101) + buf_set_byte(b, 4534, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Evaluate cap BPF parity and bounds.
fn w22_gs_cap_bpf_apps_policy_370239_cap_gate(total:int, z_ok:int, nz_ok:int, r_bytes:int, b_insns:int, b_bytes:int, max_insns:int, max_runner:int) -> int =
  total <= 0 ? 1 :
  (z_ok != total ? 2 :
  (nz_ok != total ? 3 :
  ((r_bytes <= 0 || r_bytes > max_runner) ? 4 :
  ((b_insns <= 0 || b_insns > max_insns || b_bytes <= 0) ? 5 : 0))));

/// Run cap BPF policy self-tests.
fn cap_selftest() -> int =
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 91, 728, 256, 65536) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(1, 1, 1, 1, 1, 8, 1, 1) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(12, 12, 12, 65536, 256, 2048, 256, 65536) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(0, 0, 0, 8192, 91, 728, 256, 65536) == 1 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 7, 8, 8192, 91, 728, 256, 65536) == 2 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 7, 8192, 91, 728, 256, 65536) == 3 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 0, 91, 728, 256, 65536) == 4 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 65537, 91, 728, 256, 65536) == 4 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 0, 728, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 257, 728, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 91, 0, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(0, 1, 1, 0, 0, 0, 256, 65536) == 1 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(5, 4, 3, 0, 0, 0, 256, 65536) == 2 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(5, 5, 4, 0, 0, 0, 256, 65536) == 3 ? 1 : 0);

effect(write)
/// Emit policy verdict line.
fn emit_cap(b:int, code:int) -> int =
  code == 0 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4160, 28, 0) :
  (code == 1 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4200, 43, 1) :
  (code == 2 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4256, 44, 1) :
  (code == 3 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4312, 42, 1) :
  (code == 4 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4368, 44, 1) :
  w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4424, 43, 1)))));

effect(write, mmap)
/// Parse metrics and run cap BPF gate.
fn run_cap_gate(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  let a5 = bslice_cli_parse_nn(b, 5) in
  let a6 = bslice_cli_parse_nn(b, 6) in
  let a7 = bslice_cli_parse_nn(b, 7) in
  let a8 = bslice_cli_parse_nn(b, 8) in
  let a9 = bslice_cli_parse_nn(b, 9) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0)
    ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2)
    : emit_cap(b, w22_gs_cap_bpf_apps_policy_370239_cap_gate(a2, a3, a4, a5, a6, a7, a8, a9));

effect(write, mmap)
/// Dispatch selftest or gate mode.
fn w22_gs_cap_bpf_apps_policy_370239_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4512) == 1
      ? (cap_selftest() == 14 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4096, 52, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4528) == 1 && ac == 10
        ? run_cap_gate(b)
        : w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2))
  );

effect(mmap, write)
/// Run cap BPF apps policy CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_cap_bpf_apps_policy_370239_init_strings(b) in
  bi != 999999999 ? w22_gs_cap_bpf_apps_policy_370239_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
