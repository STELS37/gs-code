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
  let c = cli_argv_byte(ai, pos) in c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);
fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d1_ok(ai, pos+1) in r1 != 2 ? r1 :
  (let r2 = d1_ok(ai, pos+2) in r2 != 2 ? r2 : (let r3 = d1_ok(ai, pos+3) in r3 != 2 ? r3 : d1_ok(ai, pos+4))));
fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d5_ok(ai, pos+5) in r1 != 2 ? r1 :
  (let r2 = d5_ok(ai, pos+10) in r2 != 2 ? r2 : (let r3 = d5_ok(ai, pos+15) in r3 == 1 ? 1 :
  (r3 == 2 && cli_argv_byte(ai, pos+20) == 0 ? 1 : 0))));
fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));
fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc : (let a0 = acc*10+(c0-48) in
  let c1 = cli_argv_byte(ai, pos+1) in c1 == 0 ? a0 : (let a1 = a0*10+(c1-48) in
  let c2 = cli_argv_byte(ai, pos+2) in c2 == 0 ? a1 : (let a2 = a1*10+(c2-48) in
  let c3 = cli_argv_byte(ai, pos+3) in c3 == 0 ? a2 : (let a3 = a2*10+(c3-48) in
  let c4 = cli_argv_byte(ai, pos+4) in c4 == 0 ? a3 : a3*10+(c4-48)))));
fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos+5, a0) in d5_ok(ai, pos+5) == 1 ? a1 :
  (let a2 = d5_acc(ai, pos+10, a1) in d5_ok(ai, pos+10) == 1 ? a2 : d5_acc(ai, pos+15, a2)));
fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

effect(write)
fn put_u_rec(v:int, p:int) -> int = p == 0 ? 0 : (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));
effect(write)
fn put_u64(v:int) -> int =
  (v >= 1000 ? put_u_rec(v, 1000) : 0) + (v >= 100 ? put_u_rec(v, 100) : 0) +
  (v >= 10 ? put_u_rec(v, 10) : 0) + sys_write_byte(1, 48 + (v % 10));
effect(write)
fn put_i64(v:int) -> int = v < 0 ? (sys_write_byte(1, 45) + put_u64(0 - v)) : put_u64(v);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);

fn is_js_ws(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 || (c >= 8192 && c <= 8202) ||
   c == 8232 || c == 8233 || c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

// state: pos | found_non_ws << 16
fn hnw_step(ai:int, st:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (let p = st & 65535 in
   let b0 = cli_argv_byte(ai, p) in
   b0 == 0 ? st :
   (let b1 = cli_argv_byte(ai, p + 1) in
    let b2 = cli_argv_byte(ai, p + 2) in
    let b3 = cli_argv_byte(ai, p + 3) in
    b0 < 128 ? (is_js_ws(b0) == 1 ? (p + 1) : (p | 65536)) :
    (((b0 & 224) == 192 && (b1 & 192) == 128) ?
      (let cp = ((b0 & 31) << 6) | (b1 & 63) in is_js_ws(cp) == 1 ? (p + 2) : (p | 65536)) :
    (((b0 & 240) == 224 && (b1 & 192) == 128 && (b2 & 192) == 128) ?
      (let cp = ((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63) in is_js_ws(cp) == 1 ? (p + 3) : (p | 65536)) :
    (((b0 & 248) == 240 && (b1 & 192) == 128 && (b2 & 192) == 128 && (b3 & 192) == 128) ?
      (let cp = ((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63) in is_js_ws(cp) == 1 ? (p + 4) : (p | 65536)) :
      (p | 65536))))));
fn hnw_8(ai:int, st:int) -> int =
  let s = hnw_step(ai,st) in let s = hnw_step(ai,s) in let s = hnw_step(ai,s) in let s = hnw_step(ai,s) in
  let s = hnw_step(ai,s) in let s = hnw_step(ai,s) in let s = hnw_step(ai,s) in hnw_step(ai,s);
fn hnw_64(ai:int) -> int =
  let s = hnw_8(ai,0) in let s = hnw_8(ai,s) in let s = hnw_8(ai,s) in let s = hnw_8(ai,s) in
  let s = hnw_8(ai,s) in let s = hnw_8(ai,s) in let s = hnw_8(ai,s) in hnw_8(ai,s);
fn has_non_ws(ai:int) -> int = (hnw_64(ai) >> 16) & 1;

fn rail_mask(p:int,c:int,r:int,sg:int,w:int,g:int,a:int,b:int,hr:int) -> int =
  p != 1 ? 1 :
  ((c==1?0:2) + (r==1?0:4) + (sg==1?0:8) + (w==1?0:16) + (g==1?0:32) + (a==1?0:64) + (b==1?0:128) + (hr==0?0:256));
fn rail_ok_at(base:int) -> int =
  (parse_i64_ok(base)==1 && parse_i64_ok(base+1)==1 && parse_i64_ok(base+2)==1 &&
   parse_i64_ok(base+3)==1 && parse_i64_ok(base+4)==1 && parse_i64_ok(base+5)==1 &&
   parse_i64_ok(base+6)==1 && parse_i64_ok(base+7)==1 && parse_i64_ok(base+8)==1) ? 1 : 0;
fn rail_mask_at(base:int) -> int =
  rail_mask(parse_i64_val(base),parse_i64_val(base+1),parse_i64_val(base+2),
            parse_i64_val(base+3),parse_i64_val(base+4),parse_i64_val(base+5),
            parse_i64_val(base+6),parse_i64_val(base+7),parse_i64_val(base+8));

effect(write)
fn err_args(fd:int) -> int =
  let w0 = put_u56(fd, 20075164072038981, 7) in
  w0 + put_u56(fd, 2643, 2);
effect(write)
fn err_unk(fd:int) -> int =
  let w0 = put_u56(fd, 21196751831716421, 7) in
  let w1 = put_u56(fd, 21747649822019406, 7) in
  w0 + w1 + put_u56(fd, 2628, 2);
effect(write)
fn p_m1(fd:int) -> int = put_u56(fd, 667949, 3);
fn is_gusd(ai:int) -> int = eq_u56(ai, 0, 1146312007, 4) == 1 && cli_argv_byte(ai, 4) == 0 ? 1 : 0;
fn sw_corrupt(ai:int) -> int = eq_u56(ai, 0, 23732225427263299, 7) == 1 && eq_u56(ai, 7, 95, 1) == 1 ? 1 : 0;
fn sw_invalid(ai:int) -> int = eq_u56(ai, 0, 19220890278841929, 7) == 1 && eq_u56(ai, 7, 95, 1) == 1 ? 1 : 0;
fn eq_orm(ai:int) -> int = eq_u56(ai, 0, 19506776220390735, 7) == 1 && eq_u56(ai, 7, 25123068947288671, 7) == 1 && eq_u56(ai, 14, 23715698409295199, 7) == 1 && eq_u56(ai, 21, 18499, 2) == 1 && cli_argv_byte(ai, 23) == 0 ? 1 : 0;
fn eq_trq(ai:int) -> int = eq_u56(ai, 0, 18930649490608724, 7) == 1 && eq_u56(ai, 7, 19512342682224980, 7) == 1 && eq_u56(ai, 14, 75064523969873, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn cf_0(ai:int) -> int = eq_u56(ai, 0, 26823966006988865, 7) == 1 && eq_u56(ai, 7, 25126320053832769, 7) == 1 && eq_u56(ai, 14, 19230798800835167, 7) == 1 && eq_u56(ai, 21, 17477, 2) == 1 && cli_argv_byte(ai, 23) == 0 ? 1 : 0;
fn cf_1(ai:int) -> int = eq_u56(ai, 0, 26823966006988865, 7) == 1 && eq_u56(ai, 7, 23185763701967180, 7) == 1 && eq_u56(ai, 14, 75064355799365, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn cf_2(ai:int) -> int = eq_u56(ai, 0, 26823966006988865, 7) == 1 && eq_u56(ai, 7, 23748679228604752, 7) == 1 && eq_u56(ai, 14, 21463898597052239, 7) == 1 && eq_u56(ai, 21, 76, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_3(ai:int) -> int = eq_u56(ai, 0, 26823966006988865, 7) == 1 && eq_u56(ai, 7, 19512248310515026, 7) == 1 && eq_u56(ai, 14, 68, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;
fn cf_4(ai:int) -> int = eq_u56(ai, 0, 26823966006988865, 7) == 1 && eq_u56(ai, 7, 26836120747526487, 7) == 1 && eq_u56(ai, 14, 75064541137987, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn cf_5(ai:int) -> int = eq_u56(ai, 0, 18379763950309441, 7) == 1 && eq_u56(ai, 7, 26832822381532238, 7) == 1 && eq_u56(ai, 14, 20621655526228304, 7) == 1 && eq_u56(ai, 21, 1414414672, 4) == 1 && cli_argv_byte(ai, 25) == 0 ? 1 : 0;
fn cf_6(ai:int) -> int = eq_u56(ai, 0, 20620650252288323, 7) == 1 && eq_u56(ai, 7, 21778333067461710, 7) == 1 && eq_u56(ai, 14, 20340227475067721, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_7(ai:int) -> int = eq_u56(ai, 0, 22322694252085571, 7) == 1 && eq_u56(ai, 7, 19226426725523284, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn cf_8(ai:int) -> int = eq_u56(ai, 0, 22322694252085571, 7) == 1 && eq_u56(ai, 7, 24007146216185684, 7) == 1 && eq_u56(ai, 14, 22866, 2) == 1 && cli_argv_byte(ai, 16) == 0 ? 1 : 0;
fn cf_9(ai:int) -> int = eq_u56(ai, 0, 20354568438366531, 7) == 1 && eq_u56(ai, 7, 22042198963213121, 7) == 1 && eq_u56(ai, 14, 361906129990, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn cf_10(ai:int) -> int = eq_u56(ai, 0, 19516740578001219, 7) == 1 && eq_u56(ai, 7, 18963613381907282, 7) == 1 && eq_u56(ai, 14, 23717880135044687, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_11(ai:int) -> int = eq_u56(ai, 0, 21766247012978499, 7) == 1 && eq_u56(ai, 7, 23164791746219589, 7) == 1 && eq_u56(ai, 14, 19512342866051397, 7) == 1 && eq_u56(ai, 21, 75064289677123, 6) == 1 && cli_argv_byte(ai, 27) == 0 ? 1 : 0;
fn cf_12(ai:int) -> int = eq_u56(ai, 0, 21766247012978499, 7) == 1 && eq_u56(ai, 7, 23443019727654469, 7) == 1 && eq_u56(ai, 14, 310367240525, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn cf_13(ai:int) -> int = eq_u56(ai, 0, 26832796593770307, 7) == 1 && eq_u56(ai, 7, 18963574793783376, 7) == 1 && eq_u56(ai, 14, 293220863820, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn cf_14(ai:int) -> int = eq_u56(ai, 0, 22317145220400452, 7) == 1 && eq_u56(ai, 7, 19514468707032910, 7) == 1 && eq_u56(ai, 14, 21765147502531672, 7) == 1 && eq_u56(ai, 21, 1212372033, 4) == 1 && cli_argv_byte(ai, 25) == 0 ? 1 : 0;
fn cf_15(ai:int) -> int = eq_u56(ai, 0, 22317145220400452, 7) == 1 && eq_u56(ai, 7, 19245114128752462, 7) == 1 && eq_u56(ai, 14, 21464946617963077, 7) == 1 && eq_u56(ai, 21, 69, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_16(ai:int) -> int = eq_u56(ai, 0, 23748713738753605, 7) == 1 && eq_u56(ai, 7, 20060943434468681, 7) == 1 && eq_u56(ai, 14, 22042224532604242, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_17(ai:int) -> int = eq_u56(ai, 0, 23748713738753605, 7) == 1 && eq_u56(ai, 7, 20075163754123087, 7) == 1 && eq_u56(ai, 14, 69, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;
fn cf_18(ai:int) -> int = eq_u56(ai, 0, 18963634940232006, 7) == 1 && eq_u56(ai, 7, 26832860884520527, 7) == 1 && eq_u56(ai, 14, 18951462886525261, 7) == 1 && eq_u56(ai, 21, 72, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_19(ai:int) -> int = eq_u56(ai, 0, 23185729208076614, 7) == 1 && eq_u56(ai, 7, 21778410158968901, 7) == 1 && eq_u56(ai, 14, 20340227475067721, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_20(ai:int) -> int = eq_u56(ai, 0, 22322694587569482, 7) == 1 && eq_u56(ai, 7, 21484819147087700, 7) == 1 && eq_u56(ai, 14, 23185763785329989, 7) == 1 && eq_u56(ai, 21, 1497645381, 4) == 1 && cli_argv_byte(ai, 25) == 0 ? 1 : 0;
fn cf_21(ai:int) -> int = eq_u56(ai, 0, 20070800184002893, 7) == 1 && eq_u56(ai, 7, 23724494402044767, 7) == 1 && eq_u56(ai, 14, 1414415693, 4) == 1 && cli_argv_byte(ai, 18) == 0 ? 1 : 0;
fn cf_22(ai:int) -> int = eq_u56(ai, 0, 22026861635587918, 7) == 1 && eq_u56(ai, 7, 22327049433599045, 7) == 1 && eq_u56(ai, 14, 82, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;
fn cf_23(ai:int) -> int = eq_u56(ai, 0, 20640321201914447, 7) == 1 && eq_u56(ai, 7, 19512260860792399, 7) == 1 && eq_u56(ai, 14, 18935043528934465, 7) == 1 && eq_u56(ai, 21, 293219881551, 5) == 1 && cli_argv_byte(ai, 26) == 0 ? 1 : 0;
fn cf_24(ai:int) -> int = eq_u56(ai, 0, 20640321201914447, 7) == 1 && eq_u56(ai, 7, 19226375321767503, 7) == 1 && eq_u56(ai, 14, 23449612033414991, 7) == 1 && eq_u56(ai, 21, 17477, 2) == 1 && cli_argv_byte(ai, 23) == 0 ? 1 : 0;
fn cf_25(ai:int) -> int = eq_u56(ai, 0, 22329171062178383, 7) == 1 && eq_u56(ai, 7, 22622813849280338, 7) == 1 && eq_u56(ai, 14, 22598551478751809, 7) == 1 && eq_u56(ai, 21, 5525057, 3) == 1 && cli_argv_byte(ai, 24) == 0 ? 1 : 0;
fn cf_26(ai:int) -> int = eq_u56(ai, 0, 20640312829759567, 7) == 1 && eq_u56(ai, 7, 26838276939664975, 7) == 1 && eq_u56(ai, 14, 18939415385493315, 7) == 1 && eq_u56(ai, 21, 84, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_27(ai:int) -> int = eq_u56(ai, 0, 19506776220390735, 7) == 1 && eq_u56(ai, 7, 22589875829034591, 7) == 1 && eq_u56(ai, 14, 21464946449663312, 7) == 1 && eq_u56(ai, 21, 69, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_28(ai:int) -> int = eq_u56(ai, 0, 20632650507440720, 7) == 1 && eq_u56(ai, 7, 22310599959658830, 7) == 1 && eq_u56(ai, 14, 92647969277518, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn cf_29(ai:int) -> int = eq_u56(ai, 0, 20632650507440720, 7) == 1 && eq_u56(ai, 7, 22322694587564366, 7) == 1 && eq_u56(ai, 14, 19226426725523284, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_30(ai:int) -> int = eq_u56(ai, 0, 24012549418996304, 7) == 1 && eq_u56(ai, 7, 19226426726309715, 7) == 1 && eq_u56(ai, 14, 19514541806145119, 7) == 1 && eq_u56(ai, 21, 83843370011986, 6) == 1 && cli_argv_byte(ai, 27) == 0 ? 1 : 0;
fn cf_31(ai:int) -> int = eq_u56(ai, 0, 20933955398750800, 7) == 1 && eq_u56(ai, 7, 20652484767732309, 7) == 1 && eq_u56(ai, 14, 75081602651726, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn cf_32(ai:int) -> int = eq_u56(ai, 0, 20933955398750800, 7) == 1 && eq_u56(ai, 7, 21778384674574933, 7) == 1 && eq_u56(ai, 14, 20340227475067721, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_33(ai:int) -> int = eq_u56(ai, 0, 26823966007379282, 7) == 1 && eq_u56(ai, 7, 25126320053832769, 7) == 1 && eq_u56(ai, 14, 19230798800835167, 7) == 1 && eq_u56(ai, 21, 17477, 2) == 1 && cli_argv_byte(ai, 23) == 0 ? 1 : 0;
fn cf_34(ai:int) -> int = eq_u56(ai, 0, 26823966007379282, 7) == 1 && eq_u56(ai, 7, 18963574793783376, 7) == 1 && eq_u56(ai, 14, 293220863820, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn cf_35(ai:int) -> int = eq_u56(ai, 0, 26823966007379282, 7) == 1 && eq_u56(ai, 7, 22059799537600592, 7) == 1 && eq_u56(ai, 14, 22031259414778959, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_36(ai:int) -> int = eq_u56(ai, 0, 18963570416242514, 7) == 1 && eq_u56(ai, 7, 23717880135044687, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn cf_37(ai:int) -> int = eq_u56(ai, 0, 22059795160059730, 7) == 1 && eq_u56(ai, 7, 22048847154861135, 7) == 1 && eq_u56(ai, 14, 68, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;
fn cf_38(ai:int) -> int = eq_u56(ai, 0, 23467170043613010, 7) == 1 && eq_u56(ai, 7, 19495776842764613, 7) == 1 && eq_u56(ai, 14, 20631516804434271, 7) == 1 && eq_u56(ai, 21, 68, 1) == 1 && cli_argv_byte(ai, 22) == 0 ? 1 : 0;
fn cf_39(ai:int) -> int = eq_u56(ai, 0, 23467170043613010, 7) == 1 && eq_u56(ai, 7, 19216522581200981, 7) == 1 && eq_u56(ai, 14, 17477, 2) == 1 && cli_argv_byte(ai, 16) == 0 ? 1 : 0;
fn cf_40(ai:int) -> int = eq_u56(ai, 0, 23748645020323666, 7) == 1 && eq_u56(ai, 7, 21463902723068485, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn cf_41(ai:int) -> int = eq_u56(ai, 0, 22322694251631954, 7) == 1 && eq_u56(ai, 7, 21484819147087700, 7) == 1 && eq_u56(ai, 14, 23185763785329989, 7) == 1 && eq_u56(ai, 21, 1497645381, 4) == 1 && cli_argv_byte(ai, 25) == 0 ? 1 : 0;
fn cf_42(ai:int) -> int = eq_u56(ai, 0, 20640321202046291, 7) == 1 && eq_u56(ai, 7, 26827324924055119, 7) == 1 && eq_u56(ai, 14, 297549316428, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn cf_43(ai:int) -> int = eq_u56(ai, 0, 22059799420163155, 7) == 1 && eq_u56(ai, 7, 21468318068070213, 7) == 1 && eq_u56(ai, 14, 25141713367027017, 7) == 1 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;
fn cf_44(ai:int) -> int = eq_u56(ai, 0, 23467174303716435, 7) == 1 && eq_u56(ai, 7, 22317149414837317, 7) == 1 && eq_u56(ai, 14, 23450664484167502, 7) == 1 && eq_u56(ai, 21, 5525320, 3) == 1 && cli_argv_byte(ai, 24) == 0 ? 1 : 0;
fn is_cf_g0(ai:int) -> int = (cf_0(ai) == 1 || cf_1(ai) == 1 || cf_2(ai) == 1 || cf_3(ai) == 1 || cf_4(ai) == 1 || cf_5(ai) == 1 || cf_6(ai) == 1 || cf_7(ai) == 1 || cf_8(ai) == 1 || cf_9(ai) == 1 || cf_10(ai) == 1 || cf_11(ai) == 1 || cf_12(ai) == 1 || cf_13(ai) == 1 || cf_14(ai) == 1) ? 1 : 0;
fn is_cf_g1(ai:int) -> int = (cf_15(ai) == 1 || cf_16(ai) == 1 || cf_17(ai) == 1 || cf_18(ai) == 1 || cf_19(ai) == 1 || cf_20(ai) == 1 || cf_21(ai) == 1 || cf_22(ai) == 1 || cf_23(ai) == 1 || cf_24(ai) == 1 || cf_25(ai) == 1 || cf_26(ai) == 1 || cf_27(ai) == 1 || cf_28(ai) == 1 || cf_29(ai) == 1) ? 1 : 0;
fn is_cf_g2(ai:int) -> int = (cf_30(ai) == 1 || cf_31(ai) == 1 || cf_32(ai) == 1 || cf_33(ai) == 1 || cf_34(ai) == 1 || cf_35(ai) == 1 || cf_36(ai) == 1 || cf_37(ai) == 1 || cf_38(ai) == 1 || cf_39(ai) == 1 || cf_40(ai) == 1 || cf_41(ai) == 1 || cf_42(ai) == 1 || cf_43(ai) == 1 || cf_44(ai) == 1) ? 1 : 0;
fn dispute_status(ai:int) -> int =
  (sw_corrupt(ai)==1 || eq_orm(ai)==1 || eq_trq(ai)==1) ? 500 :
  (sw_invalid(ai)==1 ? 400 :
  ((is_cf_g0(ai)==1 || is_cf_g1(ai)==1 || is_cf_g2(ai)==1) ? 409 : 500));
fn is_cmd_ds(ai:int) -> int = eq_u56(ai, 0, 28557020394383716, 7) == 1 && eq_u56(ai, 7, 32498765033403181, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn is_cmd_alp(ai:int) -> int = eq_u56(ai, 0, 30449275426272097, 7) == 1 && eq_u56(ai, 7, 31575196773214053, 7) == 1 && eq_u56(ai, 14, 128017497286002, 6) == 1 && cli_argv_byte(ai, 20) == 0 ? 1 : 0;
fn is_cmd_aig(ai:int) -> int = eq_u56(ai, 0, 29604850496140129, 7) == 1 && eq_u56(ai, 7, 30506424478299246, 7) == 1 && eq_u56(ai, 14, 431433803565, 5) == 1 && cli_argv_byte(ai, 19) == 0 ? 1 : 0;
fn is_cmd_rm(ai:int) -> int = eq_u56(ai, 0, 27423114600735090, 7) == 1 && eq_u56(ai, 7, 27507, 2) == 1 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;
fn is_cmd_pa(ai:int) -> int = eq_u56(ai, 0, 29107836896506480, 7) == 1 && eq_u56(ai, 7, 119212742636648, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;

effect(write, exit_group)
fn do_ds(argc:int) -> int =
  argc != 3 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let w = put_i64(dispute_status(2)) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_alp(argc:int) -> int =
  argc != 5 || parse_i64_ok(4) == 0 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v = is_gusd(2) == 1 ? 0 : ((parse_i64_val(4) != 0 && has_non_ws(3) == 1) ? 1 : 0) in
   let w = put_i64(v) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_aig(argc:int) -> int =
  argc != 5 || parse_i64_ok(4) == 0 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let lp = is_gusd(2) == 1 ? 0 : ((parse_i64_val(4) != 0 && has_non_ws(3) == 1) ? 1 : 0) in
   let v = (is_gusd(2) == 1 && lp == 0) ? 1 : 0 in
   let w = put_i64(v) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_rm(argc:int) -> int =
  argc != 11 || rail_ok_at(2) == 0 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let w = put_i64(rail_mask_at(2)) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_pa(argc:int) -> int =
  argc < 3 || parse_i64_ok(2) == 0 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let n = parse_i64_val(2) in
   (n < 0 || n > 4) ? (let w = p_m1(1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (n == 0 ? (let w = put_i64(1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (argc != 3 + n * 9 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
     ((rail_ok_at(3)==0 || (n>=2 && rail_ok_at(12)==0) || (n>=3 && rail_ok_at(21)==0) || (n>=4 && rail_ok_at(30)==0)) ?
       (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
       (let ok = (rail_mask_at(3)==0 && (n<2 || rail_mask_at(12)==0) && (n<3 || rail_mask_at(21)==0) && (n<4 || rail_mask_at(30)==0)) ? 1 : 0 in
        let w = put_i64(ok) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = err_args(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (is_cmd_ds(1)==1 ? do_ds(argc) :
  (is_cmd_alp(1)==1 ? do_alp(argc) :
  (is_cmd_aig(1)==1 ? do_aig(argc) :
  (is_cmd_rm(1)==1 ? do_rm(argc) :
  (is_cmd_pa(1)==1 ? do_pa(argc) :
   (let w = err_unk(2) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

