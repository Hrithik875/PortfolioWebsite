import type { CSSProperties } from "react";
import { GALLERY_META } from "./galleryMeta";

export const ACCENT = "#e11d2e"; // the one accent of the Work page (cursor, text-reveal flash, …)

export type GalleryBlock = {
  src: string;
  type?: "image" | "video";
  ratio: number;
  /** true when `ratio` is the file's real width / height (from galleryMeta.ts), so nothing has to be measured at runtime */
  known?: boolean;
};

export type ProjectLink = { label: string; href?: string };

export type Project = {
  id: string;
  title: string;
  mobileTitle?: string;
  hook: string;
  description: string;
  highlights: string[];
  year: string;
  category: string;
  role: string;
  techStack: string[];
  tags: string[];
  links: ProjectLink[];
  /** Responsive cover art. The gradient is used when an image variant is missing. */
  imageDesktop?: string;
  imageMobile?: string;
  gradient: string;
  /** background of the desktop detail panel (left) */
  tint: string;
  tintDark?: string;
  gallery: GalleryBlock[];
};

export function coverImageVars(project: Project): CSSProperties {
  return {
    "--work-cover-desktop": project.imageDesktop ? `url("${project.imageDesktop}")` : project.gradient,
    "--work-cover-mobile": project.imageMobile ? `url("${project.imageMobile}")` : project.gradient,
  } as CSSProperties;
}

export function previewYear(year: string): string {
  const matches = year.match(/\b(?:19|20)\d{2}\b/g);
  return matches?.[matches.length - 1] ?? year;
}

const g = (a: string, b: string, c?: string) =>
  `linear-gradient(160deg, ${a} 0%, ${b} ${c ? "55%" : "100%"}${c ? `, ${c} 100%` : ""})`;

const gallery = (...files: string[]): GalleryBlock[] => files.map((file) => {
  const meta = GALLERY_META[file]; // written by scripts/optimize-media.mjs
  return {
    src: `/images/work/gallery/${file}`,
    type: file.toLowerCase().endsWith(".mp4") ? "video" : "image",
    ratio: meta?.ratio ?? 1.6,
    known: !!meta,
  };
});

/** Project content and carousel order follow the supplied Projects.pdf. */
export const PROJECTS: Project[] = [
  {
    id: "archguide",
    title: "ArchGuide",
    hook: "Stop guessing between RAG, fine-tuning, CAG, and hybrid architectures.",
    description: "An AI architecture decision tool that analyzes a requirements document and recommends an architecture for the use case. Built during the HPE Career Preview Program and deployed end to end with a Next.js frontend and FastAPI backend.",
    highlights: [
      "Contributed 100+ commits as a Project Intern in HPE's Career Preview Program.",
      "Designed a five-rule document relevance gate with clear, review, and reject risk tiers, keeping non-qualifying uploads away from the LLM.",
      "Owned frontend and backend security: Firebase JWT auth, rate limiting, CORS, and account-takeover mitigation.",
      "Hardened CI/CD with multi-stage Docker builds.",
      "Deployed on Vercel and Railway with an OpenAI-to-Groq fallback.",
    ],
    year: "2026–Present",
    category: "Full Stack / AIML",
    role: "Project Intern, Hewlett Packard Enterprise (Feb 2026–Present). Owned frontend development, backend security, CI/CD hardening, and the document relevance gate.",
    techStack: ["Next.js 16", "React 19", "Tailwind CSS", "Framer Motion", "FastAPI", "Python 3.11", "SQLAlchemy", "Alembic", "PostgreSQL (Supabase)", "Redis (Upstash)", "Firebase Auth", "OpenAI", "Groq", "Qdrant Cloud", "Docker", "Vercel", "Railway"],
    tags: ["RAG", "CAG", "Fine-Tuning", "LLM", "Architecture Decisions", "Full Stack", "Enterprise AI", "Security", "CI/CD", "HPE"],
    links: [
      { label: "Live Demo", href: "https://archguide-ashy.vercel.app" },
      { label: "GitHub", href: "https://github.com/HPE-CPP/AI-ARCHITECTURE-DECISION-TOOL-V2" },
      { label: "API Docs", href: "https://archguide-backend-production.up.railway.app/docs" },
    ],
    imageDesktop: "/images/work/ArchGuide_D.webp", imageMobile: "/images/work/ArchGuide_M.webp",
    gradient: g("#0b2a73", "#d1308b", "#f4a73a"), tint: "#e6e4ff", gallery: gallery("archguide1.webp", "archguide2.webp", "archguide3.webp"),
  },
  {
    id: "justibot",
    title: "JustiBot",
    hook: "Grounded answers about Indian rights, laws, and procedures, designed to avoid hallucination.",
    description: "An Indian legal assistant grounded in official government documents. It combines hybrid retrieval, citation checking, confidence-gated fallback, and a live observability dashboard.",
    highlights: [
      "Built a RAG pipeline over 6,800+ legal chunks from seven official sources, with dense + BM25 retrieval, reciprocal rank fusion, cross-encoder reranking, and fallback search.",
      "Designed a query classifier with 95% accuracy, routing queries across two LLM tiers for an estimated 41.4% cost saving.",
      "Built citation-grounded hallucination checks and an offline evaluation suite with five metrics and a labeled 20-case test set.",
      "Added exact and semantic Redis caching (~12× faster on cache hits) and a dashboard for latency, cache hit ratio, and cost per request.",
      "Secured the app with Firebase JWT auth, prompt-injection detection, input sanitization, and per-user data isolation.",
    ],
    year: "2025–2026", category: "Full Stack / AIML ",
    role: "Lead developer. Designed and built the retrieval pipeline, query routing, hallucination detection, evaluation suite, observability dashboard, and frontend.",
    techStack: ["Next.js 14", "TypeScript", "Tailwind CSS", "FastAPI", "Python 3.11", "Qdrant Cloud", "BM25", "all-MiniLM-L6-v2", "Cross-Encoder", "Groq", "Upstash Redis", "Firebase Auth", "Cloud Firestore", "Docker", "Vercel", "Render"],
    tags: ["RAG", "Hybrid Search", "Reranking", "Legal Tech", "LLM Routing", "Hallucination Detection", "Semantic Caching", "Observability", "Evaluation", "Full Stack"],
    links: [{ label: "GitHub", href: "https://github.com/Hrithik875/JustiBot" }],
    imageDesktop: "/images/work/JustiBot_D.webp", imageMobile: "/images/work/JustiBot_M.webp",
    gradient: g("#123c5a", "#56a9a1", "#e4c987"), tint: "#e3f4ff", gallery: gallery("Justibot1.webp", "Justibot2.webp", "Justibot3.webp", "Justibot4.webp"),
  },
  {
    id: "fraud-detection",
    title: "Fraud Detection",
    hook: "Score streaming credit card transactions at 3,200+ messages per second.",
    description: "A production-style streaming system that scores credit card transactions as they arrive. Kafka, Spark Structured Streaming, PostgreSQL, and Flask power the pipeline and its live monitoring dashboard.",
    highlights: [
      "Built an end-to-end Kafka → Spark Structured Streaming → PostgreSQL pipeline with Flask REST API and Chart.js dashboard; containerized with Docker Compose.",
      "Implemented a five-layer fraud scoring engine for behavioral profiling, velocity anomalies, and burst detection, with live throughput and latency monitoring.",
      "On the ULB dataset, Random Forest reached 83.5% precision, 82.7% recall, and 0.964 AUC-ROC after SMOTE, compared with 2.9% precision for naive rules on raw data.",
      "On 10,000 streamed transactions, alert/triage mode achieved 87.9% recall with 0% fraud leakage.",
      "Measured end-to-end latency from Kafka produce to PostgreSQL write at ~5 seconds average on one machine, with 2-second microbatches.",
    ],
    year: "2026", category: "Data Engineering",
    role: "Sole developer. Designed and built the streaming pipeline, scoring engine, API, dashboard, and benchmark suite.",
    techStack: ["Apache Kafka", "Spark Structured Streaming", "PySpark", "PostgreSQL", "Flask", "psycopg2", "Chart.js", "Docker", "Docker Compose", "scikit-learn", "imbalanced-learn (SMOTE)", "Python"],
    tags: ["Streaming", "Kafka", "Spark", "Fraud Detection", "Real-Time", "Data Engineering", "PostgreSQL", "Docker", "Benchmarking", "ML Evaluation"],
    links: [{ label: "GitHub", href: "https://github.com/Hrithik875/FRAUD-DETECTION-PIPELINE" }],
    imageDesktop: "/images/work/FraudDetection_D.webp", imageMobile: "/images/work/FraudDetection_M.webp",
    gradient: g("#132c32", "#2c8269", "#b5c98a"), tint: "#e8f4eb", gallery: gallery("FraudDetection1.webp", "FraudDetection2.webp", "FraudDetection3.webp"),
  },
  {
    id: "ai-erp-assistant",
    title: "AI ERP Assistant",
    hook: "A voice and text assistant for academic ERP data that runs locally or on AWS.",
    description: "A conversational assistant where the language model selects predefined tools and never writes SQL. Faculty get grounded, repeatable answers from live ERP data and policy documents, using the same codebase offline or on AWS.",
    highlights: [
      "Designed a tool-based agent with eight predefined tools and parameterized SQL; the model never generates queries, and attendance calculations use deterministic Python formulas verified against hand calculations.",
      "Added a USN grounding validator and deterministic renderer; five repeated queries produced identical output matching the database view.",
      "Reduced median ERP query latency from 29.2 seconds to about 3–4 seconds on a CPU-only laptop.",
      "Built cited RAG with a measured cosine-similarity gate and a fallback that skips the LLM when no relevant source is found.",
      "Added local/AWS provider modes across language models, speech, and storage; backed by 129 mocked unit tests and 12 live integration tests.",
    ],
    year: "2026–Present", category: "Full Stack / AIML",
    role: "Team member in a three-person team.",
    techStack: ["Python 3.11", "FastAPI", "Next.js 16", "React 19", "TypeScript", "Tailwind CSS 4", "MySQL 8", "Qdrant", "Ollama", "faster-whisper", "Piper TTS", "AWS Bedrock", "Titan Embeddings", "Transcribe", "Polly", "S3", "Aurora", "Lambda", "Docker Compose", "pytest"],
    tags: ["LLM Agents", "Tool Calling", "RAG", "Hallucination Control", "Voice AI", "Offline AI", "AWS Bedrock", "Performance Engineering", "Academic ERP", "Full Stack"],
    links: [
      { label: "GitHub", href: "https://github.com/Hrithik875/AI-ERP-ASSISTANT" },
      { label: "Paper: submitted to ICETICS 2027 (under review)" },
    ],
    imageDesktop: "/images/work/AI_ERP_D.webp", imageMobile: "/images/work/AI_ERP_M.webp",
    gradient: g("#0b2a73", "#d1308b", "#f4a73a"), tint: "#e6e4ff", gallery: gallery("AI_ERP_1.webp", "AI_ERP_2.webp", "AI_ERP_3.webp", "AI_ERP_4.webp", "AI_ERP_5.webp", "AI_ERP_6.webp", "AI_ERP_7.webp"),
  },
  {
    id: "icnews-website",
    title: "ICNEWS 2027",
    hook: "The official web presence for an international networking and wireless systems conference.",
    description: "The official website for the 3rd International Conference on Networking, Embedded and Wireless Systems (ICNEWS 2027), held February 11–12, 2027 at B.M.S. College of Engineering, Bengaluru. Built end to end as a client project and deployed on the college domain.",
    highlights: [
      "Designed and built the complete conference site solo, from layout through deployment.",
      "Covers conference information, speakers, research tracks, dates, paper submission, registration, committees, venue, and contact.",
      "Centralized conference content so organizers can update speakers, dates, and committees without changing components.",
      "Added Framer Motion animation, a scrolling announcement banner, and an embedded venue map.",
      "Deployed on cPanel for the live event.",
    ],
    year: "2026", category: "Web Development",
    role: "Sole developer. Handled design, frontend development, content structure, and deployment for BMSCE.",
    techStack: ["Next.js 16 App Router", "React 19", "TypeScript 5", "Tailwind CSS 4", "Framer Motion", "react-fast-marquee", "Lucide React", "Vercel Analytics", "ESLint 9", "cPanel"],
    tags: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Framer Motion", "Client Project", "Conference Website", "Responsive Design", "cPanel", "BMSCE"],
    links: [{ label: "Live Site", href: "https://icnews.ece.bmsce.in/" }],
    imageDesktop: "/images/work/ICNEWS_D.webp", imageMobile: "/images/work/ICNEWS_M.webp",
    gradient: g("#07112b", "#1d3f9c", "#5b7fd8"), tint: "#e4e9f8", gallery: gallery("icnews1.webp", "ICNEWS2.mp4"),
  },
  {
    id: "acm-platform",
    title: "BMSCE ACM Student Chapter",
    mobileTitle: "BMSCE ACM SC",
    hook: "A faster chapter website shaped around its events, team, achievements, and community.",
    description: "The official website of the BMSCE ACM Student Chapter. As Webmaster and Technical Head, I led the original design and frontend build. The site went from a 15-second load time to under one second.",
    highlights: [
      "Owned UI/UX from wireframes and information architecture through visual design and frontend implementation.",
      "Led and coordinated a 5+ member technical team, running design reviews and translating chapter needs into interface decisions.",
      "Defined a shared design language for typography, color, spacing, and components across sub-pages.",
      "Cut load time by 94% (15 seconds → 875 ms); the site reached 500+ monthly visits.",
      "Mentored teammates and set up a repeatable design-to-development workflow.",
    ],
    year: "2025", category: "Web Development",
    role: "Webmaster & Technical Head (2024–2026). Design owner and team lead for the original site; the chapter's later team has since extended it.",
    techStack: ["React", "Vite", "React Router", "Lenis", "Cloudflare Pages", "Bebas Neue", "General Sans"],
    tags: ["React", "UI/UX Design", "Design System", "Performance Optimization", "Responsive Design", "Accessibility", "Team Leadership", "Community", "ACM", "BMSCE"],
    links: [
      { label: "Live Site", href: "https://bmsce.acm.org" },
      { label: "GitHub", href: "https://github.com/acm-bmsce/BMSCE-ACM-STUDENT-CHAPTER-WEBSITE" },
    ],
    imageDesktop: "/images/work/BMSCE_ACM_D.webp", imageMobile: "/images/work/BMSCE_ACM_M.webp",
    gradient: g("#4d58b0", "#8c7fb8", "#d9d0c4"), tint: "#e8ebff", gallery: gallery("BMSCEACM1.webp", "BMSCEACM2.webp", "BMSCEACM3.webp", "BMSCEACM4.webp", "BMSCEACM5.webp", "BMSCEACM6.webp", "BMSCEACM7.webp", "BMSCEACM8.webp"),
  },
  {
    id: "velvory",
    title: "Velvory",
    hook: "A more considered Shopify storefront, built on the founder's existing store.",
    description: "An e-commerce storefront for Velvory, built on Shopify. During my internship at Kshipani Tech Ventures, I improved the existing base store and added sections and pages, working directly with the founder to make it easier to browse and better at converting visitors.",
    highlights: [
      "Extended the founder's Shopify store with new sections and pages and improved existing design.",
      "Reworked page layouts, navigation flows, and the visual theme to make the store easier to use.",
      "Worked directly with the founder to translate requirements and brand into design decisions.",
      "Applied UX-driven content strategy and on-page optimization to improve usability and conversion.",
    ],
    year: "2025–2026 (Oct 2025–Jan 2026)", category: "Web Development",
    role: "Technical Intern at Kshipani Tech Ventures Pvt. Ltd. Built on the founder's base store, adding sections and pages and handling UI/UX design and theme customization.",
    techStack: ["Shopify", "Theme customization"],
    tags: ["Shopify", "E-commerce", "UI/UX Design", "Theme Customization", "Content Strategy", "Conversion Optimization", "Client Project", "Internship"],
    links: [{ label: "Live Site", href: "https://velvory.co.in" }],
    imageDesktop: "/images/work/Velvory_D.webp", imageMobile: "/images/work/Velvory_M.webp",
    gradient: g("#1a1a1a", "#6b21a8", "#d20c0c"), tint: "#f3e8ff", gallery: gallery("Velvory1.webp", "velvory2.webp", "velvory3.webp"),
  },
  {
    id: "algorithm-visualizer",
    title: "Graph Algorithm Visualizer",
    mobileTitle: "Algorithm Visualizer",
    hook: "Build a graph and watch BFS, DFS, Prim's, and Kruskal's run step by step.",
    description: "A browser-based learning tool for graph algorithms, with live animation, undo/redo, and cloud saving so graphs persist across sessions.",
    highlights: [
      "Built an interactive canvas to place nodes, create edges, and set weights, with touch support for mobile.",
      "Implemented BFS, DFS, Prim's MST, and Kruskal's MST as ES6 generator functions that yield step objects.",
      "Added adjustable step animation, color-coded algorithm states, and a live step log.",
      "Built undo/redo history with Ctrl+Z / Ctrl+Y on a useReducer state store.",
      "Added Supabase authentication and row-level security for private cloud save and load.",
    ],
    year: "2025", category: "Full Stack",
    role: "Sole developer. Designed and built the full app, from the algorithm engine through UI and cloud persistence.",
    techStack: ["React 19", "TypeScript", "Vite", "Tailwind CSS", "shadcn/ui", "Radix UI", "Framer Motion", "Supabase", "PostgreSQL", "Supabase Auth", "React Context", "useReducer", "React Router", "Vercel"],
    tags: ["Graph Algorithms", "Data Structures", "Visualization", "React", "TypeScript", "Supabase", "Education", "BFS", "DFS", "MST"],
    links: [
      { label: "Live Demo", href: "https://graphvisualizer-y8us.vercel.app/" },
      { label: "GitHub", href: "https://github.com/Hrithik875/Graph-Algorithm-Visualizer" },
    ],
    imageDesktop: "/images/work/Algorithm_Visualizer_D.webp", imageMobile: "/images/work/Algorithm_Visualizer_M.webp",
    gradient: g("#d9a07e", "#8a5a44", "#2a1812"), tint: "#fbf5f3", gallery: gallery("ALGOVISUALIZER1.webp", "ALGOVISUALIZER2.mp4"),
  },
];