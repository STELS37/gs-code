import "std/arena.gs"
// gs-xray.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 10).
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
/// Copies one argv string byte step into the forwarding buffer for the gs-xray CLI.
effect(mmap) fn copy_arg_step(acc:int, i:int, st:int) -> int =
  let argc = k_get_u64_le(st, 0) in
  let argv = k_get_u64_le(st, 8) in
  let ai = i + 1 in
  ai >= argc ? acc :
  let p = cli_argv_ptr(ai) in
  let u = k_put_u64_le(argv, (i + 4) * 8, p) in
  acc + 1 + u * 0;
/// Writes embedded gs-xray payload chunk 0 at arena offsets 0..64.
effect(mmap) fn init_w_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 5764711978302767208) & 0) + (buf_set_u64(p, 16, 8247064188397573185) & 0) + (buf_set_u64(p, 24, 8299971803802987567) & 0) + (buf_set_u64(p, 32, 8247064188349737314) & 0) + (buf_set_u64(p, 40, 7074992705158212655) & 0) + (buf_set_u64(p, 48, 3418922014268354153) & 0) + (buf_set_u64(p, 56, 8319607814643868275) & 0);
/// Writes embedded gs-xray payload chunk 1 at arena offsets 64..128.
effect(mmap) fn init_w_1(p:int) -> int = (buf_set_u64(p, 64, 8299916884155969394) & 0) + (buf_set_u64(p, 72, 7955998171709991266) & 0) + (buf_set_u64(p, 80, 8227862412088264704) & 0) + (buf_set_u64(p, 88, 4710557728957034351) & 0) + (buf_set_u64(p, 96, 3396034078049127500) & 0) + (buf_set_u64(p, 104, 2524945385020877154) & 0) + (buf_set_u64(p, 112, 2338038274861912096) & 0) + (buf_set_u64(p, 120, 3273961233750964789) & 0);
/// Writes embedded gs-xray payload chunk 2 at arena offsets 128..192.
effect(mmap) fn init_w_2(p:int) -> int = (buf_set_u64(p, 128, 7308338789244486733) & 0) + (buf_set_u64(p, 136, 7881706611452039213) & 0) + (buf_set_u64(p, 144, 2891444419669350432) & 0) + (buf_set_u64(p, 152, 8746397811596289888) & 0) + (buf_set_u64(p, 160, 7235386982193441120) & 0) + (buf_set_u64(p, 168, 7957695015191671401) & 0) + (buf_set_u64(p, 176, 8391157648315149409) & 0) + (buf_set_u64(p, 184, 2338341727051534893) & 0);
/// Writes embedded gs-xray payload chunk 3 at arena offsets 192..256.
effect(mmap) fn init_w_3(p:int) -> int = (buf_set_u64(p, 192, 8101246892805414952) & 0) + (buf_set_u64(p, 200, 2524881296341361505) & 0) + (buf_set_u64(p, 208, 5715103547217236000) & 0) + (buf_set_u64(p, 216, 3107598586558826835) & 0) + (buf_set_u64(p, 224, 7596496628151056928) & 0) + (buf_set_u64(p, 232, 3271146553072444258) & 0) + (buf_set_u64(p, 240, 3762271832105833287) & 0) + (buf_set_u64(p, 248, 3200783219212429344) & 0);
/// Writes embedded gs-xray payload chunk 4 at arena offsets 256..320.
effect(mmap) fn init_w_4(p:int) -> int = (buf_set_u64(p, 256, 3199073539531485216) & 0) + (buf_set_u64(p, 264, 8027794400172060704) & 0) + (buf_set_u64(p, 272, 8603403747686624366) & 0) + (buf_set_u64(p, 280, 3395767033779138080) & 0) + (buf_set_u64(p, 288, 730438757944159604) & 0) + (buf_set_u64(p, 296, 4207883095092043811) & 0) + (buf_set_u64(p, 304, 8242558324833264394) & 0) + (buf_set_u64(p, 312, 3275074807526617193) & 0);
/// Writes embedded gs-xray payload chunk 5 at arena offsets 320..384.
effect(mmap) fn init_w_5(p:int) -> int = (buf_set_u64(p, 320, 2335243050233721464) & 0) + (buf_set_u64(p, 328, 8389754464754491757) & 0) + (buf_set_u64(p, 336, 6566316922079443314) & 0) + (buf_set_u64(p, 344, 746874538170133805) & 0) + (buf_set_u64(p, 352, 7598244867438813219) & 0) + (buf_set_u64(p, 360, 8659704545518253168) & 0) + (buf_set_u64(p, 368, 7575169417147408754) & 0) + (buf_set_u64(p, 376, 7294741180688986221) & 0);
/// Writes embedded gs-xray payload chunk 6 at arena offsets 384..448.
effect(mmap) fn init_w_6(p:int) -> int = (buf_set_u64(p, 384, 4500053901976958062) & 0) + (buf_set_u64(p, 392, 7881702179028220960) & 0) + (buf_set_u64(p, 400, 8316509334718660197) & 0) + (buf_set_u64(p, 408, 2314885543338274415) & 0) + (buf_set_u64(p, 416, 3419204568258601843) & 0) + (buf_set_u64(p, 424, 3348814942197085031) & 0) + (buf_set_u64(p, 432, 8388346236257724531) & 0) + (buf_set_u64(p, 440, 7594894652443212832) & 0);
/// Writes embedded gs-xray payload chunk 7 at arena offsets 448..512.
effect(mmap) fn init_w_7(p:int) -> int = (buf_set_u64(p, 448, 6566316922079438188) & 0) + (buf_set_u64(p, 456, 746874538170133805) & 0) + (buf_set_u64(p, 464, 753619757146858867) & 0) + (buf_set_u64(p, 472, 2603679110331263242) & 0) + (buf_set_u64(p, 480, 3612014909113508387) & 0) + (buf_set_u64(p, 488, 7954879164786105632) & 0) + (buf_set_u64(p, 496, 2337201507736231946) & 0) + (buf_set_u64(p, 504, 2322280052553897250) & 0);
/// Writes embedded gs-xray payload chunk 8 at arena offsets 512..576.
effect(mmap) fn init_w_8(p:int) -> int = (buf_set_u64(p, 512, 3419204568258601843) & 0) + (buf_set_u64(p, 520, 3348814942197085031) & 0) + (buf_set_u64(p, 528, 4332586405275396211) & 0) + (buf_set_u64(p, 536, 8315666336109063781) & 0) + (buf_set_u64(p, 544, 8030879302798745662) & 0) + (buf_set_u64(p, 552, 8101246892951756142) & 0) + (buf_set_u64(p, 560, 8389754464754754401) & 0) + (buf_set_u64(p, 568, 4332531506903677298) & 0);
/// Writes embedded gs-xray payload chunk 9 at arena offsets 576..640.
effect(mmap) fn init_w_9(p:int) -> int = (buf_set_u64(p, 576, 4496120068230311526) & 0) + (buf_set_u64(p, 584, 7957705966448630560) & 0) + (buf_set_u64(p, 592, 7594323931670782045) & 0) + (buf_set_u64(p, 600, 7384903285959565428) & 0) + (buf_set_u64(p, 608, 2323421344766979177) & 0) + (buf_set_u64(p, 616, 6732441034458738011) & 0) + (buf_set_u64(p, 624, 2314861418974683170) & 0) + (buf_set_u64(p, 632, 7352744456609167461) & 0);
/// Writes embedded gs-xray payload chunk 10 at arena offsets 640..704.
effect(mmap) fn init_w_10(p:int) -> int = (buf_set_u64(p, 640, 4415010117092248169) & 0) + (buf_set_u64(p, 648, 6074868857195013154) & 0) + (buf_set_u64(p, 656, 730201220362099026) & 0) + (buf_set_u64(p, 664, 734685373521291379) & 0) + (buf_set_u64(p, 672, 6869191504271856650) & 0) + (buf_set_u64(p, 680, 6001620595144216134) & 0) + (buf_set_u64(p, 688, 7379440503298543183) & 0) + (buf_set_u64(p, 696, 4922237735325948704) & 0);
/// Writes embedded gs-xray payload chunk 11 at arena offsets 704..768.
effect(mmap) fn init_w_11(p:int) -> int = (buf_set_u64(p, 704, 7883870144548577861) & 0) + (buf_set_u64(p, 712, 4277610553425486192) & 0) + (buf_set_u64(p, 720, 2314861677732459552) & 0) + (buf_set_u64(p, 728, 3251636465286914139) & 0) + (buf_set_u64(p, 736, 8944251252802348391) & 0) + (buf_set_u64(p, 744, 8027775621775695996) & 0) + (buf_set_u64(p, 752, 4706921726997897760) & 0) + (buf_set_u64(p, 760, 4202508617276284761) & 0);
/// Writes embedded gs-xray payload chunk 12 at arena offsets 768..832.
effect(mmap) fn init_w_12(p:int) -> int = (buf_set_u64(p, 768, 2338603376661326112) & 0) + (buf_set_u64(p, 776, 8315178084276987250) & 0) + (buf_set_u64(p, 784, 7881702179028220960) & 0) + (buf_set_u64(p, 792, 4265513845342223973) & 0) + (buf_set_u64(p, 800, 4265507481431074080) & 0) + (buf_set_u64(p, 808, 5927111081549528352) & 0) + (buf_set_u64(p, 816, 2467214235022935367) & 0) + (buf_set_u64(p, 824, 7526394724247286052) & 0);
/// Writes embedded gs-xray payload chunk 13 at arena offsets 832..896.
effect(mmap) fn init_w_13(p:int) -> int = (buf_set_u64(p, 832, 7810660334858167913) & 0) + (buf_set_u64(p, 840, 5558605362445182569) & 0) + (buf_set_u64(p, 848, 2323049404690678863) & 0) + (buf_set_u64(p, 856, 2332055514334194978) & 0) + (buf_set_u64(p, 864, 5558605362445166118) & 0) + (buf_set_u64(p, 872, 2323049404690678863) & 0) + (buf_set_u64(p, 880, 2315541154427658530) & 0) + (buf_set_u64(p, 888, 751649687116725085) & 0);
/// Writes embedded gs-xray payload chunk 14 at arena offsets 896..960.
effect(mmap) fn init_w_14(p:int) -> int = (buf_set_u64(p, 896, 2459087890679144480) & 0) + (buf_set_u64(p, 904, 6870594528456168263) & 0) + (buf_set_u64(p, 912, 8439809826884833861) & 0) + (buf_set_u64(p, 920, 7863406408638557038) & 0) + (buf_set_u64(p, 928, 5714263223040304239) & 0) + (buf_set_u64(p, 936, 7309474571082548548) & 0) + (buf_set_u64(p, 944, 8097873590879614051) & 0) + (buf_set_u64(p, 952, 8386654066593833004) & 0);
/// Writes embedded gs-xray payload chunk 15 at arena offsets 960..1024.
effect(mmap) fn init_w_15(p:int) -> int = (buf_set_u64(p, 960, 7238798768054673452) & 0) + (buf_set_u64(p, 968, 3613644058744419433) & 0) + (buf_set_u64(p, 976, 2338610072325726218) & 0) + (buf_set_u64(p, 984, 7527496342007319090) & 0) + (buf_set_u64(p, 992, 2603679110331198569) & 0) + (buf_set_u64(p, 1000, 3467899699562816035) & 0) + (buf_set_u64(p, 1008, 2308780234808974624) & 0) + (buf_set_u64(p, 1016, 2603679154673115936) & 0);
/// Writes embedded gs-xray payload chunk 16 at arena offsets 1024..1088.
effect(mmap) fn init_w_16(p:int) -> int = (buf_set_u64(p, 1024, 2314861677794828849) & 0) + (buf_set_u64(p, 1032, 7957705966448615456) & 0) + (buf_set_u64(p, 1040, 3548078184044568617) & 0) + (buf_set_u64(p, 1048, 2338606709422104635) & 0) + (buf_set_u64(p, 1056, 3035461471196298043) & 0) + (buf_set_u64(p, 1064, 2459087890679144489) & 0) + (buf_set_u64(p, 1072, 6870594528456168263) & 0) + (buf_set_u64(p, 1080, 8439809826884833861) & 0);
/// Writes embedded gs-xray payload chunk 17 at arena offsets 1088..1152.
effect(mmap) fn init_w_17(p:int) -> int = (buf_set_u64(p, 1088, 8007521596714412910) & 0) + (buf_set_u64(p, 1096, 2603144830610142320) & 0) + (buf_set_u64(p, 1104, 2322505172672062001) & 0) + (buf_set_u64(p, 1112, 4260460362465900645) & 0) + (buf_set_u64(p, 1120, 7161131760663661115) & 0) + (buf_set_u64(p, 1128, 5983606485675893770) & 0) + (buf_set_u64(p, 1136, 5279449478913937987) & 0) + (buf_set_u64(p, 1144, 3420046806072048978) & 0);
/// Writes embedded gs-xray payload chunk 18 at arena offsets 1152..1216.
effect(mmap) fn init_w_18(p:int) -> int = (buf_set_u64(p, 1152, 8319383698888684144) & 0) + (buf_set_u64(p, 1160, 7306086967256770351) & 0) + (buf_set_u64(p, 1168, 8319398009853145903) & 0) + (buf_set_u64(p, 1176, 2331492856315382306) & 0) + (buf_set_u64(p, 1184, 2315489318112404514) & 0) + (buf_set_u64(p, 1192, 8388346236257837117) & 0) + (buf_set_u64(p, 1200, 7307218077192364066) & 0) + (buf_set_u64(p, 1208, 7290518947535784558) & 0);
/// Writes embedded gs-xray payload chunk 19 at arena offsets 1216..1280.
effect(mmap) fn init_w_19(p:int) -> int = (buf_set_u64(p, 1216, 6436299512610038304) & 0) + (buf_set_u64(p, 1224, 8872228138480640034) & 0) + (buf_set_u64(p, 1232, 5125694988765848864) & 0) + (buf_set_u64(p, 1240, 4998812248493809491) & 0) + (buf_set_u64(p, 1248, 7596763581305016914) & 0) + (buf_set_u64(p, 1256, 7021147447676728179) & 0) + (buf_set_u64(p, 1264, 6074868968831215732) & 0) + (buf_set_u64(p, 1272, 4265513845342230866) & 0);
/// Writes embedded gs-xray payload chunk 20 at arena offsets 1280..1344.
effect(mmap) fn init_w_20(p:int) -> int = (buf_set_u64(p, 1280, 4265226006454363424) & 0) + (buf_set_u64(p, 1288, 2334669043535609120) & 0) + (buf_set_u64(p, 1296, 4982144610293588059) & 0) + (buf_set_u64(p, 1304, 4277610552971383886) & 0) + (buf_set_u64(p, 1312, 2314861677732459552) & 0) + (buf_set_u64(p, 1320, 6875708421981544480) & 0) + (buf_set_u64(p, 1328, 2308793137040487271) & 0) + (buf_set_u64(p, 1336, 7455532299717713952) & 0);
/// Writes embedded gs-xray payload chunk 21 at arena offsets 1344..1408.
effect(mmap) fn init_w_21(p:int) -> int = (buf_set_u64(p, 1344, 3540992854327911519) & 0) + (buf_set_u64(p, 1352, 8241419605506013986) & 0) + (buf_set_u64(p, 1360, 730201220362104165) & 0) + (buf_set_u64(p, 1368, 8027138708184506400) & 0) + (buf_set_u64(p, 1376, 2334376879850463346) & 0) + (buf_set_u64(p, 1384, 7455532316931157609) & 0) + (buf_set_u64(p, 1392, 4263271822254498911) & 0) + (buf_set_u64(p, 1400, 2314885530454549536) & 0);
/// Writes embedded gs-xray payload chunk 22 at arena offsets 1408..1472.
effect(mmap) fn init_w_22(p:int) -> int = (buf_set_u64(p, 1408, 7290518947535790112) & 0) + (buf_set_u64(p, 1416, 7304670883013206560) & 0) + (buf_set_u64(p, 1424, 7142845881570369570) & 0) + (buf_set_u64(p, 1432, 749134030103146095) & 0) + (buf_set_u64(p, 1440, 2314885530818453536) & 0) + (buf_set_u64(p, 1448, 2334603073829234281) & 0) + (buf_set_u64(p, 1456, 2478492067926320162) & 0) + (buf_set_u64(p, 1464, 2331492580314864928) & 0);
/// Writes embedded gs-xray payload chunk 23 at arena offsets 1472..1536.
effect(mmap) fn init_w_23(p:int) -> int = (buf_set_u64(p, 1472, 7304670883018908706) & 0) + (buf_set_u64(p, 1480, 2386945724708761125) & 0) + (buf_set_u64(p, 1488, 6874594606716166205) & 0) + (buf_set_u64(p, 1496, 7526676316580487781) & 0) + (buf_set_u64(p, 1504, 2314885530817031781) & 0) + (buf_set_u64(p, 1512, 7598258804607688736) & 0) + (buf_set_u64(p, 1520, 6661709123788633198) & 0) + (buf_set_u64(p, 1528, 7455532316931139438) & 0);
/// Writes embedded gs-xray payload chunk 24 at arena offsets 1536..1600.
effect(mmap) fn init_w_24(p:int) -> int = (buf_set_u64(p, 1536, 2314885530449503583) & 0) + (buf_set_u64(p, 1544, 7379548646009741344) & 0) + (buf_set_u64(p, 1552, 2603679149199481632) & 0) + (buf_set_u64(p, 1560, 6710401263569696607) & 0) + (buf_set_u64(p, 1568, 2315167259198629408) & 0) + (buf_set_u64(p, 1576, 7455532316931148845) & 0) + (buf_set_u64(p, 1584, 2748920206899438943) & 0) + (buf_set_u64(p, 1592, 7455532316931152672) & 0);
/// Writes embedded gs-xray payload chunk 25 at arena offsets 1600..1664.
effect(mmap) fn init_w_25(p:int) -> int = (buf_set_u64(p, 1600, 7434633892094898783) & 0) + (buf_set_u64(p, 1608, 8367753378812469364) & 0) + (buf_set_u64(p, 1616, 2314885530454484328) & 0) + (buf_set_u64(p, 1624, 8601629135650955296) & 0) + (buf_set_u64(p, 1632, 2459092284363992161) & 0) + (buf_set_u64(p, 1640, 2315524618854031140) & 0) + (buf_set_u64(p, 1648, 8241419605506533412) & 0) + (buf_set_u64(p, 1656, 2965955843865996645) & 0);
/// Writes embedded gs-xray payload chunk 26 at arena offsets 1664..1728.
effect(mmap) fn init_w_26(p:int) -> int = (buf_set_u64(p, 1664, 2314885530818453514) & 0) + (buf_set_u64(p, 1672, 2314885530454156832) & 0) + (buf_set_u64(p, 1680, 2308769283970441248) & 0) + (buf_set_u64(p, 1688, 2314885437889454112) & 0) + (buf_set_u64(p, 1696, 4710575292350547488) & 0) + (buf_set_u64(p, 1704, 6856770278497272917) & 0) + (buf_set_u64(p, 1712, 2338326291057238391) & 0) + (buf_set_u64(p, 1720, 2475099992260682786) & 0);
/// Writes embedded gs-xray payload chunk 27 at arena offsets 1728..1792.
effect(mmap) fn init_w_27(p:int) -> int = (buf_set_u64(p, 1728, 6864413959447917344) & 0) + (buf_set_u64(p, 1736, 8030798033695034433) & 0) + (buf_set_u64(p, 1744, 7810684450725524594) & 0) + (buf_set_u64(p, 1752, 5053074104258291059) & 0) + (buf_set_u64(p, 1760, 4923913645274254409) & 0) + (buf_set_u64(p, 1768, 6074868968864961609) & 0) + (buf_set_u64(p, 1776, 7594793143587985746) & 0) + (buf_set_u64(p, 1784, 6870594528452026378) & 0);
/// Writes embedded gs-xray payload chunk 28 at arena offsets 1792..1856.
effect(mmap) fn init_w_28(p:int) -> int = (buf_set_u64(p, 1792, 5495903735886665025) & 0) + (buf_set_u64(p, 1800, 5283359337226583366) & 0) + (buf_set_u64(p, 1808, 8083770330786518096) & 0) + (buf_set_u64(p, 1816, 7435288396792427125) & 0) + (buf_set_u64(p, 1824, 7016460203905802099) & 0) + (buf_set_u64(p, 1832, 7380385139549365365) & 0) + (buf_set_u64(p, 1840, 8659613234256415266) & 0) + (buf_set_u64(p, 1848, 6870594528452289056) & 0);
/// Writes embedded gs-xray payload chunk 29 at arena offsets 1856..1920.
effect(mmap) fn init_w_29(p:int) -> int = (buf_set_u64(p, 1856, 5495903735886665025) & 0) + (buf_set_u64(p, 1864, 2340882384769000006) & 0) + (buf_set_u64(p, 1872, 2459087890679144571) & 0) + (buf_set_u64(p, 1880, 6870594528456168263) & 0) + (buf_set_u64(p, 1888, 7863349074581410373) & 0) + (buf_set_u64(p, 1896, 2603194308533384041) & 0) + (buf_set_u64(p, 1904, 4923913645374657112) & 0) + (buf_set_u64(p, 1912, 2315490451817190473) & 0);
/// Writes embedded gs-xray payload chunk 30 at arena offsets 1920..1984.
effect(mmap) fn init_w_30(p:int) -> int = (buf_set_u64(p, 1920, 7599935560294213182) & 0) + (buf_set_u64(p, 1928, 2308795336366301300) & 0) + (buf_set_u64(p, 1936, 7379534349343874848) & 0) + (buf_set_u64(p, 1944, 2308749320320728435) & 0) + (buf_set_u64(p, 1952, 2813104061589899552) & 0) + (buf_set_u64(p, 1960, 3251726910033502218) & 0) + (buf_set_u64(p, 1968, 7526394737501145702) & 0) + (buf_set_u64(p, 1976, 7738140083771698277) & 0);
/// Writes embedded gs-xray payload chunk 31 at arena offsets 1984..2048.
effect(mmap) fn init_w_31(p:int) -> int = (buf_set_u64(p, 1984, 7308324466003108896) & 0) + (buf_set_u64(p, 1992, 735837368774513469) & 0) + (buf_set_u64(p, 2000, 3255293789949075488) & 0) + (buf_set_u64(p, 2008, 6868910050619302944) & 0) + (buf_set_u64(p, 2016, 2314861565591180609) & 0) + (buf_set_u64(p, 2024, 2308770094394926451) & 0) + (buf_set_u64(p, 2032, 8025172906806233376) & 0) + (buf_set_u64(p, 2040, 2308784642672518252) & 0);
/// Writes embedded gs-xray payload chunk 32 at arena offsets 2048..2112.
effect(mmap) fn init_w_32(p:int) -> int = (buf_set_u64(p, 2048, 2603679145849808160) & 0) + (buf_set_u64(p, 2056, 4923913645374657112) & 0) + (buf_set_u64(p, 2064, 2315490451817190473) & 0) + (buf_set_u64(p, 2072, 2315499261028607010) & 0) + (buf_set_u64(p, 2080, 750243006644233250) & 0) + (buf_set_u64(p, 2088, 2603679157789416202) & 0) + (buf_set_u64(p, 2096, 6710401211810729541) & 0) + (buf_set_u64(p, 2104, 7162166495600737312) & 0);
/// Writes embedded gs-xray payload chunk 33 at arena offsets 2112..2176.
effect(mmap) fn init_w_33(p:int) -> int = (buf_set_u64(p, 2112, 6367899963105505128) & 0) + (buf_set_u64(p, 2120, 5715721334992486738) & 0) + (buf_set_u64(p, 2128, 7598543892943747666) & 0) + (buf_set_u64(p, 2136, 4207888626788362094) & 0) + (buf_set_u64(p, 2144, 2475099992260682784) & 0) + (buf_set_u64(p, 2152, 8675375695815654944) & 0) + (buf_set_u64(p, 2160, 755795751067481193) & 0) + (buf_set_u64(p, 2168, 4705522022624679946) & 0);
/// Writes embedded gs-xray payload chunk 34 at arena offsets 2176..2240.
effect(mmap) fn init_w_34(p:int) -> int = (buf_set_u64(p, 2176, 2603710906710187856) & 0) + (buf_set_u64(p, 2184, 4926749221170856787) & 0) + (buf_set_u64(p, 2192, 3271146553073422921) & 0) + (buf_set_u64(p, 2200, 8248447666786104167) & 0) + (buf_set_u64(p, 2208, 7290888410508523873) & 0) + (buf_set_u64(p, 2216, 8659613233887471212) & 0) + (buf_set_u64(p, 2224, 6870594528452289056) & 0) + (buf_set_u64(p, 2232, 2469745306494845261) & 0);
/// Writes embedded gs-xray payload chunk 35 at arena offsets 2240..2304.
effect(mmap) fn init_w_35(p:int) -> int = (buf_set_u64(p, 2240, 2340500150379633952) & 0) + (buf_set_u64(p, 2248, 6000802551197885285) & 0) + (buf_set_u64(p, 2256, 5928249321455769695) & 0) + (buf_set_u64(p, 2264, 8316298172101185362) & 0) + (buf_set_u64(p, 2272, 5933532230653471091) & 0) + (buf_set_u64(p, 2280, 4998802352805730625) & 0) + (buf_set_u64(p, 2288, 4265513845342225996) & 0) + (buf_set_u64(p, 2296, 4265226006454363424) & 0);
/// Writes embedded gs-xray payload chunk 36 at arena offsets 2304..2368.
effect(mmap) fn init_w_36(p:int) -> int = (buf_set_u64(p, 2304, 4993446652012035360) & 0) + (buf_set_u64(p, 2312, 2334668949081439571) & 0) + (buf_set_u64(p, 2320, 5990950927160123483) & 0) + (buf_set_u64(p, 2328, 5279449478913937987) & 0) + (buf_set_u64(p, 2336, 7599087893606772562) & 0) + (buf_set_u64(p, 2344, 6710401276786402412) & 0) + (buf_set_u64(p, 2352, 2308779140803993659) & 0) + (buf_set_u64(p, 2360, 2892504288716997664) & 0);
/// Writes embedded gs-xray payload chunk 37 at arena offsets 2368..2432.
effect(mmap) fn init_w_37(p:int) -> int = (buf_set_u64(p, 2368, 6075436514988467234) & 0) + (buf_set_u64(p, 2376, 3275074806970139743) & 0) + (buf_set_u64(p, 2384, 7526410411116688738) & 0) + (buf_set_u64(p, 2392, 8391166444056682530) & 0) + (buf_set_u64(p, 2400, 2603679214752588845) & 0) + (buf_set_u64(p, 2408, 3611924668179828293) & 0) + (buf_set_u64(p, 2416, 8461752935429451582) & 0) + (buf_set_u64(p, 2424, 8247252536652754028) & 0);
/// Writes embedded gs-xray payload chunk 38 at arena offsets 2432..2496.
effect(mmap) fn init_w_38(p:int) -> int = (buf_set_u64(p, 2432, 7379464786404795765) & 0) + (buf_set_u64(p, 2440, 2603679192149154592) & 0) + (buf_set_u64(p, 2448, 4277610552870585668) & 0) + (buf_set_u64(p, 2456, 2314861677732459552) & 0) + (buf_set_u64(p, 2464, 4418951853329752096) & 0) + (buf_set_u64(p, 2472, 2596979739357094946) & 0) + (buf_set_u64(p, 2480, 2308695526009491013) & 0) + (buf_set_u64(p, 2488, 2314861639312893216) & 0);
/// Writes embedded gs-xray payload chunk 39 at arena offsets 2496..2560.
effect(mmap) fn init_w_39(p:int) -> int = (buf_set_u64(p, 2496, 4418951853329752096) & 0) + (buf_set_u64(p, 2504, 2475099992260682786) & 0) + (buf_set_u64(p, 2512, 7810660576545218570) & 0) + (buf_set_u64(p, 2520, 5497001923972851059) & 0) + (buf_set_u64(p, 2528, 6074868968864961349) & 0) + (buf_set_u64(p, 2536, 723506577123989842) & 0) + (buf_set_u64(p, 2544, 4707427239985038932) & 0) + (buf_set_u64(p, 2552, 2471990620722644818) & 0);
/// Writes embedded gs-xray payload chunk 40 at arena offsets 2560..2624.
effect(mmap) fn init_w_40(p:int) -> int = (buf_set_u64(p, 2560, 2603679192149154570) & 0) + (buf_set_u64(p, 2568, 8944251252553696852) & 0) + (buf_set_u64(p, 2576, 3252229287311581308) & 0) + (buf_set_u64(p, 2584, 6873738156865882658) & 0) + (buf_set_u64(p, 2592, 6000563973516387945) & 0) + (buf_set_u64(p, 2600, 2813104061589899530) & 0) + (buf_set_u64(p, 2608, 749336005418775306) & 0) + (buf_set_u64(p, 2616, 7164220290039488547) & 0);
/// Writes embedded gs-xray payload chunk 41 at arena offsets 2624..2688.
effect(mmap) fn init_w_41(p:int) -> int = (buf_set_u64(p, 2624, 8316288277319738728) & 0) + (buf_set_u64(p, 2632, 3621830048495723105) & 0) + (buf_set_u64(p, 2640, 2338605651279099952) & 0) + (buf_set_u64(p, 2648, 4993446652449664301) & 0) + (buf_set_u64(p, 2656, 7362013700157540947) & 0) + (buf_set_u64(p, 2664, 8025172906806233354) & 0) + (buf_set_u64(p, 2672, 7280758631289545836) & 0) + (buf_set_u64(p, 2680, 5933532238051501432) & 0);
/// Writes embedded gs-xray payload chunk 42 at arena offsets 2688..2740.
effect(mmap) fn init_w_42(p:int) -> int = (buf_set_u64(p, 2688, 4998802352805730625) & 0) + (buf_set_u64(p, 2696, 5714263231189632588) & 0) + (buf_set_u64(p, 2704, 6001649182411212100) & 0) + (buf_set_u64(p, 2712, 5639953837338021455) & 0) + (buf_set_u64(p, 2720, 6063008519758107220) & 0) + (buf_set_u64(p, 2728, 2468012324785638982) & 0) + (buf_set_u64(p, 2732, 43524301858) & 0);
/// Runs payload chunk initializers init_w_0 through init_w_15 into the arena buffer.
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
/// Runs payload chunk initializers init_w_16 through init_w_31 into the arena buffer.
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
/// Runs payload chunk initializers init_w_32 through init_w_42 into the arena buffer.
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p);
/// Invokes payload initializer groups init_g_0 through init_g_2 to populate the arena.
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p);
/// Initializes the embedded gs-xray script payload pool in the arena.
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
/// Run xray inspection CLI.
effect(openat, read, write, close, mmap, proc, exit_group)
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
  let ncopied = iterate(copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
