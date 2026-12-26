fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn canonical_path_check(canon_len: int, root_prefix_len: int, has_dotdot: int, has_dot_seg: int, has_double_slash: int, has_nul: int, under_root: int) -> int =
    (canon_len == 0) ? 101
    : ((has_nul != 0) ? 102
    : ((has_dotdot != 0) ? 103
    : ((has_dot_seg != 0) ? 104
    : ((has_double_slash != 0) ? 105
    : ((under_root == 0 || canon_len < root_prefix_len) ? 106
    : 0)))));

fn toctou_inode_race_check(dev_pre: int, ino_pre: int, dev_post: int, ino_post: int, open_o_nofollow: int, is_symlink_post: int, mode_changed: int) -> int =
    (open_o_nofollow == 0) ? 201
    : ((is_symlink_post != 0) ? 202
    : ((dev_pre != dev_post) ? 203
    : ((ino_pre != ino_post) ? 204
    : ((mode_changed != 0) ? 205
    : 0))));

fn checked_add_bound(a: int, b: int, max_limit: int) -> int =
    (a > max_limit) ? 301
    : ((b > (max_limit - a)) ? 302
    : 0);

fn checked_sub_bound(a: int, b: int) -> int =
    (b > a) ? 401
    : 0;

fn checked_mul_alloc(count: int, elem_size: int, align_pad: int, cap: int) -> int =
    (elem_size == 0) ? 501
    : ((count > (cap / elem_size)) ? 502
    : ((align_pad > (cap - (count * elem_size))) ? 503
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? canonical_path_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 2) ? toctou_inode_race_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 3) ? checked_add_bound(a1, a2, a3)
    : ((mode == 4) ? checked_sub_bound(a1, a2)
    : ((mode == 5) ? checked_mul_alloc(a1, a2, a3, a4)
    : 999)))));
