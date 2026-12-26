// Pure-GS extraction: src/evolution.mjs:7846-7945 (nativeResidentStreamShape + plan cache guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn plan_cache_hit(has_old: int, id_eq: int, deps_eq: int, folds_eq: int) -> int =
  (has_old == 1 && id_eq == 1 && deps_eq == 1 && folds_eq == 1) ? 1 : 0;

fn chain_valid(leaf_kind: int) -> int =
  leaf_kind == 1 ? 1 : 0;

fn demand_sink_valid(sink_kind: int) -> int =
  (sink_kind == 1 || sink_kind == 2) ? 1 : 0;

fn trim_trailing_maps(sink_kind: int, total_stages: int, trailing_maps: int) -> int =
  sink_kind == 1 ? (total_stages > trailing_maps ? total_stages - trailing_maps : 0) : total_stages;

fn product_shape_ok(groups_ok: int, demands_has_stages: int) -> int =
  (groups_ok == 1 && demands_has_stages == 1) ? 1 : 0;

fn single_shape_ok(has_input: int, base_ok: int, demand_ok: int, stage_len: int) -> int =
  (has_input == 1 && base_ok == 1 && demand_ok == 1 && stage_len > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? plan_cache_hit(a, b, c, d) :
  op == 1 ? chain_valid(a) :
  op == 2 ? demand_sink_valid(a) :
  op == 3 ? trim_trailing_maps(a, b, c) :
  op == 4 ? product_shape_ok(a, b) :
  op == 5 ? single_shape_ok(a, b, c, d) :
  99;
