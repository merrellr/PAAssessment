/* builder-content.js: the lessons of the Builder Path (builder.html, logic in builder-core.js).
   Each lesson: tag (Design, Engineering, Product or Leadership), title, blurb, minutes, sections
   [{ h, p: [paragraphs], list: [points] }], watch (what to watch out for), and apply: the task that
   turns it into practice, with the Learning tool that helps. Written for Product Advisory Learning;
   examples and companies in them are fictional. A lesson can sit on both routes (strategy does).
   Visible text uses no hyphens or dashes (scripts/check_zero_dashes.mjs). */
(function (root) {
  'use strict';

  const routes = {
    design: {
      name: 'Design',
      who: 'For product designers, UX and research',
      lead: 'Design AI features people trust, prototype in hours instead of weeks, and prove what is worth building before anyone builds it.',
      levels: [['dfail', 'dprompt', 'worth'], ['dproto', 'ddoor', 'dtrust', 'devals'], ['repo', 'dsystem', 'strategy']]
    },
    engineering: {
      name: 'Engineering',
      who: 'For software engineers and tech leads',
      lead: 'Work with coding agents well, test software that is not deterministic, and build the harness that lets a whole team ship through agents.',
      levels: [['epair', 'econtext', 'eproduct'], ['eevals', 'eagent', 'eharness', 'eship'], ['elead', 'esystem', 'strategy']]
    }
  };

  const steps = {
    /* ---------------------------------------------------------------- Design, Level 1 */
    dfail: {
      tag: 'Design', minutes: 15,
      title: 'AI features fail differently',
      blurb: 'Design for the wrong answer, not just the right one.',
      sections: [
        { h: 'Why AI changes the job', p: [
          'A normal button does the same thing every time. An AI feature gives a different answer each time, and some of those answers are wrong. Your design has to work for the good answer, the almost right answer and the confidently wrong one.',
          'That moves your attention from the happy path to the edges. The most important screens in an AI feature are often the ones nobody mocks up: the empty result, the slow result, the wrong result and the moment a person takes over.'
        ] },
        { h: 'The four states to design', list: [
          'Working: the answer is arriving. Show progress and let people stop it.',
          'Good: the answer is useful. Make it easy to use, copy or act on.',
          'Unsure: the system is not confident. Say so plainly and offer a next step.',
          'Wrong: the answer is off. Let people correct it, undo it, or get a person, in one move.'
        ] },
        { h: 'Set expectations early', p: [
          'Tell people what the feature can and cannot do before they rely on it. One clear line such as "Drafts a reply from the last 10 messages. Check names and dates before sending." prevents more harm than any error message.'
        ] }
      ],
      watch: ['Mocking up only the perfect answer.', 'Hiding the undo or the way to reach a person.', 'Claiming certainty the model does not have.'],
      apply: {
        task: 'Map one AI feature through all four states.',
        steps: ['Pick an AI feature you work on, or one you use every day.', 'Sketch or describe the working, good, unsure and wrong states.', 'Write the one line that sets expectations before first use.', 'Mark where a person can step in and take over.'],
        tool: { label: 'AI User Flow and Human Oversight Map', url: '/ai-user-flow-and-human-oversight-map' }
      }
    },
    dprompt: {
      tag: 'Design', minutes: 15,
      title: 'Prompts are a design material',
      blurb: 'The instructions behind a feature shape its voice as much as the screen does.',
      sections: [
        { h: 'Your words reach the model too', p: [
          'Behind most AI features is a prompt: written instructions the model follows. It decides tone, length, what to refuse and what to ask. If designers leave it to whoever writes the code, the product ends up with a voice nobody chose.'
        ] },
        { h: 'What a good prompt holds', list: [
          'Who it is for and what they are trying to do.',
          'The voice, with two or three words and one example of it done well.',
          'What to do when it does not know, or when the request is out of scope.',
          'The shape of the answer: length, structure, and what to put first.'
        ] },
        { h: 'Treat it like a spec you can test', p: [
          'Write the prompt, then try it on ten real requests, including awkward ones. Change one thing at a time and keep the versions. That is ordinary design iteration, just on words instead of pixels.'
        ] }
      ],
      watch: ['Describing the voice without an example.', 'Testing only the easy requests.', 'Changing several things at once, so you cannot tell what helped.'],
      apply: {
        task: 'Write and test the prompt for one feature.',
        steps: ['Write a prompt with the four parts above.', 'Run it on ten real requests, at least three of them awkward.', 'Note what went wrong, change one thing, and run them again.'],
        tool: { label: 'Prompt and Eval Sheet', url: '/prompt-and-eval-sheet' }
      }
    },
    worth: {
      tag: 'Product', minutes: 15,
      title: 'Find what is worth building',
      blurb: 'Start from the problem, then decide whether AI is the right tool for it.',
      sections: [
        { h: 'Problem first, model second', p: [
          'Teams often start with "where can we add AI?" Better teams start with "what is painful, frequent and costly for our users?" and only then ask whether AI is the best way to fix it. Sometimes a better default or a clearer form wins.'
        ] },
        { h: 'Where AI tends to earn its place', list: [
          'Work that is repetitive but varied, like sorting, summarising or drafting.',
          'Search through more material than a person can read.',
          'A first draft that a person reviews, where a wrong answer is cheap to catch.'
        ] },
        { h: 'Keep ideas tied to evidence', p: [
          'Keep each idea next to the evidence behind it: the interview quotes, the support tickets, the numbers. Link it to the delivery work once it is built. When anyone asks why something was chosen, the answer is one click away, whatever tool your team uses.'
        ] }
      ],
      watch: ['Choosing the technology before the problem.', 'Ideas with no evidence attached.', 'AI in places where a wrong answer is costly and hard to spot.'],
      apply: {
        task: 'Build a small opportunity tree for one outcome.',
        steps: ['Write one outcome your team is trying to move.', 'List three customer problems under it, each with a piece of evidence.', 'For each, note one AI and one non AI way to solve it.', 'Pick the one you would test first, and say why.'],
        tool: { label: 'Opportunity Solution Tree', url: '/opportunity-solution-tree' }
      }
    },

    /* ---------------------------------------------------------------- Design, Level 2 */
    dproto: {
      tag: 'Design', minutes: 20,
      title: 'Prototype in an afternoon',
      blurb: 'Go from idea to something people can click, with AI writing the code.',
      sections: [
        { h: 'Code is now a sketching tool', p: [
          'AI tools can turn a description and a rough sketch into a working page in minutes. That makes a clickable prototype as cheap as a static mockup used to be, and far more honest, because people react to something that actually moves.'
        ] },
        { h: 'A good prototype session', list: [
          'Describe the one job the screen does and who it is for.',
          'Give it your real content and brand colours, not placeholder text.',
          'Ask for one change at a time and check each one.',
          'Stop when it is good enough to learn from. It is not the product.'
        ] },
        { h: 'Test it the same day', p: [
          'Put it in front of three people before you polish it. Watch what they try first and where they hesitate. Three short sessions beat a week of refinement nobody has seen.'
        ] }
      ],
      watch: ['Polishing before anyone has tried it.', 'Treating prototype code as production code.', 'Putting real customer data into a prototype tool.'],
      apply: {
        task: 'Prototype one flow and test it with three people.',
        steps: ['Pick one flow you are designing now.', 'Build a clickable version with an AI tool in under two hours.', 'Watch three people use it and write down where they hesitated.'],
        tool: { label: 'AI User Flow and Human Oversight Map', url: '/ai-user-flow-and-human-oversight-map' }
      }
    },
    ddoor: {
      tag: 'Design', minutes: 15,
      title: 'Prove it before anyone builds it',
      blurb: 'When building is cheap, knowing what to build is the real work.',
      sections: [
        { h: 'Validation is the bottleneck', p: [
          'Agents can build a feature in days. The slow and expensive part is now deciding which feature deserves it. Designers who can test demand quickly become the people who steer what gets built.'
        ] },
        { h: 'The painted door', p: [
          'A painted door is a real entry point to a feature that does not exist yet: a button, a menu item or a page. When someone uses it, they see an honest note that it is coming and can ask to hear when it is ready. You count how many people look for it before anyone writes the backend.'
        ], list: [
          'Put it where the need would naturally arise, not on the home page.',
          'Decide in advance what number means "build it".',
          'Be honest on the other side of the door, and thank people for their interest.'
        ] },
        { h: 'Let the data decide what gets a backend', p: [
          'Keep a short list of ideas, each with its door and its number. The ones that clear the bar go to engineering with evidence attached. The rest go away quietly, and nobody spent a sprint on them.'
        ] }
      ],
      watch: ['Tricking people rather than telling them it is coming.', 'Moving the bar after the results come in.', 'Testing so many doors at once that the product feels broken.'],
      apply: {
        task: 'Design one painted door test.',
        steps: ['Pick an idea your team is debating.', 'Design the entry point and the honest note behind it.', 'Write down the number that would mean build it, and for how long you will run it.'],
        tool: { label: 'Prompt and Eval Sheet', url: '/prompt-and-eval-sheet' }
      }
    },
    dtrust: {
      tag: 'Design', minutes: 15,
      title: 'Design for trust and oversight',
      blurb: 'People adopt AI they can check, correct and overrule.',
      sections: [
        { h: 'Trust is earned in small moments', p: [
          'People trust an AI feature when they can see where an answer came from, fix it quickly, and know a person is reachable. Each of those is a design decision.'
        ] },
        { h: 'Patterns that build trust', list: [
          'Show the sources: link each claim to what it came from.',
          'Review before it acts: let people approve anything that sends, spends or deletes.',
          'Easy correction: edit in place, and let the system learn from the edit.',
          'A clear way out: reach a person, or turn the feature off.'
        ] },
        { h: 'Match the oversight to the stakes', p: [
          'A suggested subject line needs no review. A refund, a medical note or a message to a customer does. Decide the level of human review by how costly a mistake would be and how easy it is to spot.'
        ] }
      ],
      watch: ['The same review step for every action, so people learn to click through it.', 'Sources that are hard to find.', 'No way to switch the feature off.'],
      apply: {
        task: 'Set the oversight level for each action in one feature.',
        steps: ['List every action the feature can take.', 'Rate each one by the cost of a mistake and how easy it is to spot.', 'Decide where a person must approve, where they can undo, and where neither is needed.'],
        tool: { label: 'AI Guardrails Kit', url: '/ai-guardrails-kit' }
      }
    },
    devals: {
      tag: 'Product', minutes: 15,
      title: 'Evals for designers',
      blurb: 'Write down what good looks like, so quality can be measured.',
      sections: [
        { h: 'Taste, written down', p: [
          'An eval is a test for an AI feature: a set of real inputs and a way to judge the answers. Designers are good at knowing what good looks like. Evals turn that judgement into something the team can run every day.'
        ] },
        { h: 'A simple eval', list: [
          'Twenty real examples, including the hard and the embarrassing ones.',
          'Three to five things a good answer must do, each one yes or no.',
          'A score you can compare from one version of the prompt to the next.'
        ] },
        { h: 'Where designers add the most', p: [
          'Engineers can check whether an answer is valid. Designers can check whether it is clear, kind, on brand and useful. Both belong in the eval, or the team will only improve what the code can measure.'
        ] }
      ],
      watch: ['Criteria so vague two people score them differently.', 'Only easy examples.', 'Running it once and never again.'],
      apply: {
        task: 'Write a twenty example eval for one feature.',
        steps: ['Collect twenty real inputs, including five hard ones.', 'Write three to five yes or no checks for a good answer.', 'Score today\u2019s version, and keep the sheet for the next change.'],
        tool: { label: 'Prompt and Eval Sheet', url: '/prompt-and-eval-sheet' }
      }
    },

    /* ---------------------------------------------------------------- Design, Level 3 */
    repo: {
      tag: 'Leadership', minutes: 20,
      title: 'One shared workspace for the whole team',
      blurb: 'Product, design and engineering write down their intent in one place that agents can read.',
      sections: [
        { h: 'Every role just got a new job', p: [
          'When agents do much of the building, each role moves up a level. Product managers write requirements as checks that can pass or fail. Designers validate which flows deserve a backend. Engineers build the tests, docs and automation that let agents work safely. The job becomes directing the work and judging it.'
        ] },
        { h: 'One place for intent', list: [
          'Requirements written as checks an agent can run.',
          'Design principles and components, documented so an agent can follow them.',
          'The rules every change must pass before it ships.',
          'Everyone contributes to the same place, so constraints are agreed once.'
        ] },
        { h: 'Measure leverage, not activity', p: [
          'A useful question for a leader: how much of the team\u2019s work do agents do now, and is quality holding? If that share grows while defects stay flat, the shared workspace is working. If defects rise, the checks and docs need work, not the people.'
        ] }
      ],
      watch: ['Each discipline keeping its own private rules.', 'Counting agent output without counting defects.', 'Skipping human review of direction and taste.'],
      apply: {
        task: 'Start the shared workspace for one team.',
        steps: ['List the places your team\u2019s decisions live today.', 'Write one page that holds the principles, the checks and the commands for one product area.', 'Ask one person from each discipline to add one rule to it.'],
        tool: { label: 'Team Knowledge Workspace', url: '/workspace' }
      }
    },
    dsystem: {
      tag: 'Leadership', minutes: 15,
      title: 'Design systems agents can build with',
      blurb: 'If an agent can read your system, everything it builds stays on brand.',
      sections: [
        { h: 'Your system has a new user', p: [
          'Agents now write a lot of interface code. They follow whatever they can read. A design system that lives only in a design file is invisible to them, so they invent their own buttons and spacing.'
        ] },
        { h: 'What makes a system readable', list: [
          'Tokens for colour, type and spacing, with names that say what they are for.',
          'Components with plain written rules: when to use them and when not to.',
          'A few examples of screens done right.',
          'Accessibility rules written as checks: contrast, focus and labels.'
        ] },
        { h: 'Review the output, not the keystrokes', p: [
          'Your team\u2019s review moves from pixel pushing to judging what agents produce against the system. Keep a short list of the mistakes you see most, and fix the system so the agent stops making them.'
        ] }
      ],
      watch: ['Rules that exist only in someone\u2019s head.', 'Tokens named by colour instead of purpose.', 'Fixing the same agent mistake by hand every week.'],
      apply: {
        task: 'Make one component readable to an agent.',
        steps: ['Pick the component your team uses most.', 'Write its rules in plain words: when to use it, its states and its accessibility checks.', 'Ask an agent to build a screen with it, and note what it got wrong.'],
        tool: { label: 'Team Knowledge Workspace', url: '/workspace' }
      }
    },
    strategy: {
      tag: 'Leadership', minutes: 20,
      title: 'An AI product strategy on one page',
      blurb: 'Nine questions that turn AI enthusiasm into a plan you can fund and revisit.',
      sections: [
        { h: 'Start with the problem and the people', list: [
          'The aim: which problem are we solving, and which number should move?',
          'The people: who are our users, and what earns their trust?',
          'Our edge: what data, workflow or knowledge do we have that others do not?'
        ] },
        { h: 'Then decide how and where', list: [
          'Build, buy or partner: which parts do we make, which do we rent?',
          'The picture: what does the customer\u2019s day look like once this works?',
          'Bets: what are our quick wins, our bigger bets and our experiments?'
        ] },
        { h: 'Then how we will know, and stay safe', list: [
          'Impact: how will we measure gains that compound, not just this quarter\u2019s?',
          'Limits: which safety checks and boundaries protect users and trust?',
          'Revisit: when do we review this? Once a quarter is a good start, because the field changes fast.'
        ] }
      ],
      watch: ['Starting from the technology instead of the aim.', 'No answer for what makes you different.', 'Writing it once a year and never again.'],
      apply: {
        task: 'Answer the nine questions for your product.',
        steps: ['Write one or two sentences for each question.', 'Mark the two answers you are least sure of.', 'Book a date to revisit it within three months.'],
        tool: { label: 'Turning AI Doubt into AI Strategy', url: '/turning-ai-doubt-into-ai-strategy' }
      }
    },

    /* ---------------------------------------------------------------- Engineering, Level 1 */
    epair: {
      tag: 'Engineering', minutes: 20,
      title: 'Pair with an AI coding agent',
      blurb: 'Plan first, work in small steps, and review every change.',
      sections: [
        { h: 'Treat it like a fast new teammate', p: [
          'A coding agent can read your code, run commands and make changes across files. It is quick and tireless, and it has no memory of your team\u2019s history. You get the best results by treating it as a capable new teammate who needs clear direction.'
        ] },
        { h: 'A loop that works', list: [
          'Ask for a plan first, and correct it before any code is written.',
          'Give one small, well defined task at a time.',
          'Have it run the tests and the linter itself.',
          'Read the whole change before you accept it, as you would a pull request.'
        ] },
        { h: 'Where it shines', p: [
          'Fixing a well described bug, writing tests for existing code, moving to a new version of a library, explaining unfamiliar code. It struggles most with vague goals and with decisions that need context only your team has.'
        ] }
      ],
      watch: ['Accepting a large change without reading it.', 'Vague tasks like "make it better".', 'Pasting secrets or customer data into a prompt.'],
      apply: {
        task: 'Fix one real bug with an agent.',
        steps: ['Pick a small bug with a clear way to reproduce it.', 'Ask the agent for a plan, correct it, then let it make the fix and run the tests.', 'Review the change line by line and note one thing you would ask differently next time.'],
        tool: { label: 'Prompt and Eval Sheet', url: '/prompt-and-eval-sheet' }
      }
    },
    econtext: {
      tag: 'Engineering', minutes: 15,
      title: 'Write the file your agent reads first',
      blurb: 'A short instructions file saves every session from starting cold.',
      sections: [
        { h: 'Agents read the repository', p: [
          'Most coding agents look for an instructions file at the root of a repository, often named CLAUDE.md or AGENTS.md. Whatever is in it shapes every session: how to build, how to test, and what never to do.'
        ] },
        { h: 'What to put in it', list: [
          'The commands: install, build, test and lint, exactly as they are typed.',
          'The layout: where things live and which parts not to touch.',
          'The rules: coding conventions, and the mistakes that have bitten the team before.',
          'The limits: secrets, data handling, anything that needs a person to approve.'
        ] },
        { h: 'Keep it short and true', p: [
          'A page is better than ten. When an agent repeats a mistake, add one line to the file. When a line stops being true, delete it. Review the file like code.'
        ] }
      ],
      watch: ['A long file nobody keeps up to date.', 'Rules with no reason, which agents apply badly.', 'Forgetting the test command.'],
      apply: {
        task: 'Write the instructions file for one repository.',
        steps: ['Write the commands, the layout, the rules and the limits on one page.', 'Start a fresh agent session and ask it to make a small change.', 'Add a line for anything it got wrong.'],
        tool: { label: 'Team Knowledge Workspace', url: '/workspace' }
      }
    },
    eproduct: {
      tag: 'Product', minutes: 15,
      title: 'Product thinking for engineers',
      blurb: 'When building is fast, knowing why you are building matters more.',
      sections: [
        { h: 'Faster building raises the stakes', p: [
          'When a feature takes a day instead of a month, a team can build the wrong thing thirty times a month. Engineers who ask good product questions save more time than any tool.'
        ] },
        { h: 'Questions worth asking on every ticket', list: [
          'Whose problem is this, and how do we know it is real?',
          'What will we measure to know it worked?',
          'What is the smallest version that would tell us?',
          'What happens if it is wrong?'
        ] },
        { h: 'Keep the why next to the work', p: [
          'Link each ticket to the idea and evidence it came from. When you start coding, you have the context. When you finish, you can check the result against the reason it was built.'
        ] }
      ],
      watch: ['Building exactly what was asked without knowing why.', 'No measure of success.', 'Gold plating the first version.'],
      apply: {
        task: 'Rewrite one ticket with the why attached.',
        steps: ['Take a ticket you are about to start.', 'Add whose problem it is, the evidence, the measure of success and the smallest version.', 'Share it with the product manager and see what changes.'],
        tool: { label: 'Opportunity Solution Tree', url: '/opportunity-solution-tree' }
      }
    },

    /* ---------------------------------------------------------------- Engineering, Level 2 */
    eevals: {
      tag: 'Engineering', minutes: 20,
      title: 'Evals: testing software that is not deterministic',
      blurb: 'Unit tests check code. Evals check answers.',
      sections: [
        { h: 'Why ordinary tests are not enough', p: [
          'The same input to a model can give different outputs. You cannot assert an exact string. You can check properties: is it valid, does it cite a source, does it stay under a length, does it refuse what it should.'
        ] },
        { h: 'Three kinds of check', list: [
          'Code checks: format, length, required fields, forbidden words. Fast and cheap.',
          'Model graded checks: a second model scores the answer against a written rubric.',
          'Human review: a small sample scored by people, to keep the other two honest.'
        ] },
        { h: 'Run them like tests', p: [
          'Keep a set of real examples with the expected properties. Run it on every change to the prompt, the model or the retrieval, and track the score. A drop blocks the change, just like a failing test.'
        ] }
      ],
      watch: ['Judging a change by trying three examples by hand.', 'A grader nobody has checked against people.', 'Evals that never run in CI.'],
      apply: {
        task: 'Add an eval to one AI feature and run it in CI.',
        steps: ['Collect twenty real examples and the properties a good answer has.', 'Write code checks first, then one model graded check.', 'Run it on every pull request and record the score.'],
        tool: { label: 'Prompt and Eval Sheet', url: '/prompt-and-eval-sheet' }
      }
    },
    eagent: {
      tag: 'Engineering', minutes: 20,
      title: 'Build an agent: tools, loops and limits',
      blurb: 'An agent is a model in a loop with tools. Most of the work is the limits.',
      sections: [
        { h: 'What an agent is', p: [
          'An agent is a model that can call tools, see the results and decide what to do next, in a loop until the job is done. The model supplies judgement. You supply the tools, the loop and the limits.'
        ] },
        { h: 'Design the tools well', list: [
          'Few tools with clear names and plain descriptions.',
          'Inputs checked before anything runs.',
          'Results that are short and useful, not raw dumps.',
          'Read tools and write tools kept apart, so writes can need approval.'
        ] },
        { h: 'Set the limits', list: [
          'A cap on steps, time and cost for each run.',
          'Approval before anything that sends, spends or deletes.',
          'A log of every tool call, so a person can see what happened.',
          'A clear way to stop and hand over to a person.'
        ] }
      ],
      watch: ['Giving an agent every tool "just in case".', 'No cap on steps or cost.', 'Writes with no approval and no log.'],
      apply: {
        task: 'Specify one agent before you build it.',
        steps: ['Write its job in one sentence.', 'List its tools, marking which ones write.', 'Set its limits: steps, cost, approvals and when it hands over.'],
        tool: { label: 'AI PRD and Guardrail Builder', url: '/ai-prd-and-guardrail-builder' }
      }
    },
    eharness: {
      tag: 'Engineering', minutes: 20,
      title: 'Build the harness agents can trust',
      blurb: 'Tests, docs and CI become the way you direct a team of agents.',
      sections: [
        { h: 'From writing code to building the harness', p: [
          'When agents write much of the code, an engineer\u2019s leverage comes from what surrounds it: tests that catch mistakes, docs that carry intent, and CI rules that stop bad changes. That harness is what lets many agents work at once without breaking things.'
        ] },
        { h: 'What a good harness has', list: [
          'Fast tests, with clear failures an agent can read and fix.',
          'Realistic fakes for outside services, so tests run anywhere.',
          'CI rules for the things that must never happen.',
          'Logs and metrics, so you can see what agents changed and what it did.'
        ] },
        { h: 'A team of agents, from spec to ship', p: [
          'Some teams now split work across agents with one job each: one drafts the plan, one writes code, one reviews, one tests. People set the direction, approve the plan and judge the result. The harness is what holds the handoffs together.'
        ] }
      ],
      watch: ['Slow or flaky tests, which agents learn to work around.', 'Rules that live in reviewers\u2019 heads.', 'Measuring lines of code instead of outcomes.'],
      apply: {
        task: 'Strengthen the harness for one repository.',
        steps: ['Time your test run and fix the slowest part.', 'Turn one rule reviewers repeat into a CI check.', 'Give an agent a task and see whether the harness catches its mistakes.'],
        tool: { label: 'AI Guardrails Kit', url: '/ai-guardrails-kit' }
      }
    },
    eship: {
      tag: 'Engineering', minutes: 15,
      title: 'Ship safely, and size the launch',
      blurb: 'Guard the feature, then match the launch effort to its impact.',
      sections: [
        { h: 'Safety before the launch', list: [
          'Strip personal data before it reaches a model, unless it must.',
          'Rate limits and cost caps for every AI call.',
          'A fallback for when the model is slow or down.',
          'A flag to switch the feature off without a deploy.'
        ] },
        { h: 'Not every launch is the same size', p: [
          'Sort launches into four tiers. A new product or major feature gets full support across marketing, sales and support. A feature update gets focused promotion. A small fix gets a release note. An internal change gets no outside message at all.'
        ] },
        { h: 'Score it to pick the tier', p: [
          'Ask two questions: how much will this move revenue, retention or new customers, and how much does it change what customers do each day? The higher the scores, the higher the tier. Agree the tier early, so marketing and support are not surprised.'
        ] }
      ],
      watch: ['No kill switch.', 'Treating every launch as tier one, so none stand out.', 'Telling support on launch day.'],
      apply: {
        task: 'Prepare one upcoming release.',
        steps: ['Check it against the four safety points.', 'Score its business and customer impact, and pick a tier.', 'Agree the tier and what each team does with your product marketing partner.'],
        tool: { label: 'Vendor Security and BAA Readiness Checklist', url: '/vendor-security-and-baa-readiness-checklist' }
      }
    },

    /* ---------------------------------------------------------------- Engineering, Level 3 */
    elead: {
      tag: 'Leadership', minutes: 20,
      title: 'Lead a team that builds with agents',
      blurb: 'Set the standards, own the outcomes, and grow judgement, not just speed.',
      sections: [
        { h: 'What changes for a lead', p: [
          'Output per engineer can rise sharply. Review, direction and judgement become the limits. A lead\u2019s job moves toward clear standards, good harnesses, and making sure people still understand what ships.'
        ] },
        { h: 'Standards worth setting', list: [
          'A person owns every change that ships, whoever typed it.',
          'Every change passes the same tests and review, agent or not.',
          'Shared instructions files and skills, reviewed like code.',
          'A clear list of work that needs a person: security, data and architecture decisions.'
        ] },
        { h: 'Measure what matters', p: [
          'Track the share of work agents do alongside defects, incidents and time to recover. Keep growing your engineers\u2019 judgement with design reviews and postmortems, so speed never outruns understanding.'
        ] }
      ],
      watch: ['Nobody owning agent written code.', 'Celebrating volume while incidents rise.', 'Juniors who never learn to read code deeply.'],
      apply: {
        task: 'Write your team\u2019s standards for working with agents.',
        steps: ['Write five standards on one page, using the list above as a start.', 'Pick two numbers to watch each month.', 'Review the page with your team and agree it.'],
        tool: { label: 'Team Knowledge Workspace', url: '/workspace' }
      }
    },
    esystem: {
      tag: 'Leadership', minutes: 20,
      title: 'System design across product and engineering',
      blurb: 'The same question is judged differently for a PM and an engineer. Know both.',
      sections: [
        { h: 'Same question, different bar', p: [
          'Ask a product manager and an engineer to design a chat system and you should get different answers. The product manager starts with users, scale and tradeoffs. The engineer goes into message queues, storage and failure. Both are right for their role.'
        ] },
        { h: 'What each side is judged on', list: [
          'Product: clarifying questions, tying the design to strategy, and explaining tradeoffs like speed against cost.',
          'Engineering: breaking the system into parts, proving it scales with numbers, and handling failure and edge cases.',
          'Both: clear communication and knowing what you would build first.'
        ] },
        { h: 'Why builders need both', p: [
          'The strongest builders can move between the two: explain a design in product terms to a stakeholder, then in detail to a reviewer. Practise the side that is not your home.'
        ] }
      ],
      watch: ['Jumping to technology before the scope is clear.', 'Claiming scale without numbers.', 'Forgetting what happens when a part fails.'],
      apply: {
        task: 'Design one system twice, once for each audience.',
        steps: ['Pick a system you know, such as notifications or search.', 'Write a one page product version: users, scale and tradeoffs.', 'Write a one page engineering version: parts, numbers and failures. Ask a colleague which one was harder.'],
        tool: { label: 'Executive Product Interview Prep Kit', url: '/executive-product-interview-prep-kit' }
      }
    }
  };

  root.BuilderContent = { routes, steps };
})(typeof window !== 'undefined' ? window : globalThis);
