// mail_proto_mime.gs — Deterministic Pure-GS RFC 2045/2046 MIME Subsystem
// Reuses std/base64 and std/quoted_printable without modifying std/.
// Zero-libc, zero-heap, single-use linear ints, iterate-only (no recursion).

import std/base64
import std/quoted_printable

fn mp_mime_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn mp_mime_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);

fn mp_mime_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  mp_mime_w(s, dst + i, mp_mime_u(s, src + i));

fn mp_mime_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(mp_mime_copy_step, n, s, src, dst);

fn mp_mime_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (mp_mime_u(s, a + i) ^ mp_mime_u(s, b + i));

fn mp_mime_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(mp_mime_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

// RFC 2046 §5.1.1 bcharsnospace: DIGIT / ALPHA / ' ( ) + _ , - . / : = ?
fn mp_mime_is_bchar_nospace(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   c == 39 || c == 40 || c == 41 || c == 43 || c == 95 || c == 44 ||
   c == 45 || c == 46 || c == 47 || c == 58 || c == 61 || c == 63) ? 1 : 0;

fn mp_mime_bchar_bad_step(acc:int, i:int, s:ints, off:int) -> int =
  mp_mime_is_bchar_nospace(mp_mime_u(s, off + i)) == 1 ? acc : 1;

// Validate boundary length 1..70 and strict bcharsnospace (rejects spaces/controls)
fn mp_mime_validate_boundary(s:ints, off:int, len:int) -> int =
  (len < 1 || len > 70) ? -1 :
  (iterate(mp_mime_bchar_bad_step, len, 0, s, off) != 0 ? -2 : 0);

// Append bytes helper using cursor slot s[cur_off]
fn mp_mime_emit_byte(s:ints, dst:int, cur_off:int, b:int) -> ints =
  let cur = ints_get(s, cur_off, 0) in
  ints_set(mp_mime_w(s, dst + cur, b), cur_off, cur + 1);

fn mp_mime_emit_crlf(s:ints, dst:int, cur_off:int) -> ints =
  mp_mime_emit_byte(mp_mime_emit_byte(s, dst, cur_off, 13), dst, cur_off, 10);

fn mp_mime_emit_dashdash(s:ints, dst:int, cur_off:int) -> ints =
  mp_mime_emit_byte(mp_mime_emit_byte(s, dst, cur_off, 45), dst, cur_off, 45);

fn mp_mime_emit_slice(s:ints, dst:int, cur_off:int, src:int, len:int) -> ints =
  let cur = ints_get(s, cur_off, 0) in
  ints_set(mp_mime_copy(s, src, dst + cur, len), cur_off, cur + len);

// Build a multipart body with 2 parts using boundary s[bnd..bnd+bnd_len-1]
// Writes payload to s[dst..], total length stored at s[cur_off].
fn mp_mime_build_2part(s:ints, bnd:int, bnd_len:int, p1:int, p1_len:int, p2:int, p2_len:int, dst:int, cur_off:int) -> ints =
  let s0 = ints_set(s, cur_off, 0) in
  let s1 = mp_mime_emit_crlf(mp_mime_emit_slice(mp_mime_emit_dashdash(s0, dst, cur_off), dst, cur_off, bnd, bnd_len), dst, cur_off) in
  let s2 = mp_mime_emit_crlf(mp_mime_emit_slice(s1, dst, cur_off, p1, p1_len), dst, cur_off) in
  let s3 = mp_mime_emit_crlf(mp_mime_emit_slice(mp_mime_emit_dashdash(s2, dst, cur_off), dst, cur_off, bnd, bnd_len), dst, cur_off) in
  let s4 = mp_mime_emit_crlf(mp_mime_emit_slice(s3, dst, cur_off, p2, p2_len), dst, cur_off) in
  mp_mime_emit_crlf(mp_mime_emit_dashdash(mp_mime_emit_slice(mp_mime_emit_dashdash(s4, dst, cur_off), dst, cur_off, bnd, bnd_len), dst, cur_off), dst, cur_off);

// Multipart parser scanner state at meta_off:
//   s[meta_off+0] = parts_count
//   s[meta_off+1] = closed (1 if closing "--<bnd>--\r\n" seen)
//   s[meta_off+2] = at_bol (1 if at start of line)
fn mp_mime_is_open_delim(s:ints, pos:int, end:int, bnd:int, bnd_len:int) -> int =
  let dlen = 2 + bnd_len + 2 in
  (pos + dlen > end) ? 0 :
  ((mp_mime_u(s, pos) == 45 && mp_mime_u(s, pos + 1) == 45 &&
    mp_mime_eq_n(s, pos + 2, bnd, bnd_len) == 1 &&
    mp_mime_u(s, pos + 2 + bnd_len) == 13 &&
    mp_mime_u(s, pos + 3 + bnd_len) == 10) ? 1 : 0);

fn mp_mime_is_close_delim(s:ints, pos:int, end:int, bnd:int, bnd_len:int) -> int =
  let dlen = 2 + bnd_len + 2 in
  (pos + dlen > end) ? 0 :
  ((mp_mime_u(s, pos) == 45 && mp_mime_u(s, pos + 1) == 45 &&
    mp_mime_eq_n(s, pos + 2, bnd, bnd_len) == 1 &&
    mp_mime_u(s, pos + 2 + bnd_len) == 45 &&
    mp_mime_u(s, pos + 3 + bnd_len) == 45) ? 1 : 0);

fn mp_mime_parse_step(s:ints, i:int, buf:int, buf_len:int, bnd:int, bnd_len:int, meta:int) -> ints =
  let pos = buf + i in
  let end = buf + buf_len in
  let closed = ints_get(s, meta + 1, 0) in
  let bol = ints_get(s, meta + 2, 1) in
  let b = mp_mime_u(s, pos) in
  let next_bol = (b == 10) ? 1 : 0 in
  closed == 1 ? s :
  ((bol == 1 && mp_mime_is_close_delim(s, pos, end, bnd, bnd_len) == 1) ?
    ints_set(ints_set(s, meta + 1, 1), meta + 2, next_bol) :
  ((bol == 1 && mp_mime_is_open_delim(s, pos, end, bnd, bnd_len) == 1) ?
    ints_set(ints_set(s, meta, ints_get(s, meta, 0) + 1), meta + 2, next_bol) :
    ints_set(s, meta + 2, next_bol)));

fn mp_mime_parse_multipart(s:ints, buf:int, buf_len:int, bnd:int, bnd_len:int, meta:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, meta, 0), meta + 1, 0), meta + 2, 1) in
  mp_mime_validate_boundary(s0, bnd, bnd_len) != 0 ? s0 :
  (buf_len <= 0 ? s0 : iterate(mp_mime_parse_step, buf_len, s0, buf, buf_len, bnd, bnd_len, meta));

// Strict RFC 4648 Base64 validator (works at any offset `off`, reusing std/base64 helpers)
// Returns 0 = OK, -1 = bad length, -2 = bad char, -3 = bad canonical padding
fn mp_mime_b64_char_step(acc:int, i:int, s:ints, off:int, eff:int) -> int =
  acc != 0 ? acc : (std_base64_sextet_std(mp_mime_u(s, off + i)) < 0 ? -2 : 0);

fn mp_mime_validate_base64(s:ints, off:int, len:int) -> int =
  len == 0 ? 0 :
  ((len < 0 || (len % 4) != 0) ? -1 :
  let c_last = mp_mime_u(s, off + len - 1) in
  let c_prev = mp_mime_u(s, off + len - 2) in
  let pad = c_last == 61 ? (c_prev == 61 ? 2 : 1) : 0 in
  let eff = len - pad in
  let bad = iterate(mp_mime_b64_char_step, eff, 0, s, off, eff) in
  bad != 0 ? bad :
  (pad == 2 ? (std_base64_canonical_pad2_ok(std_base64_sextet_std(mp_mime_u(s, off + eff - 1))) == 1 ? 0 : -3) :
  (pad == 1 ? (std_base64_canonical_pad1_ok(std_base64_sextet_std(mp_mime_u(s, off + eff - 1))) == 1 ? 0 : -3) : 0)));

// Strict RFC 2045 Quoted-Printable validator (reusing std/quoted_printable helpers)
// State stored at meta_off:
//   s[meta_off+0] = err (0=ok, -1=bad hex, -2=trunc, -3=ctrl, -4=bounds)
//   s[meta_off+1] = skip (0, 1, or 2 bytes to skip after '=')
fn mp_mime_qp_step(s:ints, i:int, off:int, len:int, meta:int) -> ints =
  let err = ints_get(s, meta, 0) in
  let skip = ints_get(s, meta + 1, 0) in
  err != 0 ? s :
  (skip > 0 ? ints_set(s, meta + 1, skip - 1) :
  let b = mp_mime_u(s, off + i) in
  (b == 61) ? (
    (i + 1 >= len) ? ints_set(s, meta, qp_err_trunc()) :
    let n1 = mp_mime_u(s, off + i + 1) in
    (n1 == 10) ? ints_set(s, meta + 1, 1) :
    ((n1 == 13 && i + 2 < len && mp_mime_u(s, off + i + 2) == 10) ? ints_set(s, meta + 1, 2) :
    ((i + 2 >= len) ? ints_set(s, meta, qp_err_trunc()) :
    let n2 = mp_mime_u(s, off + i + 2) in
    ((qp_is_upper_hex(n1) == 1 && qp_is_upper_hex(n2) == 1) ? ints_set(s, meta + 1, 2) :
      ints_set(s, meta, qp_err_hex()))))
  ) :
  (((b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ?
    ints_set(s, meta, qp_err_ctrl()) : s));

fn mp_mime_validate_qp(s:ints, off:int, len:int, meta:int) -> ints =
  let s0 = ints_set(ints_set(s, meta, qp_ok()), meta + 1, 0) in
  qp_len_ok(len) == 0 ? ints_set(s0, meta, qp_err_bounds()) :
  (len == 0 ? s0 : iterate(mp_mime_qp_step, len, s0, off, len, meta));
