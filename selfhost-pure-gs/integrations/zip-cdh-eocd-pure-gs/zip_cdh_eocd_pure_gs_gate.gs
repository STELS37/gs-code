// zip_cdh_eocd_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict PKZIP parser & security verifier:
//   LFH (0x04034B50), CDH (0x02014B50), EOCD (0x06054B50), exact bounds,
//   eocd.disk==0, cd_offset+cd_size==eocd_off, LFH==CDH==total_entries,
//   method allowlist (0 STORE, 8 DEFLATE), Zip-Slip guard (leading '/', '\',
//   NUL/ctrl, '..' segment, symlink mode 0xA000), anti-zip-bomb (<=16MB,
//   DEFLATE ratio <=100x, total_entries <=32).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, c:int) -> ints = w(s, 69, c);

fn le16(s:ints, p:int) -> int = r(s, p) + r(s, p + 1) * 256;
// Safe positive i32 LE32 (rejects > 0x0FFFFFFF via high-byte check)
fn le32_ok(s:ints, p:int) -> int = r(s, p + 3) <= 15 ? 1 : 0;
fn le32(s:ints, p:int) -> int =
  r(s, p) + r(s, p + 1) * 256 + r(s, p + 2) * 65536 + r(s, p + 3) * 16777216;

fn is_sig(s:ints, p:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (r(s, p) == b0 && r(s, p + 1) == b1 && r(s, p + 2) == b2 && r(s, p + 3) == b3) ? 1 : 0;

// Registers:
// s[66]=phase (0=LFH hdr, 1=LFH fname scan, 2=CDH hdr, 3=CDH fname scan, 4=done)
// s[67]=pos, s[68]=end/limit, s[69]=err
// s[70]=eocd_off, s[71]=cd_off, s[72]=cd_size, s[73]=total_entries
// s[74]=lfh_count, s[75]=cdh_count
// s[76]=fn_pos, s[77]=fn_end, s[78]=fn_seg_dots, s[79]=fn_seg_len, s[80]=next_pos
// s[81]=blen

fn __l_fn_done(s:ints, next_phase:int) -> ints =
  (r(s, 79) == 2 && r(s, 78) == 2) ? set_err(s, 33) :
  w(w(s, 66, next_phase), 67, r(s, 80));

fn __l_fn_char(s:ints, ch:int, is_first:int) -> ints =
  (ch == 0 || ch < 32 || ch == 127) ? set_err(s, 30) :
  ch == 92 ? set_err(s, 31) :
  (is_first == 1 && ch == 47) ? set_err(s, 32) :
  ch == 47 ?
    ((r(s, 79) == 2 && r(s, 78) == 2) ? set_err(s, 33) :
     w(w(w(s, 76, r(s, 76) + 1), 78, 0), 79, 0)) :
  w(w(w(s, 76, r(s, 76) + 1),
      78, r(s, 78) + (ch == 46 ? 1 : 0)),
      79, r(s, 79) + 1);

fn fn_scan_step(s:ints, next_phase:int) -> ints =
  r(s, 76) >= r(s, 77) ? __l_fn_done(s, next_phase) :
  __l_fn_char(s, r(s, r(s, 76)), (r(s, 76) == r(s, 67) ? 1 : 0));

fn check_method_sizes(meth:int, csz:int, usz:int) -> int =
  (meth != 0 && meth != 8) ? 12 :
  usz > 16777216 ? 13 :
  (meth == 0 && usz != csz) ? 15 :
  (meth == 8 && usz > 0 && (csz == 0 || usz > csz * 100)) ? 14 : 0;

fn __l_lfh_start_fn(s:ints, p:int, fnlen:int, nextp:int) -> ints =
  w(w(w(w(w(w(w(s, 66, 1), 67, p + 30), 76, p + 30), 77, p + 30 + fnlen),
    78, 0), 79, 0), 80, nextp);

fn __l_lfh_chk(s:ints, p:int, cd_off:int, meth:int, csz:int, usz:int, fnlen:int, exlen:int) -> ints =
  (le32_ok(s, p + 18) == 0 || le32_ok(s, p + 22) == 0) ? set_err(s, 13) :
  check_method_sizes(meth, csz, usz) != 0 ? set_err(s, check_method_sizes(meth, csz, usz)) :
  fnlen == 0 ? set_err(s, 34) :
  (p + 30 + fnlen + exlen + csz) > cd_off ? set_err(s, 16) :
  __l_lfh_start_fn(w(s, 74, r(s, 74) + 1), p, fnlen, p + 30 + fnlen + exlen + csz);

fn lfh_hdr_step(s:ints) -> ints =
  r(s, 67) == r(s, 71) ?
    (r(s, 74) != r(s, 73) ? set_err(s, 17) : w(w(s, 66, 2), 67, r(s, 71))) :
  (r(s, 67) + 30) > r(s, 71) ? set_err(s, 10) :
  is_sig(s, r(s, 67), 80, 75, 3, 4) == 0 ? set_err(s, 11) :
  __l_lfh_chk(s, r(s, 67), r(s, 71),
    le16(s, r(s, 67) + 8),
    le32(s, r(s, 67) + 18),
    le32(s, r(s, 67) + 22),
    le16(s, r(s, 67) + 26),
    le16(s, r(s, 67) + 28));

fn __l_cdh_start_fn(s:ints, p:int, fnlen:int, nextp:int) -> ints =
  w(w(w(w(w(w(w(s, 66, 3), 67, p + 46), 76, p + 46), 77, p + 46 + fnlen),
    78, 0), 79, 0), 80, nextp);

fn __l_cdh_chk(s:ints, p:int, eocd_off:int, meth:int, csz:int, usz:int,
               fnlen:int, exlen:int, fclen:int, ext_hi:int, loc_off:int) -> ints =
  (le32_ok(s, p + 20) == 0 || le32_ok(s, p + 24) == 0 || le32_ok(s, p + 42) == 0) ? set_err(s, 23) :
  check_method_sizes(meth, csz, usz) != 0 ? set_err(s, check_method_sizes(meth, csz, usz) + 10) :
  (ext_hi & 61440) == 40960 ? set_err(s, 25) :
  loc_off >= (r(s, 71) - 100) ? set_err(s, 26) :
  fnlen == 0 ? set_err(s, 34) :
  (p + 46 + fnlen + exlen + fclen) > eocd_off ? set_err(s, 27) :
  __l_cdh_start_fn(w(s, 75, r(s, 75) + 1), p, fnlen, p + 46 + fnlen + exlen + fclen);

fn cdh_hdr_step(s:ints) -> ints =
  r(s, 67) == r(s, 70) ?
    (r(s, 75) != r(s, 73) ? set_err(s, 28) : w(s, 66, 4)) :
  (r(s, 67) + 46) > r(s, 70) ? set_err(s, 20) :
  is_sig(s, r(s, 67), 80, 75, 1, 2) == 0 ? set_err(s, 21) :
  __l_cdh_chk(s, r(s, 67), r(s, 70),
    le16(s, r(s, 67) + 10),
    le32(s, r(s, 67) + 20),
    le32(s, r(s, 67) + 24),
    le16(s, r(s, 67) + 28),
    le16(s, r(s, 67) + 30),
    le16(s, r(s, 67) + 32),
    le16(s, r(s, 67) + 40),
    le32(s, r(s, 67) + 42));

fn zip_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) == 0 ? lfh_hdr_step(s) :
  r(s, 66) == 1 ? fn_scan_step(s, 0) :
  r(s, 66) == 2 ? cdh_hdr_step(s) :
  r(s, 66) == 3 ? fn_scan_step(s, 2) : s;

fn __l_zip_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) != 4 ? set_err(s, 29) :
  set_err(s, 0);

fn __l_zip_run(s:ints, eocd_off:int, cd_off:int, cd_size:int, tot:int) -> ints =
  __l_zip_fin(iterate(zip_step, 128,
    w(w(w(w(w(w(w(w(s, 66, 0), 67, 100), 69, 0),
      70, 100 + eocd_off), 71, 100 + cd_off), 72, cd_size), 73, tot), 74, 0)));

fn __l_eocd_chk(s:ints, blen:int, eocd_off:int, ep:int) -> ints =
  (eocd_off + 22 + le16(s, ep + 20)) != blen ? set_err(s, 2) :
  (le16(s, ep + 4) != 0 || le16(s, ep + 6) != 0) ? set_err(s, 3) :
  le16(s, ep + 8) != le16(s, ep + 10) ? set_err(s, 4) :
  le16(s, ep + 10) > 32 ? set_err(s, 5) :
  (le32_ok(s, ep + 12) == 0 || le32_ok(s, ep + 16) == 0) ? set_err(s, 6) :
  (le32(s, ep + 16) + le32(s, ep + 12)) != eocd_off ? set_err(s, 6) :
  __l_zip_run(w(s, 75, 0), eocd_off, le32(s, ep + 16), le32(s, ep + 12), le16(s, ep + 10));

fn validate_zip(s:ints, blen:int, eocd_off:int) -> ints =
  (blen < 22 || eocd_off < 0 || (eocd_off + 22) > blen) ? set_err(s, 1) :
  is_sig(s, 100 + eocd_off, 80, 75, 5, 6) == 0 ? set_err(s, 7) :
  __l_eocd_chk(s, blen, eocd_off, 100 + eocd_off);

// ---------- Test fixture builders ----------
fn clr_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 256, s);

fn put16(s:ints, p:int, v:int) -> ints = w(w(s, p, v & 255), p + 1, (v / 256) & 255);
fn put32(s:ints, p:int, v:int) -> ints =
  w(w(w(w(s, p, v & 255), p + 1, (v / 256) & 255), p + 2, (v / 65536) & 255), p + 3, (v / 16777216) & 255);

// Put LFH at p (30B + 1B name 'a' at p+30 + csz payload)
fn put_lfh1(s:ints, p:int, meth:int, csz:int, usz:int, ch:int) -> ints =
  w(put16(put32(put32(put16(put32(s, p, 67324752), p + 8, meth), p + 18, csz), p + 22, usz), p + 26, 1), p + 30, ch);

// Put CDH at p (46B + 1B name 'a' at p+46)
fn put_cdh1(s:ints, p:int, meth:int, csz:int, usz:int, ext_hi:int, loc_off:int, ch:int) -> ints =
  w(put32(put16(put16(put32(put32(put16(put32(s, p, 33639248), p + 10, meth), p + 20, csz), p + 24, usz), p + 28, 1), p + 40, ext_hi), p + 42, loc_off), p + 46, ch);

// Put EOCD at p
fn put_eocd(s:ints, p:int, disk:int, cddisk:int, de:int, tot:int, cd_sz:int, cd_off:int, cmt:int) -> ints =
  put16(put32(put32(put16(put16(put16(put16(put32(s, p, 101010256), p + 4, disk), p + 6, cddisk),
    p + 8, de), p + 10, tot), p + 12, cd_sz), p + 16, cd_off), p + 20, cmt);

// Standard 1-entry archive: LFH=0..30+1+csz, CDH=cd..cd+47, EOCD=cd+47..cd+69
fn std1(s:ints, meth:int, csz:int, usz:int, ext_hi:int, ch:int) -> ints =
  put_eocd(
    put_cdh1(
      put_lfh1(clr(s), 100, meth, csz, usz, ch),
      100 + 31 + csz, meth, csz, usz, ext_hi, 0, ch),
    100 + 31 + csz + 47, 0, 0, 1, 1, 47, 31 + csz, 0);

// Empty valid archive (EOCD only, 22B)
fn empty_zip(s:ints) -> ints = put_eocd(clr(s), 100, 0, 0, 0, 0, 0, 0, 0);

// 1-entry with 2-byte filename (c0, c1)
fn std1_f2(s:ints, c0:int, c1:int) -> ints =
  put_eocd(
    w(w(put32(put16(put32(put32(put16(put32(
      w(w(put16(put32(put32(put16(put32(clr(s), 100, 67324752), 108, 0), 118, 2), 122, 2), 126, 2),
        130, c0), 131, c1),
      134, 33639248), 144, 0), 154, 2), 158, 2), 162, 2), 176, 0), 180, c0), 181, c1),
    182, 0, 0, 1, 1, 48, 34, 0);

// 1-entry with 3-byte filename (c0, c1, c2)
fn std1_f3(s:ints, c0:int, c1:int, c2:int) -> ints =
  put_eocd(
    w(w(w(put32(put16(put32(put32(put16(put32(
      w(w(w(put16(put32(put32(put16(put32(clr(s), 100, 67324752), 108, 0), 118, 0), 122, 0), 126, 3),
        130, c0), 131, c1), 132, c2),
      133, 33639248), 143, 0), 153, 0), 157, 0), 161, 3), 175, 0), 179, c0), 180, c1), 181, c2),
    182, 0, 0, 1, 1, 49, 33, 0);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_zip(empty_zip(s), 22, 0), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 0, 0, 0, 0, 0, 0, 4), 26, 0), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 0, 97), 100, 78), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_zip(std1(s, 0, 4, 4, 0, 97), 104, 82), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_zip(std1(s, 8, 10, 100, 0, 97), 110, 88), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_zip(std1(s, 8, 10, 1000, 0, 97), 110, 88), 5, 1); // exact 100x
fn __l_t6(s:ints) -> ints = rec(validate_zip(std1(s, 0, 2, 2, 33188, 120), 102, 80), 6, 1); // regular file 0x81A4
fn __l_t7(s:ints) -> ints = rec(validate_zip(std1_f2(s, 97, 98), 104, 82), 7, 1); // "ab"
fn __l_t8(s:ints) -> ints = rec(validate_zip(std1_f3(s, 97, 46, 98), 104, 82), 8, 1); // "a.b"
fn __l_t9(s:ints) -> ints = rec(validate_zip(std1_f3(s, 97, 47, 98), 104, 82), 9, 1); // "a/b"
fn __l_t10(s:ints) -> ints = rec(validate_zip(std1_f3(s, 46, 97, 98), 104, 82), 10, 1); // ".ab"
fn __l_t11(s:ints) -> ints = rec(validate_zip(std1_f3(s, 97, 46, 46), 104, 82), 11, 1); // "a.." (not segment)
fn __l_t12(s:ints) -> ints = rec(validate_zip(std1(s, 8, 5, 0, 0, 97), 105, 83), 12, 1); // deflate 0 usz
fn __l_t13(s:ints) -> ints = rec(validate_zip(std1(s, 0, 1, 1, 16877, 100), 101, 79), 13, 1); // dir 0x41ED
fn __l_t14(s:ints) -> ints = rec(validate_zip(std1(s, 8, 1, 100, 0, 46), 101, 79), 14, 1); // single "." name
fn __l_t15(s:ints) -> ints = rec(validate_zip(std1(s, 0, 8, 8, 0, 95), 108, 86), 15, 1); // "_"

// Negative / fail-closed tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_zip(empty_zip(s), 21, 0), 16, 0); // truncated EOCD
fn __l_t17(s:ints) -> ints = rec(validate_zip(empty_zip(s), 25, 0), 17, 0); // trailing garbage
fn __l_t18(s:ints) -> ints = rec(validate_zip(w(empty_zip(s), 100, 88), 22, 0), 18, 0); // bad EOCD sig
fn __l_t19(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 1, 0, 0, 0, 0, 0, 0), 22, 0), 19, 0); // disk!=0
fn __l_t20(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 0, 1, 0, 0, 0, 0, 0), 22, 0), 20, 0); // cd_disk!=0
fn __l_t21(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 0, 0, 1, 2, 0, 0, 0), 22, 0), 21, 0); // disk_e!=tot
fn __l_t22(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 0, 0, 33, 33, 0, 0, 0), 22, 0), 22, 0); // >32 entries
fn __l_t23(s:ints) -> ints = rec(validate_zip(put_eocd(clr(s), 100, 0, 0, 0, 0, 5, 0, 0), 22, 0), 23, 0); // cd_off+sz!=eocd
fn __l_t24(s:ints) -> ints = rec(validate_zip(w(std1(s, 0, 0, 0, 0, 97), 100, 88), 100, 78), 24, 0); // bad LFH sig
fn __l_t25(s:ints) -> ints = rec(validate_zip(w(std1(s, 0, 0, 0, 0, 97), 131, 88), 100, 78), 25, 0); // bad CDH sig
fn __l_t26(s:ints) -> ints = rec(validate_zip(std1(s, 12, 0, 0, 0, 97), 100, 78), 26, 0); // bad method BZIP2
fn __l_t27(s:ints) -> ints = rec(validate_zip(std1(s, 99, 0, 0, 0, 97), 100, 78), 27, 0); // bad method AES
fn __l_t28(s:ints) -> ints = rec(validate_zip(std1(s, 0, 4, 8, 0, 97), 104, 82), 28, 0); // STORE mismatch
fn __l_t29(s:ints) -> ints = rec(validate_zip(std1(s, 8, 10, 1001, 0, 97), 110, 88), 29, 0); // DEFLATE >100x bomb
fn __l_t30(s:ints) -> ints = rec(validate_zip(std1(s, 8, 0, 10, 0, 97), 100, 78), 30, 0); // DEFLATE 0 comp bomb
fn __l_t31(s:ints) -> ints = rec(validate_zip(std1(s, 8, 200000, 16777217, 0, 97), 100, 78), 31, 0); // >16MB cap
fn __l_t32(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 40960, 97), 100, 78), 32, 0); // symlink 0xA000
fn __l_t33(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 41471, 97), 100, 78), 33, 0); // symlink 0xA1FF
fn __l_t34(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 0, 47), 100, 78), 34, 0); // leading '/'
fn __l_t35(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 0, 92), 100, 78), 35, 0); // backslash '\'
fn __l_t36(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 0, 0), 100, 78), 36, 0); // NUL byte
fn __l_t37(s:ints) -> ints = rec(validate_zip(std1(s, 0, 0, 0, 0, 10), 100, 78), 37, 0); // ctrl LF
fn __l_t38(s:ints) -> ints = rec(validate_zip(std1_f2(s, 46, 46), 104, 82), 38, 0); // ".."
fn __l_t39(s:ints) -> ints = rec(validate_zip(std1_f3(s, 46, 46, 47), 104, 82), 39, 0); // "../"
fn __l_t40(s:ints) -> ints = rec(validate_zip(std1_f3(s, 47, 46, 46), 104, 82), 40, 0); // "/.."
fn __l_t41(s:ints) -> ints = rec(validate_zip(put_eocd(std1(s, 0, 0, 0, 0, 97), 178, 0, 0, 2, 2, 47, 31, 0), 100, 78), 41, 0); // LFH count!=total
fn __l_t42(s:ints) -> ints = rec(validate_zip(put32(std1(s, 0, 0, 0, 0, 97), 173, 31), 100, 78), 42, 0); // CDH loc_off>=cd_off
fn __l_t43(s:ints) -> ints = rec(validate_zip(w(std1(s, 0, 0, 0, 0, 97), 126, 0), 100, 78), 43, 0); // empty fname

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
