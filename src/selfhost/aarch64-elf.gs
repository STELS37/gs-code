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

fn a64_em_aarch64() -> int ensures result == 183 = 183;
fn a64_audit_arch_aarch64() -> int ensures result == 3221225655 = 3221225655;  // 0xC00000B7
fn a64_elf_class64() -> int ensures result == 2 = 2;
fn a64_elf_data2lsb() -> int ensures result == 1 = 1;
fn a64_elf_et_exec() -> int ensures result == 2 = 2;
fn a64_pt_load() -> int ensures result == 1 = 1;
fn a64_pf_rx() -> int ensures result == 5 = 5;
fn a64_base_vaddr() -> int ensures result == 4194304 = 4194304;
fn a64_ehdr_size() -> int ensures result == 64 = 64;
fn a64_phdr_size() -> int ensures result == 56 = 56;
fn a64_entry_offset() -> int ensures result == 120 = 120;
fn a64_page_align() -> int ensures result == 65536 = 65536;
fn a64_sp_align() -> int ensures result == 16 = 16;

// Linux aarch64 syscall numbers (include/uapi/asm-generic/unistd.h)
fn a64_sys_epoll_create1() -> int ensures result == 20 = 20;
fn a64_sys_epoll_ctl() -> int ensures result == 21 = 21;
fn a64_sys_epoll_pwait() -> int ensures result == 22 = 22;
fn a64_sys_openat() -> int ensures result == 56 = 56;
fn a64_sys_close() -> int ensures result == 57 = 57;
fn a64_sys_pipe2() -> int ensures result == 59 = 59;
fn a64_sys_read() -> int ensures result == 63 = 63;
fn a64_sys_write() -> int ensures result == 64 = 64;
fn a64_sys_exit() -> int ensures result == 93 = 93;
fn a64_sys_exit_group() -> int ensures result == 94 = 94;
fn a64_sys_clock_gettime() -> int ensures result == 113 = 113;
fn a64_sys_prctl() -> int ensures result == 167 = 167;
fn a64_sys_brk() -> int ensures result == 214 = 214;
fn a64_sys_munmap() -> int ensures result == 215 = 215;
fn a64_sys_clone() -> int ensures result == 220 = 220;
fn a64_sys_execve() -> int ensures result == 221 = 221;
fn a64_sys_mmap() -> int ensures result == 222 = 222;
fn a64_sys_wait4() -> int ensures result == 260 = 260;
fn a64_sys_seccomp() -> int ensures result == 277 = 277;

// Seccomp-BPF constants
fn a64_pr_set_no_new_privs() -> int ensures result == 38 = 38;
fn a64_seccomp_set_mode_filter() -> int ensures result == 1 = 1;
fn a64_seccomp_ret_allow() -> int ensures result == 2147418112 = 2147418112;        // 0x7FFF0000
fn a64_seccomp_ret_kill_process() -> int ensures result == 2147483648 = 2147483648; // 0x80000000

// IR-to-A64 opcode IDs
fn a64_ir_mov_imm() -> int ensures result == 1 = 1;
fn a64_ir_add() -> int ensures result == 2 = 2;
fn a64_ir_sub() -> int ensures result == 3 = 3;
fn a64_ir_mul() -> int ensures result == 4 = 4;
fn a64_ir_cmp_imm() -> int ensures result == 5 = 5;
fn a64_ir_load_local() -> int ensures result == 6 = 6;
fn a64_ir_store_local() -> int ensures result == 7 = 7;
fn a64_ir_write_stdout() -> int ensures result == 8 = 8;
fn a64_ir_read_stdin() -> int ensures result == 9 = 9;
fn a64_ir_exit_group() -> int ensures result == 10 = 10;
fn a64_ir_call() -> int ensures result == 11 = 11;
fn a64_ir_ret() -> int ensures result == 12 = 12;

// AAPCS64 condition codes for b.cond
fn a64_cond_eq() -> int ensures result == 0 = 0;
fn a64_cond_ne() -> int ensures result == 1 = 1;
fn a64_cond_ge() -> int ensures result == 10 = 10;
fn a64_cond_lt() -> int ensures result == 11 = 11;
fn a64_cond_gt() -> int ensures result == 12 = 12;
fn a64_cond_le() -> int ensures result == 13 = 13;

// AAPCS64 register classification helpers
fn a64_is_arg_reg(r:int) -> bool ensures result == (r >= 0 && r <= 7) = r >= 0 && r <= 7;
fn a64_is_syscall_reg(r:int) -> bool ensures result == (r == 8) = r == 8;
fn a64_is_temp_reg(r:int) -> bool ensures result == (r >= 9 && r <= 15) = r >= 9 && r <= 15;
fn a64_is_callee_saved(r:int) -> bool ensures result == (r >= 19 && r <= 28) = r >= 19 && r <= 28;
fn a64_is_reserved_reg(r:int) -> bool ensures result == (r == 18 || r == 29 || r == 30) = r == 18 || r == 29 || r == 30;

// -----------------------------------------------------------------------------
// Fixed-width (32-bit LE) A64 instruction encoders
// -----------------------------------------------------------------------------

fn a64_movz_x(rd:int, imm16:int) -> int
  requires rd >= 0 && rd <= 31 && imm16 >= 0 && imm16 <= 65535
  = 3531603968 + imm16 * 32 + rd;  // 0xD2800000

fn a64_mov_x_reg(rd:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rm >= 0 && rm <= 31
  = 2852127712 + rm * 65536 + rd;  // 0xAA0003E0: ORR Xd, XZR, Xm

fn a64_add_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 2332033024 + rm * 65536 + rn * 32 + rd;  // 0x8B000000

fn a64_add_x_imm(rd:int, rn:int, imm12:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 2432696320 + imm12 * 1024 + rn * 32 + rd;  // 0x91000000

fn a64_sub_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 3405774848 + rm * 65536 + rn * 32 + rd;  // 0xCB000000

fn a64_sub_x_imm(rd:int, rn:int, imm12:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 3506438144 + imm12 * 1024 + rn * 32 + rd;  // 0xD1000000

fn a64_mul_x(rd:int, rn:int, rm:int) -> int
  requires rd >= 0 && rd <= 31 && rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 2600499200 + rm * 65536 + rn * 32 + rd;  // 0x9B007C00

fn a64_cmp_x(rn:int, rm:int) -> int
  requires rn >= 0 && rn <= 31 && rm >= 0 && rm <= 31
  = 3942645791 + rm * 65536 + rn * 32;  // 0xEB00001F

fn a64_cmp_x_imm(rn:int, imm12:int) -> int
  requires rn >= 0 && rn <= 31 && imm12 >= 0 && imm12 <= 4095
  = 4043309087 + imm12 * 1024 + rn * 32;  // 0xF100001F

// Stack frame allocation & 64-bit unsigned-offset local slots (SP = reg 31)
fn a64_sub_sp_imm(bytes:int) -> int
  requires bytes >= 0 && bytes <= 4095 && bytes % 16 == 0
  = a64_sub_x_imm(31, 31, bytes);

fn a64_add_sp_imm(bytes:int) -> int
  requires bytes >= 0 && bytes <= 4095 && bytes % 16 == 0
  = a64_add_x_imm(31, 31, bytes);

fn a64_str_x_uoff(rt:int, rn:int, offset_bytes:int) -> int
  requires rt >= 0 && rt <= 31 && rn >= 0 && rn <= 31 && offset_bytes >= 0 && offset_bytes % 8 == 0
  = 4177526784 + (offset_bytes / 8) * 1024 + rn * 32 + rt;  // 0xF9000000

fn a64_ldr_x_uoff(rt:int, rn:int, offset_bytes:int) -> int
  requires rt >= 0 && rt <= 31 && rn >= 0 && rn <= 31 && offset_bytes >= 0 && offset_bytes % 8 == 0
  = 4181721088 + (offset_bytes / 8) * 1024 + rn * 32 + rt;  // 0xF9400000

// Control flow / branches (word-scaled, supports negative back-edge via 2's complement)
fn a64_b_cond_rel(cond:int, signed_words:int) -> int
  requires cond >= 0 && cond <= 15
  = 1409286144 + ((signed_words & 524287) * 32) + cond;  // 0x54000000

fn a64_b_rel(signed_words:int) -> int
  = 335544320 + (signed_words & 67108863);  // 0x14000000

fn a64_bl(imm26_words:int) -> int
  requires imm26_words >= 0 && imm26_words <= 67108863
  = 2483027968 + imm26_words;  // 0x94000000

// Function prologue / epilogue (AAPCS64 16-byte stack frame)
fn a64_stp_fp_lr_pre() -> int ensures result == 2847898621 = 2847898621;   // 0xA9BF7BFD
fn a64_mov_fp_sp() -> int ensures result == 2432697341 = 2432697341;       // 0x910003FD
fn a64_ldp_fp_lr_post() -> int ensures result == 2831252477 = 2831252477;  // 0xA8C17BFD
fn a64_ret() -> int ensures result == 3596551104 = 3596551104;             // 0xD65F03C0

// System / barrier
fn a64_svc0() -> int ensures result == 3556769793 = 3556769793;  // 0xD4000001
fn a64_brk0() -> int ensures result == 3558866944 = 3558866944;  // 0xD4200000
fn a64_nop() -> int ensures result == 3573751839 = 3573751839;   // 0xD503201F

// Minimal static ELF64 header + single PT_LOAD phdr (width, value) pair table
fn a64_elf_header(size:int) -> ints
  ensures result == ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,183,4,1,8,4194424,8,64,8,0,4,0,2,64,2,56,2,1,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,65536);

// 4-instruction _start payload (16 bytes): mov x0, #status; mov x8, #94; svc #0; brk #0
fn a64_exit_stub_len() -> int ensures result == 16 = 16;
fn a64_exit_stub_words(status:int) -> ints
  requires status >= 0 && status <= 255
  = ints(a64_movz_x(0, status), a64_movz_x(8, 94), a64_svc0(), a64_brk0());

fn a64_minimal_elf_size() -> int ensures result == 136 = 136;
