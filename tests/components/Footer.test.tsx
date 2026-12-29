import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Footer } from "@/components/Footer";

vi.mock("@/context/IntroContext", () => ({ useIntro: () => ({ introDone: true }) }));

describe("Footer Component", () => {
  it("renders the brand name", () => {
    render(<Footer />);
    expect(screen.getByText("Hrithik")).toBeInTheDocument();
  });

  it("renders navigation and social links", () => {
    render(<Footer />);
    for (const name of [/^Work$/, /^Experience$/, /^About$/, /GitHub/, /LinkedIn/]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }
  });
});
