import "std/slice.gs"
// Pure-GS zero-libc policy core for src/native-{parser-graph,parser,source-view,primary-directory}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mpview_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mpview_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mpview_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mpview_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 6003933066690775629) + buf_set_u64(b, 4104, 6870035937860997701) + buf_set_u64(b, 4112, 6007618573462949712) + buf_set_u64(b, 4120, 4419248691589041221) + buf_set_u64(b, 4128, 8314049671241875792) + buf_set_u64(b, 4136, 7593462735223995763) + buf_set_u64(b, 4140, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4168, 6003933066690775629) + buf_set_u64(b, 4176, 6870035937860997701) + buf_set_u64(b, 4184, 5781875642141003600) + buf_set_u64(b, 4188, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 6003933066690775629) + buf_set_u64(b, 4216, 6870035937860997701) + buf_set_u64(b, 4224, 5061299701761724240) + buf_set_u64(b, 4228, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4248, 4702385086120743493) + buf_set_u64(b, 4255, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4280, 7310580710873705773) + buf_set_u64(b, 4283, 32777976880196709) in
  let _s_fgram = buf_set_u64(b, 4304, 7020387659439090989) + buf_set_u64(b, 4311, 32773608877945441) in
  let _s_fatom = buf_set_u64(b, 4336, 8243121628069768493) + buf_set_u64(b, 4342, 30803318098719333) in
  let _s_fspan = buf_set_u64(b, 4368, 7305808869231635757) + buf_set_u64(b, 4374, 31069383034758499) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgram + _s_fatom + _s_fspan) != 999999999 ? b : b;

/// Validates grammar row index and delimiter token slot invariants.
fn grammar_slot_ok(row:int, delim:int) -> int =
  (row >= 0 && row < 3200 && delim >= 2 && delim <= 8) ? 1 : 0;

/// Checks head, parenthesis, and callable flags for a parser atom.
fn parser_atom_ok(head:int, paren:int, callable:int) -> int =
  (head >= 0 && head < 8 && (paren == 0 || paren == 1) && callable >= 0 && callable < 4) ? 1 : 0;

/// Validates that source span [start, end_pos] fits within total length.
fn source_span_ok(start:int, end_pos:int, total:int) -> int =
  (start >= 0 && end_pos > start && end_pos <= total) ? 1 : 0;

/// Runs built-in parser view policy assertions and returns pass count.
fn pv_selftest() -> int =
  (grammar_slot_ok(0, 2) == 1 ? 1 : 0) +
  (grammar_slot_ok(3199, 8) == 1 ? 1 : 0) +
  (grammar_slot_ok(3200, 2) == 0 ? 1 : 0) +
  (grammar_slot_ok(0, 1) == 0 ? 1 : 0) +
  (grammar_slot_ok(0, 9) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 0, 0) == 1 ? 1 : 0) +
  (parser_atom_ok(7, 1, 3) == 1 ? 1 : 0) +
  (parser_atom_ok(8, 0, 0) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 2, 0) == 0 ? 1 : 0) +
  (parser_atom_ok(0, 0, 4) == 0 ? 1 : 0) +
  (source_span_ok(0, 10, 100) == 1 ? 1 : 0) +
  (source_span_ok(10, 10, 100) == 0 ? 1 : 0) +
  (source_span_ok(10, 101, 100) == 0 ? 1 : 0) +
  (source_span_ok(5, 100, 100) == 1 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the grammar slot policy check.
fn run_gram(b:int) -> int =
  let r = bslice_cli_parse_nn(b, 2) in
  let d = bslice_cli_parse_nn(b, 3) in
  (r < 0 || d < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (grammar_slot_ok(r, d) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the parser atom policy check.
fn run_atom(b:int) -> int =
  let h = bslice_cli_parse_nn(b, 2) in
  let p = bslice_cli_parse_nn(b, 3) in
  let c = bslice_cli_parse_nn(b, 4) in
  (h < 0 || p < 0 || c < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (parser_atom_ok(h, p, c) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the source span policy check.
fn run_span(b:int) -> int =
  let s = bslice_cli_parse_nn(b, 2) in
  let e = bslice_cli_parse_nn(b, 3) in
  let t = bslice_cli_parse_nn(b, 4) in
  (s < 0 || e < 0 || t < 0)
    ? mpview_emit_str(b, 4248, 15, 2)
    : (source_span_ok(s, e, t) == 1
      ? mpview_emit_str(b, 4168, 28, 0)
      : mpview_emit_str(b, 4208, 28, 1));

effect(write, mmap)
/// Dispatches parser view policy CLI subcommands from argv.
fn mpview_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mpview_emit_str(b, 4248, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4280) == 1
      ? (pv_selftest() == 14 ? mpview_emit_str(b, 4096, 52, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4304) == 1 && ac == 4
        ? run_gram(b)
        : (bslice_cli_eq_arg(b, 1, 4336) == 1 && ac == 5
          ? run_atom(b)
          : (bslice_cli_eq_arg(b, 1, 4368) == 1 && ac == 5
            ? run_span(b)
            : mpview_emit_str(b, 4248, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mpview_init_strings(b) in
  bi != 999999999 ? mpview_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
