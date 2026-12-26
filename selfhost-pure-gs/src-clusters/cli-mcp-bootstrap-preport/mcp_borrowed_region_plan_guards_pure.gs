// mcp_borrowed_region_plan_guards_pure.gs — src/mcp-stdio.mjs:10186-10285
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: source_region_result(is_ints, is_text) -> 1/0
// mode 2: header_vector_frame(regions_len, scalars_len, lanes_len) -> ceil((8*(r+s)+8*l)/16)*16
// mode 3: lane_offset(header_bytes, region_idx_plus1, regions_len, scalar_idx, is_ptr) -> bytes
// mode 4: output_kind(direct_nonneg, has_segments, has_ranges) -> 1=borrowed, 2=segments, 3=spans, 4=stream
// mode 5: stream_lane_ok(kind_stream, lanes_len) -> 1/0
// mode 6: final_frame_bytes(frame_bytes, kind_stream, spans_len) -> bytes
fn mcp_src_reg_res(is_ints: int, is_text: int) -> int =
  is_ints != 0 || is_text != 0 ? 1 : 0;

fn mcp_hdr_vec_frame(r: int, s: int, l: int) -> int =
  ((8 * (r + s) + 8 * l) + 15) / 16 * 16;

fn mcp_lane_off(hdr: int, reg_p1: int, regs_len: int, scal_idx: int, is_ptr: int) -> int =
  reg_p1 > 0 ? hdr + 16 * (reg_p1 - 1) + (is_ptr != 0 ? 8 : 0)
  : hdr + 16 * regs_len + 8 * scal_idx;

fn mcp_output_kind(direct_ok: int, has_seg: int, has_rng: int) -> int =
  direct_ok != 0 ? 1
  : has_seg != 0 ? 2
  : has_rng != 0 ? 3
  : 4;

fn mcp_stream_lane_ok(kind_stream: int, lanes_len: int) -> int =
  kind_stream == 0 || lanes_len < 6 ? 1 : 0;

fn mcp_final_frame(frame_b: int, kind_stream: int, spans_len: int) -> int =
  kind_stream != 0 ? (frame_b + 32) + 4096 : (frame_b + 32) + 16 * spans_len;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_src_reg_res(a, b)
  : mode == 2 ? mcp_hdr_vec_frame(a, b, c)
  : mode == 3 ? mcp_lane_off(a, b, c, d, e)
  : mode == 4 ? mcp_output_kind(a, b, c)
  : mode == 5 ? mcp_stream_lane_ok(a, b)
  : mode == 6 ? mcp_final_frame(a, b, c)
  : 0;
