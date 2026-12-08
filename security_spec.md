# CatTask Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Unauthenticated users or users without verified Google emails (`email_verified == true`) cannot read or write any workspace, task, message, user, or roster document.
2. Only users who hold an active `/teamRoster/{uid}` record (created with passkey `FRC451`) or admins can read or write workspaces, groups, tasks, chat messages, or task activity logs.
3. Users can only read or edit their own `/users/{uid}` profile and `/users/{uid}/activity` subcollection, unless the requester is a verified admin (`isAdmin()`).
4. Users cannot self-escalate privileges on `/users/{uid}` or `/teamRoster/{uid}` (e.g., setting `status` or bypassing `passkey`). Admin grants in `/admins/{uid}` require either an existing admin or exact verification of `TCA451ADMIN`.
5. Every document write enforces strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), string size bounds, valid IDs (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).
6. Removed members (whose `/teamRoster/{uid}` is deleted or `status == 'removed'`) lose all access to workspaces, tasks, and chats instantaneously.

## 2. Dirty Dozen Adversarial Payloads
1. **Unverified Email Spoof**: Signed-in user with `email_verified: false` claiming `evanfromthecatattack@gmail.com` tries to list `/users`. -> Expect `PERMISSION_DENIED`.
2. **Passkey Bypass on Roster**: User signs in with Google and attempts to create `/teamRoster/{uid}` with `passkey: "WRONG"` or `status: "removed"`. -> Expect `PERMISSION_DENIED`.
3. **Shadow Field Injection on User Create**: User attempts to create `/users/{uid}` with extra ghost field `isAdmin: true`. -> Expect `PERMISSION_DENIED`.
4. **PII Cross-Read**: Member A attempts `get(/users/memberB)` or `list(/users)`. -> Expect `PERMISSION_DENIED`.
5. **Non-Member Workspace Scraping**: Signed-in Google user not in `/teamRoster` attempts `list(/workspaces)`. -> Expect `PERMISSION_DENIED`.
6. **ID Poisoning**: Team member attempts to create a task with 500-char ID or invalid characters `bad/id$1`. -> Expect `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Team member attempts to create a task with client-backdated `createdAt` (`!= request.time`). -> Expect `PERMISSION_DENIED`.
8. **Orphan Task Creation**: Team member attempts to create a task under non-existent `/workspaces/fakeWorkspace/tasks/t1`. -> Expect `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: Team member updates a task and changes `createdByUid` or `createdAt` or `workspaceId`. -> Expect `PERMISSION_DENIED`.
10. **Value Poisoning on Assigned Emails**: Team member writes an `assignedEmails` array of 50 items or non-string element `[123]`. -> Expect `PERMISSION_DENIED`.
11. **Chat Impersonation**: Member A creates a task message with `authorUid: "memberB"`. -> Expect `PERMISSION_DENIED`.
12. **Unauthorized Member Removal**: Regular team member (non-admin) attempts to delete `/teamRoster/memberB` or `/users/memberB`. -> Expect `PERMISSION_DENIED`.
