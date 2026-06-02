import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  HashRouter,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import { loadSession, loadState, nextId, saveSession, saveState } from "./mockState";
import type { AppState, Group, MeetingMode, Member, Role, Task, User } from "./types";

type Session = {
  userId: number;
  groupId: number | null;
};

type AppContextValue = {
  state: AppState;
  session: Session | null;
  currentUser: User | null;
  currentGroup: Group | null;
  login: (username: string, password: string) => string | null;
  logout: () => void;
  register: (payload: {
    name: string;
    username: string;
    password: string;
    role: Role;
    grade?: string;
  }) => string | null;
  createGroup: (payload: { name: string; description: string; researchDirections: string }) => void;
  selectGroup: (groupId: number | null) => void;
  groupsForCurrentUser: Group[];
  groupMembers: (groupId: number) => Member[];
  unassignedStudents: User[];
  assignStudentToGroup: (payload: {
    userId: number;
    groupId: number;
    researchDirection: string;
    expertise: string;
  }) => void;
  createMemberAccount: (payload: {
    groupId: number;
    name: string;
    username: string;
    password: string;
    role: Role;
    grade?: string;
    researchDirection: string;
    expertise: string;
  }) => string | null;
  addVoiceprint: (memberId: number) => void;
  createMeeting: (payload: { groupId: number; title: string; mode: MeetingMode }) => void;
  tasksForUser: Task[];
};

const AppContext = createContext<AppContextValue | null>(null);

function useApp() {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error("App context is unavailable");
  }
  return value;
}

function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [session, setSession] = useState<Session | null>(() => loadSession());

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const currentUser = useMemo(
    () => state.users.find((user) => user.id === session?.userId) ?? null,
    [session, state.users],
  );

  const groupsForCurrentUser = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === "TEACHER") {
      return state.groups.filter((group) => group.teacherUserId === currentUser.id);
    }
    return state.groups.filter((group) => group.id === currentUser.groupId);
  }, [currentUser, state.groups]);

  const currentGroup = useMemo(() => {
    if (!session?.groupId) return groupsForCurrentUser[0] ?? null;
    return state.groups.find((group) => group.id === session.groupId) ?? groupsForCurrentUser[0] ?? null;
  }, [groupsForCurrentUser, session, state.groups]);

  const tasksForUser = useMemo(() => {
    if (!currentUser) return [];
    return state.tasks.filter((task) => task.assigneeUserId === currentUser.id);
  }, [currentUser, state.tasks]);

  const value: AppContextValue = {
    state,
    session,
    currentUser,
    currentGroup,
    groupsForCurrentUser,
    unassignedStudents: state.users.filter((user) => user.role === "STUDENT" && user.groupId == null),
    login(username, password) {
      const user = state.users.find((candidate) => candidate.username === username.trim());
      if (!user || user.password !== password) {
        return "账号或密码错误";
      }
      setSession({ userId: user.id, groupId: user.groupId });
      return null;
    },
    logout() {
      setSession(null);
    },
    register(payload) {
      if (state.users.some((user) => user.username === payload.username.trim())) {
        return "该用户名已存在";
      }
      const newUser: User = {
        id: nextId(state.users),
        name: payload.name.trim(),
        username: payload.username.trim(),
        password: payload.password,
        role: payload.role,
        groupId: null,
        grade: payload.role === "STUDENT" ? payload.grade?.trim() || null : null,
      };
      setState((current) => ({ ...current, users: [...current.users, newUser] }));
      setSession({ userId: newUser.id, groupId: null });
      return null;
    },
    createGroup(payload) {
      if (!currentUser) return;
      const groupId = nextId(state.groups);
      const memberId = nextId(state.members);
      const group: Group = {
        id: groupId,
        name: payload.name.trim(),
        description: payload.description.trim(),
        researchDirections: payload.researchDirections
          .split(/[,，\n]/)
          .map((item) => item.trim())
          .filter(Boolean),
        teacherUserId: currentUser.id,
      };
      const teacherMember: Member = {
        id: memberId,
        groupId,
        userId: currentUser.id,
        name: currentUser.name,
        role: "TEACHER",
        researchDirection: group.researchDirections[0] ?? "待补充",
        expertise: currentUser.expertise ?? "待补充",
        voiceprints: 0,
      };
      setState((current) => ({
        ...current,
        groups: [...current.groups, group],
        users: current.users.map((user) =>
          user.id === currentUser.id ? { ...user, groupId } : user,
        ),
        members: current.members.some((member) => member.userId === currentUser.id && member.groupId === groupId)
          ? current.members
          : [...current.members, teacherMember],
      }));
      setSession((current) => (current ? { ...current, groupId } : current));
    },
    selectGroup(groupId) {
      setSession((current) => (current ? { ...current, groupId } : current));
    },
    groupMembers(groupId) {
      return state.members.filter((member) => member.groupId === groupId);
    },
    assignStudentToGroup(payload) {
      const user = state.users.find((item) => item.id === payload.userId);
      if (!user) return;
      const existingMember = state.members.find((member) => member.userId === payload.userId);
      setState((current) => ({
        ...current,
        users: current.users.map((item) =>
          item.id === payload.userId ? { ...item, groupId: payload.groupId } : item,
        ),
        members: existingMember
          ? current.members.map((member) =>
              member.userId === payload.userId
                ? {
                    ...member,
                    groupId: payload.groupId,
                    researchDirection: payload.researchDirection,
                    expertise: payload.expertise,
                  }
                : member,
            )
          : [
              ...current.members,
              {
                id: nextId(current.members),
                groupId: payload.groupId,
                userId: payload.userId,
                name: user.name,
                role: "STUDENT",
                grade: user.grade ?? null,
                researchDirection: payload.researchDirection,
                expertise: payload.expertise,
                voiceprints: 0,
              },
            ],
      }));
    },
    createMemberAccount(payload) {
      if (state.users.some((user) => user.username === payload.username.trim())) {
        return "该用户名已存在";
      }
      const userId = nextId(state.users);
      const newUser: User = {
        id: userId,
        name: payload.name.trim(),
        username: payload.username.trim(),
        password: payload.password,
        role: payload.role,
        groupId: payload.groupId,
        grade: payload.role === "STUDENT" ? payload.grade?.trim() || null : null,
        expertise: payload.expertise.trim(),
      };
      const member: Member = {
        id: nextId(state.members),
        groupId: payload.groupId,
        userId,
        name: payload.name.trim(),
        role: payload.role,
        grade: payload.role === "STUDENT" ? payload.grade?.trim() || null : null,
        researchDirection: payload.researchDirection.trim(),
        expertise: payload.expertise.trim(),
        voiceprints: 0,
      };
      setState((current) => ({
        ...current,
        users: [...current.users, newUser],
        members: [...current.members, member],
      }));
      return null;
    },
    addVoiceprint(memberId) {
      setState((current) => ({
        ...current,
        members: current.members.map((member) =>
          member.id === memberId ? { ...member, voiceprints: member.voiceprints + 1 } : member,
        ),
      }));
    },
    createMeeting(payload) {
      if (!currentUser) return;
      setState((current) => ({
        ...current,
        meetings: [
          {
            id: nextId(current.meetings),
            groupId: payload.groupId,
            title: payload.title.trim(),
            mode: payload.mode,
            status: payload.mode === "LIVE" ? "LIVE" : "DRAFT",
            createdByUserId: currentUser.id,
            createdAt: new Date().toISOString(),
            summary:
              payload.mode === "LIVE"
                ? "实时会议已经开始，当前将持续录音、转写和短期记忆提取。"
                : "录音上传入口已创建，等待音频上传并生成纪要。",
          },
          ...current.meetings,
        ],
      }));
    },
    tasksForUser,
  };

  return (
    <AppContext.Provider value={value}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/groups" element={<TeacherOnly><GroupsPage /></TeacherOnly>} />
            <Route path="/groups/:groupId" element={<GroupLayout />}>
              <Route index element={<GroupOverviewPage />} />
              <Route path="members" element={<GroupMembersPage />} />
              <Route path="meetings" element={<GroupMeetingsPage />} />
              <Route path="tasks" element={<GroupTasksPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </HashRouter>
    </AppContext.Provider>
  );
}

function ProtectedLayout() {
  const { session } = useApp();
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  return (
    <div className="app-shell">
      <TopBar />
      <div className="app-content">
        <Outlet />
      </div>
    </div>
  );
}

function TeacherOnly({ children }: { children: ReactNode }) {
  const { currentUser } = useApp();
  if (currentUser?.role !== "TEACHER") {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function TopBar() {
  const { currentUser, currentGroup, logout } = useApp();
  const navigate = useNavigate();

  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">Lab Meeting Agent</p>
        <h1>实验室会议系统</h1>
      </div>
      <nav className="topnav">
        <NavLink to="/dashboard">首页</NavLink>
        {currentUser?.role === "TEACHER" ? <NavLink to="/groups">课题组管理</NavLink> : null}
        {currentGroup ? <NavLink to={`/groups/${currentGroup.id}`}>进入课题组</NavLink> : null}
      </nav>
      <div className="userbox">
        <div>
          <strong>{currentUser?.name}</strong>
          <span>
            {currentUser?.role === "TEACHER" ? "老师管理员" : "学生成员"}
            {currentGroup ? ` · ${currentGroup.name}` : " · 待分配课题组"}
          </span>
        </div>
        <button
          className="ghost-button"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          退出
        </button>
      </div>
    </header>
  );
}

function LoginPage() {
  const { login } = useApp();
  const navigate = useNavigate();
  const [username, setUsername] = useState("teacher");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Secure Entry</p>
        <h2>登录实验室会议系统</h2>
        <p className="muted">学生登录后只看到自己的课题组与待办，老师负责课题组与成员管理。</p>
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            const message = login(username, password);
            if (message) {
              setError(message);
              return;
            }
            navigate("/dashboard");
          }}
        >
          <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="用户名" />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="密码"
          />
          {error ? <p className="error-text">{error}</p> : null}
          <button>登录</button>
        </form>
        <div className="hint-block">
          <span>演示账号：`teacher / 123456`，`li / 123456`</span>
          <NavLink to="/register">没有账号？去注册</NavLink>
        </div>
      </div>
    </div>
  );
}

function RegisterPage() {
  const { register } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    role: "STUDENT" as Role,
    grade: "",
  });
  const [error, setError] = useState("");

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Create Account</p>
        <h2>注册账号</h2>
        <p className="muted">学生注册后默认进入待分配状态，由老师管理员分配到具体课题组。</p>
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            const message = register(form);
            if (message) {
              setError(message);
              return;
            }
            navigate("/dashboard");
          }}
        >
          <input placeholder="姓名" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input
            placeholder="用户名"
            value={form.username}
            onChange={(event) => setForm({ ...form, username: event.target.value })}
          />
          <input
            type="password"
            placeholder="密码"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
          <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role })}>
            <option value="STUDENT">学生</option>
            <option value="TEACHER">老师管理员</option>
          </select>
          {form.role === "STUDENT" ? (
            <input
              placeholder="当前年级，例如研一 / 博二"
              value={form.grade}
              onChange={(event) => setForm({ ...form, grade: event.target.value })}
            />
          ) : null}
          {error ? <p className="error-text">{error}</p> : null}
          <button>注册并进入系统</button>
        </form>
        <div className="hint-block">
          <NavLink to="/login">已有账号？返回登录</NavLink>
        </div>
      </div>
    </div>
  );
}

function DashboardPage() {
  const { currentGroup, currentUser, groupsForCurrentUser, state, tasksForUser } = useApp();
  const recentMeetings = currentGroup ? state.meetings.filter((meeting) => meeting.groupId === currentGroup.id).slice(0, 3) : [];

  return (
    <div className="page-stack">
      <section className="hero-card">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h2>{currentUser?.role === "TEACHER" ? "课题组管理总览" : "我的课题组与待办"}</h2>
          <p className="muted">
            {currentUser?.role === "TEACHER"
              ? "从这里进入课题组管理、成员维护、会议处理与任务跟踪。"
              : "登录后只展示你的课题组资料、最近会议和属于你的待办事项。"}
          </p>
        </div>
        <div className="stats-grid">
          <StatCard label="我的课题组" value={groupsForCurrentUser.length} />
          <StatCard label="我的待办" value={tasksForUser.length} />
          <StatCard label="最近会议" value={recentMeetings.length} />
          <StatCard label="身份" value={currentUser?.role === "TEACHER" ? "老师" : "学生"} />
        </div>
      </section>

      {!currentGroup ? (
        <section className="card">
          <h3>当前还没有可进入的课题组</h3>
          <p className="muted">
            {currentUser?.role === "TEACHER"
              ? "你可以先去课题组管理页新增一个课题组。"
              : "请等待老师管理员把你分配到具体课题组。"}
          </p>
          {currentUser?.role === "TEACHER" ? <NavLink className="inline-link" to="/groups">去创建课题组</NavLink> : null}
        </section>
      ) : (
        <section className="dashboard-grid">
          <article className="card">
            <div className="section-head">
              <h3>所属课题组</h3>
              <NavLink to={`/groups/${currentGroup.id}`}>查看详情</NavLink>
            </div>
            <strong className="big-title">{currentGroup.name}</strong>
            <p className="muted">{currentGroup.description}</p>
            <div className="pill-row">
              {currentGroup.researchDirections.map((direction) => (
                <span key={direction} className="pill">{direction}</span>
              ))}
            </div>
          </article>

          <article className="card">
            <div className="section-head">
              <h3>我的待办</h3>
              <NavLink to={`/groups/${currentGroup.id}/tasks`}>查看全部</NavLink>
            </div>
            <TaskList tasks={tasksForUser.slice(0, 4)} emptyText="当前没有分配给你的待办。" />
          </article>

          <article className="card">
            <div className="section-head">
              <h3>最近会议</h3>
              <NavLink to={`/groups/${currentGroup.id}/meetings`}>进入会议页</NavLink>
            </div>
            <MeetingList meetings={recentMeetings} emptyText="还没有会议记录。" />
          </article>
        </section>
      )}
    </div>
  );
}

function GroupsPage() {
  const { createGroup, currentUser, groupsForCurrentUser } = useApp();
  const [form, setForm] = useState({ name: "", description: "", researchDirections: "" });

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <p className="eyebrow">Groups</p>
          <h2>课题组管理</h2>
          <p className="muted">这里只有老师管理员可见，负责新增课题组并进入具体课题组管理页面。</p>
        </div>
      </section>

      <div className="split-layout">
        <section className="card">
          <div className="section-head">
            <h3>新增课题组</h3>
            <span className="small-note">老师：{currentUser?.name}</span>
          </div>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              createGroup(form);
              setForm({ name: "", description: "", researchDirections: "" });
            }}
          >
            <input placeholder="课题组名称" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <textarea
              rows={4}
              placeholder="课题组简介"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <textarea
              rows={3}
              placeholder="研究方向，用逗号或换行分隔"
              value={form.researchDirections}
              onChange={(event) => setForm({ ...form, researchDirections: event.target.value })}
            />
            <button>创建课题组</button>
          </form>
        </section>

        <section className="card">
          <div className="section-head">
            <h3>我管理的课题组</h3>
            <span className="small-note">{groupsForCurrentUser.length} 个</span>
          </div>
          <div className="list-stack">
            {groupsForCurrentUser.map((group) => (
              <NavLink key={group.id} className="list-item nav-item" to={`/groups/${group.id}`}>
                <strong>{group.name}</strong>
                <span>{group.description}</span>
              </NavLink>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function GroupLayout() {
  const { currentUser, currentGroup, groupsForCurrentUser, selectGroup } = useApp();
  const navigate = useNavigate();
  const params = useParams();
  const groupId = Number(params.groupId);
  const activeGroup = groupsForCurrentUser.find((group) => group.id === groupId) ?? null;

  if (!activeGroup) {
    return <Navigate to="/dashboard" replace />;
  }

  useEffect(() => {
    if (currentGroup?.id !== activeGroup.id) {
      selectGroup(activeGroup.id);
    }
  }, [activeGroup.id, currentGroup?.id, selectGroup]);

  return (
    <div className="page-stack">
      <section className="group-banner">
        <div>
          <p className="eyebrow">Group Workspace</p>
          <h2>{activeGroup.name}</h2>
          <p className="muted">{activeGroup.description}</p>
        </div>
        <div className="banner-actions">
          <span className="small-note">
            {currentUser?.role === "TEACHER" ? "老师管理员视角" : "学生使用视角"}
          </span>
          <select
            value={String(activeGroup.id)}
            onChange={(event) => {
              const nextGroupId = Number(event.target.value);
              selectGroup(nextGroupId);
              navigate(`/groups/${nextGroupId}`);
            }}
          >
            {groupsForCurrentUser.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      <nav className="subnav">
        <NavLink end to={`/groups/${activeGroup.id}`}>主页</NavLink>
        <NavLink to={`/groups/${activeGroup.id}/members`}>成员</NavLink>
        <NavLink to={`/groups/${activeGroup.id}/meetings`}>会议</NavLink>
        <NavLink to={`/groups/${activeGroup.id}/tasks`}>任务</NavLink>
      </nav>

      <Outlet />
    </div>
  );
}

function GroupOverviewPage() {
  const { state } = useApp();
  const groupId = Number(useParams().groupId);
  const group = state.groups.find((item) => item.id === groupId)!;
  const members = state.members.filter((member) => member.groupId === groupId);
  const meetings = state.meetings.filter((meeting) => meeting.groupId === groupId).slice(0, 4);
  const tasks = state.tasks.filter((task) => task.groupId === groupId);

  return (
    <div className="dashboard-grid">
      <article className="card">
        <div className="section-head">
          <h3>课题组概况</h3>
          <span className="small-note">{members.length} 名成员</span>
        </div>
        <div className="pill-row">
          {group.researchDirections.map((direction) => (
            <span key={direction} className="pill">{direction}</span>
          ))}
        </div>
        <p className="muted">这里保持简洁，只展示概览，不再出现“新增课题组”功能。</p>
      </article>
      <article className="card">
        <div className="section-head">
          <h3>最近会议</h3>
          <NavLink to={`/groups/${groupId}/meetings`}>进入会议页</NavLink>
        </div>
        <MeetingList meetings={meetings} emptyText="还没有会议。" />
      </article>
      <article className="card">
        <div className="section-head">
          <h3>当前任务</h3>
          <NavLink to={`/groups/${groupId}/tasks`}>进入任务页</NavLink>
        </div>
        <TaskList tasks={tasks.slice(0, 4)} emptyText="还没有待办事项。" />
      </article>
    </div>
  );
}

function GroupMembersPage() {
  const { currentUser, groupMembers, state, unassignedStudents, assignStudentToGroup, createMemberAccount, addVoiceprint } = useApp();
  const groupId = Number(useParams().groupId);
  const members = groupMembers(groupId);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(members[0]?.id ?? null);
  const [assignForm, setAssignForm] = useState({ userId: "", researchDirection: "", expertise: "" });
  const [newMemberForm, setNewMemberForm] = useState({
    name: "",
    username: "",
    password: "123456",
    role: "STUDENT" as Role,
    grade: "",
    researchDirection: "",
    expertise: "",
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!members.some((member) => member.id === selectedMemberId)) {
      setSelectedMemberId(members[0]?.id ?? null);
    }
  }, [members, selectedMemberId]);

  const selectedMember = members.find((member) => member.id === selectedMemberId) ?? null;
  const selectedUser = selectedMember ? state.users.find((user) => user.id === selectedMember.userId) ?? null : null;
  const isTeacher = currentUser?.role === "TEACHER";

  return (
    <div className="three-pane">
      <section className="card">
        <div className="section-head">
          <h3>成员列表</h3>
          <span className="small-note">{members.length} 人</span>
        </div>
        <div className="list-stack">
          {members.map((member) => (
            <button
              key={member.id}
              className={`list-item ${selectedMemberId === member.id ? "active" : ""}`}
              onClick={() => setSelectedMemberId(member.id)}
            >
              <strong>{member.name}</strong>
              <span>{member.role === "TEACHER" ? "老师管理员" : `学生 · ${member.grade || "年级待补充"}`}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h3>成员详情</h3>
          <span className="small-note">{selectedMember?.name ?? "未选择成员"}</span>
        </div>
        {selectedMember ? (
          <div className="detail-stack">
            <DetailRow label="身份" value={selectedMember.role === "TEACHER" ? "老师" : "学生"} />
            <DetailRow label="账号" value={selectedUser?.username ?? "-"} />
            <DetailRow label="年级" value={selectedMember.grade || "-"} />
            <DetailRow label="研究方向" value={selectedMember.researchDirection} />
            <DetailRow label="擅长内容" value={selectedMember.expertise} />
            <DetailRow label="声纹样本" value={`${selectedMember.voiceprints} 条`} />
            {isTeacher || currentUser?.id === selectedMember.userId ? (
              <button className="secondary-button" onClick={() => addVoiceprint(selectedMember.id)}>
                录入一条声纹样本
              </button>
            ) : null}
          </div>
        ) : (
          <p className="muted">请选择一个成员查看详情。</p>
        )}
      </section>

      <section className="stack-column">
        {isTeacher ? (
          <>
            <section className="card">
              <div className="section-head">
                <h3>分配已注册学生</h3>
                <span className="small-note">学生由老师分配归属</span>
              </div>
              <form
                className="form-stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!assignForm.userId) return;
                  assignStudentToGroup({
                    userId: Number(assignForm.userId),
                    groupId,
                    researchDirection: assignForm.researchDirection || "待补充",
                    expertise: assignForm.expertise || "待补充",
                  });
                  setAssignForm({ userId: "", researchDirection: "", expertise: "" });
                }}
              >
                <select value={assignForm.userId} onChange={(event) => setAssignForm({ ...assignForm, userId: event.target.value })}>
                  <option value="">选择待分配学生</option>
                  {unassignedStudents.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}（{user.username}）
                    </option>
                  ))}
                </select>
                <input
                  placeholder="研究方向"
                  value={assignForm.researchDirection}
                  onChange={(event) => setAssignForm({ ...assignForm, researchDirection: event.target.value })}
                />
                <input
                  placeholder="擅长内容"
                  value={assignForm.expertise}
                  onChange={(event) => setAssignForm({ ...assignForm, expertise: event.target.value })}
                />
                <button>分配到当前课题组</button>
              </form>
            </section>

            <section className="card">
              <div className="section-head">
                <h3>新增成员账号</h3>
                <span className="small-note">可直接创建老师或学生</span>
              </div>
              <form
                className="form-stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const message = createMemberAccount({
                    groupId,
                    ...newMemberForm,
                  });
                  if (message) {
                    setError(message);
                    return;
                  }
                  setError("");
                  setNewMemberForm({
                    name: "",
                    username: "",
                    password: "123456",
                    role: "STUDENT",
                    grade: "",
                    researchDirection: "",
                    expertise: "",
                  });
                }}
              >
                <input
                  placeholder="姓名"
                  value={newMemberForm.name}
                  onChange={(event) => setNewMemberForm({ ...newMemberForm, name: event.target.value })}
                />
                <div className="two-col">
                  <input
                    placeholder="用户名"
                    value={newMemberForm.username}
                    onChange={(event) => setNewMemberForm({ ...newMemberForm, username: event.target.value })}
                  />
                  <input
                    placeholder="初始密码"
                    value={newMemberForm.password}
                    onChange={(event) => setNewMemberForm({ ...newMemberForm, password: event.target.value })}
                  />
                </div>
                <select
                  value={newMemberForm.role}
                  onChange={(event) => setNewMemberForm({ ...newMemberForm, role: event.target.value as Role })}
                >
                  <option value="STUDENT">学生</option>
                  <option value="TEACHER">老师</option>
                </select>
                {newMemberForm.role === "STUDENT" ? (
                  <input
                    placeholder="年级"
                    value={newMemberForm.grade}
                    onChange={(event) => setNewMemberForm({ ...newMemberForm, grade: event.target.value })}
                  />
                ) : null}
                <input
                  placeholder="研究方向"
                  value={newMemberForm.researchDirection}
                  onChange={(event) => setNewMemberForm({ ...newMemberForm, researchDirection: event.target.value })}
                />
                <input
                  placeholder="擅长内容"
                  value={newMemberForm.expertise}
                  onChange={(event) => setNewMemberForm({ ...newMemberForm, expertise: event.target.value })}
                />
                {error ? <p className="error-text">{error}</p> : null}
                <button>创建成员账号</button>
              </form>
            </section>
          </>
        ) : (
          <section className="card">
            <h3>页面说明</h3>
            <p className="muted">
              学生可以查看本组成员，并维护自己的声纹样本；只有老师管理员可以新增成员和分配学生归属。
            </p>
          </section>
        )}
      </section>
    </div>
  );
}

function GroupMeetingsPage() {
  const { currentUser, state, createMeeting } = useApp();
  const groupId = Number(useParams().groupId);
  const meetings = state.meetings.filter((meeting) => meeting.groupId === groupId);
  const [uploadTitle, setUploadTitle] = useState("");
  const [liveTitle, setLiveTitle] = useState("");

  return (
    <div className="page-stack">
      <div className="split-layout">
        <section className="card">
          <div className="section-head">
            <h3>上传会议录音</h3>
            <span className="small-note">学生和老师都可使用</span>
          </div>
          <p className="muted">适合会后补录，后续由系统统一转写、总结和提取待办。</p>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!uploadTitle.trim()) return;
              createMeeting({ groupId, title: uploadTitle, mode: "UPLOAD" });
              setUploadTitle("");
            }}
          >
            <input placeholder="例如：6 月第二周组会录音" value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} />
            <button>创建上传入口</button>
          </form>
        </section>

        <section className="card">
          <div className="section-head">
            <h3>开始实时会议</h3>
            <span className="small-note">{currentUser?.name} 可直接发起</span>
          </div>
          <p className="muted">点击后进入实时录音、实时转写和短期记忆流程，结束后统一生成纪要和待办。</p>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!liveTitle.trim()) return;
              createMeeting({ groupId, title: liveTitle, mode: "LIVE" });
              setLiveTitle("");
            }}
          >
            <input placeholder="例如：实时周会" value={liveTitle} onChange={(event) => setLiveTitle(event.target.value)} />
            <button>开始会议</button>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="section-head">
          <h3>会议列表</h3>
          <span className="small-note">{meetings.length} 条记录</span>
        </div>
        <div className="list-stack">
          {meetings.map((meeting) => (
            <article key={meeting.id} className="list-item passive">
              <strong>{meeting.title}</strong>
              <span>{meeting.mode === "LIVE" ? "实时会议" : "录音上传"} · {meeting.status}</span>
              <p>{meeting.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function GroupTasksPage() {
  const { currentUser, state, tasksForUser } = useApp();
  const groupId = Number(useParams().groupId);
  const groupTasks = state.tasks.filter((task) => task.groupId === groupId);
  const visibleTasks = currentUser?.role === "TEACHER"
    ? groupTasks
    : groupTasks.filter((task) => task.assigneeUserId === currentUser?.id);

  return (
    <div className="dashboard-grid">
      <section className="card">
        <div className="section-head">
          <h3>{currentUser?.role === "TEACHER" ? "全组任务看板" : "我的待办事项"}</h3>
          <span className="small-note">{visibleTasks.length} 项</span>
        </div>
        <TaskList
          tasks={visibleTasks}
          emptyText={currentUser?.role === "TEACHER" ? "当前没有课题组任务。" : "当前没有分配给你的待办。"}
        />
      </section>

      <section className="card">
        <div className="section-head">
          <h3>我的任务摘要</h3>
          <span className="small-note">{tasksForUser.length} 项</span>
        </div>
        <TaskList tasks={tasksForUser} emptyText="你目前没有个人待办。" />
      </section>

      <section className="card">
        <div className="section-head">
          <h3>任务页说明</h3>
        </div>
        <p className="muted">
          老师在这里看全组任务、成员分工和 DDL；学生在这里主要查看属于自己的待办事项和状态变化。
        </p>
      </section>
    </div>
  );
}

function MeetingList({ meetings, emptyText }: { meetings: AppState["meetings"]; emptyText: string }) {
  if (!meetings.length) return <p className="muted">{emptyText}</p>;
  return (
    <div className="list-stack">
      {meetings.map((meeting) => (
        <article key={meeting.id} className="list-item passive">
          <strong>{meeting.title}</strong>
          <span>{meeting.mode === "LIVE" ? "实时会议" : "录音上传"} · {meeting.status}</span>
          <p>{meeting.summary}</p>
        </article>
      ))}
    </div>
  );
}

function TaskList({ tasks, emptyText }: { tasks: Task[]; emptyText: string }) {
  if (!tasks.length) return <p className="muted">{emptyText}</p>;
  return (
    <div className="list-stack">
      {tasks.map((task) => (
        <article key={task.id} className="list-item passive">
          <strong>{task.title}</strong>
          <span>{task.assigneeName} · 截止 {task.deadline}</span>
          <p>{task.status}</p>
        </article>
      ))}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="stat-card">
      <strong>{value}</strong>
      <span>{label}</span>
    </article>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default App;
