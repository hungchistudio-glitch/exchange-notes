import { describe, expect, it } from "vitest";

import { borrowText } from "@/lib/motion/borrowText";

describe("borrowing React's text for an animation", () => {
  it("writes and gives back what it borrowed", () => {
    const node = document.createTextNode("bonjour");
    const borrowed = borrowText(node);
    expect(borrowed.write("b0nj#ur")).toBe(true);
    expect(node.nodeValue).toBe("b0nj#ur");
    borrowed.giveBack();
    expect(node.nodeValue).toBe("bonjour");
  });

  it("lets go once React has written a new word into the same node", () => {
    const node = document.createTextNode("bonjour");
    const borrowed = borrowText(node);
    borrowed.write("b0nj#ur");
    node.nodeValue = "hi"; // the next card
    expect(borrowed.write("bonj")).toBe(false);
    expect(node.nodeValue).toBe("hi");
    borrowed.giveBack();
    expect(node.nodeValue).toBe("hi");
  });
});
