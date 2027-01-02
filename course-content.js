/* course-content.js: the Complete Course to Product Management (course.html), PM 110 to PM 440.
   Original text written for Product Advisory Learning: no external links, no third party references, nothing
   copied from other syllabi. Every company in a scenario is made up. Visible text uses no hyphens or dashes.
   Each module: a short lesson, a worked scenario, a lab in the matching toolkit, and a scenario quiz
   (the quiz and the lab artifact are what course assessments grade). */
(function (root) {
  'use strict';
  const M = [];
  const add = (m) => M.push(m);

  /* ================================================================ PM 100s: Foundations */
  add({ id: 'pm110', code: 'PM 110', level: 1, minutes: 20, kit: 'jtbd', title: 'Product thinking and decision habits',
    blurb: 'What a product manager is for, and the habits that make decisions hold up.',
    sections: [
      { h: 'The job of a product manager', p: [
        'A product manager is responsible for the value a product creates: for the people who use it, and for the business that builds it. You rarely own the people who do the work, and you never own every decision. What you own is the reasoning: why this problem, why now, why this way, and what we are not doing.',
        'That makes the core skill judgment under uncertainty. You will almost never have complete information. The work is to gather enough evidence to make a good call, make it clearly, and know what would change your mind.'] },
      { h: 'Habits that make decisions hold up', list: [
        'Start from the customer problem, not the feature idea. Ideas are cheap; problems worth solving are rare.',
        'Write the decision down in one or two sentences, with the reason. If you cannot, you have not decided yet.',
        'Say what you are not doing. The no is what stops the same debate next month.',
        'Name one assumption that would change the decision if it were wrong, and how you will check it.',
        'Set a date to look again. A decision with no review date quietly becomes permanent.'] },
      { h: 'Output versus outcome', p: [
        'Shipping a feature is output. A change in what customers do, or in what the business earns, is an outcome. Teams that measure output stay busy; teams that measure outcomes get better. Every module in this course ends with a decision tied to an outcome, not a list of things to build.'] }],
    scenario: { title: 'The scheduling team with too many ideas', p: [
      'A small team sells scheduling software to independent dental clinics. The founder has a list of twenty feature ideas from trade shows. Support tickets, meanwhile, keep saying the same thing: front desk staff spend the first hour of every day calling patients to confirm appointments.',
      'Good product thinking starts with that hour, not the list. What is the front desk trying to get done, what gets in the way, and what would make the day go better? Only then do the twenty ideas become comparable.'] },
    lab: { title: 'PM 110 lab: the front desk job', task: 'Write the job the front desk is hiring the product for, and one assumption you would test first.', steps: [
      'Fill in who does the job and the situation they are in.',
      'Write what they want to get done and the outcome they want, in their words.',
      'Add at least one push and one anxiety in the forces.',
      'In the decision, say what you are not building yet, and why.'] },
    quiz: [
      { q: 'The founder wants to start with the most requested trade show idea. What is the strongest first step?', opts: ['Build the most requested idea, since demand is proven', 'Understand the problem the front desk has every morning, then compare ideas against it', 'Survey every clinic about all twenty ideas at once'], a: 1, why: 'Requests tell you what people imagine; the recurring problem tells you what they need. Compare ideas against the problem.' },
      { q: 'Which of these is an outcome rather than an output?', opts: ['The reminders feature shipped on time', 'Front desk staff spend less time confirming appointments', 'The team closed forty tickets this sprint'], a: 1, why: 'An outcome is a change in what people do or experience. Shipping and closing tickets are outputs.' },
      { q: 'Why write down what you are not doing?', opts: ['It keeps the backlog short', 'It stops the same debate from returning, and makes the trade off visible', 'It is required by most companies'], a: 1, why: 'The no is what makes a decision a decision. Written down, it ends repeat debates.' }] });

  add({ id: 'pm120', code: 'PM 120', level: 1, minutes: 20, kit: 'jtbd', title: 'Problems worth solving',
    blurb: 'Tell a real, frequent, painful problem from an interesting one.',
    sections: [
      { h: 'Not every problem is worth solving', p: [
        'A problem is worth solving when it is frequent, painful, and people already spend time or money working around it. Interesting problems that nobody works around rarely become products anyone pays for.',
        'The best evidence is behavior, not opinion. A spreadsheet someone keeps by hand, a second tool they pay for, or a person whose job is to patch the gap all tell you the problem is real.'] },
      { h: 'Four questions to test a problem', list: [
        'How often does it happen? Daily problems beat yearly ones.',
        'What does it cost when it happens? Time, money, risk or embarrassment.',
        'How do people solve it today? No workaround usually means low pain.',
        'Who feels it, and who pays? They are often different people.'] },
      { h: 'Write the job, not the solution', p: [
        'Describe the problem as the progress someone wants to make: when I am in this situation, I want to get this done, so I can reach this outcome. Keep product names and features out of it. A job written that way stays true even when the solution changes.'] }],
    scenario: { title: 'The invoice chaser', p: [
      'A bookkeeping firm with forty clients spends two days every month chasing unpaid invoices by email. One bookkeeper keeps a color coded spreadsheet of who has been reminded and when. A partner asks whether a client portal would fix it.',
      'Before answering, look at the spreadsheet. It shows how often the problem happens, what it costs, and exactly what the workaround does. The job is not a portal; it is getting paid on time without awkward conversations.'] },
    lab: { title: 'PM 120 lab: getting paid on time', task: 'Write the invoice job without naming a product, and rank the outcomes by opportunity.', steps: [
      'Write the situation, what they want to get done, and the outcome.',
      'Add three outcome statements and score importance and satisfaction from the scenario.',
      'Check the job statement has no product words in it.',
      'Say what you are not building yet, and why.'] },
    quiz: [
      { q: 'Which is the strongest sign the invoice problem is worth solving?', opts: ['The partner thinks a portal is a good idea', 'A bookkeeper maintains a spreadsheet by hand to work around it, every month', 'Competitors have client portals'], a: 1, why: 'A workaround people maintain on their own time is behavior, the best evidence of real pain.' },
      { q: 'Which job statement is written well?', opts: ['When clients owe us money, I want a portal with reminders', 'When an invoice is overdue, I want the client reminded without me chasing them, so I can get paid on time and keep the relationship warm', 'I want better invoicing software'], a: 1, why: 'It names the situation, the progress and the outcome, and no product.' },
      { q: 'The people who feel the problem are bookkeepers. Who else matters?', opts: ['Nobody else', 'The partners who decide what the firm pays for', 'Only the clients'], a: 1, why: 'The person who feels the pain and the person who pays are often different, and both must be convinced.' }] });

  add({ id: 'pm130', code: 'PM 130', level: 1, minutes: 20, kit: 'aarrr', title: 'Outcomes and the metrics that matter',
    blurb: 'Pick a few numbers that show value, and read them as a funnel.',
    sections: [
      { h: 'Measure value, not activity', p: [
        'Page views, sign ups and downloads are easy to count and easy to grow without helping anyone. Pick metrics that show someone got value: they completed the job the product is for, and came back to do it again.',
        'A good product metric is specific to your product. For a scheduling tool it might be appointments confirmed without a phone call. For a budgeting app, a month where the budget was kept.'] },
      { h: 'Read growth as a funnel', list: [
        'Acquisition: people arrive and sign up.',
        'Activation: they reach the first moment of real value.',
        'Retention: they come back and keep getting value.',
        'Referral: they bring other people.',
        'Revenue: they pay, or pay more.'] },
      { h: 'Fix leaks before you pour in more', p: [
        'If most people never reach activation, buying more traffic just pours more people into a leaking bucket. Find the stage with the biggest gap to where it should be, and work there first.'] }],
    scenario: { title: 'The meal planning app', p: [
      'A meal planning app has 12,000 sign ups a month. Only 2,400 create a first weekly plan, and 900 are still planning in their fourth week. Referrals are rare and about 300 people pay. The marketing lead wants to double the ad budget.',
      'The numbers say the biggest leak is between sign up and the first plan. More ads would mostly buy more people who never plan a meal.'] },
    lab: { title: 'PM 130 lab: the meal planning funnel', task: 'Enter the funnel from the scenario, find the biggest leak, and plan one experiment for it.', steps: [
      'Set the period to one month and enter the five stage counts.',
      'Define what each stage means for a meal planning app.',
      'Add a target rate for activation and retention.',
      'Plan one experiment at the biggest leak, and say no to something that would not help it.'] },
    quiz: [
      { q: 'Which metric best shows the meal planning app delivered value?', opts: ['Monthly sign ups', 'People who planned meals for the week and came back the next week', 'Ad click through rate'], a: 1, why: 'It shows people did the job the product is for, and returned to do it again.' },
      { q: 'Only 20% of sign ups create a first plan. What should the team do first?', opts: ['Double the ad budget', 'Work on getting new people to their first plan', 'Launch a referral program'], a: 1, why: 'Activation is the biggest leak. Fix it before pouring in more traffic or asking for referrals.' },
      { q: 'Why are referrals and revenue read against retention in the funnel?', opts: ['Because people who never come back rarely refer or pay', 'Because it makes the numbers look better', 'There is no reason'], a: 0, why: 'Referral and payment mostly come from people who keep getting value.' }] });

  add({ id: 'pm140', code: 'PM 140', level: 1, minutes: 20, kit: 'swot', title: 'Strategy is what you say no to',
    blurb: 'A strategy is a set of choices, including the things you will not do.',
    sections: [
      { h: 'Choices, not goals', p: [
        'Grow revenue is a goal, not a strategy. A strategy says where you will play, how you will win there, and what you will stop doing to make room. If nothing is ruled out, nothing has been decided.'] },
      { h: 'Inside and outside', list: [
        'Strengths and weaknesses are inside: what you can and cannot do well today.',
        'Opportunities and threats are outside: changes in customers, markets and rules you do not control.',
        'Every point needs evidence. A strength nobody can prove is a hope.',
        'The value is in the pairs: use a strength to take an opportunity, or fix a weakness before a threat hits it.'] },
      { h: 'End with a call', p: [
        'Finish with what you will do and what you will not. A list of observations with no decision is a report, not a strategy.'] }],
    scenario: { title: 'The bakery supply company', p: [
      'A company that delivers flour and supplies to independent bakeries is deciding whether to add online ordering for home bakers. Its strengths are next day delivery in three cities and strong relationships with bakery owners. Its website is old and it has no consumer brand. Home baking grew sharply, and a large grocery chain now delivers baking supplies.',
      'A useful strategy pairs these. Perhaps the delivery network is the strength to lean on, and the consumer brand is the weakness that makes the home baker market a poor fit right now.'] },
    lab: { title: 'PM 140 lab: home bakers, go or no go', task: 'Build the SWOT with evidence, pair it into strategies, and make the go or no go call.', steps: [
      'Add at least two items to each box, each with evidence from the scenario.',
      'Pair them into at least two strategies, each with an owner.',
      'Write the call in the decision, and what you are saying no to, and why.'] },
    quiz: [
      { q: 'Which is a strategy rather than a goal?', opts: ['Grow revenue 20% this year', 'Win independent bakeries in our three cities with next day delivery, and stay out of the consumer market this year', 'Be the best supplier'], a: 1, why: 'It chooses where to play and how to win, and rules something out.' },
      { q: 'A large grocery chain delivering baking supplies is a:', opts: ['Weakness', 'Threat', 'Strength'], a: 1, why: 'It is outside the company and could hurt it: a threat.' },
      { q: 'What makes a SWOT useful rather than a list?', opts: ['Having many items in each box', 'Evidence for each point, strategies that pair them, and a clear decision', 'Using the company colors'], a: 1, why: 'Evidence, pairs and a call turn observations into a strategy.' }] });

  /* ================================================================ PM 200s: Discovery */
  add({ id: 'pm210', code: 'PM 210', level: 2, minutes: 25, kit: 'jtbd', title: 'Customer conversations that reveal the job',
    blurb: 'Ask about what people did, not what they would do.',
    sections: [
      { h: 'Past behavior beats opinions', p: [
        'People are poor at predicting what they will do and good at telling you what they did. Ask about the last time the problem happened: what triggered it, what they tried, what it cost, and what they did in the end.'] },
      { h: 'A conversation that works', list: [
        'Talk to people who recently switched to you, or away from you. The switch is where the job is clearest.',
        'Ask them to walk you through the day it happened, in order.',
        'Listen for the push away from the old way and the pull toward the new one.',
        'Listen just as hard for anxiety about the new way and habits that keep the old one.',
        'Do not pitch. The moment you describe your idea, you get politeness instead of facts.'] },
      { h: 'Turn notes into a job', p: [
        'After five or six conversations, patterns appear: the same situation, the same frustration, the same outcome wanted. Write the job from those patterns, then the forces, then the outcomes ranked by how important and how unsatisfied they are.'] }],
    scenario: { title: 'The gym that switched booking tools', p: [
      'A product team sells class booking software to small gyms. In interviews, gym owners who recently switched to it describe the same moment: a Saturday class double booked, angry members at the door, and an owner apologizing at the front desk. Several admit they almost did not switch, because they worried members would not learn a new app and they had years of data in the old tool.',
      'That is a push, a pull, an anxiety and a habit, all from one story about a Saturday morning.'] },
    lab: { title: 'PM 210 lab: the double booked Saturday', task: 'Turn the interview notes into a job, the four forces, and ranked outcomes.', steps: [
      'Write the job from the gym owner\'s point of view.',
      'Add at least one push, pull, anxiety and habit from the scenario.',
      'Add three outcomes and score importance and satisfaction.',
      'Say what you will not build yet, and why.'] },
    quiz: [
      { q: 'Which interview question gets the most reliable answer?', opts: ['Would you use a feature that prevents double bookings?', 'Tell me about the last time a class was double booked. What happened?', 'How much would you pay for our app?'], a: 1, why: 'It asks about past behavior, which people remember far better than they predict the future.' },
      { q: 'Owners worried members would not learn a new app. That is a:', opts: ['Push', 'Pull', 'Anxiety'], a: 2, why: 'A worry about the new way is an anxiety, one of the forces holding people back from switching.' },
      { q: 'Why talk to people who recently switched?', opts: ['They are easier to find', 'The switch makes the job and the forces clearest', 'They always like your product'], a: 1, why: 'At the moment of switching, people know exactly what pushed and pulled them.' }] });

  add({ id: 'pm220', code: 'PM 220', level: 2, minutes: 25, kit: 'kano', title: 'Expected, wanted and delightful',
    blurb: 'Learn which features customers expect, value more of, or did not know they wanted.',
    sections: [
      { h: 'Not all features count the same', p: [
        'Some features only cause unhappiness when they are missing: nobody thanks you for them. Some make people happier the better they are. A few delight people who did not expect them at all. Treating them the same wastes effort.'] },
      { h: 'Two questions per feature', list: [
        'How would you feel if the product had this? And how would you feel if it did not?',
        'Each answer is one of five: like it, expect it, neutral, can live with it, dislike it.',
        'The pair of answers places the feature: must have, performance, delighter, indifferent, reverse or questionable.',
        'Ask one segment at a time. A must have for one group can be a delighter for another.'] },
      { h: 'Order of work', p: [
        'Fix must haves first, because a delighter cannot make up for a missing basic. Then invest in performance features, where more is better. Add a delighter or two to stand out. Drop the features nobody cares about.'] }],
    scenario: { title: 'The expense app for field crews', p: [
      'An expense app for construction field crews surveyed 24 crew leads about four features: receipt photo capture, offline mode, automatic mileage tracking and custom color themes. Most crew leads expect receipt capture and would be unhappy without it. Offline mode is valued more the better it works, since sites often have no signal. Mileage tracking surprised and pleased people. Almost nobody cared about themes.'] },
    lab: { title: 'PM 220 lab: field crew features', task: 'Enter the answers for the four features, classify them, and decide what to build first.', steps: [
      'Set the segment to construction crew leads.',
      'Add the four features and enter answer counts that match the scenario, or use the answer helper.',
      'Check the classes match the story: must have, performance, delighter, indifferent.',
      'Decide the order of work, and say what you are dropping, and why.'] },
    quiz: [
      { q: 'Crew leads would be unhappy without receipt capture but do not praise it. It is a:', opts: ['Delighter', 'Must have', 'Indifferent feature'], a: 1, why: 'Only noticed when missing: a must have.' },
      { q: 'Offline mode makes crews happier the better it works. It is a:', opts: ['Performance feature', 'Reverse feature', 'Must have'], a: 0, why: 'More is better: a performance feature.' },
      { q: 'Receipt capture is unreliable and the team wants to build mileage tracking next. What is the better order?', opts: ['Mileage tracking first, it delights people', 'Make receipt capture reliable first, then add mileage tracking', 'Build custom themes first'], a: 1, why: 'A delighter cannot make up for a broken must have.' }] });

  add({ id: 'pm230', code: 'PM 230', level: 2, minutes: 25, kit: 'aarrr', title: 'Where people get stuck',
    blurb: 'Diagnose a funnel, then design one experiment for the biggest leak.',
    sections: [
      { h: 'Define the stages for your product', p: [
        'The five stages only help when each one has a precise meaning for your product. Activation for a file sharing tool might be the first shared file that someone else opens. Write the definition down, so everyone counts the same thing.'] },
      { h: 'Find the biggest gap, not the smallest number', list: [
        'Compare each stage to the one before it, as a rate.',
        'Set a target rate for the stages that matter most.',
        'The biggest gap between target and actual is where to look first.',
        'Check the numbers make sense: a later stage cannot be larger than the one before it.'] },
      { h: 'One experiment, one metric', p: [
        'For the biggest leak, pick one experiment with one metric that would show it worked, and an owner. Many small experiments at once make it impossible to know what helped.'] }],
    scenario: { title: 'The language learning app', p: [
      'A language learning app gets 8,000 new learners a month. 5,600 finish the first lesson, but only 1,100 are still learning two weeks later. The team target for two week retention is 35%. A product lead wants to add a leaderboard to drive referrals.',
      'The funnel shows people activate well and then drop away. A leaderboard mostly reaches people who are already staying.'] },
    lab: { title: 'PM 230 lab: the two week drop', task: 'Enter the funnel, find the biggest leak against target, and plan one experiment.', steps: [
      'Enter the counts and define each stage for a language learning app.',
      'Set targets for activation and retention.',
      'Plan one experiment with a metric and an owner at the biggest leak.',
      'Say no to the leaderboard for now, or explain why it is the right call.'] },
    quiz: [
      { q: 'Two week retention is 1,100 of 5,600, about 20%, against a 35% target. Activation is 70%. Where is the biggest leak?', opts: ['Acquisition', 'Activation', 'Retention'], a: 2, why: 'Retention is furthest below its target.' },
      { q: 'Why is a leaderboard a weak answer here?', opts: ['Leaderboards never work', 'It mostly reaches people who already stay, not the ones leaving', 'It is too expensive'], a: 1, why: 'The leak is people leaving before two weeks. Work where they leave.' },
      { q: 'What makes an experiment useful?', opts: ['Running ten at once', 'One change, one metric that would show it worked, and an owner', 'A large budget'], a: 1, why: 'One change and one metric lets you tell what helped.' }] });

  add({ id: 'pm240', code: 'PM 240', level: 2, minutes: 25, kit: 'rice', title: 'Testing assumptions cheaply',
    blurb: 'Use confidence honestly, and test the riskiest bets before you build them.',
    sections: [
      { h: 'Every plan rests on assumptions', p: [
        'A roadmap is a stack of bets. Each one assumes people want it, will find it, can use it, and that it will help the business. Most failures come from one of those assumptions being wrong, not from poor execution.'] },
      { h: 'Confidence is a number you earn', list: [
        'Measured: you have data from real use. High confidence.',
        'Well supported: several independent signals point the same way. Medium.',
        'A guess: an opinion, a single request, or a hunch. Low.',
        'A high score on low confidence is a reason to test, not to build.'] },
      { h: 'The cheapest test that could change your mind', p: [
        'Before building, ask what is the smallest thing that would show you are wrong: a conversation, a fake door, a manual version run by hand for a week. If the test comes back positive, confidence rises and the score earns its place.'] }],
    scenario: { title: 'The pet clinic reminders', p: [
      'A pet clinic software team is choosing between three ideas: text reminders for vaccinations, an online pharmacy, and a loyalty program. Reminders are backed by data from a pilot in two clinics. The pharmacy came from one large customer. The loyalty program is a hunch from the sales team.',
      'Scored honestly, the pharmacy and loyalty program carry low confidence. The right move for them may be a cheap test, not a build.'] },
    lab: { title: 'PM 240 lab: three bets, honestly scored', task: 'Score the three ideas with honest confidence, and pick what to build and what to test.', steps: [
      'Add the three ideas with rough reach, impact and effort.',
      'Set confidence from the evidence in the scenario, and write that evidence down.',
      'Check whether the top ranked idea rests on low confidence.',
      'Decide what to build, what to test first, and what to say no to, and why.'] },
    quiz: [
      { q: 'The online pharmacy came from one large customer. Its confidence is best described as:', opts: ['Measured', 'Well supported', 'A guess'], a: 2, why: 'A single request is not independent evidence.' },
      { q: 'An idea ranks first but rests on 50% confidence. What should you do?', opts: ['Build it, it ranked first', 'Run a cheap test to raise or lower the confidence first', 'Drop it'], a: 1, why: 'A high score on low confidence is a reason to test.' },
      { q: 'Which is the cheapest useful test of the loyalty program?', opts: ['Build the full program', 'Offer it by hand to a few clinics for a month and watch who uses it', 'Hire a loyalty expert'], a: 1, why: 'A manual version shows whether people use it before you build anything.' }] });

  /* ================================================================ PM 300s: Prioritization and delivery */
  add({ id: 'pm310', code: 'PM 310', level: 3, minutes: 25, kit: 'rice', title: 'Ranking with numbers you can defend',
    blurb: 'Turn a long backlog into an order you can explain.',
    sections: [
      { h: 'Why score at all', p: [
        'Without a shared way to compare, the loudest voice or the latest request wins. A simple score makes the reasoning visible: how many people it reaches, how much it helps each one, how sure you are, and how much work it is.'] },
      { h: 'Keep the score honest', list: [
        'Use the same unit of reach for every item, over the same period.',
        'Use a small set of impact levels and agree what each means.',
        'Write the evidence behind each number. It is what makes a score trustworthy.',
        'When the top two are close, treat it as a tie and decide on something else, such as strategy.'] },
      { h: 'The score is an input, not the answer', p: [
        'Some work does not fit the formula: a legal requirement, a security fix, a bet on the future. Pull those out and decide them separately, then score the rest.'] }],
    scenario: { title: 'The property management backlog', p: [
      'A property management platform has five ideas for the next quarter: bulk rent reminders, a tenant mobile app, maintenance photo uploads, owner tax reports and a dark mode. The team can reach about 3,000 landlords a quarter. Sales is pushing the tenant app because a prospect asked for it.'] },
    lab: { title: 'PM 310 lab: the property backlog', task: 'Score the five ideas, write the evidence, and decide the order.', steps: [
      'Set reach in landlords per quarter, and add the five ideas.',
      'Score each with evidence you can point to in the scenario.',
      'Look for close calls and low confidence at the top.',
      'Decide the order, and say what you are saying no to, and why.'] },
    quiz: [
      { q: 'Sales wants the tenant app because one prospect asked. How should that show up in the score?', opts: ['High confidence, a customer asked', 'Low confidence, a single request', 'It should skip the score and go first'], a: 1, why: 'One request is a guess until other evidence supports it.' },
      { q: 'The top two ideas score 410 and 395. What is the best reading?', opts: ['The first one clearly wins', 'It is a close call, so decide between them on strategy or evidence', 'Score them again until one wins'], a: 1, why: 'A small gap is within the noise of the estimates.' },
      { q: 'A new legal rule requires a data export by March. How should it be handled?', opts: ['Score it like everything else', 'Decide it separately, since it is required, and score the rest', 'Ignore it until March'], a: 1, why: 'Required work is not a ranking question.' }] });

  add({ id: 'pm320', code: 'PM 320', level: 3, minutes: 25, kit: 'moscow', title: 'Scope to a fixed date',
    blurb: 'When the date cannot move, decide what must ship and what will not.',
    sections: [
      { h: 'Fixed date, flexible scope', p: [
        'Some dates cannot move: a trade show, a regulation, a season. When the date is fixed, scope is the only thing you can change. The mistake is pretending everything is a must.'] },
      { h: 'Four lanes', list: [
        'Must have: the release fails without it.',
        'Should have: important, and painful to leave out, but the release still works.',
        'Could have: nice if there is time left.',
        'Won\'t have this time: explicitly out, written down, so nobody is surprised.'] },
      { h: 'Leave room', p: [
        'Keep must haves to about 60% of the capacity you really have. Estimates are optimistic and surprises happen. The should and could lanes are your buffer. If the musts alone exceed capacity, the date has to move or the musts have to shrink.'] }],
    scenario: { title: 'The school enrollment season', p: [
      'A school software company must ship online enrollment before families enroll in August. The team has 50 points of capacity. The list includes the enrollment form, document upload, payment, sibling discounts, a parent mobile app and translated forms. Payment and the form are essential. The district has asked for translations.'] },
    lab: { title: 'PM 320 lab: enrollment by August', task: 'Sort the enrollment work into the four lanes, and check the musts fit.', steps: [
      'Set the release, capacity 50 points, and the unit.',
      'Add the items with an effort and a reason for each lane.',
      'Check musts stay near 60% of capacity.',
      'Write what is in Won\'t have, and say why.'] },
    quiz: [
      { q: 'The musts add up to 48 of 50 points. What is the risk?', opts: ['None, they fit', 'No buffer for surprises, so the release is likely to slip', 'Too few musts'], a: 1, why: 'With musts near 100% of capacity, any surprise breaks the date.' },
      { q: 'Why write down the Won\'t have list?', opts: ['To make the team sad', 'So nobody is surprised, and the trade off is explicit', 'It is optional'], a: 1, why: 'A written no ends the debate and sets expectations.' },
      { q: 'The date is fixed and the musts exceed capacity. What are the options?', opts: ['Work weekends and hope', 'Shrink the musts, or accept that the date cannot hold', 'Move everything to should have'], a: 1, why: 'Either scope or date must give. Pretending otherwise is how launches fail.' }] });

  add({ id: 'pm330', code: 'PM 330', level: 3, minutes: 25, kit: 'moscow', title: 'Briefs, acceptance criteria and scope control',
    blurb: 'Write down what done means, so scope does not creep.',
    sections: [
      { h: 'A brief is a shared picture', p: [
        'A good brief says the problem, who has it, what outcome you expect, what is in scope, what is out, and how you will know it worked. It is short enough that people actually read it.'] },
      { h: 'Acceptance criteria', list: [
        'Write each criterion as something you can check: given this situation, when the user does this, then this happens.',
        'Cover the main path first, then the edge cases that matter.',
        'Agree them with design and engineering before work starts.',
        'If a new idea arrives mid build, it goes in a lane, not silently into the work.'] },
      { h: 'Scope creep is a decision nobody made', p: [
        'Scope grows when small additions are accepted one at a time. Each one seems cheap. Together they move the date. Put every addition through the same lanes, and make the trade off visible.'] }],
    scenario: { title: 'The clinic check in kiosk', p: [
      'A team is building a self check in kiosk for outpatient clinics. Midway through, a clinic director asks for insurance card scanning, a language picker and a satisfaction survey. Each is "just a small thing." The release is in six weeks and capacity is 40 points.'] },
    lab: { title: 'PM 330 lab: the kiosk requests', task: 'Put the original scope and the three new requests through the lanes, with a reason for each.', steps: [
      'Set the release and a capacity of 40 points.',
      'Add the original work and the three requests, with effort.',
      'Give every must a reason, and write the acceptance criterion in the reason.',
      'Say which requests you are saying no to this time, and why.'] },
    quiz: [
      { q: 'Which acceptance criterion can be checked?', opts: ['The kiosk should be fast', 'Given a patient with an appointment, when they enter their date of birth, then they see their appointment within two seconds', 'Patients like the kiosk'], a: 1, why: 'It names the situation, the action and a result you can test.' },
      { q: 'Three small requests arrive mid build. What should happen?', opts: ['Add them quietly, they are small', 'Put each through the lanes and make the trade off visible', 'Reject everything new'], a: 1, why: 'Every addition is a decision. Make it in the open.' },
      { q: 'What belongs in a brief?', opts: ['Every detail of the design', 'The problem, who has it, the outcome, scope in and out, and how you will know it worked', 'Only the deadline'], a: 1, why: 'A short shared picture of why and what, not a design spec.' }] });

  add({ id: 'pm340', code: 'PM 340', level: 3, minutes: 25, kit: 'aarrr', title: 'Launch readiness',
    blurb: 'Plan a launch around what people do after they arrive, not just the announcement.',
    sections: [
      { h: 'A launch is a funnel event', p: [
        'Launches usually focus on getting attention. But attention only matters if the people who arrive can activate, stay and tell others. Plan the launch across the whole funnel.'] },
      { h: 'Ready means', list: [
        'Acquisition: the right people hear about it, in words they use.',
        'Activation: a new person can reach first value without help.',
        'Retention: there is a reason to come back next week.',
        'Support and sales know what changed and what to say.',
        'You know which number you will watch the week after, and what would count as success.'] },
      { h: 'Watch the week after', p: [
        'The launch day spike tells you little. The activation and retention of the launch week cohort tell you whether it worked.'] }],
    scenario: { title: 'The team calendar launch', p: [
      'A project tool is launching shared team calendars. Marketing has a big announcement ready and expects 20,000 visitors. The onboarding has not been updated, so new visitors land in an empty calendar with no guidance. Support has not been briefed.'] },
    lab: { title: 'PM 340 lab: calendar launch readiness', task: 'Set up the launch funnel with targets, find the weakest stage, and plan the fix before launch.', steps: [
      'Enter expected counts for each stage in the launch month.',
      'Define each stage for the calendar feature.',
      'Set targets, and plan one experiment or fix at the weakest stage.',
      'Say what you will not do at launch, and why.'] },
    quiz: [
      { q: 'New visitors land in an empty calendar with no guidance. Which stage is at risk?', opts: ['Acquisition', 'Activation', 'Revenue'], a: 1, why: 'People arrive but cannot reach first value.' },
      { q: 'Which number best tells you the launch worked?', opts: ['Visitors on launch day', 'Activation and retention of people who arrived in launch week', 'Social media likes'], a: 1, why: 'The cohort shows whether arrivals became users.' },
      { q: 'What should happen before the announcement?', opts: ['Nothing, ship it', 'Fix onboarding so new people reach first value, and brief support', 'Double the announcement budget'], a: 1, why: 'Attention is wasted if people cannot activate.' }] });

  /* ================================================================ PM 400s: Strategy and leadership */
  add({ id: 'pm410', code: 'PM 410', level: 4, minutes: 30, kit: 'swot', title: 'Go or no go on a new bet',
    blurb: 'Decide whether to pursue a new market or product line, with evidence.',
    sections: [
      { h: 'A bet needs a clear question', p: [
        'Should we enter this market is too vague. Should we offer our scheduling product to veterinary clinics in the next twelve months, with the current team, is a question you can answer.'] },
      { h: 'Evidence over enthusiasm', list: [
        'For each strength, point to proof: retention, a win rate, a capability others lack.',
        'For each opportunity, size it: how many customers, how much they spend today.',
        'For each threat, say how likely it is and how soon.',
        'Be hardest on the strengths. Teams overrate what they are good at.'] },
      { h: 'Decide, and set the conditions', p: [
        'A good go or no go names what would change the answer. Go if the pilot converts at least a third of clinics. No go for now, revisit when the integration is built. The conditions make the decision testable.'] }],
    scenario: { title: 'The veterinary expansion', p: [
      'A company that sells scheduling software to dental clinics is considering veterinary clinics. It has strong retention with dentists and a reliable reminders engine. It has no integrations with veterinary record systems, and a well funded competitor already serves vets. There are about three times as many vet clinics as dental clinics in its region.'] },
    lab: { title: 'PM 410 lab: vets, go or no go', task: 'Build the SWOT with evidence, pair it into strategies, and make the call with conditions.', steps: [
      'Scope the bet precisely.',
      'Add evidence for every point in each box.',
      'Pair at least two strategies with owners.',
      'Make the call, with what would change it, and what you are saying no to, and why.'] },
    quiz: [
      { q: 'Which bet is scoped well enough to decide?', opts: ['Should we grow?', 'Should we offer our scheduling product to vet clinics in the next twelve months with the current team?', 'Should we go into animals?'], a: 1, why: 'It names the product, the market, the time and the resources.' },
      { q: 'No integrations with veterinary record systems is a:', opts: ['Threat', 'Weakness', 'Opportunity'], a: 1, why: 'It is inside the company: a weakness.' },
      { q: 'What makes a go or no go decision testable?', opts: ['Strong conviction', 'Conditions that would change it, such as a pilot result', 'A long document'], a: 1, why: 'Conditions say what evidence would flip the call.' }] });

  add({ id: 'pm420', code: 'PM 420', level: 4, minutes: 30, kit: 'kano', title: 'Pricing and packaging by value',
    blurb: 'Build plans around what customers expect, value more of, and would pay extra for.',
    sections: [
      { h: 'Package around value', p: [
        'Customers compare plans by what they get, not by your cost. Put what everyone expects in every plan, use performance features to separate the tiers, and keep a delighter or two for the top plan.'] },
      { h: 'A simple rule of thumb', list: [
        'Must haves go in every plan. Holding them back feels like a trap.',
        'Performance features scale with the plan: more seats, more storage, faster.',
        'Delighters make the top plan feel special.',
        'Indifferent features do not belong in the pitch at all.'] },
      { h: 'Check with the segment that pays', p: [
        'Ask the people who make the buying decision, segment by segment. A small business owner and an enterprise buyer value very different things.'] }],
    scenario: { title: 'The design file sharing plans', p: [
      'A file sharing tool for design agencies is redesigning its plans. It asked 30 agency owners about single sign on, version history, client review links and custom branding. Owners expect version history in any plan. Client review links are valued more the better they work. Custom branding surprised and pleased them. Single sign on left most small agencies indifferent.'] },
    lab: { title: 'PM 420 lab: agency plans', task: 'Classify the four features for agency owners, and sketch which plan each belongs in.', steps: [
      'Set the segment to agency owners.',
      'Enter counts for the four features that match the scenario.',
      'Check the classes, then write in the decision which plan each feature goes in.',
      'Say what you will not put in the pitch, and why.'] },
    quiz: [
      { q: 'Owners expect version history in any plan. Where should it go?', opts: ['Only in the top plan', 'Every plan', 'Leave it out'], a: 1, why: 'Holding back a must have feels like a trap.' },
      { q: 'Client review links get better the more capable they are. How should they be packaged?', opts: ['Scale with the plan', 'Only in the free plan', 'Remove them'], a: 0, why: 'Performance features are natural tier separators.' },
      { q: 'Small agencies are indifferent to single sign on. What should that change?', opts: ['Lead the pitch with it', 'Keep it out of the small agency pitch, and check it with larger buyers', 'Charge extra for it in every plan'], a: 1, why: 'Indifferent for this segment, but possibly important to another.' }] });

  add({ id: 'pm430', code: 'PM 430', level: 4, minutes: 30, kit: 'rice', title: 'Portfolio choices and capital allocation',
    blurb: 'Compare investments across products, and fund the ones with the best return.',
    sections: [
      { h: 'A portfolio is a set of bets', p: [
        'Leaders decide how to split people and money across products and initiatives. The same discipline as a backlog applies, at a larger scale: reach, impact, confidence and cost, with the evidence behind each.'] },
      { h: 'Balance the mix', list: [
        'Protect the core: work that keeps current customers and revenue.',
        'Grow adjacent: work that extends what already works.',
        'Explore: a small share for bets that could matter later.',
        'Score within each group, then decide the split between them on strategy.'] },
      { h: 'Stop things on purpose', p: [
        'The hardest portfolio decision is stopping work that is not paying off. Set review points with a number that would trigger a stop, and keep them.'] }],
    scenario: { title: 'The accounting suite', p: [
      'An accounting software company has four candidate investments for next year: improving the core payroll product, a new expense management product, an AI assistant for bookkeepers, and a marketplace for third party apps. Payroll has the most customers. The AI assistant is exciting but untested. The marketplace has little evidence.'] },
    lab: { title: 'PM 430 lab: next year\'s investments', task: 'Score the four investments with honest confidence, and decide what to fund and what to stop.', steps: [
      'Set reach in customers per year and add the four investments.',
      'Score with evidence, and keep confidence honest.',
      'Note which are core, adjacent and exploratory.',
      'Decide what you fund, and say no to at least one, and why.'] },
    quiz: [
      { q: 'The AI assistant is exciting but untested. How should confidence be set?', opts: ['High, everyone is excited', 'Low, until a test or pilot supports it', 'Skip confidence for new ideas'], a: 1, why: 'Excitement is not evidence.' },
      { q: 'Why keep a small share for exploratory bets?', opts: ['To keep people happy', 'Some could matter a lot later, and small bets limit the cost of being wrong', 'It is required'], a: 1, why: 'Small exploration keeps options open at low cost.' },
      { q: 'What makes stopping work easier?', opts: ['Waiting until everyone agrees', 'Review points with a number agreed in advance that would trigger a stop', 'Never starting new work'], a: 1, why: 'A pre agreed trigger turns a painful debate into a check.' }] });

  add({ id: 'pm440', code: 'PM 440', level: 4, minutes: 30, kit: 'swot', title: 'Leading product teams and decision rights',
    blurb: 'Set context, agree who decides what, and coach people to decide well.',
    sections: [
      { h: 'Leaders set context, teams decide', p: [
        'As a product leader, your leverage is in the context you give: the strategy, the goals, the constraints and the reasons. With clear context, teams can make good decisions without you in the room.'] },
      { h: 'Agree decision rights', list: [
        'For each kind of decision, agree who decides, who is consulted and who is told.',
        'Product, design and engineering each own decisions in their craft, and share the big ones.',
        'Write it down once, and revisit it when people keep escalating the same thing.',
        'When everyone can veto, nothing moves.'] },
      { h: 'Coach for judgment', p: [
        'Ask people to bring a recommendation, not a question. Review the reasoning, not just the answer. Over time, the team needs you less, which is the point.'] }],
    scenario: { title: 'The growing product group', p: [
      'A product leader now runs four teams, up from one. Decisions slow down because many small choices are escalated to them. Two strong product managers want more ownership. One team has no designer. A reorganization is being discussed by the executive team.'] },
    lab: { title: 'PM 440 lab: the product group', task: 'Build a leadership SWOT for the product group, with strategies and owners, and decide what you will change first.', steps: [
      'Scope it to the product group over the next six months.',
      'Add evidence for every point.',
      'Pair strategies with owners, including who decides what.',
      'Decide what you change first, and what you are saying no to, and why.'] },
    quiz: [
      { q: 'Many small decisions are escalated to the leader. What is the best first fix?', opts: ['Approve them faster', 'Agree decision rights and give teams the context to decide', 'Hire an assistant'], a: 1, why: 'Clear rights and context let teams decide without escalating.' },
      { q: 'One team has no designer. In the SWOT, that is a:', opts: ['Weakness', 'Opportunity', 'Threat'], a: 0, why: 'A gap inside the group is a weakness.' },
      { q: 'What does asking for a recommendation, not a question, do?', opts: ['Makes people do your job', 'Builds their judgment, and shows you their reasoning', 'Slows decisions'], a: 1, why: 'It coaches decision making and makes reasoning visible.' }] });

  const LEVELS = [
    { n: 1, code: 'PM 100s', name: 'Foundations', lead: 'What product management is for, problems worth solving, outcomes and strategy as choice.' },
    { n: 2, code: 'PM 200s', name: 'Discovery', lead: 'Customer conversations, what people expect and value, funnels, and testing assumptions.' },
    { n: 3, code: 'PM 300s', name: 'Prioritization and delivery', lead: 'Ranking, scoping to a date, briefs and acceptance criteria, and launch readiness.' },
    { n: 4, code: 'PM 400s', name: 'Strategy and leadership', lead: 'New bets, pricing and packaging, portfolio choices, and leading product teams.' }
  ];
  root.CourseContent = { LEVELS: LEVELS, modules: M };
})(typeof window !== 'undefined' ? window : globalThis);
