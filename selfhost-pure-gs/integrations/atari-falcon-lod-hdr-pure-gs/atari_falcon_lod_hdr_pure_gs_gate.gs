// Atari Falcon DSP56001 .LOD ASCII loader object file validator
// (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated or oversized buffer (buf_len < 16 or buf_len > 256)
//   2 = non-printable control character (allowed: TAB 9, LF 10, CR 13, 32..126)
//   3 = missing or malformed _START header / module name
//   4 = missing _END terminator or invalid 4-hex-digit start address
//   5 = malformed _DATA space (not P/X/Y/L) or invalid 4-hex-digit load address
//   6 = invalid 24-bit hex word token (must be exactly 6 hex digits)
//   7 = unexpected token / trailing content after _END
//   8 = missing _DATA section or empty _DATA section (0 words)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_ok_chr(c:int) -> int = (is_ws(c) != 0 || (c >= 32 && c <= 126)) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_space_id(c:int) -> int = (c == 80 || c == 88 || c == 89 || c == 76) ? 1 : 0; // P X Y L

fn is_tok_end(s:ints, p:int, bl:int) -> int = (p >= bl || is_ws(r(s, p)) != 0) ? 1 : 0;

// Bounded token length (1..16, or 17 if longer)
fn tok_len(s:ints, p:int, bl:int) -> int =
  is_tok_end(s, p, bl) != 0 ? 0 :
  is_tok_end(s, p + 1, bl) != 0 ? 1 :
  is_tok_end(s, p + 2, bl) != 0 ? 2 :
  is_tok_end(s, p + 3, bl) != 0 ? 3 :
  is_tok_end(s, p + 4, bl) != 0 ? 4 :
  is_tok_end(s, p + 5, bl) != 0 ? 5 :
  is_tok_end(s, p + 6, bl) != 0 ? 6 :
  is_tok_end(s, p + 7, bl) != 0 ? 7 :
  is_tok_end(s, p + 8, bl) != 0 ? 8 :
  is_tok_end(s, p + 9, bl) != 0 ? 9 :
  is_tok_end(s, p + 10, bl) != 0 ? 10 :
  is_tok_end(s, p + 11, bl) != 0 ? 11 :
  is_tok_end(s, p + 12, bl) != 0 ? 12 :
  is_tok_end(s, p + 13, bl) != 0 ? 13 :
  is_tok_end(s, p + 14, bl) != 0 ? 14 :
  is_tok_end(s, p + 15, bl) != 0 ? 15 : 16;

// Keyword matchers (ASCII):
//   "_START" = 95, 83, 84, 65, 82, 84
//   "_DATA"  = 95, 68, 65, 84, 65
//   "_END"   = 95, 69, 78, 68
fn is_start(s:ints, p:int, tl:int) -> int =
  (tl == 6 && r(s, p) == 95 && r(s, p + 1) == 83 && r(s, p + 2) == 84 &&
   r(s, p + 3) == 65 && r(s, p + 4) == 82 && r(s, p + 5) == 84) ? 1 : 0;

fn is_data(s:ints, p:int, tl:int) -> int =
  (tl == 5 && r(s, p) == 95 && r(s, p + 1) == 68 && r(s, p + 2) == 65 &&
   r(s, p + 3) == 84 && r(s, p + 4) == 65) ? 1 : 0;

fn is_end(s:ints, p:int, tl:int) -> int =
  (tl == 4 && r(s, p) == 95 && r(s, p + 1) == 69 && r(s, p + 2) == 78 &&
   r(s, p + 3) == 68) ? 1 : 0;

fn is_hex4(s:ints, p:int, tl:int) -> int =
  (tl == 4 && is_hex(r(s, p)) != 0 && is_hex(r(s, p + 1)) != 0 &&
   is_hex(r(s, p + 2)) != 0 && is_hex(r(s, p + 3)) != 0) ? 1 : 0;

fn is_hex6(s:ints, p:int, tl:int) -> int =
  (tl == 6 && is_hex(r(s, p)) != 0 && is_hex(r(s, p + 1)) != 0 &&
   is_hex(r(s, p + 2)) != 0 && is_hex(r(s, p + 3)) != 0 &&
   is_hex(r(s, p + 4)) != 0 && is_hex(r(s, p + 5)) != 0) ? 1 : 0;

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

// Slots:
//   1024 = ok, 1025 = rc, 1026 = done
//   1027 = pos, 1028 = buf_len, 1029 = state (0..7)
//   1030 = data_cnt, 1031 = cur_words
fn handle_tok(s:ints, p:int, tl:int, st:int, dc:int, cw:int) -> ints =
  // State 0: expect _START
  (st == 0) ? ((is_start(s, p, tl) != 0) ? w(w(s, 1027, p + tl), 1029, 1) : set_err(s, 3)) :
  // State 1: expect module name (printable, not starting with '_')
  (st == 1) ? ((tl >= 1 && r(s, p) != 95) ? w(w(s, 1027, p + tl), 1029, 2) : set_err(s, 3)) :
  // State 2: expect _DATA (or _END fails with err=8)
  (st == 2) ? (
    (is_data(s, p, tl) != 0) ? w(w(s, 1027, p + tl), 1029, 3) :
    (is_end(s, p, tl) != 0) ? set_err(s, 8) : set_err(s, 7)
  ) :
  // State 3: expect memory space P/X/Y/L
  (st == 3) ? ((tl == 1 && is_space_id(r(s, p)) != 0) ? w(w(s, 1027, p + tl), 1029, 4) : set_err(s, 5)) :
  // State 4: expect 4-hex-digit load address
  (st == 4) ? ((is_hex4(s, p, tl) != 0) ? w(w(w(w(s, 1027, p + tl), 1029, 5), 1030, dc + 1), 1031, 0) : set_err(s, 5)) :
  // State 5: inside _DATA -> hex6 word, or new _DATA, or _END
  (st == 5) ? (
    (is_data(s, p, tl) != 0) ? ((cw == 0) ? set_err(s, 8) : w(w(s, 1027, p + tl), 1029, 3)) :
    (is_end(s, p, tl) != 0) ? ((cw == 0) ? set_err(s, 8) : w(w(s, 1027, p + tl), 1029, 6)) :
    (is_hex6(s, p, tl) != 0) ? w(w(s, 1027, p + tl), 1031, cw + 1) :
    set_err(s, 6)
  ) :
  // State 6: after _END -> expect 4-hex-digit start address
  (st == 6) ? ((is_hex4(s, p, tl) != 0) ? w(w(s, 1027, p + tl), 1029, 7) : set_err(s, 4)) :
  // State 7: done -> any extra token is trailing garbage
  set_err(s, 7);

fn step_char(s:ints, i:int) -> ints =
  (r(s, 1026) != 0 || i >= r(s, 1028)) ? s :
  (is_ok_chr(r(s, i)) == 0) ? set_err(s, 2) : s;

fn step_eof(s:ints, st:int) -> ints =
  (st == 7) ? set_ok(s) :
  (st == 0 || st == 1) ? set_err(s, 3) :
  (st == 3 || st == 4) ? set_err(s, 5) :
  (st == 2 || (st == 5 && r(s, 1031) == 0)) ? set_err(s, 8) :
  set_err(s, 4);

fn step_tok(s:ints, i:int) -> ints =
  (r(s, 1026) != 0) ? s :
  (r(s, 1027) >= r(s, 1028)) ? step_eof(s, r(s, 1029)) :
  (is_ws(r(s, r(s, 1027))) != 0) ? w(s, 1027, r(s, 1027) + 1) :
  handle_tok(s, r(s, 1027), tok_len(s, r(s, 1027), r(s, 1028)), r(s, 1029), r(s, 1030), r(s, 1031));

fn run_toks(s:ints) -> ints =
  (r(s, 1026) != 0) ? s : iterate(step_tok, 256, s);

fn parse_lod(s:ints, buf_len:int) -> ints =
  (buf_len < 16 || buf_len > 256) ? set_err(s, 1) :
  run_toks(iterate(step_char, 256,
    w(w(w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, 0), 1028, buf_len), 1029, 0), 1030, 0), 1031, 0)));

fn put4(s:ints, i:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, i, v0), i + 1, v1), i + 2, v2), i + 3, v3);

// Canonical valid 39-byte DSP56001 .LOD template:
//   "_START TEST\n_DATA P 0000\n000000\n_END 0000\n"
//   0..6:   "_START " (95,83,84,65,82,84,32)
//   7..11:  "TEST\n"  (84,69,83,84,10)
//   12..17: "_DATA "  (95,68,65,84,65,32)
//   18..19: "P "      (80,32)
//   20..24: "0000\n"  (48,48,48,48,10)
//   25..31: "000000\n"(48,48,48,48,48,48,10)
//   32..36: "_END "   (95,69,78,68,32)
//   37..41: "0000\n"  (48,48,48,48,10)  -> len = 42
fn tpl(s:ints) -> ints =
  put4(
    put4(
      put4(
        put4(
          put4(
            put4(
              put4(
                put4(
                  put4(
                    put4(w(w(s, 40, 48), 41, 10), 0, 95, 83, 84, 65),
                    4, 82, 84, 32, 84),
                  8, 69, 83, 84, 10),
                12, 95, 68, 65, 84),
              16, 65, 32, 80, 32),
            20, 48, 48, 48, 48),
          24, 10, 48, 48, 48),
        28, 48, 48, 48, 10),
      32, 95, 69, 78, 68),
    36, 32, 48, 48, 48);

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- 16 valid cases (0..15) ---
fn t00(s:ints) -> ints = rec(parse_lod(tpl(s), 42), 0, 1, 0);                        // P space
fn t01(s:ints) -> ints = rec(parse_lod(w(tpl(s), 18, 88), 42), 1, 1, 0);              // X space
fn t02(s:ints) -> ints = rec(parse_lod(w(tpl(s), 18, 89), 42), 2, 1, 0);              // Y space
fn t03(s:ints) -> ints = rec(parse_lod(w(tpl(s), 18, 76), 42), 3, 1, 0);              // L space
fn t04(s:ints) -> ints = rec(parse_lod(tpl(s), 41), 4, 1, 0);                         // no trailing LF
fn t05(s:ints) -> ints = rec(parse_lod(w(tpl(s), 11, 9), 42), 5, 1, 0);               // TAB separator
fn t06(s:ints) -> ints = rec(parse_lod(w(tpl(s), 11, 13), 42), 6, 1, 0);              // CR separator
fn t07(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 25, 65, 66, 67, 68), 42), 7, 1, 0); // uppercase hex ABCD00
fn t08(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 25, 97, 98, 99, 100), 42), 8, 1, 0); // lowercase hex abcd00
fn t09(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 20, 70, 70, 70, 70), 42), 9, 1, 0); // addr FFFF
fn t10(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 37, 102, 57, 65, 48), 42), 10, 1, 0); // _END f9A0
fn t11(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 25, 49, 50, 51, 52), 42), 11, 1, 0); // word 123400
fn t12(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 7, 70, 65, 76, 67), 42), 12, 1, 0);  // module FALC
fn t13(s:ints) -> ints = rec(parse_lod(w(w(tpl(s), 24, 32), 31, 32), 42), 13, 1, 0);    // single-line spaces
// Easier: build 2-word template for t14 and 2-section template for t15 cleanly:
fn t14_ok(s:ints) -> ints =
  rec(parse_lod(put4(put4(put4(put4(tpl(s), 32, 48, 48, 48, 48), 36, 48, 48, 10, 95), 40, 69, 78, 68, 32), 44, 48, 48, 48, 48), 48), 14, 1, 0);
fn t15(s:ints) -> ints =
  rec(parse_lod(
    put4(
      put4(
        put4(
          put4(
            put4(
              put4(
                put4(w(tpl(s), 60, 48), 32, 95, 68, 65, 84),
                36, 65, 32, 88, 32),
              40, 48, 48, 49, 48),
            44, 10, 49, 50, 51),
          48, 52, 53, 54, 10),
        52, 95, 69, 78, 68),
      56, 32, 48, 48, 49),
    61), 15, 1, 0);

// --- 14 header / char / terminator error cases (16..29) ---
fn t16(s:ints) -> ints = rec(parse_lod(tpl(s), 0), 16, 0, 1);
fn t17(s:ints) -> ints = rec(parse_lod(tpl(s), 15), 17, 0, 1);
fn t18(s:ints) -> ints = rec(parse_lod(tpl(s), 257), 18, 0, 1);
fn t19(s:ints) -> ints = rec(parse_lod(w(tpl(s), 7, 1), 42), 19, 0, 2);     // ctrl 0x01
fn t20(s:ints) -> ints = rec(parse_lod(w(tpl(s), 10, 127), 42), 20, 0, 2);  // DEL 0x7F
fn t21(s:ints) -> ints = rec(parse_lod(w(tpl(s), 25, 0), 42), 21, 0, 2);    // NUL 0x00
fn t22(s:ints) -> ints = rec(parse_lod(w(tpl(s), 0, 88), 42), 22, 0, 3);    // XSTART
fn t23(s:ints) -> ints = rec(parse_lod(w(tpl(s), 7, 95), 42), 23, 0, 3);    // module starts with _
fn t24(s:ints) -> ints = rec(parse_lod(tpl(s), 31), 24, 0, 4);              // truncated before _END
fn t25(s:ints) -> ints = rec(parse_lod(w(tpl(s), 37, 71), 42), 25, 0, 4);   // _END G000
fn t26(s:ints) -> ints = rec(parse_lod(tpl(s), 40), 26, 0, 4);              // _END 000 (3 hex)
fn t27(s:ints) -> ints = rec(parse_lod(w(tpl(s), 33, 88), 42), 27, 0, 6);   // _XND inside _DATA -> bad hex word
fn t28(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 37, 48, 48, 48, 48), 37), 28, 0, 4); // missing _END addr
fn t29(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 37, 48, 48, 48, 90), 42), 29, 0, 4); // _END 000Z

// --- 14 _DATA / hex / trailing error cases (30..43) ---
fn t30(s:ints) -> ints = rec(parse_lod(w(tpl(s), 18, 90), 42), 30, 0, 5);   // bad space Z
fn t31(s:ints) -> ints = rec(parse_lod(w(tpl(s), 18, 112), 42), 31, 0, 5);  // lowercase p
fn t32(s:ints) -> ints = rec(parse_lod(w(tpl(s), 20, 71), 42), 32, 0, 5);   // bad addr G000
fn t33(s:ints) -> ints = rec(parse_lod(tpl(s), 23), 33, 0, 5);              // 3-digit addr
fn t34(s:ints) -> ints = rec(parse_lod(w(tpl(s), 25, 71), 42), 34, 0, 6);   // G00000
fn t35(s:ints) -> ints = rec(parse_lod(w(tpl(s), 30, 90), 42), 35, 0, 6);   // 00000Z
fn t36(s:ints) -> ints = rec(parse_lod(w(tpl(s), 29, 32), 42), 36, 0, 6);   // 4-hex word "0000"
fn t37(s:ints) -> ints = rec(parse_lod(w(tpl(s), 24, 48), 42), 37, 0, 5);   // addr glued to word -> bad addr
fn t38(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 42, 48, 48, 48, 48), 46), 38, 0, 7); // trailing after _END
fn t39(s:ints) -> ints = rec(parse_lod(put4(tpl(s), 12, 70, 79, 79, 32), 42), 39, 0, 7); // FOO instead of _DATA
fn t40(s:ints) -> ints = rec(parse_lod(put4(put4(tpl(s), 12, 95, 69, 78, 68), 16, 32, 48, 48, 48), 21), 40, 0, 8); // _END without _DATA
fn t41(s:ints) -> ints = rec(parse_lod(put4(put4(tpl(s), 25, 95, 69, 78, 68), 29, 32, 48, 48, 48), 34), 41, 0, 8); // empty _DATA before _END
fn t42(s:ints) -> ints = rec(parse_lod(put4(put4(tpl(s), 25, 95, 68, 65, 84), 29, 65, 32, 80, 32), 42), 42, 0, 8); // empty _DATA before _DATA
fn t43(s:ints) -> ints = rec(parse_lod(w(w(tpl(s), 42, 88), 41, 32), 43), 43, 0, 7);     // trailing X after _END

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14_ok(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1146310705);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
