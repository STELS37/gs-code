import "std/slice.gs"
// Pure-GS zero-libc policy core for src/native-{raster-geometry,raster-pixels,linear}.mjs
effect(write)
/// Writes n bytes from buf to file descriptor fd via sys_write.
fn mrast_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(write)
/// Writes the literal slice b[off..off+len) to stdout and returns rc.
fn mrast_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = mrast_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Populates static policy output string literals in arena buffer b.
fn mrast_init_strings(b:int) -> int =
  let _s_st = buf_set_u64(b, 4096, 6076272144295348813) + buf_set_u64(b, 4104, 4848490377375601221) + buf_set_u64(b, 4112, 4995695180055273305) + buf_set_u64(b, 4120, 2329296972264854611) + buf_set_u64(b, 4128, 2320533848002355568) + buf_set_u64(b, 4135, 734154275095143968) in
  let _s_ok = buf_set_u64(b, 4160, 6076272144295348813) + buf_set_u64(b, 4168, 4848490377375601221) + buf_set_u64(b, 4175, 744029903430441283) in
  let _s_fail = buf_set_u64(b, 4208, 6076272144295348813) + buf_set_u64(b, 4216, 4848490377375601221) + buf_set_u64(b, 4223, 742048583309416771) in
  let _s_arg = buf_set_u64(b, 4256, 4702385086120743493) + buf_set_u64(b, 4263, 744016782055916609) in
  let _s_fst = buf_set_u64(b, 4288, 7310580710873705773) + buf_set_u64(b, 4291, 32777976880196709) in
  let _s_fgeo = buf_set_u64(b, 4320, 7146488508916903213) + buf_set_u64(b, 4325, 28273320606772589) in
  let _s_fpix = buf_set_u64(b, 4352, 3273102597030948141) + buf_set_u64(b, 4359, 32762592039887405) in
  let _s_flin = buf_set_u64(b, 4384, 8241980317954223405) + buf_set_u64(b, 4392, 7308613710525719341) + buf_set_byte(b, 4400, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_fgeo + _s_fpix + _s_flin) != 999999999 ? b : b;

/// Checks whether encoded geometry coordinate enc is within valid bounds.
fn geom_coord_ok(enc:int) -> int =
  (enc >= 0 && enc <= 16777215) ? 1 : 0;

/// Validates sample count, command count, and phase_end against pixel budget.
fn pixel_budget_ok(samples:int, cmds:int, phase_end:int) -> int =
  (samples >= 0 && samples <= 4096 && cmds >= 0 && cmds <= 256 && phase_end >= 6912 && phase_end <= 12224) ? 1 : 0;

/// Iterative step helper for gcd.
effect(mmap) fn gcd_step(b:int, i:int) -> int =
  let bv = buf_u64(b, 8) in
  bv == 0 ? b : (
    let av = buf_u64(b, 0) in
    let r = av % bv in
    let z = buf_set_u64(b, 0, bv) + buf_set_u64(b, 8, r) in
    z != 999999999 ? b : b
  );

/// Computes the greatest common divisor of a and c using arena buffer b.
fn gcd_val(b:int, a:int, c:int) -> int =
  let z = buf_set_u64(b, 0, a) + buf_set_u64(b, 8, c) in
  let z1 = z != 999999999 ? iterate(gcd_step, 64, b) : 0 in
  z1 != 999999999 ? buf_u64(b, 0) : 0;

/// Perform rast selftest (effect: fs_rw, mmap).
effect(fs_rw, mmap) fn rast_selftest(b:int) -> int =
  (geom_coord_ok(0) == 1 ? 1 : 0) +
  (geom_coord_ok(8388608) == 1 ? 1 : 0) +
  (geom_coord_ok(16777215) == 1 ? 1 : 0) +
  (geom_coord_ok(16777216) == 0 ? 1 : 0) +
  (pixel_budget_ok(4096, 256, 6912) == 1 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 12224) == 1 ? 1 : 0) +
  (pixel_budget_ok(4097, 16, 6912) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 257, 6912) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 6911) == 0 ? 1 : 0) +
  (pixel_budget_ok(1024, 16, 12225) == 0 ? 1 : 0) +
  (gcd_val(b, 12, 18) == 6 ? 1 : 0) +
  (gcd_val(b, 17, 13) == 1 ? 1 : 0) +
  (gcd_val(b, 0, 5) == 5 ? 1 : 0) +
  (gcd_val(b, 100, 25) == 25 ? 1 : 0);

effect(write, mmap)
/// Parses CLI arguments and runs the geometry coordinate policy check.
fn run_geo(b:int) -> int =
  let v = bslice_cli_parse_nn(b, 2) in
  v < 0 ? mrast_emit_str(b, 4256, 15, 2)
        : (geom_coord_ok(v) == 1
          ? mrast_emit_str(b, 4160, 23, 0)
          : mrast_emit_str(b, 4208, 23, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the pixel budget policy check.
fn run_pix(b:int) -> int =
  let s = bslice_cli_parse_nn(b, 2) in
  let c = bslice_cli_parse_nn(b, 3) in
  let p = bslice_cli_parse_nn(b, 4) in
  (s < 0 || c < 0 || p < 0)
    ? mrast_emit_str(b, 4256, 15, 2)
    : (pixel_budget_ok(s, c, p) == 1
      ? mrast_emit_str(b, 4160, 23, 0)
      : mrast_emit_str(b, 4208, 23, 1));

effect(write, mmap)
/// Parses CLI arguments and runs the line rasterization GCD policy check.
fn run_lin(b:int) -> int =
  let a = bslice_cli_parse_nn(b, 2) in
  let c = bslice_cli_parse_nn(b, 3) in
  (a < 0 || c < 0)
    ? mrast_emit_str(b, 4256, 15, 2)
    : (gcd_val(b, a, c) == 1
      ? mrast_emit_str(b, 4160, 23, 0)
      : mrast_emit_str(b, 4208, 23, 1));

effect(write, mmap)
/// Dispatches raster policy CLI subcommands from argv.
fn mrast_dispatch(b:int, ac:int) -> int =
  ac < 2 ? mrast_emit_str(b, 4256, 15, 2) : (
    bslice_cli_eq_arg(b, 1, 4288) == 1
      ? (rast_selftest(b) == 14 ? mrast_emit_str(b, 4096, 47, 0) : 1)
      : (bslice_cli_eq_arg(b, 1, 4320) == 1 && ac == 3
        ? run_geo(b)
        : (bslice_cli_eq_arg(b, 1, 4352) == 1 && ac == 5
          ? run_pix(b)
          : (bslice_cli_eq_arg(b, 1, 4384) == 1 && ac == 4
            ? run_lin(b)
            : mrast_emit_str(b, 4256, 15, 2))))
  );

effect(mmap, write)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = mrast_init_strings(b) in
  bi != 999999999 ? mrast_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
