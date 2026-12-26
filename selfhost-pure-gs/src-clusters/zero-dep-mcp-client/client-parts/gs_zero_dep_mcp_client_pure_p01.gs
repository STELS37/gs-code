// Pure-GS Zero-Libc --cli port of gs_zero_dep_mcp_client.c
// Implements all subcommands with byte-exact CLI parity:
//   selftest | --selftest
//   --mock-server | mock-server
//   filter-env [path]
//   frame-initialized
//   frame-init <id> <name> <version>
//   frame-req <id> <method> [params_json]
//   frame-tools-call <id> <name> [args_json]
//   validate-msg <json>
//   validate-file <path>
//   validate-stream
//   session [opts] -- <cmd...>
//   run-once [opts] <method> [params_json] -- <cmd...>
//
// Zero libc, zero libgcc, DET=true, O_RDONLY|O_NOFOLLOW=0400000, env=empty.

// ---- Memory layout (single 4 MiB mmap_rw arena `m`) ----
// m +       0 .. 1048575 : g_fbuf (1 MiB)
// m + 1048576 .. 1310719 : g_child_lr.buf (256 KiB)
// m + 1310720 .. 1572863 : g_stdin_lr.buf (256 KiB)
// m + 1572864 .. 1835007 : g_line_buf (256 KiB)
// m + 1835008 .. 2097151 : g_req_buf (256 KiB)
// m + 2097152 .. 2162687 : g_env_raw (64 KiB)
// m + 2162688 .. 2164735 : g_env_ptrs (256 * 8 = 2 KiB)
// m + 2164736 .. 2166783 : g_argv_ptrs (256 * 8 = 2 KiB)
// m + 2166784 .. 2167807 : jcur_t (1 KiB)
// m + 2167808 .. 2168831 : rpc_info_t (1 KiB)
// m + 2168832 .. 2169855 : mcp_child_t (1 KiB)
// m + 2169856 .. 2170879 : lr structs (child @ +0, stdin @ +64)
// m + 2170880 .. 2171903 : scratch structs (st @ +0, ts @ +160, pfd @ +192, in_p @ +208, out_p @ +224, wst @ +240, numbuf @ +256, escbuf @ +320)
// m + 2171904 .. 2172927 : jstack (depth 64 * 8 bytes)
// m + 2172928 .. 2176999 : loop ctx & string staging
// m + 2177000 .. 2178023 : rpc_info_t #2 (for stdin validation)
// m + 2178024 .. 2182119 : path / self_exe buffer

fn o_fbuf(m:int) -> int = m;
fn o_child_buf(m:int) -> int = m + 1048576;
fn o_stdin_buf(m:int) -> int = m + 1310720;
fn o_line_buf(m:int) -> int = m + 1572864;
fn o_req_buf(m:int) -> int = m + 1835008;
fn o_env_raw(m:int) -> int = m + 2097152;
fn o_env_ptrs(m:int) -> int = m + 2162688;
fn o_argv_ptrs(m:int) -> int = m + 2164736;
fn o_cur(m:int) -> int = m + 2166784;
fn o_ri(m:int) -> int = m + 2167808;
fn o_ch(m:int) -> int = m + 2168832;
fn o_child_lr(m:int) -> int = m + 2169856;
fn o_stdin_lr(m:int) -> int = m + 2169920;
fn o_st(m:int) -> int = m + 2170880;
fn o_ts(m:int) -> int = m + 2171040;
fn o_pfd(m:int) -> int = m + 2171072;
fn o_in_p(m:int) -> int = m + 2171088;
fn o_out_p(m:int) -> int = m + 2171104;
fn o_wst(m:int) -> int = m + 2171120;
fn o_num(m:int) -> int = m + 2171136;
fn o_esc(m:int) -> int = m + 2171200;
fn o_jstk(m:int) -> int = m + 2171904;
fn o_ctx(m:int) -> int = m + 2172928;
fn o_ri2(m:int) -> int = m + 2177000;
fn o_exe(m:int) -> int = m + 2178024;
fn o_tmp(m:int) -> int = m + 2179048;

// ---- Byte / LE helpers ----
effect(mmap)
fn wr_b(p:int, o:int, v:int) -> int =
  let rc = buf_set_byte(p, o, v & 255) in (rc >= 0) ? p : p;

effect(mmap)
fn rd32(p:int, o:int) -> int =
  (buf_byte(p, o) & 255) | ((buf_byte(p, o + 1) & 255) << 8) | ((buf_byte(p, o + 2) & 255) << 16) | ((buf_byte(p, o + 3) & 255) << 24);

effect(mmap)
fn wr32(p:int, o:int, v:int) -> int =
  let p1 = wr_b(p, o, v) in
  let p2 = wr_b(p1, o + 1, v >> 8) in
  let p3 = wr_b(p2, o + 2, v >> 16) in
  wr_b(p3, o + 3, v >> 24);

effect(mmap)
fn rd64(p:int, o:int) -> int = (rd32(p, o) & 4294967295) | ((rd32(p, o + 4) & 4294967295) << 32);

effect(mmap)
fn wr64(p:int, o:int, v:int) -> int =
  let p1 = wr32(p, o, v & 4294967295) in
  wr32(p1, o + 4, (v >> 32) & 4294967295);

effect(mmap)
fn ps_0(p:int) -> int =
  wr_b(p, 0, 0);

effect(mmap)
fn ps_1(p:int) -> int =
  let _w0 = wr32(p, 0, 1162694472) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_2(p:int) -> int =
  let _w0 = wr32(p, 0, 1313296204) in
  let _w4 = wr_b(p, 4, 65) in
  let _w5 = wr_b(p, 5, 77) in
  let _w6 = wr_b(p, 6, 69) in
  let _wz = wr_b(p, 7, 0) in p + ((_w0 + _w4 + _w5 + _w6 + _wz) & 0);

effect(mmap)
fn ps_3(p:int) -> int =
  let _w0 = wr32(p, 0, 1213481296) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_4(p:int) -> int =
  let _w0 = wr32(p, 0, 1279608915) in
  let _w4 = wr_b(p, 4, 76) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_5(p:int) -> int =
  let _w0 = wr32(p, 0, 1297237332) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_6(p:int) -> int =
  let _w0 = wr32(p, 0, 1380275029) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_7(p:int) -> int =
  let _w0 = wr32(p, 0, 1146113364) in
  let _w4 = wr_b(p, 4, 73) in
  let _w5 = wr_b(p, 5, 82) in
  let _wz = wr_b(p, 6, 0) in p + ((_w0 + _w4 + _w5 + _wz) & 0);

effect(mmap)
fn ps_8(p:int) -> int =
  let _w0 = wr_b(p, 0, 84) in
  let _w1 = wr_b(p, 1, 77) in
  let _w2 = wr_b(p, 2, 80) in
  let _wz = wr_b(p, 3, 0) in p + ((_w0 + _w1 + _w2 + _wz) & 0);

effect(mmap)
fn ps_9(p:int) -> int =
  let _w0 = wr32(p, 0, 1347241300) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_10(p:int) -> int =
  let _w0 = wr32(p, 0, 1196310860) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_11(p:int) -> int =
  let _w0 = wr32(p, 0, 1096762188) in
  let _w4 = wr_b(p, 4, 76) in
  let _w5 = wr_b(p, 5, 76) in
  let _wz = wr_b(p, 6, 0) in p + ((_w0 + _w4 + _w5 + _wz) & 0);

effect(mmap)
fn ps_12(p:int) -> int =
  let _w0 = wr32(p, 0, 1130316620) in
  let _w4 = wr32(p, 4, 1162893652) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_13(p:int) -> int =
  let _w0 = wr32(p, 0, 1162104654) in
  let _w4 = wr32(p, 4, 1447970143) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_14(p:int) -> int =
  let _w0 = wr32(p, 0, 1162104654) in
  let _w4 = wr32(p, 4, 1414549343) in
  let _w8 = wr32(p, 8, 1397641033) in
  let _wz = wr_b(p, 12, 0) in p + ((_w0 + _w4 + _w8 + _wz) & 0);

effect(mmap)
fn ps_15(p:int) -> int =
  let _w0 = wr32(p, 0, 1130319694) in
  let _w4 = wr32(p, 4, 1380928591) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_16(p:int) -> int =
  let _w0 = wr32(p, 0, 1129467718) in
  let _w4 = wr32(p, 4, 1329815365) in
  let _w8 = wr_b(p, 8, 76) in
  let _w9 = wr_b(p, 9, 79) in
  let _w10 = wr_b(p, 10, 82) in
  let _wz = wr_b(p, 11, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _w10 + _wz) & 0);

effect(mmap)
fn ps_17(p:int) -> int =
  let _w0 = wr32(p, 0, 1130320711) in
  let _w4 = wr32(p, 4, 1598374991) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_18(p:int) -> int =
  let _w0 = wr32(p, 0, 1598506072) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_19(p:int) -> int =
  let _w0 = wr32(p, 0, 1702129269) in
  let _w4 = wr32(p, 4, 1852403058) in
  let _w8 = wr32(p, 8, 1684370529) in
  let _w12 = wr32(p, 12, 1920234335) in
  let _w16 = wr_b(p, 16, 105) in
  let _w17 = wr_b(p, 17, 110) in
  let _w18 = wr_b(p, 18, 103) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_20(p:int) -> int =
  let _w0 = wr32(p, 0, 1936027253) in
  let _w4 = wr32(p, 4, 1701863779) in
  let _w8 = wr32(p, 8, 1868783460) in
  let _w12 = wr32(p, 12, 1869771886) in
  let _w16 = wr32(p, 16, 1751342956) in
  let _w20 = wr_b(p, 20, 97) in
  let _w21 = wr_b(p, 21, 114) in
  let _wz = wr_b(p, 22, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w21 + _wz) & 0);

effect(mmap)
fn ps_21(p:int) -> int =
  let _w0 = wr32(p, 0, 1702129269) in
  let _w4 = wr32(p, 4, 1852403058) in
  let _w8 = wr32(p, 8, 1684370529) in
  let _w12 = wr32(p, 12, 1668506975) in
  let _w16 = wr_b(p, 16, 97) in
  let _w17 = wr_b(p, 17, 112) in
  let _w18 = wr_b(p, 18, 101) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_22(p:int) -> int =
  let _w0 = wr32(p, 0, 1600414050) in
  let _w4 = wr32(p, 4, 1667853941) in
  let _w8 = wr32(p, 8, 1600480367) in
  let _w12 = wr32(p, 12, 1633907557) in
  let _w16 = wr_b(p, 16, 112) in
  let _w17 = wr_b(p, 17, 101) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_23(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1633907557) in
  let _w12 = wr_b(p, 12, 112) in
  let _w13 = wr_b(p, 13, 101) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_24(p:int) -> int =
  let _w0 = wr32(p, 0, 1701869669) in
  let _w4 = wr32(p, 4, 1684370531) in
  let _w8 = wr32(p, 8, 1920234335) in
  let _w12 = wr_b(p, 12, 105) in
  let _w13 = wr_b(p, 13, 110) in
  let _w14 = wr_b(p, 14, 103) in
  let _wz = wr_b(p, 15, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _w14 + _wz) & 0);

effect(mmap)
fn ps_25(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1651340654) in
  let _w12 = wr_b(p, 12, 101) in
  let _w13 = wr_b(p, 13, 114) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_26(p:int) -> int =
  let _w0 = wr32(p, 0, 1684104556) in
  let _w4 = wr32(p, 4, 1600613993) in
  let _w8 = wr32(p, 8, 1869768058) in
  let _w12 = wr32(p, 12, 1836412511) in
  let _w16 = wr_b(p, 16, 98) in
  let _w17 = wr_b(p, 17, 101) in
  let _w18 = wr_b(p, 18, 114) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_27(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1651340654) in
  let _w12 = wr32(p, 12, 1717531237) in
  let _w16 = wr_b(p, 16, 114) in
  let _w17 = wr_b(p, 17, 97) in
  let _w18 = wr_b(p, 18, 99) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_28(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1651340654) in
  let _w12 = wr32(p, 12, 1700754021) in
  let _w16 = wr_b(p, 16, 120) in
  let _w17 = wr_b(p, 17, 112) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_29(p:int) -> int =
  let _w0 = wr32(p, 0, 1601724781) in
  let _w4 = wr32(p, 4, 1953523044) in
  let _w8 = wr32(p, 8, 2019909480) in
  let _w12 = wr32(p, 12, 1684366691) in
  let _w16 = wr_b(p, 16, 101) in
  let _w17 = wr_b(p, 17, 100) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_30(p:int) -> int =
  let _w0 = wr32(p, 0, 2019913333) in
  let _w4 = wr32(p, 4, 1952671088) in
  let _w8 = wr32(p, 8, 1700750437) in
  let _w12 = wr_b(p, 12, 111) in
  let _w13 = wr_b(p, 13, 102) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_31(p:int) -> int =
  let _w0 = wr32(p, 0, 1702195828) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_32(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1702127980) in
  let _w12 = wr_b(p, 12, 114) in
  let _w13 = wr_b(p, 13, 97) in
  let _w14 = wr_b(p, 14, 108) in
  let _wz = wr_b(p, 15, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _w14 + _wz) & 0);

effect(mmap)
fn ps_33(p:int) -> int =
  let _w0 = wr32(p, 0, 1936482662) in
  let _w4 = wr_b(p, 4, 101) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_34(p:int) -> int =
  let _w0 = wr32(p, 0, 1819047278) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_35(p:int) -> int =
  let _w0 = wr32(p, 0, 2019913333) in
  let _w4 = wr32(p, 4, 1952671088) in
  let _w8 = wr32(p, 8, 1952408677) in
  let _w12 = wr32(p, 12, 1852140399) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_36(p:int) -> int =
  let _w0 = wr32(p, 0, 1701869669) in
  let _w4 = wr32(p, 4, 1684370531) in
  let _w8 = wr32(p, 8, 1819239263) in
  let _w12 = wr_b(p, 12, 111) in
  let _w13 = wr_b(p, 13, 110) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_37(p:int) -> int =
  let _w0 = wr32(p, 0, 1702129269) in
  let _w4 = wr32(p, 4, 1852403058) in
  let _w8 = wr32(p, 8, 1684370529) in
  let _w12 = wr32(p, 12, 1784835935) in
  let _w16 = wr_b(p, 16, 101) in
  let _w17 = wr_b(p, 17, 99) in
  let _w18 = wr_b(p, 18, 116) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_38(p:int) -> int =
  let _w0 = wr32(p, 0, 1701869669) in
  let _w4 = wr32(p, 4, 1684370531) in
  let _w8 = wr32(p, 8, 1836016479) in
  let _w12 = wr32(p, 12, 1868521837) in
  let _w16 = wr32(p, 16, 1919049586) in
  let _w20 = wr_b(p, 20, 97) in
  let _w21 = wr_b(p, 21, 99) in
  let _w22 = wr_b(p, 22, 101) in
  let _wz = wr_b(p, 23, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w21 + _w22 + _wz) & 0);

effect(mmap)
fn ps_39(p:int) -> int =
  let _w0 = wr32(p, 0, 1702129269) in
  let _w4 = wr32(p, 4, 1852403058) in
  let _w8 = wr32(p, 8, 1684370529) in
  let _w12 = wr32(p, 12, 1920098655) in
  let _w16 = wr_b(p, 16, 97) in
  let _w17 = wr_b(p, 17, 121) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_40(p:int) -> int =
  let _w0 = wr32(p, 0, 1701869669) in
  let _w4 = wr32(p, 4, 1684370531) in
  let _w8 = wr32(p, 8, 1836016479) in
  let _w12 = wr32(p, 12, 1868521837) in
  let _w16 = wr32(p, 16, 1919049586) in
  let _w20 = wr32(p, 20, 1701536609) in
  let _w24 = wr_b(p, 24, 116) in
  let _wz = wr_b(p, 25, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _wz) & 0);

effect(mmap)
fn ps_41(p:int) -> int =
  let _w0 = wr32(p, 0, 1701080931) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_42(p:int) -> int =
  let _w0 = wr32(p, 0, 1869771365) in
  let _w4 = wr32(p, 4, 1868783474) in
  let _w8 = wr32(p, 8, 1851745636) in
  let _w12 = wr32(p, 12, 1767863407) in
  let _w16 = wr_b(p, 16, 110) in
  let _w17 = wr_b(p, 17, 116) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_43(p:int) -> int =
  let _w0 = wr32(p, 0, 1936942445) in
  let _w4 = wr_b(p, 4, 97) in
  let _w5 = wr_b(p, 5, 103) in
  let _w6 = wr_b(p, 6, 101) in
  let _wz = wr_b(p, 7, 0) in p + ((_w0 + _w4 + _w5 + _w6 + _wz) & 0);

effect(mmap)
fn ps_44(p:int) -> int =
  let _w0 = wr32(p, 0, 1869771365) in
  let _w4 = wr32(p, 4, 1701666674) in
  let _w8 = wr32(p, 8, 1734439795) in
  let _w12 = wr32(p, 12, 1869504357) in
  let _w16 = wr32(p, 16, 1953718132) in
  let _w20 = wr32(p, 20, 1735289202) in
  let _wz = wr_b(p, 24, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _wz) & 0);

effect(mmap)
fn ps_45(p:int) -> int =
  let _w0 = wr32(p, 0, 1869771365) in
  let _w4 = wr32(p, 4, 1869504370) in
  let _w8 = wr32(p, 8, 1651466100) in
  let _w12 = wr32(p, 12, 1952671082) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_46(p:int) -> int =
  let _w0 = wr32(p, 0, 1869771365) in
  let _w4 = wr32(p, 4, 1768775538) in
  let _w8 = wr32(p, 8, 1852404595) in
  let _w12 = wr32(p, 12, 1868783463) in
  let _w16 = wr_b(p, 16, 100) in
  let _w17 = wr_b(p, 17, 101) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_47(p:int) -> int =
  let _w0 = wr32(p, 0, 1852797802) in
  let _w4 = wr_b(p, 4, 114) in
  let _w5 = wr_b(p, 5, 112) in
  let _w6 = wr_b(p, 6, 99) in
  let _wz = wr_b(p, 7, 0) in p + ((_w0 + _w4 + _w5 + _w6 + _wz) & 0);

effect(mmap)
fn ps_48(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1852797802) in
  let _w12 = wr32(p, 12, 1600352370) in
  let _w16 = wr32(p, 16, 1936876918) in
  let _w20 = wr_b(p, 20, 105) in
  let _w21 = wr_b(p, 21, 111) in
  let _w22 = wr_b(p, 22, 110) in
  let _wz = wr_b(p, 23, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w21 + _w22 + _wz) & 0);

effect(mmap)
fn ps_49(p:int) -> int =
  let _w0 = wr_b(p, 0, 50) in
  let _w1 = wr_b(p, 1, 46) in
  let _w2 = wr_b(p, 2, 48) in
  let _wz = wr_b(p, 3, 0) in p + ((_w0 + _w1 + _w2 + _wz) & 0);

effect(mmap)
fn ps_50(p:int) -> int =
  let _w0 = wr_b(p, 0, 105) in
  let _w1 = wr_b(p, 1, 100) in
  let _wz = wr_b(p, 2, 0) in p + ((_w0 + _w1 + _wz) & 0);

effect(mmap)
fn ps_51(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr_b(p, 8, 105) in
  let _w9 = wr_b(p, 9, 100) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_52(p:int) -> int =
  let _w0 = wr32(p, 0, 1752458605) in
  let _w4 = wr_b(p, 4, 111) in
  let _w5 = wr_b(p, 5, 100) in
  let _wz = wr_b(p, 6, 0) in p + ((_w0 + _w4 + _w5 + _wz) & 0);

effect(mmap)
fn ps_53(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1752458605) in
  let _w12 = wr_b(p, 12, 111) in
  let _w13 = wr_b(p, 13, 100) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_54(p:int) -> int =
  let _w0 = wr32(p, 0, 1970496882) in
  let _w4 = wr_b(p, 4, 108) in
  let _w5 = wr_b(p, 5, 116) in
  let _wz = wr_b(p, 6, 0) in p + ((_w0 + _w4 + _w5 + _wz) & 0);

effect(mmap)
fn ps_55(p:int) -> int =
  let _w0 = wr32(p, 0, 1869771365) in
  let _w4 = wr_b(p, 4, 114) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_56(p:int) -> int =
  let _w0 = wr32(p, 0, 1953525093) in
  let _w4 = wr32(p, 4, 1701666681) in
  let _w8 = wr32(p, 8, 1734439795) in
  let _w12 = wr_b(p, 12, 101) in
  let _wz = wr_b(p, 13, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_57(p:int) -> int =
  let _w0 = wr32(p, 0, 1601466222) in
  let _w4 = wr32(p, 4, 1852797802) in
  let _w8 = wr32(p, 8, 1784835935) in
  let _w12 = wr_b(p, 12, 101) in
  let _w13 = wr_b(p, 13, 99) in
  let _w14 = wr_b(p, 14, 116) in
  let _wz = wr_b(p, 15, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _w14 + _wz) & 0);

effect(mmap)
fn ps_58(p:int) -> int =
  let _w0 = wr32(p, 0, 1936943469) in
  let _w4 = wr32(p, 4, 1600613993) in
  let _w8 = wr32(p, 8, 1852797802) in
  let _w12 = wr32(p, 12, 1600352370) in
  let _w16 = wr32(p, 16, 1936876918) in
  let _w20 = wr_b(p, 20, 105) in
  let _w21 = wr_b(p, 21, 111) in
  let _w22 = wr_b(p, 22, 110) in
  let _wz = wr_b(p, 23, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w21 + _w22 + _wz) & 0);

effect(mmap)
fn ps_59(p:int) -> int =
  let _w0 = wr32(p, 0, 1767993972) in
  let _w4 = wr32(p, 4, 1735289196) in
  let _w8 = wr32(p, 8, 1918986079) in
  let _w12 = wr32(p, 12, 1701273954) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_60(p:int) -> int =
  let _w0 = wr32(p, 0, 1768058209) in
  let _w4 = wr32(p, 4, 1970238823) in
  let _w8 = wr32(p, 8, 1701994355) in
  let _w12 = wr32(p, 12, 1953265011) in
  let _w16 = wr32(p, 16, 1684955487) in
  let _w20 = wr32(p, 20, 1920099679) in
  let _w24 = wr_b(p, 24, 111) in
  let _w25 = wr_b(p, 25, 114) in
  let _wz = wr_b(p, 26, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w25 + _wz) & 0);

effect(mmap)
fn ps_61(p:int) -> int =
  let _w0 = wr32(p, 0, 1768058209) in
  let _w4 = wr32(p, 4, 1970238823) in
  let _w8 = wr32(p, 8, 1701666675) in
  let _w12 = wr32(p, 12, 1685022836) in
  let _w16 = wr32(p, 16, 1684955487) in
  let _w20 = wr32(p, 20, 1936028255) in
  let _w24 = wr32(p, 24, 1936617328) in
  let _w28 = wr_b(p, 28, 101) in
  let _wz = wr_b(p, 29, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _wz) & 0);

effect(mmap)
fn ps_62(p:int) -> int =
  let _w0 = wr32(p, 0, 1886610802) in
  let _w4 = wr32(p, 4, 1702063727) in
  let _w8 = wr32(p, 8, 1936289119) in
  let _w12 = wr32(p, 12, 1735289203) in
  let _w16 = wr_b(p, 16, 95) in
  let _w17 = wr_b(p, 17, 105) in
  let _w18 = wr_b(p, 18, 100) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_63(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr32(p, 4, 1600416108) in
  let _w8 = wr32(p, 8, 1702260325) in
  let _w12 = wr32(p, 12, 1701867372) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_64(p:int) -> int =
  let _w0 = wr32(p, 0, 1635151465) in
  let _w4 = wr_b(p, 4, 108) in
  let _w5 = wr_b(p, 5, 105) in
  let _w6 = wr_b(p, 6, 100) in
  let _wz = wr_b(p, 7, 0) in p + ((_w0 + _w4 + _w5 + _w6 + _wz) & 0);

effect(mmap)
fn ps_65(p:int) -> int =
  let _w0 = wr32(p, 0, 1953066601) in
  let _w4 = wr32(p, 4, 1768710505) in
  let _w8 = wr_b(p, 8, 122) in
  let _w9 = wr_b(p, 9, 101) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_66(p:int) -> int =
  let _w0 = wr32(p, 0, 1735289200) in
  let _wz = wr_b(p, 4, 0) in p + ((_w0 + _wz) & 0);

effect(mmap)
fn ps_67(p:int) -> int =
  let _w0 = wr32(p, 0, 1819242356) in
  let _w4 = wr32(p, 4, 1768697715) in
  let _w8 = wr_b(p, 8, 115) in
  let _w9 = wr_b(p, 9, 116) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_68(p:int) -> int =
  let _w0 = wr32(p, 0, 1819242356) in
  let _w4 = wr32(p, 4, 1633890163) in
  let _w8 = wr_b(p, 8, 108) in
  let _w9 = wr_b(p, 9, 108) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_69(p:int) -> int =
  let _w0 = wr_b(p, 0, 45) in
  let _w1 = wr_b(p, 1, 45) in
  let _wz = wr_b(p, 2, 0) in p + ((_w0 + _w1 + _wz) & 0);

effect(mmap)
fn ps_70(p:int) -> int =
  let _w0 = wr32(p, 0, 1769221421) in
  let _w4 = wr32(p, 4, 1970234733) in
  let _w8 = wr32(p, 8, 1936534900) in
  let _wz = wr_b(p, 12, 0) in p + ((_w0 + _w4 + _w8 + _wz) & 0);

effect(mmap)
fn ps_71(p:int) -> int =
  let _w0 = wr32(p, 0, 2002988333) in
  let _w4 = wr_b(p, 4, 100) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_72(p:int) -> int =
  let _w0 = wr32(p, 0, 1818438957) in
  let _w4 = wr32(p, 4, 1953391977) in
  let _w8 = wr32(p, 8, 1835101741) in
  let _w12 = wr_b(p, 12, 101) in
  let _wz = wr_b(p, 13, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_73(p:int) -> int =
  let _w0 = wr32(p, 0, 1818438957) in
  let _w4 = wr32(p, 4, 1953391977) in
  let _w8 = wr32(p, 8, 1919252013) in
  let _w12 = wr32(p, 12, 1852795251) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_74(p:int) -> int =
  let _w0 = wr32(p, 0, 1663923047) in
  let _w4 = wr32(p, 4, 761619567) in
  let _w8 = wr32(p, 8, 1869768058) in
  let _w12 = wr32(p, 12, 1768710957) in
  let _w16 = wr_b(p, 16, 101) in
  let _w17 = wr_b(p, 17, 110) in
  let _w18 = wr_b(p, 18, 116) in
  let _wz = wr_b(p, 19, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _w18 + _wz) & 0);

effect(mmap)
fn ps_75(p:int) -> int =
  let _w0 = wr32(p, 0, 775237168) in
  let _w4 = wr_b(p, 4, 49) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_76(p:int) -> int =
  let _w0 = wr_b(p, 0, 123) in
  let _w1 = wr_b(p, 1, 125) in
  let _wz = wr_b(p, 2, 0) in p + ((_w0 + _w1 + _wz) & 0);

effect(mmap)
fn ps_77(p:int) -> int =
  let _w0 = wr32(p, 0, 1869770799) in
  let _w4 = wr32(p, 4, 1702047587) in
  let _w8 = wr32(p, 8, 1697605228) in
  let _w12 = wr_b(p, 12, 120) in
  let _w13 = wr_b(p, 13, 101) in
  let _wz = wr_b(p, 14, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _wz) & 0);

effect(mmap)
fn ps_78(p:int) -> int =
  let _w0 = wr32(p, 0, 1869425965) in
  let _w4 = wr32(p, 4, 1932356451) in
  let _w8 = wr32(p, 8, 1702261349) in
  let _w12 = wr_b(p, 12, 114) in
  let _wz = wr_b(p, 13, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_79(p:int) -> int =
  let _w0 = wr32(p, 0, 1932358503) in
  let _w4 = wr32(p, 4, 1952869477) in
  let _w8 = wr_b(p, 8, 101) in
  let _w9 = wr_b(p, 9, 115) in
  let _w10 = wr_b(p, 10, 116) in
  let _wz = wr_b(p, 11, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _w10 + _wz) & 0);

effect(mmap)
fn ps_80(p:int) -> int =
  let _w0 = wr32(p, 0, 774975024) in
  let _w4 = wr_b(p, 4, 48) in
  let _wz = wr_b(p, 5, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_81(p:int) -> int =
  let _w0 = wr32(p, 0, 1634607739) in
  let _w4 = wr32(p, 4, 975332717) in
  let _w8 = wr32(p, 8, 1751344418) in
  let _w12 = wr32(p, 12, 573317743) in
  let _w16 = wr32(p, 16, 1969713761) in
  let _w20 = wr32(p, 20, 1953391981) in
  let _w24 = wr32(p, 24, 2067407475) in
  let _w28 = wr_b(p, 28, 125) in
  let _w29 = wr_b(p, 29, 125) in
  let _wz = wr_b(p, 30, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w29 + _wz) & 0);

effect(mmap)
fn ps_82(p:int) -> int =
  let _w0 = wr32(p, 0, 1701736302) in
  let _w4 = wr32(p, 4, 1953720696) in
  let _w8 = wr32(p, 8, 796159589) in
  let _w12 = wr32(p, 12, 1752458605) in
  let _w16 = wr_b(p, 16, 111) in
  let _w17 = wr_b(p, 17, 100) in
  let _wz = wr_b(p, 18, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w17 + _wz) & 0);

effect(mmap)
fn ps_83(p:int) -> int =
  let _w0 = wr32(p, 0, 1213481296) in
  let _w4 = wr32(p, 4, 1937059645) in
  let _w8 = wr32(p, 8, 1768042354) in
  let _w12 = wr_b(p, 12, 110) in
  let _wz = wr_b(p, 13, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_84(p:int) -> int =
  let _w0 = wr32(p, 0, 1130320711) in
  let _w4 = wr32(p, 4, 1598374991) in
  let _w8 = wr32(p, 8, 1028607814) in
  let _w12 = wr_b(p, 12, 98) in
  let _w13 = wr_b(p, 13, 97) in
  let _w14 = wr_b(p, 14, 114) in
  let _wz = wr_b(p, 15, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _w14 + _wz) & 0);

effect(mmap)
fn ps_85(p:int) -> int =
  let _w0 = wr32(p, 0, 1598506072) in
  let _w4 = wr32(p, 4, 1212367171) in
  let _w8 = wr32(p, 8, 1330143045) in
  let _w12 = wr32(p, 12, 792544589) in
  let _w16 = wr32(p, 16, 795897204) in
  let _w20 = wr_b(p, 20, 99) in
  let _wz = wr_b(p, 21, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _wz) & 0);

effect(mmap)
fn ps_86(p:int) -> int =
  let _w0 = wr32(p, 0, 1380140371) in
  let _w4 = wr32(p, 4, 1415533637) in
  let _w8 = wr32(p, 8, 1313164111) in
  let _w12 = wr32(p, 12, 2054780989) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_87(p:int) -> int =
  let _w0 = wr32(p, 0, 1162694472) in
  let _w4 = wr32(p, 4, 539568189) in
  let _w8 = wr32(p, 8, 993665147) in
  let _w12 = wr32(p, 12, 540769568) in
  let _w16 = wr32(p, 16, 1869112165) in
  let _w20 = wr32(p, 20, 1853321248) in
  let _wz = wr_b(p, 24, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _wz) & 0);

effect(mmap)
fn ps_88(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1684611628) in
  let _w20 = wr32(p, 20, 741423650) in
  let _w24 = wr32(p, 24, 1936028194) in
  let _w28 = wr32(p, 28, 578055285) in
  let _w32 = wr32(p, 32, 1864530746) in
  let _w36 = wr32(p, 36, 1949966955) in
  let _w40 = wr32(p, 40, 2103801202) in
  let _w44 = wr_b(p, 44, 125) in
  let _wz = wr_b(p, 45, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _w36 + _w40 + _w44 + _wz) & 0);

effect(mmap)
fn ps_89(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1684611628) in
  let _w20 = wr32(p, 20, 741489186) in
  let _w24 = wr32(p, 24, 1920099618) in
  let _w28 = wr32(p, 28, 975336047) in
  let _w32 = wr32(p, 32, 1868767867) in
  let _w36 = wr32(p, 36, 975332708) in
  let _w40 = wr32(p, 40, 909259565) in
  let _w44 = wr32(p, 44, 573321264) in
  let _w48 = wr32(p, 48, 1936942445) in
  let _w52 = wr32(p, 52, 577070945) in
  let _w56 = wr32(p, 56, 1850286650) in
  let _w60 = wr32(p, 60, 1768710518) in
  let _w64 = wr32(p, 64, 2105352804) in
  let _wz = wr_b(p, 68, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _w36 + _w40 + _w44 + _w48 + _w52 + _w56 + _w60 + _w64 + _wz) & 0);

effect(mmap)
fn ps_90(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1701650988) in
  let _w20 = wr32(p, 20, 1685022836) in
  let _w24 = wr32(p, 24, 1847736866) in
  let _w28 = wr32(p, 28, 1718187119) in
  let _w32 = wr32(p, 32, 1952539497) in
  let _w36 = wr32(p, 36, 1936617321) in
  let _w40 = wr32(p, 40, 1768843567) in
  let _w44 = wr32(p, 44, 1818323316) in
  let _w48 = wr32(p, 48, 1684372073) in
  let _w52 = wr_b(p, 52, 34) in
  let _w53 = wr_b(p, 53, 125) in
  let _wz = wr_b(p, 54, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _w36 + _w40 + _w44 + _w48 + _w52 + _w53 + _wz) & 0);

effect(mmap)
fn ps_91(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582897) in
  let _w16 = wr32(p, 16, 1684611628) in
  let _w20 = wr32(p, 20, 741423650) in
  let _w24 = wr32(p, 24, 1936028194) in
  let _w28 = wr32(p, 28, 578055285) in
  let _w32 = wr32(p, 32, 2105375546) in
  let _wz = wr_b(p, 36, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _wz) & 0);

effect(mmap)
fn ps_92(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1684611628) in
  let _w20 = wr32(p, 20, 741423650) in
  let _w24 = wr32(p, 24, 1936028194) in
  let _w28 = wr32(p, 28, 578055285) in
  let _w32 = wr32(p, 32, 746421050) in
  let _w36 = wr32(p, 36, 1920099618) in
  let _w40 = wr32(p, 40, 975336047) in
  let _w44 = wr32(p, 44, 1868767867) in
  let _w48 = wr32(p, 48, 975332708) in
  let _w52 = wr32(p, 52, 2105356589) in
  let _wz = wr_b(p, 56, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _w36 + _w40 + _w44 + _w48 + _w52 + _wz) & 0);

effect(mmap)
fn ps_93(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1684611628) in
  let _w20 = wr32(p, 20, 741423650) in
  let _w24 = wr32(p, 24, 1936028194) in
  let _w28 = wr32(p, 28, 578055285) in
  let _w32 = wr32(p, 32, 2105375546) in
  let _w36 = wr32(p, 36, 1634890784) in
  let _w40 = wr32(p, 40, 1852402793) in
  let _w44 = wr_b(p, 44, 103) in
  let _wz = wr_b(p, 45, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _w32 + _w36 + _w40 + _w44 + _wz) & 0);

effect(mmap)
fn ps_94(p:int) -> int =
  let _w0 = wr32(p, 0, 1936335483) in
  let _w4 = wr32(p, 4, 1886547567) in
  let _w8 = wr32(p, 8, 574235235) in
  let _w12 = wr32(p, 12, 573582898) in
  let _w16 = wr32(p, 16, 1701978668) in
  let _w20 = wr32(p, 20, 1953265011) in
  let _w24 = wr32(p, 24, 2105227810) in
  let _w28 = wr_b(p, 28, 125) in
  let _wz = wr_b(p, 29, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _w20 + _w24 + _w28 + _wz) & 0);

effect(mmap)
fn ps_95(p:int) -> int =
  let _w0 = wr32(p, 0, 1718379891) in
  let _w4 = wr32(p, 4, 1953719668) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_96(p:int) -> int =
  let _w0 = wr32(p, 0, 1702047021) in
  let _w4 = wr32(p, 4, 1702127212) in
  let _w8 = wr_b(p, 8, 115) in
  let _w9 = wr_b(p, 9, 116) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_97(p:int) -> int =
  let _w0 = wr32(p, 0, 1801678701) in
  let _w4 = wr32(p, 4, 1919251245) in
  let _w8 = wr_b(p, 8, 118) in
  let _w9 = wr_b(p, 9, 101) in
  let _w10 = wr_b(p, 10, 114) in
  let _wz = wr_b(p, 11, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _w10 + _wz) & 0);

effect(mmap)
fn ps_98(p:int) -> int =
  let _w0 = wr32(p, 0, 1936942451) in
  let _w4 = wr_b(p, 4, 105) in
  let _w5 = wr_b(p, 5, 111) in
  let _w6 = wr_b(p, 6, 110) in
  let _wz = wr_b(p, 7, 0) in p + ((_w0 + _w4 + _w5 + _w6 + _wz) & 0);

effect(mmap)
fn ps_99(p:int) -> int =
  let _w0 = wr32(p, 0, 762213746) in
  let _w4 = wr32(p, 4, 1701015151) in
  let _wz = wr_b(p, 8, 0) in p + ((_w0 + _w4 + _wz) & 0);

effect(mmap)
fn ps_100(p:int) -> int =
  let _w0 = wr32(p, 0, 1953261926) in
  let _w4 = wr32(p, 4, 1697477221) in
  let _w8 = wr_b(p, 8, 110) in
  let _w9 = wr_b(p, 9, 118) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_101(p:int) -> int =
  let _w0 = wr32(p, 0, 1835102822) in
  let _w4 = wr32(p, 4, 1852386661) in
  let _w8 = wr32(p, 8, 1634301033) in
  let _w12 = wr32(p, 12, 1702521196) in
  let _w16 = wr_b(p, 16, 100) in
  let _wz = wr_b(p, 17, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w16 + _wz) & 0);

effect(mmap)
fn ps_102(p:int) -> int =
  let _w0 = wr32(p, 0, 1835102822) in
  let _w4 = wr32(p, 4, 1852386661) in
  let _w8 = wr_b(p, 8, 105) in
  let _w9 = wr_b(p, 9, 116) in
  let _wz = wr_b(p, 10, 0) in p + ((_w0 + _w4 + _w8 + _w9 + _wz) & 0);

effect(mmap)
fn ps_103(p:int) -> int =
  let _w0 = wr32(p, 0, 1835102822) in
  let _w4 = wr32(p, 4, 1701981541) in
  let _w8 = wr_b(p, 8, 113) in
  let _wz = wr_b(p, 9, 0) in p + ((_w0 + _w4 + _w8 + _wz) & 0);

effect(mmap)
fn ps_104(p:int) -> int =
  let _w0 = wr32(p, 0, 1835102822) in
  let _w4 = wr32(p, 4, 1869884773) in
  let _w8 = wr32(p, 8, 762539119) in
  let _w12 = wr32(p, 12, 1819042147) in
  let _wz = wr_b(p, 16, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_105(p:int) -> int =
  let _w0 = wr32(p, 0, 1768710518) in
  let _w4 = wr32(p, 4, 1702125924) in
  let _w8 = wr32(p, 8, 1735617837) in
  let _wz = wr_b(p, 12, 0) in p + ((_w0 + _w4 + _w8 + _wz) & 0);

effect(mmap)
fn ps_106(p:int) -> int =
  let _w0 = wr32(p, 0, 1768710518) in
  let _w4 = wr32(p, 4, 1702125924) in
  let _w8 = wr32(p, 8, 1818846765) in
  let _w12 = wr_b(p, 12, 101) in
  let _wz = wr_b(p, 13, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _wz) & 0);

effect(mmap)
fn ps_107(p:int) -> int =
  let _w0 = wr32(p, 0, 1768710518) in
  let _w4 = wr32(p, 4, 1702125924) in
  let _w8 = wr32(p, 8, 1920234285) in
  let _w12 = wr_b(p, 12, 101) in
  let _w13 = wr_b(p, 13, 97) in
  let _w14 = wr_b(p, 14, 109) in
  let _wz = wr_b(p, 15, 0) in p + ((_w0 + _w4 + _w8 + _w12 + _w13 + _w14 + _wz) & 0);

effect(mmap)
fn init_pool_0(m:int) -> int =
  let _s0 = ps_0(m + 2184000) in
  let _s1 = ps_1(m + 2184256) in
  let _s2 = ps_2(m + 2184512) in
  let _s3 = ps_3(m + 2184768) in
  let _s4 = ps_4(m + 2185024) in
  let _s5 = ps_5(m + 2185280) in
  let _s6 = ps_6(m + 2185536) in
  let _s7 = ps_7(m + 2185792) in
  let _s8 = ps_8(m + 2186048) in
  let _s9 = ps_9(m + 2186304) in
  let _s10 = ps_10(m + 2186560) in
  let _s11 = ps_11(m + 2186816) in
  let _s12 = ps_12(m + 2187072) in
  let _s13 = ps_13(m + 2187328) in
  let _s14 = ps_14(m + 2187584) in
  let _s15 = ps_15(m + 2187840) in
  (_s0 ^ _s1 ^ _s2 ^ _s3 ^ _s4 ^ _s5 ^ _s6 ^ _s7 ^ _s8 ^ _s9 ^ _s10 ^ _s11 ^ _s12 ^ _s13 ^ _s14 ^ _s15) & 0;

effect(mmap)
fn init_pool_1(m:int) -> int =
  let _s16 = ps_16(m + 2188096) in
  let _s17 = ps_17(m + 2188352) in
  let _s18 = ps_18(m + 2188608) in
  let _s19 = ps_19(m + 2188864) in
  let _s20 = ps_20(m + 2189120) in
  let _s21 = ps_21(m + 2189376) in
  let _s22 = ps_22(m + 2189632) in
  let _s23 = ps_23(m + 2189888) in
  let _s24 = ps_24(m + 2190144) in
  let _s25 = ps_25(m + 2190400) in
  let _s26 = ps_26(m + 2190656) in
  let _s27 = ps_27(m + 2190912) in
  let _s28 = ps_28(m + 2191168) in
  let _s29 = ps_29(m + 2191424) in
  let _s30 = ps_30(m + 2191680) in
  let _s31 = ps_31(m + 2191936) in
  (_s16 ^ _s17 ^ _s18 ^ _s19 ^ _s20 ^ _s21 ^ _s22 ^ _s23 ^ _s24 ^ _s25 ^ _s26 ^ _s27 ^ _s28 ^ _s29 ^ _s30 ^ _s31) & 0;

effect(mmap)
fn init_pool_2(m:int) -> int =
  let _s32 = ps_32(m + 2192192) in
  let _s33 = ps_33(m + 2192448) in
  let _s34 = ps_34(m + 2192704) in
  let _s35 = ps_35(m + 2192960) in
  let _s36 = ps_36(m + 2193216) in
  let _s37 = ps_37(m + 2193472) in
  let _s38 = ps_38(m + 2193728) in
  let _s39 = ps_39(m + 2193984) in
  let _s40 = ps_40(m + 2194240) in
  let _s41 = ps_41(m + 2194496) in
  let _s42 = ps_42(m + 2194752) in
  let _s43 = ps_43(m + 2195008) in
  let _s44 = ps_44(m + 2195264) in
  let _s45 = ps_45(m + 2195520) in
  let _s46 = ps_46(m + 2195776) in
  let _s47 = ps_47(m + 2196032) in
  (_s32 ^ _s33 ^ _s34 ^ _s35 ^ _s36 ^ _s37 ^ _s38 ^ _s39 ^ _s40 ^ _s41 ^ _s42 ^ _s43 ^ _s44 ^ _s45 ^ _s46 ^ _s47) & 0;

effect(mmap)
fn init_pool_3(m:int) -> int =
  let _s48 = ps_48(m + 2196288) in
  let _s49 = ps_49(m + 2196544) in
  let _s50 = ps_50(m + 2196800) in
  let _s51 = ps_51(m + 2197056) in
  let _s52 = ps_52(m + 2197312) in
  let _s53 = ps_53(m + 2197568) in
  let _s54 = ps_54(m + 2197824) in
  let _s55 = ps_55(m + 2198080) in
  let _s56 = ps_56(m + 2198336) in
  let _s57 = ps_57(m + 2198592) in
  let _s58 = ps_58(m + 2198848) in
  let _s59 = ps_59(m + 2199104) in
  let _s60 = ps_60(m + 2199360) in
  let _s61 = ps_61(m + 2199616) in
  let _s62 = ps_62(m + 2199872) in
  let _s63 = ps_63(m + 2200128) in
  (_s48 ^ _s49 ^ _s50 ^ _s51 ^ _s52 ^ _s53 ^ _s54 ^ _s55 ^ _s56 ^ _s57 ^ _s58 ^ _s59 ^ _s60 ^ _s61 ^ _s62 ^ _s63) & 0;

effect(mmap)
fn init_pool_4(m:int) -> int =
  let _s64 = ps_64(m + 2200384) in
  let _s65 = ps_65(m + 2200640) in
  let _s66 = ps_66(m + 2200896) in
  let _s67 = ps_67(m + 2201152) in
  let _s68 = ps_68(m + 2201408) in
  let _s69 = ps_69(m + 2201664) in
  let _s70 = ps_70(m + 2201920) in
  let _s71 = ps_71(m + 2202176) in
  let _s72 = ps_72(m + 2202432) in
  let _s73 = ps_73(m + 2202688) in
  let _s74 = ps_74(m + 2202944) in
  let _s75 = ps_75(m + 2203200) in
  let _s76 = ps_76(m + 2203456) in
  let _s77 = ps_77(m + 2203712) in
  let _s78 = ps_78(m + 2203968) in
  let _s79 = ps_79(m + 2204224) in
  (_s64 ^ _s65 ^ _s66 ^ _s67 ^ _s68 ^ _s69 ^ _s70 ^ _s71 ^ _s72 ^ _s73 ^ _s74 ^ _s75 ^ _s76 ^ _s77 ^ _s78 ^ _s79) & 0;

effect(mmap)
fn init_pool_5(m:int) -> int =
  let _s80 = ps_80(m + 2204480) in
  let _s81 = ps_81(m + 2204736) in
  let _s82 = ps_82(m + 2204992) in
  let _s83 = ps_83(m + 2205248) in
  let _s84 = ps_84(m + 2205504) in
  let _s85 = ps_85(m + 2205760) in
  let _s86 = ps_86(m + 2206016) in
  let _s87 = ps_87(m + 2206272) in
  let _s88 = ps_88(m + 2206528) in
  let _s89 = ps_89(m + 2206784) in
  let _s90 = ps_90(m + 2207040) in
  let _s91 = ps_91(m + 2207296) in
  let _s92 = ps_92(m + 2207552) in
  let _s93 = ps_93(m + 2207808) in
  let _s94 = ps_94(m + 2208064) in
  let _s95 = ps_95(m + 2208320) in
  (_s80 ^ _s81 ^ _s82 ^ _s83 ^ _s84 ^ _s85 ^ _s86 ^ _s87 ^ _s88 ^ _s89 ^ _s90 ^ _s91 ^ _s92 ^ _s93 ^ _s94 ^ _s95) & 0;

effect(mmap)
fn init_pool_6(m:int) -> int =
  let _s96 = ps_96(m + 2208576) in
  let _s97 = ps_97(m + 2208832) in
  let _s98 = ps_98(m + 2209088) in
  let _s99 = ps_99(m + 2209344) in
  let _s100 = ps_100(m + 2209600) in
  let _s101 = ps_101(m + 2209856) in
  let _s102 = ps_102(m + 2210112) in
  let _s103 = ps_103(m + 2210368) in
  let _s104 = ps_104(m + 2210624) in
  let _s105 = ps_105(m + 2210880) in
  let _s106 = ps_106(m + 2211136) in
  let _s107 = ps_107(m + 2211392) in
  (_s96 ^ _s97 ^ _s98 ^ _s99 ^ _s100 ^ _s101 ^ _s102 ^ _s103 ^ _s104 ^ _s105 ^ _s106 ^ _s107) & 0;

effect(mmap)
fn init_str_pool(m:int) -> int =
  let _p0 = init_pool_0(m) in
  let _p1 = init_pool_1(m) in
  let _p2 = init_pool_2(m) in
  let _p3 = init_pool_3(m) in
  let _p4 = init_pool_4(m) in
  let _p5 = init_pool_5(m) in
  let _p6 = init_pool_6(m) in
  (_p0 ^ _p1 ^ _p2 ^ _p3 ^ _p4 ^ _p5 ^ _p6) & 0;


// ---- String helpers ----
effect(mmap)
fn slen_step(c:int, _it_i:int) -> int =
  let done = rd64(c, 24) in
  (done != 0) ? c :
  let p = rd64(c, 0) in
  let i = rd64(c, 8) in
  let cap = rd64(c, 16) in
  (i >= cap) ? wr64(c, 24, 1) :
  (buf_byte(p, i) == 0) ? wr64(c, 24, 1) :
  wr64(c, 8, i + 1);

effect(mmap)
fn slen(p:int, cap:int, m:int) -> int =
  (p == 0) ? 0 :
  let c = o_tmp(m) in
  let c0 = wr64(wr64(wr64(wr64(c, 0, p), 8, 0), 16, cap), 24, 0) in
  let cf = iterate(slen_step, cap, c0) in
  rd64(cf, 8);

effect(mmap)
fn sn_eq_step(c:int, _it_i:int) -> int =
  (rd64(c, 40) != 0) ? c :
  let a = rd64(c, 0) in
  let b = rd64(c, 8) in
  let i = rd64(c, 16) in
  let n = rd64(c, 24) in
  (i >= n) ? wr64(c, 40, 1) :
  (buf_byte(a, i) != buf_byte(b, i)) ? wr64(wr64(c, 32, 0), 40, 1) :
  wr64(c, 16, i + 1);

effect(mmap)
fn sn_eq(a:int, al:int, b:int, bl:int, m:int) -> int =
  (al != bl) ? 0 :
  (al == 0) ? 1 :
  let c = o_tmp(m) + 64 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, a), 8, b), 16, 0), 24, al), 32, 1), 40, 0) in
  rd64(iterate(sn_eq_step, al, c0), 32);

effect(mmap)
fn cstr_eq(a:int, b:int, bl:int, m:int) -> int =
  (a == 0) ? 0 :
  let al = slen(a, 65536, m) in
  sn_eq(a, al, b, bl, m);

effect(mmap)
fn sn_prefix(a:int, al:int, p:int, pl:int, m:int) -> int =
  (al < pl) ? 0 :
  sn_eq(a, pl, p, pl, m);

// ---- Low-level I/O helpers ----
effect(write, mmap)
fn write_all_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let fd = rd64(c, 0) in
  let p = rd64(c, 8) in
  let off = rd64(c, 16) in
  let n = rd64(c, 24) in
  (off >= n) ? wr64(c, 32, 1) :
  let r = sys_write(fd, p + off, n - off) in
  (r <= 0) ? wr64(c, 32, 1) :
  wr64(c, 16, off + r);

effect(write, mmap)
fn write_all(fd:int, p:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let c = o_tmp(m) + 128 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, p), 16, 0), 24, n), 32, 0) in
  let cf = iterate(write_all_step, 4096, c0) in
  rd64(cf, 16);

effect(write, mmap)
fn w_s(fd:int, s:int, n:int, m:int) -> int = write_all(fd, s, n, m);

effect(write, mmap)
fn out_s(s:int, n:int, m:int) -> int = write_all(1, s, n, m);

effect(write, mmap)
fn err_s(s:int, n:int, m:int) -> int = write_all(2, s, n, m);

effect(mmap)
fn u64_fmt_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let v = rd64(c, 0) in
  let n = rd64(c, 8) in
  let dst = rd64(c, 16) in
  (v == 0) ? wr64(c, 24, 1) :
  let d = v % 10 in
  let _ub = wr_b(dst, n, 48 + d) in
  wr64(wr64(c, 0, v / 10), 8, n + 1 + (_ub & 0));

effect(mmap)
fn u64_rev_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let i = rd64(c, 0) in
  let n = rd64(c, 8) in
  let src = rd64(c, 16) in
  let dst = rd64(c, 32) in
  (i >= n) ? wr64(c, 24, 1) :
  let _ur = wr_b(dst, i, buf_byte(src, n - 1 - i)) in
  wr64(c, 0, i + 1 + (_ur & 0));

effect(write, mmap)
fn out_u64_fd(fd:int, v:int, m:int) -> int =
  let nb = o_num(m) in
  (v == 0) ?
    let _z = wr_b(nb, 0, 48) in write_all(fd, nb, 1 + (_z & 0), m)
  :
    let c = o_tmp(m) + 192 in
    let c0 = wr64(wr64(wr64(wr64(c, 0, v), 8, 0), 16, nb + 32), 24, 0) in
    let cf = iterate(u64_fmt_step, 24, c0) in
    let n = rd64(cf, 8) in
    let r0 = wr64(wr64(wr64(wr64(wr64(c, 0, 0), 8, n), 16, nb + 32), 24, 0), 32, nb) in
    let _rf = iterate(u64_rev_step, 24, r0) in
    write_all(fd, nb, n + (_rf & 0), m);

effect(write, mmap)
fn out_i64_fd(fd:int, v:int, m:int) -> int =
  (v < 0) ?
    let _wm = sys_write(fd, "-", 1) in
    let mag = (0 - (v + 1)) + 1 in
    out_u64_fd(fd, mag, m) + (_wm & 0)
  : out_u64_fd(fd, v, m);

fn hex_ch(n:int) -> int =
  let x = n & 15 in (x < 10) ? (48 + x) : (87 + x);

effect(write, mmap)
fn json_str_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let fd = rd64(c, 0) in
  let s = rd64(c, 8) in
  let i = rd64(c, 16) in
  let n = rd64(c, 24) in
  let m = rd64(c, 40) in
  (i >= n) ? wr64(c, 32, 1) :
  let ch = buf_byte(s, i) in
  let eb = o_esc(m) in
  let _w =
    (ch == 34) ? sys_write(fd, "\\\"", 2) :
    (ch == 92) ? sys_write(fd, "\\\\", 2) :
    (ch == 10) ? sys_write(fd, "\\n", 2) :
    (ch == 13) ? sys_write(fd, "\\r", 2) :
    (ch == 9)  ? sys_write(fd, "\\t", 2) :
    (ch < 32)  ?
      let _e = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(eb, 0, 92), 1, 117), 2, 48), 3, 48), 4, hex_ch(ch >> 4)), 5, hex_ch(ch)) in
      write_all(fd, eb, 6 + (_e & 0), m)
    :
      let _e = wr_b(eb, 0, ch) in write_all(fd, eb, 1 + (_e & 0), m)
  in wr64(c, 16, i + 1 + (_w & 0));

effect(write, mmap)
fn out_json_str_fd(fd:int, s:int, n:int, m:int) -> int =
  let _q1 = sys_write(fd, "\"", 1) in
  let c = o_tmp(m) + 256 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, s), 16, 0), 24, n), 32, 0), 40, m) in
  let _cf = iterate(json_str_step, n + 1, c0) in
  let _q2 = sys_write(fd, "\"", 1) in
  (_q1 + _q2 + _cf) & 0;

effect(write, mmap)
fn out_json_cstr_fd(fd:int, s:int, m:int) -> int =
  (s == 0) ? out_json_str_fd(fd, (m + 2184000), 0, m) :
  out_json_str_fd(fd, s, slen(s, 262144, m), m);

// ---- Integer parsers ----
effect(mmap)
fn parse_u64_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let s = rd64(c, 0) in
  let i = rd64(c, 8) in
  let v = rd64(c, 16) in
  let ok = rd64(c, 24) in
  let ch = buf_byte(s, i) in
  (ch == 0) ? wr64(c, 32, 1) :
  (ch < 48 || ch > 57) ? wr64(wr64(c, 24, 0), 32, 1) :
  let d = ch - 48 in
  (v > (9007199254740991 - d) / 10) ? wr64(wr64(c, 24, 0), 32, 1) :
  wr64(wr64(c, 8, i + 1), 16, v * 10 + d);

effect(mmap)
fn parse_u64_allow_zero(s:int, m:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0) ? (0 - 1) :
  let c = o_tmp(m) + 320 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, s), 8, 0), 16, 0), 24, 1), 32, 0) in
  let cf = iterate(parse_u64_step, 32, c0) in
  (rd64(cf, 24) == 0 || rd64(cf, 32) == 0) ? (0 - 1) : rd64(cf, 16);

effect(mmap)
fn parse_pos_u64(s:int, m:int) -> int =
  let v = parse_u64_allow_zero(s, m) in
  (v <= 0) ? (0 - 1) : v;

// ---- Env filter ----
effect(mmap)
fn is_allowed_env_key(k:int, kl:int, m:int) -> int =
  (sn_eq(k, kl, (m + 2184256), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2184512), 7, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2184768), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2185024), 5, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2185280), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2185536), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2185792), 6, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2186048), 3, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2186304), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2186560), 4, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2186816), 6, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2187072), 8, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2187328), 8, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2187584), 12, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2187840), 8, m) != 0) ? 1 :
  (sn_eq(k, kl, (m + 2188096), 11, m) != 0) ? 1 :
  (sn_prefix(k, kl, (m + 2188352), 8, m) != 0) ? 1 :
  (sn_prefix(k, kl, (m + 2188608), 4, m) != 0) ? 1 : 0;

effect(mmap)
fn find_eq_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let s = rd64(c, 0) in
  let i = rd64(c, 8) in
  let n = rd64(c, 16) in
  (i >= n) ? wr64(c, 24, 1) :
  (buf_byte(s, i) == 61) ? wr64(c, 24, 1) :
  wr64(c, 8, i + 1);

effect(mmap)
fn is_safe_env_line(line:int, len:int, m:int) -> int =
  let c = o_tmp(m) + 384 in
  let c0 = wr64(wr64(wr64(wr64(c, 0, line), 8, 0), 16, len), 24, 0) in
  let eq = rd64(iterate(find_eq_step, len, c0), 8) in
  (eq == 0 || eq >= len) ? 0 :
  (is_allowed_env_key(line, eq, m) == 0) ? 0 :
  let vl = len - (eq + 1) in
  (vl >= 2 && buf_byte(line, eq + 1) == 40 && buf_byte(line, eq + 2) == 41) ? 0 : 1;

// ---- File I/O helpers (O_RDONLY | O_NOFOLLOW = 0400000 = 131072) ----
effect(fstat, read, close, mmap)
fn read_all_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let fd = rd64(c, 0) in
  let buf = rd64(c, 8) in
  let got = rd64(c, 16) in
  let cap = rd64(c, 24) in
  (got >= cap) ? wr64(c, 32, 1) :
  let n = sys_read(fd, buf + got, cap - got) in
  (n < 0) ? wr64(wr64(c, 40, 1), 32, 1) :
  (n == 0) ? wr64(c, 32, 1) :
  wr64(c, 16, got + n);

effect(fstat, read, close, mmap)
fn read_all_fd(fd:int, buf:int, cap:int, m:int) -> int =
  let c = o_tmp(m) + 448 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, buf), 16, 0), 24, cap), 32, 0), 40, 0) in
  let cf = iterate(read_all_step, 8192, c0) in
  (rd64(cf, 40) != 0) ? (0 - 1) : rd64(cf, 16);

// Returns fd (>=0) and writes size to size_out_ptr; -1 on failure/symlink/non-regular
effect(openat, fstat, read, close, mmap)
fn open_regular_nofollow(path:int, size_out:int, m:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  (fd < 0) ? (0 - 1) :
  let st = o_st(m) in
  let fr = sys_fstat(fd, st) in
  (fr < 0) ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let mode = rd32(st, 24) in
  let sz = rd64(st, 48) in
  ((mode & 61440) != 32768 || sz < 0 || sz > 1048576) ?
    (let _c = sys_close(fd) in (0 - 1) + (_c & 0))
  :
    let _sz = wr64(size_out, 0, sz) in fd + (_sz & 0);

// ---- Strict JSON scanner & JSON-RPC 2.0 validator ----
// cur layout: +0=s, +8=len, +16=pos, +24=err_ptr, +32=err_len, +40=m
// ri layout: +0=kind, +8=id_is_str, +16=id_num, +24=id_s0, +32=id_sl,
//            +40=method_s0, +48=method_sl, +56=err_code, +64=err_has_msg, +72=err_ptr, +80=err_len

effect(mmap)
fn j_set_err(cur:int, p:int, n:int) -> int =
  wr64(wr64(cur, 24, p), 32, n);

effect(mmap)
fn j_skip_ws_step(cur:int, _it_i:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let pos = rd64(cur, 16) in
  (pos >= len) ? cur :
  let ch = buf_byte(s, pos) in
  (ch == 32 || ch == 9 || ch == 13 || ch == 10) ? wr64(cur, 16, pos + 1) : cur;

effect(mmap)
fn j_skip_ws(cur:int) -> int = iterate(j_skip_ws_step, 256, cur);

fn is_hex(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : (ch >= 97 && ch <= 102) ? 1 : (ch >= 65 && ch <= 70) ? 1 : 0;

effect(mmap)
fn j_str_step(c:int, _it_i:int) -> int =
  (rd64(c, 16) != 0) ? c :
  let cur = rd64(c, 0) in
  let m = rd64(cur, 40) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let pos = rd64(cur, 16) in
  (pos >= len) ?
    let _e = j_set_err(cur, (m + 2188864), 19) in
    wr64(wr64(c, 8, 0), 16, 1)
  :
  let ch = buf_byte(s, pos) in
  let cur = wr64(cur, 16, pos + 1) in
  (ch == 34) ? wr64(wr64(c, 8, 1), 16, 1 + (cur & 0)) :
  (ch < 32) ?
    let _e = j_set_err(cur, (m + 2189120), 22) in
    wr64(wr64(c, 8, 0), 16, 1 + ((_e + cur) & 0))
  :
  (ch == 92) ?
    let p2 = pos + 1 in
    (p2 >= len) ?
      let _e = j_set_err(cur, (m + 2189376), 19) in
      wr64(wr64(c, 8, 0), 16, 1)
    :
    let e = buf_byte(s, p2) in
    let cur = wr64(cur, 16, p2 + 1) in
    (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ? c :
    (e == 117) ?
      (p2 + 5 > len) ?
        let _e = j_set_err(cur, (m + 2189632), 18) in
        wr64(wr64(c, 8, 0), 16, 1)
      :
      let ok4 = is_hex(buf_byte(s, p2 + 1)) & is_hex(buf_byte(s, p2 + 2)) &
                is_hex(buf_byte(s, p2 + 3)) & is_hex(buf_byte(s, p2 + 4)) in
      (ok4 == 0) ?
        let _e = j_set_err(cur, (m + 2189632), 18) in
        wr64(wr64(c, 8, 0), 16, 1)
      :
        let cur = wr64(cur, 16, p2 + 5) in c + (cur & 0)
    :
      let _e = j_set_err(cur, (m + 2189888), 14) in
      wr64(wr64(c, 8, 0), 16, 1 + (_e & 0))
  : c + (cur & 0);

// On success returns 1, writes s0 to out0, sl to out1
effect(mmap)
fn j_parse_string_span(cur:int, out0:int, out1:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let pos = rd64(cur, 16) in
  let m = rd64(cur, 40) in
  (pos >= len || buf_byte(s, pos) != 34) ?
    let _e = j_set_err(cur, (m + 2190144), 15) in (_e & 0)
  :
  let s0 = pos + 1 in
  let cur = wr64(cur, 16, s0) in
  let lc = o_tmp(m) + 512 in
  let lc0 = wr64(wr64(wr64(lc, 0, cur), 8, 0), 16, 0) in
  let lcf = iterate(j_str_step, len + 1, lc0) in
  (rd64(lcf, 8) == 0) ? 0 :
  let _a = wr64(out0, 0, s0) in
  let _b = wr64(out1, 0, (rd64(cur, 16) - 1) - s0) in
  1 + ((_a + _b + cur + lcf) & 0);

effect(mmap)
fn j_digits_step(cur:int, _it_i:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let pos = rd64(cur, 16) in
  (pos >= len) ? cur :
  let ch = buf_byte(s, pos) in
  (ch >= 48 && ch <= 57) ? wr64(cur, 16, pos + 1) : cur;

effect(mmap)
fn j_num_i64_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let s = rd64(c, 0) in
  let k = rd64(c, 8) in
  let end = rd64(c, 16) in
  let mag = rd64(c, 24) in
  (k >= end) ? wr64(c, 32, 1) :
  let d = buf_byte(s, k) - 48 in
  (mag > (9223372036854775807 - d) / 10) ? wr64(wr64(c, 40, 1), 32, 1) :
  wr64(wr64(c, 8, k + 1), 24, mag * 10 + d);

// Returns 1 on valid JSON number; sets is_int_out (0/1) and val_out if non-zero
effect(mmap)
fn j_parse_number_i64(cur:int, is_int_out:int, val_out:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let start = rd64(cur, 16) in
  let neg = (start < len && buf_byte(s, start) == 45) ? 1 : 0 in
  let p1 = start + neg in
  let cur = wr64(cur, 16, p1) in
  (p1 >= len) ? (let _e = j_set_err(cur, (m + 2190400), 14) in (_e & 0)) :
  let ch0 = buf_byte(s, p1) in
  let ok_int =
    (ch0 == 48) ?
      let p2 = p1 + 1 in
      let cur = wr64(cur, 16, p2) in
      (p2 < len && buf_byte(s, p2) >= 48 && buf_byte(s, p2) <= 57) ?
        (let _e = j_set_err(cur, (m + 2190656), 19) in (_e & 0)) : 1
    : (ch0 >= 49 && ch0 <= 57) ?
      let _c = iterate(j_digits_step, 1024, cur) in 1 + (_c & 0)
    : (let _e = j_set_err(cur, (m + 2190400), 14) in (_e & 0)) in
  (ok_int == 0) ? 0 :
  let pf = rd64(cur, 16) in
  let has_frac = (pf < len && buf_byte(s, pf) == 46) ? 1 : 0 in
  let ok_frac =
    (has_frac == 0) ? 1 :
    let pf1 = pf + 1 in
    let cur = wr64(cur, 16, pf1) in
    (pf1 >= len || buf_byte(s, pf1) < 48 || buf_byte(s, pf1) > 57) ?
      (let _e = j_set_err(cur, (m + 2190912), 19) in (_e & 0))
    : let _c = iterate(j_digits_step, 1024, cur) in 1 + (_c & 0) in
  (ok_frac == 0) ? 0 :
  let pe = rd64(cur, 16) in
  let has_exp = (pe < len && (buf_byte(s, pe) == 101 || buf_byte(s, pe) == 69)) ? 1 : 0 in
  let ok_exp =
    (has_exp == 0) ? 1 :
    let pe1 = pe + 1 in
    let pe2 = (pe1 < len && (buf_byte(s, pe1) == 43 || buf_byte(s, pe1) == 45)) ? (pe1 + 1) : pe1 in
    let cur = wr64(cur, 16, pe2) in
    (pe2 >= len || buf_byte(s, pe2) < 48 || buf_byte(s, pe2) > 57) ?
      (let _e = j_set_err(cur, (m + 2191168), 18) in (_e & 0))
    : let _c = iterate(j_digits_step, 1024, cur) in 1 + (_c & 0) in
  (ok_exp == 0) ? 0 :
  (is_int_out == 0) ? 1 :
  (has_frac != 0 || has_exp != 0) ? (let _io = wr64(is_int_out, 0, 0) in 1 + (_io & 0)) :
  let nc = o_tmp(m) + 576 in
  let nc0 = wr64(wr64(wr64(wr64(wr64(wr64(nc, 0, s), 8, start + neg), 16, rd64(cur, 16)), 24, 0), 32, 0), 40, 0) in
  let ncf = iterate(j_num_i64_step, 64, nc0) in
  (rd64(ncf, 40) != 0) ? (let _io = wr64(is_int_out, 0, 0) in 1 + (_io & 0)) :
  let mag = rd64(ncf, 24) in
  let _a = wr64(is_int_out, 0, 1) in
  let _b = wr64(val_out, 0, (neg != 0) ? (0 - mag) : mag) in
  1 + ((_a + _b + cur) & 0);

// Iterative JSON value skipper using explicit stack at o_jstk(m)
// Stack frame value: 1=expect_obj_key_or_end, 2=expect_obj_comma_or_end, 3=expect_arr_val_or_end, 4=expect_arr_comma_or_end
// Ctx at o_tmp(m)+640: +0=cur, +8=sp, +16=want_val (1/0), +24=ok, +32=done
effect(mmap)
