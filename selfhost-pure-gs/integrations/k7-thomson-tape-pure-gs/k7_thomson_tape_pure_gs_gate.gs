// k7_thomson_tape_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Thomson MO5/TO7 .k7 cassette tape validator
// Flat byte-level state machine (no nested iterate), cap <= 16 blocks.
// Output: [0]=MAGIC(1261917268), [1]=OK, [2]=ERR, [3]=VAL(blocks/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1261917268), 1, ok), 2, err), 3, val), 4, tot);

fn get_byte(s:ints, base_word:int, idx:int) -> int =
  let wi = base_word + (idx >> 2) in
  let sh = (idx & 3) << 3 in
  (g(s, wi) >> sh) & 255;

fn k7_step_payload(s:ints, b:int, rem:int, off:int, btype:int, cks:int) -> ints =
  let bad_asc = (btype == 0 && off < 11 && is_print(b) == 0) ? 1 : 0 in
  bad_asc == 1 ? w(w(s, 18, 10), 19, 1) :
  w(w(w(w(s, 21, (cks + b) & 255), 22, rem - 1), 23, off + 1), 20, rem == 1 ? 5 : 4);

fn k7_step_cksum(s:ints, b:int, cks:int, blks:int) -> ints =
  ((cks + b) & 255) != 0 ? w(w(s, 18, 9), 19, 1) :
  w(w(s, 17, blks + 1), 20, 0);

fn k7_step_dlen(s:ints, b:int, btype:int, blks:int) -> ints =
  let real_len = (btype == 1 && b == 0) ? 256 : b in
  let cks = (btype + b) & 255 in
  (btype == 0 && b != 14) ? w(w(s, 18, 6), 19, 1) :
  (btype == 255 && b != 0) ? w(w(s, 18, 7), 19, 1) :
  blks >= 16 ? w(w(s, 18, 11), 19, 1) :
  real_len == 0 ? w(w(w(s, 21, cks), 22, 0), 20, 5) :
  w(w(w(w(s, 21, cks), 22, real_len), 23, 0), 20, 4);

fn k7_step_btype(s:ints, b:int) -> ints =
  (b == 0 || b == 1 || b == 255) ? w(w(s, 24, b), 20, 3) :
  w(w(s, 18, 5), 19, 1);

fn k7_step_sync1(s:ints, b:int) -> ints =
  b == 90 ? w(s, 20, 2) : w(w(s, 18, 3), 19, 1);

fn k7_step_leader(s:ints, b:int) -> ints =
  b == 1 ? s :
  b == 60 ? w(s, 20, 1) :
  w(w(s, 18, 3), 19, 1);

fn k7_byte_step(s:ints, i:int, base_word:int) -> ints =
  let done = g(s, 19) in
  let b = get_byte(s, base_word, i) in
  let st = g(s, 20) in
  done != 0 ? s :
  st == 0 ? k7_step_leader(s, b) :
  st == 1 ? k7_step_sync1(s, b) :
  st == 2 ? k7_step_btype(s, b) :
  st == 3 ? k7_step_dlen(s, b, g(s, 24), g(s, 17)) :
  st == 4 ? k7_step_payload(s, b, g(s, 22), g(s, 23), g(s, 24), g(s, 21)) :
  k7_step_cksum(s, b, g(s, 21), g(s, 17));

fn k7_finalize_fixed(s:ints) -> ints =
  let err = g(s, 18) in
  let st = g(s, 20) in
  let blks = g(s, 17) in
  err != 0 ? set_res(s, 0, err, 0, 0) :
  st == 0 ? (blks == 0 ? set_res(s, 0, 2, 0, 0) : set_res(s, 1, 0, blks, 0)) :
  st == 1 ? set_res(s, 0, 2, 0, 0) :
  (st == 2 || st == 3) ? set_res(s, 0, 4, 0, 0) :
  set_res(s, 0, 8, 0, 0);

fn k7_validate(s:ints, base_word:int, n:int) -> ints =
  (n <= 0 || n > 1024) ? set_res(s, 0, 1, 0, 0) :
  k7_finalize_fixed(iterate(k7_byte_step, n, w(w(w(w(w(w(w(s, 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), base_word));

fn __ld_0(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 10747904);
fn __fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_0(s:ints) -> ints = __fin_0(k7_validate(__ld_0(s), 512, 19));
fn __ld_1(s:ints) -> ints = w(w(w(w(w(w(s, 512, 16843009), 513, 234904124), 514, 1414743380), 515, 1196380752), 516, 5456194), 517, 10747904);
fn __fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_1(s:ints) -> ints = __fin_1(k7_validate(__ld_1(s), 512, 23));
fn __ld_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 512, 16843009), 513, 16843009), 514, 16843009), 515, 16843009), 516, 234904124), 517, 1414743380), 518, 1196380752), 519, 5456194), 520, 10747904);
fn __fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_2(s:ints) -> ints = __fin_2(k7_validate(__ld_2(s), 512, 35));
fn __ld_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 1017380864), 517, 1208353114), 518, 1330400325), 519, 1513907233), 520, 65791);
fn __fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_3(s:ints) -> ints = __fin_3(k7_validate(__ld_3(s), 512, 35));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1006698753), 513, 1410203738), 514, 1347703621), 515, 1111969618), 516, 21313), 517, 16884736), 518, 1006698753), 519, 822346074), 520, 825504562), 521, 1513881857), 522, 65791);
fn __fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_4(s:ints) -> ints = __fin_4(k7_validate(__ld_4(s), 512, 43));
fn __ld_5(s:ints) -> ints = w(w(s, 512, 16865852), 513, 42584);
fn __fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_5(s:ints) -> ints = __fin_5(k7_validate(__ld_5(s), 512, 6));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(w(s, 512, 268524092), 513, 50462976), 514, 117835012), 515, 185207048), 516, 252579084), 517, 119);
fn __fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_6(s:ints) -> ints = __fin_6(k7_validate(__ld_6(s), 512, 21));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 88636), 513, 50462976), 514, 117835012), 515, 185207048), 516, 252579084), 517, 319951120), 518, 387323156), 519, 454695192), 520, 522067228), 521, 589439264), 522, 656811300), 523, 724183336), 524, 791555372), 525, 858927408), 526, 926299444), 527, 993671480), 528, 1061043516), 529, 1128415552), 530, 1195787588), 531, 1263159624), 532, 1330531660), 533, 1397903696), 534, 1465275732), 535, 1532647768), 536, 1600019804), 537, 1667391840), 538, 1734763876), 539, 1802135912), 540, 1869507948), 541, 1936879984), 542, 2004252020), 543, 2071624056), 544, 2138996092), 545, -2088599168), 546, -2021227132), 547, -1953855096), 548, -1886483060), 549, -1819111024), 550, -1751738988), 551, -1684366952), 552, -1616994916), 553, -1549622880), 554, -1482250844), 555, -1414878808), 556, -1347506772), 557, -1280134736), 558, -1212762700), 559, -1145390664), 560, -1078018628), 561, -1010646592), 562, -943274556), 563, -875902520), 564, -808530484), 565, -741158448), 566, -673786412), 567, -606414376), 568, -539042340), 569, -471670304), 570, -404298268), 571, -336926232), 572, -269554196), 573, -202182160), 574, -134810124), 575, -67438088), 576, -66052), 577, 127);
fn __fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_7(s:ints) -> ints = __fin_7(k7_validate(__ld_7(s), 512, 261));
fn __ld_8(s:ints) -> ints = w(w(s, 512, 16734780), 513, 1);
fn __fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_8(s:ints) -> ints = __fin_8(k7_validate(__ld_8(s), 512, 5));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(s, 512, 33643068), 513, 1014710593), 514, 1107427674), 515, 1513912642), 516, 65791);
fn __fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_9(s:ints) -> ints = __fin_9(k7_validate(__ld_9(s), 512, 19));
fn __ld_10(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 538976288), 514, 538976288), 515, 2105376), 516, 9568256);
fn __fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_10(s:ints) -> ints = __fin_10(k7_validate(__ld_10(s), 512, 19));
fn __ld_11(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 2122219134), 514, 2122219134), 515, 8289918), 516, 8912896);
fn __fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_11(s:ints) -> ints = __fin_11(k7_validate(__ld_11(s), 512, 19));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1162690887), 514, 875770417), 515, 38684994), 516, 3408127);
fn __fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_12(s:ints) -> ints = __fin_12(k7_validate(__ld_12(s), 512, 19));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1145130828), 514, 828330565), 515, 21844801), 516, 13172736);
fn __fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_13(s:ints) -> ints = __fin_13(k7_validate(__ld_13(s), 512, 19));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 1017380864), 517, 1510015322), 518, 22690980), 519, 1017403905), 520, 1510015322), 521, 22690980), 522, 1017403905), 523, 1510015322), 524, 22690980), 525, 1017403905), 526, 1510015322), 527, 22690980), 528, 1017403905), 529, 1510015322), 530, 22690980), 531, 1017403905), 532, 1510015322), 533, 22690980), 534, 1017403905), 535, 1510015322), 536, 22690980), 537, 1017403905), 538, 16842586);
fn __fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_14(s:ints) -> ints = __fin_14(k7_validate(__ld_14(s), 512, 108));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 16865852), 513, 1513925969), 514, -1387200255), 515, 16865852), 516, 1513925969), 517, -1387200255), 518, 16865852), 519, 1513925969), 520, -1387200255), 521, 16865852), 522, 1513925969), 523, -1387200255), 524, 16865852), 525, 1513925969), 526, -1387200255), 527, 16865852), 528, 1513925969), 529, -1387200255), 530, 16865852), 531, 1513925969), 532, -1387200255), 533, 16865852), 534, 1513925969), 535, -1387200255);
fn __fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_15(s:ints) -> ints = __fin_15(k7_validate(__ld_15(s), 512, 96));
fn __ld_16(s:ints) -> ints = w(w(w(w(s, 512, 167860796), 513, -1), 514, -1), 515, 16777215);
fn __fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_16(s:ints) -> ints = __fin_16(k7_validate(__ld_16(s), 512, 15));
fn __ld_17(s:ints) -> ints = w(w(w(w(s, 512, 167860796), 513, 0), 514, 0), 515, 16056320);
fn __fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_17(s:ints) -> ints = __fin_17(k7_validate(__ld_17(s), 512, 15));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 234904124), 513, 1162627398), 514, 541412943), 515, 5456194), 516, 1023016960), 517, 822280538), 518, 1013330738), 519, 16842586), 520, 234904124), 521, 1162627398), 522, 542070612), 523, 5130562), 524, 1021247488), 525, 872612186), 526, 1012741685), 527, 16842586);
fn __fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_18(s:ints) -> ints = __fin_18(k7_validate(__ld_18(s), 512, 64));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 1017380864), 517, 1509949786), 518, 1515870810), 519, 1515870810), 520, 1515870810), 521, 1515870810), 522, 1515870810), 523, 1515870810), 524, 1515870810), 525, 1515870810), 526, 1515870810), 527, 1515870810), 528, 1515870810), 529, 1515870810), 530, 1515870810), 531, 1515870810), 532, 1515870810), 533, 1515870810), 534, 1515870810), 535, 1515870810), 536, 1515870810), 537, 1515870810), 538, 1515870810), 539, 1515870810), 540, 1515870810), 541, 1515870810), 542, 1515870810), 543, 1515870810), 544, 1515870810), 545, 1515870810), 546, 1515870810), 547, 1515870810), 548, 1515870810), 549, 1515870810), 550, 1515870810), 551, 1515870810), 552, 1515870810), 553, 1515870810), 554, 1515870810), 555, 1515870810), 556, 1515870810), 557, 1515870810), 558, 1515870810), 559, 1515870810), 560, 1515870810), 561, 1515870810), 562, 1515870810), 563, 1515870810), 564, 1515870810), 565, 1515870810), 566, 1515870810), 567, 1515870810), 568, 1515870810), 569, 1515870810), 570, 1515870810), 571, 1515870810), 572, 1515870810), 573, 1515870810), 574, 1515870810), 575, 1515870810), 576, 1515870810), 577, 1515870810), 578, 1515870810), 579, 1515870810), 580, 1515870810), 581, -10855846), 582, 16734780), 583, 1);
fn __fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_19(s:ints) -> ints = __fin_19(k7_validate(__ld_19(s), 512, 285));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_20(s:ints) -> ints = __fin_20(k7_validate(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(s, 512, 16843009), 513, 16843009), 514, 257);
fn __fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_21(s:ints) -> ints = __fin_21(k7_validate(__ld_21(s), 512, 10));
fn __ld_22(s:ints) -> ints = w(s, 512, 60);
fn __fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_22(s:ints) -> ints = __fin_22(k7_validate(__ld_22(s), 512, 1));
fn __ld_23(s:ints) -> ints = w(w(w(w(w(s, 512, 234904380), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 10747904);
fn __fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_23(s:ints) -> ints = __fin_23(k7_validate(__ld_23(s), 512, 19));
fn __ld_24(s:ints) -> ints = w(w(w(w(w(s, 512, 234904125), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 10747904);
fn __fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_24(s:ints) -> ints = __fin_24(k7_validate(__ld_24(s), 512, 19));
fn __ld_25(s:ints) -> ints = w(s, 512, 0);
fn __fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_25(s:ints) -> ints = __fin_25(k7_validate(__ld_25(s), 512, 4));
fn __ld_26(s:ints) -> ints = w(w(s, 512, 1006698753), 513, 65369);
fn __fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_26(s:ints) -> ints = __fin_26(k7_validate(__ld_26(s), 512, 8));
fn __ld_27(s:ints) -> ints = w(s, 512, 23100);
fn __fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_27(s:ints) -> ints = __fin_27(k7_validate(__ld_27(s), 512, 2));
fn __ld_28(s:ints) -> ints = w(s, 512, 88636);
fn __fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_28(s:ints) -> ints = __fin_28(k7_validate(__ld_28(s), 512, 3));
fn __ld_29(s:ints) -> ints = w(w(s, 512, 33708604), 513, 7946817);
fn __fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_29(s:ints) -> ints = __fin_29(k7_validate(__ld_29(s), 512, 7));
fn __ld_30(s:ints) -> ints = w(w(s, 512, 16669244), 513, 2);
fn __fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_30(s:ints) -> ints = __fin_30(k7_validate(__ld_30(s), 512, 5));
fn __ld_31(s:ints) -> ints = w(w(s, 512, 41966140), 513, 16466497);
fn __fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_31(s:ints) -> ints = __fin_31(k7_validate(__ld_31(s), 512, 7));
fn __ld_32(s:ints) -> ints = w(w(w(w(w(s, 512, 218126908), 513, 1094795585), 514, 1094795585), 515, 1094795585), 516, 42561);
fn __fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_32(s:ints) -> ints = __fin_32(k7_validate(__ld_32(s), 512, 18));
fn __ld_33(s:ints) -> ints = w(w(w(w(w(s, 512, 251681340), 513, 1094795585), 514, 1094795585), 515, 1094795585), 516, 574701889);
fn __fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_33(s:ints) -> ints = __fin_33(k7_validate(__ld_33(s), 512, 20));
fn __ld_34(s:ints) -> ints = w(w(s, 512, 23100), 513, 0);
fn __fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_34(s:ints) -> ints = __fin_34(k7_validate(__ld_34(s), 512, 5));
fn __ld_35(s:ints) -> ints = w(w(s, 512, 33511996), 513, 0);
fn __fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_35(s:ints) -> ints = __fin_35(k7_validate(__ld_35(s), 512, 6));
fn __ld_36(s:ints) -> ints = w(w(s, 512, 100751932), 513, 1145258561);
fn __fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_36(s:ints) -> ints = __fin_36(k7_validate(__ld_36(s), 512, 8));
fn __ld_37(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 0);
fn __fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_37(s:ints) -> ints = __fin_37(k7_validate(__ld_37(s), 512, 18));
fn __ld_38(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 5456194), 516, 10813440);
fn __fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_38(s:ints) -> ints = __fin_38(k7_validate(__ld_38(s), 512, 19));
fn __ld_39(s:ints) -> ints = w(w(w(s, 512, 67197500), 513, 1414743380), 514, 188);
fn __fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_39(s:ints) -> ints = __fin_39(k7_validate(__ld_39(s), 512, 9));
fn __ld_40(s:ints) -> ints = w(w(s, 512, 16734780), 513, 2);
fn __fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_40(s:ints) -> ints = __fin_40(k7_validate(__ld_40(s), 512, 5));
fn __ld_41(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 0), 515, 5456194), 516, 14417920);
fn __fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_41(s:ints) -> ints = __fin_41(k7_validate(__ld_41(s), 512, 19));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(s, 512, 234904124), 513, 1414743380), 514, 1196380752), 515, 8405314), 516, 7798784);
fn __fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_42(s:ints) -> ints = __fin_42(k7_validate(__ld_42(s), 512, 19));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 16865852), 513, 1513925969), 514, -1387200255), 515, 16865852), 516, 1513925969), 517, -1387200255), 518, 16865852), 519, 1513925969), 520, -1387200255), 521, 16865852), 522, 1513925969), 523, -1387200255), 524, 16865852), 525, 1513925969), 526, -1387200255), 527, 16865852), 528, 1513925969), 529, -1387200255), 530, 16865852), 531, 1513925969), 532, -1387200255), 533, 16865852), 534, 1513925969), 535, -1387200255), 536, 16865852), 537, 44369);
fn __fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);
fn t_case_43(s:ints) -> ints = __fin_43(k7_validate(__ld_43(s), 512, 102));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : k7_validate(s, 64, g(s, 1));
