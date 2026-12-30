// Module: src/selfhost/aarch64-elf.gs
// Role: Linux aarch64 (ARM64) static ELF64 backend design and IR-to-A64 lowering pass.
// Returns: Encoded ARM64 instruction/ELF emission status and lowered byte offsets (0 on success).
// Effects: Pure in-memory AAPCS64 lowering with read/write/exit_group and optional seccomp-BPF emission.
// Safety: Preserves reserved x18 platform register and 16-byte aligned SP at public call boundaries.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Linux aarch64 (ARM64) static ELF64 backend design and IR-to-A64 lowering pass.
// Zero-libc, little-endian, AAPCS64 register/ABI definitions, asm-generic Linux
// syscall numbers, local stack slots (16-byte aligned SP), loops, function calls,
// read/write/exit_group lowering, and optional seccomp-BPF prologue emitter.
//
// AAPCS64 integer register map:
//   x0..x7   : arguments / return value (x0 = primary return, x0..x5 = syscall args)
//   x8       : Linux syscall number / indirect result location register
//   x9..x15  : caller-saved temporaries
//   x16..x17 : IP0/IP1 intra-procedure-call scratch registers
//   x18      : platform register (reserved; do not allocate)
//   x19..x28 : callee-saved general registers
//   x29      : frame pointer (FP)
//   x30      : link register (LR)
//   sp       : stack pointer (MUST remain 16-byte aligned at public boundaries)
//   xzr      : zero register (encoding 31)

/// Implements a64 em aarch64 (no args) -> int.
fn a64_em_aarch64() -> int ensures result == 183 = 183;
/// Implements a64 audit arch aarch64 (no args) -> int.
fn a64_audit_arch_aarch64() -> int ensures result == 3221225655 = 3221225655;  // 0xC00000B7
/// Implements a64 elf class64 (no args) -> int.
fn a64_elf_class64() -> int ensures result == 2 = 2;
/// Implements a64 elf data2lsb (no args) -> int.
fn a64_elf_data2lsb() -> int ensures result == 1 = 1;
/// Executes a64 elf et exec (no args) -> int.
fn a64_elf_et_exec() -> int ensures result == 2 = 2;
/// Reads/parses a64 pt load (no args) -> int.
fn a64_pt_load() -> int ensures result == 1 = 1;
/// Implements a64 pf rx (no args) -> int.
fn a64_pf_rx() -> int ensures result == 5 = 5;
/// Implements a64 base vaddr (no args) -> int.
fn a64_base_vaddr() -> int ensures result == 4194304 = 4194304;
/// Implements a64 ehdr size (no args) -> int.
fn a64_ehdr_size() -> int ensures result == 64 = 64;
/// Implements a64 phdr size (no args) -> int.
fn a64_phdr_size() -> int ensures result == 56 = 56;
/// Implements a64 entry offset (no args) -> int.
fn a64_entry_offset() -> int ensures result == 120 = 120;
/// Implements a64 page align (no args) -> int.
fn a64_page_align() -> int ensures result == 65536 = 65536;
/// Implements a64 sp align (no args) -> int.
fn a64_sp_align() -> int ensures result == 16 = 16;

// Linux aarch64 syscall numbers (include/uapi/asm-generic/unistd.h)
/// Implements a64 sys epoll create1 (no args) -> int.
fn a64_sys_epoll_create1() -> int ensures result == 20 = 20;
/// Implements a64 sys epoll ctl (no args) -> int.
fn a64_sys_epoll_ctl() -> int ensures result == 21 = 21;
/// Implements a64 sys epoll pwait (no args) -> int.
fn a64_sys_epoll_pwait() -> int ensures result == 22 = 22;
/// Implements a64 sys openat (no args) -> int.
fn a64_sys_openat() -> int ensures result == 56 = 56;
/// Implements a64 sys close (no args) -> int.
fn a64_sys_close() -> int ensures result == 57 = 57;
/// Implements a64 sys pipe2 (no args) -> int.
fn a64_sys_pipe2() -> int ensures result == 59 = 59;
/// Reads/parses a64 sys read (no args) -> int.
fn a64_sys_read() -> int ensures result == 63 = 63;
/// Writes/updates a64 sys write (no args) -> int.
fn a64_sys_write() -> int ensures result == 64 = 64;
/// Implements a64 sys exit (no args) -> int.
fn a64_sys_exit() -> int ensures result == 93 = 93;
/// Implements a64 sys exit group (no args) -> int.
fn a64_sys_exit_group() -> int ensures result == 94 = 94;
/// Implements a64 sys clock gettime (no args) -> int.
fn a64_sys_clock_gettime() -> int ensures result == 113 = 113;
/// Implements a64 sys prctl (no args) -> int.
fn a64_sys_prctl() -> int ensures result == 167 = 167;
/// Implements a64 sys brk (no args) -> int.
fn a64_sys_brk() -> int ensures result == 214 = 214;
/// Implements a64 sys munmap (no args) -> int.
fn a64_sys_munmap() -> int ensures result == 215 = 215;
/// Implements a64 sys clone (no args) -> int.
fn a64_sys_clone() -> int ensures result == 220 = 220;
/// Implements a64 sys execve (no args) -> int.
fn a64_sys_execve() -> int ensures result == 221 = 221;
/// Implements a64 sys mmap (no args) -> int.
fn a64_sys_mmap() -> int ensures result == 222 = 222;
/// Implements a64 sys wait4 (no args) -> int.
fn a64_sys_wait4() -> int ensures result == 260 = 260;
/// Implements a64 sys seccomp (no args) -> int.
fn a64_sys_seccomp() -> int ensures result == 277 = 277;

// Seccomp-BPF constants
/// Initializes a64 pr set no new privs (no args) -> int.
fn a64_pr_set_no_new_privs() -> int ensures result == 38 = 38;
/// Writes/updates a64 seccomp set mode filter (no args) -> int.
fn a64_seccomp_set_mode_filter() -> int ensures result == 1 = 1;
/// Implements a64 seccomp ret allow (no args) -> int.
fn a64_seccomp_ret_allow() -> int ensures result == 2147418112 = 2147418112;        // 0x7FFF0000
/// Implements a64 seccomp ret kill process (no args) -> int.
fn a64_seccomp_ret_kill_process() -> int ensures result == 2147483648 = 2147483648; // 0x80000000

// IR-to-A64 opcode IDs
/// Implements a64 ir mov imm (no args) -> int.
fn a64_ir_mov_imm() -> int ensures result == 1 = 1;
/// Implements a64 ir add (no args) -> int.
fn a64_ir_add() -> int ensures result == 2 = 2;
/// Implements a64 ir sub (no args) -> int.
fn a64_ir_sub() -> int ensures result == 3 = 3;
/// Implements a64 ir mul (no args) -> int.
fn a64_ir_mul() -> int ensures result == 4 = 4;
/// Implements a64 ir cmp imm (no args) -> int.
fn a64_ir_cmp_imm() -> int ensures result == 5 = 5;
/// Reads/parses a64 ir load local (no args) -> int.
fn a64_ir_load_local() -> int ensures result == 6 = 6;
/// Writes/updates a64 ir store local (no args) -> int.
fn a64_ir_store_local() -> int ensures result == 7 = 7;
/// Writes/updates a64 ir write stdout (no args) -> int.
fn a64_ir_write_stdout() -> int ensures result == 8 = 8;
/// Reads/parses a64 ir read stdin (no args) -> int.
fn a64_ir_read_stdin() -> int ensures result == 9 = 9;
/// Implements a64 ir exit group (no args) -> int.
fn a64_ir_exit_group() -> int ensures result == 10 = 10;
/// Implements a64 ir call (no args) -> int.
fn a64_ir_call() -> int ensures result == 11 = 11;
/// Implements a64 ir ret (no args) -> int.
fn a64_ir_ret() -> int ensures result == 12 = 12;

// AAPCS64 condition codes for b.cond
/// Checks predicate a64 cond eq (no args) -> int.
fn a64_cond_eq() -> int ensures result == 0 = 0;
/// Implements a64 cond ne (no args) -> int.
fn a64_cond_ne() -> int ensures result == 1 = 1;
/// Implements a64 cond ge (no args) -> int.
fn a64_cond_ge() -> int ensures result == 10 = 10;
/// Implements a64 cond lt (no args) -> int.
fn a64_cond_lt() -> int ensures result == 11 = 11;
/// Implements a64 cond gt (no args) -> int.
fn a64_cond_gt() -> int ensures result == 12 = 12;
/// Implements a64 cond le (no args) -> int.
fn a64_cond_le() -> int ensures result == 13 = 13;

// AAPCS64 register classification helpers
/// Implements a64 is arg reg (1 arg) -> bool.
fn a64_is_arg_reg(r:int) -> bool ensures result == (r >= 0 && r <= 7) = r >= 0 && r <= 7;
/// Implements a64 is syscall reg (1 arg) -> bool.
fn a64_is_syscall_reg(r:int) -> bool ensures result == (r == 8) = r == 8;
/// Implements a64 is temp reg (1 arg) -> bool.
fn a64_is_temp_reg(r:int) -> bool ensures result == (r >= 9 && r <= 15) = r >= 9 && r <= 15;
/// Implements a64 is callee saved (1 arg) -> bool.
fn a64_is_callee_saved(r:int) -> bool ensures result == (r >= 19 && r <= 28) = r >= 19 && r <= 28;
/// Implements a64 is reserved reg (1 arg) -> bool.
fn a64_is_reserved_reg(r:int) -> bool ensures result == (r == 18 || r == 29 || r == 30) = r == 18 || r == 29 || r == 30;

// -----------------------------------------------------------------------------
// Fixed-width (32-bit LE) A64 instruction encoders
// -----------------------------------------------------------------------------

/// Implements a64 movz x (2 args) -> int.
fn a64_movz_x(rd:int, imm16:int) -> int
  requires rd >= 0 && rd <= 31 && imm16 >= 0 && imm16 <= 65535
  = 3531603968 + imm16 * 32 + rd;  // 0xD2800000

/// Implements a64 mov x reg (2 args) -> int.
fn a64_mov_x_reg(rd:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rm >= 0 && rm <= 31
  = 2852127712 + rm * 65536 + rd;  // 0xAA0003E0: ORR Xd, XZR, Xm

/// Implements a64 add x (3 args) -> int.
fn a64_add_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 2332033024 + rm * 65536 + rn * 32 + rd;  // 0x8B000000

/// Implements a64 add x imm (3 args) -> int.
fn a64_add_x_imm(rd:int, rn:int, imm12:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 2432696320 + imm12 * 1024 + rn * 32 + rd;  // 0x91000000

/// Implements a64 sub x (3 args) -> int.
fn a64_sub_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 3405774848 + rm * 65536 + rn * 32 + rd;  // 0xCB000000

/// Implements a64 sub x imm (3 args) -> int.
fn a64_sub_x_imm(rd:int, rn:int, imm12:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 3506438144 + imm12 * 1024 + rn * 32 + rd;  // 0xD1000000

/// Implements a64 mul x (3 args) -> int.
fn a64_mul_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 2600499200 + rm * 65536 + rn * 32 + rd;  // 0x9B007C00

/// Implements a64 cmp x (2 args) -> int.
fn a64_cmp_x(rn:int, rm:int) -> int
  requires rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 3942645791 + rm * 65536 + rn * 32;  // 0xEB00001F

/// Implements a64 cmp x imm (2 args) -> int.
fn a64_cmp_x_imm(rn:int, imm12:int) -> int
  requires rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 4043309087 + imm12 * 1024 + rn * 32;  // 0xF100001F

// Stack frame allocation & 64-bit unsigned-offset local slots (SP = reg 31)
/// Implements a64 sub sp imm (1 arg) -> int.
fn a64_sub_sp_imm(bytes:int) -> int
  requires bytes >= 0 && bytes <= 4095 && bytes % 16 == 0
  = a64_sub_x_imm(31, 31, bytes);

/// Implements a64 add sp imm (1 arg) -> int.
fn a64_add_sp_imm(bytes:int) -> int
  requires bytes >= 0 && bytes <= 4095 && bytes % 16 == 0
  = a64_add_x_imm(31, 31, bytes);

/// Implements a64 str x uoff (3 args) -> int.
fn a64_str_x_uoff(rt:int, rn:int, offset_bytes:int) -> int
  requires rt >= 0 && rt <= 31 && rn >= 0 && rn <= 31 && offset_bytes >= 0 && offset_bytes % 8 == 0
  = 4177526784 + (offset_bytes / 8) * 1024 + rn * 32 + rt;  // 0xF9000000

/// Implements a64 ldr x uoff (3 args) -> int.
fn a64_ldr_x_uoff(rt:int, rn:int, offset_bytes:int) -> int
  requires rt >= 0 && rt <= 31 && rn >= 0 && rn <= 31 && offset_bytes >= 0 && offset_bytes % 8 == 0
  = 4181721088 + (offset_bytes / 8) * 1024 + rn * 32 + rt;  // 0xF9400000

// Control flow / branches (word-scaled, supports negative back-edge via 2's complement)
/// Implements a64 b cond rel (2 args) -> int.
fn a64_b_cond_rel(cond:int, signed_words:int) -> int
  requires cond >= 0 && cond <= 15
  = 1409286144 + ((signed_words & 524287) * 32) + cond;  // 0x54000000

/// Implements a64 b rel (1 arg) -> int.
fn a64_b_rel(signed_words:int) -> int
  = 335544320 + (signed_words & 67108863);  // 0x14000000

/// Implements a64 bl (1 arg) -> int.
fn a64_bl(imm26_words:int) -> int
  requires imm26_words >= 0 && imm26_words <= 67108863
  = 2483027968 + imm26_words;  // 0x94000000

// Function prologue / epilogue (AAPCS64 16-byte stack frame)
/// Implements a64 stp fp lr pre (no args) -> int.
fn a64_stp_fp_lr_pre() -> int ensures result == 2847898621 = 2847898621;   // 0xA9BF7BFD
/// Implements a64 mov fp sp (no args) -> int.
fn a64_mov_fp_sp() -> int ensures result == 2432697341 = 2432697341;       // 0x910003FD
/// Implements a64 ldp fp lr post (no args) -> int.
fn a64_ldp_fp_lr_post() -> int ensures result == 2831252477 = 2831252477;  // 0xA8C17BFD
/// Implements a64 ret (no args) -> int.
fn a64_ret() -> int ensures result == 3596551104 = 3596551104;             // 0xD65F03C0

// System / barrier
/// Implements a64 svc0 (no args) -> int.
fn a64_svc0() -> int ensures result == 3556769793 = 3556769793;  // 0xD4000001
/// Implements a64 brk0 (no args) -> int.
fn a64_brk0() -> int ensures result == 3558866944 = 3558866944;  // 0xD4200000
/// Implements a64 nop (no args) -> int.
fn a64_nop() -> int ensures result == 3573751839 = 3573751839;   // 0xD503201F

// Minimal static ELF64 header + single PT_LOAD phdr (width, value) pair table
/// Implements a64 elf header (1 arg) -> ints.
fn a64_elf_header(size:int) -> ints
  ensures result == ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,183,4,1,8,4194424,8,64,8,0,4,0,2,64,2,56,2,1,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,65536);

// 4-instruction _start payload (16 bytes): mov x0, #status; mov x8, #94; svc #0; brk #0
/// Implements a64 exit stub len (no args) -> int.
fn a64_exit_stub_len() -> int ensures result == 16 = 16;
/// Implements a64 exit stub words (1 arg) -> ints.
fn a64_exit_stub_words(status:int) -> ints
  requires status >= 0 && status <= 255
  = ints(a64_movz_x(0, status), a64_movz_x(8, 94), a64_svc0(), a64_brk0());

/// Implements a64 minimal elf size (no args) -> int.
fn a64_minimal_elf_size() -> int ensures result == 136 = 136;

// --- Direct AArch64 effect-contract seccomp-BPF lowering ---
// Effect bits match src/selfhost/record-elf-linker.gs el_seccomp_filter_caps:
//   allow_time, allow_fs_ro, allow_fs_rw, allow_net_tcp, allow_mem, allow_fs_dir, allow_proc

/// Reads/parses a64 sys read (no args) -> int.
fn a64_sys_read() -> int ensures result == 63 = 63;
/// Writes/updates a64 sys write (no args) -> int.
fn a64_sys_write() -> int ensures result == 64 = 64;
/// Implements a64 sys exit (no args) -> int.
fn a64_sys_exit() -> int ensures result == 93 = 93;
/// Implements a64 sys exit group (no args) -> int.
fn a64_sys_exit_group() -> int ensures result == 94 = 94;
/// Implements a64 sys clock gettime (no args) -> int.
fn a64_sys_clock_gettime() -> int ensures result == 113 = 113;
/// Implements a64 sys nanosleep (no args) -> int.
fn a64_sys_nanosleep() -> int ensures result == 101 = 101;
/// Implements a64 sys getrandom (no args) -> int.
fn a64_sys_getrandom() -> int ensures result == 278 = 278;
/// Implements a64 sys openat (no args) -> int.
fn a64_sys_openat() -> int ensures result == 56 = 56;
/// Implements a64 sys close (no args) -> int.
fn a64_sys_close() -> int ensures result == 57 = 57;
/// Implements a64 sys fstat (no args) -> int.
fn a64_sys_fstat() -> int ensures result == 80 = 80;
/// Implements a64 sys lseek (no args) -> int.
fn a64_sys_lseek() -> int ensures result == 62 = 62;
/// Implements a64 sys fsync (no args) -> int.
fn a64_sys_fsync() -> int ensures result == 82 = 82;
/// Returns the AArch64 Linux syscall number for statfs (43).
fn a64_sys_statfs() -> int ensures result == 43 = 43;
/// Returns the AArch64 Linux syscall number for readlinkat (78).
fn a64_sys_readlinkat() -> int ensures result == 78 = 78;
/// Implements a64 sys ftruncate (no args) -> int.
fn a64_sys_ftruncate() -> int ensures result == 46 = 46;
/// Implements a64 sys renameat2 (no args) -> int.
fn a64_sys_renameat2() -> int ensures result == 276 = 276;
/// Implements a64 sys socket (no args) -> int.
fn a64_sys_socket() -> int ensures result == 198 = 198;
/// Implements a64 sys bind (no args) -> int.
fn a64_sys_bind() -> int ensures result == 200 = 200;
/// Implements a64 sys listen (no args) -> int.
fn a64_sys_listen() -> int ensures result == 201 = 201;
/// Implements a64 sys accept (no args) -> int.
fn a64_sys_accept() -> int ensures result == 202 = 202;
/// Implements a64 sys connect (no args) -> int.
fn a64_sys_connect() -> int ensures result == 203 = 203;
/// Implements a64 sys sendto (no args) -> int.
fn a64_sys_sendto() -> int ensures result == 206 = 206;
/// Implements a64 sys recvfrom (no args) -> int.
fn a64_sys_recvfrom() -> int ensures result == 207 = 207;
/// Implements a64 sys mmap (no args) -> int.
fn a64_sys_mmap() -> int ensures result == 222 = 222;
/// Implements a64 sys munmap (no args) -> int.
fn a64_sys_munmap() -> int ensures result == 215 = 215;
/// Implements a64 sys brk (no args) -> int.
fn a64_sys_brk() -> int ensures result == 214 = 214;
/// Implements a64 sys getdents64 (no args) -> int.
fn a64_sys_getdents64() -> int ensures result == 61 = 61;
/// Implements a64 sys clone (no args) -> int.
fn a64_sys_clone() -> int ensures result == 220 = 220;
/// Implements a64 sys execve (no args) -> int.
fn a64_sys_execve() -> int ensures result == 221 = 221;
/// Implements a64 sys wait4 (no args) -> int.
fn a64_sys_wait4() -> int ensures result == 260 = 260;
/// Implements a64 sys pipe2 (no args) -> int.
fn a64_sys_pipe2() -> int ensures result == 59 = 59;

// Exact cBPF instruction count for an AArch64 effect-contract seccomp filter.
// Matches multiarch_seccomp_gate.gs: 4 (prologue) + 4*2 (base) + 2*effect_syscalls + 1 (kill default).
/// Implements a64 seccomp insn count (bitmask caps: bit0=time,1=fs_ro,2=fs_rw,3=net_tcp,4=mem,5=fs_dir,6=proc) -> int.
fn a64_seccomp_insn_count(caps:int) -> int =
  let allow_time = (caps & 1) in
  let allow_fs_ro = (caps & 2) in
  let allow_fs_rw = (caps & 4) in
  let allow_net_tcp = (caps & 8) in
  let allow_mem = (caps & 16) in
  let allow_fs_dir = (caps & 32) in
  let allow_proc = (caps & 64) in
  let e_fs = (allow_fs_ro != 0 || allow_fs_rw != 0) ? 1 : 0 in
  13
  + ((allow_time != 0) ? 6 : 0)
  + ((e_fs != 0) ? 12 : 0)
  + ((allow_fs_rw != 0) ? 6 : 0)
  + ((allow_net_tcp != 0) ? 14 : 0)
  + ((allow_mem != 0) ? 6 : 0)
  + ((allow_fs_dir != 0) ? 2 : 0)
  + ((allow_proc != 0) ? 8 : 0);

// Low-level cBPF sock_filter (8-byte LE: u16 code, u8 jt, u8 jf, u32 k) buffer emitter.
/// Writes byte v into AArch64 BPF buffer b at offset o.
effect(mmap) fn a64_bpf_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Emits one 8-byte classic BPF instruction at index idx.
effect(mmap) fn a64_bpf_ins(p:int, idx:int, op:int, jt:int, jf:int, k:int) -> int =
  let o = idx * 8 in
  let _0 = a64_bpf_sb(p, o,     op & 255) in
  let _1 = a64_bpf_sb(p, o + 1, (op >> 8) & 255) in
  let _2 = a64_bpf_sb(p, o + 2, jt & 255) in
  let _3 = a64_bpf_sb(p, o + 3, jf & 255) in
  let _4 = a64_bpf_sb(p, o + 4, k & 255) in
  let _5 = a64_bpf_sb(p, o + 5, (k >> 8) & 255) in
  let _6 = a64_bpf_sb(p, o + 6, (k >> 16) & 255) in
  let _7 = a64_bpf_sb(p, o + 7, (k >> 24) & 255) in
  idx + 1 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// Emits a BPF rule allowing syscall number nr.
effect(mmap) fn a64_bpf_allow(p:int, idx:int, nr:int) -> int =
  let i1 = a64_bpf_ins(p, idx, 21, 0, 1, nr) in
  a64_bpf_ins(p, i1, 6, 0, 0, a64_seccomp_ret_allow());

/// Conditionally emits a BPF allow rule for syscall nr when en is set.
effect(mmap) fn a64_bpf_allow_opt(p:int, idx:int, en:int, nr:int) -> int =
  (en != 0) ? a64_bpf_allow(p, idx, nr) : idx;

// Emits a complete, fail-closed Linux AArch64 seccomp-BPF policy into buffer p.
// Returns total instruction count (equals a64_seccomp_insn_count).
/// Implements a64 seccomp filter caps (p, bitmask caps: bit0=time,1=fs_ro,2=fs_rw,3=net_tcp,4=mem,5=fs_dir,6=proc) -> int.
effect(mmap)
fn a64_seccomp_filter_caps(p:int, caps:int) -> int =
  let allow_time = (caps & 1) in
  let allow_fs_ro = (caps & 2) in
  let allow_fs_rw = (caps & 4) in
  let allow_net_tcp = (caps & 8) in
  let allow_mem = (caps & 16) in
  let allow_fs_dir = (caps & 32) in
  let allow_proc = (caps & 64) in
  let e_fs = (allow_fs_ro != 0 || allow_fs_rw != 0) ? 1 : 0 in
  let i0 = a64_bpf_ins(p, 0,  32, 0, 0, 4) in
  let i1 = a64_bpf_ins(p, i0, 21, 1, 0, a64_audit_arch_aarch64()) in
  let i2 = a64_bpf_ins(p, i1, 6,  0, 0, a64_seccomp_ret_kill_process()) in
  let i3 = a64_bpf_ins(p, i2, 32, 0, 0, 0) in
  let i4 = a64_bpf_allow(p, i3, a64_sys_read()) in
  let i5 = a64_bpf_allow(p, i4, a64_sys_write()) in
  let i6 = a64_bpf_allow(p, i5, a64_sys_exit()) in
  let i7 = a64_bpf_allow(p, i6, a64_sys_exit_group()) in
  let t0 = a64_bpf_allow_opt(p, i7, allow_time, a64_sys_clock_gettime()) in
  let t1 = a64_bpf_allow_opt(p, t0, allow_time, a64_sys_nanosleep()) in
  let t2 = a64_bpf_allow_opt(p, t1, allow_time, a64_sys_getrandom()) in
  let f0 = a64_bpf_allow_opt(p, t2, e_fs, a64_sys_openat()) in
  let f1 = a64_bpf_allow_opt(p, f0, e_fs, a64_sys_close()) in
  let f2 = a64_bpf_allow_opt(p, f1, e_fs, a64_sys_fstat()) in
  let f3 = a64_bpf_allow_opt(p, f2, e_fs, a64_sys_lseek()) in
  let f4 = a64_bpf_allow_opt(p, f3, e_fs, a64_sys_statfs()) in
  let f5 = a64_bpf_allow_opt(p, f4, e_fs, a64_sys_readlinkat()) in
  let w0 = a64_bpf_allow_opt(p, f5, allow_fs_rw, a64_sys_fsync()) in
  let w1 = a64_bpf_allow_opt(p, w0, allow_fs_rw, a64_sys_ftruncate()) in
  let w2 = a64_bpf_allow_opt(p, w1, allow_fs_rw, a64_sys_renameat2()) in
  let n0 = a64_bpf_allow_opt(p, w2, allow_net_tcp, a64_sys_socket()) in
  let n1 = a64_bpf_allow_opt(p, n0, allow_net_tcp, a64_sys_connect()) in
  let n2 = a64_bpf_allow_opt(p, n1, allow_net_tcp, a64_sys_accept()) in
  let n3 = a64_bpf_allow_opt(p, n2, allow_net_tcp, a64_sys_bind()) in
  let n4 = a64_bpf_allow_opt(p, n3, allow_net_tcp, a64_sys_listen()) in
  let n5 = a64_bpf_allow_opt(p, n4, allow_net_tcp, a64_sys_sendto()) in
  let n6 = a64_bpf_allow_opt(p, n5, allow_net_tcp, a64_sys_recvfrom()) in
  let m0 = a64_bpf_allow_opt(p, n6, allow_mem, a64_sys_mmap()) in
  let m1 = a64_bpf_allow_opt(p, m0, allow_mem, a64_sys_munmap()) in
  let m2 = a64_bpf_allow_opt(p, m1, allow_mem, a64_sys_brk()) in
  let d0 = a64_bpf_allow_opt(p, m2, allow_fs_dir, a64_sys_getdents64()) in
  let r0 = a64_bpf_allow_opt(p, d0, allow_proc, a64_sys_clone()) in
  let r1 = a64_bpf_allow_opt(p, r0, allow_proc, a64_sys_execve()) in
  let r2 = a64_bpf_allow_opt(p, r1, allow_proc, a64_sys_wait4()) in
  let r3 = a64_bpf_allow_opt(p, r2, allow_proc, a64_sys_pipe2()) in
  a64_bpf_ins(p, r3, 6, 0, 0, a64_seccomp_ret_kill_process());

// -----------------------------------------------------------------------------
// Direct AArch64 seccomp-BPF fail-closed startup prologue (zero-libc)
// -----------------------------------------------------------------------------

/// Implements a64 movk x (3 args) -> int.
fn a64_movk_x(rd:int, imm16:int, hw:int) -> int
  requires rd >= 0 && rd <= 31 && imm16 >= 0 && imm16 <= 65535 && hw >= 0 && hw <= 3
  = 4068474880 + hw * 2097152 + imm16 * 32 + rd;  // 0xF2800000

/// Implements a64 cbnz x (2 args) -> int.
fn a64_cbnz_x(rt:int, signed_words:int) -> int
  requires rt >= 0 && rt <= 31
  = 3036676096 + (signed_words & 524287) * 32 + rt;  // 0xB5000000

/// Writes a 32-bit little-endian integer v into buffer b at offset o.
effect(mmap) fn a64_emit_u32_le(b:int, o:int, v:int) -> int =
  let _0 = a64_bpf_sb(b, o,     v & 255) in
  let _1 = a64_bpf_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = a64_bpf_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = a64_bpf_sb(b, o + 3, (v >> 24) & 255) in
  o + 4 + ((_0 + _1 + _2 + _3) & 0);

/// Writes a 64-bit little-endian integer v into buffer b at offset o.
effect(mmap) fn a64_emit_u64_le(b:int, o:int, v:int) -> int =
  let o1 = a64_emit_u32_le(b, o, v & 4294967295) in
  a64_emit_u32_le(b, o1, (v >> 32) & 4294967295);

// Emits Linux 64-bit LE struct sock_fprog (16 bytes: u16 len, 6B pad, u64 filter_ptr).
/// Emits Linux sock_fprog structure pointing to BPF filter at filt_va.
effect(mmap) fn a64_sock_fprog_emit(b:int, off:int, insn_count:int, filt_va:int) -> int =
  let _0 = a64_bpf_sb(b, off,     insn_count & 255) in
  let _1 = a64_bpf_sb(b, off + 1, (insn_count >> 8) & 255) in
  let _2 = a64_bpf_sb(b, off + 2, 0) in
  let _3 = a64_bpf_sb(b, off + 3, 0) in
  let _4 = a64_bpf_sb(b, off + 4, 0) in
  let _5 = a64_bpf_sb(b, off + 5, 0) in
  let _6 = a64_bpf_sb(b, off + 6, 0) in
  let _7 = a64_bpf_sb(b, off + 7, 0) in
  let _p = a64_emit_u64_le(b, off + 8, filt_va) in
  _p + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// Self-contained fail-closed startup prologue: 22 A64 instructions (88 bytes).
// [0..7]   prctl(PR_SET_NO_NEW_PRIVS=38, 1, 0, 0, 0) -> cbnz x0, fail_prctl ([16])
// [8..15]  seccomp(SECCOMP_SET_MODE_FILTER=1, 0, &fprog) -> cbnz x0, fail_seccomp ([19]); b +7 ([22])
// [16..18] fail_prctl:   exit_group(fail_prctl_exit)
// [19..21] fail_seccomp: exit_group(fail_seccomp_exit)
/// Implements a64 seccomp prologue words (no args) -> int.
fn a64_seccomp_prologue_words() -> int ensures result == 22 = 22;

/// Writes/updates a64 seccomp prologue emit (5 args) -> int.
effect(mmap)
fn a64_seccomp_prologue_emit(b:int, off:int, fprog_va:int, fail_prctl_exit:int, fail_seccomp_exit:int) -> int =
  let o0  = a64_emit_u32_le(b, off, a64_movz_x(0, a64_pr_set_no_new_privs())) in
  let o1  = a64_emit_u32_le(b, o0,  a64_movz_x(1, 1)) in
  let o2  = a64_emit_u32_le(b, o1,  a64_movz_x(2, 0)) in
  let o3  = a64_emit_u32_le(b, o2,  a64_movz_x(3, 0)) in
  let o4  = a64_emit_u32_le(b, o3,  a64_movz_x(4, 0)) in
  let o5  = a64_emit_u32_le(b, o4,  a64_movz_x(8, a64_sys_prctl())) in
  let o6  = a64_emit_u32_le(b, o5,  3556769793) in  // svc #0 (0xD4000001)
  let o7  = a64_emit_u32_le(b, o6,  a64_cbnz_x(0, 9)) in
  let o8  = a64_emit_u32_le(b, o7,  a64_movz_x(0, a64_seccomp_set_mode_filter())) in
  let o9  = a64_emit_u32_le(b, o8,  a64_movz_x(1, 0)) in
  let o10 = a64_emit_u32_le(b, o9,  a64_movz_x(2, fprog_va & 65535)) in
  let o11 = a64_emit_u32_le(b, o10, a64_movk_x(2, (fprog_va >> 16) & 65535, 1)) in
  let o12 = a64_emit_u32_le(b, o11, a64_movz_x(8, a64_sys_seccomp())) in
  let o13 = a64_emit_u32_le(b, o12, 3556769793) in  // svc #0 (0xD4000001)
  let o14 = a64_emit_u32_le(b, o13, a64_cbnz_x(0, 5)) in
  let o15 = a64_emit_u32_le(b, o14, a64_b_rel(7)) in
  let o16 = a64_emit_u32_le(b, o15, a64_movz_x(0, fail_prctl_exit & 65535)) in
  let o17 = a64_emit_u32_le(b, o16, a64_movz_x(8, a64_sys_exit_group())) in
  let o18 = a64_emit_u32_le(b, o17, 3556769793) in  // svc #0 (0xD4000001)
  let o19 = a64_emit_u32_le(b, o18, a64_movz_x(0, fail_seccomp_exit & 65535)) in
  let o20 = a64_emit_u32_le(b, o19, a64_movz_x(8, a64_sys_exit_group())) in
  a64_emit_u32_le(b, o20, 3556769793);              // svc #0 (0xD4000001)
