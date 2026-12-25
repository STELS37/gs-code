fn w30_mix(a:int, b:int) -> int =
  ((a * 31) + b) & 65535;

effect(mmap, munmap, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let h = w30_mix(524288 / 1024, 393216 / 1024) in
  let w0 = buf > 0 ? buf_set_byte(buf, 0, h & 255) : 0 - 1 in
  let b0 = buf > 0 ? buf_byte(buf, 0) : 0 - 1 in
  let ok = (w0 >= 0 && b0 == (h & 255) && h == 16256) ? 0 : 1 in
  sys_exit(ok);
