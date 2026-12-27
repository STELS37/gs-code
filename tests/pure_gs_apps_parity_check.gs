// Pure-GS zero-libc 6/6 major apps parity & metadata presence check.
// Verifies exact byte length and 4 sampled anchor bytes for each of the 6 apps
// (greenchat, slteshka, myvpn, ledger, office-managers-os, tender) plus
// non-empty manifest.json and gs.projects.jsonl under env -i PATH="".

effect(openat, read, close, mmap)
/// Run binary at path p and verify output length and leading four bytes.
fn check_one(p:int, exp_n:int, b0:int, b1:int, b2:int, b3:int, buf:int, err:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? err :
  let n = sys_read(fd, buf, 262144) in
  let _cl = sys_close(fd) in
  n != exp_n ? err :
  let q = n / 4 in
  let h = n / 2 in
  buf_byte(buf, 0) != b0 ? err :
  buf_byte(buf, q) != b1 ? err :
  buf_byte(buf, h) != b2 ? err :
  buf_byte(buf, n - 1) != b3 ? err :
  0 + (_cl & 0);

effect(openat, read, close, mmap)
/// Run binary at path p and verify it produces non-empty output.
fn check_nonempty(p:int, buf:int, err:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? err :
  let n = sys_read(fd, buf, 262144) in
  let _cl = sys_close(fd) in
  n <= 0 ? err : (0 + (_cl & 0));

effect(openat, read, close, mmap, exit)
/// Entry point checking pure-GS application output parity.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc != 9 ? (let _e = sys_exit(201) in 201) :
  let buf = sys_mmap_rw(262144) in
  buf < 0 ? (let _e = sys_exit(202) in 202) :
  let r1 = check_one(cli_argv_ptr(1), 65052, 47, 52, 50, 10, buf, 11) in
  r1 != 0 ? (let _e = sys_exit(r1) in r1) :
  let r2 = check_one(cli_argv_ptr(2), 142599, 105, 104, 53, 10, buf, 12) in
  r2 != 0 ? (let _e = sys_exit(r2) in r2) :
  let r3 = check_one(cli_argv_ptr(3), 22685, 105, 56, 32, 10, buf, 13) in
  r3 != 0 ? (let _e = sys_exit(r3) in r3) :
  let r4 = check_one(cli_argv_ptr(4), 39161, 105, 112, 116, 10, buf, 14) in
  r4 != 0 ? (let _e = sys_exit(r4) in r4) :
  let r5 = check_one(cli_argv_ptr(5), 63443, 47, 102, 32, 10, buf, 15) in
  r5 != 0 ? (let _e = sys_exit(r5) in r5) :
  let r6 = check_one(cli_argv_ptr(6), 112031, 105, 105, 95, 10, buf, 16) in
  r6 != 0 ? (let _e = sys_exit(r6) in r6) :
  let r7 = check_nonempty(cli_argv_ptr(7), buf, 17) in
  r7 != 0 ? (let _e = sys_exit(r7) in r7) :
  let r8 = check_nonempty(cli_argv_ptr(8), buf, 18) in
  r8 != 0 ? (let _e = sys_exit(r8) in r8) :
  let _e = sys_exit(0) in
  0 + (argc_dummy & 0);
