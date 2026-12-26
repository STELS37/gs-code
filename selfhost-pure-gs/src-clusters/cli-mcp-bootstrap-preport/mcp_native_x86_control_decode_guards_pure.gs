fn residue_fast_mask(has_mask: int, residue: int, mask: int) -> int =
  (has_mask == 1 && residue == 0 && mask <= 2147483647) ? 1 : 0;

fn arena_bounds_ok(workspace: int, header_data_len: int) -> int =
  ((workspace * 4) <= 4294967295 && header_data_len <= 1073741823) ? 1 : 0;

fn codegen_geom_ok(start: int, base: int, length: int, state_len: int, high_water: int, count: int) -> int =
  (start >= base && start <= (base + 7) && length >= 1 && length <= 65536 && (start + length) <= state_len && high_water <= count) ? 1 : 0;

fn frame_bytes_aligned(high_water: int) -> int =
  ((high_water + 1) / 2) * 16;

fn control_geom_ok(status: int, start: int, floor: int, length: int, state_len: int) -> int =
  (status == 1 && start >= floor && length >= 1 && length <= 65536 && (start + length) == state_len) ? 1 : 0;

fn machine_byte_ok(val: int) -> int =
  val <= 255 ? 1 : 0;

fn pack_header_bytes(num_regions: int, num_scalars: int) -> int =
  8 * (num_regions + num_scalars);

fn run_x86_ok(status: int, compact: int, stdout_len: int, workspace: int) -> int =
  (status == 0 && (compact == 1 || stdout_len == (4 * workspace))) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? 31802 :
  op == 1 ? residue_fast_mask(a, b, c) :
  op == 2 ? arena_bounds_ok(a, b) :
  op == 3 ? codegen_geom_ok(a, b, c, d, e, f) :
  op == 4 ? frame_bytes_aligned(a) :
  op == 5 ? control_geom_ok(a, b, c, d, e) :
  op == 6 ? machine_byte_ok(a) :
  op == 7 ? pack_header_bytes(a, b) :
  op == 8 ? run_x86_ok(a, b, c, d) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f);
