effect(openat, read, write, close, exit_group)
fn main(x:int) -> int =
  let a=sys_write(1, "W17_OK\n", 7),
      s="W17_LET\n",
      b=sys_write(1, s, 8),
      c=sys_write(1, "PRE_FIX", 3),
      fd=sys_openat(-100, "/etc/hostname\0", 0, 0),
      cl=fd>=0 ? sys_close(fd) : -1 in
  a==7 && b==8 && c==3 && fd>=0 && cl==0 ? 0 : 1;
