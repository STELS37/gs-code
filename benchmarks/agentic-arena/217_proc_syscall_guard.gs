import std/proc

// Linux x86_64 process syscall number invariants (dup2/fork/vfork).
fn solve(s_dup2:int, s_fork:int) -> int =
  (std_sys_dup2() == s_dup2 && std_sys_fork() == s_fork && std_sys_vfork() == 58) ? (s_dup2 + s_fork + std_sys_vfork()) : -1;
