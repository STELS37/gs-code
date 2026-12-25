// Linux x86-64 fail-closed epoll event-loop runtime templates (cap:event-loop).
// Matches src/selfhost/elf-http.gs typed-hole linker contract:
//   -1 u32 immediate, -2 rel32 branch target, -3 u8 immediate.
// Allowed syscalls: epoll_create1(291, EPOLL_CLOEXEC=0x80000), epoll_ctl(233),
//   epoll_wait(232), close(3). Any negative return branches to fail label.

// epoll_create1(EPOLL_CLOEXEC): rdi=0x80000, eax=291, syscall; test rax,rax; js fail
fn epoll_create_cloexec()->ints ensures result==ints(
  191,0,0,8,0,184,35,1,0,0,15,5,72,133,192,15,136,-2);

// epoll_ctl(epfd, op, fd, event_ptr): args in rdi,rsi,rdx,r10; eax=233; syscall; test rax,rax; js fail
fn epoll_ctl_call()->ints ensures result==ints(
  184,233,0,0,0,15,5,72,133,192,15,136,-2);

// epoll_wait(epfd, events_ptr, maxevents, timeout_ms): eax=232; syscall; test rax,rax; js fail
fn epoll_wait_call()->ints ensures result==ints(
  184,232,0,0,0,15,5,72,133,192,15,136,-2);

// close(fd): eax=3; syscall; test rax,rax; js fail
fn epoll_close_fd()->ints ensures result==ints(
  184,3,0,0,0,15,5,72,133,192,15,136,-2);

fn epoll_cap_bit()->int ensures result==1 = 1;
