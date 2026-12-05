#!/usr/bin/env python3
import os
import signal
import sys

try:
    action, raw_pid, raw_parent, *rest = sys.argv[1:]
    pid, parent = int(raw_pid), int(raw_parent)
    if action not in ('identify', 'terminate') or pid <= 0 or parent <= 0:
        raise ValueError()
    if (action == 'identify' and rest) or (action == 'terminate' and len(rest) != 1):
        raise ValueError()
    fd = os.pidfd_open(pid)
    try:
        with open(f'/proc/{pid}/stat', encoding='utf8') as file:
            data = file.read().rsplit(') ', 1)[1].split()
        if int(data[1]) != parent:
            raise ValueError()
        start = int(data[19])
        if action == 'identify':
            print(start)
        elif start == int(rest[0]):
            signal.pidfd_send_signal(fd, signal.SIGTERM)
        else:
            raise ValueError()
    finally:
        os.close(fd)
except (OSError, ValueError, IndexError, TypeError):
    raise SystemExit(1)
