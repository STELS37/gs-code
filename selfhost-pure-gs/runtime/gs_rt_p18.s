# Zero-libc pure-GS x86-64 runtime — Phase 18: JSON field lookup & POSIX path normalizer
# SysV AMD64 ABI, Intel syntax, freestanding, zero heap, zero libc.
# Reuses gs_json_skip_value from gs_rt_json.s (no symbol duplication).
.intel_syntax noprefix
.text

.global gs_json_find_field
.global gs_path_normalize

.extern gs_json_skip_value

# Internal helper: skip RFC 8259 whitespace (SP, HTAB, LF, CR) in rdi[r8..rsi-1]
# Advances r8. Clobbers eax.
.jf_ws:
    cmp r8, rsi
    jae .jf_ws_done
    movzx eax, byte ptr [rdi + r8]
    cmp al, 0x20
    je .jf_ws_inc
    cmp al, 0x09
    je .jf_ws_inc
    cmp al, 0x0A
    je .jf_ws_inc
    cmp al, 0x0D
    jne .jf_ws_done
.jf_ws_inc:
    inc r8
    jmp .jf_ws
.jf_ws_done:
    ret

# int64_t gs_json_find_field(const uint8_t *json, uint64_t len, const char *key,
#                            const uint8_t **val_out, uint64_t *vlen_out)
# Looks up top-level field in a JSON object and returns its raw value slice.
# Returns: 1 if found, 0 if not found, -1 on syntax/NULL error, -3/-4 from gs_json_skip_value.
gs_json_find_field:
    test rdi, rdi
    jz .jf_err
    test rdx, rdx
    jz .jf_err
    test rcx, rcx
    jz .jf_err
    test r8, r8
    jz .jf_err

    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15
    sub rsp, 16             # [rsp+0] = pos_io for gs_json_skip_value

    mov r12, rdi            # json ptr
    mov r13, rsi            # json len
    mov r14, rdx            # key (NUL-terminated)
    mov r15, rcx            # val_out
    mov rbp, r8             # vlen_out

    xor r8d, r8d            # cursor
    call .jf_ws
    cmp r8, r13
    jae .jf_fail
    cmp byte ptr [r12 + r8], '{'
    jne .jf_fail
    inc r8
    call .jf_ws
    cmp r8, r13
    jae .jf_fail
    cmp byte ptr [r12 + r8], '}'
    je .jf_notfound

.jf_pair:
    call .jf_ws
    cmp r8, r13
    jae .jf_fail
    cmp byte ptr [r12 + r8], '"'
    jne .jf_fail
    inc r8
    mov r9, r8              # key start inside quotes

    # Scan key until closing '"' (reject unescaped control chars & skip escaped chars)
.jf_kscan:
    cmp r8, r13
    jae .jf_fail
    movzx eax, byte ptr [r12 + r8]
    cmp al, 0x20
    jb .jf_fail
    cmp al, '"'
    je .jf_kend
    cmp al, '\\'
    jne .jf_knext
    inc r8
    cmp r8, r13
    jae .jf_fail
.jf_knext:
    inc r8
    jmp .jf_kscan

.jf_kend:
    mov r10, r8             # key end (before '"')
    sub r10, r9             # key len in JSON
    inc r8                  # consume closing '"'

    # Compare json[r9..r9+r10) against NUL-terminated r14
    lea rsi, [r12 + r9]
    xor ecx, ecx
.jf_kcmp:
    cmp rcx, r10
    jae .jf_kcmp_end
    movzx eax, byte ptr [r14 + rcx]
    test al, al
    jz .jf_nomatch
    cmp al, byte ptr [rsi + rcx]
    jne .jf_nomatch
    inc rcx
    jmp .jf_kcmp
.jf_kcmp_end:
    cmp byte ptr [r14 + rcx], 0
    jne .jf_nomatch
    mov ebx, 1              # matched = 1
    jmp .jf_after_cmp
.jf_nomatch:
    xor ebx, ebx            # matched = 0

.jf_after_cmp:
    call .jf_ws
    cmp r8, r13
    jae .jf_fail
    cmp byte ptr [r12 + r8], ':'
    jne .jf_fail
    inc r8
    call .jf_ws
    cmp r8, r13
    jae .jf_fail

    mov r11, r8             # value start (after leading ws)
    mov [rsp], r8           # pos_io = r8
    mov rdi, r12
    mov rsi, r13
    mov rdx, rsp
    call gs_json_skip_value
    test rax, rax
    js .jf_ret_code         # propagate -1/-3/-4
    mov r8, [rsp]           # pos after value

    test ebx, ebx
    jnz .jf_found

    mov rdi, r12
    mov rsi, r13
    call .jf_ws
    cmp r8, r13
    jae .jf_fail
    movzx eax, byte ptr [r12 + r8]
    cmp al, ','
    je .jf_next_pair
    cmp al, '}'
    je .jf_notfound
    jmp .jf_fail

.jf_next_pair:
    inc r8
    jmp .jf_pair

.jf_found:
    lea rax, [r12 + r11]
    mov [r15], rax          # *val_out
    sub r8, r11
    mov [rbp], r8           # *vlen_out
    mov rax, 1
    jmp .jf_done

.jf_notfound:
    xor eax, eax
    jmp .jf_done

.jf_fail:
    mov rax, -1
.jf_ret_code:
.jf_done:
    add rsp, 16
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret
.jf_err:
    mov rax, -1
    ret

# int64_t gs_path_normalize(const uint8_t *in, uint64_t len, uint8_t *out, uint64_t cap)
# Strict POSIX path normalizer:
# - Rejects NULL in/out (-1), empty path (-1), NUL bytes or control chars <0x20/0x7F (-1).
# - Collapses '//' and removes '.' segments.
# - Resolves '..' safely; rejects any '..' that escapes root (-1).
# - Emits '/' for empty normalized abs path, '.' for empty normalized rel path.
# - Overflow guard returns -5 without writing past cap.
# Returns normalized length (>= 1) on success.
gs_path_normalize:
    test rdi, rdi
    jz .pn_early_err
    test rdx, rdx
    jz .pn_early_err
    test rsi, rsi
    jz .pn_early_err

    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15

    mov r12, rdi            # in ptr
    mov r13, rsi            # in len
    mov r14, rdx            # out ptr
    mov r15, rcx            # out cap

    # Validate no NUL / control bytes anywhere in input
    xor ecx, ecx
.pn_scan:
    cmp rcx, r13
    jae .pn_scan_ok
    movzx eax, byte ptr [r12 + rcx]
    cmp al, 0x20
    jb .pn_err
    cmp al, 0x7F
    je .pn_err
    inc rcx
    jmp .pn_scan
.pn_scan_ok:

    xor ebx, ebx            # is_abs = 0
    xor r8d, r8d            # in_pos = 0
    xor r9d, r9d            # out_pos = 0

    cmp byte ptr [r12], '/'
    jne .pn_loop
    mov ebx, 1              # is_abs = 1
    test r15, r15
    jz .pn_ovf
    mov byte ptr [r14], '/'
    mov r9d, 1

.pn_loop:
    # Skip consecutive '/'
    cmp r8, r13
    jae .pn_finish
    cmp byte ptr [r12 + r8], '/'
    jne .pn_seg_start
    inc r8
    jmp .pn_loop

.pn_seg_start:
    mov r10, r8             # seg_start
.pn_seg_scan:
    cmp r8, r13
    jae .pn_seg_end
    cmp byte ptr [r12 + r8], '/'
    je .pn_seg_end
    inc r8
    jmp .pn_seg_scan
.pn_seg_end:
    mov r11, r8
    sub r11, r10            # seg_len (>= 1)

    # Skip "."
    cmp r11, 1
    jne .pn_chk_dotdot
    cmp byte ptr [r12 + r10], '.'
    je .pn_loop
    jmp .pn_emit

.pn_chk_dotdot:
    # Handle ".."
    cmp r11, 2
    jne .pn_emit
    cmp byte ptr [r12 + r10], '.'
    jne .pn_emit
    cmp byte ptr [r12 + r10 + 1], '.'
    jne .pn_emit

    # Pop previous segment from out[0..r9)
    test ebx, ebx
    jz .pn_pop_rel
    # Absolute: cannot pop when r9 <= 1
    cmp r9, 1
    jbe .pn_err
.pn_pop_abs_loop:
    dec r9
    cmp byte ptr [r14 + r9], '/'
    jne .pn_pop_abs_loop
    # Keep root '/' at index 0
    test r9, r9
    jnz .pn_loop
    mov r9d, 1
    jmp .pn_loop

.pn_pop_rel:
    # Relative: cannot pop when r9 == 0
    test r9, r9
    jz .pn_err
.pn_pop_rel_loop:
    dec r9
    test r9, r9
    jz .pn_loop
    cmp byte ptr [r14 + r9], '/'
    jne .pn_pop_rel_loop
    jmp .pn_loop

.pn_emit:
    # need_sep = (is_abs ? (r9 > 1) : (r9 > 0))
    xor ebp, ebp            # need_sep = 0
    test ebx, ebx
    jz .pn_sep_rel
    cmp r9, 1
    jbe .pn_chk_cap
    mov ebp, 1
    jmp .pn_chk_cap
.pn_sep_rel:
    test r9, r9
    jz .pn_chk_cap
    mov ebp, 1

.pn_chk_cap:
    # Check r15 - r9 >= r11 + ebp without overflow
    mov rax, r15
    sub rax, r9
    lea rcx, [r11 + rbp]
    cmp rax, rcx
    jb .pn_ovf

    test ebp, ebp
    jz .pn_copy
    mov byte ptr [r14 + r9], '/'
    inc r9

.pn_copy:
    lea rdi, [r12 + r10]
    xor ecx, ecx
.pn_copy_loop:
    cmp rcx, r11
    jae .pn_loop
    movzx eax, byte ptr [rdi + rcx]
    mov byte ptr [r14 + r9], al
    inc r9
    inc rcx
    jmp .pn_copy_loop

.pn_finish:
    test r9, r9
    jnz .pn_ok
    test r15, r15
    jz .pn_ovf
    mov byte ptr [r14], '.'
    mov r9d, 1

.pn_ok:
    mov rax, r9
    jmp .pn_done

.pn_ovf:
    mov rax, -5
    jmp .pn_done

.pn_err:
    mov rax, -1
.pn_done:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

.pn_early_err:
    mov rax, -1
    ret
