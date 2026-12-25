#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 cutover scanner & pure-GS regression gate.
 * Uses direct Linux x86-64 syscalls (openat, getdents64, close) with zero heap
 * and bounded stack depth (max_depth=16).
 *
 * Modes:
 *   --selftest
 *   --guard-pure <selfhost-pure-gs-dir>
 *   --scan-src <src-dir>
 *   --check-cutover <repo-root>
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   201 = forbidden JS/TS/PY file detected inside selfhost-pure-gs
 *   202 = unreadable directory or traversal error
 */

#define SYS_CLOSE      3
#define SYS_GETDENTS64 217
#define SYS_OPENAT     257
#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_DIRECTORY    0200000
#define DT_DIR         4
#define MAX_DEPTH      16

struct linux_dirent64 {
    uint64_t d_ino;
    int64_t  d_off;
    uint16_t d_reclen;
    uint8_t  d_type;
    char     d_name[];
};

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int ends_with(const char *s, const char *suf) {
    uint64_t ls = gs_cstr_len(s);
    uint64_t lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return gs_mem_eq(s + (ls - lf), suf, lf);
}

/* Extension classification:
 *   1 = JS/TS (.js, .mjs, .ts, .cjs, .jsx, .tsx)
 *   2 = PY (.py)
 *   3 = GS (.gs)
 *   0 = other
 */
static int classify_ext(const char *name) {
    if (ends_with(name, ".js") || ends_with(name, ".mjs") || ends_with(name, ".ts") ||
        ends_with(name, ".cjs") || ends_with(name, ".jsx") || ends_with(name, ".tsx")) {
        return 1;
    }
    if (ends_with(name, ".py")) return 2;
    if (ends_with(name, ".gs")) return 3;
    return 0;
}

static int join_path(const char *base, const char *name, char *out, uint64_t cap) {
    uint64_t lb = gs_cstr_len(base);
    uint64_t ln = gs_cstr_len(name);
    if (lb + 1u + ln + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < lb; i++) out[p++] = base[i];
    if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    for (uint64_t i = 0; i < ln; i++) out[p++] = name[i];
    out[p] = '\0';
    return 1;
}

typedef struct {
    uint64_t js_ts;
    uint64_t py;
    uint64_t gs;
    uint64_t other;
} bucket;

typedef struct {
    bucket generated;
    bucket adapters;
    bucket stdlib;
    bucket selfhost;
    bucket root_other;
    uint64_t total_files;
    uint64_t forbidden_found;
    int stop_on_forbidden;
} scan_stats;

static bucket *pick_bucket(scan_stats *st, const char *top_dir) {
    if (cstr_eq(top_dir, "generated")) return &st->generated;
    if (cstr_eq(top_dir, "adapters"))  return &st->adapters;
    if (cstr_eq(top_dir, "stdlib"))    return &st->stdlib;
    if (cstr_eq(top_dir, "selfhost"))  return &st->selfhost;
    return &st->root_other;
}

static uint8_t DENT_BUFS[MAX_DEPTH][4096];

static int walk_dir(const char *path, int depth, const char *top_dir, scan_stats *st) {
    if (depth >= MAX_DEPTH) return 202;
    int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)path, O_RDONLY | O_DIRECTORY);
    if (fd < 0) return 202;
    uint8_t *buf = DENT_BUFS[depth];
    for (;;) {
        int64_t n = sc3(SYS_GETDENTS64, fd, (int64_t)buf, 4096);
        if (n < 0) { (void)sc1(SYS_CLOSE, fd); return 202; }
        if (n == 0) break;
        int64_t pos = 0;
        while (pos < n) {
            const struct linux_dirent64 *d = (const struct linux_dirent64 *)(buf + pos);
            const char *name = d->d_name;
            pos += (int64_t)d->d_reclen;
            if (cstr_eq(name, ".") || cstr_eq(name, "..")) continue;
            char child[768];
            if (!join_path(path, name, child, sizeof(child))) {
                (void)sc1(SYS_CLOSE, fd);
                return 202;
            }
            if (d->d_type == DT_DIR) {
                const char *next_top = (depth == 0) ? name : top_dir;
                int rc = walk_dir(child, depth + 1, next_top, st);
                if (rc != 0) { (void)sc1(SYS_CLOSE, fd); return rc; }
            } else {
                int kind = classify_ext(name);
                st->total_files++;
                bucket *b = pick_bucket(st, (depth == 0) ? "" : top_dir);
                if (kind == 1) {
                    b->js_ts++;
                    st->forbidden_found++;
                    if (st->stop_on_forbidden) {
                        write_cstr(2, "FORBIDDEN=");
                        write_cstr(2, child);
                        write_cstr(2, "\n");
                        (void)sc1(SYS_CLOSE, fd);
                        return 201;
                    }
                } else if (kind == 2) {
                    b->py++;
                    st->forbidden_found++;
                    if (st->stop_on_forbidden) {
                        write_cstr(2, "FORBIDDEN=");
                        write_cstr(2, child);
                        write_cstr(2, "\n");
                        (void)sc1(SYS_CLOSE, fd);
                        return 201;
                    }
                } else if (kind == 3) {
                    b->gs++;
                } else {
                    b->other++;
                }
            }
        }
    }
    (void)sc1(SYS_CLOSE, fd);
    return 0;
}

static void write_bucket(const char *name, const bucket *b) {
    write_cstr(1, "\""); write_cstr(1, name);
    write_cstr(1, "\":{\"js_ts\":"); write_u64(1, b->js_ts);
    write_cstr(1, ",\"py\":"); write_u64(1, b->py);
    write_cstr(1, ",\"gs\":"); write_u64(1, b->gs);
    write_cstr(1, ",\"other\":"); write_u64(1, b->other);
    write_cstr(1, "}");
}

static void print_scan_json(const scan_stats *st) {
    uint64_t total_js = st->generated.js_ts + st->adapters.js_ts + st->stdlib.js_ts +
                        st->selfhost.js_ts + st->root_other.js_ts;
    uint64_t total_py = st->generated.py + st->adapters.py + st->stdlib.py +
                        st->selfhost.py + st->root_other.py;
    uint64_t total_gs = st->generated.gs + st->adapters.gs + st->stdlib.gs +
                        st->selfhost.gs + st->root_other.gs;
    write_cstr(1, "{\"total_files\":"); write_u64(1, st->total_files);
    write_cstr(1, ",\"js_ts\":"); write_u64(1, total_js);
    write_cstr(1, ",\"py\":"); write_u64(1, total_py);
    write_cstr(1, ",\"gs\":"); write_u64(1, total_gs);
    write_cstr(1, ",\"buckets\":{");
    write_bucket("generated", &st->generated); write_cstr(1, ",");
    write_bucket("adapters", &st->adapters); write_cstr(1, ",");
    write_bucket("stdlib", &st->stdlib); write_cstr(1, ",");
    write_bucket("selfhost", &st->selfhost); write_cstr(1, ",");
    write_bucket("root_other", &st->root_other);
    write_cstr(1, "}}\n");
}

static void zero_stats(scan_stats *st) {
    uint8_t *p = (uint8_t *)st;
    for (uint64_t i = 0; i < sizeof(*st); i++) p[i] = 0;
}

static int run_selftest(void) {
    if (classify_ext("foo.js") != 1 || classify_ext("foo.mjs") != 1 ||
        classify_ext("foo.ts") != 1 || classify_ext("foo.cjs") != 1 ||
        classify_ext("foo.jsx") != 1 || classify_ext("foo.tsx") != 1) return 30;
    if (classify_ext("bar.py") != 2) return 30;
    if (classify_ext("baz.gs") != 3) return 30;
    if (classify_ext("README.md") != 0 || classify_ext("a.elf") != 0) return 30;
    char out[64];
    if (!join_path("/a/b", "c.gs", out, sizeof(out)) || !cstr_eq(out, "/a/b/c.gs")) return 30;
    if (!join_path("/a/b/", "c.gs", out, sizeof(out)) || !cstr_eq(out, "/a/b/c.gs")) return 30;
    write_cstr(1, "SELFTEST_OK ext_rules=10 path_join=2\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (cstr_eq(cmd, "--guard-pure") && argc == 3) {
        scan_stats st;
        zero_stats(&st);
        st.stop_on_forbidden = 1;
        int rc = walk_dir(argv[2], 0, "", &st);
        if (rc != 0) return rc;
        write_cstr(1, "PURE_GS_GUARD=PASS files=");
        write_u64(1, st.total_files);
        write_cstr(1, " forbidden=0\n");
        return 0;
    }

    if (cstr_eq(cmd, "--scan-src") && argc == 3) {
        scan_stats st;
        zero_stats(&st);
        int rc = walk_dir(argv[2], 0, "", &st);
        if (rc != 0) return rc;
        print_scan_json(&st);
        return 0;
    }

    if (cstr_eq(cmd, "--check-cutover") && argc == 3) {
        char pure_dir[512], src_dir[512];
        if (!join_path(argv[2], "selfhost-pure-gs", pure_dir, sizeof(pure_dir)) ||
            !join_path(argv[2], "src", src_dir, sizeof(src_dir))) return 202;
        scan_stats pure_st, src_st;
        zero_stats(&pure_st);
        pure_st.stop_on_forbidden = 1;
        int rc = walk_dir(pure_dir, 0, "", &pure_st);
        if (rc != 0) return rc;
        zero_stats(&src_st);
        rc = walk_dir(src_dir, 0, "", &src_st);
        if (rc != 0) return rc;
        write_cstr(1, "PURE_GS_GUARD=PASS files=");
        write_u64(1, pure_st.total_files);
        write_cstr(1, " forbidden=0\n");
        print_scan_json(&src_st);
        return 0;
    }

    return 2;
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
