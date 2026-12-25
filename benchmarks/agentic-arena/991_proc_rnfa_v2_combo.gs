import std/proc
import std/regex_nfa

// Arena v2 milestone (991_proc_rnfa_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sys_dup2() + rnfa_max_states() + a + b;
