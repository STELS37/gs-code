// ar_unix_archive_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict Unix/GNU `ar` archive parser & security verifier:
//   8-byte magic "!<arch>\n", 60-byte ASCII header, fmag 0x60 0x0A, strict decimal
//   mtime/uid/gid/size, strict octal mode, 2-byte even '\n' alignment padding,
//   anti-traversal member name guard (allows single trailing GNU '/'), member cap <= 32,
//   file size cap <= 16 MiB (16777216), no truncation or trailing garbage.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, c:int) -> ints = w(s, 69, c);

fn is_dec(ch:int) -> int = (ch >= 48 && ch <= 57) ? 1 : 0;
fn is_oct(ch:int) -> int = (ch >= 48 && ch <= 55) ? 1 : 0;

// Registers:
// s[66]=phase (0=hdr_init, 1=byte_scan, 2=done)
// s[67]=pos, s[68]=end(100+blen), s[69]=err
// s[70]=idx(0..59), s[71]=count, s[72]=size_acc
// s[73]=name_len, s[74]=name_dots, s[75]=name_ended, s[76]=slash_seen
// s[77]=fld_dig_seen, s[78]=fld_sp_seen

fn chk_magic(s:ints) -> int =
  (r(s, 100) == 33 && r(s, 101) == 60 && r(s, 102) == 97 && r(s, 103) == 114 &&
   r(s, 104) == 99 && r(s, 105) == 104 && r(s, 106) == 62 && r(s, 107) == 10) ? 1 : 0;

fn hdr_init(s:ints) -> ints =
  r(s, 67) == r(s, 68) ? w(s, 66, 2) :
  r(s, 71) >= 32 ? set_err(s, 11) :
  (r(s, 67) + 60) > r(s, 68) ? set_err(s, 2) :
  w(w(w(w(w(w(w(w(w(w(s, 70, 0), 72, 0), 73, 0), 74, 0),
    75, 0), 76, 0), 77, 0), 78, 0), 71, r(s, 71) + 1), 66, 1);

fn __l_name_step(s:ints, ch:int, i:int) -> ints =
  (ch < 32 || ch > 126) ? set_err(s, 20) :
  ch == 92 ? set_err(s, 21) :
  ch == 32 ?
    w(w(s, 75, 1), 70, i + 1) :
  r(s, 75) == 1 ? set_err(s, 22) :
  r(s, 76) == 1 ? set_err(s, 23) :
  ch == 47 ?
    (r(s, 73) == 0 ? set_err(s, 23) :
     w(w(s, 76, 1), 70, i + 1)) :
  w(w(w(s, 73, r(s, 73) + 1),
      74, r(s, 74) + (ch == 46 ? 1 : 0)),
      70, i + 1);

fn __l_field_end(s:ints, next_i:int) -> ints =
  r(s, 77) == 0 ? set_err(s, 30) :
  w(w(w(s, 77, 0), 78, 0), 70, next_i);

fn __l_dec_step(s:ints, ch:int, i:int, last_i:int) -> ints =
  ch == 32 ?
    (r(s, 77) == 0 ? set_err(s, 31) :
     (i == last_i ? __l_field_end(s, i + 1) : w(w(s, 78, 1), 70, i + 1))) :
  is_dec(ch) == 0 ? set_err(s, 32) :
  r(s, 78) == 1 ? set_err(s, 33) :
  (i == last_i ? w(w(w(s, 77, 0), 78, 0), 70, i + 1) : w(w(s, 77, 1), 70, i + 1));

fn __l_oct_step(s:ints, ch:int, i:int, last_i:int) -> ints =
  ch == 32 ?
    (r(s, 77) == 0 ? set_err(s, 34) :
     (i == last_i ? __l_field_end(s, i + 1) : w(w(s, 78, 1), 70, i + 1))) :
  is_oct(ch) == 0 ? set_err(s, 35) :
  r(s, 78) == 1 ? set_err(s, 36) :
  (i == last_i ? w(w(w(s, 77, 0), 78, 0), 70, i + 1) : w(w(s, 77, 1), 70, i + 1));

fn __l_sz_acc(s:ints, dig:int, i:int) -> ints =
  (r(s, 72) > 1677721 || (r(s, 72) == 1677721 && dig > 6)) ? set_err(s, 40) :
  w(w(w(s, 72, r(s, 72) * 10 + dig), 77, 1), 70, i + 1);

fn __l_sz_step(s:ints, ch:int, i:int) -> ints =
  ch == 32 ?
    (r(s, 77) == 0 ? set_err(s, 37) : w(w(s, 78, 1), 70, i + 1)) :
  is_dec(ch) == 0 ? set_err(s, 38) :
  r(s, 78) == 1 ? set_err(s, 39) :
  __l_sz_acc(s, ch - 48, i);

fn __l_hdr_finish(s:ints, p:int, sz:int) -> ints =
  (r(s, 73) == 0) ? set_err(s, 24) :
  (r(s, 73) == 2 && r(s, 74) == 2) ? set_err(s, 25) :
  (p + 60 + sz + (sz & 1)) > r(s, 68) ? set_err(s, 41) :
  ((sz & 1) == 1 && r(s, p + 60 + sz) != 10) ? set_err(s, 42) :
  w(w(s, 67, p + 60 + sz + (sz & 1)), 66, 0);

fn byte_scan(s:ints) -> ints =
  r(s, 70) < 16 ? __l_name_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70)) :
  r(s, 70) < 28 ? __l_dec_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70), 27) :
  r(s, 70) < 34 ? __l_dec_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70), 33) :
  r(s, 70) < 40 ? __l_dec_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70), 39) :
  r(s, 70) < 48 ? __l_oct_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70), 47) :
  r(s, 70) < 58 ? __l_sz_step(s, r(s, r(s, 67) + r(s, 70)), r(s, 70)) :
  r(s, 70) == 58 ?
    (r(s, r(s, 67) + 58) != 96 ? set_err(s, 3) : w(s, 70, 59)) :
  r(s, r(s, 67) + 59) != 10 ? set_err(s, 3) :
  __l_hdr_finish(s, r(s, 67), r(s, 72));

fn ar_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) == 0 ? hdr_init(s) :
  r(s, 66) == 1 ? byte_scan(s) : s;

fn __l_ar_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) != 2 ? set_err(s, 43) :
  set_err(s, 0);

fn validate_ar(s:ints, blen:int) -> ints =
  blen < 8 ? set_err(s, 1) :
  chk_magic(s) == 0 ? set_err(s, 1) :
  __l_ar_fin(iterate(ar_step, 256,
    w(w(w(w(w(s, 66, 0), 67, 108), 68, 100 + blen), 69, 0), 71, 0)));

// ---------- Test fixture builders ----------
fn sp_step(s:ints, i:int) -> ints = w(s, 100 + i, 32);
fn clr_sp(s:ints) -> ints = iterate(sp_step, 260, s);

fn put_magic(s:ints) -> ints =
  w(w(w(w(w(w(w(w(clr_sp(s), 100, 33), 101, 60), 102, 97), 103, 114),
    104, 99), 105, 104), 106, 62), 107, 10);

// Write minimal valid 60-byte header at p with name "a" (or caller overwrites), mtime=0, uid=0, gid=0, mode=100644, size='0', fmag=0x60 0x0A
fn put_hdr(s:ints, p:int, c0:int, sz_ch:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    p, c0),
    p + 16, 48), p + 28, 48), p + 34, 48),
    p + 40, 49), p + 41, 48), p + 42, 48), p + 43, 54), p + 44, 52), p + 45, 52),
    p + 48, sz_ch), p + 58, 96), p + 59, 10), p + 60, 65);

fn mk1(s:ints, c0:int, sz_ch:int) -> ints = put_hdr(put_magic(s), 108, c0, sz_ch);

fn mk1_pad(s:ints, sz_ch:int, pad_ch:int) -> ints =
  w(put_hdr(put_magic(s), 108, 97, sz_ch), 168 + (sz_ch - 48), pad_ch);

fn mk2(s:ints) -> ints =
  put_hdr(put_hdr(put_magic(s), 108, 97, 50), 170, 98, 48); // "a" (2B) + "b" (0B) = 8+62+60=130B

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_ar(put_magic(s), 8), 0, 1); // empty ar
fn __l_t1(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 48), 68), 1, 1); // "a" size 0
fn __l_t2(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 50), 70), 2, 1); // "a" size 2 (even)
fn __l_t3(s:ints) -> ints = rec(validate_ar(mk1_pad(s, 49, 10), 70), 3, 1); // "a" size 1 + '\n'
fn __l_t4(s:ints) -> ints = rec(validate_ar(mk1_pad(s, 51, 10), 72), 4, 1); // "a" size 3 + '\n'
fn __l_t5(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 109, 47), 68), 5, 1); // GNU "a/"
fn __l_t6(s:ints) -> ints = rec(validate_ar(w(w(mk1(s, 97, 48), 109, 98), 110, 47), 68), 6, 1); // "ab/"
fn __l_t7(s:ints) -> ints = rec(validate_ar(w(w(mk1(s, 97, 48), 109, 46), 110, 99), 68), 7, 1); // "a.c"
fn __l_t8(s:ints) -> ints = rec(validate_ar(w(mk1(s, 46, 48), 109, 97), 68), 8, 1); // ".a"
fn __l_t9(s:ints) -> ints = rec(validate_ar(w(w(mk1(s, 97, 48), 109, 46), 110, 46), 68), 9, 1); // "a.."
fn __l_t10(s:ints) -> ints = rec(validate_ar(w(mk1(s, 95, 48), 109, 48), 68), 10, 1); // "_0"
fn __l_t11(s:ints) -> ints = rec(validate_ar(mk2(s), 130), 11, 1); // 2-member archive
fn __l_t12(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 125, 57), 68), 12, 1); // mtime "09"
fn __l_t13(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 137, 49), 68), 13, 1); // uid "01"
fn __l_t14(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 143, 55), 68), 14, 1); // gid "07"
fn __l_t15(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 154, 55), 68), 15, 1); // mode "1006447"

// Negative / fail-closed tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_ar(put_magic(s), 7), 16, 0); // truncated magic
fn __l_t17(s:ints) -> ints = rec(validate_ar(w(put_magic(s), 100, 88), 8), 17, 0); // bad magic
fn __l_t18(s:ints) -> ints = rec(validate_ar(w(put_magic(s), 107, 13), 8), 18, 0); // bad magic LF
fn __l_t19(s:ints) -> ints = rec(validate_ar(put_magic(s), 20), 19, 0); // truncated header
fn __l_t20(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 48), 69), 20, 0); // trailing 1B
fn __l_t21(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 50), 69), 21, 0); // truncated data
fn __l_t22(s:ints) -> ints = rec(validate_ar(mk1_pad(s, 49, 32), 70), 22, 0); // wrong odd pad ' '
fn __l_t23(s:ints) -> ints = rec(validate_ar(mk1_pad(s, 49, 0), 70), 23, 0); // wrong odd pad NUL
fn __l_t24(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 166, 95), 68), 24, 0); // bad fmag[0]
fn __l_t25(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 167, 13), 68), 25, 0); // bad fmag[1]
fn __l_t26(s:ints) -> ints = rec(validate_ar(mk1(s, 32, 48), 68), 26, 0); // empty name
fn __l_t27(s:ints) -> ints = rec(validate_ar(mk1(s, 47, 48), 68), 27, 0); // bare "/"
fn __l_t28(s:ints) -> ints = rec(validate_ar(w(w(mk1(s, 97, 48), 109, 47), 110, 98), 68), 28, 0); // "a/b"
fn __l_t29(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 109, 92), 68), 29, 0); // backslash
fn __l_t30(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 109, 0), 68), 30, 0); // NUL in name
fn __l_t31(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 109, 10), 68), 31, 0); // LF in name
fn __l_t32(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 110, 98), 68), 32, 0); // space inside name
fn __l_t33(s:ints) -> ints = rec(validate_ar(w(mk1(s, 46, 48), 109, 46), 68), 33, 0); // ".."
fn __l_t34(s:ints) -> ints = rec(validate_ar(w(w(mk1(s, 46, 48), 109, 46), 110, 47), 68), 34, 0); // "../"
fn __l_t35(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 45), 68), 35, 0); // negative size '-'
fn __l_t36(s:ints) -> ints = rec(validate_ar(mk1(s, 97, 32), 68), 36, 0); // empty size
fn __l_t37(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 49), 158, 49), 69), 37, 0); // space inside size
fn __l_t38(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 124, 65), 68), 38, 0); // non-dec mtime
fn __l_t39(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 136, 32), 68), 39, 0); // empty uid
fn __l_t40(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 142, 65), 68), 40, 0); // non-dec gid
fn __l_t41(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 153, 56), 68), 41, 0); // non-oct mode '8'
fn __l_t42(s:ints) -> ints = rec(validate_ar(w(mk1(s, 97, 48), 148, 32), 68), 42, 0); // empty mode
fn __l_t43(s:ints) -> ints = rec(validate_ar(
  w(w(w(w(w(w(w(w(mk1(s, 97, 49), 157, 54), 158, 55), 159, 55), 160, 55),
    161, 50), 162, 49), 163, 55), 164, 32), 68), 43, 0); // size 16777217 > 16 MiB

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
