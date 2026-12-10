// Finds saved English notices for a purpose in the user's own words, best fit first. No network, no Claude.
// The German search in ted.ts looks for German words, so it found nothing for "cyber security" in UK notices.
import type { Tender } from "./types";

/** [when the purpose is about this (English or German), words a fitting notice uses, product codes (CPV) that mean this] */
type Subject = [when: RegExp, words: RegExp, cpv: string[]];

const SUBJECTS: Subject[] = [
  // Security and IT, narrow subjects first
  [/pen(etration)?s?[ -]?test|ethical hack|red team/i, /pen(etration)?[ -]?test\w*|red team\w*|security test\w*|vulnerability (assess|scan|manage|test)\w*|IT health check/i, ["72820000", "72254000"]],
  [/cyber|\b(it|information|network|data)[ -]security|it-?sicherheit|informationssicherheit|\bsiem\b|\bsoc\b|27001|incident response|pen(etration)?s?[ -]?test/i, /cyber[ -]?(security|essentials|resilien\w*|attack\w*)?|information security|IT security|network security|\bSIEM\b|security operations cent\w+|managed detection|firewalls?|endpoint (protection|security)|anti-?virus/i, ["48730000", "48760000", "72212730", "72212760"]],
  [/web ?-?(site|seite|design|dev|portal|entwick)|homepage|\bcms\b|content management|wordpress|drupal/i, /web ?sites?|web (design|development|portal|platform|services)|content management|\bCMS\b|intranet/i, ["72413000", "72415000", "72212220", "72420000"]],
  [/\bapps?\b|mobile app/i, /mobile app\w*|\bapps?\b|application development/i, ["72212210", "48219100"]],
  [/software ?-?(dev|eng|entwick)|develop\w* (\w+ ){0,3}(software|apps?|application|platform)|(custom|bespoke) software|individualsoftware|programmier/i,
    /software (development|engineering|design)|bespoke (software|application|system)\w*|(application|web ?site|web|app|digital|platform|portal|database|system) (design and |build and )?(development|build)|digital (development|delivery|product)|develop\w*[^.|]{0,40}\b(software|platform|portal|web ?site|app|application|digital)\b|(software|web|application|app) developers?|software or hardware engineering|application programming services|web platform development/i, ["72200000", "72210000", "72211000", "72212000", "72230000", "72240000", "72262000"]],
  [/artificial intelligence|machine learning|\b(ai|ki|llms?)\b|künstliche intelligenz|chat ?-?bot/i, /\bAI\b|artificial intelligence|machine learning|chat ?bots?|language models?|\bLLMs?\b|automation/i, []],
  [/dashboard|business intelligence|data (warehouse|analy|platform|science|engineer)|datenanalyse|analytics/i, /dashboards?|business intelligence|data (warehouse|analy\w+|platform|science|engineering|management)|analytics/i, ["72316000", "48482000", "72330000"]],
  [/\bgis\b|geo-?(spatial|data|inform|daten)|mapping/i, /\bGIS\b|geographic information|geospatial|mapping/i, ["38221000", "48326000"]],
  [/cloud|hosting|kubernetes|devops|\b(aws|azure)\b|data cent|rechenzentrum/i, /cloud|hosting|hosted|data cent(re|er)s?|kubernetes|devops|azure|\bAWS\b/i, ["72415000", "72514000"]],
  [/service ?desk|help ?desk|it[ -]support|managed (it|service)|it[ -]betrieb|user support/i, /service desk|help ?desk|(IT|ICT) (support|managed)\w*( services?)?|managed (IT|ICT|service)\w*|ICT (services|support|infrastructure)\w*/i, ["72253000", "72250000", "72611000", "72610000", "72510000", "72511000", "50312000"]],
  [/\bw?lan\b|wi-?fi|netzwerk(technik|infra|betrieb)|network (infra|equip|eng|oper)|structured cabling/i, /network (infrastructure|equipment|services|refresh)|wi-?fi|\bLAN\b|\bWAN\b|structured cabling|switches/i, ["72700000", "72710000", "32420000"]],
  [/\berp\b|financ\w* (software|system)|accounting software|buchhaltungs?software/i, /\bERP\b|financ\w* (management )?(system|software)|accounting (system|software)/i, ["48440000", "48442000", "48451000"]],
  [/\bcrm\b|customer relationship/i, /\bCRM\b|customer relation\w* management/i, ["48445000"]],
  [/\bhr (software|system)|payroll|personalsoftware|time (tracking|recording)/i, /(human resources|HR|payroll|workforce|rostering)[^.|]{0,30}(system|software|platform)|HRIS/i, ["48450000"]],
  [/document management|\bdms\b|case management|dokumentenmanagement/i, /(document|records|case) management/i, ["48311000"]],
  [/(it|digital|technology)[ -]?(consult|strateg|beratung|transformation)|it project/i, /(IT|ICT|digital|technology) (consult\w+|strategy|transformation|advis\w+)|digital transformation|programme management/i, ["72220000", "72224000", "72246000"]],
  [/laptop|notebook|tablet|\bpcs?\b|hardware|endgeräte/i, /laptops?|chromebooks?|tablets?|end[ -]user devices|IT (hardware|equipment)|computer (hardware|equipment)/i, ["30200000", "30210000"]],
  // Learning and communication
  [/e-?learning|learning (platform|management)|lernplattform/i, /e-?learning|learning (management|platform|content)\w*|online (learning|training|course)\w*/i, ["48190000", "80420000"]],
  [/train(ing|er)?\b|\btrain (staff|employees|teams|people)|schulung|workshop|coaching|fortbildung|weiterbildung|courses?\b/i, /training|trainers?|courses?|coaching|apprentice\w*|workshops?|upskilling|learning and development/i, ["80500000", "80510000", "80530000", "80570000", "80531000"]],
  [/translat|übersetz|interpret(er|ing)|dolmetsch/i, /translat(ion|ions|ing|ors?)\b|interpreting|interpreters?|language (services|interpretation)/i, ["79530000", "79540000"]],
  [/graphic|grafik|brand|corporate design|\bux\b|user experience/i, /graphic design|branding|creative services|design services|user (research|experience)|service design|\bUX\b/i, ["79822500"]],
  [/marketing|advertis|campaign|kampagne|werbung|public relations|social media/i, /marketing|advertising|campaigns?|public relations|communications (agency|services|support)|social media/i, ["79340000", "79341000", "79416000"]],
  [/video|film|photo|foto/i, /videos?|film(s|ing)?\b|photograph\w+|audio ?visual/i, ["92111000", "79960000", "79961000"]],
  [/\bevents?\b|veranstaltung|conference|konferenz|exhibition|messe\b/i, /events?( management)?|conferences?|exhibitions?|festival/i, ["79950000", "79952000"]],
  [/(customer|staff|employee|public|opinion|online|citizen|resident|satisfaction) surveys?|umfrage|befragung|market research|marktforschung/i, /surveys?|market research|opinion (poll|research)\w*/i, ["79310000", "79320000", "79311000"]],
  [/evaluation|evaluier/i, /evaluation|impact (study|assessment)/i, []],
  [/\bprint|druckerei|druckleistung/i, /print(ing|ed)?( services| and mail\w*)?|signage/i, ["79810000", "79800000"]],
  [/legal (advice|service|counsel)|rechtsberatung|law firm/i, /legal (services?|advice|support|advis\w+)|solicitors?/i, ["79100000", "79110000"]],
  [/\baudit|accounting|accountan|wirtschaftsprüf/i, /audit(ing|ors?)?\b|accountan\w+/i, ["79210000", "79212000"]],
  [/recruit|personalgewinnung|temporary staff|zeitarbeit|staffing/i, /recruitment|temporary (staff|workers|agency)\w*|agency (staff|workers)|executive search/i, ["79600000", "79610000", "79620000"]],
  // Everyday services and supplies
  [/cleaning|reinigung|janitor/i, /cleaning|cleansing|cleaners?|janitorial/i, ["90910000", "90911000", "90919000"]],
  [/landscap|garden|grounds maintenance|grünpflege|grünfläche|gartenbau|landschaft|baumpflege|tree (care|surg|work)|mowing/i, /grounds? maintenance|landscap\w+|grass[ -]?cutting|garden\w*|tree (works?|surgery|services|maintenance|planting)|arboricultur\w+|horticultur\w+|soft landscaping/i, ["77300000", "77310000", "77340000", "77211000", "45112700", "71420000"]],
  [/cater|canteen|kantine|verpflegung|\bmeals?\b|\bfood\b/i, /catering|school meals|meals|food (service|supply|provision)\w*|caf(e|é)s?|refreshments/i, ["55500000", "55520000", "55523000", "55300000"]],
  [/security guard|guarding|wachdienst|sicherheitsdienst|bewachung/i, /security (guard\w*|services|officers|personnel)|manned guarding|stewarding/i, ["79710000", "79713000"]],
  [/waste|recycling|müll|abfall|entsorg/i, /waste|recycling|refuse|skip hire/i, ["90500000", "90510000"]],
  [/winterdienst|snow|gritting/i, /winter (maintenance|service)|gritting|snow/i, ["90620000"]],
  [/school ?bus|schülerbeförderung|passenger transport|personenbeförderung|\bbus (service|transport)|\btaxis?\b/i, /(school|passenger|home to school|SEND|community) transport\w*|bus services?|taxis?|minibus\w*|coach hire/i, ["60130000", "60112000", "60120000", "60170000"]],
  [/solar|photovolta|\bpv\b/i, /solar|photovoltaic\w*|\bPV\b/i, ["09331200", "45261215", "09332000"]],
  [/charging (station|point|infra)|ladeinfrastruktur|ladesäule/i, /(EV|electric vehicle) charg\w+|charge ?points?|charging (points?|infrastructure)/i, ["31158000"]],
  [/furniture|möbel/i, /furniture/i, ["39100000"]],
  [/heating|boiler|heat pump|wärmepumpe|heizung|\bhvac\b|plumb|sanitär/i, /heating|boilers?|heat pumps?|\bHVAC\b|plumbing|mechanical (services|and electrical)/i, ["45331000", "50720000", "42515000", "45330000"]],
  [/electric(al|ian) (install|work|service|test)|elektroinstall|elektriker/i, /electrical (works?|install\w+|testing|services|maintenance)|rewir\w+|lighting/i, ["45310000", "45311000", "71314100"]],
  [/roof|dach(decker|arbeit)/i, /roof\w*/i, ["45261000", "45260000"]],
  [/paint(ing|er)|maler/i, /painting|decorating|redecoration/i, ["45442100", "45440000"]],
  [/architect(s|ural|ure) ?(service|plan|for|firm|office)|architekt|building design/i, /architect(s|ural)?\b(?! data)|building design|multi-?disciplinary design/i, ["71200000", "71220000", "71221000"]],
  [/construct|\bbau(en|unternehmen|arbeiten)?\b|renovat|refurbish|sanierung|building work/i, /construction|refurbish\w+|renovation|building works|extension|remodel\w+/i, ["45210000", "45214000", "45453000", "45000000"]],
];

const FILLER = new Set(("about above also and any are for from have help into like more most need needs needed new our out over some such than that the their them they this through use using want wants with within would your " +
  "provide provides providing provision service services support supply contract contracts company companies business public sector tender tenders framework project projects solution solutions system systems work works general various " +
  "council authority government national local united kingdom british england scotland wales small large good best offer offering looking find des der die das und für von mit eine einer unternehmen dienstleistung dienstleistungen").split(" "));

const stem = (w: string) => w.toLowerCase().replace(/ies$/, "y").replace(/(?<=\w{4})(ings?|ers?|es|s)$/, "");
/** Do both titles name the same kind of work, such as cleaning? */
export const sameTrade = (a: string, b: string) => SUBJECTS.some(([, words]) => all(words, a).length > 0 && all(words, b).length > 0);
export const wordsOf = (s: string) => [...new Set((s.match(/\p{L}{3,}/gu) ?? []).filter((w) => !FILLER.has(w.toLowerCase())).map(stem))];

const codeStem = (code: string) => code.replace(/0+$/, "").padEnd(3, "0");
const hasCode = (codes: string[], wanted: string[]) => codes.some((c) => wanted.some((w) => c.startsWith(codeStem(w))));

interface Text { title: string; category: string; intro: string; body: string; words: Set<string>; introWords: Set<string> }
const texts = new WeakMap<Tender, Text>();
function textOf(t: Tender): Text {
  let x = texts.get(t);
  if (!x) {
    const body = t.descriptions.join(" | ");
    // "IT services: consulting, software development ..." names a whole group of contracts, not this one.
    const category = t.cpv[0]?.endsWith("000000") ? "" : (t.titleEn?.split(" – ")[1] ?? "");
    const intro = body.slice(0, 500);
    x = { title: t.title, category, intro, body, words: new Set(wordsOf(`${t.title} ${category}`)), introWords: new Set(wordsOf(intro)) };
    texts.set(t, x);
  }
  return x;
}

const counts = new WeakMap<Tender[], Map<string, number>>();
/** How rare a word is in our notices: rare words say what is wanted. */
function rarity(all: Tender[]): (word: string) => number {
  let seen = counts.get(all);
  if (!seen) {
    seen = new Map();
    for (const t of all) for (const w of new Set([...textOf(t).words, ...textOf(t).introWords])) seen.set(w, (seen.get(w) ?? 0) + 1);
    counts.set(all, seen);
  }
  return (w) => Math.log(all.length / (seen.get(w) ?? 1));
}

const GOODS = /licen[cs]es?\b|licensing|subscriptions?|renewal|\bsupply of\b|\bpurchase of\b|resellers?|replacement/i;
const WANTS_GOODS = /licen[cs]|lizenz|hardware|resell|\bsell|suppl|laptop|furniture|möbel|equipment|maintenance|landscap|clean/i;
/** Whole words only, so "app" is not found in "approach". */
const all = (re: RegExp, text: string) => [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${re.source})(?![\\p{L}\\p{N}])`, "giu"))].map((m) => m[0].trim()).filter((m) => m.length > 1);

export interface Hit { tender: Tender; matched: string[]; score: number }

/**
 * `matched` holds the notice's own words that fit, or its category. Returns nothing rather than unrelated notices.
 * With `wide`, notices that only mention the subject in their first lines count too. That list is for Claude to judge, not to show.
 */
export function searchEnglish(
  purpose: string, tenders: Tender[],
  { limit = 60, today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" }), wide = false }: { limit?: number; today?: string; wide?: boolean } = {},
): Hit[] {
  const wanted = purpose.slice(0, 600);
  const subjects = SUBJECTS.map((s) => ({ s, at: wanted.search(s[0]) })).filter((m) => m.at >= 0).sort((a, b) => a.at - b.at).slice(0, 3).map((m) => m.s);
  const rare = rarity(tenders);
  const own = wordsOf(wanted).filter((w) => !subjects.some((s) => s[0].test(w)));
  const hits = tenders.flatMap((tender): Hit[] => {
    if (tender.deadline <= today) return []; // a deadline today is often at noon
    const x = textOf(tender);
    const matched: string[] = [];
    let score = 0;
    subjects.forEach(([, words, cpv], i) => {
      const inTitle = all(words, x.title), inIntro = all(words, x.intro), mentions = inIntro.length ? all(words, x.body).length : 0;
      // The USA and Canada have no such codes. There the category name says the same.
      const main = tender.cpv.length ? hasCode(tender.cpv.slice(0, 1), cpv) : all(words, x.category).length > 0, other = hasCode(tender.cpv, cpv);
      if (!inTitle.length && !main && !(inIntro.length && (other || wide || mentions >= 4))) return;
      matched.push(...(inTitle.length ? inTitle : inIntro), ...(inTitle.length || inIntro.length ? [] : [x.category].filter(Boolean)));
      score += ((inTitle.length ? 10 : 0) + (main ? 7 : other ? 3 : 0) + (inIntro.length ? 3 : 0) + Math.min(3, mentions) / 2) * (1 - 0.25 * i);
    });
    const inTitle = own.filter((w) => x.words.has(w)), anywhere = own.filter((w) => x.words.has(w) || x.introWords.has(w));
    const weight = inTitle.reduce((s, w) => s + rare(w), 0) + 0.5 * anywhere.filter((w) => !inTitle.includes(w)).reduce((s, w) => s + rare(w), 0);
    // Without a known subject, the rarest words must carry the match: one in the title, and at least two in all if two were asked for.
    if (!subjects.length) {
      const key = [...own].sort((a, b) => rare(b) - rare(a)).slice(0, 2);
      if (!anywhere.some((w) => key.includes(w)) || (!wide && (!inTitle.length || anywhere.length < Math.min(2, own.length)))) return [];
      score = weight;
      const written = (w: string) => `${x.title} ${x.category} ${x.intro}`.match(new RegExp(`(?<!\\p{L})${w}\\p{L}*`, "iu"))?.[0] ?? w;
      matched.push(...anywhere.map(written));
    } else if (score) score += Math.min(4, 0.5 * weight);
    if (score && !WANTS_GOODS.test(wanted) && GOODS.test(x.title)) score *= 0.5;
    const unique = [...new Map(matched.map((m) => [m.toLowerCase(), m])).values()].slice(0, 5);
    return score > 0 ? [{ tender, matched: unique, score: Math.round(score * 10) / 10 }] : [];
  });
  return hits.sort((a, b) => b.score - a.score || b.tender.publishedAt.localeCompare(a.tender.publishedAt)).slice(0, limit);
}

/** Open notices in the same broad field, so Claude has a choice when few notices fit exactly. */
export function sameField(purpose: string, tenders: Tender[], today: string): Tender[] {
  const fields = new Set(SUBJECTS.filter((s) => s[0].test(purpose)).flatMap((s) => s[2]).map((c) => c.slice(0, 2)).map((c) => (c === "48" ? "72" : c)));
  return tenders.filter((t) => t.deadline > today && t.cpv.slice(0, 1).some((c) => fields.has(c.slice(0, 2))));
}
