// FAT32 Boot Sector / BPB strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "FAT3" = 1178686515

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// ---- State slots (s[3000..3015]) ----
// 3000 = err
// 3002 = val (bytes_per_sector on success)
// 3003 = rsvd
// 3004 = num_fats
// 3005 = fat_sz32
// 3006 = tot32
// 3007 = sec_per_clus
// 3008 = clusters
// 3009 = fs_info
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
fn is_spc(v:int) -> int =
  (v == 1 || v == 2 || v == 4 || v == 8 || v == 16 || v == 32 || v == 64 || v == 128) ? 1 : 0;
fn is_media(v:int) -> int = (v == 240 || (v >= 248 && v <= 255)) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Check BS_VolLab (71..81, 11 bytes printable ASCII)
fn vol_step(s:ints, i:int) -> ints =
  r(s, 3000) != 0 ? s :
  is_print(r(s, 2064 + 71 + i)) == 0 ? set_err(s, 21) : s;

fn check_vol(s:ints) -> ints =
  r(s, 3000) != 0 ? s : iterate(vol_step, 11, s);

// Check BS_FilSysType == "FAT32   " (82..89)
fn is_fat32_str(s:ints) -> int =
  (r(s, 2064 + 82) == 70 && r(s, 2064 + 83) == 65 && r(s, 2064 + 84) == 84 &&
   r(s, 2064 + 85) == 51 && r(s, 2064 + 86) == 50 && r(s, 2064 + 87) == 32 &&
   r(s, 2064 + 88) == 32 && r(s, 2064 + 89) == 32) ? 1 : 0;

fn check_ext_flags(s:ints, nfats:int) -> ints =
  __cef_b(s, r(s, 2064 + 40), r(s, 2064 + 41), nfats);

fn __cef_b(s:ints, b0:int, b1:int, nfats:int) -> ints =
  b1 != 0 ? set_err(s, 15) :
  b0 >= 128 ? (((b0 % 16) < nfats && ((b0 / 16) % 8) == 0) ? s : set_err(s, 15)) :
  b0 != 0 ? set_err(s, 15) : s;

fn check_root_clus(s:ints, clusters:int) -> ints =
  r(s, 2064 + 47) != 0 ? set_err(s, 17) :
  __crc_val(s, u32le_safe(s, 44), clusters);

fn __crc_val(s:ints, rc:int, clusters:int) -> ints =
  (rc < 2 || rc >= 2 + clusters) ? set_err(s, 17) : s;

fn check_geom(s:ints, rsvd:int, nfats:int, fsz:int, tot32:int, spc:int) -> ints =
  __cg_data(s, rsvd + nfats * fsz, tot32, spc);

fn __cg_data(s:ints, dstart:int, tot32:int, spc:int) -> ints =
  tot32 <= dstart ? set_err(s, 14) :
  w(s, 3008, (tot32 - dstart) / spc);

fn check_fat32(s:ints, n:int) -> ints =
  n != 512 ? set_err(s, 24) :
  __c1_sig(s);

fn __c1_sig(s:ints) -> ints =
  (r(s, 2064 + 510) != 85 || r(s, 2064 + 511) != 170) ? set_err(s, 23) :
  __c2_jmp(s, r(s, 2064), r(s, 2064 + 2));

fn __c2_jmp(s:ints, j0:int, j2:int) -> ints =
  ((j0 == 235 && j2 == 144) || j0 == 233) ? __c3_bps(s, u16le(s, 11)) :
  set_err(s, 2);

fn __c3_bps(s:ints, bps:int) -> ints =
  is_bps(bps) == 0 ? set_err(s, 3) :
  __c4_spc(w(s, 3002, bps), r(s, 2064 + 13));

fn __c4_spc(s:ints, spc:int) -> ints =
  is_spc(spc) == 0 ? set_err(s, 4) :
  __c5_rsvd(w(s, 3007, spc), u16le(s, 14));

fn __c5_rsvd(s:ints, rsvd:int) -> ints =
  rsvd < 1 ? set_err(s, 5) :
  __c6_nfats(w(s, 3003, rsvd), r(s, 2064 + 16));

fn __c6_nfats(s:ints, nfats:int) -> ints =
  (nfats != 1 && nfats != 2) ? set_err(s, 6) :
  __c7_fixed(w(s, 3004, nfats));

fn __c7_fixed(s:ints) -> ints =
  u16le(s, 17) != 0 ? set_err(s, 7) :
  u16le(s, 19) != 0 ? set_err(s, 8) :
  is_media(r(s, 2064 + 21)) == 0 ? set_err(s, 9) :
  u16le(s, 22) != 0 ? set_err(s, 10) :
  __c8_tot(s);

fn __c8_tot(s:ints) -> ints =
  r(s, 2064 + 35) >= 64 ? set_err(s, 11) :
  __c8_tot_v(s, u32le_safe(s, 32));

fn __c8_tot_v(s:ints, tot32:int) -> ints =
  tot32 <= 0 ? set_err(s, 12) :
  __c9_fsz(w(s, 3006, tot32));

fn __c9_fsz(s:ints) -> ints =
  (r(s, 2064 + 39) != 0 || r(s, 2064 + 38) >= 64) ? set_err(s, 13) :
  __c9_fsz_v(s, u32le_safe(s, 36));

fn __c9_fsz_v(s:ints, fsz:int) -> ints =
  fsz <= 0 ? set_err(s, 13) :
  __c10_geom(check_geom(w(s, 3005, fsz), r(s, 3003), r(s, 3004), fsz, r(s, 3006), r(s, 3007)));

fn __c10_geom(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __c11_ext(check_ext_flags(s, r(s, 3004)));

fn __c11_ext(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  u16le(s, 42) != 0 ? set_err(s, 16) :
  __c12_root(check_root_clus(s, r(s, 3008)));

fn __c12_root(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __c13_info(s, u16le(s, 48), u16le(s, 50), r(s, 3003));

fn __c13_info(s:ints, fsi:int, bk:int, rsvd:int) -> ints =
  (fsi == 0 || fsi >= rsvd) ? set_err(s, 18) :
  (bk == 0 || bk >= rsvd || bk == fsi) ? set_err(s, 19) :
  __c14_ebr(s);

fn __c14_ebr(s:ints) -> ints =
  (r(s, 2064 + 66) != 41 && r(s, 2064 + 66) != 40) ? set_err(s, 20) :
  __c15_vol(check_vol(s));

fn __c15_vol(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  is_fat32_str(s) == 0 ? set_err(s, 22) : s;

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 3000, 0), 3002, 0), 3003, 0), 3004, 0), 3005, 0), 3006, 0), 3008, 0);

fn eval_op(s:ints, op:int, n:int) -> ints =
  op == 1 ? check_fat32(reset_st(s), n) : set_err(reset_st(s), 1);

fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1178686515), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Valid 512-byte FAT32 BPB fixture builder ----
fn z_step(s:ints, i:int) -> ints = w(s, 2064 + i, 0);
fn sp_vol_step(s:ints, i:int) -> ints = w(s, 2064 + 71 + i, 32);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, 2064 + p, a), 2064 + p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s, p, a, b), 2064 + p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s, p, a, b, c), 2064 + p + 3, d);

fn mk_bpb(s:ints) -> ints =
  // 512 zeroed bytes, then standard FAT32 BPB:
  // jmp=EB 58 90, bps=512, spc=8, rsvd=32, nfats=2, media=0xF8,
  // tot32=262144 (0x00040000), fat_sz32=256 (0x00000100),
  // ext_flags=0, fs_ver=0, root_clus=2, fs_info=1, bk=6,
  // boot_sig=0x29, vol_label="NO NAME    ", fs_type="FAT32   ", sig=55 AA
  __mk_bpb_tail(__mk_bpb_mid(__mk_bpb_hdr(iterate(z_step, 512, s))));

fn __mk_bpb_hdr(s:ints) -> ints =
  w(w(w2(w2(w3(s, 0, 235, 88, 144), 11, 0, 2), 14, 32, 0), 2064 + 13, 8), 2064 + 16, 2);

fn __mk_bpb_mid(s:ints) -> ints =
  w4(w4(w4(w(s, 2064 + 21, 248), 32, 0, 0, 4, 0), 36, 0, 1, 0, 0), 44, 2, 0, 0, 0);

fn __mk_bpb_tail(s:ints) -> ints =
  w2(w4(w4(iterate(sp_vol_step, 11, w(w2(w2(s, 48, 1, 0), 50, 6, 0), 2064 + 66, 41)), 82, 70, 65, 84, 51), 86, 50, 32, 32, 32), 510, 85, 170);

fn rec(s:ints, idx:int, n:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, 1, n), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 44 checks
fn t01(s:ints) -> ints = rec(mk_bpb(s), 1, 512, 0, 512);
fn t02(s:ints) -> ints = rec(w3(mk_bpb(s), 0, 233, 10, 0), 2, 512, 0, 512); // E9 jmp
fn t03(s:ints) -> ints = rec(w2(mk_bpb(s), 11, 0, 4), 3, 512, 0, 1024);
fn t04(s:ints) -> ints = rec(w2(mk_bpb(s), 11, 0, 8), 4, 512, 0, 2048);
fn t05(s:ints) -> ints = rec(w2(mk_bpb(s), 11, 0, 16), 5, 512, 0, 4096);
fn t06(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 13, 1), 6, 512, 0, 512);
fn t07(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 13, 128), 7, 512, 0, 512);
fn t08(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 16, 1), 8, 512, 0, 512); // num_fats=1
fn t09(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 21, 240), 9, 512, 0, 512); // media=0xF0
fn t10(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 21, 255), 10, 512, 0, 512); // media=0xFF
fn t11(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 40, 129), 11, 512, 0, 512); // ext_flags active FAT=1, nfats=2
fn t12(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 66, 40), 12, 512, 0, 512); // boot_sig=0x28

fn t13(s:ints) -> ints = rec(mk_bpb(s), 13, 511, 24, -1); // len < 512
fn t14(s:ints) -> ints = rec(mk_bpb(s), 14, 513, 24, -1); // len > 512
fn t15(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 510, 0), 15, 512, 23, -1); // bad sig 55
fn t16(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 511, 0), 16, 512, 23, -1); // bad sig AA
fn t17(s:ints) -> ints = rec(w(mk_bpb(s), 2064, 144), 17, 512, 2, -1); // bad jmp opcode
fn t18(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 2, 0), 18, 512, 2, -1); // EB without 0x90
fn t19(s:ints) -> ints = rec(w2(mk_bpb(s), 11, 0, 1), 19, 512, 3, -1); // bps=256
fn t20(s:ints) -> ints = rec(w2(mk_bpb(s), 11, 0, 32), 20, 512, 3, -1); // bps=8192
fn t21(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 13, 0), 21, 512, 4, -1); // spc=0
fn t22(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 13, 3), 22, 512, 4, -1); // spc=3 not pow2
fn t23(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 13, 255), 23, 512, 4, -1); // spc=255
fn t24(s:ints) -> ints = rec(w2(mk_bpb(s), 14, 0, 0), 24, 512, 5, -1); // rsvd=0
fn t25(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 16, 0), 25, 512, 6, -1); // nfats=0
fn t26(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 16, 3), 26, 512, 6, -1); // nfats=3
fn t27(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 17, 1), 27, 512, 7, -1); // root_ent_cnt!=0
fn t28(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 19, 1), 28, 512, 8, -1); // tot16!=0
fn t29(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 21, 241), 29, 512, 9, -1); // media=0xF1
fn t30(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 22, 1), 30, 512, 10, -1); // fat16!=0
fn t31(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 35, 64), 31, 512, 11, -1); // tot32 anti-DoS cap
fn t32(s:ints) -> ints = rec(w4(mk_bpb(s), 32, 0, 0, 0, 0), 32, 512, 12, -1); // tot32=0
fn t33(s:ints) -> ints = rec(w4(mk_bpb(s), 36, 0, 0, 0, 0), 33, 512, 13, -1); // fat_sz32=0
fn t34(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 39, 1), 34, 512, 13, -1); // fat_sz32 overflow guard
fn t35(s:ints) -> ints = rec(w4(mk_bpb(s), 32, 10, 0, 0, 0), 35, 512, 14, -1); // tot32 <= data_start
fn t36(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 40, 130), 36, 512, 15, -1); // ext_flags active FAT=2 >= nfats
fn t37(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 41, 1), 37, 512, 15, -1); // ext_flags reserved bits
fn t38(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 42, 1), 38, 512, 16, -1); // fs_ver != 0
fn t39(s:ints) -> ints = rec(w4(mk_bpb(s), 44, 1, 0, 0, 0), 39, 512, 17, -1); // root_clus=1 < 2
fn t40(s:ints) -> ints = rec(w2(mk_bpb(s), 48, 32, 0), 40, 512, 18, -1); // fs_info >= rsvd
fn t41(s:ints) -> ints = rec(w2(mk_bpb(s), 50, 0, 0), 41, 512, 19, -1); // backup_boot=0
fn t42(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 66, 0), 42, 512, 20, -1); // bad boot_sig
fn t43(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 71, 0), 43, 512, 21, -1); // NUL in vol_label
fn t44(s:ints) -> ints = rec(w(mk_bpb(s), 2064 + 85, 49), 44, 512, 22, -1); // "FAT12   "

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
  r(s, 2048) != 1178686515 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050)));
