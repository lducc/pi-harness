---
description: Check the memory for stale, wrong or bloated notes
---
Read `~/.pi/agent/AGENTS.md` and every note in `~/.pi/agent/memory/`. Report, without editing anything:
1. Lines that are wrong or stale. Check each one against the laptop or the project it describes.
2. Lines that contradict each other, say the same thing twice, or sit in a file that is not loaded when they matter.
3. Rules that only fit one project but live in a global file.
4. Corrections from the last 30 days that were never saved (`analyze-sessions` skill, search the user's messages), each with the line you would write and the file.
Then ask with `ask_user_question` which to fix, and fix only those.
