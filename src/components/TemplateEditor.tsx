"use client";

import { useState } from "react";
import type { ChecklistTemplate } from "@/types/trip";
import TemplateItemRow from "@/components/TemplateItemRow";
import {
  canEdit,
  getChecklistTemplate,
  resetChecklistTemplate,
  saveChecklistTemplate,
  useAppData,
} from "@/lib/storage";

type SectionKey = keyof ChecklistTemplate;

const SECTIONS: { key: SectionKey; icon: string; title: string }[] = [
  { key: "overseas", icon: "✈️", title: "해외 여행만" },
  { key: "domestic", icon: "🏠", title: "국내 여행만" },
  { key: "common", icon: "🧳", title: "모든 여행 공통" },
];

const sectionTitle = (key: SectionKey) => SECTIONS.find((s) => s.key === key)!.title;

// 기본 준비물 편집 화면: 해외만 / 국내만 / 공통 세 묶음
export default function TemplateEditor() {
  const data = useAppData();
  const [drafts, setDrafts] = useState<Record<SectionKey, string>>({ overseas: "", domestic: "", common: "" });
  const [notice, setNotice] = useState<{ key: SectionKey; text: string } | null>(null);

  if (!data) return null;
  const template = getChecklistTemplate(data);
  const customized = data.checklistTemplate !== undefined;

  // 이미 어느 묶음에든 있으면 그 묶음 이름 (같은 준비물이 두 번 들어가지 않게)
  const whereIs = (text: string, except?: { key: SectionKey; index: number }) =>
    SECTIONS.find(({ key }) =>
      template[key].some((t, i) => t === text && !(except && except.key === key && except.index === i)),
    )?.key;

  const update = (key: SectionKey, items: string[]) => saveChecklistTemplate({ ...template, [key]: items });

  const handleAdd = (key: SectionKey) => (e: React.FormEvent) => {
    e.preventDefault();
    const text = drafts[key].trim();
    if (text === "") return;
    const found = whereIs(text);
    if (found) {
      setNotice({ key, text: `'${text}'은(는) 이미 '${sectionTitle(found)}'에 있어요.` });
      return;
    }
    update(key, [...template[key], text]);
    setDrafts((d) => ({ ...d, [key]: "" }));
    setNotice(null);
  };

  const handleReset = () => {
    if (canEdit() && window.confirm("기본 준비물을 처음 목록으로 되돌릴까요?\n고친 내용은 사라지지만, 이미 만든 여행의 준비물은 그대로예요.")) {
      resetChecklistTemplate();
      setNotice(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[15px] leading-relaxed text-ink-muted">
        준비물 탭에서 <strong className="font-semibold text-ink">[기본 준비물 불러오기]</strong>를 누르면 이 목록이
        들어가요. 이미 만든 여행의 준비물은 바뀌지 않아요. 이름을 누르면 바로 고칠 수 있어요.
      </p>

      {SECTIONS.map(({ key, icon, title }) => (
        <section
          key={key}
          aria-labelledby={`tpl-${key}`}
          className="rounded-3xl bg-white p-4 shadow-[0_2px_12px_rgba(24,119,192,0.06)]"
        >
          <h2 id={`tpl-${key}`} className="mb-1 text-base font-bold">
            <span aria-hidden>{icon}</span> {title}{" "}
            <span className="font-normal text-ink-muted">({template[key].length})</span>
          </h2>
          {template[key].length === 0 ? (
            <p className="py-2 text-sm text-ink-muted">비어 있어요.</p>
          ) : (
            <ul className="divide-y divide-line">
              {template[key].map((text, index) => (
                <TemplateItemRow
                  // 이름이 바뀌면 줄을 새로 그림
                  key={`${index}-${text}`}
                  text={text}
                  onRename={(next) => {
                    const found = whereIs(next, { key, index });
                    if (found) {
                      setNotice({ key, text: `'${next}'은(는) 이미 '${sectionTitle(found)}'에 있어요.` });
                      return;
                    }
                    update(key, template[key].map((t, i) => (i === index ? next : t)));
                    setNotice(null);
                  }}
                  onRemove={() => update(key, template[key].filter((_, i) => i !== index))}
                />
              ))}
            </ul>
          )}

          <form onSubmit={handleAdd(key)} className="mt-3 flex gap-2">
            <input
              aria-label={`${title}에 추가할 준비물`}
              value={drafts[key]}
              onChange={(e) => {
                setDrafts((d) => ({ ...d, [key]: e.target.value }));
                if (notice?.key === key) setNotice(null);
              }}
              placeholder="추가할 준비물"
              maxLength={40}
              enterKeyHint="done"
              className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-white px-4 text-base outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft"
            />
            <button
              type="submit"
              disabled={drafts[key].trim() === ""}
              className="h-12 shrink-0 rounded-2xl bg-sky-deep px-4 text-base font-semibold text-white disabled:opacity-40"
            >
              추가
            </button>
          </form>
          {notice?.key === key && (
            <p role="alert" className="mt-2 text-sm font-medium text-red-500">
              {notice.text}
            </p>
          )}
        </section>
      ))}

      {customized && (
        <button
          type="button"
          onClick={handleReset}
          className="h-12 w-full rounded-2xl border border-line bg-white text-base font-semibold text-ink-muted active:bg-sky-soft"
        >
          처음 목록으로 되돌리기
        </button>
      )}
    </div>
  );
}
