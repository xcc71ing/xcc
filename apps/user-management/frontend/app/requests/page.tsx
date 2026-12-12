"use client";

import { Check, Inbox, Plus, ShieldAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Modal, Select, Tabs, Td, Textarea, Th, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { ApprovalRequest, UserRow } from "@/lib/types";

const ACTION_LABELS = { disable: "停用账号", restore: "恢复账号", delete: "注销账号" } as const;

export default function RequestsPage() {
  const { token, has } = useSession();
  const toast = useToast();
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [canDecide, setCanDecide] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [tab, setTab] = useState<"pending" | "all">("pending");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ targetId: "", action: "disable", reason: "" });
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!token) return;
    try {
      const data = await api<{ requests: ApprovalRequest[]; canDecide: boolean }>("/api/requests", { token });
      setRequests(data.requests);
      setCanDecide(data.canDecide);
      if (data.canDecide || has("request:create")) {
        const list = await api<{ users: UserRow[] }>("/api/users", { token });
        setUsers(list.users);
      }
    } catch (error) {
      toast.push("rose", "加载失败", error instanceof Error ? error.message : "");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const rows = useMemo(() => requests.filter((item) => tab === "all" || item.status === "pending"), [requests, tab]);

  async function decide(id: string, decision: "approved" | "rejected") {
    setSaving(true);
    try {
      await api(`/api/requests/${id}/decide`, { method: "POST", token, body: { decision } });
      toast.push("green", decision === "approved" ? "申请已批准" : "申请已驳回");
      await load();
    } catch (error) {
      toast.push("rose", "操作失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  async function submit() {
    setSaving(true);
    try {
      await api("/api/requests", { method: "POST", token, body: form });
      toast.push("green", "申请已提交", "平台管理员审批后会更新账号状态");
      setOpen(false);
      setForm({ targetId: "", action: "disable", reason: "" });
      await load();
    } catch (error) {
      toast.push("rose", "提交失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  const pending = requests.filter((item) => item.status === "pending").length;

  return (
    <AppShell
      title="账号处置申请"
      subtitle={canDecide ? "审批教师与校管理员提交的账号处置申请" : "教师与校管理员提交申请，由平台管理员审批"}
      actions={
        has("request:create") ? (
          <Button size="sm" variant="primary" icon={Plus} onClick={() => setOpen(true)}>发起申请</Button>
        ) : (
          <Badge tone="blue">{pending} 项待处理</Badge>
        )
      }
    >
      <Card
        title="申请列表"
        desc="申请只改变账号状态，不改变已有的教学、竞赛关系和历史记录"
        action={
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "pending", label: "待处理", count: pending },
              { value: "all", label: "全部", count: requests.length }
            ]}
          />
        }
        flush
      >
        {rows.length === 0 ? (
          <Empty title={canDecide ? "没有待处理申请" : "暂无申请记录"} desc="教师与校管理员可对同校账号发起停用或恢复申请。" icon={Inbox} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead className="bg-[#f8fafc]">
                <tr>
                  <Th>申请人</Th>
                  <Th>对象</Th>
                  <Th>申请动作</Th>
                  <Th>原因</Th>
                  <Th>提交时间</Th>
                  <Th>状态</Th>
                  <Th className="text-right">处理</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-b border-[#f0f2f7] last:border-0">
                    <Td>{item.requesterName}</Td>
                    <Td className="font-medium text-ink">{item.targetName}</Td>
                    <Td>{ACTION_LABELS[item.action]}</Td>
                    <Td className="max-w-[280px] text-[12px] text-muted">{item.reason}</Td>
                    <Td className="whitespace-nowrap text-[12px] text-muted">{fmtDateTime(item.createdAt)}</Td>
                    <Td>
                      <Badge tone={item.status === "pending" ? "amber" : item.status === "approved" ? "green" : "rose"}>
                        {item.status === "pending" ? "待处理" : item.status === "approved" ? "已批准" : "已驳回"}
                      </Badge>
                      {item.decidedBy ? <p className="mt-1 text-[11px] text-muted">{item.decidedBy} · {fmtDateTime(item.decidedAt)}</p> : null}
                    </Td>
                    <Td className="text-right">
                      {canDecide && item.status === "pending" ? (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="subtle" icon={Check} loading={saving} onClick={() => void decide(item.id, "approved")}>批准</Button>
                          <Button size="sm" variant="ghost" icon={X} loading={saving} onClick={() => void decide(item.id, "rejected")}>驳回</Button>
                        </div>
                      ) : (
                        <span className="text-[12px] text-[#98a2b3]">—</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-5" title="为什么教师不能直接删账号">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-[#fafbfe] px-3 py-3">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-ink"><ShieldAlert className="h-3.5 w-3.5 text-[#b54708]" /> 教学关系与账号分离</p>
            <p className="mt-1 text-[12px] leading-5 text-muted">移除某门课程的教学关系，与停用全局账号是两件事。教师能管理授权班级，但不能处置平台账号。</p>
          </div>
          <div className="rounded-lg border border-line bg-[#fafbfe] px-3 py-3">
            <p className="text-[12px] font-medium text-ink">处置留痕</p>
            <p className="mt-1 text-[12px] leading-5 text-muted">申请与审批都会写进操作日志；历史提交、成绩与教学记录在停用后仍保留。</p>
          </div>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="发起账号处置申请"
        desc="只能对本校账号发起申请，需填写原因"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={() => void submit()}>提交申请</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="目标账号">
            <Select value={form.targetId} onChange={(event) => setForm({ ...form, targetId: event.target.value })}>
              <option value="">请选择本校账号</option>
              {users.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.account}（{item.status === "active" ? "正常" : item.status === "pending" ? "待核验" : "已停用"}）</option>
              ))}
            </Select>
          </Field>
          <Field label="申请动作">
            <Select value={form.action} onChange={(event) => setForm({ ...form, action: event.target.value })}>
              <option value="disable">停用账号</option>
              <option value="restore">恢复账号</option>
            </Select>
          </Field>
          <Field label="原因" hint="会写入操作日志">
            <Textarea value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="如：学生办理休学，需暂停账号" />
          </Field>
        </div>
      </Modal>
    </AppShell>
  );
}
