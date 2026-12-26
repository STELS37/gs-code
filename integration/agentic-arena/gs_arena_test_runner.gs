// Pure-GS zero-libc gs_arena_test_runner.gs (replaces gs_arena_test_runner.c)
// DET=true, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW, envp=["PATH=", NULL].

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_wr_nf(p:int) -> int = sys_openat(0 - 100, p, 131649, 420);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(unlink) fn fx_unlink(p:int) -> int = sys_unlink(p);
effect(symlink) fn fx_symlink(t:int, l:int) -> int = sys_symlink(t, l);
effect(proc)   fn fx_pipe2(p:int, fl:int) -> int = sys_pipe2(p, fl);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);

fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn rotr32(x:int, n:int) -> int = ((x >> n) | (x << (32 - n))) & 4294967295;

fn init_pool_0(b:int) -> int =
  let _w0 = wr64(b, 0, 7431003592361866101) in
  let _w1 = wr64(b, 8, 6872895888333823859) in
  let _w2 = wr64(b, 16, 7959393670748398964) in
  let _w3 = wr64(b, 24, 2334672638664926574) in
  let _w4 = wr64(b, 32, 3277606179343641901) in
  let _w5 = wr64(b, 40, 8243116113330926381) in
  let _w6 = wr64(b, 48, 7310584048293588348) in
  let _w7 = wr64(b, 56, 4706261654326619680) in
  let _w8 = wr64(b, 64, 7018628215581001812) in
  let _w9 = wr64(b, 72, 7017579282239087988) in
  let _w10 = wr64(b, 80, 8299339168256192110) in
  let _w11 = wr64(b, 88, 5999164141266561397) in
  let _w12 = wr64(b, 96, 2327315652139819091) in
  let _w13 = wr64(b, 104, 2305910579609411584) in
  let _w14 = wr64(b, 112, 3386717915929801317) in
  let _w15 = wr64(b, 120, 3242645608581826816) in
  let _w16 = wr64(b, 128, 32776920117739569) in
  let _w17 = wr64(b, 136, 2478515166228193915) in
  let _w18 = wr64(b, 144, 3270016186437411386) in
  let _w19 = wr64(b, 152, 7885631570481131894) in
  let _w20 = wr64(b, 160, 2475636339810134369) in
  let _w21 = wr64(b, 168, 2462380953993378157) in
  let _w22 = wr64(b, 176, 7018969345055617639) in
  let _w23 = wr64(b, 184, 7236833200694895220) in
  let _w24 = wr64(b, 192, 2480761162311037541) in
  let _w25 = wr64(b, 200, 3549772469936749917) in
  let _w26 = wr64(b, 208, 7311031342782696960) in
  let _w27 = wr64(b, 216, 8026385600051833202) in
  let _w28 = wr64(b, 224, 7133812252177818994) in
  let _w29 = wr64(b, 232, 7234298522678551912) in
  let _w30 = wr64(b, 240, 3271991991478546549) in
  let _w31 = wr64(b, 248, 7815264880259000678) in
  let _w32 = wr64(b, 256, 7886647799593381484) in
  let _w33 = wr64(b, 264, 27992883921775471) in
  let _w34 = wr64(b, 272, 7002643774964854114) in
  let _w35 = wr64(b, 280, 7164793191625941875) in
  let _w36 = wr64(b, 288, 8101815202610372910) in
  let _w37 = wr64(b, 296, 7061753562919760481) in
  let _w38 = wr64(b, 304, 7166178283941553249) in
  let _w39 = wr64(b, 312, 7002643804979290624) in
  let _w40 = wr64(b, 320, 7526469771685028723) in
  let _w41 = wr64(b, 328, 7095984590013148769) in
  let _w42 = wr64(b, 336, 27992883921777505) in
  let _w43 = wr64(b, 344, 8313977460260764270) in
  let _w44 = wr64(b, 352, 8313977434826539107) in
  let _w45 = wr64(b, 360, 8392585647350939747) in
  let _w46 = wr64(b, 368, 32783537685030144) in
  let _w47 = wr64(b, 376, 8286751375055795045) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_1(b:int) -> int =
  let _w0 = wr64(b, 384, 7813594055436496225) in
  let _w1 = wr64(b, 392, 8746603378645759093) in
  let _w2 = wr64(b, 400, 7379539415761380724) in
  let _w3 = wr64(b, 408, 2942767264327014) in
  let _w4 = wr64(b, 416, 4703833069902451265) in
  let _w5 = wr64(b, 424, 6004515760425092436) in
  let _w6 = wr64(b, 432, 6873734845486727229) in
  let _w7 = wr64(b, 440, 8026385814582490470) in
  let _w8 = wr64(b, 448, 8358791350822593906) in
  let _w9 = wr64(b, 456, 7959390389040542561) in
  let _w10 = wr64(b, 464, 7809652972017892724) in
  let _w11 = wr64(b, 472, 7308057336216511593) in
  let _w12 = wr64(b, 480, 7017564186542830431) in
  let _w13 = wr64(b, 488, 6875716118506398834) in
  let _w14 = wr64(b, 496, 14422794090934115) in
  let _w15 = wr64(b, 504, 6873726006409520494) in
  let _w16 = wr64(b, 512, 4702321387898364269) in
  let _w17 = wr64(b, 520, 18939393826709316) in
  let _w18 = wr64(b, 528, 7959393760589604206) in
  let _w19 = wr64(b, 536, 5932367040352641379) in
  let _w20 = wr64(b, 544, 6864687960193977941) in
  let _w21 = wr64(b, 552, 7926425801623422280) in
  let _w22 = wr64(b, 560, 7021216751268357989) in
  let _w23 = wr64(b, 568, 5927106547564177778) in
  let _w24 = wr64(b, 576, 6869202529672582217) in
  let _w25 = wr64(b, 584, 8385534716522023759) in
  let _w26 = wr64(b, 592, 7959390389040542561) in
  let _w27 = wr64(b, 600, 28542696426725236) in
  let _w28 = wr64(b, 608, 4707492244599689793) in
  let _w29 = wr64(b, 616, 6074886746290473811) in
  let _w30 = wr64(b, 624, 7926411516729971295) in
  let _w31 = wr64(b, 632, 6877967918259201893) in
  let _w32 = wr64(b, 640, 7521983764435790189) in
  let _w33 = wr64(b, 648, 5711513563919634432) in
  let _w34 = wr64(b, 656, 5571877760648105557) in
  let _w35 = wr64(b, 664, 7450482106045781057) in
  let _w36 = wr64(b, 672, 8746395506338521695) in
  let _w37 = wr64(b, 680, 7018986872800112492) in
  let _w38 = wr64(b, 688, 4918299457398853632) in
  let _w39 = wr64(b, 696, 6860729572305425247) in
  let _w40 = wr64(b, 704, 5207098233617336653) in
  let _w41 = wr64(b, 712, 8243129243146743296) in
  let _w42 = wr64(b, 720, 7596558217696665455) in
  let _w43 = wr64(b, 728, 6867798414579492206) in
  let _w44 = wr64(b, 736, 4994009628729884994) in
  let _w45 = wr64(b, 744, 15258138702271327) in
  let _w46 = wr64(b, 752, 8822111239903077742) in
  let _w47 = wr64(b, 760, 7310298162054263397) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_2(b:int) -> int =
  let _w0 = wr64(b, 768, 5642814621709858418) in
  let _w1 = wr64(b, 776, 6000292647847216474) in
  let _w2 = wr64(b, 784, 7308779538489954885) in
  let _w3 = wr64(b, 792, 7956009434171531111) in
  let _w4 = wr64(b, 800, 7812741939327819627) in
  let _w5 = wr64(b, 808, 6867502693011715951) in
  let _w6 = wr64(b, 816, 5281681509044933199) in
  let _w7 = wr64(b, 824, 8103493491155290958) in
  let _w8 = wr64(b, 832, 8458990919203779167) in
  let _w9 = wr64(b, 840, 7957413523220684656) in
  let _w10 = wr64(b, 848, 5788607960338949221) in
  let _w11 = wr64(b, 856, 5931241145009075261) in
  let _w12 = wr64(b, 864, 5498988897163890261) in
  let _w13 = wr64(b, 872, 7305964793268093769) in
  let _w14 = wr64(b, 880, 7809634770739033444) in
  let _w15 = wr64(b, 888, 7956013771937637471) in
  let _w16 = wr64(b, 896, 8098991016732026222) in
  let _w17 = wr64(b, 904, 5282827161269783296) in
  let _w18 = wr64(b, 912, 7234298328748740174) in
  let _w19 = wr64(b, 920, 7598825367773606005) in
  let _w20 = wr64(b, 928, 8098991016733074286) in
  let _w21 = wr64(b, 936, 7367132892595831808) in
  let _w22 = wr64(b, 944, 4991478227084209249) in
  let _w23 = wr64(b, 952, 5641132724946493264) in
  let _w24 = wr64(b, 960, 6874871693374936131) in
  let _w25 = wr64(b, 968, 8241992348090526054) in
  let _w26 = wr64(b, 976, 8679613376004453481) in
  let _w27 = wr64(b, 984, 32783537688150132) in
  let _w28 = wr64(b, 992, 3342797323652836963) in
  let _w29 = wr64(b, 1000, 7525634141211359348) in
  let _w30 = wr64(b, 1008, 748006991904901729) in
  let _w31 = wr64(b, 1016, 8535293461566418176) in
  let _w32 = wr64(b, 1024, 8392585648358912768) in
  let _w33 = wr64(b, 1032, 8535293461551215360) in
  let _w34 = wr64(b, 1040, 8535293461398643200) in
  let _w35 = wr64(b, 1048, 6873163133766036992) in
  let _w36 = wr64(b, 1056, 8098035124617241960) in
  let _w37 = wr64(b, 1064, 7277879671980782638) in
  let _w38 = wr64(b, 1072, 7854407988376662125) in
  let _w39 = wr64(b, 1080, 33340990084576105) in
  let _w40 = wr64(b, 1088, 8675461682068130096) in
  let _w41 = wr64(b, 1096, 7016454761963877225) in
  let _w42 = wr64(b, 1104, 8389754616168736114) in
  let _w43 = wr64(b, 1112, 2942810461206898) in
  let _w44 = wr64(b, 1120, 3342903954604908912) in
  let _w45 = wr64(b, 1128, 8296328705352889194) in
  let _w46 = wr64(b, 1136, 6999220690292599157) in
  let _w47 = wr64(b, 1144, 2463880408428602738) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_3(b:int) -> int =
  let _w0 = wr64(b, 1152, 8389196158760651389) in
  let _w1 = wr64(b, 1160, 7017579089879064878) in
  let _w2 = wr64(b, 1168, 7306643368257072494) in
  let _w3 = wr64(b, 1176, 7236274654153831539) in
  let _w4 = wr64(b, 1184, 7017564186542830381) in
  let _w5 = wr64(b, 1192, 13566874897900658) in
  let _w6 = wr64(b, 1200, 4049637874997604404) in
  let _w7 = wr64(b, 1208, 5927018800170205236) in
  let _w8 = wr64(b, 1216, 5638862233804033605) in
  let _w9 = wr64(b, 1224, 6076276550931727694) in
  let _w10 = wr64(b, 1232, 6876540760800378195) in
  let _w11 = wr64(b, 1240, 8391162021251277165) in
  let _w12 = wr64(b, 1248, 7594758317414900831) in
  let _w13 = wr64(b, 1256, 7959268140816491884) in
  let _w14 = wr64(b, 1264, 7205814643069383017) in
  let _w15 = wr64(b, 1272, 8103505641674338421) in
  let _w16 = wr64(b, 1280, 6874574879328386419) in
  let _w17 = wr64(b, 1288, 8751443476126920293) in
  let _w18 = wr64(b, 1296, 8029460100666715245) in
  let _w19 = wr64(b, 1304, 4972105309061148518) in
  let _w20 = wr64(b, 1312, 4994579257692935246) in
  let _w21 = wr64(b, 1320, 5573577682715631438) in
  let _w22 = wr64(b, 1328, 7450482106096830796) in
  let _w23 = wr64(b, 1336, 7886488383174831455) in
  let _w24 = wr64(b, 1344, 5548564979166176357) in
  let _w25 = wr64(b, 1352, 4919423183884799041) in
  let _w26 = wr64(b, 1360, 6000279359200513375) in
  let _w27 = wr64(b, 1368, 7926411546711580500) in
  let _w28 = wr64(b, 1376, 8097301024460466021) in
  let _w29 = wr64(b, 1384, 7811035488523808361) in
  let _w30 = wr64(b, 1392, 5791422692892632929) in
  let _w31 = wr64(b, 1400, 5496185142077443657) in
  let _w32 = wr64(b, 1408, 7304670805953103681) in
  let _w33 = wr64(b, 1416, 7953758673740001389) in
  let _w34 = wr64(b, 1424, 5567857014465717865) in
  let _w35 = wr64(b, 1432, 5282231213520147536) in
  let _w36 = wr64(b, 1440, 7450482106248152390) in
  let _w37 = wr64(b, 1448, 7453010377923194207) in
  let _w38 = wr64(b, 1456, 7061777748203562335) in
  let _w39 = wr64(b, 1464, 8026385814448269685) in
  let _w40 = wr64(b, 1472, 8025243503420466546) in
  let _w41 = wr64(b, 1480, 6864695609866190955) in
  let _w42 = wr64(b, 1488, 7236850772745407311) in
  let _w43 = wr64(b, 1496, 8243124845251490420) in
  let _w44 = wr64(b, 1504, 8245918789912847977) in
  let _w45 = wr64(b, 1512, 7741511169493525349) in
  let _w46 = wr64(b, 1520, 8245918788852862720) in
  let _w47 = wr64(b, 1528, 5999143680259220325) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_4(b:int) -> int =
  let _w0 = wr64(b, 1536, 6875716118508482883) in
  let _w1 = wr64(b, 1544, 3473187307911475043) in
  let _w2 = wr64(b, 1552, 8026363910365999136) in
  let _w3 = wr64(b, 1560, 8502849093108002421) in
  let _w4 = wr64(b, 1568, 7597622570806506085) in
  let _w5 = wr64(b, 1576, 7379555244520272750) in
  let _w6 = wr64(b, 1584, 28556968938646905) in
  let _w7 = wr64(b, 1592, 7308895159548338530) in
  let _w8 = wr64(b, 1600, 8315164890018966879) in
  let _w9 = wr64(b, 1608, 8463108624996380276) in
  let _w10 = wr64(b, 1616, 7954877984159396969) in
  let _w11 = wr64(b, 1624, 7954890078518733172) in
  let _w12 = wr64(b, 1632, 7886647416235371873) in
  let _w13 = wr64(b, 1640, 7816385763542920047) in
  let _w14 = wr64(b, 1648, 7957705966469013871) in
  let _w15 = wr64(b, 1656, 7310584048292887296) in
  let _w16 = wr64(b, 1664, 7020660411047492130) in
  let _w17 = wr64(b, 1672, 7741526625920054829) in
  let _w18 = wr64(b, 1680, 8029200154684629605) in
  let _w19 = wr64(b, 1688, 7002645737731220843) in
  let _w20 = wr64(b, 1696, 14636918671172467) in
  let _w21 = wr64(b, 1704, 7380385138425749364) in
  let _w22 = wr64(b, 1712, 7810699922912539648) in
  let _w23 = wr64(b, 1720, 7290819205466882150) in
  let _w24 = wr64(b, 1728, 7166178494655784556) in
  let _w25 = wr64(b, 1736, 3342342726781985070) in
  let _w26 = wr64(b, 1744, 7002648188463313761) in
  let _w27 = wr64(b, 1752, 4705774880228926323) in
  let _w28 = wr64(b, 1760, 6079654250283357023) in
  let _w29 = wr64(b, 1768, 8463108388150334277) in
  let _w30 = wr64(b, 1776, 7598247080408478825) in
  let _w31 = wr64(b, 1784, 6877962455060805990) in
  let _w32 = wr64(b, 1792, 4995698517474306927) in
  let _w33 = wr64(b, 1800, 5426660887405088863) in
  let _w34 = wr64(b, 1808, 7292001798182613565) in
  let _w35 = wr64(b, 1816, 8313473853937771103) in
  let _w36 = wr64(b, 1824, 8026385814464982893) in
  let _w37 = wr64(b, 1832, 7277927440253674866) in
  let _w38 = wr64(b, 1840, 7379555244526495026) in
  let _w39 = wr64(b, 1848, 6874028402541813625) in
  let _w40 = wr64(b, 1856, 7741511173671972211) in
  let _w41 = wr64(b, 1864, 5142905527790293760) in
  let _w42 = wr64(b, 1872, 3692190073786553409) in
  let _w43 = wr64(b, 1880, 8385534716522017583) in
  let _w44 = wr64(b, 1888, 6873730473276763489) in
  let _w45 = wr64(b, 1896, 3833233334085824880) in
  let _w46 = wr64(b, 1904, 5211613983639863350) in
  let _w47 = wr64(b, 1912, 6001413049774584385) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_5(b:int) -> int =
  let _w0 = wr64(b, 1920, 7308779555636134221) in
  let _w1 = wr64(b, 1928, 6874584781145202535) in
  let _w2 = wr64(b, 1936, 14197303862258035) in
  let _w3 = wr64(b, 1944, 4997387358951065936) in
  let _w4 = wr64(b, 1952, 4851574498950466911) in
  let _w5 = wr64(b, 1960, 8751443398598983752) in
  let _w6 = wr64(b, 1968, 3562452220268604525) in
  let _w7 = wr64(b, 1976, 8028911461410500191) in
  let _w8 = wr64(b, 1984, 5786948836036444279) in
  let _w9 = wr64(b, 1992, 6436593099566173765) in
  let _w10 = wr64(b, 2000, 7308779568704867405) in
  let _w11 = wr64(b, 2008, 7956009434171531111) in
  let _w12 = wr64(b, 2016, 7162256605138083691) in
  let _w13 = wr64(b, 2024, 8027225905671991905) in
  let _w14 = wr64(b, 2032, 4851292693867752556) in
  let _w15 = wr64(b, 2040, 5931064024045211487) in
  let _w16 = wr64(b, 2048, 5426355193092068191) in
  let _w17 = wr64(b, 2056, 8245918704146411008) in
  let _w18 = wr64(b, 2064, 8313473824057226610) in
  let _w19 = wr64(b, 2072, 7237954630669463395) in
  let _w20 = wr64(b, 2080, 7233184988217307231) in
  let _w21 = wr64(b, 2088, 6431510112943423744) in
  let _w22 = wr64(b, 2096, 4704101479420612428) in
  let _w23 = wr64(b, 2104, 6874574879328711986) in
  let _w24 = wr64(b, 2112, 8245918789911470434) in
  let _w25 = wr64(b, 2120, 7020372279160824677) in
  let _w26 = wr64(b, 2128, 6864421795687262567) in
  let _w27 = wr64(b, 2136, 5280260888681791810) in
  let _w28 = wr64(b, 2144, 67) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28) != 999999999 ? b : b;
fn init_shak(b:int) -> int =
  let _k0 = wr32(b, 37120, 1116352408) in
  let _k1 = wr32(b, 37124, 1899447441) in
  let _k2 = wr32(b, 37128, 3049323471) in
  let _k3 = wr32(b, 37132, 3921009573) in
  let _k4 = wr32(b, 37136, 961987163) in
  let _k5 = wr32(b, 37140, 1508970993) in
  let _k6 = wr32(b, 37144, 2453635748) in
  let _k7 = wr32(b, 37148, 2870763221) in
  let _k8 = wr32(b, 37152, 3624381080) in
  let _k9 = wr32(b, 37156, 310598401) in
  let _k10 = wr32(b, 37160, 607225278) in
  let _k11 = wr32(b, 37164, 1426881987) in
  let _k12 = wr32(b, 37168, 1925078388) in
  let _k13 = wr32(b, 37172, 2162078206) in
  let _k14 = wr32(b, 37176, 2614888103) in
  let _k15 = wr32(b, 37180, 3248222580) in
  let _k16 = wr32(b, 37184, 3835390401) in
  let _k17 = wr32(b, 37188, 4022224774) in
  let _k18 = wr32(b, 37192, 264347078) in
  let _k19 = wr32(b, 37196, 604807628) in
  let _k20 = wr32(b, 37200, 770255983) in
  let _k21 = wr32(b, 37204, 1249150122) in
  let _k22 = wr32(b, 37208, 1555081692) in
  let _k23 = wr32(b, 37212, 1996064986) in
  let _k24 = wr32(b, 37216, 2554220882) in
  let _k25 = wr32(b, 37220, 2821834349) in
  let _k26 = wr32(b, 37224, 2952996808) in
  let _k27 = wr32(b, 37228, 3210313671) in
  let _k28 = wr32(b, 37232, 3336571891) in
  let _k29 = wr32(b, 37236, 3584528711) in
  let _k30 = wr32(b, 37240, 113926993) in
  let _k31 = wr32(b, 37244, 338241895) in
  let _k32 = wr32(b, 37248, 666307205) in
  let _k33 = wr32(b, 37252, 773529912) in
  let _k34 = wr32(b, 37256, 1294757372) in
  let _k35 = wr32(b, 37260, 1396182291) in
  let _k36 = wr32(b, 37264, 1695183700) in
  let _k37 = wr32(b, 37268, 1986661051) in
  let _k38 = wr32(b, 37272, 2177026350) in
  let _k39 = wr32(b, 37276, 2456956037) in
  let _k40 = wr32(b, 37280, 2730485921) in
  let _k41 = wr32(b, 37284, 2820302411) in
  let _k42 = wr32(b, 37288, 3259730800) in
  let _k43 = wr32(b, 37292, 3345764771) in
  let _k44 = wr32(b, 37296, 3516065817) in
  let _k45 = wr32(b, 37300, 3600352804) in
  let _k46 = wr32(b, 37304, 4094571909) in
  let _k47 = wr32(b, 37308, 275423344) in
  let _k48 = wr32(b, 37312, 430227734) in
  let _k49 = wr32(b, 37316, 506948616) in
  let _k50 = wr32(b, 37320, 659060556) in
  let _k51 = wr32(b, 37324, 883997877) in
  let _k52 = wr32(b, 37328, 958139571) in
  let _k53 = wr32(b, 37332, 1322822218) in
  let _k54 = wr32(b, 37336, 1537002063) in
  let _k55 = wr32(b, 37340, 1747873779) in
  let _k56 = wr32(b, 37344, 1955562222) in
  let _k57 = wr32(b, 37348, 2024104815) in
  let _k58 = wr32(b, 37352, 2227730452) in
  let _k59 = wr32(b, 37356, 2361852424) in
  let _k60 = wr32(b, 37360, 2428436474) in
  let _k61 = wr32(b, 37364, 2756734187) in
  let _k62 = wr32(b, 37368, 3204031479) in
  let _k63 = wr32(b, 37372, 3329325298) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63) != 999999999 ? b : b;

fn step_sha_w_init(b:int, i:int) -> int =
let _sr = (
  let bo = 38912 + i * 4 in
  let v = (buf_byte(b, bo) << 24) | (buf_byte(b, bo + 1) << 16) | (buf_byte(b, bo + 2) << 8) | buf_byte(b, bo + 3) in
  wr32(b, 37408 + i * 4, v)
) in _sr != 999999999 ? b : b;

fn step_sha_w_ext(b:int, idx:int) -> int =
let _sr = (
  let i = idx + 16 in
  let wm15 = rd32(b, 37408 + (i - 15) * 4) in
  let wm2 = rd32(b, 37408 + (i - 2) * 4) in
  let s0 = rotr32(wm15, 7) ^ rotr32(wm15, 18) ^ (wm15 >> 3) in
  let s1 = rotr32(wm2, 17) ^ rotr32(wm2, 19) ^ (wm2 >> 10) in
  let v = (rd32(b, 37408 + (i - 16) * 4) + s0 + rd32(b, 37408 + (i - 7) * 4) + s1) & 4294967295 in
  wr32(b, 37408 + i * 4, v)
) in _sr != 999999999 ? b : b;

fn step_sha_round(b:int, i:int) -> int =
let _sr = (
  let a = rd32(b, 37376) in
  let b0 = rd32(b, 37376 + 4) in
  let c = rd32(b, 37376 + 8) in
  let d = rd32(b, 37376 + 12) in
  let e = rd32(b, 37376 + 16) in
  let f = rd32(b, 37376 + 20) in
  let g = rd32(b, 37376 + 24) in
  let h = rd32(b, 37376 + 28) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + rd32(b, 37120 + i * 4) + rd32(b, 37408 + i * 4)) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let mj = (a & b0) ^ (a & c) ^ (b0 & c) in
  let t2 = (s0 + mj) & 4294967295 in
  wr32(b, 37376 + 28, g) +
  wr32(b, 37376 + 24, f) +
  wr32(b, 37376 + 20, e) +
  wr32(b, 37376 + 16, (d + t1) & 4294967295) +
  wr32(b, 37376 + 12, c) +
  wr32(b, 37376 + 8, b0) +
  wr32(b, 37376 + 4, a) +
  wr32(b, 37376, (t1 + t2) & 4294967295)
) in _sr != 999999999 ? b : b;

fn step_hex32(b:int, i:int) -> int =
let _sr = (
  let v = buf_byte(b, 37664 + i) in
  let hi = (v >> 4) & 15 in
  let lo = v & 15 in
  let hc = hi < 10 ? (48 + hi) : (87 + hi) in
  let lc = lo < 10 ? (48 + lo) : (87 + lo) in
  buf_set_byte(b, rd64(b, 8200) + i * 2, hc) +
  buf_set_byte(b, rd64(b, 8200) + i * 2 + 1, lc)
) in _sr != 999999999 ? b : b;

fn hex_encode_32(b:int, dst_off:int) -> int =
  let z = wr64(b, 8200, dst_off) in
  let z1 = z != 999999999 ? iterate(step_hex32, 32, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst_off + 64, 0) : 0 in
  z2 != 999999999 ? 64 : 0;

fn step_sha_copy_in(b:int, i:int) -> int =
let _sr = buf_set_byte(b, 38912 + i, buf_byte(b, rd64(b, 8432) + i))
in _sr != 999999999 ? b : b;

fn step_sha_zero_pad(b:int, i:int) -> int =
let _sr = buf_set_byte(b, 38912 + i, 0)
in _sr != 999999999 ? b : b;

fn sha256_small(b:int, src_off:int, ln:int) -> int =
  let z0 = wr32(b, 37376, 1779033703) + wr32(b, 37376+4, 3144134277) +
           wr32(b, 37376+8, 1013904242) + wr32(b, 37376+12, 2773480762) +
           wr32(b, 37376+16, 1359893119) + wr32(b, 37376+20, 2600822924) +
           wr32(b, 37376+24, 528734635) + wr32(b, 37376+28, 1541459225) in
  let z1 = z0 != 999999999 ? iterate(step_sha_zero_pad, 128, b) : 0 in
  let z2 = z1 != 999999999 ? (wr64(b, 8432, src_off) + iterate(step_sha_copy_in, ln, b)) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, 38912 + ln, 128) : 0 in
  let blks = ln + 9 <= 64 ? 1 : 2 in
  let tot = blks * 64 in
  let bits = ln * 8 in
  let z4 = z3 != 999999999 ? (
    buf_set_byte(b, 38912 + tot - 1, bits & 255) +
    buf_set_byte(b, 38912 + tot - 2, (bits >> 8) & 255) +
    buf_set_byte(b, 38912 + tot - 3, (bits >> 16) & 255) +
    buf_set_byte(b, 38912 + tot - 4, (bits >> 24) & 255)
  ) : 0 in
  // block 0
  let s0 = z4 != 999999999 ? (
    let h0 = rd32(b, 37376) in let h1 = rd32(b, 37376+4) in
    let h2 = rd32(b, 37376+8) in let h3 = rd32(b, 37376+12) in
    let h4 = rd32(b, 37376+16) in let h5 = rd32(b, 37376+20) in
    let h6 = rd32(b, 37376+24) in let h7 = rd32(b, 37376+28) in
    let hg = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 in
    let w1 = hg != 999999999 ? iterate(step_sha_w_init, 16, b) : 0 in
    let w2 = w1 != 999999999 ? iterate(step_sha_w_ext, 48, b) : 0 in
    let r1 = w2 != 999999999 ? iterate(step_sha_round, 64, b) : 0 in
    r1 != 999999999 ? (
      wr32(b, 37376, (h0 + rd32(b, 37376)) & 4294967295) +
      wr32(b, 37376+4, (h1 + rd32(b, 37376+4)) & 4294967295) +
      wr32(b, 37376+8, (h2 + rd32(b, 37376+8)) & 4294967295) +
      wr32(b, 37376+12, (h3 + rd32(b, 37376+12)) & 4294967295) +
      wr32(b, 37376+16, (h4 + rd32(b, 37376+16)) & 4294967295) +
      wr32(b, 37376+20, (h5 + rd32(b, 37376+20)) & 4294967295) +
      wr32(b, 37376+24, (h6 + rd32(b, 37376+24)) & 4294967295) +
      wr32(b, 37376+28, (h7 + rd32(b, 37376+28)) & 4294967295)
    ) : 0
  ) : 0 in
  // optional block 1
  let s1 = (s0 != 999999999 && blks == 2) ? (
    let c1 = wr64(b, 8200, 38912) + wr64(b, 8192, 38912 + 64) in
    let c2 = c1 != 999999999 ? iterate(step_copy_mem, 64, b) : 0 in
    let h0 = rd32(b, 37376) in let h1 = rd32(b, 37376+4) in
    let h2 = rd32(b, 37376+8) in let h3 = rd32(b, 37376+12) in
    let h4 = rd32(b, 37376+16) in let h5 = rd32(b, 37376+20) in
    let h6 = rd32(b, 37376+24) in let h7 = rd32(b, 37376+28) in
    let hg = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 in
    let w1 = (c2 != 999999999 && hg != 999999999) ? iterate(step_sha_w_init, 16, b) : 0 in
    let w2 = w1 != 999999999 ? iterate(step_sha_w_ext, 48, b) : 0 in
    let r1 = w2 != 999999999 ? iterate(step_sha_round, 64, b) : 0 in
    r1 != 999999999 ? (
      wr32(b, 37376, (h0 + rd32(b, 37376)) & 4294967295) +
      wr32(b, 37376+4, (h1 + rd32(b, 37376+4)) & 4294967295) +
      wr32(b, 37376+8, (h2 + rd32(b, 37376+8)) & 4294967295) +
      wr32(b, 37376+12, (h3 + rd32(b, 37376+12)) & 4294967295) +
      wr32(b, 37376+16, (h4 + rd32(b, 37376+16)) & 4294967295) +
      wr32(b, 37376+20, (h5 + rd32(b, 37376+20)) & 4294967295) +
      wr32(b, 37376+24, (h6 + rd32(b, 37376+24)) & 4294967295) +
      wr32(b, 37376+28, (h7 + rd32(b, 37376+28)) & 4294967295)
    ) : 0
  ) : s0 in
  s1 != 999999999 ? iterate(step_sha_out, 8, b) : 0;

fn step_sha_out(b:int, i:int) -> int =
let _sr = (
  let v = rd32(b, 37376 + i * 4) in
  buf_set_byte(b, 37664 + i * 4, (v >> 24) & 255) +
  buf_set_byte(b, 37664 + i * 4 + 1, (v >> 16) & 255) +
  buf_set_byte(b, 37664 + i * 4 + 2, (v >> 8) & 255) +
  buf_set_byte(b, 37664 + i * 4 + 3, v & 255)
) in _sr != 999999999 ? b : b;

fn step_copy_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, buf_byte(b, rd64(b, 8192) + i))
in _sr != 999999999 ? b : b;

fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z = wr64(b, 8200, dst) + wr64(b, 8192, src) in
    let z1 = z != 999999999 ? iterate(step_copy_mem, n, b) : 0 in
    z1 != 999999999 ? n : 0
  );

fn step_zero_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, 0)
in _sr != 999999999 ? b : b;

fn step_fill_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, rd64(b, 8264))
in _sr != 999999999 ? b : b;

fn fill_mem(b:int, dst:int, n:int, val:int) -> int =
  n <= 0 ? 0 : (
    let z = wr64(b, 8200, dst) + wr64(b, 8264, val) in
    let z1 = z != 999999999 ? iterate(step_fill_mem, n, b) : 0 in
    z1 != 999999999 ? n : 0
  );

effect(write)
fn put_s(b:int, fd:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : fx_write(fd, b + off, ln);

fn step_u64_fmt(b:int, i:int) -> int =
let _sr = (
  let v = rd64(b, 8408) in
  v == 0 ? 0 : (
    let cnt = rd64(b, 8416) in
    let w1 = buf_set_byte(b, 36864 + cnt, 48 + (v % 10)) in
    let w2 = w1 != 999999999 ? wr64(b, 8416, cnt + 1) : 0 in
    w2 != 999999999 ? wr64(b, 8408, v / 10) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_u64_rev(b:int, i:int) -> int =
let _sr = (
  let cnt = rd64(b, 8416) in
  buf_set_byte(b, 36928 + i, buf_byte(b, 36864 + cnt - 1 - i))
) in _sr != 999999999 ? b : b;

effect(write)
fn put_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 36928, 48) in
    w != 999999999 ? fx_write(fd, b + 36928, 1) : 0
  ) : (
    let z = wr64(b, 8408, v) + wr64(b, 8416, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? rd64(b, 8416) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(fd, b + 36928, cnt) : 0
  );

fn step_copy_argv(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let c = cli_argv_byte(rd64(b, 8256), i) in
    let w = buf_set_byte(b, rd64(b, 8200) + i, c) in
    c == 0 ? (w + wr64(b, 8264, i) + wr64(b, 8224, 1)) : w
  )
) in _sr != 999999999 ? b : b;

fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 8256, idx) + wr64(b, 8200, dst) + wr64(b, 8224, 0) + wr64(b, 8264, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_argv, 510, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst + 510, 0) : 0 in
  z2 != 999999999 ? rd64(b, 8264) : 0;

fn step_seq(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let ca = buf_byte(b, rd64(b, 8232) + i) in
    let cb = buf_byte(b, rd64(b, 8240) + i) in
    ca != cb ? (wr64(b, 8248, 0) + wr64(b, 8224, 1)) : (
      ca == 0 ? wr64(b, 8224, 1) : 0
    )
  )
) in _sr != 999999999 ? b : b;

fn s_eq(b:int, a:int, c:int) -> int =
  let z = wr64(b, 8232, a) + wr64(b, 8240, c) + wr64(b, 8248, 1) + wr64(b, 8224, 0) in
  let z1 = z != 999999999 ? iterate(step_seq, 512, b) : 0 in
  z1 != 999999999 ? rd64(b, 8248) : 0;

fn step_cstr_copy(b:int, k:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let pos = rd64(b, 8208) in
    pos >= rd64(b, 8216) ? wr64(b, 8224, 1) : (
      let c = buf_byte(b, rd64(b, 8192) + k) in
      c == 0 ? wr64(b, 8224, 1) : (
        buf_set_byte(b, rd64(b, 8200) + pos, c) + wr64(b, 8208, pos + 1)
      )
    )
  )
) in _sr != 999999999 ? b : b;

fn pjoin(b:int, dst:int, dir_off:int, name_off:int) -> int =
  let z0 = wr64(b, 8192, dir_off) + wr64(b, 8200, dst) + wr64(b, 8208, 0) + wr64(b, 8216, 510) + wr64(b, 8224, 0) in
  let z1 = z0 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i1 = z1 != 999999999 ? rd64(b, 8208) : 0 in
  let z2 = (i1 > 0 && buf_byte(b, dst + i1 - 1) != 47) ? (
    buf_set_byte(b, dst + i1, 47) + wr64(b, 8208, i1 + 1)
  ) : wr64(b, 8208, i1) in
  let z3 = z2 != 999999999 ? (wr64(b, 8192, name_off) + wr64(b, 8224, 0)) : 0 in
  let z4 = z3 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i2 = z4 != 999999999 ? rd64(b, 8208) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, dst + i2, 0) : 0 in
  z5 != 999999999 ? i2 : 0;

fn append_cstr_man(b:int, src_off:int) -> int =
  let z0 = wr64(b, 8192, src_off) + wr64(b, 8200, 43008) + wr64(b, 8208, rd64(b, 8456)) + wr64(b, 8216, 4090) + wr64(b, 8224, 0) in
  let z1 = z0 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  z1 != 999999999 ? wr64(b, 8456, rd64(b, 8208)) : 0;

fn append_byte_man(b:int, c:int) -> int =
  let mp = rd64(b, 8456) in
  buf_set_byte(b, 43008 + mp, c) + wr64(b, 8456, mp + 1);

fn step_contains_in(b:int, j:int) -> int =
let _sr = (
  rd64(b, 8248) == 0 ? 0 : (
    buf_byte(b, rd64(b, 8344) + rd64(b, 8360) + j) != buf_byte(b, rd64(b, 8368) + j) ? wr64(b, 8248, 0) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_contains_out(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8384) != 0 ? 0 : (
    let nl = rd64(b, 8376) in
    (i + nl > rd64(b, 8352)) ? 0 : (
      let z0 = wr64(b, 8360, i) + wr64(b, 8248, 1) in
      let z1 = z0 != 999999999 ? iterate(step_contains_in, nl, b) : 0 in
      (z1 != 999999999 && rd64(b, 8248) == 1) ? wr64(b, 8384, 1) : 0
    )
  )
) in _sr != 999999999 ? b : b;

fn has_sub(b:int, hoff:int, hlen:int, noff:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    nlen > hlen ? 0 : (
      let z0 = wr64(b, 8344, hoff) + wr64(b, 8352, hlen) + wr64(b, 8368, noff) + wr64(b, 8376, nlen) + wr64(b, 8384, 0) in
      let z1 = z0 != 999999999 ? iterate(step_contains_out, hlen - nlen + 1, b) : 0 in
      z1 != 999999999 ? rd64(b, 8384) : 0
    )
  );

effect(read)
fn step_read_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8296) != 0 ? 0 : (
    let got = rd64(b, 8280) in
    let cap = rd64(b, 8288) in
    got >= cap ? wr64(b, 8296, 1) : (
      let r = fx_read(rd64(b, 8272), b + rd64(b, 8304) + got, cap - got) in
      r <= 0 ? wr64(b, 8296, 1) : wr64(b, 8280, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, read, close)
fn read_file(b:int, path_off:int, buf_off:int, cap:int) -> int =
  let fd = fx_open_ro_nf(b + path_off) in
  fd < 0 ? 0 : (
    let z0 = wr64(b, 8272, fd) + wr64(b, 8304, buf_off) + wr64(b, 8280, 0) + wr64(b, 8288, cap) + wr64(b, 8296, 0) in
    let z1 = z0 != 999999999 ? iterate(step_read_buf, 256, b) : 0 in
    let got = z1 != 999999999 ? rd64(b, 8280) : 0 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    cl != 999999999 ? got : 0
  );

effect(write)
fn step_write_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8296) != 0 ? 0 : (
    let got = rd64(b, 8280) in
    let tot = rd64(b, 8320) in
    got >= tot ? wr64(b, 8296, 1) : (
      let r = fx_write(rd64(b, 8272), b + rd64(b, 8312) + got, tot - got) in
      r <= 0 ? wr64(b, 8296, 2) : wr64(b, 8280, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, write, close, unlink)
fn write_file(b:int, path_off:int, buf_off:int, length:int) -> int =
  let u = fx_unlink(b + path_off) in
  let fd = u != 999999999 ? fx_open_wr_nf(b + path_off) : (0 - 1) in
  fd < 0 ? 0 : (
    let z0 = wr64(b, 8272, fd) + wr64(b, 8312, buf_off) + wr64(b, 8320, length) + wr64(b, 8280, 0) + wr64(b, 8296, 0) in
    let z1 = z0 != 999999999 ? iterate(step_write_buf, 128, b) : 0 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    cl != 999999999 ? 1 : 0
  );

effect(read, close, proc)
fn run_bin(b:int, exe_off:int) -> int =
  let z0 = wr64(b, 8328, 0) + wr64(b, 8336, 0) + wr64(b, 12608, b + 62) + wr64(b, 12608+8, 0) in
  let p1 = z0 != 999999999 ? fx_pipe2(b + 12288, 0) : (0 - 1) in
  p1 < 0 ? (0 - 1) : (
    let p2 = fx_pipe2(b + 12304, 0) in
    p2 < 0 ? (
      let _c = fx_close(rd32(b, 12288)) + fx_close(rd32(b, 12288+4)) in
      _c != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let o0 = rd32(b, 12288) in
      let o1 = rd32(b, 12288+4) in
      let e0 = rd32(b, 12304) in
      let e1 = rd32(b, 12304+4) in
      let pid = fx_fork() in
      pid < 0 ? (0 - 1) : (
        pid == 0 ? (
          let c1 = fx_close(o0) in
          let c2 = c1 != 999999999 ? fx_close(e0) : 0 in
          let c3 = c2 != 999999999 ? fx_dup2(o1, 1) : 0 in
          let c4 = c3 != 999999999 ? fx_dup2(e1, 2) : 0 in
          let c5 = c4 != 999999999 ? fx_close(o1) : 0 in
          let c6 = c5 != 999999999 ? fx_close(e1) : 0 in
          let ex = c6 != 999999999 ? fx_execve(b + exe_off, b + 12352, b + 12608) : 0 in
          ex != 999999999 ? fx_exit(127) : 127
        ) : (
          let c1 = fx_close(o1) in
          let c2 = c1 != 999999999 ? fx_close(e1) : 0 in
          let d1 = c2 != 999999999 ? (wr64(b, 8272, o0) + wr64(b, 8304, 28672) + wr64(b, 8280, 0) + wr64(b, 8288, 4095) + wr64(b, 8296, 0)) : 0 in
          let d2 = d1 != 999999999 ? iterate(step_read_buf, 64, b) : 0 in
          let olen = d2 != 999999999 ? rd64(b, 8280) : 0 in
          let d3 = d2 != 999999999 ? (wr64(b, 8328, olen) + buf_set_byte(b, 28672 + olen, 0)) : 0 in
          let d4 = d3 != 999999999 ? (wr64(b, 8272, e0) + wr64(b, 8304, 32768) + wr64(b, 8280, 0) + wr64(b, 8288, 4095) + wr64(b, 8296, 0)) : 0 in
          let d5 = d4 != 999999999 ? iterate(step_read_buf, 64, b) : 0 in
          let elen = d5 != 999999999 ? rd64(b, 8280) : 0 in
          let d6 = d5 != 999999999 ? (wr64(b, 8336, elen) + buf_set_byte(b, 32768 + elen, 0)) : 0 in
          let cl1 = d6 != 999999999 ? fx_close(o0) : 0 in
          let cl2 = cl1 != 999999999 ? fx_close(e0) : 0 in
          let zs = cl2 != 999999999 ? wr64(b, 12320, 0) : 0 in
          let wr = zs != 999999999 ? fx_wait4(pid, b + 12320) : (0 - 1) in
          wr < 0 ? (0 - 1) : (
            let st = rd32(b, 12320) in
            (st & 127) == 0 ? ((st >> 8) & 255) : (0 - 1)
          )
        )
      )
    )
  );

effect(write)
fn chk(b:int, noff:int, nlen:int, cond:int) -> int =
  let t1 = wr64(b, 8400, rd64(b, 8400) + 1) in
  cond != 0 ? (
    let p1 = t1 != 999999999 ? wr64(b, 8392, rd64(b, 8392) + 1) : 0 in
    let w1 = p1 != 999999999 ? put_s(b, 1, 93, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 1, noff, nlen) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 1, 117, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  ) : (
    let w1 = t1 != 999999999 ? put_s(b, 2, 99, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 2, noff, nlen) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 2, 105, 5) : 0 in
    let w4 = w3 != 999999999 ? put_s(b, 2, 28672, rd64(b, 8328)) : 0 in
    let w5 = w4 != 999999999 ? put_s(b, 2, 111, 5) : 0 in
    let w6 = w5 != 999999999 ? put_s(b, 2, 32768, rd64(b, 8336)) : 0 in
    let w7 = w6 != 999999999 ? put_s(b, 2, 117, 1) : 0 in
    w7 != 999999999 ? 0 : 0
  );

effect(write)
fn emit_summary(b:int, pfx_off:int, pfx_len:int) -> int =
  let p = rd64(b, 8392) in
  let t = rd64(b, 8400) in
  let w0 = put_s(b, 1, pfx_off, pfx_len) in
  let w1 = w0 != 999999999 ? put_u64(b, 1, p) : 0 in
  let w2 = w1 != 999999999 ? put_s(b, 1, 119, 1) : 0 in
  let w3 = w2 != 999999999 ? put_u64(b, 1, t) : 0 in
  let w4 = w3 != 999999999 ? put_s(b, 1, 117, 1) : 0 in
  w4 != 999999999 ? (p == t ? 0 : 1) : 1;

fn make_asc(b:int, magic_off:int, flags:int, tasks:int, passes:int, pl_off:int, pl_len:int, base_fill:int, res_fill:int, bad_sha:int) -> int =
  let z0 = wr64(b, 8200, 40960) + iterate(step_zero_mem, 128, b) in
  let m0 = z0 != 999999999 ? copy_mem(b, 40960, magic_off, 4) : 0 in
  let h0 = m0 != 999999999 ? (
    wr16(b, 40960+4, 1) + wr16(b, 40960+6, flags) +
    wr32(b, 40960+8, tasks) + wr32(b, 40960+12, passes) + wr32(b, 40960+16, 2) +
    wr32(b, 40960+20, 403) + wr32(b, 40960+24, 128000) + wr32(b, 40960+28, 512) +
    wr32(b, 40960+32, 4200) + wr32(b, 40960+36, pl_len)
  ) : 0 in
  let sh = h0 != 999999999 ? sha256_small(b, pl_off, pl_len) : 0 in
  let bs = (sh != 999999999 && bad_sha != 0) ? buf_set_byte(b, 37664, buf_byte(b, 37664) ^ 255) : 0 in
  let c1 = bs != 999999999 ? copy_mem(b, 40960+40, 37664, 32) : 0 in
  let f1 = c1 != 999999999 ? fill_mem(b, 40960+72, 32, base_fill) : 0 in
  let f2 = f1 != 999999999 ? fill_mem(b, 40960+104, 24, res_fill) : 0 in
  let c2 = f2 != 999999999 ? copy_mem(b, 40960+128, pl_off, pl_len) : 0 in
  c2 != 999999999 ? (128 + pl_len) : 0;

// === --gate helpers ===
effect(openat, read, write, close, unlink, proc)
fn g_run_ver(b:int, name_off:int, path_buf:int, asc_len:int) -> int =
  let jp = pjoin(b, path_buf, 13824, name_off) in
  let wf = jp != 999999999 ? write_file(b, path_buf, 40960, asc_len) : 0 in
  let av = wf != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 214) + wr64(b, 12352+16, b + path_buf) + wr64(b, 12352+24, 0)) : 0 in
  av != 999999999 ? run_bin(b, 13312) : (0 - 1);

effect(openat, read, write, close, unlink, proc)
fn g_chk_neg(b:int, fname_off:int, magic_off:int, flags:int, tasks:int, passes:int, bfill:int, rfill:int, badsha:int, cname_off:int, cname_len:int, k_off:int, k_len:int) -> int =
  let al = make_asc(b, magic_off, flags, tasks, passes, 136, 67, bfill, rfill, badsha) in
  let rc = g_run_ver(b, fname_off, 15872, al) in
  let ok = (rc != 0 && has_sub(b, 32768, rd64(b, 8336), k_off, k_len) == 1) ? 1 : 0 in
  chk(b, cname_off, cname_len, ok);

effect(openat, read, write, close, unlink, symlink, proc)
fn run_gate_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) in
  let s1 = z0 != 999999999 ? sha256_small(b, 136, 67) : 0 in
  let h1 = s1 != 999999999 ? hex_encode_32(b, 37728) : 0 in
  // 1. valid_full_scorecard
  let a1 = h1 != 999999999 ? make_asc(b, 204, 7, 30, 30, 136, 67, 170, 0, 0) : 0 in
  let r1 = a1 != 999999999 ? g_run_ver(b, 253, 15360, a1) : (0 - 1) in
  let k1 = chk(b, 434, 20, (r1 == 0 && has_sub(b, 28672, rd64(b, 8328), 37728, 64) == 1 && has_sub(b, 28672, rd64(b, 8328), 455, 13) == 1) ? 1 : 0) in
  // 2. valid_smoke_scorecard
  let a2 = k1 != 999999999 ? make_asc(b, 204, 23, 3, 3, 136, 67, 170, 0, 0) : 0 in
  let r2 = a2 != 999999999 ? g_run_ver(b, 262, 15872, a2) : (0 - 1) in
  let k2 = chk(b, 469, 21, (r2 == 0 && has_sub(b, 28672, rd64(b, 8328), 491, 12) == 1) ? 1 : 0) in
  // 3. neg_bad_magic
  let k3 = k2 != 999999999 ? g_chk_neg(b, 272, 209, 7, 30, 30, 170, 0, 0, 504, 13, 518, 9) : 0 in
  // 4. neg_truncated
  let j4 = k3 != 999999999 ? pjoin(b, 15872, 13824, 283) : 0 in
  let w4 = j4 != 999999999 ? write_file(b, 15872, 204, 4) : 0 in
  let av4 = w4 != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 214) + wr64(b, 12352+16, b + 15872) + wr64(b, 12352+24, 0)) : 0 in
  let r4 = av4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k4 = chk(b, 528, 13, (r4 != 0 && has_sub(b, 32768, rd64(b, 8336), 542, 16) == 1) ? 1 : 0) in
  // 5..10
  let k5 = k4 != 999999999 ? g_chk_neg(b, 293, 204, 6, 30, 30, 170, 0, 0, 559, 13, 573, 13) : 0 in
  let k6 = k5 != 999999999 ? g_chk_neg(b, 303, 204, 7, 5, 5, 170, 0, 0, 587, 20, 608, 22) : 0 in
  let k7 = k6 != 999999999 ? g_chk_neg(b, 313, 204, 7, 30, 29, 170, 0, 0, 631, 17, 649, 19) : 0 in
  let k8 = k7 != 999999999 ? g_chk_neg(b, 323, 204, 7, 30, 30, 170, 0, 1, 669, 19, 689, 23) : 0 in
  let k9 = k8 != 999999999 ? g_chk_neg(b, 334, 204, 7, 30, 30, 0, 0, 0, 713, 17, 731, 20) : 0 in
  let k10 = k9 != 999999999 ? g_chk_neg(b, 344, 204, 7, 30, 30, 170, 1, 0, 752, 20, 773, 16) : 0 in
  // 11. neg_symlink_nofollow
  let j11 = k10 != 999999999 ? pjoin(b, 15872, 13824, 354) : 0 in
  let u11 = j11 != 999999999 ? fx_unlink(b + 15872) : 0 in
  let sy11 = u11 != 999999999 ? fx_symlink(b + 15360, b + 15872) : 0 in
  let av11 = sy11 != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 214) + wr64(b, 12352+16, b + 15872) + wr64(b, 12352+24, 0)) : 0 in
  let r11 = av11 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k11 = chk(b, 790, 20, (r11 != 0 && has_sub(b, 32768, rd64(b, 8336), 811, 15) == 1) ? 1 : 0) in
  // 12..14 dedup
  let kd = k11 != 999999999 ? g_run_dedup(b) : 0 in
  // 15. hash_file_parity
  let ds = kd != 999999999 ? sha256_small(b, 383, 21) : 0 in
  let dh = ds != 999999999 ? hex_encode_32(b, 37824) : 0 in
  let av15 = dh != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 243) + wr64(b, 12352+16, b + 16384) + wr64(b, 12352+24, 0)) : 0 in
  let r15 = av15 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k15 = chk(b, 963, 16, (r15 == 0 && has_sub(b, 28672, rd64(b, 8328), 37824, 64) == 1) ? 1 : 0) in
  k15 != 999999999 ? emit_summary(b, 416, 17) : 1;

effect(openat, read, write, close, unlink, proc)
fn g_run_dedup(b:int) -> int =
  let j1 = pjoin(b, 16384, 13824, 362) in
  let w1 = j1 != 999999999 ? write_file(b, 16384, 383, 21) : 0 in
  let j2 = w1 != 999999999 ? pjoin(b, 16896, 13824, 369) : 0 in
  let w2 = j2 != 999999999 ? write_file(b, 16896, 383, 21) : 0 in
  let j3 = w2 != 999999999 ? pjoin(b, 17408, 13824, 376) : 0 in
  let w3 = j3 != 999999999 ? write_file(b, 17408, 405, 10) : 0 in
  let av12 = w3 != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 231) + wr64(b, 12352+16, b + 16384) + wr64(b, 12352+24, b + 16896) + wr64(b, 12352+32, b + 123) + wr64(b, 12352+40, 0)) : 0 in
  let r12 = av12 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k12 = chk(b, 827, 23, (r12 == 0 && has_sub(b, 28672, rd64(b, 8328), 851, 10) == 1 && has_sub(b, 28672, rd64(b, 8328), 862, 15) == 1) ? 1 : 0) in
  let av13 = k12 != 999999999 ? wr64(b, 12352+32, b + 125) : 0 in
  let r13 = av13 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k13 = chk(b, 878, 26, (r13 == 0 && has_sub(b, 28672, rd64(b, 8328), 851, 10) == 1 && has_sub(b, 28672, rd64(b, 8328), 905, 11) == 1) ? 1 : 0) in
  let av14 = k13 != 999999999 ? (wr64(b, 12352+24, b + 17408) + wr64(b, 12352+32, b + 123)) : 0 in
  let r14 = av14 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 917, 19, (r14 == 0 && has_sub(b, 28672, rd64(b, 8328), 937, 11) == 1 && has_sub(b, 28672, rd64(b, 8328), 949, 13) == 1) ? 1 : 0);

// === --scanner ===
effect(openat, read, write, close, unlink, symlink, proc)
fn sc_part1(b:int) -> int =
  let j1 = pjoin(b, 17920, 14336, 980) in
  let w1 = j1 != 999999999 ? write_file(b, 17920, 1004, 6) : 0 in
  let j2 = w1 != 999999999 ? pjoin(b, 18432, 14336, 986) : 0 in
  let w2 = j2 != 999999999 ? write_file(b, 18432, 1004, 6) : 0 in
  let j3 = w2 != 999999999 ? pjoin(b, 18944, 14336, 992) : 0 in
  let w3 = j3 != 999999999 ? write_file(b, 18944, 1004, 6) : 0 in
  let j4 = w3 != 999999999 ? pjoin(b, 19456, 14336, 998) : 0 in
  let w4 = j4 != 999999999 ? write_file(b, 19456, 1011, 5) : 0 in
  let m0 = w4 != 999999999 ? wr64(b, 8456, 0) : 0 in
  let m1 = m0 != 999999999 ? (append_byte_man(b, 48) + append_byte_man(b, 9) + append_cstr_man(b, 17920) + append_byte_man(b, 10)) : 0 in
  let m2 = m1 != 999999999 ? (append_byte_man(b, 49) + append_byte_man(b, 9) + append_cstr_man(b, 18432) + append_byte_man(b, 10)) : 0 in
  let m3 = m2 != 999999999 ? (append_byte_man(b, 48) + append_byte_man(b, 9) + append_cstr_man(b, 18944) + append_byte_man(b, 10)) : 0 in
  let m4 = m3 != 999999999 ? (append_byte_man(b, 48) + append_byte_man(b, 9) + append_cstr_man(b, 19456) + append_byte_man(b, 10)) : 0 in
  let jm = m4 != 999999999 ? pjoin(b, 19968, 14336, 1017) : 0 in
  let wm = jm != 999999999 ? write_file(b, 19968, 43008, rd64(b, 8456)) : 0 in
  let av1 = wm != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 1165) + wr64(b, 12352+16, b + 19968) + wr64(b, 12352+24, b + 127) + wr64(b, 12352+32, 0)) : 0 in
  let r1 = av1 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k1 = chk(b, 1235, 18, (r1 == 0 && has_sub(b, 28672, rd64(b, 8328), 1254, 7) == 1 && has_sub(b, 28672, rd64(b, 8328), 1262, 8) == 1 && has_sub(b, 28672, rd64(b, 8328), 1271, 12) == 1) ? 1 : 0) in
  // 2. neg_entry_symlink_nofollow
  let js = k1 != 999999999 ? pjoin(b, 20480, 14336, 1025) : 0 in
  let us = js != 999999999 ? fx_unlink(b + 20480) : 0 in
  let sy = us != 999999999 ? fx_symlink(b + 17920, b + 20480) : 0 in
  let ms = sy != 999999999 ? (wr64(b, 8456, 0) + append_byte_man(b, 48) + append_byte_man(b, 9) + append_cstr_man(b, 20480) + append_byte_man(b, 10)) : 0 in
  let jsm = ms != 999999999 ? pjoin(b, 19968, 14336, 1033) : 0 in
  let wsm = jsm != 999999999 ? write_file(b, 19968, 43008, rd64(b, 8456)) : 0 in
  let r2 = wsm != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 1284, 26, (r2 != 0 && has_sub(b, 32768, rd64(b, 8336), 1311, 21) == 1) ? 1 : 0);

effect(openat, read, write, close, unlink, proc)
fn sc_part2(b:int) -> int =
  // 3. neg_malformed_tsv
  let j3 = pjoin(b, 19968, 14336, 1041) in
  let w3 = j3 != 999999999 ? write_file(b, 19968, 1049, 12) : 0 in
  let r3 = w3 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k3 = chk(b, 1333, 17, (r3 != 0 && has_sub(b, 32768, rd64(b, 8336), 1351, 23) == 1) ? 1 : 0) in
  // 4. neg_bad_pinned_flag
  let m4 = k3 != 999999999 ? (wr64(b, 8456, 0) + append_byte_man(b, 57) + append_byte_man(b, 9) + append_cstr_man(b, 17920) + append_byte_man(b, 10)) : 0 in
  let j4 = m4 != 999999999 ? pjoin(b, 19968, 14336, 1062) : 0 in
  let w4 = j4 != 999999999 ? write_file(b, 19968, 43008, rd64(b, 8456)) : 0 in
  let r4 = w4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k4 = chk(b, 1375, 19, (r4 != 0 && has_sub(b, 32768, rd64(b, 8336), 1395, 15) == 1) ? 1 : 0) in
  // 5. neg_empty_manifest
  let j5 = k4 != 999999999 ? pjoin(b, 19968, 14336, 1071) : 0 in
  let w5 = j5 != 999999999 ? write_file(b, 19968, 43008, 0) : 0 in
  let r5 = w5 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k5 = chk(b, 1411, 18, (r5 != 0 && has_sub(b, 32768, rd64(b, 8336), 1430, 14) == 1) ? 1 : 0) in
  // 6. neg_missing_entry
  let j6 = k5 != 999999999 ? pjoin(b, 19968, 14336, 1079) : 0 in
  let w6 = j6 != 999999999 ? write_file(b, 19968, 1088, 31) : 0 in
  let r6 = w6 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k6 = chk(b, 1445, 17, (r6 != 0 && has_sub(b, 32768, rd64(b, 8336), 1311, 21) == 1) ? 1 : 0) in
  // 7. build_scorecard_ok
  let jp = k6 != 999999999 ? pjoin(b, 20992, 14336, 1120) : 0 in
  let wp = jp != 999999999 ? write_file(b, 20992, 1133, 21) : 0 in
  let ja = wp != 999999999 ? pjoin(b, 21504, 14336, 1155) : 0 in
  let av7 = ja != 999999999 ? (
    wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 1179) +
    wr64(b, 12352+16, b + 21504) + wr64(b, 12352+24, b + 1195) +
    wr64(b, 12352+32, b + 1197) + wr64(b, 12352+40, b + 1197) +
    wr64(b, 12352+48, b + 123) + wr64(b, 12352+56, b + 1200) +
    wr64(b, 12352+64, b + 1204) + wr64(b, 12352+72, b + 1210) +
    wr64(b, 12352+80, b + 123) + wr64(b, 12352+88, b + 17920) +
    wr64(b, 12352+96, b + 20992) + wr64(b, 12352+104, 0)
  ) : 0 in
  let r7 = av7 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k7 = chk(b, 1463, 18, (r7 == 0 && has_sub(b, 28672, rd64(b, 8328), 1482, 8) == 1) ? 1 : 0) in
  // 8. roundtrip_verify_scorecard_ok
  let av8 = k7 != 999999999 ? (wr64(b, 12352, b + 13824) + wr64(b, 12352+8, b + 214) + wr64(b, 12352+16, b + 21504) + wr64(b, 12352+24, 0)) : 0 in
  let r8 = av8 != 999999999 ? run_bin(b, 13824) : (0 - 1) in
  chk(b, 1491, 29, (r8 == 0 && has_sub(b, 28672, rd64(b, 8328), 1521, 45) == 1) ? 1 : 0);

effect(openat, read, write, close, unlink, symlink, proc)
fn run_scanner_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) in
  let p1 = z0 != 999999999 ? sc_part1(b) : 0 in
  let p2 = p1 != 999999999 ? sc_part2(b) : 0 in
  p2 != 999999999 ? emit_summary(b, 1214, 20) : 1;

// === --suite ===
effect(openat, read, write, close, unlink, symlink, proc)
fn su_part1(b:int) -> int =
  // 1. suite_verify_pins_ok
  let av1 = wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 1567) + wr64(b, 12352+16, b + 13824) + wr64(b, 12352+24, b + 14336) + wr64(b, 12352+32, 0) in
  let r1 = av1 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k1 = chk(b, 1774, 20, (r1 == 0 && has_sub(b, 28672, rd64(b, 8328), 1795, 17) == 1) ? 1 : 0) in
  // 2. e2e_build_smoke_scorecard
  let jbm = k1 != 999999999 ? pjoin(b, 17920, 14848, 1592) : 0 in
  let wbm = jbm != 999999999 ? write_file(b, 17920, 1614, 23) : 0 in
  let jpl = wbm != 999999999 ? pjoin(b, 20992, 14848, 1638) : 0 in
  let wpl = jpl != 999999999 ? write_file(b, 20992, 1657, 27) : 0 in
  let jas = wpl != 999999999 ? pjoin(b, 21504, 14848, 1685) : 0 in
  let av2 = jas != 999999999 ? (
    wr64(b, 12352, b + 14336) + wr64(b, 12352+8, b + 1179) +
    wr64(b, 12352+16, b + 21504) + wr64(b, 12352+24, b + 1699) +
    wr64(b, 12352+32, b + 1702) + wr64(b, 12352+40, b + 1702) +
    wr64(b, 12352+48, b + 123) + wr64(b, 12352+56, b + 1200) +
    wr64(b, 12352+64, b + 1204) + wr64(b, 12352+72, b + 1210) +
    wr64(b, 12352+80, b + 123) + wr64(b, 12352+88, b + 17920) +
    wr64(b, 12352+96, b + 20992) + wr64(b, 12352+104, 0)
  ) : 0 in
  let r2 = av2 != 999999999 ? run_bin(b, 14336) : (0 - 1) in
  let k2 = chk(b, 1813, 25, (r2 == 0 && has_sub(b, 28672, rd64(b, 8328), 1482, 8) == 1) ? 1 : 0) in
  // 3. e2e_verify_suite_smoke_ok
  let av3 = k2 != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 1579) + wr64(b, 12352+16, b + 13824) + wr64(b, 12352+24, b + 14336) + wr64(b, 12352+32, b + 21504) + wr64(b, 12352+40, 0)) : 0 in
  let r3 = av3 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 1839, 25, (r3 == 0 && has_sub(b, 28672, rd64(b, 8328), 1865, 17) == 1) ? 1 : 0);

effect(openat, read, write, close, unlink, symlink, proc)
fn su_part2(b:int) -> int =
  // 4. neg_tampered_p1_sha256 (exact 65536 copy_file cap matching C)
  let jt1 = pjoin(b, 22016, 14848, 1704) in
  let n1 = jt1 != 999999999 ? read_file(b, 13824, 65536, 65536) : 0 in
  let f1 = n1 > 0 ? buf_set_byte(b, 65536 + n1 - 1, buf_byte(b, 65536 + n1 - 1) ^ 1) : 0 in
  let w1 = f1 != 999999999 ? write_file(b, 22016, 65536, n1) : 0 in
  let av4 = w1 != 999999999 ? (wr64(b, 12352, b + 13312) + wr64(b, 12352+8, b + 1579) + wr64(b, 12352+16, b + 22016) + wr64(b, 12352+24, b + 14336) + wr64(b, 12352+32, b + 21504) + wr64(b, 12352+40, 0)) : 0 in
  let r4 = av4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k4 = chk(b, 1883, 22, (r4 != 0 && has_sub(b, 32768, rd64(b, 8336), 1906, 19) == 1) ? 1 : 0) in
  // 5. neg_wrong_size_p2
  let jt2 = k4 != 999999999 ? pjoin(b, 22528, 14848, 1713) : 0 in
  let w2 = jt2 != 999999999 ? write_file(b, 22528, 130, 5) : 0 in
  let av5 = w2 != 999999999 ? (wr64(b, 12352+16, b + 13824) + wr64(b, 12352+24, b + 22528)) : 0 in
  let r5 = av5 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k5 = chk(b, 1926, 17, (r5 != 0 && has_sub(b, 32768, rd64(b, 8336), 1944, 17) == 1) ? 1 : 0) in
  // 6. neg_symlink_p1_nofollow
  let js1 = k5 != 999999999 ? pjoin(b, 23040, 14848, 1722) : 0 in
  let us1 = js1 != 999999999 ? fx_unlink(b + 23040) : 0 in
  let sy1 = us1 != 999999999 ? fx_symlink(b + 13824, b + 23040) : 0 in
  let av6 = sy1 != 999999999 ? (wr64(b, 12352+16, b + 23040) + wr64(b, 12352+24, b + 14336)) : 0 in
  let r6 = av6 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k6 = chk(b, 1962, 23, (r6 != 0 && has_sub(b, 32768, rd64(b, 8336), 1986, 19) == 1) ? 1 : 0) in
  // 7. neg_symlink_scorecard_nofollow
  let jsa = k6 != 999999999 ? pjoin(b, 23552, 14848, 1731) : 0 in
  let usa = jsa != 999999999 ? fx_unlink(b + 23552) : 0 in
  let sya = usa != 999999999 ? fx_symlink(b + 21504, b + 23552) : 0 in
  let av7 = sya != 999999999 ? (wr64(b, 12352+16, b + 13824) + wr64(b, 12352+32, b + 23552)) : 0 in
  let r7 = av7 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k7 = chk(b, 2006, 30, (r7 != 0 && has_sub(b, 32768, rd64(b, 8336), 2037, 19) == 1) ? 1 : 0) in
  // 8. neg_corrupted_scorecard_payload
  let jcb = k7 != 999999999 ? pjoin(b, 24064, 14848, 1741) : 0 in
  let na = jcb != 999999999 ? read_file(b, 21504, 65536, 65536) : 0 in
  let f8 = na > 128 ? buf_set_byte(b, 65536 + na - 1, buf_byte(b, 65536 + na - 1) ^ 255) : 0 in
  let w8 = f8 != 999999999 ? write_file(b, 24064, 65536, na) : 0 in
  let av8 = w8 != 999999999 ? wr64(b, 12352+32, b + 24064) : 0 in
  let r8 = av8 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k8 = chk(b, 2057, 31, (r8 != 0 && has_sub(b, 32768, rd64(b, 8336), 2089, 18) == 1) ? 1 : 0) in
  // 9. neg_bad_scorecard_magic
  let jmg = k8 != 999999999 ? pjoin(b, 24576, 14848, 1748) : 0 in
  let nb = jmg != 999999999 ? read_file(b, 21504, 65536, 65536) : 0 in
  let f9 = nb > 4 ? buf_set_byte(b, 65536, 88) : 0 in
  let w9 = f9 != 999999999 ? write_file(b, 24576, 65536, nb) : 0 in
  let av9 = w9 != 999999999 ? wr64(b, 12352+32, b + 24576) : 0 in
  let r9 = av9 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 2108, 23, (r9 != 0 && has_sub(b, 32768, rd64(b, 8336), 2132, 13) == 1) ? 1 : 0);

effect(openat, read, write, close, unlink, symlink, proc)
fn run_suite_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) in
  let p1 = z0 != 999999999 ? su_part1(b) : 0 in
  let p2 = p1 != 999999999 ? su_part2(b) : 0 in
  p2 != 999999999 ? emit_summary(b, 1755, 18) : 1;

effect(mmap, openat, read, write, close, unlink, symlink, proc)
fn do_main(b:int) -> int =
  let _ip0 = init_pool_0(b) in
  let _ip1 = _ip0 != 999999999 ? init_pool_1(b) : 0 in
  let _ip2 = _ip1 != 999999999 ? init_pool_2(b) : 0 in
  let _ip3 = _ip2 != 999999999 ? init_pool_3(b) : 0 in
  let _ip4 = _ip3 != 999999999 ? init_pool_4(b) : 0 in
  let _ip5 = _ip4 != 999999999 ? init_pool_5(b) : 0 in
  let _ip6 = _ip5 != 999999999 ? init_shak(b) : 0 in
  let ac = cli_argc() in
  let l1 = (_ip6 != 999999999 && ac >= 2) ? copy_argv(b, 1, 12800) : 0 in
  let is_g = (ac == 4 && l1 != 999999999 && s_eq(b, 12800, 68) == 1) ? 1 : 0 in
  is_g == 1 ? (
    let c2 = copy_argv(b, 2, 13312) in
    let c3 = c2 != 999999999 ? copy_argv(b, 3, 13824) : 0 in
    c3 != 999999999 ? run_gate_suite(b) : 2
  ) : (
    let is_sc = (ac == 5 && l1 != 999999999 && s_eq(b, 12800, 75) == 1) ? 1 : 0 in
    is_sc == 1 ? (
      let c2 = copy_argv(b, 2, 13312) in
      let c3 = c2 != 999999999 ? copy_argv(b, 3, 13824) : 0 in
      let c4 = c3 != 999999999 ? copy_argv(b, 4, 14336) : 0 in
      c4 != 999999999 ? run_scanner_suite(b) : 2
    ) : (
      let is_su = (ac == 6 && l1 != 999999999 && s_eq(b, 12800, 85) == 1) ? 1 : 0 in
      is_su == 1 ? (
        let c2 = copy_argv(b, 2, 13312) in
        let c3 = c2 != 999999999 ? copy_argv(b, 3, 13824) : 0 in
        let c4 = c3 != 999999999 ? copy_argv(b, 4, 14336) : 0 in
        let c5 = c4 != 999999999 ? copy_argv(b, 5, 14848) : 0 in
        c5 != 999999999 ? run_suite_suite(b) : 2
      ) : (
        let e = _ip6 != 999999999 ? put_s(b, 2, 0, 61) : 0 in
        e != 999999999 ? 2 : 2
      )
    )
  );

effect(mmap, openat, read, write, close, unlink, symlink, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
