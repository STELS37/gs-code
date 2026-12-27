import "std/slice.gs"





effect(mmap)
/// Copies n bytes from src to dst using staging scratch buffer tmp.
fn w21_d61411_mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  bslice_copy_n(dst, 0, src, 0, n) + (tmp & 0);
effect(mmap)
/// Returns 1 if n bytes at pointers a and b match using scratch buffer tmp.
fn w21_d61411_mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  bslice_eq_n(a, 0, b, 0, n, tmp);

/// Returns byte offset of first occurrence of needle in haystack, or -1 if absent.

/// Counts one matching needle occurrence inside haystack search state st.
fn w21_d61411_count_sub_step(acc:int, i:int, st:int) -> int =
  let done = bslice_get_u64_le(st, 48) in
  done != 0 ? acc :
  let hay = bslice_get_u64_le(st, 0) in
  let hlen = bslice_get_u64_le(st, 8) in
  let ndl = bslice_get_u64_le(st, 16) in
  let nlen = bslice_get_u64_le(st, 24) in
  let cur = bslice_get_u64_le(st, 56) in
  cur + nlen > hlen ? (let u = bslice_put_u64_le(st, 48, 1) in acc + u * 0) :
  let p = bslice_find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = bslice_put_u64_le(st, 48, 1) in acc + u * 0) :
  let u = bslice_put_u64_le(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

/// Counts occurrences of needle inside haystack using state st.
fn w21_d61411_count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = bslice_put_u64_le(st, 48, 0) + bslice_put_u64_le(st, 56, 0) + bslice_put_u64_le(st, 0, hay) + bslice_put_u64_le(st, 8, hlen) + bslice_put_u64_le(st, 16, ndl) + bslice_put_u64_le(st, 24, nlen) in
  iterate(w21_d61411_count_sub_step, 32 + u0 * 0, 0, st);

/// Extracts one decimal digit while formatting an unsigned 64-bit integer.

/// Reverses one formatted digit byte into canonical left-to-right order.

effect(mmap, fs_rw)
/// Formats and writes unsigned integer sz to file descriptor fd.
fn w23_gs_test_symstore_repl_d61411_emit_u64(fd:int, st:int, sz:int) -> int =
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

effect(mmap, fs_rw)
/// Writes NUL-terminated string s to file descriptor fd.
fn w21_d61411_emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// Drains file descriptor fd into dst up to cap bytes and returns total read.

effect(proc, fs_ro, fs_rw, mmap)
/// Executes the configured shell command via vfork/execve and captures output and status.
/// Writes failure message msg and returns non-zero exit code rc.

/// Returns 1 if captured output in ctx contains token tok of length tlen.
fn w21_d61411_has_tok(ctx:int, tok:int, tlen:int) -> int =
  bslice_find_sub(bslice_get_u64_le(ctx, 48), bslice_get_u64_le(ctx, 96), tok, tlen, bslice_get_u64_le(ctx, 8) + 64);
/// Stores byte value v at offset off inside static pool buffer p.
fn w21_d61411_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded script pool byte chunk 0 inside buffer p.
fn w21_d61411_init_c_0(p:int) -> int = buf_set_u64(p, 0, 29400045130965551) + buf_set_u64(p, 8, 30806320502891055) + buf_set_u64(p, 16, 8319607826889851216) + buf_set_u64(p, 24, 3417213296966381426);
/// Initializes embedded script pool byte chunk 1 inside buffer p.
fn w21_d61411_init_c_1(p:int) -> int = buf_set_u64(p, 32, 8319607814643868275) + buf_set_u64(p, 40, 3417213296966381426) + buf_set_u64(p, 48, 8247064188349737314) + buf_set_u64(p, 56, 8444032072231842607);
/// Initializes embedded script pool byte chunk 2 inside buffer p.
fn w21_d61411_init_c_2(p:int) -> int = buf_set_u64(p, 64, 3403153867329729139) + buf_set_u64(p, 72, 7593683849707086451) + buf_set_u64(p, 80, 7017502618048921710) + buf_set_u64(p, 88, 3419183620729170019);
/// Initializes embedded script pool byte chunk 3 inside buffer p.
fn w21_d61411_init_c_3(p:int) -> int = buf_set_u64(p, 96, 8391170899115471719) + buf_set_u64(p, 104, 3347126027496551023) + buf_set_u64(p, 112, 6712421) + buf_set_u64(p, 120, 0);
/// Initializes embedded script pool byte chunk 4 inside buffer p.
fn w21_d61411_init_c_4(p:int) -> int = buf_set_u64(p, 128, 0) + buf_set_u64(p, 136, 0) + buf_set_u64(p, 144, 0) + buf_set_u64(p, 152, 0);
/// Initializes embedded script pool byte chunk 5 inside buffer p.
fn w21_d61411_init_c_5(p:int) -> int = buf_set_u64(p, 160, 0) + buf_set_u64(p, 168, 0) + buf_set_u64(p, 176, 0) + buf_set_u64(p, 184, 0);
/// Initializes embedded script pool byte chunk 6 inside buffer p.
fn w21_d61411_init_c_6(p:int) -> int = buf_set_u64(p, 192, 0) + buf_set_u64(p, 200, 0) + buf_set_u64(p, 208, 7435285125214961664) + buf_set_u64(p, 216, 8031170949534657907);
/// Initializes embedded script pool byte chunk 7 inside buffer p.
fn w21_d61411_init_c_7(p:int) -> int = buf_set_u64(p, 224, 3273114610201093490) + buf_set_u64(p, 232, 3418352462946399079) + buf_set_u64(p, 240, 8391170899112194919) + buf_set_u64(p, 248, 7813856894550110831);
/// Initializes embedded script pool byte chunk 8 inside buffer p.
fn w21_d61411_init_c_8(p:int) -> int = buf_set_u64(p, 256, 8245937480804820781) + buf_set_u64(p, 264, 8101259049928056677) + buf_set_u64(p, 272, 8317437622413911855) + buf_set_u64(p, 280, 8099005044196798324);
/// Initializes embedded script pool byte chunk 9 inside buffer p.
fn w21_d61411_init_c_9(p:int) -> int = buf_set_u64(p, 288, 8031170683145235820) + buf_set_u64(p, 296, 7886980526129505650) + buf_set_u64(p, 304, 7888462861362999152) + buf_set_u64(p, 312, 7309955058910590067);
/// Initializes embedded script pool byte chunk 10 inside buffer p.
fn w21_d61411_init_c_10(p:int) -> int = buf_set_u64(p, 320, 8391102703420140656) + buf_set_u64(p, 328, 8371910659107287663) + buf_set_u64(p, 336, 8751388474586656877) + buf_set_u64(p, 344, 8227343636446344045);
/// Initializes embedded script pool byte chunk 11 inside buffer p.
fn w21_d61411_init_c_11(p:int) -> int = buf_set_u64(p, 352, 8299979525248020581) + buf_set_u64(p, 360, 8227904305604226932) + buf_set_u64(p, 368, 8101259049929238117) + buf_set_u64(p, 376, 8317437622413911855);
/// Initializes embedded script pool byte chunk 12 inside buffer p.
fn w21_d61411_init_c_12(p:int) -> int = buf_set_u64(p, 384, 8099005044196798324) + buf_set_u64(p, 392, 7815265082357001580) + buf_set_u64(p, 400, 3386832759965560428) + buf_set_u64(p, 408, 8299416575328415092);
/// Initializes embedded script pool byte chunk 13 inside buffer p.
fn w21_d61411_init_c_13(p:int) -> int = buf_set_u64(p, 416, 3271146527375191417) + buf_set_u64(p, 424, 3419189986894833010) + buf_set_u64(p, 432, 3347424072776707939) + buf_set_u64(p, 440, 7382012219157082983);
/// Initializes embedded script pool byte chunk 14 inside buffer p.
fn w21_d61411_init_c_14(p:int) -> int = buf_set_u64(p, 448, 8462264199814211840) + buf_set_u64(p, 456, 7958705466411253876) + buf_set_u64(p, 464, 7133829831597453409) + buf_set_u64(p, 472, 7311031480826815858);
/// Initializes embedded script pool byte chunk 15 inside buffer p.
fn w21_d61411_init_c_15(p:int) -> int = buf_set_u64(p, 480, 7960520262228011378) + buf_set_u64(p, 488, 30506377183767907) + buf_set_u64(p, 496, 7566175408827168869) + buf_set_u64(p, 504, 12666874088091757);
/// Initializes embedded script pool byte chunk 16 inside buffer p.
fn w21_d61411_init_c_16(p:int) -> int = buf_set_u64(p, 512, 8386658464824634669) + buf_set_u64(p, 520, 15258139241247533) + buf_set_u64(p, 528, 7650820821158350670) + buf_set_u64(p, 536, 7526409073570246515);
/// Initializes embedded script pool byte chunk 17 inside buffer p.
fn w21_d61411_init_c_17(p:int) -> int = buf_set_u64(p, 544, 3242725238322965857) + buf_set_u64(p, 552, 7959393456083854381) + buf_set_u64(p, 560, 8286678783867581184) + buf_set_u64(p, 568, 2336917407717851187);
/// Initializes embedded script pool byte chunk 18 inside buffer p.
fn w21_d61411_init_c_18(p:int) -> int = buf_set_u64(p, 576, 8389758855682732403) + buf_set_u64(p, 584, 8389758743040827433) + buf_set_u64(p, 592, 3539876725567536416) + buf_set_u64(p, 600, 3635284982747892283);
/// Initializes embedded script pool byte chunk 19 inside buffer p.
fn w21_d61411_init_c_19(p:int) -> int = buf_set_u64(p, 608, 2317511500819494952) + buf_set_u64(p, 616, 4404648453127290413) + buf_set_u64(p, 624, 737238077749098528) + buf_set_u64(p, 632, 8658226853178140160);
/// Initializes embedded script pool byte chunk 20 inside buffer p.
fn w21_d61411_init_c_20(p:int) -> int = buf_set_u64(p, 640, 4480272566722652474) + buf_set_u64(p, 648, 8655985693407734048) + buf_set_u64(p, 656, 7349885841245743904) + buf_set_u64(p, 664, 7582505036672082030);
/// Initializes embedded script pool byte chunk 21 inside buffer p.
fn w21_d61411_init_c_21(p:int) -> int = buf_set_u64(p, 672, 7575122936771212398) + buf_set_u64(p, 680, 3107615822745465966) + buf_set_u64(p, 688, 7349885841196462624) + buf_set_u64(p, 696, 7582505036705636462);
/// Initializes embedded script pool byte chunk 22 inside buffer p.
fn w21_d61411_init_c_22(p:int) -> int = buf_set_u64(p, 704, 7575122936771212398) + buf_set_u64(p, 712, 3107615822745465966) + buf_set_u64(p, 720, 7958742350060794912) + buf_set_u64(p, 728, 4189038625250570337);
/// Initializes embedded script pool byte chunk 23 inside buffer p.
fn w21_d61411_init_c_23(p:int) -> int = buf_set_u64(p, 736, 7162247753406480418) + buf_set_u64(p, 744, 8296242062100165492) + buf_set_u64(p, 752, 4189020990248872299) + buf_set_u64(p, 760, 2482440405503847472);
/// Initializes embedded script pool byte chunk 24 inside buffer p.
fn w21_d61411_init_c_24(p:int) -> int = buf_set_u64(p, 768, 8097875045762478906) + buf_set_u64(p, 776, 3547185535777728627) + buf_set_u64(p, 784, 8386658438686384640) + buf_set_u64(p, 792, 3691300740781727603);
/// Initializes embedded script pool byte chunk 25 inside buffer p.
fn w21_d61411_init_c_25(p:int) -> int = buf_set_u64(p, 800, 8386658438686384684) + buf_set_u64(p, 808, 3475127928870952819) + buf_set_u64(p, 816, 8313490320775062060) + buf_set_u64(p, 824, 4189020990248870263);
/// Initializes embedded script pool byte chunk 26 inside buffer p.
fn w21_d61411_init_c_26(p:int) -> int = buf_set_u64(p, 832, 8318255638759222323) + buf_set_u64(p, 840, 8603404019399159656) + buf_set_u64(p, 848, 7888462812185442850) + buf_set_u64(p, 856, 14419143452028770);
/// Initializes embedded script pool byte chunk 27 inside buffer p.
fn w21_d61411_init_c_27(p:int) -> int = buf_set_u64(p, 864, 8007963302706225272) + buf_set_u64(p, 872, 4189037547128973922) + buf_set_u64(p, 880, 8102091639853558834) + buf_set_u64(p, 888, 8224184468062233701);
/// Initializes embedded script pool byte chunk 28 inside buffer p.
fn w21_d61411_init_c_28(p:int) -> int = buf_set_u64(p, 896, 2462400520555554405) + buf_set_u64(p, 904, 8390039475830484595) + buf_set_u64(p, 912, 7092925322369835635) + buf_set_u64(p, 920, 7308884194747442538);
/// Initializes embedded script pool byte chunk 29 inside buffer p.
fn w21_d61411_init_c_29(p:int) -> int = buf_set_u64(p, 928, 7092925511348396663) + buf_set_u64(p, 936, 8458990949587182954) + buf_set_u64(p, 944, 7309942718358758000) + buf_set_u64(p, 952, 8102082895304160102);
/// Initializes embedded script pool byte chunk 30 inside buffer p.
fn w21_d61411_init_c_30(p:int) -> int = buf_set_u64(p, 960, 8296242066395128933) + buf_set_u64(p, 968, 8319396906064175470) + buf_set_u64(p, 976, 13856193565257311) + buf_set_u64(p, 984, 8317145080380617506);
/// Initializes embedded script pool byte chunk 31 inside buffer p.
fn w21_d61411_init_c_31(p:int) -> int = buf_set_u64(p, 992, 2317982132983839266) + buf_set_u64(p, 1000, 2317982132983574578) + buf_set_u64(p, 1008, 8463496752511713332) + buf_set_u64(p, 1016, 9652952456897139);
/// Initializes embedded script pool byte chunk 32 inside buffer p.
fn w21_d61411_init_c_32(p:int) -> int = buf_set_u64(p, 1024, 7959393670832219170) + buf_set_u64(p, 1032, 2450069752395348514) + buf_set_u64(p, 1040, 6877969026176934511) + buf_set_u64(p, 1048, 2462396122509305198);
/// Initializes embedded script pool byte chunk 33 inside buffer p.
fn w21_d61411_init_c_33(p:int) -> int = buf_set_u64(p, 1056, 6877969026176934511) + buf_set_u64(p, 1064, 5116147700495054180) + buf_set_u64(p, 1072, 6865029900005629779) + buf_set_u64(p, 1080, 4854675117194499394);
/// Initializes embedded script pool byte chunk 34 inside buffer p.
fn w21_d61411_init_c_34(p:int) -> int = buf_set_u64(p, 1088, 34995601117696591) + buf_set_u64(p, 1096, 6076285368299115335) + buf_set_u64(p, 1104, 5498971365107389007) + buf_set_u64(p, 1112, 8459484492313219133);
/// Initializes embedded script pool byte chunk 35 inside buffer p.
fn w21_d61411_init_c_35(p:int) -> int = buf_set_u64(p, 1120, 4423500726913690732) + buf_set_u64(p, 1128, 8389191686595751731) + buf_set_u64(p, 1136, 3620159001610903393) + buf_set_u64(p, 1144, 8102091639857558831);
/// Initializes embedded script pool byte chunk 36 inside buffer p.
fn w21_d61411_init_c_36(p:int) -> int = buf_set_u64(p, 1152, 7020675451252991077) + buf_set_u64(p, 1160, 8751735915869658992) + buf_set_u64(p, 1168, 7214859250883380541) + buf_set_u64(p, 1176, 5709841353284745586);
/// Initializes embedded script pool byte chunk 37 inside buffer p.
fn w21_d61411_init_c_37(p:int) -> int = buf_set_u64(p, 1184, 8030038417845329995) + buf_set_u64(p, 1192, 3832340345978250612) + buf_set_u64(p, 1200, 8245918704146411040) + buf_set_u64(p, 1208, 3693886543273948530);
/// Initializes embedded script pool byte chunk 38 inside buffer p.
fn w21_d61411_init_c_38(p:int) -> int = buf_set_u64(p, 1216, 7596551603732445728) + buf_set_u64(p, 1224, 6000765072270254946) + buf_set_u64(p, 1232, 5931051951026951007) + buf_set_u64(p, 1240, 5061285463878426437);
/// Initializes embedded script pool byte chunk 39 inside buffer p.
fn w21_d61411_init_c_39(p:int) -> int = w21_d61411_set_b(p, 1248, 65) + w21_d61411_set_b(p, 1249, 73) + w21_d61411_set_b(p, 1250, 76) + w21_d61411_set_b(p, 1251, 10) + w21_d61411_set_b(p, 1252, 0);
/// Initializes embedded script pool chunk group 0 inside buffer p.
fn w21_d61411_init_g_0(p:int) -> int = w21_d61411_init_c_0(p) + w21_d61411_init_c_1(p) + w21_d61411_init_c_2(p) + w21_d61411_init_c_3(p) + w21_d61411_init_c_4(p) + w21_d61411_init_c_5(p) + w21_d61411_init_c_6(p) + w21_d61411_init_c_7(p) + w21_d61411_init_c_8(p) + w21_d61411_init_c_9(p) + w21_d61411_init_c_10(p) + w21_d61411_init_c_11(p) + w21_d61411_init_c_12(p) + w21_d61411_init_c_13(p) + w21_d61411_init_c_14(p) + w21_d61411_init_c_15(p);
/// Initializes embedded script pool chunk group 1 inside buffer p.
fn w21_d61411_init_g_1(p:int) -> int = w21_d61411_init_c_16(p) + w21_d61411_init_c_17(p) + w21_d61411_init_c_18(p) + w21_d61411_init_c_19(p) + w21_d61411_init_c_20(p) + w21_d61411_init_c_21(p) + w21_d61411_init_c_22(p) + w21_d61411_init_c_23(p) + w21_d61411_init_c_24(p) + w21_d61411_init_c_25(p) + w21_d61411_init_c_26(p) + w21_d61411_init_c_27(p) + w21_d61411_init_c_28(p) + w21_d61411_init_c_29(p) + w21_d61411_init_c_30(p) + w21_d61411_init_c_31(p);
/// Initializes embedded script pool chunk group 2 inside buffer p.
fn w21_d61411_init_g_2(p:int) -> int = w21_d61411_init_c_32(p) + w21_d61411_init_c_33(p) + w21_d61411_init_c_34(p) + w21_d61411_init_c_35(p) + w21_d61411_init_c_36(p) + w21_d61411_init_c_37(p) + w21_d61411_init_c_38(p) + w21_d61411_init_c_39(p);
/// Initializes extended script pool byte chunk 0 inside buffer p.
fn init_ext_0(p:int) -> int = buf_set_u64(p, 1280, 32497592573780591);
/// Initializes extended script pool byte chunk 1 inside buffer p.
fn init_ext_1(p:int) -> int = buf_set_u64(p, 1296, 7362652524935392557) + w21_d61411_set_b(p, 1304, 105) + w21_d61411_set_b(p, 1305, 108) + w21_d61411_set_b(p, 1306, 101) + w21_d61411_set_b(p, 1307, 0);
/// Initializes extended script pool byte chunk 2 inside buffer p.
fn init_ext_2(p:int) -> int = buf_set_u64(p, 1312, 3275074807475827759) + buf_set_u64(p, 1320, 7310027691119180147) + buf_set_u64(p, 1328, 8315665180728324653) + buf_set_u64(p, 1336, 8679613395162458159) + w21_d61411_set_b(p, 1344, 116) + w21_d61411_set_b(p, 1345, 0);
/// Initializes extended script pool byte chunk 3 inside buffer p.
fn init_ext_3(p:int) -> int = buf_set_u64(p, 1360, 3275074807475827759) + buf_set_u64(p, 1368, 7310027691119180147) + buf_set_u64(p, 1376, 8315665180728324653) + buf_set_u64(p, 1384, 8315666241553003311) + w21_d61411_set_b(p, 1392, 115) + w21_d61411_set_b(p, 1393, 114) + w21_d61411_set_b(p, 1394, 0);
/// Populates the complete embedded script pool inside buffer p.
fn w21_d61411_init_pool(p:int) -> int = w21_d61411_init_g_0(p) + w21_d61411_init_g_1(p) + w21_d61411_init_g_2(p) + init_ext_0(p) + init_ext_1(p) + init_ext_2(p) + init_ext_3(p);

/// Extracts the snapshot SHA-256 hex digest from command output in ctx into dst.
fn extract_snap_sha(ctx:int, dst:int) -> int =
  let st = bslice_get_u64_le(ctx, 8) in
  let pool = bslice_get_u64_le(ctx, 0) in
  let p = w21_d61411_has_tok(ctx, pool + 725, 12) in
  p < 0 ? 0 :
  let start = p + 12 in
  let c = w21_d61411_mem_cpy(dst, bslice_get_u64_le(ctx, 48) + start, 64, st + 64) in
  let z = buf_set_byte(dst, 64 + c * 0, 0) in
  64 + z * 0;

/// Removes the temporary workspace directory created for the REPL test run.
fn rm_tmp(ctx:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let u = bslice_put_u64_le(argv, 0, pool + 8) + bslice_put_u64_le(argv, 8, pool + 445) + bslice_put_u64_le(argv, 16, pool + 210) + bslice_put_u64_le(argv, 24, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, 0) in
  bslice_run_ctx_full(ctx + u * 0);

/// Stores symbol source slice [src, slen) into CAS expecting hash token expect.
fn cas_put(ctx:int, sym:int, src:int, slen:int, expect:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let u = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 454) + bslice_put_u64_le(argv, 16, pool + 235) + bslice_put_u64_le(argv, 24, sym) + bslice_put_u64_le(argv, 32, pool + 510) + bslice_put_u64_le(argv, 40, pool + 512) + bslice_put_u64_le(argv, 48, expect) + bslice_put_u64_le(argv, 56, pool + 533) + bslice_put_u64_le(argv, 64, 0) + bslice_put_u64_le(ctx, 64, src) + bslice_put_u64_le(ctx, 72, slen) + bslice_put_u64_le(ctx, 88, bslice_get_u64_le(ctx, 152)) in
  bslice_run_ctx_full(ctx + u * 0);

/// Creates a symbol store snapshot under store and writes its SHA-256 to sha_dst.
fn cas_snap_create(ctx:int, store:int, sha_dst:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let u = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 462) + bslice_put_u64_le(argv, 16, pool + 471) + bslice_put_u64_le(argv, 24, store) + bslice_put_u64_le(argv, 32, pool + 533) + bslice_put_u64_le(argv, 40, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, bslice_get_u64_le(ctx, 152)) in
  let rc = bslice_run_ctx_full(ctx + u * 0) in
  extract_snap_sha(ctx + rc * 0, sha_dst);

/// Verifies CAS sync output in ctx against expected and imported token slices.
fn cas_sync_check(ctx:int, use_have:int, exp_tok:int, exp_len:int, imp_tok:int, imp_len:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let out_b = bslice_get_u64_le(ctx, 48) in
  let envp0 = bslice_get_u64_le(ctx, 152) in
  let w_hv = use_have != 0 ? (
    let uo = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 1280) + bslice_put_u64_le(argv, 16, pool + 268) + bslice_put_u64_le(argv, 24, pool + 540) + bslice_put_u64_le(argv, 32, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, envp0) in
    let ro = bslice_run_ctx_full(ctx + uo * 0) in
    let hlen = bslice_get_u64_le(ctx, 96 + ro * 0) in
    bslice_write_file(pool + 1312, out_b, hlen)
  ) : 0 in
  let ue = use_have != 0 ? (
    bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 496) + bslice_put_u64_le(argv, 16, pool + 235) + bslice_put_u64_le(argv, 24, pool + 1360) + bslice_put_u64_le(argv, 32, pool + 1296) + bslice_put_u64_le(argv, 40, pool + 1312) + bslice_put_u64_le(argv, 48, pool + 533) + bslice_put_u64_le(argv, 56, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, envp0)
  ) : (
    bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 496) + bslice_put_u64_le(argv, 16, pool + 235) + bslice_put_u64_le(argv, 24, pool + 1360) + bslice_put_u64_le(argv, 32, pool + 533) + bslice_put_u64_le(argv, 40, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, envp0)
  ) in
  let re = bslice_run_ctx_full(ctx + (w_hv + ue) * 0) in
  let ok_e = re == 0 && w21_d61411_has_tok(ctx, exp_tok, exp_len) >= 0 ? 1 : 0 in
  let ui = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 503) + bslice_put_u64_le(argv, 16, pool + 268) + bslice_put_u64_le(argv, 24, pool + 1360) + bslice_put_u64_le(argv, 32, pool + 533) + bslice_put_u64_le(argv, 40, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, envp0) in
  let ri = bslice_run_ctx_full(ctx + (ok_e + ui) * 0) in
  let ok_i = ri == 0 && w21_d61411_has_tok(ctx, imp_tok, imp_len) >= 0 ? 1 : 0 in
  (ok_e == 1 && ok_i == 1) ? 1 : 0;

/// Verifies integrity of snapshot sha inside symbol store.
fn cas_snap_ver(ctx:int, store:int, sha:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let u = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 462) + bslice_put_u64_le(argv, 16, pool + 478) + bslice_put_u64_le(argv, 24, store) + bslice_put_u64_le(argv, 32, sha) + bslice_put_u64_le(argv, 40, pool + 533) + bslice_put_u64_le(argv, 48, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, bslice_get_u64_le(ctx, 152)) in
  bslice_run_ctx_full(ctx + u * 0);

/// Retrieves symbol sym from store with optional flag fl_opt.
fn cas_get(ctx:int, store:int, sym:int, fl_opt:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let u = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 458) + bslice_put_u64_le(argv, 16, store) + bslice_put_u64_le(argv, 24, sym) + bslice_put_u64_le(argv, 32, fl_opt) + bslice_put_u64_le(argv, 40, 0) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 88, bslice_get_u64_le(ctx, 152)) in
  bslice_run_ctx_full(ctx + u * 0);

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint running the symbol store replication verification harness.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(524288) in
  let pool = mem + 0 in
  let ip = w21_d61411_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16640 in
  let envp0 = mem + 16672 in
  let out_b = mem + 20480 in
  let b_buf = mem + 65536 in
  let s1_sha = mem + 131072 in
  let s2_sha = mem + 131200 in
  let sb_s2_sha = mem + 131328 in
  let s2_prev = mem + 131456 in
  let uc = bslice_put_u64_le(ctx, 0, pool) + bslice_put_u64_le(ctx, 8, st) + bslice_put_u64_le(ctx, 16, pfd) + bslice_put_u64_le(ctx, 24, wstat) + bslice_put_u64_le(ctx, 32, argv) + bslice_put_u64_le(ctx, 40, envp) + bslice_put_u64_le(ctx, 48, out_b) + bslice_put_u64_le(ctx, 56, 16384) + bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) + bslice_put_u64_le(ctx, 80, 0) + bslice_put_u64_le(ctx, 88, 0) + bslice_put_u64_le(ctx, 152, envp0) in
  let uenv = bslice_put_u64_le(envp, 0, pool + 16) + bslice_put_u64_le(envp, 8, 0) + bslice_put_u64_le(envp0, 0, 0) in
  let rm0 = rm_tmp(ctx + (uc + uenv) * 0) in
  let mk = sys_mkdir(pool + 210 + rm0 * 0, 493) in
  let ui = bslice_put_u64_le(argv, 0, pool + 82 + mk * 0) + bslice_put_u64_le(argv, 8, pool + 449) + bslice_put_u64_le(argv, 16, pool + 235) + bslice_put_u64_le(argv, 24, 0) + bslice_put_u64_le(ctx, 88, envp0) in
  let r_in = bslice_run_ctx_full(ctx + ui * 0) in
  let p1 = cas_put(ctx + r_in * 0, pool + 561, pool + 573, 29, pool + 528) in
  let p2 = cas_put(ctx + p1 * 0, pool + 564, pool + 603, 29, pool + 528) in
  let p3 = cas_put(ctx + p2 * 0, pool + 567, pool + 633, 29, pool + 528) in
  let n1 = cas_snap_create(ctx + p3 * 0, pool + 235, s1_sha) in
  let ok_sy1 = cas_sync_check(ctx + n1 * 0, 0, pool + 738, 46, pool + 785, 66) in
  let sv1 = cas_snap_ver(ctx, pool + 268, s1_sha) in
  let ok_sv1 = sv1 == 0 && w21_d61411_has_tok(ctx, pool + 852, 11) >= 0 ? 1 : 0 in
  let g1 = cas_get(ctx, pool + 268, pool + 564, 0) in
  let ok_g1 = g1 == 0 && w21_d61411_has_tok(ctx, pool + 864, 5) >= 0 ? 1 : 0 in
  let gp = cas_get(ctx, pool + 235, pool + 564, pool + 540) in
  let cp_p = w21_d61411_mem_cpy(s2_prev, out_b + gp * 0, 64, st + 64) in
  let z_p = buf_set_byte(s2_prev, 64 + cp_p * 0, 0) in
  let p4 = cas_put(ctx + z_p * 0, pool + 564, pool + 663, 31, s2_prev) in
  let p5 = cas_put(ctx + p4 * 0, pool + 570, pool + 695, 29, pool + 528) in
  let n2 = cas_snap_create(ctx + p5 * 0, pool + 235, s2_sha) in
  let ok_sy2 = cas_sync_check(ctx + n2 * 0, 1, pool + 870, 46, pool + 917, 66) in
  let sv2 = cas_snap_ver(ctx, pool + 268, s2_sha) in
  let ok_sv2 = sv2 == 0 && w21_d61411_has_tok(ctx, pool + 984, 11) >= 0 ? 1 : 0 in
  let g2 = cas_get(ctx, pool + 268, pool + 564, 0) in
  let ok_g2 = g2 == 0 && w21_d61411_has_tok(ctx, pool + 996, 7) >= 0 ? 1 : 0 in
  let g3 = cas_get(ctx, pool + 268, pool + 570, 0) in
  let ok_g3 = g3 == 0 && w21_d61411_has_tok(ctx, pool + 1004, 5) >= 0 ? 1 : 0 in
  let nb = cas_snap_create(ctx, pool + 268, sb_s2_sha) in
  let ok_par = w21_d61411_mem_eq(s2_sha, sb_s2_sha, 64, st + 64 + nb * 0) in
  let ue = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 496) + bslice_put_u64_le(argv, 16, pool + 235) + bslice_put_u64_le(argv, 24, pool + 372) + bslice_put_u64_le(argv, 32, pool + 533) + bslice_put_u64_le(argv, 40, 0) + bslice_put_u64_le(ctx, 88, envp0) in
  let re = bslice_run_ctx_full(ctx + ue * 0) in
  let ok_exp = re == 0 && w21_d61411_has_tok(ctx, pool + 1010, 13) >= 0 ? 1 : 0 in
  let ud = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 503) + bslice_put_u64_le(argv, 16, pool + 301) + bslice_put_u64_le(argv, 24, pool + 372) + bslice_put_u64_le(argv, 32, pool + 551) + bslice_put_u64_le(argv, 40, pool + 533) + bslice_put_u64_le(argv, 48, 0) in
  let rd = bslice_run_ctx_full(ctx + ud * 0) in
  let ok_dry = rd == 0 && w21_d61411_has_tok(ctx, pool + 1024, 14) >= 0 ? 1 : 0 in
  let ur = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 503) + bslice_put_u64_le(argv, 16, pool + 268) + bslice_put_u64_le(argv, 24, pool + 372) + bslice_put_u64_le(argv, 32, pool + 533) + bslice_put_u64_le(argv, 40, 0) in
  let rr = bslice_run_ctx_full(ctx + ur * 0) in
  let ok_reimp = rr == 0 && w21_d61411_has_tok(ctx, pool + 1039, 31) >= 0 ? 1 : 0 in
  let blen = bslice_read_file(pool + 372, b_buf, 65536, st) in
  let flip = buf_set_byte(b_buf, 20, 88) in
  let wc = bslice_write_file(pool + 407 + flip * 0, b_buf, blen) in
  let uc2 = bslice_put_u64_le(argv, 0, pool + 82) + bslice_put_u64_le(argv, 8, pool + 503) + bslice_put_u64_le(argv, 16, pool + 301) + bslice_put_u64_le(argv, 24, pool + 407) + bslice_put_u64_le(argv, 32, 0) in
  let rc = bslice_run_ctx_full(ctx + (wc + uc2) * 0) in
  let ok_corr = rc == 3 && w21_d61411_has_tok(ctx, pool + 1071, 24) >= 0 ? 1 : 0 in
  let fd_refs = sys_openat(0 - 100, pool + 334, 131072, 0) in
  let cl_refs = fd_refs >= 0 ? sys_close(fd_refs) : 0 in
  let rm1 = rm_tmp(ctx + cl_refs * 0) in
  let all_ok = ok_sy1 + ok_sv1 + ok_g1 + ok_sy2 + ok_sv2 + ok_g2 + ok_g3 + ok_par + ok_exp + ok_dry + ok_reimp + ok_corr + (fd_refs < 0 ? 1 : 0) + rm1 * 0 in
  all_ok != 13 ? bslice_fail_msg(pool + 1230, 1) :
  let ok = w21_d61411_emit_cstr(1, pool + 1096) in
  sys_exit(0 + ok * 0);
