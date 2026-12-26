fn latest_ckpt_head_missing(has_head: int, has_schema: int, ckpt_gt_rev: int, retaining: int) -> int =
  (has_head == 0 && has_schema != 0 && ckpt_gt_rev != 0) ? (retaining != 0 ? 2 : 1) : 0;

fn latest_ckpt_valid(has_head: int, valid_rev: int, schema_eq: int, kind_eq: int, id_eq: int, genesis_eq: int, hash_eq: int) -> int =
  (has_head != 0 && valid_rev != 0 && schema_eq != 0 && kind_eq != 0 && id_eq != 0 && genesis_eq != 0 && hash_eq != 0) ? 1 : 0;

fn latest_ckpt_retaining_ok(retaining: int, schema_eq: int, is_base: int, snap_eq: int) -> int =
  (retaining != 0 && (schema_eq == 0 || is_base == 0 || snap_eq == 0)) ? 0 : 1;

fn ckpt_anchor_mismatch(hash_eq: int, has_schema: int, ckpt_gt_rev: int) -> int =
  hash_eq != 0 ? 1 : ((has_schema != 0 && ckpt_gt_rev != 0) ? 2 : 0);

fn ckpt_existing_outcome(has_existing: int, latest_gt_rev: int, hash_eq: int) -> int =
  has_existing == 0 ? (latest_gt_rev != 0 ? 2 : 0) : (hash_eq != 0 ? 1 : 3);

fn ckpt_unlink_old(name_lt_newest: int) -> int =
  name_lt_newest != 0 ? 1 : 0;

fn ckpt_attach_cleanup_eligible(kind_is_obj_or_mem: int, dir_is_ckpt: int, has_newest: int) -> int =
  (kind_is_obj_or_mem != 0 && dir_is_ckpt != 0 && has_newest != 0) ? 1 : 0;

fn ckpt_attach_unlink_err_ignore(is_missing: int, is_eperm: int, is_ebusy: int) -> int =
  (is_missing != 0 || is_eperm != 0 || is_ebusy != 0) ? 1 : 0;

fn ckpt_page_snapshot_ok(has_snap: int, rec_hash_eq: int, head_hash_eq: int) -> int =
  (has_snap != 0 && (rec_hash_eq == 0 || head_hash_eq == 0)) ? 0 : 1;

fn retire_prefix_cursor_ok(has_schema: int, in_issued: int, rev: int) -> int =
  (has_schema != 0 && in_issued != 0 && rev >= 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28502 :
  (op == 2 ? latest_ckpt_head_missing(a, b, c, d) :
  (op == 3 ? latest_ckpt_valid(a, b, c, d, e, f, g) :
  (op == 4 ? latest_ckpt_retaining_ok(a, b, c, d) :
  (op == 5 ? ckpt_anchor_mismatch(a, b, c) :
  (op == 6 ? ckpt_existing_outcome(a, b, c) :
  (op == 7 ? ckpt_unlink_old(a) :
  (op == 8 ? ckpt_attach_cleanup_eligible(a, b, c) :
  (op == 9 ? ckpt_attach_unlink_err_ignore(a, b, c) :
  (op == 10 ? ckpt_page_snapshot_ok(a, b, c) :
  (op == 11 ? retire_prefix_cursor_ok(a, b, c) : 0))))))))));
