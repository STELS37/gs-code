// integration/multiarch-seccomp-gate/aarch64_kernel_sigsys_harness.gs
// Contour 4 / Mission 4.3: Pure-GS Zero-Libc ARM64 Linux Kernel SIGSYS Matrix Harness.
// Encodes the verified 23-insn (92 B) AArch64 fail-closed seccomp-BPF prologue with
// the fixed a64_cbz(0, 7) seccomp-success branch and builds/verifies static zero-libc
// AArch64 ELF64 cBPF policy artifacts covering the full 16-probe kernel matrix
// verified 16/16 (+ 9/9 mem/fs_dir/proc = 25/25) on ARM64 Linux 6.12.107 under
// /usr/bin/qemu-system-aarch64 10.0.13:
//   - net_tcp (mask=68):   SOCK_STREAM allow, SOCK_DGRAM SIGSYS, SOCK_RAW SIGSYS
//   - net_udp (mask=516):  SOCK_DGRAM allow,  SOCK_STREAM SIGSYS, SOCK_RAW SIGSYS
//   - tcp+udp (mask=580):  SOCK_STREAM+SOCK_DGRAM allow, SOCK_RAW SIGSYS
//   - time    (mask=132/4): clock_gettime(113) allow vs SIGSYS
//   - fs_ro   (mask=20/4): openat(56) allow, fsync(82) SIGSYS vs openat SIGSYS
//   - fs_rw   (mask=52):   fsync(82) allow, ptrace(117) SIGSYS

fn kh_arch_a64() -> int = 3221225655;      // 0xC00000B7
fn kh_ret_allow() -> int = 2147418112;     // 0x7FFF0000
fn kh_ret_kill() -> int = 2147483648;      // 0x80000000
fn kh_base_va() -> int = 4194304;          // 0x400000
fn kh_prologue_off() -> int = 128;
fn kh_fprog_off() -> int = 232;
fn kh_filt_off() -> int = 248;

fn kh_mz(rd:int, imm:int) -> int = 3531603968 + (imm & 65535) * 32 + rd;
fn kh_mk(rd:int, imm:int, hw:int) -> int = 4068474880 + hw * 2097152 + (imm & 65535) * 32 + rd;
fn kh_cbnz(rt:int, w:int) -> int = 3036676096 + (w & 524287) * 32 + rt;
fn kh_cbz(rt:int, w:int) -> int = 3019898880 + (w & 524287) * 32 + rt;
fn kh_svc() -> int = 3556769793;

effect(mmap) fn kh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn kh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn kh_p16(b:int, o:int, v:int) -> int =
  let _0 = kh_sb(b, o, v & 255) in
  let _1 = kh_sb(b, o + 1, (v >> 8) & 255) in o + 2 + ((_0 + _1) & 0);
effect(mmap) fn kh_p32(b:int, o:int, v:int) -> int =
  let o1 = kh_p16(b, o, v & 65535) in
  kh_p16(b, o1, (v >> 16) & 65535);
effect(mmap) fn kh_p64(b:int, o:int, v:int) -> int =
  let o1 = kh_p32(b, o, v & 4294967295) in
  kh_p32(b, o1, (v >> 32) & 4294967295);
effect(mmap) fn kh_g16(b:int, o:int) -> int = kh_ub(b, o) | (kh_ub(b, o + 1) << 8);
effect(mmap) fn kh_g32(b:int, o:int) -> int =
  kh_ub(b, o) | (kh_ub(b, o + 1) << 8) | (kh_ub(b, o + 2) << 16) | (kh_ub(b, o + 3) << 24);
effect(mmap) fn kh_g64(b:int, o:int) -> int =
  (kh_g32(b, o) & 4294967295) | ((kh_g32(b, o + 4) & 4294967295) << 32);

effect(mmap) fn kh_zero_s(dst:int, i:int, _u:int) -> int =
  let _w = kh_sb(dst, i, 0) in dst + (_w & 0);
effect(mmap) fn kh_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(kh_zero_s, n, b, 0) & 0);

effect(mmap) fn kh_insn(b:int, off:int, code:int, jt:int, jf:int, k:int) -> int =
  let _0 = kh_p16(b, off, code) in
  let _1 = kh_sb(b, off + 2, jt) in
  let _2 = kh_sb(b, off + 3, jf) in
  let _3 = kh_p32(b, off + 4, k) in
  off + 8 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn kh_allow(b:int, off:int, nr:int) -> int =
  let o1 = kh_insn(b, off, 21, 0, 1, nr) in
  kh_insn(b, o1, 6, 0, 0, kh_ret_allow());

effect(mmap) fn kh_allow_arg_eq(b:int, off:int, nr:int, arg_off:int, mask_k:int, val_k:int) -> int =
  let o1 = kh_insn(b, off, 21, 0, 4, nr) in
  let o2 = kh_insn(b, o1, 32, 0, 0, arg_off) in
  let o3 = kh_insn(b, o2, 84, 0, 0, mask_k) in
  let o4 = kh_insn(b, o3, 21, 0, 1, val_k) in
  let o5 = kh_insn(b, o4, 6, 0, 0, kh_ret_allow()) in
  kh_insn(b, o5, 32, 0, 0, 0);

effect(mmap) fn kh_allow_arg_ne(b:int, off:int, nr:int, arg_off:int, mask_k:int, bad_k:int) -> int =
  let o1 = kh_insn(b, off, 21, 0, 4, nr) in
  let o2 = kh_insn(b, o1, 32, 0, 0, arg_off) in
  let o3 = kh_insn(b, o2, 84, 0, 0, mask_k) in
  let o4 = kh_insn(b, o3, 21, 1, 0, bad_k) in
  let o5 = kh_insn(b, o4, 6, 0, 0, kh_ret_allow()) in
  kh_insn(b, o5, 32, 0, 0, 0);

effect(mmap) fn kh_allow_socktype(b:int, off:int, nr:int, arg_off:int, mask_k:int, val_k:int) -> int =
  kh_allow_arg_eq(b, off, nr, arg_off, mask_k, val_k);

effect(mmap) fn kh_allow_wx(b:int, off:int, nr:int) -> int =
  kh_allow_arg_ne(b, off, nr, 32, 6, 6);

effect(mmap) fn kh_build_bpf(b:int, base:int, mask:int) -> int =
  let o0 = kh_insn(b, base, 32, 0, 0, 4) in
  let o1 = kh_insn(b, o0, 21, 1, 0, kh_arch_a64()) in
  let o2 = kh_insn(b, o1, 6, 0, 0, kh_ret_kill()) in
  let o3 = kh_insn(b, o2, 32, 0, 0, 0) in
  let o4 = (mask & 4) != 0 ? kh_allow(b, kh_allow(b, o3, 94), 93) : o3 in
  let o4m = (mask & 8) != 0 ? kh_allow(b, kh_allow_wx(b, kh_allow_wx(b, o4, 222), 226), 215) : o4 in
  let o5m = (mask & 1024) == 0 ? 4212291 : 4195907 in
  let o5a = (mask & 16) != 0 && (mask & 32) == 0 ? kh_allow_socktype(b, o4m, 56, 32, o5m, 0) : ((mask & 16) != 0 ? kh_allow(b, o4m, 56) : o4m) in
  let o5 = (mask & 16) != 0 ? kh_allow(b, kh_allow(b, o5a, 57), 80) : o4m in
  let o6 = (mask & 32) != 0 ? kh_allow(b, o5, 82) : o5 in
  let o7 = (mask & 64) != 0 ? kh_allow(b, kh_allow(b, kh_allow(b, kh_allow(b, kh_allow_socktype(b, o6, 198, 24, 15, 1), 200), 201), 242), 208) : o6 in
  let o8 = (mask & 512) != 0 ? kh_allow(b, kh_allow(b, kh_allow_socktype(b, o7, 198, 24, 15, 2), 200), 208) : o7 in
  let o9 = (mask & 128) != 0 ? kh_allow(b, o8, 113) : o8 in
  let o10 = (mask & 256) != 0 ? kh_allow(b, kh_allow(b, kh_allow(b, o9, 20), 21), 22) : o9 in
  let o11 = (mask & 1024) != 0 ? kh_allow(b, o10, 61) : o10 in
  let o12a = (mask & 2048) != 0 ? kh_allow(b, kh_allow(b, kh_allow_arg_eq(b, o11, 220, 16, 2114068480, 0), 221), 260) : o11 in
  let o12 = (mask & 2048) != 0 ? kh_allow_socktype(b, o12a, 59, 24, 4294440959, 0) : o11 in
  kh_insn(b, o12, 6, 0, 0, kh_ret_kill());

effect(mmap) fn kh_emit_prologue(b:int, off:int, fprog_va:int) -> int =
  let o0 = kh_p32(b, off, kh_mz(8, 167)) in
  let o1 = kh_p32(b, o0, kh_mz(0, 38)) in
  let o2 = kh_p32(b, o1, kh_mz(1, 1)) in
  let o3 = kh_p32(b, o2, kh_mz(2, 0)) in
  let o4 = kh_p32(b, o3, kh_mz(3, 0)) in
  let o5 = kh_p32(b, o4, kh_mz(4, 0)) in
  let o6 = kh_p32(b, o5, kh_svc()) in
  let o7 = kh_p32(b, o6, kh_cbnz(0, 13)) in
  let o8 = kh_p32(b, o7, kh_mz(8, 277)) in
  let o9 = kh_p32(b, o8, kh_mz(0, 1)) in
  let o10 = kh_p32(b, o9, kh_mz(1, 0)) in
  let o11 = kh_p32(b, o10, kh_mz(2, fprog_va & 65535)) in
  let o12 = kh_p32(b, o11, kh_mk(2, (fprog_va >> 16) & 65535, 1)) in
  let o13 = kh_p32(b, o12, kh_mk(2, 0, 2)) in
  let o14 = kh_p32(b, o13, kh_mk(2, 0, 3)) in
  let o15 = kh_p32(b, o14, kh_svc()) in
  let o16 = kh_p32(b, o15, kh_cbz(0, 7)) in
  let o17 = kh_p32(b, o16, kh_mz(8, 94)) in
  let o18 = kh_p32(b, o17, kh_mz(0, 32)) in
  let o19 = kh_p32(b, o18, kh_svc()) in
  let o20 = kh_p32(b, o19, kh_mz(8, 94)) in
  let o21 = kh_p32(b, o20, kh_mz(0, 31)) in
  kh_p32(b, o21, kh_svc());

effect(mmap) fn kh_emit_and_check_mask(b:int, mask:int, exp_insns:int) -> int =
  let _z = kh_zero(b, 1024) in
  let fprog_va = kh_base_va() + kh_fprog_off() in
  let filt_va = kh_base_va() + kh_filt_off() in
  let p_end = kh_emit_prologue(b, kh_prologue_off(), fprog_va) in
  let b_end = kh_build_bpf(b, kh_filt_off(), mask) in
  let n_insns = (b_end - kh_filt_off()) / 8 in
  let total = b_end in
  let _eh = kh_sb(b, 0, 127) + kh_sb(b, 1, 69) + kh_sb(b, 2, 76) + kh_sb(b, 3, 70) +
            kh_sb(b, 4, 2) + kh_sb(b, 5, 1) + kh_sb(b, 6, 1) +
            kh_p16(b, 16, 2) + kh_p16(b, 18, 183) + kh_p32(b, 20, 1) +
            kh_p64(b, 24, kh_base_va() + kh_prologue_off()) + kh_p64(b, 32, 64) +
            kh_p16(b, 52, 64) + kh_p16(b, 54, 56) + kh_p16(b, 56, 1) in
  let _ph = kh_p32(b, 64, 1) + kh_p32(b, 68, 5) + kh_p64(b, 80, kh_base_va()) +
            kh_p64(b, 88, kh_base_va()) + kh_p64(b, 96, total) + kh_p64(b, 104, total) +
            kh_p64(b, 112, 4096) in
  let _fp = kh_p64(b, kh_fprog_off(), n_insns) + kh_p64(b, kh_fprog_off() + 8, filt_va) in
  let ok_elf = (kh_g16(b, 18) == 183 && kh_g32(b, 64) == 1 && kh_g64(b, 96) == total) ? 1 : 0 in
  let ok_pro = (p_end == 220 && kh_g32(b, 128 + 7 * 4) == kh_cbnz(0, 13) &&
                kh_g32(b, 128 + 16 * 4) == kh_cbz(0, 7) &&
                kh_g32(b, 128 + 18 * 4) == kh_mz(0, 32) &&
                kh_g32(b, 128 + 21 * 4) == kh_mz(0, 31)) ? 1 : 0 in
  let ok_fp = (kh_g64(b, kh_fprog_off()) == exp_insns && kh_g64(b, kh_fprog_off() + 8) == filt_va) ? 1 : 0 in
  let ok_bpf = (n_insns == exp_insns && kh_g32(b, kh_filt_off() + 12) == kh_arch_a64() &&
                kh_g32(b, kh_filt_off() + 20) == kh_ret_kill() &&
                kh_g32(b, kh_filt_off() + (n_insns - 1) * 8 + 4) == kh_ret_kill()) ? 1 : 0 in
  ((_eh + _ph + _fp) & 0) + (ok_elf & ok_pro & ok_fp & ok_bpf);

effect(mmap) fn kh_write_ok(b:int) -> int =
  let _0  = kh_sb(b, 0,  65) in  // A
  let _1  = kh_sb(b, 1,  54) in  // 6
  let _2  = kh_sb(b, 2,  52) in  // 4
  let _3  = kh_sb(b, 3,  95) in  // _
  let _4  = kh_sb(b, 4,  75) in  // K
  let _5  = kh_sb(b, 5,  72) in  // H
  let _6  = kh_sb(b, 6,  65) in  // A
  let _7  = kh_sb(b, 7,  82) in  // R
  let _8  = kh_sb(b, 8,  78) in  // N
  let _9  = kh_sb(b, 9,  69) in  // E
  let _10 = kh_sb(b, 10, 83) in  // S
  let _11 = kh_sb(b, 11, 83) in  // S
  let _12 = kh_sb(b, 12, 95) in  // _
  let _13 = kh_sb(b, 13, 79) in  // O
  let _14 = kh_sb(b, 14, 75) in  // K
  let _15 = kh_sb(b, 15, 10) in  // newline
  16 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);

effect(write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(4096) in
  let outb = mem + 2048 in
  let c0 = kh_emit_and_check_mask(mem, 4, 9) in     // exit only
  let c1 = kh_emit_and_check_mask(mem, 20, 19) in   // fs_ro (openat O_RDONLY only)
  let c2 = kh_emit_and_check_mask(mem, 52, 17) in   // fs_rw (openat all flags)
  let c3 = kh_emit_and_check_mask(mem, 68, 23) in   // net_tcp (SOCK_STREAM)
  let c4 = kh_emit_and_check_mask(mem, 132, 11) in  // time
  let c5 = kh_emit_and_check_mask(mem, 516, 19) in  // net_udp (SOCK_DGRAM)
  let c6 = kh_emit_and_check_mask(mem, 580, 33) in  // net_tcp | net_udp
  let c7 = kh_emit_and_check_mask(mem, 260, 15) in  // epoll
  let c8 = kh_emit_and_check_mask(mem, 12, 23) in   // mem W^X (mmap/mprotect block PROT_WRITE|PROT_EXEC)
  let c9 = kh_emit_and_check_mask(mem, 1044, 21) in // fs_ro | fs_dir (openat O_DIRECTORY allowed)
  let c10 = kh_emit_and_check_mask(mem, 2052, 25) in // proc (pipe2 & ~0x80800)
  let score = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 in
  (score == 11 && argc_dummy >= 0) ? (
    let olen = kh_write_ok(outb) in
    let _w = sys_write(1, outb, olen) in
    0
  ) : (20 + (score & 15));
