import "std/slice.gs"







/// Ssst cpy step (acc, i, st) -> int.
fn ssst_cpy_step(acc:int, i:int, st:int) -> int =
  let src = bslice_get_u64_le(st, 0) in
  let dst = bslice_get_u64_le(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

/// Ssst mem cpy (dst, src, n, tmp) -> int.
fn ssst_mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = bslice_put_u64_le(tmp, 0, src) + bslice_put_u64_le(tmp, 8, dst) in
  iterate(ssst_cpy_step, n + u * 0, 0, tmp);

/// Ssst eq step (acc, i, st) -> int.
fn ssst_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u64_le(st, 0) in
  let b = bslice_get_u64_le(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

/// Ssst mem eq (a, b, n, tmp) -> int.
fn ssst_mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = bslice_put_u64_le(tmp, 0, a) + bslice_put_u64_le(tmp, 8, b) in
  iterate(ssst_eq_step, n + u * 0, 1, tmp);

/// W22 gs test gs symbol store 0ca9ec find sub (hay, hlen, ndl, nlen, st) -> int.

/// Ssst fmt digits step (acc, i, st) -> int.

/// Ssst rev digits step (acc, i, st) -> int.

effect(fs_rw, mmap) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = bslice_put_u64_le(st, 16, sz) in
  let cnt = iterate(bslice_fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = bslice_put_u64_le(st, 24, cnt) in
  let u2 = iterate(bslice_rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;


/// Ssst read all fd (fd, dst, cap, st) -> int.

/// W22 gs test gs symbol store 0ca9ec read file (path, dst, cap, st) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = bslice_read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

/// Ssst fail msg (msg, rc) -> int.

/// Ssst has tok (ctx, tok, tlen) -> int.
fn ssst_has_tok(ctx:int, tok:int, tlen:int) -> int =
  bslice_find_sub(bslice_get_u64_le(ctx, 48), bslice_get_u64_le(ctx, 96), tok, tlen, bslice_get_u64_le(ctx, 8) + 64);

/// Ssst run sh (ctx, cmd) -> int.
fn ssst_run_sh(ctx:int, cmd:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let ui = bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) in
  let ua = bslice_put_u64_le(argv, 0, pool + 0) + bslice_put_u64_le(argv, 8, pool + 8) + bslice_put_u64_le(argv, 16, cmd) + bslice_put_u64_le(argv, 24, 0) in
  bslice_run_ctx_full(ctx + (ui + ua) * 0);

/// W22 gs test gs symbol store 0ca9ec file exists (path) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let c = sys_close(fd) in
  1 + c * 0;
/// Ssst set b (p, off, v) -> int.
fn ssst_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Ssst init c 0 (p) -> int.
fn ssst_init_c_0(p:int) -> int = (buf_set_u64(p, 0, 29400045130965551) & 0) + (buf_set_u64(p, 8, 4415872074128581421) & 0) + (buf_set_u64(p, 16, 7165064483209180463) & 0) + (buf_set_u64(p, 24, 4210418573198191713) & 0);
/// Ssst init c 1 (p) -> int.
fn ssst_init_c_1(p:int) -> int = (buf_set_u64(p, 32, 7165064483209180463) & 0) + (buf_set_u64(p, 40, 3403153867329727585) & 0) + (buf_set_u64(p, 48, 7955998463583482741) & 0) + (buf_set_u64(p, 56, 7593684090309914426) & 0);
/// Ssst init c 2 (p) -> int.
fn ssst_init_c_2(p:int) -> int = (buf_set_u64(p, 64, 4210418573198178926) & 0) + (buf_set_u64(p, 72, 8387236326737011247) & 0) + (buf_set_u64(p, 80, 4418629624148602144) & 0) + (buf_set_u64(p, 88, 8030604434708001583) & 0);
/// Ssst init c 3 (p) -> int.
fn ssst_init_c_3(p:int) -> int = (buf_set_u64(p, 96, 8315667409883325802) & 0) + (buf_set_u64(p, 104, 5125161682610381613) & 0) + (buf_set_u64(p, 112, 7166123461916638547) & 0) + (buf_set_u64(p, 120, 8315667409884178802) & 0);
/// Ssst init c 4 (p) -> int.
fn ssst_init_c_4(p:int) -> int = (buf_set_u64(p, 128, 2603710898252036898) & 0) + (buf_set_u64(p, 136, 3419195767971393362) & 0) + (buf_set_u64(p, 144, 8026097854318474087) & 0) + (buf_set_u64(p, 152, 2478512992957967724) & 0);
/// Ssst init c 5 (p) -> int.
fn ssst_init_c_5(p:int) -> int = (buf_set_u64(p, 160, 2467204390688333883) & 0) + (buf_set_u64(p, 168, 8313490324161057828) & 0) + (buf_set_u64(p, 176, 8391155450051194233) & 0) + (buf_set_u64(p, 184, 7310027617768665711) & 0);
/// Ssst init c 6 (p) -> int.
fn ssst_init_c_6(p:int) -> int = (buf_set_u64(p, 192, 5989852523336066350) & 0) + (buf_set_u64(p, 200, 7435236637986143572) & 0) + (buf_set_u64(p, 208, 7813572100839648627) & 0) + (buf_set_u64(p, 216, 8299682705460982573) & 0);
/// Ssst init c 7 (p) -> int.
fn ssst_init_c_7(p:int) -> int = (buf_set_u64(p, 224, 5788912558819451496) & 0) + (buf_set_u64(p, 232, 8097805634828909902) & 0) + (buf_set_u64(p, 240, 3271146553073431408) & 0) + (buf_set_u64(p, 248, 7957990805458613095) & 0);
/// Ssst init c 8 (p) -> int.
fn ssst_init_c_8(p:int) -> int = (buf_set_u64(p, 256, 8315666288712183087) & 0) + (buf_set_u64(p, 264, 4991200346704460578) & 0) + (buf_set_u64(p, 272, 8097805634828909906) & 0) + (buf_set_u64(p, 280, 3271146553073431408) & 0);
/// Ssst init c 9 (p) -> int.
fn ssst_init_c_9(p:int) -> int = (buf_set_u64(p, 288, 7306085877521806183) & 0) + (buf_set_u64(p, 296, 7435001433720434546) & 0) + (buf_set_u64(p, 304, 5494749243694064243) & 0) + (buf_set_u64(p, 312, 8242558390096896573) & 0);
/// Ssst init c 10 (p) -> int.
fn ssst_init_c_10(p:int) -> int = (buf_set_u64(p, 320, 8247621641701716073) & 0) + (buf_set_u64(p, 328, 6877954509422144869) & 0) + (buf_set_u64(p, 336, 6874027268401554802) & 0) + (buf_set_u64(p, 344, 7380385139414623603) & 0);
/// Ssst init c 11 (p) -> int.
fn ssst_init_c_11(p:int) -> int = (buf_set_u64(p, 352, 2467223065036077858) & 0) + (buf_set_u64(p, 360, 7522819410548970020) & 0) + (buf_set_u64(p, 368, 7310034269835129711) & 0) + (buf_set_u64(p, 376, 3417785037644588845) & 0);
/// Ssst init c 12 (p) -> int.
fn ssst_init_c_12(p:int) -> int = (buf_set_u64(p, 384, 7304687337137468263) & 0) + (buf_set_u64(p, 392, 2478787826739799416) & 0) + (buf_set_u64(p, 400, 3251726969933668411) & 0) + (buf_set_u64(p, 408, 4995142086494920824) & 0);
/// Ssst init c 13 (p) -> int.
fn ssst_init_c_13(p:int) -> int = (buf_set_u64(p, 416, 2338620986089290530) & 0) + (buf_set_u64(p, 424, 7306071583836611618) & 0) + (buf_set_u64(p, 432, 2603176706745329260) & 0) + (buf_set_u64(p, 440, 7431075863205138243) & 0);
/// Ssst init c 14 (p) -> int.
fn ssst_init_c_14(p:int) -> int = (buf_set_u64(p, 448, 5269320609492395378) & 0) + (buf_set_u64(p, 456, 8970080087164933198) & 0) + (buf_set_u64(p, 464, 2315458674160727072) & 0) + (buf_set_u64(p, 472, 8315179968790274109) & 0);
/// Ssst init c 15 (p) -> int.
fn ssst_init_c_15(p:int) -> int = (buf_set_u64(p, 480, 7018141111057260660) & 0) + (buf_set_u64(p, 488, 6292422721547298148) & 0) + (buf_set_u64(p, 496, 8944225079777240096) & 0) + (buf_set_u64(p, 504, 7146403850817267488) & 0);
/// Ssst init c 16 (p) -> int.
fn ssst_init_c_16(p:int) -> int = (buf_set_u64(p, 512, 4848491416723735584) & 0) + (buf_set_u64(p, 520, 7310875413192670240) & 0) + (buf_set_u64(p, 528, 2322502947862225449) & 0) + (buf_set_u64(p, 536, 2892474383466718580) & 0);
/// Ssst init c 17 (p) -> int.
fn ssst_init_c_17(p:int) -> int = (buf_set_u64(p, 544, 2334672639569782130) & 0) + (buf_set_u64(p, 552, 5931033056710714413) & 0) + (buf_set_u64(p, 560, 8099005292147908677) & 0) + (buf_set_u64(p, 568, 4919414369825271072) & 0);
/// Ssst init c 18 (p) -> int.
fn ssst_init_c_18(p:int) -> int = (buf_set_u64(p, 576, 8247252536652743749) & 0) + (buf_set_u64(p, 584, 3467838921296668021) & 0) + (buf_set_u64(p, 592, 8101259050950795323) & 0) + (buf_set_u64(p, 600, 8317437622413911855) & 0);
/// Ssst init c 19 (p) -> int.
fn ssst_init_c_19(p:int) -> int = (buf_set_u64(p, 608, 4265861219165040500) & 0) + (buf_set_u64(p, 616, 2334678994981319200) & 0) + (buf_set_u64(p, 624, 7740878772871046178) & 0) + (buf_set_u64(p, 632, 2459088735664499044) & 0);
/// Ssst init c 20 (p) -> int.
fn ssst_init_c_20(p:int) -> int = (buf_set_u64(p, 640, 2482162224868579108) & 0) + (buf_set_u64(p, 648, 2892474507464876091) & 0) + (buf_set_u64(p, 656, 8462580506604020770) & 0) + (buf_set_u64(p, 664, 6434839171574624869) & 0);
/// Ssst init c 21 (p) -> int.
fn ssst_init_c_21(p:int) -> int = (buf_set_u64(p, 672, 8103784564281725014) & 0) + (buf_set_u64(p, 680, 8097250244275101550) & 0) + (buf_set_u64(p, 688, 8391100202562052969) & 0) + (buf_set_u64(p, 696, 7142774026919965793) & 0);
/// Ssst init c 22 (p) -> int.
fn ssst_init_c_22(p:int) -> int = (buf_set_u64(p, 704, 6003619507252589409) & 0) + (buf_set_u64(p, 712, 6000802551181156386) & 0) + (buf_set_u64(p, 720, 5781875706498994527) & 0) + (buf_set_u64(p, 728, 8296239789629461313) & 0);
/// Ssst init c 23 (p) -> int.
fn ssst_init_c_23(p:int) -> int = (buf_set_u64(p, 736, 8097317543106672225) & 0) + (buf_set_u64(p, 744, 4260450508432307299) & 0) + (buf_set_u64(p, 752, 7599935559991697467) & 0) + (buf_set_u64(p, 760, 8315087725777789044) & 0);
/// Ssst init c 24 (p) -> int.
fn ssst_init_c_24(p:int) -> int = (buf_set_u64(p, 768, 2467205485115958113) & 0) + (buf_set_u64(p, 776, 2315504723435857956) & 0) + (buf_set_u64(p, 784, 2603679240555951473) & 0) + (buf_set_u64(p, 792, 7863322669139515725) & 0);
/// Ssst init c 25 (p) -> int.
fn ssst_init_c_25(p:int) -> int = (buf_set_u64(p, 800, 3905240410383872118) & 0) + (buf_set_u64(p, 808, 8102936034388308575) & 0) + (buf_set_u64(p, 816, 7310293698522849833) & 0) + (buf_set_u64(p, 824, 7575092258641551904) & 0);
/// Ssst init c 26 (p) -> int.
fn ssst_init_c_26(p:int) -> int = (buf_set_u64(p, 832, 4908975473316995182) & 0) + (buf_set_u64(p, 840, 5640557680735244357) & 0) + (buf_set_u64(p, 848, 3036080656000308289) & 0) + (buf_set_u64(p, 856, 7957990752631285282) & 0);
/// Ssst init c 27 (p) -> int.
fn ssst_init_c_27(p:int) -> int = (buf_set_u64(p, 864, 7886470583854265951) & 0) + (buf_set_u64(p, 872, 3396323395186026591) & 0) + (buf_set_u64(p, 880, 6072338091187904559) & 0) + (buf_set_u64(p, 888, 3036081811061232479) & 0);
/// Ssst init c 28 (p) -> int.
fn ssst_init_c_28(p:int) -> int = (buf_set_u64(p, 896, 7957990752631285282) & 0) + (buf_set_u64(p, 904, 7886470583854265951) & 0) + (buf_set_u64(p, 912, 3036033562238870623) & 0) + (buf_set_u64(p, 920, 5139241954356178722) & 0);
/// Ssst init c 29 (p) -> int.
fn ssst_init_c_29(p:int) -> int = (buf_set_u64(p, 928, 3036064201763148869) & 0) + (buf_set_u64(p, 936, 2317429801179881513) & 0) + (buf_set_u64(p, 944, 4268061286348716133) & 0) + (buf_set_u64(p, 952, 5845737614349657376) & 0);
/// Ssst init c 30 (p) -> int.
fn ssst_init_c_30(p:int) -> int = (buf_set_u64(p, 960, 5126259831654726996) & 0) + (buf_set_u64(p, 968, 8751168581017805395) & 0) + (buf_set_u64(p, 976, 4991200346704716320) & 0) + (buf_set_u64(p, 984, 3779187986791408210) & 0);
/// Ssst init c 31 (p) -> int.
fn ssst_init_c_31(p:int) -> int = (buf_set_u64(p, 992, 3251655471678977119) & 0) + (buf_set_u64(p, 1000, 2461625615023108909) & 0) + (buf_set_u64(p, 1008, 2459076942773821499) & 0) + (buf_set_u64(p, 1016, 2336920843387687204) & 0);
/// Ssst init c 32 (p) -> int.
fn ssst_init_c_32(p:int) -> int = (buf_set_u64(p, 1024, 5928238292483131170) & 0) + (buf_set_u64(p, 1032, 2459057013587459417) & 0) + (buf_set_u64(p, 1040, 7453010390506742314) & 0) + (buf_set_u64(p, 1048, 3036056668894945139) & 0);
/// Ssst init c 33 (p) -> int.
fn ssst_init_c_33(p:int) -> int = (buf_set_u64(p, 1056, 2317429801179881513) & 0) + (buf_set_u64(p, 1064, 4268062385860343909) & 0) + (buf_set_u64(p, 1072, 7142774307032360224) & 0) + (buf_set_u64(p, 1080, 5788912558884921456) & 0);
/// Ssst init c 34 (p) -> int.
fn ssst_init_c_34(p:int) -> int = (buf_set_u64(p, 1088, 7867602886742516302) & 0) + (buf_set_u64(p, 1096, 3482162375240673070) & 0) + (buf_set_u64(p, 1104, 6218984157039829565) & 0) + (buf_set_u64(p, 1112, 3251682774181159968) & 0);
/// Ssst init c 35 (p) -> int.
fn ssst_init_c_35(p:int) -> int = (buf_set_u64(p, 1120, 2321101148454941485) & 0) + (buf_set_u64(p, 1128, 2986844426974746404) & 0) + (buf_set_u64(p, 1136, 2473398840873466658) & 0) + (buf_set_u64(p, 1144, 2459098928779718944) & 0);
/// Ssst init c 36 (p) -> int.
fn ssst_init_c_36(p:int) -> int = (buf_set_u64(p, 1152, 2482441268709250852) & 0) + (buf_set_u64(p, 1160, 3708256271124032800) & 0) + (buf_set_u64(p, 1168, 8317692706006447666) & 0) + (buf_set_u64(p, 1176, 8227281711691624304) & 0);
/// Ssst init c 37 (p) -> int.
fn ssst_init_c_37(p:int) -> int = (buf_set_u64(p, 1184, 6279181302337927009) & 0) + (buf_set_u64(p, 1192, 2322487911887303215) & 0) + (buf_set_u64(p, 1200, 2461256925834728004) & 0) + (buf_set_u64(p, 1208, 8386107264457721636) & 0);
/// Ssst init c 38 (p) -> int.
fn ssst_init_c_38(p:int) -> int = (buf_set_u64(p, 1216, 7867602886742534243) & 0) + (buf_set_u64(p, 1224, 8103784564284155694) & 0) + (buf_set_u64(p, 1232, 8385480620426813294) & 0) + (buf_set_u64(p, 1240, 8390891584508289394) & 0);
/// Ssst init c 39 (p) -> int.
fn ssst_init_c_39(p:int) -> int = (buf_set_u64(p, 1248, 7435005582486282784) & 0) + (buf_set_u64(p, 1256, 8751167171127681651) & 0) + (buf_set_u64(p, 1264, 2322487594181816877) & 0) + (buf_set_u64(p, 1272, 4910087016277041507) & 0);
/// Ssst init c 40 (p) -> int.
fn ssst_init_c_40(p:int) -> int = (buf_set_u64(p, 1280, 2459086794334034258) & 0) + (buf_set_u64(p, 1288, 5207098233668457287) & 0) + (buf_set_u64(p, 1296, 5644508277452719165) & 0) + (buf_set_u64(p, 1304, 2322515042155242016) & 0);
/// Ssst init c 41 (p) -> int.
fn ssst_init_c_41(p:int) -> int = (buf_set_u64(p, 1312, 2338610072325728554) & 0) + (buf_set_u64(p, 1320, 7161131760665443125) & 0) + (buf_set_u64(p, 1328, 2315504723435855931) & 0) + (buf_set_u64(p, 1336, 2603679167290827120) & 0);
/// Ssst init c 42 (p) -> int.
fn ssst_init_c_42(p:int) -> int = (buf_set_u64(p, 1344, 2315540045419589463) & 0) + (buf_set_u64(p, 1352, 3617365077955475053) & 0) + (buf_set_u64(p, 1360, 8102941519380766518) & 0) + (buf_set_u64(p, 1368, 3411234971748430447) & 0);
/// Ssst init c 43 (p) -> int.
fn ssst_init_c_43(p:int) -> int = (buf_set_u64(p, 1376, 3404193700675792498) & 0) + (buf_set_u64(p, 1384, 7812748569684108644) & 0) + (buf_set_u64(p, 1392, 2459093435516461115) & 0) + (buf_set_u64(p, 1400, 2603175478787581988) & 0);
/// Ssst init c 44 (p) -> int.
fn ssst_init_c_44(p:int) -> int = (buf_set_u64(p, 1408, 8299339305055241555) & 0) + (buf_set_u64(p, 1416, 6279179197654131048) & 0) + (buf_set_u64(p, 1424, 2315458734050929967) & 0) + (buf_set_u64(p, 1432, 4261021331092545597) & 0);
/// Ssst init c 45 (p) -> int.
fn ssst_init_c_45(p:int) -> int = (buf_set_u64(p, 1440, 3419119562181145376) & 0) + (buf_set_u64(p, 1448, 3400276208321048626) & 0) + (buf_set_u64(p, 1456, 8227890856932157287) & 0) + (buf_set_u64(p, 1464, 2459033704282154798) & 0);
/// Ssst init c 46 (p) -> int.
fn ssst_init_c_46(p:int) -> int = (buf_set_u64(p, 1472, 8315666284564928292) & 0) + (buf_set_u64(p, 1480, 2473398840873466658) & 0) + (buf_set_u64(p, 1488, 2459080172907884576) & 0) + (buf_set_u64(p, 1496, 2482441268709250852) & 0);
/// Ssst init c 47 (p) -> int.
fn ssst_init_c_47(p:int) -> int = (buf_set_u64(p, 1504, 3708256271124032800) & 0) + (buf_set_u64(p, 1512, 8317692706006447666) & 0) + (buf_set_u64(p, 1520, 3251648548377358192) & 0) + (buf_set_u64(p, 1528, 2337497310694564397) & 0);
/// Ssst init c 48 (p) -> int.
fn ssst_init_c_48(p:int) -> int = (buf_set_u64(p, 1536, 7886417948794036284) & 0) + (buf_set_u64(p, 1544, 7219057035436058414) & 0) + (buf_set_u64(p, 1552, 4281916597338076773) & 0) + (buf_set_u64(p, 1560, 7362576650344952864) & 0);
/// Ssst init c 49 (p) -> int.
fn ssst_init_c_49(p:int) -> int = (buf_set_u64(p, 1568, 7435000084928143904) & 0) + (buf_set_u64(p, 1576, 2322487877430292083) & 0) + (buf_set_u64(p, 1584, 2892474383466718580) & 0) + (buf_set_u64(p, 1592, 4995376132989535524) & 0);
/// Ssst init c 50 (p) -> int.
fn ssst_init_c_50(p:int) -> int = (buf_set_u64(p, 1600, 7018986657124731969) & 0) + (buf_set_u64(p, 1608, 7867602886710408498) & 0) + (buf_set_u64(p, 1616, 4404837241641461550) & 0) + (buf_set_u64(p, 1624, 2322487623788274208) & 0);
/// Ssst init c 51 (p) -> int.
fn ssst_init_c_51(p:int) -> int = (buf_set_u64(p, 1632, 7021147150868751394) & 0) + (buf_set_u64(p, 1640, 3411234971747640180) & 0) + (buf_set_u64(p, 1648, 8533512201274076781) & 0) + (buf_set_u64(p, 1656, 6860726278956215920) & 0);
/// Ssst init c 52 (p) -> int.
fn ssst_init_c_52(p:int) -> int = (buf_set_u64(p, 1664, 8245933083814097524) & 0) + (buf_set_u64(p, 1672, 3346789524404576372) & 0) + (buf_set_u64(p, 1680, 7306016439375393639) & 0) + (buf_set_u64(p, 1688, 2322569245922045814) & 0);
/// Ssst init c 53 (p) -> int.
fn ssst_init_c_53(p:int) -> int = (buf_set_u64(p, 1696, 2892474383466718580) & 0) + (buf_set_u64(p, 1704, 4995376132989535524) & 0) + (buf_set_u64(p, 1712, 7018986657124731969) & 0) + (buf_set_u64(p, 1720, 7867602886710408498) & 0);
/// Ssst init c 54 (p) -> int.
fn ssst_init_c_54(p:int) -> int = (buf_set_u64(p, 1728, 2323048313889449774) & 0) + (buf_set_u64(p, 1736, 8079522749528351778) & 0) + (buf_set_u64(p, 1744, 7360887740372511090) & 0) + (buf_set_u64(p, 1752, 7809071825113194606) & 0);
/// Ssst init c 55 (p) -> int.
fn ssst_init_c_55(p:int) -> int = (buf_set_u64(p, 1760, 7955954504474976613) & 0) + (buf_set_u64(p, 1768, 7955925668143835508) & 0) + (buf_set_u64(p, 1776, 8655954142172094580) & 0) + (buf_set_u64(p, 1784, 2841309824214379296) & 0);
/// Ssst init c 56 (p) -> int.
fn ssst_init_c_56(p:int) -> int = (buf_set_u64(p, 1792, 8660236421159730720) & 0) + (buf_set_u64(p, 1800, 7310293694483163492) & 0) + (buf_set_u64(p, 1808, 8246126356068525870) & 0) + (buf_set_u64(p, 1816, 7955088811907903081) & 0);
/// Ssst init c 57 (p) -> int.
fn ssst_init_c_57(p:int) -> int = (buf_set_u64(p, 1824, 7021806020614253856) & 0) + (buf_set_u64(p, 1832, 2987133851085056112) & 0) + (buf_set_u64(p, 1840, 2338615504303697184) & 0) + (buf_set_u64(p, 1848, 8314034277225225277) & 0);
/// Ssst init c 58 (p) -> int.
fn ssst_init_c_58(p:int) -> int = (buf_set_u64(p, 1856, 8658282852119240549) & 0) + (buf_set_u64(p, 1864, 7952296128503488553) & 0) + (buf_set_u64(p, 1872, 3411234971744870439) & 0) + (buf_set_u64(p, 1880, 7235434326897812600) & 0);
/// Ssst init c 59 (p) -> int.
fn ssst_init_c_59(p:int) -> int = (buf_set_u64(p, 1888, 8246126356068525870) & 0) + (buf_set_u64(p, 1896, 7955088811907903081) & 0) + (buf_set_u64(p, 1904, 8389754616420463648) & 0) + (buf_set_u64(p, 1912, 8389758855682750834) & 0);
/// Ssst init c 60 (p) -> int.
fn ssst_init_c_60(p:int) -> int = (buf_set_u64(p, 1920, 8389758743040827433) & 0) + (buf_set_u64(p, 1928, 7596763470106475808) & 0) + (buf_set_u64(p, 1936, 8658293847454343012) & 0) + (buf_set_u64(p, 1944, 6645958662666526761) & 0);
/// Ssst init c 61 (p) -> int.
fn ssst_init_c_61(p:int) -> int = (buf_set_u64(p, 1952, 6279181302337906542) & 0) + (buf_set_u64(p, 1960, 8031096203949406255) & 0) + (buf_set_u64(p, 1968, 7142774028160675440) & 0) + (buf_set_u64(p, 1976, 2605372113424839521) & 0);
/// Ssst init c 62 (p) -> int.
fn ssst_init_c_62(p:int) -> int = (buf_set_u64(p, 1984, 2338336212309267539) & 0) + (buf_set_u64(p, 1992, 7863371056341929252) & 0) + (buf_set_u64(p, 2000, 3905240410383872118) & 0) + (buf_set_u64(p, 2008, 8102936034388308575) & 0);
/// Ssst init c 63 (p) -> int.
fn ssst_init_c_63(p:int) -> int = (buf_set_u64(p, 2016, 2985446144486485280) & 0) + (buf_set_u64(p, 2024, 2460982040160968738) & 0) + (buf_set_u64(p, 2032, 3617365077955475053) & 0) + (buf_set_u64(p, 2040, 2479627828911562550) & 0);
/// Ssst init c 64 (p) -> int.
fn ssst_init_c_64(p:int) -> int = (buf_set_u64(p, 2048, 8030592660788423207) & 0) + (buf_set_u64(p, 2056, 8375044267297041503) & 0) + (buf_set_u64(p, 2064, 4260450508518815090) & 0) + (buf_set_u64(p, 2072, 7599935559991697467) & 0);
/// Ssst init c 65 (p) -> int.
fn ssst_init_c_65(p:int) -> int = (buf_set_u64(p, 2080, 8315087725778051188) & 0) + (buf_set_u64(p, 2088, 7310293698522866529) & 0) + (buf_set_u64(p, 2096, 2329578322014773792) & 0) + (buf_set_u64(p, 2104, 6434839164376606052) & 0);
/// Ssst init c 66 (p) -> int.
fn ssst_init_c_66(p:int) -> int = (buf_set_u64(p, 2112, 7957990752629182550) & 0) + (buf_set_u64(p, 2120, 7886470583854265951) & 0) + (buf_set_u64(p, 2128, 7309954817016293471) & 0) + (buf_set_u64(p, 2136, 3255293725759399286) & 0);
/// Ssst init c 67 (p) -> int.
fn ssst_init_c_67(p:int) -> int = (buf_set_u64(p, 2144, 7575092134578975594) & 0) + (buf_set_u64(p, 2152, 8103784572953174126) & 0) + (buf_set_u64(p, 2160, 8241365432350957422) & 0) + (buf_set_u64(p, 2168, 2819939957679087469) & 0);
/// Ssst init c 68 (p) -> int.
fn ssst_init_c_68(p:int) -> int = (buf_set_u64(p, 2176, 6876840936184358698) & 0) + (buf_set_u64(p, 2184, 8247280736992913772) & 0) + (buf_set_u64(p, 2192, 4268040433036649845) & 0) + (buf_set_u64(p, 2200, 8388368156680858144) & 0);
/// Ssst init c 69 (p) -> int.
fn ssst_init_c_69(p:int) -> int = (buf_set_u64(p, 2208, 7022067433107830560) & 0) + (buf_set_u64(p, 2216, 2334398843973548899) & 0) + (buf_set_u64(p, 2224, 7431032101226947618) & 0) + (buf_set_u64(p, 2232, 3411234964366188914) & 0);
/// Ssst init c 70 (p) -> int.
fn ssst_init_c_70(p:int) -> int = (buf_set_u64(p, 2240, 7650820959354053752) & 0) + (buf_set_u64(p, 2248, 7955925547822772083) & 0) + (buf_set_u64(p, 2256, 7308332182696045088) & 0) + (buf_set_u64(p, 2264, 2460982069232804467) & 0);
/// Ssst init c 71 (p) -> int.
fn ssst_init_c_71(p:int) -> int = (buf_set_u64(p, 2272, 2482447045259786611) & 0) + (buf_set_u64(p, 2280, 8243313719554552634) & 0) + (buf_set_u64(p, 2288, 7235434270119062895) & 0) + (buf_set_u64(p, 2296, 3037434339751262047) & 0);
/// Ssst init c 72 (p) -> int.
fn ssst_init_c_72(p:int) -> int = (buf_set_u64(p, 2304, 7071278284498280999) & 0) + (buf_set_u64(p, 2312, 7377289180740940641) & 0) + (buf_set_u64(p, 2320, 2322515042155243298) & 0) + (buf_set_u64(p, 2328, 2338610072325728554) & 0);
/// Ssst init c 73 (p) -> int.
fn ssst_init_c_73(p:int) -> int = (buf_set_u64(p, 2336, 7161131760665443128) & 0) + (buf_set_u64(p, 2344, 2459076942773821499) & 0) + (buf_set_u64(p, 2352, 7955925763270912036) & 0) + (buf_set_u64(p, 2360, 7310575179022492022) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 74 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_74(p:int) -> int = (buf_set_u64(p, 2368, 8244231060231496736) & 0) + (buf_set_u64(p, 2376, 7308321184647569952) & 0) + (buf_set_u64(p, 2384, 8030879302794896993) & 0) + (buf_set_u64(p, 2392, 3035547546637445486) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 75 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_75(p:int) -> int = (buf_set_u64(p, 2400, 7596553832753603111) & 0) + (buf_set_u64(p, 2408, 8026363845707850084) & 0) + (buf_set_u64(p, 2416, 3037452798463864437) & 0) + (buf_set_u64(p, 2424, 7813572100839645735) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 76 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_76(p:int) -> int = (buf_set_u64(p, 2432, 7304680744610314786) & 0) + (buf_set_u64(p, 2440, 2966226333596808302) & 0) + (buf_set_u64(p, 2448, 7286869457991580448) & 0) + (buf_set_u64(p, 2456, 2322515149383297400) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 77 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_77(p:int) -> int = (buf_set_u64(p, 2464, 5999393093053412197) & 0) + (buf_set_u64(p, 2472, 6218984157039829565) & 0) + (buf_set_u64(p, 2480, 3251682774181159968) & 0) + (buf_set_u64(p, 2488, 2321101148454941485) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 78 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_78(p:int) -> int = (buf_set_u64(p, 2496, 3418910947361642276) & 0) + (buf_set_u64(p, 2504, 2986844426844987746) & 0) + (buf_set_u64(p, 2512, 4413888632396462882) & 0) + (buf_set_u64(p, 2520, 8151608041606226978) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 79 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_79(p:int) -> int = (buf_set_u64(p, 2528, 3411234964651533685) & 0) + (buf_set_u64(p, 2536, 8314034343025140856) & 0) + (buf_set_u64(p, 2544, 8314034278617263717) & 0) + (buf_set_u64(p, 2552, 3251711499460960101) & 0);
/// W22 gs test gs symbol store 0ca9ec init c 80 (p) -> int.
fn w22_gs_test_gs_symbol_store_0ca9ec_init_c_80(p:int) -> int = (buf_set_u64(p, 2560, 2321101148454941485) & 0) + (buf_set_u64(p, 2568, 7362576650378354812) & 0) + (buf_set_u64(p, 2576, 7598258805060806961) & 0) + (buf_set_u64(p, 2584, 2336917574885209198) & 0);
/// Initialize c 81 (p) -> int.
fn init_c_81(p:int) -> int = (buf_set_u64(p, 2592, 7018134751306539362) & 0) + (buf_set_u64(p, 2600, 2987133851085056102) & 0) + (buf_set_u64(p, 2608, 2338615504303697184) & 0) + (buf_set_u64(p, 2616, 3107615822264032317) & 0);
/// Initialize c 82 (p) -> int.
fn init_c_82(p:int) -> int = (buf_set_u64(p, 2624, 4476621384553542176) & 0) + (buf_set_u64(p, 2632, 3346856423670948384) & 0) + (buf_set_u64(p, 2640, 8387236463315678055) & 0) + (buf_set_u64(p, 2648, 5990950926140386080) & 0);
/// Initialize c 83 (p) -> int.
fn init_c_83(p:int) -> int = (buf_set_u64(p, 2656, 7521983764480664148) & 0) + (buf_set_u64(p, 2664, 7594327016374280736) & 0) + (buf_set_u64(p, 2672, 7434991581064736626) & 0) + (buf_set_u64(p, 2680, 6874027268346225267) & 0);
/// Initialize c 84 (p) -> int.
fn init_c_84(p:int) -> int = (buf_set_u64(p, 2688, 6279181303013270892) & 0) + (buf_set_u64(p, 2696, 2315540045419932719) & 0) + (buf_set_u64(p, 2704, 8386658464824634669) & 0) + (buf_set_u64(p, 2712, 2321101148454941485) & 0);
/// Initialize c 85 (p) -> int.
fn init_c_85(p:int) -> int = (buf_set_u64(p, 2720, 3472328296227680304) & 0) + (buf_set_u64(p, 2728, 3472328296227680304) & 0) + (buf_set_u64(p, 2736, 3472328296227680304) & 0) + (buf_set_u64(p, 2744, 3472328296227680304) & 0);
/// Initialize c 86 (p) -> int.
fn init_c_86(p:int) -> int = (buf_set_u64(p, 2752, 3472328296227680304) & 0) + (buf_set_u64(p, 2760, 3472328296227680304) & 0) + (buf_set_u64(p, 2768, 3472328296227680304) & 0) + (buf_set_u64(p, 2776, 3472328296227680304) & 0);
/// Initialize c 87 (p) -> int.
fn init_c_87(p:int) -> int = (buf_set_u64(p, 2784, 7939694845922065952) & 0) + (buf_set_u64(p, 2792, 3541586541986737269) & 0) + (buf_set_u64(p, 2800, 4549828805343191099) & 0) + (buf_set_u64(p, 2808, 2315505874487091259) & 0);
/// Initialize c 88 (p) -> int.
fn init_c_88(p:int) -> int = (buf_set_u64(p, 2816, 2603679167290827120) & 0) + (buf_set_u64(p, 2824, 7074999336605069143) & 0) + (buf_set_u64(p, 2832, 2315540045419082593) & 0) + (buf_set_u64(p, 2840, 7018134751306539362) & 0);
/// Initialize c 89 (p) -> int.
fn init_c_89(p:int) -> int = (buf_set_u64(p, 2848, 8245017069123412070) & 0) + (buf_set_u64(p, 2856, 7290532987822892846) & 0) + (buf_set_u64(p, 2864, 7594807799513968760) & 0) + (buf_set_u64(p, 2872, 3833233334082561388) & 0);
/// Initialize c 90 (p) -> int.
fn init_c_90(p:int) -> int = (buf_set_u64(p, 2880, 3544668469065752630) & 0) + (buf_set_u64(p, 2888, 3544668469065756977) & 0) + (buf_set_u64(p, 2896, 3544668469065756977) & 0) + (buf_set_u64(p, 2904, 3544668469065756977) & 0);
/// Initialize c 91 (p) -> int.
fn init_c_91(p:int) -> int = (buf_set_u64(p, 2912, 3544668469065756977) & 0) + (buf_set_u64(p, 2920, 3544668469065756977) & 0) + (buf_set_u64(p, 2928, 3544668469065756977) & 0) + (buf_set_u64(p, 2936, 3544668469065756977) & 0);
/// Initialize c 92 (p) -> int.
fn init_c_92(p:int) -> int = (buf_set_u64(p, 2944, 8531335223191810353) & 0) + (buf_set_u64(p, 2952, 4481680229235256879) & 0) + (buf_set_u64(p, 2960, 4409661005156266278) & 0) + (buf_set_u64(p, 2968, 2338605651648528164) & 0);
/// Initialize c 93 (p) -> int.
fn init_c_93(p:int) -> int = (buf_set_u64(p, 2976, 8391162080152741165) & 0) + (buf_set_u64(p, 2984, 2315467323632525856) & 0) + (buf_set_u64(p, 2992, 8367753198428054829) & 0) + (buf_set_u64(p, 3000, 4850979477623436133) & 0);
/// Initialize c 94 (p) -> int.
fn init_c_94(p:int) -> int = (buf_set_u64(p, 3008, 3684069174551781938) & 0) + (buf_set_u64(p, 3016, 2459093435516461115) & 0) + (buf_set_u64(p, 3024, 2603175478787581988) & 0) + (buf_set_u64(p, 3032, 8299339305055241555) & 0);
/// Initialize c 95 (p) -> int.
fn init_c_95(p:int) -> int = (buf_set_u64(p, 3040, 6279179197654131048) & 0) + (buf_set_u64(p, 3048, 7017223337837623343) & 0) + (buf_set_u64(p, 3056, 2315458734050927987) & 0) + (buf_set_u64(p, 3064, 4261059740985073725) & 0);
/// Initialize c 96 (p) -> int.
fn init_c_96(p:int) -> int = (buf_set_u64(p, 3072, 2605372113909991712) & 0) + (buf_set_u64(p, 3080, 7521983764480676947) & 0) + (buf_set_u64(p, 3088, 8244231060231496736) & 0) + (buf_set_u64(p, 3096, 8315666250225246767) & 0);
/// Initialize c 97 (p) -> int.
fn init_c_97(p:int) -> int = (buf_set_u64(p, 3104, 7308321184647569952) & 0) + (buf_set_u64(p, 3112, 8245017069123298913) & 0) + (buf_set_u64(p, 3120, 8675389929040340782) & 0) + (buf_set_u64(p, 3128, 7018986658320311664) & 0);
/// Initialize c 98 (p) -> int.
fn init_c_98(p:int) -> int = (buf_set_u64(p, 3136, 5211592911840752946) & 0) + (buf_set_u64(p, 3144, 7309474571167277121) & 0) + (buf_set_u64(p, 3152, 3271139904296154211) & 0) + (buf_set_u64(p, 3160, 2603140186726557811) & 0);
/// Initialize c 99 (p) -> int.
fn init_c_99(p:int) -> int = (buf_set_u64(p, 3168, 8533873986665206594) & 0) + (buf_set_u64(p, 3176, 3271148665999813729) & 0) + (buf_set_u64(p, 3184, 8660236421131561316) & 0) + (buf_set_u64(p, 3192, 7142774026919897444) & 0);
/// Initialize c 100 (p) -> int.
fn init_c_100(p:int) -> int = (buf_set_u64(p, 3200, 5785194925325120353) & 0) + (buf_set_u64(p, 3208, 5125705644680749090) & 0) + (buf_set_u64(p, 3216, 4415853463788871507) & 0) + (buf_set_u64(p, 3224, 7575663850105815376) & 0);
/// Initialize c 101 (p) -> int.
fn init_c_101(p:int) -> int = (buf_set_u64(p, 3232, 8386094385093244526) & 0) + (buf_set_u64(p, 3240, 8026097854321747045) & 0) + (buf_set_u64(p, 3248, 2317429809635750764) & 0) + (buf_set_u64(p, 3256, 8675375618371631931) & 0);
/// Initialize c 102 (p) -> int.
fn init_c_102(p:int) -> int = (buf_set_u64(p, 3264, 2322515111008302185) & 0) + (buf_set_u64(p, 3272, 7379464903865758565) & 0) + (buf_set_u64(p, 3280, 8151553066611778080) & 0) + (buf_set_u64(p, 3288, 6279181303333152117) & 0);
/// Initialize c 103 (p) -> int.
fn init_c_103(p:int) -> int = (buf_set_u64(p, 3296, 7935380422474493231) & 0) + (buf_set_u64(p, 3304, 7310594991957831279) & 0) + (buf_set_u64(p, 3312, 8026097854321751150) & 0) + (buf_set_u64(p, 3320, 3404194078734704492) & 0);
/// Initialize c 104 (p) -> int.
fn init_c_104(p:int) -> int = (buf_set_u64(p, 3328, 7812748569684108644) & 0) + (buf_set_u64(p, 3336, 8367753189935428128) & 0) + (buf_set_u64(p, 3344, 8388368156685395304) & 0) + (buf_set_u64(p, 3352, 4281065209410433312) & 0);
/// Initialize c 105 (p) -> int.
fn init_c_105(p:int) -> int = (buf_set_u64(p, 3360, 2334681474402512928) & 0) + (buf_set_u64(p, 3368, 7957990752631285287) & 0) + (buf_set_u64(p, 3376, 8247321503997326943) & 0) + (buf_set_u64(p, 3384, 2915080681769102945) & 0);
/// Initialize c 106 (p) -> int.
fn init_c_106(p:int) -> int = (buf_set_u64(p, 3392, 3251644511006833252) & 0) + (buf_set_u64(p, 3400, 2323048667233722430) & 0) + (buf_set_u64(p, 3408, 2459033704365710436) & 0) + (buf_set_u64(p, 3416, 7434990404257142564) & 0);
/// Initialize c 107 (p) -> int.
fn init_c_107(p:int) -> int = (buf_set_u64(p, 3424, 2459077998242636403) & 0) + (buf_set_u64(p, 3432, 8386107264457721636) & 0) + (buf_set_u64(p, 3440, 7867602886742534243) & 0) + (buf_set_u64(p, 3448, 8103784564284155694) & 0);
/// Initialize c 108 (p) -> int.
fn init_c_108(p:int) -> int = (buf_set_u64(p, 3456, 8385480620426813294) & 0) + (buf_set_u64(p, 3464, 8390891584508289394) & 0) + (buf_set_u64(p, 3472, 7233170431998698016) & 0) + (buf_set_u64(p, 3480, 7219057035436058414) & 0);
/// Initialize c 109 (p) -> int.
fn init_c_109(p:int) -> int = (buf_set_u64(p, 3488, 2336361558314022501) & 0) + (buf_set_u64(p, 3496, 7526676315842690610) & 0) + (buf_set_u64(p, 3504, 2338610072325746277) & 0) + (buf_set_u64(p, 3512, 2322565920187953713) & 0);
/// Initialize c 110 (p) -> int.
fn init_c_110(p:int) -> int = (buf_set_u64(p, 3520, 2459078037113695602) & 0) + (buf_set_u64(p, 3528, 7598258805060818724) & 0) + (buf_set_u64(p, 3536, 5573577441360114798) & 0) + (buf_set_u64(p, 3544, 5426660827343049811) & 0);
/// Initialize c 111 (p) -> int.
fn init_c_111(p:int) -> int = (buf_set_u64(p, 3552, 5716285418716200999) & 0) + (buf_set_u64(p, 3560, 6000765351948666194) & 0) + (buf_set_u64(p, 3568, 6866950678017299295) & 0) + (buf_set_u64(p, 3576, 5571901915325748307) & 0);
/// Initialize c 112 (p) -> int.
fn init_c_112(p:int) -> int = (buf_set_u64(p, 3584, 6004214541096143695) & 0) + (buf_set_u64(p, 3592, 5709853434811085088) & 0) + (buf_set_u64(p, 3600, 5709846829150249035) & 0) + (buf_set_u64(p, 3608, 4424910197725012043) & 0);
/// Initialize c 113 (p) -> int.
fn init_c_113(p:int) -> int = (buf_set_u64(p, 3616, 7809653445419354959) & 0) + (buf_set_u64(p, 3624, 5426623581958268009) & 0) + (buf_set_u64(p, 3632, 8247327243201638944) & 0) + (buf_set_u64(p, 3640, 4989251063436505193) & 0);
/// Initialize c 114 (p) -> int.
fn init_c_114(p:int) -> int = (buf_set_u64(p, 3648, 8391733466294862168) & 0) + (buf_set_u64(p, 3656, 5426623620529615969) & 0) + (buf_set_u64(p, 3664, 4427167537794474528) & 0) + (buf_set_u64(p, 3672, 8031170915052047183) & 0);
/// Initialize c 115 (p) -> int.
fn init_c_115(p:int) -> int = (buf_set_u64(p, 3680, 4989251063436502386) & 0) + (buf_set_u64(p, 3688, 7450482243686056280) & 0) + (buf_set_u64(p, 3696, 8243128971704611901) & 0) + (buf_set_u64(p, 3704, 3548101355764473711) & 0);
/// Initialize c 116 (p) -> int.
fn init_c_116(p:int) -> int = (buf_set_u64(p, 3712, 5573577682731859978) & 0) + (buf_set_u64(p, 3720, 5931051951328087874) & 0) + (buf_set_u64(p, 3728, 4415017813678448453) & 0) + ssst_set_b(p, 3736, 70) + ssst_set_b(p, 3737, 65) + ssst_set_b(p, 3738, 73) + ssst_set_b(p, 3739, 76) + ssst_set_b(p, 3740, 10) + ssst_set_b(p, 3741, 0);
/// Ssst init g 0 (p) -> int.
fn ssst_init_g_0(p:int) -> int = ssst_init_c_0(p) + ssst_init_c_1(p) + ssst_init_c_2(p) + ssst_init_c_3(p) + ssst_init_c_4(p) + ssst_init_c_5(p) + ssst_init_c_6(p) + ssst_init_c_7(p) + ssst_init_c_8(p) + ssst_init_c_9(p) + ssst_init_c_10(p) + ssst_init_c_11(p) + ssst_init_c_12(p) + ssst_init_c_13(p) + ssst_init_c_14(p) + ssst_init_c_15(p);
/// Ssst init g 1 (p) -> int.
fn ssst_init_g_1(p:int) -> int = ssst_init_c_16(p) + ssst_init_c_17(p) + ssst_init_c_18(p) + ssst_init_c_19(p) + ssst_init_c_20(p) + ssst_init_c_21(p) + ssst_init_c_22(p) + ssst_init_c_23(p) + ssst_init_c_24(p) + ssst_init_c_25(p) + ssst_init_c_26(p) + ssst_init_c_27(p) + ssst_init_c_28(p) + ssst_init_c_29(p) + ssst_init_c_30(p) + ssst_init_c_31(p);
/// Ssst init g 2 (p) -> int.
fn ssst_init_g_2(p:int) -> int = ssst_init_c_32(p) + ssst_init_c_33(p) + ssst_init_c_34(p) + ssst_init_c_35(p) + ssst_init_c_36(p) + ssst_init_c_37(p) + ssst_init_c_38(p) + ssst_init_c_39(p) + ssst_init_c_40(p) + ssst_init_c_41(p) + ssst_init_c_42(p) + ssst_init_c_43(p) + ssst_init_c_44(p) + ssst_init_c_45(p) + ssst_init_c_46(p) + ssst_init_c_47(p);
/// Ssst init g 3 (p) -> int.
fn ssst_init_g_3(p:int) -> int = ssst_init_c_48(p) + ssst_init_c_49(p) + ssst_init_c_50(p) + ssst_init_c_51(p) + ssst_init_c_52(p) + ssst_init_c_53(p) + ssst_init_c_54(p) + ssst_init_c_55(p) + ssst_init_c_56(p) + ssst_init_c_57(p) + ssst_init_c_58(p) + ssst_init_c_59(p) + ssst_init_c_60(p) + ssst_init_c_61(p) + ssst_init_c_62(p) + ssst_init_c_63(p);
/// Ssst init g 4 (p) -> int.
fn ssst_init_g_4(p:int) -> int = ssst_init_c_64(p) + ssst_init_c_65(p) + ssst_init_c_66(p) + ssst_init_c_67(p) + ssst_init_c_68(p) + ssst_init_c_69(p) + ssst_init_c_70(p) + ssst_init_c_71(p) + ssst_init_c_72(p) + ssst_init_c_73(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_74(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_75(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_76(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_77(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_78(p) + w22_gs_test_gs_symbol_store_0ca9ec_init_c_79(p);
/// Ssst init g 5 (p) -> int.
fn ssst_init_g_5(p:int) -> int = w22_gs_test_gs_symbol_store_0ca9ec_init_c_80(p) + init_c_81(p) + init_c_82(p) + init_c_83(p) + init_c_84(p) + init_c_85(p) + init_c_86(p) + init_c_87(p) + init_c_88(p) + init_c_89(p) + init_c_90(p) + init_c_91(p) + init_c_92(p) + init_c_93(p) + init_c_94(p) + init_c_95(p);
/// Ssst init g 6 (p) -> int.
fn ssst_init_g_6(p:int) -> int = init_c_96(p) + init_c_97(p) + init_c_98(p) + init_c_99(p) + init_c_100(p) + init_c_101(p) + init_c_102(p) + init_c_103(p) + init_c_104(p) + init_c_105(p) + init_c_106(p) + init_c_107(p) + init_c_108(p) + init_c_109(p) + init_c_110(p) + init_c_111(p);
/// Ssst init g 7 (p) -> int.
fn ssst_init_g_7(p:int) -> int = init_c_112(p) + init_c_113(p) + init_c_114(p) + init_c_115(p) + init_c_116(p);
/// Ssst init pool (p) -> int.
fn ssst_init_pool(p:int) -> int = ssst_init_g_0(p) + ssst_init_g_1(p) + ssst_init_g_2(p) + ssst_init_g_3(p) + ssst_init_g_4(p) + ssst_init_g_5(p) + ssst_init_g_6(p) + ssst_init_g_7(p);

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entry point for gs_test_gs_symbol_store.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = ssst_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16576 in
  let out_b = mem + 20480 in
  let uc = bslice_put_u64_le(ctx, 0, pool) + bslice_put_u64_le(ctx, 8, st) + bslice_put_u64_le(ctx, 16, pfd) + bslice_put_u64_le(ctx, 24, wstat) + bslice_put_u64_le(ctx, 32, argv) + bslice_put_u64_le(ctx, 40, envp) + bslice_put_u64_le(ctx, 48, out_b) + bslice_put_u64_le(ctx, 56, 65536) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 80, 0) + bslice_put_u64_le(ctx, 88, 0) in
  let ue = bslice_put_u64_le(envp, 0, pool + 11) + bslice_put_u64_le(envp, 8, 0) in
  let rc = ssst_run_sh(ctx + (uc + ue) * 0, pool + 77) in
  let ok = ssst_has_tok(ctx, pool + 3554, 11) in
  rc != 0 || ok < 0 ? bslice_fail_msg(pool + 3714 + (rc + ok) * 0, 1) :
  let w = bslice_emit_cstr(1, pool + 3566 + (rc + ok) * 0) in
  sys_exit(0 + w * 0);
