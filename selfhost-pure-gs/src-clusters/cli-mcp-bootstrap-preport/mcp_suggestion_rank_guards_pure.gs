// Pure-GS extraction: src/mcp-stdio.mjs:5186-5285 (rankIdentifierSuggestions + validContinuationsAt guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn field_access_zone(has_dot: int, has_fields: int, is_colon_arrow: int, cur_zone: int) -> int =
  (has_dot == 1 && has_fields == 1) ? 1 : (is_colon_arrow == 1 ? 2 : cur_zone);

fn sugg_dist_accept(dist: int, target_len: int, bonus: int) -> int =
  let thresh = (target_len * 6) / 10 in
  let cap = thresh > 3 ? thresh : 3 in
  (dist <= cap || bonus >= 2) ? 1 : 0;

fn sugg_score_shifted(dist: int, is_prefix: int, bonus: int) -> int =
  let base = dist + 100 in
  let sub = (is_prefix == 1 ? 1 : 0) + bonus in
  base >= sub ? (base - sub) : 0;

fn cont_zone_kind(zone: int) -> int =
  zone == 0 ? 1 : (zone == 1 ? 2 : (zone == 2 ? 3 : (zone == 3 ? 4 : 5)));

fn var_type_match(has_exp: int, type_eq: int, is_inferred: int) -> int =
  (has_exp == 0 || type_eq == 1 || is_inferred == 1) ? 1 : 0;

fn top_k_cap(count: int, k: int) -> int =
  count > k ? k : count;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? field_access_zone(a, b, c, d) :
  op == 1 ? sugg_dist_accept(a, b, c) :
  op == 2 ? sugg_score_shifted(a, b, c) :
  op == 3 ? cont_zone_kind(a) :
  op == 4 ? var_type_match(a, b, c) :
  op == 5 ? top_k_cap(a, b) :
  99;
