"use client";

import {
  ArrowRight,
  Award,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleGauge,
  ClipboardCheck,
  Crown,
  FileArchive,
  Flag,
  Gauge,
  GraduationCap,
  Loader2,
  Menu,
  Medal,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserRoundCog,
  Users,
  X
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4102";

type Role = "super_admin" | "school_admin" | "advisor" | "expert" | "student";
type Team = {
  id: string;
  name: string;
  competitionId: string;
  school: string;
  track: string;
  group: string;
  status: "pending_school_review" | "active" | "rejected";
  captain: string;
  members: string[];
  advisors: string[];
  score?: number;
  submitted: boolean;
};
type Competition = {
  id: string;
  title: string;
  shortName: string;
  stage: string;
  status: string;
  registrationEnds: string;
  submissionEnds: string;
  tracks: string[];
  entries: number;
};
type Dashboard = {
  role: Role;
  session: { name: string; school: string; title: string };
  stats: { teams: number; pending: number; submitted: number; reviews: number; competitions: number };
  competitions: Competition[];
  teams: Team[];
  submissions: Array<{ id: string; teamId: string; type: string; name: string; size: string; status: string; submittedAt: string }>;
  reviews: Array<{ id: string; teamId: string; score: number; comment: string; expert: string; createdAt: string }>;
  reviewQueue: Array<{ teamId: string; competitionId: string; team: Team; competition: Competition }>;
  activity: Array<{ title: string; meta: string; tone: string }>;
};

const roleOptions: Array<{ value: Role; label: string }> = [
  { value: "super_admin", label: "超级管理员" },
  { value: "school_admin", label: "校管理员" },
  { value: "advisor", label: "指导老师" },
  { value: "expert", label: "评审专家" },
  { value: "student", label: "学生队长" }
];

// 前端状态标签只负责可读展示；真正的数据隔离在竞赛后端完成。
const statusMap: Record<Team["status"], { label: string; className: string }> = {
  active: { label: "已通过", className: "bg-emerald-400/10 text-emerald-300 ring-emerald-300/20" },
  pending_school_review: { label: "待校审", className: "bg-amber-400/10 text-amber-300 ring-amber-300/20" },
  rejected: { label: "已驳回", className: "bg-rose-400/10 text-rose-300 ring-rose-300/20" }
};

export default function Page() {
  const [role, setRole] = useState<Role>("super_admin");
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [reviewTarget, setReviewTarget] = useState<Team | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [embedded, setEmbedded] = useState(false);

  async function load(nextRole = role) {
    // 每次切换演示身份都带 x-demo-role 重新请求，验证后端权限过滤是否生效。
    setLoading(true);
    const response = await fetch(`${API}/api/dashboard`, { headers: { "x-demo-role": nextRole } });
    if (!response.ok) throw new Error("无法读取竞赛数据");
    setData(await response.json());
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => setNotice("后端未启动，请运行 npm run dev:competition"));
    setEmbedded(new URLSearchParams(window.location.search).get("embedded") === "1");
  }, [role]);

  async function moderate(team: Team, decision: "approve" | "reject") {
    const response = await fetch(`${API}/api/teams/${team.id}/review`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-role": role },
      body: JSON.stringify({ decision })
    });
    if (!response.ok) return setNotice((await response.json()).error || "审核失败");
    setNotice(`${team.name} 已${decision === "approve" ? "通过" : "驳回"}资格审核`);
    await load();
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewTarget) return;
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${API}/api/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-role": role },
      body: JSON.stringify({ teamId: reviewTarget.id, score: Number(form.get("score")), comment: form.get("comment") })
    });
    if (!response.ok) return setNotice((await response.json()).error || "评分失败");
    setReviewTarget(null);
    setNotice(`${reviewTarget.name} 评分已提交`);
    await load();
  }

  async function advance(competition: Competition) {
    const response = await fetch(`${API}/api/competitions/${competition.id}/advance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-role": role },
      body: JSON.stringify({ count: 2 })
    });
    const result = await response.json();
    if (!response.ok) return setNotice(result.error || "晋级处理失败");
    setNotice(`${result.competition} 已确认 ${result.advanced.length} 支晋级队伍`);
  }

  const filteredTeams = (data?.teams || []).filter((team) =>
    [team.name, team.school, team.track, team.captain].some((value) => value.toLowerCase().includes(query.toLowerCase()))
  );
  const canModerate = role === "super_admin" || role === "school_admin";

  return (
    <main className={`flex min-h-screen bg-[#0b1220] ${embedded ? "is-embedded" : ""}`}>
      <aside className="module-sidebar hidden w-[244px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0e1727] xl:flex">
        <div className="flex h-[82px] items-center gap-3 border-b border-white/[0.07] px-5">
          <div className="relative grid h-10 w-10 place-items-center rounded-[13px] bg-gradient-to-br from-[#fdb022] to-[#f25b27] text-[#151b27] shadow-lg shadow-orange-950/30">
            <Swords size={21} strokeWidth={2.3} />
            <Sparkles size={9} className="absolute -right-1 -top-1 fill-white text-white" />
          </div>
          <div><div className="text-[15px] font-semibold">启明竞赛</div><div className="text-[8px] tracking-[0.2em] text-white/28">ARENA OS</div></div>
        </div>
        <div className="p-4">
          <div className="rounded-2xl border border-[#f79009]/20 bg-gradient-to-br from-[#f79009]/15 to-transparent p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-[#f9c46c]"><Flag size={13} /> 2027 赛事季</div>
            <div className="mt-2 text-[10px] leading-5 text-white/45">3 场赛事正在筹备<br />当前报名队伍 28 支</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          <Nav icon={<Gauge size={18} />} label="赛事总览" active />
          <Nav icon={<Trophy size={18} />} label="全部竞赛" />
          <Nav icon={<Users size={18} />} label="队伍管理" />
          <Nav icon={<FileArchive size={18} />} label="作品与材料" />
          <Nav icon={<Medal size={18} />} label="评审与成绩" />
          <Nav icon={<Crown size={18} />} label="晋级管理" />
          <Nav icon={<ShieldCheck size={18} />} label="权限边界" />
        </nav>
        <div className="border-t border-white/[0.07] p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f79009]/15 text-[#f9b24a]"><UserRoundCog size={17} /></div>
            <div className="min-w-0 flex-1"><div className="truncate text-[11px] font-medium">{data?.session.name || "正在连接"}</div><div className="text-[8px] text-white/35">{data?.session.title}</div></div>
            <ChevronDown size={13} className="text-white/30" />
          </div>
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <header className="module-header sticky top-0 z-20 flex h-[82px] items-center justify-between border-b border-white/[0.07] bg-[#0b1220]/85 px-4 backdrop-blur-xl md:px-7">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(!menuOpen)} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/60 xl:hidden"><Menu size={18} /></button>
            <div><div className="text-[8px] font-semibold tracking-[0.18em] text-[#f8bb58]">COMPETITION CONTROL</div><h1 className="mt-1 text-lg font-semibold">赛事控制台</h1></div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 sm:flex">
              <span className="text-[8px] text-white/35">体验身份</span>
              <select value={role} onChange={(event) => setRole(event.target.value as Role)} className="bg-transparent text-[10px] font-medium text-white/85 outline-none">
                {roleOptions.map((option) => <option key={option.value} value={option.value} className="bg-[#182235]">{option.label}</option>)}
              </select>
            </div>
            <button className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/55"><Bell size={16} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#f79009]" /></button>
            <button className="flex items-center gap-2 rounded-xl bg-[#f79009] px-3.5 py-2.5 text-[10px] font-semibold text-[#1b160f]"><Plus size={14} /> 创建竞赛</button>
          </div>
        </header>

        <div className="module-content arena-grid min-h-[calc(100vh-82px)] p-4 md:p-7">
          <div className="mx-auto max-w-[1500px]">
            <section className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-[#17243b] via-[#121c2e] to-[#101827] p-6 glow-card md:p-8">
              <div className="absolute right-0 top-0 h-64 w-64 translate-x-20 -translate-y-24 rounded-full bg-[#f79009]/10 blur-3xl" />
              <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div>
                  <div className="flex items-center gap-2 text-[9px] font-semibold tracking-[0.15em] text-[#f9bd67]"><CircleGauge size={13} /> LIVE ARENA</div>
                  <h2 className="mt-3 max-w-xl text-2xl font-semibold leading-tight tracking-[-0.03em] md:text-[31px]">让每一支队伍，<span className="text-[#f6af45]">公平地抵达赛场。</span></h2>
                  <p className="mt-3 max-w-2xl text-[11px] leading-6 text-white/42">当前以「{data?.session.title}」身份查看。不同角色只看到自己职责范围内的竞赛、队伍和材料。</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4"><div className="text-[8px] text-white/35">报名截止</div><div className="mt-2 font-mono text-sm text-white/85">12 · 28</div></div>
                  <div className="rounded-2xl border border-[#f79009]/20 bg-[#f79009]/10 px-5 py-4"><div className="text-[8px] text-[#f8bb58]/60">距提交截止</div><div className="mt-2 font-mono text-sm text-[#ffd18a]">37 DAYS</div></div>
                </div>
              </div>
            </section>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric icon={<Trophy size={17} />} label="可见竞赛" value={data?.stats.competitions ?? "—"} note="进行中与筹备中" color="orange" />
              <Metric icon={<Users size={17} />} label="可见队伍" value={data?.stats.teams ?? "—"} note="按当前身份过滤" color="blue" />
              <Metric icon={<ClipboardCheck size={17} />} label="待资格审核" value={data?.stats.pending ?? "—"} note="需要管理员处理" color="amber" />
              <Metric icon={<FileArchive size={17} />} label="已提交作品" value={data?.stats.submitted ?? "—"} note="材料已锁定" color="green" />
            </div>

            <div className="mt-5 grid gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-5">
                <section>
                  <div className="mb-3 flex items-end justify-between"><div><p className="text-[8px] tracking-[0.16em] text-white/30">CURRENT EVENTS</p><h3 className="mt-1 text-base font-semibold">正在进行</h3></div><button className="text-[9px] text-[#f4b95f]">查看全部 →</button></div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {data?.competitions.filter((competition) => competition.status !== "draft").map((competition, index) => (
                      <article key={competition.id} className="group rounded-2xl border border-white/[0.07] bg-[#121c2e] p-5 transition hover:-translate-y-0.5 hover:border-[#f79009]/30">
                        <div className="flex items-start justify-between">
                          <div className={`grid h-11 w-11 place-items-center rounded-[14px] ${index ? "bg-blue-400/10 text-blue-300" : "bg-[#f79009]/10 text-[#f9b95b]"}`}>{index ? <Award size={20} /> : <Trophy size={20} />}</div>
                          <span className="rounded-full border border-emerald-300/15 bg-emerald-400/10 px-2.5 py-1 text-[8px] text-emerald-300">报名中</span>
                        </div>
                        <h4 className="mt-4 text-[15px] font-semibold text-white/90">{competition.title}</h4>
                        <p className="mt-1.5 text-[9px] text-white/35">{competition.stage} · {competition.tracks.join(" / ")}</p>
                        <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
                          <div><div className="text-[8px] text-white/30">参赛队伍</div><div className="mt-1 text-sm font-semibold text-white/80">{competition.entries}<span className="ml-1 text-[8px] font-normal text-white/30">支</span></div></div>
                          <div><div className="text-[8px] text-white/30">作品截止</div><div className="mt-1 text-[10px] text-white/65">{competition.submissionEnds.slice(5, 16)}</div></div>
                          {role === "super_admin" && <button onClick={() => advance(competition)} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[8px] text-white/60 hover:bg-white/[0.08]">晋级 <ArrowRight size={11} /></button>}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101a2b]">
                  <div className="flex flex-col gap-3 border-b border-white/[0.07] p-4 md:flex-row md:items-center md:justify-between">
                    <div><p className="text-[8px] tracking-[0.16em] text-white/30">TEAM DIRECTORY</p><h3 className="mt-1 text-base font-semibold">队伍与资格</h3></div>
                    <div className="relative w-full md:w-64"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索队伍、学校、赛道" className="h-9 w-full rounded-xl border border-white/[0.08] bg-white/[0.035] pl-9 pr-3 text-[10px] text-white outline-none placeholder:text-white/25 focus:border-[#f79009]/30" /></div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left">
                      <thead><tr className="text-[8px] uppercase tracking-[0.1em] text-white/25"><th className="px-5 py-3 font-medium">队伍</th><th className="px-4 py-3 font-medium">学校 / 组别</th><th className="px-4 py-3 font-medium">赛道</th><th className="px-4 py-3 font-medium">成员</th><th className="px-4 py-3 font-medium">审核</th><th className="px-4 py-3 font-medium">评分</th><th className="px-4 py-3 font-medium">操作</th></tr></thead>
                      <tbody>
                        {loading ? <tr><td colSpan={7} className="h-52 text-center"><Loader2 className="mx-auto animate-spin text-[#f79009]" /></td></tr> : filteredTeams.map((team, index) => (
                          <tr key={team.id} className="border-t border-white/[0.055] text-[10px] transition hover:bg-white/[0.025]">
                            <td className="px-5 py-3.5"><div className="flex items-center gap-3"><span className={`grid h-8 w-8 place-items-center rounded-lg ${index % 2 ? "bg-blue-400/10 text-blue-300" : "bg-[#f79009]/10 text-[#f9b95b]"}`}><Users size={15} /></span><div><div className="font-semibold text-white/85">{team.name}</div><div className="mt-0.5 text-[8px] text-white/28">{team.id} · 队长 {team.captain}</div></div></div></td>
                            <td className="px-4 py-3.5"><div className="text-white/65">{team.school}</div><div className="mt-0.5 text-[8px] text-white/28">{team.group}</div></td>
                            <td className="px-4 py-3.5 text-white/55">{team.track}</td>
                            <td className="px-4 py-3.5"><div className="flex -space-x-2">{team.members.slice(0, 3).map((member) => <span key={member} title={member} className="grid h-7 w-7 place-items-center rounded-full border-2 border-[#101a2b] bg-[#26374e] text-[8px] text-white/70">{member.slice(-1)}</span>)}</div></td>
                            <td className="px-4 py-3.5"><span className={`inline-flex rounded-full px-2 py-1 text-[8px] ring-1 ${statusMap[team.status].className}`}>{statusMap[team.status].label}</span></td>
                            <td className="px-4 py-3.5"><span className="font-mono text-xs text-white/80">{team.score?.toFixed(1) || "—"}</span></td>
                            <td className="px-4 py-3.5">
                              {canModerate && team.status === "pending_school_review" ? <div className="flex gap-1"><button onClick={() => moderate(team, "approve")} className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-400/10 text-emerald-300"><Check size={12} /></button><button onClick={() => moderate(team, "reject")} className="grid h-7 w-7 place-items-center rounded-lg bg-rose-400/10 text-rose-300"><X size={12} /></button></div> : <button className="text-[8px] text-white/35 hover:text-white/70">查看</button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              <aside className="space-y-4">
                <div className="rounded-2xl border border-white/[0.07] bg-[#121c2e] p-5">
                  <div className="flex items-center justify-between"><div><p className="text-[8px] tracking-[0.16em] text-white/30">NEXT ACTION</p><h3 className="mt-1 text-sm font-semibold">待办与提醒</h3></div><span className="rounded-full bg-[#f79009]/10 px-2 py-1 text-[8px] text-[#f9bb64]">{data?.stats.pending || 0} 待处理</span></div>
                  <div className="mt-4 space-y-2.5">
                    {data?.activity.map((item) => <div key={item.title} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><div className="flex gap-2.5"><span className={`mt-1.5 h-1.5 w-1.5 rounded-full ${item.tone === "amber" ? "bg-amber-400" : item.tone === "green" ? "bg-emerald-400" : "bg-blue-400"}`} /><div><div className="text-[9px] leading-4 text-white/70">{item.title}</div><div className="mt-1 text-[8px] text-white/25">{item.meta}</div></div></div></div>)}
                  </div>
                </div>
                {role === "expert" && <div className="rounded-2xl border border-[#f79009]/15 bg-gradient-to-br from-[#f79009]/10 to-transparent p-5"><div className="flex items-center gap-2 text-[9px] text-[#f9bd67]"><Star size={14} /> 专家评审队列</div><div className="mt-4 space-y-2">{data?.reviewQueue.map((item) => <button key={item.teamId} onClick={() => setReviewTarget(item.team)} className="flex w-full items-center justify-between rounded-xl bg-black/10 p-3 text-left"><div><div className="text-[10px] text-white/80">{item.team.name}</div><div className="mt-1 text-[8px] text-white/30">{item.competition.shortName} · 已指派</div></div><ArrowRight size={13} className="text-[#f7af46]" /></button>)}</div></div>}
                <div className="rounded-2xl border border-white/[0.07] bg-[#121c2e] p-5">
                  <div className="flex items-center gap-2 text-[9px] font-medium text-white/70"><CalendarDays size={14} className="text-[#f7ad44]" />关键时间</div>
                  <div className="mt-4 space-y-3">
                    <Timeline date="12.18" title="初赛作品提交截止" active />
                    <Timeline date="12.22" title="专家评审完成" />
                    <Timeline date="12.28" title="晋级名单发布" />
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {reviewTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm">
          <form onSubmit={submitReview} className="w-full max-w-[480px] rounded-3xl border border-white/10 bg-[#152034] p-6 shadow-2xl">
            <div className="flex items-start justify-between"><div><div className="text-[8px] tracking-[0.16em] text-[#f9bb64]">EXPERT REVIEW</div><h2 className="mt-1 text-lg font-semibold">{reviewTarget.name}</h2><p className="mt-1 text-[9px] text-white/35">{reviewTarget.school} · {reviewTarget.track}</p></div><button type="button" onClick={() => setReviewTarget(null)} className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.05] text-white/50"><X size={15} /></button></div>
            <label className="mt-6 block"><span className="text-[9px] text-white/50">评分（0-100）</span><input name="score" type="number" min="0" max="100" step="0.5" required defaultValue={85} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none focus:border-[#f79009]/40" /></label>
            <label className="mt-4 block"><span className="text-[9px] text-white/50">评审意见</span><textarea name="comment" rows={4} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs text-white outline-none focus:border-[#f79009]/40" placeholder="记录优点、问题和修改建议…" /></label>
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setReviewTarget(null)} className="rounded-xl border border-white/10 px-4 py-2.5 text-[10px] text-white/55">取消</button><button className="rounded-xl bg-[#f79009] px-5 py-2.5 text-[10px] font-semibold text-[#17120b]">提交评分</button></div>
          </form>
        </div>
      )}
      {notice && <button onClick={() => setNotice("")} className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-2xl border border-white/10 bg-[#19243a] px-4 py-3 text-[10px] text-white shadow-2xl"><Check size={14} className="text-emerald-400" />{notice}</button>}
    </main>
  );
}

function Nav({ icon, label, active = false }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return <button className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[10px] ${active ? "bg-[#f79009]/10 text-[#f8bd69]" : "text-white/38 hover:bg-white/[0.04] hover:text-white/65"}`}>{icon}{label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#f79009]" />}</button>;
}

function Metric({ icon, label, value, note, color }: { icon: React.ReactNode; label: string; value: number | string; note: string; color: string }) {
  const map: Record<string, string> = { orange: "bg-[#f79009]/10 text-[#f8b554]", blue: "bg-blue-400/10 text-blue-300", amber: "bg-amber-400/10 text-amber-300", green: "bg-emerald-400/10 text-emerald-300" };
  return <div className="rounded-2xl border border-white/[0.07] bg-[#111b2c] p-4"><div className="flex items-center justify-between"><span className={`grid h-8 w-8 place-items-center rounded-lg ${map[color]}`}>{icon}</span><span className="text-[7px] text-white/20">{note}</span></div><div className="mt-4 text-[24px] font-semibold tracking-[-0.04em] text-white/90">{value}</div><div className="mt-1 text-[8px] text-white/30">{label}</div></div>;
}

function Timeline({ date, title, active = false }: { date: string; title: string; active?: boolean }) {
  return <div className="flex gap-3"><div className={`w-9 shrink-0 pt-0.5 text-center font-mono text-[8px] ${active ? "text-[#f7b452]" : "text-white/25"}`}>{date}</div><div className={`border-l pb-3 pl-3 ${active ? "border-[#f79009]/40" : "border-white/10"}`}><div className={`text-[9px] ${active ? "text-white/75" : "text-white/40"}`}>{title}</div></div></div>;
}

