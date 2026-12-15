import type { CSSProperties } from "react";

export const ACCENT = "#f2490f"; // the orange cursor / accent square

export type GalleryBlock = {
  /** real image (put files in /public/work/...). Falls back to `bg` colour/gradient */
  src?: string;
  bg: string;
  /** width / height */
  ratio: number;
  /** padding (css) around the image, on top of `frame` */
  pad?: string;
  /** background of the strip the image sits on */
  frame?: string;
};

export type Project = {
  id: string;
  title: string;
  category: string;
  year: string;
  description: string;
  client: string;
  industry: string;
  /** Responsive cover art. The gradient is used when an image variant is missing. */
  imageDesktop?: string;
  imageMobile?: string;
  gradient: string;
  /** background of the desktop detail panel (left) */
  tint: string;
  /** optional: detail panel background in DARK theme (default: tint mixed into near-black) */
  tintDark?: string;
  gallery: GalleryBlock[];
};

export function coverImageVars(project: Project): CSSProperties {
  return {
    "--work-cover-desktop": project.imageDesktop ? `url("${project.imageDesktop}")` : project.gradient,
    "--work-cover-mobile": project.imageMobile ? `url("${project.imageMobile}")` : project.gradient,
  } as CSSProperties;
}

const g = (a: string, b: string, c?: string) =>
  `linear-gradient(160deg, ${a} 0%, ${b} ${c ? "55%" : "100%"}${c ? `, ${c} 100%` : ""})`;

const gallery = (a: string, b: string): GalleryBlock[] => [
  { bg: g(a, b), ratio: 1.1 },
  { bg: "#f4f6f8", ratio: 1.55, pad: "6%", frame: "#dcdcdc" },
  { bg: g(b, a), ratio: 1.4 },
  { bg: "#ffffff", ratio: 1.25, pad: "8%", frame: "#cfcfcf" },
  { bg: g(a, "#111111"), ratio: 1.35 },
  { bg: g("#efefef", b), ratio: 1.6, pad: "5%", frame: "#e6e6e6" },
];

/** ORDER MATTERS: this is the order of the wheel. Replace with your own projects. */
export const PROJECTS: Project[] = [
  {
    id: "chat-artify",
    title: "Chat Artify",
    category: "Mobile Application",
    year: "2025",
    description:
      "Project for an AI-powered chatbot platform that seamlessly integrates intelligent content creation using Midjourney and ChatGPT.",
    client: "Personal",
    industry: "Chat, Artificial Intelligence",
    imageDesktop: "/images/work/AI_ERP_D.webp",
    imageMobile: "/images/work/AI_ERP_M.webp",
    gradient: g("#0b2a73", "#d1308b", "#f4a73a"),
    tint: "#e6e4ff",
    gallery: gallery("#0b2a73", "#d1308b"),
  },
  {
    id: "runx-ring",
    title: "RunX Ring",
    category: "Mobile Application",
    year: "2025",
    description:
      "RunX Ring is a wearable fitness tracker worn on your finger. It pairs with your smartphone or tablet via the RunX App, automatically tracking your daily activity and syncing the data in real time.",
    client: "NFT Passport",
    industry: "Blockchain, Health, Fitness",
    imageDesktop: "/images/work/Algorithm_Visualizer_D.webp",
    imageMobile: "/images/work/Algorithm_Visualizer_M.webp",
    gradient: g("#d9a07e", "#8a5a44", "#2a1812"),
    tint: "#fbf5f3",
    gallery: gallery("#d9a07e", "#2a1812"),
  },
  {
    id: "monster-chat",
    title: "Monster Chat App",
    category: "Mobile Application",
    year: "2021",
    description:
      "A playful messaging app with expressive reactions, fast threads and a calm, focused interface for everyday conversations.",
    client: "Monster Labs",
    industry: "Social, Messaging",
    imageDesktop: "/images/work/ArchGuide_D.webp",
    imageMobile: "/images/work/ArchGuide_M.webp",
    gradient: g("#0a0a0a", "#4b4f57", "#c9ccd2"),
    tint: "#eeeeee",
    gallery: gallery("#0a0a0a", "#8d939c"),
  },
  {
    id: "travala-travel",
    title: "Travala Travel",
    category: "Web Application",
    year: "2023",
    description:
      "A booking experience for flights and stays, designed around quick comparison and a clear path from search to checkout.",
    client: "Travala",
    industry: "Travel, Booking",
    imageDesktop: "/images/work/BMSCE_ACM_D.webp",
    imageMobile: "/images/work/BMSCE_ACM_M.webp",
    gradient: g("#4d58b0", "#8c7fb8", "#d9d0c4"),
    tint: "#e8ebff",
    gallery: gallery("#4d58b0", "#d9d0c4"),
  },
  {
    id: "hyundai-tc-motor",
    title: "Hyundai TC Motor",
    category: "Web Design",
    year: "2023",
    description:
      "A showroom-style website for an automotive dealer, with large imagery, model comparison and a streamlined test-drive flow.",
    client: "Hyundai TC Motor",
    industry: "Automotive",
    imageDesktop: "/images/work/FraudDetection_D.webp",
    imageMobile: "/images/work/FraudDetection_M.webp",
    gradient: g("#6f93b5", "#b9c2cb", "#555a60"),
    tint: "#e9eef3",
    gallery: gallery("#6f93b5", "#555a60"),
  },
  {
    id: "yamaha-revzone",
    title: "Yamaha Revzone",
    category: "Web Design",
    year: "2023",
    description:
      "A high-energy landing experience for a motorcycle community, built around bold type and night-time photography.",
    client: "Yamaha",
    industry: "Automotive, Community",
    imageDesktop: "/images/work/ICNEWS_D.webp",
    imageMobile: "/images/work/ICNEWS_M.webp",
    gradient: g("#07112b", "#1d3f9c", "#5b7fd8"),
    tint: "#e4e9f8",
    gallery: gallery("#07112b", "#5b7fd8"),
  },
  {
    id: "trip-social",
    title: "Trip.Social",
    category: "Web Design",
    year: "2023",
    description:
      "Trip.social is an experience booking platform for tours, day trips and travel services across Vietnam, Australia, New Zealand and Singapore. I redesigned the whole website, from the home page and destination pages to tour listings and booking. The goal was a cleaner, more inspiring way to discover local experiences and a smoother path from browsing to checkout, across three languages and on any screen.",
    client: "Trip Social",
    industry: "Travel, Social, Booking",
    imageDesktop: "/images/work/JustiBot_D.webp",
    imageMobile: "/images/work/JustiBot_M.webp",
    gradient: g("#cdb893", "#4a9aa3", "#1d5560"),
    tint: "#e3f4ff",
    gallery: gallery("#cdb893", "#1d5560"),
  },
  {
    id: "velvory",
    title: "Velvory",
    category: "Web Application",
    year: "2024",
    description:
      "A modern e-commerce and editorial showcase designed around rich imagery, tactile motion and fast product discovery.",
    client: "Velvory",
    industry: "E-Commerce, Design",
    imageDesktop: "/images/work/Velvory_D.webp",
    imageMobile: "/images/work/Velvory_M.webp",
    gradient: g("#1a1a1a", "#6b21a8", "#d20c0c"),
    tint: "#f3e8ff",
    gallery: gallery("#1a1a1a", "#6b21a8"),
  },
];
