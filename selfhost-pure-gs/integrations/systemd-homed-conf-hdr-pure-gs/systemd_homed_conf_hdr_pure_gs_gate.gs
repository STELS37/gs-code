// Pure-GS Zero-Libc systemd homed.conf(5) INI validator
// MAGIC = 0x484F4D44 ("HOMD" = 1213156676)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn sb(s:ints, k:int) -> int = rd(s, 2304 + k);
fn kb(s:ints, k:int) -> int = rd(s, 2048 + k);
fn vb(s:ints, k:int) -> int = rd(s, 2176 + k);

fn fail(s:ints, code:int) -> ints =
  rd(s, 1024) != 0 ? s : wr(s, 1024, code);

// Section matching: "Home" (len 4)
fn is_sec_home(s:ints, l:int) -> int =
  (l == 4 && sb(s, 0) == 72 && sb(s, 1) == 111 && sb(s, 2) == 109 && sb(s, 3) == 101) ? 1 : 0;

// Key matching: "DefaultStorage" (len 14)
fn is_key_storage(s:ints, l:int) -> int =
  (l == 14
    && kb(s, 0) == 68 && kb(s, 1) == 101 && kb(s, 2) == 102 && kb(s, 3) == 97
    && kb(s, 4) == 117 && kb(s, 5) == 108 && kb(s, 6) == 116 && kb(s, 7) == 83
    && kb(s, 8) == 116 && kb(s, 9) == 111 && kb(s, 10) == 114 && kb(s, 11) == 97
    && kb(s, 12) == 103 && kb(s, 13) == 101) ? 1 : 0;

// Key matching: "DefaultFileSystemType" (len 21)
fn is_key_fstype(s:ints, l:int) -> int =
  (l == 21
    && kb(s, 0) == 68 && kb(s, 1) == 101 && kb(s, 2) == 102 && kb(s, 3) == 97
    && kb(s, 4) == 117 && kb(s, 5) == 108 && kb(s, 6) == 116 && kb(s, 7) == 70
    && kb(s, 8) == 105 && kb(s, 9) == 108 && kb(s, 10) == 101 && kb(s, 11) == 83
    && kb(s, 12) == 121 && kb(s, 13) == 115 && kb(s, 14) == 116 && kb(s, 15) == 101
    && kb(s, 16) == 109 && kb(s, 17) == 84 && kb(s, 18) == 121 && kb(s, 19) == 112
    && kb(s, 20) == 101) ? 1 : 0;

// DefaultStorage enum: luks | subvolume | directory | fscrypt | cifs
fn is_val_luks(s:ints, l:int) -> int =
  (l == 4 && vb(s, 0) == 108 && vb(s, 1) == 117 && vb(s, 2) == 107 && vb(s, 3) == 115) ? 1 : 0;

fn is_val_subvolume(s:ints, l:int) -> int =
  (l == 9 && vb(s, 0) == 115 && vb(s, 1) == 117 && vb(s, 2) == 98 && vb(s, 3) == 118
    && vb(s, 4) == 111 && vb(s, 5) == 108 && vb(s, 6) == 117 && vb(s, 7) == 109
    && vb(s, 8) == 101) ? 1 : 0;

fn is_val_directory(s:ints, l:int) -> int =
  (l == 9 && vb(s, 0) == 100 && vb(s, 1) == 105 && vb(s, 2) == 114 && vb(s, 3) == 101
    && vb(s, 4) == 99 && vb(s, 5) == 116 && vb(s, 6) == 111 && vb(s, 7) == 114
    && vb(s, 8) == 121) ? 1 : 0;

fn is_val_fscrypt(s:ints, l:int) -> int =
  (l == 7 && vb(s, 0) == 102 && vb(s, 1) == 115 && vb(s, 2) == 99 && vb(s, 3) == 114
    && vb(s, 4) == 121 && vb(s, 5) == 112 && vb(s, 6) == 116) ? 1 : 0;

fn is_val_cifs(s:ints, l:int) -> int =
  (l == 4 && vb(s, 0) == 99 && vb(s, 1) == 105 && vb(s, 2) == 102 && vb(s, 3) == 115) ? 1 : 0;

fn is_valid_storage(s:ints, l:int) -> int =
  (is_val_luks(s, l) == 1 || is_val_subvolume(s, l) == 1 || is_val_directory(s, l) == 1
    || is_val_fscrypt(s, l) == 1 || is_val_cifs(s, l) == 1) ? 1 : 0;

// DefaultFileSystemType enum: ext4 | btrfs | xfs
fn is_val_ext4(s:ints, l:int) -> int =
  (l == 4 && vb(s, 0) == 101 && vb(s, 1) == 120 && vb(s, 2) == 116 && vb(s, 3) == 52) ? 1 : 0;

fn is_val_btrfs(s:ints, l:int) -> int =
  (l == 5 && vb(s, 0) == 98 && vb(s, 1) == 116 && vb(s, 2) == 114 && vb(s, 3) == 102 && vb(s, 4) == 115) ? 1 : 0;

fn is_val_xfs(s:ints, l:int) -> int =
  (l == 3 && vb(s, 0) == 120 && vb(s, 1) == 102 && vb(s, 2) == 115) ? 1 : 0;

fn is_valid_fstype(s:ints, l:int) -> int =
  (is_val_ext4(s, l) == 1 || is_val_btrfs(s, l) == 1 || is_val_xfs(s, l) == 1) ? 1 : 0;

// Check key-value pair currently in key_buf[0..key_trim_len) and val_buf[0..val_trim_len)
fn check_kv(s:ints) -> ints =
  let in_home = rd(s, 1027) in
  let kl = rd(s, 1032) in
  let vl = rd(s, 1034) in
  in_home != 1 ? fail(s, 10) :
    (kl <= 0 ? fail(s, 11) :
      (vl <= 0 ? fail(s, 12) :
        (is_key_storage(s, kl) == 1 ?
          (rd(s, 1028) == 1 ? fail(s, 13) :
            (is_valid_storage(s, vl) == 1 ? wr(s, 1028, 1) : fail(s, 14))) :
          (is_key_fstype(s, kl) == 1 ?
            (rd(s, 1029) == 1 ? fail(s, 15) :
              (is_valid_fstype(s, vl) == 1 ? wr(s, 1029, 1) : fail(s, 16))) :
            fail(s, 17)))));

// Finalize current line on LF or EOF
fn finish_line(s:ints) -> ints =
  let mode = rd(s, 1025) in
  let s1 = mode == 2 ? fail(s, 20) :
    (mode == 4 ? fail(s, 30) :
      (mode == 5 ? fail(s, 12) :
        (mode == 6 ? check_kv(s) : s))) in
  wr(s1, 1025, 0);

// Handle section close ']'
fn close_section(s:ints) -> ints =
  let sl = rd(s, 1030) in
  sl <= 0 ? fail(s, 21) :
    (is_sec_home(s, sl) == 1 ?
      let s1 = wr(s, 1026, 1) in
      let s2 = wr(s1, 1027, 1) in
      wr(s2, 1025, 3) :
      fail(s, 22));

// Single-byte state machine transition
// mode: 0=line_start, 1=comment, 2=in_section, 3=after_section, 4=in_key, 5=after_eq_ws, 6=in_val
fn step_char(s:ints, c:int) -> ints =
  let mode = rd(s, 1025) in
  mode == 1 ? s :
  mode == 0 ?
    (is_ws(c) == 1 ? s :
      (c == 35 || c == 59) ? wr(s, 1025, 1) :
        (c == 91 ?
          let s1 = wr(s, 1030, 0) in
          wr(s1, 1025, 2) :
          (c == 61 ? fail(s, 11) :
            let s1 = wr(s, 2048, c) in
            let s2 = wr(s1, 1031, 1) in
            let s3 = wr(s2, 1032, 1) in
            wr(s3, 1025, 4)))) :
  mode == 2 ?
    (c == 93 ? close_section(s) :
      let sl = rd(s, 1030) in
      sl >= 64 ? fail(s, 23) :
        let s1 = wr(s, 2304 + sl, c) in
        wr(s1, 1030, sl + 1)) :
  mode == 3 ?
    (is_ws(c) == 1 ? s : fail(s, 24)) :
  mode == 4 ?
    (c == 61 ?
      let s1 = wr(s, 1033, 0) in
      let s2 = wr(s1, 1034, 0) in
      wr(s2, 1025, 5) :
      let kl = rd(s, 1031) in
      kl >= 64 ? fail(s, 31) :
        let s1 = wr(s, 2048 + kl, c) in
        let s2 = wr(s1, 1031, kl + 1) in
        is_ws(c) == 1 ? s2 : wr(s2, 1032, kl + 1)) :
  mode == 5 ?
    (is_ws(c) == 1 ? s :
      let s1 = wr(s, 2176, c) in
      let s2 = wr(s1, 1033, 1) in
      let s3 = wr(s2, 1034, 1) in
      wr(s3, 1025, 6)) :
  mode == 6 ?
    let vl = rd(s, 1033) in
    vl >= 64 ? fail(s, 32) :
      let s1 = wr(s, 2176 + vl, c) in
      let s2 = wr(s1, 1033, vl + 1) in
      is_ws(c) == 1 ? s2 : wr(s2, 1034, vl + 1) :
  s;

// Flat iterate callback over [0..n]
fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
    i == n ?
      let s1 = finish_line(s) in
      (rd(s1, 1024) == 0 && rd(s1, 1026) == 0) ? fail(s1, 40) : s1 :
    let c = rd(s, i) in
    is_bad_ctrl(c) == 1 ? fail(s, 2) :
      (c == 13 ?
        let next = (i + 1 < n) ? rd(s, i + 1) : 0 in
        next == 10 ? s : fail(s, 3) :
        (c == 10 ? finish_line(s) : step_char(s, c)));

// Clear state slots 1024..1039
fn clear_state_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1024 + i, 0);

// Run validator on input[0..n) -> returns 1 if valid, 0 if invalid
fn validate(s:ints, n:int) -> ints =
  let s1 = iterate(clear_state_cb, 16, s, 0) in
  (n <= 0 || n > 512) ? wr(s1, 1024, 1) :
    iterate(scan_cb, n + 1, s1, n);

fn eval_case(s:ints, idx:int, n:int, expect_ok:int) -> ints =
  let r = validate(s, n) in
  let err = rd(r, 1024) in
  let ok = err == 0 ? 1 : 0 in
  let hit = ok == expect_ok ? 1 : 0 in
  let p = rd(r, 7937) in
  let r1 = wr(r, 7937, p + hit) in
  wr(r1, 7944 + idx, hit);

// Clear input[0..127]
fn clear_in_cb(s:ints, i:int, arg:int) -> ints = wr(s, i, 0);
fn clear_all(s:ints) -> ints = iterate(clear_in_cb, 128, s, 0);

// Byte writers for concise test construction
fn p1(s:ints, o:int, a:int) -> ints = wr(s, o, a);
fn p2(s:ints, o:int, a:int, b:int) -> ints = wr(wr(s, o, a), o + 1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = wr(p2(s, o, a, b), o + 2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = wr(p3(s, o, a, b, c), o + 3, d);
fn p5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = wr(p4(s, o, a, b, c, d), o + 4, e);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = wr(p5(s, o, a, b, c, d, e), o + 5, f);
fn p7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = wr(p6(s, o, a, b, c, d, e, f), o + 6, g);

// Common string emitters
// "[Home]\n" (len 7)
fn put_home_lf(s:ints, o:int) -> ints = p7(s, o, 91, 72, 111, 109, 101, 93, 10);
// "[Home]\r\n" (len 8)
fn put_home_crlf(s:ints, o:int) -> ints = p1(p7(s, o, 91, 72, 111, 109, 101, 93, 13), o + 7, 10);
// "DefaultStorage=" (len 15)
fn put_k_st(s:ints, o:int) -> ints =
  let s1 = p7(s, o, 68, 101, 102, 97, 117, 108, 116) in
  let s2 = p7(s1, o + 7, 83, 116, 111, 114, 97, 103, 101) in
  p1(s2, o + 14, 61);
// "DefaultFileSystemType=" (len 22)
fn put_k_fs(s:ints, o:int) -> ints =
  let s1 = p7(s, o, 68, 101, 102, 97, 117, 108, 116) in
  let s2 = p7(s1, o + 7, 70, 105, 108, 101, 83, 121, 115) in
  let s3 = p7(s2, o + 14, 116, 101, 109, 84, 121, 112, 101) in
  p1(s3, o + 21, 61);
// "luks\n" (5)
fn put_luks_lf(s:ints, o:int) -> ints = p5(s, o, 108, 117, 107, 115, 10);
// "luks\r\n" (6)
fn put_luks_crlf(s:ints, o:int) -> ints = p6(s, o, 108, 117, 107, 115, 13, 10);
// "subvolume\n" (10)
fn put_subvol_lf(s:ints, o:int) -> ints = p3(p7(s, o, 115, 117, 98, 118, 111, 108, 117), o + 7, 109, 101, 10);
// "directory\n" (10)
fn put_dir_lf(s:ints, o:int) -> ints = p3(p7(s, o, 100, 105, 114, 101, 99, 116, 111), o + 7, 114, 121, 10);
// "fscrypt\n" (8)
fn put_fscrypt_lf(s:ints, o:int) -> ints = p1(p7(s, o, 102, 115, 99, 114, 121, 112, 116), o + 7, 10);
// "cifs\n" (5)
fn put_cifs_lf(s:ints, o:int) -> ints = p5(s, o, 99, 105, 102, 115, 10);
// "ext4\n" (5)
fn put_ext4_lf(s:ints, o:int) -> ints = p5(s, o, 101, 120, 116, 52, 10);
// "ext4\r\n" (6)
fn put_ext4_crlf(s:ints, o:int) -> ints = p6(s, o, 101, 120, 116, 52, 13, 10);
// "btrfs\n" (6)
fn put_btrfs_lf(s:ints, o:int) -> ints = p6(s, o, 98, 116, 114, 102, 115, 10);
// "xfs\n" (4)
fn put_xfs_lf(s:ints, o:int) -> ints = p4(s, o, 120, 102, 115, 10);

// === 22 VALID CASES (0..21) ===

// 01: [Home]\nDefaultStorage=luks\n (27)
fn t01(s:ints) -> ints =
  eval_case(put_luks_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 0, 27, 1);

// 02: [Home]\nDefaultStorage=subvolume\n (32)
fn t02(s:ints) -> ints =
  eval_case(put_subvol_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 1, 32, 1);

// 03: [Home]\nDefaultStorage=directory\n (32)
fn t03(s:ints) -> ints =
  eval_case(put_dir_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 2, 32, 1);

// 04: [Home]\nDefaultStorage=fscrypt\n (30)
fn t04(s:ints) -> ints =
  eval_case(put_fscrypt_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 3, 30, 1);

// 05: [Home]\nDefaultStorage=cifs\n (27)
fn t05(s:ints) -> ints =
  eval_case(put_cifs_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 4, 27, 1);

// 06: [Home]\nDefaultFileSystemType=ext4\n (34)
fn t06(s:ints) -> ints =
  eval_case(put_ext4_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29), 5, 34, 1);

// 07: [Home]\nDefaultFileSystemType=btrfs\n (35)
fn t07(s:ints) -> ints =
  eval_case(put_btrfs_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29), 6, 35, 1);

// 08: [Home]\nDefaultFileSystemType=xfs\n (33)
fn t08(s:ints) -> ints =
  eval_case(put_xfs_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29), 7, 33, 1);

// 09: luks + ext4 (54)
fn t09(s:ints) -> ints =
  let s1 = put_luks_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22) in
  eval_case(put_ext4_lf(put_k_fs(s1, 27), 49), 8, 54, 1);

// 10: subvolume + btrfs (60)
fn t10(s:ints) -> ints =
  let s1 = put_subvol_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22) in
  eval_case(put_btrfs_lf(put_k_fs(s1, 32), 54), 9, 60, 1);

// 11: directory + xfs (58)
fn t11(s:ints) -> ints =
  let s1 = put_dir_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22) in
  eval_case(put_xfs_lf(put_k_fs(s1, 32), 54), 10, 58, 1);

// 12: reversed order: ext4 + fscrypt (57)
fn t12(s:ints) -> ints =
  let s1 = put_ext4_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29) in
  eval_case(put_fscrypt_lf(put_k_st(s1, 34), 49), 11, 57, 1);

// 13: [Home]\n (empty section, 7)
fn t13(s:ints) -> ints =
  eval_case(put_home_lf(clear_all(s), 0), 12, 7, 1);

// 14: # c\n[Home]\nDefaultStorage=luks\n (31)
fn t14(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 32, 99, 10) in
  eval_case(put_luks_lf(put_k_st(put_home_lf(s1, 4), 11), 26), 13, 31, 1);

// 15: ; c\n[Home]\nDefaultFileSystemType=xfs\n (37)
fn t15(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 59, 32, 99, 10) in
  eval_case(put_xfs_lf(put_k_fs(put_home_lf(s1, 4), 11), 33), 14, 37, 1);

// 16: \n  \t \n[Home]\n\nDefaultStorage=cifs\n\n (34)
fn t16(s:ints) -> ints =
  let s1 = p5(clear_all(s), 0, 10, 32, 9, 32, 10) in
  let s2 = put_home_lf(s1, 5) in
  let s3 = p1(s2, 12, 10) in
  let s4 = put_cifs_lf(put_k_st(s3, 13), 28) in
  eval_case(p1(s4, 33, 10), 15, 34, 1);

// 17: CRLF: [Home]\r\nDefaultStorage=luks\r\nDefaultFileSystemType=ext4\r\n (57)
fn t17(s:ints) -> ints =
  let s1 = put_luks_crlf(put_k_st(put_home_crlf(clear_all(s), 0), 8), 23) in
  eval_case(put_ext4_crlf(put_k_fs(s1, 29), 51), 16, 57, 1);

// 18: spaces around '=' and trailing ws: [Home]\nDefaultStorage = luks \n (30)
fn t18(s:ints) -> ints =
  let s1 = put_home_lf(clear_all(s), 0) in
  let s2 = p7(s1, 7, 68, 101, 102, 97, 117, 108, 116) in
  let s3 = p7(s2, 14, 83, 116, 111, 114, 97, 103, 101) in
  let s4 = p3(s3, 21, 32, 61, 32) in
  eval_case(p6(s4, 24, 108, 117, 107, 115, 32, 10), 17, 30, 1);

// 19: leading/trailing ws & tabs: "  [Home]  \n\tDefaultFileSystemType\t=\tbtrfs\t\n" (43)
fn t19(s:ints) -> ints =
  let s1 = p2(clear_all(s), 0, 32, 32) in
  let s2 = p6(s1, 2, 91, 72, 111, 109, 101, 93) in
  let s3 = p4(s2, 8, 32, 32, 10, 9) in
  let s4 = p7(s3, 12, 68, 101, 102, 97, 117, 108, 116) in
  let s5 = p7(s4, 19, 70, 105, 108, 101, 83, 121, 115) in
  let s6 = p7(s5, 26, 116, 101, 109, 84, 121, 112, 101) in
  let s7 = p3(s6, 33, 9, 61, 9) in
  eval_case(p7(s7, 36, 98, 116, 114, 102, 115, 9, 10), 18, 43, 1);

// 20: multiple comments + both keys (64)
fn t20(s:ints) -> ints =
  let s1 = p3(clear_all(s), 0, 35, 97, 10) in
  let s2 = p3(s1, 3, 59, 98, 10) in
  let s3 = put_home_lf(s2, 6) in
  let s4 = p2(s3, 13, 35, 10) in
  let s5 = put_luks_lf(put_k_st(s4, 15), 30) in
  let s6 = p2(s5, 35, 59, 10) in
  eval_case(put_ext4_lf(put_k_fs(s6, 37), 59), 19, 64, 1);

// 21: no trailing newline: [Home]\nDefaultStorage=luks (26)
fn t21(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p4(s1, 22, 108, 117, 107, 115), 20, 26, 1);

// 22: CRLF with comment: [Home]\r\n# c\r\nDefaultStorage=fscrypt\r\n (37)
fn t22(s:ints) -> ints =
  let s1 = put_home_crlf(clear_all(s), 0) in
  let s2 = p5(s1, 8, 35, 32, 99, 13, 10) in
  let s3 = put_k_st(s2, 13) in
  let s4 = p7(s3, 28, 102, 115, 99, 114, 121, 112, 116) in
  eval_case(p2(s4, 35, 13, 10), 21, 37, 1);

// === 22 INVALID CASES (22..43) ===

// 23: empty input (len=0)
fn t23(s:ints) -> ints = eval_case(clear_all(s), 22, 0, 0);

// 24: # c\n (missing [Home], 4)
fn t24(s:ints) -> ints = eval_case(p4(clear_all(s), 0, 35, 32, 99, 10), 23, 4, 0);

// 25: key before section: DefaultStorage=luks\n (20)
fn t25(s:ints) -> ints =
  eval_case(put_luks_lf(put_k_st(clear_all(s), 0), 15), 24, 20, 0);

// 26: unknown section: [Other]\nDefaultStorage=luks\n (28)
fn t26(s:ints) -> ints =
  let s1 = p1(p7(clear_all(s), 0, 91, 79, 116, 104, 101, 114, 93), 7, 10) in
  eval_case(put_luks_lf(put_k_st(s1, 8), 23), 25, 28, 0);

// 27: unclosed section: [Home (5)
fn t27(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 91, 72, 111, 109, 101), 26, 5, 0);

// 28: empty section: []\n (3)
fn t28(s:ints) -> ints = eval_case(p3(clear_all(s), 0, 91, 93, 10), 27, 3, 0);

// 29: trailing garbage after ']': [Home] x\n (9)
fn t29(s:ints) -> ints =
  let s1 = p6(clear_all(s), 0, 91, 72, 111, 109, 101, 93) in
  eval_case(p3(s1, 6, 32, 120, 10), 28, 9, 0);

// 30: unknown key: [Home]\nFoo=bar\n (15)
fn t30(s:ints) -> ints =
  let s1 = put_home_lf(clear_all(s), 0) in
  let s2 = p4(s1, 7, 70, 111, 111, 61) in
  eval_case(p4(s2, 11, 98, 97, 114, 10), 29, 15, 0);

// 31: missing '=': [Home]\nDefaultStorage\n (22)
fn t31(s:ints) -> ints =
  let s1 = put_home_lf(clear_all(s), 0) in
  let s2 = p7(s1, 7, 68, 101, 102, 97, 117, 108, 116) in
  let s3 = p7(s2, 14, 83, 116, 111, 114, 97, 103, 101) in
  eval_case(p1(s3, 21, 10), 30, 22, 0);

// 32: empty value: [Home]\nDefaultStorage=\n (23)
fn t32(s:ints) -> ints =
  eval_case(p1(put_k_st(put_home_lf(clear_all(s), 0), 7), 22, 10), 31, 23, 0);

// 33: empty key: [Home]\n=luks\n (13)
fn t33(s:ints) -> ints =
  let s1 = put_home_lf(clear_all(s), 0) in
  eval_case(put_luks_lf(p1(s1, 7, 61), 8), 32, 13, 0);

// 34: wrong enum: DefaultStorage=ext4\n (27)
fn t34(s:ints) -> ints =
  eval_case(put_ext4_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22), 33, 27, 0);

// 35: invalid storage enum: DefaultStorage=nfs\n (26)
fn t35(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p4(s1, 22, 110, 102, 115, 10), 34, 26, 0);

// 36: invalid fstype enum: DefaultFileSystemType=ntfs\n (34)
fn t36(s:ints) -> ints =
  let s1 = put_k_fs(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p5(s1, 29, 110, 116, 102, 115, 10), 35, 34, 0);

// 37: wrong enum: DefaultFileSystemType=luks\n (34)
fn t37(s:ints) -> ints =
  eval_case(put_luks_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29), 36, 34, 0);

// 38: duplicate DefaultStorage (47)
fn t38(s:ints) -> ints =
  let s1 = put_luks_lf(put_k_st(put_home_lf(clear_all(s), 0), 7), 22) in
  eval_case(put_cifs_lf(put_k_st(s1, 27), 42), 37, 47, 0);

// 39: duplicate DefaultFileSystemType (60)
fn t39(s:ints) -> ints =
  let s1 = put_ext4_lf(put_k_fs(put_home_lf(clear_all(s), 0), 7), 29) in
  eval_case(put_xfs_lf(put_k_fs(s1, 34), 56), 38, 60, 0);

// 40: bare CR: [Home]\nDefaultStorage=luks\rDefaultFileSystemType=ext4\n (54)
fn t40(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  let s2 = p5(s1, 22, 108, 117, 107, 115, 13) in
  eval_case(put_ext4_lf(put_k_fs(s2, 27), 49), 39, 54, 0);

// 41: control byte 0x01: [Home]\nDefaultStorage=lu\x01ks\n (28)
fn t41(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p6(s1, 22, 108, 117, 1, 107, 115, 10), 40, 28, 0);

// 42: DEL byte 0x7f: [Home]\nDefaultStorage=luks\x7f\n (28)
fn t42(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p6(s1, 22, 108, 117, 107, 115, 127, 10), 41, 28, 0);

// 43: case sensitivity mismatch: [Home]\nDefaultStorage=LUKS\n (27)
fn t43(s:ints) -> ints =
  let s1 = put_k_st(put_home_lf(clear_all(s), 0), 7) in
  eval_case(p5(s1, 22, 76, 85, 75, 83, 10), 42, 27, 0);

// 44: oversized input (len = 513)
fn t44(s:ints) -> ints = eval_case(clear_all(s), 43, 513, 0);

fn run_part1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_part2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_part3(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_part4(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1213156676) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
