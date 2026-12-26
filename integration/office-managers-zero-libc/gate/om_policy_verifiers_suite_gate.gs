effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_38(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 108) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 110) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 113) + buf_set_byte(b1, 3072 + p + 25, 117) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 115) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 112) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 121) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 38)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_39(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 103) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 95) + buf_set_byte(b1, 3072 + p + 32, 114) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 107) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 39)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_40(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 103) + buf_set_byte(b1, 3072 + p + 27, 117) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 100) + buf_set_byte(b1, 3072 + p + 31, 46) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 40)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_41(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 104) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 100) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 118) + buf_set_byte(b1, 3072 + p + 34, 97) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 105) + buf_set_byte(b1, 3072 + p + 37, 100) + buf_set_byte(b1, 3072 + p + 38, 97) + buf_set_byte(b1, 3072 + p + 39, 116) + buf_set_byte(b1, 3072 + p + 40, 105) + buf_set_byte(b1, 3072 + p + 41, 111) + buf_set_byte(b1, 3072 + p + 42, 110) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 41)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_42(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 117) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 116) + buf_set_byte(b1, 3072 + p + 19, 111) + buf_set_byte(b1, 3072 + p + 20, 109) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 117) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 114) + buf_set_byte(b1, 3072 + p + 36, 95) + buf_set_byte(b1, 3072 + p + 37, 112) + buf_set_byte(b1, 3072 + p + 38, 111) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 105) + buf_set_byte(b1, 3072 + p + 41, 99) + buf_set_byte(b1, 3072 + p + 42, 121) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 42)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_43(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 105) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 97) + buf_set_byte(b1, 3072 + p + 27, 108) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 113) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 95) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 117) + buf_set_byte(b1, 3072 + p + 37, 114) + buf_set_byte(b1, 3072 + p + 38, 114) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 110) + buf_set_byte(b1, 3072 + p + 41, 99) + buf_set_byte(b1, 3072 + p + 42, 121) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 43)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_44(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 97) + buf_set_byte(b1, 3072 + p + 19, 103) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 44)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_45(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 103) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 116) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 112) + buf_set_byte(b1, 3072 + p + 35, 111) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 99) + buf_set_byte(b1, 3072 + p + 39, 121) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 45)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_46(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 110) + buf_set_byte(b1, 3072 + p + 20, 103) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 112) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 106) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 112) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 110) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 46)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_47(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 112) + buf_set_byte(b1, 3072 + p + 17, 112) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 117) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 102) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 115) + buf_set_byte(b1, 3072 + p + 31, 104) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 115) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 47)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_48(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 117) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 97) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 104) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 112) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 100) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 48)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_49(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 114) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 108) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 103) + buf_set_byte(b1, 3072 + p + 27, 46) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 102) + buf_set_byte(b1, 3072 + p + 31, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 49)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_50(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 114) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 120) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 50)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_51(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 115) + buf_set_byte(b1, 3072 + p + 16, 104) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 111) + buf_set_byte(b1, 3072 + p + 20, 119) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 112) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 46) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 102) + buf_set_byte(b1, 3072 + p + 32, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 51)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_52(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 115) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 103) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 103) + buf_set_byte(b1, 3072 + p + 22, 117) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 46) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 102) + buf_set_byte(b1, 3072 + p + 30, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 52)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_53(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 100) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 119) + buf_set_byte(b1, 3072 + p + 32, 97) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 104) + buf_set_byte(b1, 3072 + p + 36, 100) + buf_set_byte(b1, 3072 + p + 37, 111) + buf_set_byte(b1, 3072 + p + 38, 103) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 53)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_54(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 100) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 110) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 113) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 105) + buf_set_byte(b1, 3072 + p + 40, 111) + buf_set_byte(b1, 3072 + p + 41, 110) + buf_set_byte(b1, 3072 + p + 42, 46) + buf_set_byte(b1, 3072 + p + 43, 101) + buf_set_byte(b1, 3072 + p + 44, 108) + buf_set_byte(b1, 3072 + p + 45, 102) + buf_set_byte(b1, 3072 + p + 46, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 54)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_55(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 110) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 111) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 109) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 117) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 114) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 55)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_56(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 119) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 107) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 112) + buf_set_byte(b1, 3072 + p + 35, 111) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 99) + buf_set_byte(b1, 3072 + p + 39, 121) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 56)) : 0)) in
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
  let t13 = run_target_13(t12) in
  let t14 = run_target_14(t13) in
  let t15 = run_target_15(t14) in
  let t16 = run_target_16(t15) in
  let t17 = run_target_17(t16) in
  let t18 = run_target_18(t17) in
  let t19 = run_target_19(t18) in
  t19;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_2(b:int) -> int =
  let t20 = run_target_20(b) in
  let t21 = run_target_21(t20) in
  let t22 = run_target_22(t21) in
  let t23 = run_target_23(t22) in
  let t24 = run_target_24(t23) in
  let t25 = run_target_25(t24) in
  let t26 = run_target_26(t25) in
  let t27 = run_target_27(t26) in
  let t28 = run_target_28(t27) in
  let t29 = run_target_29(t28) in
  t29;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_3(b:int) -> int =
  let t30 = run_target_30(b) in
  let t31 = run_target_31(t30) in
  let t32 = run_target_32(t31) in
  let t33 = run_target_33(t32) in
  let t34 = run_target_34(t33) in
  let t35 = run_target_35(t34) in
  let t36 = run_target_36(t35) in
  let t37 = run_target_37(t36) in
  let t38 = run_target_38(t37) in
  let t39 = run_target_39(t38) in
  t39;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_4(b:int) -> int =
  let t40 = run_target_40(b) in
  let t41 = run_target_41(t40) in
  let t42 = run_target_42(t41) in
  let t43 = run_target_43(t42) in
  let t44 = run_target_44(t43) in
  let t45 = run_target_45(t44) in
  let t46 = run_target_46(t45) in
  let t47 = run_target_47(t46) in
  let t48 = run_target_48(t47) in
  let t49 = run_target_49(t48) in
  t49;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_5(b:int) -> int =
  let t50 = run_target_50(b) in
  let t51 = run_target_51(t50) in
  let t52 = run_target_52(t51) in
  let t53 = run_target_53(t52) in
  let t54 = run_target_54(t53) in
  let t55 = run_target_55(t54) in
  let t56 = run_target_56(t55) in
  t56;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn run_suite(b:int, json_mode:int) -> int =
  let g0 = run_grp_0(b) in
  let g1 = run_grp_1(g0) in
  let g2 = run_grp_2(g1) in
  let g3 = run_grp_3(g2) in
  let g4 = run_grp_4(g3) in
  let g5 = run_grp_5(g4) in
  let gp = run_negative_self_tests(g5) in
  let tp = rd64(g5, 24) in
  let tf = rd64(g5, 32) in
  let fe = rd64(g5, 40) in
  let ff = rd64(g5, 48) in
  let gf = 8 - gp in
  let tot_fail = tf + gf in
  let z0 = wr64(g5, 208, 0) in
  let ob = z0 != 999999999 ? g5 : g5 in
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

