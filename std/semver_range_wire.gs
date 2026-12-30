/// Pure-GS zero-libc strict W^X SemVer 2.0.0 parser, comparator, and bounded range matcher.
/// Non-recursive bounded iterate() implementation for GS release and toolchain pinning.

/// Return success status code (0).
fn svw1_ok() -> int = 0;

/// Return error code for empty version input (-1).
fn svw1_err_empty() -> int = 0 - 1;

/// Return error code for malformed version syntax (-2).
fn svw1_err_syntax() -> int = 0 - 2;

/// Return error code for disallowed leading zero in numeric identifier (-3).
fn svw1_err_leading_zero() -> int = 0 - 3;

/// Return error code for numeric component exceeding 31-bit cap (-4).
fn svw1_err_overflow() -> int = 0 - 4;

/// Return error code for invalid prerelease or build identifier (-5).
fn svw1_err_bad_ident() -> int = 0 - 5;

/// Return error code for unknown range operator (-6).
fn svw1_err_range() -> int = 0 - 6;

/// Return maximum allowed value for major, minor, or patch component (2^31 - 1).
fn svw1_max_comp() -> int = 2147483647;

/// Return byte size of a parsed SemVer 2.0.0 record (7 x i64 = 56 bytes).
fn svw1_rec_size() -> int = 56;

/// Return operator code for exact equality (=).
fn svw1_op_eq() -> int = 0;

/// Return operator code for inequality (!=).
fn svw1_op_ne() -> int = 1;

/// Return operator code for strict less-than (<).
fn svw1_op_lt() -> int = 2;

/// Return operator code for less-than-or-equal (<=).
fn svw1_op_le() -> int = 3;

/// Return operator code for strict greater-than (>).
fn svw1_op_gt() -> int = 4;

/// Return operator code for greater-than-or-equal (>=).
fn svw1_op_ge() -> int = 5;

/// Return operator code for caret compatibility range (^).
fn svw1_op_caret() -> int = 6;

/// Return operator code for tilde patch compatibility range (~).
fn svw1_op_tilde() -> int = 7;

/// Return 1 if byte b is an ASCII decimal digit ('0'..'9').
fn svw1_is_digit(b:int) -> int =
  (b >= 48 && b <= 57) ? 1 : 0;

/// Return 1 if byte b is an ASCII letter ('A'..'Z' or 'a'..'z').
fn svw1_is_alpha(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;

/// Return 1 if byte b is allowed in a SemVer 2.0.0 identifier ([0-9A-Za-z-]).
fn svw1_is_ident_char(b:int) -> int =
  (svw1_is_digit(b) == 1 || svw1_is_alpha(b) == 1 || b == 45) ? 1 : 0;

/// Write a 64-bit integer in little-endian byte order into buf at off.
effect(mmap) fn svw1_put_i64_le(buf:int, off:int, v:int) -> int =
  let a = buf_set_byte(buf, off + 0, v & 255) in
  let b = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let c = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let d = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let e = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let f = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let g = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  let h = buf_set_byte(buf, off + 7, (v >> 56) & 255) in
  (a + b + c + d + e + f + g + h) & 0;

/// Read a 64-bit integer in little-endian byte order from buf at off.
effect(mmap) fn svw1_get_i64_le(buf:int, off:int) -> int =
  (buf_byte(buf, off + 0) & 255) |
  ((buf_byte(buf, off + 1) & 255) << 8) |
  ((buf_byte(buf, off + 2) & 255) << 16) |
  ((buf_byte(buf, off + 3) & 255) << 24) |
  ((buf_byte(buf, off + 4) & 255) << 32) |
  ((buf_byte(buf, off + 5) & 255) << 40) |
  ((buf_byte(buf, off + 6) & 255) << 48) |
  ((buf_byte(buf, off + 7) & 255) << 56);

/// Read parsed major component from record buffer.
effect(mmap) fn svw1_major(rec:int) -> int = svw1_get_i64_le(rec, 0);

/// Read parsed minor component from record buffer.
effect(mmap) fn svw1_minor(rec:int) -> int = svw1_get_i64_le(rec, 8);

/// Read parsed patch component from record buffer.
effect(mmap) fn svw1_patch(rec:int) -> int = svw1_get_i64_le(rec, 16);

/// Read prerelease byte offset from record buffer (-1 if absent).
effect(mmap) fn svw1_pre_off(rec:int) -> int = svw1_get_i64_le(rec, 24);

/// Read prerelease byte length from record buffer (0 if absent).
effect(mmap) fn svw1_pre_len(rec:int) -> int = svw1_get_i64_le(rec, 32);

/// Read build metadata byte offset from record buffer (-1 if absent).
effect(mmap) fn svw1_build_off(rec:int) -> int = svw1_get_i64_le(rec, 40);

/// Read build metadata byte length from record buffer (0 if absent).
effect(mmap) fn svw1_build_len(rec:int) -> int = svw1_get_i64_le(rec, 48);

/// Store prerelease and build metadata span fields into out_rec.
effect(mmap) fn svw1_write_suffix(out_rec:int, po:int, pl:int, bo:int, bl:int) -> int =
  let z1 = svw1_put_i64_le(out_rec, 24, po) in
  let z2 = svw1_put_i64_le(out_rec, 32, pl) in
  let z3 = svw1_put_i64_le(out_rec, 40, bo) in
  let z4 = svw1_put_i64_le(out_rec, 48, bl) in
  (z1 + z2 + z3 + z4) & 0;

/// Step function finding the end of an ASCII decimal digit run; acc holds found flag in bit 62.
effect(mmap) fn svw1_scan_uint_step(acc:int, i:int, buf:int, pos:int) -> int =
  acc != (0 - 1) ? acc :
  svw1_is_digit(buf_byte(buf, pos + i) & 255) == 0 ? pos + i : (0 - 1);

/// Scan the end position of a strict unsigned decimal run starting at pos.
effect(mmap) fn svw1_scan_uint_end(buf:int, pos:int, end:int) -> int =
  pos >= end ? pos :
  let r = iterate(svw1_scan_uint_step, end - pos, 0 - 1, buf, pos) in
  r == (0 - 1) ? end : r;

/// Step function accumulating decimal digits with 31-bit overflow protection.
effect(mmap) fn svw1_accum_step(acc:int, i:int, buf:int, pos:int) -> int =
  acc < 0 ? acc :
  let d = (buf_byte(buf, pos + i) & 255) - 48 in
  acc > ((svw1_max_comp() - d) / 10) ? svw1_err_overflow() :
  acc * 10 + d;

/// Validate and parse a strict SemVer numeric component in [pos, lim).
effect(mmap) fn svw1_parse_uint_span(buf:int, pos:int, lim:int) -> int =
  lim <= pos ? svw1_err_syntax() :
  ((lim - pos) > 1 && (buf_byte(buf, pos) & 255) == 48) ? svw1_err_leading_zero() :
  iterate(svw1_accum_step, lim - pos, 0, buf, pos);

/// Step function locating the first byte matching target ch in [pos, pos+n).
effect(mmap) fn svw1_find_byte_step(acc:int, i:int, buf:int, pos:int, ch:int) -> int =
  acc != (0 - 1) ? acc :
  (buf_byte(buf, pos + i) & 255) == ch ? pos + i : (0 - 1);

/// Find the next '.' byte in [pos, end), returning end if none exists.
effect(mmap) fn svw1_find_dot(buf:int, pos:int, end:int) -> int =
  pos >= end ? end :
  let r = iterate(svw1_find_byte_step, end - pos, 0 - 1, buf, pos, 46) in
  r == (0 - 1) ? end : r;

/// Find the first '+' byte in [pos, end), returning end if none exists.
effect(mmap) fn svw1_find_plus(buf:int, pos:int, end:int) -> int =
  pos >= end ? end :
  let r = iterate(svw1_find_byte_step, end - pos, 0 - 1, buf, pos, 43) in
  r == (0 - 1) ? end : r;

/// Step function checking every byte in span is an ASCII digit.
effect(mmap) fn svw1_all_digits_step(acc:int, i:int, buf:int, pos:int) -> int =
  acc == 0 ? 0 :
  svw1_is_digit(buf_byte(buf, pos + i) & 255);

/// Return 1 if all bytes in [pos, end) are ASCII digits, else 0.
effect(mmap) fn svw1_span_all_digits(buf:int, pos:int, end:int) -> int =
  pos >= end ? 0 :
  iterate(svw1_all_digits_step, end - pos, 1, buf, pos);

/// Step function checking every byte in span is a valid SemVer identifier char.
effect(mmap) fn svw1_ident_ok_step(acc:int, i:int, buf:int, pos:int) -> int =
  acc == 0 ? 0 :
  svw1_is_ident_char(buf_byte(buf, pos + i) & 255);

/// Return 1 if all bytes in [pos, end) are valid identifier chars, else 0.
effect(mmap) fn svw1_span_ident_ok(buf:int, pos:int, end:int) -> int =
  pos >= end ? 0 :
  iterate(svw1_ident_ok_step, end - pos, 1, buf, pos);

/// Validate one dot-separated identifier [s, e); forbid_lead0=1 enforces SemVer §9.
effect(mmap) fn svw1_check_one_ident(buf:int, s:int, e:int, forbid_lead0:int) -> int =
  e <= s ? svw1_err_bad_ident() :
  svw1_span_ident_ok(buf, s, e) == 0 ? svw1_err_bad_ident() :
  (forbid_lead0 == 1 && svw1_span_all_digits(buf, s, e) == 1 && (e - s) > 1 && (buf_byte(buf, s) & 255) == 48) ? svw1_err_leading_zero() :
  svw1_ok();

/// Step function validating each dot-separated identifier in [0, lim) relative to base.
effect(mmap) fn svw1_check_list_step(acc:int, i:int, base:int, lim:int, forbid_lead0:int) -> int =
  acc < 0 ? acc :
  i < acc ? acc :
  let dot = svw1_find_dot(base, i, lim) in
  let rc = svw1_check_one_ident(base, i, dot, forbid_lead0) in
  rc != 0 ? rc : (dot + 1);

/// Validate a dot-separated identifier list in [pos, end); forbid_lead0=1 enforces §9.
effect(mmap) fn svw1_check_ident_list(buf:int, pos:int, end:int, forbid_lead0:int) -> int =
  pos >= end ? svw1_err_bad_ident() :
  (buf_byte(buf, end - 1) & 255) == 46 ? svw1_err_bad_ident() :
  let r = iterate(svw1_check_list_step, end - pos, 0, buf + pos, end - pos, forbid_lead0) in
  r < 0 ? r : svw1_ok();

/// Parse a build-metadata-only suffix starting after '+' at bpos into out_rec.
effect(mmap) fn svw1_parse_build_only(buf:int, bpos:int, end:int, out_rec:int) -> int =
  let rc = svw1_check_ident_list(buf, bpos, end, 0) in
  rc != 0 ? rc : svw1_write_suffix(out_rec, 0 - 1, 0, bpos, end - bpos);

/// Parse a prerelease and optional build suffix starting after '-' at ppos into out_rec.
effect(mmap) fn svw1_parse_pre_and_build(buf:int, ppos:int, end:int, out_rec:int) -> int =
  let plus = svw1_find_plus(buf, ppos, end) in
  let rc1 = svw1_check_ident_list(buf, ppos, plus, 1) in
  rc1 != 0 ? rc1 :
  plus == end ? svw1_write_suffix(out_rec, ppos, plus - ppos, 0 - 1, 0) :
  let rc2 = svw1_check_ident_list(buf, plus + 1, end, 0) in
  rc2 != 0 ? rc2 :
  svw1_write_suffix(out_rec, ppos, plus - ppos, plus + 1, end - (plus + 1));

/// Parse prerelease and optional build suffix starting at pos into out_rec.
effect(mmap) fn svw1_parse_suffix(buf:int, pos:int, end:int, out_rec:int) -> int =
  pos == end ? svw1_write_suffix(out_rec, 0 - 1, 0, 0 - 1, 0) :
  let b = buf_byte(buf, pos) & 255 in
  b == 43 ? svw1_parse_build_only(buf, pos + 1, end, out_rec) :
  b == 45 ? svw1_parse_pre_and_build(buf, pos + 1, end, out_rec) :
  svw1_err_syntax();

/// Parse strict SemVer 2.0.0 string in buf[off..off+len) into 56-byte record out_rec.
effect(mmap) fn svw1_parse(buf:int, off:int, len:int, out_rec:int) -> int =
  len <= 0 ? svw1_err_empty() :
  let end = off + len in
  let e1 = svw1_scan_uint_end(buf, off, end) in
  let mj = svw1_parse_uint_span(buf, off, e1) in
  mj < 0 ? mj :
  (e1 >= end || (buf_byte(buf, e1) & 255) != 46) ? svw1_err_syntax() :
  let m0 = e1 + 1 in
  let e2 = svw1_scan_uint_end(buf, m0, end) in
  let mn = svw1_parse_uint_span(buf, m0, e2) in
  mn < 0 ? mn :
  (e2 >= end || (buf_byte(buf, e2) & 255) != 46) ? svw1_err_syntax() :
  let p0 = e2 + 1 in
  let e3 = svw1_scan_uint_end(buf, p0, end) in
  let pt = svw1_parse_uint_span(buf, p0, e3) in
  pt < 0 ? pt :
  let rc = svw1_parse_suffix(buf, e3, end, out_rec) in
  rc != 0 ? rc :
  let w1 = svw1_put_i64_le(out_rec, 0, mj) in
  let w2 = svw1_put_i64_le(out_rec, 8, mn) in
  let w3 = svw1_put_i64_le(out_rec, 16, pt) in
  (w1 + w2 + w3) & 0;

/// Compare two integers returning -1, 0, or 1.
fn svw1_cmp_i64(a:int, b:int) -> int =
  a < b ? (0 - 1) : a > b ? 1 : 0;

/// Compare core (major, minor, patch) tuples of two parsed records returning -1, 0, or 1.
effect(mmap) fn svw1_cmp_core(rec_a:int, rec_b:int) -> int =
  let c1 = svw1_cmp_i64(svw1_major(rec_a), svw1_major(rec_b)) in
  c1 != 0 ? c1 :
  let c2 = svw1_cmp_i64(svw1_minor(rec_a), svw1_minor(rec_b)) in
  c2 != 0 ? c2 :
  svw1_cmp_i64(svw1_patch(rec_a), svw1_patch(rec_b));

/// Step function comparing ASCII bytes at offset i of two pre-offset pointers.
effect(mmap) fn svw1_cmp_ascii_step(acc:int, i:int, pa:int, pb:int) -> int =
  acc != 0 ? acc :
  let ca = buf_byte(pa, i) & 255 in
  let cb = buf_byte(pb, i) & 255 in
  ca < cb ? (0 - 1) : ca > cb ? 1 : 0;

/// Compare two byte spans lexicographically in ASCII order returning -1, 0, or 1.
effect(mmap) fn svw1_cmp_ascii(buf_a:int, ap:int, ae:int, buf_b:int, bp:int, be:int) -> int =
  let la = ae - ap in
  let lb = be - bp in
  let n = la < lb ? la : lb in
  let c = n > 0 ? iterate(svw1_cmp_ascii_step, n, 0, buf_a + ap, buf_b + bp) : 0 in
  c != 0 ? c : svw1_cmp_i64(la, lb);

/// Compare two numeric identifier spans by length then ASCII digits (safe for any length).
effect(mmap) fn svw1_cmp_num_span(buf_a:int, ap:int, ae:int, buf_b:int, bp:int, be:int) -> int =
  let la = ae - ap in
  let lb = be - bp in
  la != lb ? (la < lb ? (0 - 1) : 1) :
  svw1_cmp_ascii(buf_a, ap, ae, buf_b, bp, be);

/// Compare two single prerelease identifiers per SemVer 2.0.0 §11.
effect(mmap) fn svw1_cmp_ident(buf_a:int, ap:int, ae:int, buf_b:int, bp:int, be:int) -> int =
  let na = svw1_span_all_digits(buf_a, ap, ae) in
  let nb = svw1_span_all_digits(buf_b, bp, be) in
  (na == 1 && nb == 1) ? svw1_cmp_num_span(buf_a, ap, ae, buf_b, bp, be) :
  (na == 1 && nb == 0) ? (0 - 1) :
  (na == 0 && nb == 1) ? 1 :
  svw1_cmp_ascii(buf_a, ap, ae, buf_b, bp, be);

/// Find the k-th dot-separated identifier start offset within [pos, end), or end if out of range.
effect(mmap) fn svw1_nth_ident_step(acc:int, i:int, buf:int, end:int) -> int =
  acc >= end ? end :
  let dot = svw1_find_dot(buf, acc, end) in
  dot >= end ? end : dot + 1 + (i & 0);

/// Return start offset of the k-th dot-separated identifier in [pos, end), or end if absent.
effect(mmap) fn svw1_nth_ident_start(buf:int, pos:int, end:int, k:int) -> int =
  k <= 0 ? pos : iterate(svw1_nth_ident_step, k, pos, buf, end);

/// Step function comparing the i-th prerelease identifier pair using ctx=[buf_a, ao, ae, buf_b, bo, be].
effect(mmap) fn svw1_cmp_pre_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let buf_a = svw1_get_i64_le(ctx, 0) in
  let ao = svw1_get_i64_le(ctx, 8) in
  let ae = svw1_get_i64_le(ctx, 16) in
  let buf_b = svw1_get_i64_le(ctx, 24) in
  let bo = svw1_get_i64_le(ctx, 32) in
  let be = svw1_get_i64_le(ctx, 40) in
  let sa = svw1_nth_ident_start(buf_a, ao, ae, i) in
  let sb = svw1_nth_ident_start(buf_b, bo, be, i) in
  (sa >= ae && sb >= be) ? 0 :
  sa >= ae ? (0 - 1) :
  sb >= be ? 1 :
  svw1_cmp_ident(buf_a, sa, svw1_find_dot(buf_a, sa, ae), buf_b, sb, svw1_find_dot(buf_b, sb, be));

/// Compare prerelease spans using caller-supplied 48-byte scratch ctx buffer.
effect(mmap) fn svw1_cmp_pre_ctx(buf_a:int, rec_a:int, buf_b:int, rec_b:int, ctx:int) -> int =
  let ao = svw1_pre_off(rec_a) in
  let al = svw1_pre_len(rec_a) in
  let bo = svw1_pre_off(rec_b) in
  let bl = svw1_pre_len(rec_b) in
  let z0 = svw1_put_i64_le(ctx, 0, buf_a) in
  let z1 = svw1_put_i64_le(ctx, 8, ao) in
  let z2 = svw1_put_i64_le(ctx, 16, ao + al) in
  let z3 = svw1_put_i64_le(ctx, 24, buf_b) in
  let z4 = svw1_put_i64_le(ctx, 32, bo) in
  let z5 = svw1_put_i64_le(ctx, 40, bo + bl) in
  let steps = (al > bl ? al : bl) + 1 in
  iterate(svw1_cmp_pre_step, steps, (z0 + z1 + z2 + z3 + z4 + z5) & 0, ctx);

/// Compare prerelease precedence of two parsed records per SemVer 2.0.0 §11.
effect(mmap) fn svw1_cmp_pre(buf_a:int, rec_a:int, buf_b:int, rec_b:int, ctx:int) -> int =
  let al = svw1_pre_len(rec_a) in
  let bl = svw1_pre_len(rec_b) in
  (al == 0 && bl == 0) ? 0 :
  al == 0 ? 1 :
  bl == 0 ? (0 - 1) :
  svw1_cmp_pre_ctx(buf_a, rec_a, buf_b, rec_b, ctx);

/// Compare two parsed SemVer 2.0.0 records per §11 precedence (ignoring build metadata).
effect(mmap) fn svw1_cmp(buf_a:int, rec_a:int, buf_b:int, rec_b:int, ctx:int) -> int =
  let cc = svw1_cmp_core(rec_a, rec_b) in
  cc != 0 ? cc :
  svw1_cmp_pre(buf_a, rec_a, buf_b, rec_b, ctx);

/// Return 1 if candidate core is strictly below the caret upper bound of req.
effect(mmap) fn svw1_lt_caret_upper(rec_c:int, rec_r:int) -> int =
  let rmaj = svw1_major(rec_r) in
  let rmin = svw1_minor(rec_r) in
  let rpat = svw1_patch(rec_r) in
  let cmaj = svw1_major(rec_c) in
  let cmin = svw1_minor(rec_c) in
  let cpat = svw1_patch(rec_c) in
  rmaj > 0 ? (cmaj < (rmaj + 1) ? 1 : 0) :
  rmin > 0 ? ((cmaj == 0 && cmin < (rmin + 1)) ? 1 : 0) :
  ((cmaj == 0 && cmin == 0 && cpat < (rpat + 1)) ? 1 : 0);

/// Return 1 if candidate core is strictly below the tilde upper bound of req.
effect(mmap) fn svw1_lt_tilde_upper(rec_c:int, rec_r:int) -> int =
  let rmaj = svw1_major(rec_r) in
  let rmin = svw1_minor(rec_r) in
  (svw1_major(rec_c) == rmaj && svw1_minor(rec_c) < (rmin + 1)) ? 1 : 0;

/// Match candidate record against req record using operator op (0..7) and 48-byte ctx.
effect(mmap) fn svw1_match_op(op:int, buf_c:int, rec_c:int, buf_r:int, rec_r:int, ctx:int) -> int =
  let c = svw1_cmp(buf_c, rec_c, buf_r, rec_r, ctx) in
  op == svw1_op_eq() ? (c == 0 ? 1 : 0) :
  op == svw1_op_ne() ? (c != 0 ? 1 : 0) :
  op == svw1_op_lt() ? (c < 0 ? 1 : 0) :
  op == svw1_op_le() ? (c <= 0 ? 1 : 0) :
  op == svw1_op_gt() ? (c > 0 ? 1 : 0) :
  op == svw1_op_ge() ? (c >= 0 ? 1 : 0) :
  op == svw1_op_caret() ? (c >= 0 && svw1_lt_caret_upper(rec_c, rec_r) == 1 ? 1 : 0) :
  op == svw1_op_tilde() ? (c >= 0 && svw1_lt_tilde_upper(rec_c, rec_r) == 1 ? 1 : 0) :
  svw1_err_range();

/// Return 1 if candidate falls within closed-open pin window [lo, hi) using 48-byte ctx at rec_c+56.
effect(mmap) fn svw1_match_bounded(buf_c:int, rec_c:int, buf_lo:int, rec_lo:int, buf_hi:int, rec_hi:int) -> int =
  let ctx = rec_c + svw1_rec_size() in
  (svw1_cmp(buf_c, rec_c, buf_lo, rec_lo, ctx) >= 0 && svw1_cmp(buf_c, rec_c, buf_hi, rec_hi, ctx) < 0) ? 1 : 0;
