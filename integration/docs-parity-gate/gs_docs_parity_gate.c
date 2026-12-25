#include <stddef.h>
#include <stdint.h>

#define SYS_read   0
#define SYS_write  1
#define SYS_close  3
#define SYS_exit   60
#define SYS_openat 257

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define ELOOP_NEG  (-40)

#define DOC_BUF_CAP   (256 * 1024)
#define MAX_PATHS     512
#define MAX_PATH_LEN  256

static uint8_t g_doc_buf[DOC_BUF_CAP];
static char g_paths[MAX_PATHS][MAX_PATH_LEN];
static size_t g_path_count = 0;

static inline long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t s_len(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int s_eq(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int s_starts_with(const char *s, const char *prefix) {
    size_t i = 0;
    while (prefix[i]) {
        if (s[i] != prefix[i]) return 0;
        i++;
    }
    return 1;
}

static void put_fd(int fd, const char *s) {
    (void)sc3(SYS_write, fd, (long)s, (long)s_len(s));
}

static void put_s(const char *s) { put_fd(1, s); }
static void put_e(const char *s) { put_fd(2, s); }

static void put_u64_fd(int fd, uint64_t v) {
    char b[24], o[24];
    int i = 0;
    if (v == 0) {
        b[i++] = '0';
    } else {
        while (v > 0) {
            b[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    (void)sc3(SYS_write, fd, (long)o, i);
}

static void put_u64(uint64_t v) { put_u64_fd(1, v); }

static void join_path(char *out, size_t cap, const char *a, const char *b) {
    size_t i = 0, j = 0;
    while (a[j] && i + 1 < cap) out[i++] = a[j++];
    if (i > 0 && out[i - 1] != '/' && i + 1 < cap) out[i++] = '/';
    j = 0;
    while (b[j] && i + 1 < cap) out[i++] = b[j++];
    out[i] = 0;
}

static int is_repo_path_prefix(const char *p) {
    return s_starts_with(p, "integration/") ||
           s_starts_with(p, "scripts/") ||
           s_starts_with(p, "src/") ||
           s_starts_with(p, "examples/") ||
           s_starts_with(p, "docs/") ||
           s_starts_with(p, "evolution/") ||
           s_eq(p, "package.json") ||
           s_eq(p, "README.md") ||
           s_eq(p, "AGENTS.md") ||
           s_eq(p, "CITATION.cff") ||
           s_eq(p, "CONTRIBUTING.md") ||
           s_eq(p, "LICENSE") ||
           s_eq(p, "gs-agent.json") ||
           s_eq(p, "scripts") ||
           s_eq(p, "src") ||
           s_eq(p, "examples") ||
           s_eq(p, "docs");
}

static int has_traversal_segment(const char *p) {
    size_t i = 0;
    if (p[0] == '/') return 1;
    while (p[i]) {
        if ((i == 0 || p[i - 1] == '/') &&
            p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == 0)) {
            return 1;
        }
        i++;
    }
    return 0;
}

static int has_disallowed_char(const char *p) {
    for (size_t i = 0; p[i]; i++) {
        char c = p[i];
        if (c == '*' || c == '=' || c == ' ' || c == '\t' ||
            c == '\n' || c == '\r' || c == '"' || c == '\'' ||
            c == ')' || c == '(' || c == ',' || c == ';' ||
            c == ':' || c == '?' || c == '#' || c == '<' ||
            c == '>' || c == '$') {
            return 1;
        }
    }
    return 0;
}

static int add_candidate(const char *raw, size_t len) {
    char tmp[MAX_PATH_LEN];
    size_t start = 0;
    if (len == 0 || len >= MAX_PATH_LEN) return 0;
    for (size_t i = 0; i < len; i++) tmp[i] = raw[i];
    tmp[len] = 0;

    if (s_starts_with(tmp, "./")) start = 2;
    const char *p = tmp + start;
    size_t plen = s_len(p);
    while (plen > 1 && p[plen - 1] == '/') {
        tmp[start + plen - 1] = 0;
        plen--;
    }
    if (plen == 0) return 0;
    if (has_disallowed_char(p)) return 0;
    if (!is_repo_path_prefix(p)) return 0;
    if (has_traversal_segment(p)) return -1;

    for (size_t i = 0; i < g_path_count; i++) {
        if (s_eq(g_paths[i], p)) return 0;
    }
    if (g_path_count >= MAX_PATHS) return 0;
    for (size_t i = 0; i <= plen; i++) g_paths[g_path_count][i] = p[i];
    g_path_count++;
    return 1;
}

static int add_md_link(const char *raw, size_t len) {
    if (len == 0 || len >= MAX_PATH_LEN) return 0;
    /* skip external URLs and pure anchors */
    if (len >= 7 && s_starts_with(raw, "http://")) return 0;
    if (len >= 8 && s_starts_with(raw, "https://")) return 0;
    if (len >= 7 && s_starts_with(raw, "mailto:")) return 0;
    if (raw[0] == '#') return 0;
    /* strip #anchor suffix */
    size_t cut = len;
    for (size_t i = 0; i < len; i++) {
        if (raw[i] == '#') {
            cut = i;
            break;
        }
    }
    if (cut == 0) return 0;
    return add_candidate(raw, cut);
}

static int extract_paths_from_md(const char *buf, size_t len, int include_fenced_legacy, uint64_t *traversal_hits) {
    int in_fence = 0;
    size_t i = 0;

    while (i < len) {
        size_t line_start = i;
        while (i < len && buf[i] != '\n') i++;
        size_t line_end = i;
        if (i < len && buf[i] == '\n') i++;

        size_t line_len = line_end - line_start;
        if (line_len >= 3 &&
            ((buf[line_start] == '`' && buf[line_start + 1] == '`' && buf[line_start + 2] == '`') ||
             (buf[line_start] == '~' && buf[line_start + 1] == '~' && buf[line_start + 2] == '~'))) {
            in_fence = !in_fence;
            continue;
        }

        if (in_fence) {
            if (!include_fenced_legacy) continue;
            size_t j = line_start;
            while (j < line_end) {
                while (j < line_end && (buf[j] == ' ' || buf[j] == '\t')) j++;
                if (j >= line_end || buf[j] == '#') break;
                size_t tok_start = j;
                while (j < line_end && buf[j] != ' ' && buf[j] != '\t') j++;
                size_t tok_len = j - tok_start;
                int rc = add_candidate(buf + tok_start, tok_len);
                if (rc < 0) (*traversal_hits)++;
            }
        } else {
            size_t j = line_start;
            while (j < line_end) {
                if (buf[j] == '`') {
                    if (include_fenced_legacy) {
                        size_t s = j + 1;
                        size_t e = s;
                        while (e < line_end && buf[e] != '`') e++;
                        if (e < line_end) {
                            int rc = add_candidate(buf + s, e - s);
                            if (rc < 0) (*traversal_hits)++;
                            j = e + 1;
                            continue;
                        }
                    }
                } else if (buf[j] == ']' && j + 1 < line_end && buf[j + 1] == '(') {
                    size_t s = j + 2;
                    size_t e = s;
                    while (e < line_end && buf[e] != ')') e++;
                    if (e < line_end) {
                        int rc = add_md_link(buf + s, e - s);
                        if (rc < 0) (*traversal_hits)++;
                        j = e + 1;
                        continue;
                    }
                }
                j++;
            }
        }
    }
    return 0;
}

static long read_file_nofollow(const char *path, uint8_t *out, size_t cap) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return fd;
    size_t total = 0;
    while (total + 1 < cap) {
        long r = sc3(SYS_read, fd, (long)(out + total), (long)(cap - 1 - total));
        if (r < 0) {
            (void)sc1(SYS_close, fd);
            return r;
        }
        if (r == 0) break;
        total += (size_t)r;
    }
    (void)sc1(SYS_close, fd);
    out[total] = 0;
    return (long)total;
}

static int check_doc(const char *root, const char *doc_rel, int include_fenced_legacy, uint64_t *out_checked,
                     uint64_t *out_missing, uint64_t *out_symlinks, uint64_t *out_traversal) {
    char doc_path[512];
    if (doc_rel[0] == '/') {
        size_t l = s_len(doc_rel);
        if (l >= sizeof(doc_path)) return -1;
        for (size_t i = 0; i <= l; i++) doc_path[i] = doc_rel[i];
    } else {
        join_path(doc_path, sizeof(doc_path), root, doc_rel);
    }

    long n = read_file_nofollow(doc_path, g_doc_buf, DOC_BUF_CAP);
    if (n < 0) {
        put_e("GS_DOCS_PARITY_GATE=FAIL reason=doc_open_failed path=");
        put_e(doc_path);
        if (n == ELOOP_NEG) put_e(" err=ELOOP_NOFOLLOW");
        put_e("\n");
        return 1;
    }

    g_path_count = 0;
    uint64_t traversal = 0;
    (void)extract_paths_from_md((const char *)g_doc_buf, (size_t)n, include_fenced_legacy, &traversal);

    uint64_t missing = 0;
    uint64_t symlinks = 0;
    char full[512];

    for (size_t i = 0; i < g_path_count; i++) {
        join_path(full, sizeof(full), root, g_paths[i]);
        long fd = sc4(SYS_openat, AT_FDCWD, (long)full, O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) {
            if (fd == ELOOP_NEG) {
                symlinks++;
                put_e("SYMLINK_BLOCKED ");
            } else {
                missing++;
                put_e("MISSING ");
            }
            put_e(doc_rel);
            put_e(" -> ");
            put_e(g_paths[i]);
            put_e("\n");
        } else {
            (void)sc1(SYS_close, fd);
        }
    }

    *out_checked = (uint64_t)g_path_count;
    *out_missing = missing;
    *out_symlinks = symlinks;
    *out_traversal = traversal;

    if (missing > 0 || symlinks > 0 || traversal > 0 || g_path_count == 0) {
        put_s("GS_DOCS_PARITY_GATE=FAIL checked=");
        put_u64((uint64_t)g_path_count);
        put_s(" missing=");
        put_u64(missing);
        put_s(" symlink_blocked=");
        put_u64(symlinks);
        put_s(" traversal_blocked=");
        put_u64(traversal);
        put_s(" doc=");
        put_s(doc_rel);
        put_s("\n");
        return 1;
    }

    put_s("GS_DOCS_PARITY_GATE=PASS checked=");
    put_u64((uint64_t)g_path_count);
    put_s(" missing=0 symlink_blocked=0 traversal_blocked=0 doc=");
    put_s(doc_rel);
    put_s(" o_nofollow=0400000 env=empty\n");
    return 0;
}

static int run_selftest(void) {
    uint64_t trav = 0;
    const char *sample =
        "Ref `integration/zero-node-doctor-gs/gs_zero_node_doctor.elf` and [arch](docs/ARCHITECTURE.md#abi).\n"
        "Bad `integration/../etc/passwd` traversal and [ext](https://example.com).\n"
        "```sh\n"
        "env -i PATH=\"\" ./integration/all-trees-master-gate/gs_all_trees_ci_gate.elf .\n"
        "```\n";

    g_path_count = 0;
    (void)extract_paths_from_md(sample, s_len(sample), 1, &trav);
    if (g_path_count != 3 || trav != 1) {
        put_e("GS_DOCS_PARITY_GATE_SELFTEST=FAIL\n");
        return 1;
    }

    uint64_t c1 = 0, m1 = 0, s1 = 0, t1 = 0;
    uint64_t c2 = 0, m2 = 0, s2 = 0, t2 = 0;
    if (check_doc(".", "docs/ZERO_NODE_STATUS.md", 1, &c1, &m1, &s1, &t1) != 0) return 1;
    if (check_doc(".", "README.md", 0, &c2, &m2, &s2, &t2) != 0) return 1;
    put_s("GS_DOCS_PARITY_GATE_SELFTEST=PASS parser=3 traversal_reject=1 status_checked=");
    put_u64(c1);
    put_s(" readme_checked=");
    put_u64(c2);
    put_s(" zero_libc=1\n");
    return 0;
}

__attribute__((used)) int main_entry(int argc, char **argv) {
    const char *root = ".";
    const char *doc = NULL;

    for (int i = 1; i < argc; i++) {
        if (s_eq(argv[i], "--selftest")) {
            return run_selftest();
        } else if (s_eq(argv[i], "--doc") && i + 1 < argc) {
            doc = argv[++i];
        } else if (argv[i][0] != '-') {
            root = argv[i];
        } else {
            put_e("usage: gs_docs_parity_gate.elf [--selftest] [--doc <path>] [<root_dir>]\n");
            return 2;
        }
    }

    uint64_t checked = 0, missing = 0, symlinks = 0, traversal = 0;
    if (doc != NULL) {
        return check_doc(root, doc, 1, &checked, &missing, &symlinks, &traversal);
    }

    int rc1 = check_doc(root, "docs/ZERO_NODE_STATUS.md", 1, &checked, &missing, &symlinks, &traversal);
    uint64_t c2 = 0, m2 = 0, s2 = 0, t2 = 0;
    int rc2 = check_doc(root, "README.md", 0, &c2, &m2, &s2, &t2);
    if (rc1 != 0 || rc2 != 0) return 1;
    put_s("GS_DOCS_PARITY_ALL=PASS docs=2 total_checked=");
    put_u64(checked + c2);
    put_s(" missing=0 symlink_blocked=0 traversal_blocked=0 o_nofollow=0400000 env=empty\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %rbp, %rbp\n"
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call main_entry\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
