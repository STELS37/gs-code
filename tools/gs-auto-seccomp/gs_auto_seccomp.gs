// tools/gs-auto-seccomp/gs_auto_seccomp.gs
// Pure-GS Zero-Libc Auto-Seccomp Compiler (Mission 4.3: effect(...) -> Linux Classic BPF)
// CLI: gs_auto_seccomp.elf <mode> <mask> <arch> <deny> <nr>
//   mode=0 count   : prints 8B LE instruction count for (mask)
//   mode=1 validate: prints 8B LE 1 (PASS) or 0 (FAIL) against scbpf invariants
//   mode=2 emit    : writes raw binary struct sock_filter[] (8B/insn LE) to stdout
//   mode=3 allow   : prints 8B LE 1 (ALLOW) or 0 (DENY) for syscall <nr>
//   mode=4 parity  : prints 8B LE 1 if x86_64 & aarch64 emit symmetric rule counts
// arch=0 x86_64 (AUDIT_ARCH_X86_64=0xc000003e), arch=1 aarch64 (AUDIT_ARCH_AARCH64=0xc00000b7)
// deny=0 SECCOMP_RET_KILL_PROCESS (0x80000000), deny=1 SECCOMP_RET_ERRNO|EPERM (0x00050001)

effect(write)
fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) >= 0 ? b : b;



fn parse_arg(idx:int) -> int =
  idx >= cli_argc() ? (0 - 1) : (
    let c0 = cli_argv_byte(idx, 0) in
    c0 < 48 || c0 > 57 ? (0 - 1) : (
      let v0 = c0 - 48 in
      let c1 = cli_argv_byte(idx, 1) in
      c1 == 0 ? v0 : (c1 < 48 || c1 > 57 ? (0 - 1) : (
        let v1 = v0 * 10 + (c1 - 48) in
        let c2 = cli_argv_byte(idx, 2) in
        c2 == 0 ? v1 : (c2 < 48 || c2 > 57 ? (0 - 1) : (
          let v2 = v1 * 10 + (c2 - 48) in
          let c3 = cli_argv_byte(idx, 3) in
          c3 == 0 ? v2 : (c3 < 48 || c3 > 57 ? (0 - 1) : (
            let v3 = v2 * 10 + (c3 - 48) in
            let c4 = cli_argv_byte(idx, 4) in
            c4 == 0 ? v3 : (c4 < 48 || c4 > 57 ? (0 - 1) : v3 * 10 + (c4 - 48))
          ))
        ))
      ))
    )
  );

effect(write)
fn emit_i64(b:int, v:int) -> int =
  fx_write(1, wr64(b, 0, v), 8) == 8 ? 0 : 1;

fn bpf_audit_arch(arch:int) -> int =
  arch == 0 ? 3221225534 : (arch == 1 ? 3221225655 : 0);

fn bpf_deny_action(deny:int) -> int =
  deny == 1 ? 327681 : 2147483648;

fn eff_syscall_count(mask:int) -> int =
  ((mask & 1) != 0 ? 1 : 0) +
  ((mask & 2) != 0 ? 1 : 0) +
  ((mask & 4) != 0 ? 2 : 0) +
  ((mask & 8) != 0 ? 3 : 0) +
  ((mask & 16) != 0 ? 3 : 0) +
  ((mask & 32) != 0 ? 3 : 0) +
  ((mask & 64) != 0 ? 5 : 0) +
  ((mask & 128) != 0 ? 2 : 0) +
  ((mask & 256) != 0 ? 3 : 0);

fn bpf_insn_count(mask:int) -> int =
  4 + (eff_syscall_count(mask) * 2) + 1;

fn bpf_validate(mask:int, arch:int, deny:int) -> int =
  let a = bpf_audit_arch(arch) in
  let n = bpf_insn_count(mask) in
  let d = bpf_deny_action(deny) in
  (mask >= 0 && a != 0 && n >= 5 && n <= 4096 && (d == 2147483648 || d == 327681)) ? 1 : 0;

// Append one struct sock_filter (8B LE) at byte offset `off` in buffer `b`, return off+8
fn put_insn(b:int, off:int, code:int, jt:int, jf:int, k:int) -> int =
  let s = buf_set_byte(b, off, code & 255) +
          buf_set_byte(b, off + 1, (code >> 8) & 255) +
          buf_set_byte(b, off + 2, jt & 255) +
          buf_set_byte(b, off + 3, jf & 255) +
          buf_set_byte(b, off + 4, k & 255) +
          buf_set_byte(b, off + 5, (k >> 8) & 255) +
          buf_set_byte(b, off + 6, (k >> 16) & 255) +
          buf_set_byte(b, off + 7, (k >> 24) & 255) in
  s >= 0 ? off + 8 : off + 8;

fn put_allow(b:int, off:int, nr:int) -> int =
  put_insn(b, put_insn(b, off, 21, 0, 1, nr), 6, 0, 0, 2147418112);

fn build_bpf_buf(b:int, mask:int, arch:int, deny:int) -> int =
  let o0 = put_insn(b, 0, 32, 0, 0, 4) in
  let o1 = put_insn(b, o0, 21, 1, 0, bpf_audit_arch(arch)) in
  let o2 = put_insn(b, o1, 6, 0, 0, 2147483648) in
  let o3 = put_insn(b, o2, 32, 0, 0, 0) in
  let o4 = (mask & 1) != 0 ? put_allow(b, o3, arch == 0 ? 0 : 63) : o3 in
  let o5 = (mask & 2) != 0 ? put_allow(b, o4, arch == 0 ? 1 : 64) : o4 in
  let o6 = (mask & 4) != 0 ? put_allow(b, put_allow(b, o5, arch == 0 ? 231 : 94), arch == 0 ? 60 : 93) : o5 in
  let o7 = (mask & 8) != 0 ? put_allow(b, put_allow(b, put_allow(b, o6, arch == 0 ? 9 : 222), arch == 0 ? 10 : 226), arch == 0 ? 11 : 215) : o6 in
  let o8 = (mask & 16) != 0 ? put_allow(b, put_allow(b, put_allow(b, o7, arch == 0 ? 257 : 56), arch == 0 ? 3 : 57), arch == 0 ? 5 : 80) : o7 in
  let o9 = (mask & 32) != 0 ? put_allow(b, put_allow(b, put_allow(b, o8, arch == 0 ? 74 : 82), arch == 0 ? 75 : 83), arch == 0 ? 77 : 46) : o8 in
  let o10 = (mask & 64) != 0 ? put_allow(b, put_allow(b, put_allow(b, put_allow(b, put_allow(b, o9, arch == 0 ? 41 : 198), arch == 0 ? 49 : 200), arch == 0 ? 50 : 201), arch == 0 ? 54 : 208), arch == 0 ? 288 : 242) : o9 in
  let o11 = (mask & 128) != 0 ? put_allow(b, put_allow(b, o10, arch == 0 ? 228 : 113), arch == 0 ? 35 : 101) : o10 in
  let o12 = (mask & 256) != 0 ? put_allow(b, put_allow(b, put_allow(b, o11, arch == 0 ? 291 : 20), arch == 0 ? 233 : 21), arch == 0 ? 232 : 22) : o11 in
  put_insn(b, o12, 6, 0, 0, bpf_deny_action(deny));

fn is_nr_allowed(mask:int, arch:int, nr:int) -> int =
  ((mask & 1) != 0 && nr == (arch == 0 ? 0 : 63)) ? 1 :
  ((mask & 2) != 0 && nr == (arch == 0 ? 1 : 64)) ? 1 :
  ((mask & 4) != 0 && (nr == (arch == 0 ? 231 : 94) || nr == (arch == 0 ? 60 : 93))) ? 1 :
  ((mask & 8) != 0 && (nr == (arch == 0 ? 9 : 222) || nr == (arch == 0 ? 10 : 226) || nr == (arch == 0 ? 11 : 215))) ? 1 :
  ((mask & 16) != 0 && (nr == (arch == 0 ? 257 : 56) || nr == (arch == 0 ? 3 : 57) || nr == (arch == 0 ? 5 : 80))) ? 1 :
  ((mask & 32) != 0 && (nr == (arch == 0 ? 74 : 82) || nr == (arch == 0 ? 75 : 83) || nr == (arch == 0 ? 77 : 46))) ? 1 :
  ((mask & 64) != 0 && (nr == (arch == 0 ? 41 : 198) || nr == (arch == 0 ? 49 : 200) || nr == (arch == 0 ? 50 : 201) || nr == (arch == 0 ? 54 : 208) || nr == (arch == 0 ? 288 : 242))) ? 1 :
  ((mask & 128) != 0 && (nr == (arch == 0 ? 228 : 113) || nr == (arch == 0 ? 35 : 101))) ? 1 :
  ((mask & 256) != 0 && (nr == (arch == 0 ? 291 : 20) || nr == (arch == 0 ? 233 : 21) || nr == (arch == 0 ? 232 : 22))) ? 1 : 0;

effect(write)
fn run_emit(b:int, mask:int, arch:int, deny:int) -> int =
  bpf_validate(mask, arch, deny) == 0 ? 1 : (
    let nbytes = build_bpf_buf(b, mask, arch, deny) in
    fx_write(1, b, nbytes) == nbytes ? 0 : 1
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let ac = cli_argc() + (argc_dummy - argc_dummy) in
  ac < 2 ? 2 : (
    let b = sys_mmap_rw(4096) in
    let mode = parse_arg(1) in
    let mask = ac > 2 ? parse_arg(2) : 0 in
    let arch = ac > 3 ? parse_arg(3) : 0 in
    let deny = ac > 4 ? parse_arg(4) : 0 in
    let nr   = ac > 5 ? parse_arg(5) : 0 in
    mode < 0 || mask < 0 ? 2 :
    mode == 0 ? emit_i64(b, bpf_insn_count(mask)) :
    mode == 1 ? emit_i64(b, bpf_validate(mask, arch, deny)) :
    mode == 2 ? run_emit(b, mask, arch, deny) :
    mode == 3 ? emit_i64(b, is_nr_allowed(mask, arch, nr)) :
    mode == 4 ? emit_i64(b, (bpf_validate(mask, 0, deny) == 1 && bpf_validate(mask, 1, deny) == 1) ? 1 : 0) : 2
  );
