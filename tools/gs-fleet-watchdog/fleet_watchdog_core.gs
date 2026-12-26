// Pure zero-libc unified 6-service post-cutover fleet watchdog core.
// ABI: Frame-ABI v1 (<6Q -> <Q); rc=2 on empty/short/truncated input.
// Return codes: 0=hold, 1=transient_warn, 10=rb_wal, 11=rb_stall, 12=rb_rss, 13=rb_fd, 14=rb_lat3.
fn w30_fleet_watc_11_solve(p95_us:int, lat_streak:int, rss_mb:int, rss_ceil:int, fd_drift:int, fault_flag:int) -> int =
  fault_flag == 1 ? 10 :
  fault_flag == 2 ? 11 :
  rss_mb > rss_ceil ? 12 :
  fd_drift > 2 ? 13 :
  p95_us > 2000 ? (lat_streak >= 3 ? 14 : 1) :
  0;

effect(mmap) fn fw_put64(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let b4 = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let b5 = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let b6 = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  let b7 = buf_set_byte(buf, off + 7, (v >> 56) & 255) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7) & 0;

effect(mmap) fn fw_get64(buf:int, off:int) -> int =
  (buf_byte(buf, off) & 255) |
  ((buf_byte(buf, off + 1) & 255) << 8) |
  ((buf_byte(buf, off + 2) & 255) << 16) |
  ((buf_byte(buf, off + 3) & 255) << 24) |
  ((buf_byte(buf, off + 4) & 255) << 32) |
  ((buf_byte(buf, off + 5) & 255) << 40) |
  ((buf_byte(buf, off + 6) & 255) << 48) |
  ((buf_byte(buf, off + 7) & 255) << 56);

effect(mmap) fn fw_is_selftest(argc:int) -> int =
  argc < 2 ? 0 : (
    let a = cli_argv_ptr(1) in
    (buf_byte(a, 0) & 255) == 45 && (buf_byte(a, 1) & 255) == 45 &&
    (buf_byte(a, 2) & 255) == 115 && (buf_byte(a, 3) & 255) == 101 &&
    (buf_byte(a, 4) & 255) == 108 && (buf_byte(a, 5) & 255) == 102 &&
    (buf_byte(a, 6) & 255) == 116 && (buf_byte(a, 7) & 255) == 101 &&
    (buf_byte(a, 8) & 255) == 115 && (buf_byte(a, 9) & 255) == 116 &&
    (buf_byte(a, 10) & 255) == 0 ? 1 : 0
  );

effect(mmap) fn fw_env_next_nul_step(acc:int, i:int, cfg:int) -> int =
  let done = acc >> 32 in
  done != 0 ? acc : (
    let raw = fw_get64(cfg, 0) in
    let elen = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos >= elen ? ((1 << 32) | pos) : (
      (buf_byte(raw, pos) & 255) == 0 ? ((1 << 32) | pos) : (pos + 1)
    )
  );
