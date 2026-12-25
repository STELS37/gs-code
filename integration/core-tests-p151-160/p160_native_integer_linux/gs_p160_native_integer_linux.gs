// Pure-GS contract for p160_native_integer_linux (replaces gs_p160_native_integer_linux.c)
fn p160_mul(x:int, y:int) -> int = x * y;

fn p160_check_arena_hdr(exp:int, act:int) -> int =
  (exp <= 0 || exp != act) ? 3 : 0;

fn gs_p160_native_integer_linux() -> int =
  let c0 = p160_mul(-7, 3) == -21 && (0 - -7) == 7 && (49 + 9) == 58 ? 1 : 0 in
  let c1 = c0 + (p160_check_arena_hdr(64, 64) == 0 && p160_check_arena_hdr(64, 32) == 3 ? 1 : 0) in
  let c2 = c1 + (p160_check_arena_hdr(0, 0) == 3 && p160_check_arena_hdr(-1, -1) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
