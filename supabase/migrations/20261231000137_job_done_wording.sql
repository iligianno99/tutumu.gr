-- «Αξιολόγησε την {επιχείρηση}» read wrong for most names (owner 31/12/2026): a wording without an article.
update email_templates set
  subject = case when subject = def_subject then 'Πώς σου φάνηκε η εργασία;' else subject end,
  body = case when body = def_body then '{επιχείρηση}: η εργασία «{εργασία}» ολοκληρώθηκε και γράφτηκε στο βιβλίο service. Βάλε αστέρια, βοηθάς και άλλους οδηγούς.' else body end,
  def_subject = 'Πώς σου φάνηκε η εργασία;',
  def_body = '{επιχείρηση}: η εργασία «{εργασία}» ολοκληρώθηκε και γράφτηκε στο βιβλίο service. Βάλε αστέρια, βοηθάς και άλλους οδηγούς.'
where key = 'job_done';
