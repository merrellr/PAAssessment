/* The Product Advisory Agreement (one Terms of Use and Privacy Policy) for Product Advisory Learning.
   The text lives on www.productadvisory.co/agreement (productadvisory-site: src/legal.py). When it gets a new
   version, copy AGREEMENT_VERSION, AGREEMENT_EFFECTIVE_DATE and AGREEMENT_CHANGES from there. Everyone whose
   progress/{uid}.acceptedAgreementVersion is not this version is asked to accept when they next open a page
   (account-menu.js), and every sign up saves it (agreementFields). Games and Guide use the same accounts and the
   same record, so accepting in one is accepted in all three. Visible text uses no hyphens or dashes. */
export const AGREEMENT_VERSION = 'Version 5';
export const AGREEMENT_EFFECTIVE_DATE = 'December 31, 2026';
export const AGREEMENT_CHANGES = [
  'When a paid workspace ends, its admins still have 30 days to export its data. We no longer promise to delete it automatically after that. An admin can ask us to delete it at any time.',
  'Our Terms of Use and Privacy Policy are now one Agreement that covers every Product Advisory website and app.',
  'New sections on intellectual property, limits of liability, and refunds, billing and cancellation.',
  'Enterprise customers can sign an Order Form with custom pricing and invoicing.',
  'A public Subprocessors page lists the vendors that process data for us.',
  'We ask you to accept each new version of the Agreement when you next sign in.'
];
export const AGREEMENT_URL = 'https://www.productadvisory.co/agreement';
export const SUBPROCESSORS_URL = 'https://www.productadvisory.co/subprocessors';

/** What a sign up (or Accept and continue) saves on progress/{uid}. agreedToTermsAt stays for older code. */
export function agreementFields(now) {
  const at = new Date(now == null ? Date.now() : now).toISOString();
  return { acceptedAgreementVersion: AGREEMENT_VERSION, acceptedAgreementAt: at, agreedToTermsAt: at };
}

/** Does this account need to accept the current version? A brand new account (under 10 minutes old) is left
    alone while its sign up page saves it. */
export function agreementNeeded(data, user, now) {
  const made = user && user.metadata && user.metadata.creationTime ? Date.parse(user.metadata.creationTime) : 0;
  if (made && now - made < 10 * 60 * 1000) return false;
  return !data || data.acceptedAgreementVersion !== AGREEMENT_VERSION;
}

if (typeof window !== 'undefined') {
  window.PAAgreement = { version: AGREEMENT_VERSION, effectiveDate: AGREEMENT_EFFECTIVE_DATE, changes: AGREEMENT_CHANGES,
    url: AGREEMENT_URL, subprocessorsUrl: SUBPROCESSORS_URL, fields: agreementFields, needed: agreementNeeded };
}
