// tools/gs-auto-seccomp/gs_gsbf_sandbox_adapter.gs
// Pure-GS zero-libc GSBF (mode=6 4) sandbox adapter & ELF64 launcher.
// Reads a framed GSBF v1 single-profile bundle (64 B header + cBPF bytes) from stdin:
//   mode=0 (default): self-test header parser (pos + neg) -> GSBF_ADAPTER_OK
//   mode=1: validate GSBF, emit static x86_64 ELF64 sandbox (allow write/exit_group)
//   mode=2 <nr>: validate GSBF, emit static x86_64 ELF64 sandbox calling syscall(nr)
//   mode=3: validate GSBF only (preflight) -> GSBF_VALID_OK
// Fail-closed exit code 52 on empty/truncated/bad magic/bad arch/length mismatch/EOF.

effect(mmap) fn ga_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn ga_p16(b:int, o:int, v:int) -> int =
  let v0 = ga_sb(b, o, v & 255) in
  let v1 = ga_sb(b, o + 1, (v >> 8) & 255) in o + 2 + ((v0 + v1) & 0);
effect(mmap) fn ga_p32(b:int, o:int, v:int) -> int =
  let o1 = ga_p16(b, o, v & 65535) in ga_p16(b, o1, (v >> 16) & 65535);
effect(mmap) fn ga_p64(b:int, o:int, v:int) -> int =
  let o1 = ga_p32(b, o, v & 4294967295) in ga_p32(b, o1, (v >> 32) & 4294967295);
effect(mmap) fn ga_g32(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8) | (ga_ub(b, o + 2) << 16) | (ga_ub(b, o + 3) << 24);
effect(mmap) fn ga_zero_s(b:int, i:int, u:int) -> int = let vw = ga_sb(b, i, 0) in b + ((vw + u) & 0);
effect(mmap) fn ga_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(ga_zero_s, n, b, 0) & 0);

effect(mmap) fn ga_copy_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 320 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

effect(mmap, fs_ro) fn ga_read_step(got:int, i:int, buf:int) -> int =
  let rem = 8192 - got in
  (rem <= 0) ? got : (
    let n = sys_read(0, buf + got, rem) in
    (n <= 0) ? got : (got + n + (i & 0))
  );

effect(mmap, fs_ro) fn ga_read_all(buf:int, cap:int, got:int) -> int =
  iterate(ga_read_step, 16, got, buf) + (cap & 0);

effect(mmap) fn ga_validate_gsbf(buf:int, total:int) -> int =
  (total < 80 || total > 8192) ? 0 :
  (ga_ub(buf, 0) != 71 || ga_ub(buf, 1) != 83 || ga_ub(buf, 2) != 66 || ga_ub(buf, 3) != 70) ? 0 :
  let ver = ga_g32(buf, 4) in
  let arch = ga_g32(buf, 8) in
  let plen = ga_g32(buf, 12) in
  let nins = ga_g32(buf, 16) in
  ((ver & 65535) != 1 || (arch != 0 && arch != 1)) ? 0 :
  (plen < 16 || (plen & 7) != 0 || nins * 8 != plen) ? 0 :
  (64 + plen != total) ? 0 : plen;

effect(mmap) fn ga_put_msg_ok(b:int, o:int) -> int =
  let vm = ga_sb(b, o+0, 71) + ga_sb(b, o+1, 83) + ga_sb(b, o+2, 66) + ga_sb(b, o+3, 70) +
           ga_sb(b, o+4, 95) + ga_sb(b, o+5, 83) + ga_sb(b, o+6, 65) + ga_sb(b, o+7, 78) +
           ga_sb(b, o+8, 68) + ga_sb(b, o+9, 66) + ga_sb(b, o+10, 79) + ga_sb(b, o+11, 88) +
           ga_sb(b, o+12, 95) + ga_sb(b, o+13, 65) + ga_sb(b, o+14, 76) + ga_sb(b, o+15, 76) +
           ga_sb(b, o+16, 79) + ga_sb(b, o+17, 87) + ga_sb(b, o+18, 95) + ga_sb(b, o+19, 79) +
           ga_sb(b, o+20, 75) + ga_sb(b, o+21, 10) in o + 22 + (vm & 0);

effect(mmap) fn ga_put_str_adapter_ok(b:int) -> int =
  let vm = ga_sb(b, 0, 71) + ga_sb(b, 1, 83) + ga_sb(b, 2, 66) + ga_sb(b, 3, 70) +
           ga_sb(b, 4, 95) + ga_sb(b, 5, 65) + ga_sb(b, 6, 68) + ga_sb(b, 7, 65) +
           ga_sb(b, 8, 80) + ga_sb(b, 9, 84) + ga_sb(b, 10, 69) + ga_sb(b, 11, 82) +
           ga_sb(b, 12, 95) + ga_sb(b, 13, 79) + ga_sb(b, 14, 75) + ga_sb(b, 15, 10) in 16 + (vm & 0);

effect(mmap) fn ga_put_str_valid_ok(b:int) -> int =
  let vm = ga_sb(b, 0, 71) + ga_sb(b, 1, 83) + ga_sb(b, 2, 66) + ga_sb(b, 3, 70) +
           ga_sb(b, 4, 95) + ga_sb(b, 5, 86) + ga_sb(b, 6, 65) + ga_sb(b, 7, 76) +
           ga_sb(b, 8, 73) + ga_sb(b, 9, 68) + ga_sb(b, 10, 95) + ga_sb(b, 11, 79) +
           ga_sb(b, 12, 75) + ga_sb(b, 13, 10) in 14 + (vm & 0);

effect(mmap) fn ga_b_imm(b:int, o:int, op:int, imm:int) -> int =
  let vm = ga_sb(b, o, op) in ga_p32(b, o + 1, imm) + (vm & 0);

effect(mmap) fn ga_emit_elf(out:int, src:int, plen:int, mode:int, target_nr:int) -> int =
  let total = 320 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_sb(out, 0, 127) + ga_sb(out, 1, 69) + ga_sb(out, 2, 76) + ga_sb(out, 3, 70) +
           ga_sb(out, 4, 2) + ga_sb(out, 5, 1) + ga_sb(out, 6, 1) +
           ga_p16(out, 16, 2) + ga_p16(out, 18, 62) + ga_p32(out, 20, 1) +
           ga_p64(out, 24, 4194424) + ga_p64(out, 32, 64) +
           ga_p16(out, 52, 64) + ga_p16(out, 54, 56) + ga_p16(out, 56, 1) +
           ga_p32(out, 64, 1) + ga_p32(out, 68, 5) + ga_p64(out, 72, 0) +
           ga_p64(out, 80, 4194304) + ga_p64(out, 88, 4194304) +
           ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 112, 4096) in
  let o1 = ga_b_imm(out, 120, 184, 157) in
  let o2 = ga_b_imm(out, o1, 191, 38) in
  let o3 = ga_b_imm(out, o2, 190, 1) in
  let vx1 = ga_sb(out, o3, 49) + ga_sb(out, o3+1, 210) + ga_sb(out, o3+2, 69) + ga_sb(out, o3+3, 49) +
            ga_sb(out, o3+4, 210) + ga_sb(out, o3+5, 69) + ga_sb(out, o3+6, 49) + ga_sb(out, o3+7, 192) +
            ga_sb(out, o3+8, 15) + ga_sb(out, o3+9, 5) +
            ga_sb(out, o3+10, 72) + ga_sb(out, o3+11, 133) + ga_sb(out, o3+12, 192) +
            ga_sb(out, o3+13, 117) in
  let j1_pos = o3 + 14 in
  let o4 = ga_b_imm(out, o3 + 15, 184, 317) in
  let o5 = ga_b_imm(out, o4, 191, 1) in
  let vx2 = ga_sb(out, o5, 49) + ga_sb(out, o5+1, 246) in
  let o6 = ga_b_imm(out, o5 + 2, 186, 4194560) in
  let vx3 = ga_sb(out, o6, 15) + ga_sb(out, o6+1, 5) +
            ga_sb(out, o6+2, 72) + ga_sb(out, o6+3, 133) + ga_sb(out, o6+4, 192) +
            ga_sb(out, o6+5, 117) in
  let j2_pos = o6 + 6 in
  let w0 = o6 + 7 in
  let w_end = (mode == 1) ? (
    let a1 = ga_b_imm(out, w0, 191, 1) in
    let a2 = ga_b_imm(out, a1, 190, 4194576) in
    let a3 = ga_b_imm(out, a2, 186, 22) in
    let a4 = ga_b_imm(out, a3, 184, 1) in
    let vw1 = ga_sb(out, a4, 15) + ga_sb(out, a4+1, 5) + ga_sb(out, a4+2, 49) + ga_sb(out, a4+3, 255) in
    let a5 = ga_b_imm(out, a4 + 4, 184, 231) in
    let vw2 = ga_sb(out, a5, 15) + ga_sb(out, a5+1, 5) in a5 + 2 + ((vw1 + vw2) & 0)
  ) : (
    let a1 = ga_b_imm(out, w0, 184, target_nr) in
    let vw1 = ga_sb(out, a1, 49) + ga_sb(out, a1+1, 255) + ga_sb(out, a1+2, 49) + ga_sb(out, a1+3, 246) +
              ga_sb(out, a1+4, 49) + ga_sb(out, a1+5, 210) + ga_sb(out, a1+6, 69) + ga_sb(out, a1+7, 49) +
              ga_sb(out, a1+8, 210) + ga_sb(out, a1+9, 69) + ga_sb(out, a1+10, 49) + ga_sb(out, a1+11, 192) +
              ga_sb(out, a1+12, 69) + ga_sb(out, a1+13, 49) + ga_sb(out, a1+14, 201) +
              ga_sb(out, a1+15, 15) + ga_sb(out, a1+16, 5) in
    let a2 = ga_b_imm(out, a1 + 17, 191, 99) in
    let a3 = ga_b_imm(out, a2, 184, 231) in
    let vw2 = ga_sb(out, a3, 15) + ga_sb(out, a3+1, 5) in a3 + 2 + ((vw1 + vw2) & 0)
  ) in
  let f1 = ga_b_imm(out, w_end, 191, 53) in
  let f2 = ga_b_imm(out, f1, 184, 231) in
  let vfl = ga_sb(out, f2, 15) + ga_sb(out, f2+1, 5) +
            ga_sb(out, j1_pos, w_end - (j1_pos + 1)) +
            ga_sb(out, j2_pos, w_end - (j2_pos + 1)) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194624) + ga_put_msg_ok(out, 272) in
  let vcp = iterate(ga_copy_s, plen, out, src) in
  total + ((vz + ve + vx1 + vx2 + vx3 + vfl + vfp + vcp) & 0);

effect(mmap) fn ga_a64_movz(b:int, o:int, reg:int, imm:int) -> int =
  ga_p32(b, o, 3531603968 | ((imm & 65535) << 5) | (reg & 31));

effect(mmap) fn ga_a64_movk(b:int, o:int, reg:int, imm:int) -> int =
  ga_p32(b, o, 4070572032 | ((imm & 65535) << 5) | (reg & 31));

effect(mmap) fn ga_a64_svc(b:int, o:int) -> int =
  ga_p32(b, o, 3556769793);

effect(mmap) fn ga_a64_cbnz(b:int, o:int, rel_bytes:int) -> int =
  ga_p32(b, o, 3036676096 | (((rel_bytes >> 2) & 524287) << 5));

effect(mmap) fn ga_emit_a64_elf(out:int, src:int, plen:int, mode:int, target_nr:int) -> int =
  let total = 320 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_sb(out, 0, 127) + ga_sb(out, 1, 69) + ga_sb(out, 2, 76) + ga_sb(out, 3, 70) +
           ga_sb(out, 4, 2) + ga_sb(out, 5, 1) + ga_sb(out, 6, 1) +
           ga_p16(out, 16, 2) + ga_p16(out, 18, 183) + ga_p32(out, 20, 1) +
           ga_p64(out, 24, 4194424) + ga_p64(out, 32, 64) +
           ga_p16(out, 52, 64) + ga_p16(out, 54, 56) + ga_p16(out, 56, 1) +
           ga_p32(out, 64, 1) + ga_p32(out, 68, 5) + ga_p64(out, 72, 0) +
           ga_p64(out, 80, 4194304) + ga_p64(out, 88, 4194304) +
           ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 112, 4096) in
  let o1 = ga_a64_movz(out, 120, 8, 167) in
  let o2 = ga_a64_movz(out, o1, 0, 38) in
  let o3 = ga_a64_movz(out, o2, 1, 1) in
  let o4 = ga_a64_movz(out, o3, 2, 0) in
  let o5 = ga_a64_movz(out, o4, 3, 0) in
  let o6 = ga_a64_movz(out, o5, 4, 0) in
  let o7 = ga_a64_svc(out, o6) in
  let j1 = o7 in
  let s1 = ga_a64_movz(out, j1 + 4, 8, 277) in
  let s2 = ga_a64_movz(out, s1, 0, 1) in
  let s3 = ga_a64_movz(out, s2, 1, 0) in
  let s4 = ga_a64_movz(out, s3, 2, 256) in
  let s5 = ga_a64_movk(out, s4, 2, 64) in
  let s6 = ga_a64_svc(out, s5) in
  let j2 = s6 in
  let w0 = j2 + 4 in
  let w_end = (mode == 1) ? (
    let a1 = ga_a64_movz(out, w0, 8, 64) in
    let a2 = ga_a64_movz(out, a1, 0, 1) in
    let a3 = ga_a64_movz(out, a2, 1, 272) in
    let a4 = ga_a64_movk(out, a3, 1, 64) in
    let a5 = ga_a64_movz(out, a4, 2, 22) in
    let a6 = ga_a64_svc(out, a5) in
    let a7 = ga_a64_movz(out, a6, 8, 94) in
    let a8 = ga_a64_movz(out, a7, 0, 0) in
    ga_a64_svc(out, a8)
  ) : (
    let a1 = ga_a64_movz(out, w0, 8, target_nr) in
    let a2 = ga_a64_movz(out, a1, 0, 0) in
    let a3 = ga_a64_movz(out, a2, 1, 0) in
    let a4 = ga_a64_movz(out, a3, 2, 0) in
    let a5 = ga_a64_movz(out, a4, 3, 0) in
    let a6 = ga_a64_movz(out, a5, 4, 0) in
    let a7 = ga_a64_movz(out, a6, 5, 0) in
    let a8 = ga_a64_svc(out, a7) in
    let a9 = ga_a64_movz(out, a8, 8, 94) in
    let a10 = ga_a64_movz(out, a9, 0, 99) in
    ga_a64_svc(out, a10)
  ) in
  let f1 = ga_a64_movz(out, w_end, 8, 94) in
  let f2 = ga_a64_movz(out, f1, 0, 53) in
  let f3 = ga_a64_svc(out, f2) in
  let vj = ga_a64_cbnz(out, j1, w_end - j1) + ga_a64_cbnz(out, j2, w_end - j2) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194624) + ga_put_msg_ok(out, 272) in
  let vcp = iterate(ga_copy_s, plen, out, src) in
  total + ((vz + ve + f3 + vj + vfp + vcp) & 0);

effect(mmap) fn ga_copy_bpf528_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 528 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

effect(mmap) fn ga_copy_path_dst_s(dst:int, i:int, pbuf:int) -> int =
  let vw = ga_sb(dst, 272 + i, ga_ub(pbuf, i)) in dst + (vw & 0);

effect(mmap) fn ga_load_argv_path_s(pbuf:int, i:int, idx:int) -> int =
  let ch = cli_argv_byte(idx, i) & 255 in
  let vw = ga_sb(pbuf, i, ch) in pbuf + (vw & 0);

effect(mmap) fn ga_path_len_s(acc:int, i:int, pbuf:int) -> int =
  (acc < 256) ? acc : ((ga_ub(pbuf, i) == 0) ? i : acc);

effect(mmap) fn ga_path_bad_s(bad:int, i:int, pbuf:int) -> int =
  let ch = ga_ub(pbuf, i) in
  (ch == 0) ? bad : (
    let ctrl = (ch < 32) ? 1 : 0 in
    let prev = (i == 0) ? 47 : ga_ub(pbuf, i - 1) in
    let c1 = ga_ub(pbuf, i + 1) in
    let c2 = ga_ub(pbuf, i + 2) in
    let dotdot = (ch == 46 && c1 == 46 && prev == 47 && (c2 == 0 || c2 == 47)) ? 1 : 0 in
    (bad | ctrl | dotdot)
  );

effect(mmap) fn ga_path_valid(pbuf:int, plen:int) -> int =
  (plen < 1 || plen > 255) ? 0 :
  (ga_ub(pbuf, plen - 1) == 47) ? 0 :
  (iterate(ga_path_bad_s, plen, 0, pbuf) == 0) ? 1 : 0;

effect(mmap) fn ga_u16(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8);

effect(mmap, fs_ro) fn ga_verify_target_elf(pbuf:int, arch:int) -> int =
  let fd = sys_openat(-100, pbuf, 655360, 0) in
  (fd < 0) ? 0 : (
    let hdr = sys_mmap_rw(64) in
    let n = sys_read(fd, hdr, 64) in
    let vc = sys_close(fd) in
    let want_mach = (arch == 0) ? 62 : 183 in
    let et = ga_u16(hdr, 16) in
    (n >= 20 && ((vc & 0) == 0) &&
     ga_ub(hdr, 0) == 127 && ga_ub(hdr, 1) == 69 && ga_ub(hdr, 2) == 76 && ga_ub(hdr, 3) == 70 &&
     ga_ub(hdr, 4) == 2 && ga_ub(hdr, 5) == 1 &&
     (et == 2 || et == 3) && ga_u16(hdr, 18) == want_mach) ? 1 : 0
  );

effect(mmap) fn ga_emit_exec_x86(out:int, src:int, plen:int, pbuf:int, path_len:int) -> int =
  let total = 528 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_sb(out, 0, 127) + ga_sb(out, 1, 69) + ga_sb(out, 2, 76) + ga_sb(out, 3, 70) +
           ga_sb(out, 4, 2) + ga_sb(out, 5, 1) + ga_sb(out, 6, 1) +
           ga_p16(out, 16, 2) + ga_p16(out, 18, 62) + ga_p32(out, 20, 1) +
           ga_p64(out, 24, 4194424) + ga_p64(out, 32, 64) +
           ga_p16(out, 52, 64) + ga_p16(out, 54, 56) + ga_p16(out, 56, 1) +
           ga_p32(out, 64, 1) + ga_p32(out, 68, 5) + ga_p64(out, 72, 0) +
           ga_p64(out, 80, 4194304) + ga_p64(out, 88, 4194304) +
           ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 112, 4096) in
  let o1 = ga_b_imm(out, 120, 184, 157) in
  let o2 = ga_b_imm(out, o1, 191, 38) in
  let o3 = ga_b_imm(out, o2, 190, 1) in
  let vx1 = ga_sb(out, o3, 49) + ga_sb(out, o3+1, 210) + ga_sb(out, o3+2, 69) + ga_sb(out, o3+3, 49) +
            ga_sb(out, o3+4, 210) + ga_sb(out, o3+5, 69) + ga_sb(out, o3+6, 49) + ga_sb(out, o3+7, 192) +
            ga_sb(out, o3+8, 15) + ga_sb(out, o3+9, 5) +
            ga_sb(out, o3+10, 72) + ga_sb(out, o3+11, 133) + ga_sb(out, o3+12, 192) +
            ga_sb(out, o3+13, 117) in
  let j1_pos = o3 + 14 in
  let o4 = ga_b_imm(out, o3 + 15, 184, 317) in
  let o5 = ga_b_imm(out, o4, 191, 1) in
  let vx2 = ga_sb(out, o5, 49) + ga_sb(out, o5+1, 246) in
  let o6 = ga_b_imm(out, o5 + 2, 186, 4194560) in
  let vx3 = ga_sb(out, o6, 15) + ga_sb(out, o6+1, 5) +
            ga_sb(out, o6+2, 72) + ga_sb(out, o6+3, 133) + ga_sb(out, o6+4, 192) +
            ga_sb(out, o6+5, 117) in
  let j2_pos = o6 + 6 in
  let e1 = ga_b_imm(out, o6 + 7, 184, 59) in
  let e2 = ga_b_imm(out, e1, 191, 4194576) in
  let vx4 = ga_sb(out, e2, 49) + ga_sb(out, e2+1, 246) + ga_sb(out, e2+2, 49) + ga_sb(out, e2+3, 210) +
            ga_sb(out, e2+4, 15) + ga_sb(out, e2+5, 5) in
  let e3 = ga_b_imm(out, e2 + 6, 191, 54) in
  let e4 = ga_b_imm(out, e3, 184, 231) in
  let vx5 = ga_sb(out, e4, 15) + ga_sb(out, e4+1, 5) in
  let f0 = e4 + 2 in
  let f1 = ga_b_imm(out, f0, 191, 53) in
  let f2 = ga_b_imm(out, f1, 184, 231) in
  let vfl = ga_sb(out, f2, 15) + ga_sb(out, f2+1, 5) +
            ga_sb(out, j1_pos, f0 - (j1_pos + 1)) +
            ga_sb(out, j2_pos, f0 - (j2_pos + 1)) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194832) in
  let vpp = iterate(ga_copy_path_dst_s, path_len, out, pbuf) in
  let vcp = iterate(ga_copy_bpf528_s, plen, out, src) in
  total + ((vz + ve + vx1 + vx2 + vx3 + vx4 + vx5 + vfl + vfp + vpp + vcp) & 0);

effect(mmap) fn ga_emit_exec_a64(out:int, src:int, plen:int, pbuf:int, path_len:int) -> int =
  let total = 528 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_sb(out, 0, 127) + ga_sb(out, 1, 69) + ga_sb(out, 2, 76) + ga_sb(out, 3, 70) +
           ga_sb(out, 4, 2) + ga_sb(out, 5, 1) + ga_sb(out, 6, 1) +
           ga_p16(out, 16, 2) + ga_p16(out, 18, 183) + ga_p32(out, 20, 1) +
           ga_p64(out, 24, 4194424) + ga_p64(out, 32, 64) +
           ga_p16(out, 52, 64) + ga_p16(out, 54, 56) + ga_p16(out, 56, 1) +
           ga_p32(out, 64, 1) + ga_p32(out, 68, 5) + ga_p64(out, 72, 0) +
           ga_p64(out, 80, 4194304) + ga_p64(out, 88, 4194304) +
           ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 112, 4096) in
  let o1 = ga_a64_movz(out, 120, 8, 167) in
  let o2 = ga_a64_movz(out, o1, 0, 38) in
  let o3 = ga_a64_movz(out, o2, 1, 1) in
  let o4 = ga_a64_movz(out, o3, 2, 0) in
  let o5 = ga_a64_movz(out, o4, 3, 0) in
  let o6 = ga_a64_movz(out, o5, 4, 0) in
  let j1 = ga_a64_svc(out, o6) in
  let s1 = ga_a64_movz(out, j1 + 4, 8, 277) in
  let s2 = ga_a64_movz(out, s1, 0, 1) in
  let s3 = ga_a64_movz(out, s2, 1, 0) in
  let s4 = ga_a64_movz(out, s3, 2, 256) in
  let s5 = ga_a64_movk(out, s4, 2, 64) in
  let j2 = ga_a64_svc(out, s5) in
  let e1 = ga_a64_movz(out, j2 + 4, 8, 221) in
  let e2 = ga_a64_movz(out, e1, 0, 272) in
  let e3 = ga_a64_movk(out, e2, 0, 64) in
  let e4 = ga_a64_movz(out, e3, 1, 0) in
  let e5 = ga_a64_movz(out, e4, 2, 0) in
  let e6 = ga_a64_svc(out, e5) in
  let e7 = ga_a64_movz(out, e6, 8, 94) in
  let e8 = ga_a64_movz(out, e7, 0, 54) in
  let f0 = ga_a64_svc(out, e8) in
  let f1 = ga_a64_movz(out, f0, 8, 94) in
  let f2 = ga_a64_movz(out, f1, 0, 53) in
  let f3 = ga_a64_svc(out, f2) in
  let vj = ga_a64_cbnz(out, j1, f0 - j1) + ga_a64_cbnz(out, j2, f0 - j2) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194832) in
  let vpp = iterate(ga_copy_path_dst_s, path_len, out, pbuf) in
  let vcp = iterate(ga_copy_bpf528_s, plen, out, src) in
  total + ((vz + ve + f3 + vj + vfp + vpp + vcp) & 0);

effect(mmap) fn ga_copy_bpf_at_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 560 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

effect(mmap) fn ga_copy_sha32_s(dst:int, i:int, sha:int) -> int =
  let vw = ga_sb(dst, 528 + i, ga_ub(sha, i)) in dst + (vw & 0);

fn ga_u32(x:int) -> int = x & 4294967295;
fn ga_rotr32(x:int, n:int) -> int =
  let v = x & 4294967295 in ((v >> n) | (v << (32 - n))) & 4294967295;
fn ga_ch(x:int, y:int, z:int) -> int = ((x & y) ^ ((x ^ 4294967295) & z)) & 4294967295;
fn ga_maj(x:int, y:int, z:int) -> int = ((x & y) ^ (x & z) ^ (y & z)) & 4294967295;
fn ga_bs0(x:int) -> int = ga_rotr32(x, 2) ^ ga_rotr32(x, 13) ^ ga_rotr32(x, 22);
fn ga_bs1(x:int) -> int = ga_rotr32(x, 6) ^ ga_rotr32(x, 11) ^ ga_rotr32(x, 25);
fn ga_ss0(x:int) -> int = ga_rotr32(x, 7) ^ ga_rotr32(x, 18) ^ ((x & 4294967295) >> 3);
fn ga_ss1(x:int) -> int = ga_rotr32(x, 17) ^ ga_rotr32(x, 19) ^ ((x & 4294967295) >> 10);

fn ga_k32_lo(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:
  i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:
  i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:
  i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:
  i==16?3835390401:i==17?4022224774:i==18?264347078:i==19?604807628:
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:
  i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:
  i==28?3336571891:i==29?3584528711:i==30?113926993:338241895;

fn ga_k32_hi(i:int) -> int =
  i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:
  i==36?1695183700:i==37?1986661051:i==38?2177026350:i==39?2456956037:
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:
  i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:
  i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:
  i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:
  i==56?1955562222:i==57?2024104815:i==58?2227730452:i==59?2361852424:
  i==60?2428436474:i==61?2756734187:i==62?3204031479:3329325298;

fn ga_k32(i:int) -> int = i < 32 ? ga_k32_lo(i) : ga_k32_hi(i);

effect(mmap) fn ga_g32be(b:int, o:int) -> int =
  (ga_ub(b, o) << 24) | (ga_ub(b, o+1) << 16) | (ga_ub(b, o+2) << 8) | ga_ub(b, o+3);
effect(mmap) fn ga_p32be(b:int, o:int, v:int) -> int =
  let vm = ga_sb(b, o, (v >> 24) & 255) + ga_sb(b, o+1, (v >> 16) & 255) +
           ga_sb(b, o+2, (v >> 8) & 255) + ga_sb(b, o+3, v & 255) in o + 4 + (vm & 0);

effect(mmap) fn ga_bswap32(x:int) -> int =
  ((x & 255) << 24) | (((x >> 8) & 255) << 16) | (((x >> 16) & 255) << 8) | ((x >> 24) & 255);

effect(mmap) fn ga_init_kbuf_s(kbuf:int, i:int, u:int) -> int =
  let vw = buf_set_u64(kbuf, i << 3, ga_k32(i)) in kbuf + ((vw + u) & 0);

effect(mmap) fn ga_init_kbuf() -> int =
  let kbuf = sys_mmap_rw(512) in
  let vi = iterate(ga_init_kbuf_s, 64, kbuf, 0) in
  kbuf + (vi & 0);

effect(mmap) fn ga_sha_load_fast_s(w:int, i:int, blk:int) -> int =
  let q = buf_u64(blk, i << 3) in
  let v0 = ga_bswap32(q & 4294967295) in
  let v1 = ga_bswap32((q >> 32) & 4294967295) in
  let vw = buf_set_u64(w, i << 4, v0) + buf_set_u64(w, (i << 4) + 8, v1) in
  w + (vw & 0);

effect(mmap) fn ga_sha_exp_4x_s(w:int, i:int, u:int) -> int =
  let o0 = (16 + (i << 2)) << 3 in
  let x0a = buf_u64(w, o0 - 120) in
  let s0a = (((x0a >> 7) | (x0a << 25)) ^ ((x0a >> 18) | (x0a << 14)) ^ (x0a >> 3)) & 4294967295 in
  let x0b = buf_u64(w, o0 - 16) in
  let s1a = (((x0b >> 17) | (x0b << 15)) ^ ((x0b >> 19) | (x0b << 13)) ^ (x0b >> 10)) & 4294967295 in
  let w0 = (buf_u64(w, o0 - 128) + s0a + buf_u64(w, o0 - 56) + s1a) & 4294967295 in
  let v0 = buf_set_u64(w, o0, w0) in
  let o1 = o0 + 8 in
  let x1a = buf_u64(w, o1 - 120) in
  let s0b = (((x1a >> 7) | (x1a << 25)) ^ ((x1a >> 18) | (x1a << 14)) ^ (x1a >> 3)) & 4294967295 in
  let x1b = buf_u64(w, o1 - 16) in
  let s1b = (((x1b >> 17) | (x1b << 15)) ^ ((x1b >> 19) | (x1b << 13)) ^ (x1b >> 10)) & 4294967295 in
  let w1 = (buf_u64(w, o1 - 128) + s0b + buf_u64(w, o1 - 56) + s1b) & 4294967295 in
  let v1 = buf_set_u64(w, o1, w1) in
  let o2 = o0 + 16 in
  let x2a = buf_u64(w, o2 - 120) in
  let s0c = (((x2a >> 7) | (x2a << 25)) ^ ((x2a >> 18) | (x2a << 14)) ^ (x2a >> 3)) & 4294967295 in
  let x2b = buf_u64(w, o2 - 16) in
  let s1c = (((x2b >> 17) | (x2b << 15)) ^ ((x2b >> 19) | (x2b << 13)) ^ (x2b >> 10)) & 4294967295 in
  let w2 = (buf_u64(w, o2 - 128) + s0c + buf_u64(w, o2 - 56) + s1c) & 4294967295 in
  let v2 = buf_set_u64(w, o2, w2) in
  let o3 = o0 + 24 in
  let x3a = buf_u64(w, o3 - 120) in
  let s0d = (((x3a >> 7) | (x3a << 25)) ^ ((x3a >> 18) | (x3a << 14)) ^ (x3a >> 3)) & 4294967295 in
  let x3b = buf_u64(w, o3 - 16) in
  let s1d = (((x3b >> 17) | (x3b << 15)) ^ ((x3b >> 19) | (x3b << 13)) ^ (x3b >> 10)) & 4294967295 in
  let w3 = (buf_u64(w, o3 - 128) + s0d + buf_u64(w, o3 - 56) + s1d) & 4294967295 in
  let v3 = buf_set_u64(w, o3, w3) in
  w + ((v0 + v1 + v2 + v3 + u) & 0);

effect(mmap) fn ga_sha_rnd_8x_s(ctx:int, i:int, wk:int) -> int =
  let w = buf_u64(wk, 0) in
  let k = buf_u64(wk, 8) in
  let o = i << 6 in
  let a0 = buf_u64(ctx, 64) in let b0 = buf_u64(ctx, 72) in
  let c0 = buf_u64(ctx, 80) in let d0 = buf_u64(ctx, 88) in
  let e0 = buf_u64(ctx, 96) in let f0 = buf_u64(ctx, 104) in
  let g0 = buf_u64(ctx, 112) in let h0 = buf_u64(ctx, 120) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) + buf_u64(k, o) + buf_u64(w, o)) & 4294967295 in
  let t2_0 = ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0))) & 4294967295 in
  let a1 = (t1_0 + t2_0) & 4294967295 in let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + ((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) + buf_u64(k, o + 8) + buf_u64(w, o + 8)) & 4294967295 in
  let t2_1 = ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & a0) ^ (a1 & b0) ^ (a0 & b0))) & 4294967295 in
  let a2 = (t1_1 + t2_1) & 4294967295 in let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + ((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) + buf_u64(k, o + 16) + buf_u64(w, o + 16)) & 4294967295 in
  let t2_2 = ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295 in
  let a3 = (t1_2 + t2_2) & 4294967295 in let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + ((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) + buf_u64(k, o + 24) + buf_u64(w, o + 24)) & 4294967295 in
  let t2_3 = ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295 in
  let a4 = (t1_3 + t2_3) & 4294967295 in let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + ((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) + buf_u64(k, o + 32) + buf_u64(w, o + 32)) & 4294967295 in
  let t2_4 = ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295 in
  let a5 = (t1_4 + t2_4) & 4294967295 in let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + ((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) + buf_u64(k, o + 40) + buf_u64(w, o + 40)) & 4294967295 in
  let t2_5 = ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295 in
  let a6 = (t1_5 + t2_5) & 4294967295 in let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + ((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) + buf_u64(k, o + 48) + buf_u64(w, o + 48)) & 4294967295 in
  let t2_6 = ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295 in
  let a7 = (t1_6 + t2_6) & 4294967295 in let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + ((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) + buf_u64(k, o + 56) + buf_u64(w, o + 56)) & 4294967295 in
  let t2_7 = ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & a6) ^ (a7 & a5) ^ (a6 & a5))) & 4294967295 in
  let a8 = (t1_7 + t2_7) & 4294967295 in let e8 = (a4 + t1_7) & 4294967295 in
  let vw = buf_set_u64(ctx, 64, a8) + buf_set_u64(ctx, 72, a7) + buf_set_u64(ctx, 80, a6) +
           buf_set_u64(ctx, 88, a5) + buf_set_u64(ctx, 96, e8) + buf_set_u64(ctx, 104, e7) +
           buf_set_u64(ctx, 112, e6) + buf_set_u64(ctx, 120, e5) in
  ctx + (vw & 0);

effect(mmap) fn ga_sha_compress_fast(ctx:int, wk:int, blk:int) -> int =
  let w = buf_u64(wk, 0) in
  let q0 = buf_u64(blk, 0) in let q1 = buf_u64(blk, 8) in
  let q2 = buf_u64(blk, 16) in let q3 = buf_u64(blk, 24) in
  let q4 = buf_u64(blk, 32) in let q5 = buf_u64(blk, 40) in
  let q6 = buf_u64(blk, 48) in let q7 = buf_u64(blk, 56) in
  let v1 = buf_set_u64(w, 0, ga_bswap32(q0 & 4294967295)) + buf_set_u64(w, 8, ga_bswap32((q0 >> 32) & 4294967295)) +
           buf_set_u64(w, 16, ga_bswap32(q1 & 4294967295)) + buf_set_u64(w, 24, ga_bswap32((q1 >> 32) & 4294967295)) +
           buf_set_u64(w, 32, ga_bswap32(q2 & 4294967295)) + buf_set_u64(w, 40, ga_bswap32((q2 >> 32) & 4294967295)) +
           buf_set_u64(w, 48, ga_bswap32(q3 & 4294967295)) + buf_set_u64(w, 56, ga_bswap32((q3 >> 32) & 4294967295)) +
           buf_set_u64(w, 64, ga_bswap32(q4 & 4294967295)) + buf_set_u64(w, 72, ga_bswap32((q4 >> 32) & 4294967295)) +
           buf_set_u64(w, 80, ga_bswap32(q5 & 4294967295)) + buf_set_u64(w, 88, ga_bswap32((q5 >> 32) & 4294967295)) +
           buf_set_u64(w, 96, ga_bswap32(q6 & 4294967295)) + buf_set_u64(w, 104, ga_bswap32((q6 >> 32) & 4294967295)) +
           buf_set_u64(w, 112, ga_bswap32(q7 & 4294967295)) + buf_set_u64(w, 120, ga_bswap32((q7 >> 32) & 4294967295)) in
  let v2 = iterate(ga_sha_exp_4x_s, 12, w + (v1 & 0), 0) in
  let vc = buf_set_u64(ctx, 64, buf_u64(ctx, 0)) + buf_set_u64(ctx, 72, buf_u64(ctx, 8)) +
           buf_set_u64(ctx, 80, buf_u64(ctx, 16)) + buf_set_u64(ctx, 88, buf_u64(ctx, 24)) +
           buf_set_u64(ctx, 96, buf_u64(ctx, 32)) + buf_set_u64(ctx, 104, buf_u64(ctx, 40)) +
           buf_set_u64(ctx, 112, buf_u64(ctx, 48)) + buf_set_u64(ctx, 120, buf_u64(ctx, 56)) in
  let v4 = iterate(ga_sha_rnd_8x_s, 8, ctx + ((v2 + vc) & 0), wk) in
  let va = buf_set_u64(ctx, 0, ga_u32(buf_u64(ctx, 0) + buf_u64(ctx, 64))) +
           buf_set_u64(ctx, 8, ga_u32(buf_u64(ctx, 8) + buf_u64(ctx, 72))) +
           buf_set_u64(ctx, 16, ga_u32(buf_u64(ctx, 16) + buf_u64(ctx, 80))) +
           buf_set_u64(ctx, 24, ga_u32(buf_u64(ctx, 24) + buf_u64(ctx, 88))) +
           buf_set_u64(ctx, 32, ga_u32(buf_u64(ctx, 32) + buf_u64(ctx, 96))) +
           buf_set_u64(ctx, 40, ga_u32(buf_u64(ctx, 40) + buf_u64(ctx, 104))) +
           buf_set_u64(ctx, 48, ga_u32(buf_u64(ctx, 48) + buf_u64(ctx, 112))) +
           buf_set_u64(ctx, 56, ga_u32(buf_u64(ctx, 56) + buf_u64(ctx, 120))) in
  0 + ((v1 + v2 + vc + v4 + va) & 0);

effect(mmap) fn ga_sha_blk_fast_s(ctx:int, i:int, wk:int) -> int =
  ga_sha_compress_fast(ctx, wk, buf_u64(ctx, 128) + (i << 6)) + ctx;

effect(mmap) fn ga_sha_out_be_s(out32:int, i:int, ctx:int) -> int =
  let vw = ga_p32be(out32, i << 2, buf_u64(ctx, i << 3)) in out32 + (vw & 0);

effect(mmap) fn ga_sha256_init_h(ctx:int) -> int =
  buf_set_u64(ctx, 0, 1779033703) + buf_set_u64(ctx, 8, 3144134277) +
  buf_set_u64(ctx, 16, 1013904242) + buf_set_u64(ctx, 24, 2773480762) +
  buf_set_u64(ctx, 32, 1359893119) + buf_set_u64(ctx, 40, 2600822924) +
  buf_set_u64(ctx, 48, 528734635) + buf_set_u64(ctx, 56, 1541459225);

effect(mmap) fn ga_memcopy_u64_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let vw = buf_set_u64(dst, o, buf_u64(src, o)) in dst + (vw & 0);

effect(mmap) fn ga_memcopy_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, i, ga_ub(src, i)) in dst + (vw & 0);

effect(mmap) fn ga_memcopy(dst:int, src:int, n:int) -> int =
  let nq = n >> 3 in
  let vq = (nq > 0) ? (iterate(ga_memcopy_u64_s, nq, dst, src) & 0) : 0 in
  let pos = nq << 3 in
  let rem = n - pos in
  let vr = (rem > 0) ? (iterate(ga_memcopy_s, rem, dst + pos, src + pos) & 0) : 0 in
  0 + ((vq + vr) & 0);

effect(mmap) fn ga_sha256_buf(data:int, len:int, out32:int) -> int =
  let ctx = sys_mmap_rw(160) in
  let w = sys_mmap_rw(512) in
  let k = ga_init_kbuf() in
  let wk = sys_mmap_rw(16) in
  let blk = sys_mmap_rw(64) in
  let vi = ga_sha256_init_h(ctx) + buf_set_u64(wk, 0, w) + buf_set_u64(wk, 8, k) + buf_set_u64(ctx, 128, data) in
  let nblk = len >> 6 in
  let vb = (nblk > 0) ? (iterate(ga_sha_blk_fast_s, nblk, ctx, wk) & 0) : 0 in
  let rem = len - (nblk << 6) in
  let vz1 = ga_zero(blk, 64) in
  let vt1 = (rem > 0) ? ga_memcopy(blk, data + (nblk << 6), rem) : 0 in
  let vt2 = ga_sb(blk, rem, 128) in
  let vov = (rem >= 56) ? (ga_sha_compress_fast(ctx, wk, blk) + ga_zero(blk, 64)) : 0 in
  let bits = len << 3 in
  let vl = ga_p32be(blk, 56, (bits >> 32) & 4294967295) + ga_p32be(blk, 60, bits & 4294967295) in
  let vf = ga_sha_compress_fast(ctx, wk, blk) in
  let vc = iterate(ga_sha_out_be_s, 8, out32, ctx) in
  0 + ((vi + vb + vz1 + vt1 + vt2 + vov + vl + vf + vc) & 0);

effect(mmap) fn ga_copy_sha_out_s(out32:int, i:int, ctx:int) -> int =
  let vw = ga_sb(out32, i, ga_ub(ctx, i)) in out32 + (vw & 0);

fn ga_hex_val(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) :
  (ch >= 97 && ch <= 102) ? (ch - 87) : -1;

effect(mmap) fn ga_parse_hex64_s(ok:int, i:int, out32:int) -> int =
  let hi = ga_hex_val(cli_argv_byte(3, i * 2) & 255) in
  let lo = ga_hex_val(cli_argv_byte(3, i * 2 + 1) & 255) in
  (hi < 0 || lo < 0) ? 0 : (
    let vw = ga_sb(out32, i, (hi << 4) | lo) in ok + (vw & 0)
  );

effect(mmap) fn ga_parse_hex64(out32:int) -> int =
  ((cli_argv_byte(3, 64) & 255) != 0) ? 0 :
  (iterate(ga_parse_hex64_s, 32, 1, out32) == 1) ? 1 : 0;

effect(mmap) fn ga_eq32_s(ok:int, i:int, ctx:int) -> int =
  let a = ga_ub(ga_g32(ctx, 0) | (ga_g32(ctx, 4) << 32), i) in
  let b = ga_ub(ga_g32(ctx, 8) | (ga_g32(ctx, 12) << 32), i) in
  (a == b) ? ok : 0;

effect(mmap) fn ga_eq32(a:int, b:int) -> int =
  let p = sys_mmap_rw(16) in
  let vp = ga_p64(p, 0, a) + ga_p64(p, 8, b) in
  (iterate(ga_eq32_s, 32, 1, p) == 1 && (vp & 0) == 0) ? 1 : 0;

effect(mmap) fn ga_sha_feed_chunk(ctx:int, wk:int, blk:int, cbuf:int, n:int, ehdr:int) -> int =
  let egot = buf_u64(ctx, 152) in
  let etake = (egot < 20) ? (((20 - egot) < n) ? (20 - egot) : n) : 0 in
  let ve = (etake > 0) ? ga_memcopy(ehdr + egot, cbuf, etake) : 0 in
  let veg = buf_set_u64(ctx, 152, egot + etake) in
  let tot = buf_u64(ctx, 136) + n in
  let vt = buf_set_u64(ctx, 136, tot) in
  let verr = (tot > 67108864) ? buf_set_u64(ctx, 160, 1) : 0 in
  let rem = buf_u64(ctx, 144) in
  let need = 64 - rem in
  let take = (rem > 0) ? ((n < need) ? n : need) : 0 in
  let vc1 = (take > 0) ? ga_memcopy(blk + rem, cbuf, take) : 0 in
  let rem2 = rem + take in
  let vf1 = (rem2 == 64) ? ga_sha_compress_fast(ctx, wk, blk) : 0 in
  let rem3 = (rem2 == 64) ? 0 : rem2 in
  let pos = take in
  let left = n - take in
  let nblk = left >> 6 in
  let vp = (nblk > 0) ? buf_set_u64(ctx, 128, cbuf + pos) : 0 in
  let vb = (nblk > 0) ? (iterate(ga_sha_blk_fast_s, nblk, ctx, wk) & 0) : 0 in
  let pos2 = pos + (nblk << 6) in
  let left2 = left - (nblk << 6) in
  let vc2 = (left2 > 0) ? ga_memcopy(blk + rem3, cbuf + pos2, left2) : 0 in
  let vr = buf_set_u64(ctx, 144, rem3 + left2) in
  0 + ((ve + veg + vt + verr + vc1 + vf1 + vp + vb + vc2 + vr) & 0);

effect(mmap, fs_ro) fn ga_stream_read_s(done_flag:int, i:int, st:int) -> int =
  (done_flag != 0) ? done_flag : (
    let fd = buf_u64(st, 0) in
    let ctx = buf_u64(st, 8) in
    let wk = buf_u64(st, 16) in
    let blk = buf_u64(st, 24) in
    let cbuf = buf_u64(st, 32) in
    let ehdr = buf_u64(st, 40) in
    let n = sys_read(fd, cbuf, 65536) in
    (n == 0) ? (let ve = buf_set_u64(ctx, 168, 1) in 1 + ((ve + i) & 0)) :
    (n < 0) ? (let ve = buf_set_u64(ctx, 160, 1) in 1 + ((ve + i) & 0)) :
    (
      let vf = ga_sha_feed_chunk(ctx, wk, blk, cbuf, n, ehdr) in
      (buf_u64(ctx, 160) != 0) ? 1 : (0 + ((vf + i) & 0))
    )
  );

effect(mmap, fs_ro) fn ga_verify_target_sha(pbuf:int, arch:int, exp32:int) -> int =
  let fd = sys_openat(-100, pbuf, 655360, 0) in
  (fd < 0) ? 0 : (
    let ctx = sys_mmap_rw(184) in
    let w = sys_mmap_rw(512) in
    let k = ga_init_kbuf() in
    let wk = sys_mmap_rw(16) in
    let blk = sys_mmap_rw(64) in
    let cbuf = sys_mmap_rw(65536) in
    let ehdr = sys_mmap_rw(32) in
    let st = sys_mmap_rw(48) in
    let vz = ga_zero(ctx, 184) + ga_zero(blk, 64) + ga_zero(ehdr, 32) in
    let vi = ga_sha256_init_h(ctx) + buf_set_u64(wk, 0, w) + buf_set_u64(wk, 8, k) in
    let vs = buf_set_u64(st, 0, fd) + buf_set_u64(st, 8, ctx) + buf_set_u64(st, 16, wk) +
             buf_set_u64(st, 24, blk) + buf_set_u64(st, 32, cbuf) + buf_set_u64(st, 40, ehdr) in
    let vd = iterate(ga_stream_read_s, 1025, 0, st + ((vz + vi + vs) & 0)) in
    let vc = sys_close(fd) in
    let eof = buf_u64(ctx, 168) in
    let err = buf_u64(ctx, 160) in
    let tot = buf_u64(ctx, 136) in
    let want_mach = (arch == 0) ? 62 : 183 in
    let et = ga_u16(ehdr, 16) in
    let elf_ok = (eof == 1 && err == 0 && tot >= 20 && tot <= 67108864 &&
                  ((vz + vi + vs + vd + vc) & 0) == 0 &&
                  ga_ub(ehdr, 0) == 127 && ga_ub(ehdr, 1) == 69 && ga_ub(ehdr, 2) == 76 && ga_ub(ehdr, 3) == 70 &&
                  ga_ub(ehdr, 4) == 2 && ga_ub(ehdr, 5) == 1 &&
                  (et == 2 || et == 3) && ga_u16(ehdr, 18) == want_mach) ? 1 : 0 in
    (elf_ok == 0) ? 0 : (
      let rem = buf_u64(ctx, 144) in
      let vt2 = ga_sb(blk, rem, 128) in
      let vz_tail = (rem < 63) ? ga_zero(blk + rem + 1, 63 - rem) : 0 in
      let vov = (rem >= 56) ? (ga_sha_compress_fast(ctx, wk, blk) + ga_zero(blk, 64)) : 0 in
      let bits = tot << 3 in
      let vl = ga_p32be(blk, 56, (bits >> 32) & 4294967295) + ga_p32be(blk, 60, bits & 4294967295) in
      let vf = ga_sha_compress_fast(ctx, wk, blk) in
      let got32 = sys_mmap_rw(32) in
      let vout = iterate(ga_sha_out_be_s, 8, got32, ctx) in
      (ga_eq32(got32, exp32) == 1 && ((vt2 + vz_tail + vov + vl + vf + vout) & 0) == 0) ? 1 : 0
    )
  );

effect(mmap) fn ga_bpf_ins(b:int, o:int, code:int, jt:int, jf:int, k:int) -> int =
  let v0 = ga_p16(b, o, code) in
  let v1 = ga_sb(b, o + 2, jt) + ga_sb(b, o + 3, jf) in
  let v2 = ga_p32(b, o + 4, k) in
  o + 8 + ((v0 + v1 + v2) & 0);

effect(mmap) fn ga_copy_bpf_at144_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 144 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

effect(mmap) fn ga_prepend_nested_guard(dst:int, src:int, plen:int, arch:int) -> int =
  let earch = (arch == 0) ? 3221225534 : 3221225655 in
  let nr_prctl = (arch == 0) ? 157 : 167 in
  let nr_seccomp = (arch == 0) ? 317 : 277 in
  let o1 = ga_bpf_ins(dst, 64, 32, 0, 0, 4) in
  let o2 = ga_bpf_ins(dst, o1, 21, 0, 8, earch) in
  let o3 = ga_bpf_ins(dst, o2, 32, 0, 0, 0) in
  let o4 = ga_bpf_ins(dst, o3, 21, 0, 2, nr_prctl) in
  let o5 = ga_bpf_ins(dst, o4, 32, 0, 0, 16) in
  let o6 = ga_bpf_ins(dst, o5, 21, 3, 4, 38) in
  let o7 = ga_bpf_ins(dst, o6, 21, 0, 3, nr_seccomp) in
  let o8 = ga_bpf_ins(dst, o7, 32, 0, 0, 16) in
  let o9 = ga_bpf_ins(dst, o8, 21, 0, 1, 1) in
  let o10 = ga_bpf_ins(dst, o9, 6, 0, 0, 2147418112) in
  let vc = iterate(ga_copy_bpf_at144_s, plen, dst + (o10 & 0), src) in
  plen + 80 + (vc & 0);

effect(mmap) fn ga_emit_exec_x86_sha(out:int, src:int, plen:int, pbuf:int, path_len:int, sha32:int) -> int =
  let total = 560 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_emit_exec_x86(out, src, plen, pbuf, path_len) in
  let vhd = ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 264, 4194864) in
  let vs = iterate(ga_copy_sha32_s, 32, out, sha32) in
  let vc = iterate(ga_copy_bpf_at_s, plen, out, src) in
  total + ((vz + ve + vhd + vs + vc) & 0);

effect(mmap) fn ga_emit_exec_a64_sha(out:int, src:int, plen:int, pbuf:int, path_len:int, sha32:int) -> int =
  let total = 560 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_emit_exec_a64(out, src, plen, pbuf, path_len) in
  let vhd = ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 264, 4194864) in
  let vs = iterate(ga_copy_sha32_s, 32, out, sha32) in
  let vc = iterate(ga_copy_bpf_at_s, plen, out, src) in
  total + ((vz + ve + vhd + vs + vc) & 0);

effect(mmap) fn ga_selftest() -> int =
  let b = sys_mmap_rw(128) in
  let vz = ga_zero(b, 128) in
  let vh = ga_sb(b, 0, 71) + ga_sb(b, 1, 83) + ga_sb(b, 2, 66) + ga_sb(b, 3, 70) +
           ga_p32(b, 4, 65537) + ga_p32(b, 8, 1) + ga_p32(b, 12, 16) + ga_p32(b, 16, 2) in
  let ok_pos = ga_validate_gsbf(b, 80) in
  let bad_eof = ga_validate_gsbf(b, 81) in
  let va = ga_p32(b, 8, 2) in
  let bad_arch = ga_validate_gsbf(b, 80) in
  let va0 = ga_p32(b, 8, 0) in
  let ok_x86 = ga_validate_gsbf(b, 80) in
  let vt = ga_sb(b, 0, 88) in
  let bad_mag = ga_validate_gsbf(b, 80) in
  let p = sys_mmap_rw(32) in
  let vp0 = ga_zero(p, 32) in
  let vp1 = ga_sb(p, 0, 47) + ga_sb(p, 1, 97) + ga_sb(p, 2, 47) + ga_sb(p, 3, 98) in
  let p_ok = ga_path_valid(p, 4) in
  let p_empty = ga_path_valid(p, 0) in
  let p_slash = ga_path_valid(p, 3) in
  let vp2 = ga_sb(p, 1, 46) + ga_sb(p, 2, 46) + ga_sb(p, 3, 47) + ga_sb(p, 4, 120) in
  let p_dotdot = ga_path_valid(p, 5) in
  let h32 = sys_mmap_rw(32) in
  let vsha = ga_sha256_buf(p, 0, h32) in
  let sha_ok = (ga_ub(h32, 0) == 227 && ga_ub(h32, 1) == 176 && ga_ub(h32, 2) == 196 && ga_ub(h32, 3) == 66 &&
                ga_ub(h32, 28) == 120 && ga_ub(h32, 29) == 82 && ga_ub(h32, 30) == 184 && ga_ub(h32, 31) == 85) ? 1 : 0 in
  (ok_pos == 16 && ok_x86 == 16 && bad_eof == 0 && bad_arch == 0 && bad_mag == 0 &&
   p_ok == 1 && p_empty == 0 && p_slash == 0 && p_dotdot == 0 && sha_ok == 1 &&
   ((vz + vh + va + va0 + vt + vp0 + vp1 + vp2 + vsha) & 0) == 0) ? 1 : 0;

fn ga_parse_mode() -> int =
  cli_argc() < 2 ? 0 : (cli_argv_byte(1, 0) - 48);

fn ga_parse_num_s(acc:int, i:int, idx:int) -> int =
  let ch = cli_argv_byte(idx, i) & 255 in
  (ch >= 48 && ch <= 57) ? (acc * 10 + (ch - 48)) : acc;

fn ga_parse_target() -> int =
  cli_argc() < 3 ? 0 : iterate(ga_parse_num_s, 6, 0, 2);

effect(mmap, fs_ro, write, exit_group) fn main(argc_dummy:int) -> int =
  let mode = ga_parse_mode() + (argc_dummy - argc_dummy) in
  let target_nr = ga_parse_target() in
  (mode == 0) ? (
    let st = ga_selftest() in
    (st == 1) ? (
      let b = sys_mmap_rw(32) in
      let n = ga_put_str_adapter_ok(b) in
      let vw = sys_write(1, b, n) in 0 + (vw & 0)
    ) : 52
  ) : (
    let src = sys_mmap_rw(8192) in
    let got = ga_read_all(src, 8192, 0) in
    let plen = ga_validate_gsbf(src, got) in
    (plen == 0) ? 52 : (
      (mode == 3) ? (
        let b = sys_mmap_rw(32) in
        let n = ga_put_str_valid_ok(b) in
        let vw = sys_write(1, b, n) in 0 + (vw & 0)
      ) : (
        (mode == 1 || mode == 2) ? (
          let arch = ga_g32(src, 8) in
          (arch != 0 && arch != 1) ? 52 : (
            let out = sys_mmap_rw(8512) in
            let sz = (arch == 0) ? ga_emit_elf(out, src, plen, mode, target_nr) : ga_emit_a64_elf(out, src, plen, mode, target_nr) in
            let vw = sys_write(1, out, sz) in 0 + (vw & 0)
          )
        ) : (
          (mode == 4 && cli_argc() >= 3) ? (
            let arch = ga_g32(src, 8) in
            let pbuf = sys_mmap_rw(256) in
            let vpz = ga_zero(pbuf, 256) in
            let vpl = iterate(ga_load_argv_path_s, 255, pbuf, 2) in
            let path_len = iterate(ga_path_len_s, 256, 256, pbuf) in
            (ga_path_valid(pbuf, path_len) == 0 || ((vpz + vpl) & 0) != 0) ? 52 : (
              (ga_verify_target_elf(pbuf, arch) == 0) ? 52 : (
                let out = sys_mmap_rw(8720) in
                let sz = (arch == 0) ? ga_emit_exec_x86(out, src, plen, pbuf, path_len) : ga_emit_exec_a64(out, src, plen, pbuf, path_len) in
                let vw = sys_write(1, out, sz) in 0 + (vw & 0)
              )
            )
          ) : (
            (mode == 5 && cli_argc() >= 4 && cli_argc() <= 5) ? (
              let nested = (cli_argc() == 5) ? (((cli_argv_byte(4, 0) & 255) == 49 && (cli_argv_byte(4, 1) & 255) == 0) ? 1 : -1) : 0 in
              (nested < 0) ? 52 : (
                let arch = ga_g32(src, 8) in
                let pbuf = sys_mmap_rw(256) in
                let vpz = ga_zero(pbuf, 256) in
                let vpl = iterate(ga_load_argv_path_s, 255, pbuf, 2) in
                let path_len = iterate(ga_path_len_s, 256, 256, pbuf) in
                let exp32 = sys_mmap_rw(32) in
                (ga_path_valid(pbuf, path_len) == 0 || ga_parse_hex64(exp32) == 0 || ((vpz + vpl) & 0) != 0) ? 52 : (
                  (ga_verify_target_sha(pbuf, arch, exp32) == 0) ? 52 : (
                    let nsrc = (nested == 1) ? sys_mmap_rw(8272) : src in
                    let nplen = (nested == 1) ? ga_prepend_nested_guard(nsrc, src, plen, arch) : plen in
                    let out = sys_mmap_rw(8832) in
                    let sz = (arch == 0) ? ga_emit_exec_x86_sha(out, nsrc, nplen, pbuf, path_len, exp32)
                                         : ga_emit_exec_a64_sha(out, nsrc, nplen, pbuf, path_len, exp32) in
                    let vw = sys_write(1, out, sz) in 0 + (vw & 0)
                  )
                )
              )
            ) : 52
          )
        )
      )
    )
  );
