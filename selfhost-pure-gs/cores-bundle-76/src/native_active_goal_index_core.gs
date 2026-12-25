fn fingerprint_ok(all_valid:int) -> int =
  (all_valid == 1) ? 1 : 0;

fn add_entry_ok(already_exists:int, has_execs:int, all_valid:int) -> int =
  (already_exists == 1) ? 0 :
  ((has_execs == 0) ? 1 : ((all_valid == 1) ? 1 : 0));

fn remove_entry_ok(exists:int, dep_deleted:int) -> int =
  (exists == 1) ? ((dep_deleted == 1) ? 1 : 0) : 0;

fn prune_group(ids_size:int) -> int =
  (ids_size == 0) ? 1 : 0;

fn prune_fn(groups_size:int) -> int =
  (groups_size == 0) ? 1 : 0;

fn select_skip_group(expected_non_null:int, expected_eq_current:int) -> int =
  (expected_non_null == 1) ? ((expected_eq_current == 1) ? 1 : 0) : 0;

fn select_include_member(expected_non_null:int, expected_eq_current:int, is_excluded:int) -> int =
  (select_skip_group(expected_non_null, expected_eq_current) == 0) ?
    ((is_excluded == 0) ? 1 : 0) : 0;

fn next_matching_groups(matching:int, expected_non_null:int, expected_eq_current:int) -> int =
  (select_skip_group(expected_non_null, expected_eq_current) == 1) ? (matching + 1) : matching;

fn next_edges_visited(edges:int, expected_non_null:int, expected_eq_current:int, member_count:int) -> int =
  (select_skip_group(expected_non_null, expected_eq_current) == 0) ? (edges + member_count) : edges;

fn is_bound(has_array:int) -> int =
  (has_array == 1) ? 1 : 0;

fn next_groups_visited(groups_visited:int) -> int =
  groups_visited + 1;

fn alloc_needed(present:int) -> int =
  (present == 0) ? 1 : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? fingerprint_ok(a) :
  (mode == 1) ? add_entry_ok(a, b, c) :
  (mode == 2) ? remove_entry_ok(a, b) :
  (mode == 3) ? prune_group(a) :
  (mode == 4) ? prune_fn(a) :
  (mode == 5) ? select_skip_group(a, b) :
  (mode == 6) ? select_include_member(a, b, c) :
  (mode == 7) ? next_matching_groups(a, b, c) :
  (mode == 8) ? next_edges_visited(a, b, c, d) :
  (mode == 9) ? is_bound(a) :
  (mode == 10) ? next_groups_visited(a) :
  (mode == 11) ? alloc_needed(a) : 0;
