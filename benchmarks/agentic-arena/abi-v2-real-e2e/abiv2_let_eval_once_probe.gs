effect(openat, write, close, exit_group)
fn main(x:int) -> int =
  let w = sys_write(1, "PING\n", 5),
      fd = sys_openat(-100, "/etc/hostname\0", 0, 0),
      cl = fd >= 0 ? sys_close(fd) : -1 in
  (w == 5 && fd >= 0 && cl == 0 && w > 0) ? 0 : 1;
