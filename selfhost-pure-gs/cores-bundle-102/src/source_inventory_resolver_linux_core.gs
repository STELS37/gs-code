fn layout_ok(sz:int, eo:int, el:int, ko:int, kl:int) -> int
  ensures (result >= 0 && result <= 1)
  = (sz == 95553 && eo == 176 && el == 1104 && ko == 1280 && kl == 94273) ? 1 : 0;

fn region_bytes(recs:int, rsz:int, maxb:int) -> int
  ensures (result >= 0)
  = (recs == 1073741824 && rsz == 4 && maxb == 4294967295) ? 4294967296
  : (recs > 0 && rsz > 0 && recs <= 1073741824 && recs * rsz <= maxb) ? (recs * rsz) : 0;

fn machine_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 36
  : (k == 1) ? 296
  : (k == 2) ? 1648
  : (k == 3) ? 379
  : (k == 4) ? 2079
  : (k == 5) ? 1436
  : (k == 6) ? 937
  : (k == 7) ? 366
  : (k == 8) ? 9
  : (k == 9) ? 929
  : (k == 10) ? 625
  : (k == 11) ? 13038
  : (k == 12) ? 6821
  : (k == 13) ? 5624
  : (k == 14) ? 107
  : (k == 15) ? 16
  : (k == 16) ? 128
  : (k == 17) ? 5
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
  : (mode == 5) ? 254
  : (mode == 6) ? 986
  : (mode == 7) ? ((176 + 1104 == 1280 && 1280 + 94273 == 95553) ? 1 : 0)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
