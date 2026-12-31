/** Sets Quranic quotations ﴿…﴾ in a mushaf face, wherever they appear in content. */
export function RichText({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <>
      {children.split(/(﴿[^﴾]*﴾)/).map((part, i) =>
        part.startsWith("﴿") ? <span key={i} className="ayah">{part}</span> : part
      )}
    </>
  );
}

const plural = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

export const minutesAr = (n: number) => plural(n, "دقيقة واحدة", "دقيقتان", "دقائق", "دقيقة");
export const peopleAr = (n: number) => plural(n, "شخص واحد", "شخصان", "أشخاص", "شخصاً");
export const playersAr = (n: number) => plural(n, "مشارك واحد", "مشاركان", "مشاركين", "مشاركاً");
export const roundsAr = (n: number) => plural(n, "جولة واحدة", "جولتان", "جولات", "جولة");
export const pointsAr = (n: number) => (n === 0 ? "0 نقطة" : plural(n, "نقطة", "نقطتان", "نقاط", "نقطة"));
export const activitiesAr = (n: number) => plural(n, "نشاط واحد", "نشاطان", "أنشطة", "نشاطاً");
