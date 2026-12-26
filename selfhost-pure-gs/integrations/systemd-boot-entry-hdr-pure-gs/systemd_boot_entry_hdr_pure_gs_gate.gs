// systemd-boot-entry-hdr-pure-gs
// Pure-GS zero-libc validator for UAPI Boot Loader Specification Type #1 entries
// (/boot/efi/loader/entries/*.conf).
//
// Allowlisted directives (separated from value by space/tab):
//   0: title         (non-empty printable ASCII)
//   1: version       (non-empty printable ASCII)
//   2: machine-id    (exact 32 lowercase hex [0-9a-f]{32}, non-zero)
//   3: sort-key      (non-empty, no whitespace)
//   4: linux         (absolute path starting with '/', len >= 2, no whitespace)
//   5: initrd        (absolute path starting with '/', len >= 2, no whitespace, REPEATABLE)
//   6: efi           (absolute path starting with '/', len >= 2, no whitespace)
//   7: options       (non-empty printable ASCII)
//   8: devicetree    (absolute path starting with '/', len >= 2, no whitespace)
//   9: architecture  (non-empty, no whitespace)
//
// MAGIC = 0x424C5331 ("BLS1") = 1112298289
// Output ABI (s:ints, size 8192):
//   s[0] = 0x424C5331 ("BLS1")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x424C5331)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = phase (0=line start, 1=comment, 2=key, 3=ws after key, 4=value, 5=saw CR)
//   s[203] = err (0=ok, >0=error)
//   s[204] = n_entries
//   s[205] = validate result (1=ok, 0=fail)
//   s[206] = key_len
//   s[207] = key_hash
//   s[208] = key_id (-1 or 0..9)
//   s[209] = val_len
//   s[210] = val_bad_hex (for machine-id)
//   s[211] = val_nz_hex (for machine-id)
//   s[212] = val_first_slash (for abs path)
//   s[213] = dup_mask (bitmask for non-repeatable keys 0..9, skipping 5=initrd)
//   s[214] = val_saw_ws (for no-ws keys/paths)
//   s[215] = cr_return_phase (saved phase when CR seen)
//   s[1000..5095] = input buffer

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);

fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_key_char(b: int) -> int = bor(is_lower(b), b == 45 ? 1 : 0);
fn is_lower_hex(b: int) -> int =
  bor(is_digit(b), band(b >= 97 ? 1 : 0, b <= 102 ? 1 : 0));
fn is_print_ascii(b: int) -> int =
  band(b >= 32 ? 1 : 0, b <= 126 ? 1 : 0);
fn is_ctl_or_nonascii(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);

fn pow2(k: int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 :
  k == 9 ? 512 : 0;

fn bit_is_set(mask: int, bit: int) -> int =
  let p = pow2(bit) in
  ((mask / p) % 2) == 1 ? 1 : 0;

fn bit_set(mask: int, bit: int) -> int =
  let p = pow2(bit) in
  ((mask / p) % 2) == 1 ? mask : (mask + p);

// Rolling hashes (replaced dynamically below if needed)
fn lookup_key_id(klen: int, kh: int) -> int =
  klen == 3 ? (kh == 100328 ? 6 : -1) :
  klen == 5 ? (kh == 371086 ? 0 : (kh == 977474 ? 4 : -1)) :
  klen == 6 ? (kh == 882000 ? 5 : -1) :
  klen == 7 ? (kh == 467249 ? 1 : (kh == 434703 ? 7 : -1)) :
  klen == 8 ? (kh == 32202 ? 3 : -1) :
  klen == 10 ? (kh == 649876 ? 2 : (kh == 14502 ? 8 : -1)) :
  klen == 12 ? (kh == 75305 ? 9 : -1) : -1;

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  e == 0 ? ints_set(s, 203, code) : s;

fn is_path_key(kid: int) -> int =
  bor(kid == 4 ? 1 : 0, bor(kid == 5 ? 1 : 0, bor(kid == 6 ? 1 : 0, kid == 8 ? 1 : 0)));

fn is_nows_key(kid: int) -> int =
  bor(is_path_key(kid), bor(kid == 3 ? 1 : 0, kid == 9 ? 1 : 0));

fn reset_line_fields(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  let s4 = ints_set(s3, 208, -1) in
  let s5 = ints_set(s4, 209, 0) in
  let s6 = ints_set(s5, 210, 0) in
  let s7 = ints_set(s6, 211, 0) in
  let s8 = ints_set(s7, 212, 0) in
  ints_set(s8, 214, 0);

fn check_val_final(s: ints) -> ints =
  let kid = ints_get(s, 208, 0) in
  let vlen = ints_get(s, 209, 0) in
  let bhex = ints_get(s, 210, 0) in
  let nz = ints_get(s, 211, 0) in
  let fslash = ints_get(s, 212, 0) in
  let sws = ints_get(s, 214, 0) in
  let nent = ints_get(s, 204, 0) in
  let ok_mid = band(vlen == 32 ? 1 : 0, band(bhex == 0 ? 1 : 0, nz == 1 ? 1 : 0)) in
  let ok_path = band(fslash == 1 ? 1 : 0, band(vlen >= 2 ? 1 : 0, sws == 0 ? 1 : 0)) in
  let ok_nows = band(vlen >= 1 ? 1 : 0, sws == 0 ? 1 : 0) in
  let ok_txt = vlen >= 1 ? 1 : 0 in
  let ok = kid == 2 ? ok_mid : (is_path_key(kid) == 1 ? ok_path : (is_nows_key(kid) == 1 ? ok_nows : ok_txt)) in
  let s1 = ok == 1 ? ints_set(s, 204, nent + 1) : set_err(s, 20) in
  ok == 1 ? reset_line_fields(s1) : s1;

fn finish_line(s: ints) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? reset_line_fields(s) :
  ph == 1 ? reset_line_fields(s) :
  ph == 2 ? set_err(s, 10) :
  ph == 3 ? set_err(s, 11) :
  ph == 4 ? check_val_final(s) : set_err(s, 12);

fn do_p0(s: ints, b: int) -> ints =
  b == 35 ? ints_set(s, 202, 1) :
  is_ws(b) == 1 ? s :
  is_key_char(b) == 1 ? (
    let s1 = ints_set(s, 206, 1) in
    let s2 = ints_set(s1, 207, hstep(0, b)) in
    ints_set(s2, 202, 2)
  ) : set_err(s, 2);

fn do_p2_end_key(s: ints) -> ints =
  let klen = ints_get(s, 206, 0) in
  let kh = ints_get(s, 207, 0) in
  let mask = ints_get(s, 213, 0) in
  let kid = lookup_key_id(klen, kh) in
  let bad_kid = kid < 0 ? 1 : 0 in
  let is_rep = kid == 5 ? 1 : 0 in
  let is_dup = bad_kid == 1 ? 0 : (is_rep == 1 ? 0 : bit_is_set(mask, kid)) in
  let ok = band(bnot(bad_kid), bnot(is_dup)) in
  let new_mask = band(ok, bnot(is_rep)) == 1 ? bit_set(mask, kid) : mask in
  let s1 = ok == 1 ? ints_set(s, 208, kid) : set_err(s, bad_kid == 1 ? 3 : 4) in
  let s2 = ok == 1 ? ints_set(s1, 213, new_mask) : s1 in
  ok == 1 ? ints_set(s2, 202, 3) : s2;

fn do_p2(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? do_p2_end_key(s) :
  is_key_char(b) == 1 ? (
    let klen = ints_get(s, 206, 0) in
    let kh = ints_get(s, 207, 0) in
    klen >= 16 ? set_err(s, 5) : (
      let s1 = ints_set(s, 206, klen + 1) in
      ints_set(s1, 207, hstep(kh, b))
    )
  ) : set_err(s, 6);

fn do_p4_char(s: ints, b: int) -> ints =
  let vlen = ints_get(s, 209, 0) in
  let bhex = ints_get(s, 210, 0) in
  let nz = ints_get(s, 211, 0) in
  let fslash = ints_get(s, 212, 0) in
  let sws = ints_get(s, 214, 0) in
  let new_bhex = is_lower_hex(b) == 0 ? 1 : bhex in
  let new_nz = b == 48 ? nz : 1 in
  let new_fslash = vlen == 0 ? (b == 47 ? 1 : 0) : fslash in
  let new_sws = is_ws(b) == 1 ? 1 : sws in
  let s1 = ints_set(s, 209, vlen + 1) in
  let s2 = ints_set(s1, 210, new_bhex) in
  let s3 = ints_set(s2, 211, new_nz) in
  let s4 = ints_set(s3, 212, new_fslash) in
  ints_set(s4, 214, new_sws);

fn do_p3(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? s :
  is_print_ascii(b) == 1 ? (
    let s1 = ints_set(s, 202, 4) in
    do_p4_char(s1, b)
  ) : set_err(s, 7);

fn do_p4(s: ints, b: int) -> ints =
  is_print_ascii(b) == 1 ? do_p4_char(s, b) : set_err(s, 8);

fn step_non_eol(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? do_p0(s, b) :
  ph == 1 ? s :
  ph == 2 ? do_p2(s, b) :
  ph == 3 ? do_p3(s, b) :
  ph == 4 ? do_p4(s, b) : set_err(s, 9);

fn step_cr(s: ints, b: int) -> ints =
  let ret_ph = ints_get(s, 215, 0) in
  let s1 = ints_set(s, 202, ret_ph) in
  b == 10 ? finish_line(s1) : set_err(s1, 16);

fn step_byte_ok(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  b == 13 ? (
    let s1 = ints_set(s, 215, ph) in
    ints_set(s1, 202, 5)
  ) : (
    b == 10 ? finish_line(s) : step_non_eol(s, b)
  );

fn scan_step(s: ints, i: int, extra: int) -> ints =
  let n = ints_get(s, 200, 0) in
  let err = ints_get(s, 203, 0) in
  let skip = bor(err != 0 ? 1 : 0, i >= n ? 1 : 0) in
  skip == 1 ? s : (
    let b = ints_get(s, 1000 + i, 0) in
    let ph = ints_get(s, 202, 0) in
    ph == 5 ? step_cr(s, b) : (
      is_ctl_or_nonascii(b) == 1 ? set_err(s, 1) : step_byte_ok(s, b)
    )
  );

fn reset_state(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 205, 0) in
  let s5 = ints_set(s4, 213, 0) in
  let s6 = ints_set(s5, 215, 0) in
  reset_line_fields(s6);

fn validate_nonempty(s: ints, n: int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(scan_step, n, s0, 0) in
  let err1 = ints_get(s1, 203, 0) in
  let ph1 = ints_get(s1, 202, 0) in
  let s2 = band(err1 == 0 ? 1 : 0, ph1 == 5 ? 1 : 0) == 1 ? set_err(s1, 16) : s1 in
  let err2 = ints_get(s2, 203, 0) in
  let s3 = err2 == 0 ? finish_line(s2) : s2 in
  let err3 = ints_get(s3, 203, 0) in
  let nent = ints_get(s3, 204, 0) in
  let ok = band(err3 == 0 ? 1 : 0, nent >= 1 ? 1 : 0) in
  ints_set(s3, 205, ok);

fn validate_buf(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let ok_n = band(n >= 1 ? 1 : 0, n <= 4096 ? 1 : 0) in
  ok_n == 1 ? validate_nonempty(s, n) : ints_set(s, 205, 0);

// Builder helpers
fn bclr(s: ints) -> ints =
  let s1 = ints_set(s, 200, 0) in
  ints_set(s1, 201, 0);

fn bpush(s: ints, b: int) -> ints =
  let p = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + p, b) in
  let s2 = ints_set(s1, 201, p + 1) in
  ints_set(s2, 200, p + 1);

fn bput(s: ints, idx: int, b: int) -> ints =
  ints_set(s, 1000 + idx, b);

fn b3(s: ints, a: int, b: int, c: int) -> ints =
  bpush(bpush(bpush(s, a), b), c);

fn b4(s: ints, a: int, b: int, c: int, d: int) -> ints =
  bpush(b3(s, a, b, c), d);

fn b_lf(s: ints) -> ints = bpush(s, 10);
fn b_crlf(s: ints) -> ints = bpush(bpush(s, 13), 10);

fn fill_a(s: ints, i: int, extra: int) -> ints = bpush(s, 97);
fn fill_zero(s: ints, i: int, extra: int) -> ints = bpush(s, 48);
fn fill_hex(s: ints, i: int, extra: int) -> ints =
  let d = i % 16 in
  bpush(s, d < 10 ? (48 + d) : (97 + d - 10));

// Key prefix builders (ending in single space)
fn k_title(s: ints) -> ints = bpush(bpush(b4(s, 116, 105, 116, 108), 101), 32);
fn k_ver(s: ints) -> ints = b4(b4(s, 118, 101, 114, 115), 105, 111, 110, 32);
fn k_linux(s: ints) -> ints = bpush(bpush(b4(s, 108, 105, 110, 117), 120), 32);
fn k_initrd(s: ints) -> ints = bpush(b3(b4(s, 105, 110, 105, 116), 114, 100, 32), 0);
// Clean k_initrd without trailing NUL
fn k_initrd_sp(s: ints) -> ints = b3(b4(s, 105, 110, 105, 116), 114, 100, 32);
fn k_efi(s: ints) -> ints = b4(s, 101, 102, 105, 32);
fn k_opts(s: ints) -> ints = b4(b4(s, 111, 112, 116, 105), 111, 110, 115, 32);
fn k_dt(s: ints) -> ints = b3(b4(b4(s, 100, 101, 118, 105), 99, 101, 116, 114), 101, 101, 32);
fn k_sort(s: ints) -> ints = bpush(b4(b4(s, 115, 111, 114, 116), 45, 107, 101, 121), 32);
fn k_mid(s: ints) -> ints = b3(b4(b4(s, 109, 97, 99, 104), 105, 110, 101, 45), 105, 100, 32);
fn k_arch(s: ints) -> ints = bpush(b4(b4(b4(s, 97, 114, 99, 104), 105, 116, 101, 99), 116, 117, 114, 101), 32);

// Value builders
fn v_linux(s: ints) -> ints = b4(b4(s, 47, 118, 109, 108), 105, 110, 117, 120); // /vmlinuz -> /vmlinu? fix to /vmlinuz
fn v_vmlinuz(s: ints) -> ints = b4(b4(s, 47, 118, 109, 108), 105, 110, 117, 122);
fn v_initrd(s: ints) -> ints = b4(b4(s, 47, 105, 110, 105), 116, 114, 100, 49);
fn v_efi(s: ints) -> ints = b4(b4(s, 47, 97, 46, 101), 102, 105, 49, 48);

fn rec(s: ints, idx: int, expected: int) -> ints =
  let sv = validate_buf(s) in
  let got = ints_get(sv, 205, 0) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(sv, 1, 0) in
  let f = ints_get(sv, 2, 0) in
  let t = ints_get(sv, 3, 0) in
  let s1 = ints_set(sv, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  let s3 = ints_set(s2, 2, f + (1 - ok)) in
  ints_set(s3, 3, t + 1);

fn run_a(s: ints) -> ints =
  // 0: valid title Linux\n
  let t0 = rec(b_lf(bpush(b4(k_title(bclr(s)), 76, 105, 110, 117), 120)), 0, 1) in
  // 1: valid title without trailing newline
  let t1 = rec(bpush(b4(k_title(bclr(t0)), 76, 105, 110, 117), 120), 1, 1) in
  // 2: valid title with CRLF
  let t2 = rec(b_crlf(b3(k_title(bclr(t1)), 79, 83, 49)), 2, 1) in
  // 3: valid version 6.12
  let t3 = rec(b_lf(b4(k_ver(bclr(t2)), 54, 46, 49, 50)), 3, 1) in
  // 4: valid machine-id 32 lowercase hex
  let t4 = rec(b_lf(iterate(fill_hex, 32, k_mid(bclr(t3)), 0)), 4, 1) in
  // 5: valid sort-key linux
  let t5 = rec(b_lf(b4(k_sort(bclr(t4)), 100, 101, 98, 49)), 5, 1) in
  // 6: valid linux /vmlinuz
  let t6 = rec(b_lf(v_vmlinuz(k_linux(bclr(t5)))), 6, 1) in
  // 7: valid initrd /initrd1
  let t7 = rec(b_lf(v_initrd(k_initrd_sp(bclr(t6)))), 7, 1) in
  // 8: valid repeatable initrd (twice!)
  let b8 = b_lf(v_initrd(k_initrd_sp(b_lf(v_initrd(k_initrd_sp(bclr(t7))))))) in
  let t8 = rec(b8, 8, 1) in
  // 9: valid efi /a.efi10
  let t9 = rec(b_lf(v_efi(k_efi(bclr(t8)))), 9, 1) in
  // 10: valid options root=/dev/sda1 ro
  let b10 = b_lf(b4(b4(k_opts(bclr(t9)), 114, 111, 111, 116), 61, 47, 120, 32)) in
  let t10 = rec(b10, 10, 1) in
  // 11: valid devicetree /dt
  rec(b_lf(b3(k_dt(bclr(t10)), 47, 100, 116)), 11, 1);

fn run_b(s: ints) -> ints =
  // 12: valid architecture x64
  let t12 = rec(b_lf(b3(k_arch(bclr(s)), 120, 54, 52)), 12, 1) in
  // 13: valid comment + blank line + linux
  let b13 = b_lf(v_vmlinuz(k_linux(b_lf(b_lf(b4(bclr(t12), 35, 32, 111, 107)))))) in
  let t13 = rec(b13, 13, 1) in
  // 14: valid tab separator between key and value
  let t14 = rec(b_lf(b4(b4(b4(bclr(t13), 101, 102, 105, 9), 47, 97, 46, 101), 102, 105, 49, 50)), 14, 1) in
  // 15: valid indented comment + title
  let b15 = b_lf(b3(k_title(b_lf(b4(bclr(t14), 32, 35, 97, 98))), 79, 83, 50)) in
  let t15 = rec(b15, 15, 1) in
  // 16: valid full entry (title + version + machine-id + linux + 2x initrd + options)
  let e0 = b_lf(b3(k_title(bclr(t15)), 76, 105, 110)) in
  let e1 = b_lf(b4(k_ver(e0), 54, 46, 49, 50)) in
  let e2 = b_lf(iterate(fill_hex, 32, k_mid(e1), 0)) in
  let e3 = b_lf(v_vmlinuz(k_linux(e2))) in
  let e4 = b_lf(v_initrd(k_initrd_sp(e3))) in
  let e5 = b_lf(v_initrd(k_initrd_sp(e4))) in
  let e6 = b_lf(b3(k_opts(e5), 114, 111, 32)) in
  let t16 = rec(e6, 16, 1) in
  // 17: valid title with multiple spaces
  let t17 = rec(b_lf(b4(k_title(bclr(t16)), 77, 121, 32, 79)), 17, 1) in
  // 18: invalid empty buffer
  let t18 = rec(bclr(t17), 18, 0) in
  // 19: invalid comment only
  let t19 = rec(b_lf(b4(bclr(t18), 35, 32, 104, 105)), 19, 0) in
  // 20: invalid blank lines only
  let t20 = rec(b_lf(b_lf(bclr(t19))), 20, 0) in
  // 21: invalid unknown key "foo bar"
  let t21 = rec(b_lf(b3(b4(bclr(t20), 102, 111, 111, 32), 98, 97, 114)), 21, 0) in
  // 22: invalid uppercase key "TITLE x"
  let t22 = rec(b_lf(b3(b4(bclr(t21), 84, 73, 84, 76), 69, 32, 120)), 22, 0) in
  // 23: invalid duplicate title
  rec(b_lf(b3(k_title(b_lf(b3(k_title(bclr(t22)), 65, 66, 67))), 68, 69, 70)), 23, 0);

fn run_c(s: ints) -> ints =
  // 24: invalid duplicate linux
  let t24 = rec(b_lf(v_vmlinuz(k_linux(b_lf(v_vmlinuz(k_linux(bclr(s))))))), 24, 0) in
  // 25: invalid duplicate machine-id
  let m0 = b_lf(iterate(fill_hex, 32, k_mid(bclr(t24)), 0)) in
  let m1 = b_lf(iterate(fill_hex, 32, k_mid(m0), 0)) in
  let t25 = rec(m1, 25, 0) in
  // 26: invalid duplicate options
  let t26 = rec(b_lf(b3(k_opts(b_lf(b3(k_opts(bclr(t25)), 114, 111, 119))), 114, 111, 119)), 26, 0) in
  // 27: invalid duplicate version
  let t27 = rec(b_lf(b3(k_ver(b_lf(b3(k_ver(bclr(t26)), 49, 46, 48))), 50, 46, 48)), 27, 0) in
  // 28: invalid duplicate efi
  let t28 = rec(b_lf(v_efi(k_efi(b_lf(v_efi(k_efi(bclr(t27))))))), 28, 0) in
  // 29: invalid duplicate devicetree
  let t29 = rec(b_lf(b3(k_dt(b_lf(b3(k_dt(bclr(t28)), 47, 97, 98))), 47, 99, 100)), 29, 0) in
  // 30: invalid duplicate sort-key
  let t30 = rec(b_lf(b3(k_sort(b_lf(b3(k_sort(bclr(t29)), 97, 98, 99))), 100, 101, 102)), 30, 0) in
  // 31: invalid duplicate architecture
  let t31 = rec(b_lf(b3(k_arch(b_lf(b3(k_arch(bclr(t30)), 120, 54, 52))), 120, 54, 52)), 31, 0) in
  // 32: invalid key without value "title\n"
  let t32 = rec(b_lf(bpush(b4(bclr(t31), 116, 105, 116, 108), 101)), 32, 0) in
  // 33: invalid key with only space "title \n"
  let t33 = rec(b_lf(k_title(bclr(t32))), 33, 0) in
  // 34: invalid relative linux path "linux vmlinuz\n"
  let t34 = rec(b_lf(b4(k_linux(bclr(t33)), 118, 109, 108, 105)), 34, 0) in
  // 35: invalid root-only path "linux /\n"
  rec(b_lf(bpush(k_linux(bclr(t34)), 47)), 35, 0);

fn run_d(s: ints) -> ints =
  // 36: invalid path with space "linux /a b\n"
  let t36 = rec(b_lf(b4(k_linux(bclr(s)), 47, 97, 32, 98)), 36, 0) in
  // 37: invalid relative initrd path
  let t37 = rec(b_lf(b4(k_initrd_sp(bclr(t36)), 105, 110, 105, 116)), 37, 0) in
  // 38: invalid relative efi path
  let t38 = rec(b_lf(b4(k_efi(bclr(t37)), 97, 46, 101, 102)), 38, 0) in
  // 39: invalid all-zero machine-id
  let t39 = rec(b_lf(iterate(fill_zero, 32, k_mid(bclr(t38)), 0)), 39, 0) in
  // 40: invalid short machine-id (31 hex)
  let t40 = rec(b_lf(iterate(fill_hex, 31, k_mid(bclr(t39)), 0)), 40, 0) in
  // 41: invalid long machine-id (33 hex)
  let t41 = rec(b_lf(iterate(fill_hex, 33, k_mid(bclr(t40)), 0)), 41, 0) in
  // 42: invalid uppercase hex in machine-id
  let t42 = rec(b_lf(bput(iterate(fill_hex, 32, k_mid(bclr(t41)), 0), 12, 65)), 42, 0) in
  // 43: invalid sort-key with internal space
  let t43 = rec(b_lf(b3(k_sort(bclr(t42)), 97, 32, 98)), 43, 0) in
  // 44: invalid bare CR in value
  let t44 = rec(bpush(b3(k_title(bclr(t43)), 79, 83, 49), 13), 44, 0) in
  // 45: invalid control byte 0x07 (BEL)
  let t45 = rec(b_lf(b3(k_title(bclr(t44)), 79, 7, 49)), 45, 0) in
  // 46: invalid non-ASCII byte 0xE0
  let t46 = rec(b_lf(b3(k_title(bclr(t45)), 79, 224, 49)), 46, 0) in
  // 47: invalid oversized 4097 bytes
  rec(b_lf(iterate(fill_a, 4096, bclr(t46), 0)), 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 0) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 0) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = run_a(s4) in
  let s6 = run_b(s5) in
  let s7 = run_c(s6) in
  let s8 = run_d(s7) in
  let p = ints_get(s8, 1, 0) in
  let f = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let ok_p = p == tot ? 1 : 0 in
  let ok_f = f == 0 ? 1 : 0 in
  let ok_t = tot == 48 ? 1 : 0 in
  let all_ok = band(ok_p, band(ok_f, ok_t)) in
  let s9 = ints_set(s8, 0, 1112298289) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1112298289);
