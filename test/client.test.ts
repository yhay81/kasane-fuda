import { describe, expect, it } from "vitest";

import builder from "../public/builder.js?raw";
import card from "../public/card.js?raw";
import common from "../public/common.js?raw";
import manage from "../public/manage.js?raw";

describe("client safety and product flow", () => {
  it("compares visitor lists in the browser without HTML injection", () => {
    expect(card).toContain("visitorGive");
    expect(card).toContain("mutual_match_found");
    expect(card).toContain("textContent");
    expect(card).not.toContain("innerHTML");
    expect(builder).not.toContain("innerHTML");
  });

  it("keeps the owner token in the fragment and anonymous identity on-device", () => {
    expect(manage).toContain("location.hash.slice(1)");
    expect(manage).toContain('"x-owner-token"');
    expect(common).toContain("localStorage");
    expect(common).not.toContain("document.cookie");
  });
});
