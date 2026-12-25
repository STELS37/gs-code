// Pure-GS Zero-Libc Adapters Lexical Plan/Weight/LRU Kernel (C-FREEZE: zero C).
// Exact mirror of adapters_pure_logic_gate.c (typescript-lexical.mjs invariants):
//   calc_lexical_weight, LRU byte-budget eviction, validate_plan (non-recursive)
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--calc-weight): buf[1]=words_len, buf[2]=key_len
//     -> out: buf[0]=0, buf[1]=words_len*4 + key_len*2 + 256
//   mode 2 (lru_evict): buf[1]=total_bytes, buf[2]=target_bytes, buf[3]=n (0..16), buf[4..3+n]=entry_w
//     -> out: buf[0]=0, buf[1]=remaining_bytes, buf[2]=evictions
//   mode 3 (--validate-plan): buf[1]=len (0..30, multiples of 6), buf[2..1+len]=words
//     Uses buf[32..63] as a scratch frame stack (max depth 6: 4 ints/frame).
//     -> out: buf[0]=0, buf[1]=len (valid) | buf[0]=201, buf[1]=0 (invalid)

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn out3(b: ints, r0: int, r1: int, r2: int) -> ints =
  ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2);

// Non-recursive LRU eviction scan packed as (rem_bytes * 64 + evictions)
fn lru_step(b: ints, target: int, n: int, i: int, st: int) -> int =
  let rem = st / 64 in
  let ev = st % 64 in
  (i >= n || rem <= target) ? st : (
    let w = ints_get(b, 4 + i, 0) in
    (rem - w) * 64 + (ev + 1)
  );

fn lru_4(b: ints, target: int, n: int, i: int, st: int) -> int =
  let s1 = lru_step(b, target, n, i, st) in
  let s2 = lru_step(b, target, n, i + 1, s1) in
  let s3 = lru_step(b, target, n, i + 2, s2) in
  lru_step(b, target, n, i + 3, s3);

fn lru_16(b: ints, target: int, n: int, st: int) -> int =
  let s1 = lru_4(b, target, n, 0, st) in
  let s2 = lru_4(b, target, n, 4, s1) in
  let s3 = lru_4(b, target, n, 8, s2) in
  lru_4(b, target, n, 12, s3);

// Frame stack stored in buf[32..63], frame f at base = 32 + f*4:
//   [end_at, last_ord, selected, has_child]
// State packed as: err + sp*2 + at*32 (err:0/1, sp:0..7, at:0..63)
fn pack_ps(err: int, sp: int, at: int) -> int =
  err + sp * 2 + at * 32;

fn pop_done(b: ints, st: int) -> int =
  let err = st % 2 in
  let sp = (st / 2) % 16 in
  let at = st / 32 in
  (err != 0 || sp <= 0) ? st : (
    let base = 32 + (sp - 1) * 4 in
    let end_at = ints_get(b, base, 0) in
    (at != end_at) ? st : (
      let sel = ints_get(b, base + 2, 0) in
      let hc = ints_get(b, base + 3, 0) in
      (sel == 0 && hc == 0) ? 1 : pack_ps(0, sp - 1, at)
    )
  );

// Wait: GS passes ints by value (pure functional), so return updated ints via a helper?
// Better: encode frame stack updates by returning the updated `ints` buffer directly!
// Pack scalar state (err, sp, at) in buf[60], buf[61], buf[62] so step takes ints -> ints!
fn step_pop1(b: ints) -> ints =
  let err = ints_get(b, 60, 0) in
  let sp = ints_get(b, 61, 0) in
  let at = ints_get(b, 62, 0) in
  (err != 0 || sp <= 0) ? b : (
    let base = 32 + (sp - 1) * 4 in
    let end_at = ints_get(b, base, 0) in
    (at != end_at) ? b : (
      let sel = ints_get(b, base + 2, 0) in
      let hc = ints_get(b, base + 3, 0) in
      (sel == 0 && hc == 0) ? ints_set(b, 60, 1) : ints_set(b, 61, sp - 1)
    )
  );

fn step_node(b: ints) -> ints =
  let b1 = step_pop1(step_pop1(step_pop1(step_pop1(b)))) in
  let err = ints_get(b1, 60, 0) in
  let len = ints_get(b1, 1, 0) in
  let sp = ints_get(b1, 61, 0) in
  let at = ints_get(b1, 62, 0) in
  (err != 0 || at >= len) ? b1 : (
    (at + 6 > len) ? ints_set(b1, 60, 1) : (
      let pbase = 32 + (sp - 1) * 4 in
      let p_end = (sp > 0) ? ints_get(b1, pbase, 0) : len in
      let p_ord = (sp > 0) ? ints_get(b1, pbase + 1, 0) : -1 in
      let c_ord = ints_get(b1, 2 + at, 0) in
      let kind = ints_get(b1, 2 + at + 1, 0) in
      let pos = ints_get(b1, 2 + at + 2, 0) in
      let endp = ints_get(b1, 2 + at + 3, 0) in
      let sel = ints_get(b1, 2 + at + 4, 0) in
      let subw = ints_get(b1, 2 + at + 5, 0) in
      (c_ord < 0 || c_ord <= p_ord || kind < 0 || pos < 0 || endp < pos ||
       (sel != 0 && sel != 1) || subw < 6 || at + subw > p_end) ? ints_set(b1, 60, 1) : (
        let b2 = (sp > 0) ? ints_set(ints_set(b1, pbase + 1, c_ord), pbase + 3, 1) : b1 in
        (subw == 6) ? (
          (sel == 0) ? ints_set(b2, 60, 1) : ints_set(b2, 62, at + 6)
        ) : (
          (sp >= 6) ? ints_set(b2, 60, 1) : (
            let nb = 32 + sp * 4 in
            let b3 = ints_set(ints_set(ints_set(ints_set(b2, nb, at + subw), nb + 1, -1), nb + 2, sel), nb + 3, 0) in
            ints_set(ints_set(b3, 61, sp + 1), 62, at + 6)
          )
        )
      )
    )
  );

// Root sentinel frame 0 uses buf[63] for root last_ord when sp==0
fn step_node_v2(b: ints) -> ints =
  let b1 = step_pop1(step_pop1(step_pop1(step_pop1(b)))) in
  let err = ints_get(b1, 60, 0) in
  let len = ints_get(b1, 1, 0) in
  let sp = ints_get(b1, 61, 0) in
  let at = ints_get(b1, 62, 0) in
  (err != 0 || at >= len) ? b1 : (
    (at + 6 > len) ? ints_set(b1, 60, 1) : (
      let pbase = 32 + (sp - 1) * 4 in
      let p_end = (sp > 0) ? ints_get(b1, pbase, 0) : len in
      let p_ord = (sp > 0) ? ints_get(b1, pbase + 1, 0) : ints_get(b1, 63, 0) in
      let c_ord = ints_get(b1, 2 + at, 0) in
      let kind = ints_get(b1, 2 + at + 1, 0) in
      let pos = ints_get(b1, 2 + at + 2, 0) in
      let endp = ints_get(b1, 2 + at + 3, 0) in
      let sel = ints_get(b1, 2 + at + 4, 0) in
      let subw = ints_get(b1, 2 + at + 5, 0) in
      (c_ord < 0 || c_ord <= p_ord || kind < 0 || pos < 0 || endp < pos ||
       (sel != 0 && sel != 1) || subw < 6 || at + subw > p_end) ? ints_set(b1, 60, 1) : (
        let b2 = (sp > 0) ? ints_set(ints_set(b1, pbase + 1, c_ord), pbase + 3, 1) : ints_set(b1, 63, c_ord) in
        (subw == 6) ? (
          (sel == 0) ? ints_set(b2, 60, 1) : ints_set(b2, 62, at + 6)
        ) : (
          (sp >= 6) ? ints_set(b2, 60, 1) : (
            let nb = 32 + sp * 4 in
            let b3 = ints_set(ints_set(ints_set(ints_set(b2, nb, at + subw), nb + 1, -1), nb + 2, sel), nb + 3, 0) in
            ints_set(ints_set(b3, 61, sp + 1), 62, at + 6)
          )
        )
      )
    )
  );

fn step_plan6(b: ints) -> ints =
  step_pop1(step_pop1(step_pop1(step_pop1(
    step_node_v2(step_node_v2(step_node_v2(step_node_v2(step_node_v2(step_node_v2(b))))))
  ))));

fn adapters_lexical_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let wl = ints_get(buf, 1, 0) in
    let kl = ints_get(buf, 2, 0) in
    (wl < 0 || kl < 0) ? out2(buf, 2, 0) : out2(buf, 0, wl * 4 + kl * 2 + 256)
  ) : (
    (mode == 2) ? (
      let tot = ints_get(buf, 1, 0) in
      let tgt = ints_get(buf, 2, 0) in
      let n = ints_get(buf, 3, 0) in
      (n < 0 || n > 16) ? out2(buf, 2, 0) : (
        let st = lru_16(buf, tgt, n, tot * 64) in
        out3(buf, 0, st / 64, st % 64)
      )
    ) : (
      (mode == 3) ? (
        let len = ints_get(buf, 1, 0) in
        (len < 0 || len > 30) ? out2(buf, 2, 0) : (
          (len == 0) ? out2(buf, 0, 0) : (
            let b0 = ints_set(ints_set(ints_set(ints_set(buf, 60, 0), 61, 0), 62, 0), 63, -1) in
            let bf = step_plan6(b0) in
            let err = ints_get(bf, 60, 0) in
            let sp = ints_get(bf, 61, 0) in
            let at = ints_get(bf, 62, 0) in
            (err == 0 && sp == 0 && at == len) ? out2(buf, 0, len) : out2(buf, 201, 0)
          )
        )
      ) : out2(buf, 2, 0)
    )
  );
