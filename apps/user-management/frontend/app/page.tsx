"use client";

import {
  Activity,
  Bell,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleUserRound,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Users,
  X
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4101";

type UserRole = "platform_admin" | "school_admin" | "teacher" | "expert" | "student";
type UserStatus = "active" | "pending" | "disabled";
type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  school: string;
  department: string;
  schoolVerified: boolean;
  qualificationVerified: boolean;
  joinedAt: string;
  lastActive: string;
};
type Overview = {
  stats: { total: number; active: number; pending: number; verified: number; schools: number };
  byRole: Array<{ role: UserRole; count: number }>;
  recentAudit: Array<{ id: string; actor: string; action: string; target: string; at: string; tone: string }>;
};

const roleLabels: Record<UserRole, string> = {
  platform_admin: "平台管理员",
  school_admin: "校管理员",
  teacher: "教师",
  expert: "专家",
  student: "学生"
};

// 页面只保存后端返回的对象；身份标签仅用于展示，权限判断由 API 负责。
const statusLabels: Record<UserStatus, string> = {
  active: "正常",
  pending: "待核验",
  disabled: "已停用"
};

export default function Page() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [embedded, setEmbedded] = useState(false);

  async function loadUsers(nextRole = role, nextStatus = status, nextQuery = query) {
    // 概览和列表并行请求，筛选变化时保持顶部统计与表格同步。
    const params = new URLSearchParams({ role: nextRole, status: nextStatus, q: nextQuery });
    const [overviewResponse, usersResponse] = await Promise.all([
      fetch(`${API}/api/overview`),
      fetch(`${API}/api/users?${params}`)
    ]);
    if (!overviewResponse.ok || !usersResponse.ok) throw new Error("无法读取用户数据");
    setOverview(await overviewResponse.json());
    setUsers((await usersResponse.json()).users);
  }

  useEffect(() => {
    loadUsers().catch(() => setNotice("后端未启动，请运行 npm run dev:user")).finally(() => setLoading(false));
    setEmbedded(new URLSearchParams(window.location.search).get("embedded") === "1");
  }, []);

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => loadUsers().catch(() => setNotice("筛选失败")), 220);
    return () => clearTimeout(timer);
  }, [query, role, status]);

  async function verifyUser(user: UserRecord) {
    // 学校已核验的专家只补业务资格；其他用户一次完成学校与资格核验。
    const scope = user.schoolVerified && user.role === "expert" ? "qualification" : "all";
    const response = await fetch(`${API}/api/users/${user.id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope })
    });
    if (!response.ok) return setNotice((await response.json()).error || "核验失败");
    setNotice(`${user.name} 已完成核验`);
    await loadUsers();
  }

  async function toggleStatus(user: UserRecord) {
    const nextStatus: UserStatus = user.status === "disabled" ? "active" : "disabled";
    const response = await fetch(`${API}/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    if (response.ok) {
      setNotice(`${user.name} 已${nextStatus === "disabled" ? "停用" : "启用"}`);
      await loadUsers();
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const data = new FormData(event.currentTarget);
    const response = await fetch(`${API}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(data))
    });
    const result = await response.json();
    setSubmitting(false);
    if (!response.ok) return setNotice(result.error || "创建失败");
    setShowCreate(false);
    setNotice(`已创建 ${result.name}，账号进入待核验状态`);
    await loadUsers();
  }

  return (
    <main className={`flex min-h-screen ${embedded ? "is-embedded" : ""}`}>
      <aside className="module-sidebar hidden w-[238px] shrink-0 flex-col bg-[#111827] text-white lg:flex">
        <div className="flex h-[78px] items-center gap-3 border-b border-white/10 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#dbe5ff] text-[#294cc9] shadow-lg shadow-blue-950/30">
            <GraduationCap size={23} />
          </div>
          <div>
            <div className="text-[15px] font-semibold tracking-wide">启明教育云</div>
            <div className="mt-0.5 text-[9px] tracking-[0.18em] text-white/40">IDENTITY CENTER</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-6">
          <Nav icon={<LayoutDashboard size={18} />} label="工作概览" />
          <Nav icon={<Users size={18} />} label="用户管理" active />
          <Nav icon={<ShieldCheck size={18} />} label="角色与授权" />
          <Nav icon={<Building2 size={18} />} label="学校与组织" />
          <Nav icon={<BookOpenCheck size={18} />} label="教学关系" />
          <Nav icon={<Activity size={18} />} label="审计记录" />
        </nav>
        <div className="m-3 rounded-2xl border border-white/10 bg-white/[0.055] p-4">
          <div className="mb-2 flex items-center gap-2 text-[11px] text-white/80">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,.1)]" />
            系统运行正常
          </div>
          <p className="text-[10px] leading-5 text-white/40">身份服务 · API 4/4<br />最后检查 10:42:18</p>
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
          <Avatar name="周明远" index={0} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium">周明远</div>
            <div className="text-[9px] text-white/40">平台管理员</div>
          </div>
          <MoreHorizontal size={17} className="text-white/40" />
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <header className="module-header flex h-[78px] items-center justify-between border-b border-[#e7eaf0] bg-white/75 px-5 backdrop-blur-xl md:px-8">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.16em] text-[#71809b]">USER & ACCESS</div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">用户与权限管理</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="hidden rounded-xl border border-[#e4e8ef] bg-white p-2.5 text-[#78849a] shadow-sm sm:block">
              <Bell size={17} />
            </div>
            <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 rounded-xl bg-[#3157d5] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5">
              <Plus size={16} /> 新建用户
            </button>
          </div>
        </header>

        <div className={`module-content soft-grid min-h-[calc(100vh-78px)] p-4 md:p-7`}>
          <div className="mx-auto max-w-[1500px]">
            <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
              <div>
                <p className="text-sm font-medium text-[#263653]">统一身份是教学和竞赛权限的基础</p>
                <p className="mt-1.5 max-w-2xl text-[11px] leading-5 text-[#7a879b]">账号、学校身份和业务授权分层管理。教师与指导老师共用用户资料，但教学教师、竞赛指导、竞赛专家分别授权。</p>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-[#68758a]">
                <CheckCircle2 size={14} className="text-emerald-600" />
                数据更新于刚刚
                <ChevronDown size={13} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="全部用户" value={overview?.stats.total ?? "—"} note="覆盖平台与学校组织" icon={<Users size={18} />} color="blue" />
              <StatCard label="正常账号" value={overview?.stats.active ?? "—"} note="可正常登录与操作" icon={<CircleUserRound size={18} />} color="green" />
              <StatCard label="待核验" value={overview?.stats.pending ?? "—"} note="需要管理员处理" icon={<ShieldCheck size={18} />} color="amber" />
              <StatCard label="完整资格" value={overview?.stats.verified ?? "—"} note="学校与业务资格均通过" icon={<UserCog size={18} />} color="violet" />
            </div>

            <div className="mt-5 grid gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="overflow-hidden rounded-2xl border border-[#e5e9f0] bg-white shadow-[0_12px_36px_rgba(30,44,70,.06)]">
                <div className="flex flex-col gap-3 border-b border-[#edf0f5] p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative min-w-0 flex-1 lg:max-w-[320px]">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa5b6]" />
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索姓名、邮箱、学校或用户 ID" className="h-10 w-full rounded-xl border border-[#e3e7ee] bg-[#fafbfc] pl-9 pr-3 text-xs outline-none transition focus:border-[#9aade6] focus:bg-white" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Select value={role} onChange={setRole} options={[["all", "全部身份"], ...Object.entries(roleLabels)]} />
                    <Select value={status} onChange={setStatus} options={[["all", "全部状态"], ["active", "正常"], ["pending", "待核验"], ["disabled", "已停用"]]} />
                    <button className="grid h-10 w-10 place-items-center rounded-xl border border-[#e3e7ee] bg-white text-[#69768a]"><SlidersHorizontal size={15} /></button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] border-collapse text-left">
                    <thead>
                      <tr className="bg-[#fafbfc] text-[9px] uppercase tracking-[0.1em] text-[#8a96a9]">
                        <th className="px-5 py-3 font-semibold">用户</th>
                        <th className="px-4 py-3 font-semibold">角色身份</th>
                        <th className="px-4 py-3 font-semibold">学校 / 组织</th>
                        <th className="px-4 py-3 font-semibold">核验状态</th>
                        <th className="px-4 py-3 font-semibold">账号状态</th>
                        <th className="px-4 py-3 font-semibold">最近活跃</th>
                        <th className="px-4 py-3 font-semibold">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan={7} className="h-64 text-center"><Loader2 className="mx-auto animate-spin text-[#3157d5]" /></td></tr>
                      ) : users.map((user, index) => (
                        <tr key={user.id} className="border-t border-[#eef1f5] text-xs transition hover:bg-[#f8faff]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar name={user.name} index={index} />
                              <div>
                                <div className="font-semibold text-[#1f2a3d]">{user.name}</div>
                                <div className="mt-0.5 text-[9px] text-[#8995a7]">{user.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5"><RoleBadge role={user.role} /></td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#3b475a]">{user.school}</div>
                            <div className="mt-0.5 text-[9px] text-[#98a2b2]">{user.department}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <span className={`h-1.5 w-1.5 rounded-full ${user.schoolVerified ? "bg-emerald-500" : "bg-amber-400"}`} />
                              <span className="text-[10px] text-[#657187]">{user.schoolVerified ? "学校已核验" : "待学校核验"}</span>
                            </div>
                            {(user.role === "teacher" || user.role === "expert") && (
                              <div className={`mt-1 text-[9px] ${user.qualificationVerified ? "text-emerald-600" : "text-amber-600"}`}>{user.qualificationVerified ? "业务资格有效" : "业务资格待核验"}</div>
                            )}
                          </td>
                          <td className="px-4 py-3.5"><StatusBadge status={user.status} /></td>
                          <td className="px-4 py-3.5 text-[10px] text-[#7f8a9e]">{user.lastActive}</td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1">
                              {(!user.schoolVerified || (["teacher", "expert"].includes(user.role) && !user.qualificationVerified)) && (
                                <button onClick={() => verifyUser(user)} className="rounded-lg border border-[#ccd7fb] bg-[#f4f7ff] px-2.5 py-1.5 text-[9px] font-semibold text-[#3157d5]">核验</button>
                              )}
                              <button onClick={() => toggleStatus(user)} className="rounded-lg px-2 py-1.5 text-[9px] text-[#7d899b] hover:bg-[#eef2f8] hover:text-[#3157d5]">{user.status === "disabled" ? "启用" : "停用"}</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-[#eef1f5] px-5 py-3 text-[10px] text-[#8792a4]">
                  <span>显示 {users.length} 位用户</span>
                  <span>第 1 页 · 每页 20 条</span>
                </div>
              </div>

              <div className="space-y-5">
                <div className="rounded-2xl border border-[#e5e9f0] bg-white p-5 shadow-[0_12px_36px_rgba(30,44,70,.06)]">
                  <div className="mb-4 flex items-center justify-between">
                    <div><p className="text-[10px] font-bold tracking-[0.14em] text-[#71809b]">ROLE MIX</p><h2 className="mt-1 text-base font-semibold">身份分布</h2></div>
                    <span className="text-[9px] text-[#95a0b1]">共 {overview?.stats.total || 0} 人</span>
                  </div>
                  <div className="space-y-3">
                    {overview?.byRole.map((item) => (
                      <div key={item.role}>
                        <div className="mb-1.5 flex items-center justify-between text-[10px]"><span className="text-[#5c687a]">{roleLabels[item.role]}</span><b className="font-semibold text-[#344158]">{item.count}</b></div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#f0f2f6]"><div className="h-full rounded-full bg-[#5575e5]" style={{ width: `${Math.max(8, item.count / (overview.stats.total || 1) * 100)}%` }} /></div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#132242] p-5 text-white shadow-[0_18px_45px_rgba(20,38,73,.2)]">
                  <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.13em] text-blue-200"><Activity size={14} /> RECENT AUDIT</div>
                  <div className="mt-5 space-y-4">
                    {overview?.recentAudit.map((item) => (
                      <div key={item.id} className="flex gap-3">
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.tone === "green" ? "bg-emerald-400" : item.tone === "amber" ? "bg-amber-400" : "bg-blue-400"}`} />
                        <div><div className="text-[10px] leading-4 text-white/85"><b>{item.actor}</b> {item.action} · {item.target}</div><div className="mt-1 text-[8px] text-white/35">{item.at}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0d1629]/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setShowCreate(false); }}>
          <form onSubmit={createUser} className="w-full max-w-[520px] rounded-3xl border border-white/70 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div><p className="text-[9px] font-bold tracking-[0.17em] text-[#6376a4]">NEW IDENTITY</p><h2 className="mt-1 text-xl font-semibold">创建用户</h2><p className="mt-1 text-[11px] text-[#7c889b]">新账号默认进入待核验状态。</p></div>
              <button type="button" onClick={() => setShowCreate(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f5f9] text-[#6f7b8f]"><X size={16} /></button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="姓名"><input name="name" required className="form-input" placeholder="例如：张明" /></Field>
              <Field label="角色"><select name="role" className="form-input" defaultValue="student">{Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
              <Field label="邮箱" wide><input name="email" type="email" required className="form-input" placeholder="name@school.edu.cn" /></Field>
              <Field label="学校"><input name="school" className="form-input" defaultValue="启明大学" /></Field>
              <Field label="院系 / 部门"><input name="department" className="form-input" placeholder="软件工程 2024 级" /></Field>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#e2e6ed] px-4 py-2.5 text-xs text-[#647085]">取消</button>
              <button disabled={submitting} className="flex items-center gap-2 rounded-xl bg-[#3157d5] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60">{submitting && <Loader2 size={14} className="animate-spin" />}创建用户</button>
            </div>
          </form>
        </div>
      )}

      {notice && (
        <button onClick={() => setNotice("")} className="fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-2xl bg-[#172033] px-4 py-3 text-left text-[11px] text-white shadow-2xl">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />{notice}<X size={14} className="ml-2 text-white/40" />
        </button>
      )}
      <style jsx global>{`
        .form-input { height: 42px; width: 100%; border-radius: 11px; border: 1px solid #e2e6ed; background: #fafbfc; padding: 0 12px; font-size: 12px; color: #263348; outline: none; }
        .form-input:focus { border-color: #91a8e7; background: white; box-shadow: 0 0 0 3px rgba(49,87,213,.07); }
      `}</style>
    </main>
  );
}

function Nav({ icon, label, active = false }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return <button className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[11px] transition ${active ? "bg-white/[0.1] text-white" : "text-white/48 hover:bg-white/[0.05] hover:text-white/80"}`}><span className={active ? "text-[#b9c8ff]" : ""}>{icon}</span>{label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#8ea9ff]" />}</button>;
}

function StatCard({ label, value, note, icon, color }: { label: string; value: number | string; note: string; icon: React.ReactNode; color: string }) {
  const palette: Record<string, string> = { blue: "bg-blue-50 text-blue-600", green: "bg-emerald-50 text-emerald-600", amber: "bg-amber-50 text-amber-600", violet: "bg-violet-50 text-violet-600" };
  return <div className="rounded-2xl border border-[#e5e9f0] bg-white p-4 shadow-[0_10px_30px_rgba(30,44,70,.05)]"><div className="flex items-start justify-between"><div><p className="text-[10px] font-medium text-[#7b879b]">{label}</p><div className="mt-2 text-[28px] font-semibold tracking-[-0.04em] text-[#1d293b]">{value}</div></div><div className={`grid h-10 w-10 place-items-center rounded-xl ${palette[color]}`}>{icon}</div></div><p className="mt-3 text-[9px] text-[#98a2b2]">{note}</p></div>;
}

function Avatar({ name, index }: { name: string; index: number }) {
  const colors = ["from-blue-500 to-indigo-600", "from-emerald-500 to-teal-600", "from-orange-400 to-rose-500", "from-violet-500 to-purple-600"];
  return <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${colors[index % colors.length]} text-[11px] font-semibold text-white shadow-sm`}>{name.slice(-2)}</div>;
}

function RoleBadge({ role }: { role: UserRole }) {
  const style: Record<UserRole, string> = { platform_admin: "bg-[#ecf0ff] text-[#3157c9]", school_admin: "bg-[#eaf7f1] text-[#218469]", teacher: "bg-[#fff5e5] text-[#aa6b16]", expert: "bg-[#f5edff] text-[#7c49b7]", student: "bg-[#f1f4f8] text-[#59677b]" };
  return <span className={`inline-flex rounded-lg px-2.5 py-1 text-[9px] font-semibold ${style[role]}`}>{roleLabels[role]}</span>;
}

function StatusBadge({ status }: { status: UserStatus }) {
  const style: Record<UserStatus, string> = { active: "bg-emerald-50 text-emerald-700", pending: "bg-amber-50 text-amber-700", disabled: "bg-slate-100 text-slate-500" };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-medium ${style[status]}`}><i className="h-1.5 w-1.5 rounded-full bg-current" />{statusLabels[status]}</span>;
}

function Select({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: string[][] }) {
  return <select value={value} onChange={(event) => onChange(event.target.value)} className="h-10 rounded-xl border border-[#e3e7ee] bg-white px-3 text-[10px] text-[#657187] outline-none">{options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>;
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? "sm:col-span-2" : ""}><span className="mb-1.5 block text-[10px] font-medium text-[#5d697c]">{label}</span>{children}</label>;
}

