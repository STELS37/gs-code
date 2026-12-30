// Module: scripts/pure-gs/gs_test_gs_incremental_cache.gs
// Role: Pure-GS zero-libc test harness for incremental cache (imports std/slice.gs).
// Returns: Exit code 0 on passing incremental-cache assertions; non-zero rc on failure message.
// Effects: Declares proc, fs_ro, fs_rw, and mmap effects for fd reads and vfork/execve checks; zero libc.
// Safety: Bounded cap in fd reads and explicit -1 return when needle is absent in haystack.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"

/// Returns byte offset of first occurrence of needle in haystack, or -1 if absent.

/// Reads from fd into dst up to cap bytes and returns total bytes read.

effect(proc, fs_ro, mmap)
/// Executes the configured shell command via vfork/execve and captures stdout and exit status.
effect(fs_rw, mmap)
/// Writes failure message msg to stdout/stderr and returns exit code rc.

/// Stores byte value v at offset off inside static test pool buffer p.
effect(fs_ro, proc, mmap)
fn gsic_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded script pool byte chunk 0 inside buffer p.
fn gsic_init_c_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 6071221735266254952) & 0) + (buf_set_u64(p, 16, 7795575320214453576) & 0) + (buf_set_u64(p, 24, 7593758569219056495) & 0);
/// Initializes embedded script pool byte chunk 1 inside buffer p.
fn gsic_init_c_1(p:int) -> int = (buf_set_u64(p, 32, 7795575320214452846) & 0) + (buf_set_u64(p, 40, 7955998172547998575) & 0) + (buf_set_u64(p, 48, 7094066006648500026) & 0) + (buf_set_u64(p, 56, 3418922014268354153) & 0);
/// Initializes embedded script pool byte chunk 2 inside buffer p.
fn gsic_init_c_2(p:int) -> int = (buf_set_u64(p, 64, 7593758568381049186) & 0) + (buf_set_u64(p, 72, 8286744713259596398) & 0) + (buf_set_u64(p, 80, 2322579110248871013) & 0) + (buf_set_u64(p, 88, 8083810090084154706) & 0);
/// Initializes embedded script pool byte chunk 3 inside buffer p.
fn gsic_init_c_3(p:int) -> int = (buf_set_u64(p, 96, 3419204512356396914) & 0) + (buf_set_u64(p, 104, 4279937450453594983) & 0) + (buf_set_u64(p, 112, 3418352462950389536) & 0) + (buf_set_u64(p, 120, 7074419915531055975) & 0);
/// Initializes embedded script pool byte chunk 4 inside buffer p.
fn gsic_init_c_4(p:int) -> int = (buf_set_u64(p, 128, 8227267748714003252) & 0) + (buf_set_u64(p, 136, 2322487790503338086) & 0) + (buf_set_u64(p, 144, 8083152581966457709) & 0) + (buf_set_u64(p, 152, 8314035442079244832) & 0);
/// Initializes embedded script pool byte chunk 5 inside buffer p.
fn gsic_init_c_5(p:int) -> int = (buf_set_u64(p, 160, 2467202174382258978) & 0) + (buf_set_u64(p, 168, 8100131176262357540) & 0) + (buf_set_u64(p, 176, 7955940190402343796) & 0) + (buf_set_u64(p, 184, 7022359100883563107) & 0);
/// Initializes embedded script pool byte chunk 6 inside buffer p.
fn gsic_init_c_6(p:int) -> int = (buf_set_u64(p, 192, 3342916023612484972) & 0) + (buf_set_u64(p, 200, 5063543654432532595) & 0) + (buf_set_u64(p, 208, 8242558390096896573) & 0) + (buf_set_u64(p, 216, 3275074807526617193) & 0);
/// Initializes embedded script pool byte chunk 7 inside buffer p.
fn gsic_init_c_7(p:int) -> int = (buf_set_u64(p, 224, 7526410411116688738) & 0) + (buf_set_u64(p, 232, 2467223065036077858) & 0) + (buf_set_u64(p, 240, 7522819410548970020) & 0) + (buf_set_u64(p, 248, 7310034269835129711) & 0);
/// Initializes embedded script pool byte chunk 8 inside buffer p.
fn gsic_init_c_8(p:int) -> int = (buf_set_u64(p, 256, 3417785037644588845) & 0) + (buf_set_u64(p, 264, 7304687337137468263) & 0) + (buf_set_u64(p, 272, 2478787826739799416) & 0) + (buf_set_u64(p, 280, 2467210923099562043) & 0);
/// Initializes embedded script pool byte chunk 9 inside buffer p.
fn gsic_init_c_9(p:int) -> int = (buf_set_u64(p, 288, 7522819410548970020) & 0) + (buf_set_u64(p, 296, 7310034269835129711) & 0) + (buf_set_u64(p, 304, 3417785037644588845) & 0) + (buf_set_u64(p, 312, 6875698526259475303) & 0);
/// Initializes embedded script pool byte chunk 10 inside buffer p.
fn gsic_init_c_10(p:int) -> int = (buf_set_u64(p, 320, 4261080813185951084) & 0) + (buf_set_u64(p, 328, 3409827597348261664) & 0) + (buf_set_u64(p, 336, 8391173024907027827) & 0) + (buf_set_u64(p, 344, 8315665150698156077) & 0);
/// Initializes embedded script pool byte chunk 11 inside buffer p.
fn gsic_init_c_11(p:int) -> int = (buf_set_u64(p, 352, 6877954509338403375) & 0) + (buf_set_u64(p, 360, 3342903911754196079) & 0) + (buf_set_u64(p, 368, 4995371850036309093) & 0) + (buf_set_u64(p, 376, 8299942953413856321) & 0);
/// Initializes embedded script pool byte chunk 12 inside buffer p.
fn gsic_init_c_12(p:int) -> int = (buf_set_u64(p, 384, 8083806800092688995) & 0) + (buf_set_u64(p, 392, 7435288396792427125) & 0) + (buf_set_u64(p, 400, 8314037903335513971) & 0) + (buf_set_u64(p, 408, 7290884012329099109) & 0);
/// Initializes embedded script pool byte chunk 13 inside buffer p.
fn gsic_init_c_13(p:int) -> int = (buf_set_u64(p, 416, 2335242989059860076) & 0) + (buf_set_u64(p, 424, 2459003081750357026) & 0) + (buf_set_u64(p, 432, 3419200170073477668) & 0) + (buf_set_u64(p, 440, 3419189986777527664) & 0);
/// Initializes embedded script pool byte chunk 14 inside buffer p.
fn gsic_init_c_14(p:int) -> int = (buf_set_u64(p, 448, 7020319545520191853) & 0) + (buf_set_u64(p, 456, 2459003275591970409) & 0) + (buf_set_u64(p, 464, 7290877432652846884) & 0) + (buf_set_u64(p, 472, 7309954817011639916) & 0);
/// Initializes embedded script pool byte chunk 15 inside buffer p.
fn gsic_init_c_15(p:int) -> int = (buf_set_u64(p, 480, 2319389488241928551) & 0) + (buf_set_u64(p, 488, 8241987958600838445) & 0) + (buf_set_u64(p, 496, 8299339304668307571) & 0) + (buf_set_u64(p, 504, 7309955114459750755) & 0);
/// Initializes embedded script pool byte chunk 16 inside buffer p.
fn gsic_init_c_16(p:int) -> int = (buf_set_u64(p, 512, 6003896692966716787) & 0) + (buf_set_u64(p, 520, 6218984157039829565) & 0) + (buf_set_u64(p, 528, 3251682774181159968) & 0) + (buf_set_u64(p, 536, 2321101148454941485) & 0);
/// Initializes embedded script pool byte chunk 17 inside buffer p.
fn gsic_init_c_17(p:int) -> int = (buf_set_u64(p, 544, 7290877432652846884) & 0) + (buf_set_u64(p, 552, 3549716369646380652) & 0) + (buf_set_u64(p, 560, 2459080240348275261) & 0) + (buf_set_u64(p, 568, 2603678866103748900) & 0);
/// Initializes embedded script pool byte chunk 18 inside buffer p.
fn gsic_init_c_18(p:int) -> int = (buf_set_u64(p, 576, 8083806782912278354) & 0) + (buf_set_u64(p, 584, 7867633961019994741) & 0) + (buf_set_u64(p, 592, 7593470497207121529) & 0) + (buf_set_u64(p, 600, 2603678866910686830) & 0);
/// Initializes embedded script pool byte chunk 19 inside buffer p.
fn gsic_init_c_19(p:int) -> int = (buf_set_u64(p, 608, 7290875263647428439) & 0) + (buf_set_u64(p, 616, 7017502316209268332) & 0) + (buf_set_u64(p, 624, 2338047035537975395) & 0) + (buf_set_u64(p, 632, 2482434898235171874) & 0);
/// Initializes embedded script pool byte chunk 20 inside buffer p.
fn gsic_init_c_20(p:int) -> int = (buf_set_u64(p, 640, 7598263500299644192) & 0) + (buf_set_u64(p, 648, 8315177825365685091) & 0) + (buf_set_u64(p, 656, 8101246948406094959) & 0) + (buf_set_u64(p, 664, 8227281711674978927) & 0);
/// Initializes embedded script pool byte chunk 21 inside buffer p.
fn gsic_init_c_21(p:int) -> int = (buf_set_u64(p, 672, 3467898631228057445) & 0) + (buf_set_u64(p, 680, 7020092998925757728) & 0) + (buf_set_u64(p, 688, 3255293518488302450) & 0) + (buf_set_u64(p, 696, 8227357857031480179) & 0);
/// Initializes embedded script pool byte chunk 22 inside buffer p.
fn gsic_init_c_22(p:int) -> int = (buf_set_u64(p, 704, 4481680263594996581) & 0) + (buf_set_u64(p, 712, 7310503533477441830) & 0) + (buf_set_u64(p, 720, 4982151223435097203) & 0) + (buf_set_u64(p, 728, 5494749243759416910) & 0);
/// Initializes embedded script pool byte chunk 23 inside buffer p.
fn gsic_init_c_23(p:int) -> int = (buf_set_u64(p, 736, 3833233334082546976) & 0) + (buf_set_u64(p, 744, 7813572933487697974) & 0) + (buf_set_u64(p, 752, 2315458678303829604) & 0) + (buf_set_u64(p, 760, 4261059809704550461) & 0);
/// Initializes embedded script pool byte chunk 24 inside buffer p.
fn gsic_init_c_24(p:int) -> int = (buf_set_u64(p, 768, 2603679154673115936) & 0) + (buf_set_u64(p, 776, 3035547546637447491) & 0) + (buf_set_u64(p, 784, 6004223324302963490) & 0) + (buf_set_u64(p, 792, 5565660184575615546) & 0);
/// Initializes embedded script pool byte chunk 25 inside buffer p.
fn gsic_init_c_25(p:int) -> int = (buf_set_u64(p, 800, 8296239790065668937) & 0) + (buf_set_u64(p, 808, 2466375363115957555) & 0) + (buf_set_u64(p, 816, 6001412903716201002) & 0) + (buf_set_u64(p, 824, 4410558000652237395) & 0);
/// Initializes embedded script pool byte chunk 26 inside buffer p.
fn gsic_init_c_26(p:int) -> int = (buf_set_u64(p, 832, 2966220938478307661) & 0) + (buf_set_u64(p, 840, 7286869457991580448) & 0) + (buf_set_u64(p, 848, 2322515119318526328) & 0) + (buf_set_u64(p, 856, 3555345870274786149) & 0);
/// Initializes embedded script pool byte chunk 27 inside buffer p.
fn gsic_init_c_27(p:int) -> int = (buf_set_u64(p, 864, 2459080240348275261) & 0) + (buf_set_u64(p, 872, 2603678866103748900) & 0) + (buf_set_u64(p, 880, 8083806782912278354) & 0) + (buf_set_u64(p, 888, 7867633961019994741) & 0);
/// Initializes embedded script pool byte chunk 28 inside buffer p.
fn gsic_init_c_28(p:int) -> int = (buf_set_u64(p, 896, 7593470497207121529) & 0) + (buf_set_u64(p, 904, 2603678866910686830) & 0) + (buf_set_u64(p, 912, 7290885184788311895) & 0) + (buf_set_u64(p, 920, 7017502316209268332) & 0);
/// Initializes embedded script pool byte chunk 29 inside buffer p.
fn gsic_init_c_29(p:int) -> int = (buf_set_u64(p, 928, 2338047035537975395) & 0) + (buf_set_u64(p, 936, 2482434898235171874) & 0) + (buf_set_u64(p, 944, 7598263500299644192) & 0) + (buf_set_u64(p, 952, 8315177825365685091) & 0);
/// Initializes embedded script pool byte chunk 30 inside buffer p.
fn gsic_init_c_30(p:int) -> int = (buf_set_u64(p, 960, 8101246948406094959) & 0) + (buf_set_u64(p, 968, 8227281711674978927) & 0) + (buf_set_u64(p, 976, 3467898631228057445) & 0) + (buf_set_u64(p, 984, 7020092998925757728) & 0);
/// Initializes embedded script pool byte chunk 31 inside buffer p.
fn gsic_init_c_31(p:int) -> int = (buf_set_u64(p, 992, 3255293518488302450) & 0) + (buf_set_u64(p, 1000, 8227357857031480179) & 0) + (buf_set_u64(p, 1008, 4481680263594996581) & 0) + (buf_set_u64(p, 1016, 7310503533477441830) & 0);
/// Initializes embedded script pool byte chunk 32 inside buffer p.
fn gsic_init_c_32(p:int) -> int = (buf_set_u64(p, 1024, 4982151223435097203) & 0) + (buf_set_u64(p, 1032, 5494749243759416910) & 0) + (buf_set_u64(p, 1040, 3833233334082546976) & 0) + (buf_set_u64(p, 1048, 8241999838273871926) & 0);
/// Initializes embedded script pool byte chunk 33 inside buffer p.
fn gsic_init_c_33(p:int) -> int = (buf_set_u64(p, 1056, 2315458678303829613) & 0) + (buf_set_u64(p, 1064, 4261059809704550461) & 0) + (buf_set_u64(p, 1072, 2603679154673115936) & 0) + (buf_set_u64(p, 1080, 3035547546637447511) & 0);
/// Initializes embedded script pool byte chunk 34 inside buffer p.
fn gsic_init_c_34(p:int) -> int = (buf_set_u64(p, 1088, 4203064926856639266) & 0) + (buf_set_u64(p, 1096, 5280537849981184546) & 0) + (buf_set_u64(p, 1104, 4409995050698816084) & 0) + (buf_set_u64(p, 1112, 8296239790065731912) & 0);
/// Initializes embedded script pool byte chunk 35 inside buffer p.
fn gsic_init_c_35(p:int) -> int = (buf_set_u64(p, 1120, 3036053232482270516) & 0) + (buf_set_u64(p, 1128, 4203064926856901410) & 0) + (buf_set_u64(p, 1136, 3035491273976392226) & 0) + (buf_set_u64(p, 1144, 3684072491529347113) & 0);
/// Initializes embedded script pool byte chunk 36 inside buffer p.
fn gsic_init_c_36(p:int) -> int = (buf_set_u64(p, 1152, 4279371219177847611) & 0) + (buf_set_u64(p, 1160, 8297922042905448480) & 0) + (buf_set_u64(p, 1168, 2468903096774959208) & 0) + (buf_set_u64(p, 1176, 7023474872800256544) & 0);
/// Initializes embedded script pool byte chunk 37 inside buffer p.
fn gsic_init_c_37(p:int) -> int = (buf_set_u64(p, 1184, 8391102703390716013) & 0) + (buf_set_u64(p, 1192, 7163386916009880932) & 0) + (buf_set_u64(p, 1200, 3419480528497159525) & 0) + (buf_set_u64(p, 1208, 2482441268729831789) & 0);
/// Initializes embedded script pool byte chunk 38 inside buffer p.
fn gsic_init_c_38(p:int) -> int = (buf_set_u64(p, 1216, 3342638697066799648) & 0) + (buf_set_u64(p, 1224, 7146417799746186341) & 0) + (buf_set_u64(p, 1232, 8244230739016049505) & 0) + (buf_set_u64(p, 1240, 8314035442079244832) & 0);
/// Initializes embedded script pool byte chunk 39 inside buffer p.
fn gsic_init_c_39(p:int) -> int = (buf_set_u64(p, 1248, 8247328337205993506) & 0) + (buf_set_u64(p, 1256, 7309954817016947561) & 0) + (buf_set_u64(p, 1264, 7883882536490528627) & 0) + (buf_set_u64(p, 1272, 3255293785905721200) & 0);
/// Initializes embedded script pool byte chunk 40 inside buffer p.
fn gsic_init_c_40(p:int) -> int = (buf_set_u64(p, 1280, 2338334056324228466) & 0) + (buf_set_u64(p, 1288, 7809632575167471664) & 0) + (buf_set_u64(p, 1296, 3255293505323627105) & 0) + (buf_set_u64(p, 1304, 8227357857031480179) & 0);
/// Initializes embedded script pool byte chunk 41 inside buffer p.
fn gsic_init_c_41(p:int) -> int = (buf_set_u64(p, 1312, 4481680263594996581) & 0) + (buf_set_u64(p, 1320, 6291564117784867110) & 0) + (buf_set_u64(p, 1328, 2459080240348275261) & 0) + (buf_set_u64(p, 1336, 2603678866103748900) & 0);
/// Initializes embedded script pool byte chunk 42 inside buffer p.
fn gsic_init_c_42(p:int) -> int = (buf_set_u64(p, 1344, 7813865618886963026) & 0) + (buf_set_u64(p, 1352, 8299400139625165669) & 0) + (buf_set_u64(p, 1360, 8083228383845446245) & 0) + (buf_set_u64(p, 1368, 7593470497307716713) & 0);
/// Initializes embedded script pool byte chunk 43 inside buffer p.
fn gsic_init_c_43(p:int) -> int = (buf_set_u64(p, 1376, 2603678866910686830) & 0) + (buf_set_u64(p, 1384, 7380385139600142167) & 0) + (buf_set_u64(p, 1392, 7521962881226448930) & 0) + (buf_set_u64(p, 1400, 2603679210340101477) & 0);
/// Initializes embedded script pool byte chunk 44 inside buffer p.
fn gsic_init_c_44(p:int) -> int = (buf_set_u64(p, 1408, 3251636809911971671) & 0) + (buf_set_u64(p, 1416, 8314605277356059949) & 0) + (buf_set_u64(p, 1424, 7813590758055554336) & 0) + (buf_set_u64(p, 1432, 8245933057956996470) & 0);
/// Initializes embedded script pool byte chunk 45 inside buffer p.
fn gsic_init_c_45(p:int) -> int = (buf_set_u64(p, 1440, 7450486696910549876) & 0) + (buf_set_u64(p, 1448, 3251651846895202153) & 0) + (buf_set_u64(p, 1456, 8318818579824997165) & 0) + (buf_set_u64(p, 1464, 7017579282241172000) & 0);
/// Initializes embedded script pool byte chunk 46 inside buffer p.
fn gsic_init_c_46(p:int) -> int = (buf_set_u64(p, 1472, 8463219665822441836) & 0) + (buf_set_u64(p, 1480, 2968195677984683116) & 0) + (buf_set_u64(p, 1488, 2338620986089290530) & 0) + (buf_set_u64(p, 1496, 2330135916077130786) & 0);
/// Initializes embedded script pool byte chunk 47 inside buffer p.
fn gsic_init_c_47(p:int) -> int = (buf_set_u64(p, 1504, 3255293617543402276) & 0) + (buf_set_u64(p, 1512, 2603140186726557811) & 0) + (buf_set_u64(p, 1520, 7380385139264597847) & 0) + (buf_set_u64(p, 1528, 2892474382538514985) & 0);
/// Initializes embedded script pool byte chunk 48 inside buffer p.
fn gsic_init_c_48(p:int) -> int = (buf_set_u64(p, 1536, 4995376132989535524) & 0) + (buf_set_u64(p, 1544, 7018986657124731969) & 0) + (buf_set_u64(p, 1552, 8083775668824192306) & 0) + (buf_set_u64(p, 1560, 4261013717327883895) & 0);
/// Initializes embedded script pool byte chunk 49 inside buffer p.
fn gsic_init_c_49(p:int) -> int = (buf_set_u64(p, 1568, 2603679154673115936) & 0) + (buf_set_u64(p, 1576, 3035547546637457232) & 0) + (buf_set_u64(p, 1584, 4203064926856639266) & 0) + (buf_set_u64(p, 1592, 5280537849981184546) & 0);
/// Initializes embedded script pool byte chunk 50 inside buffer p.
fn gsic_init_c_50(p:int) -> int = (buf_set_u64(p, 1600, 4409995050698816084) & 0) + (buf_set_u64(p, 1608, 8296239790065731912) & 0) + (buf_set_u64(p, 1616, 3036053232482270516) & 0) + (buf_set_u64(p, 1624, 4203064926856901410) & 0);
/// Initializes embedded script pool byte chunk 51 inside buffer p.
fn gsic_init_c_51(p:int) -> int = (buf_set_u64(p, 1632, 3035491273976392226) & 0) + (buf_set_u64(p, 1640, 3756130085567275049) & 0) + (buf_set_u64(p, 1648, 4279371219177847611) & 0) + (buf_set_u64(p, 1656, 8297922042906300448) & 0);
/// Initializes embedded script pool byte chunk 52 inside buffer p.
fn gsic_init_c_52(p:int) -> int = (buf_set_u64(p, 1664, 2468903096774959208) & 0) + (buf_set_u64(p, 1672, 7023474872800256544) & 0) + (buf_set_u64(p, 1680, 8391102703390716013) & 0) + (buf_set_u64(p, 1688, 7163386916009880932) & 0);
/// Initializes embedded script pool byte chunk 53 inside buffer p.
fn gsic_init_c_53(p:int) -> int = (buf_set_u64(p, 1696, 3419480528497159525) & 0) + (buf_set_u64(p, 1704, 2482441268729831789) & 0) + (buf_set_u64(p, 1712, 3346297871764038176) & 0) + (buf_set_u64(p, 1720, 7146417799746186341) & 0);
/// Initializes embedded script pool byte chunk 54 inside buffer p.
fn gsic_init_c_54(p:int) -> int = (buf_set_u64(p, 1728, 8244230739016049505) & 0) + (buf_set_u64(p, 1736, 8314035442079244832) & 0) + (buf_set_u64(p, 1744, 8247328337205993506) & 0) + (buf_set_u64(p, 1752, 7309954817016947561) & 0);
/// Initializes embedded script pool byte chunk 55 inside buffer p.
fn gsic_init_c_55(p:int) -> int = (buf_set_u64(p, 1760, 7883882536490528627) & 0) + (buf_set_u64(p, 1768, 3255293785905721200) & 0) + (buf_set_u64(p, 1776, 2338334056324228466) & 0) + (buf_set_u64(p, 1784, 7809632575167471664) & 0);
/// Initializes embedded script pool byte chunk 56 inside buffer p.
fn gsic_init_c_56(p:int) -> int = (buf_set_u64(p, 1792, 3255293505323627105) & 0) + (buf_set_u64(p, 1800, 8227357857031480179) & 0) + (buf_set_u64(p, 1808, 3255293790066668389) & 0) + (buf_set_u64(p, 1816, 7020108460640268142) & 0);
/// Initializes embedded script pool byte chunk 57 inside buffer p.
fn gsic_init_c_57(p:int) -> int = (buf_set_u64(p, 1824, 2968195677984679284) & 0) + (buf_set_u64(p, 1832, 2334398843973548834) & 0) + (buf_set_u64(p, 1840, 7955925548475098146) & 0) + (buf_set_u64(p, 1848, 5280537845686217248) & 0);
/// Initializes embedded script pool byte chunk 58 inside buffer p.
fn gsic_init_c_58(p:int) -> int = (buf_set_u64(p, 1856, 4409713575722105428) & 0) + (buf_set_u64(p, 1864, 8296239790065731912) & 0) + (buf_set_u64(p, 1872, 3036053232482270515) & 0) + (buf_set_u64(p, 1880, 4203064926856835874) & 0);
/// Initializes embedded script pool byte chunk 59 inside buffer p.
fn gsic_init_c_59(p:int) -> int = (buf_set_u64(p, 1888, 5281945237749639714) & 0) + (buf_set_u64(p, 1896, 4260450508432102227) & 0) + (buf_set_u64(p, 1904, 7599935559991697467) & 0) + (buf_set_u64(p, 1912, 8315087725777985652) & 0);
/// Initializes embedded script pool byte chunk 60 inside buffer p.
fn gsic_init_c_60(p:int) -> int = (buf_set_u64(p, 1920, 4419802887525983073) & 0) + (buf_set_u64(p, 1928, 4706301332525949986) & 0) + (buf_set_u64(p, 1936, 3539886715611138883) & 0) + (buf_set_u64(p, 1944, 4846242790117158960) & 0);
/// Initializes embedded script pool byte chunk 61 inside buffer p.
fn gsic_init_c_61(p:int) -> int = (buf_set_u64(p, 1952, 3472873671280107595) & 0) + (buf_set_u64(p, 1960, 2340781628109567026) & 0) + (buf_set_u64(p, 1968, 3411234964061963556) & 0) + (buf_set_u64(p, 1976, 8944261475697850224) & 0);
/// Initializes embedded script pool byte chunk 62 inside buffer p.
fn gsic_init_c_62(p:int) -> int = (buf_set_u64(p, 1984, 3762310126020535328) & 0) + (buf_set_u64(p, 1992, 2819371527208729632) & 0) + (buf_set_u64(p, 2000, 2603208602184478843) & 0) + (buf_set_u64(p, 2008, 4981046205777149233) & 0);
/// Initializes embedded script pool byte chunk 63 inside buffer p.
fn gsic_init_c_63(p:int) -> int = (buf_set_u64(p, 2016, 2340508567007483474) & 0) + (buf_set_u64(p, 2024, 3924078157946245156) & 0) + (buf_set_u64(p, 2032, 2322503016364974132) & 0) + (buf_set_u64(p, 2040, 3924078157946245156) & 0);
/// Initializes embedded script pool byte chunk 64 inside buffer p.
fn gsic_init_c_64(p:int) -> int = (buf_set_u64(p, 2048, 2322507423001223220) & 0) + (buf_set_u64(p, 2056, 6218984156911378557) & 0) + (buf_set_u64(p, 2064, 7290896170473694240) & 0) + (buf_set_u64(p, 2072, 4922192639679293036) & 0);
/// Initializes embedded script pool byte chunk 65 inside buffer p.
fn gsic_init_c_65(p:int) -> int = (buf_set_u64(p, 2080, 6998730298690529568) & 0) + (buf_set_u64(p, 2088, 7598259195567172471) & 0) + (buf_set_u64(p, 2096, 2965476529659737198) & 0) + (buf_set_u64(p, 2104, 2338620986089290530) & 0);
/// Initializes embedded script pool byte chunk 66 inside buffer p.
fn gsic_init_c_66(p:int) -> int = (buf_set_u64(p, 2112, 4404558189594354722) & 0) + (buf_set_u64(p, 2120, 2465779277169566240) & 0) + (buf_set_u64(p, 2128, 2459093435516461115) & 0) + (buf_set_u64(p, 2136, 2323048314642253092) & 0);
/// Initializes embedded script pool byte chunk 67 inside buffer p.
fn gsic_init_c_67(p:int) -> int = (buf_set_u64(p, 2144, 8223637937652315170) & 0) + (buf_set_u64(p, 2152, 2603679158947881069) & 0) + (buf_set_u64(p, 2160, 7956016042629341783) & 0) + (buf_set_u64(p, 2168, 6864416333138781812) & 0);
/// Initializes embedded script pool byte chunk 68 inside buffer p.
fn gsic_init_c_68(p:int) -> int = (buf_set_u64(p, 2176, 5426660827174486339) & 0) + (buf_set_u64(p, 2184, 4702707178585784359) & 0) + (buf_set_u64(p, 2192, 5116171980965759043) & 0) + (buf_set_u64(p, 2200, 5567946963343204179) & 0);
/// Initializes embedded script pool byte chunk 69 inside buffer p.
fn gsic_init_c_69(p:int) -> int = (buf_set_u64(p, 2208, 4702707217023127109) & 0) + (buf_set_u64(p, 2216, 6004214541096142915) & 0) + (buf_set_u64(p, 2224, 8097312084338502944) & 0) + (buf_set_u64(p, 2232, 6360557640584098401) & 0);
/// Initializes embedded script pool byte chunk 70 inside buffer p.
fn gsic_init_c_70(p:int) -> int = (buf_set_u64(p, 2240, 8028908165994398529) & 0) + (buf_set_u64(p, 2248, 7019269528843476852) & 0) + (buf_set_u64(p, 2256, 6860199585958280556) & 0) + (buf_set_u64(p, 2264, 5575233495285123400) & 0);
/// Initializes embedded script pool byte chunk 71 inside buffer p.
fn gsic_init_c_71(p:int) -> int = (buf_set_u64(p, 2272, 8389772288866865993) & 0) + (buf_set_u64(p, 2280, 3908398177713483113) & 0) + (buf_set_u64(p, 2288, 7959393399154749494) & 0) + (buf_set_u64(p, 2296, 8246765328066767220) & 0);
/// Initializes embedded script pool byte chunk 72 inside buffer p.
fn gsic_init_c_72(p:int) -> int = (buf_set_u64(p, 2304, 6000765072303010877) & 0) + (buf_set_u64(p, 2312, 4993723781442586975) & 0) + (buf_set_u64(p, 2320, 4846228750607668302) & 0) + (buf_set_u64(p, 2328, 742048583309411656) & 0);
/// Initializes embedded script pool byte chunk 73 inside buffer p.
fn gsic_init_c_73(p:int) -> int = gsic_set_b(p, 2336, 0);
/// Initializes static script pool chunk group 0 (chunks 0..15) in buffer p.
fn gsic_init_g_0(p:int) -> int = gsic_init_c_0(p) + gsic_init_c_1(p) + gsic_init_c_2(p) + gsic_init_c_3(p) + gsic_init_c_4(p) + gsic_init_c_5(p) + gsic_init_c_6(p) + gsic_init_c_7(p) + gsic_init_c_8(p) + gsic_init_c_9(p) + gsic_init_c_10(p) + gsic_init_c_11(p) + gsic_init_c_12(p) + gsic_init_c_13(p) + gsic_init_c_14(p) + gsic_init_c_15(p);
/// Initializes static script pool chunk group 1 (chunks 16..31) in buffer p.
fn gsic_init_g_1(p:int) -> int = gsic_init_c_16(p) + gsic_init_c_17(p) + gsic_init_c_18(p) + gsic_init_c_19(p) + gsic_init_c_20(p) + gsic_init_c_21(p) + gsic_init_c_22(p) + gsic_init_c_23(p) + gsic_init_c_24(p) + gsic_init_c_25(p) + gsic_init_c_26(p) + gsic_init_c_27(p) + gsic_init_c_28(p) + gsic_init_c_29(p) + gsic_init_c_30(p) + gsic_init_c_31(p);
/// Initializes static script pool chunk group 2 (chunks 32..47) in buffer p.
fn gsic_init_g_2(p:int) -> int = gsic_init_c_32(p) + gsic_init_c_33(p) + gsic_init_c_34(p) + gsic_init_c_35(p) + gsic_init_c_36(p) + gsic_init_c_37(p) + gsic_init_c_38(p) + gsic_init_c_39(p) + gsic_init_c_40(p) + gsic_init_c_41(p) + gsic_init_c_42(p) + gsic_init_c_43(p) + gsic_init_c_44(p) + gsic_init_c_45(p) + gsic_init_c_46(p) + gsic_init_c_47(p);
/// Initializes static script pool chunk group 3 (chunks 48..63) in buffer p.
fn gsic_init_g_3(p:int) -> int = gsic_init_c_48(p) + gsic_init_c_49(p) + gsic_init_c_50(p) + gsic_init_c_51(p) + gsic_init_c_52(p) + gsic_init_c_53(p) + gsic_init_c_54(p) + gsic_init_c_55(p) + gsic_init_c_56(p) + gsic_init_c_57(p) + gsic_init_c_58(p) + gsic_init_c_59(p) + gsic_init_c_60(p) + gsic_init_c_61(p) + gsic_init_c_62(p) + gsic_init_c_63(p);
/// Initializes static script pool chunk group 4 (chunks 64..73) in buffer p.
fn gsic_init_g_4(p:int) -> int = gsic_init_c_64(p) + gsic_init_c_65(p) + gsic_init_c_66(p) + gsic_init_c_67(p) + gsic_init_c_68(p) + gsic_init_c_69(p) + gsic_init_c_70(p) + gsic_init_c_71(p) + gsic_init_c_72(p) + gsic_init_c_73(p);
/// Populates the complete embedded shell script pool inside buffer p.
fn gsic_init_pool(p:int) -> int = gsic_init_g_0(p) + gsic_init_g_1(p) + gsic_init_g_2(p) + gsic_init_g_3(p) + gsic_init_g_4(p);

/// Entrypoint executing the incremental cache end-to-end verification harness.
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = gsic_init_pool(pool) in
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
  let ok = bslice_ctx_has_tok(ctx, pool + 2186, 12) in
  rc != 0 || ok < 0 ? bslice_fail_msg(pool + 2310 + (rc + ok) * 0, 1) :
  let w = bslice_emit_cstr(1, pool + 2199 + (rc + ok) * 0) in
  sys_exit(0 + w * 0);
