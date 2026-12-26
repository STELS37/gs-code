// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs


// ---- string literals ----
effect(mmap)
fn lit_cmd_verify_stack(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_doctor(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_json(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 106) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_sha256(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_check_elf64(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 54)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 52) + buf_set_byte(b, 13, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_launcher(b:int) -> int =
  36 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 7959375034532980527) + wr_u64_le(b, 24, 3328846629823670371) + wr_u64_le(b, 32, 6712421)) & 0);

effect(mmap)
fn lit_s1(b:int) -> int =
  59 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 8243105109760107053) + wr_u64_le(b, 48, 7290897292518321197) + wr_u64_le(b, 56, 26220)) & 0);

effect(mmap)
fn lit_s2(b:int) -> int =
  60 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 7311150271015776813) + wr_u64_le(b, 48, 3348555440025513330) + wr_u64_le(b, 56, 6712421)) & 0);

effect(mmap)
fn lit_s3(b:int) -> int =
  51 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 8083227348857742706) + wr_u64_le(b, 32, 8245937412990726002) + wr_u64_le(b, 40, 7290897292518321197) + wr_u64_le(b, 48, 26220)) & 0);

effect(mmap)
fn lit_s4(b:int) -> int =
  49 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7795012310119246189) + wr_u64_le(b, 40, 7380385139617263209) + wr_u64_le(b, 48, 0)) & 0);

effect(mmap)
fn lit_s5(b:int) -> int =
  52 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7308056219404297836) + wr_u64_le(b, 40, 3348555440025513330) + wr_u64_le(b, 48, 6712421)) & 0);

effect(mmap)
fn lit_usage_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 50) + buf_set_byte(b, 30, 53) + buf_set_byte(b, 31, 54)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 108) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 10)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_usage_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 107) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 54)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 52) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 62)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_usage_main(b:int) -> int =
  269 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 8243124629378113641) + wr_u64_le(b, 32, 7161132920528791145) + wr_u64_le(b, 40, 8386669407139363947) + wr_u64_le(b, 48, 7650821211380609647) + wr_u64_le(b, 56, 2314885437357715315) + wr_u64_le(b, 64, 7232626413338107936) + wr_u64_le(b, 72, 8026363905837525362) + wr_u64_le(b, 80, 3251714845206078834) + wr_u64_le(b, 88, 7885630519426507821) + wr_u64_le(b, 96, 8247001452483733872) + wr_u64_le(b, 104, 8015316889408843363) + wr_u64_le(b, 112, 2323407073509799029) + wr_u64_le(b, 120, 746880001066690139) + wr_u64_le(b, 128, 7430974707511336992) + wr_u64_le(b, 136, 8243124888234385267) + wr_u64_le(b, 144, 7810191068106810207) + wr_u64_le(b, 152, 8390047098269933673) + wr_u64_le(b, 160, 8312273204285699187) + wr_u64_le(b, 168, 7594299820880650612) + wr_u64_le(b, 176, 2314885530817027442) + wr_u64_le(b, 184, 7598245882448257056) + wr_u64_le(b, 192, 7310027617769514358) + wr_u64_le(b, 200, 8299339305544606559) + wr_u64_le(b, 208, 7366798507664105832) + wr_u64_le(b, 216, 2314885436837031017) + wr_u64_le(b, 224, 7232626413338107936) + wr_u64_le(b, 232, 8026363905837525362) + wr_u64_le(b, 240, 3251714845206078834) + wr_u64_le(b, 248, 7290601446429975341) + wr_u64_le(b, 256, 7594823930619520620) + wr_u64_le(b, 264, 171861356)) & 0);

effect(mmap)
fn lit_vs_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 80) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 65)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 75) + buf_set_byte(b, 18, 61) + buf_set_byte(b, 19, 80)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 65) + buf_set_byte(b, 21, 83) + buf_set_byte(b, 22, 83) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 99) + buf_set_byte(b, 29, 104) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 61)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_vs_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 80) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 65)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 75) + buf_set_byte(b, 18, 61) + buf_set_byte(b, 19, 70)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 65) + buf_set_byte(b, 21, 73) + buf_set_byte(b, 22, 76) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 99) + buf_set_byte(b, 29, 104) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 61)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_vs_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 61)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_vs_tc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 61)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_vs_j_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 118) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 121) + buf_set_byte(b, 15, 45)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 107) + buf_set_byte(b, 21, 34) + buf_set_byte(b, 22, 44) + buf_set_byte(b, 23, 34)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 97) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 34) + buf_set_byte(b, 31, 58)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 34)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 83)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_vs_j_lb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 121) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_lz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 122)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 98) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_vs_j_sp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_sz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 122) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 98) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_sb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_vs_j_tc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_elf_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 54)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 52) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 90) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 66) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 61)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 80) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 83)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 115) + buf_set_byte(b, 26, 61)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 54)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 52) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 90) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 66) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 61)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 70) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 73) + buf_set_byte(b, 19, 76)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 115) + buf_set_byte(b, 26, 61)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 61)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 93) + buf_set_byte(b, 1, 58) + buf_set_byte(b, 2, 32)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_err_sep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 32)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_err_code(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 61)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 41) + buf_set_byte(b, 1, 10)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_op_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 50)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 54)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_op_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 54) + buf_set_byte(b, 10, 52)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_op_vs(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 107)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_eperm(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 80) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 77)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_enoent(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 78) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 78) + buf_set_byte(b, 5, 84)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eio(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 79)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_e_eacces(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 67) + buf_set_byte(b, 3, 67)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 83)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eexist(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 88) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 84)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_enotdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 78) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 84)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 82)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eisdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 73) + buf_set_byte(b, 5, 82)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_einval(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 78) + buf_set_byte(b, 3, 86)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 76)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_efbig(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 70) + buf_set_byte(b, 2, 66) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 71)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eloop(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 79)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_sz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 90) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 77)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 73) + buf_set_byte(b, 9, 84)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_sr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 72) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 84) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 65) + buf_set_byte(b, 9, 68)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_io(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 73) + buf_set_byte(b, 1, 79) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 79) + buf_set_byte(b, 7, 82)) & 0 in
  8 + ((_k0 + _k1) & 0);

// ---- arena layout (m = 8 MiB) ----
effect(mmap)
fn o_s256(m:int) -> int = m;
effect(mmap)
fn o_tmp(m:int) -> int = m + 4096;
effect(mmap)
fn o_out(m:int) -> int = m + 8192;
effect(mmap)
fn o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn o_tc(m:int) -> int = m + 25600;
effect(mmap)
fn o_tc_hex(m:int) -> int = m + 26624;
effect(mmap)
fn o_path(m:int) -> int = m + 27648;
effect(mmap)
fn o_fbuf(m:int) -> int = m + 65536;
fn fbuf_cap() -> int = 4194304;

// ---- basic buffer & cstr helpers ----
effect(mmap)
fn cstr_len_step(len:int, i:int, p:int) -> int =
  len < i ? len : (buf_byte(p, i) == 0 ? i : i + 1);
effect(mmap)
fn cstr_len(p:int) -> int =
  iterate(cstr_len_step, 4096, 0, p);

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
fn mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);
effect(mmap)
fn mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, dst, src);

effect(mmap)
fn sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_cstr(b:int, pos:int, src:int) -> int =
  sbuf_raw(b, pos, src, cstr_len(src));

effect(mmap)
fn sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));

effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);

effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_i64(dst:int, pos:int, v:int, tmp:int) -> int =
  v < 0 ? sbuf_u64(dst, sbuf_byte(dst, pos, 45), 0 - v, tmp) :
  sbuf_u64(dst, pos, v, tmp);

effect(write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- ELF64 zero-libc verifier ----
effect(mmap)
fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int) -> int =
  st < 0 ? st :
  let pt = rd_u32_le(fb, phoff + i * phentsz) in
  (pt == 2 || pt == 3) ? -1 :
  pt == 1 ? 1 : st;

effect(mmap)
fn verify_elf64_zero_libc(fb:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ? 0 :
  (buf_byte(fb, 4) != 2 || buf_byte(fb, 5) != 1) ? 0 :
  let etype = rd_u16_le(fb, 16) in
  let emach = rd_u16_le(fb, 18) in
  (etype != 2 && etype != 3) ? 0 :
  emach != 62 ? 0 :
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  (phnum == 0 || phentsz < 56) ? 0 :
  (phoff + phnum * phentsz > sz) ? 0 :
  iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz) == 1 ? 1 : 0;

// ---- I/O & SHA-256 ----
effect(mmap, openat, read, close, fstat)
fn read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn read_file_and_hash(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > fbuf_cap() ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(read_loop_step, 1024, 0, fd, o_fbuf(m), sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, o_fbuf(m), sz) in
  let _f = s256_final_hex(c) in
  sz + ((_cl + _i + _u + _f) & 0);

effect(mmap)
fn emit_errno_name(b:int, pos:int, rc:int) -> int =
  rc == -2002 ? (pos + lit_e_sz(b + pos)) :
  rc == -2003 ? (pos + lit_e_sr(b + pos)) :
  rc == -2 ? (pos + lit_e_enoent(b + pos)) :
  rc == -1 ? (pos + lit_e_eperm(b + pos)) :
  rc == -5 ? (pos + lit_e_eio(b + pos)) :
  rc == -13 ? (pos + lit_e_eacces(b + pos)) :
  rc == -17 ? (pos + lit_e_eexist(b + pos)) :
  rc == -20 ? (pos + lit_e_enotdir(b + pos)) :
  rc == -21 ? (pos + lit_e_eisdir(b + pos)) :
  rc == -22 ? (pos + lit_e_einval(b + pos)) :
  rc == -27 ? (pos + lit_e_efbig(b + pos)) :
  rc == -40 ? (pos + lit_e_eloop(b + pos)) :
  (pos + lit_e_io(b + pos));

effect(mmap, write)
fn report_io_err(m:int, op_kind:int, path:int, rc:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let p0 = lit_err_pre(b) in
  let p1 = op_kind == 1 ? (p0 + lit_op_sha(b + p0)) :
           op_kind == 2 ? (p0 + lit_op_elf(b + p0)) :
           (p0 + lit_op_vs(b + p0)) in
  let p2 = p1 + lit_err_mid(b + p1) in
  let p3 = sbuf_cstr(b, p2, path) in
  let p4 = p3 + lit_err_sep(b + p3) in
  let p5 = emit_errno_name(b, p4, rc) in
  let p6 = p5 + lit_err_code(b + p5) in
  let p7 = sbuf_i64(b, p6, rc, tmp) in
  let p8 = p7 + lit_err_suf(b + p7) in
  let _w = write_all(2, b, p8) in
  1 + (_w & 0);

// ---- cmd_sha256 ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_sha256(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 1, path, sz) :
  let b = o_out(m) in
  let p0 = sbuf_raw(b, 0, o_s256(m) + 240, 64) in
  let p1 = sbuf_byte(b, p0, 32) in
  let p2 = sbuf_byte(b, p1, 32) in
  let p3 = sbuf_cstr(b, p2, path) in
  let p4 = sbuf_byte(b, p3, 10) in
  let _w = write_all(1, b, p4) in
  0 + (_w & 0);

// ---- cmd_check_elf64 ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_check_elf64(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 2, path, sz) :
  let ok = verify_elf64_zero_libc(o_fbuf(m), sz) in
  let b = o_out(m) in
  let p0 = ok == 1 ? lit_elf_pass(b) : lit_elf_fail(b) in
  let p1 = sbuf_u64(b, p0, sz, o_tmp(m)) in
  let p2 = p1 + lit_elf_sha(b + p1) in
  let p3 = sbuf_raw(b, p2, o_s256(m) + 240, 16) in
  let p4 = sbuf_byte(b, p3, 10) in
  let _w = write_all(1, b, p4) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- cmd_verify_stack ----
effect(mmap)
fn load_stage_path(p:int, idx:int) -> int =
  idx == 0 ? lit_s1(p) :
  idx == 1 ? lit_s2(p) :
  idx == 2 ? lit_s3(p) :
  idx == 3 ? lit_s4(p) :
  lit_s5(p);

effect(mmap, openat, read, close, fstat)
fn vs_stage_step(st:int, idx:int, m:int) -> int =
  // st packs: stages_present (bits 0..7) | stages_zero_libc (bits 8..15) | tc_pos (bits 16..31) | total_bytes (bits 32..63)
  let pbuf = o_path(m) in
  let _pl = load_stage_path(pbuf, idx) in
  let sz = read_file_and_hash(m, pbuf + (_pl & 0)) in
  sz < 0 ? st :
  let ok = verify_elf64_zero_libc(o_fbuf(m), sz) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let _cp = mem_copy(o_tc(m) + tcp, o_s256(m) + 240, 64) in
  ((sp + 1) | ((szo + ok) << 8) | ((tcp + 64) << 16) | ((tot + sz) << 32)) + (_cp & 0);

effect(mmap, openat, read, write, close, fstat)
fn cmd_verify_stack(m:int, json_mode:int) -> int =
  let lpath = o_path(m) in
  let _lp = lit_launcher(lpath) in
  let lsz = read_file_and_hash(m, lpath + (_lp & 0)) in
  lsz < 0 ? report_io_err(m, 3, lpath, lsz) :
  let lnch_ok = verify_elf64_zero_libc(o_fbuf(m), lsz) in
  let _cp0 = mem_copy(o_tc(m), o_s256(m) + 240, 64) in
  let st0 = (64 << 16) + (_cp0 & 0) in
  let st = iterate(vs_stage_step, 5, st0, m) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, o_tc(m), tcp) in
  let _f = s256_final_hex(c) in
  let ok = (lnch_ok == 1 && sp == 5 && szo == 5) ? 1 : 0 in
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let _dep = (_i + _u + _f) & 0 in
  let len = json_mode == 1 ?
    (let p0 = lit_vs_j_pre(b) in
     let p1 = ok == 1 ? (p0 + lit_pass(b + p0)) : (p0 + lit_fail(b + p0)) in
     let p2 = p1 + lit_vs_j_lb(b + p1) in
     let p3 = sbuf_u64(b, p2, lsz, tmp) in
     let p4 = p3 + lit_vs_j_lz(b + p3) in
     let p5 = sbuf_u64(b, p4, lnch_ok, tmp) in
     let p6 = p5 + lit_vs_j_sp(b + p5) in
     let p7 = sbuf_u64(b, p6, sp, tmp) in
     let p8 = p7 + lit_vs_j_sz(b + p7) in
     let p9 = sbuf_u64(b, p8, szo, tmp) in
     let p10 = p9 + lit_vs_j_sb(b + p9) in
     let p11 = sbuf_u64(b, p10, tot, tmp) in
     let p12 = p11 + lit_vs_j_tc(b + p11) in
     let p13 = sbuf_raw(b, p12, c + 240, 64) in
     let p14 = sbuf_byte(b, p13, 34) in
     let p15 = sbuf_byte(b, p14, 125) in
     sbuf_byte(b, p15, 10)) :
    (let p0 = ok == 1 ? lit_vs_pass(b) : lit_vs_fail(b) in
     let p1 = sbuf_u64(b, p0, lsz, tmp) in
     let p2 = p1 + lit_vs_mid(b + p1) in
     let p3 = sbuf_u64(b, p2, tot, tmp) in
     let p4 = p3 + lit_vs_tc(b + p3) in
     let p5 = sbuf_raw(b, p4, c + 240, 12) in
     sbuf_byte(b, p5, 10)) in
  let _w = write_all(1, b, len + _dep) in
  (ok == 1 ? 0 : 1) + (_w & 0);

effect(mmap)
fn lit_cmd_det_compile(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 8026308938844876077) + wr_u64_le(b, 8, 435610546285)) & 0);

effect(mmap)
fn lit_cmd_bootstrap(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 8391178552680262957) + wr_u64_le(b, 8, 7364978)) & 0);

effect(mmap)
fn lit_usage_det(b:int) -> int =
  68 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 3275354309934260329) + wr_u64_le(b, 32, 2334391181975056227) + wr_u64_le(b, 40, 4500053901607859004) + wr_u64_le(b, 48, 7810700206465301536) + wr_u64_le(b, 56, 7449354445518814822) + wr_u64_le(b, 64, 679283)) & 0);

effect(mmap)
fn lit_def_stages(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn lit_env_pfx(b:int) -> int =
  21 + ((wr_u64_le(b, 0, 5207933879735767879) + wr_u64_le(b, 8, 6867502654630941519) + wr_u64_le(b, 16, 1028802884)) & 0);

effect(mmap)
fn lit_suf_d1(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 3236910)) & 0);

effect(mmap)
fn lit_suf_d2(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 3302446)) & 0);

effect(mmap)
fn lit_atlas_name(b:int) -> int =
  36 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7955940126166573925) + wr_u64_le(b, 16, 8028075781285639283) + wr_u64_le(b, 24, 3347126066503298414) + wr_u64_le(b, 32, 3289971)) & 0);

effect(mmap)
fn lit_b_s1(b:int) -> int =
  42 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 3274791361041757538) + wr_u64_le(b, 32, 7810700223645116780) + wr_u64_le(b, 40, 102)) & 0);

effect(mmap)
fn lit_b_s2(b:int) -> int =
  43 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 8243124901069940082) + wr_u64_le(b, 32, 7290897292518321197) + wr_u64_le(b, 40, 26220)) & 0);

effect(mmap)
fn lit_b_s3(b:int) -> int =
  34 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 8246140827155260261) + wr_u64_le(b, 16, 3274802424726252143) + wr_u64_le(b, 24, 7810700223645116780) + wr_u64_le(b, 32, 102)) & 0);

effect(mmap)
fn lit_b_s4(b:int) -> int =
  32 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7882756632221803365) + wr_u64_le(b, 16, 7596496640818836585) + wr_u64_le(b, 24, 28829629451629934)) & 0);

effect(mmap)
fn lit_b_s5(b:int) -> int =
  35 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7810699038183875429) + wr_u64_le(b, 16, 8243112814930832742) + wr_u64_le(b, 24, 7290897292518321197) + wr_u64_le(b, 32, 26220)) & 0);

effect(mmap)
fn lit_src_s1(b:int) -> int =
  41 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 8458373049789412462) + wr_u64_le(b, 32, 8315666305825139817) + wr_u64_le(b, 40, 0)) & 0);

effect(mmap)
fn lit_src_s2(b:int) -> int =
  42 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 7309955144809935982) + wr_u64_le(b, 32, 7435005814939348851) + wr_u64_le(b, 40, 115)) & 0);

effect(mmap)
fn lit_src_s3(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 7669474516558705263) + wr_u64_le(b, 24, 8315666305993958245) + wr_u64_le(b, 32, 0)) & 0);

effect(mmap)
fn lit_src_s4(b:int) -> int =
  31 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 8388356062274941551) + wr_u64_le(b, 24, 126886998074740)) & 0);

effect(mmap)
fn lit_src_s5(b:int) -> int =
  34 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 3271421361140298351) + wr_u64_le(b, 24, 7435005814754929004) + wr_u64_le(b, 32, 115)) & 0);

effect(mmap)
fn lit_opt_ord(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 7020664749254716717) + wr_u64_le(b, 8, 108)) & 0);

effect(mmap)
fn lit_val_m1(b:int) -> int =
  3 + ((wr_u64_le(b, 0, 12589)) & 0);

effect(mmap)
fn lit_opt_reg(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 115)) & 0);

effect(mmap)
fn lit_val_2(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 50)) & 0);

effect(mmap)
fn lit_opt_sca(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 8241987958600838445) + wr_u64_le(b, 8, 115)) & 0);

effect(mmap)
fn lit_val_0(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 48)) & 0);

effect(mmap)
fn lit_val_8(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 56)) & 0);

effect(mmap)
fn lit_opt_geo(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 478442630445)) & 0);

effect(mmap)
fn lit_geo_12(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 3185794488126943281) + wr_u64_le(b, 8, 3471211226807415349) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn lit_geo_3(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 3185794488126943281) + wr_u64_le(b, 8, 3471202396320839223) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn lit_geo_4(b:int) -> int =
  18 + ((wr_u64_le(b, 0, 3184666372000526386) + wr_u64_le(b, 8, 3185794488126943281) + wr_u64_le(b, 16, 48)) & 0);

effect(mmap)
fn lit_geo_5(b:int) -> int =
  18 + ((wr_u64_le(b, 0, 3184666372000526386) + wr_u64_le(b, 8, 3185787869531945009) + wr_u64_le(b, 16, 48)) & 0);

effect(mmap)
fn lit_opt_rr(b:int) -> int =
  16 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 32770349001437741)) & 0);

effect(mmap)
fn lit_opt_zo(b:int) -> int =
  13 + ((wr_u64_le(b, 0, 8011181849281441069) + wr_u64_le(b, 8, 1684369015)) & 0);

effect(mmap)
fn lit_dc_j_pre(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 7885630519426507810) + wr_u64_le(b, 16, 8296241989811988848) + wr_u64_le(b, 24, 2466321625225912692) + wr_u64_le(b, 32, 0)) & 0);

effect(mmap)
fn lit_dc_j_b(b:int) -> int =
  11 + ((wr_u64_le(b, 0, 8315180351695760418) + wr_u64_le(b, 8, 14882)) & 0);

effect(mmap)
fn lit_dc_j_d(b:int) -> int =
  8 + ((wr_u64_le(b, 0, 16363431961829932)) & 0);

effect(mmap)
fn lit_dc_j_z(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 7809082816003187244) + wr_u64_le(b, 8, 249685041769)) & 0);

effect(mmap)
fn lit_dc_j_s(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 3906083645759365676) + wr_u64_le(b, 8, 2243106)) & 0);

effect(mmap)
fn lit_boot_pfx(b:int) -> int =
  19 + ((wr_u64_le(b, 0, 3275074807475827759) + wr_u64_le(b, 8, 8029744607739934064) + wr_u64_le(b, 16, 11636)) & 0);

effect(mmap)
fn lit_gen1_name(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 829318503)) & 0);

effect(mmap)
fn lit_gen2_name(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 846095719)) & 0);

effect(mmap)
fn lit_fp_ok(b:int) -> int =
  16 + ((wr_u64_le(b, 0, 5715172673958988102) + wr_u64_le(b, 8, 9090003528601161)) & 0);

effect(mmap)
fn lit_fp_mid(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 3906083645759365186) + wr_u64_le(b, 8, 61)) & 0);

effect(mmap)
fn lit_fp_mismatch(b:int) -> int =
  26 + ((wr_u64_le(b, 0, 5715117698377599302) + wr_u64_le(b, 8, 5571877759591140937) + wr_u64_le(b, 16, 8245921731576026177) + wr_u64_le(b, 24, 32)) & 0);

effect(mmap)
fn lit_boot_done(b:int) -> int =
  43 + ((wr_u64_le(b, 0, 5784104472570643802) + wr_u64_le(b, 8, 6870596709979016773) + wr_u64_le(b, 16, 6076287494088574291) + wr_u64_le(b, 24, 5932458230726738527) + wr_u64_le(b, 32, 3401660601374560321) + wr_u64_le(b, 40, 2613)) & 0);

effect(mmap)
fn lit_boot_fail(b:int) -> int =
  63 + ((wr_u64_le(b, 0, 5006967399033819975) + wr_u64_le(b, 8, 5932458230726738527) + wr_u64_le(b, 16, 8956614303635427393) + wr_u64_le(b, 24, 8458427939285988467) + wr_u64_le(b, 32, 7016452567133875305) + wr_u64_le(b, 40, 7307199781571488884) + wr_u64_le(b, 48, 7306916073211652963) + wr_u64_le(b, 56, 11486510735219)) & 0);


// ---- extended arena layout for --det-compile & --bootstrap ----
fn o_av(m:int) -> int = m + 6291456;
fn o_ep(m:int) -> int = m + 6292480;
fn o_envstr(m:int) -> int = m + 6293504;
fn o_wst(m:int) -> int = m + 6294528;
fn o_p1(m:int) -> int = m + 6295552;
fn o_p2(m:int) -> int = m + 6296576;
fn o_h1(m:int) -> int = m + 6297600;
fn o_h2(m:int) -> int = m + 6297728;
fn o_dir1(m:int) -> int = m + 6298624;
fn o_dir2(m:int) -> int = m + 6299648;
fn o_lbin(m:int) -> int = m + 6300672;
fn o_work(m:int) -> int = m + 6301696;
fn o_srcp(m:int) -> int = m + 6302720;
fn o_g1p(m:int) -> int = m + 6303744;
fn o_g2p(m:int) -> int = m + 6304768;
fn o_sdir(m:int) -> int = m + 6310000;
fn o_fb(m:int, slot:int) -> int = m + 6305792 + slot * 256;

effect(mmap)
fn cstr_copy_at_step(st:int, idx:int, dst:int, src:int) -> int =
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  let ch = buf_byte(src, idx) in
  let _w = buf_set_byte(dst, pos + idx, ch) in
  ch == 0 ? (1 | ((pos + idx) << 1)) + (_w & 0) : st + (_w & 0);

effect(mmap)
fn cstr_cat_into(dst:int, pos:int, src:int, cap:int) -> int =
  iterate(cstr_copy_at_step, cap, pos << 1, dst, src) >> 1;

effect(mmap)
fn join_slash(dst:int, a:int, b:int) -> int =
  let p0 = cstr_cat_into(dst, 0, a, 512) in
  let _s = buf_set_byte(dst, p0, 47) in
  cstr_cat_into(dst, p0 + 1 + (_s & 0), b, 512);

effect(mmap)
fn mem_eq_step(st:int, idx:int, a:int, b:int) -> int =
  st == 0 ? 0 : (buf_byte(a, idx) == buf_byte(b, idx) ? 1 : 0);

effect(mmap)
fn mem_eq_n(a:int, b:int, n:int) -> int =
  iterate(mem_eq_step, n, 1, a, b);

effect(mmap, openat, read, write, close, fstat)
fn copy_file_nofollow(m:int, src:int, dst:int) -> int =
  let sz = read_file_and_hash(m, src) in
  sz < 0 ? sz :
  let wfd = sys_openat(-100, dst, 131649, 384) in
  wfd < 0 ? wfd :
  let w = sys_write(wfd, o_fbuf(m), sz) in
  let _cw = sys_close(wfd) in
  (w == sz ? sz : -5) + (_cw & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn run_child_wait(m:int, path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  (let _z = wr_u64_le(o_wst(m), 0, 0) in
   let w = sys_wait4(pid, o_wst(m) + (_z & 0), 0, 0) in
   w < 0 ? -1 :
   (let st = rd_u64_le(o_wst(m), 0) & 65535 in
    (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))));

effect(mmap)
fn set_gen_env(m:int, gen_dir:int) -> int =
  let es = o_envstr(m) in
  let _p1 = cstr_cat_into(es, lit_env_pfx(es) - 1, gen_dir, 512) in
  let ep = o_ep(m) in
  (wr_u64_le(ep, 0, es) + wr_u64_le(ep, 8, 0) + _p1) & 0;

effect(mmap)
fn load_stage_bin_name(b:int, idx:int) -> int =
  idx == 0 ? lit_b_s1(b) : idx == 1 ? lit_b_s2(b) : idx == 2 ? lit_b_s3(b) : idx == 3 ? lit_b_s4(b) : lit_b_s5(b);

effect(mmap)
fn load_stage_src_name(b:int, idx:int) -> int =
  idx == 0 ? lit_src_s1(b) : idx == 1 ? lit_src_s2(b) : idx == 2 ? lit_src_s3(b) : idx == 3 ? lit_src_s4(b) : lit_src_s5(b);

effect(mmap)
fn copy_extra_arg_step(st:int, i:int, av:int, argc:int) -> int =
  (4 + i) >= argc ? st : (3 + i + 1) + (wr_u64_le(av, (3 + i) * 8, cli_argv_ptr(4 + i)) & 0);

effect(mmap, write)
fn emit_det_compile_json(m:int, ok:int, sz:int, det:int, zlibc:int, hptr:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let p0 = lit_dc_j_pre(b) - 1 in
  let p1 = p0 + (ok == 1 ? lit_pass(b + p0) : lit_fail(b + p0)) in
  let p2 = p1 + lit_dc_j_b(b + p1) - 1 in
  let p3 = sbuf_u64(b, p2, sz, tmp) in
  let p4 = p3 + lit_dc_j_d(b + p3) - 1 in
  let p5 = sbuf_u64(b, p4, det, tmp) in
  let p6 = p5 + lit_dc_j_z(b + p5) - 1 in
  let p7 = sbuf_u64(b, p6, zlibc, tmp) in
  let p8 = p7 + lit_dc_j_s(b + p7) - 1 in
  let p9 = ok == 1 ? sbuf_raw(b, p8, hptr, 64) : p8 in
  let p10 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, p9, 34), 125), 10) in
  (ok == 1 ? 0 : 1) + (write_all(1, b, p10) & 0);

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, rename, exit_group)
fn cmd_det_compile(m:int, argc:int) -> int =
  argc < 4 ? (2 + (write_all(2, o_out(m), lit_usage_det(o_out(m)) - 1) & 0)) :
  let lbin = o_lbin(m) in
  let _lb = lit_launcher(lbin) in
  let defg = o_work(m) in
  let _dg = lit_def_stages(defg) in
  let _env = set_gen_env(m, defg + (_dg & 0)) in
  let p1 = o_p1(m) in
  let _p1 = lit_suf_d1(p1 + cstr_cat_into(p1, 0, cli_argv_ptr(3), 512)) in
  let p2 = o_p2(m) in
  let _p2 = lit_suf_d2(p2 + cstr_cat_into(p2, 0, cli_argv_ptr(3), 512)) in
  let av = o_av(m) in
  let _a = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, cli_argv_ptr(2)) + wr_u64_le(av, 16, p1 + (_p1 & 0)) + _env) & 0 in
  let next_idx = iterate(copy_extra_arg_step, argc - 4, 3, av, argc) in
  let _an = wr_u64_le(av, next_idx * 8, 0) in
  let rc1 = run_child_wait(m, lbin, av + (_a + (_an & 0)), o_ep(m)) in
  let _a2 = wr_u64_le(av, 16, p2 + (_p2 & 0)) in
  let rc2 = rc1 == 0 ? run_child_wait(m, lbin, av + (_a2 & 0), o_ep(m)) : -1 in
  (rc1 != 0 || rc2 != 0) ?
    emit_det_compile_json(m, 0, 0, 0, 0, o_h1(m)) + ((sys_unlinkat(-100, p1, 0) + sys_unlinkat(-100, p2, 0)) & 0) :
  let sz1 = read_file_and_hash(m, p1) in
  let _c1 = sz1 > 0 ? mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let z1 = sz1 > 0 ? verify_elf64_zero_libc(o_fbuf(m), sz1) : 0 in
  let sz2 = read_file_and_hash(m, p2) in
  let _c2 = sz2 > 0 ? mem_copy(o_h2(m), o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? verify_elf64_zero_libc(o_fbuf(m), sz2) : 0 in
  let det = (sz1 > 0 && sz1 == sz2 && mem_eq_n(o_h1(m), o_h2(m), 64) == 1) ? 1 : 0 in
  let zok = (z1 == 1 && z2 == 1) ? 1 : 0 in
  let ok = (det == 1 && zok == 1) ? 1 : 0 in
  let _u2 = sys_unlinkat(-100, p2, 0) in
  let _fin = ok == 1 ? sys_rename(p1, cli_argv_ptr(3)) : sys_unlinkat(-100, p1, 0) in
  emit_det_compile_json(m, ok, sz1 > 0 ? sz1 : 0, det, zok, o_h1(m)) + ((_c1 + _c2 + _u2 + _fin) & 0);

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, exit_group)
fn build_stage_step(ok_acc:int, idx:int, m:int, in_gen:int, out_gen:int) -> int =
  ok_acc == 0 ? 0 :
  let lbin = o_lbin(m) in
  let _lb = lit_launcher(lbin) in
  let _env = set_gen_env(m, in_gen) in
  let srcp = o_srcp(m) in
  let _sp = load_stage_src_name(srcp, idx) in
  let tmpn = o_tmp(m) in
  let _bn = load_stage_bin_name(tmpn, idx) in
  let outp = o_p1(m) in
  let _op = join_slash(outp, out_gen, tmpn + (_bn & 0)) in
  let _rm = sys_unlinkat(-100, outp + (_op & 0), 0) in
  let av = o_av(m) in
  let _k = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, srcp + (_sp & 0)) + wr_u64_le(av, 16, outp)
    + wr_u64_le(av, 24, o_fb(m, 0) + (lit_opt_ord(o_fb(m, 0)) & 0))
    + wr_u64_le(av, 32, o_fb(m, 1) + (lit_val_m1(o_fb(m, 1)) & 0))
    + wr_u64_le(av, 40, o_fb(m, 2) + (lit_opt_reg(o_fb(m, 2)) & 0))
    + wr_u64_le(av, 48, o_fb(m, 3) + (lit_val_2(o_fb(m, 3)) & 0))
    + wr_u64_le(av, 56, o_fb(m, 4) + (lit_opt_sca(o_fb(m, 4)) & 0))
    + wr_u64_le(av, 64, o_fb(m, 5) + ((idx == 0 ? lit_val_2(o_fb(m, 5)) : (idx == 1 ? lit_val_8(o_fb(m, 5)) : lit_val_0(o_fb(m, 5)))) & 0))
    + wr_u64_le(av, 72, o_fb(m, 6) + (lit_opt_geo(o_fb(m, 6)) & 0))
    + wr_u64_le(av, 80, o_fb(m, 7) + (((idx == 0 || idx == 1) ? lit_geo_12(o_fb(m, 7)) : (idx == 2 ? lit_geo_3(o_fb(m, 7)) : (idx == 3 ? lit_geo_4(o_fb(m, 7)) : lit_geo_5(o_fb(m, 7))))) & 0))
    + wr_u64_le(av, 88, o_fb(m, 8) + (lit_opt_rr(o_fb(m, 8)) & 0))
    + wr_u64_le(av, 96, o_fb(m, 9) + (lit_opt_zo(o_fb(m, 9)) & 0))
    + wr_u64_le(av, 104, 0) + _env + _rm) & 0 in
  run_child_wait(m, lbin, av + _k, o_ep(m)) == 0 ? 1 : 0;

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, exit_group)
fn build_gen_seq(m:int, in_gen:int, out_gen:int) -> int =
  let mk = sys_mkdirat(-100, out_gen, 448) in
  (mk < 0 && mk != -17) ? 0 :
  let an = o_tmp(m) in
  let _an = lit_atlas_name(an) in
  let _j1 = join_slash(o_p1(m), in_gen, an + (_an & 0)) in
  let _j2 = join_slash(o_p2(m), out_gen, an + (_an & 0)) in
  copy_file_nofollow(m, o_p1(m) + (_j1 & 0), o_p2(m) + (_j2 & 0)) < 0 ? 0 :
  iterate(build_stage_step, 5, 1, m, in_gen, out_gen);

effect(mmap, openat, read, write, close, fstat)
fn verify_boot_step(ok_acc:int, idx:int, m:int, gen1:int, gen2:int) -> int =
  ok_acc == 0 ? 0 :
  let bn = o_tmp(m) in
  let _bn = load_stage_bin_name(bn, idx) in
  let _j1 = join_slash(o_g1p(m), gen1, bn + (_bn & 0)) in
  let _j2 = join_slash(o_g2p(m), gen2, bn + (_bn & 0)) in
  let sz1 = read_file_and_hash(m, o_g1p(m) + (_j1 & 0)) in
  let _c1 = sz1 > 0 ? mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let sz2 = read_file_and_hash(m, o_g2p(m) + (_j2 & 0)) in
  let _c2 = sz2 > 0 ? mem_copy(o_h2(m), o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? verify_elf64_zero_libc(o_fbuf(m), sz2) : 0 in
  let eq = (sz1 > 0 && sz1 == sz2 && z2 == 1 && mem_eq_n(o_h1(m), o_h2(m), 64) == 1) ? 1 : 0 in
  let b = o_out(m) in
  eq == 0 ?
    (let l2 = sbuf_byte(b, cstr_cat_into(b, lit_fp_mismatch(b) - 1, bn, 128), 10) in
     0 + ((_c1 + _c2 + write_all(2, b, l2)) & 0)) :
  (let l1 = cstr_cat_into(b, lit_fp_ok(b) - 1, bn, 128) in
   let l3 = sbuf_u64(b, sbuf_byte(b, l1, 32), sz2, o_p1(m)) in
   let l4 = l3 + lit_fp_mid(b + l3) - 1 in
   let l6 = sbuf_byte(b, sbuf_raw(b, l4, o_h2(m), 64), 10) in
   1 + ((_c1 + _c2 + write_all(1, b, l6)) & 0));

effect(mmap, unlinkat)
fn cleanup_gen_step(_s:int, idx:int, m:int, gdir:int) -> int =
  let bn = o_tmp(m) in
  let _j = join_slash(o_p1(m), gdir, bn + (load_stage_bin_name(bn, idx) & 0)) in
  sys_unlinkat(-100, o_p1(m) + (_j & 0), 0) & 0;

effect(mmap, unlinkat)
fn cleanup_gen_dir(m:int, gdir:int) -> int =
  let _r = iterate(cleanup_gen_step, 5, 0, m, gdir) in
  let an = o_tmp(m) in
  let _j = join_slash(o_p1(m), gdir, an + (lit_atlas_name(an) & 0)) in
  (_r + sys_unlinkat(-100, o_p1(m) + (_j & 0), 0) + sys_unlinkat(-100, gdir, 512)) & 0;

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, getpid, exit_group)
fn cmd_bootstrap(m:int, argc:int) -> int =
  let sdir = o_sdir(m) in
  let _sd = argc >= 3 ? cstr_cat_into(sdir, 0, cli_argv_ptr(2), 512) : (lit_def_stages(sdir) - 1) in
  let work = o_work(m) in
  let _wp1 = sbuf_u64(work, lit_boot_pfx(work) - 1, sys_getpid(), o_tmp(m)) in
  let _wpz = buf_set_byte(work, _wp1, 0) in
  let _mw = sys_mkdirat(-100, work + (_wpz & 0), 448) in
  (_mw < 0 && _mw != -17) ? 1 :
  let g1 = o_dir1(m) in
  let g2 = o_dir2(m) in
  let _jg1 = join_slash(g1, work, o_tmp(m) + (lit_gen1_name(o_tmp(m)) & 0)) in
  let _jg2 = join_slash(g2, work, o_tmp(m) + (lit_gen2_name(o_tmp(m)) & 0)) in
  let ok1 = build_gen_seq(m, sdir + (_sd & 0), g1 + (_jg1 & 0)) in
  let ok2 = ok1 == 1 ? build_gen_seq(m, g1, g2 + (_jg2 & 0)) : 0 in
  let okv = ok2 == 1 ? iterate(verify_boot_step, 5, 1, m, g1, g2) :
    (0 + (write_all(2, o_out(m), lit_boot_fail(o_out(m)) - 1) & 0)) in
  let _cl = (cleanup_gen_dir(m, g2) + cleanup_gen_dir(m, g1) + sys_unlinkat(-100, work, 512)) & 0 in
  okv == 1 ? (0 + ((_cl + write_all(1, o_out(m), lit_boot_done(o_out(m)) - 1)) & 0)) : (1 + _cl);

// ---- main ----
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, rename, mkdirat, getpid, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(8388608) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = o_tmp(m) in
  argc < 2 ? sys_exit(cmd_verify_stack(m, 0)) :
  let a1 = cli_argv_ptr(1) in
  (cstr_eq(a1, t + (lit_cmd_verify_stack(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && cstr_eq(cli_argv_ptr(2), t + 64 + (lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(cmd_verify_stack(m, jm))) :
  (cstr_eq(a1, t + (lit_cmd_doctor(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && cstr_eq(cli_argv_ptr(2), t + 64 + (lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(cmd_verify_stack(m, jm))) :
  (cstr_eq(a1, t + (lit_cmd_json(t) & 0)) == 1) ?
    sys_exit(cmd_verify_stack(m, 1)) :
  (cstr_eq(a1, t + (lit_cmd_det_compile(t) & 0)) == 1) ?
    sys_exit(cmd_det_compile(m, argc)) :
  (cstr_eq(a1, t + (lit_cmd_bootstrap(t) & 0)) == 1) ?
    sys_exit(cmd_bootstrap(m, argc)) :
  (cstr_eq(a1, t + (lit_cmd_sha256(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage_sha(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_sha256(m, cli_argv_ptr(2)))) :
  (cstr_eq(a1, t + (lit_cmd_check_elf64(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage_elf(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_check_elf64(m, cli_argv_ptr(2)))) :
  (let _w = write_all(2, o_out(m), lit_usage_main(o_out(m))) in
   sys_exit(1 + (_w & 0)));
