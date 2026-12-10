import { useEffect, useState, type KeyboardEvent } from "react";
import { api } from "../lib/api";
import { cleanTag, DEFAULT_TAGS, MAX_TAGS, type Suggest } from "../lib/tags";

/** 해시태그 고르기: 추천·자주 쓴 태그를 누르거나 직접 입력 (Enter·쉼표·띄어쓰기로 추가) */
export default function TagInput({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const [composing, setComposing] = useState(false);
  const [used, setUsed] = useState<string[]>([]);

  useEffect(() => {
    api.get<Suggest>("/posts/suggest").then((s) => setUsed(s.tags.map((t) => t.tag))).catch(() => {});
  }, []);

  const add = (raw: string) => {
    const t = cleanTag(raw);
    setText("");
    if (!t || value.includes(t) || value.length >= MAX_TAGS) return;
    onChange([...value, t]);
  };
  const toggle = (t: string) => (value.includes(t) ? onChange(value.filter((x) => x !== t)) : add(t));

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (composing || e.nativeEvent.isComposing) return; // 한글 조합 중에는 무시
    if (e.key === "Enter" || e.key === "," || e.key === " ") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
  };

  const suggestions = [...used, ...DEFAULT_TAGS.filter((t) => !used.includes(t))].slice(0, 16);

  return (
    <div className="tag-input">
      <div className="tag-box">
        {value.map((t) => (
          <button type="button" key={t} className="tag-chip on" onClick={() => toggle(t)} aria-label={`#${t} 빼기`}>
            #{t} <span aria-hidden>✕</span>
          </button>
        ))}
        {value.length < MAX_TAGS && (
          <input
            value={text}
            placeholder={value.length ? "" : "#해시태그 입력"}
            onChange={(e) => {
              const v = e.target.value;
              // 쉼표·띄어쓰기가 들어오면 앞부분을 태그로 (휴대폰 키보드 대응)
              if (!composing && /[,\s]$/.test(v)) add(v);
              else setText(v);
            }}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={(e) => {
              setComposing(false);
              setText(e.currentTarget.value);
            }}
            onKeyDown={onKey}
            onBlur={() => text && add(text)}
            enterKeyHint="done"
            maxLength={21}
          />
        )}
      </div>
      <div className="tag-suggest">
        {suggestions.map((t) => (
          <button type="button" key={t} className={`tag-chip ${value.includes(t) ? "on" : ""}`} onClick={() => toggle(t)}>
            #{t}
          </button>
        ))}
      </div>
    </div>
  );
}
