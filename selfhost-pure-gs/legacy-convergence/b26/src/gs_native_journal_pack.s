.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_journal_pack <magic|paged-magic|pack-size|header-size|index-size>\n"
s_err_cmd: .asciz "unknown-command\n"
s_magic:   .asciz "GSJPACK1\n"
s_pmagic:  .asciz "GSJPACK2\n"
s_ps:      .asciz "32\n"
s_hs:      .asciz "24\n"
s_is:      .asciz "24\n"

c_magic:   .asciz "magic"
c_pmagic:  .asciz "paged-magic"
c_ps:      .asciz "pack-size"
c_hs:      .asciz "header-size"
c_is:      .asciz "index-size"

.section .text

print_fd:
    push rbx; push r12
    mov rbx, rdi; mov r12, rsi
    mov rdi, rsi; call gs_cstr_len
    mov rdx, rax; mov rdi, rbx; mov rsi, r12
    call gs_sys_write_all
    pop r12; pop rbx; ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]; mov cl, [rsi]
    cmp al, cl; jne .eq_no
    test al, al; jz .eq_yes
    inc rdi; inc rsi; jmp .eq_l
.eq_yes: mov eax, 1; ret
.eq_no:  xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jne .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_magic];  call gs_cstr_eq; test eax, eax; jnz .do_magic
    mov rdi, [r13 + 8]; lea rsi, [rip + c_pmagic]; call gs_cstr_eq; test eax, eax; jnz .do_pmagic
    mov rdi, [r13 + 8]; lea rsi, [rip + c_ps];     call gs_cstr_eq; test eax, eax; jnz .do_ps
    mov rdi, [r13 + 8]; lea rsi, [rip + c_hs];     call gs_cstr_eq; test eax, eax; jnz .do_hs
    mov rdi, [r13 + 8]; lea rsi, [rip + c_is];     call gs_cstr_eq; test eax, eax; jnz .do_is
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_magic:  lea rsi, [rip + s_magic];  jmp .ok_print
.do_pmagic: lea rsi, [rip + s_pmagic]; jmp .ok_print
.do_ps:     lea rsi, [rip + s_ps];     jmp .ok_print
.do_hs:     lea rsi, [rip + s_hs];     jmp .ok_print
.do_is:     lea rsi, [rip + s_is]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
