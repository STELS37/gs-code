// mcp_linux_region_mapping_guards_pure.gs — src/mcp-stdio.mjs:10386-10485
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: arena_add_ok(base, owned_pages, limit) -> 1/0 (no overflow: base <= limit && owned <= limit - base)
// mode 2: stat_reg_ok(stat_rc, st_mode, file_size, req_end) -> 1/0 ((st_mode / 4096) % 16 == 8 && size >= end)
// mode 3: header_loop_state(bytes_read, header_bytes) -> 1=complete, 2=partial, 0=err
// mode 4: region_extent_ok(count, width, prev_total, max_ext) -> 1/0 (safe mul/add <= max_ext)
// mode 5: bool_scalar_ok(is_bool, val) -> 1/0
// mode 6: resident_fit_ok(total_bytes, cap_bytes) -> 1/0
// mode 7: safe64_mag_ok(val, max_abs) -> 1/0
fn mcp_arena_add(base: int, owned: int, lim: int) -> int =
  base <= lim && owned <= lim - base ? 1 : 0;

fn mcp_stat_reg(rc: int, mode: int, fsz: int, req: int) -> int =
  rc == 0 && (mode / 4096) % 16 == 8 && fsz >= req ? 1 : 0;

fn mcp_hdr_loop(got: int, want: int) -> int =
  want == 0 ? 1
  : got == want ? 1
  : got > 0 && got < want ? 2
  : 0;

fn mcp_reg_ext(cnt: int, w: int, prev: int, lim: int) -> int =
  w == 0 ? 0
  : cnt > lim ? 0
  : cnt > lim / w ? 0
  : prev > lim - cnt * w ? 0
  : 1;

fn mcp_bool_ok(is_b: int, v: int) -> int =
  is_b == 0 || v <= 1 ? 1 : 0;

fn mcp_res_fit(tot: int, cap: int) -> int =
  tot <= cap ? 1 : 0;

fn mcp_s64_ok(v: int, max_abs: int) -> int =
  v <= max_abs ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_arena_add(a, b, c)
  : mode == 2 ? mcp_stat_reg(a, b, c, d)
  : mode == 3 ? mcp_hdr_loop(a, b)
  : mode == 4 ? mcp_reg_ext(a, b, c, d)
  : mode == 5 ? mcp_bool_ok(a, b)
  : mode == 6 ? mcp_res_fit(a, b)
  : mode == 7 ? mcp_s64_ok(a, b)
  : 0;
