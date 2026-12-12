"use client";

import { CalendarDays, ChevronRight, Clock, Plus, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { COMPETITION_STATUS_LABELS, type Competition } from "@/lib/types";
import { Badge, Button, Card, Empty, Field, Input, Modal, Select, Tabs, Textarea, useToast, type Tone } from "@/components/ui";

const statusTone: Record<Competition["status"], Tone> = {
  draft: "slate",
  registration: "blue",
  running: "green",
  closed: "amber",
  ended: "slate"
};

type TrackForm = { name: string; kind: "works" | "answers"; description: string; points: string };

const emptyTrack: TrackForm = { name: "", kind: "answers", description: "", points: "" };

const parsePoints = (raw: string) =>
  raw
    .split(/\n|；|;/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split(/[:：]/);
      const title = parts[0].replace(/^\d+[.、]\s*/, "").trim();
      const maxScore = Number(parts[1] || 0) || 0;
      return { no: index + 1, title, maxScore };
    });

export default function CompetitionsPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [rows, setRows] = useState<Competition[]>([]);
  const [status, setStatus] = useState<"all" | Competition["status"]>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    shortName: "",
    organizer: "兰智数加教育科技",
    stage: "初赛" as "初赛" | "决赛",
    parentId: "",
    description: "",
    groups: "本科组,高职组",
    regStart: "2026-12-15",
    regEnd: "2027-01-15",
    subStart: "2027-01-16",
    subEnd: "2027-02-28"
  });
  const [tracks, setTracks] = useState<TrackForm[]>([{ ...emptyTrack, name: "软件应用", kind: "answers", points: "1. 数据处理与建模：40\n2. 模型部署与服务：30\n3. 方案说明：30" }]);

  const load = async () => {
    if (!token) return;
    try {
      const data = await api<{ competitions: Competition[] }>("/api/competitions", { token });
      setRows(data.competitions);
    } catch (err) {
      push("rose", "读取赛事失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const canConfig = user?.role === "super_admin";
  const filtered = rows.filter((row) => status === "all" || row.status === status);

  const create = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const payloadTracks = tracks.map((track, index) => ({
        id: `TRK-${index + 1}-${Date.now().toString(36).slice(-3)}`,
        name: track.name,
        kind: track.kind,
        description: track.description,
        questions: track.kind === "answers" ? parsePoints(track.points) : []
      }));
      await api("/api/competitions", {
        method: "POST",
        token,
        body: {
          ...form,
          groups: form.groups.split(/[,，]/).map((item) => item.trim()).filter(Boolean),
          tracks: payloadTracks,
          registration: { start: form.regStart, end: form.regEnd },
          submission: { start: form.subStart, end: form.subEnd }
        }
      });
      push("green", "已创建赛事草稿", "确认赛道与时间窗后，将状态改为报名中即可公开。");
      setCreateOpen(false);
      await load();
    } catch (err) {
      push("rose", "创建失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (competition: Competition, next: Competition["status"]) => {
    if (!token) return;
    try {
      await api(`/api/competitions/${competition.id}`, { method: "PATCH", token, body: { status: next } });
      push("green", "状态已更新", `${competition.shortName} → ${COMPETITION_STATUS_LABELS[next]}`);
      await load();
    } catch (err) {
      push("rose", "状态更新被拒绝", err instanceof ApiError ? err.message : "");
    }
  };

  return (
    <AppShell
      title="赛事与赛道"
      subtitle="配置赛道题目与评分维度、管理报名与提交时间窗"
      actions={
        canConfig ? (
          <Button size="sm" variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>
            配置新赛事
          </Button>
        ) : null
      }
    >
      <Tabs
        value={status}
        onChange={setStatus}
        items={[
          { value: "all", label: "全部", count: rows.length },
          { value: "registration", label: "报名中", count: rows.filter((row) => row.status === "registration").length },
          { value: "running", label: "进行中", count: rows.filter((row) => row.status === "running").length },
          { value: "closed", label: "报名关闭", count: rows.filter((row) => row.status === "closed").length },
          { value: "ended", label: "已结束", count: rows.filter((row) => row.status === "ended").length },
          ...(canConfig ? [{ value: "draft" as const, label: "草稿", count: rows.filter((row) => row.status === "draft").length }] : [])
        ]}
      />

      <div className="mt-4 grid gap-3.5 xl:grid-cols-2">
        {filtered.map((competition) => (
          <Card
            key={competition.id}
            className="transition hover:border-[#84adff]"
            title={
              <div className="flex flex-wrap items-center gap-1.5">
                <span>{competition.title}</span>
                <Badge tone={statusTone[competition.status]} dot>{COMPETITION_STATUS_LABELS[competition.status]}</Badge>
                {competition.stage === "决赛" ? <Badge tone="violet">决赛</Badge> : null}
                {competition.rankingPublished ? <Badge tone="green">已公示</Badge> : null}
              </div>
            }
            desc={`${competition.shortName} · ${competition.organizer || "—"} · ${competition.id}`}
            action={
              canConfig ? (
                <Select
                  value={competition.status}
                  className="h-8 !w-[130px] !text-[12px]"
                  onChange={(event) => void changeStatus(competition, event.target.value as Competition["status"])}
                >
                  {(Object.keys(COMPETITION_STATUS_LABELS) as Competition["status"][]).map((key) => (
                    <option key={key} value={key}>{COMPETITION_STATUS_LABELS[key]}</option>
                  ))}
                </Select>
              ) : (
                <Badge tone="slate">{competition.stage}</Badge>
              )
            }
          >
            <p className="min-h-[38px] text-[12px] leading-5 text-muted">{competition.description || "暂无赛事说明"}</p>

            <div className="mt-3 space-y-1.5">
              {competition.tracks.map((track) => (
                <div key={track.id} className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-ink">{track.name}</span>
                    <Badge tone={track.kind === "works" ? "violet" : "blue"}>{track.kind === "works" ? "作品赛道" : `${track.questions.length} 题`}</Badge>
                  </div>
                  {track.kind === "answers" ? (
                    <p className="mt-1 text-[11px] text-[#98a2b3]">
                      {track.questions.map((question) => `${question.title} ${question.maxScore}`).join(" · ")}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[#98a2b3]">提交作品 ZIP，按维度评分（{track.description || "方案完整性 / 创新性"}）</p>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#667085]">
              <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />报名 {fmtDate(competition.registration.start)} ~ {fmtDate(competition.registration.end)}</span>
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />提交 {fmtDate(competition.submission.start)} ~ {fmtDate(competition.submission.end)}</span>
              <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{competition.teamCount ?? 0} 支队伍</span>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#f0f2f7] pt-3">
              <span className="text-[11px] text-[#98a2b3]">
                {(competition.myTeams?.length ?? 0) > 0 ? `你已报名 ${competition.myTeams?.length} 支队伍` : "尚未报名本赛事"}
              </span>
              <Link href={`/competitions/${competition.id}`} className="inline-flex items-center gap-1 text-[12px] font-medium text-[#175cd3] hover:underline">
                查看详情 <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Card>
        ))}
        {filtered.length === 0 ? (
          <div className="xl:col-span-2">
            <Card><Empty title="没有符合条件的赛事" desc="切换状态筛选，或由平台管理员创建新赛事。" icon={Trophy} /></Card>
          </div>
        ) : null}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="配置新赛事"
        desc="保存为草稿，确认赛道与时间窗后再改为报名中"
        width="max-w-[760px]"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void create()}>保存草稿</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="赛事全称" className="sm:col-span-2">
            <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="例如 2027 大学生数据应用挑战赛" />
          </Field>
          <Field label="简称"><Input value={form.shortName} onChange={(event) => setForm({ ...form, shortName: event.target.value })} placeholder="如 数据应用赛" /></Field>
          <Field label="主办单位"><Input value={form.organizer} onChange={(event) => setForm({ ...form, organizer: event.target.value })} /></Field>
          <Field label="阶段">
            <Select value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value as "初赛" | "决赛" })}>
              <option value="初赛">初赛</option>
              <option value="决赛">决赛</option>
            </Select>
          </Field>
          <Field label="组别（逗号分隔）"><Input value={form.groups} onChange={(event) => setForm({ ...form, groups: event.target.value })} /></Field>
          <Field label="赛事说明" className="sm:col-span-2">
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="面向对象、赛题方向、评审方式" />
          </Field>
          <Field label="报名开始"><Input type="date" value={form.regStart} onChange={(event) => setForm({ ...form, regStart: event.target.value })} /></Field>
          <Field label="报名结束"><Input type="date" value={form.regEnd} onChange={(event) => setForm({ ...form, regEnd: event.target.value })} /></Field>
          <Field label="提交开始"><Input type="date" value={form.subStart} onChange={(event) => setForm({ ...form, subStart: event.target.value })} /></Field>
          <Field label="提交结束"><Input type="date" value={form.subEnd} onChange={(event) => setForm({ ...form, subEnd: event.target.value })} /></Field>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-[12px] font-medium text-[#475467]">赛道与题目（最多 5 题/赛道）</p>
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setTracks([...tracks, { ...emptyTrack }])}>新增赛道</Button>
        </div>
        <div className="mt-2 space-y-3">
          {tracks.map((track, index) => (
            <div key={index} className="rounded-lg border border-line bg-[#fbfcfe] p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <Field label="赛道名称"><Input value={track.name} onChange={(event) => setTracks(tracks.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))} /></Field>
                <Field label="类型">
                  <Select value={track.kind} onChange={(event) => setTracks(tracks.map((item, i) => (i === index ? { ...item, kind: event.target.value as TrackForm["kind"] } : item)))}>
                    <option value="answers">分题作答</option>
                    <option value="works">作品 ZIP</option>
                  </Select>
                </Field>
                <Field label="评分维度 / 说明"><Input value={track.description} onChange={(event) => setTracks(tracks.map((item, i) => (i === index ? { ...item, description: event.target.value } : item)))} placeholder="完整性 / 创新性 / 可行性" /></Field>
              </div>
              {track.kind === "answers" ? (
                <Field label="题目与分值（每行一题，格式：题目：分值）" className="mt-2">
                  <Textarea className="min-h-[76px]" value={track.points} onChange={(event) => setTracks(tracks.map((item, i) => (i === index ? { ...item, points: event.target.value } : item)))} placeholder={"1. 数据清洗与特征工程：30\n2. 模型训练与评估：40\n3. 方案说明：30"} />
                </Field>
              ) : null}
            </div>
          ))}
        </div>
      </Modal>
    </AppShell>
  );
}
