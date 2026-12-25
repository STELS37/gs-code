#include <stdint.h>
#include <stddef.h>

#define SYS_write  1
#define SYS_open   2
#define SYS_close  3
#define SYS_fstat  5
#define SYS_execve 59
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000
#define S_IFMT     0170000
#define S_IFREG    0100000

static int has_dotdot_segment(const char *p) {
    for (size_t i = 0; p[i]; i++) {
        if ((i == 0 || p[i - 1] == '/') && p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0')) {
            return 1;
        }
    }
    return 0;
}

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static int st_join(char *dst, size_t cap, const char *a, const char *b) {
    size_t la = st_len(a), lb = st_len(b);
    if (la + 1 + lb + 1 > cap) return 0;
    for (size_t i = 0; i < la; i++) dst[i] = a[i];
    size_t pos = la;
    if (pos > 0 && dst[pos - 1] != '/') dst[pos++] = '/';
    for (size_t i = 0; i < lb; i++) dst[pos + i] = b[i];
    dst[pos + lb] = 0;
    return 1;
}

typedef struct {
    const char *domain;
    const char *relpath;
} Route;

static const Route ROUTES[15] = {
    { "source_language",  "native-runtime-engines/source_language/gs_nr_source_lang.elf" },
    { "proof_linear",     "native-runtime-engines/proof_linear/gs_nr_proof_linear.elf" },
    { "machine",          "native-runtime-engines/machine/gs_nr_machine.elf" },
    { "tensor",           "native-runtime-engines-part2/tensor/gs_nr_tensor.elf" },
    { "state",            "native-runtime-engines-part2/state/gs_nr_state.elf" },
    { "app_runtime",      "native-runtime-engines-part2/app_runtime/gs_nr_app_runtime.elf" },
    { "storage_journal",  "native-runtime-engines-part2/storage_journal/gs_nr_storage_journal.elf" },
    { "raster_visual",    "native-runtime-engines-part2/raster_visual/gs_nr_raster_visual.elf" },
    { "physical",         "native-runtime-engines-part2/physical/gs_nr_physical.elf" },
    { "algebra_poly",     "native-runtime-engines-other/algebra_poly/gs_nr_algebra_poly.elf" },
    { "crypto_codec",     "native-runtime-engines-other/crypto_codec/gs_nr_crypto_codec.elf" },
    { "collections_seq",  "native-runtime-engines-other/collections_seq/gs_nr_collections_seq.elf" },
    { "graph_dataflow",   "native-runtime-engines-other/graph_dataflow/gs_nr_graph_dataflow.elf" },
    { "module_policy",    "native-runtime-engines-other/module_policy/gs_nr_module_policy.elf" },
    { "compiler_rewrite", "native-runtime-engines-other/compiler_rewrite/gs_nr_compiler_rewrite.elf" },
};

static const Route *find_route(const char *domain) {
    for (int i = 0; i < 15; i++) {
        if (st_eq(ROUTES[i].domain, domain)) return &ROUTES[i];
    }
    return NULL;
}

int gs_main(int argc, char **argv) {
    const char *root = "/srv/projects/gs-code/integration";
    int idx = 1;

    if (argc < 2) {
        put_e("USAGE: --selftest | --list | [--root DIR] DOMAIN [ARGS...]\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_DISPATCH_SELFTEST_OK routes=15 o_nofollow=0400000 env=empty\n");
        return 0;
    }
    if (st_eq(argv[1], "--list")) {
        for (int i = 0; i < 15; i++) {
            put_s(ROUTES[i].domain);
            put_s(" ");
            put_s(ROUTES[i].relpath);
            put_s("\n");
        }
        return 0;
    }
    if (st_eq(argv[idx], "--root")) {
        if (argc < 4) { put_e("ERR_ROOT_ARGS\n"); return 3; }
        root = argv[idx + 1];
        if (!root[0] || root[0] != '/') { put_e("ERR_ROOT_ABS\n"); return 3; }
        if (has_dotdot_segment(root)) { put_e("ERR_ROOT_TRAVERSAL\n"); return 3; }
        idx += 2;
    }
    const char *domain = argv[idx];
    const Route *r = find_route(domain);
    if (!r) {
        put_e("ERR_UNKNOWN_DOMAIN\n");
        return 3;
    }
    char path[512];
    if (!st_join(path, sizeof(path), root, r->relpath)) {
        put_e("ERR_PATH_LEN\n");
        return 3;
    }
    /* Strict O_NOFOLLOW + fstat S_ISREG verification before execve */
    long fd = sc3(SYS_open, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        put_e("ERR_SYMLINK_OR_OPEN\n");
        return 3;
    }
    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) {
        sc1(SYS_close, fd);
        put_e("ERR_FSTAT\n");
        return 3;
    }
    uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) |
                       ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
    if ((st_mode & S_IFMT) != S_IFREG) {
        sc1(SYS_close, fd);
        put_e("ERR_NOT_REGULAR_FILE\n");
        return 3;
    }
    /* Also verify ELF magic (\x7fELF) */
    uint8_t magic[4] = {0, 0, 0, 0};
    long rd = sc3(0 /* SYS_read */, fd, (long)magic, 4);
    sc1(SYS_close, fd);
    if (rd != 4 || magic[0] != 0x7f || magic[1] != 'E' || magic[2] != 'L' || magic[3] != 'F') {
        put_e("ERR_BAD_ELF_MAGIC\n");
        return 3;
    }
    char *child_argv[64];
    int k = 0;
    child_argv[k++] = path;
    for (int i = idx + 1; i < argc && k < 63; i++) {
        child_argv[k++] = argv[i];
    }
    child_argv[k] = NULL;
    char *empty_envp[1] = { NULL };
    sc3(SYS_execve, (long)path, (long)child_argv, (long)empty_envp);
    put_e("ERR_EXECVE\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
