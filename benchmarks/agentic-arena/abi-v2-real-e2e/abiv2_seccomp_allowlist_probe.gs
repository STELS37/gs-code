effect(write, exit_group)
fn seccomp_allowlist_probe(x:int) -> int =
  let b0 = sys_write_byte(1, 79) in
  let b1 = sys_write_byte(1, 75) in
  let b2 = sys_write_byte(1, 10) in
  sys_exit((b0 >= 0 && b1 >= 0 && b2 >= 0) ? 0 : 1);
