import "std/quic_token_frame_wire.gs"

/// Fill len sequential bytes starting at buf[off] with deterministic pattern.
effect(mmap)
fn qtfwg_fill_step(state:int, i:int, buf:int, off:int, seed:int) -> int =
  let w = qtfw_wr_u8(buf, off + i, (seed + i * 17) & 255) in
  state + (w & 0);

/// Verify varint boundaries, role/space legality, and token length rules.
fn qtfwg_test_rules() -> int =
  let ok0 = qtfw_varint_len(0) == 1 ? 1 : 0 in
  let ok1 = qtfw_varint_len(63) == 1 ? 1 : 0 in
  let ok2 = qtfw_varint_len(64) == 2 ? 1 : 0 in
  let ok3 = qtfw_varint_len(16383) == 2 ? 1 : 0 in
  let ok4 = qtfw_varint_len(16384) == 4 ? 1 : 0 in
  let ok5 = qtfw_varint_len(1073741824) == 8 ? 1 : 0 in
  let ok6 = qtfw_varint_len(-1) == qtfw_err_bounds() ? 1 : 0 in
  let ok7 = qtfw_role_ok(1) == 0 ? 1 : 0 in
  let ok8 = qtfw_role_ok(0) == qtfw_err_bad_role() ? 1 : 0 in
  let ok9 = qtfw_space_ok(qtfw_space_1rtt()) == 0 ? 1 : 0 in
  let ok10 = qtfw_space_ok(0) == qtfw_err_bad_space() ? 1 : 0 in
  let ok11 = qtfw_token_len_ok(0, 64) == qtfw_err_empty_tok() ? 1 : 0 in
  let ok12 = qtfw_token_len_ok(65, 64) == qtfw_err_too_long() ? 1 : 0 in
  let ok13 = qtfw_encoded_size(16) == 18 ? 1 : 0 in
  let ok14 = qtfw_encoded_size(80) == 83 ? 1 : 0 in
  ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9 + ok10 + ok11 + ok12 + ok13 + ok14;

/// Verify encode/decode/extract round-trips for 1-byte and 2-byte varint lengths.
effect(mmap)
fn qtfwg_test_roundtrip(buf:int) -> int =
  let f0 = iterate(qtfwg_fill_step, 16, 0, buf, 0, 11) in
  let f1 = iterate(qtfwg_fill_step, 80, 0, buf, 64, 37) in
  let e1 = qtfw_encode(buf, 512, 256, buf, 0, 16) in
  let ok0 = e1 == 18 ? 1 : 0 in
  let ok1 = qtfw_decode_tok_len(buf, 512, e1) == 16 ? 1 : 0 in
  let ok2 = qtfw_decode_hdr_len(buf, 512, e1) == 2 ? 1 : 0 in
  let ok3 = qtfw_decode_frame_len(buf, 512, e1) == 18 ? 1 : 0 in
  let x1 = qtfw_extract_token(buf, 512, e1, buf, 1024, 64) in
  let ok4 = x1 == 16 ? 1 : 0 in
  let ok5 = qtfw_tokens_eq(buf, 0, buf, 1024, 16) == 1 ? 1 : 0 in
  let e2 = qtfw_encode(buf, 768, 256, buf, 64, 80) in
  let ok6 = e2 == 83 ? 1 : 0 in
  let ok7 = qtfw_decode_tok_len(buf, 768, e2) == 80 ? 1 : 0 in
  let ok8 = qtfw_decode_hdr_len(buf, 768, e2) == 3 ? 1 : 0 in
  let x2 = qtfw_extract_token(buf, 768, e2, buf, 1280, 128) in
  let ok9 = x2 == 80 ? 1 : 0 in
  let ok10 = qtfw_tokens_eq(buf, 64, buf, 1280, 80) == 1 ? 1 : 0 in
  let tw = qtfw_wr_u8(buf, 1280, qtfw_rd_u8(buf, 1280) ^ 1) in
  let ok11 = qtfw_tokens_eq(buf, 64, buf, 1280, 80) == 0 ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9 + ok10 + ok11) + ((f0 + f1 + tw) & 0);

/// Verify negative cases: bad frame type, empty token, non-canonical varint, truncation.
effect(mmap)
fn qtfwg_test_rejects(buf:int) -> int =
  let w0 = qtfw_wr_u8(buf, 2048, 6) in
  let w1 = qtfw_wr_u8(buf, 2049, 1) in
  let w2 = qtfw_wr_u8(buf, 2050, 99) in
  let ok0 = qtfw_decode_tok_len(buf, 2048, 3) == qtfw_err_bad_type() ? 1 : 0 in
  let w3 = qtfw_wr_u8(buf, 2100, 7) in
  let w4 = qtfw_wr_u8(buf, 2101, 0) in
  let ok1 = qtfw_decode_tok_len(buf, 2100, 2) == qtfw_err_empty_tok() ? 1 : 0 in
  let w5 = qtfw_wr_u8(buf, 2150, 7) in
  let w6 = qtfw_wr_u8(buf, 2151, 64) in
  let w7 = qtfw_wr_u8(buf, 2152, 5) in
  let ok2 = qtfw_decode_tok_len(buf, 2150, 16) == qtfw_err_noncanon() ? 1 : 0 in
  let ok3 = qtfw_decode_tok_len(buf, 512, 10) == qtfw_err_truncated() ? 1 : 0 in
  let ok4 = qtfw_decode_tok_len_max(buf, 768, 83, 64) == qtfw_err_too_long() ? 1 : 0 in
  let ok5 = qtfw_encode(buf, 2200, 10, buf, 0, 16) == qtfw_err_truncated() ? 1 : 0 in
  let ok6 = qtfw_encode(buf, 2200, 32, buf, 0, 0) == qtfw_err_empty_tok() ? 1 : 0 in
  let ok7 = qtfw_extract_token(buf, 512, 18, buf, 2300, 8) == qtfw_err_truncated() ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);

/// Gate entrypoint returning 0 only when all 35 assertions pass.
effect(mmap,exit)
fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  let a = qtfwg_test_rules() in
  let b = qtfwg_test_roundtrip(buf) in
  let c = qtfwg_test_rejects(buf) in
  let total = a + b + c in
  total == 35 ? sys_exit(0) : sys_exit(100 - total);
