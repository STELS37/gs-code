fn classify_target_role(is_ru:int, is_control:int, scope_all:int, is_egress:int, is_pw:int, is_rep:int) -> int =
  (is_ru == 1) ?
  ((is_control == 1) ? 1 :
  ((scope_all == 1) ? (((is_egress == 1) ? 2 : ((is_pw == 1) ? 2 : ((is_rep == 1) ? 2 : 0)))) : 0)) :
  ((scope_all == 1) ? (((is_egress == 1) ? 2 : ((is_pw == 1) ? 2 : ((is_rep == 1) ? 2 : 0)))) : 0);

fn classify_target(is_dict:int, has_id:int, has_addr:int, dup_id:int, is_ru:int, is_control:int, scope_all:int, extra:int) -> int =
  (is_dict == 0) ? 0 :
  ((has_id == 0) ? 0 :
  ((has_addr == 0) ? 0 :
  ((dup_id == 1) ? 99 :
  classify_target_role(is_ru, is_control, scope_all, (extra == 1) ? 1 : ((extra == 3) ? 1 : 0), (extra == 2) ? 1 : ((extra == 4) ? 1 : 0), (extra == 5) ? 1 : 0))));

fn validate_target_row(ip_valid:int, dup_addr_mode:int) -> int =
  (ip_valid == 1) ? ((dup_addr_mode == 0) ? 1 : 0) : 0;

fn class_rank(mode:int) -> int =
  (mode == 1) ? 0 : ((mode == 2) ? 1 : 99);

fn effective_priority(has_prio:int, prio:int) -> int =
  (has_prio == 0) ? 1000 : ((prio == 0) ? 1000 : prio);

fn validate_topology_gate(schema_ok:int, scope_ok:int, has_canonical:int) -> int =
  (schema_ok == 0) ? 1 :
  ((scope_ok == 0) ? 2 :
  ((has_canonical == 0) ? 3 : 0));

fn resolve_ssh_gate(match_count:int, has_overlay:int, overlay_valid:int) -> int =
  (match_count == 1) ?
  ((has_overlay == 0) ? 1 : ((overlay_valid == 1) ? 2 : 3)) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? classify_target(a, b, c, d, e, f, g, 0) :
  (mode == 1) ? validate_target_row(a, b) :
  (mode == 2) ? class_rank(a) :
  (mode == 3) ? effective_priority(a, b) :
  (mode == 4) ? validate_topology_gate(a, b, c) :
  (mode == 5) ? resolve_ssh_gate(a, b, c) :
  (mode == 6) ? classify_target_role(a, b, c, d, e, f) : 0;
