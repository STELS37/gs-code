/* Freestanding zero-libc self-contained seccomp-BPF harness.
 * Includes the auto-generated classic BPF filter header produced from
 * manifest.json by scripts/gs-cap-bpf-gen.sh and applies its own
 * PR_SET_NO_NEW_PRIVS + SECCOMP_SET_MODE_FILTER without any external launcher.
 */
#include "gs_cap_bpf_gen.h"

typedef unsigned long u64;
typedef long i64;

#define SYS_write         1
#define SYS_close         3
#define SYS_mmap          9
#define SYS_munmap        11
#define SYS_socket        41
#define SYS_execve        59
#define SYS_ptrace        101
#define SYS_openat        257
#define SYS_epoll_create1 291
#define SYS_bpf           321
#define SYS_exit_group    231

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

__attribute__((used)) int c_main(int argc, char **argv) {
  char mode = (argc > 1 && argv[1][0]) ? argv[1][0] : 'k';

  if (gs_cap_install_seccomp_bpf() != 0) {
    write_str("ERR=BPF_INSTALL_FAIL\n");
    return 10;
  }

  if (mode == 'k') {
    i64 epfd = sys1(SYS_epoll_create1, EPOLL_CLOEXEC);
    if (epfd < 0) { write_str("ERR=EPOLL_FAIL\n"); return 11; }
    i64 addr = sys6(SYS_mmap, 0, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (addr < 0) { write_str("ERR=MMAP_FAIL\n"); return 12; }
    volatile u64 *kv = (volatile u64 *)addr;
    const u64 k0 = 0x47534250464b5631ULL; /* "GSBPFKV1" */
    const u64 v0 = (u64)GS_CAP_BPF_INSNS;
    kv[0] = k0;
    kv[1] = v0;
    if (kv[0] != k0 || kv[1] != v0) { write_str("ERR=KV_MISMATCH\n"); return 13; }
    if (sys2(SYS_munmap, addr, 4096) != 0) { write_str("ERR=MUNMAP_FAIL\n"); return 14; }
    if (sys1(SYS_close, epfd) != 0) { write_str("ERR=CLOSE_FAIL\n"); return 15; }
    write_str("OK=STANDALONE_BPF_ACTIVE\n");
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
    i64 r = sys3(SYS_socket, 2 /* AF_INET */, 1 /* SOCK_STREAM */, 0);
    if (r == -1) { write_str("DENY=SOCKET_EPERM\n"); return 0; }
    write_str("ERR=SOCKET_NOT_BLOCKED\n");
    return 23;
  }
  if (mode == 'u') {
    i64 r = sys3(SYS_socket, 1 /* AF_UNIX */, 1 /* SOCK_STREAM */, 0);
    if (r == -1) { write_str("DENY=SOCKET_UNIX_EPERM\n"); return 0; }
    write_str("ERR=SOCKET_UNIX_NOT_BLOCKED\n");
    return 26;
  }
  if (mode == 'b') {
    i64 r = sys3(SYS_bpf, 0, 0, 0);
    if (r == -1) { write_str("DENY=BPF_EPERM\n"); return 0; }
    write_str("ERR=BPF_NOT_BLOCKED\n");
    return 27;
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
