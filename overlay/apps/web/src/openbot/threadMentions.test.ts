import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  linkThreadMentions,
  mentionLabel,
  mentionTrigger,
  splitThreadLinks,
} from "./threadMentions";

const ref = (id: string, environment = "mac") => ({
  environmentId: EnvironmentId.make(environment),
  threadId: ThreadId.make(id),
});

describe("thread mentions", () => {
  it("finds the @ word at the caret, but not an email address", () => {
    expect(mentionTrigger("see @Fix", 8)).toEqual({ start: 4, query: "Fix" });
    expect(mentionTrigger("@", 1)).toEqual({ start: 0, query: "" });
    expect(mentionTrigger("me@example", 10)).toBeNull();
    expect(mentionTrigger("@Fix it", 7)).toBeNull();
  });

  it("links whole titles, the longest first", () => {
    const mentions = new Map([
      ["Fix login", ref("a")],
      ["Fix login page", ref("b", "vps")],
    ]);
    expect(linkThreadMentions("@Fix login page, then @Fix login. Not @Fix logins", mentions)).toBe(
      "[Fix login page](t3-thread://v2/vps/b), then [Fix login](t3-thread://v2/mac/a). Not @Fix logins",
    );
  });

  it("numbers a second thread with the same title", () => {
    const mentions = new Map([["Review", ref("a")]]);
    expect(mentionLabel("Review", ref("a"), mentions)).toBe("Review");
    expect(mentionLabel("Review", ref("b"), mentions)).toBe("Review (2)");
  });

  it("reads its own links back, with titles that hold Markdown", () => {
    const sent = linkThreadMentions("Read @a [b] *c*\nplease", new Map([["a [b] *c*", ref("x")]]));
    const parts = splitThreadLinks(sent);
    expect(parts.map((part) => ("text" in part ? part.text : part.link.threadId))).toEqual([
      "Read ",
      "x",
      "\nplease",
    ]);
    expect(parts[1]).toMatchObject({ label: "a [b] *c*" });
  });
});
