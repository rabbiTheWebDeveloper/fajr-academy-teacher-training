/** Answers of the registration form (RegistrationForm.jsx) in short, readable form. */
const QURAN = { fluent: "শুদ্ধ ও সুন্দর", tajweed: "তাজবীদ ও মাখরাজসহ", hafez: "হাফেজ", basic: "মাঝারি" };
const ENGLISH = { basic: "বেসিক", good: "সাবলীল", fluent: "ফ্লুয়েন্ট" };

export const quranLabel = (v) => QURAN[v] || v || "";
export const englishLabel = (v) => ENGLISH[v] || v || "";
export const laptopLabel = (v) => (v === "yes" ? "আছে" : v === "no" ? "নেই" : v || "");
