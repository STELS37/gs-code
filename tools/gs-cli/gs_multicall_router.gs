// tools/gs-cli/gs_multicall_router.gs
// Monolithic Zero-Libc Pure-GS Multicall CLI Router (Phase A + B)
// Direct sys_execve dispatch (zero fork, zero libc, env -i PATH="")

/// Reads an unsigned byte (0..255) from buffer b at offset o.
effect(mmap) fn mc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn mc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset o.
effect(mmap) fn mc_u64(b:int, o:int) -> int =
  mc_ub(b, o) | (mc_ub(b, o + 1) << 8) | (mc_ub(b, o + 2) << 16) | (mc_ub(b, o + 3) << 24) |
  (mc_ub(b, o + 4) << 32) | (mc_ub(b, o + 5) << 40) | (mc_ub(b, o + 6) << 48) | (mc_ub(b, o + 7) << 56);

/// Writes a little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn mc_put64(b:int, o:int, v:int) -> int =
  let a = mc_sb(b, o, v & 255) + mc_sb(b, o + 1, (v >> 8) & 255) +
          mc_sb(b, o + 2, (v >> 16) & 255) + mc_sb(b, o + 3, (v >> 24) & 255) in
  let c = mc_sb(b, o + 4, (v >> 32) & 255) + mc_sb(b, o + 5, (v >> 40) & 255) +
          mc_sb(b, o + 6, (v >> 48) & 255) + mc_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

/// Checks whether NUL-terminated string p equals 2 ASCII bytes (a, b).
effect(mmap) fn mc_eq2(p:int, a:int, b:int) -> int = mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == 0 ? 1 : 0;

/// Checks whether NUL-terminated string p equals 3 ASCII bytes (a..c).
effect(mmap) fn mc_eq3(p:int, a:int, b:int, c:int) -> int = mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == 0 ? 1 : 0;

/// Checks whether NUL-terminated string p equals 4 ASCII bytes (a..d).
effect(mmap) fn mc_eq4(p:int, a:int, b:int, c:int, d:int) -> int = mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == 0 ? 1 : 0;

/// Checks whether NUL-terminated string p equals 5 ASCII bytes (a..e).
effect(mmap) fn mc_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == 0 ? 1 : 0;

/// Checks whether NUL-terminated string p equals 6 ASCII bytes (a..f).
effect(mmap) fn mc_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == f && mc_ub(p, 6) == 0 ? 1 : 0;

/// Checks whether NUL-terminated string p equals 7 ASCII bytes (a..g).
effect(mmap) fn mc_eq7(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mc_ub(p, 0) == a && mc_ub(p, 1) == b && mc_ub(p, 2) == c && mc_ub(p, 3) == d && mc_ub(p, 4) == e && mc_ub(p, 5) == f && mc_ub(p, 6) == g && mc_ub(p, 7) == 0 ? 1 : 0;

/// Writes path /usr/local/libexec/gs/gs_gsd_ctl.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_pre_commit.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_o32_backend.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_chunk_cache.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_atlas.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_auto_seccomp.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_vpn_44_verify.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_blind_arena_gate.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gsd_chaos_1000.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_o32_cas_build.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_typed_ir_f32_3way.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gsd_cas_bridge.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/pqc_vpn_udp_live.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_game_60fps_exam.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_evolution_engine.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_fleet_manifest_gc.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_dep_resolver.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/pqc_vpn_tun_probe.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/gs_lsp.elf into dst and returns length.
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

/// Writes path /usr/local/libexec/gs/bootstrap/gs-seed.x86_64.elf into dst and returns length.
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

/// Writes the GS_MONOLITHIC_CLI v2.1 doctor status banner into dst.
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

/// Checks whether NUL-terminated string p equals 13 ASCII bytes (a..m).
effect(mmap) fn mc_eq13(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int, l:int, m:int) -> int =
  (buf_byte(p, 0) & 255) == a && (buf_byte(p, 1) & 255) == b && (buf_byte(p, 2) & 255) == c &&
  (buf_byte(p, 3) & 255) == d && (buf_byte(p, 4) & 255) == e && (buf_byte(p, 5) & 255) == f &&
  (buf_byte(p, 6) & 255) == g && (buf_byte(p, 7) & 255) == h && (buf_byte(p, 8) & 255) == i &&
  (buf_byte(p, 9) & 255) == j && (buf_byte(p, 10) & 255) == k && (buf_byte(p, 11) & 255) == l &&
  (buf_byte(p, 12) & 255) == m && (buf_byte(p, 13) & 255) == 0 ? 1 : 0;

/// Writes the numbered list of supported multicall CLI routes into dst.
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


// === RU-INGRESS STAGE 1: MODES[], gs_find_mode, stamp I/O, --ingress-selftest ===
/// Checks whether NUL-terminated flag p equals --mode.
effect(mmap) fn mc_eq_flag_mode(p:int) -> int =
  mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 109 && mc_ub(p, 3) == 111 && mc_ub(p, 4) == 100 && mc_ub(p, 5) == 101 && mc_ub(p, 6) == 0 ? 1 : 0;

/// Checks whether NUL-terminated flag p equals --dry-run.
effect(mmap) fn mc_eq_flag_dryrun(p:int) -> int =
  mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 100 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 121 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 114 && mc_ub(p, 7) == 117 && mc_ub(p, 8) == 110 && mc_ub(p, 9) == 0 ? 1 : 0;

/// Checks whether NUL-terminated flag p equals --ingress-selftest.
effect(mmap) fn mc_eq_flag_iselftest(p:int) -> int =
  mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 105 && mc_ub(p, 3) == 110 && mc_ub(p, 4) == 103 && mc_ub(p, 5) == 114 && mc_ub(p, 6) == 101 && mc_ub(p, 7) == 115 && mc_ub(p, 8) == 115 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 115 && mc_ub(p, 11) == 101 && mc_ub(p, 12) == 108 && mc_ub(p, 13) == 102 && mc_ub(p, 14) == 116 && mc_ub(p, 15) == 101 && mc_ub(p, 16) == 115 && mc_ub(p, 17) == 116 && mc_ub(p, 18) == 0 ? 1 : 0;

/// Checks whether NUL-terminated flag p equals --ingress-list.
effect(mmap) fn mc_eq_flag_ilist(p:int) -> int =
  mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 105 && mc_ub(p, 3) == 110 && mc_ub(p, 4) == 103 && mc_ub(p, 5) == 114 && mc_ub(p, 6) == 101 && mc_ub(p, 7) == 115 && mc_ub(p, 8) == 115 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 108 && mc_ub(p, 11) == 105 && mc_ub(p, 12) == 115 && mc_ub(p, 13) == 116 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #1.
effect(mmap) fn mc_eq_im_1(p:int) -> int =
  mc_ub(p, 0) == 99 && mc_ub(p, 1) == 97 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 111 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 99 && mc_ub(p, 7) == 97 && mc_ub(p, 8) == 108 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 112 && mc_ub(p, 11) == 117 && mc_ub(p, 12) == 98 && mc_ub(p, 13) == 108 && mc_ub(p, 14) == 105 && mc_ub(p, 15) == 99 && mc_ub(p, 16) == 45 && mc_ub(p, 17) == 104 && mc_ub(p, 18) == 101 && mc_ub(p, 19) == 97 && mc_ub(p, 20) == 108 && mc_ub(p, 21) == 116 && mc_ub(p, 22) == 104 && mc_ub(p, 23) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #1 into dst.
effect(mmap) fn mc_im_name_1(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 99) + mc_sb(dst, 1, 97) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 99) + mc_sb(dst, 7, 97) in
  let c2 = mc_sb(dst, 8, 108) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 117) in
  let c3 = mc_sb(dst, 12, 98) + mc_sb(dst, 13, 108) + mc_sb(dst, 14, 105) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 104) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 104) + mc_sb(dst, 23, 0) in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #1 into dst.
effect(mmap) fn mc_im_stamp_1(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 111) + mc_sb(dst, 23, 110) in
  let c6 = mc_sb(dst, 24, 105) + mc_sb(dst, 25, 99) + mc_sb(dst, 26, 97) + mc_sb(dst, 27, 108) in
  let c7 = mc_sb(dst, 28, 45) + mc_sb(dst, 29, 112) + mc_sb(dst, 30, 117) + mc_sb(dst, 31, 98) in
  let c8 = mc_sb(dst, 32, 108) + mc_sb(dst, 33, 105) + mc_sb(dst, 34, 99) + mc_sb(dst, 35, 45) in
  let c9 = mc_sb(dst, 36, 104) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 97) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 116) + mc_sb(dst, 41, 104) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 109) + mc_sb(dst, 47, 112) in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #2.
effect(mmap) fn mc_eq_im_2(p:int) -> int =
  mc_ub(p, 0) == 114 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 121 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 117 && mc_ub(p, 9) == 117 && mc_ub(p, 10) == 105 && mc_ub(p, 11) == 100 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 98 && mc_ub(p, 15) == 115 && mc_ub(p, 16) == 101 && mc_ub(p, 17) == 114 && mc_ub(p, 18) == 118 && mc_ub(p, 19) == 101 && mc_ub(p, 20) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #2 into dst.
effect(mmap) fn mc_im_name_2(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 114) + mc_sb(dst, 1, 101) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 108) in
  let c1 = mc_sb(dst, 4, 105) + mc_sb(dst, 5, 116) + mc_sb(dst, 6, 121) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 117) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 105) + mc_sb(dst, 11, 100) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 98) + mc_sb(dst, 15, 115) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 114) + mc_sb(dst, 18, 118) + mc_sb(dst, 19, 101) in
  let c5 = mc_sb(dst, 20, 0) in
  20 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #2 into dst.
effect(mmap) fn mc_im_stamp_2(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 114) in
  let c5 = mc_sb(dst, 20, 101) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 105) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 121) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 117) + mc_sb(dst, 29, 105) + mc_sb(dst, 30, 100) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 98) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 114) + mc_sb(dst, 37, 118) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 46) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #3.
effect(mmap) fn mc_eq_im_3(p:int) -> int =
  mc_ub(p, 0) == 120 && mc_ub(p, 1) == 114 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 121 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 103 && mc_ub(p, 6) == 101 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 100 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 116 && mc_ub(p, 11) == 97 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 101 && mc_ub(p, 15) == 102 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 101 && mc_ub(p, 18) == 115 && mc_ub(p, 19) == 104 && mc_ub(p, 20) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #3 into dst.
effect(mmap) fn mc_im_name_3(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 120) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 121) in
  let c1 = mc_sb(dst, 4, 45) + mc_sb(dst, 5, 103) + mc_sb(dst, 6, 101) + mc_sb(dst, 7, 111) in
  let c2 = mc_sb(dst, 8, 100) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 97) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 114) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 102) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 104) in
  let c5 = mc_sb(dst, 20, 0) in
  20 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #3 into dst.
effect(mmap) fn mc_im_stamp_3(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 120) in
  let c5 = mc_sb(dst, 20, 114) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 121) + mc_sb(dst, 23, 45) in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 100) in
  let c7 = mc_sb(dst, 28, 97) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 97) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 102) + mc_sb(dst, 35, 114) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 104) + mc_sb(dst, 39, 46) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #4.
effect(mmap) fn mc_eq_im_4(p:int) -> int =
  mc_ub(p, 0) == 99 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 105 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 112 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 114 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 120 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 97 && mc_ub(p, 15) == 121 && mc_ub(p, 16) == 45 && mc_ub(p, 17) == 112 && mc_ub(p, 18) == 111 && mc_ub(p, 19) == 108 && mc_ub(p, 20) == 105 && mc_ub(p, 21) == 99 && mc_ub(p, 22) == 121 && mc_ub(p, 23) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #4 into dst.
effect(mmap) fn mc_im_name_4(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 99) + mc_sb(dst, 1, 108) + mc_sb(dst, 2, 105) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 116) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 112) in
  let c2 = mc_sb(dst, 8, 101) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 120) + mc_sb(dst, 13, 114) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 121) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 112) + mc_sb(dst, 18, 111) + mc_sb(dst, 19, 108) in
  let c5 = mc_sb(dst, 20, 105) + mc_sb(dst, 21, 99) + mc_sb(dst, 22, 121) + mc_sb(dst, 23, 0) in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #4 into dst.
effect(mmap) fn mc_im_stamp_4(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 105) + mc_sb(dst, 22, 101) + mc_sb(dst, 23, 110) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 112) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 114) + mc_sb(dst, 30, 45) + mc_sb(dst, 31, 120) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 97) + mc_sb(dst, 34, 121) + mc_sb(dst, 35, 45) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 111) + mc_sb(dst, 38, 108) + mc_sb(dst, 39, 105) in
  let c10 = mc_sb(dst, 40, 99) + mc_sb(dst, 41, 121) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 109) + mc_sb(dst, 47, 112) in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #5.
effect(mmap) fn mc_eq_im_5(p:int) -> int =
  mc_ub(p, 0) == 103 && mc_ub(p, 1) == 115 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 99 && mc_ub(p, 4) == 108 && mc_ub(p, 5) == 117 && mc_ub(p, 6) == 115 && mc_ub(p, 7) == 116 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 103 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 97 && mc_ub(p, 14) == 114 && mc_ub(p, 15) == 100 && mc_ub(p, 16) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #5 into dst.
effect(mmap) fn mc_im_name_5(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 103) + mc_sb(dst, 1, 115) + mc_sb(dst, 2, 45) + mc_sb(dst, 3, 99) in
  let c1 = mc_sb(dst, 4, 108) + mc_sb(dst, 5, 117) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 116) in
  let c2 = mc_sb(dst, 8, 101) + mc_sb(dst, 9, 114) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 103) in
  let c3 = mc_sb(dst, 12, 117) + mc_sb(dst, 13, 97) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 100) in
  let c4 = mc_sb(dst, 16, 0) in
  16 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the stamp file path of ru-ingress mode #5 into dst.
effect(mmap) fn mc_im_stamp_5(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 117) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 116) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 114) + mc_sb(dst, 29, 45) + mc_sb(dst, 30, 103) + mc_sb(dst, 31, 117) in
  let c8 = mc_sb(dst, 32, 97) + mc_sb(dst, 33, 114) + mc_sb(dst, 34, 100) + mc_sb(dst, 35, 46) in
  let c9 = mc_sb(dst, 36, 115) + mc_sb(dst, 37, 116) + mc_sb(dst, 38, 97) + mc_sb(dst, 39, 109) in
  let c10 = mc_sb(dst, 40, 112) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #6.
effect(mmap) fn mc_eq_im_6(p:int) -> int =
  mc_ub(p, 0) == 99 && mc_ub(p, 1) == 111 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 116 && mc_ub(p, 4) == 97 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 110 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 115 && mc_ub(p, 11) == 99 && mc_ub(p, 12) == 97 && mc_ub(p, 13) == 110 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #6 into dst.
effect(mmap) fn mc_im_name_6(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 99) + mc_sb(dst, 1, 111) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 116) in
  let c1 = mc_sb(dst, 4, 97) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 110) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 115) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 110) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #6 into dst.
effect(mmap) fn mc_im_stamp_6(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 111) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 116) + mc_sb(dst, 23, 97) in
  let c6 = mc_sb(dst, 24, 105) + mc_sb(dst, 25, 110) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 45) + mc_sb(dst, 29, 115) + mc_sb(dst, 30, 99) + mc_sb(dst, 31, 97) in
  let c8 = mc_sb(dst, 32, 110) + mc_sb(dst, 33, 46) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 109) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #7.
effect(mmap) fn mc_eq_im_7(p:int) -> int =
  mc_ub(p, 0) == 115 && mc_ub(p, 1) == 97 && mc_ub(p, 2) == 102 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 108 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 97 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 117 && mc_ub(p, 11) == 112 && mc_ub(p, 12) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #7 into dst.
effect(mmap) fn mc_im_name_7(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 115) + mc_sb(dst, 1, 97) + mc_sb(dst, 2, 102) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 45) + mc_sb(dst, 5, 99) + mc_sb(dst, 6, 108) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 117) + mc_sb(dst, 11, 112) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #7 into dst.
effect(mmap) fn mc_im_stamp_7(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 115) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 102) + mc_sb(dst, 22, 101) + mc_sb(dst, 23, 45) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 117) + mc_sb(dst, 30, 112) + mc_sb(dst, 31, 46) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 97) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 0) in
  37 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #8.
effect(mmap) fn mc_eq_im_8(p:int) -> int =
  mc_ub(p, 0) == 97 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 104 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 104 && mc_ub(p, 6) == 97 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 98 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 107 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 112 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #8 into dst.
effect(mmap) fn mc_im_name_8(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 97) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 104) in
  let c1 = mc_sb(dst, 4, 45) + mc_sb(dst, 5, 104) + mc_sb(dst, 6, 97) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 98) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 99) + mc_sb(dst, 11, 107) in
  let c3 = mc_sb(dst, 12, 117) + mc_sb(dst, 13, 112) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #8 into dst.
effect(mmap) fn mc_im_stamp_8(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 104) + mc_sb(dst, 23, 45) in
  let c6 = mc_sb(dst, 24, 104) + mc_sb(dst, 25, 97) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 98) in
  let c7 = mc_sb(dst, 28, 97) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 107) + mc_sb(dst, 31, 117) in
  let c8 = mc_sb(dst, 32, 112) + mc_sb(dst, 33, 46) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 109) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #9.
effect(mmap) fn mc_eq_im_9(p:int) -> int =
  mc_ub(p, 0) == 102 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 101 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 116 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 121 && mc_ub(p, 15) == 110 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #9 into dst.
effect(mmap) fn mc_im_name_9(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 102) + mc_sb(dst, 1, 108) + mc_sb(dst, 2, 101) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 116) + mc_sb(dst, 5, 45) + mc_sb(dst, 6, 100) + mc_sb(dst, 7, 105) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 99) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 121) + mc_sb(dst, 15, 110) in
  let c4 = mc_sb(dst, 16, 99) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the stamp file path of ru-ingress mode #9 into dst.
effect(mmap) fn mc_im_stamp_9(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 102) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 101) + mc_sb(dst, 22, 101) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 100) + mc_sb(dst, 26, 105) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 121) + mc_sb(dst, 34, 110) + mc_sb(dst, 35, 99) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 116) + mc_sb(dst, 39, 97) in
  let c10 = mc_sb(dst, 40, 109) + mc_sb(dst, 41, 112) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #10.
effect(mmap) fn mc_eq_im_10(p:int) -> int =
  mc_ub(p, 0) == 112 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 98 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 105 && mc_ub(p, 10) == 103 && mc_ub(p, 11) == 105 && mc_ub(p, 12) == 110 && mc_ub(p, 13) == 45 && mc_ub(p, 14) == 99 && mc_ub(p, 15) == 101 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 116 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 115 && mc_ub(p, 20) == 121 && mc_ub(p, 21) == 110 && mc_ub(p, 22) == 99 && mc_ub(p, 23) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #10 into dst.
effect(mmap) fn mc_im_name_10(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 112) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 98) + mc_sb(dst, 3, 108) in
  let c1 = mc_sb(dst, 4, 105) + mc_sb(dst, 5, 99) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 111) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 105) in
  let c3 = mc_sb(dst, 12, 110) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 99) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 116) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 115) in
  let c5 = mc_sb(dst, 20, 121) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 0) in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #10 into dst.
effect(mmap) fn mc_im_stamp_10(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 98) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 105) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 105) + mc_sb(dst, 29, 103) + mc_sb(dst, 30, 105) + mc_sb(dst, 31, 110) in
  let c8 = mc_sb(dst, 32, 45) + mc_sb(dst, 33, 99) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 114) in
  let c9 = mc_sb(dst, 36, 116) + mc_sb(dst, 37, 45) + mc_sb(dst, 38, 115) + mc_sb(dst, 39, 121) in
  let c10 = mc_sb(dst, 40, 110) + mc_sb(dst, 41, 99) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 109) + mc_sb(dst, 47, 112) in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #11.
effect(mmap) fn mc_eq_im_11(p:int) -> int =
  mc_ub(p, 0) == 114 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 101 && mc_ub(p, 5) == 115 && mc_ub(p, 6) == 111 && mc_ub(p, 7) == 117 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 99 && mc_ub(p, 10) == 101 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 112 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 108 && mc_ub(p, 15) == 105 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 121 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 103 && mc_ub(p, 20) == 117 && mc_ub(p, 21) == 97 && mc_ub(p, 22) == 114 && mc_ub(p, 23) == 100 && mc_ub(p, 24) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #11 into dst.
effect(mmap) fn mc_im_name_11(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 114) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 45) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 101) + mc_sb(dst, 5, 115) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 99) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 112) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 108) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 99) + mc_sb(dst, 17, 121) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 114) + mc_sb(dst, 23, 100) in
  let c6 = mc_sb(dst, 24, 0) in
  24 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Writes the stamp file path of ru-ingress mode #11 into dst.
effect(mmap) fn mc_im_stamp_11(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 114) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 114) + mc_sb(dst, 23, 101) in
  let c6 = mc_sb(dst, 24, 115) + mc_sb(dst, 25, 111) + mc_sb(dst, 26, 117) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 99) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 45) + mc_sb(dst, 31, 112) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 99) in
  let c9 = mc_sb(dst, 36, 121) + mc_sb(dst, 37, 45) + mc_sb(dst, 38, 103) + mc_sb(dst, 39, 117) in
  let c10 = mc_sb(dst, 40, 97) + mc_sb(dst, 41, 114) + mc_sb(dst, 42, 100) + mc_sb(dst, 43, 46) in
  let c11 = mc_sb(dst, 44, 115) + mc_sb(dst, 45, 116) + mc_sb(dst, 46, 97) + mc_sb(dst, 47, 109) in
  let c12 = mc_sb(dst, 48, 112) + mc_sb(dst, 49, 0) in
  49 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #12.
effect(mmap) fn mc_eq_im_12(p:int) -> int =
  mc_ub(p, 0) == 118 && mc_ub(p, 1) == 112 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 45 && mc_ub(p, 4) == 100 && mc_ub(p, 5) == 111 && mc_ub(p, 6) == 109 && mc_ub(p, 7) == 97 && mc_ub(p, 8) == 105 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 108 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #12 into dst.
effect(mmap) fn mc_im_name_12(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 118) + mc_sb(dst, 1, 112) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 45) in
  let c1 = mc_sb(dst, 4, 100) + mc_sb(dst, 5, 111) + mc_sb(dst, 6, 109) + mc_sb(dst, 7, 97) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 108) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #12 into dst.
effect(mmap) fn mc_im_stamp_12(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 114) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 115) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 118) in
  let c5 = mc_sb(dst, 20, 112) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 100) in
  let c6 = mc_sb(dst, 24, 111) + mc_sb(dst, 25, 109) + mc_sb(dst, 26, 97) + mc_sb(dst, 27, 105) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 45) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 108) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 46) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 109) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Writes the unknown ru-ingress mode error line into dst.
effect(mmap) fn mc_im_err_unknown(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 69) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 82) + mc_sb(dst, 3, 32) in
  let c1 = mc_sb(dst, 4, 117) + mc_sb(dst, 5, 110) + mc_sb(dst, 6, 107) + mc_sb(dst, 7, 110) in
  let c2 = mc_sb(dst, 8, 111) + mc_sb(dst, 9, 119) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 109) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 100) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 10) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the Stage 1 ru-ingress selftest success banner into dst.
effect(mmap) fn mc_im_selftest_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 49) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 109) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 100) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 61) in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 10) + mc_sb(dst, 59, 0) in
  59 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14) & 0);

/// Writes the Stage 1 ru-ingress dry-run success line into dst.
effect(mmap) fn mc_im_dryrun_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 82) in
  let c1 = mc_sb(dst, 4, 85) + mc_sb(dst, 5, 78) + mc_sb(dst, 6, 95) + mc_sb(dst, 7, 79) in
  let c2 = mc_sb(dst, 8, 75) + mc_sb(dst, 9, 32) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 117) in
  let c3 = mc_sb(dst, 12, 95) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 103) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 115) in
  let c5 = mc_sb(dst, 20, 95) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 116) + mc_sb(dst, 23, 97) in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 49) + mc_sb(dst, 27, 10) in
  let c7 = mc_sb(dst, 28, 0) in
  28 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Writes the newline-separated list of Stage 1 ru-ingress modes into dst.
effect(mmap) fn mc_im_list_msg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 99) + mc_sb(dst, 1, 97) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 99) + mc_sb(dst, 7, 97) in
  let c2 = mc_sb(dst, 8, 108) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 117) in
  let c3 = mc_sb(dst, 12, 98) + mc_sb(dst, 13, 108) + mc_sb(dst, 14, 105) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 104) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 104) + mc_sb(dst, 23, 10) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 97) + mc_sb(dst, 27, 108) in
  let c7 = mc_sb(dst, 28, 105) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 121) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 117) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 100) in
  let c9 = mc_sb(dst, 36, 45) + mc_sb(dst, 37, 111) + mc_sb(dst, 38, 98) + mc_sb(dst, 39, 115) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 114) + mc_sb(dst, 42, 118) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 10) + mc_sb(dst, 45, 120) + mc_sb(dst, 46, 114) + mc_sb(dst, 47, 97) in
  let c12 = mc_sb(dst, 48, 121) + mc_sb(dst, 49, 45) + mc_sb(dst, 50, 103) + mc_sb(dst, 51, 101) in
  let c13 = mc_sb(dst, 52, 111) + mc_sb(dst, 53, 100) + mc_sb(dst, 54, 97) + mc_sb(dst, 55, 116) in
  let c14 = mc_sb(dst, 56, 97) + mc_sb(dst, 57, 45) + mc_sb(dst, 58, 114) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 102) + mc_sb(dst, 61, 114) + mc_sb(dst, 62, 101) + mc_sb(dst, 63, 115) in
  let c16 = mc_sb(dst, 64, 104) + mc_sb(dst, 65, 10) + mc_sb(dst, 66, 99) + mc_sb(dst, 67, 108) in
  let c17 = mc_sb(dst, 68, 105) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 110) + mc_sb(dst, 71, 116) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 112) + mc_sb(dst, 74, 101) + mc_sb(dst, 75, 101) in
  let c19 = mc_sb(dst, 76, 114) + mc_sb(dst, 77, 45) + mc_sb(dst, 78, 120) + mc_sb(dst, 79, 114) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 121) + mc_sb(dst, 82, 45) + mc_sb(dst, 83, 112) in
  let c21 = mc_sb(dst, 84, 111) + mc_sb(dst, 85, 108) + mc_sb(dst, 86, 105) + mc_sb(dst, 87, 99) in
  let c22 = mc_sb(dst, 88, 121) + mc_sb(dst, 89, 10) + mc_sb(dst, 90, 103) + mc_sb(dst, 91, 115) in
  let c23 = mc_sb(dst, 92, 45) + mc_sb(dst, 93, 99) + mc_sb(dst, 94, 108) + mc_sb(dst, 95, 117) in
  let c24 = mc_sb(dst, 96, 115) + mc_sb(dst, 97, 116) + mc_sb(dst, 98, 101) + mc_sb(dst, 99, 114) in
  let c25 = mc_sb(dst, 100, 45) + mc_sb(dst, 101, 103) + mc_sb(dst, 102, 117) + mc_sb(dst, 103, 97) in
  let c26 = mc_sb(dst, 104, 114) + mc_sb(dst, 105, 100) + mc_sb(dst, 106, 10) + mc_sb(dst, 107, 99) in
  let c27 = mc_sb(dst, 108, 111) + mc_sb(dst, 109, 110) + mc_sb(dst, 110, 116) + mc_sb(dst, 111, 97) in
  let c28 = mc_sb(dst, 112, 105) + mc_sb(dst, 113, 110) + mc_sb(dst, 114, 101) + mc_sb(dst, 115, 114) in
  let c29 = mc_sb(dst, 116, 45) + mc_sb(dst, 117, 115) + mc_sb(dst, 118, 99) + mc_sb(dst, 119, 97) in
  let c30 = mc_sb(dst, 120, 110) + mc_sb(dst, 121, 10) + mc_sb(dst, 122, 115) + mc_sb(dst, 123, 97) in
  let c31 = mc_sb(dst, 124, 102) + mc_sb(dst, 125, 101) + mc_sb(dst, 126, 45) + mc_sb(dst, 127, 99) in
  let c32 = mc_sb(dst, 128, 108) + mc_sb(dst, 129, 101) + mc_sb(dst, 130, 97) + mc_sb(dst, 131, 110) in
  let c33 = mc_sb(dst, 132, 117) + mc_sb(dst, 133, 112) + mc_sb(dst, 134, 10) + mc_sb(dst, 135, 97) in
  let c34 = mc_sb(dst, 136, 117) + mc_sb(dst, 137, 116) + mc_sb(dst, 138, 104) + mc_sb(dst, 139, 45) in
  let c35 = mc_sb(dst, 140, 104) + mc_sb(dst, 141, 97) + mc_sb(dst, 142, 45) + mc_sb(dst, 143, 98) in
  let c36 = mc_sb(dst, 144, 97) + mc_sb(dst, 145, 99) + mc_sb(dst, 146, 107) + mc_sb(dst, 147, 117) in
  let c37 = mc_sb(dst, 148, 112) + mc_sb(dst, 149, 10) + mc_sb(dst, 150, 102) + mc_sb(dst, 151, 108) in
  let c38 = mc_sb(dst, 152, 101) + mc_sb(dst, 153, 101) + mc_sb(dst, 154, 116) + mc_sb(dst, 155, 45) in
  let c39 = mc_sb(dst, 156, 100) + mc_sb(dst, 157, 105) + mc_sb(dst, 158, 114) + mc_sb(dst, 159, 101) in
  let c40 = mc_sb(dst, 160, 99) + mc_sb(dst, 161, 116) + mc_sb(dst, 162, 45) + mc_sb(dst, 163, 115) in
  let c41 = mc_sb(dst, 164, 121) + mc_sb(dst, 165, 110) + mc_sb(dst, 166, 99) + mc_sb(dst, 167, 10) in
  let c42 = mc_sb(dst, 168, 112) + mc_sb(dst, 169, 117) + mc_sb(dst, 170, 98) + mc_sb(dst, 171, 108) in
  let c43 = mc_sb(dst, 172, 105) + mc_sb(dst, 173, 99) + mc_sb(dst, 174, 45) + mc_sb(dst, 175, 111) in
  let c44 = mc_sb(dst, 176, 114) + mc_sb(dst, 177, 105) + mc_sb(dst, 178, 103) + mc_sb(dst, 179, 105) in
  let c45 = mc_sb(dst, 180, 110) + mc_sb(dst, 181, 45) + mc_sb(dst, 182, 99) + mc_sb(dst, 183, 101) in
  let c46 = mc_sb(dst, 184, 114) + mc_sb(dst, 185, 116) + mc_sb(dst, 186, 45) + mc_sb(dst, 187, 115) in
  let c47 = mc_sb(dst, 188, 121) + mc_sb(dst, 189, 110) + mc_sb(dst, 190, 99) + mc_sb(dst, 191, 10) in
  let c48 = mc_sb(dst, 192, 114) + mc_sb(dst, 193, 117) + mc_sb(dst, 194, 45) + mc_sb(dst, 195, 114) in
  let c49 = mc_sb(dst, 196, 101) + mc_sb(dst, 197, 115) + mc_sb(dst, 198, 111) + mc_sb(dst, 199, 117) in
  let c50 = mc_sb(dst, 200, 114) + mc_sb(dst, 201, 99) + mc_sb(dst, 202, 101) + mc_sb(dst, 203, 45) in
  let c51 = mc_sb(dst, 204, 112) + mc_sb(dst, 205, 111) + mc_sb(dst, 206, 108) + mc_sb(dst, 207, 105) in
  let c52 = mc_sb(dst, 208, 99) + mc_sb(dst, 209, 121) + mc_sb(dst, 210, 45) + mc_sb(dst, 211, 103) in
  let c53 = mc_sb(dst, 212, 117) + mc_sb(dst, 213, 97) + mc_sb(dst, 214, 114) + mc_sb(dst, 215, 100) in
  let c54 = mc_sb(dst, 216, 10) + mc_sb(dst, 217, 118) + mc_sb(dst, 218, 112) + mc_sb(dst, 219, 110) in
  let c55 = mc_sb(dst, 220, 45) + mc_sb(dst, 221, 100) + mc_sb(dst, 222, 111) + mc_sb(dst, 223, 109) in
  let c56 = mc_sb(dst, 224, 97) + mc_sb(dst, 225, 105) + mc_sb(dst, 226, 110) + mc_sb(dst, 227, 45) in
  let c57 = mc_sb(dst, 228, 116) + mc_sb(dst, 229, 108) + mc_sb(dst, 230, 115) + mc_sb(dst, 231, 10) in
  let c58 = mc_sb(dst, 232, 0) in
  232 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28 + c29 + c30 + c31 + c32 + c33 + c34 + c35 + c36 + c37 + c38 + c39 + c40 + c41 + c42 + c43 + c44 + c45 + c46 + c47 + c48 + c49 + c50 + c51 + c52 + c53 + c54 + c55 + c56 + c57 + c58) & 0);

/// Writes invalid-mode prefix test fixture canonical-public-health-x into dst.
effect(mmap) fn mc_im_bad_prefix(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 99) + mc_sb(dst, 1, 97) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 99) + mc_sb(dst, 7, 97) in
  let c2 = mc_sb(dst, 8, 108) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 117) in
  let c3 = mc_sb(dst, 12, 98) + mc_sb(dst, 13, 108) + mc_sb(dst, 14, 105) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 104) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 104) + mc_sb(dst, 23, 45) in
  let c6 = mc_sb(dst, 24, 120) + mc_sb(dst, 25, 0) in
  25 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Writes unknown-mode test fixture nonexistent-mode into dst.
effect(mmap) fn mc_im_bad_unknown(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 110) + mc_sb(dst, 1, 111) + mc_sb(dst, 2, 110) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 120) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 116) in
  let c2 = mc_sb(dst, 8, 101) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 109) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 100) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 0) in
  16 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes malformed-digits test fixture 123abc into dst.
effect(mmap) fn mc_im_bad_digits(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 49) + mc_sb(dst, 1, 50) + mc_sb(dst, 2, 51) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 98) + mc_sb(dst, 5, 99) + mc_sb(dst, 6, 0) in
  6 + ((c0 + c1) & 0);


/// Maps a NUL-terminated ru-ingress mode name to its numeric id (1..12 or 0).
effect(mmap) fn mc_ingress_mode_id(p:int) -> int =
  mc_eq_im_1(p) == 1 ? 1 :
  mc_eq_im_2(p) == 1 ? 2 :
  mc_eq_im_3(p) == 1 ? 3 :
  mc_eq_im_4(p) == 1 ? 4 :
  mc_eq_im_5(p) == 1 ? 5 :
  mc_eq_im_6(p) == 1 ? 6 :
  mc_eq_im_7(p) == 1 ? 7 :
  mc_eq_im_8(p) == 1 ? 8 :
  mc_eq_im_9(p) == 1 ? 9 :
  mc_eq_im_10(p) == 1 ? 10 :
  mc_eq_im_11(p) == 1 ? 11 :
  mc_eq_im_12(p) == 1 ? 12 : 0;

/// Returns the minimum stamp TTL in seconds for ru-ingress mode id.
effect(mmap) fn mc_ingress_ttl(mid:int) -> int =
  mid == 1 ? 300 : mid == 2 ? 300 : mid == 3 ? 1800 : mid == 4 ? 300 :
  mid == 5 ? 300 : mid == 6 ? 1800 : mid == 7 ? 1800 : mid == 8 ? 82800 :
  mid == 9 ? 1800 : mid == 10 ? 1800 : mid == 11 ? 300 : mid == 12 ? 82800 : 0;

/// Writes the /run/ru-ingress-gs/*.stamp path for mode id into dst.
effect(mmap) fn mc_im_fill_stamp(dst:int, mid:int) -> int =
  mid == 1 ? mc_im_stamp_1(dst) : mid == 2 ? mc_im_stamp_2(dst) :
  mid == 3 ? mc_im_stamp_3(dst) : mid == 4 ? mc_im_stamp_4(dst) :
  mid == 5 ? mc_im_stamp_5(dst) : mid == 6 ? mc_im_stamp_6(dst) :
  mid == 7 ? mc_im_stamp_7(dst) : mid == 8 ? mc_im_stamp_8(dst) :
  mid == 9 ? mc_im_stamp_9(dst) : mid == 10 ? mc_im_stamp_10(dst) :
  mid == 11 ? mc_im_stamp_11(dst) : mid == 12 ? mc_im_stamp_12(dst) : 0;

/// Emits one reversed base-10 digit during unsigned 64-bit integer formatting.
effect(mmap) fn mc_fmt_u64_step(acc:int, i:int, cfg:int) -> int =
  let pos = acc & 63 in
  let v = acc >> 6 in
  (i > 0 && v == 0) ? acc : (
    let q = v / 10 in
    let d = v - q * 10 in
    let u = mc_sb(cfg, pos, 48 + d) in
    ((q << 6) | (pos + 1 + (u & 0)))
  );

/// Swaps one byte pair while reversing formatted digits in place.
effect(mmap) fn mc_rev_step(acc:int, i:int, cfg:int) -> int =
  let src = cfg in
  let dst = cfg + 256 in
  let u = mc_sb(dst, i, mc_ub(src, acc - 1 - i)) in
  acc + (u & 0);

/// Formats unsigned 64-bit integer v as decimal ASCII into dst.
effect(mmap) fn mc_fmt_u64(v:int, tmp:int, dst:int) -> int =
  let vv = v < 0 ? 0 : v in
  let st = iterate(mc_fmt_u64_step, 20, vv << 6, tmp) in
  let n = st & 63 in
  let u = n > 0 ? iterate(mc_rev_step, n, n, tmp) : 0 in
  let z = mc_sb(dst, n, 0) in
  n + ((u + z) & 0);

/// Accumulates one decimal digit while parsing an unsigned 64-bit integer.
effect(mmap) fn mc_parse_u64_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let c = mc_ub(cfg, i) in
    (c == 10 || c == 13 || c == 0) ? (0 - 2 - acc) :
    (c < 48 || c > 57) ? (0 - 1) :
    acc * 10 + (c - 48)
  );

/// Parses a decimal ASCII unsigned 64-bit integer of length n from buf.
effect(mmap) fn mc_parse_u64(b:int, n:int) -> int =
  n <= 0 ? (0 - 1) : (
    let c0 = mc_ub(b, 0) in
    (c0 < 48 || c0 > 57) ? (0 - 1) : (
      let lim = n > 20 ? 20 : n in
      let r = iterate(mc_parse_u64_step, lim, 0, b) in
      r == (0 - 1) ? (0 - 1) : r < (0 - 1) ? (0 - 2 - r) : r
    )
  );

/// Reads the persisted timestamp from the mode stamp file, returning 0 on miss.
effect(mmap, openat, read, close, fs_ro) fn mc_read_stamp(path_ptr:int, buf:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, 31) in
    let cl = sys_close(fd) in
    n <= 0 ? (0 - 1) : mc_parse_u64(buf, n)
  );

/// Persists the current timestamp into the mode stamp file.
effect(mmap, openat, write, close, fs_rw) fn mc_write_stamp(path_ptr:int, ts:int, tmp:int, dst:int) -> int =
  let n = mc_fmt_u64(ts, tmp, tmp + 256) in
  let u = mc_sb(dst, n, 10) in
  let fd = sys_openat(0 - 100, path_ptr, 131649, 420) in
  fd < 0 ? (0 - 1) : (
    let w = sys_write(fd, dst, n + 1 + (u & 0)) in
    let cl = sys_close(fd) in
    w == n + 1 ? 0 : (0 - 1)
  );

/// Checks a single ru-ingress mode id match in selftest.
effect(mmap) fn mc_chk_im(b:int, mid:int, nlen:int) -> int =
  mc_ingress_mode_id(b) == mid && mc_ingress_ttl(mid) > 0 && nlen > 0 ? 0 : 1;

/// Checks whether mode string p equals tcpmss-clamp.
effect(mmap) fn mc_eq_s2_tcpmss(p:int) -> int =
  mc_ub(p, 0) == 116 && mc_ub(p, 1) == 99 && mc_ub(p, 2) == 112 && mc_ub(p, 3) == 109 && mc_ub(p, 4) == 115 && mc_ub(p, 5) == 115 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 99 && mc_ub(p, 8) == 108 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 109 && mc_ub(p, 11) == 112 && mc_ub(p, 12) == 0 ? 1 : 0;

/// Checks whether mode string p equals wg-guard.
effect(mmap) fn mc_eq_s2_wgguard(p:int) -> int =
  mc_ub(p, 0) == 119 && mc_ub(p, 1) == 103 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 103 && mc_ub(p, 4) == 117 && mc_ub(p, 5) == 97 && mc_ub(p, 6) == 114 && mc_ub(p, 7) == 100 && mc_ub(p, 8) == 0 ? 1 : 0;

/// Checks whether mode string p equals telephony-nat.
effect(mmap) fn mc_eq_s2_telnat(p:int) -> int =
  mc_ub(p, 0) == 116 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 108 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 112 && mc_ub(p, 5) == 104 && mc_ub(p, 6) == 111 && mc_ub(p, 7) == 110 && mc_ub(p, 8) == 121 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 110 && mc_ub(p, 11) == 97 && mc_ub(p, 12) == 116 && mc_ub(p, 13) == 0 ? 1 : 0;

/// Writes the Stage 2 DRY_RUN output line for tcpmss-clamp into dst.
effect(mmap) fn mc_s2_out_tcpmss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 99) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 109) in
  let c3 = mc_sb(dst, 12, 115) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 108) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 109) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 118) + mc_sb(dst, 22, 52) + mc_sb(dst, 23, 95) in
  let c6 = mc_sb(dst, 24, 112) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 61) in
  let c8 = mc_sb(dst, 32, 48) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 118) + mc_sb(dst, 35, 54) in
  let c9 = mc_sb(dst, 36, 95) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 101) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 116) in
  let c11 = mc_sb(dst, 44, 61) + mc_sb(dst, 45, 48) + mc_sb(dst, 46, 10) in
  let c12 = mc_sb(dst, 47, 0) in
  47 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Writes the Stage 2 DRY_RUN output line for wg-guard into dst.
effect(mmap) fn mc_s2_out_wgguard(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 119) + mc_sb(dst, 9, 103) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 103) in
  let c3 = mc_sb(dst, 12, 117) + mc_sb(dst, 13, 97) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 100) in
  let c4 = mc_sb(dst, 16, 32) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 102) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 61) + mc_sb(dst, 21, 47) + mc_sb(dst, 22, 101) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 47) + mc_sb(dst, 26, 109) + mc_sb(dst, 27, 121) in
  let c7 = mc_sb(dst, 28, 118) + mc_sb(dst, 29, 112) + mc_sb(dst, 30, 110) + mc_sb(dst, 31, 47) in
  let c8 = mc_sb(dst, 32, 119) + mc_sb(dst, 33, 103) + mc_sb(dst, 34, 45) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 117) + mc_sb(dst, 37, 97) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 100) in
  let c10 = mc_sb(dst, 40, 46) + mc_sb(dst, 41, 106) + mc_sb(dst, 42, 115) + mc_sb(dst, 43, 111) in
  let c11 = mc_sb(dst, 44, 110) + mc_sb(dst, 45, 32) + mc_sb(dst, 46, 112) + mc_sb(dst, 47, 111) in
  let c12 = mc_sb(dst, 48, 114) + mc_sb(dst, 49, 116) + mc_sb(dst, 50, 61) + mc_sb(dst, 51, 52) in
  let c13 = mc_sb(dst, 52, 52) + mc_sb(dst, 53, 51) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 116) + mc_sb(dst, 57, 97) + mc_sb(dst, 58, 108) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 95) + mc_sb(dst, 61, 101) + mc_sb(dst, 62, 120) + mc_sb(dst, 63, 105) in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 115) + mc_sb(dst, 66, 61) + mc_sb(dst, 67, 48) in
  let c17 = mc_sb(dst, 68, 10) in
  let c18 = mc_sb(dst, 69, 0) in
  69 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Writes the Stage 2 DRY_RUN output line for telephony-nat into dst.
effect(mmap) fn mc_s2_out_telnat(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 108) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 112) + mc_sb(dst, 13, 104) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 110) in
  let c4 = mc_sb(dst, 16, 121) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 110) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 116) + mc_sb(dst, 21, 32) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 99) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 105) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 110) in
  let c7 = mc_sb(dst, 28, 61) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 112) + mc_sb(dst, 31, 112) in
  let c8 = mc_sb(dst, 32, 108) + mc_sb(dst, 33, 121) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 114) + mc_sb(dst, 38, 103) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 116) + mc_sb(dst, 41, 61) + mc_sb(dst, 42, 49) + mc_sb(dst, 43, 48) in
  let c11 = mc_sb(dst, 44, 46) + mc_sb(dst, 45, 54) + mc_sb(dst, 46, 54) + mc_sb(dst, 47, 46) in
  let c12 = mc_sb(dst, 48, 48) + mc_sb(dst, 49, 46) + mc_sb(dst, 50, 50) + mc_sb(dst, 51, 48) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 119) + mc_sb(dst, 54, 97) + mc_sb(dst, 55, 110) in
  let c14 = mc_sb(dst, 56, 61) + mc_sb(dst, 57, 101) + mc_sb(dst, 58, 110) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 51) + mc_sb(dst, 61, 32) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 117) in
  let c16 = mc_sb(dst, 64, 98) + mc_sb(dst, 65, 61) + mc_sb(dst, 66, 117) + mc_sb(dst, 67, 110) in
  let c17 = mc_sb(dst, 68, 115) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 116) + mc_sb(dst, 71, 32) in
  let c18 = mc_sb(dst, 72, 116) + mc_sb(dst, 73, 117) + mc_sb(dst, 74, 110) + mc_sb(dst, 75, 61) in
  let c19 = mc_sb(dst, 76, 119) + mc_sb(dst, 77, 103) + mc_sb(dst, 78, 48) + mc_sb(dst, 79, 10) in
  let c20 = mc_sb(dst, 80, 0) in
  80 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// Writes the Stage 2 wg-guard JSON test fixture into dst.
effect(mmap) fn mc_s2_fix_wg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 123) + mc_sb(dst, 1, 34) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 97) + mc_sb(dst, 5, 110) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 105) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 95) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 111) in
  let c3 = mc_sb(dst, 12, 114) + mc_sb(dst, 13, 116) + mc_sb(dst, 14, 34) + mc_sb(dst, 15, 58) in
  let c4 = mc_sb(dst, 16, 32) + mc_sb(dst, 17, 53) + mc_sb(dst, 18, 49) + mc_sb(dst, 19, 56) in
  let c5 = mc_sb(dst, 20, 50) + mc_sb(dst, 21, 48) + mc_sb(dst, 22, 44) + mc_sb(dst, 23, 32) in
  let c6 = mc_sb(dst, 24, 34) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 116) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 95) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 120) + mc_sb(dst, 33, 105) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 115) in
  let c9 = mc_sb(dst, 36, 34) + mc_sb(dst, 37, 58) + mc_sb(dst, 38, 32) + mc_sb(dst, 39, 91) in
  let c10 = mc_sb(dst, 40, 34) + mc_sb(dst, 41, 49) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 50) in
  let c11 = mc_sb(dst, 44, 46) + mc_sb(dst, 45, 51) + mc_sb(dst, 46, 46) + mc_sb(dst, 47, 52) in
  let c12 = mc_sb(dst, 48, 34) + mc_sb(dst, 49, 44) + mc_sb(dst, 50, 32) + mc_sb(dst, 51, 34) in
  let c13 = mc_sb(dst, 52, 98) + mc_sb(dst, 53, 97) + mc_sb(dst, 54, 100) + mc_sb(dst, 55, 34) in
  let c14 = mc_sb(dst, 56, 44) + mc_sb(dst, 57, 32) + mc_sb(dst, 58, 34) + mc_sb(dst, 59, 53) in
  let c15 = mc_sb(dst, 60, 46) + mc_sb(dst, 61, 54) + mc_sb(dst, 62, 46) + mc_sb(dst, 63, 55) in
  let c16 = mc_sb(dst, 64, 46) + mc_sb(dst, 65, 56) + mc_sb(dst, 66, 34) + mc_sb(dst, 67, 93) in
  let c17 = mc_sb(dst, 68, 125) in
  let c18 = mc_sb(dst, 69, 0) in
  69 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Writes the Stage 2 key-value config test fixture into dst.
effect(mmap) fn mc_s2_fix_kv(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 35) + mc_sb(dst, 1, 32) + mc_sb(dst, 2, 99) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 109) + mc_sb(dst, 5, 109) + mc_sb(dst, 6, 101) + mc_sb(dst, 7, 110) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 10) + mc_sb(dst, 10, 84) + mc_sb(dst, 11, 69) in
  let c3 = mc_sb(dst, 12, 76) + mc_sb(dst, 13, 95) + mc_sb(dst, 14, 84) + mc_sb(dst, 15, 65) in
  let c4 = mc_sb(dst, 16, 82) + mc_sb(dst, 17, 71) + mc_sb(dst, 18, 69) + mc_sb(dst, 19, 84) in
  let c5 = mc_sb(dst, 20, 61) + mc_sb(dst, 21, 49) + mc_sb(dst, 22, 48) + mc_sb(dst, 23, 46) in
  let c6 = mc_sb(dst, 24, 54) + mc_sb(dst, 25, 54) + mc_sb(dst, 26, 46) + mc_sb(dst, 27, 48) in
  let c7 = mc_sb(dst, 28, 46) + mc_sb(dst, 29, 50) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 10) in
  let c8 = mc_sb(dst, 32, 84) + mc_sb(dst, 33, 69) + mc_sb(dst, 34, 76) + mc_sb(dst, 35, 95) in
  let c9 = mc_sb(dst, 36, 80) + mc_sb(dst, 37, 85) + mc_sb(dst, 38, 66) + mc_sb(dst, 39, 76) in
  let c10 = mc_sb(dst, 40, 73) + mc_sb(dst, 41, 67) + mc_sb(dst, 42, 61) + mc_sb(dst, 43, 34) in
  let c11 = mc_sb(dst, 44, 49) + mc_sb(dst, 45, 46) + mc_sb(dst, 46, 50) + mc_sb(dst, 47, 46) in
  let c12 = mc_sb(dst, 48, 51) + mc_sb(dst, 49, 46) + mc_sb(dst, 50, 52) + mc_sb(dst, 51, 34) in
  let c13 = mc_sb(dst, 52, 10) in
  let c14 = mc_sb(dst, 53, 0) in
  53 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14) & 0);

/// Writes the Stage 2 ip-route device test fixture into dst.
effect(mmap) fn mc_s2_fix_dev(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 100) + mc_sb(dst, 1, 101) + mc_sb(dst, 2, 102) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 117) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 116) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 118) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 49) + mc_sb(dst, 13, 46) + mc_sb(dst, 14, 49) + mc_sb(dst, 15, 46) in
  let c4 = mc_sb(dst, 16, 49) + mc_sb(dst, 17, 46) + mc_sb(dst, 18, 49) + mc_sb(dst, 19, 32) in
  let c5 = mc_sb(dst, 20, 100) + mc_sb(dst, 21, 101) + mc_sb(dst, 22, 118) + mc_sb(dst, 23, 32) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 110) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 51) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 112) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 111) in
  let c8 = mc_sb(dst, 32, 116) + mc_sb(dst, 33, 111) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 115) in
  let c9 = mc_sb(dst, 36, 116) + mc_sb(dst, 37, 97) + mc_sb(dst, 38, 116) + mc_sb(dst, 39, 105) in
  let c10 = mc_sb(dst, 40, 99) + mc_sb(dst, 41, 10) in
  let c11 = mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes the Stage 2 nftables handle test fixture into dst.
effect(mmap) fn mc_s2_fix_nft(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 117) + mc_sb(dst, 1, 100) + mc_sb(dst, 2, 112) + mc_sb(dst, 3, 32) in
  let c1 = mc_sb(dst, 4, 100) + mc_sb(dst, 5, 112) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 114) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 32) + mc_sb(dst, 10, 53) + mc_sb(dst, 11, 48) in
  let c3 = mc_sb(dst, 12, 54) + mc_sb(dst, 13, 48) + mc_sb(dst, 14, 32) + mc_sb(dst, 15, 100) in
  let c4 = mc_sb(dst, 16, 110) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 32) in
  let c5 = mc_sb(dst, 20, 116) + mc_sb(dst, 21, 111) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 49) in
  let c6 = mc_sb(dst, 24, 48) + mc_sb(dst, 25, 46) + mc_sb(dst, 26, 54) + mc_sb(dst, 27, 54) in
  let c7 = mc_sb(dst, 28, 46) + mc_sb(dst, 29, 48) + mc_sb(dst, 30, 46) + mc_sb(dst, 31, 49) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 35) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 104) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 110) + mc_sb(dst, 38, 100) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 52) + mc_sb(dst, 43, 50) in
  let c11 = mc_sb(dst, 44, 10) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 100) + mc_sb(dst, 47, 112) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 100) + mc_sb(dst, 50, 112) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 114) + mc_sb(dst, 53, 116) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 53) in
  let c14 = mc_sb(dst, 56, 51) + mc_sb(dst, 57, 32) + mc_sb(dst, 58, 97) + mc_sb(dst, 59, 99) in
  let c15 = mc_sb(dst, 60, 99) + mc_sb(dst, 61, 101) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 116) in
  let c16 = mc_sb(dst, 64, 32) + mc_sb(dst, 65, 35) + mc_sb(dst, 66, 32) + mc_sb(dst, 67, 104) in
  let c17 = mc_sb(dst, 68, 97) + mc_sb(dst, 69, 110) + mc_sb(dst, 70, 100) + mc_sb(dst, 71, 108) in
  let c18 = mc_sb(dst, 72, 101) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 57) + mc_sb(dst, 75, 57) in
  let c19 = mc_sb(dst, 76, 10) in
  let c20 = mc_sb(dst, 77, 0) in
  77 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// Writes JSON key transit_port into dst.
effect(mmap) fn mc_s2_key_tport(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 116) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 115) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 116) + mc_sb(dst, 7, 95) in
  let c2 = mc_sb(dst, 8, 112) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Writes JSON key stale_exits into dst.
effect(mmap) fn mc_s2_key_sexits(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 115) + mc_sb(dst, 1, 116) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 108) in
  let c1 = mc_sb(dst, 4, 101) + mc_sb(dst, 5, 95) + mc_sb(dst, 6, 101) + mc_sb(dst, 7, 120) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 116) + mc_sb(dst, 10, 115) in
  let c3 = mc_sb(dst, 11, 0) in
  11 + ((c0 + c1 + c2 + c3) & 0);

/// Writes KV key TEL_TARGET into dst.
effect(mmap) fn mc_s2_key_telt(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 84) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 65) + mc_sb(dst, 6, 82) + mc_sb(dst, 7, 71) in
  let c2 = mc_sb(dst, 8, 69) + mc_sb(dst, 9, 84) in
  let c3 = mc_sb(dst, 10, 0) in
  10 + ((c0 + c1 + c2 + c3) & 0);

/// Writes route delimiter ' dev ' into dst.
effect(mmap) fn mc_s2_key_dev(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 32) + mc_sb(dst, 1, 100) + mc_sb(dst, 2, 101) + mc_sb(dst, 3, 118) in
  let c1 = mc_sb(dst, 4, 32) in
  let c2 = mc_sb(dst, 5, 0) in
  5 + ((c0 + c1 + c2) & 0);

/// Writes nftables keyword dnat into dst.
effect(mmap) fn mc_s2_key_dnat(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 100) + mc_sb(dst, 1, 110) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 116) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Writes port literal 5060 into dst.
effect(mmap) fn mc_s2_key_5060(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 53) + mc_sb(dst, 1, 48) + mc_sb(dst, 2, 54) + mc_sb(dst, 3, 48) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Writes nftables handle prefix '# handle ' into dst.
effect(mmap) fn mc_s2_key_hdl(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 35) + mc_sb(dst, 1, 32) + mc_sb(dst, 2, 104) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 100) + mc_sb(dst, 6, 108) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 32) in
  let c3 = mc_sb(dst, 9, 0) in
  9 + ((c0 + c1 + c2 + c3) & 0);

/// Writes expected wg-guard port fixture 51820 into dst.
effect(mmap) fn mc_s2_exp_51820(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 53) + mc_sb(dst, 1, 49) + mc_sb(dst, 2, 56) + mc_sb(dst, 3, 50) in
  let c1 = mc_sb(dst, 4, 48) in
  let c2 = mc_sb(dst, 5, 0) in
  5 + ((c0 + c1 + c2) & 0);

/// Writes expected TEL_TARGET fixture 10.66.0.20 into dst.
effect(mmap) fn mc_s2_exp_telt(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 49) + mc_sb(dst, 1, 48) + mc_sb(dst, 2, 46) + mc_sb(dst, 3, 54) in
  let c1 = mc_sb(dst, 4, 54) + mc_sb(dst, 5, 46) + mc_sb(dst, 6, 48) + mc_sb(dst, 7, 46) in
  let c2 = mc_sb(dst, 8, 50) + mc_sb(dst, 9, 48) in
  let c3 = mc_sb(dst, 10, 0) in
  10 + ((c0 + c1 + c2 + c3) & 0);

/// Writes expected route device fixture ens3 into dst.
effect(mmap) fn mc_s2_exp_ens3(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 101) + mc_sb(dst, 1, 110) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 51) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Writes expected nftables handle fixture 42 into dst.
effect(mmap) fn mc_s2_exp_42(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 52) + mc_sb(dst, 1, 50) in
  let c1 = mc_sb(dst, 2, 0) in
  2 + ((c0 + c1) & 0);

/// Writes the Stage 2 ru-ingress selftest success banner into dst.
effect(mmap) fn mc_s2_st_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 50) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 109) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 100) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 61) in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 61) + mc_sb(dst, 62, 51) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 112) + mc_sb(dst, 65, 97) + mc_sb(dst, 66, 114) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 101) + mc_sb(dst, 69, 114) + mc_sb(dst, 70, 115) + mc_sb(dst, 71, 61) in
  let c18 = mc_sb(dst, 72, 52) + mc_sb(dst, 73, 10) in
  let c19 = mc_sb(dst, 74, 0) in
  74 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Compares one byte pair of two NUL-terminated strings in an iterate step.
effect(mmap) fn mc_cstr_eq_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let a = mc_u64(cfg, 0) in
    let b = mc_u64(cfg, 8) in
    let ca = mc_ub(a, i) in
    let cb = mc_ub(b, i) in
    ca != cb ? (0 - 1) : ca == 0 ? 1 : 0
  );

/// Compares two NUL-terminated C strings for exact equality.
effect(mmap) fn mc_cstr_eq(a:int, b:int, cfg:int) -> int =
  let u0 = mc_put64(cfg, 0, a) in
  let u1 = mc_put64(cfg, 8, b) in
  let r = iterate(mc_cstr_eq_step, 128, (u0 + u1) & 0, cfg) in
  r == 1 ? 1 : 0;

/// Returns 1 if ASCII byte c is a decimal digit ('0'..'9'), else 0.
effect(mmap) fn mc_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Advances IPv4 dotted-quad validation by one character.
effect(mmap) fn mc_ipv4_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let oct = acc & 7 in
    let dig = (acc >> 3) & 7 in
    let val = acc >> 6 in
    let c = mc_ub(p, i) in
    c == 0 ? (0 - 2 - acc) :
    c == 46 ? ((dig == 0 || oct >= 3 || val > 255) ? (0 - 1) : (oct + 1)) :
    mc_is_digit(c) == 1 ? (
      let nv = val * 10 + (c - 48) in
      (dig >= 3 || nv > 255) ? (0 - 1) : ((nv << 6) | ((dig + 1) << 3) | oct)
    ) : (0 - 1)
  );

/// Validates that len bytes at p form a syntactically valid dotted-quad IPv4 address.
effect(mmap) fn mc_is_valid_ipv4(p:int, len:int) -> int =
  (len < 7 || len > 15) ? 0 : (
    let r = iterate(mc_ipv4_step, len, 0, p) in
    let st = r < (0 - 1) ? (0 - 2 - r) : r in
    r == (0 - 1) ? 0 : ((st & 7) == 3 && ((st >> 3) & 7) > 0 && (st >> 6) <= 255) ? 1 : 0
  );

/// Compares one byte during fixed-position substring matching.
effect(mmap) fn mc_match_at_step(acc:int, i:int, cfg:int) -> int =
  acc != 1 ? acc : (
    let hay = mc_u64(cfg, 0) in
    let ndl = mc_u64(cfg, 8) in
    mc_ub(hay, i) == mc_ub(ndl, i) ? 1 : 0
  );

/// Checks whether ndl of length nlen matches at the start of hay.
effect(mmap) fn mc_match_at(hay:int, ndl:int, nlen:int, cfg:int) -> int =
  let u0 = mc_put64(cfg, 0, hay) in
  let u1 = mc_put64(cfg, 8, ndl) in
  iterate(mc_match_at_step, nlen, 1 + ((u0 + u1) & 0), cfg);

/// Advances substring search by one offset in hay.
effect(mmap) fn mc_find_sub_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let hay = mc_u64(cfg, 16) in
    let ndl = mc_u64(cfg, 24) in
    let nlen = mc_u64(cfg, 32) in
    mc_match_at(hay + i, ndl, nlen, cfg) == 1 ? i : (0 - 1)
  );

/// Finds the first occurrence of ndl (nlen) inside hay (hlen), or -1.
effect(mmap) fn mc_find_sub(hay:int, hlen:int, ndl:int, nlen:int, cfg:int) -> int =
  (nlen <= 0 || hlen < nlen) ? (0 - 1) : (
    let u0 = mc_put64(cfg, 16, hay) in
    let u1 = mc_put64(cfg, 24, ndl) in
    let u2 = mc_put64(cfg, 32, nlen) in
    let lim = hlen - nlen + 1 in
    iterate(mc_find_sub_step, lim > 256 ? 256 : lim, (0 - 1) + ((u0 + u1 + u2) & 0), cfg)
  );

/// Copies one contiguous ASCII digit byte into dst.
effect(mmap) fn mc_copy_digits_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let src = mc_u64(cfg, 0) in
    let dst = mc_u64(cfg, 8) in
    let c = mc_ub(src, i) in
    mc_is_digit(c) == 1 ? (let u = mc_sb(dst, acc, c) in acc + 1 + (u & 0)) : (0 - 2 - acc)
  );

/// Copies up to maxn leading decimal digits from src to dst and NUL-terminates.
effect(mmap) fn mc_copy_digits(src:int, dst:int, maxn:int, cfg:int) -> int =
  let u0 = mc_put64(cfg, 0, src) in
  let u1 = mc_put64(cfg, 8, dst) in
  let r = iterate(mc_copy_digits_step, maxn, (u0 + u1) & 0, cfg) in
  let n = r < (0 - 1) ? (0 - 2 - r) : r in
  let z = mc_sb(dst, n, 0) in
  n + (z & 0);

/// Skips one JSON/KV separator byte (space, tab, colon, or quote).
effect(mmap) fn mc_skip_sep_step(acc:int, i:int, src:int) -> int =
  acc < 0 ? acc : (
    let c = mc_ub(src, i) in
    (c == 32 || c == 9 || c == 10 || c == 13 || c == 58 || c == 34) ? (acc + 1) : (0 - 2 - acc)
  );

/// Returns the offset of the first non-separator byte within maxn bytes of src.
effect(mmap) fn mc_skip_sep(src:int, maxn:int) -> int =
  let r = iterate(mc_skip_sep_step, maxn, 0, src) in
  r < (0 - 1) ? (0 - 2 - r) : r;

/// Copies one token byte until whitespace or delimiter.
effect(mmap) fn mc_copy_tok_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let src = mc_u64(cfg, 0) in
    let dst = mc_u64(cfg, 8) in
    let c = mc_ub(src, i) in
    (c == 0 || c == 10 || c == 13 || c == 32 || c == 9 || c == 34 || c == 39) ? (0 - 2 - acc) :
    (let u = mc_sb(dst, acc, c) in acc + 1 + (u & 0))
  );

/// Copies up to maxn token bytes from src to dst and NUL-terminates.
effect(mmap) fn mc_copy_tok(src:int, dst:int, maxn:int, cfg:int) -> int =
  let u0 = mc_put64(cfg, 0, src) in
  let u1 = mc_put64(cfg, 8, dst) in
  let r = iterate(mc_copy_tok_step, maxn, (u0 + u1) & 0, cfg) in
  let n = r < (0 - 1) ? (0 - 2 - r) : r in
  let z = mc_sb(dst, n, 0) in
  n + (z & 0);

/// Scans one byte while counting valid IPv4 entries in stale_exits.
effect(mmap) fn mc_wg_count_step(acc:int, i:int, cfg:int) -> int =
  let st = acc & 3 in
  let pos = (acc >> 2) & 63 in
  let cnt = acc >> 8 in
  let src = mc_u64(cfg, 0) in
  let tmp = mc_u64(cfg, 8) in
  let c = mc_ub(src, i) in
  st == 2 ? acc :
  st == 0 ? (
    c == 93 ? ((cnt << 8) | 2) :
    c == 34 ? ((cnt << 8) | 1) : acc
  ) : (
    c == 34 ? (
      let z = mc_sb(tmp, pos, 0) in
      let ok = mc_is_valid_ipv4(tmp + (z & 0), pos) in
      ((cnt + ok) << 8)
    ) : (
      let u = pos < 31 ? mc_sb(tmp, pos, c) : 0 in
      let np = pos < 31 ? (pos + 1) : pos in
      ((cnt << 8) | (np << 2) | 1) + (u & 0)
    )
  );

/// Parses transit_port and valid stale_exits count from a wg-guard JSON payload.
effect(mmap) fn mc_parse_wg_guard_json(json:int, jlen:int, key_p:int, key_e:int, port_out:int, tmp:int, cfg:int) -> int =
  let tp = mc_find_sub(json, jlen, key_p, 12, cfg) in
  let pskip = tp >= 0 ? mc_skip_sep(json + tp + 13, 16) : 0 in
  let pn = tp >= 0 ? mc_copy_digits(json + tp + 13 + pskip, port_out, 8, cfg) : 0 in
  let se = mc_find_sub(json, jlen, key_e, 11, cfg) in
  let u0 = mc_put64(cfg, 0, json + (se >= 0 ? se + 14 : 0)) in
  let u1 = mc_put64(cfg, 8, tmp) in
  let r = se >= 0 ? iterate(mc_wg_count_step, 128, (u0 + u1) & 0, cfg) : 0 in
  (r >> 8) + (pn & 0);

/// Extracts the trimmed value for key from a line-oriented key-value config.
effect(mmap) fn mc_parse_kv_val(txt:int, tlen:int, key:int, klen:int, out:int, cfg:int) -> int =
  let pos = mc_find_sub(txt, tlen, key, klen, cfg) in
  pos < 0 ? 0 : mc_copy_tok(txt + pos + klen + 1, out, 63, cfg);

/// Extracts the network interface name following ' dev ' from an ip-route line.
effect(mmap) fn mc_extract_dev_gs(line:int, llen:int, key_d:int, out:int, cfg:int) -> int =
  let pos = mc_find_sub(line, llen, key_d, 5, cfg) in
  pos < 0 ? 0 : mc_copy_tok(line + pos + 5, out, 31, cfg);

/// Extracts the nftables rule handle matching dnat and port 5060.
effect(mmap) fn mc_extract_nft_h1(txt:int, tlen:int, key_dnat:int, key_5060:int, key_hdl:int, out:int, cfg:int) -> int =
  let pd = mc_find_sub(txt, tlen, key_dnat, 4, cfg) in
  let p5 = mc_find_sub(txt, tlen, key_5060, 4, cfg) in
  let ph = mc_find_sub(txt, tlen, key_hdl, 9, cfg) in
  (pd < 0 || p5 < 0 || ph < 0) ? 0 : (
    let n = mc_copy_digits(txt + ph + 9, out, 16, cfg) in
    n > 0 ? 1 : 0
  );

/// Checks whether mode string p equals telegram-routes.
effect(mmap) fn mc_eq_s3_tg(p:int) -> int =
  mc_ub(p, 0) == 116 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 108 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 103 && mc_ub(p, 5) == 114 && mc_ub(p, 6) == 97 && mc_ub(p, 7) == 109 && mc_ub(p, 8) == 45 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 111 && mc_ub(p, 11) == 117 && mc_ub(p, 12) == 116 && mc_ub(p, 13) == 101 && mc_ub(p, 14) == 115 && mc_ub(p, 15) == 0 ? 1 : 0;

/// Checks whether mode string p equals reality-forward-ru2.
effect(mmap) fn mc_eq_s3_rf(p:int) -> int =
  mc_ub(p, 0) == 114 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 121 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 102 && mc_ub(p, 9) == 111 && mc_ub(p, 10) == 114 && mc_ub(p, 11) == 119 && mc_ub(p, 12) == 97 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 100 && mc_ub(p, 15) == 45 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 117 && mc_ub(p, 18) == 50 && mc_ub(p, 19) == 0 ? 1 : 0;

/// Checks whether mode string p equals health-monitor.
effect(mmap) fn mc_eq_s3_hm(p:int) -> int =
  mc_ub(p, 0) == 104 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 116 && mc_ub(p, 5) == 104 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 109 && mc_ub(p, 8) == 111 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 105 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 111 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Checks whether NUL-terminated flag p equals --cfg.
effect(mmap) fn mc_eq_flag_cfg(p:int) -> int =
  mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 99 && mc_ub(p, 3) == 102 && mc_ub(p, 4) == 103 && mc_ub(p, 5) == 0 ? 1 : 0;

/// Writes the Stage 3 DRY_RUN output line for telegram-routes into dst.
effect(mmap) fn mc_s3_out_tg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 108) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 114) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 114) + mc_sb(dst, 18, 111) + mc_sb(dst, 19, 117) in
  let c5 = mc_sb(dst, 20, 116) + mc_sb(dst, 21, 101) + mc_sb(dst, 22, 115) + mc_sb(dst, 23, 32) in
  let c6 = mc_sb(dst, 24, 118) + mc_sb(dst, 25, 52) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 55) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 118) + mc_sb(dst, 30, 54) + mc_sb(dst, 31, 61) in
  let c8 = mc_sb(dst, 32, 53) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 114) + mc_sb(dst, 35, 117) in
  let c9 = mc_sb(dst, 36, 108) + mc_sb(dst, 37, 101) + mc_sb(dst, 38, 115) + mc_sb(dst, 39, 95) in
  let c10 = mc_sb(dst, 40, 112) + mc_sb(dst, 41, 114) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 101) + mc_sb(dst, 45, 110) + mc_sb(dst, 46, 116) + mc_sb(dst, 47, 61) in
  let c12 = mc_sb(dst, 48, 48) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 99) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 110) + mc_sb(dst, 53, 102) + mc_sb(dst, 54, 108) + mc_sb(dst, 55, 105) in
  let c14 = mc_sb(dst, 56, 99) + mc_sb(dst, 57, 116) + mc_sb(dst, 58, 115) + mc_sb(dst, 59, 61) in
  let c15 = mc_sb(dst, 60, 48) + mc_sb(dst, 61, 32) + mc_sb(dst, 62, 105) + mc_sb(dst, 63, 112) in
  let c16 = mc_sb(dst, 64, 54) + mc_sb(dst, 65, 95) + mc_sb(dst, 66, 114) + mc_sb(dst, 67, 101) in
  let c17 = mc_sb(dst, 68, 106) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 99) + mc_sb(dst, 71, 116) in
  let c18 = mc_sb(dst, 72, 61) + mc_sb(dst, 73, 48) + mc_sb(dst, 74, 10) in
  let c19 = mc_sb(dst, 75, 0) in
  75 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Writes the Stage 3 DRY_RUN output line for reality-forward-ru2 into dst.
effect(mmap) fn mc_s3_out_rf(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 116) + mc_sb(dst, 14, 121) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 102) + mc_sb(dst, 17, 111) + mc_sb(dst, 18, 114) + mc_sb(dst, 19, 119) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 114) + mc_sb(dst, 22, 100) + mc_sb(dst, 23, 45) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 117) + mc_sb(dst, 26, 50) + mc_sb(dst, 27, 32) in
  let c7 = mc_sb(dst, 28, 97) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 110) + mc_sb(dst, 34, 61) + mc_sb(dst, 35, 101) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 97) + mc_sb(dst, 38, 98) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 102) in
  let c11 = mc_sb(dst, 44, 97) + mc_sb(dst, 45, 99) + mc_sb(dst, 46, 101) + mc_sb(dst, 47, 61) in
  let c12 = mc_sb(dst, 48, 101) + mc_sb(dst, 49, 110) + mc_sb(dst, 50, 115) + mc_sb(dst, 51, 51) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 114) + mc_sb(dst, 54, 117) + mc_sb(dst, 55, 50) in
  let c14 = mc_sb(dst, 56, 61) + mc_sb(dst, 57, 55) + mc_sb(dst, 58, 55) + mc_sb(dst, 59, 46) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 50) + mc_sb(dst, 62, 50) + mc_sb(dst, 63, 46) in
  let c16 = mc_sb(dst, 64, 52) + mc_sb(dst, 65, 51) + mc_sb(dst, 66, 46) + mc_sb(dst, 67, 50) in
  let c17 = mc_sb(dst, 68, 52) + mc_sb(dst, 69, 51) + mc_sb(dst, 70, 32) + mc_sb(dst, 71, 112) in
  let c18 = mc_sb(dst, 72, 111) + mc_sb(dst, 73, 114) + mc_sb(dst, 74, 116) + mc_sb(dst, 75, 115) in
  let c19 = mc_sb(dst, 76, 61) + mc_sb(dst, 77, 56) + mc_sb(dst, 78, 52) + mc_sb(dst, 79, 52) in
  let c20 = mc_sb(dst, 80, 51) + mc_sb(dst, 81, 44) + mc_sb(dst, 82, 56) + mc_sb(dst, 83, 52) in
  let c21 = mc_sb(dst, 84, 52) + mc_sb(dst, 85, 52) + mc_sb(dst, 86, 44) + mc_sb(dst, 87, 56) in
  let c22 = mc_sb(dst, 88, 52) + mc_sb(dst, 89, 52) + mc_sb(dst, 90, 53) + mc_sb(dst, 91, 10) in
  let c23 = mc_sb(dst, 92, 0) in
  92 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Writes the Stage 3 DRY_RUN output line for health-monitor into dst.
effect(mmap) fn mc_s3_out_hm(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 104) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 104) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 111) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 105) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 111) + mc_sb(dst, 21, 114) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 109) in
  let c6 = mc_sb(dst, 24, 111) + mc_sb(dst, 25, 100) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 61) in
  let c7 = mc_sb(dst, 28, 111) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 99) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 105) + mc_sb(dst, 34, 110) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 101) + mc_sb(dst, 37, 114) + mc_sb(dst, 38, 118) + mc_sb(dst, 39, 97) in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 61) + mc_sb(dst, 42, 51) + mc_sb(dst, 43, 48) in
  let c11 = mc_sb(dst, 44, 10) in
  let c12 = mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Writes the fail-closed WHAT/WHY/FIX error for missing wg-guard --cfg into dst.
effect(mmap) fn mc_s3_err_cfg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 69) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 82) + mc_sb(dst, 3, 32) in
  let c1 = mc_sb(dst, 4, 119) + mc_sb(dst, 5, 103) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 103) in
  let c2 = mc_sb(dst, 8, 117) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 100) in
  let c3 = mc_sb(dst, 12, 32) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 102) + mc_sb(dst, 17, 103) + mc_sb(dst, 18, 58) + mc_sb(dst, 19, 32) in
  let c5 = mc_sb(dst, 20, 109) + mc_sb(dst, 21, 105) + mc_sb(dst, 22, 115) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 105) + mc_sb(dst, 25, 110) + mc_sb(dst, 26, 103) + mc_sb(dst, 27, 32) in
  let c7 = mc_sb(dst, 28, 111) + mc_sb(dst, 29, 114) + mc_sb(dst, 30, 32) + mc_sb(dst, 31, 117) in
  let c8 = mc_sb(dst, 32, 110) + mc_sb(dst, 33, 114) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 100) + mc_sb(dst, 37, 97) + mc_sb(dst, 38, 98) + mc_sb(dst, 39, 108) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 102) + mc_sb(dst, 43, 105) in
  let c11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 101) + mc_sb(dst, 46, 59) + mc_sb(dst, 47, 32) in
  let c12 = mc_sb(dst, 48, 102) + mc_sb(dst, 49, 105) + mc_sb(dst, 50, 120) + mc_sb(dst, 51, 58) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 112) + mc_sb(dst, 54, 97) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 32) + mc_sb(dst, 58, 45) + mc_sb(dst, 59, 45) in
  let c15 = mc_sb(dst, 60, 99) + mc_sb(dst, 61, 102) + mc_sb(dst, 62, 103) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 60) + mc_sb(dst, 65, 114) + mc_sb(dst, 66, 101) + mc_sb(dst, 67, 97) in
  let c17 = mc_sb(dst, 68, 100) + mc_sb(dst, 69, 97) + mc_sb(dst, 70, 98) + mc_sb(dst, 71, 108) in
  let c18 = mc_sb(dst, 72, 101) + mc_sb(dst, 73, 95) + mc_sb(dst, 74, 106) + mc_sb(dst, 75, 115) in
  let c19 = mc_sb(dst, 76, 111) + mc_sb(dst, 77, 110) + mc_sb(dst, 78, 95) + mc_sb(dst, 79, 112) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 116) + mc_sb(dst, 82, 104) + mc_sb(dst, 83, 62) in
  let c21 = mc_sb(dst, 84, 10) in
  let c22 = mc_sb(dst, 85, 0) in
  85 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Writes the fail-closed WHAT/WHY/FIX error for invalid ru-ingress --mode into dst.
effect(mmap) fn mc_s3_err_mode(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 69) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 82) + mc_sb(dst, 3, 32) in
  let c1 = mc_sb(dst, 4, 114) + mc_sb(dst, 5, 117) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 105) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 103) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 115) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 32) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 109) + mc_sb(dst, 18, 111) + mc_sb(dst, 19, 100) in
  let c5 = mc_sb(dst, 20, 101) + mc_sb(dst, 21, 58) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 117) in
  let c6 = mc_sb(dst, 24, 110) + mc_sb(dst, 25, 107) + mc_sb(dst, 26, 110) + mc_sb(dst, 27, 111) in
  let c7 = mc_sb(dst, 28, 119) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 32) + mc_sb(dst, 31, 111) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 116) + mc_sb(dst, 38, 121) + mc_sb(dst, 39, 32) in
  let c10 = mc_sb(dst, 40, 109) + mc_sb(dst, 41, 111) + mc_sb(dst, 42, 100) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 59) + mc_sb(dst, 45, 32) + mc_sb(dst, 46, 102) + mc_sb(dst, 47, 105) in
  let c12 = mc_sb(dst, 48, 120) + mc_sb(dst, 49, 58) + mc_sb(dst, 50, 32) + mc_sb(dst, 51, 114) in
  let c13 = mc_sb(dst, 52, 117) + mc_sb(dst, 53, 110) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 45) in
  let c14 = mc_sb(dst, 56, 45) + mc_sb(dst, 57, 105) + mc_sb(dst, 58, 110) + mc_sb(dst, 59, 103) in
  let c15 = mc_sb(dst, 60, 114) + mc_sb(dst, 61, 101) + mc_sb(dst, 62, 115) + mc_sb(dst, 63, 115) in
  let c16 = mc_sb(dst, 64, 45) + mc_sb(dst, 65, 108) + mc_sb(dst, 66, 105) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 116) + mc_sb(dst, 69, 32) + mc_sb(dst, 70, 111) + mc_sb(dst, 71, 114) in
  let c18 = mc_sb(dst, 72, 32) + mc_sb(dst, 73, 112) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 115) in
  let c19 = mc_sb(dst, 76, 115) + mc_sb(dst, 77, 32) + mc_sb(dst, 78, 97) + mc_sb(dst, 79, 32) in
  let c20 = mc_sb(dst, 80, 118) + mc_sb(dst, 81, 97) + mc_sb(dst, 82, 108) + mc_sb(dst, 83, 105) in
  let c21 = mc_sb(dst, 84, 100) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 109) + mc_sb(dst, 87, 111) in
  let c22 = mc_sb(dst, 88, 100) + mc_sb(dst, 89, 101) + mc_sb(dst, 90, 10) in
  let c23 = mc_sb(dst, 91, 0) in
  91 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Writes the Stage 3 ip-rule test fixture into dst.
effect(mmap) fn mc_s3_fix_rule(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 48) + mc_sb(dst, 1, 58) + mc_sb(dst, 2, 9) + mc_sb(dst, 3, 102) in
  let c1 = mc_sb(dst, 4, 114) + mc_sb(dst, 5, 111) + mc_sb(dst, 6, 109) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 108) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 108) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 107) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 112) + mc_sb(dst, 18, 32) + mc_sb(dst, 19, 108) in
  let c5 = mc_sb(dst, 20, 111) + mc_sb(dst, 21, 99) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 10) + mc_sb(dst, 25, 50) + mc_sb(dst, 26, 53) + mc_sb(dst, 27, 48) in
  let c7 = mc_sb(dst, 28, 58) + mc_sb(dst, 29, 9) + mc_sb(dst, 30, 102) + mc_sb(dst, 31, 114) in
  let c8 = mc_sb(dst, 32, 111) + mc_sb(dst, 33, 109) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 108) + mc_sb(dst, 37, 108) + mc_sb(dst, 38, 32) + mc_sb(dst, 39, 116) in
  let c10 = mc_sb(dst, 40, 111) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 49) + mc_sb(dst, 43, 52) in
  let c11 = mc_sb(dst, 44, 57) + mc_sb(dst, 45, 46) + mc_sb(dst, 46, 49) + mc_sb(dst, 47, 53) in
  let c12 = mc_sb(dst, 48, 52) + mc_sb(dst, 49, 46) + mc_sb(dst, 50, 49) + mc_sb(dst, 51, 54) in
  let c13 = mc_sb(dst, 52, 48) + mc_sb(dst, 53, 46) + mc_sb(dst, 54, 48) + mc_sb(dst, 55, 47) in
  let c14 = mc_sb(dst, 56, 50) + mc_sb(dst, 57, 48) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 108) in
  let c15 = mc_sb(dst, 60, 111) + mc_sb(dst, 61, 111) + mc_sb(dst, 62, 107) + mc_sb(dst, 63, 117) in
  let c16 = mc_sb(dst, 64, 112) + mc_sb(dst, 65, 32) + mc_sb(dst, 66, 49) + mc_sb(dst, 67, 48) in
  let c17 = mc_sb(dst, 68, 48) + mc_sb(dst, 69, 32) + mc_sb(dst, 70, 10) in
  let c18 = mc_sb(dst, 71, 0) in
  71 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Writes the ip-rule preference prefix '250:' into dst.
effect(mmap) fn mc_s3_key_pref(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 50) + mc_sb(dst, 1, 53) + mc_sb(dst, 2, 48) + mc_sb(dst, 3, 58) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Writes the expected Stage 3 ip-rule body fixture into dst.
effect(mmap) fn mc_s3_exp_rule(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 102) + mc_sb(dst, 1, 114) + mc_sb(dst, 2, 111) + mc_sb(dst, 3, 109) in
  let c1 = mc_sb(dst, 4, 32) + mc_sb(dst, 5, 97) + mc_sb(dst, 6, 108) + mc_sb(dst, 7, 108) in
  let c2 = mc_sb(dst, 8, 32) + mc_sb(dst, 9, 116) + mc_sb(dst, 10, 111) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 49) + mc_sb(dst, 13, 52) + mc_sb(dst, 14, 57) + mc_sb(dst, 15, 46) in
  let c4 = mc_sb(dst, 16, 49) + mc_sb(dst, 17, 53) + mc_sb(dst, 18, 52) + mc_sb(dst, 19, 46) in
  let c5 = mc_sb(dst, 20, 49) + mc_sb(dst, 21, 54) + mc_sb(dst, 22, 48) + mc_sb(dst, 23, 46) in
  let c6 = mc_sb(dst, 24, 48) + mc_sb(dst, 25, 47) + mc_sb(dst, 26, 50) + mc_sb(dst, 27, 48) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 108) + mc_sb(dst, 30, 111) + mc_sb(dst, 31, 111) in
  let c8 = mc_sb(dst, 32, 107) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 112) + mc_sb(dst, 35, 32) in
  let c9 = mc_sb(dst, 36, 49) + mc_sb(dst, 37, 48) + mc_sb(dst, 38, 48) in
  let c10 = mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes the Stage 3 ping summary test fixture into dst.
effect(mmap) fn mc_s3_fix_ping(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 51) + mc_sb(dst, 1, 32) + mc_sb(dst, 2, 112) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 107) + mc_sb(dst, 6, 101) + mc_sb(dst, 7, 116) in
  let c2 = mc_sb(dst, 8, 115) + mc_sb(dst, 9, 32) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 110) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 105) + mc_sb(dst, 17, 116) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 101) in
  let c5 = mc_sb(dst, 20, 100) + mc_sb(dst, 21, 44) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 51) in
  let c6 = mc_sb(dst, 24, 32) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 99) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 105) + mc_sb(dst, 30, 118) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 100) + mc_sb(dst, 33, 44) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 48) in
  let c9 = mc_sb(dst, 36, 37) + mc_sb(dst, 37, 32) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 97) in
  let c10 = mc_sb(dst, 40, 99) + mc_sb(dst, 41, 107) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 116) in
  let c11 = mc_sb(dst, 44, 32) + mc_sb(dst, 45, 108) + mc_sb(dst, 46, 111) + mc_sb(dst, 47, 115) in
  let c12 = mc_sb(dst, 48, 115) + mc_sb(dst, 49, 44) + mc_sb(dst, 50, 32) + mc_sb(dst, 51, 116) in
  let c13 = mc_sb(dst, 52, 105) + mc_sb(dst, 53, 109) + mc_sb(dst, 54, 101) + mc_sb(dst, 55, 32) in
  let c14 = mc_sb(dst, 56, 50) + mc_sb(dst, 57, 48) + mc_sb(dst, 58, 48) + mc_sb(dst, 59, 51) in
  let c15 = mc_sb(dst, 60, 109) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 10) + mc_sb(dst, 63, 114) in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 116) + mc_sb(dst, 66, 32) + mc_sb(dst, 67, 109) in
  let c17 = mc_sb(dst, 68, 105) + mc_sb(dst, 69, 110) + mc_sb(dst, 70, 47) + mc_sb(dst, 71, 97) in
  let c18 = mc_sb(dst, 72, 118) + mc_sb(dst, 73, 103) + mc_sb(dst, 74, 47) + mc_sb(dst, 75, 109) in
  let c19 = mc_sb(dst, 76, 97) + mc_sb(dst, 77, 120) + mc_sb(dst, 78, 47) + mc_sb(dst, 79, 109) in
  let c20 = mc_sb(dst, 80, 100) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 118) + mc_sb(dst, 83, 32) in
  let c21 = mc_sb(dst, 84, 61) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 49) + mc_sb(dst, 87, 48) in
  let c22 = mc_sb(dst, 88, 46) + mc_sb(dst, 89, 49) + mc_sb(dst, 90, 47) + mc_sb(dst, 91, 49) in
  let c23 = mc_sb(dst, 92, 50) + mc_sb(dst, 93, 46) + mc_sb(dst, 94, 51) + mc_sb(dst, 95, 47) in
  let c24 = mc_sb(dst, 96, 49) + mc_sb(dst, 97, 53) + mc_sb(dst, 98, 46) + mc_sb(dst, 99, 52) in
  let c25 = mc_sb(dst, 100, 47) + mc_sb(dst, 101, 49) + mc_sb(dst, 102, 46) + mc_sb(dst, 103, 50) in
  let c26 = mc_sb(dst, 104, 32) + mc_sb(dst, 105, 109) + mc_sb(dst, 106, 115) + mc_sb(dst, 107, 10) in
  let c27 = mc_sb(dst, 108, 0) in
  108 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Writes ping loss delimiter '% packet loss' into dst.
effect(mmap) fn mc_s3_key_pct(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 37) + mc_sb(dst, 1, 32) + mc_sb(dst, 2, 112) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 107) + mc_sb(dst, 6, 101) + mc_sb(dst, 7, 116) in
  let c2 = mc_sb(dst, 8, 32) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 111) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 115) in
  let c4 = mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes ping RTT delimiter ' = ' into dst.
effect(mmap) fn mc_s3_key_eq(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 32) + mc_sb(dst, 1, 61) + mc_sb(dst, 2, 32) in
  let c1 = mc_sb(dst, 3, 0) in
  3 + ((c0 + c1) & 0);

/// Writes expected ping packet loss fixture '0' into dst.
effect(mmap) fn mc_s3_exp_loss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 48) in
  let c1 = mc_sb(dst, 1, 0) in
  1 + ((c0 + c1) & 0);

/// Writes expected ping RTT fixture '12.3' into dst.
effect(mmap) fn mc_s3_exp_rtt(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 49) + mc_sb(dst, 1, 50) + mc_sb(dst, 2, 46) + mc_sb(dst, 3, 51) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Writes the Stage 3 HTTP/2 status line test fixture into dst.
effect(mmap) fn mc_s3_fix_http(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 72) + mc_sb(dst, 1, 84) + mc_sb(dst, 2, 84) + mc_sb(dst, 3, 80) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 50) + mc_sb(dst, 6, 32) + mc_sb(dst, 7, 50) in
  let c2 = mc_sb(dst, 8, 48) + mc_sb(dst, 9, 52) + mc_sb(dst, 10, 32) + mc_sb(dst, 11, 13) in
  let c3 = mc_sb(dst, 12, 10) in
  let c4 = mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes HTTP status line prefix 'HTTP/' into dst.
effect(mmap) fn mc_s3_key_http(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 72) + mc_sb(dst, 1, 84) + mc_sb(dst, 2, 84) + mc_sb(dst, 3, 80) in
  let c1 = mc_sb(dst, 4, 47) in
  let c2 = mc_sb(dst, 5, 0) in
  5 + ((c0 + c1 + c2) & 0);

/// Writes expected HTTP status code fixture '204' into dst.
effect(mmap) fn mc_s3_exp_http(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 50) + mc_sb(dst, 1, 48) + mc_sb(dst, 2, 52) in
  let c1 = mc_sb(dst, 3, 0) in
  3 + ((c0 + c1) & 0);

/// Writes wg-guard live output prefix 'DRY_RUN wg-guard cfg=' into dst.
effect(mmap) fn mc_s3_pfx_wg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 119) + mc_sb(dst, 9, 103) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 103) in
  let c3 = mc_sb(dst, 12, 117) + mc_sb(dst, 13, 97) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 100) in
  let c4 = mc_sb(dst, 16, 32) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 102) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 61) in
  let c6 = mc_sb(dst, 21, 0) in
  21 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Writes wg-guard live output separator ' port=' into dst.
effect(mmap) fn mc_s3_mid_port(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 32) + mc_sb(dst, 1, 112) + mc_sb(dst, 2, 111) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 116) + mc_sb(dst, 5, 61) in
  let c2 = mc_sb(dst, 6, 0) in
  6 + ((c0 + c1 + c2) & 0);

/// Writes wg-guard live output separator ' stale_exits=' into dst.
effect(mmap) fn mc_s3_mid_ex(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 32) + mc_sb(dst, 1, 115) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 108) + mc_sb(dst, 5, 101) + mc_sb(dst, 6, 95) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 120) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 61) in
  let c4 = mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the Stage 3 ru-ingress selftest success banner into dst.
effect(mmap) fn mc_s3_st_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 51) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 109) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 100) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 61) in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 61) + mc_sb(dst, 62, 51) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 51) + mc_sb(dst, 66, 61) + mc_sb(dst, 67, 51) in
  let c17 = mc_sb(dst, 68, 32) + mc_sb(dst, 69, 112) + mc_sb(dst, 70, 97) + mc_sb(dst, 71, 114) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 101) + mc_sb(dst, 74, 114) + mc_sb(dst, 75, 115) in
  let c19 = mc_sb(dst, 76, 61) + mc_sb(dst, 77, 55) + mc_sb(dst, 78, 10) in
  let c20 = mc_sb(dst, 79, 0) in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// Skips one leading space or tab character.
effect(mmap) fn mc_trim_lead_step(acc:int, i:int, src:int) -> int =
  acc < 0 ? acc : (
    let c = mc_ub(src, i) in
    (c == 32 || c == 9) ? (acc + 1) : (0 - 2 - acc)
  );

/// Copies one character of a trimmed line up to newline or NUL.
effect(mmap) fn mc_copy_line_trim_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let src = mc_u64(cfg, 0) in
    let dst = mc_u64(cfg, 8) in
    let c = mc_ub(src, i) in
    (c == 0 || c == 10 || c == 13) ? (0 - 2 - acc) :
    (let u = mc_sb(dst, acc, c) in acc + 1 + (u & 0))
  );

/// Strips one trailing whitespace byte from dst.
effect(mmap) fn mc_rtrim_step(acc:int, i:int, dst:int) -> int =
  acc <= 0 ? 0 : (
    let c = mc_ub(dst, acc - 1) in
    (c == 32 || c == 9) ? (acc - 1) : acc
  );

/// Finds an ip-rule line matching prefix key_p and writes its trimmed body.
effect(mmap) fn mc_find_rule_pref_gs(txt:int, tlen:int, key_p:int, plen:int, out:int, cfg:int) -> int =
  let pos = mc_find_sub(txt, tlen, key_p, plen, cfg) in
  pos < 0 ? 0 : (
    let lr = iterate(mc_trim_lead_step, 16, 0, txt + pos + plen) in
    let skip = lr < (0 - 1) ? (0 - 2 - lr) : lr in
    let u0 = mc_put64(cfg, 0, txt + pos + plen + skip) in
    let u1 = mc_put64(cfg, 8, out) in
    let cr = iterate(mc_copy_line_trim_step, 96, (u0 + u1) & 0, cfg) in
    let n0 = cr < (0 - 1) ? (0 - 2 - cr) : cr in
    let n1 = iterate(mc_rtrim_step, 16, n0, out) in
    let z = mc_sb(out, n1, 0) in
    n1 + (z & 0)
  );

/// Extracts the integer packet-loss percentage before '% packet loss'.
effect(mmap) fn mc_parse_ping_loss_gs(txt:int, tlen:int, key_pct:int, out:int, cfg:int) -> int =
  let pos = mc_find_sub(txt, tlen, key_pct, 13, cfg) in
  pos <= 0 ? 0 : (
    let b1 = mc_ub(txt, pos - 1) in
    let b2 = pos >= 2 ? mc_ub(txt, pos - 2) : 32 in
    let st = (b2 >= 48 && b2 <= 57) ? (pos - 2) : (pos - 1) in
    let n = mc_copy_digits(txt + st, out, 8, cfg) in
    n
  );

/// Copies one digit or decimal point while parsing ping RTT.
effect(mmap) fn mc_copy_rtt_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let src = mc_u64(cfg, 0) in
    let dst = mc_u64(cfg, 8) in
    let c = mc_ub(src, i) in
    (c == 0 || c == 47 || c == 32 || c == 10 || c == 13) ? (0 - 2 - acc) :
    (let u = mc_sb(dst, acc, c) in acc + 1 + (u & 0))
  );

/// Scans one byte looking for '/' in a ping RTT summary.
effect(mmap) fn mc_find_slash_step(acc:int, i:int, src:int) -> int =
  acc >= 0 ? acc : (mc_ub(src, i) == 47 ? i : (0 - 1));

/// Extracts the average RTT value from a ping rtt min/avg/max summary line.
effect(mmap) fn mc_parse_ping_rtt_gs(txt:int, tlen:int, key_eq:int, out:int, cfg:int) -> int =
  let pos = mc_find_sub(txt, tlen, key_eq, 3, cfg) in
  pos < 0 ? 0 : (
    let sl = iterate(mc_find_slash_step, 32, 0 - 1, txt + pos + 3) in
    sl < 0 ? 0 : (
      let u0 = mc_put64(cfg, 0, txt + pos + 3 + sl + 1) in
      let u1 = mc_put64(cfg, 8, out) in
      let cr = iterate(mc_copy_rtt_step, 24, (u0 + u1) & 0, cfg) in
      let n = cr < (0 - 1) ? (0 - 2 - cr) : cr in
      let z = mc_sb(out, n, 0) in
      n + (z & 0)
    )
  );

/// Scans one byte looking for ASCII space.
effect(mmap) fn mc_find_sp_step(acc:int, i:int, src:int) -> int =
  acc >= 0 ? acc : (mc_ub(src, i) == 32 ? i : (0 - 1));

/// Extracts the 3-digit HTTP status code following 'HTTP/<ver> '.
effect(mmap) fn mc_parse_http_code_gs(txt:int, tlen:int, key_h:int, out:int, cfg:int) -> int =
  mc_match_at(txt, key_h, 5, cfg) != 1 ? 0 : (
    let sp = iterate(mc_find_sp_step, 16, 0 - 1, txt) in
    sp < 0 ? 0 : (
      let sk = mc_skip_sep(txt + sp, 8) in
      mc_copy_digits(txt + sp + sk, out, 8, cfg)
    )
  );

/// Advances one byte while computing the length of a NUL-terminated string.
effect(mmap) fn mc_cstrlen_step(acc:int, i:int, src:int) -> int =
  acc < 0 ? acc : (mc_ub(src, i) == 0 ? (0 - 2 - acc) : (acc + 1));

/// Returns the byte length of NUL-terminated string src (bounded).
effect(mmap) fn mc_cstrlen(src:int) -> int =
  let r = iterate(mc_cstrlen_step, 128, 0, src) in
  r < (0 - 1) ? (0 - 2 - r) : r;

/// Reads and parses a wg-guard JSON config file via O_RDONLY|O_NOFOLLOW and prints DRY_RUN summary.
effect(mmap, openat, read, write, close, fs_ro, exit_group) fn mc_run_wgguard_cfg(mem:int, cfg_path:int) -> int =
  let fd = sys_openat(0 - 100, cfg_path, 131072, 0) in
  fd < 0 ? (
    let mb = mem + 256 in
    let ml = mc_s3_err_cfg(mb) in
    let wr = sys_write(2, mb, ml) in
    sys_exit(64)
  ) : (
    let jbuf = mem + 4096 in
    let n = sys_read(fd, jbuf, 4095) in
    let cl = sys_close(fd) in
    n <= 0 ? (
      let mb = mem + 256 in
      let ml = mc_s3_err_cfg(mb) in
      let wr = sys_write(2, mb, ml) in
      sys_exit(64 + (cl & 0))
    ) : (
      let jz = mc_sb(jbuf, n, 0) in
      let kp = mem + 3072 in
      let ke = mem + 3136 in
      let po = mem + 3200 in
      let tmp = mem + 3264 in
      let sc = mem + 3328 in
      let ob = mem + 3456 in
      let lkp = mc_s2_key_tport(kp) in
      let lke = mc_s2_key_sexits(ke) in
      let wn = mc_parse_wg_guard_json(jbuf, n + (jz & 0), kp, ke, po, tmp, sc) in
      let pl = mc_cstrlen(po) in
      let w0 = sys_write(1, ob, mc_s3_pfx_wg(ob)) in
      let w1 = sys_write(1, cfg_path, mc_cstrlen(cfg_path)) in
      let w2 = sys_write(1, ob, mc_s3_mid_port(ob)) in
      let w3 = sys_write(1, po, pl > 0 ? pl : 0) in
      let w4 = sys_write(1, ob, mc_s3_mid_ex(ob)) in
      let nl = mc_fmt_u64(wn, ob, ob + 256) in
      let w5 = sys_write(1, ob + 256, nl) in
      let un = mc_sb(ob, 0, 10) in
      let w6 = sys_write(1, ob + (un & 0), 1) in
      sys_exit(((w0 + w1 + w2 + w3 + w4 + w5 + w6 + lkp + lke) & 0))
    )
  );

/// Exact NUL-terminated match for ingress-handshake-capture mode
effect(mmap) fn mc_eq_s4_ihc(p:int) -> int =
  (mc_ub(p, 0) == 105 && mc_ub(p, 1) == 110 && mc_ub(p, 2) == 103 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 101 && mc_ub(p, 5) == 115 && mc_ub(p, 6) == 115 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 104 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 110 && mc_ub(p, 11) == 100 && mc_ub(p, 12) == 115 && mc_ub(p, 13) == 104 && mc_ub(p, 14) == 97 && mc_ub(p, 15) == 107 && mc_ub(p, 16) == 101 && mc_ub(p, 17) == 45 && mc_ub(p, 18) == 99 && mc_ub(p, 19) == 97 && mc_ub(p, 20) == 112 && mc_ub(p, 21) == 116 && mc_ub(p, 22) == 117 && mc_ub(p, 23) == 114 && mc_ub(p, 24) == 101 && mc_ub(p, 25) == 0) ? 1 : 0;

/// Exact NUL-terminated match for canonical-public-health mode
effect(mmap) fn mc_eq_s4_cph(p:int) -> int =
  (mc_ub(p, 0) == 99 && mc_ub(p, 1) == 97 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 111 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 99 && mc_ub(p, 7) == 97 && mc_ub(p, 8) == 108 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 112 && mc_ub(p, 11) == 117 && mc_ub(p, 12) == 98 && mc_ub(p, 13) == 108 && mc_ub(p, 14) == 105 && mc_ub(p, 15) == 99 && mc_ub(p, 16) == 45 && mc_ub(p, 17) == 104 && mc_ub(p, 18) == 101 && mc_ub(p, 19) == 97 && mc_ub(p, 20) == 108 && mc_ub(p, 21) == 116 && mc_ub(p, 22) == 104 && mc_ub(p, 23) == 0) ? 1 : 0;

/// Exact NUL-terminated match for reality-uuid-observe mode
effect(mmap) fn mc_eq_s4_ruo(p:int) -> int =
  (mc_ub(p, 0) == 114 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 121 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 117 && mc_ub(p, 9) == 117 && mc_ub(p, 10) == 105 && mc_ub(p, 11) == 100 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 98 && mc_ub(p, 15) == 115 && mc_ub(p, 16) == 101 && mc_ub(p, 17) == 114 && mc_ub(p, 18) == 118 && mc_ub(p, 19) == 101 && mc_ub(p, 20) == 0) ? 1 : 0;

/// Exact NUL-terminated match for xray-geodata-refresh mode
effect(mmap) fn mc_eq_s4_xgr(p:int) -> int =
  (mc_ub(p, 0) == 120 && mc_ub(p, 1) == 114 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 121 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 103 && mc_ub(p, 6) == 101 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 100 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 116 && mc_ub(p, 11) == 97 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 101 && mc_ub(p, 15) == 102 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 101 && mc_ub(p, 18) == 115 && mc_ub(p, 19) == 104 && mc_ub(p, 20) == 0) ? 1 : 0;

/// Exact NUL-terminated match for client-peer-xray-policy mode
effect(mmap) fn mc_eq_s4_cpw(p:int) -> int =
  (mc_ub(p, 0) == 99 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 105 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 112 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 114 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 120 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 97 && mc_ub(p, 15) == 121 && mc_ub(p, 16) == 45 && mc_ub(p, 17) == 112 && mc_ub(p, 18) == 111 && mc_ub(p, 19) == 108 && mc_ub(p, 20) == 105 && mc_ub(p, 21) == 99 && mc_ub(p, 22) == 121 && mc_ub(p, 23) == 0) ? 1 : 0;

/// Exact NUL-terminated match for gs-cluster-guard mode
effect(mmap) fn mc_eq_s4_gcg(p:int) -> int =
  (mc_ub(p, 0) == 103 && mc_ub(p, 1) == 115 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 99 && mc_ub(p, 4) == 108 && mc_ub(p, 5) == 117 && mc_ub(p, 6) == 115 && mc_ub(p, 7) == 116 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 103 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 97 && mc_ub(p, 14) == 114 && mc_ub(p, 15) == 100 && mc_ub(p, 16) == 0) ? 1 : 0;

/// Exact C-parity dry-run output for ingress-handshake-capture
effect(mmap) fn mc_s4_out_ihc(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 104) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 110) + mc_sb(dst, 19, 100) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 104) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 107) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 99) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 117) + mc_sb(dst, 31, 114) in
  let c8 = mc_sb(dst, 32, 101) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 99) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 61) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 110) + mc_sb(dst, 42, 115) + mc_sb(dst, 43, 51) in
  let c11 = mc_sb(dst, 44, 32) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 105) + mc_sb(dst, 47, 108) in
  let c12 = mc_sb(dst, 48, 101) + mc_sb(dst, 49, 61) + mc_sb(dst, 50, 47) + mc_sb(dst, 51, 118) in
  let c13 = mc_sb(dst, 52, 97) + mc_sb(dst, 53, 114) + mc_sb(dst, 54, 47) + mc_sb(dst, 55, 108) in
  let c14 = mc_sb(dst, 56, 111) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 47) + mc_sb(dst, 59, 109) in
  let c15 = mc_sb(dst, 60, 121) + mc_sb(dst, 61, 118) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 110) in
  let c16 = mc_sb(dst, 64, 47) + mc_sb(dst, 65, 105) + mc_sb(dst, 66, 110) + mc_sb(dst, 67, 103) in
  let c17 = mc_sb(dst, 68, 114) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 115) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 104) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 110) in
  let c19 = mc_sb(dst, 76, 100) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 104) + mc_sb(dst, 79, 97) in
  let c20 = mc_sb(dst, 80, 107) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 46) + mc_sb(dst, 83, 108) in
  let c21 = mc_sb(dst, 84, 111) + mc_sb(dst, 85, 103) + mc_sb(dst, 86, 32) + mc_sb(dst, 87, 114) in
  let c22 = mc_sb(dst, 88, 105) + mc_sb(dst, 89, 110) + mc_sb(dst, 90, 103) + mc_sb(dst, 91, 61) in
  let c23 = mc_sb(dst, 92, 49) + mc_sb(dst, 93, 54) + mc_sb(dst, 94, 77) + mc_sb(dst, 95, 66) in
  let c24 = mc_sb(dst, 96, 120) + mc_sb(dst, 97, 56) + mc_sb(dst, 98, 32) + mc_sb(dst, 99, 116) in
  let c25 = mc_sb(dst, 100, 99) + mc_sb(dst, 101, 112) + mc_sb(dst, 102, 100) + mc_sb(dst, 103, 117) in
  let c26 = mc_sb(dst, 104, 109) + mc_sb(dst, 105, 112) + mc_sb(dst, 106, 61) + mc_sb(dst, 107, 111) in
  let c27 = mc_sb(dst, 108, 107) + mc_sb(dst, 109, 10) + mc_sb(dst, 110, 0) in
  110 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Dry-run output for canonical-public-health mode
effect(mmap) fn mc_s4_out_cph(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 111) in
  let c3 = mc_sb(dst, 12, 110) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 99) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 108) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 112) + mc_sb(dst, 19, 117) in
  let c5 = mc_sb(dst, 20, 98) + mc_sb(dst, 21, 108) + mc_sb(dst, 22, 105) + mc_sb(dst, 23, 99) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 104) + mc_sb(dst, 26, 101) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 104) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 116) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 61) in
  let c9 = mc_sb(dst, 36, 51) + mc_sb(dst, 37, 48) + mc_sb(dst, 38, 48) + mc_sb(dst, 39, 32) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 61) + mc_sb(dst, 46, 47) + mc_sb(dst, 47, 114) in
  let c12 = mc_sb(dst, 48, 117) + mc_sb(dst, 49, 110) + mc_sb(dst, 50, 47) + mc_sb(dst, 51, 114) in
  let c13 = mc_sb(dst, 52, 117) + mc_sb(dst, 53, 45) + mc_sb(dst, 54, 105) + mc_sb(dst, 55, 110) in
  let c14 = mc_sb(dst, 56, 103) + mc_sb(dst, 57, 114) + mc_sb(dst, 58, 101) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 45) + mc_sb(dst, 62, 103) + mc_sb(dst, 63, 115) in
  let c16 = mc_sb(dst, 64, 47) + mc_sb(dst, 65, 99) + mc_sb(dst, 66, 97) + mc_sb(dst, 67, 110) in
  let c17 = mc_sb(dst, 68, 111) + mc_sb(dst, 69, 110) + mc_sb(dst, 70, 105) + mc_sb(dst, 71, 99) in
  let c18 = mc_sb(dst, 72, 97) + mc_sb(dst, 73, 108) + mc_sb(dst, 74, 45) + mc_sb(dst, 75, 112) in
  let c19 = mc_sb(dst, 76, 117) + mc_sb(dst, 77, 98) + mc_sb(dst, 78, 108) + mc_sb(dst, 79, 105) in
  let c20 = mc_sb(dst, 80, 99) + mc_sb(dst, 81, 45) + mc_sb(dst, 82, 104) + mc_sb(dst, 83, 101) in
  let c21 = mc_sb(dst, 84, 97) + mc_sb(dst, 85, 108) + mc_sb(dst, 86, 116) + mc_sb(dst, 87, 104) in
  let c22 = mc_sb(dst, 88, 46) + mc_sb(dst, 89, 115) + mc_sb(dst, 90, 116) + mc_sb(dst, 91, 97) in
  let c23 = mc_sb(dst, 92, 109) + mc_sb(dst, 93, 112) + mc_sb(dst, 94, 10) + mc_sb(dst, 95, 0) in
  95 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Dry-run output for reality-uuid-observe mode
effect(mmap) fn mc_s4_out_ruo(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 116) + mc_sb(dst, 14, 121) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 117) + mc_sb(dst, 18, 105) + mc_sb(dst, 19, 100) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 111) + mc_sb(dst, 22, 98) + mc_sb(dst, 23, 115) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 118) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 108) in
  let c8 = mc_sb(dst, 32, 61) + mc_sb(dst, 33, 51) + mc_sb(dst, 34, 48) + mc_sb(dst, 35, 48) in
  let c9 = mc_sb(dst, 36, 32) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 116) + mc_sb(dst, 39, 97) in
  let c10 = mc_sb(dst, 40, 109) + mc_sb(dst, 41, 112) + mc_sb(dst, 42, 61) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 114) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 110) + mc_sb(dst, 47, 47) in
  let c12 = mc_sb(dst, 48, 114) + mc_sb(dst, 49, 117) + mc_sb(dst, 50, 45) + mc_sb(dst, 51, 105) in
  let c13 = mc_sb(dst, 52, 110) + mc_sb(dst, 53, 103) + mc_sb(dst, 54, 114) + mc_sb(dst, 55, 101) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 115) + mc_sb(dst, 58, 45) + mc_sb(dst, 59, 103) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 47) + mc_sb(dst, 62, 114) + mc_sb(dst, 63, 101) in
  let c16 = mc_sb(dst, 64, 97) + mc_sb(dst, 65, 108) + mc_sb(dst, 66, 105) + mc_sb(dst, 67, 116) in
  let c17 = mc_sb(dst, 68, 121) + mc_sb(dst, 69, 45) + mc_sb(dst, 70, 117) + mc_sb(dst, 71, 117) in
  let c18 = mc_sb(dst, 72, 105) + mc_sb(dst, 73, 100) + mc_sb(dst, 74, 45) + mc_sb(dst, 75, 111) in
  let c19 = mc_sb(dst, 76, 98) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 101) + mc_sb(dst, 79, 114) in
  let c20 = mc_sb(dst, 80, 118) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 46) + mc_sb(dst, 83, 115) in
  let c21 = mc_sb(dst, 84, 116) + mc_sb(dst, 85, 97) + mc_sb(dst, 86, 109) + mc_sb(dst, 87, 112) in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Dry-run output for xray-geodata-refresh mode
effect(mmap) fn mc_s4_out_xgr(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 120) + mc_sb(dst, 9, 114) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 121) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 103) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 111) in
  let c4 = mc_sb(dst, 16, 100) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 97) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 114) + mc_sb(dst, 22, 101) + mc_sb(dst, 23, 102) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 104) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 116) + mc_sb(dst, 31, 108) in
  let c8 = mc_sb(dst, 32, 61) + mc_sb(dst, 33, 49) + mc_sb(dst, 34, 56) + mc_sb(dst, 35, 48) in
  let c9 = mc_sb(dst, 36, 48) + mc_sb(dst, 37, 32) + mc_sb(dst, 38, 115) + mc_sb(dst, 39, 116) in
  let c10 = mc_sb(dst, 40, 97) + mc_sb(dst, 41, 109) + mc_sb(dst, 42, 112) + mc_sb(dst, 43, 61) in
  let c11 = mc_sb(dst, 44, 47) + mc_sb(dst, 45, 114) + mc_sb(dst, 46, 117) + mc_sb(dst, 47, 110) in
  let c12 = mc_sb(dst, 48, 47) + mc_sb(dst, 49, 114) + mc_sb(dst, 50, 117) + mc_sb(dst, 51, 45) in
  let c13 = mc_sb(dst, 52, 105) + mc_sb(dst, 53, 110) + mc_sb(dst, 54, 103) + mc_sb(dst, 55, 114) in
  let c14 = mc_sb(dst, 56, 101) + mc_sb(dst, 57, 115) + mc_sb(dst, 58, 115) + mc_sb(dst, 59, 45) in
  let c15 = mc_sb(dst, 60, 103) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 47) + mc_sb(dst, 63, 120) in
  let c16 = mc_sb(dst, 64, 114) + mc_sb(dst, 65, 97) + mc_sb(dst, 66, 121) + mc_sb(dst, 67, 45) in
  let c17 = mc_sb(dst, 68, 103) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 111) + mc_sb(dst, 71, 100) in
  let c18 = mc_sb(dst, 72, 97) + mc_sb(dst, 73, 116) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 45) in
  let c19 = mc_sb(dst, 76, 114) + mc_sb(dst, 77, 101) + mc_sb(dst, 78, 102) + mc_sb(dst, 79, 114) in
  let c20 = mc_sb(dst, 80, 101) + mc_sb(dst, 81, 115) + mc_sb(dst, 82, 104) + mc_sb(dst, 83, 46) in
  let c21 = mc_sb(dst, 84, 115) + mc_sb(dst, 85, 116) + mc_sb(dst, 86, 97) + mc_sb(dst, 87, 109) in
  let c22 = mc_sb(dst, 88, 112) + mc_sb(dst, 89, 10) + mc_sb(dst, 90, 0) in
  90 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Dry-run output for client-peer-xray-policy mode
effect(mmap) fn mc_s4_out_cpw(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 105) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 110) + mc_sb(dst, 13, 116) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 112) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 114) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 120) + mc_sb(dst, 21, 114) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 121) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 112) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 108) in
  let c7 = mc_sb(dst, 28, 105) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 121) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 116) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 61) in
  let c9 = mc_sb(dst, 36, 51) + mc_sb(dst, 37, 48) + mc_sb(dst, 38, 48) + mc_sb(dst, 39, 32) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 61) + mc_sb(dst, 46, 47) + mc_sb(dst, 47, 114) in
  let c12 = mc_sb(dst, 48, 117) + mc_sb(dst, 49, 110) + mc_sb(dst, 50, 47) + mc_sb(dst, 51, 114) in
  let c13 = mc_sb(dst, 52, 117) + mc_sb(dst, 53, 45) + mc_sb(dst, 54, 105) + mc_sb(dst, 55, 110) in
  let c14 = mc_sb(dst, 56, 103) + mc_sb(dst, 57, 114) + mc_sb(dst, 58, 101) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 45) + mc_sb(dst, 62, 103) + mc_sb(dst, 63, 115) in
  let c16 = mc_sb(dst, 64, 47) + mc_sb(dst, 65, 99) + mc_sb(dst, 66, 108) + mc_sb(dst, 67, 105) in
  let c17 = mc_sb(dst, 68, 101) + mc_sb(dst, 69, 110) + mc_sb(dst, 70, 116) + mc_sb(dst, 71, 45) in
  let c18 = mc_sb(dst, 72, 112) + mc_sb(dst, 73, 101) + mc_sb(dst, 74, 101) + mc_sb(dst, 75, 114) in
  let c19 = mc_sb(dst, 76, 45) + mc_sb(dst, 77, 120) + mc_sb(dst, 78, 114) + mc_sb(dst, 79, 97) in
  let c20 = mc_sb(dst, 80, 121) + mc_sb(dst, 81, 45) + mc_sb(dst, 82, 112) + mc_sb(dst, 83, 111) in
  let c21 = mc_sb(dst, 84, 108) + mc_sb(dst, 85, 105) + mc_sb(dst, 86, 99) + mc_sb(dst, 87, 121) in
  let c22 = mc_sb(dst, 88, 46) + mc_sb(dst, 89, 115) + mc_sb(dst, 90, 116) + mc_sb(dst, 91, 97) in
  let c23 = mc_sb(dst, 92, 109) + mc_sb(dst, 93, 112) + mc_sb(dst, 94, 10) + mc_sb(dst, 95, 0) in
  95 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Dry-run output for gs-cluster-guard mode
effect(mmap) fn mc_s4_out_gcg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 103) + mc_sb(dst, 9, 115) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 108) + mc_sb(dst, 13, 117) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 116) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 114) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 114) + mc_sb(dst, 23, 100) in
  let c6 = mc_sb(dst, 24, 32) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 116) + mc_sb(dst, 27, 108) in
  let c7 = mc_sb(dst, 28, 61) + mc_sb(dst, 29, 51) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 48) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 109) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 114) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 45) + mc_sb(dst, 47, 105) in
  let c12 = mc_sb(dst, 48, 110) + mc_sb(dst, 49, 103) + mc_sb(dst, 50, 114) + mc_sb(dst, 51, 101) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 115) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 103) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 47) + mc_sb(dst, 58, 103) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 45) + mc_sb(dst, 61, 99) + mc_sb(dst, 62, 108) + mc_sb(dst, 63, 117) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 116) + mc_sb(dst, 66, 101) + mc_sb(dst, 67, 114) in
  let c17 = mc_sb(dst, 68, 45) + mc_sb(dst, 69, 103) + mc_sb(dst, 70, 117) + mc_sb(dst, 71, 97) in
  let c18 = mc_sb(dst, 72, 114) + mc_sb(dst, 73, 100) + mc_sb(dst, 74, 46) + mc_sb(dst, 75, 115) in
  let c19 = mc_sb(dst, 76, 116) + mc_sb(dst, 77, 97) + mc_sb(dst, 78, 109) + mc_sb(dst, 79, 112) in
  let c20 = mc_sb(dst, 80, 10) + mc_sb(dst, 81, 0) in
  81 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// C selftest fixture base path for ring_make_name
effect(mmap) fn mc_s4_fix_ring(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 118) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 103) in
  let c2 = mc_sb(dst, 8, 47) + mc_sb(dst, 9, 109) + mc_sb(dst, 10, 121) + mc_sb(dst, 11, 118) in
  let c3 = mc_sb(dst, 12, 112) + mc_sb(dst, 13, 110) + mc_sb(dst, 14, 47) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 110) + mc_sb(dst, 17, 103) + mc_sb(dst, 18, 114) + mc_sb(dst, 19, 101) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 104) in
  let c6 = mc_sb(dst, 24, 97) + mc_sb(dst, 25, 110) + mc_sb(dst, 26, 100) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 104) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 107) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 0) in
  36 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// C selftest expected output for ring_make_name(..., 3)
effect(mmap) fn mc_s4_exp_ring(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 118) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 103) in
  let c2 = mc_sb(dst, 8, 47) + mc_sb(dst, 9, 109) + mc_sb(dst, 10, 121) + mc_sb(dst, 11, 118) in
  let c3 = mc_sb(dst, 12, 112) + mc_sb(dst, 13, 110) + mc_sb(dst, 14, 47) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 110) + mc_sb(dst, 17, 103) + mc_sb(dst, 18, 114) + mc_sb(dst, 19, 101) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 104) in
  let c6 = mc_sb(dst, 24, 97) + mc_sb(dst, 25, 110) + mc_sb(dst, 26, 100) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 104) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 107) + mc_sb(dst, 31, 101) in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 51) + mc_sb(dst, 38, 0) in
  38 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Stage 4 ingress selftest PASS banner
effect(mmap) fn mc_s4_st_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 52) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 109) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 100) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 61) in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 61) + mc_sb(dst, 62, 51) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 51) + mc_sb(dst, 66, 61) + mc_sb(dst, 67, 51) in
  let c17 = mc_sb(dst, 68, 32) + mc_sb(dst, 69, 115) + mc_sb(dst, 70, 52) + mc_sb(dst, 71, 61) in
  let c18 = mc_sb(dst, 72, 54) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 112) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 114) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 101) + mc_sb(dst, 79, 114) in
  let c20 = mc_sb(dst, 80, 115) + mc_sb(dst, 81, 61) + mc_sb(dst, 82, 56) + mc_sb(dst, 83, 10) in
  let c21 = mc_sb(dst, 84, 0) in
  84 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21) & 0);

/// Copy one byte from base path into ring destination buffer
effect(mmap) fn mc_ring_copy_step(acc:int, i:int, cfg:int) -> int =
  let base = mc_u64(cfg, 0) in
  let dst = mc_u64(cfg, 8) in
  let u = mc_sb(dst, i, mc_ub(base, i)) in
  acc + (u & 0);

/// Pure-GS ring filename formatter matching C ring_make_name(base, idx) for idx 0..99
effect(mmap) fn mc_ring_make_name_gs(base:int, blen:int, idx:int, dst:int, cfg:int) -> int =
  let safe_len = blen > 200 ? 200 : blen in
  let u0 = mc_put64(cfg, 0, base) in
  let u1 = mc_put64(cfg, 8, dst) in
  let u2 = safe_len > 0 ? iterate(mc_ring_copy_step, safe_len, 0, cfg) : 0 in
  let ud = mc_sb(dst, safe_len, 46) in
  let tens = idx / 10 in
  let ones = idx - (tens * 10) in
  ((idx >= 10 && idx < 100) ? (
    let t1 = mc_sb(dst, safe_len + 1, 48 + tens) in
    let t2 = mc_sb(dst, safe_len + 2, 48 + ones) in
    let t3 = mc_sb(dst, safe_len + 3, 0) in
    (safe_len + 3) + ((u0 + u1 + u2 + ud + t1 + t2 + t3) & 0)
  ) : (
    let d1 = mc_sb(dst, safe_len + 1, 48 + ones) in
    let d2 = mc_sb(dst, safe_len + 2, 0) in
    (safe_len + 2) + ((u0 + u1 + u2 + ud + d1 + d2) & 0)
  ));

/// Exact NUL-terminated match for container-scan mode
effect(mmap) fn mc_eq_s5_cs(p:int) -> int =
  (mc_ub(p, 0) == 99 && mc_ub(p, 1) == 111 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 116 && mc_ub(p, 4) == 97 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 110 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 115 && mc_ub(p, 11) == 99 && mc_ub(p, 12) == 97 && mc_ub(p, 13) == 110 && mc_ub(p, 14) == 0) ? 1 : 0;

/// Exact NUL-terminated match for safe-cleanup mode
effect(mmap) fn mc_eq_s5_sc(p:int) -> int =
  (mc_ub(p, 0) == 115 && mc_ub(p, 1) == 97 && mc_ub(p, 2) == 102 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 108 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 97 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 117 && mc_ub(p, 11) == 112 && mc_ub(p, 12) == 0) ? 1 : 0;

/// Exact NUL-terminated match for auth-ha-backup mode
effect(mmap) fn mc_eq_s5_ahb(p:int) -> int =
  (mc_ub(p, 0) == 97 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 104 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 104 && mc_ub(p, 6) == 97 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 98 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 107 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 112 && mc_ub(p, 14) == 0) ? 1 : 0;

/// Exact NUL-terminated match for fleet-direct-sync mode
effect(mmap) fn mc_eq_s5_fds(p:int) -> int =
  (mc_ub(p, 0) == 102 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 101 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 116 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 121 && mc_ub(p, 15) == 110 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 0) ? 1 : 0;

/// Exact NUL-terminated match for public-origin-cert-sync mode
effect(mmap) fn mc_eq_s5_pocs(p:int) -> int =
  (mc_ub(p, 0) == 112 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 98 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 105 && mc_ub(p, 10) == 103 && mc_ub(p, 11) == 105 && mc_ub(p, 12) == 110 && mc_ub(p, 13) == 45 && mc_ub(p, 14) == 99 && mc_ub(p, 15) == 101 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 116 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 115 && mc_ub(p, 20) == 121 && mc_ub(p, 21) == 110 && mc_ub(p, 22) == 99 && mc_ub(p, 23) == 0) ? 1 : 0;

/// Exact NUL-terminated match for ru-resource-policy-guard mode
effect(mmap) fn mc_eq_s5_rrpg(p:int) -> int =
  (mc_ub(p, 0) == 114 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 101 && mc_ub(p, 5) == 115 && mc_ub(p, 6) == 111 && mc_ub(p, 7) == 117 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 99 && mc_ub(p, 10) == 101 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 112 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 108 && mc_ub(p, 15) == 105 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 121 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 103 && mc_ub(p, 20) == 117 && mc_ub(p, 21) == 97 && mc_ub(p, 22) == 114 && mc_ub(p, 23) == 100 && mc_ub(p, 24) == 0) ? 1 : 0;

/// Exact NUL-terminated match for vpn-domain-tls mode
effect(mmap) fn mc_eq_s5_vdt(p:int) -> int =
  (mc_ub(p, 0) == 118 && mc_ub(p, 1) == 112 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 45 && mc_ub(p, 4) == 100 && mc_ub(p, 5) == 111 && mc_ub(p, 6) == 109 && mc_ub(p, 7) == 97 && mc_ub(p, 8) == 105 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 108 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 0) ? 1 : 0;

/// Dry-run output for container-scan mode
effect(mmap) fn mc_s5_out_cs(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 49) in
  let c7 = mc_sb(dst, 28, 56) + mc_sb(dst, 29, 48) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 97) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 61) + mc_sb(dst, 38, 47) + mc_sb(dst, 39, 114) in
  let c10 = mc_sb(dst, 40, 117) + mc_sb(dst, 41, 110) + mc_sb(dst, 42, 47) + mc_sb(dst, 43, 114) in
  let c11 = mc_sb(dst, 44, 117) + mc_sb(dst, 45, 45) + mc_sb(dst, 46, 105) + mc_sb(dst, 47, 110) in
  let c12 = mc_sb(dst, 48, 103) + mc_sb(dst, 49, 114) + mc_sb(dst, 50, 101) + mc_sb(dst, 51, 115) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 45) + mc_sb(dst, 54, 103) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 47) + mc_sb(dst, 57, 99) + mc_sb(dst, 58, 111) + mc_sb(dst, 59, 110) in
  let c15 = mc_sb(dst, 60, 116) + mc_sb(dst, 61, 97) + mc_sb(dst, 62, 105) + mc_sb(dst, 63, 110) in
  let c16 = mc_sb(dst, 64, 101) + mc_sb(dst, 65, 114) + mc_sb(dst, 66, 45) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 99) + mc_sb(dst, 69, 97) + mc_sb(dst, 70, 110) + mc_sb(dst, 71, 46) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 116) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 109) in
  let c19 = mc_sb(dst, 76, 112) + mc_sb(dst, 77, 10) + mc_sb(dst, 78, 0) in
  78 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Dry-run output for safe-cleanup mode
effect(mmap) fn mc_s5_out_sc(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 115) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 102) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 108) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 97) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 117) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 116) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 61) + mc_sb(dst, 25, 49) + mc_sb(dst, 26, 56) + mc_sb(dst, 27, 48) in
  let c7 = mc_sb(dst, 28, 48) + mc_sb(dst, 29, 32) + mc_sb(dst, 30, 115) + mc_sb(dst, 31, 116) in
  let c8 = mc_sb(dst, 32, 97) + mc_sb(dst, 33, 109) + mc_sb(dst, 34, 112) + mc_sb(dst, 35, 61) in
  let c9 = mc_sb(dst, 36, 47) + mc_sb(dst, 37, 114) + mc_sb(dst, 38, 117) + mc_sb(dst, 39, 110) in
  let c10 = mc_sb(dst, 40, 47) + mc_sb(dst, 41, 114) + mc_sb(dst, 42, 117) + mc_sb(dst, 43, 45) in
  let c11 = mc_sb(dst, 44, 105) + mc_sb(dst, 45, 110) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 114) in
  let c12 = mc_sb(dst, 48, 101) + mc_sb(dst, 49, 115) + mc_sb(dst, 50, 115) + mc_sb(dst, 51, 45) in
  let c13 = mc_sb(dst, 52, 103) + mc_sb(dst, 53, 115) + mc_sb(dst, 54, 47) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 97) + mc_sb(dst, 57, 102) + mc_sb(dst, 58, 101) + mc_sb(dst, 59, 45) in
  let c15 = mc_sb(dst, 60, 99) + mc_sb(dst, 61, 108) + mc_sb(dst, 62, 101) + mc_sb(dst, 63, 97) in
  let c16 = mc_sb(dst, 64, 110) + mc_sb(dst, 65, 117) + mc_sb(dst, 66, 112) + mc_sb(dst, 67, 46) in
  let c17 = mc_sb(dst, 68, 115) + mc_sb(dst, 69, 116) + mc_sb(dst, 70, 97) + mc_sb(dst, 71, 109) in
  let c18 = mc_sb(dst, 72, 112) + mc_sb(dst, 73, 10) + mc_sb(dst, 74, 0) in
  74 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Dry-run output for auth-ha-backup mode
effect(mmap) fn mc_s5_out_ahb(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 104) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 104) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 98) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 107) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 112) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 56) in
  let c7 = mc_sb(dst, 28, 50) + mc_sb(dst, 29, 56) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 48) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 109) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 114) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 45) + mc_sb(dst, 47, 105) in
  let c12 = mc_sb(dst, 48, 110) + mc_sb(dst, 49, 103) + mc_sb(dst, 50, 114) + mc_sb(dst, 51, 101) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 115) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 103) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 47) + mc_sb(dst, 58, 97) + mc_sb(dst, 59, 117) in
  let c15 = mc_sb(dst, 60, 116) + mc_sb(dst, 61, 104) + mc_sb(dst, 62, 45) + mc_sb(dst, 63, 104) in
  let c16 = mc_sb(dst, 64, 97) + mc_sb(dst, 65, 45) + mc_sb(dst, 66, 98) + mc_sb(dst, 67, 97) in
  let c17 = mc_sb(dst, 68, 99) + mc_sb(dst, 69, 107) + mc_sb(dst, 70, 117) + mc_sb(dst, 71, 112) in
  let c18 = mc_sb(dst, 72, 46) + mc_sb(dst, 73, 115) + mc_sb(dst, 74, 116) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 109) + mc_sb(dst, 77, 112) + mc_sb(dst, 78, 10) + mc_sb(dst, 79, 0) in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Dry-run output for fleet-direct-sync mode
effect(mmap) fn mc_s5_out_fds(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 102) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 100) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 121) + mc_sb(dst, 23, 110) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 32) + mc_sb(dst, 26, 116) + mc_sb(dst, 27, 116) in
  let c7 = mc_sb(dst, 28, 108) + mc_sb(dst, 29, 61) + mc_sb(dst, 30, 49) + mc_sb(dst, 31, 56) in
  let c8 = mc_sb(dst, 32, 48) + mc_sb(dst, 33, 48) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 115) in
  let c9 = mc_sb(dst, 36, 116) + mc_sb(dst, 37, 97) + mc_sb(dst, 38, 109) + mc_sb(dst, 39, 112) in
  let c10 = mc_sb(dst, 40, 61) + mc_sb(dst, 41, 47) + mc_sb(dst, 42, 114) + mc_sb(dst, 43, 117) in
  let c11 = mc_sb(dst, 44, 110) + mc_sb(dst, 45, 47) + mc_sb(dst, 46, 114) + mc_sb(dst, 47, 117) in
  let c12 = mc_sb(dst, 48, 45) + mc_sb(dst, 49, 105) + mc_sb(dst, 50, 110) + mc_sb(dst, 51, 103) in
  let c13 = mc_sb(dst, 52, 114) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 45) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 115) + mc_sb(dst, 59, 47) in
  let c15 = mc_sb(dst, 60, 102) + mc_sb(dst, 61, 108) + mc_sb(dst, 62, 101) + mc_sb(dst, 63, 101) in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 45) + mc_sb(dst, 66, 100) + mc_sb(dst, 67, 105) in
  let c17 = mc_sb(dst, 68, 114) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 99) + mc_sb(dst, 71, 116) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 115) + mc_sb(dst, 74, 121) + mc_sb(dst, 75, 110) in
  let c19 = mc_sb(dst, 76, 99) + mc_sb(dst, 77, 46) + mc_sb(dst, 78, 115) + mc_sb(dst, 79, 116) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 109) + mc_sb(dst, 82, 112) + mc_sb(dst, 83, 10) in
  let c21 = mc_sb(dst, 84, 0) in
  84 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21) & 0);

/// Dry-run output for public-origin-cert-sync mode
effect(mmap) fn mc_s5_out_pocs(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 112) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 98) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 111) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 105) + mc_sb(dst, 18, 103) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 110) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 101) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 121) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 99) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 116) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 61) in
  let c9 = mc_sb(dst, 36, 49) + mc_sb(dst, 37, 56) + mc_sb(dst, 38, 48) + mc_sb(dst, 39, 48) in
  let c10 = mc_sb(dst, 40, 32) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 116) + mc_sb(dst, 43, 97) in
  let c11 = mc_sb(dst, 44, 109) + mc_sb(dst, 45, 112) + mc_sb(dst, 46, 61) + mc_sb(dst, 47, 47) in
  let c12 = mc_sb(dst, 48, 114) + mc_sb(dst, 49, 117) + mc_sb(dst, 50, 110) + mc_sb(dst, 51, 47) in
  let c13 = mc_sb(dst, 52, 114) + mc_sb(dst, 53, 117) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 105) in
  let c14 = mc_sb(dst, 56, 110) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 114) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 45) + mc_sb(dst, 63, 103) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 47) + mc_sb(dst, 66, 112) + mc_sb(dst, 67, 117) in
  let c17 = mc_sb(dst, 68, 98) + mc_sb(dst, 69, 108) + mc_sb(dst, 70, 105) + mc_sb(dst, 71, 99) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 111) + mc_sb(dst, 74, 114) + mc_sb(dst, 75, 105) in
  let c19 = mc_sb(dst, 76, 103) + mc_sb(dst, 77, 105) + mc_sb(dst, 78, 110) + mc_sb(dst, 79, 45) in
  let c20 = mc_sb(dst, 80, 99) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 114) + mc_sb(dst, 83, 116) in
  let c21 = mc_sb(dst, 84, 45) + mc_sb(dst, 85, 115) + mc_sb(dst, 86, 121) + mc_sb(dst, 87, 110) in
  let c22 = mc_sb(dst, 88, 99) + mc_sb(dst, 89, 46) + mc_sb(dst, 90, 115) + mc_sb(dst, 91, 116) in
  let c23 = mc_sb(dst, 92, 97) + mc_sb(dst, 93, 109) + mc_sb(dst, 94, 112) + mc_sb(dst, 95, 10) in
  let c24 = mc_sb(dst, 96, 0) in
  96 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Dry-run output for ru-resource-policy-guard mode
effect(mmap) fn mc_s5_out_rrpg(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 117) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 112) + mc_sb(dst, 21, 111) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 105) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 121) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 103) in
  let c7 = mc_sb(dst, 28, 117) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 108) in
  let c9 = mc_sb(dst, 36, 61) + mc_sb(dst, 37, 51) + mc_sb(dst, 38, 48) + mc_sb(dst, 39, 48) in
  let c10 = mc_sb(dst, 40, 32) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 116) + mc_sb(dst, 43, 97) in
  let c11 = mc_sb(dst, 44, 109) + mc_sb(dst, 45, 112) + mc_sb(dst, 46, 61) + mc_sb(dst, 47, 47) in
  let c12 = mc_sb(dst, 48, 114) + mc_sb(dst, 49, 117) + mc_sb(dst, 50, 110) + mc_sb(dst, 51, 47) in
  let c13 = mc_sb(dst, 52, 114) + mc_sb(dst, 53, 117) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 105) in
  let c14 = mc_sb(dst, 56, 110) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 114) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 45) + mc_sb(dst, 63, 103) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 47) + mc_sb(dst, 66, 114) + mc_sb(dst, 67, 117) in
  let c17 = mc_sb(dst, 68, 45) + mc_sb(dst, 69, 114) + mc_sb(dst, 70, 101) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 111) + mc_sb(dst, 73, 117) + mc_sb(dst, 74, 114) + mc_sb(dst, 75, 99) in
  let c19 = mc_sb(dst, 76, 101) + mc_sb(dst, 77, 45) + mc_sb(dst, 78, 112) + mc_sb(dst, 79, 111) in
  let c20 = mc_sb(dst, 80, 108) + mc_sb(dst, 81, 105) + mc_sb(dst, 82, 99) + mc_sb(dst, 83, 121) in
  let c21 = mc_sb(dst, 84, 45) + mc_sb(dst, 85, 103) + mc_sb(dst, 86, 117) + mc_sb(dst, 87, 97) in
  let c22 = mc_sb(dst, 88, 114) + mc_sb(dst, 89, 100) + mc_sb(dst, 90, 46) + mc_sb(dst, 91, 115) in
  let c23 = mc_sb(dst, 92, 116) + mc_sb(dst, 93, 97) + mc_sb(dst, 94, 109) + mc_sb(dst, 95, 112) in
  let c24 = mc_sb(dst, 96, 10) + mc_sb(dst, 97, 0) in
  97 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Dry-run output for vpn-domain-tls mode
effect(mmap) fn mc_s5_out_vdt(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 118) + mc_sb(dst, 9, 112) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 109) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 105) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 56) in
  let c7 = mc_sb(dst, 28, 50) + mc_sb(dst, 29, 56) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 48) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 109) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 114) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 45) + mc_sb(dst, 47, 105) in
  let c12 = mc_sb(dst, 48, 110) + mc_sb(dst, 49, 103) + mc_sb(dst, 50, 114) + mc_sb(dst, 51, 101) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 115) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 103) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 47) + mc_sb(dst, 58, 118) + mc_sb(dst, 59, 112) in
  let c15 = mc_sb(dst, 60, 110) + mc_sb(dst, 61, 45) + mc_sb(dst, 62, 100) + mc_sb(dst, 63, 111) in
  let c16 = mc_sb(dst, 64, 109) + mc_sb(dst, 65, 97) + mc_sb(dst, 66, 105) + mc_sb(dst, 67, 110) in
  let c17 = mc_sb(dst, 68, 45) + mc_sb(dst, 69, 116) + mc_sb(dst, 70, 108) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 46) + mc_sb(dst, 73, 115) + mc_sb(dst, 74, 116) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 109) + mc_sb(dst, 77, 112) + mc_sb(dst, 78, 10) + mc_sb(dst, 79, 0) in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 regression fixture for container-scan dry-run
effect(mmap) fn mc_s5_exp_cs(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 49) in
  let c7 = mc_sb(dst, 28, 56) + mc_sb(dst, 29, 48) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 97) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 61) + mc_sb(dst, 38, 47) + mc_sb(dst, 39, 114) in
  let c10 = mc_sb(dst, 40, 117) + mc_sb(dst, 41, 110) + mc_sb(dst, 42, 47) + mc_sb(dst, 43, 114) in
  let c11 = mc_sb(dst, 44, 117) + mc_sb(dst, 45, 45) + mc_sb(dst, 46, 105) + mc_sb(dst, 47, 110) in
  let c12 = mc_sb(dst, 48, 103) + mc_sb(dst, 49, 114) + mc_sb(dst, 50, 101) + mc_sb(dst, 51, 115) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 45) + mc_sb(dst, 54, 103) + mc_sb(dst, 55, 115) in
  let c14 = mc_sb(dst, 56, 47) + mc_sb(dst, 57, 99) + mc_sb(dst, 58, 111) + mc_sb(dst, 59, 110) in
  let c15 = mc_sb(dst, 60, 116) + mc_sb(dst, 61, 97) + mc_sb(dst, 62, 105) + mc_sb(dst, 63, 110) in
  let c16 = mc_sb(dst, 64, 101) + mc_sb(dst, 65, 114) + mc_sb(dst, 66, 45) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 99) + mc_sb(dst, 69, 97) + mc_sb(dst, 70, 110) + mc_sb(dst, 71, 46) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 116) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 109) in
  let c19 = mc_sb(dst, 76, 112) + mc_sb(dst, 77, 10) + mc_sb(dst, 78, 0) in
  78 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 regression fixture for vpn-domain-tls dry-run
effect(mmap) fn mc_s5_exp_vdt(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 118) + mc_sb(dst, 9, 112) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 109) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 105) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 116) + mc_sb(dst, 25, 108) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 56) in
  let c7 = mc_sb(dst, 28, 50) + mc_sb(dst, 29, 56) + mc_sb(dst, 30, 48) + mc_sb(dst, 31, 48) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 116) + mc_sb(dst, 35, 97) in
  let c9 = mc_sb(dst, 36, 109) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 61) + mc_sb(dst, 39, 47) in
  let c10 = mc_sb(dst, 40, 114) + mc_sb(dst, 41, 117) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 47) in
  let c11 = mc_sb(dst, 44, 114) + mc_sb(dst, 45, 117) + mc_sb(dst, 46, 45) + mc_sb(dst, 47, 105) in
  let c12 = mc_sb(dst, 48, 110) + mc_sb(dst, 49, 103) + mc_sb(dst, 50, 114) + mc_sb(dst, 51, 101) in
  let c13 = mc_sb(dst, 52, 115) + mc_sb(dst, 53, 115) + mc_sb(dst, 54, 45) + mc_sb(dst, 55, 103) in
  let c14 = mc_sb(dst, 56, 115) + mc_sb(dst, 57, 47) + mc_sb(dst, 58, 118) + mc_sb(dst, 59, 112) in
  let c15 = mc_sb(dst, 60, 110) + mc_sb(dst, 61, 45) + mc_sb(dst, 62, 100) + mc_sb(dst, 63, 111) in
  let c16 = mc_sb(dst, 64, 109) + mc_sb(dst, 65, 97) + mc_sb(dst, 66, 105) + mc_sb(dst, 67, 110) in
  let c17 = mc_sb(dst, 68, 45) + mc_sb(dst, 69, 116) + mc_sb(dst, 70, 108) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 46) + mc_sb(dst, 73, 115) + mc_sb(dst, 74, 116) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 109) + mc_sb(dst, 77, 112) + mc_sb(dst, 78, 10) + mc_sb(dst, 79, 0) in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 ingress selftest PASS banner
effect(mmap) fn mc_s5_st_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 53) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 109) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 100) + mc_sb(dst, 53, 101) + mc_sb(dst, 54, 115) + mc_sb(dst, 55, 61) in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 115) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 61) + mc_sb(dst, 62, 51) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 115) + mc_sb(dst, 65, 51) + mc_sb(dst, 66, 61) + mc_sb(dst, 67, 51) in
  let c17 = mc_sb(dst, 68, 32) + mc_sb(dst, 69, 115) + mc_sb(dst, 70, 52) + mc_sb(dst, 71, 61) in
  let c18 = mc_sb(dst, 72, 54) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 115) + mc_sb(dst, 75, 53) in
  let c19 = mc_sb(dst, 76, 61) + mc_sb(dst, 77, 55) + mc_sb(dst, 78, 32) + mc_sb(dst, 79, 112) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 114) + mc_sb(dst, 82, 115) + mc_sb(dst, 83, 101) in
  let c21 = mc_sb(dst, 84, 114) + mc_sb(dst, 85, 115) + mc_sb(dst, 86, 61) + mc_sb(dst, 87, 56) in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Exact NUL-terminated match for --tcpdump CLI flag
effect(mmap) fn mc_eq_flag_tcpdump(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 99 && mc_ub(p, 4) == 112 && mc_ub(p, 5) == 100 && mc_ub(p, 6) == 117 && mc_ub(p, 7) == 109 && mc_ub(p, 8) == 112 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default tcpdump binary path for real I/O probe
effect(mmap) fn mc_io_ihc_def_bin(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 98) + mc_sb(dst, 6, 105) + mc_sb(dst, 7, 110) in
  let c2 = mc_sb(dst, 8, 47) + mc_sb(dst, 9, 116) + mc_sb(dst, 10, 99) + mc_sb(dst, 11, 112) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 117) + mc_sb(dst, 14, 109) + mc_sb(dst, 15, 112) in
  let c4 = mc_sb(dst, 16, 0) in
  16 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Real I/O dry-run output for ingress-handshake-capture when tcpdump exists
effect(mmap) fn mc_io_ihc_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 104) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 110) + mc_sb(dst, 19, 100) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 104) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 107) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 99) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 117) + mc_sb(dst, 31, 114) in
  let c8 = mc_sb(dst, 32, 101) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 99) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 61) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 110) + mc_sb(dst, 42, 115) + mc_sb(dst, 43, 51) in
  let c11 = mc_sb(dst, 44, 32) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 105) + mc_sb(dst, 47, 108) in
  let c12 = mc_sb(dst, 48, 101) + mc_sb(dst, 49, 61) + mc_sb(dst, 50, 47) + mc_sb(dst, 51, 118) in
  let c13 = mc_sb(dst, 52, 97) + mc_sb(dst, 53, 114) + mc_sb(dst, 54, 47) + mc_sb(dst, 55, 108) in
  let c14 = mc_sb(dst, 56, 111) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 47) + mc_sb(dst, 59, 109) in
  let c15 = mc_sb(dst, 60, 121) + mc_sb(dst, 61, 118) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 110) in
  let c16 = mc_sb(dst, 64, 47) + mc_sb(dst, 65, 105) + mc_sb(dst, 66, 110) + mc_sb(dst, 67, 103) in
  let c17 = mc_sb(dst, 68, 114) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 115) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 104) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 110) in
  let c19 = mc_sb(dst, 76, 100) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 104) + mc_sb(dst, 79, 97) in
  let c20 = mc_sb(dst, 80, 107) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 46) + mc_sb(dst, 83, 108) in
  let c21 = mc_sb(dst, 84, 111) + mc_sb(dst, 85, 103) + mc_sb(dst, 86, 32) + mc_sb(dst, 87, 114) in
  let c22 = mc_sb(dst, 88, 105) + mc_sb(dst, 89, 110) + mc_sb(dst, 90, 103) + mc_sb(dst, 91, 61) in
  let c23 = mc_sb(dst, 92, 49) + mc_sb(dst, 93, 54) + mc_sb(dst, 94, 77) + mc_sb(dst, 95, 66) in
  let c24 = mc_sb(dst, 96, 120) + mc_sb(dst, 97, 56) + mc_sb(dst, 98, 32) + mc_sb(dst, 99, 116) in
  let c25 = mc_sb(dst, 100, 99) + mc_sb(dst, 101, 112) + mc_sb(dst, 102, 100) + mc_sb(dst, 103, 117) in
  let c26 = mc_sb(dst, 104, 109) + mc_sb(dst, 105, 112) + mc_sb(dst, 106, 61) + mc_sb(dst, 107, 111) in
  let c27 = mc_sb(dst, 108, 107) + mc_sb(dst, 109, 10) + mc_sb(dst, 110, 0) in
  110 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Real I/O dry-run output for ingress-handshake-capture when tcpdump missing
effect(mmap) fn mc_io_ihc_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 68) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 89) + mc_sb(dst, 3, 95) in
  let c1 = mc_sb(dst, 4, 82) + mc_sb(dst, 5, 85) + mc_sb(dst, 6, 78) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 103) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 115) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 104) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 110) + mc_sb(dst, 19, 100) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 104) + mc_sb(dst, 22, 97) + mc_sb(dst, 23, 107) in
  let c6 = mc_sb(dst, 24, 101) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 99) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 117) + mc_sb(dst, 31, 114) in
  let c8 = mc_sb(dst, 32, 101) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 97) + mc_sb(dst, 37, 99) + mc_sb(dst, 38, 101) + mc_sb(dst, 39, 61) in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 110) + mc_sb(dst, 42, 115) + mc_sb(dst, 43, 51) in
  let c11 = mc_sb(dst, 44, 32) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 105) + mc_sb(dst, 47, 108) in
  let c12 = mc_sb(dst, 48, 101) + mc_sb(dst, 49, 61) + mc_sb(dst, 50, 47) + mc_sb(dst, 51, 118) in
  let c13 = mc_sb(dst, 52, 97) + mc_sb(dst, 53, 114) + mc_sb(dst, 54, 47) + mc_sb(dst, 55, 108) in
  let c14 = mc_sb(dst, 56, 111) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 47) + mc_sb(dst, 59, 109) in
  let c15 = mc_sb(dst, 60, 121) + mc_sb(dst, 61, 118) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 110) in
  let c16 = mc_sb(dst, 64, 47) + mc_sb(dst, 65, 105) + mc_sb(dst, 66, 110) + mc_sb(dst, 67, 103) in
  let c17 = mc_sb(dst, 68, 114) + mc_sb(dst, 69, 101) + mc_sb(dst, 70, 115) + mc_sb(dst, 71, 115) in
  let c18 = mc_sb(dst, 72, 45) + mc_sb(dst, 73, 104) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 110) in
  let c19 = mc_sb(dst, 76, 100) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 104) + mc_sb(dst, 79, 97) in
  let c20 = mc_sb(dst, 80, 107) + mc_sb(dst, 81, 101) + mc_sb(dst, 82, 46) + mc_sb(dst, 83, 108) in
  let c21 = mc_sb(dst, 84, 111) + mc_sb(dst, 85, 103) + mc_sb(dst, 86, 32) + mc_sb(dst, 87, 114) in
  let c22 = mc_sb(dst, 88, 105) + mc_sb(dst, 89, 110) + mc_sb(dst, 90, 103) + mc_sb(dst, 91, 61) in
  let c23 = mc_sb(dst, 92, 49) + mc_sb(dst, 93, 54) + mc_sb(dst, 94, 77) + mc_sb(dst, 95, 66) in
  let c24 = mc_sb(dst, 96, 120) + mc_sb(dst, 97, 56) + mc_sb(dst, 98, 32) + mc_sb(dst, 99, 116) in
  let c25 = mc_sb(dst, 100, 99) + mc_sb(dst, 101, 112) + mc_sb(dst, 102, 100) + mc_sb(dst, 103, 117) in
  let c26 = mc_sb(dst, 104, 109) + mc_sb(dst, 105, 112) + mc_sb(dst, 106, 61) + mc_sb(dst, 107, 109) in
  let c27 = mc_sb(dst, 108, 105) + mc_sb(dst, 109, 115) + mc_sb(dst, 110, 115) + mc_sb(dst, 111, 105) in
  let c28 = mc_sb(dst, 112, 110) + mc_sb(dst, 113, 103) + mc_sb(dst, 114, 10) + mc_sb(dst, 115, 0) in
  115 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28) & 0);

/// 3-part fail-closed error for missing --tcpdump path argument
effect(mmap) fn mc_io_err_tcpdump(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 69) + mc_sb(dst, 1, 82) + mc_sb(dst, 2, 82) + mc_sb(dst, 3, 32) in
  let c1 = mc_sb(dst, 4, 105) + mc_sb(dst, 5, 110) + mc_sb(dst, 6, 103) + mc_sb(dst, 7, 114) in
  let c2 = mc_sb(dst, 8, 101) + mc_sb(dst, 9, 115) + mc_sb(dst, 10, 115) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 104) + mc_sb(dst, 13, 97) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 100) in
  let c4 = mc_sb(dst, 16, 115) + mc_sb(dst, 17, 104) + mc_sb(dst, 18, 97) + mc_sb(dst, 19, 107) in
  let c5 = mc_sb(dst, 20, 101) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 97) in
  let c6 = mc_sb(dst, 24, 112) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 117) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 101) + mc_sb(dst, 29, 32) + mc_sb(dst, 30, 45) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 116) + mc_sb(dst, 33, 99) + mc_sb(dst, 34, 112) + mc_sb(dst, 35, 100) in
  let c9 = mc_sb(dst, 36, 117) + mc_sb(dst, 37, 109) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 58) in
  let c10 = mc_sb(dst, 40, 32) + mc_sb(dst, 41, 109) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 115) + mc_sb(dst, 45, 105) + mc_sb(dst, 46, 110) + mc_sb(dst, 47, 103) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 112) + mc_sb(dst, 50, 97) + mc_sb(dst, 51, 116) in
  let c13 = mc_sb(dst, 52, 104) + mc_sb(dst, 53, 59) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 102) in
  let c14 = mc_sb(dst, 56, 105) + mc_sb(dst, 57, 120) + mc_sb(dst, 58, 58) + mc_sb(dst, 59, 32) in
  let c15 = mc_sb(dst, 60, 112) + mc_sb(dst, 61, 97) + mc_sb(dst, 62, 115) + mc_sb(dst, 63, 115) in
  let c16 = mc_sb(dst, 64, 32) + mc_sb(dst, 65, 45) + mc_sb(dst, 66, 45) + mc_sb(dst, 67, 116) in
  let c17 = mc_sb(dst, 68, 99) + mc_sb(dst, 69, 112) + mc_sb(dst, 70, 100) + mc_sb(dst, 71, 117) in
  let c18 = mc_sb(dst, 72, 109) + mc_sb(dst, 73, 112) + mc_sb(dst, 74, 32) + mc_sb(dst, 75, 60) in
  let c19 = mc_sb(dst, 76, 98) + mc_sb(dst, 77, 105) + mc_sb(dst, 78, 110) + mc_sb(dst, 79, 97) in
  let c20 = mc_sb(dst, 80, 114) + mc_sb(dst, 81, 121) + mc_sb(dst, 82, 95) + mc_sb(dst, 83, 112) in
  let c21 = mc_sb(dst, 84, 97) + mc_sb(dst, 85, 116) + mc_sb(dst, 86, 104) + mc_sb(dst, 87, 62) in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Stage 5 + real I/O parity selftest PASS banner
effect(mmap) fn mc_io_st_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 83) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 76) + mc_sb(dst, 3, 70) in
  let c1 = mc_sb(dst, 4, 84) + mc_sb(dst, 5, 69) + mc_sb(dst, 6, 83) + mc_sb(dst, 7, 84) in
  let c2 = mc_sb(dst, 8, 95) + mc_sb(dst, 9, 79) + mc_sb(dst, 10, 75) + mc_sb(dst, 11, 32) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 95) + mc_sb(dst, 15, 109) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 108) + mc_sb(dst, 18, 116) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 108) in
  let c6 = mc_sb(dst, 24, 95) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 116) + mc_sb(dst, 29, 101) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 95) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 114) + mc_sb(dst, 39, 101) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 95) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 97) + mc_sb(dst, 46, 103) + mc_sb(dst, 47, 101) in
  let c12 = mc_sb(dst, 48, 53) + mc_sb(dst, 49, 95) + mc_sb(dst, 50, 105) + mc_sb(dst, 51, 111) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 109) + mc_sb(dst, 54, 111) + mc_sb(dst, 55, 100) in
  let c14 = mc_sb(dst, 56, 101) + mc_sb(dst, 57, 115) + mc_sb(dst, 58, 61) + mc_sb(dst, 59, 49) in
  let c15 = mc_sb(dst, 60, 50) + mc_sb(dst, 61, 32) + mc_sb(dst, 62, 115) + mc_sb(dst, 63, 50) in
  let c16 = mc_sb(dst, 64, 61) + mc_sb(dst, 65, 51) + mc_sb(dst, 66, 32) + mc_sb(dst, 67, 115) in
  let c17 = mc_sb(dst, 68, 51) + mc_sb(dst, 69, 61) + mc_sb(dst, 70, 51) + mc_sb(dst, 71, 32) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 52) + mc_sb(dst, 74, 61) + mc_sb(dst, 75, 54) in
  let c19 = mc_sb(dst, 76, 32) + mc_sb(dst, 77, 115) + mc_sb(dst, 78, 53) + mc_sb(dst, 79, 61) in
  let c20 = mc_sb(dst, 80, 55) + mc_sb(dst, 81, 32) + mc_sb(dst, 82, 105) + mc_sb(dst, 83, 111) in
  let c21 = mc_sb(dst, 84, 61) + mc_sb(dst, 85, 56) + mc_sb(dst, 86, 32) + mc_sb(dst, 87, 112) in
  let c22 = mc_sb(dst, 88, 97) + mc_sb(dst, 89, 114) + mc_sb(dst, 90, 115) + mc_sb(dst, 91, 101) in
  let c23 = mc_sb(dst, 92, 114) + mc_sb(dst, 93, 115) + mc_sb(dst, 94, 61) + mc_sb(dst, 95, 56) in
  let c24 = mc_sb(dst, 96, 10) + mc_sb(dst, 97, 0) in
  97 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Exact NUL-terminated match for --meminfo flag
effect(mmap) fn mc_eq_flag_meminfo(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 109 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 109 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 110 && mc_ub(p, 7) == 102 && mc_ub(p, 8) == 111 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default /proc/meminfo path for real I/O probe
effect(mmap) fn mc_io_rrpg_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 112) + mc_sb(dst, 2, 114) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 47) + mc_sb(dst, 6, 109) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 109) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 102) in
  let c3 = mc_sb(dst, 12, 111) + mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for ru-resource-policy-guard when /proc/meminfo readable
effect(mmap) fn mc_io_rrpg_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 117) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 112) + mc_sb(dst, 21, 111) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 105) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 121) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 103) in
  let c7 = mc_sb(dst, 28, 117) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 109) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 105) + mc_sb(dst, 37, 110) + mc_sb(dst, 38, 102) + mc_sb(dst, 39, 111) in
  let c10 = mc_sb(dst, 40, 61) + mc_sb(dst, 41, 111) + mc_sb(dst, 42, 107) + mc_sb(dst, 43, 10) in
  let c11 = mc_sb(dst, 44, 0) in
  44 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Real I/O output for ru-resource-policy-guard when target missing or symlink
effect(mmap) fn mc_io_rrpg_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 101) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 117) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 101) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 112) + mc_sb(dst, 21, 111) + mc_sb(dst, 22, 108) + mc_sb(dst, 23, 105) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 121) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 103) in
  let c7 = mc_sb(dst, 28, 117) + mc_sb(dst, 29, 97) + mc_sb(dst, 30, 114) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 32) + mc_sb(dst, 33, 109) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 105) + mc_sb(dst, 37, 110) + mc_sb(dst, 38, 102) + mc_sb(dst, 39, 111) in
  let c10 = mc_sb(dst, 40, 61) + mc_sb(dst, 41, 109) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 115) + mc_sb(dst, 45, 105) + mc_sb(dst, 46, 110) + mc_sb(dst, 47, 103) in
  let c12 = mc_sb(dst, 48, 10) + mc_sb(dst, 49, 0) in
  49 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --meminfo value missing
effect(mmap) fn mc_io_err_meminfo(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 114) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 45) + mc_sb(dst, 9, 114) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 111) + mc_sb(dst, 13, 117) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 99) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 112) + mc_sb(dst, 19, 111) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 105) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 121) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 103) + mc_sb(dst, 26, 117) + mc_sb(dst, 27, 97) in
  let c7 = mc_sb(dst, 28, 114) + mc_sb(dst, 29, 100) + mc_sb(dst, 30, 32) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 45) + mc_sb(dst, 33, 109) + mc_sb(dst, 34, 101) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 105) + mc_sb(dst, 37, 110) + mc_sb(dst, 38, 102) + mc_sb(dst, 39, 111) in
  let c10 = mc_sb(dst, 40, 32) + mc_sb(dst, 41, 109) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 115) + mc_sb(dst, 45, 105) + mc_sb(dst, 46, 110) + mc_sb(dst, 47, 103) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 112) + mc_sb(dst, 50, 97) + mc_sb(dst, 51, 116) in
  let c13 = mc_sb(dst, 52, 104) + mc_sb(dst, 53, 59) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 87) in
  let c14 = mc_sb(dst, 56, 72) + mc_sb(dst, 57, 89) + mc_sb(dst, 58, 58) + mc_sb(dst, 59, 32) in
  let c15 = mc_sb(dst, 60, 102) + mc_sb(dst, 61, 108) + mc_sb(dst, 62, 97) + mc_sb(dst, 63, 103) in
  let c16 = mc_sb(dst, 64, 32) + mc_sb(dst, 65, 114) + mc_sb(dst, 66, 101) + mc_sb(dst, 67, 113) in
  let c17 = mc_sb(dst, 68, 117) + mc_sb(dst, 69, 105) + mc_sb(dst, 70, 114) + mc_sb(dst, 71, 101) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 112) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 116) + mc_sb(dst, 77, 104) + mc_sb(dst, 78, 32) + mc_sb(dst, 79, 118) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 108) + mc_sb(dst, 82, 117) + mc_sb(dst, 83, 101) in
  let c21 = mc_sb(dst, 84, 59) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 70) + mc_sb(dst, 87, 73) in
  let c22 = mc_sb(dst, 88, 88) + mc_sb(dst, 89, 58) + mc_sb(dst, 90, 32) + mc_sb(dst, 91, 112) in
  let c23 = mc_sb(dst, 92, 97) + mc_sb(dst, 93, 115) + mc_sb(dst, 94, 115) + mc_sb(dst, 95, 32) in
  let c24 = mc_sb(dst, 96, 45) + mc_sb(dst, 97, 45) + mc_sb(dst, 98, 109) + mc_sb(dst, 99, 101) in
  let c25 = mc_sb(dst, 100, 109) + mc_sb(dst, 101, 105) + mc_sb(dst, 102, 110) + mc_sb(dst, 103, 102) in
  let c26 = mc_sb(dst, 104, 111) + mc_sb(dst, 105, 32) + mc_sb(dst, 106, 60) + mc_sb(dst, 107, 112) in
  let c27 = mc_sb(dst, 108, 97) + mc_sb(dst, 109, 116) + mc_sb(dst, 110, 104) + mc_sb(dst, 111, 62) in
  let c28 = mc_sb(dst, 112, 10) + mc_sb(dst, 113, 0) in
  113 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28) & 0);

/// Exact NUL-terminated match for --tls-dir flag
effect(mmap) fn mc_eq_flag_tlsdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 115 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default /etc/ssl path for vpn-domain-tls real I/O probe
effect(mmap) fn mc_io_vdt_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 101) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 99) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 115) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 108) in
  let c2 = mc_sb(dst, 8, 0) in
  8 + ((c0 + c1 + c2) & 0);

/// Real I/O output for vpn-domain-tls when tls dir exists and is not symlink
effect(mmap) fn mc_io_vdt_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 118) + mc_sb(dst, 9, 112) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 109) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 105) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 108) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 111) in
  let c7 = mc_sb(dst, 28, 107) + mc_sb(dst, 29, 10) + mc_sb(dst, 30, 0) in
  30 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Real I/O output for vpn-domain-tls when target missing or symlink
effect(mmap) fn mc_io_vdt_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 118) + mc_sb(dst, 9, 112) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 109) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 105) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 108) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 109) in
  let c7 = mc_sb(dst, 28, 105) + mc_sb(dst, 29, 115) + mc_sb(dst, 30, 115) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 110) + mc_sb(dst, 33, 103) + mc_sb(dst, 34, 10) + mc_sb(dst, 35, 0) in
  35 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --tls-dir value missing
effect(mmap) fn mc_io_err_tlsdir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 118) + mc_sb(dst, 7, 112) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 100) + mc_sb(dst, 11, 111) in
  let c3 = mc_sb(dst, 12, 109) + mc_sb(dst, 13, 97) + mc_sb(dst, 14, 105) + mc_sb(dst, 15, 110) in
  let c4 = mc_sb(dst, 16, 45) + mc_sb(dst, 17, 116) + mc_sb(dst, 18, 108) + mc_sb(dst, 19, 115) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 108) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 100) in
  let c7 = mc_sb(dst, 28, 105) + mc_sb(dst, 29, 114) + mc_sb(dst, 30, 32) + mc_sb(dst, 31, 109) in
  let c8 = mc_sb(dst, 32, 105) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 32) + mc_sb(dst, 39, 112) in
  let c10 = mc_sb(dst, 40, 97) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 104) + mc_sb(dst, 43, 59) in
  let c11 = mc_sb(dst, 44, 32) + mc_sb(dst, 45, 87) + mc_sb(dst, 46, 72) + mc_sb(dst, 47, 89) in
  let c12 = mc_sb(dst, 48, 58) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 102) + mc_sb(dst, 51, 108) in
  let c13 = mc_sb(dst, 52, 97) + mc_sb(dst, 53, 103) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 114) in
  let c14 = mc_sb(dst, 56, 101) + mc_sb(dst, 57, 113) + mc_sb(dst, 58, 117) + mc_sb(dst, 59, 105) in
  let c15 = mc_sb(dst, 60, 114) + mc_sb(dst, 61, 101) + mc_sb(dst, 62, 115) + mc_sb(dst, 63, 32) in
  let c16 = mc_sb(dst, 64, 112) + mc_sb(dst, 65, 97) + mc_sb(dst, 66, 116) + mc_sb(dst, 67, 104) in
  let c17 = mc_sb(dst, 68, 32) + mc_sb(dst, 69, 118) + mc_sb(dst, 70, 97) + mc_sb(dst, 71, 108) in
  let c18 = mc_sb(dst, 72, 117) + mc_sb(dst, 73, 101) + mc_sb(dst, 74, 59) + mc_sb(dst, 75, 32) in
  let c19 = mc_sb(dst, 76, 70) + mc_sb(dst, 77, 73) + mc_sb(dst, 78, 88) + mc_sb(dst, 79, 58) in
  let c20 = mc_sb(dst, 80, 32) + mc_sb(dst, 81, 112) + mc_sb(dst, 82, 97) + mc_sb(dst, 83, 115) in
  let c21 = mc_sb(dst, 84, 115) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 45) + mc_sb(dst, 87, 45) in
  let c22 = mc_sb(dst, 88, 116) + mc_sb(dst, 89, 108) + mc_sb(dst, 90, 115) + mc_sb(dst, 91, 45) in
  let c23 = mc_sb(dst, 92, 100) + mc_sb(dst, 93, 105) + mc_sb(dst, 94, 114) + mc_sb(dst, 95, 32) in
  let c24 = mc_sb(dst, 96, 60) + mc_sb(dst, 97, 112) + mc_sb(dst, 98, 97) + mc_sb(dst, 99, 116) in
  let c25 = mc_sb(dst, 100, 104) + mc_sb(dst, 101, 62) + mc_sb(dst, 102, 10) + mc_sb(dst, 103, 0) in
  103 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for vpn-domain-tls tls=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_vdt_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_vdt_ok(mb) : mc_io_vdt_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --tls-dir for Step 8 regression guard
effect(mmap) fn mc_io_vdt_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 108) in
  let c1 = mc_sb(dst, 4, 115) + mc_sb(dst, 5, 45) + mc_sb(dst, 6, 100) + mc_sb(dst, 7, 105) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 0) in
  9 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 8 (vpn-domain-tls)
effect(mmap) fn mc_vdt_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_vdt_ok(buf) in
  let ms_l = mc_io_vdt_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_vdt_def_path(buf + 256) in
  let r1 = dp_l == 8 ? 0 : 1 in
  let fl_l = mc_io_vdt_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_tlsdir(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_tlsdir(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Exact NUL-terminated match for --cert-dir flag
effect(mmap) fn mc_eq_flag_certdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 99 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 114 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 100 && mc_ub(p, 8) == 105 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 0) ? 1 : 0;

/// Default /etc/ssl/certs path for public-origin-cert-sync real I/O probe
effect(mmap) fn mc_io_pocs_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 101) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 99) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 115) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 108) in
  let c2 = mc_sb(dst, 8, 47) + mc_sb(dst, 9, 99) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for public-origin-cert-sync when cert dir exists and is not symlink
effect(mmap) fn mc_io_pocs_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 112) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 98) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 111) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 105) + mc_sb(dst, 18, 103) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 110) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 101) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 121) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 99) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 99) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 114) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 115) + mc_sb(dst, 37, 61) + mc_sb(dst, 38, 111) + mc_sb(dst, 39, 107) in
  let c10 = mc_sb(dst, 40, 10) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Real I/O output for public-origin-cert-sync when target missing or symlink
effect(mmap) fn mc_io_pocs_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 112) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 98) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 45) + mc_sb(dst, 15, 111) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 105) + mc_sb(dst, 18, 103) + mc_sb(dst, 19, 105) in
  let c5 = mc_sb(dst, 20, 110) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 101) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 116) + mc_sb(dst, 26, 45) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 121) + mc_sb(dst, 29, 110) + mc_sb(dst, 30, 99) + mc_sb(dst, 31, 32) in
  let c8 = mc_sb(dst, 32, 99) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 114) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 115) + mc_sb(dst, 37, 61) + mc_sb(dst, 38, 109) + mc_sb(dst, 39, 105) in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 110) in
  let c11 = mc_sb(dst, 44, 103) + mc_sb(dst, 45, 10) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --cert-dir value missing
effect(mmap) fn mc_io_err_certdir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 112) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 98) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 105) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 111) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 103) + mc_sb(dst, 17, 105) + mc_sb(dst, 18, 110) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 99) + mc_sb(dst, 21, 101) + mc_sb(dst, 22, 114) + mc_sb(dst, 23, 116) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 121) + mc_sb(dst, 27, 110) in
  let c7 = mc_sb(dst, 28, 99) + mc_sb(dst, 29, 32) + mc_sb(dst, 30, 45) + mc_sb(dst, 31, 45) in
  let c8 = mc_sb(dst, 32, 99) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 114) + mc_sb(dst, 35, 116) in
  let c9 = mc_sb(dst, 36, 45) + mc_sb(dst, 37, 100) + mc_sb(dst, 38, 105) + mc_sb(dst, 39, 114) in
  let c10 = mc_sb(dst, 40, 32) + mc_sb(dst, 41, 109) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 115) in
  let c11 = mc_sb(dst, 44, 115) + mc_sb(dst, 45, 105) + mc_sb(dst, 46, 110) + mc_sb(dst, 47, 103) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 112) + mc_sb(dst, 50, 97) + mc_sb(dst, 51, 116) in
  let c13 = mc_sb(dst, 52, 104) + mc_sb(dst, 53, 59) + mc_sb(dst, 54, 32) + mc_sb(dst, 55, 87) in
  let c14 = mc_sb(dst, 56, 72) + mc_sb(dst, 57, 89) + mc_sb(dst, 58, 58) + mc_sb(dst, 59, 32) in
  let c15 = mc_sb(dst, 60, 102) + mc_sb(dst, 61, 108) + mc_sb(dst, 62, 97) + mc_sb(dst, 63, 103) in
  let c16 = mc_sb(dst, 64, 32) + mc_sb(dst, 65, 114) + mc_sb(dst, 66, 101) + mc_sb(dst, 67, 113) in
  let c17 = mc_sb(dst, 68, 117) + mc_sb(dst, 69, 105) + mc_sb(dst, 70, 114) + mc_sb(dst, 71, 101) in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 112) + mc_sb(dst, 75, 97) in
  let c19 = mc_sb(dst, 76, 116) + mc_sb(dst, 77, 104) + mc_sb(dst, 78, 32) + mc_sb(dst, 79, 118) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 108) + mc_sb(dst, 82, 117) + mc_sb(dst, 83, 101) in
  let c21 = mc_sb(dst, 84, 59) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 70) + mc_sb(dst, 87, 73) in
  let c22 = mc_sb(dst, 88, 88) + mc_sb(dst, 89, 58) + mc_sb(dst, 90, 32) + mc_sb(dst, 91, 112) in
  let c23 = mc_sb(dst, 92, 97) + mc_sb(dst, 93, 115) + mc_sb(dst, 94, 115) + mc_sb(dst, 95, 32) in
  let c24 = mc_sb(dst, 96, 45) + mc_sb(dst, 97, 45) + mc_sb(dst, 98, 99) + mc_sb(dst, 99, 101) in
  let c25 = mc_sb(dst, 100, 114) + mc_sb(dst, 101, 116) + mc_sb(dst, 102, 45) + mc_sb(dst, 103, 100) in
  let c26 = mc_sb(dst, 104, 105) + mc_sb(dst, 105, 114) + mc_sb(dst, 106, 32) + mc_sb(dst, 107, 60) in
  let c27 = mc_sb(dst, 108, 112) + mc_sb(dst, 109, 97) + mc_sb(dst, 110, 116) + mc_sb(dst, 111, 104) in
  let c28 = mc_sb(dst, 112, 62) + mc_sb(dst, 113, 10) + mc_sb(dst, 114, 0) in
  114 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for public-origin-cert-sync certs=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_pocs_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_pocs_ok(mb) : mc_io_pocs_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --cert-dir for Step 7 regression guard
effect(mmap) fn mc_io_pocs_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 99) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 114) + mc_sb(dst, 5, 116) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 100) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 114) + mc_sb(dst, 10, 0) in
  10 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 7 (public-origin-cert-sync)
effect(mmap) fn mc_pocs_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_pocs_ok(buf) in
  let ms_l = mc_io_pocs_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_pocs_def_path(buf + 256) in
  let r1 = dp_l == 14 ? 0 : 1 in
  let fl_l = mc_io_pocs_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_certdir(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_certdir(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Exact NUL-terminated match for --sync-dir flag
effect(mmap) fn mc_eq_flag_syncdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 115 && mc_ub(p, 3) == 121 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 100 && mc_ub(p, 8) == 105 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 0) ? 1 : 0;

/// Default /usr/local/libexec/gs path for fleet-direct-sync real I/O probe
effect(mmap) fn mc_io_fds_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 117) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 108) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 105) + mc_sb(dst, 13, 98) + mc_sb(dst, 14, 101) + mc_sb(dst, 15, 120) in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 0) in
  21 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Real I/O output for fleet-direct-sync when sync dir exists and is not symlink
effect(mmap) fn mc_io_fds_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 102) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 100) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 121) + mc_sb(dst, 23, 110) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 32) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 121) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 100) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 61) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 107) in
  let c9 = mc_sb(dst, 36, 10) + mc_sb(dst, 37, 0) in
  37 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Real I/O output for fleet-direct-sync when target missing or symlink
effect(mmap) fn mc_io_fds_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 102) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 100) + mc_sb(dst, 15, 105) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 116) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 115) + mc_sb(dst, 22, 121) + mc_sb(dst, 23, 110) in
  let c6 = mc_sb(dst, 24, 99) + mc_sb(dst, 25, 32) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 121) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 100) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 61) + mc_sb(dst, 34, 109) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 115) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 105) + mc_sb(dst, 39, 110) in
  let c10 = mc_sb(dst, 40, 103) + mc_sb(dst, 41, 10) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --sync-dir value missing
effect(mmap) fn mc_io_err_syncdir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 102) + mc_sb(dst, 7, 108) in
  let c2 = mc_sb(dst, 8, 101) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 45) in
  let c3 = mc_sb(dst, 12, 100) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 99) + mc_sb(dst, 17, 116) + mc_sb(dst, 18, 45) + mc_sb(dst, 19, 115) in
  let c5 = mc_sb(dst, 20, 121) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 99) + mc_sb(dst, 23, 32) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 45) + mc_sb(dst, 26, 115) + mc_sb(dst, 27, 121) in
  let c7 = mc_sb(dst, 28, 110) + mc_sb(dst, 29, 99) + mc_sb(dst, 30, 45) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 105) + mc_sb(dst, 33, 114) + mc_sb(dst, 34, 32) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 105) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 115) + mc_sb(dst, 39, 105) in
  let c10 = mc_sb(dst, 40, 110) + mc_sb(dst, 41, 103) + mc_sb(dst, 42, 32) + mc_sb(dst, 43, 112) in
  let c11 = mc_sb(dst, 44, 97) + mc_sb(dst, 45, 116) + mc_sb(dst, 46, 104) + mc_sb(dst, 47, 59) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 87) + mc_sb(dst, 50, 72) + mc_sb(dst, 51, 89) in
  let c13 = mc_sb(dst, 52, 58) + mc_sb(dst, 53, 32) + mc_sb(dst, 54, 102) + mc_sb(dst, 55, 108) in
  let c14 = mc_sb(dst, 56, 97) + mc_sb(dst, 57, 103) + mc_sb(dst, 58, 32) + mc_sb(dst, 59, 114) in
  let c15 = mc_sb(dst, 60, 101) + mc_sb(dst, 61, 113) + mc_sb(dst, 62, 117) + mc_sb(dst, 63, 105) in
  let c16 = mc_sb(dst, 64, 114) + mc_sb(dst, 65, 101) + mc_sb(dst, 66, 115) + mc_sb(dst, 67, 32) in
  let c17 = mc_sb(dst, 68, 112) + mc_sb(dst, 69, 97) + mc_sb(dst, 70, 116) + mc_sb(dst, 71, 104) in
  let c18 = mc_sb(dst, 72, 32) + mc_sb(dst, 73, 118) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 108) in
  let c19 = mc_sb(dst, 76, 117) + mc_sb(dst, 77, 101) + mc_sb(dst, 78, 59) + mc_sb(dst, 79, 32) in
  let c20 = mc_sb(dst, 80, 70) + mc_sb(dst, 81, 73) + mc_sb(dst, 82, 88) + mc_sb(dst, 83, 58) in
  let c21 = mc_sb(dst, 84, 32) + mc_sb(dst, 85, 112) + mc_sb(dst, 86, 97) + mc_sb(dst, 87, 115) in
  let c22 = mc_sb(dst, 88, 115) + mc_sb(dst, 89, 32) + mc_sb(dst, 90, 45) + mc_sb(dst, 91, 45) in
  let c23 = mc_sb(dst, 92, 115) + mc_sb(dst, 93, 121) + mc_sb(dst, 94, 110) + mc_sb(dst, 95, 99) in
  let c24 = mc_sb(dst, 96, 45) + mc_sb(dst, 97, 100) + mc_sb(dst, 98, 105) + mc_sb(dst, 99, 114) in
  let c25 = mc_sb(dst, 100, 32) + mc_sb(dst, 101, 60) + mc_sb(dst, 102, 112) + mc_sb(dst, 103, 97) in
  let c26 = mc_sb(dst, 104, 116) + mc_sb(dst, 105, 104) + mc_sb(dst, 106, 62) + mc_sb(dst, 107, 10) in
  let c27 = mc_sb(dst, 108, 0) in
  108 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for fleet-direct-sync syncdir=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_fds_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_fds_ok(mb) : mc_io_fds_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --sync-dir for Step 6 regression guard
effect(mmap) fn mc_io_fds_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 121) in
  let c1 = mc_sb(dst, 4, 110) + mc_sb(dst, 5, 99) + mc_sb(dst, 6, 45) + mc_sb(dst, 7, 100) in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 114) + mc_sb(dst, 10, 0) in
  10 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 6 (fleet-direct-sync)
effect(mmap) fn mc_fds_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_fds_ok(buf) in
  let ms_l = mc_io_fds_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_fds_def_path(buf + 256) in
  let r1 = dp_l == 21 ? 0 : 1 in
  let fl_l = mc_io_fds_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_syncdir(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_syncdir(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Exact NUL-terminated match for --backup-dir flag
effect(mmap) fn mc_eq_flag_bkdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 98 && mc_ub(p, 3) == 97 && mc_ub(p, 4) == 99 && mc_ub(p, 5) == 107 && mc_ub(p, 6) == 117 && mc_ub(p, 7) == 112 && mc_ub(p, 8) == 45 && mc_ub(p, 9) == 100 && mc_ub(p, 10) == 105 && mc_ub(p, 11) == 114 && mc_ub(p, 12) == 0) ? 1 : 0;

/// Default /var/backups path for auth-ha-backup real I/O probe
effect(mmap) fn mc_io_ahb_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 118) + mc_sb(dst, 2, 97) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 47) + mc_sb(dst, 5, 98) + mc_sb(dst, 6, 97) + mc_sb(dst, 7, 99) in
  let c2 = mc_sb(dst, 8, 107) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for auth-ha-backup when backup dir exists and is not symlink
effect(mmap) fn mc_io_ahb_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 104) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 104) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 98) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 107) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 112) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 98) in
  let c6 = mc_sb(dst, 24, 97) + mc_sb(dst, 25, 99) + mc_sb(dst, 26, 107) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 115) + mc_sb(dst, 30, 61) + mc_sb(dst, 31, 111) in
  let c8 = mc_sb(dst, 32, 107) + mc_sb(dst, 33, 10) + mc_sb(dst, 34, 0) in
  34 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Real I/O output for auth-ha-backup when target missing or symlink
effect(mmap) fn mc_io_ahb_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 104) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 104) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 98) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 99) + mc_sb(dst, 19, 107) in
  let c5 = mc_sb(dst, 20, 117) + mc_sb(dst, 21, 112) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 98) in
  let c6 = mc_sb(dst, 24, 97) + mc_sb(dst, 25, 99) + mc_sb(dst, 26, 107) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 115) + mc_sb(dst, 30, 61) + mc_sb(dst, 31, 109) in
  let c8 = mc_sb(dst, 32, 105) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 115) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 110) + mc_sb(dst, 37, 103) + mc_sb(dst, 38, 10) + mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --backup-dir value missing
effect(mmap) fn mc_io_err_bkdir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 97) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 116) + mc_sb(dst, 9, 104) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 104) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 45) + mc_sb(dst, 14, 98) + mc_sb(dst, 15, 97) in
  let c4 = mc_sb(dst, 16, 99) + mc_sb(dst, 17, 107) + mc_sb(dst, 18, 117) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 98) in
  let c6 = mc_sb(dst, 24, 97) + mc_sb(dst, 25, 99) + mc_sb(dst, 26, 107) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 45) + mc_sb(dst, 30, 100) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 109) + mc_sb(dst, 35, 105) in
  let c9 = mc_sb(dst, 36, 115) + mc_sb(dst, 37, 115) + mc_sb(dst, 38, 105) + mc_sb(dst, 39, 110) in
  let c10 = mc_sb(dst, 40, 103) + mc_sb(dst, 41, 32) + mc_sb(dst, 42, 112) + mc_sb(dst, 43, 97) in
  let c11 = mc_sb(dst, 44, 116) + mc_sb(dst, 45, 104) + mc_sb(dst, 46, 59) + mc_sb(dst, 47, 32) in
  let c12 = mc_sb(dst, 48, 87) + mc_sb(dst, 49, 72) + mc_sb(dst, 50, 89) + mc_sb(dst, 51, 58) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 102) + mc_sb(dst, 54, 108) + mc_sb(dst, 55, 97) in
  let c14 = mc_sb(dst, 56, 103) + mc_sb(dst, 57, 32) + mc_sb(dst, 58, 114) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 113) + mc_sb(dst, 61, 117) + mc_sb(dst, 62, 105) + mc_sb(dst, 63, 114) in
  let c16 = mc_sb(dst, 64, 101) + mc_sb(dst, 65, 115) + mc_sb(dst, 66, 32) + mc_sb(dst, 67, 112) in
  let c17 = mc_sb(dst, 68, 97) + mc_sb(dst, 69, 116) + mc_sb(dst, 70, 104) + mc_sb(dst, 71, 32) in
  let c18 = mc_sb(dst, 72, 118) + mc_sb(dst, 73, 97) + mc_sb(dst, 74, 108) + mc_sb(dst, 75, 117) in
  let c19 = mc_sb(dst, 76, 101) + mc_sb(dst, 77, 59) + mc_sb(dst, 78, 32) + mc_sb(dst, 79, 70) in
  let c20 = mc_sb(dst, 80, 73) + mc_sb(dst, 81, 88) + mc_sb(dst, 82, 58) + mc_sb(dst, 83, 32) in
  let c21 = mc_sb(dst, 84, 112) + mc_sb(dst, 85, 97) + mc_sb(dst, 86, 115) + mc_sb(dst, 87, 115) in
  let c22 = mc_sb(dst, 88, 32) + mc_sb(dst, 89, 45) + mc_sb(dst, 90, 45) + mc_sb(dst, 91, 98) in
  let c23 = mc_sb(dst, 92, 97) + mc_sb(dst, 93, 99) + mc_sb(dst, 94, 107) + mc_sb(dst, 95, 117) in
  let c24 = mc_sb(dst, 96, 112) + mc_sb(dst, 97, 45) + mc_sb(dst, 98, 100) + mc_sb(dst, 99, 105) in
  let c25 = mc_sb(dst, 100, 114) + mc_sb(dst, 101, 32) + mc_sb(dst, 102, 60) + mc_sb(dst, 103, 112) in
  let c26 = mc_sb(dst, 104, 97) + mc_sb(dst, 105, 116) + mc_sb(dst, 106, 104) + mc_sb(dst, 107, 62) in
  let c27 = mc_sb(dst, 108, 10) + mc_sb(dst, 109, 0) in
  109 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for auth-ha-backup backups=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_ahb_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_ahb_ok(mb) : mc_io_ahb_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --backup-dir for Step 5 regression guard
effect(mmap) fn mc_io_ahb_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 98) + mc_sb(dst, 3, 97) in
  let c1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 107) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 112) in
  let c2 = mc_sb(dst, 8, 45) + mc_sb(dst, 9, 100) + mc_sb(dst, 10, 105) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 5 (auth-ha-backup)
effect(mmap) fn mc_ahb_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_ahb_ok(buf) in
  let ms_l = mc_io_ahb_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_ahb_def_path(buf + 256) in
  let r1 = dp_l == 12 ? 0 : 1 in
  let fl_l = mc_io_ahb_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_bkdir(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_bkdir(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Exact NUL-terminated match for --tmp-dir flag
effect(mmap) fn mc_eq_flag_tmpdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 109 && mc_ub(p, 4) == 112 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default /tmp path for safe-cleanup real I/O probe
effect(mmap) fn mc_io_sc_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 116) + mc_sb(dst, 2, 109) + mc_sb(dst, 3, 112) in
  let c1 = mc_sb(dst, 4, 0) in
  4 + ((c0 + c1) & 0);

/// Real I/O output for safe-cleanup when tmp dir exists and is not symlink
effect(mmap) fn mc_io_sc_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 115) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 102) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 108) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 97) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 117) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 109) + mc_sb(dst, 23, 112) in
  let c6 = mc_sb(dst, 24, 61) + mc_sb(dst, 25, 111) + mc_sb(dst, 26, 107) + mc_sb(dst, 27, 10) in
  let c7 = mc_sb(dst, 28, 0) in
  28 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Real I/O output for safe-cleanup when target missing or symlink
effect(mmap) fn mc_io_sc_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 115) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 102) + mc_sb(dst, 11, 101) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 99) + mc_sb(dst, 14, 108) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 97) + mc_sb(dst, 17, 110) + mc_sb(dst, 18, 117) + mc_sb(dst, 19, 112) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 109) + mc_sb(dst, 23, 112) in
  let c6 = mc_sb(dst, 24, 61) + mc_sb(dst, 25, 109) + mc_sb(dst, 26, 105) + mc_sb(dst, 27, 115) in
  let c7 = mc_sb(dst, 28, 115) + mc_sb(dst, 29, 105) + mc_sb(dst, 30, 110) + mc_sb(dst, 31, 103) in
  let c8 = mc_sb(dst, 32, 10) + mc_sb(dst, 33, 0) in
  33 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --tmp-dir value missing
effect(mmap) fn mc_io_err_tmpdir(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 97) in
  let c2 = mc_sb(dst, 8, 102) + mc_sb(dst, 9, 101) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 108) + mc_sb(dst, 13, 101) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 110) in
  let c4 = mc_sb(dst, 16, 117) + mc_sb(dst, 17, 112) + mc_sb(dst, 18, 32) + mc_sb(dst, 19, 45) in
  let c5 = mc_sb(dst, 20, 45) + mc_sb(dst, 21, 116) + mc_sb(dst, 22, 109) + mc_sb(dst, 23, 112) in
  let c6 = mc_sb(dst, 24, 45) + mc_sb(dst, 25, 100) + mc_sb(dst, 26, 105) + mc_sb(dst, 27, 114) in
  let c7 = mc_sb(dst, 28, 32) + mc_sb(dst, 29, 109) + mc_sb(dst, 30, 105) + mc_sb(dst, 31, 115) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 105) + mc_sb(dst, 34, 110) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 32) + mc_sb(dst, 37, 112) + mc_sb(dst, 38, 97) + mc_sb(dst, 39, 116) in
  let c10 = mc_sb(dst, 40, 104) + mc_sb(dst, 41, 59) + mc_sb(dst, 42, 32) + mc_sb(dst, 43, 87) in
  let c11 = mc_sb(dst, 44, 72) + mc_sb(dst, 45, 89) + mc_sb(dst, 46, 58) + mc_sb(dst, 47, 32) in
  let c12 = mc_sb(dst, 48, 102) + mc_sb(dst, 49, 108) + mc_sb(dst, 50, 97) + mc_sb(dst, 51, 103) in
  let c13 = mc_sb(dst, 52, 32) + mc_sb(dst, 53, 114) + mc_sb(dst, 54, 101) + mc_sb(dst, 55, 113) in
  let c14 = mc_sb(dst, 56, 117) + mc_sb(dst, 57, 105) + mc_sb(dst, 58, 114) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 115) + mc_sb(dst, 61, 32) + mc_sb(dst, 62, 112) + mc_sb(dst, 63, 97) in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 104) + mc_sb(dst, 66, 32) + mc_sb(dst, 67, 118) in
  let c17 = mc_sb(dst, 68, 97) + mc_sb(dst, 69, 108) + mc_sb(dst, 70, 117) + mc_sb(dst, 71, 101) in
  let c18 = mc_sb(dst, 72, 59) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 70) + mc_sb(dst, 75, 73) in
  let c19 = mc_sb(dst, 76, 88) + mc_sb(dst, 77, 58) + mc_sb(dst, 78, 32) + mc_sb(dst, 79, 112) in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 115) + mc_sb(dst, 82, 115) + mc_sb(dst, 83, 32) in
  let c21 = mc_sb(dst, 84, 45) + mc_sb(dst, 85, 45) + mc_sb(dst, 86, 116) + mc_sb(dst, 87, 109) in
  let c22 = mc_sb(dst, 88, 112) + mc_sb(dst, 89, 45) + mc_sb(dst, 90, 100) + mc_sb(dst, 91, 105) in
  let c23 = mc_sb(dst, 92, 114) + mc_sb(dst, 93, 32) + mc_sb(dst, 94, 60) + mc_sb(dst, 95, 112) in
  let c24 = mc_sb(dst, 96, 97) + mc_sb(dst, 97, 116) + mc_sb(dst, 98, 104) + mc_sb(dst, 99, 62) in
  let c25 = mc_sb(dst, 100, 10) + mc_sb(dst, 101, 0) in
  101 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for safe-cleanup tmp=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_sc_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_sc_ok(mb) : mc_io_sc_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --tmp-dir for Step 4 regression guard
effect(mmap) fn mc_io_sc_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 109) in
  let c1 = mc_sb(dst, 4, 112) + mc_sb(dst, 5, 45) + mc_sb(dst, 6, 100) + mc_sb(dst, 7, 105) in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 0) in
  9 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 4 (safe-cleanup)
effect(mmap) fn mc_sc_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_sc_ok(buf) in
  let ms_l = mc_io_sc_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_sc_def_path(buf + 256) in
  let r1 = dp_l == 4 ? 0 : 1 in
  let fl_l = mc_io_sc_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_tmpdir(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_tmpdir(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Exact NUL-terminated match for --cgroup flag
effect(mmap) fn mc_eq_flag_cgroup(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 99 && mc_ub(p, 3) == 103 && mc_ub(p, 4) == 114 && mc_ub(p, 5) == 111 && mc_ub(p, 6) == 117 && mc_ub(p, 7) == 112 && mc_ub(p, 8) == 0) ? 1 : 0;

/// Default /proc/self/cgroup path for container-scan real I/O probe
effect(mmap) fn mc_io_cs_def_path(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 47) + mc_sb(dst, 1, 112) + mc_sb(dst, 2, 114) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 99) + mc_sb(dst, 5, 47) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 101) in
  let c2 = mc_sb(dst, 8, 108) + mc_sb(dst, 9, 102) + mc_sb(dst, 10, 47) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 103) + mc_sb(dst, 13, 114) + mc_sb(dst, 14, 111) + mc_sb(dst, 15, 117) in
  let c4 = mc_sb(dst, 16, 112) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Real I/O output for container-scan when cgroup file readable
effect(mmap) fn mc_io_cs_ok(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 99) in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 61) + mc_sb(dst, 30, 111) + mc_sb(dst, 31, 107) in
  let c8 = mc_sb(dst, 32, 10) + mc_sb(dst, 33, 0) in
  33 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Real I/O output for container-scan when target missing or symlink
effect(mmap) fn mc_io_cs_miss(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 82) + mc_sb(dst, 1, 69) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 76) in
  let c1 = mc_sb(dst, 4, 95) + mc_sb(dst, 5, 73) + mc_sb(dst, 6, 79) + mc_sb(dst, 7, 32) in
  let c2 = mc_sb(dst, 8, 99) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 105) + mc_sb(dst, 14, 110) + mc_sb(dst, 15, 101) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 45) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 99) in
  let c5 = mc_sb(dst, 20, 97) + mc_sb(dst, 21, 110) + mc_sb(dst, 22, 32) + mc_sb(dst, 23, 99) in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 61) + mc_sb(dst, 30, 109) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 110) in
  let c9 = mc_sb(dst, 36, 103) + mc_sb(dst, 37, 10) + mc_sb(dst, 38, 0) in
  38 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --cgroup value missing
effect(mmap) fn mc_io_err_cgroup(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 99) + mc_sb(dst, 7, 111) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 116) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 105) in
  let c3 = mc_sb(dst, 12, 110) + mc_sb(dst, 13, 101) + mc_sb(dst, 14, 114) + mc_sb(dst, 15, 45) in
  let c4 = mc_sb(dst, 16, 115) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 97) + mc_sb(dst, 19, 110) in
  let c5 = mc_sb(dst, 20, 32) + mc_sb(dst, 21, 45) + mc_sb(dst, 22, 45) + mc_sb(dst, 23, 99) in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 114) + mc_sb(dst, 26, 111) + mc_sb(dst, 27, 117) in
  let c7 = mc_sb(dst, 28, 112) + mc_sb(dst, 29, 32) + mc_sb(dst, 30, 109) + mc_sb(dst, 31, 105) in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 110) in
  let c9 = mc_sb(dst, 36, 103) + mc_sb(dst, 37, 32) + mc_sb(dst, 38, 112) + mc_sb(dst, 39, 97) in
  let c10 = mc_sb(dst, 40, 116) + mc_sb(dst, 41, 104) + mc_sb(dst, 42, 59) + mc_sb(dst, 43, 32) in
  let c11 = mc_sb(dst, 44, 87) + mc_sb(dst, 45, 72) + mc_sb(dst, 46, 89) + mc_sb(dst, 47, 58) in
  let c12 = mc_sb(dst, 48, 32) + mc_sb(dst, 49, 102) + mc_sb(dst, 50, 108) + mc_sb(dst, 51, 97) in
  let c13 = mc_sb(dst, 52, 103) + mc_sb(dst, 53, 32) + mc_sb(dst, 54, 114) + mc_sb(dst, 55, 101) in
  let c14 = mc_sb(dst, 56, 113) + mc_sb(dst, 57, 117) + mc_sb(dst, 58, 105) + mc_sb(dst, 59, 114) in
  let c15 = mc_sb(dst, 60, 101) + mc_sb(dst, 61, 115) + mc_sb(dst, 62, 32) + mc_sb(dst, 63, 112) in
  let c16 = mc_sb(dst, 64, 97) + mc_sb(dst, 65, 116) + mc_sb(dst, 66, 104) + mc_sb(dst, 67, 32) in
  let c17 = mc_sb(dst, 68, 118) + mc_sb(dst, 69, 97) + mc_sb(dst, 70, 108) + mc_sb(dst, 71, 117) in
  let c18 = mc_sb(dst, 72, 101) + mc_sb(dst, 73, 59) + mc_sb(dst, 74, 32) + mc_sb(dst, 75, 70) in
  let c19 = mc_sb(dst, 76, 73) + mc_sb(dst, 77, 88) + mc_sb(dst, 78, 58) + mc_sb(dst, 79, 32) in
  let c20 = mc_sb(dst, 80, 112) + mc_sb(dst, 81, 97) + mc_sb(dst, 82, 115) + mc_sb(dst, 83, 115) in
  let c21 = mc_sb(dst, 84, 32) + mc_sb(dst, 85, 45) + mc_sb(dst, 86, 45) + mc_sb(dst, 87, 99) in
  let c22 = mc_sb(dst, 88, 103) + mc_sb(dst, 89, 114) + mc_sb(dst, 90, 111) + mc_sb(dst, 91, 117) in
  let c23 = mc_sb(dst, 92, 112) + mc_sb(dst, 93, 32) + mc_sb(dst, 94, 60) + mc_sb(dst, 95, 112) in
  let c24 = mc_sb(dst, 96, 97) + mc_sb(dst, 97, 116) + mc_sb(dst, 98, 104) + mc_sb(dst, 99, 62) in
  let c25 = mc_sb(dst, 100, 10) + mc_sb(dst, 101, 0) in
  101 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25) & 0);

/// Read-only O_RDONLY|O_NOFOLLOW probe for container-scan cgroup=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_cs_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_cs_ok(mb) : mc_io_cs_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --cgroup for Step 3 regression guard
effect(mmap) fn mc_io_cs_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 99) + mc_sb(dst, 3, 103) in
  let c1 = mc_sb(dst, 4, 114) + mc_sb(dst, 5, 111) + mc_sb(dst, 6, 117) + mc_sb(dst, 7, 112) in
  let c2 = mc_sb(dst, 8, 0) in
  8 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 3 (container-scan)
effect(mmap) fn mc_cs_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_cs_ok(buf) in
  let ms_l = mc_io_cs_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_cs_def_path(buf + 256) in
  let r1 = dp_l == 17 ? 0 : 1 in
  let fl_l = mc_io_cs_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_cgroup(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_cgroup(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Read-only O_RDONLY|O_NOFOLLOW probe for ru-resource-policy-guard meminfo=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_rrpg_probe(mem:int, path_ptr:int) -> int =
  let fd = sys_openat(-100, path_ptr, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_rrpg_ok(mb) : mc_io_rrpg_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Fixture string --meminfo for Step 2 regression guard
effect(mmap) fn mc_io_rrpg_fix_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 109) + mc_sb(dst, 3, 101) in
  let c1 = mc_sb(dst, 4, 109) + mc_sb(dst, 5, 105) + mc_sb(dst, 6, 110) + mc_sb(dst, 7, 102) in
  let c2 = mc_sb(dst, 8, 111) + mc_sb(dst, 9, 0) in
  9 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 Real I/O Parity Step 2 (ru-resource-policy-guard)
effect(mmap) fn mc_rrpg_io_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let ok_l = mc_io_rrpg_ok(buf) in
  let ms_l = mc_io_rrpg_miss(buf + 128) in
  let r0 = (ok_l > 0 && ms_l == ok_l + 5) ? 0 : 1 in
  let dp_l = mc_io_rrpg_def_path(buf + 256) in
  let r1 = dp_l == 13 ? 0 : 1 in
  let fl_l = mc_io_rrpg_fix_flag(buf + 320) in
  let r2 = mc_eq_flag_meminfo(buf + 320 + (fl_l & 0)) == 1 ? 0 : 1 in
  let r3 = mc_eq_flag_meminfo(buf + 256) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3;

/// Read-only O_RDONLY|O_NOFOLLOW probe for ingress-handshake-capture tcpdump=<ok|missing>
effect(mmap, openat, close, write, fs_ro, exit_group) fn mc_run_ihc_probe(mem:int, bin_path:int) -> int =
  let fd = sys_openat(-100, bin_path, 131072, 0) in
  let exists = fd >= 0 ? 1 : 0 in
  let uc = fd >= 0 ? sys_close(fd) : 0 in
  let mb = mem + 256 in
  let ml = (exists == 1 ? mc_io_ihc_ok(mb) : mc_io_ihc_miss(mb)) + (uc & 0) in
  let wr = sys_write(1, mb, ml) in
  sys_exit(wr == ml ? 0 : 1);

/// Exact NUL-terminated match for --dry-run flag
effect(mmap) fn mc_eq_flag_dryrun(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 100 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 121 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 114 && mc_ub(p, 7) == 117 && mc_ub(p, 8) == 110 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Returns 1 if Stage 5 mode pointer matches any of the 7 Stage 5 modes
effect(mmap) fn mc_s5_mode_is(p:int) -> int =
  (mc_eq_s5_cs(p) == 1 || mc_eq_s5_sc(p) == 1 || mc_eq_s5_ahb(p) == 1 || mc_eq_s5_fds(p) == 1 || mc_eq_s5_pocs(p) == 1 || mc_eq_s5_rrpg(p) == 1 || mc_eq_s5_vdt(p) == 1) ? 1 : 0;

/// Fail-closed check for a single extra CLI flag in Stage 5 modes (only --dry-run allowed)
effect(mmap) fn mc_s5_flag_ok(p:int) -> int =
  mc_eq_flag_dryrun(p) == 1 ? 1 : 0;

/// Iterator step validating each extra CLI argument for Stage 5 modes
effect(mmap) fn mc_s5_args_check_step(acc:int, i:int, cfg:int) -> int =
  (acc == 1 && mc_s5_flag_ok(cli_argv_ptr(3 + i)) == 1) ? 1 : 0;

/// Validates all extra CLI arguments (index >= 3) for Stage 5 modes; returns 0 on any unknown or incomplete flag
effect(mmap) fn mc_s5_args_ok(argc:int) -> int =
  argc <= 3 ? 1 : iterate(mc_s5_args_check_step, argc - 3, 1, 0);

/// 3-part fail-closed WHAT/WHY/FIX error for unknown or incomplete Stage 5 CLI flag
effect(mmap) fn mc_s5_err_flag(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 87) + mc_sb(dst, 1, 72) + mc_sb(dst, 2, 65) + mc_sb(dst, 3, 84) in
  let c1 = mc_sb(dst, 4, 58) + mc_sb(dst, 5, 32) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 116) in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 103) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 53) in
  let c3 = mc_sb(dst, 12, 32) + mc_sb(dst, 13, 101) + mc_sb(dst, 14, 120) + mc_sb(dst, 15, 116) in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 97) + mc_sb(dst, 18, 32) + mc_sb(dst, 19, 102) in
  let c5 = mc_sb(dst, 20, 108) + mc_sb(dst, 21, 97) + mc_sb(dst, 22, 103) + mc_sb(dst, 23, 32) in
  let c6 = mc_sb(dst, 24, 114) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 106) + mc_sb(dst, 27, 101) in
  let c7 = mc_sb(dst, 28, 99) + mc_sb(dst, 29, 116) + mc_sb(dst, 30, 101) + mc_sb(dst, 31, 100) in
  let c8 = mc_sb(dst, 32, 59) + mc_sb(dst, 33, 32) + mc_sb(dst, 34, 87) + mc_sb(dst, 35, 72) in
  let c9 = mc_sb(dst, 36, 89) + mc_sb(dst, 37, 58) + mc_sb(dst, 38, 32) + mc_sb(dst, 39, 117) in
  let c10 = mc_sb(dst, 40, 110) + mc_sb(dst, 41, 107) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 111) in
  let c11 = mc_sb(dst, 44, 119) + mc_sb(dst, 45, 110) + mc_sb(dst, 46, 32) + mc_sb(dst, 47, 111) in
  let c12 = mc_sb(dst, 48, 114) + mc_sb(dst, 49, 32) + mc_sb(dst, 50, 105) + mc_sb(dst, 51, 110) in
  let c13 = mc_sb(dst, 52, 99) + mc_sb(dst, 53, 111) + mc_sb(dst, 54, 109) + mc_sb(dst, 55, 112) in
  let c14 = mc_sb(dst, 56, 108) + mc_sb(dst, 57, 101) + mc_sb(dst, 58, 116) + mc_sb(dst, 59, 101) in
  let c15 = mc_sb(dst, 60, 32) + mc_sb(dst, 61, 67) + mc_sb(dst, 62, 76) + mc_sb(dst, 63, 73) in
  let c16 = mc_sb(dst, 64, 32) + mc_sb(dst, 65, 102) + mc_sb(dst, 66, 108) + mc_sb(dst, 67, 97) in
  let c17 = mc_sb(dst, 68, 103) + mc_sb(dst, 69, 59) + mc_sb(dst, 70, 32) + mc_sb(dst, 71, 70) in
  let c18 = mc_sb(dst, 72, 73) + mc_sb(dst, 73, 88) + mc_sb(dst, 74, 58) + mc_sb(dst, 75, 32) in
  let c19 = mc_sb(dst, 76, 112) + mc_sb(dst, 77, 97) + mc_sb(dst, 78, 115) + mc_sb(dst, 79, 115) in
  let c20 = mc_sb(dst, 80, 32) + mc_sb(dst, 81, 111) + mc_sb(dst, 82, 110) + mc_sb(dst, 83, 108) in
  let c21 = mc_sb(dst, 84, 121) + mc_sb(dst, 85, 32) + mc_sb(dst, 86, 45) + mc_sb(dst, 87, 45) in
  let c22 = mc_sb(dst, 88, 100) + mc_sb(dst, 89, 114) + mc_sb(dst, 90, 121) + mc_sb(dst, 91, 45) in
  let c23 = mc_sb(dst, 92, 114) + mc_sb(dst, 93, 117) + mc_sb(dst, 94, 110) + mc_sb(dst, 95, 10) in
  let c24 = mc_sb(dst, 96, 0) in
  96 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Writes Stage 5 fail-closed 3-part error to stderr and exits with RC=64
effect(mmap, write, exit_group) fn mc_s5_fail_flag(mem:int) -> int =
  let mb = mem + 256 in
  let ml = mc_s5_err_flag(mb) in
  let wr = sys_write(2, mb, ml) in
  sys_exit((wr & 0) + 64);

/// Stage 5 fail-closed fixture: --unknown-flag
effect(mmap) fn mc_s5_fix_bad_unk(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 117) + mc_sb(dst, 3, 110) in
  let c1 = mc_sb(dst, 4, 107) + mc_sb(dst, 5, 110) + mc_sb(dst, 6, 111) + mc_sb(dst, 7, 119) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 102) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 103) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Stage 5 fail-closed fixture: --bogus-flag-x
effect(mmap) fn mc_s5_fix_bad_bog(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 98) + mc_sb(dst, 3, 111) in
  let c1 = mc_sb(dst, 4, 103) + mc_sb(dst, 5, 117) + mc_sb(dst, 6, 115) + mc_sb(dst, 7, 45) in
  let c2 = mc_sb(dst, 8, 102) + mc_sb(dst, 9, 108) + mc_sb(dst, 10, 97) + mc_sb(dst, 11, 103) in
  let c3 = mc_sb(dst, 12, 45) + mc_sb(dst, 13, 120) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Stage 5 fail-closed fixture: --ttl
effect(mmap) fn mc_s5_fix_bad_ttl(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 116) + mc_sb(dst, 3, 116) in
  let c1 = mc_sb(dst, 4, 108) + mc_sb(dst, 5, 0) in
  5 + ((c0 + c1) & 0);

/// Stage 5 fail-closed fixture: --stamp
effect(mmap) fn mc_s5_fix_bad_stp(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 115) + mc_sb(dst, 3, 116) in
  let c1 = mc_sb(dst, 4, 97) + mc_sb(dst, 5, 109) + mc_sb(dst, 6, 112) + mc_sb(dst, 7, 0) in
  7 + ((c0 + c1) & 0);

/// Stage 5 fail-closed fixture: --dry-run-extra
effect(mmap) fn mc_s5_fix_bad_pfx(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 100) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 121) + mc_sb(dst, 5, 45) + mc_sb(dst, 6, 114) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 120) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 114) + mc_sb(dst, 14, 97) + mc_sb(dst, 15, 0) in
  15 + ((c0 + c1 + c2 + c3) & 0);

/// Stage 5 fail-closed fixture: --dry-run
effect(mmap) fn mc_s5_fix_ok_dr(dst:int) -> int =
  let c0 = mc_sb(dst, 0, 45) + mc_sb(dst, 1, 45) + mc_sb(dst, 2, 100) + mc_sb(dst, 3, 114) in
  let c1 = mc_sb(dst, 4, 121) + mc_sb(dst, 5, 45) + mc_sb(dst, 6, 114) + mc_sb(dst, 7, 117) in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 0) in
  9 + ((c0 + c1 + c2) & 0);

/// Permanent regression guard for Stage 5 extra-flag fail-closed validation
effect(mmap) fn mc_s5_fc_guard(mem:int) -> int =
  let buf = mem + 5632 in
  let l0 = mc_s5_fix_ok_dr(buf) in
  let r0 = mc_s5_flag_ok(buf + (l0 & 0)) == 1 ? 0 : 1 in
  let l1 = mc_s5_fix_bad_unk(buf) in
  let r1 = mc_s5_flag_ok(buf + (l1 & 0)) == 0 ? 0 : 1 in
  let l2 = mc_s5_fix_bad_bog(buf) in
  let r2 = mc_s5_flag_ok(buf + (l2 & 0)) == 0 ? 0 : 1 in
  let l3 = mc_s5_fix_bad_ttl(buf) in
  let r3 = mc_s5_flag_ok(buf + (l3 & 0)) == 0 ? 0 : 1 in
  let l4 = mc_s5_fix_bad_stp(buf) in
  let r4 = mc_s5_flag_ok(buf + (l4 & 0)) == 0 ? 0 : 1 in
  let l5 = mc_s5_fix_bad_pfx(buf) in
  let r5 = mc_s5_flag_ok(buf + (l5 & 0)) == 0 ? 0 : 1 in
  r0 + r1 + r2 + r3 + r4 + r5;

/// Runs the embedded Stage 1/2/3 ru-ingress routing and parser selftests.
effect(mmap, write, exit_group) fn mc_ingress_selftest(mem:int) -> int =
  let b = mem + 3072 in
  let t = mem + 3328 in
  let d = mem + 3584 in
  let e1 = mc_chk_im(b, 1, mc_im_name_1(b)) in
  let e2 = mc_chk_im(b, 2, mc_im_name_2(b)) in
  let e3 = mc_chk_im(b, 3, mc_im_name_3(b)) in
  let e4 = mc_chk_im(b, 4, mc_im_name_4(b)) in
  let e5 = mc_chk_im(b, 5, mc_im_name_5(b)) in
  let e6 = mc_chk_im(b, 6, mc_im_name_6(b)) in
  let e7 = mc_chk_im(b, 7, mc_im_name_7(b)) in
  let e8 = mc_chk_im(b, 8, mc_im_name_8(b)) in
  let e9 = mc_chk_im(b, 9, mc_im_name_9(b)) in
  let e10 = mc_chk_im(b, 10, mc_im_name_10(b)) in
  let e11 = mc_chk_im(b, 11, mc_im_name_11(b)) in
  let e12 = mc_chk_im(b, 12, mc_im_name_12(b)) in
  let ez = mc_sb(b, 0, 0) in
  let n0 = mc_ingress_mode_id(b) == 0 ? 0 : 1 in
  let l1 = mc_im_bad_prefix(b) in
  let n1 = mc_ingress_mode_id(b + (l1 & 0)) == 0 ? 0 : 1 in
  let l2 = mc_im_bad_unknown(b) in
  let n2 = mc_ingress_mode_id(b + (l2 & 0)) == 0 ? 0 : 1 in
  let sl = mc_fmt_u64(1735252000, t, t + 256) in
  let sv = mc_parse_u64(d, sl) in
  let ns = sv == 1735252000 ? 0 : 1 in
  let bl = mc_im_bad_digits(b) in
  let nb = mc_parse_u64(b, bl) == (0 - 1) ? 0 : 1 in
  let bad = e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9 + e10 + e11 + e12 + (ez & 0) + n0 + n1 + n2 + ns + nb in
  bad != 0 ? sys_exit(4) : (
    let s2c = mem + 3840 in
    let s2a = mem + 4096 in
    let s2b = mem + 4352 in
    let s2k = mem + 4608 in
    let s2o = mem + 4864 in
    let s2t = mem + 5120 in
    let wl = mc_s2_fix_wg(s2a) in
    let kp = mc_s2_key_tport(s2k) in
    let ke = mc_s2_key_sexits(s2k + 32) in
    let wn = mc_parse_wg_guard_json(s2a, wl, s2k, s2k + 32, s2o, s2t, s2c) in
    let ep = mc_s2_exp_51820(s2b) in
    let fw1 = (wn == 2 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
    let kl = mc_s2_fix_kv(s2a) in
    let kt = mc_s2_key_telt(s2k) in
    let kn = mc_parse_kv_val(s2a, kl, s2k, 10, s2o, s2c) in
    let et = mc_s2_exp_telt(s2b) in
    let fw2 = (kn > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
    let dl = mc_s2_fix_dev(s2a) in
    let kd = mc_s2_key_dev(s2k) in
    let dn = mc_extract_dev_gs(s2a, dl, s2k, s2o, s2c) in
    let ed = mc_s2_exp_ens3(s2b) in
    let fw3 = (dn > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
    let nl = mc_s2_fix_nft(s2a) in
    let k1 = mc_s2_key_dnat(s2k) in
    let k2 = mc_s2_key_5060(s2k + 16) in
    let k3 = mc_s2_key_hdl(s2k + 32) in
    let hn = mc_extract_nft_h1(s2a, nl, s2k, s2k + 16, s2k + 32, s2o, s2c) in
    let eh = mc_s2_exp_42(s2b) in
    let fw4 = (hn == 1 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
    let s2bad = fw1 + fw2 + fw3 + fw4 + ((kp + ke + ep + kt + et + kd + ed + k1 + k2 + k3) & 0) in
    s2bad != 0 ? sys_exit(5) : (
      let r_f = mc_s3_fix_rule(s2a) in
      let r_k = mc_s3_key_pref(s2k) in
      let r_n = mc_find_rule_pref_gs(s2a, r_f, s2k, 4, s2o, s2c) in
      let r_e = mc_s3_exp_rule(s2b) in
      let fs1 = (r_n > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
      let p_f = mc_s3_fix_ping(s2a) in
      let p_k1 = mc_s3_key_pct(s2k) in
      let p_n1 = mc_parse_ping_loss_gs(s2a, p_f, s2k, s2o, s2c) in
      let p_e1 = mc_s3_exp_loss(s2b) in
      let fs2 = (p_n1 > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
      let p_k2 = mc_s3_key_eq(s2k + 32) in
      let p_n2 = mc_parse_ping_rtt_gs(s2a, p_f, s2k + 32, s2o, s2c) in
      let p_e2 = mc_s3_exp_rtt(s2b) in
      let fs3 = (p_n2 > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
      let h_f = mc_s3_fix_http(s2a) in
      let h_k = mc_s3_key_http(s2k) in
      let h_n = mc_parse_http_code_gs(s2a, h_f, s2k, s2o, s2c) in
      let h_e = mc_s3_exp_http(s2b) in
      let fs4 = (h_n > 0 && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
      let s3bad = fs1 + fs2 + fs3 + fs4 + ((r_k + r_e + p_k1 + p_e1 + p_k2 + p_e2 + h_k + h_e) & 0) in
      s3bad != 0 ? sys_exit(6) : (
        let rf = mc_s4_fix_ring(s2a) in
        let re = mc_s4_exp_ring(s2b) in
        let rn = mc_ring_make_name_gs(s2a, rf, 3, s2o, s2c) in
        let fs5 = (rn == re && mc_cstr_eq(s2o, s2b, s2c) == 1) ? 0 : 1 in
        fs5 != 0 ? sys_exit(7) : (
          let csa = mc_s5_out_cs(s2a) in
          let csb = mc_s5_exp_cs(s2b) in
          let f6a = (csa == csb && mc_cstr_eq(s2a, s2b, s2c) == 1) ? 0 : 1 in
          let vda = mc_s5_out_vdt(s2a) in
          let vdb = mc_s5_exp_vdt(s2b) in
          let f6b = (vda == vdb && mc_cstr_eq(s2a, s2b, s2c) == 1) ? 0 : 1 in
          (f6a + f6b) != 0 ? sys_exit(8) : (
            let il_ok = mc_io_ihc_ok(s2a) in
            let il_ms = mc_io_ihc_miss(s2b) in
            let f_io = (il_ok > 0 && il_ms == il_ok + 5) ? 0 : 1 in
            f_io != 0 ? sys_exit(9) : (
              mc_s5_fc_guard(mem) != 0 ? sys_exit(10) : (
                mc_rrpg_io_guard(mem) != 0 ? sys_exit(11) : (
                mc_cs_io_guard(mem) != 0 ? sys_exit(12) : (
                mc_sc_io_guard(mem) != 0 ? sys_exit(13) : (
                mc_ahb_io_guard(mem) != 0 ? sys_exit(14) : (
                mc_fds_io_guard(mem) != 0 ? sys_exit(15) : (
                mc_pocs_io_guard(mem) != 0 ? sys_exit(16) : (
                mc_vdt_io_guard(mem) != 0 ? sys_exit(17) : (
                let ml = mc_io_st_ok(b) in
                let w = sys_write(1, b, ml) in
                sys_exit(w == ml ? 0 : 1)
                )
                )
                )
                )
                )
                )
                )
              )
            )
          )
        )
      )
    )
  );

/// Resolves argv[1] to a numeric multicall route id.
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
    mc_eq13(p, 45, 45, 108, 105, 115, 116, 45, 114, 111, 117, 116, 101, 115) == 1 ? 21 :
    mc_eq_flag_mode(p) == 1 ? 22 :
    mc_eq_flag_iselftest(p) == 1 ? 23 :
    mc_eq_flag_ilist(p) == 1 ? 24 : 0
  );

/// Writes the target binary path for numeric route id rt into dst.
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

/// Copies one forwarded argv pointer into the execve vector.
effect(mmap) fn mc_fill_argv_step(acc:int, i:int, cfg:int) -> int =
  let u = mc_put64(cfg, (i + 1) * 8, cli_argv_ptr(acc + i)) in
  acc + (u & 0);

/// Executes the selected multicall target binary directly via sys_execve.
effect(mmap, read, write, openat, close, fstat, fsync, getdents64, mkdirat, unlinkat, rename, flock, net_tcp, net_udp, net_unix, socket, connect, bind, listen, accept4, poll, epoll_wait, time, clock_gettime, nanosleep, getpid, fork, execve, wait4, pipe2, dup2, kill, proc, fs_ro, fs_rw, exit_group) fn mc_dispatch(mem:int, rt:int, argc:int, shift:int) -> int =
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

/// Entry point for the zero-libc pure-GS multicall CLI router.
effect(mmap, read, write, openat, close, fstat, fsync, getdents64, mkdirat, unlinkat, rename, flock, net_tcp, net_udp, net_unix, socket, connect, bind, listen, accept4, poll, epoll_wait, time, clock_gettime, nanosleep, getpid, fork, execve, wait4, pipe2, dup2, kill, proc, fs_ro, fs_rw, exit_group) fn main() -> int =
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
  rt == 22 ? (
    argc < 3 ? (
      let mb = mem + 256 in
      let ml = mc_s3_err_mode(mb) in
      let wr = sys_write(2, mb, ml) in
      sys_exit(64)
    ) : (
      let mp = cli_argv_ptr(2) in
      let mid = mc_ingress_mode_id(mp) in
      (mc_eq_s2_tcpmss(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s2_out_tcpmss(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s2_wgguard(mp) == 1 ? (
        (argc >= 4 && mc_eq_flag_cfg(cli_argv_ptr(3)) == 1) ? (
          argc < 5 ? (
            let mb = mem + 256 in
            let ml = mc_s3_err_cfg(mb) in
            let wr = sys_write(2, mb, ml) in
            sys_exit(64)
          ) : mc_run_wgguard_cfg(mem, cli_argv_ptr(4))
        ) : (
          let mb = mem + 256 in
          let ml = mc_s2_out_wgguard(mb) in
          let wr = sys_write(1, mb, ml) in
          sys_exit(wr == ml ? 0 : 1)
        )
      ) :
      mc_eq_s3_tg(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s3_out_tg(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s3_rf(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s3_out_rf(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s3_hm(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s3_out_hm(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s2_telnat(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s2_out_telnat(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s4_ihc(mp) == 1 ? (
        (argc >= 4 && mc_eq_flag_tcpdump(cli_argv_ptr(3)) == 1) ? (
          argc < 5 ? (
            let mb = mem + 256 in
            let ml = mc_io_err_tcpdump(mb) in
            let wr = sys_write(2, mb, ml) in
            sys_exit(64)
          ) : mc_run_ihc_probe(mem, cli_argv_ptr(4))
        ) : (
          let dp = mem + 512 in
          let dl = mc_io_ihc_def_bin(dp) in
          mc_run_ihc_probe(mem + (dl & 0), dp)
        )
      ) :
      mc_eq_s4_cph(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s4_out_cph(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s4_ruo(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s4_out_ruo(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s4_xgr(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s4_out_xgr(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s4_cpw(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s4_out_cpw(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      mc_eq_s4_gcg(mp) == 1 ? (
        let mb = mem + 256 in
        let ml = mc_s4_out_gcg(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(wr == ml ? 0 : 1)
      ) :
      (mc_eq_s5_vdt(mp) == 1 && argc >= 4 && mc_eq_flag_tlsdir(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_tlsdir(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_vdt_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_pocs(mp) == 1 && argc >= 4 && mc_eq_flag_certdir(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_certdir(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_pocs_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_fds(mp) == 1 && argc >= 4 && mc_eq_flag_syncdir(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_syncdir(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_fds_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_ahb(mp) == 1 && argc >= 4 && mc_eq_flag_bkdir(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_bkdir(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_ahb_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_sc(mp) == 1 && argc >= 4 && mc_eq_flag_tmpdir(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_tmpdir(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_sc_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_cs(mp) == 1 && argc >= 4 && mc_eq_flag_cgroup(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_cgroup(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_cs_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_eq_s5_rrpg(mp) == 1 && argc >= 4 && mc_eq_flag_meminfo(cli_argv_ptr(3)) == 1) ? (
        argc < 5 ? (
          let mb = mem + 256 in
          let ml = mc_io_err_meminfo(mb) in
          let wr = sys_write(2, mb, ml) in
          sys_exit((wr & 0) + 64)
        ) : argc > 5 ? mc_s5_fail_flag(mem) : mc_run_rrpg_probe(mem, cli_argv_ptr(4))
      ) :
      (mc_s5_mode_is(mp) == 1 && mc_s5_args_ok(argc) == 0) ? mc_s5_fail_flag(mem) :
      mc_eq_s5_cs(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_cs_def_path(dp) in
        mc_run_cs_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_sc(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_sc_def_path(dp) in
        mc_run_sc_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_ahb(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_ahb_def_path(dp) in
        mc_run_ahb_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_fds(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_fds_def_path(dp) in
        mc_run_fds_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_pocs(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_pocs_def_path(dp) in
        mc_run_pocs_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_rrpg(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_rrpg_def_path(dp) in
        mc_run_rrpg_probe(mem + (dl & 0), dp)
      ) :
      mc_eq_s5_vdt(mp) == 1 ? (
        let dp = mem + 512 in
        let dl = mc_io_vdt_def_path(dp) in
        mc_run_vdt_probe(mem + (dl & 0), dp)
      ) :
      mid == 0 ? (
        let mb = mem + 256 in
        let ml = mc_s3_err_mode(mb) in
        let wr = sys_write(2, mb, ml) in
        sys_exit(64)
      ) : (
        let mb = mem + 256 in
        let ml = mc_im_dryrun_ok(mb) in
        let wr = sys_write(1, mb, ml) in
        sys_exit(0)
      ))
    )
  ) :
  rt == 23 ? mc_ingress_selftest(mem) :
  rt == 24 ? (
    let mb = mem + 256 in
    let ml = mc_im_list_msg(mb) in
    let w = sys_write(1, mb, ml) in
    sys_exit(w == ml ? 0 : 1)
  ) :
  mc_dispatch(mem, rt, argc, rt == 0 ? 1 : 2);
