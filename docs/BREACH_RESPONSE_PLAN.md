# Data breach response plan

Applies to DR. SparkPlay (the software) and the centres that use it. It follows the OAIC's
Notifiable Data Breaches scheme (Privacy Act 1988, Part IIIC). This is an operational plan,
not legal advice.

## Who does what

| Role | Person | Job |
|---|---|---|
| Response lead | DR. SparkPlay operator (Dan) | Runs the response, decides on notification |
| Centre contact | Each affected centre's Director | Tells their families and staff, regulator if needed |
| Technical | Whoever has Supabase/Vercel admin | Contains, investigates, preserves logs |

The **centre** owns its records (children, families, staff). DR. SparkPlay processes them on
the centre's behalf. When a breach comes from the software, DR. SparkPlay tells each affected
centre within **24 hours** of confirming it, and both agree who sends the OAIC notice so one
notice covers both where the law allows.

## The four steps (OAIC model)

1. **Contain (first hours)**
   - Revoke leaked keys: Supabase service role key, Anthropic key, Stripe keys, CRON_SECRET.
   - Remove exposed sessions: sign out all users from Supabase Auth if credentials may be stolen.
   - If a storage bucket or link leaked, make it private and rotate signed URLs.
   - Do not delete evidence. Export the Supabase logs and the app's audit log.
2. **Assess (aim for 72 hours; the law allows 30 days)**
   - What data, how many people, which centres, whether children's or health information is involved.
   - Is serious harm likely? Children's health, photos, addresses and court orders count as high risk.
3. **Notify (as soon as practicable once serious harm is likely)**
   - OAIC: online Notifiable Data Breach form.
   - Affected people: by email and in-app notice. Say what happened, what data was involved, and what they should do.
   - Centres: also consider their regulator (serious incident) and any child-protection duty.
   - The Privacy Act Tranche 2 draft proposes a 72-hour deadline. Plan to that now.
4. **Review (within 2 weeks)**
   - Root cause, fix, and update this plan. Record it in the centre's compliance history if relevant.

## Contacts

- OAIC: https://www.oaic.gov.au/privacy/notifiable-data-breaches
- ACSC / ReportCyber: https://www.cyber.gov.au/report-and-recover
- Supabase support, Vercel support (via their dashboards).

## Test it

Run a 30-minute tabletop exercise each year (e.g. "a staff phone with an old session is
stolen"), and record it.
