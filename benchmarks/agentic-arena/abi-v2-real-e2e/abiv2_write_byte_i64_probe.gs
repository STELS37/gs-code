effect(write, exit_group)
fn write_byte_i64_probe(x:int) -> int =
  let b0 = sys_write_byte(1, 65) in
  let b1 = sys_write_byte(1, 66) in
  let b2 = sys_write_byte(1, 67) in
  let b3 = sys_write_byte(1, 10) in
  let a0 = sys_write_i64(1, 0) in
  let n0 = sys_write_byte(1, 10) in
  let a1 = sys_write_i64(1, 42) in
  let n1 = sys_write_byte(1, 10) in
  let a2 = sys_write_i64(1, 0 - 7) in
  let n2 = sys_write_byte(1, 10) in
  let a3 = sys_write_i64(1, 123456789012345) in
  let n3 = sys_write_byte(1, 10) in
  let a4 = sys_write_i64(1, 9223372036854775807) in
  let n4 = sys_write_byte(1, 10) in
  let a5 = sys_write_i64(1, 0 - 9223372036854775807 - 1) in
  let n5 = sys_write_byte(1, 10) in
  let ok = (b0 >= 0 && b1 >= 0 && b2 >= 0 && b3 >= 0 && a0 >= 0 && n0 >= 0 && a1 >= 0 && n1 >= 0 && a2 >= 0 && n2 >= 0 && a3 >= 0 && n3 >= 0 && a4 >= 0 && n4 >= 0 && a5 >= 0 && n5 >= 0) ? 1 : 0 in
  sys_exit(ok == 1 ? 0 : 1);
