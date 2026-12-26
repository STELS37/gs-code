// Pure-GS zero-libc AUTOSAR SOME/IP & SOME/IP-SD Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=17, abi_ver=1, magic=0x534f4d45 "SOME", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);
fn be16(s:ints, base:int, off:int) -> int = b_at(s, base, off) * 256 + b_at(s, base, off + 1);

fn msg_type_ok(t:int) -> int =
  (t == 0 || t == 1 || t == 2 || t == 128 || t == 129) ? 1 : 0;

fn entry_type_ok(t:int) -> int =
  (t == 0 || t == 1 || t == 6 || t == 7) ? 1 : 0;

// Unrolled option walker (up to 16 options):
// Encodes result as: err > 0 => -err, else opt_count (>= 0).
fn opt_step_check(s:ints, base:int, pos:int, opts_end:int, cnt:int, olen:int) -> int =
  (olen < 1 || pos + 3 + olen > opts_end) ? -17 :
  (b_at(s, base, pos + 3) != 0 ? -16 : (cnt + 1));

fn opt_next_pos(s:ints, base:int, pos:int) -> int =
  pos + 3 + be16(s, base, pos);

fn opt_walk_15(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt :
  (pos + 4 > end ? -17 :
  ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) :
  ((opt_next_pos(s, base, pos) == end) ? (cnt + 1) : -17)));

fn opt_walk_14(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_15(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_13(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_14(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_12(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_13(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_11(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_12(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_10(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_11(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_9(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_10(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_8(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_9(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_7(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_8(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_6(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_7(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_5(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_6(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_4(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_5(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_3(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_4(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_2(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_3(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_1(s:ints, base:int, pos:int, end:int, cnt:int) -> int =
  (pos == end) ? cnt : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, cnt, be16(s, base, pos)) : opt_walk_2(s, base, opt_next_pos(s, base, pos), end, cnt + 1)));
fn opt_walk_0(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 : (pos + 4 > end ? -17 : ((opt_step_check(s, base, pos, end, 0, be16(s, base, pos)) < 0) ? opt_step_check(s, base, pos, end, 0, be16(s, base, pos)) : opt_walk_1(s, base, opt_next_pos(s, base, pos), end, 1)));

fn check_one_entry_runs(idx1:int, idx2:int, run1:int, run2:int, opt_cnt:int) -> int =
  (run1 > 0 && idx1 + run1 > opt_cnt) ? 15 :
  ((run2 > 0 && idx2 + run2 > opt_cnt) ? 15 : 0);

fn check_one_entry(s:ints, base:int, eoff:int, opt_cnt:int) -> int =
  (entry_type_ok(b_at(s, base, eoff)) == 0) ? 14 :
  check_one_entry_runs(
    b_at(s, base, eoff + 1),
    b_at(s, base, eoff + 2),
    b_at(s, base, eoff + 3) / 16,
    b_at(s, base, eoff + 3) % 16,
    opt_cnt
  );

fn ent_chk(s:ints, base:int, idx:int, n_ent:int, opt_cnt:int) -> int =
  (idx >= n_ent) ? 0 : check_one_entry(s, base, 24 + idx * 16, opt_cnt);

fn check_all_entries_b(s:ints, base:int, n_ent:int, opt_cnt:int) -> int =
  (ent_chk(s, base, 0, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 0, n_ent, opt_cnt) :
  (ent_chk(s, base, 1, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 1, n_ent, opt_cnt) :
  (ent_chk(s, base, 2, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 2, n_ent, opt_cnt) :
  (ent_chk(s, base, 3, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 3, n_ent, opt_cnt) :
  (ent_chk(s, base, 4, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 4, n_ent, opt_cnt) :
  (ent_chk(s, base, 5, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 5, n_ent, opt_cnt) :
  (ent_chk(s, base, 6, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 6, n_ent, opt_cnt) :
  (ent_chk(s, base, 7, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 7, n_ent, opt_cnt) :
  (ent_chk(s, base, 8, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 8, n_ent, opt_cnt) :
  (ent_chk(s, base, 9, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 9, n_ent, opt_cnt) :
  (ent_chk(s, base, 10, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 10, n_ent, opt_cnt) :
  (ent_chk(s, base, 11, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 11, n_ent, opt_cnt) :
  (ent_chk(s, base, 12, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 12, n_ent, opt_cnt) :
  (ent_chk(s, base, 13, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 13, n_ent, opt_cnt) :
  (ent_chk(s, base, 14, n_ent, opt_cnt) != 0) ? ent_chk(s, base, 14, n_ent, opt_cnt) :
  ent_chk(s, base, 15, n_ent, opt_cnt);

fn check_sd_after_opts(s:ints, base:int, n_ent:int, opt_res:int) -> int =
  (opt_res < 0) ? (0 - opt_res) : check_all_entries_b(s, base, n_ent, opt_res);

fn check_sd_opts(s:ints, base:int, length:int, ent_len:int, opt_off:int) -> int =
  (be16(s, base, opt_off) != 0) ? 13 :
  ((opt_off + 4 + be16(s, base, opt_off + 2) != length) ? 13 :
  check_sd_after_opts(s, base, ent_len / 16, opt_walk_0(s, base, opt_off + 4, length)));

fn check_sd_entries(s:ints, base:int, length:int, ent_hi:int, ent_lo:int) -> int =
  (ent_hi != 0 || ent_lo % 16 != 0) ? 10 :
  (ent_lo > 256 ? 11 :
  (24 + ent_lo + 4 > length ? 12 :
  check_sd_opts(s, base, length, ent_lo, 24 + ent_lo)));

fn check_sd(s:ints, base:int, length:int) -> int =
  (length < 28) ? 8 :
  ((b_at(s, base, 17) != 0 || b_at(s, base, 18) != 0 || b_at(s, base, 19) != 0) ? 9 :
  check_sd_entries(s, base, length, be16(s, base, 20), be16(s, base, 22)));

fn verify_someip_hdr(s:ints, base:int, length:int, len_hi:int, len_lo:int) -> int =
  (len_hi != 0 || len_lo > 1500) ? 2 :
  (len_lo < 8 ? 3 :
  (8 + len_lo != length ? 4 :
  (b_at(s, base, 12) != 1 ? 5 :
  (msg_type_ok(b_at(s, base, 14)) == 0 ? 6 :
  (b_at(s, base, 15) > 10 ? 7 :
  ((be16(s, base, 0) == 65535 && be16(s, base, 2) == 33024) ? check_sd(s, base, length) : 0))))));

fn verify_someip(s:ints, base:int, length:int) -> int =
  (length < 16) ? 1 :
  (length > 1500 ? 2 :
  verify_someip_hdr(s, base, length, be16(s, base, 4), be16(s, base, 6)));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn wr_c1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0), 16, 1), 17, 2), 18, 3), 19, 4);
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_someip(s, 0, 20), 0);
fn step_1(s:ints) -> ints = run_c1(wr_c1(s));
fn wr_c2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 2), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 1), 15, 0);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_someip(s, 0, 16), 0);
fn step_2(s:ints) -> ints = run_c2(wr_c2(s));
fn wr_c3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 9), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 170);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_someip(s, 0, 17), 0);
fn step_3(s:ints) -> ints = run_c3(wr_c3(s));
fn wr_c4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 10), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 128), 15, 0), 16, 0), 17, 1);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_someip(s, 0, 18), 0);
fn step_4(s:ints) -> ints = run_c4(wr_c4(s));
fn wr_c5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 129), 15, 1);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_someip(s, 0, 16), 0);
fn step_5(s:ints) -> ints = run_c5(wr_c5(s));
fn wr_c6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 128), 15, 0);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_someip(s, 0, 16), 0);
fn step_6(s:ints) -> ints = run_c6(wr_c6(s));
fn wr_c7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 129), 15, 10);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_someip(s, 0, 16), 0);
fn step_7(s:ints) -> ints = run_c7(wr_c7(s));
fn wr_c8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_someip(s, 0, 28), 0);
fn step_8(s:ints) -> ints = run_c8(wr_c8(s));
fn wr_c9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 0), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_someip(s, 0, 44), 0);
fn step_9(s:ints) -> ints = run_c9(wr_c9(s));
fn wr_c10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 16), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 0), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 26);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_someip(s, 0, 56), 0);
fn step_10(s:ints) -> ints = run_c10(wr_c10(s));
fn wr_c11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 6), 25, 0), 26, 0), 27, 16), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 0), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 36);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_someip(s, 0, 56), 0);
fn step_11(s:ints) -> ints = run_c11(wr_c11(s));
fn wr_c12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 7), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_someip(s, 0, 44), 0);
fn step_12(s:ints) -> ints = run_c12(wr_c12(s));
fn wr_c13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 76), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 32), 24, 1), 25, 0), 26, 1), 27, 17), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 6), 41, 1), 42, 0), 43, 16), 44, 18), 45, 52), 46, 0), 47, 1), 48, 1), 49, 0), 50, 0), 51, 10), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 24), 60, 0), 61, 9), 62, 4), 63, 0), 64, 10), 65, 0), 66, 0), 67, 1), 68, 0), 69, 17), 70, 119), 71, 26), 72, 0), 73, 9), 74, 4), 75, 0), 76, 10), 77, 0), 78, 0), 79, 1), 80, 0), 81, 17), 82, 119), 83, 37);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_someip(s, 0, 84), 0);
fn step_13(s:ints) -> ints = run_c13(wr_c13(s));
fn wr_c14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 1), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 1), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 16), 29, 0), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 16), 45, 1), 46, 0), 47, 1), 48, 1), 49, 0), 50, 0), 51, 10), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 16), 61, 2), 62, 0), 63, 1), 64, 1), 65, 0), 66, 0), 67, 10), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 16), 77, 3), 78, 0), 79, 1), 80, 1), 81, 0), 82, 0), 83, 10), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 16), 93, 4), 94, 0), 95, 1), 96, 1), 97, 0), 98, 0), 99, 10), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 16), 109, 5), 110, 0), 111, 1), 112, 1), 113, 0), 114, 0), 115, 10), 116, 0), 117, 0), 118, 0), 119, 0), 120, 0), 121, 0), 122, 0), 123, 0), 124, 16), 125, 6), 126, 0), 127, 1), 128, 1), 129, 0), 130, 0), 131, 10), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 0), 138, 0), 139, 0), 140, 16), 141, 7), 142, 0), 143, 1), 144, 1), 145, 0), 146, 0), 147, 10), 148, 0), 149, 0), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 0), 156, 16), 157, 8), 158, 0), 159, 1), 160, 1), 161, 0), 162, 0), 163, 10), 164, 0), 165, 0), 166, 0), 167, 0), 168, 0), 169, 0), 170, 0), 171, 0), 172, 16), 173, 9), 174, 0), 175, 1), 176, 1), 177, 0), 178, 0), 179, 10), 180, 0), 181, 0), 182, 0), 183, 0), 184, 0), 185, 0), 186, 0), 187, 0), 188, 16), 189, 10), 190, 0), 191, 1), 192, 1), 193, 0), 194, 0), 195, 10), 196, 0), 197, 0), 198, 0), 199, 0), 200, 0), 201, 0), 202, 0), 203, 0), 204, 16), 205, 11), 206, 0), 207, 1), 208, 1), 209, 0), 210, 0), 211, 10), 212, 0), 213, 0), 214, 0), 215, 0), 216, 0), 217, 0), 218, 0), 219, 0), 220, 16), 221, 12), 222, 0), 223, 1), 224, 1), 225, 0), 226, 0), 227, 10), 228, 0), 229, 0), 230, 0), 231, 0), 232, 0), 233, 0), 234, 0), 235, 0), 236, 16), 237, 13), 238, 0), 239, 1), 240, 1), 241, 0), 242, 0), 243, 10), 244, 0), 245, 0), 246, 0), 247, 0), 248, 0), 249, 0), 250, 0), 251, 0), 252, 16), 253, 14), 254, 0), 255, 1), 256, 1), 257, 0), 258, 0), 259, 10), 260, 0), 261, 0), 262, 0), 263, 0), 264, 0), 265, 0), 266, 0), 267, 0), 268, 16), 269, 15), 270, 0), 271, 1), 272, 1), 273, 0), 274, 0), 275, 10), 276, 0), 277, 0), 278, 0), 279, 0), 280, 0), 281, 0), 282, 0), 283, 0);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_someip(s, 0, 284), 0);
fn step_14(s:ints) -> ints = run_c14(wr_c14(s));
fn wr_c15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 0), 25, 5), 26, 9), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_someip(s, 0, 44), 0);
fn step_15(s:ints) -> ints = run_c15(wr_c15(s));
fn wr_c16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 128), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 16), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 0), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 26);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_someip(s, 0, 56), 0);
fn step_16(s:ints) -> ints = run_c16(wr_c16(s));
fn wr_c17(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_someip(s, 0, 8), 1);
fn step_17(s:ints) -> ints = run_c17(wr_c17(s));
fn wr_c18(s:ints) -> ints = s;
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_someip(s, 0, 1501), 2);
fn step_18(s:ints) -> ints = run_c18(wr_c18(s));
fn wr_c19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 1), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_someip(s, 0, 16), 2);
fn step_19(s:ints) -> ints = run_c19(wr_c19(s));
fn wr_c20(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 5), 7, 221), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0);
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_someip(s, 0, 16), 2);
fn step_20(s:ints) -> ints = run_c20(wr_c20(s));
fn wr_c21(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 7), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_someip(s, 0, 16), 3);
fn step_21(s:ints) -> ints = run_c21(wr_c21(s));
fn wr_c22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_someip(s, 0, 16), 3);
fn step_22(s:ints) -> ints = run_c22(wr_c22(s));
fn wr_c23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0), 16, 1), 17, 2);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_someip(s, 0, 18), 4);
fn step_23(s:ints) -> ints = run_c23(wr_c23(s));
fn wr_c24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0), 16, 1), 17, 2);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_someip(s, 0, 18), 4);
fn step_24(s:ints) -> ints = run_c24(wr_c24(s));
fn wr_c25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 2), 13, 1), 14, 0), 15, 0);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_someip(s, 0, 16), 5);
fn step_25(s:ints) -> ints = run_c25(wr_c25(s));
fn wr_c26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 0), 13, 1), 14, 0), 15, 0);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_someip(s, 0, 16), 5);
fn step_26(s:ints) -> ints = run_c26(wr_c26(s));
fn wr_c27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 3), 15, 0);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_someip(s, 0, 16), 6);
fn step_27(s:ints) -> ints = run_c27(wr_c27(s));
fn wr_c28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 127), 15, 0);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_someip(s, 0, 16), 6);
fn step_28(s:ints) -> ints = run_c28(wr_c28(s));
fn wr_c29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 130), 15, 0);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_someip(s, 0, 16), 6);
fn step_29(s:ints) -> ints = run_c29(wr_c29(s));
fn wr_c30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 11);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_someip(s, 0, 16), 7);
fn step_30(s:ints) -> ints = run_c30(wr_c30(s));
fn wr_c31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 18), 1, 52), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 255);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_someip(s, 0, 16), 7);
fn step_31(s:ints) -> ints = run_c31(wr_c31(s));
fn wr_c32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_someip(s, 0, 24), 8);
fn step_32(s:ints) -> ints = run_c32(wr_c32(s));
fn wr_c33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 1), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_someip(s, 0, 28), 9);
fn step_33(s:ints) -> ints = run_c33(wr_c33(s));
fn wr_c34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 2), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_someip(s, 0, 28), 9);
fn step_34(s:ints) -> ints = run_c34(wr_c34(s));
fn wr_c35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 3), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_someip(s, 0, 28), 9);
fn step_35(s:ints) -> ints = run_c35(wr_c35(s));
fn wr_c36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 1), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_someip(s, 0, 28), 10);
fn step_36(s:ints) -> ints = run_c36(wr_c36(s));
fn wr_c37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 15), 24, 0), 25, 0), 26, 0), 27, 0);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_someip(s, 0, 28), 10);
fn step_37(s:ints) -> ints = run_c37(wr_c37(s));
fn wr_c38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 1), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 1), 23, 16), 24, 0), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 18), 45, 52), 46, 0), 47, 1), 48, 1), 49, 0), 50, 0), 51, 10), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 18), 61, 52), 62, 0), 63, 1), 64, 1), 65, 0), 66, 0), 67, 10), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 18), 77, 52), 78, 0), 79, 1), 80, 1), 81, 0), 82, 0), 83, 10), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 18), 93, 52), 94, 0), 95, 1), 96, 1), 97, 0), 98, 0), 99, 10), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 18), 109, 52), 110, 0), 111, 1), 112, 1), 113, 0), 114, 0), 115, 10), 116, 0), 117, 0), 118, 0), 119, 0), 120, 0), 121, 0), 122, 0), 123, 0), 124, 18), 125, 52), 126, 0), 127, 1), 128, 1), 129, 0), 130, 0), 131, 10), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 0), 138, 0), 139, 0), 140, 18), 141, 52), 142, 0), 143, 1), 144, 1), 145, 0), 146, 0), 147, 10), 148, 0), 149, 0), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 0), 156, 18), 157, 52), 158, 0), 159, 1), 160, 1), 161, 0), 162, 0), 163, 10), 164, 0), 165, 0), 166, 0), 167, 0), 168, 0), 169, 0), 170, 0), 171, 0), 172, 18), 173, 52), 174, 0), 175, 1), 176, 1), 177, 0), 178, 0), 179, 10), 180, 0), 181, 0), 182, 0), 183, 0), 184, 0), 185, 0), 186, 0), 187, 0), 188, 18), 189, 52), 190, 0), 191, 1), 192, 1), 193, 0), 194, 0), 195, 10), 196, 0), 197, 0), 198, 0), 199, 0), 200, 0), 201, 0), 202, 0), 203, 0), 204, 18), 205, 52), 206, 0), 207, 1), 208, 1), 209, 0), 210, 0), 211, 10), 212, 0), 213, 0), 214, 0), 215, 0), 216, 0), 217, 0), 218, 0), 219, 0), 220, 18), 221, 52), 222, 0), 223, 1), 224, 1), 225, 0), 226, 0), 227, 10), 228, 0), 229, 0), 230, 0), 231, 0), 232, 0), 233, 0), 234, 0), 235, 0), 236, 18), 237, 52), 238, 0), 239, 1), 240, 1), 241, 0), 242, 0), 243, 10), 244, 0), 245, 0), 246, 0), 247, 0), 248, 0), 249, 0), 250, 0), 251, 0), 252, 18), 253, 52), 254, 0), 255, 1), 256, 1), 257, 0), 258, 0), 259, 10), 260, 0), 261, 0), 262, 0), 263, 0), 264, 0), 265, 0), 266, 0), 267, 0), 268, 18), 269, 52), 270, 0), 271, 1), 272, 1), 273, 0), 274, 0), 275, 10), 276, 0), 277, 0), 278, 0), 279, 0), 280, 0), 281, 0), 282, 0), 283, 0), 284, 18), 285, 52), 286, 0), 287, 1), 288, 1), 289, 0), 290, 0), 291, 10), 292, 0), 293, 0), 294, 0), 295, 0), 296, 0), 297, 0), 298, 0), 299, 0);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_someip(s, 0, 300), 11);
fn step_38(s:ints) -> ints = run_c38(wr_c38(s));
fn wr_c39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 32), 24, 0), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_someip(s, 0, 44), 12);
fn step_39(s:ints) -> ints = run_c39(wr_c39(s));
fn wr_c40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 8), 28, 0), 29, 9), 30, 4), 31, 0), 32, 10), 33, 0), 34, 0), 35, 1), 36, 0), 37, 17), 38, 119), 39, 26);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_someip(s, 0, 40), 13);
fn step_40(s:ints) -> ints = run_c40(wr_c40(s));
fn wr_c41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 16), 28, 0), 29, 9), 30, 4), 31, 0), 32, 10), 33, 0), 34, 0), 35, 1), 36, 0), 37, 17), 38, 119), 39, 26);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_someip(s, 0, 40), 13);
fn step_41(s:ints) -> ints = run_c41(wr_c41(s));
fn wr_c42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 2), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_someip(s, 0, 44), 14);
fn step_42(s:ints) -> ints = run_c42(wr_c42(s));
fn wr_c43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 36), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 5), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_someip(s, 0, 44), 14);
fn step_43(s:ints) -> ints = run_c43(wr_c43(s));
fn wr_c44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 32), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 0), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 26);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_someip(s, 0, 56), 15);
fn step_44(s:ints) -> ints = run_c44(wr_c44(s));
fn wr_c45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 1), 27, 1), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 0), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 26);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_someip(s, 0, 56), 15);
fn step_45(s:ints) -> ints = run_c45(wr_c45(s));
fn wr_c46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 48), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 16), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 12), 44, 0), 45, 9), 46, 4), 47, 1), 48, 10), 49, 0), 50, 0), 51, 1), 52, 0), 53, 17), 54, 119), 55, 26);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_someip(s, 0, 56), 16);
fn step_46(s:ints) -> ints = run_c46(wr_c46(s));
fn wr_c47(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 40), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 4), 44, 0), 45, 0), 46, 4), 47, 0);
fn run_c47(s:ints) -> ints = record_res(s, 46, verify_someip(s, 0, 48), 17);
fn step_47(s:ints) -> ints = run_c47(wr_c47(s));
fn wr_c48(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 129), 3, 0), 4, 0), 5, 0), 6, 0), 7, 44), 8, 0), 9, 1), 10, 0), 11, 1), 12, 1), 13, 1), 14, 2), 15, 0), 16, 192), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 16), 24, 1), 25, 0), 26, 0), 27, 0), 28, 18), 29, 52), 30, 0), 31, 1), 32, 1), 33, 0), 34, 0), 35, 10), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 8), 44, 0), 45, 20), 46, 4), 47, 0), 48, 1), 49, 2), 50, 3), 51, 4);
fn run_c48(s:ints) -> ints = record_res(s, 47, verify_someip(s, 0, 52), 17);
fn step_48(s:ints) -> ints = run_c48(wr_c48(s));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_48(step_47(step_46(step_45(step_44(step_43(step_42(step_41(s))))))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 48), 7940, 17), 7941, 1), 7942, 1397706053), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(w(w(s, 7938, 0), 7939, 0));
