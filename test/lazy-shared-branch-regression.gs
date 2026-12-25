// Regression test for GS-SELFHOST-SHBR-LAZY-OPT: lazy emission on shared-branch (sh_br > 0) functions.
// Case A (mode 0): shared value inside untaken branch must NOT execute h24(1).
// Case A (mode 1): taken branch with shared value x used in both arms of inner ternary.
// Case B (mode 2, 3): shared ternary x = (c1 ? ... : ...) used across sibling arms (no 2^k cloning).
// Case C (mode 4): short-circuit && / || with shared branch variable.
fn h1(x:int) -> int = x + 1;
fn h2(x:int) -> int = h1(x) + h1(x);
fn h3(x:int) -> int = h2(x) + h2(x);
fn h4(x:int) -> int = h3(x) + h3(x);
fn h5(x:int) -> int = h4(x) + h4(x);
fn h6(x:int) -> int = h5(x) + h5(x);
fn h7(x:int) -> int = h6(x) + h6(x);
fn h8(x:int) -> int = h7(x) + h7(x);
fn h9(x:int) -> int = h8(x) + h8(x);
fn h10(x:int) -> int = h9(x) + h9(x);
fn h11(x:int) -> int = h10(x) + h10(x);
fn h12(x:int) -> int = h11(x) + h11(x);
fn h13(x:int) -> int = h12(x) + h12(x);
fn h14(x:int) -> int = h13(x) + h13(x);
fn h15(x:int) -> int = h14(x) + h14(x);
fn h16(x:int) -> int = h15(x) + h15(x);
fn h17(x:int) -> int = h16(x) + h16(x);
fn h18(x:int) -> int = h17(x) + h17(x);
fn h19(x:int) -> int = h18(x) + h18(x);
fn h20(x:int) -> int = h19(x) + h19(x);
fn h21(x:int) -> int = h20(x) + h20(x);
fn h22(x:int) -> int = h21(x) + h21(x);
fn h23(x:int) -> int = h22(x) + h22(x);
fn h24(x:int) -> int = h23(x) + h23(x);

fn case_a(flag:int, c:int) -> int =
  let x = h24(1) in
  flag == 0 ? 777 : (c == 0 ? x : x + 1);

fn case_b(c1:int, c2:int) -> int =
  let x = (c1 == 0 ? 100 : h24(1)) in
  c2 == 0 ? x : x + 10;

fn case_c(flag:int, c:int) -> int =
  let y = (c == 0 ? h24(1) : 55) in
  flag == 0 ? (flag == 1 && y != 0 ? 1 : 2) : (flag == 2 || y != 0 ? 3 : 4);

fn case_d(flag:int, c:int) -> int =
  let s = (c == 0 ? h24(1) : h24(1) + 1) in
  let t = (flag == 0 ? 777 : s) in
  let u = (flag == 0 ? 888 : (c == 0 ? t : t + 2)) in
  flag == 0 ? 999 : (c == 0 ? u : u + s);

fn main(mode:int) -> int =
  mode == 0 ? case_a(0, 0) :
  mode == 1 ? case_a(0, 1) :
  mode == 2 ? case_b(0, 0) :
  mode == 3 ? case_b(0, 1) :
  mode == 4 ? case_c(0, 0) :
  mode == 5 ? case_d(0, 0) :
  0;
