import {
  Project,
  Receipt,
  StartHerePath,
  ExperienceItem,
  LeadershipItem,
  Lens,
} from "@/types/portfolio";

export const PROFILE = {
  name: "Hrithik",
  fullName: "Hrithik M",
  title: "Hrithik | AI/ML engineer",
  headline: "I turn ideas into things that matter.",
  subhead:
    "I build intelligent systems you can inspect, ship them as complete products, investigate the hard problems behind them, and help technical communities grow.",
  identityLine:
    "Final-year B.E. student in Artificial Intelligence and Machine Learning at BMSCE, Bengaluru. I work on retrieval, streaming ML and the evaluation behind them, and I lead the technical side of our ACM student chapter.",
  availabilityLine:
    "Graduating 2026. Open to AI/ML engineering roles.",
  education:
    "B.E. in Artificial Intelligence and Machine Learning, BMSCE · CGPA 9.83 · Pre-University 97.33% † · HPE Certificate of Appreciation †",
  email: "mhrithik628@gmail.com",
  github: "https://github.com/Hrithik875",
  linkedin: "https://www.linkedin.com/in/hrithik-m-897581307/",
  currentFocus:
    "Right now I am working on getting the AI ERP Assistant running end to end without any cloud dependency.",
};

export const LENS_DETAILS: Record<
  Lens,
  { label: string; description: string; colorVar: string; borderVar: string; textClass: string; bgClass: string }
> = {
  Build: {
    label: "Build",
    description: "AI/ML systems: RAG, LLM applications, streaming ML",
    colorVar: "var(--rag-bg)",
    borderVar: "var(--rag-border)",
    textClass: "text-emerald-400",
    bgClass: "bg-emerald-950/60 border-emerald-500/30",
  },
  Ship: {
    label: "Ship",
    description: "Full-stack products, web platforms, dashboards, performance",
    colorVar: "var(--finetuning-bg)",
    borderVar: "var(--finetuning-border)",
    textClass: "text-blue-400",
    bgClass: "bg-blue-950/60 border-blue-500/30",
  },
  Investigate: {
    label: "Investigate",
    description: "Research engineering and experiments",
    colorVar: "var(--cag-bg)",
    borderVar: "var(--cag-border)",
    textClass: "text-amber-400",
    bgClass: "bg-amber-950/60 border-amber-500/30",
  },
  Lead: {
    label: "Lead",
    description: "Technical leadership and community impact",
    colorVar: "var(--hybrid-bg)",
    borderVar: "var(--hybrid-border)",
    textClass: "text-red-400",
    bgClass: "bg-red-950/60 border-red-500/30",
  },
};

export const PROOF_STRIP: Receipt[] = [
  {
    id: "fraud-auc",
    metric: "0.964 AUC",
    label: "at 3,200+ msg/sec",
    context: "Real-time fraud detection pipeline",
    method: "Spark Streaming + Kafka ingestion benchmark under simulated burst conditions",
    date: "2026",
    link: "/work#fraud-detection",
    status: "confirmed",
  },
  {
    id: "legal-chunks",
    metric: "6,800+",
    label: "Legal text chunks",
    context: "Official Indian legal texts indexed in JustiBot †",
    method: "Dense + BM25 reciprocal rank fusion over vectorized corpus",
    date: "2026",
    link: "/work#justibot",
    status: "unverified",
  },
  {
    id: "acm-speed",
    metric: "15-20s → ~875ms",
    label: "Median page load",
    context: "BMSCE ACM chapter site Cloudflare edge migration †",
    method: "Edge caching, bundle splitting and asset compression audit",
    date: "2025",
    link: "/work#acm-platform",
    status: "unverified",
  },
  {
    id: "code-regs",
    metric: "1,200+",
    label: "Registrations in ~3 days",
    context: "100 Days of Code chapter initiative †",
    method: "Official organizer registration export",
    date: "2025",
    link: "/leadership#100-days-of-code",
    status: "unverified",
  },
  {
    id: "cgpa",
    metric: "9.83",
    label: "CGPA",
    context: "B.E. in Artificial Intelligence and Machine Learning, BMSCE",
    method: "Official academic transcript as of Semester 6",
    date: "2026",
    link: "/about#education",
    status: "confirmed",
  },
];

export const START_HERE_PATHS: StartHerePath[] = [
  {
    id: "recruiter",
    audience: "Recruiter",
    line: "The short version.",
    lens: "Build",
    stops: [
      {
        title: "Resume (PDF)",
        description: "One canonical public page with verified academic & technical record",
        href: "/resume",
      },
      {
        title: "Fraud Detection",
        description: "Streaming ML pipeline: Kafka, Spark, 0.964 AUC at 3,200+ msg/s",
        href: "/work#fraud-detection",
      },
      {
        title: "Experience",
        description: "HPE Career Preview Program, Samsung PRISM, Kshipani & ACM",
        href: "/experience",
      },
    ],
  },
  {
    id: "engineer",
    audience: "Engineer",
    line: "How I make decisions.",
    lens: "Build",
    stops: [
      {
        title: "ArchGuide Decision Records",
        description: "Deterministic scoring vs LLM-only, relevance gates, cost analysis",
        href: "/work#archguide",
      },
      {
        title: "Fraud Detection Architecture",
        description: "Kafka ingestion, SMOTE imbalance handling, low-latency scoring",
        href: "/work#fraud-detection",
      },
      {
        title: "JustiBot Retrieval Evaluation",
        description: "Dense + BM25 fusion, cross-encoder reranker, confidence gate",
        href: "/work#justibot",
      },
    ],
  },
  {
    id: "researcher",
    audience: "Researcher",
    line: "The method.",
    lens: "Investigate",
    stops: [
      {
        title: "Samsung PRISM Methodology",
        description: "3D scene reconstruction, Gaussian splatting & semantic segmentation",
        href: "/research",
      },
      {
        title: "JustiBot Retrieval Ablation",
        description: "Five-metric evaluation suite and retrieval rank experiments",
        href: "/research#justibot-experiments",
      },
      {
        title: "Fraud Model Comparison †",
        description: "Logistic Regression vs Random Forest with integrity separation",
        href: "/research#fraud-models",
      },
    ],
  },
  {
    id: "community",
    audience: "Community",
    line: "How I lead.",
    lens: "Lead",
    stops: [
      {
        title: "ACM Digital Platform",
        description: "Engineering and operating the chapter web platform as a product",
        href: "/work#acm-platform",
      },
      {
        title: "Leadership Record",
        description: "Webmaster & Technical Head, team coordination, regional representation",
        href: "/leadership",
      },
      {
        title: "100 Days of Code †",
        description: "Scaling community initiative to 1,200+ student registrations",
        href: "/leadership#100-days-of-code",
      },
    ],
  },
];

export const FEATURED_PROJECTS: Project[] = [
  {
    id: "justibot",
    title: "JustiBot",
    hook: "Legal question answering with retrieval you can measure.",
    description:
      "An Indian legal assistant built over official legal texts. Dense and BM25 retrieval are merged with reciprocal rank fusion, a cross-encoder reranks the results, and a confidence gate decides when the system should fall back instead of answering.",
    bullets: [
      "Five-metric evaluation suite for retrieval relevance & faithfulness",
      "Query classification and hallucination detection with threshold gates",
      "Containerized deployment with real-time observability dashboards",
    ],
    status: "Prototype",
    statusDate: "2026",
    lens: "Build",
    tier: "Featured",
    timeframe: "2025 - 2026",
    role: "AI/ML Engineer",
    ownership: "Solo",
    receipts: [
      {
        id: "justibot-corpus",
        metric: "6,800+",
        label: "legal chunks",
        context: "Official Indian legal texts vectorized †",
        status: "unverified",
      },
      {
        id: "justibot-eval",
        metric: "5 metrics",
        label: "evaluation suite",
        context: "Hit-rate, MRR, NDCG, faithfulness & answer relevance",
        status: "confirmed",
      },
    ],
    decisions: [
      {
        title: "Hybrid Retrieval vs Dense-Only",
        options: ["Dense Vector (BERT/all-MiniLM)", "Lexical BM25", "Reciprocal Rank Fusion (Dense + BM25)"],
        chosen: "Reciprocal Rank Fusion",
        reason: "Legal terminology demands exact keyword citation while handling natural language questions.",
        cost: "Dual index maintenance and cross-encoder rerank latency overhead.",
      },
      {
        title: "Confidence Gate vs Always-Answer",
        options: ["Always Answer with Disclaimer", "Confidence-Gated Fallback"],
        chosen: "Confidence-Gated Fallback",
        reason: "In high-stakes domains like legal inquiry, an honest fallback prevents hallucinated citations.",
        cost: "Slightly lower response rate on ambiguous or multi-hop questions.",
      },
    ],
    links: {
      writeup: "/work#justibot",
      caseStudyHref: "/work#justibot",
    },
    tags: ["RAG", "BM25", "Vector Search", "FastAPI", "Cross-Encoder", "Docker"],
  },
  {
    id: "fraud-detection",
    title: "Real-Time Fraud Detection",
    hook: "Scoring transactions at 3,200+ messages per second.",
    description:
      "A streaming pipeline: Kafka ingestion, Spark Structured Streaming and a five-layer detection engine †, with PostgreSQL storage, a Flask API and a monitoring dashboard.",
    bullets: [
      "AUC 0.964 achieved, with severe class imbalance handled using SMOTE",
      "Containerized end-to-end with Prometheus/Grafana observability dashboards",
      "Sub-second scoring pipeline under simulated heavy transactional stream load",
    ],
    status: "Prototype",
    statusDate: "2026",
    lens: "Build",
    tier: "Featured",
    timeframe: "2025 - 2026",
    role: "ML Systems Engineer",
    ownership: "Solo",
    receipts: [
      {
        id: "fraud-rate",
        metric: "3,200+ msg/s",
        label: "throughput",
        context: "Kafka + Spark streaming pipeline load test",
        status: "confirmed",
      },
      {
        id: "fraud-auc-receipt",
        metric: "0.964 AUC",
        label: "model score",
        context: "Evaluated on held-out test split with SMOTE balance",
        status: "confirmed",
      },
    ],
    decisions: [
      {
        title: "Streaming Engine Selection",
        options: ["Raw Python Consumer", "Flink", "Spark Structured Streaming"],
        chosen: "Spark Structured Streaming with Kafka",
        reason: "Micro-batching guarantees fault tolerance, windowed aggregations, and high message throughput.",
        cost: "Higher cluster memory footprint and min 200ms micro-batch latency.",
      },
    ],
    links: {
      writeup: "/work#fraud-detection",
      caseStudyHref: "/work#fraud-detection",
    },
    tags: ["Apache Kafka", "Apache Spark", "SMOTE", "Scikit-Learn", "PostgreSQL", "Flask"],
  },
  {
    id: "archguide",
    title: "ArchGuide",
    hook: "Choosing between RAG, fine-tuning, CAG and hybrid, with the reasoning shown.",
    description:
      "Turns a requirements description into 12 structured signals †, scores the architecture options deterministically, and ranks them with cost analysis and What-If editing. Built as a team project in the HPE Career Preview Program; I worked on the RAG portion †.",
    bullets: [
      "Deterministic scoring layer wrapped around LLM extraction to guarantee auditable results",
      "Decision traces and sensitivity breakdown for every recommended architecture †",
      "Relevance gate and input boundary checks added during system hardening",
    ],
    status: "Deployed",
    statusDate: "2026",
    lens: "Build",
    tier: "Featured",
    timeframe: "Feb - Jul 2026 †",
    role: "RAG & Pipeline Engineer",
    ownership: "Team",
    receipts: [
      {
        id: "archguide-signals",
        metric: "12 signals",
        label: "structured extraction",
        context: "Requirements mapped to technical architectural vectors †",
        status: "unverified",
      },
      {
        id: "archguide-cert",
        metric: "HPE",
        label: "Certificate of Appreciation",
        context: "Team delivery in HPE Career Preview Program †",
        status: "unverified",
      },
    ],
    decisions: [
      {
        title: "Deterministic Scoring vs LLM Direct Recommendation",
        options: ["LLM Prompt Generation", "Deterministic Scoring Engine"],
        chosen: "Deterministic Scoring Engine",
        reason: "Direct LLM recommendations produce non-repeatable drift. Deterministic equations allow auditable sensitivity analysis.",
        cost: "Requires formal rule definitions and maintenance of scoring weights.",
      },
    ],
    links: {
      demo: "#demo",
      writeup: "/work#archguide",
      caseStudyHref: "/work#archguide",
    },
    tags: ["Next.js", "TypeScript", "Deterministic Scoring", "RAG", "LLM Pipelines"],
  },
  {
    id: "acm-platform",
    title: "BMSCE ACM Digital Platform",
    hook: "A chapter website built and run as a product.",
    description:
      "As Webmaster and Technical Head of the BMSCE ACM Student Chapter, I built the chapter site and coordinated the design team †, keeping performance and usability at the core.",
    bullets: [
      "Median load time cut from 15-20 s to about 875 ms after a Cloudflare migration †",
      "Centralized event registrations, chapter member directories and showcase portal",
      "Ongoing reliability, automated deployment workflows and design coordination",
    ],
    status: "Shipped",
    statusDate: "2025",
    lens: "Ship",
    tier: "Featured",
    timeframe: "2024 - 2026",
    role: "Webmaster & Technical Head",
    ownership: "Lead",
    receipts: [
      {
        id: "acm-load",
        metric: "~875 ms",
        label: "median load time",
        context: "Down from 15-20s after CDN & caching overhaul †",
        status: "unverified",
      },
    ],
    links: {
      writeup: "/work#acm-platform",
      caseStudyHref: "/work#acm-platform",
    },
    tags: ["Next.js", "Cloudflare", "Performance", "Team Leadership", "Web Infrastructure"],
  },
];

export const CONDITIONAL_SLOTS = {
  research: {
    id: "samsung-prism",
    title: "Samsung PRISM: 3D Scene Reconstruction & Semantic Understanding",
    subtitle: "Research engagement in a team of six † — Methodology only",
    description:
      "3D scene reconstruction and semantic understanding from images and video †. A technical write-up of the methods: 3D Gaussian Splatting, neural rendering and semantic segmentation models †, detailing validated milestones versus active investigations. Strictest boundary: methodology only, never client use-cases or proprietary specifications.",
    status: "Research in progress" as const,
    lens: "Investigate" as const,
    tier: "Featured" as const,
    highlights: [
      "Investigating 3D Gaussian Splatting for photorealistic real-time view synthesis",
      "Integrating semantic segmentation embeddings for 3D language-guided spatial queries",
      "Benchmarking compute budgets, rendering frame-rates and reconstruction quality",
    ],
    link: "/research",
  },
  currentlyBuilding: {
    id: "ai-erp-assistant",
    title: "AI ERP Assistant",
    subtitle: "Academic ERP assistant with voice, text & local execution",
    description:
      "An intelligent academic ERP assistant with RAG, voice & text interaction, and tool calls into ERP systems. Designed with a dual-mode architecture: runs either fully on AWS, or fully local with zero cloud dependency.",
    status: "In progress" as const,
    lens: "Ship" as const,
    tier: "Featured" as const,
    highlights: [
      "Dual execution modes: Cloud-native (AWS) vs Completely air-gapped local model stack",
      "Structured function calling for student ERP grades, schedules and attendance records",
      "Streaming audio transcription and low-latency synthesis integration",
    ],
    link: "/work#ai-erp-assistant",
  },
};

export const SUPPORTING_PROJECTS: Project[] = [
  {
    id: "rocs-2025",
    title: "ROCS 2025 Website",
    hook: "Conference web presence for international symposium.",
    description: "Built and delivered the official website for ROCS 2025 conference †.",
    bullets: ["Responsive schedule layout", "High-traffic registration portal"],
    status: "Shipped",
    lens: "Ship",
    tier: "Supporting",
    timeframe: "2025",
    role: "Lead Developer",
    ownership: "Solo",
    receipts: [],
    tags: ["Web", "React", "Cloudflare"],
  },
  {
    id: "velvory",
    title: "Velvory E-Commerce Infrastructure",
    hook: "Custom Shopify engineering at Kshipani Tech Ventures †.",
    description: "Delivered custom theme logic, conversion-optimized checkout components, and catalog automation.",
    bullets: ["Storefront optimization", "Inventory automation"],
    status: "Shipped",
    lens: "Ship",
    tier: "Supporting",
    timeframe: "2025 - 2026",
    role: "Technical Intern",
    ownership: "Solo",
    receipts: [],
    tags: ["Shopify", "Liquid", "JavaScript"],
  },
  {
    id: "conversation-os",
    title: "ConversationOS",
    hook: "Experimental conversational knowledge workspace.",
    description: "Four-phase architecture exploration for structured conversational intelligence.",
    bullets: ["Four build phases completed", "Viewer interface under active refactor"],
    status: "In progress",
    lens: "Build",
    tier: "Supporting",
    timeframe: "2025",
    role: "Developer",
    ownership: "Solo",
    receipts: [],
    tags: ["AI", "React", "Vector DB"],
  },
  {
    id: "portfolio-meta",
    title: "This Portfolio: Evidence-First Architecture",
    hook: "ArchGuide design system repurposed with verifiable receipts.",
    description: "Built on Next.js, Framer Motion and Lenis smooth scroll, with an auditable evidence ledger for every claim.",
    bullets: ["Strict typography and motion parity with original ArchGuide", "Zero invented claims"],
    status: "Shipped",
    lens: "Ship",
    tier: "Supporting",
    timeframe: "2026",
    role: "Developer",
    ownership: "Solo",
    receipts: [],
    tags: ["Next.js", "Framer Motion", "TailwindCSS"],
  },
];

export const EXPERIENCE_ITEMS: ExperienceItem[] = [
  {
    id: 1,
    engagement: "HPE Career Preview Program",
    subheading: "Project Intern",
    timeframe: "Feb – Jul 2026",
    type: "Project",
    description:
      "Part of a 35-student cohort selected for HPE's six-month Career Preview Program. Collaborated in a team of five to build ArchGuide, an AI architecture decision tool that recommends suitable approaches such as RAG, fine-tuning, CAG and hybrid architectures. Owned key components including recommendation logic, signal extraction and document relevance checks, alongside frontend development and backend security.",
    highlights: [
      "Contributed 100+ commits to ArchGuide, helping build and refine core product features.",
      "Engineered the RAG architecture evaluation pipeline, including deterministic scoring weights and recommendation logic.",
      "Owned key parts of the recommendation engine, frontend, backend security and CI/CD hardening, including Firebase JWT authentication and multi-stage Docker builds.",
    ],
  },
  {
    id: 2,
    engagement: "Samsung PRISM",
    subheading: "Research Project · 3D Smart Home Reconstruction",
    timeframe: "Nov 2025 - Apr 2026",
    type: "Research",
    description:
      "Collaborated in a six-member research team under Samsung's PRISM R&D program to explore semantic-enabled 3D smart home reconstruction from monocular images and video, without relying on LiDAR. Focused on 3D Gaussian Splatting, spatial semantic segmentation and NLP-based querying of 3D scenes.",
    highlights: [
      "Investigated 3D Gaussian Splatting and NeRF for scene reconstruction and representation.",
      "Explored semantic segmentation and multi-view feature extraction for spatial understanding.",
      "Studied NLP-based language querying over 3D Gaussian Splat representations.",
    ],
  },
  {
    id: 3,
    engagement: "Kshipani Tech Ventures Pvt. Ltd.",
    subheading: "Tech Intern · Web Development & Machine Learning",
    timeframe: "Oct 2025 – Jan 2026",
    type: "Internship",
    description:
      "Worked across multiple initiatives during a four-month internship, ranging from technical proposal development and Shopify storefront engineering to machine learning solutions for supply chain governance. Collaborated with the founder on Velvory's e-commerce platform and contributed to an AI-enabled liquor supply chain monitoring system.",
    highlights: [
      "Built and customized Velvory's Shopify storefront, working directly with the founder on theme development, product catalog integration and user experience.",
      "Developed an ML-based anomaly detection system using Isolation Forest to identify unusual district-wise liquor sales patterns from government datasets.",
      "Prepared technical proposals (DPRs), project documentation and contributed to technology planning across initiatives.  "
    ],
  },
  {
    id: 4,
    engagement: "UTSAV Trayana 2026",
    subheading: "Senior Coordinator · Web Development",
    timeframe: "Feb - Apr 2026",
    type: "Leadership",
    description:
      "Selected as one of two Senior Coordinators for the web development team of BMSCE's cultural fest, UTSAV Trayana 2026. Led a team of five in developing and maintaining the fest's website, overseeing everything from the landing page to multiple portals such as event, campaigning, merchandise, sponsorship and administrative portals.",
    highlights: [
      "Led a five-member team in designing, developing and maintaining the UTSAV 2026 web ecosystem.",
      "Managed the development of multiple portals, including events, merchandise, sponsorship, coordinators and authentication.",
      "Gained hands-on experience with DigitalOcean deployment, S3-based image delivery, pub/sub architecture and payment gateway integration.",
    ],
  },
  {
    id: 5,
    engagement: "Webmaster & Technical Head",
    subheading: "BMSCE ACM Student Chapter",
    timeframe: "May 2025 - May 2026",
    type: "Leadership",
    description:
      "Took on the role of Webmaster & Technical Head after serving as Junior Coordinator for a year. Led a 10+ member technical team and contributed to the chapter's technical initiatives, events and digital presence. Oversaw website architecture, deployments and repository management while organizing hackathons, workshops, speaker programs and coding initiatives. Also drove social media engagement through content and initiatives such as Techtonic, a weekly tech magazine.",
    highlights: [
      "Led 100 Days of Code, bringing in 1,500+ registrations and 32,000+ submissions — the highest registration count for an event in the chapter's history.",
      "Led the website's end-to-end UI/UX redesign, reducing page load time by 94% (15s to 875ms) while maintaining 500+ monthly visits.",
      "Coordinated technical initiatives including hackathons, ACM ROCS, Eminent Speaker Program and coding challenges, while mentoring team members and managing the chapter's digital platforms.",
    ],
  },
  {
    id: 6,
    engagement: "Regional Head",
    subheading: "ACM Chapters (Karnataka)",
    timeframe: "May 2025 - May 2026",
    type: "Leadership",
    description:
      "Served as Regional Head for ACM chapters across Karnataka, coordinating activities and encouraging collaboration among 20+ chapters. Worked closely with chapter representatives to track ongoing initiatives, share updates and keep regional activities aligned.",
    highlights: [
      "Coordinated activities and initiatives across 20+ ACM student chapters in Karnataka.",
      "Conducted weekly meetings with chapter representatives to track progress and upcoming events.",
      "Encouraged inter-chapter collaboration and helped strengthen the regional student community.",
    ],
  },
  {
    id: 7,
    engagement: "Senior Coordinator",
    subheading: "ACM India Chapter Summit 2024 and ACM ROCS 2025",
    timeframe: "2024 – 2025",
    type: "Leadership",
    description:
      "Served as Senior Coordinator for the ACM India Chapter Summit 2024 and ACM ROCS 2025, working closely with the core team to organize both two-day events. Contributed to event operations, session moderation and hosting, helping deliver engaging experiences for participating students and the ACM community.",
    highlights: [
      "Coordinated event planning and on-ground operations for two major ACM India events.",
      "Moderated sessions and managed speaker interactions across both events.",
      "Hosted ACM ROCS 2025, the first-ever two-day edition of the research-focused initiative.",
    ],
  },
];

export const LEADERSHIP_ITEMS: LeadershipItem[] = [
  {
    id: "100-days-of-code",
    title: "100 Days of Code Initiative",
    role: "Program Lead & Technical Coordinator",
    timeframe: "2025 †",
    lens: "Lead",
    description:
      "Expanded the chapter's flagship developer sprint from a 15-day format into a full 100-day rigorous technical journey. Coordinated curriculum, automated submission tracking, and student mentor check-ins.",
    highlights: [
      "Achieved 1,200+ student registrations within approximately three days †",
      "Built automated milestone verification bots and daily leaderboard tracks",
    ],
    metric: "1,200+ Registrations in ~3 Days †",
    status: "unverified",
  },
  {
    id: "utsav-2026",
    title: "UTSAV 2026 — SC Information & Web Development",
    role: "Team Lead",
    timeframe: "2026 †",
    lens: "Lead",
    description:
      "Led a 9-person engineering and design team † responsible for the central digital portal of BMSCE's annual national cultural festival.",
    highlights: [
      "Coordinated cross-functional schedule between UI designers and backend developers",
      "Handled high-concurrency event registration and ticket tracking systems",
    ],
    status: "unverified",
  },
  {
    id: "acm-regional",
    title: "ACM India Council",
    role: "Regional Lead for Karnataka †",
    timeframe: "2025 – 2026 †",
    lens: "Lead",
    description:
      "Represented Karnataka student chapters at regional and national leadership summits. Fostered collaboration between institutional ACM branches.",
    highlights: [
      "ACM India Annual Summit, IIT Hyderabad delegate †",
      "ACM India Chapter Summit Senior Coordinator †",
    ],
    status: "unverified",
  },
];