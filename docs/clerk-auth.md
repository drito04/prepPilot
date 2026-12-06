# Clerk authentication

Clerk handles identity and account settings. PrepPilot stores campus profiles, attempts, submissions, and application roles against its own UUIDs. The backend validates Clerk session tokens and resolves roles from the database. A new Clerk identity provisioned by PrepPilot always starts as a student.

## Enable locally

1. Create a Clerk application. Enable email sign-up and verification. Copy the publishable key, secret key, and Frontend API URL for the same instance.
2. Set the following values in the root `.env` file. Keep the secret out of frontend files.

   ```dotenv
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   CLERK_ISSUER=https://your-instance.clerk.accounts.dev
   CLERK_AUTHORIZED_PARTIES=http://localhost:8088,http://localhost:5173
   ```

3. From the repository root, run `docker compose up -d --build --wait`. Open [the sign-in page](http://localhost:8088/login). If using Vite separately, pass only `VITE_CLERK_PUBLISHABLE_KEY` to its PowerShell environment or its `frontend/.env.local`, then restart Vite.
4. Register a test student, verify the email in Clerk, and sign in. Open the account menu in the workspace header to manage the email, password, and security settings. Test Coding or Aptitude to verify that the same user ID is used by the protected APIs.

For production, configure the correct Clerk instance and put your exact HTTPS application origin in `CLERK_AUTHORIZED_PARTIES`. Vite embeds the public key during the frontend build, so rebuild it whenever you change instances.

## Existing accounts and staff

PrepPilot never matches accounts automatically by email. Before switching an existing user, verify their identity and obtain their Clerk user ID in the Clerk Dashboard. Link it to the existing PrepPilot record using privileged database access. This preserves the UUID, role, profile, and history.

```sql
UPDATE app_users
SET clerk_user_id = '<verified Clerk user ID>', updated_at = now()
WHERE id = '<existing PrepPilot UUID>'::uuid AND clerk_user_id IS NULL
RETURNING id, email, role, clerk_user_id;
```

For new staff, let the user register first. Confirm their Clerk user ID and assign the appropriate PrepPilot role with privileged database access. Use `INTERVIEWER` or `ADMIN` only for the intended identity. Clerk user metadata does not grant PrepPilot privileges.

```sql
UPDATE app_users
SET role = 'INTERVIEWER', updated_at = now()
WHERE clerk_user_id = '<verified Clerk user ID>'
RETURNING id, email, role;
```

Selecting a Clerk user in the Clerk Dashboard manages their identity. App-specific permissions remain in PrepPilot. If an account must lose PrepPilot access immediately, disable its application row and revoke its Clerk sessions. Socket connections expire with their Clerk token.

## Authentication modes

With Clerk configured, the old password and OTP endpoints and the password-based admin user creation endpoint are disabled. Spring Boot accepts signed Clerk session tokens and uses Clerk's verified primary email on account initialization and refresh. The realtime service delegates token and role validation to Spring Boot and keeps the session expiry when opening a socket.

The local password flow is still available when both Clerk keys and the issuer are blank. Enrollment in Clerk is separate from the legacy email/password account. Linking relies on the Clerk user ID, and each deployment should use one Clerk instance consistently.
