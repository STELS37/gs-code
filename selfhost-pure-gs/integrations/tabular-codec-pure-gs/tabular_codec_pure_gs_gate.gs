// Standalone Pure-GS Zero-Libc Tabular Analytical Formats Validator Gate:
// - RFC 4180 CSV/TSV strict parser (quotes, escaped "", embedded NL, col match, formula guard)
// - Apache Parquet PAR1 container & Thrift Compact Protocol header/struct/varint/zigzag validator
// - Apache Arrow IPC stream encapsulated message header & EOS validator
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use) per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md. All loops use `iterate` (zero recursion).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

// Error codes (fail-closed)
fn e_empty() -> int = -1;
fn e_unclosed_quote() -> int = -2;
fn e_stray_quote() -> int = -3;
fn e_col_mismatch() -> int = -4;
fn e_bad_delim() -> int = -5;
fn e_bad_cr() -> int = -6;

fn e_parq_trunc() -> int = -10;
fn e_parq_head_magic() -> int = -11;
fn e_parq_tail_magic() -> int = -12;
fn e_parq_footer_zero() -> int = -13;
fn e_parq_footer_ovf() -> int = -14;
fn e_thrift_trunc() -> int = -15;
fn e_thrift_varint_ovf() -> int = -16;
fn e_thrift_bad_type() -> int = -17;
fn e_thrift_no_stop() -> int = -18;
fn e_thrift_empty() -> int = -19;

fn e_arrow_trunc() -> int = -20;
fn e_arrow_cont() -> int = -21;
fn e_arrow_meta_neg() -> int = -22;
fn e_arrow_meta_align() -> int = -23;
fn e_arrow_meta_trunc() -> int = -24;
fn e_arrow_meta_ovf() -> int = -25;
fn e_arrow_body_align() -> int = -26;
fn e_arrow_body_trunc() -> int = -27;

// Common result helpers
fn set_ok(s:ints) -> ints = w(w(s, 4, 1), 5, 0);
fn set_err(s:ints, code:int) -> ints = w(w(s, 4, 0), 5, code);

// Gate accounting helpers
fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn g_mark(s:ints, slot:int, expected_total:int) -> ints =
  let ok = (ints_get(s, 7937, 0) == ints_get(s, 7938, 0) &&
            ints_get(s, 7938, 0) == expected_total) ? 1 : 0 in
  w(s, slot, ok);

fn c_err(s:ints, id:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

// Little-endian u32 helpers (caller verifies high bit when non-negative required)
fn rd_u32_le(s:ints, off:int) -> int =
  u8(s, off) + (u8(s, off + 1) * 256) + (u8(s, off + 2) * 65536) + (u8(s, off + 3) * 16777216);

fn wr_u32_le(s:ints, off:int, v:int) -> ints =
  let b0 = v & 255 in
  let b1 = (v >> 8) & 255 in
  let b2 = (v >> 16) & 255 in
  let b3 = (v >> 24) & 255 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn is_par1_magic(s:ints, off:int) -> int =
  (u8(s, off) == 80 && u8(s, off + 1) == 65 && u8(s, off + 2) == 82 && u8(s, off + 3) == 49) ? 1 : 0;

fn wr_par1_magic(s:ints, off:int) -> ints =
  w(w(w(w(s, off, 80), off + 1, 65), off + 2, 82), off + 3, 49);

fn is_arrow_cont(s:ints, off:int) -> int =
  (u8(s, off) == 255 && u8(s, off + 1) == 255 && u8(s, off + 2) == 255 && u8(s, off + 3) == 255) ? 1 : 0;

fn wr_arrow_cont(s:ints, off:int) -> ints =
  w(w(w(w(s, off, 255), off + 1, 255), off + 2, 255), off + 3, 255);

// =========================================================================
// 1. RFC 4180 CSV/TSV Strict Parser
// State slots s[16..33]:
//   16:pos 17:end 18:delim 19:in_quote 20:field_start 21:cur_cols
//   22:expected_cols 23:rows 24:total_fields 25:quoted_fields
//   26:formula_warn 27:formula_count 28:done 29:err 30:had_content
//   31:saw_closing_quote 32:embedded_nl 33:escaped_quotes
// =========================================================================

fn is_formula_lead(c:int) -> int =
  (c == 61 || c == 43 || c == 45 || c == 64) ? 1 : 0;

fn csv_check_formula(s:ints, c:int) -> ints =
  (ints_get(s, 20, 0) == 1 && is_formula_lead(c) == 1) ?
    w(w(s, 26, 1), 27, ints_get(s, 27, 0) + 1) : s;

fn csv_finish_row_state(s:ints, next_pos:int, mark_done:int) -> ints =
  let nc = ints_get(s, 21, 0) + 1 in
  let ec = ints_get(s, 22, 0) in
  (ec != 0 && ec != nc) ? w(s, 29, e_col_mismatch()) :
  w(w(w(w(w(w(w(w(w(s,
    22, ec == 0 ? nc : ec),
    23, ints_get(s, 23, 0) + 1),
    24, ints_get(s, 24, 0) + 1),
    21, 0),
    20, 1),
    30, 0),
    31, 0),
    16, next_pos),
    28, mark_done);

fn csv_step_eof(s:ints) -> ints =
  ints_get(s, 19, 0) == 1 ? w(s, 29, e_unclosed_quote()) :
  (ints_get(s, 31, 0) == 1 ? csv_finish_row_state(s, ints_get(s, 16, 0), 1) :
  (ints_get(s, 30, 0) == 1 ? csv_finish_row_state(s, ints_get(s, 16, 0), 1) :
  (ints_get(s, 23, 0) == 0 ? w(s, 29, e_empty()) : w(s, 28, 1))));

fn csv_step_in_quote(s:ints, pos:int, end:int, c:int) -> ints =
  c == 34 ?
    ((pos + 1 < end && u8(s, pos + 1) == 34) ?
      w(w(w(s, 16, pos + 2), 33, ints_get(s, 33, 0) + 1), 20, 0) :
      w(w(w(w(s, 16, pos + 1), 19, 0), 31, 1), 20, 0)) :
  ((c == 10 || c == 13) ?
    w(w(w(s, 16, pos + 1), 32, ints_get(s, 32, 0) + 1), 20, 0) :
    w(w(csv_check_formula(s, c), 16, pos + 1), 20, 0));

fn csv_step_after_quote(s:ints, pos:int, end:int, delim:int, c:int) -> ints =
  c == delim ?
    w(w(w(w(w(w(s, 16, pos + 1), 21, ints_get(s, 21, 0) + 1), 24, ints_get(s, 24, 0) + 1), 31, 0), 20, 1), 30, 1) :
  (c == 10 ? csv_finish_row_state(s, pos + 1, 0) :
  (c == 13 ?
    ((pos + 1 < end && u8(s, pos + 1) == 10) ? csv_finish_row_state(s, pos + 2, 0) : w(s, 29, e_bad_cr())) :
    w(s, 29, e_stray_quote())));

fn csv_step_unquoted(s:ints, pos:int, end:int, delim:int, c:int) -> ints =
  c == 34 ?
    (ints_get(s, 20, 0) == 1 ?
      w(w(w(w(s, 16, pos + 1), 19, 1), 25, ints_get(s, 25, 0) + 1), 30, 1) :
      w(s, 29, e_stray_quote())) :
  (c == delim ?
    w(w(w(w(w(s, 16, pos + 1), 21, ints_get(s, 21, 0) + 1), 24, ints_get(s, 24, 0) + 1), 20, 1), 30, 1) :
  (c == 10 ? csv_finish_row_state(s, pos + 1, 0) :
  (c == 13 ?
    ((pos + 1 < end && u8(s, pos + 1) == 10) ? csv_finish_row_state(s, pos + 2, 0) : w(s, 29, e_bad_cr())) :
    w(w(w(csv_check_formula(s, c), 16, pos + 1), 20, 0), 30, 1))));

fn csv_step(s:ints, i:int) -> ints =
  (ints_get(s, 28, 0) != 0 || ints_get(s, 29, 0) != 0) ? s :
  let pos = ints_get(s, 16, 0) in
  let end = ints_get(s, 17, 0) in
  pos >= end ? csv_step_eof(s) :
  let delim = ints_get(s, 18, 0) in
  let c = u8(s, pos) in
  ints_get(s, 19, 0) == 1 ? csv_step_in_quote(s, pos, end, c) :
  (ints_get(s, 31, 0) == 1 ? csv_step_after_quote(s, pos, end, delim, c) :
    csv_step_unquoted(s, pos, end, delim, c));

fn csv_finalize(s:ints) -> ints =
  let err = ints_get(s, 29, 0) in
  err != 0 ? set_err(s, err) :
  (ints_get(s, 28, 0) == 0 ? set_err(s, e_empty()) :
    set_ok(w(w(w(w(w(w(s,
      6, ints_get(s, 23, 0)),
      7, ints_get(s, 22, 0)),
      8, ints_get(s, 26, 0)),
      9, ints_get(s, 24, 0)),
      10, ints_get(s, 27, 0)),
      11, ints_get(s, 25, 0))));

fn csv_init(s:ints, start:int, len:int, delim:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    16, start), 17, start + len), 18, delim), 19, 0),
    20, 1), 21, 0), 22, 0), 23, 0),
    24, 0), 25, 0), 26, 0), 27, 0),
    28, 0), 29, 0), 30, 0), 31, 0),
    32, 0), 33, 0);

fn csv_parse(s:ints, start:int, len:int, delim:int) -> ints =
  (delim != 44 && delim != 9) ? set_err(s, e_bad_delim()) :
  (len <= 0 ? set_err(s, e_empty()) :
    csv_finalize(iterate(csv_step, len + 2, csv_init(s, start, len, delim))));

// =========================================================================
// 2. Apache Parquet PAR1 Container & Thrift Compact Protocol Validator
// State slots s[40..51]:
//   40:t_pos 41:t_end 42:t_last_fid 43:t_fields 44:t_version 45:t_num_rows
//   46:t_err 47:t_done
//   48:v_acc 49:v_shift 50:v_pos 51:v_stat (0=run, 1=ok, <0=err)
// =========================================================================

fn zz_enc(n:int) -> int =
  n >= 0 ? (n * 2) : (((0 - n) * 2) - 1);

fn zz_dec(u:int) -> int =
  (u & 1) == 0 ? (u / 2) : (0 - ((u + 1) / 2));

fn varint_step(s:ints, i:int, end:int, max_bytes:int) -> ints =
  ints_get(s, 51, 0) != 0 ? s :
  let pos = ints_get(s, 50, 0) in
  pos >= end ? w(s, 51, e_thrift_trunc()) :
  let b = u8(s, pos) in
  let sh = ints_get(s, 49, 0) in
  let acc = ints_get(s, 48, 0) + ((b & 127) << sh) in
  (b & 128) == 0 ? w(w(w(s, 48, acc), 50, pos + 1), 51, 1) :
  (i + 1 >= max_bytes ? w(s, 51, e_thrift_varint_ovf()) :
    w(w(w(s, 48, acc), 49, sh + 7), 50, pos + 1));

fn rd_varint(s:ints, pos:int, end:int, max_bytes:int) -> ints =
  iterate(varint_step, max_bytes, w(w(w(w(s, 48, 0), 49, 0), 50, pos), 51, 0), end, max_bytes);

fn thrift_after_i_field(s:ints, fid:int) -> ints =
  let st = ints_get(s, 51, 0) in
  st != 1 ? w(s, 46, st) :
  let zval = zz_dec(ints_get(s, 48, 0)) in
  let npos = ints_get(s, 50, 0) in
  let s1 = fid == 1 ? w(s, 44, zval) : (fid == 3 ? w(s, 45, zval) : s) in
  w(w(w(s1, 40, npos), 42, fid), 43, ints_get(s1, 43, 0) + 1);

fn thrift_apply_i_field(s:ints, fid:int, vpos:int, vend:int, max_b:int) -> ints =
  thrift_after_i_field(rd_varint(s, vpos, vend, max_b), fid);

fn thrift_after_bin(s:ints, fid:int, vend:int) -> ints =
  let st = ints_get(s, 51, 0) in
  st != 1 ? w(s, 46, st) :
  let blen = ints_get(s, 48, 0) in
  let npos = ints_get(s, 50, 0) in
  (blen < 0 || npos + blen > vend) ? w(s, 46, e_thrift_trunc()) :
  w(w(w(s, 40, npos + blen), 42, fid), 43, ints_get(s, 43, 0) + 1);

fn thrift_apply_bin(s:ints, fid:int, vpos:int, vend:int) -> ints =
  thrift_after_bin(rd_varint(s, vpos, vend, 5), fid, vend);

fn thrift_after_list_ext(s:ints, fid:int) -> ints =
  let st = ints_get(s, 51, 0) in
  st != 1 ? w(s, 46, st) :
  w(w(w(s, 40, ints_get(s, 50, 0)), 42, fid), 43, ints_get(s, 43, 0) + 1);

fn thrift_apply_list(s:ints, fid:int, vpos:int, vend:int) -> ints =
  vpos >= vend ? w(s, 46, e_thrift_trunc()) :
  let lh = u8(s, vpos) in
  let sz_nib = (lh >> 4) & 15 in
  sz_nib == 15 ?
    thrift_after_list_ext(rd_varint(s, vpos + 1, vend, 5), fid) :
    w(w(w(s, 40, vpos + 1), 42, fid), 43, ints_get(s, 43, 0) + 1);

fn thrift_dispatch_val(s:ints, tid:int, fid:int, vpos:int, vend:int) -> ints =
  (tid == 1 || tid == 2) ? w(w(w(s, 40, vpos), 42, fid), 43, ints_get(s, 43, 0) + 1) :
  (tid == 3 ?
    (vpos + 1 > vend ? w(s, 46, e_thrift_trunc()) :
      w(w(w(s, 40, vpos + 1), 42, fid), 43, ints_get(s, 43, 0) + 1)) :
  (tid == 4 ? thrift_apply_i_field(s, fid, vpos, vend, 3) :
  (tid == 5 ? thrift_apply_i_field(s, fid, vpos, vend, 5) :
  (tid == 6 ? thrift_apply_i_field(s, fid, vpos, vend, 10) :
  (tid == 7 ?
    (vpos + 8 > vend ? w(s, 46, e_thrift_trunc()) :
      w(w(w(s, 40, vpos + 8), 42, fid), 43, ints_get(s, 43, 0) + 1)) :
  (tid == 8 ? thrift_apply_bin(s, fid, vpos, vend) :
  ((tid == 9 || tid == 10) ? thrift_apply_list(s, fid, vpos, vend) :
    w(s, 46, e_thrift_bad_type()))))))));

fn thrift_after_delta0(s:ints, tid:int, end:int) -> ints =
  let st = ints_get(s, 51, 0) in
  st != 1 ? w(s, 46, st) :
  thrift_dispatch_val(s, tid, zz_dec(ints_get(s, 48, 0)), ints_get(s, 50, 0), end);

fn thrift_step(s:ints, i:int) -> ints =
  (ints_get(s, 47, 0) != 0 || ints_get(s, 46, 0) != 0) ? s :
  let pos = ints_get(s, 40, 0) in
  let end = ints_get(s, 41, 0) in
  pos >= end ? w(s, 46, e_thrift_no_stop()) :
  let h = u8(s, pos) in
  h == 0 ? w(w(s, 40, pos + 1), 47, 1) :
  let tid = h & 15 in
  let delta = (h >> 4) & 15 in
  (tid == 0 || tid > 10) ? w(s, 46, e_thrift_bad_type()) :
  (delta == 0 ?
    thrift_after_delta0(rd_varint(s, pos + 1, end, 3), tid, end) :
    thrift_dispatch_val(s, tid, ints_get(s, 42, 0) + delta, pos + 1, end));

fn thrift_finalize(s:ints, footer_len:int) -> ints =
  let err = ints_get(s, 46, 0) in
  err != 0 ? set_err(s, err) :
  (ints_get(s, 47, 0) == 0 ? set_err(s, e_thrift_no_stop()) :
  (ints_get(s, 43, 0) == 0 ? set_err(s, e_thrift_empty()) :
    set_ok(w(w(w(w(s,
      6, footer_len),
      7, ints_get(s, 43, 0)),
      8, ints_get(s, 44, 0)),
      9, ints_get(s, 45, 0)))));

fn thrift_validate_footer(s:ints, fstart:int, fend:int, footer_len:int) -> ints =
  thrift_finalize(
    iterate(thrift_step, 32,
      w(w(w(w(w(w(w(w(s,
        40, fstart), 41, fend), 42, 0), 43, 0),
        44, 0), 45, 0), 46, 0), 47, 0)),
    footer_len);

fn parquet_validate(s:ints, off:int, total_len:int, max_footer:int) -> ints =
  total_len < 12 ? set_err(s, e_parq_trunc()) :
  (is_par1_magic(s, off) == 0 ? set_err(s, e_parq_head_magic()) :
  (is_par1_magic(s, off + total_len - 4) == 0 ? set_err(s, e_parq_tail_magic()) :
  let len_off = off + total_len - 8 in
  (u8(s, len_off + 3) & 128) != 0 ? set_err(s, e_parq_footer_ovf()) :
  let flen = rd_u32_le(s, len_off) in
  flen == 0 ? set_err(s, e_parq_footer_zero()) :
  ((flen > total_len - 12 || flen > max_footer) ? set_err(s, e_parq_footer_ovf()) :
    thrift_validate_footer(s, len_off - flen, len_off, flen))));

// =========================================================================
// 3. Apache Arrow IPC Stream Encapsulated Message Header Validator
// Format: [0xFFFFFFFF (4B)] [meta_len LE i32 (4B)] [metadata (meta_len B, 8B-aligned)]
// EOS marker: [0xFFFFFFFF] [0x00000000] (8 bytes total)
// =========================================================================

fn arrow_validate_msg(s:ints, off:int, avail:int, max_meta:int, body_len:int) -> ints =
  avail < 8 ? set_err(s, e_arrow_trunc()) :
  (is_arrow_cont(s, off) == 0 ? set_err(s, e_arrow_cont()) :
  (u8(s, off + 7) & 128) != 0 ? set_err(s, e_arrow_meta_neg()) :
  let mlen = rd_u32_le(s, off + 4) in
  mlen == 0 ?
    set_ok(w(w(w(w(w(s, 6, 0), 7, 0), 8, 1), 9, 8), 10, off + 8)) :
  (mlen > max_meta ? set_err(s, e_arrow_meta_ovf()) :
  ((mlen & 7) != 0 ? set_err(s, e_arrow_meta_align()) :
  (8 + mlen > avail ? set_err(s, e_arrow_meta_trunc()) :
  (body_len < 0 ? set_err(s, e_arrow_body_trunc()) :
  ((body_len & 7) != 0 ? set_err(s, e_arrow_body_align()) :
  (8 + mlen + body_len > avail ? set_err(s, e_arrow_body_trunc()) :
    set_ok(w(w(w(w(w(s,
      6, mlen),
      7, 1),
      8, 0),
      9, 8 + mlen + body_len),
      10, off + 8 + mlen + body_len)))))))));

fn arrow_walk_after(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? w(s, 56, ints_get(s, 5, 0)) :
  (ints_get(s, 8, 0) == 1 ?
    w(w(w(s, 52, ints_get(s, 10, 0)), 55, 1), 57, 1) :
    w(w(s, 52, ints_get(s, 10, 0)), 54, ints_get(s, 54, 0) + 1));

// Stream walker state s[52..57]: 52:pos 53:end 54:msgs 55:eos 56:err 57:done
fn arrow_walk_step(s:ints, i:int) -> ints =
  (ints_get(s, 57, 0) != 0 || ints_get(s, 56, 0) != 0) ? s :
  let pos = ints_get(s, 52, 0) in
  let end = ints_get(s, 53, 0) in
  pos >= end ? w(s, 57, 1) :
  arrow_walk_after(arrow_validate_msg(s, pos, end - pos, 512, 0));

fn arrow_walk_finalize(s:ints, start:int) -> ints =
  let err = ints_get(s, 56, 0) in
  err != 0 ? set_err(s, err) :
  set_ok(w(w(w(s,
    6, ints_get(s, 54, 0)),
    8, ints_get(s, 55, 0)),
    9, ints_get(s, 52, 0) - start));

fn arrow_walk_stream(s:ints, start:int, len:int) -> ints =
  arrow_walk_finalize(
    iterate(arrow_walk_step, 16,
      w(w(w(w(w(w(s, 52, start), 53, start + len), 54, 0), 55, 0), 56, 0), 57, 0)),
    start);

// =========================================================================
// Byte fixture writers (small clean helpers)
// =========================================================================
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn wr6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  w(w(wr4(s, o, a, b, c, d), o + 4, e), o + 5, f);

fn wr8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wr4(wr4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Group 1: RFC 4180 CSV/TSV Tests 1..12
fn c_t1(s:ints) -> ints =
  g_rec(s, 1, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 3 && ints_get(s, 9, 0) == 6 && ints_get(s, 8, 0) == 0) ? 1 : 0);
fn c_t2(s:ints) -> ints =
  g_rec(s, 2, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 2 && ints_get(s, 9, 0) == 4) ? 1 : 0);
fn c_t3(s:ints) -> ints =
  g_rec(s, 3, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 2 && ints_get(s, 9, 0) == 4) ? 1 : 0);
fn c_t4(s:ints) -> ints =
  g_rec(s, 4, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 2 && ints_get(s, 11, 0) == 1) ? 1 : 0);
fn c_t5(s:ints) -> ints =
  g_rec(s, 5, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 1 && ints_get(s, 7, 0) == 2 && ints_get(s, 33, 0) == 1) ? 1 : 0);
fn c_t6(s:ints) -> ints =
  g_rec(s, 6, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 2 && ints_get(s, 32, 0) == 1) ? 1 : 0);
fn c_t7(s:ints) -> ints =
  g_rec(s, 7, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 7, 0) == 3 && ints_get(s, 9, 0) == 6) ? 1 : 0);
fn c_t8(s:ints) -> ints =
  g_rec(w(s, 7944, ints_get(s, 8, 0)), 8, (ints_get(s, 4, 0) == 1 && ints_get(s, 8, 0) == 1 && ints_get(s, 10, 0) == 4 && ints_get(s, 6, 0) == 4) ? 1 : 0);
fn c_t9(s:ints) -> ints =
  g_rec(s, 9, (ints_get(s, 4, 0) == 1 && ints_get(s, 8, 0) == 1 && ints_get(s, 10, 0) == 1 && ints_get(s, 11, 0) == 1) ? 1 : 0);

fn g_csv_1_6(s:ints) -> ints =
  // T1: "a,b,c\n1,2,3\n" (12B)
  let t1 = c_t1(csv_parse(wr4(wr8(s, 1024, 97, 44, 98, 44, 99, 10, 49, 44), 1032, 50, 44, 51, 10), 1024, 12, 44)) in
  // T2: "k,v\r\nf,b\r\n" (10B)
  let t2 = c_t2(csv_parse(w(w(wr8(t1, 1024, 107, 44, 118, 13, 10, 102, 44, 98), 1032, 13), 1033, 10), 1024, 10, 44)) in
  // T3: "x,y\n1,2" (7B, no trailing NL)
  let t3 = c_t3(csv_parse(w(wr6(t2, 1024, 120, 44, 121, 10, 49, 44), 1030, 50), 1024, 7, 44)) in
  // T4: "\"a,b\",c\n1,2" (11B)
  let t4 = c_t4(csv_parse(w(w(w(wr8(t3, 1024, 34, 97, 44, 98, 34, 44, 99, 10), 1032, 49), 1033, 44), 1034, 50), 1024, 11, 44)) in
  // T5: "\"a\"\"b\",c\n" (9B)
  let t5 = c_t5(csv_parse(w(wr8(t4, 1024, 34, 97, 34, 34, 98, 34, 44, 99), 1032, 10), 1024, 9, 44)) in
  // T6: "\"a\nb\",c\n1,2" (11B)
  c_t6(csv_parse(w(w(w(wr8(t5, 1024, 34, 97, 10, 98, 34, 44, 99, 10), 1032, 49), 1033, 44), 1034, 50), 1024, 11, 44));

fn g_rec_slots(s:ints, id:int, a:int, b:int) -> ints =
  g_rec(s, id, ints_get(s, a, 0) & ints_get(s, b, 0));

fn save_ok(s:ints, slot:int, cond:int) -> ints = w(s, slot, cond);
fn chk_err_save(s:ints, slot:int, code:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);
fn chk_v_save(s:ints, slot:int, want_st:int, want_val:int, want_pos:int) -> ints =
  w(s, slot, (ints_get(s, 51, 0) == want_st && ints_get(s, 48, 0) == want_val && ints_get(s, 50, 0) == want_pos) ? 1 : 0);
fn chk_vovf_save(s:ints, slot:int, want_st:int) -> ints =
  w(s, slot, (ints_get(s, 51, 0) == want_st) ? 1 : 0);

fn g_csv_7_12(s:ints) -> ints =
  // T7: TSV "a\tb\tc\n1\t2\t3\n" (12B)
  let t7 = c_t7(csv_parse(wr4(wr8(s, 1024, 97, 9, 98, 9, 99, 10, 49, 9), 1032, 50, 9, 51, 10), 1024, 12, 9)) in
  // T8: "=A,ok\n+1,2\n-3,4\n@x,5" (21B)
  let t8 = c_t8(csv_parse(w(wr4(wr8(wr8(t7,
    1024, 61, 65, 44, 111, 107, 10, 43, 49),
    1032, 44, 50, 10, 45, 51, 44, 52, 10),
    1040, 64, 120, 44, 53), 1044, 0), 1024, 21, 44)) in
  // T9: "\"=1\",ok" (7B)
  let t9 = c_t9(csv_parse(w(wr6(t8, 1024, 34, 61, 49, 34, 44, 111), 1030, 107), 1024, 7, 44)) in
  // T10: Unclosed quote "\"ab,c\n" (6B)
  let t10 = c_err(csv_parse(wr6(t9, 1024, 34, 97, 98, 44, 99, 10), 1024, 6, 44), 10, e_unclosed_quote()) in
  // T11: Stray quote in unquoted field "a\"b,c\n" (6B) + after closing "\"a\"b,c" (6B)
  let t11a = chk_err_save(csv_parse(wr6(t10, 1024, 97, 34, 98, 44, 99, 10), 1024, 6, 44), 70, e_stray_quote()) in
  let t11b = chk_err_save(csv_parse(wr6(t11a, 1024, 34, 97, 34, 98, 44, 99), 1024, 6, 44), 71, e_stray_quote()) in
  let t11 = g_rec_slots(t11b, 11, 70, 71) in
  // T12: Column mismatch "a,b,c\n1,2\n" (10B)
  let t12 = c_err(csv_parse(w(w(wr8(t11, 1024, 97, 44, 98, 44, 99, 10, 49, 44), 1032, 50), 1033, 10), 1024, 10, 44), 12, e_col_mismatch()) in
  g_mark(t12, 7940, 12);

// Group 2: Apache Parquet PAR1 + Thrift Compact Tests 13..22
fn c_t13(s:ints) -> ints =
  g_rec(w(s, 7945, ints_get(s, 6, 0)), 13,
    (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 6 && ints_get(s, 7, 0) == 2 && ints_get(s, 8, 0) == 2 && ints_get(s, 9, 0) == 100) ? 1 : 0);

fn c_t16(s:ints) -> ints =
  g_rec(s, 16, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 7 && ints_get(s, 7, 0) == 3) ? 1 : 0);

fn g_parq_13_22(s:ints) -> ints =
  // T13: PAR1 + footer(6B: 0x15 0x04 [fid=1 I32 zz(2)=4], 0x26 0xC8 0x01 [fid=3 I64 zz(100)=200], 0x00 STOP) + len(6 LE) + PAR1 = 18B
  let p13 = wr_par1_magic(wr_u32_le(wr6(wr_par1_magic(s, 1024), 1028, 21, 4, 38, 200, 1, 0), 1034, 6), 1038) in
  let t13 = c_t13(parquet_validate(p13, 1024, 18, 256)) in
  // T14: ZigZag roundtrip
  let zz_ok = (zz_enc(0) == 0 && zz_dec(0) == 0 &&
               zz_enc(-1) == 1 && zz_dec(1) == -1 &&
               zz_enc(1) == 2 && zz_dec(2) == 1 &&
               zz_enc(-2) == 3 && zz_dec(3) == -2 &&
               zz_enc(-50) == 99 && zz_dec(99) == -50 &&
               zz_enc(300) == 600 && zz_dec(600) == 300 &&
               zz_enc(-300) == 599 && zz_dec(599) == -300) ? 1 : 0 in
  let t14 = g_rec(t13, 14, zz_ok) in
  // T15: Unsigned varint multi-byte decode (300 = 0xAC 0x02; 16384 = 0x80 0x80 0x01)
  let v1 = chk_v_save(rd_varint(w(w(t14, 2048, 172), 2049, 2), 2048, 2050, 5), 70, 1, 300, 2050) in
  let v2 = chk_v_save(rd_varint(w(w(w(v1, 2048, 128), 2049, 128), 2050, 1), 2048, 2051, 5), 71, 1, 16384, 2051) in
  let t15 = g_rec_slots(v2, 15, 70, 71) in
  // T16: PAR1 + BINARY(type 8, len 1 "o") + LIST(type 9, 0 elems) + BOOL_TRUE(type 1) + STOP (7B footer, 19B total)
  let p16 = wr_par1_magic(wr_u32_le(w(wr6(wr_par1_magic(t15, 1024), 1028, 24, 1, 111, 25, 5, 17), 1034, 0), 1035, 7), 1039) in
  let t16 = c_t16(parquet_validate(p16, 1024, 19, 256)) in
  // T17: Truncated < 12B
  let t17 = c_err(parquet_validate(t16, 1024, 8, 256), 17, e_parq_trunc()) in
  // T18: Bad head magic "PAR0"
  let t18 = c_err(parquet_validate(wr_par1_magic(wr_u32_le(wr4(t17, 1024, 80, 65, 82, 48), 1032, 4), 1036), 1024, 16, 256), 18, e_parq_head_magic()) in
  // T19: Bad tail magic "PAR2"
  let t19 = c_err(parquet_validate(wr4(wr_u32_le(wr_par1_magic(t18, 1024), 1032, 4), 1036, 80, 65, 82, 50), 1024, 16, 256), 19, e_parq_tail_magic()) in
  // T20: Zero footer length
  let t20 = c_err(parquet_validate(wr_par1_magic(wr_u32_le(wr_par1_magic(t19, 1024), 1028, 0), 1032), 1024, 12, 256), 20, e_parq_footer_zero()) in
  // T21: Oversize footer length (flen=20 > 16-12=4)
  let t21 = c_err(parquet_validate(wr_par1_magic(wr_u32_le(wr_par1_magic(t20, 1024), 1032, 20), 1036), 1024, 16, 256), 21, e_parq_footer_ovf()) in
  // T22: Thrift missing STOP byte + oversize varint (>5B)
  let r22a = chk_err_save(parquet_validate(wr_par1_magic(wr_u32_le(w(w(wr_par1_magic(t21, 1024), 1028, 21), 1029, 4), 1030, 2), 1034), 1024, 14, 256), 70, e_thrift_no_stop()) in
  let vovf = chk_vovf_save(rd_varint(wr6(r22a, 2048, 255, 255, 255, 255, 255, 1), 2048, 2054, 5), 71, e_thrift_varint_ovf()) in
  let t22 = g_rec_slots(vovf, 22, 70, 71) in
  g_mark(t22, 7941, 22);

// Group 3: Apache Arrow IPC Encapsulated Message Header Tests 23..32
fn c_t23(s:ints) -> ints =
  g_rec(s, 23, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 16 && ints_get(s, 8, 0) == 0 && ints_get(s, 9, 0) == 24) ? 1 : 0);
fn c_t24(s:ints) -> ints =
  g_rec(w(s, 7946, ints_get(s, 8, 0)), 24, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 0 && ints_get(s, 8, 0) == 1 && ints_get(s, 9, 0) == 8) ? 1 : 0);
fn c_t25(s:ints) -> ints =
  g_rec(s, 25, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 8 && ints_get(s, 9, 0) == 40) ? 1 : 0);
fn c_t26(s:ints) -> ints =
  g_rec(s, 26, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 8, 0) == 1 && ints_get(s, 9, 0) == 48) ? 1 : 0);

fn g_arrow_23_32(s:ints) -> ints =
  // T23: Valid header meta_len=16, avail=24
  let t23 = c_t23(arrow_validate_msg(wr_u32_le(wr_arrow_cont(s, 1024), 1028, 16), 1024, 24, 512, 0)) in
  // T24: Valid EOS marker 0xFFFFFFFF 0x00000000
  let t24 = c_t24(arrow_validate_msg(wr_u32_le(wr_arrow_cont(t23, 1024), 1028, 0), 1024, 8, 512, 0)) in
  // T25: Valid header meta_len=8 + aligned body_len=24, avail=40
  let t25 = c_t25(arrow_validate_msg(wr_u32_le(wr_arrow_cont(t24, 1024), 1028, 8), 1024, 40, 512, 24)) in
  // T26: Multi-message stream walk: msg1(meta=8 -> 16B) + msg2(meta=16 -> 24B) + EOS(8B) = 48B
  let st26 = wr_u32_le(wr_arrow_cont(
               wr_u32_le(wr_arrow_cont(
                 wr_u32_le(wr_arrow_cont(t25, 1024), 1028, 8),
               1040), 1044, 16),
             1064), 1068, 0) in
  let t26 = c_t26(arrow_walk_stream(st26, 1024, 48)) in
  // T27: Truncated < 8B
  let t27 = c_err(arrow_validate_msg(t26, 1024, 7, 512, 0), 27, e_arrow_trunc()) in
  // T28: Bad continuation token 0xFFFFFFFE
  let t28 = c_err(arrow_validate_msg(wr_u32_le(wr4(t27, 1024, 254, 255, 255, 255), 1028, 8), 1024, 16, 512, 0), 28, e_arrow_cont()) in
  // T29: Misaligned meta_len=10
  let t29 = c_err(arrow_validate_msg(wr_u32_le(wr_arrow_cont(t28, 1024), 1028, 10), 1024, 32, 512, 0), 29, e_arrow_meta_align()) in
  // T30: Negative/high-bit meta_len (0x80000008)
  let t30 = c_err(arrow_validate_msg(wr4(wr_arrow_cont(t29, 1024), 1028, 8, 0, 0, 128), 1024, 32, 512, 0), 30, e_arrow_meta_neg()) in
  // T31: Truncated metadata payload (meta_len=16, avail=20 < 24)
  let t31 = c_err(arrow_validate_msg(wr_u32_le(wr_arrow_cont(t30, 1024), 1028, 16), 1024, 20, 512, 0), 31, e_arrow_meta_trunc()) in
  // T32: Oversize meta_len (> max_meta=64) + misaligned body_len (5)
  let r32a = chk_err_save(arrow_validate_msg(wr_u32_le(wr_arrow_cont(t31, 1024), 1028, 128), 1024, 256, 64, 0), 70, e_arrow_meta_ovf()) in
  let r32b = chk_err_save(arrow_validate_msg(wr_u32_le(wr_arrow_cont(r32a, 1024), 1028, 8), 1024, 64, 512, 5), 71, e_arrow_body_align()) in
  let t32 = g_rec_slots(r32b, 32, 70, 71) in
  g_mark(t32, 7942, 32);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 32) ? 1 : 0 in
  w(w(s, 7947, total), 7936, ok);

fn main(s:ints) -> ints =
  g_finish(g_arrow_23_32(g_parq_13_22(g_csv_7_12(g_csv_1_6(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))))));
