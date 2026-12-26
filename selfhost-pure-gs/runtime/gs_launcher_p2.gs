// Pure-GS zero-libc S1-S5 fast compiler launcher (gs_launcher_p2.gs).
// Direct port of selfhost-pure-gs/runtime/gs_launcher_p2.c.

/// Write a single byte into arena memory at the given offset.
effect(mmap) fn wr_b(p:int, o:int, v:int) -> int =
  let rc = buf_set_byte(p, o, v & 255) in (rc >= 0) ? p : p;

/// Write an 8-byte little-endian packed word into arena memory.
fn wr_b_pack8(b:int, off:int, w:int, n:int) -> int =
  let b0 = wr_b(b, off, w & 255) in let b1 = n > 1 ? wr_b(b0, off + 1, (w >> 8) & 255) : b0 in let b2 = n > 2 ? wr_b(b1, off + 2, (w >> 16) & 255) : b1 in let b3 = n > 3 ? wr_b(b2, off + 3, (w >> 24) & 255) : b2 in
  let b4 = n > 4 ? wr_b(b3, off + 4, (w >> 32) & 255) : b3 in let b5 = n > 5 ? wr_b(b4, off + 5, (w >> 40) & 255) : b4 in let b6 = n > 6 ? wr_b(b5, off + 6, (w >> 48) & 255) : b5 in
  n > 7 ? wr_b(b6, off + 7, (w >> 56) & 255) : b6;

/// Read an unsigned 32-bit little-endian integer from arena memory.
effect(mmap) fn rd32(p:int, o:int) -> int =
  (buf_byte(p, o) & 255) |
  ((buf_byte(p, o + 1) & 255) << 8) |
  ((buf_byte(p, o + 2) & 255) << 16) |
  ((buf_byte(p, o + 3) & 255) << 24);

/// Read a signed 32-bit little-endian integer from arena memory.
effect(mmap) fn rd_i32(p:int, o:int) -> int =
  let u = rd32(p, o) & 4294967295 in
  (u >= 2147483648) ? (u - 4294967296) : u;

/// Write a 32-bit little-endian integer into arena memory.
effect(mmap) fn wr32(p:int, o:int, v:int) -> int =
  let p1 = wr_b(p, o, v) in let p2 = wr_b(p1, o + 1, v >> 8) in let p3 = wr_b(p2, o + 2, v >> 16) in
  wr_b(p3, o + 3, v >> 24);

/// Read a 64-bit little-endian integer from arena memory.
effect(mmap) fn rd64(p:int, o:int) -> int = buf_u64(p, o);

/// Write a 64-bit little-endian integer into arena memory.
effect(mmap) fn wr64(p:int, o:int, v:int) -> int =
  let _r = buf_set_u64(p, o, v) in p + (_r & 0);

// Layout offsets in m
/// Return arena offset for parsed geometry parameters.
fn o_geo(m:int) -> int = m + 1024;
/// Return arena offset for the Stage 1 binary path buffer.
fn o_ps1(m:int) -> int = m + 1088;
/// Return arena offset for the Stage 2 binary path buffer.
fn o_ps2(m:int) -> int = m + 1600;
/// Return arena offset for the Stage 3 binary path buffer.
fn o_ps3(m:int) -> int = m + 2112;
/// Return arena offset for the Stage 4 binary path buffer.
fn o_ps4(m:int) -> int = m + 2624;
/// Return arena offset for the Stage 5 binary path buffer.
fn o_ps5(m:int) -> int = m + 3136;
/// Return arena offset for the atlas path buffer.
fn o_patl(m:int) -> int = m + 3648;
/// Return arena offset for the launcher execution context struct.
fn o_ctx(m:int) -> int = m + 4160;
/// Return arena offset for the bundler binary path buffer.
fn o_pbnd(m:int) -> int = m + 16384;
/// Return arena offset for the temporary bundled source path buffer.
fn o_tmpb(m:int) -> int = m + 16896;
/// Return arena offset for the bundler argv array.
fn o_bav(m:int) -> int = m + 17024;
/// Return arena offset for child wait status storage.
fn o_wst(m:int) -> int = m + 320;
/// Return arena offset for staged child argv pointers.
fn o_argv(m:int) -> int = m + 328;
/// Return arena offset for staged child envp pointers.
fn o_envp(m:int) -> int = m + 344;

/// Return arena offset of literal string USAGE.
fn S_USAGE(m:int) -> int = m + 8192;
/// Return arena offset of literal string OPT_ORD.
fn S_OPT_ORD(m:int) -> int = m + 8256;
/// Return arena offset of literal string OPT_REG.
fn S_OPT_REG(m:int) -> int = m + 8272;
/// Return arena offset of literal string OPT_SCA.
fn S_OPT_SCA(m:int) -> int = m + 8288;
/// Return arena offset of literal string OPT_BM.
fn S_OPT_BM(m:int) -> int = m + 8304;
/// Return arena offset of literal string OPT_GEO.
fn S_OPT_GEO(m:int) -> int = m + 8320;
/// Return arena offset of literal string OPT_SR.
fn S_OPT_SR(m:int) -> int = m + 8328;
/// Return arena offset of literal string OPT_RR.
fn S_OPT_RR(m:int) -> int = m + 8344;
/// Return arena offset of literal string OPT_ZO.
fn S_OPT_ZO(m:int) -> int = m + 8360;
/// Return arena offset of literal string OPT_NI.
fn S_OPT_NI(m:int) -> int = m + 8376;
/// Return arena offset of literal string OPT_CLI.
fn S_OPT_CLI(m:int) -> int = m + 8392;
/// Return arena offset of literal string OPT_WR.
fn S_OPT_WR(m:int) -> int = m + 8400;
/// Return arena offset of literal string OPT_FD.
fn S_OPT_FD(m:int) -> int = m + 8416;
/// Return arena offset of literal string OPT_CR.
fn S_OPT_CR(m:int) -> int = m + 8432;
/// Return arena offset of literal string OPT_EM.
fn S_OPT_EM(m:int) -> int = m + 8448;
/// Return arena offset of literal string MISS_ORD.
fn S_MISS_ORD(m:int) -> int = m + 8464;
/// Return arena offset of literal string MISS_REG.
fn S_MISS_REG(m:int) -> int = m + 8496;
/// Return arena offset of literal string MISS_SCA.
fn S_MISS_SCA(m:int) -> int = m + 8528;
/// Return arena offset of literal string MISS_BM.
fn S_MISS_BM(m:int) -> int = m + 8560;
/// Return arena offset of literal string MISS_GEO.
fn S_MISS_GEO(m:int) -> int = m + 8592;
/// Return arena offset of literal string MISS_EM.
fn S_MISS_EM(m:int) -> int = m + 8616;
/// Return arena offset of literal string UNK.
fn S_UNK(m:int) -> int = m + 8648;
/// Return arena offset of literal string ENV_PFX.
fn S_ENV_PFX(m:int) -> int = m + 8664;
/// Return arena offset of literal string DEF_GEN.
fn S_DEF_GEN(m:int) -> int = m + 8688;
/// Return arena offset of literal string B_S1.
fn S_B_S1(m:int) -> int = m + 8728;
/// Return arena offset of literal string B_S2.
fn S_B_S2(m:int) -> int = m + 8776;
/// Return arena offset of literal string B_S3.
fn S_B_S3(m:int) -> int = m + 8824;
/// Return arena offset of literal string B_S4.
fn S_B_S4(m:int) -> int = m + 8864;
/// Return arena offset of literal string B_S5.
fn S_B_S5(m:int) -> int = m + 8896;
/// Return arena offset of literal string ATLAS.
fn S_ATLAS(m:int) -> int = m + 8936;
/// Return arena offset of literal string GS_IO.
fn S_GS_IO(m:int) -> int = m + 8976;
/// Return arena offset of literal string GS_OUT.
fn S_GS_OUT(m:int) -> int = m + 8984;
/// Return arena offset of literal string ERR_PATH.
fn S_ERR_PATH(m:int) -> int = m + 8992;
/// Return arena offset of literal string ERR_MEMFD.
fn S_ERR_MEMFD(m:int) -> int = m + 9008;
/// Return arena offset of literal string ERR_FTR.
fn S_ERR_FTR(m:int) -> int = m + 9024;
/// Return arena offset of literal string ERR_MMAP.
fn S_ERR_MMAP(m:int) -> int = m + 9040;
/// Return arena offset of literal string ERR_RSRC.
fn S_ERR_RSRC(m:int) -> int = m + 9056;
/// Return arena offset of literal string ERR_RATL.
fn S_ERR_RATL(m:int) -> int = m + 9072;
/// Return arena offset of literal string ERR_S1.
fn S_ERR_S1(m:int) -> int = m + 9088;
/// Return arena offset of literal string ERR_S2.
fn S_ERR_S2(m:int) -> int = m + 9096;
/// Return arena offset of literal string ERR_S3.
fn S_ERR_S3(m:int) -> int = m + 9104;
/// Return arena offset of literal string ERR_S4.
fn S_ERR_S4(m:int) -> int = m + 9112;
/// Return arena offset of literal string ERR_S5.
fn S_ERR_S5(m:int) -> int = m + 9120;
/// Return arena offset of literal string ERR_205.
fn S_ERR_205(m:int) -> int = m + 9128;
/// Return arena offset of literal string ERR_OOP.
fn S_ERR_OOP(m:int) -> int = m + 9184;
/// Return arena offset of literal string ERR_WOP.
fn S_ERR_WOP(m:int) -> int = m + 9200;
/// Return arena offset of literal string ERR_COP.
fn S_ERR_COP(m:int) -> int = m + 9216;
/// Return arena offset of literal string NL.
fn S_NL(m:int) -> int = m + 9232;
/// Return arena offset of literal string ERR_CLI_NO_EFF.
fn S_ERR_CLI_NO_EFF(m:int) -> int = m + 9248;
/// Return arena offset of literal string OPT_ISO.
fn S_OPT_ISO(m:int) -> int = m + 9312;
/// Return arena offset of literal string OPT_GD.
fn S_OPT_GD(m:int) -> int = m + 9328;
/// Return arena offset of literal string B_BND.
fn S_B_BND(m:int) -> int = m + 9344;
/// Return arena offset of literal string CMD_BND.
fn S_CMD_BND(m:int) -> int = m + 9376;
/// Return arena offset of literal string ERR_BND.
fn S_ERR_BND(m:int) -> int = m + 9392;
/// Return arena offset of literal string TMP_PFX.
fn S_TMP_PFX(m:int) -> int = m + 9408;
/// Return arena offset of literal string TMP_SFX.
fn S_TMP_SFX(m:int) -> int = m + 9424;
/// Return arena offset of literal string ENV_NOC.
fn S_ENV_NOC(m:int) -> int = m + 9440;
/// Return arena offset of literal string PROC_EXE.
fn S_PROC_EXE(m:int) -> int = m + 9456;
/// Initialize literal string B_BND into arena memory.
effect(mmap) fn init_S_B_BND(m:int) -> int =
  let p = S_B_BND(m) in let p7 = wr_b_pack8(p, 0, 7311146985113744231, 8) in let p15 = wr_b_pack8(p7, 8, 7308326720894033778, 8) in let p21 = wr_b_pack8(p15, 16, 439905234546, 6) in
  m + (p21 & 0);
/// Initialize literal string CMD_BND into arena memory.
effect(mmap) fn init_S_CMD_BND(m:int) -> int =
  let p = S_CMD_BND(m) in let p7 = wr_b_pack8(p, 0, 7308326720894020909, 8) in let p8 = wr_b_pack8(p7, 8, 0, 1) in
  m + (p8 & 0);
/// Initialize literal string ERR_BND into arena memory.
effect(mmap) fn init_S_ERR_BND(m:int) -> int =
  let p = S_ERR_BND(m) in let p7 = wr_b_pack8(p, 0, 4921965185260999237, 8) in let p10 = wr_b_pack8(p7, 8, 17740, 3) in
  m + (p10 & 0);
/// Initialize literal string TMP_PFX into arena memory.
effect(mmap) fn init_S_TMP_PFX(m:int) -> int =
  let p = S_TMP_PFX(m) in let p7 = wr_b_pack8(p, 0, 3275074807475827759, 8) in let p10 = wr_b_pack8(p7, 8, 11618, 3) in
  m + (p10 & 0);
/// Initialize literal string TMP_SFX into arena memory.
effect(mmap) fn init_S_TMP_SFX(m:int) -> int =
  let p = S_TMP_SFX(m) in let p3 = wr_b_pack8(p, 0, 7563054, 4) in
  m + (p3 & 0);

/// Initialize literal string USAGE into arena memory.
effect(mmap) fn init_S_USAGE(m:int) -> int =
  let _w0 = wr32(m, 8192, 1734439765) in let _w1 = wr32(m, 8196, 1730165349) in let _w2 = wr32(m, 8200, 1868783475) in let _w3 = wr32(m, 8204, 1818849389) in
  let _w4 = wr32(m, 8208, 1919180645) in let _w5 = wr32(m, 8212, 1852403823) in let _w6 = wr32(m, 8216, 1869823008) in let _w7 = wr32(m, 8220, 1701016181) in
  let _w8 = wr32(m, 8224, 1047750446) in let _w9 = wr32(m, 8228, 1970224160) in let _w10 = wr32(m, 8232, 1953853556) in let _w11 = wr32(m, 8236, 1718379822) in
  let _w12 = wr32(m, 8240, 1868243006) in let _w13 = wr32(m, 8244, 1869182064) in
  let _w14 = wr32(m, 8248, 6124398) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_w10+_w11+_w12+_w13+_w14) & 0);
/// Initialize literal string OPT_ORD into arena memory.
effect(mmap) fn init_S_OPT_ORD(m:int) -> int =
  let _w0 = buf_set_u64(m, 8256, 7020664749254716717) in
  let _w1 = buf_set_u64(m, 8264, 108) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_REG into arena memory.
effect(mmap) fn init_S_OPT_REG(m:int) -> int =
  let _w0 = buf_set_u64(m, 8272, 7957694959391485229) in
  let _w1 = buf_set_u64(m, 8280, 115) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_SCA into arena memory.
effect(mmap) fn init_S_OPT_SCA(m:int) -> int =
  let _w0 = buf_set_u64(m, 8288, 8241987958600838445) in
  let _w1 = buf_set_u64(m, 8296, 115) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_BM into arena memory.
effect(mmap) fn init_S_OPT_BM(m:int) -> int =
  let _w0 = buf_set_u64(m, 8304, 7867063349951999277) in
  let _w1 = buf_set_u64(m, 8312, 7041889) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_GEO into arena memory.
effect(mmap) fn init_S_OPT_GEO(m:int) -> int =
  let _w0 = buf_set_u64(m, 8320, 478442630445) in m + ((_w0) & 0);
/// Initialize literal string OPT_SR into arena memory.
effect(mmap) fn init_S_OPT_SR(m:int) -> int =
  let _w0 = buf_set_u64(m, 8328, 8241987958600838445) in
  let _w1 = buf_set_u64(m, 8336, 32770349001437741) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_RR into arena memory.
effect(mmap) fn init_S_OPT_RR(m:int) -> int =
  let _w0 = buf_set_u64(m, 8344, 7957694959391485229) in
  let _w1 = buf_set_u64(m, 8352, 32770349001437741) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_ZO into arena memory.
effect(mmap) fn init_S_OPT_ZO(m:int) -> int =
  let _w0 = buf_set_u64(m, 8360, 8011181849281441069) in
  let _w1 = buf_set_u64(m, 8368, 1684369015) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_NI into arena memory.
effect(mmap) fn init_S_OPT_NI(m:int) -> int =
  let _w0 = buf_set_u64(m, 8376, 8030878204395662637) in
  let _w1 = buf_set_u64(m, 8384, 1702125932) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_ISO into arena memory.
effect(mmap) fn init_S_OPT_ISO(m:int) -> int =
  let _w0 = buf_set_u64(m, 9312, 8386103207074016557) in
  let _w1 = buf_set_u64(m, 9320, 101) in m + ((_w0+_w1) & 0);
/// Initialize literal string ENV_NOC into arena memory.
effect(mmap) fn init_S_ENV_NOC(m:int) -> int =
  let _w0 = buf_set_u64(m, 9440, 4702707230126854983) in
  let _w1 = buf_set_u64(m, 9448, 211481348163) in m + ((_w0+_w1) & 0);
/// Initialize literal string PROC_EXE into arena memory.
effect(mmap) fn init_S_PROC_EXE(m:int) -> int =
  let _w0 = buf_set_u64(m, 9456, 7310238724270485551) in
  let _w1 = buf_set_u64(m, 9464, 111567768086124) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_GD into arena memory.
effect(mmap) fn init_S_OPT_GD(m:int) -> int =
  let _w0 = buf_set_u64(m, 9328, 7594244823824411949) in
  let _w1 = buf_set_u64(m, 9336, 114) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_CLI into arena memory.
effect(mmap) fn init_S_OPT_CLI(m:int) -> int =
  let _w0 = buf_set_u64(m, 8392, 452790005037) in m + ((_w0) & 0);
/// Initialize literal string OPT_WR into arena memory.
effect(mmap) fn init_S_OPT_WR(m:int) -> int =
  let _w0 = buf_set_u64(m, 8400, 8227343576216317229) in
  let _w1 = buf_set_u64(m, 8408, 25456) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_FD into arena memory.
effect(mmap) fn init_S_OPT_FD(m:int) -> int =
  let _w0 = buf_set_u64(m, 8416, 8315383735968279853) in
  let _w1 = buf_set_u64(m, 8424, 1919509549) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_CR into arena memory.
effect(mmap) fn init_S_OPT_CR(m:int) -> int =
  let _w0 = buf_set_u64(m, 8432, 8242481717000219949) in
  let _w1 = buf_set_u64(m, 8440, 1869901945) in m + ((_w0+_w1) & 0);
/// Initialize literal string OPT_EM into arena memory.
effect(mmap) fn init_S_OPT_EM(m:int) -> int =
  let _w0 = buf_set_u64(m, 8448, 8386658421572971821) in
  let _w1 = buf_set_u64(m, 8456, 461497265453) in m + ((_w0+_w1) & 0);
/// Initialize literal string MISS_ORD into arena memory.
effect(mmap) fn init_S_MISS_ORD(m:int) -> int =
  let _w0 = wr32(m, 8464, 1936943437) in let _w1 = wr32(m, 8468, 543649385) in let _w2 = wr32(m, 8472, 1970037110) in let _w3 = wr32(m, 8476, 1868963941) in
  let _w4 = wr32(m, 8480, 757932146) in let _w5 = wr32(m, 8484, 1768190575) in
  let _w6 = wr32(m, 8488, 7102830) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6) & 0);
/// Initialize literal string MISS_REG into arena memory.
effect(mmap) fn init_S_MISS_REG(m:int) -> int =
  let _w0 = wr32(m, 8496, 1936943437) in let _w1 = wr32(m, 8500, 543649385) in let _w2 = wr32(m, 8504, 1970037110) in let _w3 = wr32(m, 8508, 1868963941) in
  let _w4 = wr32(m, 8512, 757932146) in let _w5 = wr32(m, 8516, 1768383858) in
  let _w6 = wr32(m, 8520, 7564911) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6) & 0);
/// Initialize literal string MISS_SCA into arena memory.
effect(mmap) fn init_S_MISS_SCA(m:int) -> int =
  let _w0 = wr32(m, 8528, 1936943437) in let _w1 = wr32(m, 8532, 543649385) in let _w2 = wr32(m, 8536, 1970037110) in let _w3 = wr32(m, 8540, 1868963941) in
  let _w4 = wr32(m, 8544, 757932146) in let _w5 = wr32(m, 8548, 1818321779) in
  let _w6 = wr32(m, 8552, 7565921) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6) & 0);
/// Initialize literal string MISS_BM into arena memory.
effect(mmap) fn init_S_MISS_BM(m:int) -> int =
  let _w0 = wr32(m, 8560, 1936943437) in let _w1 = wr32(m, 8564, 543649385) in let _w2 = wr32(m, 8568, 1970037110) in let _w3 = wr32(m, 8572, 1868963941) in
  let _w4 = wr32(m, 8576, 757932146) in let _w5 = wr32(m, 8580, 1819242338) in let _w6 = wr32(m, 8584, 1935764781) in let _w7 = wr_b(m, 8588, 107) in
  let _w8 = wr_b(m, 8589, 0) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8) & 0);
/// Initialize literal string MISS_GEO into arena memory.
effect(mmap) fn init_S_MISS_GEO(m:int) -> int =
  let _w0 = wr32(m, 8592, 1936943437) in let _w1 = wr32(m, 8596, 543649385) in let _w2 = wr32(m, 8600, 1970037110) in let _w3 = wr32(m, 8604, 1868963941) in let _w4 = wr32(m, 8608, 757932146) in
  let _w5 = wr32(m, 8612, 7300455) in m + ((_w0+_w1+_w2+_w3+_w4+_w5) & 0);
/// Initialize literal string MISS_EM into arena memory.
effect(mmap) fn init_S_MISS_EM(m:int) -> int =
  let _w0 = wr32(m, 8616, 1936943437) in let _w1 = wr32(m, 8620, 543649385) in let _w2 = wr32(m, 8624, 1970037110) in let _w3 = wr32(m, 8628, 1868963941) in
  let _w4 = wr32(m, 8632, 757932146) in let _w5 = wr32(m, 8636, 1701209701) in let _w6 = wr32(m, 8640, 1831695459) in
  let _w7 = wr32(m, 8644, 7041889) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7) & 0);
/// Initialize literal string UNK into arena memory.
effect(mmap) fn init_S_UNK(m:int) -> int =
  let _w0 = wr32(m, 8648, 1852534357) in let _w1 = wr32(m, 8652, 544110447) in let _w2 = wr32(m, 8656, 1769238639) in let _w3 = wr_b(m, 8660, 111) in let _w4 = wr_b(m, 8661, 110) in
  let _w5 = wr_b(m, 8662, 0) in m + ((_w0+_w1+_w2+_w3+_w4+_w5) & 0);
/// Initialize literal string ENV_PFX into arena memory.
effect(mmap) fn init_S_ENV_PFX(m:int) -> int =
  let _w0 = buf_set_u64(m, 8664, 5207933879735767879) in let _w1 = buf_set_u64(m, 8672, 6867502654630941519) in
  let _w2 = buf_set_u64(m, 8680, 1028802884) in m + ((_w0+_w1+_w2) & 0);
/// Initialize literal string DEF_GEN into arena memory.
effect(mmap) fn init_S_DEF_GEN(m:int) -> int =
  let _w0 = buf_set_u64(m, 8688, 8030604434708001583) in let _w1 = buf_set_u64(m, 8696, 8315667409883325802) in let _w2 = buf_set_u64(m, 8704, 8246987455168733997) in let _w3 = buf_set_u64(m, 8712, 7021786293846093667) in
  let _w4 = buf_set_u64(m, 8720, 6579572) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string B_S1 into arena memory.
effect(mmap) fn init_S_B_S1(m:int) -> int =
  let _w0 = buf_set_u64(m, 8728, 8299401247563473262) in let _w1 = buf_set_u64(m, 8736, 7955940130210084207) in let _w2 = buf_set_u64(m, 8744, 3276776026909074806) in let _w3 = buf_set_u64(m, 8752, 3274791361041757538) in
  let _w4 = buf_set_u64(m, 8760, 7810700223645116780) in
  let _w5 = buf_set_u64(m, 8768, 102) in m + ((_w0+_w1+_w2+_w3+_w4+_w5) & 0);
/// Initialize literal string B_S2 into arena memory.
effect(mmap) fn init_S_B_S2(m:int) -> int =
  let _w0 = buf_set_u64(m, 8776, 8299401247563473262) in let _w1 = buf_set_u64(m, 8784, 7955940130210084207) in let _w2 = buf_set_u64(m, 8792, 3276776026909074806) in let _w3 = buf_set_u64(m, 8800, 8243124901069940082) in
  let _w4 = buf_set_u64(m, 8808, 7290897292518321197) in
  let _w5 = buf_set_u64(m, 8816, 26220) in m + ((_w0+_w1+_w2+_w3+_w4+_w5) & 0);
/// Initialize literal string B_S3 into arena memory.
effect(mmap) fn init_S_B_S3(m:int) -> int =
  let _w0 = buf_set_u64(m, 8824, 8227343653525545326) in let _w1 = buf_set_u64(m, 8832, 8246140827155260261) in let _w2 = buf_set_u64(m, 8840, 3274802424726252143) in let _w3 = buf_set_u64(m, 8848, 7810700223645116780) in
  let _w4 = buf_set_u64(m, 8856, 102) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string B_S4 into arena memory.
effect(mmap) fn init_S_B_S4(m:int) -> int =
  let _w0 = buf_set_u64(m, 8864, 8227343653525545326) in let _w1 = buf_set_u64(m, 8872, 7882756632221803365) in let _w2 = buf_set_u64(m, 8880, 7596496640818836585) in
  let _w3 = buf_set_u64(m, 8888, 28829629451629934) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string B_S5 into arena memory.
effect(mmap) fn init_S_B_S5(m:int) -> int =
  let _w0 = buf_set_u64(m, 8896, 8227343653525545326) in let _w1 = buf_set_u64(m, 8904, 7810699038183875429) in let _w2 = buf_set_u64(m, 8912, 8243112814930832742) in let _w3 = buf_set_u64(m, 8920, 7290897292518321197) in
  let _w4 = buf_set_u64(m, 8928, 26220) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string ATLAS into arena memory.
effect(mmap) fn init_S_ATLAS(m:int) -> int =
  let _w0 = buf_set_u64(m, 8936, 8227343653525545326) in let _w1 = buf_set_u64(m, 8944, 7955940126166573925) in let _w2 = buf_set_u64(m, 8952, 8028075781285639283) in let _w3 = buf_set_u64(m, 8960, 3347126066503298414) in
  let _w4 = buf_set_u64(m, 8968, 3289971) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string GS_IO into arena memory.
effect(mmap) fn init_S_GS_IO(m:int) -> int =
  let _w0 = wr32(m, 8976, 1767863143) in let _w1 = wr_b(m, 8980, 111) in
  let _w2 = wr_b(m, 8981, 0) in m + ((_w0+_w1+_w2) & 0);
/// Initialize literal string GS_OUT into arena memory.
effect(mmap) fn init_S_GS_OUT(m:int) -> int =
  let _w0 = wr32(m, 8984, 1868526439) in let _w1 = wr_b(m, 8988, 117) in let _w2 = wr_b(m, 8989, 116) in
  let _w3 = wr_b(m, 8990, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_PATH into arena memory.
effect(mmap) fn init_S_ERR_PATH(m:int) -> int =
  let _w0 = wr32(m, 8992, 542265925) in let _w1 = wr32(m, 8996, 1752457584) in
  let _w2 = wr_b(m, 9000, 0) in m + ((_w0+_w1+_w2) & 0);
/// Initialize literal string ERR_MEMFD into arena memory.
effect(mmap) fn init_S_ERR_MEMFD(m:int) -> int =
  let _w0 = wr32(m, 9008, 542265925) in let _w1 = wr32(m, 9012, 1718445421) in let _w2 = wr_b(m, 9016, 100) in
  let _w3 = wr_b(m, 9017, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_FTR into arena memory.
effect(mmap) fn init_S_ERR_FTR(m:int) -> int =
  let _w0 = wr32(m, 9024, 542265925) in let _w1 = wr32(m, 9028, 1970435174) in let _w2 = wr32(m, 9032, 1952539502) in let _w3 = wr_b(m, 9036, 101) in
  let _w4 = wr_b(m, 9037, 0) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string ERR_MMAP into arena memory.
effect(mmap) fn init_S_ERR_MMAP(m:int) -> int =
  let _w0 = wr32(m, 9040, 542265925) in let _w1 = wr32(m, 9044, 1885433197) in
  let _w2 = wr_b(m, 9048, 0) in m + ((_w0+_w1+_w2) & 0);
/// Initialize literal string ERR_RSRC into arena memory.
effect(mmap) fn init_S_ERR_RSRC(m:int) -> int =
  let _w0 = wr32(m, 9056, 542265925) in let _w1 = wr32(m, 9060, 1684104562) in let _w2 = wr32(m, 9064, 1668444960) in
  let _w3 = wr_b(m, 9068, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_RATL into arena memory.
effect(mmap) fn init_S_ERR_RATL(m:int) -> int =
  let _w0 = wr32(m, 9072, 542265925) in let _w1 = wr32(m, 9076, 1684104562) in let _w2 = wr32(m, 9080, 1819566368) in let _w3 = wr_b(m, 9084, 97) in let _w4 = wr_b(m, 9085, 115) in
  let _w5 = wr_b(m, 9086, 0) in m + ((_w0+_w1+_w2+_w3+_w4+_w5) & 0);
/// Initialize literal string ERR_S1 into arena memory.
effect(mmap) fn init_S_ERR_S1(m:int) -> int =
  let _w0 = wr32(m, 9088, 542265925) in let _w1 = wr_b(m, 9092, 83) in let _w2 = wr_b(m, 9093, 49) in
  let _w3 = wr_b(m, 9094, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_S2 into arena memory.
effect(mmap) fn init_S_ERR_S2(m:int) -> int =
  let _w0 = wr32(m, 9096, 542265925) in let _w1 = wr_b(m, 9100, 83) in let _w2 = wr_b(m, 9101, 50) in
  let _w3 = wr_b(m, 9102, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_S3 into arena memory.
effect(mmap) fn init_S_ERR_S3(m:int) -> int =
  let _w0 = wr32(m, 9104, 542265925) in let _w1 = wr_b(m, 9108, 83) in let _w2 = wr_b(m, 9109, 51) in
  let _w3 = wr_b(m, 9110, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_S4 into arena memory.
effect(mmap) fn init_S_ERR_S4(m:int) -> int =
  let _w0 = wr32(m, 9112, 542265925) in let _w1 = wr_b(m, 9116, 83) in let _w2 = wr_b(m, 9117, 52) in
  let _w3 = wr_b(m, 9118, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_S5 into arena memory.
effect(mmap) fn init_S_ERR_S5(m:int) -> int =
  let _w0 = wr32(m, 9120, 542265925) in let _w1 = wr_b(m, 9124, 83) in let _w2 = wr_b(m, 9125, 53) in
  let _w3 = wr_b(m, 9126, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_205 into arena memory.
effect(mmap) fn init_S_ERR_205(m:int) -> int =
  let _w0 = wr32(m, 9128, 542265925) in let _w1 = wr32(m, 9132, 892351021) in let _w2 = wr32(m, 9136, 757932090) in let _w3 = wr32(m, 9140, 762542451) in
  let _w4 = wr32(m, 9144, 1680700262) in let _w5 = wr32(m, 9148, 1914729065) in let _w6 = wr32(m, 9152, 1769304421) in let _w7 = wr32(m, 9156, 544433522) in
  let _w8 = wr32(m, 9160, 1701209701) in let _w9 = wr32(m, 9164, 1713927267) in let _w10 = wr32(m, 9168, 1869766515) in let _w11 = wr32(m, 9172, 1601398396) in
  let _w12 = wr32(m, 9176, 2717554) in m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_w10+_w11+_w12) & 0);
/// Initialize literal string ERR_OOP into arena memory.
effect(mmap) fn init_S_ERR_OOP(m:int) -> int =
  let _w0 = wr32(m, 9184, 542265925) in let _w1 = wr32(m, 9188, 1852141679) in let _w2 = wr32(m, 9192, 1953853216) in
  let _w3 = wr_b(m, 9196, 0) in m + ((_w0+_w1+_w2+_w3) & 0);
/// Initialize literal string ERR_WOP into arena memory.
effect(mmap) fn init_S_ERR_WOP(m:int) -> int =
  let _w0 = wr32(m, 9200, 542265925) in let _w1 = wr32(m, 9204, 1953067639) in let _w2 = wr32(m, 9208, 1970217061) in let _w3 = wr_b(m, 9212, 116) in
  let _w4 = wr_b(m, 9213, 0) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string ERR_COP into arena memory.
effect(mmap) fn init_S_ERR_COP(m:int) -> int =
  let _w0 = wr32(m, 9216, 542265925) in let _w1 = wr32(m, 9220, 1869441123) in let _w2 = wr32(m, 9224, 1970217060) in let _w3 = wr_b(m, 9228, 116) in
  let _w4 = wr_b(m, 9229, 0) in m + ((_w0+_w1+_w2+_w3+_w4) & 0);
/// Initialize literal string NL into arena memory.
effect(mmap) fn init_S_NL(m:int) -> int =
  let _w0 = wr_b(m, 9232, 10) in
  let _w1 = wr_b(m, 9233, 0) in m + ((_w0+_w1) & 0);
/// Initialize literal string ERR_CLI_NO_EFF into arena memory.
effect(mmap) fn init_S_ERR_CLI_NO_EFF(m:int) -> int =
  let _w0 = wr32(m, 9248, 1868767867) in let _w1 = wr32(m, 9252, 975332708) in let _w2 = wr32(m, 9256, 1130317090) in let _w3 = wr32(m, 9260, 1314867532) in
  let _w4 = wr32(m, 9264, 1178951503) in let _w5 = wr32(m, 9268, 1413694790) in let _w6 = wr32(m, 9272, 1814178850) in let _w7 = wr32(m, 9276, 577072745) in
  let _w8 = wr32(m, 9280, 573321530) in let _w9 = wr32(m, 9284, 577531747) in let _w10 = wr32(m, 9288, 8204602) in
  m + ((_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_w10) & 0);

/// Initialize all static literal strings into arena memory on cold start.
effect(mmap) fn init_strings_cold(m:int) -> int =
  let _s = m in let _s = init_S_USAGE(_s) in let _s = init_S_MISS_ORD(_s) in let _s = init_S_MISS_REG(_s) in let _s = init_S_MISS_SCA(_s) in let _s = init_S_MISS_BM(_s) in
  let _s = init_S_MISS_GEO(_s) in let _s = init_S_MISS_EM(_s) in let _s = init_S_UNK(_s) in let _s = init_S_GS_IO(_s) in let _s = init_S_GS_OUT(_s) in let _s = init_S_ERR_PATH(_s) in
  let _s = init_S_ERR_MEMFD(_s) in let _s = init_S_ERR_FTR(_s) in let _s = init_S_ERR_MMAP(_s) in let _s = init_S_ERR_RSRC(_s) in let _s = init_S_ERR_RATL(_s) in let _s = init_S_ERR_S1(_s) in
  let _s = init_S_ERR_S2(_s) in let _s = init_S_ERR_S3(_s) in let _s = init_S_ERR_S4(_s) in let _s = init_S_ERR_S5(_s) in let _s = init_S_ERR_205(_s) in let _s = init_S_ERR_OOP(_s) in
  let _s = init_S_ERR_WOP(_s) in let _s = init_S_ERR_COP(_s) in let _s = init_S_NL(_s) in let _s = init_S_ERR_CLI_NO_EFF(_s) in let _s = init_S_B_BND(_s) in let _s = init_S_CMD_BND(_s) in
  let _s = init_S_ERR_BND(_s) in let _s = init_S_TMP_PFX(_s) in
  let _s = init_S_TMP_SFX(_s) in _s;

/// Ensure static literal strings are initialized in arena memory.
effect(mmap) fn init_strings(m:int) -> int =
  let _s = m in let _s = init_S_OPT_ORD(_s) in let _s = init_S_OPT_REG(_s) in let _s = init_S_OPT_SCA(_s) in let _s = init_S_OPT_BM(_s) in let _s = init_S_OPT_GEO(_s) in
  let _s = init_S_OPT_SR(_s) in let _s = init_S_OPT_RR(_s) in let _s = init_S_OPT_ZO(_s) in let _s = init_S_OPT_NI(_s) in let _s = init_S_OPT_ISO(_s) in let _s = init_S_OPT_GD(_s) in
  let _s = init_S_ENV_NOC(_s) in let _s = init_S_OPT_CLI(_s) in let _s = init_S_OPT_WR(_s) in let _s = init_S_OPT_FD(_s) in let _s = init_S_OPT_CR(_s) in let _s = init_S_OPT_EM(_s) in
  let _s = init_S_ENV_PFX(_s) in let _s = init_S_DEF_GEN(_s) in let _s = init_S_B_S1(_s) in let _s = init_S_B_S2(_s) in let _s = init_S_B_S3(_s) in let _s = init_S_B_S4(_s) in let _s = init_S_B_S5(_s) in
  let _s = init_S_ATLAS(_s) in _s;

// ---- String helpers ----
/// Advance one byte while computing a NUL-terminated string length.
effect(mmap) fn s_len_step(c:int, _i:int) -> int =
  (rd64(c, 16) != 0) ? c :
  let p = rd64(c, 0) in let n = rd64(c, 8) in
  (buf_byte(p, n) == 0) ? wr64(c, 16, 1) : wr64(c, 8, n + 1);

/// Return the length of a NUL-terminated string in arena memory.
effect(mmap) fn s_len(p:int, m:int) -> int =
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(c, 0, p), 8, 0), 16, 0) in let c1 = iterate(s_len_step, 4096, c0) in
  rd64(c1, 8);

/// Compare one byte pair while testing arena string equality.
effect(mmap) fn s_eq_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let a = rd64(c, 0) in let b = rd64(c, 8) in let i = rd64(c, 16) in let ca = buf_byte(a, i) & 255 in let cb = buf_byte(b, i) & 255 in
  (ca != cb) ? wr64(wr64(c, 32, 0), 24, 1) :
  (ca == 0) ? wr64(wr64(c, 32, 1), 24, 1) :
  wr64(c, 16, i + 1);

/// Check whether two NUL-terminated arena strings are equal.
effect(mmap) fn s_eq(a:int, b:int, m:int) -> int =
  (buf_byte(a, 0) != buf_byte(b, 0) || buf_byte(a, 1) != buf_byte(b, 1) || buf_byte(a, 2) != buf_byte(b, 2)) ? 0 :
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, a), 8, b), 16, 0), 24, 0), 32, 0) in let c1 = iterate(s_eq_step, 32, c0) in
  buf_u64(c1, 32);

/// Compare one byte pair while testing a string prefix.
effect(mmap) fn s_prefix_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let s = rd64(c, 0) in let p = rd64(c, 8) in let i = rd64(c, 16) in let cp = buf_byte(p, i) & 255 in
  (cp == 0) ? wr64(wr64(c, 32, 1), 24, 1) :
  let cs = buf_byte(s, i) & 255 in
  (cs != cp) ? wr64(wr64(c, 32, 0), 24, 1) :
  wr64(c, 16, i + 1);

/// Check whether an arena string starts with a given prefix.
effect(mmap) fn s_prefix(s:int, p:int, m:int) -> int =
  (buf_byte(s, 0) != buf_byte(p, 0) || buf_byte(s, 1) != buf_byte(p, 1) || buf_byte(s, 2) != buf_byte(p, 2)) ? 0 :
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, s), 8, p), 16, 0), 24, 0), 32, 0) in let c1 = iterate(s_prefix_step, 32, c0) in
  buf_u64(c1, 32);

/// Write an error message to stderr and terminate with exit code.
effect(fs_rw, mmap, exit_group) fn die(msg:int, code:int, m:int) -> int =
  let mc = init_strings_cold(m) in let n = s_len(msg, mc) in let _w1 = sys_write(2, msg, n) in let _w2 = sys_write(2, S_NL(m), 1) in
  sys_exit(code + ((_w1 + _w2) & 0));


// ---- Source-buffer effect(...) declaration check (fail-closed for --cli) ----
/// Check whether a byte is valid inside an identifier.
effect(mmap) fn is_ident_b(ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95) ? 1 : 0;

/// Check whether the source slice contains an effect annotation at offset.
effect(mmap) fn match_effect_at(src:int, len:int, i:int) -> int =
  (i + 7 > len) ? 0 :
  ((buf_byte(src, i) & 255) != 101) ? 0 :
  ((buf_byte(src, i + 1) & 255) != 102) ? 0 :
  ((buf_byte(src, i + 2) & 255) != 102) ? 0 :
  ((buf_byte(src, i + 3) & 255) != 101) ? 0 :
  ((buf_byte(src, i + 4) & 255) != 99) ? 0 :
  ((buf_byte(src, i + 5) & 255) != 116) ? 0 :
  ((buf_byte(src, i + 6) & 255) != 40) ? 0 :
  (i > 0 && is_ident_b(buf_byte(src, i - 1) & 255) != 0) ? 0 : 1;

/// Scan one byte for an effect keyword.
effect(mmap) fn eff_scan_b_step(c:int, _i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let i = rd64(c, 16) in let end_i = rd64(c, 40) in
  (i >= end_i) ? c :
  let src = rd64(c, 0) in let len = rd64(c, 8) in let in_cmt = rd64(c, 24) in let ch = buf_byte(src, i) & 255 in
  (in_cmt != 0) ?
    ((ch == 10) ? wr64(wr64(c, 24, 0), 16, i + 1) : wr64(c, 16, i + 1)) :
  (ch == 47 && i + 1 < len && (buf_byte(src, i + 1) & 255) == 47) ?
    wr64(wr64(c, 24, 1), 16, i + 2) :
  (match_effect_at(src, len, i) != 0) ?
    wr64(c, 32, 1) :
  wr64(c, 16, i + 1);

/// Scan an aligned chunk for effect annotations.
effect(mmap) fn eff_scan_chunk_step(c:int, _i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let off = rd64(c, 16) in let tot = rd64(c, 8) in
  (off >= tot) ? c :
  let rem = tot - off in let ch = (rem > 4096) ? 4096 : rem in let c0 = wr64(c, 40, off + ch) in let c1 = iterate(eff_scan_b_step, ch, c0) in
  (rd64(c1, 32) != 0) ? c1 :
  (rd64(c1, 16) < off + ch) ? wr64(c1, 16, off + ch) : c1;

/// Check whether a source buffer declares any explicit effect annotation.
effect(mmap) fn src_has_effect(src:int, len:int, m:int) -> int =
  (len < 7) ? 0 :
  let chunks = (len + 4095) / 4096 in let c = o_ctx(m) + 128 in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, src), 8, len), 16, 0), 24, 0), 32, 0), 40, 0) in let c1 = iterate(eff_scan_chunk_step, chunks, c0) in
  (rd64(c1, 32) != 0) ? 1 : 0;

// ---- Wave 1: Automatic effect inference from sys_* calls (removes manual --em / S_ERR_CLI_NO_EFF / S_ERR_205) ----
/// Match a 4-byte ASCII sequence at a source offset.
effect(mmap) fn match_b4(src:int, len:int, i:int, sig:int) -> int =
  (i + 4 > len) ? 0 :
  ((buf_byte(src, i) & 255) == (sig & 255) &&
   (buf_byte(src, i + 1) & 255) == ((sig >> 8) & 255) &&
   (buf_byte(src, i + 2) & 255) == ((sig >> 16) & 255) &&
   (buf_byte(src, i + 3) & 255) == ((sig >> 24) & 255)) ? 1 : 0;

/// Map a syscall intrinsic name to its inferred effect mask bit.
effect(mmap) fn match_sys_eff(src:int, len:int, i:int) -> int =
  (match_b4(src, len, i, 1601403251) == 0) ? 0 :
  (i > 0 && is_ident_b(buf_byte(src, i - 1) & 255) != 0) ? 0 :
  let j = i + 4 in
  (match_b4(src, len, j, 1668246627) != 0 ||
   match_b4(src, len, j, 1869504878) != 0 ||
   match_b4(src, len, j, 1953785191) != 0) ? 8 :
  (match_b4(src, len, j, 1852141679) != 0 ||
   match_b4(src, len, j, 1684104562) != 0 ||
   match_b4(src, len, j, 1701147500) != 0 ||
   match_b4(src, len, j, 1685349735) != 0 ||
   match_b4(src, len, j, 1936682083) != 0 ||
   match_b4(src, len, j, 1635021670) != 0 ||
   match_b4(src, len, j, 1952543859) != 0 ||
   match_b4(src, len, j, 1719100782) != 0) ? 16 :
  (match_b4(src, len, j, 1953067639) != 0 ||
   match_b4(src, len, j, 1768713845) != 0 ||
   match_b4(src, len, j, 1768188781) != 0 ||
   match_b4(src, len, j, 1634624882) != 0 ||
   match_b4(src, len, j, 1970435174) != 0 ||
   match_b4(src, len, j, 1869441123) != 0 ||
   match_b4(src, len, j, 1718445421) != 0) ? 32 :
  (match_b4(src, len, j, 1801678707) != 0 ||
   match_b4(src, len, j, 1852731235) != 0 ||
   match_b4(src, len, j, 1684957538) != 0 ||
   match_b4(src, len, j, 1953720684) != 0 ||
   match_b4(src, len, j, 1701012321) != 0 ||
   match_b4(src, len, j, 1684956531) != 0 ||
   match_b4(src, len, j, 1986225522) != 0) ? 64 :
  (match_b4(src, len, j, 1885433197) != 0 ||
   match_b4(src, len, j, 1835955565) != 0 ||
   match_b4(src, len, j, 1869770861) != 0) ? 128 : 0;

/// Check whether an 8-byte word contains a target byte using SWAR.
effect(mmap) fn has_byte8(w:int, rep:int) -> int =
  let x = w ^ rep in
  ((x - 72340172838076673) & (x ^ -1) & (-9187201950435737472)) != 0 ? 1 : 0;

/// Scan one byte while inferring effect bits from source.
effect(mmap) fn inf_scan_b_step(c:int, _i:int) -> int =
  let i = rd64(c, 16) in let end_i = rd64(c, 40) in
  (i >= end_i) ? c :
  let src = rd64(c, 0) in let in_cmt = rd64(c, 24) in
  (i + 8 <= end_i &&
   ((in_cmt != 0 && has_byte8(buf_u64(src, i), 723401728380766730) == 0) ||
    (in_cmt == 0 &&
     has_byte8(buf_u64(src, i), 8319119876378817395) == 0 &&
     has_byte8(buf_u64(src, i), 3399988123389603631) == 0))) ?
    wr64(c, 16, i + 8) :
  let len = rd64(c, 8) in let ch = buf_byte(src, i) & 255 in
  (in_cmt != 0) ?
    ((ch == 10) ? wr64(wr64(c, 24, 0), 16, i + 1) : wr64(c, 16, i + 1)) :
  (ch == 47 && i + 1 < len && (buf_byte(src, i + 1) & 255) == 47) ?
    wr64(wr64(c, 24, 1), 16, i + 2) :
  (ch != 115) ? wr64(c, 16, i + 1) :
  let bit = match_sys_eff(src, len, i) in let c1 = (bit != 0) ? wr64(c, 32, rd64(c, 32) | bit) : c in
  wr64(c1, 16, i + 1);

/// Scan an aligned chunk while inferring effect bits from source.
effect(mmap) fn inf_scan_chunk_step(c:int, _i:int) -> int =
  let off = rd64(c, 16) in let tot = rd64(c, 8) in
  (off >= tot) ? c :
  let rem = tot - off in let ch = (rem > 4096) ? 4096 : rem in let c0 = wr64(c, 40, off + ch) in let c1 = iterate(inf_scan_b_step, ch, c0) in
  (rd64(c1, 16) < off + ch) ? wr64(c1, 16, off + ch) : c1;

/// Infer the required effect bitmask from source intrinsics.
effect(mmap) fn infer_src_effects(src:int, len:int, m:int) -> int =
  (len < 8) ? 0 :
  let chunks = (len + 4095) / 4096 in let c = o_ctx(m) + 128 in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, src), 8, len), 16, 0), 24, 0), 32, 0), 40, 0) in let c1 = iterate(inf_scan_chunk_step, chunks, c0) in
  rd64(c1, 32) & 248;

// ---- Copy helpers (chunked to stay well under S1 iterate cap 524288) ----
/// Copy one byte during bounded memory copy.
effect(mmap) fn copy_b_step(c:int, _i:int) -> int =
  let i = rd64(c, 16) in let n = rd64(c, 24) in
  (i >= n) ? c :
  let src = rd64(c, 0) in let dst = rd64(c, 8) in let _w = wr_b(dst, i, buf_byte(src, i)) in
  wr64(c, 16, i + 1 + (_w & 0));

/// Copy an aligned 8-byte chunk during memory copy.
effect(mmap) fn copy_chunk_step(c:int, _i:int) -> int =
  let off = rd64(c, 16) in let tot = rd64(c, 24) in
  (off >= tot) ? c :
  let rem = tot - off in let ch = (rem > 4096) ? 4096 : rem in let src = rd64(c, 0) + off in let dst = rd64(c, 8) + off in let sc = c + 64 in let sc0 = wr64(wr64(wr64(wr64(sc, 0, src), 8, dst), 16, 0), 24, ch) in
  let _s1 = iterate(copy_b_step, ch, sc0) in
  wr64(c, 16, off + ch + (_s1 & 0));

/// Copy a bounded byte range between arena offsets.
effect(mmap) fn m_copy(dst:int, src:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let chunks = (n + 4095) / 4096 in let c = o_ctx(m) + 128 in let c0 = wr64(wr64(wr64(wr64(c, 0, src), 8, dst), 16, 0), 24, n) in let _c1 = iterate(copy_chunk_step, chunks, c0) in
  (_c1 & 0);

// ---- Byte-to-u32 expand (for S1 source; dst is fresh zeroed anonymous mmap) ----
/// Expand one byte step from source into the u32 stage buffer.
effect(mmap) fn exp_b_fast(dst:int, i:int, src:int) -> int =
  let _w = buf_set_byte(dst, i * 4, buf_byte(src, i) & 255) in
  dst + (_w & 0);

/// Expand raw source bytes into aligned u32 stage input.
effect(mmap) fn expand_src_u32(dst:int, src:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let _r = iterate(exp_b_fast, n, dst, src) in
  (_r + m) & 0;

// ---- Unpack S5 words -> bytes (elf_buf[i] = s5_out[0x100 + i*4]) ----
/// Unpack one byte step from the S5 output buffer.
effect(mmap) fn unp_b_fast(dst:int, i:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i * 4) & 255) in
  dst + (_w & 0);

/// Unpack Stage 5 encoded ELF64 words into raw binary bytes.
effect(mmap) fn unpack_s5_elf(dst:int, src:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let _r = iterate(unp_b_fast, n, dst, src) in
  (_r + m) & 0;

/// Join a directory path and filename with a single slash.
effect(fs_rw, mmap, exit_group) fn join_path(dst:int, dir:int, name:int, m:int) -> int =
  let dl = s_len(dir, m) in let nl = s_len(name, m) in
  (dl + 1 + nl + 1 > 512) ? die(S_ERR_PATH(m), 1, m) :
  let _c1 = m_copy(dst, dir, dl, m) in let _sl = wr_b(dst, dl, 47) in let _c2 = m_copy(dst + dl + 1, name, nl, m) in let _z = wr_b(dst, dl + 1 + nl, 0) in
  (_c1 + _sl + _c2 + _z) & 0;

// ---- Parse int / geo ----
/// Accumulate one decimal digit while parsing a 64-bit integer.
effect(mmap) fn parse_i64_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let s = rd64(c, 0) in let i = rd64(c, 8) in let v = rd64(c, 16) in let ch = buf_byte(s, i) & 255 in
  (ch < 48 || ch > 57) ? wr64(c, 24, 1) :
  wr64(wr64(c, 16, v * 10 + (ch - 48)), 8, i + 1);

/// Parse a NUL-terminated decimal integer string.
effect(mmap) fn parse_i64(s:int, m:int) -> int =
  let neg = (buf_byte(s, 0) == 45) ? 1 : 0 in let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(c, 0, s), 8, neg), 16, 0), 24, 0) in let c1 = iterate(parse_i64_step, 64, c0) in let v = rd64(c1, 16) in
  (neg == 1) ? (0 - v) : v;

/// Zero out the parsed geometry parameter buffer.
effect(mmap) fn geo_zero(i:int, m:int) -> int = wr64(o_geo(m), i * 8, 0);

/// Parse one comma-separated geometry integer field.
effect(mmap) fn parse_geo_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let s = rd64(c, 0) in let i = rd64(c, 8) in let k = rd64(c, 16) in let m = rd64(c, 32) in
  (k >= 8 || buf_byte(s, i) == 0) ? wr64(c, 24, 1) :
  let dc = c + 64 in let dc0 = wr64(wr64(wr64(wr64(dc, 0, s), 8, i), 16, 0), 24, 0) in let dc1 = iterate(parse_i64_step, 64, dc0) in let ni = rd64(dc1, 8) in let v = rd64(dc1, 16) in let _wg = wr64(o_geo(m), k * 8, v) in
  (buf_byte(s, ni) != 44) ? wr64(c, 24, 1 + (_wg & 0)) :
  wr64(wr64(c, 8, ni + 1), 16, k + 1 + (_wg & 0));

/// Parse the --geo argument into arena geometry slots.
effect(mmap) fn parse_geo(s:int, m:int) -> int =
  let _z0 = geo_zero(0, m) in let _z1 = geo_zero(1, m) in let _z2 = geo_zero(2, m) in let _z3 = geo_zero(3, m) in let _z4 = geo_zero(4, m) in let _z5 = geo_zero(5, m) in
  let _z6 = geo_zero(6, m) in let _z7 = geo_zero(7, m) in let c = o_ctx(m) + 128 in let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, s), 8, 0), 16, 0), 24, 0), 32, m) in let _c1 = iterate(parse_geo_step, 8, c0) in
  (_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _c1) & 0;

// ---- Syscall wrappers ----
/// Round a byte count up to the next 4096-byte page boundary.
effect(mmap) fn page_align(sz:int) -> int =
  let n = (sz + 4095) & (0 - 4096) in
  (n <= 0) ? 4096 : n;

/// Read the next chunk from a file descriptor into a buffer.
effect(fs_ro, mmap) fn read_all_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let fd = rd64(c, 0) in let buf = rd64(c, 8) in let len = rd64(c, 16) in let off = rd64(c, 32) in
  (off >= len) ? wr64(c, 24, 1) :
  let r = sys_read(fd, buf + off, len - off) in
  (r <= 0) ? wr64(wr64(c, 40, -1), 24, 1) :
  wr64(c, 32, off + r);

/// Write the next chunk of bytes to a file descriptor.
effect(fs_rw, mmap) fn write_fd_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let fd = rd64(c, 0) in let buf = rd64(c, 8) in let len = rd64(c, 16) in let off = rd64(c, 32) in
  (off >= len) ? wr64(c, 24, 1) :
  let w = sys_write(fd, buf + off, len - off) in
  (w <= 0) ? wr64(wr64(c, 40, -1), 24, 1) :
  wr64(c, 32, off + w);

/// Read an entire file descriptor into a bounded arena buffer.
effect(fs_ro, mmap) fn read_fd_into_buf(fd:int, buf:int, len:int, m:int) -> int =
  let _sk = sys_lseek(fd, 0, 0) in let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, buf), 16, len), 24, 0), 32, 0), 40, 0) in let c1 = iterate(read_all_step, 4096, c0) in
  (rd64(c1, 40) < 0 || rd64(c1, 32) < len) ? (-1 + (_sk & 0)) : (rd64(c1, 32) + (_sk & 0));

/// Write a complete arena buffer to a file descriptor.
effect(fs_rw, mmap) fn write_buf_to_fd(fd:int, buf:int, len:int, m:int) -> int =
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, buf), 16, len), 24, 0), 32, 0), 40, 0) in let c1 = iterate(write_fd_step, 4096, c0) in
  (rd64(c1, 40) < 0 || rd64(c1, 32) < len) ? -1 :
  let _sk = sys_lseek(fd, 0, 0) in
  rd64(c1, 32) + (_sk & 0);

/// Create an anonymous memfd populated with a byte buffer.
effect(fs_rw, mmap, exit_group) fn x_memfd_buf(sz:int, m:int, out_fd_off:int) -> int =
  let fd = sys_memfd_create(S_GS_IO(m), 1) in
  (fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let map_sz = page_align(sz) in let p = sys_mmap_rw(map_sz) in
  (p < 0 && p >= -4095) ? die(S_ERR_MMAP(m), 1, m) :
  let _wf = wr64(m, out_fd_off, fd) in
  p + (_wf & 0);

/// Open and read an entire file path into arena memory.
effect(fs_ro, mmap) fn read_all_file(path:int, m:int, out_buf_off:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  (fd < 0) ? -1 :
  let sz = sys_lseek(fd, 0, 2) in
  (sz < 0) ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  (sz == 0) ? (let _c = sys_close(fd) in let _w = wr64(m, out_buf_off, 0) in 0 + ((_c + _w) & 0)) :
  let p = sys_mmap_rw(page_align(sz)) in
  (p < 0 && p >= -4095) ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let rn = read_fd_into_buf(fd, p, sz, m) in let _c = sys_close(fd) in
  (rn < 0) ? (-1 + (_c & 0)) :
  let _w = wr64(m, out_buf_off, p) in
  sz + ((_c + _w) & 0);

/// Exec a compiler stage binary inside the forked child process.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_stage_child(bin:int, in_fd:int, out_fd:int, m:int) -> int =
  let _d0 = sys_dup2(in_fd, 0) in let _d1 = sys_dup2(out_fd, 1) in let _c0 = (in_fd > 1) ? sys_close(in_fd) : 0 in let _c1 = (out_fd > 1) ? sys_close(out_fd) : 0 in let av = o_argv(m) in let ev = o_envp(m) in
  let _a0 = wr64(av, 0, bin) in let _a1 = wr64(av, 8, 0) in let _e0 = wr64(ev, 0, 0) in let _ex = sys_execve(bin, av, ev) in
  sys_exit(127 + ((_d0 + _d1 + _c0 + _c1 + _a0 + _a1 + _e0 + _ex) & 0));

/// Read a bounded byte slice from a stage output file descriptor.
effect(fs_ro, mmap) fn read_fd_slice(out_fd:int, off:int, dst:int, len:int, m:int) -> int =
  let _sk = sys_lseek(out_fd, off, 0) in
  (_sk < 0) ? -1 :
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, out_fd), 8, dst), 16, len), 24, 0), 32, 0), 40, 0) in let c1 = iterate(read_all_step, 4096, c0) in
  (rd64(c1, 40) < 0 || rd64(c1, 32) < len) ? -1 : rd64(c1, 32);

/// Drain stdout/stderr of a compiler stage into arena memory.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn read_stage_out(out_fd:int, out_len:int, m:int, out_buf_off:int) -> int =
  let h = o_ctx(m) + 576 in let is_s12 = (out_buf_off == 176 || out_buf_off == 200) ? 1 : 0 in let is_s3 = (out_buf_off == 240) ? 1 : 0 in let is_s4 = (out_buf_off == 264) ? 1 : 0 in
  (is_s12 == 1 && out_len >= 8192) ? (
    let rh = read_fd_slice(out_fd, 0, h, 8, m) in let ok = (rh == 8) ? rd_i32(h, 0) : 0 in let w = (rh == 8) ? rd_i32(h, 4) : 0 in
    (ok != 1 || w < 1 || 8192 + w * 4 > out_len) ? (
      let p = sys_mmap_rw(8192) in let _cp = (p < 0 && p >= -4095) ? -1 : wr64(p, 0, buf_u64(h, 0)) in let _wp = (p < 0 && p >= -4095) ? -1 : wr64(m, out_buf_off, p) in
      (_cp < 0 || _wp < 0) ? -1 : out_len
    ) : (
      let need = 8192 + w * 4 in let p = sys_mmap_rw(page_align(need)) in
      (p < 0 && p >= -4095) ? -1 :
      let _cp = wr64(p, 0, buf_u64(h, 0)) in let rd = read_fd_slice(out_fd, 8192, p + 8192 + (_cp & 0), w * 4, m) in
      (rd < 0) ? -1 : (let _wp = wr64(m, out_buf_off, p) in out_len + (_wp & 0))
    )
  ) : (is_s3 == 1 && out_len >= 44032) ? (
    let rh = read_fd_slice(out_fd, 44016, h, 8, m) in let mag = (rh == 8) ? rd_i32(h, 0) : 0 in let cnt = (rh == 8) ? rd_i32(h, 4) : 0 in let irb = (cnt * 5 + 4) * 4 in
    (mag != 91001 || cnt < 1 || 44016 + irb > out_len) ? (
      let p = sys_mmap_rw(page_align(44032)) in let _cp = (p < 0 && p >= -4095) ? -1 : wr64(p, 44016, buf_u64(h, 0)) in let _wp = (p < 0 && p >= -4095) ? -1 : wr64(m, out_buf_off, p) in
      (_cp < 0 || _wp < 0) ? -1 : out_len
    ) : (
      let need = 44016 + irb in let p = sys_mmap_rw(page_align(need)) in
      (p < 0 && p >= -4095) ? -1 :
      let rd = read_fd_slice(out_fd, 44016, p + 44016, irb, m) in
      (rd < 0) ? -1 : (let _wp = wr64(m, out_buf_off, p) in out_len + (_wp & 0))
    )
  ) : (is_s4 == 1 && out_len >= 1048576) ? (
    let rh = read_fd_slice(out_fd, 0, h, 20, m) in let ok = (rh == 20) ? rd_i32(h, 0) : 0 in let w = (rh == 20) ? rd_i32(h, 4) : 0 in let dn = (rh == 20) ? rd_i32(h, 12) : 0 in
    (ok != 1 || dn != 1 || w < 1 || 1048576 + w * 4 > out_len) ? (
      let p = sys_mmap_rw(page_align(1048576)) in let _c0 = (p < 0 && p >= -4095) ? -1 : wr64(p, 0, buf_u64(h, 0)) in
      let _c1 = (p < 0 && p >= -4095) ? -1 : wr64(p, 8, buf_u64(h, 8)) in let _c2 = (p < 0 && p >= -4095) ? -1 : wr32(p, 16, rd32(h, 16)) in let _wp = (p < 0 && p >= -4095) ? -1 : wr64(m, out_buf_off, p) in
      (_c0 < 0 || _c1 < 0 || _c2 < 0 || _wp < 0) ? -1 : out_len
    ) : (
      let need = 1048576 + w * 4 in let p = sys_mmap_rw(page_align(need)) in
      (p < 0 && p >= -4095) ? -1 :
      let _c0 = wr64(p, 0, buf_u64(h, 0)) in let _c1 = wr64(p, 8, buf_u64(h, 8)) in let _c2 = wr32(p, 16, rd32(h, 16)) in let rd = read_fd_slice(out_fd, 1048576, p + 1048576 + ((_c0 + _c1 + _c2) & 0), w * 4, m) in
      (rd < 0) ? -1 : (let _wp = wr64(m, out_buf_off, p) in out_len + (_wp & 0))
    )
  ) : (
    let p = sys_mmap_rw(page_align(out_len)) in
    (p < 0 && p >= -4095) ? -1 :
    let rn = read_fd_into_buf(out_fd, p, out_len, m) in
    (rn < 0) ? -1 : (let _wp = wr64(m, out_buf_off, p) in out_len + (_wp & 0))
  );

/// Wait for a spawned stage child and collect its output.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_stage_parent(pid:int, in_fd:int, out_fd:int, in_buf:int, in_len:int, m:int, out_buf_off:int) -> int =
  let _ci = sys_close(in_fd) in let _um = sys_munmap(in_buf, page_align(in_len)) in let wst = o_wst(m) in let _wz = wr32(wst, 0, 0) in let wr = sys_wait4(pid, wst, 0, 0) in
  (wr < 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _um + _wz + _co) & 0)) :
  let st = rd32(wst, 0) & 4294967295 in
  ((st & 255) != 0 || ((st >> 8) & 255) != 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _um + _wz + _co) & 0)) :
  let out_len = sys_lseek(out_fd, 0, 2) in
  (out_len <= 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _um + _wz + _co) & 0)) :
  let rn = read_stage_out(out_fd, out_len, m, out_buf_off) in let _co = sys_close(out_fd) in
  (rn < 0) ? (-1 + ((_ci + _um + _wz + _co) & 0)) :
  rn + ((_ci + _um + _wz + _co) & 0);

/// Run a compiler stage feeding input via anonymous memfd.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_stage_memfd(bin:int, in_fd:int, in_buf:int, in_len:int, m:int, out_buf_off:int) -> int =
  let wn = write_buf_to_fd(in_fd, in_buf, in_len, m) in
  (wn < 0) ? (let _c = sys_close(in_fd) in -1 + (_c & 0)) :
  let out_fd = sys_memfd_create(S_GS_OUT(m), 1) in
  (out_fd < 0) ? (let _c = sys_close(in_fd) in -1 + (_c & 0)) :
  let pid = sys_fork() in
  (pid < 0) ? (let _c1 = sys_close(in_fd) in let _c2 = sys_close(out_fd) in -1 + ((_c1 + _c2) & 0)) :
  (pid == 0) ? run_stage_child(bin, in_fd, out_fd, m) :
  run_stage_parent(pid, in_fd, out_fd, in_buf, in_len, m, out_buf_off);

/// Write a contiguous segment of bytes to a file descriptor.
effect(fs_rw, mmap) fn write_seg(fd:int, buf:int, len:int, m:int) -> int =
  (len <= 0) ? 0 :
  let c = o_ctx(m) in let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, fd), 8, buf), 16, len), 24, 0), 32, 0), 40, 0) in let c1 = iterate(write_fd_step, 4096, c0) in
  (rd64(c1, 40) < 0 || rd64(c1, 32) < len) ? -1 : rd64(c1, 32);

/// Wait for a zero-copy memfd stage child and verify exit status.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_stage_parent_zc(pid:int, in_fd:int, out_fd:int, m:int, out_buf_off:int) -> int =
  let _ci = sys_close(in_fd) in let wst = o_wst(m) in let _wz = wr32(wst, 0, 0) in let wr = sys_wait4(pid, wst, 0, 0) in
  (wr < 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _wz + _co) & 0)) :
  let st = rd32(wst, 0) & 4294967295 in
  ((st & 255) != 0 || ((st >> 8) & 255) != 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _wz + _co) & 0)) :
  let out_len = sys_lseek(out_fd, 0, 2) in
  (out_len <= 0) ? (let _co = sys_close(out_fd) in -1 + ((_ci + _wz + _co) & 0)) :
  let rn = read_stage_out(out_fd, out_len, m, out_buf_off) in let _co = sys_close(out_fd) in
  (rn < 0) ? (-1 + ((_ci + _wz + _co) & 0)) :
  rn + ((_ci + _wz + _co) & 0);

/// Run a compiler stage using zero-copy memfd output.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_stage_memfd_zc(bin:int, in_fd:int, m:int, out_buf_off:int) -> int =
  let _sk = sys_lseek(in_fd, 0, 0) in let out_fd = sys_memfd_create(S_GS_OUT(m), 1) in
  (out_fd < 0) ? (let _c = sys_close(in_fd) in -1 + ((_sk + _c) & 0)) :
  let pid = sys_fork() in
  (pid < 0) ? (let _c1 = sys_close(in_fd) in let _c2 = sys_close(out_fd) in -1 + ((_sk + _c1 + _c2) & 0)) :
  (pid == 0) ? run_stage_child(bin, in_fd, out_fd, m) :
  run_stage_parent_zc(pid, in_fd, out_fd, m, out_buf_off + (_sk & 0));

// ---- Env scan ----
/// Scan envp entries for the GS_GEN_DIR override.
effect(mmap) fn find_gen_env_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let ep = rd64(c, 0) in let i = rd64(c, 8) in let m = rd64(c, 16) in let s = rd64(ep, i * 8) in
  (s == 0) ? wr64(c, 24, 1) :
  let is_g = ((buf_byte(s, 0) & 255) == 71) ? 1 : 0 in let _wg = (is_g == 1 && buf_u64(m, 96) == 0 && s_prefix(s, S_ENV_PFX(m), m) == 1) ? wr64(m, 96, s + 20) : m in
  let _wn = (is_g == 1 && s_prefix(s, S_ENV_NOC(m), m) == 1) ? wr64(m, 384, 1) : m in
  wr64(c, 8, i + 1 + ((_wg + _wn) & 0));

/// Resolve the generated stage binaries directory path.
effect(mmap) fn resolve_gen_dir(m:int) -> int =
  let ep = cli_envp() in let _c1 = (ep <= 0) ? 0 : (let c = o_ctx(m) + 256 in let c0 = wr64(wr64(wr64(wr64(c, 0, ep), 8, 0), 16, m), 24, 0) in iterate(find_gen_env_step, 4096, c0)) in
  let _def = (rd64(m, 96) == 0) ? wr64(m, 96, S_DEF_GEN(m)) : m in
  (_def + _c1) & 0;

// ---- CLI parser ----
/// Parse one CLI argument token into launcher context.
effect(fs_rw, mmap, exit_group) fn parse_arg_step(m:int, _k:int) -> int =
  (rd64(m, 136) != 0) ? m :
  let i = rd64(m, 128) in let argc = rd64(m, 104) in
  (i >= argc) ? wr64(m, 136, 1) :
  let a = cli_argv_ptr(i) in
  (s_eq(a, S_OPT_ORD(m), m) == 1) ? ((i + 1 >= argc) ? die(S_MISS_ORD(m), 1, m) : wr64(wr64(m, 0, parse_i64(cli_argv_ptr(i + 1), m)), 128, i + 2)) :
  (s_eq(a, S_OPT_REG(m), m) == 1) ? ((i + 1 >= argc) ? die(S_MISS_REG(m), 1, m) : wr64(wr64(m, 8, parse_i64(cli_argv_ptr(i + 1), m)), 128, i + 2)) :
  (s_eq(a, S_OPT_SCA(m), m) == 1) ? ((i + 1 >= argc) ? die(S_MISS_SCA(m), 1, m) : wr64(wr64(m, 16, parse_i64(cli_argv_ptr(i + 1), m)), 128, i + 2)) :
  (s_eq(a, S_OPT_BM(m), m) == 1)  ? ((i + 1 >= argc) ? die(S_MISS_BM(m), 1, m)  : wr64(wr64(m, 24, parse_i64(cli_argv_ptr(i + 1), m)), 128, i + 2)) :
  (s_eq(a, S_OPT_GEO(m), m) == 1) ? ((i + 1 >= argc) ? die(S_MISS_GEO(m), 1, m) : let _g = parse_geo(cli_argv_ptr(i + 1), m) in wr64(m, 128, i + 2 + (_g & 0))) :
  (s_eq(a, S_OPT_SR(m), m) == 1)  ? wr64(wr64(m, 32, 1), 128, i + 1) :
  (s_eq(a, S_OPT_RR(m), m) == 1)  ? wr64(wr64(m, 32, 0), 128, i + 1) :
  (s_eq(a, S_OPT_ZO(m), m) == 1)  ? wr64(wr64(m, 40, 1), 128, i + 1) :
  (s_eq(a, S_OPT_NI(m), m) == 1)  ? wr64(wr64(m, 48, 0), 128, i + 1) :
  (s_eq(a, S_OPT_ISO(m), m) == 1) ? wr64(wr64(m, 48, 1), 128, i + 1) :
  (s_eq(a, S_OPT_GD(m), m) == 1)  ? ((i + 1 >= argc) ? die(S_USAGE(m), 2, m) : wr64(wr64(m, 96, cli_argv_ptr(i + 1)), 128, i + 2)) :
  (s_eq(a, S_OPT_CLI(m), m) == 1) ? wr64(wr64(m, 64, 1), 128, i + 1) :
  (s_eq(a, S_OPT_WR(m), m) == 1)  ? wr64(wr64(m, 72, 1), 128, i + 1) :
  (s_eq(a, S_OPT_FD(m), m) == 1)  ? wr64(wr64(m, 80, 1), 128, i + 1) :
  (s_eq(a, S_OPT_CR(m), m) == 1)  ? wr64(wr64(m, 88, 1), 128, i + 1) :
  (s_eq(a, S_OPT_EM(m), m) == 1)  ? ((i + 1 >= argc) ? die(S_MISS_EM(m), 1, m)  : wr64(wr64(wr64(m, 56, parse_i64(cli_argv_ptr(i + 1), m)), 368, 1), 128, i + 2)) :
  die(S_UNK(m), 2, m);

// ---- Output write loop ----
/// Write remaining bytes in a loop to a file descriptor.
effect(fs_rw, mmap, exit_group) fn write_all_step(c:int, _i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let fd = rd64(c, 0) in let buf = rd64(c, 8) in let len = rd64(c, 16) in let off = rd64(c, 32) in
  (off >= len) ? wr64(c, 24, 1) :
  let w = sys_write(fd, buf + off, len - off) in
  (w <= 0) ? die(S_ERR_WOP(rd64(c, 40)), 1, rd64(c, 40)) :
  wr64(c, 32, off + w);

// ---- Stages 1..5 pipeline ----
/// Execute Stage 5 and write the final ELF64 output file.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_s5_and_write(m:int) -> int =
  let s4_out = rd64(m, 264) in let s4_words = rd64(m, 280) in let entry_off = rd64(m, 288) in let sys_fs_dir = rd64(m, 80) in let eff_raw = rd64(m, 56) in let exp_em = rd64(m, 368) in
  let inf_fs = (sys_fs_dir != 0 && exp_em == 0 && (eff_raw & 48) == 0) ? (infer_src_effects(rd64(m, 144), rd64(m, 152), m) & 48) : 0 in
  let eff = (sys_fs_dir != 0 && exp_em == 0 && (eff_raw & 48) == 0) ? (eff_raw | ((inf_fs != 0) ? inf_fs : 16)) : eff_raw in let strict_ceil = (rd64(m, 48) != 0 && exp_em != 0) ? 1 : 0 in
  let s5_flags = rd64(m, 40) + 2 * rd64(m, 32) + 4 * rd64(m, 48) + (eff & 248) + 256 * rd64(m, 64) + (eff & 512) + 1024 * sys_fs_dir + 2048 * rd64(m, 88) + 4096 * strict_ceil in
  let s5_fd = sys_memfd_create(S_GS_IO(m), 1) in
  (s5_fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let hdr = o_ctx(m) + 512 in
  let _h = wr32(wr32(wr32(wr32(wr32(wr32(wr32(wr32(wr64(wr64(hdr, 0, 2097152), 8, s4_words + 8), 16, 92001), 20, s4_words), 24, entry_off), 28, rd64(m, 8)), 32, rd64(m, 16)), 36, rd64(m, 24)), 40, s5_flags), 44, rd_i32(s4_out, 16)) in
  let _wh = write_seg(s5_fd, hdr + (_h & 0), 48, m) in let _cp = write_seg(s5_fd, s4_out + 1048576 + (_wh & 0), s4_words * 4, m) in
  let s5_out_len = (_wh < 0 || _cp < 0) ? (let _c = sys_close(s5_fd) in -1 + (_c & 0)) : run_stage_memfd_zc(o_ps5(m), s5_fd, m, 296) in
  let s5_out = rd64(m, 296) in let elf_len = (s5_out_len >= 960) ? rd_i32(s5_out, 4) : 0 in
  (s5_out_len < 960 || rd_i32(s5_out, 0) != 1 || elf_len <= 176 || 256 + elf_len * 4 > s5_out_len) ? die(S_ERR_S5(m), 1, m) :
  let elf_buf = sys_mmap_rw(page_align(elf_len)) in
  (elf_buf < 0 && elf_buf >= -4095) ? die(S_ERR_MMAP(m), 1, m) :
  let _un = unpack_s5_elf(elf_buf, s5_out + 256, elf_len, m) in
  (rd_i32(elf_buf + (_un & 0), 0) != 1179403647) ? die(S_ERR_S5(m), 1, m) :
  let out_path = rd64(m, 120) in let fd = sys_openat(-100, out_path + (_un & 0), 131649, 448) in
  (fd < 0) ? die(S_ERR_OOP(m), 1, m) :
  let wc = o_ctx(m) in let wc0 = wr64(wr64(wr64(wr64(wr64(wr64(wc, 0, fd), 8, elf_buf), 16, elf_len), 24, 0), 32, 0), 40, m) in let _wc1 = iterate(write_all_step, 1024, wc0) in let _cl = sys_close(fd) in
  let _ch = sys_chmod(out_path + ((_wc1 + _cl) & 0), 448) in
  (_ch != 0) ? die(S_ERR_COP(m), 1, m) :
  let _cw = cache_store(m, elf_buf, elf_len) in
  sys_exit(0 + ((_h + _cp + _un + _wc1 + _cl + _ch + _cw) & 0));

/// Execute compiler Stages 3 and 4 in sequence.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_s3_s4(m:int) -> int =
  let s2_out = rd64(m, 200) in let s2_out_len = rd64(m, 208) in let s2_words = rd64(m, 216) in let s2_n = rd_i32(s2_out, 8196) in let s2_f = rd_i32(s2_out, 8200) in let s2_mode = rd_i32(s2_out, 8208) in
  let s2_ext = (s2_mode < -3 && s2_mode > -1000) ? 5 : 0 in let s2_ln = 9 + 26 * s2_n + 44 * s2_f + s2_ext in let s2_pl = (s2_ln >= 0 && s2_words > s2_ln) ? (s2_words - s2_ln) : 0 in
  let pool_bytes = (s2_pl > 0 && (8192 + (s2_ln + s2_pl) * 4) <= s2_out_len) ? (s2_pl * 4) : 0 in let s3_fd = sys_memfd_create(S_GS_IO(m), 1) in
  (s3_fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let hdr3 = o_ctx(m) + 512 in let s3_cap = (s2_words > 1850000 || s2_f > 4095 || s2_n > 1000) ? 4194304 : (s2_words > 760000 || s2_f > 2048 || s2_n > 500) ? 2097152 : 1048576 in
  let _h3 = wr64(wr64(hdr3, 0, s3_cap), 8, s2_words) in let _wh3 = write_seg(s3_fd, hdr3 + (_h3 & 0), 16, m) in let _c3 = write_seg(s3_fd, s2_out + 8192 + (_wh3 & 0), s2_words * 4, m) in
  let s3_out_len = (_wh3 < 0 || _c3 < 0) ? (let _c = sys_close(s3_fd) in -1 + (_c & 0)) : run_stage_memfd_zc(o_ps3(m), s3_fd, m, 240) in let s3_out = rd64(m, 240) in
  (s3_out_len < 44032 || rd_i32(s3_out, 44016) != 91001 || rd_i32(s3_out, 44020) <= 0) ? die(S_ERR_S3(m), 1, m) :
  let ir_count = rd_i32(s3_out, 44020) in let ir_bytes = (ir_count * 5 + 4) * 4 in let atlas_buf = rd64(m, 160) in let atlas_len = rd64(m, 168) in
  let loan_bytes = ir_bytes + atlas_len + pool_bytes in let s4_fd = sys_memfd_create(S_GS_IO(m), 1) in
  (s4_fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let hdr4 = o_ctx(m) + 512 in let s4_cap = (s2_f > 4095 || s2_n > 2000 || ir_count > 8000) ? 4194304 : 2097152 in
  let _h4 = wr64(wr64(hdr4, 0, s4_cap), 8, loan_bytes / 4) in let _wh4 = write_seg(s4_fd, hdr4 + (_h4 & 0), 16, m) in
  let _c4a = write_seg(s4_fd, s3_out + 44016 + (_wh4 & 0), ir_bytes, m) in let _c4b = write_seg(s4_fd, atlas_buf + (_c4a & 0), atlas_len, m) in
  let _c4c = (pool_bytes > 0) ? write_seg(s4_fd, s2_out + 8192 + s2_ln * 4 + (_c4b & 0), pool_bytes, m) : 0 in
  let s4_out_len = (_wh4 < 0 || _c4a < 0 || _c4b < 0 || _c4c < 0) ? (let _c = sys_close(s4_fd) in -1 + (_c & 0)) : run_stage_memfd_zc(o_ps4(m), s4_fd, m, 264) in let s4_out = rd64(m, 264) in
  (s4_out_len < 1048576 || rd_i32(s4_out, 0) != 1 || rd_i32(s4_out, 12) != 1) ? die(S_ERR_S4(m), 1, m) :
  let s4_words = rd_i32(s4_out, 4) in let entry_off = rd_i32(s4_out, 8) in
  (s4_words <= 0) ? die(S_ERR_S4(m), 1, m) :
  let _ws = wr64(wr64(m, 280, s4_words), 288, entry_off) in
  run_s5_and_write(m + ((_h3 + _c3 + _h4 + _c4a + _c4b + _c4c + _ws) & 0));


// ---- Native pure-GS manifest bundler dispatch ----
/// Check whether a line begins with an import statement.
effect(mmap) fn imp_line_match(p:int, n:int, pos:int) -> int =
  (pos + 7 > n) ? 0 :
  (buf_byte(p, pos) == 105 && buf_byte(p, pos + 1) == 109 &&
   buf_byte(p, pos + 2) == 112 && buf_byte(p, pos + 3) == 111 &&
   buf_byte(p, pos + 4) == 114 && buf_byte(p, pos + 5) == 116 &&
   buf_byte(p, pos + 6) == 32) ? 1 : 0;

/// Scan one line while detecting import directives.
effect(mmap) fn imp_scan_step(acc:int, _i:int, p:int, n:int) -> int =
  let found = acc >> 32 in let pos = acc & 4294967295 in
  (found != 0 || pos >= n) ? acc :
  (pos > 0 && pos + 8 <= n && has_byte8(buf_u64(p, pos), 723401728380766730) == 0) ? (pos + 8) :
  let b = buf_byte(p, pos) & 255 in
  (pos == 0 && imp_line_match(p, n, 0) != 0) ? 4294967296 :
  (b == 10 && imp_line_match(p, n, pos + 1) != 0) ? (4294967296 | (pos + 1)) :
  (pos + 1);

/// Check whether a source buffer contains any import directive.
effect(mmap) fn src_has_import(p:int, n:int) -> int =
  let r = iterate(imp_scan_step, n + 1, 0, p, n) in
  (r >> 32) != 0 ? 1 : 0;

/// Convert a 4-bit nibble to a lowercase hexadecimal ASCII byte.
effect(mmap) fn hex_dig(d:int) -> int = d < 10 ? 48 + d : 87 + d;

/// Format a PID nibble as lowercase hexadecimal.
effect(mmap) fn fmt_pid_hex_step(dst:int, i:int, pid:int) -> int =
  wr_b(dst, i, hex_dig((pid >> ((7 - i) * 4)) & 15));

// ---- Wave 5/8: Persistent 64-bucket CAS cache + single-pass u64 pair hash + fstat sidecar ----
/// Return arena offset for the warm cache file path buffer.
fn o_cpath(m:int) -> int = m + 17408;
/// Return arena offset for the warm cache entry header.
fn o_chdr(m:int) -> int = m + 17472;
/// Return arena offset for the toolchain fingerprint header.
fn o_tc_hdr(m:int) -> int = m + 17496;
/// Return arena offset for the fstat scratch struct.
fn o_fp_st(m:int) -> int = m + 17536;
/// Return arena offset for the current fstat fingerprint buffer.
fn o_fp_cur(m:int) -> int = m + 17728;
/// Return arena offset for the loaded sidecar fingerprint buffer.
fn o_fp_old(m:int) -> int = m + 18112;
/// Return arena offset for the fstat sidecar path buffer.
fn o_fp_path(m:int) -> int = m + 18496;

/// Mix a single byte into the 128-bit (h1, h2) hash state.
effect(mmap) fn hash_mix_byte(h:int, b:int, prime:int) -> int =
  ((h ^ (b & 255)) * prime) & 9223372036854775807;


/// Mix an aligned 8-byte word into the 128-bit hash state.
effect(mmap) fn hash_u64_pair_step(hdr:int, i:int, src:int) -> int =
  let w = buf_u64(src, i * 8) in let a = ((buf_u64(hdr, 0) ^ w) * 1099511628211) & 9223372036854775807 in
  let b = ((buf_u64(hdr, 8) ^ w) * 6364136223846793005) & 9223372036854775807 in let _w0 = buf_set_u64(hdr, 0, a ^ (a >> 31)) in let _w1 = buf_set_u64(hdr, 8, b ^ (b >> 31)) in
  hdr + ((_w0 + _w1) & 0);

/// Mix trailing sub-8-byte input into the 128-bit hash state.
effect(mmap) fn hash_tail_pair_step(hdr:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) & 255 in let a = hash_mix_byte(buf_u64(hdr, 0), c, 1099511628211) in let b = hash_mix_byte(buf_u64(hdr, 8), c, 6364136223846793005) in let _w0 = buf_set_u64(hdr, 0, a) in
  let _w1 = buf_set_u64(hdr, 8, b) in
  hdr + ((_w0 + _w1) & 0);

/// Compute a 128-bit (h1, h2) hash over a byte buffer.
effect(mmap) fn hash_buf_pair(hdr:int, src:int, len:int) -> int =
  let nw = len >> 3 in let h1 = (nw > 0) ? iterate(hash_u64_pair_step, nw, hdr, src) : hdr in let rem = len & 7 in
  (rem > 0) ? iterate(hash_tail_pair_step, rem, h1, src + (nw * 8)) : h1;

/// Mix a 64-bit integer into a single hash accumulator.
effect(mmap) fn hash_mix_i64(h:int, v:int, prime:int) -> int =
  let h0 = hash_mix_byte(h, v & 255, prime) in let h1 = hash_mix_byte(h0, (v >> 8) & 255, prime) in let h2 = hash_mix_byte(h1, (v >> 16) & 255, prime) in let h3 = hash_mix_byte(h2, (v >> 24) & 255, prime) in
  let h4 = hash_mix_byte(h3, (v >> 32) & 255, prime) in let h5 = hash_mix_byte(h4, (v >> 40) & 255, prime) in let h6 = hash_mix_byte(h5, (v >> 48) & 255, prime) in
  hash_mix_byte(h6, (v >> 56) & 255, prime);

/// Mix a 64-bit integer into the 128-bit (h1, h2) hash pair.
effect(mmap) fn hash_mix_pair_i64(hdr:int, v:int) -> int =
  let a = hash_mix_i64(buf_u64(hdr, 0), v, 1099511628211) in let b = hash_mix_i64(buf_u64(hdr, 8), v, 6364136223846793005) in
  wr64(wr64(hdr, 0, a), 8, b);

/// Collect (ino, size, mtime, ctime) metadata for a path via fstat.
effect(fs_ro, fstat, mmap) fn fstat_entry(path:int, st:int, dst:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  (fd < 0) ? wr64(wr64(wr64(wr64(wr64(wr64(dst, 0, -1), 8, -1), 16, -1), 24, -1), 32, -1), 40, -1) :
  let rc = sys_fstat(fd, st) in let _cl = sys_close(fd) in
  (rc != 0) ? wr64(wr64(wr64(wr64(wr64(wr64(dst + (_cl & 0), 0, -1), 8, -1), 16, -1), 24, -1), 32, -1), 40, -1) :
  let _w0 = wr64(wr64(dst, 0, buf_u64(st, 8)), 8, buf_u64(st, 48)) in let _w1 = wr64(wr64(_w0, 16, buf_u64(st, 88)), 24, buf_u64(st, 96)) in
  wr64(wr64(_w1, 32, buf_u64(st, 104)), 40, buf_u64(st, 112)) + (_cl & 0);

/// Initialize the fstat sidecar cache file path.
effect(mmap) fn fp_init_path(d:int) -> int =
  // "/var/tmp/.gs_lp2_fp.bin " (24 bytes)
  let _w0 = buf_set_u64(d, 0, 8101259051840665135) in let _w1 = buf_set_u64(d, 8, 3634524056501825071) in let _w2 = buf_set_u64(d, 16, 31078117845001823) in
  d + ((_w0 + _w1 + _w2) & 0);

/// Compare one word pair of current vs cached fstat fingerprints.
effect(mmap) fn fp_eq_step(ok:int, i:int, cur:int, old:int) -> int =
  (ok == 0) ? 0 :
  (buf_u64(cur, 24 + i * 8) == buf_u64(old, 24 + i * 8)) ? 1 : 0;

/// Compute a 128-bit hash of a file's contents.
effect(fs_ro, mmap) fn hash_file_pair(m:int, path:int, hdr:int) -> int =
  let len = read_all_file(path, m, 392) in
  (len < 0) ? hash_mix_pair_i64(hdr, -1) :
  let buf = rd64(m, 392) in let _hb = (len > 0) ? hash_buf_pair(hdr, buf, len) : hdr in let _sh = hash_mix_pair_i64(hdr + (_hb & 0), len) in let _um = (len > 0) ? sys_munmap(buf, page_align(len)) : 0 in
  _sh + (_um & 0);

/// Compute or load the cached 128-bit toolchain fingerprint.
effect(fs_ro, fs_rw, fstat, mmap) fn toolchain_hash_pair(m:int) -> int =
  let tc = o_tc_hdr(m) in let st = o_fp_st(m) in let cur = o_fp_cur(m) in let old = o_fp_old(m) in let fp = o_fp_path(m) in let _ip = fp_init_path(fp) in
  let _e0 = fstat_entry(o_patl(m), st, cur + 24) in let _e1 = fstat_entry(o_ps1(m), st, cur + 72 + (_e0 & 0)) in
  let _e2 = fstat_entry(o_ps2(m), st, cur + 120 + (_e1 & 0)) in let _e3 = fstat_entry(o_ps3(m), st, cur + 168 + (_e2 & 0)) in
  let _e4 = fstat_entry(o_ps4(m), st, cur + 216 + (_e3 & 0)) in let _e5 = fstat_entry(o_ps5(m), st, cur + 264 + (_e4 & 0)) in
  let _e6 = fstat_entry(cli_argv_ptr(0), st, cur + 312 + (_e5 & 0)) in let magic = 4059768509080225606 in let _cm = wr64(cur + (_e6 & 0), 0, magic) in let rfd = sys_openat(-100, fp + ((_ip + _cm) & 0), 131072, 0) in
  let rlen = (rfd >= 0) ? (let r = sys_read(rfd, old, 360) in let _rc = sys_close(rfd) in r + (_rc & 0)) : -1 in let hit = (rlen == 360 && buf_u64(old, 0) == magic) ? iterate(fp_eq_step, 42, 1, cur, old) : 0 in
  (hit == 1) ? wr64(wr64(tc, 0, buf_u64(old, 8)), 8, buf_u64(old, 16)) :
  let _h0 = wr64(wr64(tc, 0, 1469598103934665603), 8, 5381123456789012341) in let alen = read_all_file(o_patl(m + (_h0 & 0)), m, 160) in let _al = wr64(m, 168, alen) in
  let _ha0 = (alen < 0) ? hash_mix_pair_i64(tc, -1) :
             (let _hb = (alen > 0) ? hash_buf_pair(tc, buf_u64(m, 160), alen) : tc in
              hash_mix_pair_i64(tc + (_hb & 0), alen)) in
  let _f0 = _ha0 + (_al & 0) in let _f1 = hash_file_pair(m + (_f0 & 0), o_ps1(m), tc) in let _f2 = hash_file_pair(m + (_f1 & 0), o_ps2(m), tc) in let _f3 = hash_file_pair(m + (_f2 & 0), o_ps3(m), tc) in
  let _f4 = hash_file_pair(m + (_f3 & 0), o_ps4(m), tc) in let _f5 = hash_file_pair(m + (_f4 & 0), o_ps5(m), tc) in
  let _f6 = hash_file_pair(m + (_f5 & 0), cli_argv_ptr(0), tc) in let _sf = wr64(wr64(cur + (_f6 & 0), 8, rd64(tc, 0)), 16, rd64(tc, 8)) in let wfd = sys_openat(-100, fp + (_sf & 0), 131649, 448) in
  let _ww = (wfd >= 0) ? (let w = sys_write(wfd, cur, 360) in let _wc = sys_close(wfd) in w + (_wc & 0)) : 0 in
  tc + (_ww & 0);

/// Format the warm ELF cache path from the composite 128-bit key.
effect(fs_ro, fs_rw, fstat, mmap) fn cache_build_path(m:int, src:int, src_len:int) -> int =
  let tc = toolchain_hash_pair(m) in let hdr = o_chdr(m) in let fl = rd64(m, 32) + 2 * rd64(m, 40) + 4 * rd64(m, 48) + 8 * rd64(m, 64) + 16 * rd64(m, 72) + 32 * rd64(m, 80) + 64 * rd64(m, 88) + 128 * rd64(m, 368) in
  let _h0 = wr64(wr64(hdr, 0, 1469598103934665603), 8, 5381123456789012341) in let _hs = (src_len > 0) ? hash_buf_pair(hdr + (_h0 & 0), src, src_len) : hdr in
  let _m0 = hash_mix_pair_i64(hdr + (_hs & 0), src_len) in let _m1 = hash_mix_pair_i64(_m0, rd64(m, 0)) in let _m2 = hash_mix_pair_i64(_m1, rd64(m, 8)) in let _m3 = hash_mix_pair_i64(_m2, rd64(m, 16)) in
  let _m4 = hash_mix_pair_i64(_m3, rd64(m, 24)) in let _m5 = hash_mix_pair_i64(_m4, fl) in let _m6 = hash_mix_pair_i64(_m5, rd64(m, 56)) in let _m7 = hash_mix_pair_i64(_m6, rd64(tc, 0)) in
  let _sh = hash_mix_pair_i64(_m7, rd64(tc, 8)) in let bkt = rd64(o_chdr(m), 0) & 63 in let d = o_cpath(m) in
  // "/var/tmp/.gs_lp2_b" (18 bytes) + 2 hex digits + ".cas\0" (5 bytes)
  let _w0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 118), 2, 97), 3, 114), 4, 47), 5, 116), 6, 109), 7, 112), 8, 47) in
  let _w1 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d + (_w0 & 0), 9, 46), 10, 103), 11, 115), 12, 95), 13, 108), 14, 112), 15, 50), 16, 95), 17, 98) in
  let _hx = wr_b(wr_b(d + (_w1 & 0), 18, hex_dig((bkt >> 4) & 15)), 19, hex_dig(bkt & 15)) in let _sf = wr_b(wr_b(wr_b(wr_b(wr_b(d + (_hx & 0), 20, 46), 21, 99), 22, 97), 23, 115), 24, 0) in
  d + ((_sh + _sf) & 0);

/// Attempt to serve a compiled ELF64 directly from the warm cache.
effect(fs_ro, fs_rw, mmap, exit_group) fn cache_try_hit(m:int) -> int =
  (rd64(m, 384) != 0) ? 0 :
  let cp = o_cpath(m) in let clen = read_all_file(cp, m, 376) in
  (clen <= 200) ? 0 :
  let cbuf = rd64(m, 376) in let h1 = rd64(o_chdr(m), 0) in let h2 = rd64(o_chdr(m), 8) in let elen = rd64(cbuf, 16) in
  (rd64(cbuf, 0) != h1 || rd64(cbuf, 8) != h2 || elen <= 176 || elen + 24 != clen) ? 0 :
  let out_path = rd64(m, 120) in let fd = sys_openat(-100, out_path, 131649, 448) in
  (fd < 0) ? 0 :
  let wc = o_ctx(m) in let wc0 = wr64(wr64(wr64(wr64(wr64(wr64(wc, 0, fd), 8, cbuf + 24), 16, elen), 24, 0), 32, 0), 40, m) in let _wc1 = iterate(write_all_step, 1024, wc0) in let _cl = sys_close(fd) in
  let _ch = sys_chmod(out_path + ((_wc1 + _cl) & 0), 448) in
  (_ch != 0) ? 0 :
  sys_exit(0 + ((_wc1 + _cl + _ch) & 0));

/// Atomically store a freshly compiled ELF64 into the warm cache.
effect(fs_rw, mmap) fn cache_store(m:int, elf_buf:int, elf_len:int) -> int =
  (rd64(m, 384) != 0) ? 0 :
  let cp = o_cpath(m) in let fd = sys_openat(-100, cp, 131649, 448) in
  (fd < 0) ? 0 :
  let hdr = o_chdr(m) in let _hl = wr64(hdr, 16, elf_len) in let wc = o_ctx(m) in let wch = wr64(wr64(wr64(wr64(wr64(wr64(wc, 0, fd), 8, hdr + (_hl & 0)), 16, 24), 24, 0), 32, 0), 40, m) in
  let _w1 = iterate(write_all_step, 8, wch) in let wce = wr64(wr64(wr64(wr64(wr64(wr64(wc, 0, fd), 8, elf_buf + (_w1 & 0)), 16, elf_len), 24, 0), 32, 0), 40, m) in
  let _w2 = iterate(write_all_step, 1024, wce) in let _cl = sys_close(fd) in
  (_w1 + _w2 + _cl) & 0;

/// Invoke the pure-GS bundler when input contains imports.
effect(mmap, fs_ro, fs_rw, proc, exit_group) fn run_bundler(m:int, gd:int, src_path:int) -> int =
  let bp = o_pbnd(m) in let _jp = join_path(bp, gd, S_B_BND(m), m) in let m1 = m + (_jp & 0) in let tb = o_tmpb(m1) in let pl = s_len(S_TMP_PFX(m1), m1) in let sl = s_len(S_TMP_SFX(m1), m1) in
  let _cp1 = m_copy(tb, S_TMP_PFX(m1), pl, m1) in let pid_now = sys_getpid() in
  let _hx = iterate(fmt_pid_hex_step, 8, tb + pl + (_cp1 & 0), pid_now) in let _cp2 = m_copy(tb + pl + 8 + (_hx & 0), S_TMP_SFX(m1), sl + 1, m1) in let tb_ok = tb + (_cp2 & 0) in let bp_ok = bp + (_cp2 & 0) in
  let av = o_bav(m1) in let _av = wr64(wr64(wr64(wr64(wr64(av, 0, bp_ok), 8, S_CMD_BND(m1)), 16, src_path), 24, tb_ok), 32, 0) in let _ev = wr64(o_envp(m1), 0, 0) in let dep = (_jp + _cp1 + _hx + _cp2 + _av + _ev) & 0 in
  let pid = sys_fork() in
  (pid < 0) ? die(S_ERR_BND(m1), 1, m1 + dep) :
  (pid == 0) ?
    (let _ex = sys_execve(bp_ok + dep, av + dep, o_envp(m1) + dep) in sys_exit(127 + (_ex & 0))) :
  (let wst = o_wst(m1) in
   let _wt = sys_wait4(pid, wst, 0, 0) in let st = rd32(wst, 0) in let ok = ((st & 127) == 0 && ((st >> 8) & 255) == 0) ? 1 : 0 in
   (ok == 0) ?
     (let _u0 = sys_unlinkat(-100, tb_ok + dep, 0) in die(S_ERR_BND(m1), 1, m1 + ((_wt + _u0 + dep) & 0))) :
   (let blen = read_all_file(tb_ok + dep, m1, 144) in
    let _u1 = sys_unlinkat(-100, tb_ok + dep, 0) in
    (blen < 0) ? die(S_ERR_BND(m1), 1, m1 + ((_wt + _u1 + dep) & 0)) : (blen + ((_wt + _u1 + dep) & 0))));

/// Execute Stage 1 with dynamic capacity handling.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_s1_cap(m:int, s1_in:int, s1_in_len:int, s1_cap:int) -> int =
  let _h = wr64(s1_in, 0, s1_cap) in let s1_fd = sys_memfd_create(S_GS_IO(m), 1) in
  (s1_fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let wn = write_buf_to_fd(s1_fd, s1_in + (_h & 0), s1_in_len, m) in
  (wn < 0) ? (let _c = sys_close(s1_fd) in -1 + (_c & 0)) :
  run_stage_memfd_zc(o_ps1(m), s1_fd, m, 176);

/// Execute Stage 2 with dynamic capacity handling.
effect(fs_ro, fs_rw, mmap, proc, exit_group) fn run_s2_cap(m:int, s1_out:int, s1_words:int, s2_cap:int) -> int =
  let s2_fd = sys_memfd_create(S_GS_IO(m), 1) in
  (s2_fd < 0) ? die(S_ERR_MEMFD(m), 1, m) :
  let hdr2 = o_ctx(m) + 512 in let _h2 = wr64(wr64(hdr2, 0, s2_cap), 8, s1_words) in let _wh2 = write_seg(s2_fd, hdr2 + (_h2 & 0), 16, m) in let _g2 = write_seg(s2_fd, o_geo(m) + (_wh2 & 0), 64, m) in
  let _c2 = write_seg(s2_fd, s1_out + 8192 + (_g2 & 0), s1_words * 4, m) in
  (_wh2 < 0 || _g2 < 0 || _c2 < 0) ? (let _c = sys_close(s2_fd) in -1 + (_c & 0)) : run_stage_memfd_zc(o_ps2(m), s2_fd, m, 200);

/// Orchestrate Stages S1–S5, warm caching, and ELF64 output emission.
effect(fs_ro, fs_rw, fstat, mmap, proc, exit_group) fn run_pipeline(m:int) -> int =
  let m1 = m + (resolve_gen_dir(m) & 0) in let gd = rd64(m1, 96) in let m2 = m1 + (join_path(o_ps1(m1), gd, S_B_S1(m1), m1) & 0) in let m3 = m2 + (join_path(o_ps2(m2), gd, S_B_S2(m2), m2) & 0) in
  let m4 = m3 + (join_path(o_ps3(m3), gd, S_B_S3(m3), m3) & 0) in let m5 = m4 + (join_path(o_ps4(m4), gd, S_B_S4(m4), m4) & 0) in
  let m6 = m5 + (join_path(o_ps5(m5), gd, S_B_S5(m5), m5) & 0) in let m7 = m6 + (join_path(o_patl(m6), gd, S_ATLAS(m6), m6) & 0) in let raw_len = read_all_file(rd64(m7, 112), m7, 144) in
  (raw_len < 0) ? die(S_ERR_RSRC(m7), 1, m7) :
  let src_len = (src_has_import(rd64(m7, 144), raw_len) != 0) ? run_bundler(m7, gd, rd64(m7, 112)) : raw_len in let _az = wr64(m7, 168, -1) in
  let _cpk = (rd64(m7, 384) != 0) ? 0 : cache_build_path(m7 + (_az & 0), rd64(m7, 144), src_len) in let _chit = (rd64(m7, 384) != 0) ? 0 : cache_try_hit(m7 + (_cpk & 0)) in let _mc = init_strings_cold(m7 + (_chit & 0)) in
  let _inf_eff = (rd64(_mc, 368) == 0 && rd64(_mc, 56) == 0) ? wr64(_mc, 56, infer_src_effects(rd64(_mc, 144), src_len, _mc)) : _mc in
  let cached_al = buf_u64(m7 + (_inf_eff & 0), 168) in let atlas_len = (cached_al >= 0) ? cached_al : read_all_file(o_patl(m7 + (_chit & 0)), m7, 160) in
  (atlas_len < 0) ? die(S_ERR_RATL(m7), 1, m7) :
  let _sl = wr64(wr64(m7 + (_chit & 0), 152, src_len), 168, atlas_len) in let s1_in_len = 32 + src_len * 4 in let s1_in = sys_mmap_rw(page_align(s1_in_len)) in
  (s1_in < 0 && s1_in >= -4095) ? die(S_ERR_MMAP(_sl), 1, _sl) :
  let s1_cap = (src_len > 12000) ? 4194304 : 1048576 in let _h1 = wr64(wr64(wr64(wr64(s1_in, 0, s1_cap), 8, src_len), 16, src_len), 24, rd64(_sl, 0)) in
  let _e1 = expand_src_u32(s1_in + 32, rd64(_sl, 144), src_len, _sl) in let s1_out_len0 = run_s1_cap(_sl, s1_in + ((_h1 + _e1) & 0), s1_in_len, s1_cap) in
  let s1_bad0 = (s1_out_len0 < 8192 || rd_i32(rd64(m, 176), 0) != 1) ? 1 : 0 in let s1_out_len1 = (s1_bad0 == 1 && s1_cap < 2097152) ? run_s1_cap(_sl, s1_in, s1_in_len, 2097152) : s1_out_len0 in
  let s1_bad1 = (s1_out_len1 < 8192 || rd_i32(rd64(m, 176), 0) != 1) ? 1 : 0 in let s1_out_len = (s1_bad1 == 1 && s1_cap < 4194304) ? run_s1_cap(_sl, s1_in, s1_in_len, 4194304) : s1_out_len1 in
  let _um1 = sys_munmap(s1_in + (s1_out_len & 0), page_align(s1_in_len)) in let s1_out = rd64(m, 176) in
  (s1_out_len < 8192 || rd_i32(s1_out, 0) != 1 || rd_i32(s1_out, 4) <= 0) ? die(S_ERR_S1(m), 1, m) :
  let s1_words = rd_i32(s1_out, 4) in let s2_cap = (s1_words > 200000 || src_len > 30000) ? 4194304 : 1048576 in
  let s2_out_len0 = run_s2_cap(m, s1_out, s1_words, s2_cap) in let s2_bad0 = (s2_out_len0 < 8192 || rd_i32(rd64(m, 200), 0) != 1) ? 1 : 0 in
  let s2_out_len1 = (s2_bad0 == 1 && s2_cap < 2097152) ? run_s2_cap(m, s1_out, s1_words, 2097152) : s2_out_len0 in let s2_bad1 = (s2_out_len1 < 8192 || rd_i32(rd64(m, 200), 0) != 1) ? 1 : 0 in
  let s2_out_len = (s2_bad1 == 1 && s2_cap < 4194304) ? run_s2_cap(m, s1_out, s1_words, 4194304) : s2_out_len1 in let s2_out = rd64(m, 200) in let s2_words = (s2_out_len >= 8192) ? rd_i32(s2_out, 4) : 0 in
  (s2_out_len < 8192 || rd_i32(s2_out, 0) != 1 || s2_words < 1 || s2_words > 3700000) ? die(S_ERR_S2(m), 1, m) :
  let _w2 = wr64(wr64(m, 208, s2_out_len), 216, s2_words) in
  run_s3_s4(m7 + ((_sl + _h1 + _e1 + _um1 + _w2) & 0));

/// CLI entry point for gs_launcher_p2.
effect(fs_ro, fs_rw, fstat, mmap, proc, exit_group) fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(32768) in
  (m <= 0) ? sys_exit(1) :
  let m0 = init_strings(m) in let argc = cli_argc() in
  (argc < 3) ? die(S_USAGE(m0), 2, m0) :
  let _st = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(m0, 0, -1), 8, 1), 16, 0), 24, 0), 32, 1), 40, 0), 48, 0), 56, 0), 64, 0), 72, 0), 80, 0), 88, 0), 104, argc), 112, cli_argv_ptr(1)), 120, cli_argv_ptr(2)), 128, 3) in
  let _pd = wr64(wr64(wr64(wr64(_st, 96, 0), 136, 0), 368, 0), 384, 0) in let _g0 = wr64(o_geo(m0), 0, 32) in let _pa = iterate(parse_arg_step, argc, _pd + (_g0 & 0)) in
  run_pipeline(_pa);
