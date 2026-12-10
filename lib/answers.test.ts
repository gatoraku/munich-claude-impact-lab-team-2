import { expect, test } from "bun:test";
import aware7 from "../app/components/saved/aware7-de.json";
import { answerDetails, answersFrom, type Answers } from "./answers";

test("answers survive the way into a profile and back", () => {
  for (const a of [
    { started: "no", group: "yes", deMinimis: "yes", deMinimisAmount: "50,000" },
    { started: "unsure", group: "unsure", deMinimis: "unsure", deMinimisAmount: "" },
    { started: "yes", group: "no", deMinimis: "yes", deMinimisAmount: "" },
  ] as Answers[]) expect(answersFrom(answerDetails(a, "Consulting"))).toEqual(a);
});
test("a saved result brings back its four answers, and older topic names still work", () => {
  expect(answersFrom(aware7.profile.details)).toEqual({ started: "no", group: "no", deMinimis: "no", deMinimisAmount: "" });
  expect(answersFrom([{ topic: "Project already started", detail: "Yes" }]).started).toBe("yes");
  expect(answersFrom(undefined)).toEqual({ started: "", group: "", deMinimis: "", deMinimisAmount: "" });
});
