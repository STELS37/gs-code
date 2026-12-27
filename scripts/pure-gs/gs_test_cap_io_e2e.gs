import "std/slice.gs"







/// Returns offset of first occurrence of needle in haystack, or -1 if absent.

effect(fs_rw, mmap)

/// Drains file descriptor fd into dst up to cap bytes and returns total read.

effect(proc, fs_ro, mmap)
/// Executes the configured shell command via vfork/execve and captures output and status.
effect(fs_rw, mmap)
/// Prints failure message msg and returns non-zero exit code rc.

/// Returns 1 if captured output in ctx contains token tok of length tlen.
fn w21_4ae60d_has_tok(ctx:int, tok:int, tlen:int) -> int =
  bslice_find_sub(bslice_get_u64_le(ctx, 48), bslice_get_u64_le(ctx, 96), tok, tlen, bslice_get_u64_le(ctx, 8) + 64);

effect(fs_ro, proc, mmap)
/// Stores byte value v at offset off inside static test pool buffer p.
fn w21_4ae60d_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded capability I/O script pool chunk 0 in buffer p.
fn w21_4ae60d_init_c_0(p:int) -> int = buf_set_u64(p, 0, 8314034342958031407) + buf_set_u64(p, 8, 6071221735266254952) + buf_set_u64(p, 16, 7795575320214453576) + buf_set_u64(p, 24, 7593758569219056495);
/// Initializes embedded capability I/O script pool chunk 1 in buffer p.
fn w21_4ae60d_init_c_1(p:int) -> int = buf_set_u64(p, 32, 7795575320214452846) + buf_set_u64(p, 40, 7955998172547998575) + buf_set_u64(p, 48, 7094066006648500026) + buf_set_u64(p, 56, 3418922014268354153);
/// Initializes embedded capability I/O script pool chunk 2 in buffer p.
fn w21_4ae60d_init_c_2(p:int) -> int = buf_set_u64(p, 64, 7593758568381049186) + buf_set_u64(p, 72, 8286744713259596398) + buf_set_u64(p, 80, 2322579110248871013) + buf_set_u64(p, 88, 7239378243728588114);
/// Initializes embedded capability I/O script pool chunk 3 in buffer p.
fn w21_4ae60d_init_c_3(p:int) -> int = buf_set_u64(p, 96, 2603710978985763369) + buf_set_u64(p, 104, 2337488489117609256) + buf_set_u64(p, 112, 3418352462948492333) + buf_set_u64(p, 120, 8028071374342681447);
/// Initializes embedded capability I/O script pool chunk 4 in buffer p.
fn w21_4ae60d_init_c_4(p:int) -> int = buf_set_u64(p, 128, 6365935029577737517) + buf_set_u64(p, 136, 8367753125562964056) + buf_set_u64(p, 144, 2336649294048682354) + buf_set_u64(p, 152, 2474486249254449709);
/// Initializes embedded capability I/O script pool chunk 5 in buffer p.
fn w21_4ae60d_init_c_5(p:int) -> int = buf_set_u64(p, 160, 2322542706829893671) + buf_set_u64(p, 168, 8083152581966457709) + buf_set_u64(p, 176, 8314035442079244832) + buf_set_u64(p, 184, 2467223065036077858);
/// Initializes embedded capability I/O script pool chunk 6 in buffer p.
fn w21_4ae60d_init_c_6(p:int) -> int = buf_set_u64(p, 192, 7954869266076882724) + buf_set_u64(p, 200, 7290874134222167926) + buf_set_u64(p, 208, 4846242773388650092) + buf_set_u64(p, 216, 8315667288277794123);
/// Initializes embedded capability I/O script pool chunk 7 in buffer p.
fn w21_4ae60d_init_c_7(p:int) -> int = buf_set_u64(p, 224, 7308321210148941919) + buf_set_u64(p, 232, 5701622147184354606) + buf_set_u64(p, 240, 8315667288277794116) + buf_set_u64(p, 248, 7233174018434821983);
/// Initializes embedded capability I/O script pool chunk 8 in buffer p.
fn w21_4ae60d_init_c_8(p:int) -> int = buf_set_u64(p, 256, 7431004404094625070) + buf_set_u64(p, 264, 8391173049715549027) + buf_set_u64(p, 272, 8391100147834645604) + buf_set_u64(p, 280, 8308909454651913313);
/// Initializes embedded capability I/O script pool chunk 9 in buffer p.
fn w21_4ae60d_init_c_9(p:int) -> int = buf_set_u64(p, 288, 7810775775822750240) + buf_set_u64(p, 296, 8462313678005299302) + buf_set_u64(p, 304, 8246987515344282994) + buf_set_u64(p, 312, 8533869804546109283);
/// Initializes embedded capability I/O script pool chunk 10 in buffer p.
fn w21_4ae60d_init_c_10(p:int) -> int = buf_set_u64(p, 320, 2482378824050304351) + buf_set_u64(p, 328, 5639953837343059232) + buf_set_u64(p, 336, 2333818326481576534) + buf_set_u64(p, 344, 7596557122782850605);
/// Initializes embedded capability I/O script pool chunk 11 in buffer p.
fn w21_4ae60d_init_c_11(p:int) -> int = buf_set_u64(p, 352, 7598805624057307234) + buf_set_u64(p, 360, 2603679214195253347) + buf_set_u64(p, 368, 8027778951532457810) + buf_set_u64(p, 376, 3271146553073300595);
/// Initializes embedded capability I/O script pool chunk 12 in buffer p.
fn w21_4ae60d_init_c_12(p:int) -> int = buf_set_u64(p, 384, 7435270853021889383) + buf_set_u64(p, 392, 7809078353464418163) + buf_set_u64(p, 400, 2337136347668754021) + buf_set_u64(p, 408, 4261050949676573730);
/// Initializes embedded capability I/O script pool chunk 13 in buffer p.
fn w21_4ae60d_init_c_13(p:int) -> int = buf_set_u64(p, 416, 8029404802777835296) + buf_set_u64(p, 424, 3251707135891108979) + buf_set_u64(p, 432, 3251708235536757875) + buf_set_u64(p, 440, 8299942953411965775);
/// Initializes embedded capability I/O script pool chunk 14 in buffer p.
fn w21_4ae60d_init_c_14(p:int) -> int = buf_set_u64(p, 448, 3275369751335300197) + buf_set_u64(p, 456, 3419189986777527664) + buf_set_u64(p, 464, 8025259948011385459) + buf_set_u64(p, 472, 8299681532767002468);
/// Initializes embedded capability I/O script pool chunk 15 in buffer p.
fn w21_4ae60d_init_c_15(p:int) -> int = buf_set_u64(p, 480, 5702720550857416738) + buf_set_u64(p, 488, 2459080240215564868) + buf_set_u64(p, 496, 8100131176262357540) + buf_set_u64(p, 504, 7070689294019425140);
/// Initializes embedded capability I/O script pool chunk 16 in buffer p.
fn w21_4ae60d_init_c_16(p:int) -> int = buf_set_u64(p, 512, 7578763365081442677) + buf_set_u64(p, 520, 8389754676365648750) + buf_set_u64(p, 528, 7291136636880972897) + buf_set_u64(p, 536, 3419188058521428344);
/// Initializes embedded capability I/O script pool chunk 17 in buffer p.
fn w21_4ae60d_init_c_17(p:int) -> int = buf_set_u64(p, 544, 8299412185838281059) + buf_set_u64(p, 552, 7867618551685083749) + buf_set_u64(p, 560, 2315540045419669857) + buf_set_u64(p, 568, 3342645585526596642);
/// Initializes embedded capability I/O script pool chunk 18 in buffer p.
fn w21_4ae60d_init_c_18(p:int) -> int = buf_set_u64(p, 576, 7146417799746186341) + buf_set_u64(p, 584, 8244230739016049505) + buf_set_u64(p, 592, 8314035442079244832) + buf_set_u64(p, 600, 7597116742957867042);
/// Initializes embedded capability I/O script pool chunk 19 in buffer p.
fn w21_4ae60d_init_c_19(p:int) -> int = buf_set_u64(p, 608, 5918893333059691878) + buf_set_u64(p, 616, 7308339910404498735) + buf_set_u64(p, 624, 8027997771458097011) + buf_set_u64(p, 632, 7305798977971385133);
/// Initializes embedded capability I/O script pool chunk 20 in buffer p.
fn w21_4ae60d_init_c_20(p:int) -> int = buf_set_u64(p, 640, 8315164890018966831) + buf_set_u64(p, 648, 2315534583378620020) + buf_set_u64(p, 656, 7957694959391485229) + buf_set_u64(p, 664, 7166121103913394291);
/// Initializes embedded capability I/O script pool chunk 21 in buffer p.
fn w21_4ae60d_init_c_21(p:int) -> int = buf_set_u64(p, 672, 2320233913238252641) + buf_set_u64(p, 680, 8241987958600838445) + buf_set_u64(p, 688, 4284168397239185965) + buf_set_u64(p, 696, 2334681474402512928);
/// Initializes embedded capability I/O script pool chunk 22 in buffer p.
fn w21_4ae60d_init_c_22(p:int) -> int = buf_set_u64(p, 704, 2478507435164334887) + buf_set_u64(p, 712, 2462380910790713914) + buf_set_u64(p, 720, 2475636339810263395) + buf_set_u64(p, 728, 8103229620552229219);
/// Initializes embedded capability I/O script pool chunk 23 in buffer p.
fn w21_4ae60d_init_c_23(p:int) -> int = buf_set_u64(p, 736, 4210972729994388017) + buf_set_u64(p, 744, 6664585425856067685) + buf_set_u64(p, 752, 6279181302337906542) + buf_set_u64(p, 760, 8030879308016869935);
/// Initializes embedded capability I/O script pool chunk 24 in buffer p.
fn w21_4ae60d_init_c_24(p:int) -> int = buf_set_u64(p, 768, 8295743115314799214) + buf_set_u64(p, 776, 7166123461916631144) + buf_set_u64(p, 784, 8315667409884178802) + buf_set_u64(p, 792, 2334109707081490466);
/// Initializes embedded capability I/O script pool chunk 25 in buffer p.
fn w21_4ae60d_init_c_25(p:int) -> int = buf_set_u64(p, 800, 7882832494161636653) + buf_set_u64(p, 808, 2603679184437145189) + buf_set_u64(p, 816, 7813865618886963026) + buf_set_u64(p, 824, 7578837311512605541);
/// Initializes embedded capability I/O script pool chunk 26 in buffer p.
fn w21_4ae60d_init_c_26(p:int) -> int = buf_set_u64(p, 832, 7163386916009880943) + buf_set_u64(p, 840, 7435001433720434533) + buf_set_u64(p, 848, 7074969352325309043) + buf_set_u64(p, 856, 2315525774161896545);
/// Initializes embedded capability I/O script pool chunk 27 in buffer p.
fn w21_4ae60d_init_c_27(p:int) -> int = buf_set_u64(p, 864, 3271135480399473965) + buf_set_u64(p, 872, 3411234971748297060) + buf_set_u64(p, 880, 7866993740126314851) + buf_set_u64(p, 888, 2338620985859206753);
/// Initializes embedded capability I/O script pool chunk 28 in buffer p.
fn w21_4ae60d_init_c_28(p:int) -> int = buf_set_u64(p, 896, 3342903897744679970) + buf_set_u64(p, 904, 3255293437912511338) + buf_set_u64(p, 912, 2338334056324228466) + buf_set_u64(p, 920, 7809632575167471664);
/// Initializes embedded capability I/O script pool chunk 29 in buffer p.
fn w21_4ae60d_init_c_29(p:int) -> int = buf_set_u64(p, 928, 3255293509618594401) + buf_set_u64(p, 936, 8227357857031480179) + buf_set_u64(p, 944, 3404194052746605413) + buf_set_u64(p, 952, 7812748569684108644);
/// Initializes embedded capability I/O script pool chunk 30 in buffer p.
fn w21_4ae60d_init_c_30(p:int) -> int = buf_set_u64(p, 960, 8367753189935428128) + buf_set_u64(p, 968, 8388368156685395304) + buf_set_u64(p, 976, 2322565920187953696) + buf_set_u64(p, 984, 3251635354237887860);
/// Initializes embedded capability I/O script pool chunk 31 in buffer p.
fn w21_4ae60d_init_c_31(p:int) -> int = buf_set_u64(p, 992, 7017223220711530597) + buf_set_u64(p, 1000, 2322487856140201572) + buf_set_u64(p, 1008, 2892474383466718580) + buf_set_u64(p, 1016, 2334672639569782130);
/// Initializes embedded capability I/O script pool chunk 32 in buffer p.
fn w21_4ae60d_init_c_32(p:int) -> int = buf_set_u64(p, 1024, 8299948450940152877) + buf_set_u64(p, 1032, 8944261475697845110) + buf_set_u64(p, 1040, 7146403850817267488) + buf_set_u64(p, 1048, 2328451465071184160);
/// Initializes embedded capability I/O script pool chunk 33 in buffer p.
fn w21_4ae60d_init_c_33(p:int) -> int = buf_set_u64(p, 1056, 2982919462637829244) + buf_set_u64(p, 1064, 7142774086894952482) + buf_set_u64(p, 1072, 4424540872107436147) + buf_set_u64(p, 1080, 4706301332525949986);
/// Initializes embedded capability I/O script pool chunk 34 in buffer p.
fn w21_4ae60d_init_c_34(p:int) -> int = buf_set_u64(p, 1088, 2603137993118075715) + buf_set_u64(p, 1096, 5423250188743490353) + buf_set_u64(p, 1104, 4265511517806818592) + buf_set_u64(p, 1112, 8439828453922972704);
/// Initializes embedded capability I/O script pool chunk 35 in buffer p.
fn w21_4ae60d_init_c_35(p:int) -> int = buf_set_u64(p, 1120, 9016271544831194166) + buf_set_u64(p, 1128, 2330135916076629024) + buf_set_u64(p, 1136, 7290874207149184804) + buf_set_u64(p, 1144, 4922192639679293036);
/// Initializes embedded capability I/O script pool chunk 36 in buffer p.
fn w21_4ae60d_init_c_36(p:int) -> int = buf_set_u64(p, 1152, 6998730298690529568) + buf_set_u64(p, 1160, 7598259195567172471) + buf_set_u64(p, 1168, 2965476529659737198) + buf_set_u64(p, 1176, 2338620986089290530);
/// Initializes embedded capability I/O script pool chunk 37 in buffer p.
fn w21_4ae60d_init_c_37(p:int) -> int = buf_set_u64(p, 1184, 2459032604769723426) + buf_set_u64(p, 1192, 2322587610224145444) + buf_set_u64(p, 1200, 3472329327052354403) + buf_set_u64(p, 1208, 3618982282153898528);
/// Initializes embedded capability I/O script pool chunk 38 in buffer p.
fn w21_4ae60d_init_c_38(p:int) -> int = buf_set_u64(p, 1216, 2319952438005611321) + buf_set_u64(p, 1224, 2321379246761586741) + buf_set_u64(p, 1232, 2338321621618733364) + buf_set_u64(p, 1240, 3976995337283903538);
/// Initializes embedded capability I/O script pool chunk 39 in buffer p.
fn w21_4ae60d_init_c_39(p:int) -> int = buf_set_u64(p, 1248, 8314524775690023968) + buf_set_u64(p, 1256, 4116343042957390368) + buf_set_u64(p, 1264, 7526394840900187168) + buf_set_u64(p, 1272, 8242558390096896544);
/// Initializes embedded capability I/O script pool chunk 40 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_40(p:int) -> int = buf_set_u64(p, 1280, 2482441273109409897) + buf_set_u64(p, 1288, 3251709347750044192) + buf_set_u64(p, 1296, 7308609312261040429) + buf_set_u64(p, 1304, 5918893332924298350);
/// Initializes embedded capability I/O script pool chunk 41 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_41(p:int) -> int = buf_set_u64(p, 1312, 7810775776113095471) + buf_set_u64(p, 1320, 7017504821572757606) + buf_set_u64(p, 1328, 7813587218956103024) + buf_set_u64(p, 1336, 2315540045420389225);
/// Initializes embedded capability I/O script pool chunk 42 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_42(p:int) -> int = buf_set_u64(p, 1344, 3345171150850696226) + buf_set_u64(p, 1352, 7146417799746186341) + buf_set_u64(p, 1360, 8244230739016049505) + buf_set_u64(p, 1368, 8314035442079244832);
/// Initializes embedded capability I/O script pool chunk 43 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_43(p:int) -> int = buf_set_u64(p, 1376, 7595150837642240034) + buf_set_u64(p, 1384, 3255293496733691503) + buf_set_u64(p, 1392, 2338338394291135347) + buf_set_u64(p, 1400, 7809632575167471667);
/// Initializes embedded capability I/O script pool chunk 44 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_44(p:int) -> int = buf_set_u64(p, 1408, 7815279607915836001) + buf_set_u64(p, 1416, 2317427946423335796) + buf_set_u64(p, 1424, 8874382795211219067) + buf_set_u64(p, 1432, 8439828453922972704);
/// Initializes embedded capability I/O script pool chunk 45 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_45(p:int) -> int = buf_set_u64(p, 1440, 2603145666865673270) + buf_set_u64(p, 1448, 3762323320276730192) + buf_set_u64(p, 1456, 4706301331452863520) + buf_set_u64(p, 1464, 2603137993118075715);
/// Initializes embedded capability I/O script pool chunk 46 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_46(p:int) -> int = buf_set_u64(p, 1472, 2603217063600208691) + buf_set_u64(p, 1480, 8083775668826295877) + buf_set_u64(p, 1488, 8944261475697847407) + buf_set_u64(p, 1496, 3762310126020535328);
/// Initializes embedded capability I/O script pool chunk 47 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_47(p:int) -> int = buf_set_u64(p, 1504, 2819371527208729632) + buf_set_u64(p, 1512, 2603208602184478843) + buf_set_u64(p, 1520, 8367753125559762225) + buf_set_u64(p, 1528, 2478989848882738021);
/// Initializes embedded capability I/O script pool chunk 48 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_48(p:int) -> int = buf_set_u64(p, 1536, 4261025527241915680) + buf_set_u64(p, 1544, 3539952878158052640) + buf_set_u64(p, 1552, 2319389203880878135) + buf_set_u64(p, 1560, 3977277087993051953);
/// Initializes embedded capability I/O script pool chunk 49 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_49(p:int) -> int = buf_set_u64(p, 1568, 4264944238190998816) + buf_set_u64(p, 1576, 3684005183621194528) + buf_set_u64(p, 1584, 2322502947644125746) + buf_set_u64(p, 1592, 3472592209115639907);
/// Initializes embedded capability I/O script pool chunk 50 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_50(p:int) -> int = buf_set_u64(p, 1600, 7142774086894100529) + buf_set_u64(p, 1608, 3544952070152003696) + buf_set_u64(p, 1616, 8098351993524858912) + buf_set_u64(p, 1624, 2320820767601144352);
/// Initializes embedded capability I/O script pool chunk 51 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_51(p:int) -> int = buf_set_u64(p, 1632, 2337477196688400432) + buf_set_u64(p, 1640, 3467831310882453298) + buf_set_u64(p, 1648, 3612010472195960864) + buf_set_u64(p, 1656, 2319389220943437879);
/// Initializes embedded capability I/O script pool chunk 52 in buffer p.
fn w22_gs_test_cap_io_e2e_4ae60d_init_c_52(p:int) -> int = buf_set_u64(p, 1664, 3977277087993051952) + buf_set_u64(p, 1672, 2322502947761568032) + buf_set_u64(p, 1680, 3684007305749229667) + buf_set_u64(p, 1688, 4116413630461456672);
/// Initializes embedded capability I/O script pool chunk 53 in buffer p.
fn init_c_53(p:int) -> int = buf_set_u64(p, 1696, 3539882221936128544) + buf_set_u64(p, 1704, 3828122494752202811) + buf_set_u64(p, 1712, 7142774086894100537) + buf_set_u64(p, 1720, 2319688270624661616);
/// Initializes embedded capability I/O script pool chunk 54 in buffer p.
fn init_c_54(p:int) -> int = buf_set_u64(p, 1728, 2337477196688400432) + buf_set_u64(p, 1736, 3467826826921123897) + buf_set_u64(p, 1744, 3611939817033769019) + buf_set_u64(p, 1752, 2322502947644127029);
/// Initializes embedded capability I/O script pool chunk 55 in buffer p.
fn init_c_55(p:int) -> int = buf_set_u64(p, 1760, 3972237681900941411) + buf_set_u64(p, 1768, 8391162080152727584) + buf_set_u64(p, 1776, 7233174017507861024) + buf_set_u64(p, 1784, 2330450273260432485);
/// Initializes embedded capability I/O script pool chunk 56 in buffer p.
fn init_c_56(p:int) -> int = buf_set_u64(p, 1792, 7290884072638732068) + buf_set_u64(p, 1800, 7310018534394848876) + buf_set_u64(p, 1808, 6074873350821060720) + buf_set_u64(p, 1816, 8367824980214305349);
/// Initializes embedded capability I/O script pool chunk 57 in buffer p.
fn init_c_57(p:int) -> int = buf_set_u64(p, 1824, 2323048313888535922) + buf_set_u64(p, 1832, 8389759096066161456) + buf_set_u64(p, 1840, 5713185843525918822) + buf_set_u64(p, 1848, 2831444061333898591);
/// Initializes embedded capability I/O script pool chunk 58 in buffer p.
fn init_c_58(p:int) -> int = buf_set_u64(p, 1856, 4998801287702201088) + buf_set_u64(p, 1864, 6000765351948666162) + buf_set_u64(p, 1872, 5496997668469162847) + buf_set_u64(p, 1880, 4998801287955436617);
/// Initializes embedded capability I/O script pool chunk 59 in buffer p.
fn init_c_59(p:int) -> int = buf_set_u64(p, 1888, 2329296972264850738) + buf_set_u64(p, 1896, 7091318245419017594) + buf_set_u64(p, 1904, 6873467693130923363) + buf_set_u64(p, 1912, 2320547273835241827);
/// Initializes embedded capability I/O script pool chunk 60 in buffer p.
fn init_c_60(p:int) -> int = buf_set_u64(p, 1920, 7310293699583045488) + buf_set_u64(p, 1928, 6874574879865781619) + buf_set_u64(p, 1936, 3401692633828257893) + buf_set_u64(p, 1944, 4702707247183039029);
/// Initializes embedded capability I/O script pool chunk 61 in buffer p.
fn init_c_61(p:int) -> int = buf_set_u64(p, 1952, 6436850359414702416) + buf_set_u64(p, 1960, 4414990283239803231) + w21_4ae60d_set_b(p, 1968, 70) + w21_4ae60d_set_b(p, 1969, 65) + w21_4ae60d_set_b(p, 1970, 73) + w21_4ae60d_set_b(p, 1971, 76) + w21_4ae60d_set_b(p, 1972, 10) + w21_4ae60d_set_b(p, 1973, 0);
/// Initializes static script pool chunk group 0 (chunks 0..15) in buffer p.
fn w21_4ae60d_init_g_0(p:int) -> int = w21_4ae60d_init_c_0(p) + w21_4ae60d_init_c_1(p) + w21_4ae60d_init_c_2(p) + w21_4ae60d_init_c_3(p) + w21_4ae60d_init_c_4(p) + w21_4ae60d_init_c_5(p) + w21_4ae60d_init_c_6(p) + w21_4ae60d_init_c_7(p) + w21_4ae60d_init_c_8(p) + w21_4ae60d_init_c_9(p) + w21_4ae60d_init_c_10(p) + w21_4ae60d_init_c_11(p) + w21_4ae60d_init_c_12(p) + w21_4ae60d_init_c_13(p) + w21_4ae60d_init_c_14(p) + w21_4ae60d_init_c_15(p);
/// Initializes static script pool chunk group 1 (chunks 16..31) in buffer p.
fn w21_4ae60d_init_g_1(p:int) -> int = w21_4ae60d_init_c_16(p) + w21_4ae60d_init_c_17(p) + w21_4ae60d_init_c_18(p) + w21_4ae60d_init_c_19(p) + w21_4ae60d_init_c_20(p) + w21_4ae60d_init_c_21(p) + w21_4ae60d_init_c_22(p) + w21_4ae60d_init_c_23(p) + w21_4ae60d_init_c_24(p) + w21_4ae60d_init_c_25(p) + w21_4ae60d_init_c_26(p) + w21_4ae60d_init_c_27(p) + w21_4ae60d_init_c_28(p) + w21_4ae60d_init_c_29(p) + w21_4ae60d_init_c_30(p) + w21_4ae60d_init_c_31(p);
/// Initializes static script pool chunk group 2 (chunks 32..47) in buffer p.
fn w21_4ae60d_init_g_2(p:int) -> int = w21_4ae60d_init_c_32(p) + w21_4ae60d_init_c_33(p) + w21_4ae60d_init_c_34(p) + w21_4ae60d_init_c_35(p) + w21_4ae60d_init_c_36(p) + w21_4ae60d_init_c_37(p) + w21_4ae60d_init_c_38(p) + w21_4ae60d_init_c_39(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_40(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_41(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_42(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_43(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_44(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_45(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_46(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_47(p);
/// Initializes static script pool chunk group 3 (chunks 48..61) in buffer p.
fn w21_4ae60d_init_g_3(p:int) -> int = w22_gs_test_cap_io_e2e_4ae60d_init_c_48(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_49(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_50(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_51(p) + w22_gs_test_cap_io_e2e_4ae60d_init_c_52(p) + init_c_53(p) + init_c_54(p) + init_c_55(p) + init_c_56(p) + init_c_57(p) + init_c_58(p) + init_c_59(p) + init_c_60(p) + init_c_61(p);
/// Populates the complete embedded capability I/O test script pool in buffer p.
fn w21_4ae60d_init_pool(p:int) -> int = w21_4ae60d_init_g_0(p) + w21_4ae60d_init_g_1(p) + w21_4ae60d_init_g_2(p) + w21_4ae60d_init_g_3(p);

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint running the capability I/O end-to-end verification harness.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = w21_4ae60d_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16576 in
  let out_b = mem + 20480 in
  let uc = bslice_put_u64_le(ctx, 0, pool) + bslice_put_u64_le(ctx, 8, st) + bslice_put_u64_le(ctx, 16, pfd) + bslice_put_u64_le(ctx, 24, wstat) + bslice_put_u64_le(ctx, 32, argv) + bslice_put_u64_le(ctx, 40, envp) + bslice_put_u64_le(ctx, 48, out_b) + bslice_put_u64_le(ctx, 56, 65536) in
  let ue = bslice_put_u64_le(envp, 0, pool + 13) + bslice_put_u64_le(envp, 8, 0) in
  let rc = bslice_run_sh_simple(ctx + (uc + ue) * 0, pool + 79) in
  let ok = w21_4ae60d_has_tok(ctx, pool + 1857, 12) in
  rc != 0 || ok < 0 ? bslice_fail_msg(pool + 1947 + (rc + ok) * 0, 1) :
  let w = bslice_emit_cstr(1, pool + 1870 + (rc + ok) * 0) in
  sys_exit(0 + w * 0);
