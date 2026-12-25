fn skip_demand_node(seen:int, is_prod:int, is_cap:int) -> int =
  seen != 0 ? 1 : is_prod != 0 ? 1 : is_cap != 0 ? 1 : 0;
fn include_order_node(seen:int, is_cap:int) -> int =
  seen != 0 ? 1 : is_cap != 0 ? 1 : 0;
fn either_guard(a:int, b:int) -> int =
  a == 2 ? 2 :
  b == 2 ? 2 :
  a == 1 ? b :
  b == 1 ? a :
  a == b ? a :
  a == 0 ? 0 :
  b == 0 ? 0 : 100;
fn select_guard(c_lit:int, c_val:int, c_flag1:int, c_id:int, a:int, b:int) -> int =
  a == b ? a :
  c_lit != 0 ? (c_val != 0 ? a : b) :
  a == 0 ? 0 :
  b == 0 ? 0 :
  c_flag1 != 0 ? 0 :
  (a == 2 ? (b == 1 ? c_id : 300) : (a == 1 ? (b == 2 ? 200 : 300) : 300));
fn lookup_guard(has_g:int, val:int) -> int = has_g != 0 ? val : 1;
fn lazy_guard_combine(arg0:int, a_t:int, a_e:int, c_lit:int, c_val:int, c_flag1:int, c_id:int) -> int =
  either_guard(arg0, select_guard(c_lit, c_val, c_flag1, c_id, a_t, a_e));
fn strict_guard_3(a:int, b:int, c:int) -> int =
  either_guard(either_guard(1, a), either_guard(b, c));
fn order_compare(ra:int, rb:int) -> int =
  ra < rb ? 0 : ra == rb ? 1 : 2;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? skip_demand_node(a, b, c) :
  op == 1 ? include_order_node(a, b) :
  op == 2 ? either_guard(a, b) :
  op == 3 ? select_guard(a, b, c, d, e, f) :
  op == 4 ? lookup_guard(a, b) :
  op == 5 ? lazy_guard_combine(a, b, c, d, e, f, g) :
  op == 6 ? strict_guard_3(a, b, c) :
  op == 7 ? order_compare(a, b) : 999;
