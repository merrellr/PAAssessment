/* What's new in Learning: the release notes behind the header's What's new drawer (whats-new-ui.js) and the
   optional Slack digest (WhatsNewCore.slackPayload). Newest first is not required; the core sorts them.
   Each entry: { id, date: 'YYYY-MM-DD', cat: 'Toolkit' | 'Guide' | 'Assessment' | 'Cohort',
             kind: 'New' | 'Improved' | 'Fixed', title, summary, url }
     id       stable and unique: the unread state remembers ids, so never reuse or rename one
     url      a page on this site (a clean address) or a full https address
   Visible text (title, summary) has no hyphens or dashes: tests/whats-new-core.test.mjs checks it. */
window.PA_WHATS_NEW = [
  { id: '2026-12-27-ai-plugin-packs', date: '2026-12-27', cat: 'Toolkit', kind: 'New', title: 'AI Plugin Packs',
    summary: 'Three command packs for feedback intelligence, AI PRDs with guardrails, and portfolio health and ROI. Download one, or try it in Compass.',
    url: '/templates#packs' },
  { id: '2026-12-27-course-ai-downloads', date: '2026-12-27', cat: 'Guide', kind: 'New', title: 'An AI prompt and template in every course',
    summary: 'Each course now has an AI Companion bar with a ready to run prompt and a working template, as Markdown or CSV.',
    url: '/my-learning' },
  { id: '2026-12-27-templates-playbooks', date: '2026-12-27', cat: 'Toolkit', kind: 'New', title: 'Templates and playbooks by topic',
    summary: 'Twelve new templates and playbooks across the four topic columns, from an Initiative ROI Scorecard to a First 90 Days Plan.',
    url: '/templates' },
  { id: '2026-12-27-next-best-artifact', date: '2026-12-27', cat: 'Toolkit', kind: 'New', title: 'Next best artifact',
    summary: 'Your results now pair your biggest gap with one toolkit to put it to work, starting with the new AI Evaluation and Guardrails Kit.',
    url: '/ai-guardrails-kit' },
  { id: '2026-12-20-playbook-templates', date: '2026-12-20', cat: 'Toolkit', kind: 'New', title: 'Playbook Templates in My Toolkits',
    summary: 'Ten templates from The Product Manager\u2019s Playbook, from a problem statement to an AI feature evaluation plan, saved to your account.',
    url: '/my-tools?new=templates' },
  { id: '2026-12-20-template-lesson-links', date: '2026-12-20', cat: 'Guide', kind: 'Improved', title: 'Put it to work from a lesson',
    summary: 'Lessons now link straight to the Playbook Template that applies what you just learned.',
    url: '/my-learning' },
  { id: '2026-12-15-guided-live-links', date: '2026-12-15', cat: 'Guide', kind: 'New', title: 'Start a guide from a link',
    summary: 'Guide Admins can share a link that opens a guide in Guided Live, right in the app it teaches.',
    url: 'https://guide.productadvisory.co/guides' },
  { id: '2026-12-09-company-first-run', date: '2026-12-09', cat: 'Cohort', kind: 'Improved', title: 'Setting up your company',
    summary: 'New companies get clear setup steps, and each person sees one skill check prompt on Home.',
    url: '/company' },
  { id: '2026-12-08-assign-guides', date: '2026-12-08', cat: 'Cohort', kind: 'New', title: 'Assign company guides to your team',
    summary: 'Company admins can assign guides, and everyone sees what is assigned to them on the Guides page.',
    url: '/guides' },
  { id: '2026-12-07-skill-check-v2', date: '2026-12-07', cat: 'Assessment', kind: 'Improved', title: 'A new skill check',
    summary: 'A refreshed question set with follow ups, and clearer results for each of the seven skill areas.',
    url: '/' },
  { id: '2026-12-07-home-advice', date: '2026-12-07', cat: 'Assessment', kind: 'New', title: 'Your first step and 90 day plan',
    summary: 'Home turns your skill check into a first step for this week, watch outs and a 90 day plan.',
    url: '/lms-dashboard' }
];
