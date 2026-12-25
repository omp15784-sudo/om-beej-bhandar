# Security Specification — Om Beej Bhandar Cloud Sync

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs exclusively to `userId` (`ownerId == userId == request.auth.uid`) and requires `request.auth.token.email_verified == true`.
2. Shopkeeper phone numbers, villages, bills, and expenses are private PII and cannot be read or listed by any other authenticated or unauthenticated user.
3. All document IDs (`userId`, `shopId`, `productId`, `txId`, `expenseId`, `taskId`, `dateStr`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
4. All creates enforce strict key allowlists (`hasAll` + `hasOnly`), preventing ghost/shadow fields.
5. All updates run the entity validation helper first and restrict changed keys using `affectedKeys().hasOnly(...)` while keeping `ownerId` and `createdAt` immutable.
6. Transactions (`sale` / `payment`) are immutable after creation (`allow update: if false;`) and reference a valid existing `shopId` under the same user.
7. Timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
8. Arrays (`items` max 50, `completedIds` max 100) are strictly bounded and type-guarded on the first element.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get /users/userA/shops/shop_1`.
2. **Cross-Tenant List**: User B attempts `list /users/userA/transactions`.
3. **Unverified Email Write**: User A with `email_verified: false` writes `/users/userA/expenses/exp_1`.
4. **Owner Spoofing**: User A creates `/users/userA/shops/shop_1` with `ownerId: "userB"`.
5. **Shadow Ghost Field**: User A creates `/users/userA/products/prd_1` with extra key `"isAdmin": true`.
6. **ID Poisoning**: User A creates `/users/userA/shops/${"a".repeat(200)}` or with invalid chars `"bad/id$1"`.
7. **Orphan Transaction**: User A creates `/users/userA/transactions/tx_1` referencing non-existent `shopId: "missing_shop"`.
8. **Immutable Bill Mutation**: User A attempts `update /users/userA/transactions/tx_1` to lower `grandTotal`.
9. **Immutable Timestamp Forge**: User A creates `/users/userA/expenses/exp_1` with backdated client `createdAt`.
10. **Negative / Invalid Amount**: User A creates `/users/userA/expenses/exp_1` with `amount: -500`.
11. **Oversized Array Exhaustion**: User A creates `/users/userA/routineLogs/2026-12-25` with 150 `completedIds`.
12. **Profile Role Escalation / Key Tampering**: User A updates `/users/userA/profile/store` adding `"role": "admin"` or changing `ownerId`.
