# Security Specification & TDD Plan (`PeríciaCrim` Firestore Rules)

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the verified authenticated owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`).
2. User profile documents (`/users/{userId}`) contain PII (`email`) and must never be listed or read by other authenticated users.
3. Catalog partitions (`/users/{userId}/catalogs/{catalogId}`) must belong to an existing parent user document and only use keys in `['core', 'delegados', 'tipos', 'modelos', 'usuarios']`.
4. Individual demand documents (`/users/{userId}/demandas/{demandaId}`) must maintain immutable `ownerUid`, `demanda`, and `createdAt`, and validate server timestamps (`request.time`), bounded array sizes, and valid `modalidade` (`'laudo' | 'it' | 'errata'`).
5. Photo attachments (`/users/{userId}/demandas/{demandaId}/fotos/{fotoId}`) must pass the Master Gate checking that the parent demand exists and belongs to `request.auth.uid`, and stay within `url.size() <= 850000`.
6. List queries on `catalogs`, `demandas`, and `fotos` must enforce `resource.data.ownerUid == request.auth.uid` inside the rule itself.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Read:** Reading `/users/uid1/demandas/00170515-92` with `request.auth == null`.
2. **Unverified Email Spoof:** Writing `/users/uid1` with `email_verified: false`.
3. **Cross-Tenant Read:** User `uid2` reading `/users/uid1` or `/users/uid1/demandas/00170515-92`.
4. **Cross-Tenant List:** User `uid2` listing `/users/uid1/demandas`.
5. **Identity Spoofing on Create:** User `uid1` creating `/users/uid1/demandas/00170515-92` with `ownerUid: "uid2"`.
6. **Shadow / Ghost Field Injection:** Creating a `DemandaRecord` with extra field `isAdmin: true`.
7. **Oversized ID Poisoning:** Creating `/users/uid1/demandas/<150-char-invalid-id>` or characters like `../bad`.
8. **Timestamp Forgery:** Creating or updating a demand with `createdAt` or `updatedAt` set to a client-supplied past timestamp instead of `request.time`.
9. **Immutable Field Mutation:** Updating `ownerUid` or `demanda` or `createdAt` on an existing `DemandaRecord`.
10. **Orphaned Subcollection Write:** Creating a photo under `/users/uid1/demandas/nonexistent/fotos/1` when the parent demand does not exist.
11. **Value Poisoning on Whitelisted Update:** Updating `demanda` with `modalidade: "invalid_mode"` or `itens: "not-a-list"`.
12. **Unbounded Payload / Denial-of-Wallet:** Creating a `DemandaFoto` with `url` > 850,000 bytes or `observacao` > 4,000 chars.
