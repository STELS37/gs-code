fn decision_side(is_br:int, ng:int, g:int, yes_f:int, nid:int, ny:int, nn:int) -> int =
  is_br != 0 ? (ng == g ? (yes_f != 0 ? ny : nn) : nid) : nid;
fn branch_reduce(aid:int, bid:int, inc:int) -> int =
  aid == bid ? 0 : (inc != 0 ? 1 : 2);
fn need_alloc(aid:int, bid:int, inc:int) -> int =
  aid == bid ? 0 : (inc != 0 ? 0 : 1);
fn ite_shortcut(cb:int, cv:int, aid:int, bid:int, yid:int, nid:int, inc:int) -> int =
  cb != 0 ? (cv != 0 ? 1 : 2) :
  aid == bid ? 1 :
  (aid == yid ? (bid == nid ? 3 : (inc != 0 ? 4 : 5)) : (inc != 0 ? 4 : 5));
fn pick_g(has_g:int, g:int, nb:int, ng:int) -> int =
  nb == 0 ? g : (has_g == 0 ? ng : (ng < g ? ng : g));
fn pick_has_g(has_g:int, nb:int) -> int =
  has_g != 0 ? 1 : (nb != 0 ? 1 : 0);
fn ordered3(b1:int, g1:int, b2:int, g2:int, b3:int, g3:int) -> int =
  pick_g(
    pick_has_g(b1, b2),
    pick_g(b1, g1, b2, g2),
    b3,
    g3
  );
fn ite_needs_tick(cb:int, aid:int, bid:int, yid:int, nid:int, inc:int) -> int =
  ite_shortcut(cb, 0, aid, bid, yid, nid, inc) == 5 ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? decision_side(a, b, c, d, e, f, g) :
  op == 1 ? branch_reduce(a, b, c) :
  op == 2 ? need_alloc(a, b, c) :
  op == 3 ? ite_shortcut(a, b, c, d, e, f, g) :
  op == 4 ? pick_g(a, b, c, d) :
  op == 5 ? ordered3(a, b, c, d, e, f) :
  op == 6 ? ite_needs_tick(a, b, c, d, e, f) :
  999;
