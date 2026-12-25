.intel_syntax noprefix
.text

# Zero-libc Strict JSON Parser (fail-closed on duplicate keys) + Canonical Serializer
#
# Error codes:
#   0  = OK
#  -1  = Unexpected EOF / invalid syntax
#  -2  = Duplicate object key (fail-closed)
#  -3  = Max nesting depth exceeded (> 32)
#  -4  = Unescaped control char (< 0x20) or invalid escape sequence
#  -5  = Trailing non-whitespace garbage after root value
#  -6  = Arena overflow during serialization / key tracking
#  -7  = Object key count exceeded (> 4096 keys per object)
#
# Uses caller-supplied bounded Arena (24B) for temporary key spans during duplicate check.
# Key span record = 16 bytes { const uint8_t *ptr; uint64_t len; }

.global gs_json_validate_strict
.global gs_json_emit_str
.global gs_json_escape_str
.global gs_json_emit_kv_str
.global gs_json_emit_kv_i64
.global gs_json_parse_i64
.global gs_json_unescape_str
.global gs_json_skip_value
.global gs_json_emit_kv_bool
.global gs_json_emit_kv_null

.extern gs_arena_append_bytes
.extern gs_arena_append_u8
.extern gs_arena_append_i64_dec
.extern gs_slice_eq

# int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, Arena *scratch)
# Validates strict RFC 8259 JSON with fail-closed duplicate-key rejection.
gs_json_validate_strict:
    push rbx
    push r12
    push r13
    push r14
    push r15
    sub rsp, 16
    mov r12, rdi            # base
    mov r13, rsi            # len
    mov r14, rdx            # scratch Arena*
    xor r15d, r15d          # pos = 0
    xor ebx, ebx            # depth = 0
    mov qword ptr [r14 + 16], 0 # reset scratch arena

    call .j_skip_ws
    call .j_parse_value
    test rax, rax
    jnz .jvs_ret
    call .j_skip_ws
    cmp r15, r13
    je .jvs_ok
    mov rax, -5             # trailing garbage
    jmp .jvs_ret
.jvs_ok:
    xor eax, eax
.jvs_ret:
    add rsp, 16
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# internal: advance r15 over ASCII whitespace (space, tab, LF, CR)
.j_skip_ws:
.jsw_loop:
    cmp r15, r13
    jge .jsw_done
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x20
    je .jsw_adv
    cmp al, 0x09
    je .jsw_adv
    cmp al, 0x0A
    je .jsw_adv
    cmp al, 0x0D
    je .jsw_adv
    jmp .jsw_done
.jsw_adv:
    inc r15
    jmp .jsw_loop
.jsw_done:
    ret

# internal: parse one strict JSON value; returns 0 or negative error code
.j_parse_value:
    cmp r15, r13
    jge .jpv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x7B            # '{'
    je .j_parse_object
    cmp al, 0x5B            # '['
    je .j_parse_array
    cmp al, 0x22            # '"'
    je .j_parse_string_val
    cmp al, 0x74            # 't' -> true
    je .j_parse_true
    cmp al, 0x66            # 'f' -> false
    je .j_parse_false
    cmp al, 0x6E            # 'n' -> null
    je .j_parse_null
    cmp al, 0x2D            # '-'
    je .j_parse_number
    sub al, 0x30
    cmp al, 9
    jbe .j_parse_number
.jpv_eof:
    mov rax, -1
    ret

.j_parse_true:
    mov rax, r13
    sub rax, r15
    cmp rax, 4
    jl .jpv_eof
    cmp dword ptr [r12 + r15], 0x65757274 # "true"
    jne .jpv_eof
    add r15, 4
    xor eax, eax
    ret

.j_parse_false:
    mov rax, r13
    sub rax, r15
    cmp rax, 5
    jl .jpv_eof
    cmp dword ptr [r12 + r15], 0x736C6166 # "fals"
    jne .jpv_eof
    cmp byte ptr [r12 + r15 + 4], 0x65    # 'e'
    jne .jpv_eof
    add r15, 5
    xor eax, eax
    ret

.j_parse_null:
    mov rax, r13
    sub rax, r15
    cmp rax, 4
    jl .jpv_eof
    cmp dword ptr [r12 + r15], 0x6C6C756E # "null"
    jne .jpv_eof
    add r15, 4
    xor eax, eax
    ret

.j_parse_number:
    # optional '-'
    cmp byte ptr [r12 + r15], 0x2D
    jne .jpn_int
    inc r15
    cmp r15, r13
    jge .jpv_eof
.jpn_int:
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x30            # leading zero
    je .jpn_zero
    sub al, 0x31
    cmp al, 8               # '1'..'9'
    ja .jpv_eof
    inc r15
.jpn_digits:
    cmp r15, r13
    jge .jpn_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jpn_frac
    inc r15
    jmp .jpn_digits
.jpn_zero:
    inc r15
.jpn_frac:
    cmp r15, r13
    jge .jpn_ok
    cmp byte ptr [r12 + r15], 0x2E # '.'
    jne .jpn_exp
    inc r15
    cmp r15, r13
    jge .jpv_eof
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jpv_eof
.jpn_fdig:
    inc r15
    cmp r15, r13
    jge .jpn_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    jbe .jpn_fdig
.jpn_exp:
    cmp r15, r13
    jge .jpn_ok
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x65            # 'e'
    je .jpn_exp_go
    cmp al, 0x45            # 'E'
    jne .jpn_ok
.jpn_exp_go:
    inc r15
    cmp r15, r13
    jge .jpv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2B            # '+'
    je .jpn_esgn
    cmp al, 0x2D            # '-'
    jne .jpn_edig0
.jpn_esgn:
    inc r15
    cmp r15, r13
    jge .jpv_eof
.jpn_edig0:
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jpv_eof
.jpn_edig:
    inc r15
    cmp r15, r13
    jge .jpn_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    jbe .jpn_edig
.jpn_ok:
    xor eax, eax
    ret

# internal: parse JSON string starting at r15 ('"').
# On success: rax=0, rcx=raw_content_start_offset, rdx=raw_content_len (including escapes).
.j_parse_string_raw:
    cmp r15, r13
    jge .jps_eof
    cmp byte ptr [r12 + r15], 0x22
    jne .jps_eof
    inc r15
    mov rcx, r15            # content start
.jps_loop:
    cmp r15, r13
    jge .jps_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x22            # closing '"'
    je .jps_end
    cmp al, 0x20            # unescaped control char
    jb .jps_ctrl
    cmp al, 0x5C            # '\'
    jne .jps_next
    inc r15
    cmp r15, r13
    jge .jps_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x22            # \"
    je .jps_next
    cmp al, 0x5C            # \\
    je .jps_next
    cmp al, 0x2F            # \/
    je .jps_next
    cmp al, 0x62            # \b
    je .jps_next
    cmp al, 0x66            # \f
    je .jps_next
    cmp al, 0x6E            # \n
    je .jps_next
    cmp al, 0x72            # \r
    je .jps_next
    cmp al, 0x74            # \t
    je .jps_next
    cmp al, 0x75            # \uXXXX
    jne .jps_ctrl
    # verify 4 hex digits
    mov rax, r13
    sub rax, r15
    cmp rax, 5
    jl .jps_ctrl
    mov r8d, 4
.jps_hex:
    inc r15
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x30
    jb .jps_ctrl
    cmp al, 0x39
    jbe .jps_hex_ok
    or al, 0x20             # tolower
    cmp al, 0x61
    jb .jps_ctrl
    cmp al, 0x66
    ja .jps_ctrl
.jps_hex_ok:
    dec r8d
    jnz .jps_hex
.jps_next:
    inc r15
    jmp .jps_loop
.jps_end:
    mov rdx, r15
    sub rdx, rcx
    inc r15                 # consume closing '"'
    xor eax, eax
    ret
.jps_ctrl:
    mov rax, -4
    ret
.jps_eof:
    mov rax, -1
    ret

.j_parse_string_val:
    call .j_parse_string_raw
    ret

.j_parse_array:
    cmp ebx, 32
    jge .jpa_depth
    inc ebx
    inc r15                 # consume '['
    call .j_skip_ws
    cmp r15, r13
    jge .jpa_eof
    cmp byte ptr [r12 + r15], 0x5D # empty array ']'
    je .jpa_close
.jpa_elem:
    call .j_parse_value
    test rax, rax
    jnz .jpa_ret
    call .j_skip_ws
    cmp r15, r13
    jge .jpa_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2C            # ','
    je .jpa_comma
    cmp al, 0x5D            # ']'
    je .jpa_close
    mov rax, -1
    jmp .jpa_ret
.jpa_comma:
    inc r15
    call .j_skip_ws
    jmp .jpa_elem
.jpa_close:
    inc r15
    xor eax, eax
.jpa_ret:
    dec ebx
    ret
.jpa_depth:
    mov rax, -3
    ret
.jpa_eof:
    mov rax, -1
    dec ebx
    ret

.j_parse_object:
    cmp ebx, 32
    jge .jpo_depth
    inc ebx
    inc r15                 # consume '{'
    push rbp
    mov rbp, rsp
    sub rsp, 32
    mov rax, [r14 + 16]     # save scratch arena pos
    mov [rbp - 8], rax      # base_pos of key table for this object
    mov qword ptr [rbp - 16], 0 # key_count = 0

    # O(n) open-addressing hash index in static .bss (per nesting depth 0..31)
    # Each depth slice has 8192 qword slots: low32=generation, high32=key_idx (0..4095)
    mov eax, ebx
    dec eax                 # depth_idx = depth - 1 (0..31)
    lea rdx, [rip + g_json_ht_gen]
    mov ecx, [rdx + rax*4]
    inc ecx
    jnz .jpo_gen_ok
    # Generation wrapped to 0: clear this depth's 8192-slot table and set gen=1
    mov ecx, 1
    mov [rdx + rax*4], ecx
    mov rdx, rax
    shl rdx, 16             # depth_idx * 65536 bytes
    lea rdi, [rip + g_json_ht]
    add rdi, rdx
    push rcx
    push rax
    xor eax, eax
    mov ecx, 8192
    rep stosq
    pop rax
    pop rcx
    jmp .jpo_ht_ready
.jpo_gen_ok:
    mov [rdx + rax*4], ecx
.jpo_ht_ready:
    mov [rbp - 32], rcx     # cur_gen (zero-extended 32-bit)
    shl rax, 16             # depth_idx * 65536 bytes
    lea rdx, [rip + g_json_ht]
    add rdx, rax
    mov [rbp - 24], rdx     # ht_base for this depth

    call .j_skip_ws
    cmp r15, r13
    jge .jpo_eof
    cmp byte ptr [r12 + r15], 0x7D # empty object '}'
    je .jpo_close

.jpo_kv:
    call .j_parse_string_raw
    test rax, rax
    jnz .jpo_ret
    # key span is (r12 + rcx, rdx)
    mov r8, r12
    add r8, rcx             # key_ptr
    mov r9, rdx             # key_len

    # Compute 64-bit FNV-1a hash of (r8, r9) -> slot in edi (0..8191)
    mov rax, 0xcbf29ce484222325
    mov rcx, 0x00000100000001b3
    xor esi, esi
.jpo_hash_loop:
    cmp rsi, r9
    jge .jpo_hash_done
    movzx edx, byte ptr [r8 + rsi]
    xor rax, rdx
    imul rax, rcx
    inc rsi
    jmp .jpo_hash_loop
.jpo_hash_done:
    mov edi, eax
    and edi, 0x1FFF         # initial slot

    mov r10, [rbp - 16]     # key_count
    mov r11, [r14]
    add r11, [rbp - 8]      # key_table base in scratch arena
    mov rsi, [rbp - 32]     # cur_gen (low 32 bits)
    mov rdx, [rbp - 24]     # ht_base

.jpo_probe_loop:
    mov rax, [rdx + rdi*8]  # slot entry: low32=gen, high32=key_idx
    cmp eax, esi
    jne .jpo_key_ok         # empty slot -> edi holds insertion slot
    shr rax, 32             # prev_idx
    shl rax, 4              # *16 bytes per {ptr, len}
    cmp r9, [r11 + rax + 8] # fast length check
    jne .jpo_probe_next
    # byte-for-byte equality check against existing key
    mov rcx, [r11 + rax]    # prev_ptr
    xor eax, eax
.jpo_eq_loop:
    cmp rax, r9
    jge .jpo_dup
    push rdx
    mov dl, byte ptr [r8 + rax]
    cmp dl, byte ptr [rcx + rax]
    pop rdx
    jne .jpo_probe_next
    inc rax
    jmp .jpo_eq_loop
.jpo_probe_next:
    inc edi
    and edi, 0x1FFF
    jmp .jpo_probe_loop

.jpo_key_ok:
    cmp r10, 4096
    jge .jpo_too_many
    # record (key_ptr, key_len) into scratch arena
    mov rax, [r14 + 16]
    lea rcx, [rax + 16]
    cmp rcx, [r14 + 8]
    ja .jpo_oom
    mov [r14 + 16], rcx
    mov r11, [r14]
    mov [r11 + rax], r8
    mov [r11 + rax + 8], r9
    # insert (key_idx << 32) | cur_gen into hash slot edi
    mov rax, r10
    shl rax, 32
    or rax, rsi
    mov [rdx + rdi*8], rax
    inc qword ptr [rbp - 16]

    call .j_skip_ws
    cmp r15, r13
    jge .jpo_eof
    cmp byte ptr [r12 + r15], 0x3A # ':'
    jne .jpo_eof
    inc r15
    call .j_skip_ws
    call .j_parse_value
    test rax, rax
    jnz .jpo_ret
    call .j_skip_ws
    cmp r15, r13
    jge .jpo_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2C            # ','
    je .jpo_comma
    cmp al, 0x7D            # '}'
    je .jpo_close
    mov rax, -1
    jmp .jpo_ret
.jpo_comma:
    inc r15
    call .j_skip_ws
    jmp .jpo_kv
.jpo_close:
    inc r15
    xor eax, eax
    jmp .jpo_ret
.jpo_dup:
    mov rax, -2
    jmp .jpo_ret
.jpo_too_many:
    mov rax, -7
    jmp .jpo_ret
.jpo_oom:
    mov rax, -6
    jmp .jpo_ret
.jpo_eof:
    mov rax, -1
.jpo_ret:
    mov rcx, [rbp - 8]
    mov [r14 + 16], rcx     # restore scratch arena pos (pop key table)
    add rsp, 32
    pop rbp
    dec ebx
    ret
.jpo_depth:
    mov rax, -3
    ret

# int64_t gs_json_emit_str(Arena *a, const uint8_t *s, uint64_t len)
# Appends canonical RFC 8259 quoted & escaped JSON string. Returns 0 or -1/-6.
gs_json_emit_str:
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi            # Arena*
    mov r13, rsi            # s
    mov r14, rdx            # len
    xor ebx, ebx            # idx
    mov rdi, r12
    mov sil, 0x22           # '"'
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
.jes_loop:
    cmp rbx, r14
    jge .jes_end
    movzx eax, byte ptr [r13 + rbx]
    cmp al, 0x22            # '"' -> \"
    je .jes_esc_q
    cmp al, 0x5C            # '\' -> \\
    je .jes_esc_bs
    cmp al, 0x0A            # LF -> \n
    je .jes_esc_n
    cmp al, 0x0D            # CR -> \r
    je .jes_esc_r
    cmp al, 0x09            # TAB -> \t
    je .jes_esc_t
    cmp al, 0x20            # reject unescaped control chars
    jb .jes_err_ctrl
    mov rdi, r12
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_esc_q:
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    mov sil, 0x22
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_esc_bs:
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_esc_n:
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    mov sil, 0x6E
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_esc_r:
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    mov sil, 0x72
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_esc_t:
    mov sil, 0x5C
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    mov sil, 0x74
    mov rdi, r12
    call gs_arena_append_u8
    test rax, rax
    js .jes_err
    inc rbx
    jmp .jes_loop
.jes_end:
    mov rdi, r12
    mov sil, 0x22           # closing '"'
    call gs_arena_append_u8
    jmp .jes_out
.jes_err_ctrl:
    mov rax, -4
    jmp .jes_out
.jes_err:
    mov rax, -6
.jes_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_json_emit_kv_str(Arena *a, const uint8_t *k, uint64_t klen, const uint8_t *v, uint64_t vlen)
gs_json_emit_kv_str:
    push r12
    push r13
    push r14
    mov r12, rdi
    mov r13, rcx
    mov r14, r8
    call gs_json_emit_str
    test rax, rax
    js .jekvs_out
    mov rdi, r12
    mov sil, 0x3A           # ':'
    call gs_arena_append_u8
    test rax, rax
    js .jekvs_out
    mov rdi, r12
    mov rsi, r13
    mov rdx, r14
    call gs_json_emit_str
.jekvs_out:
    pop r14
    pop r13
    pop r12
    ret

# int64_t gs_json_emit_kv_i64(Arena *a, const uint8_t *k, uint64_t klen, int64_t val)
gs_json_emit_kv_i64:
    push r12
    push r13
    mov r12, rdi
    mov r13, rcx
    call gs_json_emit_str
    test rax, rax
    js .jekvi_out
    mov rdi, r12
    mov sil, 0x3A           # ':'
    call gs_arena_append_u8
    test rax, rax
    js .jekvi_out
    mov rdi, r12
    mov rsi, r13
    call gs_arena_append_i64_dec
.jekvi_out:
    pop r13
    pop r12
    ret

# int64_t gs_json_parse_i64(const uint8_t *buf, uint64_t len, int64_t *out)
# Strict RFC 8259 signed 64-bit integer parser (no leading zero, no overflow, no trailing chars).
# Returns 0 on success, -1 on syntax/range error.
gs_json_parse_i64:
    push rbx
    test rsi, rsi
    jz .jpi_bad
    xor r8d, r8d            # neg = 0
    xor ecx, ecx            # idx = 0
    cmp byte ptr [rdi], 0x2D # '-'
    jne .jpi_first
    mov r8d, 1
    inc rcx
    cmp rcx, rsi
    jge .jpi_bad
.jpi_first:
    movzx eax, byte ptr [rdi + rcx]
    cmp al, 0x30            # '0'
    je .jpi_zero
    sub eax, 0x30
    cmp eax, 9
    ja .jpi_bad
    mov rbx, rax            # acc (unsigned magnitude)
    inc rcx
    jmp .jpi_digits
.jpi_zero:
    xor ebx, ebx
    inc rcx
    cmp rcx, rsi
    jne .jpi_bad            # leading zero forbidden (e.g. 01, -01)
    jmp .jpi_sign
.jpi_digits:
    cmp rcx, rsi
    jge .jpi_sign
    movzx eax, byte ptr [rdi + rcx]
    sub eax, 0x30
    cmp eax, 9
    ja .jpi_bad
    # check overflow before rbx*10 + eax
    mov r9, 922337203685477580 # INT64_MAX / 10
    cmp rbx, r9
    ja .jpi_bad
    jb .jpi_mul
    # rbx == INT64_MAX / 10: max last digit is 7 (pos) or 8 (neg)
    test r8d, r8d
    jz .jpi_chk_pos
    cmp eax, 8
    ja .jpi_bad
    jmp .jpi_mul
.jpi_chk_pos:
    cmp eax, 7
    ja .jpi_bad
.jpi_mul:
    imul rbx, rbx, 10
    add rbx, rax
    inc rcx
    jmp .jpi_digits
.jpi_sign:
    test r8d, r8d
    jz .jpi_store
    neg rbx
.jpi_store:
    mov [rdx], rbx
    xor eax, eax
    pop rbx
    ret
.jpi_bad:
    mov rax, -1
    pop rbx
    ret

# int64_t gs_json_unescape_str(const uint8_t *src, uint64_t src_len, Arena *out)
# Unescapes raw RFC 8259 JSON string content (without outer quotes) into bounded Arena *out.
# Supports \", \\, \/, \b, \f, \n, \r, \t and ASCII \u00XX.
# Returns 0 on success, -4 on invalid escape/control/non-ASCII \uXXXX, -6 on arena overflow.
gs_json_unescape_str:
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi            # src
    mov r13, rsi            # src_len
    mov r14, rdx            # Arena *out
    xor ebx, ebx            # idx = 0
.jus_loop:
    cmp rbx, r13
    jge .jus_ok
    movzx eax, byte ptr [r12 + rbx]
    cmp al, 0x20
    jb .jus_bad             # unescaped control char
    cmp al, 0x5C            # '\\'
    je .jus_esc
    mov rdi, r14
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .jus_oom
    inc rbx
    jmp .jus_loop
.jus_esc:
    inc rbx
    cmp rbx, r13
    jge .jus_bad
    movzx eax, byte ptr [r12 + rbx]
    cmp al, 0x22            # \"
    je .jus_emit
    cmp al, 0x5C            # \\
    je .jus_emit
    cmp al, 0x2F            # \/
    je .jus_emit
    cmp al, 0x62            # \b
    jne .jus_c_f
    mov al, 0x08
    jmp .jus_emit
.jus_c_f:
    cmp al, 0x66            # \f
    jne .jus_c_n
    mov al, 0x0C
    jmp .jus_emit
.jus_c_n:
    cmp al, 0x6E            # \n
    jne .jus_c_r
    mov al, 0x0A
    jmp .jus_emit
.jus_c_r:
    cmp al, 0x72            # \r
    jne .jus_c_t
    mov al, 0x0D
    jmp .jus_emit
.jus_c_t:
    cmp al, 0x74            # \t
    jne .jus_c_u
    mov al, 0x09
    jmp .jus_emit
.jus_c_u:
    cmp al, 0x75            # \u00XX
    jne .jus_bad
    mov rax, r13
    sub rax, rbx
    cmp rax, 5
    jl .jus_bad
    cmp byte ptr [r12 + rbx + 1], 0x30 # '0'
    jne .jus_bad
    cmp byte ptr [r12 + rbx + 2], 0x30 # '0'
    jne .jus_bad
    movzx eax, byte ptr [r12 + rbx + 3]
    call .jus_hex_nib
    test ecx, ecx
    js .jus_bad
    shl ecx, 4
    mov r8d, ecx
    movzx eax, byte ptr [r12 + rbx + 4]
    call .jus_hex_nib
    test ecx, ecx
    js .jus_bad
    or r8d, ecx
    cmp r8d, 0x7F
    ja .jus_bad             # ASCII only
    add rbx, 4
    mov eax, r8d
.jus_emit:
    mov rdi, r14
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .jus_oom
    inc rbx
    jmp .jus_loop
.jus_ok:
    xor eax, eax
    jmp .jus_out
.jus_bad:
    mov rax, -4
    jmp .jus_out
.jus_oom:
    mov rax, -6
.jus_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# helper: convert ASCII hex byte in al to nibble in ecx (or -1)
.jus_hex_nib:
    cmp al, 0x30
    jb .jhn_bad
    cmp al, 0x39
    jbe .jhn_09
    or al, 0x20
    cmp al, 0x61
    jb .jhn_bad
    cmp al, 0x66
    ja .jhn_bad
    movzx ecx, al
    sub ecx, 87
    ret
.jhn_09:
    movzx ecx, al
    sub ecx, 48
    ret
.jhn_bad:
    mov ecx, -1
    ret

# int64_t gs_json_skip_value(const uint8_t *buf, uint64_t len, uint64_t *pos_io)
# Streaming RFC 8259 value skipper with zero heap/arena allocation (depth cap 32).
# Advances *pos_io past one complete JSON value (with optional leading whitespace).
# Returns 0 on success, -1 on syntax/EOF, -3 on depth > 32, -4 on control/bad escape.
gs_json_skip_value:
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov r12, rdi            # buf
    mov r13, rsi            # len
    mov r14, rdx            # pos_io*
    mov r15, [r14]          # pos
    xor ebx, ebx            # depth = 0
    call .jsv_ws
    call .jsv_val
    test rax, rax
    jnz .jsv_ret
    mov [r14], r15
    xor eax, eax
.jsv_ret:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.jsv_ws:
    cmp r15, r13
    jge .jsv_ws_done
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x20
    je .jsv_ws_inc
    cmp al, 0x09
    je .jsv_ws_inc
    cmp al, 0x0A
    je .jsv_ws_inc
    cmp al, 0x0D
    je .jsv_ws_inc
.jsv_ws_done:
    ret
.jsv_ws_inc:
    inc r15
    jmp .jsv_ws

.jsv_val:
    cmp r15, r13
    jge .jsv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x7B            # '{'
    je .jsv_obj
    cmp al, 0x5B            # '['
    je .jsv_arr
    cmp al, 0x22            # '"'
    je .jsv_str
    cmp al, 0x74            # 't'
    je .jsv_true
    cmp al, 0x66            # 'f'
    je .jsv_false
    cmp al, 0x6E            # 'n'
    je .jsv_null
    cmp al, 0x2D            # '-'
    je .jsv_num
    sub al, 0x30
    cmp al, 9
    jbe .jsv_num
.jsv_eof:
    mov rax, -1
    ret

.jsv_true:
    mov rax, r13
    sub rax, r15
    cmp rax, 4
    jl .jsv_eof
    cmp dword ptr [r12 + r15], 0x65757274
    jne .jsv_eof
    add r15, 4
    xor eax, eax
    ret

.jsv_false:
    mov rax, r13
    sub rax, r15
    cmp rax, 5
    jl .jsv_eof
    cmp dword ptr [r12 + r15], 0x736C6166
    jne .jsv_eof
    cmp byte ptr [r12 + r15 + 4], 0x65
    jne .jsv_eof
    add r15, 5
    xor eax, eax
    ret

.jsv_null:
    mov rax, r13
    sub rax, r15
    cmp rax, 4
    jl .jsv_eof
    cmp dword ptr [r12 + r15], 0x6C6C756E
    jne .jsv_eof
    add r15, 4
    xor eax, eax
    ret

.jsv_num:
    cmp byte ptr [r12 + r15], 0x2D
    jne .jsv_num_i
    inc r15
    cmp r15, r13
    jge .jsv_eof
.jsv_num_i:
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x30
    je .jsv_num_z
    sub al, 0x31
    cmp al, 8
    ja .jsv_eof
    inc r15
.jsv_num_d:
    cmp r15, r13
    jge .jsv_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jsv_num_f
    inc r15
    jmp .jsv_num_d
.jsv_num_z:
    inc r15
.jsv_num_f:
    cmp r15, r13
    jge .jsv_ok
    cmp byte ptr [r12 + r15], 0x2E
    jne .jsv_num_e
    inc r15
    cmp r15, r13
    jge .jsv_eof
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jsv_eof
.jsv_num_fd:
    inc r15
    cmp r15, r13
    jge .jsv_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    jbe .jsv_num_fd
.jsv_num_e:
    cmp r15, r13
    jge .jsv_ok
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x65
    je .jsv_num_eg
    cmp al, 0x45
    jne .jsv_ok
.jsv_num_eg:
    inc r15
    cmp r15, r13
    jge .jsv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2B
    je .jsv_num_es
    cmp al, 0x2D
    jne .jsv_num_ed0
.jsv_num_es:
    inc r15
    cmp r15, r13
    jge .jsv_eof
.jsv_num_ed0:
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    ja .jsv_eof
.jsv_num_ed:
    inc r15
    cmp r15, r13
    jge .jsv_ok
    movzx eax, byte ptr [r12 + r15]
    sub al, 0x30
    cmp al, 9
    jbe .jsv_num_ed
.jsv_ok:
    xor eax, eax
    ret

.jsv_str:
    cmp r15, r13
    jge .jsv_eof
    cmp byte ptr [r12 + r15], 0x22
    jne .jsv_eof
    inc r15
.jsv_sl:
    cmp r15, r13
    jge .jsv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x22
    je .jsv_s_end
    cmp al, 0x20
    jb .jsv_ctrl
    cmp al, 0x5C
    jne .jsv_s_next
    inc r15
    cmp r15, r13
    jge .jsv_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x22
    je .jsv_s_next
    cmp al, 0x5C
    je .jsv_s_next
    cmp al, 0x2F
    je .jsv_s_next
    cmp al, 0x62
    je .jsv_s_next
    cmp al, 0x66
    je .jsv_s_next
    cmp al, 0x6E
    je .jsv_s_next
    cmp al, 0x72
    je .jsv_s_next
    cmp al, 0x74
    je .jsv_s_next
    cmp al, 0x75
    jne .jsv_ctrl
    mov rax, r13
    sub rax, r15
    cmp rax, 5
    jl .jsv_ctrl
    add r15, 4
.jsv_s_next:
    inc r15
    jmp .jsv_sl
.jsv_s_end:
    inc r15
    xor eax, eax
    ret
.jsv_ctrl:
    mov rax, -4
    ret

.jsv_arr:
    cmp ebx, 32
    jge .jsv_depth
    inc ebx
    inc r15
    call .jsv_ws
    cmp r15, r13
    jge .jsv_a_eof
    cmp byte ptr [r12 + r15], 0x5D
    je .jsv_a_end
.jsv_a_el:
    call .jsv_val
    test rax, rax
    jnz .jsv_a_out
    call .jsv_ws
    cmp r15, r13
    jge .jsv_a_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2C
    je .jsv_a_cm
    cmp al, 0x5D
    je .jsv_a_end
    mov rax, -1
    jmp .jsv_a_out
.jsv_a_cm:
    inc r15
    call .jsv_ws
    jmp .jsv_a_el
.jsv_a_end:
    inc r15
    xor eax, eax
.jsv_a_out:
    dec ebx
    ret
.jsv_a_eof:
    mov rax, -1
    dec ebx
    ret

.jsv_obj:
    cmp ebx, 32
    jge .jsv_depth
    inc ebx
    inc r15
    call .jsv_ws
    cmp r15, r13
    jge .jsv_o_eof
    cmp byte ptr [r12 + r15], 0x7D
    je .jsv_o_end
.jsv_o_kv:
    call .jsv_str
    test rax, rax
    jnz .jsv_o_out
    call .jsv_ws
    cmp r15, r13
    jge .jsv_o_eof
    cmp byte ptr [r12 + r15], 0x3A
    jne .jsv_o_eof
    inc r15
    call .jsv_ws
    call .jsv_val
    test rax, rax
    jnz .jsv_o_out
    call .jsv_ws
    cmp r15, r13
    jge .jsv_o_eof
    movzx eax, byte ptr [r12 + r15]
    cmp al, 0x2C
    je .jsv_o_cm
    cmp al, 0x7D
    je .jsv_o_end
    mov rax, -1
    jmp .jsv_o_out
.jsv_o_cm:
    inc r15
    call .jsv_ws
    jmp .jsv_o_kv
.jsv_o_end:
    inc r15
    xor eax, eax
.jsv_o_out:
    dec ebx
    ret
.jsv_o_eof:
    mov rax, -1
    dec ebx
    ret
.jsv_depth:
    mov rax, -3
    ret

# int64_t gs_json_escape_str(Arena *a, const uint8_t *s, uint64_t len)
# Appends RFC 8259 escaped JSON string CONTENT (without outer quotes) into bounded Arena *a.
# Escapes: " -> \", \ -> \\, \b, \f, \n, \r, \t, and remaining control chars (< 0x20) as \u00xx.
# Returns 0 on success, -6 on arena overflow.
gs_json_escape_str:
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi            # Arena *a
    mov r13, rsi            # s
    mov r14, rdx            # len
    xor ebx, ebx            # idx = 0
.jec_loop:
    cmp rbx, r14
    jge .jec_ok
    movzx eax, byte ptr [r13 + rbx]
    cmp al, 0x22            # '"'
    je .jec_e2_q
    cmp al, 0x5C            # '\\'
    je .jec_e2_bs
    cmp al, 0x08            # '\b'
    je .jec_e2_b
    cmp al, 0x0C            # '\f'
    je .jec_e2_f
    cmp al, 0x0A            # '\n'
    je .jec_e2_n
    cmp al, 0x0D            # '\r'
    je .jec_e2_r
    cmp al, 0x09            # '\t'
    je .jec_e2_t
    cmp al, 0x20            # other control char -> \u00xx
    jb .jec_u00xx
    mov rdi, r12
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .jec_oom
    inc rbx
    jmp .jec_loop
.jec_e2_q:
    mov edx, 0x225C         # \"
    jmp .jec_emit2
.jec_e2_bs:
    mov edx, 0x5C5C         # \\
    jmp .jec_emit2
.jec_e2_b:
    mov edx, 0x625C         # \b
    jmp .jec_emit2
.jec_e2_f:
    mov edx, 0x665C         # \f
    jmp .jec_emit2
.jec_e2_n:
    mov edx, 0x6E5C         # \n
    jmp .jec_emit2
.jec_e2_r:
    mov edx, 0x725C         # \r
    jmp .jec_emit2
.jec_e2_t:
    mov edx, 0x745C         # \t
.jec_emit2:
    sub rsp, 8
    mov [rsp], dx
    mov rdi, r12
    mov rsi, rsp
    mov edx, 2
    call gs_arena_append_bytes
    add rsp, 8
    test rax, rax
    js .jec_oom
    inc rbx
    jmp .jec_loop
.jec_u00xx:
    sub rsp, 8
    mov dword ptr [rsp], 0x3030755C # "\u00"
    lea rdx, [rip + jec_hex]
    mov ecx, eax
    shr ecx, 4
    mov cl, [rdx + rcx]
    mov [rsp + 4], cl
    and eax, 15
    mov al, [rdx + rax]
    mov [rsp + 5], al
    mov rdi, r12
    mov rsi, rsp
    mov edx, 6
    call gs_arena_append_bytes
    add rsp, 8
    test rax, rax
    js .jec_oom
    inc rbx
    jmp .jec_loop
.jec_ok:
    xor eax, eax
    jmp .jec_out
.jec_oom:
    mov rax, -6
.jec_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.section .rodata
jec_hex: .ascii "0123456789abcdef"
.text

.text

# int64_t gs_json_emit_kv_bool(Arena *a, const uint8_t *k, uint64_t klen, int64_t val)
# Emits "k":true or "k":false. Returns 0 on success, -1 on arena overflow.
gs_json_emit_kv_bool:
    push rbx
    push r12
    mov rbx, rdi            # arena
    mov r12, rcx            # val
    call gs_json_emit_str
    test rax, rax
    js .jkb_err
    mov rdi, rbx
    mov sil, 0x3A           # ':'
    call gs_arena_append_u8
    test rax, rax
    js .jkb_err
    mov rdi, rbx
    test r12, r12
    jz .jkb_false
    lea rsi, [rip + j_lit_true]
    mov edx, 4
    jmp .jkb_emit
.jkb_false:
    lea rsi, [rip + j_lit_false]
    mov edx, 5
.jkb_emit:
    call gs_arena_append_bytes
.jkb_err:
    pop r12
    pop rbx
    ret

# int64_t gs_json_emit_kv_null(Arena *a, const uint8_t *k, uint64_t klen)
# Emits "k":null. Returns 0 on success, -1 on arena overflow.
gs_json_emit_kv_null:
    push rbx
    mov rbx, rdi
    call gs_json_emit_str
    test rax, rax
    js .jkn_err
    mov rdi, rbx
    mov sil, 0x3A           # ':'
    call gs_arena_append_u8
    test rax, rax
    js .jkn_err
    mov rdi, rbx
    lea rsi, [rip + j_lit_null]
    mov edx, 4
    call gs_arena_append_bytes
.jkn_err:
    pop rbx
    ret

.section .rodata
j_lit_true:  .ascii "true"
j_lit_false: .ascii "false"
j_lit_null:  .ascii "null"

.bss
.balign 64
g_json_ht_gen: .space 128        # 32 * uint32_t generation counters (one per nesting depth)
.balign 64
g_json_ht:     .space 2097152    # 32 * 8192 * 8 bytes (open-addressing hash index, load <= 0.5)
.text
