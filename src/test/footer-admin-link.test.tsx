import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("@tanstack/react-router", () => ({
  useLocation: ({ select }: { select: (l: { pathname: string }) => string }) =>
    select({ pathname }),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const { Footer } = await import("@/components/site/Footer");

describe("Footer admin link", () => {
  for (const path of ["/", "/pl", "/et/bands", "/de/about", "/no"]) {
    it(`is present, points to /admin and has rel=nofollow on ${path}`, () => {
      pathname = path;
      const { unmount } = render(<Footer />);
      const link = screen.getByRole("link", { name: "Admin" });
      expect(link.getAttribute("href")).toBe("/admin");
      expect(link.getAttribute("rel")).toBe("nofollow");
      unmount();
    });
  }
});
