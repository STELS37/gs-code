fn sr_param_limit(idx:int) -> int =
  idx == 0 ? 524288 : (idx == 1 ? 524288 : (idx == 2 ? 2 : 0));

fn sr_params_in_bounds(p0:int, p1:int, p2:int) -> int =
  p0 < 524288 ? (p1 < 524288 ? (p2 < 2 ? 1 : 0) : 0) : 0;

fn sr_src_index(p1:int, p2:int) -> int = 2 * p1 + 1 - p2;

fn sr_dst_index(p0:int, p2:int) -> int = 2 * p0 + p2;

fn sr_indices_distinct(p0:int, p1:int, p2:int) -> int =
  sr_dst_index(p0, p2) != sr_src_index(p1, p2) ? 1 : 0;

fn sr_indices_in_bounds(p0:int, p1:int, p2:int) -> int =
  sr_dst_index(p0, p2) < 0 ? 0 :
  sr_dst_index(p0, p2) >= 1048576 ? 0 :
  sr_src_index(p1, p2) < 0 ? 0 :
  sr_src_index(p1, p2) >= 1048576 ? 0 :
  1;

fn sr_id(v:int) -> int = v;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int) -> int =
  s0 == 0 ? 1048576 :
  s0 == 1 ? sr_param_limit(s1) :
  s0 == 2 ? sr_params_in_bounds(s1, s2, s3) :
  s0 == 3 ? sr_src_index(s1, s2) :
  s0 == 4 ? sr_dst_index(s1, s2) :
  s0 == 5 ? sr_id(s1) :
  s0 == 6 ? sr_indices_distinct(s1, s2, s3) :
  s0 == 7 ? sr_indices_in_bounds(s1, s2, s3) :
  s0 == 8 ? sr_id(s1) :
  s0 == 9 ? sr_id(s1) :
  -1;
