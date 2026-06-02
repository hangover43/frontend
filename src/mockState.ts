import type { AppState, Group, Member, Task, User, Voiceprint, Meeting } from "./types";

const now = () => new Date().toISOString();

export const seedState: AppState = {
  users: [
    {
      id: 1,
      name: "王老师",
      username: "teacher",
      password: "123456",
      role: "TEACHER",
      groupId: 1,
      expertise: "选题把控、论文路线规划",
    },
    {
      id: 2,
      name: "李同学",
      username: "li",
      password: "123456",
      role: "STUDENT",
      groupId: 1,
      grade: "研二",
      expertise: "实验设计、Pytorch 实现",
    },
    {
      id: 3,
      name: "周同学",
      username: "zhou",
      password: "123456",
      role: "STUDENT",
      groupId: null,
      grade: "博一",
      expertise: "文献调研、实验复现",
    },
  ],
  groups: [
    {
      id: 1,
      name: "医学影像智能课题组",
      description: "围绕多模态医学影像、临床问答与论文投稿推进研究进度沉淀。",
      researchDirections: ["医学影像基础模型", "多模态问答", "论文投稿规划"],
      teacherUserId: 1,
    },
  ],
  members: [
    {
      id: 1,
      groupId: 1,
      userId: 1,
      name: "王老师",
      role: "TEACHER",
      researchDirection: "医学影像基础模型",
      expertise: "选题把控、论文路线规划",
      voiceprints: 2,
    },
    {
      id: 2,
      groupId: 1,
      userId: 2,
      name: "李同学",
      role: "STUDENT",
      grade: "研二",
      researchDirection: "多模态病理-影像联合建模",
      expertise: "实验设计、Pytorch 实现",
      voiceprints: 1,
    },
  ],
  meetings: [
    {
      id: 1,
      groupId: 1,
      title: "6 月第一周组会",
      mode: "LIVE",
      status: "REVIEW",
      createdByUserId: 2,
      createdAt: now(),
      summary: "完成对照实验规划，明确 MedIA 投稿方向，补充下一阶段实验。",
    },
    {
      id: 2,
      groupId: 1,
      title: "投稿规划讨论会",
      mode: "UPLOAD",
      status: "DRAFT",
      createdByUserId: 2,
      createdAt: now(),
      summary: "待上传录音并生成会议纪要。",
    },
  ],
  tasks: [
    {
      id: 1,
      groupId: 1,
      meetingId: 1,
      title: "补充对照实验",
      assigneeUserId: 2,
      assigneeName: "李同学",
      deadline: "2026-06-10",
      status: "IN_PROGRESS",
    },
    {
      id: 2,
      groupId: 1,
      meetingId: 1,
      title: "整理目标期刊清单",
      assigneeUserId: 3,
      assigneeName: "周同学",
      deadline: "2026-06-12",
      status: "PENDING_CONFIRMATION",
    },
  ],
  voiceprints: [
    { id: 1, memberId: 1, label: "meeting-intro", durationSeconds: 5.2 },
    { id: 2, memberId: 2, label: "weekly-checkin", durationSeconds: 4.7 },
  ],
};

export function loadState(): AppState {
  const raw = localStorage.getItem("lma_state");
  if (!raw) return seedState;
  try {
    return JSON.parse(raw) as AppState;
  } catch {
    return seedState;
  }
}

export function saveState(state: AppState) {
  localStorage.setItem("lma_state", JSON.stringify(state));
}

export function nextId<T extends { id: number }>(items: T[]) {
  return items.length ? Math.max(...items.map((item) => item.id)) + 1 : 1;
}

export function loadSession() {
  const raw = localStorage.getItem("lma_session");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { userId: number; groupId: number | null };
  } catch {
    return null;
  }
}

export function saveSession(session: { userId: number; groupId: number | null } | null) {
  if (!session) {
    localStorage.removeItem("lma_session");
    return;
  }
  localStorage.setItem("lma_session", JSON.stringify(session));
}
