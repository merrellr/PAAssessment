# Build the AI-PM Assessment dashboard in Datum

About 15 minutes. Do the steps in order: hide the personal columns first, so nothing built
afterwards can show them.

Your data: **Assessment responses** (the Responses tab of "AI-PM Assessment Results").
Useful columns: Timestamp, Company Size, Industry, Overall %, Tier, the seven area scores
(Discovery %, Strategy %, Prioritization %, Execution %, Stakeholder %, AI Individual %,
AI Org %), Role, and Q1 to Q14.
Personal columns: **Name, Email**. Company and Job Title can also point to a person.

---

## Step 1. Hide the personal columns (2 minutes)

1. In Datum, open **Settings**, then **Data access**.
2. In **Hidden columns**, set **Table** to *Assessment responses* and **Column** to *name*.
3. Leave every box under **Hide from** unticked. That hides it from everyone except admins.
4. Click **Hide column**.
5. Do the same for **email**.
6. If clients will see this dashboard, also hide **company** and **job_title**.

Hidden columns can't be charted, asked about or sent to the AI for anyone but admins. As an
admin you still see them, so check the dashboard with **View as** (step 4, part 3) before you share it.

## Step 2. Let the AI build a first draft (5 minutes)

1. Go to **Dashboards** and click **Create with AI**.
2. Pick **Assessment responses**.
3. Answer the questions, or paste this into **Anything else before I design it?**:

> For Product Advisory leadership: how product managers score on AI readiness, which areas are
> weakest, and how that differs by industry and company size. Tier goes from No Experience
> (lowest) up to the highest tier, so keep that order. Never show name, email, company or job
> title. Leave out test responses.

4. Pick the version you like best, then click **Build the dashboard**.

## Step 3. Add or swap in these charts

Type each question into **Ask a question, then pin the answer here** at the top of the
dashboard, then pin the answer. Then use the pencil on each chart for the **Look and feel**
settings shown below.

| # | Question to ask | Chart | Look and feel |
|---|---|---|---|
| 1 | (Not a question: see "Chart 1" below) | Bar | **Show the year** on |
| 2 | What is the average Overall % ? | Number | Shows the change against the last period |
| 3 | How many responses are in each Tier? | Dots (waffle) or Donut | Sort in tier order |
| 4 | What is the average score for each area: Discovery, Strategy, Prioritization, Execution, Stakeholder, AI Individual and AI Org? | Sideways bar | Reference line: **Average** |
| 5 | What is the average Overall % by Company Size? | Bar | Sort by size, smallest first |
| 6 | How many responses by Industry, and their average Overall %? | Bar | **Show only the top** 10, **Let viewers switch** on |
| 7 | What is the spread of Overall % scores? | Histogram | |
| 8 | Average area scores by Tier | Heat map | Shows which area holds each tier back |
| 9 | Average area scores by Industry | Table | **Color the numbers**: scale. **Highlight a rule**: less than 30 is red |

**Chart 1, last year against this year and where this year is heading.** This one needs a metric,
because a typed question has no definition Datum can project forward:

1. Open **Metrics** and create one: name it *Assessments completed*, table *Assessment
   responses*, **Count** of rows, date column **timestamp**.
2. On the dashboard, click **+ Add**, pick the metric, and choose **Bar**.
3. Click the pencil and turn on **Show the year**. It shows last year in gray, this year so
   far, and a shaded projection for the rest of the year.

You can make a second metric the same way (*Average Overall score*, **Average** of the
**Overall %** column, which Datum may show as *overall* or *overall_pct*) for chart 2, so it shows its change against the last period.

## Step 4. Filters, then check what others will see

1. Click **Filter data** and add **Industry**. Later you can click any industry bar and pick
   **Filter this page to Healthcare** to narrow every chart at once.
2. Set the date range at the top to **This year**.
3. In the sidebar, open **Company**, then **People**, and click **View as** next to someone who isn't an admin.
   Open the dashboard and make sure no chart shows names or emails, and none says it can't load.
4. Click **Share** when you're happy with it.

## If something looks off

- **Overall % shows as text, or the averages look wrong:** open the data source and click
  **Clean up**. Ask it to "make the % columns numbers".
- **Only part of your responses show:** Datum's copy refreshes daily at 6:00 AM. Click
  **Refresh from Google** on the data source to update it now.
- **Two sheets with the same name:** there are two "AI-PM Assessment Results" files in Drive.
  The one changed most recently is owned by your Product Advisory account. Make sure Datum is
  connected to the one you keep updating.
