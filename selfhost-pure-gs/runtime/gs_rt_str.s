.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 RFC 4180 CSV Field Parser/Escaper & ASCII String Helpers
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_str_eq_ci
.global gs_str_starts_with
.global gs_str_ends_with
.global gs_str_find_byte
.global gs_csv_escape_field
.global gs_csv_parse_field

# int64_t gs_str_eq_ci(const uint8_t *a, const uint8_t *b, uint64_t len)
# ASCII case-insensitive equality. Returns 1 if equal, 0 otherwise.
gs_str_eq_ci:
    xor ecx, ecx
.eci_loop:
    cmp rcx, rdx
    jae .eci_yes
    movzx eax, byte ptr [rdi + rcx]
    movzx r8d, byte ptr [rsi + rcx]
    # fold A..Z -> a..z
    cmp al, 'A'
    jb .eci_a_ok
    cmp al, 'Z'
    ja .eci_a_ok
    add al, 32
.eci_a_ok:
    cmp r8b, 'A'
    jb .eci_b_ok
    cmp r8b, 'Z'
    ja .eci_b_ok
    add r8b, 32
.eci_b_ok:
    cmp al, r8b
    jne .eci_no
    inc rcx
    jmp .eci_loop
.eci_yes:
    mov eax, 1
    ret
.eci_no:
    xor eax, eax
    ret

# int64_t gs_str_starts_with(const uint8_t *s, uint64_t slen, const uint8_t *p, uint64_t plen)
gs_str_starts_with:
    cmp rcx, rsi
    ja .ssw_no
    xor r8d, r8d
.ssw_loop:
    cmp r8, rcx
    jae .ssw_yes
    mov al, byte ptr [rdi + r8]
    cmp al, byte ptr [rdx + r8]
    jne .ssw_no
    inc r8
    jmp .ssw_loop
.ssw_yes:
    mov eax, 1
    ret
.ssw_no:
    xor eax, eax
    ret

# int64_t gs_str_ends_with(const uint8_t *s, uint64_t slen, const uint8_t *suf, uint64_t suflen)
gs_str_ends_with:
    cmp rcx, rsi
    ja .sew_no
    sub rsi, rcx
    lea rdi, [rdi + rsi]
    xor r8d, r8d
.sew_loop:
    cmp r8, rcx
    jae .sew_yes
    mov al, byte ptr [rdi + r8]
    cmp al, byte ptr [rdx + r8]
    jne .sew_no
    inc r8
    jmp .sew_loop
.sew_yes:
    mov eax, 1
    ret
.sew_no:
    xor eax, eax
    ret

# int64_t gs_str_find_byte(const uint8_t *s, uint64_t slen, uint8_t needle)
# Returns 0-based index of first match, or -1 if not found.
gs_str_find_byte:
    xor ecx, ecx
.sfb_loop:
    cmp rcx, rsi
    jae .sfb_none
    cmp byte ptr [rdi + rcx], dl
    je .sfb_found
    inc rcx
    jmp .sfb_loop
.sfb_found:
    mov rax, rcx
    ret
.sfb_none:
    mov rax, -1
    ret

# int64_t gs_csv_escape_field(const uint8_t *src, uint64_t src_len, uint8_t *out, uint64_t cap)
# RFC 4180 bounded CSV field escaper.
# Quotes iff field contains ',', '"', '\r', or '\n'; doubles '"' inside quotes.
# Returns output length on success, -1 on NULL out / invalid args, -5 on cap overflow.
gs_csv_escape_field:
    test rdx, rdx
    jz .ce_einval
    test rsi, rsi
    jz .ce_empty
    test rdi, rdi
    jz .ce_einval

    # Scan to check if quoting is required (r8 = 0/1)
    xor r8d, r8d
    xor r9d, r9d
.ce_scan:
    cmp r9, rsi
    jae .ce_scan_done
    movzx eax, byte ptr [rdi + r9]
    cmp al, ','
    je .ce_need_q
    cmp al, '"'
    je .ce_need_q
    cmp al, 13
    je .ce_need_q
    cmp al, 10
    je .ce_need_q
    inc r9
    jmp .ce_scan
.ce_need_q:
    mov r8d, 1
.ce_scan_done:
    test r8d, r8d
    jnz .ce_quoted

    # Unquoted copy
    cmp rsi, rcx
    ja .ce_ovf
    xor r9d, r9d
.ce_raw_loop:
    cmp r9, rsi
    jae .ce_raw_done
    mov al, byte ptr [rdi + r9]
    mov [rdx + r9], al
    inc r9
    jmp .ce_raw_loop
.ce_raw_done:
    mov rax, rsi
    ret

.ce_quoted:
    # Need at least 2 bytes for opening and closing quotes
    cmp rcx, 2
    jb .ce_ovf
    mov byte ptr [rdx], '"'
    mov r10, 1              # out pos
    xor r9d, r9d            # src idx
.ce_q_loop:
    cmp r9, rsi
    jae .ce_q_end
    mov al, byte ptr [rdi + r9]
    cmp al, '"'
    je .ce_q_dquote
    # need 1 byte for char + 1 byte reserved for closing quote
    lea r11, [r10 + 2]
    cmp r11, rcx
    ja .ce_ovf
    mov [rdx + r10], al
    inc r10
    inc r9
    jmp .ce_q_loop
.ce_q_dquote:
    # need 2 bytes for "" + 1 byte reserved for closing quote
    lea r11, [r10 + 3]
    cmp r11, rcx
    ja .ce_ovf
    mov byte ptr [rdx + r10], '"'
    mov byte ptr [rdx + r10 + 1], '"'
    add r10, 2
    inc r9
    jmp .ce_q_loop
.ce_q_end:
    mov byte ptr [rdx + r10], '"'
    inc r10
    mov rax, r10
    ret

.ce_empty:
    xor eax, eax
    ret
.ce_ovf:
    mov rax, -5
    ret
.ce_einval:
    mov rax, -1
    ret

# int64_t gs_csv_parse_field(const uint8_t *src, uint64_t src_len,
#                            uint64_t *consumed, uint8_t *out, uint64_t cap)
# RFC 4180 bounded CSV field parser starting at src[0].
# Stops BEFORE delimiter (',', '\r', '\n', or EOF). Stores bytes consumed in *consumed.
# Returns unescaped byte count written to out, -1 malformed/NULL, -5 cap overflow.
gs_csv_parse_field:
    test rdx, rdx
    jz .cp_no_c0
    mov qword ptr [rdx], 0
.cp_no_c0:
    test rcx, rcx
    jz .cp_einval
    test rsi, rsi
    jz .cp_empty
    test rdi, rdi
    jz .cp_einval

    cmp byte ptr [rdi], '"'
    je .cp_quoted

    # Unquoted field: read until ',', '\r', '\n', or EOF; reject bare '"'
    xor r9d, r9d            # idx / out len
.cp_uq_loop:
    cmp r9, rsi
    jae .cp_uq_done
    movzx eax, byte ptr [rdi + r9]
    cmp al, ','
    je .cp_uq_done
    cmp al, 13
    je .cp_uq_done
    cmp al, 10
    je .cp_uq_done
    cmp al, '"'
    je .cp_einval
    cmp r9, r8
    jae .cp_ovf
    mov [rcx + r9], al
    inc r9
    jmp .cp_uq_loop
.cp_uq_done:
    test rdx, rdx
    jz .cp_uq_ret
    mov [rdx], r9
.cp_uq_ret:
    mov rax, r9
    ret

.cp_quoted:
    mov r9, 1               # src idx (past opening '"')
    xor r10d, r10d          # out pos
.cp_q_loop:
    cmp r9, rsi
    jae .cp_einval          # unterminated quoted field
    movzx eax, byte ptr [rdi + r9]
    cmp al, '"'
    je .cp_q_quote
    cmp r10, r8
    jae .cp_ovf
    mov [rcx + r10], al
    inc r10
    inc r9
    jmp .cp_q_loop

.cp_q_quote:
    inc r9                  # consume '"'
    cmp r9, rsi
    jae .cp_q_done          # EOF after closing '"'
    movzx eax, byte ptr [rdi + r9]
    cmp al, '"'
    je .cp_q_escaped
    cmp al, ','
    je .cp_q_done
    cmp al, 13
    je .cp_q_done
    cmp al, 10
    je .cp_q_done
    jmp .cp_einval          # junk after closing '"'

.cp_q_escaped:
    # Doubled quote "" -> single '"'
    cmp r10, r8
    jae .cp_ovf
    mov byte ptr [rcx + r10], '"'
    inc r10
    inc r9                  # consume second '"'
    jmp .cp_q_loop

.cp_q_done:
    test rdx, rdx
    jz .cp_q_ret
    mov [rdx], r9
.cp_q_ret:
    mov rax, r10
    ret

.cp_empty:
    xor eax, eax
    ret
.cp_ovf:
    mov rax, -5
    ret
.cp_einval:
    mov rax, -1
    ret
