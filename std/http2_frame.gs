// std/http2_frame.gs — RFC 9113 HTTP/2 9-Byte Frame Header & Bounds Contract (Pure-GS)
// Validates frame length<=16384 (default SETTINGS_MAX_FRAME_SIZE), type 0..9, 31-bit stream ID rules.

import std/hdr_status
fn h2f_header_len() -> int = 9;
fn h2f_default_max_len() -> int = 16384;
fn h2f_abs_max_len() -> int = 16777215; // 2^24 - 1
fn h2f_max_stream_id() -> int = 2147483647; // 2^31 - 1

fn h2f_validate_header(len: int, ftype: int, flags: int, stream_id_raw: int, max_len: int) -> int =
  len < 0 || len > max_len || max_len > h2f_abs_max_len() ? gs_hdr_err1() :
  (ftype < 0 || ftype > 9 || flags < 0 || flags > 255 ? gs_hdr_err2() :
  ((stream_id_raw & 2147483648) != 0 ? gs_hdr_err4() :
  (((ftype == 4 || ftype == 6 || ftype == 7) && stream_id_raw != 0) ? gs_hdr_err3() :
  (((ftype == 0 || ftype == 1 || ftype == 2 || ftype == 3 || ftype == 5 || ftype == 9) && stream_id_raw == 0) ? gs_hdr_err3() :
  (ftype == 4 && (flags & 1) != 0 && len != 0 ? gs_hdr_err1() :
  (ftype == 6 && len != 8 ? gs_hdr_err1() :
  (ftype == 8 && len != 4 ? gs_hdr_err1() : gs_hdr_ok())))))));
