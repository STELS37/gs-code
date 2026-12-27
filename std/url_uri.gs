// Consolidated pure-GS domain module: std/url_uri.gs
// Members: std/uri.gs, std/url.gs, std/url_query.gs

// === begin std/uri.gs ===
// Canonical GS Standard Library: std/uri (ABI v1)
// RFC 3986 strict URI parser contracts (scheme/authority/host/port/path/query/fragment).
import "std/hdr_status.gs"
import "std/math.gs"

/// [url uri] std uri byte safe. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_uri_byte_safe(b:int) -> int = (b > 32 && b < 127 && b != 92) ? 1 : 0;
// === end std/uri.gs ===

// === begin std/url.gs ===
// Canonical GS Standard Library: std/url (ABI v1)
// Zero-libc RFC 3986 URL parsing, character classification, default port,
// and strict CRLF/control/userinfo safety primitives + single-pass DFA engine.
//
// Region ABI (>= 256 i32 words; caller input placed at offsets >= 128):
//   s[0]  : ok (1=valid, 0=error)
//   s[1]  : err (0=ok, 1=bad_len, 2=ctrl_crlf, 3=bad_scheme, 4=missing_delim,
//                5=userinfo_rejected, 6=bad_host, 7=bad_port, 8=bad_percent,
//                9=bad_path_qf, 10=bad_region)
//   s[2]  : scheme_off    s[3]  : scheme_len
//   s[4]  : host_off      s[5]  : host_len
//   s[6]  : port (explicit or default for http/https/ws/wss, else 0)
//   s[7]  : has_port (1/0)
//   s[8]  : has_userinfo (1/0)
//   s[9]  : is_ipv6 (1/0)
//   s[10] : path_off      s[11] : path_len
//   s[12] : query_off     s[13] : query_len
//   s[14] : frag_off      s[15] : frag_len
//   s[16] : scheme_kind (0=other, 1=http, 2=https, 3=ws, 4=wss)
//   s[17] : err_pos
import "std/unicode_text.gs"
import "std/codec_config.gs"

/// [url uri] std url is ctrl or crlf. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_ctrl_or_crlf(c:int) -> int =
  (c < 32 || c == 127) ? 1 : 0;

/// [url uri] std url is scheme head. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_scheme_head(c:int) -> int =
  ((((c) >= 65 && (c) <= 90) || ((c) >= 97 && (c) <= 122)) ? 1 : 0);

/// [url uri] std url is scheme char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_scheme_char(c:int) -> int =
  (((((c) >= 65 && (c) <= 90) || ((c) >= 97 && (c) <= 122)) ? 1 : 0) == 1 || std_cc_is_digit(c) == 1 || c == 43 || c == 45 || c == 46) ? 1 : 0;

/// [url uri] std url is unreserved. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_unreserved(c:int) -> int =
  (((((c) >= 65 && (c) <= 90) || ((c) >= 97 && (c) <= 122)) ? 1 : 0) == 1 || std_cc_is_digit(c) == 1 || c == 45 || c == 46 || c == 95 || c == 126) ? 1 : 0;

/// [url uri] std url is sub delim. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_sub_delim(c:int) -> int =
  (c == 33 || c == 36 || c == 38 || c == 39 || c == 40 || c == 41 || c == 42 || c == 43 || c == 44 || c == 59 || c == 61) ? 1 : 0;

/// [url uri] std url is reg name char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_is_reg_name_char(c:int) -> int =
  (std_url_is_unreserved(c) == 1 || std_url_is_sub_delim(c) == 1 || c == 37) ? 1 : 0;

/// [url uri] std url is port valid. Params: (port). Returns: int (negative/non-zero signals contract error).
fn std_url_is_port_valid(port:int) -> int =
  (port >= 1 && port <= 65535) ? 1 : 0;

/// [url uri] std url default port. Params: (is_https, is_ws, is_wss). Returns: int (negative/non-zero signals contract error).
fn std_url_default_port(is_https:int, is_ws:int, is_wss:int) -> int =
  (is_https == 1 || is_wss == 1) ? 443 : (is_ws == 1 ? 80 : 80);

/// [url uri] std url userinfo rejected. Params: (has_at, allow_userinfo). Returns: int (negative/non-zero signals contract error).
fn std_url_userinfo_rejected(has_at:int, allow_userinfo:int) -> int =
  (has_at == 1 && allow_userinfo == 0) ? 1 : 0;

// ---- Single-pass DFA RFC 3986 URL parser ----

/// [url uri] std url to lower. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_to_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? c + 32 : c;

/// [url uri] std url ipv6 char ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_url_ipv6_char_ok(c:int) -> int =
  (((((c) >= 48 && (c) <= 57) || ((c) >= 65 && (c) <= 70) || ((c) >= 97 && (c) <= 102)) ? 1 : 0) == 1 || c == 58 || c == 46) ? 1 : 0;

/// [url uri] std url fail. Params: (s, err, pos). Returns: ints (fail-closed on invalid input).
fn std_url_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 17, pos);

/// [url uri] std url scheme kind. Params: (s, off, slen). Returns: int (negative/non-zero signals contract error).
fn std_url_scheme_kind(s:ints, off:int, slen:int) -> int =
  let c0 = std_url_to_lower(ints_get(s, off, 0)) in
  let c1 = std_url_to_lower(ints_get(s, off + 1, 0)) in
  let c2 = std_url_to_lower(ints_get(s, off + 2, 0)) in
  let c3 = std_url_to_lower(ints_get(s, off + 3, 0)) in
  let c4 = std_url_to_lower(ints_get(s, off + 4, 0)) in
  (slen == 4 && c0 == 104 && c1 == 116 && c2 == 116 && c3 == 112) ? 1 :
  ((slen == 5 && c0 == 104 && c1 == 116 && c2 == 116 && c3 == 112 && c4 == 115) ? 2 :
  ((slen == 2 && c0 == 119 && c1 == 115) ? 3 :
  ((slen == 3 && c0 == 119 && c1 == 115 && c2 == 115) ? 4 : 0)));

// DFA state in s[20]:
//   0 = scheme_head   1 = scheme_rest   2 = slash1   3 = slash2
//   4 = host_or_ui    5 = in_host_reg   6 = in_ipv6  7 = after_ipv6
//   8 = in_port       9 = in_path      10 = in_query 11 = in_frag
// Scratch: s[21]=pct_rem (0,1,2), s[22]=port_acc, s[23]=port_len, s[24]=allow_ui,
//          s[25]=auth_start, s[26]=saw_colon_in_reg, s[27]=last_colon_pos
/// [url uri] std url dfa step. Params: (s, i, off, len). Returns: ints (fail-closed on invalid input).
fn std_url_dfa_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let c = ints_get(s, off + i, -1) in
  std_url_is_ctrl_or_crlf(c) == 1 ? std_url_fail(s, 2, i) :
  c == 32 ? std_url_fail(s, 9, i) :
  let pct = ints_get(s, 21, 0) in
  pct > 0 ? (
    ((((c) >= 48 && (c) <= 57) || ((c) >= 65 && (c) <= 70) || ((c) >= 97 && (c) <= 102)) ? 1 : 0) == 1 ? ints_set(s, 21, pct - 1) : std_url_fail(s, 8, i)
  ) :
  c == 37 ? (
    i + 2 >= len ? std_url_fail(s, 8, i) : ints_set(s, 21, 2)
  ) :
  let st = ints_get(s, 20, 0) in
  st == 0 ? (
    std_url_is_scheme_head(c) == 1 ? ints_set(s, 20, 1) : std_url_fail(s, 3, i)
  ) :
  st == 1 ? (
    c == 58 ? ints_set(ints_set(ints_set(s, 2, 0), 3, i), 20, 2) :
    std_url_is_scheme_char(c) == 1 ? s : std_url_fail(s, 3, i)
  ) :
  st == 2 ? (c == 47 ? ints_set(s, 20, 3) : std_url_fail(s, 4, i)) :
  st == 3 ? (c == 47 ? ints_set(ints_set(s, 25, i + 1), 20, 4) : std_url_fail(s, 4, i)) :
  st == 4 ? (
    (c == 47 || c == 63 || c == 35) ? std_url_fail(s, 6, i) :
    c == 91 ? ints_set(ints_set(ints_set(s, 4, i + 1), 9, 1), 20, 6) :
    c == 64 ? (
      ints_get(s, 24, 0) == 0 ? std_url_fail(s, 5, i) :
      ints_set(ints_set(s, 8, 1), 25, i + 1)
    ) :
    std_url_is_reg_name_char(c) == 1 ?
      ints_set(ints_set(ints_set(s, 4, i), 5, 1), 20, 5) :
    std_url_fail(s, 6, i)
  ) :
  st == 5 ? (
    c == 64 ? (
      ints_get(s, 24, 0) == 0 ? std_url_fail(s, 5, i) :
      ints_set(ints_set(ints_set(ints_set(s, 8, 1), 25, i + 1), 5, 0), 20, 4)
    ) :
    c == 58 ? ints_set(ints_set(ints_set(ints_set(ints_set(s, 26, 1), 27, i), 22, 0), 23, 0), 20, 8) :
    c == 47 ? ints_set(ints_set(s, 10, i), 20, 9) :
    c == 63 ? ints_set(ints_set(s, 12, i + 1), 20, 10) :
    c == 35 ? ints_set(ints_set(s, 14, i + 1), 20, 11) :
    std_url_is_reg_name_char(c) == 1 ? ints_set(s, 5, ints_get(s, 5, 0) + 1) :
    std_url_fail(s, 6, i)
  ) :
  st == 6 ? (
    c == 93 ? (
      ints_get(s, 5, 0) <= 0 ? std_url_fail(s, 6, i) : ints_set(s, 20, 7)
    ) :
    std_url_ipv6_char_ok(c) == 1 ? ints_set(s, 5, ints_get(s, 5, 0) + 1) :
    std_url_fail(s, 6, i)
  ) :
  st == 7 ? (
    c == 58 ? ints_set(ints_set(ints_set(s, 22, 0), 23, 0), 20, 8) :
    c == 47 ? ints_set(ints_set(s, 10, i), 20, 9) :
    c == 63 ? ints_set(ints_set(s, 12, i + 1), 20, 10) :
    c == 35 ? ints_set(ints_set(s, 14, i + 1), 20, 11) :
    std_url_fail(s, 6, i)
  ) :
  st == 8 ? (
    c == 64 ? (
      ints_get(s, 24, 0) == 0 ? std_url_fail(s, 5, i) :
      ints_set(ints_set(ints_set(ints_set(s, 8, 1), 25, i + 1), 5, 0), 20, 4)
    ) :
    c == 47 ? (
      (ints_get(s, 23, 0) <= 0 || std_url_is_port_valid(ints_get(s, 22, 0)) != 1) ?
        std_url_fail(s, 7, i) :
      ints_set(ints_set(ints_set(ints_set(s, 6, ints_get(s, 22, 0)), 7, 1), 10, i), 20, 9)
    ) :
    c == 63 ? (
      (ints_get(s, 23, 0) <= 0 || std_url_is_port_valid(ints_get(s, 22, 0)) != 1) ?
        std_url_fail(s, 7, i) :
      ints_set(ints_set(ints_set(ints_set(s, 6, ints_get(s, 22, 0)), 7, 1), 12, i + 1), 20, 10)
    ) :
    c == 35 ? (
      (ints_get(s, 23, 0) <= 0 || std_url_is_port_valid(ints_get(s, 22, 0)) != 1) ?
        std_url_fail(s, 7, i) :
      ints_set(ints_set(ints_set(ints_set(s, 6, ints_get(s, 22, 0)), 7, 1), 14, i + 1), 20, 11)
    ) :
    std_cc_is_digit(c) == 1 ? (
      let acc = ints_get(s, 22, 0) * 10 + (c - 48) in
      acc > 65535 ? std_url_fail(s, 7, i) :
        ints_set(ints_set(s, 22, acc), 23, ints_get(s, 23, 0) + 1)
    ) :
    (ints_get(s, 26, 0) == 1 && std_url_is_reg_name_char(c) == 1) ?
      ints_set(s, 20, 12) :
    std_url_fail(s, 7, i)
  ) :
  st == 12 ? (
    c == 64 ? (
      ints_get(s, 24, 0) == 0 ? std_url_fail(s, 5, i) :
      ints_set(ints_set(ints_set(ints_set(s, 8, 1), 25, i + 1), 5, 0), 20, 4)
    ) :
    (c == 47 || c == 63 || c == 35) ? std_url_fail(s, 7, i) :
    std_url_is_reg_name_char(c) == 1 ? s : std_url_fail(s, 7, i)
  ) :
  st == 9 ? (
    c == 63 ? ints_set(ints_set(s, 12, i + 1), 20, 10) :
    c == 35 ? ints_set(ints_set(s, 14, i + 1), 20, 11) :
    ints_set(s, 11, ints_get(s, 11, 0) + 1)
  ) :
  st == 10 ? (
    c == 35 ? ints_set(ints_set(s, 14, i + 1), 20, 11) :
    ints_set(s, 13, ints_get(s, 13, 0) + 1)
  ) :
  ints_set(s, 15, ints_get(s, 15, 0) + 1);

/// [url uri] std url apply port. Params: (s, st, dp). Returns: ints (fail-closed on invalid input).
fn std_url_apply_port(s:ints, st:int, dp:int) -> ints =
  st == 8 ? ints_set(ints_set(ints_set(s, 6, ints_get(s, 22, 0)), 7, 1), 0, 1) :
  ints_get(s, 7, 0) == 0 ? ints_set(ints_set(s, 6, dp), 0, 1) :
  ints_set(s, 0, 1);

/// [url uri] std url finalize. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_url_finalize(s:ints, off:int, len:int) -> ints =
  let st = ints_get(s, 20, 0) in
  ints_get(s, 21, 0) != 0 ? std_url_fail(s, 8, len) :
  (st == 0 || st == 1) ? std_url_fail(s, 4, len) :
  (st == 2 || st == 3) ? std_url_fail(s, 4, len) :
  (st == 4 || st == 6) ? std_url_fail(s, 6, len) :
  st == 12 ? std_url_fail(s, 7, len) :
  (st == 8 && (ints_get(s, 23, 0) <= 0 || std_url_is_port_valid(ints_get(s, 22, 0)) != 1)) ?
    std_url_fail(s, 7, len) :
  let sk = std_url_scheme_kind(s, off, ints_get(s, 3, 0)) in
  let dp = sk == 2 || sk == 4 ? 443 : (sk == 1 || sk == 3 ? 80 : 0) in
  std_url_apply_port(ints_set(s, 16, sk), st, dp);

/// [url uri] std url dfa r8. Params: (s, base, off, len). Returns: ints (8-step unrolled early-exit).
fn std_url_dfa_r8(s:ints, base:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let s1 = base < len ? std_url_dfa_step(s, base, off, len) : s in ints_get(s1, 1, 0) != 0 ? s1 :
  let s2 = base + 1 < len ? std_url_dfa_step(s1, base + 1, off, len) : s1 in ints_get(s2, 1, 0) != 0 ? s2 :
  let s3 = base + 2 < len ? std_url_dfa_step(s2, base + 2, off, len) : s2 in ints_get(s3, 1, 0) != 0 ? s3 :
  let s4 = base + 3 < len ? std_url_dfa_step(s3, base + 3, off, len) : s3 in ints_get(s4, 1, 0) != 0 ? s4 :
  let s5 = base + 4 < len ? std_url_dfa_step(s4, base + 4, off, len) : s4 in ints_get(s5, 1, 0) != 0 ? s5 :
  let s6 = base + 5 < len ? std_url_dfa_step(s5, base + 5, off, len) : s5 in ints_get(s6, 1, 0) != 0 ? s6 :
  let s7 = base + 6 < len ? std_url_dfa_step(s6, base + 6, off, len) : s6 in ints_get(s7, 1, 0) != 0 ? s7 :
  base + 7 < len ? std_url_dfa_step(s7, base + 7, off, len) : s7;

/// [url uri] std url dfa c8. Params: (s, i, off, len). Returns: ints.
fn std_url_dfa_c8(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s : std_url_dfa_r8(s, i << 3, off, len);

/// [url uri] std url parse run. Params: (s, off, len, allow_userinfo). Returns: ints (fail-closed on invalid input).
fn std_url_parse_run(s:ints, off:int, len:int, allow_userinfo:int) -> ints =
  (ints_len(s) < 128 || off < 128 || len < 0 || off + len > ints_len(s)) ? std_url_fail(s, 10, 0) :
  (len <= 0 || len > 2048) ? std_url_fail(s, 1, len) :
  let s0 = ints_set(iterate(std_ini_zero_step, 32, s), 24, allow_userinfo) in
  let s1 = iterate(std_url_dfa_c8, (len + 7) >> 3, s0, off, len) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_url_finalize(s1, off, len);
// === end std/url.gs ===

// === begin std/url_query.gs ===
// std/url_query.gs — strict application/x-www-form-urlencoded query validator (S1-native pure GS)
// Zero heap, bounded pairs & strict %XX.

import "std/codec_base.gs"
/// [url uri] urlq hex val. Params: (c). Returns: int (negative/non-zero signals contract error).
fn urlq_hex_val(c: int) -> int = std_hex_nibble_val(c);

/// [url uri] urlq len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn urlq_len_ok(n: int) -> int =
  (n >= 0 && n <= 8192) ? 1 : 0;
// === end std/url_query.gs ===

/// [url uri] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_url_max_port() -> int = 65535;
/// [url uri] Restored public zero-arg const getter (Wave 2, from 29d33589).
fn std_uri_max_len() -> int = 2048;

/// Restored Wave 8 PQC-safe std helper `std_uri_err_ok`.
fn std_uri_err_ok() -> int = 0;
/// Restored Wave 8 PQC-safe std helper `std_url_max_len`.
fn std_url_max_len() -> int = 2048;

/// Restored Wave 10 helper `urlq_is_hex` verbatim from 77328e319:std/url_query.gs.
fn urlq_is_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Restored Wave 10 helper `urlq_max_len` verbatim from 29d335895:std/url_query.gs.
fn urlq_max_len() -> int = 8192;

/// Restored Wave 10 helper `urlq_pairs_ok` verbatim from 2907418e9:std/url_query.gs.
fn urlq_pairs_ok(n: int) -> int =
  (n >= 0 && n <= 256) ? 1 : 0;
