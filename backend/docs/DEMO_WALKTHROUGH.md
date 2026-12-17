# End-to-end Swagger walkthrough

Start the backend and use `/api/docs`. Save IDs returned by each step; never type the literal placeholders. Re-authorize when changing accounts.

## Prepare roles and catalogue

1. Log in as Owner. Create an Administrator, Mechanic, Store Manager and Customer through `POST /users` with unique emails and passwords. For a new customer via public registration, use `POST /auth/register` instead.
2. As Owner, create a service with `POST /services`, then a package with `POST /packages` including its service ID, and a bay with `POST /bays`.
3. Create the Mechanic's worker profile with `POST /workers`, using the Mechanic user's ID.

## Customer booking → workshop invoice

1. Log in as Customer. Create `POST /customers/me`, then `POST /vehicles`.
2. Get `/bookings/available-slots` with a future date and package ID. Create `POST /bookings` using the returned time, vehicle ID and package ID.
3. Optional pickup: configure actual workshop coordinates/rate in `.env`, restart, then use `/pickups/estimate` and `POST /pickups`. The estimate is straight-line distance.
4. Log in as Owner. Use `GET /bookings/admin` to see bookings. Create `POST /jobs/create`, then `PUT /jobs/{jobId}/assign` with the worker ID and bay ID.
5. Log in as Mechanic. Check in with `POST /attendance/check-in`. Read `/jobs/assigned`, submit an inspection, and advance the job through Inspection → In-Repair → Quality-Check → Completed. Use AwaitingParts when needed. Do not send price overrides as Mechanic.
6. Completion automatically creates an invoice, closes the booking and cancels pending booking reminders. As Owner, record a received payment with `POST /invoices/{invoiceId}/payments`. As the owning Customer, download `/invoices/{invoiceId}/pdf` and read vehicle history.
7. Customers can read only their jobs, photos and invoices. Socket.IO uses `auth: { token: accessToken }`, event `join_job` with numeric job ID and acknowledgement; listen for `status_updated`. Other customers are denied.

## Parts requisition

1. As Store Manager, create a part using `/inventory/parts` with `unit_cost`, `unit_price`, initial workshop/web stock and low-stock threshold.
2. As the assigned Mechanic, use `/inventory/requisitions` with job ID and part quantities before completion.
3. Store Manager approves through `/inventory/requisitions/{id}/decision`. Insufficient stock rolls back the whole approval. Issued parts are included in the completion invoice at their captured price.

## Store purchase

1. Store Manager creates a category and product. Product must link to an inventory part with web stock. Add optional make/model/year compatibility.
2. Customer browses `/store/products`, sets quantity using `/store/cart/items/{productId}`, then posts `/store/checkout` with address, COD or Bank Transfer, and a unique idempotency key of at least eight characters.
3. Checkout reserves stock. Store Manager advances Placed → Packed → Dispatched → Delivered. Record the full received payment through `/store/orders/{id}/payments` with `kind: Payment`.
4. To cancel a paid, undispatched order, first record `kind: Refund`, then cancel. Stock is released once. No post-dispatch return workflow or online payment processing is claimed.

## Reviews, agents and finance

1. Owning Customer submits SERVICE review for completed booking, or PRODUCT review for delivered order. Send only the corresponding target ID. BERT output is null until configured; reviews still work.
2. Store Manager or Owner may report a review via PUT /reviews/{id}/flag with a reason. Only Owner may hide or restore it via PUT /reviews/{id}/visibility with a boolean hidden. Administrator reads insights and audit logs and manages settings. Owner records expenses and reads profit/loss.
3. Administrator enables the booking agent in Settings. The customer sends messages until a complete summary is shown. Confirm via POST /agents/conversations/{id}/book with confirmed set to true and the latest confirmation_id. Only the returned booking establishes a reservation. Keep symptom generation disabled.
4. Maintenance reminders and notifications are private to the signed-in user. Scheduled delivery requires both `REMINDERS_ENABLED=true` in `.env` and `agents.reminder.enabled=true` in Settings.

Do not include the Swagger Curl section in screenshots shared with others; it contains authorization tokens and may contain passwords.
