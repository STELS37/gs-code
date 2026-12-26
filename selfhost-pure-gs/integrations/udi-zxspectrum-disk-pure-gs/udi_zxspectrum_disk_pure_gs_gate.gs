// udi_zxspectrum_disk_pure_gs_gate.gs
// Pure-GS zero-libc ZX Spectrum .udi Ultra Disk Image 16-byte header & track framing validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_le16(s: ints, off: int, v: int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  ints_set(s1, off + 1, b1);

fn put_le32(s: ints, off: int, v: int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_le32_raw(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_trk(s: ints, off: int, ttype: int, tlen: int) -> ints =
  let s1 = ints_set(s, off, ttype) in
  put_le16(s1, off + 1, tlen);

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn fill_16_step(s: ints, i: int) -> ints =
  // each track with tlen=1 takes 3 + 1 + 1 = 5 bytes
  put_trk(s, 16 + i * 5, 0, 1);

// Canonical valid UDI: 16B hdr, ext=0, 2 tracks with tlen=16 (each 3+16+2=21B), file_size=58, buf_len=62
fn init_valid_udi(s: ints) -> ints =
  let s0 = iterate(zero_step, 160, s) in
  // Magic 'UDI!' (0..3)
  let s1 = ints_set(s0, 0, 85) in
  let s2 = ints_set(s1, 1, 68) in
  let s3 = ints_set(s2, 2, 73) in
  let s4 = ints_set(s3, 3, 33) in
  // file_size (4..7) = 58
  let s5 = put_le32(s4, 4, 58) in
  // version (8) = 0, max_cyl (9) = 79, max_head (10) = 1, unused (11) = 0
  let s6 = ints_set(s5, 8, 0) in
  let s7 = ints_set(s6, 9, 79) in
  let s8 = ints_set(s7, 10, 1) in
  let s9 = ints_set(s8, 11, 0) in
  // ext_hdr_len (12..15) = 0
  let s10 = put_le32(s9, 12, 0) in
  // track 0 at 16: type=0, tlen=16 -> ends at 16+21=37
  let s11 = put_trk(s10, 16, 0, 16) in
  // track 1 at 37: type=0, tlen=16 -> ends at 37+21=58
  put_trk(s11, 37, 0, 16);

// State: s[7900]=pos, s[7901]=file_size, s[7902]=trk_cnt, s[7903]=err
fn walk_step(s: ints, idx: int) -> ints =
  let pos = ints_get(s, 7900, 0) in
  let fsz = ints_get(s, 7901, 0) in
  let cnt = ints_get(s, 7902, 0) in
  let err = ints_get(s, 7903, 0) in
  let active = ((err == 0 ? 1 : 0) + (pos < fsz ? 1 : 0)) == 2 ? 1 : 0 in
  let rem = (pos <= fsz) ? (fsz - pos) : 0 in
  let ok_hdr = (rem >= 3) ? 1 : 0 in
  let ttype = ints_get(s, pos, 0) in
  let tlen = ints_get(s, pos + 1, 0) + ints_get(s, pos + 2, 0) * 256 in
  let ok_type = (ttype == 0) ? 1 : 0 in
  let ok_tlen = (tlen >= 1) ? 1 : 0 in
  let clk = (tlen + 7) / 8 in
  let need = 3 + tlen + clk in
  let ok_fit = (need <= rem) ? 1 : 0 in
  let step_ok = ((ok_hdr + ok_type + ok_tlen + ok_fit) == 4) ? 1 : 0 in
  let new_pos = (active == 1) ? ((step_ok == 1) ? (pos + need) : pos) : pos in
  let new_cnt = (active == 1) ? ((step_ok == 1) ? (cnt + 1) : cnt) : cnt in
  let new_err = (active == 1) ? ((step_ok == 1) ? err : 1) : err in
  let s1 = ints_set(s, 7900, new_pos) in
  let s2 = ints_set(s1, 7902, new_cnt) in
  ints_set(s2, 7903, new_err);

fn validate_udi(s: ints, tid: int, buf_len: int, exp: int) -> ints =
  let ok_blen = (buf_len >= 20) ? 1 : 0 in
  let ok_m0 = (ints_get(s, 0, 0) == 85) ? 1 : 0 in
  let ok_m1 = (ints_get(s, 1, 0) == 68) ? 1 : 0 in
  let ok_m2 = (ints_get(s, 2, 0) == 73) ? 1 : 0 in
  let ok_m3 = (ints_get(s, 3, 0) == 33) ? 1 : 0 in
  let f0 = ints_get(s, 4, 0) in
  let f1 = ints_get(s, 5, 0) in
  let f2 = ints_get(s, 6, 0) in
  let f3 = ints_get(s, 7, 0) in
  let f_hi = (f3 >= 128) ? 1 : 0 in
  let f3m = (f3 >= 128) ? (f3 - 128) : f3 in
  let fsz = f0 + f1 * 256 + f2 * 65536 + f3m * 16777216 in
  let ok_fhi = (f_hi == 0) ? 1 : 0 in
  let ok_fmin = (fsz >= 16) ? 1 : 0 in
  let ok_fcrc = (fsz <= (buf_len - 4)) ? ((fsz + 4 == buf_len) ? 1 : 0) : 0 in
  let ver = ints_get(s, 8, 0) in
  let mcyl = ints_get(s, 9, 0) in
  let mhead = ints_get(s, 10, 0) in
  let unused = ints_get(s, 11, 0) in
  let ok_ver = (ver == 0) ? 1 : 0 in
  let ok_cyl = (mcyl <= 85) ? 1 : 0 in
  let ok_head = (mhead <= 1) ? 1 : 0 in
  let ok_un = (unused == 0) ? 1 : 0 in
  let e0 = ints_get(s, 12, 0) in
  let e1 = ints_get(s, 13, 0) in
  let e2 = ints_get(s, 14, 0) in
  let e3 = ints_get(s, 15, 0) in
  let e_hi = (e3 >= 128) ? 1 : 0 in
  let e3m = (e3 >= 128) ? (e3 - 128) : e3 in
  let ext = e0 + e1 * 256 + e2 * 65536 + e3m * 16777216 in
  let ok_ehi = (e_hi == 0) ? 1 : 0 in
  let rem_hdr = (ok_fmin == 1) ? (fsz - 16) : 0 in
  let ok_ext = (ext <= rem_hdr) ? 1 : 0 in
  let ok_a = ok_blen + ok_m0 + ok_m1 + ok_m2 + ok_m3 + ok_fhi + ok_fmin + ok_fcrc in
  let ok_b = ok_ver + ok_cyl + ok_head + ok_un + ok_ehi + ok_ext in
  let init_err = ((ok_a + ok_b) == 14) ? 0 : 1 in
  let start_pos = (init_err == 0) ? (16 + ext) : 0 in
  let z0 = ints_set(s, 7900, start_pos) in
  let z1 = ints_set(z0, 7901, fsz) in
  let z2 = ints_set(z1, 7902, 0) in
  let z3 = ints_set(z2, 7903, init_err) in
  let z4 = iterate(walk_step, 16, z3) in
  let fpos = ints_get(z4, 7900, 0) in
  let fcnt = ints_get(z4, 7902, 0) in
  let ferr = ints_get(z4, 7903, 0) in
  let ok_err = (ferr == 0) ? 1 : 0 in
  let ok_cnt_min = (fcnt >= 1) ? 1 : 0 in
  let ok_cnt_max = (fcnt <= 16) ? 1 : 0 in
  let ok_exact = (fpos == fsz) ? 1 : 0 in
  let got = ((ok_err + ok_cnt_min + ok_cnt_max + ok_exact) == 4) ? 1 : 0 in
  ints_set(z4, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 0, 62, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 37) in
  validate_udi(s1, 1, 41, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 21) in
  let s2 = put_trk(s1, 16, 0, 1) in
  validate_udi(s2, 2, 25, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 24) in
  let s2 = put_trk(s1, 16, 0, 4) in
  validate_udi(s2, 3, 28, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 28) in
  let s2 = put_trk(s1, 16, 0, 8) in
  validate_udi(s2, 4, 32, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 30) in
  let s2 = put_trk(s1, 16, 0, 9) in
  validate_udi(s2, 5, 34, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 62) in
  let s2 = put_le32(s1, 12, 4) in
  let s3 = put_trk(s2, 20, 0, 16) in
  let s4 = put_trk(s3, 41, 0, 16) in
  validate_udi(s4, 6, 66, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 9, 0) in
  validate_udi(s1, 7, 62, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 9, 85) in
  validate_udi(s1, 8, 62, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 10, 0) in
  validate_udi(s1, 9, 62, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 96) in
  let s2 = iterate(fill_16_step, 16, s1) in
  validate_udi(s2, 10, 100, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 11, 0, 0);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 12, 4, 0);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 13, 15, 0);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 14, 19, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 15, 61, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  validate_udi(s0, 16, 63, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 0, 86) in
  validate_udi(s1, 17, 62, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 1, 69) in
  validate_udi(s1, 18, 62, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 2, 74) in
  validate_udi(s1, 19, 62, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 3, 63) in
  validate_udi(s1, 20, 62, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  validate_udi(s4, 21, 62, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 15) in
  validate_udi(s1, 22, 62, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32_raw(s0, 4, 58, 0, 0, 128) in
  validate_udi(s1, 23, 62, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 8, 1) in
  validate_udi(s1, 24, 62, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 8, 255) in
  validate_udi(s1, 25, 62, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 9, 86) in
  validate_udi(s1, 26, 62, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 10, 2) in
  validate_udi(s1, 27, 62, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 10, 255) in
  validate_udi(s1, 28, 62, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 11, 1) in
  validate_udi(s1, 29, 62, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 12, 43) in
  validate_udi(s1, 30, 62, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32_raw(s0, 12, 0, 0, 0, 128) in
  validate_udi(s1, 31, 62, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 16) in
  validate_udi(s1, 32, 20, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 16, 1) in
  validate_udi(s1, 33, 62, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = ints_set(s0, 37, 2) in
  validate_udi(s1, 34, 62, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le16(s0, 17, 0) in
  validate_udi(s1, 35, 62, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le16(s0, 38, 0) in
  validate_udi(s1, 36, 62, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le16(s0, 17, 100) in
  validate_udi(s1, 37, 62, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le16(s0, 38, 17) in
  validate_udi(s1, 38, 62, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 57) in
  validate_udi(s1, 39, 61, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 59) in
  validate_udi(s1, 40, 63, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 60) in
  validate_udi(s1, 41, 64, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 61) in
  let s2 = put_trk(s1, 58, 0, 1) in
  validate_udi(s2, 42, 65, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_udi(s) in
  let s1 = put_le32(s0, 4, 101) in
  let s2 = iterate(fill_16_step, 16, s1) in
  let s3 = put_trk(s2, 96, 0, 1) in
  validate_udi(s3, 43, 105, 0);

fn sum_pass_step(s: ints, i: int) -> ints =
  let acc = ints_get(s, 7938, 0) in
  let p = ints_get(s, 7944 + i, 0) in
  ints_set(s, 7938, acc + p);

fn run_grp0(s: ints) -> ints =
  let a1 = run_t00(s) in
  let a2 = run_t01(a1) in
  let a3 = run_t02(a2) in
  let a4 = run_t03(a3) in
  let a5 = run_t04(a4) in
  let a6 = run_t05(a5) in
  let a7 = run_t06(a6) in
  let a8 = run_t07(a7) in
  let a9 = run_t08(a8) in
  let a10 = run_t09(a9) in
  let a11 = run_t10(a10) in
  a11;

fn run_grp1(s: ints) -> ints =
  let b1 = run_t11(s) in
  let b2 = run_t12(b1) in
  let b3 = run_t13(b2) in
  let b4 = run_t14(b3) in
  let b5 = run_t15(b4) in
  let b6 = run_t16(b5) in
  let b7 = run_t17(b6) in
  let b8 = run_t18(b7) in
  let b9 = run_t19(b8) in
  let b10 = run_t20(b9) in
  let b11 = run_t21(b10) in
  b11;

fn run_grp2(s: ints) -> ints =
  let c1 = run_t22(s) in
  let c2 = run_t23(c1) in
  let c3 = run_t24(c2) in
  let c4 = run_t25(c3) in
  let c5 = run_t26(c4) in
  let c6 = run_t27(c5) in
  let c7 = run_t28(c6) in
  let c8 = run_t29(c7) in
  let c9 = run_t30(c8) in
  let c10 = run_t31(c9) in
  let c11 = run_t32(c10) in
  c11;

fn run_grp3(s: ints) -> ints =
  let d1 = run_t33(s) in
  let d2 = run_t34(d1) in
  let d3 = run_t35(d2) in
  let d4 = run_t36(d3) in
  let d5 = run_t37(d4) in
  let d6 = run_t38(d5) in
  let d7 = run_t39(d6) in
  let d8 = run_t40(d7) in
  let d9 = run_t41(d8) in
  let d10 = run_t42(d9) in
  let d11 = run_t43(d10) in
  d11;

fn main(s: ints) -> ints =
  let g0 = run_grp0(s) in
  let g1 = run_grp1(g0) in
  let g2 = run_grp2(g1) in
  let g3 = run_grp3(g2) in
  let z0 = ints_set(g3, 7938, 0) in
  let z1 = iterate(sum_pass_step, 44, z0) in
  let pc = ints_get(z1, 7938, 0) in
  let overall = (pc == 44) ? 1 : 0 in
  let w0 = ints_set(z1, 7936, 1430538548) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
