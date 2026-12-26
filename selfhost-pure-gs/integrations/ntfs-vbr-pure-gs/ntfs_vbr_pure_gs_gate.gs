// NTFS Volume Boot Record (VBR / BPB) strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "NTFS" = 1314145875

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// ---- State slots (s[3000..3012]) ----
// 3000 = err
// 3002 = val (bytes_per_sector on success)
// 3003 = tot_sec
// 3004 = tot_clus
// 3005 = mft_lcn
// 3006 = mftmirr_lcn
// 3007 = spc_eff (effective sectors per cluster)
// s[3101..3144]: selftest PASS(1)/FAIL(0) flags

fn set_err(s:ints, e:int) -> ints = r(s, 3000) != 0 ? s : w(s, 3000, e);

fn u16le(s:ints, off:int) -> int =
  r(s, 2064 + off) + r(s, 2064 + off + 1) * 256;

fn u32le_safe(s:ints, off:int) -> int =
  r(s, 2064 + off) +
  r(s, 2064 + off + 1) * 256 +
  r(s, 2064 + off + 2) * 65536 +
  r(s, 2064 + off + 3) * 16777216;

fn is_bps(v:int) -> int = (v == 512 || v == 1024 || v == 2048 || v == 4096) ? 1 : 0;

fn is_pow2_spc(v:int) -> int =
  (v == 1 || v == 2 || v == 4 || v == 8 || v == 16 || v == 32 || v == 64 || v == 128) ? 1 : 0;

// Signed byte negative shift 2^(256-v) bytes: valid shifts 9..15 (v=241..247)
fn neg_shift_bytes(v:int) -> int =
  v == 247 ? 512 :
  v == 246 ? 1024 :
  v == 245 ? 2048 :
  v == 244 ? 4096 :
  v == 243 ? 8192 :
  v == 242 ? 16384 :
  v == 241 ? 32768 : 0;

fn is_valid_rec_size(v:int) -> int =
  ((v >= 1 && v <= 127) || (v >= 241 && v <= 247)) ? 1 : 0;

fn is_ntfs_oem(s:ints) -> int =
  (r(s, 2064 + 3) == 78 && r(s, 2064 + 4) == 84 && r(s, 2064 + 5) == 70 &&
   r(s, 2064 + 6) == 83 && r(s, 2064 + 7) == 32 && r(s, 2064 + 8) == 32 &&
   r(s, 2064 + 9) == 32 && r(s, 2064 + 10) == 32) ? 1 : 0;

fn u64_in_30bit(s:ints, off:int) -> int =
  (r(s, 2064 + off + 4) == 0 && r(s, 2064 + off + 5) == 0 &&
   r(s, 2064 + off + 6) == 0 && r(s, 2064 + off + 7) == 0 &&
   r(s, 2064 + off + 3) < 64) ? 1 : 0;

fn check_ntfs(s:ints, n:int) -> ints =
  n != 512 ? set_err(s, 2) :
  __c1_sig(s);

fn __c1_sig(s:ints) -> ints =
  (r(s, 2064 + 510) != 85 || r(s, 2064 + 511) != 170) ? set_err(s, 3) :
  __c2_jmp(s, r(s, 2064), r(s, 2064 + 2));

fn __c2_jmp(s:ints, j0:int, j2:int) -> ints =
  ((j0 == 235 && j2 == 144) || j0 == 233) ? __c3_oem(s) :
  set_err(s, 4);

fn __c3_oem(s:ints) -> ints =
  is_ntfs_oem(s) == 0 ? set_err(s, 5) :
  __c4_bps(s, u16le(s, 11));

fn __c4_bps(s:ints, bps:int) -> ints =
  is_bps(bps) == 0 ? set_err(s, 6) :
  __c5_spc(w(s, 3002, bps), bps, r(s, 2064 + 13));

fn __c5_spc(s:ints, bps:int, spc:int) -> ints =
  is_pow2_spc(spc) == 1 ? __c6_fixed(w(s, 3007, spc)) :
  __c5_neg_spc(s, bps, neg_shift_bytes(spc));

fn __c5_neg_spc(s:ints, bps:int, cbytes:int) -> ints =
  (cbytes == 0 || cbytes < bps) ? set_err(s, 7) :
  __c6_fixed(w(s, 3007, cbytes / bps));

fn __c6_fixed(s:ints) -> ints =
  u16le(s, 14) != 0 ? set_err(s, 8) :
  r(s, 2064 + 16) != 0 ? set_err(s, 9) :
  u16le(s, 17) != 0 ? set_err(s, 10) :
  u16le(s, 19) != 0 ? set_err(s, 11) :
  r(s, 2064 + 21) != 248 ? set_err(s, 12) :
  u16le(s, 22) != 0 ? set_err(s, 13) :
  __c7_tot(s);

fn __c7_tot(s:ints) -> ints =
  u64_in_30bit(s, 40) == 0 ? set_err(s, 14) :
  __c7_tot_v(s, u32le_safe(s, 40));

fn __c7_tot_v(s:ints, tot:int) -> ints =
  tot <= 0 ? set_err(s, 15) :
  __c8_clus(w(s, 3003, tot), tot / r(s, 3007));

fn __c8_clus(s:ints, tclus:int) -> ints =
  tclus <= 1 ? set_err(s, 15) :
  __c9_mft(w(s, 3004, tclus), tclus);

fn __c9_mft(s:ints, tclus:int) -> ints =
  u64_in_30bit(s, 48) == 0 ? set_err(s, 16) :
  __c9_mft_v(s, u32le_safe(s, 48), tclus);

fn __c9_mft_v(s:ints, mft:int, tclus:int) -> ints =
  (mft <= 0 || mft >= tclus) ? set_err(s, 16) :
  __c10_mirr(w(s, 3005, mft), tclus);

fn __c10_mirr(s:ints, tclus:int) -> ints =
  u64_in_30bit(s, 56) == 0 ? set_err(s, 17) :
  __c10_mirr_v(s, u32le_safe(s, 56), tclus);

fn __c10_mirr_v(s:ints, mirr:int, tclus:int) -> ints =
  (mirr <= 0 || mirr >= tclus) ? set_err(s, 17) :
  mirr == r(s, 3005) ? set_err(s, 18) :
  __c11_sizes(w(s, 3006, mirr));

fn __c11_sizes(s:ints) -> ints =
  is_valid_rec_size(r(s, 2064 + 64)) == 0 ? set_err(s, 19) :
  is_valid_rec_size(r(s, 2064 + 68)) == 0 ? set_err(s, 20) :
  s;

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(s, 3000, 0), 3002, 0), 3003, 0), 3004, 0), 3005, 0), 3006, 0);

fn eval_op(s:ints, op:int, n:int) -> ints =
  op == 1 ? check_ntfs(reset_st(s), n) : set_err(reset_st(s), 1);

fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1314145875), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Valid 512-byte NTFS VBR fixture builder ----
fn z_step(s:ints, i:int) -> ints = w(s, 2064 + i, 0);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, 2064 + p, a), 2064 + p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s, p, a, b), 2064 + p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s, p, a, b, c), 2064 + p + 3, d);

fn mk_vbr(s:ints) -> ints =
  // jmp=EB 52 90, OEM="NTFS    ", bps=512, spc=8, media=0xF8,
  // total_sectors=262144 (0x00040000), MFT=4, MFTMirr=2,
  // c_per_frs=0xF6 (-10 -> 1024 B), c_per_idx=0xF4 (-12 -> 4096 B), sig=55 AA
  __mk_tail(__mk_mid(__mk_hdr(iterate(z_step, 512, s))));

fn __mk_hdr(s:ints) -> ints =
  w4(w4(w3(s, 0, 235, 82, 144), 3, 78, 84, 70, 83), 7, 32, 32, 32, 32);

fn __mk_mid(s:ints) -> ints =
  w(w(w2(s, 11, 0, 2), 2064 + 13, 8), 2064 + 21, 248);

fn __mk_tail(s:ints) -> ints =
  w2(w(w(w4(w4(w4(s, 40, 0, 0, 4, 0), 48, 4, 0, 0, 0), 56, 2, 0, 0, 0), 2064 + 64, 246), 2064 + 68, 244), 510, 85, 170);

fn rec(s:ints, idx:int, n:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, 1, n), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 44 checks
fn t01(s:ints) -> ints = rec(mk_vbr(s), 1, 512, 0, 512);
fn t02(s:ints) -> ints = rec(w3(mk_vbr(s), 0, 233, 10, 0), 2, 512, 0, 512); // E9 jmp
fn t03(s:ints) -> ints = rec(w2(mk_vbr(s), 11, 0, 4), 3, 512, 0, 1024);
fn t04(s:ints) -> ints = rec(w2(mk_vbr(s), 11, 0, 8), 4, 512, 0, 2048);
fn t05(s:ints) -> ints = rec(w2(mk_vbr(s), 11, 0, 16), 5, 512, 0, 4096);
fn t06(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 13, 1), 6, 512, 0, 512);
fn t07(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 13, 128), 7, 512, 0, 512);
fn t08(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 13, 244), 8, 512, 0, 512); // neg shift -12 (4096 B)
fn t09(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 64, 1), 9, 512, 0, 512); // pos FRS=1
fn t10(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 64, 127), 10, 512, 0, 512); // pos FRS=127
fn t11(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 68, 1), 11, 512, 0, 512); // pos IDX=1
fn t12(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 68, 241), 12, 512, 0, 512); // neg IDX=-15 (32768 B)

fn t13(s:ints) -> ints = rec(mk_vbr(s), 13, 511, 2, -1); // len < 512
fn t14(s:ints) -> ints = rec(mk_vbr(s), 14, 513, 2, -1); // len > 512
fn t15(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 510, 0), 15, 512, 3, -1); // bad sig 55
fn t16(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 511, 0), 16, 512, 3, -1); // bad sig AA
fn t17(s:ints) -> ints = rec(w(mk_vbr(s), 2064, 144), 17, 512, 4, -1); // bad jmp
fn t18(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 2, 0), 18, 512, 4, -1); // EB without 0x90
fn t19(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 3, 77), 19, 512, 5, -1); // OEM "MTFS"
fn t20(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 10, 0), 20, 512, 5, -1); // OEM trailing NUL
fn t21(s:ints) -> ints = rec(w2(mk_vbr(s), 11, 0, 1), 21, 512, 6, -1); // bps=256
fn t22(s:ints) -> ints = rec(w2(mk_vbr(s), 11, 0, 32), 22, 512, 6, -1); // bps=8192
fn t23(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 13, 0), 23, 512, 7, -1); // spc=0
fn t24(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 13, 3), 24, 512, 7, -1); // spc=3 not pow2
fn t25(s:ints) -> ints = rec(w(w2(mk_vbr(s), 11, 0, 8), 2064 + 13, 246), 25, 512, 7, -1); // neg spc 1024 < bps 2048
fn t26(s:ints) -> ints = rec(w2(mk_vbr(s), 14, 1, 0), 26, 512, 8, -1); // rsvd != 0
fn t27(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 16, 2), 27, 512, 9, -1); // num_fats != 0
fn t28(s:ints) -> ints = rec(w2(mk_vbr(s), 17, 16, 0), 28, 512, 10, -1); // root_ent != 0
fn t29(s:ints) -> ints = rec(w2(mk_vbr(s), 19, 1, 0), 29, 512, 11, -1); // tot16 != 0
fn t30(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 21, 240), 30, 512, 12, -1); // media 0xF0 != 0xF8
fn t31(s:ints) -> ints = rec(w2(mk_vbr(s), 22, 1, 0), 31, 512, 13, -1); // fat16 != 0
fn t32(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 44, 1), 32, 512, 14, -1); // total_sectors high dword != 0
fn t33(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 43, 64), 33, 512, 14, -1); // total_sectors anti-DoS cap
fn t34(s:ints) -> ints = rec(w4(mk_vbr(s), 40, 0, 0, 0, 0), 34, 512, 15, -1); // total_sectors == 0
fn t35(s:ints) -> ints = rec(w4(mk_vbr(s), 48, 0, 0, 0, 0), 35, 512, 16, -1); // MFT LCN == 0
fn t36(s:ints) -> ints = rec(w4(mk_vbr(s), 48, 0, 0, 4, 0), 36, 512, 16, -1); // MFT LCN >= tot_clus
fn t37(s:ints) -> ints = rec(w4(mk_vbr(s), 56, 0, 0, 0, 0), 37, 512, 17, -1); // MFTMirr LCN == 0
fn t38(s:ints) -> ints = rec(w4(mk_vbr(s), 56, 0, 0, 4, 0), 38, 512, 17, -1); // MFTMirr >= tot_clus
fn t39(s:ints) -> ints = rec(w4(mk_vbr(s), 56, 4, 0, 0, 0), 39, 512, 18, -1); // MFT == MFTMirr
fn t40(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 64, 0), 40, 512, 19, -1); // FRS == 0
fn t41(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 64, 248), 41, 512, 19, -1); // FRS == -8 (256 B invalid)
fn t42(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 64, 128), 42, 512, 19, -1); // FRS == -128 invalid
fn t43(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 68, 0), 43, 512, 20, -1); // IDX == 0
fn t44(s:ints) -> ints = rec(w(mk_vbr(s), 2064 + 68, 240), 44, 512, 20, -1); // IDX == -16 (64KB out of range)

fn run_a(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))));
fn run_b(s:ints) -> ints = t30(t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s)))))))))))))));
fn run_c(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints = w(s, 3099, r(s, 3099) + r(s, 3101 + i));

fn run_selftest(s:ints) -> ints =
  __st_done(iterate(sum_step, 44, w(run_c(run_b(run_a(s))), 3099, 0)));

fn __st_done(s:ints) -> ints =
  wr_out(s, r(s, 3099) == 44 ? 1 : 0, r(s, 3099) == 44 ? 0 : 1, 0, r(s, 3099), 44);

fn __eval_done(s:ints) -> ints =
  wr_out(s, r(s, 3000) == 0 ? 1 : 0, r(s, 3000), r(s, 3002), 0, 0);

fn main(s:ints) -> ints =
  r(s, 2048) != 1314145875 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050)));
