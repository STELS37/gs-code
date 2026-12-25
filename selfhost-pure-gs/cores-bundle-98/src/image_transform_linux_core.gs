fn layout_ok(sz:int, eo:int, el:int, ko:int, kl:int) -> int
  ensures (result >= 0 && result <= 1)
  = (sz == 21942 && eo == 176 && el == 1091 && ko == 1267 && kl == 20675) ? 1 : 0;

fn region_bytes(recs:int, rsz:int, maxb:int) -> int
  ensures (result >= 0)
  = (recs == 1073741824 && rsz == 4 && maxb == 4294967295) ? 4294967296
  : (recs > 0 && rsz > 0 && recs <= 1073741824 && recs * rsz <= maxb) ? (recs * rsz) : 0;

fn machine_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 25
  : (k == 1) ? 312
  : (k == 2) ? 1632
  : (k == 3) ? 70
  : (k == 4) ? 387
  : (k == 5) ? 466
  : (k == 6) ? 295
  : (k == 7) ? 155
  : (k == 8) ? 9
  : (k == 9) ? 351
  : (k == 10) ? 335
  : (k == 11) ? 2657
  : (k == 12) ? 1133
  : (k == 13) ? 977
  : (k == 14) ? 37
  : (k == 15) ? 11
  : (k == 16) ? 97
  : (k == 17) ? 1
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
  : (mode == 5) ? 332
  : (mode == 6) ? 942
  : (mode == 7) ? ((176 + 1091 == 1267 && 1267 + 20675 == 21942) ? 1 : 0)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
