.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 Bounded KEY=VALUE Config Parser & RFC 4648 Base64URL (No Padding)
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_kv_parse_line
.global gs_b64url_encode
.global gs_b64url_decode

# Arena layout: [0]=base, [8]=cap, [16]=pos
# int64_t gs_kv_parse_line(const uint8_t *line, uint64_t len, Arena *key_out, Arena *val_out)
# Returns: 1 = parsed KEY=VALUE, 0 = blank/comment skipped, -1 = malformed/NULL/ctrl, -5 = overflow.
gs_kv_parse_line:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15

    test rdx, rdx
    jz .kv_err
    test rcx, rcx
    jz .kv_err
    mov qword ptr [rdx + 16], 0
    mov qword ptr [rcx + 16], 0
    test rsi, rsi
    jz .kv_skip
    test rdi, rdi
    jz .kv_err

    mov r12, rdi            # line
    mov r13, rsi            # len
    mov r14, rdx            # key_out
    mov r15, rcx            # val_out

    # Trim trailing \r, \n, ' ', '\t'
.kv_rtrim:
    test r13, r13
    jz .kv_skip
    movzx eax, byte ptr [r12 + r13 - 1]
    cmp al, 10
    je .kv_rtrim_dec
    cmp al, 13
    je .kv_rtrim_dec
    cmp al, ' '
    je .kv_rtrim_dec
    cmp al, 9
    je .kv_rtrim_dec
    jmp .kv_ltrim_init
.kv_rtrim_dec:
    dec r13
    jmp .kv_rtrim

    # Trim leading ' ', '\t'
.kv_ltrim_init:
    xor ebx, ebx            # start = 0
.kv_ltrim:
    cmp rbx, r13
    jae .kv_skip
    movzx eax, byte ptr [r12 + rbx]
    cmp al, ' '
    je .kv_ltrim_inc
    cmp al, 9
    je .kv_ltrim_inc
    jmp .kv_chk_comment
.kv_ltrim_inc:
    inc rbx
    jmp .kv_ltrim

.kv_chk_comment:
    cmp byte ptr [r12 + rbx], '#'
    je .kv_skip

    # Reject control chars (except \t) and DEL across remaining [rbx, r13)
    mov r8, rbx
.kv_ctrl_scan:
    cmp r8, r13
    jae .kv_find_eq
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x7f
    je .kv_err
    cmp al, 0x20
    jae .kv_ctrl_ok
    cmp al, 9               # allow tab
    jne .kv_err
.kv_ctrl_ok:
    inc r8
    jmp .kv_ctrl_scan

    # Find '=' starting at rbx
.kv_find_eq:
    mov r8, rbx
.kv_eq_loop:
    cmp r8, r13
    jae .kv_err             # missing '='
    cmp byte ptr [r12 + r8], '='
    je .kv_eq_found
    inc r8
    jmp .kv_eq_loop

.kv_eq_found:
    # Key is [rbx, key_end) where trailing space/tab before '=' are trimmed
    mov r9, r8              # key_end = eq_pos
.kv_k_rtrim:
    cmp r9, rbx
    jbe .kv_k_done
    movzx eax, byte ptr [r12 + r9 - 1]
    cmp al, ' '
    je .kv_k_dec
    cmp al, 9
    je .kv_k_dec
    jmp .kv_k_done
.kv_k_dec:
    dec r9
    jmp .kv_k_rtrim
.kv_k_done:
    mov r10, r9
    sub r10, rbx            # key_len
    test r10, r10
    jz .kv_err              # empty key

    # Check key_out capacity & base
    cmp qword ptr [r14], 0
    jz .kv_err
    cmp r10, qword ptr [r14 + 8]
    ja .kv_ovf

    # Copy key
    mov rdi, [r14]
    lea rsi, [r12 + rbx]
    mov rcx, r10
    rep movsb
    mov [r14 + 16], r10

    # Value starts after '=', skip leading space/tab
    lea rbx, [r8 + 1]
.kv_v_ltrim:
    cmp rbx, r13
    jae .kv_v_empty
    movzx eax, byte ptr [r12 + rbx]
    cmp al, ' '
    je .kv_v_linc
    cmp al, 9
    je .kv_v_linc
    jmp .kv_v_parse
.kv_v_linc:
    inc rbx
    jmp .kv_v_ltrim

.kv_v_empty:
    mov eax, 1
    jmp .kv_ret

.kv_v_parse:
    movzx eax, byte ptr [r12 + rbx]
    cmp al, '"'
    je .kv_v_quoted
    cmp al, 39              # '\''
    je .kv_v_quoted

    # Unquoted value: [rbx, r13) (trailing ws already trimmed)
    mov r10, r13
    sub r10, rbx
    cmp qword ptr [r15], 0
    jz .kv_err
    cmp r10, qword ptr [r15 + 8]
    ja .kv_ovf
    mov rdi, [r15]
    lea rsi, [r12 + rbx]
    mov rcx, r10
    rep movsb
    mov [r15 + 16], r10
    mov eax, 1
    jmp .kv_ret

.kv_v_quoted:
    # al = quote char; last byte of trimmed line must be matching quote
    mov r9b, al
    inc rbx                 # past opening quote
    cmp rbx, r13
    jae .kv_err             # unterminated quote (single quote char)
    dec r13                 # index of closing char
    cmp byte ptr [r12 + r13], r9b
    jne .kv_err             # unterminated quote or trailing junk
    # Copy [rbx, r13)
    mov r10, r13
    sub r10, rbx
    test r10, r10
    jz .kv_v_empty
    cmp qword ptr [r15], 0
    jz .kv_err
    cmp r10, qword ptr [r15 + 8]
    ja .kv_ovf
    mov rdi, [r15]
    lea rsi, [r12 + rbx]
    mov rcx, r10
    rep movsb
    mov [r15 + 16], r10
    mov eax, 1
    jmp .kv_ret

.kv_skip:
    xor eax, eax
    jmp .kv_ret
.kv_ovf:
    mov rax, -5
    jmp .kv_ret
.kv_err:
    mov rax, -1
.kv_ret:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

# int64_t gs_b64url_encode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap)
# RFC 4648 Section 5 Base64URL encoder without '=' padding.
# Returns output length on success, -1 NULL dst, -5 cap overflow.
gs_b64url_encode:
    push rbx
    push r12
    push r13
    push r14

    test rdx, rdx
    jz .bue_err
    mov r12, rdi            # src
    mov r13, rsi            # len
    mov r14, rdx            # dst
    mov r10, rcx            # cap

    # Compute exact output length: (len/3)*4 + (rem ? rem+1 : 0)
    mov rax, r13
    xor edx, edx
    mov ecx, 3
    div rcx                 # rax=q, rdx=rem
    lea r11, [rax * 4]
    test rdx, rdx
    jz .bue_chk_cap
    lea r11, [r11 + rdx + 1]
.bue_chk_cap:
    cmp r11, r10
    ja .bue_ovf

    lea r8, [rip + b64url_alpha]
    xor ecx, ecx            # src idx
    xor r9d, r9d            # dst idx
.bue_loop:
    mov rax, r13
    sub rax, rcx
    jz .bue_done
    cmp rax, 3
    jb .bue_tail
    movzx eax, byte ptr [r12 + rcx]
    shl eax, 16
    movzx ebx, byte ptr [r12 + rcx + 1]
    shl ebx, 8
    or eax, ebx
    movzx ebx, byte ptr [r12 + rcx + 2]
    or eax, ebx
    add rcx, 3

    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9], bl
    mov ebx, eax
    shr ebx, 12
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9 + 1], bl
    mov ebx, eax
    shr ebx, 6
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9 + 2], bl
    and eax, 63
    mov al, [r8 + rax]
    mov [r14 + r9 + 3], al
    add r9, 4
    jmp .bue_loop

.bue_tail:
    cmp rax, 1
    je .bue_one
    # 2 bytes left -> 3 chars
    movzx eax, byte ptr [r12 + rcx]
    shl eax, 16
    movzx ebx, byte ptr [r12 + rcx + 1]
    shl ebx, 8
    or eax, ebx
    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9], bl
    mov ebx, eax
    shr ebx, 12
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9 + 1], bl
    shr eax, 6
    and eax, 63
    mov al, [r8 + rax]
    mov [r14 + r9 + 2], al
    add r9, 3
    jmp .bue_done

.bue_one:
    # 1 byte left -> 2 chars
    movzx eax, byte ptr [r12 + rcx]
    shl eax, 16
    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [r14 + r9], bl
    shr eax, 12
    and eax, 63
    mov al, [r8 + rax]
    mov [r14 + r9 + 1], al
    add r9, 2

.bue_done:
    mov rax, r9
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.bue_ovf:
    mov rax, -5
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.bue_err:
    mov rax, -1
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_b64url_decode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap)
# Strict RFC 4648 Section 5 Base64URL decoder without '=' padding.
# Rejects len%4==1, '=', '+', '/', whitespace, or any non-base64url byte (-1).
# Returns decoded byte count on success, -5 on cap overflow.
gs_b64url_decode:
    push rbx
    push r12
    push r13
    push r14

    test rdx, rdx
    jz .bud_err
    mov r12, rdi            # src
    mov r13, rsi            # len
    mov r14, rdx            # dst
    mov r10, rcx            # cap

    # Reject rem == 1
    mov rax, r13
    and eax, 3
    cmp eax, 1
    je .bud_err

    # Exact output length: (len/4)*3 + (rem ? rem-1 : 0)
    mov r11, r13
    shr r11, 2
    imul r11, r11, 3
    test eax, eax
    jz .bud_chk_cap
    lea r11, [r11 + rax - 1]
.bud_chk_cap:
    cmp r11, r10
    ja .bud_ovf

    test r13, r13
    jz .bud_empty

    xor ecx, ecx            # src idx
    xor r9d, r9d            # dst idx
.bud_loop:
    mov rax, r13
    sub rax, rcx
    jz .bud_done
    cmp rax, 4
    jb .bud_tail

    movzx eax, byte ptr [r12 + rcx]
    call .b64u_val
    test eax, eax
    js .bud_err
    mov ebx, eax
    shl ebx, 18

    movzx eax, byte ptr [r12 + rcx + 1]
    call .b64u_val
    test eax, eax
    js .bud_err
    shl eax, 12
    or ebx, eax

    movzx eax, byte ptr [r12 + rcx + 2]
    call .b64u_val
    test eax, eax
    js .bud_err
    shl eax, 6
    or ebx, eax

    movzx eax, byte ptr [r12 + rcx + 3]
    call .b64u_val
    test eax, eax
    js .bud_err
    or ebx, eax

    mov eax, ebx
    shr eax, 16
    mov [r14 + r9], al
    mov eax, ebx
    shr eax, 8
    mov [r14 + r9 + 1], al
    mov [r14 + r9 + 2], bl
    add r9, 3
    add rcx, 4
    jmp .bud_loop

.bud_tail:
    cmp rax, 2
    je .bud_two
    # 3 chars -> 2 bytes
    movzx eax, byte ptr [r12 + rcx]
    call .b64u_val
    test eax, eax
    js .bud_err
    mov ebx, eax
    shl ebx, 18
    movzx eax, byte ptr [r12 + rcx + 1]
    call .b64u_val
    test eax, eax
    js .bud_err
    shl eax, 12
    or ebx, eax
    movzx eax, byte ptr [r12 + rcx + 2]
    call .b64u_val
    test eax, eax
    js .bud_err
    shl eax, 6
    or ebx, eax
    mov eax, ebx
    shr eax, 16
    mov [r14 + r9], al
    mov eax, ebx
    shr eax, 8
    mov [r14 + r9 + 1], al
    add r9, 2
    jmp .bud_done

.bud_two:
    # 2 chars -> 1 byte
    movzx eax, byte ptr [r12 + rcx]
    call .b64u_val
    test eax, eax
    js .bud_err
    mov ebx, eax
    shl ebx, 18
    movzx eax, byte ptr [r12 + rcx + 1]
    call .b64u_val
    test eax, eax
    js .bud_err
    shl eax, 12
    or ebx, eax
    shr ebx, 16
    mov [r14 + r9], bl
    inc r9

.bud_done:
    mov rax, r9
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.bud_empty:
    xor eax, eax
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.bud_ovf:
    mov rax, -5
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.bud_err:
    mov rax, -1
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.b64u_val:
    cmp al, 'A'
    jb .buv_chk_num
    cmp al, 'Z'
    jbe .buv_upper
    cmp al, '_'
    je .buv_under
    cmp al, 'a'
    jb .buv_bad
    cmp al, 'z'
    jbe .buv_lower
    jmp .buv_bad
.buv_upper:
    sub eax, 65
    ret
.buv_lower:
    sub eax, 71
    ret
.buv_chk_num:
    cmp al, '-'
    je .buv_dash
    cmp al, '0'
    jb .buv_bad
    cmp al, '9'
    ja .buv_bad
    add eax, 4
    ret
.buv_dash:
    mov eax, 62
    ret
.buv_under:
    mov eax, 63
    ret
.buv_bad:
    mov eax, -1
    ret

.section .rodata
b64url_alpha:
    .ascii "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
