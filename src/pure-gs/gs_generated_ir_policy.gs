import "std/slice.gs"
// Pure-GS zero-libc exact scalar IR parity core for src/generated/native_{affine,layout,motion,vector}.py
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn genir_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn genir_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = genir_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn genir_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 5928230543960265543) + buf_set_u64(b, 4104, 6868633055209542721) + buf_set_u64(b, 4112, 6007618573462949712) + buf_set_u64(b, 4120, 4419248691589041221) + buf_set_u64(b, 4128, 8314049671241875792) + buf_set_u64(b, 4136, 7593462735223995763) + buf_set_u64(b, 4140, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4160, 5928230543960265543) + buf_set_u64(b, 4168, 6868633055209542721) + buf_set_u64(b, 4176, 5781875642141003600) + buf_set_u64(b, 4180, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4192, 5928230543960265543) + buf_set_u64(b, 4200, 6868633055209542721) + buf_set_u64(b, 4208, 5061299701761724240) + buf_set_u64(b, 4216, 6868642838541519169) + buf_set_u64(b, 4224, 5719388270326071632) + buf_set_u64(b, 4232, 5642802823131324242) + buf_set_u64(b, 4234, 739802341133603408) in
  let _s_arg = buf_set_u64(b, 4256, 4708036537501241925) + buf_set_u64(b, 4264, 740651104450398540) in
  let _s_fst = buf_set_u64(b, 4280, 7310580710873705773) + buf_set_u64(b, 4283, 32777976880196709) in
  let _s_faff = buf_set_u64(b, 4296, 7308895133794118957) + buf_set_byte(b, 4304, 0) in
  let _s_fgrid = buf_set_byte(b, 4312, 45) + buf_set_byte(b, 4313, 45) + buf_set_byte(b, 4314, 103) + buf_set_byte(b, 4315, 114) + buf_set_byte(b, 4316, 105) + buf_set_byte(b, 4317, 100) + buf_set_byte(b, 4318, 0) in
  let _s_fsm = buf_set_u64(b, 4328, 7526763401611259181) + buf_set_byte(b, 4336, 0) in
  let _s_fcl = buf_set_u64(b, 4344, 31645462589287725) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_faff + _s_fgrid + _s_fsm + _s_fcl) != 999999999 ? b : b;

/// Computes the packed affine IR index expression with tile offset t.
fn ir_affine(a:int, b:int, x:int, y:int, t:int) -> int =
  (a * x + b * y) + (1048576 * t);

/// Computes total grid width from cols, min_w, and gap, or -1 if invalid.
fn ir_grid(cols:int, min_w:int, gap:int) -> int =
  (cols >= 1 && min_w >= 1 && gap >= 0) ? (cols * (min_w + gap) - gap) : (0 - 1);

/// Evaluates the integer cubic Hermite smoothstep curve on [0, 1024].
fn ir_smooth(t:int) -> int =
  (t >= 0 && t <= 1024) ? (t * t * (3072 - 2 * t)) : (0 - 1);

/// Clamps value v into the inclusive range [0, lim], or -1 if lim < 0.
fn ir_clamp(v:int, lim:int) -> int =
  lim < 0 ? (0 - 1) : (v < 0 ? 0 : (v > lim ? lim : v));

/// Runs built-in generated IR policy assertions and returns pass count.
fn ir_selftest() -> int =
  (ir_affine(2, 3, 5, 7, 1) == 1048607 ? 1 : 0) +
  (ir_affine(1, 0, 10, 20, 0) == 10 ? 1 : 0) +
  (ir_affine(0, 1, 10, 20, 2) == 2097172 ? 1 : 0) +
  (ir_grid(4, 220, 16) == 928 ? 1 : 0) +
  (ir_grid(1, 220, 0) == 220 ? 1 : 0) +
  (ir_grid(0, 220, 16) == (0 - 1) ? 1 : 0) +
  (ir_grid(4, 0, 16) == (0 - 1) ? 1 : 0) +
  (ir_smooth(0) == 0 ? 1 : 0) +
  (ir_smooth(512) == 536870912 ? 1 : 0) +
  (ir_smooth(1024) == 1073741824 ? 1 : 0) +
  (ir_smooth(1025) == (0 - 1) ? 1 : 0) +
  (ir_clamp(50, 100) == 50 ? 1 : 0) +
  (ir_clamp(150, 100) == 100 ? 1 : 0) +
  (ir_clamp(0, 100) == 0 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the affine IR policy check.
fn run_affine(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  let a5 = bslice_cli_parse_nn(b, 5) in
  let a6 = bslice_cli_parse_nn(b, 6) in
  let a7 = bslice_cli_parse_nn(b, 7) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0)
    ? genir_emit_str(b, 4256, 16, 2)
    : (ir_affine(a2, a3, a4, a5, a6) == a7 ? genir_emit_str(b, 4160, 28, 0) : genir_emit_str(b, 4192, 50, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the grid IR policy check.
fn genir_run_grid(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  let a5 = bslice_cli_parse_nn(b, 5) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0)
    ? genir_emit_str(b, 4256, 16, 2)
    : (ir_grid(a2, a3, a4) == a5 ? genir_emit_str(b, 4160, 28, 0) : genir_emit_str(b, 4192, 50, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the smoothstep IR policy check.
fn run_smooth(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  (a2 < 0 || a3 < 0)
    ? genir_emit_str(b, 4256, 16, 2)
    : (ir_smooth(a2) == a3 ? genir_emit_str(b, 4160, 28, 0) : genir_emit_str(b, 4192, 50, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the clamp IR policy check.
fn run_clamp(b:int) -> int =
  let a2 = bslice_cli_parse_nn(b, 2) in
  let a3 = bslice_cli_parse_nn(b, 3) in
  let a4 = bslice_cli_parse_nn(b, 4) in
  (a2 < 0 || a3 < 0 || a4 < 0)
    ? genir_emit_str(b, 4256, 16, 2)
    : (ir_clamp(a2, a3) == a4 ? genir_emit_str(b, 4160, 28, 0) : genir_emit_str(b, 4192, 50, 1));

effect(write, mmap)
/// Dispatches generated IR policy CLI subcommands from argv.
fn genir_dispatch(b:int, ac:int) -> int =
  ac < 2 ? genir_emit_str(b, 4256, 16, 2) : (
    bslice_cli_eq_arg(b, 1, 4280) == 1
      ? (ir_selftest() == 14 ? genir_emit_str(b, 4096, 52, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4296) == 1 && ac == 8 ? run_affine(b) :
        (bslice_cli_eq_arg(b, 1, 4312) == 1 && ac == 6 ? genir_run_grid(b) :
        (bslice_cli_eq_arg(b, 1, 4328) == 1 && ac == 4 ? run_smooth(b) :
        (bslice_cli_eq_arg(b, 1, 4344) == 1 && ac == 5 ? run_clamp(b) :
        genir_emit_str(b, 4256, 16, 2)))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = genir_init_strings(b) in
  bi != 999999999 ? genir_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
