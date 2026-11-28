# Chatly Firestore Security Specification & Attack Payloads

## 1. Data Invariants
1. **User Identity Invariant**: A user can only create, update, or delete their own profile (`/users/{userId}` where `userId == request.auth.uid`). No user may modify another user's profile, username, or settings.
2. **Chat Membership Invariant**: A user can only read, list, or write to a chat if they are an active member in the `participants` list.
3. **Message Authenticity Invariant**: A message (`/chats/{chatId}/messages/{messageId}`) can only be created by an authenticated user whose `uid == senderId`, and that user must be a participant in the parent `/chats/{chatId}` document.
4. **Message Modification Invariant**: Users may only edit or delete their own sent messages. Other participants may only append their own UID to `reactions` or `readBy`.
5. **Status Ownership Invariant**: Only the creator (`userId == request.auth.uid`) can create or delete their status. Other authenticated contacts may only register their view in the `viewers` array.
6. **Call Signaling Privacy Invariant**: WebRTC call signaling documents (`/calls/{callId}`) can only be read, created, or updated by either the `callerId` or `receiverId`.

---

## 2. The Dirty Dozen Payloads (Designed to Fail)
1. **Payload 1 (User Impersonation Write)**: Attacker `user_B` attempts to update `user_A`'s bio or username in `/users/user_A`.
2. **Payload 2 (Unverified Chat Infiltration)**: Attacker `user_C` attempts to read `/chats/chat_AB` where `participants` are only `[user_A, user_B]`.
3. **Payload 3 (Spoofed Message Sender)**: Attacker `user_B` sends a message with `senderId: "user_A"` into a group chat.
4. **Payload 4 (External Message Injection)**: Non-participant `user_C` attempts to write a message into `/chats/chat_AB/messages/msg_999`.
5. **Payload 5 (Hostile Message Deletion)**: User `user_B` attempts to delete a message sent by `user_A`.
6. **Payload 6 (Oversized Message Denial-of-Wallet)**: An attacker attempts to create a message with a 2MB raw junk string in `text`.
7. **Payload 7 (Status Deletion by Third-Party)**: User `user_B` attempts to delete user `user_A`'s status document.
8. **Payload 8 (Eavesdropping on Private Call)**: User `user_C` attempts to read call signaling session `/calls/call_AB` between `user_A` and `user_B`.
9. **Payload 9 (Call Hijacking)**: Attacker `user_C` attempts to modify the WebRTC `answer` in `/calls/call_AB`.
10. **Payload 10 (Chat Administrator Privilege Escalation)**: Regular participant `user_B` attempts to modify `adminIds` in group chat `/chats/group_1` without being in `adminIds`.
11. **Payload 11 (Arbitrary Collection Traversal)**: Unauthenticated visitor attempts to read `/chats` or `/users`.
12. **Payload 12 (Negative or Corrupt Status Timestamps)**: Attacker writes a status with expiration date in the past or invalid schema structure.
