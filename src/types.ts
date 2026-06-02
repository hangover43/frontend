export type Role = "TEACHER" | "STUDENT";

export type User = {
  id: number;
  name: string;
  username: string;
  password: string;
  role: Role;
  groupId: number | null;
  grade?: string | null;
  expertise?: string | null;
};

export type Group = {
  id: number;
  name: string;
  description: string;
  researchDirections: string[];
  teacherUserId: number;
};

export type Member = {
  id: number;
  groupId: number;
  userId: number;
  name: string;
  role: Role;
  grade?: string | null;
  researchDirection: string;
  expertise: string;
  voiceprints: number;
};

export type MeetingMode = "UPLOAD" | "LIVE";
export type MeetingStatus = "DRAFT" | "LIVE" | "REVIEW" | "DONE";

export type Meeting = {
  id: number;
  groupId: number;
  title: string;
  mode: MeetingMode;
  status: MeetingStatus;
  createdByUserId: number;
  createdAt: string;
  summary: string;
};

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "PENDING_CONFIRMATION";

export type Task = {
  id: number;
  groupId: number;
  meetingId: number;
  title: string;
  assigneeUserId: number | null;
  assigneeName: string;
  deadline: string;
  status: TaskStatus;
};

export type Voiceprint = {
  id: number;
  memberId: number;
  label: string;
  durationSeconds: number;
};

export type AppState = {
  users: User[];
  groups: Group[];
  members: Member[];
  meetings: Meeting[];
  tasks: Task[];
  voiceprints: Voiceprint[];
};
