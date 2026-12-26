// Pure-GS zero-libc HP Logical Interchange Format (.LIF) 256-byte volume header & 32-byte dir entry validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass=44, fail=0, a_ok=1, b_ok=1, det_ok=1, magic="LIF1"]
//   8..51      : per-vector pass flags (1=PASS, 0=FAIL)
//   52..95     : per-vector actual error codes
//   100..611   : byte buffer (256-byte volume header + up to 8x 32-byte dir entries = 512 bytes)
//   7900..7914 : parser inputs & state
//     7900: buf_len
//     7901: err
//     7902: dir_end (dir_start + dir_length)
//     7903: entry_count
//     7904: fn_err
//     7905: lbl_err
//     7910: passed
//     7911: a_ok
//     7912: b_ok
// Error codes:
//   0  = OK
//   1  = truncated volume header (buf_len < 256)
//   2  = bad lif_id (expected BE16 0x8000)
//   3  = bad volume_label (must be uppercase A-Z, 0-9, or space)
//   4  = bad dir_start (overflow or < 2)
//   5  = bad sys_id (expected BE16 0x1000)
//   6  = bad dir_length (overflow, == 0, or dir_start + dir_length >= 65536)
//   7  = bad version (expected 0 or 1)
//   8  = misaligned/truncated directory entry ((buf_len - 256) % 32 != 0)
//   9  = bad directory entry filename (must be uppercase A-Z, 0-9, or space)
//   10 = OOB/invalid directory entry start_sector or num_sectors

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr_if(s:ints, act:int, i:int, v:int) -> ints =
  (act == 1) ? w(s, i, v) : s;

fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 100 + off, v & 255);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  let hi = (v >> 8) & 255 in
  let lo = v & 255 in
  let s1 = wr_u8(s, off, hi) in
  wr_u8(s1, off + 1, lo);

fn wr_u32be_u16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, 0) in
  let s2 = wr_u8(s1, off + 1, 0) in
  wr_u16be(s2, off + 2, v);

fn wr_u32be_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = wr_u8(s, off, b0) in
  let s2 = wr_u8(s1, off + 1, b1) in
  let s3 = wr_u8(s2, off + 2, b2) in
  wr_u8(s3, off + 3, b3);

fn rd_u16be(s:ints, off:int) -> int =
  let hi = b(s, off) in
  let lo = b(s, off + 1) in
  (hi * 256) + lo;

fn is_hi16_nz_be(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  (b0 != 0) ? 1 : ((b1 != 0) ? 1 : 0);

// Returns 1 if ch is uppercase ASCII 'A'..'Z' (65..90), digit '0'..'9' (48..57), or space (32).
fn is_lif_char(ch:int) -> int =
  let is_sp = (ch == 32) ? 1 : 0 in
  let is_dig = (ch >= 48) ? ((ch <= 57) ? 1 : 0) : 0 in
  let is_up = (ch >= 65) ? ((ch <= 90) ? 1 : 0) : 0 in
  (is_sp == 1) ? 1 : ((is_dig == 1) ? 1 : is_up);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 512, s, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  w(s6, 7905, 0);

fn build_valid(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = wr_u16be(a, 0, 32768) in          // lif_id = 0x8000
  let a2 = wr_u8(a1, 2, 72) in               // "HP71  "
  let a3 = wr_u8(a2, 3, 80) in
  let a4 = wr_u8(a3, 4, 55) in
  let a5 = wr_u8(a4, 5, 49) in
  let a6 = wr_u8(a5, 6, 32) in
  let a7 = wr_u8(a6, 7, 32) in
  let a8 = wr_u32be_u16(a7, 8, 2) in         // dir_start = 2
  let a9 = wr_u16be(a8, 12, 4096) in         // sys_id = 0x1000
  let a10 = wr_u32be_u16(a9, 16, 4) in       // dir_length = 4
  wr_u16be(a10, 20, 1);                      // version = 1

fn wr_dir_entry(s:ints, idx:int, ftype:int, start_sec:int, num_sec:int) -> ints =
  let e = 256 + (idx * 32) in
  let s1 = wr_u8(s, e + 0, 84) in            // "TEST01    "
  let s2 = wr_u8(s1, e + 1, 69) in
  let s3 = wr_u8(s2, e + 2, 83) in
  let s4 = wr_u8(s3, e + 3, 84) in
  let s5 = wr_u8(s4, e + 4, 48) in
  let s6 = wr_u8(s5, e + 5, 49) in
  let s7 = wr_u8(s6, e + 6, 32) in
  let s8 = wr_u8(s7, e + 7, 32) in
  let s9 = wr_u8(s8, e + 8, 32) in
  let s10 = wr_u8(s9, e + 9, 32) in
  let s11 = wr_u16be(s10, e + 10, ftype) in
  let s12 = wr_u32be_u16(s11, e + 12, start_sec) in
  wr_u32be_u16(s12, e + 16, num_sec);

fn lbl_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 2 + i) in
  let ok = is_lif_char(ch) in
  wr_if(s, (ok == 0) ? 1 : 0, 7905, 1);

fn check_fn_10(s:ints, e:int) -> int =
  let c0 = is_lif_char(b(s, e + 0)) in
  let c1 = is_lif_char(b(s, e + 1)) in
  let c2 = is_lif_char(b(s, e + 2)) in
  let c3 = is_lif_char(b(s, e + 3)) in
  let c4 = is_lif_char(b(s, e + 4)) in
  let c5 = is_lif_char(b(s, e + 5)) in
  let c6 = is_lif_char(b(s, e + 6)) in
  let c7 = is_lif_char(b(s, e + 7)) in
  let c8 = is_lif_char(b(s, e + 8)) in
  let c9 = is_lif_char(b(s, e + 9)) in
  let sum = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 in
  (sum == 10) ? 1 : 0;

fn dir_entry_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 7901) in
  let ecnt = r(s, 7903) in
  let dir_end = r(s, 7902) in
  let active = (err == 0) ? ((i < ecnt) ? 1 : 0) : 0 in
  let e = (active == 1) ? (256 + (i * 32)) : 0 in

  let fn_ok = (active == 1) ? check_fn_10(s, e) : 1 in
  let ftype = (active == 1) ? rd_u16be(s, e + 10) : 65535 in
  let is_sentinel = (ftype == 65535) ? 1 : 0 in

  let st_hi = (active == 1) ? is_hi16_nz_be(s, e + 12) : 0 in
  let st_sec = (active == 1) ? rd_u16be(s, e + 14) : 0 in
  let ns_hi = (active == 1) ? is_hi16_nz_be(s, e + 16) : 0 in
  let n_sec = (active == 1) ? rd_u16be(s, e + 18) : 0 in

  let bad_fn = (active == 1) ? ((is_sentinel == 0) ? ((fn_ok == 0) ? 1 : 0) : 0) : 0 in
  let bad_st = (active == 1) ? ((is_sentinel == 0) ? ((st_hi == 1) ? 1 : ((st_sec < dir_end) ? 1 : 0)) : 0) : 0 in
  let bad_ns = (active == 1) ? ((is_sentinel == 0) ? ((ns_hi == 1) ? 1 : ((n_sec == 0) ? 1 : 0)) : 0) : 0 in
  let bad_sec = (bad_st == 1) ? 1 : bad_ns in

  let new_err = (bad_fn == 1) ? 9 : ((bad_sec == 1) ? 10 : 0) in
  wr_if(s, (new_err != 0) ? 1 : 0, 7901, new_err);

fn validate_lif(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7900, buf_len) in
  let s1 = w(s0, 7901, 0) in
  let s2 = w(s1, 7905, 0) in

  let e_trunc = (buf_len < 256) ? 1 : 0 in
  let ok = (e_trunc == 0) ? 1 : 0 in

  let lif_id = (ok == 1) ? rd_u16be(s2, 0) : 0 in
  let bad_id = (ok == 1) ? ((lif_id != 32768) ? 1 : 0) : 0 in

  let s3 = (ok == 1) ? iterate(lbl_step, 6, s2, 0) : s2 in
  let bad_lbl = r(s3, 7905) in

  let ds_hi = (ok == 1) ? is_hi16_nz_be(s3, 8) : 0 in
  let dir_start = (ok == 1) ? rd_u16be(s3, 10) : 0 in
  let bad_ds = (ok == 1) ? ((ds_hi == 1) ? 1 : ((dir_start < 2) ? 1 : 0)) : 0 in

  let sys_id = (ok == 1) ? rd_u16be(s3, 12) : 0 in
  let bad_sys = (ok == 1) ? ((sys_id != 4096) ? 1 : 0) : 0 in

  let dl_hi = (ok == 1) ? is_hi16_nz_be(s3, 16) : 0 in
  let dir_len = (ok == 1) ? rd_u16be(s3, 18) : 0 in
  let bad_dl = (ok == 1) ? ((dl_hi == 1) ? 1 : ((dir_len == 0) ? 1 : ((dir_start + dir_len >= 65536) ? 1 : 0))) : 0 in

  let ver = (ok == 1) ? rd_u16be(s3, 20) : 0 in
  let bad_ver = (ok == 1) ? ((ver > 1) ? 1 : 0) : 0 in

  let rem = (ok == 1) ? (buf_len - 256) : 0 in
  let bad_align = (ok == 1) ? (((rem & 31) != 0) ? 1 : 0) : 0 in
  let ecnt = (ok == 1) ? (rem / 32) : 0 in
  let ecnt_cap = (ecnt <= 8) ? ecnt : 8 in

  let hdr_a = (e_trunc == 1) ? 1 : ((bad_id == 1) ? 2 : ((bad_lbl == 1) ? 3 : ((bad_ds == 1) ? 4 : 0))) in
  let hdr_b = (bad_sys == 1) ? 5 : ((bad_dl == 1) ? 6 : ((bad_ver == 1) ? 7 : ((bad_align == 1) ? 8 : 0))) in
  let hdr_err = (hdr_a != 0) ? hdr_a : hdr_b in

  let s4 = w(s3, 7901, hdr_err) in
  let s5 = w(s4, 7902, dir_start + dir_len) in
  let s6 = w(s5, 7903, ecnt_cap) in
  iterate(dir_entry_step, 8, s6, 0);

fn log_vec(s:ints, idx:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_lif(s, buf_len) in
  let got_err = r(s1, 7901) in
  let ok = (got_err == exp_err) ? 1 : 0 in
  let passed = r(s1, 7910) in
  let is_fail = (ok == 0) ? 1 : 0 in
  let fail_a = (is_fail == 1) ? ((idx <= 22) ? 1 : 0) : 0 in
  let fail_b = (is_fail == 1) ? ((idx >= 23) ? 1 : 0) : 0 in
  let s2 = w(s1, 8 + idx - 1, ok) in
  let s3 = w(s2, 52 + idx - 1, got_err) in
  let s4 = w(s3, 7910, passed + ok) in
  let s5 = wr_if(s4, fail_a, 7911, 0) in
  wr_if(s5, fail_b, 7912, 0);

// --- Group A: 22 valid/boundary vectors ---
fn t01(s:ints) -> ints = let a = build_valid(s) in log_vec(a, 1, 256, 0);
fn t02(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 20, 0) in log_vec(a1, 2, 256, 0); // ver = 0
fn t03(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be_u16(a, 8, 2) in let a2 = wr_u32be_u16(a1, 16, 1) in log_vec(a2, 3, 256, 0); // min ds=2 dl=1
fn t04(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be_u16(a, 8, 100) in let a2 = wr_u32be_u16(a1, 16, 50) in log_vec(a2, 4, 256, 0);
fn t05(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be_u16(a, 8, 32767) in let a2 = wr_u32be_u16(a1, 16, 32768) in log_vec(a2, 5, 256, 0); // sum = 65535
fn t06(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 2, 32) in let a2 = wr_u8(a1, 3, 32) in let a3 = wr_u8(a2, 4, 32) in let a4 = wr_u8(a3, 5, 32) in let a5 = wr_u8(a4, 6, 32) in let a6 = wr_u8(a5, 7, 32) in log_vec(a6, 6, 256, 0); // all spaces label
fn t07(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 2, 65) in let a2 = wr_u8(a1, 3, 90) in let a3 = wr_u8(a2, 4, 48) in let a4 = wr_u8(a3, 5, 57) in let a5 = wr_u8(a4, 6, 77) in let a6 = wr_u8(a5, 7, 53) in log_vec(a6, 7, 256, 0); // "AZ09M5"
fn t08(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in log_vec(a1, 8, 288, 0); // 1 dir entry
fn t09(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 57888, 6, 10) in log_vec(a1, 9, 288, 0); // 0xE220 HP-71 file
fn t10(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 2) in let a2 = wr_dir_entry(a1, 1, 65535, 0, 0) in log_vec(a2, 10, 320, 0); // entry + 0xFFFF sentinel
fn t11(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 65535, 0, 0) in log_vec(a1, 11, 288, 0); // sentinel only
fn t12(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 4) in let a2 = wr_dir_entry(a1, 1, 2, 10, 5) in log_vec(a2, 12, 320, 0); // 2 entries
fn t13(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in log_vec(a3, 13, 352, 0); // 3 entries
fn t14(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in let a4 = wr_dir_entry(a3, 3, 1, 9, 1) in log_vec(a4, 14, 384, 0); // 4 entries
fn t15(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 65535, 65535) in log_vec(a1, 15, 288, 0); // max u16 start/num
fn t16(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 14, 65535) in log_vec(a1, 16, 256, 0); // reserved field ignored
fn t17(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 0, 6, 1) in log_vec(a1, 17, 288, 0); // purged entry type 0x0000
fn t18(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in let a4 = wr_dir_entry(a3, 4 - 1, 1, 9, 1) in let a5 = wr_dir_entry(a4, 4, 65535, 0, 0) in log_vec(a5, 18, 416, 0); // 5 entries
fn t19(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in let a4 = wr_dir_entry(a3, 3, 1, 9, 1) in let a5 = wr_dir_entry(a4, 4, 1, 10, 1) in let a6 = wr_dir_entry(a5, 5, 1, 11, 1) in log_vec(a6, 19, 448, 0); // 6 entries
fn t20(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in let a4 = wr_dir_entry(a3, 3, 1, 9, 1) in let a5 = wr_dir_entry(a4, 4, 1, 10, 1) in let a6 = wr_dir_entry(a5, 5, 1, 11, 1) in let a7 = wr_dir_entry(a6, 6, 1, 12, 1) in log_vec(a7, 20, 480, 0); // 7 entries
fn t21(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_dir_entry(a, 0, 1, 6, 1) in let a2 = wr_dir_entry(a1, 1, 1, 7, 1) in let a3 = wr_dir_entry(a2, 2, 1, 8, 1) in let a4 = wr_dir_entry(a3, 3, 1, 9, 1) in let a5 = wr_dir_entry(a4, 4, 1, 10, 1) in let a6 = wr_dir_entry(a5, 5, 1, 11, 1) in let a7 = wr_dir_entry(a6, 6, 1, 12, 1) in let a8 = wr_dir_entry(a7, 7, 65535, 0, 0) in log_vec(a8, 21, 512, 0); // 8 entries (cap)
fn t22(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be_u16(a, 8, 5) in let a2 = wr_u32be_u16(a1, 16, 5) in let a3 = wr_dir_entry(a2, 0, 1, 10, 1) in log_vec(a3, 22, 288, 0); // exact start == dir_start + dir_length

// --- Group B: 22 rejection vectors ---
// err 1: truncated
fn t23(s:ints) -> ints = let b1 = clear_buf(s) in log_vec(b1, 23, 0, 1);
fn t24(s:ints) -> ints = let b1 = build_valid(s) in log_vec(b1, 24, 255, 1);
// err 2: bad lif_id
fn t25(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 0, 0) in log_vec(b2, 25, 256, 2);
fn t26(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 0, 32769) in log_vec(b2, 26, 256, 2);
// err 3: bad volume_label
fn t27(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 2, 97) in log_vec(b2, 27, 256, 3); // lowercase 'a'
fn t28(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 7, 45) in log_vec(b2, 28, 256, 3); // '-'
fn t29(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 4, 0) in log_vec(b2, 29, 256, 3);  // NUL
// err 4: bad dir_start
fn t30(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be_u16(b1, 8, 1) in log_vec(b2, 30, 256, 4); // < 2
fn t31(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be_raw(b1, 8, 128, 0, 0, 2) in log_vec(b2, 31, 256, 4); // bit-31 overflow
// err 5: bad sys_id
fn t32(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 12, 0) in log_vec(b2, 32, 256, 5);
fn t33(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 12, 8192) in log_vec(b2, 33, 256, 5);
// err 6: bad dir_length
fn t34(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be_u16(b1, 16, 0) in log_vec(b2, 34, 256, 6); // zero
fn t35(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be_raw(b1, 16, 0, 1, 0, 4) in log_vec(b2, 35, 256, 6); // hi16 nz
fn t36(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be_u16(b1, 8, 32768) in let b3 = wr_u32be_u16(b2, 16, 32768) in log_vec(b3, 36, 256, 6); // sum = 65536
// err 7: bad version
fn t37(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 20, 2) in log_vec(b2, 37, 256, 7);
// err 8: misaligned/truncated directory entry
fn t38(s:ints) -> ints = let b1 = build_valid(s) in log_vec(b1, 38, 257, 8);
fn t39(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 6, 1) in log_vec(b2, 39, 287, 8);
// err 9: bad dir entry filename
fn t40(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 6, 1) in let b3 = wr_u8(b2, 256, 122) in log_vec(b3, 40, 288, 9); // 'z'
fn t41(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 6, 1) in let b3 = wr_u8(b2, 265, 95) in log_vec(b3, 41, 288, 9); // '_'
// err 10: OOB start_sector / invalid num_sectors
fn t42(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 5, 1) in log_vec(b2, 42, 288, 10); // start < dir_end (6)
fn t43(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 6, 0) in log_vec(b2, 43, 288, 10); // num_sectors == 0
fn t44(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_dir_entry(b1, 0, 1, 6, 1) in let b3 = wr_u32be_raw(b2, 268, 128, 0, 0, 6) in log_vec(b3, 44, 288, 10); // bit-31 overflow

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7910) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let a_ok = r(s, 7911) in
  let b_ok = r(s, 7912) in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, a_ok) in
  let s6 = w(s5, 5, b_ok) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1279870513);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s0a = w(s0, 7911, 1) in
  let s0b = w(s0a, 7912, 1) in
  let s1 = run_batch1(s0b) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  __finalize(s4);
