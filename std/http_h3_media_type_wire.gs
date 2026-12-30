/// RFC 9110 §8.3 HTTP/3 media-type (Content-Type) parser and validator.
/// Pure-GS, zero-libc, zero-heap, zero-recursion, strict W^X caller-buffer module.

/// Status code indicating a valid media-type header.
fn hh3mtw_ok() -> int = 0;

/// Error code for invalid buffer offset or length bounds.
fn hh3mtw_err_bounds() -> int = -1;

/// Error code for forbidden CRLF or CTL byte in header value.
fn hh3mtw_err_ctl() -> int = -2;

/// Error code for malformed media-type syntax (missing '/', '=', etc.).
fn hh3mtw_err_syntax() -> int = -3;

/// Error code for invalid non-tchar byte in type, subtype, or parameter name/value.
fn hh3mtw_err_tchar() -> int = -4;

/// Error code for an unclosed quoted-string parameter value.
fn hh3mtw_err_unclosed_quote() -> int = -5;

/// Error code for an invalid backslash escape inside a quoted-string.
fn hh3mtw_err_bad_escape() -> int = -6;

/// Error code for a duplicate parameter name (case-insensitive).
fn hh3mtw_err_dup_param() -> int = -7;

/// Error code for empty media-type input or empty token.
fn hh3mtw_err_empty() -> int = -8;

/// Flag bit indicating a charset parameter was detected.
fn hh3mtw_flag_charset() -> int = 1;

/// Flag bit indicating a boundary parameter was detected.
fn hh3mtw_flag_boundary() -> int = 2;

/// Maximum number of parameters tracked for duplicate detection in out buffer.
fn hh3mtw_max_params() -> int = 16;

/// Total bytes required in caller output record (40 B summary + 24 B pad + 128 B seen).
fn hh3mtw_out_bytes() -> int = 192;

/// Offset in out buffer for the seen-parameter (off, len) slot table.
fn hh3mtw_off_seen() -> int = 64;

/// Return 1 if byte c is optional whitespace (SP or HTAB).
fn hh3mtw_is_ows(c:int) -> int =
  (c == 32 ? 1 : (c == 9 ? 1 : 0));

/// Return 1 if byte c is a forbidden CTL byte (0x00..0x1F except HTAB, or 0x7F).
fn hh3mtw_is_bad_ctl(c:int) -> int =
  c == 9 ? 0 : (c < 32 ? 1 : (c == 127 ? 1 : 0));

/// Return 1 if byte c is an ASCII digit ('0'..'9').
fn hh3mtw_is_digit(c:int) -> int =
  c >= 48 ? (c <= 57 ? 1 : 0) : 0;

/// Return 1 if byte c is an ASCII letter ('A'..'Z' or 'a'..'z').
fn hh3mtw_is_alpha(c:int) -> int =
  (c >= 65 ? (c <= 90 ? 1 : 0) : 0) | (c >= 97 ? (c <= 122 ? 1 : 0) : 0);

/// Return 1 if byte c is an RFC 9110 §5.6.2 token symbol character.
fn hh3mtw_is_tchar_sym(c:int) -> int =
  c == 33 ? 1 :
  (c == 35 ? 1 :
  (c == 36 ? 1 :
  (c == 37 ? 1 :
  (c == 38 ? 1 :
  (c == 39 ? 1 :
  (c == 42 ? 1 :
  (c == 43 ? 1 :
  (c == 45 ? 1 :
  (c == 46 ? 1 :
  (c == 94 ? 1 :
  (c == 95 ? 1 :
  (c == 96 ? 1 :
  (c == 124 ? 1 :
  (c == 126 ? 1 : 0))))))))))))));

/// Return 1 if byte c is a valid RFC 9110 §5.6.2 tchar.
fn hh3mtw_is_tchar(c:int) -> int =
  hh3mtw_is_alpha(c) | hh3mtw_is_digit(c) | hh3mtw_is_tchar_sym(c);

/// Convert an ASCII uppercase byte ('A'..'Z') to lowercase.
fn hh3mtw_lower(c:int) -> int =
  c >= 65 ? (c <= 90 ? c + 32 : c) : c;

/// Return 1 if byte c is valid RFC 9110 qdtext inside a quoted-string.
fn hh3mtw_is_qdtext(c:int) -> int =
  c == 9 ? 1 :
  (c == 32 ? 1 :
  (c == 33 ? 1 :
  (c >= 35 ? (c <= 91 ? 1 : 0) : 0) |
  (c >= 93 ? (c <= 126 ? 1 : 0) : 0) |
  (c >= 128 ? (c <= 255 ? 1 : 0) : 0)));

/// Return 1 if byte c is valid after a backslash escape in a quoted-string.
fn hh3mtw_is_qp_char(c:int) -> int =
  c == 9 ? 1 :
  (c >= 32 ? (c <= 126 ? 1 : 0) : 0) |
  (c >= 128 ? (c <= 255 ? 1 : 0) : 0);

/// Read an unsigned byte at buf[off] using explicit buf_byte helper.
effect(mmap)
fn hh3mtw_rd_u8(buf:int, off:int) -> int = buf_byte(buf, off) & 255;

/// Write an unsigned byte at buf[off] using explicit buf_set_byte helper.
effect(mmap)
fn hh3mtw_wr_u8(buf:int, off:int, v:int) -> int = buf_set_byte(buf, off, v & 255);

/// Read a big-endian 32-bit unsigned integer from buf[off..off+3].
effect(mmap)
fn hh3mtw_rd_u32_be(buf:int, off:int) -> int =
  (hh3mtw_rd_u8(buf, off) << 24) |
  (hh3mtw_rd_u8(buf, off + 1) << 16) |
  (hh3mtw_rd_u8(buf, off + 2) << 8) |
  hh3mtw_rd_u8(buf, off + 3);

/// Write a big-endian 32-bit unsigned integer to buf[off..off+3].
effect(mmap)
fn hh3mtw_wr_u32_be(buf:int, off:int, v:int) -> int =
  let w0 = hh3mtw_wr_u8(buf, off, (v >> 24) & 255) in
  let w1 = hh3mtw_wr_u8(buf, off + 1, (v >> 16) & 255) in
  let w2 = hh3mtw_wr_u8(buf, off + 2, (v >> 8) & 255) in
  let w3 = hh3mtw_wr_u8(buf, off + 3, v & 255) in
  ((w0 + w1 + w2 + w3) & 0);

/// Step helper scanning for any forbidden CRLF/CTL byte across buf[off..off+len].
effect(mmap)
fn hh3mtw_ctl_step(found:int, i:int, buf:int, off:int) -> int =
  found != 0 ? 1 : (hh3mtw_is_bad_ctl(hh3mtw_rd_u8(buf, off + i)) != 0 ? 1 : 0);

/// Return 1 if buf[off..off+len] contains any forbidden CRLF/CTL byte.
effect(mmap)
fn hh3mtw_has_bad_ctl(buf:int, off:int, len:int) -> int =
  iterate(hh3mtw_ctl_step, len, 0, buf, off);

/// Step helper skipping optional whitespace bytes starting at buf[pos].
effect(mmap)
fn hh3mtw_ows_step(pos:int, i:int, buf:int, end:int) -> int =
  pos >= end ? pos : (hh3mtw_is_ows(hh3mtw_rd_u8(buf, pos)) != 0 ? pos + 1 : pos);

/// Advance past optional whitespace starting at pos up to end.
effect(mmap)
fn hh3mtw_skip_ows(buf:int, pos:int, end:int) -> int =
  pos >= end ? pos : iterate(hh3mtw_ows_step, end - pos, pos, buf, end);

/// Step helper advancing over valid RFC 9110 tchar bytes.
effect(mmap)
fn hh3mtw_tok_step(pos:int, i:int, buf:int, end:int) -> int =
  pos >= end ? pos : (hh3mtw_is_tchar(hh3mtw_rd_u8(buf, pos)) != 0 ? pos + 1 : pos);

/// Advance past a contiguous run of tchar bytes starting at pos up to end.
effect(mmap)
fn hh3mtw_scan_token(buf:int, pos:int, end:int) -> int =
  pos >= end ? pos : iterate(hh3mtw_tok_step, end - pos, pos, buf, end);

/// Step helper parsing a quoted-string; state encodes (done<<40)|(esc<<32)|pos.
effect(mmap)
fn hh3mtw_qstr_step(state:int, i:int, buf:int, end:int) -> int =
  let done = (state >> 40) & 1 in
  let esc = (state >> 32) & 1 in
  let pos = state & 4294967295 in
  let c = (state < 0 || done != 0 || pos >= end) ? 0 : hh3mtw_rd_u8(buf, pos) in
  state < 0 ? state :
  (done != 0 ? state :
  (pos >= end ? hh3mtw_err_unclosed_quote() :
  (esc != 0 ? (hh3mtw_is_qp_char(c) != 0 ? pos + 1 : hh3mtw_err_bad_escape()) :
  (c == 92 ? (1 << 32) | (pos + 1) :
  (c == 34 ? (1 << 40) | (pos + 1) :
  (hh3mtw_is_qdtext(c) != 0 ? pos + 1 : hh3mtw_err_syntax()))))));

/// Parse a quoted-string starting at opening '"' buf[pos]; returns end offset past '"'.
effect(mmap)
fn hh3mtw_scan_qstr(buf:int, pos:int, end:int) -> int =
  let st = (pos >= end || hh3mtw_rd_u8(buf, pos) != 34) ? hh3mtw_err_syntax() :
           iterate(hh3mtw_qstr_step, end - pos, pos + 1, buf, end) in
  let done = st < 0 ? 0 : (st >> 40) & 1 in
  st < 0 ? st : (done != 0 ? (st & 4294967295) : hh3mtw_err_unclosed_quote());

/// Step helper comparing two byte slices case-insensitively.
effect(mmap)
fn hh3mtw_ieq_step(diff:int, i:int, buf_a:int, buf_b:int, offs:int) -> int =
  let oa = (offs >> 32) & 4294967295 in
  let ob = offs & 4294967295 in
  let ca = hh3mtw_lower(hh3mtw_rd_u8(buf_a, oa + i)) in
  let cb = hh3mtw_lower(hh3mtw_rd_u8(buf_b, ob + i)) in
  diff | (ca ^ cb);

/// Return 1 if buf_a[oa..oa+len] equals buf_b[ob..ob+len] ignoring ASCII case.
effect(mmap)
fn hh3mtw_ieq_slices(buf_a:int, oa:int, buf_b:int, ob:int, len:int) -> int =
  let offs = (oa << 32) | (ob & 4294967295) in
  len < 0 ? 0 : (iterate(hh3mtw_ieq_step, len, 0, buf_a, buf_b, offs) == 0 ? 1 : 0);

/// Return 1 if buf[off..off+len] matches ASCII "charset" case-insensitively.
effect(mmap)
fn hh3mtw_is_charset(buf:int, off:int, len:int) -> int =
  len != 7 ? 0 :
  ((hh3mtw_lower(hh3mtw_rd_u8(buf, off)) == 99 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 1)) == 104 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 2)) == 97 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 3)) == 114 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 4)) == 115 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 5)) == 101 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 6)) == 116 ? 1 : 0));

/// Return 1 if buf[off..off+len] matches ASCII "boundary" case-insensitively.
effect(mmap)
fn hh3mtw_is_boundary(buf:int, off:int, len:int) -> int =
  len != 8 ? 0 :
  ((hh3mtw_lower(hh3mtw_rd_u8(buf, off)) == 98 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 1)) == 111 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 2)) == 117 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 3)) == 110 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 4)) == 100 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 5)) == 97 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 6)) == 114 ? 1 : 0) &
   (hh3mtw_lower(hh3mtw_rd_u8(buf, off + 7)) == 121 ? 1 : 0));

/// Step helper checking if a parameter name collides with any prior seen slot.
effect(mmap)
fn hh3mtw_dup_step(found:int, i:int, buf:int, out:int, packed:int) -> int =
  let name_off = (packed >> 32) & 4294967295 in
  let name_len = packed & 4294967295 in
  let slot_off = hh3mtw_off_seen() + i * 8 in
  let s_off = hh3mtw_rd_u32_be(out, slot_off) in
  let s_len = hh3mtw_rd_u32_be(out, slot_off + 4) in
  found != 0 ? 1 :
  (s_len != name_len ? 0 : hh3mtw_ieq_slices(buf, name_off, buf, s_off, name_len));

/// Check whether parameter name (off, len) already exists among count seen slots.
effect(mmap)
fn hh3mtw_is_dup_param(buf:int, out:int, count:int, name_off:int, name_len:int) -> int =
  let packed = (name_off << 32) | (name_len & 4294967295) in
  count <= 0 ? 0 : iterate(hh3mtw_dup_step, count, 0, buf, out, packed);

/// Record a parsed parameter name and optional charset/boundary value bounds.
effect(mmap)
fn hh3mtw_record_param(buf:int, out:int, count:int, noff:int, nlen:int, vpacked:int) -> int =
  let voff = (vpacked >> 32) & 4294967295 in
  let vlen = vpacked & 4294967295 in
  let slot = hh3mtw_off_seen() + count * 8 in
  let w0 = count < hh3mtw_max_params() ? hh3mtw_wr_u32_be(out, slot, noff) : 0 in
  let w1 = count < hh3mtw_max_params() ? hh3mtw_wr_u32_be(out, slot + 4, nlen) : 0 in
  let fl = hh3mtw_rd_u32_be(out, 20) in
  let is_cs = hh3mtw_is_charset(buf, noff, nlen) in
  let is_bd = hh3mtw_is_boundary(buf, noff, nlen) in
  let wcs = is_cs != 0 ? (hh3mtw_wr_u32_be(out, 24, voff) + hh3mtw_wr_u32_be(out, 28, vlen)) : 0 in
  let wbd = is_bd != 0 ? (hh3mtw_wr_u32_be(out, 32, voff) + hh3mtw_wr_u32_be(out, 36, vlen)) : 0 in
  let nfl = fl | (is_cs != 0 ? hh3mtw_flag_charset() : 0) | (is_bd != 0 ? hh3mtw_flag_boundary() : 0) in
  let wfl = hh3mtw_wr_u32_be(out, 20, nfl) in
  let wc = hh3mtw_wr_u32_be(out, 16, count + 1) in
  ((w0 + w1 + wcs + wbd + wfl + wc) & 0);

/// Parse one "; name=value" parameter starting at buf[pos]; returns next pos or err.
effect(mmap)
fn hh3mtw_parse_one_param(buf:int, pos:int, end:int, out:int, count:int) -> int =
  let p0 = hh3mtw_skip_ows(buf, pos + 1, end) in
  let nend = hh3mtw_scan_token(buf, p0, end) in
  let nlen = nend - p0 in
  let eq_ok = (nlen > 0 ? (nend < end ? (hh3mtw_rd_u8(buf, nend) == 61 ? 1 : 0) : 0) : 0) in
  let vstart = eq_ok != 0 ? nend + 1 : end in
  let is_q = (eq_ok != 0 ? (vstart < end ? (hh3mtw_rd_u8(buf, vstart) == 34 ? 1 : 0) : 0) : 0) in
  let vend = eq_ok == 0 ? hh3mtw_err_syntax() :
             (is_q != 0 ? hh3mtw_scan_qstr(buf, vstart, end) : hh3mtw_scan_token(buf, vstart, end)) in
  let vlen = vend < 0 ? 0 : vend - vstart in
  let vpacked = (vstart << 32) | (vlen & 4294967295) in
  let dup = (vend < 0 || nlen <= 0) ? 0 : hh3mtw_is_dup_param(buf, out, count, p0, nlen) in
  let next = vend < 0 ? vend : hh3mtw_skip_ows(buf, vend, end) in
  let rec = (vend < 0 || dup != 0 || vlen <= 0 || eq_ok == 0) ? 0 :
            hh3mtw_record_param(buf, out, count, p0, nlen, vpacked) in
  nlen <= 0 ? hh3mtw_err_tchar() :
  (eq_ok == 0 ? hh3mtw_err_syntax() :
  (vend < 0 ? vend :
  (vlen <= 0 ? hh3mtw_err_tchar() :
  (dup != 0 ? hh3mtw_err_dup_param() : next + (rec & 0)))));

/// Step helper iterating over trailing "; param=value" clauses.
effect(mmap)
fn hh3mtw_param_loop_step(pos:int, i:int, buf:int, end:int, out:int) -> int =
  let count = hh3mtw_rd_u32_be(out, 16) in
  let c = (pos < 0 || pos >= end) ? 0 : hh3mtw_rd_u8(buf, pos) in
  pos < 0 ? pos :
  (pos >= end ? pos :
  (c == 59 ? hh3mtw_parse_one_param(buf, pos, end, out, count) : hh3mtw_err_tchar()));

/// Clear the 40-byte summary header in caller output buffer.
effect(mmap)
fn hh3mtw_clear_out(out:int) -> int =
  let w0 = hh3mtw_wr_u32_be(out, 0, 0) in
  let w1 = hh3mtw_wr_u32_be(out, 4, 0) in
  let w2 = hh3mtw_wr_u32_be(out, 8, 0) in
  let w3 = hh3mtw_wr_u32_be(out, 12, 0) in
  let w4 = hh3mtw_wr_u32_be(out, 16, 0) in
  let w5 = hh3mtw_wr_u32_be(out, 20, 0) in
  let w6 = hh3mtw_wr_u32_be(out, 24, 0) in
  let w7 = hh3mtw_wr_u32_be(out, 28, 0) in
  let w8 = hh3mtw_wr_u32_be(out, 32, 0) in
  let w9 = hh3mtw_wr_u32_be(out, 36, 0) in
  ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0);

/// Complete parsing of type/subtype and optional parameters after CTL validation.
effect(mmap)
fn hh3mtw_parse_body(buf:int, off:int, end:int, out:int) -> int =
  let z = hh3mtw_clear_out(out) in
  let t0 = hh3mtw_skip_ows(buf, off, end) in
  let t1 = hh3mtw_scan_token(buf, t0, end) in
  let tlen = t1 - t0 in
  let slash_ok = (tlen > 0 ? (t1 < end ? (hh3mtw_rd_u8(buf, t1) == 47 ? 1 : 0) : 0) : 0) in
  let s0 = slash_ok != 0 ? t1 + 1 : end in
  let s1 = slash_ok != 0 ? hh3mtw_scan_token(buf, s0, end) : end in
  let slen = s1 - s0 in
  let p0 = slash_ok != 0 ? hh3mtw_skip_ows(buf, s1, end) : end in
  let wt = (tlen > 0 && slen > 0) ? (hh3mtw_wr_u32_be(out, 0, t0) + hh3mtw_wr_u32_be(out, 4, tlen) +
            hh3mtw_wr_u32_be(out, 8, s0) + hh3mtw_wr_u32_be(out, 12, slen)) : 0 in
  let pend = (tlen > 0 && slen > 0 && p0 < end) ?
             iterate(hh3mtw_param_loop_step, end - p0, p0, buf, end, out) : p0 in
  t0 >= end ? hh3mtw_err_empty() :
  (tlen <= 0 ? hh3mtw_err_tchar() :
  (slash_ok == 0 ? hh3mtw_err_syntax() :
  (slen <= 0 ? hh3mtw_err_tchar() :
  (pend < 0 ? pend : hh3mtw_ok() + ((z + wt) & 0)))));

/// Parse and validate an RFC 9110 §8.3 Content-Type media-type in buf[off..off+len].
/// Writes summary bounds and flags into out (192 bytes minimum).
effect(mmap)
fn hh3mtw_parse(buf:int, off:int, len:int, out:int) -> int =
  (off < 0 || len < 0) ? hh3mtw_err_bounds() :
  (len == 0 ? hh3mtw_err_empty() :
  (hh3mtw_has_bad_ctl(buf, off, len) != 0 ? hh3mtw_err_ctl() :
   hh3mtw_parse_body(buf, off, off + len, out)));

/// Read parsed type byte offset from out summary.
effect(mmap)
fn hh3mtw_get_type_off(out:int) -> int = hh3mtw_rd_u32_be(out, 0);

/// Read parsed type byte length from out summary.
effect(mmap)
fn hh3mtw_get_type_len(out:int) -> int = hh3mtw_rd_u32_be(out, 4);

/// Read parsed subtype byte offset from out summary.
effect(mmap)
fn hh3mtw_get_sub_off(out:int) -> int = hh3mtw_rd_u32_be(out, 8);

/// Read parsed subtype byte length from out summary.
effect(mmap)
fn hh3mtw_get_sub_len(out:int) -> int = hh3mtw_rd_u32_be(out, 12);

/// Read parsed parameter count from out summary.
effect(mmap)
fn hh3mtw_get_param_count(out:int) -> int = hh3mtw_rd_u32_be(out, 16);

/// Read parsed parameter flags bitmask from out summary.
effect(mmap)
fn hh3mtw_get_flags(out:int) -> int = hh3mtw_rd_u32_be(out, 20);

/// Read parsed charset value offset from out summary.
effect(mmap)
fn hh3mtw_get_charset_off(out:int) -> int = hh3mtw_rd_u32_be(out, 24);

/// Read parsed charset value length from out summary.
effect(mmap)
fn hh3mtw_get_charset_len(out:int) -> int = hh3mtw_rd_u32_be(out, 28);

/// Read parsed boundary value offset from out summary.
effect(mmap)
fn hh3mtw_get_boundary_off(out:int) -> int = hh3mtw_rd_u32_be(out, 32);

/// Read parsed boundary value length from out summary.
effect(mmap)
fn hh3mtw_get_boundary_len(out:int) -> int = hh3mtw_rd_u32_be(out, 36);
