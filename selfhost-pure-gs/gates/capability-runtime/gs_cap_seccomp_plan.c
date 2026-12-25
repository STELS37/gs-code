typedef unsigned char u8;
typedef unsigned short u16;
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
#define O_RDONLY      0U
#define O_NOFOLLOW    0x20000U
#define S_IFMT        0170000U
#define S_IFREG       0100000U
#define S_IFLNK       0120000U

#define CAP_FS_READ      (1ULL << 0)
#define CAP_FS_WRITE     (1ULL << 1)
#define CAP_NET_CONNECT  (1ULL << 2)
#define CAP_NET_LISTEN   (1ULL << 3)
#define CAP_PROC_EXEC    (1ULL << 4)
#define CAP_ENV_READ     (1ULL << 5)
#define CAP_CLOCK_NOW    (1ULL << 6)
#define CAP_CRYPTO_RAND  (1ULL << 7)
#define CAP_ALL_KNOWN    ((1ULL << 8) - 1ULL)

#define MAX_MANIFEST     (64 * 1024)
#define MAX_ELF          (2 * 1024 * 1024)
#define MAX_APP_NAME     64

struct linux_stat_x86_64 { u8 raw[144]; };

struct cap_spec { const char *name; u64 bit; };
struct sc_spec { const char *name; u32 nr; u64 req_cap; };

static const struct cap_spec g_caps[8] = {
    { "fs.read",     CAP_FS_READ },
    { "fs.write",    CAP_FS_WRITE },
    { "net.connect", CAP_NET_CONNECT },
    { "net.listen",  CAP_NET_LISTEN },
    { "proc.exec",   CAP_PROC_EXEC },
    { "env.read",    CAP_ENV_READ },
    { "clock.now",   CAP_CLOCK_NOW },
    { "crypto.rand", CAP_CRYPTO_RAND }
};

/* req_cap == 0 means always-allowed minimal runtime baseline */
static const struct sc_spec g_syscalls[] = {
    { "exit",          60,  0 },
    { "exit_group",    231, 0 },
    { "brk",           12,  0 },
    { "mmap",          9,   0 },
    { "munmap",        11,  0 },
    { "read",          0,   CAP_FS_READ },
    { "close",         3,   CAP_FS_READ },
    { "fstat",         5,   CAP_FS_READ },
    { "lstat",         6,   CAP_FS_READ },
    { "getdents64",    217, CAP_FS_READ },
    { "openat",        257, CAP_FS_READ },
    { "write",         1,   CAP_FS_WRITE },
    { "fsync",         74,  CAP_FS_WRITE },
    { "rename",        82,  CAP_FS_WRITE },
    { "mkdir",         83,  CAP_FS_WRITE },
    { "unlink",        87,  CAP_FS_WRITE },
    { "socket",        41,  CAP_NET_CONNECT | CAP_NET_LISTEN },
    { "connect",       42,  CAP_NET_CONNECT },
    { "sendto",        44,  CAP_NET_CONNECT },
    { "recvfrom",      45,  CAP_NET_CONNECT },
    { "shutdown",      48,  CAP_NET_CONNECT },
    { "bind",          49,  CAP_NET_LISTEN },
    { "listen",        50,  CAP_NET_LISTEN },
    { "setsockopt",    54,  CAP_NET_LISTEN },
    { "accept4",       288, CAP_NET_LISTEN },
    { "fork",          57,  CAP_PROC_EXEC },
    { "vfork",         58,  CAP_PROC_EXEC },
    { "execve",        59,  CAP_PROC_EXEC },
    { "wait4",         61,  CAP_PROC_EXEC },
    { "pipe2",         293, CAP_PROC_EXEC },
    { "nanosleep",     35,  CAP_CLOCK_NOW },
    { "clock_gettime", 228, CAP_CLOCK_NOW },
    { "getrandom",     318, CAP_CRYPTO_RAND }
};
#define NUM_SYSCALLS (sizeof(g_syscalls) / sizeof(g_syscalls[0]))

static u8 g_man[MAX_MANIFEST];
static u64 g_man_len;
static u8 g_elf[MAX_ELF];
static u64 g_elf_len;

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}
static u32 stat_mode(const struct linux_stat_x86_64 *st) { return rd_u32(st->raw + 24); }
static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int slice_eq_cstr(const u8 *s, u64 len, const char *c) {
    u64 cl = cstr_len(c);
    if (len != cl) return 0;
    for (u64 i = 0; i < len; i++) if (s[i] != (u8)c[i]) return 0;
    return 1;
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
static void write_hex_u64(i64 fd, u64 v) {
    static const char hex[] = "0123456789abcdef";
    char out[18];
    out[0] = '0'; out[1] = 'x';
    int started = 0, o = 2;
    for (int shift = 60; shift >= 0; shift -= 4) {
        int nib = (int)((v >> shift) & 0xfULL);
        if (nib != 0 || started || shift == 0) { started = 1; out[o++] = hex[nib]; }
    }
    gs_sys_write_all(fd, out, (u64)o);
}
static void write_json_str(i64 fd, const char *s) {
    gs_sys_write_all(fd, "\"", 1);
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"') write_s(fd, "\\\"");
        else if (c == '\\') write_s(fd, "\\\\");
        else if (c < 0x20) write_s(fd, " ");
        else gs_sys_write_all(fd, &c, 1);
    }
    gs_sys_write_all(fd, "\"", 1);
}

static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL "); write_s(2, msg); write_s(2, "\n");
    gs_sys_exit_group(code);
}

static u64 load_file(const char *path, u8 *buf, u64 cap) {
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

static int lookup_cap(const u8 *s, u64 len, u64 *bit_out) {
    for (int i = 0; i < 8; i++) {
        if (slice_eq_cstr(s, len, g_caps[i].name)) { *bit_out = g_caps[i].bit; return 1; }
    }
    return 0;
}

static u64 parse_cap_csv(const u8 *s, u64 len) {
    while (len > 0 && (s[0] == ' ' || s[0] == '\t')) { s++; len--; }
    while (len > 0 && (s[len - 1] == ' ' || s[len - 1] == '\t' || s[len - 1] == '\r')) len--;
    if (len == 0 || slice_eq_cstr(s, len, "none")) return 0ULL;
    u64 mask = 0, p = 0;
    while (p < len) {
        u64 ts = p;
        while (p < len && s[p] != ',') p++;
        u64 te = p;
        while (ts < te && (s[ts] == ' ' || s[ts] == '\t')) ts++;
        while (te > ts && (s[te - 1] == ' ' || s[te - 1] == '\t')) te--;
        if (te == ts) fail(5, "ERR_EMPTY_CAP_TOKEN");
        u64 bit = 0;
        if (!lookup_cap(s + ts, te - ts, &bit)) fail(5, "ERR_UNKNOWN_CAP");
        mask |= bit;
        if (p < len && s[p] == ',') { p++; if (p == len) fail(5, "ERR_TRAILING_COMMA"); }
    }
    return mask;
}

static u64 parse_hex_u64(const u8 *s, u64 len) {
    if (len < 3 || s[0] != '0' || (s[1] != 'x' && s[1] != 'X')) fail(7, "ERR_BAD_MAX_MASK");
    u64 val = 0;
    for (u64 i = 2; i < len; i++) {
        u8 c = s[i];
        u64 d;
        if (c >= '0' && c <= '9') d = (u64)(c - '0');
        else if (c >= 'a' && c <= 'f') d = (u64)(c - 'a' + 10);
        else if (c >= 'A' && c <= 'F') d = (u64)(c - 'A' + 10);
        else fail(7, "ERR_BAD_MAX_MASK");
        if (i - 2 >= 16) fail(7, "ERR_BAD_MAX_MASK");
        val = (val << 4) | d;
    }
    return val;
}

static void emit_cap_list(i64 fd, u64 mask) {
    gs_sys_write_all(fd, "[", 1);
    int first = 1;
    for (int i = 0; i < 8; i++) {
        if (mask & g_caps[i].bit) {
            if (!first) gs_sys_write_all(fd, ",", 1);
            first = 0;
            write_json_str(fd, g_caps[i].name);
        }
    }
    gs_sys_write_all(fd, "]", 1);
}

static int scan_elf_note_caps(u64 *req_mask_out, int *note_present_out) {
    *req_mask_out = 0;
    *note_present_out = 0;
    if (g_elf_len < 64) fail(8, "ERR_INVALID_ELF");
    if (!(g_elf[0] == 0x7f && g_elf[1] == 'E' && g_elf[2] == 'L' && g_elf[3] == 'F')) fail(8, "ERR_INVALID_ELF");
    if (g_elf[4] != 2 || g_elf[5] != 1) fail(8, "ERR_ELF_NOT_64LE");
    if (rd_u16(g_elf + 18) != 62) fail(8, "ERR_ELF_NOT_X86_64");

    u64 shoff = rd_u64(g_elf + 40);
    u16 shentsize = rd_u16(g_elf + 58);
    u16 shnum = rd_u16(g_elf + 60);
    u16 shstrndx = rd_u16(g_elf + 62);
    if (shnum == 0 || shoff == 0) return 0;
    if (shentsize < 64) fail(8, "ERR_INVALID_SHENT");
    u64 sht_bytes = (u64)shnum * (u64)shentsize;
    if (shoff > g_elf_len || sht_bytes > g_elf_len - shoff) fail(8, "ERR_SHDR_OOB");
    if (shstrndx >= shnum) fail(8, "ERR_BAD_SHSTRNDX");

    const u8 *str_sh = g_elf + shoff + (u64)shstrndx * (u64)shentsize;
    u64 str_off = rd_u64(str_sh + 24);
    u64 str_sz = rd_u64(str_sh + 32);
    if (str_off > g_elf_len || str_sz > g_elf_len - str_off) fail(8, "ERR_SHSTR_OOB");

    for (u16 i = 0; i < shnum; i++) {
        const u8 *sh = g_elf + shoff + (u64)i * (u64)shentsize;
        u32 name_off = rd_u32(sh);
        if ((u64)name_off >= str_sz) continue;
        u64 max_n = str_sz - (u64)name_off;
        const u8 *np = g_elf + str_off + name_off;
        u64 nl = 0;
        while (nl < max_n && np[nl] != 0) nl++;
        if (slice_eq_cstr(np, nl, ".note.gs.caps")) {
            u64 off = rd_u64(sh + 24);
            u64 sz = rd_u64(sh + 32);
            if (off > g_elf_len || sz > g_elf_len - off) fail(9, "ERR_NOTE_OOB");
            if (sz < 48) fail(9, "ERR_MALFORMED_NOTE");
            const u8 *p = g_elf + off;
            if (!(p[0] == 'G' && p[1] == 'S' && p[2] == 'C' && p[3] == '1')) fail(9, "ERR_BAD_NOTE_MAGIC");
            if (rd_u32(p + 4) != 1) fail(9, "ERR_BAD_NOTE_VERSION");
            u64 mask = rd_u64(p + 8);
            if (mask & ~CAP_ALL_KNOWN) fail(9, "ERR_UNKNOWN_NOTE_CAP");
            *req_mask_out = mask;
            *note_present_out = 1;
            return 1;
        }
    }
    return 0;
}

static i64 cmd_selftest(void) {
    u64 allow_cnt = 0;
    u64 active = CAP_FS_READ | CAP_CLOCK_NOW;
    for (u64 i = 0; i < NUM_SYSCALLS; i++) {
        if (g_syscalls[i].req_cap == 0 || (g_syscalls[i].req_cap & active)) allow_cnt++;
    }
    if (allow_cnt != 13) fail(11, "SELFTEST_ALLOW_CNT");
    if (NUM_SYSCALLS < 30) fail(11, "SELFTEST_SC_CNT");
    write_s(1, "CAP_SECCOMP_PLAN_SELFTEST=PASS checks=2 syscalls=");
    write_u64(1, (u64)NUM_SYSCALLS);
    write_s(1, "\n");
    return 0;
}

static i64 gs_main(int argc, char **argv) {
    if (argc == 2 && argv[1] && cstr_eq(argv[1], "selftest")) return cmd_selftest();
    if (argc != 4 || !argv[1] || !cstr_eq(argv[1], "plan")) fail(2, "ERR_USAGE");

    g_man_len = load_file(argv[2], g_man, MAX_MANIFEST);
    u8 mdig[32], mhex[64];
    gs_sha256(g_man, g_man_len, mdig);
    gs_hex_encode(mdig, 32, mhex);

    int saw_ver = 0, saw_app = 0, saw_allow = 0;
    char app[MAX_APP_NAME]; app[0] = '\0';
    u64 allow_mask = 0, deny_mask = 0, max_mask = CAP_ALL_KNOWN;
    u64 pos = 0;
    while (pos < g_man_len) {
        u64 ls = pos, le = pos;
        while (le < g_man_len && g_man[le] != '\n') le++;
        u64 len = le - ls;
        if (len > 0 && g_man[le - 1] == '\r') len--;
        if (len > 0 && g_man[ls] != '#') {
            u64 eq = 0;
            while (eq < len && g_man[ls + eq] != '=') eq++;
            if (eq == 0 || eq >= len) fail(7, "ERR_MALFORMED_LINE");
            const u8 *k = g_man + ls; u64 kl = eq;
            const u8 *v = g_man + ls + eq + 1; u64 vl = len - eq - 1;
            if (slice_eq_cstr(k, kl, "version")) {
                if (!slice_eq_cstr(v, vl, "1")) fail(7, "ERR_BAD_VERSION");
                saw_ver = 1;
            } else if (slice_eq_cstr(k, kl, "app")) {
                if (vl == 0 || vl >= MAX_APP_NAME) fail(7, "ERR_BAD_APP");
                for (u64 i = 0; i < vl; i++) app[i] = (char)v[i];
                app[vl] = '\0';
                saw_app = 1;
            } else if (slice_eq_cstr(k, kl, "allow")) {
                allow_mask = parse_cap_csv(v, vl); saw_allow = 1;
            } else if (slice_eq_cstr(k, kl, "deny")) {
                deny_mask = parse_cap_csv(v, vl);
            } else if (slice_eq_cstr(k, kl, "max_mask")) {
                max_mask = parse_hex_u64(v, vl);
            } else fail(7, "ERR_UNKNOWN_KEY");
        }
        pos = (le < g_man_len) ? (le + 1) : le;
    }
    if (!saw_ver || !saw_app || !saw_allow) fail(7, "ERR_INCOMPLETE_MANIFEST");

    g_elf_len = load_file(argv[3], g_elf, MAX_ELF);
    u8 edig[32], ehex[64];
    gs_sha256(g_elf, g_elf_len, edig);
    gs_hex_encode(edig, 32, ehex);

    u64 req_mask = 0;
    int note_present = 0;
    scan_elf_note_caps(&req_mask, &note_present);

    u64 eff_mask = allow_mask & ~deny_mask & max_mask;
    u64 escalated = note_present ? (req_mask & ~eff_mask) : 0ULL;
    u64 active_mask = note_present ? (req_mask & eff_mask) : 0ULL;

    u64 allowed_cnt = 0;
    for (u64 i = 0; i < NUM_SYSCALLS; i++) {
        if (g_syscalls[i].req_cap == 0 || (g_syscalls[i].req_cap & active_mask)) allowed_cnt++;
    }
    /* arch load + nr load + 1 JEQ per allowed syscall + allow ret + kill ret */
    u64 bpf_insns = 4 + allowed_cnt + 2;

    write_s(1, "{\"status\":\"");
    write_s(1, escalated == 0 ? "allow" : "deny");
    write_s(1, "\",\"app\":"); write_json_str(1, app);
    write_s(1, ",\"manifest_sha256\":\""); gs_sys_write_all(1, mhex, 64);
    write_s(1, "\",\"elf_sha256\":\""); gs_sys_write_all(1, ehex, 64);
    write_s(1, "\",\"note_present\":"); write_s(1, note_present ? "true" : "false");
    write_s(1, ",\"required_mask\":\""); write_hex_u64(1, req_mask);
    write_s(1, "\",\"effective_mask\":\""); write_hex_u64(1, eff_mask);
    write_s(1, "\",\"active_mask\":\""); write_hex_u64(1, active_mask);
    write_s(1, "\",\"escalated_mask\":\""); write_hex_u64(1, escalated);
    write_s(1, "\",\"escalated\":"); emit_cap_list(1, escalated);
    write_s(1, ",\"bpf_default_action\":\"SECCOMP_RET_KILL_PROCESS\",\"bpf_instruction_count\":");
    write_u64(1, bpf_insns);
    write_s(1, ",\"allowed_syscalls\":[");
    int first = 1;
    for (u64 i = 0; i < NUM_SYSCALLS; i++) {
        if (g_syscalls[i].req_cap == 0 || (g_syscalls[i].req_cap & active_mask)) {
            if (!first) write_s(1, ",");
            first = 0;
            write_json_str(1, g_syscalls[i].name);
        }
    }
    write_s(1, "],\"denied_syscalls\":[");
    first = 1;
    for (u64 i = 0; i < NUM_SYSCALLS; i++) {
        if (!(g_syscalls[i].req_cap == 0 || (g_syscalls[i].req_cap & active_mask))) {
            if (!first) write_s(1, ",");
            first = 0;
            write_json_str(1, g_syscalls[i].name);
        }
    }
    write_s(1, "]}\n");
    return (escalated == 0) ? 0 : 10;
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
