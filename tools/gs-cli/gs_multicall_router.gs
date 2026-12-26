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
  let c5 = mc_sb(dst, 20, 46) + mc_sb(dst, 21, 48) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 122) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 95) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 105) + mc_sb(dst, 30, 98) + mc_sb(dst, 31, 99) in
  let c8 = mc_sb(dst, 32, 61) + mc_sb(dst, 33, 49) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 99) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 103) + mc_sb(dst, 45, 115) + mc_sb(dst, 46, 100) + mc_sb(dst, 47, 47) in
  let c12 = mc_sb(dst, 48, 103) + mc_sb(dst, 49, 115) + mc_sb(dst, 50, 100) + mc_sb(dst, 51, 45) in
  let c13 = mc_sb(dst, 52, 105) + mc_sb(dst, 53, 112) + mc_sb(dst, 54, 99) + mc_sb(dst, 55, 46) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 111) + mc_sb(dst, 58, 99) + mc_sb(dst, 59, 107) in
  let c15 = mc_sb(dst, 60, 32) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 117) + mc_sb(dst, 63, 98) in
  let c16 = mc_sb(dst, 64, 99) + mc_sb(dst, 65, 109) + mc_sb(dst, 66, 100) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 61) + mc_sb(dst, 69, 100) + mc_sb(dst, 70, 111) + mc_sb(dst, 71, 99) in
  let c18 = mc_sb(dst, 72, 116) + mc_sb(dst, 73, 111) + mc_sb(dst, 74, 114) + mc_sb(dst, 75, 44) in
  let c19 = mc_sb(dst, 76, 109) + mc_sb(dst, 77, 99) + mc_sb(dst, 78, 112) + mc_sb(dst, 79, 44) in
  let c20 = mc_sb(dst, 80, 99) + mc_sb(dst, 81, 116) + mc_sb(dst, 82, 108) + mc_sb(dst, 83, 44) in
  let c21 = mc_sb(dst, 84, 104) + mc_sb(dst, 85, 111) + mc_sb(dst, 86, 111) + mc_sb(dst, 87, 107) in
  let c22 = mc_sb(dst, 88, 44) + mc_sb(dst, 89, 101) + mc_sb(dst, 90, 109) + mc_sb(dst, 91, 105) in
  let c23 = mc_sb(dst, 92, 116) + mc_sb(dst, 93, 44) + mc_sb(dst, 94, 108) + mc_sb(dst, 95, 105) in
  let c24 = mc_sb(dst, 96, 110) + mc_sb(dst, 97, 107) + mc_sb(dst, 98, 44) + mc_sb(dst, 99, 97) in
  let c25 = mc_sb(dst, 100, 116) + mc_sb(dst, 101, 108) + mc_sb(dst, 102, 97) + mc_sb(dst, 103, 115) in
  let c26 = mc_sb(dst, 104, 44) + mc_sb(dst, 105, 115) + mc_sb(dst, 106, 101) + mc_sb(dst, 107, 99) in
  let c27 = mc_sb(dst, 108, 99) + mc_sb(dst, 109, 111) + mc_sb(dst, 110, 109) + mc_sb(dst, 111, 112) in
  let c28 = mc_sb(dst, 112, 44) + mc_sb(dst, 113, 118) + mc_sb(dst, 114, 112) + mc_sb(dst, 115, 110) in
  let c29 = mc_sb(dst, 116, 44) + mc_sb(dst, 117, 97) + mc_sb(dst, 118, 114) + mc_sb(dst, 119, 101) in
  let c30 = mc_sb(dst, 120, 110) + mc_sb(dst, 121, 97) + mc_sb(dst, 122, 44) + mc_sb(dst, 123, 99) in
  let c31 = mc_sb(dst, 124, 104) + mc_sb(dst, 125, 97) + mc_sb(dst, 126, 111) + mc_sb(dst, 127, 115) in
  let c32 = mc_sb(dst, 128, 10) in
  129 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28 + c29 + c30 + c31 + c32) & 0);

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
    mc_eq6(p, 101, 118, 111, 108, 118, 101) == 1 ? 16 : 0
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
  let ex = sys_execve(bp + ((plen + u0 + u1 + u2 + u3) & 0), av, ev) in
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
  mc_dispatch(mem, rt, argc, rt == 0 ? 1 : 2);
