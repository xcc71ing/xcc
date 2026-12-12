"use client";

import {
  Activity,
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  CircleGauge,
  Cpu,
  Database,
  GraduationCap,
  Headphones,
  LibraryBig,
  Loader2,
  LogOut,
  Network,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type ModuleKey = "models" | "course" | "competition" | "management";
type ModuleDefinition = {
  key: ModuleKey;
  label: string;
  title: string;
  description: string;
  url: string;
  healthUrl: string;
  color: string;
  icon: React.ReactNode;
};

// 本地开发默认连接各模块端口；部署时可用环境变量替换为统一域名或独立域名。
const moduleOrigins = {
  models: process.env.NEXT_PUBLIC_MODELS_URL || "http://127.0.0.1:8787",
  course: process.env.NEXT_PUBLIC_COURSE_URL || "http://127.0.0.1:3103",
  competition: process.env.NEXT_PUBLIC_COMPETITION_URL || "http://127.0.0.1:3102",
  management: process.env.NEXT_PUBLIC_USER_URL || "http://127.0.0.1:3101"
};

const modules: ModuleDefinition[] = [
  {
    key: "models",
    label: "大模型应用",
    title: "多模态模型实验台",
    description: "统一调试文本、语音识别与合成、视觉和全模态模型。",
    url: `${moduleOrigins.models}/?embedded=1`,
    healthUrl: `${moduleOrigins.models}/api/health`,
    color: "#e9f0ff",
    icon: <BrainCircuit size={22} />
  },
  {
    key: "course",
    label: "课堂平台",
    title: "课程学习与教学管理",
    description: "课程目录、视频播放、作业提交、教师批阅与反馈。",
    url: `${moduleOrigins.course}/?embedded=1`,
    healthUrl: `${moduleOrigins.course}/api/health`,
    color: "#e7f5ee",
    icon: <BookOpenCheck size={22} />
  },
  {
    key: "competition",
    label: "竞赛报名系统",
    title: "竞赛与队伍协作",
    description: "赛事发布、队伍资格、作品提交、专家评审与晋级。",
    url: `${moduleOrigins.competition}/?embedded=1`,
    healthUrl: `${moduleOrigins.competition}/api/health`,
    color: "#fff3df",
    icon: <Trophy size={22} />
  },
  {
    key: "management",
    label: "管理系统",
    title: "用户与权限中心",
    description: "统一用户、学校身份、业务角色授权与资格核验。",
    url: `${moduleOrigins.management}/?embedded=1`,
    healthUrl: `${moduleOrigins.management}/api/health`,
    color: "#f0edff",
    icon: <ShieldCheck size={22} />
  }
];

export default function Page() {
  const [active, setActive] = useState<"home" | ModuleKey>("home");
  const [health, setHealth] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("module");
    if (modules.some((module) => module.key === requested)) setActive(requested as ModuleKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkAll() {
      const results = await Promise.all(modules.map(async (module) => {
        try {
          const response = await fetch(module.healthUrl, { signal: AbortSignal.timeout(2500) });
          return [module.key, response.ok] as const;
        } catch {
          return [module.key, false] as const;
        }
      }));
      if (!cancelled) setHealth(Object.fromEntries(results));
    }
    checkAll();
    const timer = setInterval(checkAll, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const activeModule = useMemo(() => modules.find((module) => module.key === active), [active]);
  const onlineCount = modules.filter((module) => health[module.key]).length;

  function openModule(key: ModuleKey) {
    setActive(key);
    window.history.replaceState(null, "", `/?module=${key}`);
  }

  function goHome() {
    setActive("home");
    window.history.replaceState(null, "", "/");
  }

  return (
    <main className="min-h-screen bg-[#f4f6fa]">
      <header className="sticky top-0 z-40 border-b border-[#e5eaf2] bg-white/95 backdrop-blur-xl">
        <div className="flex h-[82px] items-center gap-6 px-5 md:px-8">
          <button onClick={goHome} className="flex shrink-0 items-center gap-3 text-left">
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#1677ff] text-white shadow-lg shadow-blue-200/70">
              <BrainCircuit size={23} />
            </span>
            <span>
              <span className="block text-[19px] font-semibold tracking-[-0.03em] text-[#1677ff]">大模型教学平台</span>
              <span className="mt-0.5 block text-[8px] font-medium tracking-[0.15em] text-[#9aa5b7]">AI EDUCATION PLATFORM</span>
            </span>
          </button>

          <nav className="hidden h-full flex-1 items-stretch justify-center gap-2 lg:flex">
            {modules.map((module) => (
              <button
                key={module.key}
                onClick={() => openModule(module.key)}
                className={`relative min-w-[116px] px-3 text-[13px] font-medium transition ${active === module.key ? "text-[#1677ff]" : "text-[#30394a] hover:text-[#1677ff]"}`}
              >
                {module.label}
                {active === module.key && <span className="absolute bottom-0 left-1/2 h-[2px] w-[56px] -translate-x-1/2 rounded-full bg-[#1677ff]" />}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-[#e5eaf2] bg-[#f8fafc] px-3 py-2 text-[9px] text-[#6f7c91] md:flex">
              <span className={`h-2 w-2 rounded-full ${onlineCount === modules.length ? "bg-emerald-500" : onlineCount ? "bg-amber-400" : "bg-rose-400"}`} />
              服务 {onlineCount}/{modules.length}
            </div>
            <button onClick={() => setNotice("当前为统一评审入口，正式环境请接入单点登录。")} className="flex items-center gap-2 rounded-lg bg-[#1677ff] px-4 py-2.5 text-[11px] font-medium text-white shadow-sm">
              <LogOut size={14} /> 退出
            </button>
          </div>
        </div>

        <nav className="flex overflow-x-auto border-t border-[#eef1f6] px-3 lg:hidden">
          {modules.map((module) => (
            <button key={module.key} onClick={() => openModule(module.key)} className={`shrink-0 border-b-2 px-5 py-3 text-[11px] ${active === module.key ? "border-[#1677ff] text-[#1677ff]" : "border-transparent text-[#67748a]"}`}>{module.label}</button>
          ))}
        </nav>
      </header>

      {active === "home" ? (
        <HomeDashboard health={health} onOpen={openModule} />
      ) : (
        <section className="h-[calc(100vh-82px)] overflow-hidden bg-white">
          <iframe
            key={active}
            title={activeModule?.title}
            src={activeModule?.url}
            className="h-full w-full border-0"
            allow="microphone; autoplay; clipboard-write; camera"
          />
        </section>
      )}

      {notice && (
        <button onClick={() => setNotice("")} className="fixed bottom-6 right-6 z-[70] flex max-w-sm items-center gap-3 rounded-2xl bg-[#19243a] px-4 py-3 text-left text-[11px] text-white shadow-2xl">
          <CircleGauge size={16} className="shrink-0 text-[#7cb4ff]" />
          {notice}<X size={14} className="ml-2 text-white/40" />
        </button>
      )}
    </main>
  );
}

function HomeDashboard({ health, onOpen }: { health: Record<string, boolean>; onOpen: (key: ModuleKey) => void }) {
  return (
    <div className="portal-grid min-h-[calc(100vh-82px)] px-5 py-8 md:px-8">
      <div className="mx-auto max-w-[1560px]">
        <section className="relative overflow-hidden rounded-3xl border border-[#dbe5f4] bg-gradient-to-br from-[#f8fbff] via-white to-[#edf4ff] px-6 py-8 md:px-10 md:py-10">
          <div className="absolute right-[-40px] top-[-70px] h-64 w-64 rounded-full border border-[#cfe0ff]/60" />
          <div className="absolute right-[70px] top-[15px] h-40 w-40 rounded-full border border-dashed border-[#cfe0ff]/70" />
          <div className="relative max-w-3xl">
            <div className="flex items-center gap-2 text-[9px] font-semibold tracking-[0.18em] text-[#1677ff]"><Sparkles size={13} /> UNIFIED AI CAMPUS</div>
            <h1 className="mt-4 text-[32px] font-semibold leading-tight tracking-[-0.045em] text-[#182235] md:text-[43px]">一个入口，连接模型、课程与竞赛。</h1>
            <p className="mt-3 max-w-2xl text-[12px] leading-6 text-[#69768a]">面向教师、学生和管理员的大模型教学平台。每个模块保留独立业务边界，通过统一导航完成跨系统访问。</p>
          </div>
          <div className="relative mt-7 flex flex-wrap gap-3">
            <button onClick={() => onOpen("models")} className="flex items-center gap-2 rounded-xl bg-[#1677ff] px-5 py-3 text-[11px] font-medium text-white shadow-lg shadow-blue-200/60">开始模型体验 <ArrowRight size={14} /></button>
            <button onClick={() => onOpen("management")} className="flex items-center gap-2 rounded-xl border border-[#d9e2ef] bg-white px-5 py-3 text-[11px] font-medium text-[#415069]">进入管理工作台 <ChevronRight size={14} /></button>
          </div>
        </section>

        <div className="mt-7 flex items-center justify-between">
          <div><p className="text-[9px] font-semibold tracking-[0.15em] text-[#8a96a9]">PLATFORM MODULES</p><h2 className="mt-1 text-xl font-semibold text-[#263347]">平台功能</h2></div>
          <div className="flex items-center gap-2 text-[9px] text-[#7b879b]"><Activity size={13} className="text-emerald-500" />所有模块独立运行，可单独维护</div>
        </div>

        <section className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {modules.map((module, index) => (
            <button key={module.key} onClick={() => onOpen(module.key)} className="portal-card group min-h-[245px] rounded-2xl border border-[#e2e8f1] bg-white p-5 text-left transition hover:-translate-y-1 hover:border-[#bcd3f5] hover:shadow-[0_20px_45px_rgba(36,62,104,.1)]">
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-[15px] text-[#2468c7]" style={{ backgroundColor: module.color }}>{module.icon}</span>
                <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[8px] font-medium ${health[module.key] ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                  <i className={`h-1.5 w-1.5 rounded-full ${health[module.key] ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {health[module.key] ? "运行中" : "检查中"}
                </span>
              </div>
              <div className="mt-6 text-[9px] font-semibold tracking-[0.12em] text-[#a0aabb]">MODULE 0{index + 1}</div>
              <h3 className="mt-1.5 text-[17px] font-semibold text-[#263347]">{module.title}</h3>
              <p className="mt-2 min-h-[42px] text-[10px] leading-5 text-[#7a8799]">{module.description}</p>
              <div className="mt-5 flex items-center justify-between border-t border-[#eef1f5] pt-4">
                <span className="text-[10px] font-medium text-[#4f5e75]">进入模块</span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#f3f7fd] text-[#1677ff] transition group-hover:bg-[#1677ff] group-hover:text-white"><ArrowRight size={14} /></span>
              </div>
            </button>
          ))}
        </section>

        <section className="mt-6 grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
          <div className="portal-card rounded-2xl border border-[#e2e8f1] bg-white p-5">
            <div className="flex items-center justify-between"><div><p className="text-[8px] font-semibold tracking-[0.14em] text-[#98a3b5]">SYSTEM HEALTH</p><h3 className="mt-1 text-base font-semibold text-[#2a374b]">系统健康监控</h3></div><span className="rounded-full bg-[#edf5ff] px-2.5 py-1 text-[8px] text-[#1677ff]">自动检测</span></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <HealthItem icon={<Cpu size={16} />} label="模型服务" value={health.models ? "在线" : "等待"} online={Boolean(health.models)} />
              <HealthItem icon={<BookOpenCheck size={16} />} label="课堂服务" value={health.course ? "在线" : "等待"} online={Boolean(health.course)} />
              <HealthItem icon={<Trophy size={16} />} label="竞赛服务" value={health.competition ? "在线" : "等待"} online={Boolean(health.competition)} />
              <HealthItem icon={<Users size={16} />} label="用户服务" value={health.management ? "在线" : "等待"} online={Boolean(health.management)} />
            </div>
          </div>
          <div className="rounded-2xl bg-[#17243a] p-5 text-white shadow-[0_18px_45px_rgba(27,43,69,.2)]">
            <div className="flex items-center gap-2 text-[9px] font-semibold tracking-[0.14em] text-[#96bfff]"><Network size={14} />统一能力</div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Capability icon={<Database size={15} />} title="对象存储" text="OSS / 本地回退" />
              <Capability icon={<Headphones size={15} />} title="语音能力" text="ASR / TTS" />
              <Capability icon={<GraduationCap size={15} />} title="教学关系" text="课程 / 班级" />
              <Capability icon={<ShieldCheck size={15} />} title="权限边界" text="角色 / 资源" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function HealthItem({ icon, label, value, online }: { icon: React.ReactNode; label: string; value: string; online: boolean }) {
  return <div className="rounded-xl border border-[#e8edf4] bg-[#fafbfd] p-3"><div className="flex items-center justify-between"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#eff5ff] text-[#3575cf]">{icon}</span><span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-amber-400"}`} /></div><div className="mt-3 text-[10px] font-semibold text-[#4b596d]">{label}</div><div className="mt-0.5 text-[8px] text-[#8e99aa]">API {value}</div></div>;
}

function Capability({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="rounded-xl border border-white/10 bg-white/[0.055] p-3"><div className="text-[#9cc2ff]">{icon}</div><div className="mt-2 text-[9px] font-medium text-white/85">{title}</div><div className="mt-1 text-[8px] text-white/35">{text}</div></div>;
}

