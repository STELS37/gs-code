// Module: scripts/pure-gs/gs_test_cap_io_runtime.gs
// Role: Pure-GS zero-libc test harness for capability-based I/O runtime (imports std/slice.gs).
// Returns: Exit code 0 on passing cap-IO runtime assertions; non-zero via cior_fail_msg on mismatch.
// Effects: Declares proc, fs_ro, fs_rw, and mmap effects for fd/runtime test execution; zero libc.
// Safety: Bounded destination capacity in cior_read_all_fd and explicit substring/assertion checks.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"

/// W22 gs test cap io runtime 061ca0 find sub (hay, hlen, ndl, nlen, st) -> int.

/// Cior read all fd (fd, dst, cap, st) -> int.

effect(proc, fs_ro, mmap)
/// Cior run ctx (ctx) -> int.
effect(fs_rw, mmap)
/// Cior fail msg (msg, rc) -> int.

/// Cior set b (p, off, v) -> int.
effect(fs_ro, proc, mmap)
fn cior_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Cior init c 0 (p) -> int.
fn cior_init_c_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 6071221735266254952) & 0) + (buf_set_u64(p, 16, 7795575320214453576) & 0) + (buf_set_u64(p, 24, 7593758569219056495) & 0);
/// Cior init c 1 (p) -> int.
fn cior_init_c_1(p:int) -> int = (buf_set_u64(p, 32, 7795575320214452846) & 0) + (buf_set_u64(p, 40, 7955998172547998575) & 0) + (buf_set_u64(p, 48, 7094066006648500026) & 0) + (buf_set_u64(p, 56, 3418922014268354153) & 0);
/// Cior init c 2 (p) -> int.
fn cior_init_c_2(p:int) -> int = (buf_set_u64(p, 64, 7593758568381049186) & 0) + (buf_set_u64(p, 72, 8286744713259596398) & 0) + (buf_set_u64(p, 80, 2322579110248871013) & 0) + (buf_set_u64(p, 88, 7239378243728588114) & 0);
/// Cior init c 3 (p) -> int.
fn cior_init_c_3(p:int) -> int = (buf_set_u64(p, 96, 2603710978985763369) & 0) + (buf_set_u64(p, 104, 2337488489117609256) & 0) + (buf_set_u64(p, 112, 3418352462948492333) & 0) + (buf_set_u64(p, 120, 8028071374342681447) & 0);
/// Cior init c 4 (p) -> int.
fn cior_init_c_4(p:int) -> int = (buf_set_u64(p, 128, 6365935209047945773) & 0) + (buf_set_u64(p, 136, 8247252255970515032) & 0) + (buf_set_u64(p, 144, 3251719268011634785) & 0) + (buf_set_u64(p, 152, 2819912129390339698) & 0);
/// Cior init c 5 (p) -> int.
fn cior_init_c_5(p:int) -> int = (buf_set_u64(p, 160, 7863350182582699296) & 0) + (buf_set_u64(p, 168, 2337417823987000427) & 0) + (buf_set_u64(p, 176, 2482434898235171874) & 0) + (buf_set_u64(p, 184, 2603710975463202875) & 0);
/// Cior init c 6 (p) -> int.
fn cior_init_c_6(p:int) -> int = (buf_set_u64(p, 192, 8533869804546109271) & 0) + (buf_set_u64(p, 200, 7810700133183022431) & 0) + (buf_set_u64(p, 208, 5423250188678144614) & 0) + (buf_set_u64(p, 216, 6877954508947989053) & 0);
/// Cior init c 7 (p) -> int.
fn cior_init_c_7(p:int) -> int = (buf_set_u64(p, 224, 3343197455471829360) & 0) + (buf_set_u64(p, 232, 4922188356091538533) & 0) + (buf_set_u64(p, 240, 6877954508947989053) & 0) + (buf_set_u64(p, 248, 3342903911754196079) & 0);
/// Cior init c 8 (p) -> int.
fn cior_init_c_8(p:int) -> int = (buf_set_u64(p, 256, 4995371850036309093) & 0) + (buf_set_u64(p, 264, 7435257322516859969) & 0) + (buf_set_u64(p, 272, 8314037903335513971) & 0) + (buf_set_u64(p, 280, 7290884012329099109) & 0);
/// Cior init c 9 (p) -> int.
fn cior_init_c_9(p:int) -> int = (buf_set_u64(p, 288, 7161681220577945196) & 0) + (buf_set_u64(p, 296, 7810495692906835232) & 0) + (buf_set_u64(p, 304, 8386112019167732329) & 0) + (buf_set_u64(p, 312, 2459092180440998761) & 0);
/// Cior init c 10 (p) -> int.
fn cior_init_c_10(p:int) -> int = (buf_set_u64(p, 320, 7522819410548970020) & 0) + (buf_set_u64(p, 328, 7310034269835129711) & 0) + (buf_set_u64(p, 336, 3414698781519865645) & 0) + (buf_set_u64(p, 344, 7304687337137468263) & 0);
/// Cior init c 11 (p) -> int.
fn cior_init_c_11(p:int) -> int = (buf_set_u64(p, 352, 3251636809056347512) & 0) + (buf_set_u64(p, 360, 2474251104152592495) & 0) + (buf_set_u64(p, 368, 7939037329365606459) & 0) + (buf_set_u64(p, 376, 2333543471194076015) & 0);
/// Cior init c 12 (p) -> int.
fn cior_init_c_12(p:int) -> int = (buf_set_u64(p, 384, 2333824980480193325) & 0) + (buf_set_u64(p, 392, 3409827596864802605) & 0) + (buf_set_u64(p, 400, 8391173024907027827) & 0) + (buf_set_u64(p, 408, 8315665150698156077) & 0);
/// Cior init c 13 (p) -> int.
fn cior_init_c_13(p:int) -> int = (buf_set_u64(p, 416, 6877954509154448175) & 0) + (buf_set_u64(p, 424, 3343197455471829360) & 0) + (buf_set_u64(p, 432, 2603679196444107379) & 0) + (buf_set_u64(p, 440, 7431004403638944080) & 0);
/// Cior init c 14 (p) -> int.
fn cior_init_c_14(p:int) -> int = (buf_set_u64(p, 448, 8391173049715549027) & 0) + (buf_set_u64(p, 456, 8391100147834645604) & 0) + (buf_set_u64(p, 464, 8308909454651913313) & 0) + (buf_set_u64(p, 472, 7810775775822750240) & 0);
/// Cior init c 15 (p) -> int.
fn cior_init_c_15(p:int) -> int = (buf_set_u64(p, 480, 8462313678005299302) & 0) + (buf_set_u64(p, 488, 8246987515344282994) & 0) + (buf_set_u64(p, 496, 6873741387022937955) & 0) + (buf_set_u64(p, 504, 2315539801511650674) & 0);
/// Cior init c 16 (p) -> int.
fn cior_init_c_16(p:int) -> int = (buf_set_u64(p, 512, 2469185512315842349) & 0) + (buf_set_u64(p, 520, 5918893332858347579) & 0) + (buf_set_u64(p, 528, 8319398009853145903) & 0) + (buf_set_u64(p, 536, 7380385434711582511) & 0);
/// Cior init c 17 (p) -> int.
fn cior_init_c_17(p:int) -> int = (buf_set_u64(p, 544, 7885630519427428200) & 0) + (buf_set_u64(p, 552, 2479358237974751600) & 0) + (buf_set_u64(p, 560, 8242558390096896544) & 0) + (buf_set_u64(p, 568, 8247621641701716073) & 0);
/// Cior init c 18 (p) -> int.
fn cior_init_c_18(p:int) -> int = (buf_set_u64(p, 576, 6877954509422144869) & 0) + (buf_set_u64(p, 584, 6874027268401554802) & 0) + (buf_set_u64(p, 592, 2482441268695754099) & 0) + (buf_set_u64(p, 600, 2471422061522985504) & 0);
/// Cior init c 19 (p) -> int.
fn cior_init_c_19(p:int) -> int = (buf_set_u64(p, 608, 2459088977318980896) & 0) + (buf_set_u64(p, 616, 7002926396895875620) & 0) + (buf_set_u64(p, 624, 2482441268512056690) & 0) + (buf_set_u64(p, 632, 2459088977318980896) & 0);
/// Cior init c 20 (p) -> int.
fn cior_init_c_20(p:int) -> int = (buf_set_u64(p, 640, 7522819410548970020) & 0) + (buf_set_u64(p, 648, 7310034269835129711) & 0) + (buf_set_u64(p, 656, 3270583593444009773) & 0) + (buf_set_u64(p, 664, 8318823012534414435) & 0);
/// Cior init c 21 (p) -> int.
fn cior_init_c_21(p:int) -> int = (buf_set_u64(p, 672, 6873730473209131823) & 0) + (buf_set_u64(p, 680, 8097250257141852275) & 0) + (buf_set_u64(p, 688, 2315540045419082357) & 0) + (buf_set_u64(p, 696, 2603679201683057965) & 0);
/// Cior init c 22 (p) -> int.
fn cior_init_c_22(p:int) -> int = (buf_set_u64(p, 704, 7018912127753858898) & 0) + (buf_set_u64(p, 712, 8315666293007018099) & 0) + (buf_set_u64(p, 720, 3420032447998205986) & 0) + (buf_set_u64(p, 728, 3549716370892289390) & 0);
/// Cior init c 23 (p) -> int.
fn cior_init_c_23(p:int) -> int = (buf_set_u64(p, 736, 2459080240348275261) & 0) + (buf_set_u64(p, 744, 8100131176262357540) & 0) + (buf_set_u64(p, 752, 7070689294019425140) & 0) + (buf_set_u64(p, 760, 7578763365081442677) & 0);
/// Cior init c 24 (p) -> int.
fn cior_init_c_24(p:int) -> int = (buf_set_u64(p, 768, 8389754676365648750) & 0) + (buf_set_u64(p, 776, 7291136636880972897) & 0) + (buf_set_u64(p, 784, 3419188058521428344) & 0) + (buf_set_u64(p, 792, 8534995789177713779) & 0);
/// Cior init c 25 (p) -> int.
fn cior_init_c_25(p:int) -> int = (buf_set_u64(p, 800, 8028908166213624681) & 0) + (buf_set_u64(p, 808, 7435001433720434548) & 0) + (buf_set_u64(p, 816, 8083775668856300147) & 0) + (buf_set_u64(p, 824, 3251636754262077027) & 0);
/// Cior init c 26 (p) -> int.
fn cior_init_c_26(p:int) -> int = (buf_set_u64(p, 832, 7218537276763104045) & 0) + (buf_set_u64(p, 840, 7147026946363257449) & 0) + (buf_set_u64(p, 848, 7308547442128089953) & 0) + (buf_set_u64(p, 856, 3255293785619919476) & 0);
/// Cior init c 27 (p) -> int.
fn cior_init_c_27(p:int) -> int = (buf_set_u64(p, 864, 2338334056324228466) & 0) + (buf_set_u64(p, 872, 7809632575167471664) & 0) + (buf_set_u64(p, 880, 3255293505323627105) & 0) + (buf_set_u64(p, 888, 8227357857031480179) & 0);
/// Cior init c 28 (p) -> int.
fn cior_init_c_28(p:int) -> int = (buf_set_u64(p, 896, 4481680263594996581) & 0) + (buf_set_u64(p, 904, 3555345869180580134) & 0) + (buf_set_u64(p, 912, 2459080240348275261) & 0) + (buf_set_u64(p, 920, 8100131176262357540) & 0);
/// Cior init c 29 (p) -> int.
fn cior_init_c_29(p:int) -> int = (buf_set_u64(p, 928, 7070689294019425140) & 0) + (buf_set_u64(p, 936, 7578763365081442677) & 0) + (buf_set_u64(p, 944, 8389754676365648750) & 0) + (buf_set_u64(p, 952, 7291136636880972897) & 0);
/// Cior init c 30 (p) -> int.
fn cior_init_c_30(p:int) -> int = (buf_set_u64(p, 960, 3419188058521428344) & 0) + (buf_set_u64(p, 968, 8534995789177713779) & 0) + (buf_set_u64(p, 976, 8028908166213624681) & 0) + (buf_set_u64(p, 984, 7435001433720434548) & 0);
/// Cior init c 31 (p) -> int.
fn cior_init_c_31(p:int) -> int = (buf_set_u64(p, 992, 8083775668856300147) & 0) + (buf_set_u64(p, 1000, 3251636754262077047) & 0) + (buf_set_u64(p, 1008, 7218537276763104045) & 0) + (buf_set_u64(p, 1016, 7147026946363257449) & 0);
/// Cior init c 32 (p) -> int.
fn cior_init_c_32(p:int) -> int = (buf_set_u64(p, 1024, 7308547442128089953) & 0) + (buf_set_u64(p, 1032, 3255293785619919476) & 0) + (buf_set_u64(p, 1040, 2338334056324228466) & 0) + (buf_set_u64(p, 1048, 7809632575167471664) & 0);
/// Cior init c 33 (p) -> int.
fn cior_init_c_33(p:int) -> int = (buf_set_u64(p, 1056, 3255293505323627105) & 0) + (buf_set_u64(p, 1064, 8227357857031480179) & 0) + (buf_set_u64(p, 1072, 4481680263594996581) & 0) + (buf_set_u64(p, 1080, 7310503533477441830) & 0);
/// Cior init c 34 (p) -> int.
fn cior_init_c_34(p:int) -> int = (buf_set_u64(p, 1088, 4982151223435097203) & 0) + (buf_set_u64(p, 1096, 5494749243759416910) & 0) + (buf_set_u64(p, 1104, 3833233334082546976) & 0) + (buf_set_u64(p, 1112, 3342638697066799158) & 0);
/// Cior init c 35 (p) -> int.
fn cior_init_c_35(p:int) -> int = (buf_set_u64(p, 1120, 2323048313888599141) & 0) + (buf_set_u64(p, 1128, 2330135916077130786) & 0) + (buf_set_u64(p, 1136, 3255293617543402276) & 0) + (buf_set_u64(p, 1144, 2603140186726557811) & 0);
/// Cior init c 36 (p) -> int.
fn cior_init_c_36(p:int) -> int = (buf_set_u64(p, 1152, 7380385139600142167) & 0) + (buf_set_u64(p, 1160, 7310293698522849833) & 0) + (buf_set_u64(p, 1168, 7575092168547901984) & 0) + (buf_set_u64(p, 1176, 5205371114874347630) & 0);
/// Cior init c 37 (p) -> int.
fn cior_init_c_37(p:int) -> int = (buf_set_u64(p, 1184, 3635286888576341065) & 0) + (buf_set_u64(p, 1192, 2461817780228933693) & 0) + (buf_set_u64(p, 1200, 2466376419660084083) & 0) + (buf_set_u64(p, 1208, 6073465000195990058) & 0);
/// Cior init c 38 (p) -> int.
fn cior_init_c_38(p:int) -> int = (buf_set_u64(p, 1216, 5205375512920859194) & 0) + (buf_set_u64(p, 1224, 4260450508432102473) & 0) + (buf_set_u64(p, 1232, 7599935559991697467) & 0) + (buf_set_u64(p, 1240, 8315087725777789044) & 0);
/// Cior init c 39 (p) -> int.
fn cior_init_c_39(p:int) -> int = (buf_set_u64(p, 1248, 2467223073007035233) & 0) + (buf_set_u64(p, 1256, 4846242790121351204) & 0) + (buf_set_u64(p, 1264, 3472592196303396939) & 0) + (buf_set_u64(p, 1272, 5423250188743490352) & 0);
/// Cior init c 40 (p) -> int.
fn cior_init_c_40(p:int) -> int = (buf_set_u64(p, 1280, 3616445614674834720) & 0) + (buf_set_u64(p, 1288, 2603217063600208692) & 0) + (buf_set_u64(p, 1296, 8083775668826295877) & 0) + (buf_set_u64(p, 1304, 2340781530603138679) & 0);
/// Cior init c 41 (p) -> int.
fn cior_init_c_41(p:int) -> int = (buf_set_u64(p, 1312, 2320539533143461668) & 0) + (buf_set_u64(p, 1320, 8874097236693295228) & 0) + (buf_set_u64(p, 1328, 3540990891460751984) & 0) + (buf_set_u64(p, 1336, 7310503533477439357) & 0);
/// Cior init c 42 (p) -> int.
fn cior_init_c_42(p:int) -> int = (buf_set_u64(p, 1344, 2474253161408263283) & 0) + (buf_set_u64(p, 1352, 3832622889020964128) & 0) + (buf_set_u64(p, 1360, 2459080240215564856) & 0) + (buf_set_u64(p, 1368, 8100131176262357540) & 0);
/// Cior init c 43 (p) -> int.
fn cior_init_c_43(p:int) -> int = (buf_set_u64(p, 1376, 7070689294019425140) & 0) + (buf_set_u64(p, 1384, 7578763365081442677) & 0) + (buf_set_u64(p, 1392, 8389754676365648750) & 0) + (buf_set_u64(p, 1400, 8299942953411964001) & 0);
/// Cior init c 44 (p) -> int.
fn cior_init_c_44(p:int) -> int = (buf_set_u64(p, 1408, 7522819410548974450) & 0) + (buf_set_u64(p, 1416, 3274224007724168047) & 0) + (buf_set_u64(p, 1424, 7163375908188680041) & 0) + (buf_set_u64(p, 1432, 2603678866910686841) & 0);
/// Cior init c 45 (p) -> int.
fn cior_init_c_45(p:int) -> int = (buf_set_u64(p, 1440, 7810700172004962135) & 0) + (buf_set_u64(p, 1448, 7161113928177558118) & 0) + (buf_set_u64(p, 1456, 2459091193522120040) & 0) + (buf_set_u64(p, 1464, 2315540020534925092) & 0);
/// Cior init c 46 (p) -> int.
fn cior_init_c_46(p:int) -> int = (buf_set_u64(p, 1472, 7957694959391485229) & 0) + (buf_set_u64(p, 1480, 7166121103913394291) & 0) + (buf_set_u64(p, 1488, 2320233913238252641) & 0) + (buf_set_u64(p, 1496, 8241987958600838445) & 0);
/// Cior init c 47 (p) -> int.
fn cior_init_c_47(p:int) -> int = (buf_set_u64(p, 1504, 4284168397239185965) & 0) + (buf_set_u64(p, 1512, 8872136519497311008) & 0) + (buf_set_u64(p, 1520, 2892474508020508448) & 0) + (buf_set_u64(p, 1528, 2327027580263473275) & 0);
/// Cior init c 48 (p) -> int.
fn cior_init_c_48(p:int) -> int = (buf_set_u64(p, 1536, 2322504064068499061) & 0) + (buf_set_u64(p, 1544, 3924078157946245156) & 0) + (buf_set_u64(p, 1552, 5774776060812206132) & 0) + (buf_set_u64(p, 1560, 2320539584683524929) & 0);
/// Cior init c 49 (p) -> int.
fn cior_init_c_49(p:int) -> int = (buf_set_u64(p, 1568, 2340781628109566756) & 0) + (buf_set_u64(p, 1576, 3411234964061963556) & 0) + (buf_set_u64(p, 1584, 2334672638664535920) & 0) + (buf_set_u64(p, 1592, 3920700428360360060) & 0);
/// Cior init c 50 (p) -> int.
fn cior_init_c_50(p:int) -> int = (buf_set_u64(p, 1600, 2336092090762272820) & 0) + (buf_set_u64(p, 1608, 2338615505682725671) & 0) + (buf_set_u64(p, 1616, 2322487592991142180) & 0) + (buf_set_u64(p, 1624, 7432102807856178548) & 0);
/// Cior init c 51 (p) -> int.
fn cior_init_c_51(p:int) -> int = (buf_set_u64(p, 1632, 2603678981477790831) & 0) + (buf_set_u64(p, 1640, 7142774417607303732) & 0) + (buf_set_u64(p, 1648, 3467824627879799656) & 0) + (buf_set_u64(p, 1656, 2336075606673535264) & 0);
/// Cior init c 52 (p) -> int.
fn cior_init_c_52(p:int) -> int = (buf_set_u64(p, 1664, 4265225713167179824) & 0) + (buf_set_u64(p, 1672, 4116342975215723296) & 0) + (buf_set_u64(p, 1680, 7521891241238213408) & 0) + (buf_set_u64(p, 1688, 3467826899650093163) & 0);
/// Cior init c 53 (p) -> int.
fn cior_init_c_53(p:int) -> int = (buf_set_u64(p, 1696, 2336075606673535264) & 0) + (buf_set_u64(p, 1704, 3539882221919150128) & 0) + (buf_set_u64(p, 1712, 2319389453780721723) & 0) + (buf_set_u64(p, 1720, 4265225713167184690) & 0);
/// Cior init c 54 (p) -> int.
fn cior_init_c_54(p:int) -> int = (buf_set_u64(p, 1728, 3828112599064011552) & 0) + (buf_set_u64(p, 1736, 7142774086894100537) & 0) + (buf_set_u64(p, 1744, 3617009664071330664) & 0) + (buf_set_u64(p, 1752, 7521891241221435424) & 0);
/// Cior init c 55 (p) -> int.
fn cior_init_c_55(p:int) -> int = (buf_set_u64(p, 1760, 2319389207756284011) & 0) + (buf_set_u64(p, 1768, 3467889809159109424) & 0) + (buf_set_u64(p, 1776, 3467824627998601760) & 0) + (buf_set_u64(p, 1784, 2319389453780721723) & 0);
/// Cior init c 56 (p) -> int.
fn cior_init_c_56(p:int) -> int = (buf_set_u64(p, 1792, 2322502947677679924) & 0) + (buf_set_u64(p, 1800, 3472592178753792099) & 0) + (buf_set_u64(p, 1808, 7142774086894100529) & 0) + (buf_set_u64(p, 1816, 3544952070033402728) & 0);
/// Cior init c 57 (p) -> int.
fn cior_init_c_57(p:int) -> int = (buf_set_u64(p, 1824, 7521891241221435424) & 0) + (buf_set_u64(p, 1832, 2320820767600681067) & 0) + (buf_set_u64(p, 1840, 7739544949719310384) & 0) + (buf_set_u64(p, 1848, 3467830202814443552) & 0);
/// Cior init c 58 (p) -> int.
fn cior_init_c_58(p:int) -> int = (buf_set_u64(p, 1856, 2336075606673535008) & 0) + (buf_set_u64(p, 1864, 4264944268255764528) & 0) + (buf_set_u64(p, 1872, 3611940916461855520) & 0) + (buf_set_u64(p, 1880, 2322504047155753273) & 0);
/// Cior init c 59 (p) -> int.
fn cior_init_c_59(p:int) -> int = (buf_set_u64(p, 1888, 3545494206311786595) & 0) + (buf_set_u64(p, 1896, 7521891241238213152) & 0) + (buf_set_u64(p, 1904, 3539883407061426283) & 0) + (buf_set_u64(p, 1912, 2336075606673535008) & 0);
/// Cior init c 60 (p) -> int.
fn cior_init_c_60(p:int) -> int = (buf_set_u64(p, 1920, 3539883321447424052) & 0) + (buf_set_u64(p, 1928, 2321641253594406971) & 0) + (buf_set_u64(p, 1936, 4265225713167578418) & 0) + (buf_set_u64(p, 1944, 4116351771308745504) & 0);
/// Cior init c 61 (p) -> int.
fn cior_init_c_61(p:int) -> int = (buf_set_u64(p, 1952, 7521891241221437216) & 0) + (buf_set_u64(p, 1960, 3467834613411881067) & 0) + (buf_set_u64(p, 1968, 2459080240215568416) & 0) + (buf_set_u64(p, 1976, 8100131176262357540) & 0);
/// Cior init c 62 (p) -> int.
fn cior_init_c_62(p:int) -> int = (buf_set_u64(p, 1984, 7070689294019425140) & 0) + (buf_set_u64(p, 1992, 7578763365081442677) & 0) + (buf_set_u64(p, 2000, 8389754676365648750) & 0) + (buf_set_u64(p, 2008, 8299942953411964001) & 0);
/// Cior init c 63 (p) -> int.
fn cior_init_c_63(p:int) -> int = (buf_set_u64(p, 2016, 7522819410548974450) & 0) + (buf_set_u64(p, 2024, 3271421361174901615) & 0) + (buf_set_u64(p, 2032, 8315666280173498469) & 0) + (buf_set_u64(p, 2040, 8098931556210581538) & 0);
/// Cior init c 64 (p) -> int.
fn cior_init_c_64(p:int) -> int = (buf_set_u64(p, 2048, 3255293437778093358) & 0) + (buf_set_u64(p, 2056, 7594244785219789155) & 0) + (buf_set_u64(p, 2064, 7017504695688241266) & 0) + (buf_set_u64(p, 2072, 7450486696910529139) & 0);
/// Cior init c 65 (p) -> int.
fn cior_init_c_65(p:int) -> int = (buf_set_u64(p, 2080, 3251651846895202153) & 0) + (buf_set_u64(p, 2088, 8318818579824997165) & 0) + (buf_set_u64(p, 2096, 7017579282241171488) & 0) + (buf_set_u64(p, 2104, 8463219665822441836) & 0);
/// Cior init c 66 (p) -> int.
fn cior_init_c_66(p:int) -> int = (buf_set_u64(p, 2112, 2459080240215585900) & 0) + (buf_set_u64(p, 2120, 8100131176262357540) & 0) + (buf_set_u64(p, 2128, 7070689294019425140) & 0) + (buf_set_u64(p, 2136, 7578763365081442677) & 0);
/// Cior init c 67 (p) -> int.
fn cior_init_c_67(p:int) -> int = (buf_set_u64(p, 2144, 8389754676365648750) & 0) + (buf_set_u64(p, 2152, 8299942953411964001) & 0) + (buf_set_u64(p, 2160, 7522819410548974450) & 0) + (buf_set_u64(p, 2168, 3271421361174901615) & 0);
/// Cior init c 68 (p) -> int.
fn cior_init_c_68(p:int) -> int = (buf_set_u64(p, 2176, 3347981215899676013) & 0) + (buf_set_u64(p, 2184, 3411234971743056743) & 0) + (buf_set_u64(p, 2192, 2315525774161898861) & 0) + (buf_set_u64(p, 2200, 3271135480399473965) & 0);
/// Cior init c 69 (p) -> int.
fn cior_init_c_69(p:int) -> int = (buf_set_u64(p, 2208, 3411234971748297060) & 0) + (buf_set_u64(p, 2216, 8227281710315954531) & 0) + (buf_set_u64(p, 2224, 3467898631228057445) & 0) + (buf_set_u64(p, 2232, 7020092998925757728) & 0);
/// Cior init c 70 (p) -> int.
fn cior_init_c_70(p:int) -> int = (buf_set_u64(p, 2240, 8299339304583328626) & 0) + (buf_set_u64(p, 2248, 7309955114459750755) & 0) + (buf_set_u64(p, 2256, 7310503534857581939) & 0) + (buf_set_u64(p, 2264, 4982151223435097203) & 0);
/// Cior init c 71 (p) -> int.
fn cior_init_c_71(p:int) -> int = (buf_set_u64(p, 2272, 8098931556210464334) & 0) + (buf_set_u64(p, 2280, 3395780228892353838) & 0) + (buf_set_u64(p, 2288, 7812748569684108644) & 0) + (buf_set_u64(p, 2296, 7575129679936388128) & 0);
/// Cior init c 72 (p) -> int.
fn cior_init_c_72(p:int) -> int = (buf_set_u64(p, 2304, 7743764876436190262) & 0) + (buf_set_u64(p, 2312, 8389759096072120096) & 0) + (buf_set_u64(p, 2320, 2315458408002692128) & 0) + (buf_set_u64(p, 2328, 8367753125693628477) & 0);
/// Cior init c 73 (p) -> int.
fn cior_init_c_73(p:int) -> int = (buf_set_u64(p, 2336, 2605372113425822565) & 0) + (buf_set_u64(p, 2344, 7867602886712512069) & 0) + (buf_set_u64(p, 2352, 2322767132093656685) & 0) + (buf_set_u64(p, 2360, 7815273878500238383) & 0);
/// W22 gs test cap io runtime 061ca0 init c 74 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_74(p:int) -> int = (buf_set_u64(p, 2368, 2325070324212441196) & 0) + (buf_set_u64(p, 2376, 8602192480742684265) & 0) + (buf_set_u64(p, 2384, 7956016044154757227) & 0) + (buf_set_u64(p, 2392, 2461542089983533172) & 0);
/// W22 gs test cap io runtime 061ca0 init c 75 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_75(p:int) -> int = (buf_set_u64(p, 2400, 2322487657325673760) & 0) + (buf_set_u64(p, 2408, 2819366016988574320) & 0) + (buf_set_u64(p, 2416, 6076023641413271875) & 0) + (buf_set_u64(p, 2424, 5782977064458735455) & 0);
/// W22 gs test cap io runtime 061ca0 init c 76 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_76(p:int) -> int = (buf_set_u64(p, 2432, 5426660891768606537) & 0) + (buf_set_u64(p, 2440, 4706333368220075776) & 0) + (buf_set_u64(p, 2448, 5287042706098112834) & 0) + (buf_set_u64(p, 2456, 6007594392914976591) & 0);
/// W22 gs test cap io runtime 061ca0 init c 77 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_77(p:int) -> int = (buf_set_u64(p, 2464, 5999164402720001869) & 0) + (buf_set_u64(p, 2472, 8746950815730638931) & 0) + (buf_set_u64(p, 2480, 3620176555040400223) & 0) + (buf_set_u64(p, 2488, 6875989956970750003) & 0);
/// W22 gs test cap io runtime 061ca0 init c 78 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_78(p:int) -> int = (buf_set_u64(p, 2496, 7884993918452132194) & 0) + (buf_set_u64(p, 2504, 4052523235674124385) & 0) + (buf_set_u64(p, 2512, 8025261082906554400) & 0) + (buf_set_u64(p, 2520, 2321664089093717355) & 0);
/// W22 gs test cap io runtime 061ca0 init c 79 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_79(p:int) -> int = (buf_set_u64(p, 2528, 7091318245419017594) & 0) + (buf_set_u64(p, 2536, 6868911922166709603) & 0) + (buf_set_u64(p, 2544, 5281677011911196995) & 0) + (buf_set_u64(p, 2552, 5788074740239259988) & 0);
/// W22 gs test cap io runtime 061ca0 init c 80 (p) -> int.
fn w22_gs_test_cap_io_runtime_061ca0_init_c_80(p:int) -> int = (buf_set_u64(p, 2560, 4993171805400154949) & 0) + (buf_set_u64(p, 2567, 2898627278552389) & 0);
/// Cior init g 0 (p) -> int.
fn cior_init_g_0(p:int) -> int = cior_init_c_0(p) + cior_init_c_1(p) + cior_init_c_2(p) + cior_init_c_3(p) + cior_init_c_4(p) + cior_init_c_5(p) + cior_init_c_6(p) + cior_init_c_7(p) + cior_init_c_8(p) + cior_init_c_9(p) + cior_init_c_10(p) + cior_init_c_11(p) + cior_init_c_12(p) + cior_init_c_13(p) + cior_init_c_14(p) + cior_init_c_15(p);
/// Cior init g 1 (p) -> int.
fn cior_init_g_1(p:int) -> int = cior_init_c_16(p) + cior_init_c_17(p) + cior_init_c_18(p) + cior_init_c_19(p) + cior_init_c_20(p) + cior_init_c_21(p) + cior_init_c_22(p) + cior_init_c_23(p) + cior_init_c_24(p) + cior_init_c_25(p) + cior_init_c_26(p) + cior_init_c_27(p) + cior_init_c_28(p) + cior_init_c_29(p) + cior_init_c_30(p) + cior_init_c_31(p);
/// Cior init g 2 (p) -> int.
fn cior_init_g_2(p:int) -> int = cior_init_c_32(p) + cior_init_c_33(p) + cior_init_c_34(p) + cior_init_c_35(p) + cior_init_c_36(p) + cior_init_c_37(p) + cior_init_c_38(p) + cior_init_c_39(p) + cior_init_c_40(p) + cior_init_c_41(p) + cior_init_c_42(p) + cior_init_c_43(p) + cior_init_c_44(p) + cior_init_c_45(p) + cior_init_c_46(p) + cior_init_c_47(p);
/// Cior init g 3 (p) -> int.
fn cior_init_g_3(p:int) -> int = cior_init_c_48(p) + cior_init_c_49(p) + cior_init_c_50(p) + cior_init_c_51(p) + cior_init_c_52(p) + cior_init_c_53(p) + cior_init_c_54(p) + cior_init_c_55(p) + cior_init_c_56(p) + cior_init_c_57(p) + cior_init_c_58(p) + cior_init_c_59(p) + cior_init_c_60(p) + cior_init_c_61(p) + cior_init_c_62(p) + cior_init_c_63(p);
/// Cior init g 4 (p) -> int.
fn cior_init_g_4(p:int) -> int = cior_init_c_64(p) + cior_init_c_65(p) + cior_init_c_66(p) + cior_init_c_67(p) + cior_init_c_68(p) + cior_init_c_69(p) + cior_init_c_70(p) + cior_init_c_71(p) + cior_init_c_72(p) + cior_init_c_73(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_74(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_75(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_76(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_77(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_78(p) + w22_gs_test_cap_io_runtime_061ca0_init_c_79(p);
/// Cior init g 5 (p) -> int.
fn cior_init_g_5(p:int) -> int = w22_gs_test_cap_io_runtime_061ca0_init_c_80(p);
/// Cior init pool (p) -> int.
fn cior_init_pool(p:int) -> int = cior_init_g_0(p) + cior_init_g_1(p) + cior_init_g_2(p) + cior_init_g_3(p) + cior_init_g_4(p) + cior_init_g_5(p);

/// Entry point for gs_test_cap_io_runtime.
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = cior_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16576 in
  let out_b = mem + 20480 in
  let uc = buf_set_u64(ctx, 0, pool) + buf_set_u64(ctx, 8, st) + buf_set_u64(ctx, 16, pfd) + buf_set_u64(ctx, 24, wstat) + buf_set_u64(ctx, 32, argv) + buf_set_u64(ctx, 40, envp) + buf_set_u64(ctx, 48, out_b) + buf_set_u64(ctx, 56, 65536) in
  let ue = buf_set_u64(envp, 0, pool + 13) + buf_set_u64(envp, 8, 0) in
  let rc = bslice_run_sh_simple(ctx + (uc + ue) * 0, pool + 79) in
  let ok = bslice_ctx_has_tok(ctx, pool + 2429, 11) in
  rc != 0 || ok < 0 ? bslice_fail_msg(pool + 2541 + (rc + ok) * 0, 1) :
  let w = bslice_emit_cstr(1, pool + 2441 + (rc + ok) * 0) in
  sys_exit(0 + w * 0);
