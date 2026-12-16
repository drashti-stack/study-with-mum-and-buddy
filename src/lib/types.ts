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
  /** When the current pause began; null while the timer runs. */
  pausedAt: string | null;
  /** Seconds of earlier pauses, left out of the time spent. */
  pausedSeconds: number;
  completedAt: string | null;
  childId: string | null;
  childName: string | null;
  /** Mum's check of the photo. REDO sends the task back to "doing" with a note. */
  reviewStatus: "APPROVED" | "REDO" | null;
  reviewNote: string;
  reviewedAt: string | null;
};

export type Task = {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  subject: Subject;
  /** The day the task shows up on (moved tasks show up on their new day). */
  assignedDate: string;
  /** The task's own date when Mum moved it to another day; null if never moved. */
  originalDate: string | null;
  isImportant: boolean;
  /** The exam a starred task is for (FA1, SA1, …). */
  exam: { id: string; name: string } | null;
  /** Optional time limit Mum set for this task, in minutes. */
  timerMinutes: number | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string };
  attachments: Attachment[];
  /** Photos of the finished work the child sent with "Done". */
  proofPhotos: Attachment[];
  completion: Completion;
};

export type RewardDay = { date: string; assigned: number; completed: number };

export type Rewards = {
  /** Stars left to spend: earned minus the stars treats Mum has already given. */
  stars: number;
  /** One star per finished task, plus a bonus for every day with all work finished. */
  earned: number;
  spent: number;
  /** Days in a row with all work finished (days without work don't break it). */
  streak: number;
  /** The last week, oldest first: same weekday last week up to today. */
  week: RewardDay[];
};

export type MumMessage = { message: string; at: string | null };

/** STARS: spend stars. STREAK: days in a row. WEEK: every task from startDate to endDate done. */
export type RewardKind = "STARS" | "STREAK" | "WEEK";

export type RewardGoal = {
  id: string;
  title: string;
  kind: RewardKind;
  target: number;
  givenAt: string | null;
  /** Ready to be given: enough stars to spend, or a long enough streak. */
  unlocked: boolean;
  /** Stars, days or (WEEK) tasks still needed (0 when unlocked). For WEEK, target is the number of tasks in the dates. */
  remaining: number;
  /** WEEK treats only: the first and last day whose tasks all have to be done. */
  startDate: string | null;
  endDate: string | null;
};

export type TaskTemplate = {
  id: string;
  name: string;
  title: string;
  description: string;
  type: TaskType;
  subjectId: string;
  subjectName: string;
  isImportant: boolean;
  timerMinutes: number | null;
};

export type ReminderSettings = {
  /** Slot ids like "1445" and "1500"; see src/lib/reminders.ts */
  reminderTimes: string[];
  /** 0 = Sunday … 6 = Saturday */
  reminderDays: number[];
  remindersPaused: boolean;
};

export type RepeatMode = "none" | "daily" | "weekdays" | "monsat";

export type WeeklySummary = {
  start: string;
  end: string;
  childName: string;
  totals: { assigned: number; completed: number; missed: number; percent: number; minutes: number; approved: number; redo: number };
  days: Array<{ date: string; assigned: number; completed: number }>;
  subjects: Array<{ name: string; assigned: number; completed: number; avgMinutes: number | null }>;
  missed: Array<{ id: string; title: string; subject: string; date: string }>;
  photos: Array<{ taskId: string; title: string; subject: string; date: string; url: string; review: "APPROVED" | "REDO" | null }>;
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
  childName: string;
  rewards: Rewards;
  message: MumMessage;
  /** Finished tasks with a photo Mum hasn't looked at yet, newest first. */
  toReview: Task[];
  overdueCount: number;
  goals: RewardGoal[];
  stats: {
    total: number;
    /** Today's own homework and classwork (not counting tasks moved in from earlier days). */
    todayHomework: number;
    todayClasswork: number;
    /** Unfinished tasks Mum moved to today from earlier days. */
    movedToday: number;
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
  from?: string;
  to?: string;
  subjectId?: string;
  type?: string;
  status?: string;
  important?: string;
  /** Starred tasks for one exam, or "none" for starred tasks without an exam yet. */
  examId?: string;
  /** Unfinished tasks from before today. */
  overdue?: string;
};

/** An exam Mum prepares for (FA1, SA1, …), with how many starred tasks and papers it has. */
export type Exam = {
  id: string;
  name: string;
  taskCount: number;
  fileCount: number;
};

/** A syllabus, sample paper or picture Mum uploaded for an exam and subject. */
export type ExamFile = Attachment & {
  examId: string;
  subject: { id: string; name: string };
};
