import std/frame-abi

fn solve(a:int, b:int) -> int =
  let ver_ok = (a == fabi_version()) ? fabi_ok() : fabi_err_bad_version() in
  fabi_hdr_words() + std_max(0, b) + ver_ok;
