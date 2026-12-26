// Standalone Pure-GS Zero-Libc ISO 10303-21 (STEP Part 21) Header & Framing Validator
//
// Validates:
//   - Printable ASCII (0x20..0x7E) + whitespace (\t, \n, \r, space) only
//   - Block comments /* ... */ (rejects unterminated /* or stray /)
//   - Single-quoted strings '...' inside bodies (rejects unterminated ')
//   - Exact opening token: ISO-10303-21;
//   - HEADER; section with required FILE_DESCRIPTION, FILE_NAME, FILE_SCHEMA statements (balanced parens, ';')
//   - Closing ENDSEC; for HEADER;
//   - DATA; section with #<digits>=...; entity instances (balanced parens, ';')
//   - Closing ENDSEC; for DATA;
//   - Exact closing token: END-ISO-10303-21; followed only by whitespace/comments
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1015]: parser scalar state (s[1014]=ok 0/1, s[1015]=buf_len)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x50323153 = 1345466707 ("P21S")

fn is_ws(c:int) -> int = (c == 9 || c == 10 || c == 13 || c == 32) ? 1 : 0;
fn is_ascii(c:int) -> int = ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_tok(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;

// Exact keyword matchers on s[tst .. tst+tln-1]
fn is_iso_open(s:ints, tst:int, tln:int) -> int =
  (tln == 12 &&
   ints_get(s, tst, 0) == 73 && ints_get(s, tst + 1, 0) == 83 &&
   ints_get(s, tst + 2, 0) == 79 && ints_get(s, tst + 3, 0) == 45 &&
   ints_get(s, tst + 4, 0) == 49 && ints_get(s, tst + 5, 0) == 48 &&
   ints_get(s, tst + 6, 0) == 51 && ints_get(s, tst + 7, 0) == 48 &&
   ints_get(s, tst + 8, 0) == 51 && ints_get(s, tst + 9, 0) == 45 &&
   ints_get(s, tst + 10, 0) == 50 && ints_get(s, tst + 11, 0) == 49) ? 1 : 0;

fn is_iso_close(s:ints, tst:int, tln:int) -> int =
  (tln == 16 &&
   ints_get(s, tst, 0) == 69 && ints_get(s, tst + 1, 0) == 78 &&
   ints_get(s, tst + 2, 0) == 68 && ints_get(s, tst + 3, 0) == 45 &&
   is_iso_open(s, tst + 4, 12) == 1) ? 1 : 0;

fn is_header(s:ints, tst:int, tln:int) -> int =
  (tln == 6 &&
   ints_get(s, tst, 0) == 72 && ints_get(s, tst + 1, 0) == 69 &&
   ints_get(s, tst + 2, 0) == 65 && ints_get(s, tst + 3, 0) == 68 &&
   ints_get(s, tst + 4, 0) == 69 && ints_get(s, tst + 5, 0) == 82) ? 1 : 0;

fn is_endsec(s:ints, tst:int, tln:int) -> int =
  (tln == 6 &&
   ints_get(s, tst, 0) == 69 && ints_get(s, tst + 1, 0) == 78 &&
   ints_get(s, tst + 2, 0) == 68 && ints_get(s, tst + 3, 0) == 83 &&
   ints_get(s, tst + 4, 0) == 69 && ints_get(s, tst + 5, 0) == 67) ? 1 : 0;

fn is_data(s:ints, tst:int, tln:int) -> int =
  (tln == 4 &&
   ints_get(s, tst, 0) == 68 && ints_get(s, tst + 1, 0) == 65 &&
   ints_get(s, tst + 2, 0) == 84 && ints_get(s, tst + 3, 0) == 65) ? 1 : 0;

fn is_file_desc(s:ints, tst:int, tln:int) -> int =
  (tln == 16 &&
   ints_get(s, tst, 0) == 70 && ints_get(s, tst + 1, 0) == 73 &&
   ints_get(s, tst + 2, 0) == 76 && ints_get(s, tst + 3, 0) == 69 &&
   ints_get(s, tst + 4, 0) == 95 && ints_get(s, tst + 5, 0) == 68 &&
   ints_get(s, tst + 6, 0) == 69 && ints_get(s, tst + 7, 0) == 83 &&
   ints_get(s, tst + 8, 0) == 67 && ints_get(s, tst + 9, 0) == 82 &&
   ints_get(s, tst + 10, 0) == 73 && ints_get(s, tst + 11, 0) == 80 &&
   ints_get(s, tst + 12, 0) == 84 && ints_get(s, tst + 13, 0) == 73 &&
   ints_get(s, tst + 14, 0) == 79 && ints_get(s, tst + 15, 0) == 78) ? 1 : 0;

fn is_file_name(s:ints, tst:int, tln:int) -> int =
  (tln == 9 &&
   ints_get(s, tst, 0) == 70 && ints_get(s, tst + 1, 0) == 73 &&
   ints_get(s, tst + 2, 0) == 76 && ints_get(s, tst + 3, 0) == 69 &&
   ints_get(s, tst + 4, 0) == 95 && ints_get(s, tst + 5, 0) == 78 &&
   ints_get(s, tst + 6, 0) == 65 && ints_get(s, tst + 7, 0) == 77 &&
   ints_get(s, tst + 8, 0) == 69) ? 1 : 0;

fn is_file_schema(s:ints, tst:int, tln:int) -> int =
  (tln == 11 &&
   ints_get(s, tst, 0) == 70 && ints_get(s, tst + 1, 0) == 73 &&
   ints_get(s, tst + 2, 0) == 76 && ints_get(s, tst + 3, 0) == 69 &&
   ints_get(s, tst + 4, 0) == 95 && ints_get(s, tst + 5, 0) == 83 &&
   ints_get(s, tst + 6, 0) == 67 && ints_get(s, tst + 7, 0) == 72 &&
   ints_get(s, tst + 8, 0) == 69 && ints_get(s, tst + 9, 0) == 77 &&
   ints_get(s, tst + 10, 0) == 65) ? 1 : 0;

fn step_p21(s:ints, i:int) -> ints =
  let n = ints_get(s, 1015, 0) in
  let c = ints_get(s, i, 0) in
  let st = ints_get(s, 1000, 0) in
  let ic = ints_get(s, 1001, 0) in
  let ist = ints_get(s, 1002, 0) in
  let tst = ints_get(s, 1003, 0) in
  let tln = ints_get(s, 1004, 0) in
  let pd = ints_get(s, 1005, 0) in
  let hfd = ints_get(s, 1006, 0) in
  let hfn = ints_get(s, 1007, 0) in
  let hfs = ints_get(s, 1008, 0) in
  let ecnt = ints_get(s, 1009, 0) in
  let idl = ints_get(s, 1010, 0) in
  let itok = ints_get(s, 1011, 0) in

  let active = (i < n && st != 99) ? 1 : 0 in
  let bad_ascii = (active == 1 && is_ascii(c) == 0) ? 1 : 0 in
  let ws = is_ws(c) in
  let dig = is_digit(c) in
  let tc = is_tok(c) in

  let nic =
    active == 0 ? ic :
    ist == 1 ? 0 :
    ic == 1 ? (c == 42 ? 2 : 9) :
    ic == 2 ? (c == 42 ? 3 : 2) :
    ic == 3 ? (c == 47 ? 0 : (c == 42 ? 3 : 2)) :
    (c == 47 ? 1 : 0) in
  let cmt_err = (active == 1 && nic == 9) ? 1 : 0 in
  let cmt_skip = (active == 1 && ist == 0 && (ic >= 1 || c == 47)) ? 1 : 0 in

  let nist =
    active == 0 ? ist :
    cmt_skip == 1 ? ist :
    ist == 1 ? (c == 39 ? 0 : 1) :
    (c == 39 ? 1 : 0) in
  let str_bad_ctx = (active == 1 && cmt_skip == 0 && ist == 0 && c == 39 && st != 7 && st != 14) ? 1 : 0 in
  let norm = (active == 1 && bad_ascii == 0 && cmt_skip == 0 && cmt_err == 0 && ist == 0 && c != 39) ? 1 : 0 in

  let tok_fin = (norm == 1 && itok == 1 && tc == 0) ? 1 : 0 in
  let kw_iso_o = (tok_fin == 1 && st == 0) ? is_iso_open(s, tst, tln) : 0 in
  let kw_hdr   = (tok_fin == 1 && st == 2) ? is_header(s, tst, tln) : 0 in
  let kw_esec4 = (tok_fin == 1 && st == 4) ? is_endsec(s, tst, tln) : 0 in
  let kw_fd    = (tok_fin == 1 && st == 4) ? is_file_desc(s, tst, tln) : 0 in
  let kw_fn    = (tok_fin == 1 && st == 4) ? is_file_name(s, tst, tln) : 0 in
  let kw_fs    = (tok_fin == 1 && st == 4) ? is_file_schema(s, tst, tln) : 0 in
  let kw_data  = (tok_fin == 1 && st == 8) ? is_data(s, tst, tln) : 0 in
  let kw_esec10 = (tok_fin == 1 && st == 10) ? is_endsec(s, tst, tln) : 0 in
  let kw_iso_c = (tok_fin == 1 && st == 15) ? is_iso_close(s, tst, tln) : 0 in
  let hdr_stmt_ok = (kw_fd == 1 || kw_fn == 1 || kw_fs == 1) ? 1 : 0 in

  let nst =
    active == 0 ? st :
    (bad_ascii == 1 || cmt_err == 1 || str_bad_ctx == 1) ? 99 :
    norm == 0 ? st :
    st == 0 ? (
      itok == 0 ? (ws == 1 ? 0 : (tc == 1 ? 0 : 99)) :
      tc == 1 ? 0 :
      kw_iso_o == 1 ? (c == 59 ? 2 : (ws == 1 ? 1 : 99)) : 99
    ) :
    st == 1 ? (ws == 1 ? 1 : (c == 59 ? 2 : 99)) :
    st == 2 ? (
      itok == 0 ? (ws == 1 ? 2 : (tc == 1 ? 2 : 99)) :
      tc == 1 ? 2 :
      kw_hdr == 1 ? (c == 59 ? 4 : (ws == 1 ? 3 : 99)) : 99
    ) :
    st == 3 ? (ws == 1 ? 3 : (c == 59 ? 4 : 99)) :
    st == 4 ? (
      itok == 0 ? (ws == 1 ? 4 : (tc == 1 ? 4 : 99)) :
      tc == 1 ? 4 :
      kw_esec4 == 1 ? ((hfd == 1 && hfn == 1 && hfs == 1) ? (c == 59 ? 8 : (ws == 1 ? 5 : 99)) : 99) :
      c == 40 ? (hdr_stmt_ok == 1 ? 7 : 99) :
      ws == 1 ? (hdr_stmt_ok == 1 ? 6 : 99) : 99
    ) :
    st == 5 ? (ws == 1 ? 5 : (c == 59 ? 8 : 99)) :
    st == 6 ? (ws == 1 ? 6 : (c == 40 ? 7 : 99)) :
    st == 7 ? (
      c == 40 ? 7 :
      c == 41 ? (pd > 0 ? 7 : 99) :
      c == 59 ? (pd == 0 ? 4 : 99) : 7
    ) :
    st == 8 ? (
      itok == 0 ? (ws == 1 ? 8 : (tc == 1 ? 8 : 99)) :
      tc == 1 ? 8 :
      kw_data == 1 ? (c == 59 ? 10 : (ws == 1 ? 9 : 99)) : 99
    ) :
    st == 9 ? (ws == 1 ? 9 : (c == 59 ? 10 : 99)) :
    st == 10 ? (
      itok == 0 ? (ws == 1 ? 10 : (c == 35 ? 12 : (tc == 1 ? 10 : 99))) :
      tc == 1 ? 10 :
      kw_esec10 == 1 ? (c == 59 ? 15 : (ws == 1 ? 11 : 99)) : 99
    ) :
    st == 11 ? (ws == 1 ? 11 : (c == 59 ? 15 : 99)) :
    st == 12 ? (
      dig == 1 ? 12 :
      (idl > 0 && c == 61) ? 14 :
      (idl > 0 && ws == 1) ? 13 : 99
    ) :
    st == 13 ? (ws == 1 ? 13 : (c == 61 ? 14 : 99)) :
    st == 14 ? (
      c == 40 ? 14 :
      c == 41 ? (pd > 0 ? 14 : 99) :
      c == 59 ? (pd == 0 ? 10 : 99) : 14
    ) :
    st == 15 ? (
      itok == 0 ? (ws == 1 ? 15 : (tc == 1 ? 15 : 99)) :
      tc == 1 ? 15 :
      kw_iso_c == 1 ? (c == 59 ? 17 : (ws == 1 ? 16 : 99)) : 99
    ) :
    st == 16 ? (ws == 1 ? 16 : (c == 59 ? 17 : 99)) :
    st == 17 ? (ws == 1 ? 17 : 99) : 99 in

  let is_tok_st = (st == 0 || st == 2 || st == 4 || st == 8 || st == 10 || st == 15) ? 1 : 0 in
  let nitok =
    norm == 0 ? itok :
    (is_tok_st == 1 && itok == 0 && tc == 1) ? 1 :
    (is_tok_st == 1 && itok == 1 && tc == 0) ? 0 : itok in
  let ntst = (norm == 1 && is_tok_st == 1 && itok == 0 && tc == 1) ? i : tst in
  let ntln =
    norm == 0 ? tln :
    (is_tok_st == 1 && itok == 0 && tc == 1) ? 1 :
    (is_tok_st == 1 && itok == 1 && tc == 1) ? (tln + 1) :
    (is_tok_st == 1 && itok == 1 && tc == 0) ? 0 : tln in

  let npd =
    norm == 0 ? pd :
    (st == 4 && c == 40) ? 1 :
    ((st == 6 || st == 13) && c == 40) ? 1 :
    ((st == 7 || st == 14) && c == 40) ? (pd + 1) :
    ((st == 7 || st == 14) && c == 41 && pd > 0) ? (pd - 1) :
    ((st == 7 || st == 14) && c == 59) ? 0 : pd in

  let nhfd = kw_fd == 1 ? 1 : hfd in
  let nhfn = kw_fn == 1 ? 1 : hfn in
  let nhfs = kw_fs == 1 ? 1 : hfs in
  let necnt = (norm == 1 && st == 14 && c == 59 && pd == 0) ? (ecnt + 1) : ecnt in
  let nidl =
    norm == 0 ? idl :
    (st == 10 && c == 35) ? 0 :
    (st == 12 && dig == 1) ? (idl + 1) : idl in

  let s1  = ints_set(s,   1000, nst) in
  let s2  = ints_set(s1,  1001, nic) in
  let s3  = ints_set(s2,  1002, nist) in
  let s4  = ints_set(s3,  1003, ntst) in
  let s5  = ints_set(s4,  1004, ntln) in
  let s6  = ints_set(s5,  1005, npd) in
  let s7  = ints_set(s6,  1006, nhfd) in
  let s8  = ints_set(s7,  1007, nhfn) in
  let s9  = ints_set(s8,  1008, nhfs) in
  let s10 = ints_set(s9,  1009, necnt) in
  let s11 = ints_set(s10, 1010, nidl) in
  ints_set(s11, 1011, nitok);

fn rst_step(s:ints, i:int) -> ints = ints_set(s, 1000 + i, 0);

fn parse_p21(s:ints, n:int) -> ints =
  let s0 = iterate(rst_step, 16, s) in
  let s1 = ints_set(s0, 1015, n) in
  let sf = iterate(step_p21, n, s1) in
  let st = ints_get(sf, 1000, 0) in
  let ic = ints_get(sf, 1001, 0) in
  let ist = ints_get(sf, 1002, 0) in
  let hfd = ints_get(sf, 1006, 0) in
  let hfn = ints_get(sf, 1007, 0) in
  let hfs = ints_get(sf, 1008, 0) in
  let ok = (n > 0 && st == 17 && ic == 0 && ist == 0 && hfd == 1 && hfn == 1 && hfs == 1) ? 1 : 0 in
  ints_set(sf, 1014, ok);

fn clr_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s);

fn p1(s:ints, p:int, a:int) -> ints = ints_set(s, p, a);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, p, a), p + 1, b), p + 2, c), p + 3, d);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// "ISO-10303-21;\n" (14)
fn w_open(s:ints, p:int) -> ints =
  p4(p4(p4(p1(p1(s, p + 12, 59), p + 13, 10), p, 73, 83, 79, 45), p + 4, 49, 48, 51, 48), p + 8, 51, 45, 50, 49);
// "HEADER;\n" (8)
fn w_hdr(s:ints, p:int) -> ints = p8(s, p, 72, 69, 65, 68, 69, 82, 59, 10);
// "ENDSEC;\n" (8)
fn w_esec(s:ints, p:int) -> ints = p8(s, p, 69, 78, 68, 83, 69, 67, 59, 10);
// "DATA;\n" (6)
fn w_data(s:ints, p:int) -> ints = p4(p1(p1(s, p + 4, 59), p + 5, 10), p, 68, 65, 84, 65);
// "END-ISO-10303-21;" (17)
fn w_close(s:ints, p:int) -> ints =
  p1(p8(p8(s, p, 69, 78, 68, 45, 73, 83, 79, 45), p + 8, 49, 48, 51, 48, 51, 45, 50, 49), p + 16, 59);
// "FILE_DESCRIPTION(());\n" (22)
fn w_fd(s:ints, p:int) -> ints =
  p4(p1(p1(p8(p8(s, p, 70, 73, 76, 69, 95, 68, 69, 83), p + 8, 67, 82, 73, 80, 84, 73, 79, 78), p + 16, 40), p + 17, 40), p + 18, 41, 41, 59, 10);
// "FILE_NAME('');\n" (15)
fn w_fn(s:ints, p:int) -> ints =
  p1(p1(p1(p4(p8(s, p, 70, 73, 76, 69, 95, 78, 65, 77), p + 8, 69, 40, 39, 39), p + 12, 41), p + 13, 59), p + 14, 10);
// "FILE_SCHEMA(('A'));\n" (20)
fn w_fs(s:ints, p:int) -> ints =
  p4(p8(p8(s, p, 70, 73, 76, 69, 95, 83, 67, 72), p + 8, 69, 77, 65, 40, 40, 39, 65, 39), p + 16, 41, 41, 59, 10);
// "#1=PT(0);\n" (10)
fn w_ent1(s:ints, p:int) -> ints =
  p1(p1(p8(s, p, 35, 49, 61, 80, 84, 40, 48, 41), p + 8, 59), p + 9, 10);

fn build_std(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 59), 79), 87), 93), 103), 111);
fn build_empty_data(s:ints) -> ints =
  w_close(w_esec(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 59), 79), 87), 93), 101);
fn build_no_fs(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_data(w_esec(w_fn(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 59), 67), 73), 83), 91);
fn build_no_fn(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_data(w_esec(w_fs(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 64), 72), 78), 88), 96);
fn build_no_fd(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_data(w_esec(w_fs(w_fn(w_hdr(w_open(clear_buf(s), 0), 14), 22), 37), 57), 65), 71), 81), 89);
fn build_lead_cmt(s:ints) -> ints =
  let b = p4(p1(p1(p1(clear_buf(s), 4, 42), 5, 47), 6, 32), 0, 47, 42, 32, 120) in
  w_close(w_esec(w_ent1(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(w_open(b, 7), 21), 29), 51), 66), 86), 94), 100), 110), 118);
fn build_two_ent(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_ent1(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 59), 79), 87), 93), 103), 113), 121);
fn build_ws_semi(s:ints) -> ints =
  let b = p1(p1(p1(w_open(clear_buf(s), 0), 12, 32), 13, 59), 14, 10) in
  w_close(w_esec(w_ent1(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(b, 15), 23), 45), 60), 80), 88), 94), 104), 112);
fn build_reorder_hdr(s:ints) -> ints =
  w_close(w_esec(w_ent1(w_data(w_esec(w_fd(w_fs(w_fn(w_hdr(w_open(clear_buf(s), 0), 14), 22), 37), 57), 79), 87), 93), 103), 111);
fn build_ent_ws_eq(s:ints) -> ints =
  let b = p1(p1(p1(p1(p8(w_data(w_esec(w_fs(w_fn(w_fd(w_hdr(w_open(clear_buf(s), 0), 14), 22), 44), 59), 79), 87), 93, 35, 49, 50, 32, 61, 32, 80, 84), 101, 40), 102, 48), 103, 41), 104, 59) in
  w_close(w_esec(p1(b, 105, 10), 106), 114);

fn rec(s:ints, tid:int, want:int) -> ints =
  let got = ints_get(s, 1014, 0) in
  let ok = got == want ? 1 : 0 in
  let p = ints_get(s, 7937, 0) in
  let t = ints_get(s, 7938, 0) in
  let f = ints_get(s, 7939, 0) in
  let ff = ints_get(s, 7940, 0) in
  let s1 = ints_set(s, 7937, p + ok) in
  let s2 = ints_set(s1, 7938, t + 1) in
  let s3 = ints_set(s2, 7939, f + (1 - ok)) in
  ints_set(s3, 7940, (ok == 0 && ff == 0) ? tid : ff);

fn t01(s:ints) -> ints = rec(parse_p21(build_std(s), 128), 1, 1);
fn t02(s:ints) -> ints = rec(parse_p21(build_empty_data(s), 118), 2, 1);
fn t03(s:ints) -> ints = rec(parse_p21(build_lead_cmt(s), 135), 3, 1);
fn t04(s:ints) -> ints = rec(parse_p21(build_two_ent(s), 138), 4, 1);
fn t05(s:ints) -> ints = rec(parse_p21(build_ws_semi(s), 129), 5, 1);
fn t06(s:ints) -> ints = rec(parse_p21(build_reorder_hdr(s), 128), 6, 1);
fn t07(s:ints) -> ints = rec(parse_p21(build_ent_ws_eq(s), 131), 7, 1);
fn t08(s:ints) -> ints = rec(parse_p21(p1(p1(build_std(s), 128, 10), 129, 32), 130), 8, 1);
fn t09(s:ints) -> ints = rec(parse_p21(p4(p1(build_std(s), 128, 47), 129, 42, 65, 42, 47), 133), 9, 1);
fn t10(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 13, 13), 128), 10, 1);
fn t11(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 13, 9), 128), 11, 1);
fn t12(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 99, 39), 128), 12, 0);
fn t13(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 128, 32), 129), 13, 1);
fn t14(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 128, 10), 129), 14, 1);
fn t15(s:ints) -> ints = rec(parse_p21(clear_buf(s), 0), 15, 0);
fn t16(s:ints) -> ints = rec(parse_p21(build_std(s), 127), 16, 0);
fn t17(s:ints) -> ints = rec(parse_p21(build_std(s), 111), 17, 0);
fn t18(s:ints) -> ints = rec(parse_p21(build_std(s), 87), 18, 0);
fn t19(s:ints) -> ints = rec(parse_p21(build_std(s), 44), 19, 0);
fn t20(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 0, 88), 128), 20, 0);
fn t21(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 11, 50), 128), 21, 0);
fn t22(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 12, 32), 128), 22, 0);
fn t23(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 14, 88), 128), 23, 0);
fn t24(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 20, 32), 128), 24, 0);
fn t25(s:ints) -> ints = rec(parse_p21(build_no_fs(s), 108), 25, 0);
fn t26(s:ints) -> ints = rec(parse_p21(build_no_fn(s), 113), 26, 0);
fn t27(s:ints) -> ints = rec(parse_p21(build_no_fd(s), 106), 27, 0);
fn t28(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 22, 88), 128), 28, 0);
fn t29(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 79, 88), 128), 29, 0);
fn t30(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 85, 32), 128), 30, 0);
fn t31(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 87, 88), 128), 31, 0);
fn t32(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 91, 32), 128), 32, 0);
fn t33(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 94, 88), 128), 33, 0);
fn t34(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 95, 32), 128), 34, 0);
fn t35(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 103, 88), 128), 35, 0);
fn t36(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 109, 32), 128), 36, 0);
fn t37(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 111, 88), 128), 37, 0);
fn t38(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 128, 33), 129), 38, 0);
fn t39(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 128, 1), 129), 39, 0);
fn t40(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 128, 128), 129), 40, 0);
fn t41(s:ints) -> ints = rec(parse_p21(p1(p1(build_std(s), 128, 47), 129, 42), 130), 41, 0);
fn t42(s:ints) -> ints = rec(parse_p21(p1(p1(build_std(s), 128, 47), 129, 32), 130), 42, 0);
fn t43(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 41, 32), 128), 43, 0);
fn t44(s:ints) -> ints = rec(parse_p21(p1(build_std(s), 54, 65), 128), 44, 0);

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1345466707);
