// Pure-GS zero-libc Farandole Composer (.far) 98-byte header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/far-farandole-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1178686206)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;
fn put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v / 256) & 255);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// ---------------------------------------------------------------------------
// Header field validators
// ---------------------------------------------------------------------------
fn check_magic(s:ints) -> int =
  (rb(s, 0) == 70 && rb(s, 1) == 65 && rb(s, 2) == 82 && rb(s, 3) == 254) ? 1 : 0;

fn check_marker(s:ints) -> int =
  (rb(s, 44) == 13 && rb(s, 45) == 10 && rb(s, 46) == 26) ? 1 : 0;

fn check_name_step(s:ints, i:int, unused:int) -> ints =
  let c = rb(s, 4 + i) in
  (r(s, 1002) != 0) ? s :
  ((c == 0 || (c >= 32 && c <= 126)) ? s : w(s, 1002, 3));

fn check_onoff_step(s:ints, i:int, unused:int) -> ints =
  let v = rb(s, 50 + i) in
  let ac = r(s, 1006) in
  (r(s, 1002) != 0) ? s :
  ((v > 1) ? w(s, 1002, 6) : w(s, 1006, ac + v));

fn check_pan_step(s:ints, i:int, unused:int) -> ints =
  let v = rb(s, 76 + i) in
  (r(s, 1002) != 0) ? s :
  ((v > 15) ? w(s, 1002, 8) : s);

fn __l_check_song_text(s:ints) -> ints =
  let hlen = r(s, 1003) in
  let tlen = get_le16(s, 96) in
  (r(s, 1002) != 0) ? s :
  ((98 + tlen > hlen) ? w(s, 1002, 9) : w(s, 1007, tlen));

fn __l_check_pan(s:ints) -> ints =
  (r(s, 1002) != 0) ? s :
  __l_check_song_text(iterate(check_pan_step, 16, s, 0));

fn __l_check_tempo(s:ints) -> ints =
  let tempo = rb(s, 75) in
  (r(s, 1002) != 0) ? s :
  ((tempo < 1 || tempo > 15) ? w(s, 1002, 7) :
  __l_check_pan(w(s, 1005, tempo)));

fn __l_check_onoff(s:ints) -> ints =
  (r(s, 1002) != 0) ? s :
  __l_check_tempo(iterate(check_onoff_step, 16, s, 0));

fn __l_check_hlen(s:ints) -> ints =
  let blen = r(s, 1000) in
  let hlen = get_le16(s, 47) in
  let ver = rb(s, 49) in
  (r(s, 1002) != 0) ? s :
  ((check_marker(s) == 0) ? w(s, 1002, 4) :
  ((hlen < 98 || hlen > blen) ? w(s, 1002, 5) :
  __l_check_onoff(w(w(s, 1003, hlen), 1004, ver))));

fn __l_check_name(s:ints) -> ints =
  __l_check_hlen(iterate(check_name_step, 40, s, 0));

fn parse_far(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 1000, buf_len) in
  (buf_len < 98) ? w(s1, 1002, 1) :
  ((check_magic(s1) == 0) ? w(s1, 1002, 2) :
  __l_check_name(s1));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn set_pan_step(s:ints, i:int, val:int) -> ints = w(s, 76 + i, val);
fn set_onoff_step(s:ints, i:int, val:int) -> ints = w(s, 50 + i, val);

// Valid FAR: 98B header + 16B song text = 114B
fn fix_far_ok(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 70, 65, 82, 254) in      // "FAR\xFE"
  let s2 = put4(s1, 4, 84, 101, 115, 116) in                // "Test"
  let s3 = w(w(w(s2, 44, 13), 45, 10), 46, 26) in           // 0D 0A 1A
  let s4 = w(put_le16(s3, 47, 114), 49, 16) in              // header_len=114, ver=0x10
  let s5 = w(w(w(w(s4, 50, 1), 51, 1), 52, 1), 53, 1) in    // 4 channels on
  let s6 = w(s5, 75, 4) in                                  // default_tempo=4
  let s7 = iterate(set_pan_step, 16, s6, 8) in              // pan=8 for all 16
  put_le16(s7, 96, 16);                                     // song_text_len=16

// Minimal FAR: header_len=98, song_text_len=0, tempo=1, all channels off, pan=0
fn fix_far_min(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 70, 65, 82, 254) in
  let s2 = w(w(w(s1, 44, 13), 45, 10), 46, 26) in
  let s3 = w(put_le16(s2, 47, 98), 49, 0) in
  w(s3, 75, 1);

// Max valid FAR: all 16 channels on, pan=15, tempo=15, song_text_len=32, header_len=130
fn fix_far_max(s:ints) -> ints =
  let s1 = fix_far_ok(s) in
  let s2 = iterate(set_onoff_step, 16, s1, 1) in
  let s3 = iterate(set_pan_step, 16, s2, 15) in
  let s4 = w(s3, 75, 15) in
  put_le16(put_le16(s4, 47, 130), 96, 32);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_7(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 1002), 0)),
    2, eq(r(s, 1003), 114)),
    3, eq(r(s, 1004), 16)),
    4, eq(r(s, 1005), 4)),
    5, eq(r(s, 1006), 4)),
    6, eq(r(s, 1007), 16)),
    7, eq(r(s, 1000), 114));
fn run_c1_7(s:ints) -> ints = __l_c1_7(parse_far(fix_far_ok(s), 114));

fn __l_c8(s:ints) -> ints = rec(s, 8, (r(s, 1002) == 0 && r(s, 1003) == 98 && r(s, 1007) == 0) ? 1 : 0);
fn run_c8(s:ints) -> ints = __l_c8(parse_far(fix_far_min(s), 98));

fn __l_c9(s:ints) -> ints = rec(s, 9, (r(s, 1002) == 0 && r(s, 1006) == 16 && r(s, 1005) == 15) ? 1 : 0);
fn run_c9(s:ints) -> ints = __l_c9(parse_far(fix_far_max(s), 130));

fn __l_c10(s:ints) -> ints = rec(s, 10, eq(r(s, 1002), 0));
fn run_c10(s:ints) -> ints = __l_c10(parse_far(fix_far_ok(s), 200)); // extra payload after header

fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 1002), 0));
fn run_c11(s:ints) -> ints = __l_c11(parse_far(w(fix_far_ok(s), 43, 126), 114)); // '~' at end of name

fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1002), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_far(w(fix_far_ok(s), 4, 32), 114)); // ' ' at start of name

// Negative guards 13..42
fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1002), 1));
fn run_c13(s:ints) -> ints = __l_c13(parse_far(fix_far_ok(s), 0));

fn __l_c14(s:ints) -> ints = rec(s, 14, eq(r(s, 1002), 1));
fn run_c14(s:ints) -> ints = __l_c14(parse_far(fix_far_ok(s), 97));

fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 1002), 1));
fn run_c15(s:ints) -> ints = __l_c15(parse_far(fix_far_ok(s), 48));

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 2));
fn run_c16(s:ints) -> ints = __l_c16(parse_far(w(fix_far_ok(s), 0, 88), 114)); // bad byte 0

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 2));
fn run_c17(s:ints) -> ints = __l_c17(parse_far(w(fix_far_ok(s), 1, 88), 114)); // bad byte 1

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 2));
fn run_c18(s:ints) -> ints = __l_c18(parse_far(w(fix_far_ok(s), 2, 88), 114)); // bad byte 2

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 2));
fn run_c19(s:ints) -> ints = __l_c19(parse_far(w(fix_far_ok(s), 3, 255), 114)); // bad byte 3

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 3));
fn run_c20(s:ints) -> ints = __l_c20(parse_far(w(fix_far_ok(s), 4, 1), 114)); // ctrl in name start

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 3));
fn run_c21(s:ints) -> ints = __l_c21(parse_far(w(fix_far_ok(s), 43, 127), 114)); // DEL in name end

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 3));
fn run_c22(s:ints) -> ints = __l_c22(parse_far(w(fix_far_ok(s), 20, 200), 114)); // high byte in name

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 4));
fn run_c23(s:ints) -> ints = __l_c23(parse_far(w(fix_far_ok(s), 44, 0), 114)); // bad CR

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 4));
fn run_c24(s:ints) -> ints = __l_c24(parse_far(w(fix_far_ok(s), 45, 13), 114)); // bad LF

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 4));
fn run_c25(s:ints) -> ints = __l_c25(parse_far(w(fix_far_ok(s), 46, 27), 114)); // bad EOF

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 5));
fn run_c26(s:ints) -> ints = __l_c26(parse_far(put_le16(fix_far_ok(s), 47, 97), 114)); // header_len < 98

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 5));
fn run_c27(s:ints) -> ints = __l_c27(parse_far(put_le16(fix_far_ok(s), 47, 0), 114)); // header_len == 0

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 5));
fn run_c28(s:ints) -> ints = __l_c28(parse_far(put_le16(fix_far_ok(s), 47, 115), 114)); // header_len > buf_len

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 5));
fn run_c29(s:ints) -> ints = __l_c29(parse_far(put_le16(fix_far_ok(s), 47, 65535), 114)); // header_len max

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 6));
fn run_c30(s:ints) -> ints = __l_c30(parse_far(w(fix_far_ok(s), 50, 2), 114)); // on_off[0]=2

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 6));
fn run_c31(s:ints) -> ints = __l_c31(parse_far(w(fix_far_ok(s), 65, 255), 114)); // on_off[15]=255

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 6));
fn run_c32(s:ints) -> ints = __l_c32(parse_far(w(fix_far_ok(s), 57, 3), 114)); // on_off[7]=3

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 7));
fn run_c33(s:ints) -> ints = __l_c33(parse_far(w(fix_far_ok(s), 75, 0), 114)); // tempo=0

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 7));
fn run_c34(s:ints) -> ints = __l_c34(parse_far(w(fix_far_ok(s), 75, 16), 114)); // tempo=16

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 7));
fn run_c35(s:ints) -> ints = __l_c35(parse_far(w(fix_far_ok(s), 75, 255), 114)); // tempo=255

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 8));
fn run_c36(s:ints) -> ints = __l_c36(parse_far(w(fix_far_ok(s), 76, 16), 114)); // pan[0]=16

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 8));
fn run_c37(s:ints) -> ints = __l_c37(parse_far(w(fix_far_ok(s), 91, 255), 114)); // pan[15]=255

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 8));
fn run_c38(s:ints) -> ints = __l_c38(parse_far(w(fix_far_ok(s), 83, 17), 114)); // pan[7]=17

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 9));
fn run_c39(s:ints) -> ints = __l_c39(parse_far(put_le16(fix_far_ok(s), 96, 17), 114)); // 98+17=115 > 114

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 9));
fn run_c40(s:ints) -> ints = __l_c40(parse_far(put_le16(fix_far_min(s), 96, 1), 98)); // 98+1 > 98

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 9));
fn run_c41(s:ints) -> ints = __l_c41(parse_far(put_le16(fix_far_ok(s), 96, 65535), 114)); // overflow

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 5));
fn run_c42(s:ints) -> ints = __l_c42(parse_far(fix_far_ok(s), 113)); // header_len=114 > buf=113

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 1028) in
  (ok == 1) ? w(s, 1028, cur + 1) : w(s, 1029, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 1028) in
  let last_fail = r(s, 1029) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1178686206); // "FAR\xFE"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c18(run_c17(run_c16(run_c15(run_c14(run_c13(run_c12(run_c11(run_c10(run_c9(run_c8(run_c1_7(s))))))))))));
fn run_p2(s:ints) -> ints =
  run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(run_c19(s))))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(s))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
