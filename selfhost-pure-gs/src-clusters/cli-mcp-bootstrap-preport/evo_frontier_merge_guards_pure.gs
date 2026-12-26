fn better_pick(c1: int, n1: int, c2: int, n2: int) -> int =
  n1 > n2 ? 1
  : n2 > n1 ? 2
  : c1 <= c2 ? 1 : 2;

fn merge_next(has1: int, c1: int, has2: int, c2: int) -> int =
  has1 == 0 && has2 == 0 ? 0
  : has2 == 0 ? 1
  : has1 == 0 ? 2
  : c1 < c2 ? 1
  : c2 < c1 ? 2
  : 3;

fn admit_net(cand_net: int, cur_net: int) -> int =
  cand_net > cur_net ? 1 : 0;

fn main(mode: int, has1: int, c1: int, n1: int, has2: int, c2: int, n2: int, cur_net: int) -> int =
  mode == 1 ? merge_next(has1, c1, has2, c2)
  : mode == 2 ? better_pick(c1, n1, c2, n2)
  : mode == 3 ? (better_pick(c1, n1, c2, n2) == 1 ? n1 : n2)
  : mode == 4 ? (better_pick(c1, n1, c2, n2) == 1 ? c1 : c2)
  : mode == 5 ? admit_net(n1, cur_net)
  : mode == 6 ? (admit_net(n1, cur_net) == 1 ? n1 - cur_net : 0)
  : mode == 7 ? (
      merge_next(has1, c1, has2, c2) == 0 ? 0
      : merge_next(has1, c1, has2, c2) == 1 ? admit_net(n1, cur_net)
      : merge_next(has1, c1, has2, c2) == 2 ? admit_net(n2, cur_net)
      : admit_net(better_pick(c1, n1, c2, n2) == 1 ? n1 : n2, cur_net)
    )
  : 999999;
