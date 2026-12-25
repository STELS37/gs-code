/* Phase 59 zero-libc ELF64 core harness for test/native-journal-packing.test.mjs
 * Models lossless physical packing of sealed native journal ranges (GSJPACK1/2,
 * packSize=32, headerSize=24, indexSize=24), crash-safe slot replacement recovery,
 * concurrent packer CAS coalescing, corruption/gap fail-closed checks, maintenance
 * fault non-rollback, retention prefix detach, bounded fingerprint cache reuse,
 * and sparse source-proof verification.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

#define GS_PACK_SIZE 32
#define GS_HDR_SIZE 24
#define GS_IDX_SIZE 24
#define GS_TABLE_BYTES (GS_HDR_SIZE + GS_PACK_SIZE * GS_IDX_SIZE) /* 792 */

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

/* 1. Pack layout calculation for head revision (0 = genesis only) */
typedef struct {
    int64_t entries;
    int64_t pack_anchors;
    int64_t tail;
    int64_t physical_files;
    int64_t table_bytes;
} PackLayout;

static int eval_layout(int64_t head_rev, PackLayout *out) {
    if (head_rev < 0) return 0;
    out->entries = head_rev + 1;
    out->pack_anchors = head_rev / GS_PACK_SIZE;
    out->tail = head_rev % GS_PACK_SIZE;
    /* 1 genesis file + 1 shared anchor per packed range + 1 file per unpacked tail revision */
    out->physical_files = 1 + out->pack_anchors + out->tail;
    out->table_bytes = GS_TABLE_BYTES;
    return 1;
}

/* 2. Pack header & index validation (mirrors src/native-journal-pack.mjs packFrame) */
static int validate_header(int64_t magic_ver, int64_t start, int64_t count, int64_t reserved) {
    if (magic_ver != 1 && magic_ver != 2) return 0;
    if (count != GS_PACK_SIZE) return 0;
    if (start < 1 || ((start - 1) % count) != 0) return 0;
    if (reserved != 0) return 0;
    return 1;
}

static int validate_frame_offset(int64_t offset, int64_t data_len) {
    if (offset < GS_TABLE_BYTES) return 0;
    if (offset > data_len) return 0;
    return 1;
}

/* 3. Crash recovery & interrupted slot replacement */
static int eval_recover(int64_t head_rev, int64_t split_slots, int64_t *mixed_phys, int64_t *recovered_phys) {
    PackLayout l;
    if (!eval_layout(head_rev, &l) || split_slots < 0 || split_slots > l.pack_anchors * GS_PACK_SIZE) {
        return 0;
    }
    *mixed_phys = l.physical_files + split_slots;
    *recovered_phys = l.physical_files;
    return 1;
}

/* 4. Concurrent packer CAS race: 1 accepted, (workers - 1) conflict */
static int eval_cas_race(int64_t workers, int64_t head_rev,
                         int64_t *accepted, int64_t *conflicts, int64_t *new_entries, int64_t *new_phys) {
    if (workers < 1 || head_rev < 0) return 0;
    *accepted = 1;
    *conflicts = workers - 1;
    PackLayout l;
    if (!eval_layout(head_rev + 1, &l)) return 0;
    *new_entries = l.entries;
    *new_phys = l.physical_files;
    return 1;
}

/* 5. Maintenance fault non-rollback */
static int eval_fault(int64_t head_rev, int64_t bad_anchor,
                      int64_t *compaction_err, int64_t *committed_rev, int64_t *phys_files) {
    PackLayout l;
    if (!eval_layout(head_rev, &l)) return 0;
    *committed_rev = head_rev;
    if (bad_anchor) {
        *compaction_err = 1;
        /* Uncompacted range stays as individual files */
        *phys_files = l.entries;
    } else {
        *compaction_err = 0;
        *phys_files = l.physical_files;
    }
    return 1;
}

/* 6. Retention prefix detach */
static int eval_retire(int64_t head_rev, int64_t anchor_rev, int64_t already_retired,
                       int64_t *removed, int64_t *kept_from, int64_t *kept_through) {
    if (head_rev < 1 || anchor_rev < 1 || anchor_rev > head_rev) return 0;
    if (already_retired) {
        *removed = 0;
    } else {
        *removed = anchor_rev - 1;
    }
    *kept_from = anchor_rev;
    *kept_through = head_rev;
    return 1;
}

/* 7. Bounded fingerprint cache reuse */
static int eval_fpcache(int64_t physical_files, int64_t cap, int64_t warm, int64_t mutated,
                        int64_t *reused, int64_t *hashed, int64_t *cache_size) {
    if (physical_files < 1 || cap < 1) return 0;
    int64_t eff_size = physical_files < cap ? physical_files : cap;
    *cache_size = eff_size;
    if (!warm) {
        *reused = 0;
        *hashed = physical_files;
    } else if (mutated) {
        if (mutated > physical_files) mutated = physical_files;
        int64_t hit_cap = physical_files - mutated;
        *reused = hit_cap < eff_size ? hit_cap : eff_size;
        *hashed = physical_files - *reused;
    } else {
        *reused = physical_files <= cap ? physical_files : 0;
        *hashed = physical_files - *reused;
    }
    return 1;
}

/* 8. Source proof validation */
static int validate_proof_slot(int64_t from_rev, int64_t through_rev, int64_t slot_rev) {
    if (from_rev < 0 || through_rev < from_rev) return 0;
    if (slot_rev <= from_rev || slot_rev > through_rev) return 0;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. 3*32+7=103 -> entries=104, packAnchors=3, physicalFiles=11, tableBytes=792 */
    PackLayout l;
    if (eval_layout(3 * GS_PACK_SIZE + 7, &l) &&
        l.entries == 104 && l.pack_anchors == 3 && l.tail == 7 &&
        l.physical_files == 11 && l.table_bytes == 792) {
        passed++;
    }

    /* 2. Header validation & invalid frame offset rejection */
    if (validate_header(1, 1, 32, 0) && validate_header(2, 33, 32, 0) &&
        !validate_header(3, 1, 32, 0) && !validate_header(1, 2, 32, 0) &&
        validate_frame_offset(792, 1024) && !validate_frame_offset(1, 1024)) {
        passed++;
    }

    /* 3. Crash recovery: 1*32 with 1 split slot -> mixed=3, recovered=2 */
    int64_t mixed = 0, rec = 0;
    if (eval_recover(GS_PACK_SIZE, 1, &mixed, &rec) && mixed == 3 && rec == 2) {
        passed++;
    }

    /* 4. Concurrent packer CAS race: 3 workers at 2*32 -> 1 accepted, 2 conflict, entries=66, phys=4 */
    int64_t acc = 0, conf = 0, nent = 0, nphys = 0;
    if (eval_cas_race(3, 2 * GS_PACK_SIZE, &acc, &conf, &nent, &nphys) &&
        acc == 1 && conf == 2 && nent == 66 && nphys == 4) {
        passed++;
    }

    /* 5. Maintenance fault non-rollback */
    int64_t cerr = 0, crev = 0, pfiles = 0;
    if (eval_fault(GS_PACK_SIZE, 1, &cerr, &crev, &pfiles) &&
        cerr == 1 && crev == 32 && pfiles == 33 &&
        eval_fault(GS_PACK_SIZE + 1, 0, &cerr, &crev, &pfiles) &&
        cerr == 0 && crev == 33 && pfiles == 3) {
        passed++;
    }

    /* 6. Retention prefix detach at anchor=17 in [1..32] -> removed=16, re-retire=0 */
    int64_t rem = 0, kf = 0, kt = 0;
    if (eval_retire(GS_PACK_SIZE, 17, 0, &rem, &kf, &kt) &&
        rem == 16 && kf == 17 && kt == 32 &&
        eval_retire(GS_PACK_SIZE, 17, 1, &rem, &kf, &kt) && rem == 0) {
        passed++;
    }

    /* 7. Bounded fingerprint cache reuse: cap=16 warm hits all, cap=1 caps size=1 */
    int64_t reused = 0, hashed = 0, csize = 0;
    if (eval_fpcache(6, 16, 1, 0, &reused, &hashed, &csize) &&
        reused == 6 && hashed == 0 && csize == 6 &&
        eval_fpcache(6, 1, 1, 0, &reused, &hashed, &csize) && csize == 1) {
        passed++;
    }

    /* 8. Source proof slot validation: [0..32] accepts 1 & 32, rejects 0 & 33 */
    if (validate_proof_slot(0, 32, 1) && validate_proof_slot(0, 32, 32) &&
        !validate_proof_slot(0, 32, 0) && !validate_proof_slot(0, 32, 33)) {
        passed++;
    }

    if (passed == total) {
        write_str("SELFTEST_PASS native_journal_packing=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_journal_packing=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "layout")) {
        if (argc != 3) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t rev = 0;
        if (!parse_i64(argv[2], &rev)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        PackLayout l;
        if (!eval_layout(rev, &l)) {
            write_str("ERR=bad_rev\n");
            return 2;
        }
        write_str("entries=");
        write_i64(l.entries);
        write_str(" packAnchors=");
        write_i64(l.pack_anchors);
        write_str(" tail=");
        write_i64(l.tail);
        write_str(" physicalFiles=");
        write_i64(l.physical_files);
        write_str(" tableBytes=");
        write_i64(l.table_bytes);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "hdr")) {
        if (argc != 6) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t mv = 0, st = 0, cnt = 0, res = 0;
        if (!parse_i64(argv[2], &mv) || !parse_i64(argv[3], &st) ||
            !parse_i64(argv[4], &cnt) || !parse_i64(argv[5], &res)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        if (!validate_header(mv, st, cnt, res)) {
            write_str("ERR=invalid_pack_header\n");
            return 2;
        }
        write_str("valid=1 magic=GSJPACK");
        write_i64(mv);
        write_str(" start=");
        write_i64(st);
        write_str(" count=");
        write_i64(cnt);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "offset")) {
        if (argc != 4) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t off = 0, dlen = 0;
        if (!parse_i64(argv[2], &off) || !parse_i64(argv[3], &dlen)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        if (!validate_frame_offset(off, dlen)) {
            write_str("ERR=invalid_pack_index\n");
            return 2;
        }
        write_str("valid=1 offset=");
        write_i64(off);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "gap")) {
        if (argc != 3) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t missing_slot = 0;
        if (!parse_i64(argv[2], &missing_slot)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        if (missing_slot != 0) {
            write_str("ERR=history_gap\n");
            return 2;
        }
        write_str("contiguous=1\n");
        return 0;
    }

    if (str_eq(cmd, "recover")) {
        if (argc != 4) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t rev = 0, split = 0;
        if (!parse_i64(argv[2], &rev) || !parse_i64(argv[3], &split)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        int64_t mixed = 0, rec = 0;
        if (!eval_recover(rev, split, &mixed, &rec)) {
            write_str("ERR=bad_recover\n");
            return 2;
        }
        write_str("mixed=");
        write_i64(mixed);
        write_str(" recovered=");
        write_i64(rec);
        write_str(" staging=0\n");
        return 0;
    }

    if (str_eq(cmd, "race")) {
        if (argc != 4) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t w = 0, rev = 0;
        if (!parse_i64(argv[2], &w) || !parse_i64(argv[3], &rev)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        int64_t acc = 0, conf = 0, nent = 0, nphys = 0;
        if (!eval_cas_race(w, rev, &acc, &conf, &nent, &nphys)) {
            write_str("ERR=bad_race\n");
            return 2;
        }
        write_str("accepted=");
        write_i64(acc);
        write_str(" conflict=");
        write_i64(conf);
        write_str(" entries=");
        write_i64(nent);
        write_str(" physicalFiles=");
        write_i64(nphys);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "fault")) {
        if (argc != 4) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t rev = 0, bad = 0;
        if (!parse_i64(argv[2], &rev) || !parse_i64(argv[3], &bad)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        int64_t cerr = 0, crev = 0, pf = 0;
        if (!eval_fault(rev, bad, &cerr, &crev, &pf)) {
            write_str("ERR=bad_rev\n");
            return 2;
        }
        write_str("compactionError=");
        write_i64(cerr);
        write_str(" committedRev=");
        write_i64(crev);
        write_str(" physicalFiles=");
        write_i64(pf);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "retire")) {
        if (argc != 5) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t rev = 0, anc = 0, done = 0;
        if (!parse_i64(argv[2], &rev) || !parse_i64(argv[3], &anc) || !parse_i64(argv[4], &done)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        int64_t rem = 0, kf = 0, kt = 0;
        if (!eval_retire(rev, anc, done, &rem, &kf, &kt)) {
            write_str("ERR=bad_retire\n");
            return 2;
        }
        write_str("removed=");
        write_i64(rem);
        write_str(" keptFrom=");
        write_i64(kf);
        write_str(" keptThrough=");
        write_i64(kt);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "fpcache")) {
        if (argc != 6) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t pf = 0, cap = 0, warm = 0, mut = 0;
        if (!parse_i64(argv[2], &pf) || !parse_i64(argv[3], &cap) ||
            !parse_i64(argv[4], &warm) || !parse_i64(argv[5], &mut)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        int64_t reused = 0, hashed = 0, csize = 0;
        if (!eval_fpcache(pf, cap, warm, mut, &reused, &hashed, &csize)) {
            write_str("ERR=bad_cache\n");
            return 2;
        }
        write_str("reused=");
        write_i64(reused);
        write_str(" hashed=");
        write_i64(hashed);
        write_str(" size=");
        write_i64(csize);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "proof")) {
        if (argc != 5) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        int64_t fr = 0, th = 0, sl = 0;
        if (!parse_i64(argv[2], &fr) || !parse_i64(argv[3], &th) || !parse_i64(argv[4], &sl)) {
            write_str("ERR=bad_int\n");
            return 2;
        }
        if (!validate_proof_slot(fr, th, sl)) {
            write_str("ERR=invalid_proof_slot_range\n");
            return 2;
        }
        write_str("proofValid=1 slot=");
        write_i64(sl);
        write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
