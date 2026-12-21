/* All site content lives here. Edit this file to change texts, links, numbers. */
window.SITE = {
  name: "Sarra Bahlous",
  // Empty values hide the button on the Contact page.
  contact: {
    email: "sarra.bahlous@ensi-uma.tn",
    github: "https://github.com/sarra1011",
    linkedin: "https://www.linkedin.com/in/sarra-bahlous-a53b87346",
    kaggle: "https://www.kaggle.com/sarra1011"
  }
};

/* look = how the planet is rendered (planets.js).
   type: 0 ocean/continents, 1 gas giant, 2 ice, 3 lava/cracks, 4 rock/desert, 5 ghost, 6 sun */
window.PROJECTS = [
  {
    slug: "firmware", n: 1, name: "Firmware CI/CD Optimizer", code: "ST-PIPELINE", arch: "firmware",
    kind: "Internship · STMicroelectronics", status: "Completed", period: "Jul – Sep 2026",
    tagline: "A pipeline that waits in a single line is wasting the night.",
    summary: "AI and DevOps internship in the Embedded Software team at STMicroelectronics. I built a pipeline optimizer that turns Jenkins pipelines into a dependency graph, checks every proposed change on that graph before accepting it, and re-plans the build. Part of a multi-agent system for the firmware CI/CD, including an agent that checks the move from Jenkins to GitHub Actions.",
    did: [
      "Cut firmware build time by 1 h 10 min through parallelization, artifact reuse and caching, guided by profiling",
      "Parsed Jenkins pipelines (Groovy AST) into a dependency graph and validated each optimization on it: topological order, cycle and race-condition detection",
      "Statically analyzed 38 production pipelines to rank steps by complexity and optimization priority",
      "Designed a multi-agent system (LangGraph, CrewAI, RAG) for quality checks, validation and monitoring, including a QA agent for the Jenkins to GitHub Actions migration"
    ],
    tech: ["Python", "Jenkins", "Groovy AST", "Dependency graphs (DAG)", "LangGraph", "CrewAI", "RAG", "GitHub Actions", "Gerrit"],
    stats: [["1 h 10 min", "build time cut"], ["38", "pipelines analyzed"], ["DAG", "every change validated"]],
    links: [],
    demo: { title: "Re-plan a night build", note: "Interactive simulation on an illustrative pipeline (the real pipelines are private). It runs the same idea: build the graph, validate, re-schedule." },
    look: { type: 4, c1: "#8e96ab", c2: "#4a5470", c3: "#000000", atm: "#7fb2ff", tilt: 0.3, spin: 0.12, seed: 4.4, dune: 0.0, crat: 2.2,
            ring: true, rc1: "#cdd6ea", rc2: "#7d8aa8" }
  },
  {
    slug: "kepler", n: 2, name: "Kepler Exoplanet Hunter", code: "KEPLER-3D",
    kind: "Personal · NASA data", status: "In progress", period: "Oct 2026",
    tagline: "A star dims by a hair. Somewhere, a world just crossed in front of it.",
    summary: "A three-day project on real NASA Kepler data: finding exoplanets from the tiny, periodic dips they carve into a star's brightness. Models are trained on Kaggle's free GPUs.",
    did: [
      "Chose real NASA Kepler data over a toy dataset, with a hard three-day scope so it actually gets finished",
      "Framing detection around periodic brightness dips (transits) in star light curves",
      "Training and experiments on Kaggle notebooks"
    ],
    tech: ["Python", "NASA Kepler data", "Kaggle notebooks"],
    stats: [["3 days", "planned scope"], ["Real", "NASA Kepler data"]],
    links: [],
    demo: { title: "Transit hunter", note: "Interactive simulation: a classic box-fitting search running live in your browser on a synthetic light curve. It is not my trained model, it shows the signal my model has to find." },
    look: { type: 0, c1: "#1e5a92", c2: "#5a8140", c3: "#061a33", atm: "#6fb4f2", tilt: 0.41, spin: 0.2, cloud: 0.27, seed: 1.3, sea: 0.5,
            moons: [{ r: 1.6, s: 0.2, speed: 0.55, phase: 1.0, c1: "#d4d6de", c2: "#7e8290" }] }
  },
  {
    slug: "voice", n: 3, name: "Derja Voice Agent", code: "LISAN",
    kind: "Personal · Speech AI", status: "In progress", period: "Sep 2026 –",
    tagline: "A phone line, two languages, and a dialect no off-the-shelf model was trained for.",
    summary: "A real-time voice agent for a water and electricity utility. Callers speak Tunisian Arabic (derja) mixed with French to report a leak or an outage, check a bill, or book a technician.",
    did: [
      "Designed the layered architecture: transport, speech-to-text, turn-taking, LLM, text-to-speech, telemetry",
      "Recorded 21 sentences in my own voice and benchmarked four speech-to-text systems on Kaggle T4 GPUs",
      "Found a derja fine-tuned Whisper large-v2 as the best baseline and chose to improve a model on derja rather than just stack an LLM on a generic transcriber"
    ],
    tech: ["Pipecat", "Deepgram", "ElevenLabs", "Whisper", "LLM", "Kaggle", "Python"],
    stats: [["63%", "best word error rate (clean)"], ["4", "STT systems compared"], ["21", "self-recorded sentences"]],
    links: [],
    demo: { title: "Call the agent", note: "Interactive walkthrough: the call flow is scripted to show each stage of the pipeline. The word-error-rate chart uses my real benchmark numbers (one speaker, 21 sentences)." },
    look: { type: 1, c1: "#5d4e86", c2: "#a67a9c", c3: "#e6d3df", atm: "#b9a2e0", tilt: 0.12, spin: 0.34, seed: 2.2, storm: 0.35 }
  },
  {
    slug: "hydrowatch", n: 4, name: "HydroWatch / AquaSense", code: "PCD-01",
    kind: "Capstone project (PCD)", status: "Capstone", period: "Team of three · Scrum",
    tagline: "A water meter, a camera, and a number that can't lie.",
    summary: "Smart water-meter reading and anomaly detection. An ESP32-CAM photographs the meter, YOLOv8 reads the digits, and an XGBoost model flags anomalies. The six anomaly categories are calibrated to SONEDE 2023, WHO and INRGREF standards.",
    did: [
      "Owned the data side: datasets, labelling and the Kaggle training notebooks",
      "Wrote full report chapters in LaTeX with TikZ diagrams and UML use-case and sequence diagrams",
      "Worked in a team of three under Scrum"
    ],
    tech: ["ESP32-CAM", "YOLOv8", "XGBoost", "FastAPI", "JWT", "React", "LaTeX", "Kaggle"],
    stats: [["99.82%", "segmentation (YOLOv8n-seg)"], ["88.12%", "digit reading (YOLOv8n-det)"], ["90.38%", "anomaly detection (XGBoost)"]],
    links: [],
    demo: { title: "Read the meter, catch the anomaly", note: "Interactive simulation with illustrative rules. The real system uses an XGBoost model over six anomaly categories." },
    look: { type: 0, c1: "#165f9c", c2: "#3f7a63", c3: "#04152e", atm: "#5fa8f0", tilt: 0.34, spin: 0.18, cloud: 0.24, seed: 7.7, sea: 0.62,
            ring: true, rc1: "#cfe3f2", rc2: "#8fb4d0" }
  },
  {
    slug: "twin", n: 5, name: "Smart Agriculture Digital Twin", code: "AGRI-TWIN",
    kind: "Research · CRISTAL lab, ENSI", status: "Completed", period: "Jun – Sep 2026",
    tagline: "Learn together. Share nothing.",
    summary: "A digital twin platform for smart farming at the CRISTAL lab (ENSI). Fog nodes learn crop-criticality models together through federated learning, so raw farm data never leaves the farm.",
    did: [],
    tech: ["Python", "scikit-learn", "Federated Learning", "FedAvg", "Flower", "LightGBM", "Kafka", "Digital twin"],
    stats: [["78.3%", "centralised"], ["75.1%", "FedAvg, 5 clients"], ["66.8%", "local models only"]],
    links: [],
    demo: { title: "Federated learning, live", note: "Real federated averaging running in your browser on synthetic data with five clients. The headline numbers above are from my own pipeline on the crop-based dataset." },
    look: { type: 0, c1: "#237a86", c2: "#4a8a38", c3: "#08303a", atm: "#8fdcc0", tilt: 0.3, spin: 0.15, cloud: 0.2, seed: 3.3, sea: 0.4,
            moons: [{ r: 1.62, s: 0.17, speed: 0.8, phase: 3.2, c1: "#cfd2d8", c2: "#868a96" }] }
  },
  {
    slug: "soc", n: 6, name: "AI-Based SOC Anomaly Detection", code: "WATCHTOWER",
    kind: "Personal · Cybersecurity", status: "Completed", period: "Nov 2026",
    tagline: "Attackers hide in the noise. So I taught the noise to talk.",
    summary: "A simulated Security Operations Center: it ingests system logs, engineers features, applies detection rules and machine-learning anomaly detection, raises alerts and visualises simulated attacks.",
    did: [
      "Designed the pipeline end to end: ingestion, preprocessing and feature engineering, detection rules, ML anomaly detection, alerting, attack simulation, visualisation",
      "Targeted a real SIEM stack with Wazuh in Docker and Linux logs",
      "Wrote a polished README with reference papers and a visual identity"
    ],
    tech: ["Python", "pandas", "scikit-learn", "Wazuh", "Docker", "Linux logs", "Grafana / Kibana"],
    stats: [["Done", "status"], ["7", "pipeline stages"], ["ML + rules", "detection"]],
    links: [["Source on GitHub", "https://github.com/sarra1011/ai-soc-anomaly-detection"]],
    demo: { title: "Watch the logs, catch the attacker", note: "Interactive simulation: synthetic log events and a rolling z-score detector, the simplest cousin of the models in the project." },
    look: { type: 3, c1: "#19c6e8", c2: "#a8f4ff", c3: "#0a1a2a", atm: "#2fa8e8", tilt: 0.1, spin: 0.14, seed: 8.2 }
  },
  {
    slug: "quantum", n: 7, name: "Quantum Computing Basics", code: "QUBIT",
    kind: "Personal · Learning", status: "In progress", period: "Oct 2026 –",
    tagline: "Two coins, one fate: look at one and the other already knows.",
    summary: "My learning repository for quantum computing with Python and Qiskit: notebooks, a small simulator, noise experiments and written theory notes.",
    did: [
      "Finished notebooks 01 to 04: qubits, Bell states, Grover's algorithm, Bernstein–Vazirani and Simon",
      "Structured the repo with notebooks, source, experiments and docs, versioned with git",
      "Next up: quantum Fourier transform, phase estimation, then Shor"
    ],
    tech: ["Python", "Qiskit", "Jupyter", "Git"],
    stats: [["4", "notebooks done"], ["Next", "QFT, QPE, Shor"], ["Qiskit", "framework"]],
    links: [],
    demo: { title: "A two-qubit quantum computer", note: "A real state-vector simulator running in your browser. Try the Bell state, or Grover's search on two qubits." },
    look: { type: 1, c1: "#27468a", c2: "#4a86c8", c3: "#b4d8f0", atm: "#7fb8f0", tilt: 0.5, spin: 0.26, seed: 0.9, storm: 0.0,
            ring: true, rc1: "#c9d9e6", rc2: "#8fa6bd" }
  },
  {
    slug: "retina", n: 8, name: "Diabetic Retinopathy Generalization", code: "CLIP-DRDG",
    kind: "Internship · LARODECK Lab", status: "Completed", period: "Summer 2025",
    tagline: "Same disease, four hospitals, four different cameras. Teach the model to see past the camera.",
    summary: "AI internship at LARODECK Lab (team of three). I extended CLIP-DRDG, a vision-language domain-generalization framework, to grade diabetic retinopathy across four clinical datasets: APTOS, EyePACS, Messidor and Messidor-2.",
    did: [
      "Extended the CoOpLVT-based CLIP-DRDG framework to four clinical domains",
      "Improved robustness to severe class imbalance with focal loss, class-balanced weighting and label smoothing",
      "Added fundus-image-specific augmentations and ran multi-trial hyperparameter sweeps"
    ],
    tech: ["PyTorch", "CLIP", "Domain generalization", "Medical imaging", "Python"],
    stats: [["4", "clinical domains"], ["3", "imbalance techniques"], ["2025", "summer internship"]],
    links: [],
    demo: { title: "Fighting class imbalance", note: "Interactive illustration of the three loss-side techniques, using an illustrative APTOS-like class skew. The maths is exact, the numbers are not my experiment results." },
    look: { type: 1, c1: "#b98a58", c2: "#6e4630", c3: "#ecdcc0", atm: "#e8c690", tilt: 0.2, spin: 0.2, seed: 11.3, storm: 1.0 }
  }
];

/* Smaller missions, shown in their own "Side orbits" section instead of as planets */
window.SIDE = [
  {
    side: true, slug: "lorawan", name: "LoRaWAN Hardening Lab", code: "ISVS-4.6.2",
    kind: "IoT Security · LoRaWAN", status: "Published", period: "Nov 2026",
    tagline: "A network is only as strong as the server nobody checks.",
    summary: "An interactive simulator for OWASP ISVS requirement 4.6.2: hardening the network, join and application servers of a LoRaWAN deployment. Delivered as a live web page instead of a written report.",
    did: [
      "Chose OWASP ISVS 4.6.2 from the IoT Security Verification Standard",
      "Built the hardening simulator as an interactive HTML page",
      "Deployed it with GitHub Actions and GitHub Pages"
    ],
    tech: ["OWASP ISVS", "LoRaWAN", "HTML / JavaScript", "GitHub Actions", "GitHub Pages"],
    stats: [["4.6.2", "ISVS requirement"], ["3", "servers hardened"], ["Live", "on GitHub Pages"]],
    links: [["Lab on GitHub", "https://github.com/sarra1011/lorawan-hardening-lab"]],
    demo: { title: "Harden it, then attack it", note: "A small illustrative version of the idea: toggle generic best-practice controls and see which attacks still get through. The full lab is in the repository." },
    look: { type: 4, c1: "#c07a48", c2: "#7d4630", c3: "#000000", atm: "#e8a070", tilt: 0.45, spin: 0.15, seed: 6.1, dune: 1.0, crat: 2.6,
            ring: true, rc1: "#d9c2a0", rc2: "#9a7a58" }
  },
  {
    side: true, slug: "robot", name: "Pololu 3pi+ Robotics Labs", code: "CPS-LABS",
    kind: "Embedded · Robotics in C", status: "Ongoing", period: "2026–2027",
    tagline: "Teaching a small robot where it is, using nothing but wheel ticks and a gyroscope.",
    summary: "A series of labs on the Pololu 3pi+ 2040 robot, programmed in C with the Pico SDK: displays and sound, inertial sensing, then encoders and odometry to drive a square.",
    did: [
      "Lab 1: blink, serial print, OLED display, RGB LEDs and buzzer",
      "Lab 2: reading the LSM6DSO accelerometer and gyroscope, tilt display, turn sensing and gyro calibration",
      "Lab 3: quadrature encoders on the RP2040's PIO, driving a square path"
    ],
    tech: ["C", "Pico SDK", "CMake", "picotool", "PIO", "Git", "Ubuntu"],
    stats: [["3", "labs so far"], ["C", "bare-metal"], ["IMU + encoders", "sensing"]],
    links: [],
    demo: { title: "Drive a square", note: "Interactive simulation of dead-reckoning with a differential-drive robot: tweak wheel mismatch and turn error, then add gyro correction." },
    look: { type: 4, c1: "#9a9892", c2: "#55535a", c3: "#000000", atm: "#8fa0c8", tilt: 0.06, spin: 0.1, seed: 9.4, crat: 3.0 }
  },
  {
    side: true, slug: "nodered", name: "Industrial IoT with Node-RED", code: "IIOT-SIM",
    kind: "Industrial IoT · Simulation", status: "Building", period: "Dec 2026",
    tagline: "A simulated factory floor, wired together in flows.",
    tech: ["Node-RED", "Industrial IoT"]
  }
];


window.NEXT_PLANET = {
  name: "Uncharted", code: "UNCHARTED",
  tagline: "Signal detected. Coordinates loading.",
  look: { type: 5, c1: "#5fd0ff", c2: "#23446d", c3: "#0a1530", atm: "#4aa8ff", tilt: 0.3, spin: 0.2, seed: 1.1 }
};

window.QUOTES = [
  { text: "We are a way for the cosmos to know itself.", by: "Carl Sagan" },
  { text: "Every dataset is a night sky. Most people see dots. I look for the ones that move.", by: "" },
  { text: "Not every signal is loud. The ones that matter rarely are.", by: "" }
];

window.JOURNEY = [
  { when: "2022 – 2024", title: "Prépa MP, IPEIK", text: "Two years of mathematics and physics: the foundation under everything that came after.", glyph: "∑" },
  { when: "2024", title: "Entering ENSI", text: "Engineering degree in Computer Science at the École Nationale des Sciences de l'Informatique, IoT specialization, promotion 2024–2027.", glyph: "◈" },
  { when: "Summer 2025", title: "AI intern, LARODECK Lab", text: "Medical imaging with vision-language models: diabetic retinopathy grading across four clinical domains.", glyph: "◉", slug: "retina" },
  { when: "Year 2–3", title: "HydroWatch / AquaSense", text: "The PCD capstone: a camera reads the water meter, YOLOv8 reads the digits, XGBoost watches for anomalies.", glyph: "◍", slug: "hydrowatch" },
  { when: "Jul – Sep 2026", title: "Intern at STMicroelectronics", text: "AI agents for firmware CI/CD: a pipeline optimizer that cut a build by 1 h 10 min.", glyph: "⬢", slug: "firmware" },
  { when: "Jun 2026", title: "CRISTAL lab research", text: "Joined the Smart Agriculture Digital Twin team: federated learning, fog computing, Zero Trust.", glyph: "✦", slug: "twin" },
  { when: "Aug – Sep 2026", title: "Learning to listen", text: "A real-time voice agent that understands Tunisian Arabic mixed with French: teaching machines to hear how we really talk.", glyph: "≋", slug: "voice" },
  { when: "Oct 2026", title: "Kepler and the quantum", text: "Hunting exoplanets in NASA data while learning Qiskit from first principles.", glyph: "✧", slug: "kepler" },
  { when: "Nov 2026", title: "Security season", text: "A finished AI-based SOC: anomaly detection on real Linux logs, with a dashboard and live alerts.", glyph: "⬡", slug: "soc" },
  { when: "Now", title: "Final year", text: "Looking for an internship, the next planet to land on.", glyph: "➤" }
];

window.COURSEWORK = [
  "Cloud virtualization benchmarks (VirtualBox vs VMware)", "OpenMP and pthreads parallel programming", "Matrix multiplication performance study",
  "RPC and gRPC distributed systems", "Cassandra and MongoDB distributed storage", "Blockchain: hashing, Merkle trees, Hyperledger Fabric",
  "Real-time scheduling: cyclic executive in C", "Soft computing: fuzzy logic, neural networks, genetic algorithms", "Cellular networks and GSM"
];

/* ---- Résumé page (cv.html) ---- */
window.CV = {
  headline: "Final-year computer engineering student (ENSI) · Machine Learning · IoT Security · DevOps",
  looking: "Looking for an internship",
  profile: "Final-year computer engineering student at ENSI (IoT specialization), with a strong mathematical background from two years of Mathematics–Physics preparatory classes. I work at the crossroads of machine learning, IoT security and DevOps automation, with particular attention to rigorous evaluation (cross-domain generalization, baselines, data-leakage audits) and to deploying models in real systems.",
  languages: [["Arabic", "native"], ["French", "fluent"], ["English", "fluent"], ["German", "basic"]],
  education: [
    { what: "Engineering degree in Computer Science, IoT specialization", where: "National School of Computer Science (ENSI), University of Manouba", when: "2024 – 2027",
      text: "Relevant courses: machine learning, probability and statistics, stochastic processes, image processing, IoT security, distributed systems (RPC, gRPC), cloud computing and virtualization, cellular networks, real-time systems, parallel programming, soft computing." },
    { what: "Mathematics–Physics (MP) preparatory classes", where: "Preparatory Institute for Engineering Studies of Kairouan (IPEIK)", when: "2022 – 2024", text: "Admitted to ENSI by national competitive exam." }
  ],
  experience: [
    { what: "AI / DevOps Engineering Intern", where: "STMicroelectronics", when: "July – Sept. 2026", slug: "firmware", sub: "Embedded Software, DevOps team: AI agents for firmware CI/CD",
      bullets: [
        "Cut firmware build time by 1 h 10 min through parallelization, artifact reuse and caching, guided by profiling.",
        "Built a pipeline optimizer that parses Jenkins pipelines (Groovy AST) into a dependency graph (DAG); each proposed optimization is validated on the graph (topological order, cycle and race-condition detection) before being applied.",
        "Statically analyzed 38 production pipelines to rank steps by complexity and optimization priority.",
        "Designed a multi-agent system (LangGraph, CrewAI, RAG) for quality checks, validation and monitoring of firmware CI/CD, including a QA agent supporting the Jenkins to GitHub Actions migration."
      ] },
    { what: "AI Development Intern", where: "LARODECK Lab", when: "Summer 2025", sub: "AI for medical imaging, diabetic retinopathy (team of 3)", slug: "retina",
      bullets: [
        "Extended CLIP-DRDG (CoOpLVT), a vision–language domain-generalization framework, to diabetic retinopathy grading across four clinical domains (APTOS, EyePACS, Messidor, Messidor-2).",
        "Improved robustness to severe class imbalance (focal loss, class weighting, label smoothing, fundus-specific augmentations), validated over multi-trial experiments."
      ] }
  ],
  projects: [
    { what: "Agricultural Digital Twin", where: "Research project, CRISTAL Laboratory, ENSI", when: "June – Sept. 2026", sub: "Zero Trust, federated learning and agentic AI (team of 6)", slug: "twin",
      bullets: [
        "Implemented event-driven Flower/FedAvg on 5 non-IID agricultural clients (PyTorch MLPs), with no raw data leaving the fog nodes.",
        "Audited the criticality dataset and showed that a reported 100% accuracy came from label-derived features (data leakage); without them, the model fell to the rules baseline (72%).",
        "Rebuilt a leak-free data generator: FedAvg reaches 75.1% accuracy vs 78.3% centralized and 66.8% local-only, i.e. +8.3 points over local training.",
        "Developed an 8-class criticality classifier for agentic decision-making through a Kafka fog pipeline (rules first, an LLM only for ambiguous cases, strict JSON outputs, degraded mode)."
      ] },
    { what: "AI-based SOC Anomaly Detection System", where: "Personal project", when: "2026", sub: "Hybrid rule + ML intrusion detection on Linux logs (sshd, sudo)", slug: "soc",
      bullets: [
        "5-minute log windows with historical context, incidents ranked by severity, Streamlit dashboard, Telegram alerts and a dry-run iptables response.",
        "Seven MITRE ATT&CK-mapped rules + Isolation Forest: 17/17 attack episodes caught with 0 false incidents, 6/6 on a real OpenSSH server attacked in a lab; five detectors benchmarked (best 0.987 PR-AUC)."
      ] },
    { what: "AquaSense, Smart Water Monitoring System", where: "Capstone project (PCD)", when: "2026", sub: "IoT + AI pipeline for meter reading and leak detection (team of 3, Scrum)", slug: "hydrowatch",
      bullets: [
        "ESP32-CAM → YOLOv8 → XGBoost chain: 99.82% meter segmentation, 88.12% digit-reading accuracy and 90.38% accuracy on 6 anomaly categories calibrated on SONEDE, WHO and INRGREF data; deployed with FastAPI (JWT) and React.",
        "Data lead: built the dataset, defined the anomaly categories and trained the models."
      ] },
    { what: "Real-time voice agent for derja–French code-switching", where: "Personal project", when: "2026", sub: "Phone agent for a water and electricity utility, with handover to a human", slug: "voice",
      bullets: [
        "Benchmarked Whisper, Deepgram, ElevenLabs Scribe and a Whisper fine-tuned on derja, on clean and telephone audio (best WER: 63% clean / 71.5% telephone); the error analysis led to a fine-tuning plan on 12.9 h of speech."
      ] },
    { what: "IoT Security: ENSI project and labs (OWASP)", where: "Course project", when: "2026", sub: "LoRaWAN hardening and IoT penetration testing", slug: "lorawan",
      bullets: [
        "Hardened LoRaWAN servers (network, join and application servers) against OWASP ISVS 4.6.2.",
        "IoTGoat pentest: credential brute force (Hydra), discovery of an unauthenticated root backdoor and a command injection; static firmware analysis with binwalk and password-hash cracking (John the Ripper)."
      ] },
    { what: "Quantum Computing Basics", where: "Personal project", when: "2026", sub: "Qiskit: Bell states, Grover's algorithm, noise experiments", slug: "quantum", bullets: [] }
  ],
  skills: [
    ["Machine learning", ["PyTorch", "scikit-learn", "XGBoost", "LightGBM", "YOLOv8", "CLIP", "Domain generalization", "Federated learning (Flower)", "Model benchmarking", "Data-leakage auditing"]],
    ["LLMs & agents", ["LangGraph", "CrewAI", "LangChain", "RAG"]],
    ["Security", ["MITRE ATT&CK", "OWASP ISVS", "Kali Linux", "Hydra", "binwalk", "John the Ripper", "Wireshark", "GNS3"]],
    ["DevOps & cloud", ["Jenkins", "GitHub Actions", "Gerrit", "Docker", "Git", "Linux", "VirtualBox / VMware"]],
    ["Data & backend", ["Pandas", "NumPy", "Kafka", "PostgreSQL", "FastAPI", "Spring Boot", "REST APIs"]],
    ["IoT & embedded", ["ESP32-CAM", "Sensors", "TinyML", "C/C++ on microcontrollers", "LoRaWAN"]],
    ["Programming", ["Python", "C", "C++", "Java", "SQL", "Bash", "JavaScript", "Qiskit"]]
  ],
  activities: [
    "General Secretary, IEEE IAS Chapter and IEEE CS Chapter, IEEE ENSI Student Branch (2025 – 2026).",
    "Securinets INSAT: cybersecurity workshops.",
    "Volunteer, Citoyens Positifs et Sociables."
  ]
};
