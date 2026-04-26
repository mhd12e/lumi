# LearnBridge Student Login System — Complete Documentation

## Overview

LearnBridge uses a **dual authentication system**: teachers log in with email + password, students log in with a student code + 4-digit PIN. Both share the same JWT infrastructure but issue different token payloads to separate access scopes.

---

## 1. How Students Are Created (Teacher Side)

Teachers create students through the teacher portal. There are two methods:

### Individual Creation
```
Teacher navigates to: /app/classes/:id → "+ Add Student"
POST /api/classes/:classId/students
Body: { firstName, lastName, studentCode, pin, l1Language? }
```

The backend (`students.service.ts`) does:
1. Verifies the teacher belongs to the same school as the class
2. **Hashes the PIN** with bcrypt (10 salt rounds): `bcrypt.hash(pin, 10)`
3. Creates the Student record linked to the school and class
4. Returns the student with profiles

### CSV Bulk Import
```
Teacher clicks "Import CSV"
POST /api/classes/:classId/students/import
Body: multipart form with CSV file
CSV columns: firstName, lastName, studentCode, pin (default "1234"), l1Language
```

Each row's PIN is individually hashed before storage. Duplicate studentCodes are reported as errors.

### Profile Assignment
After creation, the teacher assigns one or more learner profiles:
```
POST /api/students/:id/profiles
Body: { profileType: "DYSLEXIA", overrides?: {} }
```

A student can have multiple profiles (e.g., DYSLEXIA + ESL). The `overrides` JSON lets teachers customize specific settings per student.

---

## 2. Student Login Flow

### Step 1: Student Portal Login Page
The student opens `http://localhost:5174/login` and sees:
- A student code input (text, uppercase)
- A 4-digit PIN pad (large buttons, kid-friendly)
- A "Go!" submit button (disabled until 4 digits entered)

### Step 2: API Call
```
POST /api/auth/student-login
Headers: { Content-Type: application/json }
Body: { studentCode: "STU-001", pin: "1234" }
```

### Step 3: Backend Verification
In `auth.service.ts`:
1. Look up student by `studentCode` (unique field)
2. If not found → `401 Unauthorized: "Invalid student code or PIN"`
3. Compare PIN: `bcrypt.compare(inputPin, student.pin)`
4. If mismatch → `401 Unauthorized: "Invalid student code or PIN"`
5. Generate JWT tokens

**Security note**: Same error message for "not found" and "wrong PIN" to prevent user enumeration.

### Step 4: Token Generation
```typescript
generateTokens({
  sub: student.id,       // Student UUID
  role: 'STUDENT',       // Role enum
  type: 'student'        // Distinguishes from teacher tokens
})
```

Returns:
```json
{
  "accessToken": "eyJhbG...",    // 15 minute expiry
  "refreshToken": "eyJhbG..."   // 7 day expiry
}
```

### Step 5: Frontend Storage
The student-web auth store:
1. Saves both tokens to `localStorage`
2. Sets the API client's authorization header
3. Fetches the student profile via `GET /api/auth/me`
4. Stores student data (name, profiles) in Zustand state
5. Redirects to home page

---

## 3. JWT Payload Structure

### Teacher Token
```json
{
  "sub": "user-uuid-here",
  "role": "TEACHER",        // or "ADMIN"
  "type": "teacher",
  "iat": 1714000000,
  "exp": 1714000900
}
```

### Student Token
```json
{
  "sub": "student-uuid-here",
  "role": "STUDENT",
  "type": "student",
  "iat": 1714000000,
  "exp": 1714000900
}
```

The `type` field is critical — it tells `GET /api/auth/me` whether to load from the `User` table (teacher) or `Student` table (student), and which data shape to return.

---

## 4. How Protected Routes Work

### Backend
Every protected endpoint uses `@UseGuards(JwtAuthGuard)`:
1. Extracts Bearer token from `Authorization` header
2. Verifies JWT signature against `JWT_SECRET`
3. Checks token expiration
4. Injects `request.user = { sub, role, type }` into the request

For admin-only endpoints, `@Roles('ADMIN')` with `RolesGuard` checks `request.user.role`.

### Frontend
`ProtectedRoute` component wraps authenticated pages:
- If loading → shows skeleton
- If not authenticated → redirects to `/login`
- If authenticated → renders children

---

## 5. What Lessons a Student Can See

When a student opens their home page, the frontend calls:
```
GET /api/me/lessons
Authorization: Bearer {accessToken}
```

The backend (`student-portal.service.ts`) filters lessons through three gates:

1. **Profile match**: Only adaptations whose `profileType` matches one of the student's assigned profiles
2. **Class match**: Only adaptations for lessons in the student's class (`student.classId === lesson.classId`)
3. **Distribution status**: Only adaptations with `status === 'DISTRIBUTED'` (teacher has approved)

### Example
- Student "Layla" is in class "8A Science" with profile DYSLEXIA
- Teacher uploads "Photosynthesis", adapts it for all 6 profiles, approves and distributes
- Layla sees ONLY the DYSLEXIA adaptation of "Photosynthesis"
- If Layla also has ESL profile assigned, she sees both DYSLEXIA and ESL adaptations

---

## 6. Lesson Content Access Verification

When a student opens a specific lesson:
```
GET /api/me/lessons/:adaptationId
```

Three security checks:
1. Adaptation must have `status === 'DISTRIBUTED'` → else 404
2. Student must be in the same class as the lesson → else 403
3. Student must have the matching profile type assigned → else 403

On first access, a `VIEW` engagement event is automatically logged.

---

## 7. Token Refresh Flow

Access tokens expire in ~15 minutes. The API client handles refresh automatically:

1. Any API call returns `401`
2. Client checks: is there a refresh token in localStorage?
3. If yes → `POST /api/auth/refresh` with `{ refreshToken }`
4. Backend verifies refresh token signature (different secret: `JWT_REFRESH_SECRET`)
5. If valid → returns new `{ accessToken, refreshToken }`
6. Client stores new tokens, retries the original request
7. If refresh fails → clears tokens, redirects to login

A `_isRetry` flag prevents infinite refresh loops.

---

## 8. Audio Streaming

When a lesson has audio (TTS-generated):
```
GET /api/me/lessons/:adaptationId/audio
Authorization: Bearer {accessToken}
```

The backend:
1. Looks up the adaptation's `audioUrl` (MinIO storage key)
2. Fetches the audio buffer from MinIO
3. Streams it back with `Content-Type: audio/mpeg` (MP3)

The frontend AudioPlayer:
1. Fetches the audio with the auth header (HTML `<audio>` element can't send headers)
2. Creates a blob URL from the response
3. Plays via `<audio src={blobUrl}>`
4. Syncs word-level highlighting using `audioAlignment` timestamps from ElevenLabs

---

## 9. Engagement Tracking

Every student interaction is logged:

```
POST /api/me/lessons/:adaptationId/event
Body: { eventType, payload }
```

| Event Type | When | Payload |
|-----------|------|---------|
| VIEW | Auto on first lesson open | `{ viewedAt }` |
| COMPLETE | Student clicks "Mark Complete" | `{ completedAt }` |
| CHECKPOINT_ANSWER | Student answers a quiz | `{ questionIdx, answer, answeredAt }` |
| FEEDBACK | Student gives thumbs up/down | `{ rating, comment, submittedAt }` |

COMPLETE and FEEDBACK events are upserted (update if exists).

Teachers see this data via:
- `GET /api/analytics/classes/:classId` — class-wide engagement
- `GET /api/analytics/students/:studentId` — individual student activity

---

## 10. Student Progress

```
GET /api/me/progress
```

Returns:
```json
{
  "lessonsViewed": 5,
  "lessonsCompleted": 3,
  "streak": 2,
  "totalEvents": 15,
  "recentActivity": [
    { "eventType": "COMPLETE", "lessonTitle": "Photosynthesis", "createdAt": "..." },
    ...
  ]
}
```

Streak = consecutive days with at least one engagement event, counting back from today.

---

## 11. Integration Points: Teacher ↔ Student

| Teacher Action | Student Effect |
|---------------|---------------|
| Creates student with code + PIN | Student can log in |
| Assigns profile (DYSLEXIA, ADHD, etc.) | Student sees lessons adapted for that profile |
| Creates class, assigns student | Student sees lessons from that class |
| Uploads lesson, triggers adaptation | Adaptation generated (not yet visible) |
| Approves adaptation | Still not visible |
| **Distributes adaptation** | **Student can now see the lesson** |
| Views analytics dashboard | Sees student's VIEW, COMPLETE, FEEDBACK events |
| Exports student data (GDPR) | JSON dump of all student records + events |
| Deletes student (right to erasure) | All student data removed, student can no longer login |

---

## 12. Data Model Summary

```
School
  └── User (Teacher/Admin)
  └── Student
        ├── studentCode (unique, for login)
        ├── pin (bcrypt hashed)
        ├── classId → Class
        ├── profiles[] → StudentProfile → LearnerProfile
        ├── adaptations[] → Adaptation (per profile type)
        └── events[] → EngagementEvent

Class
  ├── teacherId → User
  ├── students[] → Student
  └── lessons[] → Lesson
        └── adaptations[] → Adaptation
              ├── profileType (DYSLEXIA, ADHD, etc.)
              ├── adaptedContent (JSON — AI-generated)
              ├── audioUrl (MinIO key — ElevenLabs MP3)
              ├── audioAlignment (JSON — word timestamps)
              ├── status (PENDING → DISTRIBUTED)
              └── events[] → EngagementEvent
```

---

## 13. Security Summary

| Aspect | Implementation |
|--------|---------------|
| PIN storage | bcrypt hash (10 rounds) |
| Token type | JWT (access 15min + refresh 7d) |
| Token storage | localStorage (frontend) |
| CORS | Restricted to known origins |
| Rate limiting | 100 req/60s global (throttler) |
| Data isolation | School-scoped — students can't access other schools |
| Lesson access | Triple-gated: class + profile + distribution status |
| Error messages | Generic "Invalid code or PIN" prevents enumeration |
| Token refresh | Automatic on 401 with loop prevention |
| PIN complexity | 4-6 digits (DTO validation) |
