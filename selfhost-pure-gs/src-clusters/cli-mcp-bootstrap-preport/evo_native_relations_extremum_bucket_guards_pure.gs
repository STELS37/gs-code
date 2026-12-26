fn extremum_next(found: int, prior: int, sign_is_add: int) -> int =
  (found == 1 ? prior : 0) + (sign_is_add == 1 ? 1 : -1);

fn change_extremum_action_guard(found: int, prior: int, sign_is_add: int) -> int =
  extremum_next(found, prior, sign_is_add) < 0 ? -1
  : extremum_next(found, prior, sign_is_add) == 0 ? 0
  : (found == 1 ? 1 : 2);

fn contribute_member_guard(old_members: int, sign_is_add: int, has_key: int, has_extrema: int) -> int =
  (old_members + (sign_is_add == 1 ? 1 : -1)) < 0 ? -1
  : (((old_members + (sign_is_add == 1 ? 1 : -1)) == 0 && (has_key == 1 || has_extrema == 1))
    ? 0
    : (old_members + (sign_is_add == 1 ? 1 : -1)));

fn index_keys_mode_guard(has_grams: int, is_lexical: int, has_covered_key: int) -> int =
  has_grams == 0 ? 1
  : is_lexical == 1 ? 2
  : has_covered_key == 1 ? 3
  : 4;

fn ordered_bytes_guard(has_bucket: int, is_str: int, key_len: int, bval: int) -> int =
  has_bucket == 0 ? 0
  : is_str == 1 ? (128 + 2 * (bval + key_len))
  : (64 + 2 * key_len + bval);

fn bucket_has_mode_guard(has_bucket: int, is_str: int, is_ordered: int, eq_match: int) -> int =
  has_bucket == 0 ? 0
  : eq_match == 0 ? 0
  : is_str == 1 ? 1
  : is_ordered == 1 ? 3
  : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27701
  : op == 1 ? change_extremum_action_guard(a, b, c)
  : op == 2 ? contribute_member_guard(a, b, c, d)
  : op == 3 ? index_keys_mode_guard(a, b, c)
  : op == 4 ? ordered_bytes_guard(a, b, c, d)
  : op == 5 ? bucket_has_mode_guard(a, b, c, d)
  : -1;
