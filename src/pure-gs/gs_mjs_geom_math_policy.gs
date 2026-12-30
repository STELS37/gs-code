import "std/slice.gs"
// Pure-GS zero-libc policy core for src/native-{vector,affine,layout,motion,curve,material}.mjs
/// Writes n bytes from buf to file descriptor fd via sys_write.
effect(write)
fn mgeom_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Writes the literal slice b[off..off+len) to stdout and returns rc.
effect(write)
fn mgeom_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mgeom_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mgeom_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 5570747436924881485) + buf_set_u64(b, 4104, 5715172691389009247) + buf_set_u64(b, 4112, 5495890589260138828) + buf_set_u64(b, 4120, 4706329042985768006) + buf_set_u64(b, 4128, 4428009720965518163) + buf_set_u64(b, 4136, 4426028400844485681) + buf_set_u64(b, 4138, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4160, 5570747436924881485) + buf_set_u64(b, 4168, 5715172691389009247) + buf_set_u64(b, 4176, 5999164403055020364) + buf_set_u64(b, 4178, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 5570747436924881485) + buf_set_u64(b, 4216, 5715172691389009247) + buf_set_u64(b, 4224, 5278577467559463244) + buf_set_u64(b, 4226, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4256, 4702385086120743493) + buf_set_u64(b, 4263, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4288, 7310580710873705773) + buf_set_u64(b, 4291, 32777976880196709) in
  let _s_fgrid = buf_set_u64(b, 4320, 8299400092367400237) + buf_set_u64(b, 4326, 32760384559870765) in
  let _s_fmat = buf_set_u64(b, 4352, 7598247071852604717) + buf_set_u64(b, 4360, 8101238422857673825) + buf_set_byte(b, 4368, 0) in
  let _s_fcur = buf_set_u64(b, 4384, 3271150938322316589) + buf_set_u64(b, 4388, 32493202177357426) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgrid + _s_fmat + _s_fcur) != 999999999 ? b : b;

/// Checks whether k columns of width min_w with spacing gap fit in avail.
fn grid_fits(k:int, min_w:int, gap:int, avail:int) -> int =
  k * min_w + (k - 1) * gap <= avail ? 1 : 0;

/// Validates grid column, gap, weight, and available width constraints.
fn grid_check(cols:int, min_w:int, gap:int, weight:int, avail:int) -> int =
  (cols < 1 || min_w < 1 || gap < 0 || weight < 1 || avail < 0) ? 0 : (
    let hi = weight < cols ? weight : cols in
    grid_fits(hi, min_w, gap, avail) == 1 ? 1 : (grid_fits(1, min_w, gap, avail) == 1 ? 1 : 0)
  );

/// Validates material opacity and gradient bound clamping invariants.
fn mat_clamp_ok(opacity:int, gx:int, bound:int) -> int =
  (opacity >= 0 && opacity <= 255 && bound >= 0 && gx >= 0 && gx <= bound) ? 1 : 0;

/// Checks whether a curve flatness defect stays within denominator den.
fn curve_flat_ok(defect:int, den:int) -> int =
  (den >= 1 && defect >= 0 && defect <= 4 * 31 * den) ? 1 : 0;

/// Runs built-in geometry math policy assertions and returns pass count.
fn geom_selftest() -> int =
  (grid_check(4, 100, 10, 4, 430) == 1 ? 1 : 0) +
  (grid_check(4, 100, 10, 4, 99) == 0 ? 1 : 0) +
  (grid_check(0, 100, 10, 4, 500) == 0 ? 1 : 0) +
  (grid_check(4, 0, 10, 4, 500) == 0 ? 1 : 0) +
  (grid_check(4, 100, 10, 0, 500) == 0 ? 1 : 0) +
  (grid_fits(3, 100, 10, 320) == 1 ? 1 : 0) +
  (grid_fits(3, 100, 10, 319) == 0 ? 1 : 0) +
  (mat_clamp_ok(255, 100, 1280) == 1 ? 1 : 0) +
  (mat_clamp_ok(256, 100, 1280) == 0 ? 1 : 0) +
  (mat_clamp_ok(128, 1281, 1280) == 0 ? 1 : 0) +
  (curve_flat_ok(124, 1) == 1 ? 1 : 0) +
  (curve_flat_ok(125, 1) == 0 ? 1 : 0) +
  (curve_flat_ok(248, 2) == 1 ? 1 : 0) +
  (curve_flat_ok(10, 0) == 0 ? 1 : 0);

/// Parses CLI arguments and runs the grid layout policy check.
effect(write, mmap)
fn mgeom_run_grid(b:int) -> int =
  let c = bslice_cli_parse_nn(b, 2) in
  let mw = bslice_cli_parse_nn(b, 3) in
  let g = bslice_cli_parse_nn(b, 4) in
  let w = bslice_cli_parse_nn(b, 5) in
  let a = bslice_cli_parse_nn(b, 6) in
  (c < 0 || mw < 0 || g < 0 || w < 0 || a < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (grid_check(c, mw, g, w, a) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

/// Parses CLI arguments and runs the material clamp policy check.
effect(write, mmap)
fn run_mat(b:int) -> int =
  let op = bslice_cli_parse_nn(b, 2) in
  let gx = bslice_cli_parse_nn(b, 3) in
  let bd = bslice_cli_parse_nn(b, 4) in
  (op < 0 || gx < 0 || bd < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (mat_clamp_ok(op, gx, bd) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

/// Parses CLI arguments and runs the curve flatness policy check.
effect(write, mmap)
fn run_cur(b:int) -> int =
  let df = bslice_cli_parse_nn(b, 2) in
  let dn = bslice_cli_parse_nn(b, 3) in
  (df < 0 || dn < 0)
    ? mgeom_emit_str(b, 4256, 15, 2)
    : (curve_flat_ok(df, dn) == 1
      ? mgeom_emit_str(b, 4160, 26, 0)
      : mgeom_emit_str(b, 4208, 26, 1));

/// Dispatches geometry math policy CLI subcommands from argv.
effect(write, mmap)
fn mgeom_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mgeom_emit_str(b, 4256, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4288) == 1
      ? (geom_selftest() == 14 ? mgeom_emit_str(b, 4096, 50, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4320) == 1 && ac == 7
        ? mgeom_run_grid(b)
        : (bslice_cli_eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_mat(b)
          : (bslice_cli_eq_arg(b, 1, 4384) == 1 && ac == 4
            ? run_cur(b)
            : mgeom_emit_str(b, 4256, 15, 2))))
  );

/// Allocates the arena, initializes string literals, and dispatches the CLI.
effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mgeom_init_strings(b) in
  bi != 999999999 ? mgeom_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
