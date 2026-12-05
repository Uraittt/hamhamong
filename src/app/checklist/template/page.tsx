import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import TemplateEditor from "@/components/TemplateEditor";

export const metadata: Metadata = { title: "기본 준비물 편집 · 햄하몽" };

export default function ChecklistTemplatePage() {
  return (
    <>
      <PageHeader title="기본 준비물 편집" backHref="/checklist" />
      <main className="px-5 pb-8">
        <TemplateEditor />
      </main>
    </>
  );
}
