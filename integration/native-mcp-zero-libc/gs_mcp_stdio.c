/* Zero-libc MCP JSON-RPC 2.0 stdio server for GS Code (Linux x86_64).
 * Compiled freestanding with -nostdlib; no libc, no Node.js, no Python.
 */
typedef unsigned long usize;
typedef long isize;
typedef unsigned int u32;
typedef unsigned char u8;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_dup2       33
#define SYS_fork       57
#define SYS_execve     59
#define SYS_wait4      61
#define SYS_exit_group 231
#define SYS_openat     257
#define SYS_pipe2      293

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_CLOEXEC 0x80000

#define IN_CAP   65536
#define OUT_CAP  49152
#define LINE_CAP 65536

static u8 g_in_buf[IN_CAP];
static usize g_in_pos = 0;
static usize g_in_len = 0;
static char g_line[LINE_CAP];
static char g_cmd_out[OUT_CAP];
static char g_file_buf[OUT_CAP];
static char g_esc_buf[OUT_CAP * 2];
static char **g_envp = 0;

static long sc1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}
static long sc2(long n, long a1, long a2) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
  return r;
}
static long sc3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}
static long sc4(long n, long a1, long a2, long a3, long a4) {
  long r;
  register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
  return r;
}

static isize sys_read(int fd, void *buf, usize len) {
  return (isize)sc3(SYS_read, fd, (long)buf, (long)len);
}
static isize sys_write(int fd, const void *buf, usize len) {
  return (isize)sc3(SYS_write, fd, (long)buf, (long)len);
}
static int sys_close(int fd) { return (int)sc1(SYS_close, fd); }
static int sys_openat(int dirfd, const char *p, int flags, int mode) {
  return (int)sc4(SYS_openat, dirfd, (long)p, flags, mode);
}
static int sys_pipe2(int fds[2], int flags) {
  return (int)sc2(SYS_pipe2, (long)fds, flags);
}
static int sys_dup2(int oldfd, int newfd) {
  return (int)sc2(SYS_dup2, oldfd, newfd);
}
static long sys_fork(void) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(SYS_fork) : "rcx", "r11", "memory");
  return r;
}
static int sys_execve(const char *path, char *const argv[], char *const envp[]) {
  return (int)sc3(SYS_execve, (long)path, (long)argv, (long)envp);
}
static long sys_wait4(long pid, int *status, int opts) {
  return sc4(SYS_wait4, pid, (long)status, opts, 0);
}
static __attribute__((noreturn)) void sys_exit_group(int code) {
  sc1(SYS_exit_group, code);
  for (;;) {}
}

static usize s_len(const char *s) {
  usize n = 0;
  while (s[n]) n++;
  return n;
}
static int s_eq(const char *a, const char *b) {
  usize i = 0;
  while (a[i] && b[i]) {
    if (a[i] != b[i]) return 0;
    i++;
  }
  return a[i] == b[i];
}
static int is_ws(char c) {
  return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}
static int is_digit(char c) { return c >= '0' && c <= '9'; }

static void write_all(int fd, const char *buf, usize len) {
  usize off = 0;
  while (off < len) {
    isize w = sys_write(fd, buf + off, len - off);
    if (w <= 0) return;
    off += (usize)w;
  }
}
static void write_str(const char *s) {
  write_all(1, s, s_len(s));
}

static usize json_escape(const char *src, usize src_len, char *dst, usize dst_cap) {
  static const char hex[] = "0123456789abcdef";
  usize o = 0;
  for (usize i = 0; i < src_len && o + 6 < dst_cap; i++) {
    u8 c = (u8)src[i];
    if (c == '"') { dst[o++] = '\\'; dst[o++] = '"'; }
    else if (c == '\\') { dst[o++] = '\\'; dst[o++] = '\\'; }
    else if (c == '\n') { dst[o++] = '\\'; dst[o++] = 'n'; }
    else if (c == '\r') { dst[o++] = '\\'; dst[o++] = 'r'; }
    else if (c == '\t') { dst[o++] = '\\'; dst[o++] = 't'; }
    else if (c < 0x20) {
      dst[o++] = '\\'; dst[o++] = 'u'; dst[o++] = '0'; dst[o++] = '0';
      dst[o++] = hex[(c >> 4) & 0xf];
      dst[o++] = hex[c & 0xf];
    } else {
      dst[o++] = (char)c;
    }
  }
  dst[o] = '\0';
  return o;
}

static isize read_line(char *out, usize cap) {
  usize n = 0;
  for (;;) {
    if (g_in_pos >= g_in_len) {
      isize r = sys_read(0, g_in_buf, IN_CAP);
      if (r <= 0) {
        if (n == 0) return -1;
        out[n] = '\0';
        return (isize)n;
      }
      g_in_pos = 0;
      g_in_len = (usize)r;
    }
    char c = (char)g_in_buf[g_in_pos++];
    if (c == '\n') {
      out[n] = '\0';
      return (isize)n;
    }
    if (n + 1 < cap) out[n++] = c;
  }
}

/* Locate JSON key at object level (depth == 1) and return pointer to value. */
static const char *find_key_at_depth1(const char *json, usize len, const char *key) {
  usize klen = s_len(key);
  int depth = 0;
  int in_str = 0;
  usize i = 0;
  while (i < len) {
    char c = json[i];
    if (in_str) {
      if (c == '\\' && i + 1 < len) { i += 2; continue; }
      if (c == '"') in_str = 0;
      i++;
      continue;
    }
    if (c == '{' || c == '[') { depth++; i++; continue; }
    if (c == '}' || c == ']') { depth--; i++; continue; }
    if (c == '"' && depth == 1) {
      usize start = i + 1;
      usize j = start;
      while (j < len) {
        if (json[j] == '\\' && j + 1 < len) { j += 2; continue; }
        if (json[j] == '"') break;
        j++;
      }
      if (j < len && (j - start) == klen) {
        int match = 1;
        for (usize k = 0; k < klen; k++) {
          if (json[start + k] != key[k]) { match = 0; break; }
        }
        usize p = j + 1;
        while (p < len && is_ws(json[p])) p++;
        if (match && p < len && json[p] == ':') {
          p++;
          while (p < len && is_ws(json[p])) p++;
          return json + p;
        }
      }
      i = (j < len) ? (j + 1) : len;
      continue;
    }
    i++;
  }
  return 0;
}

static int extract_json_string(const char *val, char *out, usize cap) {
  if (!val || *val != '"') return 0;
  val++;
  usize o = 0;
  while (*val && *val != '"') {
    if (*val == '\\' && val[1]) {
      val++;
      if (*val == 'n') { if (o + 1 < cap) out[o++] = '\n'; }
      else if (*val == 't') { if (o + 1 < cap) out[o++] = '\t'; }
      else if (*val == 'r') { if (o + 1 < cap) out[o++] = '\r'; }
      else { if (o + 1 < cap) out[o++] = *val; }
      val++;
    } else {
      if (o + 1 < cap) out[o++] = *val;
      val++;
    }
  }
  if (*val != '"') return 0;
  out[o] = '\0';
  return 1;
}

static int extract_raw_id(const char *val, char *out, usize cap) {
  if (!val) return 0;
  usize o = 0;
  if (*val == '"') {
    if (o + 1 < cap) out[o++] = *val++;
    while (*val && *val != '"') {
      if (*val == '\\' && val[1]) {
        if (o + 2 < cap) { out[o++] = *val++; out[o++] = *val++; }
        else break;
      } else {
        if (o + 1 < cap) out[o++] = *val++;
        else break;
      }
    }
    if (*val == '"' && o + 1 < cap) out[o++] = *val++;
    else return 0;
    out[o] = '\0';
    return 1;
  }
  if (*val == '-' || is_digit(*val)) {
    if (*val == '-' && o + 1 < cap) out[o++] = *val++;
    usize d0 = o;
    while (is_digit(*val) && o + 1 < cap) out[o++] = *val++;
    if (o == d0) return 0;
    out[o] = '\0';
    return 1;
  }
  if (val[0] == 'n' && val[1] == 'u' && val[2] == 'l' && val[3] == 'l') {
    out[0] = 'n'; out[1] = 'u'; out[2] = 'l'; out[3] = 'l'; out[4] = '\0';
    return 1;
  }
  return 0;
}

static int run_sh_capture(const char *script_path, char *out, usize cap, usize *out_len) {
  int fds[2];
  if (sys_pipe2(fds, O_CLOEXEC) < 0) return -1;
  long pid = sys_fork();
  if (pid < 0) {
    sys_close(fds[0]);
    sys_close(fds[1]);
    return -1;
  }
  if (pid == 0) {
    sys_close(fds[0]);
    sys_dup2(fds[1], 1);
    sys_dup2(fds[1], 2);
    sys_close(fds[1]);
    char *argv[3];
    argv[0] = "/bin/sh";
    argv[1] = (char *)script_path;
    argv[2] = 0;
    sys_execve("/bin/sh", argv, g_envp);
    sys_exit_group(127);
  }
  sys_close(fds[1]);
  usize total = 0;
  for (;;) {
    if (total + 1 >= cap) {
      char sink[512];
      isize d = sys_read(fds[0], sink, sizeof(sink));
      if (d <= 0) break;
      continue;
    }
    isize r = sys_read(fds[0], out + total, cap - 1 - total);
    if (r <= 0) break;
    total += (usize)r;
  }
  out[total] = '\0';
  sys_close(fds[0]);
  int status = 0;
  sys_wait4(pid, &status, 0);
  *out_len = total;
  return (status >> 8) & 0xff;
}

static int read_manifest_file(char *out, usize cap, usize *out_len) {
  int fd = sys_openat(AT_FDCWD, "apps/pure-gs/manifest.json", O_RDONLY, 0);
  if (fd < 0) fd = sys_openat(AT_FDCWD, "../../apps/pure-gs/manifest.json", O_RDONLY, 0);
  if (fd < 0) return -1;
  usize total = 0;
  while (total + 1 < cap) {
    isize r = sys_read(fd, out + total, cap - 1 - total);
    if (r <= 0) break;
    total += (usize)r;
  }
  sys_close(fd);
  out[total] = '\0';
  *out_len = total;
  return 0;
}

static void send_error(const char *id_raw, int has_id, const char *code_str, const char *msg) {
  write_str("{\"jsonrpc\":\"2.0\",\"id\":");
  write_str(has_id ? id_raw : "null");
  write_str(",\"error\":{\"code\":");
  write_str(code_str);
  write_str(",\"message\":\"");
  write_str(msg);
  write_str("\"}}\n");
}

static void send_tool_text(const char *id_raw, const char *text, usize text_len, int is_error) {
  usize elen = json_escape(text, text_len, g_esc_buf, sizeof(g_esc_buf));
  write_str("{\"jsonrpc\":\"2.0\",\"id\":");
  write_str(id_raw);
  write_str(",\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"");
  write_all(1, g_esc_buf, elen);
  write_str("\"}],\"isError\":");
  write_str(is_error ? "true" : "false");
  write_str("}}\n");
}

static void handle_line(const char *line, usize len) {
  while (len > 0 && is_ws(*line)) { line++; len--; }
  while (len > 0 && is_ws(line[len - 1])) len--;
  if (len == 0) return;

  if (line[0] != '{' || line[len - 1] != '}') {
    send_error("null", 0, "-32700", "Parse error");
    return;
  }

  const char *id_val = find_key_at_depth1(line, len, "id");
  char id_raw[128];
  int has_id = 0;
  if (id_val) {
    if (!extract_raw_id(id_val, id_raw, sizeof(id_raw))) {
      send_error("null", 0, "-32600", "Invalid Request");
      return;
    }
    has_id = 1;
  }

  const char *method_val = find_key_at_depth1(line, len, "method");
  char method[128];
  if (!method_val || !extract_json_string(method_val, method, sizeof(method))) {
    send_error(id_raw, has_id, "-32600", "Invalid Request");
    return;
  }

  if (s_eq(method, "notifications/initialized")) {
    return;
  }
  if (!has_id) {
    return;
  }

  if (s_eq(method, "initialize")) {
    write_str("{\"jsonrpc\":\"2.0\",\"id\":");
    write_str(id_raw);
    write_str(",\"result\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{\"tools\":{}},\"serverInfo\":{\"name\":\"gs-code-mcp-zero-libc\",\"version\":\"0.1.0\"}}}\n");
    return;
  }

  if (s_eq(method, "ping")) {
    write_str("{\"jsonrpc\":\"2.0\",\"id\":");
    write_str(id_raw);
    write_str(",\"result\":{}}\n");
    return;
  }

  if (s_eq(method, "tools/list")) {
    write_str("{\"jsonrpc\":\"2.0\",\"id\":");
    write_str(id_raw);
    write_str(",\"result\":{\"tools\":[");
    write_str("{\"name\":\"gs_doctor\",\"description\":\"Run read-only GS Code zero-libc doctor gates (scripts/gs-doctor.sh)\",\"inputSchema\":{\"type\":\"object\",\"properties\":{}}},");
    write_str("{\"name\":\"gs_verify\",\"description\":\"Run read-only GS Code release seal verification (scripts/gs-release-check.sh)\",\"inputSchema\":{\"type\":\"object\",\"properties\":{}}},");
    write_str("{\"name\":\"gs_list_apps\",\"description\":\"Read canonical pure-GS apps manifest (apps/pure-gs/manifest.json) via direct syscall\",\"inputSchema\":{\"type\":\"object\",\"properties\":{}}}");
    write_str("]}}\n");
    return;
  }

  if (s_eq(method, "tools/call")) {
    const char *params_val = find_key_at_depth1(line, len, "params");
    char tool_name[128];
    tool_name[0] = '\0';
    if (params_val && *params_val == '{') {
      usize plen = len - (usize)(params_val - line);
      const char *name_val = find_key_at_depth1(params_val, plen, "name");
      if (!name_val || !extract_json_string(name_val, tool_name, sizeof(tool_name))) {
        send_error(id_raw, 1, "-32602", "Invalid params");
        return;
      }
    } else {
      send_error(id_raw, 1, "-32602", "Invalid params");
      return;
    }

    if (s_eq(tool_name, "gs_list_apps")) {
      usize flen = 0;
      if (read_manifest_file(g_file_buf, sizeof(g_file_buf), &flen) == 0) {
        send_tool_text(id_raw, g_file_buf, flen, 0);
      } else {
        const char *m = "apps/pure-gs/manifest.json not found";
        send_tool_text(id_raw, m, s_len(m), 1);
      }
      return;
    }

    if (s_eq(tool_name, "gs_doctor")) {
      usize olen = 0;
      int rc = run_sh_capture("scripts/gs-doctor.sh", g_cmd_out, sizeof(g_cmd_out), &olen);
      send_tool_text(id_raw, g_cmd_out, olen, rc != 0);
      return;
    }

    if (s_eq(tool_name, "gs_verify")) {
      usize olen = 0;
      int rc = run_sh_capture("scripts/gs-release-check.sh", g_cmd_out, sizeof(g_cmd_out), &olen);
      send_tool_text(id_raw, g_cmd_out, olen, rc != 0);
      return;
    }

    send_error(id_raw, 1, "-32602", "Unknown tool");
    return;
  }

  send_error(id_raw, 1, "-32601", "Method not found");
}

void gs_main(long argc, char **argv, char **envp) {
  (void)argc;
  (void)argv;
  g_envp = envp;
  for (;;) {
    isize n = read_line(g_line, sizeof(g_line));
    if (n < 0) break;
    handle_line(g_line, (usize)n);
  }
  sys_exit_group(0);
}

__asm__(
  ".global _start\n"
  "_start:\n"
  "  xor %rbp, %rbp\n"
  "  mov (%rsp), %rdi\n"
  "  lea 8(%rsp), %rsi\n"
  "  lea 8(%rsi,%rdi,8), %rdx\n"
  "  and $-16, %rsp\n"
  "  call gs_main\n"
  "  mov $231, %eax\n"
  "  xor %edi, %edi\n"
  "  syscall\n"
);
