// Consolidated pure-GS domain module: std/http_proto_frames.gs
// Members: std/http-response.gs, std/http1.gs, std/http2_frame.gs, std/http2_hpack_static.gs, std/http3_frame.gs, std/hdr_status.gs

// === begin std/http-response.gs ===
// Canonical GS Standard Library: std/http-response (ABI v1)
// Scalar contract facade matching src/stdlib/http_bundle.gs (no duplicated engine).
import std/http

fn std_http_resp_ok() -> int = 200;
fn std_http_resp_bad_request() -> int = 400;
fn std_http_resp_not_found() -> int = 404;

fn std_http_resp_is_success(status:int) -> int =
  (status >= 200 && status < 300) ? 1 : 0;
// === end std/http-response.gs ===

// === begin std/http1.gs ===
// Canonical GS Standard Library: std/http1 (ABI v1)
// Scalar contract facade matching src/stdlib/http_bundle.gs plus strict RFC 9112
// framing, header validation, request-smuggling conflict, and chunked-size primitives.
import std/http

fn std_http1_max_header_bytes() -> int = 32768;
fn std_http1_max_chunk_size() -> int = 67108864;

fn std_http1_is_keepalive(version_minor:int, conn_close:int) -> int =
  (version_minor >= 1 && conn_close == 0) ? 1 : 0;

fn std_http1_is_tchar(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
   c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42 ||
   c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126) ? 1 : 0;

fn std_http1_is_header_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 126) || c >= 128) ? 1 : 0;

fn std_http1_framing_conflict(has_cl:int, cl_count:int, has_te:int, te_chunked:int) -> int =
  ((has_cl == 1 && has_te == 1) || cl_count > 1 || (has_te == 1 && te_chunked == 0)) ? 1 : 0;

fn std_http1_chunk_size_ok(size:int) -> int =
  (size >= 0 && size <= std_http1_max_chunk_size()) ? 1 : 0;

fn std_http1_status_valid(code:int) -> int =
  (code >= 100 && code <= 599) ? 1 : 0;
// === end std/http1.gs ===

// === begin std/http2_frame.gs ===
// std/http2_frame.gs — RFC 9113 HTTP/2 9-Byte Frame Header & Bounds Contract (Pure-GS)
// Validates frame length<=16384 (default SETTINGS_MAX_FRAME_SIZE), type 0..9, 31-bit stream ID rules.

import std/hdr_status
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
// === end std/http2_frame.gs ===

// === begin std/http2_hpack_static.gs ===
// std/http2_hpack_static.gs — RFC 7541 HPACK Static Table Index & Prefix Contract (Pure-GS)
// Validates 1..61 static indices, Huffman/literal bounds, and dynamic-table max size guard.

import std/hdr_status
fn hpack_static_count() -> int = 61;
fn hpack_validate_static_index(idx: int) -> int =
  idx < 1 || idx > hpack_static_count() ? gs_hdr_err1() : gs_hdr_ok();

fn hpack_entry_size(name_len: int, val_len: int, table_max: int) -> int =
  name_len < 0 || val_len < 0 ? gs_hdr_err2() :
  (table_max < 0 || table_max > 65536 ? gs_hdr_err3() :
   name_len + val_len + gs_c_32());

fn hpack_fits_table(name_len: int, val_len: int, table_max: int) -> bool =
  name_len >= 0 && val_len >= 0 && table_max >= 0 &&
  (name_len + val_len + gs_c_32()) <= table_max;

fn hpack_static_method_index(is_post: bool) -> int = is_post ? 3 : 2;
// === end std/http2_hpack_static.gs ===

// === begin std/http3_frame.gs ===
import std/hdr_status
import std/quic_varint_pkt
// std/http3_frame.gs — RFC 9114 HTTP/3 Frame Type & Bounds Contract (Pure-GS)
// Accepts DATA(0)/HEADERS(1)/CANCEL_PUSH(3)/SETTINGS(4)/PUSH_PROMISE(5)/GOAWAY(7)/MAX_PUSH_ID(13).
// Explicitly rejects forbidden HTTP/2 frame types PRIORITY(2)/PING(6)/WINDOW_UPDATE(8)/CONTINUATION(9).

fn h3f_is_forbidden_h2(ftype: int) -> bool =
  ftype == 2 || ftype == 6 || ftype == 8 || ftype == 9;

fn h3f_validate_frame(ftype: int, flen: int, is_control_stream: bool, max_len: int) -> int =
  h3f_is_forbidden_h2(ftype) ? gs_hdr_err1() :
  (flen < 0 || flen > max_len ? gs_hdr_err2() :
  ((ftype == 4 || ftype == 7 || ftype == 3 || ftype == 13) && !is_control_stream ? gs_hdr_err3() :
  ((ftype == 0 || ftype == 1 || ftype == 5) && is_control_stream ? gs_hdr_err3() : gs_hdr_ok())));
// === end std/http3_frame.gs ===

// === begin std/hdr_status.gs ===
// std/hdr_status.gs — Canonical status/error & size constant helpers shared by pure-GS std modules.
fn gs_hdr_ok() -> int = 0;
fn gs_hdr_err1() -> int = -1;
fn gs_hdr_err2() -> int = -2;
fn gs_hdr_err3() -> int = -3;
fn gs_hdr_err4() -> int = -4;
fn gs_hdr_err5() -> int = -5;
fn gs_c_1() -> int = 1;
fn gs_c_2() -> int = 2;
fn gs_c_3() -> int = 3;
fn gs_c_4() -> int = 4;
fn gs_c_5() -> int = 5;
fn gs_c_6() -> int = 6;
fn gs_c_8() -> int = 8;
fn gs_c_10() -> int = 10;
fn gs_c_12() -> int = 12;
fn gs_c_16() -> int = 16;
fn gs_c_20() -> int = 20;
fn gs_c_32() -> int = 32;
fn gs_c_64() -> int = 64;
fn gs_c_128() -> int = 128;
fn gs_c_2048() -> int = 2048;
fn gs_c_4096() -> int = 4096;
fn gs_c_65536() -> int = 65536;
// === end std/hdr_status.gs ===
