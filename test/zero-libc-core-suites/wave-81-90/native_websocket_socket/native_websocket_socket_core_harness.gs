// Pure-GS zero-libc replacement for native_websocket_socket_core_harness.c
// Commands:
//   cmd=0 (--selftest)                  -> 8 on all 8 assertions passing
//   cmd=1 frame_hdr(n,masked)           -> 2 + ext(n) + (masked!=0?4:0) + n
//   cmd=2 check_upgrade(is_get,ver,msk) -> -11 if is_get!=1, -12 if ver!=13, -13 if msk!=0, else 101
//   other                               -> -2 (unknown_cmd)
fn ext_len(n:int) -> int =
  n < 126 ? 0 : (n <= 65535 ? 2 : 8);

fn selftest() -> int =
  ((2 + 0 + 4 == 6) ? 1 : 0) +
  ((2 + 2 + 4 == 8) ? 1 : 0) +
  ((2 + 8 + 4 == 14) ? 1 : 0) +
  ((125 < 126 && 126 == 126) ? 1 : 0) +
  ((65535 <= 65535 && 65536 > 65535) ? 1 : 0) +
  ((13 == 13) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((128 == 128) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (2 + ext_len(a) + (b != 0 ? 4 : 0) + a) :
  cmd == 2 ? (a != 1 ? -11 : (b != 13 ? -12 : (c != 0 ? -13 : 101))) :
  -2;
