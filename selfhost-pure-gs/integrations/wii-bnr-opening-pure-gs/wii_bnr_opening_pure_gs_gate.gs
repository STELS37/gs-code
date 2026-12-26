// Autonomous deterministic Pure-GS zero-libc Nintendo Wii opening.bnr IMET validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..1663]    : active opening.bnr buffer (up to 0x80 pad + 0x600 IMET block)
//   s[2000]       : parser error code (0=OK)
//   s[2001]       : active imet_off (0, 64, or 128)
//   s[2002]       : scratch: non-zero count in leading pad
//   s[2003]       : scratch: non-zero count in reserved trailing padding
//   s[2004]       : scratch: title slots non-empty count
//   s[2005]       : scratch: title bad flag (post-NUL nonzero or UTF-16 surrogate)
//   s[2006]       : scratch: seen NUL for current title slot (0/1)
//   s[2007]       : scratch: has char for current title slot (0/1)
//   s[2008]       : scratch: unit index within current 42-unit title slot (0..41)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x494d4554)
//
// Error codes:
//   0=OK, 1=bad imet_off or trunc<imet_off+1536, 2=non-zero leading pad,
//   3=bad "IMET" magic, 4=bad hash_size(!=0x600), 5=bad unk(!=3),
//   6=oversized/zero component size or flag1>255, 7=title slot invalid/all-empty,
//   8=non-zero reserved trailing padding (imet_off+0x364..0x5EF)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 2000) in
  w(s, 2000, cur == 0 ? code : cur);

fn __l_be32(s:ints, off:int) -> int =
  r(s, off) * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3);

fn __l_be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn __l_zero_buf_step(s:ints, i:int) -> ints =
  w(s, i, 0);

fn __l_pad_step(s:ints, i:int) -> ints =
  let off = r(s, 2001) in
  let nz = (i < off && r(s, i) != 0) ? 1 : 0 in
  w(s, 2002, r(s, 2002) + nz);

fn __l_resv_step(s:ints, i:int) -> ints =
  let off = r(s, 2001) in
  let nz = r(s, off + 868 + i) != 0 ? 1 : 0 in
  w(s, 2003, r(s, 2003) + nz);

fn __l_title_unit_step(s:ints, i:int) -> ints =
  let off = r(s, 2001) in
  let u_idx = r(s, 2008) in
  let st = u_idx == 0 ? 1 : 0 in
  let seen = st == 1 ? 0 : r(s, 2006) in
  let hasc = st == 1 ? 0 : r(s, 2007) in
  let u = __l_be16(s, off + 28 + i * 2) in
  let is_z = u == 0 ? 1 : 0 in
  let is_bad = ((u >= 55296 && u <= 57343) || (seen == 1 && is_z == 0)) ? 1 : 0 in
  let new_seen = is_z == 1 ? 1 : seen in
  let new_hasc = (seen == 0 && is_z == 0) ? 1 : hasc in
  let end_ne = (u_idx == 41 && new_hasc == 1) ? 1 : 0 in
  let next_u = u_idx == 41 ? 0 : u_idx + 1 in
  let btot = r(s, 2005) + is_bad in
  let ntot = r(s, 2004) + end_ne in
  w(w(w(w(w(s, 2006, new_seen), 2007, new_hasc), 2008, next_u), 2005, btot), 2004, ntot);

fn __l_chk_framing(s:ints, total_len:int, imet_off:int) -> ints =
  let off_ok = (imet_off == 0 || imet_off == 64 || imet_off == 128) ? 1 : 0 in
  let s0 = w(w(s, 2000, 0), 2001, imet_off) in
  let s1 = __l_set_err(s0, (off_ok == 0 || total_len < imet_off + 1536) ? 1 : 0) in
  let s2 = w(s1, 2002, 0) in
  let s3 = iterate(__l_pad_step, 128, s2) in
  let s4 = __l_set_err(s3, (off_ok == 1 && imet_off > 0 && r(s3, 2002) > 0) ? 2 : 0) in
  let m_ok = (off_ok == 1 && r(s4, imet_off) == 73 && r(s4, imet_off + 1) == 77 && r(s4, imet_off + 2) == 69 && r(s4, imet_off + 3) == 84) ? 1 : 0 in
  __l_set_err(s4, m_ok == 0 ? 3 : 0);

fn __l_chk_fields(s:ints, imet_off:int) -> ints =
  let s1 = __l_set_err(s, __l_be32(s, imet_off + 4) != 1536 ? 4 : 0) in
  let s2 = __l_set_err(s1, __l_be32(s1, imet_off + 8) != 3 ? 5 : 0) in
  let ic = __l_be32(s2, imet_off + 12) in
  let bn = __l_be32(s2, imet_off + 16) in
  let sn = __l_be32(s2, imet_off + 20) in
  let fl = __l_be32(s2, imet_off + 24) in
  let bad = (ic <= 0 || ic > 1048576 || bn <= 0 || bn > 4194304 || sn < 0 || sn > 4194304 || ic + bn + sn > 6291456 || fl < 0 || fl > 255) ? 1 : 0 in
  __l_set_err(s2, bad == 1 ? 6 : 0);

fn verify_imet(s:ints, total_len:int, imet_off:int) -> ints =
  let s1 = __l_chk_framing(s, total_len, imet_off) in
  let s2 = __l_chk_fields(s1, imet_off) in
  let s3 = w(w(w(w(w(s2, 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0) in
  let s4 = iterate(__l_title_unit_step, 420, s3) in
  let s5 = __l_set_err(s4, (r(s4, 2005) > 0 || r(s4, 2004) == 0) ? 7 : 0) in
  let s6 = w(s5, 2003, 0) in
  let s7 = iterate(__l_resv_step, 652, s6) in
  __l_set_err(s7, r(s7, 2003) > 0 ? 8 : 0);

fn __l_init_valid(s:ints, o:int) -> ints =
  let s0 = iterate(__l_zero_buf_step, 1664, s) in
  let s1 = w(w(w(w(s0, o, 73), o + 1, 77), o + 2, 69), o + 3, 84) in
  let s2 = w(w(w(w(s1, o + 6, 6), o + 11, 3), o + 14, 16), o + 18, 64) in
  let s3 = w(w(s2, o + 22, 32), o + 1520, 171) in
  w(w(w(s3, o + 113, 87), o + 115, 105), o + 117, 105);

fn __l_test_off(tid:int) -> int =
  (tid == 1 || tid == 4 || tid == 15 || tid == 42) ? 0 :
  (tid == 2 || tid == 5 || tid == 10 || tid == 43) ? 128 :
  tid == 6 ? 32 :
  tid == 7 ? 96 : 64;

fn __l_test_len(tid:int) -> int =
  (tid == 1 || tid == 42) ? 1536 :
  (tid == 2 || tid == 10 || tid == 43) ? 1664 :
  tid == 3 ? 1599 :
  tid == 4 ? 1535 :
  tid == 5 ? 1663 : 1600;

fn __l_mut_hdr(s:ints, tid:int) -> ints =
  let v0 = tid == 8 ? 1 : r(s, 0) in
  let v63 = tid == 9 ? 255 : r(s, 63) in
  let v70 = tid == 10 ? 4 : r(s, 70) in
  let v64 = tid == 11 ? 88 : r(s, 64) in
  let v65 = tid == 12 ? 88 : r(s, 65) in
  let v66 = tid == 13 ? 88 : r(s, 66) in
  let v67 = tid == 14 ? 88 : r(s, 67) in
  w(w(w(w(w(w(w(s, 0, v0), 63, v63), 70, v70), 64, v64), 65, v65), 66, v66), 67, v67);

fn __l_mut_f1(s:ints, tid:int, off:int) -> ints =
  let hs2 = tid == 16 ? 0 : tid == 17 ? 5 : 6 in
  let hs3 = tid == 18 ? 1 : 0 in
  let unk3 = tid == 19 ? 0 : tid == 20 ? 2 : tid == 21 ? 4 : 3 in
  let ic1 = (tid == 23 || tid == 31) ? 16 : 0 in
  let ic2 = (tid == 22 || tid == 23 || tid == 31) ? 0 : 16 in
  let ic3 = tid == 23 ? 1 : 0 in
  let s1 = w(w(w(s, off + 6, hs2), off + 7, hs3), off + 11, unk3) in
  w(w(w(s1, off + 13, ic1), off + 14, ic2), off + 15, ic3);

fn __l_mut_f2(s:ints, tid:int, off:int) -> ints =
  let bn1 = (tid == 25 || tid == 30 || tid == 31) ? 64 : 0 in
  let bn2 = (tid == 24 || tid == 25 || tid == 30 || tid == 31) ? 0 : 64 in
  let bn3 = tid == 25 ? 1 : 0 in
  let sn1 = tid == 27 ? 64 : tid == 30 ? 45 : 0 in
  let sn2 = (tid == 26 || tid == 27) ? 0 : tid == 30 ? 198 : 32 in
  let sn3 = tid == 27 ? 1 : tid == 30 ? 192 : 0 in
  let fl2 = tid == 29 ? 1 : 0 in
  let fl3 = tid == 28 ? 1 : tid == 43 ? 5 : 0 in
  let s1 = w(w(w(s, off + 17, bn1), off + 18, bn2), off + 19, bn3) in
  let s2 = w(w(w(s1, off + 21, sn1), off + 22, sn2), off + 23, sn3) in
  w(w(s2, off + 26, fl2), off + 27, fl3);

fn __l_mut_titles(s:ints, tid:int) -> ints =
  let vt1 = tid == 32 ? 0 : r(s, 177) in
  let vt2 = tid == 32 ? 0 : r(s, 179) in
  let vt3 = tid == 32 ? 0 : r(s, 181) in
  let vs0 = tid == 33 ? 65 : r(s, 93) in
  let vs9 = tid == 34 ? 90 : r(s, 849) in
  let vpn = tid == 35 ? 65 : r(s, 187) in
  let vhi = tid == 36 ? 216 : r(s, 102) in
  let vlo = tid == 37 ? 220 : r(s, 176) in
  let s1 = w(w(w(s, 177, vt1), 179, vt2), 181, vt3) in
  let s2 = w(w(w(s1, 93, vs0), 849, vs9), 187, vpn) in
  w(w(s2, 102, vhi), 176, vlo);

fn __l_mut_pad(s:ints, tid:int) -> ints =
  let vr1 = tid == 38 ? 1 : r(s, 932) in
  let vr2 = tid == 39 ? 255 : r(s, 1264) in
  let vr3 = tid == 40 ? 128 : r(s, 1583) in
  let vmd = tid == 41 ? 255 : r(s, 1584) in
  let vr0 = tid == 42 ? 1 : r(s, 1519) in
  let s1 = w(w(w(s, 932, vr1), 1264, vr2), 1583, vr3) in
  w(w(s1, 1584, vmd), 1519, vr0);

fn __l_exp_err(tid:int) -> int =
  (tid >= 3 && tid <= 7) ? 1 :
  (tid >= 8 && tid <= 10) ? 2 :
  (tid >= 11 && tid <= 15) ? 3 :
  (tid >= 16 && tid <= 18) ? 4 :
  (tid >= 19 && tid <= 21) ? 5 :
  ((tid >= 22 && tid <= 25) || tid == 27 || tid == 29 || tid == 30) ? 6 :
  (tid == 32 || (tid >= 35 && tid <= 37)) ? 7 :
  ((tid >= 38 && tid <= 40) || tid == 42) ? 8 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let init_off = (tid == 1 || tid == 4 || tid == 42) ? 0 : (tid == 2 || tid == 5 || tid == 10 || tid == 43) ? 128 : 64 in
  let off = __l_test_off(tid) in
  let s0 = __l_init_valid(s, init_off) in
  let s1 = __l_mut_hdr(s0, tid) in
  let s2 = __l_mut_f1(s1, tid, off) in
  let s3 = __l_mut_f2(s2, tid, off) in
  let s4 = __l_mut_titles(s3, tid) in
  let s5 = __l_mut_pad(s4, tid) in
  let s6 = verify_imet(s5, __l_test_len(tid), off) in
  let got = r(s6, 2000) in
  let ok = got == __l_exp_err(tid) ? 1 : 0 in
  w(w(s6, 7000 + tid, ok), 7100 + tid, got);

fn __l_sum_step(s:ints, tid:int) -> ints =
  let ok = r(s, 7000 + tid) in
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let ff2 = (ok == 0 && ff == 0) ? tid + 1 : ff in
  w(w(s, 7937, passed + ok), 7939, ff2);

fn main(s:ints) -> ints =
  let s0 = iterate(__l_test_step, 44, s) in
  let s1 = w(w(s0, 7937, 0), 7939, 0) in
  let s2 = iterate(__l_sum_step, 44, s1) in
  let passed = r(s2, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(s2, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1229800788);
