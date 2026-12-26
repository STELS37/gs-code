// evo_seq_workspace_region_guards_pure.gs — src/evolution.mjs:16646-16745
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: variant_evict(cache_size) -> 1 if size >= 6 else 0
// mode 2: workspace_acquire(has_mem, req_pages, cur_pages, reserved) -> 0=abort, 1=reuse, 2=grow, 3=alloc
// mode 3: seq_format_route(exact, fits_s32, fits_u32) -> 0=none, 1=s32, 2=u32, 3=safe64
// mode 4: region_bytes_ok(length, elem_bytes) -> 1 if elem_bytes > 0 && length <= 4294967296 / elem_bytes else 0
// mode 5: region_pages(length, elem_bytes) -> ceil(length * elem_bytes / 65536)
fn evo_variant_evict(size: int) -> int =
  size >= 6 ? 1 : 0;

fn evo_ws_acquire(has_mem: int, req: int, cur: int, reserved: int) -> int =
  (has_mem != 0 && req <= cur) ? 1
  : reserved == 0 ? 0
  : has_mem != 0 ? 2
  : 3;

fn evo_seq_fmt(exact: int, s32: int, u32: int) -> int =
  exact == 0 ? 0
  : s32 != 0 ? 1
  : u32 != 0 ? 2
  : 3;

fn evo_region_bytes_ok(length: int, eb: int) -> int =
  eb > 0 && length <= 4294967296 / eb ? 1 : 0;

fn evo_region_pages(length: int, eb: int) -> int =
  length == 0 || eb == 0 ? 0 : (length * eb + 65535) / 65536;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_variant_evict(a)
  : mode == 2 ? evo_ws_acquire(a, b, c, d)
  : mode == 3 ? evo_seq_fmt(a, b, c)
  : mode == 4 ? evo_region_bytes_ok(a, b)
  : mode == 5 ? evo_region_pages(a, b)
  : 0;
