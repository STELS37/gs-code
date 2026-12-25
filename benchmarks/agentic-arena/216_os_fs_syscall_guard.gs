import std/os-fs

// Linux x86_64 filesystem syscall number invariants (close/fstat/lstat).
fn solve(s_close:int, s_fstat:int) -> int =
  (std_sys_close() == s_close && std_sys_fstat() == s_fstat && std_sys_lstat() == 6) ? (s_close + s_fstat + std_sys_lstat()) : -1;
