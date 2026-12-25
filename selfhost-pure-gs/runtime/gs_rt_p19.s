# Zero-libc pure-GS x86-64 runtime — Phase 19: non-backtracking glob matcher & .env/INI line parser
# SysV AMD64 ABI, Intel syntax, freestanding, zero heap, zero libc, zero recursion.
.intel_syntax noprefix
.text

.global gs_glob_match
.global gs_env_parse_line

# int64_t gs_glob_match(const uint8_t *pat, uint64_t plen,
#                       const uint8_t *str, uint64_t slen)
# Non-backtracking two-pointer glob matcher ('*' = 0+ any byte, '?' = 1 any byte).
# Worst-case O(plen * slen), O(1) space, zero recursion, zero ReDoS/exponential blowup.
# Returns: 1 match, 0 no match, -1 if pat == NULL or str == NULL.
gs_glob_match:
    test rdi, rdi
    jz .gm_err
    test rdx, rdx
    jz .gm_err

    xor r8d, r8d            # pi = 0
    xor r9d, r9d            # si = 0
    mov r10, -1             # star_pi = UINT64_MAX (none)
    xor r11d, r11d          # star_si = 0

.gm_loop:
    cmp r9, rcx
    jae .gm_tail

    cmp r8, rsi
    jae .gm_backtrack

    movzx eax, byte ptr [rdi + r8]
    cmp al, '?'
    je .gm_advance_both
    cmp al, '*'
    je .gm_star
    cmp al, byte ptr [rdx + r9]
    je .gm_advance_both

.gm_backtrack:
    cmp r10, -1
    je .gm_nomatch
    lea r8, [r10 + 1]       # pi = star_pi + 1
    inc r11                 # star_si++
    mov r9, r11             # si = star_si
    jmp .gm_loop

.gm_advance_both:
    inc r8
    inc r9
    jmp .gm_loop

.gm_star:
    mov r10, r8             # star_pi = pi
    mov r11, r9             # star_si = si
    inc r8                  # pi++
    jmp .gm_loop

.gm_tail:
    cmp r8, rsi
    jae .gm_done
    cmp byte ptr [rdi + r8], '*'
    jne .gm_nomatch
    inc r8
    jmp .gm_tail

.gm_done:
    mov rax, 1
    ret

.gm_nomatch:
    xor eax, eax
    ret

.gm_err:
    mov rax, -1
    ret

# int64_t gs_env_parse_line(const uint8_t *line, uint64_t len,
#                           uint8_t *kout, uint64_t kcap,
#                           uint8_t *vout, uint64_t vcap,
#                           uint64_t *klen_out, uint64_t *vlen_out)
# Strict .env / INI line parser:
# - Skips blank lines and '#' comment lines (returns 0, *klen_out=0, *vlen_out=0).
# - Strips optional leading "export " prefix.
# - Validates POSIX env key: [A-Za-z_][A-Za-z0-9_]*, must have '='.
# - Supports single quotes (literal), double quotes (escapes: \", \\, \n, \r, \t),
#   and unquoted values (stops before whitespace+'#' inline comment, trims trailing SP/HTAB).
# - Rejects NULL ptrs (-1), control chars <0x20 (except HTAB/trailing CR) or 0x7F (-1),
#   bad escapes/unterminated quotes/trailing garbage (-1), overflow (-5).
# Returns: 1 parsed key=value, 0 blank/comment, -1 syntax/NULL error, -5 buffer overflow.
gs_env_parse_line:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15

    # Stack layout: 6 pushes = 48 bytes -> klen_out=[rsp+56], vlen_out=[rsp+64]
    mov r10, [rsp + 56]     # klen_out
    mov r11, [rsp + 64]     # vlen_out
    test rdi, rdi
    jz .ep_err
    test rdx, rdx
    jz .ep_err
    test r8, r8
    jz .ep_err
    test r10, r10
    jz .ep_err
    test r11, r11
    jz .ep_err

    mov r12, rdi            # line ptr
    mov r13, rsi            # line len
    mov r14, rdx            # kout ptr
    mov r15, rcx            # kcap
    mov rbx, r8             # vout ptr
    mov rbp, r9             # vcap

    # Trim trailing CR (0x0D) once if present
    test r13, r13
    jz .ep_skip
    cmp byte ptr [r12 + r13 - 1], 0x0D
    jne .ep_ctrl_scan
    dec r13

.ep_ctrl_scan:
    # Reject NUL / control chars <0x20 (except 0x09 HTAB) / 0x7F
    xor ecx, ecx
.ep_ctrl_loop:
    cmp rcx, r13
    jae .ep_ctrl_ok
    movzx eax, byte ptr [r12 + rcx]
    cmp al, 0x09
    je .ep_ctrl_next
    cmp al, 0x20
    jb .ep_err
    cmp al, 0x7F
    je .ep_err
.ep_ctrl_next:
    inc rcx
    jmp .ep_ctrl_loop
.ep_ctrl_ok:

    # Skip leading SP / HTAB
    xor r8d, r8d            # cursor pos
.ep_lws:
    cmp r8, r13
    jae .ep_skip
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x20
    je .ep_lws_inc
    cmp al, 0x09
    jne .ep_lws_done
.ep_lws_inc:
    inc r8
    jmp .ep_lws
.ep_lws_done:
    cmp byte ptr [r12 + r8], '#'
    je .ep_skip

    # Optional leading "export" followed by 1+ SP/HTAB
    mov rax, r13
    sub rax, r8
    cmp rax, 7
    jb .ep_key_start
    cmp dword ptr [r12 + r8], 0x6F707865     # "expo"
    jne .ep_key_start
    cmp word ptr [r12 + r8 + 4], 0x7472      # "rt"
    jne .ep_key_start
    movzx eax, byte ptr [r12 + r8 + 6]
    cmp al, 0x20
    je .ep_strip_export
    cmp al, 0x09
    jne .ep_key_start
.ep_strip_export:
    add r8, 6
.ep_exp_ws:
    cmp r8, r13
    jae .ep_err
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x20
    je .ep_exp_ws_inc
    cmp al, 0x09
    jne .ep_key_start
.ep_exp_ws_inc:
    inc r8
    jmp .ep_exp_ws

.ep_key_start:
    cmp r8, r13
    jae .ep_err
    # First key char must be [A-Za-z_]
    movzx eax, byte ptr [r12 + r8]
    cmp al, '_'
    je .ep_kfirst_ok
    mov edx, eax
    or edx, 0x20
    sub edx, 'a'
    cmp edx, 26
    jae .ep_err
.ep_kfirst_ok:
    mov r9, r8              # kstart = r8
    inc r8

.ep_kscan:
    cmp r8, r13
    jae .ep_err             # missing '='
    movzx eax, byte ptr [r12 + r8]
    cmp al, '='
    je .ep_kend
    cmp al, '_'
    je .ep_knext
    mov edx, eax
    sub edx, '0'
    cmp edx, 10
    jb .ep_knext
    mov edx, eax
    or edx, 0x20
    sub edx, 'a'
    cmp edx, 26
    jae .ep_err
.ep_knext:
    inc r8
    jmp .ep_kscan

.ep_kend:
    mov rcx, r8             # kend = r8
    sub rcx, r9             # klen
    cmp rcx, r15
    ja .ep_ovf

    # Copy key into kout[0..klen)
    lea rdi, [r12 + r9]
    xor esi, esi
.ep_kcopy:
    cmp rsi, rcx
    jae .ep_kcopy_done
    movzx eax, byte ptr [rdi + rsi]
    mov byte ptr [r14 + rsi], al
    inc rsi
    jmp .ep_kcopy
.ep_kcopy_done:
    mov r15, rcx            # r15 = klen (kcap no longer needed)
    inc r8                  # consume '='

    # Value parsing
    cmp r8, r13
    jae .ep_vempty
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x27            # single quote '\''
    je .ep_squote
    cmp al, '"'             # double quote '"'
    je .ep_dquote
    jmp .ep_unquoted

.ep_vempty:
    xor r9d, r9d            # vlen = 0
    jmp .ep_ok

# Single-quoted literal value (no escape processing)
.ep_squote:
    inc r8                  # skip opening '\''
    mov r9, r8              # vstart
.ep_sq_scan:
    cmp r8, r13
    jae .ep_err             # unterminated '\''
    cmp byte ptr [r12 + r8], 0x27
    je .ep_sq_end
    inc r8
    jmp .ep_sq_scan
.ep_sq_end:
    mov rcx, r8
    sub rcx, r9             # vlen
    cmp rcx, rbp
    ja .ep_ovf
    lea rdi, [r12 + r9]
    xor esi, esi
.ep_sq_copy:
    cmp rsi, rcx
    jae .ep_sq_after
    movzx eax, byte ptr [rdi + rsi]
    mov byte ptr [rbx + rsi], al
    inc rsi
    jmp .ep_sq_copy
.ep_sq_after:
    mov r9, rcx             # r9 = vlen
    inc r8                  # consume closing '\''
    jmp .ep_trail_check

# Double-quoted value with strict escape handling (\", \\, \n, \r, \t)
.ep_dquote:
    inc r8                  # skip opening '"'
    xor r9d, r9d            # vlen = 0
.ep_dq_scan:
    cmp r8, r13
    jae .ep_err             # unterminated '"'
    movzx eax, byte ptr [r12 + r8]
    cmp al, '"'
    je .ep_dq_end
    cmp al, '\\'
    jne .ep_dq_put
    inc r8
    cmp r8, r13
    jae .ep_err             # trailing backslash
    movzx eax, byte ptr [r12 + r8]
    cmp al, '"'
    je .ep_dq_put
    cmp al, '\\'
    je .ep_dq_put
    cmp al, 'n'
    je .ep_dq_n
    cmp al, 'r'
    je .ep_dq_r
    cmp al, 't'
    je .ep_dq_t
    jmp .ep_err             # invalid escape sequence
.ep_dq_n:
    mov al, 0x0A
    jmp .ep_dq_put
.ep_dq_r:
    mov al, 0x0D
    jmp .ep_dq_put
.ep_dq_t:
    mov al, 0x09
.ep_dq_put:
    cmp r9, rbp
    jae .ep_ovf
    mov byte ptr [rbx + r9], al
    inc r9
    inc r8
    jmp .ep_dq_scan
.ep_dq_end:
    inc r8                  # consume closing '"'
    jmp .ep_trail_check

# Verify only SP/HTAB or "# comment" after closing quote
.ep_trail_check:
    cmp r8, r13
    jae .ep_ok
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x20
    je .ep_tc_inc
    cmp al, 0x09
    je .ep_tc_inc
    cmp al, '#'
    je .ep_ok
    jmp .ep_err
.ep_tc_inc:
    inc r8
    jmp .ep_trail_check

# Unquoted value: stop before whitespace + '#', trim trailing SP/HTAB
.ep_unquoted:
    mov r9, r8              # vstart = r8
    mov rcx, r13            # vend = line_len
    mov rsi, r8             # scan ptr
.ep_uq_scan:
    cmp rsi, r13
    jae .ep_uq_trim
    movzx eax, byte ptr [r12 + rsi]
    cmp al, '#'
    jne .ep_uq_next
    cmp rsi, r9
    je .ep_uq_cut
    movzx edx, byte ptr [r12 + rsi - 1]
    cmp dl, 0x20
    je .ep_uq_cut
    cmp dl, 0x09
    je .ep_uq_cut
    jmp .ep_uq_next
.ep_uq_cut:
    mov rcx, rsi
    jmp .ep_uq_trim
.ep_uq_next:
    inc rsi
    jmp .ep_uq_scan

.ep_uq_trim:
    cmp rcx, r9
    jbe .ep_uq_len
    movzx eax, byte ptr [r12 + rcx - 1]
    cmp al, 0x20
    je .ep_uq_dec
    cmp al, 0x09
    jne .ep_uq_len
.ep_uq_dec:
    dec rcx
    jmp .ep_uq_trim

.ep_uq_len:
    sub rcx, r9             # vlen
    cmp rcx, rbp
    ja .ep_ovf
    lea rdi, [r12 + r9]
    xor esi, esi
.ep_uq_copy:
    cmp rsi, rcx
    jae .ep_uq_done
    movzx eax, byte ptr [rdi + rsi]
    mov byte ptr [rbx + rsi], al
    inc rsi
    jmp .ep_uq_copy
.ep_uq_done:
    mov r9, rcx             # r9 = vlen

.ep_ok:
    mov [r10], r15          # *klen_out = klen
    mov [r11], r9           # *vlen_out = vlen
    mov rax, 1
    jmp .ep_done

.ep_skip:
    mov qword ptr [r10], 0
    mov qword ptr [r11], 0
    xor eax, eax
    jmp .ep_done

.ep_ovf:
    mov rax, -5
    jmp .ep_done

.ep_err:
    mov rax, -1
.ep_done:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret
