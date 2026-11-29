# Authentication service email OTP

Sign-in sends a one-time code to the email address saved on the account. The
code is valid for five minutes, can be attempted five times, and can be resent
once per minute. Codes are stored as hashes in the authentication service's
memory and are consumed after successful verification; restarting the service
invalidates pending challenges.

Configure SMTP on the auth-service deployment using environment variables:

| Variable | Example | Purpose |
|---|---|---|
| `MAIL_HOST` | `smtp.gmail.com` | SMTP server |
| `MAIL_PORT` | `587` | SMTP port |
| `MAIL_USERNAME` | Your SMTP account | SMTP login |
| `MAIL_PASSWORD` | Your provider app password | SMTP credential |
| `MAIL_FROM` | `noreply@example.com` | Verified sender address |
| `MAIL_SMTP_AUTH` | `true` | Enable SMTP authentication |
| `MAIL_SMTP_STARTTLS` | `true` | Enable STARTTLS |

For Gmail, use a Google App Password rather than your normal account password.
Set these values in the host's secret/environment-variable settings; do not
commit them to source control. The frontend and auth service must both be
deployed, and the API gateway must route `/auth/**` to the auth service for
public sign-in to work.

## Run locally with Gmail OTP

1. Enable 2-Step Verification on the Gmail account and create an App Password
   for UrbanGlide. Never use your normal Gmail password.
2. Stop any existing auth-service process listening on port `8081`.
3. From PowerShell, run `.\auth-service\run-local-with-gmail-otp.ps1` at the
   repository root. Enter the Gmail address and App Password at the hidden
   prompts. The helper keeps the credential in process environment only; it
   does not write it to a file.
4. Start the frontend production preview from `urbanglide-frontend` with
   `npm run preview`. Its `/api/auth` requests are proxied to the local auth
   service, including when preview is exposed through a Cloudflare quick
   tunnel. The auth service also requires its configured PostgreSQL database.

The local helper does not publish the backend. A public deployment must set
the same SMTP variables as deployment secrets and route the public frontend's
`/api/auth` requests to the deployed auth service over HTTPS.

## Run locally without email

For local development only, start the auth service with
`.\auth-service\run-local-test-otp.ps1` from the repository root and use
`123456` as the verification code. The fixed code is accepted only when Spring's
`local` profile is active and is not included in the default or production
configuration. Do not deploy the `local` profile or expose this test mode
publicly. This mode still requires a registered account and valid password.
