// One identity per option, identical on the big screen and on every phone.
// Letter + colour, so nobody depends on colour alone.
export const OPTION_STYLE = [
  { letter: "أ", solid: "bg-[#0B63B0]", soft: "bg-[#0B63B0]/15" },
  { letter: "ب", solid: "bg-[#B8430F]", soft: "bg-[#B8430F]/15" },
  { letter: "ج", solid: "bg-[#0B7560]", soft: "bg-[#0B7560]/15" },
  { letter: "د", solid: "bg-[#6B46B8]", soft: "bg-[#6B46B8]/15" },
  { letter: "هـ", solid: "bg-[#8A2C62]", soft: "bg-[#8A2C62]/15" },
  { letter: "و", solid: "bg-[#4A5A68]", soft: "bg-[#4A5A68]/15" },
];
export const optionStyle = (i: number) => OPTION_STYLE[i % OPTION_STYLE.length];
export const MEMORY_MS = 9000;
