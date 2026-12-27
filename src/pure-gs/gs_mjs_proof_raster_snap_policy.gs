import "std/slice.gs"
// Pure-GS zero-libc policy core for src/{native-proof,native-raster,native-record-buffer,snapshot}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mprsn_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mprsn_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mprsn_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mprsn_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 5714876957306604109) + buf_set_u64(b, 4104, 5928237201058062150) + buf_set_u64(b, 4112, 5715172725430834015) + buf_set_u64(b, 4120, 5495890589260138828) + buf_set_u64(b, 4128, 4706329042985768006) + buf_set_u64(b, 4136, 4428009720965518163) + buf_set_u64(b, 4144, 4426028400844485681) + buf_set_u64(b, 4146, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4168, 5714876957306604109) + buf_set_u64(b, 4176, 5928237201058062150) + buf_set_u64(b, 4184, 5715172725430834015) + buf_set_u64(b, 4192, 5999164403055020364) + buf_set_u64(b, 4194, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 5714876957306604109) + buf_set_u64(b, 4216, 5928237201058062150) + buf_set_u64(b, 4224, 5715172725430834015) + buf_set_u64(b, 4232, 5278577467559463244) + buf_set_u64(b, 4234, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4248, 4702385086120743493) + buf_set_u64(b, 4255, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4280, 7310580710873705773) + buf_set_u64(b, 4283, 32777976880196709) in
  let _s_frast = buf_set_u64(b, 4304, 8243122731876494637) + buf_set_u64(b, 4311, 32772462159670642) in
  let _s_fsnap = buf_set_u64(b, 4336, 7526482966033411373) + buf_set_u64(b, 4344, 7578847224431211631) + buf_set_u64(b, 4347, 33887400102552939) in
  let _s_frec = buf_set_u64(b, 4368, 7237970023832235309) + buf_set_u64(b, 4376, 7434711188655730733) + buf_set_u64(b, 4380, 28556934339454575) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_frast + _s_fsnap + _s_frec) != 999999999 ? b : b;

/// Validates raster quantization value q against tile and half bounds.
fn raster_quant_ok(q:int, tile:int, half:int) -> int =
  (q == 256 && tile == 32 && half == 128) ? 1 : 0;

/// Checks that snapshot key index idx lies within the allowed limit.
fn snap_key_idx_ok(idx:int, limit:int) -> int =
  (idx >= 0 && idx < 4294967295 && limit > 0 && idx < limit) ? 1 : 0;

/// Validates field count, total_ok, and goals_ok flags for a record proof.
fn record_proof_ok(fields:int, total_ok:int, goals_ok:int) -> int =
  (fields >= 0 && total_ok == 1 && goals_ok == 1) ? 1 : 0;

/// Runs built-in proof/raster/snapshot policy assertions and returns pass count.
fn pr_selftest() -> int =
  (raster_quant_ok(256, 32, 128) == 1 ? 1 : 0) +
  (raster_quant_ok(128, 32, 128) == 0 ? 1 : 0) +
  (raster_quant_ok(256, 16, 128) == 0 ? 1 : 0) +
  (raster_quant_ok(256, 32, 64) == 0 ? 1 : 0) +
  (snap_key_idx_ok(0, 10) == 1 ? 1 : 0) +
  (snap_key_idx_ok(9, 10) == 1 ? 1 : 0) +
  (snap_key_idx_ok(10, 10) == 0 ? 1 : 0) +
  (snap_key_idx_ok(4294967295, 5000000000) == 0 ? 1 : 0) +
  (snap_key_idx_ok(0, 0) == 0 ? 1 : 0) +
  (record_proof_ok(0, 1, 1) == 1 ? 1 : 0) +
  (record_proof_ok(16, 1, 1) == 1 ? 1 : 0) +
  (record_proof_ok(16, 0, 1) == 0 ? 1 : 0) +
  (record_proof_ok(16, 1, 0) == 0 ? 1 : 0) +
  (record_proof_ok(16, 0, 0) == 0 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the raster quantization policy check.
fn run_rast(b:int) -> int =
  let q = bslice_cli_parse_nn(b, 2) in
  let t = bslice_cli_parse_nn(b, 3) in
  let h = bslice_cli_parse_nn(b, 4) in
  (q < 0 || t < 0 || h < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (raster_quant_ok(q, t, h) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the snapshot key index policy check.
fn run_snap(b:int) -> int =
  let i = bslice_cli_parse_nn(b, 2) in
  let l = bslice_cli_parse_nn(b, 3) in
  (i < 0 || l < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (snap_key_idx_ok(i, l) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the record proof policy check.
fn run_rec(b:int) -> int =
  let f = bslice_cli_parse_nn(b, 2) in
  let t = bslice_cli_parse_nn(b, 3) in
  let g = bslice_cli_parse_nn(b, 4) in
  (f < 0 || t < 0 || g < 0)
    ? mprsn_emit_str(b, 4248, 15, 2)
    : (record_proof_ok(f, t, g) == 1
      ? mprsn_emit_str(b, 4168, 34, 0)
      : mprsn_emit_str(b, 4208, 34, 1));

effect(write, mmap)
/// Dispatches proof/raster/snapshot policy CLI subcommands from argv.
fn mprsn_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mprsn_emit_str(b, 4248, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4280) == 1
      ? (pr_selftest() == 14 ? mprsn_emit_str(b, 4096, 58, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4304) == 1 && ac == 5
        ? run_rast(b)
        : (bslice_cli_eq_arg(b, 1, 4336) == 1 && ac == 4
          ? run_snap(b)
          : (bslice_cli_eq_arg(b, 1, 4368) == 1 && ac == 5
            ? run_rec(b)
            : mprsn_emit_str(b, 4248, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mprsn_init_strings(b) in
  bi != 999999999 ? mprsn_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
