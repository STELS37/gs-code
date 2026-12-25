#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 gate for all 5 src/stdlib .mjs registries:
 *   1. authentication-modules.mjs  (6 modules)
 *   2. compression-targets.mjs     (2 modules, 5 targets)
 *   3. png-decode-targets.mjs      (1 module,  9 targets)
 *   4. raster-image-targets.mjs    (2 modules, 7 targets)
 *   5. wire-targets.mjs            (2 modules, 8 targets)
 *
 * Total: 5 registries, 13 source module entries, 29 bootstrap targets.
 * Uses direct Linux x86-64 openat/close syscalls; zero heap, zero libc.
 *
 * Modes:
 *   --selftest
 *   --verify-sources <src-dir>
 *   --emit-json
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage error
 *   30  = selftest failure
 *   201 = missing or unreadable declared .gs source module
 *   202 = path overflow / invalid base directory
 */

#define SYS_CLOSE  3
#define SYS_OPENAT 257
#define AT_FDCWD   (-100)
#define O_RDONLY   0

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
    if (u == 0) {
        out[o++] = '0';
        (void)gs_sys_write_all(fd, out, o);
        return;
    }
    while (u > 0) {
        tmp[k++] = (char)('0' + (int)(u % 10u));
        u /= 10u;
    }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int join_path(const char *dir, const char *rel, char *out, uint64_t cap) {
    uint64_t ld = gs_cstr_len(dir);
    uint64_t lr = gs_cstr_len(rel);
    uint64_t pos = 0;
    if (ld == 0 || lr == 0) return 0;
    int need_slash = (dir[ld - 1] != '/');
    if (ld + (uint64_t)need_slash + lr + 1 > cap) return 0;
    for (uint64_t i = 0; i < ld; i++) out[pos++] = dir[i];
    if (need_slash) out[pos++] = '/';
    for (uint64_t i = 0; i < lr; i++) out[pos++] = rel[i];
    out[pos] = '\0';
    return 1;
}

typedef struct {
    const char *registry;
    const char *source;
} module_entry;

typedef struct {
    const char *registry;
    const char *source;
    const char *output;
    const char *target_kind;
    const char *linux_entry;
    int32_t     status_word;
    int32_t     start_word;
    int32_t     length_word;
    int32_t     success_value;
    int         is_binary;
} target_entry;

typedef struct {
    const char *name;
    int64_t     min_val;
    int64_t     max_val;
} domain_entry;

static const module_entry MODULES[] = {
    /* authentication-modules.mjs (6) */
    { "authentication-modules", "selfhost/sha256.gs" },
    { "authentication-modules", "stdlib/pbkdf2.gs" },
    { "authentication-modules", "stdlib/scram.gs" },
    { "authentication-modules", "stdlib/postgres.gs" },
    { "authentication-modules", "stdlib/postgres-scram.gs" },
    { "authentication-modules", "../examples/native-scram.gs" },
    /* compression-targets.mjs (2) */
    { "compression-targets",    "stdlib/compression.gs" },
    { "compression-targets",    "stdlib/png.gs" },
    /* png-decode-targets.mjs (1) */
    { "png-decode-targets",     "stdlib/png-decode.gs" },
    /* raster-image-targets.mjs (2) */
    { "raster-image-targets",   "selfhost/raster-pixels.gs" },
    { "raster-image-targets",   "stdlib/raster-image.gs" },
    /* wire-targets.mjs (2) */
    { "wire-targets",           "stdlib/wire.gs" },
    { "wire-targets",           "stdlib/http.gs" },
};

static const target_entry TARGETS[] = {
    /* compression-targets.mjs (5) */
    { "compression-targets", "stdlib/png.gs",         "../scripts/legacy-archive/generated/native-png.mjs",                 "record-buffer", "png_encode",            -1, -1, -1, -1, 0 },
    { "compression-targets", "stdlib/compression.gs", "generated/native-compression-linux.elf",   "linux-image",   "compression_transform",  0,  1,  2,  1, 1 },
    { "compression-targets", "stdlib/compression.gs", "../scripts/legacy-archive/generated/native-compression-linux.mjs",   "linux-receipt", "compression_transform",  0,  1,  2,  1, 0 },
    { "compression-targets", "stdlib/png.gs",         "generated/native-png-linux.elf",           "linux-image",   "png_encode",             0,  1,  2,  1, 1 },
    { "compression-targets", "stdlib/png.gs",         "../scripts/legacy-archive/generated/native-png-linux.mjs",           "linux-receipt", "png_encode",             0,  1,  2,  1, 0 },
    /* png-decode-targets.mjs (9) */
    { "png-decode-targets",  "stdlib/png-decode.gs",  "../scripts/legacy-archive/generated/native-png-decode.mjs",          "record-buffer", "pngd_inspect",          -1, -1, -1, -1, 0 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "generated/native-png-inspect-linux.elf",   "linux-image",   "pngd_inspect",          -1, -1, -1, -1, 1 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "../scripts/legacy-archive/generated/native-png-inspect-linux.mjs",   "linux-receipt", "pngd_inspect",          -1, -1, -1, -1, 0 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "generated/native-png-extract-linux.elf",   "linux-image",   "pngd_extract",          -1, -1, -1, -1, 1 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "../scripts/legacy-archive/generated/native-png-extract-linux.mjs",   "linux-receipt", "pngd_extract",          -1, -1, -1, -1, 0 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "generated/native-png-plan-linux.elf",      "linux-image",   "pngd_plan",             -1, -1, -1, -1, 1 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "../scripts/legacy-archive/generated/native-png-plan-linux.mjs",      "linux-receipt", "pngd_plan",             -1, -1, -1, -1, 0 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "generated/native-png-finish-linux.elf",    "linux-image",   "pngd_finish",            0,  1,  2,  1, 1 },
    { "png-decode-targets",  "stdlib/png-decode.gs",  "../scripts/legacy-archive/generated/native-png-finish-linux.mjs",    "linux-receipt", "pngd_finish",            0,  1,  2,  1, 0 },
    /* raster-image-targets.mjs (7) */
    { "raster-image-targets","stdlib/raster-image.gs","../scripts/legacy-archive/generated/native-raster-image.mjs",        "record-buffer", "image_transform",       -1, -1, -1, -1, 0 },
    { "raster-image-targets","stdlib/raster-image.gs","generated/native-image-transform-linux.elf","linux-image",  "image_transform",        0,  1,  2,  1, 1 },
    { "raster-image-targets","stdlib/raster-image.gs","../scripts/legacy-archive/generated/native-image-transform-linux.mjs","linux-receipt","image_transform",        0,  1,  2,  1, 0 },
    { "raster-image-targets","stdlib/raster-image.gs","generated/native-image-resize-linux.elf",  "linux-image",   "image_resize",           0,  1,  2,  1, 1 },
    { "raster-image-targets","stdlib/raster-image.gs","../scripts/legacy-archive/generated/native-image-resize-linux.mjs",  "linux-receipt", "image_resize",           0,  1,  2,  1, 0 },
    { "raster-image-targets","stdlib/raster-image.gs","generated/native-image-composite-linux.elf","linux-image",  "image_composite",        0,  1,  2,  1, 1 },
    { "raster-image-targets","stdlib/raster-image.gs","../scripts/legacy-archive/generated/native-image-composite-linux.mjs","linux-receipt","image_composite",        0,  1,  2,  1, 0 },
    /* wire-targets.mjs (8) */
    { "wire-targets",        "stdlib/wire.gs",        "generated/native-wire-linux.elf",          "linux-image",   "wire_transform",         0,  1,  2,  1, 1 },
    { "wire-targets",        "stdlib/wire.gs",        "../scripts/legacy-archive/generated/native-wire-linux.mjs",          "linux-receipt", "wire_transform",         0,  1,  2,  1, 0 },
    { "wire-targets",        "stdlib/http.gs",        "generated/native-http-request-linux.elf",  "linux-image",   "http_request",          30, 29, 31,  1, 1 },
    { "wire-targets",        "stdlib/http.gs",        "../scripts/legacy-archive/generated/native-http-request-linux.mjs",  "linux-receipt", "http_request",          30, 29, 31,  1, 0 },
    { "wire-targets",        "stdlib/http.gs",        "generated/native-http-feed-linux.elf",     "linux-image",   "http_feed",             30, 29, 31,  1, 1 },
    { "wire-targets",        "stdlib/http.gs",        "../scripts/legacy-archive/generated/native-http-feed-linux.mjs",     "linux-receipt", "http_feed",             30, 29, 31,  1, 0 },
    { "wire-targets",        "stdlib/http.gs",        "generated/native-http-body-linux.elf",     "linux-image",   "http_body",              0,  1,  2,  1, 1 },
    { "wire-targets",        "stdlib/http.gs",        "../scripts/legacy-archive/generated/native-http-body-linux.mjs",     "linux-receipt", "http_body",              0,  1,  2,  1, 0 },
};

static const domain_entry DOMAINS[] = {
    { "compression.n",            0,          4294967295LL },
    { "compression.operation",    0,          2LL },
    { "compression.format",       0,          2LL },
    { "png.width",                1,          1073741823LL },
    { "png.height",               1,          1073741823LL },
    { "pngd.n",                   0,          4294967295LL },
    { "pngd.start",               0,          4294967295LL },
    { "pngd.outputDepth",         8,          16LL },
    { "pngd.format",              0,          2LL },
    { "raster.sw",                0,          1073741823LL },
    { "raster.sh",                0,          1073741823LL },
    { "raster.dw",                0,          1073741823LL },
    { "raster.dh",                0,          1073741823LL },
    { "raster.orientation",       0,          8LL },
    { "raster.filter",            0,          1LL },
    { "raster.left",             -2147483648LL, 2147483647LL },
    { "raster.top",              -2147483648LL, 2147483647LL },
    { "raster.opacity",           0,          255LL },
    { "wire.n",                   0,          4294967295LL },
    { "wire.operation",           0,          5LL },
    { "wire.mode",                0,          3LL },
};

#define N_MODULES ((uint64_t)(sizeof(MODULES) / sizeof(MODULES[0])))
#define N_TARGETS ((uint64_t)(sizeof(TARGETS) / sizeof(TARGETS[0])))
#define N_DOMAINS ((uint64_t)(sizeof(DOMAINS) / sizeof(DOMAINS[0])))

static int run_selftest(void) {
    if (N_MODULES != 13) return 30;
    if (N_TARGETS != 29) return 30;

    /* Unique outputs across all targets */
    for (uint64_t i = 0; i < N_TARGETS; i++) {
        if (gs_cstr_len(TARGETS[i].output) == 0 || gs_cstr_len(TARGETS[i].linux_entry) == 0)
            return 30;
        for (uint64_t j = i + 1; j < N_TARGETS; j++) {
            if (cstr_eq(TARGETS[i].output, TARGETS[j].output)) return 30;
        }
        /* Validate outputSpan invariants when present */
        if (TARGETS[i].status_word >= 0) {
            if (TARGETS[i].start_word < 0 || TARGETS[i].length_word < 0) return 30;
            if (TARGETS[i].start_word == TARGETS[i].length_word) return 30;
            if (TARGETS[i].success_value != 1) return 30;
        }
        /* Every binary target must be linux-image */
        if (TARGETS[i].is_binary && !cstr_eq(TARGETS[i].target_kind, "linux-image")) return 30;
    }

    /* Domain bounds min <= max */
    for (uint64_t i = 0; i < N_DOMAINS; i++) {
        if (DOMAINS[i].min_val > DOMAINS[i].max_val) return 30;
    }

    write_cstr(1, "STDLIB_TARGETS_SELFTEST=PASS registries=5 modules=13 targets=29 domains=");
    write_u64(1, N_DOMAINS);
    write_cstr(1, "\n");
    return 0;
}

static int verify_sources(const char *src_dir) {
    char path[512];
    uint64_t ok = 0;
    for (uint64_t i = 0; i < N_MODULES; i++) {
        if (!join_path(src_dir, MODULES[i].source, path, sizeof(path))) return 202;
        int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)path, O_RDONLY);
        if (fd < 0) {
            write_cstr(2, "MISSING_SOURCE=");
            write_cstr(2, MODULES[i].source);
            write_cstr(2, "\n");
            return 201;
        }
        (void)sc1(SYS_CLOSE, fd);
        ok++;
    }
    write_cstr(1, "STDLIB_SOURCES_VERIFIED=PASS modules=");
    write_u64(1, ok);
    write_cstr(1, "/");
    write_u64(1, N_MODULES);
    write_cstr(1, " targets=");
    write_u64(1, N_TARGETS);
    write_cstr(1, "\n");
    return 0;
}

static void emit_json(void) {
    write_cstr(1, "{\"registries\":5,\"modules\":13,\"targets\":29,\"domains\":");
    write_u64(1, N_DOMAINS);
    write_cstr(1, ",\"counts\":{");
    write_cstr(1, "\"authentication-modules\":{\"modules\":6,\"targets\":0},");
    write_cstr(1, "\"compression-targets\":{\"modules\":2,\"targets\":5},");
    write_cstr(1, "\"png-decode-targets\":{\"modules\":1,\"targets\":9},");
    write_cstr(1, "\"raster-image-targets\":{\"modules\":2,\"targets\":7},");
    write_cstr(1, "\"wire-targets\":{\"modules\":2,\"targets\":8}}}\n");
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (cstr_eq(cmd, "--verify-sources") && argc == 3) {
        return verify_sources(argv[2]);
    }
    if (cstr_eq(cmd, "--emit-json") && argc == 2) {
        emit_json();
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
