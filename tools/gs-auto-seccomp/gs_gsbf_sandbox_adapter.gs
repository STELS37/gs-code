import "std/sha256_fast_stream.gs"
// tools/gs-auto-seccomp/gs_gsbf_sandbox_adapter.gs
// Pure-GS zero-libc GSBF (mode=6 4) sandbox adapter & ELF64 launcher.
// Reads a framed GSBF v1 single-profile bundle (64 B header + cBPF bytes) from stdin:
//   mode=0 (default): self-test header parser (pos + neg) -> GSBF_ADAPTER_OK
//   mode=1: validate GSBF, emit static x86_64 ELF64 sandbox (allow write/exit_group)
//   mode=2 <nr>: validate GSBF, emit static x86_64 ELF64 sandbox calling syscall(nr)
//   mode=3: validate GSBF only (preflight) -> GSBF_VALID_OK
// Fail-closed exit code 52 on empty/truncated/bad magic/bad arch/length mismatch/EOF.

/// Reads an unsigned byte (0..255) from buffer b at offset o.
effect(mmap) fn ga_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a masked byte v into buffer b at offset o.
effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a 16-bit integer v in little-endian byte order to buffer b at offset o.
effect(mmap) fn ga_p16(b:int, o:int, v:int) -> int =
  let v0 = ga_sb(b, o, v & 255) in
  let v1 = ga_sb(b, o + 1, (v >> 8) & 255) in o + 2 + ((v0 + v1) & 0);
/// Writes a 32-bit integer v in little-endian byte order to buffer b at offset o.
effect(mmap) fn ga_p32(b:int, o:int, v:int) -> int =
  let o1 = ga_p16(b, o, v & 65535) in ga_p16(b, o1, (v >> 16) & 65535);
/// Writes a 64-bit integer v in little-endian byte order to buffer b at offset o.
effect(mmap) fn ga_p64(b:int, o:int, v:int) -> int =
  let o1 = ga_p32(b, o, v & 4294967295) in ga_p32(b, o1, (v >> 32) & 4294967295);
/// Reads a 32-bit little-endian integer from buffer b at offset o.
effect(mmap) fn ga_g32(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8) | (ga_ub(b, o + 2) << 16) | (ga_ub(b, o + 3) << 24);
/// Writes a zero byte at index i during ga_zero.
effect(mmap) fn ga_zero_s(b:int, i:int, u:int) -> int = let vw = ga_sb(b, i, 0) in b + ((vw + u) & 0);
/// Zero-fills n bytes in buffer b.
effect(mmap) fn ga_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(ga_zero_s, n, b, 0) & 0);

/// Copies one byte from src to dst at index i.
effect(mmap) fn ga_copy_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 320 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

/// Reads one chunk from stdin into buf during ga_read_all.
effect(mmap, fs_ro) fn ga_read_step(got:int, i:int, buf:int) -> int =
  let rem = 8192 - got in
  (rem <= 0) ? got : (
    let n = sys_read(0, buf + got, rem) in
    (n <= 0) ? got : (got + n + (i & 0))
  );

/// Reads up to cap bytes from stdin into buf, accumulating total bytes read.
effect(mmap, fs_ro) fn ga_read_all(buf:int, cap:int, got:int) -> int =
  iterate(ga_read_step, 16, got, buf) + (cap & 0);

/// Validates the GSBF header, version, and BPF payload length in buf.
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

/// Writes the shared '_OK\n' status suffix bytes into buffer b at offset o.
effect(mmap) fn ga_put_msg_ok(b:int, o:int) -> int =
  let vm = ga_sb(b, o+0, 71) + ga_sb(b, o+1, 83) + ga_sb(b, o+2, 66) + ga_sb(b, o+3, 70) +
           ga_sb(b, o+4, 95) + ga_sb(b, o+5, 83) + ga_sb(b, o+6, 65) + ga_sb(b, o+7, 78) +
           ga_sb(b, o+8, 68) + ga_sb(b, o+9, 66) + ga_sb(b, o+10, 79) + ga_sb(b, o+11, 88) +
           ga_sb(b, o+12, 95) + ga_sb(b, o+13, 65) + ga_sb(b, o+14, 76) + ga_sb(b, o+15, 76) +
           ga_sb(b, o+16, 79) + ga_sb(b, o+17, 87) + ga_sb(b, o+18, 95) + ga_sb(b, o+19, 79) +
           ga_sb(b, o+20, 75) + ga_sb(b, o+21, 10) in o + 22 + (vm & 0);

/// Writes the 'ADAPTER_OK\n' status message into buffer b.
effect(mmap) fn ga_put_str_adapter_ok(b:int) -> int =
  let vm = ga_sb(b, 0, 71) + ga_sb(b, 1, 83) + ga_sb(b, 2, 66) + ga_sb(b, 3, 70) +
           ga_sb(b, 4, 95) + ga_sb(b, 5, 65) + ga_sb(b, 6, 68) + ga_sb(b, 7, 65) +
           ga_sb(b, 8, 80) + ga_sb(b, 9, 84) + ga_sb(b, 10, 69) + ga_sb(b, 11, 82) +
           ga_sb(b, 12, 95) + ga_sb(b, 13, 79) + ga_sb(b, 14, 75) + ga_sb(b, 15, 10) in 16 + (vm & 0);

/// Writes the 'VALID_OK\n' status message into buffer b.
effect(mmap) fn ga_put_str_valid_ok(b:int) -> int =
  let vm = ga_sb(b, 0, 71) + ga_sb(b, 1, 83) + ga_sb(b, 2, 66) + ga_sb(b, 3, 70) +
           ga_sb(b, 4, 95) + ga_sb(b, 5, 86) + ga_sb(b, 6, 65) + ga_sb(b, 7, 76) +
           ga_sb(b, 8, 73) + ga_sb(b, 9, 68) + ga_sb(b, 10, 95) + ga_sb(b, 11, 79) +
           ga_sb(b, 12, 75) + ga_sb(b, 13, 10) in 14 + (vm & 0);

/// Emits an x86-64 opcode byte followed by a 32-bit immediate into b at offset o.
effect(mmap) fn ga_b_imm(b:int, o:int, op:int, imm:int) -> int =
  let vm = ga_sb(b, o, op) in ga_p32(b, o + 1, imm) + (vm & 0);

/// Emits an x86-64 zero-libc ELF64 stub embedding the validated GSBF seccomp filter.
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

/// Encodes an AArch64 MOVZ instruction for register reg and imm16 into b at offset o.
effect(mmap) fn ga_a64_movz(b:int, o:int, reg:int, imm:int) -> int =
  ga_p32(b, o, 3531603968 | ((imm & 65535) << 5) | (reg & 31));

/// Encodes an AArch64 MOVK instruction for register reg and imm16 into b at offset o.
effect(mmap) fn ga_a64_movk(b:int, o:int, reg:int, imm:int) -> int =
  ga_p32(b, o, 4070572032 | ((imm & 65535) << 5) | (reg & 31));

/// Encodes an AArch64 SVC #0 syscall instruction into b at offset o.
effect(mmap) fn ga_a64_svc(b:int, o:int) -> int =
  ga_p32(b, o, 3556769793);

/// Encodes an AArch64 CBNZ branch instruction with rel_bytes offset into b at o.
effect(mmap) fn ga_a64_cbnz(b:int, o:int, rel_bytes:int) -> int =
  ga_p32(b, o, 3036676096 | (((rel_bytes >> 2) & 524287) << 5));

/// Encodes an AArch64 B.HI unsigned-greater branch instruction into b at offset o.
effect(mmap) fn ga_a64_bhi(b:int, o:int, rel_bytes:int) -> int =
  ga_p32(b, o, 1409286152 | (((rel_bytes >> 2) & 524287) << 5));

/// Emits an AArch64 zero-libc ELF64 stub embedding the validated GSBF seccomp filter.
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

/// Copies one BPF bytecode byte from src into dst at offset 528 + i.
effect(mmap) fn ga_copy_bpf528_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 528 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

/// Copies one target executable path byte from pbuf into dst.
effect(mmap) fn ga_copy_path_dst_s(dst:int, i:int, pbuf:int) -> int =
  let vw = ga_sb(dst, 272 + i, ga_ub(pbuf, i)) in dst + (vw & 0);

/// Copies one byte of CLI argv[idx] into path buffer pbuf.
effect(mmap) fn ga_load_argv_path_s(pbuf:int, i:int, idx:int) -> int =
  (i > 0 && ga_ub(pbuf, i - 1) == 0) ? pbuf : (
    let ch = cli_argv_byte(idx, i) & 255 in
    let vw = ga_sb(pbuf, i, ch) in pbuf + (vw & 0)
  );

/// Accumulates path length up to the NUL terminator during path validation.
effect(mmap) fn ga_path_len_s(acc:int, i:int, pbuf:int) -> int =
  (acc < 256) ? acc : ((ga_ub(pbuf, i) == 0) ? i : acc);

/// Checks one byte of pbuf for disallowed path characters.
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

/// Returns 1 if target executable path pbuf (length plen) is valid and safe.
effect(mmap) fn ga_path_valid(pbuf:int, plen:int) -> int =
  (plen < 1 || plen > 255) ? 0 :
  (ga_ub(pbuf, plen - 1) == 47) ? 0 :
  (iterate(ga_path_bad_s, plen, 0, pbuf) == 0) ? 1 : 0;

/// Reads a 16-bit little-endian integer from buffer b at offset o.
effect(mmap) fn ga_u16(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8);

/// Opens target ELF path and verifies its ELF64 header matches arch.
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

/// Emits an x86-64 seccomp-sandboxed execve ELF64 wrapper for the target binary.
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
  let j3_pos = e2 + 9 in
  let vx4 = ga_sb(out, e2, 72) + ga_sb(out, e2+1, 129) + ga_sb(out, e2+2, 60) + ga_sb(out, e2+3, 36) +
            ga_sb(out, e2+4, 0) + ga_sb(out, e2+5, 1) + ga_sb(out, e2+6, 0) + ga_sb(out, e2+7, 0) +
            ga_sb(out, e2+8, 119) +
            ga_sb(out, e2+10, 72) + ga_sb(out, e2+11, 141) + ga_sb(out, e2+12, 116) +
            ga_sb(out, e2+13, 36) + ga_sb(out, e2+14, 8) +
            ga_sb(out, e2+15, 72) + ga_sb(out, e2+16, 137) + ga_sb(out, e2+17, 62) +
            ga_sb(out, e2+18, 49) + ga_sb(out, e2+19, 210) +
            ga_sb(out, e2+20, 15) + ga_sb(out, e2+21, 5) in
  let e3 = ga_b_imm(out, e2 + 22, 191, 54) in
  let e4 = ga_b_imm(out, e3, 184, 231) in
  let vx5 = ga_sb(out, e4, 15) + ga_sb(out, e4+1, 5) in
  let f0 = e4 + 2 in
  let f1 = ga_b_imm(out, f0, 191, 53) in
  let f2 = ga_b_imm(out, f1, 184, 231) in
  let vfl = ga_sb(out, f2, 15) + ga_sb(out, f2+1, 5) +
            ga_sb(out, j1_pos, f0 - (j1_pos + 1)) +
            ga_sb(out, j2_pos, f0 - (j2_pos + 1)) +
            ga_sb(out, j3_pos, f0 - (j3_pos + 1)) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194832) in
  let vpp = iterate(ga_copy_path_dst_s, path_len, out, pbuf) in
  let vcp = iterate(ga_copy_bpf528_s, plen, out, src) in
  total + ((vz + ve + vx1 + vx2 + vx3 + vx4 + vx5 + vfl + vfp + vpp + vcp) & 0);

/// Emits an AArch64 seccomp-sandboxed execve ELF64 wrapper for the target binary.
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
  let e3a = ga_p32(out, e3, 4181722089) in
  let e3b = ga_p32(out, e3a, 4043571519) in
  let j3 = e3b in
  let e3c = ga_p32(out, j3 + 4, 2432705505) in
  let e3d = ga_p32(out, e3c, 4177526816) in
  let e5 = ga_a64_movz(out, e3d, 2, 0) in
  let e6 = ga_a64_svc(out, e5) in
  let e7 = ga_a64_movz(out, e6, 8, 94) in
  let e8 = ga_a64_movz(out, e7, 0, 54) in
  let f0 = ga_a64_svc(out, e8) in
  let f1 = ga_a64_movz(out, f0, 8, 94) in
  let f2 = ga_a64_movz(out, f1, 0, 53) in
  let f3 = ga_a64_svc(out, f2) in
  let vj = ga_a64_cbnz(out, j1, f0 - j1) + ga_a64_cbnz(out, j2, f0 - j2) + ga_a64_bhi(out, j3, f0 - j3) in
  let vfp = ga_p16(out, 256, plen / 8) + ga_p64(out, 264, 4194832) in
  let vpp = iterate(ga_copy_path_dst_s, path_len, out, pbuf) in
  let vcp = iterate(ga_copy_bpf528_s, plen, out, src) in
  total + ((vz + ve + f3 + vj + vfp + vpp + vcp) & 0);

/// Copies one BPF bytecode byte from src into dst at the configured offset.
effect(mmap) fn ga_copy_bpf_at_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 560 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

/// Copies one byte of the 32-byte SHA-256 digest from sha into dst.
effect(mmap) fn ga_copy_sha32_s(dst:int, i:int, sha:int) -> int =
  let vw = ga_sb(dst, 528 + i, ga_ub(sha, i)) in dst + (vw & 0);

// Fast 8x register-unrolled streaming SHA-256 kernel reused from std/sha256_fast_stream.gs
/// Copies one byte of the finalized SHA-256 digest from ctx into out32.
effect(mmap) fn ga_copy_sha_out_s(out32:int, i:int, ctx:int) -> int =
  let vw = ga_sb(out32, i, ga_ub(ctx, i)) in out32 + (vw & 0);

/// Converts an ASCII hex digit byte to its 0..15 value, or -1 if invalid.
fn ga_hex_val(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) :
  (ch >= 97 && ch <= 102) ? (ch - 87) : -1;

/// Parses one byte pair of a 64-character hex SHA-256 digest into out32.
effect(mmap) fn ga_parse_hex64_s(ok:int, i:int, out32:int) -> int =
  (ok == 0) ? 0 : (
    let hi = ga_hex_val(cli_argv_byte(3, i * 2) & 255) in
    (hi < 0) ? 0 : (
      let lo = ga_hex_val(cli_argv_byte(3, i * 2 + 1) & 255) in
      (lo < 0) ? 0 : (
        let vw = ga_sb(out32, i, (hi << 4) | lo) in ok + (vw & 0)
      )
    )
  );

/// Parses a 64-character hex SHA-256 CLI argument into the 32-byte buffer out32.
effect(mmap) fn ga_parse_hex64(out32:int) -> int =
  (iterate(ga_parse_hex64_s, 32, 1, out32) != 1) ? 0 :
  ((cli_argv_byte(3, 64) & 255) == 0) ? 1 : 0;

/// Compares one byte of two 32-byte digests during ga_eq32.
effect(mmap) fn ga_eq32_s(ok:int, i:int, ctx:int) -> int =
  let a = ga_ub(ga_g32(ctx, 0) | (ga_g32(ctx, 4) << 32), i) in
  let b = ga_ub(ga_g32(ctx, 8) | (ga_g32(ctx, 12) << 32), i) in
  (a == b) ? ok : 0;

/// Returns 1 if the 32-byte buffers a and b are identical, otherwise 0.
effect(mmap) fn ga_eq32(a:int, b:int) -> int =
  let p = sys_mmap_rw(16) in
  let vp = ga_p64(p, 0, a) + ga_p64(p, 8, b) in
  (iterate(ga_eq32_s, 32, 1, p) == 1 && (vp & 0) == 0) ? 1 : 0;

/// Feeds a chunk of target ELF bytes into the streaming SHA-256 state.
effect(mmap) fn ga_sha_feed_chunk(ctx:int, wk:int, blk:int, cbuf:int, n:int, ehdr:int) -> int =
  let egot = buf_u64(ctx, 152) in
  let etake = (egot < 20) ? (((20 - egot) < n) ? (20 - egot) : n) : 0 in
  let ve = (etake > 0) ? s256f_memcopy(ehdr + egot, cbuf, etake) : 0 in
  let veg = buf_set_u64(ctx, 152, egot + etake) in
  let tot = buf_u64(ctx, 136) + n in
  let vt = buf_set_u64(ctx, 136, tot) in
  let verr = (tot > 67108864) ? buf_set_u64(ctx, 160, 1) : 0 in
  let rem = buf_u64(ctx, 144) in
  let need = 64 - rem in
  let take = (rem > 0) ? ((n < need) ? n : need) : 0 in
  let vc1 = (take > 0) ? s256f_memcopy(blk + rem, cbuf, take) : 0 in
  let rem2 = rem + take in
  let vf1 = (rem2 == 64) ? s256f_compress(ctx, wk, blk) : 0 in
  let rem3 = (rem2 == 64) ? 0 : rem2 in
  let pos = take in
  let left = n - take in
  let nblk = left >> 6 in
  let vp = (nblk > 0) ? buf_set_u64(ctx, 128, cbuf + pos) : 0 in
  let vb = (nblk > 0) ? (iterate(s256f_blk_fast_s, nblk, ctx, wk) & 0) : 0 in
  let pos2 = pos + (nblk << 6) in
  let left2 = left - (nblk << 6) in
  let vc2 = (left2 > 0) ? s256f_memcopy(blk + rem3, cbuf + pos2, left2) : 0 in
  let vr = buf_set_u64(ctx, 144, rem3 + left2) in
  0 + ((ve + veg + vt + verr + vc1 + vf1 + vp + vb + vc2 + vr) & 0);

/// Reads one chunk from the target ELF fd and updates SHA-256 state.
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

/// Verifies target ELF architecture and streaming SHA-256 digest against exp32.
effect(mmap, fs_ro) fn ga_verify_target_sha(pbuf:int, arch:int, exp32:int) -> int =
  let fd = sys_openat(-100, pbuf, 655360, 0) in
  (fd < 0) ? 0 : (
    let ctx = sys_mmap_rw(184) in
    let w = sys_mmap_rw(512) in
    let k = s256f_init_kbuf() in
    let wk = sys_mmap_rw(16) in
    let blk = sys_mmap_rw(64) in
    let cbuf = sys_mmap_rw(65536) in
    let ehdr = sys_mmap_rw(32) in
    let st = sys_mmap_rw(48) in
    let vz = ga_zero(ctx, 184) + ga_zero(blk, 64) + ga_zero(ehdr, 32) in
    let vi = s256f_init_h(ctx) + buf_set_u64(wk, 0, w) + buf_set_u64(wk, 8, k) in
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
      let vov = (rem >= 56) ? (s256f_compress(ctx, wk, blk) + ga_zero(blk, 64)) : 0 in
      let bits = tot << 3 in
      let vl = std_bin_put_u64_be(blk, 56, bits) in
      let vf = s256f_compress(ctx, wk, blk) in
      let got32 = sys_mmap_rw(32) in
      let vout = buf_set_u64(got32, 0, std_bin_bswap32(buf_u64(ctx, 0)) | (std_bin_bswap32(buf_u64(ctx, 8)) << 32)) +
                 buf_set_u64(got32, 8, std_bin_bswap32(buf_u64(ctx, 16)) | (std_bin_bswap32(buf_u64(ctx, 24)) << 32)) +
                 buf_set_u64(got32, 16, std_bin_bswap32(buf_u64(ctx, 32)) | (std_bin_bswap32(buf_u64(ctx, 40)) << 32)) +
                 buf_set_u64(got32, 24, std_bin_bswap32(buf_u64(ctx, 48)) | (std_bin_bswap32(buf_u64(ctx, 56)) << 32)) in
      (ga_eq32(got32, exp32) == 1 && ((vt2 + vz_tail + vov + vl + vf + vout) & 0) == 0) ? 1 : 0
    )
  );

/// Writes one 8-byte classic BPF sock_filter instruction into b at offset o.
effect(mmap) fn ga_bpf_ins(b:int, o:int, code:int, jt:int, jf:int, k:int) -> int =
  let v0 = ga_p16(b, o, code) in
  let v1 = ga_sb(b, o + 2, jt) + ga_sb(b, o + 3, jf) in
  let v2 = ga_p32(b, o + 4, k) in
  o + 8 + ((v0 + v1 + v2) & 0);

/// Copies one BPF bytecode byte from src into dst at offset 144 + i.
effect(mmap) fn ga_copy_bpf_at144_s(dst:int, i:int, src:int) -> int =
  let vw = ga_sb(dst, 144 + i, ga_ub(src, 64 + i)) in dst + (vw & 0);

/// Prepends a nested seccomp/execve guard filter before the user BPF program.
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

/// Emits an x86-64 execve wrapper enforcing both seccomp BPF and target SHA-256.
effect(mmap) fn ga_emit_exec_x86_sha(out:int, src:int, plen:int, pbuf:int, path_len:int, sha32:int) -> int =
  let total = 560 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_emit_exec_x86(out, src, plen, pbuf, path_len) in
  let vhd = ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 264, 4194864) in
  let vs = iterate(ga_copy_sha32_s, 32, out, sha32) in
  let vc = iterate(ga_copy_bpf_at_s, plen, out, src) in
  total + ((vz + ve + vhd + vs + vc) & 0);

/// Emits an AArch64 execve wrapper enforcing both seccomp BPF and target SHA-256.
effect(mmap) fn ga_emit_exec_a64_sha(out:int, src:int, plen:int, pbuf:int, path_len:int, sha32:int) -> int =
  let total = 560 + plen in
  let vz = ga_zero(out, total) in
  let ve = ga_emit_exec_a64(out, src, plen, pbuf, path_len) in
  let vhd = ga_p64(out, 96, total) + ga_p64(out, 104, total) + ga_p64(out, 264, 4194864) in
  let vs = iterate(ga_copy_sha32_s, 32, out, sha32) in
  let vc = iterate(ga_copy_bpf_at_s, plen, out, src) in
  total + ((vz + ve + vhd + vs + vc) & 0);

/// Runs internal GSBF validation, encoder, and digest self-tests, returning 0 on pass.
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
  let ar = s256f_arena_init(sys_mmap_rw(s256f_arena_bytes())) in
  let vsha = s256f_digest_buf_arena(ar, p, 0, h32) in
  let sha_ok = (ga_ub(h32, 0) == 227 && ga_ub(h32, 1) == 176 && ga_ub(h32, 2) == 196 && ga_ub(h32, 3) == 66 &&
                ga_ub(h32, 28) == 120 && ga_ub(h32, 29) == 82 && ga_ub(h32, 30) == 184 && ga_ub(h32, 31) == 85) ? 1 : 0 in
  (ok_pos == 16 && ok_x86 == 16 && bad_eof == 0 && bad_arch == 0 && bad_mag == 0 &&
   p_ok == 1 && p_empty == 0 && p_slash == 0 && p_dotdot == 0 && sha_ok == 1 &&
   ((vz + vh + va + va0 + vt + vp0 + vp1 + vp2 + vsha) & 0) == 0) ? 1 : 0;

/// Parses the requested adapter mode flag from CLI arguments.
fn ga_parse_mode() -> int =
  cli_argc() < 2 ? 0 : (cli_argv_byte(1, 0) - 48);

/// Parses one ASCII decimal digit into the accumulator state during ga_parse_target.
fn ga_parse_num_s(st:int, i:int, idx:int) -> int =
  (st < 0) ? st : (
    let ch = cli_argv_byte(idx, i) & 255 in
    (ch >= 48 && ch <= 57) ? (st * 10 + (ch - 48)) : (-1 - st)
  );

/// Parses the numeric target syscall argument from CLI flags.
fn ga_parse_target() -> int =
  cli_argc() < 3 ? 0 : (let r = iterate(ga_parse_num_s, 6, 0, 2) in (r < 0) ? (-1 - r) : r);

/// Entry point dispatching selftest, validate, or ELF adapter emission modes.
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
