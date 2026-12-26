// mcp_linux_region_decoder_guards_pure.gs — src/mcp-stdio.mjs:10286-10385
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: take_bounds_ok(p, words_len, buf_len) -> 1/0
// mode 2: rel_target_ok(p_after, delta, entry, buf_len) -> 1/0
// mode 3: transfer_target_ok(dynamic, empty_target, p_after) -> 1/0
// mode 4: wipe_bytes(mapped_dyn, resp_off, frame_bytes) -> bytes
// mode 5: max_records(width) -> 4294967295 / width
// mode 6: page_align_down(offset) -> offset / 4096 * 4096
fn mcp_take_ok(p: int, wlen: int, blen: int) -> int =
  p + wlen <= blen ? 1 : 0;

fn mcp_rel_target_ok(p_after: int, delta: int, entry: int, blen: int) -> int =
  p_after + delta >= entry && p_after + delta < blen ? 1 : 0;

fn mcp_transfer_ok(dyn: int, empty_t: int, p_after: int) -> int =
  dyn == 0 || empty_t == p_after ? 1 : 0;

fn mcp_wipe_bytes(mapped_dyn: int, resp_off: int, frame_b: int) -> int =
  mapped_dyn != 0 ? resp_off + 16 : frame_b;

fn mcp_max_records(width: int) -> int =
  width == 0 ? 0 : 4294967295 / width;

fn mcp_page_align_down(off: int) -> int =
  off / 4096 * 4096;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_take_ok(a, b, c)
  : mode == 2 ? mcp_rel_target_ok(a, b, c, d)
  : mode == 3 ? mcp_transfer_ok(a, b, c)
  : mode == 4 ? mcp_wipe_bytes(a, b, c)
  : mode == 5 ? mcp_max_records(a)
  : mode == 6 ? mcp_page_align_down(a)
  : 0;
