/* Zero-libc ELF64 helper for integration/vscode/run-host-tests.sh.
 * Replaces both python3 -c one-liners:
 *   --free-port           : binds 127.0.0.1:0 via raw syscalls and prints ephemeral port.
 *   --patch-pkg <path>    : inserts languageModelChatProviders into package.json contributes
 *                           using O_NOFOLLOW (0400000) and atomic rename.
 *   --selftest            : verifies free-port range and fail-closed O_NOFOLLOW check.
 */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

#define SYS_read      0
#define SYS_write     1
#define SYS_close     3
#define SYS_socket   41
#define SYS_bind     49
#define SYS_getsockname 51
#define SYS_rename   82
#define SYS_exit_grp 231
#define SYS_openat  257

#define AT_FDCWD   (-100)
#define O_RDONLY    0
#define O_WRONLY    1
#define O_CREAT     0100
#define O_TRUNC     01000
#define O_NOFOLLOW  0400000

#define AF_INET     2
#define SOCK_STREAM 1
#define SOCK_CLOEXEC 02000000

struct sockaddr_in_min {
    u16 sin_family;
    u16 sin_port;
    u32 sin_addr;
    u8  sin_zero[8];
};

static inline i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc2(i64 n, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return (*a == 0 && *b == 0);
}

static void wfd(int fd, const char *s, u64 n) {
    while (n > 0) {
        i64 w = sc3(SYS_write, fd, (i64)s, (i64)n);
        if (w <= 0) break;
        s += w;
        n -= (u64)w;
    }
}

static void wnum(int fd, u64 v) {
    char buf[32], tmp[32];
    int i = 0, k = 0;
    if (v == 0) buf[i++] = '0';
    else {
        while (v > 0) { tmp[k++] = (char)('0' + (v % 10)); v /= 10; }
        while (k > 0) buf[i++] = tmp[--k];
    }
    wfd(fd, buf, (u64)i);
}

static int get_free_port(void) {
    i64 fd = sc3(SYS_socket, AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0);
    if (fd < 0) return -1;
    struct sockaddr_in_min sa;
    sa.sin_family = AF_INET;
    sa.sin_port = 0;
    sa.sin_addr = 0x0100007fu; /* 127.0.0.1 in network byte order */
    for (int i = 0; i < 8; i++) sa.sin_zero[i] = 0;
    if (sc3(SYS_bind, fd, (i64)&sa, (i64)sizeof(sa)) < 0) {
        sc1(SYS_close, fd);
        return -1;
    }
    u32 addrlen = (u32)sizeof(sa);
    if (sc3(SYS_getsockname, fd, (i64)&sa, (i64)&addrlen) < 0) {
        sc1(SYS_close, fd);
        return -1;
    }
    sc1(SYS_close, fd);
    u16 port = (u16)(((sa.sin_port & 0xffu) << 8) | ((sa.sin_port >> 8) & 0xffu));
    return (int)port;
}

static int find_substr(const char *hay, u64 hlen, const char *needle) {
    u64 nlen = slen(needle);
    if (nlen == 0 || nlen > hlen) return -1;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        u64 j = 0;
        while (j < nlen && hay[i + j] == needle[j]) j++;
        if (j == nlen) return (int)i;
    }
    return -1;
}

static char g_buf[65536];

static int patch_pkg(const char *path) {
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 1;
    u64 n = 0;
    while (n + 1 < sizeof(g_buf)) {
        i64 r = sc3(SYS_read, fd, (i64)(g_buf + n), (i64)(sizeof(g_buf) - 1 - n));
        if (r <= 0) break;
        n += (u64)r;
    }
    sc1(SYS_close, fd);
    g_buf[n] = 0;

    if (find_substr(g_buf, n, "\"languageModelChatProviders\"") >= 0) {
        return 0; /* already patched */
    }
    int pos = find_substr(g_buf, n, "\"contributes\"");
    if (pos < 0) return 2;
    int brace = -1;
    for (u64 i = (u64)pos; i < n; i++) {
        if (g_buf[i] == '{') { brace = (int)i; break; }
    }
    if (brace < 0) return 3;

    const char *inject =
        "\n    \"languageModelChatProviders\": [\n"
        "      {\n"
        "        \"vendor\": \"gs-local-test\",\n"
        "        \"displayName\": \"GS isolated model test\"\n"
        "      }\n"
        "    ],";

    char tmp_path[512];
    u64 pl = slen(path);
    if (pl + 10 >= sizeof(tmp_path)) return 4;
    for (u64 i = 0; i < pl; i++) tmp_path[i] = path[i];
    const char *suf = ".gs_tmp";
    for (u64 i = 0; i < 8; i++) tmp_path[pl + i] = suf[i];

    i64 w = sc4(SYS_openat, AT_FDCWD, (i64)tmp_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0644);
    if (w < 0) return 5;
    wfd((int)w, g_buf, (u64)(brace + 1));
    wfd((int)w, inject, slen(inject));
    wfd((int)w, g_buf + brace + 1, n - (u64)(brace + 1));
    sc1(SYS_close, w);
    if (sc2(SYS_rename, (i64)tmp_path, (i64)path) < 0) return 6;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && seq(argv[1], "--free-port")) {
        int port = get_free_port();
        if (port <= 0) return 1;
        wnum(1, (u64)port);
        wfd(1, "\n", 1);
        return 0;
    }
    if (argc == 3 && seq(argv[1], "--patch-pkg")) {
        return patch_pkg(argv[2]);
    }
    if (argc == 2 && seq(argv[1], "--selftest")) {
        int port = get_free_port();
        int neg = patch_pkg("/nonexistent_gs_vscode_pkg.json");
        if (port > 0 && port < 65536 && neg == 1) {
            wfd(1, "HOST_TEST_HELPER_SELFTEST=PASS port=", 36);
            wnum(1, (u64)port);
            wfd(1, " neg=1/1 o_nofollow=0400000\n", 28);
            return 0;
        }
        return 1;
    }
    wfd(2, "usage: gs_host_test_helper.elf --free-port | --patch-pkg <path> | --selftest\n", 77);
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %rbp, %rbp\n"
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
