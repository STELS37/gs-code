fn cmp_u(a:int, b:int) -> int = a < b ? 0 : a == b ? 1 : 2;
fn catalog_valid(schema_ok:int, tests_arr:int) -> int =
  schema_ok == 0 ? 0 : tests_arr == 0 ? 0 : 1;
fn test_valid(fields_ok:int, id_ok:int, not_dup:int, targets_arr:int) -> int =
  fields_ok == 0 ? 0 : id_ok == 0 ? 0 : not_dup == 0 ? 0 : targets_arr == 0 ? 0 : 1;
fn target_valid(fields_ok:int, file_ok:int, name_p:int, name_ok:int, cat_p:int, cat_ok:int, ord_p:int, ord_ok:int) -> int =
  fields_ok == 0 ? 0 :
  file_ok == 0 ? 0 :
  name_p != 0 ? (name_ok == 0 ? 0 : target_cat_ord(name_p, cat_p, cat_ok, ord_p, ord_ok)) :
  target_cat_ord(name_p, cat_p, cat_ok, ord_p, ord_ok);
fn target_cat_ord(name_p:int, cat_p:int, cat_ok:int, ord_p:int, ord_ok:int) -> int =
  cat_p != 0 ? (cat_ok == 0 ? 0 : name_p == 0 ? 0 : target_ord(name_p, ord_p, ord_ok)) :
  target_ord(name_p, ord_p, ord_ok);
fn target_ord(name_p:int, ord_p:int, ord_ok:int) -> int =
  ord_p != 0 ? (ord_ok == 0 ? 0 : name_p == 0 ? 0 : 1) : 1;
fn classify_empty(has_test:int, tlen:int) -> int =
  has_test == 0 ? 2 : tlen == 0 ? 2 : 0;
fn classify_target_flags(in_idx:int, affected:int, name_p:int, ncount:int, any_wit:int) -> int =
  in_idx == 0 ? 2 :
  name_p == 0 ? (affected != 0 ? 4 : 0) :
  (any_wit != 0 ? 1 : 0) + (ncount != 1 ? 2 : 0) + (affected != 0 ? 4 : 0);
fn mask_has_file(m:int) -> int = m >= 4 ? 1 : 0;
fn mask_rem_file(m:int) -> int = m >= 4 ? m - 4 : m;
fn mask_has_unres(m:int) -> int = mask_rem_file(m) >= 2 ? 1 : 0;
fn mask_has_dir(m:int) -> int = mask_rem_file(m) >= 2 ? mask_rem_file(m) - 2 : mask_rem_file(m);
fn priority_class(has_prev:int, th_same:int, a_dir:int, b_dir:int, a_unres:int, b_unres:int, a_file:int, b_file:int) -> int =
  has_prev == 0 ? 0 :
  th_same == 0 ? 0 :
  a_dir != 0 ? 0 :
  b_dir != 0 ? 0 :
  a_unres != 0 ? 1 :
  b_unres != 0 ? 1 :
  a_file != 0 ? 2 :
  b_file != 0 ? 2 : 3;
fn priority_from_masks(has_prev:int, th_same:int, ma:int, mb:int) -> int =
  priority_class(has_prev, th_same, mask_has_dir(ma), mask_has_dir(mb),
                 mask_has_unres(ma), mask_has_unres(mb), mask_has_file(ma), mask_has_file(mb));
fn reason_mask(has_prev:int, th_same:int, a_dir:int, b_dir:int, a_unres:int, b_unres:int, any_file:int) -> int =
  (has_prev == 0 ? 1 : th_same == 0 ? 2 : 0) +
  (a_dir != 0 ? 4 : 0) +
  (b_dir != 0 ? 8 : 0) +
  (a_unres != 0 ? 16 : 0) +
  (b_unres != 0 ? 32 : 0) +
  (any_file != 0 ? 64 : 0);
fn sort_key_cmp(pa:int, ia:int, pb:int, ib:int) -> int =
  pa < pb ? 0 : pa > pb ? 2 : cmp_u(ia, ib);
fn delta_pair_valid(before_eq:int, after_eq:int) -> int =
  before_eq == 0 ? 0 : after_eq == 0 ? 0 : 1;
fn node_match(cat_p:int, cat_eq:int, ord_p:int, ord_eq:int) -> int =
  cat_p != 0 ? (cat_eq == 0 ? 0 : ord_p != 0 ? (ord_eq != 0 ? 1 : 0) : 1) :
  ord_p != 0 ? (ord_eq != 0 ? 1 : 0) : 1;
fn affected_file(chg:int, gr:int, vf:int) -> int =
  chg != 0 ? 1 : gr != 0 ? 1 : vf != 0 ? 1 : 0;
fn removed_count(old_cnt:int, kept_cnt:int) -> int =
  old_cnt >= kept_cnt ? old_cnt - kept_cnt : 0;
fn total_counts(d:int, u:int, f:int, r:int) -> int = d + u + f + r;
fn is_bucket(p:int, b:int) -> int = p == b ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? cmp_u(a, b) :
  op == 1 ? catalog_valid(a, b) :
  op == 2 ? test_valid(a, b, c, d) :
  op == 3 ? target_cat_ord(a, b, c, d, e) :
  op == 4 ? classify_empty(a, b) :
  op == 5 ? classify_target_flags(a, b, c, d, e) :
  op == 6 ? priority_from_masks(a, b, c, d) :
  op == 7 ? reason_mask(a, b, c, d, e, f, g) :
  op == 8 ? sort_key_cmp(a, b, c, d) :
  op == 9 ? delta_pair_valid(a, b) :
  op == 10 ? node_match(a, b, c, d) :
  op == 11 ? affected_file(a, b, c) :
  op == 12 ? removed_count(a, b) :
  op == 13 ? total_counts(a, b, c, d) :
  op == 14 ? is_bucket(a, b) :
  op == 15 ? target_valid(a, b, c, d, e, f, g, 1) : 0;
