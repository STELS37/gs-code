// Standalone Pure-GS Zero-Libc Godot Engine PCK Resource Pack Header Guard Gate
//
// Godot PCK header framing (Little-Endian):
//   0..3   (4B): ASCII magic "GDPC" (0x47, 0x44, 0x50, 0x43)
//   4..7   (4B): LE32 format_version in {1, 2} (bit-31 == 0)
//   8..11  (4B): LE32 engine_major in [2, 4] (bit-31 == 0)
//   12..15 (4B): LE32 engine_minor <= 20 (bit-31 == 0)
//   16..19 (4B): LE32 engine_patch <= 50 (bit-31 == 0)
//   v1 (buf_len >= 88):
//     20..83 (64B): 16 reserved LE32 words, all == 0
//     84..87 (4B):  LE32 file_count in [1, 32]
//   v2 (buf_len >= 96):
//     20..23 (4B):  LE32 flags (only low bit 0x01 allowed)
//     24..31 (8B):  LE64 file_base (hi==0, bit-31==0, 96 <= file_base <= buf_len)
//     32..91 (60B): reserved, all == 0
//     92..95 (4B):  LE32 file_count in [1, 32]
//   Entry walk (flat single iterate, no nested iterate):
//     LE32 path_len in [1, 128]
//     path_len bytes printable ASCII (0x20..0x7E), reject '/', '\\', '..', control
//     LE64 file_offset (hi==0, bit-31==0)
//     LE64 file_size (hi==0, bit-31==0, file_offset + file_size <= buf_len)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1195659331 = 0x47445043 "GDPC")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..11], input bytes at s[64..1087] (1024-byte buffer):
//   s[0]=buf_len, s[1]=err, s[2]=pos, s[3]=entry_idx, s[4]=file_count,
//   s[5]=mode (0=entry_hdr, 1=path_byte, 2=entry_footer, 3=done),
//   s[6]=cur_plen, s[7]=cur_pidx, s[8]=prev_dot, s[9]=rsv_bad, s[10]=rsv_start

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn w_le32(s:ints, off:int, val:int) -> ints =
  let b0 = val & 255 in
  let b1 = (val / 256) & 255 in
  let b2 = (val / 65536) & 255 in
  let b3 = (val / 16777216) & 255 in
  bset(bset(bset(bset(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 1024, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 1, code), 5, 3);

fn le32_hi_bit(s:ints, off:int) -> int =
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b3 >= 128 ? 1 : 0;

fn rd_le32_pos(s:ints, off:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

fn u32_nz(s:ints, off:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  (b0 + b1 + b2 + b3) > 0 ? 1 : 0;

fn rsv_step(s:ints, i:int) -> ints =
  let st = ints_get(s, 10, 0) in
  let bad = ints_get(s, 9, 0) in
  let b = ints_get(s, 64 + st + i, 0) in
  ints_set(s, 9, b != 0 ? 1 : bad);

fn walk_hdr(s:ints, buf_len:int, pos:int) -> ints =
  let plen_hi = pos + 4 <= buf_len ? le32_hi_bit(s, pos) : 0 in
  let plen = pos + 4 <= buf_len ? rd_le32_pos(s, pos) : 0 in
  pos + 4 > buf_len ? fail_with(s, 11) :
  (plen_hi == 1 || plen < 1 || plen > 128) ? fail_with(s, 9) :
  pos + 4 + plen > buf_len ? fail_with(s, 11) :
  ints_set(ints_set(ints_set(ints_set(ints_set(s, 2, pos + 4), 5, 1), 6, plen), 7, 0), 8, 0);

fn walk_path_byte(s:ints, pos:int) -> ints =
  let plen = ints_get(s, 6, 0) in
  let pidx = ints_get(s, 7, 0) in
  let pdot = ints_get(s, 8, 0) in
  let b = ints_get(s, 64 + pos + pidx, 0) in
  let is_dot = b == 46 ? 1 : 0 in
  let bad = (b < 32 || b > 126 || b == 47 || b == 92 || (pdot == 1 && is_dot == 1)) ? 1 : 0 in
  let npidx = pidx + 1 in
  bad == 1 ? fail_with(s, 10) :
  npidx == plen ? ints_set(ints_set(s, 2, pos + plen), 5, 2) :
  ints_set(ints_set(s, 7, npidx), 8, is_dot);

fn walk_footer(s:ints, buf_len:int, pos:int) -> ints =
  let eidx = ints_get(s, 3, 0) in
  let fcnt = ints_get(s, 4, 0) in
  let off_hi = pos + 16 <= buf_len ? le32_hi_bit(s, pos) : 0 in
  let off_nz = pos + 16 <= buf_len ? u32_nz(s, pos + 4) : 0 in
  let off_lo = pos + 16 <= buf_len ? rd_le32_pos(s, pos) : 0 in
  let sz_hi = pos + 16 <= buf_len ? le32_hi_bit(s, pos + 8) : 0 in
  let sz_nz = pos + 16 <= buf_len ? u32_nz(s, pos + 12) : 0 in
  let sz_lo = pos + 16 <= buf_len ? rd_le32_pos(s, pos + 8) : 0 in
  let neidx = eidx + 1 in
  pos + 16 > buf_len ? fail_with(s, 11) :
  (off_hi == 1 || off_nz == 1 || sz_hi == 1 || sz_nz == 1) ? fail_with(s, 12) :
  (off_lo > buf_len || sz_lo > (buf_len - off_lo)) ? fail_with(s, 12) :
  ints_set(ints_set(ints_set(s, 2, pos + 16), 3, neidx), 5, neidx == fcnt ? 3 : 0);

fn walk_step(s:ints, i:int) -> ints =
  let mode = ints_get(s, 5, 3) in
  let buf_len = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  mode == 3 ? s :
  mode == 0 ? walk_hdr(s, buf_len, pos) :
  mode == 1 ? walk_path_byte(s, pos) :
  walk_footer(s, buf_len, pos);

fn start_walk(s:ints, start_pos:int, fcnt:int) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 2, start_pos), 3, 0), 4, fcnt), 5, 0) in
  iterate(walk_step, 1100, s1);

fn check_v1(s:ints, buf_len:int) -> ints =
  let s1 = iterate(rsv_step, 64, ints_set(ints_set(s, 9, 0), 10, 20)) in
  let rsv_bad = ints_get(s1, 9, 0) in
  let fc_hi = le32_hi_bit(s1, 84) in
  let fcnt = rd_le32_pos(s1, 84) in
  rsv_bad == 1 ? fail_with(s1, 5) :
  (fc_hi == 1 || fcnt < 1 || fcnt > 32) ? fail_with(s1, 8) :
  start_walk(s1, 88, fcnt);

fn check_v2(s:ints, buf_len:int) -> ints =
  let fl0 = ints_get(s, 64 + 20, 0) in
  let fl_bad = ((fl0 & 254) != 0 || ints_get(s, 85, 0) != 0 || ints_get(s, 86, 0) != 0 || ints_get(s, 87, 0) != 0) ? 1 : 0 in
  let fb_hi = le32_hi_bit(s, 24) in
  let fb_w1 = u32_nz(s, 28) in
  let fb_lo = rd_le32_pos(s, 24) in
  let s1 = iterate(rsv_step, 60, ints_set(ints_set(s, 9, 0), 10, 32)) in
  let rsv_bad = ints_get(s1, 9, 0) in
  let fc_hi = le32_hi_bit(s1, 92) in
  let fcnt = rd_le32_pos(s1, 92) in
  fl_bad == 1 ? fail_with(s1, 6) :
  (fb_hi == 1 || fb_w1 == 1 || fb_lo < 96 || fb_lo > buf_len) ? fail_with(s1, 7) :
  rsv_bad == 1 ? fail_with(s1, 5) :
  (fc_hi == 1 || fcnt < 1 || fcnt > 32) ? fail_with(s1, 8) :
  start_walk(s1, 96, fcnt);

fn parse_pck(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  let m0 = ints_get(s1, 64, 0) in
  let m1 = ints_get(s1, 65, 0) in
  let m2 = ints_get(s1, 66, 0) in
  let m3 = ints_get(s1, 67, 0) in
  let mag_ok = (m0 == 71 && m1 == 68 && m2 == 80 && m3 == 67) ? 1 : 0 in
  let v_hi = le32_hi_bit(s1, 4) in
  let ver = rd_le32_pos(s1, 4) in
  let maj_hi = le32_hi_bit(s1, 8) in
  let maj = rd_le32_pos(s1, 8) in
  let min_hi = le32_hi_bit(s1, 12) in
  let minv = rd_le32_pos(s1, 12) in
  let pat_hi = le32_hi_bit(s1, 16) in
  let pat = rd_le32_pos(s1, 16) in
  buf_len < 88 ? fail_with(s1, 1) :
  mag_ok == 0 ? fail_with(s1, 2) :
  (v_hi == 1 || (ver != 1 && ver != 2)) ? fail_with(s1, 3) :
  (maj_hi == 1 || maj < 2 || maj > 4 || min_hi == 1 || minv > 20 || pat_hi == 1 || pat > 50) ? fail_with(s1, 4) :
  ver == 1 ? check_v1(s1, buf_len) :
  buf_len < 96 ? fail_with(s1, 1) :
  check_v2(s1, buf_len);

fn w_entry_a(s:ints, pos:int, off:int, sz:int) -> ints =
  // 1-byte path "a" -> 4 + 1 + 16 = 21 bytes
  let s1 = w_le32(s, pos, 1) in
  let s2 = bset(s1, pos + 4, 97) in
  let s3 = w_le32(s2, pos + 5, off) in
  let s4 = w_le32(s3, pos + 9, 0) in
  let s5 = w_le32(s4, pos + 13, sz) in
  w_le32(s5, pos + 17, 0);

fn w_entry_ab(s:ints, pos:int, off:int, sz:int) -> ints =
  // 5-byte path "a.bin" -> 4 + 5 + 16 = 25 bytes
  let s1 = w_le32(s, pos, 5) in
  let s2 = bset(bset(bset(bset(bset(s1, pos + 4, 97), pos + 5, 46), pos + 6, 98), pos + 7, 105), pos + 8, 110) in
  let s3 = w_le32(s2, pos + 9, off) in
  let s4 = w_le32(s3, pos + 13, 0) in
  let s5 = w_le32(s4, pos + 17, sz) in
  w_le32(s5, pos + 21, 0);

fn std_pck_v1(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(bset(bset(s1, 0, 71), 1, 68), 2, 80), 3, 67) in // "GDPC"
  let s3 = w_le32(s2, 4, 1) in   // format_version = 1
  let s4 = w_le32(s3, 8, 3) in   // major = 3
  let s5 = w_le32(s4, 12, 5) in  // minor = 5
  let s6 = w_le32(s5, 16, 1) in  // patch = 1
  let s7 = w_le32(s6, 84, 1) in  // file_count = 1
  w_entry_ab(s7, 88, 113, 0);    // total = 88 + 25 = 113

fn std_pck_v2(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(bset(bset(s1, 0, 71), 1, 68), 2, 80), 3, 67) in // "GDPC"
  let s3 = w_le32(s2, 4, 2) in   // format_version = 2
  let s4 = w_le32(s3, 8, 4) in   // major = 4
  let s5 = w_le32(s4, 12, 2) in  // minor = 2
  let s6 = w_le32(s5, 16, 1) in  // patch = 1
  let s7 = w_le32(s6, 20, 0) in  // flags = 0
  let s8 = w_le32(s7, 24, 96) in // file_base = 96
  let s9 = w_le32(s8, 92, 1) in  // file_count = 1
  w_entry_ab(s9, 96, 121, 0);    // total = 96 + 25 = 121

fn fill_e_step(s:ints, i:int) -> ints =
  w_entry_a(s, 88 + i * 21, 0, 0);

fn fill_x_step(s:ints, i:int) -> ints =
  bset(s, 92 + i, 120); // 'x'

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, Version, Engine Version, Header Fields (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 113), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_pck(std_pck_v2(s), 121), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 0), 2, 1);
fn t04(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 87), 3, 1);
fn t05(s:ints) -> ints = expect_err(parse_pck(std_pck_v2(s), 95), 4, 1);
fn t06(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 0, 88), 113), 5, 2);
fn t07(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 3, 68), 113), 6, 2);
fn t08(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 4, 0), 113), 7, 3);
fn t09(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 4, 3), 113), 8, 3);
fn t10(s:ints) -> ints =
  expect_err(parse_pck(bset(w_le32(std_pck_v1(s), 4, 1), 7, 128), 113), 9, 3);
fn t11(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 8, 1), 113), 10, 4);
fn t12(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 8, 2), 113), 11, 0);
fn t13(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 8, 5), 113), 12, 4);
fn t14(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 12, 21), 113), 13, 4);
fn t15(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 16, 51), 113), 14, 4);
fn t16(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 50, 1), 113), 15, 5);
fn t17(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v2(s), 20, 1), 121), 16, 0);
fn t18(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v2(s), 20, 2), 121), 17, 6);
fn t19(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v2(s), 24, 95), 121), 18, 7);
fn t20(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v2(s), 24, 122), 121), 19, 7);
fn t21(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v2(s), 60, 1), 121), 20, 5);

// Group B: file_count, Entry Walk, Path Security, Bounds & Overflow (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 84, 0), 113), 21, 8);
fn t23(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 84, 33), 113), 22, 8);
fn t24(s:ints) -> ints =
  expect_err(parse_pck(bset(w_le32(std_pck_v1(s), 84, 1), 87, 128), 113), 23, 8);
fn t25(s:ints) -> ints =
  // 32 minimal entries "a" (88 + 32*21 = 760)
  let s1 = iterate(fill_e_step, 32, w_le32(std_pck_v1(s), 84, 32)) in
  expect_err(parse_pck(s1, 760), 24, 0);
fn t26(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 88, 0), 113), 25, 9);
fn t27(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 88, 129), 300), 26, 9);
fn t28(s:ints) -> ints =
  expect_err(parse_pck(bset(w_le32(std_pck_v1(s), 88, 1), 91, 128), 113), 27, 9);
fn t29(s:ints) -> ints =
  // Max path_len=128 (88 + 4 + 128 + 16 = 236)
  let s1 = iterate(fill_x_step, 128, w_le32(std_pck_v1(s), 88, 128)) in
  let s2 = w_le32(w_le32(w_le32(w_le32(s1, 220, 0), 224, 0), 228, 0), 232, 0) in
  expect_err(parse_pck(s2, 236), 28, 0);
fn t30(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 93, 47), 113), 29, 10);  // '/'
fn t31(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 93, 92), 113), 30, 10);  // '\\'
fn t32(s:ints) -> ints =
  let s1 = bset(bset(std_pck_v1(s), 92, 46), 93, 46) in // ".."
  expect_err(parse_pck(s1, 113), 31, 10);
fn t33(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 93, 7), 113), 32, 10);   // BEL
fn t34(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 93, 128), 113), 33, 10); // 0x80
fn t35(s:ints) -> ints =
  let s1 = bset(w_entry_a(std_pck_v1(s), 88, 0, 0), 92, 46) in // single dot "."
  expect_err(parse_pck(s1, 109), 34, 0);
fn t36(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 91), 35, 11);
fn t37(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 95), 36, 11);
fn t38(s:ints) -> ints = expect_err(parse_pck(std_pck_v1(s), 112), 37, 11);
fn t39(s:ints) -> ints = expect_err(parse_pck(w_le32(std_pck_v1(s), 101, 1), 113), 38, 12);
fn t40(s:ints) -> ints = expect_err(parse_pck(bset(std_pck_v1(s), 108, 128), 113), 39, 12);
fn t41(s:ints) -> ints =
  expect_err(parse_pck(w_entry_ab(std_pck_v1(s), 88, 110, 10), 113), 40, 12);
fn t42(s:ints) -> ints =
  // Multi-entry v2: 2 entries at 96..116 (21B) and 117..141 (25B), data at 142..157 (16B)
  let s1 = w_le32(std_pck_v2(s), 92, 2) in
  let s2 = w_entry_a(s1, 96, 142, 8) in
  let s3 = w_entry_ab(s2, 117, 150, 8) in
  expect_err(parse_pck(s3, 158), 41, 0);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1195659331);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
