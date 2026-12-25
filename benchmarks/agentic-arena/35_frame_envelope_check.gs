import std/frame-envelope

fn solve(a:int, b:int) -> int =
  let ver_ok = (a == fenv_version()) ? fenv_ok() : fenv_err_version() in
  ver_ok + (b > 0 ? 0 : fenv_err_bounds());
