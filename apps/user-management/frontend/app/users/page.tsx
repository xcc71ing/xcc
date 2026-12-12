"use client";

import {
  BadgeCheck,
  Check,
  CircleSlash,
  Filter,
  KeyRound,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, GRANT_TONES, primaryGrant } from "@/components/shell";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  Empty,
  Field,
  Input,
  Modal,
  Progress,
  Select,
  Tabs,
  Td,
  Textarea,
  Th,
  useToast
} from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDateTime, fmtRelative, pct } from "@/lib/format";
import { useSession } from "@/lib/session";
import { GRANT_LABELS, STATUS_LABELS, type GrantType, type SchoolRow, type UserRow } from "@/lib/types";

type UsersResponse = { total: number; users: UserRow[]; summary: { active: number; pending: number; disabled: number } };
type Dialog =
  | { kind: "status"; user: UserRow; status: "active" | "disabled" }
  | { kind: "verify"; user: UserRow }
  | { kind: "grant"; user: UserRow; grant: GrantType }
  | { kind: "request"; user: UserRow }
  | null;

export default function UsersPage() {
  const { token, user, has } = useSession();
  const toast = useToast();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [summary, setSummary] = useState({ active: 0, pending: 0, disabled: 0 });
  const [schools, setSchools] = useState<SchoolRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [grant, setGrant] = useState("all");
  const [school, setSchool] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const params = new URLSearchParams({ q: query, status, grant, school });
      const data = await api<UsersResponse>(`/api/users?${params.toString()}`, { token });
      setRows(data.users);
      setSummary(data.summary);
    } catch (error) {
      toast.push("rose", "加载失败", error instanceof Error ? error.message : "请稍后重试");
    } finally {
      setLoading(false);
    }
  }, [token, query, status, grant, school, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!token || !has("school:read")) return;
    api<{ schools: SchoolRow[] }>("/api/schools", { token })
      .then((data) => setSchools(data.schools))
      .catch(() => undefined);
  }, [token, has]);

  const selected = useMemo(() => rows.find((row) => row.id === selectedId) ?? null, [rows, selectedId]);

  async function run(request: () => Promise<void>, success: string) {
    try {
      await request();
      toast.push("green", success);
      setDialog(null);
      setReason("");
      await load();
    } catch (error) {
      toast.push("rose", "操作未通过", error instanceof Error ? error.message : "请稍后重试");
    }
  }

  function openDialog(next: Dialog) {
    setReason("");
    setDialog(next);
  }

  const canWrite = has("user:create");
  const canStatus = has("user:status");
  const canVerifySchool = has("verify:school");
  const canGrant = has("grant:write");
  const canVerifyGrant = has("verify:qualification");
  const canQuota = has("quota:write");

  return (
    <AppShell
      title="用户目录"
      subtitle={canWrite ? "账号状态、学校身份与六类授权身份统一管理" : "当前身份仅可查看授权范围内的名单"}
      actions={
        canWrite ? (
          <Button variant="primary" size="sm" icon={UserPlus} onClick={() => setCreateOpen(true)}>
            新建账号
          </Button>
        ) : (
          <Badge tone="slate">只读范围</Badge>
        )
      }
    >
      <Card
        title="筛选与统计"
        desc={`正常 ${summary.active} · 待核验 ${summary.pending} · 已停用 ${summary.disabled}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
              <Input className="h-8 w-[220px] pl-8 text-[12px]" placeholder="姓名 / 账号 / 邮箱 / 院系" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <Select className="h-8 w-[128px] text-[12px]" value={grant} onChange={(event) => setGrant(event.target.value)}>
              <option value="all">全部身份</option>
              {(Object.keys(GRANT_LABELS) as GrantType[]).map((type) => (
                <option key={type} value={type}>
                  {GRANT_LABELS[type]}
                </option>
              ))}
            </Select>
            {schools.length > 0 ? (
              <Select className="h-8 w-[132px] text-[12px]" value={school} onChange={(event) => setSchool(event.target.value)}>
                <option value="all">全部学校</option>
                {schools.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            ) : null}
            <Tabs
              value={status}
              onChange={setStatus}
              items={[
                { value: "all", label: "全部", count: rows.length },
                { value: "active", label: "正常", count: summary.active },
                { value: "pending", label: "待核验", count: summary.pending },
                { value: "disabled", label: "停用", count: summary.disabled }
              ]}
            />
          </div>
        }
        flush
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse">
            <thead className="bg-[#f8fafc]">
              <tr>
                <Th>用户</Th>
                <Th>学校 / 院系</Th>
                <Th>业务身份</Th>
                <Th>账号状态</Th>
                <Th>最近登录</Th>
                <Th className="text-right">操作</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="cursor-pointer border-b border-[#f0f2f7] transition last:border-0 hover:bg-[#fafbff]" onClick={() => setSelectedId(row.id)}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={row.name} size={32} />
                      <div className="leading-tight">
                        <p className="text-[13px] font-medium text-ink">{row.name}</p>
                        <p className="text-[11px] text-muted">{row.account} · {row.title}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <p className="text-[12px] text-ink">{row.schoolName ?? "平台中心"}</p>
                    <p className="text-[11px] text-muted">{row.department || "—"}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {row.grants.map((item) => (
                        <Badge key={item.type} tone={item.qualification === "valid" ? GRANT_TONES[item.type] : "amber"}>
                          {item.label}
                          {item.qualification !== "valid" ? " · 待核验" : ""}
                        </Badge>
                      ))}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={row.status === "active" ? "green" : row.status === "pending" ? "amber" : "rose"} dot>
                      {STATUS_LABELS[row.status]}
                    </Badge>
                  </Td>
                  <Td>
                    <span className="text-[12px] text-muted">{fmtRelative(row.lastLoginAt)}</span>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); setSelectedId(row.id); }}>
                      查看
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? <Empty title="没有匹配的账号" desc="调整筛选条件，或由平台管理员创建新账号。" icon={Filter} /> : null}
      </Card>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `${selected.name} · ${selected.account}` : "用户详情"}
        desc={selected ? `${selected.schoolName ?? "平台中心"} · ${selected.department} · ${selected.title}` : undefined}
      >
        {selected ? (
          <UserDetail
            user={selected}
            onAction={(next) => openDialog(next)}
            canStatus={canStatus}
            canVerifySchool={canVerifySchool}
            canGrant={canGrant}
            canVerifyGrant={canVerifyGrant}
            canQuota={canQuota}
            canRequest={has("request:create")}
            onQuotaSaved={load}
          />
        ) : null}
      </Drawer>

      <DialogModal dialog={dialog} reason={reason} setReason={setReason} onClose={() => setDialog(null)} onSubmit={run} />

      {createOpen ? <CreateUserModal schools={schools} onClose={() => setCreateOpen(false)} onCreated={load} /> : null}
    </AppShell>
  );
}

function UserDetail({
  user,
  onAction,
  canStatus,
  canVerifySchool,
  canGrant,
  canVerifyGrant,
  canQuota,
  canRequest,
  onQuotaSaved
}: {
  user: UserRow;
  onAction: (dialog: Dialog) => void;
  canStatus: boolean;
  canVerifySchool: boolean;
  canGrant: boolean;
  canVerifyGrant: boolean;
  canQuota: boolean;
  canRequest: boolean;
  onQuotaSaved: () => Promise<void>;
}) {
  const { token, user: me } = useSession();
  const toast = useToast();
  const [compute, setCompute] = useState(String(user.quota.computeHours));
  const [storage, setStorage] = useState(String(user.quota.storageGb));
  const [grantType, setGrantType] = useState<GrantType>("teaching_teacher");
  const [grantNote, setGrantNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCompute(String(user.quota.computeHours));
    setStorage(String(user.quota.storageGb));
  }, [user.quota.computeHours, user.quota.storageGb]);

  async function saveQuota() {
    setSaving(true);
    try {
      await api(`/api/users/${user.id}/quota`, { method: "PATCH", token, body: { computeHours: Number(compute), storageGb: Number(storage) } });
      toast.push("green", "配额已更新");
      await onQuotaSaved();
    } catch (error) {
      toast.push("rose", "配额更新失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  async function addGrant() {
    setSaving(true);
    try {
      await api(`/api/users/${user.id}/grants`, { method: "POST", token, body: { type: grantType, note: grantNote } });
      toast.push("green", "身份已授予", "需要核验的身份会进入待核验");
      setGrantNote("");
      await onQuotaSaved();
    } catch (error) {
      toast.push("rose", "授权失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  async function removeGrant(type: GrantType) {
    setSaving(true);
    try {
      await api(`/api/users/${user.id}/grants/${type}`, { method: "DELETE", token, body: { reason: "管理员撤销" } });
      toast.push("green", "身份已撤销");
      await onQuotaSaved();
    } catch (error) {
      toast.push("rose", "撤销失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  const role = primaryGrant(user.grants);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Avatar name={user.name} size={48} />
        <div>
          <p className="text-[13px] font-medium text-ink">{user.email}</p>
          <p className="text-[12px] text-muted">{user.phone || "未填写手机号"} · 注册于 {fmtDateTime(user.createdAt)}</p>
        </div>
        <Badge tone={user.status === "active" ? "green" : user.status === "pending" ? "amber" : "rose"} className="ml-auto" dot>
          {STATUS_LABELS[user.status]}
        </Badge>
      </div>

      <section className="rounded-lg border border-line">
        <header className="flex items-center justify-between border-b border-[#f0f2f7] px-3 py-2">
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
            <BadgeCheck className="h-3.5 w-3.5 text-[#175cd3]" /> 学校身份
          </span>
          {user.schoolVerified ? <Badge tone="green">已核验</Badge> : <Badge tone="amber">待核验</Badge>}
        </header>
        <div className="space-y-2 px-3 py-3 text-[12px]">
          <div className="flex justify-between">
            <span className="text-muted">归属学校</span>
            <span className="text-ink">{user.schoolName ?? "平台中心（无需学校核验）"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">学号 / 工号</span>
            <span className="text-ink">{user.studentNo || user.staffNo || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">核验时间</span>
            <span className="text-ink">{fmtDateTime(user.schoolVerifiedAt)}</span>
          </div>
          {!user.schoolVerified && canVerifySchool ? (
            <Button size="sm" variant="subtle" icon={Check} className="mt-1 w-full" onClick={() => onAction({ kind: "verify", user })}>
              核验学校身份
            </Button>
          ) : null}
        </div>
      </section>

      <section className="rounded-lg border border-line">
        <header className="flex items-center justify-between border-b border-[#f0f2f7] px-3 py-2">
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
            <KeyRound className="h-3.5 w-3.5 text-[#5925dc]" /> 六类授权身份
          </span>
          <span className="text-[11px] text-muted">共 {user.grants.length} 项</span>
        </header>
        <div className="divide-y divide-[#f0f2f7]">
          {user.grants.map((item) => (
            <div key={item.type} className="px-3 py-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge tone={GRANT_TONES[item.type]}>{item.label}</Badge>
                  <Badge tone={item.qualification === "valid" ? "green" : item.qualification === "pending" ? "amber" : "rose"}>
                    {item.qualification === "valid" ? "已核验" : item.qualification === "pending" ? "待核验" : "已失效"}
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  {canVerifyGrant && item.qualification !== "valid" ? (
                    <Button size="sm" variant="ghost" icon={Check} onClick={() => onAction({ kind: "grant", user, grant: item.type })}>
                      核验
                    </Button>
                  ) : null}
                  {canGrant ? (
                    <Button size="sm" variant="ghost" icon={Trash2} className="text-[#b42318]" onClick={() => void removeGrant(item.type)}>
                      撤销
                    </Button>
                  ) : null}
                </div>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {item.note || "无授权备注"} · 授予人 {item.grantedBy} · {fmtDateTime(item.grantedAt)}
              </p>
            </div>
          ))}
        </div>
        {canGrant ? (
          <div className="flex flex-wrap items-end gap-2 border-t border-[#f0f2f7] bg-[#fafbfe] px-3 py-3">
            <Select className="h-8 w-[148px] text-[12px]" value={grantType} onChange={(event) => setGrantType(event.target.value as GrantType)}>
              {(Object.keys(GRANT_LABELS) as GrantType[]).map((type) => (
                <option key={type} value={type} disabled={user.grants.some((grant) => grant.type === type)}>
                  {GRANT_LABELS[type]}
                </option>
              ))}
            </Select>
            <Input className="h-8 min-w-[140px] flex-1 text-[12px]" placeholder="授权备注" value={grantNote} onChange={(event) => setGrantNote(event.target.value)} />
            <Button size="sm" variant="subtle" icon={Plus} loading={saving} onClick={() => void addGrant()}>
              授予
            </Button>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-line">
        <header className="flex items-center justify-between border-b border-[#f0f2f7] px-3 py-2">
          <span className="text-[12px] font-medium text-ink">算力与存储配额</span>
          <span className="text-[11px] text-muted">
            已用 {user.quota.usedComputeHours}h / {user.quota.usedStorageGb}GB
          </span>
        </header>
        <div className="space-y-3 px-3 py-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-muted">算力</span>
              <span className="text-ink">
                {user.quota.usedComputeHours} / {user.quota.computeHours} 小时
              </span>
            </div>
            <Progress value={pct(user.quota.usedComputeHours, user.quota.computeHours)} />
          </div>
          {canQuota ? (
            <div className="flex items-end gap-2">
              <Field label="算力（小时）" className="flex-1">
                <Input className="h-8 text-[12px]" value={compute} onChange={(event) => setCompute(event.target.value)} inputMode="numeric" />
              </Field>
              <Field label="存储（GB）" className="flex-1">
                <Input className="h-8 text-[12px]" value={storage} onChange={(event) => setStorage(event.target.value)} inputMode="numeric" />
              </Field>
              <Button size="sm" variant="secondary" loading={saving} onClick={() => void saveQuota()}>
                保存
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-muted">配额由平台管理员分配，参赛资格不改变配额。</p>
          )}
        </div>
      </section>

      {(canStatus || canRequest) ? (
        <section className="rounded-lg border border-line px-3 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {canStatus && user.status !== "disabled" ? (
              <Button size="sm" variant="secondary" icon={CircleSlash} onClick={() => onAction({ kind: "status", user, status: "disabled" })}>
                停用账号
              </Button>
            ) : null}
            {canStatus && user.status === "disabled" ? (
              <Button size="sm" variant="subtle" icon={Check} onClick={() => onAction({ kind: "status", user, status: "active" })}>
                启用账号
              </Button>
            ) : null}
            {canRequest && user.schoolId === me?.schoolId && user.id !== me?.id ? (
              <Button size="sm" variant="ghost" icon={ShieldAlert} onClick={() => onAction({ kind: "request", user })}>
                发起账号处置申请
              </Button>
            ) : null}
            {role && user.schoolVerified ? <Badge tone="blue" className="ml-auto">主身份：{GRANT_LABELS[role.type]}</Badge> : null}
          </div>
          {!canStatus ? <p className="mt-2 text-[11px] text-muted">教师与校管理员不能直接停用账号，只能向平台管理员提交处置申请。</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function DialogModal({
  dialog,
  reason,
  setReason,
  onClose,
  onSubmit
}: {
  dialog: Dialog;
  reason: string;
  setReason: (value: string) => void;
  onClose: () => void;
  onSubmit: (request: () => Promise<void>, success: string) => Promise<void>;
}) {
  const { token } = useSession();
  const [qualification, setQualification] = useState<"valid" | "invalid">("valid");
  const [requestAction, setRequestAction] = useState<"disable" | "restore">("disable");

  if (!dialog) return null;

  const titles: Record<NonNullable<Dialog>["kind"], string> = {
    status: "更新账号状态",
    verify: "核验学校身份",
    grant: "核验业务资格",
    request: "发起账号处置申请"
  };

  return (
    <Modal open onClose={onClose} title={titles[dialog.kind]} desc={`${dialog.user.name} · ${dialog.user.account}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (dialog.kind === "status") {
                void onSubmit(async () => {
                  await api(`/api/users/${dialog.user.id}/status`, { method: "POST", token, body: { status: dialog.status, reason } });
                }, dialog.status === "disabled" ? "账号已停用" : "账号已启用");
              }
              if (dialog.kind === "verify") {
                void onSubmit(async () => {
                  await api(`/api/users/${dialog.user.id}/verify-school`, { method: "POST", token, body: { reason } });
                }, "学校身份核验通过");
              }
              if (dialog.kind === "grant") {
                void onSubmit(async () => {
                  await api(`/api/users/${dialog.user.id}/grants/${dialog.grant}`, { method: "PATCH", token, body: { qualification, reason } });
                }, qualification === "valid" ? "业务资格已核验" : "已驳回该身份");
              }
              if (dialog.kind === "request") {
                void onSubmit(async () => {
                  await api("/api/requests", { method: "POST", token, body: { targetId: dialog.user.id, action: requestAction, reason } });
                }, "处置申请已提交");
              }
            }}
          >
            确认
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {dialog.kind === "status" ? (
          <p className="rounded-lg bg-[#f8fafc] px-3 py-2 text-[12px] text-muted">
            停用会阻止新的登录与业务操作，但历史提交、成绩与教学记录保留。启用要求学校身份与需要核验的业务资格均已通过。
          </p>
        ) : null}
        {dialog.kind === "verify" ? (
          <p className="rounded-lg bg-[#f8fafc] px-3 py-2 text-[12px] text-muted">
            核验依据为学号/工号与学校名册一致，学校资质需先通过平台核验。核验通过后，学生身份自动生效。
          </p>
        ) : null}
        {dialog.kind === "grant" ? (
          <div>
            <Field label="核验结果">
              <Select value={qualification} onChange={(event) => setQualification(event.target.value as "valid" | "invalid")}>
                <option value="valid">核验通过</option>
                <option value="invalid">驳回（资格失效）</option>
              </Select>
            </Field>
            <p className="mt-2 rounded-lg bg-[#fffaeb] px-3 py-2 text-[12px] text-[#b54708]">
              {GRANT_LABELS[dialog.grant]}：{dialog.grant === "competition_expert" ? "核验通过后才可接受赛事与队伍指派。" : "核验通过后身份开始生效。"}
            </p>
          </div>
        ) : null}
        {dialog.kind === "request" ? (
          <Field label="申请类型">
            <Select value={requestAction} onChange={(event) => setRequestAction(event.target.value as "disable" | "restore")}>
              <option value="disable">申请停用账号</option>
              <option value="restore">申请恢复账号</option>
            </Select>
          </Field>
        ) : null}
        <Field label="原因 / 依据" hint="会写入操作日志，供后续追溯">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="例如：学号与教务名册一致 / 离岗申请" />
        </Field>
      </div>
    </Modal>
  );
}

function CreateUserModal({ schools, onClose, onCreated }: { schools: SchoolRow[]; onClose: () => void; onCreated: () => Promise<void> }) {
  const { token } = useSession();
  const toast = useToast();
  const [form, setForm] = useState({
    name: "",
    account: "",
    email: "",
    phone: "",
    department: "",
    title: "",
    schoolId: schools[0]?.id ?? "",
    grantType: "student" as GrantType
  });
  const [loading, setLoading] = useState(false);

  function update(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit() {
    setLoading(true);
    try {
      await api("/api/users", { method: "POST", token, body: { ...form, schoolId: form.schoolId || null } });
      toast.push("green", "账号已创建", "新账号进入待核验，需核验学校身份后才能启用");
      await onCreated();
      onClose();
    } catch (error) {
      toast.push("rose", "创建失败", error instanceof Error ? error.message : "");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="新建账号"
      desc="账号状态初始为待核验；学生需学号，其他身份使用工号"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button variant="primary" loading={loading} onClick={() => void submit()} icon={UserPlus}>创建</Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="姓名"><Input value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="如 周明远" /></Field>
        <Field label="账号（学号/工号）"><Input value={form.account} onChange={(event) => update("account", event.target.value)} placeholder="如 2024010133" /></Field>
        <Field label="邮箱"><Input value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@school.edu.cn" /></Field>
        <Field label="手机号"><Input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="选填" /></Field>
        <Field label="学校">
          <Select value={form.schoolId} onChange={(event) => update("schoolId", event.target.value)}>
            <option value="">平台中心（无学校）</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>{school.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="初始业务身份">
          <Select value={form.grantType} onChange={(event) => update("grantType", event.target.value)}>
            {(Object.keys(GRANT_LABELS) as GrantType[]).map((type) => (
              <option key={type} value={type}>{GRANT_LABELS[type]}</option>
            ))}
          </Select>
        </Field>
        <Field label="院系 / 班级"><Input value={form.department} onChange={(event) => update("department", event.target.value)} placeholder="如 软件工程 2024 级" /></Field>
        <Field label="职称 / 身份"><Input value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="如 本科生 / 讲师" /></Field>
      </div>
      <p className="mt-3 rounded-lg bg-[#f8fafc] px-3 py-2 text-[11px] leading-5 text-muted">
        同一账号可持有多类身份，创建后可在详情中继续授予。初始密码为 123456，正式环境应改为邀请激活。
      </p>
    </Modal>
  );
}
