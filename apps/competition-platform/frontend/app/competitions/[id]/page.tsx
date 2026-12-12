"use client";

import { ArrowLeft, Award, CalendarDays, ClipboardCheck, Flag, Plus, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import {
  COMPETITION_STATUS_LABELS,
  STATUS_LABELS,
  type Competition,
  type TeamRow
} from "@/lib/types";
import { Badge, Button, Card, Empty, Field, Modal, Select, Td, Th, useToast, type Tone } from "@/components/ui";

type DetailData = {
  competition: Competition;
  teams: TeamRow[];
  myTeamIds: string[];
  appointments: { expertId: string; expertName: string; appointedAt: string; appointedBy: string }[];
  candidates: { id: string; name: string; schoolName: string }[];
  awards: { teamId: string; teamName: string; schoolName: string; rank: number; award: string; score: number }[];
};

type Assignment = { expertId: string; expertName: string; competitionId: string; teamId: string; appointedAt: string };

const statusTone: Record<Competition["status"], Tone> = {
  draft: "slate",
  registration: "blue",
  running: "green",
  closed: "amber",
  ended: "slate"
};

const teamTone: Record<TeamRow["status"], Tone> = {
  pending_school_review: "amber",
  active: "green",
  rejected: "rose"
};

export default function CompetitionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, token } = useSession();
  const { push } = useToast();
  const [data, setData] = useState<DetailData | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);
  const [expertId, setExpertId] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token || !params?.id) return;
    try {
      const detail = await api<DetailData>(`/api/competitions/${params.id}`, { token });
      setData(detail);
      const all = await api<{ assignments: Assignment[] }>("/api/assignments", { token });
      setAssignments(all.assignments.filter((item) => item.competitionId === params.id));
    } catch (err) {
      push("rose", "读取赛事失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, params?.id]);

  const isAdmin = user?.role === "super_admin";
  const competition = data?.competition;

  const assign = async () => {
    if (!token || !competition) return;
    if (!expertId || teamIds.length === 0) {
      push("amber", "请选择专家与队伍", "专家资格与队伍指派缺一不可。");
      return;
    }
    setSaving(true);
    try {
      await api("/api/experts/assign", {
        method: "POST",
        token,
        body: { expertId, competitionId: competition.id, teamIds }
      });
      push("green", "指派完成", "赛事指派 + 队伍指派已同时记录。");
      setAssignOpen(false);
      setTeamIds([]);
      await load();
    } catch (err) {
      push("rose", "指派被拒绝", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (next: Competition["status"]) => {
    if (!token || !competition) return;
    try {
      await api(`/api/competitions/${competition.id}`, { method: "PATCH", token, body: { status: next } });
      push("green", "状态已更新", COMPETITION_STATUS_LABELS[next]);
      await load();
    } catch (err) {
      push("rose", "状态更新被拒绝", err instanceof ApiError ? err.message : "");
    }
  };

  if (!competition) {
    return (
      <AppShell title="赛事详情">
        <Card><Empty title="正在读取赛事…" desc="若长时间无响应，请确认竞赛服务是否运行。" icon={Flag} /></Card>
      </AppShell>
    );
  }

  const assignmentByTeam = new Map(assignments.map((item) => [item.teamId, item]));

  return (
    <AppShell
      title={competition.title}
      subtitle={`${competition.shortName} · ${competition.stage} · ${competition.organizer || "—"}`}
      actions={
        <>
          <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => router.push("/competitions")}>返回列表</Button>
          {isAdmin ? (
            <Select className="h-8 !w-[130px] !text-[12px]" value={competition.status} onChange={(event) => void changeStatus(event.target.value as Competition["status"])}>
              {(Object.keys(COMPETITION_STATUS_LABELS) as Competition["status"][]).map((key) => (
                <option key={key} value={key}>{COMPETITION_STATUS_LABELS[key]}</option>
              ))}
            </Select>
          ) : null}
        </>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Card
          title={
            <div className="flex flex-wrap items-center gap-1.5">
              <span>赛事信息</span>
              <Badge tone={statusTone[competition.status]} dot>{COMPETITION_STATUS_LABELS[competition.status]}</Badge>
              {competition.stage === "决赛" ? <Badge tone="violet">决赛</Badge> : null}
              {competition.rankingPublished ? <Badge tone="green">结果已公示</Badge> : null}
            </div>
          }
          desc={competition.description}
        >
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
              <p className="text-[11px] text-[#98a2b3]">报名时间窗</p>
              <p className="mt-0.5 text-[12px] text-ink">{fmtDate(competition.registration.start)} ~ {fmtDate(competition.registration.end)}</p>
            </div>
            <div className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
              <p className="text-[11px] text-[#98a2b3]">材料提交时间窗</p>
              <p className="mt-0.5 text-[12px] text-ink">{fmtDate(competition.submission.start)} ~ {fmtDate(competition.submission.end)}</p>
            </div>
            <div className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
              <p className="text-[11px] text-[#98a2b3]">组别</p>
              <p className="mt-0.5 text-[12px] text-ink">{competition.groups.join(" / ")}</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {competition.tracks.map((track) => (
              <div key={track.id} className="rounded-lg border border-line p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-ink">{track.name}</p>
                  <Badge tone={track.kind === "works" ? "violet" : "blue"}>{track.kind === "works" ? "作品 ZIP" : "分题作答"}</Badge>
                </div>
                {track.kind === "answers" ? (
                  <ul className="mt-2 space-y-1">
                    {track.questions.map((question) => (
                      <li key={question.no} className="flex items-center justify-between text-[12px] text-[#475467]">
                        <span>{question.no}. {question.title}</span>
                        <span className="text-[#667085]">{question.maxScore} 分</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[12px] text-muted">{track.description || "提交完整作品包，按方案完整性与创新性评分。"}</p>
                )}
              </div>
            ))}
          </div>

          {competition.rules?.length ? (
            <div className="mt-4 rounded-lg border border-[#d1e0ff] bg-[#f5f8ff] px-3.5 py-3">
              <p className="text-[12px] font-medium text-[#175cd3]">赛事规则</p>
              <ul className="mt-1.5 space-y-1 text-[12px] text-[#475467]">
                {competition.rules.map((rule) => <li key={rule}>· {rule}</li>)}
              </ul>
            </div>
          ) : null}
        </Card>

        <div className="space-y-4">
          <Card title="评审指派" desc="专家资格 + 赛事指派 + 队伍指派，缺一不可" action={isAdmin ? <Button size="sm" variant="subtle" icon={Plus} onClick={() => setAssignOpen(true)}>指派专家</Button> : null} flush>
            {data?.appointments.length ? (
              <ul className="divide-y divide-[#f2f4f7]">
                {data.appointments.map((appointment) => {
                  const teams = assignments.filter((item) => item.expertId === appointment.expertId);
                  return (
                    <li key={appointment.expertId} className="px-4 py-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[13px] font-medium text-ink">{appointment.expertName}</p>
                        <Badge tone="green">{teams.length} 支队伍</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                        {teams.map((item) => data.teams.find((team) => team.id === item.teamId)?.name ?? item.teamId).join("、") || "已指派赛事，待指派队伍"}
                      </p>
                      <p className="text-[10px] text-[#b0b7c3]">{fmtDateTime(appointment.appointedAt)}</p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty title="尚未指派专家" desc={isAdmin ? "选择已核验专家并勾选队伍。" : "平台管理员完成指派后，专家才能评分。"} icon={ShieldCheck} />
            )}
          </Card>

          <Card title="晋级与公示" desc="初赛可晋级到决赛；公示生成一、二、三等奖">
            <div className="space-y-2 text-[12px] text-[#475467]">
              <p className="flex items-start gap-2"><Award className="mt-0.5 h-3.5 w-3.5 text-[#b54708]" />晋级由平台管理员确认，生成决赛队伍并沿用校审资格。</p>
              <p className="flex items-start gap-2"><Flag className="mt-0.5 h-3.5 w-3.5 text-[#175cd3]" />初赛结束且所有在赛队伍冻结后才可结束赛事。</p>
            </div>
            <div className="mt-3 flex gap-2">
              <Link href="/results" className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-[12px] text-ink hover:bg-[#f9fafb]">
                <ClipboardCheck className="h-3.5 w-3.5" /> 去成绩与晋级
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <Card className="mt-4" title={`参赛队伍（${data?.teams.length ?? 0}）`} desc="分数仅对队长、成员、关联指导老师与指派专家可见" flush>
        {data?.teams.length ? (
          <table className="w-full">
            <thead className="bg-[#fafbfc]">
              <tr>
                <Th>队伍</Th>
                <Th>学校 / 组别</Th>
                <Th>赛道</Th>
                <Th>队长</Th>
                <Th>材料</Th>
                <Th>评分</Th>
                <Th>状态</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {data.teams.map((team) => (
                <tr key={team.id} className="hover:bg-[#fbfcfe]">
                  <Td>
                    <p className="font-medium text-ink">{team.name}</p>
                    <p className="text-[11px] text-[#98a2b3]">{team.id}{team.advancement ? " · 晋级队" : ""}</p>
                  </Td>
                  <Td className="text-[12px]">{team.schoolName}<p className="text-[11px] text-[#98a2b3]">{team.group}</p></Td>
                  <Td className="text-[12px]">{team.trackName}</Td>
                  <Td className="text-[12px]">{team.captainName}</Td>
                  <Td className="text-[12px]">{team.submittedCount} 已提交{team.draftCount ? <span className="text-[#b54708]"> / {team.draftCount} 草稿</span> : null}</Td>
                  <Td className="text-[12px] font-medium">{team.score ?? "—"}</Td>
                  <Td>
                    <div className="flex flex-col gap-1">
                      <Badge tone={teamTone[team.status]}>{STATUS_LABELS[team.status]}</Badge>
                      {team.frozen ? <Badge tone="slate">已锁定</Badge> : null}
                      {assignmentByTeam.has(team.id) ? <Badge tone="cyan">评委 {assignmentByTeam.get(team.id)?.expertName}</Badge> : null}
                    </div>
                  </Td>
                  <Td><Link href={`/teams?team=${team.id}`} className="text-[12px] text-[#175cd3]">查看</Link></Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="暂无队伍" desc="报名与校审通过后，队伍会出现在这里。" icon={Users} />
        )}
      </Card>

      {competition.rankingPublished && data?.awards.length ? (
        <Card className="mt-4" title="公示结果" desc={`${competition.shortName} 获奖名单`}>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {data.awards.map((award) => (
              <div key={award.teamId} className="rounded-lg border border-[#fef0c7] bg-[#fffaeb] px-3.5 py-3">
                <div className="flex items-center justify-between">
                  <Badge tone="amber">{award.award}</Badge>
                  <span className="text-[12px] font-semibold text-[#b54708]">{award.score} 分</span>
                </div>
                <p className="mt-1.5 text-[13px] font-medium text-ink">{award.teamName}</p>
                <p className="text-[11px] text-[#98a2b3]">{award.schoolName}</p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="指派评审专家"
        desc="专家资格须已核验；同一赛事 + 队伍两级指派同时写入"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setAssignOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void assign()}>确认指派</Button>
          </>
        }
      >
        <Field label="专家" hint="冲突回避：本校老师或参赛者本人不能评自己的队伍">
          <Select value={expertId} onChange={(event) => setExpertId(event.target.value)}>
            <option value="">请选择已核验专家</option>
            {data?.candidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.schoolName}</option>
            ))}
          </Select>
        </Field>
        <div className="mt-3">
          <p className="mb-1.5 text-[12px] font-medium text-[#475467]">选择队伍</p>
          <div className="max-h-[240px] space-y-1 overflow-y-auto rounded-lg border border-line p-2">
            {data?.teams.filter((team) => team.status === "active").map((team) => (
              <label key={team.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] hover:bg-[#f7f9fc]">
                <input
                  type="checkbox"
                  checked={teamIds.includes(team.id)}
                  onChange={(event) =>
                    setTeamIds(event.target.checked ? [...teamIds, team.id] : teamIds.filter((id) => id !== team.id))
                  }
                  className="h-3.5 w-3.5 accent-[#1d4ed8]"
                />
                <span className="text-ink">{team.name}</span>
                <span className="text-[#98a2b3]">{team.trackName}</span>
                {assignmentByTeam.has(team.id) ? <Badge tone="cyan" className="ml-auto">已指派</Badge> : null}
              </label>
            ))}
            {!data?.teams.filter((team) => team.status === "active").length ? (
              <p className="px-2 py-3 text-[12px] text-muted">暂无可指派的已校审队伍</p>
            ) : null}
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}

