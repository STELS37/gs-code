/*
 * om_policy_gate.c — Standalone Zero-Libc Office Managers OS Policy & Gate Engine
 *
 * Linked directly with /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes (exact parity with manager-host-policy.gs & downward-gate.gs):
 *   om_policy_gate.elf --host-ok <m_ok> <h_ok> <r_ok>
 *   om_policy_gate.elf --host-reasons <m_ok> <h_ok> <r_ok>
 *   om_policy_gate.elf --host-path-auth <m_ok> <h_ok> <r_ok> <path_ok>
 *   om_policy_gate.elf --drop-bp <current_basis> <proposed_basis>
 *   om_policy_gate.elf --downward-auth <decl> <ceil> <side_ok> <registered> <prof_ceil>
 *   om_policy_gate.elf --check-elf64 <file>
 *   om_policy_gate.elf --sha256 <file>
 *   om_policy_gate.elf --verify-all [--json]
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;
typedef int                i32;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern i64 gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_CLOEXEC      0x80000
#define O_NOFOLLOW     0x20000
#define MAX_FILE_BYTES (4U * 1024U * 1024U)
#define STAT_SIZE_OFF  48

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_stat[144];
static u8 g_out_buf[8192];
static Arena g_out;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
        if (!s[1]) return 0;
    }
    u64 acc = 0;
    for (; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        u64 digit = (u64)(c - '0');
        if (acc > (0x7fffffffffffffffULL - digit) / 10ULL) return 0;
        acc = acc * 10ULL + digit;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static void flush_stdout(i64 exit_code) __attribute__((noreturn));
static void flush_stdout(i64 exit_code) {
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(exit_code);
}

static void json_kv_str(const char *k, const char *v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_str(&g_out, (const u8 *)k, gs_cstr_len(k), (const u8 *)v, gs_cstr_len(v));
}

static void json_kv_i64(const char *k, i64 v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_i64(&g_out, (const u8 *)k, gs_cstr_len(k), v);
}

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

static int verify_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1) return 0; /* ELFCLASS64, ELFDATA2LSB */
    u16 e_type = rd_u16(buf + 16);
    u16 e_machine = rd_u16(buf + 18);
    if (e_type != 2 || e_machine != 62) return 0; /* ET_EXEC, EM_X86_64 */
    u64 e_phoff = rd_u64(buf + 32);
    u16 e_phentsize = rd_u16(buf + 54);
    u16 e_phnum = rd_u16(buf + 56);
    if (e_phentsize < 56 || e_phnum == 0) return 0;
    if (e_phoff + (u64)e_phentsize * (u64)e_phnum > len) return 0;
    int load_cnt = 0;
    for (u16 i = 0; i < e_phnum; i++) {
        const u8 *ph = buf + e_phoff + (u64)i * (u64)e_phentsize;
        u32 p_type = rd_u32(ph);
        if (p_type == 3 || p_type == 2) return 0; /* PT_INTERP / PT_DYNAMIC forbidden */
        if (p_type == 1) load_cnt++;
    }
    return load_cnt > 0 ? 1 : 0;
}

static int read_file_and_hash(const char *path, u64 *out_sz, char hex[65]) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) < 0 || (rd_u32(g_stat + 24) & 0170000U) != 0100000U) {
        gs_sys_close(fd);
        return -1;
    }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) {
        gs_sys_close(fd);
        return -1;
    }
    u64 pos = 0;
    while (pos < sz) {
        i64 n = gs_sys_read(fd, g_file_buf + pos, sz - pos);
        if (n <= 0) {
            gs_sys_close(fd);
            return -1;
        }
        pos += (u64)n;
    }
    gs_sys_close(fd);
    u8 dig[32];
    gs_sha256(g_file_buf, sz, dig);
    gs_hex_encode(dig, 32, (u8 *)hex);
    hex[64] = 0;
    *out_sz = sz;
    return 0;
}

/* --- Manager Host Policy (exact parity with manager-host-policy.gs) --- */
static i64 is_bool(i64 x) { return (x == 0 || x == 1) ? 1 : 0; }

static i64 host_placement_ok(i64 m_ok, i64 h_ok, i64 r_ok) {
    if (!is_bool(m_ok) || !is_bool(h_ok) || !is_bool(r_ok)) return -1;
    return (m_ok == 1 && h_ok == 1 && r_ok == 1) ? 1 : 0;
}

static i64 host_placement_reasons(i64 m_ok, i64 h_ok, i64 r_ok) {
    if (!is_bool(m_ok) || !is_bool(h_ok) || !is_bool(r_ok)) return -1;
    i64 mask = 0;
    if (m_ok == 0) mask |= 1;
    if (h_ok == 0) mask |= 2;
    if (r_ok == 0) mask |= 4;
    return mask;
}

static i64 host_path_authorized(i64 m_ok, i64 h_ok, i64 r_ok, i64 path_ok) {
    if (!is_bool(m_ok) || !is_bool(h_ok) || !is_bool(r_ok) || !is_bool(path_ok)) return -1;
    if (path_ok == 0) return 0;
    return (m_ok == 1 && h_ok == 1 && r_ok == 1) ? 1 : 0;
}

/* --- Downward Gate (exact parity with downward-gate.gs) --- */
static i64 dg_drop_bp(i64 cur, i64 prop) {
    if (cur <= 0 || prop <= 0) return -1;
    if (prop >= cur) return 0;
    return ((cur - prop) * 10000) / cur;
}

/* Return codes: 0..3 = effective rank, 10=unregistered, 11=side_not_allowed, 12=self_escalation, -1=invalid */
static i64 dg_resolve_authority_code(i64 decl, i64 ceil_rank, i64 side_ok, i64 reg, i64 prof_ceil) {
    if (decl < 0 || decl > 3) return -1;
    if (ceil_rank < 0 || ceil_rank > 3) return -1;
    if (!is_bool(side_ok) || !is_bool(reg)) return -1;
    if (prof_ceil < -1 || prof_ceil > 3) return -1;
    if (reg == 0) return 10;
    if (side_ok == 0) return 11;
    i64 cap = ceil_rank;
    if (prof_ceil >= 0 && prof_ceil < cap) cap = prof_ceil;
    if (decl > cap) return 12;
    return decl;
}

static void cmd_verify_all(int json_mode) {
    i64 passed = 0;
    i64 failed = 0;

    /* 1. Exhaustive 8-state truth table for manager-host-policy */
    for (i64 m = 0; m <= 1; m++) {
        for (i64 h = 0; h <= 1; h++) {
            for (i64 r = 0; r <= 1; r++) {
                i64 exp_ok = (m & h & r);
                i64 exp_mask = (m ? 0 : 1) | (h ? 0 : 2) | (r ? 0 : 4);
                if (host_placement_ok(m, h, r) == exp_ok) passed++; else failed++;
                if (host_placement_reasons(m, h, r) == exp_mask) passed++; else failed++;
                if (host_path_authorized(m, h, r, 0) == 0) passed++; else failed++;
                if (host_path_authorized(m, h, r, 1) == exp_ok) passed++; else failed++;
            }
        }
    }

    /* 2. Negative fail-closed checks for host policy */
    if (host_placement_ok(2, 1, 1) == -1) passed++; else failed++;
    if (host_placement_ok(1, -1, 1) == -1) passed++; else failed++;
    if (host_placement_reasons(-1, 1, 1) == -1) passed++; else failed++;
    if (host_placement_reasons(1, 2, 1) == -1) passed++; else failed++;
    if (host_path_authorized(1, 1, 1, 2) == -1) passed++; else failed++;
    if (host_path_authorized(1, 1, 1, -1) == -1) passed++; else failed++;

    /* 3. Downward-gate drop_bp & negative fail-closed checks */
    if (dg_drop_bp(10000, 9500) == 500) passed++; else failed++;
    if (dg_drop_bp(10000, 10000) == 0) passed++; else failed++;
    if (dg_drop_bp(10000, 12000) == 0) passed++; else failed++;
    if (dg_drop_bp(100, 99) == 100) passed++; else failed++;
    if (dg_drop_bp(0, 100) == -1) passed++; else failed++;
    if (dg_drop_bp(100, 0) == -1) passed++; else failed++;
    if (dg_drop_bp(-5, 10) == -1) passed++; else failed++;

    /* 4. Downward-gate authority resolution & negative fail-closed checks */
    if (dg_resolve_authority_code(2, 3, 1, 1, -1) == 2) passed++; else failed++;
    if (dg_resolve_authority_code(3, 2, 1, 1, -1) == 12) passed++; else failed++;
    if (dg_resolve_authority_code(2, 3, 1, 1, 1) == 12) passed++; else failed++;
    if (dg_resolve_authority_code(1, 3, 0, 1, -1) == 11) passed++; else failed++;
    if (dg_resolve_authority_code(1, 3, 1, 0, -1) == 10) passed++; else failed++;
    if (dg_resolve_authority_code(4, 3, 1, 1, -1) == -1) passed++; else failed++;
    if (dg_resolve_authority_code(1, 3, 2, 1, -1) == -1) passed++; else failed++;

    int ok = (failed == 0);
    if (json_mode) {
        gs_arena_append_u8(&g_out, '{');
        json_kv_str("module", "om_policy_gate", 0);
        json_kv_str("status", ok ? "PASS" : "FAIL", 1);
        json_kv_i64("passed", passed, 1);
        json_kv_i64("failed", failed, 1);
        gs_arena_append_u8(&g_out, '}');
        flush_stdout(ok ? 0 : 1);
    } else {
        gs_arena_append_cstr(&g_out, ok ? "OM_POLICY_GATE=PASS passed=" : "OM_POLICY_GATE=FAIL passed=");
        gs_arena_append_i64_dec(&g_out, passed);
        gs_arena_append_cstr(&g_out, " failed=");
        gs_arena_append_i64_dec(&g_out, failed);
        flush_stdout(ok ? 0 : 1);
    }
}

void om_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    int json_mode = 0;
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) json_mode = 1;
    }

    if (argc < 2 || str_eq(argv[1], "--verify-all") || str_eq(argv[1], "--json")) {
        cmd_verify_all(json_mode);
    } else if (str_eq(argv[1], "--host-ok") && argc == 5) {
        i64 m, h, r;
        if (!parse_i64(argv[2], &m) || !parse_i64(argv[3], &h) || !parse_i64(argv[4], &r)) {
            gs_arena_append_cstr(&g_out, "-1");
            flush_stdout(1);
        }
        i64 rc = host_placement_ok(m, h, r);
        gs_arena_append_i64_dec(&g_out, rc);
        flush_stdout(rc < 0 ? 1 : 0);
    } else if (str_eq(argv[1], "--host-reasons") && argc == 5) {
        i64 m, h, r;
        if (!parse_i64(argv[2], &m) || !parse_i64(argv[3], &h) || !parse_i64(argv[4], &r)) {
            gs_arena_append_cstr(&g_out, "-1");
            flush_stdout(1);
        }
        i64 rc = host_placement_reasons(m, h, r);
        gs_arena_append_i64_dec(&g_out, rc);
        flush_stdout(rc < 0 ? 1 : 0);
    } else if (str_eq(argv[1], "--host-path-auth") && argc == 6) {
        i64 m, h, r, p;
        if (!parse_i64(argv[2], &m) || !parse_i64(argv[3], &h) ||
            !parse_i64(argv[4], &r) || !parse_i64(argv[5], &p)) {
            gs_arena_append_cstr(&g_out, "-1");
            flush_stdout(1);
        }
        i64 rc = host_path_authorized(m, h, r, p);
        gs_arena_append_i64_dec(&g_out, rc);
        flush_stdout(rc < 0 ? 1 : 0);
    } else if (str_eq(argv[1], "--drop-bp") && argc == 4) {
        i64 cur, prop;
        if (!parse_i64(argv[2], &cur) || !parse_i64(argv[3], &prop)) {
            gs_arena_append_cstr(&g_out, "-1");
            flush_stdout(1);
        }
        i64 rc = dg_drop_bp(cur, prop);
        gs_arena_append_i64_dec(&g_out, rc);
        flush_stdout(rc < 0 ? 1 : 0);
    } else if (str_eq(argv[1], "--downward-auth") && argc == 7) {
        i64 decl, ceil_r, side_ok, reg, prof;
        if (!parse_i64(argv[2], &decl) || !parse_i64(argv[3], &ceil_r) ||
            !parse_i64(argv[4], &side_ok) || !parse_i64(argv[5], &reg) ||
            !parse_i64(argv[6], &prof)) {
            gs_arena_append_cstr(&g_out, "-1");
            flush_stdout(1);
        }
        i64 rc = dg_resolve_authority_code(decl, ceil_r, side_ok, reg, prof);
        gs_arena_append_i64_dec(&g_out, rc);
        flush_stdout(rc < 0 ? 1 : 0);
    } else if (str_eq(argv[1], "--sha256") && argc == 3) {
        u64 sz = 0;
        char hex[65];
        if (read_file_and_hash(argv[2], &sz, hex) < 0) gs_sys_exit_group(1);
        gs_arena_append_bytes(&g_out, (const u8 *)hex, 64);
        gs_arena_append_cstr(&g_out, "  ");
        gs_arena_append_cstr(&g_out, argv[2]);
        flush_stdout(0);
    } else if (str_eq(argv[1], "--check-elf64") && argc == 3) {
        u64 sz = 0;
        char hex[65];
        if (read_file_and_hash(argv[2], &sz, hex) < 0) gs_sys_exit_group(1);
        int ok = verify_elf64_zero_libc(g_file_buf, sz);
        gs_arena_append_cstr(&g_out, ok ? "ELF64_ZERO_LIBC=PASS bytes=" : "ELF64_ZERO_LIBC=FAIL bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)sz);
        gs_arena_append_cstr(&g_out, " sha256=");
        gs_arena_append_bytes(&g_out, (const u8 *)hex, 16);
        flush_stdout(ok ? 0 : 1);
    } else {
        static const char u[] =
            "Usage: om_policy_gate.elf --verify-all [--json]\n"
            "       om_policy_gate.elf --host-ok <m> <h> <r>\n"
            "       om_policy_gate.elf --host-reasons <m> <h> <r>\n"
            "       om_policy_gate.elf --host-path-auth <m> <h> <r> <p>\n"
            "       om_policy_gate.elf --drop-bp <cur> <prop>\n"
            "       om_policy_gate.elf --downward-auth <decl> <ceil> <side_ok> <reg> <prof>\n"
            "       om_policy_gate.elf --sha256 <file> | --check-elf64 <file>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call om_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
