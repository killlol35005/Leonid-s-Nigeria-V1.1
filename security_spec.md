# GAMEZONE Security Specification

## 1. Data Invariants
1. Every new player starts with exactly `1000` coins, `role: 'user'`, `packsOpened: 0`, `winsCount: 0`, and `dailyStreak: 0`.
2. Private user data (`email`, coin balance, cards, inventory, transactions) is strictly isolated under `/users/{userId}` and readable only by the owner or verified admin.
3. Public friend discovery uses non-PII `/usernames/{usernameLower}` (exact `get` only, no `list`) and `/public_profiles/{userId}` (no email).
4. Users cannot self-assign `role: 'admin'`, arbitrarily grant coins, bypass daily reward cooldown (20h), bypass mini-game reward cooldown (8s), or exceed per-reward caps (daily `<= 250`, mini-game `<= 60`).
5. Every transaction record in `/users/{userId}/transactions/{txId}` is create-only (`update`/`delete` denied) to prevent duplicate transaction processing.
6. Friends, gifts, and trades use strict participant lists (`size() == 2`), terminal state locking (`accepted`, `completed`, `reclaimed`), and escrow so one player can never directly modify another player's private collection or balance.
7. Only verified admins (`killlol35005@gmail.com` with `email_verified == true` or doc in `/admins/{uid}`) may create/update/delete catalog cards, packs, or virtual products.

## 2. Dirty Dozen Attack Payloads
1. Self-grant admin on signup: `{ uid: "u1", role: "admin", coins: 1000, ... }` -> DENIED.
2. Start with inflated coins: `{ uid: "u1", role: "user", coins: 999999, ... }` -> DENIED.
3. Unlimited coin update: `{ coins: 50000, totalEarned: 50000, updatedAt: serverTime }` -> DENIED.
4. Rapid daily reward double-claim inside 20h window -> DENIED.
5. Over-cap mini-game reward (`+500` coins instead of `<= 60`) -> DENIED.
6. Shadow field injection on user update (`{ isVip: true }`) -> DENIED.
7. Duplicate transaction replay (updating existing `txId`) -> DENIED.
8. Non-owner reading another player's `/users/{otherUid}` email or cards -> DENIED.
9. Non-admin creating/editing `/catalog_packs/basic` price to `0` -> DENIED.
10. Unverified email spoofing admin email (`email_verified: false`) -> DENIED.
11. Accepting another user's gift twice (`accepted` -> `accepted`) -> DENIED.
12. Unscoped `list` query on `/notifications` without `recipientUid == auth.uid` -> DENIED.
