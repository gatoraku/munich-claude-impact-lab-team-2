// Words for "Ask the office" in more languages. German and English are in lib/ask-office.ts.
export type MoreLanguage = "fr" | "it" | "es";
interface Words {
  subject: (id: string | null) => string; hello: string; intro: (one: boolean) => string;
  says: string; could: string; lower: string; proof: string; thanks: string; bye: string; name: string; open: string; close: string;
}
export const WORDS: Record<MoreLanguage, Words> = {
  fr: {
    subject: (id) => `Objet : question d'un soumissionnaire${id ? ` sur l'avis ${id}` : ""}`, hello: "Madame, Monsieur,",
    intro: (one) => `Nous envisageons de déposer une offre et avons ${one ? "une question" : "quelques questions"} sur les exigences posées aux soumissionnaires.`,
    says: "L'avis indique :", could: "Serait-il possible", lower: "Serait-il possible de fixer une exigence moins élevée ou d'accepter une autre preuve ?",
    proof: "Quelles autres preuves équivalentes acceptez-vous ?", thanks: "Nous vous remercions de votre réponse.", bye: "Cordialement", name: "[Nom de l'entreprise]", open: "« ", close: " »",
  },
  it: {
    subject: (id) => `Oggetto: domanda di un offerente${id ? ` sull'avviso ${id}` : ""}`, hello: "Gentili Signore e Signori,",
    intro: (one) => `stiamo valutando di presentare un'offerta e abbiamo ${one ? "una domanda" : "alcune domande"} sui requisiti per gli offerenti.`,
    says: "L'avviso indica:", could: "Sarebbe possibile", lower: "Sarebbe possibile prevedere un requisito meno elevato o accettare un'altra prova?",
    proof: "Quali altre prove equivalenti accettate?", thanks: "Vi ringraziamo per la risposta.", bye: "Cordiali saluti", name: "[Nome dell'impresa]", open: "«", close: "»",
  },
  es: {
    subject: (id) => `Asunto: pregunta de un licitador${id ? ` sobre el anuncio ${id}` : ""}`, hello: "Estimados señores y señoras:",
    intro: (one) => `Estamos estudiando presentar una oferta y tenemos ${one ? "una pregunta" : "algunas preguntas"} sobre los requisitos para los licitadores.`,
    says: "El anuncio dice:", could: "¿Sería posible", lower: "¿Sería posible fijar un requisito menor o aceptar otra prueba?",
    proof: "¿Qué otras pruebas equivalentes aceptan?", thanks: "Muchas gracias por su respuesta.", bye: "Atentamente", name: "[Nombre de la empresa]", open: "«", close: "»",
  },
};

/** The fairer rules of our saved office checks, by their English text. Anything else gets the general question. */
export const SUGGESTIONS: Record<string, Record<MoreLanguage, string>> = {
  "Accept comparable penetration tests for any client with similar security needs.": {
    fr: "d'accepter des tests d'intrusion comparables pour tout client ayant des besoins de sécurité similaires", it: "accettare test di penetrazione comparabili per qualsiasi cliente con esigenze di sicurezza simili", es: "aceptar pruebas de penetración comparables para cualquier cliente con necesidades de seguridad similares",
  },
  "Accept proof of English skills of the staff instead of an English project.": {
    fr: "d'accepter une preuve des compétences en anglais du personnel au lieu d'un projet en anglais", it: "accettare una prova delle competenze in inglese del personale invece di un progetto in inglese", es: "aceptar una prueba de los conocimientos de inglés del personal en lugar de un proyecto en inglés",
  },
  "Accept references from the last five years.": {
    fr: "d'accepter des références des cinq dernières années", it: "accettare referenze degli ultimi cinque anni", es: "aceptar referencias de los últimos cinco años",
  },
  "Lower the yearly turnover to a value linked to the expected call-off volume.": {
    fr: "de réduire le chiffre d'affaires annuel exigé à un montant lié au volume de commandes prévu", it: "ridurre il fatturato annuo richiesto a un valore legato al volume di ordini previsto", es: "reducir el volumen de negocios anual exigido a un importe vinculado al volumen de pedidos previsto",
  },
  "Accept projects in German language performed anywhere in the EU.": {
    fr: "d'accepter des projets en langue allemande réalisés n'importe où dans l'UE", it: "accettare progetti in lingua tedesca svolti ovunque nell'UE", es: "aceptar proyectos en alemán realizados en cualquier lugar de la UE",
  },
  "Accept a binding promise to take out the cover by contract start.": {
    fr: "d'accepter un engagement ferme de souscrire l'assurance avant le début du contrat", it: "accettare un impegno vincolante a stipulare la copertura entro l'inizio del contratto", es: "aceptar un compromiso vinculante de contratar la cobertura antes del inicio del contrato",
  },
  "Lower the staff number to fit the project team, or ask for named key staff instead.": {
    fr: "de réduire l'effectif exigé à la taille de l'équipe du projet, ou de demander plutôt des personnes clés nommément désignées", it: "ridurre il numero di addetti richiesto in base al gruppo di progetto, o chiedere invece figure chiave indicate per nome", es: "reducir el número de empleados exigido al tamaño del equipo del proyecto, o pedir en su lugar personas clave con nombre",
  },
  "Lower the sums to fit the risk and accept proof of cover by contract start.": {
    fr: "de réduire les montants en fonction du risque et d'accepter la preuve de l'assurance au début du contrat", it: "ridurre gli importi in base al rischio e accettare la prova della copertura all'inizio del contratto", es: "reducir los importes según el riesgo y aceptar la prueba de la cobertura al inicio del contrato",
  },
};
