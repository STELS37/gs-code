/* Zero-libc differential parity probe for stream/json_stream_gs_{parse,dups}.elf.
 * Verifies real execution of canonical std/json.gs + std/json-query.gs tape pipeline.
 * GS ELF wire ABI: u64 region word counts, u64 scalars, i32 region payloads.
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_read   0
#define SYS_write  1
#define SYS_close  3
#define SYS_pipe   22
#define SYS_dup2   33
#define SYS_fork   57
#define SYS_execve 59
#define SYS_exit   60
#define SYS_wait4  61

#define TAPE_WORDS  512
#define INPUT_WORDS 256

static long gs_sys0(long n) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
  return r;
}
static long gs_sys1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}
static long gs_sys2(long n, long a1, long a2) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
  return r;
}
static long gs_sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}
static long gs_sys4(long n, long a1, long a2, long a3, long a4) {
  long r;
  register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
  return r;
}

static size_t slen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static void write_all(int fd, const void *buf, size_t len) {
  const uint8_t *p = (const uint8_t *)buf;
  size_t off = 0;
  while (off < len) {
    long r = gs_sys3(SYS_write, fd, (long)(p + off), (long)(len - off));
    if (r == -4) continue;
    if (r <= 0) break;
    off += (size_t)r;
  }
}
static void puts_fd(int fd, const char *s) { write_all(fd, s, slen(s)); }
static void put_u64(int fd, uint64_t v) {
  char t[24], b[24]; int i = 0, j = 0;
  if (v == 0) { b[j++] = '0'; }
  else { while (v > 0) { t[i++] = (char)('0' + (v % 10)); v /= 10; } while (i > 0) b[j++] = t[--i]; }
  write_all(fd, b, (size_t)j);
}

static void wr_u64(uint8_t *p, uint64_t v) {
  for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (i * 8)) & 0xffu);
}
static void wr_i32(uint8_t *p, int32_t v) {
  uint32_t u = (uint32_t)v;
  for (int i = 0; i < 4; i++) p[i] = (uint8_t)((u >> (i * 8)) & 0xffu);
}
static int32_t rd_i32(const uint8_t *p) {
  uint32_t u = (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
  return (int32_t)u;
}
static int64_t rd_i64(const uint8_t *p) {
  uint64_t u = 0;
  for (int i = 0; i < 8; i++) u |= ((uint64_t)p[i] << (i * 8));
  return (int64_t)u;
}

static int run_elf(const char *path, const uint8_t *in_buf, size_t in_len,
                   uint8_t *out_buf, size_t out_cap, size_t *out_len) {
  int ip[2], op[2];
  if (gs_sys1(SYS_pipe, (long)ip) != 0) return -1;
  if (gs_sys1(SYS_pipe, (long)op) != 0) { gs_sys1(SYS_close, ip[0]); gs_sys1(SYS_close, ip[1]); return -1; }
  long pid = gs_sys0(SYS_fork);
  if (pid < 0) return -1;
  if (pid == 0) {
    gs_sys2(SYS_dup2, ip[0], 0);
    gs_sys2(SYS_dup2, op[1], 1);
    gs_sys1(SYS_close, ip[0]); gs_sys1(SYS_close, ip[1]);
    gs_sys1(SYS_close, op[0]); gs_sys1(SYS_close, op[1]);
    char *argv[2]; argv[0] = (char *)path; argv[1] = NULL;
    char *envp[1]; envp[0] = NULL;
    gs_sys3(SYS_execve, (long)path, (long)argv, (long)envp);
    gs_sys1(SYS_exit, 127);
  }
  gs_sys1(SYS_close, ip[0]);
  gs_sys1(SYS_close, op[1]);
  size_t off = 0;
  while (off < in_len) {
    long w = gs_sys3(SYS_write, ip[1], (long)(in_buf + off), (long)(in_len - off));
    if (w == -4) continue;
    if (w <= 0) break;
    off += (size_t)w;
  }
  gs_sys1(SYS_close, ip[1]);
  size_t got = 0;
  while (got < out_cap) {
    long r = gs_sys3(SYS_read, op[0], (long)(out_buf + got), (long)(out_cap - got));
    if (r == -4) continue;
    if (r <= 0) break;
    got += (size_t)r;
  }
  gs_sys1(SYS_close, op[0]);
  int st = 0;
  gs_sys4(SYS_wait4, pid, (long)&st, 0, 0);
  *out_len = got;
  return ((st & 0x7f) == 0) ? ((st >> 8) & 0xff) : -1;
}

static uint8_t g_in[24 + (TAPE_WORDS + INPUT_WORDS) * 4];
static uint8_t g_out[8192];
static uint8_t g_tape[TAPE_WORDS * 4];

static size_t build_req(const uint8_t *tape_bytes, const char *json, size_t n, uint64_t scalar) {
  wr_u64(g_in + 0,  TAPE_WORDS);
  wr_u64(g_in + 8,  INPUT_WORDS);
  wr_u64(g_in + 16, scalar);
  uint8_t *t = g_in + 24;
  if (tape_bytes) {
    for (int i = 0; i < TAPE_WORDS * 4; i++) t[i] = tape_bytes[i];
  } else {
    for (int i = 0; i < TAPE_WORDS * 4; i++) t[i] = 0;
  }
  uint8_t *b = t + TAPE_WORDS * 4;
  for (int i = 0; i < INPUT_WORDS; i++) {
    int32_t v = ((size_t)i < n) ? (int32_t)(uint8_t)json[i] : 0;
    wr_i32(b + i * 4, v);
  }
  return 24 + (TAPE_WORDS + INPUT_WORDS) * 4;
}

static int run_case(const char *parse_elf, const char *dups_elf,
                    const char *name, const char *json, int exp_ok, int exp_dup) {
  size_t n = slen(json);
  size_t req_len = build_req(NULL, json, n, (uint64_t)n);
  size_t out_len = 0;
  int rc = run_elf(parse_elf, g_in, req_len, g_out, sizeof(g_out), &out_len);
  if (rc != 0 || out_len < TAPE_WORDS * 4) {
    puts_fd(2, "FAIL parse_exec "); puts_fd(2, name); puts_fd(2, "\n");
    return 0;
  }
  const uint8_t *words = g_out;
  int32_t st = rd_i32(words + 0);
  int32_t root = rd_i32(words + 4 * 4);
  if (exp_ok == 0) {
    if (st == 1) { puts_fd(2, "FAIL exp_bad_got_ok "); puts_fd(2, name); puts_fd(2, "\n"); return 0; }
    return 1;
  }
  if (st != 1) {
    puts_fd(2, "FAIL exp_ok_got_bad "); puts_fd(2, name); puts_fd(2, "\n");
    return 0;
  }
  for (int i = 0; i < TAPE_WORDS * 4; i++) g_tape[i] = words[i];
  req_len = build_req(g_tape, json, n, (uint64_t)(int64_t)root);
  out_len = 0;
  rc = run_elf(dups_elf, g_in, req_len, g_out, sizeof(g_out), &out_len);
  if (rc != 0 || out_len < 8) {
    puts_fd(2, "FAIL dups_exec "); puts_fd(2, name); puts_fd(2, "\n");
    return 0;
  }
  int64_t dup_val = rd_i64(g_out + 0);
  if ((int)dup_val != exp_dup) {
    puts_fd(2, "FAIL dup_mismatch "); puts_fd(2, name); puts_fd(2, "\n");
    return 0;
  }
  return 1;
}

int gs_main(int argc, char **argv) {
  if (argc != 3) { puts_fd(2, "ERR:usage\n"); return 2; }
  const char *p = argv[1];
  const char *d = argv[2];
  int pass = 0, fail = 0;
  struct { const char *name; const char *json; int ok; int dup; } cases[] = {
    { "empty_obj",     "{}",                                        1, 0 },
    { "empty_arr",     "[]",                                        1, 0 },
    { "nested_ws",     " { \"a\" : 1 , \"b\" : [true,false,null] }", 1, 0 },
    { "multi_keys",    "{\"k1\":1,\"k2\":2,\"k3\":[1,2,3]}",        1, 0 },
    { "dup_keys",      "{\"a\":1,\"a\":2}",                         1, 1 },
    { "dup_keys_mid",  "{\"a\":1,\"b\":2,\"a\":3}",                 1, 1 },
    { "bad_empty",     "",                                          0, 0 },
    { "bad_trunc",     "{",                                         0, 0 },
    { "bad_trailing",  "{} extra",                                  0, 0 },
    { "bad_escape",    "\"bad\\q\"",                                0, 0 },
  };
  int nc = (int)(sizeof(cases) / sizeof(cases[0]));
  for (int i = 0; i < nc; i++) {
    if (run_case(p, d, cases[i].name, cases[i].json, cases[i].ok, cases[i].dup)) pass++;
    else fail++;
  }
  puts_fd(1, "JSON_STREAM_GS_PROBE pass="); put_u64(1, (uint64_t)pass);
  puts_fd(1, " fail="); put_u64(1, (uint64_t)fail); puts_fd(1, "\n");
  return fail == 0 ? 0 : 1;
}

__asm__(
  ".text\n"
  ".globl _start\n"
  "_start:\n"
  "  mov (%rsp), %rdi\n"
  "  lea 8(%rsp), %rsi\n"
  "  and $-16, %rsp\n"
  "  call gs_main\n"
  "  mov %rax, %rdi\n"
  "  mov $231, %eax\n"
  "  syscall\n"
);
