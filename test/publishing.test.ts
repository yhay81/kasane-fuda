import { describe, expect, it } from "vitest";

import packageJson from "../package.json?raw";
import robots from "../public/robots.txt?raw";
import sitemap from "../public/sitemap.xml?raw";
import readme from "../README.md?raw";
import product from "../src/config/product.ts?raw";
import wrangler from "../wrangler.jsonc?raw";

describe("publishing contract", () => {
  it("uses the product yhay81.com subdomain as the only production origin", () => {
    for (const content of [product, wrangler, packageJson, robots, sitemap, readme]) {
      expect(content).toContain("kasane-fuda.yhay81.com");
      expect(content).not.toContain("yusuke8h.workers.dev");
    }
    expect(wrangler).toContain('"workers_dev": false');
    expect(wrangler).toContain('"custom_domain": true');
    expect(wrangler).toContain('"binding": "DB"');
  });

  it("keeps shared cards and management URLs out of discovery", () => {
    expect(robots).toContain("Disallow: /cards/");
    expect(robots).toContain("Disallow: /manage/");
    expect(sitemap).not.toContain("/cards/");
    expect(sitemap).not.toContain("/manage/");
  });
});
