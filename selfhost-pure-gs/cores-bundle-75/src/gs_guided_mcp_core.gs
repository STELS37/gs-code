fn register_allowed(already_reg:int) -> int = already_reg == 0 ? 1 : 0;
fn tool_readonly_hint(stateful:int) -> int = stateful == 0 ? 1 : 0;
fn tool_idempotent_hint(stateful:int, has_exp:int, exp_idem:int) -> int =
  has_exp != 0 ? (exp_idem != 0 ? 1 : 0) : (stateful == 0 ? 1 : 0);
fn annotations_mask(stateful:int, has_exp:int, exp_idem:int) -> int =
  (stateful == 0 ? 1 : 0) + (tool_idempotent_hint(stateful, has_exp, exp_idem) != 0 ? 4 : 0);
fn topic_is_selfhost(topic:int) -> int = topic == 1 ? 1 : 0;
fn extra_keys_valid(topic:int, has_extra:int) -> int =
  topic == 1 ? 1 : (has_extra == 0 ? 1 : 0);
fn community_mode(has_agenda:int, topic:int, is_research:int) -> int =
  has_agenda == 0 ? 0 :
  topic == 1 ? 0 :
  topic == 0 ? (is_research == 0 ? 1 : 2) :
  topic == 2 ? 2 :
  topic == 3 ? 2 :
  topic == 4 ? 2 : 0;
fn community_status(fetch_ok:int) -> int = fetch_ok != 0 ? 1 : 2;
fn guide_action(topic:int, has_extra:int, has_agenda:int, is_research:int) -> int =
  topic == 1 ? 1 :
  has_extra != 0 ? 0 :
  community_mode(has_agenda, topic, is_research) == 1 ? 2 :
  community_mode(has_agenda, topic, is_research) == 2 ? 3 : 4;
fn normalize_topic(has_topic:int, topic:int) -> int = has_topic == 0 ? 0 : topic;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? register_allowed(a) :
  op == 1 ? tool_readonly_hint(a) :
  op == 2 ? tool_idempotent_hint(a, b, c) :
  op == 3 ? annotations_mask(a, b, c) :
  op == 4 ? topic_is_selfhost(a) :
  op == 5 ? extra_keys_valid(a, b) :
  op == 6 ? community_mode(a, b, c) :
  op == 7 ? community_status(a) :
  op == 8 ? guide_action(a, b, c, d) :
  op == 9 ? normalize_topic(a, b) : 999;
