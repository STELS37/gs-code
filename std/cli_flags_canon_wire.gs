// std/cli_flags_canon_wire.gs — Pure-GS zero-libc bounded CLI flag/option classifier and canonicalizer.
// Token classification codes:
//   0 = positional argument
//   1 = end-of-options separator ("--")
//   2 = long flag ("--name")
//   3 = long flag with inline value ("--name=value")
//   4 = short flag ("-x")
//  -1 = malformed / out-of-bounds token (e.g. empty, "-", "--=", "--bad!name", control chars)

/// Returns 1 if byte ch is ASCII lowercase letter [a-z].
fn cfc1_is_lower(ch:int) -> int =
  (ch >= 97 && ch <= 122) ? 1 : 0;

/// Returns 1 if byte ch is ASCII digit [0-9].
fn cfc1_is_digit(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : 0;

/// Returns 1 if byte ch is valid as the first character of a long flag name [a-z0-9].
fn cfc1_is_name_start(ch:int) -> int =
  (cfc1_is_lower(ch) == 1 || cfc1_is_digit(ch) == 1) ? 1 : 0;

/// Returns 1 if byte ch is valid inside a long flag name [a-z0-9_-].
fn cfc1_is_name_char(ch:int) -> int =
  (cfc1_is_lower(ch) == 1 || cfc1_is_digit(ch) == 1 || ch == 45 || ch == 95) ? 1 : 0;

/// Returns 1 if byte ch is printable ASCII (0x20..0x7E) without control characters.
fn cfc1_is_printable(ch:int) -> int =
  (ch >= 32 && ch <= 126) ? 1 : 0;

/// Scans one byte for the first '=' (61) offset; packs (found << 32) | idx.
effect(mmap)
fn cfc1_find_eq_step(st:int, idx:int, b:int, off:int) -> int =
  (st >> 32) != 0 ? st :
  (buf_byte(b, off + idx) & 255) == 61 ? ((1 << 32) | idx) : st;

/// Finds relative index of first '=' in b[off..off+len), or -1 if absent.
effect(mmap)
fn cfc1_find_eq(b:int, off:int, nlen:int) -> int =
  nlen <= 0 ? (0 - 1) :
  let st = iterate(cfc1_find_eq_step, nlen, 0, b, off) in
  (st >> 32) == 1 ? (st & 4294967295) : (0 - 1);

/// Validates one character of a long flag name at b[off + idx].
effect(mmap)
fn cfc1_name_step(ok:int, idx:int, b:int, off:int) -> int =
  ok == 0 ? 0 :
  let ch = buf_byte(b, off + idx) & 255 in
  idx == 0 ? cfc1_is_name_start(ch) : cfc1_is_name_char(ch);

/// Returns 1 if b[off..off+nlen) is a valid canonical long flag name (non-empty, starts [a-z0-9]).
effect(mmap)
fn cfc1_valid_long_name(b:int, off:int, nlen:int) -> int =
  nlen <= 0 ? 0 :
  nlen > 64 ? 0 :
  iterate(cfc1_name_step, nlen, 1, b, off);

/// Validates one byte in a token/value contains no ASCII control characters.
effect(mmap)
fn cfc1_print_step(ok:int, idx:int, b:int, off:int) -> int =
  ok == 0 ? 0 :
  cfc1_is_printable(buf_byte(b, off + idx) & 255);

/// Returns 1 if all bytes in b[off..off+nlen) are printable ASCII.
effect(mmap)
fn cfc1_all_printable(b:int, off:int, nlen:int) -> int =
  nlen < 0 ? 0 :
  nlen == 0 ? 1 :
  iterate(cfc1_print_step, nlen, 1, b, off);

/// Classifies a single CLI token at b[off..off+nlen) when after_sep (0/1) indicates post-"--" mode.
effect(mmap)
fn cfc1_classify_token(b:int, off:int, nlen:int, after_sep:int) -> int =
  off < 0 ? (0 - 1) :
  nlen <= 0 ? (0 - 1) :
  nlen > 4096 ? (0 - 1) :
  cfc1_all_printable(b, off, nlen) == 0 ? (0 - 1) :
  after_sep != 0 ? 0 :
  let c0 = buf_byte(b, off) & 255 in
  c0 != 45 ? 0 :
  nlen == 1 ? (0 - 1) :
  let c1 = buf_byte(b, off + 1) & 255 in
  c1 != 45 ? (nlen == 2 && cfc1_is_name_start(c1) == 1 ? 4 : (0 - 1)) :
  nlen == 2 ? 1 :
  let eq = cfc1_find_eq(b, off + 2, nlen - 2) in
  eq == 0 ? (0 - 1) :
  eq > 0 ? (cfc1_valid_long_name(b, off + 2, eq) == 1 ? 3 : (0 - 1)) :
  (cfc1_valid_long_name(b, off + 2, nlen - 2) == 1 ? 2 : (0 - 1));

/// Returns the byte offset of the inline value in a "--flag=value" token, or -1 if invalid.
effect(mmap)
fn cfc1_inline_val_off(b:int, off:int, nlen:int) -> int =
  cfc1_classify_token(b, off, nlen, 0) != 3 ? (0 - 1) :
  let eq = cfc1_find_eq(b, off + 2, nlen - 2) in
  eq < 0 ? (0 - 1) : (off + 2 + eq + 1);

/// Returns the byte length of the flag name in a "--flag" or "--flag=value" token, or -1.
effect(mmap)
fn cfc1_long_name_len(b:int, off:int, nlen:int) -> int =
  let k = cfc1_classify_token(b, off, nlen, 0) in
  k == 2 ? (nlen - 2) :
  k == 3 ? cfc1_find_eq(b, off + 2, nlen - 2) : (0 - 1);

/// Compares one byte between b[o1+idx] and b[o2+idx].
effect(mmap)
fn cfc1_eq_step(eq:int, idx:int, b:int, o1:int, o2:int) -> int =
  eq == 0 ? 0 :
  (buf_byte(b, o1 + idx) & 255) == (buf_byte(b, o2 + idx) & 255) ? 1 : 0;

/// Returns 1 if b[o1..o1+nlen) equals b[o2..o2+nlen) byte-for-byte.
effect(mmap)
fn cfc1_bytes_eq(b:int, o1:int, o2:int, nlen:int) -> int =
  nlen < 0 ? 0 :
  nlen == 0 ? 1 :
  iterate(cfc1_eq_step, nlen, 1, b, o1, o2);

/// Copies one byte from b[src+idx] to b[dst+idx].
effect(mmap)
fn cfc1_copy_step(acc:int, idx:int, b:int, src:int, dst:int) -> int =
  let _w = buf_set_byte(b, dst + idx, buf_byte(b, src + idx) & 255) in
  acc;

/// Formats "--name=value" into b[dst..dst+cap) from name (noff,nlen) and val (voff,vlen); returns bytes written or -1.
effect(mmap)
fn cfc1_format_kv(b:int, dst:int, cap:int, noff:int, nlen:int) -> int =
  nlen <= 0 ? (0 - 1) :
  (nlen + 2) > cap ? (0 - 1) :
  cfc1_valid_long_name(b, noff, nlen) == 0 ? (0 - 1) :
  let _0 = buf_set_byte(b, dst + 0, 45) in
  let _1 = buf_set_byte(b, dst + 1, 45) in
  let _2 = iterate(cfc1_copy_step, nlen, 0, b, noff, dst + 2) in
  nlen + 2;

/// Counts one "--" separator or classifies a flag token during a bounded argv-like buffer scan.
effect(mmap)
fn cfc1_is_sep(b:int, off:int, nlen:int) -> int =
  cfc1_classify_token(b, off, nlen, 0) == 1 ? 1 : 0;

/// Returns 1 if token b[off..off+nlen) is a boolean-safe long flag with no inline value.
effect(mmap)
fn cfc1_is_bare_long(b:int, off:int, nlen:int) -> int =
  cfc1_classify_token(b, off, nlen, 0) == 2 ? 1 : 0;
