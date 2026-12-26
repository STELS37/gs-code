// OpenStreetMap .osm.pbf FileBlock BE32 header length, protobuf BlobHeader & Blob framing validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x4F534D50 ("OSMP" = 1330859344), 44 self-test vectors.

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn hdr_ch(pos:int) -> int =
  ((pos == 0) ? 79 : ((pos == 1) ? 83 : ((pos == 2) ? 77 : ((pos == 3) ? 72 : ((pos == 4) ? 101 : ((pos == 5) ? 97 : ((pos == 6) ? 100 : ((pos == 7) ? 101 : ((pos == 8) ? 114 : -1)))))))));

fn dat_ch(pos:int) -> int =
  ((pos == 0) ? 79 : ((pos == 1) ? 83 : ((pos == 2) ? 77 : ((pos == 3) ? 68 : ((pos == 4) ? 97 : ((pos == 5) ? 116 : ((pos == 6) ? 97 : -1)))))));

fn init_state(s:ints) -> ints =
  let s0 = ints_set(s, 7900, 0) in
  let s1 = ints_set(s0, 7901, 0) in
  let s2 = ints_set(s1, 7902, 0) in
  let s3 = ints_set(s2, 7903, 0) in
  let s4 = ints_set(s3, 7904, 0) in
  let s5 = ints_set(s4, 7905, 0) in
  let s6 = ints_set(s5, 7906, 0) in
  let s7 = ints_set(s6, 7907, 0) in
  let s8 = ints_set(s7, 7908, 1) in
  let s9 = ints_set(s8, 7909, 0) in
  let s10 = ints_set(s9, 7910, 0) in
  let s11 = ints_set(s10, 7911, 0) in
  let s12 = ints_set(s11, 7912, 0) in
  let s13 = ints_set(s12, 7913, 0) in
  let s14 = ints_set(s13, 7914, 0) in
  let s15 = ints_set(s14, 7915, 0) in
  let s16 = ints_set(s15, 7916, 0) in
  let s17 = ints_set(s16, 7917, 0) in
  let s18 = ints_set(s17, 7918, 0) in
  let s19 = ints_set(s18, 7919, 0) in
  ints_set(s19, 7925, 0);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let b = b_at(s, i) in
  let err = b_at(s, 7900) in
  let ph = b_at(s, 7901) in
  let hidx = b_at(s, 7902) in
  let hacc = b_at(s, 7903) in
  let hrem = b_at(s, 7904) in
  let hmode = b_at(s, 7905) in
  let vv = b_at(s, 7906) in
  let vi = b_at(s, 7907) in
  let vm = b_at(s, 7908) in
  let stype = b_at(s, 7909) in
  let spos = b_at(s, 7910) in
  let srem = b_at(s, 7911) in
  let has_type = b_at(s, 7912) in
  let btype = b_at(s, 7913) in
  let has_ds = b_at(s, 7914) in
  let ds = b_at(s, 7915) in
  let brem = b_at(s, 7916) in
  let seen_h = b_at(s, 7917) in
  let seen_d = b_at(s, 7918) in
  let bc = b_at(s, 7919) in
  let active = (err == 0) ? 1 : 0 in
  let p0 = ((active == 1) && (ph == 0)) ? 1 : 0 in
  let p1 = ((active == 1) && (ph == 1)) ? 1 : 0 in
  let p2 = ((active == 1) && (ph == 2)) ? 1 : 0 in
  let vval = b % 128 in
  let vcont = b / 128 in
  let p0_bad0 = ((hidx == 0) && (b > 0)) ? 1 : 0 in
  let p0_bad1 = ((hidx == 1) && (b > 1)) ? 1 : 0 in
  let p0_acc = hacc * 256 + b in
  let p0_done = (hidx == 3) ? 1 : 0 in
  let p0_bad3 = ((p0_done == 1) && ((p0_acc < 1) || (p0_acc > 65536))) ? 1 : 0 in
  let p0_err = ((p0_bad0 == 1) || (p0_bad1 == 1) || (p0_bad3 == 1)) ? 1 : 0 in
  let m0 = ((p1 == 1) && (hmode == 0)) ? 1 : 0 in
  let m1 = ((p1 == 1) && (hmode == 1)) ? 1 : 0 in
  let m2 = ((p1 == 1) && (hmode == 2)) ? 1 : 0 in
  let m3 = ((p1 == 1) && (hmode == 3)) ? 1 : 0 in
  let m4 = ((p1 == 1) && (hmode == 4)) ? 1 : 0 in
  let m5 = ((p1 == 1) && (hmode == 5)) ? 1 : 0 in
  let hrem_after = hrem - 1 in
  let m0_t1 = ((b == 10) && (has_type == 0)) ? 1 : 0 in
  let m0_t2 = (b == 18) ? 1 : 0 in
  let m0_t3 = ((b == 24) && (has_ds == 0)) ? 1 : 0 in
  let m0_err = ((m0_t1 == 0) && (m0_t2 == 0) && (m0_t3 == 0)) ? 1 : 0 in
  let m0_nhmode = (m0_t1 == 1) ? 1 : ((m0_t2 == 1) ? 3 : ((m0_t3 == 1) ? 5 : 0)) in
  let m1_over = ((vi >= 4) || ((vi == 3) && ((vcont == 1) || (vval > 16)))) ? 1 : 0 in
  let m1_vv = vv + vval * vm in
  let m1_fin = ((vcont == 0) && (m1_over == 0)) ? 1 : 0 in
  let m1_is9 = ((m1_fin == 1) && (m1_vv == 9)) ? 1 : 0 in
  let m1_is7 = ((m1_fin == 1) && (m1_vv == 7)) ? 1 : 0 in
  let m1_err = ((m1_over == 1) || ((m1_fin == 1) && (m1_is9 == 0) && (m1_is7 == 0))) ? 1 : 0 in
  let m1_nhmode = ((m1_fin == 1) && (m1_err == 0)) ? 2 : 1 in
  let m1_nstype = (m1_is9 == 1) ? 1 : ((m1_is7 == 1) ? 2 : 0) in
  let m1_nsrem = (m1_is9 == 1) ? 9 : ((m1_is7 == 1) ? 7 : 0) in
  let exp_ch = (stype == 1) ? hdr_ch(spos) : dat_ch(spos) in
  let m2_err = (b != exp_ch) ? 1 : 0 in
  let m2_nsrem = srem - 1 in
  let m2_fin = (m2_nsrem == 0) ? 1 : 0 in
  let m3_over = ((vi >= 4) || ((vi == 3) && ((vcont == 1) || (vval > 16)))) ? 1 : 0 in
  let m3_vv = vv + vval * vm in
  let m3_fin = ((vcont == 0) && (m3_over == 0)) ? 1 : 0 in
  let m3_oob = ((m3_fin == 1) && (m3_vv > hrem_after)) ? 1 : 0 in
  let m3_err = ((m3_over == 1) || (m3_oob == 1)) ? 1 : 0 in
  let m3_nhmode = ((m3_fin == 1) && (m3_err == 0)) ? ((m3_vv == 0) ? 0 : 4) : 3 in
  let m4_nsrem = srem - 1 in
  let m4_fin = (m4_nsrem == 0) ? 1 : 0 in
  let m5_over = ((vi >= 4) || ((vi == 3) && ((vcont == 1) || (vval > 16)))) ? 1 : 0 in
  let m5_vv = vv + vval * vm in
  let m5_fin = ((vcont == 0) && (m5_over == 0)) ? 1 : 0 in
  let m5_rng = ((m5_fin == 1) && ((m5_vv < 1) || (m5_vv > 33554432))) ? 1 : 0 in
  let m5_err = ((m5_over == 1) || (m5_rng == 1)) ? 1 : 0 in
  let p1_sub_err = (m0 == 1) ? m0_err : ((m1 == 1) ? m1_err : ((m2 == 1) ? m2_err : ((m3 == 1) ? m3_err : ((m5 == 1) ? m5_err : 0)))) in
  let p1_nhmode = (m0 == 1) ? m0_nhmode : ((m1 == 1) ? m1_nhmode : ((m2 == 1) ? ((m2_fin == 1) ? 0 : 2) : ((m3 == 1) ? m3_nhmode : ((m4 == 1) ? ((m4_fin == 1) ? 0 : 4) : ((m5 == 1) ? ((m5_fin == 1) ? 0 : 5) : hmode))))) in
  let p1_nvv = (m0 == 1) ? 0 : ((((m1 == 1) || (m3 == 1) || (m5 == 1)) && (vcont == 1)) ? (vv + vval * vm) : 0) in
  let p1_nvi = (m0 == 1) ? 0 : ((((m1 == 1) || (m3 == 1) || (m5 == 1)) && (vcont == 1)) ? (vi + 1) : 0) in
  let p1_nvm = (m0 == 1) ? 1 : ((((m1 == 1) || (m3 == 1) || (m5 == 1)) && (vcont == 1) && (vi < 3)) ? (vm * 128) : 1) in
  let p1_nstype = ((m1 == 1) && (m1_err == 0) && (m1_fin == 1)) ? m1_nstype : stype in
  let p1_nspos = (m1 == 1) ? 0 : ((m2 == 1) ? (spos + 1) : spos) in
  let p1_nsrem = ((m1 == 1) && (m1_fin == 1)) ? m1_nsrem : ((m2 == 1) ? m2_nsrem : (((m3 == 1) && (m3_fin == 1)) ? m3_vv : ((m4 == 1) ? m4_nsrem : srem))) in
  let p1_nhas_type = ((m2 == 1) && (m2_fin == 1) && (m2_err == 0)) ? 1 : has_type in
  let p1_nbtype = ((m2 == 1) && (m2_fin == 1) && (m2_err == 0)) ? stype : btype in
  let p1_nhas_ds = ((m5 == 1) && (m5_fin == 1) && (m5_err == 0)) ? 1 : has_ds in
  let p1_nds = ((m5 == 1) && (m5_fin == 1) && (m5_err == 0)) ? m5_vv : ds in
  let hdr_end = ((p1 == 1) && (hrem_after == 0)) ? 1 : 0 in
  let hdr_ok = ((hdr_end == 1) && (p1_sub_err == 0) && (p1_nhmode == 0) && (p1_nhas_type == 1) && (p1_nhas_ds == 1) && (p1_nds >= 1) && (p1_nds <= 33554432)) ? 1 : 0 in
  let hdr_ord_err = ((hdr_ok == 1) && (p1_nbtype == 2) && (seen_h == 0)) ? 1 : 0 in
  let hdr_end_err = ((hdr_end == 1) && ((hdr_ok == 0) || (hdr_ord_err == 1))) ? 1 : 0 in
  let p1_err = ((p1_sub_err == 1) || (hdr_end_err == 1)) ? 1 : 0 in
  let p2_brem = brem - 1 in
  let p2_done = ((p2 == 1) && (p2_brem == 0)) ? 1 : 0 in
  let n_err = ((err == 1) || ((p0 == 1) && (p0_err == 1)) || ((p1 == 1) && (p1_err == 1))) ? 1 : 0 in
  let n_ph = ((p0 == 1) && (p0_done == 1) && (p0_err == 0)) ? 1 : (((hdr_ok == 1) && (hdr_ord_err == 0)) ? 2 : ((p2_done == 1) ? 0 : ph)) in
  let n_hidx = (p0 == 1) ? ((p0_done == 1) ? 0 : (hidx + 1)) : ((p2_done == 1) ? 0 : hidx) in
  let n_hacc = (p0 == 1) ? ((p0_done == 1) ? 0 : p0_acc) : ((p2_done == 1) ? 0 : hacc) in
  let n_hrem = ((p0 == 1) && (p0_done == 1) && (p0_err == 0)) ? p0_acc : ((p1 == 1) ? hrem_after : hrem) in
  let n_hmode = ((p0 == 1) && (p0_done == 1)) ? 0 : ((p1 == 1) ? p1_nhmode : ((p2_done == 1) ? 0 : hmode)) in
  let n_vv = (p1 == 1) ? p1_nvv : 0 in
  let n_vi = (p1 == 1) ? p1_nvi : 0 in
  let n_vm = (p1 == 1) ? p1_nvm : 1 in
  let n_stype = (p1 == 1) ? p1_nstype : 0 in
  let n_spos = (p1 == 1) ? p1_nspos : 0 in
  let n_srem = (p1 == 1) ? p1_nsrem : 0 in
  let n_has_type = ((p0 == 1) && (p0_done == 1)) ? 0 : ((p1 == 1) ? p1_nhas_type : ((p2_done == 1) ? 0 : has_type)) in
  let n_btype = ((p0 == 1) && (p0_done == 1)) ? 0 : ((p1 == 1) ? p1_nbtype : ((p2_done == 1) ? 0 : btype)) in
  let n_has_ds = ((p0 == 1) && (p0_done == 1)) ? 0 : ((p1 == 1) ? p1_nhas_ds : ((p2_done == 1) ? 0 : has_ds)) in
  let n_ds = ((p0 == 1) && (p0_done == 1)) ? 0 : ((p1 == 1) ? p1_nds : ((p2_done == 1) ? 0 : ds)) in
  let n_brem = ((hdr_ok == 1) && (hdr_ord_err == 0)) ? p1_nds : ((p2 == 1) ? p2_brem : brem) in
  let n_seen_h = ((hdr_ok == 1) && (hdr_ord_err == 0) && (p1_nbtype == 1)) ? 1 : seen_h in
  let n_seen_d = ((hdr_ok == 1) && (hdr_ord_err == 0) && (p1_nbtype == 2)) ? 1 : seen_d in
  let n_bc = ((hdr_ok == 1) && (hdr_ord_err == 0)) ? (bc + 1) : bc in
  let u0 = ints_set(s, 7900, n_err) in
  let u1 = ints_set(u0, 7901, n_ph) in
  let u2 = ints_set(u1, 7902, n_hidx) in
  let u3 = ints_set(u2, 7903, n_hacc) in
  let u4 = ints_set(u3, 7904, n_hrem) in
  let u5 = ints_set(u4, 7905, n_hmode) in
  let u6 = ints_set(u5, 7906, n_vv) in
  let u7 = ints_set(u6, 7907, n_vi) in
  let u8 = ints_set(u7, 7908, n_vm) in
  let u9 = ints_set(u8, 7909, n_stype) in
  let u10 = ints_set(u9, 7910, n_spos) in
  let u11 = ints_set(u10, 7911, n_srem) in
  let u12 = ints_set(u11, 7912, n_has_type) in
  let u13 = ints_set(u12, 7913, n_btype) in
  let u14 = ints_set(u13, 7914, n_has_ds) in
  let u15 = ints_set(u14, 7915, n_ds) in
  let u16 = ints_set(u15, 7916, n_brem) in
  let u17 = ints_set(u16, 7917, n_seen_h) in
  let u18 = ints_set(u17, 7918, n_seen_d) in
  ints_set(u18, 7919, n_bc);

fn finalize(s:ints, ln:int) -> ints =
  let ok = ((ln > 0) && (b_at(s, 7900) == 0) && (b_at(s, 7901) == 0) && (b_at(s, 7902) == 0) && (b_at(s, 7917) == 1) && (b_at(s, 7918) == 1) && (b_at(s, 7919) >= 2)) ? 1 : 0 in
  ints_set(s, 7925, ok);

fn run_check(s:ints, ln:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(scan_step, ln, s0, ln) in
  finalize(s1, ln);

fn rec_test(s:ints, idx:int, expect:int, ln:int) -> ints =
  let s1 = run_check(s, ln) in
  let got = ints_get(s1, 7925, 0) in
  let pass = (got == expect) ? 1 : 0 in
  let passed = ints_get(s1, 7938, 0) + pass in
  let failed = ints_get(s1, 7939, 0) + (1 - pass) in
  let s2 = ints_set(s1, 8000 + idx, pass) in
  let s3 = ints_set(s2, 7938, passed) in
  let s4 = ints_set(s3, 7939, failed) in
  let s5 = ints_set(s4, 7940, idx) in
  ints_set(s5, 7941, (failed == 0) ? 1 : 0);

// test 0: pos_basic_h1_d1 (len=40, exp=1)
fn ld_0(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 1: pos_h1_d1_d2 (len=71, exp=1)
fn ld_1(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  let a39 = ints_set(a38, 39, 33) in
  let a40 = ints_set(a39, 40, 0) in
  let a41 = ints_set(a40, 41, 0) in
  let a42 = ints_set(a41, 42, 0) in
  let a43 = ints_set(a42, 43, 11) in
  let a44 = ints_set(a43, 44, 10) in
  let a45 = ints_set(a44, 45, 7) in
  let a46 = ints_set(a45, 46, 79) in
  let a47 = ints_set(a46, 47, 83) in
  let a48 = ints_set(a47, 48, 77) in
  let a49 = ints_set(a48, 49, 68) in
  let a50 = ints_set(a49, 50, 97) in
  let a51 = ints_set(a50, 51, 116) in
  let a52 = ints_set(a51, 52, 97) in
  let a53 = ints_set(a52, 53, 24) in
  let a54 = ints_set(a53, 54, 16) in
  let a55 = ints_set(a54, 55, 88) in
  let a56 = ints_set(a55, 56, 88) in
  let a57 = ints_set(a56, 57, 88) in
  let a58 = ints_set(a57, 58, 88) in
  let a59 = ints_set(a58, 59, 88) in
  let a60 = ints_set(a59, 60, 88) in
  let a61 = ints_set(a60, 61, 88) in
  let a62 = ints_set(a61, 62, 88) in
  let a63 = ints_set(a62, 63, 88) in
  let a64 = ints_set(a63, 64, 88) in
  let a65 = ints_set(a64, 65, 88) in
  let a66 = ints_set(a65, 66, 88) in
  let a67 = ints_set(a66, 67, 88) in
  let a68 = ints_set(a67, 68, 88) in
  let a69 = ints_set(a68, 69, 88) in
  ints_set(a69, 70, 88);

// test 2: pos_h2_idx_d1 (len=50, exp=1)
fn ld_2(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 19) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 18) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 73) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 88) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 24) in
  let a22 = ints_set(a21, 22, 8) in
  let a23 = ints_set(a22, 23, 49) in
  let a24 = ints_set(a23, 24, 50) in
  let a25 = ints_set(a24, 25, 51) in
  let a26 = ints_set(a25, 26, 52) in
  let a27 = ints_set(a26, 27, 53) in
  let a28 = ints_set(a27, 28, 54) in
  let a29 = ints_set(a28, 29, 55) in
  let a30 = ints_set(a29, 30, 56) in
  let a31 = ints_set(a30, 31, 0) in
  let a32 = ints_set(a31, 32, 0) in
  let a33 = ints_set(a32, 33, 0) in
  let a34 = ints_set(a33, 34, 11) in
  let a35 = ints_set(a34, 35, 10) in
  let a36 = ints_set(a35, 36, 7) in
  let a37 = ints_set(a36, 37, 79) in
  let a38 = ints_set(a37, 38, 83) in
  let a39 = ints_set(a38, 39, 77) in
  let a40 = ints_set(a39, 40, 68) in
  let a41 = ints_set(a40, 41, 97) in
  let a42 = ints_set(a41, 42, 116) in
  let a43 = ints_set(a42, 43, 97) in
  let a44 = ints_set(a43, 44, 24) in
  let a45 = ints_set(a44, 45, 4) in
  let a46 = ints_set(a45, 46, 68) in
  let a47 = ints_set(a46, 47, 65) in
  let a48 = ints_set(a47, 48, 84) in
  ints_set(a48, 49, 33);

// test 3: pos_h3_empty_idx_d3 (len=36, exp=1)
fn ld_3(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 15) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 18) in
  let a16 = ints_set(a15, 16, 0) in
  let a17 = ints_set(a16, 17, 24) in
  let a18 = ints_set(a17, 18, 1) in
  let a19 = ints_set(a18, 19, 65) in
  let a20 = ints_set(a19, 20, 0) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 11) in
  let a24 = ints_set(a23, 24, 10) in
  let a25 = ints_set(a24, 25, 7) in
  let a26 = ints_set(a25, 26, 79) in
  let a27 = ints_set(a26, 27, 83) in
  let a28 = ints_set(a27, 28, 77) in
  let a29 = ints_set(a28, 29, 68) in
  let a30 = ints_set(a29, 30, 97) in
  let a31 = ints_set(a30, 31, 116) in
  let a32 = ints_set(a31, 32, 97) in
  let a33 = ints_set(a32, 33, 24) in
  let a34 = ints_set(a33, 34, 1) in
  ints_set(a34, 35, 90);

// test 4: pos_h1_d4_varint2 (len=165, exp=1)
fn ld_4(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 12) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 128) in
  let a36 = ints_set(a35, 36, 1) in
  let a37 = ints_set(a36, 37, 66) in
  let a38 = ints_set(a37, 38, 66) in
  let a39 = ints_set(a38, 39, 66) in
  let a40 = ints_set(a39, 40, 66) in
  let a41 = ints_set(a40, 41, 66) in
  let a42 = ints_set(a41, 42, 66) in
  let a43 = ints_set(a42, 43, 66) in
  let a44 = ints_set(a43, 44, 66) in
  let a45 = ints_set(a44, 45, 66) in
  let a46 = ints_set(a45, 46, 66) in
  let a47 = ints_set(a46, 47, 66) in
  let a48 = ints_set(a47, 48, 66) in
  let a49 = ints_set(a48, 49, 66) in
  let a50 = ints_set(a49, 50, 66) in
  let a51 = ints_set(a50, 51, 66) in
  let a52 = ints_set(a51, 52, 66) in
  let a53 = ints_set(a52, 53, 66) in
  let a54 = ints_set(a53, 54, 66) in
  let a55 = ints_set(a54, 55, 66) in
  let a56 = ints_set(a55, 56, 66) in
  let a57 = ints_set(a56, 57, 66) in
  let a58 = ints_set(a57, 58, 66) in
  let a59 = ints_set(a58, 59, 66) in
  let a60 = ints_set(a59, 60, 66) in
  let a61 = ints_set(a60, 61, 66) in
  let a62 = ints_set(a61, 62, 66) in
  let a63 = ints_set(a62, 63, 66) in
  let a64 = ints_set(a63, 64, 66) in
  let a65 = ints_set(a64, 65, 66) in
  let a66 = ints_set(a65, 66, 66) in
  let a67 = ints_set(a66, 67, 66) in
  let a68 = ints_set(a67, 68, 66) in
  let a69 = ints_set(a68, 69, 66) in
  let a70 = ints_set(a69, 70, 66) in
  let a71 = ints_set(a70, 71, 66) in
  let a72 = ints_set(a71, 72, 66) in
  let a73 = ints_set(a72, 73, 66) in
  let a74 = ints_set(a73, 74, 66) in
  let a75 = ints_set(a74, 75, 66) in
  let a76 = ints_set(a75, 76, 66) in
  let a77 = ints_set(a76, 77, 66) in
  let a78 = ints_set(a77, 78, 66) in
  let a79 = ints_set(a78, 79, 66) in
  let a80 = ints_set(a79, 80, 66) in
  let a81 = ints_set(a80, 81, 66) in
  let a82 = ints_set(a81, 82, 66) in
  let a83 = ints_set(a82, 83, 66) in
  let a84 = ints_set(a83, 84, 66) in
  let a85 = ints_set(a84, 85, 66) in
  let a86 = ints_set(a85, 86, 66) in
  let a87 = ints_set(a86, 87, 66) in
  let a88 = ints_set(a87, 88, 66) in
  let a89 = ints_set(a88, 89, 66) in
  let a90 = ints_set(a89, 90, 66) in
  let a91 = ints_set(a90, 91, 66) in
  let a92 = ints_set(a91, 92, 66) in
  let a93 = ints_set(a92, 93, 66) in
  let a94 = ints_set(a93, 94, 66) in
  let a95 = ints_set(a94, 95, 66) in
  let a96 = ints_set(a95, 96, 66) in
  let a97 = ints_set(a96, 97, 66) in
  let a98 = ints_set(a97, 98, 66) in
  let a99 = ints_set(a98, 99, 66) in
  let a100 = ints_set(a99, 100, 66) in
  let a101 = ints_set(a100, 101, 66) in
  let a102 = ints_set(a101, 102, 66) in
  let a103 = ints_set(a102, 103, 66) in
  let a104 = ints_set(a103, 104, 66) in
  let a105 = ints_set(a104, 105, 66) in
  let a106 = ints_set(a105, 106, 66) in
  let a107 = ints_set(a106, 107, 66) in
  let a108 = ints_set(a107, 108, 66) in
  let a109 = ints_set(a108, 109, 66) in
  let a110 = ints_set(a109, 110, 66) in
  let a111 = ints_set(a110, 111, 66) in
  let a112 = ints_set(a111, 112, 66) in
  let a113 = ints_set(a112, 113, 66) in
  let a114 = ints_set(a113, 114, 66) in
  let a115 = ints_set(a114, 115, 66) in
  let a116 = ints_set(a115, 116, 66) in
  let a117 = ints_set(a116, 117, 66) in
  let a118 = ints_set(a117, 118, 66) in
  let a119 = ints_set(a118, 119, 66) in
  let a120 = ints_set(a119, 120, 66) in
  let a121 = ints_set(a120, 121, 66) in
  let a122 = ints_set(a121, 122, 66) in
  let a123 = ints_set(a122, 123, 66) in
  let a124 = ints_set(a123, 124, 66) in
  let a125 = ints_set(a124, 125, 66) in
  let a126 = ints_set(a125, 126, 66) in
  let a127 = ints_set(a126, 127, 66) in
  let a128 = ints_set(a127, 128, 66) in
  let a129 = ints_set(a128, 129, 66) in
  let a130 = ints_set(a129, 130, 66) in
  let a131 = ints_set(a130, 131, 66) in
  let a132 = ints_set(a131, 132, 66) in
  let a133 = ints_set(a132, 133, 66) in
  let a134 = ints_set(a133, 134, 66) in
  let a135 = ints_set(a134, 135, 66) in
  let a136 = ints_set(a135, 136, 66) in
  let a137 = ints_set(a136, 137, 66) in
  let a138 = ints_set(a137, 138, 66) in
  let a139 = ints_set(a138, 139, 66) in
  let a140 = ints_set(a139, 140, 66) in
  let a141 = ints_set(a140, 141, 66) in
  let a142 = ints_set(a141, 142, 66) in
  let a143 = ints_set(a142, 143, 66) in
  let a144 = ints_set(a143, 144, 66) in
  let a145 = ints_set(a144, 145, 66) in
  let a146 = ints_set(a145, 146, 66) in
  let a147 = ints_set(a146, 147, 66) in
  let a148 = ints_set(a147, 148, 66) in
  let a149 = ints_set(a148, 149, 66) in
  let a150 = ints_set(a149, 150, 66) in
  let a151 = ints_set(a150, 151, 66) in
  let a152 = ints_set(a151, 152, 66) in
  let a153 = ints_set(a152, 153, 66) in
  let a154 = ints_set(a153, 154, 66) in
  let a155 = ints_set(a154, 155, 66) in
  let a156 = ints_set(a155, 156, 66) in
  let a157 = ints_set(a156, 157, 66) in
  let a158 = ints_set(a157, 158, 66) in
  let a159 = ints_set(a158, 159, 66) in
  let a160 = ints_set(a159, 160, 66) in
  let a161 = ints_set(a160, 161, 66) in
  let a162 = ints_set(a161, 162, 66) in
  let a163 = ints_set(a162, 163, 66) in
  ints_set(a163, 164, 66);

// test 5: pos_h1_d5_idx (len=46, exp=1)
fn ld_5(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 16) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 18) in
  let a35 = ints_set(a34, 35, 3) in
  let a36 = ints_set(a35, 36, 1) in
  let a37 = ints_set(a36, 37, 2) in
  let a38 = ints_set(a37, 38, 3) in
  let a39 = ints_set(a38, 39, 24) in
  let a40 = ints_set(a39, 40, 5) in
  let a41 = ints_set(a40, 41, 104) in
  let a42 = ints_set(a41, 42, 101) in
  let a43 = ints_set(a42, 43, 108) in
  let a44 = ints_set(a43, 44, 108) in
  ints_set(a44, 45, 111);

// test 6: pos_two_hdrs_one_data (len=71, exp=1)
fn ld_6(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 19) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 9) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 72) in
  let a31 = ints_set(a30, 31, 101) in
  let a32 = ints_set(a31, 32, 97) in
  let a33 = ints_set(a32, 33, 100) in
  let a34 = ints_set(a33, 34, 101) in
  let a35 = ints_set(a34, 35, 114) in
  let a36 = ints_set(a35, 36, 18) in
  let a37 = ints_set(a36, 37, 4) in
  let a38 = ints_set(a37, 38, 73) in
  let a39 = ints_set(a38, 39, 68) in
  let a40 = ints_set(a39, 40, 88) in
  let a41 = ints_set(a40, 41, 33) in
  let a42 = ints_set(a41, 42, 24) in
  let a43 = ints_set(a42, 43, 8) in
  let a44 = ints_set(a43, 44, 49) in
  let a45 = ints_set(a44, 45, 50) in
  let a46 = ints_set(a45, 46, 51) in
  let a47 = ints_set(a46, 47, 52) in
  let a48 = ints_set(a47, 48, 53) in
  let a49 = ints_set(a48, 49, 54) in
  let a50 = ints_set(a49, 50, 55) in
  let a51 = ints_set(a50, 51, 56) in
  let a52 = ints_set(a51, 52, 0) in
  let a53 = ints_set(a52, 53, 0) in
  let a54 = ints_set(a53, 54, 0) in
  let a55 = ints_set(a54, 55, 11) in
  let a56 = ints_set(a55, 56, 10) in
  let a57 = ints_set(a56, 57, 7) in
  let a58 = ints_set(a57, 58, 79) in
  let a59 = ints_set(a58, 59, 83) in
  let a60 = ints_set(a59, 60, 77) in
  let a61 = ints_set(a60, 61, 68) in
  let a62 = ints_set(a61, 62, 97) in
  let a63 = ints_set(a62, 63, 116) in
  let a64 = ints_set(a63, 64, 97) in
  let a65 = ints_set(a64, 65, 24) in
  let a66 = ints_set(a65, 66, 4) in
  let a67 = ints_set(a66, 67, 68) in
  let a68 = ints_set(a67, 68, 65) in
  let a69 = ints_set(a68, 69, 84) in
  ints_set(a69, 70, 33);

// test 7: pos_hdr_data_hdr_data (len=76, exp=1)
fn ld_7(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  let a39 = ints_set(a38, 39, 33) in
  let a40 = ints_set(a39, 40, 0) in
  let a41 = ints_set(a40, 41, 0) in
  let a42 = ints_set(a41, 42, 0) in
  let a43 = ints_set(a42, 43, 15) in
  let a44 = ints_set(a43, 44, 10) in
  let a45 = ints_set(a44, 45, 9) in
  let a46 = ints_set(a45, 46, 79) in
  let a47 = ints_set(a46, 47, 83) in
  let a48 = ints_set(a47, 48, 77) in
  let a49 = ints_set(a48, 49, 72) in
  let a50 = ints_set(a49, 50, 101) in
  let a51 = ints_set(a50, 51, 97) in
  let a52 = ints_set(a51, 52, 100) in
  let a53 = ints_set(a52, 53, 101) in
  let a54 = ints_set(a53, 54, 114) in
  let a55 = ints_set(a54, 55, 18) in
  let a56 = ints_set(a55, 56, 0) in
  let a57 = ints_set(a56, 57, 24) in
  let a58 = ints_set(a57, 58, 1) in
  let a59 = ints_set(a58, 59, 65) in
  let a60 = ints_set(a59, 60, 0) in
  let a61 = ints_set(a60, 61, 0) in
  let a62 = ints_set(a61, 62, 0) in
  let a63 = ints_set(a62, 63, 11) in
  let a64 = ints_set(a63, 64, 10) in
  let a65 = ints_set(a64, 65, 7) in
  let a66 = ints_set(a65, 66, 79) in
  let a67 = ints_set(a66, 67, 83) in
  let a68 = ints_set(a67, 68, 77) in
  let a69 = ints_set(a68, 69, 68) in
  let a70 = ints_set(a69, 70, 97) in
  let a71 = ints_set(a70, 71, 116) in
  let a72 = ints_set(a71, 72, 97) in
  let a73 = ints_set(a72, 73, 24) in
  let a74 = ints_set(a73, 74, 1) in
  ints_set(a74, 75, 90);

// test 8: pos_reversed_fields (len=40, exp=1)
fn ld_8(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 24) in
  let a5 = ints_set(a4, 5, 4) in
  let a6 = ints_set(a5, 6, 10) in
  let a7 = ints_set(a6, 7, 9) in
  let a8 = ints_set(a7, 8, 79) in
  let a9 = ints_set(a8, 9, 83) in
  let a10 = ints_set(a9, 10, 77) in
  let a11 = ints_set(a10, 11, 72) in
  let a12 = ints_set(a11, 12, 101) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 100) in
  let a15 = ints_set(a14, 15, 101) in
  let a16 = ints_set(a15, 16, 114) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 24) in
  let a26 = ints_set(a25, 26, 4) in
  let a27 = ints_set(a26, 27, 10) in
  let a28 = ints_set(a27, 28, 7) in
  let a29 = ints_set(a28, 29, 79) in
  let a30 = ints_set(a29, 30, 83) in
  let a31 = ints_set(a30, 31, 77) in
  let a32 = ints_set(a31, 32, 68) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 116) in
  let a35 = ints_set(a34, 35, 97) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 9: pos_h1_d_rev (len=40, exp=1)
fn ld_9(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 24) in
  let a26 = ints_set(a25, 26, 4) in
  let a27 = ints_set(a26, 27, 10) in
  let a28 = ints_set(a27, 28, 7) in
  let a29 = ints_set(a28, 29, 79) in
  let a30 = ints_set(a29, 30, 83) in
  let a31 = ints_set(a30, 31, 77) in
  let a32 = ints_set(a31, 32, 68) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 116) in
  let a35 = ints_set(a34, 35, 97) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 10: pos_h_rev_d1 (len=40, exp=1)
fn ld_10(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 24) in
  let a5 = ints_set(a4, 5, 4) in
  let a6 = ints_set(a5, 6, 10) in
  let a7 = ints_set(a6, 7, 9) in
  let a8 = ints_set(a7, 8, 79) in
  let a9 = ints_set(a8, 9, 83) in
  let a10 = ints_set(a9, 10, 77) in
  let a11 = ints_set(a10, 11, 72) in
  let a12 = ints_set(a11, 12, 101) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 100) in
  let a15 = ints_set(a14, 15, 101) in
  let a16 = ints_set(a15, 16, 114) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 11: pos_h1_multi_data (len=97, exp=1)
fn ld_11(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 1) in
  let a36 = ints_set(a35, 36, 90) in
  let a37 = ints_set(a36, 37, 0) in
  let a38 = ints_set(a37, 38, 0) in
  let a39 = ints_set(a38, 39, 0) in
  let a40 = ints_set(a39, 40, 11) in
  let a41 = ints_set(a40, 41, 10) in
  let a42 = ints_set(a41, 42, 7) in
  let a43 = ints_set(a42, 43, 79) in
  let a44 = ints_set(a43, 44, 83) in
  let a45 = ints_set(a44, 45, 77) in
  let a46 = ints_set(a45, 46, 68) in
  let a47 = ints_set(a46, 47, 97) in
  let a48 = ints_set(a47, 48, 116) in
  let a49 = ints_set(a48, 49, 97) in
  let a50 = ints_set(a49, 50, 24) in
  let a51 = ints_set(a50, 51, 1) in
  let a52 = ints_set(a51, 52, 90) in
  let a53 = ints_set(a52, 53, 0) in
  let a54 = ints_set(a53, 54, 0) in
  let a55 = ints_set(a54, 55, 0) in
  let a56 = ints_set(a55, 56, 11) in
  let a57 = ints_set(a56, 57, 10) in
  let a58 = ints_set(a57, 58, 7) in
  let a59 = ints_set(a58, 59, 79) in
  let a60 = ints_set(a59, 60, 83) in
  let a61 = ints_set(a60, 61, 77) in
  let a62 = ints_set(a61, 62, 68) in
  let a63 = ints_set(a62, 63, 97) in
  let a64 = ints_set(a63, 64, 116) in
  let a65 = ints_set(a64, 65, 97) in
  let a66 = ints_set(a65, 66, 24) in
  let a67 = ints_set(a66, 67, 4) in
  let a68 = ints_set(a67, 68, 68) in
  let a69 = ints_set(a68, 69, 65) in
  let a70 = ints_set(a69, 70, 84) in
  let a71 = ints_set(a70, 71, 33) in
  let a72 = ints_set(a71, 72, 0) in
  let a73 = ints_set(a72, 73, 0) in
  let a74 = ints_set(a73, 74, 0) in
  let a75 = ints_set(a74, 75, 16) in
  let a76 = ints_set(a75, 76, 10) in
  let a77 = ints_set(a76, 77, 7) in
  let a78 = ints_set(a77, 78, 79) in
  let a79 = ints_set(a78, 79, 83) in
  let a80 = ints_set(a79, 80, 77) in
  let a81 = ints_set(a80, 81, 68) in
  let a82 = ints_set(a81, 82, 97) in
  let a83 = ints_set(a82, 83, 116) in
  let a84 = ints_set(a83, 84, 97) in
  let a85 = ints_set(a84, 85, 18) in
  let a86 = ints_set(a85, 86, 3) in
  let a87 = ints_set(a86, 87, 1) in
  let a88 = ints_set(a87, 88, 2) in
  let a89 = ints_set(a88, 89, 3) in
  let a90 = ints_set(a89, 90, 24) in
  let a91 = ints_set(a90, 91, 5) in
  let a92 = ints_set(a91, 92, 104) in
  let a93 = ints_set(a92, 93, 101) in
  let a94 = ints_set(a93, 94, 108) in
  let a95 = ints_set(a94, 95, 108) in
  ints_set(a95, 96, 111);

// test 12: pos_hdr_index_1byte (len=41, exp=1)
fn ld_12(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 16) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 18) in
  let a16 = ints_set(a15, 16, 1) in
  let a17 = ints_set(a16, 17, 66) in
  let a18 = ints_set(a17, 18, 24) in
  let a19 = ints_set(a18, 19, 2) in
  let a20 = ints_set(a19, 20, 97) in
  let a21 = ints_set(a20, 21, 98) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 0) in
  let a25 = ints_set(a24, 25, 11) in
  let a26 = ints_set(a25, 26, 10) in
  let a27 = ints_set(a26, 27, 7) in
  let a28 = ints_set(a27, 28, 79) in
  let a29 = ints_set(a28, 29, 83) in
  let a30 = ints_set(a29, 30, 77) in
  let a31 = ints_set(a30, 31, 68) in
  let a32 = ints_set(a31, 32, 97) in
  let a33 = ints_set(a32, 33, 116) in
  let a34 = ints_set(a33, 34, 97) in
  let a35 = ints_set(a34, 35, 24) in
  let a36 = ints_set(a35, 36, 4) in
  let a37 = ints_set(a36, 37, 68) in
  let a38 = ints_set(a37, 38, 65) in
  let a39 = ints_set(a38, 39, 84) in
  ints_set(a39, 40, 33);

// test 13: pos_data_2byte_len (len=237, exp=1)
fn ld_13(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 12) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 200) in
  let a36 = ints_set(a35, 36, 1) in
  let a37 = ints_set(a36, 37, 113) in
  let a38 = ints_set(a37, 38, 113) in
  let a39 = ints_set(a38, 39, 113) in
  let a40 = ints_set(a39, 40, 113) in
  let a41 = ints_set(a40, 41, 113) in
  let a42 = ints_set(a41, 42, 113) in
  let a43 = ints_set(a42, 43, 113) in
  let a44 = ints_set(a43, 44, 113) in
  let a45 = ints_set(a44, 45, 113) in
  let a46 = ints_set(a45, 46, 113) in
  let a47 = ints_set(a46, 47, 113) in
  let a48 = ints_set(a47, 48, 113) in
  let a49 = ints_set(a48, 49, 113) in
  let a50 = ints_set(a49, 50, 113) in
  let a51 = ints_set(a50, 51, 113) in
  let a52 = ints_set(a51, 52, 113) in
  let a53 = ints_set(a52, 53, 113) in
  let a54 = ints_set(a53, 54, 113) in
  let a55 = ints_set(a54, 55, 113) in
  let a56 = ints_set(a55, 56, 113) in
  let a57 = ints_set(a56, 57, 113) in
  let a58 = ints_set(a57, 58, 113) in
  let a59 = ints_set(a58, 59, 113) in
  let a60 = ints_set(a59, 60, 113) in
  let a61 = ints_set(a60, 61, 113) in
  let a62 = ints_set(a61, 62, 113) in
  let a63 = ints_set(a62, 63, 113) in
  let a64 = ints_set(a63, 64, 113) in
  let a65 = ints_set(a64, 65, 113) in
  let a66 = ints_set(a65, 66, 113) in
  let a67 = ints_set(a66, 67, 113) in
  let a68 = ints_set(a67, 68, 113) in
  let a69 = ints_set(a68, 69, 113) in
  let a70 = ints_set(a69, 70, 113) in
  let a71 = ints_set(a70, 71, 113) in
  let a72 = ints_set(a71, 72, 113) in
  let a73 = ints_set(a72, 73, 113) in
  let a74 = ints_set(a73, 74, 113) in
  let a75 = ints_set(a74, 75, 113) in
  let a76 = ints_set(a75, 76, 113) in
  let a77 = ints_set(a76, 77, 113) in
  let a78 = ints_set(a77, 78, 113) in
  let a79 = ints_set(a78, 79, 113) in
  let a80 = ints_set(a79, 80, 113) in
  let a81 = ints_set(a80, 81, 113) in
  let a82 = ints_set(a81, 82, 113) in
  let a83 = ints_set(a82, 83, 113) in
  let a84 = ints_set(a83, 84, 113) in
  let a85 = ints_set(a84, 85, 113) in
  let a86 = ints_set(a85, 86, 113) in
  let a87 = ints_set(a86, 87, 113) in
  let a88 = ints_set(a87, 88, 113) in
  let a89 = ints_set(a88, 89, 113) in
  let a90 = ints_set(a89, 90, 113) in
  let a91 = ints_set(a90, 91, 113) in
  let a92 = ints_set(a91, 92, 113) in
  let a93 = ints_set(a92, 93, 113) in
  let a94 = ints_set(a93, 94, 113) in
  let a95 = ints_set(a94, 95, 113) in
  let a96 = ints_set(a95, 96, 113) in
  let a97 = ints_set(a96, 97, 113) in
  let a98 = ints_set(a97, 98, 113) in
  let a99 = ints_set(a98, 99, 113) in
  let a100 = ints_set(a99, 100, 113) in
  let a101 = ints_set(a100, 101, 113) in
  let a102 = ints_set(a101, 102, 113) in
  let a103 = ints_set(a102, 103, 113) in
  let a104 = ints_set(a103, 104, 113) in
  let a105 = ints_set(a104, 105, 113) in
  let a106 = ints_set(a105, 106, 113) in
  let a107 = ints_set(a106, 107, 113) in
  let a108 = ints_set(a107, 108, 113) in
  let a109 = ints_set(a108, 109, 113) in
  let a110 = ints_set(a109, 110, 113) in
  let a111 = ints_set(a110, 111, 113) in
  let a112 = ints_set(a111, 112, 113) in
  let a113 = ints_set(a112, 113, 113) in
  let a114 = ints_set(a113, 114, 113) in
  let a115 = ints_set(a114, 115, 113) in
  let a116 = ints_set(a115, 116, 113) in
  let a117 = ints_set(a116, 117, 113) in
  let a118 = ints_set(a117, 118, 113) in
  let a119 = ints_set(a118, 119, 113) in
  let a120 = ints_set(a119, 120, 113) in
  let a121 = ints_set(a120, 121, 113) in
  let a122 = ints_set(a121, 122, 113) in
  let a123 = ints_set(a122, 123, 113) in
  let a124 = ints_set(a123, 124, 113) in
  let a125 = ints_set(a124, 125, 113) in
  let a126 = ints_set(a125, 126, 113) in
  let a127 = ints_set(a126, 127, 113) in
  let a128 = ints_set(a127, 128, 113) in
  let a129 = ints_set(a128, 129, 113) in
  let a130 = ints_set(a129, 130, 113) in
  let a131 = ints_set(a130, 131, 113) in
  let a132 = ints_set(a131, 132, 113) in
  let a133 = ints_set(a132, 133, 113) in
  let a134 = ints_set(a133, 134, 113) in
  let a135 = ints_set(a134, 135, 113) in
  let a136 = ints_set(a135, 136, 113) in
  let a137 = ints_set(a136, 137, 113) in
  let a138 = ints_set(a137, 138, 113) in
  let a139 = ints_set(a138, 139, 113) in
  let a140 = ints_set(a139, 140, 113) in
  let a141 = ints_set(a140, 141, 113) in
  let a142 = ints_set(a141, 142, 113) in
  let a143 = ints_set(a142, 143, 113) in
  let a144 = ints_set(a143, 144, 113) in
  let a145 = ints_set(a144, 145, 113) in
  let a146 = ints_set(a145, 146, 113) in
  let a147 = ints_set(a146, 147, 113) in
  let a148 = ints_set(a147, 148, 113) in
  let a149 = ints_set(a148, 149, 113) in
  let a150 = ints_set(a149, 150, 113) in
  let a151 = ints_set(a150, 151, 113) in
  let a152 = ints_set(a151, 152, 113) in
  let a153 = ints_set(a152, 153, 113) in
  let a154 = ints_set(a153, 154, 113) in
  let a155 = ints_set(a154, 155, 113) in
  let a156 = ints_set(a155, 156, 113) in
  let a157 = ints_set(a156, 157, 113) in
  let a158 = ints_set(a157, 158, 113) in
  let a159 = ints_set(a158, 159, 113) in
  let a160 = ints_set(a159, 160, 113) in
  let a161 = ints_set(a160, 161, 113) in
  let a162 = ints_set(a161, 162, 113) in
  let a163 = ints_set(a162, 163, 113) in
  let a164 = ints_set(a163, 164, 113) in
  let a165 = ints_set(a164, 165, 113) in
  let a166 = ints_set(a165, 166, 113) in
  let a167 = ints_set(a166, 167, 113) in
  let a168 = ints_set(a167, 168, 113) in
  let a169 = ints_set(a168, 169, 113) in
  let a170 = ints_set(a169, 170, 113) in
  let a171 = ints_set(a170, 171, 113) in
  let a172 = ints_set(a171, 172, 113) in
  let a173 = ints_set(a172, 173, 113) in
  let a174 = ints_set(a173, 174, 113) in
  let a175 = ints_set(a174, 175, 113) in
  let a176 = ints_set(a175, 176, 113) in
  let a177 = ints_set(a176, 177, 113) in
  let a178 = ints_set(a177, 178, 113) in
  let a179 = ints_set(a178, 179, 113) in
  let a180 = ints_set(a179, 180, 113) in
  let a181 = ints_set(a180, 181, 113) in
  let a182 = ints_set(a181, 182, 113) in
  let a183 = ints_set(a182, 183, 113) in
  let a184 = ints_set(a183, 184, 113) in
  let a185 = ints_set(a184, 185, 113) in
  let a186 = ints_set(a185, 186, 113) in
  let a187 = ints_set(a186, 187, 113) in
  let a188 = ints_set(a187, 188, 113) in
  let a189 = ints_set(a188, 189, 113) in
  let a190 = ints_set(a189, 190, 113) in
  let a191 = ints_set(a190, 191, 113) in
  let a192 = ints_set(a191, 192, 113) in
  let a193 = ints_set(a192, 193, 113) in
  let a194 = ints_set(a193, 194, 113) in
  let a195 = ints_set(a194, 195, 113) in
  let a196 = ints_set(a195, 196, 113) in
  let a197 = ints_set(a196, 197, 113) in
  let a198 = ints_set(a197, 198, 113) in
  let a199 = ints_set(a198, 199, 113) in
  let a200 = ints_set(a199, 200, 113) in
  let a201 = ints_set(a200, 201, 113) in
  let a202 = ints_set(a201, 202, 113) in
  let a203 = ints_set(a202, 203, 113) in
  let a204 = ints_set(a203, 204, 113) in
  let a205 = ints_set(a204, 205, 113) in
  let a206 = ints_set(a205, 206, 113) in
  let a207 = ints_set(a206, 207, 113) in
  let a208 = ints_set(a207, 208, 113) in
  let a209 = ints_set(a208, 209, 113) in
  let a210 = ints_set(a209, 210, 113) in
  let a211 = ints_set(a210, 211, 113) in
  let a212 = ints_set(a211, 212, 113) in
  let a213 = ints_set(a212, 213, 113) in
  let a214 = ints_set(a213, 214, 113) in
  let a215 = ints_set(a214, 215, 113) in
  let a216 = ints_set(a215, 216, 113) in
  let a217 = ints_set(a216, 217, 113) in
  let a218 = ints_set(a217, 218, 113) in
  let a219 = ints_set(a218, 219, 113) in
  let a220 = ints_set(a219, 220, 113) in
  let a221 = ints_set(a220, 221, 113) in
  let a222 = ints_set(a221, 222, 113) in
  let a223 = ints_set(a222, 223, 113) in
  let a224 = ints_set(a223, 224, 113) in
  let a225 = ints_set(a224, 225, 113) in
  let a226 = ints_set(a225, 226, 113) in
  let a227 = ints_set(a226, 227, 113) in
  let a228 = ints_set(a227, 228, 113) in
  let a229 = ints_set(a228, 229, 113) in
  let a230 = ints_set(a229, 230, 113) in
  let a231 = ints_set(a230, 231, 113) in
  let a232 = ints_set(a231, 232, 113) in
  let a233 = ints_set(a232, 233, 113) in
  let a234 = ints_set(a233, 234, 113) in
  let a235 = ints_set(a234, 235, 113) in
  ints_set(a235, 236, 113);

// test 14: neg_empty (len=0, exp=0)
fn ld_14(s:ints) -> ints = s;

// test 15: neg_trunc_be32_1 (len=1, exp=0)
fn ld_15(s:ints) -> ints =
  ints_set(s, 0, 0);

// test 16: neg_trunc_be32_3 (len=3, exp=0)
fn ld_16(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  ints_set(a1, 2, 0);

// test 17: neg_hdr_len_zero (len=23, exp=0)
fn ld_17(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 0) in
  let a4 = ints_set(a3, 4, 0) in
  let a5 = ints_set(a4, 5, 0) in
  let a6 = ints_set(a5, 6, 0) in
  let a7 = ints_set(a6, 7, 11) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 7) in
  let a10 = ints_set(a9, 10, 79) in
  let a11 = ints_set(a10, 11, 83) in
  let a12 = ints_set(a11, 12, 77) in
  let a13 = ints_set(a12, 13, 68) in
  let a14 = ints_set(a13, 14, 97) in
  let a15 = ints_set(a14, 15, 116) in
  let a16 = ints_set(a15, 16, 97) in
  let a17 = ints_set(a16, 17, 24) in
  let a18 = ints_set(a17, 18, 4) in
  let a19 = ints_set(a18, 19, 68) in
  let a20 = ints_set(a19, 20, 65) in
  let a21 = ints_set(a20, 21, 84) in
  ints_set(a21, 22, 33);

// test 18: neg_hdr_len_65537 (len=21, exp=0)
fn ld_18(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 1) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 1) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  ints_set(a19, 20, 33);

// test 19: neg_hdr_len_high_byte (len=8, exp=0)
fn ld_19(s:ints) -> ints =
  let a0 = ints_set(s, 0, 127) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 1) in
  let a4 = ints_set(a3, 4, 0) in
  let a5 = ints_set(a4, 5, 0) in
  let a6 = ints_set(a5, 6, 0) in
  ints_set(a6, 7, 0);

// test 20: neg_hdr_len_byte1_gt1 (len=8, exp=0)
fn ld_20(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 2) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 0) in
  let a4 = ints_set(a3, 4, 0) in
  let a5 = ints_set(a4, 5, 0) in
  let a6 = ints_set(a5, 6, 0) in
  ints_set(a6, 7, 0);

// test 21: neg_trunc_hdr (len=11, exp=0)
fn ld_21(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 15) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  ints_set(a9, 10, 101);

// test 22: neg_data_before_hdr (len=19, exp=0)
fn ld_22(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 11) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 7) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 68) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 116) in
  let a12 = ints_set(a11, 12, 97) in
  let a13 = ints_set(a12, 13, 24) in
  let a14 = ints_set(a13, 14, 4) in
  let a15 = ints_set(a14, 15, 68) in
  let a16 = ints_set(a15, 16, 65) in
  let a17 = ints_set(a16, 17, 84) in
  ints_set(a17, 18, 33);

// test 23: neg_data_only_two (len=50, exp=0)
fn ld_23(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 11) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 7) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 68) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 116) in
  let a12 = ints_set(a11, 12, 97) in
  let a13 = ints_set(a12, 13, 24) in
  let a14 = ints_set(a13, 14, 4) in
  let a15 = ints_set(a14, 15, 68) in
  let a16 = ints_set(a15, 16, 65) in
  let a17 = ints_set(a16, 17, 84) in
  let a18 = ints_set(a17, 18, 33) in
  let a19 = ints_set(a18, 19, 0) in
  let a20 = ints_set(a19, 20, 0) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 11) in
  let a23 = ints_set(a22, 23, 10) in
  let a24 = ints_set(a23, 24, 7) in
  let a25 = ints_set(a24, 25, 79) in
  let a26 = ints_set(a25, 26, 83) in
  let a27 = ints_set(a26, 27, 77) in
  let a28 = ints_set(a27, 28, 68) in
  let a29 = ints_set(a28, 29, 97) in
  let a30 = ints_set(a29, 30, 116) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 24) in
  let a33 = ints_set(a32, 33, 16) in
  let a34 = ints_set(a33, 34, 88) in
  let a35 = ints_set(a34, 35, 88) in
  let a36 = ints_set(a35, 36, 88) in
  let a37 = ints_set(a36, 37, 88) in
  let a38 = ints_set(a37, 38, 88) in
  let a39 = ints_set(a38, 39, 88) in
  let a40 = ints_set(a39, 40, 88) in
  let a41 = ints_set(a40, 41, 88) in
  let a42 = ints_set(a41, 42, 88) in
  let a43 = ints_set(a42, 43, 88) in
  let a44 = ints_set(a43, 44, 88) in
  let a45 = ints_set(a44, 45, 88) in
  let a46 = ints_set(a45, 46, 88) in
  let a47 = ints_set(a46, 47, 88) in
  let a48 = ints_set(a47, 48, 88) in
  ints_set(a48, 49, 88);

// test 24: neg_hdr_only (len=21, exp=0)
fn ld_24(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  ints_set(a19, 20, 33);

// test 25: neg_two_hdrs_no_data (len=52, exp=0)
fn ld_25(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 19) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 9) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 72) in
  let a31 = ints_set(a30, 31, 101) in
  let a32 = ints_set(a31, 32, 97) in
  let a33 = ints_set(a32, 33, 100) in
  let a34 = ints_set(a33, 34, 101) in
  let a35 = ints_set(a34, 35, 114) in
  let a36 = ints_set(a35, 36, 18) in
  let a37 = ints_set(a36, 37, 4) in
  let a38 = ints_set(a37, 38, 73) in
  let a39 = ints_set(a38, 39, 68) in
  let a40 = ints_set(a39, 40, 88) in
  let a41 = ints_set(a40, 41, 33) in
  let a42 = ints_set(a41, 42, 24) in
  let a43 = ints_set(a42, 43, 8) in
  let a44 = ints_set(a43, 44, 49) in
  let a45 = ints_set(a44, 45, 50) in
  let a46 = ints_set(a45, 46, 51) in
  let a47 = ints_set(a46, 47, 52) in
  let a48 = ints_set(a47, 48, 53) in
  let a49 = ints_set(a48, 49, 54) in
  let a50 = ints_set(a49, 50, 55) in
  ints_set(a50, 51, 56);

// test 26: neg_unknown_type_str (len=40, exp=0)
fn ld_26(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 66) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 100) in
  let a12 = ints_set(a11, 12, 83) in
  let a13 = ints_set(a12, 13, 116) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 27: neg_unknown_type_len (len=34, exp=0)
fn ld_27(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 7) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 3) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 24) in
  let a10 = ints_set(a9, 10, 4) in
  let a11 = ints_set(a10, 11, 72) in
  let a12 = ints_set(a11, 12, 68) in
  let a13 = ints_set(a12, 13, 82) in
  let a14 = ints_set(a13, 14, 33) in
  let a15 = ints_set(a14, 15, 0) in
  let a16 = ints_set(a15, 16, 0) in
  let a17 = ints_set(a16, 17, 0) in
  let a18 = ints_set(a17, 18, 11) in
  let a19 = ints_set(a18, 19, 10) in
  let a20 = ints_set(a19, 20, 7) in
  let a21 = ints_set(a20, 21, 79) in
  let a22 = ints_set(a21, 22, 83) in
  let a23 = ints_set(a22, 23, 77) in
  let a24 = ints_set(a23, 24, 68) in
  let a25 = ints_set(a24, 25, 97) in
  let a26 = ints_set(a25, 26, 116) in
  let a27 = ints_set(a26, 27, 97) in
  let a28 = ints_set(a27, 28, 24) in
  let a29 = ints_set(a28, 29, 4) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 65) in
  let a32 = ints_set(a31, 32, 84) in
  ints_set(a32, 33, 33);

// test 28: neg_unknown_type_char (len=40, exp=0)
fn ld_28(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 88) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  ints_set(a38, 39, 33);

// test 29: neg_unknown_data_char (len=19, exp=0)
fn ld_29(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 11) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 7) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 68) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 116) in
  let a12 = ints_set(a11, 12, 88) in
  let a13 = ints_set(a12, 13, 24) in
  let a14 = ints_set(a13, 14, 4) in
  let a15 = ints_set(a14, 15, 68) in
  let a16 = ints_set(a15, 16, 65) in
  let a17 = ints_set(a16, 17, 84) in
  ints_set(a17, 18, 33);

// test 30: neg_missing_type (len=29, exp=0)
fn ld_30(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 2) in
  let a4 = ints_set(a3, 4, 24) in
  let a5 = ints_set(a4, 5, 4) in
  let a6 = ints_set(a5, 6, 72) in
  let a7 = ints_set(a6, 7, 68) in
  let a8 = ints_set(a7, 8, 82) in
  let a9 = ints_set(a8, 9, 33) in
  let a10 = ints_set(a9, 10, 0) in
  let a11 = ints_set(a10, 11, 0) in
  let a12 = ints_set(a11, 12, 0) in
  let a13 = ints_set(a12, 13, 11) in
  let a14 = ints_set(a13, 14, 10) in
  let a15 = ints_set(a14, 15, 7) in
  let a16 = ints_set(a15, 16, 79) in
  let a17 = ints_set(a16, 17, 83) in
  let a18 = ints_set(a17, 18, 77) in
  let a19 = ints_set(a18, 19, 68) in
  let a20 = ints_set(a19, 20, 97) in
  let a21 = ints_set(a20, 21, 116) in
  let a22 = ints_set(a21, 22, 97) in
  let a23 = ints_set(a22, 23, 24) in
  let a24 = ints_set(a23, 24, 4) in
  let a25 = ints_set(a24, 25, 68) in
  let a26 = ints_set(a25, 26, 65) in
  let a27 = ints_set(a26, 27, 84) in
  ints_set(a27, 28, 33);

// test 31: neg_missing_ds (len=38, exp=0)
fn ld_31(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 11) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 72) in
  let a16 = ints_set(a15, 16, 68) in
  let a17 = ints_set(a16, 17, 82) in
  let a18 = ints_set(a17, 18, 33) in
  let a19 = ints_set(a18, 19, 0) in
  let a20 = ints_set(a19, 20, 0) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 11) in
  let a23 = ints_set(a22, 23, 10) in
  let a24 = ints_set(a23, 24, 7) in
  let a25 = ints_set(a24, 25, 79) in
  let a26 = ints_set(a25, 26, 83) in
  let a27 = ints_set(a26, 27, 77) in
  let a28 = ints_set(a27, 28, 68) in
  let a29 = ints_set(a28, 29, 97) in
  let a30 = ints_set(a29, 30, 116) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 24) in
  let a33 = ints_set(a32, 33, 4) in
  let a34 = ints_set(a33, 34, 68) in
  let a35 = ints_set(a34, 35, 65) in
  let a36 = ints_set(a35, 36, 84) in
  ints_set(a36, 37, 33);

// test 32: neg_ds_zero (len=36, exp=0)
fn ld_32(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 0) in
  let a17 = ints_set(a16, 17, 0) in
  let a18 = ints_set(a17, 18, 0) in
  let a19 = ints_set(a18, 19, 0) in
  let a20 = ints_set(a19, 20, 11) in
  let a21 = ints_set(a20, 21, 10) in
  let a22 = ints_set(a21, 22, 7) in
  let a23 = ints_set(a22, 23, 79) in
  let a24 = ints_set(a23, 24, 83) in
  let a25 = ints_set(a24, 25, 77) in
  let a26 = ints_set(a25, 26, 68) in
  let a27 = ints_set(a26, 27, 97) in
  let a28 = ints_set(a27, 28, 116) in
  let a29 = ints_set(a28, 29, 97) in
  let a30 = ints_set(a29, 30, 24) in
  let a31 = ints_set(a30, 31, 4) in
  let a32 = ints_set(a31, 32, 68) in
  let a33 = ints_set(a32, 33, 65) in
  let a34 = ints_set(a33, 34, 84) in
  ints_set(a34, 35, 33);

// test 33: neg_ds_oversized (len=43, exp=0)
fn ld_33(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 16) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 129) in
  let a17 = ints_set(a16, 17, 128) in
  let a18 = ints_set(a17, 18, 128) in
  let a19 = ints_set(a18, 19, 16) in
  let a20 = ints_set(a19, 20, 72) in
  let a21 = ints_set(a20, 21, 68) in
  let a22 = ints_set(a21, 22, 82) in
  let a23 = ints_set(a22, 23, 33) in
  let a24 = ints_set(a23, 24, 0) in
  let a25 = ints_set(a24, 25, 0) in
  let a26 = ints_set(a25, 26, 0) in
  let a27 = ints_set(a26, 27, 11) in
  let a28 = ints_set(a27, 28, 10) in
  let a29 = ints_set(a28, 29, 7) in
  let a30 = ints_set(a29, 30, 79) in
  let a31 = ints_set(a30, 31, 83) in
  let a32 = ints_set(a31, 32, 77) in
  let a33 = ints_set(a32, 33, 68) in
  let a34 = ints_set(a33, 34, 97) in
  let a35 = ints_set(a34, 35, 116) in
  let a36 = ints_set(a35, 36, 97) in
  let a37 = ints_set(a36, 37, 24) in
  let a38 = ints_set(a37, 38, 4) in
  let a39 = ints_set(a38, 39, 68) in
  let a40 = ints_set(a39, 40, 65) in
  let a41 = ints_set(a40, 41, 84) in
  ints_set(a41, 42, 33);

// test 34: neg_ds_varint_5bytes (len=44, exp=0)
fn ld_34(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 17) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 128) in
  let a17 = ints_set(a16, 17, 128) in
  let a18 = ints_set(a17, 18, 128) in
  let a19 = ints_set(a18, 19, 128) in
  let a20 = ints_set(a19, 20, 1) in
  let a21 = ints_set(a20, 21, 72) in
  let a22 = ints_set(a21, 22, 68) in
  let a23 = ints_set(a22, 23, 82) in
  let a24 = ints_set(a23, 24, 33) in
  let a25 = ints_set(a24, 25, 0) in
  let a26 = ints_set(a25, 26, 0) in
  let a27 = ints_set(a26, 27, 0) in
  let a28 = ints_set(a27, 28, 11) in
  let a29 = ints_set(a28, 29, 10) in
  let a30 = ints_set(a29, 30, 7) in
  let a31 = ints_set(a30, 31, 79) in
  let a32 = ints_set(a31, 32, 83) in
  let a33 = ints_set(a32, 33, 77) in
  let a34 = ints_set(a33, 34, 68) in
  let a35 = ints_set(a34, 35, 97) in
  let a36 = ints_set(a35, 36, 116) in
  let a37 = ints_set(a36, 37, 97) in
  let a38 = ints_set(a37, 38, 24) in
  let a39 = ints_set(a38, 39, 4) in
  let a40 = ints_set(a39, 40, 68) in
  let a41 = ints_set(a40, 41, 65) in
  let a42 = ints_set(a41, 42, 84) in
  ints_set(a42, 43, 33);

// test 35: neg_dup_type (len=51, exp=0)
fn ld_35(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 24) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 10) in
  let a16 = ints_set(a15, 16, 9) in
  let a17 = ints_set(a16, 17, 79) in
  let a18 = ints_set(a17, 18, 83) in
  let a19 = ints_set(a18, 19, 77) in
  let a20 = ints_set(a19, 20, 72) in
  let a21 = ints_set(a20, 21, 101) in
  let a22 = ints_set(a21, 22, 97) in
  let a23 = ints_set(a22, 23, 100) in
  let a24 = ints_set(a23, 24, 101) in
  let a25 = ints_set(a24, 25, 114) in
  let a26 = ints_set(a25, 26, 24) in
  let a27 = ints_set(a26, 27, 4) in
  let a28 = ints_set(a27, 28, 72) in
  let a29 = ints_set(a28, 29, 68) in
  let a30 = ints_set(a29, 30, 82) in
  let a31 = ints_set(a30, 31, 33) in
  let a32 = ints_set(a31, 32, 0) in
  let a33 = ints_set(a32, 33, 0) in
  let a34 = ints_set(a33, 34, 0) in
  let a35 = ints_set(a34, 35, 11) in
  let a36 = ints_set(a35, 36, 10) in
  let a37 = ints_set(a36, 37, 7) in
  let a38 = ints_set(a37, 38, 79) in
  let a39 = ints_set(a38, 39, 83) in
  let a40 = ints_set(a39, 40, 77) in
  let a41 = ints_set(a40, 41, 68) in
  let a42 = ints_set(a41, 42, 97) in
  let a43 = ints_set(a42, 43, 116) in
  let a44 = ints_set(a43, 44, 97) in
  let a45 = ints_set(a44, 45, 24) in
  let a46 = ints_set(a45, 46, 4) in
  let a47 = ints_set(a46, 47, 68) in
  let a48 = ints_set(a47, 48, 65) in
  let a49 = ints_set(a48, 49, 84) in
  ints_set(a49, 50, 33);

// test 36: neg_dup_ds (len=42, exp=0)
fn ld_36(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 15) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 24) in
  let a18 = ints_set(a17, 18, 4) in
  let a19 = ints_set(a18, 19, 72) in
  let a20 = ints_set(a19, 20, 68) in
  let a21 = ints_set(a20, 21, 82) in
  let a22 = ints_set(a21, 22, 33) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 0) in
  let a25 = ints_set(a24, 25, 0) in
  let a26 = ints_set(a25, 26, 11) in
  let a27 = ints_set(a26, 27, 10) in
  let a28 = ints_set(a27, 28, 7) in
  let a29 = ints_set(a28, 29, 79) in
  let a30 = ints_set(a29, 30, 83) in
  let a31 = ints_set(a30, 31, 77) in
  let a32 = ints_set(a31, 32, 68) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 116) in
  let a35 = ints_set(a34, 35, 97) in
  let a36 = ints_set(a35, 36, 24) in
  let a37 = ints_set(a36, 37, 4) in
  let a38 = ints_set(a37, 38, 68) in
  let a39 = ints_set(a38, 39, 65) in
  let a40 = ints_set(a39, 40, 84) in
  ints_set(a40, 41, 33);

// test 37: neg_unknown_field_tag (len=42, exp=0)
fn ld_37(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 15) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 32) in
  let a18 = ints_set(a17, 18, 1) in
  let a19 = ints_set(a18, 19, 72) in
  let a20 = ints_set(a19, 20, 68) in
  let a21 = ints_set(a20, 21, 82) in
  let a22 = ints_set(a21, 22, 33) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 0) in
  let a25 = ints_set(a24, 25, 0) in
  let a26 = ints_set(a25, 26, 11) in
  let a27 = ints_set(a26, 27, 10) in
  let a28 = ints_set(a27, 28, 7) in
  let a29 = ints_set(a28, 29, 79) in
  let a30 = ints_set(a29, 30, 83) in
  let a31 = ints_set(a30, 31, 77) in
  let a32 = ints_set(a31, 32, 68) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 116) in
  let a35 = ints_set(a34, 35, 97) in
  let a36 = ints_set(a35, 36, 24) in
  let a37 = ints_set(a36, 37, 4) in
  let a38 = ints_set(a37, 38, 68) in
  let a39 = ints_set(a38, 39, 65) in
  let a40 = ints_set(a39, 40, 84) in
  ints_set(a40, 41, 33);

// test 38: neg_wrong_wire_type (len=31, exp=0)
fn ld_38(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 4) in
  let a4 = ints_set(a3, 4, 8) in
  let a5 = ints_set(a4, 5, 1) in
  let a6 = ints_set(a5, 6, 24) in
  let a7 = ints_set(a6, 7, 4) in
  let a8 = ints_set(a7, 8, 72) in
  let a9 = ints_set(a8, 9, 68) in
  let a10 = ints_set(a9, 10, 82) in
  let a11 = ints_set(a10, 11, 33) in
  let a12 = ints_set(a11, 12, 0) in
  let a13 = ints_set(a12, 13, 0) in
  let a14 = ints_set(a13, 14, 0) in
  let a15 = ints_set(a14, 15, 11) in
  let a16 = ints_set(a15, 16, 10) in
  let a17 = ints_set(a16, 17, 7) in
  let a18 = ints_set(a17, 18, 79) in
  let a19 = ints_set(a18, 19, 83) in
  let a20 = ints_set(a19, 20, 77) in
  let a21 = ints_set(a20, 21, 68) in
  let a22 = ints_set(a21, 22, 97) in
  let a23 = ints_set(a22, 23, 116) in
  let a24 = ints_set(a23, 24, 97) in
  let a25 = ints_set(a24, 25, 24) in
  let a26 = ints_set(a25, 26, 4) in
  let a27 = ints_set(a26, 27, 68) in
  let a28 = ints_set(a27, 28, 65) in
  let a29 = ints_set(a28, 29, 84) in
  ints_set(a29, 30, 33);

// test 39: neg_idx_oob_hdr (len=46, exp=0)
fn ld_39(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 19) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 18) in
  let a16 = ints_set(a15, 16, 16) in
  let a17 = ints_set(a16, 17, 65) in
  let a18 = ints_set(a17, 18, 66) in
  let a19 = ints_set(a18, 19, 67) in
  let a20 = ints_set(a19, 20, 68) in
  let a21 = ints_set(a20, 21, 24) in
  let a22 = ints_set(a21, 22, 4) in
  let a23 = ints_set(a22, 23, 72) in
  let a24 = ints_set(a23, 24, 68) in
  let a25 = ints_set(a24, 25, 82) in
  let a26 = ints_set(a25, 26, 33) in
  let a27 = ints_set(a26, 27, 0) in
  let a28 = ints_set(a27, 28, 0) in
  let a29 = ints_set(a28, 29, 0) in
  let a30 = ints_set(a29, 30, 11) in
  let a31 = ints_set(a30, 31, 10) in
  let a32 = ints_set(a31, 32, 7) in
  let a33 = ints_set(a32, 33, 79) in
  let a34 = ints_set(a33, 34, 83) in
  let a35 = ints_set(a34, 35, 77) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 97) in
  let a38 = ints_set(a37, 38, 116) in
  let a39 = ints_set(a38, 39, 97) in
  let a40 = ints_set(a39, 40, 24) in
  let a41 = ints_set(a40, 41, 4) in
  let a42 = ints_set(a41, 42, 68) in
  let a43 = ints_set(a42, 43, 65) in
  let a44 = ints_set(a43, 44, 84) in
  ints_set(a44, 45, 33);

// test 40: neg_trunc_blob_h1 (len=20, exp=0)
fn ld_40(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  ints_set(a18, 19, 82);

// test 41: neg_trunc_blob_d1 (len=39, exp=0)
fn ld_41(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  ints_set(a37, 38, 84);

// test 42: neg_trailing_1byte (len=41, exp=0)
fn ld_42(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  let a39 = ints_set(a38, 39, 33) in
  ints_set(a39, 40, 0);

// test 43: neg_trailing_4bytes (len=44, exp=0)
fn ld_43(s:ints) -> ints =
  let a0 = ints_set(s, 0, 0) in
  let a1 = ints_set(a0, 1, 0) in
  let a2 = ints_set(a1, 2, 0) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 9) in
  let a6 = ints_set(a5, 6, 79) in
  let a7 = ints_set(a6, 7, 83) in
  let a8 = ints_set(a7, 8, 77) in
  let a9 = ints_set(a8, 9, 72) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 24) in
  let a16 = ints_set(a15, 16, 4) in
  let a17 = ints_set(a16, 17, 72) in
  let a18 = ints_set(a17, 18, 68) in
  let a19 = ints_set(a18, 19, 82) in
  let a20 = ints_set(a19, 20, 33) in
  let a21 = ints_set(a20, 21, 0) in
  let a22 = ints_set(a21, 22, 0) in
  let a23 = ints_set(a22, 23, 0) in
  let a24 = ints_set(a23, 24, 11) in
  let a25 = ints_set(a24, 25, 10) in
  let a26 = ints_set(a25, 26, 7) in
  let a27 = ints_set(a26, 27, 79) in
  let a28 = ints_set(a27, 28, 83) in
  let a29 = ints_set(a28, 29, 77) in
  let a30 = ints_set(a29, 30, 68) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 116) in
  let a33 = ints_set(a32, 33, 97) in
  let a34 = ints_set(a33, 34, 24) in
  let a35 = ints_set(a34, 35, 4) in
  let a36 = ints_set(a35, 36, 68) in
  let a37 = ints_set(a36, 37, 65) in
  let a38 = ints_set(a37, 38, 84) in
  let a39 = ints_set(a38, 39, 33) in
  let a40 = ints_set(a39, 40, 74) in
  let a41 = ints_set(a40, 41, 85) in
  let a42 = ints_set(a41, 42, 78) in
  ints_set(a42, 43, 75);

fn run_all(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 44), 7938, 0), 7939, 0), 7940, 0) in
  let s1 = ints_set(ints_set(s0, 7941, 1), 7942, 1330859344) in
  let t0 = rec_test(ld_0(s1), 0, 1, 40) in
  let t1 = rec_test(ld_1(t0), 1, 1, 71) in
  let t2 = rec_test(ld_2(t1), 2, 1, 50) in
  let t3 = rec_test(ld_3(t2), 3, 1, 36) in
  let t4 = rec_test(ld_4(t3), 4, 1, 165) in
  let t5 = rec_test(ld_5(t4), 5, 1, 46) in
  let t6 = rec_test(ld_6(t5), 6, 1, 71) in
  let t7 = rec_test(ld_7(t6), 7, 1, 76) in
  let t8 = rec_test(ld_8(t7), 8, 1, 40) in
  let t9 = rec_test(ld_9(t8), 9, 1, 40) in
  let t10 = rec_test(ld_10(t9), 10, 1, 40) in
  let t11 = rec_test(ld_11(t10), 11, 1, 97) in
  let t12 = rec_test(ld_12(t11), 12, 1, 41) in
  let t13 = rec_test(ld_13(t12), 13, 1, 237) in
  let t14 = rec_test(ld_14(t13), 14, 0, 0) in
  let t15 = rec_test(ld_15(t14), 15, 0, 1) in
  let t16 = rec_test(ld_16(t15), 16, 0, 3) in
  let t17 = rec_test(ld_17(t16), 17, 0, 23) in
  let t18 = rec_test(ld_18(t17), 18, 0, 21) in
  let t19 = rec_test(ld_19(t18), 19, 0, 8) in
  let t20 = rec_test(ld_20(t19), 20, 0, 8) in
  let t21 = rec_test(ld_21(t20), 21, 0, 11) in
  let t22 = rec_test(ld_22(t21), 22, 0, 19) in
  let t23 = rec_test(ld_23(t22), 23, 0, 50) in
  let t24 = rec_test(ld_24(t23), 24, 0, 21) in
  let t25 = rec_test(ld_25(t24), 25, 0, 52) in
  let t26 = rec_test(ld_26(t25), 26, 0, 40) in
  let t27 = rec_test(ld_27(t26), 27, 0, 34) in
  let t28 = rec_test(ld_28(t27), 28, 0, 40) in
  let t29 = rec_test(ld_29(t28), 29, 0, 19) in
  let t30 = rec_test(ld_30(t29), 30, 0, 29) in
  let t31 = rec_test(ld_31(t30), 31, 0, 38) in
  let t32 = rec_test(ld_32(t31), 32, 0, 36) in
  let t33 = rec_test(ld_33(t32), 33, 0, 43) in
  let t34 = rec_test(ld_34(t33), 34, 0, 44) in
  let t35 = rec_test(ld_35(t34), 35, 0, 51) in
  let t36 = rec_test(ld_36(t35), 36, 0, 42) in
  let t37 = rec_test(ld_37(t36), 37, 0, 42) in
  let t38 = rec_test(ld_38(t37), 38, 0, 31) in
  let t39 = rec_test(ld_39(t38), 39, 0, 46) in
  let t40 = rec_test(ld_40(t39), 40, 0, 20) in
  let t41 = rec_test(ld_41(t40), 41, 0, 39) in
  let t42 = rec_test(ld_42(t41), 42, 0, 41) in
  let t43 = rec_test(ld_43(t42), 43, 0, 44) in
  let ok = (ints_get(t43, 7938, 0) == 44) ? 1 : 0 in
  ints_set(t43, 7943, ok);

fn main(s:ints) -> ints = run_all(s);
