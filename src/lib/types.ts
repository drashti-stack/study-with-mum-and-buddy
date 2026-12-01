export type Role = "MOTHER" | "CHILD";
export type TaskType = "HOMEWORK" | "CLASSWORK";
export type AttachmentKind = "IMAGE" | "PDF";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type Subject = {
  id: string;
  name: string;
  taskCount?: number;
};

export type Attachment = {
  id: string;
  fileName: string;
  fileType: string;
  kind: AttachmentKind;
  sizeBytes: number;
  url: string;
};

export type Completion = {
  isCompleted: boolean;
  startedAt: string | null;
  completedAt: string | null;
  childId: string | null;
  childName: string | null;
};

export type Task = {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  subject: Subject;
  assignedDate: string;
  isImportant: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string };
  attachments: Attachment[];
  completion: Completion;
};

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  taskId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type DayStat = {
  date: string;
  assigned: number;
  completed: number;
  percent: number;
};

export type SubjectStat = {
  id: string;
  name: string;
  assigned: number;
  completed: number;
  pending: number;
  percent: number;
};

export type ProgressReport = {
  totals: { assigned: number; completed: number; pending: number; percent: number };
  today: { assigned: number; completed: number; percent: number };
  week: {
    assigned: number;
    completed: number;
    percent: number;
    start: string;
    end: string;
    days: DayStat[];
  };
  subjects: SubjectStat[];
  important: { assigned: number; completed: number; pending: number };
};

export type DashboardData = {
  stats: {
    total: number;
    todayHomework: number;
    todayClasswork: number;
    completed: number;
    pending: number;
    important: number;
    today: { assigned: number; completed: number; percent: number };
  };
  todayTasks: Task[];
  notifications: AppNotification[];
};

export type CalendarDay = {
  homework: number;
  classwork: number;
  important: number;
  tasks: Array<{
    id: string;
    title: string;
    type: TaskType;
    subject: string;
    isImportant: boolean;
    isCompleted: boolean;
  }>;
};

export type TaskFilters = {
  q?: string;
  date?: string;
  month?: string;
  subjectId?: string;
  type?: string;
  status?: string;
  important?: string;
};
