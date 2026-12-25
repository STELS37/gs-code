#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       2048
#define MAX_FRAGS    64
#define MAX_TASKS    32
#define MAX_GOALS    8
#define CACHE_CAP    4

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_PUT_FRAG       1  /* a0=frag_hash, a1=body_tag -> out0=frag_id, out1=was_new(0/1), out2=unique_frags */
#define CMD_PUT_TASK       2  /* a0=task_rev, a1=packed_goal_ids(4x u16), a2=goal_count -> out0=task_id, out1=refs, out2=unique_tasks */
#define CMD_GET_TASK       3  /* a0=task_id -> out0=task_rev, out1=goal_count, out2=semantic_hash */
#define CMD_STATS          4  /* -> out0=unique_frags, out1=total_refs, out2=(cache_hits<<32)|source_reads */
#define CMD_CHECKPOINT     5  /* -> out0=ckpt_rev, out1=ckpt_crc, out2=unique_frags */
#define CMD_RECOVER        6  /* a0=ckpt_crc_override(0=use valid) -> out0=status(0=restored,1=fallback), out1=restored_recs, out2=replay_reads */
#define CMD_CORRUPT_FRAG   7  /* a0=frag_id -> corrupt stored fragment integrity flag */
#define CMD_VERIFY_FRAG    8  /* a0=frag_id -> out0=frag_hash, out1=body_tag, out2=cache_hit(0/1) */

/* Result codes */
#define RC_OK              0
#define RC_NOT_FOUND       1
#define RC_FULL            2
#define RC_BAD_ARG         3
#define RC_CORRUPT_SOURCE  4
#define RC_BAD_CHECKPOINT  5
#define RC_BAD_OP          6

typedef struct {
    uint64_t hash;
    uint64_t body_tag;
    uint8_t  valid;
    uint8_t  corrupt;
} FragEntry;

typedef struct {
    uint64_t rev;
    uint16_t goals[MAX_GOALS];
    uint8_t  goal_count;
    uint64_t semantic_hash;
    uint8_t  valid;
} TaskEntry;

static uint8_t   g_in[MAX_IN];
static FragEntry g_frags[MAX_FRAGS];
static uint32_t  g_frag_count;
static TaskEntry g_tasks[MAX_TASKS];
static uint32_t  g_task_count;
static uint64_t  g_total_refs;

/* Bounded FIFO/ring cache of fragment IDs */
static uint32_t  g_cache[CACHE_CAP];
static uint8_t   g_cache_used[CACHE_CAP];
static uint32_t  g_cache_next;
static uint64_t  g_cache_hits;
static uint64_t  g_source_reads;

/* Optional checkpoint state */
static uint8_t   g_ckpt_valid;
static uint32_t  g_ckpt_tasks;
static uint32_t  g_ckpt_frags;
static uint64_t  g_ckpt_crc;

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static void store_u64_le(uint8_t *p, uint64_t v) {
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (8 * i)) & 0xffU);
}

static uint64_t fnv1a_mix(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_FRAGS; i++) {
        g_frags[i].hash = 0;
        g_frags[i].body_tag = 0;
        g_frags[i].valid = 0;
        g_frags[i].corrupt = 0;
    }
    for (uint32_t i = 0; i < MAX_TASKS; i++) {
        g_tasks[i].rev = 0;
        g_tasks[i].goal_count = 0;
        g_tasks[i].semantic_hash = 0;
        g_tasks[i].valid = 0;
        for (int j = 0; j < MAX_GOALS; j++) g_tasks[i].goals[j] = 0;
    }
    for (uint32_t i = 0; i < CACHE_CAP; i++) {
        g_cache[i] = 0;
        g_cache_used[i] = 0;
    }
    g_frag_count = 0;
    g_task_count = 0;
    g_total_refs = 0;
    g_cache_next = 0;
    g_cache_hits = 0;
    g_source_reads = 0;
    g_ckpt_valid = 0;
    g_ckpt_tasks = 0;
    g_ckpt_frags = 0;
    g_ckpt_crc = 0;
}

static int cache_lookup(uint32_t frag_id) {
    for (uint32_t i = 0; i < CACHE_CAP; i++) {
        if (g_cache_used[i] && g_cache[i] == frag_id) return 1;
    }
    return 0;
}

static void cache_insert(uint32_t frag_id) {
    if (cache_lookup(frag_id)) return;
    g_cache[g_cache_next] = frag_id;
    g_cache_used[g_cache_next] = 1;
    g_cache_next = (g_cache_next + 1U) % CACHE_CAP;
}

static uint64_t compute_ckpt_crc(uint32_t frags, uint32_t tasks, uint64_t refs) {
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_mix(h, (uint64_t)frags);
    h = fnv1a_mix(h, (uint64_t)tasks);
    h = fnv1a_mix(h, refs);
    for (uint32_t i = 0; i < frags; i++) {
        h = fnv1a_mix(h, g_frags[i].hash);
        h = fnv1a_mix(h, g_frags[i].body_tag);
    }
    return h;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_PUT_FRAG) {
        if (a0 == 0) return RC_BAD_ARG;
        for (uint32_t i = 0; i < g_frag_count; i++) {
            if (g_frags[i].valid && g_frags[i].hash == a0) {
                if (g_frags[i].corrupt) return RC_CORRUPT_SOURCE;
                cache_insert(i);
                *out0 = (uint64_t)i;
                *out1 = 0;
                *out2 = (uint64_t)g_frag_count;
                return RC_OK;
            }
        }
        if (g_frag_count >= MAX_FRAGS) return RC_FULL;
        uint32_t id = g_frag_count++;
        g_frags[id].hash = a0;
        g_frags[id].body_tag = a1;
        g_frags[id].valid = 1;
        g_frags[id].corrupt = 0;
        cache_insert(id);
        *out0 = (uint64_t)id;
        *out1 = 1;
        *out2 = (uint64_t)g_frag_count;
        return RC_OK;
    }

    if (op == CMD_PUT_TASK) {
        if (a2 == 0 || a2 > 4ULL) return RC_BAD_ARG;
        if (g_task_count >= MAX_TASKS) return RC_FULL;
        uint16_t goals[4];
        uint64_t h = 14695981039346656037ULL;
        h = fnv1a_mix(h, a0);
        h = fnv1a_mix(h, a2);
        for (uint64_t i = 0; i < a2; i++) {
            uint16_t gid = (uint16_t)((a1 >> (16ULL * i)) & 0xffffULL);
            if ((uint32_t)gid >= g_frag_count || !g_frags[gid].valid) return RC_NOT_FOUND;
            if (g_frags[gid].corrupt) return RC_CORRUPT_SOURCE;
            goals[i] = gid;
            h = fnv1a_mix(h, g_frags[gid].hash);
        }
        /* Dedup only when rev, goal_count, and ordered goal sequence match */
        for (uint32_t t = 0; t < g_task_count; t++) {
            if (g_tasks[t].valid && g_tasks[t].rev == a0 && g_tasks[t].semantic_hash == h) {
                *out0 = (uint64_t)t;
                *out1 = g_total_refs;
                *out2 = (uint64_t)g_task_count;
                return RC_OK;
            }
        }
        uint32_t tid = g_task_count++;
        g_tasks[tid].rev = a0;
        g_tasks[tid].goal_count = (uint8_t)a2;
        g_tasks[tid].semantic_hash = h;
        g_tasks[tid].valid = 1;
        for (uint64_t i = 0; i < a2; i++) {
            g_tasks[tid].goals[i] = goals[i];
            g_total_refs++;
        }
        *out0 = (uint64_t)tid;
        *out1 = g_total_refs;
        *out2 = (uint64_t)g_task_count;
        return RC_OK;
    }

    if (op == CMD_GET_TASK) {
        if (a0 >= (uint64_t)g_task_count || !g_tasks[a0].valid) return RC_NOT_FOUND;
        TaskEntry *tk = &g_tasks[a0];
        for (uint8_t i = 0; i < tk->goal_count; i++) {
            uint32_t gid = tk->goals[i];
            if (g_frags[gid].corrupt) return RC_CORRUPT_SOURCE;
            if (cache_lookup(gid)) {
                g_cache_hits++;
            } else {
                g_source_reads++;
                cache_insert(gid);
            }
        }
        *out0 = tk->rev;
        *out1 = (uint64_t)tk->goal_count;
        *out2 = tk->semantic_hash;
        return RC_OK;
    }

    if (op == CMD_STATS) {
        *out0 = (uint64_t)g_frag_count;
        *out1 = g_total_refs;
        *out2 = (g_cache_hits << 32) | (g_source_reads & 0xffffffffULL);
        return RC_OK;
    }

    if (op == CMD_CHECKPOINT) {
        g_ckpt_frags = g_frag_count;
        g_ckpt_tasks = g_task_count;
        g_ckpt_crc = compute_ckpt_crc(g_frag_count, g_task_count, g_total_refs);
        g_ckpt_valid = 1;
        *out0 = (uint64_t)g_ckpt_tasks;
        *out1 = g_ckpt_crc;
        *out2 = (uint64_t)g_ckpt_frags;
        return RC_OK;
    }

    if (op == CMD_RECOVER) {
        if (!g_ckpt_valid) return RC_BAD_CHECKPOINT;
        uint64_t check_crc = (a0 != 0) ? a0 : g_ckpt_crc;
        uint64_t actual_crc = compute_ckpt_crc(g_ckpt_frags, g_ckpt_tasks, g_total_refs);
        if (check_crc != actual_crc) {
            /* Corrupt checkpoint falls back to authoritative journal replay */
            *out0 = 1;
            *out1 = 0;
            *out2 = (uint64_t)g_task_count;
            return RC_BAD_CHECKPOINT;
        }
        *out0 = 0;
        *out1 = (uint64_t)g_ckpt_tasks;
        *out2 = (uint64_t)(g_task_count - g_ckpt_tasks);
        return RC_OK;
    }

    if (op == CMD_CORRUPT_FRAG) {
        if (a0 >= (uint64_t)g_frag_count || !g_frags[a0].valid) return RC_NOT_FOUND;
        g_frags[a0].corrupt = 1;
        *out0 = a0;
        return RC_OK;
    }

    if (op == CMD_VERIFY_FRAG) {
        if (a0 >= (uint64_t)g_frag_count || !g_frags[a0].valid) return RC_NOT_FOUND;
        if (g_frags[a0].corrupt) return RC_CORRUPT_SOURCE;
        int hit = cache_lookup((uint32_t)a0);
        if (hit) {
            g_cache_hits++;
        } else {
            g_source_reads++;
            cache_insert((uint32_t)a0);
        }
        *out0 = g_frags[a0].hash;
        *out1 = g_frags[a0].body_tag;
        *out2 = (uint64_t)hit;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc, pass = 0;
    reset_state();

    /* 1. Intern two unique fragments and dedup repeat */
    rc = exec_cmd(CMD_PUT_FRAG, 0x1111ULL, 10, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 1 && o2 == 1) pass++;
    exec_cmd(CMD_PUT_FRAG, 0x2222ULL, 20, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_PUT_FRAG, 0x1111ULL, 10, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 0 && o2 == 2) pass++;

    /* 2. Distinct order [0,1] vs [1,0] yields distinct tasks sharing fragments */
    uint64_t t0_hash, t1_hash;
    rc = exec_cmd(CMD_PUT_TASK, 0, 0x00010000ULL, 2, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 2 && o2 == 1) pass++;
    rc = exec_cmd(CMD_PUT_TASK, 0, 0x00000001ULL, 2, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1 && o1 == 4 && o2 == 2) pass++;

    /* 3. Semantic hashes differ when goal order is reversed */
    exec_cmd(CMD_GET_TASK, 0, 0, 0, &o0, &o1, &t0_hash);
    exec_cmd(CMD_GET_TASK, 1, 0, 0, &o0, &o1, &t1_hash);
    if (t0_hash != t1_hash) pass++;

    /* 4. Valid cache hit recorded */
    rc = exec_cmd(CMD_VERIFY_FRAG, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o2 == 1) pass++;

    /* 5. Valid checkpoint recovers with 0 replay reads */
    exec_cmd(CMD_CHECKPOINT, 0, 0, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_RECOVER, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 2 && o2 == 0) pass++;

    /* 6. Damaged checkpoint rejected and falls back to full replay */
    rc = exec_cmd(CMD_RECOVER, 0xdeadbeefULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_CHECKPOINT && o0 == 1 && o2 == 2) pass++;

    /* 7. Corrupt source fragment fails replay */
    exec_cmd(CMD_CORRUPT_FRAG, 1, 0, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_GET_TASK, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_CORRUPT_SOURCE) pass++;

    if (pass == 9) {
        print_fd(1, "SELFTEST_PASS=9/9\n");
        return 0;
    }
    print_fd(2, "SELFTEST_FAIL\n");
    return 1;
}

static void emit_resp(int rc, uint64_t out0, uint64_t out1, uint64_t out2) {
    uint8_t buf[32];
    store_u64_le(buf + 0,  (uint64_t)(uint32_t)rc);
    store_u64_le(buf + 8,  out0);
    store_u64_le(buf + 16, out1);
    store_u64_le(buf + 24, out2);
    gs_sys_write_all(1, buf, 32);
}

static int c_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc >= 2) {
        print_fd(2, "ERR_BAD_ARG\n");
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        print_fd(2, "ERR_BAD_LEN\n");
        return 3;
    }

    reset_state();
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t op = load_u64_le(g_in + off + 0);
        uint64_t a0 = load_u64_le(g_in + off + 8);
        uint64_t a1 = load_u64_le(g_in + off + 16);
        uint64_t a2 = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(op, a0, a1, a2, &o0, &o1, &o2);
        emit_resp(rc, o0, o1, o2);
    }
    return 0;
}

__attribute__((used))
static void c_entry(uint64_t *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    gs_sys_exit_group((int64_t)c_main(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
);
