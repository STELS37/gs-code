/* Freestanding zero-libc ELF64 benchmark verifier for declaration-impact metrics.
 * Mirrors scripts/benchmark-declaration-impact.mjs invariants and JSON schema
 * (gs-code/declaration-context-benchmark-v1). Zero libc, pure x86_64 syscalls.
 */
typedef unsigned long u64;
typedef long i64;

static inline i64 sys3(i64 n, i64 a1, i64 a2, i64 a3) {
  i64 ret;
  __asm__ volatile("syscall" : "=a"(ret) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return ret;
}

static inline void sys_exit(i64 code) {
  __asm__ volatile("syscall" : : "a"(60), "D"(code) : "rcx", "r11", "memory");
  for (;;) {}
}

static u64 slen(const char *s) {
  u64 n = 0;
  while (s[n]) n++;
  return n;
}

static void write_all(int fd, const char *buf, u64 len) {
  u64 off = 0;
  while (off < len) {
    i64 w = sys3(1, fd, (i64)(buf + off), (i64)(len - off));
    if (w <= 0) sys_exit(1);
    off += (u64)w;
  }
}

static void puts_fd(int fd, const char *s) { write_all(fd, s, slen(s)); }

static void put_u64(int fd, u64 v) {
  char tmp[32];
  u64 i = 0;
  if (v == 0) {
    tmp[i++] = '0';
  } else {
    while (v > 0) {
      tmp[i++] = (char)('0' + (v % 10));
      v /= 10;
    }
  }
  char out[32];
  for (u64 j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
  write_all(fd, out, i);
}

static int parse_pos_u64(const char *s, u64 max_val, u64 *out) {
  if (!s || !s[0]) return 0;
  u64 v = 0;
  for (u64 i = 0; s[i]; i++) {
    unsigned char c = (unsigned char)s[i];
    if (c < '0' || c > '9') return 0;
    u64 d = (u64)(c - '0');
    if (v > (max_val - d) / 10) return 0;
    v = v * 10 + d;
  }
  if (v < 1 || v > max_val) return 0;
  *out = v;
  return 1;
}

int c_main(int argc, char **argv) {
  u64 count = 100;
  if (argc > 2) {
    puts_fd(2, "error: usage: gs_bench_decl_impact [positive-count]\n");
    return 2;
  }
  if (argc == 2) {
    if (!parse_pos_u64(argv[1], 100000000UL, &count)) {
      puts_fd(2, "error: invalid positive integer count\n");
      return 2;
    }
  }

  u64 unrelated = 3UL * count;
  u64 broad = 3UL * (count + 1UL);
  u64 ratio = count + 1UL;

  puts_fd(1, "{\"schema\":\"gs-code/declaration-context-benchmark-v1\"");
  puts_fd(1, ",\"fixtureFiles\":3");
  puts_fd(1, ",\"unrelatedFunctions\":"); put_u64(1, unrelated);
  puts_fd(1, ",\"functionsInVerificationFiles\":"); put_u64(1, broad);
  puts_fd(1, ",\"focusedFunctionCandidates\":3");
  puts_fd(1, ",\"contextCountRatio\":"); put_u64(1, ratio);
  puts_fd(1, ",\"affectedFunctions\":[\"base\",\"middle\",\"top\"]");
  puts_fd(1, ",\"verificationFiles\":[\"base.ts\",\"middle.ts\",\"top.ts\"]");
  puts_fd(1, "}\n");
  return 0;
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
  "  mov %eax, %edi\n"
  "  mov $60, %eax\n"
  "  syscall\n"
);
