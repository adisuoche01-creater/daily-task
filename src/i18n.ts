import type { LanguageCode, NotificationChannel, Priority, Recurrence } from './types';

export const CATEGORIES = ['Work', 'Personal', 'Health', 'Finance', 'Study', 'Meeting'];

export const categoryLabels: Record<LanguageCode, Record<string, string>> = {
  en: {
    Work: 'Work',
    Personal: 'Personal',
    Health: 'Health',
    Finance: 'Finance',
    Study: 'Study',
    Meeting: 'Meeting',
  },
  am: {
    Work: 'ስራ',
    Personal: 'የግል',
    Health: 'ጤና',
    Finance: 'ፋይናንስ',
    Study: 'ጥናት',
    Meeting: 'ስብሰባ',
  },
};

export const priorityLabels: Record<LanguageCode, Record<Priority, string>> = {
  en: { low: 'Low', medium: 'Medium', high: 'High' },
  am: { low: 'ዝቅተኛ', medium: 'መካከለኛ', high: 'ከፍተኛ' },
};

export const priorityShortLabels: Record<LanguageCode, Record<Priority, string>> = {
  en: { low: 'L', medium: 'M', high: 'H' },
  am: { low: 'ዝ', medium: 'መ', high: 'ከ' },
};

export const channelLabels: Record<LanguageCode, Record<NotificationChannel, string>> = {
  en: {
    browser: 'Browser',
    voice: 'Voice',
    telegram: 'Telegram',
    email: 'Email',
  },
  am: {
    browser: 'ብራውዘር',
    voice: 'ድምፅ',
    telegram: 'ቴሌግራም',
    email: 'ኢሜይል',
  },
};

export const recurrenceLabels: Record<LanguageCode, Record<Recurrence, string>> = {
  en: {
    none: 'Once',
    daily: 'Daily',
    weekdays: 'Weekdays',
    weekly: 'Weekly',
    monthly: 'Monthly',
  },
  am: {
    none: 'አንድ ጊዜ',
    daily: 'በየቀኑ',
    weekdays: 'የስራ ቀናት',
    weekly: 'በየሳምንቱ',
    monthly: 'በየወሩ',
  },
};

const en = {
  brand: 'Automated Repeated Daily Task Reminder System',
  brandShort: 'Automated Repeated Daily Task Reminder System',
  langSwitchLabel: 'Language: English',
  langSwitchAction: 'አማርኛ',
  themeToggleLabel: 'Toggle theme',
  openMenu: 'Open menu',
  navDashboard: 'Dashboard',
  navTasks: 'Tasks',
  navCalendar: 'Calendar',
  navNotepad: 'Notepad',
  navAlerts: 'Alerts',
  navSettings: 'Settings',
  navDevelopedBy: 'Developed by',
  developedByRole: 'System Developer',
  developedByName: 'Adisu Oche',
  calendarTitle: 'Calendar',
  calendarSubtitle: 'Browse your monthly schedule and click any day to add or review tasks.',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  taskSingular: 'task',
  taskPlural: 'tasks',
  weeklyActivity: 'This Week',
  fieldVoiceGender: 'Voice Style',
  voiceFemale: 'Female (Mekdes / Aria)',
  voiceMale: 'Male (Ameha / Guy)',
  findChatId: 'Find My Chat ID',
  telegramChatIdReason:
    'Open the Telegram bot, send "Hi", then click Find My Chat ID to fill your ID automatically.',
  newTask: 'New Task',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  edit: 'Edit',
  close: 'Close',
  search: 'Search',
  loading: 'Loading...',
  confirmDelete: 'Confirm Delete',
  exportJson: 'Export JSON',
  exportCsv: 'Export CSV',
  importBackup: 'Import Backup',
  clearCompleted: 'Clear Completed',
  clearHistory: 'Clear Log',

  // Online / Offline & PWA
  onlineStatus: 'Online',
  offlineStatus: 'Offline Mode',
  offlineBanner: 'Offline mode active — changes are saved locally and sync automatically when online.',
  syncNow: 'Sync now',
  pendingSyncCount: 'pending sync',
  syncCompleted: 'Offline changes synced to server.',
  savedOffline: 'Saved offline — will sync when connected.',
  installApp: 'Install App',
  installIosTitle: 'Install on iPhone / iPad',
  installIosBody: 'Tap the Share button in Safari, then choose Add to Home Screen.',

  // Active Alarm Banner
  activeAlarmTitle: 'Reminder Due Now',
  dismissAlarm: 'Dismiss',
  snooze10: 'Snooze 10m',
  replayVoice: 'Replay Voice',

  // Toasts & Common
  toastTaskCreated: 'Task created.',
  toastTaskUpdated: 'Task updated.',
  toastTaskDeleted: 'Task deleted.',
  toastLoadFailed: 'Could not reach server — showing cached data.',
  toastSaveFailed: 'Failed to save changes.',
  toastChatIdFailed: 'Failed to look up Chat ID.',
  toastImportFailed: 'Failed to import backup JSON.',
  toastAlertSent: 'Alert dispatched.',
  toastPartialAlert: 'Some channels failed',
  toastBrowserBlocked: 'Browser permission not granted; logged inside Alerts.',
  untitledNote: 'Untitled Note',
  removedCompletedPrefix: 'Removed completed tasks:',

  // Dashboard
  dashboardTitle: 'Automated Repeated Daily Task Reminder System',
  dashboardSubtitle: 'Schedule one-time or repeated daily tasks with automatic voice, Telegram, and email reminders.',
  emptyDashboardTitle: 'Your dashboard is clean and ready',
  emptyDashboardDesc: 'No sample data is loaded. Add your first task above or create a repeated daily reminder to see your schedule, reminders, and progress here.',
  nextReminderLabel: 'Next reminder',
  inLabel: 'in',
  dueNow: 'Due now',
  noUpcomingCountdown: 'No upcoming reminders yet',
  tasksCompletedToday: 'tasks completed today',
  kpiTodayTasks: "Today's Tasks",
  kpiCompleted: 'Completed',
  kpiDueSoon: 'Due in 24h',
  kpiOverdue: 'Overdue',
  quickAddPlaceholder: 'Type a task and pick your exact time...',
  quickAddButton: 'Add Task',
  todayAgendaTitle: "Today's Schedule",
  upcomingTitle: 'Upcoming Reminders',
  categoryBreakdown: 'Tasks by Category',
  recentAlerts: 'Recent Alerts',
  viewAll: 'View all',
  noAgendaToday: 'No tasks scheduled for today yet.',
  noUpcoming: 'You are all caught up on upcoming reminders.',
  noAlertsYet: 'No alerts have been triggered yet.',
  overallCompletion: 'Overall completion',
  pendingPriority: 'Open by priority',

  // Tasks
  tasksTitle: 'Tasks',
  tasksSubtitle: 'Create, schedule, filter, and trigger reminders for your daily work.',
  filterAll: 'All',
  filterToday: 'Today',
  filterPending: 'Pending',
  filterCompleted: 'Completed',
  filterOverdue: 'Overdue',
  allCategories: 'All Categories',
  allPriorities: 'All Priorities',
  searchTasks: 'Search tasks...',
  noTasksFound: 'No tasks match your current filters.',
  createFirstTask: 'Create Your First Task',
  colTask: 'Task',
  colSchedule: 'Schedule',
  colPriority: 'Priority',
  colChannels: 'Alerts',
  colActions: 'Actions',
  markComplete: 'Complete',
  reopen: 'Reopen',
  snooze15: 'Snooze 15m',
  speakAlert: 'Speak',
  sendNow: 'Send Alert',
  overdue: 'Overdue',
  done: 'Done',
  snoozed: 'Snoozed',

  // Task Modal
  createTaskTitle: 'Create Task',
  editTaskTitle: 'Edit Task',
  fieldTitle: 'Title',
  fieldTitlePlaceholder: 'e.g. Review monthly budget or የጠዋት ስብሰባ',
  fieldDescription: 'Description',
  fieldDescriptionPlaceholder: 'Optional notes, agenda items, or location...',
  fieldCategory: 'Category',
  fieldPriority: 'Priority',
  fieldDate: 'Due Date',
  fieldTime: 'Exact Time (24h or Picker)',
  fieldHour: 'Hour',
  fieldMinute: 'Minute',
  fieldQuickTimes: 'Quick time presets',
  fieldReminder: 'Remind Before (minutes)',
  fieldReminderCustomHint: 'Enter 0 to alert at the exact time, or any number of minutes before.',
  fieldRecurrence: 'Repeat',
  fieldChannels: 'Alert Channels',
  channelBrowser: 'Browser Notification',
  channelVoice: 'Voice Alert',
  channelTelegram: 'Telegram',
  channelEmail: 'Email',
  minutesBefore: 'min before',
  atTime: 'At exact time',
  voicePreviewLabel: 'Voice alert preview',
  previewVoiceBtn: 'Hear Preview',
  fieldTitleRequired: 'Please enter a task title.',
  fieldTimeInvalid: 'Please enter a valid time (HH:MM).',

  // Notepad
  notepadTitle: 'Notepad',
  notepadSubtitle: 'Quick thoughts and meeting notes linked to your tasks.',
  newNote: 'New Note',
  searchNotes: 'Search notes...',
  noteTitlePlaceholder: 'Note title...',
  noteContentPlaceholder: 'Write your notes in English or Amharic...',
  pinNote: 'Pin',
  unpinNote: 'Unpin',
  linkTask: 'Linked Task',
  noLinkedTask: 'None',
  readAloud: 'Read Aloud',
  downloadTxt: 'Download .txt',
  saved: 'Saved',
  saving: 'Saving...',
  words: 'words',
  chars: 'chars',
  noNotesYet: 'No notes yet. Create one to capture your ideas.',

  // Alerts
  alertsTitle: 'Alerts & Delivery Log',
  alertsSubtitle: 'Review scheduled notifications across voice, browser, Telegram, and email.',
  testControlsTitle: 'Quick Test Controls',
  testVoice: 'Test Voice Alert',
  testChime: 'Test Chime',
  testBrowser: 'Test Notification',
  requestPermission: 'Enable Browser Alerts',
  permissionGranted: 'Browser permission granted',
  permissionDenied: 'Browser permission blocked in browser settings',
  permissionDefault: 'Browser permission not requested yet',
  statusSent: 'Sent',
  statusFailed: 'Failed',
  statusSkipped: 'Skipped',
  statusQueued: 'Queued',
  filterAllChannels: 'All Channels',
  stopSpeaking: 'Stop Speech',
  colLogTime: 'Time',
  colLogEvent: 'Task / Event',
  colLogChannel: 'Channel',
  colLogStatus: 'Status',
  colLogDetails: 'Details',

  // Settings
  settingsTitle: 'Settings',
  settingsSubtitle: 'Choose your language, voice alerts, and where you want to receive reminders.',
  sectionGeneral: 'Language & Appearance',
  fieldLanguage: 'Language',
  fieldTheme: 'Theme',
  lightMode: 'Light',
  darkMode: 'Dark',
  fieldDefaultLead: 'Default Reminder Lead Time',
  fieldQuietHours: 'Quiet Hours',
  quietHoursDesc: 'Silence automated reminders during this daily window.',
  startTime: 'Start',
  endTime: 'End',

  sectionVoice: 'Voice & Alert Sound',
  enableVoiceAlerts: 'Enable Voice Reminders',
  fieldVoiceSelect: 'Device Voice',
  autoVoice: 'Automatic (matches your language)',
  fieldVoiceRate: 'Speech Speed',
  fieldVoiceVolume: 'Volume',
  fieldChime: 'Alert Sound',
  chimeBell: 'Gentle Bell',
  chimeChime: 'Dual Chime',
  chimePulse: 'Soft Pulse',
  chimeNone: 'Silent',
  amharicVoiceDetected: 'Voice alerts are ready on this device.',
  amharicVoiceMissing:
    'Clear Amharic and English voices play automatically online; offline alerts use your device sound.',
  testPhraseLabel: 'Test Phrase',
  saveSettings: 'Save Settings',
  settingsSaved: 'Settings saved.',

  sectionTelegram: 'Telegram Reminders',
  enableTelegram: 'Send reminders on Telegram',
  telegramBotToken: 'Custom Bot Token',
  telegramChatId: 'Your Telegram Chat ID',
  tokenSavedHint: 'Connected securely',
  leaveBlankToKeep: 'Leave blank to keep saved token',
  clearToken: 'Remove saved token',
  testTelegram: 'Send Test Message',
  telegramHelp: 'Send "Hi" to the Telegram bot, then click Find My Chat ID.',

  sectionEmail: 'Email Reminders',
  enableEmail: 'Send reminders to my email',
  smtpHost: 'Mail Server (auto-detected)',
  smtpPort: 'Port',
  smtpSecure: 'Secure connection (SSL)',
  smtpUser: 'Sender Email Address',
  smtpPass: 'App Password',
  leaveBlankPass: 'Leave blank to keep saved password',
  clearPass: 'Remove saved password',
  smtpFrom: 'From Address',
  emailRecipient: 'Your Email Address',
  testEmail: 'Send Test Email',
  emailHelp: 'Enter your email address below. For Gmail, use a 16-character Google App Password.',

  sectionBackup: 'My Data & Backup',
  backupDesc: 'Save a backup copy of your tasks and notes or restore them anytime.',
  clearCompletedDesc: 'Permanently remove all completed tasks.',
  platformNotesTitle: '',
  platformNotesBody: '',

  // Auth / Login
  authSignInTitle: 'Welcome Back',
  authSignUpTitle: 'Create Your Account',
  authSignInSubtitle: 'Sign in to access your private daily tasks and reminders.',
  authSignUpSubtitle: 'Set up your personal account for private tasks, voice alerts, Telegram, and email reminders.',
  authTabSignIn: 'Sign In',
  authTabSignUp: 'Create Account',
  authFullName: 'Full Name',
  authFullNamePlaceholder: 'Your name',
  authEmail: 'Email Address',
  authEmailPlaceholder: 'you@example.com',
  authPassword: 'Password',
  authPasswordPlaceholder: 'At least 8 characters',
  authConfirmPassword: 'Confirm Password',
  authConfirmPasswordPlaceholder: 'Re-enter password',
  authSignInBtn: 'Sign In',
  authSignUpBtn: 'Create Account',
  authWorking: 'Please wait...',
  authPasswordMismatch: 'Passwords do not match.',
  authPasswordShort: 'Password must be at least 8 characters.',
  authNameRequired: 'Please enter your name.',
  authEmailRequired: 'Please enter a valid email address.',
  authSignOut: 'Sign Out',
  authPrivacyNote: 'Your tasks, notes, Telegram ID, and email stay completely private to your account.',
  authNoAccountPrompt: "Don't have an account?",
  authHaveAccountPrompt: 'Already have an account?',
  authSessionExpired: 'Please sign in again to continue.',
};

export type TranslationKeys = keyof typeof en;

const am: Record<TranslationKeys, string> = {
  brand: 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም',
  brandShort: 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም',
  langSwitchLabel: 'ቋንቋ፡ አማርኛ',
  langSwitchAction: 'English',
  themeToggleLabel: 'ገጽታ ቀይር',
  openMenu: 'ምናሌ ክፈት',
  navDashboard: 'ዳሽቦርድ',
  navTasks: 'ተግባራት',
  navCalendar: 'ቀን መቁጠሪያ',
  navNotepad: 'ማስታወሻ',
  navAlerts: 'ማሳወቂያዎች',
  navSettings: 'ቅንብሮች',
  navDevelopedBy: 'Developed by',
  developedByRole: 'System Developer',
  developedByName: 'Adisu Oche',
  calendarTitle: 'ቀን መቁጠሪያ',
  calendarSubtitle: 'የወሩን መርሃ ግብር ይመልከቱ እና ተግባር ለመጨመር ማንኛውንም ቀን ይንኩ።',
  prevMonth: 'ያለፈው ወር',
  nextMonth: 'ቀጣዩ ወር',
  taskSingular: 'ተግባር',
  taskPlural: 'ተግባራት',
  weeklyActivity: 'የዚህ ሳምንት እንቅስቃሴ',
  fieldVoiceGender: 'የድምፅ ዓይነት',
  voiceFemale: 'ሴት (Mekdes / Aria)',
  voiceMale: 'ወንድ (Ameha / Guy)',
  findChatId: 'የእኔን Chat ID ፈልግ',
  telegramChatIdReason:
    'በቴሌግራም ለቦቱ "Hi" ይላኩ፣ ከዚያ "የእኔን Chat ID ፈልግ" የሚለውን ይጫኑ እና በራስ-ሰር ይሞላል።',
  newTask: 'አዲስ ተግባር',
  save: 'አስቀምጥ',
  cancel: 'ሰርዝ',
  delete: 'አጥፋ',
  edit: 'አስተካክል',
  close: 'ዝጋ',
  search: 'ፈልግ',
  loading: 'በመጫን ላይ...',
  confirmDelete: 'መሰረዙን አረጋግጥ',
  exportJson: 'JSON አውርድ',
  exportCsv: 'CSV አውርድ',
  importBackup: 'ምትኬ አስገባ',
  clearCompleted: 'የተጠናቀቁ አጥፋ',
  clearHistory: 'ታሪክ አጽዳ',

  // Online / Offline & PWA
  onlineStatus: 'መስመር ላይ',
  offlineStatus: 'ከመስመር ውጭ',
  offlineBanner: 'ከመስመር ውጭ ሁነታ ላይ ነው — ለውጦች በመሣሪያው ተቀምጠው ኢንተርኔት ሲመለስ በራስ-ሰር ይመሳሰላሉ።',
  syncNow: 'አሁን አመሳስል',
  pendingSyncCount: 'ለማመሳሰል የሚጠብቁ',
  syncCompleted: 'ከመስመር ውጭ የተደረጉ ለውጦች ከሰርቨር ጋር ተመሳስለዋል።',
  savedOffline: 'ከመስመር ውጭ ተቀምጧል — ኢንተርኔት ሲኖር ይመሳሰላል።',
  installApp: 'አፕ ጫን',
  installIosTitle: 'በ iPhone / iPad ላይ ጫን',
  installIosBody: 'በ Safari ውስጥ የShare አዝራሩን ይንኩ ከዚያ "Add to Home Screen" የሚለውን ይምረጡ።',

  // Active Alarm Banner
  activeAlarmTitle: 'የማሳሰቢያ ሰዓት ደርሷል',
  dismissAlarm: 'ዝጋ',
  snooze10: '10 ደቂቃ አዘግይ',
  replayVoice: 'ድምፅ ድገም',

  // Toasts & Common
  toastTaskCreated: 'ተግባሩ ተፈጥሯል።',
  toastTaskUpdated: 'ተግባሩ ተስተካክሏል።',
  toastTaskDeleted: 'ተግባሩ ተሰርዟል።',
  toastLoadFailed: 'ሰርቨሩ አልተገኘም — የተቀመጠ መረጃ እየታየ ነው።',
  toastSaveFailed: 'ለውጦችን ማስቀመጥ አልተቻለም።',
  toastChatIdFailed: 'Chat ID መፈለግ አልተቻለም።',
  toastImportFailed: 'የምትኬ JSON ፋይል ማስገባት አልተቻለም።',
  toastAlertSent: 'ማሳወቂያ ተልኳል።',
  toastPartialAlert: 'አንዳንድ መንገዶች አልተሳኩም',
  toastBrowserBlocked: 'የብራውዘር ፍቃድ አልተሰጠም፤ በማሳወቂያዎች ውስጥ ተመዝግቧል።',
  untitledNote: 'ርዕስ የሌለው ማስታወሻ',
  removedCompletedPrefix: 'የተጠናቀቁ ተግባራት ተሰርዘዋል፡',

  dashboardTitle: 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም',
  dashboardSubtitle: 'አንድ ጊዜ ወይም በየቀኑ የሚደጋገሙ ተግባራትዎን በድምፅ፣ በቴሌግራም እና በኢሜይል በራስ-ሰር ያስታውስዎታል።',
  emptyDashboardTitle: 'ዳሽቦርድዎ ንጹ እና ዝግጁ ነው',
  emptyDashboardDesc: 'ምንም የናሙና መረጃ የለም። የመጀመሪያ ተግባርዎን ወይም በየቀኑ የሚደጋገም ማሳሰቢያዎን ሲያክሉ እዚህ በግልጽ ይታያል።',
  nextReminderLabel: 'ቀጣይ ማሳሰቢያ',
  inLabel: 'በ',
  dueNow: 'አሁን ሰዓቱ ነው',
  noUpcomingCountdown: 'እስካሁን የተያዘ ማሳሰቢያ የለም',
  tasksCompletedToday: 'የዛሬ ተግባራት ተጠናቀዋል',
  kpiTodayTasks: 'የዛሬ ተግባራት',
  kpiCompleted: 'የተጠናቀቁ',
  kpiDueSoon: 'በ24 ሰዓት ውስጥ',
  kpiOverdue: 'ያለፈባቸው',
  quickAddPlaceholder: 'ተግባር ይጻፉ እና የሚፈልጉትን ሰዓት ይምረጡ...',
  quickAddButton: 'አክል',
  todayAgendaTitle: 'የዛሬ መርሃ ግብር',
  upcomingTitle: 'ቀጣይ ማሳሰቢያዎች',
  categoryBreakdown: 'በምድብ ክፍፍል',
  recentAlerts: 'የቅርብ ማሳወቂያዎች',
  viewAll: 'ሁሉንም እይ',
  noAgendaToday: 'ለዛሬ የተያዘ ተግባር የለም።',
  noUpcoming: 'ቀጣይ የሚጠብቁ ማሳሰቢያዎች የሉም።',
  noAlertsYet: 'እስካሁን የተላከ ማሳወቂያ የለም።',
  overallCompletion: 'አጠቃላይ አፈጻጸም',
  pendingPriority: 'በቅድሚያ ደረጃ',

  tasksTitle: 'ተግባራት',
  tasksSubtitle: 'የዕለት ተግባራትዎን ይፍጠሩ፣ ያቅዱ እና ማሳሰቢያዎችን ያቀናብሩ።',
  filterAll: 'ሁሉም',
  filterToday: 'ዛሬ',
  filterPending: 'በመጠባበቅ ላይ',
  filterCompleted: 'የተጠናቀቁ',
  filterOverdue: 'ያለፈባቸው',
  allCategories: 'ሁሉም ምድቦች',
  allPriorities: 'ሁሉም ደረጃዎች',
  searchTasks: 'ተግባር ፈልግ...',
  noTasksFound: 'በዚህ ማጣሪያ የሚዛመድ ተግባር አልተገኘም።',
  createFirstTask: 'የመጀመሪያ ተግባርዎን ይፍጠሩ',
  colTask: 'ተግባር',
  colSchedule: 'ጊዜ',
  colPriority: 'ደረጃ',
  colChannels: 'ማሳወቂያ',
  colActions: 'እርምጃ',
  markComplete: 'አጠናቅቅ',
  reopen: 'እንደገና ክፈት',
  snooze15: '15 ደቂቃ አዘግይ',
  speakAlert: 'አንብብ',
  sendNow: 'አሁን ላክ',
  overdue: 'አልፎበታል',
  done: 'ተጠናቋል',
  snoozed: 'ዘግይቷል',

  createTaskTitle: 'አዲስ ተግባር ፍጠር',
  editTaskTitle: 'ተግባር አስተካክል',
  fieldTitle: 'ርዕስ',
  fieldTitlePlaceholder: 'ምሳሌ፡ የጠዋት ስብሰባ ወይም የምሳ ሰዓት',
  fieldDescription: 'ዝርዝር ማብራሪያ',
  fieldDescriptionPlaceholder: 'ተጨማሪ ማስታወሻ ወይም ቦታ...',
  fieldCategory: 'ምድብ',
  fieldPriority: 'ቅድሚያ ደረጃ',
  fieldDate: 'ቀን',
  fieldTime: 'ትክክለኛ ሰዓት (24 ሰዓት ወይም ይምረጡ)',
  fieldHour: 'ሰዓት',
  fieldMinute: 'ደቂቃ',
  fieldQuickTimes: 'ፈጣን ሰዓት ምርጫ',
  fieldReminder: 'ቀድሞ ማሳሰቢያ (በደቂቃ)',
  fieldReminderCustomHint: 'በትክክለኛው ሰዓት እንዲያሳስብ 0 ያስገቡ ወይም የሚፈልጉትን ደቂቃ ይጻፉ።',
  fieldRecurrence: 'ድግግሞሽ',
  fieldChannels: 'የማሳወቂያ መንገዶች',
  channelBrowser: 'የብራውዘር ማሳወቂያ',
  channelVoice: 'የድምፅ ማሳሰቢያ',
  channelTelegram: 'ቴሌግራም',
  channelEmail: 'ኢሜይል',
  minutesBefore: 'ደቂቃ ቀድሞ',
  atTime: 'በትክክለኛው ሰዓት',
  voicePreviewLabel: 'የድምፅ ማሳሰቢያ ቅድመ እይታ',
  previewVoiceBtn: 'ድምፅ ስማ',
  fieldTitleRequired: 'እባክዎ የተግባሩን ርዕስ ያስገቡ።',
  fieldTimeInvalid: 'እባክዎ ትክክለኛ ሰዓት (HH:MM) ያስገቡ።',

  notepadTitle: 'ማስታወሻ',
  notepadSubtitle: 'ከተግባራትዎ ጋር የሚገናኙ ፈጣን ማስታወሻዎች።',
  newNote: 'አዲስ ማስታወሻ',
  searchNotes: 'ማስታወሻ ፈልግ...',
  noteTitlePlaceholder: 'የማስታወሻ ርዕስ...',
  noteContentPlaceholder: 'ማስታወሻዎን በአማርኛ ወይም በእንግሊዝኛ ይጻፉ...',
  pinNote: 'ሰካ',
  unpinNote: 'ንቀል',
  linkTask: 'የተያያዘ ተግባር',
  noLinkedTask: 'የለም',
  readAloud: 'በድምፅ አንብብ',
  downloadTxt: '.txt አውርድ',
  saved: 'ተቀምጧል',
  saving: 'በማስቀመጥ ላይ...',
  words: 'ቃላት',
  chars: 'ፊደላት',
  noNotesYet: 'እስካሁን ማስታወሻ የለም። አዲስ ይፍጠሩ።',

  alertsTitle: 'ማሳወቂያዎች እና ታሪክ',
  alertsSubtitle: 'በድምፅ፣ በብራውዘር፣ በቴሌግራም እና በኢሜይል የተላኩ ማሳወቂያዎች።',
  testControlsTitle: 'የፍተሻ መቆጣጠሪያዎች',
  testVoice: 'የድምፅ ፍተሻ',
  testChime: 'የደወል ፍተሻ',
  testBrowser: 'ማሳወቂያ ሞክር',
  requestPermission: 'የብራውዘር ፍቃድ ስጥ',
  permissionGranted: 'የብራውዘር ማሳወቂያ ፍቃድ ተሰጥቷል',
  permissionDenied: 'ፍቃድ በብራውዘር ቅንብር ተከልክሏል',
  permissionDefault: 'ፍቃድ ገና አልተጠየቀም',
  statusSent: 'ተልኳል',
  statusFailed: 'አልተሳካም',
  statusSkipped: 'ተዘሏል',
  statusQueued: 'ተይዟል',
  filterAllChannels: 'ሁሉም መንገዶች',
  stopSpeaking: 'ድምፅ አቁም',
  colLogTime: 'ሰዓት',
  colLogEvent: 'ተግባር / ሁነት',
  colLogChannel: 'መንገድ',
  colLogStatus: 'ሁኔታ',
  colLogDetails: 'ዝርዝር',

  settingsTitle: 'ቅንብሮች',
  settingsSubtitle: 'ቋንቋዎን፣ የድምፅ ማሳሰቢያዎን እና ማሳወቂያ የሚደርስበትን መንገድ በቀላሉ ያቀናብሩ።',
  sectionGeneral: 'ቋንቋ እና ገጽታ',
  fieldLanguage: 'ቋንቋ',
  fieldTheme: 'ገጽታ',
  lightMode: 'ብርሃን',
  darkMode: 'ጨለማ',
  fieldDefaultLead: 'ነባሪ የማሳሰቢያ ጊዜ',
  fieldQuietHours: 'ጸጥታ ሰዓታት',
  quietHoursDesc: 'በዚህ ሰዓት ውስጥ አውቶማቲክ ማሳወቂያዎች አይጮሁም።',
  startTime: 'መጀመሪያ',
  endTime: 'መጨረሻ',

  sectionVoice: 'ድምፅ እና ደወል',
  enableVoiceAlerts: 'የድምፅ ማሳሰቢያ አብራ',
  fieldVoiceSelect: 'የመሣሪያ ድምፅ',
  autoVoice: 'አውቶማቲክ (በመረጡት ቋንቋ)',
  fieldVoiceRate: 'የንግግር ፍጥነት',
  fieldVoiceVolume: 'የድምፅ መጠን',
  fieldChime: 'የማሳሰቢያ ደወል',
  chimeBell: 'ለስላሳ ደወል',
  chimeChime: 'ድርብ ደወል',
  chimePulse: 'ቀላል ምት',
  chimeNone: 'ዝምታ',
  amharicVoiceDetected: 'የድምፅ ማሳሰቢያ ዝግጁ ነው።',
  amharicVoiceMissing:
    'አማርኛ ሲመርጡ በአማርኛ፣ እንግሊዝኛ ሲመርጡ በእንግሊዝኛ በጥራት ያወራል።',
  testPhraseLabel: 'የሙከራ ጽሑፍ',
  saveSettings: 'ቅንብሮችን አስቀምጥ',
  settingsSaved: 'ቅንብሮች ተቀምጠዋል።',

  sectionTelegram: 'የቴሌግራም ማሳሰቢያ',
  enableTelegram: 'ማሳሰቢያዎች በቴሌግራም ይድረሱኝ',
  telegramBotToken: 'የራስዎ Bot Token',
  telegramChatId: 'የእርስዎ Telegram Chat ID',
  tokenSavedHint: 'በደህንነት ተገናኝቷል',
  leaveBlankToKeep: 'ያለውን ለማቆየት ባዶ ይተዉት',
  clearToken: 'የተቀመጠውን አጥፋ',
  testTelegram: 'የሙከራ መልእክት ላክ',
  telegramHelp: 'ለቦቱ "Hi" ይላኩና "የእኔን Chat ID ፈልግ" ይጫኑ።',

  sectionEmail: 'የኢሜይል ማሳሰቢያ',
  enableEmail: 'ማሳሰቢያዎች በኢሜይል ይድረሱኝ',
  smtpHost: 'የኢሜይል ሰርቨር (በራስ-ሰር ይሞላል)',
  smtpPort: 'Port',
  smtpSecure: 'ደህንነቱ የተጠበቀ ግንኙነት (SSL)',
  smtpUser: 'ላኪ ኢሜይል',
  smtpPass: 'App Password',
  leaveBlankPass: 'ያለውን ለማቆየት ባዶ ይተዉት',
  clearPass: 'የተቀመጠውን አጥፋ',
  smtpFrom: 'ላኪ ኢሜይል',
  emailRecipient: 'የእርስዎ ኢሜይል አድራሻ',
  testEmail: 'የሙከራ ኢሜይል ላክ',
  emailHelp: 'የራስዎን ኢሜይል ያስገቡ። ለGmail ባለ 16 ፊደል Google App Password ይጠቀሙ።',

  sectionBackup: 'የእኔ መረጃ እና ምትኬ',
  backupDesc: 'የተግባራትዎን እና የማስታወሻዎችዎን ምትኬ ያስቀምጡ ወይም በማንኛውም ጊዜ ይመልሱ።',
  clearCompletedDesc: 'የተጠናቀቁ ተግባራትን በሙሉ ያጥፉ።',
  platformNotesTitle: '',
  platformNotesBody: '',

  // Auth / Login
  authSignInTitle: 'እንኳን በደህና ተመለሱ',
  authSignUpTitle: 'አዲስ አካውንት ይፍጠሩ',
  authSignInSubtitle: 'የግል ተግባራትዎን እና ማሳሰቢያዎችዎን ለማየት ይግቡ።',
  authSignUpSubtitle: 'የራስዎን የግል ተግባር፣ የድምፅ፣ የቴሌግራም እና የኢሜይል ማሳሰቢያ ለመጠቀም ይመዝገቡ።',
  authTabSignIn: 'ግባ',
  authTabSignUp: 'አካውንት ፍጠር',
  authFullName: 'ሙሉ ስም',
  authFullNamePlaceholder: 'ስምዎን ያስገቡ',
  authEmail: 'ኢሜይል አድራሻ',
  authEmailPlaceholder: 'you@example.com',
  authPassword: 'የይለፍ ቃል',
  authPasswordPlaceholder: 'ቢያንስ 8 ፊደላት',
  authConfirmPassword: 'የይለፍ ቃል ያረጋግጡ',
  authConfirmPasswordPlaceholder: 'የይለፍ ቃሉን ይድገሙት',
  authSignInBtn: 'ግባ',
  authSignUpBtn: 'አካውንት ፍጠር',
  authWorking: 'እባክዎ ይጠብቁ...',
  authPasswordMismatch: 'የይለፍ ቃሎቹ አይመሳሰሉም።',
  authPasswordShort: 'የይለፍ ቃል ቢያንስ 8 ፊደላት መሆን አለበት።',
  authNameRequired: 'እባክዎ ስምዎን ያስገቡ።',
  authEmailRequired: 'እባክዎ ትክክለኛ ኢሜይል ያስገቡ።',
  authSignOut: 'ውጣ',
  authPrivacyNote: 'ተግባራትዎ፣ ማስታወሻዎችዎ፣ የቴሌግራም ID እና ኢሜይልዎ ለእርስዎ ብቻ ሚስጥራዊ ሆነው ይቀመጣሉ።',
  authNoAccountPrompt: 'አካውንት የለዎትም?',
  authHaveAccountPrompt: 'ቀድሞውኑ አካውንት አለዎት?',
  authSessionExpired: 'ለመቀጠል እባክዎ እንደገና ይግቡ።',
};

export function t(lang: LanguageCode, key: TranslationKeys): string {
  return lang === 'am' ? am[key] : en[key];
}

export function formatReminderSpeech(
  lang: LanguageCode,
  title: string,
  _dueTime: string
): string {
  const cleanTitle = title.trim().replace(/\s+/g, ' ');
  if (!cleanTitle) {
    return lang === 'am'
      ? 'ማሳሰቢያ፡ የተመደበው ሰዓት ደርሷል።'
      : 'Reminder: It is time for your scheduled task.';
  }
  if (lang === 'am') {
    if (
      cleanTitle.includes('ሰዓቱ ስለደረሰ') ||
      cleanTitle.includes('አሁን ሂድ') ||
      cleanTitle.includes('በግዜ ሂድ')
    ) {
      return /[።!.]$/.test(cleanTitle) ? cleanTitle : `${cleanTitle}።`;
    }
    const core = cleanTitle.replace(/[።.!?,;:]+$/, '');

    // 1) Play / sports (e.g. "ኳስ እጫወታለሁ" / "ኳስ እጫወታለው" / "ኳስ")
    if (/እጫወታለ|ልጫወት|መጫወት|ኳስ/.test(core)) {
      const subject = core.replace(/\s*(?:እጫወታለ[ሁው]|ልጫወት|መጫወት|ለመጫወት)$/, '').trim() || 'ጨዋታ';
      return `ማሳሰቢያ፡ ${subject} ለመጫወት ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }

    // 2) First-person / infinitive verbs -> natural second-person command
    const rules: Array<[RegExp, string]> = [
      [/\s*(?:እበላለ[ሁው]|ልብላ|መብላት|ለመብላት)$/, 'ብላ'],
      [/\s*(?:እጠጣለ[ሁው]|ልጠጣ|መጠጣት|ለመጠጣት)$/, 'ጠጣ'],
      [/\s*(?:አነባለ[ሁው]|ላንብብ|ማንበብ|ለማንበብ)$/, 'አንብብ'],
      [/\s*(?:አጠናለ[ሁው]|ላጥና|ማጥናት|ለማጥናት)$/, 'አጥና'],
      [/\s*(?:እተኛለ[ሁው]|ልተኛ|መተኛት|ለመተኛት)$/, 'ተኛ'],
      [/\s*(?:እነሳለ[ሁው]|ልነሳ|መነሳት|ለመነሳት)$/, 'ተነስ'],
      [/\s*(?:እጸልያለ[ሁው]|ልጸልይ|መጸለይ|ለመጸለይ)$/, 'ጸልይ'],
      [/\s*(?:እሰግዳለ[ሁው]|ልስገድ|መስገድ|ለመስገድ)$/, 'ስገድ'],
      [/\s*(?:እወስዳለ[ሁው]|ልውሰድ|መውሰድ|ለመውሰድ)$/, 'ውሰድ'],
      [/\s*(?:እታጠባለ[ሁው]|ልታጠብ|መታጠብ|ለመታጠብ)$/, 'ታጠብ'],
      [/\s*(?:እጽፋለ[ሁው]|ልጻፍ|መጻፍ|ለመጻፍ)$/, 'ጻፍ'],
      [/\s*(?:እመለሳለ[ሁው]|ልመለስ|መመለስ|ለመመለስ)$/, 'ተመለስ'],
      [/\s*(?:እገዛለ[ሁው]|ልግዛ|መግዛት|ለመግዛት)$/, 'ግዛ'],
      [/\s*(?:እደውላለ[ሁው]|ልደውል|መደወል|ለመደወል)$/, 'ደውል'],
      [/\s*(?:አዘጋጃለ[ሁው]|ላዘጋጅ|ማዘጋጀት|ለማዘጋጀት)$/, 'አዘጋጅ'],
      [/\s*(?:አጸዳለ[ሁው]|ላጽዳ|ማጽዳት|ለማጽዳት)$/, 'አጽዳ'],
      [/\s*(?:እማራለ[ሁው]|ልማር|መማር|ለመማር)$/, 'ተማር'],
      [/\s*(?:እገናኛለ[ሁው]|ልገናኝ|መገናኘት|ለመገናኘት)$/, 'ተገናኝ'],
      [/\s*(?:እለማመዳለ[ሁው]|ልለማመድ|መለማመድ|ለመለማመድ)$/, 'ተለማመድ'],
      [/\s*(?:እሰራለ[ሁው]|ልስራ|መስራት|ለመስራት)$/, 'ስራ'],
    ];
    for (const [pattern, cmd] of rules) {
      if (pattern.test(core)) {
        const prefix = core.replace(pattern, '').trim();
        if (cmd === 'ስራ' && /(ስፖርት|ጂም|ልምምድ)/.test(prefix)) {
          return `ማሳሰቢያ፡ ${prefix} ለመስራት ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
        }
        const phrase = `${prefix} ${cmd}`.trim();
        return `ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ ${phrase}።`;
      }
    }

    // 3) Run / Go / Have-to phrases
    if (/\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$/.test(core)) {
      const prefix = core.replace(/\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$/, '').trim();
      return `ማሳሰቢያ፡ ${`${prefix} ለመሮጥ`.trim()} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    if (/\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$/.test(core)) {
      const prefix = core.replace(/\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$/, '').trim();
      const target =
        prefix && !prefix.startsWith('ወደ') ? `ወደ ${prefix} ለመሄድ` : `${prefix} ለመሄድ`.trim();
      return `ማሳሰቢያ፡ ${target} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    if (/\s*አለብኝ$/.test(core)) {
      const prefix = core.replace(/\s*አለብኝ$/, '').trim();
      if (prefix) return `ማሳሰቢያ፡ ${prefix} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }

    // 4) Short meal nouns
    if (/^(?:ምሳ|ቁርስ|እራት|ምግብ)(?:\s+በግዜ)?$/.test(core)) {
      return `ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ ${core} ብላ።`;
    }

    // 5) General natural Amharic reminder
    return `ማሳሰቢያ፡ ${core} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
  }

  const coreEn = cleanTitle.replace(/[.!?]+$/, '');
  const stripped = coreEn
    .replace(
      /^(?:i\s+will|i'll|i\s+am\s+going\s+to|i'm\s+going\s+to|i\s+need\s+to|i\s+have\s+to|i\s+want\s+to|go\s+to)\s+/i,
      ''
    )
    .trim();
  const actionEn = stripped || coreEn;
  const startsWithVerb =
    /^(?:play|eat|drink|read|study|work|sleep|pray|run|go|take|write|call|buy|clean|learn|meet|practice|exercise|cook|walk|attend)\b/i.test(
      actionEn
    );
  return startsWithVerb
    ? `Reminder: It's time to ${actionEn} — go on time!`
    : `Reminder: It's time for ${actionEn} — go on time!`;
}
