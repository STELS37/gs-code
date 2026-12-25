fn cache_hit(in_cache:int) -> int = in_cache != 0 ? 1 : 0;
fn should_certify_fn(has_next:int, bh:int, ah:int) -> int =
  has_next != 0 ? (bh != ah ? 1 : 0) : 0;
fn keep_rule_list(rc:int) -> int = rc > 0 ? 1 : 0;
fn snapshot_cache_hit(rev:int, ver:int) -> int = rev == ver ? 1 : 0;
fn is_eligible(goals_len:int) -> int = goals_len == 0 ? 1 : 0;
fn include_experiment(has_lead:int) -> int = has_lead != 0 ? 1 : 0;
fn select_updated(hn:int, nid:int, hs:int, sid:int) -> int =
  hn == 0 ? (hs == 0 ? 0 : 1) :
  hs == 0 ? 1 :
  nid != sid ? 1 : 0;
fn derive_action(in_cache:int, has_next:int, bh:int, ah:int, cert_ok:int) -> int =
  in_cache != 0 ? 0 :
  has_next == 0 ? 1 :
  bh == ah ? 1 :
  cert_ok != 0 ? 2 : 3;
fn advance_pos(pos:int, exp_len:int) -> int = pos < exp_len ? pos + 1 : pos;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? cache_hit(a) :
  op == 1 ? should_certify_fn(a, b, c) :
  op == 2 ? keep_rule_list(a) :
  op == 3 ? snapshot_cache_hit(a, b) :
  op == 4 ? is_eligible(a) :
  op == 5 ? include_experiment(a) :
  op == 6 ? select_updated(a, b, c, d) :
  op == 7 ? derive_action(a, b, c, d, e) :
  op == 8 ? advance_pos(a, b) : 999;
