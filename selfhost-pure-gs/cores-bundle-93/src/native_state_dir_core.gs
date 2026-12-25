fn chunk_stride(n:int) -> int
  ensures (result >= 0)
  = (n < 0 || n > 4294967295) ? 0
  : (n <= 32) ? 1
  : (n <= 1024) ? 32
  : (n <= 32768) ? 1024
  : (n <= 1048576) ? 32768
  : (n <= 33554432) ? 1048576
  : (n <= 1073741824) ? 33554432
  : 1073741824;

fn ordinal_stride(n:int) -> int
  ensures (result >= 0)
  = (n < 0 || n > 4294967295) ? 0
  : (n <= 32768) ? 1024
  : (n <= 1048576) ? 32768
  : (n <= 33554432) ? 1048576
  : (n <= 1073741824) ? 33554432
  : 1073741824;

fn anchor_policy(n:int) -> int
  ensures (result >= 0 && result <= 2)
  = (n < 256) ? 0 : (n < 1024) ? 1 : 2;

fn rank_lo(lo:int, mid:int, hi:int, skip:int) -> int
  ensures (result >= 0)
  = (lo >= 0 && lo <= mid && mid < hi) ? ((skip == 1) ? (mid + 1) : lo) : 999999;

fn rank_hi(lo:int, mid:int, hi:int, skip:int) -> int
  ensures (result >= 0)
  = (lo >= 0 && lo <= mid && mid < hi) ? ((skip == 1) ? hi : mid) : 999999;

fn retention_floor(fl:int, req:int, head:int, oldest:int) -> int
  ensures (result >= 0)
  = (fl >= 0 && fl <= oldest && oldest <= head && req >= 0)
  ? ((req <= fl) ? fl : (req <= oldest) ? req : oldest)
  : 999999;

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? chunk_stride(p0)
  : (mode == 1) ? ordinal_stride(p0)
  : (mode == 2) ? anchor_policy(p0)
  : (mode == 3) ? rank_lo(p0, p1, p2, p3)
  : (mode == 4) ? rank_hi(p0, p1, p2, p3)
  : (mode == 5) ? retention_floor(p0, p1, p2, p3)
  : (p4 >= 0 && p5 >= 0 && p6 >= 0) ? 99 : 99;
