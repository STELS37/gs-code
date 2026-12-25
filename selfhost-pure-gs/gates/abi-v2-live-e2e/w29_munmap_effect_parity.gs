effect(munmap, exit_group)

fn main(x:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let w0 = buf > 0 ? buf_set_byte(buf, 0, 90) : 0 - 1 in
  let b0 = buf > 0 ? buf_byte(buf, 0) : 0 in
  let rc = (w0 >= 0 && b0 == 90) ? 0 : 1 in
  sys_exit(rc);
