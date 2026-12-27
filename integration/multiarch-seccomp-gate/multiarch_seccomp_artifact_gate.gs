// integration/multiarch-seccomp-gate/multiarch_seccomp_artifact_gate.gs
// Contour 4 / Mission 4.3: End-to-End Multiarch (x86_64 + aarch64)
// seccomp-BPF Artifact Verification Gate.
// Consumes real auto-generated cBPF streams from
// tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs (mode=6 var=2, mask=127)
// on stdin (fail-closed on empty/truncated input), wraps them in static
// zero-libc ELF64 artifacts for both x86_64 (e_machine=62) and aarch64
// (e_machine=183), verifies paired positive/negative enforcement (incl.
// W^X and SOCK_STREAM/SOCK_DGRAM/SOCK_RAW), cross-arch spoof rejection,
// and 2-run byte parity.

import "multiarch_seccomp_common.gs";

/// Return the auto-BPF byte length (488 bytes, 61 instructions).
fn ma_bpf_bytes() -> int = 488;           // mask=127 auto-BPF: 61 insns * 8 B

effect(mmap)
/// Emit a minimal ELF64 wrapper embedding a bpf_len-byte filter for arch.
fn msagw16_ma_wrap_elf64(buf:int, arch:int, bpf_len:int) -> int =
  let fsz = 136 + bpf_len in
  let em = (arch == 0) ? 62 : 183 in
  let _0  = ma_p32(buf, 0, 1179403647) in
  let _1  = ma_sb(buf, 4, 2) in
  let _2  = ma_sb(buf, 5, 1) in
  let _3  = ma_sb(buf, 6, 1) in
  let _4  = ma_p16(buf, 16, 2) in
  let _5  = ma_p16(buf, 18, em) in
  let _6  = ma_p32(buf, 20, 1) in
  let _7  = ma_p64(buf, 24, 4194424) in
  let _8  = ma_p64(buf, 32, 64) in
  let _9  = ma_p16(buf, 52, 64) in
  let _10 = ma_p16(buf, 54, 56) in
  let _11 = ma_p16(buf, 56, 1) in
  let _12 = ma_p32(buf, 64, 1) in
  let _13 = ma_p32(buf, 68, 5) in
  let _14 = ma_p64(buf, 72, 0) in
  let _15 = ma_p64(buf, 80, 4194304) in
  let _16 = ma_p64(buf, 88, 4194304) in
  let _17 = ma_p64(buf, 96, fsz) in
  let _18 = ma_p64(buf, 104, fsz) in
  let _19 = ma_p64(buf, 112, 65536) in
  let _20 = (arch == 0) ? (
    let c = ma_sb(buf, 120, 49) in
    let d = ma_sb(buf, 121, 255) in
    let e = ma_sb(buf, 122, 184) in
    let f = ma_p32(buf, 123, 231) in
    let g = ma_sb(buf, 127, 15) in
    let h = ma_sb(buf, 128, 5) in
    (c + d + e + f + g + h) & 0
  ) : (
    let a = ma_p32(buf, 120, 3531603968) in // movz x0, #0
    let b = ma_p32(buf, 124, 3531606984) in // movz x8, #94
    let c = ma_p32(buf, 128, 3556769793) in // svc #0
    let d = ma_p32(buf, 132, 3558866944) in // brk #0
    (a + b + c + d) & 0
  ) in
  fsz + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20) & 0);

/// Perform ma write ok (effect: mmap).
effect(mmap) fn ma_write_ok(outb:int) -> int =
  let _0 = ma_sb(outb, 0, 77) in   // M
  let _1 = ma_sb(outb, 1, 65) in   // A
  let _2 = ma_sb(outb, 2, 95) in   // _
  let _3 = ma_sb(outb, 3, 65) in   // A
  let _4 = ma_sb(outb, 4, 82) in   // R
  let _5 = ma_sb(outb, 5, 84) in   // T
  let _6 = ma_sb(outb, 6, 73) in   // I
  let _7 = ma_sb(outb, 7, 70) in   // F
  let _8 = ma_sb(outb, 8, 65) in   // A
  let _9 = ma_sb(outb, 9, 67) in   // C
  let _10 = ma_sb(outb, 10, 84) in // T
  let _11 = ma_sb(outb, 11, 95) in // _
  let _12 = ma_sb(outb, 12, 79) in // O
  let _13 = ma_sb(outb, 13, 75) in // K
  let _14 = ma_sb(outb, 14, 10) in // \n
  15 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0);

/// Perform ma read gsbf1 (effect: fs_ro, mmap).
effect(fs_ro, mmap) fn ma_read_gsbf1(dst:int, want_arch:int, want_bytes:int, hdr:int, st:int, ctx:int) -> int =
  let rh = ma_read_exact(hdr, 64, st, ctx) in
  (rh != 64) ? (0 - 1) :
  let ok_m = (buf_u64(hdr, 0) == 281480450429767) ? 1 : 0 in
  let ok_v = (ma_g32(hdr, 8) == want_arch) ? 1 : 0 in
  let tot = ma_g32(hdr, 12) in
  let n0 = ma_g16(hdr, 16) in
  (ok_m != 1 || ok_v != 1 || tot != want_bytes || n0 * 8 != want_bytes) ? (0 - 1) :
  ma_read_exact(dst, tot, st, ctx);

effect(read, fs_ro, write, mmap, exit_group)
/// Entry point for the multi-architecture seccomp artifact gate.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? 10 : (
    let ex1 = mem in
    let ea1 = mem + 1024 in
    let ex2 = mem + 2048 in
    let ea2 = mem + 3072 in
    let st  = mem + 4096 in
    let ctx = mem + 4160 in
    let outb = mem + 4224 in
    let _zx = ma_zero(ex1, 1024) in
    let _za = ma_zero(ea1, 1024) in
    let _zx2 = ma_zero(ex2, 1024) in
    let _za2 = ma_zero(ea2, 1024) in
    let hdr = mem + 4352 in
    let rx = ma_read_gsbf1(ex1 + 136, 0, ma_bpf_bytes(), hdr, st, ctx) in
    let ra = (rx == ma_bpf_bytes()) ? ma_read_gsbf1(ea1 + 136, 1, ma_bpf_bytes(), hdr, st, ctx) : (0 - 1) in
    let tr = (rx == ma_bpf_bytes() && ra == ma_bpf_bytes()) ? sys_read(0, hdr, 1) : (0 - 1) in
    (rx != ma_bpf_bytes() || ra != ma_bpf_bytes() || tr != 0) ? 52 : (
      let _cx = ma_copy(ex2 + 136, ex1 + 136, ma_bpf_bytes()) in
      let _ca = ma_copy(ea2 + 136, ea1 + 136, ma_bpf_bytes()) in
      let sx1 = msagw16_ma_wrap_elf64(ex1, 0, rx) in
      let sa1 = msagw16_ma_wrap_elf64(ea1, 1, ra) in
      let sx2 = msagw16_ma_wrap_elf64(ex2, 0, rx) in
      let sa2 = msagw16_ma_wrap_elf64(ea2, 1, ra) in
      let nins = rx / 8 in
      let hdr_err = ((sx1 != sa1) || (sx1 != sx2) || (sa1 != sa2)
                  || (ma_g32(ex1, 0) != 1179403647) || (ma_g32(ea1, 0) != 1179403647)
                  || (ma_g16(ex1, 18) != 62) || (ma_g16(ea1, 18) != 183)
                  || (ma_g16(ex1, 56) != 1) || (ma_g16(ea1, 56) != 1)) ? 1 : 0 in
      let hx1 = ma_fnv32(ex1, sx1, st, ctx) in
      let hx2 = ma_fnv32(ex2, sx2, st, ctx) in
      let ha1 = ma_fnv32(ea1, sa1, st, ctx) in
      let ha2 = ma_fnv32(ea2, sa2, st, ctx) in
      let det_err = ((hx1 != hx2) || (ha1 != ha2) || (hx1 == ha1)) ? 2 : 0 in
      let sp_err = ((ma_vm_eval(ex1 + 136, nins, ma_arch_a64(), 0, 0, 0, 0, st, ctx) != ma_ret_kill())
                 || (ma_vm_eval(ea1 + 136, nins, ma_arch_x86(), 63, 0, 0, 0, st, ctx) != ma_ret_kill())) ? 4 : 0 in
      let pf_err =
        ma_chk(ex1, ea1, nins, 0,   63,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 1,   64,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 60,  93,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 231, 94,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 257, 56,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 3,   57,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 5,   80,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 267, 78,  1, st, ctx)
        + ma_chk(ex1, ea1, nins, 74,  82,  1, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 1, 0, 1, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 2, 0, 0, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 3, 0, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 49,  200, 1, st, ctx)
        + ma_chk(ex1, ea1, nins, 50,  201, 1, st, ctx)
        + ma_chk(ex1, ea1, nins, 288, 242, 1, st, ctx)
        + ma_chk(ex1, ea1, nins, 54,  208, 1, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 9,  222, 0, 0, 3, 1, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 9,  222, 0, 0, 6, 0, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 10, 226, 0, 0, 3, 1, st, ctx)
        + ma_chk_args(ex1, ea1, nins, 10, 226, 0, 0, 6, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 11,  215, 1, st, ctx)
        + ma_chk(ex1, ea1, nins, 228, 113, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 217, 61,  0, st, ctx)
        + ma_chk(ex1, ea1, nins, 59,  221, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 101, 117, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 169, 142, 0, st, ctx)
        + ma_chk(ex1, ea1, nins, 13,  134, 0, st, ctx) in
      let errs = hdr_err + det_err + sp_err + pf_err + ((_zx + _za + _zx2 + _za2 + _cx + _ca) & 0) in
      (errs != 0) ? (20 + (errs & 63)) : (
        let olen = ma_write_ok(outb) in
        let _w = sys_write(1, outb, olen) in
        (_w == olen) ? 0 : 1
      )
    )
  );
