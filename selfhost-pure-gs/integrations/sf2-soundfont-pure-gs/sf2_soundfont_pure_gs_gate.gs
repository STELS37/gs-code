// Creative SoundFont 2 (.sf2) RIFF Container Parser & Security Verifier (Pure-GS zero-libc)
// Verifies RIFF/sfbk 12-byte header, exact ordered 3 top-level LIST chunks (INFO, sdta, pdta),
// even-byte RIFF padding, mandatory INFO/ifil (size==4, major==2, minor<=99),
// printable ASCII INFO/INAM with trailing NUL terminator guard, subchunk cap <= 16,
// sdta/smpl even byte size, and pdta non-empty bounds (lsz > 4).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u16le(s:ints, p:int) -> int = r(s, p) | (r(s, p + 1) << 8);

fn i32le_nonneg(s:ints, p:int) -> int =
  ((r(s, p + 3) & 128) != 0) ? -1 :
  (r(s, p) | (r(s, p + 1) << 8) | (r(s, p + 2) << 16) | (r(s, p + 3) << 24));

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

fn is_riff(s:ints, p:int) -> int = eq4(s, p, 82, 73, 70, 70);
fn is_sfbk(s:ints, p:int) -> int = eq4(s, p, 115, 102, 98, 107);
fn is_list(s:ints, p:int) -> int = eq4(s, p, 76, 73, 83, 84);
fn is_info(s:ints, p:int) -> int = eq4(s, p, 73, 78, 70, 79);
fn is_sdta(s:ints, p:int) -> int = eq4(s, p, 115, 100, 116, 97);
fn is_pdta(s:ints, p:int) -> int = eq4(s, p, 112, 100, 116, 97);
fn is_ifil(s:ints, p:int) -> int = eq4(s, p, 105, 102, 105, 108);
fn is_inam(s:ints, p:int) -> int = eq4(s, p, 73, 78, 65, 77);
fn is_smpl(s:ints, p:int) -> int = eq4(s, p, 115, 109, 112, 108);

fn is_pad(sz:int) -> int = sz + (sz & 1);

fn wr4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, p, a) in
  let s2 = w(s1, p + 1, b) in
  let s3 = w(s2, p + 2, c) in
  w(s3, p + 3, d);

fn wr_u16le(s:ints, p:int, v:int) -> ints =
  let s1 = w(s, p, v & 255) in
  w(s1, p + 1, (v >> 8) & 255);

fn wr_u32le(s:ints, p:int, v:int) -> ints =
  let s1 = w(s, p, v & 255) in
  let s2 = w(s1, p + 1, (v >> 8) & 255) in
  let s3 = w(s2, p + 2, (v >> 16) & 255) in
  w(s3, p + 3, (v >> 24) & 255);

fn set_err(s:ints, code:int) -> ints =
  let e = r(s, 7001) in
  (e != 0) ? s : w(s, 7001, code);

fn sf2_reset(s:ints, blen:int) -> ints =
  let s1 = zero_range(s, 7000, 40) in
  w(s1, 7000, blen);

fn __l_hdr_sz(s:ints, blen:int) -> ints =
  let rsz = i32le_nonneg(s, 4) in
  (rsz < 4 || rsz > blen - 8 || rsz + 8 != blen) ? set_err(s, 4) :
  let s1 = w(s, 7030, rsz) in
  w(s1, 7002, 12);

fn sf2_parse_hdr(s:ints) -> ints =
  let blen = r(s, 7000) in
  let ir = is_riff(s, 0) in
  let isf = is_sfbk(s, 8) in
  (blen < 12) ? set_err(s, 1) :
  (ir == 0) ? set_err(s, 2) :
  (isf == 0) ? set_err(s, 3) :
  __l_hdr_sz(s, blen);

fn __l_list_save_1(s:ints, body_start:int, next_pos:int) -> ints =
  let s1 = w(s, 7021, body_start) in
  w(s1, 7013, next_pos);

fn __l_list_save_2(s:ints, body_start:int, next_pos:int) -> ints =
  let s1 = w(s, 7014, body_start) in
  w(s1, 7015, next_pos);

fn __l_list_save_3(s:ints, body_start:int, next_pos:int) -> ints =
  let s1 = w(s, 7016, body_start) in
  w(s1, 7017, next_pos);

fn __l_list_save(s:ints, expect:int, body_start:int, body_end:int, next_pos:int) -> ints =
  let s1 = w(s, 7002, body_start) in
  let s2 = w(s1, 7003, body_end) in
  let c = r(s2, 7018) in
  let s3 = w(s2, 7018, c + 1) in
  (expect == 1) ? __l_list_save_1(s3, body_start, next_pos) :
  (expect == 2) ? __l_list_save_2(s3, body_start, next_pos) :
  __l_list_save_3(s3, body_start, next_pos);

fn __l_list_form(s:ints, expect:int, pos:int, blen:int, lsz:int, psz:int) -> ints =
  let ok_info = (expect == 1 && is_info(s, pos + 8) == 1) ? 1 : 0 in
  let ok_sdta = (expect == 2 && is_sdta(s, pos + 8) == 1) ? 1 : 0 in
  let ok_pdta = (expect == 3 && is_pdta(s, pos + 8) == 1 && lsz > 4) ? 1 : 0 in
  (psz > blen - (pos + 8)) ? set_err(s, 13) :
  (ok_info + ok_sdta + ok_pdta == 0) ? set_err(s, 14) :
  __l_list_save(s, expect, pos + 12, pos + 8 + lsz, pos + 8 + psz);

fn __l_list_sz(s:ints, expect:int, pos:int, blen:int, lsz:int) -> ints =
  let psz = is_pad(lsz) in
  (lsz < 4 || lsz > blen - (pos + 8)) ? set_err(s, 12) :
  __l_list_form(s, expect, pos, blen, lsz, psz);

fn __l_list_hdr(s:ints, expect:int, pos:int, blen:int) -> ints =
  let il = is_list(s, pos) in
  let lsz = i32le_nonneg(s, pos + 4) in
  (pos + 12 > blen) ? set_err(s, 10) :
  (il == 0) ? set_err(s, 11) :
  __l_list_sz(s, expect, pos, blen, lsz);

fn sf2_parse_list_hdr(s:ints, expect:int) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let blen = r(s, 7000) in
  (e != 0) ? s : __l_list_hdr(s, expect, pos, blen);

fn __l_ifil_vals(s:ints, maj:int, mn:int) -> ints =
  (maj != 2 || mn > 99) ? set_err(s, 26) :
  let s1 = w(s, 7005, 1) in
  let s2 = w(s1, 7006, maj) in
  w(s2, 7007, mn);

fn __l_info_ifil(s:ints, data:int, sz:int) -> ints =
  let has = r(s, 7005) in
  let maj = u16le(s, data) in
  let mn = u16le(s, data + 2) in
  (has != 0) ? set_err(s, 24) :
  (sz != 4) ? set_err(s, 25) :
  __l_ifil_vals(s, maj, mn);

fn __l_info_inam(s:ints, data:int, sz:int) -> ints =
  let has = r(s, 7008) in
  (has != 0) ? set_err(s, 27) :
  (sz < 1 || sz > 256) ? set_err(s, 28) :
  let s1 = w(s, 7008, 1) in
  let s2 = w(s1, 7009, data) in
  w(s2, 7010, sz);

fn __l_info_dispatch(s:ints, pos:int, sz:int, ii:int, inam:int) -> ints =
  (ii == 1) ? __l_info_ifil(s, pos + 8, sz) :
  (inam == 1) ? __l_info_inam(s, pos + 8, sz) : s;

fn __l_info_sz(s:ints, pos:int, lim:int, cnt:int, sz:int) -> ints =
  let psz = is_pad(sz) in
  let ii = is_ifil(s, pos) in
  let inam = is_inam(s, pos) in
  (sz < 0 || sz > lim - (pos + 8)) ? set_err(s, 22) :
  (psz > lim - (pos + 8)) ? set_err(s, 23) :
  let s1 = w(s, 7004, cnt + 1) in
  let s2 = __l_info_dispatch(s1, pos, sz, ii, inam) in
  w(s2, 7002, pos + 8 + psz);

fn __l_info_one(s:ints, pos:int, lim:int, cnt:int) -> ints =
  let sz = i32le_nonneg(s, pos + 4) in
  (cnt >= 16) ? set_err(s, 20) :
  (pos + 8 > lim) ? set_err(s, 21) :
  __l_info_sz(s, pos, lim, cnt, sz);

fn info_step(s:ints, i:int, unused:int) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let cnt = r(s, 7004) in
  (e != 0) ? s :
  (pos >= lim) ? s :
  __l_info_one(s, pos, lim, cnt);

fn inam_byte_step(s:ints, i:int, base:int) -> ints =
  let sz = r(s, 7010) in
  let b = r(s, base + i) in
  let seen = r(s, 7019) in
  (i >= sz) ? s :
  (b == 0) ? w(s, 7019, 1) :
  (seen != 0) ? w(s, 7020, 1) :
  (b < 32 || b > 126) ? w(s, 7020, 1) : s;

fn __l_check_inam_fin(s:ints) -> ints =
  let bad = r(s, 7020) in
  (bad != 0) ? set_err(s, 30) : s;

fn __l_check_inam_run(s:ints, base:int, sz:int) -> ints =
  let last = r(s, base + sz - 1) in
  (last != 0) ? set_err(s, 29) :
  let s1 = iterate(inam_byte_step, sz, s, base) in
  __l_check_inam_fin(s1);

fn check_inam(s:ints) -> ints =
  let e = r(s, 7001) in
  let has = r(s, 7008) in
  let base = r(s, 7009) in
  let sz = r(s, 7010) in
  (e != 0) ? s :
  (has == 0) ? s :
  __l_check_inam_run(s, base, sz);

fn check_info_done(s:ints) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let has = r(s, 7005) in
  let nxt = r(s, 7013) in
  (e != 0) ? s :
  (pos != lim) ? set_err(s, 31) :
  (has != 1) ? set_err(s, 32) :
  w(s, 7002, nxt);

fn __l_sdta_smpl(s:ints, sz:int) -> ints =
  let has = r(s, 7011) in
  (has != 0) ? set_err(s, 44) :
  ((sz & 1) != 0) ? set_err(s, 45) :
  let s1 = w(s, 7011, 1) in
  w(s1, 7012, sz);

fn __l_sdta_dispatch(s:ints, sz:int, ism:int) -> ints =
  (ism == 1) ? __l_sdta_smpl(s, sz) : s;

fn __l_sdta_sz(s:ints, pos:int, lim:int, cnt:int, sz:int) -> ints =
  let psz = is_pad(sz) in
  let ism = is_smpl(s, pos) in
  (sz < 0 || sz > lim - (pos + 8)) ? set_err(s, 42) :
  (psz > lim - (pos + 8)) ? set_err(s, 43) :
  let s1 = w(s, 7004, cnt + 1) in
  let s2 = __l_sdta_dispatch(s1, sz, ism) in
  w(s2, 7002, pos + 8 + psz);

fn __l_sdta_one(s:ints, pos:int, lim:int, cnt:int) -> ints =
  let sz = i32le_nonneg(s, pos + 4) in
  (cnt >= 16) ? set_err(s, 40) :
  (pos + 8 > lim) ? set_err(s, 41) :
  __l_sdta_sz(s, pos, lim, cnt, sz);

fn sdta_step(s:ints, i:int, unused:int) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let cnt = r(s, 7004) in
  (e != 0) ? s :
  (pos >= lim) ? s :
  __l_sdta_one(s, pos, lim, cnt);

fn check_sdta_done(s:ints) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let nxt = r(s, 7015) in
  (e != 0) ? s :
  (pos != lim) ? set_err(s, 46) :
  w(s, 7002, nxt);

fn __l_pdta_sz(s:ints, pos:int, lim:int, cnt:int, sz:int) -> ints =
  let psz = is_pad(sz) in
  (sz < 0 || sz > lim - (pos + 8)) ? set_err(s, 52) :
  (psz > lim - (pos + 8)) ? set_err(s, 53) :
  let s1 = w(s, 7022, cnt + 1) in
  w(s1, 7002, pos + 8 + psz);

fn __l_pdta_one(s:ints, pos:int, lim:int, cnt:int) -> ints =
  let sz = i32le_nonneg(s, pos + 4) in
  (cnt >= 16) ? set_err(s, 50) :
  (pos + 8 > lim) ? set_err(s, 51) :
  __l_pdta_sz(s, pos, lim, cnt, sz);

fn pdta_step(s:ints, i:int, unused:int) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let cnt = r(s, 7022) in
  (e != 0) ? s :
  (pos >= lim) ? s :
  __l_pdta_one(s, pos, lim, cnt);

fn check_pdta_done(s:ints) -> ints =
  let e = r(s, 7001) in
  let pos = r(s, 7002) in
  let lim = r(s, 7003) in
  let pend = r(s, 7017) in
  let blen = r(s, 7000) in
  (e != 0) ? s :
  (pos != lim) ? set_err(s, 54) :
  (pend != blen) ? set_err(s, 55) :
  w(s, 7002, pend);

fn sf2_verify(s:ints, blen:int) -> ints =
  let s0 = sf2_reset(s, blen) in
  let s1 = sf2_parse_hdr(s0) in
  let s2 = sf2_parse_list_hdr(s1, 1) in
  let s3 = w(s2, 7004, 0) in
  let s4 = iterate(info_step, 17, s3, 0) in
  let s5 = check_inam(s4) in
  let s6 = check_info_done(s5) in
  let s7 = sf2_parse_list_hdr(s6, 2) in
  let s8 = w(s7, 7004, 0) in
  let s9 = iterate(sdta_step, 17, s8, 0) in
  let s10 = check_sdta_done(s9) in
  let s11 = sf2_parse_list_hdr(s10, 3) in
  let s12 = w(s11, 7022, 0) in
  let s13 = iterate(pdta_step, 17, s12, 0) in
  check_pdta_done(s13);

fn wr_riff_info_hdr(s:ints, total:int, info_lsz:int) -> ints =
  let s1 = wr4(s, 0, 82, 73, 70, 70) in
  let s2 = wr_u32le(s1, 4, total - 8) in
  let s3 = wr4(s2, 8, 115, 102, 98, 107) in
  let s4 = wr4(s3, 12, 76, 73, 83, 84) in
  let s5 = wr_u32le(s4, 16, info_lsz) in
  let s6 = wr4(s5, 20, 73, 78, 70, 79) in
  let s7 = wr4(s6, 24, 105, 102, 105, 108) in
  let s8 = wr_u32le(s7, 28, 4) in
  let s9 = wr_u16le(s8, 32, 2) in
  wr_u16le(s9, 34, 1);

fn wr_sdta_pdta_tail(s:ints, sdta_pos:int, pdta_pos:int) -> ints =
  let s1 = wr4(s, sdta_pos, 76, 73, 83, 84) in
  let s2 = wr_u32le(s1, sdta_pos + 4, 12) in
  let s3 = wr4(s2, sdta_pos + 8, 115, 100, 116, 97) in
  let s4 = wr4(s3, sdta_pos + 12, 115, 109, 112, 108) in
  let s5 = wr_u32le(s4, sdta_pos + 16, 0) in
  let s6 = wr4(s5, pdta_pos, 76, 73, 83, 84) in
  let s7 = wr_u32le(s6, pdta_pos + 4, 12) in
  let s8 = wr4(s7, pdta_pos + 8, 112, 100, 116, 97) in
  let s9 = wr4(s8, pdta_pos + 12, 112, 104, 100, 114) in
  wr_u32le(s9, pdta_pos + 16, 0);

fn build_valid_sf2(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wr_riff_info_hdr(s0, 76, 16) in
  wr_sdta_pdta_tail(s1, 36, 56);

fn build_sf2_inam_smpl(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wr_riff_info_hdr(s0, 94, 30) in
  let s2 = wr_u16le(s1, 34, 4) in
  let s3 = wr4(s2, 36, 73, 78, 65, 77) in
  let s4 = wr_u32le(s3, 40, 5) in
  let s5 = wr4(s4, 44, 84, 101, 115, 116) in
  let s6 = w(s5, 48, 0) in
  let s7 = wr_sdta_pdta_tail(s6, 50, 74) in
  let s8 = wr_u32le(s7, 54, 16) in
  wr_u32le(s8, 66, 4);

fn wr_dummy1(s:ints, p:int) -> ints =
  let s1 = wr4(s, p, 120, 120, 120, 120) in
  wr_u32le(s1, p + 4, 0);

fn wr_dummy4(s:ints, p:int) -> ints =
  let s1 = wr_dummy1(s, p) in
  let s2 = wr_dummy1(s1, p + 8) in
  let s3 = wr_dummy1(s2, p + 16) in
  wr_dummy1(s3, p + 24);

fn build_sf2_info16(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wr_riff_info_hdr(s0, 196, 136) in
  let s2 = wr_dummy4(s1, 36) in
  let s3 = wr_dummy4(s2, 68) in
  let s4 = wr_dummy4(s3, 100) in
  let s5 = wr_dummy1(s4, 132) in
  let s6 = wr_dummy1(s5, 140) in
  let s7 = wr_dummy1(s6, 148) in
  wr_sdta_pdta_tail(s7, 156, 176);

fn build_sf2_info17(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wr_riff_info_hdr(s0, 204, 144) in
  let s2 = wr_dummy4(s1, 36) in
  let s3 = wr_dummy4(s2, 68) in
  let s4 = wr_dummy4(s3, 100) in
  let s5 = wr_dummy4(s4, 132) in
  wr_sdta_pdta_tail(s5, 164, 184);

fn rec_err(s:ints, idx:int, expect_code:int) -> ints =
  let e = r(s, 7001) in
  w(s, 2000 + idx, (e == expect_code) ? 1 : 0);

fn rec_ok_v(s:ints, idx:int, maj:int, mn:int) -> ints =
  let ok = (r(s, 7001) == 0 && r(s, 7006) == maj && r(s, 7007) == mn) ? 1 : 0 in
  w(s, 2000 + idx, ok);

fn rec_ok_inam(s:ints, idx:int) -> ints =
  let ok = (r(s, 7001) == 0 && r(s, 7008) == 1 && r(s, 7011) == 1 && r(s, 7012) == 4) ? 1 : 0 in
  w(s, 2000 + idx, ok);

fn rec_ok_empty_sdta(s:ints, idx:int) -> ints =
  let ok = (r(s, 7001) == 0 && r(s, 7011) == 0) ? 1 : 0 in
  w(s, 2000 + idx, ok);

fn rec_ok_inam1(s:ints, idx:int) -> ints =
  let ok = (r(s, 7001) == 0 && r(s, 7008) == 1) ? 1 : 0 in
  w(s, 2000 + idx, ok);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_v(sf2_verify(build_valid_sf2(s), 76), 0, 2, 1) in
  let s1 = rec_ok_inam(sf2_verify(build_sf2_inam_smpl(s0), 94), 1) in
  let s2 = rec_ok_v(sf2_verify(wr_u16le(build_valid_sf2(s1), 34, 0), 76), 2, 2, 0) in
  let s3 = rec_ok_v(sf2_verify(wr_u16le(build_valid_sf2(s2), 34, 99), 76), 3, 2, 99) in
  let s4 = rec_err(sf2_verify(build_sf2_info16(s3), 196), 4, 0) in
  let s5 = rec_err(sf2_verify(build_sf2_info17(s4), 204), 5, 20) in
  let s6 = rec_err(sf2_verify(build_valid_sf2(s5), 11), 6, 1) in
  let s7 = rec_err(sf2_verify(build_valid_sf2(s6), 0), 7, 1) in
  let s8 = rec_err(sf2_verify(w(build_valid_sf2(s7), 0, 88), 76), 8, 2) in
  let s9 = rec_err(sf2_verify(wr4(build_valid_sf2(s8), 8, 87, 65, 86, 69), 76), 9, 3) in
  let s10 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s9), 4, 67), 76), 10, 4) in
  let s11 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s10), 4, 69), 76), 11, 4) in
  let s12 = rec_err(sf2_verify(build_valid_sf2(s11), 77), 12, 4) in
  rec_err(sf2_verify(build_valid_sf2(s12), 75), 13, 4);

fn run_tests_b(s:ints) -> ints =
  let s14 = rec_err(sf2_verify(w(build_valid_sf2(s), 7, 128), 76), 14, 4) in
  let s15 = rec_err(sf2_verify(wr4(build_valid_sf2(s14), 12, 74, 85, 78, 75), 76), 15, 11) in
  let s16 = rec_err(sf2_verify(wr4(build_valid_sf2(s15), 20, 115, 100, 116, 97), 76), 16, 14) in
  let s17 = rec_err(sf2_verify(wr4(build_valid_sf2(s16), 44, 112, 100, 116, 97), 76), 17, 14) in
  let s18 = rec_err(sf2_verify(wr4(build_valid_sf2(s17), 64, 73, 78, 70, 79), 76), 18, 14) in
  let s19 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s18), 16, 3), 76), 19, 12) in
  let s20 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s19), 16, 100), 76), 20, 12) in
  let b21 = wr_u32le(wr_u32le(build_valid_sf2(s20), 4, 60), 60, 4) in
  let s21 = rec_err(sf2_verify(b21, 68), 21, 14) in
  let s22 = rec_err(sf2_verify(wr_u16le(build_valid_sf2(s21), 32, 1), 76), 22, 26) in
  let s23 = rec_err(sf2_verify(wr_u16le(build_valid_sf2(s22), 32, 3), 76), 23, 26) in
  let s24 = rec_err(sf2_verify(wr_u16le(build_valid_sf2(s23), 34, 100), 76), 24, 26) in
  let s25 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s24), 28, 2), 76), 25, 25) in
  let s26 = rec_err(sf2_verify(wr4(build_valid_sf2(s25), 24, 105, 115, 110, 103), 76), 26, 32) in
  rec_err(sf2_verify(w(build_sf2_inam_smpl(s26), 48, 65), 94), 27, 29);

fn run_tests_c(s:ints) -> ints =
  let s28 = rec_err(sf2_verify(w(build_sf2_inam_smpl(s), 45, 7), 94), 28, 30) in
  let s29 = rec_err(sf2_verify(w(build_sf2_inam_smpl(s28), 45, 128), 94), 29, 30) in
  let b30 = w(w(build_sf2_inam_smpl(s29), 45, 0), 46, 65) in
  let s30 = rec_err(sf2_verify(b30, 94), 30, 30) in
  let s31 = rec_err(sf2_verify(wr_u32le(build_sf2_inam_smpl(s30), 66, 3), 94), 31, 45) in
  let s32 = rec_err(sf2_verify(wr_u32le(build_sf2_inam_smpl(s31), 66, 64), 94), 32, 42) in
  let s33 = rec_err(sf2_verify(wr_u32le(build_valid_sf2(s32), 72, 16), 76), 33, 52) in
  let b34 = wr_u32le(wr_u32le(build_valid_sf2(s33), 4, 72), 16, 20) in
  let s34 = rec_err(sf2_verify(b34, 80), 34, 21) in
  let s35 = rec_err(sf2_verify(wr4(build_valid_sf2(s34), 36, 74, 85, 78, 75), 76), 35, 11) in
  let s36 = rec_err(sf2_verify(wr4(build_valid_sf2(s35), 56, 74, 85, 78, 75), 76), 36, 11) in
  let b37 = wr_u32le(build_valid_sf2(s36), 4, 48) in
  let s37 = rec_err(sf2_verify(b37, 56), 37, 10) in
  let s38 = w(s37, 2038, (is_pad(5) == 6 && is_pad(4) == 4 && is_pad(0) == 0) ? 1 : 0) in
  let b39 = wr_u32le(wr_u32le(build_valid_sf2(s38), 4, 60), 40, 4) in
  let b39b = wr4(b39, 48, 76, 73, 83, 84) in
  let b39c = wr_u32le(b39b, 52, 12) in
  let b39d = wr4(b39c, 56, 112, 100, 116, 97) in
  let b39e = wr4(b39d, 60, 112, 104, 100, 114) in
  let b39f = wr_u32le(b39e, 64, 0) in
  let s39 = rec_ok_empty_sdta(sf2_verify(b39f, 68), 39) in
  let b40 = wr_u32le(wr_u32le(build_valid_sf2(s39), 4, 80), 16, 28) in
  let b40b = wr4(b40, 36, 105, 102, 105, 108) in
  let b40c = wr_u32le(b40b, 40, 4) in
  let b40d = wr_u16le(wr_u16le(b40c, 44, 2), 46, 1) in
  let b40e = wr_sdta_pdta_tail(b40d, 48, 68) in
  let s40 = rec_err(sf2_verify(b40e, 88), 40, 24) in
  let b41 = wr_u32le(wr_u32le(build_valid_sf2(s40), 4, 78), 16, 26) in
  let b41b = wr4(b41, 36, 73, 78, 65, 77) in
  let b41c = wr_u32le(b41b, 40, 1) in
  let b41d = w(w(b41c, 44, 0), 45, 0) in
  let b41e = wr_sdta_pdta_tail(b41d, 46, 66) in
  rec_ok_inam1(sf2_verify(b41e, 86), 41);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  let a = r(s, 7031) in
  let b = r(s, 2000 + i) in
  w(s, 7031, a + b);

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 2000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = w(s4, 7031, 0) in
  let s6 = iterate(sum_step, 42, s5, 0) in
  let pc = r(s6, 7031) in
  let s7 = w(s6, 0, 1397113419) in
  let s8 = w(s7, 1, pc) in
  let s9 = w(s8, 2, 42) in
  w(s9, 3, (pc == 42) ? 1 : 0);
