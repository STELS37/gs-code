# Zero-libc pure-GS x86-64 runtime — Phase 17: Strict UTF-8 (RFC 3629) & SemVer 2.0.0
# SysV AMD64 ABI, Intel syntax, freestanding, zero heap, zero libc.
.intel_syntax noprefix
.text

.global gs_utf8_decode_one
.global gs_utf8_validate
.global gs_semver_parse
.global gs_semver_cmp

# int64_t gs_utf8_decode_one(const uint8_t *src, uint64_t len, uint32_t *cp_out)
# Strict RFC 3629 decoder: rejects overlong, surrogates U+D800..U+DFFF, > U+10FFFF,
# truncated sequences, and bad continuation bytes.
# Returns byte length (1..4) on success, -1 on error.
gs_utf8_decode_one:
    test rdi, rdi
    jz .u8_err
    test rsi, rsi
    jz .u8_err

    movzx eax, byte ptr [rdi]
    cmp al, 0x80
    jb .u8_1

    # 2-byte lead: 0xC2..0xDF (0xC0..0xC1 are overlong)
    cmp al, 0xC2
    jb .u8_err
    cmp al, 0xDF
    jbe .u8_2

    # 3-byte lead: 0xE0..0xEF
    cmp al, 0xEF
    jbe .u8_3

    # 4-byte lead: 0xF0..0xF4 (0xF5..0xFF > U+10FFFF)
    cmp al, 0xF4
    jbe .u8_4
    jmp .u8_err

.u8_1:
    test rdx, rdx
    jz .u8_1_ret
    mov dword ptr [rdx], eax
.u8_1_ret:
    mov rax, 1
    ret

.u8_2:
    cmp rsi, 2
    jb .u8_err
    movzx ecx, byte ptr [rdi + 1]
    mov r8d, ecx
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    and eax, 0x1F
    shl eax, 6
    and ecx, 0x3F
    or eax, ecx
    test rdx, rdx
    jz .u8_2_ret
    mov dword ptr [rdx], eax
.u8_2_ret:
    mov rax, 2
    ret

.u8_3:
    cmp rsi, 3
    jb .u8_err
    movzx ecx, byte ptr [rdi + 1]
    mov r8d, ecx
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    movzx r9d, byte ptr [rdi + 2]
    mov r8d, r9d
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    and eax, 0x0F
    shl eax, 12
    and ecx, 0x3F
    shl ecx, 6
    and r9d, 0x3F
    or eax, ecx
    or eax, r9d
    # Reject overlong (< 0x800)
    cmp eax, 0x800
    jb .u8_err
    # Reject UTF-16 surrogates U+D800..U+DFFF
    cmp eax, 0xD800
    jb .u8_3_ok
    cmp eax, 0xDFFF
    jbe .u8_err
.u8_3_ok:
    test rdx, rdx
    jz .u8_3_ret
    mov dword ptr [rdx], eax
.u8_3_ret:
    mov rax, 3
    ret

.u8_4:
    cmp rsi, 4
    jb .u8_err
    movzx ecx, byte ptr [rdi + 1]
    mov r8d, ecx
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    movzx r9d, byte ptr [rdi + 2]
    mov r8d, r9d
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    movzx r10d, byte ptr [rdi + 3]
    mov r8d, r10d
    and r8d, 0xC0
    cmp r8d, 0x80
    jne .u8_err
    and eax, 0x07
    shl eax, 18
    and ecx, 0x3F
    shl ecx, 12
    and r9d, 0x3F
    shl r9d, 6
    and r10d, 0x3F
    or eax, ecx
    or eax, r9d
    or eax, r10d
    # Reject overlong (< 0x10000) and > U+10FFFF
    cmp eax, 0x10000
    jb .u8_err
    cmp eax, 0x10FFFF
    ja .u8_err
    test rdx, rdx
    jz .u8_4_ret
    mov dword ptr [rdx], eax
.u8_4_ret:
    mov rax, 4
    ret

.u8_err:
    mov rax, -1
    ret

# int64_t gs_utf8_validate(const uint8_t *src, uint64_t len)
# Returns codepoint count (>= 0) if valid RFC 3629 UTF-8, or -1 on error.
gs_utf8_validate:
    test rsi, rsi
    jz .u8v_empty
    test rdi, rdi
    jz .u8v_err

    push r12
    push r13
    push r14
    mov r12, rdi            # cursor
    mov r13, rsi            # remaining
    xor r14d, r14d          # codepoint count
.u8v_loop:
    test r13, r13
    jz .u8v_ok
    mov rdi, r12
    mov rsi, r13
    xor edx, edx
    call gs_utf8_decode_one
    test rax, rax
    js .u8v_fail
    add r12, rax
    sub r13, rax
    inc r14
    jmp .u8v_loop
.u8v_ok:
    mov rax, r14
    pop r14
    pop r13
    pop r12
    ret
.u8v_fail:
    mov rax, -1
    pop r14
    pop r13
    pop r12
    ret
.u8v_empty:
    xor eax, eax
    ret
.u8v_err:
    mov rax, -1
    ret

# SemVer struct (40 bytes):
#   [+0]  uint64_t       major
#   [+8]  uint64_t       minor
#   [+16] uint64_t       patch
#   [+24] const uint8_t *pre
#   [+32] uint64_t       pre_len

# Helper: check if byte al is in [0-9A-Za-z-]
# Returns al = 1 if valid ident char, 0 otherwise.
.sv_is_ident_char:
    cmp al, '-'
    je .sv_ic_yes
    cmp al, '0'
    jb .sv_ic_no
    cmp al, '9'
    jbe .sv_ic_yes
    cmp al, 'A'
    jb .sv_ic_no
    cmp al, 'Z'
    jbe .sv_ic_yes
    cmp al, 'a'
    jb .sv_ic_no
    cmp al, 'z'
    jbe .sv_ic_yes
.sv_ic_no:
    xor eax, eax
    ret
.sv_ic_yes:
    mov eax, 1
    ret

# Helper: parse unsigned decimal number at rdi+r8 (bounded by len=rsi) stopping at '.'/'-'/'+'/end.
# Rejects empty, non-digit, leading zero (e.g. "01"), and u64 overflow.
# Returns rax = value, updates r8; sets CF=1 on error (CF=0 on success).
.sv_parse_num:
    cmp r8, rsi
    jae .spn_err
    movzx eax, byte ptr [rdi + r8]
    sub eax, '0'
    cmp eax, 9
    ja .spn_err
    mov r10, rax            # value
    inc r8
    test eax, eax
    jnz .spn_loop
    # First digit was '0': next must be delimiter or end
    cmp r8, rsi
    jae .spn_ok
    movzx ecx, byte ptr [rdi + r8]
    cmp cl, '.'
    je .spn_ok
    cmp cl, '-'
    je .spn_ok
    cmp cl, '+'
    je .spn_ok
    jmp .spn_err            # leading zero!
.spn_loop:
    cmp r8, rsi
    jae .spn_ok
    movzx ecx, byte ptr [rdi + r8]
    cmp cl, '.'
    je .spn_ok
    cmp cl, '-'
    je .spn_ok
    cmp cl, '+'
    je .spn_ok
    sub ecx, '0'
    cmp ecx, 9
    ja .spn_err
    # Check overflow: r10 <= (UINT64_MAX - ecx) / 10
    mov rax, 1844674407370955161
    cmp r10, rax
    ja .spn_err
    jb .spn_mul
    cmp ecx, 5
    ja .spn_err
.spn_mul:
    imul r10, r10, 10
    add r10, rcx
    inc r8
    jmp .spn_loop
.spn_ok:
    mov rax, r10
    clc
    ret
.spn_err:
    stc
    ret

# Helper: validate dot-separated identifiers starting at rdi+r8 until stop_char (cl) or end (rsi).
# If r9d != 0, disallow leading zeros in all-numeric identifiers (prerelease mode).
# Returns CF=0 on success (r8 at stop_char or rsi), CF=1 on error.
.sv_validate_idents:
    push r12
    push r13
    mov r12b, cl            # stop char (e.g. '+' or 0 for none)
    mov r13d, r9d           # reject_leading_zero flag
.svi_ident:
    cmp r8, rsi
    jae .svi_err            # empty identifier!
    xor r10d, r10d          # ident len
    mov r11d, 1             # is_all_digits = 1
    mov rcx, r8             # ident start
.svi_char:
    cmp r8, rsi
    jae .svi_ident_end
    movzx eax, byte ptr [rdi + r8]
    cmp al, '.'
    je .svi_ident_end
    test r12b, r12b
    jz .svi_no_stop
    cmp al, r12b
    je .svi_ident_end
.svi_no_stop:
    # check if digit
    cmp al, '0'
    jb .svi_not_dig
    cmp al, '9'
    jbe .svi_adv
.svi_not_dig:
    xor r11d, r11d
    push rax
    call .sv_is_ident_char
    test eax, eax
    pop rax
    jz .svi_err
.svi_adv:
    inc r10d
    inc r8
    jmp .svi_char
.svi_ident_end:
    test r10d, r10d
    jz .svi_err             # empty identifier
    test r13d, r13d
    jz .svi_chk_next
    test r11d, r11d
    jz .svi_chk_next
    # Numeric prerelease ident: reject leading zero if len > 1 and first char == '0'
    cmp r10d, 1
    jbe .svi_chk_next
    cmp byte ptr [rdi + rcx], '0'
    je .svi_err
.svi_chk_next:
    cmp r8, rsi
    jae .svi_ok
    movzx eax, byte ptr [rdi + r8]
    cmp al, '.'
    jne .svi_ok             # stopped at stop_char
    inc r8
    jmp .svi_ident
.svi_ok:
    clc
    pop r13
    pop r12
    ret
.svi_err:
    stc
    pop r13
    pop r12
    ret

# int64_t gs_semver_parse(const uint8_t *src, uint64_t len, SemVer *out)
# Strict SemVer 2.0.0 parser. Returns 0 on success, -1 on error.
gs_semver_parse:
    test rdi, rdi
    jz .svp_err
    test rdx, rdx
    jz .svp_err
    test rsi, rsi
    jz .svp_err

    xor r8d, r8d            # cursor
    # major
    call .sv_parse_num
    jc .svp_err
    mov [rdx + 0], rax
    cmp r8, rsi
    jae .svp_err
    cmp byte ptr [rdi + r8], '.'
    jne .svp_err
    inc r8

    # minor
    call .sv_parse_num
    jc .svp_err
    mov [rdx + 8], rax
    cmp r8, rsi
    jae .svp_err
    cmp byte ptr [rdi + r8], '.'
    jne .svp_err
    inc r8

    # patch
    call .sv_parse_num
    jc .svp_err
    mov [rdx + 16], rax
    mov qword ptr [rdx + 24], 0
    mov qword ptr [rdx + 32], 0

    cmp r8, rsi
    jae .svp_ok

    # Optional -prerelease
    cmp byte ptr [rdi + r8], '-'
    jne .svp_chk_build
    inc r8
    lea rax, [rdi + r8]
    mov [rdx + 24], rax     # pre start
    mov rcx, r8             # save pre start index
    push rcx
    mov cl, '+'
    mov r9d, 1              # reject leading zero in numeric prerelease idents
    call .sv_validate_idents
    pop rcx
    jc .svp_err
    mov rax, r8
    sub rax, rcx
    mov [rdx + 32], rax     # pre_len

.svp_chk_build:
    cmp r8, rsi
    jae .svp_ok
    cmp byte ptr [rdi + r8], '+'
    jne .svp_err
    inc r8
    xor ecx, ecx            # stop char = none
    xor r9d, r9d            # leading zeros allowed in build metadata
    call .sv_validate_idents
    jc .svp_err
    cmp r8, rsi
    jne .svp_err

.svp_ok:
    xor eax, eax
    ret
.svp_err:
    mov rax, -1
    ret

# Helper: extract next dot-separated ident at (ptr=rsi, len=rdx) from cursor rcx.
# Sets r8=ident_start_ptr, r9=ident_len, r10d=is_all_digits, advances rcx past ident (and '.' if present).
.sv_next_ident:
    lea r8, [rsi + rcx]
    mov r10d, 1
    xor r9d, r9d
.svni_loop:
    cmp rcx, rdx
    jae .svni_done
    movzx eax, byte ptr [rsi + rcx]
    cmp al, '.'
    je .svni_dot
    cmp al, '0'
    jb .svni_alpha
    cmp al, '9'
    jbe .svni_next
.svni_alpha:
    xor r10d, r10d
.svni_next:
    inc r9
    inc rcx
    jmp .svni_loop
.svni_dot:
    inc rcx
.svni_done:
    ret

# int64_t gs_semver_cmp(const SemVer *a, const SemVer *b)
# SemVer 2.0.0 precedence comparator. Returns -1, 0, or 1.
gs_semver_cmp:
    mov rax, [rdi + 0]
    cmp rax, [rsi + 0]
    jb .svc_lt
    ja .svc_gt
    mov rax, [rdi + 8]
    cmp rax, [rsi + 8]
    jb .svc_lt
    ja .svc_gt
    mov rax, [rdi + 16]
    cmp rax, [rsi + 16]
    jb .svc_lt
    ja .svc_gt

    # Compare prerelease presence
    mov r8, [rdi + 32]      # a->pre_len
    mov r9, [rsi + 32]      # b->pre_len
    test r8, r8
    jnz .svc_a_has_pre
    test r9, r9
    jnz .svc_gt             # no pre > has pre
    xor eax, eax
    ret
.svc_a_has_pre:
    test r9, r9
    jz .svc_lt              # has pre < no pre

    # Both have prerelease: compare dot-separated idents
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov r12, rdi            # a
    mov r13, rsi            # b
    xor r14d, r14d          # a cursor
    xor r15d, r15d          # b cursor
.svc_pre_loop:
    mov r8, [r12 + 32]
    mov r9, [r13 + 32]
    cmp r14, r8
    jae .svc_a_end
    cmp r15, r9
    jae .svc_pre_gt         # a has more fields -> a > b

    # Extract a's next ident
    mov rsi, [r12 + 24]
    mov rdx, [r12 + 32]
    mov rcx, r14
    call .sv_next_ident
    mov r14, rcx
    push r8                 # a_ptr
    push r9                 # a_len
    push r10                # a_num

    # Extract b's next ident
    mov rsi, [r13 + 24]
    mov rdx, [r13 + 32]
    mov rcx, r15
    call .sv_next_ident
    mov r15, rcx
    mov r11, r10            # b_num
    pop r10                 # a_num
    pop rbx                 # a_len
    pop rdi                 # a_ptr
    # Now: a=(rdi, rbx, r10), b=(r8, r9, r11)

    cmp r10d, r11d
    je .svc_same_kind
    test r10d, r10d
    jnz .svc_pre_lt         # numeric < non-numeric
    jmp .svc_pre_gt

.svc_same_kind:
    test r10d, r10d
    jz .svc_cmp_lex
    # Both numeric (no leading zeros): longer > shorter, equal len -> lex compare
    cmp rbx, r9
    jb .svc_pre_lt
    ja .svc_pre_gt
.svc_cmp_lex:
    mov rcx, rbx
    cmp r9, rcx
    cmovb rcx, r9           # min len
    xor eax, eax
.svc_lex_loop:
    cmp rax, rcx
    jae .svc_lex_end
    movzx edx, byte ptr [rdi + rax]
    movzx r10d, byte ptr [r8 + rax]
    cmp edx, r10d
    jb .svc_pre_lt
    ja .svc_pre_gt
    inc rax
    jmp .svc_lex_loop
.svc_lex_end:
    cmp rbx, r9
    jb .svc_pre_lt
    ja .svc_pre_gt
    jmp .svc_pre_loop

.svc_a_end:
    cmp r15, [r13 + 32]
    jb .svc_pre_lt          # b has more fields -> a < b
    xor eax, eax
    jmp .svc_pre_done
.svc_pre_lt:
    mov rax, -1
    jmp .svc_pre_done
.svc_pre_gt:
    mov rax, 1
.svc_pre_done:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.svc_lt:
    mov rax, -1
    ret
.svc_gt:
    mov rax, 1
    ret
