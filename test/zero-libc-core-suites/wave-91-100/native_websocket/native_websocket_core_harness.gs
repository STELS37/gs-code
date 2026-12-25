// Pure-GS zero-libc replacement for native_websocket_core_harness.c
// cmd=0 (--selftest)                         -> 8
// cmd=1 check_frame(rsv,op,cli_rx,masked)    -> 1 valid, <0 error
// cmd=2 check_utf8_3(b0,b1,b2)               -> 1 valid, 0 invalid
fn valid_opcode(op:int) -> int =
  (op == 0 || op == 1 || op == 2 || op == 8 || op == 9 || op == 10) ? 1 : 0;

fn check_utf8_2(b0:int, b1:int) -> int =
  (b0 >= 194 && b0 <= 223 && (b1 & 192) == 128) ? 1 : 0;

fn check_utf8_3(b0:int, b1:int, b2:int) -> int =
  (b0 < 224 || b0 > 239) ? 0 :
  (((b1 & 192) != 128 || (b2 & 192) != 128) ? 0 :
  ((b0 == 224 && b1 < 160) ? 0 :
  ((b0 == 237 && b1 >= 160) ? 0 : 1)));

fn check_frame(rsv:int, op:int, is_cli_rx:int, masked:int, fin:int) -> int =
  rsv != 0 ? -1 :
  (valid_opcode(op) == 0 ? -2 :
  ((is_cli_rx != 0 && masked != 0) ? -3 :
  ((is_cli_rx == 0 && masked == 0) ? -4 :
  ((op >= 8 && fin == 0) ? -5 : 1))));

fn selftest() -> int =
  ((check_utf8_2(208, 191) == 1) ? 1 : 0) +
  ((check_utf8_2(209, 128) == 1) ? 1 : 0) +
  ((check_utf8_2(192, 175) == 0) ? 1 : 0) +
  ((check_utf8_3(237, 160, 128) == 0) ? 1 : 0) +
  ((valid_opcode(1) == 1 && valid_opcode(8) == 1) ? 1 : 0) +
  ((valid_opcode(3) == 0 && valid_opcode(11) == 0) ? 1 : 0) +
  ((valid_opcode(9) == 1 && valid_opcode(10) == 1) ? 1 : 0) +
  ((valid_opcode(7) == 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? check_frame(a, b, c, d, 1) :
  cmd == 2 ? check_utf8_3(a, b, c) :
  -2;
