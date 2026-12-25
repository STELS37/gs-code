// Pure-GS zero-libc replacement of gs_greenchat_yield_benchmark_shadow.c (batch40)
fn i_min(a: int, b: int) -> int = (a < b) ? a : b;
fn i_max(a: int, b: int) -> int = (a > b) ? a : b;

fn row_blocker_mask(
  as_of: int, obs: int, fetched: int,
  max_age: int, max_lag: int, max_skew: int,
  promo: int, cap: int, min_cap: int,
  row_liq: int, pol_liq: int
) -> int =
  (as_of < 0 || obs < 0 || fetched < obs ||
   max_age < 0 || max_lag < 0 || max_skew < 0 ||
   cap < 0 || min_cap < 0 ||
   row_liq < 1 || row_liq > 3 || pol_liq < 0 || pol_liq > 3) ? (0 - 1) :
  (
    ((obs > (as_of + max_skew)) ? 1 : 0) +
    ((fetched > (as_of + max_skew)) ? 2 : 0) +
    (((as_of >= obs) && ((as_of - obs) > max_age)) ? 4 : 0) +
    (((fetched - obs) > max_lag) ? 8 : 0) +
    ((promo != 0) ? 16 : 0) +
    ((cap <= 0) ? 32 : 0) +
    ((cap < min_cap) ? 64 : 0) +
    ((pol_liq != 0 && row_liq != pol_liq) ? 128 : 0)
  );

fn readiness_mask(
  sources: int, min_sources: int,
  domains: int, min_domains: int,
  max_spread: int, cnt: int,
  a0: int, a1: int, a2: int
) -> int =
  (sources < 0 || min_sources < 1 || domains < 0 || min_domains < 1 ||
   max_spread < 0 || max_spread > 100000 || cnt < 0 || cnt > 3 ||
   a0 < 0 || a0 > 100000 || a1 < 0 || a1 > 100000 || a2 < 0 || a2 > 100000) ? (0 - 1) :
  let b_src = (sources < min_sources) ? 1 : 0 in
  let b_dom = (domains < min_domains) ? 2 : 0 in
  let spread =
    (cnt == 2) ? (i_max(a0, a1) - i_min(a0, a1)) :
    ((cnt == 3) ? (i_max(i_max(a0, a1), a2) - i_min(i_min(a0, a1), a2)) : 0)
  in
  let b_spr = (cnt >= 2 && spread > max_spread) ? 4 : 0 in
  b_src + b_dom + b_spr;

fn gs_greenchat_yield_benchmark_shadow_main() -> int =
  let ok =
    ((row_blocker_mask(1000, 990, 995, 60, 30, 10, 0, 1000, 500, 1, 1) == 0) ? 1 : 0) +
    ((row_blocker_mask(1000, 990, 995, 60, 30, 10, 1, 1000, 500, 1, 1) == 16) ? 1 : 0) +
    ((readiness_mask(3, 2, 2, 2, 50, 3, 400, 420, 450) == 0) ? 1 : 0) +
    ((readiness_mask(1, 2, 1, 2, 50, 3, 400, 420, 480) == 7) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
