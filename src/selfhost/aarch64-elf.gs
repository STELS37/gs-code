// Linux aarch64 (ARM64) static ELF64 backend design and minimal emitter scaffold.
// Zero-libc, little-endian, AAPCS64 register/ABI definitions, asm-generic Linux
// syscall numbers, and deterministic 136-byte ELF64 exit emitter.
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
fn a64_sys_io_epoll_create1() -> int ensures result == 20 = 20;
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

// AAPCS64 register classification helpers
fn a64_is_arg_reg(r:int) -> bool ensures result == (r >= 0 && r <= 7) = r >= 0 && r <= 7;
fn a64_is_syscall_reg(r:int) -> bool ensures result == (r == 8) = r == 8;
fn a64_is_temp_reg(r:int) -> bool ensures result == (r >= 9 && r <= 15) = r >= 9 && r <= 15;
fn a64_is_callee_saved(r:int) -> bool ensures result == (r >= 19 && r <= 28) = r >= 19 && r <= 28;
fn a64_is_reserved_reg(r:int) -> bool ensures result == (r == 18 || r == 29 || r == 30) = r == 18 || r == 29 || r == 30;

// Minimal fixed-width (32-bit LE) A64 instruction encoders
// MOVZ Xd, #imm16, LSL #0 : 0xD2800000 | ((imm16 & 0xFFFF) << 5) | (rd & 0x1F)
fn a64_movz_x(rd:int, imm16:int) -> int
  requires rd >= 0 && rd <= 31 && imm16 >= 0 && imm16 <= 65535
  = 3531603968 + imm16 * 32 + rd;

fn a64_svc0() -> int ensures result == 3556769793 = 3556769793;  // 0xD4000001
fn a64_brk0() -> int ensures result == 3558866944 = 3558866944;  // 0xD4200000
fn a64_nop() -> int ensures result == 3573751839 = 3573751839;   // 0xD503201F
fn a64_ret() -> int ensures result == 3596551104 = 3596551104;   // 0xD65F03C0

// Minimal static ELF64 header + single PT_LOAD phdr (width, value) pair table
// Mirrors src/selfhost/elf.gs elf_header(size) with e_machine = 183 (EM_AARCH64),
// e_entry = 0x400078 (4194424 = base + 120), p_align = 65536.
fn a64_elf_header(size:int) -> ints
  ensures result == ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,183,4,1,8,4194424,8,64,8,0,4,0,2,64,2,56,2,1,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,65536);

// 4-instruction _start payload (16 bytes): mov x0, #status; mov x8, #93; svc #0; brk #0
fn a64_exit_stub_len() -> int ensures result == 16 = 16;
fn a64_exit_stub_words(status:int) -> ints
  requires status >= 0 && status <= 255
  = ints(a64_movz_x(0, status), a64_movz_x(8, 93), a64_svc0(), a64_brk0());

fn a64_minimal_elf_size() -> int ensures result == 136 = 136;
