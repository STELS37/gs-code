#ifndef GS_INT_COMMON_H
#define GS_INT_COMMON_H

typedef unsigned char uint8_t;
typedef unsigned short uint16_t;
typedef unsigned int uint32_t;
typedef unsigned long uint64_t;
typedef long int64_t;

extern int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, int64_t mode);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern void    gs_sys_exit_group(int64_t code) __attribute__((noreturn));
extern void    gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len);

#define AT_FDCWD_VAL   (-100L)
#define O_RDONLY_VAL   0L
#define O_NOFOLLOW_VAL 0400000L
#define O_CLOEXEC_VAL  02000000L

static inline uint64_t c_strlen(const char *s) { uint64_t n = 0; while (s[n]) n++; return n; }
static inline int c_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static inline void print_str(const char *s) { (void)gs_sys_write_all(1, s, c_strlen(s)); }
static inline void print_err(const char *s) { (void)gs_sys_write_all(2, s, c_strlen(s)); }
static inline void print_ch(char c) { (void)gs_sys_write_all(1, &c, 1); }

static inline void print_u64(uint64_t v) {
    char buf[24];
    int p = 0;
    if (v == 0) { print_ch('0'); return; }
    while (v > 0) { buf[p++] = (char)('0' + (int)(v % 10)); v /= 10; }
    while (p > 0) print_ch(buf[--p]);
}

static inline int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

static inline int parse_hex32(const char *s, uint8_t out[32]) {
    for (int i = 0; i < 32; i++) {
        int hi = hex_val(s[i * 2]);
        int lo = hex_val(s[i * 2 + 1]);
        if (hi < 0 || lo < 0) return 0;
        out[i] = (uint8_t)((hi << 4) | lo);
    }
    return 1;
}

static inline int64_t gs_open_nofollow_ro(const char *path) {
    return gs_sys_openat(AT_FDCWD_VAL, path, O_RDONLY_VAL | O_NOFOLLOW_VAL | O_CLOEXEC_VAL, 0);
}

static inline uint16_t le16(const uint8_t *p) { return (uint16_t)p[0] | ((uint16_t)p[1] << 8); }
static inline uint32_t le32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static inline uint64_t le64(const uint8_t *p) {
    return (uint64_t)le32(p) | ((uint64_t)le32(p + 4) << 32);
}

/* Audits an ELF64 x86-64 binary in-process using O_NOFOLLOW=0400000.
 * Returns 0 on PASS, non-zero error code on failure.
 */
static inline int gs_audit_elf64_file(const char *path, int *out_interp, int *out_dyn, int *out_nx_ok) {
    static uint8_t buf[65536];
    int64_t fd = gs_open_nofollow_ro(path);
    if (fd < 0) return 3;
    uint64_t n = 0;
    while (n < sizeof(buf)) {
        int64_t r = gs_sys_read(fd, buf + n, sizeof(buf) - n);
        if (r < 0) { (void)gs_sys_close(fd); return 4; }
        if (r == 0) break;
        n += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    if (n < 64) return 5;
    if (buf[0] != 0x7F || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 6;
    if (buf[4] != 2 || buf[5] != 1) return 7; /* ELFCLASS64, ELFDATA2LSB */
    if (le16(buf + 18) != 62) return 8;        /* EM_X86_64 */

    uint64_t phoff = le64(buf + 32);
    uint16_t phentsize = le16(buf + 54);
    uint16_t phnum = le16(buf + 56);
    if (phentsize < 56 || phoff + (uint64_t)phnum * (uint64_t)phentsize > n) return 9;

    int interp = 0, dyn = 0, nx_ok = 1;
    for (uint16_t i = 0; i < phnum; i++) {
        const uint8_t *ph = buf + phoff + (uint64_t)i * (uint64_t)phentsize;
        uint32_t ptype = le32(ph);
        uint32_t pflags = le32(ph + 4);
        if (ptype == 3U) interp++;                 /* PT_INTERP */
        if (ptype == 2U) dyn++;                    /* PT_DYNAMIC */
        if (ptype == 0x6474e551U && (pflags & 1U)) nx_ok = 0; /* PT_GNU_STACK PF_X */
    }
    if (out_interp) *out_interp = interp;
    if (out_dyn) *out_dyn = dyn;
    if (out_nx_ok) *out_nx_ok = nx_ok;
    return (interp == 0 && dyn == 0 && nx_ok) ? 0 : 10;
}

#define GS_ENTRY_START \
__attribute__((naked)) void _start(void) { \
    __asm__ volatile( \
        "mov (%rsp), %rdi\n" \
        "lea 8(%rsp), %rsi\n" \
        "and $-16, %rsp\n" \
        "call gs_main\n" \
        "mov %rax, %rdi\n" \
        "call gs_sys_exit_group\n" \
    ); \
}

#endif
