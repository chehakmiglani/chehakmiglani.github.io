// All site content lives here — edit this file to update the portfolio.
// Source: Resume, August 2026.

export const profile = {
  name: 'Chehak Miglani',
  short: 'CM',
  role: 'Software Engineer · Full-stack & ML',
  location: 'Delhi, India',
  timezone: 'Asia/Kolkata',
  nameKana: 'チェハク・ミグラニ',
  status: 'Open to roles in India & Japan',
  email: 'chehakmiglani.2004@gmail.com',
  github: 'https://github.com/chehakmiglani',
  linkedin: 'https://www.linkedin.com/in/chehak-miglani',
  scholar: 'https://scholar.google.com/citations?user=4_-t85sAAAAJ&hl=en',
  resume: '', // optional: put a PDF in /public and set e.g. '/resume.pdf' — a download button appears in the dock
}

// The hero types and cycles through these roles.
export const roles = ['Full-stack engineer', 'Backend developer (Java · Spring Boot)', 'AI / ML builder', 'Japanese-speaking engineer']

export const hero = {
  sub: 'I build products end to end, from idea to production, across Spring Boot, React and FastAPI. Comfortable working in English and Japanese.',
}

// The dedicated Japanese section.
export const japan = {
  title: ['Ready to work', 'in Japan.'],
  sub: '日本で働く準備ができています。',
  body: [
    'Japanese is a big part of who I am. I’m qualified at N3 level (NAT 3Q) and now studying at N2 level. I can read, write and hold conversations in Japanese, including in a work setting.',
    'I’m looking for software development and web engineering roles, and I’m flexible about working in Japan.',
  ],
  skills: ['Reading', 'Writing', 'Conversation', 'Work in Japanese'],
  current: 'Currently studying',
  certified: 'Certified',
  qualified: 'Qualified',
  timeline: [
    { date: '2020', title: 'CBSE Class X Japanese', note: 'Perfect score (100%) award' },
    { date: '2024.06', title: 'JLPT N4', note: 'Passed' },
    { date: '2024.06', title: 'NAT 4Q', note: 'Passed' },
    { date: '2025.06', title: 'NAT 3Q', note: 'Passed · equivalent to JLPT N3' },
  ],
}

export const companies = ['Infosys', 'Nagarro', 'TechDost', 'Manipal University']

// Counters on the home page. `value` animates up from 0.
export const stats = [
  { value: 3, suffix: '', label: 'internships shipped', note: 'Infosys · Nagarro · TechDost' },
  { value: 1000, suffix: '+', label: 'concurrent orders', note: 'Rotino load test' },
  { value: 100, suffix: '+', label: 'resumes / day', note: 'Oraculum in production' },
  { value: 8.91, suffix: '', label: 'CGPA', note: 'Dean’s List ×3', decimals: 2 },
]

export const marquee = [
  'Full-stack systems',
  'LLM applications',
  'Spring Boot',
  'React & Vue',
  'Machine learning',
  '日本語 · N3 → N2',
]

export const bio = {
  lines: [
    'I build full-stack products,',
    'and the ML pieces',
    'that make them smarter.',
  ],
  body: [
    'Computer Science graduate from Manipal University Jaipur (CGPA 8.91, Dean’s List). Three internships taught me the whole stack: enterprise Java and React at Infosys, responsive frontends at Nagarro, and backend systems at TechDost.',
    'I’ve published research on ensemble learning for air-quality prediction, and I read, write and speak Japanese.',
  ],
  terminal: [
    ['location', 'Delhi, India'],
    ['education', 'B.Tech CSE · MUJ · 8.91'],
    ['focus', 'full-stack · LLM apps · ML'],
    ['languages', 'English · 日本語 (N3, studying N2)'],
    ['status', 'open to work'],
  ],
}

export const stack = [
  'Java', 'TypeScript', 'Python', 'JavaScript', 'React', 'Vue 3',
  'Spring Boot', 'FastAPI', 'Node.js', 'Express', 'MySQL', 'MongoDB',
  'scikit-learn', 'XGBoost', 'Pandas', 'OpenAI API', 'JUnit', 'Playwright',
  'Tailwind CSS', 'PHP', 'C / C++', 'Git', 'Linux', 'CI/CD',
  'PyTorch', 'PySpark', 'Airflow', 'dbt', 'PostgreSQL', 'Docker', 'Power BI',
  'Kafka', 'Redis', 'Kubernetes',
]

export const projects = [
  {
    slug: 'oraculum',
    name: 'Oraculum',
    category: 'AI Career Platform',
    tags: ['Vue 3', 'TypeScript', 'FastAPI', 'OpenAI', 'JWT', 'Playwright'],
    hue: 262,
    image: '/work/oraculum.jpg',
    imageNote: 'Live site · oraculum-iota.vercel.app',
    summary:
      'AI career intelligence platform. It analyses resumes, generates career roadmaps and writes cover letters, all powered by LLMs.',
    meta: { role: 'Full-stack + AI integration', status: 'Live', type: 'AI platform', stack: ['Vue 3', 'FastAPI', 'OpenAI'] },
    live: 'https://oraculum-iota.vercel.app',
    code: 'https://github.com/chehakmiglani/oraculum',
    challenge: 'Job seekers rarely get specific feedback on how their resume reads to a recruiter or an ATS.',
    approach: 'LLM-powered FastAPI services that parse a resume, extract keywords, and generate tailored roadmaps and cover letters.',
    outcome: '100+ resumes processed daily with 90%+ keyword-extraction accuracy.',
    methodology:
      'The backend is a set of focused FastAPI services: PyPDF handles parsing, the OpenAI API handles analysis and generation, and JWT secures every route. The client is Vue 3 + TypeScript. A Vitest + Playwright suite runs in CI on every change, which cut testing time by 35% and deployment errors by 20%.',
    metrics: ['100+ resumes processed daily', '90%+ keyword-extraction accuracy', '35% less testing time', '20% fewer deployment errors'],
    flow: ['Resume parsing', 'LLM analysis', 'Roadmaps & cover letters', 'JWT auth', 'CI/CD & deploy'],
  },
  {
    slug: 'paymamori',
    name: 'PayMamori',
    category: 'Real-Time Backend',
    tags: ['Java', 'Spring Boot', 'Kafka', 'Redis', 'PostgreSQL', 'XGBoost', 'Kubernetes'],
    hue: 16,
    image: '/work/paymamori.jpg',
    summary:
      'Real-time fraud check that approves, reviews or blocks each payment, and loses or repeats none even when its servers are killed.',
    meta: { role: 'Backend + ML engineer', status: 'Demo online', type: 'Streaming system', stack: ['Spring Boot', 'Kafka', 'XGBoost'] },
    live: 'https://paymamori.onrender.com/', // its own site, in the private paymamori repository
    code: '', // private
  },
  {
    slug: 'omosa',
    name: 'Omosa',
    category: 'Applied AI · Japanese & English',
    tags: ['Python', 'FastAPI', 'PostgreSQL', 'pgvector', 'LLM', 'React', 'TypeScript', 'Docker'],
    hue: 222,
    image: '/work/omosa.jpg',
    imageNote: 'Recorded AI answers · made-up messages, runs in your browser',
    summary:
      'A tool for customer support teams. An AI reads every message and puts the most harmful problem first, even when the customer writes politely. Switch it on and off to see the difference, in Japanese or English.',
    meta: { role: 'Full-stack + applied AI', status: 'Demo live, full app built', type: 'Customer support tool', stack: ['FastAPI', 'pgvector', 'LLM'] },
    live: 'https://chehakmiglani.github.io/omosa/', // its own repo; the technical page is public/ticket-triage
    code: '',
    challenge: '“Whenever you have a moment” can mean 200 people cannot work. Read in order of arrival, a politely worded emergency waits behind routine questions.',
    approach: 'The app hides personal data, then an LLM rates the real impact and drafts a reply from help articles. Fixed rules decide what a person must check, and only a person can send.',
    outcome: 'On 30 new tickets, all 16 serious ones landed in the first 17 places, and all 10 critical ones were marked for a person, although the AI’s own urgency was exactly right for only 16 of the 30.',
    methodology:
      'Built with FastAPI, React and PostgreSQL, using pgvector to search help articles. The safety code assumes the model can be fooled: it checks for injected instructions, withholds risky drafts and records every approval. It was tested with a stand-in model that obeys every attacker, and it stopped 4 of 12 unseen attacks at first and 8 after fixes. Tickets and correct answers were written by an AI, and no real support team has used it yet.',
    metrics: ['16 serious tickets, all in the first 17 of 30', '10 of 10 critical tickets marked for a person', '50 of 50 known attacks blocked', '8 of 12 later attacks blocked, up from 4'],
    flow: ['Hide personal data', 'Check for attacks', 'Weigh the impact', 'Draft from articles', 'Person approves'],
  },
  {
    slug: 'india-market',
    name: 'India Market Surveillance',
    category: 'Data Engineering',
    tags: ['Python', 'PySpark', 'Airflow', 'dbt', 'PostgreSQL', 'Docker', 'Power BI', 'scikit-learn'],
    hue: 254,
    image: '/work/india-market.jpg',
    imageNote: 'The live site · replays made-up stocks and checks your own NSE files',
    summary:
      'Data pipeline that turns daily Indian stock and mutual fund files into a Power BI report, flags unusual trading and scores how rare each day is.',
    meta: { role: 'Data engineer', status: 'Working on real data', type: 'Data platform', stack: ['PySpark', 'dbt', 'Power BI'] },
    live: 'https://india-market.onrender.com/', // static tools in public/india-market; Render needs a manual deploy, GitHub Pages also serves them
    challenge: 'Raw exchange files change format, miss values and ignore stock splits, so a routine bonus issue can look like a 50% crash.',
    approach: 'A pipeline that keeps every raw file, cleans and loads it safely, adjusts prices for splits and bonuses, then scores each day against 7 surveillance rules.',
    outcome: '14,274 stock-days across 793 trading days, with every closing price and volume matching the exchange’s own files.',
    methodology:
      'PySpark cleans the daily NSE files and Postgres stores them. dbt builds and tests the reporting tables, Airflow defines the schedule, and everything runs in Docker. Each alert carries a score and a plain-English reason. An isolation forest trained on 9,558 of those days ranks how rare each day is. The rules caught more planted pumps (199 of 200, against 133), so they raise the alerts and the model helps order them. GitHub Actions runs the full pipeline on test data with planted events, such as a split and a pump, on every push.',
    metrics: ['14,274 stock-days loaded', '100% match with NSE prices and volumes', '7 rules, 756 scored alerts', '44 automated tests + 31 dbt data tests'],
    flow: ['Extract', 'Clean', 'Load & model', 'Detect anomalies', 'Report'],
  },
  {
    slug: 'log-detect',
    name: 'Log-detect',
    category: 'Security Engineering',
    tags: ['Java', 'Spring Boot', 'Kafka', 'PostgreSQL', 'Python', 'Grafana', 'Docker', 'Terraform'],
    hue: 165,
    image: '/work/log-detect.jpg',
    imageNote: 'The running system · the first visit can take a few minutes to load',
    summary:
      'Collects Linux logs, checks them against detection rules in real time and groups the alerts into incidents.',
    meta: { role: 'Backend & detection engineering', status: 'Live, tested in a lab', type: 'Security platform', stack: ['Spring Boot', 'Kafka', 'PostgreSQL'] },
    live: 'https://log-detect.onrender.com/', // the running system; its "How it works" button opens the static demo in public/log-detect
    code: '',
    challenge: 'A break-in leaves a few lines among hundreds of thousands, and a tool that raises too many false alarms soon gets ignored.',
    approach: 'A Python collector sends logs through Kafka to a Spring Boot detector that runs Sigma-style rules over time windows, then stores alerts as incidents for a Grafana dashboard.',
    outcome: 'Caught 15 of 19 attacks the rules were not tuned on, with no false alarms in 18 normal activities or in 28 days of public logs from a real SSH server.',
    methodology:
      'Real attacks run against a deliberately weak machine in an isolated lab: password guessing, sudo abuse, hidden accounts, cron jobs and cleared logs. The rules were frozen before the unseen test, and the misses are documented. Killing the detector or stopping the database in the middle of an attack still gave exactly one alert, and a host that goes silent raises an alert too. Results come from one computer, not from a company network.',
    metrics: ['29 of 29 known attacks caught', '15 of 19 unseen attacks caught', '43,788 events per second in a burst', '123 automated tests'],
    flow: ['Collect logs', 'Stream with Kafka', 'Match rules', 'Group incidents', 'Dashboard'],
  },
  {
    slug: 'tfguard',
    name: 'tfguard',
    category: 'Cloud Security',
    tags: ['Python', 'Terraform', 'Azure', 'GitHub Actions', 'Pyodide'],
    hue: 235,
    image: '/work/tfguard.jpg',
    imageNote: 'Live demo · the real checks run in your browser',
    summary:
      'Security check for Azure changes. It shows how separate mistakes join into one attack, blocks the change before deployment and tests its own fixes.',
    meta: { role: 'Security tooling engineer', status: 'Live demo, public code', type: 'Developer tool', stack: ['Python', 'Terraform', 'GitHub Actions'] },
    live: 'https://chehakmiglani.github.io/tfguard/', // its own repo and page (gh-pages branch)
    code: 'https://github.com/chehakmiglani/tfguard',
    challenge: 'An open login, a password in the code and an over-powered machine look like three separate warnings. Together they can hand an attacker the whole Azure subscription.',
    approach: 'tfguard reads the Terraform plan in each pull request, works out which mistakes connect and scores the whole route. It then fixes a copy of the code, plans it again and scans it a second time.',
    outcome: 'Tested on 154 of Microsoft’s public Azure examples: it could scan 129 without a cloud login and would have blocked 18. All 38 of its fixes passed the second scan.',
    methodology:
      'Written in Python with no runtime dependencies. A small local identity service lets Terraform plan without an Azure account, so no cloud password is stored in GitHub. The first run on Microsoft’s code could scan only 36 folders and raised 3 false alarms; both problems are fixed and tested. Those examples are for teaching and are often open on purpose. It covers five kinds of mistake, only on Azure, and the risk scores are my own judgement.',
    metrics: ['129 of 154 Microsoft examples scanned', '38 of 38 fixes passed a second scan', '20–38 s per pull request check', '103 automated tests'],
    flow: ['Read the plan', 'Find mistakes', 'Connect the attack path', 'Fix and scan again', 'Pass or block'],
  },
  {
    slug: 'finnum',
    name: 'FinNum',
    category: 'LLM Research',
    tags: ['Python', 'PyTorch', 'Transformers', 'LoRA', 'Pandas', 'Benchmarking'],
    hue: 215,
    image: '/work/finnum.jpg',
    imageNote: 'Measured results from the paper draft',
    summary:
      'Benchmark and three studies on how the way a number is written changes what language models get right, using real NSE prices.',
    meta: { role: 'Independent researcher', status: 'Paper in draft', type: 'Research', stack: ['PyTorch', 'Transformers', 'LoRA'] },
    live: 'https://chehakmiglani.github.io/finnum/', // static page in public/finnum; source: that repo's webdemo/
    code: 'https://github.com/chehakmiglani/finnum',
    challenge: 'The same value can reach a model as 12345678, 1,23,45,678 or 1.23 crore, and it is unclear how much that choice costs in accuracy and tokens.',
    approach: 'A paired benchmark that asks each question in 5 number styles and 3 table formats, plus small models trained from scratch and number encodings added to an existing model.',
    outcome: 'Indian digit grouping was the least accurate style for existing models, but the best at rupee-to-crore conversion for models trained on it: 99.4%, against 26.7% for GPT-4-style grouping.',
    methodology:
      'Study 1 tests 4 open models without training. Study 2 trains 12 small GPTs that differ only in how digits are grouped. Study 3 adds published number encodings to Qwen2.5-0.5B with LoRA; replacing digits with a single token cut accuracy from 62% to 30–32%, averaged over three training runs, and longer training did not fix it. My own encoding did not beat the existing ones, and the paper says so. The models are small and the data covers 15 stocks.',
    metrics: ['14,400 zero-shot predictions', '12 models trained from scratch', '6 encoding methods compared', '133 automated tests'],
    flow: ['Build benchmark', 'Test open models', 'Train from scratch', 'Compare encodings', 'Test significance'],
  },
  {
    slug: 'rotino',
    name: 'Rotino',
    category: 'Food Delivery',
    tags: ['React', 'Tailwind', 'Node.js', 'Express', 'MongoDB', 'Razorpay'],
    hue: 28,
    image: '/work/rotino.jpg',
    imageNote: 'Interface illustration',
    summary:
      'Full-stack food ordering platform with role-based access and integrated payments.',
    meta: { role: 'Full-stack developer', status: 'Live', type: 'Web platform', stack: ['React', 'Node.js', 'MongoDB'] },
    live: 'https://rotino-frontend.onrender.com',
    code: 'https://github.com/chehakmiglani/Rotinodelivery',
    challenge: 'Ordering systems must stay correct under bursts of traffic, so every order and every payment has to land exactly once.',
    approach: 'A MERN stack with role-based JWT auth for customers and admins, and Razorpay for payments.',
    outcome: 'Stress-tested at 1,000+ concurrent orders with a 95% payment success rate.',
    methodology:
      'A React + Tailwind frontend talks to an Express/Node API backed by MongoDB. Roles separate the customer and admin flows, and payments run through the Razorpay sandbox API. Before deploying on Render, the system was load-tested with bursts of concurrent orders.',
    metrics: ['1,000+ concurrent orders', '95% payment success rate', 'Role-based access control', 'Deployed on Render'],
    flow: ['Data modelling', 'Auth & roles', 'Ordering flow', 'Payments', 'Load testing & deploy'],
  },
  {
    slug: 'brahma-dms',
    name: 'Brahma DMS',
    category: 'Disaster Response',
    tags: ['PHP', 'MySQL', 'Leaflet.js', 'JavaScript', 'Robotics sim'],
    hue: 188,
    image: '/work/brahma.jpg',
    imageNote: 'Interface illustration',
    summary:
      'Real-time disaster response platform that coordinates simulated drones and quadbots on a live map.',
    meta: { role: 'Full-stack developer', status: 'SAP Hackfest finalist', type: 'Hackathon build', stack: ['PHP', 'MySQL', 'Leaflet.js'] },
    live: '',
    code: '',
    challenge: 'During a disaster, incident reports arrive faster than responders can coordinate them, and location context gets lost.',
    approach: 'A geospatial dashboard that plots incoming reports on a live map and dispatches simulated drones and quadbots to them.',
    outcome: '40% lower incident latency, with 200+ simultaneous reports handled.',
    methodology:
      'A PHP/MySQL backend stores incidents. A JavaScript + Leaflet.js frontend renders them in real time, and a robotics simulation layer handles drone and quadbot dispatch. It was built under hackathon time limits and presented as an SAP Hackfest finalist.',
    metrics: ['200+ simultaneous reports', '40% lower incident latency', 'Real-time geospatial view', 'Drone + quadbot simulation'],
    flow: ['Incident intake', 'Geospatial mapping', 'Robot simulation', 'Dispatch & coordination', 'Live demo'],
  },
]

export const experience = [
  {
    company: 'Infosys',
    role: 'Trainee Intern (Java)',
    period: 'Jan — May 2026',
    text: 'Full-stack enterprise project: backend services in Java, Spring Boot and Spring Security on MySQL, with React + TypeScript frontends. Tested with JUnit and Mockito; code quality tracked in SonarQube.',
  },
  {
    company: 'Nagarro',
    role: 'Web Development Intern',
    period: 'May — Jul 2025',
    text: 'Built responsive frontend modules, improving mobile usability by 25% and cutting UI bugs by 10%.',
  },
  {
    company: 'TechDost',
    role: 'Backend Intern',
    period: 'Jun — Dec 2024',
    text: 'Built a Laravel school-management portal for 500+ users. Automated PHP/MySQL workflows (60% less manual effort) and tuned queries for 40% lower API latency.',
  },
  {
    company: 'Manipal University Jaipur',
    role: 'B.Tech, Computer Science',
    period: '2022 — 2026',
    text: 'CGPA 8.91. Dean’s List in semesters 1, 2 and 4 (GPA above 9.0).',
  },
]

export const research = {
  title: 'Hybrid Meta-Ensemble Learning for PM10 Concentration Prediction',
  date: 'Apr 2025',
  summary: 'A hybrid meta-ensemble model for predicting PM10 air-quality concentration. Several base learners are combined by a meta-learner, which produced more accurate forecasts than any single baseline model.',
  results: [
    { value: 12, label: 'lower MAE', note: 'vs. baseline models' },
    { value: 15, label: 'lower RMSE', note: 'vs. baseline models' },
  ],
  pipeline: [
    ['Data', 'Pandas · NumPy'],
    ['Base learners', 'scikit-learn · XGBoost'],
    ['Meta-learner', 'stacked ensemble'],
    ['Forecast', 'PM10 concentration'],
  ],
  tools: ['Python', 'scikit-learn', 'XGBoost', 'Pandas', 'NumPy'],
}

// Awards section. `kind` groups the cards.
export const awards = [
  { kind: 'Hackathon', title: 'Code with Cisco 2025', rank: '1st Runner-up', detail: 'Smart home automation project.' },
  { kind: 'Hackathon', title: 'SAP PSGitech Hackfest', rank: 'Runner-up', detail: 'Brahma DMS: disaster management with drones and quadbots.' },
  { kind: 'Academic', title: 'Dean’s List', rank: '3 semesters', detail: 'Semesters 1, 2 and 4, with a GPA above 9.0.' },
  { kind: 'Language', title: 'CBSE Class X Japanese', rank: '100%', detail: 'Award for a perfect score in the board exam.' },
]

export const certifications = [
  'OOP in Java — Oracle', 'DSA & Algorithms — NPTEL', 'Software Testing — NPTEL', 'Python — NPTEL',
  'CS50 — edX', 'CCNAv7 Enterprise', 'Red Hat System Admin II', 'Database SQL',
]
