"use client";

import { Database, FileSearch, FolderOpen, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Input, useToast } from "@/components/ui";
import type { KnowledgeDoc } from "@/lib/types";

export default function KnowledgePage() {
  const { token } = useSession();
  const { push } = useToast();
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);

  const search = async (value: string, nextCategory = category) => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await api<{ docs: KnowledgeDoc[]; total: number }>(`/api/knowledge/search?q=${encodeURIComponent(value)}`, { token });
      setDocs(nextCategory === "all" ? data.docs : data.docs.filter((doc) => doc.category === nextCategory));
    } catch (err) {
      push("rose", "检索失败", err instanceof ApiError ? err.message : "");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void search("", "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const categories = [...new Set(docs.map((doc) => doc.category))];

  return (
    <AppShell
      title="本地知识库"
      subtitle="教研资料、评分标准与学情分析；检索只在本地演示数据内进行，不外发"
      actions={
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
          <Input
            className="!w-[260px] pl-8"
            placeholder="搜索：课程思政 / 评分标准 / 实验错误"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void search(query, "all");
            }}
          />
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" icon={FileSearch} loading={loading} onClick={() => void search(query, category)}>检索</Button>
        <button
          className={`rounded-lg border px-2.5 py-1.5 text-[12px] ${category === "all" ? "border-[#5eead4] bg-[#f0fdfa] text-[#0f766e]" : "border-line bg-white text-muted"}`}
          onClick={() => { setCategory("all"); void search(query, "all"); }}
        >
          全部
        </button>
        {categories.map((item) => (
          <button
            key={item}
            className={`rounded-lg border px-2.5 py-1.5 text-[12px] ${category === item ? "border-[#5eead4] bg-[#f0fdfa] text-[#0f766e]" : "border-line bg-white text-muted"}`}
            onClick={() => { setCategory(item); void search(query, item); }}
          >
            {item}
          </button>
        ))}
        <span className="ml-auto text-[12px] text-[#98a2b3]">{docs.length} 条资料</span>
      </div>

      <div className="grid gap-3.5 xl:grid-cols-2">
        {docs.map((doc) => (
          <Card
            key={doc.id}
            title={
              <div className="flex flex-wrap items-center gap-1.5">
                <FolderOpen className="h-4 w-4 text-[#0f766e]" />
                <span>{doc.title}</span>
                <Badge tone="cyan">{doc.category}</Badge>
              </div>
            }
            desc={doc.source}
          >
            <p className="text-[12px] leading-6 text-[#475467]">{doc.content}</p>
            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#98a2b3]">
              <Database className="h-3.5 w-3.5" />本地知识库 · 仅教师可见
            </div>
          </Card>
        ))}
        {!docs.length ? (
          <div className="xl:col-span-2">
            <Card><Empty title="没有匹配资料" desc="换个关键词，例如「评分」「实验」「视频」。" icon={Database} /></Card>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
