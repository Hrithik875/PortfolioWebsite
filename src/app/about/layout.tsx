import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "About Hrithik, an AI/ML engineering student in Bengaluru, with photography, paintings, sketches and video edits.",
  alternates: { canonical: "/about" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
