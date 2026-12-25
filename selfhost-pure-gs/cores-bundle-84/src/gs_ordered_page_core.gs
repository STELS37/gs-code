fn valid_needle_abs(x:int) -> int = x > 9007199254740991 ? 0 : 1;
fn valid_n(n:int) -> int = n < 0 ? 0 : (n > 128 ? 0 : 1);
fn valid_start(s:int) -> int = s == 0 ? 1 : (s == 1 ? 1 : 0);
fn valid_stride(st:int) -> int = st == 1 ? 1 : (st == 2 ? 1 : 0);
fn valid_len(vl:int) -> int = vl > 128 ? 0 : 1;
fn last_index(s:int, st:int, n:int) -> int = n > 0 ? (s + st * (n - 1)) : 0;
fn span_ok(vl:int, s:int, st:int, n:int) -> int = n == 0 ? 1 : (last_index(s, st, n) < vl ? 1 : 0);
fn can_run(nok:int, vl:int, s:int, st:int, n:int) -> int =
  nok == 0 ? 0 :
  valid_n(n) == 0 ? 0 :
  valid_start(s) == 0 ? 0 :
  valid_stride(st) == 0 ? 0 :
  valid_len(vl) == 0 ? 0 :
  span_ok(vl, s, st, n);
fn is_narrow(k:int) -> int = k == 1 ? 1 : 0;
fn valid_rank(r:int, n:int) -> int = r < 0 ? 0 : (r > n ? 0 : 1);
fn upper_flag(u:int) -> int = u != 0 ? 1 : 0;
fn page_action(nok:int, vl:int, s:int, st:int, n:int, hk:int) -> int =
  can_run(nok, vl, s, st, n) == 0 ? 0 : (hk == 0 ? 1 : 2);
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? valid_needle_abs(a) :
  op == 1 ? valid_n(a) :
  op == 2 ? valid_start(a) :
  op == 3 ? valid_stride(a) :
  op == 4 ? valid_len(a) :
  op == 5 ? last_index(a, b, c) :
  op == 6 ? span_ok(a, b, c, d) :
  op == 7 ? can_run(a, b, c, d, e) :
  op == 8 ? is_narrow(a) :
  op == 9 ? valid_rank(a, b) :
  op == 10 ? upper_flag(a) :
  op == 11 ? page_action(a, b, c, d, e, f) :
  999;
