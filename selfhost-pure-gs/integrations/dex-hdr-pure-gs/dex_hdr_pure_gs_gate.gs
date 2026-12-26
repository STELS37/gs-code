// Autonomous deterministic Pure-GS zero-libc Android DEX header & security verifier gate.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; overflow & bounds checked directly on unsigned bytes.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..1023]    : input byte buffer (0..255 per cell)
//   s[7900..7911] : parser outputs
//     7900: err (0=OK)
//     7901: dex_ver (35..40)
//     7902: file_size
//     7903: header_size
//     7904: map_off
//     7905: total_id_count
//     7906: prev_end (after class_defs)
//     7907: data_end
//     7908: link_size
//     7909: link_off
//     7910: data_off
//     7911: data_size
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: magic_hdr_ok (1..16), 7941: endian_map_ok (17..30), 7942: tables_sec_ok (31..44)
//     7943: magic (0x44455830 = 1145395248 "DEX0")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s);

fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr4(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn __l_u32_join(b0:int, b1:int, b2:int, b3:int) -> int =
  b3 != 0 ? (0 - 1) : (b0 + (b1 * 256) + (b2 * 65536));
fn __l_u32_3(b0:int, b1:int, b2:int, s:ints, off:int) -> int =
  __l_u32_join(b0, b1, b2, r(s, off + 3));
fn __l_u32_2(b0:int, b1:int, s:ints, off:int) -> int =
  __l_u32_3(b0, b1, r(s, off + 2), s, off);
fn __l_u32_1(b0:int, s:ints, off:int) -> int =
  __l_u32_2(b0, r(s, off + 1), s, off);
fn rd4_safe(s:ints, off:int) -> int = __l_u32_1(r(s, off), s, off);

fn __l_eq4_d(ok:int, a:int, b:int) -> int = (ok != 0 && a == b) ? 1 : 0;
fn __l_eq4_c(s:ints, off:int, ok:int, b2:int, b3:int) -> int =
  __l_eq4_d((ok != 0 && r(s, off + 2) == b2) ? 1 : 0, r(s, off + 3), b3);
fn __l_eq4_b(s:ints, off:int, ok:int, b1:int, b2:int, b3:int) -> int =
  __l_eq4_c(s, off, (ok != 0 && r(s, off + 1) == b1) ? 1 : 0, b2, b3);
fn eq4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  __l_eq4_b(s, off, r(s, off) == b0 ? 1 : 0, b1, b2, b3);

fn reset_out(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0),
    7904, 0), 7905, 0), 7906, 112), 7907, 0),
    7908, 0), 7909, 0), 7910, 0), 7911, 0);

// === Link section (after data) ===
fn __l_chk_link2(s:ints, fsz:int, data_end:int, lsz:int, loff:int) -> ints =
  let bad = (lsz < 0 || loff < 0) ? 1 :
            (lsz == 0 ? (loff != 0 ? 1 : 0) :
              ((loff < 112 || (loff & 3) != 0 || loff < data_end || loff > fsz || lsz > (fsz - loff)) ? 1 : 0)) in
  w(w(w(s, 7908, lsz), 7909, loff), 7900, bad != 0 ? 11 : 0);

fn __l_chk_link(s:ints, fsz:int, data_end:int) -> ints =
  __l_chk_link2(s, fsz, data_end, rd4_safe(s, 44), rd4_safe(s, 48));

// === Map offset (inside data_off..data_end-4, 4-byte aligned) ===
fn __l_chk_map2(s:ints, fsz:int, data_off:int, data_end:int, moff:int) -> ints =
  let s1 = w(s, 7904, moff) in
  (moff < 0 || moff == 0 || (moff & 3) != 0 || moff < data_off || moff > (data_end - 4))
    ? w(s1, 7900, 10)
    : __l_chk_link(s1, fsz, data_end);

fn __l_chk_map(s:ints, fsz:int, data_off:int, data_end:int) -> ints =
  __l_chk_map2(s, fsz, data_off, data_end, rd4_safe(s, 52));

// === Data section ===
fn __l_chk_data2(s:ints, fsz:int, prev_end:int, dsz:int, doff:int) -> ints =
  let s1 = w(w(s, 7911, dsz), 7910, doff) in
  (dsz < 0 || doff < 0 || dsz < 4 || doff < 112 || (doff & 3) != 0 || doff < prev_end || doff > fsz || dsz > (fsz - doff))
    ? w(s1, 7900, 9)
    : __l_chk_map(w(s1, 7907, doff + dsz), fsz, doff, doff + dsz);

fn __l_chk_data(s:ints, fsz:int) -> ints =
  __l_chk_data2(s, fsz, r(s, 7906), rd4_safe(s, 104), rd4_safe(s, 108));

// === Ordered non-overlapping ID table validator (branchless writes, zero eager-ternary mutation) ===
fn __l_tbl_ok(s:ints, fsz:int, prev_end:int, sz:int, off:int, elem:int, old_tot:int) -> ints =
  let bytes = sz * elem in
  let err = (off < 112 || (off & 3) != 0) ? 7 :
            ((off < prev_end || off > fsz || bytes > (fsz - off)) ? 8 : 0) in
  let s1 = w(s, 7900, err) in
  let s2 = w(s1, 7906, err == 0 ? (off + bytes) : prev_end) in
  w(s2, 7905, err == 0 ? (old_tot + sz) : old_tot);

fn __l_chk_tbl2(s:ints, fsz:int, sz:int, off:int, elem:int) -> ints =
  (sz < 0 || off < 0 || sz > 4096)
    ? w(s, 7900, 7)
    : (sz == 0
        ? w(s, 7900, off != 0 ? 7 : 0)
        : __l_tbl_ok(s, fsz, r(s, 7906), sz, off, elem, r(s, 7905)));

fn __l_chk_tbl_guard(s:ints, err0:int, fsz:int, sz_off:int, elem:int) -> ints =
  err0 != 0 ? s : __l_chk_tbl2(s, fsz, rd4_safe(s, sz_off), rd4_safe(s, sz_off + 4), elem);

fn chk_tbl(s:ints, fsz:int, sz_off:int, elem:int) -> ints =
  __l_chk_tbl_guard(s, r(s, 7900), fsz, sz_off, elem);

fn __l_after_tbls(s:ints, err0:int, fsz:int) -> ints =
  err0 != 0 ? s : __l_chk_data(s, fsz);

fn __l_chk_all_tables(s:ints, fsz:int) -> ints =
  let s1 = chk_tbl(s, fsz, 56, 4) in
  let s2 = chk_tbl(s1, fsz, 64, 4) in
  let s3 = chk_tbl(s2, fsz, 72, 12) in
  let s4 = chk_tbl(s3, fsz, 80, 8) in
  let s5 = chk_tbl(s4, fsz, 88, 8) in
  let s6 = chk_tbl(s5, fsz, 96, 32) in
  __l_after_tbls(s6, r(s6, 7900), fsz);

// === Header framing ===
fn __l_hdr_endian(s:ints, fsz:int) -> ints =
  eq4b(s, 40, 120, 86, 52, 18) == 0
    ? w(s, 7900, 6)
    : __l_chk_all_tables(s, fsz);

fn __l_hdr_hsz2(s:ints, fsz:int, hsz:int) -> ints =
  let s1 = w(s, 7903, hsz) in
  hsz != 112 ? w(s1, 7900, 5) : __l_hdr_endian(s1, fsz);

fn __l_hdr_fsz2(s:ints, buf_len:int, fsz:int) -> ints =
  let s1 = w(s, 7902, fsz) in
  (fsz < 0 || fsz != buf_len) ? w(s1, 7900, 4) : __l_hdr_hsz2(s1, fsz, rd4_safe(s1, 36));

fn __l_hdr_fsz(s:ints, buf_len:int) -> ints =
  __l_hdr_fsz2(s, buf_len, rd4_safe(s, 32));

fn __l_hdr_ver2(s:ints, buf_len:int, d0:int, d1:int, d2:int, nul:int) -> ints =
  let ver = (nul == 0 && d0 == 48 && d1 == 51 && d2 >= 53 && d2 <= 57) ? (30 + (d2 - 48)) :
            ((nul == 0 && d0 == 48 && d1 == 52 && d2 == 48) ? 40 : 0) in
  let err = nul != 0 ? 2 : (ver == 0 ? 3 : 0) in
  err != 0 ? w(s, 7900, err) : __l_hdr_fsz(w(s, 7901, ver), buf_len);

fn __l_hdr_ver(s:ints, buf_len:int) -> ints =
  __l_hdr_ver2(s, buf_len, r(s, 4), r(s, 5), r(s, 6), r(s, 7));

fn __l_hdr_magic(s:ints, buf_len:int) -> ints =
  eq4b(s, 0, 100, 101, 120, 10) == 0 ? w(s, 7900, 2) : __l_hdr_ver(s, buf_len);

fn parse_dex(s:ints, buf_len:int) -> ints =
  let s0 = reset_out(s) in
  buf_len < 112 ? w(s0, 7900, 1) : __l_hdr_magic(s0, buf_len);

// === Fixture builders ===
fn wr_dex_min(s:ints) -> ints =
  let s0 = clr_buf(s, 512) in
  let s1 = wr4b(s0, 0, 100, 101, 120, 10) in
  let s2 = wr4b(s1, 4, 48, 51, 53, 0) in
  let s3 = wr4(s2, 32, 128) in
  let s4 = wr4(s3, 36, 112) in
  let s5 = wr4b(s4, 40, 120, 86, 52, 18) in
  let s6 = wr4(s5, 52, 112) in
  let s7 = wr4(s6, 104, 16) in
  wr4(s7, 108, 112);

fn wr_dex_full(s:ints) -> ints =
  let s0 = clr_buf(s, 512) in
  let s1 = wr4b(s0, 0, 100, 101, 120, 10) in
  let s2 = wr4b(s1, 4, 48, 51, 57, 0) in
  let s3 = wr4(s2, 32, 256) in
  let s4 = wr4(s3, 36, 112) in
  let s5 = wr4b(s4, 40, 120, 86, 52, 18) in
  let s6 = wr4(s5, 44, 20) in
  let s7 = wr4(s6, 48, 236) in
  let s8 = wr4(s7, 52, 220) in
  let s9 = wr4(s8, 56, 2) in
  let s10 = wr4(s9, 60, 112) in
  let s11 = wr4(s10, 64, 2) in
  let s12 = wr4(s11, 68, 120) in
  let s13 = wr4(s12, 72, 1) in
  let s14 = wr4(s13, 76, 128) in
  let s15 = wr4(s14, 80, 1) in
  let s16 = wr4(s15, 84, 140) in
  let s17 = wr4(s16, 88, 1) in
  let s18 = wr4(s17, 92, 148) in
  let s19 = wr4(s18, 96, 1) in
  let s20 = wr4(s19, 100, 156) in
  let s21 = wr4(s20, 104, 48) in
  wr4(s21, 108, 188);

// === Result recorders ===
fn __l_rec2(s:ints, idx:int, flag:int, old_pass:int, old_tot:int, old_ff:int) -> ints =
  w(w(w(w(s, 7943 + idx, flag), 7937, old_pass + flag), 7938, old_tot + 1), 7939, (flag == 0 && old_ff == 0) ? idx : old_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(s, idx, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, r(s, 7900) == exp_err ? 1 : 0);

fn chk_ok(s:ints, idx:int, exp_ver:int, exp_ids:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7901) == exp_ver && r(s, 7905) == exp_ids) ? 1 : 0);

// === Group 1: magic, version, file_size & header_size (1..16) ===
fn run_g1(s:ints) -> ints =
  let s1 = chk_ok(parse_dex(wr_dex_min(s), 128), 1, 35, 0) in
  let s2 = chk_ok(parse_dex(wr1(wr_dex_min(s1), 6, 54), 128), 2, 36, 0) in
  let s3 = chk_ok(parse_dex(wr1(wr_dex_min(s2), 6, 55), 128), 3, 37, 0) in
  let s4 = chk_ok(parse_dex(wr1(wr_dex_min(s3), 6, 56), 128), 4, 38, 0) in
  let s5 = chk_ok(parse_dex(wr1(wr_dex_min(s4), 6, 57), 128), 5, 39, 0) in
  let s6 = chk_ok(parse_dex(wr4b(wr_dex_min(s5), 4, 48, 52, 48, 0), 128), 6, 40, 0) in
  let s7 = chk_err(parse_dex(wr_dex_min(s6), 111), 7, 1) in
  let s8 = chk_err(parse_dex(wr_dex_min(s7), 0), 8, 1) in
  let s9 = chk_err(parse_dex(wr1(wr_dex_min(s8), 2, 121), 128), 9, 2) in
  let s10 = chk_err(parse_dex(wr1(wr_dex_min(s9), 6, 52), 128), 10, 3) in
  let s11 = chk_err(parse_dex(wr4b(wr_dex_min(s10), 4, 48, 52, 49, 0), 128), 11, 3) in
  let s12 = chk_err(parse_dex(wr1(wr_dex_min(s11), 6, 97), 128), 12, 3) in
  let s13 = chk_err(parse_dex(wr1(wr_dex_min(s12), 7, 1), 128), 13, 2) in
  let s14 = chk_err(parse_dex(wr4(wr_dex_min(s13), 32, 129), 128), 14, 4) in
  let s15 = chk_err(parse_dex(wr4b(wr_dex_min(s14), 32, 128, 0, 0, 128), 128), 15, 4) in
  chk_err(parse_dex(wr4(wr_dex_min(s15), 36, 108), 128), 16, 5);

// === Group 2: endian_tag, data section & map_off (17..30) ===
fn run_g2(s:ints) -> ints =
  let s1 = chk_err(parse_dex(wr4b(wr_dex_min(s), 40, 18, 52, 86, 120), 128), 17, 6) in
  let s2 = chk_err(parse_dex(wr4(wr_dex_min(s1), 40, 0), 128), 18, 6) in
  let s3 = chk_err(parse_dex(wr4(wr_dex_min(s2), 52, 0), 128), 19, 10) in
  let s4 = chk_err(parse_dex(wr4(wr_dex_min(s3), 52, 114), 128), 20, 10) in
  let s5 = chk_err(parse_dex(wr4(wr_dex_min(s4), 52, 108), 128), 21, 10) in
  let s6 = chk_err(parse_dex(wr4(wr_dex_min(s5), 52, 128), 128), 22, 10) in
  let s7 = chk_err(parse_dex(wr4(wr_dex_min(s6), 52, 126), 128), 23, 10) in
  let s8 = chk_err(parse_dex(wr4b(wr_dex_min(s7), 52, 112, 0, 0, 128), 128), 24, 10) in
  let s9 = chk_err(parse_dex(wr4(wr_dex_min(s8), 104, 0), 128), 25, 9) in
  let s10 = chk_err(parse_dex(wr4(wr_dex_min(s9), 108, 108), 128), 26, 9) in
  let s11 = chk_err(parse_dex(wr4(wr_dex_min(s10), 108, 114), 128), 27, 9) in
  let s12 = chk_err(parse_dex(wr4(wr_dex_min(s11), 104, 20), 128), 28, 9) in
  let s13 = chk_err(parse_dex(wr4b(wr_dex_min(s12), 104, 16, 0, 0, 128), 128), 29, 9) in
  chk_err(parse_dex(wr4(wr_dex_min(s13), 32, 127), 128), 30, 4);

// === Group 3: ID tables ordering/overlap, anti-bomb & link section (31..44) ===
fn run_g3(s:ints) -> ints =
  let s1 = chk_ok(parse_dex(wr_dex_full(s), 256), 31, 39, 8) in
  let s2 = chk_err(parse_dex(wr4(wr_dex_min(s1), 60, 112), 128), 32, 7) in
  let s3 = chk_err(parse_dex(wr4(wr_dex_full(s2), 60, 108), 256), 33, 7) in
  let s4 = chk_err(parse_dex(wr4(wr_dex_full(s3), 60, 114), 256), 34, 7) in
  let s5 = chk_err(parse_dex(wr4(wr_dex_full(s4), 56, 40), 256), 35, 8) in
  let s6 = chk_err(parse_dex(wr4(wr_dex_full(s5), 68, 116), 256), 36, 8) in
  let s7 = chk_err(parse_dex(wr4(wr_dex_full(s6), 76, 120), 256), 37, 8) in
  let s8 = chk_err(parse_dex(wr4b(wr_dex_full(s7), 80, 1, 0, 0, 128), 256), 38, 7) in
  let s9 = chk_err(parse_dex(wr4(wr_dex_full(s8), 88, 5000), 256), 39, 7) in
  let s10 = chk_err(parse_dex(wr4(wr_dex_full(s9), 100, 160), 256), 40, 9) in
  let s11 = chk_err(parse_dex(wr4(wr_dex_min(s10), 48, 128), 128), 41, 11) in
  let s12 = chk_err(parse_dex(wr4(wr_dex_full(s11), 48, 228), 256), 42, 11) in
  let s13 = chk_err(parse_dex(wr4(wr_dex_full(s12), 44, 24), 256), 43, 11) in
  chk_err(parse_dex(wr4(wr_dex_full(s13), 48, 238), 256), 44, 11);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1145395248);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
