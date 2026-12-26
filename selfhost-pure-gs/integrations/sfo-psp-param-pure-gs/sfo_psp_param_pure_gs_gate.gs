// PlayStation PSP/PS3 PARAM.SFO 20-byte header & 16-byte index entry table validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..2047    : PARAM.SFO byte buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 20)
//                2=ERR_MAGIC (bytes 0..3 != "\0PSF")
//                3=ERR_VERSION (version not in {0x0100, 0x0101})
//                4=ERR_ENTRIES (tables_entries < 1 || > 64)
//                5=ERR_KEY_TABLE (key_table_start < 20 + n*16 || > data_table_start)
//                6=ERR_DATA_TABLE (data_table_start > buf_len)
//                7=ERR_KEY_OFF (key_offset >= data_table_start - key_table_start)
//                8=ERR_DATA_FMT (data_fmt not in {0x0004, 0x0204, 0x0404})
//                9=ERR_DATA_LEN (data_len > data_max_len)
//                10=ERR_DATA_OFF (data_offset + data_max_len > buf_len - data_table_start)
//                11=ERR_U31_OVF (LE32 byte[3] >= 128)
//   7802       : version
//   7803       : key_table_start
//   7804       : data_table_start
//   7805       : tables_entries
//   7806       : key_avail (data_table_start - key_table_start)
//   7807       : data_avail (buf_len - data_table_start)
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(__l_clr_step, 2048, s, 0);

fn __l_set_err(s:ints, code:int) -> ints =
  r(s, 7800) == 1 ? w(w(s, 7800, 0), 7801, code) : s;

fn __l_put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn __l_put_le32(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 256 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn __l_put_le32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn __l_write_hdr(s:ints, ver:int, kt:int, dt:int, n:int) -> ints =
  let s1 = w(w(w(w(s, 0, 0), 1, 80), 2, 83), 3, 70) in
  let s2 = __l_put_le32(s1, 4, ver) in
  let s3 = __l_put_le32(s2, 8, kt) in
  let s4 = __l_put_le32(s3, 12, dt) in
  __l_put_le32(s4, 16, n);

fn __l_write_entry(s:ints, idx:int, k_off:int, fmt:int, dlen:int, dmax:int, doff:int) -> ints =
  let base = 20 + idx * 16 in
  let s1 = __l_put_le16(s, base, k_off) in
  let s2 = __l_put_le16(s1, base + 2, fmt) in
  let s3 = __l_put_le32(s2, base + 4, dlen) in
  let s4 = __l_put_le32(s3, base + 8, dmax) in
  __l_put_le32(s4, base + 12, doff);

fn le16(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn le32_u31(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : (r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216);

fn fmt_ok(fmt:int) -> int =
  (fmt == 4 || fmt == 516 || fmt == 1028) ? 1 : 0;

fn __l_entry_err(s:ints, idx:int) -> int =
  let base = 20 + idx * 16 in
  let k_off = le16(s, base) in
  let fmt = le16(s, base + 2) in
  let dlen = le32_u31(s, base + 4) in
  let dmax = le32_u31(s, base + 8) in
  let doff = le32_u31(s, base + 12) in
  let k_avail = r(s, 7806) in
  let d_avail = r(s, 7807) in
  (dlen < 0 || dmax < 0 || doff < 0) ? 11 :
  (k_off >= k_avail ? 7 :
  (fmt_ok(fmt) == 0 ? 8 :
  (dlen > dmax ? 9 :
  (doff > d_avail ? 10 :
  (dmax > (d_avail - doff) ? 10 : 0)))));

fn __l_walk_step(s:ints, i:int, n:int) -> ints =
  (r(s, 7800) == 1 && i < n) ?
    (let e = __l_entry_err(s, i) in e == 0 ? s : w(w(s, 7800, 0), 7801, e)) :
    s;

fn __l_validate_entries(s:ints, n:int) -> ints =
  iterate(__l_walk_step, 64, s, n);

fn __l_parse_sfo(s:ints, buf_len:int) -> ints =
  let m_ok = (r(s, 0) == 0 && r(s, 1) == 80 && r(s, 2) == 83 && r(s, 3) == 70) ? 1 : 0 in
  let ver = le32_u31(s, 4) in
  let kt = le32_u31(s, 8) in
  let dt = le32_u31(s, 12) in
  let n = le32_u31(s, 16) in
  let s1 = w(w(w(w(s, 7802, ver), 7803, kt), 7804, dt), 7805, n) in
  let hdr_e =
    m_ok == 0 ? 2 :
    ((ver < 0 || kt < 0 || dt < 0 || n < 0) ? 11 :
    ((ver != 257 && ver != 256) ? 3 :
    ((n < 1 || n > 64) ? 4 :
    (kt < (20 + n * 16) ? 5 :
    (dt > buf_len ? 6 :
    (kt > dt ? 5 : 0)))))) in
  let s2 = hdr_e == 0 ? w(w(s1, 7806, dt - kt), 7807, buf_len - dt) : w(w(s1, 7800, 0), 7801, hdr_e) in
  hdr_e == 0 ? __l_validate_entries(s2, n) : s2;

fn validate_sfo(s:ints, buf_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 20 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_sfo(s0, buf_len);

// Standard valid single-entry fixture: buf_len=64, ver=0x101, kt=36, dt=48, n=1
fn __l_basic(s:ints) -> ints =
  let s1 = clr_buf(s) in
  let s2 = __l_write_hdr(s1, 257, 36, 48, 1) in
  __l_write_entry(s2, 0, 0, 516, 4, 8, 0);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

fn __l_fill_64_step(s:ints, i:int, ctx:int) -> ints =
  __l_write_entry(s, i, i, 1028, 4, 4, i * 4);
fn __l_fill_64(s:ints) -> ints = iterate(__l_fill_64_step, 64, s, 0);

fn __l_mk_3entry(s:ints) -> ints =
  let s1 = clr_buf(s) in
  let s2 = __l_write_hdr(s1, 257, 68, 100, 3) in
  let s3 = __l_write_entry(s2, 0, 0, 516, 10, 16, 0) in
  let s4 = __l_write_entry(s3, 1, 8, 1028, 4, 4, 16) in
  __l_write_entry(s4, 2, 16, 4, 20, 32, 20);

fn __l_mk_64entry(s:ints) -> ints =
  let s1 = clr_buf(s) in
  let s2 = __l_write_hdr(s1, 257, 1044, 1108, 64) in
  __l_fill_64(s2);

// Group 1: Header, Magic, Version, Entry count, Table start bounds (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_sfo(__l_basic(s), 64), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 256, 36, 48, 1), 64), 2, 1, 0);
fn __l_t3(s:ints) -> ints = __l_rec(validate_sfo(__l_basic(s), 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_sfo(__l_basic(s), 19), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_sfo(w(__l_basic(s), 0, 1), 64), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_sfo(w(__l_basic(s), 1, 81), 64), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_sfo(w(__l_basic(s), 2, 84), 64), 7, 0, 2);
fn __l_t8(s:ints) -> ints = __l_rec(validate_sfo(w(__l_basic(s), 3, 71), 64), 8, 0, 2);
fn __l_t9(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 258, 36, 48, 1), 64), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 0, 36, 48, 1), 64), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 36, 48, 0), 64), 11, 0, 4);
fn __l_t12(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 36, 48, 65), 64), 12, 0, 4);
fn __l_t13(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 35, 48, 1), 64), 13, 0, 5);
fn __l_t14(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 49, 48, 1), 64), 14, 0, 5);
fn __l_t15(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 36, 65, 1), 64), 15, 0, 6);

fn __l_group1(s:ints) -> ints =
  let s1 = __l_t1(s) in
  let s2 = __l_t2(s1) in
  let s3 = __l_t3(s2) in
  let s4 = __l_t4(s3) in
  let s5 = __l_t5(s4) in
  let s6 = __l_t6(s5) in
  let s7 = __l_t7(s6) in
  let s8 = __l_t8(s7) in
  let s9 = __l_t9(s8) in
  let s10 = __l_t10(s9) in
  let s11 = __l_t11(s10) in
  let s12 = __l_t12(s11) in
  let s13 = __l_t13(s12) in
  let s14 = __l_t14(s13) in
  __l_t15(s14);

// Group 2: Index entry fields, formats, offsets, lengths, bit-31 overflow (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 4, 1, 1, 0, 128), 64), 16, 0, 11);
fn __l_t17(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 8, 36, 0, 0, 128), 64), 17, 0, 11);
fn __l_t18(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 12, 48, 0, 0, 128), 64), 18, 0, 11);
fn __l_t19(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 16, 1, 0, 0, 128), 64), 19, 0, 11);
fn __l_t20(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 4, 4, 8, 0), 64), 20, 1, 0);
fn __l_t21(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 1028, 4, 4, 0), 64), 21, 1, 0);
fn __l_t22(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 0, 4, 8, 0), 64), 22, 0, 8);
fn __l_t23(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 512, 4, 8, 0), 64), 23, 0, 8);
fn __l_t24(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 1024, 4, 8, 0), 64), 24, 0, 8);
fn __l_t25(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 12, 516, 4, 8, 0), 64), 25, 0, 7);
fn __l_t26(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 11, 516, 4, 8, 0), 64), 26, 1, 0);
fn __l_t27(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 9, 8, 0), 64), 27, 0, 9);
fn __l_t28(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 4, 8, 17), 64), 28, 0, 10);
fn __l_t29(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 4, 9, 8), 64), 29, 0, 10);
fn __l_t30(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 8, 8, 8), 64), 30, 1, 0);

fn __l_group2(s:ints) -> ints =
  let s1 = __l_t16(s) in
  let s2 = __l_t17(s1) in
  let s3 = __l_t18(s2) in
  let s4 = __l_t19(s3) in
  let s5 = __l_t20(s4) in
  let s6 = __l_t21(s5) in
  let s7 = __l_t22(s6) in
  let s8 = __l_t23(s7) in
  let s9 = __l_t24(s8) in
  let s10 = __l_t25(s9) in
  let s11 = __l_t26(s10) in
  let s12 = __l_t27(s11) in
  let s13 = __l_t28(s12) in
  let s14 = __l_t29(s13) in
  __l_t30(s14);

// Group 3: Entry overflow, multi-entry walks, exact boundary & 64-entry fixture (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 24, 1, 0, 0, 128), 64), 31, 0, 11);
fn __l_t32(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 28, 1, 0, 0, 128), 64), 32, 0, 11);
fn __l_t33(s:ints) -> ints = __l_rec(validate_sfo(__l_put_le32_raw(__l_basic(s), 32, 0, 0, 0, 128), 64), 33, 0, 11);
fn __l_t34(s:ints) -> ints = __l_rec(validate_sfo(__l_write_hdr(__l_basic(s), 257, 36, 36, 1), 64), 34, 0, 7);
fn __l_t35(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 0, 0, 16), 64), 35, 1, 0);
fn __l_t36(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_basic(s), 0, 0, 516, 0, 1, 16), 64), 36, 0, 10);
fn __l_t37(s:ints) -> ints = __l_rec(validate_sfo(__l_mk_3entry(s), 152), 37, 1, 0);
fn __l_t38(s:ints) -> ints = __l_rec(validate_sfo(__l_mk_3entry(s), 151), 38, 0, 10);
fn __l_t39(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_mk_3entry(s), 2, 32, 4, 20, 32, 20), 152), 39, 0, 7);
fn __l_t40(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_mk_3entry(s), 2, 16, 772, 20, 32, 20), 152), 40, 0, 8);
fn __l_t41(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_mk_3entry(s), 1, 8, 1028, 5, 4, 16), 152), 41, 0, 9);
fn __l_t42(s:ints) -> ints = __l_rec(validate_sfo(__l_mk_64entry(s), 1364), 42, 1, 0);
fn __l_t43(s:ints) -> ints = __l_rec(validate_sfo(__l_mk_64entry(s), 1363), 43, 0, 10);
fn __l_t44(s:ints) -> ints = __l_rec(validate_sfo(__l_write_entry(__l_mk_64entry(s), 63, 64, 1028, 4, 4, 252), 1364), 44, 0, 7);

fn __l_group3(s:ints) -> ints =
  let s1 = __l_t31(s) in
  let s2 = __l_t32(s1) in
  let s3 = __l_t33(s2) in
  let s4 = __l_t34(s3) in
  let s5 = __l_t35(s4) in
  let s6 = __l_t36(s5) in
  let s7 = __l_t37(s6) in
  let s8 = __l_t38(s7) in
  let s9 = __l_t39(s8) in
  let s10 = __l_t40(s9) in
  let s11 = __l_t41(s10) in
  let s12 = __l_t42(s11) in
  let s13 = __l_t43(s12) in
  __l_t44(s13);

fn __l_sum_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 5264198);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
