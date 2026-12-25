#ifndef GS_TOOL_RT_H
#define GS_TOOL_RT_H

#include <stdint.h>
#include <stddef.h>

#define GS_O_RDONLY   0
#define GS_O_WRONLY   1
#define GS_O_RDWR     2
#define GS_O_CREAT    0100
#define GS_O_TRUNC    01000
#define GS_O_CLOEXEC  02000000
#define GS_O_NOFOLLOW 0400000
#define GS_AT_FDCWD   (-100)

#define GS_SEEK_SET 0
#define GS_SEEK_END 2

#define GS_SYS_READ          0
#define GS_SYS_WRITE         1
#define GS_SYS_CLOSE         3
#define GS_SYS_LSEEK         8
#define GS_SYS_DUP2          33
#define GS_SYS_FORK          57
#define GS_SYS_EXECVE        59
#define GS_SYS_WAIT4         61
#define GS_SYS_UNLINK        87
#define GS_SYS_READLINK      89
#define GS_SYS_CLOCK_GETTIME 228
#define GS_SYS_EXIT_GROUP    231
#define GS_SYS_OPENAT        257
#define GS_SYS_PIPE2         293

#define GS_CLOCK_MONOTONIC 1

struct gs_timespec {
  int64_t tv_sec;
  int64_t tv_nsec;
};

struct gs_rusage {
  int64_t ru_utime_sec;
  int64_t ru_utime_usec;
  int64_t ru_stime_sec;
  int64_t ru_stime_usec;
  int64_t ru_maxrss;
  int64_t pad[16];
};

static inline long gs_sc1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}

static inline long gs_sc2(long n, long a1, long a2) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
  return r;
}

static inline long gs_sc3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}

static inline long gs_sc4(long n, long a1, long a2, long a3, long a4) {
  long r;
  register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
  return r;
}

static inline size_t gs_strlen(const char *s) {
  size_t n = 0;
  while (s && s[n]) n++;
  return n;
}

static inline void gs_memcpy(void *dst, const void *src, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  const uint8_t *s = (const uint8_t *)src;
  for (size_t i = 0; i < n; i++) d[i] = s[i];
}

static inline void gs_memset(void *dst, int c, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  for (size_t i = 0; i < n; i++) d[i] = (uint8_t)c;
}

static inline int gs_memcmp(const void *a, const void *b, size_t n) {
  const uint8_t *x = (const uint8_t *)a;
  const uint8_t *y = (const uint8_t *)b;
  for (size_t i = 0; i < n; i++) {
    if (x[i] != y[i]) return (int)x[i] - (int)y[i];
  }
  return 0;
}

static inline int gs_streq(const char *a, const char *b) {
  while (*a && *b) {
    if (*a != *b) return 0;
    a++; b++;
  }
  return *a == *b;
}

static inline int gs_strstarts(const char *s, const char *pfx) {
  while (*pfx) {
    if (*s != *pfx) return 0;
    s++; pfx++;
  }
  return 1;
}

static inline int gs_strcontains(const char *s, const char *sub) {
  if (!*sub) return 1;
  for (size_t i = 0; s[i]; i++) {
    size_t j = 0;
    while (sub[j] && s[i + j] == sub[j]) j++;
    if (!sub[j]) return 1;
  }
  return 0;
}

static inline void gs_write_all(int fd, const void *buf, size_t len) {
  const uint8_t *p = (const uint8_t *)buf;
  size_t off = 0;
  while (off < len) {
    long w = gs_sc3(GS_SYS_WRITE, fd, (long)(p + off), (long)(len - off));
    if (w <= 0) break;
    off += (size_t)w;
  }
}

static inline void gs_wstr(int fd, const char *s) {
  gs_write_all(fd, s, gs_strlen(s));
}

static inline void gs_wu64(int fd, uint64_t v) {
  char buf[24];
  char tmp[24];
  int i = 0, j = 0;
  if (v == 0) {
    buf[i++] = '0';
  } else {
    while (v > 0) { tmp[j++] = (char)('0' + (v % 10)); v /= 10; }
    while (j > 0) buf[i++] = tmp[--j];
  }
  gs_write_all(fd, buf, (size_t)i);
}

static inline void gs_wi64(int fd, int64_t v) {
  if (v < 0) {
    gs_wstr(fd, "-");
    gs_wu64(fd, (uint64_t)(-(v + 1)) + 1u);
  } else {
    gs_wu64(fd, (uint64_t)v);
  }
}

static inline int gs_parse_u64(const char *s, uint64_t *out) {
  if (!s || !*s) return 0;
  uint64_t v = 0;
  for (size_t i = 0; s[i]; i++) {
    if (s[i] < '0' || s[i] > '9') return 0;
    v = v * 10u + (uint64_t)(s[i] - '0');
  }
  *out = v;
  return 1;
}

static inline int gs_path_join(char *out, size_t cap, const char *a, const char *b) {
  size_t la = gs_strlen(a);
  size_t lb = gs_strlen(b);
  int need_slash = (la > 0 && a[la - 1] != '/');
  if (la + (size_t)need_slash + lb + 1 > cap) return 0;
  gs_memcpy(out, a, la);
  size_t p = la;
  if (need_slash) out[p++] = '/';
  gs_memcpy(out + p, b, lb);
  out[p + lb] = '\0';
  return 1;
}

static inline int gs_self_dir(char *out, size_t cap) {
  long n = gs_sc3(GS_SYS_READLINK, (long)"/proc/self/exe", (long)out, (long)(cap - 1));
  if (n <= 0) return 0;
  out[n] = '\0';
  while (n > 0 && out[n - 1] != '/') n--;
  if (n > 1) out[n - 1] = '\0';
  else if (n == 1) out[1] = '\0';
  return 1;
}

static inline int gs_parent_dir(char *out, size_t cap, const char *dir) {
  size_t n = gs_strlen(dir);
  if (n == 0 || n >= cap) return 0;
  gs_memcpy(out, dir, n + 1);
  while (n > 0 && out[n - 1] != '/') n--;
  if (n > 1) out[n - 1] = '\0';
  else if (n == 1) out[1] = '\0';
  return 1;
}

static inline int gs_open_nofollow(const char *path, int flags, int mode) {
  return (int)gs_sc4(GS_SYS_OPENAT, GS_AT_FDCWD, (long)path, flags | GS_O_NOFOLLOW | GS_O_CLOEXEC, mode);
}

static inline int gs_read_file_nofollow(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
  int fd = gs_open_nofollow(path, GS_O_RDONLY, 0);
  if (fd < 0) return 0;
  size_t total = 0;
  while (total < cap) {
    long r = gs_sc3(GS_SYS_READ, fd, (long)(buf + total), (long)(cap - total));
    if (r < 0) { (void)gs_sc1(GS_SYS_CLOSE, fd); return 0; }
    if (r == 0) break;
    total += (size_t)r;
  }
  (void)gs_sc1(GS_SYS_CLOSE, fd);
  if (out_len) *out_len = total;
  return 1;
}

static inline int gs_write_file_nofollow(const char *path, const uint8_t *buf, size_t len) {
  int fd = gs_open_nofollow(path, GS_O_WRONLY | GS_O_CREAT | GS_O_TRUNC, 0644);
  if (fd < 0) return 0;
  gs_write_all(fd, buf, len);
  (void)gs_sc1(GS_SYS_CLOSE, fd);
  return 1;
}

static inline uint64_t gs_now_ns(void) {
  struct gs_timespec ts;
  ts.tv_sec = 0;
  ts.tv_nsec = 0;
  (void)gs_sc2(GS_SYS_CLOCK_GETTIME, GS_CLOCK_MONOTONIC, (long)&ts);
  return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

static inline int gs_file_size_nofollow(const char *path, uint64_t *out_sz) {
  int fd = gs_open_nofollow(path, GS_O_RDONLY, 0);
  if (fd < 0) return 0;
  long end = gs_sc3(GS_SYS_LSEEK, fd, 0, GS_SEEK_END);
  (void)gs_sc1(GS_SYS_CLOSE, fd);
  if (end < 0) return 0;
  *out_sz = (uint64_t)end;
  return 1;
}

static inline int gs_run_child(
  const char *exe,
  char *const argv[],
  const uint8_t *in_buf, size_t in_len,
  uint8_t *out_buf, size_t out_cap, size_t *out_len,
  uint64_t *out_elapsed_ns,
  int64_t *out_maxrss_kb
) {
  int in_pipe[2] = {-1, -1};
  int out_pipe[2] = {-1, -1};
  if (in_buf && gs_sc2(GS_SYS_PIPE2, (long)in_pipe, GS_O_CLOEXEC) < 0) return -1;
  if (out_buf && gs_sc2(GS_SYS_PIPE2, (long)out_pipe, GS_O_CLOEXEC) < 0) {
    if (in_pipe[0] >= 0) { (void)gs_sc1(GS_SYS_CLOSE, in_pipe[0]); (void)gs_sc1(GS_SYS_CLOSE, in_pipe[1]); }
    return -1;
  }
  uint64_t t0 = gs_now_ns();
  long pid = gs_sc1(GS_SYS_FORK, 0);
  if (pid < 0) {
    if (in_pipe[0] >= 0) { (void)gs_sc1(GS_SYS_CLOSE, in_pipe[0]); (void)gs_sc1(GS_SYS_CLOSE, in_pipe[1]); }
    if (out_pipe[0] >= 0) { (void)gs_sc1(GS_SYS_CLOSE, out_pipe[0]); (void)gs_sc1(GS_SYS_CLOSE, out_pipe[1]); }
    return -1;
  }
  if (pid == 0) {
    if (in_buf) {
      (void)gs_sc2(GS_SYS_DUP2, in_pipe[0], 0);
      (void)gs_sc1(GS_SYS_CLOSE, in_pipe[0]);
      (void)gs_sc1(GS_SYS_CLOSE, in_pipe[1]);
    }
    if (out_buf) {
      (void)gs_sc2(GS_SYS_DUP2, out_pipe[1], 1);
      (void)gs_sc1(GS_SYS_CLOSE, out_pipe[0]);
      (void)gs_sc1(GS_SYS_CLOSE, out_pipe[1]);
    }
    static char *const empty_env[] = { (char *)"PATH=", NULL };
    (void)gs_sc3(GS_SYS_EXECVE, (long)exe, (long)argv, (long)empty_env);
    (void)gs_sc1(GS_SYS_EXIT_GROUP, 127);
  }
  if (in_buf) {
    (void)gs_sc1(GS_SYS_CLOSE, in_pipe[0]);
    gs_write_all(in_pipe[1], in_buf, in_len);
    (void)gs_sc1(GS_SYS_CLOSE, in_pipe[1]);
  }
  if (out_buf) {
    (void)gs_sc1(GS_SYS_CLOSE, out_pipe[1]);
    size_t got = 0;
    while (got < out_cap) {
      long r = gs_sc3(GS_SYS_READ, out_pipe[0], (long)(out_buf + got), (long)(out_cap - got));
      if (r <= 0) break;
      got += (size_t)r;
    }
    (void)gs_sc1(GS_SYS_CLOSE, out_pipe[0]);
    if (out_len) *out_len = got;
  }
  int status = 0;
  struct gs_rusage ru;
  gs_memset(&ru, 0, sizeof(ru));
  (void)gs_sc4(GS_SYS_WAIT4, pid, (long)&status, 0, (long)&ru);
  uint64_t t1 = gs_now_ns();
  if (out_elapsed_ns) *out_elapsed_ns = t1 - t0;
  if (out_maxrss_kb) *out_maxrss_kb = ru.ru_maxrss;
  return (status & 0x7f) == 0 ? ((status >> 8) & 0xff) : -1;
}

static inline uint32_t gs_rotr32(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

static inline void gs_sha256_block(uint32_t h[8], const uint8_t blk[64]) {
  static const uint32_t K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
  };
  uint32_t w[64];
  for (int i = 0; i < 16; i++) {
    w[i] = ((uint32_t)blk[i*4] << 24) | ((uint32_t)blk[i*4+1] << 16) |
           ((uint32_t)blk[i*4+2] << 8) | (uint32_t)blk[i*4+3];
  }
  for (int i = 16; i < 64; i++) {
    uint32_t s0 = gs_rotr32(w[i-15], 7) ^ gs_rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
    uint32_t s1 = gs_rotr32(w[i-2], 17) ^ gs_rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
    w[i] = w[i-16] + s0 + w[i-7] + s1;
  }
  uint32_t a=h[0], b=h[1], c=h[2], d=h[3], e=h[4], f=h[5], g=h[6], hh=h[7];
  for (int i = 0; i < 64; i++) {
    uint32_t S1 = gs_rotr32(e, 6) ^ gs_rotr32(e, 11) ^ gs_rotr32(e, 25);
    uint32_t ch = (e & f) ^ ((~e) & g);
    uint32_t t1 = hh + S1 + ch + K[i] + w[i];
    uint32_t S0 = gs_rotr32(a, 2) ^ gs_rotr32(a, 13) ^ gs_rotr32(a, 22);
    uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
    uint32_t t2 = S0 + maj;
    hh=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
  }
  h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
}

static inline void gs_sha256_once(const uint8_t *data, size_t len, uint8_t out[32]) {
  uint32_t h[8] = {
    0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
    0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
  };
  uint64_t total_bits = (uint64_t)len * 8u;
  size_t off = 0;
  while (off + 64 <= len) {
    gs_sha256_block(h, data + off);
    off += 64;
  }
  uint8_t blk[64];
  gs_memset(blk, 0, 64);
  size_t rem = len - off;
  if (rem > 0) gs_memcpy(blk, data + off, rem);
  blk[rem] = 0x80;
  if (rem >= 56) {
    gs_sha256_block(h, blk);
    gs_memset(blk, 0, 64);
  }
  for (int i = 0; i < 8; i++) blk[56 + i] = (uint8_t)(total_bits >> (56 - 8 * i));
  gs_sha256_block(h, blk);
  for (int i = 0; i < 8; i++) {
    out[i*4+0] = (uint8_t)(h[i] >> 24);
    out[i*4+1] = (uint8_t)(h[i] >> 16);
    out[i*4+2] = (uint8_t)(h[i] >> 8);
    out[i*4+3] = (uint8_t)(h[i]);
  }
}

static inline void gs_to_hex(const uint8_t *in, size_t n, char *out) {
  static const char H[] = "0123456789abcdef";
  for (size_t i = 0; i < n; i++) {
    out[i*2] = H[(in[i] >> 4) & 0xf];
    out[i*2+1] = H[in[i] & 0xf];
  }
  out[n*2] = '\0';
}

#define GS_DEFINE_START(entry_fn) \
__attribute__((naked)) void _start(void) { \
  __asm__ volatile( \
    "mov (%rsp), %rdi\n" \
    "lea 8(%rsp), %rsi\n" \
    "and $-16, %rsp\n" \
    "call " #entry_fn "\n" \
    "mov %rax, %rdi\n" \
    "mov $231, %rax\n" \
    "syscall\n" \
  ); \
}

#endif
