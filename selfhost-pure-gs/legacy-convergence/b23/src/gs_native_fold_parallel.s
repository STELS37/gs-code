.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_fold_parallel <error-prefix|string-bytes <n>|per-worker-overhead|reduction>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_num:   .asciz "invalid-number\n"
s_pref:      .asciz "GS affine fold: \n"
s_over:      .asciz "4096\n"
s_red:       .asciz "ordered contiguous block summaries; no accumulator dependency between blocks\n"

c_pref:      .asciz "error-prefix"
c_sb:        .asciz "string-bytes"
c_over:      .asciz "per-worker-overhead"
c_red:       .asciz "reduction"

.section .bss
buf: .skip 64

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

# parse_u64(rdi) -> rax=val, edx=1 ok / 0 fail
parse_u64:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_bad
    xor r8, r8
.pu_l:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_ok
    cmp al, '0'
    jb .pu_bad
    cmp al, '9'
    ja .pu_bad
    sub al, '0'
    movzx rcx, al
    imul r8, r8, 10
    jo .pu_bad
    add r8, rcx
    jc .pu_bad
    inc rdi
    jmp .pu_l
.pu_ok:
    mov rax, r8
    mov edx, 1
    ret
.pu_bad:
    xor edx, edx
    ret

print_u64_nl:
    lea rsi, [rip + buf + 63]
    mov byte ptr [rsi], 0
    dec rsi
    mov byte ptr [rsi], 10
    mov rax, rdi
    mov rcx, 10
    test rax, rax
    jnz .pu_fmt
    dec rsi
    mov byte ptr [rsi], '0'
    jmp .pu_out
.pu_fmt:
    xor edx, edx
    div rcx
    add dl, '0'
    dec rsi
    mov [rsi], dl
    test rax, rax
    jnz .pu_fmt
.pu_out:
    mov edi, 1
    call print_fd
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_pref]
    call gs_cstr_eq
    test eax, eax
    jnz .do_pref

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_over]
    call gs_cstr_eq
    test eax, eax
    jnz .do_over

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_red]
    call gs_cstr_eq
    test eax, eax
    jnz .do_red

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_sb]
    call gs_cstr_eq
    test eax, eax
    jnz .do_sb

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_pref:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_pref]
    jmp .ok_print

.do_over:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_over]
    jmp .ok_print

.do_red:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_red]
    jmp .ok_print

.do_sb:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
    jz .bad_num
    lea rdi, [rax*2 + 24]
    call print_u64_nl
    xor edi, edi
    call gs_sys_exit_group

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_num:
    mov edi, 2
    lea rsi, [rip + s_err_num]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
