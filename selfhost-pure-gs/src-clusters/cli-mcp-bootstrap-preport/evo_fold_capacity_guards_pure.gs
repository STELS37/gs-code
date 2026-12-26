// Pure-GS extraction: src/evolution.mjs:15346-15445 (foldCapacity plus/clamp/bound via (hi,lo) uint32 split of cap=2^35+1, rowPayloadBound & ownedDirectory guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn max2(x: int, y: int) -> int = x >= y ? x : y;

fn fold_plus(a: int, b: int) -> int =
  (a == 0 || b == 0) ? max2(a, b) : max2(a, b) + 1;

fn fold_clamp_gt(hi: int, lo: int) -> int =
  (hi > 8 || (hi == 8 && lo > 1)) ? 1 : 0;

fn fold_bound_ok(hi: int, lo: int) -> int =
  (hi < 8 || (hi == 8 && lo < 1)) ? 1 : 0;

fn row_payload_bound(same_compact: int, has_agg_seq: int, max_count: int, agg_count: int, elem_words: int, shape_words: int, compact_words: int) -> int =
  same_compact == 1 ? compact_words :
  has_agg_seq == 1 ? (max_count + max_count + agg_count * elem_words) :
  (max_count * shape_words);

fn owned_dir_action(is_initial: int, has_compact: int, has_max_count: int, compact_type: int, kind: int) -> int =
  (is_initial == 1 || has_compact == 1 || has_max_count == 0 || compact_type == 0) ? 0 :
  kind == 0 ? 1 :
  kind == 1 ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fold_plus(a, b) :
  op == 1 ? fold_clamp_gt(a, b) :
  op == 2 ? fold_bound_ok(a, b) :
  op == 3 ? row_payload_bound(a, b, c, d, e, f, g) :
  op == 4 ? owned_dir_action(a, b, c, d, e) : 9;
