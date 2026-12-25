// Pure-GS zero-libc replacement of gs_greenchat_sticker_cutout.c (batch50)
fn div510_u8(x: int) -> int =
  let b7 = (x >= 65280) ? 128 : 0 in
  let r7 = x - b7 * 510 in
  let b6 = (r7 >= 32640) ? 64 : 0 in
  let r6 = r7 - b6 * 510 in
  let b5 = (r6 >= 16320) ? 32 : 0 in
  let r5 = r6 - b5 * 510 in
  let b4 = (r5 >= 8160) ? 16 : 0 in
  let r4 = r5 - b4 * 510 in
  let b3 = (r4 >= 4080) ? 8 : 0 in
  let r3 = r4 - b3 * 510 in
  let b2 = (r3 >= 2040) ? 4 : 0 in
  let r2 = r3 - b2 * 510 in
  let b1 = (r2 >= 1020) ? 2 : 0 in
  let r1 = r2 - b1 * 510 in
  let b0 = (r1 >= 510) ? 1 : 0 in
  b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;

fn alpha_blend(alpha: int, m: int) -> int =
  let a = (alpha >= 0 && alpha <= 255) ? alpha : 0 in
  let mv = (m >= 0 && m <= 255) ? m : 0 in
  div510_u8(a * mv * 2 + 255);

fn sticker_pair_delta(alpha: int, m: int) -> int =
  let next = alpha_blend(alpha, m) in
  let dv = (alpha > 0) ? 1073741824 : 0 in
  let dc = ((alpha - next) > 32) ? 1 : 0 in
  dv + dc;

fn sticker_stats_3(a0: int, m0: int, a1: int, m1: int, a2: int, m2: int) -> int =
  sticker_pair_delta(a0, m0) + sticker_pair_delta(a1, m1) + sticker_pair_delta(a2, m2);

fn gs_greenchat_sticker_cutout_main() -> int =
  let ok =
    ((alpha_blend(255, 255) == 255) ? 1 : 0) +
    ((alpha_blend(255, 0) == 0) ? 1 : 0) +
    ((alpha_blend(0, 255) == 0) ? 1 : 0) +
    ((alpha_blend(128, 128) == 64) ? 1 : 0) +
    ((alpha_blend(0 - 5, 200) == 0) ? 1 : 0) +
    ((alpha_blend(200, 300) == 0) ? 1 : 0) +
    ((sticker_stats_3(255, 255, 200, 100, 0, 255) == (2 * 1073741824 + 1)) ? 1 : 0)
  in
  (ok == 7) ? 0 : 1;
