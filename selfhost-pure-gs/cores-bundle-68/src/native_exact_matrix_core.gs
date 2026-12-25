fn check_basis_dims(rows:int, width:int) -> int =
  (rows >= 1) ? ((rows <= 64) ? ((width >= 1) ? ((width <= 64) ? 1 : 0) : 0) : 0) : 0;

fn check_work_budget(work:int) -> int =
  (work <= 200000) ? 1 : 0;

fn gcd_done(a:int, b:int) -> int =
  (a == 0) ? b : ((b == 0) ? a : a);

fn gs1(a:int, b:int) -> int = gcd_done(a, b);
fn gs2(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs1(a - b, b) : gs1(a, b - a);
fn gs3(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs2(a - b, b) : gs2(a, b - a);
fn gs4(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs3(a - b, b) : gs3(a, b - a);
fn gs5(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs4(a - b, b) : gs4(a, b - a);
fn gs6(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs5(a - b, b) : gs5(a, b - a);
fn gs7(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs6(a - b, b) : gs6(a, b - a);
fn gs8(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs7(a - b, b) : gs7(a, b - a);
fn gs9(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs8(a - b, b) : gs8(a, b - a);
fn gs10(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs9(a - b, b) : gs9(a, b - a);
fn gs11(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs10(a - b, b) : gs10(a, b - a);
fn gs12(a:int, b:int) -> int = (a == 0) ? b : (b == 0) ? a : (a == b) ? a : (a > b) ? gs11(a - b, b) : gs11(a, b - a);

fn gcd_sub(a:int, b:int) -> int = gs12(a, b);

fn dot2(c0:int, v0:int, c1:int, v1:int) -> int =
  c0 * v0 + c1 * v1;

fn dot3(c0:int, v0:int, c1:int, v1:int, c2:int, v2:int) -> int =
  c0 * v0 + c1 * v1 + c2 * v2;

fn det2x2_nonsingular(a00:int, a01:int, a10:int, a11:int) -> int =
  (a00 * a11 != a01 * a10) ? 1 : 0;

fn reconstruct_ok(w0:int, b0:int, w1:int, b1:int, row_j:int, denom:int) -> int =
  (w0 * b0 + w1 * b1 == row_j * denom) ? 1 : 0;

fn monomial_pow(base:int, exp:int) -> int =
  (exp == 0) ? 1 :
  (exp == 1) ? base :
  (exp == 2) ? base * base :
  (exp == 3) ? base * base * base :
  (exp == 4) ? base * base * base * base :
  (exp == 5) ? base * base * base * base * base :
  (exp == 6) ? (base * base * base) * (base * base * base) :
  (exp == 7) ? base * (base * base * base) * (base * base * base) :
  (exp == 8) ? (base * base * base * base) * (base * base * base * base) :
  (exp == 9) ? base * (base * base * base * base) * (base * base * base * base) :
  (exp == 10) ? (base * base * base * base * base) * (base * base * base * base * base) :
  0;

fn b0(r:int, p:int) -> int = (r >= 1) ? (p + 1) : p;
fn b1(r:int, p:int) -> int = (r >= 2) ? b0(r - 2, p + 1) : b0(r, p);
fn b2(r:int, p:int) -> int = (r >= 4) ? b1(r - 4, p + 1) : b1(r, p);
fn b3(r:int, p:int) -> int = (r >= 8) ? b2(r - 8, p + 1) : b2(r, p);
fn b4(r:int, p:int) -> int = (r >= 16) ? b3(r - 16, p + 1) : b3(r, p);
fn b5(r:int, p:int) -> int = (r >= 32) ? b4(r - 32, p + 1) : b4(r, p);
fn b6(r:int, p:int) -> int = (r >= 64) ? b5(r - 64, p + 1) : b5(r, p);
fn b7(r:int, p:int) -> int = (r >= 128) ? b6(r - 128, p + 1) : b6(r, p);
fn b8(r:int, p:int) -> int = (r >= 256) ? b7(r - 256, p + 1) : b7(r, p);
fn b9(r:int, p:int) -> int = (r >= 512) ? b8(r - 512, p + 1) : b8(r, p);
fn b10(r:int, p:int) -> int = (r >= 1024) ? b9(r - 1024, p + 1) : b9(r, p);
fn b11(r:int, p:int) -> int = (r >= 2048) ? b10(r - 2048, p + 1) : b10(r, p);
fn b12(r:int, p:int) -> int = (r >= 4096) ? b11(r - 4096, p + 1) : b11(r, p);
fn b13(r:int, p:int) -> int = (r >= 8192) ? b12(r - 8192, p + 1) : b12(r, p);
fn b14(r:int, p:int) -> int = (r >= 16384) ? b13(r - 16384, p + 1) : b13(r, p);
fn b15(r:int, p:int) -> int = (r >= 32768) ? b14(r - 32768, p + 1) : b14(r, p);

fn bitlen_m1(n:int) -> int =
  (n >= 32768) ? 15 :
  (n >= 16384) ? 14 :
  (n >= 8192) ? 13 :
  (n >= 4096) ? 12 :
  (n >= 2048) ? 11 :
  (n >= 1024) ? 10 :
  (n >= 512) ? 9 :
  (n >= 256) ? 8 :
  (n >= 128) ? 7 :
  (n >= 64) ? 6 :
  (n >= 32) ? 5 :
  (n >= 16) ? 4 :
  (n >= 8) ? 3 :
  (n >= 4) ? 2 :
  (n >= 2) ? 1 : 0;

fn pow_mat_products(count:int) -> int =
  (count == 0) ? 0 : b15(count, 0) + bitlen_m1(count);

fn is_unit_coeff(c:int, neg_flag:int) -> int =
  (c == 1) ? ((neg_flag == 1) ? 2 : 1) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_basis_dims(a, b) :
  (mode == 1) ? check_work_budget(a) :
  (mode == 2) ? gcd_sub(a, b) :
  (mode == 3) ? dot2(a, b, c, d) :
  (mode == 4) ? dot3(a, b, c, d, e, f) :
  (mode == 5) ? det2x2_nonsingular(a, b, c, d) :
  (mode == 6) ? reconstruct_ok(a, b, c, d, e, f) :
  (mode == 7) ? monomial_pow(a, b) :
  (mode == 8) ? pow_mat_products(a) :
  (mode == 9) ? is_unit_coeff(a, b) :
  999;
