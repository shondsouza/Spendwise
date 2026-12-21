import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";
import robots from "./robots";

describe("sitemap and robots (#30)", () => {
  it("#30: sitemap lists only public pages, no /dashboard routes", () => {
    const paths = sitemap().map((entry) => new URL(entry.url).pathname);
    expect(paths).toEqual(["/", "/auth/login", "/privacy"]);
  });

  it("#30: robots disallows the authenticated dashboard and the auth callback", () => {
    const rules = robots().rules;
    const list = Array.isArray(rules) ? rules : [rules];
    const disallow = list.flatMap((rule) =>
      rule.disallow === undefined ? [] : Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow]
    );
    expect(disallow).toEqual(expect.arrayContaining(["/dashboard", "/auth/callback"]));
  });
});
