/*
 * gs_doctor.c — Standalone Zero-Libc Pure-GS Project Doctor (v2)
 * Checks:
 *   1. 6 control-plane guard binaries (O_RDONLY|O_NOFOLLOW + static zero-libc ELF64)
 *   2. 3 master integration ELFs:
 *      - integration/unified-master-gate/gs_unified_master_gate.elf
 *      - integration/toolchain-fuzz-repro/gs_toolchain_fuzz_repro.elf
 *      - integration/native-runtime-dispatch/gs_nr_dispatch.elf
 *   3. S1..S5 compiler ELF byte sum
 *   4. .gs-cache residue entries (.verify., .run., .selftest.)
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_openat_ro_nofollow(i64 dirfd, const char *path);
extern i64 gs_sys_read_all(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_cstr_eq(const char *a, const char *b);
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

#define AT_FDCWD     (-100)
#define O_DIR_CLO    0xB0000 /* O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC */
#define STAT_SIZE_OF 48
#define MAX_HDR_BUF  4096

static u8 g_stat[144];
static u8 g_hdr[MAX_HDR_BUF];
static u8 g_dent[4096];
static u8 g_out_buf[4096];
static u8 g_jscratch_buf[1024];
static Arena g_out;
static Arena g_jscratch;

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u64 rd_u64(const u8 *p) { return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32); }

static int check_static_elf64_nofollow(const char *path) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) {
        u8 eb[512];
        Arena ea;
        gs_arena_init(&ea, eb, sizeof(eb));
        gs_arena_append_cstr(&ea, "ERR[doctor]: ");
        gs_arena_append_cstr(&ea, path);
        gs_arena_append_cstr(&ea, fd == -40 ? ": ELOOP (symlink)\n" : ": OPEN_FAIL\n");
        gs_sys_write_all(2, ea.base, ea.pos);
        return 0;
    }
    i64 n = gs_sys_read_all(fd, g_hdr, MAX_HDR_BUF);
    gs_sys_close(fd);
    if (n < 64) return 0;
    if (g_hdr[0] != 0x7f || g_hdr[1] != 'E' || g_hdr[2] != 'L' || g_hdr[3] != 'F') return 0;
    if (g_hdr[4] != 2 || g_hdr[5] != 1) return 0;
    u16 e_type = rd_u16(g_hdr + 16);
    u16 e_machine = rd_u16(g_hdr + 18);
    if ((e_type != 2 && e_type != 3) || e_machine != 62) return 0;
    u64 e_phoff = rd_u64(g_hdr + 32);
    u16 e_phentsize = rd_u16(g_hdr + 54);
    u16 e_phnum = rd_u16(g_hdr + 56);
    if (e_phnum == 0 || e_phentsize < 56) return 0;
    if (e_phoff + (u64)e_phnum * (u64)e_phentsize > (u64)n) return 0;
    int has_load = 0;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd_u32(g_hdr + e_phoff + (u64)i * (u64)e_phentsize);
        if (p_type == 1) has_load = 1;
        if (p_type == 2 || p_type == 3) return 0;
    }
    return has_load;
}

static const char *const GUARDS[6] = {
    "selfhost-pure-gs/bin/gs_launcher_p2.elf",
    "selfhost-pure-gs/bin/gs_elf64_guard.elf",
    "selfhost-pure-gs/bin/gs_system_gate.elf",
    "selfhost-pure-gs/bin/gs_app_policy.elf",
    "selfhost-pure-gs/bin/gs_abi_guard.elf",
    "selfhost-pure-gs/bin/gs_cas_guard.elf",
};

static const char *const MASTERS[3] = {
    "integration/unified-master-gate/gs_unified_master_gate.elf",
    "integration/toolchain-fuzz-repro/gs_toolchain_fuzz_repro.elf",
    "integration/native-runtime-dispatch/gs_nr_dispatch.elf",
};

static const char *const STACK[5] = {
    "selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf",
    "selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf",
    "selfhost-pure-gs/gen/native-record-projector-linux.elf",
    "selfhost-pure-gs/gen/native-record-emitter-linux.elf",
    "selfhost-pure-gs/gen/native-record-elf-linker-linux.elf",
};

static void emit_kv_i64(const char *k, i64 v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_i64(&g_out, (const u8 *)k, gs_cstr_len(k), v);
}

void gs_doctor_main(int argc, char **argv) {
    int json_mode = (argc >= 2 && gs_cstr_eq(argv[1], "--json")) ? 1 : 0;
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));

    i64 guard_ok = 0, guard_miss = 0;
    for (int i = 0; i < 6; i++) {
        if (check_static_elf64_nofollow(GUARDS[i])) guard_ok++;
        else guard_miss++;
    }

    i64 master_ok = 0, master_miss = 0;
    for (int i = 0; i < 3; i++) {
        if (check_static_elf64_nofollow(MASTERS[i])) master_ok++;
        else master_miss++;
    }

    i64 s1_s5_bytes = 0;
    for (int i = 0; i < 5; i++) {
        if (gs_sys_lstat(STACK[i], g_stat) == 0) {
            s1_s5_bytes += (i64)rd_u64(g_stat + STAT_SIZE_OF);
        }
    }

    i64 tmp_residue = 0;
    i64 dfd = gs_sys_openat(AT_FDCWD, ".gs-cache", O_DIR_CLO, 0);
    if (dfd >= 0) {
        for (;;) {
            i64 nread = gs_sys_getdents64(dfd, g_dent, sizeof(g_dent));
            if (nread <= 0) break;
            i64 off = 0;
            while (off < nread) {
                u16 reclen = rd_u16(g_dent + off + 16);
                const char *name = (const char *)(g_dent + off + 19);
                if (name[0] == '.') {
                    u32 tag = rd_u32((const u8 *)(name + 1));
                    if (tag == 0x69726576U || tag == 0x2e6e7572U || tag == 0x746c6573U) {
                        tmp_residue++;
                    }
                }
                if (reclen == 0) break;
                off += (i64)reclen;
            }
        }
        gs_sys_close(dfd);
    }

    int ok = (guard_miss == 0 && master_miss == 0);
    if (json_mode) {
        gs_arena_append_u8(&g_out, '{');
        emit_kv_i64("guard_ok", guard_ok, 0);
        emit_kv_i64("guard_miss", guard_miss, 1);
        emit_kv_i64("master_ok", master_ok, 1);
        emit_kv_i64("master_miss", master_miss, 1);
        emit_kv_i64("s1_s5_bytes", s1_s5_bytes, 1);
        emit_kv_i64("tmp_residue", tmp_residue, 1);
        gs_arena_append_u8(&g_out, '}');
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            gs_sys_exit_group(2);
        }
        gs_arena_append_u8(&g_out, '\n');
    } else {
        gs_arena_append_cstr(&g_out, ok ? "GS_DOCTOR_ELF=OK guard_ok=" : "GS_DOCTOR_ELF=FAIL guard_ok=");
        gs_arena_append_i64_dec(&g_out, guard_ok);
        gs_arena_append_cstr(&g_out, " guard_miss=");
        gs_arena_append_i64_dec(&g_out, guard_miss);
        gs_arena_append_cstr(&g_out, " master_ok=");
        gs_arena_append_i64_dec(&g_out, master_ok);
        gs_arena_append_cstr(&g_out, " master_miss=");
        gs_arena_append_i64_dec(&g_out, master_miss);
        gs_arena_append_cstr(&g_out, " s1_s5_bytes=");
        gs_arena_append_i64_dec(&g_out, s1_s5_bytes);
        gs_arena_append_cstr(&g_out, " tmp_residue=");
        gs_arena_append_i64_dec(&g_out, tmp_residue);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(ok ? 0 : 1);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_doctor_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
