#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);

#define MAX_WORDS 1024u

static void gs_exit_group(int64_t code) {
    __asm__ volatile(
        "mov $231, %%eax\n"
        "syscall\n"
        :
        : "D"(code)
        : "rax", "rcx", "r11", "memory");
    __builtin_unreachable();
}

static int64_t read_all_fd(int64_t fd, void *buf, uint64_t len) {
    uint8_t *p = (uint8_t *)buf;
    uint64_t rem = len;
    while (rem > 0) {
        int64_t n = gs_sys_read(fd, p, rem);
        if (n == -4) {
            continue;
        }
        if (n <= 0) {
            return -1;
        }
        p += (uint64_t)n;
        rem -= (uint64_t)n;
    }
    return 0;
}

static uint32_t load_u32_le(const uint8_t *p) {
    return ((uint32_t)p[0]) |
           ((uint32_t)p[1] << 8) |
           ((uint32_t)p[2] << 16) |
           ((uint32_t)p[3] << 24);
}

static void store_u32_le(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v & 0xffu);
    p[1] = (uint8_t)((v >> 8) & 0xffu);
    p[2] = (uint8_t)((v >> 16) & 0xffu);
    p[3] = (uint8_t)((v >> 24) & 0xffu);
}

static uint32_t evm_model_code(uint32_t chain_id) {
    if (chain_id == 10u || chain_id == 8453u || chain_id == 42220u) {
        return 2u;
    }
    if (chain_id == 1u || chain_id == 56u || chain_id == 137u ||
        chain_id == 42161u || chain_id == 43114u) {
        return 1u;
    }
    return 0u;
}

/* Exact match to evm-fee-components.gs: evm_buf125 with 31-bit binary search cap. */
static uint64_t evm_buf125(uint64_t raw) {
    uint64_t r = (raw > 1000000000000000ULL) ? 1000000000000000ULL : raw;
    uint64_t target = r * 5ULL + 3ULL;
    if (target > 10000000000000000ULL) {
        target = 10000000000000000ULL;
    }
    uint64_t acc = 0ULL;
    uint32_t i;
    for (i = 0; i < 31u; i++) {
        uint64_t bit = 1ULL << (30u - i);
        uint64_t cand = acc + bit;
        if (cand <= 2147483647ULL && cand * 4ULL <= target) {
            acc = cand;
        }
    }
    return acc;
}

static uint32_t evm_hi32(uint64_t n) {
    uint64_t nv = (n > 4500000000000000000ULL) ? 4500000000000000000ULL : n;
    uint64_t acc = 0ULL;
    uint32_t i;
    for (i = 0; i < 31u; i++) {
        uint64_t bit = 1ULL << (30u - i);
        uint64_t cand = acc + bit;
        if (cand <= 2147483647ULL && (cand << 32) <= nv) {
            acc = cand;
        }
    }
    return (uint32_t)acc;
}

void _start(void) {
    uint8_t hdr[16];
    uint8_t inp_buf[MAX_WORDS * 4u];
    uint8_t out_buf[MAX_WORDS * 4u];
    uint8_t extra;
    uint32_t out_words;
    uint32_t hdr_r1;
    uint32_t inp_words;
    uint32_t hdr_r3;
    uint32_t i;

    if (read_all_fd(0, hdr, 16u) != 0) {
        gs_exit_group(2);
    }

    out_words = load_u32_le(hdr + 0);
    hdr_r1 = load_u32_le(hdr + 4);
    inp_words = load_u32_le(hdr + 8);
    hdr_r3 = load_u32_le(hdr + 12);

    if (hdr_r1 != 0u || hdr_r3 != 0u) {
        gs_exit_group(3);
    }
    if (out_words < 10u || out_words > MAX_WORDS || inp_words > MAX_WORDS) {
        gs_exit_group(4);
    }

    if (inp_words > 0u) {
        if (read_all_fd(0, inp_buf, (uint64_t)inp_words * 4u) != 0) {
            gs_exit_group(5);
        }
    }

    /* Fail closed on trailing unexpected bytes. */
    if (gs_sys_read(0, &extra, 1u) > 0) {
        gs_exit_group(6);
    }

    for (i = 0; i < out_words * 4u; i++) {
        out_buf[i] = 0u;
    }

    uint32_t chain_id = (inp_words > 0u) ? load_u32_le(inp_buf + 0) : 0u;
    uint32_t raw_gl   = (inp_words > 1u) ? load_u32_le(inp_buf + 4) : 0u;
    uint32_t raw_gp   = (inp_words > 2u) ? load_u32_le(inp_buf + 8) : 0u;
    uint32_t raw_l1_in = (inp_words > 3u) ? load_u32_le(inp_buf + 12) : 0u;
    uint32_t raw_op_in = (inp_words > 4u) ? load_u32_le(inp_buf + 16) : 0u;

    uint64_t gl = (raw_gl <= 2000000000u) ? (uint64_t)raw_gl : 0ULL;
    uint64_t gp = (raw_gp <= 2000000000u) ? (uint64_t)raw_gp : 0ULL;
    uint32_t model = evm_model_code(chain_id);

    uint64_t exec_u = gl * gp;
    uint64_t l1_u = (model == 2u) ? evm_buf125((uint64_t)raw_l1_in) : 0ULL;
    uint64_t op_u = (model == 2u) ? evm_buf125((uint64_t)raw_op_in) : 0ULL;
    uint64_t total_u = exec_u + l1_u + op_u;

    uint32_t exec_hi = evm_hi32(exec_u);
    uint32_t l1_hi   = evm_hi32(l1_u);
    uint32_t op_hi   = evm_hi32(op_u);
    uint32_t tot_hi  = evm_hi32(total_u);

    uint32_t exec_lo = (uint32_t)(exec_u - ((uint64_t)exec_hi << 32));
    uint32_t l1_lo   = (uint32_t)(l1_u - ((uint64_t)l1_hi << 32));
    uint32_t op_lo   = (uint32_t)(op_u - ((uint64_t)op_hi << 32));
    uint32_t tot_lo  = (uint32_t)(total_u - ((uint64_t)tot_hi << 32));

    uint32_t ok = (model > 0u && gl > 0ULL && gp > 0ULL) ? 1u : 0u;

    store_u32_le(out_buf + 0,  ok);
    store_u32_le(out_buf + 4,  model);
    store_u32_le(out_buf + 8,  exec_lo);
    store_u32_le(out_buf + 12, exec_hi);
    store_u32_le(out_buf + 16, l1_lo);
    store_u32_le(out_buf + 20, l1_hi);
    store_u32_le(out_buf + 24, op_lo);
    store_u32_le(out_buf + 28, op_hi);
    store_u32_le(out_buf + 32, tot_lo);
    store_u32_le(out_buf + 36, tot_hi);

    if (gs_sys_write_all(1, out_buf, (uint64_t)out_words * 4u) != 0) {
        gs_exit_group(7);
    }

    gs_exit_group(0);
}
