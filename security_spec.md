# Security Spec
## Data Invariants
1. An \`educator\` or \`child\` profile must explicitly exist in \`users\` with correct \`uid\`.
2. A \`child\` document can only be edited by the associated educator (or themselves for updates like \`lastActive\`, though child modification should be tightly controlled).
3. \`stages\` can only be created by educators.
4. \`challenges\` belong to \`stages\`.
5. \`submissions\` belong to \`children/{childId}\` and must align with the child's \`currentStageId\` or similar, though rules can just check ownership. Only the child can create submissions, only the educator can update \`awardedPoints\` and \`status\` to terminal states.

## The "Dirty Dozen" Payloads
1. Cross-Child Write: Child A attempts to update Child B's document.
2. Educator Spoof: Child tries to update their own role or `educatorId`.
3. Challenge Forgery: Child creates a new challenge.
4. Stage Skips: Child updates their own `currentStageId`.
5. Point Inject: Child attempts to update their own `points` or `awardedPoints`.
6. Orphan Submissions: Creating a submission for a non-existent challenge or stage.
7. Shadow Field: Creating a submission with a fake `isAdmin` field.
8. Unverified Email spoof.
9. ID Poisoning: Creating a stage with a 3000-character ID.
10. State Reversion: Re-submitting an already approved submission.
11. PII Leak: Querying all users' emails without admin check.
12. Denial of Wallet: Pushing massive arrays or infinite sub-documents.

## The Test Runner
A complete firestore.rules.test.ts file will verify all "Dirty Dozen" payloads return PERMISSION_DENIED.
