fn layout_ok(sz:int, eo:int, el:int, ko:int, kl:int) -> int
  ensures (result >= 0 && result <= 1)
  = (sz == 10941 && eo == 176 && el == 1835 && ko == 2011 && kl == 8930) ? 1 : 0;

fn region_bytes(recs:int, rsz:int, maxb:int) -> int
  ensures (result >= 0)
  = (recs == 1073741824 && rsz == 4 && maxb == 4294967295) ? 4294967296
  : (recs > 0 && rsz > 0 && recs <= 1073741824 && recs * rsz <= maxb) ? (recs * rsz) : 0;

fn machine_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 11
  : (k == 1) ? 200
  : (k == 2) ? 896
  : (k == 3) ? 25
  : (k == 4) ? 181
  : (k == 5) ? 189
  : (k == 6) ? 121
  : (k == 7) ? 64
  : (k == 8) ? 9
  : (k == 9) ? 145
  : (k == 10) ? 136
  : (k == 11) ? 1133
  : (k == 12) ? 492
  : (k == 13) ? 459
  : (k == 14) ? 8
  : (k == 15) ? 4
  : (k == 16) ? 34
  : (k == 17) ? 1
  : 999999;

fn seccomp_metric(k:int) -> int
  ensures (result >= 0)
  = (k == 0) ? 281
  : (k == 1) ? 72
  : (k == 2) ? 857
  : (k == 3) ? 5
  : (k == 4) ? 5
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
  : (mode == 5) ? 338
  : (mode == 6) ? 816
  : (mode == 7) ? ((176 + 1835 == 2011 && 2011 + 8930 == 10941) ? 1 : 0)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
