// gs-record-lower.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 9).
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
import "std/arena.gs"
/// Write static word-pool chunk 0 into scratch buffer.
effect(mmap) fn init_w_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 5764711978302767208) & 0) + (buf_set_u64(p, 16, 8247064188397573185) & 0) + (buf_set_u64(p, 24, 8299971803802987567) & 0) + (buf_set_u64(p, 32, 8247064188349737314) & 0) + (buf_set_u64(p, 40, 7074992705158212655) & 0) + (buf_set_u64(p, 48, 3418922014268354153) & 0) + (buf_set_u64(p, 56, 8319607814643868275) & 0);
/// Write static word-pool chunk 1 into scratch buffer.
effect(mmap) fn init_w_1(p:int) -> int = (buf_set_u64(p, 64, 8299916884155969394) & 0) + (buf_set_u64(p, 72, 7955998171709991266) & 0) + (buf_set_u64(p, 80, 8227862412088264704) & 0) + (buf_set_u64(p, 88, 4710557728957034351) & 0) + (buf_set_u64(p, 96, 3396034078049127500) & 0) + (buf_set_u64(p, 104, 2524945385020877154) & 0) + (buf_set_u64(p, 112, 8026308917588220448) & 0) + (buf_set_u64(p, 120, 8245918730096243827) & 0);
/// Write static word-pool chunk 2 into scratch buffer.
effect(mmap) fn init_w_2(p:int) -> int = (buf_set_u64(p, 128, 8603398619228217444) & 0) + (buf_set_u64(p, 136, 7594885817573584672) & 0) + (buf_set_u64(p, 144, 7311435030249892965) & 0) + (buf_set_u64(p, 152, 8314049671579199858) & 0) + (buf_set_u64(p, 160, 6000800704361799795) & 0) + (buf_set_u64(p, 168, 5775902141951460128) & 0) + (buf_set_u64(p, 176, 2968189305046723689) & 0) + (buf_set_u64(p, 184, 7738135521387547182) & 0);
/// Write static word-pool chunk 3 into scratch buffer.
effect(mmap) fn init_w_3(p:int) -> int = (buf_set_u64(p, 192, 7306000201211208805) & 0) + (buf_set_u64(p, 200, 8316299586003166580) & 0) + (buf_set_u64(p, 208, 7310034269615909236) & 0) + (buf_set_u64(p, 216, 8030592660757759789) & 0) + (buf_set_u64(p, 224, 5495834531500485677) & 0) + (buf_set_u64(p, 232, 8242558325270787654) & 0) + (buf_set_u64(p, 240, 8247621641701716073) & 0) + (buf_set_u64(p, 248, 6877954509422144869) & 0);
/// Write static word-pool chunk 4 into scratch buffer.
effect(mmap) fn init_w_4(p:int) -> int = (buf_set_u64(p, 256, 7809070721541563762) & 0) + (buf_set_u64(p, 264, 7380385139515553647) & 0) + (buf_set_u64(p, 272, 7022049840515916554) & 0) + (buf_set_u64(p, 280, 2314885543335978343) & 0) + (buf_set_u64(p, 288, 3419204568258601843) & 0) + (buf_set_u64(p, 296, 8245918730097095527) & 0) + (buf_set_u64(p, 304, 3346849036734573924) & 0) + (buf_set_u64(p, 312, 8462385098088540275) & 0);
/// Write static word-pool chunk 5 into scratch buffer.
effect(mmap) fn init_w_5(p:int) -> int = (buf_set_u64(p, 320, 8015316889408843380) & 0) + (buf_set_u64(p, 328, 8315666314684298357) & 0) + (buf_set_u64(p, 336, 7521982440510529598) & 0) + (buf_set_u64(p, 344, 8098989714299776357) & 0) + (buf_set_u64(p, 352, 3327647890694956846) & 0) + (buf_set_u64(p, 360, 7166106754426800733) & 0) + (buf_set_u64(p, 368, 8315667409884178802) & 0) + (buf_set_u64(p, 376, 3270865052112351789) & 0);
/// Write static word-pool chunk 6 into scratch buffer.
effect(mmap) fn init_w_6(p:int) -> int = (buf_set_u64(p, 384, 7526410471129706348) & 0) + (buf_set_u64(p, 392, 7738140083767553312) & 0) + (buf_set_u64(p, 400, 3347429548792298528) & 0) + (buf_set_u64(p, 408, 8299339557719929703) & 0) + (buf_set_u64(p, 416, 7222683505214711907) & 0) + (buf_set_u64(p, 424, 3323725190372683877) & 0) + (buf_set_u64(p, 432, 2338605651281653294) & 0) + (buf_set_u64(p, 440, 4922237623259718957) & 0);
/// Write static word-pool chunk 7 into scratch buffer.
effect(mmap) fn init_w_7(p:int) -> int = (buf_set_u64(p, 448, 5641051150210972997) & 0) + (buf_set_u64(p, 456, 2459595714339620447) & 0) + (buf_set_u64(p, 464, 5497002195433115402) & 0) + (buf_set_u64(p, 472, 5207096897157872965) & 0) + (buf_set_u64(p, 480, 730183736372579653) & 0) + (buf_set_u64(p, 488, 723428117065845838) & 0) + (buf_set_u64(p, 496, 2532186412852209257) & 0) + (buf_set_u64(p, 504, 2319952442452418594) & 0);
/// Write static word-pool chunk 8 into scratch buffer.
effect(mmap) fn init_w_8(p:int) -> int = (buf_set_u64(p, 512, 751649687116725085) & 0) + (buf_set_u64(p, 520, 2459087890679144480) & 0) + (buf_set_u64(p, 528, 2603144791820694357) & 0) + (buf_set_u64(p, 536, 7307199441094254640) & 0) + (buf_set_u64(p, 544, 7435001433094646627) & 0) + (buf_set_u64(p, 552, 7955956326945799795) & 0) + (buf_set_u64(p, 560, 8462048334036821806) & 0) + (buf_set_u64(p, 568, 6566350779511680628) & 0);
/// Write static word-pool chunk 9 into scratch buffer.
effect(mmap) fn init_w_9(p:int) -> int = (buf_set_u64(p, 576, 7020378893159968045) & 0) + (buf_set_u64(p, 584, 8315666297235192864) & 0) + (buf_set_u64(p, 592, 2315515611346509886) & 0) + (buf_set_u64(p, 600, 8675375579181229630) & 0) + (buf_set_u64(p, 608, 750243006910592105) & 0) + (buf_set_u64(p, 616, 2603679110331263242) & 0) + (buf_set_u64(p, 624, 3255295627518550577) & 0) + (buf_set_u64(p, 632, 6710401289406474339) & 0);
/// Write static word-pool chunk 10 into scratch buffer.
effect(mmap) fn init_w_10(p:int) -> int = (buf_set_u64(p, 640, 2308779140803993659) & 0) + (buf_set_u64(p, 648, 3540459624774716704) & 0) + (buf_set_u64(p, 656, 5070857781421017634) & 0) + (buf_set_u64(p, 664, 2464071675600522313) & 0) + (buf_set_u64(p, 672, 8387507253353127946) & 0) + (buf_set_u64(p, 680, 749131822415884832) & 0) + (buf_set_u64(p, 688, 5497002195331653664) & 0) + (buf_set_u64(p, 696, 2308695353435766085) & 0);
/// Write static word-pool chunk 11 into scratch buffer.
effect(mmap) fn init_w_11(p:int) -> int = (buf_set_u64(p, 704, 5497002195433115424) & 0) + (buf_set_u64(p, 712, 2308695357730733381) & 0) + (buf_set_u64(p, 720, 3612014884355076896) & 0) + (buf_set_u64(p, 728, 7595451656568399370) & 0) + (buf_set_u64(p, 736, 2532186412852209004) & 0) + (buf_set_u64(p, 744, 2319389492415111202) & 0) + (buf_set_u64(p, 752, 2314861682005916509) & 0) + (buf_set_u64(p, 760, 3540992729556410723) & 0);
/// Write static word-pool chunk 12 into scratch buffer.
effect(mmap) fn init_w_12(p:int) -> int = (buf_set_u64(p, 768, 2314885437642580002) & 0) + (buf_set_u64(p, 776, 7882821499125312800) & 0) + (buf_set_u64(p, 784, 2314885530817014113) & 0) + (buf_set_u64(p, 792, 2315451796520196896) & 0) + (buf_set_u64(p, 800, 2332055581711755053) & 0) + (buf_set_u64(p, 808, 7521966992817945724) & 0) + (buf_set_u64(p, 816, 4995159747987644527) & 0) + (buf_set_u64(p, 824, 5931879934670819139) & 0);
/// Write static word-pool chunk 13 into scratch buffer.
effect(mmap) fn init_w_13(p:int) -> int = (buf_set_u64(p, 832, 7166121103914062415) & 0) + (buf_set_u64(p, 840, 8171062582332712296) & 0) + (buf_set_u64(p, 848, 2333181761949952373) & 0) + (buf_set_u64(p, 856, 2755675354150756720) & 0) + (buf_set_u64(p, 864, 2338610072325733170) & 0) + (buf_set_u64(p, 872, 2314885437889461042) & 0) + (buf_set_u64(p, 880, 2331492856316829728) & 0) + (buf_set_u64(p, 888, 5207097008826904109) & 0);
/// Write static word-pool chunk 14 into scratch buffer.
effect(mmap) fn init_w_14(p:int) -> int = (buf_set_u64(p, 896, 4277610552869604677) & 0) + (buf_set_u64(p, 904, 2314861677732459552) & 0) + (buf_set_u64(p, 912, 4851256545958174752) & 0) + (buf_set_u64(p, 920, 2603710962360730952) & 0) + (buf_set_u64(p, 928, 5999161138594665339) & 0) + (buf_set_u64(p, 936, 3613150567745660029) & 0) + (buf_set_u64(p, 944, 2314885530818447906) & 0) + (buf_set_u64(p, 952, 2314885437492259941) & 0);
/// Write static word-pool chunk 15 into scratch buffer.
effect(mmap) fn init_w_15(p:int) -> int = (buf_set_u64(p, 960, 5207096991613460512) & 0) + (buf_set_u64(p, 968, 3613050447843118405) & 0) + (buf_set_u64(p, 976, 2314885530818447906) & 0) + (buf_set_u64(p, 984, 2314885530817030502) & 0) + (buf_set_u64(p, 992, 3612014884355076896) & 0) + (buf_set_u64(p, 1000, 4260440569842507786) & 0) + (buf_set_u64(p, 1008, 2966218626926905915) & 0) + (buf_set_u64(p, 1016, 7286859519435481098) & 0);
/// Write static word-pool chunk 16 into scratch buffer.
effect(mmap) fn init_w_16(p:int) -> int = (buf_set_u64(p, 1024, 6868912068568770659) & 0) + (buf_set_u64(p, 1032, 4998789231712355666) & 0) + (buf_set_u64(p, 1040, 7959303351308341842) & 0) + (buf_set_u64(p, 1048, 8101729913485094507) & 0) + (buf_set_u64(p, 1056, 3540990642353039732) & 0) + (buf_set_u64(p, 1064, 2314861418974683170) & 0) + (buf_set_u64(p, 1072, 8388368156680265760) & 0) + (buf_set_u64(p, 1080, 2314885530817016352) & 0);
/// Write static word-pool chunk 17 into scratch buffer.
effect(mmap) fn init_w_17(p:int) -> int = (buf_set_u64(p, 1088, 8315087608992185120) & 0) + (buf_set_u64(p, 1096, 749126337725883233) & 0) + (buf_set_u64(p, 1104, 2603679157789416202) & 0) + (buf_set_u64(p, 1112, 2469463848279559753) & 0) + (buf_set_u64(p, 1120, 2340500150379633952) & 0) + (buf_set_u64(p, 1128, 6000802551197885285) & 0) + (buf_set_u64(p, 1136, 6864702232403989087) & 0) + (buf_set_u64(p, 1144, 7863349074581410373) & 0);
/// Write static word-pool chunk 18 into scratch buffer.
effect(mmap) fn init_w_18(p:int) -> int = (buf_set_u64(p, 1152, 7575168297150411625) & 0) + (buf_set_u64(p, 1160, 7811887318229676142) & 0) + (buf_set_u64(p, 1168, 5070857781488138853) & 0) + (buf_set_u64(p, 1176, 3613644058746244169) & 0) + (buf_set_u64(p, 1184, 3539957303453491259) & 0) + (buf_set_u64(p, 1192, 5053077307942314043) & 0) + (buf_set_u64(p, 1200, 7526748011451675489) & 0) + (buf_set_u64(p, 1208, 2337207817064751162) & 0);
/// Write static word-pool chunk 19 into scratch buffer.
effect(mmap) fn init_w_19(p:int) -> int = (buf_set_u64(p, 1216, 8516135863038731634) & 0) + (buf_set_u64(p, 1224, 7810197659506402665) & 0) + (buf_set_u64(p, 1232, 8317708060514677345) & 0) + (buf_set_u64(p, 1240, 8462385097623890208) & 0) + (buf_set_u64(p, 1248, 7521982385834893428) & 0) + (buf_set_u64(p, 1256, 4921943050393054565) & 0) + (buf_set_u64(p, 1264, 6933918760825744928) & 0) + (buf_set_u64(p, 1272, 8462385097623890208) & 0);
/// Write static word-pool chunk 20 into scratch buffer.
effect(mmap) fn init_w_20(p:int) -> int = (buf_set_u64(p, 1280, 2340025105102417012) & 0) + (buf_set_u64(p, 1288, 7883960584301077878) & 0) + (buf_set_u64(p, 1296, 2459065591259531822) & 0) + (buf_set_u64(p, 1304, 4404558116462480676) & 0) + (buf_set_u64(p, 1312, 2747298165289919008) & 0) + (buf_set_u64(p, 1320, 2459099730779250726) & 0) + (buf_set_u64(p, 1328, 5999161138594665252) & 0) + (buf_set_u64(p, 1336, 7307218077192364066) & 0);
/// Write static word-pool chunk 21 into scratch buffer.
effect(mmap) fn init_w_21(p:int) -> int = (buf_set_u64(p, 1344, 7310019902945888878) & 0) + (buf_set_u64(p, 1352, 4428268925648649571) & 0) + (buf_set_u64(p, 1360, 7382647088337659940) & 0) + (buf_set_u64(p, 1368, 2322495282272282400) & 0) + (buf_set_u64(p, 1376, 5064614875937466487) & 0) + (buf_set_u64(p, 1384, 2334097595219066195) & 0) + (buf_set_u64(p, 1392, 8944268098435838509) & 0) + (buf_set_u64(p, 1400, 2459086536639717500) & 0);
/// Write static word-pool chunk 22 into scratch buffer.
effect(mmap) fn init_w_22(p:int) -> int = (buf_set_u64(p, 1408, 4277610553292250916) & 0) + (buf_set_u64(p, 1416, 4428290086503670816) & 0) + (buf_set_u64(p, 1424, 2604044248034255906) & 0) + (buf_set_u64(p, 1432, 2403555668795744123) & 0) + (buf_set_u64(p, 1440, 4207878696997173851) & 0) + (buf_set_u64(p, 1448, 2322487955205807453) & 0) + (buf_set_u64(p, 1456, 6855642055301095779) & 0) + (buf_set_u64(p, 1464, 2459086794334041202) & 0);
/// Write static word-pool chunk 23 into scratch buffer.
effect(mmap) fn init_w_23(p:int) -> int = (buf_set_u64(p, 1472, 2459075839202125170) & 0) + (buf_set_u64(p, 1480, 6879861276909846875) & 0) + (buf_set_u64(p, 1488, 8026370501783595613) & 0) + (buf_set_u64(p, 1496, 2485270522815079538) & 0) + (buf_set_u64(p, 1504, 6879861276909846875) & 0) + (buf_set_u64(p, 1512, 8603398619266820701) & 0) + (buf_set_u64(p, 1520, 3269993954864210464) & 0) + (buf_set_u64(p, 1528, 7599299337916342138) & 0);
/// Write static word-pool chunk 24 into scratch buffer.
effect(mmap) fn init_w_24(p:int) -> int = (buf_set_u64(p, 1536, 2485270522815084389) & 0) + (buf_set_u64(p, 1544, 6879861276909846875) & 0) + (buf_set_u64(p, 1552, 2466347664354847325) & 0) + (buf_set_u64(p, 1560, 7162256575000750378) & 0) + (buf_set_u64(p, 1568, 7018141360099897661) & 0) + (buf_set_u64(p, 1576, 7022067433107824747) & 0) + (buf_set_u64(p, 1584, 2334393406561729379) & 0) + (buf_set_u64(p, 1592, 5070857781488263228) & 0);
/// Write static word-pool chunk 25 into scratch buffer.
effect(mmap) fn init_w_25(p:int) -> int = (buf_set_u64(p, 1600, 7575089801133902921) & 0) + (buf_set_u64(p, 1608, 7520769631722348646) & 0) + (buf_set_u64(p, 1616, 8170986714972775794) & 0) + (buf_set_u64(p, 1624, 7526676316580491296) & 0) + (buf_set_u64(p, 1632, 7142744331358203493) & 0) + (buf_set_u64(p, 1640, 5070857781488263280) & 0) + (buf_set_u64(p, 1648, 5702720549567155273) & 0) + (buf_set_u64(p, 1656, 2469463848279561301) & 0);
/// Write static word-pool chunk 26 into scratch buffer.
effect(mmap) fn init_w_26(p:int) -> int = (buf_set_u64(p, 1664, 7599935559840047114) & 0) + (buf_set_u64(p, 1672, 7594793143588888692) & 0) + (buf_set_u64(p, 1680, 5927672837139162634) & 0) + (buf_set_u64(p, 1688, 4418674742409842761) & 0) + (buf_set_u64(p, 1696, 8246143103488175906) & 0) + (buf_set_u64(p, 1704, 7435288453532969583) & 0) + (buf_set_u64(p, 1712, 8299964120307019123) & 0) + (buf_set_u64(p, 1720, 730273033526800995) & 0);
/// Write static word-pool chunk 27 into scratch buffer.
effect(mmap) fn init_w_27(p:int) -> int = (buf_set_u64(p, 1728, 4851260953083661381) & 0) + (buf_set_u64(p, 1736, 5929345560637098322) & 0) + (buf_set_u64(p, 1744, 8315665150698156079) & 0) + (buf_set_u64(p, 1752, 8026370502806431535) & 0) + (buf_set_u64(p, 1760, 8243126013414827122) & 0) + (buf_set_u64(p, 1768, 2331468374957909294) & 0) + (buf_set_u64(p, 1776, 5065499702378657837) & 0) + (buf_set_u64(p, 1784, 8872228138480640034) & 0);
/// Write static word-pool chunk 28 into scratch buffer.
effect(mmap) fn init_w_28(p:int) -> int = (buf_set_u64(p, 1792, 5125694988765848864) & 0) + (buf_set_u64(p, 1800, 4923084493013802835) & 0) + (buf_set_u64(p, 1808, 2322259058499929439) & 0) + (buf_set_u64(p, 1816, 2334956331002456429) & 0) + (buf_set_u64(p, 1824, 2755675353577702692) & 0) + (buf_set_u64(p, 1832, 2338610072325733170) & 0) + (buf_set_u64(p, 1840, 7379440504588483377) & 0) + (buf_set_u64(p, 1848, 2603679192149154592) & 0);
/// Write static word-pool chunk 29 into scratch buffer.
effect(mmap) fn init_w_29(p:int) -> int = (buf_set_u64(p, 1856, 2473392420487185235) & 0) + (buf_set_u64(p, 1864, 7954879164786105632) & 0) + (buf_set_u64(p, 1872, 6873738156867330058) & 0) + (buf_set_u64(p, 1880, 6000563973516387945) & 0) + (buf_set_u64(p, 1888, 2827507702398197770) & 0) + (buf_set_u64(p, 1896, 8387236462861100810) & 0) + (buf_set_u64(p, 1904, 2315729955384077600) & 0) + (buf_set_u64(p, 1912, 7307199712734832755) & 0);
/// Write static word-pool chunk 30 into scratch buffer.
effect(mmap) fn init_w_30(p:int) -> int = (buf_set_u64(p, 1920, 7089074184946477923) & 0) + (buf_set_u64(p, 1928, 4048791329746806124) & 0) + (buf_set_u64(p, 1936, 2338605651646745142) & 0) + (buf_set_u64(p, 1944, 4992314211307629869) & 0) + (buf_set_u64(p, 1952, 7310221942136717645) & 0) + (buf_set_u64(p, 1960, 5269246793059344500) & 0) + (buf_set_u64(p, 1968, 7236281155698119494) & 0) + (buf_set_u64(p, 1976, 8317133707406633311) & 0);
/// Write static word-pool chunk 31 into scratch buffer.
effect(mmap) fn init_w_31(p:int) -> int = (buf_set_u64(p, 1984, 2338605651646745189) & 0) + (buf_set_u64(p, 1992, 7568873571549326637) & 0) + (buf_set_u64(p, 2000, 2459086536639717478) & 0) + (buf_set_u64(p, 2008, 5497002195433115428) & 0) + (buf_set_u64(p, 2016, 7526676316580487749) & 0) + (buf_set_u64(p, 2024, 4982144609150463589) & 0) + (buf_set_u64(p, 2032, 5714263231189632588) & 0) + (buf_set_u64(p, 2040, 5641079737244861764) & 0);
/// Write static word-pool chunk 32 into scratch buffer.
effect(mmap) fn init_w_32(p:int) -> int = (buf_set_u64(p, 2048, 2459003077572249183) & 0) + (buf_set_u64(p, 2056, 2603678985772744740) & 0) + (buf_set_u64(p, 2064, 4993446653442938191) & 0) + (buf_set_u64(p, 2072, 2308769305395005986) & 0) + (buf_set_u64(p, 2080, 2603679145849808160) & 0) + (buf_set_u64(p, 2088, 5558605361491364933) & 0) + (buf_set_u64(p, 2096, 5270374985339585615) & 0) + (buf_set_u64(p, 2104, 2315489352371035982) & 0);
/// Write static word-pool chunk 33 into scratch buffer.
effect(mmap) fn init_w_33(p:int) -> int = (buf_set_u64(p, 2112, 750243006644233250) & 0) + (buf_set_u64(p, 2116, 174679562) & 0);
/// Initialize static string-pool group 0 in buffer.
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
/// Initialize static string-pool group 1 in buffer.
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
/// Initialize static string-pool group 2 in buffer.
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p);
/// Initialize static string-pool tier 0 in buffer.
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p);
/// Populate complete static string pool in scratch buffer.
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
/// Run record lowering CLI.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 32768 + ip * 0 in
  let envp = mem + 33792 in
  let st = mem + 34816 in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, pool + 101) + k_put_u64_le(argv, 24, pool + 13) in
  let us = k_put_u64_le(st, 0, argc) + k_put_u64_le(st, 8, argv) in
  let ncopied = iterate(k_copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
