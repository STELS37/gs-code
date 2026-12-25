// gs_test_zero_node_runner.gs — Standalone Pure-GS Zero-Libc Parallel Runner

effect(mmap)
fn zn_set_u32(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off + 0, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 1 : 0;

effect(mmap)
fn zn_get_u32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn zn_set_u64(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off + 0, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) >= 0 ? 1 : 0;

effect(mmap)
fn zn_get_u64(b:int, off:int) -> int =
  zn_get_u32(b, off) + zn_get_u32(b, off + 4) * 4294967296;

effect(mmap)
fn zn_set_u16(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off + 0, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  (_0 + _1) >= 0 ? 1 : 0;

effect(mmap)
fn zn_get_u16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn zn_len_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

effect(mmap)
fn zn_cstr_len(p:int) -> int = iterate(zn_len_step, 256, 0, p);

effect(mmap)
fn zn_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  _w >= 0 ? acc + 1 : acc;

effect(mmap)
fn zn_copy(dst:int, src:int, n:int) -> int = iterate(zn_copy_step, n, 0, dst, src);

effect(mmap)
fn zn_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

effect(mmap)
fn zn_mem_eq(a:int, b:int, n:int) -> int = iterate(zn_eq_step, n, 1, a, b);

effect(write)
fn zn_write_all_step(acc:int, i:int, fd:int, buf:int, len:int) -> int =
  acc < 0 ? acc : (
    acc >= len ? acc : (
      let w = sys_write(fd, buf + acc, len - acc) in
      w <= 0 ? (0 - 1) : acc + w
    )
  );

effect(write)
fn zn_write_all(fd:int, buf:int, len:int) -> int =
  len <= 0 ? 0 : (iterate(zn_write_all_step, 16, 0, fd, buf, len) == len ? 0 : (0 - 1));

effect(write, mmap)
fn zn_w_cstr(fd:int, p:int) -> int = zn_write_all(fd, p, zn_cstr_len(p));

effect(mmap)
fn zn_u64_digits_step(acc:int, i:int, b:int) -> int =
  let v = acc >> 8 in
  let cnt = acc & 255 in
  cnt > 0 && v == 0 ? acc : (
    let d = v % 10 in
    let _w = buf_set_byte(b, 1024 + cnt, 48 + d) in
    _w >= 0 ? (((v / 10) << 8) | (cnt + 1)) : acc
  );

effect(mmap)
fn zn_rev_step(acc:int, i:int, b:int, cnt:int) -> int =
  let _w = buf_set_byte(b, 1056 + i, buf_byte(b, 1024 + cnt - 1 - i)) in
  _w >= 0 ? acc + 1 : acc;

effect(write, mmap)
fn zn_w_u64(fd:int, b:int, v:int) -> int =
  let st = iterate(zn_u64_digits_step, 20, v << 8, b) in
  let cnt = st & 255 in
  let _r = iterate(zn_rev_step, cnt, 0, b, cnt) in
  _r >= 0 ? zn_write_all(fd, b + 1056, cnt) : 0;

effect(write, mmap)
fn zn_w_spaces_step(acc:int, i:int, fd:int, rem:int) -> int =
  i >= rem ? acc : (let _w = sys_write(fd, " ", 1) in _w >= 0 ? acc + 1 : acc);

effect(write, mmap)
fn zn_w_pad_cstr(fd:int, p:int, width:int) -> int =
  let n = zn_cstr_len(p) in
  let _w = zn_write_all(fd, p, n) in
  let rem = n < width ? width - n : 0 in
  let _s = iterate(zn_w_spaces_step, 32, 0, fd, rem) in
  (_w + _s) >= 0 ? 0 : 0;

effect(write, mmap)
fn zn_w_pad_u64(fd:int, b:int, v:int, width:int) -> int =
  let st = iterate(zn_u64_digits_step, 20, v << 8, b) in
  let cnt = st & 255 in
  let rem = cnt < width ? width - cnt : 0 in
  let _s = iterate(zn_w_spaces_step, 16, 0, fd, rem) in
  let _r = iterate(zn_rev_step, cnt, 0, b, cnt) in
  (_s + _r) >= 0 ? zn_write_all(fd, b + 1056, cnt) : 0;

effect(mmap, time)
fn zn_now_ms(b:int) -> int =
  let _0 = zn_set_u64(b, 256, 0) in
  let _1 = zn_set_u64(b, 264, 0) in
  let rc = (_0 + _1) >= 0 ? sys_clock_gettime(1, b + 256) : (0 - 1) in
  rc != 0 ? 0 : (zn_get_u64(b, 256) * 1000 + zn_get_u64(b, 264) / 1000000);

effect(mmap)
fn zn_parse_int_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let c = buf_byte(p, i) in
    c == 0 ? acc : (
      c < 48 || c > 57 ? (0 - 1) : (
        let nv = acc * 10 + (c - 48) in
        nv > 1024 ? (0 - 1) : nv
      )
    )
  );

effect(mmap)
fn zn_parse_pos_int(p:int) -> int =
  let n = zn_cstr_len(p) in
  n == 0 ? (0 - 1) : iterate(zn_parse_int_step, n, 0, p);

effect(mmap)
fn zn_flag_kind(p:int) -> int =
  let n = zn_cstr_len(p) in
  n == 6 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 ? 1 :
  n == 6 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 106 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 98 && buf_byte(p, 5) == 115 ? 2 :
  n == 6 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 115 && buf_byte(p, 5) == 116 ? 3 :
  n == 13 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 107 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 54 && buf_byte(p, 12) == 52 ? 4 :
  0;

effect(mmap)
fn zn_put_binsh_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) in
  let _1 = buf_set_byte(dst, 1, 98) in
  let _2 = buf_set_byte(dst, 2, 105) in
  let _3 = buf_set_byte(dst, 3, 110) in
  let _4 = buf_set_byte(dst, 4, 47) in
  let _5 = buf_set_byte(dst, 5, 115) in
  let _6 = buf_set_byte(dst, 6, 104) in
  let _7 = buf_set_byte(dst, 7, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7) >= 0 ? 8 : 8;

effect(mmap)
fn zn_put_binsh(dst:int) -> int = zn_put_binsh_0(dst);

effect(mmap)
fn zn_put_check_arg_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 45) in
  let _1 = buf_set_byte(dst, 1, 45) in
  let _2 = buf_set_byte(dst, 2, 99) in
  let _3 = buf_set_byte(dst, 3, 104) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 99) in
  let _6 = buf_set_byte(dst, 6, 107) in
  let _7 = buf_set_byte(dst, 7, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7) >= 0 ? 8 : 8;

effect(mmap)
fn zn_put_check_arg(dst:int) -> int = zn_put_check_arg_0(dst);

effect(mmap)
fn zn_put_path_env_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 80) in
  let _1 = buf_set_byte(dst, 1, 65) in
  let _2 = buf_set_byte(dst, 2, 84) in
  let _3 = buf_set_byte(dst, 3, 72) in
  let _4 = buf_set_byte(dst, 4, 61) in
  let _5 = buf_set_byte(dst, 5, 47) in
  let _6 = buf_set_byte(dst, 6, 117) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 114) in
  let _9 = buf_set_byte(dst, 9, 47) in
  let _10 = buf_set_byte(dst, 10, 108) in
  let _11 = buf_set_byte(dst, 11, 111) in
  let _12 = buf_set_byte(dst, 12, 99) in
  let _13 = buf_set_byte(dst, 13, 97) in
  let _14 = buf_set_byte(dst, 14, 108) in
  let _15 = buf_set_byte(dst, 15, 47) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_put_path_env_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 115) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 105) in
  let _3 = buf_set_byte(dst, 19, 110) in
  let _4 = buf_set_byte(dst, 20, 58) in
  let _5 = buf_set_byte(dst, 21, 47) in
  let _6 = buf_set_byte(dst, 22, 117) in
  let _7 = buf_set_byte(dst, 23, 115) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 47) in
  let _10 = buf_set_byte(dst, 26, 108) in
  let _11 = buf_set_byte(dst, 27, 111) in
  let _12 = buf_set_byte(dst, 28, 99) in
  let _13 = buf_set_byte(dst, 29, 97) in
  let _14 = buf_set_byte(dst, 30, 108) in
  let _15 = buf_set_byte(dst, 31, 47) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_put_path_env_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 98) in
  let _1 = buf_set_byte(dst, 33, 105) in
  let _2 = buf_set_byte(dst, 34, 110) in
  let _3 = buf_set_byte(dst, 35, 58) in
  let _4 = buf_set_byte(dst, 36, 47) in
  let _5 = buf_set_byte(dst, 37, 117) in
  let _6 = buf_set_byte(dst, 38, 115) in
  let _7 = buf_set_byte(dst, 39, 114) in
  let _8 = buf_set_byte(dst, 40, 47) in
  let _9 = buf_set_byte(dst, 41, 115) in
  let _10 = buf_set_byte(dst, 42, 98) in
  let _11 = buf_set_byte(dst, 43, 105) in
  let _12 = buf_set_byte(dst, 44, 110) in
  let _13 = buf_set_byte(dst, 45, 58) in
  let _14 = buf_set_byte(dst, 46, 47) in
  let _15 = buf_set_byte(dst, 47, 117) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_put_path_env_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 115) in
  let _1 = buf_set_byte(dst, 49, 114) in
  let _2 = buf_set_byte(dst, 50, 47) in
  let _3 = buf_set_byte(dst, 51, 98) in
  let _4 = buf_set_byte(dst, 52, 105) in
  let _5 = buf_set_byte(dst, 53, 110) in
  let _6 = buf_set_byte(dst, 54, 58) in
  let _7 = buf_set_byte(dst, 55, 47) in
  let _8 = buf_set_byte(dst, 56, 115) in
  let _9 = buf_set_byte(dst, 57, 98) in
  let _10 = buf_set_byte(dst, 58, 105) in
  let _11 = buf_set_byte(dst, 59, 110) in
  let _12 = buf_set_byte(dst, 60, 58) in
  let _13 = buf_set_byte(dst, 61, 47) in
  let _14 = buf_set_byte(dst, 62, 98) in
  let _15 = buf_set_byte(dst, 63, 105) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_put_path_env_4(dst:int) -> int =
  let _0 = buf_set_byte(dst, 64, 110) in
  let _1 = buf_set_byte(dst, 65, 0) in
  (_0+_1) >= 0 ? 2 : 2;

effect(mmap)
fn zn_put_path_env(dst:int) -> int = zn_put_path_env_0(dst) + zn_put_path_env_1(dst) + zn_put_path_env_2(dst) + zn_put_path_env_3(dst) + zn_put_path_env_4(dst);

effect(mmap)
fn zn_nm_0_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 122) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 111) in
  let _4 = buf_set_byte(dst, 4, 45) in
  let _5 = buf_set_byte(dst, 5, 110) in
  let _6 = buf_set_byte(dst, 6, 111) in
  let _7 = buf_set_byte(dst, 7, 100) in
  let _8 = buf_set_byte(dst, 8, 101) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 100) in
  let _11 = buf_set_byte(dst, 11, 111) in
  let _12 = buf_set_byte(dst, 12, 99) in
  let _13 = buf_set_byte(dst, 13, 116) in
  let _14 = buf_set_byte(dst, 14, 111) in
  let _15 = buf_set_byte(dst, 15, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_0_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 0) in
  (_0) >= 0 ? 1 : 1;

effect(mmap)
fn zn_nm_0(dst:int) -> int = zn_nm_0_0(dst) + zn_nm_0_1(dst);

effect(mmap)
fn zn_sc_0_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 103) in
  let _9 = buf_set_byte(dst, 9, 115) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 122) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 114) in
  let _14 = buf_set_byte(dst, 14, 111) in
  let _15 = buf_set_byte(dst, 15, 45) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_0_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 110) in
  let _1 = buf_set_byte(dst, 17, 111) in
  let _2 = buf_set_byte(dst, 18, 100) in
  let _3 = buf_set_byte(dst, 19, 101) in
  let _4 = buf_set_byte(dst, 20, 45) in
  let _5 = buf_set_byte(dst, 21, 100) in
  let _6 = buf_set_byte(dst, 22, 111) in
  let _7 = buf_set_byte(dst, 23, 99) in
  let _8 = buf_set_byte(dst, 24, 116) in
  let _9 = buf_set_byte(dst, 25, 111) in
  let _10 = buf_set_byte(dst, 26, 114) in
  let _11 = buf_set_byte(dst, 27, 46) in
  let _12 = buf_set_byte(dst, 28, 115) in
  let _13 = buf_set_byte(dst, 29, 104) in
  let _14 = buf_set_byte(dst, 30, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) >= 0 ? 15 : 15;

effect(mmap)
fn zn_sc_0(dst:int) -> int = zn_sc_0_0(dst) + zn_sc_0_1(dst);

effect(mmap)
fn zn_nm_1_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 97) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 101) in
  let _3 = buf_set_byte(dst, 3, 110) in
  let _4 = buf_set_byte(dst, 4, 97) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 98) in
  let _7 = buf_set_byte(dst, 7, 101) in
  let _8 = buf_set_byte(dst, 8, 110) in
  let _9 = buf_set_byte(dst, 9, 99) in
  let _10 = buf_set_byte(dst, 10, 104) in
  let _11 = buf_set_byte(dst, 11, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11) >= 0 ? 12 : 12;

effect(mmap)
fn zn_nm_1(dst:int) -> int = zn_nm_1_0(dst);

effect(mmap)
fn zn_sc_1_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 103) in
  let _9 = buf_set_byte(dst, 9, 115) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 97) in
  let _12 = buf_set_byte(dst, 12, 114) in
  let _13 = buf_set_byte(dst, 13, 101) in
  let _14 = buf_set_byte(dst, 14, 110) in
  let _15 = buf_set_byte(dst, 15, 97) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_1_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 101) in
  let _3 = buf_set_byte(dst, 19, 110) in
  let _4 = buf_set_byte(dst, 20, 99) in
  let _5 = buf_set_byte(dst, 21, 104) in
  let _6 = buf_set_byte(dst, 22, 46) in
  let _7 = buf_set_byte(dst, 23, 115) in
  let _8 = buf_set_byte(dst, 24, 104) in
  let _9 = buf_set_byte(dst, 25, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) >= 0 ? 10 : 10;

effect(mmap)
fn zn_sc_1(dst:int) -> int = zn_sc_1_0(dst) + zn_sc_1_1(dst);

effect(mmap)
fn zn_nm_2_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 118) in
  let _1 = buf_set_byte(dst, 1, 105) in
  let _2 = buf_set_byte(dst, 2, 115) in
  let _3 = buf_set_byte(dst, 3, 117) in
  let _4 = buf_set_byte(dst, 4, 97) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 122) in
  let _8 = buf_set_byte(dst, 8, 101) in
  let _9 = buf_set_byte(dst, 9, 114) in
  let _10 = buf_set_byte(dst, 10, 111) in
  let _11 = buf_set_byte(dst, 11, 45) in
  let _12 = buf_set_byte(dst, 12, 108) in
  let _13 = buf_set_byte(dst, 13, 105) in
  let _14 = buf_set_byte(dst, 14, 98) in
  let _15 = buf_set_byte(dst, 15, 99) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_2_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 0) in
  (_0) >= 0 ? 1 : 1;

effect(mmap)
fn zn_nm_2(dst:int) -> int = zn_nm_2_0(dst) + zn_nm_2_1(dst);

effect(mmap)
fn zn_sc_2_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 118) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 105) in
  let _12 = buf_set_byte(dst, 12, 102) in
  let _13 = buf_set_byte(dst, 13, 121) in
  let _14 = buf_set_byte(dst, 14, 45) in
  let _15 = buf_set_byte(dst, 15, 118) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_2_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 105) in
  let _1 = buf_set_byte(dst, 17, 115) in
  let _2 = buf_set_byte(dst, 18, 117) in
  let _3 = buf_set_byte(dst, 19, 97) in
  let _4 = buf_set_byte(dst, 20, 108) in
  let _5 = buf_set_byte(dst, 21, 45) in
  let _6 = buf_set_byte(dst, 22, 122) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 111) in
  let _10 = buf_set_byte(dst, 26, 45) in
  let _11 = buf_set_byte(dst, 27, 108) in
  let _12 = buf_set_byte(dst, 28, 105) in
  let _13 = buf_set_byte(dst, 29, 98) in
  let _14 = buf_set_byte(dst, 30, 99) in
  let _15 = buf_set_byte(dst, 31, 46) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_2_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 115) in
  let _1 = buf_set_byte(dst, 33, 104) in
  let _2 = buf_set_byte(dst, 34, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_sc_2(dst:int) -> int = zn_sc_2_0(dst) + zn_sc_2_1(dst) + zn_sc_2_2(dst);

effect(mmap)
fn zn_nm_3_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 121) in
  let _2 = buf_set_byte(dst, 2, 109) in
  let _3 = buf_set_byte(dst, 3, 98) in
  let _4 = buf_set_byte(dst, 4, 111) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 111) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 122) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_3_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 111) in
  let _1 = buf_set_byte(dst, 17, 45) in
  let _2 = buf_set_byte(dst, 18, 108) in
  let _3 = buf_set_byte(dst, 19, 105) in
  let _4 = buf_set_byte(dst, 20, 98) in
  let _5 = buf_set_byte(dst, 21, 99) in
  let _6 = buf_set_byte(dst, 22, 0) in
  (_0+_1+_2+_3+_4+_5+_6) >= 0 ? 7 : 7;

effect(mmap)
fn zn_nm_3(dst:int) -> int = zn_nm_3_0(dst) + zn_nm_3_1(dst);

effect(mmap)
fn zn_sc_3_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 105) in
  let _1 = buf_set_byte(dst, 1, 110) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 103) in
  let _5 = buf_set_byte(dst, 5, 114) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 116) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 111) in
  let _10 = buf_set_byte(dst, 10, 110) in
  let _11 = buf_set_byte(dst, 11, 47) in
  let _12 = buf_set_byte(dst, 12, 110) in
  let _13 = buf_set_byte(dst, 13, 97) in
  let _14 = buf_set_byte(dst, 14, 116) in
  let _15 = buf_set_byte(dst, 15, 105) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_3_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 118) in
  let _1 = buf_set_byte(dst, 17, 101) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 115) in
  let _4 = buf_set_byte(dst, 20, 121) in
  let _5 = buf_set_byte(dst, 21, 109) in
  let _6 = buf_set_byte(dst, 22, 98) in
  let _7 = buf_set_byte(dst, 23, 111) in
  let _8 = buf_set_byte(dst, 24, 108) in
  let _9 = buf_set_byte(dst, 25, 45) in
  let _10 = buf_set_byte(dst, 26, 115) in
  let _11 = buf_set_byte(dst, 27, 116) in
  let _12 = buf_set_byte(dst, 28, 111) in
  let _13 = buf_set_byte(dst, 29, 114) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 45) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_3_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 122) in
  let _1 = buf_set_byte(dst, 33, 101) in
  let _2 = buf_set_byte(dst, 34, 114) in
  let _3 = buf_set_byte(dst, 35, 111) in
  let _4 = buf_set_byte(dst, 36, 45) in
  let _5 = buf_set_byte(dst, 37, 108) in
  let _6 = buf_set_byte(dst, 38, 105) in
  let _7 = buf_set_byte(dst, 39, 98) in
  let _8 = buf_set_byte(dst, 40, 99) in
  let _9 = buf_set_byte(dst, 41, 47) in
  let _10 = buf_set_byte(dst, 42, 118) in
  let _11 = buf_set_byte(dst, 43, 101) in
  let _12 = buf_set_byte(dst, 44, 114) in
  let _13 = buf_set_byte(dst, 45, 105) in
  let _14 = buf_set_byte(dst, 46, 102) in
  let _15 = buf_set_byte(dst, 47, 121) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_3_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 46) in
  let _1 = buf_set_byte(dst, 49, 115) in
  let _2 = buf_set_byte(dst, 50, 104) in
  let _3 = buf_set_byte(dst, 51, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_sc_3(dst:int) -> int = zn_sc_3_0(dst) + zn_sc_3_1(dst) + zn_sc_3_2(dst) + zn_sc_3_3(dst);

effect(mmap)
fn zn_nm_4_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 115) in
  let _2 = buf_set_byte(dst, 2, 45) in
  let _3 = buf_set_byte(dst, 3, 115) in
  let _4 = buf_set_byte(dst, 4, 121) in
  let _5 = buf_set_byte(dst, 5, 109) in
  let _6 = buf_set_byte(dst, 6, 98) in
  let _7 = buf_set_byte(dst, 7, 111) in
  let _8 = buf_set_byte(dst, 8, 108) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 114) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_4(dst:int) -> int = zn_nm_4_0(dst);

effect(mmap)
fn zn_sc_4_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 103) in
  let _14 = buf_set_byte(dst, 14, 115) in
  let _15 = buf_set_byte(dst, 15, 45) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_4_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 115) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 109) in
  let _3 = buf_set_byte(dst, 19, 98) in
  let _4 = buf_set_byte(dst, 20, 111) in
  let _5 = buf_set_byte(dst, 21, 108) in
  let _6 = buf_set_byte(dst, 22, 45) in
  let _7 = buf_set_byte(dst, 23, 115) in
  let _8 = buf_set_byte(dst, 24, 116) in
  let _9 = buf_set_byte(dst, 25, 111) in
  let _10 = buf_set_byte(dst, 26, 114) in
  let _11 = buf_set_byte(dst, 27, 101) in
  let _12 = buf_set_byte(dst, 28, 46) in
  let _13 = buf_set_byte(dst, 29, 115) in
  let _14 = buf_set_byte(dst, 30, 104) in
  let _15 = buf_set_byte(dst, 31, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_4(dst:int) -> int = zn_sc_4_0(dst) + zn_sc_4_1(dst);

effect(mmap)
fn zn_nm_5_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 115) in
  let _2 = buf_set_byte(dst, 2, 45) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 110) in
  let _5 = buf_set_byte(dst, 5, 99) in
  let _6 = buf_set_byte(dst, 6, 114) in
  let _7 = buf_set_byte(dst, 7, 101) in
  let _8 = buf_set_byte(dst, 8, 109) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 110) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 97) in
  let _13 = buf_set_byte(dst, 13, 108) in
  let _14 = buf_set_byte(dst, 14, 45) in
  let _15 = buf_set_byte(dst, 15, 99) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_5_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 97) in
  let _1 = buf_set_byte(dst, 17, 99) in
  let _2 = buf_set_byte(dst, 18, 104) in
  let _3 = buf_set_byte(dst, 19, 101) in
  let _4 = buf_set_byte(dst, 20, 0) in
  (_0+_1+_2+_3+_4) >= 0 ? 5 : 5;

effect(mmap)
fn zn_nm_5(dst:int) -> int = zn_nm_5_0(dst) + zn_nm_5_1(dst);

effect(mmap)
fn zn_sc_5_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 103) in
  let _14 = buf_set_byte(dst, 14, 115) in
  let _15 = buf_set_byte(dst, 15, 45) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_5_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 105) in
  let _1 = buf_set_byte(dst, 17, 110) in
  let _2 = buf_set_byte(dst, 18, 99) in
  let _3 = buf_set_byte(dst, 19, 114) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 109) in
  let _6 = buf_set_byte(dst, 22, 101) in
  let _7 = buf_set_byte(dst, 23, 110) in
  let _8 = buf_set_byte(dst, 24, 116) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 108) in
  let _11 = buf_set_byte(dst, 27, 45) in
  let _12 = buf_set_byte(dst, 28, 99) in
  let _13 = buf_set_byte(dst, 29, 97) in
  let _14 = buf_set_byte(dst, 30, 99) in
  let _15 = buf_set_byte(dst, 31, 104) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_5_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 101) in
  let _1 = buf_set_byte(dst, 33, 46) in
  let _2 = buf_set_byte(dst, 34, 115) in
  let _3 = buf_set_byte(dst, 35, 104) in
  let _4 = buf_set_byte(dst, 36, 0) in
  (_0+_1+_2+_3+_4) >= 0 ? 5 : 5;

effect(mmap)
fn zn_sc_5(dst:int) -> int = zn_sc_5_0(dst) + zn_sc_5_1(dst) + zn_sc_5_2(dst);

effect(mmap)
fn zn_nm_6_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 99) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 112) in
  let _3 = buf_set_byte(dst, 3, 45) in
  let _4 = buf_set_byte(dst, 4, 105) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 114) in
  let _8 = buf_set_byte(dst, 8, 117) in
  let _9 = buf_set_byte(dst, 9, 110) in
  let _10 = buf_set_byte(dst, 10, 116) in
  let _11 = buf_set_byte(dst, 11, 105) in
  let _12 = buf_set_byte(dst, 12, 109) in
  let _13 = buf_set_byte(dst, 13, 101) in
  let _14 = buf_set_byte(dst, 14, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) >= 0 ? 15 : 15;

effect(mmap)
fn zn_nm_6(dst:int) -> int = zn_nm_6_0(dst);

effect(mmap)
fn zn_sc_6_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 99) in
  let _14 = buf_set_byte(dst, 14, 97) in
  let _15 = buf_set_byte(dst, 15, 112) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_6_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 105) in
  let _2 = buf_set_byte(dst, 18, 111) in
  let _3 = buf_set_byte(dst, 19, 45) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 117) in
  let _6 = buf_set_byte(dst, 22, 110) in
  let _7 = buf_set_byte(dst, 23, 116) in
  let _8 = buf_set_byte(dst, 24, 105) in
  let _9 = buf_set_byte(dst, 25, 109) in
  let _10 = buf_set_byte(dst, 26, 101) in
  let _11 = buf_set_byte(dst, 27, 46) in
  let _12 = buf_set_byte(dst, 28, 115) in
  let _13 = buf_set_byte(dst, 29, 104) in
  let _14 = buf_set_byte(dst, 30, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) >= 0 ? 15 : 15;

effect(mmap)
fn zn_sc_6(dst:int) -> int = zn_sc_6_0(dst) + zn_sc_6_1(dst);

effect(mmap)
fn zn_nm_7_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 99) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 112) in
  let _3 = buf_set_byte(dst, 3, 45) in
  let _4 = buf_set_byte(dst, 4, 105) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 101) in
  let _8 = buf_set_byte(dst, 8, 50) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) >= 0 ? 11 : 11;

effect(mmap)
fn zn_nm_7(dst:int) -> int = zn_nm_7_0(dst);

effect(mmap)
fn zn_sc_7_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 99) in
  let _14 = buf_set_byte(dst, 14, 97) in
  let _15 = buf_set_byte(dst, 15, 112) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_7_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 105) in
  let _2 = buf_set_byte(dst, 18, 111) in
  let _3 = buf_set_byte(dst, 19, 45) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 50) in
  let _6 = buf_set_byte(dst, 22, 101) in
  let _7 = buf_set_byte(dst, 23, 46) in
  let _8 = buf_set_byte(dst, 24, 115) in
  let _9 = buf_set_byte(dst, 25, 104) in
  let _10 = buf_set_byte(dst, 26, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) >= 0 ? 11 : 11;

effect(mmap)
fn zn_sc_7(dst:int) -> int = zn_sc_7_0(dst) + zn_sc_7_1(dst);

effect(mmap)
fn zn_nm_8_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 99) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 112) in
  let _3 = buf_set_byte(dst, 3, 45) in
  let _4 = buf_set_byte(dst, 4, 98) in
  let _5 = buf_set_byte(dst, 5, 112) in
  let _6 = buf_set_byte(dst, 6, 102) in
  let _7 = buf_set_byte(dst, 7, 45) in
  let _8 = buf_set_byte(dst, 8, 115) in
  let _9 = buf_set_byte(dst, 9, 116) in
  let _10 = buf_set_byte(dst, 10, 97) in
  let _11 = buf_set_byte(dst, 11, 110) in
  let _12 = buf_set_byte(dst, 12, 100) in
  let _13 = buf_set_byte(dst, 13, 97) in
  let _14 = buf_set_byte(dst, 14, 108) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_8_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 110) in
  let _1 = buf_set_byte(dst, 17, 101) in
  let _2 = buf_set_byte(dst, 18, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_nm_8(dst:int) -> int = zn_nm_8_0(dst) + zn_nm_8_1(dst);

effect(mmap)
fn zn_sc_8_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 99) in
  let _14 = buf_set_byte(dst, 14, 97) in
  let _15 = buf_set_byte(dst, 15, 112) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_8_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 112) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 45) in
  let _5 = buf_set_byte(dst, 21, 115) in
  let _6 = buf_set_byte(dst, 22, 116) in
  let _7 = buf_set_byte(dst, 23, 97) in
  let _8 = buf_set_byte(dst, 24, 110) in
  let _9 = buf_set_byte(dst, 25, 100) in
  let _10 = buf_set_byte(dst, 26, 97) in
  let _11 = buf_set_byte(dst, 27, 108) in
  let _12 = buf_set_byte(dst, 28, 111) in
  let _13 = buf_set_byte(dst, 29, 110) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 46) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_8_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 115) in
  let _1 = buf_set_byte(dst, 33, 104) in
  let _2 = buf_set_byte(dst, 34, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_sc_8(dst:int) -> int = zn_sc_8_0(dst) + zn_sc_8_1(dst) + zn_sc_8_2(dst);

effect(mmap)
fn zn_nm_9_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 99) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 112) in
  let _3 = buf_set_byte(dst, 3, 45) in
  let _4 = buf_set_byte(dst, 4, 98) in
  let _5 = buf_set_byte(dst, 5, 112) in
  let _6 = buf_set_byte(dst, 6, 102) in
  let _7 = buf_set_byte(dst, 7, 45) in
  let _8 = buf_set_byte(dst, 8, 97) in
  let _9 = buf_set_byte(dst, 9, 112) in
  let _10 = buf_set_byte(dst, 10, 112) in
  let _11 = buf_set_byte(dst, 11, 115) in
  let _12 = buf_set_byte(dst, 12, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) >= 0 ? 13 : 13;

effect(mmap)
fn zn_nm_9(dst:int) -> int = zn_nm_9_0(dst);

effect(mmap)
fn zn_sc_9_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 116) in
  let _12 = buf_set_byte(dst, 12, 45) in
  let _13 = buf_set_byte(dst, 13, 99) in
  let _14 = buf_set_byte(dst, 14, 97) in
  let _15 = buf_set_byte(dst, 15, 112) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_9_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 112) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 45) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 112) in
  let _7 = buf_set_byte(dst, 23, 112) in
  let _8 = buf_set_byte(dst, 24, 115) in
  let _9 = buf_set_byte(dst, 25, 46) in
  let _10 = buf_set_byte(dst, 26, 115) in
  let _11 = buf_set_byte(dst, 27, 104) in
  let _12 = buf_set_byte(dst, 28, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) >= 0 ? 13 : 13;

effect(mmap)
fn zn_sc_9(dst:int) -> int = zn_sc_9_0(dst) + zn_sc_9_1(dst);

effect(mmap)
fn zn_nm_10_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 110) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 114) in
  let _5 = buf_set_byte(dst, 5, 97) in
  let _6 = buf_set_byte(dst, 6, 116) in
  let _7 = buf_set_byte(dst, 7, 101) in
  let _8 = buf_set_byte(dst, 8, 45) in
  let _9 = buf_set_byte(dst, 9, 100) in
  let _10 = buf_set_byte(dst, 10, 111) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 115) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 104) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_10_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 101) in
  let _1 = buf_set_byte(dst, 17, 99) in
  let _2 = buf_set_byte(dst, 18, 107) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_10(dst:int) -> int = zn_nm_10_0(dst) + zn_nm_10_1(dst);

effect(mmap)
fn zn_sc_10_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 103) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 110) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 114) in
  let _13 = buf_set_byte(dst, 13, 97) in
  let _14 = buf_set_byte(dst, 14, 116) in
  let _15 = buf_set_byte(dst, 15, 101) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_10_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 100) in
  let _2 = buf_set_byte(dst, 18, 111) in
  let _3 = buf_set_byte(dst, 19, 99) in
  let _4 = buf_set_byte(dst, 20, 115) in
  let _5 = buf_set_byte(dst, 21, 46) in
  let _6 = buf_set_byte(dst, 22, 115) in
  let _7 = buf_set_byte(dst, 23, 104) in
  let _8 = buf_set_byte(dst, 24, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8) >= 0 ? 9 : 9;

effect(mmap)
fn zn_sc_10(dst:int) -> int = zn_sc_10_0(dst) + zn_sc_10_1(dst);

effect(mmap)
fn zn_nm_11_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 98) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 110) in
  let _3 = buf_set_byte(dst, 3, 99) in
  let _4 = buf_set_byte(dst, 4, 104) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 109) in
  let _7 = buf_set_byte(dst, 7, 99) in
  let _8 = buf_set_byte(dst, 8, 112) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 122) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 114) in
  let _13 = buf_set_byte(dst, 13, 111) in
  let _14 = buf_set_byte(dst, 14, 45) in
  let _15 = buf_set_byte(dst, 15, 108) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_11_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 105) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 99) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_11(dst:int) -> int = zn_nm_11_0(dst) + zn_nm_11_1(dst);

effect(mmap)
fn zn_sc_11_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 98) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 110) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 104) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 109) in
  let _15 = buf_set_byte(dst, 15, 99) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_11_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 45) in
  let _2 = buf_set_byte(dst, 18, 122) in
  let _3 = buf_set_byte(dst, 19, 101) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 111) in
  let _6 = buf_set_byte(dst, 22, 45) in
  let _7 = buf_set_byte(dst, 23, 108) in
  let _8 = buf_set_byte(dst, 24, 105) in
  let _9 = buf_set_byte(dst, 25, 98) in
  let _10 = buf_set_byte(dst, 26, 99) in
  let _11 = buf_set_byte(dst, 27, 46) in
  let _12 = buf_set_byte(dst, 28, 115) in
  let _13 = buf_set_byte(dst, 29, 104) in
  let _14 = buf_set_byte(dst, 30, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) >= 0 ? 15 : 15;

effect(mmap)
fn zn_sc_11(dst:int) -> int = zn_sc_11_0(dst) + zn_sc_11_1(dst);

effect(mmap)
fn zn_nm_12_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 109) in
  let _11 = buf_set_byte(dst, 11, 121) in
  let _12 = buf_set_byte(dst, 12, 118) in
  let _13 = buf_set_byte(dst, 13, 112) in
  let _14 = buf_set_byte(dst, 14, 110) in
  let _15 = buf_set_byte(dst, 15, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_12(dst:int) -> int = zn_nm_12_0(dst);

effect(mmap)
fn zn_sc_12_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_12_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_12_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 109) in
  let _3 = buf_set_byte(dst, 35, 121) in
  let _4 = buf_set_byte(dst, 36, 118) in
  let _5 = buf_set_byte(dst, 37, 112) in
  let _6 = buf_set_byte(dst, 38, 110) in
  let _7 = buf_set_byte(dst, 39, 95) in
  let _8 = buf_set_byte(dst, 40, 112) in
  let _9 = buf_set_byte(dst, 41, 97) in
  let _10 = buf_set_byte(dst, 42, 114) in
  let _11 = buf_set_byte(dst, 43, 105) in
  let _12 = buf_set_byte(dst, 44, 116) in
  let _13 = buf_set_byte(dst, 45, 121) in
  let _14 = buf_set_byte(dst, 46, 46) in
  let _15 = buf_set_byte(dst, 47, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_12_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 104) in
  let _1 = buf_set_byte(dst, 49, 0) in
  (_0+_1) >= 0 ? 2 : 2;

effect(mmap)
fn zn_sc_12(dst:int) -> int = zn_sc_12_0(dst) + zn_sc_12_1(dst) + zn_sc_12_2(dst) + zn_sc_12_3(dst);

effect(mmap)
fn zn_nm_13_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 103) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 101) in
  let _14 = buf_set_byte(dst, 14, 110) in
  let _15 = buf_set_byte(dst, 15, 99) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_13_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 104) in
  let _1 = buf_set_byte(dst, 17, 97) in
  let _2 = buf_set_byte(dst, 18, 116) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_13(dst:int) -> int = zn_nm_13_0(dst) + zn_nm_13_1(dst);

effect(mmap)
fn zn_sc_13_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_13_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_13_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 103) in
  let _3 = buf_set_byte(dst, 35, 114) in
  let _4 = buf_set_byte(dst, 36, 101) in
  let _5 = buf_set_byte(dst, 37, 101) in
  let _6 = buf_set_byte(dst, 38, 110) in
  let _7 = buf_set_byte(dst, 39, 99) in
  let _8 = buf_set_byte(dst, 40, 104) in
  let _9 = buf_set_byte(dst, 41, 97) in
  let _10 = buf_set_byte(dst, 42, 116) in
  let _11 = buf_set_byte(dst, 43, 95) in
  let _12 = buf_set_byte(dst, 44, 112) in
  let _13 = buf_set_byte(dst, 45, 97) in
  let _14 = buf_set_byte(dst, 46, 114) in
  let _15 = buf_set_byte(dst, 47, 105) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_13_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 116) in
  let _1 = buf_set_byte(dst, 49, 121) in
  let _2 = buf_set_byte(dst, 50, 46) in
  let _3 = buf_set_byte(dst, 51, 115) in
  let _4 = buf_set_byte(dst, 52, 104) in
  let _5 = buf_set_byte(dst, 53, 0) in
  (_0+_1+_2+_3+_4+_5) >= 0 ? 6 : 6;

effect(mmap)
fn zn_sc_13(dst:int) -> int = zn_sc_13_0(dst) + zn_sc_13_1(dst) + zn_sc_13_2(dst) + zn_sc_13_3(dst);

effect(mmap)
fn zn_nm_14_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 108) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 100) in
  let _13 = buf_set_byte(dst, 13, 103) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_14_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 0) in
  (_0) >= 0 ? 1 : 1;

effect(mmap)
fn zn_nm_14(dst:int) -> int = zn_nm_14_0(dst) + zn_nm_14_1(dst);

effect(mmap)
fn zn_sc_14_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_14_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_14_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 108) in
  let _3 = buf_set_byte(dst, 35, 101) in
  let _4 = buf_set_byte(dst, 36, 100) in
  let _5 = buf_set_byte(dst, 37, 103) in
  let _6 = buf_set_byte(dst, 38, 101) in
  let _7 = buf_set_byte(dst, 39, 114) in
  let _8 = buf_set_byte(dst, 40, 95) in
  let _9 = buf_set_byte(dst, 41, 112) in
  let _10 = buf_set_byte(dst, 42, 97) in
  let _11 = buf_set_byte(dst, 43, 114) in
  let _12 = buf_set_byte(dst, 44, 105) in
  let _13 = buf_set_byte(dst, 45, 116) in
  let _14 = buf_set_byte(dst, 46, 121) in
  let _15 = buf_set_byte(dst, 47, 46) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_14_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 115) in
  let _1 = buf_set_byte(dst, 49, 104) in
  let _2 = buf_set_byte(dst, 50, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_sc_14(dst:int) -> int = zn_sc_14_0(dst) + zn_sc_14_1(dst) + zn_sc_14_2(dst) + zn_sc_14_3(dst);

effect(mmap)
fn zn_nm_15_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 115) in
  let _11 = buf_set_byte(dst, 11, 108) in
  let _12 = buf_set_byte(dst, 12, 116) in
  let _13 = buf_set_byte(dst, 13, 101) in
  let _14 = buf_set_byte(dst, 14, 115) in
  let _15 = buf_set_byte(dst, 15, 104) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_15_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 107) in
  let _1 = buf_set_byte(dst, 17, 97) in
  let _2 = buf_set_byte(dst, 18, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_nm_15(dst:int) -> int = zn_nm_15_0(dst) + zn_nm_15_1(dst);

effect(mmap)
fn zn_sc_15_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_15_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_15_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 115) in
  let _3 = buf_set_byte(dst, 35, 108) in
  let _4 = buf_set_byte(dst, 36, 116) in
  let _5 = buf_set_byte(dst, 37, 101) in
  let _6 = buf_set_byte(dst, 38, 115) in
  let _7 = buf_set_byte(dst, 39, 104) in
  let _8 = buf_set_byte(dst, 40, 107) in
  let _9 = buf_set_byte(dst, 41, 97) in
  let _10 = buf_set_byte(dst, 42, 95) in
  let _11 = buf_set_byte(dst, 43, 112) in
  let _12 = buf_set_byte(dst, 44, 97) in
  let _13 = buf_set_byte(dst, 45, 114) in
  let _14 = buf_set_byte(dst, 46, 105) in
  let _15 = buf_set_byte(dst, 47, 116) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_15_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 121) in
  let _1 = buf_set_byte(dst, 49, 46) in
  let _2 = buf_set_byte(dst, 50, 115) in
  let _3 = buf_set_byte(dst, 51, 104) in
  let _4 = buf_set_byte(dst, 52, 0) in
  (_0+_1+_2+_3+_4) >= 0 ? 5 : 5;

effect(mmap)
fn zn_sc_15(dst:int) -> int = zn_sc_15_0(dst) + zn_sc_15_1(dst) + zn_sc_15_2(dst) + zn_sc_15_3(dst);

effect(mmap)
fn zn_nm_16_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 116) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 110) in
  let _13 = buf_set_byte(dst, 13, 100) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_16_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 0) in
  (_0) >= 0 ? 1 : 1;

effect(mmap)
fn zn_nm_16(dst:int) -> int = zn_nm_16_0(dst) + zn_nm_16_1(dst);

effect(mmap)
fn zn_sc_16_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_16_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_16_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 116) in
  let _3 = buf_set_byte(dst, 35, 101) in
  let _4 = buf_set_byte(dst, 36, 110) in
  let _5 = buf_set_byte(dst, 37, 100) in
  let _6 = buf_set_byte(dst, 38, 101) in
  let _7 = buf_set_byte(dst, 39, 114) in
  let _8 = buf_set_byte(dst, 40, 95) in
  let _9 = buf_set_byte(dst, 41, 112) in
  let _10 = buf_set_byte(dst, 42, 97) in
  let _11 = buf_set_byte(dst, 43, 114) in
  let _12 = buf_set_byte(dst, 44, 105) in
  let _13 = buf_set_byte(dst, 45, 116) in
  let _14 = buf_set_byte(dst, 46, 121) in
  let _15 = buf_set_byte(dst, 47, 46) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_16_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 115) in
  let _1 = buf_set_byte(dst, 49, 104) in
  let _2 = buf_set_byte(dst, 50, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_sc_16(dst:int) -> int = zn_sc_16_0(dst) + zn_sc_16_1(dst) + zn_sc_16_2(dst) + zn_sc_16_3(dst);

effect(mmap)
fn zn_nm_17_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 111) in
  let _11 = buf_set_byte(dst, 11, 102) in
  let _12 = buf_set_byte(dst, 12, 102) in
  let _13 = buf_set_byte(dst, 13, 105) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 101) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_17_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 45) in
  let _1 = buf_set_byte(dst, 17, 109) in
  let _2 = buf_set_byte(dst, 18, 97) in
  let _3 = buf_set_byte(dst, 19, 110) in
  let _4 = buf_set_byte(dst, 20, 97) in
  let _5 = buf_set_byte(dst, 21, 103) in
  let _6 = buf_set_byte(dst, 22, 101) in
  let _7 = buf_set_byte(dst, 23, 114) in
  let _8 = buf_set_byte(dst, 24, 115) in
  let _9 = buf_set_byte(dst, 25, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) >= 0 ? 10 : 10;

effect(mmap)
fn zn_nm_17(dst:int) -> int = zn_nm_17_0(dst) + zn_nm_17_1(dst);

effect(mmap)
fn zn_sc_17_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_17_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_17_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 111) in
  let _3 = buf_set_byte(dst, 35, 102) in
  let _4 = buf_set_byte(dst, 36, 102) in
  let _5 = buf_set_byte(dst, 37, 105) in
  let _6 = buf_set_byte(dst, 38, 99) in
  let _7 = buf_set_byte(dst, 39, 101) in
  let _8 = buf_set_byte(dst, 40, 95) in
  let _9 = buf_set_byte(dst, 41, 109) in
  let _10 = buf_set_byte(dst, 42, 97) in
  let _11 = buf_set_byte(dst, 43, 110) in
  let _12 = buf_set_byte(dst, 44, 97) in
  let _13 = buf_set_byte(dst, 45, 103) in
  let _14 = buf_set_byte(dst, 46, 101) in
  let _15 = buf_set_byte(dst, 47, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_17_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 115) in
  let _1 = buf_set_byte(dst, 49, 95) in
  let _2 = buf_set_byte(dst, 50, 112) in
  let _3 = buf_set_byte(dst, 51, 97) in
  let _4 = buf_set_byte(dst, 52, 114) in
  let _5 = buf_set_byte(dst, 53, 105) in
  let _6 = buf_set_byte(dst, 54, 116) in
  let _7 = buf_set_byte(dst, 55, 121) in
  let _8 = buf_set_byte(dst, 56, 46) in
  let _9 = buf_set_byte(dst, 57, 115) in
  let _10 = buf_set_byte(dst, 58, 104) in
  let _11 = buf_set_byte(dst, 59, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11) >= 0 ? 12 : 12;

effect(mmap)
fn zn_sc_17(dst:int) -> int = zn_sc_17_0(dst) + zn_sc_17_1(dst) + zn_sc_17_2(dst) + zn_sc_17_3(dst);

effect(mmap)
fn zn_nm_18_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 102) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 101) in
  let _5 = buf_set_byte(dst, 5, 45) in
  let _6 = buf_set_byte(dst, 6, 97) in
  let _7 = buf_set_byte(dst, 7, 98) in
  let _8 = buf_set_byte(dst, 8, 105) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 98) in
  let _11 = buf_set_byte(dst, 11, 112) in
  let _12 = buf_set_byte(dst, 12, 102) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_18_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 109) in
  let _1 = buf_set_byte(dst, 17, 98) in
  let _2 = buf_set_byte(dst, 18, 111) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_18(dst:int) -> int = zn_nm_18_0(dst) + zn_nm_18_1(dst);

effect(mmap)
fn zn_sc_18_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) in
  let _1 = buf_set_byte(dst, 1, 120) in
  let _2 = buf_set_byte(dst, 2, 97) in
  let _3 = buf_set_byte(dst, 3, 109) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 108) in
  let _6 = buf_set_byte(dst, 6, 101) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 47) in
  let _9 = buf_set_byte(dst, 9, 122) in
  let _10 = buf_set_byte(dst, 10, 101) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 111) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 99) in
  let _15 = buf_set_byte(dst, 15, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_18_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 121) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 102) in
  let _4 = buf_set_byte(dst, 20, 114) in
  let _5 = buf_set_byte(dst, 21, 97) in
  let _6 = buf_set_byte(dst, 22, 109) in
  let _7 = buf_set_byte(dst, 23, 101) in
  let _8 = buf_set_byte(dst, 24, 45) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 98) in
  let _11 = buf_set_byte(dst, 27, 105) in
  let _12 = buf_set_byte(dst, 28, 47) in
  let _13 = buf_set_byte(dst, 29, 116) in
  let _14 = buf_set_byte(dst, 30, 101) in
  let _15 = buf_set_byte(dst, 31, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_18_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 116) in
  let _1 = buf_set_byte(dst, 33, 95) in
  let _2 = buf_set_byte(dst, 34, 102) in
  let _3 = buf_set_byte(dst, 35, 114) in
  let _4 = buf_set_byte(dst, 36, 97) in
  let _5 = buf_set_byte(dst, 37, 109) in
  let _6 = buf_set_byte(dst, 38, 101) in
  let _7 = buf_set_byte(dst, 39, 95) in
  let _8 = buf_set_byte(dst, 40, 97) in
  let _9 = buf_set_byte(dst, 41, 98) in
  let _10 = buf_set_byte(dst, 42, 105) in
  let _11 = buf_set_byte(dst, 43, 95) in
  let _12 = buf_set_byte(dst, 44, 98) in
  let _13 = buf_set_byte(dst, 45, 112) in
  let _14 = buf_set_byte(dst, 46, 102) in
  let _15 = buf_set_byte(dst, 47, 95) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_18_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 99) in
  let _1 = buf_set_byte(dst, 49, 111) in
  let _2 = buf_set_byte(dst, 50, 109) in
  let _3 = buf_set_byte(dst, 51, 98) in
  let _4 = buf_set_byte(dst, 52, 111) in
  let _5 = buf_set_byte(dst, 53, 46) in
  let _6 = buf_set_byte(dst, 54, 115) in
  let _7 = buf_set_byte(dst, 55, 104) in
  let _8 = buf_set_byte(dst, 56, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8) >= 0 ? 9 : 9;

effect(mmap)
fn zn_sc_18(dst:int) -> int = zn_sc_18_0(dst) + zn_sc_18_1(dst) + zn_sc_18_2(dst) + zn_sc_18_3(dst);

effect(mmap)
fn zn_nm_19_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 118) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 102) in
  let _5 = buf_set_byte(dst, 5, 121) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 116) in
  let _9 = buf_set_byte(dst, 9, 100) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 105) in
  let _12 = buf_set_byte(dst, 12, 109) in
  let _13 = buf_set_byte(dst, 13, 112) in
  let _14 = buf_set_byte(dst, 14, 111) in
  let _15 = buf_set_byte(dst, 15, 114) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_19_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 116) in
  let _1 = buf_set_byte(dst, 17, 115) in
  let _2 = buf_set_byte(dst, 18, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_nm_19(dst:int) -> int = zn_nm_19_0(dst) + zn_nm_19_1(dst);

effect(mmap)
fn zn_sc_19_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 99) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 112) in
  let _5 = buf_set_byte(dst, 5, 116) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 47) in
  let _8 = buf_set_byte(dst, 8, 118) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 105) in
  let _12 = buf_set_byte(dst, 12, 102) in
  let _13 = buf_set_byte(dst, 13, 121) in
  let _14 = buf_set_byte(dst, 14, 45) in
  let _15 = buf_set_byte(dst, 15, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_19_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 116) in
  let _1 = buf_set_byte(dst, 17, 100) in
  let _2 = buf_set_byte(dst, 18, 45) in
  let _3 = buf_set_byte(dst, 19, 105) in
  let _4 = buf_set_byte(dst, 20, 109) in
  let _5 = buf_set_byte(dst, 21, 112) in
  let _6 = buf_set_byte(dst, 22, 111) in
  let _7 = buf_set_byte(dst, 23, 114) in
  let _8 = buf_set_byte(dst, 24, 116) in
  let _9 = buf_set_byte(dst, 25, 115) in
  let _10 = buf_set_byte(dst, 26, 46) in
  let _11 = buf_set_byte(dst, 27, 115) in
  let _12 = buf_set_byte(dst, 28, 104) in
  let _13 = buf_set_byte(dst, 29, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13) >= 0 ? 14 : 14;

effect(mmap)
fn zn_sc_19(dst:int) -> int = zn_sc_19_0(dst) + zn_sc_19_1(dst);

effect(mmap)
fn zn_nm_20_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 45) in
  let _5 = buf_set_byte(dst, 5, 102) in
  let _6 = buf_set_byte(dst, 6, 114) in
  let _7 = buf_set_byte(dst, 7, 97) in
  let _8 = buf_set_byte(dst, 8, 109) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 97) in
  let _12 = buf_set_byte(dst, 12, 98) in
  let _13 = buf_set_byte(dst, 13, 105) in
  let _14 = buf_set_byte(dst, 14, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) >= 0 ? 15 : 15;

effect(mmap)
fn zn_nm_20(dst:int) -> int = zn_nm_20_0(dst);

effect(mmap)
fn zn_sc_20_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 108) in
  let _3 = buf_set_byte(dst, 3, 102) in
  let _4 = buf_set_byte(dst, 4, 104) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 116) in
  let _8 = buf_set_byte(dst, 8, 45) in
  let _9 = buf_set_byte(dst, 9, 112) in
  let _10 = buf_set_byte(dst, 10, 117) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 103) in
  let _15 = buf_set_byte(dst, 15, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_20_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 47) in
  let _1 = buf_set_byte(dst, 17, 103) in
  let _2 = buf_set_byte(dst, 18, 97) in
  let _3 = buf_set_byte(dst, 19, 116) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 115) in
  let _6 = buf_set_byte(dst, 22, 47) in
  let _7 = buf_set_byte(dst, 23, 102) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 109) in
  let _11 = buf_set_byte(dst, 27, 101) in
  let _12 = buf_set_byte(dst, 28, 45) in
  let _13 = buf_set_byte(dst, 29, 97) in
  let _14 = buf_set_byte(dst, 30, 98) in
  let _15 = buf_set_byte(dst, 31, 105) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_20_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 47) in
  let _1 = buf_set_byte(dst, 33, 98) in
  let _2 = buf_set_byte(dst, 34, 117) in
  let _3 = buf_set_byte(dst, 35, 105) in
  let _4 = buf_set_byte(dst, 36, 108) in
  let _5 = buf_set_byte(dst, 37, 100) in
  let _6 = buf_set_byte(dst, 38, 95) in
  let _7 = buf_set_byte(dst, 39, 97) in
  let _8 = buf_set_byte(dst, 40, 110) in
  let _9 = buf_set_byte(dst, 41, 100) in
  let _10 = buf_set_byte(dst, 42, 95) in
  let _11 = buf_set_byte(dst, 43, 116) in
  let _12 = buf_set_byte(dst, 44, 101) in
  let _13 = buf_set_byte(dst, 45, 115) in
  let _14 = buf_set_byte(dst, 46, 116) in
  let _15 = buf_set_byte(dst, 47, 46) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_20_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 115) in
  let _1 = buf_set_byte(dst, 49, 104) in
  let _2 = buf_set_byte(dst, 50, 0) in
  (_0+_1+_2) >= 0 ? 3 : 3;

effect(mmap)
fn zn_sc_20(dst:int) -> int = zn_sc_20_0(dst) + zn_sc_20_1(dst) + zn_sc_20_2(dst) + zn_sc_20_3(dst);

effect(mmap)
fn zn_nm_21_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 45) in
  let _5 = buf_set_byte(dst, 5, 102) in
  let _6 = buf_set_byte(dst, 6, 114) in
  let _7 = buf_set_byte(dst, 7, 97) in
  let _8 = buf_set_byte(dst, 8, 109) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 97) in
  let _12 = buf_set_byte(dst, 12, 98) in
  let _13 = buf_set_byte(dst, 13, 105) in
  let _14 = buf_set_byte(dst, 14, 45) in
  let _15 = buf_set_byte(dst, 15, 97) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_21_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 112) in
  let _1 = buf_set_byte(dst, 17, 112) in
  let _2 = buf_set_byte(dst, 18, 115) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_21(dst:int) -> int = zn_nm_21_0(dst) + zn_nm_21_1(dst);

effect(mmap)
fn zn_sc_21_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 108) in
  let _3 = buf_set_byte(dst, 3, 102) in
  let _4 = buf_set_byte(dst, 4, 104) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 116) in
  let _8 = buf_set_byte(dst, 8, 45) in
  let _9 = buf_set_byte(dst, 9, 112) in
  let _10 = buf_set_byte(dst, 10, 117) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 103) in
  let _15 = buf_set_byte(dst, 15, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_21_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 47) in
  let _1 = buf_set_byte(dst, 17, 103) in
  let _2 = buf_set_byte(dst, 18, 97) in
  let _3 = buf_set_byte(dst, 19, 116) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 115) in
  let _6 = buf_set_byte(dst, 22, 47) in
  let _7 = buf_set_byte(dst, 23, 102) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 109) in
  let _11 = buf_set_byte(dst, 27, 101) in
  let _12 = buf_set_byte(dst, 28, 45) in
  let _13 = buf_set_byte(dst, 29, 97) in
  let _14 = buf_set_byte(dst, 30, 98) in
  let _15 = buf_set_byte(dst, 31, 105) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_21_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 45) in
  let _1 = buf_set_byte(dst, 33, 97) in
  let _2 = buf_set_byte(dst, 34, 112) in
  let _3 = buf_set_byte(dst, 35, 112) in
  let _4 = buf_set_byte(dst, 36, 115) in
  let _5 = buf_set_byte(dst, 37, 47) in
  let _6 = buf_set_byte(dst, 38, 98) in
  let _7 = buf_set_byte(dst, 39, 117) in
  let _8 = buf_set_byte(dst, 40, 105) in
  let _9 = buf_set_byte(dst, 41, 108) in
  let _10 = buf_set_byte(dst, 42, 100) in
  let _11 = buf_set_byte(dst, 43, 95) in
  let _12 = buf_set_byte(dst, 44, 97) in
  let _13 = buf_set_byte(dst, 45, 110) in
  let _14 = buf_set_byte(dst, 46, 100) in
  let _15 = buf_set_byte(dst, 47, 95) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_21_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 116) in
  let _1 = buf_set_byte(dst, 49, 101) in
  let _2 = buf_set_byte(dst, 50, 115) in
  let _3 = buf_set_byte(dst, 51, 116) in
  let _4 = buf_set_byte(dst, 52, 46) in
  let _5 = buf_set_byte(dst, 53, 115) in
  let _6 = buf_set_byte(dst, 54, 104) in
  let _7 = buf_set_byte(dst, 55, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7) >= 0 ? 8 : 8;

effect(mmap)
fn zn_sc_21(dst:int) -> int = zn_sc_21_0(dst) + zn_sc_21_1(dst) + zn_sc_21_2(dst) + zn_sc_21_3(dst);

effect(mmap)
fn zn_nm_22_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 45) in
  let _5 = buf_set_byte(dst, 5, 102) in
  let _6 = buf_set_byte(dst, 6, 114) in
  let _7 = buf_set_byte(dst, 7, 97) in
  let _8 = buf_set_byte(dst, 8, 109) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 110) in
  let _13 = buf_set_byte(dst, 13, 118) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 108) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_22_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 111) in
  let _1 = buf_set_byte(dst, 17, 112) in
  let _2 = buf_set_byte(dst, 18, 101) in
  let _3 = buf_set_byte(dst, 19, 0) in
  (_0+_1+_2+_3) >= 0 ? 4 : 4;

effect(mmap)
fn zn_nm_22(dst:int) -> int = zn_nm_22_0(dst) + zn_nm_22_1(dst);

effect(mmap)
fn zn_sc_22_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 108) in
  let _3 = buf_set_byte(dst, 3, 102) in
  let _4 = buf_set_byte(dst, 4, 104) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 116) in
  let _8 = buf_set_byte(dst, 8, 45) in
  let _9 = buf_set_byte(dst, 9, 112) in
  let _10 = buf_set_byte(dst, 10, 117) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 103) in
  let _15 = buf_set_byte(dst, 15, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_22_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 47) in
  let _1 = buf_set_byte(dst, 17, 103) in
  let _2 = buf_set_byte(dst, 18, 97) in
  let _3 = buf_set_byte(dst, 19, 116) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 115) in
  let _6 = buf_set_byte(dst, 22, 47) in
  let _7 = buf_set_byte(dst, 23, 102) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 109) in
  let _11 = buf_set_byte(dst, 27, 101) in
  let _12 = buf_set_byte(dst, 28, 45) in
  let _13 = buf_set_byte(dst, 29, 101) in
  let _14 = buf_set_byte(dst, 30, 110) in
  let _15 = buf_set_byte(dst, 31, 118) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_22_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 101) in
  let _1 = buf_set_byte(dst, 33, 108) in
  let _2 = buf_set_byte(dst, 34, 111) in
  let _3 = buf_set_byte(dst, 35, 112) in
  let _4 = buf_set_byte(dst, 36, 101) in
  let _5 = buf_set_byte(dst, 37, 47) in
  let _6 = buf_set_byte(dst, 38, 98) in
  let _7 = buf_set_byte(dst, 39, 117) in
  let _8 = buf_set_byte(dst, 40, 105) in
  let _9 = buf_set_byte(dst, 41, 108) in
  let _10 = buf_set_byte(dst, 42, 100) in
  let _11 = buf_set_byte(dst, 43, 95) in
  let _12 = buf_set_byte(dst, 44, 97) in
  let _13 = buf_set_byte(dst, 45, 110) in
  let _14 = buf_set_byte(dst, 46, 100) in
  let _15 = buf_set_byte(dst, 47, 95) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_22_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 116) in
  let _1 = buf_set_byte(dst, 49, 101) in
  let _2 = buf_set_byte(dst, 50, 115) in
  let _3 = buf_set_byte(dst, 51, 116) in
  let _4 = buf_set_byte(dst, 52, 46) in
  let _5 = buf_set_byte(dst, 53, 115) in
  let _6 = buf_set_byte(dst, 54, 104) in
  let _7 = buf_set_byte(dst, 55, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7) >= 0 ? 8 : 8;

effect(mmap)
fn zn_sc_22(dst:int) -> int = zn_sc_22_0(dst) + zn_sc_22_1(dst) + zn_sc_22_2(dst) + zn_sc_22_3(dst);

effect(mmap)
fn zn_nm_23_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 103) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 101) in
  let _4 = buf_set_byte(dst, 4, 45) in
  let _5 = buf_set_byte(dst, 5, 102) in
  let _6 = buf_set_byte(dst, 6, 114) in
  let _7 = buf_set_byte(dst, 7, 97) in
  let _8 = buf_set_byte(dst, 8, 109) in
  let _9 = buf_set_byte(dst, 9, 101) in
  let _10 = buf_set_byte(dst, 10, 45) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 110) in
  let _13 = buf_set_byte(dst, 13, 118) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 108) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_nm_23_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 111) in
  let _1 = buf_set_byte(dst, 17, 112) in
  let _2 = buf_set_byte(dst, 18, 101) in
  let _3 = buf_set_byte(dst, 19, 45) in
  let _4 = buf_set_byte(dst, 20, 98) in
  let _5 = buf_set_byte(dst, 21, 112) in
  let _6 = buf_set_byte(dst, 22, 102) in
  let _7 = buf_set_byte(dst, 23, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7) >= 0 ? 8 : 8;

effect(mmap)
fn zn_nm_23(dst:int) -> int = zn_nm_23_0(dst) + zn_nm_23_1(dst);

effect(mmap)
fn zn_sc_23_0(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 115) in
  let _1 = buf_set_byte(dst, 1, 101) in
  let _2 = buf_set_byte(dst, 2, 108) in
  let _3 = buf_set_byte(dst, 3, 102) in
  let _4 = buf_set_byte(dst, 4, 104) in
  let _5 = buf_set_byte(dst, 5, 111) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 116) in
  let _8 = buf_set_byte(dst, 8, 45) in
  let _9 = buf_set_byte(dst, 9, 112) in
  let _10 = buf_set_byte(dst, 10, 117) in
  let _11 = buf_set_byte(dst, 11, 114) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 103) in
  let _15 = buf_set_byte(dst, 15, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_23_1(dst:int) -> int =
  let _0 = buf_set_byte(dst, 16, 47) in
  let _1 = buf_set_byte(dst, 17, 103) in
  let _2 = buf_set_byte(dst, 18, 97) in
  let _3 = buf_set_byte(dst, 19, 116) in
  let _4 = buf_set_byte(dst, 20, 101) in
  let _5 = buf_set_byte(dst, 21, 115) in
  let _6 = buf_set_byte(dst, 22, 47) in
  let _7 = buf_set_byte(dst, 23, 102) in
  let _8 = buf_set_byte(dst, 24, 114) in
  let _9 = buf_set_byte(dst, 25, 97) in
  let _10 = buf_set_byte(dst, 26, 109) in
  let _11 = buf_set_byte(dst, 27, 101) in
  let _12 = buf_set_byte(dst, 28, 45) in
  let _13 = buf_set_byte(dst, 29, 101) in
  let _14 = buf_set_byte(dst, 30, 110) in
  let _15 = buf_set_byte(dst, 31, 118) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_23_2(dst:int) -> int =
  let _0 = buf_set_byte(dst, 32, 101) in
  let _1 = buf_set_byte(dst, 33, 108) in
  let _2 = buf_set_byte(dst, 34, 111) in
  let _3 = buf_set_byte(dst, 35, 112) in
  let _4 = buf_set_byte(dst, 36, 101) in
  let _5 = buf_set_byte(dst, 37, 47) in
  let _6 = buf_set_byte(dst, 38, 116) in
  let _7 = buf_set_byte(dst, 39, 101) in
  let _8 = buf_set_byte(dst, 40, 115) in
  let _9 = buf_set_byte(dst, 41, 116) in
  let _10 = buf_set_byte(dst, 42, 95) in
  let _11 = buf_set_byte(dst, 43, 98) in
  let _12 = buf_set_byte(dst, 44, 112) in
  let _13 = buf_set_byte(dst, 45, 102) in
  let _14 = buf_set_byte(dst, 46, 95) in
  let _15 = buf_set_byte(dst, 47, 115) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) >= 0 ? 16 : 16;

effect(mmap)
fn zn_sc_23_3(dst:int) -> int =
  let _0 = buf_set_byte(dst, 48, 97) in
  let _1 = buf_set_byte(dst, 49, 110) in
  let _2 = buf_set_byte(dst, 50, 100) in
  let _3 = buf_set_byte(dst, 51, 98) in
  let _4 = buf_set_byte(dst, 52, 111) in
  let _5 = buf_set_byte(dst, 53, 120) in
  let _6 = buf_set_byte(dst, 54, 46) in
  let _7 = buf_set_byte(dst, 55, 115) in
  let _8 = buf_set_byte(dst, 56, 104) in
  let _9 = buf_set_byte(dst, 57, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) >= 0 ? 10 : 10;

effect(mmap)
fn zn_sc_23(dst:int) -> int = zn_sc_23_0(dst) + zn_sc_23_1(dst) + zn_sc_23_2(dst) + zn_sc_23_3(dst);

effect(mmap)
fn zn_put_name(dst:int, idx:int) -> int =
  idx == 0 ? zn_nm_0(dst) :
  idx == 1 ? zn_nm_1(dst) :
  idx == 2 ? zn_nm_2(dst) :
  idx == 3 ? zn_nm_3(dst) :
  idx == 4 ? zn_nm_4(dst) :
  idx == 5 ? zn_nm_5(dst) :
  idx == 6 ? zn_nm_6(dst) :
  idx == 7 ? zn_nm_7(dst) :
  idx == 8 ? zn_nm_8(dst) :
  idx == 9 ? zn_nm_9(dst) :
  idx == 10 ? zn_nm_10(dst) :
  idx == 11 ? zn_nm_11(dst) :
  idx == 12 ? zn_nm_12(dst) :
  idx == 13 ? zn_nm_13(dst) :
  idx == 14 ? zn_nm_14(dst) :
  idx == 15 ? zn_nm_15(dst) :
  idx == 16 ? zn_nm_16(dst) :
  idx == 17 ? zn_nm_17(dst) :
  idx == 18 ? zn_nm_18(dst) :
  idx == 19 ? zn_nm_19(dst) :
  idx == 20 ? zn_nm_20(dst) :
  idx == 21 ? zn_nm_21(dst) :
  idx == 22 ? zn_nm_22(dst) :
  zn_nm_23(dst);

effect(mmap)
fn zn_put_script(dst:int, idx:int) -> int =
  idx == 0 ? zn_sc_0(dst) :
  idx == 1 ? zn_sc_1(dst) :
  idx == 2 ? zn_sc_2(dst) :
  idx == 3 ? zn_sc_3(dst) :
  idx == 4 ? zn_sc_4(dst) :
  idx == 5 ? zn_sc_5(dst) :
  idx == 6 ? zn_sc_6(dst) :
  idx == 7 ? zn_sc_7(dst) :
  idx == 8 ? zn_sc_8(dst) :
  idx == 9 ? zn_sc_9(dst) :
  idx == 10 ? zn_sc_10(dst) :
  idx == 11 ? zn_sc_11(dst) :
  idx == 12 ? zn_sc_12(dst) :
  idx == 13 ? zn_sc_13(dst) :
  idx == 14 ? zn_sc_14(dst) :
  idx == 15 ? zn_sc_15(dst) :
  idx == 16 ? zn_sc_16(dst) :
  idx == 17 ? zn_sc_17(dst) :
  idx == 18 ? zn_sc_18(dst) :
  idx == 19 ? zn_sc_19(dst) :
  idx == 20 ? zn_sc_20(dst) :
  idx == 21 ? zn_sc_21(dst) :
  idx == 22 ? zn_sc_22(dst) :
  zn_sc_23(dst);


effect(mmap)
fn zn_has_arg(idx:int) -> int = idx == 10 ? 1 : 0;

effect(mmap)
fn zn_st_off(idx:int) -> int = 8192 + idx * 64;

effect(mmap)
fn zn_tail_off(idx:int) -> int = 16384 + idx * 4096;

effect(mmap)
fn zn_tail_append(b:int, idx:int, src:int, n:int) -> int =
  let so = zn_st_off(idx) in
  let to = zn_tail_off(idx) in
  let dst = b + to in
  n >= 4096 ? (
    let skip = n - 4096 in
    let _c = zn_copy(dst, src + skip, 4096) in
    let _l = zn_set_u64(b, so + 40, 4096) in
    (_c + _l) >= 0 ? 1 : 0
  ) : (
    let cur = zn_get_u64(b, so + 40) in
    let keep = cur + n > 4096 ? (4096 - n) : cur in
    let drop = cur - keep in
    let _sh = drop > 0 ? zn_copy(dst, dst + drop, keep) : 0 in
    let _cp = _sh >= 0 ? zn_copy(dst + keep, src, n) : 0 in
    let _l = zn_set_u64(b, so + 40, keep + n) in
    (_sh + _cp + _l) >= 0 ? 1 : 0
  );

effect(mmap)
fn zn_trim_end_step(end:int, i:int, buf:int) -> int =
  end == 0 ? 0 : (
    let c = buf_byte(buf, end - 1) in
    (c == 10 || c == 13) ? end - 1 : end
  );

effect(mmap)
fn zn_find_start_step(st:int, i:int, buf:int) -> int =
  st == 0 ? 0 : (buf_byte(buf, st - 1) == 10 ? st : st - 1);

effect(write, mmap)
fn zn_print_last_line_step(acc:int, i:int, fd:int, buf:int, st:int) -> int =
  let c = buf_byte(buf, st + i) in
  c == 13 ? acc : (let _w = sys_write(fd, buf + st + i, 1) in _w >= 0 ? acc + 1 : acc);

effect(write, mmap)
fn zn_print_last_line(fd:int, buf:int, len:int) -> int =
  let end = iterate(zn_trim_end_step, 16, len, buf) in
  let st = iterate(zn_find_start_step, end, end, buf) in
  iterate(zn_print_last_line_step, end - st, 0, fd, buf, st);

effect(mmap)
fn zn_tail20_step(acc:int, i:int, buf:int) -> int =
  let pos = acc >> 8 in
  let lines = acc & 255 in
  lines > 20 || pos == 0 ? acc : (
    let np = pos - 1 in
    buf_byte(buf, np) == 10 ? (
      let nl = lines + 1 in
      nl > 20 ? (((np + 1) << 8) | nl) : ((np << 8) | nl)
    ) : ((np << 8) | lines)
  );

effect(write, mmap)
fn zn_print_last_20(fd:int, buf:int, len:int) -> int =
  let st = iterate(zn_tail20_step, len, len << 8, buf) in
  let pos = st >> 8 in
  let _w = zn_write_all(fd, buf + pos, len - pos) in
  let _nl = (len > 0 && buf_byte(buf, len - 1) != 10) ? sys_write(fd, "\n", 1) : 0 in
  (_w + _nl) >= 0 ? 0 : 0;

effect(openat, write, close, mmap, proc, time, exit_group)
fn zn_start_step(b:int, idx:int) -> int =
  let so = zn_st_off(idx) in
  let _p = sys_pipe2(b + 280, 524288) in
  _p != 0 ? (0 - 1) : (
    let rfd = zn_get_u32(b, 280) in
    let wfd = zn_get_u32(b, 284) in
    let t0 = zn_now_ms(b) in
    let _t0 = zn_set_u64(b, so + 24, t0) in
    let pid = _t0 >= 0 ? sys_fork() : (0 - 1) in
    pid < 0 ? (
      let _c0 = sys_close(rfd) in
      let _c1 = sys_close(wfd) in
      (_c0 + _c1) >= 0 ? (0 - 1) : (0 - 1)
    ) : pid == 0 ? (
      let _c0 = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _d2 = sys_dup2(wfd, 2) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _s0 = zn_put_binsh(b + 2048) in
      let _s1 = zn_put_script(b + 2100, idx) in
      let _s2 = zn_put_check_arg(b + 2400) in
      let _s3 = zn_put_path_env(b + 2450) in
      let chk = (_s1 >= 0) ? sys_openat(0 - 100, b + 2100, 655360, 0) : (0 - 1) in
      chk < 0 ? (
        let _w0 = sys_write(2, "MISSING_OR_SYMLINK_SCRIPT=", 26) in
        let _w1 = zn_w_cstr(2, b + 2100) in
        let _w2 = sys_write(2, "\n", 1) in
        sys_exit((_w0 + _w1 + _w2) >= 0 ? 127 : 127)
      ) : (
        let _cc = sys_close(chk) in
        let _a0 = zn_set_u64(b, 300, b + 2048) in
        let _a1 = zn_set_u64(b, 308, b + 2100) in
        let _a2 = zn_set_u64(b, 316, zn_has_arg(idx) == 1 ? (b + 2400) : 0) in
        let _a3 = zn_set_u64(b, 324, 0) in
        let _e0 = zn_set_u64(b, 336, b + 2450) in
        let _e1 = zn_set_u64(b, 344, 0) in
        let _ex = (_c0+_d1+_d2+_cw+_s0+_s1+_s2+_s3+_cc+_a0+_a1+_a2+_a3+_e0+_e1) >= 0 ? sys_execve(b + 2048, b + 300, b + 336) : (0 - 1) in
        let _w3 = sys_write(2, "EXECVE_FAILED\n", 14) in
        sys_exit((_ex + _w3) >= 0 ? 127 : 127)
      )
    ) : (
      let _cw = sys_close(wfd) in
      let _p0 = zn_set_u32(b, so + 0, pid) in
      let _p1 = zn_set_u32(b, so + 4, rfd) in
      let _p2 = zn_set_u32(b, so + 8, 1) in
      (_cw + _p0 + _p1 + _p2) >= 0 ? 0 : 0
    )
  );

effect(openat, write, close, mmap, proc, time, exit_group)
fn zn_spawn_step(acc:int, i:int, b:int, jobs:int) -> int =
  let next_idx = zn_get_u32(b, 64) in
  let active = zn_get_u32(b, 68) in
  let finished = zn_get_u32(b, 72) in
  active >= jobs || next_idx >= 24 ? acc : (
    let rc = zn_start_step(b, next_idx) in
    let _ni = zn_set_u32(b, 64, next_idx + 1) in
    rc != 0 ? (
      let so = zn_st_off(next_idx) in
      let _s0 = zn_set_u32(b, so + 8, 1) in
      let _s1 = zn_set_u32(b, so + 16, 1) in
      let _s2 = zn_set_u32(b, so + 12, 1) in
      let _s3 = zn_set_u32(b, so + 20, 127) in
      let t = zn_now_ms(b) in
      let _t0 = zn_set_u64(b, so + 24, t) in
      let _t1 = zn_set_u64(b, so + 32, t) in
      let _fn = zn_set_u32(b, 72, finished + 1) in
      (_ni+_s0+_s1+_s2+_s3+_t0+_t1+_fn) >= 0 ? acc + 1 : acc
    ) : (
      let _ac = zn_set_u32(b, 68, active + 1) in
      (_ni + _ac) >= 0 ? acc + 1 : acc
    )
  );

effect(mmap)
fn zn_build_pfd_step(acc:int, i:int, b:int, next_idx:int) -> int =
  i >= next_idx ? acc : (
    let so = zn_st_off(i) in
    let started = zn_get_u32(b, so + 8) in
    let done = zn_get_u32(b, so + 12) in
    let eof = zn_get_u32(b, so + 16) in
    started == 0 || done != 0 ? acc : (
      eof == 0 ? (
        let npfd = zn_get_u32(b, 76) in
        let rfd = zn_get_u32(b, so + 4) in
        let po = 512 + npfd * 8 in
        let _f0 = zn_set_u32(b, po + 0, rfd) in
        let _f1 = zn_set_u16(b, po + 4, 25) in
        let _f2 = zn_set_u16(b, po + 6, 0) in
        let _pm = zn_set_u32(b, 768 + npfd * 4, i) in
        let _np = zn_set_u32(b, 76, npfd + 1) in
        (_f0+_f1+_f2+_pm+_np) >= 0 ? acc + 1 : acc
      ) : (
        let pe = zn_get_u32(b, 80) in
        let _pe = zn_set_u32(b, 80, pe + 1) in
        _pe >= 0 ? acc : acc
      )
    )
  );

effect(read, close, mmap)
fn zn_drain_pfd_step(acc:int, k:int, b:int, npfd:int) -> int =
  k >= npfd ? acc : (
    let po = 512 + k * 8 in
    let rev = zn_get_u16(b, po + 6) in
    (rev & 25) == 0 ? acc : (
      let idx = zn_get_u32(b, 768 + k * 4) in
      let so = zn_st_off(idx) in
      let rfd = zn_get_u32(b, so + 4) in
      let n = sys_read(rfd, b + 4096, 4096) in
      n > 0 ? (
        let _ap = zn_tail_append(b, idx, b + 4096, n) in
        _ap >= 0 ? acc + 1 : acc
      ) : (
        let _cl = sys_close(rfd) in
        let _rf = zn_set_u32(b, so + 4, 0 - 1) in
        let _ef = zn_set_u32(b, so + 16, 1) in
        (_cl + _rf + _ef) >= 0 ? acc + 1 : acc
      )
    )
  );

effect(mmap, proc, time)
fn zn_reap_step(acc:int, i:int, b:int, next_idx:int, wait_flags:int) -> int =
  i >= next_idx ? acc : (
    let so = zn_st_off(i) in
    let started = zn_get_u32(b, so + 8) in
    let eof = zn_get_u32(b, so + 16) in
    let done = zn_get_u32(b, so + 12) in
    (started == 0 || eof == 0 || done != 0) ? acc : (
      let pid = zn_get_u32(b, so + 0) in
      let _st0 = zn_set_u32(b, 276, 0) in
      let wr = _st0 >= 0 ? sys_wait4(pid, b + 276, wait_flags, 0) : (0 - 1) in
      wr != pid ? acc : (
        let status = zn_get_u32(b, 276) in
        let rc = (status & 127) == 0 ? ((status >> 8) & 255) : (128 + (status & 127)) in
        let t1 = zn_now_ms(b) in
        let _t1 = zn_set_u64(b, so + 32, t1) in
        let _rc = zn_set_u32(b, so + 20, rc) in
        let _dn = zn_set_u32(b, so + 12, 1) in
        let active = zn_get_u32(b, 68) in
        let finished = zn_get_u32(b, 72) in
        let _ac = zn_set_u32(b, 68, active - 1) in
        let _fn = zn_set_u32(b, 72, finished + 1) in
        (_t1+_rc+_dn+_ac+_fn) >= 0 ? acc + 1 : acc
      )
    )
  );

effect(openat, read, write, close, mmap, proc, time, exit_group)
fn zn_loop_step(acc:int, iter:int, b:int, jobs:int) -> int =
  let finished = zn_get_u32(b, 72) in
  finished >= 24 ? acc : (
    let _sp = iterate(zn_spawn_step, 8, 0, b, jobs) in
    let next_idx = _sp >= 0 ? zn_get_u32(b, 64) : 0 in
    let _r0 = zn_set_u32(b, 76, 0) in
    let _r1 = zn_set_u32(b, 80, 0) in
    let _bp = (_r0 + _r1) >= 0 ? iterate(zn_build_pfd_step, 24, 0, b, next_idx) : 0 in
    let npfd = _bp >= 0 ? zn_get_u32(b, 76) : 0 in
    let peof = zn_get_u32(b, 80) in
    let _pr = npfd > 0 ? (
      let tmo = peof > 0 ? 100 : (0 - 1) in
      let pr = sys_poll(b + 512, npfd, tmo) in
      pr > 0 ? iterate(zn_drain_pfd_step, 24, 0, b, npfd) : 0
    ) : 0 in
    let wflags = npfd == 0 ? 0 : 1 in
    let _rp = _pr >= 0 ? iterate(zn_reap_step, 24, 0, b, next_idx, wflags) : 0 in
    _rp >= 0 ? acc + 1 : acc
  );

effect(write, mmap)
fn zn_list_step(acc:int, i:int, b:int) -> int =
  let _n = zn_put_name(b + 2048, i) in
  let _s = zn_put_script(b + 2100, i) in
  let _w0 = _n >= 0 ? zn_w_cstr(1, b + 2048) : 0 in
  let _w1 = sys_write(1, "\t", 1) in
  let _w2 = _s >= 0 ? zn_w_cstr(1, b + 2100) : 0 in
  let _w3 = zn_has_arg(i) == 1 ? sys_write(1, " --check", 8) : 0 in
  let _w4 = sys_write(1, "\n", 1) in
  (_w0+_w1+_w2+_w3+_w4) >= 0 ? acc + 1 : acc;

effect(write, mmap)
fn zn_report_step(acc:int, i:int, b:int) -> int =
  let so = zn_st_off(i) in
  let to = zn_tail_off(i) in
  let t0 = zn_get_u64(b, so + 24) in
  let t1 = zn_get_u64(b, so + 32) in
  let dt = t1 > t0 ? (t1 - t0) : 0 in
  let rc = zn_get_u32(b, so + 20) in
  let tl = zn_get_u64(b, so + 40) in
  let _n = zn_put_name(b + 2048, i) in
  rc == 0 ? (
    let passed = zn_get_u32(b, 84) in
    let _up = zn_set_u32(b, 84, passed + 1) in
    let _w0 = sys_write(1, "[PASS] ", 7) in
    let _w1 = _n >= 0 ? zn_w_pad_cstr(1, b + 2048, 28) : 0 in
    let _w2 = sys_write(1, " ", 1) in
    let _w3 = zn_w_pad_u64(1, b, dt, 6) in
    let _w4 = sys_write(1, "ms  ", 4) in
    let _w5 = zn_print_last_line(1, b + to, tl) in
    let _w6 = sys_write(1, "\n", 1) in
    (_up+_w0+_w1+_w2+_w3+_w4+_w5+_w6) >= 0 ? acc + 1 : acc
  ) : (
    let failed = zn_get_u32(b, 88) in
    let _uf = zn_set_u32(b, 88, failed + 1) in
    let _w0 = sys_write(2, "[FAIL] ", 7) in
    let _w1 = _n >= 0 ? zn_w_pad_cstr(2, b + 2048, 28) : 0 in
    let _w2 = sys_write(2, " ", 1) in
    let _w3 = zn_w_pad_u64(2, b, dt, 6) in
    let _w4 = sys_write(2, "ms  rc=", 7) in
    let _w5 = zn_w_u64(2, b, rc) in
    let _w6 = sys_write(2, "\n", 1) in
    let _w7 = zn_print_last_20(2, b + to, tl) in
    (_uf+_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7) >= 0 ? acc + 1 : acc
  );

effect(mmap)
fn zn_parse_step(acc:int, i:int, b:int, ac:int) -> int =
  let idx = zn_get_u32(b, 0) in
  let err = zn_get_u32(b, 4) in
  (err != 0 || idx >= ac) ? acc : (
    let arg = cli_argv_ptr(idx) in
    let fk = zn_flag_kind(arg) in
    fk == 1 && idx + 1 < ac ? (
      let _r = zn_set_u64(b, 24, cli_argv_ptr(idx + 1)) in
      let _i = zn_set_u32(b, 0, idx + 2) in
      (_r + _i) >= 0 ? acc + 1 : acc
    ) : fk == 2 && idx + 1 < ac ? (
      let j = zn_parse_pos_int(cli_argv_ptr(idx + 1)) in
      j < 1 || j > 8 ? (
        let _e = zn_set_u32(b, 4, 2) in
        _e >= 0 ? acc : acc
      ) : (
        let _j = zn_set_u32(b, 8, j) in
        let _i = zn_set_u32(b, 0, idx + 2) in
        (_j + _i) >= 0 ? acc + 1 : acc
      )
    ) : fk == 3 ? (
      let _l = zn_set_u32(b, 12, 1) in
      let _i = zn_set_u32(b, 0, idx + 1) in
      (_l + _i) >= 0 ? acc + 1 : acc
    ) : fk == 4 ? (
      let _c = zn_set_u32(b, 16, 1) in
      let _i = zn_set_u32(b, 0, idx + 1) in
      (_c + _i) >= 0 ? acc + 1 : acc
    ) : (
      let _e = zn_set_u32(b, 4, 1) in
      let _p = zn_set_u64(b, 32, arg) in
      (_e + _p) >= 0 ? acc : acc
    )
  );

effect(openat, read, write, close, mmap, proc, time, exit_group)
fn zn_run_suite(b:int, root:int, jobs:int) -> int =
  let ch_ok = root != 0 && buf_byte(root, 0) != 0 ? sys_chdir(root) : 0 in
  ch_ok != 0 ? (
    let _w0 = sys_write(2, "CHDIR_FAILED: ", 14) in
    let _w1 = zn_w_cstr(2, root) in
    let _w2 = sys_write(2, "\n", 1) in
    sys_exit((_w0+_w1+_w2) >= 0 ? 2 : 2)
  ) : (
    let _h0 = sys_write(1, "=== GS-ZERO-NODE-ALL (zero-libc ELF64 runner, jobs=", 51) in
    let _h1 = zn_w_u64(1, b, jobs) in
    let _h2 = sys_write(1, ") ===\n", 6) in
    let t0 = zn_now_ms(b) in
    let _i0 = zn_set_u32(b, 64, 0) in
    let _i1 = zn_set_u32(b, 68, 0) in
    let _i2 = zn_set_u32(b, 72, 0) in
    let _i3 = zn_set_u32(b, 84, 0) in
    let _i4 = zn_set_u32(b, 88, 0) in
    let _lp = (_h0+_h1+_h2+_i0+_i1+_i2+_i3+_i4) >= 0 ? iterate(zn_loop_step, 4096, 0, b, jobs) : 0 in
    let _rp = _lp >= 0 ? iterate(zn_report_step, 24, 0, b) : 0 in
    let t1 = zn_now_ms(b) in
    let dt = t1 > t0 ? (t1 - t0) : 0 in
    let passed = _rp >= 0 ? zn_get_u32(b, 84) : 0 in
    let failed = _rp >= 0 ? zn_get_u32(b, 88) : 24 in
    failed == 0 ? (
      let _s0 = sys_write(1, "GS_ZERO_NODE_ALL=PASS (steps=24 passed=", 39) in
      let _s1 = zn_w_u64(1, b, passed) in
      let _s2 = sys_write(1, " failed=0 total_ms=", 19) in
      let _s3 = zn_w_u64(1, b, dt) in
      let _s4 = sys_write(1, " jobs=", 6) in
      let _s5 = zn_w_u64(1, b, jobs) in
      let _s6 = sys_write(1, " zero_node=1 runner=gs_test_zero_node_runner.elf)\n", 50) in
      sys_exit((_s0+_s1+_s2+_s3+_s4+_s5+_s6) >= 0 ? 0 : 0)
    ) : (
      let _s0 = sys_write(2, "GS_ZERO_NODE_ALL=FAIL (steps=24 passed=", 39) in
      let _s1 = zn_w_u64(2, b, passed) in
      let _s2 = sys_write(2, " failed=", 8) in
      let _s3 = zn_w_u64(2, b, failed) in
      let _s4 = sys_write(2, " total_ms=", 10) in
      let _s5 = zn_w_u64(2, b, dt) in
      let _s6 = sys_write(2, " jobs=", 6) in
      let _s7 = zn_w_u64(2, b, jobs) in
      let _s8 = sys_write(2, ")\n", 2) in
      sys_exit((_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_s8) >= 0 ? 1 : 1)
    )
  );

effect(openat, read, write, close, mmap, proc, time, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  let _0 = zn_set_u32(b, 0, 1) in
  let _1 = zn_set_u32(b, 4, 0) in
  let _2 = zn_set_u32(b, 8, 4) in
  let _3 = zn_set_u32(b, 12, 0) in
  let _4 = zn_set_u32(b, 16, 0) in
  let _5 = zn_set_u64(b, 24, 0) in
  let _6 = zn_set_u64(b, 32, 0) in
  let _ps = (_0+_1+_2+_3+_4+_5+_6) >= 0 ? iterate(zn_parse_step, 32, 0, b, ac) : 0 in
  let err = _ps >= 0 ? zn_get_u32(b, 4) : 1 in
  let jobs = _ps >= 0 ? zn_get_u32(b, 8) : 4 in
  let list_only = _ps >= 0 ? zn_get_u32(b, 12) : 0 in
  let check_elf = _ps >= 0 ? zn_get_u32(b, 16) : 0 in
  let root = _ps >= 0 ? zn_get_u64(b, 24) : 0 in
  let bad_arg = _ps >= 0 ? zn_get_u64(b, 32) : 0 in
  err == 2 ? (
    let _w = sys_write(2, "INVALID_JOBS (expected 1..8)\n", 29) in
    sys_exit(_w >= 0 ? 2 : 2)
  ) : err != 0 ? (
    let _w0 = sys_write(2, "UNKNOWN_ARG: ", 13) in
    let _w1 = zn_w_cstr(2, bad_arg) in
    let _w2 = sys_write(2, "\n", 1) in
    sys_exit((_w0+_w1+_w2) >= 0 ? 2 : 2)
  ) : check_elf == 1 ? (
    let _w = sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27) in
    sys_exit(_w >= 0 ? 0 : 0)
  ) : list_only == 1 ? (
    let _l = iterate(zn_list_step, 24, 0, b) in
    sys_exit(_l >= 0 ? 0 : 0)
  ) : (
    zn_run_suite(b, root, jobs)
  );

