/** Our legal notes rule this word out. The prompt asks for it too; this is the safety net. */
export const careful = (text: string) =>
  text.trim()
    .replace(/\s*\((?:facts?|points?|winners?|lines?) \d+(?:(?:,| and) \d+)*\)/gi, "") // our own numbering, which the user never sees
    .replace(/\b(e)ligible ((?:R&D |investment )?(?:costs?|expenses|activities|projects?))\b/gi, (_, e: string, what: string) => `${e === "E" ? "F" : "f"}undable ${what}`)
    .replace(/\ban eligible (countr|law|region)/gi, "an accepted $1")
    .replace(/\beligibility (conditions?|criteria|rules?)\b/gi, "$1")
    .replace(/\ban eligible\b/gi, "a possibly fitting")
    // Before a noun: "one eligible law", "the eligible list".
    .replace(/\beligible (?=(?!(?:in|for|to|if|but|only|as|and|or|when|because|under|with|at|on|once|unless|since|while|even|is|are|by|from|due|based|given|provided|though|although|here|now|today|yet)\b)[a-z])/gi, "accepted ")
    .replace(/\bineligible\b/gi, "not accepted")
    .replace(/\beligible\b/gi, "a possible fit")
    .replace(/\beligibility\b/gi, (word) => (word[0] === "E" ? "Fit" : "fit"));
