// GS-CODE-PURE-GS-SCL-ZXSPECTRUM-DISK-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for ZX Spectrum TR-DOS (.scl "SINCLAIR") 9-byte header & 14-byte directory table.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1397313091="SINC"), [1]=OK, [2]=ERR, [3]=VAL(total_sectors), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1397313091), 1, ok), 2, err), 3, val);

fn __clr_buf(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn is_bad_name8(s:ints, base:int) -> int =
  let b0 = rd_b(s, base) in
  let b1 = rd_b(s, base + 1) in
  let b2 = rd_b(s, base + 2) in
  let b3 = rd_b(s, base + 3) in
  let b4 = rd_b(s, base + 4) in
  let b5 = rd_b(s, base + 5) in
  let b6 = rd_b(s, base + 6) in
  let b7 = rd_b(s, base + 7) in
  (b0 < 32 || b0 > 126 || b1 < 32 || b1 > 126 ||
   b2 < 32 || b2 > 126 || b3 < 32 || b3 > 126 ||
   b4 < 32 || b4 > 126 || b5 < 32 || b5 > 126 ||
   b6 < 32 || b6 > 126 || b7 < 32 || b7 > 126) ? 1 : 0;

fn is_ok_ext(e:int) -> int =
  (e == 66 || e == 67 || e == 68 || e == 35) ? 1 : 0;

// Scratch slots during walk:
//   [10]=total_sectors, [14]=walk_err
fn __scl_step(s:ints, i:int) -> ints =
  let cur_err = g(s, 14) in
  cur_err != 0 ? s :
  let base = 9 + (i * 14) in
  let ext = rd_b(s, base + 8) in
  let sec = rd_b(s, base + 13) in
  is_bad_name8(s, base) == 1 ? ints_set(s, 14, 5) :
  is_ok_ext(ext) == 0 ? ints_set(s, 14, 6) :
  sec == 0 ? ints_set(s, 14, 7) :
  ints_set(s, 10, g(s, 10) + sec);

fn __scl_fin(s:ints, nfiles:int, blen:int) -> ints =
  let werr = g(s, 14) in
  let tsec = g(s, 10) in
  let expected = 9 + (nfiles * 14) + (tsec * 256) + 4 in
  werr != 0 ? set_res(s, 0, werr, 0) :
  expected != blen ? set_res(s, 0, 8, 0) :
  set_res(s, 1, 0, tsec);

fn verify_scl_walk(s:ints, nfiles:int, blen:int) -> ints =
  __scl_fin(iterate(__scl_step, nfiles, ints_set(ints_set(s, 10, 0), 14, 0)), nfiles, blen);

fn verify_scl(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 83 && rd_b(s, 1) == 73 && rd_b(s, 2) == 78 && rd_b(s, 3) == 67 &&
                  rd_b(s, 4) == 76 && rd_b(s, 5) == 65 && rd_b(s, 6) == 73 && rd_b(s, 7) == 82) ? 1 : 0 in
  let nfiles = rd_b(s, 8) in
  let pre_err = blen < 9 ? 1 :
                magic_ok == 0 ? 2 :
                (nfiles < 1 || nfiles > 128) ? 3 :
                (9 + (nfiles * 14) + 4 > blen) ? 4 : 0 in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_scl_walk(s, nfiles, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 283)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 99), 74, 111), 75, 100), 76, 101), 77, 102), 78, 105), 79, 108), 80, 101), 81, 67), 82, 0), 83, 128), 84, 0), 85, 2), 86, 2), 1, 539)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 100), 74, 97), 75, 116), 76, 97), 77, 49), 78, 50), 79, 51), 80, 52), 81, 68), 82, 0), 83, 0), 84, 0), 85, 3), 86, 3), 1, 795)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 115), 74, 101), 75, 113), 76, 35), 77, 102), 78, 105), 79, 108), 80, 101), 81, 35), 82, 0), 83, 0), 84, 0), 85, 1), 86, 1), 1, 283)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 4), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 87, 99), 88, 111), 89, 100), 90, 101), 91, 102), 92, 105), 93, 108), 94, 101), 95, 67), 96, 0), 97, 128), 98, 0), 99, 2), 100, 2), 101, 100), 102, 97), 103, 116), 104, 97), 105, 49), 106, 50), 107, 51), 108, 52), 109, 68), 110, 0), 111, 0), 112, 0), 113, 3), 114, 3), 115, 115), 116, 101), 117, 113), 118, 35), 119, 102), 120, 105), 121, 108), 122, 101), 123, 35), 124, 0), 125, 0), 126, 0), 127, 1), 128, 1), 1, 1861)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 255) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 77), 74, 65), 75, 88), 76, 83), 77, 69), 78, 67), 79, 32), 80, 32), 81, 67), 82, 0), 83, 0), 84, 0), 85, 255), 86, 255), 1, 65307)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 126), 74, 126), 75, 126), 76, 126), 77, 126), 78, 126), 79, 126), 80, 126), 81, 66), 82, 255), 83, 255), 84, 255), 85, 255), 86, 1), 1, 283)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 32), 79, 32), 80, 32), 81, 68), 82, 0), 83, 0), 84, 0), 85, 0), 86, 1), 1, 283)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 10) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 2), 73, 97), 74, 49), 75, 98), 76, 50), 77, 99), 78, 51), 79, 100), 80, 52), 81, 66), 82, 100), 83, 0), 84, 200), 85, 0), 86, 4), 87, 101), 88, 53), 89, 102), 90, 54), 91, 103), 92, 55), 93, 104), 94, 56), 95, 67), 96, 200), 97, 0), 98, 44), 99, 1), 100, 6), 1, 2601)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 60) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 3), 73, 102), 74, 49), 75, 32), 76, 32), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 0), 83, 0), 84, 1), 85, 0), 86, 10), 87, 102), 88, 50), 89, 32), 90, 32), 91, 32), 92, 32), 93, 32), 94, 32), 95, 67), 96, 0), 97, 0), 98, 1), 99, 0), 100, 20), 101, 102), 102, 51), 103, 32), 104, 32), 105, 32), 106, 32), 107, 32), 108, 32), 109, 68), 110, 0), 111, 0), 112, 1), 113, 0), 114, 30), 1, 15415)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 5), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 87, 99), 88, 111), 89, 100), 90, 101), 91, 102), 92, 105), 93, 108), 94, 101), 95, 67), 96, 0), 97, 128), 98, 0), 99, 2), 100, 2), 101, 98), 102, 111), 103, 111), 104, 116), 105, 32), 106, 32), 107, 32), 108, 32), 109, 66), 110, 10), 111, 0), 112, 100), 113, 0), 114, 1), 115, 99), 116, 111), 117, 100), 118, 101), 119, 102), 120, 105), 121, 108), 122, 101), 123, 67), 124, 0), 125, 128), 126, 0), 127, 2), 128, 2), 129, 98), 130, 111), 131, 111), 132, 116), 133, 32), 134, 32), 135, 32), 136, 32), 137, 66), 138, 10), 139, 0), 140, 100), 141, 0), 142, 1), 1, 1875)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 122), 74, 101), 75, 114), 76, 111), 77, 95), 78, 108), 79, 101), 80, 110), 81, 67), 82, 0), 83, 0), 84, 0), 85, 0), 86, 1), 1, 283)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 1)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 7)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 8)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 88), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 283)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 115), 65, 105), 66, 110), 67, 99), 68, 108), 69, 97), 70, 105), 71, 114), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 283)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 82), 66, 68), 67, 79), 68, 83), 69, 49), 70, 50), 71, 51), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 283)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 283)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 0), 1, 13)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 129), 1, 4000)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 200), 1, 4000)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 255), 1, 4000)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 9)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 22)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 26)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 2), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 87, 99), 88, 111), 89, 100), 90, 101), 91, 102), 92, 105), 93, 108), 94, 101), 95, 67), 96, 0), 97, 128), 98, 0), 99, 2), 100, 2), 1, 40)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 97), 75, 100), 76, 0), 77, 110), 78, 97), 79, 109), 80, 101), 81, 66), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 97), 75, 100), 76, 31), 77, 110), 78, 97), 79, 109), 80, 101), 81, 66), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 97), 75, 100), 76, 127), 77, 110), 78, 97), 79, 109), 80, 101), 81, 66), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 97), 75, 100), 76, 128), 77, 110), 78, 97), 79, 109), 80, 101), 81, 66), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 101), 74, 120), 75, 116), 76, 116), 77, 101), 78, 115), 79, 116), 80, 32), 81, 65), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 101), 74, 120), 75, 116), 76, 116), 77, 101), 78, 115), 79, 116), 80, 32), 81, 98), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 101), 74, 120), 75, 116), 76, 116), 77, 101), 78, 115), 79, 116), 80, 32), 81, 69), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 101), 74, 120), 75, 116), 76, 116), 77, 101), 78, 115), 79, 116), 80, 32), 81, 0), 82, 0), 83, 0), 84, 1), 85, 0), 86, 1), 1, 283)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 110), 74, 111), 75, 115), 76, 101), 77, 99), 78, 32), 79, 32), 80, 32), 81, 66), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 1, 27)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 2), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 87, 110), 88, 111), 89, 115), 90, 101), 91, 99), 92, 50), 93, 32), 94, 32), 95, 67), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 1, 297)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 110), 74, 111), 75, 115), 76, 101), 77, 99), 78, 51), 79, 32), 80, 32), 81, 68), 82, 0), 83, 0), 84, 10), 85, 0), 86, 0), 1, 27)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 282)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 1, 284)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 99), 74, 111), 75, 100), 76, 101), 77, 102), 78, 105), 79, 108), 80, 101), 81, 67), 82, 0), 83, 128), 84, 0), 85, 2), 86, 2), 1, 283)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 2), 73, 98), 74, 111), 75, 111), 76, 116), 77, 32), 78, 32), 79, 32), 80, 32), 81, 66), 82, 10), 83, 0), 84, 100), 85, 0), 86, 1), 87, 99), 88, 111), 89, 100), 90, 101), 91, 102), 92, 105), 93, 108), 94, 101), 95, 67), 96, 0), 97, 128), 98, 0), 99, 2), 100, 2), 1, 813)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_scl(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 83), 65, 73), 66, 78), 67, 67), 68, 76), 69, 65), 70, 73), 71, 82), 72, 1), 73, 100), 74, 97), 75, 116), 76, 97), 77, 49), 78, 50), 79, 51), 80, 52), 81, 68), 82, 0), 83, 0), 84, 0), 85, 3), 86, 3), 1, 785)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1397313091), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_scl(s);
