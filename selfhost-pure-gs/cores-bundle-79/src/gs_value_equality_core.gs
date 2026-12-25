fn same_ref(a:int, b:int) -> int = a == b ? 1 : 0;
fn choice_equal(ca:int, cb:int, tag_a:int, tag_b:int, val_eq:int) -> int =
  ca == 0 ? (cb == 0 ? 2 : 0) :
  cb == 0 ? 0 :
  ca == cb ? (tag_a == tag_b ? (val_eq != 0 ? 1 : 0) : 0) : 0;
fn seq_brand_equal(ta:int, tb:int, la:int, lb:int, edge:int) -> int =
  ta == 0 ? (tb == 0 ? 2 : 0) :
  tb == 0 ? 0 :
  ta == tb ? (la == lb ? (edge == la ? 1 : 0) : 0) : 0;
fn seq_brand_flat_equal(ta:int, tb:int, vals_eq:int) -> int =
  ta == 0 ? (tb == 0 ? 2 : 0) :
  tb == 0 ? 0 :
  ta == tb ? (vals_eq != 0 ? 1 : 0) : 0;
fn obj_header_ok(na:int, nb:int, oa:int, ob:int, ka:int, kb:int) -> int =
  na == 0 ? 0 : nb == 0 ? 0 : oa == 0 ? 0 : ob == 0 ? 0 : ka == kb ? 1 : 0;
fn seq_dispatch(sa:int, sb:int, la:int, lb:int, kb:int, pa:int) -> int =
  sa == 0 ? (sb == 0 ? 0 : 1) :
  sb == 0 ? 1 :
  la != lb ? 1 :
  kb != 0 ? 2 :
  pa != 0 ? 3 : 4;
fn array_header_ok(aa:int, ab:int, la:int, lb:int) -> int =
  aa == 0 ? (ab == 0 ? 2 : 0) :
  ab == 0 ? 0 :
  la == lb ? 1 : 0;
fn common_edge_eq(edge:int, len:int) -> int = edge == len ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? same_ref(a, b) :
  op == 1 ? choice_equal(a, b, c, d, e) :
  op == 2 ? seq_brand_equal(a, b, c, d, e) :
  op == 3 ? seq_brand_flat_equal(a, b, c) :
  op == 4 ? obj_header_ok(a, b, c, d, e, f) :
  op == 5 ? seq_dispatch(a, b, c, d, e, f) :
  op == 6 ? array_header_ok(a, b, c, d) :
  op == 7 ? common_edge_eq(a, b) : 999;
