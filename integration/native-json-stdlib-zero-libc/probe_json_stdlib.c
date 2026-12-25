/* Zero-libc parity & diagnostic probe for std/json compiled ELF64 gates.
 * ELF entry ABI (docs/POSTGRES.md):
 *   1. All region word counts (u64 LE)
 *   2. All scalar arguments (u64 LE)
 *   3. Contiguous region payloads (i32 LE)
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

static size_t cstr_len(const char *s) {
  size_t n = 0;
  while (s[n]) n++;
  return n;
}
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
static void puts_fd(int fd, const char *s) { write_all(fd, s, cstr_len(s)); }
static void put_u64(int fd, uint64_t v) {
  char buf[24]; int i = 0;
  if (v == 0) { buf[i++] = '0'; }
  else {
    char t[24]; int j = 0;
    while (v > 0) { t[j++] = (char)('0' + (v % 10)); v /= 10; }
    while (j > 0) buf[i++] = t[--j];
  }
  write_all(fd, buf, (size_t)i);
}
static void put_i64(int fd, int64_t v) {
  if (v < 0) { puts_fd(fd, "-"); put_u64(fd, (uint64_t)(-v)); }
  else put_u64(fd, (uint64_t)v);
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
  write_all(ip[1], in_buf, in_len);
  gs_sys1(SYS_close, ip[1]);

  size_t total = 0;
  while (total < out_cap) {
    long r = gs_sys3(SYS_read, op[0], (long)(out_buf + total), (long)(out_cap - total));
    if (r == -4) continue;
    if (r <= 0) break;
    total += (size_t)r;
  }
  gs_sys1(SYS_close, op[0]);
  int st = 0;
  gs_sys4(SYS_wait4, pid, (long)&st, 0, 0);
  *out_len = total;
  if ((st & 0x7f) != 0) return -2;
  return (st >> 8) & 0xff;
}

static void put_u32le(uint8_t *dst, uint32_t v) {
  dst[0] = (uint8_t)(v & 0xffu);
  dst[1] = (uint8_t)((v >> 8) & 0xffu);
  dst[2] = (uint8_t)((v >> 16) & 0xffu);
  dst[3] = (uint8_t)((v >> 24) & 0xffu);
}
static void put_u64le(uint8_t *dst, uint64_t v) {
  for (int i = 0; i < 8; i++) dst[i] = (uint8_t)((v >> (i * 8)) & 0xffu);
}
static int32_t get_i32le(const uint8_t *src) {
  uint32_t u = (uint32_t)src[0] | ((uint32_t)src[1] << 8) | ((uint32_t)src[2] << 16) | ((uint32_t)src[3] << 24);
  return (int32_t)u;
}

static uint8_t g_in[8192];
static uint8_t g_tape[4096];
static uint8_t g_out[4096];
static uint8_t g_val[4096];

static int g_pass = 0;
static int g_fail = 0;

static void check_fail(const char *name, const char *detail, int64_t got, int64_t exp) {
  puts_fd(2, "FAIL "); puts_fd(2, name); puts_fd(2, " "); puts_fd(2, detail);
  puts_fd(2, " got="); put_i64(2, got); puts_fd(2, " exp="); put_i64(2, exp); puts_fd(2, "\n");
  g_fail++;
}

static const char *g_parse_elf;
static const char *g_val_elf;
static const char *g_ser_elf;
static const char *g_esc_elf;

/* Wire order: region word counts (u64 LE), scalars (u64 LE), region payloads (i32 LE). */
static size_t pack_parse_input(const uint8_t *json, size_t n, uint64_t tape_words) {
  size_t off = 0;
  put_u64le(g_in + off, tape_words); off += 8;
  put_u64le(g_in + off, 256u); off += 8;
  put_u64le(g_in + off, (uint64_t)n); off += 8;
  for (uint64_t i = 0; i < tape_words; i++) { put_u32le(g_in + off, 0u); off += 4; }
  for (int i = 0; i < 256; i++) {
    uint32_t b = (i < (int)n) ? (uint32_t)json[i] : 0u;
    put_u32le(g_in + off, b);
    off += 4;
  }
  return off;
}

static void test_valid_roundtrip(const char *name, const char *src, const char *expected_compact) {
  size_t n = cstr_len(src);
  size_t plen = pack_parse_input((const uint8_t *)src, n, 512u);
  size_t tlen = 0, vlen = 0;
  int rc = run_elf(g_parse_elf, g_in, plen, g_tape, sizeof(g_tape), &tlen);
  if (rc != 0 || tlen < 64) { check_fail(name, "parse_rc", rc, 0); return; }
  int32_t st = get_i32le(g_tape + 0);
  int32_t cnt = get_i32le(g_tape + 8);
  int32_t root = get_i32le(g_tape + 16);
  if (st != 1) { check_fail(name, "parse_status", st, 1); return; }

  int vrc = run_elf(g_val_elf, g_in, plen, g_val, sizeof(g_val), &vlen);
  if (vrc != 0 || vlen < 64) { check_fail(name, "val_rc", vrc, 0); return; }
  int32_t vst = get_i32le(g_val + 0);
  int32_t vcnt = get_i32le(g_val + 8);
  if (vst != 1) { check_fail(name, "val_status", vst, 1); return; }
  if (vcnt > cnt) { check_fail(name, "val_reclaim", vcnt, cnt); return; }

  /* Serialize: regions=[out(256), tape(512), input(256)], scalar=[root] */
  size_t off = 0;
  put_u64le(g_in + off, 256u); off += 8;
  put_u64le(g_in + off, 512u); off += 8;
  put_u64le(g_in + off, 256u); off += 8;
  put_u64le(g_in + off, (uint64_t)(int64_t)root); off += 8;
  for (int i = 0; i < 256; i++) { put_u32le(g_in + off, 0u); off += 4; }
  for (int i = 0; i < 512; i++) {
    uint32_t w = (i * 4 + 4 <= (int)tlen) ? (uint32_t)get_i32le(g_tape + i * 4) : 0u;
    put_u32le(g_in + off, w);
    off += 4;
  }
  for (int i = 0; i < 256; i++) {
    uint32_t b = (i < (int)n) ? (uint32_t)(uint8_t)src[i] : 0u;
    put_u32le(g_in + off, b);
    off += 4;
  }

  size_t olen = 0;
  int src_rc = run_elf(g_ser_elf, g_in, off, g_out, sizeof(g_out), &olen);
  if (src_rc != 0 || olen < 16) { check_fail(name, "ser_rc", src_rc, 0); return; }
  int32_t ost = get_i32le(g_out + 0);
  int32_t obytes = get_i32le(g_out + 4);
  if (ost != 1) { check_fail(name, "ser_status", ost, 1); return; }
  size_t exp_len = cstr_len(expected_compact);
  if ((size_t)obytes != exp_len) { check_fail(name, "ser_len", obytes, (int64_t)exp_len); return; }
  for (size_t i = 0; i < exp_len; i++) {
    int32_t b = get_i32le(g_out + 16 + i * 4);
    if (b != (uint8_t)expected_compact[i]) {
      check_fail(name, "ser_byte", b, (uint8_t)expected_compact[i]);
      return;
    }
  }
  puts_fd(1, "PASS "); puts_fd(1, name); puts_fd(1, " nodes="); put_i64(1, cnt);
  puts_fd(1, " val_nodes="); put_i64(1, vcnt); puts_fd(1, "\n");
  g_pass++;
}

static void test_invalid(const char *name, const char *src, int32_t exp_code, int32_t exp_line, int32_t exp_col) {
  size_t n = cstr_len(src);
  size_t plen = pack_parse_input((const uint8_t *)src, n, 512u);
  size_t tlen = 0, vlen = 0;
  int rc = run_elf(g_parse_elf, g_in, plen, g_tape, sizeof(g_tape), &tlen);
  if (rc != 0 || tlen < 64) { check_fail(name, "parse_rc", rc, 0); return; }
  int32_t st = get_i32le(g_tape + 0);
  int32_t ec = get_i32le(g_tape + 36);
  int32_t ln = get_i32le(g_tape + 40);
  int32_t cl = get_i32le(g_tape + 44);
  if (st != 2) { check_fail(name, "status", st, 2); return; }
  if (ec != exp_code) { check_fail(name, "err_code", ec, exp_code); return; }
  if (ln != exp_line) { check_fail(name, "line", ln, exp_line); return; }
  if (cl != exp_col) { check_fail(name, "col", cl, exp_col); return; }

  int vrc = run_elf(g_val_elf, g_in, plen, g_val, sizeof(g_val), &vlen);
  if (vrc != 0 || vlen < 64) { check_fail(name, "val_rc", vrc, 0); return; }
  if (get_i32le(g_val + 0) != 2 || get_i32le(g_val + 36) != exp_code) {
    check_fail(name, "val_err_parity", get_i32le(g_val + 36), exp_code);
    return;
  }
  puts_fd(1, "PASS "); puts_fd(1, name); puts_fd(1, " err="); put_i64(1, ec);
  puts_fd(1, " loc="); put_i64(1, ln); puts_fd(1, ":"); put_i64(1, cl); puts_fd(1, "\n");
  g_pass++;
}

static void test_oom(const char *name, const char *src) {
  size_t n = cstr_len(src);
  size_t plen = pack_parse_input((const uint8_t *)src, n, 20u);
  size_t tlen = 0;
  int rc = run_elf(g_parse_elf, g_in, plen, g_tape, sizeof(g_tape), &tlen);
  if (rc != 0 || tlen < 64) { check_fail(name, "oom_rc", rc, 0); return; }
  int32_t st = get_i32le(g_tape + 0);
  int32_t ec = get_i32le(g_tape + 36);
  if (st != 3 || ec != 10) { check_fail(name, "oom_status", st * 100 + ec, 310); return; }
  puts_fd(1, "PASS "); puts_fd(1, name); puts_fd(1, " status=3 err=10\n");
  g_pass++;
}

static void test_escape(const char *name, const uint8_t *raw, size_t rlen, const char *expected) {
  size_t off = 0;
  put_u64le(g_in + off, 256u); off += 8;
  put_u64le(g_in + off, 128u); off += 8;
  put_u64le(g_in + off, (uint64_t)rlen); off += 8;
  for (int i = 0; i < 256; i++) { put_u32le(g_in + off, 0u); off += 4; }
  for (int i = 0; i < 128; i++) {
    uint32_t b = (i < (int)rlen) ? (uint32_t)raw[i] : 0u;
    put_u32le(g_in + off, b);
    off += 4;
  }
  size_t olen = 0;
  int rc = run_elf(g_esc_elf, g_in, off, g_out, sizeof(g_out), &olen);
  if (rc != 0 || olen < 8) { check_fail(name, "esc_rc", rc, 0); return; }
  int32_t st = get_i32le(g_out + 0);
  int32_t obytes = get_i32le(g_out + 4);
  if (st != 1) { check_fail(name, "esc_status", st, 1); return; }
  size_t elen = cstr_len(expected);
  if ((size_t)obytes != elen) { check_fail(name, "esc_len", obytes, (int64_t)elen); return; }
  for (size_t i = 0; i < elen; i++) {
    int32_t b = get_i32le(g_out + 8 + i * 4);
    if (b != (uint8_t)expected[i]) { check_fail(name, "esc_byte", b, (uint8_t)expected[i]); return; }
  }
  puts_fd(1, "PASS "); puts_fd(1, name); puts_fd(1, "\n");
  g_pass++;
}

int gs_main(int argc, char **argv) {
  if (argc != 5) {
    puts_fd(2, "usage: probe_json_stdlib parse.elf validate.elf serialize.elf escape.elf\n");
    return 2;
  }
  g_parse_elf = argv[1];
  g_val_elf = argv[2];
  g_ser_elf = argv[3];
  g_esc_elf = argv[4];

  test_valid_roundtrip("empty_obj", " { \n\t } ", "{}");
  test_valid_roundtrip("empty_arr", " [ ] ", "[]");
  test_valid_roundtrip("literals", "[ true , false , null ]", "[true,false,null]");
  test_valid_roundtrip("numbers", "[0, -0, 42, -123.456, 1e10, 3.14E-2]", "[0,-0,42,-123.456,1e10,3.14E-2]");
  test_valid_roundtrip("str_escapes", "{\"s\": \"a\\\"b\\\\c\\/d\\b\\f\\n\\r\\t\\u0041\"}", "{\"s\":\"a\\\"b\\\\c\\/d\\b\\f\\n\\r\\t\\u0041\"}");
  test_valid_roundtrip("nested_obj_arr", "{\n  \"agent\": \"gs\",\n  \"nums\": [1, 2, 3],\n  \"ok\": true,\n  \"empty\": {},\n  \"dup\": 1,\n  \"dup\": 2\n}",
    "{\"agent\":\"gs\",\"nums\":[1,2,3],\"ok\":true,\"empty\":{},\"dup\":1,\"dup\":2}");

  test_invalid("leading_zero", "[01]", 4, 1, 3);
  test_invalid("bad_escape", "\"a\\q\"", 3, 1, 4);
  test_invalid("ctrl_in_str", "\"a\nb\"", 2, 1, 3);
  test_invalid("bad_literal", "truX", 5, 1, 4);
  test_invalid("trailing_garbage", "123 abc", 8, 1, 5);
  test_invalid("multiline_missing_colon", "{\n  \"a\"\n  1\n}", 6, 3, 3);
  test_invalid("unexpected_eof", "{\"a\":", 9, 1, 6);
  test_invalid("missing_comma", "{\"a\":1 \"b\":2}", 7, 1, 8);
  test_invalid("empty_input", "", 9, 1, 1);

  test_oom("arena_oom", "[1,2]");

  const uint8_t raw1[] = { 'a', '"', 'b', '\\', 'c', '\n', '\t', '\r', 0x01 };
  test_escape("raw_escape", raw1, sizeof(raw1), "\"a\\\"b\\\\c\\n\\t\\r\\u0001\"");

  puts_fd(1, "JSON_STDLIB_PROBE pass="); put_i64(1, g_pass);
  puts_fd(1, " fail="); put_i64(1, g_fail); puts_fd(1, "\n");
  return g_fail == 0 ? 0 : 1;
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
