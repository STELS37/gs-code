.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_constructive_difference <min <a> <b>|add <a> <b>|sub <a> <b>|neg <a>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_int: .asciz "invalid-int\n"
s_nl:      .asciz "\n"

c_min:     .asciz "min"
c_add:     .asciz "add"
c_sub:     .asciz "sub"
c_neg:     .asciz "neg"

.section .bss
buf: .space 32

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
    xor eax, eax
    xor ecx, ecx
    mov r8, rdi
    mov dl, [r8]
    test dl, dl
    jz .pi_fail
    cmp dl, '-'
    jne .pi_loop
    mov ecx, 1
    inc r8
    mov dl, [r8]
    test dl, dl
    jz .pi_fail
.pi_loop:
    mov dl, [r8]
    test dl, dl
    jz .pi_done
    cmp dl, '0'
    jb .pi_fail
    cmp dl, '9'
    ja .pi_fail
    sub dl, '0'
    imul rax, rax, 10
    movzx r9d, dl
    add rax, r9
    inc r8
    jmp .pi_loop
.pi_done:
    test ecx, ecx
    jz .pi_ok
    neg rax
.pi_ok:
    mov edx, 1
    ret
.pi_fail:
    xor edx, edx
    ret

print_i64:
    push rbx
    lea rbx, [rip + buf + 31]
    mov byte ptr [rbx], 0
    mov rcx, rdi
    xor r8d, r8d
    test rcx, rcx
    jns .p_pos
    mov r8d, 1
    neg rcx
.p_pos:
    test rcx, rcx
    jnz .p_digits
    dec rbx
    mov byte ptr [rbx], '0'
    jmp .p_sign
.p_digits:
    mov rax, rcx
    mov r9, 10
.p_dl:
    xor edx, edx
    div r9
    add dl, '0'
    dec rbx
    mov [rbx], dl
    test rax, rax
    jnz .p_dl
.p_sign:
    test r8d, r8d
    jz .p_out
    dec rbx
    mov byte ptr [rbx], '-'
.p_out:
    mov edi, 1
    mov rsi, rbx
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    pop rbx
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 3
    jb .usage
    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_neg]
    call gs_cstr_eq
    test rax, rax
    jnz .do_neg

    cmp r12, 4
    jne .usage

    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r15, rax

    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov rbx, rax

    mov rdi, r14
    lea rsi, [rip + c_min]
    call gs_cstr_eq
    test rax, rax
    jnz .do_min

    mov rdi, r14
    lea rsi, [rip + c_add]
    call gs_cstr_eq
    test rax, rax
    jnz .do_add

    mov rdi, r14
    lea rsi, [rip + c_sub]
    call gs_cstr_eq
    test rax, rax
    jnz .do_sub

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_neg:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    neg rax
    mov rdi, rax
    call print_i64
    xor edi, edi
    call gs_sys_exit_group

.do_min:
    mov rdi, r15
    cmp r15, rbx
    jle .out
    mov rdi, rbx
    jmp .out
.do_add:
    mov rdi, r15
    add rdi, rbx
    jmp .out
.do_sub:
    mov rdi, r15
    sub rdi, rbx
.out:
    call print_i64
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
