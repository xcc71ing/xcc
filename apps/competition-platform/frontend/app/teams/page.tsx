"use client";

import { Archive, CheckCircle2, FileUp, Plus, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type Competition,
  type TeamDetail,
  type TeamRow
} from "@/lib/types";
import { Badge, Button, Card, Drawer, Empty, Field, Input, Modal, Select, Td, Th, Textarea, useToast, type Tone } from "@/components/ui";

type Directory = { students: { id: string; name: string; studentNo: string; department: string; occupied: boolean }[]; advisors: { id: string; name: string; schoolName: string }[] };

const teamTone: Record<TeamRow["status"], Tone> = {
  pending_school_review: "amber",
  active: "green",
  rejected: "rose"
};

const submitTone: Record<string, Tone> = { submitted: "green", draft: "blue" };

export default function TeamsPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [rows, setRows] = useState<TeamRow[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [keyword, setKeyword] = useState("");
  const [competitionId, setCompetitionId] = useState("all");
  const [status, setStatus] = useState("all");
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ competitionId: "", name: "", trackId: "", group: "" });
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ decision: "approve", reason: "", basis: "" });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({ kind: "answer", questionNo: "1", fileName: "", fileSizeMb: "12", fileUrl: "" });
  const [inviteId, setInviteId] = useState("");
  const [advisorPrimary, setAdvisorPrimary] = useState("");
  const [advisorSecondary, setAdvisorSecondary] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token) return;
    try {
      const [data, comps] = await Promise.all([
        api<{ teams: TeamRow[] }>("/api/teams", { token }),
        api<{ competitions: Competition[] }>("/api/competitions", { token })
      ]);
      setRows(data.teams);
      setCompetitions(comps.competitions);
    } catch (err) {
      push("rose", "读取队伍失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const teamId = new URLSearchParams(window.location.search).get("team");
    if (teamId && token) void openDetail(teamId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openDetail = async (teamId: string) => {
    if (!token) return;
    try {
      const data = await api<TeamDetail>(`/api/teams/${teamId}`, { token });
      setDetail(data);
      setAdvisorPrimary(data.primaryAdvisor?.id ?? "");
      setAdvisorSecondary(data.secondaryAdvisor?.id ?? "");
      const dir = await api<Directory>(`/api/directory?competitionId=${data.competitionId}`, { token });
      setDirectory(dir);
    } catch (err) {
      push("rose", "读取队伍失败", err instanceof ApiError ? err.message : "");
    }
  };

  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          (competitionId === "all" || row.competitionId === competitionId) &&
          (status === "all" || row.status === status) &&
          (!keyword || row.name.includes(keyword) || row.captainName.includes(keyword) || row.schoolName.includes(keyword))
      ),
    [rows, competitionId, status, keyword]
  );

  const createCompetition = competitions.find((item) => item.id === createForm.competitionId);
  const myTreaty = createForm.competitionId ? competitions.find((item) => item.id === createForm.competitionId) : null;

  const createTeam = async () => {
    if (!token || !myTreaty) return;
    setSaving(true);
    try {
      await api("/api/teams", {
        method: "POST",
        token,
        body: {
          competitionId: myTreaty.id,
          name: createForm.name,
          trackId: createForm.trackId,
          group: createForm.group,
          memberIds
        }
      });
      push("green", "建队已提交", user?.role === "school_admin" ? "校管代建已直接通过校审并记录依据。" : "等待本校校管审核。");
      setCreateOpen(false);
      setMemberIds([]);
      setCreateForm({ competitionId: "", name: "", trackId: "", group: "" });
      await load();
    } catch (err) {
      push("rose", "建队失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const doReview = async () => {
    if (!token || !detail) return;
    if (!reviewForm.reason.trim()) {
      push("amber", "请填写审核原因", "校审记录必须写明依据，便于追溯。");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/teams/${detail.id}/review`, {
        method: "POST",
        token,
        body: { decision: reviewForm.decision, reason: reviewForm.reason, basis: reviewForm.basis }
      });
      push("green", reviewForm.decision === "approve" ? "校审通过" : "已退回队伍", "记录已写入操作日志。");
      setReviewOpen(false);
      setReviewForm({ decision: "approve", reason: "", basis: "" });
      await openDetail(detail.id);
      await load();
    } catch (err) {
      push("rose", "审核失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const doUpload = async () => {
    if (!token || !detail) return;
    setSaving(true);
    try {
      if (uploadForm.kind === "zip") {
        await api(`/api/teams/${detail.id}/submissions/zip`, {
          method: "POST",
          token,
          body: { fileName: uploadForm.fileName, fileSizeMb: Number(uploadForm.fileSizeMb), fileUrl: uploadForm.fileUrl }
        });
        push("green", "作品已提交并锁定", "ZIP 仅队长可提交，提交后队伍名单与赛道锁定。");
      } else {
        await api(`/api/teams/${detail.id}/submissions/answer`, {
          method: "POST",
          token,
          body: { questionNo: Number(uploadForm.questionNo), fileName: uploadForm.fileName, fileSizeMb: Number(uploadForm.fileSizeMb), fileUrl: uploadForm.fileUrl }
        });
        push("green", "分题草稿已上传", "正式提交前可继续覆盖，正式提交后全部锁定。");
      }
      setUploadOpen(false);
      setUploadForm({ ...uploadForm, fileName: "", fileUrl: "" });
      await openDetail(detail.id);
      await load();
    } catch (err) {
      push("rose", "上传失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const formalSubmit = async () => {
    if (!token || !detail) return;
    setSaving(true);
    try {
      const result = await api<{ submitted: number }>(`/api/teams/${detail.id}/submit`, { method: "POST", token });
      push("green", "正式提交完成", `共 ${result.submitted} 题锁定，队伍名单与指导关系不可再变更。`);
      await openDetail(detail.id);
      await load();
    } catch (err) {
      push("rose", "提交失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const invite = async () => {
    if (!token || !detail || !inviteId) return;
    try {
      await api(`/api/teams/${detail.id}/members`, { method: "POST", token, body: { studentId: inviteId, direction: "invite" } });
      push("green", "邀请已发出", "被邀请学生确认后加入队伍。");
      setInviteId("");
      await openDetail(detail.id);
    } catch (err) {
      push("rose", "邀请失败", err instanceof ApiError ? err.message : "");
    }
  };

  const removeMember = async (id: string) => {
    if (!token || !detail) return;
    try {
      await api(`/api/teams/${detail.id}/members/${id}`, { method: "DELETE", token });
      push("green", "成员已移除");
      await openDetail(detail.id);
      await load();
    } catch (err) {
      push("rose", "移除失败", err instanceof ApiError ? err.message : "");
    }
  };

  const transferCaptain = async (id: string) => {
    if (!token || !detail) return;
    try {
      await api(`/api/teams/${detail.id}/captain`, { method: "POST", token, body: { studentId: id } });
      push("green", "队长已转让", "队长关系变更不产生平台角色。");
      await openDetail(detail.id);
    } catch (err) {
      push("rose", "转让失败", err instanceof ApiError ? err.message : "");
    }
  };

  const saveAdvisors = async () => {
    if (!token || !detail) return;
    try {
      await api(`/api/teams/${detail.id}/advisors`, { method: "PATCH", token, body: { primaryAdvisorId: advisorPrimary || null, secondaryAdvisorId: advisorSecondary || null } });
      push("green", "指导关系已更新");
      await openDetail(detail.id);
    } catch (err) {
      push("rose", "更新失败", err instanceof ApiError ? err.message : "");
    }
  };

  const decideRequest = async (id: string, decision: "accept" | "reject") => {
    if (!token || !detail) return;
    try {
      await api(`/api/join-requests/${id}/decide`, { method: "POST", token, body: { decision } });
      push("green", decision === "accept" ? "已加入队伍" : "已拒绝申请");
      await openDetail(detail.id);
      await load();
    } catch (err) {
      push("rose", "处理失败", err instanceof ApiError ? err.message : "");
    }
  };

  const canCreate = user?.role === "student" || user?.role === "advisor" || user?.role === "school_admin";
  const isCaptain = detail ? detail.captainId === user?.id : false;
  const isMember = detail ? detail.members.some((member) => member.id === user?.id) : false;
  const canUploadAnswer = Boolean(detail && !detail.frozen && isMember && detail.status === "active");
  const canUploadZip = Boolean(detail && !detail.frozen && isCaptain && detail.status === "active" && detail.trackKind === "works");
  const canReview = Boolean(
    detail &&
      detail.status === "pending_school_review" &&
      (user?.role === "super_admin" || (user?.role === "school_admin" && user.schoolId === detail.schoolId)) 
  );

  return (
    <AppShell
      title="队伍与材料"
      subtitle="报名组队、本校校审、成员变更、分题提交与正式锁定"
      actions={
        canCreate ? (
          <Button size="sm" variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>创建队伍</Button>
        ) : null
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
          <Input className="!w-[240px] pl-8" placeholder="搜索队伍 / 队长 / 学校" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </div>
        <Select className="!w-[210px]" value={competitionId} onChange={(event) => setCompetitionId(event.target.value)}>
          <option value="all">全部赛事</option>
          {competitions.map((competition) => <option key={competition.id} value={competition.id}>{competition.shortName}</option>)}
        </Select>
        <Select className="!w-[150px]" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">全部状态</option>
          <option value="pending_school_review">待校审</option>
          <option value="active">可参赛</option>
          <option value="rejected">已退回</option>
        </Select>
        <span className="ml-auto text-[12px] text-[#98a2b3]">共 {filtered.length} 支队伍</span>
      </div>

      <Card flush>
        {filtered.length ? (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px]">
            <thead className="bg-[#fafbfc]">
              <tr>
                <Th>队伍</Th>
                <Th>赛事 / 赛道</Th>
                <Th>学校 / 组别</Th>
                <Th>队长</Th>
                <Th>成员</Th>
                <Th>材料</Th>
                <Th>评分</Th>
                <Th>状态</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {filtered.map((team) => (
                <tr key={team.id} className="hover:bg-[#fbfcfe]">
                  <Td>
                    <p className="font-medium text-ink">{team.name}</p>
                    <p className="text-[11px] text-[#98a2b3]">{team.id}</p>
                  </Td>
                  <Td className="text-[12px]">
                    {team.competitionName}
                    <p className="text-[11px] text-[#98a2b3]">{team.trackName} · {team.stage}</p>
                  </Td>
                  <Td className="text-[12px]">{team.schoolName}<p className="text-[11px] text-[#98a2b3]">{team.group}</p></Td>
                  <Td className="text-[12px]">{team.captainName}</Td>
                  <Td className="text-[12px]">{team.memberCount}</Td>
                  <Td className="text-[12px]">
                    {team.submittedCount} 提交
                    {team.draftCount ? <span className="text-[#b54708]"> · {team.draftCount} 草稿</span> : null}
                  </Td>
                  <Td className="text-[12px] font-medium">{team.score ?? "—"}</Td>
                  <Td>
                    <div className="flex flex-col gap-1">
                      <Badge tone={teamTone[team.status]}>{STATUS_LABELS[team.status]}</Badge>
                      {team.frozen ? <Badge tone="slate">已锁定</Badge> : null}
                    </div>
                  </Td>
                  <Td>
                    <button className="text-[12px] font-medium text-[#175cd3] hover:underline" onClick={() => void openDetail(team.id)}>详情</button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ) : (
          <Empty title="暂无队伍" desc="学生自建或由老师、校管代建后进入待校审。" icon={Users} action={canCreate ? <Button size="sm" onClick={() => setCreateOpen(true)} icon={Plus}>创建队伍</Button> : undefined} />
        )}
      </Card>

      {/* 队伍详情 */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ""}
        desc={detail ? `${detail.competitionName} · ${detail.trackName} · ${detail.schoolName}` : undefined}
        width="w-[600px]"
        footer={
          detail ? (
            <>
              {canReview ? <Button size="sm" variant="primary" icon={ShieldCheck} onClick={() => setReviewOpen(true)}>校审处理</Button> : null}
              {detail.trackKind === "answers" && canUploadAnswer ? (
                <Button size="sm" variant="secondary" icon={FileUp} onClick={() => { setUploadForm({ ...uploadForm, kind: "answer" }); setUploadOpen(true); }}>上传分题</Button>
              ) : null}
              {detail.trackKind === "works" && canUploadZip ? (
                <Button size="sm" variant="secondary" icon={Archive} onClick={() => { setUploadForm({ ...uploadForm, kind: "zip" }); setUploadOpen(true); }}>提交作品 ZIP</Button>
              ) : null}
              {detail.trackKind === "answers" && canUploadAnswer && detail.draftCount > 0 ? (
                <Button size="sm" variant="primary" icon={CheckCircle2} loading={saving} onClick={() => void formalSubmit()}>正式提交</Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>关闭</Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={teamTone[detail.status]} dot>{STATUS_LABELS[detail.status]}</Badge>
              <Badge tone="slate">{detail.stage}</Badge>
              <Badge tone="blue">{detail.group}</Badge>
              {detail.frozen ? <Badge tone="rose">材料已锁定</Badge> : null}
              {detail.advancement ? <Badge tone="violet">由 {detail.advancement.fromCompetitionId} 晋级</Badge> : null}
            </div>

            <div className="grid gap-2 text-[12px] sm:grid-cols-2">
              <div className="rounded-lg border border-line px-3 py-2">
                <p className="text-[11px] text-[#98a2b3]">创建方式</p>
                <p className="mt-0.5 text-ink">{detail.createdBy.name}（{ROLE_LABELS[detail.createdBy.role]}）· {fmtDateTime(detail.createdAt)}</p>
              </div>
              <div className="rounded-lg border border-line px-3 py-2">
                <p className="text-[11px] text-[#98a2b3]">校审记录</p>
                <p className="mt-0.5 text-ink">
                  {detail.review ? `${detail.review.byName}（${ROLE_LABELS[detail.review.byRole]}）${detail.review.decision === "approved" ? "通过" : "退回"}` : "尚未校审"}
                </p>
                {detail.review ? <p className="mt-0.5 text-[11px] text-[#98a2b3]">{detail.review.reason} · {detail.review.basis || "依据未填写"}</p> : null}
              </div>
            </div>

            {detail.frozenReason ? (
              <p className="rounded-lg border border-[#fee4e2] bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">
                已锁定：{detail.frozenReason}（{fmtDateTime(detail.frozenAt)}）
              </p>
            ) : null}

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13px] font-medium text-ink">队伍成员（{detail.members.length}）</p>
                {isCaptain && !detail.frozen ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <Select className="!h-8 !w-[170px] !text-[12px]" value={inviteId} onChange={(event) => setInviteId(event.target.value)}>
                        <option value="">邀请队员…</option>
                        {directory?.students.filter((student) => !detail.members.some((member) => member.id === student.id) && !student.occupied).map((student) => (
                          <option key={student.id} value={student.id}>{student.name} · {student.studentNo}</option>
                        ))}
                      </Select>
                      <Button size="sm" variant="subtle" icon={UserPlus} disabled={!inviteId} onClick={() => void invite()}>邀请</Button>
                    </div>
                  </>
                ) : null}
              </div>
              <ul className="space-y-1.5">
                {detail.members.map((member) => (
                  <li key={member.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                    <div>
                      <p className="text-[12px] font-medium text-ink">
                        {member.name}
                        {member.id === detail.captainId ? <Badge tone="amber" className="ml-1.5">队长</Badge> : null}
                      </p>
                      <p className="text-[11px] text-[#98a2b3]">{member.studentNo} · {member.department}</p>
                    </div>
                    {!detail.frozen && (isCaptain || user?.role === "advisor") && member.id !== detail.captainId ? (
                      <div className="flex gap-1.5">
                        {isCaptain ? (
                          <button className="text-[11px] text-[#175cd3] hover:underline" onClick={() => void transferCaptain(member.id)}>设为队长</button>
                        ) : null}
                        <button className="text-[11px] text-[#b42318] hover:underline" onClick={() => void removeMember(member.id)}>移除</button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
              {detail.joinRequests.length ? (
                <div className="mt-2 space-y-1.5">
                  {detail.joinRequests.map((request) => (
                    <div key={request.id} className="flex items-center justify-between rounded-lg border border-[#fef0c7] bg-[#fffaeb] px-3 py-2">
                      <div>
                        <p className="text-[12px] text-ink">{request.studentName} {request.direction === "invite" ? "被邀请加入" : "申请加入"}</p>
                        <p className="text-[11px] text-[#98a2b3]">{request.createdBy.name} · {fmtDateTime(request.createdAt)}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="subtle" onClick={() => void decideRequest(request.id, "accept")}>同意</Button>
                        <Button size="sm" variant="ghost" onClick={() => void decideRequest(request.id, "reject")}>拒绝</Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section>
              <p className="mb-2 text-[13px] font-medium text-ink">指导老师</p>
              {(user?.role === "school_admin" || user?.role === "super_admin") && !detail.frozen ? (
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="第一指导"><Select className="!w-[170px]" value={advisorPrimary} onChange={(event) => setAdvisorPrimary(event.target.value)}>
                    <option value="">未指定</option>
                    {directory?.advisors.map((advisor) => <option key={advisor.id} value={advisor.id}>{advisor.name}</option>)}
                  </Select></Field>
                  <Field label="第二指导"><Select className="!w-[170px]" value={advisorSecondary} onChange={(event) => setAdvisorSecondary(event.target.value)}>
                    <option value="">未指定</option>
                    {directory?.advisors.map((advisor) => <option key={advisor.id} value={advisor.id}>{advisor.name}</option>)}
                  </Select></Field>
                  <Button size="sm" variant="subtle" onClick={() => void saveAdvisors()}>保存</Button>
                </div>
              ) : (
                <p className="text-[12px] text-ink">
                  {detail.primaryAdvisor?.name ?? "未指定"} {detail.secondaryAdvisor ? ` / ${detail.secondaryAdvisor.name}` : ""}
                  {detail.frozen ? <span className="ml-1 text-[11px] text-[#98a2b3]">（已锁定）</span> : null}
                </p>
              )}
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13px] font-medium text-ink">题目与材料</p>
                <span className="text-[11px] text-[#98a2b3]">{detail.trackKind === "works" ? "作品 ZIP" : "分题答案"}</span>
              </div>
              {detail.trackKind === "answers" ? (
                <ul className="space-y-1.5">
                  {detail.trackQuestions.map((question) => {
                    const files = detail.submissions.filter((submission) => submission.questionNo === question.no);
                    return (
                      <li key={question.no} className="rounded-lg border border-line px-3 py-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[12px] font-medium text-ink">{question.no}. {question.title}</p>
                          <span className="text-[11px] text-[#98a2b3]">{question.maxScore} 分</span>
                        </div>
                        {files.length ? files.map((file) => (
                          <p key={file.id} className="mt-1 flex items-center gap-1.5 text-[11px] text-[#667085]">
                            <Badge tone={submitTone[file.status]}>{file.status === "submitted" ? "已提交" : "草稿"}</Badge>
                            {file.fileName} · {file.fileSizeMb}MB · {file.uploadedByName}
                          </p>
                        )) : <p className="mt-1 text-[11px] text-[#98a2b3]">尚未上传</p>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="space-y-1.5">
                  {detail.submissions.map((file) => (
                    <li key={file.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                      <div>
                        <p className="text-[12px] text-ink">{file.fileName}</p>
                        <p className="text-[11px] text-[#98a2b3]">{file.fileSizeMb}MB · {file.uploadedByName} · {fmtDateTime(file.submittedAt)}</p>
                      </div>
                      <Badge tone={submitTone[file.status]}>{file.status === "submitted" ? "已提交" : "草稿"}</Badge>
                    </li>
                  ))}
                  {!detail.submissions.length ? <p className="text-[12px] text-[#98a2b3]">尚未提交作品包</p> : null}
                </ul>
              )}
            </section>

            {detail.grade ? (
              <section className="rounded-lg border border-[#d1fadf] bg-[#f6fef9] px-3.5 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-[#027a48]">当前评分</p>
                  <span className="text-[16px] font-semibold text-[#027a48]">{detail.grade.total} 分</span>
                </div>
                <p className="mt-1 text-[11px] text-[#667085]">{detail.grade.reviewerName} · {fmtDateTime(detail.grade.updatedAt)}</p>
                {detail.grade.comment ? <p className="mt-1 text-[12px] text-[#475467]">{detail.grade.comment}</p> : null}
              </section>
            ) : null}
          </div>
        ) : null}
      </Drawer>

      {/* 建队 */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="创建参赛队伍"
        desc={user?.role === "school_admin" ? "校管代建本校队伍，直接通过校审并记录依据" : user?.role === "advisor" ? "指导老师为本校学生代建，仍需校审" : "学生自建队伍，等待本校校管审核"}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void createTeam()}>提交建队</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="赛事" className="sm:col-span-2">
            <Select
              value={createForm.competitionId}
              onChange={async (event) => {
                const next = competitions.find((item) => item.id === event.target.value);
                setCreateForm({ ...createForm, competitionId: event.target.value, trackId: next?.tracks[0]?.id ?? "", group: next?.groups[0] ?? "" });
                setMemberIds([]);
                if (token && event.target.value) {
                  const dir = await api<Directory>(`/api/directory?competitionId=${event.target.value}`, { token });
                  setDirectory(dir);
                }
              }}
            >
              <option value="">请选择赛事</option>
              {competitions.filter((competition) => competition.stage === "初赛").map((competition) => (
                <option key={competition.id} value={competition.id}>{competition.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="队伍名称"><Input value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} placeholder="如 星图智能" /></Field>
          <Field label="组别">
            <Select value={createForm.group} onChange={(event) => setCreateForm({ ...createForm, group: event.target.value })}>
              {(createCompetition?.groups ?? []).map((group) => <option key={group} value={group}>{group}</option>)}
            </Select>
          </Field>
          <Field label="赛道" className="sm:col-span-2" hint="作品赛道仅队长可提交 ZIP；分题赛道任一成员可上传草稿">
            <Select value={createForm.trackId} onChange={(event) => setCreateForm({ ...createForm, trackId: event.target.value })}>
              {(createCompetition?.tracks ?? []).map((track) => (
                <option key={track.id} value={track.id}>{track.name}（{track.kind === "works" ? "作品 ZIP" : `${track.questions.length} 题`}）</option>
              ))}
            </Select>
          </Field>
        </div>
        {user?.role !== "student" ? (
          <div className="mt-3">
            <p className="mb-1.5 text-[12px] font-medium text-[#475467]">本校成员（至少一名）</p>
            <div className="max-h-[180px] space-y-1 overflow-y-auto rounded-lg border border-line p-2">
              {directory?.students.filter((student) => !student.occupied).map((student) => (
                <label key={student.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] hover:bg-[#f7f9fc]">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-[#1d4ed8]"
                    checked={memberIds.includes(student.id)}
                    onChange={(event) => setMemberIds(event.target.checked ? [...memberIds, student.id] : memberIds.filter((id) => id !== student.id))}
                  />
                  <span className="text-ink">{student.name}</span>
                  <span className="text-[#98a2b3]">{student.studentNo} · {student.department}</span>
                </label>
              ))}
              {!directory?.students.length ? <p className="px-2 py-2 text-[12px] text-muted">先选择赛事，再选择本校学生</p> : null}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* 校审 */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="校审处理"
        desc="校管仅审核本校队伍；平台管理员为跨校复核"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setReviewOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void doReview()}>提交审核</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="处理结果">
            <Select value={reviewForm.decision} onChange={(event) => setReviewForm({ ...reviewForm, decision: event.target.value })}>
              <option value="approve">通过校审</option>
              <option value="reject">退回队伍</option>
            </Select>
          </Field>
          <Field label="审核原因（必填）" hint="写明成员学号、指导关系等核对结果">
            <Textarea value={reviewForm.reason} onChange={(event) => setReviewForm({ ...reviewForm, reason: event.target.value })} />
          </Field>
          <Field label="资格依据" hint="如：本校名册 + 学号核对">
            <Input value={reviewForm.basis} onChange={(event) => setReviewForm({ ...reviewForm, basis: event.target.value })} />
          </Field>
        </div>
      </Modal>

      {/* 上传 */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title={uploadForm.kind === "zip" ? "提交作品 ZIP" : "上传分题答案"}
        desc={uploadForm.kind === "zip" ? "仅队长可提交，提交后立即锁定" : "草稿可覆盖，正式提交后锁定全部题目"}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setUploadOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void doUpload()}>上传</Button>
          </>
        }
      >
        <div className="space-y-3">
          {uploadForm.kind === "answer" ? (
            <Field label="题目">
              <Select value={uploadForm.questionNo} onChange={(event) => setUploadForm({ ...uploadForm, questionNo: event.target.value })}>
                {(detail?.trackQuestions ?? []).map((question) => (
                  <option key={question.no} value={String(question.no)}>{question.no}. {question.title}（{question.maxScore} 分）</option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label="文件名"><Input value={uploadForm.fileName} onChange={(event) => setUploadForm({ ...uploadForm, fileName: event.target.value })} placeholder="例如 方案说明.pdf / 作品包.zip" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="大小（MB）"><Input type="number" value={uploadForm.fileSizeMb} onChange={(event) => setUploadForm({ ...uploadForm, fileSizeMb: event.target.value })} /></Field>
            <Field label="文件地址" hint="演示环境存对象存储 URL，真实环境由 OSS 上传后回填">
              <Input value={uploadForm.fileUrl} onChange={(event) => setUploadForm({ ...uploadForm, fileUrl: event.target.value })} placeholder="oss://competition/..." />
            </Field>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}



