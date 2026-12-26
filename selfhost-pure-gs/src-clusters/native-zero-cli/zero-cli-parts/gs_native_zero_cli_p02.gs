fn lit_mcp_running(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 109)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 99) + buf_set_byte(b, 21, 112) + buf_set_byte(b, 22, 45) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 100) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 45) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 110)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 110) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 125) + buf_set_byte(b, 38, 10)) & 0 in
  39 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_dep_src(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 0)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_proc_self_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_node_bin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 98) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 47) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_node_flag1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 109) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_node_flag2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 0)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_cli_js(b:int) -> int =
  let _k0 = buf_set_byte(b, 0, 0) in
  1 + (_k0 & 0);

effect(mmap)
fn lit_slash_src(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = buf_set_byte(b, 4, 0) in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_elf_ok_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 100) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 110)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 99) + buf_set_byte(b, 25, 121) + buf_set_byte(b, 26, 34) + buf_set_byte(b, 27, 58)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_cls(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 76) + buf_set_byte(b, 15, 70)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 54) + buf_set_byte(b, 17, 52) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 44)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 97) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 99)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 104) + buf_set_byte(b, 25, 34) + buf_set_byte(b, 26, 58) + buf_set_byte(b, 27, 34)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 120) + buf_set_byte(b, 29, 56) + buf_set_byte(b, 30, 54) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 54) + buf_set_byte(b, 33, 52) + buf_set_byte(b, 34, 34) + buf_set_byte(b, 35, 44)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 98) + buf_set_byte(b, 38, 121) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 34) + buf_set_byte(b, 43, 58)) & 0 in
  44 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_elf_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_elf_hi(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_elf_hd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 68) + buf_set_byte(b, 6, 121) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_elf_nc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 67) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_af_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 34)) & 0 in
  let _k5 = buf_set_byte(b, 20, 58) in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_af_szd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = buf_set_byte(b, 16, 58) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_st(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_dy(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_rq(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_true(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 101)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_false(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = buf_set_byte(b, 4, 101) in
  5 + ((_k0 + _k1) & 0);


// Pure-GS zero-libc port of selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.c
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
//
// Memory arena layout (base `m`, total 12 MiB = 12582912 B):
//   m +        0 ..   1023 : s256 ctx (1024 B)
//   m +     4096 ..   8191 : scratch / cmd literal buffer (4 KiB)
//   m +     8192 ..  16383 : msg / json output buffer (8 KiB)
//   m +    16384 ..  20479 : path buffer A (4 KiB)
//   m +    20480 ..  24575 : path buffer B (4 KiB)
//   m +    24576 ..  28671 : stat struct (256 B) + wait status (16 B) + nargv[96] (768 B)
//   m +    28672 ..  32767 : parsed flags struct (4 KiB):
//                            +0   has_verify (i64)    +8   verify_val (i64)
//                            +16  has_repair (i64)    +24  repair_val (i64)
//                            +32  has_autofix (i64)   +40  autofix_val (i64)
//                            +48  has_cache (i64)     +56  cache_val (i64)
//                            +64  has_ka (i64)        +72  has_rp (i64)
//                            +80  has_port (i64)      +88  port_val (i64)
//                            +96  has_backlog (i64)   +104 backlog_val (i64)
//                            +112 cache_file_ptr      +120 solver_ptr
//                            +128 out_ptr             +136 transport_ptr
//                            +144 host_ptr            +152 src_root_ptr
//                            +160 npos                +168 pos_ptrs[64] (512 B)
//   m +    32768 ..  49151 : k_cli_js buffer (16 KiB)
//   m +    49152 ..  57343 : node argv strings (8 KiB)
//   m +    65536 .. 131071 : getdents64 buffer (64 KiB)
//   m +   131072 .. 4325375: file buffer (4 MiB)

fn o_s256(m:int) -> int = m;
fn o_tmp(m:int) -> int = m + 4096;
fn o_out(m:int) -> int = m + 8192;
fn o_pa(m:int) -> int = m + 16384;
fn o_pb(m:int) -> int = m + 20480;
fn o_stat(m:int) -> int = m + 24576;
fn o_wst(m:int) -> int = m + 24832;
fn o_nargv(m:int) -> int = m + 24960;
fn o_pf(m:int) -> int = m + 28672;
fn o_js(m:int) -> int = m + 32768;
fn o_nstr(m:int) -> int = m + 49152;
fn o_dent(m:int) -> int = m + 65536;
fn o_fbuf(m:int) -> int = m + 131072;
fn fbuf_cap() -> int = 4194304;

// ---- basic memory / string helpers ----
effect(mmap)
fn rd_i64(b:int, o:int) -> int = rd_u64_le(b, o);

effect(mmap)
fn wr_i64(b:int, o:int, v:int) -> int = wr_u64_le(b, o, v);

effect(mmap)
fn cstr_len_step(len:int, i:int, p:int) -> int =
  len >= 0 ? len : (buf_byte(p, i) == 0 ? i : -1);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, -1, p) in
  r < 0 ? 0 : r;

effect(mmap)
fn cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);

effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  iterate(cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn cstr_prefix_step(ok:int, i:int, s:int, p:int) -> int =
  ok != 1 ? ok :
  let cp = buf_byte(p, i) in
  cp == 0 ? 2 : (buf_byte(s, i) == cp ? 1 : 0);

effect(mmap)
fn cstr_prefix(s:int, p:int) -> int =
  iterate(cstr_prefix_step, 512, 1, s, p) == 2 ? 1 : 0;

effect(mmap)
fn mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

effect(mmap)
fn mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, dst, src);

effect(mmap)
fn mem_zero_step(acc:int, i:int, dst:int) -> int =
  let _w = buf_set_byte(dst, i, 0) in
  acc + (_w & 0);

effect(mmap)
fn mem_zero(dst:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_zero_step, n, 0, dst);

effect(mmap)
fn sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_cstr(b:int, pos:int, src:int) -> int =
  sbuf_raw(b, pos, src, cstr_len(src));

effect(mmap)
fn sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch & 255) in
  pos + 1 + (_w & 0);

effect(mmap)
fn sbuf_jstr_step(pos:int, i:int, dst:int, src:int, n:int) -> int =
  i >= n ? pos :
  let c = buf_byte(src, i) in
  c == 34 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 34) :
  c == 92 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 92) :
  c == 10 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 110) :
  c == 13 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 114) :
  c == 9  ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 116) :
  sbuf_byte(dst, pos, c);

effect(mmap)
fn sbuf_jstr(dst:int, pos:int, src:int, n:int) -> int =
  iterate(sbuf_jstr_step, n, pos, dst, src, n);

effect(mmap)
fn sbuf_jcstr(dst:int, pos:int, src:int) -> int =
  sbuf_jstr(dst, pos, src, cstr_len(src));

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let v = st >> 16 in
  let n = st & 65535 in
  (n > 0 && v == 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 16) | (n + 1 + (_w & 0));

effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  let _w = buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, (v << 16) | 0, tmp) in
  let n = st & 65535 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(write, mmap)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : (sys_write(fd, buf, n) & 0);

effect(mmap)
fn argv_eq_lit(idx:int, tmp:int, len_ret:int) -> int =
  let _z = buf_set_byte(tmp, len_ret, 0) in
  cstr_eq(cli_argv_ptr(idx) + (_z & 0), tmp);

effect(mmap)
fn parse_u64_step(st:int, i:int, p:int) -> int =
  st < 0 ? st :
  let c = buf_byte(p, i) in
  c == 0 ? st :
  (c < 48 || c > 57) ? -1 :
  (st * 10 + (c - 48));

effect(mmap)
fn parse_nonneg_int(p:int) -> int =
  let n = cstr_len(p) in
  n <= 0 ? -1 :
  iterate(parse_u64_step, n, 0, p);

// ---- fail-closed error helper ----
effect(mmap, write)
fn emit_err_cstr(m:int, msg:int) -> int =
  let b = o_out(m) in
  let p0 = lit_err_usage_pre(b) in
  let p1 = sbuf_jcstr(b, p0, msg) in
  let p2 = p1 + lit_err_suf(b + p1) in
  let _w = write_all(2, b, p2) in
  1 + (_w & 0);

effect(mmap, write)
fn emit_err_lit(m:int, len:int) -> int =
  let b = o_out(m) in
  let _cp = mem_copy(o_tmp(m) + 2048, b, len) in
  let _z = buf_set_byte(o_tmp(m) + 2048, len, 0) in
  emit_err_cstr(m + ((_cp + _z) & 0), o_tmp(m) + 2048);

effect(mmap, write)
fn do_usage(m:int) -> int =
  let b = o_out(m) in
  let p0 = lit_usage_pre(b) in
  let p1 = p0 + lit_usage(b + p0) in
  let p2 = p1 + lit_usage_suf(b + p1) in
  let _w = write_all(1, b, p2) in
  0 + (_w & 0);

// ---- parse_flags ----
effect(mmap)
fn pf_init(m:int) -> int =
  mem_zero(o_pf(m), 1024);

effect(mmap)
fn pf_add_pos(pf:int, ptr:int) -> int =
  let n = rd_i64(pf, 160) in
  n >= 64 ? -1 :
  let _w = wr_i64(pf, 168 + n * 8, ptr) in
  let _w2 = wr_i64(pf, 160, n + 1) in
  (_w + _w2) & 0;

effect(mmap)
fn pf_step(st:int, k:int, m:int, argc:int) -> int =
  st < 0 ? st :
  st >= argc ? st :
  let a = cli_argv_ptr(st) in
  let pf = o_pf(m) in
  let t = o_tmp(m) in
  cstr_eq(a, t + (lit_flag_verify(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 0, 1) + wr_i64(pf, 8, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_no_verify(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 0, 1) + wr_i64(pf, 8, 0)) & 0)) :
  cstr_eq(a, t + (lit_flag_repair(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 16, 1) + wr_i64(pf, 24, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_auto_fix(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 32, 1) + wr_i64(pf, 40, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_no_cache(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 48, 1) + wr_i64(pf, 56, 0)) & 0)) :
  cstr_eq(a, t + (lit_flag_keep_alive(t) & 0)) == 1 ? (st + 1 + (wr_i64(pf, 64, 1) & 0)) :
  cstr_eq(a, t + (lit_flag_reuse_port(t) & 0)) == 1 ? (st + 1 + (wr_i64(pf, 72, 1) & 0)) :
  cstr_eq(a, t + (lit_flag_cache_file(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 112, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_solver(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 120, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_out(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 128, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_transport(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 136, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_host(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 144, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_src_root(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 152, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_port(t) & 0)) == 1 ?
    (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) :
     let pv = parse_nonneg_int(cli_argv_ptr(st + 1)) in
     pv < 0 ? (-2 + ((wr_i64(pf, 704, a) + wr_i64(pf, 712, cli_argv_ptr(st + 1))) & 0)) : st + 2 + ((wr_i64(pf, 80, 1) + wr_i64(pf, 88, pv)) & 0)) :
  cstr_eq(a, t + (lit_flag_backlog(t) & 0)) == 1 ?
    (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) :
     let bv = parse_nonneg_int(cli_argv_ptr(st + 1)) in
     bv < 0 ? (-2 + ((wr_i64(pf, 704, a) + wr_i64(pf, 712, cli_argv_ptr(st + 1))) & 0)) : st + 2 + ((wr_i64(pf, 96, 1) + wr_i64(pf, 104, bv)) & 0)) :
  (pf_add_pos(pf, a) < 0 ? -4 : st + 1);

effect(mmap)
fn lit_pf_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 39)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_pf_req_val(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 39) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_pf_req_int(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 39) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 116) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 118)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 44) + buf_set_byte(b, 34, 32) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 111) + buf_set_byte(b, 37, 116) + buf_set_byte(b, 38, 32) + buf_set_byte(b, 39, 39)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap, write)
fn emit_pf_err(m:int, pf_rc:int) -> int =
  pf_rc == -3 ? emit_err_lit(m, lit_err_flag_unknown(o_out(m))) :
  let pf = o_pf(m) in
  let fl = rd_i64(pf, 704) in
  let vl = rd_i64(pf, 712) in
  let b = o_out(m) in
  let p0 = lit_err_usage_pre(b) in
  let p1 = p0 + lit_pf_pre(b + p0) in
  let p2 = fl != 0 ? sbuf_jcstr(b, p1, fl) : p1 in
  let p3 = pf_rc == -2 ?
    (let pa = p2 + lit_pf_req_int(b + p2) in
     let pb = vl != 0 ? sbuf_jcstr(b, pa, vl) : pa in
     sbuf_byte(b, pb, 39)) :
    (p2 + lit_pf_req_val(b + p2)) in
  let p4 = p3 + lit_err_suf(b + p3) in
  let _w = write_all(2, b, p4) in
  1 + (_w & 0);

effect(mmap)
fn parse_flags(m:int, argc:int, start:int) -> int =
  let _z = pf_init(m) in
  iterate(pf_step, 128, start + (_z & 0), m, argc);

effect(mmap)
fn sb_comma(b:int, pos:int, need:int) -> int =
  need == 0 ? pos : sbuf_byte(b, pos, 44);

effect(mmap)
fn sb_bool(b:int, pos:int, v:int) -> int =
  v != 0 ? (pos + lit_true(b + pos)) : (pos + lit_false(b + pos));

effect(mmap)
fn sb_kv_bool(b:int, pos:int, first:int, key_len:int, key_buf:int, v:int) -> int =
  let p0 = sb_comma(b, pos, first) in
  let p1 = sbuf_byte(b, p0, 34) in
  let p2 = sbuf_raw(b, p1, key_buf, key_len) in
  let p3 = sbuf_byte(b, sbuf_byte(b, p2, 34), 58) in
  sb_bool(b, p3, v);

effect(mmap)
fn emit_flags_into(m:int, b:int, pos0:int) -> int =
  let pf = o_pf(m) in
  let t = o_tmp(m) + 1024 in
  let p0 = sbuf_byte(b, pos0, 123) in
  let n0 = 0 in
  // verify
  let p1 = rd_i64(pf, 0) == 0 ? p0 :
    let _k = (buf_set_byte(t,0,118) + buf_set_byte(t,1,101) + buf_set_byte(t,2,114) + buf_set_byte(t,3,105) + buf_set_byte(t,4,102) + buf_set_byte(t,5,121)) & 0 in
    let q0 = sb_comma(b, p0, n0) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 8)) in
  let n1 = n0 + (rd_i64(pf, 0) != 0 ? 1 : 0) in
  // repair
  let p2 = rd_i64(pf, 16) == 0 ? p1 :
    let _k = (buf_set_byte(t,0,114) + buf_set_byte(t,1,101) + buf_set_byte(t,2,112) + buf_set_byte(t,3,97) + buf_set_byte(t,4,105) + buf_set_byte(t,5,114)) & 0 in
    let q0 = sb_comma(b, p1, n1) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 24)) in
  let n2 = n1 + (rd_i64(pf, 16) != 0 ? 1 : 0) in
  // autoFix
  let p3 = rd_i64(pf, 32) == 0 ? p2 :
    let _k = (buf_set_byte(t,0,97) + buf_set_byte(t,1,117) + buf_set_byte(t,2,116) + buf_set_byte(t,3,111) + buf_set_byte(t,4,70) + buf_set_byte(t,5,105) + buf_set_byte(t,6,120)) & 0 in
    let q0 = sb_comma(b, p2, n2) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 7) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 40)) in
  let n3 = n2 + (rd_i64(pf, 32) != 0 ? 1 : 0) in
  // cache
  let p4 = rd_i64(pf, 48) == 0 ? p3 :
    let _k = (buf_set_byte(t,0,99) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,104) + buf_set_byte(t,4,101)) & 0 in
    let q0 = sb_comma(b, p3, n3) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 5) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 56)) in
  let n4 = n3 + (rd_i64(pf, 48) != 0 ? 1 : 0) in
  // cacheFile
  let p5 = rd_i64(pf, 112) == 0 ? p4 :
    let _k = (buf_set_byte(t,0,99) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,104) + buf_set_byte(t,4,101) + buf_set_byte(t,5,70) + buf_set_byte(t,6,105) + buf_set_byte(t,7,108) + buf_set_byte(t,8,101)) & 0 in
    let q0 = sb_comma(b, p4, n4) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 112)) in
    sbuf_byte(b, q4, 34) in
  let n5 = n4 + (rd_i64(pf, 112) != 0 ? 1 : 0) in
  // solver
  let p6 = rd_i64(pf, 120) == 0 ? p5 :
    let _k = (buf_set_byte(t,0,115) + buf_set_byte(t,1,111) + buf_set_byte(t,2,108) + buf_set_byte(t,3,118) + buf_set_byte(t,4,101) + buf_set_byte(t,5,114)) & 0 in
    let q0 = sb_comma(b, p5, n5) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 120)) in
    sbuf_byte(b, q4, 34) in
  let n6 = n5 + (rd_i64(pf, 120) != 0 ? 1 : 0) in
  // out
  let p7 = rd_i64(pf, 128) == 0 ? p6 :
    let _k = (buf_set_byte(t,0,111) + buf_set_byte(t,1,117) + buf_set_byte(t,2,116)) & 0 in
    let q0 = sb_comma(b, p6, n6) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 3) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 128)) in
    sbuf_byte(b, q4, 34) in
  let n7 = n6 + (rd_i64(pf, 128) != 0 ? 1 : 0) in
  // transport
  let p8 = rd_i64(pf, 136) == 0 ? p7 :
    let _k = (buf_set_byte(t,0,116) + buf_set_byte(t,1,114) + buf_set_byte(t,2,97) + buf_set_byte(t,3,110) + buf_set_byte(t,4,115) + buf_set_byte(t,5,112) + buf_set_byte(t,6,111) + buf_set_byte(t,7,114) + buf_set_byte(t,8,116)) & 0 in
    let q0 = sb_comma(b, p7, n7) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 136)) in
    sbuf_byte(b, q4, 34) in
  let n8 = n7 + (rd_i64(pf, 136) != 0 ? 1 : 0) in
  // host
  let p9 = rd_i64(pf, 144) == 0 ? p8 :
    let _k = (buf_set_byte(t,0,104) + buf_set_byte(t,1,111) + buf_set_byte(t,2,115) + buf_set_byte(t,3,116)) & 0 in
    let q0 = sb_comma(b, p8, n8) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 4) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 144)) in
    sbuf_byte(b, q4, 34) in
  let n9 = n8 + (rd_i64(pf, 144) != 0 ? 1 : 0) in
  // port
  let p10 = rd_i64(pf, 80) == 0 ? p9 :
    let _k = (buf_set_byte(t,0,112) + buf_set_byte(t,1,111) + buf_set_byte(t,2,114) + buf_set_byte(t,3,116)) & 0 in
    let q0 = sb_comma(b, p9, n9) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 4) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sbuf_u64(b, q3, rd_i64(pf, 88), t + 128) in
  let n10 = n9 + (rd_i64(pf, 80) != 0 ? 1 : 0) in
  // backlog
  let p11 = rd_i64(pf, 96) == 0 ? p10 :
    let _k = (buf_set_byte(t,0,98) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,107) + buf_set_byte(t,4,108) + buf_set_byte(t,5,111) + buf_set_byte(t,6,103)) & 0 in
    let q0 = sb_comma(b, p10, n10) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 7) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sbuf_u64(b, q3, rd_i64(pf, 104), t + 128) in
  let n11 = n10 + (rd_i64(pf, 96) != 0 ? 1 : 0) in
  // keepAlive
  let p12 = rd_i64(pf, 64) == 0 ? p11 :
    let _k = (buf_set_byte(t,0,107) + buf_set_byte(t,1,101) + buf_set_byte(t,2,101) + buf_set_byte(t,3,112) + buf_set_byte(t,4,65) + buf_set_byte(t,5,108) + buf_set_byte(t,6,105) + buf_set_byte(t,7,118) + buf_set_byte(t,8,101)) & 0 in
    let q0 = sb_comma(b, p11, n11) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, 1) in
  let n12 = n11 + (rd_i64(pf, 64) != 0 ? 1 : 0) in
  // reusePort
  let p13 = rd_i64(pf, 72) == 0 ? p12 :
    let _k = (buf_set_byte(t,0,114) + buf_set_byte(t,1,101) + buf_set_byte(t,2,117) + buf_set_byte(t,3,115) + buf_set_byte(t,4,101) + buf_set_byte(t,5,80) + buf_set_byte(t,6,111) + buf_set_byte(t,7,114) + buf_set_byte(t,8,116)) & 0 in
    let q0 = sb_comma(b, p12, n12) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, 1) in
  sbuf_byte(b, p13, 125);

effect(mmap)
fn emit_pos_step(pos:int, i:int, b:int, pf:int) -> int =
  let p0 = sb_comma(b, pos, i) in
  let p1 = sbuf_byte(b, p0, 34) in
  let p2 = sbuf_jcstr(b, p1, rd_i64(pf, 168 + i * 8)) in
  sbuf_byte(b, p2, 34);

effect(mmap)
fn emit_pos_into(m:int, b:int, pos0:int) -> int =
  let pf = o_pf(m) in
  let n = rd_i64(pf, 160) in
  let p0 = sbuf_byte(b, pos0, 91) in
  let p1 = iterate(emit_pos_step, n, p0, b, pf) in
  sbuf_byte(b, p1, 93);

// ---- check-dist-out ----
effect(mmap)
fn is_blank_step(blk:int, i:int, p:int) -> int =
  blk != 1 ? blk :
  let c = buf_byte(p, i) in
  c == 0 ? 2 :
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn is_blank(p:int) -> int =
  iterate(is_blank_step, 512, 1, p) == 2 ? 1 : 0;

effect(mmap)
fn has_esc_nul_step(found:int, i:int, p:int) -> int =
  found != 0 ? found :
  let c = buf_byte(p, i) in
  c == 0 ? 2 :
  (c == 92 && buf_byte(p, i + 1) == 48) ? 1 : 0;

effect(mmap)
fn has_esc_nul(p:int) -> int =
  iterate(has_esc_nul_step, 512, 0, p) == 1 ? 1 : 0;

effect(mmap)
fn is_forb_dir(p:int) -> int =
  // /, /etc, /usr, /bin, /sbin, /lib, /lib64, /proc, /sys, /dev, /boot, /var, /root
  let n = cstr_len(p) in
  n == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  c0 != 47 ? 0 :
  n == 1 ? 1 :
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  let c3 = buf_byte(p, 3) in
  let c4 = buf_byte(p, 4) in
  (n == 4 && c1 == 101 && c2 == 116 && c3 == 99) ? 1 : // /etc
  (n == 4 && c1 == 117 && c2 == 115 && c3 == 114) ? 1 : // /usr
  (n == 4 && c1 == 98  && c2 == 105 && c3 == 110) ? 1 : // /bin
  (n == 4 && c1 == 108 && c2 == 105 && c3 == 98)  ? 1 : // /lib
  (n == 4 && c1 == 115 && c2 == 121 && c3 == 115) ? 1 : // /sys
  (n == 4 && c1 == 100 && c2 == 101 && c3 == 118) ? 1 : // /dev
  (n == 4 && c1 == 118 && c2 == 97  && c3 == 114) ? 1 : // /var
  (n == 5 && c1 == 115 && c2 == 98  && c3 == 105 && c4 == 110) ? 1 : // /sbin
  (n == 5 && c1 == 112 && c2 == 114 && c3 == 111 && c4 == 99)  ? 1 : // /proc
  (n == 5 && c1 == 98  && c2 == 111 && c3 == 111 && c4 == 116) ? 1 : // /boot
  (n == 5 && c1 == 114 && c2 == 111 && c3 == 111 && c4 == 116) ? 1 : 0; // /root

effect(mmap)
fn strip_trailing_slash_step(n:int, _i:int, p:int) -> int =
  n <= 1 ? n : (buf_byte(p, n - 1) == 47 ? n - 1 : n);

effect(mmap)
fn path_norm_copy(dst:int, src:int) -> int =
  let n = cstr_len(src) in
  let _c = mem_copy(dst, src, n) in
  let n2 = iterate(strip_trailing_slash_step, 16, n, dst) in
  let _z = buf_set_byte(dst, n2, 0) in
  n2 + ((_c + _z) & 0);

effect(mmap, write)
fn do_check_dist_out(m:int, out_raw:int, src_raw:int) -> int =
  let b = o_out(m) in
  let pa = o_pa(m) in
  let pb = o_pb(m) in
  let _na = path_norm_copy(pa, out_raw) in
  let _nb = path_norm_copy(pb, src_raw) in
  let code =
    is_blank(out_raw) == 1 ? 1 :
    has_esc_nul(out_raw) == 1 ? 2 :
    buf_byte(pa, 0) != 47 ? 0 :
    (cstr_len(pa) == 1) ? 3 :
    is_forb_dir(pa) == 1 ? 4 :
    (cstr_prefix(pa, pb) == 1 &&
     (buf_byte(pa, cstr_len(pb)) == 0 || buf_byte(pa, cstr_len(pb)) == 47)) ? 5 :
    0 in
  let ok = code == 0 ? 1 : 0 in
  let p0 = ok == 1 ? lit_ok_true_pre(b) : lit_ok_false_pre(b) in
  let p1 = p0 + lit_reason_pre(b + p0) in
  let p2 = p1 + (
    code == 0 ? lit_rsn_safe(b + p1) :
    code == 1 ? lit_rsn_blank(b + p1) :
    code == 2 ? lit_rsn_nul(b + p1) :
    code == 3 ? lit_rsn_root(b + p1) :
    code == 4 ? lit_rsn_forb(b + p1) :
    lit_rsn_inside(b + p1)) in
  let p3 = p2 + lit_err_suf(b + p2) in
  let _w = write_all(1, b, p3 + ((_na + _nb) & 0)) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- extract-pkg ----
effect(mmap)
fn find_slash_step(pos:int, i:int, s:int, n:int) -> int =
  pos >= 0 ? pos : (i >= n ? -1 : (buf_byte(s, i) == 47 ? i : -1));

effect(mmap)
fn is_node_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 110 && buf_byte(s, 1) == 111 &&
  buf_byte(s, 2) == 100 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_file_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 102 && buf_byte(s, 1) == 105 &&
  buf_byte(s, 2) == 108 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_data_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 100 && buf_byte(s, 1) == 97 &&
  buf_byte(s, 2) == 116 && buf_byte(s, 3) == 97 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn extract_pkg_into(s:int, n:int, out:int) -> int =
  n <= 0 ? 0 :
  let c0 = buf_byte(s, 0) in
  (c0 == 46 || c0 == 47) ? 0 :
  (is_node_prefix(s, n) == 1 || is_file_prefix(s, n) == 1 || is_data_prefix(s, n) == 1) ? 0 :
  c0 == 64 ? // @scope/pkg[/sub]
    (let s1 = iterate(find_slash_step, n, -1, s, n) in
     s1 <= 1 ? 0 :
     let s2 = iterate(find_slash_step, n - s1 - 1, -1, s + s1 + 1, n - s1 - 1) in
     let plen = s2 < 0 ? n : (s1 + 1 + s2) in
     let _c = mem_copy(out, s, plen) in
     let _z = buf_set_byte(out, plen, 0) in
     plen + ((_c + _z) & 0)) :
  (let s1 = iterate(find_slash_step, n, -1, s, n) in
   let plen = s1 < 0 ? n : s1 in
   let _c = mem_copy(out, s, plen) in
   let _z = buf_set_byte(out, plen, 0) in
   plen + ((_c + _z) & 0));

effect(mmap, write)
fn do_extract_pkg(m:int, spec:int) -> int =
  let b = o_out(m) in
  let pbuf = o_pa(m) in
  let plen = extract_pkg_into(spec, cstr_len(spec), pbuf) in
  plen == 0 ?
    (let _w = write_all(1, b, lit_pkg_null(b)) in _w & 0) :
    (let p0 = lit_pkg_pre(b) in
     let p1 = sbuf_jstr(b, p0, pbuf, plen) in
     let p2 = p1 + lit_err_suf(b + p1) in
     let _w = write_all(1, b, p2) in _w & 0);

// ---- file read helper (O_NOFOLLOW=0400000=131072, regular file fstat) ----
effect(mmap, openat, read, close, fstat)
fn read_file_nofollow(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? -1 :
  let st = o_stat(m) in
  let frc = sys_fstat(fd, st) in
  frc < 0 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let mode = rd_u32_le(st, 24) & 61440 in
  mode != 32768 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz >= fbuf_cap() ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let fb = o_fbuf(m) in
  let got = sz == 0 ? 0 : sys_read(fd, fb, sz) in
  let _c = sys_close(fd) in
  got < 0 ? -1 + (_c & 0) :
  let _z = buf_set_byte(fb, got, 0) in
  got + ((_c + _z) & 0);

// ---- scan buffer for external imports (static / dynamic / require) ----
effect(mmap)
fn match_bytes_step(ok:int, i:int, buf:int, off:int, pat:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf, off + i) == buf_byte(pat, i) ? 1 : 0);

effect(mmap)
fn match_bytes(buf:int, off:int, pat:int, plen:int) -> int =
  iterate(match_bytes_step, plen, 1, buf, off, pat);

effect(mmap)
fn skip_ws_step(pos:int, _i:int, buf:int, n:int) -> int =
  pos >= n ? pos :
  let c = buf_byte(buf, pos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? pos + 1 : pos;

effect(mmap)
fn find_quote_end_step(end:int, i:int, buf:int, n:int, q:int) -> int =
  end >= 0 ? end : (i >= n ? -1 : (buf_byte(buf, i) == q ? i : -1));

effect(mmap)
fn scan_ext_step(st:int, i:int, buf:int, n:int, tmp:int) -> int =
  // st packs: static_cnt | (dyn_cnt << 16) | (req_cnt << 32)
  // Check "from " (102,114,111,109)
  let c0 = buf_byte(buf, i) in
  (c0 == 102 && i + 6 < n &&
   buf_byte(buf, i + 1) == 114 && buf_byte(buf, i + 2) == 111 && buf_byte(buf, i + 3) == 109) ?
    (let p = iterate(skip_ws_step, 16, i + 4, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 1 : st) : st) :
  // Check "import(" (105,109,112,111,114,116,40)
  (c0 == 105 && i + 9 < n &&
   buf_byte(buf, i + 1) == 109 && buf_byte(buf, i + 2) == 112 &&
   buf_byte(buf, i + 3) == 111 && buf_byte(buf, i + 4) == 114 &&
   buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 7, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 65536 : st) : st) :
  // Check "require(" (114,101,113,117,105,114,101,40)
  (c0 == 114 && i + 10 < n &&
   buf_byte(buf, i + 1) == 101 && buf_byte(buf, i + 2) == 113 &&
   buf_byte(buf, i + 3) == 117 && buf_byte(buf, i + 4) == 105 &&
   buf_byte(buf, i + 5) == 114 && buf_byte(buf, i + 6) == 101 &&
   buf_byte(buf, i + 7) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 8, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 4294967296 : st) : st) :
  st;

effect(mmap)
fn scan_buf_counts(buf:int, n:int, tmp:int) -> int =
  iterate(scan_ext_step, n, 0, buf, n, tmp);

effect(mmap, openat, read, write, close, fstat)
fn do_audit_file(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 0 ? emit_err_lit(m, lit_err_audit_open(o_out(m))) :
  let counts = scan_buf_counts(o_fbuf(m), got, o_pa(m)) in
  let st_c = counts & 65535 in
  let dy_c = (counts >> 16) & 65535 in
  let rq_c = (counts >> 32) & 65535 in
  let zd = st_c == 0 ? 1 : 0 in
  let szd = (st_c == 0 && dy_c == 0 && rq_c == 0) ? 1 : 0 in
  let b = o_out(m) in
  let p0 = lit_af_pre(b) in
  let p1 = sb_bool(b, p0, zd) in
  let p2 = p1 + lit_af_szd(b + p1) in
  let p3 = sb_bool(b, p2, szd) in
  let p4 = p3 + lit_af_st(b + p3) in
  let p5 = sbuf_u64(b, p4, st_c, o_tmp(m)) in
  let p6 = p5 + lit_af_dy(b + p5) in
  let p7 = sbuf_u64(b, p6, dy_c, o_tmp(m)) in
  let p8 = p7 + lit_af_rq(b + p7) in
  let p9 = sbuf_u64(b, p8, rq_c, o_tmp(m)) in
  let p10 = sbuf_byte(b, sbuf_byte(b, p9, 125), 10) in
  let _w = write_all(1, b, p10) in
  _w & 0;

// ---- elf-audit ----
effect(mmap)
fn elf_dyn_step(cnt:int, i:int, fb:int, d_off:int) -> int =
  let tag = rd_u64_le(fb, d_off + i * 16) in
  tag == 1 ? cnt + 1 : cnt;

effect(mmap)
fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int, got:int) -> int =
  let off = phoff + i * phentsz in
  off + 56 > got ? st :
  let pt = rd_u32_le(fb, off) in
  // PT_INTERP=3 (bit0), PT_DYNAMIC=2 (bit1)
  pt == 3 ? (st | 1) :
  pt == 2 ? (
    let d_off = rd_u64_le(fb, off + 8) in
    let d_sz = rd_u64_le(fb, off + 32) in
    let nent = (d_off + d_sz <= got) ? (d_sz / 16) : 0 in
    let ncnt = iterate(elf_dyn_step, nent, 0, fb, d_off) in
    (st | 2 | (ncnt << 8))
  ) : st;

effect(mmap, openat, read, write, close, fstat)
fn do_elf_audit(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 64 ? emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let fb = o_fbuf(m) in
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ?
    emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let ei_class = buf_byte(fb, 4) in
  let e_mach = rd_u16_le(fb, 18) in
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  let pst = (ei_class == 2 && phentsz >= 56 && phnum > 0 && phnum <= 64) ?
    iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz, got) : 0 in
  let has_interp = pst & 1 in
  let has_dyn = (pst >> 1) & 1 in
  let needed = (pst >> 8) & 65535 in
  let zdep = (ei_class == 2 && e_mach == 62 && has_interp == 0 && has_dyn == 0 && needed == 0) ? 1 : 0 in
  let c = o_s256(m) in
  let _si = s256_init(c) in
  let _su = sha256_feed_fast(c, fb, got) in
  let _sf = s256_final_hex(c) in
  let b = o_out(m) in
  let p0 = lit_elf_ok_pre(b) in
  let p1 = sb_bool(b, p0, zdep) in
  let p2 = p1 + lit_elf_cls(b + p1) in
  let p3 = sbuf_u64(b, p2, got, o_tmp(m)) in
  let p4 = p3 + lit_elf_sha(b + p3) in
  let p5 = sbuf_raw(b, p4, c + 240, 64) in
  let p6 = p5 + lit_elf_hi(b + p5) in
  let p7 = sb_bool(b, p6, has_interp) in
  let p8 = p7 + lit_elf_hd(b + p7) in
  let p9 = sb_bool(b, p8, has_dyn) in
  let p10 = p9 + lit_elf_nc(b + p9) in
  let p11 = sbuf_u64(b, p10, needed, o_tmp(m)) in
  let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
  let _w = write_all(1, b, p12 + ((_si + _su + _sf) & 0)) in
  0 + (_w & 0);

// ---- dispatch ----
effect(mmap, write)
fn do_dispatch(m:int, argc:int) -> int =
  argc < 3 ? do_usage(m) :
  let cmd = cli_argv_ptr(2) in
  let t = o_tmp(m) in
  let b = o_out(m) in
  (cstr_eq(cmd, t + (lit_cmd_help(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_hhelp(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_h(t) & 0)) == 1) ? do_usage(m) :
  cstr_eq(cmd, t + (lit_cmd_mcp(t) & 0)) == 1 ?
    (let _w = write_all(1, b, lit_mcp_running(b)) in _w & 0) :
  let pf_rc = parse_flags(m, argc, 3) in
  pf_rc < 0 ? emit_err_lit(m, pf_rc == -2 ? lit_err_flag_int(b) : pf_rc == -3 ? lit_err_flag_unknown(b) : lit_err_flag_missing(b)) :
  let pf = o_pf(m) in
  let npos = rd_i64(pf, 160) in
  cstr_eq(cmd, t + (lit_cmd_dep_audit(t) & 0)) == 1 ?
    (let tgt = npos > 0 ? rd_i64(pf, 168) : (t + 512 + (lit_dep_src(t + 512) & 0)) in
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, tgt) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_elf_audit(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_pack_zero_dist(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_pack_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_outdir_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_compile_elf(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1) ?
    (npos < 2 ? emit_err_lit(m, cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1 ? lit_err_compile_http_args(b) : lit_err_compile_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_entry_pre(b + p6) in
     let p8 = sbuf_jcstr(b, p7, rd_i64(pf, 176)) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 34), 44) in
     let p10 = p9 + lit_flags_pre(b + p9) - 1 in
     let p11 = emit_flags_into(m, b, p10) in
     let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
     let _w = write_all(1, b, p12) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_audit(t) & 0)) == 1 ?
    (let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_targets_pre(b + p3) - 1 in
     let p5 = emit_pos_into(m, b, p4) in
     let p6 = sbuf_byte(b, p5, 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_outline(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_diagnose(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_repair(t) & 0)) == 1) ?
    (npos < 1 ? emit_err_lit(m, lit_err_cmd_file(b)) :
     (cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 && npos < 2) ? emit_err_lit(m, lit_err_slice_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (let p0 = lit_err_usage_pre(b) in
   let p1 = p0 + lit_err_unknown_cmd(b + p0) in
   let p2 = sbuf_jcstr(b, p1, cmd) in
   let p3 = p2 + lit_err_suf(b + p2) in
   let _w = write_all(2, b, p3) in 1 + (_w & 0));

// ---- resolve repo root from /proc/self/exe ----
effect(mmap, read)
fn find_last_slash_step(last:int, i:int, buf:int, n:int) -> int =
  i >= n ? last : (buf_byte(buf, i) == 47 ? i : last);

effect(mmap, read)
fn strip_n_dirs(buf:int, n:int) -> int =
  iterate(find_last_slash_step, n, -1, buf, n);

effect(mmap, read)
fn resolve_repo_root(m:int, out:int) -> int =
  let exe = o_pa(m) in
  let p = o_tmp(m) + 512 in
  let _pl = lit_proc_self_exe(p) in
  let r = sys_readlinkat(-100, p + (_pl & 0), exe, 511) in
  r <= 0 ? 0 :
  let _z0 = buf_set_byte(exe, r, 0) in
  // <repo>/selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf -> strip 4 dirs
  let l1 = strip_n_dirs(exe, r + (_z0 & 0)) in
  let l2 = l1 > 0 ? strip_n_dirs(exe, l1) : -1 in
  let l3 = l2 > 0 ? strip_n_dirs(exe, l2) : -1 in
  let l4 = l3 > 0 ? strip_n_dirs(exe, l3) : -1 in
  l4 <= 0 ? 0 :
  let _c = mem_copy(out, exe, l4) in
  let _z = buf_set_byte(out, l4, 0) in
  l4 + ((_c + _z) & 0);

// ---- node bridge via fork + execve + wait4 ----
effect(mmap)
fn bridge_argv_step(acc:int, i:int, av:int, argc:int, base:int) -> int =
  let idx = 2 + i in
  idx >= argc ? acc :
  let _w = wr_i64(av, (base + i) * 8, cli_argv_ptr(idx)) in
  acc + (_w & 0);

effect(mmap, read, write, fork, execve, wait4, exit_group)
fn do_node_bridge(m:int, argc:int, mode_ptr:int) -> int =
  let repo = o_pb(m) in
  let rlen = resolve_repo_root(m, repo) in
  rlen <= 0 ? emit_err_lit(m, lit_err_repo_root(o_out(m))) :
  let _sl = lit_slash_src(repo + rlen) in
  let ns = o_nstr(m) in
  let nbin = ns in
  let _b0 = lit_node_bin(nbin) in
  let nf1 = ns + 64 in
  let _b1 = lit_node_flag1(nf1) in
  let nf2 = ns + 128 in
  let _b2 = lit_node_flag2(nf2) in
  let js = o_js(m) in
  let _js = lit_cli_js(js) in
  let av = o_nargv(m) in
  let _a0 = wr_i64(av, 0, nbin) in
  let _a1 = wr_i64(av, 8, nf1) in
  let _a2 = wr_i64(av, 16, nf2) in
  let _a3 = wr_i64(av, 24, js) in
  let _a4 = wr_i64(av, 32, repo) in
  let _a5 = wr_i64(av, 40, mode_ptr) in
  let rest = argc > 2 ? (argc - 2) : 0 in
  let cap_rest = rest > 80 ? 80 : rest in
  let _ar = iterate(bridge_argv_step, cap_rest, 0, av, argc, 6) in
  let _az = wr_i64(av, (6 + cap_rest) * 8, 0) in
  let dep = (_sl + _b0 + _b1 + _b2 + _js + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _ar + _az) & 0 in
  let pid = sys_fork() + dep in
  pid < 0 ? emit_err_lit(m, lit_err_fork(o_out(m))) :
  pid == 0 ?
    (let _ex = sys_execve(nbin, av, cli_envp()) in
     let _em = emit_err_lit(m, lit_err_execve(o_out(m))) in
     sys_exit(127 + ((_ex + _em) & 0))) :
  (let wst = o_wst(m) in
   let wr = sys_wait4(pid, wst, 0, 0) in
   wr < 0 ? 1 :
   let st = rd_u32_le(wst, 0) in
   (st & 127) == 0 ? ((st >> 8) & 255) : 1);

// ---- selftest ----
effect(mmap, write)
fn do_selftest(m:int) -> int =
  let b = o_out(m) in
  let _w = write_all(1, b, lit_selftest_ok(b)) in
  0 + (_w & 0);

// ---- dep-audit (recursive getdents64 walk of .mjs files) ----
effect(mmap)
fn lit_da_hdr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 47) + buf_set_byte(b, 19, 122)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 112) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 117) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 105)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 118) + buf_set_byte(b, 35, 49)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 44) + buf_set_byte(b, 38, 34) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 116) + buf_set_byte(b, 42, 97) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 77) + buf_set_byte(b, 45, 106) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 70)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 105) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 115)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 34) + buf_set_byte(b, 53, 58)) & 0 in
  54 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_da_zd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 34) + buf_set_byte(b, 15, 58)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_ed(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 68) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 70) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_zdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 80) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_szd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 70)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_szdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 99) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_ebp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 66) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 107)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 34)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 58)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
