fn interface_status(has_next:int, sig_same:int) -> int =
  (has_next == 0) ? 1 : ((sig_same == 0) ? 2 : 0);

fn contract_changed(pre_eq:int, post_eq:int) -> int =
  ((pre_eq == 0) ? 1 : 0) + ((post_eq == 0) ? 2 : 0);

fn needs_probe(pre_changed:int, post_changed:int) -> int =
  (pre_changed == 1) ? 1 : ((post_changed == 1) ? 1 : 0);

fn needs_promise_probe(post_changed:int, old_ensures_len:int) -> int =
  (post_changed == 1) ? ((old_ensures_len > 0) ? 1 : 0) : 0;

fn probe_ensures_count(old_ensures_len:int) -> int =
  (old_ensures_len > 0) ? old_ensures_len : 1;

fn should_emit_report(entries_len:int) -> int =
  (entries_len > 0) ? 1 : 0;

fn map_evidence_status(ev_status:int) -> int =
  (ev_status == 0) ? 0 : ((ev_status == 1) ? 1 : ev_status);

fn promise_status(failed_cnt:int, proven_cnt:int, total_cnt:int) -> int =
  (total_cnt == 0) ? 3 : ((failed_cnt > 0) ? 1 : ((proven_cnt == total_cnt) ? 0 : 2));

fn agg_status(regression_cnt:int, preserved_cnt:int, total_cnt:int) -> int =
  (regression_cnt > 0) ? 1 : ((preserved_cnt == total_cnt) ? 0 : 2);

fn needs_check_program(probes_len:int) -> int =
  (probes_len > 0) ? 1 : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? interface_status(a, b) :
  (mode == 1) ? contract_changed(a, b) :
  (mode == 2) ? needs_probe(a, b) :
  (mode == 3) ? needs_promise_probe(a, b) :
  (mode == 4) ? probe_ensures_count(a) :
  (mode == 5) ? should_emit_report(a) :
  (mode == 6) ? map_evidence_status(a) :
  (mode == 7) ? promise_status(a, b, c) :
  (mode == 8) ? agg_status(a, b, c) :
  (mode == 9) ? needs_check_program(a) :
  999;
