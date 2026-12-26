// tools/gs-swarm-daemon/gsd_cli_common.gs — Shared unsigned decimal arg parser.

fn c_ub(p:int, i:int) -> int =
  buf_byte(p, i) & 255;

fn parse_u32_step(acc:int, i:int, p:int) -> int =
  let st = acc >> 32 in
  st != 0 ? acc :
  let b = c_ub(p, i) in
  b == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (b >= 48 && b <= 57) ? (((acc & 4294967295) * 10) + (b - 48)) :
  (2 << 32);

fn parse_u32(p:int) -> int =
  p == 0 ? (0 - 1) :
  c_ub(p, 0) == 0 ? (0 - 1) :
  let r = iterate(parse_u32_step, 12, 0, p) in
  (r >> 32) == 1 ? (r & 4294967295) : (0 - 1);
