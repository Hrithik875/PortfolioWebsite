import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Experience",
  description: "Internships, research and technical leadership: HPE, Samsung PRISM, Kshipani Tech Ventures and the BMSCE ACM Student Chapter.",
  alternates: { canonical: "/experience" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
