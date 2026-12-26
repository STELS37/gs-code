// tools/gs-cli/gs_multicall_router.gs
// Monolithic Zero-Libc Pure-GS Multicall CLI Router (Phase A + B)
// Direct sys_execve dispatch (zero fork, zero libc, env -i PATH="")

effect(mmap) fn mc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn mc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn mc_put64(b:int, o:int, v:int) -> int =
  let a = mc_sb(b, o, v & 255) + mc_sb(b, o + 1, (v >> 8) & 255) +
          mc_sb(b, o + 2, (v >> 16) & 255) + mc_sb(b, o + 3, (v >> 24) & 255) in
  let c = mc_sb(b, o + 4, (v >> 32) & 255) + mc_sb(b, o + 5, (v >> 40) & 255) +
          mc_sb(b, o + 6, (v >> 48) & 255) + mc_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

effect(mmap) fn mc_eq2(p:int, a:int, b:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == 0 ? 1 : 0;

effect(mmap) fn mc_eq3(p:int, a:int, b:int, c:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == 0 ? 1 : 0;

effect(mmap) fn mc_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == 0 ? 1 : 0;

effect(mmap) fn mc_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == 0 ? 1 : 0;

effect(mmap) fn mc_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == f && mc_ub(p, 6) == 0 ? 1 : 0;

effect(mmap) fn mc_eq7(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == f && mc_ub(p, 6) == g && mc_ub(p, 7) == 0 ? 1 : 0;

effect(mmap) fn mc_p_ctl(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 103) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 100) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 108) in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 0) in
  36 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

effect(mmap) fn mc_p_hook(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 112) + mc_sb(dst, 26, 114) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 111) + mc_sb(dst, 31, 109) in
  let c8 = mc_sb(dst, 32, 109) + mc_sb(dst, 33, 105) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 46) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 108) + mc_sb(dst, 38, 102) + mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

effect(mmap) fn mc_p_emit(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 111) + mc_sb(dst, 26, 51) + mc_sb(dst, 27, 50) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 98) + mc_sb(dst, 30, 97) + mc_sb(dst, 31, 99) in
  let c8 = mc_sb(dst, 32, 107) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 110) + mc_sb(dst, 35, 100) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 108) + mc_sb(dst, 39, 102) in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_link(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 99) + mc_sb(dst, 26, 104) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 107) + mc_sb(dst, 30, 95) + mc_sb(dst, 31, 99) in
  let c8 = mc_sb(dst, 32, 97) + mc_sb(dst, 33, 99) + mc_sb(dst, 34, 104) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 108) + mc_sb(dst, 39, 102) in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_atlas(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 97) + mc_sb(dst, 26, 116) + mc_sb(dst, 27, 108) in
  let c7 = mc_sb(dst, 28, 97) + mc_sb(dst, 29, 115) + mc_sb(dst, 30, 46) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 108) + mc_sb(dst, 33, 102) + mc_sb(dst, 34, 0) in
  34 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

effect(mmap) fn mc_p_seccomp(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 97) + mc_sb(dst, 26, 117) + mc_sb(dst, 27, 116) in
  let c7 = mc_sb(dst, 28, 111) + mc_sb(dst, 29, 95) + mc_sb(dst, 30, 115) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 99) + mc_sb(dst, 33, 99) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 46) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 102) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_vpn(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 118) + mc_sb(dst, 26, 112) + mc_sb(dst, 27, 110) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 52) + mc_sb(dst, 30, 52) + mc_sb(dst, 31, 95) in
  let c8 = mc_sb(dst, 32, 118) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 114) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 102) + mc_sb(dst, 37, 121) + mc_sb(dst, 38, 46) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_arena(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 98) + mc_sb(dst, 26, 108) + mc_sb(dst, 27, 105) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 100) + mc_sb(dst, 30, 95) + mc_sb(dst, 31, 97) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 110) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 95) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 97) + mc_sb(dst, 39, 116) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 46) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 108) in
  let c11 = mc_sb(dst, 44, 102) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

effect(mmap) fn mc_p_chaos(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 100) + mc_sb(dst, 25, 95) + mc_sb(dst, 26, 99) + mc_sb(dst, 27, 104) in
  let c7 = mc_sb(dst, 28, 97) + mc_sb(dst, 29, 111) + mc_sb(dst, 30, 115) + mc_sb(dst, 31, 95) in
  let c8 = mc_sb(dst, 32, 49) + mc_sb(dst, 33, 48) + mc_sb(dst, 34, 48) + mc_sb(dst, 35, 48) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 108) + mc_sb(dst, 39, 102) in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_build(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 111) + mc_sb(dst, 26, 51) + mc_sb(dst, 27, 50) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 97) + mc_sb(dst, 31, 115) in
  let c8 = mc_sb(dst, 32, 95) + mc_sb(dst, 33, 98) + mc_sb(dst, 34, 117) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 108) + mc_sb(dst, 37, 100) + mc_sb(dst, 38, 46) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_f32ir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 121) + mc_sb(dst, 27, 112) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 100) + mc_sb(dst, 30, 95) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 95) + mc_sb(dst, 34, 102) + mc_sb(dst, 35, 51) in
  let c9 = mc_sb(dst, 36, 50) + mc_sb(dst, 37, 95) + mc_sb(dst, 38, 51) + mc_sb(dst, 39, 119) in
  let c10 = mc_sb(dst, 40, 97) + mc_sb(dst, 41, 121) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

effect(mmap) fn mc_p_bridge(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 100) + mc_sb(dst, 25, 95) + mc_sb(dst, 26, 99) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 115) + mc_sb(dst, 29, 95) + mc_sb(dst, 30, 98) + mc_sb(dst, 31, 114) in
  let c8 = mc_sb(dst, 32, 105) + mc_sb(dst, 33, 100) + mc_sb(dst, 34, 103) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 108) + mc_sb(dst, 39, 102) in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_vpnlive(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 112) + mc_sb(dst, 23, 113) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 95) + mc_sb(dst, 26, 118) + mc_sb(dst, 27, 112) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 95) + mc_sb(dst, 30, 117) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 112) + mc_sb(dst, 33, 95) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 118) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 46) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_game60(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 103) + mc_sb(dst, 26, 97) + mc_sb(dst, 27, 109) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 95) + mc_sb(dst, 30, 54) + mc_sb(dst, 31, 48) in
  let c8 = mc_sb(dst, 32, 102) + mc_sb(dst, 33, 112) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 95) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 120) + mc_sb(dst, 38, 97) + mc_sb(dst, 39, 109) in
  let c10 = mc_sb(dst, 40, 46) + mc_sb(dst, 41, 101) + mc_sb(dst, 42, 108) + mc_sb(dst, 43, 102) in
  let c11 = mc_sb(dst, 44, 0) in
  44 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

effect(mmap) fn mc_p_evolve(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 118) + mc_sb(dst, 27, 111) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 117) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 110) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 105) + mc_sb(dst, 39, 110) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 46) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 108) in
  let c11 = mc_sb(dst, 44, 102) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

effect(mmap) fn mc_p_gc(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 102) + mc_sb(dst, 26, 108) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 95) + mc_sb(dst, 31, 109) in
  let c8 = mc_sb(dst, 32, 97) + mc_sb(dst, 33, 110) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 116) + mc_sb(dst, 39, 95) in
  let c10 = mc_sb(dst, 40, 103) + mc_sb(dst, 41, 99) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

effect(mmap) fn mc_p_deps(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 100) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 112) in
  let c7 = mc_sb(dst, 28, 95) + mc_sb(dst, 29, 114) + mc_sb(dst, 30, 101) + mc_sb(dst, 31, 115) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 118) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 114) + mc_sb(dst, 37, 46) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 102) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_tun(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 112) + mc_sb(dst, 23, 113) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 95) + mc_sb(dst, 26, 118) + mc_sb(dst, 27, 112) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 95) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 117) in
  let c8 = mc_sb(dst, 32, 110) + mc_sb(dst, 33, 95) + mc_sb(dst, 34, 112) + mc_sb(dst, 35, 114) in
  let c9 = mc_sb(dst, 36, 111) + mc_sb(dst, 37, 98) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 46) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 108) + mc_sb(dst, 42, 102) + mc_sb(dst, 43, 0) in
  43 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

effect(mmap) fn mc_p_lsp(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 112) in
  let c7 = mc_sb(dst, 28, 46) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 108) + mc_sb(dst, 31, 102) in
  let c8 = mc_sb(dst, 32, 0) in
  32 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

effect(mmap) fn mc_p_seed(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 98) + mc_sb(dst, 23, 111) in
  let c6 = mc_sb(dst, 24, 111) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 116) in
  let c7 = mc_sb(dst, 28, 114) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 112) + mc_sb(dst, 31, 47) in
  let c8 = mc_sb(dst, 32, 103) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 45) + mc_sb(dst, 35, 115) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 100) + mc_sb(dst, 39, 46) in
  let c10 = mc_sb(dst, 40, 120) + mc_sb(dst, 41, 56) + mc_sb(dst, 42, 54) + mc_sb(dst, 43, 95) in
  let c11 = mc_sb(dst, 44, 54) + mc_sb(dst, 45, 52) + mc_sb(dst, 46, 46) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 108) + mc_sb(dst, 49, 102) + mc_sb(dst, 50, 0) in
  50 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

effect(mmap) fn mc_doctor_msg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 71) + mc_sb(dst, 1, 83) + mc_sb(dst, 2, 95) + mc_sb(dst, 3, 77) in
  let c1 = mc_sb(dst, 4, 79) + mc_sb(dst, 5, 78) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 76) in
  let c2 = mc_sb(dst, 8, 73) + mc_sb(dst, 9, 84) + mc_sb(dst, 10, 72) + mc_sb(dst, 11, 73) in
  let c3 = mc_sb(dst, 12, 67) + mc_sb(dst, 13, 95) + mc_sb(dst, 14, 67) + mc_sb(dst, 15, 76) in
  let c4 = mc_sb(dst, 16, 73) + mc_sb(dst, 17, 32) + mc_sb(dst, 18, 118) + mc_sb(dst, 19, 50) in
  let c5 = mc_sb(dst, 20, 46) + mc_sb(dst, 21, 49) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 122) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 95) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 105) + mc_sb(dst, 30, 98) + mc_sb(dst, 31, 99) in
  let c8 = mc_sb(dst, 32, 61) + mc_sb(dst, 33, 49) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 99) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 103) + mc_sb(dst, 45, 115) + mc_sb(dst, 46, 100) + mc_sb(dst, 47, 47) in
  let c12 = mc_sb(dst, 48, 103) + mc_sb(dst, 49, 115) + mc_sb(dst, 50, 100) + mc_sb(dst, 51, 45) in
  let c13 = mc_sb(dst, 52, 105) + mc_sb(dst, 53, 112) + mc_sb(dst, 54, 99) + mc_sb(dst, 55, 46) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 111) + mc_sb(dst, 58, 99) + mc_sb(dst, 59, 107) in
  let c15 = mc_sb(dst, 60, 32) + mc_sb(dst, 61, 114) + mc_sb(dst, 62, 111) + mc_sb(dst, 63, 117) in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 101) + mc_sb(dst, 66, 115) + mc_sb(dst, 67, 61) in
  let c17 = mc_sb(dst, 68, 50) + mc_sb(dst, 69, 48) + mc_sb(dst, 70, 32) + mc_sb(dst, 71, 40) in
  let c18 = mc_sb(dst, 72, 100) + mc_sb(dst, 73, 111) + mc_sb(dst, 74, 99) + mc_sb(dst, 75, 116) in
  let c19 = mc_sb(dst, 76, 111) + mc_sb(dst, 77, 114) + mc_sb(dst, 78, 44) + mc_sb(dst, 79, 109) in
  let c20 = mc_sb(dst, 80, 99) + mc_sb(dst, 81, 112) + mc_sb(dst, 82, 44) + mc_sb(dst, 83, 99) in
  let c21 = mc_sb(dst, 84, 116) + mc_sb(dst, 85, 108) + mc_sb(dst, 86, 44) + mc_sb(dst, 87, 104) in
  let c22 = mc_sb(dst, 88, 111) + mc_sb(dst, 89, 111) + mc_sb(dst, 90, 107) + mc_sb(dst, 91, 44) in
  let c23 = mc_sb(dst, 92, 101) + mc_sb(dst, 93, 109) + mc_sb(dst, 94, 105) + mc_sb(dst, 95, 116) in
  let c24 = mc_sb(dst, 96, 44) + mc_sb(dst, 97, 108) + mc_sb(dst, 98, 105) + mc_sb(dst, 99, 110) in
  let c25 = mc_sb(dst, 100, 107) + mc_sb(dst, 101, 44) + mc_sb(dst, 102, 97) + mc_sb(dst, 103, 116) in
  let c26 = mc_sb(dst, 104, 108) + mc_sb(dst, 105, 97) + mc_sb(dst, 106, 115) + mc_sb(dst, 107, 44) in
  let c27 = mc_sb(dst, 108, 115) + mc_sb(dst, 109, 101) + mc_sb(dst, 110, 99) + mc_sb(dst, 111, 99) in
  let c28 = mc_sb(dst, 112, 111) + mc_sb(dst, 113, 109) + mc_sb(dst, 114, 112) + mc_sb(dst, 115, 44) in
  let c29 = mc_sb(dst, 116, 118) + mc_sb(dst, 117, 112) + mc_sb(dst, 118, 110) + mc_sb(dst, 119, 44) in
  let c30 = mc_sb(dst, 120, 97) + mc_sb(dst, 121, 114) + mc_sb(dst, 122, 101) + mc_sb(dst, 123, 110) in
  let c31 = mc_sb(dst, 124, 97) + mc_sb(dst, 125, 44) + mc_sb(dst, 126, 99) + mc_sb(dst, 127, 104) in
  let c32 = mc_sb(dst, 128, 97) + mc_sb(dst, 129, 111) + mc_sb(dst, 130, 115) + mc_sb(dst, 131, 44) in
  let c33 = mc_sb(dst, 132, 98) + mc_sb(dst, 133, 117) + mc_sb(dst, 134, 105) + mc_sb(dst, 135, 108) in
  let c34 = mc_sb(dst, 136, 100) + mc_sb(dst, 137, 44) + mc_sb(dst, 138, 102) + mc_sb(dst, 139, 51) in
  let c35 = mc_sb(dst, 140, 50) + mc_sb(dst, 141, 105) + mc_sb(dst, 142, 114) + mc_sb(dst, 143, 44) in
  let c36 = mc_sb(dst, 144, 98) + mc_sb(dst, 145, 114) + mc_sb(dst, 146, 105) + mc_sb(dst, 147, 100) in
  let c37 = mc_sb(dst, 148, 103) + mc_sb(dst, 149, 101) + mc_sb(dst, 150, 44) + mc_sb(dst, 151, 118) in
  let c38 = mc_sb(dst, 152, 112) + mc_sb(dst, 153, 110) + mc_sb(dst, 154, 108) + mc_sb(dst, 155, 105) in
  let c39 = mc_sb(dst, 156, 118) + mc_sb(dst, 157, 101) + mc_sb(dst, 158, 44) + mc_sb(dst, 159, 103) in
  let c40 = mc_sb(dst, 160, 97) + mc_sb(dst, 161, 109) + mc_sb(dst, 162, 101) + mc_sb(dst, 163, 54) in
  let c41 = mc_sb(dst, 164, 48) + mc_sb(dst, 165, 44) + mc_sb(dst, 166, 101) + mc_sb(dst, 167, 118) in
  let c42 = mc_sb(dst, 168, 111) + mc_sb(dst, 169, 108) + mc_sb(dst, 170, 118) + mc_sb(dst, 171, 101) in
  let c43 = mc_sb(dst, 172, 44) + mc_sb(dst, 173, 103) + mc_sb(dst, 174, 99) + mc_sb(dst, 175, 44) in
  let c44 = mc_sb(dst, 176, 100) + mc_sb(dst, 177, 101) + mc_sb(dst, 178, 112) + mc_sb(dst, 179, 115) in
  let c45 = mc_sb(dst, 180, 44) + mc_sb(dst, 181, 116) + mc_sb(dst, 182, 117) + mc_sb(dst, 183, 110) in
  let c46 = mc_sb(dst, 184, 44) + mc_sb(dst, 185, 108) + mc_sb(dst, 186, 115) + mc_sb(dst, 187, 112) in
  let c47 = mc_sb(dst, 188, 41) + mc_sb(dst, 189, 10) in
  190 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28 + c29 + c30 + c31 + c32 + c33 + c34 + c35 + c36 + c37 + c38 + c39 + c40 + c41 + c42 + c43 + c44 + c45 + c46 + c47) & 0);

effect(mmap) fn mc_eq13(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int, l:int, m:int) -> int =
  (buf_byte(p, 0) & 255) == a && (buf_byte(p, 1) & 255) == b && (buf_byte(p, 2) & 255) == c &&
  (buf_byte(p, 3) & 255) == d && (buf_byte(p, 4) & 255) == e && (buf_byte(p, 5) & 255) == f &&
  (buf_byte(p, 6) & 255) == g && (buf_byte(p, 7) & 255) == h && (buf_byte(p, 8) & 255) == i &&
  (buf_byte(p, 9) & 255) == j && (buf_byte(p, 10) & 255) == k && (buf_byte(p, 11) & 255) == l &&
  (buf_byte(p, 12) & 255) == m && (buf_byte(p, 13) & 255) == 0 ? 1 : 0;

effect(mmap) fn mc_routes_msg(dst:int) -> int =
  let r0 = mc_sb(dst, 0, 49) + mc_sb(dst, 1, 32) + mc_sb(dst, 2, 100) + mc_sb(dst, 3, 111) in
  let r1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 116) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 114) in
  let r2 = mc_sb(dst, 8, 10) + mc_sb(dst, 9, 50) + mc_sb(dst, 10, 32) + mc_sb(dst, 11, 109) in
  let r3 = mc_sb(dst, 12, 99) + mc_sb(dst, 13, 112) + mc_sb(dst, 14, 47) + mc_sb(dst, 15, 99) in
  let r4 = mc_sb(dst, 16, 116) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 10) + mc_sb(dst, 19, 51) in
  let r5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 104) + mc_sb(dst, 22, 111) + mc_sb(dst, 23, 111) in
  let r6 = mc_sb(dst, 24, 107) + mc_sb(dst, 25, 10) + mc_sb(dst, 26, 52) + mc_sb(dst, 27, 32) in
  let r7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 109) + mc_sb(dst, 30, 105) + mc_sb(dst, 31, 116) in
  let r8 = mc_sb(dst, 32, 10) + mc_sb(dst, 33, 53) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 108) in
  let r9 = mc_sb(dst, 36, 105) + mc_sb(dst, 37, 110) + mc_sb(dst, 38, 107) + mc_sb(dst, 39, 10) in
  let r10 = mc_sb(dst, 40, 54) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 116) in
  let r11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 115) + mc_sb(dst, 47, 10) in
  let r12 = mc_sb(dst, 48, 55) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 115) + mc_sb(dst, 51, 101) in
  let r13 = mc_sb(dst, 52, 99) + mc_sb(dst, 53, 99) + mc_sb(dst, 54, 111) + mc_sb(dst, 55, 109) in
  let r14 = mc_sb(dst, 56, 112) + mc_sb(dst, 57, 10) + mc_sb(dst, 58, 56) + mc_sb(dst, 59, 32) in
  let r15 = mc_sb(dst, 60, 118) + mc_sb(dst, 61, 112) + mc_sb(dst, 62, 110) + mc_sb(dst, 63, 10) in
  let r16 = mc_sb(dst, 64, 57) + mc_sb(dst, 65, 32) + mc_sb(dst, 66, 97) + mc_sb(dst, 67, 114) in
  let r17 = mc_sb(dst, 68, 101) + mc_sb(dst, 69, 110) + mc_sb(dst, 70, 97) + mc_sb(dst, 71, 10) in
  let r18 = mc_sb(dst, 72, 49) + mc_sb(dst, 73, 48) + mc_sb(dst, 74, 32) + mc_sb(dst, 75, 99) in
  let r19 = mc_sb(dst, 76, 104) + mc_sb(dst, 77, 97) + mc_sb(dst, 78, 111) + mc_sb(dst, 79, 115) in
  let r20 = mc_sb(dst, 80, 10) + mc_sb(dst, 81, 49) + mc_sb(dst, 82, 49) + mc_sb(dst, 83, 32) in
  let r21 = mc_sb(dst, 84, 98) + mc_sb(dst, 85, 117) + mc_sb(dst, 86, 105) + mc_sb(dst, 87, 108) in
  let r22 = mc_sb(dst, 88, 100) + mc_sb(dst, 89, 10) + mc_sb(dst, 90, 49) + mc_sb(dst, 91, 50) in
  let r23 = mc_sb(dst, 92, 32) + mc_sb(dst, 93, 102) + mc_sb(dst, 94, 51) + mc_sb(dst, 95, 50) in
  let r24 = mc_sb(dst, 96, 105) + mc_sb(dst, 97, 114) + mc_sb(dst, 98, 10) + mc_sb(dst, 99, 49) in
  let r25 = mc_sb(dst, 100, 51) + mc_sb(dst, 101, 32) + mc_sb(dst, 102, 98) + mc_sb(dst, 103, 114) in
  let r26 = mc_sb(dst, 104, 105) + mc_sb(dst, 105, 100) + mc_sb(dst, 106, 103) + mc_sb(dst, 107, 101) in
  let r27 = mc_sb(dst, 108, 10) + mc_sb(dst, 109, 49) + mc_sb(dst, 110, 52) + mc_sb(dst, 111, 32) in
  let r28 = mc_sb(dst, 112, 118) + mc_sb(dst, 113, 112) + mc_sb(dst, 114, 110) + mc_sb(dst, 115, 108) in
  let r29 = mc_sb(dst, 116, 105) + mc_sb(dst, 117, 118) + mc_sb(dst, 118, 101) + mc_sb(dst, 119, 10) in
  let r30 = mc_sb(dst, 120, 49) + mc_sb(dst, 121, 53) + mc_sb(dst, 122, 32) + mc_sb(dst, 123, 103) in
  let r31 = mc_sb(dst, 124, 97) + mc_sb(dst, 125, 109) + mc_sb(dst, 126, 101) + mc_sb(dst, 127, 54) in
  let r32 = mc_sb(dst, 128, 48) + mc_sb(dst, 129, 10) + mc_sb(dst, 130, 49) + mc_sb(dst, 131, 54) in
  let r33 = mc_sb(dst, 132, 32) + mc_sb(dst, 133, 101) + mc_sb(dst, 134, 118) + mc_sb(dst, 135, 111) in
  let r34 = mc_sb(dst, 136, 108) + mc_sb(dst, 137, 118) + mc_sb(dst, 138, 101) + mc_sb(dst, 139, 10) in
  let r35 = mc_sb(dst, 140, 49) + mc_sb(dst, 141, 55) + mc_sb(dst, 142, 32) + mc_sb(dst, 143, 103) in
  let r36 = mc_sb(dst, 144, 99) + mc_sb(dst, 145, 10) + mc_sb(dst, 146, 49) + mc_sb(dst, 147, 56) in
  let r37 = mc_sb(dst, 148, 32) + mc_sb(dst, 149, 100) + mc_sb(dst, 150, 101) + mc_sb(dst, 151, 112) in
  let r38 = mc_sb(dst, 152, 115) + mc_sb(dst, 153, 10) + mc_sb(dst, 154, 49) + mc_sb(dst, 155, 57) in
  let r39 = mc_sb(dst, 156, 32) + mc_sb(dst, 157, 116) + mc_sb(dst, 158, 117) + mc_sb(dst, 159, 110) in
  let r40 = mc_sb(dst, 160, 10) + mc_sb(dst, 161, 50) + mc_sb(dst, 162, 48) + mc_sb(dst, 163, 32) in
  let r41 = mc_sb(dst, 164, 108) + mc_sb(dst, 165, 115) + mc_sb(dst, 166, 112) + mc_sb(dst, 167, 10) in
  168 + ((r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 + r10 + r11 + r12 + r13 + r14 + r15 + r16 + r17 + r18 + r19 + r20 + r21 + r22 + r23 + r24 + r25 + r26 + r27 + r28 + r29 + r30 + r31 + r32 + r33 + r34 + r35 + r36 + r37 + r38 + r39 + r40 + r41) & 0);

effect(mmap) fn mc_route(argc:int) -> int =
  argc < 2 ? 0 : (
    let p = cli_argv_ptr(1) in
    mc_eq6(p, 100, 111, 99, 116, 111, 114) == 1 ? 1 :
    (mc_eq3(p, 109, 99, 112) == 1 || mc_eq3(p, 99, 116, 108) == 1) ? 2 :
    mc_eq4(p, 104, 111, 111, 107) == 1 ? 3 :
    mc_eq4(p, 101, 109, 105, 116) == 1 ? 4 :
    mc_eq4(p, 108, 105, 110, 107) == 1 ? 5 :
    mc_eq5(p, 97, 116, 108, 97, 115) == 1 ? 6 :
    mc_eq7(p, 115, 101, 99, 99, 111, 109, 112) == 1 ? 7 :
    mc_eq3(p, 118, 112, 110) == 1 ? 8 :
    mc_eq5(p, 97, 114, 101, 110, 97) == 1 ? 9 :
    mc_eq5(p, 99, 104, 97, 111, 115) == 1 ? 10 :
    mc_eq5(p, 98, 117, 105, 108, 100) == 1 ? 11 :
    mc_eq5(p, 102, 51, 50, 105, 114) == 1 ? 12 :
    mc_eq6(p, 98, 114, 105, 100, 103, 101) == 1 ? 13 :
    mc_eq7(p, 118, 112, 110, 108, 105, 118, 101) == 1 ? 14 :
    mc_eq6(p, 103, 97, 109, 101, 54, 48) == 1 ? 15 :
    mc_eq6(p, 101, 118, 111, 108, 118, 101) == 1 ? 16 :
    mc_eq2(p, 103, 99) == 1 ? 17 :
    mc_eq4(p, 100, 101, 112, 115) == 1 ? 18 :
    mc_eq3(p, 116, 117, 110) == 1 ? 19 :
    mc_eq3(p, 108, 115, 112) == 1 ? 20 :
    mc_eq13(p, 45, 45, 108, 105, 115, 116, 45, 114, 111, 117, 116, 101, 115) == 1 ? 21 : 0
  );

effect(mmap) fn mc_fill_path(dst:int, rt:int) -> int =
  rt == 2 ? mc_p_ctl(dst) :
  rt == 3 ? mc_p_hook(dst) :
  rt == 4 ? mc_p_emit(dst) :
  rt == 5 ? mc_p_link(dst) :
  rt == 6 ? mc_p_atlas(dst) :
  rt == 7 ? mc_p_seccomp(dst) :
  rt == 8 ? mc_p_vpn(dst) :
  rt == 9 ? mc_p_arena(dst) :
  rt == 10 ? mc_p_chaos(dst) :
  rt == 11 ? mc_p_build(dst) :
  rt == 12 ? mc_p_f32ir(dst) :
  rt == 13 ? mc_p_bridge(dst) :
  rt == 14 ? mc_p_vpnlive(dst) :
  rt == 15 ? mc_p_game60(dst) :
  rt == 16 ? mc_p_evolve(dst) :
  rt == 17 ? mc_p_gc(dst) :
  rt == 18 ? mc_p_deps(dst) :
  rt == 19 ? mc_p_tun(dst) :
  rt == 20 ? mc_p_lsp(dst) :
  mc_p_seed(dst);

effect(mmap) fn mc_fill_argv_step(acc:int, i:int, cfg:int) -> int =
  let u = mc_put64(cfg, (i + 1) * 8, cli_argv_ptr(acc + i)) in
  acc + (u & 0);

effect(mmap, read, write, openat, close, fstat, fsync, getdents64, mkdirat, unlinkat, rename, flock, net_tcp, net_udp, net_unix, socket, connect, bind, listen, accept4, poll, epoll_wait, time, clock_gettime, nanosleep, getpid, fork, execve, wait4, pipe2, dup2, kill, proc, fs_ro, fs_rw, exit_group)
fn mc_dispatch(mem:int, rt:int, argc:int, shift:int) -> int =
  let bp = mem + 256 in
  let plen = mc_fill_path(bp, rt) in
  let av = mem + 1024 in
  let ev = mem + 2048 in
  let u0 = mc_put64(av, 0, bp) in
  let n_rest = argc > shift ? (argc - shift) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let u1 = n_clamped > 0 ? iterate(mc_fill_argv_step, n_clamped, shift, av) : 0 in
  let u2 = mc_put64(av, (n_clamped + 1) * 8, 0) in
  let u3 = mc_put64(ev, 0, 0) in
  let ug = rt == 999 ? sys_getdents64(0 - 1, mem, 0) : 0 in
  let ex = sys_execve(bp + ((plen + u0 + u1 + u2 + u3 + ug) & 0), av, ev) in
  sys_exit(ex != 0 ? 127 : 0);

effect(mmap, read, write, openat, close, fstat, fsync, getdents64, mkdirat, unlinkat, rename, flock, net_tcp, net_udp, net_unix, socket, connect, bind, listen, accept4, poll, epoll_wait, time, clock_gettime, nanosleep, getpid, fork, execve, wait4, pipe2, dup2, kill, proc, fs_ro, fs_rw, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  let argc = cli_argc() in
  let rt = mc_route(argc) in
  rt == 1 ? (
    let mb = mem + 256 in
    let ml = mc_doctor_msg(mb) in
    let w = sys_write(1, mb, ml) in
    sys_exit(w == ml ? 0 : 1)
  ) :
  rt == 21 ? (
    let mb = mem + 256 in
    let ml = mc_routes_msg(mb) in
    let w = sys_write(1, mb, ml) in
    sys_exit(w == ml ? 0 : 1)
  ) :
  mc_dispatch(mem, rt, argc, rt == 0 ? 1 : 2);
