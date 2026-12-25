fn ensure_order_valid(unreach_first:int, warp_metric:int, fail_metric:int) -> int =
  (unreach_first == 1) ? ((warp_metric < fail_metric) ? 1 : 0) : 0;

fn rule_match(rc_ok:int, has_fwmark:int, has_mark:int, has_table:int) -> int =
  (rc_ok == 1) ?
  ((has_fwmark == 1) ?
  ((has_mark == 1) ?
  ((has_table == 1) ? 1 : 0) : 0) : 0) : 0;

fn need_rule_add(rule_present:int) -> int =
  (rule_present == 0) ? 1 : 0;

fn verify_family(iface_present:int, rc_ok:int, has_dev_iface:int, has_table:int, has_ordinary_dev:int) -> int =
  (iface_present == 1) ?
  ((rc_ok == 1) ?
  ((has_dev_iface == 1) ?
  ((has_table == 1) ? 1 : 99) : 99) : 99) :
  ((rc_ok == 0) ?
  ((has_ordinary_dev == 0) ? 2 : 99) : 99);

fn overall_policy_ok(v4_mode:int, v6_mode:int) -> int =
  ((v4_mode == 1) ? ((v6_mode == 1) ? 1 : ((v6_mode == 2) ? 1 : 0)) :
  ((v4_mode == 2) ? ((v6_mode == 1) ? 1 : ((v6_mode == 2) ? 1 : 0)) : 0));

fn expected_mode(iface_present:int) -> int =
  (iface_present == 1) ? 1 : 2;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? ensure_order_valid(a, b, c) :
  (mode == 1) ? rule_match(a, b, c, d) :
  (mode == 2) ? need_rule_add(a) :
  (mode == 3) ? verify_family(a, b, c, d, e) :
  (mode == 4) ? overall_policy_ok(a, b) :
  (mode == 5) ? expected_mode(a) : 0;
