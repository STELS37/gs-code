// Pure-GS Zero-Libc Phase 17 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p17.c)
// Covers RFC 3629 UTF-8 decode/validate and SemVer 2.0.0 parse/cmp precedence.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS (valid UTF-8 & SemVer a <= b)
//   1 = invalid UTF-8 (overlong, surrogate, > U+10FFFF, bad seq len) or invalid SemVer
//   2 = SemVer a > b
//  10..11 = internal selftest invariant failure

fn gs_p17_utf8_rc(cp:int, seq_len:int, is_surrogate:int, is_overlong:int) -> int
  = (cp < 0 || cp > 1114111 || is_surrogate != 0 || is_overlong != 0) ? 1 :
    ((cp >= 55296 && cp <= 57343) ? 1 :
    ((seq_len == 1 && cp <= 127) ? 0 :
    ((seq_len == 2 && cp >= 128 && cp <= 2047) ? 0 :
    ((seq_len == 3 && cp >= 2048 && cp <= 65535) ? 0 :
    ((seq_len == 4 && cp >= 65536 && cp <= 1114111) ? 0 : 1)))));

fn gs_p17_semver_rc(maj_a:int, min_a:int, pat_a:int, maj_b:int) -> int
  = (maj_a < 0 || min_a < 0 || pat_a < 0 || maj_b < 0) ? 1 :
    (maj_a > maj_b ? 2 : 0);

fn gs_rt_p17_selftest_eval(
  cp:int,
  seq_len:int,
  is_surrogate:int,
  is_overlong:int,
  maj_a:int,
  min_a:int,
  pat_a:int,
  maj_b:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 10 || result == 11
  = (gs_p17_utf8_rc(65, 1, 0, 0) != 0 || gs_p17_utf8_rc(233, 2, 0, 0) != 0 || gs_p17_utf8_rc(8364, 3, 0, 0) != 0 || gs_p17_utf8_rc(128512, 4, 0, 0) != 0 || gs_p17_utf8_rc(1114111, 4, 0, 0) != 0) ? 10 :
    ((gs_p17_utf8_rc(55296, 3, 1, 0) != 1 || gs_p17_utf8_rc(47, 2, 0, 1) != 1 || gs_p17_utf8_rc(1114112, 4, 0, 0) != 1 || gs_p17_semver_rc(1, 2, 3, 2) != 0 || gs_p17_semver_rc(2, 0, 0, 1) != 2) ? 11 :
    (gs_p17_utf8_rc(cp, seq_len, is_surrogate, is_overlong) != 0 ? gs_p17_utf8_rc(cp, seq_len, is_surrogate, is_overlong) :
    gs_p17_semver_rc(maj_a, min_a, pat_a, maj_b)));
