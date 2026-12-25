fn step_cmp(v:int, needle:int, upper:int) -> int
  ensures (result >= 0 && result <= 1)
  = (v < needle || (upper == 1 && v == needle)) ? 1 : 0;

fn bound4(needle:int, n:int, upper:int, v0:int, v1:int, v2:int, v3:int) -> int
  ensures (result >= 0 && result <= 4)
  = ((n >= 1) ? step_cmp(v0, needle, upper) : 0)
  + ((n >= 2) ? step_cmp(v1, needle, upper) : 0)
  + ((n >= 3) ? step_cmp(v2, needle, upper) : 0)
  + ((n >= 4) ? step_cmp(v3, needle, upper) : 0);

fn valid_page(n:int, upper:int, stride:int, start:int) -> int
  ensures (result >= 0 && result <= 1)
  = (n >= 0 && n <= 128 && (upper == 0 || upper == 1) && stride >= 1 && stride <= 2 && start >= 0) ? 1 : 0;

fn main(needle:int, n:int, upper:int, v0:int, v1:int, v2:int, v3:int, mode:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? bound4(needle, n, upper, v0, v1, v2, v3)
  : (mode == 1) ? valid_page(n, upper, v0, v1)
  : 99;
