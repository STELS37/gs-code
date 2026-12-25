effect(openat, read, write, close, exit_group)
fn main(x:int) -> int =
  let s = "W17_LET_OK\n",
      a = sys_write(1, s, 11),
      b = sys_write(1, "PRE_IGNORED", 3),
      nl = sys_write_byte(1, 10),
      fd = sys_openat(-100, "/etc/hostname\0", 0, 0),
      cl = fd >= 0 ? sys_close(fd) : -1,
      miss = sys_openat(-100, "/etc/nonexistent_abiv2_w17\0", 0, 0),
      d = sys_write(1, "RODATA_PASS\n", 12) in
  (a == 11 && b == 3 && nl == 1 && fd >= 0 && cl == 0 && miss == -2 && d == 12) ? 0 : 1;
