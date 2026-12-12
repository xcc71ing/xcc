"use client";

import { Building2, CheckCircle2, MapPin, Plus, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Input, Modal, Select, Stat, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { SchoolRow } from "@/lib/types";

export default function SchoolsPage() {
  const { token, has } = useSession();
  const toast = useToast();
  const [schools, setSchools] = useState<SchoolRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", type: "本科", city: "", contact: "" });
  const [saving, setSaving] = useState(false);

  const canWrite = has("school:write");

  async function load() {
    if (!token) return;
    try {
      const data = await api<{ schools: SchoolRow[] }>("/api/schools", { token });
      setSchools(data.schools);
    } catch (error) {
      toast.push("rose", "加载失败", error instanceof Error ? error.message : "");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function toggleVerify(school: SchoolRow) {
    setSaving(true);
    try {
      await api(`/api/schools/${school.id}`, { method: "PATCH", token, body: { verified: !school.verified } });
      toast.push("green", school.verified ? "已取消学校资质核验" : "学校资质已核验");
      await load();
    } catch (error) {
      toast.push("rose", "操作失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  async function create() {
    setSaving(true);
    try {
      await api("/api/schools", { method: "POST", token, body: form });
      toast.push("green", "学校已创建", "新增学校需完成资质核验后才可为用户核验学校身份");
      setOpen(false);
      setForm({ name: "", type: "本科", city: "", contact: "" });
      await load();
    } catch (error) {
      toast.push("rose", "创建失败", error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  }

  const verifiedCount = schools.filter((school) => school.verified).length;
  const totalUsers = schools.reduce((sum, school) => sum + school.users, 0);

  return (
    <AppShell
      title="学校与资质核验"
      subtitle="学校是校审与学校身份的绑定依据，未核验学校不能核验个人身份"
      actions={canWrite ? <Button size="sm" variant="primary" icon={Plus} onClick={() => setOpen(true)}>新增学校</Button> : <Badge tone="slate">{has("school:read") ? "本校只读" : "无权查看"}</Badge>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="已接入学校" value={schools.length} hint="平台统一配置" icon={Building2} tone="blue" />
        <Stat label="资质已核验" value={verifiedCount} hint="可核验本校用户身份" icon={ShieldCheck} tone="green" />
        <Stat label="学校账号数" value={totalUsers} hint="不含平台中心账号" icon={Users} tone="violet" />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {loading ? (
          <div className="h-44 animate-pulse rounded-xl border border-line bg-white" />
        ) : schools.length === 0 ? (
          <Card className="xl:col-span-2"><Empty title="暂无学校" desc="由平台管理员新增学校并完成资质核验。" icon={Building2} /></Card>
        ) : (
          schools.map((school) => (
            <Card
              key={school.id}
              title={
                <span className="flex items-center gap-2">
                  {school.name}
                  <Badge tone={school.type === "本科" ? "blue" : "cyan"}>{school.type}</Badge>
                </span>
              }
              desc={
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3 w-3" /> {school.city || "未填写城市"} · {school.contact || "未填写联系人"}
                </span>
              }
              action={
                <Badge tone={school.verified ? "green" : "amber"} dot>
                  {school.verified ? "资质已核验" : "待资质核验"}
                </Badge>
              }
            >
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "账号", value: school.users },
                  { label: "学生", value: school.students },
                  { label: "待核验", value: school.pending }
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-line bg-[#fafbfe] py-2.5">
                    <p className="text-[18px] font-semibold text-ink">{item.value}</p>
                    <p className="text-[11px] text-muted">{item.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-muted">接入时间 {school.createdAt}</span>
                {canWrite ? (
                  <Button size="sm" variant={school.verified ? "ghost" : "subtle"} icon={CheckCircle2} loading={saving} onClick={() => void toggleVerify(school)}>
                    {school.verified ? "取消核验" : "核验学校资质"}
                  </Button>
                ) : null}
              </div>
            </Card>
          ))
        )}
      </div>

      {!canWrite ? (
        <Card className="mt-5" title="为什么学校资质要先核验">
          <p className="text-[12px] leading-6 text-muted">
            校管理员的审核权限绑定已核验的学校标识，而不是用户自行填写的学校名称。学校资质未通过前，本校用户的学校身份也保持待核验；
            平台管理员维护学校配置，校管理员只能查看本校信息并提交核验申请。
          </p>
        </Card>
      ) : null}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新增学校"
        desc="新增后处于未核验状态，核验通过才可用于个人身份核验"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={() => void create()}>创建学校</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="学校名称"><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="如 启明大学" /></Field>
          <Field label="学校类型">
            <Select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
              <option value="本科">本科</option>
              <option value="高职">高职</option>
            </Select>
          </Field>
          <Field label="所在城市"><Input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="如 合肥" /></Field>
          <Field label="联系人"><Input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} placeholder="如 教务处 李若岚" /></Field>
        </div>
      </Modal>
    </AppShell>
  );
}
