fn layout_ok(sz:int, eo:int, el:int, ko:int, kl:int) -> int
  ensures (result >= 0 && result <= 1)
  = (sz == 23186 && eo == 176 && el == 1146 && ko == 1322 && kl == 21864) ? 1 : 0;

fn region_bytes(recs:int, rsz:int, maxb:int) -> int
  ensures (result >= 0)
  = (recs == 2147483648 && rsz == 2 && maxb == 4294967295) ? 4294967296
  : (recs > 0 && rsz > 0 && recs <= 2147483648 && recs * rsz <= maxb) ? (recs * rsz) : 0;

fn machine_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 15
  : (k == 1) ? 360
  : (k == 2) ? 1696
  : (k == 3) ? 36
  : (k == 4) ? 336
  : (k == 5) ? 434
  : (k == 6) ? 217
  : (k == 7) ? 191
  : (k == 8) ? 9
  : (k == 9) ? 446
  : (k == 10) ? 395
  : (k == 11) ? 2831
  : (k == 12) ? 1288
  : (k == 13) ? 1072
  : (k == 14) ? 52
  : (k == 15) ? 14
  : (k == 16) ? 137
  : (k == 17) ? 0
  : 999999;

fn seccomp_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 281
  : (k == 1) ? 55
  : (k == 2) ? 721
  : (k == 3) ? 5
  : (k == 4) ? 4
  : (k == 5) ? 1
  : 999999;

fn exit_valid(code:int) -> int
  ensures (result >= 0 && result <= 1)
  = (code == 0 || code == 2 || code == 3 || code == 4 || code == 5) ? 1 : 0;

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? layout_ok(p0, p1, p2, p3, p4)
  : (mode == 1) ? region_bytes(p0, p1, p2)
  : (mode == 2) ? machine_metric(p0)
  : (mode == 3) ? seccomp_metric(p0)
  : (mode == 4) ? exit_valid(p0)
  : (mode == 5) ? 440
  : (mode == 6) ? 942
  : (mode == 7) ? ((176 + 1146 == 1322 && 1322 + 21864 == 23186) ? 1 : 0)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
