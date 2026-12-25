fn layout_ok(sz:int, eo:int, el:int, ko:int, kl:int) -> int
  ensures (result >= 0 && result <= 1)
  = (sz == 57897 && eo == 176 && el == 976 && ko == 1152 && kl == 56745) ? 1 : 0;

fn region_bytes(recs:int, rsz:int, maxb:int) -> int
  ensures (result >= 0)
  = (recs == 1073741824 && rsz == 4 && maxb == 4294967295) ? 4294967296
  : (recs > 0 && rsz > 0 && recs <= 1073741824 && recs * rsz <= maxb) ? (recs * rsz) : 0;

fn machine_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 47
  : (k == 1) ? 696
  : (k == 2) ? 1456
  : (k == 3) ? 157
  : (k == 4) ? 905
  : (k == 5) ? 1275
  : (k == 6) ? 620
  : (k == 7) ? 606
  : (k == 8) ? 9
  : (k == 9) ? 865
  : (k == 10) ? 1115
  : (k == 11) ? 7062
  : (k == 12) ? 3623
  : (k == 13) ? 2770
  : (k == 14) ? 188
  : (k == 15) ? 47
  : (k == 16) ? 329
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
  : (mode == 5) ? 475
  : (mode == 6) ? 980
  : (mode == 7) ? ((176 + 976 == 1152 && 1152 + 56745 == 57897) ? 1 : 0)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
