/// RFC 9114 sec. 4.2 HTTP/3 connection-specific header guard and TE: trailers validator.
/// Pure-GS, zero-libc, zero-heap, strict W^X, zero recursion.
/// All buffer reads and writes use explicit byte offsets via buf_byte/buf_set_byte.

/// Error code: valid header name and value.
fn hh3cgw_ok() -> int = 0;
/// Error code: null or negative length argument.
fn hh3cgw_err_arg() -> int = 1;
/// Error code: empty header name.
fn hh3cgw_err_empty_name() -> int = 2;
/// Error code: uppercase ASCII byte in header name (RFC 9114 sec. 4.2).
fn hh3cgw_err_upper_name() -> int = 3;
/// Error code: invalid token character in header name.
fn hh3cgw_err_bad_name() -> int = 4;
/// Error code: CRLF, NUL, or CTL byte detected in name or value.
fn hh3cgw_err_ctl() -> int = 5;
/// Error code: forbidden connection-specific header in HTTP/3.
fn hh3cgw_err_forbidden() -> int = 6;
/// Error code: TE header value is not exact case-insensitive "trailers".
fn hh3cgw_err_bad_te() -> int = 7;
/// Error code: malformed or truncated header block record.
fn hh3cgw_err_trunc() -> int = 8;

/// Read unsigned 8-bit byte at explicit offset off from buffer buf.
effect(mmap)
fn hh3cgw_rd_u8(buf:int, off:int) -> int =
  buf_byte(buf, off) & 255;

/// Write unsigned 8-bit byte val at explicit offset off in buffer buf; return buf.
effect(mmap)
fn hh3cgw_wr_u8(buf:int, off:int, val:int) -> int =
  let z = buf_set_byte(buf, off, val & 255) in
  buf + (z & 0);

/// Read big-endian unsigned 16-bit integer at explicit byte offset off.
effect(mmap)
fn hh3cgw_rd_u16_be(buf:int, off:int) -> int =
  (hh3cgw_rd_u8(buf, off) << 8) | hh3cgw_rd_u8(buf, off + 1);

/// Write big-endian unsigned 16-bit integer val at explicit byte offset off; return buf.
effect(mmap)
fn hh3cgw_wr_u16_be(buf:int, off:int, val:int) -> int =
  let b0 = hh3cgw_wr_u8(buf, off, (val >> 8) & 255) in
  hh3cgw_wr_u8(b0, off + 1, val & 255);

/// Return 1 if byte b is ASCII uppercase letter 'A'..'Z'.
fn hh3cgw_is_upper(b:int) -> int =
  (b >= 65 && b <= 90) ? 1 : 0;

/// Convert ASCII uppercase byte 'A'..'Z' to lowercase 'a'..'z'; leave others unchanged.
fn hh3cgw_to_lower(b:int) -> int =
  (hh3cgw_is_upper(b) == 1) ? (b + 32) : b;

/// Return 1 if byte b is a valid lowercase HTTP token char (RFC 9110 sec. 5.6.2, no uppercase).
fn hh3cgw_is_lower_tchar(b:int) -> int =
  ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 33 || b == 35 || b == 36 || b == 37 || b == 38 ||
   b == 39 || b == 42 || b == 43 || b == 45 || b == 46 ||
   b == 94 || b == 95 || b == 96 || b == 124 || b == 126) ? 1 : 0;

/// Return 1 if byte b is forbidden CTL/NUL/CR/LF in a header field value.
fn hh3cgw_is_bad_val_byte(b:int) -> int =
  (b == 0 || b == 10 || b == 13 || b == 127 || (b < 32 && b != 9)) ? 1 : 0;

/// Validate one step of header name bytes; state holds error code (0 = ok).
effect(mmap)
fn hh3cgw_step_name(err:int, i:int, buf:int, off:int) -> int =
  (err != 0) ? err : (
    let b = hh3cgw_rd_u8(buf, off + i) in
    (b == 0 || b == 10 || b == 13 || b < 32 || b == 127) ? hh3cgw_err_ctl() :
    (hh3cgw_is_upper(b) == 1) ? hh3cgw_err_upper_name() :
    (hh3cgw_is_lower_tchar(b) == 0) ? hh3cgw_err_bad_name() : 0
  );

/// Validate header name at buf[off..off+nlen] for lowercase RFC 9114 token syntax.
effect(mmap)
fn hh3cgw_validate_name(buf:int, off:int, nlen:int) -> int =
  (buf == 0 || off < 0 || nlen < 0) ? hh3cgw_err_arg() :
  (nlen == 0) ? hh3cgw_err_empty_name() :
  iterate(hh3cgw_step_name, nlen, 0, buf, off);

/// Validate one step of header value bytes; state holds error code (0 = ok).
effect(mmap)
fn hh3cgw_step_val(err:int, i:int, buf:int, off:int) -> int =
  (err != 0) ? err : (
    let b = hh3cgw_rd_u8(buf, off + i) in
    (hh3cgw_is_bad_val_byte(b) == 1) ? hh3cgw_err_ctl() : 0
  );

/// Validate header value at buf[off..off+vlen] rejecting NUL, CR, LF, and CTL bytes.
effect(mmap)
fn hh3cgw_validate_val(buf:int, off:int, vlen:int) -> int =
  (buf == 0 || off < 0 || vlen < 0) ? hh3cgw_err_arg() :
  (vlen == 0) ? hh3cgw_ok() :
  iterate(hh3cgw_step_val, vlen, 0, buf, off);

/// Return 1 if buf[off..off+nlen] equals lowercase literal "connection".
effect(mmap)
fn hh3cgw_is_connection(buf:int, off:int, nlen:int) -> int =
  (nlen == 10 &&
   hh3cgw_rd_u8(buf, off) == 99 &&
   hh3cgw_rd_u8(buf, off + 1) == 111 &&
   hh3cgw_rd_u8(buf, off + 2) == 110 &&
   hh3cgw_rd_u8(buf, off + 3) == 110 &&
   hh3cgw_rd_u8(buf, off + 4) == 101 &&
   hh3cgw_rd_u8(buf, off + 5) == 99 &&
   hh3cgw_rd_u8(buf, off + 6) == 116 &&
   hh3cgw_rd_u8(buf, off + 7) == 105 &&
   hh3cgw_rd_u8(buf, off + 8) == 111 &&
   hh3cgw_rd_u8(buf, off + 9) == 110) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] equals lowercase literal "keep-alive".
effect(mmap)
fn hh3cgw_is_keep_alive(buf:int, off:int, nlen:int) -> int =
  (nlen == 10 &&
   hh3cgw_rd_u8(buf, off) == 107 &&
   hh3cgw_rd_u8(buf, off + 1) == 101 &&
   hh3cgw_rd_u8(buf, off + 2) == 101 &&
   hh3cgw_rd_u8(buf, off + 3) == 112 &&
   hh3cgw_rd_u8(buf, off + 4) == 45 &&
   hh3cgw_rd_u8(buf, off + 5) == 97 &&
   hh3cgw_rd_u8(buf, off + 6) == 108 &&
   hh3cgw_rd_u8(buf, off + 7) == 105 &&
   hh3cgw_rd_u8(buf, off + 8) == 118 &&
   hh3cgw_rd_u8(buf, off + 9) == 101) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] equals lowercase literal "proxy-connection".
effect(mmap)
fn hh3cgw_is_proxy_conn(buf:int, off:int, nlen:int) -> int =
  (nlen == 16 &&
   hh3cgw_rd_u8(buf, off) == 112 &&
   hh3cgw_rd_u8(buf, off + 1) == 114 &&
   hh3cgw_rd_u8(buf, off + 2) == 111 &&
   hh3cgw_rd_u8(buf, off + 3) == 120 &&
   hh3cgw_rd_u8(buf, off + 4) == 121 &&
   hh3cgw_rd_u8(buf, off + 5) == 45 &&
   hh3cgw_is_connection(buf, off + 6, 10) == 1) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] equals lowercase literal "transfer-encoding".
effect(mmap)
fn hh3cgw_is_transfer_enc(buf:int, off:int, nlen:int) -> int =
  (nlen == 17 &&
   hh3cgw_rd_u8(buf, off) == 116 &&
   hh3cgw_rd_u8(buf, off + 1) == 114 &&
   hh3cgw_rd_u8(buf, off + 2) == 97 &&
   hh3cgw_rd_u8(buf, off + 3) == 110 &&
   hh3cgw_rd_u8(buf, off + 4) == 115 &&
   hh3cgw_rd_u8(buf, off + 5) == 102 &&
   hh3cgw_rd_u8(buf, off + 6) == 101 &&
   hh3cgw_rd_u8(buf, off + 7) == 114 &&
   hh3cgw_rd_u8(buf, off + 8) == 45 &&
   hh3cgw_rd_u8(buf, off + 9) == 101 &&
   hh3cgw_rd_u8(buf, off + 10) == 110 &&
   hh3cgw_rd_u8(buf, off + 11) == 99 &&
   hh3cgw_rd_u8(buf, off + 12) == 111 &&
   hh3cgw_rd_u8(buf, off + 13) == 100 &&
   hh3cgw_rd_u8(buf, off + 14) == 105 &&
   hh3cgw_rd_u8(buf, off + 15) == 110 &&
   hh3cgw_rd_u8(buf, off + 16) == 103) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] equals lowercase literal "upgrade".
effect(mmap)
fn hh3cgw_is_upgrade(buf:int, off:int, nlen:int) -> int =
  (nlen == 7 &&
   hh3cgw_rd_u8(buf, off) == 117 &&
   hh3cgw_rd_u8(buf, off + 1) == 112 &&
   hh3cgw_rd_u8(buf, off + 2) == 103 &&
   hh3cgw_rd_u8(buf, off + 3) == 114 &&
   hh3cgw_rd_u8(buf, off + 4) == 97 &&
   hh3cgw_rd_u8(buf, off + 5) == 100 &&
   hh3cgw_rd_u8(buf, off + 6) == 101) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] equals lowercase literal "te".
effect(mmap)
fn hh3cgw_is_te(buf:int, off:int, nlen:int) -> int =
  (nlen == 2 &&
   hh3cgw_rd_u8(buf, off) == 116 &&
   hh3cgw_rd_u8(buf, off + 1) == 101) ? 1 : 0;

/// Return 1 if buf[off..off+nlen] is one of the RFC 9114 sec. 4.2 forbidden headers.
effect(mmap)
fn hh3cgw_is_forbidden_name(buf:int, off:int, nlen:int) -> int =
  (hh3cgw_is_connection(buf, off, nlen) == 1 ||
   hh3cgw_is_keep_alive(buf, off, nlen) == 1 ||
   hh3cgw_is_proxy_conn(buf, off, nlen) == 1 ||
   hh3cgw_is_transfer_enc(buf, off, nlen) == 1 ||
   hh3cgw_is_upgrade(buf, off, nlen) == 1) ? 1 : 0;

/// Return 1 if buf[off..off+vlen] matches exact case-insensitive "trailers".
effect(mmap)
fn hh3cgw_is_trailers_ci(buf:int, off:int, vlen:int) -> int =
  (vlen == 8 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off)) == 116 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 1)) == 114 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 2)) == 97 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 3)) == 105 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 4)) == 108 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 5)) == 101 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 6)) == 114 &&
   hh3cgw_to_lower(hh3cgw_rd_u8(buf, off + 7)) == 115) ? 1 : 0;

/// Validate TE header value allowing only exact case-insensitive "trailers".
effect(mmap)
fn hh3cgw_validate_te_val(buf:int, off:int, vlen:int) -> int =
  let verr = hh3cgw_validate_val(buf, off, vlen) in
  (verr != 0) ? verr :
  (hh3cgw_is_trailers_ci(buf, off, vlen) == 1) ? hh3cgw_ok() : hh3cgw_err_bad_te();

/// Validate a single HTTP/3 header field (name and value) against RFC 9114 sec. 4.2.
effect(mmap)
fn hh3cgw_validate_field(nbuf:int, nlen:int, vbuf:int, vlen:int) -> int =
  let nerr = hh3cgw_validate_name(nbuf, 0, nlen) in
  let verr = hh3cgw_validate_val(vbuf, 0, vlen) in
  (nerr != 0) ? nerr :
  (verr != 0) ? verr :
  (hh3cgw_is_forbidden_name(nbuf, 0, nlen) == 1) ? hh3cgw_err_forbidden() :
  (hh3cgw_is_te(nbuf, 0, nlen) == 1 && hh3cgw_is_trailers_ci(vbuf, 0, vlen) == 0) ? hh3cgw_err_bad_te() :
  hh3cgw_ok();

/// Validate a single HTTP/3 header field inside one buffer at explicit offsets.
effect(mmap)
fn hh3cgw_validate_pair_at(buf:int, noff:int, nlen:int, voff:int, vlen:int) -> int =
  let nerr = hh3cgw_validate_name(buf, noff, nlen) in
  let verr = hh3cgw_validate_val(buf, voff, vlen) in
  (nerr != 0) ? nerr :
  (verr != 0) ? verr :
  (hh3cgw_is_forbidden_name(buf, noff, nlen) == 1) ? hh3cgw_err_forbidden() :
  (hh3cgw_is_te(buf, noff, nlen) == 1 && hh3cgw_is_trailers_ci(buf, voff, vlen) == 0) ? hh3cgw_err_bad_te() :
  hh3cgw_ok();

/// Encode one pair header lengths as [u16be nlen][..nlen..][u16be vlen] at buf[off]; return bytes total.
effect(mmap)
fn hh3cgw_encode_pair(buf:int, off:int, nlen:int, vlen:int) -> int =
  (buf == 0 || off < 0 || nlen < 0 || vlen < 0 || nlen > 65535 || vlen > 65535) ? -1 : (
    let b0 = hh3cgw_wr_u16_be(buf, off, nlen) in
    let b1 = hh3cgw_wr_u16_be(b0, off + 2 + nlen, vlen) in
    (b1 - buf) + 4 + nlen + vlen
  );

/// Validate one step of a packed header block; packed state = (err << 32) | pos.
effect(mmap)
fn hh3cgw_step_block_body(buf:int, blen:int, pos:int) -> int =
  let nlen = hh3cgw_rd_u16_be(buf, pos) in
  let noff = pos + 2 in
  (noff + nlen + 2 > blen) ? ((hh3cgw_err_trunc() << 32) | pos) : (
    let vlen = hh3cgw_rd_u16_be(buf, noff + nlen) in
    let voff = noff + nlen + 2 in
    (voff + vlen > blen) ? ((hh3cgw_err_trunc() << 32) | pos) : (
      let r = hh3cgw_validate_pair_at(buf, noff, nlen, voff, vlen) in
      (r != 0) ? ((r << 32) | pos) : (voff + vlen)
    )
  );

/// Dispatch step over a packed header block; packed state = (err << 32) | pos.
effect(mmap)
fn hh3cgw_step_block(st:int, i:int, buf:int, blen:int) -> int =
  let err = (st >> 32) & 65535 in
  let pos = st & 4294967295 in
  let z = i & 0 in
  (err != 0 || pos >= blen) ? st :
  (pos + 2 > blen) ? ((hh3cgw_err_trunc() << 32) | pos) :
  hh3cgw_step_block_body(buf, blen, pos + z);

/// Validate a packed header block of [u16be nlen][name][u16be vlen][val] records.
effect(mmap)
fn hh3cgw_validate_block(buf:int, blen:int) -> int =
  (buf == 0 || blen < 0) ? hh3cgw_err_arg() :
  (blen == 0) ? hh3cgw_ok() : (
    let st = iterate(hh3cgw_step_block, blen, 0, buf, blen) in
    (st >> 32) & 65535
  );
