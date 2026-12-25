import std/math

// Pure-scalar FrameABI v1 contract check (mirrors std/frame-abi constants:
// fabi_version=1, fabi_hdr_words=4, fabi_ok=0, fabi_err_bad_version=2)
fn solve(a:int, b:int) -> int =
  let ver_ok = (a == 1) ? 0 : 2 in
  4 + std_max(0, b) + ver_ok;
