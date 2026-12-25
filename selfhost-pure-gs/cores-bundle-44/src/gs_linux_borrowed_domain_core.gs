// Pure-GS Linux borrowed region span, ABI lane & frame layout core
// Extracted from gs-code/src/native-machine-linux-borrowed-domain.mjs (9,449 B, 149 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: lbd_is_streaming(type_code)                        // 0=int,1=ints,2=text
//   1: lbd_elem_width(type_code)                          // 1->8, 2->2, else 0
//   2: lbd_concat_ok(a_len, b_len)                        // a_len+b_len <= 16
//   3: lbd_nonnegative(x)                                 // max(0, x)
//   4: lbd_clamp(x, limit)                                // clamp(x, 0, limit)
//   5: lbd_slice_start(from_c, prefix, seg_len)
//   6: lbd_slice_len(from_c, to_c, prefix, seg_len)
//   7: lbd_header_bytes(regions_len, scalars_len)         // 8*(r+s)
//   8: lbd_vector_bytes(lanes_len)                        // 8*lanes
//   9: lbd_frame_align16_ok(vector_end, frame_bytes, q16) // ceil16 division-free
//  10: lbd_lane_offset_region(hdr, region_idx, is_ptr)
//  11: lbd_lane_offset_scalar(hdr, regions_len, scalar_idx)
//  12: lbd_output_kind(direct_ge0, has_seg, has_ranges)   // 0..3
//  13: lbd_stream_abi_ok(kind, lanes_len)                 // !(kind==3 && lanes>=6)
//  14: lbd_frame_final(buf_off, kind, spans_len)          // stream +4096, else +16*n
//  15: lbd_span_start_offset(buf_off, span_idx)           // buf_off + 16*i

fn lbd_is_streaming(type_code: int) -> int =
  (type_code == 1 || type_code == 2) ? 1 : 0;

fn lbd_elem_width(type_code: int) -> int =
  (type_code == 1) ? 8 : ((type_code == 2) ? 2 : 0);

fn lbd_concat_ok(a_len: int, b_len: int) -> int =
  (a_len + b_len <= 16) ? 1 : 0;

fn lbd_nonnegative(x: int) -> int =
  (x < 0) ? 0 : x;

fn lbd_clamp(x: int, limit: int) -> int =
  (x < 0) ? 0 : ((x > limit) ? limit : x);

fn lbd_slice_start(from_c: int, prefix: int, seg_len: int) -> int =
  lbd_clamp(from_c - prefix, seg_len);

fn lbd_slice_len(from_c: int, to_c: int, prefix: int, seg_len: int) -> int =
  lbd_nonnegative(lbd_clamp(to_c - prefix, seg_len) - lbd_clamp(from_c - prefix, seg_len));

fn lbd_header_bytes(regions_len: int, scalars_len: int) -> int =
  8 * (regions_len + scalars_len);

fn lbd_vector_bytes(lanes_len: int) -> int =
  8 * lanes_len;

fn lbd_frame_align16_ok(vector_end: int, frame_bytes: int, q16: int) -> int =
  (frame_bytes >= vector_end && frame_bytes < vector_end + 16 && q16 * 16 == frame_bytes) ? 1 : 0;

fn lbd_lane_offset_region(hdr: int, region_idx: int, is_ptr: int) -> int =
  hdr + 16 * region_idx + ((is_ptr != 0) ? 8 : 0);

fn lbd_lane_offset_scalar(hdr: int, regions_len: int, scalar_idx: int) -> int =
  hdr + 16 * regions_len + 8 * scalar_idx;

fn lbd_output_kind(direct_ge0: int, has_seg: int, has_ranges: int) -> int =
  (direct_ge0 != 0) ? 0 :
  ((has_seg != 0) ? 1 :
  ((has_ranges != 0) ? 2 : 3));

fn lbd_stream_abi_ok(kind: int, lanes_len: int) -> int =
  (kind == 3 && lanes_len >= 6) ? 0 : 1;

fn lbd_frame_final(buf_off: int, kind: int, spans_len: int) -> int =
  (kind == 3) ? buf_off + 4096 : buf_off + 16 * spans_len;

fn lbd_span_start_offset(buf_off: int, span_idx: int) -> int =
  buf_off + 16 * span_idx;

fn lbd_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? lbd_is_streaming(s1) :
  ((op == 1) ? lbd_elem_width(s1) :
  ((op == 2) ? lbd_concat_ok(s1, s2) :
  ((op == 3) ? lbd_nonnegative(s1) :
  ((op == 4) ? lbd_clamp(s1, s2) :
  ((op == 5) ? lbd_slice_start(s1, s2, s3) :
  ((op == 6) ? lbd_slice_len(s1, s2, s3, s4) : lbd_header_bytes(s1, s2)))))));

fn lbd_hi(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 8) ? lbd_vector_bytes(s1) :
  ((op == 9) ? lbd_frame_align16_ok(s1, s2, s3) :
  ((op == 10) ? lbd_lane_offset_region(s1, s2, s3) :
  ((op == 11) ? lbd_lane_offset_scalar(s1, s2, s3) :
  ((op == 12) ? lbd_output_kind(s1, s2, s3) :
  ((op == 13) ? lbd_stream_abi_ok(s1, s2) :
  ((op == 14) ? lbd_frame_final(s1, s2, s3) :
  ((op == 15) ? lbd_span_start_offset(s1, s2) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? lbd_lo(op, s1, s2, s3, s4) : lbd_hi(op, s1, s2, s3);
