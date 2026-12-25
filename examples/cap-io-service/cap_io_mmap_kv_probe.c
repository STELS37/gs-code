/* Freestanding zero-libc Linux x86_64 E2E probe for GS Capability I/O Runtime.
 * Build: gcc -nostdlib -static -Os -fno-stack-protector -fno-asynchronous-unwind-tables \
 *        examples/cap-io-service/cap_io_mmap_kv_probe.c -o cap_io_mmap_kv_probe.elf
 *
 * Modes (argv[1][0]):
 *   'k' : Positive mmap-KV + epoll + seccomp lockdown test (no PROT_EXEC). Exit 0 on PASS.
 *   'e' : Negative seccomp test: execve(59) must fail with -EPERM (-1). Exit 0 if blocked.
 *   'p' : Negative seccomp test: ptrace(101) must fail with -EPERM (-1). Exit 0 if blocked.
 *   's' : Negative seccomp test: socket(41) must fail with -EPERM (-1). Exit 0 if blocked.
 *   'o' : Negative seccomp test: openat(257) must fail with -EPERM (-1). Exit 0 if blocked.
 *   'x' : Negative seccomp test: mmap(PROT_READ|PROT_WRITE|PROT_EXEC) must fail with -EPERM (-1). Exit 0 if blocked.
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

struct sock_filter { u16 code; u8 jt; u8 jf; u32 k; };
struct sock_fprog  { u16 len; u8 pad[6]; struct sock_filter *filter; };

#define BPF_LD   0x00
#define BPF_W    0x00
#define BPF_ABS  0x20
#define BPF_JMP  0x05
#define BPF_JEQ  0x10
#define BPF_JSET 0x40
#define BPF_K    0x00
#define BPF_RET  0x06

#define SECCOMP_RET_ALLOW        0x7fff0000U
#define SECCOMP_RET_ERRNO_EPERM  0x00050001U /* SECCOMP_RET_ERRNO | EPERM(1) */
#define AUDIT_ARCH_X86_64        0xc000003eU

#define PR_SET_NO_NEW_PRIVS      38
#define SECCOMP_SET_MODE_FILTER  1

#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_mmap          9
#define SYS_munmap        11
#define SYS_socket        41
#define SYS_execve        59
#define SYS_exit_group    231
#define SYS_ptrace        101
#define SYS_prctl         157
#define SYS_openat        257
#define SYS_epoll_create1 291
#define SYS_seccomp       317

#define PROT_READ         1
#define PROT_WRITE        2
#define PROT_EXEC         4
#define MAP_PRIVATE       0x02
#define MAP_ANONYMOUS     0x20
#define EPOLL_CLOEXEC     0x80000

static inline i64 sys1(i64 n, i64 a) {
  i64 r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys2(i64 n, i64 a, i64 b) {
  i64 r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys3(i64 n, i64 a, i64 b, i64 c) {
  i64 r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys5(i64 n, i64 a, i64 b, i64 c, i64 d, i64 e) {
  i64 r;
  register i64 r10 __asm__("r10") = d;
  register i64 r8  __asm__("r8")  = e;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys6(i64 n, i64 a, i64 b, i64 c, i64 d, i64 e, i64 f) {
  i64 r;
  register i64 r10 __asm__("r10") = d;
  register i64 r8  __asm__("r8")  = e;
  register i64 r9  __asm__("r9")  = f;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
  return r;
}

static void write_str(const char *s) {
  u64 len = 0;
  while (s[len]) len++;
  (void)sys3(SYS_write, 1, (i64)s, (i64)len);
}

static int install_cap_pure_kv_filter(void) {
  /* Allow: read(0), write(1), close(3), munmap(11), epoll_create1(291), exit_group(231),
   * and mmap(9) ONLY when (prot & PROT_EXEC) == 0.
   * Everything else (execve, ptrace, socket, openat, bpf, mount, ...) returns -EPERM.
   */
  struct sock_filter filter[] = {
    /* 0 */ { BPF_LD | BPF_W | BPF_ABS, 0, 0, 4 },                       /* arch */
    /* 1 */ { BPF_JMP | BPF_JEQ | BPF_K, 1, 0, AUDIT_ARCH_X86_64 },
    /* 2 */ { BPF_RET | BPF_K, 0, 0, SECCOMP_RET_ERRNO_EPERM },
    /* 3 */ { BPF_LD | BPF_W | BPF_ABS, 0, 0, 0 },                       /* nr */
    /* 4 */ { BPF_JMP | BPF_JEQ | BPF_K, 9, 0, SYS_read },
    /* 5 */ { BPF_JMP | BPF_JEQ | BPF_K, 8, 0, SYS_write },
    /* 6 */ { BPF_JMP | BPF_JEQ | BPF_K, 7, 0, SYS_close },
    /* 7 */ { BPF_JMP | BPF_JEQ | BPF_K, 6, 0, SYS_munmap },
    /* 8 */ { BPF_JMP | BPF_JEQ | BPF_K, 5, 0, SYS_epoll_create1 },
    /* 9 */ { BPF_JMP | BPF_JEQ | BPF_K, 4, 0, SYS_exit_group },
    /* 10*/ { BPF_JMP | BPF_JEQ | BPF_K, 1, 0, SYS_mmap },
    /* 11*/ { BPF_RET | BPF_K, 0, 0, SECCOMP_RET_ERRNO_EPERM },
    /* 12*/ { BPF_LD | BPF_W | BPF_ABS, 0, 0, 32 },                      /* args[2] = prot */
    /* 13*/ { BPF_JMP | BPF_JSET | BPF_K, 1, 0, PROT_EXEC },
    /* 14*/ { BPF_RET | BPF_K, 0, 0, SECCOMP_RET_ALLOW },
    /* 15*/ { BPF_RET | BPF_K, 0, 0, SECCOMP_RET_ERRNO_EPERM },
  };
  struct sock_fprog prog;
  prog.len = (u16)(sizeof(filter) / sizeof(filter[0]));
  prog.pad[0] = prog.pad[1] = prog.pad[2] = prog.pad[3] = prog.pad[4] = prog.pad[5] = 0;
  prog.filter = filter;

  if (sys5(SYS_prctl, PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0) return -1;
  if (sys3(SYS_seccomp, SECCOMP_SET_MODE_FILTER, 0, (i64)&prog) != 0) return -1;
  return 0;
}

__attribute__((used)) int c_main(int argc, char **argv) {
  char mode = (argc > 1 && argv[1][0]) ? argv[1][0] : 'k';

  if (install_cap_pure_kv_filter() != 0) {
    write_str("ERR=SECCOMP_INSTALL_FAIL\n");
    return 10;
  }

  if (mode == 'k') {
    i64 epfd = sys1(SYS_epoll_create1, EPOLL_CLOEXEC);
    if (epfd < 0) { write_str("ERR=EPOLL_FAIL\n"); return 11; }

    i64 addr = sys6(SYS_mmap, 0, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (addr < 0) { write_str("ERR=MMAP_FAIL\n"); return 12; }

    volatile u64 *kv = (volatile u64 *)addr;
    const u64 k0 = 0x4753434150494f31ULL; /* "GSCAPIO1" */
    const u64 v0 = 0x000000000001020aULL; /* 66058 */
    kv[0] = k0;
    kv[1] = v0;
    if (kv[0] != k0 || kv[1] != v0) { write_str("ERR=KV_MISMATCH\n"); return 13; }

    if (sys2(SYS_munmap, addr, 4096) != 0) { write_str("ERR=MUNMAP_FAIL\n"); return 14; }
    if (sys1(SYS_close, epfd) != 0) { write_str("ERR=CLOSE_FAIL\n"); return 15; }
    write_str("OK=MMAP_KV_EPOLL_SECCOMP\n");
    return 0;
  }

  if (mode == 'e') {
    char *nullp = 0;
    i64 r = sys3(SYS_execve, (i64)"/bin/true", (i64)&nullp, (i64)&nullp);
    if (r == -1) { write_str("DENY=EXECVE_EPERM\n"); return 0; }
    write_str("ERR=EXECVE_NOT_BLOCKED\n");
    return 21;
  }
  if (mode == 'p') {
    i64 r = sys3(SYS_ptrace, 0, 0, 0);
    if (r == -1) { write_str("DENY=PTRACE_EPERM\n"); return 0; }
    write_str("ERR=PTRACE_NOT_BLOCKED\n");
    return 22;
  }
  if (mode == 's') {
    i64 r = sys3(SYS_socket, 2, 1, 0);
    if (r == -1) { write_str("DENY=SOCKET_EPERM\n"); return 0; }
    write_str("ERR=SOCKET_NOT_BLOCKED\n");
    return 23;
  }
  if (mode == 'o') {
    i64 r = sys3(SYS_openat, -100, (i64)"/etc/passwd", 0);
    if (r == -1) { write_str("DENY=OPENAT_EPERM\n"); return 0; }
    write_str("ERR=OPENAT_NOT_BLOCKED\n");
    return 24;
  }
  if (mode == 'x') {
    i64 r = sys6(SYS_mmap, 0, 4096, PROT_READ | PROT_WRITE | PROT_EXEC, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (r == -1) { write_str("DENY=PROT_EXEC_EPERM\n"); return 0; }
    write_str("ERR=PROT_EXEC_NOT_BLOCKED\n");
    return 25;
  }

  write_str("ERR=UNKNOWN_MODE\n");
  return 2;
}

__asm__(
  ".text\n"
  ".global _start\n"
  "_start:\n"
  "  xor %rbp, %rbp\n"
  "  mov (%rsp), %rdi\n"
  "  lea 8(%rsp), %rsi\n"
  "  and $-16, %rsp\n"
  "  call c_main\n"
  "  mov %rax, %rdi\n"
  "  mov $231, %eax\n"
  "  syscall\n"
);
