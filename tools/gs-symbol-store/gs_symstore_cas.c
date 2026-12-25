/*
 * gs_symstore_cas.c — Zero-Libc Content-Addressed CAS/Lease Symbol Store
 *
 * Branchless, worktree-free concurrency engine for 1,000+ simultaneous agents:
 *   - 256-way sharded immutable objects: <store>/objects/<hh>/<sha256>.sym
 *   - 256-way sharded atomic refs:       <store>/refs/<hh>/<name_sha256>.ref
 *   - Atomic O_CREAT|O_EXCL leases:      <store>/leases/<hh>/<name_sha256>.lease
 *   - Computed getdents64 index (no mutable central manifest.tsv / manifest.json)
 *   - fsync(file) + rename() + fsync(dir) durability on every commit
 *   - Built-in 1,000 concurrent transaction + CAS-race stress verifier
 *
 * Linked with: gs_rt_fs.o gs_rt_arena.o gs_rt_crypto.o
 * Compile: -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror
 * Link:    ld -static --no-dynamic-linker -s -nostdlib -e _start
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef int            i32;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

typedef struct {
    i64 tv_sec;
    i64 tv_nsec;
} TimeSpec;

typedef struct {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[1];
} Dirent64;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_openat_ro_nofollow(i64 dirfd, const char *path);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_read_all(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_rename(const char *oldpath, const char *newpath);
extern i64 gs_sys_unlink(const char *path);
extern i64 gs_sys_mkdir(const char *path, i64 mode);
extern i64 gs_sys_fsync(i64 fd);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);

/* Runtime imports: gs_rt_arena.s */
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64  gs_arena_append_u8(Arena *a, u8 ch);
extern i64  gs_arena_append_cstr(Arena *a, const char *s);
extern i64  gs_arena_append_i64_dec(Arena *a, i64 val);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_WRONLY        1
#define O_CREAT         0x40
#define O_EXCL          0x80
#define O_DIRECTORY     0x10000
#define O_NOFOLLOW      0x20000
#define O_CLOEXEC       0x80000
#define EEXIST          17
#define CLOCK_MONOTONIC 1
#define STAT_SIZE_OFF   48

#define MAX_BODY_BYTES  (1024U * 1024U)
#define MAX_PATH        512
#define MAX_SYM         160
#define LEASE_RETRIES   128

static u8  g_body[MAX_BODY_BYTES];
static u8  g_ref_buf[1024];
static u8  g_out_buf[131072];
static u8  g_dir_buf[16384];
static u8  g_dir_buf2[16384];
static u8  g_stat[144];
static Arena g_out;

/* Inline Linux x86-64 syscalls not in gs_rt_fs.s */
static i64 sys_fork(void) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(57) : "rcx", "r11", "memory");
    return r;
}

static i64 sys_wait4(i64 pid, i32 *st, i64 opts) {
    i64 r;
    register i64 r10 __asm__("r10") = 0;
    __asm__ volatile("syscall" : "=a"(r) : "a"(61), "D"(pid), "S"(st), "d"(opts), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static i64 sys_getpid(void) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(39) : "rcx", "r11", "memory");
    return r;
}

static i64 sys_clock_gettime(i64 clk, TimeSpec *tp) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(228), "D"(clk), "S"(tp) : "rcx", "r11", "memory");
    return r;
}

static void sys_nanosleep_us(i64 usec) {
    TimeSpec req;
    req.tv_sec = usec / 1000000;
    req.tv_nsec = (usec % 1000000) * 1000;
    __asm__ volatile("syscall" : : "a"(35), "D"(&req), "S"(0) : "rcx", "r11", "memory");
}

static void sys_exit(i64 code) __attribute__((noreturn));
static void sys_exit(i64 code) {
    __asm__ volatile("syscall" : : "a"(231), "D"(code) : "rcx", "r11", "memory");
    for (;;) {}
}

static i64 now_ms(void) {
    TimeSpec ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    if (sys_clock_gettime(CLOCK_MONOTONIC, &ts) < 0) return 0;
    return ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
}

static u64 rd_u64(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8);
    return v;
}

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int cstr_ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (lf > ls) return 0;
    return (int)gs_mem_eq((const u8 *)(s + ls - lf), (const u8 *)suf, lf);
}

static void sha256_hex(const u8 *data, u64 len, char out[65]) {
    u8 dig[32];
    gs_sha256(data, len, dig);
    gs_hex_encode(dig, 32, (u8 *)out);
    out[64] = 0;
}

static void emit_err(const char *code, const char *target, const char *hint) {
    u8 ebuf[512];
    Arena ea;
    gs_arena_init(&ea, ebuf, sizeof(ebuf));
    gs_arena_append_cstr(&ea, "GS_ERR|");
    gs_arena_append_cstr(&ea, code);
    gs_arena_append_u8(&ea, '|');
    gs_arena_append_cstr(&ea, target);
    gs_arena_append_u8(&ea, '|');
    gs_arena_append_cstr(&ea, hint);
    gs_arena_append_u8(&ea, '\n');
    gs_sys_write_all(2, ea.base, ea.pos);
}

static int mkdir_ok(const char *path) {
    i64 rc = gs_sys_mkdir(path, 0700);
    return (rc == 0 || rc == -EEXIST) ? 0 : -1;
}

static void build_path4(char *dst, u64 cap, const char *a, const char *b, const char *c, const char *d) {
    Arena pa;
    gs_arena_init(&pa, (u8 *)dst, cap - 1);
    if (a && a[0]) gs_arena_append_cstr(&pa, a);
    if (b && b[0]) { gs_arena_append_u8(&pa, '/'); gs_arena_append_cstr(&pa, b); }
    if (c && c[0]) { gs_arena_append_u8(&pa, '/'); gs_arena_append_cstr(&pa, c); }
    if (d && d[0]) { gs_arena_append_u8(&pa, '/'); gs_arena_append_cstr(&pa, d); }
    dst[pa.pos] = 0;
}

static void fsync_dir(const char *dir) {
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd >= 0) {
        gs_sys_fsync(dfd);
        gs_sys_close(dfd);
    }
}

static int atomic_write_file(const char *dir, const char *final_path, const u8 *data, u64 len) {
    char tmp[MAX_PATH];
    Arena pa;
    gs_arena_init(&pa, (u8 *)tmp, sizeof(tmp) - 1);
    gs_arena_append_cstr(&pa, final_path);
    gs_arena_append_cstr(&pa, ".tmp.");
    gs_arena_append_i64_dec(&pa, sys_getpid());
    tmp[pa.pos] = 0;

    gs_sys_unlink(tmp);
    i64 fd = gs_sys_openat(AT_FDCWD, tmp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -1;
    i64 wr = gs_sys_write_all(fd, data, len);
    if (wr < 0) {
        gs_sys_close(fd);
        gs_sys_unlink(tmp);
        return -1;
    }
    gs_sys_fsync(fd);
    gs_sys_close(fd);

    if (gs_sys_rename(tmp, final_path) < 0) {
        gs_sys_unlink(tmp);
        return -1;
    }
    fsync_dir(dir);
    return 0;
}

static int read_ref_record(const char *ref_path, char sha_out[65], char name_out[MAX_SYM], char sig_out[65]) {
    sha_out[0] = 0;
    name_out[0] = 0;
    sig_out[0] = 0;
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, ref_path);
    if (fd < 0) return -1;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return -1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz == 0 || sz >= sizeof(g_ref_buf)) { gs_sys_close(fd); return -1; }
    i64 got = gs_sys_read_all(fd, g_ref_buf, sz);
    gs_sys_close(fd);
    if (got < 0) return -1;
    g_ref_buf[sz] = 0;

    /* Format: <sha256>\t<symbol_name>\t<sig_sha256>\n */
    u64 p = 0;
    u64 s0 = p;
    while (p < sz && g_ref_buf[p] != '\t' && g_ref_buf[p] != '\n') p++;
    u64 l0 = p - s0;
    if (l0 == 64) { gs_mem_copy((u8 *)sha_out, g_ref_buf + s0, 64); sha_out[64] = 0; }
    else return -1;

    if (p < sz && g_ref_buf[p] == '\t') p++;
    u64 s1 = p;
    while (p < sz && g_ref_buf[p] != '\t' && g_ref_buf[p] != '\n') p++;
    u64 l1 = p - s1;
    if (l1 >= MAX_SYM) l1 = MAX_SYM - 1;
    gs_mem_copy((u8 *)name_out, g_ref_buf + s1, l1);
    name_out[l1] = 0;

    if (p < sz && g_ref_buf[p] == '\t') p++;
    u64 s2 = p;
    while (p < sz && g_ref_buf[p] != '\t' && g_ref_buf[p] != '\n') p++;
    u64 l2 = p - s2;
    if (l2 == 64) { gs_mem_copy((u8 *)sig_out, g_ref_buf + s2, 64); sig_out[64] = 0; }
    else { gs_mem_copy((u8 *)sig_out, (const u8 *)sha_out, 64); sig_out[64] = 0; }
    return 0;
}

static int ensure_store_dirs(const char *store) {
    char p[MAX_PATH];
    if (mkdir_ok(store) != 0) return -1;
    build_path4(p, sizeof(p), store, "objects", "", "");
    if (mkdir_ok(p) != 0) return -1;
    build_path4(p, sizeof(p), store, "refs", "", "");
    if (mkdir_ok(p) != 0) return -1;
    build_path4(p, sizeof(p), store, "leases", "", "");
    if (mkdir_ok(p) != 0) return -1;
    build_path4(p, sizeof(p), store, "snapshots", "", "");
    if (mkdir_ok(p) != 0) return -1;
    return 0;
}

static int acquire_lease(const char *lease_path) {
    u8 pidbuf[32];
    Arena pa;
    gs_arena_init(&pa, pidbuf, sizeof(pidbuf) - 1);
    gs_arena_append_i64_dec(&pa, sys_getpid());
    gs_arena_append_u8(&pa, '\n');

    for (int attempt = 0; attempt < LEASE_RETRIES; attempt++) {
        i64 fd = gs_sys_openat(AT_FDCWD, lease_path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
        if (fd >= 0) {
            gs_sys_write_all(fd, pa.base, pa.pos);
            gs_sys_close(fd);
            return 0;
        }
        if (fd != -EEXIST) return -1;
        sys_nanosleep_us(200 + (attempt * 50));
    }
    return -1;
}

/* Compute signature hash = SHA-256 of first non-empty non-comment line. */
static void compute_sig_sha(const u8 *body, u64 len, char sig_out[65]) {
    u64 pos = 0;
    while (pos < len) {
        u64 ls = pos;
        while (pos < len && body[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < len && body[pos] == '\n') pos++;
        while (ls < le && (body[ls] == ' ' || body[ls] == '\t')) ls++;
        while (le > ls && (body[le-1] == ' ' || body[le-1] == '\t' || body[le-1] == '\r')) le--;
        if (ls < le && !(le - ls >= 2 && body[ls] == '/' && body[ls+1] == '/')) {
            sha256_hex(body + ls, le - ls, sig_out);
            return;
        }
    }
    sha256_hex(body, len, sig_out);
}

/* Core atomic CAS/lease put. Returns: 0=OK, 1=IO/ERR, 3=CAS_CONFLICT. */
static int do_cas_put(const char *store, const char *sym_name, const u8 *body, u64 body_len,
                      const char *expect_sha, int json_mode, int quiet) {
    if (ensure_store_dirs(store) != 0) {
        if (!quiet) emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }

    char name_sha[65], body_sha[65], sig_sha[65];
    sha256_hex((const u8 *)sym_name, gs_cstr_len(sym_name), name_sha);
    sha256_hex(body, body_len, body_sha);
    compute_sig_sha(body, body_len, sig_sha);

    char nshard[3] = { name_sha[0], name_sha[1], 0 };
    char oshard[3] = { body_sha[0], body_sha[1], 0 };

    char obj_dir[MAX_PATH], ref_dir[MAX_PATH], lease_dir[MAX_PATH];
    build_path4(obj_dir, sizeof(obj_dir), store, "objects", oshard, "");
    build_path4(ref_dir, sizeof(ref_dir), store, "refs", nshard, "");
    build_path4(lease_dir, sizeof(lease_dir), store, "leases", nshard, "");
    if (mkdir_ok(obj_dir) != 0 || mkdir_ok(ref_dir) != 0 || mkdir_ok(lease_dir) != 0) {
        if (!quiet) emit_err("E_SHARD_MKDIR", store, "check_disk_space_and_perms");
        return 1;
    }

    char lease_file[100], lease_path[MAX_PATH];
    Arena lfa;
    gs_arena_init(&lfa, (u8 *)lease_file, sizeof(lease_file) - 1);
    gs_arena_append_bytes(&lfa, (const u8 *)name_sha, 64);
    gs_arena_append_cstr(&lfa, ".lease");
    lease_file[lfa.pos] = 0;
    build_path4(lease_path, sizeof(lease_path), store, "leases", nshard, lease_file);

    if (acquire_lease(lease_path) != 0) {
        if (!quiet) emit_err("E_LEASE_BUSY", sym_name, "retry_symbol_transaction");
        return 3;
    }

    char ref_file[100], ref_path[MAX_PATH];
    Arena rfa;
    gs_arena_init(&rfa, (u8 *)ref_file, sizeof(ref_file) - 1);
    gs_arena_append_bytes(&rfa, (const u8 *)name_sha, 64);
    gs_arena_append_cstr(&rfa, ".ref");
    ref_file[rfa.pos] = 0;
    build_path4(ref_path, sizeof(ref_path), store, "refs", nshard, ref_file);

    char prev_sha[65], prev_name[MAX_SYM], prev_sig[65];
    int has_prev = (read_ref_record(ref_path, prev_sha, prev_name, prev_sig) == 0);
    const char *prev_str = has_prev ? prev_sha : "NONE";

    if (expect_sha && expect_sha[0] && !str_eq(expect_sha, prev_str)) {
        gs_sys_unlink(lease_path);
        if (!quiet) emit_err("E_CAS_CONFLICT", sym_name, "reload_symbol_and_retry");
        return 3;
    }

    char obj_file[100], obj_path[MAX_PATH];
    Arena ofa;
    gs_arena_init(&ofa, (u8 *)obj_file, sizeof(obj_file) - 1);
    gs_arena_append_bytes(&ofa, (const u8 *)body_sha, 64);
    gs_arena_append_cstr(&ofa, ".sym");
    obj_file[ofa.pos] = 0;
    build_path4(obj_path, sizeof(obj_path), store, "objects", oshard, obj_file);

    /* Write immutable content-addressed object only if missing */
    i64 existing = gs_sys_openat_ro_nofollow(AT_FDCWD, obj_path);
    if (existing >= 0) {
        gs_sys_close(existing);
    } else {
        if (atomic_write_file(obj_dir, obj_path, body, body_len) != 0) {
            gs_sys_unlink(lease_path);
            if (!quiet) emit_err("E_OBJ_WRITE", obj_path, "check_disk_space_and_perms");
            return 1;
        }
    }

    u8 new_ref[512];
    Arena nr;
    gs_arena_init(&nr, new_ref, sizeof(new_ref) - 1);
    gs_arena_append_bytes(&nr, (const u8 *)body_sha, 64);
    gs_arena_append_u8(&nr, '\t');
    gs_arena_append_cstr(&nr, sym_name);
    gs_arena_append_u8(&nr, '\t');
    gs_arena_append_bytes(&nr, (const u8 *)sig_sha, 64);
    gs_arena_append_u8(&nr, '\n');

    if (atomic_write_file(ref_dir, ref_path, nr.base, nr.pos) != 0) {
        gs_sys_unlink(lease_path);
        if (!quiet) emit_err("E_REF_SWAP", ref_path, "check_disk_space_and_perms");
        return 1;
    }

    gs_sys_unlink(lease_path);

    if (!quiet) {
        int changed = (!has_prev || !str_eq(prev_sha, body_sha)) ? 1 : 0;
        int abi_changed = (!has_prev || !str_eq(prev_sig, sig_sha)) ? 1 : 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"COMMIT\",\"symbol\":\"");
            gs_arena_append_cstr(&g_out, sym_name);
            gs_arena_append_cstr(&g_out, "\",\"prev\":\"");
            gs_arena_append_cstr(&g_out, prev_str);
            gs_arena_append_cstr(&g_out, "\",\"sha256\":\"");
            gs_arena_append_cstr(&g_out, body_sha);
            gs_arena_append_cstr(&g_out, "\",\"sig_sha256\":\"");
            gs_arena_append_cstr(&g_out, sig_sha);
            gs_arena_append_cstr(&g_out, "\",\"changed\":");
            gs_arena_append_i64_dec(&g_out, changed);
            gs_arena_append_cstr(&g_out, ",\"abi_changed\":");
            gs_arena_append_i64_dec(&g_out, abi_changed);
            gs_arena_append_cstr(&g_out, "}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_CAS=COMMIT symbol=");
            gs_arena_append_cstr(&g_out, sym_name);
            gs_arena_append_cstr(&g_out, " prev=");
            gs_arena_append_bytes(&g_out, (const u8 *)prev_str, has_prev ? 12 : 4);
            gs_arena_append_cstr(&g_out, " sha=");
            gs_arena_append_bytes(&g_out, (const u8 *)body_sha, 12);
            gs_arena_append_cstr(&g_out, " sig=");
            gs_arena_append_bytes(&g_out, (const u8 *)sig_sha, 12);
            gs_arena_append_cstr(&g_out, " changed=");
            gs_arena_append_i64_dec(&g_out, changed);
            gs_arena_append_cstr(&g_out, " abi_changed=");
            gs_arena_append_i64_dec(&g_out, abi_changed);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
    }
    return 0;
}

static int count_suffix_files(const char *root_sub, const char *suffix, int emit_refs, int json_mode) {
    int total = 0;
    i64 rfd = gs_sys_openat(AT_FDCWD, root_sub, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd < 0) return 0;

    if (emit_refs) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) gs_arena_append_cstr(&g_out, "{\"symbols\":[");
    }

    for (;;) {
        i64 nread = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos < nread) {
            Dirent64 *d = (Dirent64 *)(g_dir_buf + pos);
            pos += d->d_reclen;
            if (d->d_name[0] == '.') continue;
            char shard_path[MAX_PATH];
            build_path4(shard_path, sizeof(shard_path), root_sub, d->d_name, "", "");
            i64 sfd = gs_sys_openat(AT_FDCWD, shard_path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (sfd < 0) continue;
            for (;;) {
                i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                if (n2 <= 0) break;
                i64 p2 = 0;
                while (p2 < n2) {
                    Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                    p2 += d2->d_reclen;
                    if (d2->d_name[0] == '.') continue;
                    if (!cstr_ends_with(d2->d_name, suffix)) continue;
                    if (emit_refs) {
                        char rp[MAX_PATH], sha[65], nm[MAX_SYM], sig[65];
                        build_path4(rp, sizeof(rp), shard_path, d2->d_name, "", "");
                        if (read_ref_record(rp, sha, nm, sig) == 0) {
                            if (g_out.pos + 512 > g_out.cap) {
                                gs_sys_write_all(1, g_out.base, g_out.pos);
                                g_out.pos = 0;
                            }
                            if (json_mode) {
                                if (total > 0) gs_arena_append_u8(&g_out, ',');
                                gs_arena_append_cstr(&g_out, "{\"symbol\":\"");
                                gs_arena_append_cstr(&g_out, nm);
                                gs_arena_append_cstr(&g_out, "\",\"sha256\":\"");
                                gs_arena_append_bytes(&g_out, (const u8 *)sha, 64);
                                gs_arena_append_cstr(&g_out, "\",\"sig\":\"");
                                gs_arena_append_bytes(&g_out, (const u8 *)sig, 12);
                                gs_arena_append_cstr(&g_out, "\"}");
                            } else {
                                gs_arena_append_cstr(&g_out, nm);
                                gs_arena_append_u8(&g_out, '\t');
                                gs_arena_append_bytes(&g_out, (const u8 *)sha, 64);
                                gs_arena_append_u8(&g_out, '\t');
                                gs_arena_append_bytes(&g_out, (const u8 *)sig, 12);
                                gs_arena_append_u8(&g_out, '\n');
                            }
                        }
                    }
                    total++;
                }
            }
            gs_sys_close(sfd);
        }
    }
    gs_sys_close(rfd);

    if (emit_refs) {
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "],\"count\":");
            gs_arena_append_i64_dec(&g_out, total);
            gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
        }
        if (g_out.pos > 0) gs_sys_write_all(1, g_out.base, g_out.pos);
    }
    return total;
}

static int cmd_put(int argc, char **argv) {
    if (argc < 3) {
        static const char u[] = "Usage: gs_symstore_cas.elf put <store> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    const char *sym = argv[1];
    const char *src = argv[2];
    const char *expect = 0;
    int json_mode = 0;
    for (int i = 3; i < argc; i++) {
        if (str_eq(argv[i], "--expect-sha256") && i + 1 < argc) expect = argv[++i];
        else if (str_eq(argv[i], "--json")) json_mode = 1;
        else { emit_err("E_BAD_ARG", argv[i], "check_usage"); return 2; }
    }

    u64 blen = 0;
    if (str_eq(src, "-")) {
        while (blen < MAX_BODY_BYTES) {
            i64 r = gs_sys_read(0, g_body + blen, MAX_BODY_BYTES - blen);
            if (r < 0) { emit_err("E_IO_READ", "-", "stdin_read_error"); return 1; }
            if (r == 0) break;
            blen += (u64)r;
        }
    } else {
        i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, src);
        if (fd < 0) { emit_err("E_MISSING_FILE", src, "check_body_file_path"); return 1; }
        i64 sr = gs_sys_fstat(fd, g_stat);
        if (sr < 0) { gs_sys_close(fd); emit_err("E_IO_READ", src, "fstat_failed"); return 1; }
        blen = rd_u64(g_stat + STAT_SIZE_OFF);
        if (blen > MAX_BODY_BYTES) { gs_sys_close(fd); emit_err("E_SIZE_LIMIT", src, "max_1mb_symbol"); return 1; }
        i64 got = gs_sys_read_all(fd, g_body, blen);
        gs_sys_close(fd);
        if (got < 0) { emit_err("E_IO_READ", src, "read_failed"); return 1; }
    }
    return do_cas_put(store, sym, g_body, blen, expect, json_mode, 0);
}

static int cmd_get(int argc, char **argv) {
    if (argc < 2) {
        static const char u[] = "Usage: gs_symstore_cas.elf get <store> <symbol> [--sha-only|--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    const char *sym = argv[1];
    int sha_only = 0, json_mode = 0;
    for (int i = 2; i < argc; i++) {
        if (str_eq(argv[i], "--sha-only")) sha_only = 1;
        else if (str_eq(argv[i], "--json")) json_mode = 1;
    }

    char name_sha[65];
    sha256_hex((const u8 *)sym, gs_cstr_len(sym), name_sha);
    char nshard[3] = { name_sha[0], name_sha[1], 0 };
    char ref_file[100], ref_path[MAX_PATH];
    Arena rfa;
    gs_arena_init(&rfa, (u8 *)ref_file, sizeof(ref_file) - 1);
    gs_arena_append_bytes(&rfa, (const u8 *)name_sha, 64);
    gs_arena_append_cstr(&rfa, ".ref");
    ref_file[rfa.pos] = 0;
    build_path4(ref_path, sizeof(ref_path), store, "refs", nshard, ref_file);

    char sha[65], nm[MAX_SYM], sig[65];
    if (read_ref_record(ref_path, sha, nm, sig) != 0) {
        emit_err("E_NOT_FOUND", sym, "symbol_not_in_store");
        return 1;
    }

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (sha_only) {
        gs_arena_append_bytes(&g_out, (const u8 *)sha, 64);
        gs_arena_append_u8(&g_out, '\n');
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 0;
    }
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"symbol\":\"");
        gs_arena_append_cstr(&g_out, nm);
        gs_arena_append_cstr(&g_out, "\",\"sha256\":\"");
        gs_arena_append_bytes(&g_out, (const u8 *)sha, 64);
        gs_arena_append_cstr(&g_out, "\",\"sig_sha256\":\"");
        gs_arena_append_bytes(&g_out, (const u8 *)sig, 64);
        gs_arena_append_cstr(&g_out, "\"}\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 0;
    }

    char oshard[3] = { sha[0], sha[1], 0 };
    char obj_file[100], obj_path[MAX_PATH];
    Arena ofa;
    gs_arena_init(&ofa, (u8 *)obj_file, sizeof(obj_file) - 1);
    gs_arena_append_bytes(&ofa, (const u8 *)sha, 64);
    gs_arena_append_cstr(&ofa, ".sym");
    obj_file[ofa.pos] = 0;
    build_path4(obj_path, sizeof(obj_path), store, "objects", oshard, obj_file);

    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, obj_path);
    if (fd < 0) { emit_err("E_CORRUPT_STORE", obj_path, "missing_object_blob"); return 1; }
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return 1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_BODY_BYTES) { gs_sys_close(fd); return 1; }
    i64 got = gs_sys_read_all(fd, g_body, sz);
    gs_sys_close(fd);
    if (got < 0) return 1;
    gs_sys_write_all(1, g_body, sz);
    return 0;
}

static int cmd_stress_1000(int argc, char **argv) {
    if (argc < 1) {
        static const char u[] = "Usage: gs_symstore_cas.elf stress-1000 <store_dir> [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    int json_mode = 0;
    for (int i = 1; i < argc; i++) if (str_eq(argv[i], "--json")) json_mode = 1;

    if (ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }

    i64 t0 = now_ms();
    int total_tx = 1000;
    int batch = 40;
    int tx_ok = 0;

    for (int base = 0; base < total_tx; base += batch) {
        int end = base + batch;
        if (end > total_tx) end = total_tx;
        int n = end - base;
        i64 pids[64];
        for (int k = 0; k < n; k++) {
            int id = base + k;
            i64 pid = sys_fork();
            if (pid == 0) {
                char sym[64];
                Arena sa;
                gs_arena_init(&sa, (u8 *)sym, sizeof(sym) - 1);
                gs_arena_append_cstr(&sa, "agent_sym_");
                gs_arena_append_i64_dec(&sa, id);
                sym[sa.pos] = 0;

                u8 body[160];
                Arena ba;
                gs_arena_init(&ba, body, sizeof(body) - 1);
                gs_arena_append_cstr(&ba, "fn ");
                gs_arena_append_cstr(&ba, sym);
                gs_arena_append_cstr(&ba, "(x:int) -> int = x + ");
                gs_arena_append_i64_dec(&ba, id);
                gs_arena_append_cstr(&ba, ";\n");

                int rc = do_cas_put(store, sym, ba.base, ba.pos, "NONE", 0, 1);
                sys_exit(rc);
            }
            pids[k] = pid;
        }
        for (int k = 0; k < n; k++) {
            i32 st = 1;
            if (pids[k] > 0 && sys_wait4(pids[k], &st, 0) > 0 && st == 0) tx_ok++;
        }
    }

    /* Real CAS conflict race: 4 concurrent writers all expecting NONE on the same symbol */
    int race_ok = 0, race_conflict = 0;
    i64 rpids[4];
    for (int k = 0; k < 4; k++) {
        i64 pid = sys_fork();
        if (pid == 0) {
            u8 body[128];
            Arena ba;
            gs_arena_init(&ba, body, sizeof(body) - 1);
            gs_arena_append_cstr(&ba, "fn cas_race_target(x:int) -> int = x + ");
            gs_arena_append_i64_dec(&ba, k + 100);
            gs_arena_append_cstr(&ba, ";\n");
            int rc = do_cas_put(store, "cas_race_target", ba.base, ba.pos, "NONE", 0, 1);
            sys_exit(rc);
        }
        rpids[k] = pid;
    }
    for (int k = 0; k < 4; k++) {
        i32 st = -1;
        if (rpids[k] > 0 && sys_wait4(rpids[k], &st, 0) > 0) {
            int ec = (st >> 8) & 0xff;
            if (ec == 0) race_ok++;
            else if (ec == 3) race_conflict++;
        }
    }
    int cas_race_pass = (race_ok == 1 && race_conflict == 3) ? 1 : 0;

    i64 elapsed = now_ms() - t0;

    char refs_dir[MAX_PATH], leases_dir[MAX_PATH];
    build_path4(refs_dir, sizeof(refs_dir), store, "refs", "", "");
    build_path4(leases_dir, sizeof(leases_dir), store, "leases", "", "");
    int indexed = count_suffix_files(refs_dir, ".ref", 0, 0);
    int leases_left = count_suffix_files(leases_dir, ".lease", 0, 0);
    int pass = (tx_ok == 1000 && cas_race_pass && indexed == 1001 && leases_left == 0);

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"");
        gs_arena_append_cstr(&g_out, pass ? "PASS" : "FAIL");
        gs_arena_append_cstr(&g_out, "\",\"tx_ok\":");
        gs_arena_append_i64_dec(&g_out, tx_ok);
        gs_arena_append_cstr(&g_out, ",\"tx_total\":1000,\"cas_race_ok\":");
        gs_arena_append_i64_dec(&g_out, race_ok);
        gs_arena_append_cstr(&g_out, ",\"cas_race_conflict\":");
        gs_arena_append_i64_dec(&g_out, race_conflict);
        gs_arena_append_cstr(&g_out, ",\"indexed\":");
        gs_arena_append_i64_dec(&g_out, indexed);
        gs_arena_append_cstr(&g_out, ",\"leases_left\":");
        gs_arena_append_i64_dec(&g_out, leases_left);
        gs_arena_append_cstr(&g_out, ",\"elapsed_ms\":");
        gs_arena_append_i64_dec(&g_out, elapsed);
        gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, pass ? "GS_SYMSTORE_CAS_1000=PASS" : "GS_SYMSTORE_CAS_1000=FAIL");
        gs_arena_append_cstr(&g_out, " tx=");
        gs_arena_append_i64_dec(&g_out, tx_ok);
        gs_arena_append_cstr(&g_out, "/1000 cas_race=");
        gs_arena_append_i64_dec(&g_out, race_ok);
        gs_arena_append_u8(&g_out, '/');
        gs_arena_append_i64_dec(&g_out, race_conflict);
        gs_arena_append_cstr(&g_out, " indexed=");
        gs_arena_append_i64_dec(&g_out, indexed);
        gs_arena_append_cstr(&g_out, " leases_left=");
        gs_arena_append_i64_dec(&g_out, leases_left);
        gs_arena_append_cstr(&g_out, " elapsed_ms=");
        gs_arena_append_i64_dec(&g_out, elapsed);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return pass ? 0 : 1;
}

/* ---------------- Reachability GC & Deterministic Snapshots ---------------- */

#define MAX_LIVE_REFS 4096
#define MAX_LIVE_SHAS 8192
#define MAX_SNAP_BUF  (1024U * 1024U)

typedef struct {
    char sha[65];
    char sig[65];
    char name[MAX_SYM];
} LiveRef;

static LiveRef g_refs[MAX_LIVE_REFS];
static u32 g_ref_count = 0;

static char g_live_shas[MAX_LIVE_SHAS][65];
static u32 g_live_sha_count = 0;

static u8 g_snap_buf[MAX_SNAP_BUF];

static int is_hex64(const char *s, u64 len) {
    if (len != 64) return 0;
    for (u64 i = 0; i < 64; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int cstr_cmp(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if ((u8)a[i] != (u8)b[i]) return ((u8)a[i] < (u8)b[i]) ? -1 : 1;
        i++;
    }
    if (a[i] == b[i]) return 0;
    return a[i] ? 1 : -1;
}

static int live_sha_contains(const char sha[65]) {
    for (u32 i = 0; i < g_live_sha_count; i++) {
        if (gs_mem_eq((const u8 *)g_live_shas[i], (const u8 *)sha, 64)) return 1;
    }
    return 0;
}

static int live_sha_add(const char sha[65]) {
    if (!is_hex64(sha, 64)) return 0;
    if (live_sha_contains(sha)) return 0;
    if (g_live_sha_count >= MAX_LIVE_SHAS) return -1;
    gs_mem_copy((u8 *)g_live_shas[g_live_sha_count], (const u8 *)sha, 64);
    g_live_shas[g_live_sha_count][64] = 0;
    g_live_sha_count++;
    return 1;
}

/* Scan <store>/refs/<hh>/DOT_REF via getdents64 into g_refs[]. */
static int collect_refs(const char *store) {
    g_ref_count = 0;
    char refs_dir[MAX_PATH];
    build_path4(refs_dir, sizeof(refs_dir), store, "refs", "", "");
    i64 rfd = gs_sys_openat(AT_FDCWD, refs_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd < 0) return -1;

    for (;;) {
        i64 n = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
        if (n <= 0) break;
        i64 pos = 0;
        while (pos < n) {
            Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
            pos += de->d_reclen;
            if (de->d_name[0] == '.') continue;
            if (gs_cstr_len(de->d_name) != 2) continue;

            char sdir[MAX_PATH];
            build_path4(sdir, sizeof(sdir), refs_dir, de->d_name, "", "");
            i64 sfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (sfd < 0) continue;

            for (;;) {
                i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                if (n2 <= 0) break;
                i64 p2 = 0;
                while (p2 < n2) {
                    Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                    p2 += d2->d_reclen;
                    if (d2->d_name[0] == '.') continue;
                    if (!cstr_ends_with(d2->d_name, ".ref")) continue;
                    if (g_ref_count >= MAX_LIVE_REFS) {
                        gs_sys_close(sfd);
                        gs_sys_close(rfd);
                        return -2;
                    }
                    char rpath[MAX_PATH];
                    build_path4(rpath, sizeof(rpath), sdir, d2->d_name, "", "");
                    LiveRef *lr = &g_refs[g_ref_count];
                    if (read_ref_record(rpath, lr->sha, lr->name, lr->sig) == 0) {
                        g_ref_count++;
                    }
                }
            }
            gs_sys_close(sfd);
        }
    }
    gs_sys_close(rfd);
    return 0;
}

static void sort_refs_by_name(void) {
    /* Shell sort: fast, in-place, zero allocations, deterministic order */
    for (u32 gap = g_ref_count / 2; gap > 0; gap /= 2) {
        for (u32 i = gap; i < g_ref_count; i++) {
            LiveRef tmp = g_refs[i];
            u32 j = i;
            while (j >= gap && cstr_cmp(g_refs[j - gap].name, tmp.name) > 0) {
                g_refs[j] = g_refs[j - gap];
                j -= gap;
            }
            g_refs[j] = tmp;
        }
    }
}

/* Parse snapshot lines: <name>\t<sha256>\t<sig_sha256>\n and add sha256 to g_live_shas. */
static int pin_snapshot_file(const char *snap_path, int verify_objects, const char *store, u32 *out_syms) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, snap_path);
    if (fd < 0) return -1;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return -1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz >= MAX_SNAP_BUF) { gs_sys_close(fd); return -1; }
    if (sz > 0 && gs_sys_read_all(fd, g_snap_buf, sz) < 0) { gs_sys_close(fd); return -1; }
    gs_sys_close(fd);

    u32 syms = 0;
    u64 p = 0;
    while (p < sz) {
        u64 ls = p;
        while (p < sz && g_snap_buf[p] != '\n') p++;
        u64 le = p;
        if (p < sz && g_snap_buf[p] == '\n') p++;
        if (le == ls) continue;

        /* field 0: name */
        u64 t1 = ls;
        while (t1 < le && g_snap_buf[t1] != '\t') t1++;
        if (t1 >= le) return -2;
        /* field 1: sha256 */
        u64 s2 = t1 + 1;
        u64 t2 = s2;
        while (t2 < le && g_snap_buf[t2] != '\t') t2++;
        if (!is_hex64((const char *)(g_snap_buf + s2), t2 - s2)) return -2;

        char sha[65];
        gs_mem_copy((u8 *)sha, g_snap_buf + s2, 64);
        sha[64] = 0;

        if (verify_objects) {
            char oshard[3] = { sha[0], sha[1], 0 };
            char ofile[100], opath[MAX_PATH];
            Arena ofa;
            gs_arena_init(&ofa, (u8 *)ofile, sizeof(ofile) - 1);
            gs_arena_append_bytes(&ofa, (const u8 *)sha, 64);
            gs_arena_append_cstr(&ofa, ".sym");
            ofile[ofa.pos] = 0;
            build_path4(opath, sizeof(opath), store, "objects", oshard, ofile);
            i64 ofd = gs_sys_openat_ro_nofollow(AT_FDCWD, opath);
            if (ofd < 0) return -3;
            gs_sys_close(ofd);
        } else {
            if (live_sha_add(sha) < 0) return -4;
        }
        syms++;
    }
    if (out_syms) *out_syms = syms;
    return 0;
}

static int pin_all_snapshots(const char *store, u32 *out_snaps) {
    u32 count = 0;
    char sdir[MAX_PATH];
    build_path4(sdir, sizeof(sdir), store, "snapshots", "", "");
    i64 dfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) {
        if (out_snaps) *out_snaps = 0;
        return 0;
    }
    for (;;) {
        i64 n = gs_sys_getdents64(dfd, g_dir_buf, sizeof(g_dir_buf));
        if (n <= 0) break;
        i64 pos = 0;
        while (pos < n) {
            Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
            pos += de->d_reclen;
            if (de->d_name[0] == '.') continue;
            if (!cstr_ends_with(de->d_name, ".snap")) continue;
            char spath[MAX_PATH];
            build_path4(spath, sizeof(spath), sdir, de->d_name, "", "");
            if (pin_snapshot_file(spath, 0, store, 0) < 0) {
                gs_sys_close(dfd);
                return -1;
            }
            count++;
        }
    }
    gs_sys_close(dfd);
    if (out_snaps) *out_snaps = count;
    return 0;
}

static int cmd_snapshot(int argc, char **argv) {
    if (argc < 1) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf snapshot [create|list|verify] <store> [snap_sha] [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }

    const char *mode = "create";
    int idx = 0;
    if (str_eq(argv[0], "create") || str_eq(argv[0], "list") || str_eq(argv[0], "verify")) {
        mode = argv[0];
        idx = 1;
    }
    if (idx >= argc) {
        emit_err("E_BAD_ARGS", "snapshot", "provide_store_dir");
        return 2;
    }
    const char *store = argv[idx];
    int json_mode = 0;
    const char *verify_sha = 0;
    for (int i = idx + 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) json_mode = 1;
        else if (!verify_sha) verify_sha = argv[i];
    }

    if (ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }

    char snap_dir[MAX_PATH];
    build_path4(snap_dir, sizeof(snap_dir), store, "snapshots", "", "");

    if (str_eq(mode, "list")) {
        i64 dfd = gs_sys_openat(AT_FDCWD, snap_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (dfd < 0) { emit_err("E_SNAP_DIR", snap_dir, "init_store_first"); return 1; }
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) gs_arena_append_cstr(&g_out, "{\"snapshots\":[");
        int first = 1;
        u32 count = 0;
        for (;;) {
            i64 n = gs_sys_getdents64(dfd, g_dir_buf, sizeof(g_dir_buf));
            if (n <= 0) break;
            i64 pos = 0;
            while (pos < n) {
                Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
                pos += de->d_reclen;
                if (de->d_name[0] == '.') continue;
                if (!cstr_ends_with(de->d_name, ".snap")) continue;
                u64 nl = gs_cstr_len(de->d_name);
                if (nl == 69 && is_hex64(de->d_name, 64)) {
                    if (json_mode) {
                        if (!first) gs_arena_append_u8(&g_out, ',');
                        first = 0;
                        gs_arena_append_u8(&g_out, '"');
                        gs_arena_append_bytes(&g_out, (const u8 *)de->d_name, 64);
                        gs_arena_append_u8(&g_out, '"');
                    } else {
                        gs_arena_append_bytes(&g_out, (const u8 *)de->d_name, 64);
                        gs_arena_append_u8(&g_out, '\n');
                    }
                    count++;
                }
            }
        }
        gs_sys_close(dfd);
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "],\"count\":");
            gs_arena_append_i64_dec(&g_out, count);
            gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
        }
        if (g_out.pos > 0) gs_sys_write_all(1, g_out.base, g_out.pos);
        return 0;
    }

    if (str_eq(mode, "verify")) {
        if (!verify_sha || !is_hex64(verify_sha, gs_cstr_len(verify_sha))) {
            emit_err("E_BAD_SNAP_ID", verify_sha ? verify_sha : "", "provide_64_hex_sha256");
            return 2;
        }
        char sfile[100], spath[MAX_PATH];
        Arena sfa;
        gs_arena_init(&sfa, (u8 *)sfile, sizeof(sfile) - 1);
        gs_arena_append_bytes(&sfa, (const u8 *)verify_sha, 64);
        gs_arena_append_cstr(&sfa, ".snap");
        sfile[sfa.pos] = 0;
        build_path4(spath, sizeof(spath), store, "snapshots", sfile, "");

        i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, spath);
        if (fd < 0) { emit_err("E_SNAP_MISSING", verify_sha, "check_snapshot_id"); return 1; }
        i64 sr = gs_sys_fstat(fd, g_stat);
        if (sr < 0) { gs_sys_close(fd); return 1; }
        u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
        if (sz >= MAX_SNAP_BUF) { gs_sys_close(fd); return 1; }
        if (sz > 0 && gs_sys_read_all(fd, g_snap_buf, sz) < 0) { gs_sys_close(fd); return 1; }
        gs_sys_close(fd);

        char calc_sha[65];
        sha256_hex(g_snap_buf, sz, calc_sha);
        if (!gs_mem_eq((const u8 *)calc_sha, (const u8 *)verify_sha, 64)) {
            emit_err("E_SNAP_CORRUPT", verify_sha, "snapshot_sha256_mismatch");
            return 1;
        }

        u32 syms = 0;
        if (pin_snapshot_file(spath, 1, store, &syms) != 0) {
            emit_err("E_SNAP_DANGLING_OBJ", verify_sha, "missing_referenced_sym_object");
            return 1;
        }

        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"snapshot\":\"");
            gs_arena_append_bytes(&g_out, (const u8 *)verify_sha, 64);
            gs_arena_append_cstr(&g_out, "\",\"symbols\":");
            gs_arena_append_i64_dec(&g_out, syms);
            gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_SYMSTORE_SNAPSHOT_VERIFY=OK sha256=");
            gs_arena_append_bytes(&g_out, (const u8 *)verify_sha, 64);
            gs_arena_append_cstr(&g_out, " symbols=");
            gs_arena_append_i64_dec(&g_out, syms);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 0;
    }

    /* create deterministic content-addressed snapshot */
    if (collect_refs(store) != 0) {
        emit_err("E_REFS_SCAN", store, "check_store_limits_or_perms");
        return 1;
    }
    sort_refs_by_name();

    Arena sa;
    gs_arena_init(&sa, g_snap_buf, MAX_SNAP_BUF);
    for (u32 i = 0; i < g_ref_count; i++) {
        if (gs_arena_append_cstr(&sa, g_refs[i].name) < 0 ||
            gs_arena_append_u8(&sa, '\t') < 0 ||
            gs_arena_append_bytes(&sa, (const u8 *)g_refs[i].sha, 64) < 0 ||
            gs_arena_append_u8(&sa, '\t') < 0 ||
            gs_arena_append_bytes(&sa, (const u8 *)g_refs[i].sig, 64) < 0 ||
            gs_arena_append_u8(&sa, '\n') < 0) {
            emit_err("E_SNAP_OVERFLOW", store, "increase_max_snap_buf");
            return 1;
        }
    }

    char snap_sha[65];
    sha256_hex(sa.base, sa.pos, snap_sha);

    char sfile[100], spath[MAX_PATH];
    Arena sfa;
    gs_arena_init(&sfa, (u8 *)sfile, sizeof(sfile) - 1);
    gs_arena_append_bytes(&sfa, (const u8 *)snap_sha, 64);
    gs_arena_append_cstr(&sfa, ".snap");
    sfile[sfa.pos] = 0;
    build_path4(spath, sizeof(spath), store, "snapshots", sfile, "");

    i64 existing = gs_sys_openat_ro_nofollow(AT_FDCWD, spath);
    if (existing >= 0) {
        gs_sys_close(existing);
    } else {
        if (atomic_write_file(snap_dir, spath, sa.base, sa.pos) != 0) {
            emit_err("E_SNAP_WRITE", spath, "check_disk_space_and_perms");
            return 1;
        }
    }

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"snapshot\":\"");
        gs_arena_append_bytes(&g_out, (const u8 *)snap_sha, 64);
        gs_arena_append_cstr(&g_out, "\",\"symbols\":");
        gs_arena_append_i64_dec(&g_out, g_ref_count);
        gs_arena_append_cstr(&g_out, ",\"bytes\":");
        gs_arena_append_i64_dec(&g_out, (i64)sa.pos);
        gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_SYMSTORE_SNAPSHOT=OK sha256=");
        gs_arena_append_bytes(&g_out, (const u8 *)snap_sha, 64);
        gs_arena_append_cstr(&g_out, " symbols=");
        gs_arena_append_i64_dec(&g_out, g_ref_count);
        gs_arena_append_cstr(&g_out, " bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)sa.pos);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int cmd_gc(int argc, char **argv) {
    if (argc < 1) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf gc <store> [--dry-run] [--ignore-snapshots] [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    int dry_run = 0, ignore_snaps = 0, json_mode = 0;
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--dry-run")) dry_run = 1;
        else if (str_eq(argv[i], "--ignore-snapshots")) ignore_snaps = 1;
        else if (str_eq(argv[i], "--json")) json_mode = 1;
        else { emit_err("E_BAD_FLAG", argv[i], "use_--dry-run_--ignore-snapshots_--json"); return 2; }
    }

    if (ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }

    g_live_sha_count = 0;
    if (collect_refs(store) != 0) {
        emit_err("E_REFS_SCAN", store, "check_store_limits_or_perms");
        return 1;
    }
    for (u32 i = 0; i < g_ref_count; i++) {
        if (live_sha_add(g_refs[i].sha) < 0) {
            emit_err("E_GC_LIMIT", store, "too_many_live_hashes");
            return 1;
        }
    }

    u32 snap_count = 0;
    if (!ignore_snaps) {
        if (pin_all_snapshots(store, &snap_count) != 0) {
            emit_err("E_SNAP_PIN", store, "corrupt_snapshot_or_limit");
            return 1;
        }
    }

    char obj_root[MAX_PATH];
    build_path4(obj_root, sizeof(obj_root), store, "objects", "", "");
    i64 rfd = gs_sys_openat(AT_FDCWD, obj_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd < 0) { emit_err("E_OBJ_DIR", obj_root, "init_store_first"); return 1; }

    u64 scanned = 0, live_found = 0, deleted = 0, freed_bytes = 0;

    for (;;) {
        i64 n = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
        if (n <= 0) break;
        i64 pos = 0;
        while (pos < n) {
            Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
            pos += de->d_reclen;
            if (de->d_name[0] == '.') continue;
            if (gs_cstr_len(de->d_name) != 2) continue;

            char sdir[MAX_PATH];
            build_path4(sdir, sizeof(sdir), obj_root, de->d_name, "", "");
            i64 sfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (sfd < 0) continue;

            int shard_dirty = 0;
            for (;;) {
                i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                if (n2 <= 0) break;
                i64 p2 = 0;
                while (p2 < n2) {
                    Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                    p2 += d2->d_reclen;
                    if (d2->d_name[0] == '.') continue;
                    if (!cstr_ends_with(d2->d_name, ".sym")) continue;
                    u64 nl = gs_cstr_len(d2->d_name);
                    if (nl != 68 || !is_hex64(d2->d_name, 64)) continue;

                    scanned++;
                    char osha[65];
                    gs_mem_copy((u8 *)osha, (const u8 *)d2->d_name, 64);
                    osha[64] = 0;

                    if (live_sha_contains(osha)) {
                        live_found++;
                    } else {
                        char opath[MAX_PATH];
                        build_path4(opath, sizeof(opath), sdir, d2->d_name, "", "");
                        i64 ofd = gs_sys_openat_ro_nofollow(AT_FDCWD, opath);
                        u64 sz = 0;
                        if (ofd >= 0) {
                            if (gs_sys_fstat(ofd, g_stat) == 0) sz = rd_u64(g_stat + STAT_SIZE_OFF);
                            gs_sys_close(ofd);
                        }
                        if (!dry_run) {
                            if (gs_sys_unlink(opath) == 0) {
                                deleted++;
                                freed_bytes += sz;
                                shard_dirty = 1;
                            }
                        } else {
                            deleted++;
                            freed_bytes += sz;
                        }
                    }
                }
            }
            gs_sys_close(sfd);
            if (shard_dirty) fsync_dir(sdir);
        }
    }
    gs_sys_close(rfd);

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"live\":");
        gs_arena_append_i64_dec(&g_out, (i64)live_found);
        gs_arena_append_cstr(&g_out, ",\"pinned\":");
        gs_arena_append_i64_dec(&g_out, (i64)g_live_sha_count);
        gs_arena_append_cstr(&g_out, ",\"snapshots\":");
        gs_arena_append_i64_dec(&g_out, (i64)snap_count);
        gs_arena_append_cstr(&g_out, ",\"scanned\":");
        gs_arena_append_i64_dec(&g_out, (i64)scanned);
        gs_arena_append_cstr(&g_out, ",\"deleted\":");
        gs_arena_append_i64_dec(&g_out, (i64)deleted);
        gs_arena_append_cstr(&g_out, ",\"freed_bytes\":");
        gs_arena_append_i64_dec(&g_out, (i64)freed_bytes);
        gs_arena_append_cstr(&g_out, ",\"dry_run\":");
        gs_arena_append_cstr(&g_out, dry_run ? "true" : "false");
        gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_SYMSTORE_GC=OK live=");
        gs_arena_append_i64_dec(&g_out, (i64)live_found);
        gs_arena_append_cstr(&g_out, " pinned=");
        gs_arena_append_i64_dec(&g_out, (i64)g_live_sha_count);
        gs_arena_append_cstr(&g_out, " snapshots=");
        gs_arena_append_i64_dec(&g_out, (i64)snap_count);
        gs_arena_append_cstr(&g_out, " scanned=");
        gs_arena_append_i64_dec(&g_out, (i64)scanned);
        gs_arena_append_cstr(&g_out, " deleted=");
        gs_arena_append_i64_dec(&g_out, (i64)deleted);
        gs_arena_append_cstr(&g_out, " freed_bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)freed_bytes);
        gs_arena_append_cstr(&g_out, " dry_run=");
        gs_arena_append_i64_dec(&g_out, dry_run);
        gs_arena_append_cstr(&g_out, " zero_libc=1\n");
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

/* ---------------- Zero-Libc Delta-Sync Replication Bundles ---------------- */

#define MAX_BUNDLE_BYTES (4U * 1024U * 1024U)
static u8 g_bundle_buf[MAX_BUNDLE_BYTES];

static void wr_u32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xff);
    p[1] = (u8)((v >> 8) & 0xff);
    p[2] = (u8)((v >> 16) & 0xff);
    p[3] = (u8)((v >> 24) & 0xff);
}

static u32 rd_u32_le(const u8 *p) {
    return ((u32)p[0]) | (((u32)p[1]) << 8) | (((u32)p[2]) << 16) | (((u32)p[3]) << 24);
}

static int bundle_append_rec(Arena *ba, u8 type, const char *id, u32 id_len,
                             const u8 *data, u32 data_len) {
    if (ba->pos + 12 + id_len + data_len + 32 > ba->cap) return -1;
    u8 hdr[12];
    hdr[0] = type; hdr[1] = 0; hdr[2] = 0; hdr[3] = 0;
    wr_u32_le(hdr + 4, id_len);
    wr_u32_le(hdr + 8, data_len);
    u8 dig[32];
    gs_sha256(data, data_len, dig);
    if (gs_arena_append_bytes(ba, hdr, 12) < 0) return -1;
    if (gs_arena_append_bytes(ba, (const u8 *)id, id_len) < 0) return -1;
    if (data_len > 0 && gs_arena_append_bytes(ba, data, data_len) < 0) return -1;
    if (gs_arena_append_bytes(ba, dig, 32) < 0) return -1;
    return 0;
}

static int load_have_file(const char *path) {
    g_live_sha_count = 0;
    if (!path || !path[0]) return 0;
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return -1;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return -1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz >= MAX_SNAP_BUF) { gs_sys_close(fd); return -1; }
    if (sz > 0 && gs_sys_read_all(fd, g_snap_buf, sz) < 0) { gs_sys_close(fd); return -1; }
    gs_sys_close(fd);

    u64 p = 0;
    while (p < sz) {
        u64 ls = p;
        while (p < sz && g_snap_buf[p] != '\n' && g_snap_buf[p] != '\r') p++;
        u64 le = p;
        while (p < sz && (g_snap_buf[p] == '\n' || g_snap_buf[p] == '\r')) p++;
        if (le - ls == 64 && is_hex64((const char *)(g_snap_buf + ls), 64)) {
            char sha[65];
            gs_mem_copy((u8 *)sha, g_snap_buf + ls, 64);
            sha[64] = 0;
            if (live_sha_add(sha) < 0) return -2;
        }
    }
    return 0;
}

static int read_small_file(const char *path, u8 *dst, u64 cap, u64 *out_len) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return -1;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return -1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > cap) { gs_sys_close(fd); return -2; }
    if (sz > 0 && gs_sys_read_all(fd, dst, sz) < 0) { gs_sys_close(fd); return -1; }
    gs_sys_close(fd);
    if (out_len) *out_len = sz;
    return 0;
}

static int write_bundle_atomic(const char *final_path, const u8 *data, u64 len) {
    char tmp[MAX_PATH];
    Arena pa;
    gs_arena_init(&pa, (u8 *)tmp, sizeof(tmp) - 1);
    gs_arena_append_cstr(&pa, final_path);
    gs_arena_append_cstr(&pa, ".tmp.");
    gs_arena_append_i64_dec(&pa, sys_getpid());
    tmp[pa.pos] = 0;

    gs_sys_unlink(tmp);
    i64 fd = gs_sys_openat(AT_FDCWD, tmp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -1;
    if (gs_sys_write_all(fd, data, len) < 0) {
        gs_sys_close(fd);
        gs_sys_unlink(tmp);
        return -1;
    }
    gs_sys_fsync(fd);
    gs_sys_close(fd);
    if (gs_sys_rename(tmp, final_path) < 0) {
        gs_sys_unlink(tmp);
        return -1;
    }
    return 0;
}

/* List all 64-hex object SHA-256 IDs in <store>/objects/ (for remote delta planning). */
static int cmd_objects(int argc, char **argv) {
    if (argc < 1) {
        static const char u[] = "Usage: gs_symstore_cas.elf objects <store_dir>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    if (ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }
    char obj_root[MAX_PATH];
    build_path4(obj_root, sizeof(obj_root), store, "objects", "", "");
    i64 rfd = gs_sys_openat(AT_FDCWD, obj_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd < 0) return 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    for (;;) {
        i64 n = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
        if (n <= 0) break;
        i64 pos = 0;
        while (pos < n) {
            Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
            pos += de->d_reclen;
            if (de->d_name[0] == '.' || gs_cstr_len(de->d_name) != 2) continue;
            char sdir[MAX_PATH];
            build_path4(sdir, sizeof(sdir), obj_root, de->d_name, "", "");
            i64 sfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (sfd < 0) continue;
            for (;;) {
                i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                if (n2 <= 0) break;
                i64 p2 = 0;
                while (p2 < n2) {
                    Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                    p2 += d2->d_reclen;
                    if (d2->d_name[0] == '.' || !cstr_ends_with(d2->d_name, ".sym")) continue;
                    if (gs_cstr_len(d2->d_name) == 68 && is_hex64(d2->d_name, 64)) {
                        if (g_out.pos + 65 > g_out.cap) {
                            gs_sys_write_all(1, g_out.base, g_out.pos);
                            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
                        }
                        gs_arena_append_bytes(&g_out, (const u8 *)d2->d_name, 64);
                        gs_arena_append_u8(&g_out, '\n');
                    }
                }
            }
            gs_sys_close(sfd);
        }
    }
    gs_sys_close(rfd);
    if (g_out.pos > 0) gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int cmd_export(int argc, char **argv) {
    if (argc < 2) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    const char *bundle_path = argv[1];
    const char *have_path = 0;
    const char *snap_only = 0;
    int json_mode = 0;
    for (int i = 2; i < argc; i++) {
        if (str_eq(argv[i], "--have-file") && i + 1 < argc) have_path = argv[++i];
        else if (str_eq(argv[i], "--snapshot") && i + 1 < argc) snap_only = argv[++i];
        else if (str_eq(argv[i], "--json")) json_mode = 1;
        else { emit_err("E_BAD_FLAG", argv[i], "use_--have-file_--snapshot_--json"); return 2; }
    }

    if (ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }
    if (have_path && load_have_file(have_path) < 0) {
        emit_err("E_HAVE_FILE", have_path, "check_have_file_path");
        return 1;
    }
    if (!have_path) g_live_sha_count = 0;

    Arena ba;
    gs_arena_init(&ba, g_bundle_buf, MAX_BUNDLE_BYTES - 32);
    /* Reserve 16-byte header: "GSSR0001" + record_count(u32) + flags(u32) */
    gs_arena_append_bytes(&ba, (const u8 *)"GSSR0001", 8);
    u8 z8[8] = {0,0,0,0,0,0,0,0};
    gs_arena_append_bytes(&ba, z8, 8);

    u32 rec_count = 0, obj_count = 0, obj_skipped = 0, ref_count = 0, snap_count = 0;

    /* 1. Export missing .sym objects */
    char obj_root[MAX_PATH];
    build_path4(obj_root, sizeof(obj_root), store, "objects", "", "");
    i64 rfd = gs_sys_openat(AT_FDCWD, obj_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd >= 0) {
        for (;;) {
            i64 n = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
            if (n <= 0) break;
            i64 pos = 0;
            while (pos < n) {
                Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
                pos += de->d_reclen;
                if (de->d_name[0] == '.' || gs_cstr_len(de->d_name) != 2) continue;
                char sdir[MAX_PATH];
                build_path4(sdir, sizeof(sdir), obj_root, de->d_name, "", "");
                i64 sfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
                if (sfd < 0) continue;
                for (;;) {
                    i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                    if (n2 <= 0) break;
                    i64 p2 = 0;
                    while (p2 < n2) {
                        Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                        p2 += d2->d_reclen;
                        if (d2->d_name[0] == '.' || !cstr_ends_with(d2->d_name, ".sym")) continue;
                        if (gs_cstr_len(d2->d_name) != 68 || !is_hex64(d2->d_name, 64)) continue;
                        char sha[65];
                        gs_mem_copy((u8 *)sha, (const u8 *)d2->d_name, 64);
                        sha[64] = 0;
                        if (live_sha_contains(sha)) {
                            obj_skipped++;
                            continue;
                        }
                        char opath[MAX_PATH];
                        build_path4(opath, sizeof(opath), sdir, d2->d_name, "", "");
                        u64 bsz = 0;
                        if (read_small_file(opath, g_body, MAX_BODY_BYTES, &bsz) != 0) {
                            gs_sys_close(sfd); gs_sys_close(rfd);
                            emit_err("E_OBJ_READ", opath, "check_store_integrity");
                            return 1;
                        }
                        if (bundle_append_rec(&ba, 'O', sha, 64, g_body, (u32)bsz) != 0) {
                            gs_sys_close(sfd); gs_sys_close(rfd);
                            emit_err("E_BUNDLE_FULL", bundle_path, "increase_max_bundle_bytes");
                            return 1;
                        }
                        obj_count++;
                        rec_count++;
                    }
                }
                gs_sys_close(sfd);
            }
        }
        gs_sys_close(rfd);
    }

    /* 2. Export all .ref records */
    char ref_root[MAX_PATH];
    build_path4(ref_root, sizeof(ref_root), store, "refs", "", "");
    rfd = gs_sys_openat(AT_FDCWD, ref_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (rfd >= 0) {
        for (;;) {
            i64 n = gs_sys_getdents64(rfd, g_dir_buf, sizeof(g_dir_buf));
            if (n <= 0) break;
            i64 pos = 0;
            while (pos < n) {
                Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
                pos += de->d_reclen;
                if (de->d_name[0] == '.' || gs_cstr_len(de->d_name) != 2) continue;
                char sdir[MAX_PATH];
                build_path4(sdir, sizeof(sdir), ref_root, de->d_name, "", "");
                i64 sfd = gs_sys_openat(AT_FDCWD, sdir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
                if (sfd < 0) continue;
                for (;;) {
                    i64 n2 = gs_sys_getdents64(sfd, g_dir_buf2, sizeof(g_dir_buf2));
                    if (n2 <= 0) break;
                    i64 p2 = 0;
                    while (p2 < n2) {
                        Dirent64 *d2 = (Dirent64 *)(g_dir_buf2 + p2);
                        p2 += d2->d_reclen;
                        if (d2->d_name[0] == '.' || !cstr_ends_with(d2->d_name, ".ref")) continue;
                        if (gs_cstr_len(d2->d_name) != 68 || !is_hex64(d2->d_name, 64)) continue;
                        char nsha[65];
                        gs_mem_copy((u8 *)nsha, (const u8 *)d2->d_name, 64);
                        nsha[64] = 0;
                        char rpath[MAX_PATH];
                        build_path4(rpath, sizeof(rpath), sdir, d2->d_name, "", "");
                        u64 rsz = 0;
                        if (read_small_file(rpath, g_ref_buf, sizeof(g_ref_buf), &rsz) != 0) {
                            gs_sys_close(sfd); gs_sys_close(rfd);
                            emit_err("E_REF_READ", rpath, "check_store_integrity");
                            return 1;
                        }
                        if (bundle_append_rec(&ba, 'R', nsha, 64, g_ref_buf, (u32)rsz) != 0) {
                            gs_sys_close(sfd); gs_sys_close(rfd);
                            emit_err("E_BUNDLE_FULL", bundle_path, "increase_max_bundle_bytes");
                            return 1;
                        }
                        ref_count++;
                        rec_count++;
                    }
                }
                gs_sys_close(sfd);
            }
        }
        gs_sys_close(rfd);
    }

    /* 3. Export snapshots (all or --snapshot <sha>) */
    char snap_root[MAX_PATH];
    build_path4(snap_root, sizeof(snap_root), store, "snapshots", "", "");
    if (snap_only) {
        if (!is_hex64(snap_only, gs_cstr_len(snap_only))) {
            emit_err("E_BAD_SNAP_ID", snap_only, "provide_64_hex_sha256");
            return 2;
        }
        char sf[100], sp[MAX_PATH];
        Arena sfa;
        gs_arena_init(&sfa, (u8 *)sf, sizeof(sf) - 1);
        gs_arena_append_bytes(&sfa, (const u8 *)snap_only, 64);
        gs_arena_append_cstr(&sfa, ".snap");
        sf[sfa.pos] = 0;
        build_path4(sp, sizeof(sp), snap_root, sf, "", "");
        u64 ssz = 0;
        if (read_small_file(sp, g_snap_buf, MAX_SNAP_BUF, &ssz) != 0) {
            emit_err("E_SNAP_MISSING", snap_only, "check_snapshot_id");
            return 1;
        }
        if (bundle_append_rec(&ba, 'S', snap_only, 64, g_snap_buf, (u32)ssz) != 0) {
            emit_err("E_BUNDLE_FULL", bundle_path, "increase_max_bundle_bytes");
            return 1;
        }
        snap_count++;
        rec_count++;
    } else {
        i64 dfd = gs_sys_openat(AT_FDCWD, snap_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (dfd >= 0) {
            for (;;) {
                i64 n = gs_sys_getdents64(dfd, g_dir_buf, sizeof(g_dir_buf));
                if (n <= 0) break;
                i64 pos = 0;
                while (pos < n) {
                    Dirent64 *de = (Dirent64 *)(g_dir_buf + pos);
                    pos += de->d_reclen;
                    if (de->d_name[0] == '.' || !cstr_ends_with(de->d_name, ".snap")) continue;
                    if (gs_cstr_len(de->d_name) != 69 || !is_hex64(de->d_name, 64)) continue;
                    char ssha[65];
                    gs_mem_copy((u8 *)ssha, (const u8 *)de->d_name, 64);
                    ssha[64] = 0;
                    char sp[MAX_PATH];
                    build_path4(sp, sizeof(sp), snap_root, de->d_name, "", "");
                    u64 ssz = 0;
                    if (read_small_file(sp, g_snap_buf, MAX_SNAP_BUF, &ssz) != 0) {
                        gs_sys_close(dfd);
                        emit_err("E_SNAP_READ", sp, "check_store_integrity");
                        return 1;
                    }
                    if (bundle_append_rec(&ba, 'S', ssha, 64, g_snap_buf, (u32)ssz) != 0) {
                        gs_sys_close(dfd);
                        emit_err("E_BUNDLE_FULL", bundle_path, "increase_max_bundle_bytes");
                        return 1;
                    }
                    snap_count++;
                    rec_count++;
                }
            }
            gs_sys_close(dfd);
        }
    }

    wr_u32_le(g_bundle_buf + 8, rec_count);
    u8 trailer[32];
    gs_sha256(g_bundle_buf, ba.pos, trailer);
    gs_mem_copy(g_bundle_buf + ba.pos, trailer, 32);
    u64 total_len = ba.pos + 32;

    char bhex[65];
    gs_hex_encode(trailer, 32, (u8 *)bhex);
    bhex[64] = 0;

    if (write_bundle_atomic(bundle_path, g_bundle_buf, total_len) != 0) {
        emit_err("E_BUNDLE_WRITE", bundle_path, "check_disk_space_and_perms");
        return 1;
    }

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"objects\":");
        gs_arena_append_i64_dec(&g_out, obj_count);
        gs_arena_append_cstr(&g_out, ",\"skipped\":");
        gs_arena_append_i64_dec(&g_out, obj_skipped);
        gs_arena_append_cstr(&g_out, ",\"refs\":");
        gs_arena_append_i64_dec(&g_out, ref_count);
        gs_arena_append_cstr(&g_out, ",\"snapshots\":");
        gs_arena_append_i64_dec(&g_out, snap_count);
        gs_arena_append_cstr(&g_out, ",\"bytes\":");
        gs_arena_append_i64_dec(&g_out, (i64)total_len);
        gs_arena_append_cstr(&g_out, ",\"bundle_sha256\":\"");
        gs_arena_append_bytes(&g_out, (const u8 *)bhex, 64);
        gs_arena_append_cstr(&g_out, "\",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_SYMSTORE_EXPORT=OK objects=");
        gs_arena_append_i64_dec(&g_out, obj_count);
        gs_arena_append_cstr(&g_out, " skipped=");
        gs_arena_append_i64_dec(&g_out, obj_skipped);
        gs_arena_append_cstr(&g_out, " refs=");
        gs_arena_append_i64_dec(&g_out, ref_count);
        gs_arena_append_cstr(&g_out, " snapshots=");
        gs_arena_append_i64_dec(&g_out, snap_count);
        gs_arena_append_cstr(&g_out, " bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)total_len);
        gs_arena_append_cstr(&g_out, " sha256=");
        gs_arena_append_bytes(&g_out, (const u8 *)bhex, 64);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int cmd_import(int argc, char **argv) {
    if (argc < 2) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf import <store_dir> <bundle_file> [--dry-run] [--json]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        return 2;
    }
    const char *store = argv[0];
    const char *bundle_path = argv[1];
    int dry_run = 0, json_mode = 0;
    for (int i = 2; i < argc; i++) {
        if (str_eq(argv[i], "--dry-run")) dry_run = 1;
        else if (str_eq(argv[i], "--json")) json_mode = 1;
        else { emit_err("E_BAD_FLAG", argv[i], "use_--dry-run_--json"); return 2; }
    }

    u64 total_len = 0;
    if (read_small_file(bundle_path, g_bundle_buf, MAX_BUNDLE_BYTES, &total_len) != 0) {
        emit_err("E_BUNDLE_READ", bundle_path, "check_bundle_path_and_size");
        return 1;
    }
    if (total_len < 48 || !gs_mem_eq(g_bundle_buf, (const u8 *)"GSSR0001", 8)) {
        emit_err("E_BUNDLE_CORRUPT", bundle_path, "bad_magic_or_truncated");
        return 3;
    }
    u64 payload_len = total_len - 32;
    u8 calc[32];
    gs_sha256(g_bundle_buf, payload_len, calc);
    if (!gs_mem_eq(calc, g_bundle_buf + payload_len, 32)) {
        emit_err("E_BUNDLE_CORRUPT", bundle_path, "bundle_sha256_mismatch");
        return 3;
    }

    u32 rec_count = rd_u32_le(g_bundle_buf + 8);
    /* Pass 1: validate every record before mutating the store */
    u64 p = 16;
    for (u32 i = 0; i < rec_count; i++) {
        if (p + 12 > payload_len) { emit_err("E_BUNDLE_CORRUPT", bundle_path, "truncated_record_hdr"); return 3; }
        u8 rtype = g_bundle_buf[p];
        u32 id_len = rd_u32_le(g_bundle_buf + p + 4);
        u32 data_len = rd_u32_le(g_bundle_buf + p + 8);
        p += 12;
        if (id_len != 64 || p + id_len + data_len + 32 > payload_len) {
            emit_err("E_BUNDLE_CORRUPT", bundle_path, "invalid_record_bounds");
            return 3;
        }
        const char *id = (const char *)(g_bundle_buf + p);
        if (!is_hex64(id, 64)) { emit_err("E_BUNDLE_CORRUPT", bundle_path, "non_hex_record_id"); return 3; }
        const u8 *data = g_bundle_buf + p + id_len;
        const u8 *rec_dig = data + data_len;
        u8 dcalc[32];
        gs_sha256(data, data_len, dcalc);
        if (!gs_mem_eq(dcalc, rec_dig, 32)) {
            emit_err("E_BUNDLE_CORRUPT", bundle_path, "record_sha256_mismatch");
            return 3;
        }
        if (rtype == 'O' || rtype == 'S') {
            char dhex[65];
            gs_hex_encode(dcalc, 32, (u8 *)dhex);
            dhex[64] = 0;
            if (!gs_mem_eq((const u8 *)dhex, (const u8 *)id, 64)) {
                emit_err("E_BUNDLE_CORRUPT", bundle_path, "content_id_mismatch");
                return 3;
            }
        } else if (rtype != 'R') {
            emit_err("E_BUNDLE_CORRUPT", bundle_path, "unknown_record_type");
            return 3;
        }
        p += id_len + data_len + 32;
    }
    if (p != payload_len) {
        emit_err("E_BUNDLE_CORRUPT", bundle_path, "trailing_garbage");
        return 3;
    }

    if (!dry_run && ensure_store_dirs(store) != 0) {
        emit_err("E_STORE_INIT", store, "check_store_permissions");
        return 1;
    }

    /* Pass 2: apply objects & snapshots first, then atomically swap refs */
    u32 obj_new = 0, obj_dup = 0, snap_new = 0, ref_swapped = 0;
    for (int phase = 0; phase < 2; phase++) {
        p = 16;
        for (u32 i = 0; i < rec_count; i++) {
            u8 rtype = g_bundle_buf[p];
            u32 id_len = rd_u32_le(g_bundle_buf + p + 4);
            u32 data_len = rd_u32_le(g_bundle_buf + p + 8);
            p += 12;
            char id[65];
            gs_mem_copy((u8 *)id, g_bundle_buf + p, 64);
            id[64] = 0;
            const u8 *data = g_bundle_buf + p + id_len;
            p += id_len + data_len + 32;

            if (phase == 0 && rtype == 'O') {
                char shard[3] = { id[0], id[1], 0 };
                char sdir[MAX_PATH], fname[100], fpath[MAX_PATH];
                build_path4(sdir, sizeof(sdir), store, "objects", shard, "");
                Arena fa; gs_arena_init(&fa, (u8 *)fname, sizeof(fname) - 1);
                gs_arena_append_bytes(&fa, (const u8 *)id, 64);
                gs_arena_append_cstr(&fa, ".sym");
                fname[fa.pos] = 0;
                build_path4(fpath, sizeof(fpath), sdir, fname, "", "");
                if (!dry_run) {
                    if (mkdir_ok(sdir) != 0) { emit_err("E_SHARD_MKDIR", sdir, "check_perms"); return 1; }
                    i64 ex = gs_sys_openat_ro_nofollow(AT_FDCWD, fpath);
                    if (ex >= 0) { gs_sys_close(ex); obj_dup++; }
                    else {
                        if (atomic_write_file(sdir, fpath, data, data_len) != 0) {
                            emit_err("E_OBJ_WRITE", fpath, "check_disk_space_and_perms");
                            return 1;
                        }
                        obj_new++;
                    }
                } else {
                    obj_new++;
                }
            } else if (phase == 0 && rtype == 'S') {
                char sdir[MAX_PATH], fname[100], fpath[MAX_PATH];
                build_path4(sdir, sizeof(sdir), store, "snapshots", "", "");
                Arena fa; gs_arena_init(&fa, (u8 *)fname, sizeof(fname) - 1);
                gs_arena_append_bytes(&fa, (const u8 *)id, 64);
                gs_arena_append_cstr(&fa, ".snap");
                fname[fa.pos] = 0;
                build_path4(fpath, sizeof(fpath), sdir, fname, "", "");
                if (!dry_run) {
                    i64 ex = gs_sys_openat_ro_nofollow(AT_FDCWD, fpath);
                    if (ex >= 0) { gs_sys_close(ex); }
                    else {
                        if (atomic_write_file(sdir, fpath, data, data_len) != 0) {
                            emit_err("E_SNAP_WRITE", fpath, "check_disk_space_and_perms");
                            return 1;
                        }
                        snap_new++;
                    }
                } else {
                    snap_new++;
                }
            } else if (phase == 1 && rtype == 'R') {
                char shard[3] = { id[0], id[1], 0 };
                char sdir[MAX_PATH], fname[100], fpath[MAX_PATH];
                build_path4(sdir, sizeof(sdir), store, "refs", shard, "");
                Arena fa; gs_arena_init(&fa, (u8 *)fname, sizeof(fname) - 1);
                gs_arena_append_bytes(&fa, (const u8 *)id, 64);
                gs_arena_append_cstr(&fa, ".ref");
                fname[fa.pos] = 0;
                build_path4(fpath, sizeof(fpath), sdir, fname, "", "");
                if (!dry_run) {
                    if (mkdir_ok(sdir) != 0) { emit_err("E_SHARD_MKDIR", sdir, "check_perms"); return 1; }
                    if (atomic_write_file(sdir, fpath, data, data_len) != 0) {
                        emit_err("E_REF_SWAP", fpath, "check_disk_space_and_perms");
                        return 1;
                    }
                }
                ref_swapped++;
            }
        }
    }

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"objects_new\":");
        gs_arena_append_i64_dec(&g_out, obj_new);
        gs_arena_append_cstr(&g_out, ",\"objects_dup\":");
        gs_arena_append_i64_dec(&g_out, obj_dup);
        gs_arena_append_cstr(&g_out, ",\"refs_swapped\":");
        gs_arena_append_i64_dec(&g_out, ref_swapped);
        gs_arena_append_cstr(&g_out, ",\"snapshots_new\":");
        gs_arena_append_i64_dec(&g_out, snap_new);
        gs_arena_append_cstr(&g_out, ",\"dry_run\":");
        gs_arena_append_cstr(&g_out, dry_run ? "true" : "false");
        gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_SYMSTORE_IMPORT=OK objects_new=");
        gs_arena_append_i64_dec(&g_out, obj_new);
        gs_arena_append_cstr(&g_out, " objects_dup=");
        gs_arena_append_i64_dec(&g_out, obj_dup);
        gs_arena_append_cstr(&g_out, " refs_swapped=");
        gs_arena_append_i64_dec(&g_out, ref_swapped);
        gs_arena_append_cstr(&g_out, " snapshots_new=");
        gs_arena_append_i64_dec(&g_out, snap_new);
        gs_arena_append_cstr(&g_out, " dry_run=");
        gs_arena_append_i64_dec(&g_out, dry_run);
        gs_arena_append_cstr(&g_out, " zero_libc=1\n");
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

int main_cas(int argc, char **argv) {
    if (argc < 2 || str_eq(argv[1], "--help") || str_eq(argv[1], "-h") || str_eq(argv[1], "help")) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf <command> [args...]\n"
            "  init <store_dir>\n"
            "  put <store_dir> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json]\n"
            "  get <store_dir> <symbol> [--sha-only|--json]\n"
            "  index <store_dir> [--json]\n"
            "  objects <store_dir>\n"
            "  snapshot [create|list|verify] <store_dir> [snap_sha] [--json]\n"
            "  gc <store_dir> [--dry-run] [--ignore-snapshots] [--json]\n"
            "  export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json]\n"
            "  import <store_dir> <bundle_file> [--dry-run] [--json]\n"
            "  stress-1000 <store_dir> [--json]\n";
        gs_sys_write_all(1, u, sizeof(u) - 1);
        return 0;
    }
    const char *sub = argv[1];
    if (str_eq(sub, "init")) {
        if (argc < 3) return 2;
        if (ensure_store_dirs(argv[2]) != 0) { emit_err("E_STORE_INIT", argv[2], "check_perms"); return 1; }
        static const char okm[] = "GS_SYMSTORE_CAS_INIT=OK\n";
        gs_sys_write_all(1, okm, sizeof(okm) - 1);
        return 0;
    }
    if (str_eq(sub, "put")) return cmd_put(argc - 2, argv + 2);
    if (str_eq(sub, "get")) return cmd_get(argc - 2, argv + 2);
    if (str_eq(sub, "index")) {
        if (argc < 3) return 2;
        int json_mode = (argc >= 4 && str_eq(argv[3], "--json")) ? 1 : 0;
        char refs_dir[MAX_PATH];
        build_path4(refs_dir, sizeof(refs_dir), argv[2], "refs", "", "");
        count_suffix_files(refs_dir, ".ref", 1, json_mode);
        return 0;
    }
    if (str_eq(sub, "objects")) return cmd_objects(argc - 2, argv + 2);
    if (str_eq(sub, "snapshot")) return cmd_snapshot(argc - 2, argv + 2);
    if (str_eq(sub, "gc")) return cmd_gc(argc - 2, argv + 2);
    if (str_eq(sub, "export")) return cmd_export(argc - 2, argv + 2);
    if (str_eq(sub, "import")) return cmd_import(argc - 2, argv + 2);
    if (str_eq(sub, "stress-1000")) return cmd_stress_1000(argc - 2, argv + 2);
    emit_err("E_UNKNOWN_CMD", sub, "run_with_--help");
    return 2;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call main_cas\n"
    "  mov %eax, %edi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
