import { expect, test } from "bun:test";
import { careful } from "./wording";

test.each([
  ["You are eligible.", "You are a possible fit."],
  ["Eligibility needs a check.", "Fit needs a check."],
  ["The exact eligible list is not given.", "The exact accepted list is not given."],
  ["Wages are eligible costs.", "Wages are fundable costs."],
  ["A firm is eligible for this call.", "A firm is a possible fit for this call."],
  ["Eligible R&D costs, such as wages", "Fundable R&D costs, such as wages"],
  ["Applicant must be from an eligible country", "Applicant must be from an accepted country"],
  ["The work fits (fact 3).", "The work fits."],
])("%s", (before, after) => expect(careful(before)).toBe(after));
