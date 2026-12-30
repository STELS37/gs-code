/// RFC 9000 §19.7 QUIC NEW_TOKEN frame (0x07) wire codec and validator.
/// Pure-GS, zero-libc, zero-heap, zero-recursion, strict W^X caller-buffer module.

/// QUIC NEW_TOKEN frame type identifier (RFC 9000 §19.7).
fn qtfw_frame_type() -> int = 7;

/// Maximum valid QUIC variable-length integer (2^62 - 1).
fn qtfw_max_varint() -> int = 4611686018427387903;

/// Default maximum accepted token length in bytes.
fn qtfw_default_max_tok() -> int = 4096;

/// Packet-space code for 1-RTT application data (RFC 9000 §19.7).
fn qtfw_space_1rtt() -> int = 3;

/// Status code indicating success.
fn qtfw_ok() -> int = 0;

/// Error code for invalid buffer offset or capacity bounds.
fn qtfw_err_bounds() -> int = -1;

/// Error code for frame type byte other than 0x07.
fn qtfw_err_bad_type() -> int = -2;

/// Error code for zero-length NEW_TOKEN payload (MUST NOT be empty).
fn qtfw_err_empty_tok() -> int = -3;

/// Error code for non-canonical variable-length integer encoding.
fn qtfw_err_noncanon() -> int = -4;

/// Error code for token length exceeding caller maximum bound.
fn qtfw_err_too_long() -> int = -5;

/// Error code for truncated frame header or token payload.
fn qtfw_err_truncated() -> int = -6;

/// Error code when a client attempts to send NEW_TOKEN (server-only).
fn qtfw_err_bad_role() -> int = -7;

/// Error code when NEW_TOKEN is sent outside 1-RTT packet space.
fn qtfw_err_bad_space() -> int = -8;

/// Compute the minimal QUIC varint byte length (1, 2, 4, or 8) for value v.
fn qtfw_varint_len(v:int) -> int =
  v < 0 ? qtfw_err_bounds() :
  (v <= 63 ? 1 :
  (v <= 16383 ? 2 :
  (v <= 1073741823 ? 4 :
  (v <= qtfw_max_varint() ? 8 : qtfw_err_bounds()))));

/// Return the encoded varint byte length implied by its first byte prefix bits.
fn qtfw_varint_prefix_len(b0:int) -> int =
  let p = (b0 >> 6) & 3 in
  p == 0 ? 1 : (p == 1 ? 2 : (p == 2 ? 4 : 8));

/// Return the minimum canonical value allowed for a varint of length n bytes.
fn qtfw_varint_min_for_len(n:int) -> int =
  n == 1 ? 0 : (n == 2 ? 64 : (n == 4 ? 16384 : (n == 8 ? 1073741824 : qtfw_err_bounds())));

/// Validate RFC 9000 §19.7 sender role (server-only: sender_is_server != 0).
fn qtfw_role_ok(sender_is_server:int) -> int =
  sender_is_server == 0 ? qtfw_err_bad_role() : qtfw_ok();

/// Validate RFC 9000 §19.7 packet space (1-RTT only).
fn qtfw_space_ok(pkt_space:int) -> int =
  pkt_space == qtfw_space_1rtt() ? qtfw_ok() : qtfw_err_bad_space();

/// Validate NEW_TOKEN length against non-empty and caller maximum rules.
fn qtfw_token_len_ok(tok_len:int, max_tok:int) -> int =
  max_tok <= 0 ? qtfw_err_bounds() :
  (tok_len <= 0 ? qtfw_err_empty_tok() :
  (tok_len > max_tok ? qtfw_err_too_long() : qtfw_ok()));

/// Compute the total wire byte size of a NEW_TOKEN frame for a given token length.
fn qtfw_encoded_size(tok_len:int) -> int =
  let vl = qtfw_varint_len(tok_len) in
  tok_len <= 0 ? qtfw_err_empty_tok() :
  (vl < 0 ? vl : 1 + vl + tok_len);

/// Read an unsigned byte at buf[off] using explicit buf_byte helper.
effect(mmap)
fn qtfw_rd_u8(buf:int, off:int) -> int = buf_byte(buf, off) & 255;

/// Write an unsigned byte at buf[off] using explicit buf_set_byte helper.
effect(mmap)
fn qtfw_wr_u8(buf:int, off:int, v:int) -> int = buf_set_byte(buf, off, v & 255);

/// Encode a 1-byte QUIC varint at buf[off].
effect(mmap)
fn qtfw_vi_enc1(buf:int, off:int, v:int) -> int =
  let w0 = qtfw_wr_u8(buf, off, v & 63) in
  1 + (w0 & 0);

/// Encode a 2-byte QUIC varint at buf[off].
effect(mmap)
fn qtfw_vi_enc2(buf:int, off:int, v:int) -> int =
  let w0 = qtfw_wr_u8(buf, off, 64 | ((v >> 8) & 63)) in
  let w1 = qtfw_wr_u8(buf, off + 1, v & 255) in
  2 + ((w0 + w1) & 0);

/// Encode a 4-byte QUIC varint at buf[off].
effect(mmap)
fn qtfw_vi_enc4(buf:int, off:int, v:int) -> int =
  let w0 = qtfw_wr_u8(buf, off, 128 | ((v >> 24) & 63)) in
  let w1 = qtfw_wr_u8(buf, off + 1, (v >> 16) & 255) in
  let w2 = qtfw_wr_u8(buf, off + 2, (v >> 8) & 255) in
  let w3 = qtfw_wr_u8(buf, off + 3, v & 255) in
  4 + ((w0 + w1 + w2 + w3) & 0);

/// Encode an 8-byte QUIC varint at buf[off].
effect(mmap)
fn qtfw_vi_enc8(buf:int, off:int, v:int) -> int =
  let w0 = qtfw_wr_u8(buf, off, 192 | ((v >> 56) & 63)) in
  let w1 = qtfw_wr_u8(buf, off + 1, (v >> 48) & 255) in
  let w2 = qtfw_wr_u8(buf, off + 2, (v >> 40) & 255) in
  let w3 = qtfw_wr_u8(buf, off + 3, (v >> 32) & 255) in
  let w4 = qtfw_wr_u8(buf, off + 4, (v >> 24) & 255) in
  let w5 = qtfw_wr_u8(buf, off + 5, (v >> 16) & 255) in
  let w6 = qtfw_wr_u8(buf, off + 6, (v >> 8) & 255) in
  let w7 = qtfw_wr_u8(buf, off + 7, v & 255) in
  8 + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);

/// Encode a canonical QUIC varint value v at buf[off] within capacity cap.
effect(mmap)
fn qtfw_varint_encode(buf:int, off:int, cap:int, v:int) -> int =
  let n = qtfw_varint_len(v) in
  (off < 0 || cap < 0) ? qtfw_err_bounds() :
  (n < 0 ? n :
  (n > cap ? qtfw_err_truncated() :
  (n == 1 ? qtfw_vi_enc1(buf, off, v) :
  (n == 2 ? qtfw_vi_enc2(buf, off, v) :
  (n == 4 ? qtfw_vi_enc4(buf, off, v) : qtfw_vi_enc8(buf, off, v))))));

/// Decode a 2-byte QUIC varint body starting at buf[off].
effect(mmap)
fn qtfw_vi_dec2(buf:int, off:int) -> int =
  ((qtfw_rd_u8(buf, off) & 63) << 8) | qtfw_rd_u8(buf, off + 1);

/// Decode a 4-byte QUIC varint body starting at buf[off].
effect(mmap)
fn qtfw_vi_dec4(buf:int, off:int) -> int =
  ((qtfw_rd_u8(buf, off) & 63) << 24) |
  (qtfw_rd_u8(buf, off + 1) << 16) |
  (qtfw_rd_u8(buf, off + 2) << 8) |
  qtfw_rd_u8(buf, off + 3);

/// Decode an 8-byte QUIC varint body starting at buf[off].
effect(mmap)
fn qtfw_vi_dec8(buf:int, off:int) -> int =
  ((qtfw_rd_u8(buf, off) & 63) << 56) |
  (qtfw_rd_u8(buf, off + 1) << 48) |
  (qtfw_rd_u8(buf, off + 2) << 40) |
  (qtfw_rd_u8(buf, off + 3) << 32) |
  (qtfw_rd_u8(buf, off + 4) << 24) |
  (qtfw_rd_u8(buf, off + 5) << 16) |
  (qtfw_rd_u8(buf, off + 6) << 8) |
  qtfw_rd_u8(buf, off + 7);

/// Decode the raw value of a QUIC varint of known byte length n at buf[off].
effect(mmap)
fn qtfw_vi_dec_raw(buf:int, off:int, n:int) -> int =
  n == 1 ? (qtfw_rd_u8(buf, off) & 63) :
  (n == 2 ? qtfw_vi_dec2(buf, off) :
  (n == 4 ? qtfw_vi_dec4(buf, off) : qtfw_vi_dec8(buf, off)));

/// Decode a canonical QUIC varint value at buf[off] within capacity cap.
effect(mmap)
fn qtfw_varint_decode_val(buf:int, off:int, cap:int) -> int =
  let b0 = (off < 0 || cap < 1) ? 0 : qtfw_rd_u8(buf, off) in
  let n = qtfw_varint_prefix_len(b0) in
  let v = (off < 0 || cap < n) ? 0 : qtfw_vi_dec_raw(buf, off, n) in
  let mn = qtfw_varint_min_for_len(n) in
  (off < 0 || cap < 0) ? qtfw_err_bounds() :
  (cap < 1 ? qtfw_err_truncated() :
  (cap < n ? qtfw_err_truncated() :
  (v < mn ? qtfw_err_noncanon() : v)));

/// Return the consumed byte length (1, 2, 4, or 8) of a canonical varint at buf[off].
effect(mmap)
fn qtfw_varint_decode_len(buf:int, off:int, cap:int) -> int =
  let v = qtfw_varint_decode_val(buf, off, cap) in
  v < 0 ? v : qtfw_varint_prefix_len(qtfw_rd_u8(buf, off));

/// Step helper copying one byte from src to dst using packed offsets.
effect(mmap)
fn qtfw_copy_step(state:int, i:int, dst:int, src:int, offs:int) -> int =
  let dst_off = (offs >> 32) & 4294967295 in
  let src_off = offs & 4294967295 in
  let b = qtfw_rd_u8(src, src_off + i) in
  let w = qtfw_wr_u8(dst, dst_off + i, b) in
  state + (w & 0);

/// Copy len bytes from src[src_off..] to dst[dst_off..] with zero recursion.
effect(mmap)
fn qtfw_copy_bytes(dst:int, dst_off:int, src:int, src_off:int, len:int) -> int =
  let offs = (dst_off << 32) | (src_off & 4294967295) in
  (dst_off < 0 || src_off < 0 || len < 0) ? qtfw_err_bounds() :
  iterate(qtfw_copy_step, len, 0, dst, src, offs);

/// Commit encoded NEW_TOKEN header and token bytes into out[out_off..].
effect(mmap)
fn qtfw_encode_commit(out:int, out_off:int, tok:int, tok_off:int, tok_len:int) -> int =
  let w0 = qtfw_wr_u8(out, out_off, qtfw_frame_type()) in
  let vl = qtfw_varint_encode(out, out_off + 1, 8, tok_len) in
  let cp = qtfw_copy_bytes(out, out_off + 1 + vl, tok, tok_off, tok_len) in
  (1 + vl + tok_len) + ((w0 + cp) & 0);

/// Encode a QUIC NEW_TOKEN (0x07) frame into out[out_off..out_off+out_cap].
/// Returns total wire bytes written, or negative error code on invalid input.
effect(mmap)
fn qtfw_encode(out:int, out_off:int, out_cap:int, tok:int, tok_off:int, tok_len:int) -> int =
  let need = qtfw_encoded_size(tok_len) in
  (out_off < 0 || out_cap < 0 || tok_off < 0) ? qtfw_err_bounds() :
  (tok_len <= 0 ? qtfw_err_empty_tok() :
  (tok_len > qtfw_default_max_tok() ? qtfw_err_too_long() :
  (need < 0 ? need :
  (need > out_cap ? qtfw_err_truncated() :
  qtfw_encode_commit(out, out_off, tok, tok_off, tok_len)))));

/// Validate a NEW_TOKEN frame header and bounds at buf[off..off+cap].
/// Returns decoded token length on success, or negative error code.
effect(mmap)
fn qtfw_decode_tok_len_max(buf:int, off:int, cap:int, max_tok:int) -> int =
  let ft = (off < 0 || cap < 1) ? -1 : qtfw_rd_u8(buf, off) in
  let tl = (off < 0 || cap < 2) ? qtfw_err_truncated() : qtfw_varint_decode_val(buf, off + 1, cap - 1) in
  let vl = tl < 0 ? tl : qtfw_varint_prefix_len(qtfw_rd_u8(buf, off + 1)) in
  let ok_len = tl < 0 ? tl : qtfw_token_len_ok(tl, max_tok) in
  let need = (tl < 0 || vl < 0) ? -1 : 1 + vl + tl in
  (off < 0 || cap < 0) ? qtfw_err_bounds() :
  (cap < 1 ? qtfw_err_truncated() :
  (ft != qtfw_frame_type() ? qtfw_err_bad_type() :
  (tl < 0 ? tl :
  (ok_len < 0 ? ok_len :
  (need > cap ? qtfw_err_truncated() : tl)))));

/// Validate a NEW_TOKEN frame using the default maximum token length (4096 B).
effect(mmap)
fn qtfw_decode_tok_len(buf:int, off:int, cap:int) -> int =
  qtfw_decode_tok_len_max(buf, off, cap, qtfw_default_max_tok());

/// Return the header length (1 + varint_len) of a valid NEW_TOKEN frame.
effect(mmap)
fn qtfw_decode_hdr_len(buf:int, off:int, cap:int) -> int =
  let tl = qtfw_decode_tok_len(buf, off, cap) in
  tl < 0 ? tl : 1 + qtfw_varint_prefix_len(qtfw_rd_u8(buf, off + 1));

/// Return the total wire length (hdr_len + tok_len) of a valid NEW_TOKEN frame.
effect(mmap)
fn qtfw_decode_frame_len(buf:int, off:int, cap:int) -> int =
  let tl = qtfw_decode_tok_len(buf, off, cap) in
  tl < 0 ? tl : 1 + qtfw_varint_prefix_len(qtfw_rd_u8(buf, off + 1)) + tl;

/// Validate a NEW_TOKEN frame and copy its token bytes into out[out_off..].
/// Returns decoded token length on success, or negative error code.
effect(mmap)
fn qtfw_extract_token(buf:int, off:int, cap:int, out:int, out_off:int, out_cap:int) -> int =
  let tl = qtfw_decode_tok_len(buf, off, cap) in
  let hl = tl < 0 ? tl : 1 + qtfw_varint_prefix_len(qtfw_rd_u8(buf, off + 1)) in
  let cp = (tl < 0 || out_off < 0 || out_cap < tl) ? 0 : qtfw_copy_bytes(out, out_off, buf, off + hl, tl) in
  (out_off < 0 || out_cap < 0) ? qtfw_err_bounds() :
  (tl < 0 ? tl :
  (tl > out_cap ? qtfw_err_truncated() : tl + (cp & 0)));

/// Step helper accumulating XOR difference across two token byte slices.
effect(mmap)
fn qtfw_eq_step(acc:int, i:int, buf_a:int, buf_b:int, offs:int) -> int =
  let off_a = (offs >> 32) & 4294967295 in
  let off_b = offs & 4294967295 in
  let xa = qtfw_rd_u8(buf_a, off_a + i) in
  let xb = qtfw_rd_u8(buf_b, off_b + i) in
  acc | (xa ^ xb);

/// Constant-time token byte equality check (1 if equal, 0 if different, -1 if bad len).
effect(mmap)
fn qtfw_tokens_eq(buf_a:int, off_a:int, buf_b:int, off_b:int, len:int) -> int =
  let offs = (off_a << 32) | (off_b & 4294967295) in
  let diff = (off_a < 0 || off_b < 0 || len < 0) ? -1 : iterate(qtfw_eq_step, len, 0, buf_a, buf_b, offs) in
  diff < 0 ? qtfw_err_bounds() : (diff == 0 ? 1 : 0);
