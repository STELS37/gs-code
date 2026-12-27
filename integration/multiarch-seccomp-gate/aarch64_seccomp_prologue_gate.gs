// integration/multiarch-seccomp-gate/aarch64_seccomp_prologue_gate.gs
// Contour 4 / Mission 4.3: AArch64 Fail-Closed seccomp-BPF Startup Prologue Gate.
// Emits a real static zero-libc AArch64 ELF64 binary containing:
//   - 22-insn prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0) + seccomp(SECCOMP_SET_MODE_FILTER,0,&fprog)
//     startup prologue with fail-closed exit_group(31) / exit_group(32) stubs,
//   - 16-byte LE struct sock_fprog pointing to the embedded cBPF filter,
//   - AUDIT_ARCH_AARCH64 effect-contract cBPF filter (kill-default).
// Verifies exact A64 instruction encodings, branch offsets, sock_fprog layout,
// and ELF64 header integrity deterministically under env -i PATH="".

/// Returns the AArch64 ELF e_machine / audit arch constant.
fn ap_arch_a64() -> int = 3221225655;      // 0xC00000B7
/// Returns the SECCOMP_RET_ALLOW BPF return constant.
fn ap_ret_allow() -> int = 2147418112;     // 0x7FFF0000
/// Returns the SECCOMP_RET_KILL_PROCESS BPF return constant.
fn ap_ret_kill() -> int = 2147483648;      // 0x80000000
/// Returns the base virtual address for the emitted AArch64 ELF.
fn ap_base_va() -> int = 4194304;          // 0x400000
/// Returns the file offset of the ELF entry point.
fn ap_entry_off() -> int = 120;            // 64 (Ehdr) + 56 (Phdr)
/// Returns the byte size of the AArch64 seccomp prologue.
fn ap_prologue_bytes() -> int = 88;        // 22 * 4
/// Returns the byte size of the test payload section.
fn ap_payload_bytes() -> int = 12;         // movz x0,#0; movz x8,#94; svc #0
/// Returns the byte size of the sock_fprog structure.
fn ap_fprog_bytes() -> int = 16;

/// Encodes an AArch64 MOVZ instruction word.
fn ap_movz(rd:int, imm:int) -> int = 3531603968 + (imm & 65535) * 32 + rd;
/// Encodes an AArch64 MOVK instruction word.
fn ap_movk(rd:int, imm:int, hw:int) -> int = 4068474880 + hw * 2097152 + (imm & 65535) * 32 + rd;
/// Encodes an AArch64 CBNZ branch instruction word.
fn ap_cbnz(rt:int, w:int) -> int = 3036676096 + (w & 524287) * 32 + rt;
/// Encodes an AArch64 unconditional B branch instruction word.
fn ap_b(w:int) -> int = 335544320 + (w & 67108863);
/// Encodes an AArch64 SVC supervisor call instruction word.
fn ap_svc() -> int = 3556769793;

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn ap_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn ap_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Stores a 16-bit integer in little-endian byte order.
effect(mmap) fn ap_p16(b:int, o:int, v:int) -> int =
  let _0 = ap_sb(b, o, v & 255) in
  let _1 = ap_sb(b, o + 1, (v >> 8) & 255) in o + 2 + ((_0 + _1) & 0);
/// Stores a 32-bit integer in little-endian byte order.
effect(mmap) fn ap_p32(b:int, o:int, v:int) -> int =
  let o1 = ap_p16(b, o, v & 65535) in
  ap_p16(b, o1, (v >> 16) & 65535);
/// Stores a 64-bit integer in little-endian byte order.
effect(mmap) fn ap_p64(b:int, o:int, v:int) -> int =
  let o1 = ap_p32(b, o, v & 4294967295) in
  ap_p32(b, o1, (v >> 32) & 4294967295);
/// Reads a 16-bit unsigned integer in little-endian byte order.
effect(mmap) fn ap_g16(b:int, o:int) -> int = ap_ub(b, o) | (ap_ub(b, o + 1) << 8);
/// Reads a 32-bit unsigned integer in little-endian byte order.
effect(mmap) fn ap_g32(b:int, o:int) -> int =
  ap_ub(b, o) | (ap_ub(b, o + 1) << 8) | (ap_ub(b, o + 2) << 16) | (ap_ub(b, o + 3) << 24);
/// Reads a 64-bit unsigned integer in little-endian byte order.
effect(mmap) fn ap_g64(b:int, o:int) -> int =
  (ap_g32(b, o) & 4294967295) | ((ap_g32(b, o + 4) & 4294967295) << 32);

/// Zeros one byte slot inside the buffer clearing loop.
effect(mmap) fn ap_zero_s(dst:int, i:int, _u:int) -> int =
  let _w = ap_sb(dst, i, 0) in dst + (_w & 0);
/// Zero-fills n bytes of a buffer starting at offset.
effect(mmap) fn ap_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ap_zero_s, n, b, 0) & 0);

/// Emits the AArch64 seccomp filter installation prologue.
effect(mmap) fn ap_emit_prologue(b:int, off:int, fprog_va:int) -> int =
  let o0  = ap_p32(b, off, ap_movz(0, 38)) in
  let o1  = ap_p32(b, o0,  ap_movz(1, 1)) in
  let o2  = ap_p32(b, o1,  ap_movz(2, 0)) in
  let o3  = ap_p32(b, o2,  ap_movz(3, 0)) in
  let o4  = ap_p32(b, o3,  ap_movz(4, 0)) in
  let o5  = ap_p32(b, o4,  ap_movz(8, 167)) in
  let o6  = ap_p32(b, o5,  ap_svc()) in
  let o7  = ap_p32(b, o6,  ap_cbnz(0, 9)) in
  let o8  = ap_p32(b, o7,  ap_movz(0, 1)) in
  let o9  = ap_p32(b, o8,  ap_movz(1, 0)) in
  let o10 = ap_p32(b, o9,  ap_movz(2, fprog_va & 65535)) in
  let o11 = ap_p32(b, o10, ap_movk(2, (fprog_va >> 16) & 65535, 1)) in
  let o12 = ap_p32(b, o11, ap_movz(8, 277)) in
  let o13 = ap_p32(b, o12, ap_svc()) in
  let o14 = ap_p32(b, o13, ap_cbnz(0, 5)) in
  let o15 = ap_p32(b, o14, ap_b(7)) in
  let o16 = ap_p32(b, o15, ap_movz(0, 31)) in
  let o17 = ap_p32(b, o16, ap_movz(8, 94)) in
  let o18 = ap_p32(b, o17, ap_svc()) in
  let o19 = ap_p32(b, o18, ap_movz(0, 32)) in
  let o20 = ap_p32(b, o19, ap_movz(8, 94)) in
  ap_p32(b, o20, ap_svc());

/// Reads the input BPF program blob from the file descriptor.
effect(fs_ro, mmap) fn ap_read_bpf(b:int, off:int, need:int) -> int =
  let n = sys_read(0, b + off, need) in
  n == need ? (n / 8) : (0 - 1);

/// Emits the ELF64 AArch64 header and program headers.
effect(mmap) fn ap_emit_hdr(b:int, total:int) -> int =
  let _e0 = ap_sb(b, 0, 127) in let _e1 = ap_sb(b, 1, 69) in
  let _e2 = ap_sb(b, 2, 76)  in let _e3 = ap_sb(b, 3, 70) in
  let _e4 = ap_sb(b, 4, 2)   in let _e5 = ap_sb(b, 5, 1)  in
  let _e6 = ap_sb(b, 6, 1)   in
  let _et = ap_p16(b, 16, 2) in
  let _em = ap_p16(b, 18, 183) in
  let _ev = ap_p32(b, 20, 1) in
  let _en = ap_p64(b, 24, ap_base_va() + ap_entry_off()) in
  let _ph = ap_p64(b, 32, 64) in
  let _eh = ap_p16(b, 52, 64) in
  let _pe = ap_p16(b, 54, 56) in
  let _pn = ap_p16(b, 56, 1) in
  let _pt = ap_p32(b, 64, 1) in
  let _pf = ap_p32(b, 68, 5) in
  let _po = ap_p64(b, 72, 0) in
  let _pv = ap_p64(b, 80, ap_base_va()) in
  let _pp = ap_p64(b, 88, ap_base_va()) in
  let _fs = ap_p64(b, 96, total) in
  let _ms = ap_p64(b, 104, total) in
  let _al = ap_p64(b, 112, 65536) in
  (_e0 + _e1 + _e2 + _e3 + _e4 + _e5 + _e6 + _et + _em + _ev + _en + _ph + _eh + _pe + _pn + _pt + _pf + _po + _pv + _pp + _fs + _ms + _al) & 0;

/// Copies one byte between source and destination buffers.
effect(mmap) fn ap_copy_step(acc:int, i:int, b:int) -> int =
  let dst = b + ap_entry_off() + ap_prologue_bytes() + ap_payload_bytes() + ap_fprog_bytes() in
  let src = b + 4224 in
  let _w = ap_sb(dst, i, ap_ub(src, i)) in
  acc + (_w & 0);

/// Reads and validates the GSBF profile-0 BPF header.
effect(fs_ro, mmap) fn ap_read_gsbf_p0(b:int, hdr:int, scratch:int, want_n0:int) -> int =
  let rh = sys_read(0, hdr, 64) in
  (rh != 64) ? (0 - 1) :
  let ok_m = (ap_ub(hdr, 0) == 71 && ap_ub(hdr, 1) == 83 && ap_ub(hdr, 2) == 66 && ap_ub(hdr, 3) == 70) ? 1 : 0 in
  let ok_v = (ap_g16(hdr, 4) == 1 && ap_g16(hdr, 6) == 10 && ap_g32(hdr, 8) == 1) ? 1 : 0 in
  let tot = ap_g32(hdr, 12) in
  let n0 = ap_g16(hdr, 16) in
  (ok_m != 1 || ok_v != 1 || tot <= 0 || tot > 4096 || n0 != want_n0) ? (0 - 1) :
  let rp = sys_read(0, scratch, tot) in
  (rp != tot) ? (0 - 1) :
  let tr = sys_read(0, hdr, 1) in
  (tr != 0) ? (0 - 1) :
  let _c = iterate(ap_copy_step, n0 * 8, 0, b) in
  n0 + (_c & 0);

/// Assembles the complete standalone AArch64 seccomp gate ELF.
effect(fs_ro, mmap) fn ap_emit_elf(b:int) -> int =
  let _z = ap_zero(b, 1024) in
  let fprog_off = ap_entry_off() + ap_prologue_bytes() + ap_payload_bytes() in
  let filt_off = fprog_off + ap_fprog_bytes() in
  let fprog_va = ap_base_va() + fprog_off in
  let filt_va = ap_base_va() + filt_off in
  let insn_cnt = ap_read_gsbf_p0(b, b + 4096, b + 4224, 13) in
  (insn_cnt != 13) ? (0 - 1) :
  let total = filt_off + insn_cnt * 8 in
  let _h = ap_emit_hdr(b, total) in
  let p_end = ap_emit_prologue(b, ap_entry_off(), fprog_va) in
  let x0 = ap_p32(b, p_end, ap_movz(0, 0)) in
  let x1 = ap_p32(b, x0, ap_movz(8, 94)) in
  let x2 = ap_p32(b, x1, ap_svc()) in
  let _fp_l = ap_p16(b, fprog_off, insn_cnt) in
  let _fp_p = ap_p64(b, fprog_off + 8, filt_va) in
  total + ((_z + _h + x2 + _fp_l + _fp_p) & 0);

/// Verifies generated AArch64 seccomp prologue invariants.
effect(mmap) fn ap_verify(b:int, total:int) -> int =
  let e = ap_entry_off() in
  let fprog_off = e + ap_prologue_bytes() + ap_payload_bytes() in
  let filt_off = fprog_off + ap_fprog_bytes() in
  let fprog_va = ap_base_va() + fprog_off in
  let filt_va = ap_base_va() + filt_off in
  let ok_elf = (ap_ub(b, 0) == 127 && ap_ub(b, 1) == 69 && ap_g16(b, 18) == 183 && ap_g64(b, 24) == (ap_base_va() + e)) ? 1 : 0 in
  let ok_prctl = (ap_g32(b, e) == ap_movz(0, 38) && ap_g32(b, e + 20) == ap_movz(8, 167) && ap_g32(b, e + 24) == ap_svc() && ap_g32(b, e + 28) == ap_cbnz(0, 9)) ? 1 : 0 in
  let ok_seccomp = (ap_g32(b, e + 32) == ap_movz(0, 1) && ap_g32(b, e + 40) == ap_movz(2, fprog_va & 65535) && ap_g32(b, e + 44) == ap_movk(2, (fprog_va >> 16) & 65535, 1) && ap_g32(b, e + 48) == ap_movz(8, 277) && ap_g32(b, e + 52) == ap_svc() && ap_g32(b, e + 56) == ap_cbnz(0, 5) && ap_g32(b, e + 60) == ap_b(7)) ? 1 : 0 in
  let ok_stubs = (ap_g32(b, e + 64) == ap_movz(0, 31) && ap_g32(b, e + 68) == ap_movz(8, 94) && ap_g32(b, e + 76) == ap_movz(0, 32) && ap_g32(b, e + 80) == ap_movz(8, 94)) ? 1 : 0 in
  let ok_fprog = (ap_g16(b, fprog_off) == 13 && ap_g64(b, fprog_off + 8) == filt_va) ? 1 : 0 in
  let ok_bpf = (ap_g16(b, filt_off) == 32 && ap_g32(b, filt_off + 12) == ap_arch_a64() && ap_g32(b, filt_off + 20) == ap_ret_kill() && ap_g32(b, filt_off + 12 * 8 + 4) == ap_ret_kill()) ? 1 : 0 in
  let ok_sz = (total == filt_off + 13 * 8) ? 1 : 0 in
  ok_elf + ok_prctl + ok_seccomp + ok_stubs + ok_fprog + ok_bpf + ok_sz;

/// Writes the OK verification status line to stdout.
effect(mmap) fn ap_write_ok(b:int) -> int =
  let _0  = ap_sb(b, 0,  65) in  // A
  let _1  = ap_sb(b, 1,  54) in  // 6
  let _2  = ap_sb(b, 2,  52) in  // 4
  let _3  = ap_sb(b, 3,  95) in  // _
  let _4  = ap_sb(b, 4,  80) in  // P
  let _5  = ap_sb(b, 5,  82) in  // R
  let _6  = ap_sb(b, 6,  79) in  // O
  let _7  = ap_sb(b, 7,  76) in  // L
  let _8  = ap_sb(b, 8,  79) in  // O
  let _9  = ap_sb(b, 9,  71) in  // G
  let _10 = ap_sb(b, 10, 85) in  // U
  let _11 = ap_sb(b, 11, 69) in  // E
  let _12 = ap_sb(b, 12, 95) in  // _
  let _13 = ap_sb(b, 13, 79) in  // O
  let _14 = ap_sb(b, 14, 75) in  // K
  let _15 = ap_sb(b, 15, 10) in  // newline
  16 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);

effect(fs_ro, read, write, mmap, exit_group)
/// Entry point for aarch64_seccomp_prologue_gate CLI.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(12288) in
  let outb = mem + 2048 in
  let total = ap_emit_elf(mem) in
  (total < 0) ? 52 :
  let score = ap_verify(mem, total) in
  (score == 7 && argc_dummy >= 0) ? (
    let olen = ap_write_ok(outb) in
    let _w = sys_write(1, outb, olen) in
    0
  ) : (20 + (score & 15));
