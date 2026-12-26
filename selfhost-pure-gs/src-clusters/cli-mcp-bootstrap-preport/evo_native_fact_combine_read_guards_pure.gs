fn leaf_evidence_share_hit(has_known: int, same_prior: int, same_mask: int, same_n: int, same_incidence: int, same_len_uses: int, same_reads_uses: int) -> int =
  (has_known == 1 && same_prior == 1 && same_mask == 1 && same_n == 1 && same_incidence == 1 && same_len_uses == 1 && same_reads_uses == 1) ? 1 : 0;

fn merged_evidence_share_hit(has_known: int, same_a: int, same_b: int) -> int =
  (has_known == 1 && same_a == 1 && same_b == 1) ? 1 : 0;

fn impact_route(is_keyed: int, is_derived: int, is_fixed: int) -> int =
  is_keyed == 1 ? 1 : (is_derived == 1 ? 2 : (is_fixed == 0 ? 3 : 0));

fn key_id_lookup_action(has_id: int, create_flag: int) -> int =
  has_id == 1 ? 1 : (create_flag == 1 ? 2 : 0);

fn read_transition_miss(is_transition_mode: int, same_incoming: int) -> int =
  (is_transition_mode == 1 && same_incoming == 0) ? 1 : 0;

fn read_validation_hit(has_known: int, same_source: int, same_id: int, same_current: int, same_token: int, same_detailed: int) -> int =
  (has_known == 1 && same_source == 1 && same_id == 1 && same_current == 1 && same_token == 1 && same_detailed == 1) ? 1 : 0;

fn read_length_changed(has_len: int, recorded_len: int, actual_len: int) -> int =
  (has_len == 1 && recorded_len != actual_len) ? 1 : 0;

fn read_should_check_impact(is_whole: int, is_keyed: int, has_points: int) -> int =
  ((is_whole == 0 || is_keyed == 1) && (has_points == 1 || is_whole == 1)) ? 1 : 0;

fn evo_native_fact_combine_read_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? leaf_evidence_share_hit(a, b, c, d, e, f, g) :
  op == 2 ? merged_evidence_share_hit(a, b, c) :
  op == 3 ? impact_route(a, b, c) :
  op == 4 ? key_id_lookup_action(a, b) :
  op == 5 ? read_transition_miss(a, b) :
  op == 6 ? read_validation_hit(a, b, c, d, e, f) :
  op == 7 ? read_length_changed(a, b, c) :
  op == 8 ? read_should_check_impact(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_fact_combine_read_dispatch(op, a, b, c, d, e, f, g);
