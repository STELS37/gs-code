// fstab_linux_mount_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Linux /etc/fstab 6-field mount table validator.
// Validates ASCII LF/CRLF /etc/fstab lines, '#' comments, blank lines,
// fs_spec, fs_file (including '..' rejection & duplicate mountpoint check),
// fs_vfstype, fs_mntops, fs_freq (0..1), and fs_passno (0..2).
// Summary ints at s[7936..7943]:
//   (all_ok, passed, total, failed, first_fail, ver, det, magic=0x46535442 "FSTB")

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;

fn is_ctrl_or_nonascii(c:int) -> int =
  ((c < 32) && (c != 9) && (c != 10) && (c != 13)) ? 1
  : (((c == 127) || (c > 127)) ? 1 : 0);

fn is_vfstype_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1
  : (((c >= 48) && (c <= 57)) ? 1
  : (((c == 46) || (c == 95) || (c == 45)) ? 1 : 0));

fn eq_none(s:ints, st:int, fl:int) -> int =
  ((fl == 4) && (rg(s, st) == 110) && (rg(s, st + 1) == 111) && (rg(s, st + 2) == 110) && (rg(s, st + 3) == 101)) ? 1 : 0;

fn eq_swap(s:ints, st:int, fl:int) -> int =
  ((fl == 4) && (rg(s, st) == 115) && (rg(s, st + 1) == 119) && (rg(s, st + 2) == 97) && (rg(s, st + 3) == 112)) ? 1 : 0;

fn eq_proc(s:ints, st:int, fl:int) -> int =
  ((fl == 4) && (rg(s, st) == 112) && (rg(s, st + 1) == 114) && (rg(s, st + 2) == 111) && (rg(s, st + 3) == 99)) ? 1 : 0;

fn eq_tmpfs(s:ints, st:int, fl:int) -> int =
  ((fl == 5) && (rg(s, st) == 116) && (rg(s, st + 1) == 109) && (rg(s, st + 2) == 112) && (rg(s, st + 3) == 102) && (rg(s, st + 4) == 115)) ? 1 : 0;

fn eq_sysfs(s:ints, st:int, fl:int) -> int =
  ((fl == 5) && (rg(s, st) == 115) && (rg(s, st + 1) == 121) && (rg(s, st + 2) == 115) && (rg(s, st + 3) == 102) && (rg(s, st + 4) == 115)) ? 1 : 0;

fn eq_overlay(s:ints, st:int, fl:int) -> int =
  ((fl == 7) && (rg(s, st) == 111) && (rg(s, st + 1) == 118) && (rg(s, st + 2) == 101) && (rg(s, st + 3) == 114) && (rg(s, st + 4) == 108) && (rg(s, st + 5) == 97) && (rg(s, st + 6) == 121)) ? 1 : 0;

fn valid_fs_spec(s:ints, st:int, fl:int) -> int =
  let p_dev = ((fl >= 6) && (rg(s, st) == 47) && (rg(s, st + 1) == 100) && (rg(s, st + 2) == 101) && (rg(s, st + 3) == 118) && (rg(s, st + 4) == 47)) ? 1 : 0 in
  let p_uuid = ((fl >= 6) && (rg(s, st) == 85) && (rg(s, st + 1) == 85) && (rg(s, st + 2) == 73) && (rg(s, st + 3) == 68) && (rg(s, st + 4) == 61)) ? 1 : 0 in
  let p_label = ((fl >= 7) && (rg(s, st) == 76) && (rg(s, st + 1) == 65) && (rg(s, st + 2) == 66) && (rg(s, st + 3) == 69) && (rg(s, st + 4) == 76) && (rg(s, st + 5) == 61)) ? 1 : 0 in
  let p_puuid = ((fl >= 10) && (rg(s, st) == 80) && (rg(s, st + 1) == 65) && (rg(s, st + 2) == 82) && (rg(s, st + 3) == 84) && (rg(s, st + 4) == 85) && (rg(s, st + 5) == 85) && (rg(s, st + 6) == 73) && (rg(s, st + 7) == 68) && (rg(s, st + 8) == 61)) ? 1 : 0 in
  ((p_dev == 1) || (p_uuid == 1) || (p_label == 1) || (p_puuid == 1) || (eq_tmpfs(s, st, fl) == 1) || (eq_proc(s, st, fl) == 1) || (eq_sysfs(s, st, fl) == 1) || (eq_overlay(s, st, fl) == 1) || (eq_none(s, st, fl) == 1)) ? 1 : 0;

fn mp_match(s:ints, slot:int, mc:int, h1:int, h2:int, fl:int) -> int =
  ((mc > slot) && (rg(s, 1200 + slot) == h1) && (rg(s, 1216 + slot) == h2) && (rg(s, 1232 + slot) == fl)) ? 1 : 0;

fn mp_is_dup(s:ints, mc:int, h1:int, h2:int, fl:int) -> int =
  ((mp_match(s, 0, mc, h1, h2, fl) == 1) || (mp_match(s, 1, mc, h1, h2, fl) == 1) || (mp_match(s, 2, mc, h1, h2, fl) == 1) || (mp_match(s, 3, mc, h1, h2, fl) == 1) || (mp_match(s, 4, mc, h1, h2, fl) == 1) || (mp_match(s, 5, mc, h1, h2, fl) == 1) || (mp_match(s, 6, mc, h1, h2, fl) == 1) || (mp_match(s, 7, mc, h1, h2, fl) == 1)) ? 1 : 0;

fn field_err(s:ints, i:int, cl:int, nf:int, fst:int) -> int =
  let fl = i - fst in
  let c0 = rg(s, fst) in
  let mc = rg(s, 1030) in
  let h1 = rg(s, 1032) in
  let h2 = rg(s, 1033) in
  let bad_vfs = rg(s, 1034) in
  let bad_opt = rg(s, 1035) in
  let prev_com = rg(s, 1036) in
  let bad_dd = rg(s, 1037) in
  let prev1 = rg(s, 1038) in
  let prev2 = rg(s, 1039) in
  let dd_end = ((nf == 1) && (fl >= 3) && (rg(s, i - 3) == 47) && (prev2 == 46) && (prev1 == 46)) ? 1 : 0 in
  let mp_ns = ((eq_none(s, fst, fl) == 1) || (eq_swap(s, fst, fl) == 1)) ? 1 : 0 in
  let mp_ok = ((fl >= 1) && (c0 == 47) && (bad_dd == 0) && (dd_end == 0)) ? 1 : 0 in
  let e_spec = ((cl == 1) && (nf == 0) && (valid_fs_spec(s, fst, fl) == 0)) ? 2 : 0 in
  let e_file = ((cl == 1) && (nf == 1) && (mp_ns == 0) && (mp_ok == 0)) ? 3 : 0 in
  let e_dup = ((cl == 1) && (nf == 1) && (e_file == 0) && (mp_ns == 0) && (mp_is_dup(s, mc, h1, h2, fl) == 1)) ? 4 : 0 in
  let e_vfs = ((cl == 1) && (nf == 2) && ((fl < 1) || (bad_vfs == 1))) ? 5 : 0 in
  let e_opt = ((cl == 1) && (nf == 3) && ((fl < 1) || (bad_opt == 1) || (prev_com == 1))) ? 6 : 0 in
  let e_freq = ((cl == 1) && (nf == 4) && ((fl != 1) || ((c0 != 48) && (c0 != 49)))) ? 7 : 0 in
  let e_pass = ((cl == 1) && (nf == 5) && ((fl != 1) || ((c0 != 48) && (c0 != 49) && (c0 != 50)))) ? 8 : 0 in
  let e_extra = ((cl == 1) && (nf >= 6)) ? 9 : 0 in
  (e_spec != 0) ? e_spec : ((e_file != 0) ? e_file : ((e_dup != 0) ? e_dup : ((e_vfs != 0) ? e_vfs : ((e_opt != 0) ? e_opt : ((e_freq != 0) ? e_freq : ((e_pass != 0) ? e_pass : e_extra))))));

fn save_mp(s:ints, i:int, cl:int, nf:int, fst:int, e_fld:int) -> ints =
  let fl = i - fst in
  let mc = rg(s, 1030) in
  let mp_ns = ((eq_none(s, fst, fl) == 1) || (eq_swap(s, fst, fl) == 1)) ? 1 : 0 in
  let do_s = ((cl == 1) && (nf == 1) && (e_fld == 0) && (mp_ns == 0) && (mc < 8)) ? 1 : 0 in
  let h1 = rg(s, 1032) in
  let h2 = rg(s, 1033) in
  let s1 = wg(s, (do_s == 1) ? (1200 + mc) : 1099, h1) in
  let s2 = wg(s1, (do_s == 1) ? (1216 + mc) : 1099, h2) in
  let s3 = wg(s2, (do_s == 1) ? (1232 + mc) : 1099, fl) in
  wg(s3, 1030, (do_s == 1) ? (mc + 1) : mc);

fn update_acc(s:ints, i:int, c:int, op:int, stay:int, cl:int, nl_hit:int, nf:int) -> ints =
  let in_fc = ((op == 1) || (stay == 1)) ? 1 : 0 in
  let h1 = rg(s, 1032) in
  let h2 = rg(s, 1033) in
  let bad_vfs = rg(s, 1034) in
  let bad_opt = rg(s, 1035) in
  let prev_com = rg(s, 1036) in
  let bad_dd = rg(s, 1037) in
  let prev1 = rg(s, 1038) in
  let prev2 = rg(s, 1039) in
  let n_h1 = (op == 1) ? (c % 1000000007) : ((stay == 1) ? ((h1 * 131 + c) % 1000000007) : ((cl == 1) ? 0 : h1)) in
  let n_h2 = (op == 1) ? (c % 1000000009) : ((stay == 1) ? ((h2 * 137 + c) % 1000000009) : ((cl == 1) ? 0 : h2)) in
  let n_bv = ((in_fc == 1) && (nf == 2) && (is_vfstype_char(c) == 0)) ? 1 : ((op == 1) ? 0 : ((cl == 1) ? 0 : bad_vfs)) in
  let n_bo = ((op == 1) && (nf == 3) && (c == 44)) ? 1 : (((stay == 1) && (nf == 3) && (c == 44) && (prev_com == 1)) ? 1 : ((op == 1) ? 0 : ((cl == 1) ? 0 : bad_opt))) in
  let n_pc = ((in_fc == 1) && (nf == 3)) ? ((c == 44) ? 1 : 0) : ((cl == 1) ? 0 : prev_com) in
  let dd_mid = ((stay == 1) && (nf == 1) && (c == 47) && (rg(s, i - 3) == 47) && (prev2 == 46) && (prev1 == 46)) ? 1 : 0 in
  let n_dd = (dd_mid == 1) ? 1 : ((op == 1) ? 0 : ((cl == 1) ? 0 : bad_dd)) in
  let n_p2 = (in_fc == 1) ? prev1 : ((cl == 1) ? 0 : prev2) in
  let n_p1 = (in_fc == 1) ? c : ((cl == 1) ? 0 : prev1) in
  let s1 = wg(s, 1032, (nl_hit == 1) ? 0 : n_h1) in
  let s2 = wg(s1, 1033, (nl_hit == 1) ? 0 : n_h2) in
  let s3 = wg(s2, 1034, (nl_hit == 1) ? 0 : n_bv) in
  let s4 = wg(s3, 1035, (nl_hit == 1) ? 0 : n_bo) in
  let s5 = wg(s4, 1036, (nl_hit == 1) ? 0 : n_pc) in
  let s6 = wg(s5, 1037, (nl_hit == 1) ? 0 : n_dd) in
  let s7 = wg(s6, 1038, (nl_hit == 1) ? 0 : n_p1) in
  wg(s7, 1039, (nl_hit == 1) ? 0 : n_p2);

fn step_fstab(s:ints, i:int, limit:int) -> ints =
  let err0 = rg(s, 1024) in
  let go = ((i <= limit) && (err0 == 0)) ? 1 : 0 in
  let is_eof = (i == limit) ? 1 : 0 in
  let c = (is_eof == 1) ? 10 : rg(s, i) in
  let ctrl = ((go == 1) && (is_eof == 0) && (is_ctrl_or_nonascii(c) == 1)) ? 1 : 0 in
  let in_comm = rg(s, 1025) in
  let in_fld = rg(s, 1026) in
  let fst = rg(s, 1027) in
  let nf = rg(s, 1028) in
  let entries = rg(s, 1029) in
  let is_nl = (c == 10) ? 1 : 0 in
  let is_sep = ((is_ws(c) == 1) || (is_nl == 1) || (c == 13)) ? 1 : 0 in
  let start_comm = ((go == 1) && (ctrl == 0) && (in_comm == 0) && (in_fld == 0) && (c == 35)) ? 1 : 0 in
  let in_comm_now = ((in_comm == 1) || (start_comm == 1)) ? 1 : 0 in
  let cl = ((go == 1) && (ctrl == 0) && (in_comm == 0) && (in_fld == 1) && (is_sep == 1)) ? 1 : 0 in
  let e_fld = field_err(s, i, cl, nf, fst) in
  let nf2 = (cl == 1) ? (nf + 1) : nf in
  let nl_hit = ((go == 1) && (ctrl == 0) && (is_nl == 1)) ? 1 : 0 in
  let e_nl = ((nl_hit == 1) && (e_fld == 0) && (nf2 > 0) && (nf2 != 6)) ? 9 : 0 in
  let new_entries = ((nl_hit == 1) && (e_fld == 0) && (nf2 == 6)) ? (entries + 1) : entries in
  let new_err = (ctrl == 1) ? 1 : ((e_fld != 0) ? e_fld : ((e_nl != 0) ? e_nl : err0)) in
  let op = ((go == 1) && (ctrl == 0) && (in_comm_now == 0) && (in_fld == 0) && (is_sep == 0)) ? 1 : 0 in
  let stay = ((go == 1) && (ctrl == 0) && (in_comm == 0) && (in_fld == 1) && (is_sep == 0)) ? 1 : 0 in
  let s_mp = save_mp(s, i, cl, nf, fst, e_fld) in
  let s_ac = update_acc(s_mp, i, c, op, stay, cl, nl_hit, nf) in
  let final_comm = (nl_hit == 1) ? 0 : ((go == 1) ? in_comm_now : in_comm) in
  let final_in_fld = (nl_hit == 1) ? 0 : ((op == 1) ? 1 : ((cl == 1) ? 0 : in_fld)) in
  let final_fst = (op == 1) ? i : fst in
  let final_nf = (nl_hit == 1) ? 0 : nf2 in
  let final_err = ((is_eof == 1) && (new_err == 0) && (new_entries < 1)) ? 10 : new_err in
  wg(wg(wg(wg(wg(wg(s_ac, 1024, final_err), 1025, final_comm), 1026, final_in_fld), 1027, final_fst), 1028, final_nf), 1029, new_entries);

fn validate_fstab(s:ints, len:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(s, 1024, 0), 1025, 0), 1026, 0), 1027, 0), 1028, 0), 1029, 0), 1030, 0) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(s0, 1032, 0), 1033, 0), 1034, 0), 1035, 0), 1036, 0), 1037, 0), 1038, 0), 1039, 0) in
  iterate(step_fstab, 256, s1, len);

fn run_case(s:ints, len:int, expect_ok:int, case_id:int) -> ints =
  let sf = validate_fstab(s, len) in
  let rc = rg(sf, 1024) in
  let ok = (expect_ok == 1) ? ((rc == 0) ? 1 : 0) : ((rc != 0) ? 1 : 0) in
  let passed = rg(sf, 7937) + ok in
  let total = rg(sf, 7938) + 1 in
  let failed = rg(sf, 7939) + ((ok == 1) ? 0 : 1) in
  let ff0 = rg(sf, 7940) in
  let ff = ((ok == 0) && (ff0 == 0)) ? case_id : ff0 in
  wg(wg(wg(wg(sf, 7937, passed), 7938, total), 7939, failed), 7940, ff);

fn put_std_prefix(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 47), p + 1, 100), p + 2, 101), p + 3, 118), p + 4, 47), p + 5, 115), p + 6, 100), p + 7, 97), p + 8, 49), p + 9, 32) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 47), p + 11, 32), p + 12, 101), p + 13, 120), p + 14, 116), p + 15, 52), p + 16, 32), p + 17, 100), p + 18, 101), p + 19, 102) in
  wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s1, p + 20, 97), p + 21, 117), p + 22, 108), p + 23, 116), p + 24, 115), p + 25, 32), p + 26, 48), p + 27, 32), p + 28, 49), p + 29, 10);

fn put_proc_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 112), p + 1, 114), p + 2, 111), p + 3, 99), p + 4, 32), p + 5, 47), p + 6, 112), p + 7, 114), p + 8, 111), p + 9, 99) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 32), p + 11, 112), p + 12, 114), p + 13, 111), p + 14, 99), p + 15, 32), p + 16, 100), p + 17, 101), p + 18, 102), p + 19, 97) in
  wg(wg(wg(wg(wg(wg(wg(wg(wg(s1, p + 20, 117), p + 21, 108), p + 22, 116), p + 23, 115), p + 24, 32), p + 25, 48), p + 26, 32), p + 27, 48), p + 28, 10);

fn put_sysfs_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 115), p + 1, 121), p + 2, 115), p + 3, 102), p + 4, 115), p + 5, 32), p + 6, 47), p + 7, 115), p + 8, 121), p + 9, 115) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 32), p + 11, 115), p + 12, 121), p + 13, 115), p + 14, 102), p + 15, 115), p + 16, 32), p + 17, 114), p + 18, 111), p + 19, 32) in
  wg(wg(wg(wg(s1, p + 20, 48), p + 21, 32), p + 22, 48), p + 23, 10);

fn put_tmpfs_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 116), p + 1, 109), p + 2, 112), p + 3, 102), p + 4, 115), p + 5, 32), p + 6, 47), p + 7, 116), p + 8, 109), p + 9, 112) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 32), p + 11, 116), p + 12, 109), p + 13, 112), p + 14, 102), p + 15, 115), p + 16, 32), p + 17, 114), p + 18, 119), p + 19, 44) in
  let s2 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s1, p + 20, 110), p + 21, 111), p + 22, 101), p + 23, 120), p + 24, 101), p + 25, 99), p + 26, 32), p + 27, 48), p + 28, 32), p + 29, 48) in
  wg(s2, p + 30, 10);

fn put_swap_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 85), p + 1, 85), p + 2, 73), p + 3, 68), p + 4, 61), p + 5, 97), p + 6, 98), p + 7, 32), p + 8, 110), p + 9, 111) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 110), p + 11, 101), p + 12, 32), p + 13, 115), p + 14, 119), p + 15, 97), p + 16, 112), p + 17, 32), p + 18, 115), p + 19, 119) in
  wg(wg(wg(wg(wg(s1, p + 20, 32), p + 21, 48), p + 22, 32), p + 23, 48), p + 24, 10);

fn put_overlay_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 111), p + 1, 118), p + 2, 101), p + 3, 114), p + 4, 108), p + 5, 97), p + 6, 121), p + 7, 32), p + 8, 47), p + 9, 111) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 118), p + 11, 32), p + 12, 111), p + 13, 118), p + 14, 101), p + 15, 114), p + 16, 108), p + 17, 97), p + 18, 121), p + 19, 32) in
  wg(wg(wg(wg(wg(wg(wg(s1, p + 20, 114), p + 21, 111), p + 22, 32), p + 23, 48), p + 24, 32), p + 25, 48), p + 26, 10);

fn put_label_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 76), p + 1, 65), p + 2, 66), p + 3, 69), p + 4, 76), p + 5, 61), p + 6, 97), p + 7, 32), p + 8, 47), p + 9, 109) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 110), p + 11, 116), p + 12, 32), p + 13, 101), p + 14, 120), p + 15, 116), p + 16, 52), p + 17, 32), p + 18, 114), p + 19, 111) in
  wg(wg(wg(wg(wg(s1, p + 20, 32), p + 21, 49), p + 22, 32), p + 23, 50), p + 24, 10);

fn put_puuid_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 80), p + 1, 65), p + 2, 82), p + 3, 84), p + 4, 85), p + 5, 85), p + 6, 73), p + 7, 68), p + 8, 61), p + 9, 49) in
  let s1 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 32), p + 11, 47), p + 12, 98), p + 13, 111), p + 14, 111), p + 15, 116), p + 16, 32), p + 17, 118), p + 18, 102), p + 19, 97) in
  wg(wg(wg(wg(wg(wg(wg(wg(wg(s1, p + 20, 116), p + 21, 32), p + 22, 114), p + 23, 111), p + 24, 32), p + 25, 48), p + 26, 32), p + 27, 50), p + 28, 10);

fn put_none_line(s:ints, p:int) -> ints =
  let s0 = wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 110), p + 1, 111), p + 2, 110), p + 3, 101), p + 4, 32), p + 5, 47), p + 6, 100), p + 7, 32), p + 8, 116), p + 9, 109) in
  wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(wg(s0, p + 10, 112), p + 11, 102), p + 12, 115), p + 13, 32), p + 14, 114), p + 15, 111), p + 16, 32), p + 17, 48), p + 18, 32), p + 19, 48), p + 20, 10);

fn put_comment_line(s:ints, p:int) -> ints =
  wg(wg(wg(wg(wg(wg(wg(wg(s, p + 0, 35), p + 1, 32), p + 2, 102), p + 3, 115), p + 4, 116), p + 5, 97), p + 6, 98), p + 7, 10);

fn run_pos(a0:ints) -> ints =
  let t1 = run_case(put_std_prefix(a0, 0), 30, 1, 1) in
  let t2 = run_case(put_std_prefix(t1, 0), 29, 1, 2) in
  let t3 = run_case(wg(wg(put_std_prefix(t2, 0), 29, 13), 30, 10), 31, 1, 3) in
  let t4 = run_case(wg(wg(wg(wg(wg(put_std_prefix(t3, 0), 9, 9), 11, 9), 16, 9), 25, 9), 27, 9), 30, 1, 4) in
  let t5 = run_case(wg(wg(put_std_prefix(t4, 0), 29, 32), 30, 10), 31, 1, 5) in
  let t6 = run_case(put_std_prefix(put_comment_line(t5, 0), 8), 38, 1, 6) in
  let t7 = run_case(put_std_prefix(wg(put_comment_line(wg(t6, 0, 10), 1), 9, 10), 10), 40, 1, 7) in
  let t8 = run_case(put_comment_line(put_std_prefix(t7, 0), 30), 38, 1, 8) in
  let t9 = run_case(put_proc_line(t8, 0), 29, 1, 9) in
  let t10 = run_case(put_sysfs_line(t9, 0), 24, 1, 10) in
  let t11 = run_case(put_tmpfs_line(t10, 0), 31, 1, 11) in
  let t12 = run_case(put_swap_line(t11, 0), 25, 1, 12) in
  let t13 = run_case(put_swap_line(put_swap_line(t12, 0), 25), 50, 1, 13) in
  let t14 = run_case(put_overlay_line(t13, 0), 27, 1, 14) in
  let t15 = run_case(put_label_line(t14, 0), 25, 1, 15) in
  let t16 = run_case(put_puuid_line(t15, 0), 29, 1, 16) in
  let t17 = run_case(put_none_line(t16, 0), 21, 1, 17) in
  let t18 = run_case(wg(wg(wg(put_std_prefix(t17, 0), 13, 46), 14, 95), 15, 45), 30, 1, 18) in
  let t19 = run_case(put_proc_line(put_std_prefix(t18, 0), 30), 59, 1, 19) in
  let t20 = run_case(put_tmpfs_line(put_sysfs_line(put_proc_line(put_std_prefix(t19, 0), 30), 59), 83), 114, 1, 20) in
  let t21 = run_case(wg(put_std_prefix(t20, 0), 28, 48), 30, 1, 21) in
  run_case(wg(wg(put_std_prefix(t21, 0), 26, 49), 28, 50), 30, 1, 22);

fn run_neg(t22:ints) -> ints =
  let n1 = run_case(t22, 0, 0, 23) in
  let n2 = run_case(wg(wg(n1, 0, 32), 1, 10), 2, 0, 24) in
  let n3 = run_case(put_comment_line(n2, 0), 8, 0, 25) in
  let n4 = run_case(wg(put_std_prefix(n3, 0), 20, 0), 30, 0, 26) in
  let n5 = run_case(wg(put_std_prefix(n4, 0), 20, 7), 30, 0, 27) in
  let n6 = run_case(wg(put_std_prefix(n5, 0), 20, 127), 30, 0, 28) in
  let n7 = run_case(wg(put_std_prefix(n6, 0), 20, 128), 30, 0, 29) in
  let n8 = run_case(wg(put_std_prefix(n7, 0), 28, 10), 29, 0, 30) in
  let n9 = run_case(wg(wg(wg(put_std_prefix(n8, 0), 29, 32), 30, 48), 31, 10), 32, 0, 31) in
  let n10 = run_case(wg(wg(wg(put_std_prefix(n9, 0), 0, 98), 1, 97), 2, 100), 30, 0, 32) in
  let n11 = run_case(wg(wg(wg(wg(put_std_prefix(n10, 0), 5, 32), 6, 32), 7, 32), 8, 32), 30, 0, 33) in
  let n12 = run_case(wg(wg(put_swap_line(n11, 0), 5, 32), 6, 32), 25, 0, 34) in
  let n13 = run_case(wg(put_std_prefix(n12, 0), 10, 97), 30, 0, 35) in
  let n14 = run_case(wg(wg(wg(put_label_line(n13, 0), 9, 46), 10, 46), 11, 32), 25, 0, 36) in
  let n15 = run_case(wg(wg(wg(put_puuid_line(n14, 0), 12, 46), 13, 46), 14, 47), 29, 0, 37) in
  let n16 = run_case(put_std_prefix(put_std_prefix(n15, 0), 30), 60, 0, 38) in
  let n17 = run_case(wg(put_std_prefix(n16, 0), 12, 69), 30, 0, 39) in
  let n18 = run_case(wg(put_std_prefix(n17, 0), 17, 44), 30, 0, 40) in
  let n19 = run_case(wg(put_std_prefix(n18, 0), 24, 44), 30, 0, 41) in
  let n20 = run_case(wg(wg(put_std_prefix(n19, 0), 19, 44), 20, 44), 30, 0, 42) in
  let n21 = run_case(wg(put_std_prefix(n20, 0), 26, 50), 30, 0, 43) in
  run_case(wg(put_std_prefix(n21, 0), 28, 51), 30, 0, 44);

fn main(s:ints) -> ints =
  let a0 = wg(wg(wg(wg(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let p = run_pos(a0) in
  let n = run_neg(p) in
  let passed = rg(n, 7937) in
  let total = rg(n, 7938) in
  let failed = rg(n, 7939) in
  let all_ok = ((failed == 0) && (passed == total)) ? 1 : 0 in
  wg(wg(wg(wg(n, 7936, all_ok), 7941, 1), 7942, 1), 7943, 1179866178);
