fn prog_handoff_retired_state(has_retired: int) -> int =
  has_retired != 0 ? 1 : 0;

fn prog_changed_handoff_kind(is_lifecycle: int, is_composition: int, has_handoff_id: int) -> int =
  has_handoff_id == 0 ? 0 : (is_composition != 0 ? 1 : (is_lifecycle != 0 ? 2 : 3));

fn prog_hist_at_route(has_head: int, rev: int, rows_len: int, head_rev: int) -> int =
  (has_head == 0 || rev >= rows_len) ? 0 : (rev == 0 ? 1 : (rev == head_rev ? 2 : 3));

fn prog_anchor_valid(has_head: int, rev: int, head_rev: int, has_genesis_layout: int) -> int =
  (has_head == 0 || rev > head_rev) ? 0 : (has_genesis_layout == 0 ? 1 : 2);

fn prog_anchor_step_right(anchor_val: int, rev: int) -> int =
  anchor_val <= rev ? 1 : 0;

fn prog_layout_at_route(has_anchor: int, anchor_rev: int, in_cache: int) -> int =
  has_anchor == 0 ? 0 : (anchor_rev == 0 ? 1 : (in_cache != 0 ? 2 : 3));

fn prog_store_init_ok(has_journal: int) -> int =
  has_journal == 0 ? 1 : 0;

fn prog_expected_rev_ok(has_head: int, expected_rev: int, head_rev: int) -> int =
  (has_head != 0 && expected_rev == head_rev) ? 1 : 0;

fn cli_prog_handoff_anchor(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prog_handoff_retired_state(a) :
  (op == 1 ? prog_changed_handoff_kind(a, b, c) :
  (op == 2 ? prog_hist_at_route(a, b, c, d) :
  (op == 3 ? prog_anchor_valid(a, b, c, d) :
  (op == 4 ? prog_anchor_step_right(a, b) :
  (op == 5 ? prog_layout_at_route(a, b, c) :
  (op == 6 ? prog_store_init_ok(a) :
  prog_expected_rev_ok(a, b, c))))))));
