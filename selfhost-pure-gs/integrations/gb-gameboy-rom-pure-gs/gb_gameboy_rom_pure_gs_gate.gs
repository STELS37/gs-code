// Pure-GS zero-libc strict Nintendo Game Boy (.gb/.gbc) cartridge header
// (0x100..0x14F -> 0x00..0x4F) parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Reference Nintendo logo stored at s[7800..7847]
// Scratch slots: s[7900]=logo_bad, s[7901]=title_bad, s[7902]=cksum
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1195528241) ("GB01")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn u8(s:ints, off:int) -> int = r(s, off) % 256;

fn w8(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w(w(w(w(w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d), off + 4, e), off + 5, f), off + 6, g), off + 7, h);

fn write_logo_at(s:ints, base:int) -> ints =
  let s1 = w8(s, base, 206, 237, 102, 102, 204, 13, 0, 11) in
  let s2 = w8(s1, base + 8, 3, 115, 0, 131, 0, 12, 0, 13) in
  let s3 = w8(s2, base + 16, 0, 8, 17, 31, 136, 137, 0, 14) in
  let s4 = w8(s3, base + 24, 220, 204, 110, 230, 221, 221, 217, 153) in
  let s5 = w8(s4, base + 32, 187, 187, 103, 99, 110, 14, 236, 204) in
  w8(s5, base + 40, 221, 220, 153, 159, 187, 185, 51, 62);

fn check_logo_step(s:ints, i:int) -> ints =
  let a = u8(s, 4 + i) in
  let b = u8(s, 7800 + i) in
  let prev = r(s, 7900) in
  w(s, 7900, (a == b) ? prev : 1);

fn check_title_step(s:ints, i:int) -> ints =
  let c = u8(s, 52 + i) in
  let ok = (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0 in
  let prev = r(s, 7901) in
  w(s, 7901, (ok == 1) ? prev : 1);

fn calc_cksum_step(s:ints, i:int) -> ints =
  let b = u8(s, 52 + i) in
  let prev = r(s, 7902) in
  w(s, 7902, (prev + 511 - b) % 256);

fn is_cart_allowed(t:int) -> int =
  (t == 0 || t == 1 || t == 2 || t == 3 || t == 5 || t == 6
   || t == 15 || t == 16 || t == 17 || t == 18 || t == 19
   || t == 25 || t == 26 || t == 27 || t == 28 || t == 29 || t == 30) ? 1 : 0;

fn validate_and_save(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let s1 = w(w(w(s, 7900, 0), 7901, 0), 7902, 0) in
  let s2 = iterate(check_logo_step, 48, s1) in
  let s3 = iterate(check_title_step, 15, s2) in
  let s4 = iterate(calc_cksum_step, 25, s3) in
  let ok_len = (buf_len >= 80) ? 1 : 0 in
  let ok_logo = (r(s4, 7900) == 0) ? 1 : 0 in
  let ok_title = (r(s4, 7901) == 0) ? 1 : 0 in
  let cgb = u8(s4, 67) in
  let ok_cgb = (cgb == 0 || cgb == 128 || cgb == 192) ? 1 : 0 in
  let sgb = u8(s4, 70) in
  let ok_sgb = (sgb == 0 || sgb == 3) ? 1 : 0 in
  let ok_cart = is_cart_allowed(u8(s4, 71)) in
  let ok_rom = (u8(s4, 72) <= 8) ? 1 : 0 in
  let ok_ram = (u8(s4, 73) <= 5) ? 1 : 0 in
  let ok_dest = (u8(s4, 74) <= 1) ? 1 : 0 in
  let ok_cksum = (r(s4, 7902) == u8(s4, 77)) ? 1 : 0 in
  let got =
    (ok_len == 0) ? 1
    : (ok_logo == 0) ? 2
    : (ok_title == 0) ? 3
    : (ok_cgb == 0) ? 4
    : (ok_sgb == 0) ? 5
    : (ok_cart == 0) ? 6
    : (ok_rom == 0) ? 7
    : (ok_ram == 0) ? 8
    : (ok_dest == 0) ? 9
    : (ok_cksum == 0) ? 10
    : 0 in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s4, 7944 + idx, ok), 7988 + idx, got);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn sign_hdr(s:ints) -> ints =
  let s1 = w(s, 7902, 0) in
  let s2 = iterate(calc_cksum_step, 25, s1) in
  let ck = r(s2, 7902) in
  w(s2, 77, ck);

fn build_base(s:ints, cgb:int, sgb:int, cart:int, rom:int, ram:int, dest:int) -> ints =
  let s0 = iterate(zero_step, 128, s) in
  let s1 = w(w(w(w(s0, 0, 0), 1, 195), 2, 80), 3, 1) in
  let s2 = write_logo_at(s1, 4) in
  let s3 = w(w(w(w(w(w(s2, 67, cgb), 70, sgb), 71, cart), 72, rom), 73, ram), 74, dest) in
  sign_hdr(s3);

fn fill_title15(s:ints, i:int) -> ints = w(s, 52 + i, 65 + i);

fn case_0(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 0, 0, 80);
fn case_1(s:ints) -> ints =
  validate_and_save(sign_hdr(w(w(w(w(w(w(build_base(s, 0, 0, 0, 0, 0, 1), 52, 84), 53, 69), 54, 84), 55, 82), 56, 73), 57, 83)), 1, 0, 80);
fn case_2(s:ints) -> ints = validate_and_save(build_base(s, 128, 3, 3, 2, 2, 1), 2, 0, 80);
fn case_3(s:ints) -> ints = validate_and_save(build_base(s, 192, 0, 27, 5, 3, 0), 3, 0, 80);
fn case_4(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 5, 1, 0, 0), 4, 0, 80);
fn case_5(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 6, 1, 0, 1), 5, 0, 80);
fn case_6(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 15, 4, 0, 1), 6, 0, 80);
fn case_7(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 16, 4, 3, 0), 7, 0, 80);
fn case_8(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 17, 3, 0, 0), 8, 0, 80);
fn case_9(s:ints) -> ints = validate_and_save(build_base(s, 128, 3, 30, 8, 5, 1), 9, 0, 80);
fn case_10(s:ints) -> ints = validate_and_save(sign_hdr(iterate(fill_title15, 15, build_base(s, 0, 0, 0, 0, 0, 0))), 10, 0, 80);
fn case_11(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 0, 1, 0), 11, 0, 80);
fn case_12(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 2, 3, 4, 1), 12, 0, 80);
fn case_13(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 13, 0, 256);

fn case_14(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 14, 1, 0);
fn case_15(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 15, 1, 48);
fn case_16(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 16, 1, 79);
fn case_17(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 0, 0, 0), 4, 207), 17, 2, 80);
fn case_18(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 0, 0, 0), 27, 15), 18, 2, 80);
fn case_19(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 0, 0, 0), 51, 63), 19, 2, 80);
fn case_20(s:ints) -> ints = validate_and_save(sign_hdr(w(build_base(s, 0, 0, 0, 0, 0, 0), 52, 1)), 20, 3, 80);
fn case_21(s:ints) -> ints = validate_and_save(sign_hdr(w(build_base(s, 0, 0, 0, 0, 0, 0), 59, 31)), 21, 3, 80);
fn case_22(s:ints) -> ints = validate_and_save(sign_hdr(w(build_base(s, 0, 0, 0, 0, 0, 0), 66, 127)), 22, 3, 80);
fn case_23(s:ints) -> ints = validate_and_save(sign_hdr(w(build_base(s, 0, 0, 0, 0, 0, 0), 52, 128)), 23, 3, 80);
fn case_24(s:ints) -> ints = validate_and_save(build_base(s, 1, 0, 0, 0, 0, 0), 24, 4, 80);
fn case_25(s:ints) -> ints = validate_and_save(build_base(s, 64, 0, 0, 0, 0, 0), 25, 4, 80);
fn case_26(s:ints) -> ints = validate_and_save(build_base(s, 255, 0, 0, 0, 0, 0), 26, 4, 80);
fn case_27(s:ints) -> ints = validate_and_save(build_base(s, 0, 1, 0, 0, 0, 0), 27, 5, 80);
fn case_28(s:ints) -> ints = validate_and_save(build_base(s, 0, 2, 0, 0, 0, 0), 28, 5, 80);
fn case_29(s:ints) -> ints = validate_and_save(build_base(s, 0, 255, 0, 0, 0, 0), 29, 5, 80);
fn case_30(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 4, 0, 0, 0), 30, 6, 80);
fn case_31(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 8, 0, 0, 0), 31, 6, 80);
fn case_32(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 20, 0, 0, 0), 32, 6, 80);
fn case_33(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 255, 0, 0, 0), 33, 6, 80);
fn case_34(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 9, 0, 0), 34, 7, 80);
fn case_35(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 82, 0, 0), 35, 7, 80);
fn case_36(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 255, 0, 0), 36, 7, 80);
fn case_37(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 6, 0), 37, 8, 80);
fn case_38(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 255, 0), 38, 8, 80);
fn case_39(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 2), 39, 9, 80);
fn case_40(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 255), 40, 9, 80);
fn tamper_ck(s:ints, delta:int) -> ints =
  let cur = u8(s, 77) in
  w(s, 77, (cur + delta) % 256);
fn case_41(s:ints) -> ints = validate_and_save(tamper_ck(build_base(s, 0, 0, 0, 0, 0, 0), 1), 41, 10, 80);
fn case_42(s:ints) -> ints = validate_and_save(tamper_ck(build_base(s, 0, 0, 0, 0, 0, 0), 255), 42, 10, 80);
fn case_43(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 0, 0, 1), 77, 0), 43, 10, 80);

fn run_suite_a(s:ints) -> ints =
  case_21(case_20(case_19(case_18(case_17(case_16(case_15(case_14(case_13(case_12(case_11(case_10(case_9(case_8(case_7(case_6(case_5(case_4(case_3(case_2(case_1(case_0(s))))))))))))))))))))));

fn run_suite_b(s:ints) -> ints =
  case_43(case_42(case_41(case_40(case_39(case_38(case_37(case_36(case_35(case_34(case_33(case_32(case_31(case_30(case_29(case_28(case_27(case_26(case_25(case_24(case_23(case_22(s))))))))))))))))))))));

fn sum_pass_step(s:ints, i:int) -> ints =
  let prev = r(s, 7938) in
  let flag = r(s, 7944 + i) in
  w(s, 7938, prev + flag);

fn finalize_summary(s:ints) -> ints =
  let s1 = w(s, 7938, 0) in
  let s2 = iterate(sum_pass_step, 44, s1) in
  let passed = r(s2, 7938) in
  let failed = 44 - passed in
  let all_ok = (failed == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1195528241);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(write_logo_at(s, 7800))));
