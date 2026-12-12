"use client";

import { Award, Flag, Medal, Send, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Input, Modal, Select, Td, Th, useToast } from "@/components/ui";
import { COMPETITION_STATUS_LABELS, type Competition, type ResultRow } from "@/lib/types";

type ResultData = {
  competition: { id: string; title: string; stage: "初赛" | "决赛"; status: Competition["status"]; rankingPublished: boolean; awards: { teamId: string; teamName: string; schoolName: string; rank: number; award: string; score: number }[]; submissionEnd: string };
  childCompetition: { id: string; title: string; status: Competition["status"] } | null;
  rows: ResultRow[];
  canAdvance: boolean;
  canPublish: boolean;
};

export default function ResultsPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [competitionId, setCompetitionId] = useState("");
  const [data, setData] = useState<ResultData | null>(null);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [count, setCount] = useState("2");
  const [saving, setSaving] = useState(false);

  const load = async (id?: string) => {
    if (!token) return;
    try {
      const list = await api<{ competitions: Competition[] }>("/api/competitions", { token });
      setCompetitions(list.competitions);
      const target = id || competitionId || list.competitions.find((item) => item.stage === "初赛")?.id || list.competitions[0]?.id || "";
      setCompetitionId(target);
      if (!target) return;
      const result = await api<ResultData>(`/api/results?competitionId=${target}`, { token });
      setData(result);
    } catch (err) {
      push("rose", "读取成绩失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const advance = async () => {
    if (!token || !data) return;
    setSaving(true);
    try {
      const result = await api<{ advanced: { name: string; score: number }[] }>(`/api/competitions/${data.competition.id}/advance`, {
        method: "POST",
        token,
        body: { count: Number(count) }
      });
      push("green", "晋级完成", result.advanced.map((item) => `${item.name}（${item.score} 分）`).join("、") + " 已生成决赛队伍。");
      setAdvanceOpen(false);
      await load(data.competition.id);
    } catch (err) {
      push("rose", "晋级被拒绝", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!token || !data) return;
    setSaving(true);
    try {
      const result = await api<{ awards: { teamName: string; award: string }[] }>(`/api/competitions/${data.competition.id}/publish`, { method: "POST", token });
      push("green", "结果已公示", result.awards.map((item) => `${item.teamName} ${item.award}`).join("、"));
      await load(data.competition.id);
    } catch (err) {
      push("rose", "公示被拒绝", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const graded = data?.rows.filter((row) => row.grade) ?? [];
  const top = graded.slice().sort((a, b) => (b.grade?.total ?? 0) - (a.grade?.total ?? 0))[0];

  return (
    <AppShell
      title="成绩与晋级"
      subtitle="分数仅本人、关联指导老师与指派专家可见；晋级与公示由平台管理员执行"
      actions={
        <Select className="!w-[230px]" value={competitionId} onChange={(event) => void load(event.target.value)}>
          {competitions.map((competition) => (
            <option key={competition.id} value={competition.id}>{competition.title}</option>
          ))}
        </Select>
      }
    >
      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="!py-4">
              <p className="text-[12px] text-muted">当前赛事</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">{data.competition.title}</p>
              <div className="mt-1.5 flex gap-1.5">
                <Badge tone="blue">{data.competition.stage}</Badge>
                <Badge tone="slate">{COMPETITION_STATUS_LABELS[data.competition.status]}</Badge>
                {data.competition.rankingPublished ? <Badge tone="green">已公示</Badge> : null}
              </div>
            </Card>
            <Card className="!py-4">
              <p className="text-[12px] text-muted">参赛队伍</p>
              <p className="mt-1 text-[22px] font-semibold text-ink">{data.rows.length}</p>
              <p className="mt-1 text-[11px] text-[#98a2b3]">含待校审与已退回</p>
            </Card>
            <Card className="!py-4">
              <p className="text-[12px] text-muted">已完成评分</p>
              <p className="mt-1 text-[22px] font-semibold text-ink">{graded.length}</p>
              <p className="mt-1 text-[11px] text-[#98a2b3]">每队仅一条当前评分</p>
            </Card>
            <Card className="!py-4">
              <p className="text-[12px] text-muted">最高分</p>
              <p className="mt-1 text-[22px] font-semibold text-ink">{top?.grade?.total ?? "—"}</p>
              <p className="mt-1 text-[11px] text-[#98a2b3]">{top ? top.name : "尚无评分"}</p>
            </Card>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {data.canAdvance ? (
              <Button size="sm" variant="primary" icon={Trophy} onClick={() => setAdvanceOpen(true)}>晋级到决赛</Button>
            ) : null}
            {data.canPublish ? (
              <Button size="sm" variant="secondary" icon={Award} loading={saving} onClick={() => void publish()}>
                公示获奖名单
              </Button>
            ) : null}
            {data.childCompetition ? (
              <span className="text-[12px] text-muted">
                决赛：{data.childCompetition.title} · {COMPETITION_STATUS_LABELS[data.childCompetition.status]}
              </span>
            ) : (
              <span className="text-[12px] text-muted">本赛事未配置决赛</span>
            )}
            {!data.canAdvance && !data.canPublish ? <span className="text-[12px] text-[#98a2b3]">晋级与公示由平台管理员操作，其他身份仅查看已公示内容</span> : null}
          </div>

          <Card className="mt-4" title="成绩排名" desc="按已评分从高到低；未评分队伍排在最后" flush>
            {data.rows.length ? (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead className="bg-[#fafbfc]">
                  <tr>
                    <Th>排名</Th>
                    <Th>队伍</Th>
                    <Th>学校 / 组别</Th>
                    <Th>赛道</Th>
                    <Th>队长</Th>
                    <Th>材料</Th>
                    <Th>分数</Th>
                    <Th>奖项</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f4f7]">
                  {data.rows.map((row, index) => (
                    <tr key={row.id} className="hover:bg-[#fbfcfe]">
                      <Td>
                        {row.grade ? (
                          <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${index === 0 ? "bg-[#fffaeb] text-[#b54708]" : index === 1 ? "bg-[#f2f4f7] text-[#475467]" : index === 2 ? "bg-[#fef3f2] text-[#b42318]" : "text-[#98a2b3]"}`}>
                            {index + 1}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[#98a2b3]">—</span>
                        )}
                      </Td>
                      <Td>
                        <p className="font-medium text-ink">{row.name}</p>
                        <p className="text-[11px] text-[#98a2b3]">{row.id}</p>
                      </Td>
                      <Td className="text-[12px]">{row.schoolName}<p className="text-[11px] text-[#98a2b3]">{row.group}</p></Td>
                      <Td className="text-[12px]">{row.trackName}</Td>
                      <Td className="text-[12px]">{row.captainName}</Td>
                      <Td className="text-[12px]">{row.submittedCount} 项</Td>
                      <Td className="text-[13px] font-semibold">{row.grade ? row.grade.total : <span className="text-[12px] font-normal text-[#98a2b3]">未评分</span>}</Td>
                      <Td>{row.awarded ? <Badge tone="amber"><Medal className="h-3 w-3" />{row.awarded.award}</Badge> : <span className="text-[12px] text-[#98a2b3]">—</span>}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            ) : (
              <Empty title="暂无队伍成绩" desc="校审通过并正式提交材料后，专家评分会显示在这里。" icon={Flag} />
            )}
          </Card>

          {data.competition.rankingPublished && data.competition.awards.length ? (
            <Card className="mt-4" title="公示名单" desc="公示后学生、老师均可查看">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {data.competition.awards.map((award) => (
                  <div key={award.teamId} className="rounded-xl border border-[#fef0c7] bg-gradient-to-br from-[#fffcf5] to-[#fffaeb] px-4 py-3.5">
                    <div className="flex items-center justify-between">
                      <Badge tone="amber">{award.award}</Badge>
                      <span className="text-[13px] font-semibold text-[#b54708]">{award.score} 分</span>
                    </div>
                    <p className="mt-2 text-[14px] font-semibold text-ink">{award.teamName}</p>
                    <p className="text-[11px] text-[#98a2b3]">{award.schoolName}</p>
                  </div>
                ))}
              </div>
              {data.competition.submissionEnd ? <p className="mt-3 text-[11px] text-[#98a2b3]">提交截止 {fmtDateTime(data.competition.submissionEnd)}</p> : null}
            </Card>
          ) : null}
        </>
      ) : (
        <Card><Empty title="正在读取成绩…" icon={Trophy} /></Card>
      )}

      <Modal
        open={advanceOpen}
        onClose={() => setAdvanceOpen(false)}
        title="晋级到决赛"
        desc={data?.childCompetition ? `目标赛事：${data.childCompetition.title}` : "该赛事尚未配置决赛"}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setAdvanceOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" icon={Send} loading={saving} onClick={() => void advance()}>确认晋级</Button>
          </>
        }
      >
        <Field label="晋级队伍数量" hint="按已评分从高到低取前 N 支；同名队伍不会重复生成">
          <Input type="number" min={1} value={count} onChange={(event) => setCount(event.target.value)} />
        </Field>
        <p className="mt-3 rounded-lg border border-[#d1e0ff] bg-[#f5f8ff] px-3 py-2 text-[12px] text-[#475467]">
          晋级队伍沿用初赛校审资格，生成后可在决赛赛事中继续提交材料。
        </p>
      </Modal>
    </AppShell>
  );
}
