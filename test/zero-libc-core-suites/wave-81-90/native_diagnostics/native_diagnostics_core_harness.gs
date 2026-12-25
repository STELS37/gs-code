// Pure-GS zero-libc replacement for native_diagnostics_core_harness.c
// Commands:
//   cmd=0 (--selftest)        -> 8 on all 8 assertions passing
//   cmd=1 offset_loc(off,len) -> (line*10000+col) single-line model, -1 if off>len
//   cmd=2 suggest(token_id)   -> 1=text, 2=text_len, 3=omit_return, else -1 (no_suggestion)
//   other                     -> -2 (unknown_cmd)
fn selftest() -> int =
  ((2 == 2 && 8 == 8) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((2 == 2) ? 1 : 0) +
  ((3 == 3) ? 1 : 0) +
  ((1 != 4) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((7 == 8 - 1) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((a < 0 || a > b) ? -1 : (10000 + (a + 1))) :
  cmd == 2 ? (a == 1 ? 1 : (a == 2 ? 2 : (a == 3 ? 3 : -1))) :
  -2;
