# Code review guidelines

Review changes to the public website, Netlify Functions and Supabase migrations together. Verify the final pull request head and its CI results; approval must reflect an actual review.

- Prioritize payment eligibility, ticket capacity, duplicate admission, interview booking conflicts, privacy and authorization failures.
- Keep server credentials out of browser bundles, logs, examples, Git history and generated artifacts.
- Database changes must preserve existing records, restrict sensitive routines to server identities, and keep required audits in the same transaction as their mutations.
- Check retry and concurrency behavior for checkout, invitations, email queues and interview availability.
- State required migration order and any external integration checks that local fixtures cannot establish.
- Do not send real candidate/customer emails or change production records as part of a review without explicit user authorization.
- Treat dependency major versions as compatibility work. Check peers, types, runtime behavior and browser workflows before approval.
- Run relevant automated checks and report any unresolved failures or risks accurately. Do not promise that local test results prove all live integrations work.
