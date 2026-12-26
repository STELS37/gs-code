fn write_default_root(b:int) -> int =
  let z = buf_set_byte(b, 3072 + 0, 47) + buf_set_byte(b, 3072 + 1, 115) + buf_set_byte(b, 3072 + 2, 114) + buf_set_byte(b, 3072 + 3, 118) + buf_set_byte(b, 3072 + 4, 47) + buf_set_byte(b, 3072 + 5, 112) + buf_set_byte(b, 3072 + 6, 114) + buf_set_byte(b, 3072 + 7, 111) + buf_set_byte(b, 3072 + 8, 106) + buf_set_byte(b, 3072 + 9, 101) + buf_set_byte(b, 3072 + 10, 99) + buf_set_byte(b, 3072 + 11, 116) + buf_set_byte(b, 3072 + 12, 115) + buf_set_byte(b, 3072 + 13, 47) + buf_set_byte(b, 3072 + 14, 103) + buf_set_byte(b, 3072 + 15, 115) + buf_set_byte(b, 3072 + 16, 45) + buf_set_byte(b, 3072 + 17, 99) + buf_set_byte(b, 3072 + 18, 111) + buf_set_byte(b, 3072 + 19, 100) + buf_set_byte(b, 3072 + 20, 101) + buf_set_byte(b, 3072 + 21, 47) + buf_set_byte(b, 3072 + 22, 105) + buf_set_byte(b, 3072 + 23, 110) + buf_set_byte(b, 3072 + 24, 116) + buf_set_byte(b, 3072 + 25, 101) + buf_set_byte(b, 3072 + 26, 103) + buf_set_byte(b, 3072 + 27, 114) + buf_set_byte(b, 3072 + 28, 97) + buf_set_byte(b, 3072 + 29, 116) + buf_set_byte(b, 3072 + 30, 105) + buf_set_byte(b, 3072 + 31, 111) + buf_set_byte(b, 3072 + 32, 110) + buf_set_byte(b, 3072 + 33, 47) + buf_set_byte(b, 3072 + 34, 111) + buf_set_byte(b, 3072 + 35, 102) + buf_set_byte(b, 3072 + 36, 102) + buf_set_byte(b, 3072 + 37, 105) + buf_set_byte(b, 3072 + 38, 99) + buf_set_byte(b, 3072 + 39, 101) + buf_set_byte(b, 3072 + 40, 45) + buf_set_byte(b, 3072 + 41, 109) + buf_set_byte(b, 3072 + 42, 97) + buf_set_byte(b, 3072 + 43, 110) + buf_set_byte(b, 3072 + 44, 97) + buf_set_byte(b, 3072 + 45, 103) + buf_set_byte(b, 3072 + 46, 101) + buf_set_byte(b, 3072 + 47, 114) + buf_set_byte(b, 3072 + 48, 115) + buf_set_byte(b, 3072 + 49, 47) + wr64(b, 216, 50) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_root_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 3072 + i, c) + wr64(b, 216, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn write_root(b:int) -> int =
  let ridx = rd64(b, 88) in
  ridx <= 0 ? write_default_root(b) :
    (let z0 = wr64(b, 8, 0) + wr64(b, 216, 0) in
     let b1 = z0 != 999999999 ? iterate(copy_root_step, 384, b) : b in
     let p = rd64(b1, 216) in
     let z1 = (p > 0 && buf_byte(b1, 3072 + p - 1) != 47) ? (buf_set_byte(b1, 3072 + p, 47) + wr64(b1, 216, p + 1)) : 0 in
     z1 != 999999999 ? b1 : b1);

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 8, 1) :
     ((c >= 48 && c <= 57) ? wr64(b, 200, rd64(b, 200) * 10 + (c - 48)) : (wr64(b, 8, 2) + wr64(b, 200, 0 - 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u64_argv(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 200, 0) in
  let b1 = z0 != 999999999 ? iterate(parse_u64_step, 24, b) : b in
  rd64(b1, 8) == 2 ? (0 - 1) : rd64(b1, 200);


effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_0(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 111) + buf_set_byte(b1, 3072 + p + 11, 109) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 112) + buf_set_byte(b1, 3072 + p + 14, 111) + buf_set_byte(b1, 3072 + p + 15, 108) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 121) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 103) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 46) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 102) + buf_set_byte(b1, 3072 + p + 28, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 0)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_1(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 50) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 50) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 1)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_2(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 51) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 51) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 2)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_3(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 52) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 52) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 3)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_4(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 53) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 53) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 4)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_5(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 54) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 54) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 5)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_6(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 55) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 55) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 6)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_7(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 56) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 56) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 7)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_8(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 57) + buf_set_byte(b1, 3072 + p + 16, 47) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 104) + buf_set_byte(b1, 3072 + p + 25, 57) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 103) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 8)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_9(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 49) + buf_set_byte(b1, 3072 + p + 16, 48) + buf_set_byte(b1, 3072 + p + 17, 47) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 98) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 104) + buf_set_byte(b1, 3072 + p + 26, 49) + buf_set_byte(b1, 3072 + p + 27, 48) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 95) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 9)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_10(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 49) + buf_set_byte(b1, 3072 + p + 16, 49) + buf_set_byte(b1, 3072 + p + 17, 47) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 98) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 104) + buf_set_byte(b1, 3072 + p + 26, 49) + buf_set_byte(b1, 3072 + p + 27, 49) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 95) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 10)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_11(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 49) + buf_set_byte(b1, 3072 + p + 16, 50) + buf_set_byte(b1, 3072 + p + 17, 47) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 98) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 104) + buf_set_byte(b1, 3072 + p + 26, 49) + buf_set_byte(b1, 3072 + p + 27, 50) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 95) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 11)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_12(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 122) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 111) + buf_set_byte(b1, 3072 + p + 4, 45) + buf_set_byte(b1, 3072 + p + 5, 108) + buf_set_byte(b1, 3072 + p + 6, 105) + buf_set_byte(b1, 3072 + p + 7, 98) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 98) + buf_set_byte(b1, 3072 + p + 11, 97) + buf_set_byte(b1, 3072 + p + 12, 116) + buf_set_byte(b1, 3072 + p + 13, 99) + buf_set_byte(b1, 3072 + p + 14, 104) + buf_set_byte(b1, 3072 + p + 15, 49) + buf_set_byte(b1, 3072 + p + 16, 51) + buf_set_byte(b1, 3072 + p + 17, 47) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 98) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 104) + buf_set_byte(b1, 3072 + p + 26, 49) + buf_set_byte(b1, 3072 + p + 27, 51) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 95) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 12)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_0(b:int) -> int =
  let t0 = run_target_0(b) in
  let t1 = run_target_1(t0) in
  let t2 = run_target_2(t1) in
  let t3 = run_target_3(t2) in
  let t4 = run_target_4(t3) in
  let t5 = run_target_5(t4) in
  let t6 = run_target_6(t5) in
  let t7 = run_target_7(t6) in
  let t8 = run_target_8(t7) in
  let t9 = run_target_9(t8) in
  t9;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_1(b:int) -> int =
  let t10 = run_target_10(b) in
  let t11 = run_target_11(t10) in
  let t12 = run_target_12(t11) in
  t12;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn run_suite(b:int, json_mode:int) -> int =
  let g0 = run_grp_0(b) in
  let g1 = run_grp_1(g0) in
  let gp = run_negative_self_tests(g1) in
  let tp = rd64(g1, 24) in
  let tf = rd64(g1, 32) in
  let fe = rd64(g1, 40) in
  let ff = rd64(g1, 48) in
  let gf = 8 - gp in
  let tot_fail = tf + gf in
  let z0 = wr64(g1, 208, 0) in
  let ob = z0 != 999999999 ? g1 : g1 in
  let ob1 = json_mode == 1 ?
    (let s0 = tot_fail == 0 ? out_json_pass(ob) : out_json_fail(ob) in
     let s1 = out_i64(s0, tp) in
     let s2 = out_json_g(s1) in
     let s3 = out_i64(s2, gp) in
     let s4 = out_json_f(s3) in
     let s5 = out_i64(s4, tot_fail) in
     let s6 = out_ch(s5, 125) in
     out_ch(s6, 10)) :
    (let s0 = tot_fail == 0 ? out_hdr_pass(ob) : out_hdr_fail(ob) in
     let s1 = out_i64(s0, tp) in
     let s2 = out_guards(s1) in
     let s3 = out_i64(s2, gp) in
     let s4 = out_failed(s3) in
     let s5 = out_i64(s4, tot_fail) in
     let s6 = tot_fail == 0 ? s5 : out_i64(out_ch(out_i64(out_fe(s5), fe), 32), ff) in
     out_ch(s6, 10)) in
  let f0 = flush_out(ob1) in
  f0 != 0 ? (tot_fail == 0 ? 0 : 1) : (tot_fail == 0 ? 0 : 1);

effect(mmap)
fn scan_flag_step(b:int, i:int) -> int =
  let a = i + 1 in
  let argc = cli_argc() in
  let z = a >= argc ? 0 :
    (arg_eq_json(a) == 1 ? wr64(b, 80, 1) :
     ((arg_eq_root(a) == 1 && (a + 1) < argc) ? wr64(b, 88, a + 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_self_test(b:int) -> int =
  let gp = run_negative_self_tests(b) in
  let z0 = wr64(b, 208, 0) in
  let ob = z0 != 999999999 ? b : b in
  let s0 = gp == 8 ? out_neg_pass(ob) : out_neg_fail(ob) in
  let s1 = out_i64(s0, gp) in
  let s2 = out_ch(s1, 10) in
  let f0 = flush_out(s2) in
  f0 != 0 ? (gp == 8 ? 0 : 1) : (gp == 8 ? 0 : 1);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_check_file(b:int, argc:int) -> int =
  let b1 = copy_argv_cstr(b, 2, 3072) in
  let exp_sz = parse_u64_argv(b1, 3) in
  let sha_idx = argc >= 5 ? 4 : 0 in
  let rc = exp_sz < 0 ? (0 - 6) : verify_one(b1, exp_sz, sha_idx, 0) in
  let z0 = wr64(b1, 208, 0) in
  let ob = z0 != 999999999 ? b1 : b1 in
  let s0 = out_chk_prefix(ob) in
  let s1 = out_i64(s0, rc) in
  let s2 = out_ch(s1, 10) in
  let f0 = flush_out(s2) in
  f0 != 0 ? (rc == 0 ? 0 : 1) : (rc == 0 ? 0 : 1);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_suite(b:int) -> int =
  let z0 = wr64(b, 80, 0) + wr64(b, 88, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 48, 0) in
  let b1 = z0 != 999999999 ? iterate(scan_flag_step, 16, b) : b in
  run_suite(b1, rd64(b1, 80));

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? arg_eq_self_test(1) : 0 in
  let is_cf = argc >= 4 ? arg_eq_check_file(1) : 0 in
  is_st == 1 ? mode_self_test(b) : (is_cf == 1 ? mode_check_file(b, argc) : mode_suite(b));

