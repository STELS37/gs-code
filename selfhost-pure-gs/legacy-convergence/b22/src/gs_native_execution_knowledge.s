.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_execution_knowledge <schema|error-prefix|is-valid-id <hex>|is-valid-time <ms>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_arg:   .asciz "invalid-argument\n"
s_schema:    .asciz "gs-code/native-execution-knowledge-v1\n"
s_pref:      .asciz "GS execution knowledge: \n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_schema:    .asciz "schema"
c_pref:      .asciz "error-prefix"
c_vid:       .asciz "is-valid-id"
c_vtime:     .asciz "is-valid-time"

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

# is_valid_id(rdi) -> eax=1 iff ^[a-f0-9]{64}$
is_valid_id:
    xor ecx, ecx
.vid_l:
    movzx eax, byte ptr [rdi + rcx]
    test al, al
    jz .vid_end
    cmp ecx, 64
    jae .vid_no
    cmp al, '0'
    jb .vid_no
    cmp al, '9'
    jbe .vid_ok
    cmp al, 'a'
    jb .vid_no
    cmp al, 'f'
    ja .vid_no
.vid_ok:
    inc ecx
    jmp .vid_l
.vid_end:
    cmp ecx, 64
    jne .vid_no
    mov eax, 1
    ret
.vid_no:
    xor eax, eax
    ret

# is_valid_time(rdi) -> eax=1 iff safe non-negative integer (0..9007199254740991)
is_valid_time:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .vt_no
    xor r8, r8          # accumulator
    mov r9, 9007199254740991
    mov r10, 900719925474099
.vt_l:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .vt_yes
    cmp al, '0'
    jb .vt_no
    cmp al, '9'
    ja .vt_no
    sub al, '0'
    movzx rcx, al
    cmp r8, r10
    ja .vt_no
    jb .vt_mul
    cmp rcx, 1
    ja .vt_no
.vt_mul:
    imul r8, r8, 10
    add r8, rcx
    cmp r8, r9
    ja .vt_no
    inc rdi
    jmp .vt_l
.vt_yes:
    mov eax, 1
    ret
.vt_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test eax, eax
    jnz .do_schema

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_pref]
    call gs_cstr_eq
    test eax, eax
    jnz .do_pref

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_vid]
    call gs_cstr_eq
    test eax, eax
    jnz .do_vid

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_vtime]
    call gs_cstr_eq
    test eax, eax
    jnz .do_vtime

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_schema]
    jmp .ok_print

.do_pref:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_pref]
    jmp .ok_print

.do_vid:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_valid_id
    test eax, eax
    jnz .yes
    jmp .no

.do_vtime:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_valid_time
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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
