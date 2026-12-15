# Authentication

All auth endpoints are under `/api/auth`.  
Sessions are maintained via a signed **httpOnly cookie** — no tokens in `localStorage`.

---

## Endpoints

| Method | Path               | Auth required |
|--------|--------------------|---------------|
| POST   | `/api/auth/register` | No          |
| POST   | `/api/auth/verify-email` | No       |
| POST   | `/api/auth/resend-verification` | No |
| POST   | `/api/auth/login`    | No          |
| POST   | `/api/auth/logout`   | No          |
| GET    | `/api/auth/me`       | Yes         |

---

## POST /api/auth/register

Creates a new unverified user account and sends a six-digit OTP to the email address. The account must be verified before login.
Self-registration is limited to `ATTENDEE`, `VENDOR`, and `ORGANIZER`; administrative roles cannot be assigned through this endpoint.
Organizer self-registration is intentional. Organizers must verify their email before signing in, complete their profile, and receive admin approval before creating events.
Organizer profiles start in `PENDING_APPROVAL`. Editing an approved profile returns it to pending review.

**Request body**
```json
{
  "firstname": "Jane",
  "lastname": "Doe",
  "email": "jane.doe@example.com",
  "role": "ORGANIZER",
  "password": "SecurePassword123!",
  "organizationName": "Example Events",
  "phone": "+27123456789",
  "organizationDescription": "We organize community events."
}
```

| Field                    | Type   | Required | Rules |
|--------------------------|--------|----------|-------|
| `firstname`              | string | Yes      | 1–80 characters |
| `lastname`               | string | Yes      | 1–80 characters |
| `email`                  | string | Yes      | Valid email, at most 254 characters |
| `role`                   | string | Yes      | `ATTENDEE`, `VENDOR`, or `ORGANIZER` only |
| `password`               | string | Yes      | At least 8 characters; uppercase, lowercase, number, and special character |
| `organizationName`       | string | Organizer | 2–120 characters |
| `phone`                  | string | No       | If supplied for an Organizer, valid phone number with at least 7 digits |
| `organizationDescription`| string | No       | Organizer description, at most 500 characters |

**Responses**

| Status | Meaning                  | Body                                                                 |
|--------|--------------------------|----------------------------------------------------------------------|
| 201    | Account created          | `{ success: true, message: "...", data: { email, role } }` |
| 400    | Validation failed        | `{ success: false, message: "..." }`                                 |
| 409    | Email already registered | `{ success: false, message: "Email already registered" }`            |

Organizer profile details are saved with the user account in the same transaction. The OTP expires after 10 minutes. OTP values are stored only as bcrypt hashes.

## Organizer profile

The authenticated Organizer can view and update only their own profile. The profile endpoints use the account ID from the authenticated session; callers cannot select another account or update roles, email addresses, or passwords through these routes.

| Method | Path | Auth required |
|--------|------|---------------|
| GET | `/api/organizer/profile` | Organizer |
| PUT | `/api/organizer/profile` | Organizer |

`PUT` accepts `firstname`, `lastname`, `organizationName`, `phone`, and `organizationDescription`. First and last names are limited to 80 characters, organization name to 2–120, phone to 30, and description to 500. Phone and description may be empty. Password changes remain on the existing authenticated password-change flow.

The profile response includes `profileApprovalStatus` (`PENDING_APPROVAL` or `APPROVED`). Updating any profile detail resets approval to `PENDING_APPROVAL`.

Admins can review Organizer profiles through `/api/users/organizers` and approve a complete profile with `PATCH /api/users/organizers/:id/approve-profile`. Event creation and event submission are rejected with HTTP 403 until the Organizer has a complete, approved profile.

## POST /api/auth/verify-email

Verifies an account using the OTP sent during registration.

**Request body**
```json
{
  "email": "jane.doe@example.com",
  "code": "123456"
}
```

The endpoint allows five failed attempts. A successful verification marks the
user's email as verified and deletes the OTP record.

## POST /api/auth/resend-verification

Sends a new six-digit OTP for an unverified active account. The previous code
is replaced, the ten-minute expiry is restarted, and the failed-attempt count
is reset. Resend requests are limited to one per 60 seconds.

**Request body**
```json
{
  "email": "jane.doe@example.com"
}
```

The verification screen displays the ten-minute countdown and informs the user
that they have five attempts to enter the code.

---

## POST /api/auth/login

Authenticates a user and sets an `auth_token` httpOnly cookie.

**Request body**
```json
{
  "email": "jane.doe@example.com",
  "password": "securepassword123"
}
```

**Responses**

| Status | Meaning            | Body                                                                 |
|--------|--------------------|----------------------------------------------------------------------|
| 200    | Login successful   | `{ success: true, data: { id, firstname, lastname, email, role, createdAt } }` |
| 400    | Missing fields     | `{ success: false, message: "email and password are required" }`     |
| 401    | Wrong credentials  | `{ success: false, message: "Invalid email or password" }`           |
| 403    | Email not verified | `{ success: false, message: "Please verify your email before signing in" }` |
| 429    | Too many attempts  | `{ success: false, message: "...", retryAfter: 900 }` |

Login allows 10 unsuccessful attempts per IP in 15 minutes. Successful logins
do not consume this quota. When limited, `retryAfter` and the `Retry-After`
header indicate how many seconds remain before another attempt.

On success, the server sets:
```
Set-Cookie: auth_token=<jwt>; HttpOnly; SameSite=Lax; Max-Age=604800
```

The same `401` message is returned for both a wrong email and a wrong password — this prevents email enumeration.

---

## POST /api/auth/logout

Clears the `auth_token` cookie.

**No request body required.**

**Response**
```json
{ "success": true, "message": "Logged out" }
```

---

## GET /api/auth/me

Returns the currently authenticated user. Requires the `auth_token` cookie to be present.

**Response — 200**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "firstname": "Jane",
    "lastname": "Doe",
    "email": "jane.doe@example.com",
    "role": "ATTENDEE",
    "createdAt": "2025-01-01T00:00:00.000Z"
  }
}
```

| Status | Meaning                    | Body                                                          |
|--------|----------------------------|---------------------------------------------------------------|
| 200    | Authenticated              | User object                                                   |
| 401    | No cookie / invalid token  | `{ success: false, message: "Not authenticated" }`            |
| 401    | Expired token              | `{ success: false, message: "Invalid or expired session" }`   |

---

## Security

- Passwords are hashed with **bcrypt** (cost factor 12).
- `password_hash` is never returned in any response.
- Plain-text passwords and hashes are never written to server logs.
- The JWT is signed with `JWT_SECRET` and stored in an **httpOnly cookie** — inaccessible to JavaScript.
- CORS is configured with `credentials: true` so cookies are sent cross-origin from the frontend.
- Wrong email and wrong password return the **same error message** to prevent email enumeration.
- A dummy bcrypt compare is performed when no user is found to prevent timing-based enumeration.

---

## Postman Test Cases

> Enable **"Send cookies"** in Postman settings (Cookies tab) so the `auth_token` cookie persists between requests.

---

### 1. Successful registration

- `POST http://localhost:5000/api/auth/register`
- Body:
  ```json
  {
    "firstname": "Jane",
    "lastname": "Doe",
    "email": "jane.doe@example.com",
    "role": "ATTENDEE",
    "password": "securepassword123"
  }
  ```
- Expected: `201` — registration succeeds and a verification code is emailed

---

### 2. Successful login

- `POST http://localhost:5000/api/auth/login`
- Body:
  ```json
  {
    "email": "jane.doe@example.com",
    "password": "securepassword123"
  }
  ```
- Expected: `200` — user object, `Set-Cookie: auth_token=...` header present

---

### 3. Session persistence (simulate browser refresh)

- `GET http://localhost:5000/api/auth/me`
- No body — Postman will send the cookie from step 2 automatically
- Expected: `200` — same user object returned

---

### 4. Logout

- `POST http://localhost:5000/api/auth/logout`
- Expected: `200` — `{ "success": true, "message": "Logged out" }`, cookie cleared

---

### 5. Access /me after logout

- `GET http://localhost:5000/api/auth/me`
- Expected: `401` — `"Not authenticated"`

---

### 6. Wrong password

- `POST http://localhost:5000/api/auth/login`
- Body:
  ```json
  {
    "email": "jane.doe@example.com",
    "password": "wrongpassword"
  }
  ```
- Expected: `401` — `"Invalid email or password"`

---

### 7. Wrong email

- `POST http://localhost:5000/api/auth/login`
- Body:
  ```json
  {
    "email": "nobody@example.com",
    "password": "securepassword123"
  }
  ```
- Expected: `401` — `"Invalid email or password"` (same message as wrong password)

---

### 8. Duplicate email on register

- Send the same request as test 1 again
- Expected: `409` — `"Email already registered"`

---

### 9. Invalid email format on register

- Body:
  ```json
  {
    "firstname": "Jane",
    "lastname": "Doe",
    "email": "not-an-email",
    "role": "ATTENDEE",
    "password": "securepassword123"
  }
  ```
- Expected: `400` — `"Invalid email address"`

---

### 10. Password too short on register

- Body:
  ```json
  {
    "firstname": "Jane",
    "lastname": "Doe",
    "email": "jane2@example.com",
    "role": "ATTENDEE",
    "password": "short"
  }
  ```
- Expected: `400` — `"Password must be at least 8 characters"`

## Platform Admin bootstrap and administration

The backend provisions the initial Platform Admin before opening its HTTP
listener when all four deployment variables are configured:
`PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_FIRSTNAME`,
`PLATFORM_ADMIN_LASTNAME`, and `PLATFORM_ADMIN_INITIAL_PASSWORD`. Use secret
management for the password and require at least 12 characters. The bootstrap
only creates an account when no Platform Admin exists, never changes an
existing account's password, and marks the initial password for replacement
after sign-in. If a Platform Admin already exists, later startups do not create
another one. No default Platform Admin credential is shipped in the seed data.
Apply the database migrations before starting the backend so the forced
password-change and audit-log tables are available.

Platform Admins can use the protected `/api/platform-admin/admins` endpoints to
list Admin accounts, create an Admin, and activate/deactivate an Admin. On
creation, a cryptographically generated temporary password is emailed to the
new administrator, stored only as a bcrypt hash, and required to be changed
before other authenticated API routes are available.

Admins and Platform Admins can use `GET /api/users/organizers` and
`POST /api/users/organizers` to list and create Organizer accounts. Creation
validates names and email addresses, normalizes email casing, and rejects
duplicate accounts. The Organizer is created with a random password stored
only as a bcrypt hash. A cryptographically generated temporary password is
emailed over TLS; it is never returned by the API or logged. Organizers must
sign in with this temporary password and establish a permanent password before
accessing authenticated account functionality. When a password change is
required, the new password must be at least 8 characters and include uppercase,
lowercase, numeric, and special characters. Delivery failures are reported and
the unclaimed account is removed so an administrator can retry.

`POST /api/auth/change-password` accepts `currentPassword` and
`newPassword`. The current password must be valid and the new password must be
at least eight characters and different from it.

Password recovery uses `POST /api/auth/forgot-password` and
`POST /api/auth/reset-password`. Recovery requests return the same success
response whether or not an active account exists. Reset codes expire after ten
minutes, are single-use, and are invalidated after a successful reset. Admin
recovery requests, completions, password changes, account creation, and status
changes are recorded in the append-only application audit log. Authorized
Platform Admins can review the most recent 100 entries at
`GET /api/platform-admin/audit-logs`; audit entries exclude credentials,
passwords, and reset codes.

### Platform Admin acceptance checks

- Start the backend with all bootstrap variables set and an empty database;
  confirm the configured Platform Admin can sign in, is prompted to change
  their password, and is not created again after a restart.
- Start with an existing Platform Admin; confirm its password is unchanged.
- As a Platform Admin, create an Admin with a new email; confirm the invitation
  arrives, the temporary credential is accepted only until the required
  password change, and duplicate emails return `409`.
- As an Admin or Platform Admin, create an Organizer; confirm a one-time setup
  link arrives, expires after 24 hours, cannot be reused, and enables the
  account only after the organizer sets a permanent password. Confirm invalid
  fields and duplicate emails are rejected and no password or setup token is
  stored or logged in plaintext.
- Repeat the create request without authentication and with an `ADMIN` session;
  confirm both are denied. Confirm `ADMIN` cannot access audit history.
- Request recovery for both a registered and unregistered email; confirm both
  receive the same API response. Verify a valid code works once, expires after
  ten minutes, and a completed recovery appears in audit history.
- Confirm creation, status changes, initial provisioning, recovery, and
  password changes appear in audit history without credential values. Direct
  attempts to update or delete audit rows are rejected by the database trigger.
