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
