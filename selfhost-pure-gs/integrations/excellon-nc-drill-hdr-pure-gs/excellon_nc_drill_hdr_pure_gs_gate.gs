// Pure-GS zero-libc validator for Excellon NC Drill (.DRL/.XLN) ASCII header & body framing.
// Strict linear s:ints, flat iterate loops (no nested iterate), no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   65=buf_len, 66=state (0=want_m48, 1=header, 2=body, 3=done_m30), 67=err,
//   68=has_units, 69=tool_count, 70=cur_start, 71=cur_len, 72=prev_cr,
//   73=has_hit, 74=cur_tool, 75=line_count, 76=build_pos.
//   100..199: defined tools bitmap (1..99).
//   256..767: input ASCII buffer (512 bytes).
//   800..927: line table (64 entries x 2 ints: start, len).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_nz(c:int) -> int = (c >= 49 && c <= 57) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn clr_tool_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_line_step(s:ints, i:int) -> ints = w(s, 800 + i, 0);

fn reset_val_state(s:ints) -> ints =
  let s1 = iterate(clr_tool_step, 100, s) in
  let s2 = iterate(clr_line_step, 128, s1) in
  let s3 = w(w(w(w(s2, 66, 0), 67, 0), 68, 0), 69, 0) in
  w(w(w(w(w(w(s3, 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0);

fn commit_lf(s:ints, i:int, st:int, ln:int, lc:int) -> ints =
  lc >= 64 ? w(s, 67, 1)
  : w(w(w(w(w(w(s, 800 + lc * 2, st), 800 + lc * 2 + 1, ln), 75, lc + 1), 70, i + 1), 71, 0), 72, 0);

fn scan_byte_active(s:ints, i:int) -> ints =
  let c = rb(s, i) in
  let prev_cr = r(s, 72) in
  let st = r(s, 70) in
  let ln = r(s, 71) in
  let lc = r(s, 75) in
  (prev_cr == 1 && c != 10) ? w(s, 67, 1)
  : c == 13 ? w(s, 72, 1)
  : c == 10 ? commit_lf(s, i, st, ln, lc)
  : is_print(c) == 0 ? w(s, 67, 1)
  : w(w(s, 71, ln + 1), 72, 0);

fn scan_byte_step(s:ints, i:int) -> ints =
  let blen = r(s, 65) in
  let err = r(s, 67) in
  (i >= blen || err != 0) ? s : scan_byte_active(s, i);

fn finalize_last_line(s:ints) -> ints =
  let err = r(s, 67) in
  let prev_cr = r(s, 72) in
  let ln = r(s, 71) in
  let st = r(s, 70) in
  let lc = r(s, 75) in
  err != 0 ? s
  : prev_cr == 1 ? w(s, 67, 1)
  : ln > 0 ? (lc >= 64 ? w(s, 67, 1) : w(w(w(s, 800 + lc * 2, st), 800 + lc * 2 + 1, ln), 75, lc + 1))
  : s;

fn check_diam_char(c:int) -> int =
  (is_dig(c) == 1 || c == 46) ? 1 : 0;

fn check_pos_diam_body(s:ints, pos:int, rem:int) -> int =
  let c0 = rem > 0 ? rb(s, pos) : 48 in
  let c1 = rem > 1 ? rb(s, pos + 1) : 48 in
  let c2 = rem > 2 ? rb(s, pos + 2) : 48 in
  let c3 = rem > 3 ? rb(s, pos + 3) : 48 in
  let c4 = rem > 4 ? rb(s, pos + 4) : 48 in
  let c5 = rem > 5 ? rb(s, pos + 5) : 48 in
  let c6 = rem > 6 ? rb(s, pos + 6) : 48 in
  let c7 = rem > 7 ? rb(s, pos + 7) : 48 in
  let c8 = rem > 8 ? rb(s, pos + 8) : 48 in
  let c9 = rem > 9 ? rb(s, pos + 9) : 48 in
  let ok_all = check_diam_char(c0) & check_diam_char(c1) & check_diam_char(c2) &
               check_diam_char(c3) & check_diam_char(c4) & check_diam_char(c5) &
               check_diam_char(c6) & check_diam_char(c7) & check_diam_char(c8) &
               check_diam_char(c9) in
  let dots = (c0 == 46 ? 1 : 0) + (c1 == 46 ? 1 : 0) + (c2 == 46 ? 1 : 0) +
             (c3 == 46 ? 1 : 0) + (c4 == 46 ? 1 : 0) + (c5 == 46 ? 1 : 0) +
             (c6 == 46 ? 1 : 0) + (c7 == 46 ? 1 : 0) + (c8 == 46 ? 1 : 0) +
             (c9 == 46 ? 1 : 0) in
  let nzs = is_nz(c0) + is_nz(c1) + is_nz(c2) + is_nz(c3) + is_nz(c4) +
            is_nz(c5) + is_nz(c6) + is_nz(c7) + is_nz(c8) + is_nz(c9) in
  (ok_all == 1 && dots <= 1 && nzs >= 1) ? 1 : 0;

fn check_pos_diam_at(s:ints, pos:int, rem:int) -> int =
  (rem < 1 || rem > 10) ? 0 : check_pos_diam_body(s, pos, rem);

fn check_tz_lz(s:ints, pos:int, rem:int) -> int =
  rem == 0 ? 1
  : (rem == 3 && (rb(s, pos) == 44 || rb(s, pos) == 32) && (rb(s, pos + 1) == 84 || rb(s, pos + 1) == 76) && rb(s, pos + 2) == 90) ? 1
  : (rem == 2 && (rb(s, pos) == 84 || rb(s, pos) == 76) && rb(s, pos + 1) == 90) ? 1
  : 0;

fn is_metric(s:ints, st:int, ln:int) -> int =
  (ln >= 6 && rb(s, st) == 77 && rb(s, st + 1) == 69 && rb(s, st + 2) == 84 &&
   rb(s, st + 3) == 82 && rb(s, st + 4) == 73 && rb(s, st + 5) == 67 &&
   check_tz_lz(s, st + 6, ln - 6) == 1) ? 1 : 0;

fn is_inch(s:ints, st:int, ln:int) -> int =
  (ln >= 4 && rb(s, st) == 73 && rb(s, st + 1) == 78 && rb(s, st + 2) == 67 &&
   rb(s, st + 3) == 72 && check_tz_lz(s, st + 4, ln - 4) == 1) ? 1 : 0;

fn is_m48(s:ints, st:int, ln:int) -> int =
  (ln == 3 && rb(s, st) == 77 && rb(s, st + 1) == 52 && rb(s, st + 2) == 56) ? 1 : 0;

fn is_m95(s:ints, st:int, ln:int) -> int =
  (ln == 3 && rb(s, st) == 77 && rb(s, st + 1) == 57 && rb(s, st + 2) == 53) ? 1 : 0;

fn is_m30(s:ints, st:int, ln:int) -> int =
  (ln == 3 && rb(s, st) == 77 && rb(s, st + 1) == 51 && rb(s, st + 2) == 48) ? 1 : 0;

fn is_pct(s:ints, st:int, ln:int) -> int =
  (ln == 1 && rb(s, st) == 37) ? 1 : 0;

fn is_g_mode(s:ints, st:int, ln:int) -> int =
  (ln == 3 && rb(s, st) == 71 &&
   ((rb(s, st + 1) == 48 && rb(s, st + 2) == 53) ||
    (rb(s, st + 1) == 57 && (rb(s, st + 2) == 48 || rb(s, st + 2) == 49)))) ? 1 : 0;

fn parse_tool_def_1(s:ints, st:int, ln:int) -> int =
  let num = rb(s, st + 1) - 48 in
  (num >= 1 && check_pos_diam_at(s, st + 3, ln - 3) == 1) ? num : 0;

fn parse_tool_def_2(s:ints, st:int, ln:int) -> int =
  let num = (rb(s, st + 1) - 48) * 10 + (rb(s, st + 2) - 48) in
  (num >= 1 && num <= 99 && check_pos_diam_at(s, st + 4, ln - 4) == 1) ? num : 0;

fn parse_tool_def(s:ints, st:int, ln:int) -> int =
  (ln < 4 || rb(s, st) != 84 || is_dig(rb(s, st + 1)) == 0) ? 0
  : rb(s, st + 2) == 67 ? parse_tool_def_1(s, st, ln)
  : (ln >= 5 && is_dig(rb(s, st + 2)) == 1 && rb(s, st + 3) == 67) ? parse_tool_def_2(s, st, ln)
  : 0;

fn parse_tool_sel_1(s:ints, st:int) -> int =
  let num = rb(s, st + 1) - 48 in
  num >= 1 ? num : 0;

fn parse_tool_sel_2(s:ints, st:int) -> int =
  let num = (rb(s, st + 1) - 48) * 10 + (rb(s, st + 2) - 48) in
  (num >= 1 && num <= 99) ? num : 0;

fn parse_tool_sel(s:ints, st:int, ln:int) -> int =
  rb(s, st) != 84 ? 0
  : (ln == 2 && is_dig(rb(s, st + 1)) == 1) ? parse_tool_sel_1(s, st)
  : (ln == 3 && is_dig(rb(s, st + 1)) == 1 && is_dig(rb(s, st + 2)) == 1) ? parse_tool_sel_2(s, st)
  : 0;

fn is_xy_hit_body(s:ints, st:int, ln:int) -> int =
  let c1 = rb(s, st + 1) in
  let c2 = rb(s, st + 2) in
  let c3 = rb(s, st + 3) in
  let c4 = ln > 4 ? rb(s, st + 4) : 0 in
  let c5 = ln > 5 ? rb(s, st + 5) : 0 in
  let c6 = ln > 6 ? rb(s, st + 6) : 0 in
  let c7 = ln > 7 ? rb(s, st + 7) : 0 in
  let c8 = ln > 8 ? rb(s, st + 8) : 0 in
  let has_y = (c2 == 89 || c3 == 89 || c4 == 89 || c5 == 89 || c6 == 89 || c7 == 89 || c8 == 89) ? 1 : 0 in
  let ok_x = (is_dig(c1) == 1 || c1 == 45 || c1 == 43) ? 1 : 0 in
  let last_c = rb(s, st + ln - 1) in
  (has_y == 1 && ok_x == 1 && is_dig(last_c) == 1) ? 1 : 0;

fn is_xy_hit(s:ints, st:int, ln:int) -> int =
  (ln < 4 || rb(s, st) != 88) ? 0 : is_xy_hit_body(s, st, ln);

fn parse_header_tool(s:ints, st:int, ln:int) -> ints =
  let tn = parse_tool_def(s, st, ln) in
  let tc = r(s, 69) in
  (tn >= 1 && tn <= 99) ? w(w(s, 100 + tn, 1), 69, tc + 1)
  : w(s, 67, 1);

fn parse_header_line(s:ints, st:int, ln:int) -> ints =
  (is_metric(s, st, ln) == 1 || is_inch(s, st, ln) == 1) ? w(s, 68, 1)
  : (is_pct(s, st, ln) == 1 || is_m95(s, st, ln) == 1) ?
    ((r(s, 68) == 1 && r(s, 69) >= 1) ? w(s, 66, 2) : w(s, 67, 1))
  : parse_header_tool(s, st, ln);

fn parse_body_other(s:ints, st:int, ln:int) -> ints =
  let ts = parse_tool_sel(s, st, ln) in
  (ts >= 1 && ts <= 99) ? (r(s, 100 + ts) == 1 ? w(s, 74, ts) : w(s, 67, 1))
  : is_xy_hit(s, st, ln) == 1 ? (r(s, 74) >= 1 ? w(s, 73, 1) : w(s, 67, 1))
  : w(s, 67, 1);

fn parse_body_line(s:ints, st:int, ln:int) -> ints =
  is_m30(s, st, ln) == 1 ? w(s, 66, 3)
  : is_g_mode(s, st, ln) == 1 ? s
  : parse_body_other(s, st, ln);

fn parse_line_active(s:ints, st:int, ln:int) -> ints =
  let state = r(s, 66) in
  ln == 0 ? s
  : state == 0 ? (is_m48(s, st, ln) == 1 ? w(s, 66, 1) : w(s, 67, 1))
  : rb(s, st) == 59 ? s
  : state == 3 ? w(s, 67, 1)
  : state == 1 ? parse_header_line(s, st, ln)
  : parse_body_line(s, st, ln);

fn parse_line_step(s:ints, i:int) -> ints =
  let lc = r(s, 75) in
  let err = r(s, 67) in
  (i >= lc || err != 0) ? s
  : parse_line_active(s, r(s, 800 + i * 2), r(s, 800 + i * 2 + 1));

fn validate_nonempty(s:ints) -> ints =
  let s1 = reset_val_state(s) in
  let s2 = iterate(scan_byte_step, 512, s1) in
  let s3 = finalize_last_line(s2) in
  let s4 = iterate(parse_line_step, 64, s3) in
  let ok = (r(s4, 67) == 0 && r(s4, 66) == 3 && r(s4, 68) == 1 && r(s4, 69) >= 1) ? 1 : 0 in
  w(s4, 78, ok);

fn validate(s:ints) -> ints =
  r(s, 65) < 1 ? w(s, 78, 0) : validate_nonempty(s);

// --- Buffer builder helpers ---
fn clr_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn init_buf(s:ints) -> ints =
  let s1 = iterate(clr_buf_step, 512, s) in
  w(w(s1, 76, 0), 65, 0);

fn p(s:ints, c:int) -> ints =
  let pos = r(s, 76) in
  let s1 = wb(s, pos, c) in
  w(w(s1, 76, pos + 1), 65, pos + 1);

fn p_nl(s:ints) -> ints = p(s, 10);
fn p_crlf(s:ints) -> ints = p(p(s, 13), 10);
fn p_m48(s:ints) -> ints = p_nl(p(p(p(s, 77), 52), 56));
fn p_m48_crlf(s:ints) -> ints = p_crlf(p(p(p(s, 77), 52), 56));
fn p_metric(s:ints) -> ints = p_nl(p(p(p(p(p(p(s, 77), 69), 84), 82), 73), 67));
fn p_metric_tz(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(p(p(s, 77), 69), 84), 82), 73), 67), 44), 84), 90));
fn p_metric_lz(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(p(p(s, 77), 69), 84), 82), 73), 67), 44), 76), 90));
fn p_inch(s:ints) -> ints = p_nl(p(p(p(p(s, 73), 78), 67), 72));
fn p_inch_tz(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 73), 78), 67), 72), 44), 84), 90));
fn p_inch_sp_lz(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 73), 78), 67), 72), 32), 76), 90));
fn p_t01c08(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 84), 48), 49), 67), 48), 46), 56));
fn p_t02c10(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 84), 48), 50), 67), 49), 46), 48));
fn p_t1c05(s:ints) -> ints = p_nl(p(p(p(p(p(p(s, 84), 49), 67), 48), 46), 53));
fn p_t99c3(s:ints) -> ints = p_nl(p(p(p(p(p(s, 84), 57), 57), 67), 51));
fn p_pct(s:ints) -> ints = p_nl(p(s, 37));
fn p_m95(s:ints) -> ints = p_nl(p(p(p(s, 77), 57), 53));
fn p_g05(s:ints) -> ints = p_nl(p(p(p(s, 71), 48), 53));
fn p_g90(s:ints) -> ints = p_nl(p(p(p(s, 71), 57), 48));
fn p_g91(s:ints) -> ints = p_nl(p(p(p(s, 71), 57), 49));
fn p_t01(s:ints) -> ints = p_nl(p(p(p(s, 84), 48), 49));
fn p_t02(s:ints) -> ints = p_nl(p(p(p(s, 84), 48), 50));
fn p_t03(s:ints) -> ints = p_nl(p(p(p(s, 84), 48), 51));
fn p_t1(s:ints) -> ints = p_nl(p(p(s, 84), 49));
fn p_t99(s:ints) -> ints = p_nl(p(p(p(s, 84), 57), 57));
fn p_xy(s:ints) -> ints = p_nl(p(p(p(p(p(p(s, 88), 49), 48), 89), 50), 48));
fn p_xy_neg(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(p(s, 88), 45), 49), 48), 89), 43), 50), 48));
fn p_m30(s:ints) -> ints = p_nl(p(p(p(s, 77), 51), 48));
fn p_m30_no_nl(s:ints) -> ints = p(p(p(s, 77), 51), 48);
fn p_cmt(s:ints) -> ints = p_nl(p(p(p(s, 59), 79), 75));

fn base_hdr(s:ints) -> ints = p_t01c08(p_metric(p_m48(init_buf(s))));
fn base_full(s:ints) -> ints = p_m30(p_xy(p_t01(p_pct(base_hdr(s)))));

fn rec_test(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  w(s1, tid, got == expect ? 1 : 0);

fn run_pos(s:ints, tid:int) -> ints =
  tid == 0 ? rec_test(base_full(s), tid, 1)
  : tid == 1 ? rec_test(p_m30(p_xy(p_t01(p_m95(base_hdr(s))))), tid, 1)
  : tid == 2 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_inch(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 3 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric_tz(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 4 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric_lz(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 5 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_inch_tz(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 6 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_inch_sp_lz(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 7 ? rec_test(p_m30(p_xy_neg(p_t02(p_xy(p_t01(p_g90(p_g05(p_pct(p_t02c10(base_hdr(s)))))))))), tid, 1)
  : tid == 8 ? rec_test(p_m30(p_xy(p_t1(p_pct(p_t1c05(p_metric(p_m48(init_buf(s)))))))), tid, 1)
  : tid == 9 ? rec_test(p_m30(p_xy(p_t99(p_g91(p_pct(p_t99c3(p_metric(p_m48(init_buf(s))))))))), tid, 1)
  : tid == 10 ? rec_test(p_m30_no_nl(p_xy(p_t01(p_pct(p_cmt(base_hdr(s)))))), tid, 1)
  : rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric(p_m48_crlf(init_buf(s)))))))), tid, 1);

fn run_neg_a(s:ints, tid:int) -> ints =
  tid == 12 ? rec_test(init_buf(s), tid, 0)
  : tid == 13 ? rec_test(p_m48(init_buf(s)), tid, 0)
  : tid == 14 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric(init_buf(s))))))), tid, 0)
  : tid == 15 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_m48(init_buf(s))))))), tid, 0)
  : tid == 16 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_metric(p_m48(init_buf(s))))))), tid, 0)
  : tid == 17 ? rec_test(p_m30(p_xy(p_t01(base_hdr(s)))), tid, 0)
  : tid == 18 ? rec_test(p_xy(p_t01(p_pct(base_hdr(s)))), tid, 0)
  : tid == 19 ? rec_test(p_m30(p_xy(p_t03(p_pct(base_hdr(s))))), tid, 0)
  : tid == 20 ? rec_test(p_m30(p_xy(p_pct(base_hdr(s)))), tid, 0)
  : tid == 21 ? rec_test(p_m30(p_m30(p_xy(p_t01(p_pct(base_hdr(s)))))), tid, 0)
  : tid == 22 ? rec_test(p_m30(p(p_xy(p_t01(p_pct(base_hdr(s)))), 7)), tid, 0)
  : tid == 23 ? rec_test(p_m30(p(p_xy(p_t01(p_pct(base_hdr(s)))), 127)), tid, 0)
  : tid == 24 ? rec_test(p_m30(p(p_xy(p_t01(p_pct(base_hdr(s)))), 13)), tid, 0)
  : tid == 25 ? rec_test(p(base_full(s), 13), tid, 0)
  : tid == 26 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_nl(p(p(p(p(base_hdr(s), 66), 65), 68), 33)))))), tid, 0)
  : rec_test(p_m30(p_nl(p(p(p(p(p_t01(p_pct(base_hdr(s))), 90), 90), 90), 90))), tid, 0);

fn p_t00c05(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 84), 48), 48), 67), 48), 46), 53));
fn p_t01c00(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 84), 48), 49), 67), 48), 46), 48));
fn p_t01c0(s:ints) -> ints = p_nl(p(p(p(p(p(s, 84), 48), 49), 67), 48));
fn p_t01ca(s:ints) -> ints = p_nl(p(p(p(p(p(s, 84), 48), 49), 67), 65));
fn p_t100(s:ints) -> ints = p_nl(p(p(p(p(s, 84), 49), 48), 48));
fn p_t00(s:ints) -> ints = p_nl(p(p(p(s, 84), 48), 48));
fn p_x10(s:ints) -> ints = p_nl(p(p(p(s, 88), 49), 48));
fn p_x1y(s:ints) -> ints = p_nl(p(p(p(s, 88), 49), 89));
fn p_xy10(s:ints) -> ints = p_nl(p(p(p(p(s, 88), 89), 49), 48));
fn p_metric_x(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(s, 77), 69), 84), 82), 73), 67), 88));
fn p_metric_cx(s:ints) -> ints = p_nl(p(p(p(p(p(p(p(p(s, 77), 69), 84), 82), 73), 67), 44), 88));
fn p_inch_cz(s:ints) -> ints = p_nl(p(p(p(p(p(p(s, 73), 78), 67), 72), 44), 90));
fn p_m31(s:ints) -> ints = p_nl(p(p(p(s, 77), 51), 49));
fn p_m49(s:ints) -> ints = p_nl(p(p(p(s, 77), 52), 57));
fn p_m96(s:ints) -> ints = p_nl(p(p(p(s, 77), 57), 54));

fn run_neg_b(s:ints, tid:int) -> ints =
  tid == 28 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t00c05(p_metric(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 29 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c00(p_metric(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 30 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c0(p_metric(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 31 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01ca(p_metric(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 32 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t100(base_hdr(s)))))), tid, 0)
  : tid == 33 ? rec_test(p_m30(p_xy(p_t00(p_pct(base_hdr(s))))), tid, 0)
  : tid == 34 ? rec_test(p_m30(p_x10(p_t01(p_pct(base_hdr(s))))), tid, 0)
  : tid == 35 ? rec_test(p_m30(p_x1y(p_t01(p_pct(base_hdr(s))))), tid, 0)
  : tid == 36 ? rec_test(p_m30(p_xy10(p_t01(p_pct(base_hdr(s))))), tid, 0)
  : tid == 37 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric_x(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 38 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric_cx(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 39 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_inch_cz(p_m48(init_buf(s)))))))), tid, 0)
  : tid == 40 ? rec_test(p_m31(p_xy(p_t01(p_pct(base_hdr(s))))), tid, 0)
  : tid == 41 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric(p_m49(init_buf(s)))))))), tid, 0)
  : tid == 42 ? rec_test(p_m30(p_xy(p_t01(p_pct(p_t01c08(p_metric(p_m48(p_cmt(init_buf(s))))))))), tid, 0)
  : rec_test(p_m30(p_xy(p_t01(p_m96(base_hdr(s))))), tid, 0);

fn test_step(s:ints, i:int) -> ints =
  i < 12 ? run_pos(s, i) : (i < 28 ? run_neg_a(s, i) : run_neg_b(s, i));

fn sum_step(s:ints, i:int) -> ints =
  w(s, 60, r(s, 60) + r(s, i));

fn main(s:ints) -> ints =
  let s1 = iterate(test_step, 44, s) in
  let s2 = w(s1, 60, 0) in
  let s3 = iterate(sum_step, 44, s2) in
  w(s3, 61, 44);
