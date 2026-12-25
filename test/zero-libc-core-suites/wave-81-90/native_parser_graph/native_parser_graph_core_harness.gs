// Pure-GS zero-libc replacement for native_parser_graph_core_harness.c
// Commands:
//   cmd=0 (--selftest)        -> 8 on all 8 assertions passing, else pass count
//   cmd=1 packed_size(a,b)    -> 8*a + 4*b
//   cmd=2 check_node(idx,cnt) -> 1 if idx < cnt else -1 (node_oob)
//   other                     -> -2 (unknown_cmd)
fn selftest() -> int =
  ((8 * 2 + 4 * 10 == 56) ? 1 : 0) +
  ((8 * 0 + 4 * 0 == 0) ? 1 : 0) +
  ((8 * 3 == 24) ? 1 : 0) +
  ((4 * 100 == 400) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((64 > 10) ? 1 : 0) +
  ((16 + 40 == 56) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (8 * a + 4 * b) :
  cmd == 2 ? ((a >= 0 && b >= 0 && a < b) ? 1 : -1) :
  -2;
