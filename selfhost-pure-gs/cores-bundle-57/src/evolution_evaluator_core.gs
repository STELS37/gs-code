fn is_canonical_wire(equal_flag:int) -> int =
  (equal_flag == 1) ? 1 : 0;

fn check_cert_decision(status:int, cert_avail:int, rel_avail:int, verified:int) -> int =
  (status == 0) ?
    ((cert_avail == 1) ?
      ((rel_avail == 1) ?
        ((verified == 1) ? 1 : 2) : 0) : 0) : 0;

fn is_unexpected_change(intended_flag:int, status:int) -> int =
  (intended_flag == 0) ?
    ((status == 1) ? 1 : ((status == 2) ? 1 : 0)) : 0;

fn is_unresolved_behavior(status:int) -> int =
  (status == 3) ? 1 : ((status == 4) ? 1 : 0);

fn is_contract_failed(status:int) -> int =
  (status == 1) ? 1 : 0;

fn is_contract_unknown(status:int) -> int =
  (status == 3) ? 1 : ((status == 4) ? 1 : 0);

fn task_failed(task_present:int, task_status:int) -> int =
  (task_present == 1) ? ((task_status == 1) ? 1 : 0) : 0;

fn task_not_proven(task_present:int, task_status:int) -> int =
  (task_present == 1) ? ((task_status == 0) ? 0 : 1) : 0;

fn eval_verdict(unexpected_cnt:int, task_present:int, task_status:int, contract_failed:int, unresolved_cnt:int, contract_unknown:int) -> int =
  (unexpected_cnt > 0) ? 1 :
  (task_failed(task_present, task_status) == 1) ? 1 :
  (contract_failed > 0) ? 1 :
  (unresolved_cnt > 0) ? 2 :
  (task_not_proven(task_present, task_status) == 1) ? 2 :
  (contract_unknown > 0) ? 2 :
  0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_canonical_wire(a) :
  (mode == 1) ? check_cert_decision(a, b, c, d) :
  (mode == 2) ? check_cert_decision(a, b, c, d) :
  (mode == 3) ? check_cert_decision(a, b, c, d) :
  (mode == 4) ? is_unexpected_change(a, b) :
  (mode == 5) ? is_unresolved_behavior(a) :
  (mode == 6) ? is_contract_failed(a) :
  (mode == 7) ? is_contract_unknown(a) :
  (mode == 8) ? eval_verdict(a, b, c, d, e, f) :
  999;
