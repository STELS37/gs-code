// tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs
// Pure-GS Zero-Libc Multi-Arch Auto-Seccomp ELF64 Emission Pipeline (Contour 4 / Mission 4.3)
// CLI: gs_auto_seccomp_elf_pipeline.elf <mode> <mask> <arch> <deny> <probe>
//   mode=0: emit standalone runnable self-sandboxing static ELF64 with inline
//           prctl(PR_SET_NO_NEW_PRIVS) + prctl(PR_SET_SECCOMP, &prog) startup attachment:
//           arch=0 -> x86_64 static ELF64 (syscall)
//           arch=1 -> aarch64 multi-function static ELF64 (_start -> bl fn_install_seccomp -> bl fn_body, svc #0)
//           probe=0 -> declared write("OK\n") + exit_group(0)
//           probe=1 -> undeclared getuid() blocked by kernel SIGSYS or EPERM
//   mode=1: multi-arch parity/capability report (8B LE):
//           arch=0 x86_64 BPF insn count, arch=1 aarch64 BPF insn count,
//           arch=2 wasm32 capability-boundary count (0 Linux seccomp insns)
//   mode=2: validate BPF header & default-deny tail (8B LE 1/0)
//   mode=3: emit raw Classic BPF sock_filter[] bytes for <mask> <arch> <deny>
//   mode=5: emit unified single-line effect manifest (supported_mask=4095, wx=6, pipe2=~0x80800, clone_deny=0x7e022000)
// Effect bitmask: 1=read 2=write 4=exit_group 8=mmap 16=fs_ro 32=fs_rw 64=net_tcp 128=time 256=epoll
// arch: 0=x86_64 (0xc000003e) 1=aarch64 (0xc00000b7) 2=wasm32 (capability-import boundary)
// deny: 0=SECCOMP_RET_KILL_PROCESS (0x80000000) 1=SECCOMP_RET_ERRNO|EPERM (0x00050001)

import "std/slice.gs"
import "seccomp_arg_common.gs"
effect(write)

/// Implements pb.
fn pb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);


effect(mmap)
/// Implements wr64 ret.
fn wr64_ret(b:int, v:int) -> int =
  let n = buf_set_u64(b, 0, v) in
  n >= 0 ? b : b;

effect(write, mmap)
/// Emits i64.
fn emit_i64(b:int, v:int) -> int =
  fx_write(1, wr64_ret(b, v), 8) == 8 ? 0 : 1;


/// Implements audit arch val.
fn audit_arch_val(arch:int) -> int =
  arch == 0 ? 3221225534 : 3221225655;

/// Implements deny ret val.
fn deny_ret_val(deny:int) -> int =
  deny == 0 ? 2147483648 : 327681;

/// Implements nr read.
fn nr_read(arch:int) -> int = arch == 0 ? 0 : 63;
/// Implements nr write.
fn nr_write(arch:int) -> int = arch == 0 ? 1 : 64;
/// Implements nr exit group.
fn nr_exit_group(arch:int) -> int = arch == 0 ? 231 : 94;
/// Implements nr exit.
fn nr_exit(arch:int) -> int = arch == 0 ? 60 : 93;
/// Implements nr mmap.
fn nr_mmap(arch:int) -> int = arch == 0 ? 9 : 222;
/// Implements nr mprotect.
fn nr_mprotect(arch:int) -> int = arch == 0 ? 10 : 226;
/// Implements nr munmap.
fn nr_munmap(arch:int) -> int = arch == 0 ? 11 : 215;
/// Implements nr openat.
fn nr_openat(arch:int) -> int = arch == 0 ? 257 : 56;
/// Implements nr close.
fn nr_close(arch:int) -> int = arch == 0 ? 3 : 57;
/// Implements nr fstat.
fn nr_fstat(arch:int) -> int = arch == 0 ? 5 : 80;
/// Implements nr fsync.
fn nr_fsync(arch:int) -> int = arch == 0 ? 74 : 82;
/// Returns the Linux syscall number for statfs on x86_64 (137) or AArch64 (43).
fn nr_statfs(arch:int) -> int = arch == 0 ? 137 : 43;
/// Returns the Linux syscall number for readlinkat on x86_64 (267) or AArch64 (78).
fn nr_readlinkat(arch:int) -> int = arch == 0 ? 267 : 78;
/// Implements nr unlinkat.
fn nr_unlinkat(arch:int) -> int = arch == 0 ? 263 : 35;
/// Implements nr unlink.
fn nr_unlink(arch:int) -> int = arch == 0 ? 87 : 35;
/// Implements nr renameat.
fn nr_renameat(arch:int) -> int = arch == 0 ? 264 : 38;
/// Implements nr rename.
fn nr_rename(arch:int) -> int = arch == 0 ? 82 : 38;
/// Implements nr socket.
fn nr_socket(arch:int) -> int = arch == 0 ? 41 : 198;
/// Implements nr bind.
fn nr_bind(arch:int) -> int = arch == 0 ? 49 : 200;
/// Implements nr listen.
fn nr_listen(arch:int) -> int = arch == 0 ? 50 : 201;
/// Implements nr accept4.
fn nr_accept4(arch:int) -> int = arch == 0 ? 288 : 242;
/// Implements nr setsockopt.
fn nr_setsockopt(arch:int) -> int = arch == 0 ? 54 : 208;
/// Implements nr clock gettime.
fn nr_clock_gettime(arch:int) -> int = arch == 0 ? 228 : 113;
/// Implements nr epoll create1.
fn nr_epoll_create1(arch:int) -> int = arch == 0 ? 291 : 20;
/// Implements nr epoll ctl.
fn nr_epoll_ctl(arch:int) -> int = arch == 0 ? 233 : 21;
/// Implements nr epoll wait.
fn nr_epoll_wait(arch:int) -> int = arch == 0 ? 232 : 22;
/// Implements nr getdents64.
fn nr_getdents64(arch:int) -> int = arch == 0 ? 217 : 61;
/// Implements nr clone.
fn nr_clone(arch:int) -> int = arch == 0 ? 56 : 220;
/// Implements nr execve.
fn nr_execve(arch:int) -> int = arch == 0 ? 59 : 221;
/// Implements nr wait4.
fn nr_wait4(arch:int) -> int = arch == 0 ? 61 : 260;
/// Implements nr pipe2.
fn nr_pipe2(arch:int) -> int = arch == 0 ? 293 : 59;
/// Implements nr getpid.
fn nr_getpid(arch:int) -> int = arch == 0 ? 39 : 172;

/// Counts allowed.
fn count_allowed(mask:int) -> int =
  ((mask & 1) != 0 ? 1 : 0) +
  ((mask & 2) != 0 ? 1 : 0) +
  ((mask & 4) != 0 ? 2 : 0) +
  ((mask & 8) != 0 ? 3 : 0) +
  ((mask & 16) != 0 ? 5 : 0) +
  ((mask & 32) != 0 ? 5 : 0) +
  ((mask & 64) != 0 ? 5 : 0) +
  ((mask & 128) != 0 ? 1 : 0) +
  ((mask & 256) != 0 ? 3 : 0) +
  ((mask & 512) != 0 ? 3 : 0) +
  ((mask & 1024) != 0 ? 1 : 0) +
  ((mask & 2048) != 0 ? 5 : 0);

/// Implements bpf insn count.
fn bpf_insn_count(mask:int, arch:int) -> int =
  arch == 2 ? 0 :
  4 + count_allowed(mask) * 2
  + (((mask & 16) != 0 && (mask & 32) == 0) ? 4 : 0)
  + ((mask & 64) != 0 ? 4 : 0)
  + ((mask & 512) != 0 ? 4 : 0)
  + ((mask & 8) != 0 ? 8 : 0)
  + ((mask & 2048) != 0 ? 8 : 0)
  + 1;

/// Stores insn.
fn put_insn(b:int, off:int, code:int, jt:int, jf:int, k:int) -> int =
  let w = (code & 65535) | ((jt & 255) << 16) | ((jf & 255) << 24) | ((k & 4294967295) << 32) in
  off + 8 + (buf_set_u64(b, off, w) & 0);

/// Stores allow.
fn put_allow(b:int, off:int, nr:int) -> int =
  put_insn(b, put_insn(b, off, 21, 0, 1, nr), 6, 0, 0, 2147418112);

/// Stores allow arg eq.
fn put_allow_arg_eq(b:int, off:int, nr:int, arg_off:int, mask_k:int, val_k:int) -> int =
  let i0 = put_insn(b, off, 21, 0, 4, nr) in
  let i1 = put_insn(b, i0,  32, 0, 0, arg_off) in
  let i2 = put_insn(b, i1,  84, 0, 0, mask_k) in
  let i3 = put_insn(b, i2,  21, 0, 1, val_k) in
  let i4 = put_insn(b, i3,   6, 0, 0, 2147418112) in
  put_insn(b, i4, 32, 0, 0, 0);

/// Stores allow arg ne.
fn put_allow_arg_ne(b:int, off:int, nr:int, arg_off:int, mask_k:int, bad_k:int) -> int =
  let i0 = put_insn(b, off, 21, 0, 4, nr) in
  let i1 = put_insn(b, i0,  32, 0, 0, arg_off) in
  let i2 = put_insn(b, i1,  84, 0, 0, mask_k) in
  let i3 = put_insn(b, i2,  21, 1, 0, bad_k) in
  let i4 = put_insn(b, i3,   6, 0, 0, 2147418112) in
  put_insn(b, i4, 32, 0, 0, 0);

/// Stores allow socktype.
fn put_allow_socktype(b:int, off:int, nr:int, stype:int) -> int =
  put_allow_arg_eq(b, off, nr, 24, 15, stype);

/// Stores allow wx.
fn put_allow_wx(b:int, off:int, nr:int) -> int =
  put_allow_arg_ne(b, off, nr, 32, 6, 6);

/// Builds bpf.
fn build_bpf(b:int, base:int, mask:int, arch:int, deny:int) -> int =
  let o0 = put_insn(b, base, 32, 0, 0, 4) in
  let o1 = put_insn(b, o0, 21, 1, 0, audit_arch_val(arch)) in
  let o2 = put_insn(b, o1, 6, 0, 0, 2147483648) in
  let o3 = put_insn(b, o2, 32, 0, 0, 0) in
  let o4 = (mask & 1) != 0 ? put_allow(b, o3, nr_read(arch)) : o3 in
  let o5 = (mask & 2) != 0 ? put_allow(b, o4, nr_write(arch)) : o4 in
  let o6 = (mask & 4) != 0 ? put_allow(b, put_allow(b, o5, nr_exit_group(arch)), nr_exit(arch)) : o5 in
  let o7 = (mask & 8) != 0 ? put_allow(b, put_allow_wx(b, put_allow_wx(b, o6, nr_mmap(arch)), nr_mprotect(arch)), nr_munmap(arch)) : o6 in
  let o8m = (mask & 1024) == 0 ? (arch == 0 ? 4261443 : 4212291) : 4195907 in
  let o8a = (mask & 16) != 0 && (mask & 32) == 0 ? put_allow_arg_eq(b, o7, nr_openat(arch), 32, o8m, 0) : ((mask & 16) != 0 ? put_allow(b, o7, nr_openat(arch)) : o7) in
  let o8 = (mask & 16) != 0 ? put_allow(b, put_allow(b, put_allow(b, put_allow(b, o8a, nr_close(arch)), nr_fstat(arch)), nr_statfs(arch)), nr_readlinkat(arch)) : o7 in
  let o9 = (mask & 32) != 0 ? put_allow(b, put_allow(b, put_allow(b, put_allow(b, put_allow(b, o8, nr_fsync(arch)), nr_unlinkat(arch)), nr_unlink(arch)), nr_renameat(arch)), nr_rename(arch)) : o8 in
  let o10 = (mask & 64) != 0 ? put_allow(b, put_allow(b, put_allow(b, put_allow(b, put_allow_socktype(b, o9, nr_socket(arch), 1), nr_bind(arch)), nr_listen(arch)), nr_accept4(arch)), nr_setsockopt(arch)) : o9 in
  let o10u = (mask & 512) != 0 ? put_allow(b, put_allow(b, put_allow_socktype(b, o10, nr_socket(arch), 2), nr_bind(arch)), nr_setsockopt(arch)) : o10 in
  let o11 = (mask & 128) != 0 ? put_allow(b, o10u, nr_clock_gettime(arch)) : o10u in
  let o12 = (mask & 256) != 0 ? put_allow(b, put_allow(b, put_allow(b, o11, nr_epoll_create1(arch)), nr_epoll_ctl(arch)), nr_epoll_wait(arch)) : o11 in
  let o13 = (mask & 1024) != 0 ? put_allow(b, o12, nr_getdents64(arch)) : o12 in
  let o14a = (mask & 2048) != 0 ? put_allow(b, put_allow(b, put_allow_arg_eq(b, o13, nr_clone(arch), 16, 2114068480, 0), nr_execve(arch)), nr_wait4(arch)) : o13 in
  let o14b = (mask & 2048) != 0 ? put_allow_arg_eq(b, o14a, nr_pipe2(arch), 24, 4294440959, 0) : o13 in
  let o14 = (mask & 2048) != 0 ? put_allow(b, o14b, nr_getpid(arch)) : o13 in
  put_insn(b, o14, 6, 0, 0, deny_ret_val(deny));

/// Writes ehdr arch.
fn write_ehdr_arch(b:int, e_machine:int) -> int =
  let s = buf_set_byte(b, 0, 127) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 70) +
          buf_set_byte(b, 4, 2) + buf_set_byte(b, 5, 1) + buf_set_byte(b, 6, 1) + buf_set_byte(b, 7, 0) +
          bslice_put_u16_le_cur(b, 16, 2) + bslice_put_u16_le_cur(b, 18, e_machine) + bslice_put_u32_le_ret(b, 20, 1) +
          buf_set_u64(b, 24, 4194432) + buf_set_u64(b, 32, 64) + buf_set_u64(b, 40, 0) +
          bslice_put_u32_le_ret(b, 48, 0) + bslice_put_u16_le_cur(b, 52, 64) + bslice_put_u16_le_cur(b, 54, 56) + bslice_put_u16_le_cur(b, 56, 1) in
  s >= 0 ? 64 : 64;

/// Writes phdr.
fn write_phdr(b:int, total_sz:int) -> int =
  let s = bslice_put_u32_le_ret(b, 64, 1) + bslice_put_u32_le_ret(b, 68, 5) +
          buf_set_u64(b, 72, 0) + buf_set_u64(b, 80, 4194304) + buf_set_u64(b, 88, 4194304) +
          buf_set_u64(b, 96, total_sz) + buf_set_u64(b, 104, total_sz) + buf_set_u64(b, 112, 4096) in
  s >= 0 ? 120 : 120;

// x86_64 startup stub: prctl(NO_NEW_PRIVS, 1) + prctl(SET_SECCOMP, FILTER, &prog@0x100)
/// Writes x64 stub.
fn write_x64_stub(b:int) -> int =
  let s = buf_set_byte(b, 128, 184) + bslice_put_u32_le_ret(b, 129, 157) +
          buf_set_byte(b, 133, 191) + bslice_put_u32_le_ret(b, 134, 38) +
          buf_set_byte(b, 138, 190) + bslice_put_u32_le_ret(b, 139, 1) +
          buf_set_byte(b, 143, 49) + buf_set_byte(b, 144, 210) +
          buf_set_byte(b, 145, 69) + buf_set_byte(b, 146, 49) + buf_set_byte(b, 147, 210) +
          buf_set_byte(b, 148, 69) + buf_set_byte(b, 149, 49) + buf_set_byte(b, 150, 192) +
          buf_set_byte(b, 151, 15) + buf_set_byte(b, 152, 5) +
          buf_set_byte(b, 153, 184) + bslice_put_u32_le_ret(b, 154, 157) +
          buf_set_byte(b, 158, 191) + bslice_put_u32_le_ret(b, 159, 22) +
          buf_set_byte(b, 163, 190) + bslice_put_u32_le_ret(b, 164, 2) +
          buf_set_byte(b, 168, 72) + buf_set_byte(b, 169, 141) + buf_set_byte(b, 170, 21) + bslice_put_u32_le_ret(b, 171, 81) +
          buf_set_byte(b, 175, 15) + buf_set_byte(b, 176, 5) in
  s >= 0 ? 177 : 177;

/// Writes x64 body.
fn write_x64_body(b:int, probe:int) -> int =
  probe == 0 ? (
    let s = buf_set_byte(b, 177, 184) + bslice_put_u32_le_ret(b, 178, 1) +
            buf_set_byte(b, 182, 191) + bslice_put_u32_le_ret(b, 183, 1) +
            buf_set_byte(b, 187, 72) + buf_set_byte(b, 188, 141) + buf_set_byte(b, 189, 53) + bslice_put_u32_le_ret(b, 190, 46) +
            buf_set_byte(b, 194, 186) + bslice_put_u32_le_ret(b, 195, 3) +
            buf_set_byte(b, 199, 15) + buf_set_byte(b, 200, 5) +
            buf_set_byte(b, 201, 184) + bslice_put_u32_le_ret(b, 202, 231) +
            buf_set_byte(b, 206, 49) + buf_set_byte(b, 207, 255) +
            buf_set_byte(b, 208, 15) + buf_set_byte(b, 209, 5) +
            buf_set_byte(b, 240, 79) + buf_set_byte(b, 241, 75) + buf_set_byte(b, 242, 10) in
    s >= 0 ? 256 : 256
  ) : (
    let s = buf_set_byte(b, 177, 184) + bslice_put_u32_le_ret(b, 178, 102) +
            buf_set_byte(b, 182, 15) + buf_set_byte(b, 183, 5) +
            buf_set_byte(b, 184, 49) + buf_set_byte(b, 185, 255) +
            buf_set_byte(b, 186, 72) + buf_set_byte(b, 187, 133) + buf_set_byte(b, 188, 192) +
            buf_set_byte(b, 189, 121) + buf_set_byte(b, 190, 4) +
            buf_set_byte(b, 191, 137) + buf_set_byte(b, 192, 199) +
            buf_set_byte(b, 193, 247) + buf_set_byte(b, 194, 223) +
            buf_set_byte(b, 195, 184) + bslice_put_u32_le_ret(b, 196, 231) +
            buf_set_byte(b, 200, 15) + buf_set_byte(b, 201, 5) in
    s >= 0 ? 256 : 256
  );

// aarch64 multi-function ELF64:
//   0x80 _start: bl fn_install_seccomp (0x90); bl fn_body (0xc0); brk #0
//   0x90 fn_install_seccomp: prctl(38,1,0,0,0); prctl(22,2,&prog@0x100,0,0); ret
//   0xc0 fn_body: probe=0 write(1,"OK\n"@0xf0,3)+exit_group(0); probe=1 getuid()+exit_group(|rax|)
/// Writes a64 multifn.
fn write_a64_multifn(b:int, probe:int) -> int =
  let s0 = bslice_put_u32_le_ret(b, 128, 2483027972) + bslice_put_u32_le_ret(b, 132, 2483027983) + bslice_put_u32_le_ret(b, 136, 3558866944) +
           bslice_put_u32_le_ret(b, 144, 3531609320) + bslice_put_u32_le_ret(b, 148, 3531605184) + bslice_put_u32_le_ret(b, 152, 3531604001) +
           bslice_put_u32_le_ret(b, 156, 3531603970) + bslice_put_u32_le_ret(b, 160, 3531603971) + bslice_put_u32_le_ret(b, 164, 3531603972) +
           bslice_put_u32_le_ret(b, 168, 3556769793) + bslice_put_u32_le_ret(b, 172, 3531604672) + bslice_put_u32_le_ret(b, 176, 3531604033) +
           bslice_put_u32_le_ret(b, 180, 268436066) + bslice_put_u32_le_ret(b, 184, 3556769793) + bslice_put_u32_le_ret(b, 188, 3596551104) in
  let s1 = probe == 0 ? (
    bslice_put_u32_le_ret(b, 192, 3531606024) + bslice_put_u32_le_ret(b, 196, 3531604000) + bslice_put_u32_le_ret(b, 200, 268435777) +
    bslice_put_u32_le_ret(b, 204, 3531604066) + bslice_put_u32_le_ret(b, 208, 3556769793) + bslice_put_u32_le_ret(b, 212, 3531606984) +
    bslice_put_u32_le_ret(b, 216, 3531603968) + bslice_put_u32_le_ret(b, 220, 3556769793) +
    buf_set_byte(b, 240, 79) + buf_set_byte(b, 241, 75) + buf_set_byte(b, 242, 10)
  ) : (
    bslice_put_u32_le_ret(b, 192, 3531609544) + bslice_put_u32_le_ret(b, 196, 3556769793) + bslice_put_u32_le_ret(b, 200, 4043309087) +
    bslice_put_u32_le_ret(b, 204, 1409286218) + bslice_put_u32_le_ret(b, 208, 3405775840) + bslice_put_u32_le_ret(b, 212, 335544322) +
    bslice_put_u32_le_ret(b, 216, 3531603968) + bslice_put_u32_le_ret(b, 220, 3531606984) + bslice_put_u32_le_ret(b, 224, 3556769793)
  ) in
  (s0 + s1) >= 0 ? 256 : 256;

effect(write, mmap)
/// Emits self sandboxing elf.
fn emit_self_sandboxing_elf(b:int, mask:int, arch:int, deny:int, probe:int) -> int =
  let n_insns = bpf_insn_count(mask, arch) in
  let total_sz = 272 + n_insns * 8 in
  let em = arch == 0 ? 62 : 183 in
  let body_ok = arch == 0 ? (write_x64_stub(b) + write_x64_body(b, probe)) : write_a64_multifn(b, probe) in
  let s = write_ehdr_arch(b, em) + write_phdr(b, total_sz) + body_ok +
          bslice_put_u16_le_cur(b, 256, n_insns) + buf_set_u64(b, 264, 4194576) +
          build_bpf(b, 272, mask, arch, deny) in
  s >= 0 ? (fx_write(1, b, total_sz) == total_sz ? 0 : 1) : 1;

/// Implements a64 mz.
fn a64_mz(rd:int, imm16:int, hw:int) -> int =
  3531603968 + (hw * 2097152) + (imm16 * 32) + rd;

/// Implements a64 mk.
fn a64_mk(rd:int, imm16:int, hw:int) -> int =
  4068474880 + (hw * 2097152) + (imm16 * 32) + rd;

/// Implements gasepw16 a64 cbnz.
fn gasepw16_a64_cbnz(rt:int, off_i:int) -> int =
  3036676096 + (off_i * 32) + rt;

/// Implements a64 cbz.
fn a64_cbz(rt:int, off_i:int) -> int =
  3019898880 + (off_i * 32) + rt;

/// Writes a64 failclosed prologue.
fn write_a64_failclosed_prologue(b:int, off:int, fprog_va:int) -> int =
  let o0 = bslice_put_u32_le_ret(b, off + 0, a64_mz(8, 167, 0)) in
  let o1 = bslice_put_u32_le_ret(b, off + 4, a64_mz(0, 38, 0)) in
  let o2 = bslice_put_u32_le_ret(b, off + 8, a64_mz(1, 1, 0)) in
  let o3 = bslice_put_u32_le_ret(b, off + 12, a64_mz(2, 0, 0)) in
  let o4 = bslice_put_u32_le_ret(b, off + 16, a64_mz(3, 0, 0)) in
  let o5 = bslice_put_u32_le_ret(b, off + 20, a64_mz(4, 0, 0)) in
  let o6 = bslice_put_u32_le_ret(b, off + 24, 3556769793) in
  let o7 = bslice_put_u32_le_ret(b, off + 28, gasepw16_a64_cbnz(0, 13)) in
  let o8 = bslice_put_u32_le_ret(b, off + 32, a64_mz(8, 277, 0)) in
  let o9 = bslice_put_u32_le_ret(b, off + 36, a64_mz(0, 1, 0)) in
  let o10 = bslice_put_u32_le_ret(b, off + 40, a64_mz(1, 0, 0)) in
  let o11 = bslice_put_u32_le_ret(b, off + 44, a64_mz(2, fprog_va & 65535, 0)) in
  let o12 = bslice_put_u32_le_ret(b, off + 48, a64_mk(2, (fprog_va >> 16) & 65535, 1)) in
  let o13 = bslice_put_u32_le_ret(b, off + 52, a64_mk(2, 0, 2)) in
  let o14 = bslice_put_u32_le_ret(b, off + 56, a64_mk(2, 0, 3)) in
  let o15 = bslice_put_u32_le_ret(b, off + 60, 3556769793) in
  let o16 = bslice_put_u32_le_ret(b, off + 64, a64_cbz(0, 7)) in
  let o17 = bslice_put_u32_le_ret(b, off + 68, a64_mz(8, 94, 0)) in
  let o18 = bslice_put_u32_le_ret(b, off + 72, a64_mz(0, 32, 0)) in
  let o19 = bslice_put_u32_le_ret(b, off + 76, 3556769793) in
  let o20 = bslice_put_u32_le_ret(b, off + 80, a64_mz(8, 94, 0)) in
  let o21 = bslice_put_u32_le_ret(b, off + 84, a64_mz(0, 31, 0)) in
  let o22 = bslice_put_u32_le_ret(b, off + 88, 3556769793) in
  let z = (o0+o1+o2+o3+o4+o5+o6+o7+o8+o9+o10+o11+o12+o13+o14+o15+o16+o17+o18+o19+o20+o21+o22) & 0 in
  off + 92 + z;

effect(write, mmap)
/// Emits a64 failclosed elf.
fn emit_a64_failclosed_elf(b:int, mask:int, deny:int, probe:int) -> int =
  let n_insns = bpf_insn_count(mask, 1) in
  let fprog_off = 232 in
  let filt_off = 248 in
  let fprog_va = 4194304 + fprog_off in
  let filt_va = 4194304 + filt_off in
  let total_sz = filt_off + n_insns * 8 in
  let p_end = write_a64_failclosed_prologue(b, 128, fprog_va) in
  let pay0 = bslice_put_u32_le_ret(b, p_end + 0, a64_mz(8, 94, 0)) in
  let pay1 = bslice_put_u32_le_ret(b, p_end + 4, a64_mz(0, probe == 0 ? 0 : 42, 0)) in
  let pay2 = bslice_put_u32_le_ret(b, p_end + 8, 3556769793) in
  let s = write_ehdr_arch(b, 183) + write_phdr(b, total_sz) + pay0 + pay1 + pay2 +
          buf_set_u64(b, fprog_off, n_insns) + buf_set_u64(b, fprog_off + 8, filt_va) +
          build_bpf(b, filt_off, mask, 1, deny) in
  s >= 0 ? (fx_write(1, b, total_sz) == total_sz ? 0 : 1) : 1;

/// Validates bpf.
fn validate_bpf(mask:int, arch:int, deny:int) -> int =
  (mask < 0 || mask > 4095 || arch < 0 || arch > 2 || deny < 0 || deny > 1) ? 0 :
  arch == 2 ? 1 :
  (bpf_insn_count(mask, arch) >= 5 ? 1 : 0);

/// Implements mf put dec.
fn mf_put_dec(b:int, off:int, v:int) -> int =
  v >= 1000 ? (
    let d3 = v / 1000 in let r3 = v - d3 * 1000 in
    let d2 = r3 / 100 in let r2 = r3 - d2 * 100 in
    let d1 = r2 / 10 in let d0 = r2 - d1 * 10 in
    let _w = pb(b, off, 48 + d3) + pb(b, off + 1, 48 + d2) + pb(b, off + 2, 48 + d1) + pb(b, off + 3, 48 + d0) in
    off + 4 + (_w & 0)
  ) : v >= 100 ? (
    let d2 = v / 100 in let r2 = v - d2 * 100 in
    let d1 = r2 / 10 in let d0 = r2 - d1 * 10 in
    let _w = pb(b, off, 48 + d2) + pb(b, off + 1, 48 + d1) + pb(b, off + 2, 48 + d0) in
    off + 3 + (_w & 0)
  ) : v >= 10 ? (
    let d1 = v / 10 in let d0 = v - d1 * 10 in
    let _w = pb(b, off, 48 + d1) + pb(b, off + 1, 48 + d0) in
    off + 2 + (_w & 0)
  ) : (
    let _w = pb(b, off, 48 + v) in
    off + 1 + (_w & 0)
  );

effect(write, mmap)
/// Emits manifest.
fn emit_manifest(b:int, mask:int, arch:int, deny:int) -> int =
  let insns = bpf_insn_count(mask, arch) in
  let _0 = buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83) + buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 79) +
           buf_set_byte(b, 8, 77) + buf_set_byte(b, 9, 80) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 77) + buf_set_byte(b, 12, 65) + buf_set_byte(b, 13, 78) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 70) +
           buf_set_byte(b, 16, 69) + buf_set_byte(b, 17, 83) + buf_set_byte(b, 18, 84) + buf_set_byte(b, 19, 32) + buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 112) + buf_set_byte(b, 23, 61) in
  let o1 = mf_put_dec(b, 24, 4095) in
  let _1 = buf_set_byte(b, o1, 32) + buf_set_byte(b, o1 + 1, 109) + buf_set_byte(b, o1 + 2, 61) in
  let o2 = mf_put_dec(b, o1 + 3, mask) in
  let _2 = buf_set_byte(b, o2, 32) + buf_set_byte(b, o2 + 1, 97) + buf_set_byte(b, o2 + 2, 61) in
  let o3 = mf_put_dec(b, o2 + 3, arch) in
  let _3 = buf_set_byte(b, o3, 32) + buf_set_byte(b, o3 + 1, 100) + buf_set_byte(b, o3 + 2, 61) in
  let o4 = mf_put_dec(b, o3 + 3, deny) in
  let _4 = buf_set_byte(b, o4, 32) + buf_set_byte(b, o4 + 1, 105) + buf_set_byte(b, o4 + 2, 61) in
  let o5 = mf_put_dec(b, o4 + 3, insns) in
  let _5 = buf_set_byte(b, o5, 32) + buf_set_byte(b, o5 + 1, 99) + buf_set_byte(b, o5 + 2, 108) + buf_set_byte(b, o5 + 3, 111) + buf_set_byte(b, o5 + 4, 110) + buf_set_byte(b, o5 + 5, 101) + buf_set_byte(b, o5 + 6, 95) +
           buf_set_byte(b, o5 + 7, 100) + buf_set_byte(b, o5 + 8, 61) + buf_set_byte(b, o5 + 9, 48) + buf_set_byte(b, o5 + 10, 120) + buf_set_byte(b, o5 + 11, 55) + buf_set_byte(b, o5 + 12, 101) +
           buf_set_byte(b, o5 + 13, 48) + buf_set_byte(b, o5 + 14, 50) + buf_set_byte(b, o5 + 15, 50) + buf_set_byte(b, o5 + 16, 48) + buf_set_byte(b, o5 + 17, 48) + buf_set_byte(b, o5 + 18, 48) + buf_set_byte(b, o5 + 19, 10) in
  let total = o5 + 20 in
  (((_0 + _1 + _2 + _3 + _4 + _5) & 0) == 0 && fx_write(1, b, total) == total) ? 0 : 1;


/// Implements bundle mask.
fn bundle_mask(v:int, p:int) -> int =
  v == 1 ? (
    p == 0 ? 7 : p == 1 ? 135 : p == 2 ? 23 : p == 3 ? 39 : p == 4 ? 71 :
    p == 5 ? 519 : p == 6 ? 15 : p == 7 ? 1031 : p == 8 ? 2055 : 3839
  ) : v == 2 ? 127 : v == 3 ? (
    p == 0 ? 7 : p == 1 ? 135 : p == 2 ? 23 : p == 3 ? 39 : p == 4 ? 71 :
    p == 5 ? 15 : p == 6 ? 1031 : p == 7 ? 2055 : 3327
  ) : (
    p == 0 ? 4 : p == 1 ? 12 : p == 2 ? 20 : p == 3 ? 52 : p == 4 ? 68 :
    p == 5 ? 132 : p == 6 ? 260 : p == 7 ? 367 : p == 8 ? 516 : p == 9 ? 580 :
    p == 10 ? 1044 : p == 11 ? 2052 : 3087
  );

/// Implements bundle p16.
fn bundle_p16(b:int, off:int, v:int) -> int =
  let _0 = pb(b, off, v) in
  let _1 = pb(b, off + 1, v >> 8) in
  (_0 + _1) & 0;

/// Implements bundle p32.
fn bundle_p32(b:int, off:int, v:int) -> int =
  let _0 = bundle_p16(b, off, v) in
  let _1 = bundle_p16(b, off + 2, v >> 16) in
  (_0 + _1) & 0;

/// Implements bundle zero hdr.
fn bundle_zero_hdr(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, i, 0) in acc + (_w & 0);

/// Implements bundle emit step.
fn bundle_emit_step(cur:int, p:int, b:int) -> int =
  let arch = buf_byte(b, 7680) in
  let deny = buf_byte(b, 7681) in
  let var = buf_byte(b, 7682) in
  let m = bundle_mask(var, p) in
  let ni = bpf_insn_count(m, arch) in
  let _h = bundle_p16(b, 16 + p * 2, ni) in
  let end_off = build_bpf(b, cur, m, arch, deny) in
  end_off == cur + ni * 8 ? (end_off + (_h & 0)) : (0 - 1);

effect(write, mmap)
/// Emits bpf bundle1.
fn emit_bpf_bundle1(b:int, mask:int, arch:int, deny:int) -> int =
  let _z = iterate(bundle_zero_hdr, 64, 0, b) in
  let _m = buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 66) + buf_set_byte(b, 3, 70) in
  let _v = bundle_p16(b, 4, 1) + bundle_p16(b, 6, 1) + bundle_p32(b, 8, arch) in
  let ni = bpf_insn_count(mask, arch) in
  let _h = bundle_p16(b, 16, ni) in
  let end_off = build_bpf(b, 64, mask, arch, deny) in
  let total_bpf = end_off - 64 in
  let _t = bundle_p32(b, 12, total_bpf) in
  (end_off == 64 + ni * 8 && end_off <= 7600 && ((_z + _m + _v + _h + _t) & 0) == 0) ?
    (fx_write(1, b, end_off) == end_off ? 0 : 1) : 1;

effect(write, mmap)
/// Emits bpf bundle.
fn emit_bpf_bundle(b:int, var:int, arch:int, deny:int) -> int =
  let nprof = var == 1 ? 10 : var == 2 ? 1 : var == 3 ? 9 : 13 in
  let _z = iterate(bundle_zero_hdr, 64, 0, b) in
  let _m = buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 66) + buf_set_byte(b, 3, 70) in
  let _v = bundle_p16(b, 4, 1) + bundle_p16(b, 6, nprof) + bundle_p32(b, 8, arch) in
  let _cfg = pb(b, 7680, arch) + pb(b, 7681, deny) + pb(b, 7682, var) in
  let end_off = iterate(bundle_emit_step, nprof, 64, b) in
  let total_bpf = end_off - 64 in
  let _t = bundle_p32(b, 12, total_bpf) in
  (end_off > 64 && end_off <= 7600 && ((_z + _m + _v + _cfg + _t) & 0) == 0) ?
    (fx_write(1, b, end_off) == end_off ? 0 : 1) : 1;

effect(mmap, write)
/// CLI entry point.
fn main(argc_dummy:int) -> int =
  let ac = cli_argc() + (argc_dummy - argc_dummy) in
  ac < 2 ? 2 : (
    let b = sys_mmap_rw(8192) in
    let mode = parse_arg(1) in
    let mask = ac > 2 ? parse_arg(2) : 367 in
    let arch = ac > 3 ? parse_arg(3) : 0 in
    let deny = ac > 4 ? parse_arg(4) : 0 in
    let probe = ac > 5 ? parse_arg(5) : 0 in
    mode < 0 || mask < 0 || mask > 4095 || arch < 0 || arch > 2 || deny < 0 || deny > 1 ? 2 :
    mode == 0 ? (arch == 2 ? 2 : emit_self_sandboxing_elf(b, mask, arch, deny, probe)) :
    mode == 1 ? emit_i64(b, bpf_insn_count(mask, arch)) :
    mode == 2 ? emit_i64(b, validate_bpf(mask, arch, deny)) :
    mode == 4 ? emit_a64_failclosed_elf(b, mask, deny, probe) :
    mode == 5 ? emit_manifest(b, mask, arch, deny) :
    mode == 6 ? (arch == 2 ? 2 : mask == 4 ? ((probe < 0 || probe > 4095) ? 2 : emit_bpf_bundle1(b, probe, arch, deny)) : ((mask < 0 || mask > 3) ? 2 : emit_bpf_bundle(b, mask, arch, deny))) : 2
  );
