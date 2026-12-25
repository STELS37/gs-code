typedef unsigned char u8;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

#define MAX_KEYS 256
#define MAX_KEY_LEN 128

static char g_prev[MAX_KEYS][MAX_KEY_LEN];
static u64 g_prev_n = 0;
static char g_next[MAX_KEYS][MAX_KEY_LEN];
static u64 g_next_n = 0;

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24]; int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}

static int contains_key(char arr[MAX_KEYS][MAX_KEY_LEN], u64 n, const char *k) {
    for (u64 i = 0; i < n; i++) {
        if (cstr_eq(arr[i], k)) return 1;
    }
    return 0;
}

/* Split comma-separated exact keys, deduplicating while preserving first-seen order */
static int parse_keys_dedup(const char *csv, char out[MAX_KEYS][MAX_KEY_LEN], u64 *out_n) {
    *out_n = 0;
    if (!csv || !csv[0]) return 0;
    u64 i = 0;
    for (;;) {
        char cur[MAX_KEY_LEN];
        u64 cl = 0;
        while (csv[i] && csv[i] != ',') {
            if (cl + 1 >= MAX_KEY_LEN) return -1;
            cur[cl++] = csv[i++];
        }
        cur[cl] = '\0';
        if (cl > 0 && !contains_key(out, *out_n, cur)) {
            if (*out_n >= MAX_KEYS) return -1;
            for (u64 j = 0; j <= cl; j++) out[*out_n][j] = cur[j];
            (*out_n)++;
        }
        if (csv[i] == ',') i++;
        else break;
    }
    return 0;
}

static void write_json_array(char arr[MAX_KEYS][MAX_KEY_LEN], u64 n) {
    write_s(1, "[");
    for (u64 i = 0; i < n; i++) {
        if (i) write_s(1, ",");
        write_s(1, "\""); write_s(1, arr[i]); write_s(1, "\"");
    }
    write_s(1, "]");
}

static u64 app_main(i64 argc, char **argv) {
    if (argc < 2 || !argv[1] || !argv[1][0]) {
        write_s(2, "FAIL ERR_ARGC: usage: native_app_keyed_order.elf <--dedup csv|--diff prev_csv next_csv>\n");
        return 2;
    }
    if (cstr_eq(argv[1], "--dedup") && argc == 3) {
        if (parse_keys_dedup(argv[2], g_next, &g_next_n) != 0) {
            write_s(2, "FAIL ERR_KEY_LIMIT\n"); return 2;
        }
        write_json_array(g_next, g_next_n);
        write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--diff") && argc == 4) {
        if (parse_keys_dedup(argv[2], g_prev, &g_prev_n) != 0 ||
            parse_keys_dedup(argv[3], g_next, &g_next_n) != 0) {
            write_s(2, "FAIL ERR_KEY_LIMIT\n"); return 2;
        }
        u64 retained = 0, retired = 0, inserted = 0;
        for (u64 i = 0; i < g_prev_n; i++) {
            if (contains_key(g_next, g_next_n, g_prev[i])) retained++;
            else retired++;
        }
        for (u64 i = 0; i < g_next_n; i++) {
            if (!contains_key(g_prev, g_prev_n, g_next[i])) inserted++;
        }
        write_s(1, "{\"order\":");
        write_json_array(g_next, g_next_n);
        write_s(1, ",\"retained\":"); write_u64(1, retained);
        write_s(1, ",\"retired\":"); write_u64(1, retired);
        write_s(1, ",\"inserted\":"); write_u64(1, inserted);
        write_s(1, "}\n");
        return 0;
    }
    write_s(2, "FAIL ERR_ARGC\n");
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
