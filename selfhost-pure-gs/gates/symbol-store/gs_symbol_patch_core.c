typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_fsync(i64 fd);
extern i64 gs_sys_rename(const char *oldpath, const char *newpath);
extern i64 gs_sys_unlink(const char *path);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD      (-100)
#define O_RDONLY      0U
#define O_WRONLY      1U
#define O_CREAT       0x40U
#define O_EXCL        0x80U
#define O_NOFOLLOW    0x20000U
#define O_CLOEXEC     0x80000U
#define S_IFMT        0170000U
#define S_IFREG       0100000U
#define S_IFLNK       0120000U

#define MAX_FILE      (1024 * 1024)
#define MAX_REPL      (256 * 1024)
#define MAX_FNS       1024
#define MAX_NAME      96
#define MAX_CALLERS   128
#define MAX_PATH      4096

struct linux_stat_x86_64 { u8 raw[144]; };

struct fn_entry {
    char name[MAX_NAME];
    u64 name_len;
    u64 start;
    u64 end;
    u64 sig_end;
    u64 line;
};

static u8 g_file[MAX_FILE];
static u64 g_file_len;
static u8 g_repl[MAX_REPL];
static u64 g_repl_len;
static u8 g_out[MAX_FILE];
static u64 g_out_len;
static struct fn_entry g_fns[MAX_FNS];
static u64 g_fn_count;
static u32 g_callers[MAX_CALLERS];
static u64 g_caller_count;
static char g_tmp_path[MAX_PATH];

static i64 sys_getpid(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(39L) : "rcx", "r11", "memory");
    return ret;
}

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }

static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int is_hex_lower(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int is_ident(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_';
}

static int is_ident_start(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }

static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24];
    int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}

static void write_json_str(i64 fd, const char *s) {
    gs_sys_write_all(fd, "\"", 1);
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"') write_s(fd, "\\\"");
        else if (c == '\\') write_s(fd, "\\\\");
        else if (c == '\n') write_s(fd, "\\n");
        else if (c == '\r') write_s(fd, "\\r");
        else if (c == '\t') write_s(fd, "\\t");
        else if (c < 0x20) write_s(fd, " ");
        else gs_sys_write_all(fd, &c, 1);
    }
    gs_sys_write_all(fd, "\"", 1);
}

static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static u64 load_file_buf(const char *path, u8 *buf, u64 cap) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) fail(3, "ERR_FILE_MISSING");
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK");
    if (fmt != S_IFREG) fail(3, "ERR_NOT_REG");
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) fail(4, "ERR_OPEN_NOFOLLOW");
    u64 len = 0;
    for (;;) {
        if (len >= cap) {
            u8 probe;
            i64 pr = gs_sys_read(fd, &probe, 1);
            gs_sys_close(fd);
            if (pr > 0) fail(6, "ERR_FILE_TOO_LARGE");
            if (pr < 0) fail(6, "ERR_READ");
            break;
        }
        i64 r = gs_sys_read(fd, buf + len, cap - len);
        if (r < 0) { gs_sys_close(fd); fail(6, "ERR_READ"); }
        if (r == 0) break;
        len += (u64)r;
    }
    gs_sys_close(fd);
    return len;
}

static void sha256_hex(const u8 *data, u64 len, char out_hex[65]) {
    u8 dig[32], hex[64];
    gs_sha256(data, len, dig);
    gs_hex_encode(dig, 32, hex);
    for (int i = 0; i < 64; i++) out_hex[i] = (char)hex[i];
    out_hex[64] = '\0';
}

static int hex64_eq_ct(const char *a, const char *b) {
    u8 diff = 0;
    for (int i = 0; i < 64; i++) diff |= (u8)(a[i] ^ b[i]);
    return diff == 0;
}

static void parse_fns(void) {
    g_fn_count = 0;
    u64 pos = 0, line = 1;
    while (pos < g_file_len) {
        u64 ls = pos;
        u64 le = pos;
        while (le < g_file_len && g_file[le] != '\n') le++;
        if (le - ls >= 4 && g_file[ls] == 'f' && g_file[ls + 1] == 'n' && g_file[ls + 2] == ' ' && is_ident_start(g_file[ls + 3])) {
            u64 ns = ls + 3, ne = ns;
            while (ne < le && is_ident(g_file[ne])) ne++;
            u64 p = ne;
            while (p < le && (g_file[p] == ' ' || g_file[p] == '\t')) p++;
            if (p < le && g_file[p] == '(' && ne > ns && (ne - ns) < MAX_NAME && g_fn_count < MAX_FNS) {
                if (g_fn_count > 0) g_fns[g_fn_count - 1].end = ls;
                struct fn_entry *e = &g_fns[g_fn_count++];
                e->name_len = ne - ns;
                for (u64 i = 0; i < e->name_len; i++) e->name[i] = (char)g_file[ns + i];
                e->name[e->name_len] = '\0';
                e->start = ls;
                e->end = g_file_len;
                e->sig_end = le;
                e->line = line;
            }
        }
        pos = (le < g_file_len) ? (le + 1) : le;
        line++;
    }
}

static i64 find_fn(const char *name) {
    for (u64 i = 0; i < g_fn_count; i++) {
        if (cstr_eq(g_fns[i].name, name)) return (i64)i;
    }
    return -1;
}

static int fn_calls_symbol(u64 idx, const char *sym, u64 sym_len) {
    u64 start = g_fns[idx].start;
    u64 end = g_fns[idx].end;
    u64 p = start;
    while (p < end) {
        if (is_ident_start(g_file[p])) {
            u64 ns = p;
            while (p < end && is_ident(g_file[p])) p++;
            u64 nl = p - ns;
            if (nl == sym_len) {
                int eq = 1;
                for (u64 i = 0; i < nl; i++) {
                    if (g_file[ns + i] != (u8)sym[i]) { eq = 0; break; }
                }
                if (eq) {
                    u64 q = p;
                    while (q < end && (g_file[q] == ' ' || g_file[q] == '\t')) q++;
                    if (q < end && g_file[q] == '(') return 1;
                }
            }
        } else {
            p++;
        }
    }
    return 0;
}

static void collect_callers(u64 target_idx, const char *sym) {
    g_caller_count = 0;
    u64 slen = cstr_len(sym);
    for (u64 i = 0; i < g_fn_count; i++) {
        if (i == target_idx) continue;
        if (fn_calls_symbol(i, sym, slen)) {
            if (g_caller_count < MAX_CALLERS) g_callers[g_caller_count++] = (u32)i;
        }
    }
}

static u64 validate_replacement_and_sig_end(const char *sym) {
    if (g_repl_len < 5) fail(7, "ERR_EMPTY_OR_SHORT_REPL");
    if (!(g_repl[0] == 'f' && g_repl[1] == 'n' && g_repl[2] == ' ')) fail(7, "ERR_REPL_NOT_FN");
    u64 le = 0;
    while (le < g_repl_len && g_repl[le] != '\n') le++;
    u64 ns = 3, ne = ns;
    while (ne < le && is_ident(g_repl[ne])) ne++;
    u64 slen = cstr_len(sym);
    if (ne - ns != slen) fail(7, "ERR_REPL_SYMBOL_MISMATCH");
    for (u64 i = 0; i < slen; i++) {
        if (g_repl[ns + i] != (u8)sym[i]) fail(7, "ERR_REPL_SYMBOL_MISMATCH");
    }
    u64 p = ne;
    while (p < le && (g_repl[p] == ' ' || g_repl[p] == '\t')) p++;
    if (p >= le || g_repl[p] != '(') fail(7, "ERR_REPL_NO_OPEN_PAREN");
    return le;
}

static void build_tmp_path(const char *target) {
    u64 tlen = cstr_len(target);
    char pidbuf[24], pidrev[24];
    i64 pid = sys_getpid();
    if (pid < 0) pid = 0;
    u64 upid = (u64)pid;
    int pn = 0;
    if (upid == 0) pidrev[pn++] = '0';
    else while (upid > 0) { pidrev[pn++] = (char)('0' + (upid % 10)); upid /= 10; }
    for (int i = 0; i < pn; i++) pidbuf[i] = pidrev[pn - 1 - i];
    const char *suf = ".tmp.";
    u64 slen = 5;
    if (tlen + slen + (u64)pn + 1 >= MAX_PATH) fail(2, "ERR_PATH_TOO_LONG");
    u64 o = 0;
    for (u64 i = 0; i < tlen; i++) g_tmp_path[o++] = target[i];
    for (u64 i = 0; i < slen; i++) g_tmp_path[o++] = suf[i];
    for (int i = 0; i < pn; i++) g_tmp_path[o++] = pidbuf[i];
    g_tmp_path[o] = '\0';
}

static void atomic_write_file(const char *target) {
    build_tmp_path(target);
    i64 fd = gs_sys_openat(AT_FDCWD, g_tmp_path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0644);
    if (fd < 0) fail(8, "ERR_TMP_CREATE");
    if (gs_sys_write_all(fd, g_out, g_out_len) < 0) {
        gs_sys_close(fd);
        gs_sys_unlink(g_tmp_path);
        fail(8, "ERR_TMP_WRITE");
    }
    if (gs_sys_fsync(fd) < 0) {
        gs_sys_close(fd);
        gs_sys_unlink(g_tmp_path);
        fail(8, "ERR_TMP_FSYNC");
    }
    if (gs_sys_close(fd) < 0) {
        gs_sys_unlink(g_tmp_path);
        fail(8, "ERR_TMP_CLOSE");
    }
    if (gs_sys_rename(g_tmp_path, target) < 0) {
        gs_sys_unlink(g_tmp_path);
        fail(8, "ERR_ATOMIC_RENAME");
    }
}

static i64 gs_main(int argc, char **argv) {
    int allow_sig_change = 0;
    if (argc == 7 && argv[6] && cstr_eq(argv[6], "--allow-sig-change")) {
        allow_sig_change = 1;
    } else if (argc != 6) {
        fail(2, "ERR_USAGE");
    }
    if (!argv[1] || !cstr_eq(argv[1], "gs-patch")) fail(2, "ERR_UNKNOWN_CMD");
    const char *file_path = argv[2];
    const char *sym = argv[3];
    const char *expect_hex = argv[4];
    const char *repl_path = argv[5];
    if (!file_path || !file_path[0] || !sym || !sym[0] || !expect_hex || !repl_path || !repl_path[0]) {
        fail(2, "ERR_USAGE");
    }
    if (cstr_len(expect_hex) != 64) fail(2, "ERR_BAD_SHA256");
    for (int i = 0; i < 64; i++) {
        if (!is_hex_lower((u8)expect_hex[i])) fail(2, "ERR_BAD_SHA256");
    }

    g_file_len = load_file_buf(file_path, g_file, MAX_FILE);
    char old_file_hex[65];
    sha256_hex(g_file, g_file_len, old_file_hex);
    if (!hex64_eq_ct(old_file_hex, expect_hex)) fail(9, "ERR_HASH_MISMATCH");

    parse_fns();
    i64 idx = find_fn(sym);
    if (idx < 0) fail(5, "ERR_SYMBOL_NOT_FOUND");
    u64 ui = (u64)idx;

    g_repl_len = load_file_buf(repl_path, g_repl, MAX_REPL);
    u64 new_sig_end = validate_replacement_and_sig_end(sym);

    u64 old_sig_len = g_fns[ui].sig_end - g_fns[ui].start;
    int sig_changed = 0;
    if (old_sig_len != new_sig_end) {
        sig_changed = 1;
    } else {
        for (u64 i = 0; i < old_sig_len; i++) {
            if (g_file[g_fns[ui].start + i] != g_repl[i]) { sig_changed = 1; break; }
        }
    }

    collect_callers(ui, sym);
    if (sig_changed && g_caller_count > 0 && !allow_sig_change) {
        fail(10, "ERR_SIG_CHANGE_HAS_CALLERS");
    }

    u64 need_nl = (g_repl[g_repl_len - 1] != '\n' && g_fns[ui].end < g_file_len) ? 1 : 0;
    u64 prefix_len = g_fns[ui].start;
    u64 suffix_len = g_file_len - g_fns[ui].end;
    if (prefix_len + g_repl_len + need_nl + suffix_len > MAX_FILE) fail(6, "ERR_OUTPUT_TOO_LARGE");

    g_out_len = 0;
    for (u64 i = 0; i < prefix_len; i++) g_out[g_out_len++] = g_file[i];
    for (u64 i = 0; i < g_repl_len; i++) g_out[g_out_len++] = g_repl[i];
    if (need_nl) g_out[g_out_len++] = '\n';
    for (u64 i = 0; i < suffix_len; i++) g_out[g_out_len++] = g_file[g_fns[ui].end + i];

    char old_sym_hex[65], new_sym_hex[65], new_file_hex[65];
    sha256_hex(g_file + g_fns[ui].start, g_fns[ui].end - g_fns[ui].start, old_sym_hex);
    sha256_hex(g_out + prefix_len, g_repl_len + need_nl, new_sym_hex);
    sha256_hex(g_out, g_out_len, new_file_hex);

    atomic_write_file(file_path);

    write_s(1, "{\"status\":\"ok\",\"file\":");
    write_json_str(1, file_path);
    write_s(1, ",\"symbol\":");
    write_json_str(1, sym);
    write_s(1, ",\"old_file_sha256\":\"");
    write_s(1, old_file_hex);
    write_s(1, "\",\"new_file_sha256\":\"");
    write_s(1, new_file_hex);
    write_s(1, "\",\"old_symbol_sha256\":\"");
    write_s(1, old_sym_hex);
    write_s(1, "\",\"new_symbol_sha256\":\"");
    write_s(1, new_sym_hex);
    write_s(1, "\",\"signature_changed\":");
    write_s(1, sig_changed ? "true" : "false");
    write_s(1, ",\"affected_callers\":[");
    for (u64 k = 0; k < g_caller_count; k++) {
        if (k > 0) write_s(1, ",");
        write_json_str(1, g_fns[g_callers[k]].name);
    }
    write_s(1, "],\"atomic_rename\":true,\"old_bytes\":");
    write_u64(1, g_file_len);
    write_s(1, ",\"new_bytes\":");
    write_u64(1, g_out_len);
    write_s(1, "}\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call %P0\n"
        "mov %%rax, %%rdi\n"
        "call %P1\n"
        :
        : "i"(gs_main), "i"(gs_sys_exit_group)
        : "memory"
    );
}
