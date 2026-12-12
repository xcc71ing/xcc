"use client";

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  BrainCircuit,
  Cpu,
  ExternalLink,
  Gauge,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
  Waypoints
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type ModuleKey = "models" | "developer" | "course" | "competition" | "management";

type ModuleDefinition = {
  key: ModuleKey;
  label: string;
  title: string;
  healthKey: "models" | "course" | "competition" | "management";
  healthUrl: string;
};

// 本地开发默认连接各模块端口；部署时可用环境变量替换为统一域名或独立域名。
const origins = {
  models: process.env.NEXT_PUBLIC_MODELS_URL || "http://127.0.0.1:8787",
  course: process.env.NEXT_PUBLIC_COURSE_URL || "http://127.0.0.1:3103",
  competition: process.env.NEXT_PUBLIC_COMPETITION_URL || "http://127.0.0.1:3102",
  management: process.env.NEXT_PUBLIC_USER_URL || "http://127.0.0.1:3101"
};

const apis = {
  course: process.env.NEXT_PUBLIC_COURSE_API_URL || "http://127.0.0.1:4103",
  competition: process.env.NEXT_PUBLIC_COMPETITION_API_URL || "http://127.0.0.1:4102",
  management: process.env.NEXT_PUBLIC_USER_API_URL || "http://127.0.0.1:4101"
};

const modules: ModuleDefinition[] = [
  {
    key: "models",
    label: "大模型应用",
    title: "多模态模型应用",
    healthKey: "models",
    healthUrl: `${origins.models}/api/health`
  },
  {
    key: "developer",
    label: "大模型开发平台",
    title: "模型开发与调试",
    healthKey: "models",
    healthUrl: `${origins.models}/api/health`
  },
  {
    key: "course",
    label: "课堂平台",
    title: "课程学习与教学管理",
    healthKey: "course",
    healthUrl: `${apis.course}/api/health`
  },
  {
    key: "competition",
    label: "竞赛报名系统",
    title: "竞赛与队伍协作",
    healthKey: "competition",
    healthUrl: `${apis.competition}/api/health`
  },
  {
    key: "management",
    label: "管理系统",
    title: "用户与资源管理",
    healthKey: "management",
    healthUrl: `${apis.management}/api/health`
  }
];

const managementEntries = [
  {
    title: "用户管理",
    description: "查看、增加、删除教师和学生账号",
    icon: Users,
    url: `${origins.management}/users?embedded=1`
  },
  {
    title: "资源分配",
    description: "为教师和学生分配算力、存储与配额",
    icon: Gauge,
    url: `${origins.management}/users?embedded=1`
  },
  {
    title: "权限与审计",
    description: "授权身份核验、权限边界与操作日志",
    icon: ShieldCheck,
    url: `${origins.management}/permissions?embedded=1`
  }
];

const developerEntries = [
  {
    title: "文本模型调试",
    description: "系统提示词、温度与最大输出参数联合调试",
    icon: BrainCircuit,
    view: "text"
  },
  {
    title: "语音模型调试",
    description: "语音识别、语音合成与实时转写体验",
    icon: Activity,
    view: "voice"
  },
  {
    title: "视觉模型调试",
    description: "上传图片，验证视觉理解与多图推理",
    icon: Sparkles,
    view: "vision"
  },
  {
    title: "全模态调试",
    description: "文本、语音与图像统一输入，观察跨模态输出",
    icon: Waypoints,
    view: "omni"
  }
];

export default function Page() {
  const [active, setActive] = useState<ModuleKey>("management");
  const [panel, setPanel] = useState<{ title: string; url: string; external: string } | null>(null);
  const [health, setHealth] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("module");
    if (modules.some((module) => module.key === requested)) setActive(requested as ModuleKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkAll() {
      const unique = modules.filter((module, index, list) => list.findIndex((item) => item.healthKey === module.healthKey) === index);
      const results = await Promise.all(
        unique.map(async (module) => {
          try {
            const response = await fetch(module.healthUrl, { signal: AbortSignal.timeout(2500) });
            return [module.healthKey, response.ok] as const;
          } catch {
            return [module.healthKey, false] as const;
          }
        })
      );
      if (!cancelled) setHealth(Object.fromEntries(results));
    }
    void checkAll();
    const timer = setInterval(checkAll, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const activeModule = useMemo(() => modules.find((module) => module.key === active), [active]);
  const onlineCount = ["models", "course", "competition", "management"].filter((key) => health[key]).length;

  function selectModule(key: ModuleKey) {
    setActive(key);
    setPanel(null);
    window.history.replaceState(null, "", `/?module=${key}`);
  }

  function openPanel(title: string, url: string, external: string) {
    setPanel({ title, url, external });
  }

  const defaultUrl =
    active === "models"
      ? `${origins.models}/?embedded=1`
      : active === "course"
        ? `${origins.course}/?embedded=1`
        : active === "competition"
          ? `${origins.competition}/?embedded=1`
          : "";

  const frame = panel
    ? panel
    : active !== "management" && active !== "developer"
      ? { title: activeModule?.title ?? "", url: defaultUrl, external: defaultUrl.replace("?embedded=1", "").replace("&embedded=1", "") }
      : null;

  return (
    <main className="min-h-screen bg-[#f2f5fa]">
      <header className="sticky top-0 z-40 border-b border-[#e3e8f0] bg-white">
        <div className="mx-auto flex h-[76px] max-w-[1560px] items-center gap-8 px-5 md:px-8">
          <button onClick={() => selectModule("management")} className="flex shrink-0 items-center gap-3 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-[#1a73e8] text-white">
              <GraduationCap size={20} />
            </span>
            <span>
              <span className="block text-[17px] font-semibold tracking-[-0.02em] text-[#17233d]">兰智数加 · 教学平台</span>
              <span className="mt-0.5 block text-[10px] text-[#8b97aa]">统一教学与模型入口</span>
            </span>
          </button>

          <nav className="hidden h-full flex-1 items-stretch justify-center lg:flex">
            {modules.map((module) => (
              <button
                key={module.key}
                onClick={() => selectModule(module.key)}
                className={`relative min-w-[122px] px-4 text-[14px] transition ${active === module.key ? "font-semibold text-[#1a73e8]" : "text-[#30394a] hover:text-[#1a73e8]"}`}
              >
                {module.label}
                {active === module.key && <span className="absolute bottom-0 left-1/2 h-[2px] w-[76px] -translate-x-1/2 bg-[#1a73e8]" />}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-2 text-[11px] text-[#738097] md:flex">
              <span className={`h-2 w-2 rounded-full ${onlineCount === 4 ? "bg-emerald-500" : onlineCount ? "bg-amber-400" : "bg-rose-400"}`} />
              服务 {onlineCount}/4
            </div>
            <button
              onClick={() => window.open("http://127.0.0.1:3101/login", "_blank", "noopener,noreferrer")}
              className="rounded-md border border-[#d7e1ef] bg-white px-4 py-2 text-[12px] font-medium text-[#2d3e5c] transition hover:border-[#1a73e8] hover:text-[#1a73e8]"
            >
              进入系统
            </button>
          </div>
        </div>

        <nav className="flex overflow-x-auto border-t border-[#eef1f6] px-2 lg:hidden">
          {modules.map((module) => (
            <button
              key={module.key}
              onClick={() => selectModule(module.key)}
              className={`shrink-0 border-b-2 px-4 py-3 text-[12px] ${active === module.key ? "border-[#1a73e8] text-[#1a73e8]" : "border-transparent text-[#67748a]"}`}
            >
              {module.label}
            </button>
          ))}
        </nav>
      </header>

      {active === "management" && !panel ? (
        <ManagementHub health={health} onOpen={openPanel} />
      ) : active === "developer" && !panel ? (
        <DeveloperHub health={health} onOpen={openPanel} />
      ) : frame ? (
        <section className="mx-auto max-w-[1560px] px-3 py-3 md:px-5">
          <div className="mb-2 flex items-center justify-between gap-3 px-1">
            <div className="flex min-w-0 items-center gap-3">
              {panel && (
                <button onClick={() => setPanel(null)} className="rounded-md border border-[#d7e1ef] bg-white px-3 py-1.5 text-[11px] text-[#5a6b85] transition hover:border-[#1a73e8] hover:text-[#1a73e8]">
                  ← 返回
                </button>
              )}
              <div className="truncate text-[13px] font-medium text-[#26364f]">{frame.title}</div>
            </div>
            <a href={frame.external} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#d7e1ef] bg-white px-3 py-1.5 text-[11px] text-[#5a6b85] transition hover:border-[#1a73e8] hover:text-[#1a73e8]">
              新窗口打开 <ExternalLink size={12} />
            </a>
          </div>
          <div className="overflow-hidden rounded-lg border border-[#dde4ef] bg-white">
            <iframe
              key={frame.url}
              title={frame.title}
              src={frame.url}
              className="h-[calc(100vh-128px)] min-h-[620px] w-full border-0"
              allow="microphone; autoplay; clipboard-write; camera"
            />
          </div>
        </section>
      ) : null}
    </main>
  );
}

function ManagementHub({ health, onOpen }: { health: Record<string, boolean>; onOpen: (title: string, url: string, external: string) => void }) {
  return (
    <section className="mx-auto max-w-[1560px] px-5 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-[#8d9ab0]">MANAGEMENT CENTER</p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.03em] text-[#1d2b44]">管理系统</h1>
          <p className="mt-1.5 text-[12px] text-[#78869b]">统一维护账号、学校身份、授权身份与算力资源。</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-[#dfe6f0] bg-white px-3 py-2 text-[11px] text-[#61718a]">
          <span className={`h-2 w-2 rounded-full ${health.management ? "bg-emerald-500" : "bg-amber-400"}`} />
          用户服务 {health.management ? "在线" : "等待"}
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {managementEntries.map((entry) => {
          const Icon = entry.icon;
          const external = entry.url.replace("?embedded=1", "");
          return (
            <button
              key={entry.title}
              onClick={() => onOpen(entry.title, entry.url, external)}
              className="group flex min-h-[220px] flex-col rounded-lg border border-[#dfe5ee] bg-white p-6 text-left shadow-[0_1px_2px_rgba(16,24,40,.03)] transition hover:-translate-y-0.5 hover:border-[#b8cdf0] hover:shadow-[0_12px_28px_rgba(31,63,115,.08)]"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-[#eef4ff] text-[#1a73e8]">
                  <Icon size={18} />
                </span>
                <span className="text-[17px] font-semibold text-[#1e2d47]">{entry.title}</span>
              </div>
              <div className="mt-5 flex-1 border-t border-[#eef1f6] pt-5 text-[12px] leading-6 text-[#7b889c]">{entry.description}</div>
              <div className="mt-5 flex items-center justify-between text-[11px] text-[#5b6b84]">
                <span>进入功能</span>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f3f7fd] text-[#1a73e8] transition group-hover:bg-[#1a73e8] group-hover:text-white">
                  <ArrowRight size={13} />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={Users} label="账号与身份" value="六类授权身份" hint="平台管理员 / 校管 / 教师 / 指导老师 / 专家 / 学生" />
        <SummaryCard icon={ShieldCheck} label="数据范围" value="校管仅本校" hint="教师仅本人课程与班级，学生仅本人资源" />
        <SummaryCard icon={Cpu} label="资源配额" value="算力 / 存储" hint="按账号分配，变更留操作日志" />
        <SummaryCard icon={BookOpenCheck} label="业务联动" value="课程 · 竞赛" hint="账号与授权身份为两套业务系统提供基础名册" />
      </div>
    </section>
  );
}

function DeveloperHub({ health, onOpen }: { health: Record<string, boolean>; onOpen: (title: string, url: string, external: string) => void }) {
  return (
    <section className="mx-auto max-w-[1560px] px-5 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-[#8d9ab0]">MODEL DEVELOPMENT</p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.03em] text-[#1d2b44]">大模型开发平台</h1>
          <p className="mt-1.5 text-[12px] text-[#78869b]">文本、语音、视觉与全模态模型统一调试，密钥只保存在服务端。</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-[#dfe6f0] bg-white px-3 py-2 text-[11px] text-[#61718a]">
          <span className={`h-2 w-2 rounded-full ${health.models ? "bg-emerald-500" : "bg-amber-400"}`} />
          模型服务 {health.models ? "在线" : "等待"}
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {developerEntries.map((entry) => {
          const Icon = entry.icon;
          const url = `${origins.models}/?view=${entry.view}&embedded=1`;
          const external = `${origins.models}/?view=${entry.view}`;
          return (
            <button
              key={entry.title}
              onClick={() => onOpen(entry.title, url, external)}
              className="group flex min-h-[190px] flex-col rounded-lg border border-[#dfe5ee] bg-white p-6 text-left shadow-[0_1px_2px_rgba(16,24,40,.03)] transition hover:-translate-y-0.5 hover:border-[#b8cdf0] hover:shadow-[0_12px_28px_rgba(31,63,115,.08)]"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-[#eef4ff] text-[#1a73e8]">
                  <Icon size={18} />
                </span>
                <ArrowUpRight size={16} className="text-[#a1adbf] transition group-hover:text-[#1a73e8]" />
              </div>
              <div className="mt-4 text-[17px] font-semibold text-[#1e2d47]">{entry.title}</div>
              <p className="mt-2 flex-1 text-[12px] leading-6 text-[#7b889c]">{entry.description}</p>
              <div className="mt-4 border-t border-[#eef1f6] pt-4 text-[11px] text-[#5b6b84]">打开调试台</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SummaryCard({ icon: Icon, label, value, hint }: { icon: typeof Users; label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-[#dfe5ee] bg-white p-5">
      <div className="flex items-center gap-2 text-[11px] text-[#7b889c]">
        <Icon size={14} className="text-[#1a73e8]" />
        {label}
      </div>
      <div className="mt-2 text-[16px] font-semibold text-[#20304b]">{value}</div>
      <div className="mt-1.5 text-[11px] leading-5 text-[#8b97aa]">{hint}</div>
    </div>
  );
}

