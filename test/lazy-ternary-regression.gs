// Regression test for BL-018 / P0.4: lazy ternary & short-circuit codegen.
// Unselected branch calls an exponential (2^24) chain; if evaluated eagerly,
// runtime jumps from <5ms to >120ms.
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
// Nested 2^17 diamond without let-binding (mirrors original slteshka post-chain).
fn d0(x:int) -> int = x + 1;
fn d1(x:int) -> int = x == 0 ? d0(x) + 1 : d0(x) + 2;
fn d2(x:int) -> int = x == 0 ? d1(x) + 1 : d1(x) + 2;
fn d3(x:int) -> int = x == 0 ? d2(x) + 1 : d2(x) + 2;
fn d4(x:int) -> int = x == 0 ? d3(x) + 1 : d3(x) + 2;
fn d5(x:int) -> int = x == 0 ? d4(x) + 1 : d4(x) + 2;
fn d6(x:int) -> int = x == 0 ? d5(x) + 1 : d5(x) + 2;
fn d7(x:int) -> int = x == 0 ? d6(x) + 1 : d6(x) + 2;
fn d8(x:int) -> int = x == 0 ? d7(x) + 1 : d7(x) + 2;
fn d9(x:int) -> int = x == 0 ? d8(x) + 1 : d8(x) + 2;
fn d10(x:int) -> int = x == 0 ? d9(x) + 1 : d9(x) + 2;
fn d11(x:int) -> int = x == 0 ? d10(x) + 1 : d10(x) + 2;
fn d12(x:int) -> int = x == 0 ? d11(x) + 1 : d11(x) + 2;
fn d13(x:int) -> int = x == 0 ? d12(x) + 1 : d12(x) + 2;
fn d14(x:int) -> int = x == 0 ? d13(x) + 1 : d13(x) + 2;
fn d15(x:int) -> int = x == 0 ? d14(x) + 1 : d14(x) + 2;
fn d16(x:int) -> int = x == 0 ? d15(x) + 1 : d15(x) + 2;
fn d17(x:int) -> int = x == 0 ? d16(x) + 1 : d16(x) + 2;
fn main(mode:int) -> int =
  mode == 0 ? (mode == 0 ? 777 : h24(1)) :
  mode == 1 ? d17(0) :
  mode == 2 ? d17(1) :
  mode == 3 ? ((mode == 0 && h24(1) != 0) ? 1 : 2) :
  mode == 4 ? ((mode == 4 || h24(1) != 0) ? 3 : 4) :
  0;
