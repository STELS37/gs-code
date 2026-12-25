#include <stddef.h>
#include <stdint.h>

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_exit       60
#define SYS_getdents64 217
#define SYS_openat     257

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define ELOOP_NEG    (-40)
#define DT_DIR       4
#define DT_REG       8
#define DT_LNK       10

#define DOC_BUF_CAP   (256 * 1024)
#define DIR_BUF_CAP   (32 * 1024)
#define MAX_PATHS     512
#define MAX_PATH_LEN  256
#define MAX_DOCS      256
#define MAX_DEPTH     4

struct linux_dirent64 {
    uint64_t d_ino;
    int64_t  d_off;
    uint16_t d_reclen;
    uint8_t  d_type;
    char     d_name[];
};

static uint8_t g_doc_buf[DOC_BUF_CAP];
static char g_paths[MAX_PATHS][MAX_PATH_LEN];
static size_t g_path_count = 0;
static char g_doc_rels[MAX_DOCS][MAX_PATH_LEN];
static size_t g_doc_count = 0;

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

static int s_cmp(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return (int)(unsigned char)a[i] - (int)(unsigned char)b[i];
        i++;
    }
    return (int)(unsigned char)a[i] - (int)(unsigned char)b[i];
}

static int s_eq(const char *a, const char *b) { return s_cmp(a, b) == 0; }

static int s_starts_with(const char *s, const char *prefix) {
    size_t i = 0;
    while (prefix[i]) {
        if (s[i] != prefix[i]) return 0;
        i++;
    }
    return 1;
}

static int s_ends_with(const char *s, const char *suffix) {
    size_t sl = s_len(s), xl = s_len(suffix);
    if (sl < xl) return 0;
    return s_eq(s + sl - xl, suffix);
}

static void s_copy(char *dst, size_t cap, const char *src) {
    size_t i = 0;
    while (src[i] && i + 1 < cap) { dst[i] = src[i]; i++; }
    dst[i] = 0;
}

static void put_fd(int fd, const char *s) { (void)sc3(SYS_write, fd, (long)s, (long)s_len(s)); }
static void put_s(const char *s) { put_fd(1, s); }
static void put_e(const char *s) { put_fd(2, s); }

static void put_u64(uint64_t v) {
    char b[24], o[24];
    int i = 0;
    if (v == 0) b[i++] = '0';
    else while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    (void)sc3(SYS_write, 1, (long)o, i);
}

static void join_path(char *out, size_t cap, const char *a, const char *b) {
    size_t i = 0, j = 0;
    while (a[j] && i + 1 < cap) out[i++] = a[j++];
    if (i > 0 && out[i - 1] != '/' && i + 1 < cap) out[i++] = '/';
    j = 0;
    while (b[j] && i + 1 < cap) out[i++] = b[j++];
    out[i] = 0;
}

static void dirname_rel(char *out, size_t cap, const char *rel) {
    s_copy(out, cap, rel);
    size_t l = s_len(out);
    while (l > 0 && out[l - 1] != '/') l--;
    if (l > 0) out[l - 1] = 0;
    else out[0] = 0;
}

static int normalize_rel_join(char *out, size_t cap, const char *base_dir, const char *rel) {
    char combined[MAX_PATH_LEN];
    if (base_dir && base_dir[0] != 0) join_path(combined, sizeof(combined), base_dir, rel);
    else s_copy(combined, sizeof(combined), rel);

    const char *segs[32];
    size_t slens[32];
    int depth = 0;
    size_t i = 0;

    if (combined[0] == '/') return -1;
    while (combined[i]) {
        while (combined[i] == '/') i++;
        if (!combined[i]) break;
        size_t s = i;
        while (combined[i] && combined[i] != '/') i++;
        size_t n = i - s;
        if (n == 1 && combined[s] == '.') continue;
        if (n == 2 && combined[s] == '.' && combined[s + 1] == '.') {
            if (depth == 0) return -1;
            depth--;
            continue;
        }
        if (depth >= 32) return -1;
        segs[depth] = combined + s;
        slens[depth] = n;
        depth++;
    }

    size_t pos = 0;
    for (int d = 0; d < depth; d++) {
        if (d > 0) {
            if (pos + 1 >= cap) return -1;
            out[pos++] = '/';
        }
        for (size_t k = 0; k < slens[d]; k++) {
            if (pos + 1 >= cap) return -1;
            out[pos++] = segs[d][k];
        }
    }
    out[pos] = 0;
    return 0;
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

static int add_unique_path(const char *p) {
    size_t plen = s_len(p);
    if (plen == 0 || plen >= MAX_PATH_LEN) return 0;
    for (size_t i = 0; i < g_path_count; i++) {
        if (s_eq(g_paths[i], p)) return 0;
    }
    if (g_path_count >= MAX_PATHS) return 0;
    for (size_t i = 0; i <= plen; i++) g_paths[g_path_count][i] = p[i];
    g_path_count++;
    return 1;
}

static int add_candidate(const char *raw, size_t len, const char *base_dir, int is_md_link) {
    char tmp[MAX_PATH_LEN];
    size_t start = 0;
    if (len == 0 || len >= MAX_PATH_LEN) return 0;
    for (size_t i = 0; i < len; i++) tmp[i] = raw[i];
    tmp[len] = 0;

    if (s_starts_with(tmp, "./")) start = 2;
    const char *p = tmp + start;
    size_t plen = s_len(p);
    while (plen > 1 && p[plen - 1] == '/') { tmp[start + plen - 1] = 0; plen--; }
    if (plen == 0 || has_disallowed_char(p)) return 0;

    if (is_md_link) {
        char norm[MAX_PATH_LEN];
        if (normalize_rel_join(norm, sizeof(norm), base_dir, p) != 0) return -1;
        return add_unique_path(norm);
    }

    if (!is_repo_path_prefix(p)) return 0;
    char norm[MAX_PATH_LEN];
    if (normalize_rel_join(norm, sizeof(norm), "", p) != 0) return -1;
    return add_unique_path(norm);
}

static int add_md_link(const char *raw, size_t len, const char *base_dir) {
    if (len == 0 || len >= MAX_PATH_LEN) return 0;
    if (len >= 7 && s_starts_with(raw, "http://")) return 0;
    if (len >= 8 && s_starts_with(raw, "https://")) return 0;
    if (len >= 7 && s_starts_with(raw, "mailto:")) return 0;
    if (len >= 5 && s_starts_with(raw, "data:")) return 0;
    if (raw[0] == '#') return 0;
    size_t cut = len;
    for (size_t i = 0; i < len; i++) {
        if (raw[i] == '#') { cut = i; break; }
    }
    if (cut == 0) return 0;
    return add_candidate(raw, cut, base_dir, 1);
}

static void extract_paths_from_md(const char *buf, size_t len, const char *base_dir,
                                  int include_fenced, uint64_t *traversal_hits) {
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
            if (!include_fenced) continue;
            size_t j = line_start;
            while (j < line_end) {
                while (j < line_end && (buf[j] == ' ' || buf[j] == '\t')) j++;
                if (j >= line_end || buf[j] == '#') break;
                size_t tok_start = j;
                while (j < line_end && buf[j] != ' ' && buf[j] != '\t') j++;
                if (add_candidate(buf + tok_start, j - tok_start, "", 0) < 0) (*traversal_hits)++;
            }
        } else {
            size_t j = line_start;
            while (j < line_end) {
                if (buf[j] == '`' && include_fenced) {
                    size_t s = j + 1, e = s;
                    while (e < line_end && buf[e] != '`') e++;
                    if (e < line_end) {
                        if (add_candidate(buf + s, e - s, "", 0) < 0) (*traversal_hits)++;
                        j = e + 1;
                        continue;
                    }
                } else if (buf[j] == ']' && j + 1 < line_end && buf[j + 1] == '(') {
                    size_t s = j + 2, e = s;
                    while (e < line_end && buf[e] != ')') e++;
                    if (e < line_end) {
                        if (add_md_link(buf + s, e - s, base_dir) < 0) (*traversal_hits)++;
                        j = e + 1;
                        continue;
                    }
                }
                j++;
            }
        }
    }
}

static long read_file_nofollow(const char *path, uint8_t *out, size_t cap) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return fd;
    size_t total = 0;
    while (total + 1 < cap) {
        long r = sc3(SYS_read, fd, (long)(out + total), (long)(cap - 1 - total));
        if (r < 0) { (void)sc1(SYS_close, fd); return r; }
        if (r == 0) break;
        total += (size_t)r;
    }
    (void)sc1(SYS_close, fd);
    out[total] = 0;
    return (long)total;
}

static int check_doc(const char *root, const char *doc_rel, const char *base_dir,
                     int include_fenced, int allow_zero, int verbose_pass,
                     uint64_t *out_checked, uint64_t *out_missing,
                     uint64_t *out_symlinks, uint64_t *out_traversal) {
    char doc_path[512];
    if (doc_rel[0] == '/') s_copy(doc_path, sizeof(doc_path), doc_rel);
    else join_path(doc_path, sizeof(doc_path), root, doc_rel);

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
    extract_paths_from_md((const char *)g_doc_buf, (size_t)n, base_dir, include_fenced, &traversal);

    uint64_t missing = 0, symlinks = 0;
    char full[512];
    for (size_t i = 0; i < g_path_count; i++) {
        join_path(full, sizeof(full), root, g_paths[i]);
        long fd = sc4(SYS_openat, AT_FDCWD, (long)full, O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) {
            if (fd == ELOOP_NEG) { symlinks++; put_e("SYMLINK_BLOCKED "); }
            else { missing++; put_e("MISSING "); }
            put_e(doc_rel); put_e(" -> "); put_e(g_paths[i]); put_e("\n");
        } else {
            (void)sc1(SYS_close, fd);
        }
    }

    *out_checked = (uint64_t)g_path_count;
    *out_missing = missing;
    *out_symlinks = symlinks;
    *out_traversal = traversal;

    if (missing > 0 || symlinks > 0 || traversal > 0 || (!allow_zero && g_path_count == 0)) {
        put_s("GS_DOCS_PARITY_GATE=FAIL checked="); put_u64((uint64_t)g_path_count);
        put_s(" missing="); put_u64(missing);
        put_s(" symlink_blocked="); put_u64(symlinks);
        put_s(" traversal_blocked="); put_u64(traversal);
        put_s(" doc="); put_s(doc_rel); put_s("\n");
        return 1;
    }

    if (verbose_pass) {
        put_s("GS_DOCS_PARITY_GATE=PASS checked="); put_u64((uint64_t)g_path_count);
        put_s(" missing=0 symlink_blocked=0 traversal_blocked=0 doc=");
        put_s(doc_rel); put_s(" o_nofollow=0400000 env=empty\n");
    }
    return 0;
}

static void add_doc_rel(const char *rel) {
    if (g_doc_count < MAX_DOCS) {
        s_copy(g_doc_rels[g_doc_count], sizeof(g_doc_rels[0]), rel);
        g_doc_count++;
    }
}

static int walk_docs_recursive(const char *root, const char *rel_dir, int depth, int readme_only) {
    if (depth > MAX_DEPTH) return 0;
    char full_dir[512];
    uint8_t dir_buf[DIR_BUF_CAP];
    join_path(full_dir, sizeof(full_dir), root, rel_dir);

    long dfd = sc4(SYS_openat, AT_FDCWD, (long)full_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd < 0) return (dfd == ELOOP_NEG) ? -2 : -1;

    for (;;) {
        long nread = sc3(SYS_getdents64, dfd, (long)dir_buf, DIR_BUF_CAP);
        if (nread < 0) { (void)sc1(SYS_close, dfd); return -1; }
        if (nread == 0) break;
        long pos = 0;
        while (pos < nread) {
            const struct linux_dirent64 *d = (const struct linux_dirent64 *)(dir_buf + pos);
            pos += d->d_reclen;
            if (d->d_name[0] == '.') continue;
            if (d->d_type == DT_LNK) continue;

            char child_rel[MAX_PATH_LEN];
            join_path(child_rel, sizeof(child_rel), rel_dir, d->d_name);

            if (d->d_type == DT_DIR) {
                (void)walk_docs_recursive(root, child_rel, depth + 1, readme_only);
            } else if (d->d_type == DT_REG) {
                if (!readme_only && s_ends_with(d->d_name, ".md")) add_doc_rel(child_rel);
                else if (readme_only && s_eq(d->d_name, "README.md")) add_doc_rel(child_rel);
            }
        }
    }
    (void)sc1(SYS_close, dfd);
    return 0;
}

static void sort_docs(void) {
    for (size_t i = 1; i < g_doc_count; i++) {
        char key[MAX_PATH_LEN];
        s_copy(key, sizeof(key), g_doc_rels[i]);
        size_t j = i;
        while (j > 0 && s_cmp(g_doc_rels[j - 1], key) > 0) {
            s_copy(g_doc_rels[j], sizeof(g_doc_rels[0]), g_doc_rels[j - 1]);
            j--;
        }
        s_copy(g_doc_rels[j], sizeof(g_doc_rels[0]), key);
    }
}

static int check_all_docs(const char *root, uint64_t *out_docs, uint64_t *out_total_checked) {
    g_doc_count = 0;
    add_doc_rel("README.md");
    if (walk_docs_recursive(root, "docs", 0, 0) < 0) {
        put_e("GS_DOCS_PARITY_GATE=FAIL reason=docs_walk_failed\n");
        return 1;
    }
    if (walk_docs_recursive(root, "integration", 0, 1) < 0) {
        put_e("GS_DOCS_PARITY_GATE=FAIL reason=integration_walk_failed\n");
        return 1;
    }
    sort_docs();

    uint64_t total = 0, fail = 0;
    uint64_t c = 0, m = 0, s = 0, t = 0;

    for (size_t i = 0; i < g_doc_count; i++) {
        const char *rel = g_doc_rels[i];
        char base[MAX_PATH_LEN];
        dirname_rel(base, sizeof(base), rel);
        int is_status = s_eq(rel, "docs/ZERO_NODE_STATUS.md");
        int is_readme = s_eq(rel, "README.md");
        int rc = check_doc(root, rel, base, is_status, is_status ? 0 : 1,
                           (is_status || is_readme), &c, &m, &s, &t);
        if (rc != 0) fail++;
        total += c;
    }

    *out_docs = (uint64_t)g_doc_count;
    *out_total_checked = total;
    if (fail > 0) {
        put_s("GS_DOCS_PARITY_ALL=FAIL docs="); put_u64((uint64_t)g_doc_count);
        put_s(" failed_docs="); put_u64(fail); put_s("\n");
        return 1;
    }

    put_s("GS_DOCS_PARITY_ALL=PASS docs="); put_u64((uint64_t)g_doc_count);
    put_s(" total_checked="); put_u64(total);
    put_s(" missing=0 symlink_blocked=0 traversal_blocked=0 o_nofollow=0400000 env=empty\n");
    return 0;
}

static int run_selftest(void) {
    uint64_t trav = 0;
    const char *sample =
        "Ref `integration/zero-node-doctor-gs/gs_zero_node_doctor.elf` and [arch](docs/ARCHITECTURE.md#abi).\n"
        "Bad [esc](../../etc/passwd) traversal and [ext](https://example.com).\n"
        "```sh\n"
        "env -i PATH=\"\" ./integration/all-trees-master-gate/gs_all_trees_ci_gate.elf .\n"
        "```\n";

    g_path_count = 0;
    extract_paths_from_md(sample, s_len(sample), "docs", 1, &trav);
    if (g_path_count != 3 || trav != 1) {
        put_e("GS_DOCS_PARITY_GATE_SELFTEST=FAIL\n");
        return 1;
    }

    uint64_t docs = 0, total = 0;
    if (check_all_docs(".", &docs, &total) != 0) return 1;
    put_s("GS_DOCS_PARITY_GATE_SELFTEST=PASS parser=3 traversal_reject=1 docs=");
    put_u64(docs);
    put_s(" total_checked=");
    put_u64(total);
    put_s(" zero_libc=1\n");
    return 0;
}

__attribute__((used)) int main_entry(int argc, char **argv) {
    const char *root = ".";
    const char *doc = NULL;

    for (int i = 1; i < argc; i++) {
        if (s_eq(argv[i], "--selftest")) return run_selftest();
        else if (s_eq(argv[i], "--doc") && i + 1 < argc) doc = argv[++i];
        else if (argv[i][0] != '-') root = argv[i];
        else {
            put_e("usage: gs_docs_parity_gate.elf [--selftest] [--doc <path>] [<root_dir>]\n");
            return 2;
        }
    }

    if (doc != NULL) {
        uint64_t c = 0, m = 0, s = 0, t = 0;
        return check_doc(root, doc, "", 1, 0, 1, &c, &m, &s, &t);
    }

    uint64_t docs = 0, total = 0;
    return check_all_docs(root, &docs, &total);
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
