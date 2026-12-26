fn read_cache_valid(has_current: int, same_file: int) -> int =
  (has_current != 0 && same_file != 0) ? 1 : 0;

fn read_source_slot_ok(val_undef: int, has_reader: int, n: int, from_rev: int, through_rev: int) -> int =
  (val_undef != 0 && has_reader != 0 && n >= from_rev && n <= through_rev) ? 0 : 1;

fn read_retired_slot_guard(has_schema: int, kind_eq: int, id_eq: int, n: int, ckpt_rev: int, require_retained: int) -> int =
  (has_schema == 0 || kind_eq == 0 || id_eq == 0 || n == 0 || n >= ckpt_rev) ? 0 :
  (require_retained != 0 ? 2 : 1);

fn genesis_init_decision(has_genesis: int, has_initial: int, has_existing_commits: int) -> int =
  has_genesis != 0 ? 3 :
  (has_initial == 0 ? 0 :
  (has_existing_commits != 0 ? 2 : 1));

fn genesis_initial_match_ok(has_initial: int, adopt_existing: int, hash_eq: int) -> int =
  (has_initial != 0 && adopt_existing == 0 && hash_eq == 0) ? 0 : 1;

fn genesis_origin_match_ok(has_init_origin: int, has_gen_origin: int, hash_eq: int) -> int =
  (has_init_origin != 0 && (has_gen_origin == 0 || hash_eq == 0)) ? 0 : 1;

fn inventory_entry_action(rev_valid: int, rev: int, floor: int, expected: int) -> int =
  rev_valid == 0 ? 0 :
  (rev < floor ? 2 :
  (expected < rev ? 3 :
  (rev != expected ? 4 : 1)));

fn inventory_gap_retry(has_retained_schema: int, ckpt_rev: int, floor: int) -> int =
  (has_retained_schema != 0 && ckpt_rev > floor) ? 1 : 0;

fn inventory_base_present(expected: int, floor: int) -> int =
  expected == floor ? 0 : 1;

fn page_genesis_action(object_pages: int, paged_ok: int) -> int =
  object_pages == 0 ? 0 : (paged_ok != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28102 :
  (op == 2 ? read_cache_valid(a, b) :
  (op == 3 ? read_source_slot_ok(a, b, c, d, e) :
  (op == 4 ? read_retired_slot_guard(a, b, c, d, e, f) :
  (op == 5 ? genesis_init_decision(a, b, c) :
  (op == 6 ? genesis_initial_match_ok(a, b, c) :
  (op == 7 ? genesis_origin_match_ok(a, b, c) :
  (op == 8 ? inventory_entry_action(a, b, c, d) :
  (op == 9 ? inventory_gap_retry(a, b, c) :
  (op == 10 ? inventory_base_present(a, b) :
  (op == 11 ? page_genesis_action(a, b) : 0))))))))));
