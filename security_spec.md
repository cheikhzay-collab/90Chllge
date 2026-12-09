# Security Specification — 90-Day Transformation Challenge

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}` and its subcollections (`dailyLogs`, `pendingFiles`, `bills`, `microEntries`) is strictly owned by `userId == request.auth.uid`, and `data.ownerId == request.auth.uid`. No user may read, list, create, update, or delete another user's records.
2. **Master Gate**: Subcollection writes (`dailyLogs`, `pendingFiles`, `bills`, `microEntries`) require the parent `/users/{userId}` profile document to exist.
3. **Verified Identity**: All read and write operations require an authenticated user with `request.auth.token.email_verified == true`.
4. **Strict Schema & No Shadow Fields**: Every create enforces `hasAll` and `hasOnly` on exact allowed fields; every update enforces `affectedKeys().hasOnly(...)` per action plus `isValid[Entity](incoming())`.
5. **Temporal & Immutability Integrity**: `createdAt == request.time` on create, `updatedAt == request.time` on create and update; `ownerId` and `createdAt` are immutable on update.
6. **Terminal State Locking**: Once a `PendingFile` reaches `status == 'completed'` or a `Bill` reaches `status == 'paid'`, subsequent updates are rejected.
7. **PII Avoidance**: No email, phone, or physical address is stored in Firestore documents.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Cross-User Read**: User B attempts `get` on `/users/userA/dailyLogs/day_1`.
2. **Cross-User List**: User B attempts `list` on `/users/userA/bills`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/userA`.
4. **Identity Spoofing**: User A creates `/users/userA/bills/bill_1` with `ownerId: "userB"`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Orphaned Subcollection Write**: User A attempts to create `/users/userA/dailyLogs/day_1` before `/users/userA` exists.
7. **ID Poisoning**: User A attempts to write to `/users/userA/bills/` with a 300-character invalid document ID containing `$` or spaces.
8. **Value Poisoning / Size Overflow**: User A creates a `DailyLog` with `journalNote` of 5000 characters (> 1000 maxLength) or `deepWorkHours: 99`.
9. **Client Timestamp Forgery**: User A creates a `Bill` with a backdated `createdAt` instead of `request.time`.
10. **Immutable Field Tampering**: User A updates `/users/userA/dailyLogs/day_1` attempting to alter `createdAt` or `dayNumber`.
11. **Terminal State Violation (PendingFile)**: User A attempts to update a `PendingFile` whose existing `status` is already `'completed'`.
12. **Terminal State Violation (Bill)**: User A attempts to update a `Bill` whose existing `status` is already `'paid'`.
