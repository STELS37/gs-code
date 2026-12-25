fn s32_valid(v:int) -> int
  ensures (result >= 0 && result <= 1)
  = (v >= 0 && v <= 2147483647) ? 1 : 0;

fn step_cmp_s32(v:int, needle:int, upper:int) -> int
  ensures (result >= 0 && result <= 1)
  = (v < needle || (upper == 1 && v == needle)) ? 1 : 0;

fn bound4_s32(needle:int, n:int, upper:int, v0:int, v1:int, v2:int, v3:int) -> int
  ensures (result >= 0 && result <= 4)
  = ((n >= 1) ? step_cmp_s32(v0, needle, upper) : 0)
  + ((n >= 2) ? step_cmp_s32(v1, needle, upper) : 0)
  + ((n >= 3) ? step_cmp_s32(v2, needle, upper) : 0)
  + ((n >= 4) ? step_cmp_s32(v3, needle, upper) : 0);

fn s32_meta(n:int, upper:int, v0:int, v1:int) -> int
  ensures (result >= 0)
  = (n >= 0 && n <= 128 && (upper == 0 || upper == 1) && s32_valid(v0) == 1 && s32_valid(v1) == 1) ? (n * 4) : 999999;

fn main(needle:int, n:int, upper:int, v0:int, v1:int, v2:int, v3:int, mode:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? bound4_s32(needle, n, upper, v0, v1, v2, v3)
  : (mode == 1) ? s32_meta(n, upper, v0, v1)
  : 99;
