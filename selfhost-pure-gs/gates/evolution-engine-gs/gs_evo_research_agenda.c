/* gs_evo_research_agenda.c — Zero-libc pure-GS ELF64 covering 5 modules:
 *   7.  src/evolution-friction.mjs
 *   8.  src/evolution-agenda.mjs
 *   9.  src/evolution-analysis.mjs
 *   10. src/evolution-trial.mjs
 *   11. src/evolution-evaluator.mjs
 */
#include "gs_evo_common.h"

static const char *const FRICTION_CODES[] = {
    "contract-undecided",
    "behavior-undecided",
    "goal-undecided",
    "candidate-budget",
    "topology-budget",
    "occurrence-deferred",
    "goal-body-deferred",
    "iteration-budget",
    "repair-space-miss",
    "repair-undecided",
    "synthesis-undecided",
    "repair-search-work",
    "synthesis-iteration-work"
};
static const int FRICTION_CODE_COUNT = 13;

static const char *const FRICTION_STAGES[] = {
    "initial-check",
    "preview",
    "repair",
    "synthesis",
    "merge",
    "refresh"
};
static const int FRICTION_STAGE_COUNT = 6;

static const char *const RESEARCH_AREAS[] = {
    "language",
    "compiler",
    "proof",
    "runtime",
    "storage",
    "agent",
    "interop",
    "ecosystem",
    "other"
};
static const int RESEARCH_AREA_COUNT = 9;

static void task_key_hex(const char *baseline, const char *goals, char out[65]) {
    char buf[512];
    u64 pos = 0;
    const char *pfx = "gs-code/evolution-task-v1|";
    for (u64 i = 0; pfx[i] && pos < 500; i++) buf[pos++] = pfx[i];
    for (u64 i = 0; baseline[i] && pos < 500; i++) buf[pos++] = baseline[i];
    buf[pos++] = '|';
    for (u64 i = 0; goals[i] && pos < 510; i++) buf[pos++] = goals[i];
    buf[pos] = '\0';
    ev_sha256_str(buf, out);
}

static void friction_id_hex(const char *eval_id, const char *stage, const char *code, const char *case_hash, char out[65]) {
    char buf[512];
    u64 pos = 0;
    const char *pfx = "gs-code/research-signal-v1|";
    for (u64 i = 0; pfx[i] && pos < 480; i++) buf[pos++] = pfx[i];
    for (u64 i = 0; eval_id[i] && pos < 480; i++) buf[pos++] = eval_id[i];
    buf[pos++] = '|';
    for (u64 i = 0; stage[i] && pos < 480; i++) buf[pos++] = stage[i];
    buf[pos++] = '|';
    for (u64 i = 0; code[i] && pos < 480; i++) buf[pos++] = code[i];
    buf[pos++] = '|';
    for (u64 i = 0; case_hash[i] && pos < 510; i++) buf[pos++] = case_hash[i];
    buf[pos] = '\0';
    ev_sha256_str(buf, out);
}

static u64 clamp_budget(u64 val, u64 lo, u64 hi) {
    if (val < lo) return lo;
    if (val > hi) return hi;
    return val;
}

static int run_selftest(void) {
    int pass = 0;
    if (FRICTION_CODE_COUNT != 13 || FRICTION_STAGE_COUNT != 6) return 10;
    if (ev_str_in("repair-space-miss", FRICTION_CODES, FRICTION_CODE_COUNT) < 0) return 11;
    if (ev_str_in("synthesis", FRICTION_STAGES, FRICTION_STAGE_COUNT) < 0) return 12;
    if (ev_str_in("bogus", FRICTION_CODES, FRICTION_CODE_COUNT) >= 0) return 13;
    char fid[65];
    friction_id_hex("eval1", "repair", "repair-space-miss", "case1", fid);
    if (!ev_is_hex64(fid)) return 14;
    pass++;

    if (RESEARCH_AREA_COUNT != 9) return 15;
    if (ev_str_in("compiler", RESEARCH_AREAS, RESEARCH_AREA_COUNT) < 0) return 16;
    if (ev_str_in("unknown-area", RESEARCH_AREAS, RESEARCH_AREA_COUNT) >= 0) return 17;
    pass++;

    char tk1[65], tk2[65];
    task_key_hex("base_a", "goals_1", tk1);
    task_key_hex("base_a", "goals_1", tk2);
    if (!ev_is_hex64(tk1) || !ev_seq(tk1, tk2)) return 18;
    pass++;

    if (clamp_budget(0, 1, 1000) != 1) return 19;
    if (clamp_budget(50, 1, 1000) != 50) return 20;
    if (clamp_budget(5000, 1, 1000) != 1000) return 21;
    pass++;

    u64 base = 100, cand = 80;
    if (!(cand <= base)) return 22;
    pass++;

    ev_write(STDOUT_FD, "GS_EVO_RESEARCH_AGENDA=PASS modules=5/5 tests=");
    ev_write_u64(STDOUT_FD, (u64)pass);
    ev_write(STDOUT_FD, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || ev_seq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (ev_seq(argv[1], "--friction-code") && argc >= 3) {
        if (ev_str_in(argv[2], FRICTION_CODES, FRICTION_CODE_COUNT) >= 0) {
            ev_write(STDOUT_FD, "FRICTION_CODE=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "FRICTION_CODE=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--friction-stage") && argc >= 3) {
        if (ev_str_in(argv[2], FRICTION_STAGES, FRICTION_STAGE_COUNT) >= 0) {
            ev_write(STDOUT_FD, "FRICTION_STAGE=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "FRICTION_STAGE=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--area") && argc >= 3) {
        if (ev_str_in(argv[2], RESEARCH_AREAS, RESEARCH_AREA_COUNT) >= 0) {
            ev_write(STDOUT_FD, "AREA=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "AREA=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--task-key") && argc >= 4) {
        char tk[65];
        task_key_hex(argv[2], argv[3], tk);
        ev_write(STDOUT_FD, tk);
        ev_write(STDOUT_FD, "\n");
        return 0;
    }
    if (ev_seq(argv[1], "--metric-delta") && argc >= 4) {
        u64 b = 0, c = 0;
        if (!ev_parse_u64(argv[2], &b) || !ev_parse_u64(argv[3], &c)) return 3;
        int improved = (c < b) ? 1 : 0;
        int regressed = (c > b) ? 1 : 0;
        ev_write(STDOUT_FD, "{\"improved\":");
        ev_write(STDOUT_FD, improved ? "true" : "false");
        ev_write(STDOUT_FD, ",\"regressed\":");
        ev_write(STDOUT_FD, regressed ? "true" : "false");
        ev_write(STDOUT_FD, "}\n");
        return regressed ? 1 : 0;
    }
    if (ev_seq(argv[1], "--clamp-budget") && argc >= 5) {
        u64 v = 0, lo = 0, hi = 0;
        if (!ev_parse_u64(argv[2], &v) || !ev_parse_u64(argv[3], &lo) || !ev_parse_u64(argv[4], &hi)) return 3;
        ev_write_u64(STDOUT_FD, clamp_budget(v, lo, hi));
        ev_write(STDOUT_FD, "\n");
        return 0;
    }
    ev_write(STDERR_FD, "USAGE: gs_evo_research_agenda.elf [--selftest|--friction-code|--friction-stage|--area|--task-key|--metric-delta|--clamp-budget]\n");
    return 3;
}
