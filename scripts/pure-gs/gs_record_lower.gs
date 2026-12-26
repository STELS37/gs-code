// Pure-GS zero-libc replacement for scripts/gs-record-lower.sh awk analyzer.
// CLI: gs_record_lower.elf <0=lower|1=check> <in_file> [schema1 schema2 ...]
// Zero recursion, explicit sys_exit, deterministic.

/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w21_4eb0f8_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w21_4eb0f8_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

/// Returns 1 if byte c is ASCII whitespace including CR/LF.
fn w29_record_low_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Returns 1 if byte c is horizontal whitespace (space or tab).
fn w22_gs_record_lower_4eb0f8_is_hws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
/// Returns 1 if byte c is an ASCII letter or underscore.
fn w29_record_low_is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
/// Returns 1 if byte c is an ASCII decimal digit.
fn w29_record_low_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Returns 1 if byte c is an ASCII letter, digit, or underscore.
fn w21_4eb0f8_is_alnum(c:int) -> int = (w29_record_low_is_alpha(c) == 1 || w29_record_low_is_digit(c) == 1) ? 1 : 0;



/// Copies one byte within buffer b during a bounded intra-buffer copy.
fn w21_4eb0f8_copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = w21_4eb0f8_rd_u32(b, 44) in
  let src = w21_4eb0f8_rd_u32(b, 40) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

/// Copies len bytes within buffer b from offset src to dst.
fn w21_4eb0f8_copy_bb(b:int, dst:int, src:int, len:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 44, dst) in
  let u1 = w21_4eb0f8_wr_u32(b, 40, src) in
  iterate(w21_4eb0f8_copy_bb_step, len + (u0 + u1) * 0, 0, b);

/// Compares one byte pair in buffer b and clears match flag on mismatch.
fn w21_4eb0f8_eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = w21_4eb0f8_rd_u32(b, 40) in
  let c = w21_4eb0f8_rd_u32(b, 44) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

/// Returns 1 if slices [a, alen) and [c, clen) in buffer b are equal.
fn w21_4eb0f8_eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = w21_4eb0f8_wr_u32(b, 40, a) in
  let u1 = w21_4eb0f8_wr_u32(b, 44, c) in
  iterate(w21_4eb0f8_eq_bb_step, alen + (u0 + u1) * 0, 1, b);

/// Appends len bytes from src into the string pool in buffer b and returns offset.
fn w21_4eb0f8_pool_intern(b:int, src:int, len:int) -> int =
  let off = w21_4eb0f8_rd_u32(b, 16) in
  let base = 1048576 in
  (off + len + 4 > 2097152) ? (0 - 1) :
  let c = w21_4eb0f8_copy_bb(b, base + off, src, len) in
  let z = buf_set_byte(b, base + off + len, 0) in
  let u = w21_4eb0f8_wr_u32(b, 16, off + len + 1 + (c + z) * 0) in
  (base + off) + u * 0;

/// Extracts one decimal digit while formatting an unsigned integer.
fn w21_4eb0f8_fmt_u_step(acc:int, k:int, b:int) -> int =
  let v = w21_4eb0f8_rd_u32(b, 88) in
  v == 0 ? acc :
  let d = v % 10 in
  let w0 = buf_set_byte(b, 2048 + acc, 48 + d) in
  let w1 = w21_4eb0f8_wr_u32(b, 88, v / 10) in
  acc + 1 + (w0 + w1) * 0;

/// Reverses one formatted digit byte into left-to-right order.
fn w21_4eb0f8_fmt_u_rev_step(acc:int, k:int, b:int) -> int =
  let n = w21_4eb0f8_rd_u32(b, 92) in
  let t = buf_byte(b, 2048 + k) in
  let w0 = buf_set_byte(b, 2048 + k, buf_byte(b, 2048 + n - 1 - k)) in
  let w1 = buf_set_byte(b, 2048 + n - 1 - k, t) in
  acc + (w0 + w1) * 0;

/// Formats unsigned integer v as decimal ASCII in buffer b and returns length.
fn w21_4eb0f8_fmt_u(b:int, v:int) -> int =
  v == 0 ? (let w = buf_set_byte(b, 2048, 48) in 1 + w * 0) :
  let u0 = w21_4eb0f8_wr_u32(b, 88, v) in
  let n = iterate(w21_4eb0f8_fmt_u_step, 20 + u0 * 0, 0, b) in
  let u1 = w21_4eb0f8_wr_u32(b, 92, n) in
  let rv = iterate(w21_4eb0f8_fmt_u_rev_step, (n / 2) + u1 * 0, 0, b) in
  n + rv * 0;

/// Appends formatted unsigned integer v to output stream dp at base.
fn dp_put_u(b:int, base:int, dp:int, v:int) -> int =
  let n = w21_4eb0f8_fmt_u(b, v) in
  let c = w21_4eb0f8_copy_bb(b, base + dp, 2048, n) in
  dp + n + c * 0;

/// Appends single byte c to output stream dp at base.
fn dp_put_b(b:int, base:int, dp:int, c:int) -> int =
  let w = buf_set_byte(b, base + dp, c) in
  dp + 1 + w * 0;

/// Appends len bytes from src to output stream dp at base.
fn dp_put_mem(b:int, base:int, dp:int, src:int, len:int) -> int =
  len <= 0 ? dp :
  let c = w21_4eb0f8_copy_bb(b, base + dp, src, len) in
  dp + len + c * 0;

// Tiny byte emitters for fixed snippets (avoids string literals outside sys_write)
/// Emits the lowered integer-array getter prefix to output stream dp.
fn dp_ints_get(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 105) in let w1 = buf_set_byte(b, base+dp+1, 110) in
  let w2 = buf_set_byte(b, base+dp+2, 116) in let w3 = buf_set_byte(b, base+dp+3, 115) in
  let w4 = buf_set_byte(b, base+dp+4, 95) in let w5 = buf_set_byte(b, base+dp+5, 103) in
  let w6 = buf_set_byte(b, base+dp+6, 101) in let w7 = buf_set_byte(b, base+dp+7, 116) in
  let w8 = buf_set_byte(b, base+dp+8, 40) in
  dp + 9 + (w0+w1+w2+w3+w4+w5+w6+w7+w8)*0;

/// Emits the lowered integer-array setter prefix to output stream dp.
fn dp_ints_set(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 105) in let w1 = buf_set_byte(b, base+dp+1, 110) in
  let w2 = buf_set_byte(b, base+dp+2, 116) in let w3 = buf_set_byte(b, base+dp+3, 115) in
  let w4 = buf_set_byte(b, base+dp+4, 95) in let w5 = buf_set_byte(b, base+dp+5, 115) in
  let w6 = buf_set_byte(b, base+dp+6, 101) in let w7 = buf_set_byte(b, base+dp+7, 116) in
  let w8 = buf_set_byte(b, base+dp+8, 40) in
  dp + 9 + (w0+w1+w2+w3+w4+w5+w6+w7+w8)*0;

/// Emits a comma-space separator to output stream dp.
fn dp_cs(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 44) in let w1 = buf_set_byte(b, base+dp+1, 32) in
  dp + 2 + (w0+w1)*0;

/// Emits a constant-zero parameter token to output stream dp.
fn dp_c0p(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 44) in let w1 = buf_set_byte(b, base+dp+1, 32) in
  let w2 = buf_set_byte(b, base+dp+2, 48) in let w3 = buf_set_byte(b, base+dp+3, 41) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a comma-space and left-parenthesis token to output stream dp.
fn dp_cs_lp(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 44) in let w1 = buf_set_byte(b, base+dp+1, 32) in
  let w2 = buf_set_byte(b, base+dp+2, 40) in
  dp + 3 + (w0+w1+w2)*0;

/// Emits a right-parenthesis and plus token to output stream dp.
fn dp_rp_plus(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 41) in let w1 = buf_set_byte(b, base+dp+1, 32) in
  let w2 = buf_set_byte(b, base+dp+2, 43) in let w3 = buf_set_byte(b, base+dp+3, 32) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a plus and left-parenthesis token to output stream dp.
fn dp_plus_lp(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 32) in let w1 = buf_set_byte(b, base+dp+1, 43) in
  let w2 = buf_set_byte(b, base+dp+2, 32) in let w3 = buf_set_byte(b, base+dp+3, 40) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a bitwise AND operator token to output stream dp.
fn dp_and(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 32) in let w1 = buf_set_byte(b, base+dp+1, 38) in
  let w2 = buf_set_byte(b, base+dp+2, 32) in
  dp + 3 + (w0+w1+w2)*0;

/// Emits a right-shift operator token to output stream dp.
fn dp_shr(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 32) in let w1 = buf_set_byte(b, base+dp+1, 62) in
  let w2 = buf_set_byte(b, base+dp+2, 62) in let w3 = buf_set_byte(b, base+dp+3, 32) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a left-shift operator token to output stream dp.
fn dp_shl(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 32) in let w1 = buf_set_byte(b, base+dp+1, 60) in
  let w2 = buf_set_byte(b, base+dp+2, 60) in let w3 = buf_set_byte(b, base+dp+3, 32) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a bitwise XOR and left-parenthesis token to output stream dp.
fn dp_xor_lp(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 32) in let w1 = buf_set_byte(b, base+dp+1, 94) in
  let w2 = buf_set_byte(b, base+dp+2, 32) in let w3 = buf_set_byte(b, base+dp+3, 40) in
  dp + 4 + (w0+w1+w2+w3)*0;

/// Emits a bitwise OR and left-parenthesis token to output stream dp.
fn dp_or_lp(b:int, base:int, dp:int) -> int =
  let w0 = buf_set_byte(b, base+dp, 41) in let w1 = buf_set_byte(b, base+dp+1, 41) in
  let w2 = buf_set_byte(b, base+dp+2, 32) in let w3 = buf_set_byte(b, base+dp+3, 124) in
  let w4 = buf_set_byte(b, base+dp+4, 32) in let w5 = buf_set_byte(b, base+dp+5, 40) in
  dp + 6 + (w0+w1+w2+w3+w4+w5)*0;

effect(write, mmap)
/// Formats and writes unsigned integer v to stdout.
fn w21_4eb0f8_wr_u(b:int, v:int) -> int =
  let n = w21_4eb0f8_fmt_u(b, v) in
  sys_write(1, b + 2048, n);

effect(write, exit_group)
/// Writes a short fatal error marker and exits with code msg_code.
fn die_simple(msg_code:int) -> int =
  let w = sys_write(2, "GS_RECORD_ERROR: ", 17) in
  let m = msg_code == 1 ? sys_write(2, "missing input file\n", 19) :
          msg_code == 2 ? sys_write(2, "duplicate record/view\n", 22) :
          msg_code == 3 ? sys_write(2, "unterminated record/view\n", 25) :
          msg_code == 4 ? sys_write(2, "malformed field\n", 16) :
          msg_code == 5 ? sys_write(2, "invalid field name\n", 19) :
          msg_code == 6 ? sys_write(2, "duplicate field\n", 16) :
          msg_code == 7 ? sys_write(2, "invalid array length\n", 21) :
          msg_code == 8 ? sys_write(2, "unsupported field type\n", 23) :
          msg_code == 9 ? sys_write(2, "invalid bitfield parent\n", 24) :
          msg_code == 10 ? sys_write(2, "invalid bit range\n", 18) :
          msg_code == 11 ? sys_write(2, "unknown record/view\n", 20) :
          msg_code == 12 ? sys_write(2, "unmatched parenthesis\n", 22) :
          msg_code == 13 ? sys_write(2, "unknown field\n", 14) :
          msg_code == 14 ? sys_write(2, "bad arg count\n", 14) :
          msg_code == 15 ? sys_write(2, "array in scalar projection\n", 27) :
          sys_write(2, "unknown projection\n", 19) in
  sys_exit(1 + (w + m) * 0);

/// Doubles accumulator value for one step of integer power-of-two calculation.
fn w22_gs_record_lower_4eb0f8_pow2_step(acc:int, k:int, d:int) -> int = acc * 2;
/// Computes 2 raised to integer exponent n via iteration.
fn pow2_i(n:int) -> int = iterate(w22_gs_record_lower_4eb0f8_pow2_step, n, 1, 0);

effect(mmap) fn trim_s_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let i = acc % 65536 in
  done == 1 ? acc :
  w29_record_low_is_ws(buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + i)) == 1 ? (i + 1) : (65536 + i);

/// Trims trailing whitespace from slice [p, l) in buffer b.
fn w22_gs_record_lower_4eb0f8_trim_s(b:int, p:int, l:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  (iterate(trim_s_step, l + u * 0, 0, b)) % 65536;

/// Advances start offset past one leading whitespace byte.
fn w21_4eb0f8_trim_l_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let l = acc % 65536 in
  (done == 1 || l == 0) ? acc :
  w29_record_low_is_ws(buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + l - 1)) == 1 ? (l - 1) : (65536 + l);

/// Trims leading whitespace from slice [p, l) in buffer b.
fn w22_gs_record_lower_4eb0f8_trim_l(b:int, p:int, l:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  (iterate(w21_4eb0f8_trim_l_step, l + u * 0, l, b)) % 65536;

/// Validates one character inside a candidate identifier slice.
fn is_ident_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  w21_4eb0f8_is_alnum(buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + 1 + k)) == 1 ? 1 : 0;

/// Returns 1 if slice [p, l) in buffer b is a valid identifier.
fn w21_4eb0f8_is_ident(b:int, p:int, l:int) -> int =
  (l <= 0 || w29_record_low_is_alpha(buf_byte(b, p)) == 0) ? 0 :
  l == 1 ? 1 :
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  iterate(is_ident_step, l - 1 + u * 0, 1, b);

/// Returns 1 if slice [p, l) matches a supported scalar field type.
fn is_scalar_type(b:int, p:int, l:int) -> int =
  l != 3 ? 0 :
  let c0 = buf_byte(b, p) in let c1 = buf_byte(b, p+1) in let c2 = buf_byte(b, p+2) in
  ((c0==105 && c1==110 && c2==116) ||
   (c0==105 && c1==51 && c2==50) ||
   (c0==105 && c1==54 && c2==52) ||
   (c0==117 && c1==51 && c2==50)) ? 1 : 0;

/// Accumulates one decimal digit in unsigned integer parsing.
fn w22_gs_record_lower_4eb0f8_parse_uint_step(acc:int, k:int, b:int) -> int =
  acc < 0 ? acc :
  let c = buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + k) in
  w29_record_low_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : (0 - 1);

/// Parses an unsigned decimal integer from slice [p, l) in buffer b.
fn parse_uint_r(b:int, p:int, l:int) -> int =
  l <= 0 ? (0 - 1) :
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  iterate(w22_gs_record_lower_4eb0f8_parse_uint_step, l + u * 0, 0, b);

/// Scans one byte toward delimiter ch inside the current slice.
fn w21_4eb0f8_find_char_step(acc:int, k:int, b:int) -> int =
  acc != 4294967295 ? acc :
  buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + k) == w21_4eb0f8_rd_u32(b, 56) ? k : acc;

/// Returns index of first occurrence of byte ch in [p, l), or -1.
fn w21_4eb0f8_find_char(b:int, p:int, l:int, ch:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 52, p) in
  let u1 = w21_4eb0f8_wr_u32(b, 56, ch) in
  let r = iterate(w21_4eb0f8_find_char_step, l + (u0 + u1) * 0, 4294967295, b) in
  r == 4294967295 ? (0 - 1) : r;

/// Scans one byte toward top-level delimiter ch tracking nesting depth.
fn find_dchar_step(acc:int, k:int, b:int) -> int =
  acc != 4294967295 ? acc :
  let p = w21_4eb0f8_rd_u32(b, 52) in
  let ch = w21_4eb0f8_rd_u32(b, 56) in
  (buf_byte(b, p + k) == ch && buf_byte(b, p + k + 1) == ch) ? k : acc;

/// Returns index of delimiter ch at nesting depth zero in [p, l), or -1.
fn find_dchar(b:int, p:int, l:int, ch:int) -> int =
  l < 2 ? (0 - 1) :
  let u0 = w21_4eb0f8_wr_u32(b, 52, p) in
  let u1 = w21_4eb0f8_wr_u32(b, 56, ch) in
  let r = iterate(find_dchar_step, l - 1 + (u0 + u1) * 0, 4294967295, b) in
  r == 4294967295 ? (0 - 1) : r;

// Record lookup
/// Compares candidate record name against record table entry i.
fn find_rec_step(acc:int, i:int, b:int) -> int =
  acc != 4294967295 ? acc :
  let re = 8192 + i * 32 in
  w21_4eb0f8_eq_bb(b, w21_4eb0f8_rd_u32(b, re), w21_4eb0f8_rd_u32(b, re + 4), w21_4eb0f8_rd_u32(b, 60), w21_4eb0f8_rd_u32(b, 64)) == 1 ? i : acc;

/// Returns record table index for name [np, nl), or -1 if absent.
fn find_rec(b:int, np:int, nl:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 60, np) in
  let u1 = w21_4eb0f8_wr_u32(b, 64, nl) in
  let r = iterate(find_rec_step, w21_4eb0f8_rd_u32(b, 4) + (u0 + u1) * 0, 4294967295, b) in
  r == 4294967295 ? (0 - 1) : r;

/// Registers a new record schema entry [np, nl) in buffer b and returns its index.
fn add_rec(b:int, np:int, nl:int) -> int =
  let rcnt = w21_4eb0f8_rd_u32(b, 4) in
  let off = w21_4eb0f8_pool_intern(b, np, nl) in
  let re = 8192 + rcnt * 32 in
  let w0 = w21_4eb0f8_wr_u32(b, re + 0, off) in
  let w1 = w21_4eb0f8_wr_u32(b, re + 4, nl) in
  let w2 = w21_4eb0f8_wr_u32(b, re + 8, 0) in
  let w3 = w21_4eb0f8_wr_u32(b, re + 12, 4294967295) in
  let w4 = w21_4eb0f8_wr_u32(b, re + 16, 4294967295) in
  let w5 = w21_4eb0f8_wr_u32(b, 4, rcnt + 1) in
  rcnt + (w0+w1+w2+w3+w4+w5) * 0;

// Field lookup in record ridx
/// Compares candidate field name against record field entry k.
fn find_fld_step(acc:int, k:int, b:int) -> int =
  let fi = acc / 65536 in
  let res = acc % 65536 in
  res != 65535 ? acc :
  fi == 65535 ? acc :
  let fe = 32768 + fi * 32 in
  w21_4eb0f8_eq_bb(b, w21_4eb0f8_rd_u32(b, fe), w21_4eb0f8_rd_u32(b, fe + 4), w21_4eb0f8_rd_u32(b, 60), w21_4eb0f8_rd_u32(b, 64)) == 1 ? (65535 * 65536 + fi) :
  let nxt = w21_4eb0f8_rd_u32(b, fe + 24) in
  (nxt == 4294967295 ? 65535 : nxt) * 65536 + 65535;

/// Returns field index for name [np, nl) in record ridx, or -1 if absent.
fn find_fld(b:int, ridx:int, np:int, nl:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 60, np) in
  let u1 = w21_4eb0f8_wr_u32(b, 64, nl) in
  let head = w21_4eb0f8_rd_u32(b, 8192 + ridx * 32 + 12) in
  head == 4294967295 ? (0 - 1) :
  let r = (iterate(find_fld_step, 4096 + (u0 + u1) * 0, head * 65536 + 65535, b)) % 65536 in
  r == 65535 ? (0 - 1) : r;

/// Registers a lowered field descriptor for record ridx with word offset and bit specs.
fn add_fld(b:int, ridx:int, np:int, nl:int, kind:int, woff:int, a1:int, a2:int) -> int =
  let fcnt = w21_4eb0f8_rd_u32(b, 8) in
  let off = w21_4eb0f8_pool_intern(b, np, nl) in
  let fe = 32768 + fcnt * 32 in
  let w0 = w21_4eb0f8_wr_u32(b, fe + 0, off) in
  let w1 = w21_4eb0f8_wr_u32(b, fe + 4, nl) in
  let w2 = w21_4eb0f8_wr_u32(b, fe + 8, kind) in
  let w3 = w21_4eb0f8_wr_u32(b, fe + 12, woff) in
  let w4 = w21_4eb0f8_wr_u32(b, fe + 16, a1) in
  let w5 = w21_4eb0f8_wr_u32(b, fe + 20, a2) in
  let w6 = w21_4eb0f8_wr_u32(b, fe + 24, 4294967295) in
  let re = 8192 + ridx * 32 in
  let tail = w21_4eb0f8_rd_u32(b, re + 16) in
  let wl = tail == 4294967295 ?
    (w21_4eb0f8_wr_u32(b, re + 12, fcnt) + w21_4eb0f8_wr_u32(b, re + 16, fcnt)) :
    (w21_4eb0f8_wr_u32(b, 32768 + tail * 32 + 24, fcnt) + w21_4eb0f8_wr_u32(b, re + 16, fcnt)) in
  let wu = w21_4eb0f8_wr_u32(b, 8, fcnt + 1) in
  fcnt + (w0+w1+w2+w3+w4+w5+w6+wl+wu) * 0;

/// Appends source line slice [lp, ll) into the lowering line table.
fn add_line(b:int, lp:int, ll:int) -> int =
  let lcnt = w21_4eb0f8_rd_u32(b, 12) in
  let off = w21_4eb0f8_pool_intern(b, lp, ll) in
  let le = 262144 + lcnt * 16 in
  let w0 = w21_4eb0f8_wr_u32(b, le + 0, off) in
  let w1 = w21_4eb0f8_wr_u32(b, le + 4, ll) in
  let w2 = w21_4eb0f8_wr_u32(b, 12, lcnt + 1) in
  (w0+w1+w2) * 0;

effect(write, exit_group, mmap)
/// Parses a single record field statement into field descriptor metadata.
fn parse_one_stmt(b:int, ridx:int, sp:int, sl:int) -> int =
  let ts = w22_gs_record_lower_4eb0f8_trim_s(b, sp, sl) in
  let p = sp + ts in
  let l = w22_gs_record_lower_4eb0f8_trim_l(b, p, sl - ts) in
  l <= 0 ? 0 :
  let col = w21_4eb0f8_find_char(b, p, l, 58) in
  col < 0 ? die_simple(4) :
  let fp = p in
  let fl = w22_gs_record_lower_4eb0f8_trim_l(b, fp, col) in
  let tr = p + col + 1 in
  let tlr = l - col - 1 in
  let tts = w22_gs_record_lower_4eb0f8_trim_s(b, tr, tlr) in
  let tp = tr + tts in
  let tl = w22_gs_record_lower_4eb0f8_trim_l(b, tp, tlr - tts) in
  w21_4eb0f8_is_ident(b, fp, fl) == 0 ? die_simple(5) :
  find_fld(b, ridx, fp, fl) >= 0 ? die_simple(6) :
  let re = 8192 + ridx * 32 in
  is_scalar_type(b, tp, tl) == 1 ? (
    let woff = w21_4eb0f8_rd_u32(b, re + 8) in
    let af = add_fld(b, ridx, fp, fl, 1, woff, 0, 0) in
    w21_4eb0f8_wr_u32(b, re + 8, woff + 1) + af * 0
  ) :
  (tl >= 6 && buf_byte(b, tp + 3) == 91 && buf_byte(b, tp + tl - 1) == 93 && is_scalar_type(b, tp, 3) == 1) ? (
    let an = parse_uint_r(b, tp + 4, tl - 5) in
    an < 1 ? die_simple(7) :
    let woff = w21_4eb0f8_rd_u32(b, re + 8) in
    let af = add_fld(b, ridx, fp, fl, 2, woff, an, 0) in
    w21_4eb0f8_wr_u32(b, re + 8, woff + an) + af * 0
  ) :
  (tl >= 9 && buf_byte(b, tp)==98 && buf_byte(b, tp+1)==105 && buf_byte(b, tp+2)==116 && buf_byte(b, tp+3)==115 && buf_byte(b, tp+4)==40 && buf_byte(b, tp+tl-1)==41) ? (
    let ip = tp + 5 in let il = tl - 6 in
    let cm = w21_4eb0f8_find_char(b, ip, il, 44) in
    cm < 0 ? die_simple(8) :
    let b1 = w22_gs_record_lower_4eb0f8_trim_s(b, ip, cm) in
    let par_p = ip + b1 in
    let par_l = w22_gs_record_lower_4eb0f8_trim_l(b, par_p, cm - b1) in
    let rr = ip + cm + 1 in let rlr = il - cm - 1 in
    let b2 = w22_gs_record_lower_4eb0f8_trim_s(b, rr, rlr) in
    let rp = rr + b2 in
    let rl = w22_gs_record_lower_4eb0f8_trim_l(b, rp, rlr - b2) in
    let dd = find_dchar(b, rp, rl, 46) in
    (dd < 0 || w21_4eb0f8_is_ident(b, par_p, par_l) == 0) ? die_simple(8) :
    let lo_l = w22_gs_record_lower_4eb0f8_trim_l(b, rp, dd) in
    let hr = rp + dd + 2 in let hlr = rl - dd - 2 in
    let b3 = w22_gs_record_lower_4eb0f8_trim_s(b, hr, hlr) in
    let hp = hr + b3 in
    let hl = w22_gs_record_lower_4eb0f8_trim_l(b, hp, hlr - b3) in
    let lo = parse_uint_r(b, rp, lo_l) in
    let hi = parse_uint_r(b, hp, hl) in
    let pf = find_fld(b, ridx, par_p, par_l) in
    (pf < 0 || w21_4eb0f8_rd_u32(b, 32768 + pf * 32 + 8) != 1) ? die_simple(9) :
    (lo < 0 || hi < lo || hi > 60) ? die_simple(10) :
    add_fld(b, ridx, fp, fl, 3, w21_4eb0f8_rd_u32(b, 32768 + pf * 32 + 12), lo, hi)
  ) : die_simple(8);

effect(write, exit_group, mmap)
/// Splits and parses one field declaration inside a record block.
fn parse_fields_step(acc:int, k:int, b:int) -> int =
  let p = w21_4eb0f8_rd_u32(b, 172) in
  let l = w21_4eb0f8_rd_u32(b, 176) in
  acc >= l ? acc :
  let sc = w21_4eb0f8_find_char(b, p + acc, l - acc, 59) in
  let sl = sc < 0 ? (l - acc) : sc in
  let ps = parse_one_stmt(b, w21_4eb0f8_rd_u32(b, 68), p + acc, sl) in
  (sc < 0 ? l : (acc + sc + 1)) + ps * 0;

effect(write, exit_group, mmap)
/// Parses all field declarations within record body slice [p, l).
fn parse_rec_fields(b:int, ridx:int, p:int, l:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 68, ridx) in
  let u1 = w21_4eb0f8_wr_u32(b, 172, p) in
  let u2 = w21_4eb0f8_wr_u32(b, 176, l) in
  iterate(parse_fields_step, 128 + (u0+u1+u2)*0, 0, b);

/// Returns keyword length if slice [p, l) begins with a record declaration.
fn rec_kw_len(b:int, p:int, l:int) -> int =
  (l >= 6 && buf_byte(b,p)==114 && buf_byte(b,p+1)==101 && buf_byte(b,p+2)==99 && buf_byte(b,p+3)==111 && buf_byte(b,p+4)==114 && buf_byte(b,p+5)==100) ? 6 :
  (l >= 4 && buf_byte(b,p)==118 && buf_byte(b,p+1)==105 && buf_byte(b,p+2)==101 && buf_byte(b,p+3)==119) ? 4 : 0;

/// Advances cursor past one horizontal whitespace byte if present.
fn skip_hws_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let i = acc % 65536 in
  done == 1 ? acc :
  w22_gs_record_lower_4eb0f8_is_hws(buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + i)) == 1 ? (i + 1) : (65536 + i);

/// Skips horizontal whitespace starting at index i in [p, l).
fn skip_hws(b:int, p:int, l:int, i:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  (iterate(skip_hws_step, (l - i) + u * 0, i, b)) % 65536;

/// Advances cursor past one alphanumeric identifier byte if present.
fn w22_gs_record_lower_4eb0f8_skip_alnum_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let i = acc % 65536 in
  done == 1 ? acc :
  w21_4eb0f8_is_alnum(buf_byte(b, w21_4eb0f8_rd_u32(b, 52) + i)) == 1 ? (i + 1) : (65536 + i);

/// Skips identifier characters starting at index i in [p, l).
fn w22_gs_record_lower_4eb0f8_skip_alnum(b:int, p:int, l:int, i:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 52, p) in
  (iterate(w22_gs_record_lower_4eb0f8_skip_alnum_step, (l - i) + u * 0, i, b)) % 65536;

effect(write, exit_group, mmap)
/// Emits the lowered record helper header comment for record [np, nl).
fn emit_lowered_hdr(b:int, np:int, nl:int) -> int =
  let tb = 5373952 in
  // "// [lowered record <name>]"
  let w0 = buf_set_byte(b, tb+0, 47) in let w1 = buf_set_byte(b, tb+1, 47) in
  let w2 = buf_set_byte(b, tb+2, 32) in let w3 = buf_set_byte(b, tb+3, 91) in
  let w4 = buf_set_byte(b, tb+4, 108) in let w5 = buf_set_byte(b, tb+5, 111) in
  let w6 = buf_set_byte(b, tb+6, 119) in let w7 = buf_set_byte(b, tb+7, 101) in
  let w8 = buf_set_byte(b, tb+8, 114) in let w9 = buf_set_byte(b, tb+9, 101) in
  let w10 = buf_set_byte(b, tb+10, 100) in let w11 = buf_set_byte(b, tb+11, 32) in
  let w12 = buf_set_byte(b, tb+12, 114) in let w13 = buf_set_byte(b, tb+13, 101) in
  let w14 = buf_set_byte(b, tb+14, 99) in let w15 = buf_set_byte(b, tb+15, 111) in
  let w16 = buf_set_byte(b, tb+16, 114) in let w17 = buf_set_byte(b, tb+17, 100) in
  let w18 = buf_set_byte(b, tb+18, 32) in
  let c = w21_4eb0f8_copy_bb(b, tb + 19, np, nl) in
  let z = buf_set_byte(b, tb + 19 + nl, 93) in
  add_line(b, tb, 20 + nl + (w0+w1+w2+w3+w4+w5+w6+w7+w8+w9+w10+w11+w12+w13+w14+w15+w16+w17+w18+c+z)*0);

effect(write, exit_group, mmap)
/// Processes one input source line while scanning record schemas.
fn parse_line_in_file(b:int, lp:int, rlen:int) -> int =
  let cmt = find_dchar(b, lp, rlen, 47) in
  let clen = cmt < 0 ? rlen : cmt in
  let ts = w22_gs_record_lower_4eb0f8_trim_s(b, lp, clen) in
  let cp = lp + ts in
  let cl = w22_gs_record_lower_4eb0f8_trim_l(b, cp, clen - ts) in
  let is_prim = w21_4eb0f8_rd_u32(b, 28) in
  w21_4eb0f8_rd_u32(b, 20) == 0 ? (
    let kwl = rec_kw_len(b, cp, cl) in
    let ok_kw = (kwl > 0 && cl > kwl && w22_gs_record_lower_4eb0f8_is_hws(buf_byte(b, cp + kwl)) == 1) ? 1 : 0 in
    ok_kw == 0 ? (is_prim == 1 ? add_line(b, lp, rlen) : 0) :
    let ns = skip_hws(b, cp, cl, kwl) in
    let ne = w22_gs_record_lower_4eb0f8_skip_alnum(b, cp, cl, ns) in
    let nl = ne - ns in
    (nl <= 0 || w29_record_low_is_alpha(buf_byte(b, cp + ns)) == 0) ? (is_prim == 1 ? add_line(b, lp, rlen) : 0) :
    let bp0 = skip_hws(b, cp, cl, ne) in
    (bp0 >= cl || buf_byte(b, cp + bp0) != 123) ? (is_prim == 1 ? add_line(b, lp, rlen) : 0) :
    let np = cp + ns in
    let ex = find_rec(b, np, nl) in
    (ex >= 0 && is_prim == 1) ? die_simple(2) :
    let ridx = add_rec(b, np, nl) in
    let bp = cp + bp0 + 1 in
    let bl = cl - bp0 - 1 in
    let br = w21_4eb0f8_find_char(b, bp, bl, 125) in
    let pf = br >= 0 ? (parse_rec_fields(b, ridx, bp, br) + w21_4eb0f8_wr_u32(b, 20, 0)) :
             (w21_4eb0f8_wr_u32(b, 20, 1) + w21_4eb0f8_wr_u32(b, 24, ridx) + (bl > 0 ? parse_rec_fields(b, ridx, bp, bl) : 0)) in
    (is_prim == 1 ? emit_lowered_hdr(b, np, nl) : 0) + pf * 0
  ) : (
    let br = w21_4eb0f8_find_char(b, cp, cl, 125) in
    let ridx = w21_4eb0f8_rd_u32(b, 24) in
    let pf = br >= 0 ?
      ((br > 0 ? parse_rec_fields(b, ridx, cp, br) : 0) + w21_4eb0f8_wr_u32(b, 20, 0)) :
      (cl > 0 ? parse_rec_fields(b, ridx, cp, cl) : 0) in
    (is_prim == 1 ? add_line(b, lp, 0) : 0) + pf * 0
  );

effect(write, exit_group, mmap)
/// Reads and splits one line from the current input file buffer.
fn w22_gs_record_lower_4eb0f8_parse_file_step(acc:int, k:int, b:int) -> int =
  let flen = w21_4eb0f8_rd_u32(b, 32) in
  let pos = w21_4eb0f8_rd_u32(b, 36) in
  pos >= flen ? acc :
  let nl = w21_4eb0f8_find_char(b, 3145728 + pos, flen - pos, 10) in
  let rlen0 = nl < 0 ? (flen - pos) : nl in
  let npos = nl < 0 ? flen : (pos + nl + 1) in
  let rlen = (rlen0 > 0 && buf_byte(b, 3145728 + pos + rlen0 - 1) == 13) ? (rlen0 - 1) : rlen0 in
  let up = w21_4eb0f8_wr_u32(b, 36, npos) in
  let pl = parse_line_in_file(b, 3145728 + pos, rlen) in
  acc + (up + pl) * 0;

effect(openat, read, write, close, exit_group, mmap)
/// Loads and parses input file fp for record schemas and rewrite lines.
fn w21_4eb0f8_parse_file(b:int, fp:int, is_prim:int) -> int =
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  fd < 0 ? die_simple(1) :
  let sz = sys_read(fd, b + 3145728, 2097150) in
  let cl = sys_close(fd) in
  sz < 0 ? die_simple(1) :
  let u0 = w21_4eb0f8_wr_u32(b, 32, sz) in
  let u1 = w21_4eb0f8_wr_u32(b, 36, 0) in
  let u2 = w21_4eb0f8_wr_u32(b, 20, 0) in
  let u3 = w21_4eb0f8_wr_u32(b, 28, is_prim) in
  let it = iterate(w22_gs_record_lower_4eb0f8_parse_file_step, 32768 + (cl+u0+u1+u2+u3)*0, 0, b) in
  w21_4eb0f8_rd_u32(b, 20) == 1 ? die_simple(3) : it * 0;

// Find matching ')' starting at '(' at cur_p + open_pos
/// Tracks parenthesis depth while searching for a matching closing parenthesis.
fn fcp_step(acc:int, k:int, b:int) -> int =
  let done = acc / 16777216 in
  done == 1 ? acc :
  let d = (acc / 65536) % 256 in
  let pos = acc % 65536 in
  let c = buf_byte(b, w21_4eb0f8_rd_u32(b, 96) + pos) in
  let nd = c == 40 ? (d + 1) : (c == 41 ? (d - 1) : d) in
  nd == 0 ? (16777216 + pos) : (nd * 65536 + pos + 1);

/// Returns offset of matching ')' for '(' at op within [base, base+l).
fn find_close_paren(b:int, base:int, l:int, op:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 96, base) in
  let r = iterate(fcp_step, (l - op) + u * 0, op, b) in
  (r / 16777216) == 1 ? (r % 65536) : (0 - 1);

// Split args into 4096+i*4 (offs) and 4224+i*4 (lens), returns argc
/// Splits one argument token at top-level comma depth.
fn sa_step(acc:int, k:int, b:int) -> int =
  let n = acc / 16777216 in
  let d = (acc / 65536) % 256 in
  let st = acc % 65536 in
  let ap = w21_4eb0f8_rd_u32(b, 132) in
  let c = buf_byte(b, ap + k) in
  (c == 40 || c == 91 || c == 123) ? (n * 16777216 + (d + 1) * 65536 + st) :
  (c == 41 || c == 93 || c == 125) ? (n * 16777216 + (d - 1) * 65536 + st) :
  (c == 44 && d == 0) ? (
    let ts = w22_gs_record_lower_4eb0f8_trim_s(b, ap + st, k - st) in
    let tl = w22_gs_record_lower_4eb0f8_trim_l(b, ap + st + ts, k - st - ts) in
    let w0 = w21_4eb0f8_wr_u32(b, 4096 + n * 4, st + ts) in
    let w1 = w21_4eb0f8_wr_u32(b, 4224 + n * 4, tl) in
    (n + 1) * 16777216 + (k + 1) + (w0+w1)*0
  ) : acc;

/// Splits call argument list [ap, al) into indexed argument slices.
fn split_args(b:int, ap:int, al:int) -> int =
  let u = w21_4eb0f8_wr_u32(b, 132, ap) in
  let r = iterate(sa_step, al + u * 0, 0, b) in
  let n = r / 16777216 in
  let st = r % 65536 in
  let ts = w22_gs_record_lower_4eb0f8_trim_s(b, ap + st, al - st) in
  let tl = w22_gs_record_lower_4eb0f8_trim_l(b, ap + st + ts, al - st - ts) in
  (tl > 0 || n > 0) ? (
    let w0 = w21_4eb0f8_wr_u32(b, 4096 + n * 4, st + ts) in
    let w1 = w21_4eb0f8_wr_u32(b, 4224 + n * 4, tl) in
    n + 1 + (w0+w1)*0
  ) : n;

// Find next Ident::Ident in cur_buf[p..cur_l]
/// Scans one token inside a record projection expression.
fn ftok_step(acc:int, k:int, b:int) -> int =
  w21_4eb0f8_rd_u32(b, 112) != 4294967295 ? acc :
  let cur_p = w21_4eb0f8_rd_u32(b, 96) in
  let cur_l = w21_4eb0f8_rd_u32(b, 84) in
  let s = acc in
  s >= cur_l ? cur_l :
  (w29_record_low_is_alpha(buf_byte(b, cur_p + s)) == 1 && (s == 0 || w21_4eb0f8_is_alnum(buf_byte(b, cur_p + s - 1)) == 0)) ? (
    let e1 = w22_gs_record_lower_4eb0f8_skip_alnum(b, cur_p, cur_l, s + 1) in
    (e1 + 2 < cur_l && buf_byte(b, cur_p + e1) == 58 && buf_byte(b, cur_p + e1 + 1) == 58 && w29_record_low_is_alpha(buf_byte(b, cur_p + e1 + 2)) == 1) ? (
      let s2 = e1 + 2 in
      let e2 = w22_gs_record_lower_4eb0f8_skip_alnum(b, cur_p, cur_l, s2 + 1) in
      let w0 = w21_4eb0f8_wr_u32(b, 112, s) in
      let w1 = w21_4eb0f8_wr_u32(b, 116, e1 - s) in
      let w2 = w21_4eb0f8_wr_u32(b, 120, s2) in
      let w3 = w21_4eb0f8_wr_u32(b, 124, e2 - s2) in
      let w4 = w21_4eb0f8_wr_u32(b, 128, e2) in
      e2 + (w0+w1+w2+w3+w4)*0
    ) : e1
  ) : (s + 1);

effect(write, exit_group, fs_ro, mmap)
/// Emits lowered arithmetic projection for a record method call expression.
fn emit_call_proj(b:int, ridx:int, mp:int, ml:int, ap:int, al:int) -> int =
  let argc = split_args(b, ap, al) in
  let nxt = w21_4eb0f8_rd_u32(b, 100) in
  let dp = w21_4eb0f8_rd_u32(b, 104) in
  let re = 8192 + ridx * 32 in
  // 1. get_<f>
  (ml > 4 && buf_byte(b,mp)==103 && buf_byte(b,mp+1)==101 && buf_byte(b,mp+2)==116 && buf_byte(b,mp+3)==95) ? (
    let fi = find_fld(b, ridx, mp+4, ml-4) in
    fi < 0 ? die_simple(13) :
    let fe = 32768 + fi * 32 in
    let kind = w21_4eb0f8_rd_u32(b, fe+8) in
    let off = w21_4eb0f8_rd_u32(b, fe+12) in
    kind == 1 ? (
      (argc != 1 && argc != 2) ? die_simple(14) :
      let d1 = dp_ints_get(b, nxt, dp) in
      let d2 = dp_put_mem(b, nxt, d1, ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)) in
      let d3 = argc == 1 ? dp_put_u(b, nxt, dp_cs(b, nxt, d2), off) :
               dp_put_u(b, nxt, dp_rp_plus(b, nxt, dp_put_mem(b, nxt, dp_cs_lp(b, nxt, d2), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off) in
      w21_4eb0f8_wr_u32(b, 104, dp_c0p(b, nxt, d3))
    ) : kind == 3 ? (
      (argc != 1 && argc != 2) ? die_simple(14) :
      let lo = w21_4eb0f8_rd_u32(b, fe+16) in
      let hi = w21_4eb0f8_rd_u32(b, fe+20) in
      let mask = pow2_i(hi - lo + 1) - 1 in
      let d0 = lo == 0 ? dp_put_b(b, nxt, dp, 40) : dp_put_b(b, nxt, dp_put_b(b, nxt, dp, 40), 40) in
      let d1 = dp_ints_get(b, nxt, d0) in
      let d2 = dp_put_mem(b, nxt, d1, ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)) in
      let d3 = argc == 1 ? dp_put_u(b, nxt, dp_cs(b, nxt, d2), off) :
               dp_put_u(b, nxt, dp_rp_plus(b, nxt, dp_put_mem(b, nxt, dp_cs_lp(b, nxt, d2), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off) in
      let d4 = dp_c0p(b, nxt, d3) in
      let d5 = lo == 0 ? d4 : dp_put_b(b, nxt, dp_put_u(b, nxt, dp_shr(b, nxt, d4), lo), 41) in
      w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, d5), mask), 41))
    ) : die_simple(15)
  ) :
  // 2. set_<f>
  (ml > 4 && buf_byte(b,mp)==115 && buf_byte(b,mp+1)==101 && buf_byte(b,mp+2)==116 && buf_byte(b,mp+3)==95) ? (
    let fi = find_fld(b, ridx, mp+4, ml-4) in
    fi < 0 ? die_simple(13) :
    let fe = 32768 + fi * 32 in
    let kind = w21_4eb0f8_rd_u32(b, fe+8) in
    let off = w21_4eb0f8_rd_u32(b, fe+12) in
    kind == 1 ? (
      (argc != 2 && argc != 3) ? die_simple(14) :
      let d1 = dp_ints_set(b, nxt, dp) in
      let d2 = dp_put_mem(b, nxt, d1, ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)) in
      let d3 = argc == 2 ?
        dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_u(b, nxt, dp_cs(b, nxt, d2), off)), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228)) :
        dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_u(b, nxt, dp_rp_plus(b, nxt, dp_put_mem(b, nxt, dp_cs_lp(b, nxt, d2), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off)), ap + w21_4eb0f8_rd_u32(b, 4104), w21_4eb0f8_rd_u32(b, 4232)) in
      w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, d3, 41))
    ) : kind == 3 ? (
      (argc != 2 && argc != 3) ? die_simple(14) :
      let lo = w21_4eb0f8_rd_u32(b, fe+16) in
      let hi = w21_4eb0f8_rd_u32(b, fe+20) in
      let mask = pow2_i(hi - lo + 1) - 1 in
      let smask = mask * pow2_i(lo) in
      let rp = ap + w21_4eb0f8_rd_u32(b, 4096) in let rl = w21_4eb0f8_rd_u32(b, 4224) in
      let vp = argc == 2 ? (ap + w21_4eb0f8_rd_u32(b, 4100)) : (ap + w21_4eb0f8_rd_u32(b, 4104)) in
      let vl = argc == 2 ? w21_4eb0f8_rd_u32(b, 4228) : w21_4eb0f8_rd_u32(b, 4232) in
      let ol = argc == 2 ? dp_put_u(b, 4352, 0, off) :
               dp_put_u(b, 4352, dp_rp_plus(b, 4352, dp_put_mem(b, 4352, dp_put_b(b, 4352, 0, 40), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off) in
      // ints_set(r, off, ((ge ^ (ge & smask)) | (((v) & mask) << lo)))
      let d1 = dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_mem(b, nxt, dp_ints_set(b, nxt, dp), rp, rl)), 4352, ol) in
      let d2 = dp_put_b(b, nxt, dp_put_b(b, nxt, dp_cs(b, nxt, d1), 40), 40) in
      let d3 = dp_c0p(b, nxt, dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_mem(b, nxt, dp_ints_get(b, nxt, d2), rp, rl)), 4352, ol)) in
      let d4 = dp_c0p(b, nxt, dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_mem(b, nxt, dp_ints_get(b, nxt, dp_xor_lp(b, nxt, d3)), rp, rl)), 4352, ol)) in
      let d5 = dp_put_u(b, nxt, dp_and(b, nxt, d4), lo == 0 ? mask : smask) in
      let d6 = dp_or_lp(b, nxt, d5) in
      let d7 = lo == 0 ?
        dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, d6, 40), vp, vl), 41)), mask), 41) :
        dp_put_b(b, nxt, dp_put_u(b, nxt, dp_shl(b, nxt, dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, dp_put_b(b, nxt, d6, 40), 40), vp, vl), 41)), mask), 41)), lo), 41) in
      w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, dp_put_b(b, nxt, d7, 41), 41))
    ) : die_simple(15)
  ) :
  // 3. extract_<bf>
  (ml > 8 && buf_byte(b,mp)==101 && buf_byte(b,mp+1)==120 && buf_byte(b,mp+2)==116 && buf_byte(b,mp+3)==114 && buf_byte(b,mp+4)==97 && buf_byte(b,mp+5)==99 && buf_byte(b,mp+6)==116 && buf_byte(b,mp+7)==95) ? (
    let fi = find_fld(b, ridx, mp+8, ml-8) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 3) ? die_simple(13) :
    argc != 1 ? die_simple(14) :
    let fe = 32768 + fi * 32 in
    let lo = w21_4eb0f8_rd_u32(b, fe+16) in let hi = w21_4eb0f8_rd_u32(b, fe+20) in
    let mask = pow2_i(hi - lo + 1) - 1 in
    let d0 = lo == 0 ? dp_put_b(b, nxt, dp_put_b(b, nxt, dp, 40), 40) : dp_put_b(b, nxt, dp_put_b(b, nxt, dp_put_b(b, nxt, dp, 40), 40), 40) in
    let d1 = dp_put_b(b, nxt, dp_put_mem(b, nxt, d0, ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)), 41) in
    let d2 = lo == 0 ? d1 : dp_put_b(b, nxt, dp_put_u(b, nxt, dp_shr(b, nxt, d1), lo), 41) in
    w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, d2), mask), 41))
  ) :
  // 4. pack_<bf>
  (ml > 5 && buf_byte(b,mp)==112 && buf_byte(b,mp+1)==97 && buf_byte(b,mp+2)==99 && buf_byte(b,mp+3)==107 && buf_byte(b,mp+4)==95) ? (
    let fi = find_fld(b, ridx, mp+5, ml-5) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 3) ? die_simple(13) :
    argc != 2 ? die_simple(14) :
    let fe = 32768 + fi * 32 in
    let lo = w21_4eb0f8_rd_u32(b, fe+16) in let hi = w21_4eb0f8_rd_u32(b, fe+20) in
    let mask = pow2_i(hi - lo + 1) - 1 in
    let smask = mask * pow2_i(lo) in
    let wp = ap + w21_4eb0f8_rd_u32(b, 4096) in let wl = w21_4eb0f8_rd_u32(b, 4224) in
    let vp = ap + w21_4eb0f8_rd_u32(b, 4100) in let vl = w21_4eb0f8_rd_u32(b, 4228) in
    let d1 = dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, dp_put_b(b, nxt, dp_put_b(b, nxt, dp, 40), 40), 40), wp, wl), 41) in
    let d2 = dp_put_u(b, nxt, dp_and(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, dp_xor_lp(b, nxt, d1), 40), wp, wl), 41)), lo == 0 ? mask : smask) in
    let d3 = dp_or_lp(b, nxt, d2) in
    let d4 = lo == 0 ?
      dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, d3, 40), vp, vl), 41)), mask), 41) :
      dp_put_b(b, nxt, dp_put_u(b, nxt, dp_shl(b, nxt, dp_put_b(b, nxt, dp_put_u(b, nxt, dp_and(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_put_b(b, nxt, dp_put_b(b, nxt, d3, 40), 40), vp, vl), 41)), mask), 41)), lo), 41) in
    w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, d4, 41))
  ) :
  // 5. <arr>_get
  (ml > 4 && buf_byte(b,mp+ml-4)==95 && buf_byte(b,mp+ml-3)==103 && buf_byte(b,mp+ml-2)==101 && buf_byte(b,mp+ml-1)==116) ? (
    let fi = find_fld(b, ridx, mp, ml-4) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 2) ? die_simple(13) :
    let off = w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 12) in
    (argc != 2 && argc != 3) ? die_simple(14) :
    let d1 = dp_put_mem(b, nxt, dp_ints_get(b, nxt, dp), ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)) in
    let d2 = argc == 2 ?
      dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_plus_lp(b, nxt, dp_put_u(b, nxt, dp_cs(b, nxt, d1), off)), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228)), 41) :
      dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_plus_lp(b, nxt, dp_put_u(b, nxt, dp_rp_plus(b, nxt, dp_put_mem(b, nxt, dp_cs_lp(b, nxt, d1), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off)), ap + w21_4eb0f8_rd_u32(b, 4104), w21_4eb0f8_rd_u32(b, 4232)), 41) in
    w21_4eb0f8_wr_u32(b, 104, dp_c0p(b, nxt, d2))
  ) :
  // 6. <arr>_set
  (ml > 4 && buf_byte(b,mp+ml-4)==95 && buf_byte(b,mp+ml-3)==115 && buf_byte(b,mp+ml-2)==101 && buf_byte(b,mp+ml-1)==116) ? (
    let fi = find_fld(b, ridx, mp, ml-4) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 2) ? die_simple(13) :
    let off = w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 12) in
    (argc != 3 && argc != 4) ? die_simple(14) :
    let d1 = dp_put_mem(b, nxt, dp_ints_set(b, nxt, dp), ap + w21_4eb0f8_rd_u32(b, 4096), w21_4eb0f8_rd_u32(b, 4224)) in
    let d2 = argc == 3 ?
      dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_plus_lp(b, nxt, dp_put_u(b, nxt, dp_cs(b, nxt, d1), off)), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228)), 41)), ap + w21_4eb0f8_rd_u32(b, 4104), w21_4eb0f8_rd_u32(b, 4232)) :
      dp_put_mem(b, nxt, dp_cs(b, nxt, dp_put_b(b, nxt, dp_put_mem(b, nxt, dp_plus_lp(b, nxt, dp_put_u(b, nxt, dp_rp_plus(b, nxt, dp_put_mem(b, nxt, dp_cs_lp(b, nxt, d1), ap + w21_4eb0f8_rd_u32(b, 4100), w21_4eb0f8_rd_u32(b, 4228))), off)), ap + w21_4eb0f8_rd_u32(b, 4104), w21_4eb0f8_rd_u32(b, 4232)), 41)), ap + w21_4eb0f8_rd_u32(b, 4108), w21_4eb0f8_rd_u32(b, 4236)) in
    w21_4eb0f8_wr_u32(b, 104, dp_put_b(b, nxt, d2, 41))
  ) : die_simple(16);

effect(write, exit_group, mmap)
/// Emits lowered constant offset projection for a record attribute expression.
fn emit_const_proj(b:int, ridx:int, mp:int, ml:int) -> int =
  let nxt = w21_4eb0f8_rd_u32(b, 100) in
  let dp = w21_4eb0f8_rd_u32(b, 104) in
  let re = 8192 + ridx * 32 in
  (ml == 5 && buf_byte(b,mp)==119 && buf_byte(b,mp+1)==111 && buf_byte(b,mp+2)==114 && buf_byte(b,mp+3)==100 && buf_byte(b,mp+4)==115) ?
    w21_4eb0f8_wr_u32(b, 104, dp_put_u(b, nxt, dp, w21_4eb0f8_rd_u32(b, re + 8))) :
  (ml > 4 && buf_byte(b,mp)==111 && buf_byte(b,mp+1)==102 && buf_byte(b,mp+2)==102 && buf_byte(b,mp+3)==95) ? (
    let fi = find_fld(b, ridx, mp+4, ml-4) in
    fi < 0 ? die_simple(13) :
    w21_4eb0f8_wr_u32(b, 104, dp_put_u(b, nxt, dp, w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 12)))
  ) :
  (ml > 4 && buf_byte(b,mp)==108 && buf_byte(b,mp+1)==101 && buf_byte(b,mp+2)==110 && buf_byte(b,mp+3)==95) ? (
    let fi = find_fld(b, ridx, mp+4, ml-4) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 2) ? die_simple(13) :
    w21_4eb0f8_wr_u32(b, 104, dp_put_u(b, nxt, dp, w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 16)))
  ) :
  (ml > 5 && buf_byte(b,mp)==109 && buf_byte(b,mp+1)==97 && buf_byte(b,mp+2)==115 && buf_byte(b,mp+3)==107 && buf_byte(b,mp+4)==95) ? (
    let fi = find_fld(b, ridx, mp+5, ml-5) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 3) ? die_simple(13) :
    let fe = 32768 + fi * 32 in
    w21_4eb0f8_wr_u32(b, 104, dp_put_u(b, nxt, dp, pow2_i(w21_4eb0f8_rd_u32(b, fe+20) - w21_4eb0f8_rd_u32(b, fe+16) + 1) - 1))
  ) :
  (ml > 6 && buf_byte(b,mp)==115 && buf_byte(b,mp+1)==104 && buf_byte(b,mp+2)==105 && buf_byte(b,mp+3)==102 && buf_byte(b,mp+4)==116 && buf_byte(b,mp+5)==95) ? (
    let fi = find_fld(b, ridx, mp+6, ml-6) in
    (fi < 0 || w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 8) != 3) ? die_simple(13) :
    w21_4eb0f8_wr_u32(b, 104, dp_put_u(b, nxt, dp, w21_4eb0f8_rd_u32(b, 32768 + fi * 32 + 16)))
  ) : die_simple(16);

effect(write, exit_group, mmap, fs_ro)
/// Scans one line for record projection calls to lower.
fn expand_scan_step(acc:int, k:int, b:int) -> int =
  let cur_p = w21_4eb0f8_rd_u32(b, 96) in
  let cur_l = w21_4eb0f8_rd_u32(b, 84) in
  let p = w21_4eb0f8_rd_u32(b, 108) in
  p >= cur_l ? acc :
  let nxt = w21_4eb0f8_rd_u32(b, 100) in
  let u_rs = w21_4eb0f8_wr_u32(b, 112, 4294967295) in
  let ft = iterate(ftok_step, cur_l - p + u_rs * 0, p, b) in
  let rs = w21_4eb0f8_rd_u32(b, 112) in
  rs == 4294967295 ? (
    let dp = w21_4eb0f8_rd_u32(b, 104) in
    let c = w21_4eb0f8_copy_bb(b, nxt + dp, cur_p + p, cur_l - p) in
    let w0 = w21_4eb0f8_wr_u32(b, 104, dp + (cur_l - p)) in
    let w1 = w21_4eb0f8_wr_u32(b, 108, cur_l) in
    acc + (ft + c + w0 + w1) * 0
  ) : (
    let dp0 = w21_4eb0f8_rd_u32(b, 104) in
    let c0 = w21_4eb0f8_copy_bb(b, nxt + dp0, cur_p + p, rs - p) in
    let dp1 = dp0 + (rs - p) in
    let wd1 = w21_4eb0f8_wr_u32(b, 104, dp1) in
    let rl = w21_4eb0f8_rd_u32(b, 116) in
    let ms = w21_4eb0f8_rd_u32(b, 120) in
    let ml = w21_4eb0f8_rd_u32(b, 124) in
    let te = w21_4eb0f8_rd_u32(b, 128) in
    let ridx = find_rec(b, cur_p + rs, rl) in
    ridx < 0 ? die_simple(11) :
    (te < cur_l && buf_byte(b, cur_p + te) == 40) ? (
      let cpos = find_close_paren(b, cur_p, cur_l, te) in
      cpos < 0 ? die_simple(12) :
      let ap = cur_p + te + 1 in
      let al = cpos - (te + 1) in
      let nested = find_dchar(b, ap, al, 58) >= 0 ? 1 : 0 in
      let ch = w21_4eb0f8_wr_u32(b, 80, 1) in
      nested == 1 ? (
        let c1 = w21_4eb0f8_copy_bb(b, nxt + dp1, cur_p + rs, te + 1 - rs) in
        let wd2 = w21_4eb0f8_wr_u32(b, 104, dp1 + (te + 1 - rs)) in
        let wp = w21_4eb0f8_wr_u32(b, 108, te + 1) in
        acc + (ft + c0 + wd1 + ch + c1 + wd2 + wp) * 0
      ) : (
        let ec = emit_call_proj(b, ridx, cur_p + ms, ml, ap, al) in
        let wp = w21_4eb0f8_wr_u32(b, 108, cpos + 1) in
        acc + (ft + c0 + wd1 + ch + ec + wp) * 0
      )
    ) : (
      let ch = w21_4eb0f8_wr_u32(b, 80, 1) in
      let ec = emit_const_proj(b, ridx, cur_p + ms, ml) in
      let wp = w21_4eb0f8_wr_u32(b, 108, te) in
      acc + (ft + c0 + wd1 + ch + ec + wp) * 0
    )
  );

effect(write, exit_group, mmap)
/// Runs one lowering rewrite pass across all buffered source lines.
fn expand_pass_step(acc:int, k:int, b:int) -> int =
  w21_4eb0f8_rd_u32(b, 80) == 0 ? acc :
  let u0 = w21_4eb0f8_wr_u32(b, 80, 0) in
  let u1 = w21_4eb0f8_wr_u32(b, 104, 0) in
  let u2 = w21_4eb0f8_wr_u32(b, 108, 0) in
  let sc = iterate(expand_scan_step, 128 + (u0+u1+u2)*0, 0, b) in
  let cur = w21_4eb0f8_rd_u32(b, 96) in
  let nxt = w21_4eb0f8_rd_u32(b, 100) in
  let nl = w21_4eb0f8_rd_u32(b, 104) in
  let u3 = w21_4eb0f8_wr_u32(b, 96, nxt) in
  let u4 = w21_4eb0f8_wr_u32(b, 100, cur) in
  let u5 = w21_4eb0f8_wr_u32(b, 84, nl) in
  acc + (sc + u3 + u4 + u5) * 0;

effect(write, exit_group, mmap)
/// Validates lowered output invariants for line index li.
fn emit_line_check_step(acc:int, li:int, b:int) -> int =
  let le = 262144 + li * 16 in
  let lp = w21_4eb0f8_rd_u32(b, le) in
  let ll = w21_4eb0f8_rd_u32(b, le + 4) in
  let cmt = find_dchar(b, lp, ll, 47) in
  let clen = cmt < 0 ? ll : cmt in
  let c0 = w21_4eb0f8_copy_bb(b, 5242880, lp, clen) in
  let u0 = w21_4eb0f8_wr_u32(b, 96, 5242880) in
  let u1 = w21_4eb0f8_wr_u32(b, 100, 5308416) in
  let u2 = w21_4eb0f8_wr_u32(b, 84, clen) in
  let u3 = w21_4eb0f8_wr_u32(b, 80, 1) in
  let ex = iterate(expand_pass_step, 16 + (c0+u0+u1+u2+u3)*0, 0, b) in
  acc + ex * 0;

effect(write, exit_group, mmap)
/// Writes lowered source line li to stdout.
fn emit_line_step(acc:int, li:int, b:int) -> int =
  let le = 262144 + li * 16 in
  let lp = w21_4eb0f8_rd_u32(b, le) in
  let ll = w21_4eb0f8_rd_u32(b, le + 4) in
  let cmt = find_dchar(b, lp, ll, 47) in
  let clen = cmt < 0 ? ll : cmt in
  let c0 = w21_4eb0f8_copy_bb(b, 5242880, lp, clen) in
  let u0 = w21_4eb0f8_wr_u32(b, 96, 5242880) in
  let u1 = w21_4eb0f8_wr_u32(b, 100, 5308416) in
  let u2 = w21_4eb0f8_wr_u32(b, 84, clen) in
  let u3 = w21_4eb0f8_wr_u32(b, 80, 1) in
  let ex = iterate(expand_pass_step, 16 + (c0+u0+u1+u2+u3)*0, 0, b) in
  let out_p = w21_4eb0f8_rd_u32(b, 96) in
  let out_l = w21_4eb0f8_rd_u32(b, 84) in
  let w1 = out_l > 0 ? sys_write(1, b + out_p, out_l) : 0 in
  let w2 = cmt >= 0 ? sys_write(1, b + lp + cmt, ll - cmt) : 0 in
  let w3 = sys_write(1, "\n", 1) in
  acc + (ex + w1 + w2 + w3) * 0;

effect(write, mmap)
/// Prints schema summary for one field entry of a record.
fn print_fld_step(acc:int, k:int, b:int) -> int =
  let fi = w21_4eb0f8_rd_u32(b, 144) in
  fi == 4294967295 ? acc :
  let fe = 32768 + fi * 32 in
  let f0 = w21_4eb0f8_rd_u32(b, 164) == 0 ? sys_write(1, ",", 1) : w21_4eb0f8_wr_u32(b, 164, 0) in
  let f1 = sys_write(1, b + w21_4eb0f8_rd_u32(b, fe), w21_4eb0f8_rd_u32(b, fe + 4)) in
  let nxt = w21_4eb0f8_rd_u32(b, fe + 24) in
  let u = w21_4eb0f8_wr_u32(b, 144, nxt) in
  acc + (f0 + f1 + u) * 0;

effect(write, mmap)
/// Prints schema summary for record table entry i.
fn print_rec_step(acc:int, i:int, b:int) -> int =
  let re = 8192 + i * 32 in
  let w0 = sys_write(1, "RECORD ", 7) in
  let w1 = sys_write(1, b + w21_4eb0f8_rd_u32(b, re), w21_4eb0f8_rd_u32(b, re + 4)) in
  let w2 = sys_write(1, " words=", 7) in
  let w3 = w21_4eb0f8_wr_u(b, w21_4eb0f8_rd_u32(b, re + 8)) in
  let w4 = sys_write(1, " fields=", 8) in
  let u0 = w21_4eb0f8_wr_u32(b, 144, w21_4eb0f8_rd_u32(b, re + 12)) in
  let u1 = w21_4eb0f8_wr_u32(b, 164, 1) in
  let pf = iterate(print_fld_step, 512 + (w0+w1+w2+w3+w4+u0+u1)*0, 0, b) in
  let w5 = sys_write(1, "\n", 1) in
  acc + (pf + w5) * 0;

effect(openat, read, write, close, exit_group, mmap)
/// Parses schema input file argument idx during lowering initialization.
fn w22_gs_record_lower_4eb0f8_parse_schemas_step(acc:int, idx:int, b:int) -> int =
  w21_4eb0f8_parse_file(b, cli_argv_ptr(3 + idx), 0) + acc;

effect(openat, read, write, close, mmap, exit_group)
/// Runs schema collection, projection lowering, and output emission for mode.
fn run_lower(ac:int, mode:int, b:int) -> int =
  let u0 = w21_4eb0f8_wr_u32(b, 0, mode) in
  let u1 = w21_4eb0f8_wr_u32(b, 4, 0) in
  let u2 = w21_4eb0f8_wr_u32(b, 8, 0) in
  let u3 = w21_4eb0f8_wr_u32(b, 12, 0) in
  let u4 = w21_4eb0f8_wr_u32(b, 16, 0) in
  let ns = ac > 3 ? iterate(w22_gs_record_lower_4eb0f8_parse_schemas_step, (ac - 3) + (u0+u1+u2+u3+u4)*0, 0, b) : 0 in
  let pm = w21_4eb0f8_parse_file(b, cli_argv_ptr(2), 1 + ns * 0) in
  let rcnt = w21_4eb0f8_rd_u32(b, 4) in
  let lcnt = w21_4eb0f8_rd_u32(b, 12) in
  let res = mode == 1 ? (
    let pr = iterate(print_rec_step, rcnt + pm * 0, 0, b) in
    let el = iterate(emit_line_check_step, lcnt + pr * 0, 0, b) in
    let w0 = sys_write(1, "GS_RECORD_CHECK=PASS records=", 29) in
    let w1 = w21_4eb0f8_wr_u(b, rcnt) in
    let w2 = sys_write(1, "\n", 1) in
    el + w0 + w1 + w2
  ) : (
    iterate(emit_line_step, lcnt + pm * 0, 0, b)
  ) in
  sys_exit(0 + res * 0);

effect(openat, read, write, close, mmap, exit_group)
/// Entrypoint dispatching record schema inspection and lowering over CLI args.
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 3 ? sys_exit(2) :
  let mp = cli_argv_ptr(1) in
  let mode = buf_byte(mp, 0) == 49 ? 1 : 0 in
  let b = sys_mmap_rw(8388608) in
  b <= 0 ? sys_exit(1) :
  run_lower(ac, mode, b);
