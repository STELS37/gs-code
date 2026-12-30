import "std/slice.gs"
// Pure-GS zero-libc policy core for src/{graph,native-path,native-ordered-page,native-index-search,native-module-index}.mjs
/// Writes n bytes from buf to file descriptor fd via sys_write.
effect(write)
fn midx_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Writes the literal slice b[off..off+len) to stdout and returns rc.
effect(write)
fn midx_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = midx_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn midx_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 4991200364072225357) + buf_set_u64(b, 4104, 6865825873409826648) + buf_set_u64(b, 4112, 6007618573462949712) + buf_set_u64(b, 4120, 4419248691589041221) + buf_set_u64(b, 4128, 8314049671241875792) + buf_set_u64(b, 4136, 7593462735223995763) + buf_set_u64(b, 4140, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4160, 4991200364072225357) + buf_set_u64(b, 4168, 6865825873409826648) + buf_set_u64(b, 4176, 5781875642141003600) + buf_set_u64(b, 4180, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 4991200364072225357) + buf_set_u64(b, 4216, 6865825873409826648) + buf_set_u64(b, 4224, 5061299701761724240) + buf_set_u64(b, 4228, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4256, 4702385086120743493) + buf_set_u64(b, 4263, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4288, 7310580710873705773) + buf_set_u64(b, 4291, 32777976880196709) in
  let _s_fpath = buf_set_u64(b, 4320, 7002367844691225901) + buf_set_u64(b, 4325, 34186468421348712) in
  let _s_fpage = buf_set_u64(b, 4352, 7310016627266759981) + buf_set_u64(b, 4359, 28542640839287909) in
  let _s_fwin = buf_set_u64(b, 4384, 3276480210935557421) + buf_set_u64(b, 4391, 33617999368386349) in
  let _s_fmod = buf_set_u64(b, 4416, 7955940126116097325) + buf_set_u64(b, 4420, 33888479228800356) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fpath + _s_fpage + _s_fwin + _s_fmod) != 999999999 ? b : b;

/// Returns expected coordinate arity for path command kind 0..3.
fn path_arity(kind:int) -> int =
  kind == 0 ? 2 : (kind == 1 ? 2 : (kind == 2 ? 6 : (kind == 3 ? 0 : (0 - 1))));

/// Validates start, stride, count, and length bounds for an ordered index page.
fn ordered_page_ok(start:int, stride:int, n:int, len:int) -> int =
  (start >= 0 && start <= 1 && (stride == 1 || stride == 2) && n >= 0 && n <= 128 && len >= 0 && len <= 128 &&
    (n == 0 || start + stride * (n - 1) < len)) ? 1 : 0;

/// Validates count, entry byte size, and row bounds for an index window.
fn index_window_ok(count:int, entry_bytes:int, rows:int) -> int =
  (count >= 0 && count <= 256 && entry_bytes >= 36 && entry_bytes <= 164 &&
    (entry_bytes % 4) == 0 && rows >= 0 && rows <= 2048 && rows * entry_bytes <= 65536) ? 1 : 0;

/// Validates modular index bounds (n, count, total).
fn mod_index_ok(n:int, count:int, total:int) -> int =
  (n >= 0 && count >= 0 && count <= 2 * n && total >= 0 && total <= count) ? 1 : 0;

/// Runs built-in index graph policy assertions and returns pass count.
fn idx_selftest() -> int =
  (path_arity(0) == 2 ? 1 : 0) +
  (path_arity(2) == 6 ? 1 : 0) +
  (path_arity(3) == 0 ? 1 : 0) +
  (path_arity(4) == (0 - 1) ? 1 : 0) +
  (ordered_page_ok(0, 1, 128, 128) == 1 ? 1 : 0) +
  (ordered_page_ok(1, 2, 64, 128) == 1 ? 1 : 0) +
  (ordered_page_ok(1, 2, 65, 128) == 0 ? 1 : 0) +
  (ordered_page_ok(0, 3, 1, 128) == 0 ? 1 : 0) +
  (index_window_ok(256, 36, 1820) == 1 ? 1 : 0) +
  (index_window_ok(256, 38, 100) == 0 ? 1 : 0) +
  (index_window_ok(257, 36, 100) == 0 ? 1 : 0) +
  (index_window_ok(10, 64, 1025) == 0 ? 1 : 0) +
  (mod_index_ok(10, 20, 5) == 1 ? 1 : 0) +
  (mod_index_ok(10, 21, 5) == 0 ? 1 : 0);

/// Parses CLI arguments and runs the path arity policy check.
effect(write, mmap)
fn run_path(b:int) -> int =
  let k = bslice_cli_parse_nn(b, 2) in
  let e = bslice_cli_parse_nn(b, 3) in
  (k < 0 || e < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (path_arity(k) == e
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

/// Parses CLI arguments and runs the ordered page policy check.
effect(write, mmap)
fn run_page(b:int) -> int =
  let s = bslice_cli_parse_nn(b, 2) in
  let st = bslice_cli_parse_nn(b, 3) in
  let n = bslice_cli_parse_nn(b, 4) in
  let l = bslice_cli_parse_nn(b, 5) in
  (s < 0 || st < 0 || n < 0 || l < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (ordered_page_ok(s, st, n, l) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

/// Parses CLI arguments and runs the index window policy check.
effect(write, mmap)
fn run_win(b:int) -> int =
  let c = bslice_cli_parse_nn(b, 2) in
  let eb = bslice_cli_parse_nn(b, 3) in
  let r = bslice_cli_parse_nn(b, 4) in
  (c < 0 || eb < 0 || r < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (index_window_ok(c, eb, r) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

/// Parses CLI arguments and runs the modular index policy check.
effect(write, mmap)
fn run_mod(b:int) -> int =
  let n = bslice_cli_parse_nn(b, 2) in
  let c = bslice_cli_parse_nn(b, 3) in
  let t = bslice_cli_parse_nn(b, 4) in
  (n < 0 || c < 0 || t < 0)
    ? midx_emit_str(b, 4256, 15, 2)
    : (mod_index_ok(n, c, t) == 1
      ? midx_emit_str(b, 4160, 28, 0)
      : midx_emit_str(b, 4208, 28, 1));

/// Dispatches index graph policy CLI subcommands from argv.
effect(write, mmap)
fn midx_dispatch(b:int, ac:int) -> int =
  ac < 2 ? midx_emit_str(b, 4256, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4288) == 1
      ? (idx_selftest() == 14 ? midx_emit_str(b, 4096, 52, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4320) == 1 && ac == 4
        ? run_path(b)
        : (bslice_cli_eq_arg(b, 1, 4352) == 1 && ac == 6
          ? run_page(b)
          : (bslice_cli_eq_arg(b, 1, 4384) == 1 && ac == 5
            ? run_win(b)
            : (bslice_cli_eq_arg(b, 1, 4416) == 1 && ac == 5
              ? run_mod(b)
              : midx_emit_str(b, 4256, 15, 2)))))
  );

/// Allocates the arena, initializes string literals, and dispatches the CLI.
effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = midx_init_strings(b) in
  bi != 999999999 ? midx_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
