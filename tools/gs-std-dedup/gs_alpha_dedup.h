/* Alpha-renaming semantic deduplication helper for gs_std_dedup.c (zero-libc). */
#ifndef GS_ALPHA_DEDUP_H
#define GS_ALPHA_DEDUP_H

static int is_ident_start(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}
static int is_ident_char(char c) {
    return is_ident_start(c) || (c >= '0' && c <= '9');
}

#define MAX_ALPHA_PARAMS  32
#define MAX_ALPHA_PNAME   64
#define MAX_ALPHA_ENTRIES 8192

typedef struct {
    char sha16[17];
    char first_ref[192];
    uint8_t dup_reported;
} alpha_seen_t;

static alpha_seen_t g_alpha_seen[MAX_ALPHA_ENTRIES];
static size_t g_alpha_seen_count = 0;

static alpha_seen_t *alpha_find(const char sha16[17]) {
    for (size_t i = 0; i < g_alpha_seen_count; i++) {
        if (c_memeq(g_alpha_seen[i].sha16, sha16, 16)) {
            return &g_alpha_seen[i];
        }
    }
    return NULL;
}

static void alpha_record(const char sha16[17], const char *path, size_t plen, const char *fn, size_t fnlen) {
    if (g_alpha_seen_count >= MAX_ALPHA_ENTRIES) return;
    alpha_seen_t *e = &g_alpha_seen[g_alpha_seen_count++];
    for (int k = 0; k < 16; k++) e->sha16[k] = sha16[k];
    e->sha16[16] = 0;
    e->dup_reported = 0;
    size_t p = 0;
    for (size_t i = 0; i < plen && p + 2 < sizeof(e->first_ref); i++) e->first_ref[p++] = path[i];
    if (p + 1 < sizeof(e->first_ref)) e->first_ref[p++] = ':';
    for (size_t i = 0; i < fnlen && p + 1 < sizeof(e->first_ref); i++) e->first_ref[p++] = fn[i];
    e->first_ref[p] = 0;
}

static size_t append_param_token(char *out, size_t len, size_t max_out, int idx) {
    if (len + 4 >= max_out) return len;
    out[len++] = '$';
    if (idx >= 10) out[len++] = (char)('0' + (idx / 10));
    out[len++] = (char)('0' + (idx % 10));
    return len;
}

static size_t build_alpha_sig(const char *lp, const char *rp,
                              const char *arrow, const char *eq,
                              const char *b_start, const char *b_end,
                              char *out, size_t max_out) {
    char pnames[MAX_ALPHA_PARAMS][MAX_ALPHA_PNAME];
    size_t plens[MAX_ALPHA_PARAMS];
    int nparams = 0;

    size_t len = 0;
    if (len + 2 >= max_out) return 0;
    out[len++] = '(';

    const char *p = lp + 1;
    while (p < rp) {
        while (p < rp && *p == ' ') p++;
        if (p >= rp) break;
        const char *seg_start = p;
        int depth = 0;
        while (p < rp) {
            if (*p == '(' || *p == '[' || *p == '<') depth++;
            else if (*p == ')' || *p == ']' || *p == '>') { if (depth > 0) depth--; }
            else if (*p == ',' && depth == 0) break;
            p++;
        }
        const char *seg_end = p;
        if (p < rp && *p == ',') p++;
        while (seg_end > seg_start && *(seg_end - 1) == ' ') seg_end--;
        if (seg_end <= seg_start) continue;

        const char *colon = NULL;
        for (const char *q = seg_start; q < seg_end; q++) {
            if (*q == ':') { colon = q; break; }
        }
        const char *n_end = colon ? colon : seg_end;
        while (n_end > seg_start && *(n_end - 1) == ' ') n_end--;

        if (nparams > 0 && len + 1 < max_out) out[len++] = ',';
        if (nparams < MAX_ALPHA_PARAMS && n_end > seg_start && is_ident_start(*seg_start)) {
            size_t nl = (size_t)(n_end - seg_start);
            if (nl >= MAX_ALPHA_PNAME) nl = MAX_ALPHA_PNAME - 1;
            for (size_t k = 0; k < nl; k++) pnames[nparams][k] = seg_start[k];
            pnames[nparams][nl] = 0;
            plens[nparams] = nl;
            len = append_param_token(out, len, max_out, nparams);
            nparams++;
            if (colon) {
                for (const char *q = colon; q < seg_end && len + 2 < max_out; q++) {
                    if (*q != ' ') out[len++] = *q;
                }
            }
        } else {
            for (const char *q = seg_start; q < seg_end && len + 2 < max_out; q++) {
                if (*q != ' ') out[len++] = *q;
            }
        }
    }

    if (len + 4 >= max_out) return 0;
    out[len++] = ')';
    out[len++] = '-';
    out[len++] = '>';
    for (const char *q = arrow + 2; q < eq && len + 4 < max_out; q++) {
        if (*q != ' ') out[len++] = *q;
    }
    out[len++] = '=';

    const char *q = b_start;
    char prev_ns = 0;
    while (q < b_end && len + 8 < max_out) {
        char c = *q;
        if (c == ' ') { q++; continue; }
        if (c == '"' || c == '\'') {
            char quote = c;
            out[len++] = *q++;
            while (q < b_end && len + 4 < max_out) {
                char sc = *q++;
                out[len++] = sc;
                if (sc == '\\' && q < b_end) {
                    out[len++] = *q++;
                } else if (sc == quote) {
                    break;
                }
            }
            prev_ns = quote;
            continue;
        }
        if (is_ident_start(c)) {
            const char *id_s = q;
            while (q < b_end && is_ident_char(*q)) q++;
            size_t id_l = (size_t)(q - id_s);
            int matched = -1;
            if (prev_ns != '.') {
                for (int j = 0; j < nparams; j++) {
                    if (plens[j] == id_l && c_memeq(pnames[j], id_s, id_l)) {
                        matched = j;
                        break;
                    }
                }
            }
            if (matched >= 0) {
                len = append_param_token(out, len, max_out, matched);
            } else {
                for (size_t k = 0; k < id_l && len + 2 < max_out; k++) out[len++] = id_s[k];
            }
            prev_ns = id_s[id_l - 1];
            continue;
        }
        out[len++] = *q++;
        prev_ns = c;
    }
    out[len] = 0;
    return len;
}

static int parse_u64_arg(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return -1;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return -1;
        v = v * 10u + (uint64_t)(*p - '0');
    }
    *out = v;
    return 0;
}

static int is_const_literal_fn(const char *lp, const char *rp, const char *b_start, const char *b_end) {
    (void)lp;
    (void)rp;
    const char *s = b_start;
    const char *e = b_end;
    while (s + 1 < e && *s == '(' && *(e - 1) == ')') {
        int depth = 0, wraps = 1;
        for (const char *k = s; k < e - 1; k++) {
            if (*k == '(') depth++;
            else if (*k == ')') { depth--; if (depth == 0) { wraps = 0; break; } }
        }
        if (!wraps) break;
        s++; e--;
        while (s < e && *s == ' ') s++;
        while (e > s && *(e - 1) == ' ') e--;
    }
    if (s >= e) return 0;
    if ((e - s) == 4 && c_memeq(s, "true", 4)) return 1;
    if ((e - s) == 5 && c_memeq(s, "false", 5)) return 1;
    const char *q = s;
    if (*q == '-' && q + 1 < e) q++;
    if (q + 2 < e && q[0] == '0' && (q[1] == 'x' || q[1] == 'X')) {
        q += 2;
        int hx = 0;
        while (q < e && ((*q >= '0' && *q <= '9') || (*q >= 'a' && *q <= 'f') || (*q >= 'A' && *q <= 'F'))) { hx++; q++; }
        if (hx > 0 && q == e) return 1;
        return 0;
    }
    if (q + 2 < e && q[0] == '0' && (q[1] == 'b' || q[1] == 'B')) {
        q += 2;
        int bn = 0;
        while (q < e && (*q == '0' || *q == '1')) { bn++; q++; }
        if (bn > 0 && q == e) return 1;
        return 0;
    }
    int digits = 0;
    while (q < e && *q >= '0' && *q <= '9') { digits++; q++; }
    if (digits > 0 && q == e) return 1;
    return 0;
}

static int is_trivial_scalar_fn(const char *b_start, const char *b_end) {
    size_t blen = (size_t)(b_end - b_start);
    if (blen == 0 || blen > 72) return 0;
    if (blen >= 14 && c_memeq(b_start, "ints_get(", 9) && *(b_end - 1) == ')') {
        const char *p = b_start + 9;
        const char *e = b_end - 1;
        while (p < e && *p == ' ') p++;
        const char *id0 = p;
        while (p < e && is_ident_char(*p)) p++;
        if (p > id0) {
            int commas = 0, bad = 0;
            while (p < e) {
                while (p < e && *p == ' ') p++;
                if (p >= e) break;
                if (*p != ',') { bad = 1; break; }
                commas++; p++;
                while (p < e && *p == ' ') p++;
                if (p < e && *p == '-') p++;
                int d = 0;
                while (p < e && *p >= '0' && *p <= '9') { d++; p++; }
                if (d == 0) { bad = 1; break; }
            }
            if (!bad && commas == 2) return 1;
        }
    }
    for (const char *k = b_start; k < b_end; k++) {
        if (*k == '(' && k > b_start && is_ident_char(*(k - 1))) return 0;
    }
    int has_q = 0;
    for (const char *k = b_start; k < b_end; k++) {
        if (*k == '?') has_q++;
    }
    if (has_q == 1 && blen >= 5) {
        const char *t = b_end;
        while (t > b_start && *(t - 1) == ' ') t--;
        if ((t - b_start) >= 5 && (c_memeq(t - 5, "1 : 0", 5) || c_memeq(t - 5, "0 : 1", 5))) return 1;
        if ((t - b_start) >= 3 && (c_memeq(t - 3, "1:0", 3) || c_memeq(t - 3, "0:1", 3))) return 1;
    }
    if (blen <= 40 && has_q <= 1) return 1;
    return 0;
}

static const char *find_body_eq(const char *s, size_t n) {
    for (size_t i = 0; i < n; i++) {
        if (s[i] != '=') continue;
        if (i > 0 && (s[i - 1] == '=' || s[i - 1] == '!' || s[i - 1] == '<' || s[i - 1] == '>')) continue;
        if (i + 1 < n && s[i + 1] == '=') { i++; continue; }
        return s + i;
    }
    return NULL;
}

static int alpha_check_file(const char *path, int quiet, int skip_const, int skip_trivial,
                            uint64_t *fns_total, uint64_t *const_skipped, uint64_t *trivial_skipped,
                            uint64_t *dup_groups, uint64_t *dup_count, uint64_t *printed) {
    long sz = read_entire_file(path, g_src_buf, MAX_SRC_BYTES);
    if (sz < 0) return -1;
    size_t flen = flatten_source(g_src_buf, (size_t)sz, g_flat_buf);
    size_t plen = c_strlen(path);

    size_t pos = 0;
    while (pos < flen) {
        size_t s_start = pos;
        while (pos < flen && g_flat_buf[pos] != ';') pos++;
        size_t s_end = pos;
        if (pos < flen && g_flat_buf[pos] == ';') pos++;

        while (s_start < s_end && g_flat_buf[s_start] == ' ') s_start++;
        while (s_end > s_start && g_flat_buf[s_end - 1] == ' ') s_end--;
        if (s_end <= s_start) continue;

        const char *stmt = g_flat_buf + s_start;
        size_t slen = s_end - s_start;

        const char *fn_pos = find_substr(stmt, slen, "fn ", 3);
        if (!fn_pos) continue;
        const char *rest = fn_pos + 3;
        size_t rlen = (size_t)((stmt + slen) - rest);

        const char *lp = find_substr(rest, rlen, "(", 1);
        if (!lp) continue;
        const char *rp = find_substr(lp + 1, (size_t)((rest + rlen) - (lp + 1)), ")", 1);
        if (!rp) continue;
        const char *arrow = find_substr(rp + 1, (size_t)((rest + rlen) - (rp + 1)), "->", 2);
        if (!arrow) continue;
        const char *eq = find_body_eq(arrow + 2, (size_t)((rest + rlen) - (arrow + 2)));
        if (!eq) continue;

        char fn_name[256];
        size_t fn_nlen = 0;
        for (const char *p = rest; p < lp && fn_nlen + 1 < sizeof(fn_name); p++) {
            if (*p != ' ') fn_name[fn_nlen++] = *p;
        }
        fn_name[fn_nlen] = 0;

        const char *b_start = eq + 1;
        const char *b_end = rest + rlen;
        while (b_start < b_end && *b_start == ' ') b_start++;
        while (b_end > b_start && *(b_end - 1) == ' ') b_end--;
        if (fn_nlen == 0 || b_end <= b_start) continue;
        if (skip_const && is_const_literal_fn(lp, rp, b_start, b_end)) {
            (*const_skipped)++;
            continue;
        }
        if (skip_trivial && is_trivial_scalar_fn(b_start, b_end)) {
            (*trivial_skipped)++;
            continue;
        }

        size_t sig_len = build_alpha_sig(lp, rp, arrow, eq, b_start, b_end, g_sig_buf, MAX_SIG_BYTES);
        if (sig_len == 0) continue;

        (*fns_total)++;

        sha256_ctx_t ctx;
        sha256_init(&ctx);
        sha256_update(&ctx, (const uint8_t *)g_sig_buf, sig_len);
        char sha16[17];
        sha256_final_hex16(&ctx, sha16);

        alpha_seen_t *seen = alpha_find(sha16);
        if (!seen) {
            alpha_record(sha16, path, plen, fn_name, fn_nlen);
        } else {
            (*dup_count)++;
            if (!seen->dup_reported) {
                seen->dup_reported = 1;
                (*dup_groups)++;
            }
            if (!quiet && *printed < 20) {
                write_str(1, "SEMANTIC_DUP sha16=");
                sys_write_all(1, sha16, 16);
                write_str(1, " first=");
                write_str(1, seen->first_ref);
                write_str(1, " dup=");
                sys_write_all(1, path, plen);
                write_str(1, ":");
                sys_write_all(1, fn_name, fn_nlen);
                write_str(1, "\n");
                (*printed)++;
            }
        }
    }
    return 0;
}

static int run_alpha_dups_mode(const char **files, int nfiles, int quiet, int skip_const, int skip_trivial,
                               int strict, int has_max_dups, uint64_t max_dups) {
    uint64_t fns_total = 0;
    uint64_t const_skipped = 0;
    uint64_t trivial_skipped = 0;
    uint64_t dup_groups = 0;
    uint64_t dup_count = 0;
    uint64_t printed = 0;
    for (int i = 0; i < nfiles; i++) {
        if (alpha_check_file(files[i], quiet, skip_const, skip_trivial, &fns_total, &const_skipped, &trivial_skipped,
                             &dup_groups, &dup_count, &printed) != 0) {
            write_str(2, "GS_SEMANTIC_DEDUP=FAIL missing_target=");
            write_str(2, files[i]);
            write_str(2, "\n");
            return 2;
        }
    }
    int over = (has_max_dups && dup_count > max_dups) ? 1 : (strict && dup_count > 0 ? 1 : 0);
    if (over) {
        write_str(2, "GS_SEMANTIC_DEDUP=FAIL reason=dup_cap_exceeded files=");
        write_u64(2, (uint64_t)nfiles);
        write_str(2, " fns=");
        write_u64(2, fns_total);
        write_str(2, " dup_groups=");
        write_u64(2, dup_groups);
        write_str(2, " dup_count=");
        write_u64(2, dup_count);
        if (has_max_dups) {
            write_str(2, " max_dups=");
            write_u64(2, max_dups);
        }
        write_str(2, " alpha_norm=1 zero_libc=1\n");
        return 1;
    }
    write_str(1, "GS_SEMANTIC_DEDUP=PASS files=");
    write_u64(1, (uint64_t)nfiles);
    write_str(1, " fns=");
    write_u64(1, fns_total);
    write_str(1, " dup_groups=");
    write_u64(1, dup_groups);
    write_str(1, " dup_count=");
    write_u64(1, dup_count);
    if (has_max_dups) {
        write_str(1, " max_dups=");
        write_u64(1, max_dups);
    }
    write_str(1, " alpha_norm=1");
    if (skip_const) {
        write_str(1, " const_skipped=");
        write_u64(1, const_skipped);
    }
    if (skip_trivial) {
        write_str(1, " trivial_skipped=");
        write_u64(1, trivial_skipped);
    }
    write_str(1, " zero_libc=1\n");
    return 0;
}

#endif /* GS_ALPHA_DEDUP_H */
