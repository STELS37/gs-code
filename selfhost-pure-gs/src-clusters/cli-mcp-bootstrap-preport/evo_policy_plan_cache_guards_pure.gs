fn is_valid_mode(pm: int) -> int = pm >= 0 && pm <= 4 ? 1 : 0;
fn returns_plan(pm: int) -> int = pm >= 1 && pm <= 4 ? 1 : 0;
fn uses_rewrites(pm: int) -> int = pm == 3 || pm == 4 ? 1 : 0;
fn uses_profile(pm: int) -> int = pm == 2 || pm == 3 ? 1 : 0;
fn cache_evict(sz: int) -> int = sz >= 8 ? 1 : 0;
fn next_cache_size(sz: int, hit: int) -> int =
  hit == 1 ? sz : (sz >= 8 ? 8 : sz + 1);
fn rule_count(has_id: int, cnt: int) -> int = has_id == 1 ? cnt : 0;

fn main(mode: int, pm: int, sz: int, hit: int, has_id: int, cnt: int, has_plan: int, aux: int) -> int =
  mode == 1 ? is_valid_mode(pm)
  : mode == 2 ? returns_plan(pm)
  : mode == 3 ? uses_rewrites(pm)
  : mode == 4 ? uses_profile(pm)
  : mode == 5 ? cache_evict(sz)
  : mode == 6 ? next_cache_size(sz, hit)
  : mode == 7 ? rule_count(has_id, cnt)
  : mode == 8 ? (
      is_valid_mode(pm) == 0 ? 101
      : returns_plan(pm) == 1 && has_plan == 0 ? 102
      : aux > 0 && sz > aux ? 103
      : 0
    )
  : 999999;
