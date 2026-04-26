export enum UserRole {
  TEACHER = 'TEACHER',
  ADMIN = 'ADMIN',
  STUDENT = 'STUDENT',
}

export enum ProfileType {
  DYSLEXIA = 'DYSLEXIA',
  ADHD = 'ADHD',
  AUTISM = 'AUTISM',
  ESL = 'ESL',
  VISUAL = 'VISUAL',
  HEARING = 'HEARING',
}

export enum LessonStatus {
  UPLOADED = 'UPLOADED',
  EXTRACTING = 'EXTRACTING',
  EXTRACTED = 'EXTRACTED',
  ADAPTING = 'ADAPTING',
  ADAPTED = 'ADAPTED',
  DISTRIBUTED = 'DISTRIBUTED',
}

export enum AdaptationStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  APPROVED = 'APPROVED',
  DISTRIBUTED = 'DISTRIBUTED',
}

export enum EngagementEventType {
  VIEW = 'VIEW',
  COMPLETE = 'COMPLETE',
  CHECKPOINT_ANSWER = 'CHECKPOINT_ANSWER',
  FEEDBACK = 'FEEDBACK',
}

export interface HealthCheckResponse {
  status: 'ok' | 'error';
  services: {
    db: 'connected' | 'disconnected';
    redis: 'connected' | 'disconnected';
    minio: 'connected' | 'disconnected';
  };
}

export interface LessonSection {
  heading: string;
  paragraphs: string[];
  images: string[];
  lists: string[][];
}

export interface CanonicalLesson {
  title: string;
  sections: LessonSection[];
}
