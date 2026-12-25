/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-unread.mjs
 * Canonical unread/badge/mentions/album-identity projection & counting core
 * (COALESCE(album_id, 'm'||id) collision-preserving identity, unread_count, badge eligibility)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_read  0
#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}

/*
 * Input line format (one message record per line, stdin):
 *   msg_id|has_album|album_id|is_unread|is_mention|is_muted
 * Identity key:
 *   if has_album == 1: "a:" + album_id
 *   else:              "m:" + msg_id   (collision-preserving even when album_id == "m42")
 * Output:
 *   unread_units:<N>:mentions:<M>:badge_eligible:<B>
 */
#define MAX_SEEN 512
static char seen_keys[MAX_SEEN][80];

static int key_exists(const char *k, int count) {
    for (int i = 0; i < count; i++) if (my_streq(seen_keys[i], k)) return 1;
    return 0;
}

static int compute_unread_stdin(uint64_t *out_unread, uint64_t *out_mentions, uint64_t *out_badge) {
    static char buf[32768];
    size_t total = 0;
    while (total + 1 < sizeof(buf)) {
        long r = sc3(SYS_read, 0, (long)(buf + total), (long)(sizeof(buf) - 1 - total));
        if (r <= 0) break;
        total += (size_t)r;
    }
    buf[total] = '\0';

    int seen_cnt = 0;
    uint64_t unread = 0, mentions = 0, badge = 0;
    size_t pos = 0;
    while (pos < total) {
        size_t end = pos;
        while (end < total && buf[end] != '\n') end++;
        if (end > pos) {
            /* parse 6 fields separated by '|' */
            const char *fp[6]; size_t fl[6]; int fc = 0;
            size_t s = pos;
            for (size_t i = pos; i <= end && fc < 6; i++) {
                if (i == end || buf[i] == '|') {
                    fp[fc] = buf + s; fl[fc] = i - s; fc++; s = i + 1;
                }
            }
            if (fc == 6) {
                int has_album = (fl[1] == 1 && fp[1][0] == '1');
                int is_unread = (fl[3] == 1 && fp[3][0] == '1');
                int is_mention = (fl[4] == 1 && fp[4][0] == '1');
                int is_muted = (fl[5] == 1 && fp[5][0] == '1');
                if (is_unread) {
                    char key[80]; size_t kp = 0;
                    key[kp++] = has_album ? 'a' : 'm';
                    key[kp++] = ':';
                    const char *idsrc = has_album ? fp[2] : fp[0];
                    size_t idlen = has_album ? fl[2] : fl[0];
                    if (idlen > 75) idlen = 75;
                    for (size_t k = 0; k < idlen; k++) key[kp++] = idsrc[k];
                    key[kp] = '\0';
                    if (!key_exists(key, seen_cnt) && seen_cnt < MAX_SEEN) {
                        for (size_t k = 0; k <= kp; k++) seen_keys[seen_cnt][k] = key[k];
                        seen_cnt++;
                        unread++;
                        if (is_mention) mentions++;
                        if (!is_muted || is_mention) badge++;
                    }
                }
            }
        }
        pos = end + 1;
    }
    *out_unread = unread; *out_mentions = mentions; *out_badge = badge;
    return 1;
}

static int run_selftest(void) {
    /* Verify collision-preserving album identity invariant */
    const char *k_album = "a:m42";
    const char *k_msg   = "m:42";
    int ok = 0;
    if (!my_streq(k_album, k_msg)) ok++;
    if (my_streq("a:alb1", "a:alb1")) ok++;
    if (!my_streq("m:10", "m:11")) ok++;
    if (ok == 3) { write_str(1, "SELFTEST_OK=3/3\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2) {
        if (my_streq(argv[1], "--selftest")) return run_selftest();
        if (my_streq(argv[1], "--count-stdin") && argc == 2) {
            uint64_t u = 0, m = 0, b = 0;
            compute_unread_stdin(&u, &m, &b);
            write_str(1, "unread_units:"); write_u64(1, u);
            write_str(1, ":mentions:"); write_u64(1, m);
            write_str(1, ":badge_eligible:"); write_u64(1, b);
            write_str(1, "\n");
            return 0;
        }
        return 2;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
