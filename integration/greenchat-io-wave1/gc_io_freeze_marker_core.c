#include "gc_io_common.h"

/* green_chat/server/src/core/freeze_marker.ts: O_EXCL|O_NOFOLLOW durable marker write */
static int parent_dir(const char *path, char *out, u64 cap) {
    u64 n = gc_strlen(path);
    if (n == 0 || n >= cap) return 0;
    i64 slash = -1;
    for (u64 i = 0; i < n; i++) {
        if (path[i] == '/') slash = (i64)i;
    }
    if (slash < 0) {
        out[0] = '.'; out[1] = '\0'; return 1;
    }
    if (slash == 0) {
        out[0] = '/'; out[1] = '\0'; return 1;
    }
    for (i64 i = 0; i < slash; i++) out[i] = path[i];
    out[slash] = '\0';
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        char d[64];
        if (!parent_dir("/tmp/a/b.txt", d, sizeof(d)) || !gc_streq(d, "/tmp/a")) return 10;
        if (!parent_dir("marker.txt", d, sizeof(d)) || !gc_streq(d, ".")) return 11;
        gc_puts(1, "OK selftest=gc_io_freeze_marker_core\n");
        return 0;
    }
    if (argc == 4 && gc_streq(argv[1], "--create")) {
        const char *path = argv[2];
        const char *text = argv[3];
        if (!path[0]) {
            gc_puts(2, "write-failed:EINVAL\n");
            return 2;
        }
        i64 fd = gs_sys_openat_safe_create(AT_FDCWD, path, 0600);
        if (fd < 0) {
            i64 err = -fd;
            if (err == 17 /* EEXIST */ || err == 40 /* ELOOP */) {
                gc_puts(1, "preexisting-entry\n");
                return 3;
            }
            gc_puts(2, "write-failed:");
            gc_put_u64(2, (u64)err);
            gc_puts(2, "\n");
            return 2;
        }
        u64 tlen = gc_strlen(text);
        i64 wr = gs_sys_write_all(fd, text, tlen);
        if (wr < 0) {
            (void)gs_sys_close(fd);
            gc_puts(2, "write-failed:WRITE\n");
            return 2;
        }
        if (gs_sys_fsync(fd) < 0) {
            (void)gs_sys_close(fd);
            gc_puts(2, "write-failed:FSYNC\n");
            return 2;
        }
        (void)gs_sys_close(fd);
        char dirbuf[512];
        if (parent_dir(path, dirbuf, sizeof(dirbuf))) {
            i64 dfd = gs_sys_openat(AT_FDCWD, dirbuf, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (dfd >= 0) {
                (void)gs_sys_fsync(dfd);
                (void)gs_sys_close(dfd);
            }
        }
        gc_puts(1, "created\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --create <path> <text>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
