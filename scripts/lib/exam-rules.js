/**
 * scripts/lib/exam-rules.js — the rule that decides whether an /exams/<slug>/ page may be
 * indexed. Shared by the generator, the content audit and the tests, so they cannot disagree.
 *
 *  a) the exam can still be booked, confirmed on a vendor page (URL and date recorded)
 *  b) the bank holds at least 40 questions
 *  c) at least 20 static questions, each with an official source URL and a checked_on date
 *  c2) the bank was written for the version that can be booked (bank_version, when recorded)
 *  d) no static question gives itself away (comments inside options, clearly longer right answer)
 */
const MIN_BANK = 40;
const MIN_STATIC = 20;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Vendors and standards bodies whose documentation counts as official. Subdomains included.
const OFFICIAL_HOSTS = [
  'cisco.com', 'amazon.com', 'microsoft.com', 'azure.com', 'comptia.org', 'linuxfoundation.org',
  'cncf.io', 'kubernetes.io', 'etcd.io', 'helm.sh', 'containerd.io', 'falco.org', 'aquasec.com', 'cilium.io', 'gvisor.dev', 'open-policy-agent.org', 'istio.io',
  'docker.com', 'mirantis.com', 'hashicorp.com', 'fortinet.com', 'redhat.com', 'man7.org', 'kernel.org',
  'gnu.org', 'servicenow.com', 'google.com', 'splunk.com', 'nist.gov', 'cisa.gov', 'rfc-editor.org', 'ietf.org',
  'ieee.org', 'ieee802.org', 'iana.org', 'owasp.org', 'mitre.org', 'cisecurity.org', 'pcisecuritystandards.org', 'europa.eu',
  'iso.org', 'wi-fi.org', 'apparmor.net', 'systemd.io', 'freedesktop.org', 'paloaltonetworks.com', 'isc2.org', 'isaca.org',
  'openssh.com', 'man.openbsd.org', 'nmap.org', 'wireshark.org', 'first.org', 'credly.com',
];

function hostOf(url) {
  try { const u = new URL(url); return u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : null; } catch { return null; }
}
function isOfficial(url) {
  const h = hostOf(url);
  return !!h && OFFICIAL_HOSTS.some((d) => h === d || h.endsWith('.' + d));
}

const correctSet = (q) => (Array.isArray(q.correct) ? q.correct : [q.correct]);

/** Returns why a question gives itself away, or null. */
function giveaway(q) {
  const right = new Set(correctSet(q));
  const opts = q.options.map(String);
  const comment = (o) => /\s[—–]\s|\s-\s(that's|this|because|which|it's|not)\b|\b(that's|because)\b|\((in)?correct\b|\(wrong\b/i.test(o);
  const n = opts.filter(comment).length;
  if (n > 0 && n < opts.length) return 'comment inside an option';
  const len = (want) => opts.filter((_, i) => right.has(i) === want).map((o) => o.length);
  const shortestRight = Math.min(...len(true));
  const longestWrong = Math.max(...len(false), 0);
  if (shortestRight > longestWrong * 1.4 && shortestRight - longestWrong >= 20) return 'right answer clearly longer';
  return null;
}

/** Status after the calendar: an exam whose last day is before the check date is over. */
function effectiveStatus(rec, today) {
  if (!rec) return 'unknown';
  if (rec.last_day && ISO.test(rec.last_day) && rec.last_day < today) return 'retired';
  return ['live', 'changing', 'retired'].includes(rec.status) ? rec.status : 'unknown';
}

/** Static questions that may be printed: they exist in the bank and carry a source and a date. */
function printable(rec, bank) {
  const byId = new Map(bank.map((q) => [String(q.id), q]));
  return (rec.static_questions || [])
    .filter((s) => s && s.source_url && ISO.test(s.checked_on || '') && byId.has(String(s.id)))
    .map((s) => ({ ...s, q: byId.get(String(s.id)) }));
}

/** All the reasons a page must stay out of the index. An empty list means it may be indexed. */
function indexProblems(rec, bank, today) {
  const out = [];
  const st = effectiveStatus(rec, today);
  if (st !== 'live' && st !== 'changing') out.push(`status is ${st}`);
  const src = rec.status_source || {};
  if (!src.url || !src.official || !isOfficial(src.url) || !ISO.test(src.checked_on || '')) out.push('status not confirmed on a vendor page');
  if (rec.bank_version && rec.bank_version !== rec.version) out.push(`questions were written for ${rec.bank_version}, not ${rec.version}`);
  if (bank.length < MIN_BANK) out.push(`only ${bank.length} questions in the bank`);
  const p = printable(rec, bank);
  const official = p.filter((s) => isOfficial(s.source_url));
  if (official.length < MIN_STATIC) out.push(`only ${official.length} static questions with an official source and a date`);
  const foreign = p.filter((s) => !isOfficial(s.source_url));
  if (foreign.length) out.push(`source not on the official list: ${[...new Set(foreign.map((s) => hostOf(s.source_url) || s.source_url))].join(', ')}`);
  const bad = p.map((s) => [s.id, giveaway(s.q)]).filter((x) => x[1]);
  if (bad.length) out.push(`gives the answer away: ${bad.map((b) => `${b[0]} (${b[1]})`).join(', ')}`);
  return out;
}

module.exports = { MIN_BANK, MIN_STATIC, ISO, OFFICIAL_HOSTS, isOfficial, giveaway, effectiveStatus, printable, indexProblems, correctSet };
