import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resume",
  description: "Resume of Hrithik M: B.E. in AI and Machine Learning at BMSCE, internships, projects, skills and leadership.",
  alternates: { canonical: "/resume" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
