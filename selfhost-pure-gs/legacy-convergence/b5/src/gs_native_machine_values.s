.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_machine_values <width:1..64> <add|sub|mul|and|or|xor|shl|lshr|ashr|ult|slt|neg|not> <a> [b]\n"
s_op_add:    .asciz "add"
s_op_sub:    .asciz "sub"
s_op_mul:    .asciz "mul"
s_op_and:    .asciz "and"
s_op_or:     .asciz "or"
s_op_xor:    .asciz "xor"
s_op_shl:    .asciz "shl"
s_op_lshr:   .asciz "lshr"
s_op_ashr:   .asciz "ashr"
s_op_ult:    .asciz "ult"
s_op_slt:    .asciz "slt"
s_op_neg:    .asciz "neg"
s_op_not:    .asciz "not"
s_zero:      .asciz "0\n"
s_one:       .asciz "1\n"

.section .bss
out_buf: .space 32

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

# parse_u64(rdi=cstr) -> rax=value, edx=1 if valid non-empty decimal uint64 else 0
parse_u64:
    xor rax, rax
    xor edx, edx
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .pu_fail
.pu_loop:
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .pu_ok
    sub ecx, '0'
    cmp ecx, 9
    ja .pu_fail
    # rax = rax * 10 + ecx, check overflow
    mov r8, rax
    mov r9, 10
    mul r9
    test rdx, rdx
    jnz .pu_fail
    mov r10d, ecx
    add rax, r10
    jc .pu_fail
    inc rdi
    jmp .pu_loop
.pu_ok:
    mov edx, 1
    ret
.pu_fail:
    xor eax, eax
    xor edx, edx
    ret

# print_u64_nl(rdi=value)
print_u64_nl:
    lea rsi, [rip + out_buf + 31]
    mov byte ptr [rsi], 0
    dec rsi
    mov byte ptr [rsi], 10
    mov rax, rdi
    mov rcx, 10
    test rax, rax
    jnz .p_loop
    dec rsi
    mov byte ptr [rsi], '0'
    jmp .p_write
.p_loop:
    test rax, rax
    jz .p_write
    xor rdx, rdx
    div rcx
    add dl, '0'
    dec rsi
    mov [rsi], dl
    jmp .p_loop
.p_write:
    mov edi, 1
    call print_fd
    ret

# make_mask(rdi=width 1..64) -> rax=mask
make_mask:
    cmp rdi, 64
    je .mm_64
    mov rcx, rdi
    mov rax, 1
    shl rax, cl
    dec rax
    ret
.mm_64:
    mov rax, -1
    ret

# make_signed(rdi=unsigned_masked, rsi=width 1..64) -> rax=sign-extended i64
make_signed:
    mov rcx, rsi
    dec rcx
    mov r8, 1
    shl r8, cl         # sign bit
    test rdi, r8
    jz .ms_pos
    mov rax, rsi
    cmp rax, 64
    je .ms_pos
    mov rax, rdi
    mov r9, r8
    neg r9             # upper sign fill
    or rax, r9
    ret
.ms_pos:
    mov rax, rdi
    ret

_start:
    mov r12, [rsp]     # argc
    lea r13, [rsp + 8] # argv
    cmp r12, 4
    jl .usage
    cmp r12, 5
    jg .usage

    # width
    mov rdi, [r13 + 8]
    call parse_u64
    test edx, edx
    jz .usage
    cmp rax, 1
    jl .usage
    cmp rax, 64
    jg .usage
    mov rbx, rax       # rbx = width (1..64)

    # mask -> r15
    mov rdi, rbx
    call make_mask
    mov r15, rax

    # op -> r14
    mov r14, [r13 + 16]

    # parse a -> rbp (masked)
    mov rdi, [r13 + 24]
    call parse_u64
    test edx, edx
    jz .usage
    and rax, r15
    mov rbp, rax

    # unary ops: neg, not (require argc == 4)
    mov rdi, r14
    lea rsi, [rip + s_op_neg]
    call eq_cstr
    test eax, eax
    jz .chk_not
    cmp r12, 4
    jne .usage
    mov rdi, rbp
    neg rdi
    and rdi, r15
    jmp .emit_u64

.chk_not:
    mov rdi, r14
    lea rsi, [rip + s_op_not]
    call eq_cstr
    test eax, eax
    jz .binary_ops
    cmp r12, 4
    jne .usage
    mov rdi, rbp
    not rdi
    and rdi, r15
    jmp .emit_u64

.binary_ops:
    cmp r12, 5
    jne .usage
    # parse b -> r11 (masked)
    mov rdi, [r13 + 32]
    call parse_u64
    test edx, edx
    jz .usage
    and rax, r15
    mov r11, rax       # save b in r11 (use callee-saved? push/pop around eq_cstr!)
    push r11

    mov rdi, r14
    lea rsi, [rip + s_op_add]
    call eq_cstr
    test eax, eax
    jz .chk_sub
    pop r11
    mov rdi, rbp
    add rdi, r11
    and rdi, r15
    jmp .emit_u64

.chk_sub:
    mov rdi, r14
    lea rsi, [rip + s_op_sub]
    call eq_cstr
    test eax, eax
    jz .chk_mul
    pop r11
    mov rdi, rbp
    sub rdi, r11
    and rdi, r15
    jmp .emit_u64

.chk_mul:
    mov rdi, r14
    lea rsi, [rip + s_op_mul]
    call eq_cstr
    test eax, eax
    jz .chk_and
    pop r11
    mov rax, rbp
    mul r11
    and rax, r15
    mov rdi, rax
    jmp .emit_u64

.chk_and:
    mov rdi, r14
    lea rsi, [rip + s_op_and]
    call eq_cstr
    test eax, eax
    jz .chk_or
    pop r11
    mov rdi, rbp
    and rdi, r11
    jmp .emit_u64

.chk_or:
    mov rdi, r14
    lea rsi, [rip + s_op_or]
    call eq_cstr
    test eax, eax
    jz .chk_xor
    pop r11
    mov rdi, rbp
    or rdi, r11
    jmp .emit_u64

.chk_xor:
    mov rdi, r14
    lea rsi, [rip + s_op_xor]
    call eq_cstr
    test eax, eax
    jz .chk_shl
    pop r11
    mov rdi, rbp
    xor rdi, r11
    jmp .emit_u64

.chk_shl:
    mov rdi, r14
    lea rsi, [rip + s_op_shl]
    call eq_cstr
    test eax, eax
    jz .chk_lshr
    pop r11
    cmp r11, rbx
    jae .ret_zero
    mov rcx, r11
    mov rdi, rbp
    shl rdi, cl
    and rdi, r15
    jmp .emit_u64

.chk_lshr:
    mov rdi, r14
    lea rsi, [rip + s_op_lshr]
    call eq_cstr
    test eax, eax
    jz .chk_ashr
    pop r11
    cmp r11, rbx
    jae .ret_zero
    mov rcx, r11
    mov rdi, rbp
    shr rdi, cl
    jmp .emit_u64

.chk_ashr:
    mov rdi, r14
    lea rsi, [rip + s_op_ashr]
    call eq_cstr
    test eax, eax
    jz .chk_ult
    pop r11
    mov rdi, rbp
    mov rsi, rbx
    call make_signed
    cmp r11, rbx
    jae .ashr_overshift
    mov rcx, r11
    sar rax, cl
    and rax, r15
    mov rdi, rax
    jmp .emit_u64
.ashr_overshift:
    test rax, rax
    js .ashr_neg
    xor edi, edi
    jmp .emit_u64
.ashr_neg:
    mov rdi, r15
    jmp .emit_u64

.chk_ult:
    mov rdi, r14
    lea rsi, [rip + s_op_ult]
    call eq_cstr
    test eax, eax
    jz .chk_slt
    pop r11
    cmp rbp, r11
    jb .ret_one
    jmp .ret_zero

.chk_slt:
    mov rdi, r14
    lea rsi, [rip + s_op_slt]
    call eq_cstr
    test eax, eax
    jz .bad_pop
    pop r11
    mov rdi, rbp
    mov rsi, rbx
    call make_signed
    push rax
    mov rdi, r11
    mov rsi, rbx
    call make_signed
    mov r8, rax
    pop rax
    cmp rax, r8
    jl .ret_one
    jmp .ret_zero

.bad_pop:
    pop r11
    jmp .usage

.ret_zero:
    mov edi, 1
    lea rsi, [rip + s_zero]
    call print_fd
    jmp .done

.ret_one:
    mov edi, 1
    lea rsi, [rip + s_one]
    call print_fd
    jmp .done

.emit_u64:
    call print_u64_nl
.done:
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
