# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Global Default-Deny**: All unmatched paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Admin Gate**: Only authenticated users with `email_verified == true` and an authorized admin email (`sarvottamyadav789@gmail.com` or `gbclasses8@gmail.com`) or an entry in `/admins/{uid}` satisfy `isAdmin()`.
3. **Permanent Custom Platforms (`/custom_platforms/{platformId}`)**: Publicly readable; only `isAdmin()` can create valid documents with `createdBy == request.auth.uid` and `createdAt == request.time`; updates and deletes are permanently forbidden (`allow update, delete: if false`).
4. **Carousel Banners (`/carousel_banners/{bannerId}`)**: Publicly readable; only `isAdmin()` can create or delete; updates are forbidden.
5. **Posts & Polls (`/posts/{postId}`)**: Publicly readable; only `isAdmin()` can create or delete; non-admin updates are strictly limited to `optionVotes`, `totalVotes`, and `reactionCounts` via `affectedKeys().hasOnly(...)` with immutable post metadata.
6. **Private Comments (`/private_comments/{commentId}`)**: Only `isAdmin()` can read (`get`, `list`) or `delete`; creation requires `exists(/databases/$(database)/documents/posts/$(data.postId))` and `createdAt == request.time`.
7. **Global App Config (`/app_config/{configId}`)**: Publicly readable; only `isAdmin()` can create or update with `updatedAt == request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Unverified Admin Email Spoof**: `{ name: "Hack", url: "https://x.com", iconUrl: "/a.png", createdBy: "uid1", createdAt: request.time }` with `email: "sarvottamyadav789@gmail.com"` and `email_verified: false` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Platform Create**: Adding `isVerified: true` to `/custom_platforms/{id}` -> `PERMISSION_DENIED` (`hasOnly` check).
3. **Permanent Platform Delete Attempt**: Admin attempting `deleteDoc(doc(db, 'custom_platforms', id))` -> `PERMISSION_DENIED`.
4. **Spoofed `createdBy` UID**: Admin creating `/carousel_banners/{id}` with `createdBy: "other_uid"` -> `PERMISSION_DENIED`.
5. **Client-Forged Timestamp**: Creating `/posts/{id}` with a past `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
6. **Student Modifying Post Title During Vote**: Updating `/posts/{id}` with modified `title` alongside `optionVotes` -> `PERMISSION_DENIED`.
7. **Student Adding Arbitrary Emoji Key**: Updating `/posts/{id}` `reactionCounts` with key `"💀"` -> `PERMISSION_DENIED`.
8. **Student Vote Inflation (+50 in one update)**: Updating `/posts/{id}` where `newData.totalVotes - oldData.totalVotes > 1` -> `PERMISSION_DENIED`.
9. **Orphaned Private Comment**: Creating `/private_comments/{id}` pointing to non-existent `postId` -> `PERMISSION_DENIED` (`exists()` check).
10. **Unauthorized Private Comment Read**: Non-admin calling `getDocs(collection(db, 'private_comments'))` -> `PERMISSION_DENIED`.
11. **Oversized Icon Payload (DoW)**: Creating `/custom_platforms/{id}` with `iconUrl.size() > 200000` -> `PERMISSION_DENIED`.
12. **Path ID Poisoning**: Targeting document ID with special characters or length > 128 -> `PERMISSION_DENIED` (`isValidId` check).
