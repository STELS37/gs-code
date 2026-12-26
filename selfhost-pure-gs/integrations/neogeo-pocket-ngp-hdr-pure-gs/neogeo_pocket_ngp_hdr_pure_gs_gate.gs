// Pure-GS zero-libc validator for SNK Neo Geo Pocket / Color (.ngp/.ngc) 48-byte ROM header.
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_copy, 67=err, 68=bad_lic, 69=bad_tail, 70=bad_title.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0x2F -> slots 256..303).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 64, s);

// "COPYRIGHT" (9 bytes)
fn copy_b(i:int) -> int =
  i == 0 ? 67 : i == 1 ? 79 : i == 2 ? 80 : i == 3 ? 89 :
  i == 4 ? 82 : i == 5 ? 73 : i == 6 ? 71 : i == 7 ? 72 : 84;

// " LICENSED" (9 bytes)
fn lic_b(i:int) -> int =
  i == 0 ? 32 : i == 1 ? 76 : i == 2 ? 73 : i == 3 ? 67 :
  i == 4 ? 69 : i == 5 ? 78 : i == 6 ? 83 : i == 7 ? 69 : 68;

// " BY SNK CORPORATION" (19 bytes, offsets 9..27)
fn tail_b(i:int) -> int =
  i == 0 ? 32 : i == 1 ? 66 : i == 2 ? 89 : i == 3 ? 32 :
  i == 4 ? 83 : i == 5 ? 78 : i == 6 ? 75 : i == 7 ? 32 :
  i == 8 ? 67 : i == 9 ? 79 : i == 10 ? 82 : i == 11 ? 80 :
  i == 12 ? 79 : i == 13 ? 82 : i == 14 ? 65 : i == 15 ? 84 :
  i == 16 ? 73 : i == 17 ? 79 : 78;

fn write_copy_step(s:ints, i:int) -> ints = wb(s, i, copy_b(i));
fn write_lic_step(s:ints, i:int) -> ints = wb(s, i, lic_b(i));
fn write_tail_step(s:ints, i:int) -> ints = wb(s, 9 + i, tail_b(i));
fn fill_space_step(s:ints, i:int) -> ints = wb(s, 36 + i, 32);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = iterate(write_copy_step, 9, s0) in
  let s2 = iterate(write_tail_step, 19, s1) in
  let s3 = wb(s2, 28, 0) in
  let s4 = wb(s3, 29, 0) in
  let s5 = wb(s4, 30, 32) in  // entry_point = 0x00200000
  let s6 = wb(s5, 31, 0) in
  let s7 = wb(s6, 35, 0) in   // system_mode = 0x00 (Mono)
  let s8 = iterate(fill_space_step, 12, s7) in
  w(s8, 65, 48);

fn build_licensed(s:ints) -> ints =
  let s0 = build_base(s) in
  iterate(write_lic_step, 9, s0);

fn build_ep(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s0 = build_base(s) in
  let s1 = wb(s0, 28, b0) in
  let s2 = wb(s1, 29, b1) in
  let s3 = wb(s2, 30, b2) in
  wb(s3, 31, b3);

fn scan_hdr_step(s:ints, i:int) -> ints =
  let b = rb(s, i) in
  let bc = r(s, 66) in
  let bl = r(s, 68) in
  let bt = r(s, 69) in
  let bti = r(s, 70) in
  let nbc = (i < 9 && b != copy_b(i)) ? 1 : bc in
  let nbl = (i < 9 && b != lic_b(i)) ? 1 : bl in
  let nbt = (i >= 9 && i < 28 && b != tail_b(i - 9)) ? 1 : bt in
  let nbti = (i >= 36 && i < 48 && (b < 32 || b > 126)) ? 1 : bti in
  let s1 = w(s, 66, nbc) in
  let s2 = w(s1, 68, nbl) in
  let s3 = w(s2, 69, nbt) in
  w(s3, 70, nbti);

// Error codes:
// 1 = truncation (<48), 2 = bad SNK license string, 3 = OOB entry_point,
// 4 = invalid system_mode (not 0x00 or 0x10), 5 = non-printable title (0x24..0x2F).
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0) in
  let s1 = iterate(scan_hdr_step, 48, s0) in
  let blen = r(s1, 65) in
  let bc = r(s1, 66) in
  let bl = r(s1, 68) in
  let bt = r(s1, 69) in
  let bti = r(s1, 70) in
  let lic_ok = (bt == 0 && (bc == 0 || bl == 0)) ? 1 : 0 in
  let ep2 = rb(s1, 30) in
  let ep3 = rb(s1, 31) in
  let ep_ok = (ep3 == 0 && ep2 >= 32 && ep2 <= 63) ? 1 : 0 in
  let sm = rb(s1, 35) in
  let sm_ok = (sm == 0 || sm == 16) ? 1 : 0 in
  let e =
    blen < 48 ? 1 :
    lic_ok == 0 ? 2 :
    ep_ok == 0 ? 3 :
    sm_ok == 0 ? 4 :
    bti != 0 ? 5 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_licensed(s), 1, 0);
fn t02(s:ints) -> ints = rec_test(wb(build_base(s), 35, 16), 2, 0);          // Color 0x10
fn t03(s:ints) -> ints = rec_test(wb(build_licensed(s), 35, 16), 3, 0);
fn t04(s:ints) -> ints = rec_test(build_ep(s, 255, 255, 63, 0), 4, 0);     // max 0x3FFFFF
fn t05(s:ints) -> ints = rec_test(build_ep(s, 0, 128, 32, 0), 5, 0);       // 0x208000
fn t06(s:ints) -> ints = rec_test(build_ep(s, 1, 2, 48, 0), 6, 0);         // 0x300201
fn t07(s:ints) -> ints = rec_test(wb(wb(build_base(s), 32, 171), 33, 205), 7, 0); // catalog_id
fn t08(s:ints) -> ints = rec_test(wb(build_base(s), 34, 5), 8, 0);         // subcatalog
fn t09(s:ints) -> ints = rec_test(wb(wb(build_base(s), 36, 65), 47, 90), 9, 0);   // 'A'..'Z'
fn t10(s:ints) -> ints = rec_test(wb(wb(build_base(s), 36, 32), 47, 126), 10, 0); // ' '..'~'
fn t11(s:ints) -> ints = rec_test(w(build_base(s), 65, 49), 11, 0);        // >48 B ROM
fn t12(s:ints) -> ints = rec_test(w(build_base(s), 65, 65536), 12, 0);
fn t13(s:ints) -> ints = rec_test(wb(build_base(s), 36, 48), 13, 0);       // '0'

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 28), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 47), 17, 1);
fn t18(s:ints) -> ints = rec_test(wb(build_base(s), 0, 65), 18, 2);        // bad prefix[0]
fn t19(s:ints) -> ints = rec_test(wb(build_base(s), 8, 68), 19, 2);        // hybrid prefix
fn t20(s:ints) -> ints = rec_test(wb(build_licensed(s), 0, 67), 20, 2);    // hybrid prefix
fn t21(s:ints) -> ints = rec_test(wb(build_base(s), 9, 45), 21, 2);        // bad tail[0]
fn t22(s:ints) -> ints = rec_test(wb(build_base(s), 13, 88), 22, 2);       // "XNK"
fn t23(s:ints) -> ints = rec_test(wb(build_base(s), 27, 0), 23, 2);        // truncated tail
fn t24(s:ints) -> ints = rec_test(wb(build_licensed(s), 27, 109), 24, 2);  // lowercase 'm'
fn t25(s:ints) -> ints = rec_test(build_ep(s, 0, 0, 0, 0), 25, 3);         // 0x000000
fn t26(s:ints) -> ints = rec_test(build_ep(s, 255, 255, 31, 0), 26, 3);    // 0x1FFFFF
fn t27(s:ints) -> ints = rec_test(build_ep(s, 0, 0, 64, 0), 27, 3);        // 0x400000
fn t28(s:ints) -> ints = rec_test(build_ep(s, 0, 0, 32, 1), 28, 3);        // 0x01200000
fn t29(s:ints) -> ints = rec_test(build_ep(s, 0, 0, 32, 128), 29, 3);      // bit-31 set
fn t30(s:ints) -> ints = rec_test(build_ep(s, 0, 0, 255, 0), 30, 3);       // 0xFF0000
fn t31(s:ints) -> ints = rec_test(wb(build_base(s), 35, 1), 31, 4);        // bad mode 0x01
fn t32(s:ints) -> ints = rec_test(wb(build_base(s), 35, 15), 32, 4);       // 0x0F
fn t33(s:ints) -> ints = rec_test(wb(build_base(s), 35, 17), 33, 4);       // 0x11
fn t34(s:ints) -> ints = rec_test(wb(build_base(s), 35, 32), 34, 4);       // 0x20
fn t35(s:ints) -> ints = rec_test(wb(build_base(s), 35, 255), 35, 4);      // 0xFF
fn t36(s:ints) -> ints = rec_test(wb(build_base(s), 36, 0), 36, 5);        // NUL in title[0]
fn t37(s:ints) -> ints = rec_test(wb(build_base(s), 36, 31), 37, 5);       // 0x1F
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 36, 127), 38, 5);      // DEL
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 41, 10), 39, 5);       // LF mid-title
fn t40(s:ints) -> ints = rec_test(wb(build_base(s), 47, 0), 40, 5);        // NUL title[11]
fn t41(s:ints) -> ints = rec_test(wb(build_base(s), 47, 127), 41, 5);      // DEL title[11]
fn t42(s:ints) -> ints = rec_test(wb(build_base(s), 47, 128), 42, 5);      // 0x80 title[11]
fn t43(s:ints) -> ints = rec_test(wb(build_base(s), 47, 255), 43, 5);      // 0xFF title[11]

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
