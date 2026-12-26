// Standalone Pure-GS Zero-Libc X11 XPM3 Header & Security Guard Gate
//
// Standards:
//   - X11 XPM Version 3 format:
//     * Exact leading magic: "/* XPM */" (9 bytes)
//     * Printable ASCII (32..126) + whitespace (\n=10, \r=13, \t=9) only (no NUL/control/DEL)
//     * Declaration contains "static char", opening '{', single closing "};"
//       (rejects missing/duplicate closing, extra arrays, trailing garbage)
//     * Quoted values line: "width height ncolors chars_per_pixel"
//     * Anti-bomb caps: 1 <= width <= 16384, 1 <= height <= 16384,
//       1 <= ncolors <= 64, cpp in {1, 2}
//     * Exact quoted string count == 1 + ncolors + height
//       (rejects truncation, unterminated quotes, missing/extra color or row entries)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1481657651 = 0x58504D33 "XPM3")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..23], input bytes at s[64..2111]:
//   s[0]  = buf_len
//   s[1]  = err (0=OK, 1=BAD_LEN, 2=CONTROL_BYTE, 3=BAD_MAGIC, 4=BAD_DECL_OPEN,
//                5=BAD_DECL_CLOSE, 6=UNTERM_QUOTE, 7=BAD_VALUES_LINE,
//                8=BAD_DIM, 9=BAD_NCOLORS, 10=BAD_CPP, 11=BAD_STRING_COUNT)
//   s[2]  = has_static_char (0/1)
//   s[3]  = open_pos (-1 if not found)
//   s[4]  = close_pos (-1 if not found)
//   s[5]  = open_count
//   s[6]  = close_count
//   s[7]  = in_quote (0/1)
//   s[8]  = str_count
//   s[9]  = q0_start (-1 if none)
//   s[10] = q0_end (-1 if none)
//   s[11] = trail_bad (0/1)
//   s[12] = num_idx (0..4)
//   s[13] = in_num (0/1)
//   s[14] = cur_num
//   s[15] = v_err (0/1)
//   s[16] = width
//   s[17] = height
//   s[18] = ncolors
//   s[19] = cpp
//   s[20] = semi_seen (0/1 after close_pos)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn clr_b_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_b_step, 512, s);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_allowed_byte(c:int) -> int =
  ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s : ints_set(s, 1, code);

// Step 1: check printable ASCII / allowed whitespace
fn ctrl_step(s:ints, i:int) -> ints =
  let buf_len = ints_get(s, 0, 0) in
  let err = ints_get(s, 1, 0) in
  let c = ints_get(s, 64 + i, 0) in
  (i >= buf_len || err != 0) ? s :
  (is_allowed_byte(c) == 0 ? set_err(s, 2) : s);

// Step 2: check exact leading "/* XPM */"
fn check_magic_bytes(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, b8:int) -> int =
  (b0 == 47 && b1 == 42 && b2 == 32 && b3 == 88 && b4 == 80 && b5 == 77 && b6 == 32 && b7 == 42 && b8 == 47) ? 1 : 0;

fn check_magic(s:ints) -> ints =
  let err = ints_get(s, 1, 0) in
  let b0 = ints_get(s, 64, 0) in
  let b1 = ints_get(s, 65, 0) in
  let b2 = ints_get(s, 66, 0) in
  let b3 = ints_get(s, 67, 0) in
  let b4 = ints_get(s, 68, 0) in
  let b5 = ints_get(s, 69, 0) in
  let b6 = ints_get(s, 70, 0) in
  let b7 = ints_get(s, 71, 0) in
  let b8 = ints_get(s, 72, 0) in
  let ok = check_magic_bytes(b0, b1, b2, b3, b4, b5, b6, b7, b8) in
  err != 0 ? s : (ok == 1 ? s : set_err(s, 3));

// Step 3: find "static char" before '{' and record '{' / '}' outside quotes
fn match_static_char(s:ints, i:int) -> int =
  let c0 = ints_get(s, 64 + i, 0) in
  let c1 = ints_get(s, 65 + i, 0) in
  let c2 = ints_get(s, 66 + i, 0) in
  let c3 = ints_get(s, 67 + i, 0) in
  let c4 = ints_get(s, 68 + i, 0) in
  let c5 = ints_get(s, 69 + i, 0) in
  let c6 = ints_get(s, 70 + i, 0) in
  let c7 = ints_get(s, 71 + i, 0) in
  let c8 = ints_get(s, 72 + i, 0) in
  let c9 = ints_get(s, 73 + i, 0) in
  let c10 = ints_get(s, 74 + i, 0) in
  (c0 == 115 && c1 == 116 && c2 == 97 && c3 == 116 && c4 == 105 && c5 == 99 && c6 == 32 && c7 == 99 && c8 == 104 && c9 == 97 && c10 == 114) ? 1 : 0;

fn handle_open_brace(s:ints, i:int) -> ints =
  let oc = ints_get(s, 5, 0) in
  let op = ints_get(s, 3, 0) in
  let s1 = ints_set(s, 5, oc + 1) in
  op < 0 ? ints_set(s1, 3, i) : s1;

fn handle_close_brace(s:ints, i:int) -> ints =
  let cc = ints_get(s, 6, 0) in
  let cp = ints_get(s, 4, 0) in
  let s1 = ints_set(s, 6, cc + 1) in
  cp < 0 ? ints_set(s1, 4, i) : s1;

fn handle_quote_open(s:ints, i:int, sc:int) -> ints =
  let s1 = ints_set(s, 7, 1) in
  sc == 0 ? ints_set(s1, 9, i + 1) : s1;

fn handle_quote_close(s:ints, i:int, sc:int) -> ints =
  let s1 = ints_set(s, 7, 0) in
  let s2 = ints_set(s1, 8, sc + 1) in
  sc == 0 ? ints_set(s2, 10, i) : s2;

fn handle_quote(s:ints, i:int) -> ints =
  let inq = ints_get(s, 7, 0) in
  let sc = ints_get(s, 8, 0) in
  let op = ints_get(s, 3, 0) in
  let cp = ints_get(s, 4, 0) in
  (op < 0 || cp >= 0) ? s :
  (inq == 0 ? handle_quote_open(s, i, sc) : handle_quote_close(s, i, sc));

fn handle_after_close(s:ints, c:int) -> ints =
  let semi = ints_get(s, 20, 0) in
  (semi == 0 && c == 59) ? ints_set(s, 20, 1) :
  (is_ws(c) == 1 ? s : ints_set(s, 11, 1));

fn handle_decl_char(s:ints, i:int, buf_len:int, c:int) -> ints =
  let op = ints_get(s, 3, 0) in
  let cp = ints_get(s, 4, 0) in
  let inq = ints_get(s, 7, 0) in
  let is_sc = (op < 0 && i + 11 <= buf_len && match_static_char(s, i) == 1) ? 1 : 0 in
  let s1 = is_sc == 1 ? ints_set(s, 2, 1) : s in
  c == 34 ? handle_quote(s1, i) :
  (inq == 1 ? s1 :
   (c == 123 ? handle_open_brace(s1, i) :
    (c == 125 ? handle_close_brace(s1, i) :
     (cp >= 0 ? handle_after_close(s1, c) : s1))));

fn scan_step(s:ints, i:int) -> ints =
  let buf_len = ints_get(s, 0, 0) in
  let err = ints_get(s, 1, 0) in
  let c = ints_get(s, 64 + i, 0) in
  (i >= buf_len || err != 0) ? s : handle_decl_char(s, i, buf_len, c);

fn check_decl_and_quotes(s:ints) -> ints =
  let err = ints_get(s, 1, 0) in
  let has_sc = ints_get(s, 2, 0) in
  let op = ints_get(s, 3, 0) in
  let cp = ints_get(s, 4, 0) in
  let oc = ints_get(s, 5, 0) in
  let cc = ints_get(s, 6, 0) in
  let inq = ints_get(s, 7, 0) in
  let sc = ints_get(s, 8, 0) in
  let trail = ints_get(s, 11, 0) in
  let semi = ints_get(s, 20, 0) in
  err != 0 ? s :
  ((has_sc == 0 || op < 0) ? set_err(s, 4) :
   ((inq == 1) ? set_err(s, 6) :
    ((cp < 0 || cp <= op || oc != 1 || cc != 1 || semi != 1 || trail != 0) ? set_err(s, 5) :
     (sc == 0 ? set_err(s, 7) : s))));

// Step 4: parse first quoted string as 4 decimal integers (width height ncolors cpp)
fn store_num(s:ints, idx:int, val:int) -> ints =
  let s1 = ints_set(s, 16 + idx, val) in
  let s2 = ints_set(s1, 12, idx + 1) in
  let s3 = ints_set(s2, 13, 0) in
  ints_set(s3, 14, 0);

fn val_digit(s:ints, d:int) -> ints =
  let idx = ints_get(s, 12, 0) in
  let cur = ints_get(s, 14, 0) in
  let next_val = cur * 10 + d in
  (idx >= 4 || next_val > 100000) ? ints_set(s, 15, 1) :
  let s1 = ints_set(s, 13, 1) in
  ints_set(s1, 14, next_val);

fn val_space(s:ints) -> ints =
  let in_num = ints_get(s, 13, 0) in
  let idx = ints_get(s, 12, 0) in
  let cur = ints_get(s, 14, 0) in
  in_num == 1 ? store_num(s, idx, cur) : s;

fn val_step(s:ints, i:int) -> ints =
  let q0 = ints_get(s, 9, 0) in
  let q1 = ints_get(s, 10, 0) in
  let err = ints_get(s, 1, 0) in
  let verr = ints_get(s, 15, 0) in
  let pos = q0 + i in
  let c = ints_get(s, 64 + pos, 0) in
  (err != 0 || verr != 0 || pos >= q1) ? s :
  ((c >= 48 && c <= 57) ? val_digit(s, c - 48) :
   (is_ws(c) == 1 ? val_space(s) : ints_set(s, 15, 1)));

fn flush_last_num(s:ints) -> ints =
  let in_num = ints_get(s, 13, 0) in
  let idx = ints_get(s, 12, 0) in
  let cur = ints_get(s, 14, 0) in
  in_num == 1 ? store_num(s, idx, cur) : s;

fn validate_vals(s:ints) -> ints =
  let err = ints_get(s, 1, 0) in
  let verr = ints_get(s, 15, 0) in
  let nidx = ints_get(s, 12, 0) in
  let w = ints_get(s, 16, 0) in
  let h = ints_get(s, 17, 0) in
  let nc = ints_get(s, 18, 0) in
  let cpp = ints_get(s, 19, 0) in
  let sc = ints_get(s, 8, 0) in
  err != 0 ? s :
  ((verr != 0 || nidx != 4) ? set_err(s, 7) :
   ((w < 1 || w > 16384 || h < 1 || h > 16384) ? set_err(s, 8) :
    ((nc < 1 || nc > 64) ? set_err(s, 9) :
     ((cpp != 1 && cpp != 2) ? set_err(s, 10) :
      ((sc != 1 + nc + h) ? set_err(s, 11) : s)))));

fn init_state(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 0, buf_len) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, -1) in
  let s5 = ints_set(s4, 4, -1) in
  let s6 = ints_set(s5, 5, 0) in
  let s7 = ints_set(s6, 6, 0) in
  let s8 = ints_set(s7, 7, 0) in
  let s9 = ints_set(s8, 8, 0) in
  let s10 = ints_set(s9, 9, -1) in
  let s11 = ints_set(s10, 10, -1) in
  let s12 = ints_set(s11, 11, 0) in
  let s13 = ints_set(s12, 12, 0) in
  let s14 = ints_set(s13, 13, 0) in
  let s15 = ints_set(s14, 14, 0) in
  let s16 = ints_set(s15, 15, 0) in
  let s17 = ints_set(s16, 16, 0) in
  let s18 = ints_set(s17, 17, 0) in
  let s19 = ints_set(s18, 18, 0) in
  let s20 = ints_set(s19, 19, 0) in
  ints_set(s20, 20, 0);

fn parse_xpm_body(s:ints) -> ints =
  let s1 = iterate(ctrl_step, 512, s) in
  let s2 = check_magic(s1) in
  let s3 = iterate(scan_step, 512, s2) in
  let s4 = check_decl_and_quotes(s3) in
  let s5 = iterate(val_step, 64, s4) in
  validate_vals(flush_last_num(s5));

fn parse_xpm(s:ints, buf_len:int) -> ints =
  let s1 = init_state(s, buf_len) in
  (buf_len < 16 || buf_len > 2048) ? set_err(s1, 1) : parse_xpm_body(s1);

// ---- Test buffer builders ----
// Magic: "/* XPM */\n" (10 bytes at 0..9)
fn w_magic(s:ints) -> ints =
  let s1 = bset(s, 0, 47) in
  let s2 = bset(s1, 1, 42) in
  let s3 = bset(s2, 2, 32) in
  let s4 = bset(s3, 3, 88) in
  let s5 = bset(s4, 4, 80) in
  let s6 = bset(s5, 5, 77) in
  let s7 = bset(s6, 6, 32) in
  let s8 = bset(s7, 7, 42) in
  let s9 = bset(s8, 8, 47) in
  bset(s9, 9, 10);

// "static char *a[]={\n" (19 bytes)
fn w_decl(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 115) in
  let s2 = bset(s1, off + 1, 116) in
  let s3 = bset(s2, off + 2, 97) in
  let s4 = bset(s3, off + 3, 116) in
  let s5 = bset(s4, off + 4, 105) in
  let s6 = bset(s5, off + 5, 99) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 99) in
  let s9 = bset(s8, off + 8, 104) in
  let s10 = bset(s9, off + 9, 97) in
  let s11 = bset(s10, off + 10, 114) in
  let s12 = bset(s11, off + 11, 32) in
  let s13 = bset(s12, off + 12, 42) in
  let s14 = bset(s13, off + 13, 97) in
  let s15 = bset(s14, off + 14, 91) in
  let s16 = bset(s15, off + 15, 93) in
  let s17 = bset(s16, off + 16, 61) in
  let s18 = bset(s17, off + 17, 123) in
  bset(s18, off + 18, 10);

// Quoted dummy entry: "\"a\"," (4 bytes)
fn w_entry(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 97) in
  let s3 = bset(s2, off + 2, 34) in
  bset(s3, off + 3, 44);

// Closing "};" (2 bytes)
fn w_close(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 125) in
  bset(s1, off + 1, 59);

// Write "\"w h n c\"," where w,h,n,c are single ASCII digits 0..9 (10 bytes)
fn w_vals_1d(s:ints, off:int, w:int, h:int, n:int, c:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 48 + w) in
  let s3 = bset(s2, off + 2, 32) in
  let s4 = bset(s3, off + 3, 48 + h) in
  let s5 = bset(s4, off + 4, 32) in
  let s6 = bset(s5, off + 5, 48 + n) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 48 + c) in
  let s9 = bset(s8, off + 8, 34) in
  bset(s9, off + 9, 44);

// Write "\"2 2 2 1 1\"," (12 bytes)
fn w_vals_5ints(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 50) in
  let s3 = bset(s2, off + 2, 32) in
  let s4 = bset(s3, off + 3, 50) in
  let s5 = bset(s4, off + 4, 32) in
  let s6 = bset(s5, off + 5, 50) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 49) in
  let s9 = bset(s8, off + 8, 32) in
  let s10 = bset(s9, off + 9, 49) in
  let s11 = bset(s10, off + 10, 34) in
  bset(s11, off + 11, 44);

fn w_entries_step(s:ints, i:int) -> ints =
  let base = ints_get(s, 30, 0) in
  w_entry(s, base + i * 4);

fn w_entries(s:ints, off:int, count:int) -> ints =
  let s1 = ints_set(s, 30, off) in
  iterate(w_entries_step, count, s1);

// Standard 2x2 2-color cpp=1 XPM3 (len = 10 + 19 + 10 + 4*4 + 2 = 57)
fn build_std_xpm(s:ints) -> ints =
  let s1 = w_decl(w_magic(clear_buf(s)), 10) in
  let s2 = w_vals_1d(s1, 29, 2, 2, 2, 1) in
  let s3 = w_entries(s2, 39, 4) in
  w_close(s3, 55);

// Helper to build custom 1-digit-values XPM with n_entries entries (len = 39 + 4*n_entries + 2)
fn build_1d_xpm(s:ints, w:int, h:int, n:int, c:int, n_entries:int) -> ints =
  let s1 = w_decl(w_magic(clear_buf(s)), 10) in
  let s2 = w_vals_1d(s1, 29, w, h, n, c) in
  let s3 = w_entries(s2, 39, n_entries) in
  w_close(s3, 39 + n_entries * 4);

// Write "\"16384 1 64 2\"," (15 bytes at off)
fn w_vals_max(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 49) in
  let s3 = bset(s2, off + 2, 54) in
  let s4 = bset(s3, off + 3, 51) in
  let s5 = bset(s4, off + 4, 56) in
  let s6 = bset(s5, off + 5, 52) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 49) in
  let s9 = bset(s8, off + 8, 32) in
  let s10 = bset(s9, off + 9, 54) in
  let s11 = bset(s10, off + 10, 52) in
  let s12 = bset(s11, off + 11, 32) in
  let s13 = bset(s12, off + 12, 50) in
  let s14 = bset(s13, off + 13, 34) in
  bset(s14, off + 14, 44);

// Write "\"16385 1 1 1\"," (14 bytes at off)
fn w_vals_wover(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 49) in
  let s3 = bset(s2, off + 2, 54) in
  let s4 = bset(s3, off + 3, 51) in
  let s5 = bset(s4, off + 4, 56) in
  let s6 = bset(s5, off + 5, 53) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 49) in
  let s9 = bset(s8, off + 8, 32) in
  let s10 = bset(s9, off + 9, 49) in
  let s11 = bset(s10, off + 10, 32) in
  let s12 = bset(s11, off + 11, 49) in
  let s13 = bset(s12, off + 12, 34) in
  bset(s13, off + 13, 44);

// Write "\"1 16385 1 1\"," (14 bytes at off)
fn w_vals_hover(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 49) in
  let s3 = bset(s2, off + 2, 32) in
  let s4 = bset(s3, off + 3, 49) in
  let s5 = bset(s4, off + 4, 54) in
  let s6 = bset(s5, off + 5, 51) in
  let s7 = bset(s6, off + 6, 56) in
  let s8 = bset(s7, off + 7, 53) in
  let s9 = bset(s8, off + 8, 32) in
  let s10 = bset(s9, off + 9, 49) in
  let s11 = bset(s10, off + 10, 32) in
  let s12 = bset(s11, off + 11, 49) in
  let s13 = bset(s12, off + 12, 34) in
  bset(s13, off + 13, 44);

// Write "\"1 1 65 1\"," (11 bytes at off)
fn w_vals_nover(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 49) in
  let s3 = bset(s2, off + 2, 32) in
  let s4 = bset(s3, off + 3, 49) in
  let s5 = bset(s4, off + 4, 32) in
  let s6 = bset(s5, off + 5, 54) in
  let s7 = bset(s6, off + 6, 53) in
  let s8 = bset(s7, off + 7, 32) in
  let s9 = bset(s8, off + 8, 49) in
  let s10 = bset(s9, off + 9, 34) in
  bset(s10, off + 10, 44);

// Write "\"16384 1 1 1\"," (14 bytes at off)
fn w_vals_wmax1(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 49) in
  let s3 = bset(s2, off + 2, 54) in
  let s4 = bset(s3, off + 3, 51) in
  let s5 = bset(s4, off + 4, 56) in
  let s6 = bset(s5, off + 5, 52) in
  let s7 = bset(s6, off + 6, 32) in
  let s8 = bset(s7, off + 7, 49) in
  let s9 = bset(s8, off + 8, 32) in
  let s10 = bset(s9, off + 9, 49) in
  let s11 = bset(s10, off + 10, 32) in
  let s12 = bset(s11, off + 11, 49) in
  let s13 = bset(s12, off + 12, 34) in
  bset(s13, off + 13, 44);

// Write "\"  2  2\t2 1 \"" (14 bytes at off)
fn w_vals_ws(s:ints, off:int) -> ints =
  let s1 = bset(s, off, 34) in
  let s2 = bset(s1, off + 1, 32) in
  let s3 = bset(s2, off + 2, 32) in
  let s4 = bset(s3, off + 3, 50) in
  let s5 = bset(s4, off + 4, 32) in
  let s6 = bset(s5, off + 5, 32) in
  let s7 = bset(s6, off + 6, 50) in
  let s8 = bset(s7, off + 7, 9) in
  let s9 = bset(s8, off + 8, 50) in
  let s10 = bset(s9, off + 9, 32) in
  let s11 = bset(s10, off + 10, 49) in
  let s12 = bset(s11, off + 11, 32) in
  let s13 = bset(s12, off + 12, 34) in
  bset(s13, off + 13, 44);

// Check recorder
fn rec_ok(s:ints, idx:int) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let s1 = ints_set(s, 4096 + idx, 1) in
  ints_set(s1, 16001, passed + 1);

fn rec_fail(s:ints, idx:int) -> ints =
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 4096 + idx, 0) in
  ints_set(s1, 16003, ff == 0 ? idx + 1 : ff);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? rec_ok(s, idx) : rec_fail(s, idx);

fn expect_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, ints_get(s, 1, 0) == want ? 1 : 0);

// Group A: Framing, control bytes, quotes & values syntax (checks 1..21, idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_xpm(build_std_xpm(s), 57), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 1, 1, 1, 1, 2), 49), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 1, 2, 2, 3), 53), 2, 0);
fn t04(s:ints) -> ints =
  let s1 = bset(bset(build_std_xpm(s), 9, 13), 28, 9) in
  expect_err(parse_xpm(s1, 57), 3, 0);
fn t05(s:ints) -> ints =
  let s1 = bset(bset(build_std_xpm(s), 57, 32), 58, 10) in
  expect_err(parse_xpm(s1, 59), 4, 0);
fn t06(s:ints) -> ints = expect_err(parse_xpm(clear_buf(s), 0), 5, 1);
fn t07(s:ints) -> ints = expect_err(parse_xpm(build_std_xpm(s), 8), 6, 1);
fn t08(s:ints) -> ints = expect_err(parse_xpm(clear_buf(s), 2049), 7, 1);
fn t09(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 15, 0), 57), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 15, 7), 57), 9, 2);
fn t11(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 15, 127), 57), 10, 2);
fn t12(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 3, 66), 57), 11, 3);
fn t13(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 2, 88), 57), 12, 3);
fn t14(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 10, 120), 57), 13, 4);
fn t15(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 27, 32), 57), 14, 4);
fn t16(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 55, 32), 57), 15, 5);
fn t17(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 56, 32), 57), 16, 5);
fn t18(s:ints) -> ints =
  let s1 = bset(bset(build_std_xpm(s), 57, 125), 58, 59) in
  expect_err(parse_xpm(s1, 59), 17, 5);
fn t19(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 57, 88), 58), 18, 5);
fn t20(s:ints) -> ints = expect_err(parse_xpm(bset(build_std_xpm(s), 53, 32), 57), 19, 6);
fn t21(s:ints) -> ints =
  let s1 = w_close(w_decl(w_magic(clear_buf(s)), 10), 29) in
  expect_err(parse_xpm(s1, 31), 20, 7);

// Group B: Values semantics, anti-bomb caps & entry counts (checks 22..42, idx 21..41)
fn t22(s:ints) -> ints =
  // Only 3 integers: replace '1' with ' '
  expect_err(parse_xpm(bset(build_std_xpm(s), 36, 32), 57), 21, 7);
fn t23(s:ints) -> ints =
  // 5 integers: "2 2 2 1 1",
  let s1 = w_vals_5ints(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 41, 4), 57) in
  expect_err(parse_xpm(s2, 59), 22, 7);
fn t24(s:ints) -> ints =
  // Non-digit 'a' in values line
  expect_err(parse_xpm(bset(build_std_xpm(s), 30, 97), 57), 23, 7);
fn t25(s:ints) -> ints =
  // Integer overflow (> 100000): "999999 1 1 1"
  let s1 = w_decl(w_magic(clear_buf(s)), 10) in
  let s2 = bset(bset(bset(bset(bset(bset(bset(s1, 29, 34), 30, 57), 31, 57), 32, 57), 33, 57), 34, 57), 35, 57) in
  let s3 = bset(bset(bset(bset(bset(bset(bset(s2, 36, 32), 37, 49), 38, 32), 39, 49), 40, 32), 41, 49), 42, 34) in
  let s4 = w_close(w_entries(s3, 43, 2), 51) in
  expect_err(parse_xpm(s4, 53), 24, 7);
fn t26(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 0, 2, 2, 1, 4), 57), 25, 8);
fn t27(s:ints) -> ints =
  let s1 = w_vals_wover(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 43, 2), 51) in
  expect_err(parse_xpm(s2, 53), 26, 8);
fn t28(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 0, 2, 1, 2), 49), 27, 8);
fn t29(s:ints) -> ints =
  let s1 = w_vals_hover(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 43, 2), 51) in
  expect_err(parse_xpm(s2, 53), 28, 8);
fn t30(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 0, 1, 2), 49), 29, 9);
fn t31(s:ints) -> ints =
  let s1 = w_vals_nover(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 40, 2), 48) in
  expect_err(parse_xpm(s2, 50), 30, 9);
fn t32(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 2, 0, 4), 57), 31, 10);
fn t33(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 2, 3, 4), 57), 32, 10);
fn t34(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 2, 4, 4), 57), 33, 10);
fn t35(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 2, 1, 3), 53), 34, 11);
fn t36(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 2, 1, 5), 61), 35, 11);
fn t37(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 2, 1, 1, 2), 49), 36, 11);
fn t38(s:ints) -> ints = expect_err(parse_xpm(build_1d_xpm(s, 2, 1, 1, 1, 3), 53), 37, 11);
fn t39(s:ints) -> ints =
  // Valid exact max boundary: width=16384 height=1 ncolors=64 cpp=2 (65 entries -> 66 strings)
  let s1 = w_vals_max(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 44, 65), 304) in
  expect_err(parse_xpm(s2, 306), 38, 0);
fn t40(s:ints) -> ints =
  // Valid exact max width: 16384 1 1 1 (2 entries)
  let s1 = w_vals_wmax1(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 43, 2), 51) in
  expect_err(parse_xpm(s2, 53), 39, 0);
fn t41(s:ints) -> ints =
  // Valid multi-space/tab values line: "  2  2\t2 1 "
  let s1 = w_vals_ws(w_decl(w_magic(clear_buf(s)), 10), 29) in
  let s2 = w_close(w_entries(s1, 43, 4), 59) in
  expect_err(parse_xpm(s2, 61), 40, 0);
fn t42(s:ints) -> ints =
  // Extra '{' after closing "};"
  expect_err(parse_xpm(bset(build_std_xpm(s), 57, 123), 58), 41, 5);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1481657651);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
