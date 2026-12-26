effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_10(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 104) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 117) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 121) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 115) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 118) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 10)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_11(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 99) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 110) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 111) + buf_set_byte(b1, 3072 + p + 39, 110) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 11)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_12(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 97) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 116) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 120) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 12)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_13(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 117) + buf_set_byte(b1, 3072 + p + 16, 115) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 113) + buf_set_byte(b1, 3072 + p + 24, 117) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 102) + buf_set_byte(b1, 3072 + p + 29, 105) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 111) + buf_set_byte(b1, 3072 + p + 35, 110) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 13)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_14(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 109) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 103) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 117) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 114) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 99) + buf_set_byte(b1, 3072 + p + 29, 104) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 103) + buf_set_byte(b1, 3072 + p + 32, 117) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 114) + buf_set_byte(b1, 3072 + p + 35, 100) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 14)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_15(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 100) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 111) + buf_set_byte(b1, 3072 + p + 21, 110) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 102) + buf_set_byte(b1, 3072 + p + 25, 102) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 114) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 15)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_16(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 113) + buf_set_byte(b1, 3072 + p + 22, 117) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 117) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 105) + buf_set_byte(b1, 3072 + p + 30, 116) + buf_set_byte(b1, 3072 + p + 31, 46) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 16)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_17(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 119) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 107) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 100) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 17)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_18(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 109) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 117) + buf_set_byte(b1, 3072 + p + 35, 116) + buf_set_byte(b1, 3072 + p + 36, 105) + buf_set_byte(b1, 3072 + p + 37, 111) + buf_set_byte(b1, 3072 + p + 38, 110) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 18)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_19(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 109) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 108) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 102) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 110) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 103) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 19)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_20(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 115) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 108) + buf_set_byte(b1, 3072 + p + 17, 101) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 117) + buf_set_byte(b1, 3072 + p + 21, 110) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 114) + buf_set_byte(b1, 3072 + p + 28, 109) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 122) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 111) + buf_set_byte(b1, 3072 + p + 37, 110) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 20)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_21(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 95) + buf_set_byte(b1, 3072 + p + 18, 112) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 108) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 121) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 21)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_22(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 101) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 108) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 115) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 109) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 102) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 110) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 22)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_23(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 112) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 118) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 97) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 104) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 98) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 105) + buf_set_byte(b1, 3072 + p + 40, 116) + buf_set_byte(b1, 3072 + p + 41, 121) + buf_set_byte(b1, 3072 + p + 42, 46) + buf_set_byte(b1, 3072 + p + 43, 101) + buf_set_byte(b1, 3072 + p + 44, 108) + buf_set_byte(b1, 3072 + p + 45, 102) + buf_set_byte(b1, 3072 + p + 46, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 23)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_24(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 100) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 99) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 115) + buf_set_byte(b1, 3072 + p + 21, 115) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 112) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 121) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 24)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_25(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 108) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 103) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 99) + buf_set_byte(b1, 3072 + p + 23, 115) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 103) + buf_set_byte(b1, 3072 + p + 31, 117) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 116) + buf_set_byte(b1, 3072 + p + 36, 97) + buf_set_byte(b1, 3072 + p + 37, 116) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 25)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_26(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 112) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 112) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 97) + buf_set_byte(b1, 3072 + p + 31, 117) + buf_set_byte(b1, 3072 + p + 32, 100) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 26)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_27(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 109) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 108) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 112) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 27)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_28(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 102) + buf_set_byte(b1, 3072 + p + 27, 102) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 118) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 110) + buf_set_byte(b1, 3072 + p + 34, 117) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 28)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_29(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 119) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 107) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 29)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_30(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 120) + buf_set_byte(b1, 3072 + p + 17, 101) + buf_set_byte(b1, 3072 + p + 18, 99) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 110) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 103) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 95) + buf_set_byte(b1, 3072 + p + 33, 104) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 116) + buf_set_byte(b1, 3072 + p + 38, 104) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 30)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_31(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 112) + buf_set_byte(b1, 3072 + p + 17, 112) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 117) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 31)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_32(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 115) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 115) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 97) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 114) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 32)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_33(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 105) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 98) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 100) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 112) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 121) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 33)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_34(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 97) + buf_set_byte(b1, 3072 + p + 19, 103) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 104) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 34)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_35(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 112) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 118) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 100) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 102) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 35)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_36(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 100) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 103) + buf_set_byte(b1, 3072 + p + 29, 117) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 95) + buf_set_byte(b1, 3072 + p + 32, 112) + buf_set_byte(b1, 3072 + p + 33, 111) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 121) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 36)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_37(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 112) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 109) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 112) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 121) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 37)) : 0)) in
  z2 != 999999999 ? b1 : b1;

