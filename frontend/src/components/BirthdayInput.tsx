/** 생일 (월·일) 고르기. 값은 "MM-DD" 또는 "" */
export default function BirthdayInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [m, d] = value ? value.split("-") : ["", ""];
  const daysIn = m ? new Date(2024, +m, 0).getDate() : 31; // 2월 29일 허용
  const set = (month: string, day: string) => {
    if (!month || !day) return onChange(month || day ? `${month || "00"}-${day || "00"}` : "");
    const maxDay = new Date(2024, +month, 0).getDate();
    onChange(`${month}-${String(Math.min(+day, maxDay)).padStart(2, "0")}`);
  };
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="birthday-input">
      <select value={m === "00" ? "" : m} onChange={(e) => set(e.target.value, d === "00" ? "" : d)} aria-label="생일 월">
        <option value="">월</option>
        {Array.from({ length: 12 }, (_, i) => (
          <option key={i} value={pad(i + 1)}>{i + 1}월</option>
        ))}
      </select>
      <select value={d === "00" ? "" : d} onChange={(e) => set(m === "00" ? "" : m, e.target.value)} aria-label="생일 일">
        <option value="">일</option>
        {Array.from({ length: daysIn }, (_, i) => (
          <option key={i} value={pad(i + 1)}>{i + 1}일</option>
        ))}
      </select>
      {value && (
        <button type="button" className="link-btn muted" onClick={() => onChange("")}>지우기</button>
      )}
    </div>
  );
}
