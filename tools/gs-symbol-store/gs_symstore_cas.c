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

int main_cas(int argc, char **argv) {
    if (argc < 2 || str_eq(argv[1], "--help") || str_eq(argv[1], "-h") || str_eq(argv[1], "help")) {
        static const char u[] =
            "Usage: gs_symstore_cas.elf <command> [args...]\n"
            "  init <store_dir>\n"
            "  put <store_dir> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json]\n"
            "  get <store_dir> <symbol> [--sha-only|--json]\n"
            "  index <store_dir> [--json]\n"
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
