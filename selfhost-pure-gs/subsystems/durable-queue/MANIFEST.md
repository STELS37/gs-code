# Pure-GS Subsystem: `durable-queue` (Universal Lease & Backoff Queue Engine)

- **Source**: `durable_queue.gs` (128-slot idempotent queue with dedup key, lowest-id FIFO claim, lease TTL expiry & reclaim, monotonic progress guard, ack, exponential backoff + Retry-After + dead-letter transition, and poll wake-up planner).
- **Use Cases**: Shared zero-libc queue state machine for SMS Relay, Telegram bots, webhooks, Office Managers, Tender, and any async worker service (eliminates per-project queue reimplementation).
- **Binary**: `bin/durable_queue.elf` (`26,197 B`, `DET=true`, `ZERO_LIBC=true`, SHA-256 `92d1f146e3699398462d3eb8be86fc7b6043f2f86fea311b066b480db79fa3f0`).
- **ABI**: `--ordinal -1 --regions 1 --geo 2048,0,0 --scalars 5 --bool-mask 0 --region-result` (`mode: 0=ENQUEUE, 1=CLAIM, 2=PROGRESS, 3=ACK, 4=FAIL, 5=STATS`; 128 slots x 12 words in `s[0..1535]`, result header `s[2000..2009]`).
- **Verification (`env -i PATH=""`)**: `13/13 PASS` (enqueue, idempotent dedup, lowest-id claim, monotonic progress accept/reject, ack, 429 retry-after backoff, early-claim guard, stats + wake_ms, due reclaim, expired lease reclaim).
