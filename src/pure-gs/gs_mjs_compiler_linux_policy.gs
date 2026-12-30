import "std/slice.gs"
// Pure-GS zero-libc policy core for src/native-{codegen,language,machine-linux-frontend,machine-linux}.mjs
/// Writes n bytes from buf to file descriptor fd via sys_write.
effect(write)
fn mcomp_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Writes the literal slice b[off..off+len) to stdout and returns rc.
effect(write)
fn mcomp_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mcomp_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mcomp_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 5786368247021652557) + buf_set_u64(b, 4104, 5641123980544134217) + buf_set_u64(b, 4112, 4848490377375602773) + buf_set_u64(b, 4120, 4995695180055273305) + buf_set_u64(b, 4128, 2329296972264854611) + buf_set_u64(b, 4136, 2320533848002355568) + buf_set_u64(b, 4143, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4168, 5786368247021652557) + buf_set_u64(b, 4176, 5641123980544134217) + buf_set_u64(b, 4184, 4848490377375602773) + buf_set_u64(b, 4191, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 5786368247021652557) + buf_set_u64(b, 4216, 5641123980544134217) + buf_set_u64(b, 4224, 4848490377375602773) + buf_set_u64(b, 4231, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4248, 4702385086120743493) + buf_set_u64(b, 4255, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4280, 7310580710873705773) + buf_set_u64(b, 4283, 32777976880196709) in
  let _s_felf = buf_set_u64(b, 4304, 7307140313337113901) + buf_set_u64(b, 4309, 32199629150185517) in
  let _s_ffr = buf_set_u64(b, 4336, 7310589520068881709) + buf_set_u64(b, 4344, 28539402383615086) in
  let _s_fcg = buf_set_u64(b, 4368, 7306920402471824685) + buf_set_u64(b, 4376, 28538242830970222) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_felf + _s_ffr + _s_fcg) != 999999999 ? b : b;

/// Validates ELF header magic, class, machine type, and program header count.
fn elf_hdr_ok(magic_ok:int, cls:int, mach:int, phnum:int) -> int =
  (magic_ok == 1 && cls == 2 && mach == 62 && phnum >= 1 && phnum <= 16) ? 1 : 0;

/// Checks whether compiler frontend mode and isolate flag are permitted.
fn frontend_mode_ok(mode:int, isolate:int) -> int =
  (mode >= 0 && mode <= 5 && (isolate == 0 || isolate == 1) && !(mode == 4 && isolate == 1)) ? 1 : 0;

/// Validates branch and refute counts emitted in a codegen trace.
fn codegen_trace_ok(branches:int, refutes:int) -> int =
  (branches >= 0 && refutes >= 0 && refutes <= branches) ? 1 : 0;

/// Runs built-in Linux compiler policy assertions and returns pass count.
fn cl_selftest() -> int =
  (elf_hdr_ok(1, 2, 62, 2) == 1 ? 1 : 0) +
  (elf_hdr_ok(0, 2, 62, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 1, 62, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 183, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 62, 0) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 62, 17) == 0 ? 1 : 0) +
  (frontend_mode_ok(0, 1) == 1 ? 1 : 0) +
  (frontend_mode_ok(4, 0) == 1 ? 1 : 0) +
  (frontend_mode_ok(4, 1) == 0 ? 1 : 0) +
  (frontend_mode_ok(6, 0) == 0 ? 1 : 0) +
  (frontend_mode_ok(1, 2) == 0 ? 1 : 0) +
  (codegen_trace_ok(10, 10) == 1 ? 1 : 0) +
  (codegen_trace_ok(10, 0) == 1 ? 1 : 0) +
  (codegen_trace_ok(10, 11) == 0 ? 1 : 0);

/// Parses CLI arguments and runs the ELF header policy check.
effect(write, mmap)
fn run_elf(b:int) -> int =
  let a = bslice_cli_parse_nn(b, 2) in
  let c = bslice_cli_parse_nn(b, 3) in
  let m = bslice_cli_parse_nn(b, 4) in
  let p = bslice_cli_parse_nn(b, 5) in
  (a < 0 || c < 0 || m < 0 || p < 0)
    ? mcomp_emit_str(b, 4248, 15, 2)
    : (elf_hdr_ok(a, c, m, p) == 1
      ? mcomp_emit_str(b, 4168, 31, 0)
      : mcomp_emit_str(b, 4208, 31, 1));

/// Parses CLI arguments and runs the frontend mode policy check.
effect(write, mmap)
fn run_fr(b:int) -> int =
  let m = bslice_cli_parse_nn(b, 2) in
  let iso = bslice_cli_parse_nn(b, 3) in
  (m < 0 || iso < 0)
    ? mcomp_emit_str(b, 4248, 15, 2)
    : (frontend_mode_ok(m, iso) == 1
      ? mcomp_emit_str(b, 4168, 31, 0)
      : mcomp_emit_str(b, 4208, 31, 1));

/// Parses CLI arguments and runs the codegen trace policy check.
effect(write, mmap)
fn run_cg(b:int) -> int =
  let br = bslice_cli_parse_nn(b, 2) in
  let rf = bslice_cli_parse_nn(b, 3) in
  (br < 0 || rf < 0)
    ? mcomp_emit_str(b, 4248, 15, 2)
    : (codegen_trace_ok(br, rf) == 1
      ? mcomp_emit_str(b, 4168, 31, 0)
      : mcomp_emit_str(b, 4208, 31, 1));

/// Dispatches Linux compiler policy CLI subcommands from argv.
effect(write, mmap)
fn mcomp_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mcomp_emit_str(b, 4248, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4280) == 1
      ? (cl_selftest() == 14 ? mcomp_emit_str(b, 4096, 55, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4304) == 1 && ac == 6
        ? run_elf(b)
        : (bslice_cli_eq_arg(b, 1, 4336) == 1 && ac == 4
          ? run_fr(b)
          : (bslice_cli_eq_arg(b, 1, 4368) == 1 && ac == 4
            ? run_cg(b)
            : mcomp_emit_str(b, 4248, 15, 2))))
  );

/// Allocates the arena, initializes string literals, and dispatches the CLI.
effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mcomp_init_strings(b) in
  bi != 999999999 ? mcomp_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
