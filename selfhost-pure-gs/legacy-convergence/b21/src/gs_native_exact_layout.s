.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_exact_layout <magnitude-bits <n>|exact-limb-count <bits>|is-scalar <t>|default-bits|default-count>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_int:   .asciz "invalid-int\n"
s_64:        .asciz "64\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_mbits:     .asciz "magnitude-bits"
c_limbs:     .asciz "exact-limb-count"
c_scalar:    .asciz "is-scalar"
c_dbits:     .asciz "default-bits"
c_dcnt:      .asciz "default-count"

t_int:       .asciz "int"
t_bool:      .asciz "bool"

.section .bss
out_buf:     .skip 64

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

gs_cstr_eq:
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

parse_i64:
    mov al, [rdi]
    test al, al
    jz .pi_bad
    xor r8d, r8d
    cmp al, '-'
    jne .pi_pos
    mov r8d, 1
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
    jmp .pi_init
.pi_pos:
    cmp al, '+'
    jne .pi_init
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
.pi_init:
    xor rax, rax
.pi_loop:
    movzx ecx, byte ptr [rdi]
    test ecx, ecx
    jz .pi_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pi_bad
    imul rax, rax, 10
    jo .pi_bad
    add rax, rcx
    jo .pi_bad
    inc rdi
    jmp .pi_loop
.pi_done:
    test r8d, r8d
    jz .pi_ok
    neg rax
.pi_ok:
    mov edx, 1
    ret
.pi_bad:
    xor eax, eax
    xor edx, edx
    ret

fmt_u64_nl:
    lea r9, [rip + out_buf + 62]
    mov byte ptr [r9 + 1], 0
    mov byte ptr [r9], 10
    mov rax, rdi
    mov rcx, 10
.fu_loop:
    xor edx, edx
    div rcx
    add dl, '0'
    dec r9
    mov [r9], dl
    test rax, rax
    jnz .fu_loop
    mov rsi, r9
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_mbits]
    call gs_cstr_eq
    test eax, eax
    jnz .do_mbits

    mov rdi, r14
    lea rsi, [rip + c_limbs]
    call gs_cstr_eq
    test eax, eax
    jnz .do_limbs

    mov rdi, r14
    lea rsi, [rip + c_scalar]
    call gs_cstr_eq
    test eax, eax
    jnz .do_scalar

    mov rdi, r14
    lea rsi, [rip + c_dbits]
    call gs_cstr_eq
    test eax, eax
    jnz .do_64

    mov rdi, r14
    lea rsi, [rip + c_dcnt]
    call gs_cstr_eq
    test eax, eax
    jnz .do_64

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_64:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_64]
    jmp .ok_print

.do_mbits:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    jns 1f
    neg rax
1:  xor rcx, rcx
    test rax, rax
    jz .mb_out
.mb_loop:
    inc rcx
    shr rax, 1
    jnz .mb_loop
.mb_out:
    mov rdi, rcx
    call fmt_u64_nl
    jmp .ok_print

.do_limbs:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    jle .limb_1
    add rax, 15
    shr rax, 4
    mov rdi, rax
    call fmt_u64_nl
    jmp .ok_print
.limb_1:
    mov edi, 1
    call fmt_u64_nl
    jmp .ok_print

.do_scalar:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + t_bool]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.yes:
    lea rsi, [rip + s_true]
    jmp .ok_print
.no:
    lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_int:
    mov edi, 2
    lea rsi, [rip + s_err_int]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
