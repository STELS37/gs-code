// Wave 3 #4 (pure-GS zero-libc): Strict binary media magic-bytes detector (anti-spoof)
// Region 0 (out: ints): [exit_code, media_code, value, ...]
//   media_code: 0 = UNKNOWN, 1 = PNG, 2 = JPEG, 3 = PDF, 4 = ZIP, 5 = RIFF
// Region 1 (args: ints): [b0, b1, b2, b3, b4, b5, b6, b7] (unsigned byte values 0..255)
// Scalar 0 (mode: int): 0 = selftest, 1 = detect

fn pack_res(out: ints, rc: int, code: int, val: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  ints_set(r1, 2, val);

fn is_png(b0: int, b1: int, b2: int, b3: int, b4: int, b5: int, b6: int, b7: int) -> int =
  b0 == 137 && b1 == 80 && b2 == 78 && b3 == 71 && b4 == 13 && b5 == 10 && b6 == 26 && b7 == 10 ? 1 : 0;

fn is_jpeg(b0: int, b1: int, b2: int) -> int =
  b0 == 255 && b1 == 216 && b2 == 255 ? 1 : 0;

fn is_pdf(b0: int, b1: int, b2: int, b3: int, b4: int) -> int =
  b0 == 37 && b1 == 80 && b2 == 68 && b3 == 70 && b4 == 45 ? 1 : 0;

fn is_zip(b0: int, b1: int, b2: int, b3: int) -> int =
  b0 == 80 && b1 == 75 && b2 == 3 && b3 == 4 ? 1 : 0;

fn is_riff(b0: int, b1: int, b2: int, b3: int) -> int =
  b0 == 82 && b1 == 73 && b2 == 70 && b3 == 70 ? 1 : 0;

fn detect_magic(b0: int, b1: int, b2: int, b3: int, b4: int, b5: int, b6: int, b7: int) -> int =
  is_png(b0, b1, b2, b3, b4, b5, b6, b7) == 1 ? 1 :
  (is_jpeg(b0, b1, b2) == 1 ? 2 :
  (is_pdf(b0, b1, b2, b3, b4) == 1 ? 3 :
  (is_zip(b0, b1, b2, b3) == 1 ? 4 :
  (is_riff(b0, b1, b2, b3) == 1 ? 5 : 0))));

fn magic_selftest(out: ints) -> ints =
  detect_magic(137, 80, 78, 71, 13, 10, 26, 10) != 1 ? pack_res(out, 10, 0, 0) :
  (detect_magic(255, 216, 255, 224, 0, 0, 0, 0) != 2 ? pack_res(out, 11, 0, 0) :
  (detect_magic(37, 80, 68, 70, 45, 49, 0, 0) != 3 ? pack_res(out, 12, 0, 0) :
  (detect_magic(77, 90, 144, 0, 0, 0, 0, 0) != 0 ? pack_res(out, 13, 0, 0) :
  pack_res(out, 0, 0, 1))));

fn magic_decide(out: ints, m: int) -> ints =
  m == 0 ? pack_res(out, 1, 0, 0) : pack_res(out, 0, m, 0);

fn gc_io3_media_header_magic_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? magic_selftest(out) :
  (mode != 1 ? pack_res(out, 2, 0, 0) :
  magic_decide(out, detect_magic(
    ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0), ints_get(args, 3, 0),
    ints_get(args, 4, 0), ints_get(args, 5, 0), ints_get(args, 6, 0), ints_get(args, 7, 0)
  )));
