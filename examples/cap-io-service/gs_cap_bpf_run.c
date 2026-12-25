/* Freestanding zero-libc static ELF64 seccomp-BPF sandbox runner.
 * Loads a zero-libc static x86_64 ET_EXEC binary (rejecting PT_INTERP/PT_DYNAMIC),
 * closes the fd, installs the manifest-generated classic BPF filter
 * (PR_SET_NO_NEW_PRIVS + SECCOMP_SET_MODE_FILTER), and jumps to e_entry.
 * Link at a high base (-Wl,-Ttext-segment=0x1000000) so 0x400000 stays free.
 */
#include "gs_cap_bpf_gen.h"

typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_mmap       9
#define SYS_openat     257
#define SYS_exit_group 231

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_NOFOLLOW     0x20000

#define PROT_READ      1
#define PROT_WRITE     2
#define PROT_EXEC      4
#define MAP_PRIVATE    0x02
#define MAP_FIXED      0x10

#define PT_LOAD        1
#define PT_DYNAMIC     2
#define PT_INTERP      3
#define PF_X           1
#define PF_W           2
#define PF_R           4

struct elf64_ehdr {
  u8  e_ident[16];
  u16 e_type;
  u16 e_machine;
  u32 e_version;
  u64 e_entry;
  u64 e_phoff;
  u64 e_shoff;
  u32 e_flags;
  u16 e_ehsize;
  u16 e_phentsize;
  u16 e_phnum;
  u16 e_shentsize;
  u16 e_shnum;
  u16 e_shstrndx;
};

struct elf64_phdr {
  u32 p_type;
  u32 p_flags;
  u64 p_offset;
  u64 p_vaddr;
  u64 p_paddr;
  u64 p_filesz;
  u64 p_memsz;
  u64 p_align;
};

static inline i64 sys1(i64 n, i64 a) {
  i64 r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys3(i64 n, i64 a, i64 b, i64 c) {
  i64 r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
  return r;
}
static inline i64 sys4(i64 n, i64 a, i64 b, i64 c, i64 d) {
  i64 r;
  register i64 r10 __asm__("r10") = d;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10) : "rcx", "r11", "memory");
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

static void err_exit(const char *s, int code) __attribute__((noreturn));
static void err_exit(const char *s, int code) {
  u64 n = 0;
  while (s[n]) n++;
  (void)sys3(SYS_write, 2, (i64)s, (i64)n);
  sys1(SYS_exit_group, code);
  __builtin_unreachable();
}

static u64 g_stack[131072] __attribute__((aligned(16)));

__attribute__((used)) int c_main(int argc, char **argv) {
  if (argc < 2 || !argv[1] || !argv[1][0]) {
    err_exit("usage: gs_cap_bpf_run.elf <zero-libc-elf64>\n", 2);
  }

  i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)argv[1], O_RDONLY | O_NOFOLLOW, 0);
  if (fd < 0) err_exit("ERR=OPEN_FAILED\n", 10);

  struct elf64_ehdr eh;
  if (sys3(SYS_read, fd, (i64)&eh, (i64)sizeof(eh)) != (i64)sizeof(eh)) {
    err_exit("ERR=BAD_EHDR_READ\n", 11);
  }
  if (eh.e_ident[0] != 0x7f || eh.e_ident[1] != 'E' || eh.e_ident[2] != 'L' || eh.e_ident[3] != 'F') {
    err_exit("ERR=BAD_ELF_MAGIC\n", 12);
  }
  if (eh.e_ident[4] != 2 || eh.e_type != 2 || eh.e_machine != 62) {
    err_exit("ERR=NOT_X86_64_ET_EXEC\n", 13);
  }
  if (eh.e_phnum == 0 || eh.e_phnum > 16 || eh.e_phentsize != sizeof(struct elf64_phdr)) {
    err_exit("ERR=BAD_PHDRS\n", 14);
  }

  struct elf64_phdr ph[16];
  u64 ph_bytes = (u64)eh.e_phnum * sizeof(struct elf64_phdr);
  if (eh.e_phoff != sizeof(eh)) err_exit("ERR=UNEXPECTED_PHOFF\n", 15);
  if (sys3(SYS_read, fd, (i64)ph, (i64)ph_bytes) != (i64)ph_bytes) {
    err_exit("ERR=BAD_PHDR_READ\n", 16);
  }

  int loads = 0;
  for (u16 i = 0; i < eh.e_phnum; i++) {
    if (ph[i].p_type == PT_INTERP || ph[i].p_type == PT_DYNAMIC) {
      err_exit("ERR=TARGET_NOT_ZERO_LIBC\n", 17);
    }
    if (ph[i].p_type != PT_LOAD) continue;
    if (ph[i].p_memsz == 0) continue;

    u64 page_off = ph[i].p_vaddr & 0xfffULL;
    u64 map_addr = ph[i].p_vaddr - page_off;
    u64 file_off = ph[i].p_offset - page_off;
    u64 map_len  = ((ph[i].p_memsz + page_off) + 0xfffULL) & ~0xfffULL;
    if (map_addr >= 0x01000000ULL && map_addr < 0x02000000ULL) {
      err_exit("ERR=VADDR_COLLISION\n", 18);
    }
    int prot = 0;
    if (ph[i].p_flags & PF_R) prot |= PROT_READ;
    if (ph[i].p_flags & PF_W) prot |= PROT_WRITE;
    if (ph[i].p_flags & PF_X) prot |= PROT_EXEC;

    i64 r = sys6(SYS_mmap, (i64)map_addr, (i64)map_len, prot, MAP_PRIVATE | MAP_FIXED, fd, (i64)file_off);
    if (r < 0 || (u64)r != map_addr) err_exit("ERR=MMAP_SEG_FAILED\n", 19);
    loads++;
  }
  (void)sys1(SYS_close, fd);
  if (loads == 0) err_exit("ERR=NO_PT_LOAD\n", 20);

  /* Install manifest-generated classic BPF seccomp filter BEFORE jumping to app. */
  if (gs_cap_install_seccomp_bpf() != 0) {
    err_exit("ERR=SECCOMP_INSTALL_FAILED\n", 21);
  }

  /* Minimal clean SysV initial stack: argc=1, argv[0], NULL, envp={NULL}, auxv={AT_NULL} */
  u64 *sp = &g_stack[131072 - 16];
  sp[0] = 1;
  sp[1] = (u64)argv[1];
  sp[2] = 0;
  sp[3] = 0;
  sp[4] = 0;
  sp[5] = 0;

  register u64 entry_reg __asm__("rax") = eh.e_entry;
  register u64 *sp_reg   __asm__("rbx") = sp;
  __asm__ volatile(
    "mov %%rbx, %%rsp\n"
    "xor %%rbp, %%rbp\n"
    "xor %%rdx, %%rdx\n"
    "jmp *%%rax\n"
    :
    : "r"(sp_reg), "r"(entry_reg)
    : "memory"
  );
  __builtin_unreachable();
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
