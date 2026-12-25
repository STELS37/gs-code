fn valid_width(w:int) -> int = w < 1 ? 0 : (w > 65536 ? 0 : 1);
fn valid_extend(w:int, t:int) -> int = valid_width(w) != 0 ? (valid_width(t) != 0 ? (t < w ? 0 : 1) : 0) : 0;
fn valid_trunc(w:int, t:int) -> int = valid_width(w) != 0 ? (valid_width(t) != 0 ? (t > w ? 0 : 1) : 0) : 0;
fn word_mod(w:int) -> int = w == 1 ? 2 : (w == 4 ? 16 : (w == 8 ? 256 : (w == 16 ? 65536 : (w == 32 ? 4294967296 : 0))));
fn word_sign(w:int) -> int = w == 1 ? 1 : (w == 4 ? 8 : (w == 8 ? 128 : (w == 16 ? 32768 : (w == 32 ? 2147483648 : 0))));
fn fits_u(x:int, mask:int) -> int = x < 0 ? 0 : (x > mask ? 0 : 1);
fn fits_s(x:int, s:int) -> int = x < (0 - s) ? 0 : (x >= s ? 0 : 1);
fn to_signed(u:int, m:int, s:int) -> int = u >= s ? (u - m) : u;
fn add_m(a:int, b:int, m:int) -> int = (a + b) >= m ? (a + b - m) : (a + b);
fn sub_m(a:int, b:int, m:int) -> int = (a - b) < 0 ? (a - b + m) : (a - b);
fn neg_m(a:int, m:int) -> int = a == 0 ? 0 : (m - a);
fn not_m(a:int, mask:int) -> int = mask - a;
fn ult_m(a:int, b:int) -> int = a < b ? 1 : 0;
fn slt_m(a:int, b:int, m:int, s:int) -> int = to_signed(a, m, s) < to_signed(b, m, s) ? 1 : 0;
fn shl_ovf(b:int, w:int) -> int = b >= w ? 1 : 0;
fn ashr_sat(a:int, b:int, w:int, m:int, s:int) -> int = b >= w ? (to_signed(a, m, s) < 0 ? (m - 1) : 0) : 2;
fn sext_val(sval:int, mt:int) -> int = sval < 0 ? (sval + mt) : sval;
fn sext_m(a:int, w:int, t:int) -> int = valid_extend(w, t) != 0 ? sext_val(to_signed(a, word_mod(w), word_sign(w)), word_mod(t)) : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? valid_width(a) :
  op == 1 ? valid_extend(a, b) :
  op == 2 ? valid_trunc(a, b) :
  op == 3 ? word_mod(a) :
  op == 4 ? word_sign(a) :
  op == 5 ? fits_u(a, word_mod(b) - 1) :
  op == 6 ? fits_s(a, word_sign(b)) :
  op == 7 ? to_signed(a, word_mod(b), word_sign(b)) :
  op == 8 ? add_m(a, b, word_mod(c)) :
  op == 9 ? sub_m(a, b, word_mod(c)) :
  op == 10 ? neg_m(a, word_mod(b)) :
  op == 11 ? not_m(a, word_mod(b) - 1) :
  op == 12 ? ult_m(a, b) :
  op == 13 ? slt_m(a, b, word_mod(c), word_sign(c)) :
  op == 14 ? shl_ovf(a, b) :
  op == 15 ? ashr_sat(a, b, c, word_mod(c), word_sign(c)) :
  op == 16 ? sext_m(a, b, c) :
  0;
