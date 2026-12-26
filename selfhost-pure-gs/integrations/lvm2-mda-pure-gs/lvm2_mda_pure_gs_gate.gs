// Pure-GS zero-libc Linux LVM2 Label/PV/MDA Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// Avoids signed i32 bit-31 shifts (LE32/LE64 read via 16-bit halves).
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=9, abi_ver=1, magic=0x4c564d32 "LVM2", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);
fn le16(s:ints, base:int, off:int) -> int = b_at(s, base, off) + b_at(s, base, off + 1) * 256;

fn u64_zero(s:ints, base:int, off:int) -> int =
  (le16(s, base, off) == 0 && le16(s, base, off + 2) == 0 &&
   le16(s, base, off + 4) == 0 && le16(s, base, off + 6) == 0) ? 1 : 0;

// Returns 1 if u64 fits in non-negative 31-bit int (upper 34 bits zero)
fn u64_fits_i31(s:ints, base:int, off:int) -> int =
  (le16(s, base, off + 4) == 0 && le16(s, base, off + 6) == 0 && le16(s, base, off + 2) < 32768) ? 1 : 0;

fn u64_to_i31(s:ints, base:int, off:int) -> int =
  le16(s, base, off) + le16(s, base, off + 2) * 65536;

// --- Label & PV Header ---
fn labelone_ok(s:ints, base:int) -> int =
  (b_at(s, base, 0) == 76 && b_at(s, base, 1) == 65 && b_at(s, base, 2) == 66 && b_at(s, base, 3) == 69 &&
   b_at(s, base, 4) == 76 && b_at(s, base, 5) == 79 && b_at(s, base, 6) == 78 && b_at(s, base, 7) == 69) ? 1 : 0;

fn lvm2_type_ok(s:ints, base:int) -> int =
  (b_at(s, base, 24) == 76 && b_at(s, base, 25) == 86 && b_at(s, base, 26) == 77 && b_at(s, base, 27) == 50 &&
   b_at(s, base, 28) == 32 && b_at(s, base, 29) == 48 && b_at(s, base, 30) == 48 && b_at(s, base, 31) == 49) ? 1 : 0;

fn sector_xl_ok(s:ints, base:int) -> int =
  (le16(s, base, 10) == 0 && le16(s, base, 12) == 0 && le16(s, base, 14) == 0 && le16(s, base, 8) <= 3) ? 1 : 0;

fn desc_term(s:ints, base:int, off:int) -> int =
  (u64_zero(s, base, off) == 1 && u64_zero(s, base, off + 8) == 1) ? 1 : 0;

// Unrolled area descriptor list scanner (max 8 entries). Returns next offset after (0,0) terminator, or -1.
fn scan_desc_8(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : -1);

fn scan_desc_7(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_8(s, base, off + 16, end));
fn scan_desc_6(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_7(s, base, off + 16, end));
fn scan_desc_5(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_6(s, base, off + 16, end));
fn scan_desc_4(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_5(s, base, off + 16, end));
fn scan_desc_3(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_4(s, base, off + 16, end));
fn scan_desc_2(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_3(s, base, off + 16, end));
fn scan_desc_1(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_2(s, base, off + 16, end));
fn scan_desc_0(s:ints, base:int, off:int, end:int) -> int =
  (off + 16 > end) ? -1 : ((desc_term(s, base, off) == 1) ? (off + 16) : scan_desc_1(s, base, off + 16, end));

fn check_pv_areas(s:ints, base:int, da_end:int, end:int) -> int =
  (da_end < 0) ? 7 : ((scan_desc_0(s, base, da_end, end) < 0) ? 8 : 0);

fn check_pv_hdr(s:ints, base:int, pv_off:int, end:int) -> int =
  (pv_off + 72 > end) ? 7 :
  (u64_zero(s, base, pv_off + 32) == 1 ? 6 :
  check_pv_areas(s, base, scan_desc_0(s, base, pv_off + 40, end), end));

fn verify_label_off(s:ints, base:int, end:int, off_xl:int) -> int =
  (le16(s, base, 22) != 0 || off_xl < 32 || off_xl > 480) ? 4 :
  (lvm2_type_ok(s, base) == 0 ? 5 :
  check_pv_hdr(s, base, off_xl, end));

fn verify_label(s:ints, base:int, buf_len:int) -> int =
  (buf_len < 512) ? 1 :
  (labelone_ok(s, base) == 0 ? 2 :
  (sector_xl_ok(s, base) == 0 ? 3 :
  verify_label_off(s, base, buf_len, le16(s, base, 20))));

// --- MDA Header & raw_locns ---
fn mda_magic_ok(s:ints, base:int) -> int =
  (b_at(s, base, 4) == 32 && b_at(s, base, 5) == 76 && b_at(s, base, 6) == 86 && b_at(s, base, 7) == 77 &&
   b_at(s, base, 8) == 50 && b_at(s, base, 9) == 32 && b_at(s, base, 10) == 120 && b_at(s, base, 11) == 91 &&
   b_at(s, base, 12) == 53 && b_at(s, base, 13) == 65 && b_at(s, base, 14) == 37 && b_at(s, base, 15) == 114 &&
   b_at(s, base, 16) == 48 && b_at(s, base, 17) == 78 && b_at(s, base, 18) == 42 && b_at(s, base, 19) == 62) ? 1 : 0;

// Printable ASCII metadata text (allows 32..126, LF=10, HT=9, CR=13; rejects NUL/control/high bytes)
fn mda_ch_ok(c:int) -> int =
  ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn txt_g0(s:ints, base:int, off:int, ln:int, i:int) -> int = (((i + 0 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 0))) == 1 && ((i + 1 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 1))) == 1 && ((i + 2 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 2))) == 1 && ((i + 3 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 3))) == 1 && ((i + 4 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 4))) == 1 && ((i + 5 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 5))) == 1 && ((i + 6 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 6))) == 1 && ((i + 7 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 7))) == 1) ? 1 : 0;
fn txt_g1(s:ints, base:int, off:int, ln:int, i:int) -> int = (((i + 8 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 8))) == 1 && ((i + 9 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 9))) == 1 && ((i + 10 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 10))) == 1 && ((i + 11 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 11))) == 1 && ((i + 12 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 12))) == 1 && ((i + 13 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 13))) == 1 && ((i + 14 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 14))) == 1 && ((i + 15 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 15))) == 1) ? 1 : 0;
fn txt_g2(s:ints, base:int, off:int, ln:int, i:int) -> int = (((i + 16 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 16))) == 1 && ((i + 17 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 17))) == 1 && ((i + 18 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 18))) == 1 && ((i + 19 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 19))) == 1 && ((i + 20 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 20))) == 1 && ((i + 21 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 21))) == 1 && ((i + 22 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 22))) == 1 && ((i + 23 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 23))) == 1) ? 1 : 0;
fn txt_g3(s:ints, base:int, off:int, ln:int, i:int) -> int = (((i + 24 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 24))) == 1 && ((i + 25 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 25))) == 1 && ((i + 26 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 26))) == 1 && ((i + 27 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 27))) == 1 && ((i + 28 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 28))) == 1 && ((i + 29 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 29))) == 1 && ((i + 30 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 30))) == 1 && ((i + 31 >= ln) ? 1 : mda_ch_ok(b_at(s, base, off + 31))) == 1) ? 1 : 0;
fn txt_ok_32(s:ints, base:int, off:int, ln:int) -> int = (txt_g0(s, base, off, ln, 0) == 1 && txt_g1(s, base, off, ln, 0) == 1 && txt_g2(s, base, off, ln, 0) == 1 && txt_g3(s, base, off, ln, 0) == 1) ? 1 : 0;

fn rl_term(s:ints, base:int, i:int) -> int =
  (u64_zero(s, base, 40 + i * 24) == 1 && u64_zero(s, base, 48 + i * 24) == 1) ? 1 : 0;

fn rl_off_i(s:ints, base:int, i:int) -> int = u64_to_i31(s, base, 40 + i * 24);
fn rl_sz_i(s:ints, base:int, i:int) -> int = u64_to_i31(s, base, 48 + i * 24);

fn rl_bounds_ok(s:ints, base:int, i:int, mda_sz:int, buf_len:int) -> int =
  (u64_fits_i31(s, base, 40 + i * 24) == 0 || u64_fits_i31(s, base, 48 + i * 24) == 0) ? 0 :
  ((rl_off_i(s, base, i) < 512 || rl_sz_i(s, base, i) <= 0 || rl_sz_i(s, base, i) > mda_sz ||
    rl_off_i(s, base, i) > mda_sz - rl_sz_i(s, base, i)) ? 0 :
  ((buf_len > 512 && rl_off_i(s, base, i) + rl_sz_i(s, base, i) > buf_len) ? 0 : 1));

fn rl_overlap(s:ints, base:int, i:int, j:int) -> int =
  (rl_term(s, base, i) == 1 || rl_term(s, base, j) == 1) ? 0 :
  ((rl_off_i(s, base, i) < rl_off_i(s, base, j) + rl_sz_i(s, base, j) &&
    rl_off_i(s, base, j) < rl_off_i(s, base, i) + rl_sz_i(s, base, i)) ? 1 : 0);

fn rl_txt_chk(s:ints, base:int, i:int, buf_len:int) -> int =
  (buf_len <= 512) ? 1 : txt_ok_32(s, base, rl_off_i(s, base, i), rl_sz_i(s, base, i));

fn rl_check_i(s:ints, base:int, i:int, mda_sz:int, buf_len:int) -> int =
  (rl_term(s, base, i) == 1) ? 0 :
  (rl_bounds_ok(s, base, i, mda_sz, buf_len) == 0 ? 7 :
  (rl_txt_chk(s, base, i, buf_len) == 0 ? 9 : 0));

fn rl_any_overlap(s:ints, base:int) -> int =
  (rl_overlap(s, base, 0, 1) == 1 || rl_overlap(s, base, 0, 2) == 1 || rl_overlap(s, base, 0, 3) == 1 ||
   rl_overlap(s, base, 1, 2) == 1 || rl_overlap(s, base, 1, 3) == 1 || rl_overlap(s, base, 2, 3) == 1) ? 1 : 0;

// Check raw_locns: entry 0..3 must be terminated before entry 4
fn check_rl_3(s:ints, base:int, mda_sz:int, buf_len:int) -> int =
  (rl_term(s, base, 3) == 1) ? 0 :
  ((rl_check_i(s, base, 3, mda_sz, buf_len) != 0) ? rl_check_i(s, base, 3, mda_sz, buf_len) :
  (rl_term(s, base, 4) == 1 ? 0 : 6));

fn check_rl_2(s:ints, base:int, mda_sz:int, buf_len:int) -> int =
  (rl_term(s, base, 2) == 1) ? 0 :
  ((rl_check_i(s, base, 2, mda_sz, buf_len) != 0) ? rl_check_i(s, base, 2, mda_sz, buf_len) :
  check_rl_3(s, base, mda_sz, buf_len));

fn check_rl_1(s:ints, base:int, mda_sz:int, buf_len:int) -> int =
  (rl_term(s, base, 1) == 1) ? 0 :
  ((rl_check_i(s, base, 1, mda_sz, buf_len) != 0) ? rl_check_i(s, base, 1, mda_sz, buf_len) :
  check_rl_2(s, base, mda_sz, buf_len));

fn check_rl_all(s:ints, base:int, mda_sz:int, buf_len:int) -> int =
  (rl_term(s, base, 0) == 1) ? 0 :
  ((rl_check_i(s, base, 0, mda_sz, buf_len) != 0) ? rl_check_i(s, base, 0, mda_sz, buf_len) :
  ((check_rl_1(s, base, mda_sz, buf_len) != 0) ? check_rl_1(s, base, mda_sz, buf_len) :
  (rl_any_overlap(s, base) == 1 ? 8 : 0)));

fn mda_size_ok(s:ints, base:int) -> int =
  (u64_fits_i31(s, base, 32) == 0) ? 0 :
  ((u64_to_i31(s, base, 32) >= 512 && u64_to_i31(s, base, 32) <= 16777216) ? 1 : 0);

fn verify_mda(s:ints, base:int, buf_len:int) -> int =
  (buf_len < 512) ? 1 :
  (mda_magic_ok(s, base) == 0 ? 2 :
  ((le16(s, base, 20) != 1 || le16(s, base, 22) != 0) ? 3 :
  ((le16(s, base, 24) % 512 != 0) ? 4 :
  (mda_size_ok(s, base) == 0 ? 5 :
  check_rl_all(s, base, u64_to_i31(s, base, 32), buf_len)))));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn init_lbl(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 76), 1, 65), 2, 66), 3, 69), 4, 76), 5, 79), 6, 78), 7, 69), 8, 1), 20, 32), 24, 76), 25, 86), 26, 77), 27, 50), 28, 32), 29, 48), 30, 48), 31, 49), 32, 97), 33, 97), 34, 97), 35, 97), 36, 97), 37, 97), 38, 97), 39, 97), 40, 97), 41, 97), 42, 97), 43, 97), 44, 97), 45, 97), 46, 97), 47, 97), 48, 97), 49, 97), 50, 97), 51, 97), 52, 97), 53, 97), 54, 97), 55, 97), 56, 97), 57, 97), 58, 97), 59, 97), 60, 97), 61, 97), 62, 97), 63, 97), 67, 64), 74, 16), 105, 16), 113, 240), 114, 15);
fn init_mda(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1004, 32), 1005, 76), 1006, 86), 1007, 77), 1008, 50), 1009, 32), 1010, 120), 1011, 91), 1012, 53), 1013, 65), 1014, 37), 1015, 114), 1016, 48), 1017, 78), 1018, 42), 1019, 62), 1020, 1), 1025, 16), 1033, 240), 1034, 15), 1041, 2), 1048, 16), 1512, 118), 1513, 103), 1514, 48), 1515, 32), 1516, 123), 1517, 10), 1518, 9), 1519, 115), 1520, 101), 1521, 113), 1522, 110), 1523, 111), 1524, 32), 1525, 61), 1526, 32), 1527, 49);
fn patch_1(s:ints) -> ints = s;
fn restore_1(s:ints) -> ints = s;
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_label(s, 0, 512), 0);
fn step_1(s:ints) -> ints = restore_1(run_c1(patch_1(s)));
fn patch_2(s:ints) -> ints = w(s, 8, 0);
fn restore_2(s:ints) -> ints = w(s, 8, 1);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_label(s, 0, 512), 0);
fn step_2(s:ints) -> ints = restore_2(run_c2(patch_2(s)));
fn patch_3(s:ints) -> ints = w(s, 8, 3);
fn restore_3(s:ints) -> ints = w(s, 8, 1);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_label(s, 0, 512), 0);
fn step_3(s:ints) -> ints = restore_3(run_c3(patch_3(s)));
fn patch_4(s:ints) -> ints = w(s, 74, 0);
fn restore_4(s:ints) -> ints = w(s, 74, 16);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_label(s, 0, 512), 0);
fn step_4(s:ints) -> ints = restore_4(run_c4(patch_4(s)));
fn patch_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 16), 74, 0), 81, 16), 89, 32), 97, 16), 105, 48), 113, 16), 114, 0), 121, 64), 129, 16), 137, 80), 145, 16), 153, 96), 161, 16), 169, 112), 177, 16), 185, 128), 193, 16);
fn restore_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 0), 74, 16), 81, 0), 89, 0), 97, 0), 105, 16), 113, 240), 114, 15), 121, 0), 129, 0), 137, 0), 145, 0), 153, 0), 161, 0), 169, 0), 177, 0), 185, 0), 193, 0);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_label(s, 0, 512), 0);
fn step_5(s:ints) -> ints = restore_5(run_c5(patch_5(s)));
fn patch_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 16), 74, 0), 81, 16), 89, 32), 97, 16), 105, 0), 113, 0), 114, 0), 121, 32), 129, 16), 137, 48), 145, 16), 153, 64), 161, 16), 169, 80), 177, 16), 185, 96), 193, 16), 201, 112), 209, 16), 217, 128), 225, 16), 233, 144), 241, 16);
fn restore_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 0), 74, 16), 81, 0), 89, 0), 97, 0), 105, 16), 113, 240), 114, 15), 121, 0), 129, 0), 137, 0), 145, 0), 153, 0), 161, 0), 169, 0), 177, 0), 185, 0), 193, 0), 201, 0), 209, 0), 217, 0), 225, 0), 233, 0), 241, 0);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_label(s, 0, 512), 0);
fn step_6(s:ints) -> ints = restore_6(run_c6(patch_6(s)));
fn patch_7(s:ints) -> ints = s;
fn restore_7(s:ints) -> ints = s;
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_label(s, 0, 511), 1);
fn step_7(s:ints) -> ints = restore_7(run_c7(patch_7(s)));
fn patch_8(s:ints) -> ints = s;
fn restore_8(s:ints) -> ints = s;
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_label(s, 0, 0), 1);
fn step_8(s:ints) -> ints = restore_8(run_c8(patch_8(s)));
fn patch_9(s:ints) -> ints = w(s, 0, 88);
fn restore_9(s:ints) -> ints = w(s, 0, 76);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_label(s, 0, 512), 2);
fn step_9(s:ints) -> ints = restore_9(run_c9(patch_9(s)));
fn patch_10(s:ints) -> ints = w(s, 8, 4);
fn restore_10(s:ints) -> ints = w(s, 8, 1);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_label(s, 0, 512), 3);
fn step_10(s:ints) -> ints = restore_10(run_c10(patch_10(s)));
fn patch_11(s:ints) -> ints = w(s, 20, 31);
fn restore_11(s:ints) -> ints = w(s, 20, 32);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_label(s, 0, 512), 4);
fn step_11(s:ints) -> ints = restore_11(run_c11(patch_11(s)));
fn patch_12(s:ints) -> ints = w(w(s, 20, 225), 21, 1);
fn restore_12(s:ints) -> ints = w(w(s, 20, 32), 21, 0);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_label(s, 0, 512), 4);
fn step_12(s:ints) -> ints = restore_12(run_c12(patch_12(s)));
fn patch_13(s:ints) -> ints = w(s, 24, 88);
fn restore_13(s:ints) -> ints = w(s, 24, 76);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_label(s, 0, 512), 5);
fn step_13(s:ints) -> ints = restore_13(run_c13(patch_13(s)));
fn patch_14(s:ints) -> ints = w(s, 67, 0);
fn restore_14(s:ints) -> ints = w(s, 67, 64);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_label(s, 0, 512), 6);
fn step_14(s:ints) -> ints = restore_14(run_c14(patch_14(s)));
fn patch_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 16), 74, 0), 81, 16), 89, 32), 97, 16), 105, 48), 113, 16), 114, 0), 121, 64), 129, 16), 137, 80), 145, 16), 153, 96), 161, 16), 169, 112), 177, 16), 185, 128), 193, 16), 201, 144), 209, 16);
fn restore_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 73, 0), 74, 16), 81, 0), 89, 0), 97, 0), 105, 16), 113, 240), 114, 15), 121, 0), 129, 0), 137, 0), 145, 0), 153, 0), 161, 0), 169, 0), 177, 0), 185, 0), 193, 0), 201, 0), 209, 0);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_label(s, 0, 512), 7);
fn step_15(s:ints) -> ints = restore_15(run_c15(patch_15(s)));
fn patch_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 74, 0), 89, 32), 97, 16), 105, 48), 113, 16), 114, 0), 121, 64), 129, 16), 137, 80), 145, 16), 153, 96), 161, 16), 169, 112), 177, 16), 185, 128), 193, 16), 201, 144), 209, 16), 217, 160), 225, 16);
fn restore_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 74, 16), 89, 0), 97, 0), 105, 16), 113, 240), 114, 15), 121, 0), 129, 0), 137, 0), 145, 0), 153, 0), 161, 0), 169, 0), 177, 0), 185, 0), 193, 0), 201, 0), 209, 0), 217, 0), 225, 0);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_label(s, 0, 512), 8);
fn step_16(s:ints) -> ints = restore_16(run_c16(patch_16(s)));
fn patch_17(s:ints) -> ints = w(w(s, 20, 224), 21, 1);
fn restore_17(s:ints) -> ints = w(w(s, 20, 32), 21, 0);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_label(s, 0, 512), 7);
fn step_17(s:ints) -> ints = restore_17(run_c17(patch_17(s)));
fn patch_18(s:ints) -> ints = w(w(s, 64, 1), 67, 0);
fn restore_18(s:ints) -> ints = w(w(s, 64, 0), 67, 64);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_label(s, 0, 512), 0);
fn step_18(s:ints) -> ints = restore_18(run_c18(patch_18(s)));
fn patch_19(s:ints) -> ints = w(s, 31, 50);
fn restore_19(s:ints) -> ints = w(s, 31, 49);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_label(s, 0, 512), 5);
fn step_19(s:ints) -> ints = restore_19(run_c19(patch_19(s)));
fn patch_20(s:ints) -> ints = s;
fn restore_20(s:ints) -> ints = s;
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_mda(s, 1000, 544), 0);
fn step_20(s:ints) -> ints = restore_20(run_c20(patch_20(s)));
fn patch_21(s:ints) -> ints = s;
fn restore_21(s:ints) -> ints = s;
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_mda(s, 1000, 512), 0);
fn step_21(s:ints) -> ints = restore_21(run_c21(patch_21(s)));
fn patch_22(s:ints) -> ints = w(s, 1025, 0);
fn restore_22(s:ints) -> ints = w(s, 1025, 16);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_mda(s, 1000, 544), 0);
fn step_22(s:ints) -> ints = restore_22(run_c22(patch_22(s)));
fn patch_23(s:ints) -> ints = w(w(w(s, 1033, 0), 1034, 0), 1035, 1);
fn restore_23(s:ints) -> ints = w(w(w(s, 1033, 240), 1034, 15), 1035, 0);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_mda(s, 1000, 544), 0);
fn step_23(s:ints) -> ints = restore_23(run_c23(patch_23(s)));
fn patch_24(s:ints) -> ints = w(w(w(s, 1032, 16), 1033, 2), 1034, 0);
fn restore_24(s:ints) -> ints = w(w(w(s, 1032, 0), 1033, 240), 1034, 15);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_mda(s, 1000, 528), 0);
fn step_24(s:ints) -> ints = restore_24(run_c24(patch_24(s)));
fn patch_25(s:ints) -> ints = w(w(w(w(s, 1048, 8), 1064, 8), 1065, 2), 1072, 8);
fn restore_25(s:ints) -> ints = w(w(w(w(s, 1048, 16), 1064, 0), 1065, 0), 1072, 0);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_mda(s, 1000, 544), 0);
fn step_25(s:ints) -> ints = restore_25(run_c25(patch_25(s)));
fn patch_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 1048, 4), 1064, 4), 1065, 2), 1072, 4), 1088, 8), 1089, 2), 1096, 4), 1112, 12), 1113, 2), 1120, 4);
fn restore_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 1048, 16), 1064, 0), 1065, 0), 1072, 0), 1088, 0), 1089, 0), 1096, 0), 1112, 0), 1113, 0), 1120, 0);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_mda(s, 1000, 544), 0);
fn step_26(s:ints) -> ints = restore_26(run_c26(patch_26(s)));
fn patch_27(s:ints) -> ints = w(w(s, 1041, 0), 1048, 0);
fn restore_27(s:ints) -> ints = w(w(s, 1041, 2), 1048, 16);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_mda(s, 1000, 512), 0);
fn step_27(s:ints) -> ints = restore_27(run_c27(patch_27(s)));
fn patch_28(s:ints) -> ints = s;
fn restore_28(s:ints) -> ints = s;
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_mda(s, 1000, 511), 1);
fn step_28(s:ints) -> ints = restore_28(run_c28(patch_28(s)));
fn patch_29(s:ints) -> ints = w(s, 1004, 33);
fn restore_29(s:ints) -> ints = w(s, 1004, 32);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_mda(s, 1000, 544), 2);
fn step_29(s:ints) -> ints = restore_29(run_c29(patch_29(s)));
fn patch_30(s:ints) -> ints = w(s, 1019, 63);
fn restore_30(s:ints) -> ints = w(s, 1019, 62);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_mda(s, 1000, 544), 2);
fn step_30(s:ints) -> ints = restore_30(run_c30(patch_30(s)));
fn patch_31(s:ints) -> ints = w(s, 1020, 0);
fn restore_31(s:ints) -> ints = w(s, 1020, 1);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_mda(s, 1000, 544), 3);
fn step_31(s:ints) -> ints = restore_31(run_c31(patch_31(s)));
fn patch_32(s:ints) -> ints = w(s, 1020, 2);
fn restore_32(s:ints) -> ints = w(s, 1020, 1);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_mda(s, 1000, 544), 3);
fn step_32(s:ints) -> ints = restore_32(run_c32(patch_32(s)));
fn patch_33(s:ints) -> ints = w(w(s, 1024, 1), 1025, 2);
fn restore_33(s:ints) -> ints = w(w(s, 1024, 0), 1025, 16);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_mda(s, 1000, 544), 4);
fn step_33(s:ints) -> ints = restore_33(run_c33(patch_33(s)));
fn patch_34(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);
fn restore_34(s:ints) -> ints = w(w(s, 1024, 0), 1025, 16);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_mda(s, 1000, 544), 4);
fn step_34(s:ints) -> ints = restore_34(run_c34(patch_34(s)));
fn patch_35(s:ints) -> ints = w(w(w(s, 1032, 255), 1033, 1), 1034, 0);
fn restore_35(s:ints) -> ints = w(w(w(s, 1032, 0), 1033, 240), 1034, 15);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_mda(s, 1000, 544), 5);
fn step_35(s:ints) -> ints = restore_35(run_c35(patch_35(s)));
fn patch_36(s:ints) -> ints = w(w(w(w(s, 1032, 1), 1033, 0), 1034, 0), 1035, 1);
fn restore_36(s:ints) -> ints = w(w(w(w(s, 1032, 0), 1033, 240), 1034, 15), 1035, 0);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_mda(s, 1000, 544), 5);
fn step_36(s:ints) -> ints = restore_36(run_c36(patch_36(s)));
fn patch_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1048, 4), 1064, 4), 1065, 2), 1072, 4), 1088, 8), 1089, 2), 1096, 4), 1112, 12), 1113, 2), 1120, 4), 1136, 16), 1137, 2), 1144, 4);
fn restore_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1048, 16), 1064, 0), 1065, 0), 1072, 0), 1088, 0), 1089, 0), 1096, 0), 1112, 0), 1113, 0), 1120, 0), 1136, 0), 1137, 0), 1144, 0);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_mda(s, 1000, 544), 6);
fn step_37(s:ints) -> ints = restore_37(run_c37(patch_37(s)));
fn patch_38(s:ints) -> ints = w(w(s, 1040, 255), 1041, 1);
fn restore_38(s:ints) -> ints = w(w(s, 1040, 0), 1041, 2);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_mda(s, 1000, 544), 7);
fn step_38(s:ints) -> ints = restore_38(run_c38(patch_38(s)));
fn patch_39(s:ints) -> ints = w(s, 1048, 0);
fn restore_39(s:ints) -> ints = w(s, 1048, 16);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_mda(s, 1000, 544), 7);
fn step_39(s:ints) -> ints = restore_39(run_c39(patch_39(s)));
fn patch_40(s:ints) -> ints = w(w(w(s, 1032, 8), 1033, 2), 1034, 0);
fn restore_40(s:ints) -> ints = w(w(w(s, 1032, 0), 1033, 240), 1034, 15);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_mda(s, 1000, 544), 7);
fn step_40(s:ints) -> ints = restore_40(run_c40(patch_40(s)));
fn patch_41(s:ints) -> ints = w(w(w(w(s, 1048, 10), 1064, 8), 1065, 2), 1072, 8);
fn restore_41(s:ints) -> ints = w(w(w(w(s, 1048, 16), 1064, 0), 1065, 0), 1072, 0);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_mda(s, 1000, 544), 8);
fn step_41(s:ints) -> ints = restore_41(run_c41(patch_41(s)));
fn patch_42(s:ints) -> ints = w(w(w(s, 1048, 8), 1065, 2), 1072, 8);
fn restore_42(s:ints) -> ints = w(w(w(s, 1048, 16), 1065, 0), 1072, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_mda(s, 1000, 544), 8);
fn step_42(s:ints) -> ints = restore_42(run_c42(patch_42(s)));
fn patch_43(s:ints) -> ints = w(s, 1515, 0);
fn restore_43(s:ints) -> ints = w(s, 1515, 32);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_mda(s, 1000, 544), 9);
fn step_43(s:ints) -> ints = restore_43(run_c43(patch_43(s)));
fn patch_44(s:ints) -> ints = w(s, 1515, 7);
fn restore_44(s:ints) -> ints = w(s, 1515, 32);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_mda(s, 1000, 544), 9);
fn step_44(s:ints) -> ints = restore_44(run_c44(patch_44(s)));
fn patch_45(s:ints) -> ints = w(s, 1515, 127);
fn restore_45(s:ints) -> ints = w(s, 1515, 32);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_mda(s, 1000, 544), 9);
fn step_45(s:ints) -> ints = restore_45(run_c45(patch_45(s)));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_45(step_44(step_43(step_42(step_41(s)))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 45), 7940, 9), 7941, 1), 7942, 1280724274), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(init_mda(init_lbl(w(w(s, 7938, 0), 7939, 0))));
