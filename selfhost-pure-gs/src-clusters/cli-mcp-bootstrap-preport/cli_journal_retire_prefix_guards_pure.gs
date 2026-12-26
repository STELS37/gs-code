fn retire_need_ckpt(ckpt_rev: int, head_rev: int) -> int =
  ckpt_rev < head_rev ? 1 : 0;

fn retire_base_valid(has_entry: int, is_base: int, hash_eq: int) -> int =
  (has_entry != 0 && is_base != 0 && hash_eq != 0) ? 1 : 0;

fn retire_anchor_ok(has_anchor: int, anchor_rev: int, head_rev: int) -> int =
  (has_anchor != 0 && anchor_rev >= head_rev) ? 1 : 0;

fn retire_source_clear(has_reader: int, floor: int, from_rev: int) -> int =
  (has_reader != 0 && floor > from_rev) ? 1 : 0;

fn retire_pack_crossing(start: int, floor: int) -> int =
  start < floor ? 1 : 0;

fn retire_slot_detach(is_packed: int, ckpt_gt_n: int, has_entry: int) -> int =
  (is_packed == 0 || ckpt_gt_n != 0) ? 0 :
  (has_entry == 0 ? 2 : 1);

fn retire_sentinel_ok(pub_ok: int, read_hash_eq: int) -> int =
  (pub_ok != 0 && read_hash_eq != 0) ? 1 : 0;

fn retire_commit_entry_action(n: int, floor: int, same_inode: int) -> int =
  (n == 0 || n >= floor || same_inode != 0) ? 0 : 1;

fn retire_pack_unlink_ok(pack_start: int, pack_size: int, floor: int) -> int =
  pack_start + pack_size <= floor ? 1 : 0;

fn retire_ckpt_err_ignore(is_missing: int, is_eperm: int, is_ebusy: int) -> int =
  (is_missing != 0 || is_eperm != 0 || is_ebusy != 0) ? 1 : 0;

fn retire_anchor_cache_hit(cached_rev_eq_ckpt: int) -> int =
  cached_rev_eq_ckpt != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28702 :
  (op == 2 ? retire_need_ckpt(a, b) :
  (op == 3 ? retire_base_valid(a, b, c) :
  (op == 4 ? retire_anchor_ok(a, b, c) :
  (op == 5 ? retire_source_clear(a, b, c) :
  (op == 6 ? retire_pack_crossing(a, b) :
  (op == 7 ? retire_slot_detach(a, b, c) :
  (op == 8 ? retire_sentinel_ok(a, b) :
  (op == 9 ? retire_commit_entry_action(a, b, c) :
  (op == 10 ? retire_pack_unlink_ok(a, b, c) :
  (op == 11 ? retire_ckpt_err_ignore(a, b, c) :
  (op == 12 ? retire_anchor_cache_hit(a) : 0)))))))))));
