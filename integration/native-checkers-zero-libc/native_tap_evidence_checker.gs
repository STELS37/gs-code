// Pure-GS replacement for native_tap_evidence_checker.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: parse_duration_line("# duration_ms <digits.>") len=buf[1], bytes=buf[2..] -> out[0]=0 match / 1 no
//   mode=1: is_not_ok_line("not ok <digits> - <msg>") len=buf[1], bytes=buf[2..] -> out[0]=0 match / 1 no
//   mode=2: check_counts(pass=buf[1], fail=buf[2], skip=buf[3], cancel=buf[4], todo=buf[5], exp_pass=buf[6], exp_fail=buf[7])
//           -> out[0]=0 OK / 1 mismatch

fn te_res(buf: ints, rc: int, code: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, code);

fn te_is_d(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn te_dur1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : (let c = ints_get(buf, i, 0) in (te_is_d(c) == 1 || c == 46) ? 1 : 0);

fn te_dur4(buf: ints, i: int, end_i: int) -> int =
  te_dur1(buf, i, end_i) * te_dur1(buf, i + 1, end_i) * te_dur1(buf, i + 2, end_i) * te_dur1(buf, i + 3, end_i);

fn te_dur16(buf: ints, i: int, end_i: int) -> int =
  te_dur4(buf, i, end_i) * te_dur4(buf, i + 4, end_i) * te_dur4(buf, i + 8, end_i) * te_dur4(buf, i + 12, end_i);

fn te_is_dur_pfx(buf: ints, n: int) -> int =
  // "# duration_ms " (14 bytes)
  (n > 14 &&
   ints_get(buf, 2, 0) == 35 && ints_get(buf, 3, 0) == 32 && ints_get(buf, 4, 0) == 100 &&
   ints_get(buf, 5, 0) == 117 && ints_get(buf, 6, 0) == 114 && ints_get(buf, 7, 0) == 97 &&
   ints_get(buf, 8, 0) == 116 && ints_get(buf, 9, 0) == 105 && ints_get(buf, 10, 0) == 111 &&
   ints_get(buf, 11, 0) == 110 && ints_get(buf, 12, 0) == 95 && ints_get(buf, 13, 0) == 109 &&
   ints_get(buf, 14, 0) == 115 && ints_get(buf, 15, 0) == 32) ? 1 : 0;

fn te_dskip(buf: ints, i: int, end_i: int) -> int =
  (i < end_i && te_is_d(ints_get(buf, i, 0)) == 1) ? (i + 1) : i;

fn te_dskip8(buf: ints, i: int, end_i: int) -> int =
  let a = te_dskip(buf, i, end_i) in
  let b = te_dskip(buf, a, end_i) in
  let c = te_dskip(buf, b, end_i) in
  let d = te_dskip(buf, c, end_i) in
  let e = te_dskip(buf, d, end_i) in
  let f = te_dskip(buf, e, end_i) in
  let g = te_dskip(buf, f, end_i) in
  te_dskip(buf, g, end_i);

fn te_is_not_ok(buf: ints, n: int) -> int =
  // "not ok " (7 bytes) + digits + " - " + >=1 char
  (n >= 11 &&
   ints_get(buf, 2, 0) == 110 && ints_get(buf, 3, 0) == 111 && ints_get(buf, 4, 0) == 116 &&
   ints_get(buf, 5, 0) == 32 && ints_get(buf, 6, 0) == 111 && ints_get(buf, 7, 0) == 107 &&
   ints_get(buf, 8, 0) == 32 && te_is_d(ints_get(buf, 9, 0)) == 1) ?
    (let p = te_dskip8(buf, 9, 2 + n) in
     (p + 3 < 2 + n && ints_get(buf, p, 0) == 32 && ints_get(buf, p + 1, 0) == 45 && ints_get(buf, p + 2, 0) == 32) ? 1 : 0) : 0;

fn native_tap_evidence_checker(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let n = ints_get(buf, 1, 0) in
  mode == 0 ?
    (let ok = (te_is_dur_pfx(buf, n) == 1 && te_dur16(buf, 16, 2 + n) == 1) ? 1 : 0 in
     te_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 1 ?
    (let ok = te_is_not_ok(buf, n) in te_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 2 ?
    (let ok = (ints_get(buf, 1, -1) == ints_get(buf, 6, -2) &&
               ints_get(buf, 2, -1) == ints_get(buf, 7, -2) &&
               ints_get(buf, 3, -1) == 0 && ints_get(buf, 4, -1) == 0 && ints_get(buf, 5, -1) == 0) ? 1 : 0 in
     te_res(buf, ok == 1 ? 0 : 1, ok)) :
  te_res(buf, 2, -1)));
