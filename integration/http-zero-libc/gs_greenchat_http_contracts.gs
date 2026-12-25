effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

fn eq_cmd_ds(ai:int) -> int =
  ((eq_u56(ai, 0, 28557020394383716, 7) == 1) && (eq_u56(ai, 7, 32498765033403181, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_cmd_pm(ai:int) -> int =
  ((eq_u56(ai, 0, 27991871413121897, 7) == 1) && (eq_u56(ai, 7, 31363764157899112, 7) == 1) && (eq_u56(ai, 14, 7955822, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_cmd_sr(ai:int) -> int =
  ((eq_u56(ai, 0, 28541541377995625, 7) == 1) && (eq_u56(ai, 7, 110404138136109, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn sw_corrupt(ai:int) -> int =
  ((eq_u56(ai, 0, 23732225427263299, 7) == 1) && (eq_u56(ai, 7, 95, 1) == 1)) ? 1 : 0;
fn sw_invalid(ai:int) -> int =
  ((eq_u56(ai, 0, 19220890278841929, 7) == 1) && (eq_u56(ai, 7, 95, 1) == 1)) ? 1 : 0;
fn eq_orm(ai:int) -> int =
  ((eq_u56(ai, 0, 19506776220390735, 7) == 1) && (eq_u56(ai, 7, 25123068947288671, 7) == 1) && (eq_u56(ai, 14, 23715698409295199, 7) == 1) && (eq_u56(ai, 21, 18499, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_trq(ai:int) -> int =
  ((eq_u56(ai, 0, 18930649490608724, 7) == 1) && (eq_u56(ai, 7, 19512342682224980, 7) == 1) && (eq_u56(ai, 14, 75064523969873, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_k_0(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966006988865, 7) == 1) && (eq_u56(ai, 7, 25126320053832769, 7) == 1) && (eq_u56(ai, 14, 19230798800835167, 7) == 1) && (eq_u56(ai, 21, 17477, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_k_1(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966006988865, 7) == 1) && (eq_u56(ai, 7, 23185763701967180, 7) == 1) && (eq_u56(ai, 14, 75064355799365, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_k_2(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966006988865, 7) == 1) && (eq_u56(ai, 7, 23748679228604752, 7) == 1) && (eq_u56(ai, 14, 21463898597052239, 7) == 1) && (eq_u56(ai, 21, 76, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_3(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966006988865, 7) == 1) && (eq_u56(ai, 7, 19512248310515026, 7) == 1) && (eq_u56(ai, 14, 68, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_4(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966006988865, 7) == 1) && (eq_u56(ai, 7, 26836120747526487, 7) == 1) && (eq_u56(ai, 14, 75064541137987, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_k_5(ai:int) -> int =
  ((eq_u56(ai, 0, 18379763950309441, 7) == 1) && (eq_u56(ai, 7, 26832822381532238, 7) == 1) && (eq_u56(ai, 14, 20621655526228304, 7) == 1) && (eq_u56(ai, 21, 1414414672, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_k_6(ai:int) -> int =
  ((eq_u56(ai, 0, 20620650252288323, 7) == 1) && (eq_u56(ai, 7, 21778333067461710, 7) == 1) && (eq_u56(ai, 14, 20340227475067721, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_7(ai:int) -> int =
  ((eq_u56(ai, 0, 22322694252085571, 7) == 1) && (eq_u56(ai, 7, 19226426725523284, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_k_8(ai:int) -> int =
  ((eq_u56(ai, 0, 22322694252085571, 7) == 1) && (eq_u56(ai, 7, 24007146216185684, 7) == 1) && (eq_u56(ai, 14, 22866, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_k_9(ai:int) -> int =
  ((eq_u56(ai, 0, 20354568438366531, 7) == 1) && (eq_u56(ai, 7, 22042198963213121, 7) == 1) && (eq_u56(ai, 14, 361906129990, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_k_10(ai:int) -> int =
  ((eq_u56(ai, 0, 19516740578001219, 7) == 1) && (eq_u56(ai, 7, 18963613381907282, 7) == 1) && (eq_u56(ai, 14, 23717880135044687, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_11(ai:int) -> int =
  ((eq_u56(ai, 0, 21766247012978499, 7) == 1) && (eq_u56(ai, 7, 23164791746219589, 7) == 1) && (eq_u56(ai, 14, 19512342866051397, 7) == 1) && (eq_u56(ai, 21, 75064289677123, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_k_12(ai:int) -> int =
  ((eq_u56(ai, 0, 21766247012978499, 7) == 1) && (eq_u56(ai, 7, 23443019727654469, 7) == 1) && (eq_u56(ai, 14, 310367240525, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_k_13(ai:int) -> int =
  ((eq_u56(ai, 0, 26832796593770307, 7) == 1) && (eq_u56(ai, 7, 18963574793783376, 7) == 1) && (eq_u56(ai, 14, 293220863820, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_k_14(ai:int) -> int =
  ((eq_u56(ai, 0, 22317145220400452, 7) == 1) && (eq_u56(ai, 7, 19514468707032910, 7) == 1) && (eq_u56(ai, 14, 21765147502531672, 7) == 1) && (eq_u56(ai, 21, 1212372033, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_k_15(ai:int) -> int =
  ((eq_u56(ai, 0, 22317145220400452, 7) == 1) && (eq_u56(ai, 7, 19245114128752462, 7) == 1) && (eq_u56(ai, 14, 21464946617963077, 7) == 1) && (eq_u56(ai, 21, 69, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_16(ai:int) -> int =
  ((eq_u56(ai, 0, 23748713738753605, 7) == 1) && (eq_u56(ai, 7, 20060943434468681, 7) == 1) && (eq_u56(ai, 14, 22042224532604242, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_17(ai:int) -> int =
  ((eq_u56(ai, 0, 23748713738753605, 7) == 1) && (eq_u56(ai, 7, 20075163754123087, 7) == 1) && (eq_u56(ai, 14, 69, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_18(ai:int) -> int =
  ((eq_u56(ai, 0, 18963634940232006, 7) == 1) && (eq_u56(ai, 7, 26832860884520527, 7) == 1) && (eq_u56(ai, 14, 18951462886525261, 7) == 1) && (eq_u56(ai, 21, 72, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_19(ai:int) -> int =
  ((eq_u56(ai, 0, 23185729208076614, 7) == 1) && (eq_u56(ai, 7, 21778410158968901, 7) == 1) && (eq_u56(ai, 14, 20340227475067721, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_20(ai:int) -> int =
  ((eq_u56(ai, 0, 22322694587569482, 7) == 1) && (eq_u56(ai, 7, 21484819147087700, 7) == 1) && (eq_u56(ai, 14, 23185763785329989, 7) == 1) && (eq_u56(ai, 21, 1497645381, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_k_21(ai:int) -> int =
  ((eq_u56(ai, 0, 20070800184002893, 7) == 1) && (eq_u56(ai, 7, 23724494402044767, 7) == 1) && (eq_u56(ai, 14, 1414415693, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_k_22(ai:int) -> int =
  ((eq_u56(ai, 0, 22026861635587918, 7) == 1) && (eq_u56(ai, 7, 22327049433599045, 7) == 1) && (eq_u56(ai, 14, 82, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_23(ai:int) -> int =
  ((eq_u56(ai, 0, 20640321201914447, 7) == 1) && (eq_u56(ai, 7, 19512260860792399, 7) == 1) && (eq_u56(ai, 14, 18935043528934465, 7) == 1) && (eq_u56(ai, 21, 293219881551, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_k_24(ai:int) -> int =
  ((eq_u56(ai, 0, 20640321201914447, 7) == 1) && (eq_u56(ai, 7, 19226375321767503, 7) == 1) && (eq_u56(ai, 14, 23449612033414991, 7) == 1) && (eq_u56(ai, 21, 17477, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_k_25(ai:int) -> int =
  ((eq_u56(ai, 0, 22329171062178383, 7) == 1) && (eq_u56(ai, 7, 22622813849280338, 7) == 1) && (eq_u56(ai, 14, 22598551478751809, 7) == 1) && (eq_u56(ai, 21, 5525057, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_k_26(ai:int) -> int =
  ((eq_u56(ai, 0, 20640312829759567, 7) == 1) && (eq_u56(ai, 7, 26838276939664975, 7) == 1) && (eq_u56(ai, 14, 18939415385493315, 7) == 1) && (eq_u56(ai, 21, 84, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_27(ai:int) -> int =
  ((eq_u56(ai, 0, 19506776220390735, 7) == 1) && (eq_u56(ai, 7, 22589875829034591, 7) == 1) && (eq_u56(ai, 14, 21464946449663312, 7) == 1) && (eq_u56(ai, 21, 69, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_28(ai:int) -> int =
  ((eq_u56(ai, 0, 20632650507440720, 7) == 1) && (eq_u56(ai, 7, 22310599959658830, 7) == 1) && (eq_u56(ai, 14, 92647969277518, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_k_29(ai:int) -> int =
  ((eq_u56(ai, 0, 20632650507440720, 7) == 1) && (eq_u56(ai, 7, 22322694587564366, 7) == 1) && (eq_u56(ai, 14, 19226426725523284, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_30(ai:int) -> int =
  ((eq_u56(ai, 0, 24012549418996304, 7) == 1) && (eq_u56(ai, 7, 19226426726309715, 7) == 1) && (eq_u56(ai, 14, 19514541806145119, 7) == 1) && (eq_u56(ai, 21, 83843370011986, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_k_31(ai:int) -> int =
  ((eq_u56(ai, 0, 20933955398750800, 7) == 1) && (eq_u56(ai, 7, 20652484767732309, 7) == 1) && (eq_u56(ai, 14, 75081602651726, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_k_32(ai:int) -> int =
  ((eq_u56(ai, 0, 20933955398750800, 7) == 1) && (eq_u56(ai, 7, 21778384674574933, 7) == 1) && (eq_u56(ai, 14, 20340227475067721, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_33(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966007379282, 7) == 1) && (eq_u56(ai, 7, 25126320053832769, 7) == 1) && (eq_u56(ai, 14, 19230798800835167, 7) == 1) && (eq_u56(ai, 21, 17477, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_k_34(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966007379282, 7) == 1) && (eq_u56(ai, 7, 18963574793783376, 7) == 1) && (eq_u56(ai, 14, 293220863820, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_k_35(ai:int) -> int =
  ((eq_u56(ai, 0, 26823966007379282, 7) == 1) && (eq_u56(ai, 7, 22059799537600592, 7) == 1) && (eq_u56(ai, 14, 22031259414778959, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_36(ai:int) -> int =
  ((eq_u56(ai, 0, 18963570416242514, 7) == 1) && (eq_u56(ai, 7, 23717880135044687, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_k_37(ai:int) -> int =
  ((eq_u56(ai, 0, 22059795160059730, 7) == 1) && (eq_u56(ai, 7, 22048847154861135, 7) == 1) && (eq_u56(ai, 14, 68, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_38(ai:int) -> int =
  ((eq_u56(ai, 0, 23467170043613010, 7) == 1) && (eq_u56(ai, 7, 19495776842764613, 7) == 1) && (eq_u56(ai, 14, 20631516804434271, 7) == 1) && (eq_u56(ai, 21, 68, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_k_39(ai:int) -> int =
  ((eq_u56(ai, 0, 23467170043613010, 7) == 1) && (eq_u56(ai, 7, 19216522581200981, 7) == 1) && (eq_u56(ai, 14, 17477, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_k_40(ai:int) -> int =
  ((eq_u56(ai, 0, 23748645020323666, 7) == 1) && (eq_u56(ai, 7, 21463902723068485, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_k_41(ai:int) -> int =
  ((eq_u56(ai, 0, 22322694251631954, 7) == 1) && (eq_u56(ai, 7, 21484819147087700, 7) == 1) && (eq_u56(ai, 14, 23185763785329989, 7) == 1) && (eq_u56(ai, 21, 1497645381, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_k_42(ai:int) -> int =
  ((eq_u56(ai, 0, 20640321202046291, 7) == 1) && (eq_u56(ai, 7, 26827324924055119, 7) == 1) && (eq_u56(ai, 14, 297549316428, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_k_43(ai:int) -> int =
  ((eq_u56(ai, 0, 22059799420163155, 7) == 1) && (eq_u56(ai, 7, 21468318068070213, 7) == 1) && (eq_u56(ai, 14, 25141713367027017, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_k_44(ai:int) -> int =
  ((eq_u56(ai, 0, 23467174303716435, 7) == 1) && (eq_u56(ai, 7, 22317149414837317, 7) == 1) && (eq_u56(ai, 14, 23450664484167502, 7) == 1) && (eq_u56(ai, 21, 5525320, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
effect(write)
fn put_miss(d:int) -> int =
  let w0 = put_u56(1, 32210684681200251, 7) in
  let w1 = put_u56(1, 32496518961445410, 7) in
  let w2 = put_u56(1, 30803245054520937, 7) in
  let w3 = put_u56(1, 32210602842546541, 7) in
  let w4 = put_u56(1, 2952336485015903, 7) in
  w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_unk(d:int) -> int =
  let w0 = put_u56(1, 32210684681200251, 7) in
  let w1 = put_u56(1, 31080369593924130, 7) in
  let w2 = put_u56(1, 30803245054981999, 7) in
  let w3 = put_u56(1, 2952336434422125, 7) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_s400(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 35237355681620595, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;
effect(write)
fn put_s409(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 35247251286270579, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;
effect(write)
fn put_s500(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 35237355698397811, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;
effect(write)
fn put_ok0(d:int) -> int =
  let w0 = put_u56(1, 13574718387855995, 7) in
  let w1 = put_u56(1, 2685, 2) in
  w0 + w1;
effect(write)
fn put_ok1(d:int) -> int =
  let w0 = put_u56(1, 13856193364566651, 7) in
  let w1 = put_u56(1, 2685, 2) in
  w0 + w1;
fn is_k409_a(ai:int) -> int = (eq_k_0(ai) == 1 || eq_k_1(ai) == 1 || eq_k_2(ai) == 1 || eq_k_3(ai) == 1 || eq_k_4(ai) == 1 || eq_k_5(ai) == 1 || eq_k_6(ai) == 1 || eq_k_7(ai) == 1 || eq_k_8(ai) == 1 || eq_k_9(ai) == 1 || eq_k_10(ai) == 1 || eq_k_11(ai) == 1 || eq_k_12(ai) == 1 || eq_k_13(ai) == 1 || eq_k_14(ai) == 1) ? 1 : 0;
fn is_k409_b(ai:int) -> int = (eq_k_15(ai) == 1 || eq_k_16(ai) == 1 || eq_k_17(ai) == 1 || eq_k_18(ai) == 1 || eq_k_19(ai) == 1 || eq_k_20(ai) == 1 || eq_k_21(ai) == 1 || eq_k_22(ai) == 1 || eq_k_23(ai) == 1 || eq_k_24(ai) == 1 || eq_k_25(ai) == 1 || eq_k_26(ai) == 1 || eq_k_27(ai) == 1 || eq_k_28(ai) == 1 || eq_k_29(ai) == 1) ? 1 : 0;
fn is_k409_c(ai:int) -> int = (eq_k_30(ai) == 1 || eq_k_31(ai) == 1 || eq_k_32(ai) == 1 || eq_k_33(ai) == 1 || eq_k_34(ai) == 1 || eq_k_35(ai) == 1 || eq_k_36(ai) == 1 || eq_k_37(ai) == 1 || eq_k_38(ai) == 1 || eq_k_39(ai) == 1 || eq_k_40(ai) == 1 || eq_k_41(ai) == 1 || eq_k_42(ai) == 1 || eq_k_43(ai) == 1 || eq_k_44(ai) == 1) ? 1 : 0;

fn parse_pos_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 || c0 == 45 ? 0 :
  (parse_i64_ok(ai) == 0 ? 0 : (parse_i64_val(ai) > 0 ? 1 : 0));

effect(write, exit_group)
fn do_ds(ai:int) -> int =
  sw_corrupt(ai) == 1 || eq_orm(ai) == 1 || eq_trq(ai) == 1 ?
    (let w = put_s500(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (sw_invalid(ai) == 1 ?
    (let w = put_s400(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (is_k409_a(ai) == 1 || is_k409_b(ai) == 1 || is_k409_c(ai) == 1 ?
    (let w = put_s409(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_s500(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn do_pm(ai:int) -> int =
  parse_pos_ok(ai) == 1 ?
    (let w = put_ok1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_ok0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_sr(ai:int) -> int =
  parse_pos_ok(ai) == 1 && parse_i64_val(ai) <= 9007199254740991 ?
    (let w = put_ok1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_ok0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn main(d:int) -> int =
  cli_argc() < 3 ? (let w = put_miss(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (eq_cmd_ds(1) == 1 ? do_ds(2) :
  (eq_cmd_pm(1) == 1 ? do_pm(2) :
  (eq_cmd_sr(1) == 1 ? do_sr(2) :
   (let w = put_unk(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));
