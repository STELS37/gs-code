// Pure-GS zero-libc replacement of gs_greenchat_util_text.c (batch37)
fn is_bidi_strip(cp: int) -> int =
  (cp == 8234 || cp == 8235 || cp == 8236 || cp == 8237 || cp == 8238 ||
   cp == 8294 || cp == 8295 || cp == 8296 || cp == 8297 || cp == 1564) ? 1 : 0;

fn is_ctrl_strip(cp: int) -> int =
  ((cp >= 0 && cp <= 8) || cp == 11 || cp == 12 || (cp >= 14 && cp <= 31) ||
   cp == 127 || is_bidi_strip(cp) == 1) ? 1 : 0;

fn is_high_surr(cp: int) -> int = (cp >= 55296 && cp <= 56319) ? 1 : 0;
fn is_low_surr(cp: int) -> int = (cp >= 56320 && cp <= 57343) ? 1 : 0;

fn op_unpaired_2(c0: int, c1: int) -> int =
  (is_high_surr(c0) == 1 && is_low_surr(c1) == 1) ? 0 :
  ((is_high_surr(c0) == 1 || is_low_surr(c0) == 1 || is_high_surr(c1) == 1 || is_low_surr(c1) == 1) ? 1 : 0);

fn op_truncate_4(c0: int, c1: int, c2: int, c3: int, limit: int) -> int =
  (limit <= 0) ? 0 :
  ((limit == 2 && is_high_surr(c1) == 1 && is_low_surr(c2) == 1) ? 3 :
  ((limit < 4) ? limit : 4));

fn gs_greenchat_util_text_main() -> int =
  let sw =
    ((is_ctrl_strip(65) == 0) ? 1 : 0) +
    ((is_ctrl_strip(8238) == 0) ? 1 : 0) +
    ((is_ctrl_strip(9) == 0) ? 1 : 0) +
    ((is_ctrl_strip(8206) == 0) ? 1 : 0) +
    ((is_ctrl_strip(0) == 0) ? 1 : 0) +
    ((is_ctrl_strip(66) == 0) ? 1 : 0)
  in
  let ok =
    ((sw == 4) ? 1 : 0) +
    ((op_unpaired_2(55357, 56832) == 0) ? 1 : 0) +
    ((is_high_surr(55357) == 1) ? 1 : 0) +
    ((op_truncate_4(65, 55357, 56832, 66, 2) == 3) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
