  let w0 = wr64(b, 203264, 2952335894860867) in
  (w0) != 999999999 ? b : b;

effect(mmap)
fn init_stateful_all(b:int) -> int =
  let _s0 = init_stateful_pool_0(b) in
  let _s1 = init_stateful_pool_1(b) in
  let _s2 = init_stateful_pool_2(b) in
  let _s3 = init_stateful_pool_3(b) in
  let _s4 = init_stateful_pool_4(b) in
  let _s5 = init_stateful_pool_5(b) in
  let _s6 = init_stateful_pool_6(b) in
  let _s7 = init_stateful_pool_7(b) in
  let _s8 = init_stateful_pool_8(b) in
  let _s9 = init_stateful_pool_9(b) in
  let _s10 = init_stateful_pool_10(b) in
  let _s11 = init_stateful_pool_11(b) in
  let _s12 = init_stateful_pool_12(b) in
  let _s13 = init_stateful_pool_13(b) in
  let _s14 = init_stateful_pool_14(b) in
  let _s15 = init_stateful_pool_15(b) in
  let _s16 = init_stateful_pool_16(b) in
  let _s17 = init_stateful_pool_17(b) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17) != 999999999 ? b : b;

effect(mmap)
fn step_count_lines(b:int, i:int) -> int =
  let base_off = rd64(b, 198016) in
  buf_byte(b, base_off + i) == 10 ? wr64(b, 198024, rd64(b, 198024) + 1) : b;

effect(mmap)
fn count_lines(b:int, start_off:int, n:int) -> int =
  let z0 = wr64(b, 198016, start_off) in
  let z1 = wr64(z0, 198024, 0) in
  let z2 = n > 0 ? iterate(step_count_lines, n, z1) : z1 in
  rd64(z2, 198024) + (n > 0 && buf_byte(z2, start_off + n - 1) != 10 ? 1 : 0);

effect(mmap)
fn step_skip_ws_buf(b:int, i:int) -> int =
  rd64(b, 198032) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 198040) + i) in
    is_ws(c) == 1 ? b : wr64(wr64(b, 198048, c), 198032, 1)
  );

effect(mmap)
fn is_json_container(b:int, start_off:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z0 = wr64(b, 198032, 0) in
    let z1 = wr64(z0, 198040, start_off) in
    let z2 = wr64(z1, 198048, 0) in
    let z3 = iterate(step_skip_ws_buf, n < 4096 ? n : 4096, z2) in
    let c = rd64(z3, 198048) in
    c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)
  );

effect(mmap)
fn init_wrk_pool_0(b:int) -> int =
  let w0 = wr64(b, 425984, 7310238724270485551) in
  let w1 = wr64(b, 425992, 8244250809394488940) in
  let w2 = wr64(b, 426000, 28271) in
  let w3 = wr64(b, 426008, 7957688122054633262) in
  let w4 = wr64(b, 426016, 6777190) in
  let w5 = wr64(b, 426024, 6864968314219615047) in
  let w6 = wr64(b, 426032, 5928228362266693443) in
  let w7 = wr64(b, 426040, 17246193399911263) in
  let w8 = wr64(b, 426048, 7306086967256770395) in
  let w9 = wr64(b, 426056, 93) in
  let w10 = wr64(b, 426064, 8243113893085146979) in
  let w11 = wr64(b, 426072, 435711603795) in
  let w12 = wr64(b, 426080, 8030604434708001583) in
  let w13 = wr64(b, 426088, 8315667409883325802) in
  let w14 = wr64(b, 426096, 7020598782617150253) in
  let w15 = wr64(b, 426104, 1702259060) in
  let w16 = wr64(b, 426112, 13845335215067975) in
  let w17 = wr64(b, 426120, 5289027441005584744) in
  let w18 = wr64(b, 426128, 100) in
  let w19 = wr64(b, 426136, 5289027441005584744) in
  let w20 = wr64(b, 426144, 29540) in
  let w21 = wr64(b, 426152, 125822818283105) in
  let w22 = wr64(b, 426160, 127978876068212) in
  let w23 = wr64(b, 426168, 111477796466547) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_1(b:int) -> int =
  let w0 = wr64(b, 426176, 8028075772644520047) in
  let w1 = wr64(b, 426184, 29550) in
  let w2 = wr64(b, 426192, 495739563879) in
  let w3 = wr64(b, 426200, 7234298801751879273) in
  let w4 = wr64(b, 426208, 32481117229639747) in
  let w5 = wr64(b, 426216, 7226438354537440626) in
  let w6 = wr64(b, 426224, 0) in
  let w7 = wr64(b, 426232, 7957695010998478194) in
  let w8 = wr64(b, 426240, 0) in
  let w9 = wr64(b, 426248, 7163384699739268467) in
  let w10 = wr64(b, 426256, 1752392008) in
  let w11 = wr64(b, 426264, 7009963262660011378) in
  let w12 = wr64(b, 426272, 26739) in
  let w13 = wr64(b, 426280, 32485566665614695) in
  let w14 = wr64(b, 426288, 8391166496534982478) in
  let w15 = wr64(b, 426296, 8029462264021479017) in
  let w16 = wr64(b, 426304, 6000800678356937070) in
  let w17 = wr64(b, 426312, 8223684461749105440) in
  let w18 = wr64(b, 426320, 7310016696002635621) in
  let w19 = wr64(b, 426328, 7813869003232787300) in
  let w20 = wr64(b, 426336, 4922226994437365881) in
  let w21 = wr64(b, 426344, 5497013113154920261) in
  let w22 = wr64(b, 426352, 4995142160301904453) in
  let w23 = wr64(b, 426360, 7017575154564886304) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_2(b:int) -> int =
  let w0 = wr64(b, 426368, 7237112173068492908) in
  let w1 = wr64(b, 426376, 7811898643973353061) in
  let w2 = wr64(b, 426384, 3343204121411023461) in
  let w3 = wr64(b, 426392, 8245937480552893984) in
  let w4 = wr64(b, 426400, 8242467422946664549) in
  let w5 = wr64(b, 426408, 11426315133285) in
  let w6 = wr64(b, 426416, 8247611994986671939) in
  let w7 = wr64(b, 426424, 8391086072769045605) in
  let w8 = wr64(b, 426432, 8316288277454090863) in
  let w9 = wr64(b, 426440, 8223638226258257761) in
  let w10 = wr64(b, 426448, 2334956331002586725) in
  let w11 = wr64(b, 426456, 7162249965381644148) in
  let w12 = wr64(b, 426464, 11430760751220) in
  let w13 = wr64(b, 426472, 7234316346693023813) in
  let w14 = wr64(b, 426480, 2334402177157656096) in
  let w15 = wr64(b, 426488, 2334666085450539368) in
  let w16 = wr64(b, 426496, 8751735924676977769) in
  let w17 = wr64(b, 426504, 2333181766412412960) in
  let w18 = wr64(b, 426512, 7306638986300385607) in
  let w19 = wr64(b, 426520, 2860265203721586) in
  let w20 = wr64(b, 426528, 8462098911921119297) in
  let w21 = wr64(b, 426536, 7164770849078210162) in
  let w22 = wr64(b, 426544, 8223699814931656552) in
  let w23 = wr64(b, 426552, 4279657087978795365) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_3(b:int) -> int =
  let w0 = wr64(b, 426560, 7142837004523299104) in
  let w1 = wr64(b, 426568, 8245845127095741807) in
  let w2 = wr64(b, 426576, 2335225732524040736) in
  let w3 = wr64(b, 426584, 8007528159402554217) in
  let w4 = wr64(b, 426592, 681326) in
  let w5 = wr64(b, 426600, 8027775661514969927) in
  let w6 = wr64(b, 426608, 7306930285074129010) in
  let w7 = wr64(b, 426616, 7309955058905397860) in
  let w8 = wr64(b, 426624, 7142820508308890721) in
  let w9 = wr64(b, 426632, 7647240184772326005) in
  let w10 = wr64(b, 426640, 6998712986654373231) in
  let w11 = wr64(b, 426648, 7307502048463840366) in
  let w12 = wr64(b, 426656, 751654054884614263) in
  let w13 = wr64(b, 426664, 0) in
  let w14 = wr64(b, 426672, 8007533644114589011) in
  let w15 = wr64(b, 426680, 8030798102579406190) in
  let w16 = wr64(b, 426688, 2338053341489361525) in
  let w17 = wr64(b, 426696, 8388345085396285541) in
  let w18 = wr64(b, 426704, 7598819836007117600) in
  let w19 = wr64(b, 426712, 8386109761144168547) in
  let w20 = wr64(b, 426720, 44886290281) in
  let w21 = wr64(b, 426728, 7959303600702847045) in
  let w22 = wr64(b, 426736, 2329283636747399529) in
  let w23 = wr64(b, 426744, 2334666085450539368) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_4(b:int) -> int =
  let w0 = wr64(b, 426752, 7598814420070130793) in
  let w1 = wr64(b, 426760, 8223684461508719461) in
  let w2 = wr64(b, 426768, 748834980120326501) in
  let w3 = wr64(b, 426776, 0) in
  let w4 = wr64(b, 426784, 8388345085396285509) in
  let w5 = wr64(b, 426792, 2339450035074593312) in
  let w6 = wr64(b, 426800, 2338328528881215087) in
  let w7 = wr64(b, 426808, 6000800712750102629) in
  let w8 = wr64(b, 426816, 7142757823248687648) in
  let w9 = wr64(b, 426824, 7310575179021971041) in
  let w10 = wr64(b, 426832, 7810775711705096480) in
  let w11 = wr64(b, 426840, 7575175998026834789) in
  let w12 = wr64(b, 426848, 8244249722772136051) in
  let w13 = wr64(b, 426856, 681061) in
  let w14 = wr64(b, 426864, 7453010377956549970) in
  let w15 = wr64(b, 426872, 8079569273673249568) in
  let w16 = wr64(b, 426880, 8389765627373974625) in
  let w17 = wr64(b, 426888, 8079571455415576929) in
  let w18 = wr64(b, 426896, 8247252502062658145) in
  let w19 = wr64(b, 426904, 751082386332415585) in
  let w20 = wr64(b, 426912, 0) in
  let w21 = wr64(b, 426920, 7018360988809241211) in
  let w22 = wr64(b, 426928, 8246765065116939116) in
  let w23 = wr64(b, 426936, 5931055038786073199) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_5(b:int) -> int =
  let w0 = wr64(b, 426944, 5931038688183148363) in
  let w1 = wr64(b, 426952, 6864687921572696159) in
  let w2 = wr64(b, 426960, 5644522459317097555) in
  let w3 = wr64(b, 426968, 4995708387264058707) in
  let w4 = wr64(b, 426976, 8245937480582046276) in
  let w5 = wr64(b, 426984, 574235237) in
  let w6 = wr64(b, 426992, 687394) in
  let w7 = wr64(b, 427000, 7953752912690154107) in
  let w8 = wr64(b, 427008, 4189020869821362020) in
  let w9 = wr64(b, 427016, 8736) in
  let w10 = wr64(b, 427024, 8391088052093201442) in
  let w11 = wr64(b, 427032, 2459029316184667233) in
  let w12 = wr64(b, 427040, 7305792289550659438) in
  let w13 = wr64(b, 427048, 755771455297647728) in
  let w14 = wr64(b, 427056, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14;

effect(mmap)
fn init_wrk_pool(b:int) -> int =
  let p0 = init_wrk_pool_0(b) in
  let p1 = init_wrk_pool_1(b) in
  let p2 = init_wrk_pool_2(b) in
  let p3 = init_wrk_pool_3(b) in
  let p4 = init_wrk_pool_4(b) in
  let p5 = init_wrk_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;


effect(mmap)
fn init_gso_pool_0(b:int) -> int =
  let w0 = wr64(b, 428032, 7022364309382498939) in
  let w1 = wr64(b, 428040, 6999192204945356148) in
  let w2 = wr64(b, 428048, 2478217237130404718) in
  let w3 = wr64(b, 428056, 7164770856388790828) in
  let w4 = wr64(b, 428064, 755232796572807016) in
  let w5 = wr64(b, 428072, 8531350560016703520) in
  let w6 = wr64(b, 428080, 2322206415573840745) in
  let w7 = wr64(b, 428088, 0) in
  let w8 = wr64(b, 428096, 8296228785919887916) in
  let w9 = wr64(b, 428104, 5216128742214167909) in
  let w10 = wr64(b, 428112, 9605583265624929) in
  let w11 = wr64(b, 428120, 2459000718892870690) in
  let w12 = wr64(b, 428128, 7009963262660011378) in
  let w13 = wr64(b, 428136, 37521809631347) in
  let w14 = wr64(b, 428144, 2459000718892870690) in
  let w15 = wr64(b, 428152, 2482443763955164519) in
  let w16 = wr64(b, 428160, 2236474) in
  let w17 = wr64(b, 428168, 755771844994271778) in
  let w18 = wr64(b, 428176, 0) in
  let w19 = wr64(b, 428184, 7022364309382498939) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_1(b:int) -> int =
  let w0 = wr64(b, 428192, 7575652957248779636) in
  let w1 = wr64(b, 428200, 7234316346693022574) in
  let w2 = wr64(b, 428208, 8027140907206323234) in
  let w3 = wr64(b, 428216, 2459029316200131954) in
  let w4 = wr64(b, 428224, 0) in
  let w5 = wr64(b, 428232, 7953675938284842018) in
  let w6 = wr64(b, 428240, 8872155185543080035) in
  let w7 = wr64(b, 428248, 7309942666549010442) in
  let w8 = wr64(b, 428256, 4189032028197579126) in
  let w9 = wr64(b, 428264, 32) in
  let w10 = wr64(b, 428272, 2308706674902305314) in
  let w11 = wr64(b, 428280, 8386658438686384672) in
  let w12 = wr64(b, 428288, 2322206441327652675) in
  let w13 = wr64(b, 428296, 0) in
  let w14 = wr64(b, 428304, 7449358550517680684) in
  let w15 = wr64(b, 428312, 2322206377103676261) in
  let w16 = wr64(b, 428320, 0) in
  let w17 = wr64(b, 428328, 8387229874382703148) in
  let w18 = wr64(b, 428336, 7954848298267927649) in
  let w19 = wr64(b, 428344, 35434057462887) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_2(b:int) -> int =
  let w0 = wr64(b, 428352, 8243124581911497260) in
  let w1 = wr64(b, 428360, 2322206372456392297) in
  let w2 = wr64(b, 428368, 2952233372447348) in
  let w3 = wr64(b, 428376, 3544414555399148359) in
  let w4 = wr64(b, 428384, 0) in
  let w5 = wr64(b, 428392, 1852797802) in
  let w6 = wr64(b, 428400, 37814744476450) in
  let w7 = wr64(b, 428408, 7881706611452047394) in
  let w8 = wr64(b, 428416, 8319383698887831341) in
  let w9 = wr64(b, 428424, 34) in
  let w10 = wr64(b, 428432, 8028074707559739938) in
  let w11 = wr64(b, 428440, 8814) in
  let w12 = wr64(b, 428448, 5216420091136406050) in
  let w13 = wr64(b, 428456, 577270625) in
  let w14 = wr64(b, 428464, 7598819836007117602) in
  let w15 = wr64(b, 428472, 37832007698531) in
  let w16 = wr64(b, 428480, 8316305066397361954) in
  let w17 = wr64(b, 428488, 34) in
  let w18 = wr64(b, 428496, 8027775661514969927) in
  let w19 = wr64(b, 428504, 7306930285074129010) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_3(b:int) -> int =
  let w0 = wr64(b, 428512, 7309955058905397860) in
  let w1 = wr64(b, 428520, 7142820508308890721) in
  let w2 = wr64(b, 428528, 7647240184772326005) in
  let w3 = wr64(b, 428536, 6998712986654373231) in
  let w4 = wr64(b, 428544, 7307502048463840366) in
  let w5 = wr64(b, 428552, 751654054884614263) in
  let w6 = wr64(b, 428560, 0) in
  let w7 = wr64(b, 428568, 2334106421097295433) in
  let w8 = wr64(b, 428576, 8462952472512590447) in
  let w9 = wr64(b, 428584, 8028264827789014128) in
  let w10 = wr64(b, 428592, 7309940795038921333) in
  let w11 = wr64(b, 428600, 44634894179) in
  let w12 = wr64(b, 428608, 7235433442196877134) in
  let w13 = wr64(b, 428616, 7809644666712713760) in
  let w14 = wr64(b, 428624, 8028074707559739936) in
  let w15 = wr64(b, 428632, 2334111957543952494) in
  let w16 = wr64(b, 428640, 7596848471615762025) in
  let w17 = wr64(b, 428648, 170881908) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(mmap)
fn init_gso_pool(b:int) -> int =
  let p0 = init_gso_pool_0(b) in
  let p1 = init_gso_pool_1(b) in
  let p2 = init_gso_pool_2(b) in
  let p3 = init_gso_pool_3(b) in
  p0 + p1 + p2 + p3;

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_load_w_ptr_step(acc:int, i:int, c:int) -> int =
  let ptr = rd_u64_le(c, 920) in
  let w = s256_get_u32(ptr, i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_compress_ptr(c:int, ptr:int) -> int =
  let _wp = wr_u64_le(c, 920, ptr) in
  let _l = iterate(s256_load_w_ptr_step, 16, 0, c + (_wp & 0)) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_wp + _l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

effect(mmap)
fn init_prp_pool_0(b:int) -> int =
  let w0 = wr64(b, 429056, 7022078772697526319) in
  let w1 = wr64(w0, 429064, 29548) in
  let w2 = wr64(w1, 429072, 7022078772697526319) in
  let w3 = wr64(w2, 429080, 3346294868894774124) in
  let w4 = wr64(w3, 429088, 0) in
  let w5 = wr64(w4, 429096, 7022078772697526319) in
  let w6 = wr64(w5, 429104, 3109740) in
  let w7 = wr64(w6, 429112, 474316237358) in
  let w8 = wr64(w7, 429120, 4189021028785791611) in
  let w9 = wr64(w8, 429128, 8246140857220036386) in
  let w10 = wr64(w9, 429136, 3180223452681302127) in
  let w11 = wr64(w10, 429144, 2482456962322952994) in
  let w12 = wr64(w11, 429152, 8317990660740227642) in
  let w13 = wr64(w12, 429160, 7953752912891634789) in
  let w14 = wr64(w13, 429168, 4189020869821362020) in
  let w15 = wr64(w14, 429176, 34) in
  let w16 = wr64(w15, 429184, 8027775661515090978) in
  let w17 = wr64(w16, 429192, 8531350561545134706) in
  let w18 = wr64(w17, 429200, 16363406360146793) in
  let w19 = wr64(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_1(b:int) -> int =
  let w0 = wr64(b, 429216, 975336563) in
  let w1 = wr64(w0, 429224, 2685) in
  let w2 = wr64(w1, 429232, 7022364309382498939) in
  let w3 = wr64(w2, 429240, 8080056115514275188) in
  let w4 = wr64(w3, 429248, 2478217241425899378) in
  let w5 = wr64(w4, 429256, 7164770856388790828) in
  let w6 = wr64(w5, 429264, 755232796572807016) in
  let w7 = wr64(w6, 429272, 8531350560016703520) in
  let w8 = wr64(w7, 429280, 2322206415573840745) in
  let w9 = wr64(w8, 429288, 0) in
  let w10 = wr64(w9, 429296, 2314861394662531082) in
  let w11 = wr64(w10, 429304, 7378707516632426530) in
  let w12 = wr64(w11, 429312, 37521809630281) in
  let w13 = wr64(w12, 429320, 175966754) in
  let w14 = wr64(w13, 429328, 8027775661514969927) in
  let w15 = wr64(w14, 429336, 7306930285074129010) in
  let w16 = wr64(w15, 429344, 7309955058905397860) in
  let w17 = wr64(w16, 429352, 7142820508308890721) in
  let w18 = wr64(w17, 429360, 7647240184772326005) in
  let w19 = wr64(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_2(b:int) -> int =
  let w0 = wr64(b, 429376, 7307502048463840366) in
  let w1 = wr64(w0, 429384, 751654054884614263) in
  let w2 = wr64(w1, 429392, 0) in
  let w3 = wr64(w2, 429400, 2334106421097295433) in
  let w4 = wr64(w3, 429408, 8462952472512590447) in
  let w5 = wr64(w4, 429416, 8028264827789014128) in
  let w6 = wr64(w5, 429424, 7309940795038921333) in
  let w7 = wr64(w6, 429432, 44634894179) in
  let w8 = wr64(w7, 429440, 8367798494427701574) in
  let w9 = wr64(w8, 429448, 7163377007770804335) in
  let w10 = wr64(w9, 429456, 8243117977749974113) in
  let w11 = wr64(w10, 429464, 2329283636998924659) in
  let w12 = wr64(w11, 429472, 8030604370098941815) in
  let w13 = wr64(w12, 429480, 11460607700848) in
  let w14 = wr64(w13, 429488, 3978425819141910832) in
  let w15 = wr64(w14, 429496, 7378413942531504440) in
  let w16 = wr64(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

effect(mmap)
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 772112) + i) in
  let _w = buf_set_byte(b, rd64(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
fn init_rvc_pool_0(b:int) -> int =
  let w0 = wr64(b, 429568, 8320230340222612015) in
  let w1 = wr64(w0, 429576, 0) in
  let w2 = wr64(w1, 429584, 8320230340222612015) in
  let w3 = wr64(w2, 429592, 47) in
  let w4 = wr64(w3, 429600, 8320230340222612015) in
  let w5 = wr64(w4, 429608, 51060407545391) in
  let w6 = wr64(w5, 429616, 8390321989971440175) in
  let w7 = wr64(w6, 429624, 115) in
  let w8 = wr64(w7, 429632, 8390321989971440175) in
  let w9 = wr64(w8, 429640, 12147) in
  let w10 = wr64(w9, 429648, 8390321989971440175) in
  let w11 = wr64(w10, 429656, 13071464331620211) in
  let w12 = wr64(w11, 429664, 8319683848551211643) in
  let w13 = wr64(w12, 429672, 7307502048463960610) in
  let w14 = wr64(w13, 429680, 7309942718126646647) in
  let w15 = wr64(w14, 429688, 4189020870106507638) in
  let w16 = wr64(w15, 429696, 34) in
  let w17 = wr64(w16, 429704, 7953758699403750434) in
  let w18 = wr64(w17, 429712, 2479358456530954612) in
  let w19 = wr64(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_1(b:int) -> int =
  let w0 = wr64(b, 429728, 8316308364994948130) in
  let w1 = wr64(w0, 429736, 249685765993) in
  let w2 = wr64(w1, 429744, 8245924219001578028) in
  let w3 = wr64(w2, 429752, 7599372962113468962) in
  let w4 = wr64(w3, 429760, 63919556094323) in
  let w5 = wr64(w4, 429768, 8319683848551211643) in
  let w6 = wr64(w5, 429776, 7307502048463960610) in
  let w7 = wr64(w6, 429784, 7953675989863916919) in
  let w8 = wr64(w7, 429792, 2484643539048163427) in
  let w9 = wr64(w8, 429800, 7957695010998478194) in
  let w10 = wr64(w9, 429808, 14882) in
  let w11 = wr64(w10, 429816, 8026661800519019645) in
  let w12 = wr64(w11, 429824, 6573604485099775590) in
  let w13 = wr64(w12, 429832, 7953758699403750493) in
  let w14 = wr64(w13, 429840, 2479358456530954612) in
  let w15 = wr64(w14, 429848, 8762) in
  let w16 = wr64(w15, 429856, 7307502048463957026) in
  let w17 = wr64(w16, 429864, 37633080445303) in
  let w18 = wr64(w17, 429872, 687394) in
  let w19 = wr64(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_2(b:int) -> int =
  let w0 = wr64(b, 429888, 8098988783378250274) in
  let w1 = wr64(w0, 429896, 7309942718126646644) in
  let w2 = wr64(w1, 429904, 4189020870106507638) in
  let w3 = wr64(w2, 429912, 34) in
  let w4 = wr64(w3, 429920, 8319683848551211643) in
  let w5 = wr64(w4, 429928, 8098988783378250274) in
  let w6 = wr64(w5, 429936, 7309942718126646644) in
  let w7 = wr64(w6, 429944, 4189032028197579126) in
  let w8 = wr64(w7, 429952, 8389750278319186476) in
  let w9 = wr64(w8, 429960, 4189025448170644329) in
  let w10 = wr64(w9, 429968, 34) in
  let w11 = wr64(w10, 429976, 7594585633987898402) in
  let w12 = wr64(w11, 429984, 2484679924669183088) in
  let w13 = wr64(w12, 429992, 7226438354537440626) in
  let w14 = wr64(w13, 430000, 2243106) in
  let w15 = wr64(w14, 430008, 8463496752511724578) in
  let w16 = wr64(w15, 430016, 7305792289362289267) in
  let w17 = wr64(w16, 430024, 9033514014241813616) in
  let w18 = wr64(w17, 430032, 10) in
  let w19 = wr64(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_3(b:int) -> int =
  let w0 = wr64(b, 430048, 8804) in
  let w1 = wr64(w0, 430056, 7598819836007117602) in
  let w2 = wr64(w1, 430064, 2466321577946466403) in
  let w3 = wr64(w2, 430072, 8245940423039799877) in
  let w4 = wr64(w3, 430080, 8603398620390236267) in
  let w5 = wr64(w4, 430088, 2334102023183623712) in
  let w6 = wr64(w5, 430096, 7598542776302595956) in
  let w7 = wr64(w6, 430104, 7596850692080301171) in
  let w8 = wr64(w7, 430112, 11516626362723) in
  let w9 = wr64(w8, 430120, 8245940423039799877) in
  let w10 = wr64(w9, 430128, 8317990652099108971) in
  let w11 = wr64(w10, 430136, 7956017156253884517) in
  let w12 = wr64(w11, 430144, 8533873931993423975) in
  let w13 = wr64(w12, 430152, 8531350552572423265) in
  let w14 = wr64(w13, 430160, 11425845568873) in
  let w15 = wr64(w14, 430168, 8245940423039799877) in
  let w16 = wr64(w15, 430176, 8317990652099108971) in
  let w17 = wr64(w16, 430184, 8603398620390236261) in
  let w18 = wr64(w17, 430192, 2334116329619288608) in
  let w19 = wr64(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_4(b:int) -> int =
  let w0 = wr64(b, 430208, 7309462460549853807) in
  let w1 = wr64(w0, 430216, 174351730) in
  let w2 = wr64(w1, 430224, 8245940423039799877) in
  let w3 = wr64(w2, 430232, 8317990652099108971) in
  let w4 = wr64(w3, 430240, 7234307576302018661) in
  let w5 = wr64(w4, 430248, 8318822993961645088) in
  let w6 = wr64(w5, 430256, 7305794561370256233) in
  let w7 = wr64(w6, 430264, 7885649433054179433) in
  let w8 = wr64(w7, 430272, 2948256348857193) in
  let w9 = wr64(w8, 430280, 8245940423039799877) in
  let w10 = wr64(w9, 430288, 8603398620390236267) in
  let w11 = wr64(w10, 430296, 7310309148815483695) in
  let w12 = wr64(w11, 430304, 2338053650694168864) in
  let w13 = wr64(w12, 430312, 7521983764435790189) in
  let w14 = wr64(w13, 430320, 7809651266651582240) in
  let w15 = wr64(w14, 430328, 2661) in
  let w16 = wr64(w15, 430336, 8245940423039799877) in
  let w17 = wr64(w16, 430344, 8603398620390236267) in
  let w18 = wr64(w17, 430352, 7310309148815483695) in
  let w19 = wr64(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_5(b:int) -> int =
  let w0 = wr64(b, 430368, 7020677651336489059) in
  let w1 = wr64(w0, 430376, 7308324465885667702) in
  let w2 = wr64(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Pure-GS zero-libc work review & compose atomic write-path (RVC_STR_BASE=429568, end=430392) ---
// Scratch:
//   757376 = reviewId (64-hex)
//   757440 = semanticHash (64-hex)
//   757504 = dir_path cstr
//   758528 = tmp_path cstr
//   759808 = final_path cstr
//   761088 = review_path cstr (compose check)
//   762368 = read buffer for review verification (8192 B)
//   770560 = reviewId parse found flag/offset, 770568 = req_len

effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

effect(mmap)
fn init_evj_pool_0(b:int) -> int =
  let w0 = wr64(b, 327680, 8319390330368516911) in
  let w1 = wr64(b, 327688, 0) in
  let w2 = wr64(b, 327696, 8030036210248868655) in
  let w3 = wr64(b, 327704, 1937010281) in
  let w4 = wr64(b, 327712, 8319390330368516911) in
  let w5 = wr64(b, 327720, 8101259258016247343) in
  let w6 = wr64(b, 327728, 3347416341751489375) in
  let w7 = wr64(b, 327736, 1852797802) in
  let w8 = wr64(b, 327744, 8319390330368516911) in
  let w9 = wr64(b, 327752, 47) in
  let w10 = wr64(b, 327760, 474316237358) in
  let w11 = wr64(b, 327768, 3415246321998459751) in
  let w12 = wr64(b, 327776, 7650882901222121838) in
  let w13 = wr64(b, 327784, 8515581636148098415) in
  let w14 = wr64(b, 327792, 49) in
  let w15 = wr64(b, 327800, 2466321560683244322) in
  let w16 = wr64(b, 327808, 8028075858443859557) in
  let w17 = wr64(b, 327816, 8814) in
  let w18 = wr64(b, 327824, 7598819853036233339) in
  let w19 = wr64(b, 327832, 7161956107058051444) in
  let w20 = wr64(b, 327840, 3977353778967165233) in
  let w21 = wr64(b, 327848, 7306357439415412272) in
  let w22 = wr64(b, 327856, 7364340201494438710) in
  let w23 = wr64(b, 327864, 3617579292817516084) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_1(b:int) -> int =
  let w0 = wr64(b, 327872, 3761130432169587043) in
  let w1 = wr64(b, 327880, 7365746459787223858) in
  let w2 = wr64(b, 327888, 3905526012853773878) in
  let w3 = wr64(b, 327896, 2462380725318793526) in
  let w4 = wr64(b, 327904, 7287451066427140459) in
  let w5 = wr64(b, 327912, 7957695015494119286) in
  let w6 = wr64(b, 327920, 8028925695094828066) in
  let w7 = wr64(b, 327928, 7166109344728245345) in
  let w8 = wr64(b, 327936, 7431566254452598120) in
  let w9 = wr64(b, 327944, 7291157803776028019) in
  let w10 = wr64(b, 327952, 7957695015494119286) in
  let w11 = wr64(b, 327960, 3271139882960249389) in
  let w12 = wr64(b, 327968, 8246128492188676470) in
  let w13 = wr64(b, 327976, 4189037551625533029) in
  let w14 = wr64(b, 327984, 7309942719368689006) in
  let w15 = wr64(b, 327992, 7526466365816991587) in
  let w16 = wr64(b, 328000, 3904673900015008290) in
  let w17 = wr64(b, 328008, 3558178396086612788) in
  let w18 = wr64(b, 328016, 3761688996223465059) in
  let w19 = wr64(b, 328024, 3762869854494863970) in
  let w20 = wr64(b, 328032, 3617570505230923110) in
  let w21 = wr64(b, 328040, 7003210006186438758) in
  let w22 = wr64(b, 328048, 3546975261644173409) in
  let w23 = wr64(b, 328056, 7004050939358556982) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_2(b:int) -> int =
  let w0 = wr64(b, 328064, 7309942718126581048) in
  let w1 = wr64(b, 328072, 4189032028197579126) in
  let w2 = wr64(b, 328080, 7882821499124591664) in
  let w3 = wr64(b, 328088, 7146495070499906145) in
  let w4 = wr64(b, 328096, 7598805597150340207) in
  let w5 = wr64(b, 328104, 7958552612900267382) in
  let w6 = wr64(b, 328112, 35221967920262241) in
  let w7 = wr64(b, 328120, 7018360988809241211) in
  let w8 = wr64(b, 328128, 8246765065116939116) in
  let w9 = wr64(b, 328136, 5716832790299964015) in
  let w10 = wr64(b, 328144, 5359088184033826124) in
  let w11 = wr64(b, 328152, 5287028330926855503) in
  let w12 = wr64(b, 328160, 3180179368479643214) in
  let w13 = wr64(b, 328168, 2466321577963253794) in
  let w14 = wr64(b, 328176, 0) in
  let w15 = wr64(b, 328184, 7018360988809241211) in
  let w16 = wr64(b, 328192, 8246765065116939116) in
  let w17 = wr64(b, 328200, 5716832790299964015) in
  let w18 = wr64(b, 328208, 5935548936337249612) in
  let w19 = wr64(b, 328216, 5714609724223079237) in
  let w20 = wr64(b, 328224, 2469184624015073108) in
  let w21 = wr64(b, 328232, 9634068596073004) in
  let w22 = wr64(b, 328240, 7018360988809241211) in
  let w23 = wr64(b, 328248, 8246765065116939116) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_3(b:int) -> int =
  let w0 = wr64(b, 328256, 6218988546798285423) in
  let w1 = wr64(b, 328264, 5856177459586223169) in
  let w2 = wr64(b, 328272, 5715994125360383317) in
  let w3 = wr64(b, 328280, 175972942) in
  let w4 = wr64(b, 328288, 7018360988809241211) in
  let w5 = wr64(b, 328296, 8246765065116939116) in
  let w6 = wr64(b, 328304, 6218988546798285423) in
  let w7 = wr64(b, 328312, 4995988831246830657) in
  let w8 = wr64(b, 328320, 2472000464621623634) in
  let w9 = wr64(b, 328328, 2685) in
  let w10 = wr64(b, 328336, 7018360988809241211) in
  let w11 = wr64(b, 328344, 8246765065116939116) in
  let w12 = wr64(b, 328352, 5716832790299964015) in
  let w13 = wr64(b, 328360, 5359088184033826124) in
  let w14 = wr64(b, 328368, 6295834647457846607) in
  let w15 = wr64(b, 328376, 5278577613253921106) in
  let w16 = wr64(b, 328384, 11532562089292) in
  let w17 = wr64(b, 328392, 7310583690417932923) in
  let w18 = wr64(b, 328400, 100193972417389) in
  let w19 = wr64(b, 328408, 7598532953533194875) in
  let w20 = wr64(b, 328416, 975335023) in
  let w21 = wr64(b, 328424, 2482439370538361388) in
  let w22 = wr64(b, 328432, 58) in
  let w23 = wr64(b, 328440, 3918467535517131308) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_4(b:int) -> int =
  let w0 = wr64(b, 328448, 574235188) in
  let w1 = wr64(b, 328456, 32034) in
  let w2 = wr64(b, 328464, 44) in
  let w3 = wr64(b, 328472, 8031081556880272477) in
  let w4 = wr64(b, 328480, 35434057720180) in
  let w5 = wr64(b, 328488, 7378707231851678252) in
  let w6 = wr64(b, 328496, 3184080370609186163) in
  let w7 = wr64(b, 328504, 7020378935013679114) in
  let w8 = wr64(b, 328512, 2322206385492291177) in
  let w9 = wr64(b, 328520, 7309942666547571760) in
  let w10 = wr64(b, 328528, 4189032028197579126) in
  let w11 = wr64(b, 328536, 32) in
  let w12 = wr64(b, 328544, 687370) in
  let w13 = wr64(b, 328552, 7521982393043913339) in
  let w14 = wr64(b, 328560, 7431537769171742053) in
  let w15 = wr64(b, 328568, 8227906526269091187) in
  let w16 = wr64(b, 328576, 3271974472196125541) in
  let w17 = wr64(b, 328584, 3564086128738919788) in
  let w18 = wr64(b, 328592, 8531262590495108130) in
  let w19 = wr64(b, 328600, 2482168890276539489) in
  let w20 = wr64(b, 328608, 3834926340430241850) in
  let w21 = wr64(b, 328616, 3474865974181771364) in
  let w22 = wr64(b, 328624, 4051323458034937909) in
  let w23 = wr64(b, 328632, 7365416614821705828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_5(b:int) -> int =
  let w0 = wr64(b, 328640, 7076898162278031922) in
  let w1 = wr64(b, 328648, 4122027539569074483) in
  let w2 = wr64(b, 328656, 7004846963516716342) in
  let w3 = wr64(b, 328664, 4051099157726770788) in
  let w4 = wr64(b, 328672, 2314861393137252665) in
  let w5 = wr64(b, 328680, 8317129738655724322) in
  let w6 = wr64(b, 328688, 2112034) in
  let w7 = wr64(b, 328696, 8316288284646967852) in
  let w8 = wr64(b, 328704, 8314000554266093940) in
  let w9 = wr64(b, 328712, 138414289765) in
  let w10 = wr64(b, 328720, 8247607290817940012) in
  let w11 = wr64(b, 328728, 7310293562496542066) in
  let w12 = wr64(b, 328736, 540680819) in
  let w13 = wr64(b, 328744, 8390052320731204140) in
  let w14 = wr64(b, 328752, 733013754326969441) in
  let w15 = wr64(b, 328760, 7310299210289651744) in
  let w16 = wr64(b, 328768, 2308706344191533684) in
  let w17 = wr64(b, 328776, 7955997339208000032) in
  let w18 = wr64(b, 328784, 3184080370608336489) in
  let w19 = wr64(b, 328792, 7882834717674840074) in
  let w20 = wr64(b, 328800, 733063485318636147) in
  let w21 = wr64(b, 328808, 7309464668146376736) in
  let w22 = wr64(b, 328816, 7310294712166922786) in
  let w23 = wr64(b, 328824, 7165064418548872818) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_6(b:int) -> int =
  let w0 = wr64(b, 328832, 7956003940567379041) in
  let w1 = wr64(b, 328840, 8295744237529621861) in
  let w2 = wr64(b, 328848, 7431066294489605993) in
  let w3 = wr64(b, 328856, 7070761801812897650) in
  let w4 = wr64(b, 328864, 7956018255764922489) in
  let w5 = wr64(b, 328872, 7307217257604609123) in
  let w6 = wr64(b, 328880, 3347130494295941220) in
  let w7 = wr64(b, 328888, 7954893446713591328) in
  let w8 = wr64(b, 328896, 8029390865705236835) in
  let w9 = wr64(b, 328904, 7598247080510038132) in
  let w10 = wr64(b, 328912, 8029762486526572916) in
  let w11 = wr64(b, 328920, 7214873394832941158) in
  let w12 = wr64(b, 328928, 8007449015860160101) in
  let w13 = wr64(b, 328936, 7954874720940531826) in
  let w14 = wr64(b, 328944, 2338601207764903267) in
  let w15 = wr64(b, 328952, 8315165981059260513) in
  let w16 = wr64(b, 328960, 8030051623728604532) in
  let w17 = wr64(b, 328968, 8583987786512951412) in
  let w18 = wr64(b, 328976, 732998422254809711) in
  let w19 = wr64(b, 328984, 8316308364994945056) in
  let w20 = wr64(b, 328992, 35434057854825) in
  let w21 = wr64(b, 329000, 7521982393043913339) in
  let w22 = wr64(b, 329008, 7431537769171742053) in
  let w23 = wr64(b, 329016, 7147042615700172147) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_7(b:int) -> int =
  let w0 = wr64(b, 329024, 8751735899025141103) in
  let w1 = wr64(b, 329032, 3270005229758144813) in
  let w2 = wr64(b, 329040, 2459000624606490998) in
  let w3 = wr64(b, 329048, 8031151192465831525) in
  let w4 = wr64(b, 329056, 7291386217398674034) in
  let w5 = wr64(b, 329064, 3760894032153425208) in
  let w6 = wr64(b, 329072, 3546692876114407481) in
  let w7 = wr64(b, 329080, 3991092197476022329) in
  let w8 = wr64(b, 329088, 3558461847553336887) in
  let w9 = wr64(b, 329096, 7076617796191478326) in
  let w10 = wr64(b, 329104, 3977582695620688180) in
  let w11 = wr64(b, 329112, 7293691953783529782) in
  let w12 = wr64(b, 329120, 732998455638177848) in
  let w13 = wr64(b, 329128, 8316308364994945056) in
  let w14 = wr64(b, 329136, 35434057854825) in
  let w15 = wr64(b, 329144, 8390052320731204140) in
  let w16 = wr64(b, 329152, 733013754326969441) in
  let w17 = wr64(b, 329160, 7885649520038649888) in
  let w18 = wr64(b, 329168, 3467835632446436449) in
  let w19 = wr64(b, 329176, 4717909983354685996) in
  let w20 = wr64(b, 329184, 9041856110933402994) in
  let w21 = wr64(b, 329192, 4717909983354685996) in
  let w22 = wr64(b, 329200, 2322206415573840995) in
  let w23 = wr64(b, 329208, 8007998409399893371) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_8(b:int) -> int =
  let w0 = wr64(b, 329216, 2322206441176524390) in
  let w1 = wr64(b, 329224, 7309942666547571760) in
  let w2 = wr64(b, 329232, 2479071518993768813) in
  let w3 = wr64(b, 329240, 2459000624607404090) in
  let w4 = wr64(b, 329248, 2322206437014860905) in
  let w5 = wr64(b, 329256, 8296228785551596891) in
  let w6 = wr64(b, 329264, 2459029315949457251) in
  let w7 = wr64(b, 329272, 2334102066134410564) in
  let w8 = wr64(b, 329280, 7307218078032425574) in
  let w9 = wr64(b, 329288, 6998712986469624864) in
  let w10 = wr64(b, 329296, 8245933057956144238) in
  let w11 = wr64(b, 329304, 7235444453054637428) in
  let w12 = wr64(b, 329312, 7021788157861654117) in
  let w13 = wr64(b, 329320, 7742373129396054128) in
  let w14 = wr64(b, 329328, 8462108012104083744) in
  let w15 = wr64(b, 329336, 7142842471366813040) in
  let w16 = wr64(b, 329344, 7809632533312663137) in
  let w17 = wr64(b, 329352, 6998704207775233056) in
  let w18 = wr64(b, 329360, 7598805598274417772) in
  let w19 = wr64(b, 329368, 7451053245830227318) in
  let w20 = wr64(b, 329376, 2338334056325084005) in
  let w21 = wr64(b, 329384, 7310298160996643425) in
  let w22 = wr64(b, 329392, 8097866993876824673) in
  let w23 = wr64(b, 329400, 8079585753440463987) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_9(b:int) -> int =
  let w0 = wr64(b, 329408, 2334675641786396530) in
  let w1 = wr64(b, 329416, 2338340601787213156) in
  let w2 = wr64(b, 329424, 7017293680773984879) in
  let w3 = wr64(b, 329432, 8318822986831306860) in
  let w4 = wr64(b, 329440, 755771454392396136) in
  let w5 = wr64(b, 329448, 0) in
  let w6 = wr64(b, 329456, 7521982393043913339) in
  let w7 = wr64(b, 329464, 7431537769171742053) in
  let w8 = wr64(b, 329472, 7723503368003595635) in
  let w9 = wr64(b, 329480, 7306919307206160238) in
  let w10 = wr64(b, 329488, 8751735890100187437) in
  let w11 = wr64(b, 329496, 2314861393136940589) in
  let w12 = wr64(b, 329504, 8386113089492641058) in
  let w13 = wr64(b, 329512, 3473720209395839599) in
  let w14 = wr64(b, 329520, 3558180398380169317) in
  let w15 = wr64(b, 329528, 4062916673520286004) in
  let w16 = wr64(b, 329536, 7148678499836377393) in
  let w17 = wr64(b, 329544, 7075773361886213943) in
  let w18 = wr64(b, 329552, 3833236601482393137) in
  let w19 = wr64(b, 329560, 3690246024870835298) in
  let w20 = wr64(b, 329568, 4063988723918911031) in
  let w21 = wr64(b, 329576, 3180163906278013029) in
  let w22 = wr64(b, 329584, 7599372962107498506) in
  let w23 = wr64(b, 329592, 9071118810835315) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_10(b:int) -> int =
  let w0 = wr64(b, 329600, 8390052320731204140) in
  let w1 = wr64(b, 329608, 733013754326969441) in
  let w2 = wr64(b, 329616, 7955973201436221472) in
  let w3 = wr64(b, 329624, 733098807129678436) in
  let w4 = wr64(b, 329632, 7310299210289651744) in
  let w5 = wr64(b, 329640, 2308706344191533684) in
  let w6 = wr64(b, 329648, 7955997339208000032) in
  let w7 = wr64(b, 329656, 3184080370608336489) in
  let w8 = wr64(b, 329664, 7882834717674840074) in
  let w9 = wr64(b, 329672, 733063485318636147) in
  let w10 = wr64(b, 329680, 7309464668146376736) in
  let w11 = wr64(b, 329688, 7598246864632166946) in
  let w12 = wr64(b, 329696, 7599372962078418294) in
  let w13 = wr64(b, 329704, 8245933070941714277) in
  let w14 = wr64(b, 329712, 8315168235715458420) in
  let w15 = wr64(b, 329720, 8247252502080004140) in
  let w16 = wr64(b, 329728, 8245918788854772853) in
  let w17 = wr64(b, 329736, 8246782798831973221) in
  let w18 = wr64(b, 329744, 7526747998566772325) in
  let w19 = wr64(b, 329752, 7809632533412408677) in
  let w20 = wr64(b, 329760, 8390321989971440160) in
  let w21 = wr64(b, 329768, 8031170932064136307) in
  let w22 = wr64(b, 329776, 7309940795038198130) in
  let w23 = wr64(b, 329784, 2318354852128318819) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_11(b:int) -> int =
  let w0 = wr64(b, 329792, 8030029676445724257) in
  let w1 = wr64(b, 329800, 7018135580217537650) in
  let w2 = wr64(b, 329808, 8389754676365653363) in
  let w3 = wr64(b, 329816, 7214878162162294899) in
  let w4 = wr64(b, 329824, 2338603432378921833) in
  let w5 = wr64(b, 329832, 7305804402280461925) in
  let w6 = wr64(b, 329840, 3347130481645941536) in
  let w7 = wr64(b, 329848, 7956004993090276640) in
  let w8 = wr64(b, 329856, 8241987967223341159) in
  let w9 = wr64(b, 329864, 7310589519812650085) in
  let w10 = wr64(b, 329872, 7935465019258664056) in
  let w11 = wr64(b, 329880, 7089075327424558191) in
  let w12 = wr64(b, 329888, 7306080083414051180) in
  let w13 = wr64(b, 329896, 8079576897038152814) in
  let w14 = wr64(b, 329904, 2336349386297276776) in
  let w15 = wr64(b, 329912, 7233184987983540087) in
  let w16 = wr64(b, 329920, 7809648991118831219) in
  let w17 = wr64(b, 329928, 7809645717553440108) in
  let w18 = wr64(b, 329936, 7809558848919904371) in
  let w19 = wr64(b, 329944, 8532478930843755892) in
  let w20 = wr64(b, 329952, 2338616625288999781) in
  let w21 = wr64(b, 329960, 7142830391067374192) in
  let w22 = wr64(b, 329968, 7163367052004322927) in
  let w23 = wr64(b, 329976, 5629550607522031988) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_12(b:int) -> int =
  let w0 = wr64(b, 329984, 8603398620390236271) in
