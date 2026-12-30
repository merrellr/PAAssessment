# Owner runbook: running company accounts

This is written for you, the platform owner. Every step says where to click.
Nothing here needs you to write code. When something needs a code change, ask
Claude.

---

## 1. What lives where (the 60-second map)

| Piece | What it does | Where you manage it |
|---|---|---|
| The website | The assessment, the learner dashboard, the owner console, the company dashboard | GitHub (repo `PAAssessment`). It updates itself about a minute after a change is pushed. |
| Accounts and data | Sign-ins, results, companies, invitations, memberships | Firebase console, project **product-advisory-lms** |
| Security rules | Who is allowed to read or write what | Firebase console → Firestore Database → **Rules** tab |
| Results sheet, invite emails, scenario grading | The Google Sheet and its Apps Script | The Sheet → Extensions → Apps Script |

You are the **platform owner**. You are the only account with a record under
`platformAdmins` in Firestore. Only that account sees **Owner Console** in the
Profile menu.

---

## 2. Set up a new company

1. Sign in on the dashboard. Click your **Profile** menu, then **Owner Console**.
2. If you have no companies yet, the form is already open. Otherwise click **+ Create company**.
3. Fill in:
   - **Company name** and **Plan** (flat price, or per seat with a number of seats).
   - **Notes**. These are private to you. Company admins cannot see them.
   - **Point of contact** and **Billing address**.
   - **Focus areas**. Leave the standard order unless the company told you what matters most. Their admins can change it later.
   - **First admin** (optional): their name and email. Leave **Email the invitation now** ticked.
4. Click **Create company**. You land on the company's page.
5. The admin gets an email with a button. They sign in or create an account (any email address works), read what the company will be able to see, tick the box and click **Accept and join**.

**Check it worked:** on the company page the admin's row changes from *Invited* to *Active*.

### Adding more people
- On the company page click **+ Add users**. Type one person per line (`email, name, phone`) or choose a CSV file. Click **Create invites**.
- Or the company's own admins do this from their **Company dashboard** (Profile → Company dashboard). They do not need you.
- Each invite link works once, for one person, and expires (30 days by default). It is tied to the invite, not the email, so a person can accept with a personal account.

### If an email did not arrive
- On the person's row click **Resend email**. After 3 emails, or after it expires, click **Renew & email** or **New link & email**.
- Or click **Copy link** and send it yourself.
- Check spam first. The email is sent from your Gmail address.

---

## 3. What a company admin can do (and cannot)

They **can**: see their team's results and individual answers, see who is learning and who has gone quiet, download CSVs, invite and remove people, change the company's focus priorities, and read the recent-activity list.

They **cannot**: see your private notes, change the company's name, plan, seats, contacts or billing address, archive the company, or remove themselves.

A member **cannot** leave a company on their own. Only an admin or you can end a membership.

---

## 4. Removing a person

1. Open the company (Owner Console → **View**, or **Team dashboard** for the admin's view).
2. Click **Remove** on the person's row and confirm.

What happens: the person keeps their own account, results and course access. The company keeps what the person had shared up to that day and gets nothing new. The seat is freed. The person sees a notice on their dashboard.

A person who **deleted their account** while still in a company leaves a row with the name removed. Click **Remove** on that row to free the seat.

---

## 5. When a company stops paying

1. Open the company in the Owner Console and click **Archive**.
2. What this does: invitations stop working, admins can still read everything but cannot add people, and **members stop sending new information to the company**. Nobody is deleted.
3. Before you archive (or before you delete anything), open **Team dashboard** and click **Download team report** and **Download answers** so you have a copy.
4. To bring them back: **Restore**.

You decide how long to wait before archiving. There is no automatic timer.

---

## 6. Updating the security rules (do this whenever Claude gives you a new rules file)

1. Open the file Claude sends you (named like `firestore-rules-vN-PASTE-INTO-CONSOLE.txt`). Press **Ctrl+A**, then **Ctrl+C**.
2. Firebase console → **product-advisory-lms** → **Firestore Database** → **Rules** tab.
3. Click in the box, **Ctrl+A**, **Ctrl+V** (replaces everything), then **Publish**.

If something says *"the security rules refused this"*, the latest rules are probably not published yet.

---

## 7. Updating the email script

Only when Claude gives you a new `Code.gs`: open the Google Sheet → Extensions → Apps Script → select all, paste → **Deploy → Manage deployments → pencil → Version: New version → Deploy**.

**Is email working?** In the Apps Script editor choose the function `authorizeInviteEmails`, click **Run**, and approve the Gmail permission once. The owner console can then send. Limits: 80 invite emails a day, 3 emails per invite. Gmail's own limit is about 100 recipients a day.

---

## 8. A person asks you something

| They ask | What to do |
|---|---|
| "Delete my account" | They do it themselves: **Profile → Delete account**. It removes their results, sheet rows and sign-in, and removes their name and email from any company's copy. The company keeps the results without a name. |
| "What does my employer see?" | Their name, email, latest assessment (with individual answers) and course progress with when they were last active. Never reflections, saved templates, phone or profile. The consent screen they accepted says this. |
| "Remove me from my company" | Ask their company admin to click **Remove**, or do it yourself in the Owner Console. |
| "I cannot join / link says used or expired" | Open the company, find them, **Renew & email**. |
| "I lost access to my account" | Use **Forgot password** on the sign-in page. |

---

## 9. Cleaning up test data

Do this once before real customers, and any time you want a fresh start.

**Test accounts:** Firebase console → **Authentication → Users** → click the three dots on the row → **Delete account**.

**Test companies and records:** Firebase console → **Firestore Database → Data**.
- Delete the company document under **orgs**. Deleting it does *not* delete its sub-collections, so also open the company, and for **members** and **audit** use the three dots → **Delete collection**.
- Delete the matching documents under **orgFocus**, **orgPrivate**, and any rows under **invites** and **memberships** that belong to the test company.
- Test votes: open **toolVotes** and delete the test accounts' documents (their names start with the test account's id), then in Owner Console → Tool roadmap click **Recount votes** so the public totals match. Delete test entries in **toolSuggestions** the same way.
- A person's `progress` document is theirs; delete it only for test accounts you are removing.

The Google Sheet: delete test rows from the **Responses** and **Progress** tabs.

---

## 10. When things go wrong

| You see | Likely cause | Fix |
|---|---|---|
| "The security rules refused this" | New rules not published | Section 6 |
| "We couldn't load this company" | Rules not published, or the admin's membership ended | Section 6, or check the person is still Active |
| "The email service isn't set up yet, or didn't answer" | Apps Script not deployed, or Gmail permission missing | Section 7 |
| Admin sees no "Company dashboard" in Profile | They are not an *active admin* | Check their row in the Owner Console |
| Numbers look wrong for someone | They have not opened their dashboard since their last lesson | Their numbers refresh when they open the dashboard or finish a lesson |
| A company's priorities have no effect | They only break ties, and only if different from the standard order | Expected. Ask Claude if you want it stronger |

---

## 11. The Tool Roadmap (people vote for the next toolkit)

**Public page:** `https://assessment.productadvisory.co/tool-requests.html`. This is the link for the "Request a tool" button on the toolkits page (set it to open in a new tab).

**First time:** Owner Console → **Tool roadmap** → **Add the 10 starting tools**. They start with zero votes.

**Day to day**
- **Suggestions:** the page lists what people sent. **Approve…** opens the form with the idea filled in. Tidy the name and description and click **Save tool**. **Reject** keeps it private. Nothing is public until you approve it.
- **Change a tool's status:** click **Edit**. Statuses: Under consideration, Planned, In progress, Released. A Released tool needs the link to it, and stops taking votes.
- **If the numbers look wrong:** click **Recount votes**. It compares each tool's public total with the votes actually recorded and fixes any difference. (The "Check" column shows ✓ when they match.)

**When you release a tool**
1. Edit the tool: set it to **Released** and paste the link. Click **Save tool**.
2. In **Launch emails**, click **Send me a preview** beside that tool. A copy arrives in your own inbox, marked [Preview], so you can see exactly what people will get.
3. Click **Send launch emails**. The page asks you to confirm, then each person who ticked "Email me when this launches" gets one email from **Toolkit Notification** (toolkit@productadvisory.co): it says they asked to hear when it launched, links the tool, and links the Tool Roadmap. Replies go to toolkit@.
4. Nobody is ever emailed twice for the same tool (the **ToolLaunchSent** tab of your results sheet remembers). Gmail allows about 100 emails a day, and the page always leaves 15 spare for invitations and requests, so a long list goes out in batches of up to 80. The page tells you how many are left: press the button again tomorrow. Someone who ticks the box after you sent is simply emailed next time you press it.
5. If it says the email service isn't switched on, paste the latest Code.gs and make a new version (section 7). **Copy emails** and the CSV are still there if you ever want to write to people yourself.
6. Deleting an account also removes that person from the ToolLaunchSent tab.

**Rules of thumb**
- Start with about 10 tools. Add the best suggestions over time.
- Never add votes yourself. Counts start at zero and stay honest.
- Totals are a signal of interest, not a poll. Someone could make extra accounts.
- People can only vote after verifying their email. If someone says voting does not work, ask them to click the link in the verification email and then press **I've verified my email** on the page.

---

## 12. Requests for more information (the lead form)

**The link** (put it on the "Request more information" button and set it to open in a new tab): `https://assessment.productadvisory.co/request-info.html?src=toolkits`

Change the word after `src=` to match the page the button is on (for example `src=teams`, `src=home`). It shows up in every lead so you can see which page works. For a page aimed at companies add `&who=org` and the form skips its first question.

**What happens when someone sends it**
1. You get an email at rob@productadvisory.co. The subject starts with **[Hot]**, **[Warm]** or **[Nurture]**, then their name and company. Press **Reply** to answer them directly.
2. The person also gets a short thank-you email straight away: "Welcome, and thanks for sharing a little about what you need. We have your request and we will get back to you within two business days." It recaps what they told you, offers your booking page (www.productadvisory.co/book) page to team leaders, organizations and anyone who asked for a call, and offers the free assessment to everyone. It comes from sales@productadvisory.co when that address is set up in Gmail (section 12d), and if they reply, the reply goes to sales@productadvisory.co. It is only sent for real requests that were saved, never for spam.
3. The same request is added as a row on the **Leads** tab of your results Google Sheet (open the sheet and click the Leads tab at the bottom). Use the **Status** and **Notes** columns to keep track: change `New` to `Contacted`, `Call booked`, `Won`, `Not a fit`, and so on.

**What Hot, Warm and Nurture mean** (only you see this; the person never does)
- **Hot** (80+ out of 100): an organization or team leader, a real team size, wants to start soon, and makes or shapes the decision. Reply today.
- **Warm** (50 to 79): a good fit with a longer timeline or less certainty. Reply within two business days, as the thank-you page promises.
- **Nurture** (under 50): usually an individual exploring. The thank-you page already points them at the free assessment, so no reply is required unless you want to send one.
- The email lists exactly why it scored that way. If someone shared their assessment, you also see their level and skill-area scores, which makes your reply much more specific.

**Limits and safety**
- One email address can send 3 requests a day, and the whole form takes 40 a day (each one sends two emails, and Gmail allows about 100 a day in total). Past that, the person is shown an email link instead.
- Robots are quietly ignored. You will not see them.
- If an email fails to send, the row is still saved on the Leads tab. Check it now and then.
- To delete someone's request (they ask you to), delete their row on the Leads tab.

**If it stops working** the page falls back by itself: people are given an email to info@productadvisory.co with their answers filled in (make sure that mailbox reaches you). To fix the form itself, check that the latest `Code.gs` is deployed (section 7), then open the page in a private window and send a test.

---

## 12b. Reports (numbers, charts and plain-English insights)

Owner Console → **Reports**. Pick **7 days / 30 days / 90 days / 1 year** at the top. Every number is compared with the same length of time just before it.

- **Overview**: "What stands out" lists the most important sentences first (problems before good news). Under it: six headline numbers, an activity chart, how many people landed at each level, and the average score per skill area.
- **Funnel**: where people drop off between taking the assessment and finishing a course. The red row is the biggest drop. Each step counts anonymous events, so read it as a guide, not an exact count of people.
- **Leads**: how many requests came in, how many are Hot or Warm, which page they came from, who they are, their timeline and team size, and your own **Status** column as a pipeline. The table can be searched and downloaded as a CSV file.
- **"Too few to read a trend yet"** means exactly that: with fewer than 5 in a period the page will not call it up or down. This is on purpose while the numbers are small.
- **Explain with AI** (blue button under each tab) asks for a short explanation and suggested next steps. It only ever sees anonymous totals, never a person's name, email or message. Up to 30 a day. If it says AI is "not switched on", the Groq key is missing from the script.

**Monday summary email.** Every Monday around 8am the same top points arrive at rob@productadvisory.co. To switch it on (once, after pasting the latest Code.gs): in the Apps Script editor choose `installWeeklyReport` in the function menu at the top, click **Run**, and approve the permission Google asks for. To see what it looks like right away, run `sendWeeklyReport` the same way. To stop it, run `removeWeeklyReport`.

**If the page says "The reports service isn't switched on yet"** the script on Google is older than the page: paste the latest Code.gs and make a new version (section 7).

---

## 12c. The company report (what a company's admins see)

Open any company from the Owner Console and press **Team dashboard** (or sign in as one of its admins). The **Report** card at the top is the executive view; "Team at a glance" and the people table below it are the detail.

- **What stands out** lists up to four sentences, problems first: invitations still waiting, people who have not taken the assessment, people assessed but not started, people quiet for 30+ days, and good news such as people who finished their plan. **All observations** lists everything.
- **Getting people started** is the funnel from invited to finished. The red step is the biggest drop.
- **Compared with everyone who has taken the assessment** shows the team's average in each skill area next to the average of all assessments. It only appears when the team has at least 3 assessed people and at least 10 assessments exist.
- **Progress over time** builds up from weekly snapshots. A snapshot is saved automatically, at most once a week, when anyone opens the dashboard. The chart appears after the second one, so a new company shows "this chart appears after the second weekly snapshot" for about a week. Snapshots hold numbers only. **Publish the latest `firestore.rules` first** (section 6) or the trend will say it could not read the history.
- **Print or save as PDF** prints just the Report and "Team at a glance", good for a customer meeting. **Explain with AI** gives a short plain-English reading and next steps from the anonymous numbers; each company gets 5 a day.
- Small teams: with fewer than 5 assessed people the page says the numbers are a first look. It never calls a handful of people a trend.

---

## 12d. Your email addresses (who sends what)

| Address | Used for |
|---|---|
| noreply@productadvisory.co | The welcome email, and the automatic notices to you (new requests, the Monday report). Password-reset and verification emails come from Firebase (see below). |
| assessment@productadvisory.co | The sender of company invitation emails and of the **admin welcome**, and where replies to the welcome emails go (questions about an assessment, an account or the dashboard). |
| sales@productadvisory.co | The "Request more information" thank-you. People who reply reach sales. |
| info@productadvisory.co | The public contact address shown on the site and the fallback when the request form cannot send. |
| toolkit@productadvisory.co | Shown on the Tool Roadmap page for toolkit questions, and the sender of the launch emails ("Toolkit Notification"). |
| feedback@productadvisory.co | The **Send feedback** item in every Profile menu. |
| legal@productadvisory.co | Privacy and legal questions (named in the welcome email). |
| marketing@productadvisory.co | Not used yet. Keep it for a newsletter, which needs an unsubscribe link. |

**It already works without any setup.** Every email is sent from the Gmail account that owns the Apps Script, with the right address in **Reply-To**, so replies reach the right mailbox. The steps below only make the emails *appear* to come from the address.

**To send as an address (optional):**
1. In Gmail (the account that owns the Apps Script), click the gear, **See all settings**, **Accounts and Import**, then **Send mail as**, **Add another email address**.
2. Type the name "Product Advisory" and the address (for example noreply@productadvisory.co). Keep "Treat as an alias" ticked. Click **Next Step**.
3. Gmail asks for your email host's sending (SMTP) details, or offers to send through Gmail if the address is part of your Google Workspace. Follow what it shows. Your web host or email provider can give you the SMTP details. Gmail then emails a confirmation code to that address; enter it.
4. Repeat for assessment@ and sales@ (at least these three are used for sending). The rest are only used as Reply-To or as links.
5. Paste the latest Code.gs, save, then in the Apps Script editor choose `authorizeMailAliases` in the function menu and click **Run**. Approve the Gmail permission. The log at the bottom lists which addresses it can now send as and which it cannot (those still work, they just come from your main address).
6. Click **Deploy**, **Manage deployments**, the pencil, **New version**, **Deploy**.

**Password-reset and sign-in verification emails** are sent by Firebase, not by the script. In the Firebase console go to **Authentication**, **Templates**, pick **Password reset**, click the pencil, set **Sender name** to Product Advisory Learning and **Reply to** to assessment@productadvisory.co, and save. Do the same for **Email address verification**. The console also offers **Customize domain** on that page, which lets the sender become noreply@productadvisory.co once you add two DNS records at your domain host. That is optional.

**The admin welcome.** When someone accepts an invitation to join a company as its **admin**, they get one extra email, "Your [company] dashboard is ready", from assessment@ (if you set the alias up; otherwise from your main address with replies to assessment@). It explains in five steps how to open the dashboard, invite people, choose a focus, ask everyone to take the free assessment and read the Report, and names sales@ for seats and pricing, legal@ for privacy questions and feedback@. You also get a short email, "Admin joined: [company]", with a link to that company's pilot tracker, so you know the pilot has started. It is sent once per admin per company (the **AdminWelcomes** tab remembers) and a new admin also receives the ordinary welcome email a moment before it.

**The welcome email.** Every new account gets one short welcome email the first time they open any page of the site after signing up (it is sent once, and the **Welcomes** tab of your results sheet records who has had one). To see it, create a test account with an address you can read (for example yourname+test1@gmail.com goes to your own inbox). If it does not arrive within a minute, check the spam folder, then check that the latest Code.gs is deployed (section 7). Deleting an account also removes its row from the Welcomes tab.

---

## 12e. The pilot and customer tracker

Open a company in the Owner Console and press **Pilot tracker**. The full playbook, with the week-by-week plan and emails to copy, is in `docs/PILOT-PLAYBOOK.md`. In the tool:

1. **Stage** at the top shows where the company is (Prospect, Pilot planned, Pilot running, Pilot review, Customer onboarding, Customer active, Paused or lost). Change it with the drop-down; each change is added to the timeline. Moving to "Pilot running" fills in the start date as today if it is blank; moving to "Pilot review" or "Customer: onboarding" fills in the end date as today if it is blank.
2. **Where things stand** lists up to three next steps from the numbers (invitations waiting, people not yet assessed, people quiet) and, for customers, a health label with the reasons.
3. **Run book**: tick items as you do them. Items marked *automatic* tick themselves (company created, admin joined, people invited, baseline saved, 80% joined, 90% assessed, 60% started).
4. **Details and goals**: sponsor, group size, dates, renewal date, baseline and the goals. Press **Save details and goals**. Pick the baseline with **Save a baseline today** once most people have taken the assessment (it saves today's snapshot and uses it).
5. **Before and after** compares today with the baseline. **Print the pilot summary** prints a one-page summary you can hand to the sponsor (it never includes your timeline or the health check).
6. **Timeline** is for your own notes: calls, emails, meetings, decisions. Company admins never see it.

**Before you use it the first time:** publish the latest `firestore.rules` (section 6) or it will say it could not save. The company list shows each company's stage and flags "Check-in overdue" when the next check-in date has passed.

---

## 12f. Two-step verification (a code from an authenticator app)

> **Paused (November 2026).** The project is on the free Spark plan, and authenticator-app two-step verification
> needs the paid Blaze plan. Nobody is offered the set-up or reminded to turn it on (`TWO_STEP_OFFERED = false` in
> `two-step.js`). Anyone who already has it still signs in with their code and can turn it off on My Profile. To bring
> it back: move to Blaze, switch it on as below, and set `TWO_STEP_OFFERED` to `true`.

**What it is.** Besides their password or Google account, people can also enter a 6-digit code from an app on their
phone (Google Authenticator, Microsoft Authenticator, 1Password and similar) when they sign in. A stolen password
alone is then not enough. Text-message codes are **not** used: they cost money per message and are easier to abuse.

**Who sees what.**
- It is offered only to accounts that **sign in with an email and password**. Google already has its own two-step
  check, so anyone who signs in **only with Google** (owner and admins included) never sees the card, and My Profile
  hides the setting. A Google-only account that turned it on earlier still sees it in My Profile, with **Turn off**.
- Not on the first visit. A new account first gets the welcome and the "Welcome aboard" badge; on the next visit the
  dashboard asks about their team (company and role earn the "All about you" badge straight away). The two-step card
  waits for a later sign-in (or a week), and until the team card is answered or dismissed (for up to two weeks).
- **Learners** with a password see a small "Protect your account" card in the top right. "Not now" hides it for 30
  days on that device.
- **You (the owner) and company admins** with a password see "Turn on two-step verification" on every page until it
  is on. "Later" only hides it for that page. It is a strong reminder, not a lock: nothing is blocked if they don't.
- Anyone can choose **"Don't remind me again"** on the card: it is then off for good on every device. The setting
  itself stays in My Profile.
- Someone who has not confirmed their email yet sees nothing: Firebase needs a confirmed email first.

**Turn it on for yourself first.** My Profile → Two-step verification → Set up. You need your phone with an
authenticator app.

**How it was switched on (already done, October 2026).** Firebase console → Authentication → Settings → upgrade to
"Firebase Authentication with Identity Platform", then one command in Cloud Shell turned on authenticator-app codes.
To check it is still on, open https://shell.cloud.google.com/?project=product-advisory-lms and run:

```
curl -s "https://identitytoolkit.googleapis.com/admin/v2/projects/product-advisory-lms/config" -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "X-Goog-User-Project: product-advisory-lms" | grep -A8 '"mfa"'
```

It should show `"totpProviderConfig"` with `"state": "ENABLED"`.

**Someone lost their phone.** Authenticator codes have no backup codes, so you remove their two-step verification
and they set it up again on the new phone.
1. Be sure it's really them: reply from the email address on their account, or a quick call.
2. Find their **User UID**: Firebase console → Authentication → Users → search their email → copy the UID column.
3. In Cloud Shell (link above), run this with their UID in place of `THEIR_UID`:

```
curl -s -X POST "https://identitytoolkit.googleapis.com/v1/projects/product-advisory-lms/accounts:update" -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "Content-Type: application/json" -H "X-Goog-User-Project: product-advisory-lms" -d '{"localId":"THEIR_UID","mfa":{}}'
```

4. They can now sign in with just their password or Google, and should set it up again in My Profile.

The first time you do this, ask Claude to check it worked. (This is a manual step for now; a button on the owner
page can come later if it happens often.)

**Email they get.** When someone turns it on, Firebase emails them, with a link to undo it if it wasn't them.
The wording is in Firebase console → Authentication → Templates → "Multi-factor enrollment notification".

## 12g. The sign-in address (auth.productadvisory.co)

Google's sign-in window shows **Product Advisory Learning** (the verified brand in Google Cloud → Google Auth Platform
→ Branding) and the address **auth.productadvisory.co** instead of Firebase's own `product-advisory-lms.firebaseapp.com`.
What makes that work, in case anything ever needs checking:
- **Firebase console → Hosting:** `auth.productadvisory.co` is connected as a custom domain (nothing is published there;
  it only serves Firebase's sign-in page at `/__/auth/handler`).
- **Domain.com DNS:** a CNAME record, host `auth`, pointing to `product-advisory-lms.web.app`. Don't delete it.
- **Firebase → Authentication → Settings → Authorized domains:** includes `auth.productadvisory.co`.
- **Google Cloud → Credentials → "Web client (auto created by Google Service)":** has the origin
  `https://auth.productadvisory.co` and the redirect URI `https://auth.productadvisory.co/__/auth/handler`.
- **The app:** every page's `authDomain` is `auth.productadvisory.co` (tests/auth-domain.test.mjs checks they agree).

If Google sign-in ever fails with a "redirect_uri_mismatch" or "unauthorized domain" message, one of these has changed.

## 12h. Slack notifications

One free Product Advisory Learning Slack app. A company admin adds it to their Slack from the company dashboard (the **Slack** card); a learner without a company can add it from **My Profile > Slack**. Messages link back to assessment.productadvisory.co.

**Switching it on (once):**
1. Go to https://api.slack.com/apps and click **Create New App > From an app manifest**. Pick any workspace you own (it's only where the app is "kept"), paste `docs/slack-app-manifest.json`, then click **Create**.
2. **Manage Distribution**: tick the checklist and click **Activate Public Distribution**, so other companies' workspaces can add it. No App Directory listing is needed.
3. **Basic Information > App Credentials**: copy the **Client ID** and **Client Secret**. In the Apps Script editor, open **Project Settings > Script Properties** and add `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`. Never paste the secret anywhere else.
4. Paste the new `Code.gs` and `notify.gs`, then **Deploy > Manage deployments > edit > New version**.
5. Run `checkSlackSetup`, then `installSlackNotifications` (hourly, 8am to 6pm). `removeSlackNotifications` switches it off.
6. To see messages without sending them, add the Script Property `SLACK_DRY_RUN` = `true`: they go to the **Slack (dry run)** tab instead. Delete it to send for real.

**What gets sent:** a direct message when someone finishes a course, gets skill check results, is assigned a course, or has one due in 3 days or 1 day; a nudge after a quiet week while they have a plan or assignment (at most 3 in a row). The company channel can get celebrations (only for people who share progress), assignment status 3 days before a due date, and a Monday summary. The first run after connecting only notes where everyone is, so nobody gets old news.

**Limits:** 8am to 6pm only; at most 2 direct messages a day per person (4 with assignment news); 60 direct messages and 8 channel posts a day per company. Everything held back goes on the next run. Each person can choose Everything, Important only (assignments) or Off, in My Profile or from the link in any message.

**Where things live:** each workspace's bot token is a Script Property (`SLACK_TOKEN_ORG_<company id>` or `SLACK_TOKEN_ME_<uid>`). Firestore keeps only the workspace name, channel and on/off choices (`orgSlack`, `slackUsers`) and what the run last saw (`slackState`, script only). The **Slack** tab logs every message sent.

## 12i. White Label and HIPAA mode (paid upcharges for the guide site)

Every company gets guides, previews and the standard PDF on guide.productadvisory.co. White Label and HIPAA mode are paid upcharges, off until you switch them on.

1. Owner Console, open the company, then switch **White Label (paid upcharge)** or **HIPAA mode (paid upcharge)** on. Only switch HIPAA mode on once a signed BAA is in place.
2. White Label unlocks the company's own logo, colors, font and domain, the white label editor, and the embed.js and branded PDF SOP template downloads. Their Company dashboard shows the links; without it they see an upgrade prompt.
3. To change the master LMS and Product Advisory branding, use **Guided LMS Admin and Style Guide** in the Owner Console (it opens guide.productadvisory.co/admin).

The switches live in `orgFeatures/{orgId}` as `whiteLabel` and `hipaa`. Publish the latest `firestore.rules` before the first use, or the switch reports that the rules are not published.

## 13. Costs and limits (free plan)

You are on the Firebase free plan (Spark). It is enough for a pilot. You will
want the paid plan (Blaze) when you have paying customers: it removes the daily
caps and allows server-side jobs (for example, automatic archiving after a
grace period). Ask Claude to plan that move when you are ready.

---

## 14. Checking the system still works (for whoever maintains it)

Claude keeps automated tests in `tests/`. `tests/README.md` says how to run
them: the security-rule tests, the report-logic tests, and the page tests.
Re-run them after any change.
