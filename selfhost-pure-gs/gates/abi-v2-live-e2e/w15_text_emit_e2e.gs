effect(write, exit_group)
fn w15_emit(x:int) -> int =
  let a0 = sys_write_i64(1, 0) in
  let n0 = sys_write_byte(1, 10) in
  let a1 = sys_write_i64(1, 42) in
  let n1 = sys_write_byte(1, 10) in
  let a2 = sys_write_i64(1, 0 - 7) in
  let n2 = sys_write_byte(1, 10) in
  let a3 = sys_write_i64(1, 0 - 9223372036854775807 - 1) in
  let n3 = sys_write_byte(1, 10) in
  sys_exit((a0 >= 0 && n0 >= 0 && a1 >= 0 && n1 >= 0 && a2 >= 0 && n2 >= 0 && a3 >= 0 && n3 >= 0) ? 0 : 1);
