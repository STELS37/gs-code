// tools/gs-runner/gs_effect_net_sep_gate.gs
// Pure-GS zero-libc gate for effect_net_udp_tcp_sep_e2e (ci/checks.tsv:25)
// Zero /bin/sh: spawns bootstrap/gs-seed.x86_64.elf and child ELFs via vfork/execve/wait4.

effect(mmap) fn lit_seed(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 46) + buf_set_byte(b, o + 1, 47) + buf_set_byte(b, o + 2, 98) + buf_set_byte(b, o + 3, 111) + buf_set_byte(b, o + 4, 111) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 115) + buf_set_byte(b, o + 7, 116) in
  let _w8 = buf_set_byte(b, o + 8, 114) + buf_set_byte(b, o + 9, 97) + buf_set_byte(b, o + 10, 112) + buf_set_byte(b, o + 11, 47) + buf_set_byte(b, o + 12, 103) + buf_set_byte(b, o + 13, 115) + buf_set_byte(b, o + 14, 45) + buf_set_byte(b, o + 15, 115) in
  let _w16 = buf_set_byte(b, o + 16, 101) + buf_set_byte(b, o + 17, 101) + buf_set_byte(b, o + 18, 100) + buf_set_byte(b, o + 19, 46) + buf_set_byte(b, o + 20, 120) + buf_set_byte(b, o + 21, 56) + buf_set_byte(b, o + 22, 54) + buf_set_byte(b, o + 23, 95) in
  let _w24 = buf_set_byte(b, o + 24, 54) + buf_set_byte(b, o + 25, 52) + buf_set_byte(b, o + 26, 46) + buf_set_byte(b, o + 27, 101) + buf_set_byte(b, o + 28, 108) + buf_set_byte(b, o + 29, 102) + buf_set_byte(b, o + 30, 0) in
  (_w0 + _w8 + _w16 + _w24) & 0;

effect(mmap) fn lit_det(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 100) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 116) + buf_set_byte(b, o + 5, 45) + buf_set_byte(b, o + 6, 99) + buf_set_byte(b, o + 7, 111) in
  let _w8 = buf_set_byte(b, o + 8, 109) + buf_set_byte(b, o + 9, 112) + buf_set_byte(b, o + 10, 105) + buf_set_byte(b, o + 11, 108) + buf_set_byte(b, o + 12, 101) + buf_set_byte(b, o + 13, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_bundle(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 98) + buf_set_byte(b, o + 3, 117) + buf_set_byte(b, o + 4, 110) + buf_set_byte(b, o + 5, 100) + buf_set_byte(b, o + 6, 108) + buf_set_byte(b, o + 7, 101) in
  let _w8 = buf_set_byte(b, o + 8, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_bpath(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 116) + buf_set_byte(b, o + 1, 101) + buf_set_byte(b, o + 2, 115) + buf_set_byte(b, o + 3, 116) + buf_set_byte(b, o + 4, 115) + buf_set_byte(b, o + 5, 47) + buf_set_byte(b, o + 6, 116) + buf_set_byte(b, o + 7, 101) in
  let _w8 = buf_set_byte(b, o + 8, 115) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 115) + buf_set_byte(b, o + 11, 45) + buf_set_byte(b, o + 12, 97) + buf_set_byte(b, o + 13, 114) + buf_set_byte(b, o + 14, 99) + buf_set_byte(b, o + 15, 104) in
  let _w16 = buf_set_byte(b, o + 16, 105) + buf_set_byte(b, o + 17, 118) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 46) + buf_set_byte(b, o + 20, 103) + buf_set_byte(b, o + 21, 115) + buf_set_byte(b, o + 22, 98) + buf_set_byte(b, o + 23, 117) in
  let _w24 = buf_set_byte(b, o + 24, 110) + buf_set_byte(b, o + 25, 100) + buf_set_byte(b, o + 26, 108) + buf_set_byte(b, o + 27, 101) + buf_set_byte(b, o + 28, 0) in
  (_w0 + _w8 + _w16 + _w24) & 0;

effect(mmap) fn lit_all7_src(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 116) + buf_set_byte(b, o + 1, 101) + buf_set_byte(b, o + 2, 115) + buf_set_byte(b, o + 3, 116) + buf_set_byte(b, o + 4, 115) + buf_set_byte(b, o + 5, 47) + buf_set_byte(b, o + 6, 115) + buf_set_byte(b, o + 7, 116) in
  let _w8 = buf_set_byte(b, o + 8, 100) + buf_set_byte(b, o + 9, 47) + buf_set_byte(b, o + 10, 101) + buf_set_byte(b, o + 11, 102) + buf_set_byte(b, o + 12, 102) + buf_set_byte(b, o + 13, 101) + buf_set_byte(b, o + 14, 99) + buf_set_byte(b, o + 15, 116) in
  let _w16 = buf_set_byte(b, o + 16, 95) + buf_set_byte(b, o + 17, 97) + buf_set_byte(b, o + 18, 108) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 55) + buf_set_byte(b, o + 21, 95) + buf_set_byte(b, o + 22, 108) + buf_set_byte(b, o + 23, 97) in
  let _w24 = buf_set_byte(b, o + 24, 116) + buf_set_byte(b, o + 25, 116) + buf_set_byte(b, o + 26, 105) + buf_set_byte(b, o + 27, 99) + buf_set_byte(b, o + 28, 101) + buf_set_byte(b, o + 29, 115) + buf_set_byte(b, o + 30, 95) + buf_set_byte(b, o + 31, 101) in
  let _w32 = buf_set_byte(b, o + 32, 50) + buf_set_byte(b, o + 33, 101) + buf_set_byte(b, o + 34, 46) + buf_set_byte(b, o + 35, 103) + buf_set_byte(b, o + 36, 115) + buf_set_byte(b, o + 37, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32) & 0;

effect(mmap) fn lit_cli(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 99) + buf_set_byte(b, o + 3, 108) + buf_set_byte(b, o + 4, 105) + buf_set_byte(b, o + 5, 0) in
  (_w0) & 0;

effect(mmap) fn lit_iso(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 105) + buf_set_byte(b, o + 3, 115) + buf_set_byte(b, o + 4, 111) + buf_set_byte(b, o + 5, 108) + buf_set_byte(b, o + 6, 97) + buf_set_byte(b, o + 7, 116) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_reg(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 114) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 103) + buf_set_byte(b, o + 5, 105) + buf_set_byte(b, o + 6, 111) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 115) + buf_set_byte(b, o + 9, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_sca(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 115) + buf_set_byte(b, o + 3, 99) + buf_set_byte(b, o + 4, 97) + buf_set_byte(b, o + 5, 108) + buf_set_byte(b, o + 6, 97) + buf_set_byte(b, o + 7, 114) in
  let _w8 = buf_set_byte(b, o + 8, 115) + buf_set_byte(b, o + 9, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_zero(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 48) + buf_set_byte(b, o + 1, 0) in
  (_w0) & 0;

effect(mmap) fn lit_devnull(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 100) + buf_set_byte(b, o + 2, 101) + buf_set_byte(b, o + 3, 118) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 110) + buf_set_byte(b, o + 6, 117) + buf_set_byte(b, o + 7, 108) in
  let _w8 = buf_set_byte(b, o + 8, 108) + buf_set_byte(b, o + 9, 0) in
  (_w0 + _w8) & 0;

effect(mmap) fn lit_p_uok_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 117) + buf_set_byte(b, o + 15, 111) in
  let _w16 = buf_set_byte(b, o + 16, 107) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 103) + buf_set_byte(b, o + 19, 115) + buf_set_byte(b, o + 20, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_uok_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 117) + buf_set_byte(b, o + 15, 111) in
  let _w16 = buf_set_byte(b, o + 16, 107) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 102) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_udt_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 117) + buf_set_byte(b, o + 15, 100) in
  let _w16 = buf_set_byte(b, o + 16, 116) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 103) + buf_set_byte(b, o + 19, 115) + buf_set_byte(b, o + 20, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_udt_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 117) + buf_set_byte(b, o + 15, 100) in
  let _w16 = buf_set_byte(b, o + 16, 116) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 102) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_tok_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 116) + buf_set_byte(b, o + 15, 111) in
  let _w16 = buf_set_byte(b, o + 16, 107) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 103) + buf_set_byte(b, o + 19, 115) + buf_set_byte(b, o + 20, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_tok_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 116) + buf_set_byte(b, o + 15, 111) in
  let _w16 = buf_set_byte(b, o + 16, 107) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 102) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_tdu_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 116) + buf_set_byte(b, o + 15, 100) in
  let _w16 = buf_set_byte(b, o + 16, 117) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 103) + buf_set_byte(b, o + 19, 115) + buf_set_byte(b, o + 20, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_tdu_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 116) + buf_set_byte(b, o + 15, 100) in
  let _w16 = buf_set_byte(b, o + 16, 117) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 102) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_ind_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 105) + buf_set_byte(b, o + 15, 110) in
  let _w16 = buf_set_byte(b, o + 16, 100) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 103) + buf_set_byte(b, o + 19, 115) + buf_set_byte(b, o + 20, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_ind_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 105) + buf_set_byte(b, o + 15, 110) in
  let _w16 = buf_set_byte(b, o + 16, 100) + buf_set_byte(b, o + 17, 46) + buf_set_byte(b, o + 18, 101) + buf_set_byte(b, o + 19, 108) + buf_set_byte(b, o + 20, 102) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_all7_gs(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 97) + buf_set_byte(b, o + 15, 108) in
  let _w16 = buf_set_byte(b, o + 16, 108) + buf_set_byte(b, o + 17, 55) + buf_set_byte(b, o + 18, 46) + buf_set_byte(b, o + 19, 103) + buf_set_byte(b, o + 20, 115) + buf_set_byte(b, o + 21, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_p_all7_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 116) + buf_set_byte(b, o + 2, 109) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 46) + buf_set_byte(b, o + 6, 103) + buf_set_byte(b, o + 7, 115) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 101) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 101) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 95) + buf_set_byte(b, o + 14, 97) + buf_set_byte(b, o + 15, 108) in
  let _w16 = buf_set_byte(b, o + 16, 108) + buf_set_byte(b, o + 17, 55) + buf_set_byte(b, o + 18, 46) + buf_set_byte(b, o + 19, 101) + buf_set_byte(b, o + 20, 108) + buf_set_byte(b, o + 21, 102) + buf_set_byte(b, o + 22, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn lit_s_uok(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 101) + buf_set_byte(b, o + 1, 102) + buf_set_byte(b, o + 2, 102) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 99) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 40) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 117) + buf_set_byte(b, o + 12, 100) + buf_set_byte(b, o + 13, 112) + buf_set_byte(b, o + 14, 41) + buf_set_byte(b, o + 15, 10) in
  let _w16 = buf_set_byte(b, o + 16, 102) + buf_set_byte(b, o + 17, 110) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 109) + buf_set_byte(b, o + 20, 97) + buf_set_byte(b, o + 21, 105) + buf_set_byte(b, o + 22, 110) + buf_set_byte(b, o + 23, 40) in
  let _w24 = buf_set_byte(b, o + 24, 41) + buf_set_byte(b, o + 25, 32) + buf_set_byte(b, o + 26, 45) + buf_set_byte(b, o + 27, 62) + buf_set_byte(b, o + 28, 32) + buf_set_byte(b, o + 29, 105) + buf_set_byte(b, o + 30, 110) + buf_set_byte(b, o + 31, 116) in
  let _w32 = buf_set_byte(b, o + 32, 32) + buf_set_byte(b, o + 33, 61) + buf_set_byte(b, o + 34, 32) + buf_set_byte(b, o + 35, 108) + buf_set_byte(b, o + 36, 101) + buf_set_byte(b, o + 37, 116) + buf_set_byte(b, o + 38, 32) + buf_set_byte(b, o + 39, 102) in
  let _w40 = buf_set_byte(b, o + 40, 100) + buf_set_byte(b, o + 41, 32) + buf_set_byte(b, o + 42, 61) + buf_set_byte(b, o + 43, 32) + buf_set_byte(b, o + 44, 115) + buf_set_byte(b, o + 45, 121) + buf_set_byte(b, o + 46, 115) + buf_set_byte(b, o + 47, 95) in
  let _w48 = buf_set_byte(b, o + 48, 115) + buf_set_byte(b, o + 49, 111) + buf_set_byte(b, o + 50, 99) + buf_set_byte(b, o + 51, 107) + buf_set_byte(b, o + 52, 101) + buf_set_byte(b, o + 53, 116) + buf_set_byte(b, o + 54, 40) + buf_set_byte(b, o + 55, 50) in
  let _w56 = buf_set_byte(b, o + 56, 44) + buf_set_byte(b, o + 57, 32) + buf_set_byte(b, o + 58, 50) + buf_set_byte(b, o + 59, 44) + buf_set_byte(b, o + 60, 32) + buf_set_byte(b, o + 61, 48) + buf_set_byte(b, o + 62, 41) + buf_set_byte(b, o + 63, 32) in
  let _w64 = buf_set_byte(b, o + 64, 105) + buf_set_byte(b, o + 65, 110) + buf_set_byte(b, o + 66, 32) + buf_set_byte(b, o + 67, 40) + buf_set_byte(b, o + 68, 102) + buf_set_byte(b, o + 69, 100) + buf_set_byte(b, o + 70, 32) + buf_set_byte(b, o + 71, 60) in
  let _w72 = buf_set_byte(b, o + 72, 32) + buf_set_byte(b, o + 73, 48) + buf_set_byte(b, o + 74, 32) + buf_set_byte(b, o + 75, 63) + buf_set_byte(b, o + 76, 32) + buf_set_byte(b, o + 77, 49) + buf_set_byte(b, o + 78, 49) + buf_set_byte(b, o + 79, 32) in
  let _w80 = buf_set_byte(b, o + 80, 58) + buf_set_byte(b, o + 81, 32) + buf_set_byte(b, o + 82, 52) + buf_set_byte(b, o + 83, 50) + buf_set_byte(b, o + 84, 41) + buf_set_byte(b, o + 85, 59) + buf_set_byte(b, o + 86, 10) + buf_set_byte(b, o + 87, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80) & 0;

effect(mmap) fn lit_s_udt(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 101) + buf_set_byte(b, o + 1, 102) + buf_set_byte(b, o + 2, 102) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 99) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 40) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 117) + buf_set_byte(b, o + 12, 100) + buf_set_byte(b, o + 13, 112) + buf_set_byte(b, o + 14, 41) + buf_set_byte(b, o + 15, 10) in
  let _w16 = buf_set_byte(b, o + 16, 102) + buf_set_byte(b, o + 17, 110) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 109) + buf_set_byte(b, o + 20, 97) + buf_set_byte(b, o + 21, 105) + buf_set_byte(b, o + 22, 110) + buf_set_byte(b, o + 23, 40) in
  let _w24 = buf_set_byte(b, o + 24, 41) + buf_set_byte(b, o + 25, 32) + buf_set_byte(b, o + 26, 45) + buf_set_byte(b, o + 27, 62) + buf_set_byte(b, o + 28, 32) + buf_set_byte(b, o + 29, 105) + buf_set_byte(b, o + 30, 110) + buf_set_byte(b, o + 31, 116) in
  let _w32 = buf_set_byte(b, o + 32, 32) + buf_set_byte(b, o + 33, 61) + buf_set_byte(b, o + 34, 32) + buf_set_byte(b, o + 35, 108) + buf_set_byte(b, o + 36, 101) + buf_set_byte(b, o + 37, 116) + buf_set_byte(b, o + 38, 32) + buf_set_byte(b, o + 39, 102) in
  let _w40 = buf_set_byte(b, o + 40, 100) + buf_set_byte(b, o + 41, 32) + buf_set_byte(b, o + 42, 61) + buf_set_byte(b, o + 43, 32) + buf_set_byte(b, o + 44, 115) + buf_set_byte(b, o + 45, 121) + buf_set_byte(b, o + 46, 115) + buf_set_byte(b, o + 47, 95) in
  let _w48 = buf_set_byte(b, o + 48, 115) + buf_set_byte(b, o + 49, 111) + buf_set_byte(b, o + 50, 99) + buf_set_byte(b, o + 51, 107) + buf_set_byte(b, o + 52, 101) + buf_set_byte(b, o + 53, 116) + buf_set_byte(b, o + 54, 40) + buf_set_byte(b, o + 55, 50) in
  let _w56 = buf_set_byte(b, o + 56, 44) + buf_set_byte(b, o + 57, 32) + buf_set_byte(b, o + 58, 49) + buf_set_byte(b, o + 59, 44) + buf_set_byte(b, o + 60, 32) + buf_set_byte(b, o + 61, 48) + buf_set_byte(b, o + 62, 41) + buf_set_byte(b, o + 63, 32) in
  let _w64 = buf_set_byte(b, o + 64, 105) + buf_set_byte(b, o + 65, 110) + buf_set_byte(b, o + 66, 32) + buf_set_byte(b, o + 67, 40) + buf_set_byte(b, o + 68, 102) + buf_set_byte(b, o + 69, 100) + buf_set_byte(b, o + 70, 32) + buf_set_byte(b, o + 71, 60) in
  let _w72 = buf_set_byte(b, o + 72, 32) + buf_set_byte(b, o + 73, 48) + buf_set_byte(b, o + 74, 32) + buf_set_byte(b, o + 75, 63) + buf_set_byte(b, o + 76, 32) + buf_set_byte(b, o + 77, 49) + buf_set_byte(b, o + 78, 49) + buf_set_byte(b, o + 79, 32) in
  let _w80 = buf_set_byte(b, o + 80, 58) + buf_set_byte(b, o + 81, 32) + buf_set_byte(b, o + 82, 52) + buf_set_byte(b, o + 83, 50) + buf_set_byte(b, o + 84, 41) + buf_set_byte(b, o + 85, 59) + buf_set_byte(b, o + 86, 10) + buf_set_byte(b, o + 87, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80) & 0;

effect(mmap) fn lit_s_tok(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 101) + buf_set_byte(b, o + 1, 102) + buf_set_byte(b, o + 2, 102) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 99) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 40) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 116) + buf_set_byte(b, o + 12, 99) + buf_set_byte(b, o + 13, 112) + buf_set_byte(b, o + 14, 41) + buf_set_byte(b, o + 15, 10) in
  let _w16 = buf_set_byte(b, o + 16, 102) + buf_set_byte(b, o + 17, 110) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 109) + buf_set_byte(b, o + 20, 97) + buf_set_byte(b, o + 21, 105) + buf_set_byte(b, o + 22, 110) + buf_set_byte(b, o + 23, 40) in
  let _w24 = buf_set_byte(b, o + 24, 41) + buf_set_byte(b, o + 25, 32) + buf_set_byte(b, o + 26, 45) + buf_set_byte(b, o + 27, 62) + buf_set_byte(b, o + 28, 32) + buf_set_byte(b, o + 29, 105) + buf_set_byte(b, o + 30, 110) + buf_set_byte(b, o + 31, 116) in
  let _w32 = buf_set_byte(b, o + 32, 32) + buf_set_byte(b, o + 33, 61) + buf_set_byte(b, o + 34, 32) + buf_set_byte(b, o + 35, 108) + buf_set_byte(b, o + 36, 101) + buf_set_byte(b, o + 37, 116) + buf_set_byte(b, o + 38, 32) + buf_set_byte(b, o + 39, 102) in
  let _w40 = buf_set_byte(b, o + 40, 100) + buf_set_byte(b, o + 41, 32) + buf_set_byte(b, o + 42, 61) + buf_set_byte(b, o + 43, 32) + buf_set_byte(b, o + 44, 115) + buf_set_byte(b, o + 45, 121) + buf_set_byte(b, o + 46, 115) + buf_set_byte(b, o + 47, 95) in
  let _w48 = buf_set_byte(b, o + 48, 115) + buf_set_byte(b, o + 49, 111) + buf_set_byte(b, o + 50, 99) + buf_set_byte(b, o + 51, 107) + buf_set_byte(b, o + 52, 101) + buf_set_byte(b, o + 53, 116) + buf_set_byte(b, o + 54, 40) + buf_set_byte(b, o + 55, 50) in
  let _w56 = buf_set_byte(b, o + 56, 44) + buf_set_byte(b, o + 57, 32) + buf_set_byte(b, o + 58, 49) + buf_set_byte(b, o + 59, 44) + buf_set_byte(b, o + 60, 32) + buf_set_byte(b, o + 61, 48) + buf_set_byte(b, o + 62, 41) + buf_set_byte(b, o + 63, 32) in
  let _w64 = buf_set_byte(b, o + 64, 105) + buf_set_byte(b, o + 65, 110) + buf_set_byte(b, o + 66, 32) + buf_set_byte(b, o + 67, 40) + buf_set_byte(b, o + 68, 102) + buf_set_byte(b, o + 69, 100) + buf_set_byte(b, o + 70, 32) + buf_set_byte(b, o + 71, 60) in
  let _w72 = buf_set_byte(b, o + 72, 32) + buf_set_byte(b, o + 73, 48) + buf_set_byte(b, o + 74, 32) + buf_set_byte(b, o + 75, 63) + buf_set_byte(b, o + 76, 32) + buf_set_byte(b, o + 77, 49) + buf_set_byte(b, o + 78, 49) + buf_set_byte(b, o + 79, 32) in
  let _w80 = buf_set_byte(b, o + 80, 58) + buf_set_byte(b, o + 81, 32) + buf_set_byte(b, o + 82, 52) + buf_set_byte(b, o + 83, 50) + buf_set_byte(b, o + 84, 41) + buf_set_byte(b, o + 85, 59) + buf_set_byte(b, o + 86, 10) + buf_set_byte(b, o + 87, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80) & 0;

effect(mmap) fn lit_s_tdu(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 101) + buf_set_byte(b, o + 1, 102) + buf_set_byte(b, o + 2, 102) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 99) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 40) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 116) + buf_set_byte(b, o + 12, 99) + buf_set_byte(b, o + 13, 112) + buf_set_byte(b, o + 14, 41) + buf_set_byte(b, o + 15, 10) in
  let _w16 = buf_set_byte(b, o + 16, 102) + buf_set_byte(b, o + 17, 110) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 109) + buf_set_byte(b, o + 20, 97) + buf_set_byte(b, o + 21, 105) + buf_set_byte(b, o + 22, 110) + buf_set_byte(b, o + 23, 40) in
  let _w24 = buf_set_byte(b, o + 24, 41) + buf_set_byte(b, o + 25, 32) + buf_set_byte(b, o + 26, 45) + buf_set_byte(b, o + 27, 62) + buf_set_byte(b, o + 28, 32) + buf_set_byte(b, o + 29, 105) + buf_set_byte(b, o + 30, 110) + buf_set_byte(b, o + 31, 116) in
  let _w32 = buf_set_byte(b, o + 32, 32) + buf_set_byte(b, o + 33, 61) + buf_set_byte(b, o + 34, 32) + buf_set_byte(b, o + 35, 108) + buf_set_byte(b, o + 36, 101) + buf_set_byte(b, o + 37, 116) + buf_set_byte(b, o + 38, 32) + buf_set_byte(b, o + 39, 102) in
  let _w40 = buf_set_byte(b, o + 40, 100) + buf_set_byte(b, o + 41, 32) + buf_set_byte(b, o + 42, 61) + buf_set_byte(b, o + 43, 32) + buf_set_byte(b, o + 44, 115) + buf_set_byte(b, o + 45, 121) + buf_set_byte(b, o + 46, 115) + buf_set_byte(b, o + 47, 95) in
  let _w48 = buf_set_byte(b, o + 48, 115) + buf_set_byte(b, o + 49, 111) + buf_set_byte(b, o + 50, 99) + buf_set_byte(b, o + 51, 107) + buf_set_byte(b, o + 52, 101) + buf_set_byte(b, o + 53, 116) + buf_set_byte(b, o + 54, 40) + buf_set_byte(b, o + 55, 50) in
  let _w56 = buf_set_byte(b, o + 56, 44) + buf_set_byte(b, o + 57, 32) + buf_set_byte(b, o + 58, 50) + buf_set_byte(b, o + 59, 44) + buf_set_byte(b, o + 60, 32) + buf_set_byte(b, o + 61, 48) + buf_set_byte(b, o + 62, 41) + buf_set_byte(b, o + 63, 32) in
  let _w64 = buf_set_byte(b, o + 64, 105) + buf_set_byte(b, o + 65, 110) + buf_set_byte(b, o + 66, 32) + buf_set_byte(b, o + 67, 40) + buf_set_byte(b, o + 68, 102) + buf_set_byte(b, o + 69, 100) + buf_set_byte(b, o + 70, 32) + buf_set_byte(b, o + 71, 60) in
  let _w72 = buf_set_byte(b, o + 72, 32) + buf_set_byte(b, o + 73, 48) + buf_set_byte(b, o + 74, 32) + buf_set_byte(b, o + 75, 63) + buf_set_byte(b, o + 76, 32) + buf_set_byte(b, o + 77, 49) + buf_set_byte(b, o + 78, 49) + buf_set_byte(b, o + 79, 32) in
  let _w80 = buf_set_byte(b, o + 80, 58) + buf_set_byte(b, o + 81, 32) + buf_set_byte(b, o + 82, 52) + buf_set_byte(b, o + 83, 50) + buf_set_byte(b, o + 84, 41) + buf_set_byte(b, o + 85, 59) + buf_set_byte(b, o + 86, 10) + buf_set_byte(b, o + 87, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80) & 0;

effect(mmap) fn lit_s_ind(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 101) + buf_set_byte(b, o + 1, 102) + buf_set_byte(b, o + 2, 102) + buf_set_byte(b, o + 3, 101) + buf_set_byte(b, o + 4, 99) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 40) + buf_set_byte(b, o + 7, 110) in
  let _w8 = buf_set_byte(b, o + 8, 101) + buf_set_byte(b, o + 9, 116) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 117) + buf_set_byte(b, o + 12, 100) + buf_set_byte(b, o + 13, 112) + buf_set_byte(b, o + 14, 41) + buf_set_byte(b, o + 15, 10) in
  let _w16 = buf_set_byte(b, o + 16, 102) + buf_set_byte(b, o + 17, 110) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 104) + buf_set_byte(b, o + 20, 49) + buf_set_byte(b, o + 21, 40) + buf_set_byte(b, o + 22, 41) + buf_set_byte(b, o + 23, 32) in
  let _w24 = buf_set_byte(b, o + 24, 45) + buf_set_byte(b, o + 25, 62) + buf_set_byte(b, o + 26, 32) + buf_set_byte(b, o + 27, 105) + buf_set_byte(b, o + 28, 110) + buf_set_byte(b, o + 29, 116) + buf_set_byte(b, o + 30, 32) + buf_set_byte(b, o + 31, 61) in
  let _w32 = buf_set_byte(b, o + 32, 32) + buf_set_byte(b, o + 33, 49) + buf_set_byte(b, o + 34, 59) + buf_set_byte(b, o + 35, 10) + buf_set_byte(b, o + 36, 101) + buf_set_byte(b, o + 37, 102) + buf_set_byte(b, o + 38, 102) + buf_set_byte(b, o + 39, 101) in
  let _w40 = buf_set_byte(b, o + 40, 99) + buf_set_byte(b, o + 41, 116) + buf_set_byte(b, o + 42, 40) + buf_set_byte(b, o + 43, 112) + buf_set_byte(b, o + 44, 117) + buf_set_byte(b, o + 45, 114) + buf_set_byte(b, o + 46, 101) + buf_set_byte(b, o + 47, 41) in
  let _w48 = buf_set_byte(b, o + 48, 10) + buf_set_byte(b, o + 49, 102) + buf_set_byte(b, o + 50, 110) + buf_set_byte(b, o + 51, 32) + buf_set_byte(b, o + 52, 109) + buf_set_byte(b, o + 53, 97) + buf_set_byte(b, o + 54, 105) + buf_set_byte(b, o + 55, 110) in
  let _w56 = buf_set_byte(b, o + 56, 40) + buf_set_byte(b, o + 57, 41) + buf_set_byte(b, o + 58, 32) + buf_set_byte(b, o + 59, 45) + buf_set_byte(b, o + 60, 62) + buf_set_byte(b, o + 61, 32) + buf_set_byte(b, o + 62, 105) + buf_set_byte(b, o + 63, 110) in
  let _w64 = buf_set_byte(b, o + 64, 116) + buf_set_byte(b, o + 65, 32) + buf_set_byte(b, o + 66, 61) + buf_set_byte(b, o + 67, 32) + buf_set_byte(b, o + 68, 108) + buf_set_byte(b, o + 69, 101) + buf_set_byte(b, o + 70, 116) + buf_set_byte(b, o + 71, 32) in
  let _w72 = buf_set_byte(b, o + 72, 102) + buf_set_byte(b, o + 73, 100) + buf_set_byte(b, o + 74, 32) + buf_set_byte(b, o + 75, 61) + buf_set_byte(b, o + 76, 32) + buf_set_byte(b, o + 77, 115) + buf_set_byte(b, o + 78, 121) + buf_set_byte(b, o + 79, 115) in
  let _w80 = buf_set_byte(b, o + 80, 95) + buf_set_byte(b, o + 81, 115) + buf_set_byte(b, o + 82, 111) + buf_set_byte(b, o + 83, 99) + buf_set_byte(b, o + 84, 107) + buf_set_byte(b, o + 85, 101) + buf_set_byte(b, o + 86, 116) + buf_set_byte(b, o + 87, 40) in
  let _w88 = buf_set_byte(b, o + 88, 50) + buf_set_byte(b, o + 89, 44) + buf_set_byte(b, o + 90, 32) + buf_set_byte(b, o + 91, 50) + buf_set_byte(b, o + 92, 44) + buf_set_byte(b, o + 93, 32) + buf_set_byte(b, o + 94, 48) + buf_set_byte(b, o + 95, 41) in
  let _w96 = buf_set_byte(b, o + 96, 32) + buf_set_byte(b, o + 97, 105) + buf_set_byte(b, o + 98, 110) + buf_set_byte(b, o + 99, 32) + buf_set_byte(b, o + 100, 40) + buf_set_byte(b, o + 101, 102) + buf_set_byte(b, o + 102, 100) + buf_set_byte(b, o + 103, 32) in
  let _w104 = buf_set_byte(b, o + 104, 60) + buf_set_byte(b, o + 105, 32) + buf_set_byte(b, o + 106, 48) + buf_set_byte(b, o + 107, 32) + buf_set_byte(b, o + 108, 63) + buf_set_byte(b, o + 109, 32) + buf_set_byte(b, o + 110, 49) + buf_set_byte(b, o + 111, 49) in
  let _w112 = buf_set_byte(b, o + 112, 32) + buf_set_byte(b, o + 113, 58) + buf_set_byte(b, o + 114, 32) + buf_set_byte(b, o + 115, 52) + buf_set_byte(b, o + 116, 50) + buf_set_byte(b, o + 117, 41) + buf_set_byte(b, o + 118, 59) + buf_set_byte(b, o + 119, 10) in
  let _w120 = buf_set_byte(b, o + 120, 0) in
  (_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80 + _w88 + _w96 + _w104 + _w112 + _w120) & 0;

effect(mmap) fn lit_pass(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 69) + buf_set_byte(b, o + 1, 70) + buf_set_byte(b, o + 2, 70) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 67) + buf_set_byte(b, o + 5, 84) + buf_set_byte(b, o + 6, 95) + buf_set_byte(b, o + 7, 78) in
  let _w8 = buf_set_byte(b, o + 8, 69) + buf_set_byte(b, o + 9, 84) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 83) + buf_set_byte(b, o + 12, 69) + buf_set_byte(b, o + 13, 80) + buf_set_byte(b, o + 14, 61) + buf_set_byte(b, o + 15, 80) in
  let _w16 = buf_set_byte(b, o + 16, 65) + buf_set_byte(b, o + 17, 83) + buf_set_byte(b, o + 18, 83) + buf_set_byte(b, o + 19, 32) + buf_set_byte(b, o + 20, 54) + buf_set_byte(b, o + 21, 47) + buf_set_byte(b, o + 22, 54) + buf_set_byte(b, o + 23, 10) in
  let _w24 = buf_set_byte(b, o + 24, 0) in
  (_w0 + _w8 + _w16 + _w24) & 0;

effect(mmap) fn lit_fail(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 69) + buf_set_byte(b, o + 1, 70) + buf_set_byte(b, o + 2, 70) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 67) + buf_set_byte(b, o + 5, 84) + buf_set_byte(b, o + 6, 95) + buf_set_byte(b, o + 7, 78) in
  let _w8 = buf_set_byte(b, o + 8, 69) + buf_set_byte(b, o + 9, 84) + buf_set_byte(b, o + 10, 95) + buf_set_byte(b, o + 11, 83) + buf_set_byte(b, o + 12, 69) + buf_set_byte(b, o + 13, 80) + buf_set_byte(b, o + 14, 61) + buf_set_byte(b, o + 15, 70) in
  let _w16 = buf_set_byte(b, o + 16, 65) + buf_set_byte(b, o + 17, 73) + buf_set_byte(b, o + 18, 76) + buf_set_byte(b, o + 19, 32) + buf_set_byte(b, o + 20, 109) + buf_set_byte(b, o + 21, 61) + buf_set_byte(b, o + 22, 0) in
  (_w0 + _w8 + _w16) & 0;

effect(mmap) fn wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
effect(mmap) fn rd32(b:int, o:int) -> int =
  buf_byte(b, o) + (buf_byte(b, o + 1) << 8) + (buf_byte(b, o + 2) << 16) + (buf_byte(b, o + 3) << 24);

effect(fs_rw, mmap) fn write_file(path:int, data:int, n:int) -> int =
  let fd = sys_openat(-100, path, 577, 420) in
  fd < 0 ? -1 :
  let _w = sys_write(fd, data, n) in
  let _c = sys_close(fd) in
  (_w == n ? 0 : -1) + (_c & 0);

effect(fs_ro, fs_rw, proc, mmap) fn spawn_wait(prog:int, argv:int, envp:int, devnull:int, st:int) -> int =
  let _z = wr64(st, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? 255 :
  pid == 0 ? (
    let dn = sys_openat(-100, devnull, 2, 0) in
    let _d1 = dn >= 0 ? sys_dup2(dn, 1) : 0 in
    let _d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
    let _dc = dn >= 3 ? sys_close(dn) : 0 in
    let _ex = sys_execve(prog, argv, envp) in
    127 + ((_d1 + _d2 + _dc + _ex) & 0)
  ) : (
    let _wt = sys_wait4(pid, st, 0, 0) in
    let raw = rd32(st, 0) in
    let sig = raw & 127 in
    sig != 0 ? (128 + sig) : ((raw >> 8) & 255)
  ) + (_z & 0);

effect(fs_ro, fs_rw, proc, mmap) fn det_c(m:int, src:int, out:int) -> int =
  let av = m + 8192 in
  let _a =
    wr64(av, 0, m) + wr64(av, 8, m + 2048) + wr64(av, 16, src) + wr64(av, 24, out) +
    wr64(av, 32, m + 2176) + wr64(av, 40, m + 2208) + wr64(av, 48, m + 2240) +
    wr64(av, 56, m + 2272) + wr64(av, 64, m + 2304) + wr64(av, 72, m + 2272) + wr64(av, 80, 0) in
  spawn_wait(m, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

effect(fs_ro, fs_rw, proc, mmap) fn run_c(m:int, bin:int) -> int =
  let av = m + 8192 in
  let _a = wr64(av, 0, bin) + wr64(av, 8, 0) in
  spawn_wait(bin, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

effect(fs_ro, fs_rw, proc, mmap) fn run_b(m:int, sname:int, dst:int) -> int =
  let av = m + 8192 in
  let _a = wr64(av, 0, m) + wr64(av, 8, m + 2080) + wr64(av, 16, m + 2112) + wr64(av, 24, sname) + wr64(av, 32, dst) + wr64(av, 40, 0) in
  spawn_wait(m, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

effect(fs_ro, fs_rw, proc, mmap) fn check_one(m:int, gs:int, elf:int, want:int) -> int =
  let c = det_c(m, gs, elf) in
  c != 0 ? 0 : (run_c(m, elf) == want ? 1 : 0);

effect(fs_ro, fs_rw, proc, mmap) fn check_all7(m:int) -> int =
  let b = run_b(m, m + 2336, m + 3712) in
  b != 0 ? 0 : check_one(m, m + 3712, m + 3776, 42);

effect(mmap) fn init_lits_a(m:int) -> int =
  let a = lit_seed(m, 0) + lit_det(m, 2048) + lit_bundle(m, 2080) + lit_bpath(m, 2112) + lit_all7_src(m, 2336) in
  let b = lit_cli(m, 2176) + lit_iso(m, 2208) + lit_reg(m, 2240) + lit_zero(m, 2272) + lit_sca(m, 2304) in
  (a + b + lit_devnull(m, 2432)) & 0;

effect(mmap) fn init_lits_b(m:int) -> int =
  let a = lit_p_uok_gs(m, 3072) + lit_p_uok_elf(m, 3136) + lit_p_udt_gs(m, 3200) + lit_p_udt_elf(m, 3264) in
  let b = lit_p_tok_gs(m, 3328) + lit_p_tok_elf(m, 3392) + lit_p_tdu_gs(m, 3456) + lit_p_tdu_elf(m, 3520) in
  let c = lit_p_ind_gs(m, 3584) + lit_p_ind_elf(m, 3648) + lit_p_all7_gs(m, 3712) + lit_p_all7_elf(m, 3776) in
  (a + b + c) & 0;

effect(mmap) fn init_lits_c(m:int) -> int =
  let a = lit_s_uok(m, 4096) + lit_s_udt(m, 4352) + lit_s_tok(m, 4608) + lit_s_tdu(m, 4864) in
  let b = lit_s_ind(m, 5120) + lit_pass(m, 6144) + lit_fail(m, 6208) in
  (a + b) & 0;

effect(fs_rw, mmap) fn cleanup_tmp(m:int) -> int =
  let a = sys_unlinkat(-100, m + 3072, 0) + sys_unlinkat(-100, m + 3136, 0) + sys_unlinkat(-100, m + 3200, 0) + sys_unlinkat(-100, m + 3264, 0) in
  let b = sys_unlinkat(-100, m + 3328, 0) + sys_unlinkat(-100, m + 3392, 0) + sys_unlinkat(-100, m + 3456, 0) + sys_unlinkat(-100, m + 3520, 0) in
  let c = sys_unlinkat(-100, m + 3584, 0) + sys_unlinkat(-100, m + 3648, 0) + sys_unlinkat(-100, m + 3712, 0) + sys_unlinkat(-100, m + 3776, 0) in
  (a + b + c) & 0;

effect(fs_rw, mmap)
fn emit_res(m:int, mask:int) -> int =
  let _b =
    buf_set_byte(m + 6240, 0, 48 + ((mask >> 5) & 1)) +
    buf_set_byte(m + 6240, 1, 48 + ((mask >> 4) & 1)) +
    buf_set_byte(m + 6240, 2, 48 + ((mask >> 3) & 1)) +
    buf_set_byte(m + 6240, 3, 48 + ((mask >> 2) & 1)) +
    buf_set_byte(m + 6240, 4, 48 + ((mask >> 1) & 1)) +
    buf_set_byte(m + 6240, 5, 48 + (mask & 1)) +
    buf_set_byte(m + 6240, 6, 10) in
  let _w = mask == 63 ? sys_write(1, m + 6144, 24) : (sys_write(1, m + 6208, 22) + sys_write(1, m + 6240, 7)) in
  (mask == 63 ? 0 : 1) + ((_b + _w) & 0);

effect(fs_ro, fs_rw, proc, mmap)
fn write_all_src(m:int) -> int =
  let a = write_file(m + 3072, m + 4096, 87) + write_file(m + 3200, m + 4352, 87) in
  let b = write_file(m + 3328, m + 4608, 87) + write_file(m + 3456, m + 4864, 87) in
  (a + b + write_file(m + 3584, m + 5120, 120)) & 0;

effect(fs_ro, fs_rw, proc, mmap)
fn main(argc_dummy:int) -> int =
  let m = sys_mmap_rw(65536) in
  m <= 0 ? 90 :
  let _i = init_lits_a(m) + init_lits_b(m) + init_lits_c(m) + wr64(m + 8704, 0, 0) in
  let _w = write_all_src(m + ((_i + argc_dummy) & 0)) in
  let m0 = check_one(m + (_w & 0), m + 3072, m + 3136, 42) in
  let m1 = check_one(m, m + 3200, m + 3264, 159) in
  let m2 = check_one(m, m + 3328, m + 3392, 42) in
  let m3 = check_one(m, m + 3456, m + 3520, 159) in
  let m4 = check_all7(m) in
  let m5 = det_c(m, m + 3584, m + 3648) != 0 ? 1 : 0 in
  let mask = m0 + 2 * m1 + 4 * m2 + 8 * m3 + 16 * m4 + 32 * m5 in
  let _u = cleanup_tmp(m) in
  emit_res(m + (_u & 0), mask);
