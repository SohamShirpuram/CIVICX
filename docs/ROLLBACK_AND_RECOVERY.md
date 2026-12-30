# JANA SEVA 3.0 / GURU V3 — Rollback & Recovery Procedure

- **Previous Pushed Commit on `guru feature/authentication-layer`**: `93af9b9`
- **Current Pushed Commit on `guru feature/authentication-layer`**: `232eb63970a6c550532fb8616a98e12f1dce52a2` (`232eb63`)
- **Latest Flyway Migration**: `V19__citizen_direct_registration.sql` (additive `CREATE OR REPLACE FUNCTION foundation.get_user_password_hash(varchar)` — backward compatible with existing `users` and `user_contacts` data; does NOT drop `otp_audit_events` or `external_identities`).

## Safe Rollback Steps
1. Do **not** run destructive Flyway `clean` or drop `V19`.
2. In Render (`srv-dcqe41ajnfac73f7lsi0`), select the previous healthy deploy from the **Events / Deploys** tab and click **Rollback to this deploy** (or redeploy the previous commit).
3. If rolling back environment variables, restore only non-secret feature flags as needed without rotating `JANA_RSA_PRIVATE_KEY_BASE64`, `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET`, or database credentials.
4. Verify `https://guru-qyaw.onrender.com/actuator/health` returns `{"status":"UP"}`.
5. In Netlify (`nanded-muncipal-corp`), publish the previous deploy from the **Deploys** tab if frontend rollback is also required.
