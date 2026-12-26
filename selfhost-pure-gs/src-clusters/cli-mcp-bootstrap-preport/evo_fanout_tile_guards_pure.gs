// evo_fanout_tile_guards_pure.gs — src/evolution.mjs:16746-16845
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: region_err_route(is_range_err, is_wasm_rt_err) -> 1=continue, 0=rethrow
// mode 2: fanout_arity_ok(sig_regions, inputs_len) -> 1=ok, 0=throw
// mode 3: tile_cells(pitch, lanes, slots_len) -> pitch * lanes + slots_len
// mode 4: tile_count(length, start, pitch) -> min(max(0, length - start), pitch)
// mode 5: layout_err_route(is_no_fit) -> 1=continue, 0=rethrow
// mode 6: fanout_reserve_bytes(length, lanes) -> 32 * lanes + 16 * length * lanes
fn evo_region_err(is_range: int, is_rt: int) -> int =
  is_range != 0 || is_rt != 0 ? 1 : 0;

fn evo_arity_ok(sig_reg: int, inputs_len: int) -> int =
  sig_reg == inputs_len + 1 ? 1 : 0;

fn evo_tile_cells(pitch: int, lanes: int, slots_len: int) -> int =
  pitch * lanes + slots_len;

fn evo_tile_count(length: int, start: int, pitch: int) -> int =
  length <= start ? 0
  : (length - start < pitch ? length - start : pitch);

fn evo_layout_err(is_no_fit: int) -> int =
  is_no_fit != 0 ? 1 : 0;

fn evo_reserve_bytes(length: int, lanes: int) -> int =
  32 * lanes + 16 * length * lanes;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_region_err(a, b)
  : mode == 2 ? evo_arity_ok(a, b)
  : mode == 3 ? evo_tile_cells(a, b, c)
  : mode == 4 ? evo_tile_count(a, b, c)
  : mode == 5 ? evo_layout_err(a)
  : mode == 6 ? evo_reserve_bytes(a, b)
  : 0;
