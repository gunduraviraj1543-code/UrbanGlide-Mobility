# UrbanGlide frontend

UrbanGlide is a React, TypeScript, and Vite application for the UrbanGlide Mobility platform.

## Run locally

1. Start the API gateway and the backend services from the repository root.
2. From this directory, install dependencies and start Vite:

   ```sh
   npm install
   npm run dev
   ```

3. Open the URL printed by Vite (by default, `http://localhost:5173`).

For local development, API requests use the same-origin `/api` path and Vite
proxies them to `http://localhost:8080`, avoiding browser CORS preflight
problems. Set `VITE_API_BASE_URL` to a different API base URL only when the
deployment environment provides the corresponding route or CORS configuration.

## Driver verification integration

The existing `POST /drivers/register` API accepts only `name`, `phone`,
`vehicleNumber`, `vehicleType`, and `available`. The portal sends only those
supported fields and creates the driver as unavailable. Aadhaar, address,
email, emergency contact, licence/RC/insurance details, bank details, profile
photo, and selected document files are not sent to the server or saved in
browser storage. Selected files are held only in page memory and cleared after
the basic driver profile is created.

The current backend does not provide a driver application API, private document
upload/storage, document verification status or review, or payout-details
endpoints. The portal therefore displays **Pending** as a frontend-only status;
it cannot represent a server-approved or rejected application. Complete
verification requires authenticated APIs with private storage and explicit
authorization before any identity documents can be reviewed or retrieved.

The driver service also has no endpoint that links its driver profile to the
signed-in account, and the ride service has no driver-specific assigned-ride
feed. The driver dashboard states these limitations instead of showing other
drivers' or riders' records as if they belonged to the current account.

## Features

- Public landing page, account registration, and JWT sign-in.
- Role-aware protected dashboards: rider navigation includes Overview, Book
  Ride, My Rides, Payments, Subscriptions, and Profile; driver accounts receive
  a separate Driver Dashboard and Profile navigation.
- Rider dashboard with ride booking, own ride history, and payment history;
  driver assignment and driver-only ride actions are not exposed to riders.
- Driver dashboard with a multi-step registration portal, vehicle and
  insurance details, private in-memory document selection, masked Aadhaar
  review, and verification guidance.
- Subscription plan purchase and the backend's demonstration payment activation.
- Responsive navigation and loading, empty, and request-error states.
- No admin management features are exposed because the current frontend/API
  integration does not provide verifiable admin permissions.

## Checks

```sh
npm run lint
npm run build
```
