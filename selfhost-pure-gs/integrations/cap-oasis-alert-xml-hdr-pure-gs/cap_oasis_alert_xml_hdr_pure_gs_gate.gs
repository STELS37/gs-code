// cap_oasis_alert_xml_hdr_pure_gs_gate.gs
// Pure-GS zero-libc OASIS Common Alerting Protocol v1.2 XML framing validator.
// Validates optional <?xml ...?> prolog, root <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">,
// required balanced <identifier>, <sender>, <sent> (ISO 8601), <status>, <msgType>, <scope>,
// closing </alert>, and rejects XXE <!ENTITY, <script, control bytes, bad enums, unbalanced tags.
// Output header at s[0..4]: MAGIC=0x43415031 ("CAP1"), PASS, FAIL, TOTAL, ALL_OK.
// Scratch status at s[10], doc len at s[11], scan temp at s[12..28].
// Per-case actual status at s[100..143]. Scratch XML buffer at s[1000..1511].

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn is_ws(c: int) -> int =
  c == 32 ? 1 : c == 9 ? 1 : c == 10 ? 1 : c == 13 ? 1 : 0;

fn is_digit(c: int) -> int =
  c >= 48 ? (c <= 57 ? 1 : 0) : 0;

fn is_ctrl_bad(c: int) -> int =
  c == 127 ? 1 :
  c < 32 ? (is_ws(c) == 1 ? 0 : 1) : 0;

fn p_xml(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 63), off + 2, 120), off + 3, 109), off + 4, 108), off + 5, 32), off + 6, 118), off + 7, 101), off + 8, 114), off + 9, 115), off + 10, 105), off + 11, 111) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 61), off + 14, 34), off + 15, 49), off + 16, 46), off + 17, 48), off + 18, 34), off + 19, 63), off + 20, 62);

fn p_xml_utf8(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 63), off + 2, 120), off + 3, 109), off + 4, 108), off + 5, 32), off + 6, 118), off + 7, 101), off + 8, 114), off + 9, 115), off + 10, 105), off + 11, 111) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 61), off + 14, 34), off + 15, 49), off + 16, 46), off + 17, 48), off + 18, 34), off + 19, 32), off + 20, 101), off + 21, 110), off + 22, 99), off + 23, 111) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 100), off + 25, 105), off + 26, 110), off + 27, 103), off + 28, 61), off + 29, 34), off + 30, 85), off + 31, 84), off + 32, 70), off + 33, 45), off + 34, 56), off + 35, 34) in
  setb(setb(s, off + 36, 63), off + 37, 62);

fn p_xml_open(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 63), off + 2, 120), off + 3, 109), off + 4, 108), off + 5, 32), off + 6, 118), off + 7, 101), off + 8, 114), off + 9, 115), off + 10, 105), off + 11, 111) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 61), off + 14, 34), off + 15, 49), off + 16, 46), off + 17, 48), off + 18, 34), off + 19, 32);

fn p_root(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 97), off + 2, 108), off + 3, 101), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 120), off + 8, 109), off + 9, 108), off + 10, 110), off + 11, 115) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 61), off + 13, 34), off + 14, 117), off + 15, 114), off + 16, 110), off + 17, 58), off + 18, 111), off + 19, 97), off + 20, 115), off + 21, 105), off + 22, 115), off + 23, 58) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 110), off + 25, 97), off + 26, 109), off + 27, 101), off + 28, 115), off + 29, 58), off + 30, 116), off + 31, 99), off + 32, 58), off + 33, 101), off + 34, 109), off + 35, 101) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 36, 114), off + 37, 103), off + 38, 101), off + 39, 110), off + 40, 99), off + 41, 121), off + 42, 58), off + 43, 99), off + 44, 97), off + 45, 112), off + 46, 58), off + 47, 49) in
  setb(setb(setb(setb(s, off + 48, 46), off + 49, 50), off + 50, 34), off + 51, 62);

fn p_root_badns(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 97), off + 2, 108), off + 3, 101), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 120), off + 8, 109), off + 9, 108), off + 10, 110), off + 11, 115) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 61), off + 13, 34), off + 14, 117), off + 15, 114), off + 16, 110), off + 17, 58), off + 18, 119), off + 19, 114), off + 20, 111), off + 21, 110), off + 22, 103), off + 23, 58) in
  setb(setb(setb(setb(setb(s, off + 24, 49), off + 25, 46), off + 26, 48), off + 27, 34), off + 28, 62);

fn p_root_nons(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 97), off + 2, 108), off + 3, 101), off + 4, 114), off + 5, 116), off + 6, 62);

fn p_root_msg(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 101), off + 3, 115), off + 4, 115), off + 5, 97), off + 6, 103), off + 7, 101), off + 8, 62);

fn p_end(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 47), off + 2, 97), off + 3, 108), off + 4, 101), off + 5, 114), off + 6, 116), off + 7, 62);

fn p_end_bad(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 47), off + 2, 97), off + 3, 108), off + 4, 101), off + 5, 114), off + 6, 116), off + 7, 115), off + 8, 62);

fn p_id(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 105), off + 2, 100), off + 3, 101), off + 4, 110), off + 5, 116), off + 6, 105), off + 7, 102), off + 8, 105), off + 9, 101), off + 10, 114), off + 11, 62) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 73), off + 13, 68), off + 14, 45), off + 15, 49), off + 16, 60), off + 17, 47), off + 18, 105), off + 19, 100), off + 20, 101), off + 21, 110), off + 22, 116), off + 23, 105) in
  setb(setb(setb(setb(setb(s, off + 24, 102), off + 25, 105), off + 26, 101), off + 27, 114), off + 28, 62);

fn p_id_empty(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 105), off + 2, 100), off + 3, 101), off + 4, 110), off + 5, 116), off + 6, 105), off + 7, 102), off + 8, 105), off + 9, 101), off + 10, 114), off + 11, 62) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 60), off + 13, 47), off + 14, 105), off + 15, 100), off + 16, 101), off + 17, 110), off + 18, 116), off + 19, 105), off + 20, 102), off + 21, 105), off + 22, 101), off + 23, 114) in
  setb(s, off + 24, 62);

fn p_snd(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 100), off + 5, 101), off + 6, 114), off + 7, 62), off + 8, 97), off + 9, 64), off + 10, 98), off + 11, 46) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 111), off + 13, 114), off + 14, 103), off + 15, 60), off + 16, 47), off + 17, 115), off + 18, 101), off + 19, 110), off + 20, 100), off + 21, 101), off + 22, 114), off + 23, 62);

fn p_snd_empty(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 100), off + 5, 101), off + 6, 114), off + 7, 62), off + 8, 60), off + 9, 47), off + 10, 115), off + 11, 101) in
  setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 100), off + 14, 101), off + 15, 114), off + 16, 62);

fn p_snt_z(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 49) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 45), off + 14, 50), off + 15, 54), off + 16, 84), off + 17, 48), off + 18, 53), off + 19, 58), off + 20, 53), off + 21, 51), off + 22, 58), off + 23, 48) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 90), off + 26, 60), off + 27, 47), off + 28, 115), off + 29, 101), off + 30, 110), off + 31, 116), off + 32, 62);

fn p_snt_p(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 49) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 45), off + 14, 50), off + 15, 54), off + 16, 84), off + 17, 48), off + 18, 53), off + 19, 58), off + 20, 53), off + 21, 51), off + 22, 58), off + 23, 48) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 43), off + 26, 48), off + 27, 51), off + 28, 58), off + 29, 48), off + 30, 48), off + 31, 60), off + 32, 47), off + 33, 115), off + 34, 101), off + 35, 110) in
  setb(setb(s, off + 36, 116), off + 37, 62);

fn p_snt_m(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 48) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 49), off + 13, 45), off + 14, 48), off + 15, 49), off + 16, 84), off + 17, 48), off + 18, 48), off + 19, 58), off + 20, 48), off + 21, 48), off + 22, 58), off + 23, 48) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 45), off + 26, 48), off + 27, 53), off + 28, 58), off + 29, 48), off + 30, 48), off + 31, 60), off + 32, 47), off + 33, 115), off + 34, 101), off + 35, 110) in
  setb(setb(s, off + 36, 116), off + 37, 62);

fn p_snt_short(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 49) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 45), off + 14, 50), off + 15, 54), off + 16, 60), off + 17, 47), off + 18, 115), off + 19, 101), off + 20, 110), off + 21, 116), off + 22, 62);

fn p_snt_sep(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 47), off + 11, 49) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 47), off + 14, 50), off + 15, 54), off + 16, 84), off + 17, 48), off + 18, 53), off + 19, 58), off + 20, 53), off + 21, 51), off + 22, 58), off + 23, 48) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 90), off + 26, 60), off + 27, 47), off + 28, 115), off + 29, 101), off + 30, 110), off + 31, 116), off + 32, 62);

fn p_snt_not(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 49) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 45), off + 14, 50), off + 15, 54), off + 16, 32), off + 17, 48), off + 18, 53), off + 19, 58), off + 20, 53), off + 21, 51), off + 22, 58), off + 23, 48) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 90), off + 26, 60), off + 27, 47), off + 28, 115), off + 29, 101), off + 30, 110), off + 31, 116), off + 32, 62);

fn p_snt_tz(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 101), off + 3, 110), off + 4, 116), off + 5, 62), off + 6, 50), off + 7, 48), off + 8, 50), off + 9, 54), off + 10, 45), off + 11, 49) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 50), off + 13, 45), off + 14, 50), off + 15, 54), off + 16, 84), off + 17, 48), off + 18, 53), off + 19, 58), off + 20, 53), off + 21, 51), off + 22, 58), off + 23, 48) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 48), off + 25, 88), off + 26, 60), off + 27, 47), off + 28, 115), off + 29, 101), off + 30, 110), off + 31, 116), off + 32, 62);

fn p_st_actual(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 65), off + 9, 99), off + 10, 116), off + 11, 117) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 108), off + 14, 60), off + 15, 47), off + 16, 115), off + 17, 116), off + 18, 97), off + 19, 116), off + 20, 117), off + 21, 115), off + 22, 62);

fn p_st_exercise(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 69), off + 9, 120), off + 10, 101), off + 11, 114) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 99), off + 13, 105), off + 14, 115), off + 15, 101), off + 16, 60), off + 17, 47), off + 18, 115), off + 19, 116), off + 20, 97), off + 21, 116), off + 22, 117), off + 23, 115) in
  setb(s, off + 24, 62);

fn p_st_system(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 83), off + 9, 121), off + 10, 115), off + 11, 116) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 101), off + 13, 109), off + 14, 60), off + 15, 47), off + 16, 115), off + 17, 116), off + 18, 97), off + 19, 116), off + 20, 117), off + 21, 115), off + 22, 62);

fn p_st_test(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 84), off + 9, 101), off + 10, 115), off + 11, 116) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 60), off + 13, 47), off + 14, 115), off + 15, 116), off + 16, 97), off + 17, 116), off + 18, 117), off + 19, 115), off + 20, 62);

fn p_st_draft(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 68), off + 9, 114), off + 10, 97), off + 11, 102) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 60), off + 14, 47), off + 15, 115), off + 16, 116), off + 17, 97), off + 18, 116), off + 19, 117), off + 20, 115), off + 21, 62);

fn p_st_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 116), off + 3, 97), off + 4, 116), off + 5, 117), off + 6, 115), off + 7, 62), off + 8, 82), off + 9, 101), off + 10, 97), off + 11, 108) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 60), off + 13, 47), off + 14, 115), off + 15, 116), off + 16, 97), off + 17, 116), off + 18, 117), off + 19, 115), off + 20, 62);

fn p_mt_alert(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 65), off + 10, 108), off + 11, 101) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 114), off + 13, 116), off + 14, 60), off + 15, 47), off + 16, 109), off + 17, 115), off + 18, 103), off + 19, 84), off + 20, 121), off + 21, 112), off + 22, 101), off + 23, 62);

fn p_mt_update(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 85), off + 10, 112), off + 11, 100) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 116), off + 14, 101), off + 15, 60), off + 16, 47), off + 17, 109), off + 18, 115), off + 19, 103), off + 20, 84), off + 21, 121), off + 22, 112), off + 23, 101) in
  setb(s, off + 24, 62);

fn p_mt_cancel(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 67), off + 10, 97), off + 11, 110) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 99), off + 13, 101), off + 14, 108), off + 15, 60), off + 16, 47), off + 17, 109), off + 18, 115), off + 19, 103), off + 20, 84), off + 21, 121), off + 22, 112), off + 23, 101) in
  setb(s, off + 24, 62);

fn p_mt_ack(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 65), off + 10, 99), off + 11, 107) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 60), off + 13, 47), off + 14, 109), off + 15, 115), off + 16, 103), off + 17, 84), off + 18, 121), off + 19, 112), off + 20, 101), off + 21, 62);

fn p_mt_error(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 69), off + 10, 114), off + 11, 114) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 111), off + 13, 114), off + 14, 60), off + 15, 47), off + 16, 109), off + 17, 115), off + 18, 103), off + 19, 84), off + 20, 121), off + 21, 112), off + 22, 101), off + 23, 62);

fn p_mt_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 109), off + 2, 115), off + 3, 103), off + 4, 84), off + 5, 121), off + 6, 112), off + 7, 101), off + 8, 62), off + 9, 87), off + 10, 97), off + 11, 114) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 60), off + 14, 47), off + 15, 109), off + 16, 115), off + 17, 103), off + 18, 84), off + 19, 121), off + 20, 112), off + 21, 101), off + 22, 62);

fn p_sc_public(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 99), off + 3, 111), off + 4, 112), off + 5, 101), off + 6, 62), off + 7, 80), off + 8, 117), off + 9, 98), off + 10, 108), off + 11, 105) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 99), off + 13, 60), off + 14, 47), off + 15, 115), off + 16, 99), off + 17, 111), off + 18, 112), off + 19, 101), off + 20, 62);

fn p_sc_restricted(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 99), off + 3, 111), off + 4, 112), off + 5, 101), off + 6, 62), off + 7, 82), off + 8, 101), off + 9, 115), off + 10, 116), off + 11, 114) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 105), off + 13, 99), off + 14, 116), off + 15, 101), off + 16, 100), off + 17, 60), off + 18, 47), off + 19, 115), off + 20, 99), off + 21, 111), off + 22, 112), off + 23, 101) in
  setb(s, off + 24, 62);

fn p_sc_private(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 99), off + 3, 111), off + 4, 112), off + 5, 101), off + 6, 62), off + 7, 80), off + 8, 114), off + 9, 105), off + 10, 118), off + 11, 97) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 60), off + 15, 47), off + 16, 115), off + 17, 99), off + 18, 111), off + 19, 112), off + 20, 101), off + 21, 62);

fn p_sc_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 99), off + 3, 111), off + 4, 112), off + 5, 101), off + 6, 62), off + 7, 71), off + 8, 108), off + 9, 111), off + 10, 98), off + 11, 97) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 108), off + 13, 60), off + 14, 47), off + 15, 115), off + 16, 99), off + 17, 111), off + 18, 112), off + 19, 101), off + 20, 62);

fn p_note(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 110), off + 2, 111), off + 3, 116), off + 4, 101), off + 5, 62), off + 6, 111), off + 7, 107), off + 8, 60), off + 9, 47), off + 10, 110), off + 11, 111) in
  setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 62);

fn p_entity(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 33), off + 2, 69), off + 3, 78), off + 4, 84), off + 5, 73), off + 6, 84), off + 7, 89), off + 8, 32), off + 9, 120), off + 10, 32), off + 11, 83) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 89), off + 13, 83), off + 14, 84), off + 15, 69), off + 16, 77), off + 17, 32), off + 18, 34), off + 19, 102), off + 20, 105), off + 21, 108), off + 22, 101), off + 23, 58) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 47), off + 25, 47), off + 26, 47), off + 27, 101), off + 28, 116), off + 29, 99), off + 30, 47), off + 31, 112), off + 32, 97), off + 33, 115), off + 34, 115), off + 35, 119) in
  setb(setb(setb(s, off + 36, 100), off + 37, 34), off + 38, 62);

fn p_script(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 115), off + 2, 99), off + 3, 114), off + 4, 105), off + 5, 112), off + 6, 116), off + 7, 62), off + 8, 120), off + 9, 60), off + 10, 47), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 99), off + 13, 114), off + 14, 105), off + 15, 112), off + 16, 116), off + 17, 62);

fn p_script_hi(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 83), off + 2, 67), off + 3, 82), off + 4, 73), off + 5, 80), off + 6, 84), off + 7, 62), off + 8, 120), off + 9, 60), off + 10, 47), off + 11, 83) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 67), off + 13, 82), off + 14, 73), off + 15, 80), off + 16, 84), off + 17, 62);

fn p_broken(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(s, off + 0, 60), off + 1, 98), off + 2, 114), off + 3, 111), off + 4, 107), off + 5, 101), off + 6, 110);

fn p_trail_ws(s: ints, off: int) -> ints =
  setb(setb(setb(s, off + 0, 10), off + 1, 32), off + 2, 32);

fn m_xml_decl(s: ints, off: int, n: int) -> int =
  off + 6 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 63 ? 0 :
  b(s, off + 2) != 120 ? 0 :
  b(s, off + 3) != 109 ? 0 :
  b(s, off + 4) != 108 ? 0 :
  b(s, off + 5) != 32 ? 0 : 1;

fn m_xml_end(s: ints, off: int, n: int) -> int =
  off + 2 > n ? 0 :
  b(s, off + 0) != 63 ? 0 :
  b(s, off + 1) != 62 ? 0 : 1;

fn m_entity(s: ints, off: int, n: int) -> int =
  off + 8 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 33 ? 0 :
  b(s, off + 2) != 69 ? 0 :
  b(s, off + 3) != 78 ? 0 :
  b(s, off + 4) != 84 ? 0 :
  b(s, off + 5) != 73 ? 0 :
  b(s, off + 6) != 84 ? 0 :
  b(s, off + 7) != 89 ? 0 : 1;

fn m_script_lo(s: ints, off: int, n: int) -> int =
  off + 7 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 99 ? 0 :
  b(s, off + 3) != 114 ? 0 :
  b(s, off + 4) != 105 ? 0 :
  b(s, off + 5) != 112 ? 0 :
  b(s, off + 6) != 116 ? 0 : 1;

fn m_script_hi(s: ints, off: int, n: int) -> int =
  off + 7 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 83 ? 0 :
  b(s, off + 2) != 67 ? 0 :
  b(s, off + 3) != 82 ? 0 :
  b(s, off + 4) != 73 ? 0 :
  b(s, off + 5) != 80 ? 0 :
  b(s, off + 6) != 84 ? 0 : 1;

fn m_root_open(s: ints, off: int, n: int) -> int =
  off + 52 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 97 ? 0 :
  b(s, off + 2) != 108 ? 0 :
  b(s, off + 3) != 101 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 32 ? 0 :
  b(s, off + 7) != 120 ? 0 :
  b(s, off + 8) != 109 ? 0 :
  b(s, off + 9) != 108 ? 0 :
  b(s, off + 10) != 110 ? 0 :
  b(s, off + 11) != 115 ? 0 :
  b(s, off + 12) != 61 ? 0 :
  b(s, off + 13) != 34 ? 0 :
  b(s, off + 14) != 117 ? 0 :
  b(s, off + 15) != 114 ? 0 :
  b(s, off + 16) != 110 ? 0 :
  b(s, off + 17) != 58 ? 0 :
  b(s, off + 18) != 111 ? 0 :
  b(s, off + 19) != 97 ? 0 :
  b(s, off + 20) != 115 ? 0 :
  b(s, off + 21) != 105 ? 0 :
  b(s, off + 22) != 115 ? 0 :
  b(s, off + 23) != 58 ? 0 :
  b(s, off + 24) != 110 ? 0 :
  b(s, off + 25) != 97 ? 0 :
  b(s, off + 26) != 109 ? 0 :
  b(s, off + 27) != 101 ? 0 :
  b(s, off + 28) != 115 ? 0 :
  b(s, off + 29) != 58 ? 0 :
  b(s, off + 30) != 116 ? 0 :
  b(s, off + 31) != 99 ? 0 :
  b(s, off + 32) != 58 ? 0 :
  b(s, off + 33) != 101 ? 0 :
  b(s, off + 34) != 109 ? 0 :
  b(s, off + 35) != 101 ? 0 :
  b(s, off + 36) != 114 ? 0 :
  b(s, off + 37) != 103 ? 0 :
  b(s, off + 38) != 101 ? 0 :
  b(s, off + 39) != 110 ? 0 :
  b(s, off + 40) != 99 ? 0 :
  b(s, off + 41) != 121 ? 0 :
  b(s, off + 42) != 58 ? 0 :
  b(s, off + 43) != 99 ? 0 :
  b(s, off + 44) != 97 ? 0 :
  b(s, off + 45) != 112 ? 0 :
  b(s, off + 46) != 58 ? 0 :
  b(s, off + 47) != 49 ? 0 :
  b(s, off + 48) != 46 ? 0 :
  b(s, off + 49) != 50 ? 0 :
  b(s, off + 50) != 34 ? 0 :
  b(s, off + 51) != 62 ? 0 : 1;

fn m_root_close(s: ints, off: int, n: int) -> int =
  off + 8 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 47 ? 0 :
  b(s, off + 2) != 97 ? 0 :
  b(s, off + 3) != 108 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 116 ? 0 :
  b(s, off + 7) != 62 ? 0 : 1;

fn m_id_o(s: ints, off: int, n: int) -> int =
  off + 12 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 105 ? 0 :
  b(s, off + 2) != 100 ? 0 :
  b(s, off + 3) != 101 ? 0 :
  b(s, off + 4) != 110 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 105 ? 0 :
  b(s, off + 7) != 102 ? 0 :
  b(s, off + 8) != 105 ? 0 :
  b(s, off + 9) != 101 ? 0 :
  b(s, off + 10) != 114 ? 0 :
  b(s, off + 11) != 62 ? 0 : 1;

fn m_id_c(s: ints, off: int, n: int) -> int =
  off + 13 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 47 ? 0 :
  b(s, off + 2) != 105 ? 0 :
  b(s, off + 3) != 100 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 110 ? 0 :
  b(s, off + 6) != 116 ? 0 :
  b(s, off + 7) != 105 ? 0 :
  b(s, off + 8) != 102 ? 0 :
  b(s, off + 9) != 105 ? 0 :
  b(s, off + 10) != 101 ? 0 :
  b(s, off + 11) != 114 ? 0 :
  b(s, off + 12) != 62 ? 0 : 1;

fn m_snd_o(s: ints, off: int, n: int) -> int =
  off + 8 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 110 ? 0 :
  b(s, off + 4) != 100 ? 0 :
  b(s, off + 5) != 101 ? 0 :
  b(s, off + 6) != 114 ? 0 :
  b(s, off + 7) != 62 ? 0 : 1;

fn m_snd_c(s: ints, off: int, n: int) -> int =
  off + 9 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 47 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 101 ? 0 :
  b(s, off + 4) != 110 ? 0 :
  b(s, off + 5) != 100 ? 0 :
  b(s, off + 6) != 101 ? 0 :
  b(s, off + 7) != 114 ? 0 :
  b(s, off + 8) != 62 ? 0 : 1;

fn m_snt_o(s: ints, off: int, n: int) -> int =
  off + 6 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 110 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 62 ? 0 : 1;

fn m_snt_c(s: ints, off: int, n: int) -> int =
  off + 7 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 47 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 101 ? 0 :
  b(s, off + 4) != 110 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 62 ? 0 : 1;

fn m_st_o(s: ints, off: int, n: int) -> int =
  off + 8 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 116 ? 0 :
  b(s, off + 3) != 97 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 117 ? 0 :
  b(s, off + 6) != 115 ? 0 :
  b(s, off + 7) != 62 ? 0 : 1;

fn m_mt_o(s: ints, off: int, n: int) -> int =
  off + 9 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 109 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 103 ? 0 :
  b(s, off + 4) != 84 ? 0 :
  b(s, off + 5) != 121 ? 0 :
  b(s, off + 6) != 112 ? 0 :
  b(s, off + 7) != 101 ? 0 :
  b(s, off + 8) != 62 ? 0 : 1;

fn m_sc_o(s: ints, off: int, n: int) -> int =
  off + 7 > n ? 0 :
  b(s, off + 0) != 60 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 99 ? 0 :
  b(s, off + 3) != 111 ? 0 :
  b(s, off + 4) != 112 ? 0 :
  b(s, off + 5) != 101 ? 0 :
  b(s, off + 6) != 62 ? 0 : 1;

fn m_st_actual(s: ints, off: int, n: int) -> int =
  off + 15 > n ? 0 :
  b(s, off + 0) != 65 ? 0 :
  b(s, off + 1) != 99 ? 0 :
  b(s, off + 2) != 116 ? 0 :
  b(s, off + 3) != 117 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 108 ? 0 :
  b(s, off + 6) != 60 ? 0 :
  b(s, off + 7) != 47 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 116 ? 0 :
  b(s, off + 10) != 97 ? 0 :
  b(s, off + 11) != 116 ? 0 :
  b(s, off + 12) != 117 ? 0 :
  b(s, off + 13) != 115 ? 0 :
  b(s, off + 14) != 62 ? 0 : 1;

fn m_st_exercise(s: ints, off: int, n: int) -> int =
  off + 17 > n ? 0 :
  b(s, off + 0) != 69 ? 0 :
  b(s, off + 1) != 120 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 114 ? 0 :
  b(s, off + 4) != 99 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 115 ? 0 :
  b(s, off + 7) != 101 ? 0 :
  b(s, off + 8) != 60 ? 0 :
  b(s, off + 9) != 47 ? 0 :
  b(s, off + 10) != 115 ? 0 :
  b(s, off + 11) != 116 ? 0 :
  b(s, off + 12) != 97 ? 0 :
  b(s, off + 13) != 116 ? 0 :
  b(s, off + 14) != 117 ? 0 :
  b(s, off + 15) != 115 ? 0 :
  b(s, off + 16) != 62 ? 0 : 1;

fn m_st_system(s: ints, off: int, n: int) -> int =
  off + 15 > n ? 0 :
  b(s, off + 0) != 83 ? 0 :
  b(s, off + 1) != 121 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 109 ? 0 :
  b(s, off + 6) != 60 ? 0 :
  b(s, off + 7) != 47 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 116 ? 0 :
  b(s, off + 10) != 97 ? 0 :
  b(s, off + 11) != 116 ? 0 :
  b(s, off + 12) != 117 ? 0 :
  b(s, off + 13) != 115 ? 0 :
  b(s, off + 14) != 62 ? 0 : 1;

fn m_st_test(s: ints, off: int, n: int) -> int =
  off + 13 > n ? 0 :
  b(s, off + 0) != 84 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 60 ? 0 :
  b(s, off + 5) != 47 ? 0 :
  b(s, off + 6) != 115 ? 0 :
  b(s, off + 7) != 116 ? 0 :
  b(s, off + 8) != 97 ? 0 :
  b(s, off + 9) != 116 ? 0 :
  b(s, off + 10) != 117 ? 0 :
  b(s, off + 11) != 115 ? 0 :
  b(s, off + 12) != 62 ? 0 : 1;

fn m_st_draft(s: ints, off: int, n: int) -> int =
  off + 14 > n ? 0 :
  b(s, off + 0) != 68 ? 0 :
  b(s, off + 1) != 114 ? 0 :
  b(s, off + 2) != 97 ? 0 :
  b(s, off + 3) != 102 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 60 ? 0 :
  b(s, off + 6) != 47 ? 0 :
  b(s, off + 7) != 115 ? 0 :
  b(s, off + 8) != 116 ? 0 :
  b(s, off + 9) != 97 ? 0 :
  b(s, off + 10) != 116 ? 0 :
  b(s, off + 11) != 117 ? 0 :
  b(s, off + 12) != 115 ? 0 :
  b(s, off + 13) != 62 ? 0 : 1;

fn m_mt_alert(s: ints, off: int, n: int) -> int =
  off + 15 > n ? 0 :
  b(s, off + 0) != 65 ? 0 :
  b(s, off + 1) != 108 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 114 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 60 ? 0 :
  b(s, off + 6) != 47 ? 0 :
  b(s, off + 7) != 109 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 103 ? 0 :
  b(s, off + 10) != 84 ? 0 :
  b(s, off + 11) != 121 ? 0 :
  b(s, off + 12) != 112 ? 0 :
  b(s, off + 13) != 101 ? 0 :
  b(s, off + 14) != 62 ? 0 : 1;

fn m_mt_update(s: ints, off: int, n: int) -> int =
  off + 16 > n ? 0 :
  b(s, off + 0) != 85 ? 0 :
  b(s, off + 1) != 112 ? 0 :
  b(s, off + 2) != 100 ? 0 :
  b(s, off + 3) != 97 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 101 ? 0 :
  b(s, off + 6) != 60 ? 0 :
  b(s, off + 7) != 47 ? 0 :
  b(s, off + 8) != 109 ? 0 :
  b(s, off + 9) != 115 ? 0 :
  b(s, off + 10) != 103 ? 0 :
  b(s, off + 11) != 84 ? 0 :
  b(s, off + 12) != 121 ? 0 :
  b(s, off + 13) != 112 ? 0 :
  b(s, off + 14) != 101 ? 0 :
  b(s, off + 15) != 62 ? 0 : 1;

fn m_mt_cancel(s: ints, off: int, n: int) -> int =
  off + 16 > n ? 0 :
  b(s, off + 0) != 67 ? 0 :
  b(s, off + 1) != 97 ? 0 :
  b(s, off + 2) != 110 ? 0 :
  b(s, off + 3) != 99 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 108 ? 0 :
  b(s, off + 6) != 60 ? 0 :
  b(s, off + 7) != 47 ? 0 :
  b(s, off + 8) != 109 ? 0 :
  b(s, off + 9) != 115 ? 0 :
  b(s, off + 10) != 103 ? 0 :
  b(s, off + 11) != 84 ? 0 :
  b(s, off + 12) != 121 ? 0 :
  b(s, off + 13) != 112 ? 0 :
  b(s, off + 14) != 101 ? 0 :
  b(s, off + 15) != 62 ? 0 : 1;

fn m_mt_ack(s: ints, off: int, n: int) -> int =
  off + 13 > n ? 0 :
  b(s, off + 0) != 65 ? 0 :
  b(s, off + 1) != 99 ? 0 :
  b(s, off + 2) != 107 ? 0 :
  b(s, off + 3) != 60 ? 0 :
  b(s, off + 4) != 47 ? 0 :
  b(s, off + 5) != 109 ? 0 :
  b(s, off + 6) != 115 ? 0 :
  b(s, off + 7) != 103 ? 0 :
  b(s, off + 8) != 84 ? 0 :
  b(s, off + 9) != 121 ? 0 :
  b(s, off + 10) != 112 ? 0 :
  b(s, off + 11) != 101 ? 0 :
  b(s, off + 12) != 62 ? 0 : 1;

fn m_mt_error(s: ints, off: int, n: int) -> int =
  off + 15 > n ? 0 :
  b(s, off + 0) != 69 ? 0 :
  b(s, off + 1) != 114 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 111 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 60 ? 0 :
  b(s, off + 6) != 47 ? 0 :
  b(s, off + 7) != 109 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 103 ? 0 :
  b(s, off + 10) != 84 ? 0 :
  b(s, off + 11) != 121 ? 0 :
  b(s, off + 12) != 112 ? 0 :
  b(s, off + 13) != 101 ? 0 :
  b(s, off + 14) != 62 ? 0 : 1;

fn m_sc_public(s: ints, off: int, n: int) -> int =
  off + 14 > n ? 0 :
  b(s, off + 0) != 80 ? 0 :
  b(s, off + 1) != 117 ? 0 :
  b(s, off + 2) != 98 ? 0 :
  b(s, off + 3) != 108 ? 0 :
  b(s, off + 4) != 105 ? 0 :
  b(s, off + 5) != 99 ? 0 :
  b(s, off + 6) != 60 ? 0 :
  b(s, off + 7) != 47 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 99 ? 0 :
  b(s, off + 10) != 111 ? 0 :
  b(s, off + 11) != 112 ? 0 :
  b(s, off + 12) != 101 ? 0 :
  b(s, off + 13) != 62 ? 0 : 1;

fn m_sc_restricted(s: ints, off: int, n: int) -> int =
  off + 18 > n ? 0 :
  b(s, off + 0) != 82 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 99 ? 0 :
  b(s, off + 7) != 116 ? 0 :
  b(s, off + 8) != 101 ? 0 :
  b(s, off + 9) != 100 ? 0 :
  b(s, off + 10) != 60 ? 0 :
  b(s, off + 11) != 47 ? 0 :
  b(s, off + 12) != 115 ? 0 :
  b(s, off + 13) != 99 ? 0 :
  b(s, off + 14) != 111 ? 0 :
  b(s, off + 15) != 112 ? 0 :
  b(s, off + 16) != 101 ? 0 :
  b(s, off + 17) != 62 ? 0 : 1;

fn m_sc_private(s: ints, off: int, n: int) -> int =
  off + 15 > n ? 0 :
  b(s, off + 0) != 80 ? 0 :
  b(s, off + 1) != 114 ? 0 :
  b(s, off + 2) != 105 ? 0 :
  b(s, off + 3) != 118 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 101 ? 0 :
  b(s, off + 7) != 60 ? 0 :
  b(s, off + 8) != 47 ? 0 :
  b(s, off + 9) != 115 ? 0 :
  b(s, off + 10) != 99 ? 0 :
  b(s, off + 11) != 111 ? 0 :
  b(s, off + 12) != 112 ? 0 :
  b(s, off + 13) != 101 ? 0 :
  b(s, off + 14) != 62 ? 0 : 1;


fn scan_ctrl_step(s: ints, i: int, n: int) -> ints =
  i >= n ? s :
  is_ctrl_bad(b(s, i)) == 1 ? ints_set(s, 12, 1) : s;

fn scan_sec_step(s: ints, i: int, n: int) -> ints =
  let e1 = m_entity(s, i, n) in
  let x1 = m_script_lo(s, i, n) in
  let x2 = m_script_hi(s, i, n) in
  let s1 = e1 == 1 ? ints_set(s, 13, 1) : s in
  let x = (x1 == 1 ? 1 : x2) in
  x == 1 ? ints_set(s1, 14, 1) : s1;

fn scan_angles_step(s: ints, i: int, n: int) -> ints =
  let c = b(s, i) in
  let depth = ints_get(s, 15, 0) in
  let bad = ints_get(s, 16, 0) in
  let nd = i >= n ? depth : (c == 60 ? (depth + 1) : (c == 62 ? (depth - 1) : depth)) in
  let nb = (nd < 0 ? 1 : (nd > 1 ? 1 : bad)) in
  let s1 = ints_set(s, 15, nd) in
  ints_set(s1, 16, nb);

fn skip_ws_step(s: ints, i: int, n: int) -> ints =
  let done = ints_get(s, 17, 0) in
  let ws = i < n ? is_ws(b(s, i)) : 0 in
  let ndone = done == 1 ? 1 : (ws == 1 ? 0 : 1) in
  let npos = (done == 0 ? (ws == 1 ? i + 1 : ints_get(s, 18, 0)) : ints_get(s, 18, 0)) in
  let s1 = ints_set(s, 17, ndone) in
  ints_set(s1, 18, npos);

fn trim_end_step(s: ints, i: int, n: int) -> ints =
  let done = ints_get(s, 17, 0) in
  let pos = n - 1 - i in
  let ws = pos >= 0 ? is_ws(b(s, pos)) : 0 in
  let ndone = done == 1 ? 1 : (ws == 1 ? 0 : 1) in
  let nend = (done == 0 ? (ws == 1 ? pos : ints_get(s, 18, n)) : ints_get(s, 18, n)) in
  let s1 = ints_set(s, 17, ndone) in
  ints_set(s1, 18, nend);

fn find_xml_end_step(s: ints, i: int, n: int) -> ints =
  let found = ints_get(s, 19, -1) in
  found >= 0 ? s :
  (m_xml_end(s, i, n) == 1 ? ints_set(s, 19, i) : s);

fn find_id_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 20, -1) >= 0 ? s : (m_id_o(s, i, n) == 1 ? ints_set(s, 20, i) : s);
fn find_id_c(s: ints, i: int, n: int) -> ints =
  ints_get(s, 21, -1) >= 0 ? s : (m_id_c(s, i, n) == 1 ? ints_set(s, 21, i) : s);
fn find_snd_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 22, -1) >= 0 ? s : (m_snd_o(s, i, n) == 1 ? ints_set(s, 22, i) : s);
fn find_snd_c(s: ints, i: int, n: int) -> ints =
  ints_get(s, 23, -1) >= 0 ? s : (m_snd_c(s, i, n) == 1 ? ints_set(s, 23, i) : s);
fn find_snt_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 24, -1) >= 0 ? s : (m_snt_o(s, i, n) == 1 ? ints_set(s, 24, i) : s);
fn find_snt_c(s: ints, i: int, n: int) -> ints =
  ints_get(s, 25, -1) >= 0 ? s : (m_snt_c(s, i, n) == 1 ? ints_set(s, 25, i) : s);
fn find_st_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 26, -1) >= 0 ? s : (m_st_o(s, i, n) == 1 ? ints_set(s, 26, i) : s);
fn find_mt_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 27, -1) >= 0 ? s : (m_mt_o(s, i, n) == 1 ? ints_set(s, 27, i) : s);
fn find_sc_o(s: ints, i: int, n: int) -> ints =
  ints_get(s, 28, -1) >= 0 ? s : (m_sc_o(s, i, n) == 1 ? ints_set(s, 28, i) : s);

fn is_iso8601_tz(s: ints, off: int, len: int, n: int) -> int =
  len == 20 ? (b(s, off + 19) == 90 ? 1 : 0) :
  len == 25 ? (
    (b(s, off + 19) == 43 ? 1 : (b(s, off + 19) == 45 ? 1 : 0)) == 1 ?
    (is_digit(b(s, off + 20)) == 1 ?
     (is_digit(b(s, off + 21)) == 1 ?
      (b(s, off + 22) == 58 ?
       (is_digit(b(s, off + 23)) == 1 ?
        (is_digit(b(s, off + 24)) == 1 ? 1 : 0) : 0) : 0) : 0) : 0) : 0
  ) : 0;

fn is_iso8601(s: ints, off: int, end_off: int, n: int) -> int =
  let len = end_off - off in
  off + len > n ? 0 :
  (len != 20 ? (len != 25 ? 0 : 1) : 1) == 0 ? 0 :
  is_digit(b(s, off + 0)) == 0 ? 0 :
  is_digit(b(s, off + 1)) == 0 ? 0 :
  is_digit(b(s, off + 2)) == 0 ? 0 :
  is_digit(b(s, off + 3)) == 0 ? 0 :
  b(s, off + 4) != 45 ? 0 :
  is_digit(b(s, off + 5)) == 0 ? 0 :
  is_digit(b(s, off + 6)) == 0 ? 0 :
  b(s, off + 7) != 45 ? 0 :
  is_digit(b(s, off + 8)) == 0 ? 0 :
  is_digit(b(s, off + 9)) == 0 ? 0 :
  b(s, off + 10) != 84 ? 0 :
  is_digit(b(s, off + 11)) == 0 ? 0 :
  is_digit(b(s, off + 12)) == 0 ? 0 :
  b(s, off + 13) != 58 ? 0 :
  is_digit(b(s, off + 14)) == 0 ? 0 :
  is_digit(b(s, off + 15)) == 0 ? 0 :
  b(s, off + 16) != 58 ? 0 :
  is_digit(b(s, off + 17)) == 0 ? 0 :
  is_digit(b(s, off + 18)) == 0 ? 0 :
  is_iso8601_tz(s, off, len, n);

fn is_status_ok(s: ints, off: int, n: int) -> int =
  m_st_actual(s, off, n) == 1 ? 1 :
  m_st_exercise(s, off, n) == 1 ? 1 :
  m_st_system(s, off, n) == 1 ? 1 :
  m_st_test(s, off, n) == 1 ? 1 :
  m_st_draft(s, off, n) == 1 ? 1 : 0;

fn is_msgtype_ok(s: ints, off: int, n: int) -> int =
  m_mt_alert(s, off, n) == 1 ? 1 :
  m_mt_update(s, off, n) == 1 ? 1 :
  m_mt_cancel(s, off, n) == 1 ? 1 :
  m_mt_ack(s, off, n) == 1 ? 1 :
  m_mt_error(s, off, n) == 1 ? 1 : 0;

fn is_scope_ok(s: ints, off: int, n: int) -> int =
  m_sc_public(s, off, n) == 1 ? 1 :
  m_sc_restricted(s, off, n) == 1 ? 1 :
  m_sc_private(s, off, n) == 1 ? 1 : 0;

fn reset_scratch(s: ints) -> ints =
  let s = ints_set(s, 12, 0) in
  let s = ints_set(s, 13, 0) in
  let s = ints_set(s, 14, 0) in
  let s = ints_set(s, 15, 0) in
  let s = ints_set(s, 16, 0) in
  let s = ints_set(s, 17, 0) in
  let s = ints_set(s, 18, 0) in
  let s = ints_set(s, 19, -1) in
  let s = ints_set(s, 20, -1) in
  let s = ints_set(s, 21, -1) in
  let s = ints_set(s, 22, -1) in
  let s = ints_set(s, 23, -1) in
  let s = ints_set(s, 24, -1) in
  let s = ints_set(s, 25, -1) in
  let s = ints_set(s, 26, -1) in
  let s = ints_set(s, 27, -1) in
  ints_set(s, 28, -1);

fn check_fields(s: ints, n: int) -> int =
  let ido = ints_get(s, 20, -1) in
  let idc = ints_get(s, 21, -1) in
  let sndo = ints_get(s, 22, -1) in
  let sndc = ints_get(s, 23, -1) in
  let snto = ints_get(s, 24, -1) in
  let sntc = ints_get(s, 25, -1) in
  let sto = ints_get(s, 26, -1) in
  let mto = ints_get(s, 27, -1) in
  let sco = ints_get(s, 28, -1) in
  (ido < 0 ? 1 : (idc <= ido + 12 ? 1 : 0)) == 1 ? 10 :
  (sndo < 0 ? 1 : (sndc <= sndo + 8 ? 1 : 0)) == 1 ? 11 :
  (snto < 0 ? 1 : (sntc <= snto + 6 ? 1 : (is_iso8601(s, snto + 6, sntc, n) == 0 ? 1 : 0))) == 1 ? 12 :
  (sto < 0 ? 1 : (is_status_ok(s, sto + 8, n) == 0 ? 1 : 0)) == 1 ? 13 :
  (mto < 0 ? 1 : (is_msgtype_ok(s, mto + 9, n) == 0 ? 1 : 0)) == 1 ? 14 :
  (sco < 0 ? 1 : (is_scope_ok(s, sco + 7, n) == 0 ? 1 : 0)) == 1 ? 15 : 0;

fn validate_cap(s: ints) -> ints =
  let n = ints_get(s, 11, 0) in
  let s = reset_scratch(s) in
  let s = iterate(scan_ctrl_step, n, s, n) in
  let s = iterate(scan_sec_step, n, s, n) in
  let s = iterate(scan_angles_step, n, s, n) in
  let s = iterate(skip_ws_step, n, s, n) in
  let start0 = ints_get(s, 18, 0) in
  let s = ints_set(ints_set(s, 17, 0), 18, n) in
  let s = iterate(trim_end_step, n, s, n) in
  let end_pos = ints_get(s, 18, n) in
  let s = iterate(find_xml_end_step, n, s, n) in
  let xe = ints_get(s, 19, -1) in
  let has_prolog = m_xml_decl(s, start0, n) in
  let root_pos = has_prolog == 1 ? (xe >= start0 + 6 ? xe + 2 : -1) : start0 in
  let s = iterate(find_id_o, n, s, n) in
  let s = iterate(find_id_c, n, s, n) in
  let s = iterate(find_snd_o, n, s, n) in
  let s = iterate(find_snd_c, n, s, n) in
  let s = iterate(find_snt_o, n, s, n) in
  let s = iterate(find_snt_c, n, s, n) in
  let s = iterate(find_st_o, n, s, n) in
  let s = iterate(find_mt_o, n, s, n) in
  let s = iterate(find_sc_o, n, s, n) in
  let code =
    n < 1 ? 1 :
    n > 512 ? 1 :
    ints_get(s, 12, 0) == 1 ? 1 :
    ints_get(s, 13, 0) == 1 ? 2 :
    ints_get(s, 14, 0) == 1 ? 3 :
    (has_prolog == 1 ? (xe < start0 + 6 ? 1 : 0) : 0) == 1 ? 4 :
    (root_pos < 0 ? 1 : (m_root_open(s, root_pos, n) == 0 ? 1 : 0)) == 1 ? 5 :
    (end_pos < 8 ? 1 : (m_root_close(s, end_pos - 8, n) == 0 ? 1 : 0)) == 1 ? 6 :
    (ints_get(s, 16, 0) == 1 ? 1 : (ints_get(s, 15, 0) != 0 ? 1 : 0)) == 1 ? 16 :
    check_fields(s, n) in
  ints_set(s, 10, code);

fn rec_vec(s: ints, vid: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = got == expected ? (p + 1) : p in
  let nf = got == expected ? f : (f + 1) in
  let s1 = ints_set(s, 100 + vid, got) in
  let s2 = ints_set(s1, 1, np) in
  let s3 = ints_set(s2, 2, nf) in
  ints_set(s3, 3, t + 1);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1128353841), 1, 0), 2, 0), 3, 0), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 0, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_xml(s, 0) in   let s = p_root(s, 21) in   let s = p_id(s, 73) in   let s = p_snd(s, 102) in   let s = p_snt_z(s, 126) in   let s = p_st_actual(s, 159) in   let s = p_mt_alert(s, 182) in   let s = p_sc_public(s, 206) in   let s = p_end(s, 227) in   ints_set(s, 11, 235)) in
  let st = rec_vec(validate_cap(st), 1, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_exercise(s, 138) in   let s = p_mt_alert(s, 163) in   let s = p_sc_public(s, 187) in   let s = p_end(s, 208) in   ints_set(s, 11, 216)) in
  let st = rec_vec(validate_cap(st), 2, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_system(s, 138) in   let s = p_mt_update(s, 161) in   let s = p_sc_restricted(s, 186) in   let s = p_end(s, 211) in   ints_set(s, 11, 219)) in
  let st = rec_vec(validate_cap(st), 3, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_test(s, 138) in   let s = p_mt_cancel(s, 159) in   let s = p_sc_private(s, 184) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_draft(s, 138) in   let s = p_mt_ack(s, 160) in   let s = p_sc_public(s, 182) in   let s = p_end(s, 203) in   ints_set(s, 11, 211)) in
  let st = rec_vec(validate_cap(st), 5, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_error(s, 161) in   let s = p_sc_restricted(s, 185) in   let s = p_end(s, 210) in   ints_set(s, 11, 218)) in
  let st = rec_vec(validate_cap(st), 6, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_p(s, 105) in   let s = p_st_actual(s, 143) in   let s = p_mt_alert(s, 166) in   let s = p_sc_public(s, 190) in   let s = p_end(s, 211) in   ints_set(s, 11, 219)) in
  let st = rec_vec(validate_cap(st), 7, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_m(s, 105) in   let s = p_st_actual(s, 143) in   let s = p_mt_alert(s, 166) in   let s = p_sc_public(s, 190) in   let s = p_end(s, 211) in   ints_set(s, 11, 219)) in
  let st = rec_vec(validate_cap(st), 8, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_xml_utf8(s, 0) in   let s = p_root(s, 38) in   let s = p_id(s, 90) in   let s = p_snd(s, 119) in   let s = p_snt_z(s, 143) in   let s = p_st_actual(s, 176) in   let s = p_mt_alert(s, 199) in   let s = p_sc_public(s, 223) in   let s = p_end(s, 244) in   let s = p_trail_ws(s, 252) in   ints_set(s, 11, 255)) in
  let st = rec_vec(validate_cap(st), 9, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_note(s, 206) in   let s = p_end(s, 221) in   ints_set(s, 11, 229)) in
  let st = rec_vec(validate_cap(st), 10, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_xml(s, 0) in   let s = p_root(s, 21) in   let s = p_id(s, 73) in   let s = p_snd(s, 102) in   let s = p_snt_z(s, 126) in   let s = p_st_actual(s, 159) in   let s = p_mt_alert(s, 182) in   let s = p_sc_public(s, 206) in   let s = p_note(s, 227) in   let s = p_end(s, 242) in   let s = p_trail_ws(s, 250) in   ints_set(s, 11, 253)) in
  let st = rec_vec(validate_cap(st), 11, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_p(s, 105) in   let s = p_st_exercise(s, 143) in   let s = p_mt_alert(s, 168) in   let s = p_sc_private(s, 192) in   let s = p_end(s, 214) in   ints_set(s, 11, 222)) in
  let st = rec_vec(validate_cap(st), 12, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_m(s, 105) in   let s = p_st_draft(s, 143) in   let s = p_mt_update(s, 165) in   let s = p_sc_public(s, 190) in   let s = p_end(s, 211) in   ints_set(s, 11, 219)) in
  let st = rec_vec(validate_cap(st), 13, 0) in
  let st = (let s = clear_buf(st, 512) in   ints_set(s, 11, 0)) in
  let st = rec_vec(validate_cap(st), 14, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   let s = setb(s, 214, 0) in   ints_set(s, 11, 215)) in
  let st = rec_vec(validate_cap(st), 15, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   let s = setb(s, 214, 7) in   ints_set(s, 11, 215)) in
  let st = rec_vec(validate_cap(st), 16, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   let s = setb(s, 214, 127) in   ints_set(s, 11, 215)) in
  let st = rec_vec(validate_cap(st), 17, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_entity(s, 206) in   let s = p_end(s, 245) in   ints_set(s, 11, 253)) in
  let st = rec_vec(validate_cap(st), 18, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_entity(s, 0) in   let s = p_root(s, 39) in   let s = p_id(s, 91) in   let s = p_snd(s, 120) in   let s = p_snt_z(s, 144) in   let s = p_st_actual(s, 177) in   let s = p_mt_alert(s, 200) in   let s = p_sc_public(s, 224) in   let s = p_end(s, 245) in   ints_set(s, 11, 253)) in
  let st = rec_vec(validate_cap(st), 19, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_script(s, 206) in   let s = p_end(s, 224) in   ints_set(s, 11, 232)) in
  let st = rec_vec(validate_cap(st), 20, 3) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_script_hi(s, 206) in   let s = p_end(s, 224) in   ints_set(s, 11, 232)) in
  let st = rec_vec(validate_cap(st), 21, 3) in
  let st = (let s = clear_buf(st, 512) in   let s = p_xml_open(s, 0) in   let s = p_root(s, 20) in   let s = p_id(s, 72) in   let s = p_snd(s, 101) in   let s = p_snt_z(s, 125) in   let s = p_st_actual(s, 158) in   let s = p_mt_alert(s, 181) in   let s = p_sc_public(s, 205) in   let s = p_end(s, 226) in   ints_set(s, 11, 234)) in
  let st = rec_vec(validate_cap(st), 22, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root_badns(s, 0) in   let s = p_id(s, 29) in   let s = p_snd(s, 58) in   let s = p_snt_z(s, 82) in   let s = p_st_actual(s, 115) in   let s = p_mt_alert(s, 138) in   let s = p_sc_public(s, 162) in   let s = p_end(s, 183) in   ints_set(s, 11, 191)) in
  let st = rec_vec(validate_cap(st), 23, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root_nons(s, 0) in   let s = p_id(s, 7) in   let s = p_snd(s, 36) in   let s = p_snt_z(s, 60) in   let s = p_st_actual(s, 93) in   let s = p_mt_alert(s, 116) in   let s = p_sc_public(s, 140) in   let s = p_end(s, 161) in   ints_set(s, 11, 169)) in
  let st = rec_vec(validate_cap(st), 24, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root_msg(s, 0) in   let s = p_id(s, 9) in   let s = p_snd(s, 38) in   let s = p_snt_z(s, 62) in   let s = p_st_actual(s, 95) in   let s = p_mt_alert(s, 118) in   let s = p_sc_public(s, 142) in   let s = p_end(s, 163) in   ints_set(s, 11, 171)) in
  let st = rec_vec(validate_cap(st), 25, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end_bad(s, 206) in   ints_set(s, 11, 215)) in
  let st = rec_vec(validate_cap(st), 26, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   ints_set(s, 11, 206)) in
  let st = rec_vec(validate_cap(st), 27, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_snd(s, 52) in   let s = p_snt_z(s, 76) in   let s = p_st_actual(s, 109) in   let s = p_mt_alert(s, 132) in   let s = p_sc_public(s, 156) in   let s = p_end(s, 177) in   ints_set(s, 11, 185)) in
  let st = rec_vec(validate_cap(st), 28, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id_empty(s, 52) in   let s = p_snd(s, 77) in   let s = p_snt_z(s, 101) in   let s = p_st_actual(s, 134) in   let s = p_mt_alert(s, 157) in   let s = p_sc_public(s, 181) in   let s = p_end(s, 202) in   ints_set(s, 11, 210)) in
  let st = rec_vec(validate_cap(st), 29, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snt_z(s, 81) in   let s = p_st_actual(s, 114) in   let s = p_mt_alert(s, 137) in   let s = p_sc_public(s, 161) in   let s = p_end(s, 182) in   ints_set(s, 11, 190)) in
  let st = rec_vec(validate_cap(st), 30, 11) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd_empty(s, 81) in   let s = p_snt_z(s, 98) in   let s = p_st_actual(s, 131) in   let s = p_mt_alert(s, 154) in   let s = p_sc_public(s, 178) in   let s = p_end(s, 199) in   ints_set(s, 11, 207)) in
  let st = rec_vec(validate_cap(st), 31, 11) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_st_actual(s, 105) in   let s = p_mt_alert(s, 128) in   let s = p_sc_public(s, 152) in   let s = p_end(s, 173) in   ints_set(s, 11, 181)) in
  let st = rec_vec(validate_cap(st), 32, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_short(s, 105) in   let s = p_st_actual(s, 128) in   let s = p_mt_alert(s, 151) in   let s = p_sc_public(s, 175) in   let s = p_end(s, 196) in   ints_set(s, 11, 204)) in
  let st = rec_vec(validate_cap(st), 33, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_sep(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 34, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_not(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 35, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_tz(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 36, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_mt_alert(s, 138) in   let s = p_sc_public(s, 162) in   let s = p_end(s, 183) in   ints_set(s, 11, 191)) in
  let st = rec_vec(validate_cap(st), 37, 13) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_bad(s, 138) in   let s = p_mt_alert(s, 159) in   let s = p_sc_public(s, 183) in   let s = p_end(s, 204) in   ints_set(s, 11, 212)) in
  let st = rec_vec(validate_cap(st), 38, 13) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_sc_public(s, 161) in   let s = p_end(s, 182) in   ints_set(s, 11, 190)) in
  let st = rec_vec(validate_cap(st), 39, 14) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_bad(s, 161) in   let s = p_sc_public(s, 184) in   let s = p_end(s, 205) in   ints_set(s, 11, 213)) in
  let st = rec_vec(validate_cap(st), 40, 14) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_end(s, 185) in   ints_set(s, 11, 193)) in
  let st = rec_vec(validate_cap(st), 41, 15) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_bad(s, 185) in   let s = p_end(s, 206) in   ints_set(s, 11, 214)) in
  let st = rec_vec(validate_cap(st), 42, 15) in
  let st = (let s = clear_buf(st, 512) in   let s = p_root(s, 0) in   let s = p_id(s, 52) in   let s = p_snd(s, 81) in   let s = p_snt_z(s, 105) in   let s = p_st_actual(s, 138) in   let s = p_mt_alert(s, 161) in   let s = p_sc_public(s, 185) in   let s = p_broken(s, 206) in   let s = p_end(s, 213) in   ints_set(s, 11, 221)) in
  let st = rec_vec(validate_cap(st), 43, 16) in
  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
