export type AppScreen = 'splash' | 'welcome' | 'hub';
export type HubTab = 'platforms' | 'upcoming' | 'chat' | 'posts';

export interface PlatformBatch {
  id: string;
  title: string;
  target: string;
  language: string;
  lecturesCount: number;
  notesCount: number;
  tag: string;
  subjects: {
    name: string;
    teacher: string;
    lessons: {
      id: string;
      title: string;
      duration: string;
      type: 'video' | 'pdf' | 'dpp';
    }[];
  }[];
}

export interface PlatformItem {
  id: string;
  name: string;
  subtitle?: string;
  category: string;
  logoType:
    | 'gb-study'
    | 'career-will'
    | 'pw'
    | 'mission-jeet'
    | 'pw-pi'
    | 'pw-book'
    | 'pw-infinity'
    | 'rwa'
    | 'topper-wisdom'
    | 'unacademy'
    | 'gs-vision'
    | 'future-kul'
    | 'apna-college'
    | 'testbook'
    | 'eduteria'
    | 'career-wala'
    | 'disha'
    | 'allen'
    | 'target-board'
    | 'science-fun'
    | 'just-padhle'
    | 'pramar'
    | 'md-classes'
    | 'pw-book-2'
    | 'kd-live'
    | 'utkarsh'
    | 'custom';
  accentColor: string;
  portalBrand: string;
  batches: PlatformBatch[];
  url?: string;
  iconUrl?: string;
  openMode?: 'in_app' | 'same_tab';
  order?: number;
  isPermanentCustom?: boolean;
}

export interface CarouselBannerItem {
  id: string;
  imageUrl: string;
  title?: string;
  linkUrl?: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface ReactionItem {
  emoji: string;
  count: number;
}

export interface PostItem {
  id: string;
  time: string;
  dateGroup?: string;
  isPoll?: boolean;
  isCloud?: boolean;
  title: string;
  body?: string;
  options?: PollOption[];
  totalVotes?: number;
  reactions: ReactionItem[];
  comments?: { id: string; author: string; text: string; time: string }[];
}

export interface PrivateCommentItem {
  id: string;
  postId: string;
  postTitle?: string;
  authorName: string;
  text: string;
  timeLabel: string;
}

export interface AppConfig {
  telegramTitle: string;
  telegramDescription: string;
  telegramUrl: string;
  telegramPopupEnabled: boolean;
  pinnedText: string;
  pinnedUrl: string;
  hubBadgeText: string;
}

export interface UserProfile {
  name: string;
  handle: string;
  appsOpened: number;
  studySeconds: number;
}

export interface StudentChatProfile {
  id: string;
  name: string;
  avatar: string;
  age: number;
  studentClass: string;
}

export interface ChatMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderAge: number;
  senderClass: string;
  isAdmin: boolean;
  text: string;
  replyToId?: string;
  replyToName?: string;
  replyToText?: string;
  createdAtMs: number;
}
