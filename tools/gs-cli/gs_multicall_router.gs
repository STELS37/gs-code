// tools/gs-cli/gs_multicall_router.gs
// Monolithic Zero-Libc Pure-GS Multicall CLI Router (Phase A + B)
// Direct sys_execve dispatch (zero fork, zero libc, env -i PATH="")

import "std/slice.gs"

/// Reads an unsigned byte (0..255) from buffer b at offset o.
effect(mmap) fn mc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn mc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a little-endian 64-bit constant (0 <= v < 2^63) into buffer b at offset o.
effect(mmap) fn mc_s64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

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
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7814980514752980831) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 101) + mc_sb(dst, 34, 108) + mc_sb(dst, 35, 102) in
  let c9 = mc_sb(dst, 36, 0) in
  36 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Writes path /usr/local/libexec/gs/gs_pre_commit.elf into dst and returns length.
effect(mmap) fn mc_p_hook(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7885630733924069471) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 28829629451364717) in
  let c9 = 0 in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Writes path /usr/local/libexec/gs/gs_o32_backend.elf into dst and returns length.
effect(mmap) fn mc_p_emit(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7161113043499446111) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7380385139281257835) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_chunk_cache.elf into dst and returns length.
effect(mmap) fn mc_p_link(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7160560054702728031) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7380385139297641313) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_atlas.elf into dst and returns length.
effect(mmap) fn mc_p_atlas(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7290891709028000095) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 108) + mc_sb(dst, 33, 102) + mc_sb(dst, 34, 0) in
  34 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Writes path /usr/local/libexec/gs/gs_auto_seccomp.elf into dst and returns length.
effect(mmap) fn mc_p_seccomp(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7310291552452305247) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7810700189151224675) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 102) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_vpn_44_verify.elf into dst and returns length.
effect(mmap) fn mc_p_vpn(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 6860165716871509599) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7290898327522141558) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_blind_arena_gate.elf into dst and returns length.
effect(mmap) fn mc_p_arena(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7016437169844413023) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8386097640494753138) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 46) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 108) in
  let c11 = mc_sb(dst, 44, 102) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes path /usr/local/libexec/gs/gsd_chaos_1000.elf into dst and returns length.
effect(mmap) fn mc_p_chaos(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 6877963520078733156) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7380385138404765745) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_o32_cas_build.elf into dst and returns length.
effect(mmap) fn mc_p_build(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8314035647617920863) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7290875263547957855) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_typed_ir_f32_3way.elf into dst and returns length.
effect(mmap) fn mc_p_f32ir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7592897883611427935) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8589313583541018482) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 97) + mc_sb(dst, 41, 121) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes path /usr/local/libexec/gs/gsd_cas_bridge.elf into dst and returns length.
effect(mmap) fn mc_p_bridge(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8242255217201209188) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7380385139297576041) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 0) in
  40 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/pqc_vpn_udp_live.elf into dst and returns length.
effect(mmap) fn mc_p_vpnlive(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8174085496376353637) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7238796904005787491) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7290876406008668016) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 102) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_game_60fps_exam.elf into dst and returns length.
effect(mmap) fn mc_p_game60(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3474069051794351967) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7881713199663509606) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 46) + mc_sb(dst, 41, 101) + mc_sb(dst, 42, 108) + mc_sb(dst, 43, 102) in
  let c11 = mc_sb(dst, 44, 0) in
  44 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes path /usr/local/libexec/gs/gs_evolution_engine.elf into dst and returns length.
effect(mmap) fn mc_p_evolve(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7598827579867817311) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7956003940571508335) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 46) + mc_sb(dst, 42, 101) + mc_sb(dst, 43, 108) in
  let c11 = mc_sb(dst, 44, 102) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes path /usr/local/libexec/gs/gs_fleet_manifest_gc.elf into dst and returns length.
effect(mmap) fn mc_p_gc(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7881145851763779167) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 6878249410248666721) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 103) + mc_sb(dst, 41, 99) + mc_sb(dst, 42, 46) + mc_sb(dst, 43, 101) in
  let c11 = mc_sb(dst, 44, 108) + mc_sb(dst, 45, 102) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes path /usr/local/libexec/gs/gs_dep_resolver.elf into dst and returns length.
effect(mmap) fn mc_p_deps(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8315178041242641503) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7810700197607402607) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 102) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/pqc_vpn_tun_probe.elf into dst and returns length.
effect(mmap) fn mc_p_tun(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8174085496376353637) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8463494527673851747) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3343186529193320302) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 101) + mc_sb(dst, 41, 108) + mc_sb(dst, 42, 102) + mc_sb(dst, 43, 0) in
  43 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes path /usr/local/libexec/gs/gs_lsp.elf into dst and returns length.
effect(mmap) fn mc_p_lsp(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8315667409661813605) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7380385139482913887) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 0) in
  32 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Writes path /usr/local/libexec/gs/bootstrap/gs-seed.x86_64.elf into dst and returns length.
effect(mmap) fn mc_p_seed(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8026029658626548581) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3418339261382095983) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3342908309814211431) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7290822254889678968) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 108) + mc_sb(dst, 49, 102) + mc_sb(dst, 50, 0) in
  50 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Writes the GS_MONOLITHIC_CLI v2.1 doctor status banner into dst.
effect(mmap) fn mc_doctor_msg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 5498699772550140743) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 5495340712919061577) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8800087746366808137) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7161402271651033701) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3403986227813167421) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3414981304468272498) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 3342638945474474855) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8462107708418649971) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 2891363953109329268) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7866788472129023844) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7506493926055637091) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8388356062258622319) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 8386032821066099756) in
  let c25 = 0 in
  let c26 = mc_s64(dst, 104, 7161679377790624108) in
  let c27 = 0 in
  let c28 = mc_s64(dst, 112, 3201620037961018735) in
  let c29 = 0 in
  let c30 = mc_s64(dst, 120, 7521904599614452321) in
  let c31 = 0 in
  let c32 = mc_s64(dst, 128, 7811904093163843425) in
  let c33 = 0 in
  let c34 = mc_s64(dst, 136, 3202737949345459300) in
  let c35 = 0 in
  let c36 = mc_s64(dst, 144, 8515292490191434338) in
  let c37 = 0 in
  let c38 = mc_s64(dst, 152, 7434428644131106416) in
  let c39 = 0 in
  let c40 = mc_s64(dst, 160, 8531273654705941857) in
  let c41 = 0 in
  let c42 = mc_s64(dst, 168, 3198513600741665903) in
  let c43 = 0 in
  let c44 = mc_s64(dst, 176, 7959395650711348580) in
  let c45 = 0 in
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
  let r0 = mc_s64(dst, 0, 8245937413158084657) in
  let r1 = 0 in
  let r2 = mc_s64(dst, 8, 7147054705995166218) in
  let r3 = 0 in
  let r4 = mc_s64(dst, 16, 8029751148129447028) in
  let r5 = 0 in
  let r6 = mc_s64(dst, 24, 8388356062053665387) in
  let r7 = 0 in
  let r8 = mc_s64(dst, 32, 750815161951991050) in
  let r9 = 0 in
  let r10 = mc_s64(dst, 40, 753052681137889334) in
  let r11 = 0 in
  let r12 = mc_s64(dst, 48, 7885630751103983671) in
  let r13 = 0 in
  let r14 = mc_s64(dst, 56, 751661840466446960) in
  let r15 = 0 in
  let r16 = mc_s64(dst, 64, 748000395109933113) in
  let r17 = 0 in
  let r18 = mc_s64(dst, 72, 8317974137744142385) in
  let r19 = 0 in
  let r20 = mc_s64(dst, 80, 7811904092958175498) in
  let r21 = 0 in
  let r22 = mc_s64(dst, 88, 3617347214175701604) in
  let r23 = 0 in
  let r24 = mc_s64(dst, 96, 8242185672279618153) in
  let r25 = 0 in
  let r26 = mc_s64(dst, 104, 2320533628723356777) in
  let r27 = 0 in
  let r28 = mc_s64(dst, 112, 749135108189876342) in
  let r29 = 0 in
  let r30 = mc_s64(dst, 120, 3919659315805304113) in
  let r31 = 0 in
  let r32 = mc_s64(dst, 128, 8031718174484400688) in
  let r33 = 0 in
  let r34 = mc_s64(dst, 136, 7431000068928665196) in
  let r35 = 0 in
  let r36 = mc_s64(dst, 144, 8098989594440174179) in
  let r37 = 0 in
  let r38 = mc_s64(dst, 152, 7959395598194510451) in
  let r39 = 0 in
  let r40 = mc_s64(dst, 160, 752228046004564490) in
  let r41 = 0 in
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
  let c0 = mc_s64(dst, 0, 7017568567410188643) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7163375852442365292) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 29401406417233965) in
  let c5 = 0 in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #1 into dst.
effect(mmap) fn mc_im_stamp_1(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7957700431141892967) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7094700128386245481) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7809634726949644652) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8101238457485912180) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #2.
effect(mmap) fn mc_eq_im_2(p:int) -> int =
  mc_ub(p, 0) == 114 && mc_ub(p, 1) == 101 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 121 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 117 && mc_ub(p, 9) == 117 && mc_ub(p, 10) == 105 && mc_ub(p, 11) == 100 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 98 && mc_ub(p, 15) == 115 && mc_ub(p, 16) == 101 && mc_ub(p, 17) == 114 && mc_ub(p, 18) == 118 && mc_ub(p, 19) == 101 && mc_ub(p, 20) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #2 into dst.
effect(mmap) fn mc_im_name_2(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3276778200027456882) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8314330102828201333) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 114) + mc_sb(dst, 18, 118) + mc_sb(dst, 19, 101) in
  let c5 = mc_sb(dst, 20, 0) in
  20 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #2 into dst.
effect(mmap) fn mc_im_stamp_2(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7596553759802487655) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3270855182575827316) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3343208532092871279) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #3.
effect(mmap) fn mc_eq_im_3(p:int) -> int =
  mc_ub(p, 0) == 120 && mc_ub(p, 1) == 114 && mc_ub(p, 2) == 97 && mc_ub(p, 3) == 121 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 103 && mc_ub(p, 6) == 101 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 100 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 116 && mc_ub(p, 11) == 97 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 101 && mc_ub(p, 15) == 102 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 101 && mc_ub(p, 18) == 115 && mc_ub(p, 19) == 104 && mc_ub(p, 20) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #3 into dst.
effect(mmap) fn mc_im_name_3(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8026935355865395832) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7378429103750537572) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 114) + mc_sb(dst, 17, 101) + mc_sb(dst, 18, 115) + mc_sb(dst, 19, 104) in
  let c5 = mc_sb(dst, 20, 0) in
  20 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #3 into dst.
effect(mmap) fn mc_im_stamp_3(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3276757348159288167) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3270022766093362535) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3344049602870797682) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 116) + mc_sb(dst, 42, 97) + mc_sb(dst, 43, 109) in
  let c11 = mc_sb(dst, 44, 112) + mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #4.
effect(mmap) fn mc_eq_im_4(p:int) -> int =
  mc_ub(p, 0) == 99 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 105 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 110 && mc_ub(p, 5) == 116 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 112 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 114 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 120 && mc_ub(p, 13) == 114 && mc_ub(p, 14) == 97 && mc_ub(p, 15) == 121 && mc_ub(p, 16) == 45 && mc_ub(p, 17) == 112 && mc_ub(p, 18) == 111 && mc_ub(p, 19) == 108 && mc_ub(p, 20) == 105 && mc_ub(p, 21) == 99 && mc_ub(p, 22) == 121 && mc_ub(p, 23) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #4 into dst.
effect(mmap) fn mc_im_name_4(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8083244923696540771) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8746397811814327653) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 34167776623947821) in
  let c5 = 0 in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #4 into dst.
effect(mmap) fn mc_im_stamp_4(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7954880231061287783) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8659703438322445684) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7596569199057133938) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8101238457485916515) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #5.
effect(mmap) fn mc_eq_im_5(p:int) -> int =
  mc_ub(p, 0) == 103 && mc_ub(p, 1) == 115 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 99 && mc_ub(p, 4) == 108 && mc_ub(p, 5) == 117 && mc_ub(p, 6) == 115 && mc_ub(p, 7) == 116 && mc_ub(p, 8) == 101 && mc_ub(p, 9) == 114 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 103 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 97 && mc_ub(p, 14) == 114 && mc_ub(p, 15) == 100 && mc_ub(p, 16) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #5 into dst.
effect(mmap) fn mc_im_name_5(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8391179639102206823) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7237954708007907941) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 0) in
  16 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the stamp file path of ru-ingress mode #5 into dst.
effect(mmap) fn mc_im_stamp_5(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7810136152466223975) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8459780394390418293) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7881708860923474529) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 112) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #6.
effect(mmap) fn mc_eq_im_6(p:int) -> int =
  mc_ub(p, 0) == 99 && mc_ub(p, 1) == 111 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 116 && mc_ub(p, 4) == 97 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 110 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 45 && mc_ub(p, 10) == 115 && mc_ub(p, 11) == 99 && mc_ub(p, 12) == 97 && mc_ub(p, 13) == 110 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #6 into dst.
effect(mmap) fn mc_im_name_6(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7308895112555032419) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 114) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 115) + mc_sb(dst, 11, 99) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 110) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #6 into dst.
effect(mmap) fn mc_im_stamp_6(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7022359143661925223) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7017579283403337321) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 31645462724554350) in
  let c9 = 0 in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #7.
effect(mmap) fn mc_eq_im_7(p:int) -> int =
  mc_ub(p, 0) == 115 && mc_ub(p, 1) == 97 && mc_ub(p, 2) == 102 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 108 && mc_ub(p, 7) == 101 && mc_ub(p, 8) == 97 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 117 && mc_ub(p, 11) == 112 && mc_ub(p, 12) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #7 into dst.
effect(mmap) fn mc_im_name_7(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7308325341941358963) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 97) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 117) + mc_sb(dst, 11, 112) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #7 into dst.
effect(mmap) fn mc_im_stamp_7(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3271133273084883815) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3346303640077167715) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 116) + mc_sb(dst, 34, 97) + mc_sb(dst, 35, 109) in
  let c9 = mc_sb(dst, 36, 112) + mc_sb(dst, 37, 0) in
  37 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #8.
effect(mmap) fn mc_eq_im_8(p:int) -> int =
  mc_ub(p, 0) == 97 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 104 && mc_ub(p, 4) == 45 && mc_ub(p, 5) == 104 && mc_ub(p, 6) == 97 && mc_ub(p, 7) == 45 && mc_ub(p, 8) == 98 && mc_ub(p, 9) == 97 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 107 && mc_ub(p, 12) == 117 && mc_ub(p, 13) == 112 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #8 into dst.
effect(mmap) fn mc_im_name_8(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3270009348682970465) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 98) + mc_sb(dst, 9, 97) + mc_sb(dst, 10, 99) + mc_sb(dst, 11, 107) in
  let c3 = mc_sb(dst, 12, 117) + mc_sb(dst, 13, 112) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #8 into dst.
effect(mmap) fn mc_im_stamp_8(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3271993176775160679) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8460965594855727464) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 31645462724554352) in
  let c9 = 0 in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #9.
effect(mmap) fn mc_eq_im_9(p:int) -> int =
  mc_ub(p, 0) == 102 && mc_ub(p, 1) == 108 && mc_ub(p, 2) == 101 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 116 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 101 && mc_ub(p, 10) == 99 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 45 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 121 && mc_ub(p, 15) == 110 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #9 into dst.
effect(mmap) fn mc_im_name_9(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7594244849594100838) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7960520455417455986) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 99) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the stamp file path of ru-ingress mode #9 into dst.
effect(mmap) fn mc_im_stamp_9(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8387221397292675943) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3275352116367549485) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7022364362051320179) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 109) + mc_sb(dst, 41, 112) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #10.
effect(mmap) fn mc_eq_im_10(p:int) -> int =
  mc_ub(p, 0) == 112 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 98 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 105 && mc_ub(p, 5) == 99 && mc_ub(p, 6) == 45 && mc_ub(p, 7) == 111 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 105 && mc_ub(p, 10) == 103 && mc_ub(p, 11) == 105 && mc_ub(p, 12) == 110 && mc_ub(p, 13) == 45 && mc_ub(p, 14) == 99 && mc_ub(p, 15) == 101 && mc_ub(p, 16) == 114 && mc_ub(p, 17) == 116 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 115 && mc_ub(p, 20) == 121 && mc_ub(p, 21) == 110 && mc_ub(p, 22) == 99 && mc_ub(p, 23) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #10 into dst.
effect(mmap) fn mc_im_name_10(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8011168616603088240) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7305732972763113842) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 27987490596811890) in
  let c5 = 0 in
  23 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Writes the stamp file path of ru-ingress mode #10 into dst.
effect(mmap) fn mc_im_stamp_10(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7596554928000037735) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7956003919315807587) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8751388479069709101) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8101238457485910894) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 0) in
  48 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #11.
effect(mmap) fn mc_eq_im_11(p:int) -> int =
  mc_ub(p, 0) == 114 && mc_ub(p, 1) == 117 && mc_ub(p, 2) == 45 && mc_ub(p, 3) == 114 && mc_ub(p, 4) == 101 && mc_ub(p, 5) == 115 && mc_ub(p, 6) == 111 && mc_ub(p, 7) == 117 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 99 && mc_ub(p, 10) == 101 && mc_ub(p, 11) == 45 && mc_ub(p, 12) == 112 && mc_ub(p, 13) == 111 && mc_ub(p, 14) == 108 && mc_ub(p, 15) == 105 && mc_ub(p, 16) == 99 && mc_ub(p, 17) == 121 && mc_ub(p, 18) == 45 && mc_ub(p, 19) == 103 && mc_ub(p, 20) == 117 && mc_ub(p, 21) == 97 && mc_ub(p, 22) == 114 && mc_ub(p, 23) == 100 && mc_ub(p, 24) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #11 into dst.
effect(mmap) fn mc_im_name_11(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8462109104396924274) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7596569199055823730) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7237954708007909731) in
  let c5 = 0 in
  let c6 = mc_sb(dst, 24, 0) in
  24 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Writes the stamp file path of ru-ingress mode #11 into dst.
effect(mmap) fn mc_im_stamp_11(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7309955127625872231) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8083228383996374899) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8459780424420912239) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7881708860923474529) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 112) + mc_sb(dst, 49, 0) in
  49 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Checks whether NUL-terminated mode string p matches ru-ingress mode #12.
effect(mmap) fn mc_eq_im_12(p:int) -> int =
  mc_ub(p, 0) == 118 && mc_ub(p, 1) == 112 && mc_ub(p, 2) == 110 && mc_ub(p, 3) == 45 && mc_ub(p, 4) == 100 && mc_ub(p, 5) == 111 && mc_ub(p, 6) == 109 && mc_ub(p, 7) == 97 && mc_ub(p, 8) == 105 && mc_ub(p, 9) == 110 && mc_ub(p, 10) == 45 && mc_ub(p, 11) == 116 && mc_ub(p, 12) == 108 && mc_ub(p, 13) == 115 && mc_ub(p, 14) == 0 ? 1 : 0;

/// Writes the canonical name of ru-ingress mode #12 into dst.
effect(mmap) fn mc_im_name_12(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7020389870190096502) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 110) + mc_sb(dst, 10, 45) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 108) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Writes the stamp file path of ru-ingress mode #12 into dst.
effect(mmap) fn mc_im_stamp_12(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275649852024123951) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7218547207042986855) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7814921205632298351) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 31645462724554355) in
  let c9 = 0 in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Writes the unknown ru-ingress mode error line into dst.
effect(mmap) fn mc_im_err_unknown(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7956574616012608069) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7306087009988015983) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 10) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the Stage 1 ru-ingress selftest success banner into dst.
effect(mmap) fn mc_im_selftest_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 4427994340675887153) in
  let c13 = 0 in
  let c14 = mc_sb(dst, 56, 49) + mc_sb(dst, 57, 50) + mc_sb(dst, 58, 10) + mc_sb(dst, 59, 0) in
  59 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14) & 0);

/// Writes the Stage 1 ru-ingress dry-run success line into dst.
effect(mmap) fn mc_im_dryrun_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 5719376180144591428) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7453010292057972811) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7022364572773475698) in
  let c5 = 0 in
  let c6 = mc_sb(dst, 24, 103) + mc_sb(dst, 25, 101) + mc_sb(dst, 26, 49) + mc_sb(dst, 27, 10) in
  let c7 = mc_sb(dst, 28, 0) in
  28 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Writes the newline-separated list of Stage 1 ru-ingress modes into dst.
effect(mmap) fn mc_im_list_msg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7017568567410188643) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7163375852442365292) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 749977346796513325) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3276778200027456882) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8314330102828201333) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7021806755071292005) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8386094410745982329) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8315178071123701089) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8389754659302214248) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8248392686879731757) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7163375908188682593) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8461246846783130233) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 7022632638844597363) in
  let c25 = 0 in
  let c26 = mc_s64(dst, 104, 7022359143659496562) in
  let c27 = 0 in
  let c28 = mc_s64(dst, 112, 7017579283403337321) in
  let c29 = 0 in
  let c30 = mc_s64(dst, 120, 7146479674102844014) in
  let c31 = 0 in
  let c32 = mc_s64(dst, 128, 6992525021111477612) in
  let c33 = 0 in
  let c34 = mc_s64(dst, 136, 7074417689735230581) in
  let c35 = 0 in
  let c36 = mc_s64(dst, 144, 7810942081843290977) in
  let c37 = 0 in
  let c38 = mc_s64(dst, 152, 7310021024155985253) in
  let c39 = 0 in
  let c40 = mc_s64(dst, 160, 748563430976091235) in
  let c41 = 0 in
  let c42 = mc_s64(dst, 168, 8011168616603088240) in
  let c43 = 0 in
  let c44 = mc_s64(dst, 176, 7305732972763113842) in
  let c45 = 0 in
  let c46 = mc_s64(dst, 184, 748563430976091250) in
  let c47 = 0 in
  let c48 = mc_s64(dst, 192, 8462109104396924274) in
  let c49 = 0 in
  let c50 = mc_s64(dst, 200, 7596569199055823730) in
  let c51 = 0 in
  let c52 = mc_s64(dst, 208, 7237954708007909731) in
  let c53 = 0 in
  let c54 = mc_s64(dst, 216, 7885631618838197770) in
  let c55 = 0 in
  let c56 = mc_s64(dst, 224, 753064808935221601) in
  let c57 = 0 in
  let c58 = mc_sb(dst, 232, 0) in
  232 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28 + c29 + c30 + c31 + c32 + c33 + c34 + c35 + c36 + c37 + c38 + c39 + c40 + c41 + c42 + c43 + c44 + c45 + c46 + c47 + c48 + c49 + c50 + c51 + c52 + c53 + c54 + c55 + c56 + c57 + c58) & 0);

/// Writes invalid-mode prefix test fixture canonical-public-health-x into dst.
effect(mmap) fn mc_im_bad_prefix(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7017568567410188643) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7163375852442365292) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3271993138123991085) in
  let c5 = 0 in
  let c6 = mc_sb(dst, 24, 120) + mc_sb(dst, 25, 0) in
  25 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Writes unknown-mode test fixture nonexistent-mode into dst.
effect(mmap) fn mc_im_bad_unknown(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8391166496540094318) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7306087010206510693) in
  let c3 = 0 in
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
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7146495123301360500) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 6860238014089355628) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 4428285715618820720) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310028699413651504) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 101) + mc_sb(dst, 42, 110) + mc_sb(dst, 43, 116) in
  let c11 = mc_sb(dst, 44, 61) + mc_sb(dst, 45, 48) + mc_sb(dst, 46, 10) in
  let c12 = mc_sb(dst, 47, 0) in
  47 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Writes the Stage 2 DRY_RUN output line for wg-guard into dst.
effect(mmap) fn mc_s2_out_wgguard(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7237954708007905143) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8387161821821690656) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3417792821366435683) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7237954708007905143) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8029953794289920558) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8295686812924212338) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7599935831585612148) in
  let c15 = 0 in
  let c16 = mc_sb(dst, 64, 116) + mc_sb(dst, 65, 115) + mc_sb(dst, 66, 61) + mc_sb(dst, 67, 48) in
  let c17 = mc_sb(dst, 68, 10) in
  let c18 = mc_sb(dst, 69, 0) in
  69 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Writes the Stage 2 DRY_RUN output line for telephony-nat into dst.
effect(mmap) fn mc_s2_out_telnat(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7957693898534184308) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7161040566718705017) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8102082646113216884) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7306934683317598572) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3329908546491989364) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7953769397044260400) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8462299105181197629) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 2338605652960951650) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 734200501090809204) in
  let c19 = 0 in
  let c20 = mc_sb(dst, 80, 0) in
  80 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// Writes the Stage 2 wg-guard JSON test fixture into dst.
effect(mmap) fn mc_s2_fix_wg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7598538361115255419) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 4189038638252711796) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 2318280900438209824) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7304668636784128802) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 6566312176346491256) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3759999012404343074) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 2478212769067838498) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 3976175093102551084) in
  let c15 = 0 in
  let c16 = mc_sb(dst, 64, 46) + mc_sb(dst, 65, 56) + mc_sb(dst, 66, 34) + mc_sb(dst, 67, 93) in
  let c17 = mc_sb(dst, 68, 125) in
  let c18 = mc_sb(dst, 69, 0) in
  69 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Writes the Stage 2 key-value config test fixture into dst.
effect(mmap) fn mc_s2_fix_kv(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7954884633607479331) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 4707492291694299764) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3328214264103389010) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 734141913219610166) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 5495048299030005076) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3328773863142933321) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 51) + mc_sb(dst, 49, 46) + mc_sb(dst, 50, 52) + mc_sb(dst, 51, 34) in
  let c13 = mc_sb(dst, 52, 10) in
  let c14 = mc_sb(dst, 53, 0) in
  53 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14) & 0);

/// Writes the Stage 2 ip-route device test fixture into dst.
effect(mmap) fn mc_s2_fix_dev(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2338613357913204068) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3328492388135037302) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 2339168537176780337) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8030604369159482981) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7598805624056475508) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 99) + mc_sb(dst, 41, 10) in
  let c11 = mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Writes the Stage 2 nftables handle test fixture into dst.
effect(mmap) fn mc_s2_fix_nft(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8245933018081944693) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7214819612342689908) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3539951851664597358) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3543822931823308336) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7810489018405102368) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8098726716571394149) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 3828187718109652000) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8390317583334711347) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7810489018405102368) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 101) + mc_sb(dst, 73, 32) + mc_sb(dst, 74, 57) + mc_sb(dst, 75, 57) in
  let c19 = mc_sb(dst, 76, 10) in
  let c20 = mc_sb(dst, 77, 0) in
  77 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// Writes JSON key transit_port into dst.
effect(mmap) fn mc_s2_key_tport(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6878238475395625588) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 112) + mc_sb(dst, 9, 111) + mc_sb(dst, 10, 114) + mc_sb(dst, 11, 116) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Writes JSON key stale_exits into dst.
effect(mmap) fn mc_s2_key_sexits(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8675445146413790323) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 105) + mc_sb(dst, 9, 116) + mc_sb(dst, 10, 115) in
  let c3 = mc_sb(dst, 11, 0) in
  11 + ((c0 + c1 + c2 + c3) & 0);

/// Writes KV key TEL_TARGET into dst.
effect(mmap) fn mc_s2_key_telt(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 5139241955415049556) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7308326720558866467) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 3328210934998904881) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 4427994340675887154) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2320265519915086385) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 4428008638689468784) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 52) + mc_sb(dst, 73, 10) in
  let c19 = mc_sb(dst, 74, 0) in
  74 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Compares two NUL-terminated C strings for exact equality.
effect(mmap) fn mc_cstr_eq(a:int, b:int, cfg:int) -> int = bslice_cstr_eq(a, b, 128) + (cfg & 0);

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
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881706611283879284) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 2338324182396269101) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 4410842765793768566) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 6877952572426166325) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 4428285715618820720) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7596559295968387120) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8100040796364043363) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8386658438736928566) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 61) + mc_sb(dst, 73, 48) + mc_sb(dst, 74, 10) in
  let c19 = mc_sb(dst, 75, 0) in
  75 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Writes the Stage 3 DRY_RUN output line for reality-forward-ru2 into dst.
effect(mmap) fn mc_s3_out_rf(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3276778200027456882) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3270864992319205222) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7598807740084024690) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7809911830586682991) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 4424051478942523493) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 3635937756799266405) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 3328778265685342013) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8079514030775874356) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 3761693425342378607) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 4047667563918273587) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 52) + mc_sb(dst, 89, 52) + mc_sb(dst, 90, 53) + mc_sb(dst, 91, 10) in
  let c23 = mc_sb(dst, 92, 0) in
  92 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Writes the Stage 3 DRY_RUN output line for health-monitor into dst.
effect(mmap) fn mc_s3_out_hm(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7867058973329941864) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7863410772408888943) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7305804444575556719) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7022926449001523488) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 108) + mc_sb(dst, 41, 61) + mc_sb(dst, 42, 51) + mc_sb(dst, 43, 48) in
  let c11 = mc_sb(dst, 44, 10) in
  let c12 = mc_sb(dst, 45, 0) in
  45 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// Writes the fail-closed WHAT/WHY/FIX error for missing wg-guard --cfg into dst.
effect(mmap) fn mc_s3_err_cfg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7434712321199592005) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7146417800854266229) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8319108854096488294) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8439871523302895209) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7809911787572523630) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 2322561549138796645) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8314049670824880486) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2334947507960619123) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7809911787572523580) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8097312079992217445) in
  let c19 = 0 in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 116) + mc_sb(dst, 82, 104) + mc_sb(dst, 83, 62) in
  let c21 = mc_sb(dst, 84, 10) in
  let c22 = mc_sb(dst, 85, 0) in
  85 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Writes the fail-closed WHAT/WHY/FIX error for invalid ru-ingress --mode into dst.
effect(mmap) fn mc_s3_err_mode(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7578842880963400261) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3251725870421927790) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8439809908843441453) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8007521596714412910) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 2340029507616186482) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7594793261083160429) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 3251720381666441848) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8319104478719404333) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8245845127263251501) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2333181762183720992) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8029109326308991350) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 100) + mc_sb(dst, 89, 101) + mc_sb(dst, 90, 10) in
  let c23 = mc_sb(dst, 91, 0) in
  91 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Writes the Stage 3 ip-rule test fixture into dst.
effect(mmap) fn mc_s3_fix_rule(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2336646318803991088) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7741528794664299617) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7809632559043735669) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8243286313469817354) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8367807320396164463) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3832895581092651119) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 3400268503267225140) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8460978849291710514) in
  let c15 = 0 in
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
  let c0 = mc_s64(dst, 0, 7812726245483836006) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3330750785019409440) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3328219709483267377) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8029755546128232240) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 107) + mc_sb(dst, 33, 117) + mc_sb(dst, 34, 112) + mc_sb(dst, 35, 32) in
  let c9 = mc_sb(dst, 36, 49) + mc_sb(dst, 37, 48) + mc_sb(dst, 38, 48) in
  let c10 = mc_sb(dst, 39, 0) in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Writes the Stage 3 ping summary test fixture into dst.
effect(mmap) fn mc_s3_fix_ping(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8387227955628089395) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7886768737266966643) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 3683993304899548265) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7311146929262785056) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7021147163163896932) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8317985923424152419) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 2334392281548729459) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8217507382938316850) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7002937344665875572) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7867639433878529910) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 3472592234589087076) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 3401112936703275310) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 3615881629633754417) in
  let c25 = 0 in
  let c26 = mc_sb(dst, 104, 32) + mc_sb(dst, 105, 109) + mc_sb(dst, 106, 115) + mc_sb(dst, 107, 10) in
  let c27 = mc_sb(dst, 108, 0) in
  108 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Writes ping loss delimiter '% packet loss' into dst.
effect(mmap) fn mc_s3_key_pct(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8387227955628089381) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 3611942079943693384) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7237954708007905143) in
  let c3 = 0 in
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
  let c0 = mc_s64(dst, 0, 7304668636784128800) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 120) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 116) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 61) in
  let c4 = mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Writes the Stage 3 ru-ingress selftest success banner into dst.
effect(mmap) fn mc_s3_st_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 4427994340675887155) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2320265519915086385) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8241992076665631603) in
  let c17 = 0 in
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

/// Returns the byte length of NUL-terminated string src (bounded).
effect(mmap) fn mc_cstrlen(src:int) -> int = bslice_cstr_len(src, 128);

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
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7737580479614706024) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8247626318617980261) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 4424051478942523493) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7811887317139025509) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7795575242921819493) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7957990805458610031) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8319104478719404335) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7018986894442719277) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8223686647832536427) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 4777534364821450345) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 8459009572560975992) in
  let c25 = 0 in
  let c26 = mc_sb(dst, 104, 109) + mc_sb(dst, 105, 112) + mc_sb(dst, 106, 61) + mc_sb(dst, 107, 111) in
  let c27 = mc_sb(dst, 108, 107) + mc_sb(dst, 109, 10) + mc_sb(dst, 110, 0) in
  110 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Dry-run output for canonical-public-health mode
effect(mmap) fn mc_s4_out_cph(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7017568567410188643) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7163375852442365292) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2335244415630927917) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 2319406804727788660) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8227862597309920371) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7955940199176826485) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8315665210843427431) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7163378107181785903) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7596554927999904865) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7526760042811895139) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 2938364855874350) in
  let c23 = 0 in
  95 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Dry-run output for reality-uuid-observe mode
effect(mmap) fn mc_s4_out_ruo(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3276778200027456882) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8314330102828201333) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7814998935884690021) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7022364301062058813) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3417798300500062317) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7310018869084386674) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7309957317874512755) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8463721074380074081) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8243121559580796009) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8101238457485911414) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Dry-run output for xray-geodata-refresh mode
effect(mmap) fn mc_s4_out_xgr(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8026935355865395832) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7378429103750537572) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7814998935934821746) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8391085922060874045) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7959393463667027297) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8243679040938275375) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8660267495438119781) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7237114620026642802) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8243387709010310241) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7881708860923736933) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 112) + mc_sb(dst, 89, 10) + mc_sb(dst, 90, 0) in
  90 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Dry-run output for client-peer-xray-policy mode
effect(mmap) fn mc_s4_out_cpw(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8083244923696540771) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8746397811814327653) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2340010785837641773) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 2319406804727788660) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8227862597309920371) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7955940199176826485) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8315665210843427431) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 3275364210844656431) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7021806905612133744) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8746950815730642297) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 2938364855874350) in
  let c23 = 0 in
  95 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23) & 0);

/// Dry-run output for gs-cluster-guard mode
effect(mmap) fn mc_s4_out_gcg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8391179639102206823) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7237954708007907941) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3472331651608245280) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3404000508450730784) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7578842881216902514) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7434725499318986606) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8461246846783139699) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7022632638844597363) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8101238457485911154) in
  let c19 = 0 in
  let c20 = mc_sb(dst, 80, 10) + mc_sb(dst, 81, 0) in
  81 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20) & 0);

/// C selftest fixture base path for ring_make_name
effect(mmap) fn mc_s4_fix_ring(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7453294859359712815) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7579398127190895919) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7506783093356914542) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7308041921579216481) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 0) in
  36 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// C selftest expected output for ring_make_name(..., 3)
effect(mmap) fn mc_s4_exp_ring(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7453294859359712815) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7579398127190895919) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7506783093356914542) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7308041921579216481) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 46) + mc_sb(dst, 33, 108) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 103) in
  let c9 = mc_sb(dst, 36, 46) + mc_sb(dst, 37, 51) + mc_sb(dst, 38, 0) in
  38 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Stage 4 ingress selftest PASS banner
effect(mmap) fn mc_s4_st_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 4427994340675887156) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2320265519915086385) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 4410276517238354803) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8243121628069765174) in
  let c19 = 0 in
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
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308895112555032419) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367809472213757298) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2319406825998216308) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8227862597309920371) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7955940199176826485) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8315665210843427431) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7955997369423586095) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 3345718652944872037) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 116) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 109) in
  let c19 = mc_sb(dst, 76, 112) + mc_sb(dst, 77, 10) + mc_sb(dst, 78, 0) in
  78 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Dry-run output for safe-cleanup mode
effect(mmap) fn mc_s5_out_sc(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308325341941358963) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7814998936069172833) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8391085922060874045) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7959393463667027297) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8243679040938275375) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8299979525248480101) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7018134767545968225) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7881708860924261742) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 112) + mc_sb(dst, 73, 10) + mc_sb(dst, 74, 0) in
  74 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18) & 0);

/// Dry-run output for auth-ha-backup mode
effect(mmap) fn mc_s5_out_ahb(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3270009348682970465) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367811757269541218) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3472337101045722228) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3404000508450730784) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7578842881216902514) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7434725499318986606) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7506771003291283315) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8103501179102834017) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2938364855874350) in
  let c19 = 0 in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Dry-run output for fleet-direct-sync mode
effect(mmap) fn mc_s5_out_fds(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7594244849594100838) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7960520455417455986) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 4049085076002316387) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8101238457484980272) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8462878801245908797) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8319104478719404333) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7306365156617053997) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8386658473162845556) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8391101535311459117) in
  let c19 = 0 in
  let c20 = mc_sb(dst, 80, 97) + mc_sb(dst, 81, 109) + mc_sb(dst, 82, 112) + mc_sb(dst, 83, 10) in
  let c21 = mc_sb(dst, 84, 0) in
  84 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21) & 0);

/// Dry-run output for public-origin-cert-sync mode
effect(mmap) fn mc_s5_out_pocs(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8011168616603088240) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7305732972763113842) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2333830499810505842) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3472337096837723252) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3404000508450730784) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7578842881216902514) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7434725499318986606) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7163375852442365811) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 3273669872016584493) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7960520455418439011) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 752221403103833699) in
  let c23 = 0 in
  let c24 = mc_sb(dst, 96, 0) in
  96 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Dry-run output for ru-resource-policy-guard mode
effect(mmap) fn mc_s5_out_rrpg(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8462109104396924274) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7596569199055823730) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7237954708007909731) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3472331651608245280) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 3404000508450730784) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7578842881216902514) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7434725499318986606) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8315177826579001203) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8029968049084986735) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7022632638961903980) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8101238457485911154) in
  let c23 = 0 in
  let c24 = mc_sb(dst, 96, 10) + mc_sb(dst, 97, 0) in
  97 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Dry-run output for vpn-domain-tls mode
effect(mmap) fn mc_s5_out_vdt(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7020389870190096502) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367815017297178217) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3472337101045722228) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3404000508450730784) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7578842881216902514) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7434725499318986606) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8026590388237512563) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8317150350321213805) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2938364855874350) in
  let c19 = 0 in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 regression fixture for container-scan dry-run
effect(mmap) fn mc_s5_exp_cs(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308895112555032419) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367809472213757298) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2319406825998216308) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8227862597309920371) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7955940199176826485) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8315665210843427431) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7955997369423586095) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 3345718652944872037) in
  let c17 = 0 in
  let c18 = mc_sb(dst, 72, 115) + mc_sb(dst, 73, 116) + mc_sb(dst, 74, 97) + mc_sb(dst, 75, 109) in
  let c19 = mc_sb(dst, 76, 112) + mc_sb(dst, 77, 10) + mc_sb(dst, 78, 0) in
  78 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 regression fixture for vpn-domain-tls dry-run
effect(mmap) fn mc_s5_exp_vdt(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7020389870190096502) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367815017297178217) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3472337101045722228) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 3404000508450730784) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7578842881216902514) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7434725499318986606) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8026590388237512563) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8317150350321213805) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2938364855874350) in
  let c19 = 0 in
  79 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19) & 0);

/// Stage 5 ingress selftest PASS banner
effect(mmap) fn mc_s5_st_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 4427994340675887157) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2320265519915086385) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 4410276517238354803) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8079518467531939894) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 4052522174868845153) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Exact NUL-terminated match for --tcpdump CLI flag
effect(mmap) fn mc_eq_flag_tcpdump(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 99 && mc_ub(p, 4) == 112 && mc_ub(p, 5) == 100 && mc_ub(p, 6) == 117 && mc_ub(p, 7) == 109 && mc_ub(p, 8) == 112 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default tcpdump binary path for real I/O probe
effect(mmap) fn mc_io_ihc_def_bin(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7955998172649846063) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8101260378952135727) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 0) in
  16 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Real I/O dry-run output for ingress-handshake-capture when tcpdump exists
effect(mmap) fn mc_io_ihc_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7737580479614706024) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8247626318617980261) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 4424051478942523493) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7811887317139025509) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7795575242921819493) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7957990805458610031) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8319104478719404335) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7018986894442719277) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8223686647832536427) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 4777534364821450345) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 8459009572560975992) in
  let c25 = 0 in
  let c26 = mc_sb(dst, 104, 109) + mc_sb(dst, 105, 112) + mc_sb(dst, 106, 61) + mc_sb(dst, 107, 111) in
  let c27 = mc_sb(dst, 108, 107) + mc_sb(dst, 109, 10) + mc_sb(dst, 110, 0) in
  110 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27) & 0);

/// Real I/O dry-run output for ingress-handshake-capture when tcpdump missing
effect(mmap) fn mc_io_ihc_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2327891869672493636) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3275088233576754793) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7737580479614706024) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8247626318617980261) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 4424051478942523493) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7811887317139025509) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7795575242921819493) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7957990805458610031) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8319104478719404335) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7018986894442719277) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8223686647832536427) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 4777534364821450345) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 8459009572560975992) in
  let c25 = 0 in
  let c26 = mc_s64(dst, 104, 7598543892945662061) in
  let c27 = 0 in
  let c28 = mc_sb(dst, 112, 110) + mc_sb(dst, 113, 103) + mc_sb(dst, 114, 10) + mc_sb(dst, 115, 0) in
  115 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28) & 0);

/// 3-part fail-closed error for missing --tcpdump path argument
effect(mmap) fn mc_io_err_tcpdump(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8243679040717869637) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7236828751297999717) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7017502557989857395) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3255293725742822512) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 4210986002555102068) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7453010377923194144) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7358947110938570784) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8319100070888372329) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8459009572561825056) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 7020664739753652333) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 4496972189775395186) in
  let c21 = 0 in
  let c22 = mc_sb(dst, 88, 10) + mc_sb(dst, 89, 0) in
  89 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22) & 0);

/// Stage 5 + real I/O parity selftest PASS banner
effect(mmap) fn mc_io_st_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 6076276550511904083) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7881144759682289503) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7812726533179862133) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2338042707419558495) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7310018869087663474) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7306916073211655027) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7237123112283234101) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 3635284724164686693) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 2320265524210053949) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 4410557992265397363) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8079519568015990839) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 4052522174868845153) in
  let c23 = 0 in
  let c24 = mc_sb(dst, 96, 10) + mc_sb(dst, 97, 0) in
  97 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24) & 0);

/// Exact NUL-terminated match for --meminfo flag
effect(mmap) fn mc_eq_flag_meminfo(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 109 && mc_ub(p, 3) == 101 && mc_ub(p, 4) == 109 && mc_ub(p, 5) == 105 && mc_ub(p, 6) == 110 && mc_ub(p, 7) == 102 && mc_ub(p, 8) == 111 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default /proc/meminfo path for real I/O probe
effect(mmap) fn mc_io_rrpg_def_path(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7308549874410221615) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 109) + mc_sb(dst, 9, 105) + mc_sb(dst, 10, 110) + mc_sb(dst, 11, 102) in
  let c3 = mc_sb(dst, 12, 111) + mc_sb(dst, 13, 0) in
  13 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for ru-resource-policy-guard when /proc/meminfo readable
effect(mmap) fn mc_io_rrpg_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8462109104396924274) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7596569199055823730) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7237954708007909731) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8027224784920472864) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 61) + mc_sb(dst, 41, 111) + mc_sb(dst, 42, 107) + mc_sb(dst, 43, 10) in
  let c11 = mc_sb(dst, 44, 0) in
  44 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// Real I/O output for ru-resource-policy-guard when target missing or symlink
effect(mmap) fn mc_io_rrpg_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8462109104396924274) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7596569199055823730) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7237954708007909731) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8027224784920472864) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7453010377923194173) in
  let c11 = 0 in
  let c12 = mc_sb(dst, 48, 10) + mc_sb(dst, 49, 0) in
  49 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --meminfo value missing
effect(mmap) fn mc_io_err_meminfo(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8462862084676339799) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7165919078637728301) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8746950815730642277) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3251709373385631533) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8027224784920472877) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7453010377923194144) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 6278083200369651744) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7449354444530669896) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7310021098310300192) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8511918144790470771) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 5279943052615838817) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 2338339493865601624) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 7380952757880827181) in
  let c25 = 0 in
  let c26 = mc_s64(dst, 104, 4496972189773078639) in
  let c27 = 0 in
  let c28 = mc_sb(dst, 112, 10) + mc_sb(dst, 113, 0) in
  113 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28) & 0);

/// Exact NUL-terminated match for --tls-dir flag
effect(mmap) fn mc_eq_flag_tlsdir(p:int) -> int =
  (mc_ub(p, 0) == 45 && mc_ub(p, 1) == 45 && mc_ub(p, 2) == 116 && mc_ub(p, 3) == 108 && mc_ub(p, 4) == 115 && mc_ub(p, 5) == 45 && mc_ub(p, 6) == 100 && mc_ub(p, 7) == 105 && mc_ub(p, 8) == 114 && mc_ub(p, 9) == 0) ? 1 : 0;

/// Default /etc/ssl path for vpn-domain-tls real I/O probe
effect(mmap) fn mc_io_vdt_def_path(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7814716425787172143) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 0) in
  8 + ((c0 + c1 + c2) & 0);

/// Real I/O output for vpn-domain-tls when tls dir exists and is not symlink
effect(mmap) fn mc_io_vdt_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7020389870190096502) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367815017297178217) in
  let c5 = 0 in
  let c6 = mc_sb(dst, 24, 108) + mc_sb(dst, 25, 115) + mc_sb(dst, 26, 61) + mc_sb(dst, 27, 111) in
  let c7 = mc_sb(dst, 28, 107) + mc_sb(dst, 29, 10) + mc_sb(dst, 30, 0) in
  30 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Real I/O output for vpn-domain-tls when target missing or symlink
effect(mmap) fn mc_io_vdt_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7020389870190096502) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8367815017297178217) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7598543892945662828) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 110) + mc_sb(dst, 33, 103) + mc_sb(dst, 34, 10) + mc_sb(dst, 35, 0) in
  35 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --tls-dir value missing
effect(mmap) fn mc_io_err_tlsdir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8103700014393542743) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7955997339374857582) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8371396899750310957) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7863410746366718828) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8079571455415907177) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 6433487863646024801) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8223686587706646586) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 2338324173605400933) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7809653110400639344) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 4204190817687659893) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 3255293785887830048) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 2338047035538893940) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 2883368117170236) in
  let c25 = 0 in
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
  let c0 = mc_s64(dst, 0, 7594244845417540909) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7814716425787172143) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 47) + mc_sb(dst, 9, 99) + mc_sb(dst, 10, 101) + mc_sb(dst, 11, 114) in
  let c3 = mc_sb(dst, 12, 116) + mc_sb(dst, 13, 115) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for public-origin-cert-sync when cert dir exists and is not symlink
effect(mmap) fn mc_io_pocs_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8011168616603088240) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7305732972763113842) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2333830499810505842) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7741473850557359459) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 10) + mc_sb(dst, 41, 0) in
  41 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// Real I/O output for public-origin-cert-sync when target missing or symlink
effect(mmap) fn mc_io_pocs_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8011168616603088240) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7305732972763113842) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 2333830499810505842) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7596795712528082275) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 115) + mc_sb(dst, 41, 115) + mc_sb(dst, 42, 105) + mc_sb(dst, 43, 110) in
  let c11 = mc_sb(dst, 44, 103) + mc_sb(dst, 45, 10) + mc_sb(dst, 46, 0) in
  46 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --cert-dir value missing
effect(mmap) fn mc_io_err_certdir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8462299134722918487) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7598257762059512930) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8390880532383033703) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 3255293717086040877) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8244230739268363619) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 7453010377923194144) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 6278083200369651744) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7449354444530669896) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7310021098310300192) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8511918144790470771) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 5279943052615838817) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 2338339493865601624) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 7218553812420865325) in
  let c25 = 0 in
  let c26 = mc_s64(dst, 104, 7526748011915932265) in
  let c27 = 0 in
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
  let c0 = mc_s64(dst, 0, 7218553812420865325) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7165064483209180463) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8675448462125263969) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 101) + mc_sb(dst, 17, 99) + mc_sb(dst, 18, 47) + mc_sb(dst, 19, 103) in
  let c5 = mc_sb(dst, 20, 115) + mc_sb(dst, 21, 0) in
  21 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Real I/O output for fleet-direct-sync when sync dir exists and is not symlink
effect(mmap) fn mc_io_fds_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7594244849594100838) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7960520455417455986) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7594304197788639331) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 114) + mc_sb(dst, 33, 61) + mc_sb(dst, 34, 111) + mc_sb(dst, 35, 107) in
  let c9 = mc_sb(dst, 36, 10) + mc_sb(dst, 37, 0) in
  37 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// Real I/O output for fleet-direct-sync when target missing or symlink
effect(mmap) fn mc_io_fds_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7594244849594100838) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7960520455417455986) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7594304197788639331) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7956017156253891954) in
  let c9 = 0 in
  let c10 = mc_sb(dst, 40, 103) + mc_sb(dst, 41, 10) + mc_sb(dst, 42, 0) in
  42 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --sync-dir value missing
effect(mmap) fn mc_io_err_syncdir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7810966038614460503) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7310021024155985253) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 2333830499810505827) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7218535103879916845) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7598543892943762025) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 4280799407657477998) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7810966038698809120) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7599104626777941857) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7526748011451606386) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2322561587843528224) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8314049670822775110) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 7164797592779169907) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 7021177929126732845) in
  let c25 = 0 in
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
  let c0 = mc_s64(dst, 0, 7218535103879916845) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7161112838417774127) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 107) + mc_sb(dst, 9, 117) + mc_sb(dst, 10, 112) + mc_sb(dst, 11, 115) in
  let c3 = mc_sb(dst, 12, 0) in
  12 + ((c0 + c1 + c2 + c3) & 0);

/// Real I/O output for auth-ha-backup when backup dir exists and is not symlink
effect(mmap) fn mc_io_ahb_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3270009348682970465) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7070775064586838370) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8015689838632854369) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 107) + mc_sb(dst, 33, 10) + mc_sb(dst, 34, 0) in
  34 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Real I/O output for auth-ha-backup when target missing or symlink
effect(mmap) fn mc_io_ahb_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3270009348682970465) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7070775064586838370) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7871574650556998497) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 2928473680343913) in
  let c9 = 0 in
  39 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --backup-dir value missing
effect(mmap) fn mc_io_err_bkdir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8458077010072258647) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7017221065779538036) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7074360207017864035) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7594244832683058017) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7956017156253884530) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 2322564881899855975) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7020098207767677015) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8244249722772136039) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 2335244368633426789) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 5053104088857469302) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 8319100070888364105) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8460965594855714080) in
  let c23 = 0 in
  let c24 = mc_s64(dst, 96, 8087374706617101680) in
  let c25 = 0 in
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
  let c0 = mc_s64(dst, 0, 8103501179102833965) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308325341941358963) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8101258987383909985) in
  let c5 = 0 in
  let c6 = mc_sb(dst, 24, 61) + mc_sb(dst, 25, 111) + mc_sb(dst, 26, 107) + mc_sb(dst, 27, 10) in
  let c7 = mc_sb(dst, 28, 0) in
  28 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0);

/// Real I/O output for safe-cleanup when target missing or symlink
effect(mmap) fn mc_io_sc_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308325341941358963) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8101258987383909985) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7453010377923194173) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 10) + mc_sb(dst, 33, 0) in
  33 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --tmp-dir value missing
effect(mmap) fn mc_io_err_tmpdir(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 7021991678894491735) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7953749933107799398) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 8101259042088841333) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 8316298173042222125) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8386107265617127795) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 2322266725097159528) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8171062582432590950) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 7021147499065928053) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 7310868735955331188) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8079521882363535419) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7886978519273796449) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8087374706617101680) in
  let c23 = 0 in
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
  let c0 = mc_s64(dst, 0, 7594244832549416237) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7310238724270485551) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8462108013223700076) in
  let c3 = 0 in
  let c4 = mc_sb(dst, 16, 112) + mc_sb(dst, 17, 0) in
  17 + ((c0 + c1 + c2 + c3 + c4) & 0);

/// Real I/O output for container-scan when cgroup file readable
effect(mmap) fn mc_io_cs_ok(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308895112555032419) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7142830373568982386) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7741473837689041511) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 10) + mc_sb(dst, 33, 0) in
  33 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0);

/// Real I/O output for container-scan when target missing or symlink
effect(mmap) fn mc_io_cs_miss(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 2328160206023902546) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 7308895112555032419) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7142830373568982386) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7596795699659764327) in
  let c7 = 0 in
  let c8 = mc_sb(dst, 32, 115) + mc_sb(dst, 33, 115) + mc_sb(dst, 34, 105) + mc_sb(dst, 35, 110) in
  let c9 = mc_sb(dst, 36, 103) + mc_sb(dst, 37, 10) + mc_sb(dst, 38, 0) in
  38 + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9) & 0);

/// 3-part fail-closed WHAT/WHY/FIX error when --cgroup value missing
effect(mmap) fn mc_io_err_cgroup(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8026294395798112343) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 3274791403940574318) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 7146417801020924787) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7596763813822558823) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 7021147447676728179) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 4204471266167187572) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 7309940773563950624) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 8079584611051074929) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 8461244959900071009) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 2322265629595286373) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 7146417801105990000) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 8087374698229232231) in
  let c23 = 0 in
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
  let c0 = mc_s64(dst, 0, 8103505641674583341) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 7380952757880827181) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 8391085965615122519) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 8392569094614116193) in
  let c3 = 0 in
  let c4 = mc_s64(dst, 16, 2334942050012651890) in
  let c5 = 0 in
  let c6 = mc_s64(dst, 24, 7234316346692625778) in
  let c7 = 0 in
  let c8 = mc_s64(dst, 32, 8439809856832479291) in
  let c9 = 0 in
  let c10 = mc_s64(dst, 40, 8007521596714412910) in
  let c11 = 0 in
  let c12 = mc_s64(dst, 48, 8101253777554219122) in
  let c13 = 0 in
  let c14 = mc_s64(dst, 56, 5281670269418890604) in
  let c15 = 0 in
  let c16 = mc_s64(dst, 64, 5053104097111860768) in
  let c17 = 0 in
  let c18 = mc_s64(dst, 72, 8319100070888364105) in
  let c19 = 0 in
  let c20 = mc_s64(dst, 80, 3255293811541045024) in
  let c21 = 0 in
  let c22 = mc_s64(dst, 88, 751667321067106916) in
  let c23 = 0 in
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
  let c0 = mc_s64(dst, 0, 8606218820622036269) in
  let c1 = 0 in
  let c2 = mc_sb(dst, 8, 110) + mc_sb(dst, 9, 45) + mc_sb(dst, 10, 102) + mc_sb(dst, 11, 108) in
  let c3 = mc_sb(dst, 12, 97) + mc_sb(dst, 13, 103) + mc_sb(dst, 14, 0) in
  14 + ((c0 + c1 + c2 + c3) & 0);

/// Stage 5 fail-closed fixture: --bogus-flag-x
effect(mmap) fn mc_s5_fix_bad_bog(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 3275090441139268909) in
  let c1 = 0 in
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
  let c0 = mc_s64(dst, 0, 31645462724554029) in
  let c1 = 0 in
  7 + ((c0 + c1) & 0);

/// Stage 5 fail-closed fixture: --dry-run-extra
effect(mmap) fn mc_s5_fix_bad_pfx(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8462876649416043821) in
  let c1 = 0 in
  let c2 = mc_s64(dst, 8, 27428917302603118) in
  let c3 = 0 in
  15 + ((c0 + c1 + c2 + c3) & 0);

/// Stage 5 fail-closed fixture: --dry-run
effect(mmap) fn mc_s5_fix_ok_dr(dst:int) -> int =
  let c0 = mc_s64(dst, 0, 8462876649416043821) in
  let c1 = 0 in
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
