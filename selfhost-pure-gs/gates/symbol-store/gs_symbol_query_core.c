typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD      (-100)
#define O_RDONLY      0
#define O_NOFOLLOW    0x20000
#define S_IFMT        0170000U
#define S_IFREG       0100000U
#define S_IFLNK       0120000U

#define MAX_FILE      (1024 * 1024)
#define MAX_FNS       1024
#define MAX_NAME      96
#define MAX_DEPS      256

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
static struct fn_entry g_fns[MAX_FNS];
static u64 g_fn_count;
static u32 g_deps[MAX_DEPS];
static u64 g_dep_count;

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

static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static void load_file(const char *path) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) fail(3, "ERR_FILE_MISSING");
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK");
    if (fmt != S_IFREG) fail(3, "ERR_NOT_REG");
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) fail(4, "ERR_OPEN_NOFOLLOW");
    g_file_len = 0;
    for (;;) {
        if (g_file_len >= MAX_FILE) { gs_sys_close(fd); fail(6, "ERR_FILE_TOO_LARGE"); }
        i64 r = gs_sys_read(fd, g_file + g_file_len, MAX_FILE - g_file_len);
        if (r < 0) { gs_sys_close(fd); fail(6, "ERR_READ"); }
        if (r == 0) break;
        g_file_len += (u64)r;
    }
    gs_sys_close(fd);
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

static void collect_deps(u64 idx) {
    g_dep_count = 0;
    u64 start = g_fns[idx].start;
    u64 end = g_fns[idx].end;
    u64 p = start;
    while (p < end) {
        if (is_ident_start(g_file[p])) {
            u64 ns = p;
            while (p < end && is_ident(g_file[p])) p++;
            u64 nl = p - ns;
            u64 q = p;
            while (q < end && g_file[q] == ' ') q++;
            if (q < end && g_file[q] == '(' && nl > 0 && nl < MAX_NAME) {
                char buf[MAX_NAME];
                for (u64 i = 0; i < nl; i++) buf[i] = (char)g_file[ns + i];
                buf[nl] = '\0';
                i64 target = find_fn(buf);
                if (target >= 0 && (u64)target != idx) {
                    int seen = 0;
                    for (u64 k = 0; k < g_dep_count; k++) {
                        if (g_deps[k] == (u32)target) { seen = 1; break; }
                    }
                    if (!seen && g_dep_count < MAX_DEPS) g_deps[g_dep_count++] = (u32)target;
                }
            }
        } else {
            p++;
        }
    }
}

static u64 compute_query_bytes(u64 idx) {
    u64 q = g_fns[idx].end - g_fns[idx].start;
    for (u64 k = 0; k < g_dep_count; k++) {
        u32 di = g_deps[k];
        q += (g_fns[di].sig_end - g_fns[di].start) + 1;
    }
    return q;
}

static void emit_sha256_span(i64 fd, u64 start, u64 end) {
    u8 dig[32], hex[64];
    gs_sha256(g_file + start, end - start, dig);
    gs_hex_encode(dig, 32, hex);
    gs_sys_write_all(fd, hex, 64);
}

static i64 gs_main(int argc, char **argv) {
    if (argc < 3 || !argv[1] || !argv[2] || !argv[2][0]) fail(2, "ERR_USAGE");
    const char *cmd = argv[1];
    load_file(argv[2]);
    parse_fns();

    if (cstr_eq(cmd, "list")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        write_s(1, "fn_count="); write_u64(1, g_fn_count);
        write_s(1, " file_bytes="); write_u64(1, g_file_len); write_s(1, "\n");
        for (u64 i = 0; i < g_fn_count; i++) {
            collect_deps(i);
            write_s(1, g_fns[i].name);
            write_s(1, " line="); write_u64(1, g_fns[i].line);
            write_s(1, " bytes="); write_u64(1, g_fns[i].end - g_fns[i].start);
            write_s(1, " deps="); write_u64(1, g_dep_count);
            write_s(1, "\n");
        }
        return 0;
    }

    if (cstr_eq(cmd, "stats") || cstr_eq(cmd, "query")) {
        if (argc != 4 || !argv[3] || !argv[3][0]) fail(2, "ERR_USAGE");
        i64 idx = find_fn(argv[3]);
        if (idx < 0) fail(5, "ERR_SYMBOL_NOT_FOUND");
        u64 ui = (u64)idx;
        collect_deps(ui);
        u64 qbytes = compute_query_bytes(ui);
        u64 saved = (g_file_len > qbytes) ? (g_file_len - qbytes) : 0;
        u64 pct = (g_file_len > 0) ? ((saved * 100ULL) / g_file_len) : 0;

        if (cstr_eq(cmd, "stats")) {
            write_s(1, "SYMBOL_QUERY=PASS symbol="); write_s(1, g_fns[ui].name);
            write_s(1, " line="); write_u64(1, g_fns[ui].line);
            write_s(1, " file_bytes="); write_u64(1, g_file_len);
            write_s(1, " query_bytes="); write_u64(1, qbytes);
            write_s(1, " saved_bytes="); write_u64(1, saved);
            write_s(1, " saved_pct="); write_u64(1, pct);
            write_s(1, " deps="); write_u64(1, g_dep_count);
            write_s(1, " symbol_sha256="); emit_sha256_span(1, g_fns[ui].start, g_fns[ui].end);
            write_s(1, "\n");
            return 0;
        }
        write_s(1, "# symbol="); write_s(1, g_fns[ui].name);
        write_s(1, " line="); write_u64(1, g_fns[ui].line);
        write_s(1, " query_bytes="); write_u64(1, qbytes);
        write_s(1, " file_bytes="); write_u64(1, g_file_len);
        write_s(1, " saved_pct="); write_u64(1, pct);
        write_s(1, " sha256="); emit_sha256_span(1, g_fns[ui].start, g_fns[ui].end);
        write_s(1, "\n");
        for (u64 k = 0; k < g_dep_count; k++) {
            u32 di = g_deps[k];
            write_s(1, "# dep: ");
            gs_sys_write_all(1, g_file + g_fns[di].start, g_fns[di].sig_end - g_fns[di].start);
            write_s(1, "\n");
        }
        gs_sys_write_all(1, g_file + g_fns[ui].start, g_fns[ui].end - g_fns[ui].start);
        return 0;
    }

    fail(2, "ERR_UNKNOWN_CMD");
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
