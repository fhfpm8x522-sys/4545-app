const words = [
  "בןזונה",
  "בניזונות",
  "בתזונה",
  "זונה",
  "זונות",
  "זין",
  "זיינתי",
  "תזדיין",
  "תזדיינו",
  "מזדיין",
  "מזדיינת",
  "מניאק",
  "מניאקים",
  "כוסאמא",
  "כוסאמאשלך",
  "כוסאמק",
  "כוסעמק",
  "כוסאחותך",
  "שרמוטה",
  "שרמוטות",
  "חרא",
  "חארות",
  "בןכלב",
  "לךלעזאזל",
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "motherfucker",
  "كسامك",
  "ابنكلب",
  "شرموطة",
];
export const chatWarning =
  "ההודעה לא נשלחה. אפשר להתווכח על המשחק בלי לקלל. ערוך את ההודעה ונסה שוב.";
const gap = "[^א-תa-zء-ي]";
const terms = words.map((w) => [...w].map((c) => c + "+").join(gap + "*")).join("|");
const banned = new RegExp("(^|" + gap + ")([והבשלכ]?(" + terms + "))($|" + gap + ")", "u");
export function blockedChat(text) {
  return banned.test(
    String(text ?? "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[֑-ׇً-ٟ​-‏]/gu, ""),
  );
}
