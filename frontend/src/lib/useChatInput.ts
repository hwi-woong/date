import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

/**
 * 한글 입력 중(조합 중) 보내기를 눌러도 글자가 깨지거나 남지 않는 입력창.
 * - 조합 중에 보내기 → 조합이 끝난 뒤 완성된 글자로 보냄
 * - 보낸 직후 키보드가 마지막 글자를 다시 넣는 경우 무시
 */
export function useChatInput(onSend: (text: string) => unknown) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const pending = useRef(false);
  const sent = useRef<{ text: string; at: number } | null>(null);

  const fire = () => {
    const t = (ref.current?.value ?? text).trim();
    if (!t) return;
    sent.current = { text: t, at: Date.now() };
    setText("");
    onSend(t);
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (composing.current) {
      pending.current = true; // 조합이 끝나면 보냄
      return;
    }
    fire();
  };

  const inputProps = {
    ref,
    value: text,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      const s = sent.current;
      // 보낸 직후 빈 입력창에 들어온 마지막 글자 찌꺼기는 버림
      if (s && Date.now() - s.at < 400 && v && s.text.endsWith(v)) return setText("");
      sent.current = null;
      setText(v);
    },
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: () => {
      composing.current = false;
      if (pending.current) {
        pending.current = false;
        setTimeout(fire, 0);
      }
    },
  };

  return { text, setText, submit, inputProps };
}
