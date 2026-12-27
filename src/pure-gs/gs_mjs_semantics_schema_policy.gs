import "std/slice.gs"
// Pure-GS zero-libc policy core for src/{native-semantics,zero-dep-schema}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn msem_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn msem_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = msem_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn msem_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 4705493410055932493) + buf_set_u64(b, 4104, 4851326034823959630) + buf_set_u64(b, 4112, 5498702040090363208) + buf_set_u64(b, 4120, 5065499905269252937) + buf_set_u64(b, 4128, 5999164402972181844) + buf_set_u64(b, 4136, 3548119020830990419) + buf_set_u64(b, 4144, 3476053687261339700) + buf_set_byte(b, 4152, 10) in
  let _s_ok = buf_set_u64(b, 4160, 4705493410055932493) + buf_set_u64(b, 4168, 4851326034823959630) + buf_set_u64(b, 4176, 5498702040090363208) + buf_set_u64(b, 4184, 6004214541097452361) + buf_set_byte(b, 4192, 10) in
  let _s_fail = buf_set_u64(b, 4208, 4705493410055932493) + buf_set_u64(b, 4216, 4851326034823959630) + buf_set_u64(b, 4224, 5498702040090363208) + buf_set_u64(b, 4232, 5496996590115177289) + buf_set_byte(b, 4240, 10) in
  let _s_arg = buf_set_u64(b, 4256, 4702385086120743493) + buf_set_u64(b, 4263, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4288, 7310580710873705773) + buf_set_u64(b, 4291, 32777976880196709) in
  let _s_fcl = buf_set_u64(b, 4320, 7310315681443163437) + buf_set_u64(b, 4326, 28268896719824243) in
  let _s_fsch = buf_set_u64(b, 4352, 7020378893159968045) + buf_set_u64(b, 4360, 32480047901139501) in
  let _s_flazy = buf_set_u64(b, 4384, 8299423254841142573) + buf_set_u64(b, 4390, 32760384559870765) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fcl + _s_fsch + _s_flazy) != 999999999 ? b : b;

/// Returns 1 if the semantic clause tag is recognized.
fn clause_valid(tag:int) -> int =
  (tag == 13 || tag == 14 || tag == 15) ? 1 : 0;

/// Checks that schema value val falls within inclusive bounds [lo, hi].
fn schema_bounds_ok(val:int, lo:int, hi:int) -> int =
  (lo <= hi && val >= lo && val <= hi) ? 1 : 0;

/// Evaluates lazy branch selection policy for operator op and condition cond.
fn lazy_select(op:int, cond:int) -> int =
  op == 0 ? (cond != 0 ? 1 : 0) : (op == 1 ? 1 : (0 - 1));

/// Runs built-in semantics/schema policy assertions and returns pass count.
fn sem_selftest() -> int =
  (clause_valid(13) == 1 ? 1 : 0) +
  (clause_valid(14) == 1 ? 1 : 0) +
  (clause_valid(15) == 1 ? 1 : 0) +
  (clause_valid(12) == 0 ? 1 : 0) +
  (clause_valid(16) == 0 ? 1 : 0) +
  (schema_bounds_ok(5, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(0, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(10, 0, 10) == 1 ? 1 : 0) +
  (schema_bounds_ok(11, 0, 10) == 0 ? 1 : 0) +
  (schema_bounds_ok(5, 10, 0) == 0 ? 1 : 0) +
  (lazy_select(0, 0) == 0 ? 1 : 0) +
  (lazy_select(0, 1) == 1 ? 1 : 0) +
  (lazy_select(1, 0) == 1 ? 1 : 0) +
  (lazy_select(2, 0) == (0 - 1) ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the clause validity policy check.
fn run_cl(b:int) -> int =
  let t = bslice_cli_parse_nn(b, 2) in
  t < 0 ? msem_emit_str(b, 4256, 15, 2)
        : (clause_valid(t) == 1
          ? msem_emit_str(b, 4160, 33, 0)
          : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the schema bounds policy check.
fn run_sch(b:int) -> int =
  let v = bslice_cli_parse_nn(b, 2) in
  let lo = bslice_cli_parse_nn(b, 3) in
  let hi = bslice_cli_parse_nn(b, 4) in
  (v < 0 || lo < 0 || hi < 0)
    ? msem_emit_str(b, 4256, 15, 2)
    : (schema_bounds_ok(v, lo, hi) == 1
      ? msem_emit_str(b, 4160, 33, 0)
      : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the lazy select policy check.
fn run_lazy(b:int) -> int =
  let op = bslice_cli_parse_nn(b, 2) in
  let cond = bslice_cli_parse_nn(b, 3) in
  let exp = bslice_cli_parse_nn(b, 4) in
  (op < 0 || cond < 0 || exp < 0)
    ? msem_emit_str(b, 4256, 15, 2)
    : (lazy_select(op, cond) == exp
      ? msem_emit_str(b, 4160, 33, 0)
      : msem_emit_str(b, 4208, 33, 1));

effect(write, mmap)
/// Dispatches semantics/schema policy CLI subcommands from argv.
fn msem_dispatch(b:int, ac:int) -> int =
  ac < 2 ? msem_emit_str(b, 4256, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4288) == 1
      ? (sem_selftest() == 14 ? msem_emit_str(b, 4096, 57, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4320) == 1 && ac == 3
        ? run_cl(b)
        : (bslice_cli_eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_sch(b)
          : (bslice_cli_eq_arg(b, 1, 4384) == 1 && ac == 5
            ? run_lazy(b)
            : msem_emit_str(b, 4256, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = msem_init_strings(b) in
  bi != 999999999 ? msem_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
