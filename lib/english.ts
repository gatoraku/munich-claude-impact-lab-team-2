import names from "@/data/english-names.json";

/**
 * Our own short English name for a German tender or programme, or its official title if we have none.
 * Server only: the list is too long for the browser. The official titles and texts are never changed.
 */
export const englishName = (item: { id: string; title: string }): string => (names as Record<string, string>)[item.id] ?? item.title;
