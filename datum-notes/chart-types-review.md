# Chart types: Datum compared with other tools (December 2026)

This comes from Rob's example pictures and from what I know of each tool's built-in charts. It is
not a fresh check of each product's website, and tools add charts often, so spot-check a row
before relying on it. "Add-on" means it comes from a marketplace or custom visual, not built in.

## What each tool has built in

| Chart | Datum | Metabase | Power BI | Tableau | Looker | Superset |
|---|---|---|---|---|---|---|
| Bar, sideways bar, line, area | Yes | Yes | Yes | Yes | Yes | Yes |
| Donut or pie | Donut | Yes | Yes | Yes | Yes | Yes |
| Single number with change and sparkline | Yes | Yes (trend) | Yes (card, KPI) | Yes | Yes | Yes |
| Gauge, progress to goal | Yes | Yes | Yes | Add-on | Yes | Yes |
| Table, pivot with shading | Yes | Yes | Yes (matrix) | Yes | Yes | Yes |
| Map by state, country or ZIP | Yes, plus counties, Canada and cities | Yes | Yes | Yes | Yes | Yes |
| Funnel, cohort grid | Yes (Analyze) | Funnel | Funnel | Built by hand | Funnel | Funnel |
| Scatter and bubble | Yes | Yes | Yes | Yes | Yes | Yes |
| Stacked and 100% stacked bars | Yes | Yes | Yes | Yes | Yes | Yes |
| Bar and line together (combo) | Yes (same axis) | Yes | Yes | Yes | Yes | Yes |
| Waterfall (start, ups and downs, end) | Yes | Yes | Yes | Built by hand | Yes | Yes |
| Sankey (flows between groups) | Yes | Yes (newer) | Add-on | Add-on | Yes | Yes |
| Treemap | Yes | No | Yes | Yes | Yes | Yes |
| Sunburst | Yes | Yes (newer) | Add-on | Add-on | Add-on | Yes |
| Heat map grid, calendar heat map | Yes | Pivot shading | Matrix shading | Yes | Yes | Yes |
| Rules that color table cells | Yes | Yes | Yes | Yes | Yes | Some |
| Bars and sparklines inside table cells | Yes | Bars | Yes | Yes | Some | Some |
| Reference line (average, target) | Yes, plus shaded bands | Goal line | Yes | Yes | Yes | Some |
| Bullet chart | Yes | No | Add-on | Yes | Add-on | Yes |
| Histogram, box plot | Yes | Histogram (by binning) | Add-on | Yes | Box plot | Yes |
| City dots, latitude and longitude points | Yes, plus flow lines | Yes (pin map) | Yes | Yes | Yes | Yes |
| Gantt or timeline | Yes | No | Add-on | Yes | Timeline | Yes |
| Radar | No | No | Add-on | No | Add-on | Yes |
| Chord diagram | No | No | Add-on | No | Add-on | Yes |

Datum already matched the core set everyone shares. As of December 2026 it also covers the
gaps that mattered most for business reporting (backlog 61 to 76): scatter, stacked bars, combo,
waterfall, Sankey, treemap, colored tables, reference lines, more maps, and charts that filter
each other. Radar and chord diagrams stay out on purpose: a bar or a Sankey shows the same
numbers more plainly.

## What the example pictures show, and what to take from each

- **Dark neon dashboard (line, calendar, radial rings, radar, world dots).** Take the calendar
  heat map and the dots on a world map. Skip the radial rings and radar shapes: they look good,
  but a plain bar shows the same numbers more clearly.
- **Phone brand chord diagram.** Shows who moved from which brand to which. A Sankey shows the
  same moves more plainly (where each group came from on the left, where it went on the right).
- **McKinsey investment corridors.** Bubbles sized by value with arrows between places. That's a
  flow map: a later step on top of our maps.
- **"The Air We Breathe."** City dots sized by population and colored by a band, plus a linked
  scatter chart. Clicking a city updates the scatter. That's city dots, plus charts that filter
  each other.
- **Lines fanning into bubbles.** Decorative. The useful idea in it is a Sankey.
- **Court hearings (radial bars, slope chart, dot diamond).** Take the slope chart: two dates, one
  line per group, with the % change at the end. Take a dot (waffle) chart for a single share like
  85%. Skip the radial bars.
- **Live deal dashboard (407 with change, idle-time bubbles, area with a marker).** Our number
  tiles already show a change and a sparkline. Take the marker that labels the latest point.
- **Executive Insights (pick a measure, top-N, map, YoY bars, donut to plan).** Take the measure
  switcher (the viewer flips the chart between profit, quantity and revenue), a Top 5 control
  with the rest added up as Other, and the dotted average line on bars.
- **Portfolio Slicer (gauges, colored bars, funnel-style ranked bars, waterfall-like gains).**
  Take bars colored by a second number (like rate of return), plus gains and losses colored
  above and below zero.
- **"Hidden states" (a total that doesn't match the table).** This one is about trust, not chart
  style. A tile that's filtered differently from the rest of the page needs a visible label, or
  people will think the numbers disagree. Worth doing early.
- **Metabase KPI dashboard.** Line, scatter, a shaded world map and a donut with the total in the
  middle. We have all of these except scatter on dashboards. Take the donut with its total in
  the center.
- **Metabase conditional formatting.** Rules like "less than 50 is blue" and a red-to-green color
  scale per column. That's backlog item 67.
- **Pie and sunburst, pie variants.** Sunburst is useful for two levels of part-to-whole (region,
  then product). Skip 3D pie, exploded pie, pie of pie and spie: they make slices harder to
  compare, not easier.

## Not recommended, and what to use instead

| Instead of | Use | Why |
|---|---|---|
| 3D pie, exploded pie, pie of pie | Donut, or sideways bars past 5 slices | Tilting and pulling slices apart distorts their size |
| Radial or circular bars | Sideways bars | Bars on a curve are hard to compare by length |
| Radar | Small bars per item, or a pivot with shading | Area depends on the order of the axes |
| Chord diagram | Sankey | Chords cross and are hard to follow |
| Word cloud | Sideways bars | Word size is hard to judge, and long words look bigger |
| Two y-axes | Two charts, or both indexed to 100 | Two scales make any line look like it tracks any other |

## Second set of examples (AI insights and more chart types)

- **Grid of 15 chart types.** Already in Datum or the backlog: bars, scatter (61), sideways
  bars, lines, stacked areas (62), Gantt (76), bubbles (61), bars with a trend arrow (68),
  gains and losses below zero (63), donut. New: candlestick or range (83) and Venn (81). Skip:
  exploded pie and radar. The pyramid is a funnel drawn as a triangle, where the shape makes the
  bottom step look bigger than it is. Datum's funnel bars are clearer.
- **Neon dashboards (smooth curves, slider gauges, glowing rings, blobs, people icons).**
  Mostly decoration. Two things worth taking: people icons for a count (part of item 75), and
  labels on the peaks only (82). Smoothed curves can show highs and lows that aren't in the
  data, so Datum keeps straight lines between points.
- **AI Insights and Reporting dashboard (Odoo, Power BI).** A written "Predictive summary", a
  revenue forecast as bars, and churn with a dashed forecast line. That's items 79 and 80, and
  Datum already has the AI summary tile and line forecasts to build them on.
- **"Create visualizations with your AI agent" guide.** It's the same idea Datum is built on:
  ask a question and the AI picks the right chart. Datum does this without anyone writing
  Python. Its chart-choice table (bar to compare, line for trends, scatter for relationships,
  gauge for progress) matches the rules Datum's AI follows, with scatter still to come (61).
- **Google Analytics "Insights and recommendations" cards.** The best idea in this set, and a
  good fit: Datum already finds unusual values with an expected range. That's items 77 and 78.

## Third set (AI insight panels and the Metabase chart guides)

- **AI insight panels (Metabase Interpretation, Xero key findings, a tile's AI popover,
  ThoughtSpot AI Highlights, Tableau Pulse, Ask AI).** Datum now has nearly all of this: the
  dashboard AI summary with thumbs, insight cards with the expected range and "What drove it"
  (77, 78), and Looking ahead (80). Two ideas are new. Ask AI's "Add summary as widget" keeps a
  written answer on the dashboard (84). ThoughtSpot puts the top contributors on the card and
  shows expected changes next to the unexpected ones (86).
- **Metabase custom visualizations.** Cohort heat map (Datum has cohorts; the shaded grid is 66),
  forecast line with a range (built), Gantt (76). Skip the strike zone, which is a sports chart,
  and radar (see the table above).
- **Metabase "Which chart should you use?" guide.** Already in Datum: table, pivot, line, number,
  number with change, goal progress, bars, sideways bars, area, donut, funnel, stacked bars,
  region map. In the backlog: scatter and bubbles (61), stacked and 100% stacked (62), waterfall
  (63), histogram (72), pin and grid maps (73), compact progress against a target instead of a
  gauge. New: bars with a line on the same axis (85). Skip the combo chart's second y-axis.

## Still missing (added December 29)

Checked against everything Datum has and the backlog. The useful ones not listed before:
small multiples (87), a trend line in each table row (88), Pareto charts with the 80% mark as
labels, not a second axis (89), and rank over time, also called a bump chart (90). Still left
out on purpose: radar, word clouds, 3D and exploded pies, two y-axes, and smoothed curves. All four were built the same day.
