// Pure-GS zero-libc replacement for native_difference_schedule.c
// args: [0]=earliest
// mode: 0=arrival, 1=departure, 2=pair
// out:  [0]=rc (0=ok, 2=bad_mode, 3=out_of_domain), [1]=primary, [2]=secondary (pair departure)

fn difference_schedule(args:ints, out:ints, mode:int) -> ints =
  let earliest = ints_get(args, 0, 0) in
  let bad_mode = (mode < 0 || mode > 2) ? 1 : 0 in
  let bad_dom = (earliest < 0 || earliest > 86400) ? 1 : 0 in
  let rc = bad_mode == 1 ? 2 : (bad_dom == 1 ? 3 : 0) in
  let arrival = earliest in
  let departure = arrival + 5 in
  let v1 = rc == 0 ? (mode == 1 ? departure : arrival) : 0 in
  let v2 = (rc == 0 && mode == 2) ? departure : 0 in
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, v1) in
  ints_set(r1, 2, v2);
