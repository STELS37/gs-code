// GS-CODE-PURE-GS-GPT-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for GUID Partition Table (GPT) Header & Partition Entry Array.

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn rd_le32(s:ints, off:int) -> int =
  let b0 = g(s, 16 + off) & 255 in
  let b1 = g(s, 16 + off + 1) & 255 in
  let b2 = g(s, 16 + off + 2) & 255 in
  let b3 = g(s, 16 + off + 3) & 255 in
  b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216);

fn rd_u32_nonzero(s:ints, off:int) -> int =
  (g(s, 16 + off) & 255) != 0 ? 1 :
  (g(s, 16 + off + 1) & 255) != 0 ? 1 :
  (g(s, 16 + off + 2) & 255) != 0 ? 1 :
  (g(s, 16 + off + 3) & 255) != 0 ? 1 : 0;

fn check_sig(s:ints) -> int =
  (g(s, 16 + 0) & 255) == 69 &&
  (g(s, 16 + 1) & 255) == 70 &&
  (g(s, 16 + 2) & 255) == 73 &&
  (g(s, 16 + 3) & 255) == 32 &&
  (g(s, 16 + 4) & 255) == 80 &&
  (g(s, 16 + 5) & 255) == 65 &&
  (g(s, 16 + 6) & 255) == 82 &&
  (g(s, 16 + 7) & 255) == 84 ? 1 : 0;

fn check_rev(s:ints) -> int =
  (g(s, 16 + 8) & 255) == 0 &&
  (g(s, 16 + 9) & 255) == 0 &&
  (g(s, 16 + 10) & 255) == 1 &&
  (g(s, 16 + 11) & 255) == 0 ? 1 : 0;

fn check_disk_guid_nz(s:ints) -> int =
  rd_u32_nonzero(s, 56) != 0 ? 1 :
  rd_u32_nonzero(s, 60) != 0 ? 1 :
  rd_u32_nonzero(s, 64) != 0 ? 1 :
  rd_u32_nonzero(s, 68) != 0 ? 1 : 0;

fn check_hdr_hi32_zero(s:ints) -> int =
  rd_u32_nonzero(s, 28) != 0 ? 0 :
  rd_u32_nonzero(s, 36) != 0 ? 0 :
  rd_u32_nonzero(s, 44) != 0 ? 0 :
  rd_u32_nonzero(s, 52) != 0 ? 0 :
  rd_u32_nonzero(s, 76) != 0 ? 0 : 1;

fn is_valid_entry_sz(sz:int) -> int =
  sz == 128 ? 1 : sz == 256 ? 1 : sz == 512 ? 1 : 0;

fn hdr_err_p1(s:ints, hdr_len:int) -> int =
  hdr_len < 92 ? 1 :
  check_sig(s) == 0 ? 2 :
  check_rev(s) == 0 ? 3 :
  let hs = rd_le32(s, 12) in
  (hs < 92 || hs > 512 || hs > hdr_len) ? 4 :
  rd_u32_nonzero(s, 20) != 0 ? 5 :
  check_hdr_hi32_zero(s) == 0 ? 16 : 0;

fn hdr_err_p2(s:ints, hdr_mode:int, disk_total:int) -> int =
  let my_lba = rd_le32(s, 24) in
  let alt_lba = rd_le32(s, 32) in
  let last_lba = disk_total - 1 in
  disk_total < 6 ? 7 :
  (hdr_mode == 0 && (my_lba != 1 || alt_lba != last_lba)) ? 6 :
  (hdr_mode == 1 && (my_lba != last_lba || alt_lba != 1)) ? 6 :
  (hdr_mode != 0 && hdr_mode != 1) ? 6 :
  let first_u = rd_le32(s, 40) in
  let last_u = rd_le32(s, 48) in
  (first_u < 2 || last_u >= last_lba || first_u > last_u) ? 7 : 0;

fn hdr_err_p3(s:ints, hdr_mode:int, disk_total:int) -> int =
  let nent = rd_le32(s, 80) in
  let esz = rd_le32(s, 84) in
  let plba = rd_le32(s, 72) in
  let first_u = rd_le32(s, 40) in
  let last_u = rd_le32(s, 48) in
  let last_lba = disk_total - 1 in
  check_disk_guid_nz(s) == 0 ? 8 :
  is_valid_entry_sz(esz) == 0 ? 9 :
  (nent < 1 || nent > 128) ? 10 :
  let tbytes = nent * esz in
  let tsecs = (tbytes + 511) / 512 in
  let pend = plba + tsecs - 1 in
  (plba < 2 || pend >= last_lba) ? 11 :
  (hdr_mode == 0 && pend >= first_u) ? 11 :
  (hdr_mode == 1 && plba <= last_u) ? 11 : 0;

fn eval_hdr_err(s:ints, hdr_len:int, hdr_mode:int, disk_total:int) -> int =
  let e1 = hdr_err_p1(s, hdr_len) in
  e1 != 0 ? e1 :
  let e2 = hdr_err_p2(s, hdr_mode, disk_total) in
  e2 != 0 ? e2 :
  hdr_err_p3(s, hdr_mode, disk_total);

fn ent_is_active(s:ints, idx:int) -> int =
  let b = 256 + (idx * 24) in
  g(s, b + 0) != 0 ? 1 :
  g(s, b + 1) != 0 ? 1 :
  g(s, b + 2) != 0 ? 1 :
  g(s, b + 3) != 0 ? 1 : 0;

fn ent_uniq_nz(s:ints, idx:int) -> int =
  let b = 256 + (idx * 24) in
  g(s, b + 4) != 0 ? 1 :
  g(s, b + 5) != 0 ? 1 :
  g(s, b + 6) != 0 ? 1 :
  g(s, b + 7) != 0 ? 1 : 0;

fn ent_name_ok(s:ints, idx:int) -> int =
  let b = 256 + (idx * 24) in
  let nlen = g(s, b + 14) in
  (nlen < 1 || nlen > 36) ? 0 :
  (g(s, b + 15) != 0 && g(s, b + 15) != 32) ? 1 :
  (g(s, b + 16) != 0 && g(s, b + 16) != 32) ? 1 :
  (g(s, b + 17) != 0 && g(s, b + 17) != 32) ? 1 :
  (g(s, b + 18) != 0 && g(s, b + 18) != 32) ? 1 : 0;

fn __ov_step(s:ints, j:int, i:int, f1:int, l1:int) -> ints =
  j <= i ? s :
  ent_is_active(s, j) == 0 ? s :
  let b2 = 256 + (j * 24) in
  let f2 = g(s, b2 + 8) in
  let l2 = g(s, b2 + 10) in
  let ov = (f1 <= l2 && f2 <= l1 && g(s, 5) == 0) ? 15 : g(s, 5) in
  ints_set(s, 5, ov);

fn __ent_step_check(s:ints, i:int, prov:int, first_u:int, last_u:int, fl:int, fh:int, ll:int, lh:int) -> ints =
  ent_uniq_nz(s, i) == 0 ? ints_set(s, 5, 12) :
  (fh != 0 || lh != 0 || fl > ll || fl < first_u || ll > last_u) ? ints_set(s, 5, 13) :
  ent_name_ok(s, i) == 0 ? ints_set(s, 5, 14) :
  iterate(__ov_step, prov, s, i, fl, ll);

fn __ent_step_do(s:ints, i:int, prov:int, first_u:int, last_u:int) -> ints =
  let b = 256 + (i * 24) in
  let prev = g(s, 5) in
  let fl = g(s, b + 8) in
  let fh = g(s, b + 9) in
  let ll = g(s, b + 10) in
  let lh = g(s, b + 11) in
  let ac = g(s, 6) + 1 in
  prev != 0 ? ints_set(s, 6, ac) :
  __ent_step_check(ints_set(s, 6, ac), i, prov, first_u, last_u, fl, fh, ll, lh);

fn __ent_step(s:ints, i:int, prov:int, first_u:int, last_u:int) -> ints =
  i >= prov ? s :
  ent_is_active(s, i) == 0 ? s :
  __ent_step_do(s, i, prov, first_u, last_u);

fn __l_finish(s:ints, err:int, acnt:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1196446792),
          1, err == 0 ? 1 : 0),
        2, err),
      3, acnt),
    4, 0);

fn __l_fin_from_buf(s:ints) -> ints =
  let e = g(s, 5) in
  let ac = g(s, 6) in
  __l_finish(s, e, ac);

fn run_validate_args(s:ints, hdr_len:int, hdr_mode:int, disk_total:int, prov:int) -> ints =
  let herr = eval_hdr_err(s, hdr_len, hdr_mode, disk_total) in
  herr != 0 ? __l_finish(s, herr, 0) :
  (prov < 0 || prov > 16) ? __l_finish(s, 16, 0) :
  let fu = rd_le32(s, 40) in
  let lu = rd_le32(s, 48) in
  __l_fin_from_buf(iterate(__ent_step, prov, ints_set(ints_set(s, 5, 0), 6, 0), prov, fu, lu));

fn run_validate(s:ints) -> ints =
  let hm = g(s, 1) in
  let hl = g(s, 2) in
  let dt = g(s, 3) in
  let pv = g(s, 4) in
  run_validate_args(s, hl, hm, dt, pv);

fn wr_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, b0),
        16 + off + 1, b1),
      16 + off + 2, b2),
    16 + off + 3, b3);

fn __clr_step(s:ints, i:int) -> ints = ints_set(s, 16 + i, 0);
fn __clr_ent_step(s:ints, i:int) -> ints = ints_set(s, 256 + i, 0);

fn base_hdr_p1(s:ints) -> ints =
  wr_u32(
    wr_u32(
      wr_u32(
        wr_u32(
          wr_u32(
            iterate(__clr_ent_step, 96, iterate(__clr_step, 96, s)),
            0, 69, 70, 73, 32),
          4, 80, 65, 82, 84),
        8, 0, 0, 1, 0),
      12, 92, 0, 0, 0),
    20, 0, 0, 0, 0);

fn base_hdr(s:ints) -> ints =
  wr_u32(
    wr_u32(
      wr_u32(
        wr_u32(
          wr_u32(
            wr_u32(
              wr_u32(
                wr_u32(base_hdr_p1(s), 24, 1, 0, 0, 0),
                32, 255, 7, 0, 0),
              40, 34, 0, 0, 0),
            48, 222, 7, 0, 0),
          56, 17, 34, 51, 68),
        72, 2, 0, 0, 0),
      80, 128, 0, 0, 0),
    84, 128, 0, 0, 0);

fn base_backup(s:ints) -> ints =
  wr_u32(
    wr_u32(
      wr_u32(base_hdr(s), 24, 255, 7, 0, 0),
      32, 1, 0, 0, 0),
    72, 223, 7, 0, 0);

fn set_ent(s:ints, idx:int, act:int, uniq:int, fl:int, ll:int, nlen:int, c0:int) -> ints =
  let b = 256 + (idx * 24) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(s, b + 0, act),
                b + 4, uniq),
              b + 8, fl),
            b + 9, 0),
          b + 10, ll),
        b + 11, 0),
      b + 14, nlen),
    b + 15, c0);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  let s0 = rec_chk_val(run_validate_args(base_hdr(s), 512, 0, 2048, 0), 0, 1, 0, 0) in
  let s1 = rec_chk_val(run_validate_args(base_backup(s0), 512, 1, 2048, 0), 1, 1, 0, 0) in
  let s2 = rec_chk(run_validate_args(base_hdr(s1), 91, 0, 2048, 0), 2, 0, 1) in
  let s3 = rec_chk(run_validate_args(base_hdr(s2), 0, 0, 2048, 0), 3, 0, 1) in
  let s4 = rec_chk(run_validate_args(ints_set(base_hdr(s3), 16, 88), 512, 0, 2048, 0), 4, 0, 2) in
  rec_chk(run_validate_args(ints_set(base_hdr(s4), 16 + 7, 65), 512, 0, 2048, 0), 5, 0, 2);

fn st_b2(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_hdr(s), 8, 0, 0, 2, 0), 512, 0, 2048, 0), 6, 0, 3) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_hdr(s0), 8, 1, 0, 1, 0), 512, 0, 2048, 0), 7, 0, 3) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_hdr(s1), 12, 91, 0, 0, 0), 512, 0, 2048, 0), 8, 0, 4) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_hdr(s2), 12, 1, 2, 0, 0), 512, 0, 2048, 0), 9, 0, 4) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_hdr(s3), 12, 128, 0, 0, 0), 92, 0, 2048, 0), 10, 0, 4) in
  rec_chk(run_validate_args(wr_u32(base_hdr(s4), 12, 0, 2, 0, 0), 512, 0, 2048, 0), 11, 1, 0);

fn st_b3(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_hdr(s), 20, 1, 0, 0, 0), 512, 0, 2048, 0), 12, 0, 5) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_hdr(s0), 28, 1, 0, 0, 0), 512, 0, 2048, 0), 13, 0, 16) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_hdr(s1), 36, 1, 0, 0, 0), 512, 0, 2048, 0), 14, 0, 16) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_hdr(s2), 24, 2, 0, 0, 0), 512, 0, 2048, 0), 15, 0, 6) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_hdr(s3), 32, 200, 0, 0, 0), 512, 0, 2048, 0), 16, 0, 6) in
  rec_chk(run_validate_args(wr_u32(base_backup(s4), 24, 200, 0, 0, 0), 512, 1, 2048, 0), 17, 0, 6);

fn st_b4(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(base_hdr(s), 512, 2, 2048, 0), 18, 0, 6) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_hdr(s0), 40, 1, 0, 0, 0), 512, 0, 2048, 0), 19, 0, 7) in
  let s2 = rec_chk(run_validate_args(wr_u32(wr_u32(base_hdr(s1), 40, 100, 0, 0, 0), 48, 99, 0, 0, 0), 512, 0, 2048, 0), 20, 0, 7) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_hdr(s2), 48, 255, 7, 0, 0), 512, 0, 2048, 0), 21, 0, 7) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_hdr(s3), 56, 0, 0, 0, 0), 512, 0, 2048, 0), 22, 0, 8) in
  rec_chk(run_validate_args(wr_u32(base_hdr(s4), 84, 192, 0, 0, 0), 512, 0, 2048, 0), 23, 0, 9);

fn st_b5(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_hdr(s), 84, 64, 0, 0, 0), 512, 0, 2048, 0), 24, 0, 9) in
  let s1 = rec_chk(run_validate_args(wr_u32(wr_u32(base_hdr(s0), 80, 64, 0, 0, 0), 84, 0, 1, 0, 0), 512, 0, 2048, 0), 25, 1, 0) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_hdr(s1), 80, 0, 0, 0, 0), 512, 0, 2048, 0), 26, 0, 10) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_hdr(s2), 80, 129, 0, 0, 0), 512, 0, 2048, 0), 27, 0, 10) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_hdr(s3), 72, 3, 0, 0, 0), 512, 0, 2048, 0), 28, 0, 11) in
  rec_chk(run_validate_args(wr_u32(base_hdr(s4), 72, 1, 0, 0, 0), 512, 0, 2048, 0), 29, 0, 11);

fn st_b6(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_backup(s), 72, 222, 7, 0, 0), 512, 1, 2048, 0), 30, 0, 11) in
  let s1 = rec_chk_val(run_validate_args(set_ent(base_hdr(s0), 0, 1, 1, 34, 100, 3, 69), 512, 0, 2048, 1), 31, 1, 0, 1) in
  let s2 = rec_chk_val(run_validate_args(set_ent(set_ent(base_hdr(s1), 0, 1, 1, 34, 100, 3, 69), 1, 2, 2, 101, 200, 4, 82), 512, 0, 2048, 2), 32, 1, 0, 2) in
  let s3 = rec_chk_val(run_validate_args(set_ent(set_ent(base_hdr(s2), 0, 0, 0, 0, 0, 0, 0), 1, 2, 2, 101, 200, 4, 82), 512, 0, 2048, 2), 33, 1, 0, 1) in
  let s4 = rec_chk(run_validate_args(set_ent(base_hdr(s3), 0, 1, 0, 34, 100, 3, 69), 512, 0, 2048, 1), 34, 0, 12) in
  rec_chk(run_validate_args(set_ent(base_hdr(s4), 0, 1, 1, 33, 100, 3, 69), 512, 0, 2048, 1), 35, 0, 13);

fn st_b7(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(set_ent(base_hdr(s), 0, 1, 1, 34, 2015, 3, 69), 512, 0, 2048, 1), 36, 0, 13) in
  let s1 = rec_chk(run_validate_args(set_ent(base_hdr(s0), 0, 1, 1, 100, 99, 3, 69), 512, 0, 2048, 1), 37, 0, 13) in
  let s2 = rec_chk(run_validate_args(ints_set(set_ent(base_hdr(s1), 0, 1, 1, 34, 100, 3, 69), 256 + 9, 1), 512, 0, 2048, 1), 38, 0, 13) in
  let s3 = rec_chk(run_validate_args(set_ent(base_hdr(s2), 0, 1, 1, 34, 100, 0, 69), 512, 0, 2048, 1), 39, 0, 14) in
  let s4 = rec_chk(run_validate_args(set_ent(base_hdr(s3), 0, 1, 1, 34, 100, 2, 32), 512, 0, 2048, 1), 40, 0, 14) in
  rec_chk(run_validate_args(set_ent(set_ent(base_hdr(s4), 0, 1, 1, 34, 100, 3, 69), 1, 2, 2, 100, 200, 4, 82), 512, 0, 2048, 2), 41, 0, 15);

fn st_b8(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(set_ent(set_ent(base_hdr(s), 0, 1, 1, 34, 500, 3, 69), 1, 2, 2, 100, 200, 4, 82), 512, 0, 2048, 2), 42, 0, 15) in
  rec_chk(run_validate_args(base_hdr(s0), 512, 0, 2048, 17), 43, 0, 16);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1196446792),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
