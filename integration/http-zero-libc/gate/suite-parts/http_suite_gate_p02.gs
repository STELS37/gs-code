fn run_target_9(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 48) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 100) + buf_set_byte(b1, 4096 + 1, 105) + buf_set_byte(b1, 4096 + 2, 115) + buf_set_byte(b1, 4096 + 3, 112) + buf_set_byte(b1, 4096 + 4, 117) + buf_set_byte(b1, 4096 + 5, 116) + buf_set_byte(b1, 4096 + 6, 101) + buf_set_byte(b1, 4096 + 7, 45) + buf_set_byte(b1, 4096 + 8, 115) + buf_set_byte(b1, 4096 + 9, 116) + buf_set_byte(b1, 4096 + 10, 97) + buf_set_byte(b1, 4096 + 11, 116) + buf_set_byte(b1, 4096 + 12, 117) + buf_set_byte(b1, 4096 + 13, 115) + buf_set_byte(b1, 4096 + 14, 0) + buf_set_byte(b1, 4111 + 0, 111) + buf_set_byte(b1, 4111 + 1, 112) + buf_set_byte(b1, 4111 + 2, 101) + buf_set_byte(b1, 4111 + 3, 110) + buf_set_byte(b1, 4111 + 4, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4111) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 9)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_10(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 49) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 110) + buf_set_byte(b1, 4096 + 1, 101) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 103) + buf_set_byte(b1, 4096 + 4, 117) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 114) + buf_set_byte(b1, 4096 + 7, 100) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 104) + buf_set_byte(b1, 4105 + 1, 116) + buf_set_byte(b1, 4105 + 2, 116) + buf_set_byte(b1, 4105 + 3, 112) + buf_set_byte(b1, 4105 + 4, 115) + buf_set_byte(b1, 4105 + 5, 58) + buf_set_byte(b1, 4105 + 6, 47) + buf_set_byte(b1, 4105 + 7, 47) + buf_set_byte(b1, 4105 + 8, 101) + buf_set_byte(b1, 4105 + 9, 120) + buf_set_byte(b1, 4105 + 10, 97) + buf_set_byte(b1, 4105 + 11, 109) + buf_set_byte(b1, 4105 + 12, 112) + buf_set_byte(b1, 4105 + 13, 108) + buf_set_byte(b1, 4105 + 14, 101) + buf_set_byte(b1, 4105 + 15, 46) + buf_set_byte(b1, 4105 + 16, 99) + buf_set_byte(b1, 4105 + 17, 111) + buf_set_byte(b1, 4105 + 18, 109) + buf_set_byte(b1, 4105 + 19, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 10)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_11(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 50) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 101) + buf_set_byte(b1, 4096 + 1, 112) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 109) + buf_set_byte(b1, 4096 + 4, 97) + buf_set_byte(b1, 4096 + 5, 114) + buf_set_byte(b1, 4096 + 6, 107) + buf_set_byte(b1, 4096 + 7, 117) + buf_set_byte(b1, 4096 + 8, 112) + buf_set_byte(b1, 4096 + 9, 0) + buf_set_byte(b1, 4106 + 0, 49) + buf_set_byte(b1, 4106 + 1, 48) + buf_set_byte(b1, 4106 + 2, 48) + buf_set_byte(b1, 4106 + 3, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4106) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 11)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_12(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 51) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 102) + buf_set_byte(b1, 4096 + 1, 112) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 99) + buf_set_byte(b1, 4096 + 4, 108) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 115) + buf_set_byte(b1, 4096 + 7, 115) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 49) + buf_set_byte(b1, 4105 + 1, 48) + buf_set_byte(b1, 4105 + 2, 48) + buf_set_byte(b1, 4105 + 3, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 12)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_13(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 52) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 100) + buf_set_byte(b1, 4096 + 1, 105) + buf_set_byte(b1, 4096 + 2, 97) + buf_set_byte(b1, 4096 + 3, 103) + buf_set_byte(b1, 4096 + 4, 45) + buf_set_byte(b1, 4096 + 5, 115) + buf_set_byte(b1, 4096 + 6, 97) + buf_set_byte(b1, 4096 + 7, 110) + buf_set_byte(b1, 4096 + 8, 105) + buf_set_byte(b1, 4096 + 9, 116) + buf_set_byte(b1, 4096 + 10, 105) + buf_set_byte(b1, 4096 + 11, 122) + buf_set_byte(b1, 4096 + 12, 101) + buf_set_byte(b1, 4096 + 13, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 13)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_14(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 53) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 103) + buf_set_byte(b1, 4096 + 1, 101) + buf_set_byte(b1, 4096 + 2, 111) + buf_set_byte(b1, 4096 + 3, 45) + buf_set_byte(b1, 4096 + 4, 112) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 114) + buf_set_byte(b1, 4096 + 7, 115) + buf_set_byte(b1, 4096 + 8, 101) + buf_set_byte(b1, 4096 + 9, 45) + buf_set_byte(b1, 4096 + 10, 105) + buf_set_byte(b1, 4096 + 11, 112) + buf_set_byte(b1, 4096 + 12, 0) + buf_set_byte(b1, 4109 + 0, 49) + buf_set_byte(b1, 4109 + 1, 46) + buf_set_byte(b1, 4109 + 2, 50) + buf_set_byte(b1, 4109 + 3, 46) + buf_set_byte(b1, 4109 + 4, 51) + buf_set_byte(b1, 4109 + 5, 46) + buf_set_byte(b1, 4109 + 6, 52) + buf_set_byte(b1, 4109 + 7, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4109) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 14)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_15(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 54) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 104) + buf_set_byte(b1, 4096 + 1, 116) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 112) + buf_set_byte(b1, 4096 + 4, 45) + buf_set_byte(b1, 4096 + 5, 115) + buf_set_byte(b1, 4096 + 6, 101) + buf_set_byte(b1, 4096 + 7, 114) + buf_set_byte(b1, 4096 + 8, 118) + buf_set_byte(b1, 4096 + 9, 105) + buf_set_byte(b1, 4096 + 10, 99) + buf_set_byte(b1, 4096 + 11, 101) + buf_set_byte(b1, 4096 + 12, 45) + buf_set_byte(b1, 4096 + 13, 104) + buf_set_byte(b1, 4096 + 14, 101) + buf_set_byte(b1, 4096 + 15, 97) + buf_set_byte(b1, 4096 + 16, 108) + buf_set_byte(b1, 4096 + 17, 116) + buf_set_byte(b1, 4096 + 18, 104) + buf_set_byte(b1, 4096 + 19, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 15)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn run_suite(b:int, json_mode:int) -> int =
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
  let t10 = run_target_10(t9) in
  let t11 = run_target_11(t10) in
  let t12 = run_target_12(t11) in
  let t13 = run_target_13(t12) in
  let t14 = run_target_14(t13) in
  let t15 = run_target_15(t14) in
  let gp = run_negative_self_tests(t15) in
  let tp = rd64(t15, 24) in
  let tf = rd64(t15, 32) in
  let gf = 8 - gp in
  let tot_fail = tf + gf in
  let fe = rd64(t15, 40) in
  let ff = rd64(t15, 48) in
  let z0 = wr64(t15, 208, 0) in
  let ob = z0 != 999999999 ? t15 : t15 in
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
     let s6 = tot_fail == 0 ? s5 : out_i64(out_fe(out_i64(out_ff(s5), ff)), fe) in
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
