# AgriRent rental UI update

## Files
Copy the folders and files in this ZIP into the root of the existing AgriRent project and allow the files to be replaced. This is an overlay patch, not a complete project archive.

## One-time database update
Run `supabase/migrations/202612030001_prevent_duplicate_active_rental_requests.sql` once in Supabase Dashboard → SQL Editor → New query → Run. Do not rerun it after it succeeds. This updates the existing `create_rental_request` RPC so duplicate active requests are blocked by the database as well as the booking form.

An active request means `pending`, `approved`, or `ongoing`. A farmer may request the same listing again after the earlier request is `rejected`, `cancelled`, or `completed`.

## UI changes
- Rental request success and duplicate-request messages are prominent, larger status panels.
- A farmer cannot submit another request for the same listing while an active request exists.
- The receipt button is visibly disabled until the owner has approved and countersigned the agreement. The page checks for approval automatically.
- The print view is isolated in a body-level print root to avoid printing the hidden dashboard layout as blank pages.
- Handover and return actions are renamed to confirm the signed physical receipt sections.
- The obsolete refresh instruction has been removed.
- Damage reports are explained as a shared written record between the farmer and owner. They do not currently trigger admin review or determine liability.

## Verify
1. Submit a request and confirm the success panel is prominent.
2. Try requesting the same listing again while the first request is pending; the button should be disabled and the database should reject duplicate RPC submissions.
3. Approve and countersign the request as owner. The receipt button should enable without a manual refresh.
4. Print/save the receipt and check that only the receipt prints, without extra blank dashboard pages.
5. Confirm the signed handover receipt and signed return receipt flow from both accounts.
