// GS-CODE-PURE-GS-SSD-ACORN-DFS-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Acorn BBC Micro .ssd DFS 512-byte catalogue header & file entry table.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=512-byte catalogue (1 byte/word)
//   Output: [0]=MAGIC(1397965894="SSDF"), [1]=OK, [2]=ERR, [3]=VAL(file_count/pass), [4]=TOTAL_SEC/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_title_b(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1397965894), 1, ok), 2, err), 3, val), 4, e0);

fn clear_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_cat(s:ints) -> ints = iterate(clear_step, 512, s, 64);

fn title_step(s:ints, i:int, _z:int) -> ints =
  let off = i < 8 ? i : (256 + i - 8) in
  let bad = is_title_b(rd_b(s, off)) == 0 ? 1 : 0 in
  (g(s, 16) != 0 || bad == 0) ? s : w(s, 16, 3);

fn check_name7(s:ints, e0:int) -> int =
  (is_print(rd_b(s, e0)) == 0 || is_print(rd_b(s, e0 + 1)) == 0 || is_print(rd_b(s, e0 + 2)) == 0 ||
   is_print(rd_b(s, e0 + 3)) == 0 || is_print(rd_b(s, e0 + 4)) == 0 || is_print(rd_b(s, e0 + 5)) == 0 ||
   is_print(rd_b(s, e0 + 6)) == 0) ? 1 : 0;

fn entry_step(s:ints, i:int, tsec:int) -> ints =
  let e0 = 8 + (i * 8) in
  let e1 = 256 + 8 + (i * 8) in
  let bad_n = check_name7(s, e0) in
  let dir_b = rd_b(s, e0 + 7) & 127 in
  let bad_d = is_print(dir_b) == 0 ? 1 : 0 in
  let ssec = ((rd_b(s, e1 + 6) & 3) * 256) + rd_b(s, e1 + 7) in
  let bad_s = (ssec < 2 || ssec >= tsec) ? 1 : 0 in
  g(s, 16) != 0 ? s :
  bad_n == 1 ? w(s, 16, 6) :
  bad_d == 1 ? w(s, 16, 7) :
  bad_s == 1 ? w(s, 16, 8) : s;

fn dfs_fin(s:ints, fcnt:int, tsec:int) -> ints =
  let err = g(s, 16) in
  err != 0 ? set_res(s, 0, err, 0, 0) : set_res(s, 1, 0, fcnt, tsec);

fn verify_dfs_entries(s:ints, fcnt:int, tsec:int) -> ints =
  let s1 = fcnt > 0 ? iterate(entry_step, fcnt, s, tsec) : s in
  dfs_fin(s1, fcnt, tsec);

fn verify_dfs_after_title(s:ints, leo:int, tsec:int) -> ints =
  let err = g(s, 16) in
  err != 0 ? set_res(s, 0, err, 0, 0) :
  ((leo & 7) != 0 || leo > 248) ? set_res(s, 0, 4, 0, 0) :
  (tsec < 10 || tsec > 800) ? set_res(s, 0, 5, 0, 0) :
  verify_dfs_entries(s, leo / 8, tsec);

fn verify_dfs(s:ints) -> ints =
  let blen = g(s, 1) in
  let leo = rd_b(s, 256 + 5) in
  let tsec = ((rd_b(s, 256 + 6) & 3) * 256) + rd_b(s, 256 + 7) in
  (blen < 512 || blen > 4000) ? set_res(s, 0, 2, 0, 0) :
  verify_dfs_after_title(iterate(title_step, 12, w(s, 16, 0), 0), leo, tsec);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_dfs(w(w(w(clear_cat(s), 1, 512), 326, 1), 327, 144)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 65), 65, 67), 66, 79), 67, 82), 68, 78), 69, 32), 70, 68), 71, 70), 320, 83), 321, 32), 322, 52), 323, 48), 327, 10)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_dfs(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 77), 65, 65), 66, 88), 67, 56), 68, 48), 69, 48), 326, 3), 327, 32)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 66), 73, 79), 74, 79), 75, 84), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 100), 333, 0), 334, 0), 335, 2)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 76), 73, 79), 74, 67), 75, 75), 76, 69), 77, 68), 78, 32), 79, 164), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 0), 333, 8), 334, 0), 335, 100)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 70), 73, 73), 74, 76), 75, 69), 76, 49), 77, 32), 78, 32), 79, 36), 80, 70), 81, 73), 82, 76), 83, 69), 84, 50), 85, 32), 86, 32), 87, 193), 320, 32), 321, 32), 322, 32), 323, 32), 325, 16), 326, 49), 327, 144), 332, 0), 333, 2), 334, 0), 335, 2), 340, 0), 341, 4), 342, 0), 343, 10)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 76), 73, 65), 74, 83), 75, 84), 76, 83), 77, 69), 78, 67), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 0), 333, 1), 334, 1), 335, 143)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 66), 73, 73), 74, 71), 75, 70), 76, 73), 77, 76), 78, 69), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 3), 327, 32), 332, 255), 333, 255), 334, 48), 335, 2)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 31) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 69), 73, 78), 74, 84), 75, 82), 76, 89), 77, 32), 78, 32), 79, 36), 80, 69), 81, 78), 82, 84), 83, 82), 84, 89), 85, 32), 86, 32), 87, 36), 88, 69), 89, 78), 90, 84), 91, 82), 92, 89), 93, 32), 94, 32), 95, 36), 96, 69), 97, 78), 98, 84), 99, 82), 100, 89), 101, 32), 102, 32), 103, 36), 104, 69), 105, 78), 106, 84), 107, 82), 108, 89), 109, 32), 110, 32), 111, 36), 112, 69), 113, 78), 114, 84), 115, 82), 116, 89), 117, 32), 118, 32), 119, 36), 120, 69), 121, 78), 122, 84), 123, 82), 124, 89), 125, 32), 126, 32), 127, 36), 128, 69), 129, 78), 130, 84), 131, 82), 132, 89), 133, 32), 134, 32), 135, 36), 136, 69), 137, 78), 138, 84), 139, 82), 140, 89), 141, 32), 142, 32), 143, 36), 144, 69), 145, 78), 146, 84), 147, 82), 148, 89), 149, 32), 150, 32), 151, 36), 152, 69), 153, 78), 154, 84), 155, 82), 156, 89), 157, 32), 158, 32), 159, 36), 160, 69), 161, 78), 162, 84), 163, 82), 164, 89), 165, 32), 166, 32), 167, 36), 168, 69), 169, 78), 170, 84), 171, 82), 172, 89), 173, 32), 174, 32), 175, 36), 176, 69), 177, 78), 178, 84), 179, 82), 180, 89), 181, 32), 182, 32), 183, 36), 184, 69), 185, 78), 186, 84), 187, 82), 188, 89), 189, 32), 190, 32), 191, 36), 192, 69), 193, 78), 194, 84), 195, 82), 196, 89), 197, 32), 198, 32), 199, 36), 200, 69), 201, 78), 202, 84), 203, 82), 204, 89), 205, 32), 206, 32), 207, 36), 208, 69), 209, 78), 210, 84), 211, 82), 212, 89), 213, 32), 214, 32), 215, 36), 216, 69), 217, 78), 218, 84), 219, 82), 220, 89), 221, 32), 222, 32), 223, 36), 224, 69), 225, 78), 226, 84), 227, 82), 228, 89), 229, 32), 230, 32), 231, 36), 232, 69), 233, 78), 234, 84), 235, 82), 236, 89), 237, 32), 238, 32), 239, 36), 240, 69), 241, 78), 242, 84), 243, 82), 244, 89), 245, 32), 246, 32), 247, 36), 248, 69), 249, 78), 250, 84), 251, 82), 252, 89), 253, 32), 254, 32), 255, 36), 256, 69), 257, 78), 258, 84), 259, 82), 260, 89), 261, 32), 262, 32), 263, 36), 264, 69), 265, 78), 266, 84), 267, 82), 268, 89), 269, 32), 270, 32), 271, 36), 272, 69), 273, 78), 274, 84), 275, 82), 276, 89), 277, 32), 278, 32), 279, 36), 280, 69), 281, 78), 282, 84), 283, 82), 284, 89), 285, 32), 286, 32), 287, 36), 288, 69), 289, 78), 290, 84), 291, 82), 292, 89), 293, 32), 294, 32), 295, 36), 296, 69), 297, 78), 298, 84), 299, 82), 300, 89), 301, 32), 302, 32), 303, 36), 304, 69), 305, 78), 306, 84), 307, 82), 308, 89), 309, 32), 310, 32), 311, 36), 312, 69), 313, 78), 314, 84), 315, 82), 316, 89), 317, 32), 318, 32), 319, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 248), 326, 3), 327, 32), 332, 64), 333, 0), 334, 0), 335, 2), 340, 64), 341, 0), 342, 0), 343, 3), 348, 64), 349, 0), 350, 0), 351, 4), 356, 64), 357, 0), 358, 0), 359, 5), 364, 64), 365, 0), 366, 0), 367, 6), 372, 64), 373, 0), 374, 0), 375, 7), 380, 64), 381, 0), 382, 0), 383, 8), 388, 64), 389, 0), 390, 0), 391, 9), 396, 64), 397, 0), 398, 0), 399, 10), 404, 64), 405, 0), 406, 0), 407, 11), 412, 64), 413, 0), 414, 0), 415, 12), 420, 64), 421, 0), 422, 0), 423, 13), 428, 64), 429, 0), 430, 0), 431, 14), 436, 64), 437, 0), 438, 0), 439, 15), 444, 64), 445, 0), 446, 0), 447, 16), 452, 64), 453, 0), 454, 0), 455, 17), 460, 64), 461, 0), 462, 0), 463, 18), 468, 64), 469, 0), 470, 0), 471, 19), 476, 64), 477, 0), 478, 0), 479, 20), 484, 64), 485, 0), 486, 0), 487, 21), 492, 64), 493, 0), 494, 0), 495, 22), 500, 64), 501, 0), 502, 0), 503, 23), 508, 64), 509, 0), 510, 0), 511, 24), 516, 64), 517, 0), 518, 0), 519, 25), 524, 64), 525, 0), 526, 0), 527, 26), 532, 64), 533, 0), 534, 0), 535, 27), 540, 64), 541, 0), 542, 0), 543, 28), 548, 64), 549, 0), 550, 0), 551, 29), 556, 64), 557, 0), 558, 0), 559, 30), 564, 64), 565, 0), 566, 0), 567, 31), 572, 64), 573, 0), 574, 0), 575, 32)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 32), 73, 126), 74, 126), 75, 126), 76, 126), 77, 126), 78, 32), 79, 126), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 0), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 256), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 511), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 4001), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 1), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 31), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 127), 320, 32), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 128), 321, 32), 322, 32), 323, 32), 326, 1), 327, 144)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 255), 326, 1), 327, 144)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 325, 1), 326, 1), 327, 144)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 325, 7), 326, 1), 327, 144)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 325, 9), 326, 1), 327, 144)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 325, 249), 326, 1), 327, 144)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 325, 255), 326, 1), 327, 144)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 327, 9)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 3), 327, 33)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 320, 32), 321, 32), 322, 32), 323, 32), 326, 3), 327, 255)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 0), 73, 80), 74, 82), 75, 79), 76, 71), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 31), 76, 71), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 127), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 128), 75, 71), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 255), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 0), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 31), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 127), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 128), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 255), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 0)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 1)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 1), 335, 144)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 80), 73, 82), 74, 79), 75, 71), 76, 32), 77, 32), 78, 32), 79, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 8), 326, 1), 327, 144), 332, 1), 333, 0), 334, 1), 335, 145)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 71), 73, 79), 74, 79), 75, 68), 76, 32), 77, 32), 78, 32), 79, 36), 80, 66), 81, 65), 82, 68), 83, 1), 84, 32), 85, 32), 86, 32), 87, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 16), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2), 340, 1), 341, 0), 342, 0), 343, 3)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_dfs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_cat(s), 1, 512), 64, 66), 65, 66), 66, 67), 67, 32), 68, 68), 69, 73), 70, 83), 71, 67), 72, 71), 73, 79), 74, 79), 75, 68), 76, 32), 77, 32), 78, 32), 79, 36), 80, 66), 81, 65), 82, 68), 83, 83), 84, 69), 85, 67), 86, 32), 87, 36), 320, 32), 321, 32), 322, 32), 323, 32), 325, 16), 326, 1), 327, 144), 332, 1), 333, 0), 334, 0), 335, 2), 340, 1), 341, 0), 342, 0), 343, 1)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_dfs(s);
