// Pure-GS replacement for native_compat_manifest_checker.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: path_is_same_or_under(cap_len=buf[1], base_len=buf[2], cap=buf[3..], base=buf[3+cap_len..])
//           -> out[0]=0 OK / 1 denied, out[1]=1 exact / 2 under / 0 denied
//   mode=1: json_str_escape_count(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK, out[1]=escaped_char_count

fn cm_res(buf: ints, rc: int, code: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, code);

fn cm_eq1(buf: ints, a: int, b: int, i: int, lim: int) -> int =
  (i >= lim) ? 1 : (ints_get(buf, a + i, 0) == ints_get(buf, b + i, 0) ? 1 : 0);

fn cm_eq4(buf: ints, a: int, b: int, i: int, lim: int) -> int =
  cm_eq1(buf, a, b, i, lim) * cm_eq1(buf, a, b, i + 1, lim) * cm_eq1(buf, a, b, i + 2, lim) * cm_eq1(buf, a, b, i + 3, lim);

fn cm_eq16(buf: ints, a: int, b: int, i: int, lim: int) -> int =
  cm_eq4(buf, a, b, i, lim) * cm_eq4(buf, a, b, i + 4, lim) * cm_eq4(buf, a, b, i + 8, lim) * cm_eq4(buf, a, b, i + 12, lim);

fn cm_eq32(buf: ints, a: int, b: int, lim: int) -> int =
  cm_eq16(buf, a, b, 0, lim) * cm_eq16(buf, a, b, 16, lim);

fn cm_esc1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 0 :
  (let c = ints_get(buf, i, 0) in (c == 34 || c == 92) ? 1 : 0);

fn cm_esc4(buf: ints, i: int, end_i: int) -> int =
  cm_esc1(buf, i, end_i) + cm_esc1(buf, i + 1, end_i) + cm_esc1(buf, i + 2, end_i) + cm_esc1(buf, i + 3, end_i);

fn cm_esc16(buf: ints, i: int, end_i: int) -> int =
  cm_esc4(buf, i, end_i) + cm_esc4(buf, i + 4, end_i) + cm_esc4(buf, i + 8, end_i) + cm_esc4(buf, i + 12, end_i);

fn cm_esc32(buf: ints, i: int, end_i: int) -> int =
  cm_esc16(buf, i, end_i) + cm_esc16(buf, i + 16, end_i);

fn cm_trim_end(buf: ints, off: int, n: int) -> int =
  (n > 1 && ints_get(buf, off + n - 1, 0) == 47) ? (n - 1) : n;

fn native_compat_manifest_checker(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let cl0 = ints_get(buf, 1, 0) in
     let bl0 = ints_get(buf, 2, 0) in
     (cl0 <= 0 || bl0 <= 0 || cl0 > 28 || bl0 > 28) ? cm_res(buf, 1, 0) :
     (let cl = cm_trim_end(buf, 3, cl0) in
      let bl = cm_trim_end(buf, 3 + cl0, bl0) in
      (cl == bl && cm_eq32(buf, 3, 3 + cl0, bl) == 1) ? cm_res(buf, 0, 1) :
      ((cl > bl && cm_eq32(buf, 3, 3 + cl0, bl) == 1 && (bl == 1 && ints_get(buf, 3 + cl0, 0) == 47 || ints_get(buf, 3 + bl, 0) == 47))
        ? cm_res(buf, 0, 2) : cm_res(buf, 1, 0)))) :
  (mode == 1 ?
    (let n = ints_get(buf, 1, 0) in
     (n < 0 || n > 32) ? cm_res(buf, 1, -1) :
     cm_res(buf, 0, cm_esc32(buf, 2, 2 + n))) :
  cm_res(buf, 2, -1));
