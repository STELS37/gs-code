#include <stdint.h>

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t used;
} GsArena;

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, GsArena *scratch);

#define SYS_close       3
#define SYS_getdents64  217
#define SYS_openat      257

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_DIRECTORY     0x10000
#define O_NOFOLLOW      0400000
#define O_CLOEXEC       0x80000

#define ERR_ENOENT      (-2)
#define ERR_EINTR       (-4)
#define ERR_ENOTDIR     (-20)

#define MAX_MANIFEST_BYTES (4u * 1024u * 1024u)
#define SCRATCH_BYTES      (256u * 1024u)
#define MAX_DIRS           128
#define MAX_NAME_LEN       128
#define DIRBUF_BYTES       (32u * 1024u)

static uint8_t g_buf[MAX_MANIFEST_BYTES];
static uint8_t g_scratch_mem[SCRATCH_BYTES];
static uint8_t g_dirbuf[DIRBUF_BYTES];
static char g_names[MAX_DIRS][MAX_NAME_LEN];

static inline int64_t sys_openat(int64_t dfd, const char *path, int64_t flags, int64_t mode) {
    int64_t ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(SYS_openat), "D"(dfd), "S"(path), "d"(flags | O_NOFOLLOW), "r"((int64_t)mode)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline int64_t sys_close(int64_t fd) {
    int64_t ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(SYS_close), "D"(fd)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline int64_t sys_getdents64(int64_t fd, void *dirp, uint64_t count) {
    int64_t ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(SYS_getdents64), "D"(fd), "S"(dirp), "d"(count)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int starts_with(const char *s, const char *pfx) {
    uint64_t i = 0;
    while (pfx[i]) {
        if (s[i] != pfx[i]) return 0;
        i++;
    }
    return 1;
}

static int cstr_cmp(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if ((uint8_t)a[i] != (uint8_t)b[i]) {
            return ((uint8_t)a[i] < (uint8_t)b[i]) ? -1 : 1;
        }
        i++;
    }
    if (a[i] == b[i]) return 0;
    return a[i] ? 1 : -1;
}

static void cstr_copy(char *dst, const char *src, uint64_t cap) {
    uint64_t i = 0;
    while (i + 1 < cap && src[i]) {
        dst[i] = src[i];
        i++;
    }
    dst[i] = '\0';
}

static char *fmt_str(char *p, const char *s) {
    while (*s) *p++ = *s++;
    return p;
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) *p++ = tmp[--i];
    return p;
}

static char *fmt_i64(char *p, int64_t v) {
    if (v < 0) {
        *p++ = '-';
        return fmt_u64(p, (uint64_t)(-v));
    }
    return fmt_u64(p, (uint64_t)v);
}

static int is_ws(uint8_t c) {
    return (c == ' ' || c == '\t' || c == '\r' || c == '\n');
}

static int is_target_prefix(const char *name) {
    return starts_with(name, "office-") ||
           starts_with(name, "banking-") ||
           starts_with(name, "sales-");
}

static int read_fd_all(int64_t fd, uint8_t *buf, uint64_t cap, uint64_t *out_len) {
    uint64_t total = 0;
    for (;;) {
        if (total >= cap) {
            uint8_t extra;
            int64_t n = gs_sys_read(fd, &extra, 1u);
            if (n == ERR_EINTR) continue;
            if (n > 0) return -10;
            break;
        }
        int64_t n = gs_sys_read(fd, buf + total, cap - total);
        if (n == ERR_EINTR) continue;
        if (n < 0) return -11;
        if (n == 0) break;
        total += (uint64_t)n;
    }
    *out_len = total;
    return 0;
}

static int64_t validate_manifest_buf(const uint8_t *buf, uint64_t len, GsArena *scratch) {
    if (len == 0) return -12;
    uint64_t i = 0;
    while (i < len && is_ws(buf[i])) i++;
    if (i >= len || buf[i] != '{') return -13;
    return gs_json_validate_strict(buf, len, scratch);
}

static int run_selftest(void) {
    GsArena sc;
    sc.base = g_scratch_mem;
    sc.cap = SCRATCH_BYTES;
    sc.used = 0;

    const char *ok_obj = "{\"schema\":\"v1\",\"a\":{\"a\":1}}";
    if (validate_manifest_buf((const uint8_t *)ok_obj, gs_cstr_len(ok_obj), &sc) != 0) return 1;

    const char *dup_obj = "{\"a\":1,\"a\":2}";
    if (validate_manifest_buf((const uint8_t *)dup_obj, gs_cstr_len(dup_obj), &sc) != -2) return 2;

    const char *arr_root = "[1,2,3]";
    if (validate_manifest_buf((const uint8_t *)arr_root, gs_cstr_len(arr_root), &sc) != -13) return 3;

    const char *empty_buf = "";
    if (validate_manifest_buf((const uint8_t *)empty_buf, 0, &sc) != -12) return 4;

    const char *msg = "OPT_MANIFESTS_GATE_SELFTEST=OK checks=4/4\n";
    (void)gs_sys_write_all(1, msg, gs_cstr_len(msg));
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc != 1) {
        const char *u = "OPT_MANIFESTS_GATE=FAIL reason=usage\n";
        (void)gs_sys_write_all(2, u, gs_cstr_len(u));
        return 8;
    }

    int64_t dfd = sys_openat(AT_FDCWD, "/opt", O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) {
        const char *e = "OPT_MANIFESTS_GATE=FAIL reason=open_opt\n";
        (void)gs_sys_write_all(2, e, gs_cstr_len(e));
        return 2;
    }

    uint64_t n_dirs = 0;
    int truncated = 0;
    for (;;) {
        int64_t nread = sys_getdents64(dfd, g_dirbuf, DIRBUF_BYTES);
        if (nread == ERR_EINTR) continue;
        if (nread < 0) {
            (void)sys_close(dfd);
            const char *e = "OPT_MANIFESTS_GATE=FAIL reason=getdents64\n";
            (void)gs_sys_write_all(2, e, gs_cstr_len(e));
            return 2;
        }
        if (nread == 0) break;

        uint64_t off = 0;
        while (off < (uint64_t)nread) {
            uint16_t reclen = *(const uint16_t *)(g_dirbuf + off + 16);
            if (reclen < 20 || off + reclen > (uint64_t)nread) {
                (void)sys_close(dfd);
                return 2;
            }
            const char *name = (const char *)(g_dirbuf + off + 19);
            if (is_target_prefix(name)) {
                if (n_dirs >= MAX_DIRS || gs_cstr_len(name) >= MAX_NAME_LEN) {
                    truncated = 1;
                } else {
                    cstr_copy(g_names[n_dirs], name, MAX_NAME_LEN);
                    n_dirs++;
                }
            }
            off += reclen;
        }
    }
    (void)sys_close(dfd);

    if (truncated) {
        const char *e = "OPT_MANIFESTS_GATE=FAIL reason=dir_table_overflow\n";
        (void)gs_sys_write_all(2, e, gs_cstr_len(e));
        return 2;
    }

    /* Deterministic insertion sort */
    for (uint64_t i = 1; i < n_dirs; i++) {
        char tmp[MAX_NAME_LEN];
        cstr_copy(tmp, g_names[i], MAX_NAME_LEN);
        int64_t j = (int64_t)i - 1;
        while (j >= 0 && cstr_cmp(g_names[j], tmp) > 0) {
            cstr_copy(g_names[j + 1], g_names[j], MAX_NAME_LEN);
            j--;
        }
        cstr_copy(g_names[j + 1], tmp, MAX_NAME_LEN);
    }

    GsArena scratch;
    scratch.base = g_scratch_mem;
    scratch.cap = SCRATCH_BYTES;
    scratch.used = 0;

    uint64_t pass = 0;
    uint64_t fail = 0;
    uint64_t total_bytes = 0;

    for (uint64_t i = 0; i < n_dirs; i++) {
        char path[256];
        char *p = path;
        p = fmt_str(p, "/opt/");
        p = fmt_str(p, g_names[i]);
        p = fmt_str(p, "/current/RELEASE_MANIFEST.json");
        *p = '\0';

        int64_t fd = sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd == ERR_ENOENT || fd == ERR_ENOTDIR) {
            continue;
        }
        if (fd < 0) {
            char line[384];
            char *q = line;
            q = fmt_str(q, "FAIL rc=");
            q = fmt_i64(q, fd);
            q = fmt_str(q, " ");
            q = fmt_str(q, path);
            q = fmt_str(q, "\n");
            (void)gs_sys_write_all(2, line, (uint64_t)(q - line));
            fail++;
            continue;
        }

        uint64_t fsz = 0;
        int rrc = read_fd_all(fd, g_buf, MAX_MANIFEST_BYTES, &fsz);
        (void)sys_close(fd);
        if (rrc != 0) {
            char line[384];
            char *q = line;
            q = fmt_str(q, "FAIL rc=");
            q = fmt_i64(q, rrc);
            q = fmt_str(q, " ");
            q = fmt_str(q, path);
            q = fmt_str(q, "\n");
            (void)gs_sys_write_all(2, line, (uint64_t)(q - line));
            fail++;
            continue;
        }

        int64_t vrc = validate_manifest_buf(g_buf, fsz, &scratch);
        if (vrc != 0) {
            char line[384];
            char *q = line;
            q = fmt_str(q, "FAIL rc=");
            q = fmt_i64(q, vrc);
            q = fmt_str(q, " ");
            q = fmt_str(q, path);
            q = fmt_str(q, "\n");
            (void)gs_sys_write_all(2, line, (uint64_t)(q - line));
            fail++;
            continue;
        }

        total_bytes += fsz;
        pass++;
        char line[384];
        char *q = line;
        q = fmt_str(q, "OK ");
        q = fmt_u64(q, fsz);
        q = fmt_str(q, " ");
        q = fmt_str(q, path);
        q = fmt_str(q, "\n");
        (void)gs_sys_write_all(1, line, (uint64_t)(q - line));
    }

    if (pass == 0 && fail == 0) {
        const char *e = "OPT_MANIFESTS_GATE=FAIL reason=zero_manifests_found\n";
        (void)gs_sys_write_all(2, e, gs_cstr_len(e));
        return 2;
    }

    char sum[256];
    char *s = sum;
    if (fail == 0) {
        s = fmt_str(s, "OPT_MANIFESTS_GATE=OK pass=");
    } else {
        s = fmt_str(s, "OPT_MANIFESTS_GATE=FAIL pass=");
    }
    s = fmt_u64(s, pass);
    s = fmt_str(s, " fail=");
    s = fmt_u64(s, fail);
    s = fmt_str(s, " total=");
    s = fmt_u64(s, pass + fail);
    s = fmt_str(s, " bytes=");
    s = fmt_u64(s, total_bytes);
    s = fmt_str(s, "\n");
    (void)gs_sys_write_all(fail == 0 ? 1 : 2, sum, (uint64_t)(s - sum));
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
