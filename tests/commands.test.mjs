import assert from "node:assert/strict";
import test from "node:test";

import { runShellCommand } from "../src/commands.ts";
import { directAnswer } from "../src/faq.ts";
import { PROFILE } from "../src/profile.ts";
import { applyTheme } from "../src/themes.ts";

test("a listed theme name can be entered as a command", async () => {
  const themes = [];
  const output = [];
  const ctx = {
    term: { println: (text) => output.push(text) },
    applyThemeAndTitle(name) {
      themes.push(name);
      return true;
    },
  };

  await runShellCommand(ctx, "dracula");
  await runShellCommand(ctx, "theme MATRIX");
  assert.deepEqual(themes, ["dracula", "matrix"], output.join("\n"));
});

test("theme names are restricted to the displayed palette", () => {
  assert.equal(applyTheme("constructor"), false);
});

test("whoami, about and chat provide consistent, distinct introductions", async () => {
  const blocks = [];
  const ctx = { term: { printBlock: text => blocks.push(text) } };
  await runShellCommand(ctx, "whoami");
  await runShellCommand(ctx, "about");
  const [bio, about] = blocks;
  assert.ok(bio.startsWith("I’m " + PROFILE.fullName));
  assert.ok(bio.includes(PROFILE.location));
  assert.match(bio, /applied AI and backend engineer/);
  assert.match(bio, /compliance review application at Virtual Gold/);
  assert.match(bio, /café racer/);
  assert.match(about, /compliance review application/);
  assert.match(about, /OPT.*Applied AI Engineer/s);
  const chat = directAnswer("Who is Sanjay?");
  assert.ok(chat.startsWith(PROFILE.fullName + " is"));
  assert.ok(chat.includes(PROFILE.currentFocus));
  assert.equal(directAnswer("Who is Sanjay working for?"), undefined);
});
