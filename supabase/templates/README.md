# Auth emails (Supabase)

Branded templates for the emails Supabase Auth sends (same look as the app's emails: centred logo, yellow button, subject with an emoji and « - tutumu.gr»).
Subjects are in `subjects.json`; each `<type>.html` is the body. They are set in Supabase → Authentication → Emails (or the Management API `PATCH /v1/projects/<ref>/config/auth`, keys `mailer_subjects_<type>` and `mailer_templates_<type>_content`).

Sign-up confirmation is off (`mailer_autoconfirm`), so today the password reset (`recovery`) is the one in use. Keep the other templates ready in case that changes.
Supabase's built-in sender only delivers to the project's team and a few per hour: production needs custom SMTP (Brevo: smtp-relay.brevo.com, port 587, the Brevo SMTP login and SMTP key, sender Tutumu <hello@tutumu.gr>).
