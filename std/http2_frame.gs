// std/http2_frame.gs — RFC 9113 HTTP/2 9-Byte Frame Header & Bounds Contract (Pure-GS)
// Validates frame length<=16384 (default SETTINGS_MAX_FRAME_SIZE), type 0..9, 31-bit stream ID rules.

fn h2f_header_len() -> int = 9;
fn h2f_default_max_len() -> int = 16384;
fn h2f_abs_max_len() -> int = 16777215; // 2^24 - 1
fn h2f_max_stream_id() -> int = 2147483647; // 2^31 - 1

fn h2f_ok() -> int = 0;
fn h2f_err_len() -> int = -1;
fn h2f_err_type() -> int = -2;
fn h2f_err_stream() -> int = -3;
fn h2f_err_reserved() -> int = -4;

fn h2f_validate_header(len: int, ftype: int, flags: int, stream_id_raw: int, max_len: int) -> int =
  len < 0 || len > max_len || max_len > h2f_abs_max_len() ? h2f_err_len() :
  (ftype < 0 || ftype > 9 || flags < 0 || flags > 255 ? h2f_err_type() :
  ((stream_id_raw & 2147483648) != 0 ? h2f_err_reserved() :
  (((ftype == 4 || ftype == 6 || ftype == 7) && stream_id_raw != 0) ? h2f_err_stream() :
  (((ftype == 0 || ftype == 1 || ftype == 2 || ftype == 3 || ftype == 5 || ftype == 9) && stream_id_raw == 0) ? h2f_err_stream() :
  (ftype == 4 && (flags & 1) != 0 && len != 0 ? h2f_err_len() :
  (ftype == 6 && len != 8 ? h2f_err_len() :
  (ftype == 8 && len != 4 ? h2f_err_len() : h2f_ok())))))));
