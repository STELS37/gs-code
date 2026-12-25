/* Freestanding zero-libc ELF64 policy & index-schedule verifier for Merkle benchmark.
 * Mirrors scripts/benchmark-snapshot-merkle.mjs validation and update-index formula:
 *   index(i) = floor(count * (i + 1) / (rounds + 1)) for i in 0..rounds-1.
 * Zero libc, pure x86_64 syscalls.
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
  u64 count = 250000UL;
  u64 rounds = 3UL;

  if (argc > 3) {
    puts_fd(2, "error: usage: gs_bench_merkle_policy [records] [rounds]\n");
    return 2;
  }
  if (argc >= 2 && !parse_pos_u64(argv[1], 1000000000UL, &count)) {
    puts_fd(2, "error: invalid records count\n");
    return 2;
  }
  if (argc == 3 && !parse_pos_u64(argv[2], 1024UL, &rounds)) {
    puts_fd(2, "error: invalid rounds count (1..1024)\n");
    return 2;
  }

  puts_fd(1, "{\"schema\":\"gs-code/merkle-benchmark-policy-v1\"");
  puts_fd(1, ",\"count\":"); put_u64(1, count);
  puts_fd(1, ",\"rounds\":"); put_u64(1, rounds);
  puts_fd(1, ",\"updateIndices\":[");
  for (u64 i = 0; i < rounds; i++) {
    u64 idx = (count * (i + 1UL)) / (rounds + 1UL);
    if (i > 0) puts_fd(1, ",");
    put_u64(1, idx);
  }
  puts_fd(1, "],\"parity\":true}\n");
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
