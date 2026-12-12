"use client";

import { BookOpen, CheckCircle2, ClipboardList, ListChecks, PlayCircle, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Input, Modal, Select, Td, Th, Textarea, useToast, type Tone } from "@/components/ui";
import type { Paper, Question } from "@/lib/types";

const typeLabels: Record<Question["type"], string> = { single: "单选题", multiple: "多选题", blank: "填空题", code: "编程题" };
const typeTone: Record<Question["type"], Tone> = { single: "blue", multiple: "violet", blank: "cyan", code: "amber" };
const difficultyTone: Record<Question["difficulty"], Tone> = { 基础: "green", 进阶: "amber", 挑战: "rose" };

export default function QuestionsPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [banks, setBanks] = useState<string[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [bank, setBank] = useState("all");
  const [type, setType] = useState("all");
  const [active, setActive] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<{ correct: boolean; answer: string; analysis: string } | null>(null);
  const [paper, setPaper] = useState<Paper | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token) return;
    try {
      const [questionData, paperData] = await Promise.all([
        api<{ banks: string[]; questions: Question[] }>(`/api/questions?bank=${bank}&type=${type}`, { token }),
        api<{ papers: Paper[] }>("/api/papers", { token })
      ]);
      setBanks(questionData.banks);
      setQuestions(questionData.questions);
      setPapers(paperData.papers);
    } catch (err) {
      push("rose", "读取题库失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, bank, type]);

  const check = async () => {
    if (!active || !token || !answer.trim()) {
      push("amber", "请先填写答案");
      return;
    }
    setSaving(true);
    try {
      const data = await api<{ correct: boolean; answer: string; analysis: string }>(`/api/questions/${active.id}/check`, {
        method: "POST",
        token,
        body: { answer }
      });
      setResult(data);
    } catch (err) {
      push("rose", "判定失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="题库与试卷"
      subtitle="按知识库分组维护题目；组卷用于训练与赛前自测，答案仅平台管理员可见"
    >
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card
          title="题目列表"
          desc={`共 ${questions.length} 题 · 单选题与多选题按选项判定，填空与编程题按内容完整性判定`}
          action={
            <>
              <Select className="!w-[130px]" value={bank} onChange={(event) => setBank(event.target.value)}>
                <option value="all">全部知识库</option>
                {banks.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
              <Select className="!w-[110px]" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="all">全部题型</option>
                {(Object.keys(typeLabels) as Question["type"][]).map((key) => <option key={key} value={key}>{typeLabels[key]}</option>)}
              </Select>
            </>
          }
          flush
        >
          {questions.length ? (
            <table className="w-full">
              <thead className="bg-[#fafbfc]">
                <tr>
                  <Th>题目</Th>
                  <Th>知识库</Th>
                  <Th>题型</Th>
                  <Th>难度</Th>
                  <Th>答案</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f4f7]">
                {questions.map((question) => (
                  <tr key={question.id} className="hover:bg-[#fbfcfe]">
                    <Td className="max-w-[360px]">
                      <p className="line-clamp-2 text-[12px] text-ink">{question.stem}</p>
                      <p className="text-[11px] text-[#98a2b3]">{question.id}</p>
                    </Td>
                    <Td className="text-[12px]">{question.bank}</Td>
                    <Td><Badge tone={typeTone[question.type]}>{typeLabels[question.type]}</Badge></Td>
                    <Td><Badge tone={difficultyTone[question.difficulty]}>{question.difficulty}</Badge></Td>
                    <Td className="text-[12px] text-[#027a48]">{question.answer || <span className="text-[#98a2b3]">仅管理员可见</span>}</Td>
                    <Td>
                      <button
                        className="text-[12px] font-medium text-[#175cd3] hover:underline"
                        onClick={() => {
                          setActive(question);
                          setAnswer("");
                          setResult(null);
                        }}
                      >
                        自测
                      </button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="没有匹配题目" desc="切换知识库或题型筛选。" icon={ListChecks} />
          )}
        </Card>

        <Card title="试卷（组卷）" desc="题目来自题库，按试卷顺序作答" flush>
          {papers.length ? (
            <ul className="divide-y divide-[#f2f4f7]">
              {papers.map((item) => (
                <li key={item.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-medium text-ink">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">{item.questions.length} 题 · {item.duration} 分钟 · {item.totalScore} 分</p>
                    </div>
                    <Button size="sm" variant="subtle" icon={PlayCircle} onClick={() => setPaper(item)}>预览</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="暂无试卷" desc="平台管理员按知识库组卷后显示。" icon={BookOpen} />
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active ? `${typeLabels[active.type]} · ${active.bank}` : ""}
        desc={active ? `${active.id} · 难度 ${active.difficulty}` : undefined}
        width="max-w-[620px]"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setActive(null)}>关闭</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void check()}>提交判定</Button>
          </>
        }
      >
        {active ? (
          <div className="space-y-3">
            <p className="rounded-lg border border-line bg-[#fbfcfe] px-3.5 py-3 text-[13px] leading-6 text-ink">{active.stem}</p>
            {active.options.length ? (
              <ul className="space-y-1.5">
                {active.options.map((option, index) => (
                  <li key={option} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12px]">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f2f4f7] text-[11px] font-medium text-[#475467]">{String.fromCharCode(65 + index)}</span>
                    {option}
                  </li>
                ))}
              </ul>
            ) : null}
            {active.type === "code" ? (
              <Field label="你的答案（代码或思路）">
                <Textarea className="min-h-[110px] font-mono !text-[12px]" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="粘贴代码或写明实现思路" />
              </Field>
            ) : (
              <Field label={active.type === "multiple" ? "答案（多选请连写，如 ABD）" : "答案"}>
                <Input value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={active.type === "single" ? "如 B" : "填写答案"} />
              </Field>
            )}
            {result ? (
              <div className={`rounded-lg border px-3.5 py-3 ${result.correct ? "border-[#d1fadf] bg-[#f6fef9]" : "border-[#fee4e2] bg-[#fef3f2]"}`}>
                <p className="flex items-center gap-1.5 text-[12px] font-medium">
                  {result.correct ? <><CheckCircle2 className="h-3.5 w-3.5 text-[#027a48]" /><span className="text-[#027a48]">判定通过</span></> : <><XCircle className="h-3.5 w-3.5 text-[#b42318]" /><span className="text-[#b42318]">与标准答案不一致</span></>}
                </p>
                <p className="mt-1 text-[12px] text-[#475467]">标准答案：{result.answer}</p>
                {result.analysis ? <p className="mt-1 text-[12px] leading-5 text-[#667085]">{result.analysis}</p> : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(paper)} onClose={() => setPaper(null)} title={paper?.title ?? ""} desc={paper ? `${paper.questions.length} 题 · ${paper.totalScore} 分 · ${paper.duration} 分钟` : undefined} width="max-w-[700px]">
        <ol className="space-y-2">
          {paper?.questions.map((question, index) => (
            <li key={question.id} className="rounded-lg border border-line px-3.5 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[12px] leading-5 text-ink">{index + 1}. {question.stem}</p>
                <Badge tone={typeTone[question.type]}>{typeLabels[question.type]}</Badge>
              </div>
              {question.options.length ? (
                <p className="mt-1 text-[11px] text-[#98a2b3]">{question.options.map((option, i) => `${String.fromCharCode(65 + i)}. ${option}`).join("  ")}</p>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#98a2b3]">
          <ClipboardList className="h-3.5 w-3.5" />试卷用于赛前训练，不代替赛道内分题提交与评审。
        </p>
      </Modal>
    </AppShell>
  );
}

