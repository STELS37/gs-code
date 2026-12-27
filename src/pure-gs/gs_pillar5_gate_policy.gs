import "std/slice.gs"
// Pure-GS zero-libc policy core for pillar5/gate/run_p5_master_gate.sh and run_p5_deterministic_replay_gate.sh
/// Write n bytes from buffer buf to file descriptor fd via raw write syscall.
effect(write)
/// Performs a raw write syscall wrapper for pillar5 policy gate output.
fn w23_gs_pillar5_gate_policy_516d85_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Advance non-negative decimal integer parsing state by one byte in buffer b.
effect(mmap)

/// Write len bytes from scratch buffer b at offset off to stdout/stderr and return rc.
effect(write)
/// Emits a length-bounded string slice from the policy arena to stdout.
fn w21_516d85_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w23_gs_pillar5_gate_policy_516d85_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Write static string table chunk c0 (offset 4096: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c0 in the arena.
fn w21_516d85__init_c0(b:int) -> int = buf_set_u64(b, 4096, 4705219588460073799) + buf_set_u64(b, 4100, 5142887926879505481);
/// Write static string table chunk c1 (offset 4108: ATE_POLICY_S).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c1 in the arena.
fn w21_516d85__init_c1(b:int) -> int = buf_set_u64(b, 4108, 5281683669613106241) + buf_set_u64(b, 4112, 6007618573462949712);
/// Write static string table chunk c2 (offset 4120: ELFTEST=PASS).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c2 in the arena.
fn w21_516d85__init_c2(b:int) -> int = buf_set_u64(b, 4120, 4419248691589041221) + buf_set_u64(b, 4124, 6004214541097128773);
/// Write static string table chunk c3 (offset 4132:  pass=14 fai).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c3 in the arena.
fn w21_516d85__init_c3(b:int) -> int = buf_set_u64(b, 4132, 3760854729897373728) + buf_set_u64(b, 4136, 7593462735223995763);
/// Write static string table chunk c4 (offset 4144: l=0\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c4 in the arena.
fn w21_516d85__init_c4(b:int) -> int = buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10);
/// Write static string table chunk c5 (offset 4160: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c5 in the arena.
fn w21_516d85__init_c5(b:int) -> int = buf_set_u64(b, 4160, 4705219588460073799) + buf_set_u64(b, 4164, 5142887926879505481);
/// Write static string table chunk c6 (offset 4172: ATE_POLICY=P).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c6 in the arena.
fn w21_516d85__init_c6(b:int) -> int = buf_set_u64(b, 4172, 5281683669613106241) + buf_set_u64(b, 4176, 5781875642141003600);
/// Write static string table chunk c7 (offset 4184: ASS\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c7 in the arena.
fn w21_516d85__init_c7(b:int) -> int = buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10);
/// Write static string table chunk c8 (offset 4192: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c8 in the arena.
fn w21_516d85__init_c8(b:int) -> int = buf_set_u64(b, 4192, 4705219588460073799) + buf_set_u64(b, 4196, 5142887926879505481);
/// Write static string table chunk c9 (offset 4204: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c9 in the arena.
fn w21_516d85__init_c9(b:int) -> int = buf_set_u64(b, 4204, 5281683669613106241) + buf_set_u64(b, 4208, 5061299701761724240);
/// Write static string table chunk c10 (offset 4216: AIL ERR_LAW_).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c10 in the arena.
fn w21_516d85__init_c10(b:int) -> int = buf_set_u64(b, 4216, 6868642838541519169) + buf_set_u64(b, 4220, 6870031552849531461);
/// Write static string table chunk c11 (offset 4228: GATE\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c11 in the arena.
fn w21_516d85__init_c11(b:int) -> int = buf_set_byte(b, 4228, 71) + buf_set_byte(b, 4229, 65) + buf_set_byte(b, 4230, 84) + buf_set_byte(b, 4231, 69) + buf_set_byte(b, 4232, 10);
/// Write static string table chunk c12 (offset 4240: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c12 in the arena.
fn w21_516d85__init_c12(b:int) -> int = buf_set_u64(b, 4240, 4705219588460073799) + buf_set_u64(b, 4244, 5142887926879505481);
/// Write static string table chunk c13 (offset 4252: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c13 in the arena.
fn w21_516d85__init_c13(b:int) -> int = buf_set_u64(b, 4252, 5281683669613106241) + buf_set_u64(b, 4256, 5061299701761724240);
/// Write static string table chunk c14 (offset 4264: AIL ERR_FSM_).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c14 in the arena.
fn w21_516d85__init_c14(b:int) -> int = buf_set_u64(b, 4264, 6868642838541519169) + buf_set_u64(b, 4268, 6867236568521921093);
/// Write static string table chunk c15 (offset 4276: GATE\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c15 in the arena.
fn w21_516d85__init_c15(b:int) -> int = buf_set_byte(b, 4276, 71) + buf_set_byte(b, 4277, 65) + buf_set_byte(b, 4278, 84) + buf_set_byte(b, 4279, 69) + buf_set_byte(b, 4280, 10);
/// Write static string table chunk c16 (offset 4288: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c16 in the arena.
fn w21_516d85__init_c16(b:int) -> int = buf_set_u64(b, 4288, 4705219588460073799) + buf_set_u64(b, 4292, 5142887926879505481);
/// Write static string table chunk c17 (offset 4300: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c17 in the arena.
fn w21_516d85__init_c17(b:int) -> int = buf_set_u64(b, 4300, 5281683669613106241) + buf_set_u64(b, 4304, 5061299701761724240);
/// Write static string table chunk c18 (offset 4312: AIL ERR_REPL).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c18 in the arena.
fn w21_516d85__init_c18(b:int) -> int = buf_set_u64(b, 4312, 6868642838541519169) + buf_set_u64(b, 4316, 5498971365108240965);
/// Write static string table chunk c19 (offset 4324: AY_GATE\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c19 in the arena.
fn w21_516d85__init_c19(b:int) -> int = buf_set_u64(b, 4324, 740090353119353153);
/// Write static string table chunk c20 (offset 4336: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c20 in the arena.
fn w21_516d85__init_c20(b:int) -> int = buf_set_u64(b, 4336, 4705219588460073799) + buf_set_u64(b, 4340, 5142887926879505481);
/// Write static string table chunk c21 (offset 4348: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c21 in the arena.
fn w21_516d85__init_c21(b:int) -> int = buf_set_u64(b, 4348, 5281683669613106241) + buf_set_u64(b, 4352, 5061299701761724240);
/// Write static string table chunk c22 (offset 4360: AIL ERR_ENUM).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c22 in the arena.
fn w21_516d85__init_c22(b:int) -> int = buf_set_u64(b, 4360, 6868642838541519169) + buf_set_u64(b, 4364, 5572446173799797317);
/// Write static string table chunk c23 (offset 4372: _GATE\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c23 in the arena.
fn w21_516d85__init_c23(b:int) -> int = buf_set_byte(b, 4372, 95) + buf_set_byte(b, 4373, 71) + buf_set_byte(b, 4374, 65) + buf_set_byte(b, 4375, 84) + buf_set_byte(b, 4376, 69) + buf_set_byte(b, 4377, 10);
/// Write static string table chunk c24 (offset 4384: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c24 in the arena.
fn w21_516d85__init_c24(b:int) -> int = buf_set_u64(b, 4384, 4705219588460073799) + buf_set_u64(b, 4388, 5142887926879505481);
/// Write static string table chunk c25 (offset 4396: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c25 in the arena.
fn w21_516d85__init_c25(b:int) -> int = buf_set_u64(b, 4396, 5281683669613106241) + buf_set_u64(b, 4400, 5061299701761724240);
/// Write static string table chunk c26 (offset 4408: AIL ERR_SHA2).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c26 in the arena.
fn w21_516d85__init_c26(b:int) -> int = buf_set_u64(b, 4408, 6868642838541519169) + buf_set_u64(b, 4412, 3621255098301305413);
/// Write static string table chunk c27 (offset 4420: 56SUMS\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c27 in the arena.
fn w21_516d85__init_c27(b:int) -> int = buf_set_byte(b, 4420, 53) + buf_set_byte(b, 4421, 54) + buf_set_byte(b, 4422, 83) + buf_set_byte(b, 4423, 85) + buf_set_byte(b, 4424, 77) + buf_set_byte(b, 4425, 83) + buf_set_byte(b, 4426, 10);
/// Write static string table chunk c28 (offset 4432: GS_PILLAR5_G).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c28 in the arena.
fn w21_516d85__init_c28(b:int) -> int = buf_set_u64(b, 4432, 4705219588460073799) + buf_set_u64(b, 4436, 5142887926879505481);
/// Write static string table chunk c29 (offset 4444: ATE_POLICY=F).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c29 in the arena.
fn w21_516d85__init_c29(b:int) -> int = buf_set_u64(b, 4444, 5281683669613106241) + buf_set_u64(b, 4448, 5061299701761724240);
/// Write static string table chunk c30 (offset 4456: AIL ERR_NONZ).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c30 in the arena.
fn w21_516d85__init_c30(b:int) -> int = buf_set_u64(b, 4456, 6868642838541519169) + buf_set_u64(b, 4460, 6507225709622219333);
/// Write static string table chunk c31 (offset 4468: ERO_LIBC\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c31 in the arena.
fn w21_516d85__init_c31(b:int) -> int = buf_set_u64(b, 4468, 4846516741369451077) + buf_set_byte(b, 4476, 10);
/// Write static string table chunk c32 (offset 4480: ERR_INVALID_).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c32 in the arena.
fn w21_516d85__init_c32(b:int) -> int = buf_set_u64(b, 4480, 4708036537501241925) + buf_set_u64(b, 4484, 6864692323881995849);
/// Write static string table chunk c33 (offset 4492: ARG\n).
effect(mmap)
/// Initializes pillar5 gate policy string chunk c33 in the arena.
fn w21_516d85__init_c33(b:int) -> int = buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 82) + buf_set_byte(b, 4494, 71) + buf_set_byte(b, 4495, 10);

/// Populate the static CLI message string table inside scratch buffer b.
effect(mmap)
/// Runs all pillar5 gate policy string chunk initializers (c0..c33).
fn w21_516d85_init_strings(b:int) -> int =
  let _s_st = w21_516d85__init_c0(b) + w21_516d85__init_c1(b) + w21_516d85__init_c2(b) + w21_516d85__init_c3(b) + w21_516d85__init_c4(b) in
  let _s_ok = w21_516d85__init_c5(b) + w21_516d85__init_c6(b) + w21_516d85__init_c7(b) in
  let _s_e1 = w21_516d85__init_c8(b) + w21_516d85__init_c9(b) + w21_516d85__init_c10(b) + w21_516d85__init_c11(b) in
  let _s_e2 = w21_516d85__init_c12(b) + w21_516d85__init_c13(b) + w21_516d85__init_c14(b) + w21_516d85__init_c15(b) in
  let _s_e3 = w21_516d85__init_c16(b) + w21_516d85__init_c17(b) + w21_516d85__init_c18(b) + w21_516d85__init_c19(b) in
  let _s_e4 = w21_516d85__init_c20(b) + w21_516d85__init_c21(b) + w21_516d85__init_c22(b) + w21_516d85__init_c23(b) in
  let _s_e5 = w21_516d85__init_c24(b) + w21_516d85__init_c25(b) + w21_516d85__init_c26(b) + w21_516d85__init_c27(b) in
  let _s_e6 = w21_516d85__init_c28(b) + w21_516d85__init_c29(b) + w21_516d85__init_c30(b) + w21_516d85__init_c31(b) in
  let _s_arg = w21_516d85__init_c32(b) + w21_516d85__init_c33(b) in
  let _s_fst = buf_set_u64(b, 4504, 7310580710873705773) + buf_set_u64(b, 4507, 32777976880196709) in
  let _s_fgate = buf_set_byte(b, 4520, 45) + buf_set_byte(b, 4521, 45) + buf_set_byte(b, 4522, 103) + buf_set_byte(b, 4523, 97) + buf_set_byte(b, 4524, 116) + buf_set_byte(b, 4525, 101) + buf_set_byte(b, 4526, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_e6 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Evaluate the 6-flag Pillar 5 gate predicate and return 0 or failing flag index 1..6.
fn p5_gate(x1:int, x2:int, x3:int, x4:int, x5:int, x6:int) -> int =
  x1 != 1 ? 1 :
  (x2 != 1 ? 2 :
  (x3 != 1 ? 3 :
  (x4 != 1 ? 4 :
  (x5 != 1 ? 5 :
  (x6 != 1 ? 6 : 0)))));

/// Run built-in self-test vectors for p5_gate and return count of passing assertions.
fn p5_selftest() -> int =
  (p5_gate(1, 1, 1, 1, 1, 1) == 0 ? 1 : 0) +
  (p5_gate(0, 1, 1, 1, 1, 1) == 1 ? 1 : 0) +
  (p5_gate(2, 1, 1, 1, 1, 1) == 1 ? 1 : 0) +
  (p5_gate(1, 0, 1, 1, 1, 1) == 2 ? 1 : 0) +
  (p5_gate(1, 1, 0, 1, 1, 1) == 3 ? 1 : 0) +
  (p5_gate(1, 1, 1, 0, 1, 1) == 4 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 0, 1) == 5 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 1, 0) == 6 ? 1 : 0) +
  (p5_gate(0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) +
  (p5_gate(1, 0, 0, 0, 0, 0) == 2 ? 1 : 0) +
  (p5_gate(1, 1, 0, 0, 0, 0) == 3 ? 1 : 0) +
  (p5_gate(1, 1, 1, 0, 0, 0) == 4 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 0, 0) == 5 ? 1 : 0) +
  (p5_gate(1, 1, 1, 1, 1, 2) == 6 ? 1 : 0);

/// Parse six CLI integer flags from scratch buffer b and emit the Pillar 5 gate verdict.
effect(write)
/// Evaluates the pillar5 policy gate check and emits verdict output.
fn run_p5_gate(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  let a5 = bslice_cli_parse_nn(b, 5) in
  let a6 = bslice_cli_parse_nn(b, 6) in
  let a7 = bslice_cli_parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? w21_516d85_emit_str(b, 4480, 16, 2)
    : (let rc = p5_gate(a2, a3, a4, a5, a6, a7) in
      rc == 0 ? w21_516d85_emit_str(b, 4160, 28, 0) :
      (rc == 1 ? w21_516d85_emit_str(b, 4192, 41, 1) :
      (rc == 2 ? w21_516d85_emit_str(b, 4240, 41, 1) :
      (rc == 3 ? w21_516d85_emit_str(b, 4288, 44, 1) :
      (rc == 4 ? w21_516d85_emit_str(b, 4336, 42, 1) :
      (rc == 5 ? w21_516d85_emit_str(b, 4384, 43, 1) :
      w21_516d85_emit_str(b, 4432, 45, 1)))))));

/// Dispatch CLI subcommands (--selftest or gate flags) using scratch buffer b and argc ac.
effect(write)
/// Dispatches CLI arguments and invokes the pillar5 gate policy check.
fn w21_516d85_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_516d85_emit_str(b, 4480, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4504) == 1
      ? (p5_selftest() == 14 ? w21_516d85_emit_str(b, 4096, 52, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4520) == 1 && ac == 8
        ? run_p5_gate(b)
        : w21_516d85_emit_str(b, 4480, 16, 2))
  );

/// Program entrypoint: map scratch buffer, initialize strings, and dispatch Pillar 5 CLI.
effect(mmap, write)
/// Entry point initializing policy strings and dispatching the pillar5 gate.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_516d85_init_strings(b) in
  bi != 999999999 ? w21_516d85_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
