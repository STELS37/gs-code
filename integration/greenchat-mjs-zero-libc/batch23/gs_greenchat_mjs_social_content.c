/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-social-content.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231
#define STORY_TTL_SEC 86400LL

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
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

/* Exact rational aspect check: 1/20 <= w/h <= 20  <=>  w*20 >= h && w <= h*20 */
static const char *check_media(const char *kind, int64_t file_id, int64_t w, int64_t h,
                               int64_t dur_ms, int64_t poster_id, const char *mode) {
    if (!my_streq(kind, "photo") && !my_streq(kind, "video")) return "invalid_media_kind";
    if (file_id <= 0) return "invalid_file_id";
    if (w <= 0 || w > 16384) return "invalid_width";
    if (h <= 0 || h > 16384) return "invalid_height";
    if (w * 20 < h || w > h * 20) return "invalid_aspect_ratio";
    int is_video = my_streq(kind, "video");
    if (is_video) {
        if (dur_ms <= 0) return "invalid_duration_ms";
    } else {
        if (dur_ms >= 0) return "photo_cannot_have_duration";
        if (poster_id >= 0) return "photo_cannot_have_poster";
    }
    if (is_video && poster_id == 0) return "invalid_poster_file_id";
    if (my_streq(mode, "reel")) {
        if (!is_video) return "reel_requires_video";
        if (dur_ms > 180000) return "reel_too_long";
        if (poster_id <= 0) return "reel_poster_required";
    } else if (my_streq(mode, "story")) {
        if (is_video && dur_ms > 60000) return "story_video_too_long";
    }
    return "OK";
}

static int can_view_audience(const char *aud, int64_t owner_id, int64_t viewer_id,
                             int64_t follows, int64_t blocked) {
    if (owner_id <= 0 || viewer_id <= 0) return 0;
    if (!my_streq(aud, "public") && !my_streq(aud, "followers")) return 0;
    if ((follows != 0 && follows != 1) || blocked != 0) return 0;
    if (owner_id == viewer_id) return 1;
    return (my_streq(aud, "public") || follows == 1) ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(check_media("photo", 1, 100, 2000, -1, -1, "norm"), "OK")) ok++;
    if (my_streq(check_media("photo", 1, 99, 2000, -1, -1, "norm"), "invalid_aspect_ratio")) ok++;
    if (my_streq(check_media("video", 10, 1080, 1920, 180000, 11, "reel"), "OK")) ok++;
    if (my_streq(check_media("video", 10, 1080, 1920, 180001, 11, "reel"), "reel_too_long")) ok++;
    if (my_streq(check_media("video", 10, 1080, 1920, 60001, -1, "story"), "story_video_too_long")) ok++;
    if (can_view_audience("followers", 1, 2, 1, 0) == 1 && can_view_audience("public", 1, 2, 0, 1) == 0) ok++;
    if (can_view_audience("corrupt", 1, 1, 1, 0) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--media")) {
        if (argc != 9) return 2;
        int64_t fid, w, h, dur, pos;
        if (!parse_i64(argv[3], &fid) || !parse_i64(argv[4], &w) || !parse_i64(argv[5], &h) ||
            !parse_i64(argv[6], &dur) || !parse_i64(argv[7], &pos)) return 2;
        write_str(1, check_media(argv[2], fid, w, h, dur, pos, argv[8])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--audience")) {
        if (argc != 7) return 2;
        int64_t oid, vid, fol, blk;
        if (!parse_i64(argv[3], &oid) || !parse_i64(argv[4], &vid) ||
            !parse_i64(argv[5], &fol) || !parse_i64(argv[6], &blk)) return 2;
        write_i64(1, can_view_audience(argv[2], oid, vid, fol, blk)); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--ttl")) {
        if (argc != 3) return 2;
        int64_t ts;
        if (!parse_i64(argv[2], &ts) || ts < 0) { write_str(1, "ERR\n"); return 0; }
        write_i64(1, ts + STORY_TTL_SEC); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
