import std/storage-tree
import std/rate_limiter

// Storage: AVL arena word geometry + token bucket refill guard.
fn solve(nodes:int, tokens:int) -> int =
  let pos = std_avl_node_words() == 6 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (std_avl_arena_words(nodes) + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
