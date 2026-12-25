// Pure-GS zero-libc replacement of gs_greenchat_reaction_policy.c (batch22)
fn is_bidi_control(cp: int) -> int =
  (cp == 1564 || cp == 8206 || cp == 8207 ||
   (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297)) ? 1 : 0;

fn is_control_cp(cp: int) -> int =
  (cp <= 31 || cp == 127 || is_bidi_control(cp) == 1) ? 1 : 0;

fn is_ecma_ws(cp: int) -> int =
  ((cp >= 9 && cp <= 13) || cp == 32 || cp == 160 || cp == 5760 ||
   (cp >= 8192 && cp <= 8202) || cp == 8232 || cp == 8233 ||
   cp == 8239 || cp == 8287 || cp == 12288 || cp == 65279) ? 1 : 0;

fn gs_greenchat_reaction_policy_main() -> int =
  let ok =
    ((is_bidi_control(8238) == 1) ? 1 : 0) +
    ((is_control_cp(127) == 1) ? 1 : 0) +
    ((is_control_cp(65) == 0) ? 1 : 0) +
    ((is_ecma_ws(12288) == 1) ? 1 : 0) +
    ((is_ecma_ws(65279) == 1) ? 1 : 0) +
    ((is_ecma_ws(120) == 0) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
