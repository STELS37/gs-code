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
fn j_skip_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let cur = rd64(c, 0) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let stk = o_jstk(m) in
  let sp = rd64(c, 8) in
  let wv = rd64(c, 16) in
  let cur = j_skip_ws(cur) in
  let pos = rd64(cur, 16) in
  (wv != 0) ?
    (sp > 32) ? (let _e = j_set_err(cur, (m + 2191424), 18) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2191680), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 34) ?
      let o0 = o_tmp(m) + 704 in
      let o1 = o_tmp(m) + 712 in
      (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
      (sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(c, 16, 0)
    : (ch == 123) ?
      let cur = wr64(cur, 16, pos + 1) in
      let cur = j_skip_ws(cur) in
      let p2 = rd64(cur, 16) in
      (p2 < len && buf_byte(s, p2) == 125) ?
        let cur = wr64(cur, 16, p2 + 1) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      :
        let _s = wr64(stk, sp * 8, 1) in
        wr64(wr64(c, 8, sp + 1), 16, 0) + (_s & 0)
    : (ch == 91) ?
      let cur = wr64(cur, 16, pos + 1) in
      let cur = j_skip_ws(cur) in
      let p2 = rd64(cur, 16) in
      (p2 < len && buf_byte(s, p2) == 93) ?
        let cur = wr64(cur, 16, p2 + 1) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      :
        let _s = wr64(stk, sp * 8, 3) in
        wr64(wr64(c, 8, sp + 1), 16, 1) + (_s & 0)
    : (ch == 116) ?
      (pos + 4 <= len && sn_eq(s + pos, 4, (m + 2191936), 4, m) != 0) ?
        let cur = wr64(cur, 16, pos + 4) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 102) ?
      (pos + 5 <= len && sn_eq(s + pos, 5, (m + 2192448), 5, m) != 0) ?
        let cur = wr64(cur, 16, pos + 5) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 110) ?
      (pos + 4 <= len && sn_eq(s + pos, 4, (m + 2192704), 4, m) != 0) ?
        let cur = wr64(cur, 16, pos + 4) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 45 || (ch >= 48 && ch <= 57)) ?
      (j_parse_number_i64(cur, 0, 0) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
      (sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)
    : (let _e = j_set_err(cur, (m + 2192960), 16) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  // wv == 0: check stack top
  (sp <= 0) ? wr64(wr64(c, 24, 1), 32, 1) :
  let top = rd64(stk, (sp - 1) * 8) in
  (top == 1) ?
    // expect object key + ':' + value
    let o0 = o_tmp(m) + 704 in
    let o1 = o_tmp(m) + 712 in
    (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
    let cur = j_skip_ws(cur) in
    let p2 = rd64(cur, 16) in
    (p2 >= len || buf_byte(s, p2) != 58) ?
      (let _e = j_set_err(cur, (m + 2193216), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    :
      let cur = wr64(cur, 16, p2 + 1) in
      let _s = wr64(stk, (sp - 1) * 8, 2) in
      wr64(c, 16, 1) + ((cur + _s) & 0)
  : (top == 2) ?
    // expect ',' or '}'
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2193472), 19) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 125) ?
      let cur = wr64(cur, 16, pos + 1) in
      ((sp - 1 == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(wr64(c, 8, sp - 1), 16, 0)) + (cur & 0)
    : (ch == 44) ?
      let cur = wr64(cur, 16, pos + 1) in
      let stk = wr64(stk, (sp - 1) * 8, 1) in
      wr64(c, 16, 0) + ((cur + stk) & 0)
    : (let _e = j_set_err(cur, (m + 2193728), 23) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  : (top == 3) ?
    // array: just finished an element -> expect ',' or ']'
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2193984), 18) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 93) ?
      let cur = wr64(cur, 16, pos + 1) in
      ((sp - 1 == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(wr64(c, 8, sp - 1), 16, 0)) + (cur & 0)
    : (ch == 44) ?
      let cur = wr64(cur, 16, pos + 1) in
      wr64(c, 16, 1) + (cur & 0)
    : (let _e = j_set_err(cur, (m + 2194240), 25) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  : wr64(wr64(c, 24, 0), 32, 1);

effect(mmap)
fn j_skip_value(cur:int, init_depth:int) -> int =
  let m = rd64(cur, 40) in
  let c = o_tmp(m) + 640 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, cur), 8, 0), 16, 1), 24, 0), 32, 0) in
  let cf = iterate(j_skip_step, 1024, c0) in
  (rd64(cf, 32) == 0) ? 0 : rd64(cf, 24) + (init_depth & 0);

effect(mmap)
fn validate_raw_json_obj(s:int, m:int) -> int =
  let len = slen(s, 262144, m) in
  let cur0 = o_cur(m) in
  let cur1 = wr64(wr64(wr64(wr64(wr64(wr64(cur0, 0, s), 8, len), 16, 0), 24, 0), 32, 0), 40, m) in
  let cur2 = j_skip_ws(cur1) in
  let pos = rd64(cur2, 16) in
  (pos >= len || buf_byte(s, pos) != 123) ? 0 :
  let sv = j_skip_value(cur2, 0) in
  (sv == 0) ? 0 :
  let cur3 = j_skip_ws(cur2 + (sv & 0)) in
  (rd64(cur3, 16) == len) ? 1 : 0;

// ---- parse_error_obj ----
// ctx at o_tmp(m)+768: +0=cur, +8=got_code, +16=code, +24=has_msg, +32=ok, +40=done
effect(mmap)
fn parse_err_step(c:int, _it_i:int) -> int =
  (rd64(c, 40) != 0) ? c :
  let cur = rd64(c, 0) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let cur = j_skip_ws(cur) in
  let o0 = o_tmp(m) + 704 in
  let o1 = o_tmp(m) + 712 in
  (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 32, 0), 40, 1) :
  let k0 = rd64(o0, 0) in
  let kl = rd64(o1, 0) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 >= len || buf_byte(s, p2) != 58) ?
    (let _e = j_set_err(cur, (m + 2193216), 14) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0))
  :
  let cur = wr64(cur, 16, p2 + 1) in
  let cur = j_skip_ws(cur) in
  let ok_field =
    (sn_eq(s + k0, kl, (m + 2194496), 4, m) != 0) ?
      let p3 = rd64(cur, 16) in
      (p3 >= len || (buf_byte(s, p3) != 45 && (buf_byte(s, p3) < 48 || buf_byte(s, p3) > 57))) ?
        (let _e = j_set_err(cur, (m + 2194752), 18) in (_e & 0))
      :
      let ii = o_tmp(m) + 720 in
      let iv = o_tmp(m) + 728 in
      (j_parse_number_i64(cur, ii, iv) == 0 || rd64(ii, 0) == 0) ?
        (let _e = j_set_err(cur, (m + 2194752), 18) in (_e & 0))
      :
        let _gc = wr64(wr64(c, 8, 1), 16, rd64(iv, 0)) in 1 + (_gc & 0)
    : (sn_eq(s + k0, kl, (m + 2195008), 7, m) != 0) ?
      let m0 = o_tmp(m) + 736 in
      let m1 = o_tmp(m) + 744 in
      (j_parse_string_span(cur, m0, m1) == 0) ?
        (let _e = j_set_err(cur, (m + 2195264), 24) in (_e & 0))
      :
        let _hm = wr64(c, 24, 1) in 1 + (_hm & 0)
    : j_skip_value(cur, 2) in
  (ok_field == 0) ? wr64(wr64(c, 32, 0), 40, 1) :
  let cur = j_skip_ws(cur) in
  let p4 = rd64(cur, 16) in
  (p4 >= len) ? (let _e = j_set_err(cur, (m + 2193472), 19) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0)) :
  let ch4 = buf_byte(s, p4) in
  (ch4 == 125) ?
    let cur = wr64(cur, 16, p4 + 1) in
    wr64(wr64(c, 32, 1), 40, 1) + (cur & 0)
  : (ch4 == 44) ?
    let cur = wr64(cur, 16, p4 + 1) in c + (cur & 0)
  : (let _e = j_set_err(cur, (m + 2193728), 23) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0));

effect(mmap)
fn parse_error_obj(cur:int, code_out:int, has_msg_out:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let code_out = wr64(code_out, 0, 0) in
  let has_msg_out = wr64(has_msg_out, 0, 0) in
  let cur = j_skip_ws(cur) in
  let pos = rd64(cur, 16) in
  (pos >= len || buf_byte(s, pos) != 123) ? (let _e = j_set_err(cur, (m + 2195520), 16) in (_e & 0)) :
  let cur = wr64(cur, 16, pos + 1) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 < len && buf_byte(s, p2) == 125) ? (let _e = j_set_err(cur, (m + 2195776), 18) in (_e & 0)) :
  let c = o_tmp(m) + 768 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, cur), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0) in
  let cf = iterate(parse_err_step, 1024, c0) in
  (rd64(cf, 32) == 0) ? 0 :
  (rd64(cf, 8) == 0) ? (let _e = j_set_err(cur, (m + 2195776), 18) in (_e & 0)) :
  let _a = wr64(code_out, 0, rd64(cf, 16)) in
  let _b = wr64(has_msg_out, 0, rd64(cf, 24)) in
  1 + ((_a + _b) & 0);

// ---- validate_jsonrpc_line ----
// ctx at o_tmp(m)+832: +0=cur, +8=ri, +16=flags, +24=ok, +32=done
// flags bits: 1=has_jsonrpc, 2=jsonrpc_ok, 4=has_id, 8=has_method, 16=has_result, 32=has_error
effect(mmap)
fn ri_set_err(ri:int, p:int, n:int) -> int =
  wr64(wr64(ri, 72, p), 80, n);

effect(mmap)
fn rpc_field_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let cur = rd64(c, 0) in
  let ri = rd64(c, 8) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let fl = rd64(c, 16) in
  let cur = j_skip_ws(cur) in
  let o0 = o_tmp(m) + 704 in
  let o1 = o_tmp(m) + 712 in
  (j_parse_string_span(cur, o0, o1) == 0) ?
    (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  let k0 = rd64(o0, 0) in
  let kl = rd64(o1, 0) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 >= len || buf_byte(s, p2) != 58) ?
    (let _e = ri_set_err(ri, (m + 2193216), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  let cur = wr64(cur, 16, p2 + 1) in
  let cur = j_skip_ws(cur) in
  let nfl =
    (sn_eq(s + k0, kl, (m + 2196032), 7, m) != 0) ?
      let v0 = o_tmp(m) + 720 in
      let v1 = o_tmp(m) + 728 in
      (j_parse_string_span(cur, v0, v1) == 0) ?
        (let _e = ri_set_err(ri, (m + 2196288), 23) in (0 - 1) + (_e & 0))
      :
        let is2 = sn_eq(s + rd64(v0, 0), rd64(v1, 0), (m + 2196544), 3, m) in
        (fl | 1 | ((is2 != 0) ? 2 : 0))
    : (sn_eq(s + k0, kl, (m + 2196800), 2, m) != 0) ?
      let p3 = rd64(cur, 16) in
      (p3 >= len) ? (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0)) :
      let ch3 = buf_byte(s, p3) in
      (ch3 == 34) ?
        (j_parse_string_span(cur, ri + 24, ri + 32) == 0) ?
          (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
        : (let _is = wr64(ri, 8, 1) in (fl | 4) + (_is & 0))
      : (ch3 == 45 || (ch3 >= 48 && ch3 <= 57)) ?
        let ii = o_tmp(m) + 720 in
        (j_parse_number_i64(cur, ii, ri + 16) == 0 || rd64(ii, 0) == 0) ?
          (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0))
        : (let _is = wr64(ri, 8, 0) in (fl | 4) + (_is & 0))
      : (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0))
    : (sn_eq(s + k0, kl, (m + 2197312), 6, m) != 0) ?
      (j_parse_string_span(cur, ri + 40, ri + 48) == 0 || rd64(ri, 48) == 0) ?
        (let _e = ri_set_err(ri, (m + 2197568), 14) in (0 - 1) + (_e & 0))
      : (fl | 8)
    : (sn_eq(s + k0, kl, (m + 2197824), 6, m) != 0) ?
      (j_skip_value(cur, 1) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : (fl | 16)
    : (sn_eq(s + k0, kl, (m + 2198080), 5, m) != 0) ?
      (parse_error_obj(cur, ri + 56, ri + 64) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : (fl | 32)
    :
      (j_skip_value(cur, 1) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : fl in
  (nfl < 0) ? wr64(wr64(c, 24, 0), 32, 1) :
  let _fl = wr64(c, 16, nfl) in
  let cur = j_skip_ws(cur) in
  let p4 = rd64(cur, 16) in
  (p4 >= len) ? (let _e = ri_set_err(ri, (m + 2193472), 19) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
  let ch4 = buf_byte(s, p4) in
  (ch4 == 125) ?
    let cur = wr64(cur, 16, p4 + 1) in
    wr64(wr64(c, 24, 1), 32, 1) + ((cur + _fl) & 0)
  : (ch4 == 44) ?
    let cur = wr64(cur, 16, p4 + 1) in c + ((cur + _fl) & 0)
  : (let _e = ri_set_err(ri, (m + 2193728), 23) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0));

effect(mmap)
fn validate_jsonrpc_line(s:int, len:int, ri:int, m:int) -> int =
  let _z = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ri,
    0, 0), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0), 72, 0), 80, 0) in
  let cur0 = o_cur(m) + (_z & 0) in
  let cur1 = wr64(wr64(wr64(wr64(wr64(wr64(cur0, 0, s), 8, len), 16, 0), 24, 0), 32, 0), 40, m) in
  let cur = j_skip_ws(cur1) in
  let pos = rd64(cur, 16) in
  (pos >= len) ? (let _e = ri_set_err(ri, (m + 2198336), 13) in (_e & 0)) :
  (buf_byte(s, pos) != 123) ? (let _e = ri_set_err(ri, (m + 2198592), 15) in (_e & 0)) :
  let cur2 = j_skip_ws(wr64(cur, 16, pos + 1)) in
  let p2 = rd64(cur2, 16) in
  (p2 < len && buf_byte(s, p2) == 125) ? (let _e = ri_set_err(ri, (m + 2198848), 23) in (_e & 0)) :
  let c = o_tmp(m) + 832 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, cur2), 8, ri), 16, 0), 24, 0), 32, 0) in
  let cf = iterate(rpc_field_step, 1024, c0) in
  (rd64(cf, 24) == 0) ? 0 :
  let cur3 = j_skip_ws(cur2 + (cf & 0)) in
  (rd64(cur3, 16) != len) ? (let _e = ri_set_err(ri, (m + 2199104), 16) in (_e & 0)) :
  let fl = rd64(cf, 16) in
  ((fl & 3) != 3) ? (let _e = ri_set_err(ri, (m + 2196288), 23) in (_e & 0)) :
  ((fl & 48) == 48) ? (let _e = ri_set_err(ri, (m + 2199360), 26) in (_e & 0)) :
  ((fl & 8) != 0 && (fl & 48) != 0) ? (let _e = ri_set_err(ri, (m + 2199616), 29) in (_e & 0)) :
  ((fl & 16) != 0) ?
    ((fl & 4) == 0) ? (let _e = ri_set_err(ri, (m + 2199872), 19) in (_e & 0)) :
    (let _k = wr64(ri, 0, 1) in 1 + (_k & 0))
  : ((fl & 32) != 0) ?
    ((fl & 4) == 0) ? (let _e = ri_set_err(ri, (m + 2199872), 19) in (_e & 0)) :
    (let _k = wr64(ri, 0, 2) in 1 + (_k & 0))
  : ((fl & 8) != 0) ?
    (let _k = wr64(ri, 0, ((fl & 4) != 0) ? 4 : 3) in 1 + (_k & 0))
  : (let _e = ri_set_err(ri, (m + 2200128), 16) in (_e & 0));

// ---- validate_buf (used by validate-file & validate-stream) ----
// ctx at o_ctx(m): +0=buf, +8=len, +16=pos, +24=lines, +32=res, +40=err, +48=not, +56=req, +64=fail, +72=done, +80=m
effect(mmap)
fn find_nl_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let i = rd64(c, 8) in
  let len = rd64(c, 16) in
  (i >= len) ? wr64(c, 24, 1) :
  (buf_byte(buf, i) == 10) ? wr64(c, 24, 1) :
  wr64(c, 8, i + 1);

effect(mmap)
fn trim_r_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let ls = rd64(c, 8) in
  let le = rd64(c, 16) in
  (le <= ls) ? wr64(c, 24, 1) :
  let ch = buf_byte(buf, le - 1) in
  (ch == 13 || ch == 32 || ch == 9) ? wr64(c, 16, le - 1) : wr64(c, 24, 1);

effect(mmap)
fn trim_l_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let ls = rd64(c, 8) in
  let le = rd64(c, 16) in
  (ls >= le) ? wr64(c, 24, 1) :
  let ch = buf_byte(buf, ls) in
  (ch == 32 || ch == 9) ? wr64(c, 8, ls + 1) : wr64(c, 24, 1);

effect(write, mmap)
fn vbuf_step(c:int, _it_i:int) -> int =
  (rd64(c, 72) != 0) ? c :
  let buf = rd64(c, 0) in
  let len = rd64(c, 8) in
  let i = rd64(c, 16) in
  let m = rd64(c, 80) in
  (i >= len) ? wr64(c, 72, 1) :
  let ls0 = i in
  let end_l = o_tmp(m) + 900 in
  // find newline
  let _el = wr64(end_l, 0, ls0) in
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, len), 24, 0) in
  let le0 = rd64(iterate(find_nl_step, len - ls0 + 1, sc0), 8) in
  let ni = (le0 < len) ? (le0 + 1) : le0 in
  let _ni = wr64(c, 16, ni) in
  // trim trailing ws
  let t1 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, le0), 24, 0) in
  let le = rd64(iterate(trim_r_step, le0 - ls0 + 1, t1), 16) in
  let t2 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, le), 24, 0) in
  let ls = rd64(iterate(trim_l_step, le - ls0 + 1, t2), 8) in
  (ls == le) ? c + (_ni & 0) :
  let lines = rd64(c, 24) + 1 in
  let _ln = wr64(c, 24, lines) in
  let ri = o_ri(m) in
  (validate_jsonrpc_line(buf + ls, le - ls, ri, m) == 0) ?
    let _w1 = sys_write(2, "{\"ok\":false,\"line\":", 19) in
    let _w2 = out_u64_fd(2, lines, m) in
    let _w3 = sys_write(2, ",\"error\":", 9) in
    let ep = rd64(ri, 72) in
    let el = rd64(ri, 80) in
    let _w4 = (ep != 0) ? out_json_str_fd(2, ep, el, m) : out_json_str_fd(2, (m + 2200384), 7, m) in
    let _w5 = sys_write(2, "}\n", 2) in
    wr64(wr64(c, 64, 1), 72, 1 + ((_w1 + _w2 + _w3 + _w4 + _w5 + _ln + _ni) & 0))
  :
    let k = rd64(ri, 0) in
    ((k == 1) ? wr64(c, 32, rd64(c, 32) + 1) :
    (k == 2) ? wr64(c, 40, rd64(c, 40) + 1) :
    (k == 3) ? wr64(c, 48, rd64(c, 48) + 1) :
    (k == 4) ? wr64(c, 56, rd64(c, 56) + 1) : c) + ((_ln + _ni) & 0);

effect(write, mmap)
fn run_validate_buf(buf:int, len:int, m:int) -> int =
  let c = o_ctx(m) in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, buf), 8, len), 16, 0), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0), 72, 0), 80, m) in
  let cf = iterate(vbuf_step, 16384, c0) in
  (rd64(cf, 64) != 0) ? 1 :
  let _w1 = sys_write(1, "{\"ok\":true,\"lines\":", 19) in
  let _w2 = out_u64_fd(1, rd64(cf, 24), m) in
  let _w3 = sys_write(1, ",\"results\":", 11) in
  let _w4 = out_u64_fd(1, rd64(cf, 32), m) in
  let _w5 = sys_write(1, ",\"errors\":", 10) in
  let _w6 = out_u64_fd(1, rd64(cf, 40), m) in
  let _w7 = sys_write(1, ",\"notifications\":", 17) in
  let _w8 = out_u64_fd(1, rd64(cf, 48), m) in
  let _w9 = sys_write(1, ",\"requests\":", 12) in
  let _w10 = out_u64_fd(1, rd64(cf, 56), m) in
  let _w11 = sys_write(1, "}\n", 2) in
  (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0;

// ---- filter-env loop ----
effect(write, mmap)
fn fenv_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let buf = rd64(c, 0) in
  let len = rd64(c, 8) in
  let i = rd64(c, 16) in
  let m = rd64(c, 24) in
  (i >= len) ? wr64(c, 32, 1) :
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, i), 16, len), 24, 0) in
  let le0 = rd64(iterate(find_nl_step, len - i + 1, sc0), 8) in
  let ni = (le0 < len) ? (le0 + 1) : le0 in
  let le = (le0 > i && buf_byte(buf, le0 - 1) == 13) ? (le0 - 1) : le0 in
  let _w = (is_safe_env_line(buf + i, le - i, m) != 0) ?
    (write_all(1, buf + i, le - i, m) + sys_write(1, "\n", 1)) : 0 in
  wr64(c, 16, ni + (_w & 0));

// ---- Time & buffered line reader ----
// lr struct: +0=fd, +8=buf, +16=head, +24=tail, +32=eof
effect(mmap)
fn lr_init(lr:int, fd:int, buf:int) -> int =
  wr64(wr64(wr64(wr64(wr64(lr, 0, fd), 8, buf), 16, 0), 24, 0), 32, 0);

effect(proc, clock_gettime, mmap)
fn now_ms(m:int) -> int =
  let ts = o_ts(m) in
  let _z = wr64(wr64(ts, 0, 0), 8, 0) in
  let r = sys_clock_gettime(1, ts) in
  (r < 0) ? 0 : (rd64(ts, 0) * 1000 + rd64(ts, 8) / 1000000);

effect(mmap)
fn copy_bytes_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let src = rd64(c, 0) in
  let dst = rd64(c, 8) in
  let i = rd64(c, 16) in
  let n = rd64(c, 24) in
  (i >= n) ? wr64(c, 32, 1) :
  let _cb = wr_b(dst, i, buf_byte(src, i)) in
  wr64(c, 16, i + 1 + (_cb & 0));

effect(mmap)
fn copy_bytes(src:int, dst:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let c = o_tmp(m) + 960 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, src), 8, dst), 16, 0), 24, n), 32, 0) in
  let _cb = iterate(copy_bytes_step, n, c0) in (_cb & 0);

// ctx at o_tmp(m)+1024: +0=lr, +8=out, +16=cap, +24=out_len, +32=deadline, +40=rc, +48=done, +56=m
effect(fstat, read, close, proc, clock_gettime, mmap)
fn lr_read_step(c:int, _it_i:int) -> int =
  (rd64(c, 48) != 0) ? c :
  let lr = rd64(c, 0) in
  let out = rd64(c, 8) in
  let cap = rd64(c, 16) in
  let deadline = rd64(c, 32) in
  let m = rd64(c, 56) in
  let buf = rd64(lr, 8) in
  let head = rd64(lr, 16) in
  let tail = rd64(lr, 24) in
  let eof = rd64(lr, 32) in
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, head), 16, tail), 24, 0) in
  let nlp = rd64(iterate(find_nl_step, tail - head + 1, sc0), 8) in
  (nlp < tail) ?
    let l0 = nlp - head in
    let l = (l0 > 0 && buf_byte(buf, nlp - 1) == 13) ? (l0 - 1) : l0 in
    (l >= cap) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
    let _cp = copy_bytes(buf + head, out, l, m) in
    let _z = wr_b(out, l, 0) in
    let nh = nlp + 1 in
    let _u = (nh == tail) ? wr64(wr64(lr, 16, 0), 24, 0) : wr64(lr, 16, nh) in
    wr64(wr64(wr64(c, 24, l), 40, 1), 48, 1 + ((_cp + _z + _u) & 0))
  : (eof != 0) ?
    (tail > head) ?
      let l0 = tail - head in
      let l = (l0 > 0 && buf_byte(buf, tail - 1) == 13) ? (l0 - 1) : l0 in
      (l >= cap) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
      let _cp = copy_bytes(buf + head, out, l, m) in
      let _z = wr_b(out, l, 0) in
      let _u = wr64(wr64(lr, 16, 0), 24, 0) in
      wr64(wr64(wr64(c, 24, l), 40, 1), 48, 1 + ((_cp + _u) & 0))
    : wr64(wr64(c, 40, 0), 48, 1)
  :
  let rem = tail - head in
  let _mv = (head > 0) ?
    (let _cp = copy_bytes(buf + head, buf, rem, m) in wr64(wr64(lr, 16, 0), 24, rem + (_cp & 0))) : lr in
  let t2 = rd64(lr + (_mv & 0), 24) in
  (t2 >= 262144) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  let wait_ms = (deadline > 0) ?
    let now = now_ms(m) in
    (now >= deadline) ? (0 - 999) :
    let w = deadline - now in
    (w > 60000) ? 60000 : w
  : (0 - 1) in
  (wait_ms == (0 - 999)) ? wr64(wr64(c, 40, 0 - 1), 48, 1) :
  let pfd = o_pfd(m) in
  let _pf = wr32(wr32(pfd, 0, rd64(lr, 0)), 4, 1) in
  let pr = sys_poll(pfd + (_pf & 0), 1, wait_ms) in
  (pr == 0) ? c + (_pf & 0) :
  (pr < 0) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  let nr = sys_read(rd64(lr, 0), buf + t2, 262144 - t2) in
  (nr < 0) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  (nr == 0) ? (let _ef = wr64(lr, 32, 1) in c + ((_mv + _ef) & 0)) :
  (let _tl = wr64(lr, 24, t2 + nr) in c + ((_mv + _tl) & 0));

// Returns: 1=got line (len written to out_len_ptr), 0=EOF, -1=timeout, -2=err
effect(fstat, read, close, proc, clock_gettime, mmap)
fn lr_read_line(lr:int, out:int, cap:int, out_len_ptr:int, deadline:int, m:int) -> int =
  let c = o_tmp(m) + 1024 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, lr), 8, out), 16, cap), 24, 0), 32, deadline), 40, 0 - 2), 48, 0), 56, m) in
  let cf = iterate(lr_read_step, 16384, c0) in
  let _ol = wr64(out_len_ptr, 0, rd64(cf, 24)) in
  rd64(cf, 40) + (_ol & 0);

// ---- Filtered envp builder from /proc/self/environ ----
effect(mmap)
fn envp_scan_step(c:int, _it_i:int) -> int =
  (rd64(c, 40) != 0) ? c :
  let raw = rd64(c, 0) in
  let off = rd64(c, 8) in
  let i = rd64(c, 16) in
  let cnt = rd64(c, 24) in
  let ptrs = rd64(c, 32) in
  let m = rd64(c, 48) in
  (i >= off || cnt >= 255) ? wr64(c, 40, 1) :
  let sl = slen(raw + i, off - i, m) in
  let ncnt = (sl > 0 && is_safe_env_line(raw + i, sl, m) != 0) ?
    (let _ep = wr64(ptrs, cnt * 8, raw + i) in cnt + 1 + (_ep & 0)) : cnt in
  let ni = i + sl + ((i + sl < off) ? 1 : 0) in
  wr64(wr64(c, 16, ni), 24, ncnt);

effect(openat, fstat, read, close, mmap)
fn build_filtered_envp(m:int) -> int =
  let raw = o_env_raw(m) in
  let ptrs = o_env_ptrs(m) in
  let fd = sys_openat(0 - 100, "/proc/self/environ", 131072, 0) in
  let off = (fd < 0) ? 0 :
    let n = read_all_fd(fd, raw, 65535, m) in
    let _c = sys_close(fd) in
    (n < 0) ? 0 : n + (_c & 0) in
  let _z = wr_b(raw, off, 0) in
  let c = o_tmp(m) + 1120 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(c, 0, raw), 8, off), 16, 0), 24, 0), 32, ptrs), 40, 0), 48, m) in
  let cf = iterate(envp_scan_step, 512, c0) in
  let cnt = rd64(cf, 24) in
  let _end = wr64(ptrs, cnt * 8, 0) in
  cnt + (_z & 0) + (_end & 0);

// ---- Child process spawn / close ----
// ch layout: +0=pid, +8=to_child, +16=from_child, +24=alive, +32=exit_status
effect(openat, fstat, read, close, proc, mmap, exit_group)
fn mcp_spawn(ch:int, cwd:int, argv_ptrs:int, m:int) -> int =
  let _i = wr64(wr64(wr64(wr64(wr64(ch, 0, 0 - 1), 8, 0 - 1), 16, 0 - 1), 24, 0), 32, 0 - 1) in
  let in_p = o_in_p(m) in
  let out_p = o_out_p(m) in
  (sys_pipe2(in_p, 524288) < 0) ? (0 - 1) :
  let in0 = rd32(in_p, 0) in
  let in1 = rd32(in_p, 4) in
  (sys_pipe2(out_p, 524288) < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) in (0 - 1))
  :
  let out0 = rd32(out_p, 0) in
  let out1 = rd32(out_p, 4) in
  let _env = build_filtered_envp(m) in
  let pid = (_env >= 0) ? sys_fork() : sys_fork() in
  (pid < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) + sys_close(out0) + sys_close(out1) in (0 - 1))
  : (pid == 0) ?
    let _c1 = sys_close(in1) in
    let _c2 = sys_close(out0) in
    let fd0 = (in0 < 3) ?
      (let _d = sys_dup2(in0, 10) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(in0) in 10))
    : in0 in
    let fd1 = (out1 < 3) ?
      (let _d = sys_dup2(out1, 11) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(out1) in 11))
    : out1 in
    let _d0 = (sys_dup2(fd0, 0) < 0) ? sys_exit(127) : 0 in
    let _d1 = (sys_dup2(fd1, 1) < 0) ? sys_exit(127) : 0 in
    let _c3 = sys_close(fd0) + sys_close(fd1) in
    let _cd = (cwd != 0 && buf_byte(cwd, 0) != 0) ?
      ((sys_chdir(cwd) < 0) ? sys_exit(126) : 0) : 0 in
    let _ex = sys_execve(rd64(argv_ptrs, 0), argv_ptrs, o_env_ptrs(m)) in
    sys_exit(127) + ((_c1 + _c2 + _d0 + _d1 + _c3 + _cd + _ex) & 0)
  :
    let _c1 = sys_close(in0) in
    let _c2 = sys_close(out1) in
    let _u = wr64(wr64(wr64(wr64(ch, 0, pid), 8, in1), 16, out0), 24, 1) in
    let _l = lr_init(o_child_lr(m), out0, o_child_buf(m)) in
    0 + ((_env + _c1 + _c2 + _u + _l + _i) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_child_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let ch = rd64(c, 0) in
  let deadline = rd64(c, 8) in
  let m = rd64(c, 16) in
  let wst = o_wst(m) in
  let pid = rd64(ch, 0) in
  let r = sys_wait4(pid, wst, 1, 0) in
  (r == pid || r < 0) ?
    let st = rd32(wst, 0) in
    let code = (r == pid && (st & 127) == 0) ? ((st >> 8) & 255) : (0 - 1) in
    let _u = wr64(wr64(ch, 24, 0), 32, code) in
    wr64(c, 24, 1 + (_u & 0))
  :
  (now_ms(m) >= deadline) ? wr64(c, 24, 1) :
  let pfd = o_pfd(m) in
  let _pf = wr32(wr32(pfd, 0, 0 - 1), 4, 0) in
  let _pl = sys_poll(pfd + (_pf & 0), 1, 10) in
  c + ((_pf + _pl) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn mcp_close_child(ch:int, m:int) -> int =
  let tc = rd64(ch, 8) in
  let fc = rd64(ch, 16) in
  let _c1 = (tc >= 0) ? (let _sc1 = sys_close(tc) in wr64(ch, 8, 0 - 1) + (_sc1 & 0)) : 0 in
  let _c2 = (fc >= 0) ? (let _sc2 = sys_close(fc) in wr64(ch, 16, 0 - 1) + (_sc2 & 0)) : 0 in
  (rd64(ch + ((_c1 + _c2) & 0), 24) == 0 || rd64(ch, 0) <= 0) ? 0 :
  let c = o_tmp(m) + 1200 in
  let c0 = wr64(wr64(wr64(wr64(c, 0, ch), 8, now_ms(m) + 1000), 16, m), 24, 0) in
  let _wc1 = iterate(wait_child_step, 128, c0) in
  (rd64(ch + (_wc1 & 0), 24) == 0) ? 0 :
  let pid = rd64(ch, 0) in
  let _k1 = sys_kill(pid, 15) in
  let c1 = wr64(wr64(wr64(wr64(c, 0, ch), 8, now_ms(m) + 500), 16, m), 24, 0) in
  let _wc2 = iterate(wait_child_step, 64, c1 + ((_wc1 + _k1) & 0)) in
  (rd64(ch + (_wc2 & 0), 24) == 0) ? 0 :
  let _k2 = sys_kill(pid, 9) in
  let wst = o_wst(m) in
  let _w = sys_wait4(pid, wst, 0, 0) in
  let _u = wr64(wr64(ch, 24, 0), 32, 0 - 1) in
  0 + ((_c1 + _c2 + _k1 + _k2 + _w + _u + _wc2) & 0);

// ---- JSON-RPC frame writers ----
effect(write, mmap)
fn write_frame_init(fd:int, id:int, cname:int, cver:int, m:int) -> int =
  let _1 = sys_write(fd, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _2 = out_u64_fd(fd, id, m) in
  let _3 = sys_write(fd, ",\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{},\"clientInfo\":{\"name\":", 103) in
  let _4 = out_json_cstr_fd(fd, cname, m) in
  let _5 = sys_write(fd, ",\"version\":", 11) in
  let _6 = out_json_cstr_fd(fd, cver, m) in
  let _7 = sys_write(fd, "}}}\n", 4) in
  (_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(write, mmap)
fn write_frame_initialized(fd:int, m:int) -> int =
  sys_write(fd, "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n", 55);

effect(write, mmap)
fn write_frame_req(fd:int, id:int, method:int, params:int, m:int) -> int =
  let _1 = sys_write(fd, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _2 = out_u64_fd(fd, id, m) in
  let _3 = sys_write(fd, ",\"method\":", 10) in
  let _4 = out_json_cstr_fd(fd, method, m) in
  let _5 = sys_write(fd, ",\"params\":", 10) in
  let _6 = w_s(fd, params, slen(params, 262144, m), m) in
  let _7 = sys_write(fd, "}\n", 2) in
  (_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- wait_for_rpc_response ----
// ctx at o_tmp(m)+1280: +0=exp_id, +8=exp_is_str, +16=exp_str, +24=exp_sl, +32=out, +40=cap, +48=deadline, +56=rc, +64=done, +72=out_len, +80=m
effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_rpc_step(c:int, _it_i:int) -> int =
  (rd64(c, 64) != 0) ? c :
  let m = rd64(c, 80) in
  let out = rd64(c, 32) in
  let cap = rd64(c, 40) in
  let dl = rd64(c, 48) in
  let lp = o_tmp(m) + 1400 in
  let rc = lr_read_line(o_child_lr(m), out, cap, lp, dl, m) in
  (rc <= 0) ? wr64(wr64(c, 56, rc), 64, 1) :
  let l0 = rd64(lp, 0) in
  let scan = o_tmp(m) + 912 in
  let t1 = wr64(wr64(wr64(wr64(scan, 0, out), 8, 0), 16, l0), 24, 0) in
  let s0 = rd64(iterate(trim_l_step, l0 + 1, t1), 8) in
  let t2 = wr64(wr64(wr64(wr64(scan, 0, out), 8, s0), 16, l0), 24, 0) in
  let e0 = rd64(iterate(trim_r_step, l0 - s0 + 1, t2), 16) in
  (s0 == e0) ? c :
  let l = e0 - s0 in
  let _mv = (s0 > 0) ? copy_bytes(out + s0, out, l, m) : 0 in
  let _z = wr_b(out, l, 0) in
  let ri = o_ri(m) in
  (validate_jsonrpc_line(out, l, ri, m) == 0) ? wr64(wr64(c, 56, 0 - 2), 64, 1) :
  let kind = rd64(ri, 0) in
  (kind == 3 || kind == 4) ? c + ((_mv + _z) & 0) :
  let exp_is_str = rd64(c, 8) in
  let id_match = (exp_is_str != 0) ?
    ((rd64(ri, 8) != 0 && rd64(ri, 32) == rd64(c, 24) &&
      sn_eq(out + rd64(ri, 24), rd64(ri, 32), rd64(c, 16), rd64(c, 24), m) != 0) ? 1 : 0)
  : ((rd64(ri, 8) == 0 && rd64(ri, 16) == rd64(c, 0)) ? 1 : 0) in
  (id_match == 0) ? c :
  wr64(wr64(wr64(c, 72, l), 56, kind), 64, 1);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_for_rpc_response(exp_id:int, exp_is_str:int, exp_str:int, exp_sl:int, out:int, cap:int, out_len_ptr:int, timeout_ms:int, m:int) -> int =
  let dl = (timeout_ms > 0) ? (now_ms(m) + timeout_ms) : 0 in
  let c = o_tmp(m) + 1280 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, exp_id), 8, exp_is_str), 16, exp_str), 24, exp_sl), 32, out), 40, cap),
    48, dl), 56, 0 - 2), 64, 0), 72, 0), 80, m) in
  let cf = iterate(wait_rpc_step, 1024, c0) in
  let _ol = wr64(out_len_ptr, 0, rd64(cf, 72)) in
  rd64(cf, 56) + (_ol & 0);

// ---- Built-in mock MCP server (--mock-server) ----
effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn mock_step(c:int, _it_i:int) -> int =
  (rd64(c, 8) != 0) ? c :
  let m = rd64(c, 0) in
  let lb = o_line_buf(m) in
  let lp = o_tmp(m) + 1408 in
  let rc = lr_read_line(o_stdin_lr(m), lb, 262144, lp, 0, m) in
  (rc <= 0) ? wr64(c, 8, 1) :
  let l = rd64(lp, 0) in
  (l == 0) ? c :
  let ri = o_ri(m) in
  (validate_jsonrpc_line(lb, l, ri, m) == 0) ?
    let _w = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Parse error\"}}\n", 76) in
    c + (_w & 0)
  :
  let kind = rd64(ri, 0) in
  (kind != 4) ? c :
  let mp = lb + rd64(ri, 40) in
  let ml = rd64(ri, 48) in
  let _w1 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _w2 = (rd64(ri, 8) != 0) ?
    out_json_str_fd(1, lb + rd64(ri, 24), rd64(ri, 32), m) :
    out_i64_fd(1, rd64(ri, 16), m) in
  let _w3 =
    (sn_eq(mp, ml, (m + 2200640), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{\"tools\":{}},\"serverInfo\":{\"name\":\"gs-mock-mcp\",\"version\":\"1.0.0\"},\"instructions\":\"mock server\"}}\n", 155)
    : (sn_eq(mp, ml, (m + 2200896), 4, m) != 0) ?
      sys_write(1, ",\"result\":{}}\n", 14)
    : (sn_eq(mp, ml, (m + 2201152), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"tools\":[{\"name\":\"echo\",\"description\":\"Echo args\",\"inputSchema\":{\"type\":\"object\"}}]}}\n", 97)
    : (sn_eq(mp, ml, (m + 2201408), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"ok\"}],\"isError\":false}}\n", 69)
    : sys_write(1, ",\"error\":{\"code\":-32601,\"message\":\"Method not found\"}}\n", 55)
  in c + ((_w1 + _w2 + _w3) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn run_mock_server(m:int) -> int =
  let _l = lr_init(o_stdin_lr(m), 0, o_stdin_buf(m)) in
  let c = o_ctx(m) in
  let c0 = wr64(wr64(c, 0, m), 8, 0) in
  let _mk = iterate(mock_step, 16384, c0) in
  0 + ((_l + _mk) & 0);

// ---- Bidirectional session loop ----
effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn sess_loop_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let m = rd64(c, 0) in
  let timeout_ms = rd64(c, 8) in
  let ch = o_ch(m) in
  let rb = o_req_buf(m) in
  let lb = o_line_buf(m) in
  let qp = o_tmp(m) + 1416 in
  let src = lr_read_line(o_stdin_lr(m), rb, 262144, qp, 0, m) in
  (src == 0) ? wr64(c, 24, 1) :
  (src < 0) ? wr64(wr64(c, 16, 1), 24, 1) :
  let ql = rd64(qp, 0) in
  (ql == 0) ? c :
  let ri2 = o_ri2(m) in
  (validate_jsonrpc_line(rb, ql, ri2, m) == 0) ?
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_stdin_jsonrpc\"}\n", 45) in
    wr64(wr64(c, 16, 1), 24, 1 + (_e & 0))
  :
  let tc = rd64(ch, 8) in
  let _w1 = write_all(tc, rb, ql, m) in
  let _w2 = sys_write(tc, "\n", 1) in
  let qk = rd64(ri2, 0) in
  (qk == 3) ? c + ((_w1 + _w2) & 0) :
  (qk != 4) ? c + ((_w1 + _w2) & 0) :
  let rl = o_tmp(m) + 1424 in
  let arc = wait_for_rpc_response(
    rd64(ri2, 16), rd64(ri2, 8), rb + rd64(ri2, 24), rd64(ri2, 32),
    lb, 262144, rl, timeout_ms, m) in
  (arc == 1 || arc == 2) ?
    let _o1 = write_all(1, lb, rd64(rl, 0), m) in
    let _o2 = sys_write(1, "\n", 1) in
    c + ((_o1 + _o2) & 0)
  :
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"response_timeout_or_error\"}\n", 49) in
    wr64(wr64(c, 16, 1), 24, 1 + (_e & 0));

effect(mmap)
fn copy_argv_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let i = rd64(c, 0) in
  let argc = rd64(c, 8) in
  let k = rd64(c, 16) in
  let dst = rd64(c, 32) in
  (i >= argc || k >= 255) ? wr64(c, 24, 1) :
  let _ca = wr64(dst, k * 8, cli_argv_ptr(i)) in
  wr64(wr64(c, 0, i + 1), 16, k + 1) + (_ca & 0);

// ctx for opt parse at o_tmp(m)+1440: +0=i, +8=argc, +16=is_once, +24=timeout, +32=cwd, +40=cname, +48=cver, +56=om, +64=op, +72=err, +80=done, +88=m
effect(mmap)
fn parse_sess_step(c:int, _it_i:int) -> int =
  (rd64(c, 80) != 0) ? c :
  let i = rd64(c, 0) in
  let argc = rd64(c, 8) in
  let is_once = rd64(c, 16) in
  let m = rd64(c, 88) in
  (i >= argc) ? wr64(c, 80, 1) :
  let a = cli_argv_ptr(i) in
  (cstr_eq(a, (m + 2201664), 2, m) != 0) ? wr64(wr64(c, 0, i + 1), 80, 1) :
  (cstr_eq(a, (m + 2201920), 12, m) != 0 && i + 1 < argc) ?
    let tv = parse_u64_allow_zero(cli_argv_ptr(i + 1), m) in
    (tv < 0) ? wr64(wr64(c, 72, 1), 80, 1) :
    wr64(wr64(c, 24, tv), 0, i + 2)
  : (cstr_eq(a, (m + 2202176), 5, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 32, cli_argv_ptr(i + 1)), 0, i + 2)
  : (cstr_eq(a, (m + 2202432), 13, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 40, cli_argv_ptr(i + 1)), 0, i + 2)
  : (cstr_eq(a, (m + 2202688), 16, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 48, cli_argv_ptr(i + 1)), 0, i + 2)
  : (is_once != 0 && rd64(c, 56) == 0) ?
    wr64(wr64(c, 56, a), 0, i + 1)
  : (is_once != 0 && buf_byte(a, 0) == 123) ?
    wr64(wr64(c, 64, a), 0, i + 1)
  : wr64(c, 80, 1);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn run_session_cmd(argc:int, is_once:int, m:int) -> int =
  let c = o_tmp(m) + 1440 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, 2), 8, argc), 16, is_once), 24, 120000), 32, 0),
    40, (m + 2202944)), 48, (m + 2203200)), 56, 0), 64, (m + 2203456)), 72, 0), 80, 0), 88, m) in
  let cf = iterate(parse_sess_step, 128, c0) in
  (rd64(cf, 72) != 0) ? (let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_timeout_ms\"}\n", 42) in 1 + (_e & 0)) :
  let start = rd64(cf, 0) in
  (start >= argc) ? (let _e = sys_write(2, "{\"ok\":false,\"error\":\"missing_server_command\"}\n", 46) in 1 + (_e & 0)) :
  let om = rd64(cf, 56) in
  let op = rd64(cf, 64) in
  (is_once != 0 && (om == 0 || buf_byte(om, 0) == 0)) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"missing_method\"}\n", 38) in 1 + (_e & 0))
  : (is_once != 0 && validate_raw_json_obj(op, m) == 0) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_params_json\"}\n", 43) in 1 + (_e & 0))
  :
  let ap = o_argv_ptrs(m) in
  let ac = o_tmp(m) + 1600 in
  let ac0 = wr64(wr64(wr64(wr64(wr64(ac, 0, start), 8, argc), 16, 0), 24, 0), 32, ap) in
  let acf = iterate(copy_argv_step, 256, ac0) in
  let _az = wr64(ap, rd64(acf, 16) * 8, 0) in
  let ch = o_ch(m) in
  let tmo = rd64(cf, 24) in
  (mcp_spawn(ch, rd64(cf, 32), ap + ((acf + _az) & 0), m) < 0) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"spawn_failed\"}\n", 36) in 1 + (_e & 0))
  :
  let tc = rd64(ch, 8) in
  let lb = o_line_buf(m) in
  let rl = o_tmp(m) + 1664 in
  let _fi = write_frame_init(tc, 1, rd64(cf, 40), rd64(cf, 48), m) in
  let rc1 = wait_for_rpc_response(1 + (_fi & 0), 0, 0, 0, lb, 262144, rl, tmo, m) in
  (rc1 != 1) ?
    let _cl = mcp_close_child(ch, m) in
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"initialize_failed\"}\n", 41) in 1 + ((_cl + _e) & 0)
  :
  let _f2 = write_frame_initialized(tc, m) in
  (is_once != 0) ?
    let _fr = write_frame_req(tc, 2 + (_f2 & 0), om, op, m) in
    let rc2 = wait_for_rpc_response(2 + (_fr & 0), 0, 0, 0, lb, 262144, rl, tmo, m) in
    let _cl = mcp_close_child(ch, m) in
    (rc2 == 1 || rc2 == 2) ?
      let _o = write_all(1, lb, rd64(rl, 0), m) + sys_write(1, "\n", 1) in
      (rc2 == 1) ? (0 + ((_o + _cl) & 0)) : (1 + ((_o + _cl) & 0))
    :
      let _e = sys_write(2, "{\"ok\":false,\"error\":\"request_failed\"}\n", 38) in 1 + ((_cl + _e) & 0)
  :
    let _o1 = write_all(1, lb, rd64(rl, 0), m) + sys_write(1, "\n", 1) in
    let _li = lr_init(o_stdin_lr(m), 0, o_stdin_buf(m)) in
    let sc = o_ctx(m) in
    let sc0 = wr64(wr64(wr64(wr64(sc, 0, m), 8, tmo), 16, 0), 24, 0) in
    let scf = iterate(sess_loop_step, 16384, sc0) in
    let _cl = mcp_close_child(ch, m) in
    rd64(scf, 16) + ((_az + _fi + _f2 + _o1 + _li + _cl) & 0);

// ---- Self-test (mirrors run_selftest + selftest_stdio_session in C) ----
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn mcp_spawn_self_mock(ch:int, m:int) -> int =
  let _i = wr64(wr64(wr64(wr64(wr64(ch, 0, 0 - 1), 8, 0 - 1), 16, 0 - 1), 24, 0), 32, 0 - 1) in
  let in_p = o_in_p(m) in
  let out_p = o_out_p(m) in
  (sys_pipe2(in_p, 524288) < 0) ? (0 - 1) :
  let in0 = rd32(in_p, 0) in
  let in1 = rd32(in_p, 4) in
  (sys_pipe2(out_p, 524288) < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) in (0 - 1))
  :
  let out0 = rd32(out_p, 0) in
  let out1 = rd32(out_p, 4) in
  let pid = sys_fork() in
  (pid < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) + sys_close(out0) + sys_close(out1) in (0 - 1))
  : (pid == 0) ?
    let _c1 = sys_close(in1) in
    let _c2 = sys_close(out0) in
    let fd0 = (in0 < 3) ?
      (let _d = sys_dup2(in0, 10) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(in0) in 10))
    : in0 in
    let fd1 = (out1 < 3) ?
      (let _d = sys_dup2(out1, 11) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(out1) in 11))
    : out1 in
    let _d0 = (sys_dup2(fd0, 0) < 0) ? sys_exit(127) : 0 in
    let _d1 = (sys_dup2(fd1, 1) < 0) ? sys_exit(127) : 0 in
    let _c3 = sys_close(fd0) + sys_close(fd1) in
    let _mr = run_mock_server(m + ((_c1 + _c2 + _d0 + _d1 + _c3) & 0)) in
    sys_exit(_mr & 255)
  :
    let _c1 = sys_close(in0) in
    let _c2 = sys_close(out1) in
    let _u = wr64(wr64(wr64(wr64(ch, 0, pid), 8, in1), 16, out0), 24, 1) in
    let _l = lr_init(o_child_lr(m), out0, o_child_buf(m)) in
    0 + ((_c1 + _c2 + _u + _l + _i) & 0);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn selftest_stdio_session(m:int) -> int =
  let ch = o_ch(m) in
  (mcp_spawn_self_mock(ch, m) < 0) ? 0 :
  let tc = rd64(ch, 8) in
  let lb = o_line_buf(m) in
  let rl = o_tmp(m) + 1672 in
  let _1 = write_frame_init(tc, 1, (m + 2204224), (m + 2204480), m) in
  let c1 = (wait_for_rpc_response(1 + (_1 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _2 = (c1 != 0) ? write_frame_initialized(tc, m) : 0 in
  let _3 = (c1 != 0) ? write_frame_req(tc, 2 + (_2 & 0), (m + 2200896), (m + 2203456), m) : 0 in
  let c2 = (c1 != 0 && wait_for_rpc_response(2 + (_3 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _4 = (c2 != 0) ? write_frame_req(tc, 3, (m + 2201152), (m + 2203456), m) : 0 in
  let c3 = (c2 != 0 && wait_for_rpc_response(3 + (_4 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _5 = (c3 != 0) ? write_frame_req(tc, 4, (m + 2201408), (m + 2204736), m) : 0 in
  let c4 = (c3 != 0 && wait_for_rpc_response(4 + (_5 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _6 = (c4 != 0) ? write_frame_req(tc, 5, (m + 2204992), (m + 2203456), m) : 0 in
  let r5 = (c4 != 0) ? wait_for_rpc_response(5 + (_6 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) : 0 in
  let c5 = (r5 == 2 && rd64(o_ri(m), 56) == (0 - 32601)) ? 1 : 0 in
  let _cl = mcp_close_child(ch, m) in
  let ok_exit = (rd64(ch, 32) == 0) ? 1 : 0 in
  (((c1 + c2 + c3 + c4 + c5 + ok_exit) == 6) ? 1 : 0) + ((_1 + _2 + _3 + _4 + _5 + _6 + _cl) & 0);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn run_selftest(m:int) -> int =
  let e1 = is_safe_env_line((m + 2205248), 13, m) in
  let e2 = is_safe_env_line((m + 2205504), 15, m) in
  let e3 = is_safe_env_line((m + 2205760), 21, m) in
  let e4 = (is_safe_env_line((m + 2206016), 16, m) == 0) ? 1 : 0 in
  let e5 = (is_safe_env_line((m + 2206272), 24, m) == 0) ? 1 : 0 in
  let ri = o_ri(m) in
  let m1 = (m + 2206528) in
  let v1 = (validate_jsonrpc_line(m1, 45, ri, m) != 0 && rd64(ri, 0) == 1 && rd64(ri, 16) == 1) ? 1 : 0 in
  let m2 = (m + 2206784) in
  let v2 = (validate_jsonrpc_line(m2, 68, ri, m) != 0 && rd64(ri, 0) == 2 && rd64(ri, 56) == (0 - 32600) && rd64(ri, 64) != 0) ? 1 : 0 in
  let m3 = (m + 2207040) in
  let v3 = (validate_jsonrpc_line(m3, 54, ri, m) != 0 && rd64(ri, 0) == 3) ? 1 : 0 in
  let m4 = (m + 2207296) in
  let v4 = (validate_jsonrpc_line(m4, 36, ri, m) == 0) ? 1 : 0 in
  let m5 = (m + 2207552) in
  let v5 = (validate_jsonrpc_line(m5, 56, ri, m) == 0) ? 1 : 0 in
  let m6 = (m + 2207808) in
  let v6 = (validate_jsonrpc_line(m6, 45, ri, m) == 0) ? 1 : 0 in
  let m7 = (m + 2208064) in
  let v7 = (validate_jsonrpc_line(m7, 29, ri, m) == 0) ? 1 : 0 in
  let st = e1 + e2 + e3 + e4 + e5 + v1 + v2 + v3 + v4 + v5 + v6 + v7 in
  let ok = (st == 12 && selftest_stdio_session(m) != 0) ? 1 : 0 in
  (ok != 0) ?
    (let _w = sys_write(1, "ZERO_DEP_MCP_CLIENT_SELFTEST_OK\n", 32) in 0 + (_w & 0))
  : (let _w = sys_write(2, "ZERO_DEP_MCP_CLIENT_SELFTEST_FAIL\n", 34) in 1 + (_w & 0));

// ---- Subcommand dispatcher ----
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn dispatch(argc:int, m:int) -> int =
  (argc < 2 || cli_argv_ptr(1) == 0) ?
    (let _w = sys_write(2, "{\"ok\":false,\"error\":\"missing_subcommand\"}\n", 42) in 1 + (_w & 0))
  :
  let sub = cli_argv_ptr(1) in
  (cstr_eq(sub, (m + 2208320), 8, m) != 0 || cstr_eq(sub, (m + 2208576), 10, m) != 0) ?
    run_selftest(m)
  : (cstr_eq(sub, (m + 2203968), 13, m) != 0 || cstr_eq(sub, (m + 2208832), 11, m) != 0) ?
    run_mock_server(m)
  : (cstr_eq(sub, (m + 2209088), 7, m) != 0) ?
    run_session_cmd(argc, 0, m)
  : (cstr_eq(sub, (m + 2209344), 8, m) != 0) ?
    run_session_cmd(argc, 1, m)
  : (cstr_eq(sub, (m + 2209600), 10, m) != 0) ?
    let fbuf = o_fbuf(m) in
    let n = (argc >= 3) ?
      let szp = o_tmp(m) + 1680 in
      let fd = open_regular_nofollow(cli_argv_ptr(2), szp, m) in
      (fd < 0) ? (0 - 10) :
      let sz = rd64(szp, 0) in
      let r = read_all_fd(fd, fbuf, sz, m) in
      let _c = sys_close(fd) in
      (r < 0 || r != sz) ? (0 - 11) : r + (_c & 0)
    :
      let r = read_all_fd(0, fbuf, 1048576, m) in
      (r < 0) ? (0 - 11) : r in
    (n == (0 - 10)) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n", 46) in 1 + (_w & 0)) :
    (n == (0 - 11)) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    let c = o_ctx(m) in
    let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, fbuf), 8, n), 16, 0), 24, m), 32, 0) in
    let _fe = iterate(fenv_step, 16384, c0) in (_fe & 0)
  : (cstr_eq(sub, (m + 2209856), 17, m) != 0) ?
    write_frame_initialized(1, m) & 0
  : (cstr_eq(sub, (m + 2210112), 10, m) != 0) ?
    (argc < 5) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-init requires <id> <name> <version>\"}\n", 65) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let nm = cli_argv_ptr(3) in
    let vr = cli_argv_ptr(4) in
    (id <= 0 || slen(nm, 65536, m) == 0 || slen(vr, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_init_args\"}\n", 41) in 1 + (_w & 0))
    : (let _w = write_frame_init(1, id, nm, vr, m) in 0 + (_w & 0))
  : (cstr_eq(sub, (m + 2210368), 9, m) != 0) ?
    (argc < 4) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-req requires <id> <method> [params_json]\"}\n", 70) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let md = cli_argv_ptr(3) in
    (id <= 0 || slen(md, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_req_args\"}\n", 40) in 1 + (_w & 0))
    :
    let pr = (argc >= 5) ? cli_argv_ptr(4) : (m + 2203456) in
    (validate_raw_json_obj(pr, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_params_json\"}\n", 43) in 1 + (_w & 0))
    : (let _w = write_frame_req(1, id, md, pr, m) in 0 + (_w & 0))
  : (cstr_eq(sub, (m + 2210624), 16, m) != 0) ?
    (argc < 4) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-tools-call requires <id> <name> [args_json]\"}\n", 73) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let nm = cli_argv_ptr(3) in
    (id <= 0 || slen(nm, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_tools_call_args\"}\n", 47) in 1 + (_w & 0))
    :
    let ar = (argc >= 5) ? cli_argv_ptr(4) : (m + 2203456) in
    (validate_raw_json_obj(ar, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_args_json\"}\n", 41) in 1 + (_w & 0))
    :
      let _1 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
      let _2 = out_u64_fd(1, id, m) in
      let _3 = sys_write(1, ",\"method\":\"tools/call\",\"params\":{\"name\":", 40) in
      let _4 = out_json_cstr_fd(1, nm, m) in
      let _5 = sys_write(1, ",\"arguments\":", 13) in
      let _6 = out_s(ar, slen(ar, 262144, m), m) in
      let _7 = sys_write(1, "}}\n", 3) in
      0 + ((_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
  : (cstr_eq(sub, (m + 2210880), 12, m) != 0) ?
    (argc < 3) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"validate-msg requires <json>\"}\n", 52) in 1 + (_w & 0)) :
    let msg = cli_argv_ptr(2) in
    let ri = o_ri(m) in
    (validate_jsonrpc_line(msg, slen(msg, 262144, m), ri, m) == 0) ?
      let _1 = sys_write(1, "{\"ok\":false,\"error\":", 20) in
      let ep = rd64(ri, 72) in
      let el = rd64(ri, 80) in
      let _2 = (ep != 0) ? out_json_str_fd(1, ep, el, m) : out_json_str_fd(1, (m + 2200384), 7, m) in
      let _3 = sys_write(1, "}\n", 2) in
      1 + ((_1 + _2 + _3) & 0)
    :
      let k = rd64(ri, 0) in
      let _1 = sys_write(1, "{\"ok\":true,\"kind\":", 18) in
      let _2 = (k == 1) ? sys_write(1, "\"result\"", 8) :
               (k == 2) ? sys_write(1, "\"error\"", 7) :
               (k == 3) ? sys_write(1, "\"notification\"", 14) : sys_write(1, "\"request\"", 9) in
      let _3 = (k != 3) ?
        (sys_write(1, ",\"id\":", 6) + ((rd64(ri, 8) != 0) ?
          out_json_str_fd(1, msg + rd64(ri, 24), rd64(ri, 32), m) :
          out_i64_fd(1, rd64(ri, 16), m))) : 0 in
      let _4 = (k == 3 || k == 4) ?
        (sys_write(1, ",\"method\":", 10) + out_json_str_fd(1, msg + rd64(ri, 40), rd64(ri, 48), m)) : 0 in
      let _5 = (k == 2) ?
        (sys_write(1, ",\"code\":", 8) + out_i64_fd(1, rd64(ri, 56), m) +
         sys_write(1, ",\"hasMessage\":", 14) +
         ((rd64(ri, 64) != 0) ? sys_write(1, "true", 4) : sys_write(1, "false", 5))) : 0 in
      let _6 = sys_write(1, "}\n", 2) in
      0 + ((_1 + _2 + _3 + _4 + _5 + _6) & 0)
  : (cstr_eq(sub, (m + 2211136), 13, m) != 0) ?
    (argc < 3) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"validate-file requires <path>\"}\n", 53) in 1 + (_w & 0)) :
    let szp = o_tmp(m) + 1680 in
    let fd = open_regular_nofollow(cli_argv_ptr(2), szp, m) in
    (fd < 0) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n", 46) in 1 + (_w & 0)) :
    let sz = rd64(szp, 0) in
    let fbuf = o_fbuf(m) in
    let r = read_all_fd(fd, fbuf, sz, m) in
    let _c = sys_close(fd) in
    (r < 0 || r != sz) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    run_validate_buf(fbuf, sz, m) + (_c & 0)
  : (cstr_eq(sub, (m + 2211392), 15, m) != 0) ?
    let fbuf = o_fbuf(m) in
    let r = read_all_fd(0, fbuf, 1048576, m) in
    (r < 0) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    run_validate_buf(fbuf, r, m)
  : (let _w = sys_write(2, "{\"ok\":false,\"error\":\"unknown_subcommand\"}\n", 42) in 1 + (_w & 0));

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4194304) in
  (m <= 0) ? sys_exit(1) : (let _ip = init_str_pool(m) in sys_exit(dispatch(cli_argc(), m + (_ip & 0))));
