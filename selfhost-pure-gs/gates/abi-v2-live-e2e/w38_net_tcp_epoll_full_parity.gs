effect(bind, listen, accept4, setsockopt, epoll_ctl, epoll_create1, connect, sendto, recvfrom, mmap, openat, read, write, close, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let w0 = buf > 0 ? buf_set_byte(buf, 0, 56) : 0 - 1 in
  let b0 = buf > 0 ? buf_byte(buf, 0) : 0 - 1 in
  sys_exit((w0 >= 0 && b0 == 56) ? 0 : 1);
